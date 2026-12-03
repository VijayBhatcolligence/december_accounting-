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
import { openFiscalYear, postEntry } from '../journal/journal.service';
import { getCustomer } from '../parties/parties.service';
import { calcInvoice } from './sales.calc';
import { addReference, billsForSalesDocument, type RefInput } from '../vouchers/vouchers.service';
import { nextTallyNumber, readDetail, writeDetail, type DetailInput } from '../vouchers/document_detail';

export interface SalesVoucherInput {
  date: string;
  debtorAccountId: string;
  invoiceNo?: string;
  salesLedgerCode: string;
  narration?: string;
  items: { itemCode: string; qty: number; rate: number; discount?: number }[];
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
  const calc = calcInvoice(co.branch.stateGstCode, party.stateGstCode, items.map((x) => ({ qty: x.qty, rate: x.rate, discount: x.discount, gstRate: x.item.gst_applicable ? Number(x.item.gst_rate) : 0 })));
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
  ];
  const names = async (code: string) => (await c.query('SELECT display_name FROM fin.ledger_account WHERE account_code = $1', [code])).rows[0].display_name as string;
  if (calc.cgst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_cgst, amount: calc.cgst, label: await names(tax.output_cgst) });
  if (calc.sgst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_sgst, amount: calc.sgst, label: await names(tax.output_sgst) });
  if (calc.igst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_igst, amount: calc.igst, label: await names(tax.output_igst) });
  return { company: co, party, calc, lines, placeOfSupply: party.stateGstCode, dueDate: addDays(input.date, party.creditDays) };
}

/** Ctrl+A by the maker: the voucher is saved and waits for the checker. */
export async function submitSalesVoucher(c: Tx, user: User, input: SalesVoucherInput) {
  if (user.role !== 'maker') throw forbidden('The Accounts Executive records vouchers; the Accounts Manager approves them');
  await requireActiveVoucherType(c, 'sales_invoice');
  const p = await previewSalesVoucher(c, input);
  const co = p.company;
  // Tally's voucher number comes from Voucher Type Alteration (prefix, starting number, width, prefill, restart); it is also
  // the GST invoice number unless one is typed (Event 001: SI/26-27/0420 from prefix "SI/26-27/", start 420, width 4, prefill).
  const num = await nextTallyNumber(c, co.operatedPartyId, 'Sales', input.date);
  const invoiceNo = input.invoiceNo?.trim() || num.text;
  const internal = `SV-${String(await nextNumber(c, WS, co.operatedPartyId, 'sales_voucher')).padStart(4, '0')}`;
  const id = randomUUID();
  const inv = await insert(c, 'fin.sales_invoice', {
    sales_invoice_id: id, workspace_id: WS, operated_party_id: co.operatedPartyId, branch_id: co.branch!.branchId, debtor_account_id: p.party.debtorAccountId,
    internal_ref_no: internal, original_sales_invoice_id: id, posting_date: input.date, invoice_no: invoiceNo, invoice_date: input.date, due_date: p.dueDate,
    narration: input.narration ?? null, document_type: 'invoice', inventory_mode: await settingOn(c, co.bookId, 'inventory_mode', input.date), costing_method: null,
    stage: 'submitted', submitted_by_contact_id: user.contactId, submitted_at: new Date(),
  });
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
        godown_name: 'Main Location', batch_name: 'Primary Batch', // Tally's defaults when godowns and batches are off (XML BATCHALLOCATIONS)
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
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: 1, operation: 'submit', row_snapshot: JSON.stringify(inv), performer_contact_id: user.contactId });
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
    lines: lines.map((l) => ({
      ledgerCode: l.debtor_account_id ? customer!.ledgerCode : l.ledger_account_code, debtorAccountId: l.debtor_account_id,
      debit: l.side === 'Dr' ? Number(l.amount) : 0, credit: l.side === 'Cr' ? Number(l.amount) : 0,
    })),
  });
  await c.query(
    `UPDATE fin.sales_invoice SET stage = 'posted', decided_by_contact_id = $3, decided_at = now(), journal_entry_id = $4, version_number = version_number + 1, updated_at = now()
      WHERE workspace_id = $1 AND sales_invoice_id = $2`,
    [WS, id, user.contactId, journalId],
  );
  await billsForSalesDocument(c, inv, journalId); // bill-wise: New Ref for an invoice, Agst Ref for a note (tally.bill_allocation)
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: inv.version_number + 1, operation: 'decide', row_snapshot: JSON.stringify({ stage: 'posted', journal_entry_id: journalId }), performer_contact_id: user.contactId });
  await insert(c, 'fin.outbox', {
    event_id: randomUUID(), workspace_id: WS, event_type: inv.document_type === 'invoice' ? 'sales.voucher.posted' : `sales.${inv.document_type}.posted`, aggregate_type: 'sales_invoice', aggregate_id: id,
    payload: JSON.stringify({ invoiceNo: inv.invoice_no, journalEntryId: journalId }), occurred_at: new Date(),
  });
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
    `SELECT l.line_no, l.side, l.amount, l.quantity, l.inventory_item_code, coalesce(a.display_name, d.account_name) AS ledger, i.display_name AS item,
            x.rate, x.unit_code, x.hsn_sac, x.gst_rate, x.godown_name, x.batch_name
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
    id: r.sales_invoice_id, ref: r.internal_ref_no, tallyNo: detail?.tally_voucher_no ?? null, invoiceNo: r.invoice_no, date: r.invoice_date, dueDate: r.due_date, party: r.party_name, stage: r.stage,
    documentType: r.document_type, noteReason: r.note_reason, narration: r.narration, inventoryMode: r.inventory_mode, journalEntryId: r.journal_entry_id,
    decisionReason: r.decision_reason, lines, detail, refs,
  };
}

export async function listSalesVouchers(c: Tx, stage?: string) {
  const { rows } = await c.query(
    `SELECT s.sales_invoice_id AS id, s.internal_ref_no AS ref, s.invoice_no, s.invoice_date AS date, s.stage, d.account_name AS party, s.debtor_account_id, s.document_type,
            (SELECT sum(amount) FROM fin.sales_invoice_line l WHERE l.sales_invoice_id = s.sales_invoice_id AND l.debtor_account_id IS NOT NULL) AS total
       FROM fin.sales_invoice s LEFT JOIN fin.debtor_account d ON d.debtor_account_id = s.debtor_account_id
      WHERE s.workspace_id = $1 AND ($2::text IS NULL OR s.stage = $2) ORDER BY s.invoice_date DESC, s.internal_ref_no DESC`,
    [WS, stage ?? null],
  );
  return rows;
}
