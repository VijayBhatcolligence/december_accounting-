// SALES · the sales voucher (Tally F8), event AE-EV-001. Credit and debit notes (S2, S3) come next on the same tables.
// Tally builds the entry from the invoice: party Dr the total, the sales ledger Cr the taxable value, the GST ledgers Cr
// the tax. So does this module, on the SERVER: the screen sends the invoice, never the entry.
// Flow (maker-checker, as the AE app): the maker saves (submitted) → the checker approves → postEntry() → posted.
import { randomUUID } from 'node:crypto';
import { WORKSPACE as WS } from '../../config';
import { insert, nextNumber, type Tx } from '../../db/pool';
import { AppError, forbidden, notFound } from '../../shared/errors';
import { addDays } from '../../shared/money';
import { requireActiveVoucherType, requireCompany, type User } from '../company/company.service';
import { getItem } from '../inventory/inventory.service';
import { openFiscalYear, postEntry, reverseEntry } from '../journal/journal.service';
import { getCustomer } from '../parties/parties.service';
import { calcInvoice } from './sales.calc';
import { addReference, billsForSalesDocument, type RefInput } from '../vouchers/vouchers.service';
import { nextTallyNumber, readDetail, writeDetail, type DetailInput } from '../vouchers/document_detail';
import { queueSalesCancel, queueSalesEntry } from '../engine/entry';

export interface SalesVoucherInput {
  date: string;
  debtorAccountId: string;
  invoiceNo?: string;
  salesLedgerCode: string;
  narration?: string;
  items: { itemCode: string; qty: number; rate: number; discount?: number }[];
  /** Tally Item Invoice: ledger lines typed below the items (Event 002: Service Income – Installation 20,000), each taxed at
   *  its ledger's own GST rate; the tax ledgers are worked out by the app (Tally fills their amounts). */
  ledgers?: { ledgerCode: string; amount: number }[];
  refs?: RefInput[]; // Tally "Delivery Note No(s)", "Order No(s)", Other References: kept in tally.document_reference (1-Dec meeting)
  details?: DetailInput; // Dispatch Details, "Provide GST/e-Way Bill details" (tally.document_detail); Party Details copied, not typed
}

async function taxLedgers(c: Tx) {
  const { rows } = await c.query(
    `SELECT a.account_type, a.account_code, a.display_name FROM fin.ledger_account a JOIN tally.ledger_profile p ON p.ledger_account_code = a.account_code
      WHERE p.workspace_id = $1 AND a.account_type IN ('output_cgst', 'output_sgst', 'output_igst') ORDER BY a.account_code`,
    [WS],
  );
  const by: Record<string, string> = {};
  for (const r of rows) by[r.account_type] ??= r.account_code;
  return by;
}

async function settingOn(c: Tx, bookId: string, code: string, date: string) {
  const { rows } = await c.query(
    `SELECT setting_value FROM fin.book_setting WHERE workspace_id = $1 AND book_id = $2 AND setting_code = $3
      AND effective_from <= $4 AND (effective_until IS NULL OR effective_until > $4)`,
    [WS, bookId, code, date],
  );
  if (!rows.length) throw new AppError('SETTING_MISSING', `No ${code} setting in force on ${date}`, 409);
  return rows[0].setting_value as string;
}

/** Works the invoice out and returns the entry it will post, without saving. The screen shows it before Ctrl+A. */
export async function previewSalesVoucher(c: Tx, input: SalesVoucherInput) {
  const co = await requireCompany(c);
  if (!co.branch) throw new AppError('NO_GST_REGISTRATION', 'Set up GST first (F11 > Enable GST)', 409);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new AppError('DATE_NOT_VALID', 'Date is required', 400, 'date');
  await openFiscalYear(c, co, input.date);
  const party = await getCustomer(c, input.debtorAccountId);
  if (!party.usable) throw new AppError('DEBTOR_ACCOUNT_CLOSED', `${party.name} is closed or blocked`, 409, 'debtorAccountId');
  if (!party.stateGstCode) throw new AppError('PLACE_OF_SUPPLY_UNKNOWN', `${party.name} has no state`, 409, 'debtorAccountId');
  const sales = (await c.query(
    `SELECT a.account_code, a.display_name, p.tally_group_code FROM fin.ledger_account a JOIN tally.ledger_profile p ON p.ledger_account_code = a.account_code
      WHERE p.workspace_id = $1 AND a.account_code = $2`,
    [WS, input.salesLedgerCode],
  )).rows[0];
  if (!sales || sales.tally_group_code !== 'SALES') throw new AppError('NOT_A_SALES_LEDGER', 'Pick a ledger under Sales Accounts', 400, 'salesLedgerCode');
  if (!input.items.length) throw new AppError('MISSING_REQUIRED_DETAILS', 'Add at least one item', 400, 'items');

  const items = [];
  for (const [i, l] of input.items.entries()) {
    if (!(l.qty > 0)) throw new AppError('QUANTITY_NOT_VALID', `Line ${i + 1}: quantity must be more than 0`, 400, `items.${i}.qty`);
    if (!(l.rate >= 0)) throw new AppError('RATE_NOT_VALID', `Line ${i + 1}: rate cannot be negative`, 400, `items.${i}.rate`);
    items.push({ ...l, item: await getItem(c, l.itemCode) });
  }
  // Ledger lines below the items (Tally: any ledger but a party or a tax ledger; GST at the ledger's own rate, 03_tally/event002)
  const extra = [];
  for (const [i, l] of (input.ledgers ?? []).entries()) {
    if (!(l.amount > 0)) throw new AppError('AMOUNT_NOT_VALID', `Ledger line ${i + 1}: amount must be more than 0`, 400, `ledgers.${i}.amount`);
    const g = (await c.query(
      `SELECT a.account_code, a.display_name, a.account_type, p.tally_group_code, p.gst_applicable, p.gst_rate_details, p.gst_rate, p.hsn_sac, p.taxability_type
         FROM fin.ledger_account a JOIN tally.ledger_profile p ON p.ledger_account_code = a.account_code WHERE p.workspace_id = $1 AND a.account_code = $2`,
      [WS, l.ledgerCode],
    )).rows[0];
    if (!g) throw new AppError('LEDGER_NOT_FOUND', `Ledger line ${i + 1}: no such ledger`, 400, `ledgers.${i}.ledgerCode`);
    if (g.account_type) throw new AppError('TAX_LEDGER_IS_WORKED_OUT', `Ledger line ${i + 1}: ${g.display_name} is a tax ledger; its amount is worked out`, 400, `ledgers.${i}.ledgerCode`);
    if (g.gst_applicable && g.gst_rate_details !== 'specify_here')
      throw new AppError('NOT_SUPPORTED_YET', `Ledger line ${i + 1}: ${g.display_name} takes its GST rate from the company or group, which is not built yet`, 400, `ledgers.${i}.ledgerCode`);
    extra.push({ ...l, ledger: g, gstRate: g.gst_applicable && g.taxability_type === 'taxable' ? Number(g.gst_rate) : 0 });
  }
  const calc = calcInvoice(co.branch.stateGstCode, party.stateGstCode, [
    ...items.map((x) => ({ qty: x.qty, rate: x.rate, discount: x.discount, gstRate: x.item.gst_applicable ? Number(x.item.gst_rate) : 0 })),
    ...extra.map((x) => ({ qty: 1, rate: x.amount, gstRate: x.gstRate })),
  ]);
  const tax = await taxLedgers(c);
  const need = calc.intraState ? ['output_cgst', 'output_sgst'] : ['output_igst'];
  for (const t of need)
    if ((t === 'output_igst' ? calc.igst : t === 'output_cgst' ? calc.cgst : calc.sgst) > 0 && !tax[t])
      throw new AppError('TAX_LEDGER_MISSING', `Create the ${{ output_cgst: 'Output CGST', output_sgst: 'Output SGST', output_igst: 'Output IGST' }[t]} ledger first (under Duties & Taxes, type of duty GST)`, 409);

  const lines: { side: 'Dr' | 'Cr'; ledgerCode: string; debtorAccountId?: string; amount: number; itemCode?: string; qty?: number; detail?: { unit: string; rate: number; discount: number; hsn: string | null; gstRate: number }; label: string }[] = [
    { side: 'Dr', ledgerCode: party.ledgerCode, debtorAccountId: party.debtorAccountId, amount: calc.total, label: party.name },
    ...items.map((x, i) => ({
      side: 'Cr' as const, ledgerCode: sales.account_code as string, amount: calc.lines[i].taxable, itemCode: x.item.item_code, qty: x.qty, label: sales.display_name as string,
      detail: { unit: x.item.unit_code, rate: x.rate, discount: x.discount ?? 0, hsn: x.item.hsn_sac, gstRate: x.item.gst_applicable ? Number(x.item.gst_rate) : 0 },
    })),
    ...extra.map((x, i) => ({
      side: 'Cr' as const, ledgerCode: x.ledger.account_code as string, amount: calc.lines[items.length + i].taxable, label: x.ledger.display_name as string,
      detail: { unit: null as unknown as string, rate: x.amount, discount: 0, hsn: x.ledger.hsn_sac as string | null, gstRate: x.gstRate },
    })),
  ];
  const names = async (code: string) => (await c.query('SELECT display_name FROM fin.ledger_account WHERE account_code = $1', [code])).rows[0].display_name as string;
  if (calc.cgst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_cgst, amount: calc.cgst, label: await names(tax.output_cgst) });
  if (calc.sgst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_sgst, amount: calc.sgst, label: await names(tax.output_sgst) });
  if (calc.igst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_igst, amount: calc.igst, label: await names(tax.output_igst) });
  return { company: co, party, calc, lines, placeOfSupply: party.stateGstCode, dueDate: addDays(input.date, party.creditDays) };
}

/** Tally's numbering (03_tally/rules_check/2026-12-04, r03, r06, r07): with Method Automatic the No. cannot be changed on
 *  Alter; duplicates are refused only when the voucher type says "Prevent creating duplicate Voucher Nos" (Manual Override,
 *  Manual; default No). Our app does as Tally; the engine's own rules (one number per GSTIN a year) are the engine's. */
async function salesNumbering(c: Tx) {
  const r = (await c.query(`SELECT numbering_method, prevent_duplicates FROM tally.voucher_type WHERE workspace_id = $1 AND voucher_type_code = 'SALES'`, [WS])).rows[0];
  return { method: (r?.numbering_method ?? 'automatic') as string, preventDuplicates: !!r?.prevent_duplicates };
}

async function assertNumberFree(c: Tx, branchId: string, invoiceNo: string, date: string, selfOriginalId: string | null) {
  const n = await salesNumbering(c);
  if (!n.preventDuplicates) return;
  const { rows } = await c.query(
    `SELECT internal_ref_no, stage FROM fin.sales_invoice
      WHERE workspace_id = $1 AND branch_id = $2 AND invoice_key = upper(regexp_replace($3, '\\s', '', 'g'))
        AND invoice_financial_year = (extract(year FROM $4::date)::int - CASE WHEN extract(month FROM $4::date) < 4 THEN 1 ELSE 0 END)
        AND stage NOT IN ('rejected', 'amended') AND ($5::uuid IS NULL OR original_sales_invoice_id <> $5)`,
    [WS, branchId, invoiceNo, date, selfOriginalId],
  );
  if (rows.length) throw new AppError('DUPLICATE_INVOICE', `${invoiceNo} is already used this financial year (${rows[0].internal_ref_no}). The Sales voucher type prevents duplicate numbers.`, 409, 'invoiceNo');
}

async function assertNumberChangeAllowed(c: Tx, was: string, now: string) {
  if (now === was) return;
  const n = await salesNumbering(c);
  if (n.method === 'automatic' || n.method === 'multi_user_auto')
    throw new AppError('NUMBER_IS_AUTOMATIC', `The Sales voucher type numbers automatically (${was}), so the number cannot be typed or changed, as in Tally. To type numbers, set its Method of Voucher Numbering to Automatic (Manual Override).`, 400, 'invoiceNo');
}

/** Tally warns, and goes on, when a customer gets a second bill of the same name: "'SI/26-27/0420' has been used earlier!"
 *  (03_tally/rules_check/2026-12-04, r11, r12). Our app does the same: the voucher is saved, with this warning. */
async function billNameWarning(c: Tx, debtorAccountId: string, invoiceNo: string, selfOriginalId: string | null) {
  const { rows } = await c.query(
    `SELECT 1 FROM fin.sales_invoice WHERE workspace_id = $1 AND debtor_account_id = $2 AND document_type = 'invoice'
        AND invoice_key = upper(regexp_replace($3, '\\s', '', 'g')) AND stage IN ('submitted', 'posted')
        AND ($4::uuid IS NULL OR original_sales_invoice_id <> $4)`,
    [WS, debtorAccountId, invoiceNo, selfOriginalId],
  );
  return rows.length ? `'${invoiceNo}' has been used earlier!` : null;
}
const withWarning = <T extends object>(v: T, w: string | null) => (w ? { ...v, warnings: [w] } : v);

/** A note waiting (maker-checker mode) against a posted invoice must be decided before the invoice changes. Receipts already
 *  set against its bill do NOT stop an alteration or a cancel: Tally allows both and the receipt stays against the bill name,
 *  showing as a credit (03_tally/rules_check/2026-12-04, r14–r19). */
async function assertNothingStandsOn(c: Tx, inv: Record<string, any>, _change: { cancel?: boolean; invoiceNo?: string; debtorAccountId?: string; total?: number }) {
  const note = (await c.query(`SELECT internal_ref_no FROM fin.sales_invoice WHERE workspace_id = $1 AND against_sales_invoice_id = $2 AND stage IN ('draft', 'submitted')`, [WS, inv.sales_invoice_id])).rows[0];
  if (note) throw new AppError('NOTE_WAITING', `A note against ${inv.invoice_no} (${note.internal_ref_no}) waits for the Accounts Manager: decide it first`, 409);
}

/** The rate Tally offers when an item is picked on a Sales voucher. The item has no Standard Selling Price (Tally's export
 *  of 3-Dec: STANDARDPRICELIST empty), so Tally offered the rate of the earlier sales (5,000.00, seen on 7-Dec, SI/26-27/0422).
 *  Rule here: the last posted rate for this item to this party; else to any party; else none. Which one Tally prefers when
 *  they differ is still to verify in TallyPrime (03_tally/reference). Always editable on the screen. */
export async function lastSalesRate(c: Tx, q: { itemCode: string; debtorAccountId?: string | null; date: string }) {
  const { rows } = await c.query(
    `SELECT x.rate, (s.debtor_account_id IS NOT DISTINCT FROM $3::uuid) AS same_party
       FROM fin.sales_invoice s
       JOIN fin.sales_invoice_line l ON l.sales_invoice_id = s.sales_invoice_id
       JOIN fin.sales_invoice_line_detail x ON x.sales_invoice_line_id = l.sales_invoice_line_id
      WHERE s.workspace_id = $1 AND s.document_type = 'invoice' AND s.stage = 'posted'
        AND l.inventory_item_code = $2 AND x.rate IS NOT NULL AND s.invoice_date <= $4::date
      ORDER BY same_party DESC, s.invoice_date DESC, s.decided_at DESC NULLS LAST
      LIMIT 1`,
    [WS, q.itemCode, q.debtorAccountId || null, q.date],
  );
  const r = rows[0];
  return r ? { rate: Number(r.rate), from: r.same_party ? 'party' : 'item' } : { rate: null, from: null };
}

/** Lines, item details, references and the Tally details of a sales voucher: written at creation and again on Alter. */
async function writeBody(c: Tx, id: string, p: Awaited<ReturnType<typeof previewSalesVoucher>>, input: SalesVoucherInput, num: { no: number | null; period: string | null; text: string | null }) {
  let n = 0;
  for (const l of p.lines) {
    const line = await insert(c, 'fin.sales_invoice_line', {
      workspace_id: WS, sales_invoice_id: id, line_no: ++n, side: l.side, ledger_account_code: l.debtorAccountId ? null : l.ledgerCode,
      debtor_account_id: l.debtorAccountId ?? null, inventory_item_code: l.itemCode ?? null, quantity: l.qty ?? null, amount: l.amount,
    });
    if (l.detail)
      await insert(c, 'fin.sales_invoice_line_detail', {
        sales_invoice_line_id: line.sales_invoice_line_id, workspace_id: WS, unit_code: l.detail.unit, rate: l.detail.rate, discount: l.detail.discount,
        hsn_sac: l.detail.hsn, gst_rate: l.detail.gstRate,
        godown_name: l.itemCode ? 'Main Location' : null, batch_name: l.itemCode ? 'Primary Batch' : null, // Tally's defaults when godowns and batches are off (XML BATCHALLOCATIONS); none on a ledger line
      });
  }
  for (const r of input.refs ?? []) await addReference(c, 'sales_invoice', id, r);
  // Tally: Sales No. 1 … in Item Invoice mode; Party Details copied at issue (P&C rule "keep what you used").
  // Tally's heading on the GST sub-screen: "Local Sales - Taxable" (same state) or "Interstate Sales - Taxable".
  const nature = `${p.calc.intraState ? 'Local' : 'Interstate'} Sales - ${p.calc.cgst + p.calc.sgst + p.calc.igst > 0 ? 'Taxable' : 'Exempt'}`;
  await writeDetail(c, {
    sourceType: 'sales_invoice', sourceId: id, type: 'Sales', tallyNo: num.no, tallyNoPeriod: num.period, tallyNumber: num.text, debtorAccountId: input.debtorAccountId,
    natureOfTransaction: nature, d: { voucherMode: 'item_invoice', ...input.details },
  });
}

/** Ctrl+A by the maker: the voucher is saved and waits for the checker; or, as Tally's Optional voucher (L), it is kept
 *  without touching the books (stage 'draft' in our tables) until the maker makes it regular. */
async function createSalesVoucher(c: Tx, user: User, input: SalesVoucherInput, mode: 'submit' | 'draft') {
  if (user.role !== 'maker') throw forbidden('The Accounts Executive records vouchers; the Accounts Manager approves them');
  await requireActiveVoucherType(c, 'sales_invoice');
  const p = await previewSalesVoucher(c, input);
  const co = p.company;
  // Tally's voucher number comes from Voucher Type Alteration (prefix, starting number, width, prefill, restart); it is also
  // the GST invoice number unless one is typed (Event 001: SI/26-27/0420 from prefix "SI/26-27/", start 420, width 4, prefill).
  const num = await nextTallyNumber(c, co.operatedPartyId, 'Sales', input.date);
  const invoiceNo = input.invoiceNo?.trim() || num.text;
  await assertNumberChangeAllowed(c, num.text, invoiceNo); // r09, r10: with Automatic, Tally's No. cannot be typed
  await assertNumberFree(c, co.branch!.branchId, invoiceNo, input.date, null);
  const warning = await billNameWarning(c, p.party.debtorAccountId, invoiceNo, null);
  const internal = `SV-${String(await nextNumber(c, WS, co.operatedPartyId, 'sales_voucher')).padStart(4, '0')}`;
  const id = randomUUID(); // the record's UUID: the engine's source_key, the same for the record's whole life
  const inv = await insert(c, 'fin.sales_invoice', {
    sales_invoice_id: id, workspace_id: WS, operated_party_id: co.operatedPartyId, branch_id: co.branch!.branchId, debtor_account_id: p.party.debtorAccountId,
    internal_ref_no: internal, original_sales_invoice_id: id, posting_date: input.date, invoice_no: invoiceNo, invoice_date: input.date, due_date: p.dueDate,
    narration: input.narration ?? null, document_type: 'invoice', inventory_mode: await settingOn(c, co.bookId, 'inventory_mode', input.date), costing_method: null,
    stage: mode === 'draft' ? 'draft' : 'submitted', submitted_by_contact_id: user.contactId, submitted_at: new Date(), // made by: the maker who saved it
  });
  await writeBody(c, id, p, input, num);
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: 1, operation: mode === 'draft' ? 'save_draft' : 'submit', row_snapshot: JSON.stringify(inv), performer_contact_id: user.contactId });
  return withWarning(await getSalesVoucher(c, id), warning);
}

export const submitSalesVoucher = (c: Tx, user: User, input: SalesVoucherInput) => createSalesVoucher(c, user, input, 'submit');
export const saveSalesDraft = (c: Tx, user: User, input: SalesVoucherInput) => createSalesVoucher(c, user, input, 'draft');

/** Alter (Tally: Day Book → Enter: Alter). An Optional voucher, or one the checker rejected, is changed in place (it becomes
 *  Optional again). A posted one is altered as Tally allows (r01, r02): with our maker-checker the alteration waits as a new
 *  row; on approval the old entry is reversed and the new one posted. The number follows the voucher type (Automatic: fixed). */
export async function alterSalesVoucher(c: Tx, user: User, id: string, input: SalesVoucherInput) {
  if (user.role !== 'maker') throw forbidden('The Accounts Executive alters vouchers');
  const inv = (await c.query('SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2 FOR UPDATE', [WS, id])).rows[0];
  if (!inv) throw notFound('Sales voucher');
  if (inv.document_type !== 'invoice') throw new AppError('NOT_A_SALES_INVOICE', 'Only a sales invoice is altered here', 409);
  if (inv.stage === 'posted') return alterPostedSalesVoucher(c, user, inv, input);
  if (inv.stage === 'amended' || inv.stage === 'cancelled') throw new AppError('NOT_CURRENT', `This version is ${inv.stage}; alter the current one`, 409);
  if (inv.stage === 'submitted') throw new AppError('WAITING_FOR_APPROVAL', 'It waits for the Accounts Manager. Ask them to reject it, then alter it.', 409);
  const p = await previewSalesVoucher(c, input);
  const fy = (d: string) => Number(d.slice(0, 4)) - (Number(d.slice(5, 7)) < 4 ? 1 : 0);
  if (fy(input.date) !== fy(inv.invoice_date as string)) throw new AppError('DATE_CHANGES_YEAR', 'The date must stay in the same financial year: its number belongs to that year', 400, 'date');
  const old = await readDetail(c, 'sales_invoice', id);
  const invoiceNo = input.invoiceNo?.trim() || inv.invoice_no;
  await assertNumberChangeAllowed(c, inv.invoice_no, invoiceNo);
  await assertNumberFree(c, inv.branch_id, invoiceNo, input.date, inv.original_sales_invoice_id);
  const warning = await billNameWarning(c, p.party.debtorAccountId, invoiceNo, inv.original_sales_invoice_id);
  await c.query('DELETE FROM fin.sales_invoice_line_detail WHERE sales_invoice_line_id IN (SELECT sales_invoice_line_id FROM fin.sales_invoice_line WHERE workspace_id = $1 AND sales_invoice_id = $2)', [WS, id]);
  await c.query('DELETE FROM fin.sales_invoice_line WHERE workspace_id = $1 AND sales_invoice_id = $2', [WS, id]);
  await c.query("DELETE FROM tally.document_reference WHERE workspace_id = $1 AND from_type = 'sales_invoice' AND from_id = $2", [WS, id]);
  await c.query("DELETE FROM tally.document_detail WHERE workspace_id = $1 AND source_type = 'sales_invoice' AND source_id = $2", [WS, id]);
  const { rows } = await c.query(
    `UPDATE fin.sales_invoice SET debtor_account_id = $3, posting_date = $4, invoice_no = $5, invoice_date = $4, due_date = $6, narration = $7,
            stage = 'draft', decided_by_contact_id = NULL, decided_at = NULL, decision_reason = NULL, version_number = version_number + 1, updated_at = now()
      WHERE workspace_id = $1 AND sales_invoice_id = $2 RETURNING *`,
    [WS, id, p.party.debtorAccountId, input.date, invoiceNo, p.dueDate, input.narration ?? null],
  );
  await writeBody(c, id, p, input, { no: old?.tally_voucher_no ?? null, period: old?.tally_no_period ?? null, text: old?.tally_voucher_number ?? null });
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: rows[0].version_number, operation: 'alter', reason: inv.stage === 'rejected' ? `was rejected: ${inv.decision_reason}` : null, row_snapshot: JSON.stringify(rows[0]), performer_contact_id: user.contactId });
  return withWarning(await getSalesVoucher(c, id), warning);
}

async function alterPostedSalesVoucher(c: Tx, user: User, inv: Record<string, any>, input: SalesVoucherInput) {
  const waiting = (await c.query(`SELECT internal_ref_no FROM fin.sales_invoice WHERE workspace_id = $1 AND amends_sales_invoice_id = $2 AND stage IN ('draft', 'submitted')`, [WS, inv.sales_invoice_id])).rows[0];
  if (waiting) throw new AppError('ALTERATION_WAITING', `An alteration of ${inv.invoice_no} (${waiting.internal_ref_no}) already waits for the Accounts Manager`, 409);
  const p = await previewSalesVoucher(c, input);
  const fy = (d: string) => Number(d.slice(0, 4)) - (Number(d.slice(5, 7)) < 4 ? 1 : 0);
  if (fy(input.date) !== fy(inv.invoice_date as string)) throw new AppError('DATE_CHANGES_YEAR', 'The date must stay in the same financial year: its number belongs to that year', 400, 'date');
  const invoiceNo = input.invoiceNo?.trim() || inv.invoice_no;
  await assertNumberChangeAllowed(c, inv.invoice_no, invoiceNo);
  await assertNumberFree(c, inv.branch_id, invoiceNo, input.date, inv.original_sales_invoice_id);
  const warning = await billNameWarning(c, p.party.debtorAccountId, invoiceNo, inv.original_sales_invoice_id);
  await assertNothingStandsOn(c, inv, { invoiceNo, debtorAccountId: p.party.debtorAccountId, total: p.calc.total });
  const old = await readDetail(c, 'sales_invoice', inv.sales_invoice_id);
  // The next revision of the chain (a rejected alteration keeps its number and ref, so count from the highest).
  const revision = Number((await c.query('SELECT max(revision_no) AS m FROM fin.sales_invoice WHERE workspace_id = $1 AND original_sales_invoice_id = $2', [WS, inv.original_sales_invoice_id])).rows[0].m) + 1;
  const id = randomUUID();
  const row = await insert(c, 'fin.sales_invoice', {
    sales_invoice_id: id, workspace_id: WS, operated_party_id: inv.operated_party_id, branch_id: inv.branch_id, debtor_account_id: p.party.debtorAccountId,
    internal_ref_no: `${String(inv.internal_ref_no).split('/A')[0]}/A${revision}`, amends_sales_invoice_id: inv.sales_invoice_id, original_sales_invoice_id: inv.original_sales_invoice_id,
    revision_no: revision, posting_date: input.date, invoice_no: invoiceNo, invoice_date: input.date, due_date: p.dueDate, narration: input.narration ?? null,
    document_type: 'invoice', inventory_mode: inv.inventory_mode, costing_method: inv.costing_method, stage: 'submitted', submitted_by_contact_id: user.contactId, submitted_at: new Date(),
  });
  // The Tally number stays with the voucher (Retain Original Voucher No.): this version carries it too.
  await writeBody(c, id, p, input, { no: old?.tally_voucher_no ?? null, period: old?.tally_no_period ?? null, text: old?.tally_voucher_number ?? null });
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: 1, operation: 'alter', reason: `alteration of ${inv.invoice_no} (${inv.internal_ref_no}), posted`, row_snapshot: JSON.stringify(row), performer_contact_id: user.contactId });
  return withWarning(await getSalesVoucher(c, id), warning);
}

/** The maker makes an Optional voucher regular (Tally: L toggles Optional) and sends it to the checker. */
export async function submitSalesDraft(c: Tx, user: User, id: string) {
  if (user.role !== 'maker') throw forbidden('The Accounts Executive sends vouchers for approval');
  const inv = (await c.query('SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2 FOR UPDATE', [WS, id])).rows[0];
  if (!inv) throw notFound('Sales voucher');
  if (inv.stage !== 'draft') throw new AppError('NOT_OPTIONAL', `This voucher is ${inv.stage}`, 409);
  const { rows } = await c.query(
    `UPDATE fin.sales_invoice SET stage = 'submitted', submitted_by_contact_id = $3, submitted_at = now(), version_number = version_number + 1, updated_at = now()
      WHERE workspace_id = $1 AND sales_invoice_id = $2 RETURNING *`,
    [WS, id, user.contactId],
  );
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: rows[0].version_number, operation: 'submit', row_snapshot: JSON.stringify(rows[0]), performer_contact_id: user.contactId });
  return getSalesVoucher(c, id);
}

/** The checker approves: the entry is posted in the same transaction, through the journal's one door. */
export async function approveSalesVoucher(c: Tx, user: User, id: string) {
  if (user.role !== 'checker') throw forbidden('Only the Accounts Manager approves a voucher');
  const co = await requireCompany(c);
  const { rows } = await c.query('SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2 FOR UPDATE', [WS, id]);
  const inv = rows[0];
  if (!inv) throw notFound('Sales voucher');
  if (inv.stage !== 'submitted') throw new AppError('NOT_WAITING', `This voucher is ${inv.stage}`, 409);
  if (inv.submitted_by_contact_id === user.contactId) throw new AppError('MAKER_MAY_NOT_DECIDE', 'The person who recorded it cannot approve it', 409);
  const lines = (await c.query('SELECT * FROM fin.sales_invoice_line WHERE workspace_id = $1 AND sales_invoice_id = $2 ORDER BY line_no', [WS, id])).rows;
  const customer = inv.debtor_account_id ? await getCustomer(c, inv.debtor_account_id) : null;
  const journalId = await postEntry(c, co, {
    date: inv.posting_date, voucherType: 'sales', sourceDocumentId: id, sourceRef: inv.invoice_no, narration: inv.narration ?? `Sales ${inv.invoice_no}`,
    postedBy: user.contactId,
    // One journal line per ledger and side, as Tally posts it: two items on Sales – Domestic give one Sales line
    // (03_tally/event002, check_03); the item lines stay on the invoice.
    lines: [...lines.reduce((m, l) => {
      const ledgerCode = l.debtor_account_id ? customer!.ledgerCode : l.ledger_account_code;
      const k = `${l.side}|${ledgerCode}|${l.debtor_account_id ?? ''}`;
      const x = m.get(k) ?? { ledgerCode, debtorAccountId: l.debtor_account_id, debit: 0, credit: 0 };
      if (l.side === 'Dr') x.debit = Math.round((x.debit + Number(l.amount)) * 100) / 100;
      else x.credit = Math.round((x.credit + Number(l.amount)) * 100) / 100;
      return m.set(k, x);
    }, new Map<string, { ledgerCode: string; debtorAccountId: string | null; debit: number; credit: number }>()).values()],
  });
  await c.query(
    `UPDATE fin.sales_invoice SET stage = 'posted', decided_by_contact_id = $3, decided_at = now(), journal_entry_id = $4, version_number = version_number + 1, updated_at = now()
      WHERE workspace_id = $1 AND sales_invoice_id = $2`,
    [WS, id, user.contactId, journalId],
  );
  if (inv.amends_sales_invoice_id) {
    // Tally's Alter of a posted voucher: the old entry stops counting (reversed, kept on record), the new one counts.
    const old = (await c.query('SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2 FOR UPDATE', [WS, inv.amends_sales_invoice_id])).rows[0];
    if (old?.stage !== 'posted') throw new AppError('NOT_CURRENT', 'The voucher this alters is no longer the posted one', 409);
    await reverseEntry(c, co, old.journal_entry_id, user.contactId, `Altered: ${old.invoice_no} (${old.internal_ref_no}) replaced by ${inv.internal_ref_no}`);
    await c.query('DELETE FROM tally.bill_allocation WHERE workspace_id = $1 AND journal_entry_id = $2', [WS, old.journal_entry_id]);
    const up = await c.query(`UPDATE fin.sales_invoice SET stage = 'amended', version_number = version_number + 1, updated_at = now() WHERE workspace_id = $1 AND sales_invoice_id = $2 RETURNING version_number`, [WS, old.sales_invoice_id]);
    await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: old.sales_invoice_id, version_number: up.rows[0].version_number, operation: 'amended', reason: `replaced by ${inv.internal_ref_no}`, row_snapshot: JSON.stringify({ stage: 'amended' }), performer_contact_id: user.contactId });
  }
  await billsForSalesDocument(c, inv, journalId); // bill-wise: New Ref for an invoice, Agst Ref for a note (tally.bill_allocation)
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: inv.version_number + 1, operation: 'decide', row_snapshot: JSON.stringify({ stage: 'posted', journal_entry_id: journalId }), performer_contact_id: user.contactId });
  await insert(c, 'fin.outbox', {
    event_id: randomUUID(), workspace_id: WS, event_type: inv.document_type === 'invoice' ? 'sales.voucher.posted' : `sales.${inv.document_type}.posted`, aggregate_type: 'sales_invoice', aggregate_id: id,
    payload: JSON.stringify({ invoiceNo: inv.invoice_no, journalEntryId: journalId }), occurred_at: new Date(),
  });
  // The Accounting Engine's common form v0.1: the entry is built now, in the same transaction, and waits in the outbox.
  if (inv.document_type === 'invoice') await queueSalesEntry(c, id);
  return getSalesVoucher(c, id);
}

/** Tally: X Cancel Vch on a posted voucher (r01). The entry is reversed, the voucher keeps its number, marked cancelled.
 *  With our maker-checker, the Accounts Manager cancels (a change to the books needs the checker). */
export async function cancelSalesVoucher(c: Tx, user: User, id: string, reason: string) {
  if (user.role !== 'checker') throw forbidden('Only the Accounts Manager cancels a posted voucher');
  if (!reason?.trim()) throw new AppError('NO_REASON_GIVEN', 'Say why it is cancelled', 400, 'reason');
  const co = await requireCompany(c);
  const inv = (await c.query('SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2 FOR UPDATE', [WS, id])).rows[0];
  if (!inv) throw notFound('Sales voucher');
  if (inv.document_type !== 'invoice') throw new AppError('NOT_A_SALES_INVOICE', 'Only a sales invoice is cancelled here', 409);
  if (inv.stage !== 'posted') throw new AppError('NOT_POSTED', `This voucher is ${inv.stage}; only a posted one is cancelled`, 409);
  const waiting = (await c.query(`SELECT 1 FROM fin.sales_invoice WHERE workspace_id = $1 AND amends_sales_invoice_id = $2 AND stage IN ('draft', 'submitted')`, [WS, id])).rows[0];
  if (waiting) throw new AppError('ALTERATION_WAITING', 'An alteration of this voucher waits: approve or reject it first', 409);
  await assertNothingStandsOn(c, inv, { cancel: true });
  const rev = await reverseEntry(c, co, inv.journal_entry_id, user.contactId, `Cancelled: ${inv.invoice_no} (${reason.trim()})`);
  await c.query('DELETE FROM tally.bill_allocation WHERE workspace_id = $1 AND journal_entry_id = $2', [WS, inv.journal_entry_id]);
  const { rows } = await c.query(
    `UPDATE fin.sales_invoice SET stage = 'cancelled', cancelled_by_contact_id = $3, cancelled_at = now(), cancel_reason = $4, cancel_journal_entry_id = $5,
            version_number = version_number + 1, updated_at = now() WHERE workspace_id = $1 AND sales_invoice_id = $2 RETURNING *`,
    [WS, id, user.contactId, reason.trim(), rev],
  );
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: rows[0].version_number, operation: 'cancel', reason: reason.trim(), row_snapshot: JSON.stringify(rows[0]), performer_contact_id: user.contactId });
  await queueSalesCancel(c, id);
  return getSalesVoucher(c, id);
}

export async function rejectSalesVoucher(c: Tx, user: User, id: string, reason: string) {
  if (user.role !== 'checker') throw forbidden('Only the Accounts Manager decides on a voucher');
  if (!reason?.trim()) throw new AppError('NO_REASON_GIVEN', 'Say why it is rejected', 400, 'reason');
  const { rows } = await c.query('SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2 FOR UPDATE', [WS, id]);
  const inv = rows[0];
  if (!inv) throw notFound('Sales voucher');
  if (inv.stage !== 'submitted') throw new AppError('NOT_WAITING', `This voucher is ${inv.stage}`, 409);
  if (inv.submitted_by_contact_id === user.contactId) throw new AppError('MAKER_MAY_NOT_DECIDE', 'The person who recorded it cannot decide on it', 409);
  await c.query(
    `UPDATE fin.sales_invoice SET stage = 'rejected', decided_by_contact_id = $3, decided_at = now(), decision_reason = $4, version_number = version_number + 1, updated_at = now()
      WHERE workspace_id = $1 AND sales_invoice_id = $2`,
    [WS, id, user.contactId, reason],
  );
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: inv.version_number + 1, operation: 'decide', reason, row_snapshot: JSON.stringify({ stage: 'rejected' }), performer_contact_id: user.contactId });
  return getSalesVoucher(c, id);
}

export async function getSalesVoucher(c: Tx, id: string) {
  const { rows } = await c.query(
    `SELECT s.*, d.account_name AS party_name FROM fin.sales_invoice s LEFT JOIN fin.debtor_account d ON d.debtor_account_id = s.debtor_account_id
      WHERE s.workspace_id = $1 AND s.sales_invoice_id = $2`,
    [WS, id],
  );
  if (!rows[0]) throw notFound('Sales voucher');
  const lines = (await c.query(
    `SELECT l.line_no, l.side, l.amount, l.quantity, l.inventory_item_code, l.ledger_account_code, coalesce(a.display_name, d.account_name) AS ledger, i.display_name AS item,
            x.rate, x.discount, x.unit_code, x.hsn_sac, x.gst_rate, x.godown_name, x.batch_name
       FROM fin.sales_invoice_line l
       LEFT JOIN fin.ledger_account a ON a.account_code = l.ledger_account_code
       LEFT JOIN fin.debtor_account d ON d.debtor_account_id = l.debtor_account_id
       LEFT JOIN tally.stock_item i ON i.workspace_id = l.workspace_id AND i.item_code = l.inventory_item_code
       LEFT JOIN fin.sales_invoice_line_detail x ON x.sales_invoice_line_id = l.sales_invoice_line_id
      WHERE l.workspace_id = $1 AND l.sales_invoice_id = $2 ORDER BY l.line_no`,
    [WS, id],
  )).rows;
  const r = rows[0];
  const detail = await readDetail(c, 'sales_invoice', id);
  const refs = (await c.query(`SELECT ref_type, ref_no, ref_id FROM tally.document_reference WHERE from_type = 'sales_invoice' AND from_id = $1 ORDER BY recorded_at`, [id])).rows;
  return {
    id: r.sales_invoice_id, ref: r.internal_ref_no, tallyNo: detail?.tally_voucher_no ?? null, invoiceNo: r.invoice_no, date: r.invoice_date, dueDate: r.due_date, party: r.party_name, debtorAccountId: r.debtor_account_id, stage: r.stage,
    documentType: r.document_type, noteReason: r.note_reason, narration: r.narration, inventoryMode: r.inventory_mode, journalEntryId: r.journal_entry_id,
    decisionReason: r.decision_reason, revisionNo: r.revision_no, amendsId: r.amends_sales_invoice_id, originalId: r.original_sales_invoice_id,
    cancelledAt: r.cancelled_at, cancelReason: r.cancel_reason, lines, detail, refs,
  };
}

export async function listSalesVouchers(c: Tx, stage?: string) {
  const { rows } = await c.query(
    `SELECT s.sales_invoice_id AS id, s.internal_ref_no AS ref, s.invoice_no, s.invoice_date AS date, s.stage, d.account_name AS party, s.debtor_account_id, s.document_type, s.revision_no,
            (SELECT sum(amount) FROM fin.sales_invoice_line l WHERE l.sales_invoice_id = s.sales_invoice_id AND l.debtor_account_id IS NOT NULL) AS total
       FROM fin.sales_invoice s LEFT JOIN fin.debtor_account d ON d.debtor_account_id = s.debtor_account_id
      WHERE s.workspace_id = $1 AND ($2::text IS NULL OR s.stage = $2) ORDER BY s.invoice_date DESC, s.internal_ref_no DESC`,
    [WS, stage ?? null],
  );
  return rows;
}
