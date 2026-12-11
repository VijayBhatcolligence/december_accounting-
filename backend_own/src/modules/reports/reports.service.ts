// REPORTS · read-only views over the journal (framework socket 5: readers change nothing).
// Shaped as Tally shows them: a customer account is a ledger under Sundry Debtors, a ledger sits under its Tally group.
import { WORKSPACE as WS } from '../../config';
import type { Tx } from '../../db/pool';
import { r2 } from '../../shared/money';
import { bookSwitchOn, findCompany } from '../company/company.service';
import { todayLocal } from '../../shared/dates';

/** Day Book: every posted entry between two dates, with its lines. */
export async function dayBook(c: Tx, from: string, to: string) {
  const { rows } = await c.query(
    `SELECT e.journal_entry_id AS id, e.posting_date AS date, e.voucher_type, e.source_ref_no AS voucher_no, e.narration,
            e.source_document_id AS doc_id, si.document_type AS doc_kind, tv.voucher_type AS tv_type, tv.voucher_no AS tv_no, l.line_no, l.debit, l.credit, coalesce(d.account_name, a.display_name) AS ledger
       FROM fin.journal_entry e JOIN fin.journal_line l ON l.journal_entry_id = e.journal_entry_id
       JOIN fin.ledger_account a ON a.account_code = l.ledger_account_code
       LEFT JOIN fin.debtor_account d ON d.debtor_account_id = l.debtor_account_id
       LEFT JOIN fin.sales_invoice si ON si.sales_invoice_id = e.source_document_id
       LEFT JOIN tally.voucher tv ON tv.voucher_id = e.source_document_id
      WHERE e.workspace_id = $1 AND e.posting_date BETWEEN $2 AND $3
        AND e.reverses_journal_entry_id IS NULL -- Tally shows an altered or cancelled voucher once, as it is now: its old entry and the reversal are left out
        AND NOT EXISTS (SELECT 1 FROM fin.sales_invoice x WHERE x.journal_entry_id = e.journal_entry_id AND x.stage IN ('amended', 'cancelled'))
      ORDER BY e.posting_date, e.posted_at, l.line_no`,
    [WS, from, to],
  );
  const entries = new Map<string, { id: string; date: string; voucherType: string; voucherNo: string | null; narration: string | null; salesInvoiceId: string | null; cancelled?: boolean; lines: { ledger: string; debit: number; credit: number }[] }>();
  for (const r of rows) {
    // A credit note is shown as Tally does: Vch Type "Credit Note", Vch No. "1" (03_tally/event003, after_01)
    if (!entries.has(r.id)) entries.set(r.id, { id: r.id, date: r.date, voucherType: r.tv_type ?? r.voucher_type, voucherNo: r.tv_type ? r.tv_no : r.voucher_no, narration: r.narration, salesInvoiceId: r.doc_kind === 'invoice' ? r.doc_id : null, lines: [] });
    entries.get(r.id)!.lines.push({ ledger: r.ledger, debit: r.debit, credit: r.credit });
  }
  // Tally keeps a cancelled voucher in the Day Book, marked "(cancelled)", with no amount (03_tally/rules_check/2026-12-04, r18).
  const cancelled = await c.query(
    `SELECT sales_invoice_id AS id, posting_date AS date, invoice_no, narration, cancelled_at FROM fin.sales_invoice
      WHERE workspace_id = $1 AND stage = 'cancelled' AND posting_date BETWEEN $2 AND $3`,
    [WS, from, to],
  );
  const all = [...entries.values(), ...cancelled.rows.map((x) => ({ id: x.id, date: x.date, voucherType: 'sales', voucherNo: x.invoice_no, narration: x.narration, salesInvoiceId: null, cancelled: true, lines: [] }))];
  return all.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Closing balance of every ledger (debit-positive), a customer account counting as its own ledger, as Tally lists it. */
export async function ledgerBalances(c: Tx, asOf?: string) {
  const { rows } = await c.query(
    `SELECT coalesce(d.account_name, a.display_name) AS name,
            CASE WHEN l.debtor_account_id IS NOT NULL THEN 'Sundry Debtors' ELSE coalesce(g.display_name, 'Primary') END AS group_name,
            coalesce(sum(l.debit), 0) - coalesce(sum(l.credit), 0) AS balance
       FROM fin.journal_line l JOIN fin.journal_entry e ON e.journal_entry_id = l.journal_entry_id
       JOIN fin.ledger_account a ON a.account_code = l.ledger_account_code
       LEFT JOIN fin.debtor_account d ON d.debtor_account_id = l.debtor_account_id
       LEFT JOIN tally.ledger_profile p ON p.ledger_account_code = a.account_code AND p.workspace_id = l.workspace_id
       LEFT JOIN tally."group" g ON g.group_code = p.tally_group_code
      WHERE l.workspace_id = $1 AND ($2::date IS NULL OR e.posting_date <= $2)
      GROUP BY 1, 2 ORDER BY 2, 1`,
    [WS, asOf ?? null],
  );
  const out: Record<string, { group: string; balance: number }> = {};
  for (const r of rows) out[r.name] = { group: r.group_name, balance: r2(Number(r.balance)) };
  return out;
}

/** Trial Balance as Tally prints it: group, ledger, debit or credit closing balance, and the totals (which must agree). */
export async function trialBalance(c: Tx, asOf?: string) {
  const bal = await ledgerBalances(c, asOf);
  const rows = Object.entries(bal)
    .filter(([, v]) => v.balance !== 0)
    .map(([name, v]) => ({ group: v.group, ledger: name, debit: v.balance > 0 ? v.balance : 0, credit: v.balance < 0 ? -v.balance : 0 }));
  const debit = r2(rows.reduce((t, r) => t + r.debit, 0));
  const credit = r2(rows.reduce((t, r) => t + r.credit, 0));
  // Tally lists "Opening Stock" first when inventory is maintained (frame t_1292): blank here, opening stock is not built.
  const co = await findCompany(c);
  const inventory = !!co && (await bookSwitchOn(c, co.bookId, 'maintain_inventory', asOf ?? todayLocal())) === true;
  return { asOf: asOf ?? null, openingStock: inventory ? { debit: null, credit: null } : null, rows, totals: { debit, credit, agree: debit === credit } };
}

/** The setup chain, read from the database: which setup items exist through screens (01_framework/events_and_setup.md). */
export async function setupStatus(c: Tx) {
  const co = await findCompany(c);
  const count = async (sql: string) => Number((await c.query(sql, [WS])).rows[0].n);
  const has = async (sql: string) => (await count(sql)) > 0;
  const items = [
    { id: 'SET-01', name: 'Company', ready: !!co },
    { id: 'SET-02', name: 'GST registration', ready: !!co?.branch },
    { id: 'SET-03', name: 'Book and financial year', ready: await has(`SELECT count(*) AS n FROM fin.fiscal_year WHERE workspace_id = $1 AND NOT is_closed`) },
    { id: 'SET-04', name: 'Voucher numbering', ready: await has(`SELECT count(*) AS n FROM tally.voucher_type WHERE workspace_id = $1 AND voucher_type_code = 'SALES'`) },
    { id: 'SET-05', name: 'Groups', ready: await has(`SELECT count(*) AS n FROM tally."group" WHERE $1::text IS NOT NULL`) },
    { id: 'SET-06', name: 'Sales ledger', ready: await has(`SELECT count(*) AS n FROM tally.ledger_profile WHERE workspace_id = $1 AND tally_group_code = 'SALES'`) },
    {
      id: 'SET-07', name: 'Output CGST and SGST ledgers',
      ready: (await count(`SELECT count(DISTINCT a.account_type) AS n FROM tally.ledger_profile p JOIN fin.ledger_account a ON a.account_code = p.ledger_account_code
                            WHERE p.workspace_id = $1 AND a.account_type IN ('output_cgst', 'output_sgst')`)) === 2,
    },
    { id: 'SET-08', name: 'A customer', ready: await has(`SELECT count(*) AS n FROM fin.debtor_account WHERE workspace_id = $1`) },
    { id: 'SET-09', name: 'Unit and stock item', ready: await has(`SELECT count(*) AS n FROM tally.stock_item WHERE workspace_id = $1`) },
    { id: 'SET-12', name: 'Open period', ready: await has(`SELECT count(*) AS n FROM fin.fiscal_year WHERE workspace_id = $1 AND NOT is_closed AND current_date <= end_date`) },
  ];
  return { items, ready: items.filter((i) => i.ready).length, total: items.length };
}

// ---------------------------------------------------------------- Chart of Accounts (Gateway → Chart of Accounts)
interface GroupRow { group_code: string; display_name: string; parent_group_code: string | null; is_primary: boolean; tally_nature: string; sort_order: number }
async function groupsOf(c: Tx) {
  return (await c.query(`SELECT group_code, display_name, parent_group_code, is_primary, tally_nature, sort_order FROM tally."group" ORDER BY sort_order`)).rows as GroupRow[];
}

/** Every ledger of the company with its Tally group: our ledgers, and each customer account under Sundry Debtors.
 *  group_code NULL = Primary (Tally's Profit & Loss A/c). */
async function ledgerGroups(c: Tx) {
  const { rows } = await c.query(
    `SELECT a.account_code AS code, a.display_name AS name, p.tally_group_code AS group_code, NULL::uuid AS debtor_account_id
       FROM tally.ledger_profile p JOIN fin.ledger_account a ON a.account_code = p.ledger_account_code WHERE p.workspace_id = $1
     UNION ALL
     SELECT d.ledger_account_code, d.account_name, 'SUNDRY_DEBT', d.debtor_account_id FROM fin.debtor_account d WHERE d.workspace_id = $1 AND d.closed_at IS NULL`,
    [WS],
  );
  return rows as { code: string; name: string; group_code: string | null; debtor_account_id: string | null }[];
}

/** Tally's Chart of Accounts: the 28 predefined groups as a tree (primary groups, then their sub-groups), each with the
 *  ledgers under it; ledgers under Primary at the top; and the other masters (voucher types, units, stock items, GST). */
export async function chartOfAccounts(c: Tx) {
  const groups = await groupsOf(c);
  const ledgers = await ledgerGroups(c);
  const node = (g: GroupRow): unknown => ({
    code: g.group_code, name: g.display_name, nature: g.tally_nature,
    ledgers: ledgers.filter((l) => l.group_code === g.group_code).map((l) => l.name).sort((a, b) => a.localeCompare(b)),
    groups: groups.filter((x) => x.parent_group_code === g.group_code).map(node),
  });
  const voucherTypes = (await c.query(`SELECT display_name AS name, shortcut, is_active AS active FROM tally.voucher_type WHERE workspace_id = $1 ORDER BY display_name`, [WS])).rows;
  const units = (await c.query(`SELECT unit_code AS symbol, display_name AS name, uqc FROM tally.unit WHERE workspace_id = $1 ORDER BY unit_code`, [WS])).rows;
  const items = (await c.query(`SELECT display_name AS name, unit_code AS unit, stock_group, hsn_sac, gst_rate FROM tally.stock_item WHERE workspace_id = $1 ORDER BY display_name`, [WS])).rows;
  const co = await findCompany(c);
  return {
    primaryLedgers: ledgers.filter((l) => l.group_code === null).map((l) => l.name),
    groups: groups.filter((g) => g.is_primary).map(node),
    counts: { groups: groups.length, ledgers: ledgers.length, voucherTypes: voucherTypes.length, units: units.length, stockItems: items.length },
    voucherTypes, units, stockItems: items,
    gstRegistrations: co?.branch ? [{ gstin: co.branch.gstin, state: co.stateGstCode }] : [],
  };
}

// ---------------------------------------------------------------- Profit & Loss A/c (Gateway → Profit & Loss A/c)
// Tally's horizontal layout. Top part (trading): Opening Stock, Purchase Accounts, Direct Expenses on the left; Sales
// Accounts, Direct Incomes, Closing Stock on the right; the difference is Gross Profit c/o (left) or Gross Loss c/o
// (right). Bottom part: Indirect Expenses left; Gross Profit b/f and Indirect Incomes right; the difference is Nett
// Profit (left) or Nett Loss (right). Amounts are for the financial year that holds the date, up to that date.
type PLLine = { label: string; amount: number | null; ledgers?: { name: string; amount: number }[]; note?: string };

export async function profitAndLoss(c: Tx, asOf?: string) {
  const co = await findCompany(c);
  if (!co) return null;
  const to = asOf ?? todayLocal();
  const fy = (await c.query(`SELECT label, start_date::text AS start FROM fin.fiscal_year WHERE workspace_id = $1 AND operated_party_id = $2 AND $3::date BETWEEN start_date AND end_date`, [WS, co.operatedPartyId, to])).rows[0];
  const from = fy ? (fy.start > co.booksFrom ? fy.start : co.booksFrom) : co.booksFrom;
  const groups = await groupsOf(c);
  const primaryOf = (code: string | null): string | null => {
    let g = groups.find((x) => x.group_code === code);
    while (g && !g.is_primary) g = groups.find((x) => x.group_code === g!.parent_group_code);
    return g?.group_code ?? null;
  };
  // Debit-positive movement of every ledger in the period.
  const { rows } = await c.query(
    `SELECT coalesce(d.account_name, a.display_name) AS name, CASE WHEN l.debtor_account_id IS NOT NULL THEN 'SUNDRY_DEBT' ELSE p.tally_group_code END AS group_code,
            sum(l.debit) - sum(l.credit) AS dr
       FROM fin.journal_line l JOIN fin.journal_entry e ON e.journal_entry_id = l.journal_entry_id
       JOIN fin.ledger_account a ON a.account_code = l.ledger_account_code
       LEFT JOIN fin.debtor_account d ON d.debtor_account_id = l.debtor_account_id
       LEFT JOIN tally.ledger_profile p ON p.ledger_account_code = a.account_code AND p.workspace_id = l.workspace_id
      WHERE l.workspace_id = $1 AND e.posting_date BETWEEN $2 AND $3 GROUP BY 1, 2`,
    [WS, from, to],
  );
  const groupLine = (primary: string, side: 'dr' | 'cr'): PLLine | null => {
    const ls = rows.filter((r) => primaryOf(r.group_code) === primary)
      .map((r) => ({ name: r.name as string, amount: r2((side === 'dr' ? 1 : -1) * Number(r.dr)) }))
      .filter((l) => l.amount !== 0).sort((a, b) => a.name.localeCompare(b.name));
    if (!ls.length) return null; // Tally leaves out a group with nothing in it
    return { label: groups.find((g) => g.group_code === primary)!.display_name, amount: r2(ls.reduce((t, l) => t + l.amount, 0)), ledgers: ls };
  };
  const inventory = (await bookSwitchOn(c, co.bookId, 'maintain_inventory', to)) === true;
  // Stock values are not worked out yet (periodic books, no opening stock, no stock valuation): shown, but blank.
  const stock = (label: string): PLLine => ({ label, amount: null, note: 'stock valuation not built yet' });
  const sum = (ls: PLLine[]) => r2(ls.reduce((t, l) => t + (l.amount ?? 0), 0));
  const keep = (ls: (PLLine | null)[]) => ls.filter((l): l is PLLine => !!l);

  const tradeDr = keep([inventory ? stock('Opening Stock') : null, groupLine('PURCHASE', 'dr'), groupLine('DIRECT_EXP', 'dr')]);
  const tradeCr = keep([groupLine('SALES', 'cr'), groupLine('DIRECT_INC', 'cr'), inventory ? stock('Closing Stock') : null]);
  const gross = r2(sum(tradeCr) - sum(tradeDr));
  if (gross >= 0) tradeDr.push({ label: 'Gross Profit c/o', amount: gross }); else tradeCr.push({ label: 'Gross Loss c/o', amount: -gross });
  const tradeTotal = Math.max(sum(tradeDr), sum(tradeCr));

  const plDr = keep([gross < 0 ? { label: 'Gross Loss b/f', amount: -gross } : null, groupLine('INDIRECT_EXP', 'dr')]);
  const plCr = keep([gross >= 0 ? { label: 'Gross Profit b/f', amount: gross } : null, groupLine('INDIRECT_INC', 'cr')]);
  const nett = r2(sum(plCr) - sum(plDr));
  if (nett >= 0) plDr.push({ label: 'Nett Profit', amount: nett }); else plCr.push({ label: 'Nett Loss', amount: -nett });
  const plTotal = Math.max(sum(plDr), sum(plCr));

  return { from, to, financialYear: fy?.label ?? null, trading: { debit: tradeDr, credit: tradeCr, total: tradeTotal }, pl: { debit: plDr, credit: plCr, total: plTotal }, nettProfit: nett };
}

/** Tally: Display More Reports > Stock Item Vouchers (03_tally/event003, after_02). Every voucher that moved the item:
 *  a sale goes out (Outwards); a credit note's sales return is shown as a negative outward, "(-)5 NOS (-)25,000.00", as
 *  Tally shows it; a delivery note moves the goods, so an invoice made from a delivery note does not move them again. */
export async function stockItemVouchers(c: Tx, itemCode: string, from: string, to: string) {
  const { rows } = await c.query(
    `SELECT * FROM (
       SELECT s.invoice_date AS date, d.account_name AS party, 'Sales' AS voucher_type, s.invoice_no AS voucher_no, l.quantity AS qty, l.amount AS value
         FROM fin.sales_invoice s JOIN fin.sales_invoice_line l ON l.sales_invoice_id = s.sales_invoice_id
         JOIN fin.debtor_account d ON d.debtor_account_id = s.debtor_account_id
        WHERE s.workspace_id = $1 AND s.stage = 'posted' AND s.document_type = 'invoice' AND l.inventory_item_code = $2
          AND NOT EXISTS (SELECT 1 FROM tally.document_reference r WHERE r.workspace_id = s.workspace_id AND r.from_type = 'sales_invoice' AND r.from_id = s.sales_invoice_id AND r.ref_type = 'delivery_note')
       UNION ALL
       SELECT v.voucher_date, d.account_name, CASE v.voucher_type WHEN 'credit_note' THEN 'Credit Note' ELSE 'Delivery Note' END, v.voucher_no,
              CASE v.voucher_type WHEN 'credit_note' THEN -vl.quantity ELSE vl.quantity END,
              CASE v.voucher_type WHEN 'credit_note' THEN -vl.amount ELSE vl.amount END
         FROM tally.voucher v JOIN tally.voucher_line vl ON vl.voucher_id = v.voucher_id
         LEFT JOIN fin.debtor_account d ON d.debtor_account_id = v.debtor_account_id
        WHERE v.workspace_id = $1 AND vl.item_code = $2 AND v.voucher_type IN ('credit_note', 'delivery_note')
          AND (v.stage = 'posted' OR (v.voucher_type = 'delivery_note' AND v.stage = 'recorded'))
     ) m WHERE date BETWEEN $3 AND $4 ORDER BY date, voucher_no`,
    [WS, itemCode, from, to],
  );
  const lines = rows.map((r) => ({ date: r.date, party: r.party, voucherType: r.voucher_type, voucherNo: r.voucher_no, outwardsQty: Number(r.qty), outwardsValue: r2(Number(r.value)) }));
  const out = r2(lines.reduce((a, l) => a + l.outwardsQty, 0));
  return { itemCode, from, to, lines, totals: { outwardsQty: out, outwardsValue: r2(lines.reduce((a, l) => a + l.outwardsValue, 0)), closingQty: -out } };
}
