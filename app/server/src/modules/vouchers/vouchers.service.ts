// VOUCHERS · the Tally vouchers after the sales invoice, for the Sales UAT (Ganesh Engineering, S2):
//   Sales Order (Ctrl+F8, AE-EV-141) and Delivery Note (Alt+F8): memo only, never posted (Tally: no ledger entry).
//   Receipt (F6, AE-EV-004 / 049) and Journal (F7, AE-EV-005 / 009): the maker types the lines, as in Tally.
//   Credit Note for a sales return (Alt+F6, AE-EV-008): the SERVER works out the entry from the items and the invoice.
//   Debit Note for a price revision (Alt+F5, AE-EV-010): core's own document (fin.sales_invoice, document_type
//   debit_note, rev 18); the server works out the GST (Tally did not, in the recorded run: we do better).
// Every posting: maker submits → checker approves → journal.postEntry() → bill-wise rows (tally.bill_allocation).
// Tables: migration 0004 (each column traced to Tally's VOUCHER / BILLALLOCATIONS).
import { randomUUID } from 'node:crypto';
import { WORKSPACE as WS } from '../../config';
import { insert, nextNumber, type Tx } from '../../db/pool';
import { AppError, forbidden, notFound } from '../../shared/errors';
import { r2, sum, toPaise } from '../../shared/money';
import { requireActiveVoucherType, requireCompany, type User } from '../company/company.service';
import { getItem } from '../inventory/inventory.service';
import { entryProblems, openFiscalYear, postEntry } from '../journal/journal.service';
import { getCustomer } from '../parties/parties.service';
import { calcInvoice } from '../sales/sales.calc';
import { nextTallyNumber, readDetail, writeDetail, type DetailInput, type TallyType } from './document_detail';

export type VoucherType = 'receipt' | 'journal' | 'credit_note' | 'sales_order' | 'delivery_note';
export type BillType = 'new_ref' | 'agst_ref' | 'advance' | 'on_account';
export interface BillRow { type: BillType; name?: string; amount: number }
export interface LineInput { side: 'Dr' | 'Cr'; ledgerCode?: string; debtorAccountId?: string; amount: number; bills?: BillRow[] }
export interface ItemInput { itemCode: string; qty: number; rate: number; dueOn?: string }
export interface RefInput { type: 'quotation' | 'sales_order' | 'delivery_note' | 'sales_invoice' | 'agreement' | 'link'; id?: string; no: string }
export interface VoucherInput {
  type: VoucherType;
  date: string;
  voucherNo?: string;
  debtorAccountId?: string;
  narration?: string;
  lines?: LineInput[]; // receipt, journal
  items?: ItemInput[]; // sales order, delivery note, credit note
  orderVoucherId?: string; // delivery note: the order it fills (Tally "Order No(s)")
  salesLedgerCode?: string; // sales order, delivery note: Tally "Sales ledger" (frames 516, 631), kept on each item line
  againstSalesInvoiceId?: string; // credit note: "Original Invoice No."
  returnsLedgerCode?: string; // credit note: the sales-returns ledger
  refs?: RefInput[];
  details?: DetailInput; // Order / Dispatch / statutory details (Party Details are copied from P&C, not typed)
  bankAllocations?: BankAllocationInput[]; // Receipt: Tally "Bank Allocations" of the bank line
}
export interface BankAllocationInput {
  lineNo: number; // the bank line (1-based, as in lines)
  transactionType: 'cheque_dd' | 'e_fund_transfer' | 'upi' | 'others';
  amount: number;
  instrumentNo?: string;
  instrumentDate?: string;
  bankName?: string;
}

const TALLY_NAME: Record<VoucherType, string> = { receipt: 'Receipt', journal: 'Journal', credit_note: 'Credit Note', sales_order: 'Sales Order', delivery_note: 'Delivery Note' };
const POSTS: Record<VoucherType, boolean> = { receipt: true, journal: true, credit_note: true, sales_order: false, delivery_note: false };
const JOURNAL_TYPE = { receipt: 'receipt', journal: 'journal', credit_note: 'sales' } as const; // a note posts as 'sales' (rev 18)

async function ledgerMap(c: Tx, codes: string[]) {
  const { rows } = await c.query('SELECT account_code, display_name, is_group, account_type FROM fin.ledger_account WHERE account_code = ANY($1)', [codes]);
  return new Map(rows.map((r) => [r.account_code as string, { isGroup: r.is_group as boolean, accountType: r.account_type as string | null, name: r.display_name as string }]));
}

async function taxLedgers(c: Tx) {
  const { rows } = await c.query(
    `SELECT a.account_type, a.account_code FROM fin.ledger_account a JOIN tally.ledger_profile p ON p.ledger_account_code = a.account_code
      WHERE p.workspace_id = $1 AND a.account_type IN ('output_cgst', 'output_sgst', 'output_igst') ORDER BY a.account_code`,
    [WS],
  );
  const by: Record<string, string> = {};
  for (const r of rows) by[r.account_type] ??= r.account_code;
  return by;
}

async function salesInvoiceById(c: Tx, id: string) {
  const r = (await c.query(`SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2`, [WS, id])).rows[0];
  if (!r) throw new AppError('INVOICE_NOT_FOUND', 'No such sales invoice', 404, 'againstSalesInvoiceId');
  if (r.document_type !== 'invoice') throw new AppError('NOT_AN_INVOICE', `${r.invoice_no} is a ${r.document_type}, not an invoice`, 409, 'againstSalesInvoiceId');
  if (r.stage !== 'posted') throw new AppError('INVOICE_NOT_POSTED', `${r.invoice_no} is ${r.stage}: a note goes against a posted invoice`, 409, 'againstSalesInvoiceId');
  return r;
}

/** What is still open on each bill of a customer (Tally: Bills Receivable / the "Pending Bills" list in Agst Ref). */
export async function pendingBills(c: Tx, debtorAccountId: string) {
  const { rows } = await c.query(
    `SELECT bill_name, min(bill_date) FILTER (WHERE bill_type = 'new_ref') AS bill_date, max(due_date) AS due_date, sum(amount) AS pending,
            bool_or(bill_type = 'new_ref') AS opened
       FROM tally.bill_allocation WHERE workspace_id = $1 AND debtor_account_id = $2
      GROUP BY bill_name HAVING sum(amount) <> 0 ORDER BY min(bill_date), bill_name`,
    [WS, debtorAccountId],
  );
  return rows.map((r) => ({ billName: r.bill_name as string, billDate: r.bill_date as string | null, dueDate: r.due_date as string | null, pending: Number(r.pending), kind: r.opened ? 'bill' : 'advance / on account' }));
}

/** Checks the bill-wise rows of a party line (Tally refuses to save until they add up to the line). */
async function checkBills(c: Tx, l: LineInput, n: number) {
  const bills = l.bills?.length ? l.bills : [{ type: 'on_account' as const, amount: l.amount }];
  if (toPaise(sum(bills.map((b) => b.amount))) !== toPaise(l.amount))
    throw new AppError('BILLS_DO_NOT_ADD_UP', `Line ${n}: the bill-wise amounts (${sum(bills.map((b) => b.amount))}) must equal the line (${l.amount})`, 400, `lines.${n - 1}.bills`);
  const open = new Map((await pendingBills(c, l.debtorAccountId!)).map((b) => [b.billName, b.pending]));
  for (const b of bills) {
    if (!(b.amount > 0)) throw new AppError('AMOUNT_NOT_VALID', `Line ${n}: a bill-wise amount must be more than 0`, 400, `lines.${n - 1}.bills`);
    if (b.type !== 'on_account' && !b.name?.trim()) throw new AppError('MISSING_REQUIRED_DETAILS', `Line ${n}: name the bill`, 400, `lines.${n - 1}.bills`);
    if (b.type === 'agst_ref') {
      const pending = open.get(b.name!.trim());
      if (pending === undefined) throw new AppError('BILL_NOT_PENDING', `Line ${n}: ${b.name} is not a pending bill of this customer`, 409, `lines.${n - 1}.bills`);
      // A Cr against a Dr bill settles it; it may not take more than is open (Tally would turn the rest into an advance).
      if (l.side === 'Cr' && toPaise(b.amount) > toPaise(pending))
        throw new AppError('MORE_THAN_PENDING', `Line ${n}: ${b.name} has only ${pending} pending, not ${b.amount}`, 409, `lines.${n - 1}.bills`);
    }
  }
  return bills.map((b) => ({ type: b.type, name: b.type === 'on_account' ? 'On Account' : b.name!.trim(), amount: r2(b.amount) }));
}

/** The credit note's entry, worked out from the invoice and the items returned (Tally: item invoice mode). */
async function creditNoteLines(c: Tx, input: VoucherInput, ourState: string) {
  if (!input.againstSalesInvoiceId) throw new AppError('MISSING_REQUIRED_DETAILS', 'Original invoice is required (GST: a note names its invoice)', 400, 'againstSalesInvoiceId');
  const inv = await salesInvoiceById(c, input.againstSalesInvoiceId);
  if (inv.debtor_account_id !== input.debtorAccountId) throw new AppError('NOT_THIS_CUSTOMERS_INVOICE', `${inv.invoice_no} is not this customer's invoice`, 409, 'againstSalesInvoiceId');
  const party = await getCustomer(c, input.debtorAccountId!);
  const ret = (await c.query(
    `SELECT a.account_code, p.tally_group_code FROM fin.ledger_account a JOIN tally.ledger_profile p ON p.ledger_account_code = a.account_code WHERE p.workspace_id = $1 AND a.account_code = $2`,
    [WS, input.returnsLedgerCode ?? ''],
  )).rows[0];
  if (!ret || ret.tally_group_code !== 'SALES') throw new AppError('NOT_A_SALES_LEDGER', 'Pick the sales-returns ledger (under Sales Accounts)', 400, 'returnsLedgerCode');
  if (!input.items?.length) throw new AppError('MISSING_REQUIRED_DETAILS', 'Add the items returned', 400, 'items');
  // Not more than was sold on that invoice, item by item.
  const sold = new Map((await c.query(
    `SELECT inventory_item_code, sum(quantity) AS q FROM fin.sales_invoice_line WHERE sales_invoice_id = $1 AND inventory_item_code IS NOT NULL GROUP BY 1`, [inv.sales_invoice_id],
  )).rows.map((r) => [r.inventory_item_code as string, Number(r.q)]));
  const items = [];
  for (const [i, x] of input.items.entries()) {
    const item = await getItem(c, x.itemCode);
    if (!(x.qty > 0)) throw new AppError('QUANTITY_NOT_VALID', `Line ${i + 1}: quantity must be more than 0`, 400, `items.${i}.qty`);
    if (x.qty > (sold.get(item.item_code) ?? 0)) throw new AppError('MORE_THAN_SOLD', `Line ${i + 1}: ${inv.invoice_no} sold ${sold.get(item.item_code) ?? 0} of ${item.display_name}`, 409, `items.${i}.qty`);
    items.push({ ...x, gstRate: item.gst_applicable ? Number(item.gst_rate) : 0 });
  }
  const calc = calcInvoice(ourState, party.stateGstCode!, items.map((x) => ({ qty: x.qty, rate: x.rate, gstRate: x.gstRate })));
  const tax = await taxLedgers(c);
  const lines: LineInput[] = [{ side: 'Dr', ledgerCode: ret.account_code, amount: calc.taxable }];
  if (calc.cgst > 0) lines.push({ side: 'Dr', ledgerCode: tax.output_cgst, amount: calc.cgst });
  if (calc.sgst > 0) lines.push({ side: 'Dr', ledgerCode: tax.output_sgst, amount: calc.sgst });
  if (calc.igst > 0) lines.push({ side: 'Dr', ledgerCode: tax.output_igst, amount: calc.igst });
  lines.push({ side: 'Cr', debtorAccountId: party.debtorAccountId, amount: calc.total, bills: [{ type: 'agst_ref', name: inv.invoice_no, amount: calc.total }] });
  return { lines, calc, invoiceNo: inv.invoice_no as string };
}

/** Ctrl+A by the maker. Orders and delivery notes are recorded at once (no money moves); the rest wait for the checker. */
export async function recordVoucher(c: Tx, user: User, input: VoucherInput) {
  if (user.role !== 'maker') throw forbidden('The Accounts Executive records vouchers; the Accounts Manager approves them');
  const co = await requireCompany(c);
  await requireActiveVoucherType(c, input.type);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new AppError('DATE_NOT_VALID', 'Date is required', 400, 'date');
  await openFiscalYear(c, co, input.date);
  const posts = POSTS[input.type];
  if (input.debtorAccountId) {
    const p = await getCustomer(c, input.debtorAccountId);
    if (!p.usable) throw new AppError('DEBTOR_ACCOUNT_CLOSED', `${p.name} is closed or blocked`, 409, 'debtorAccountId');
  } else if (!posts || input.type === 'credit_note') throw new AppError('MISSING_REQUIRED_DETAILS', "Party's A/c name is required", 400, 'debtorAccountId');

  let lines: LineInput[] = [];
  let items: (ItemInput & { orderVoucherId?: string })[] = [];
  let salesLedger: string | undefined; // sales order, delivery note
  const refs: RefInput[] = [...(input.refs ?? [])];
  if (input.type === 'credit_note') {
    if (!co.branch) throw new AppError('NO_GST_REGISTRATION', 'Set up GST first (F11)', 409);
    const cn = await creditNoteLines(c, input, co.branch.stateGstCode);
    lines = cn.lines;
    items = input.items!;
    refs.push({ type: 'sales_invoice', id: input.againstSalesInvoiceId, no: cn.invoiceNo });
  } else if (posts) {
    lines = input.lines ?? [];
    if (input.items?.length) throw new AppError('NOT_SUPPORTED_YET', 'Receipts and journals take ledger lines only', 400, 'items');
  } else {
    // Sales order / delivery note: items only. A delivery note against an order takes the order's lines if none are typed.
    let order: { voucher_id: string; voucher_no: string; debtor_account_id: string } | undefined;
    if (input.orderVoucherId) {
      order = (await c.query(`SELECT * FROM tally.voucher WHERE workspace_id = $1 AND voucher_id = $2 AND voucher_type = 'sales_order'`, [WS, input.orderVoucherId])).rows[0];
      if (!order) throw new AppError('ORDER_NOT_FOUND', 'No such sales order', 404, 'orderVoucherId');
      if (order.debtor_account_id !== input.debtorAccountId) throw new AppError('NOT_THIS_CUSTOMERS_ORDER', `${order.voucher_no} is another customer's order`, 409, 'orderVoucherId');
      if (input.type !== 'delivery_note') throw new AppError('INPUT_NOT_VALID', 'Only a delivery note fills an order', 400, 'orderVoucherId');
      const od = await readDetail(c, 'voucher', order.voucher_id);
      refs.push({ type: 'sales_order', id: order.voucher_id, no: od?.order_no ?? order.voucher_no });
      // Tally fills the delivery note's Order Details from the order (frame 620).
      input.details = {
        orderNo: od?.order_no ?? undefined, termsOfPayment: od?.terms_of_payment ?? undefined, otherReferences: od?.other_references ?? undefined,
        termsOfDelivery: od?.terms_of_delivery ?? undefined, ...input.details,
      };
    }
    items = input.items?.length
      ? input.items.map((x) => ({ ...x, orderVoucherId: order?.voucher_id }))
      : order
        ? (await c.query(`SELECT item_code, quantity, rate FROM tally.voucher_line WHERE voucher_id = $1 ORDER BY line_no`, [order.voucher_id])).rows.map((r) => ({
            itemCode: r.item_code, qty: Number(r.quantity), rate: Number(r.rate), orderVoucherId: order!.voucher_id,
          }))
        : [];
    if (!items.length) throw new AppError('MISSING_REQUIRED_DETAILS', 'Add at least one item', 400, 'items');
    // Tally's "Sales ledger": typed on the order and on the delivery note; a delivery note that names none takes the order's.
    const fromOrder = order
      ? ((await c.query(`SELECT ledger_account_code FROM tally.voucher_line WHERE voucher_id = $1 AND ledger_account_code IS NOT NULL LIMIT 1`, [order.voucher_id])).rows[0]?.ledger_account_code as string | undefined)
      : undefined;
    salesLedger = input.salesLedgerCode ?? fromOrder;
    if (!salesLedger) throw new AppError('MISSING_REQUIRED_DETAILS', 'Sales ledger is required', 400, 'salesLedgerCode');
    const sl = (await c.query(`SELECT tally_group_code FROM tally.ledger_profile WHERE workspace_id = $1 AND ledger_account_code = $2`, [WS, salesLedger])).rows[0];
    if (sl?.tally_group_code !== 'SALES') throw new AppError('NOT_A_SALES_LEDGER', 'Pick a ledger under Sales Accounts', 400, 'salesLedgerCode');
  }

  // The entry is checked now (clear messages to the maker) and again by postEntry() and the database at approval.
  const checked: (LineInput & { billPlan?: unknown })[] = [];
  if (posts) {
    const ledgers = await ledgerMap(c, [...new Set(lines.map((l) => l.ledgerCode).filter(Boolean) as string[])]);
    for (const [i, l] of lines.entries()) {
      if (l.debtorAccountId) {
        const p = await getCustomer(c, l.debtorAccountId);
        ledgers.set(p.ledgerCode, { isGroup: false, accountType: 'receivable', name: p.name });
        checked.push({ ...l, ledgerCode: undefined, billPlan: await checkBills(c, l, i + 1) });
      } else checked.push(l);
    }
    const asEntry = await Promise.all(lines.map(async (l) => ({
      ledgerCode: l.debtorAccountId ? (await getCustomer(c, l.debtorAccountId)).ledgerCode : l.ledgerCode ?? '', debtorAccountId: l.debtorAccountId ?? null,
      debit: l.side === 'Dr' ? l.amount : 0, credit: l.side === 'Cr' ? l.amount : 0,
    })));
    const problems = entryProblems(asEntry, ledgers);
    if (problems.length) throw new AppError(problems[0].code, problems.map((x) => x.message).join('; '), 400, 'lines');
    if ((input.bankAllocations ?? []).some((b) => b.lineNo < 1 || b.lineNo > lines.length)) throw new AppError('INPUT_NOT_VALID', 'A bank allocation names a line that does not exist', 400, 'bankAllocations');
    for (const [n, l] of lines.entries()) {
      const allocs = (input.bankAllocations ?? []).filter((b) => b.lineNo === n + 1);
      if (!allocs.length) continue;
      const isBank = l.ledgerCode && (await c.query(`SELECT 1 FROM tally.ledger_profile WHERE workspace_id = $1 AND ledger_account_code = $2 AND tally_group_code = 'BANK'`, [WS, l.ledgerCode])).rows.length;
      if (!isBank) throw new AppError('BANK_ALLOCATION_ON_BANK_LINE', `Line ${n + 1}: bank allocations go on a bank ledger's line`, 400, 'bankAllocations');
      if (toPaise(sum(allocs.map((b) => b.amount))) !== toPaise(l.amount))
        throw new AppError('BANK_ALLOCATION_DOES_NOT_ADD_UP', `Line ${n + 1}: the bank allocations (${sum(allocs.map((b) => b.amount))}) must equal the line (${l.amount})`, 400, 'bankAllocations');
    }
  } else if (input.bankAllocations?.length) throw new AppError('INPUT_NOT_VALID', 'Only receipts and journals carry bank allocations', 400, 'bankAllocations');

  const id = randomUUID();
  // Tally "No.": its own count per voucher type (1, 2 …). A sales order's "SO 0391" is its Order no. (details.orderNo).
  if (input.type === 'sales_order' && !input.details?.orderNo?.trim()) throw new AppError('MISSING_REQUIRED_DETAILS', 'Order no. is required', 400, 'details.orderNo');
  const no = input.voucherNo?.trim() || String(await nextNumber(c, WS, co.operatedPartyId, `tally_${input.type}`));
  await insert(c, 'tally.voucher', {
    voucher_id: id, workspace_id: WS, operated_party_id: co.operatedPartyId, voucher_type: input.type, voucher_no: no, voucher_date: input.date,
    debtor_account_id: input.debtorAccountId ?? null, against_sales_invoice_id: input.type === 'credit_note' ? input.againstSalesInvoiceId : null,
    note_reason: input.type === 'credit_note' ? 'sales_return' : null, narration: input.narration ?? null, posts_to_books: posts,
    stage: posts ? 'submitted' : 'recorded', submitted_by_contact_id: user.contactId,
  });
  let n = 0;
  for (const l of checked)
    await insert(c, 'tally.voucher_line', {
      voucher_id: id, line_no: ++n, workspace_id: WS, side: l.side, ledger_account_code: l.debtorAccountId ? null : l.ledgerCode, debtor_account_id: l.debtorAccountId ?? null,
      amount: r2(l.amount), bill_plan: l.billPlan ? JSON.stringify(l.billPlan) : null,
    });
  if (!posts || input.type === 'credit_note')
    for (const x of items) {
      await getItem(c, x.itemCode);
      if (!(x.qty > 0) || !(x.rate >= 0)) throw new AppError('QUANTITY_NOT_VALID', 'Quantity must be more than 0 and rate not negative', 400, 'items');
      await insert(c, 'tally.voucher_line', {
        voucher_id: id, line_no: ++n, workspace_id: WS, side: null, amount: r2(x.qty * x.rate), item_code: x.itemCode, quantity: x.qty, rate: x.rate,
        ledger_account_code: salesLedger ?? null,
        due_on: x.dueOn ?? null, order_voucher_id: (x as { orderVoucherId?: string }).orderVoucherId ?? null,
      });
    }
  for (const r of refs) await addReference(c, 'voucher', id, r);
  let a = 0;
  for (const b of input.bankAllocations ?? [])
    await insert(c, 'tally.bank_allocation', {
      workspace_id: WS, voucher_id: id, line_no: b.lineNo, allocation_no: ++a, transaction_type: b.transactionType, amount: r2(b.amount),
      instrument_no: b.instrumentNo?.trim() || null, instrument_date: b.instrumentDate || null, bank_name: b.bankName?.trim() || null,
    });
  // Order / Dispatch / Party Details: on the vouchers whose Tally screen has them (SO, DN, Credit Note).
  if (['sales_order', 'delivery_note', 'credit_note'].includes(input.type))
    await writeDetail(c, {
      sourceType: 'voucher', sourceId: id, type: TALLY_NAME[input.type] as TallyType, tallyNo: null, debtorAccountId: input.debtorAccountId ?? null,
      d: { voucherMode: input.type === 'credit_note' ? 'item_invoice' : undefined, ...input.details },
    });
  else if (input.details && Object.keys(input.details).length) throw new AppError('INPUT_NOT_VALID', 'Receipts and journals have no order or dispatch details', 400, 'details');
  return getVoucher(c, id);
}

export async function addReference(c: Tx, fromType: 'voucher' | 'sales_invoice', fromId: string, r: RefInput) {
  if (!r.no?.trim()) throw new AppError('MISSING_REQUIRED_DETAILS', 'A reference needs its number', 400, 'refs');
  await insert(c, 'tally.document_reference', {
    document_reference_id: randomUUID(), workspace_id: WS, from_type: fromType, from_id: fromId, ref_type: r.type, ref_id: r.id ?? null, ref_no: r.no.trim(),
  });
}

/** Writes a posted party line's bill-wise rows. Amount is debit-positive: Dr opens or adds, Cr settles. */
export async function writeBills(c: Tx, a: { debtorAccountId: string; journalEntryId: string; sourceType: 'voucher' | 'sales_invoice'; sourceId: string; side: 'Dr' | 'Cr'; date: string; rows: { type: BillType; name: string; amount: number; dueDate?: string }[] }) {
  for (const b of a.rows) {
    if (b.type === 'agst_ref' && a.side === 'Cr') {
      const pending = (await pendingBills(c, a.debtorAccountId)).find((x) => x.billName === b.name)?.pending ?? 0;
      if (toPaise(b.amount) > toPaise(pending)) throw new AppError('MORE_THAN_PENDING', `${b.name} has only ${pending} pending now, not ${b.amount}`, 409);
    }
    await insert(c, 'tally.bill_allocation', {
      bill_allocation_id: randomUUID(), workspace_id: WS, debtor_account_id: a.debtorAccountId, journal_entry_id: a.journalEntryId, source_type: a.sourceType,
      source_id: a.sourceId, bill_type: b.type, bill_name: b.name, bill_date: a.date, due_date: b.type === 'new_ref' ? (b.dueDate ?? a.date) : null,
      amount: a.side === 'Dr' ? b.amount : -b.amount,
    });
  }
}

/** The checker approves: posted through the journal's one door, then the bill-wise rows, in the same transaction. */
export async function approveVoucher(c: Tx, user: User, id: string) {
  if (user.role !== 'checker') throw forbidden('Only the Accounts Manager approves a voucher');
  const co = await requireCompany(c);
  const v = (await c.query('SELECT * FROM tally.voucher WHERE workspace_id = $1 AND voucher_id = $2 FOR UPDATE', [WS, id])).rows[0];
  if (!v) throw notFound('Voucher');
  if (v.stage !== 'submitted') throw new AppError('NOT_WAITING', `This voucher is ${v.stage}`, 409);
  if (v.submitted_by_contact_id === user.contactId) throw new AppError('MAKER_MAY_NOT_DECIDE', 'The person who recorded it cannot approve it', 409);
  const lines = (await c.query('SELECT * FROM tally.voucher_line WHERE voucher_id = $1 AND side IS NOT NULL ORDER BY line_no', [id])).rows;
  const entryLines = [];
  for (const l of lines)
    entryLines.push({
      ledgerCode: l.debtor_account_id ? (await getCustomer(c, l.debtor_account_id)).ledgerCode : l.ledger_account_code, debtorAccountId: l.debtor_account_id,
      debit: l.side === 'Dr' ? Number(l.amount) : 0, credit: l.side === 'Cr' ? Number(l.amount) : 0,
    });
  const name = TALLY_NAME[v.voucher_type as VoucherType];
  const journalId = await postEntry(c, co, {
    date: v.voucher_date, voucherType: JOURNAL_TYPE[v.voucher_type as 'receipt' | 'journal' | 'credit_note'], sourceDocumentId: id, sourceRef: `${name} ${v.voucher_no}`,
    narration: v.narration ?? `${name} ${v.voucher_no}`, postedBy: user.contactId, lines: entryLines,
  });
  for (const l of lines)
    if (l.debtor_account_id)
      await writeBills(c, { debtorAccountId: l.debtor_account_id, journalEntryId: journalId, sourceType: 'voucher', sourceId: id, side: l.side, date: v.voucher_date, rows: l.bill_plan ?? [] });
  await c.query(`UPDATE tally.voucher SET stage = 'posted', decided_by_contact_id = $2, decided_at = now(), journal_entry_id = $3 WHERE voucher_id = $1`, [id, user.contactId, journalId]);
  await c.query(`UPDATE tally.document_reference SET journal_entry_id = $3 WHERE workspace_id = $1 AND from_type = 'voucher' AND from_id = $2`, [WS, id, journalId]);
  await insert(c, 'fin.outbox', {
    event_id: randomUUID(), workspace_id: WS, event_type: `tally.${v.voucher_type}.posted`, aggregate_type: 'tally_voucher', aggregate_id: id,
    payload: JSON.stringify({ voucherNo: v.voucher_no, journalEntryId: journalId }), occurred_at: new Date(),
  });
  return getVoucher(c, id);
}

export async function rejectVoucher(c: Tx, user: User, id: string, reason: string) {
  if (user.role !== 'checker') throw forbidden('Only the Accounts Manager decides on a voucher');
  if (!reason?.trim()) throw new AppError('NO_REASON_GIVEN', 'Say why it is rejected', 400, 'reason');
  const v = (await c.query('SELECT * FROM tally.voucher WHERE workspace_id = $1 AND voucher_id = $2 FOR UPDATE', [WS, id])).rows[0];
  if (!v) throw notFound('Voucher');
  if (v.stage !== 'submitted') throw new AppError('NOT_WAITING', `This voucher is ${v.stage}`, 409);
  if (v.submitted_by_contact_id === user.contactId) throw new AppError('MAKER_MAY_NOT_DECIDE', 'The person who recorded it cannot decide on it', 409);
  await c.query(`UPDATE tally.voucher SET stage = 'rejected', decided_by_contact_id = $2, decided_at = now(), decision_reason = $3 WHERE voucher_id = $1`, [id, user.contactId, reason]);
  return getVoucher(c, id);
}

export async function getVoucher(c: Tx, id: string) {
  const v = (await c.query(
    `SELECT v.*, d.account_name AS party, s.invoice_no AS against_invoice_no, s.invoice_date AS against_invoice_date FROM tally.voucher v
       LEFT JOIN fin.debtor_account d ON d.debtor_account_id = v.debtor_account_id
       LEFT JOIN fin.sales_invoice s ON s.sales_invoice_id = v.against_sales_invoice_id
      WHERE v.workspace_id = $1 AND v.voucher_id = $2`,
    [WS, id],
  )).rows[0];
  if (!v) throw notFound('Voucher');
  const lines = (await c.query(
    `SELECT l.line_no, l.side, l.amount, l.item_code, l.quantity, l.rate, l.due_on, l.bill_plan, coalesce(a.display_name, d.account_name) AS ledger, i.display_name AS item
       FROM tally.voucher_line l LEFT JOIN fin.ledger_account a ON a.account_code = l.ledger_account_code
       LEFT JOIN fin.debtor_account d ON d.debtor_account_id = l.debtor_account_id
       LEFT JOIN tally.stock_item i ON i.workspace_id = l.workspace_id AND i.item_code = l.item_code
      WHERE l.voucher_id = $1 ORDER BY l.line_no`,
    [id],
  )).rows;
  const refs = (await c.query(`SELECT ref_type, ref_no, ref_id FROM tally.document_reference WHERE from_type = 'voucher' AND from_id = $1 ORDER BY recorded_at`, [id])).rows;
  const detail = await readDetail(c, 'voucher', id);
  const bankAllocations = (await c.query(`SELECT line_no, transaction_type, amount, instrument_no, instrument_date, bank_name FROM tally.bank_allocation WHERE voucher_id = $1 ORDER BY line_no, allocation_no`, [id])).rows;
  return {
    id: v.voucher_id, type: v.voucher_type, typeName: TALLY_NAME[v.voucher_type as VoucherType], no: v.voucher_no, date: v.voucher_date, party: v.party,
    againstInvoiceNo: v.against_invoice_no, againstInvoiceDate: v.against_invoice_date, noteReason: v.note_reason, detail, bankAllocations, narration: v.narration, postsToBooks: v.posts_to_books, stage: v.stage,
    journalEntryId: v.journal_entry_id, decisionReason: v.decision_reason, lines, refs,
  };
}

export async function listVouchers(c: Tx, q: { type?: string; stage?: string; debtorAccountId?: string }) {
  const { rows } = await c.query(
    `SELECT v.voucher_id AS id, v.voucher_type AS type, v.voucher_no AS no, v.voucher_date AS date, v.stage, d.account_name AS party, v.debtor_account_id,
            (SELECT order_no FROM tally.document_detail dd WHERE dd.source_type = 'voucher' AND dd.source_id = v.voucher_id) AS order_no,
            (SELECT sum(amount) FROM tally.voucher_line l WHERE l.voucher_id = v.voucher_id AND (l.side = 'Dr' OR (l.side IS NULL))) AS amount
       FROM tally.voucher v LEFT JOIN fin.debtor_account d ON d.debtor_account_id = v.debtor_account_id
      WHERE v.workspace_id = $1 AND ($2::text IS NULL OR v.voucher_type = $2) AND ($3::text IS NULL OR v.stage = $3) AND ($4::uuid IS NULL OR v.debtor_account_id = $4)
      ORDER BY v.voucher_date, v.recorded_at`,
    [WS, q.type ?? null, q.stage ?? null, q.debtorAccountId ?? null],
  );
  return rows.map((r) => ({ ...r, typeName: TALLY_NAME[r.type as VoucherType] }));
}

// ---------------------------------------------------------------- Debit note (core document, rev 18)
export interface DebitNoteInput { date: string; againstSalesInvoiceId: string; salesLedgerCode: string; taxableValue: number; noteNo?: string; narration?: string; details?: DetailInput }

/** Alt+F5 by the maker: a price revision on an invoice. Saved in core's fin.sales_invoice as a debit_note. */
export async function submitDebitNote(c: Tx, user: User, input: DebitNoteInput) {
  if (user.role !== 'maker') throw forbidden('The Accounts Executive records vouchers; the Accounts Manager approves them');
  const co = await requireCompany(c);
  if (!co.branch) throw new AppError('NO_GST_REGISTRATION', 'Set up GST first (F11)', 409);
  await requireActiveVoucherType(c, 'debit_note');
  await openFiscalYear(c, co, input.date);
  const inv = await salesInvoiceById(c, input.againstSalesInvoiceId);
  if (input.date < inv.invoice_date) throw new AppError('DATE_NOT_VALID', `A note cannot be dated before its invoice (${inv.invoice_date})`, 400, 'date');
  if (!(input.taxableValue > 0)) throw new AppError('AMOUNT_NOT_VALID', 'The price increase must be more than 0', 400, 'taxableValue');
  const party = await getCustomer(c, inv.debtor_account_id);
  const sales = (await c.query(
    `SELECT a.account_code, p.tally_group_code FROM fin.ledger_account a JOIN tally.ledger_profile p ON p.ledger_account_code = a.account_code WHERE p.workspace_id = $1 AND a.account_code = $2`,
    [WS, input.salesLedgerCode],
  )).rows[0];
  if (!sales || sales.tally_group_code !== 'SALES') throw new AppError('NOT_A_SALES_LEDGER', 'Pick a ledger under Sales Accounts', 400, 'salesLedgerCode');
  // The GST rate is the invoice's (one rate on the invoice; refuse to guess when it has several).
  const rates = (await c.query(`SELECT DISTINCT x.gst_rate FROM fin.sales_invoice_line l JOIN fin.sales_invoice_line_detail x ON x.sales_invoice_line_id = l.sales_invoice_line_id WHERE l.sales_invoice_id = $1`, [inv.sales_invoice_id])).rows;
  if (rates.length !== 1) throw new AppError('NOT_SUPPORTED_YET', `${inv.invoice_no} has ${rates.length} GST rates: a debit note per rate comes later`, 409);
  const calc = calcInvoice(co.branch.stateGstCode, party.stateGstCode!, [{ qty: 1, rate: input.taxableValue, gstRate: Number(rates[0].gst_rate) }]);
  const tax = await taxLedgers(c);
  const lines: { side: 'Dr' | 'Cr'; ledgerCode?: string; debtorAccountId?: string; amount: number }[] = [
    { side: 'Dr', debtorAccountId: party.debtorAccountId, amount: calc.total },
    { side: 'Cr', ledgerCode: sales.account_code, amount: calc.taxable },
  ];
  if (calc.cgst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_cgst, amount: calc.cgst });
  if (calc.sgst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_sgst, amount: calc.sgst });
  if (calc.igst > 0) lines.push({ side: 'Cr', ledgerCode: tax.output_igst, amount: calc.igst });

  const id = randomUUID();
  const seq = await nextNumber(c, WS, co.operatedPartyId, 'debit_note');
  const noteNo = input.noteNo?.trim() || `DN/${inv.invoice_financial_year % 100}-${(inv.invoice_financial_year + 1) % 100}/${String(seq).padStart(4, '0')}`;
  await insert(c, 'fin.sales_invoice', {
    sales_invoice_id: id, workspace_id: WS, operated_party_id: co.operatedPartyId, branch_id: co.branch.branchId, debtor_account_id: party.debtorAccountId,
    internal_ref_no: `DN-${String(seq).padStart(4, '0')}`, original_sales_invoice_id: id, posting_date: input.date, invoice_no: noteNo, invoice_date: input.date,
    due_date: input.date, narration: input.narration ?? null, document_type: 'debit_note', against_sales_invoice_id: inv.sales_invoice_id, note_reason: 'price_increase',
    inventory_mode: inv.inventory_mode, costing_method: inv.costing_method, stage: 'submitted', submitted_by_contact_id: user.contactId, submitted_at: new Date(),
  });
  let n = 0;
  for (const l of lines)
    await insert(c, 'fin.sales_invoice_line', {
      workspace_id: WS, sales_invoice_id: id, line_no: ++n, side: l.side, ledger_account_code: l.ledgerCode ?? null, debtor_account_id: l.debtorAccountId ?? null, amount: l.amount,
    });
  await addReference(c, 'sales_invoice', id, { type: 'sales_invoice', id: inv.sales_invoice_id, no: inv.invoice_no });
  // Tally: Debit Note No. 1, in Accounting Invoice mode (frame 1011); Party Details copied at issue.
  const num = await nextTallyNumber(c, co.operatedPartyId, 'Debit Note', input.date);
  const tallyNo = num.no;
  await writeDetail(c, { sourceType: 'sales_invoice', sourceId: id, type: 'Debit Note', tallyNo, tallyNoPeriod: num.period, tallyNumber: num.text, debtorAccountId: party.debtorAccountId, d: { voucherMode: 'accounting_invoice', ...input.details } });
  await insert(c, 'fin.sales_invoice_history', { workspace_id: WS, sales_invoice_id: id, version_number: 1, operation: 'submit', row_snapshot: JSON.stringify({ noteNo, calc }), performer_contact_id: user.contactId });
  return { id, noteNo, tallyNo, againstInvoiceNo: inv.invoice_no, calc, stage: 'submitted' };
}

/** Called by the sales module when a sales document is posted: its bill-wise row (Tally BILLALLOCATIONS). */
export async function billsForSalesDocument(c: Tx, inv: { sales_invoice_id: string; debtor_account_id: string | null; document_type: string; invoice_no: string; invoice_date: string; due_date: string; against_sales_invoice_id: string | null }, journalId: string) {
  if (!inv.debtor_account_id) return;
  const total = Number((await c.query(`SELECT sum(amount) AS t FROM fin.sales_invoice_line WHERE sales_invoice_id = $1 AND debtor_account_id IS NOT NULL`, [inv.sales_invoice_id])).rows[0].t);
  let row: { type: BillType; name: string; amount: number; dueDate?: string };
  let side: 'Dr' | 'Cr' = 'Dr';
  if (inv.document_type === 'invoice') row = { type: 'new_ref', name: inv.invoice_no, amount: total, dueDate: inv.due_date };
  else {
    const orig = (await c.query(`SELECT invoice_no FROM fin.sales_invoice WHERE sales_invoice_id = $1`, [inv.against_sales_invoice_id])).rows[0];
    row = { type: 'agst_ref', name: orig.invoice_no, amount: total };
    side = inv.document_type === 'credit_note' ? 'Cr' : 'Dr';
  }
  await writeBills(c, { debtorAccountId: inv.debtor_account_id, journalEntryId: journalId, sourceType: 'sales_invoice', sourceId: inv.sales_invoice_id, side, date: inv.invoice_date, rows: [row] });
  await c.query(`UPDATE tally.document_reference SET journal_entry_id = $3 WHERE workspace_id = $1 AND from_type = 'sales_invoice' AND from_id = $2`, [WS, inv.sales_invoice_id, journalId]);
}

// ---------------------------------------------------------------- Ledger Vouchers (Tally: Display → Account Books → Ledger)
/** Every posted line of one ledger, or of one customer, with Tally's "Particulars" (the other side) and running balance. */
export async function ledgerVouchers(c: Tx, q: { ledgerCode?: string; debtorAccountId?: string; from?: string; to?: string }) {
  if (!q.ledgerCode && !q.debtorAccountId) throw new AppError('MISSING_REQUIRED_DETAILS', 'Name a ledger or a customer', 400);
  const { rows } = await c.query(
    `SELECT e.journal_entry_id, e.posting_date AS date, e.voucher_type, e.source_document_id, e.source_ref_no, l.debit, l.credit,
            coalesce(tv.voucher_type, si.document_type) AS doc_type, coalesce(tv.voucher_no, dd.tally_voucher_number, dd.tally_voucher_no::text, si.invoice_no) AS doc_no, si.invoice_no,
            (SELECT coalesce(a2.display_name, d2.account_name) FROM fin.journal_line o
               LEFT JOIN fin.ledger_account a2 ON a2.account_code = o.ledger_account_code AND o.debtor_account_id IS NULL
               LEFT JOIN fin.debtor_account d2 ON d2.debtor_account_id = o.debtor_account_id
              WHERE o.journal_entry_id = e.journal_entry_id AND (o.debit > 0) <> (l.debit > 0) ORDER BY o.line_no LIMIT 1) AS particulars
       FROM fin.journal_line l JOIN fin.journal_entry e ON e.journal_entry_id = l.journal_entry_id
       LEFT JOIN tally.voucher tv ON tv.voucher_id = e.source_document_id
       LEFT JOIN fin.sales_invoice si ON si.sales_invoice_id = e.source_document_id
       LEFT JOIN tally.document_detail dd ON dd.source_type = 'sales_invoice' AND dd.source_id = si.sales_invoice_id
      WHERE l.workspace_id = $1 AND (($2::text IS NOT NULL AND l.ledger_account_code = $2 AND l.debtor_account_id IS NULL) OR ($3::uuid IS NOT NULL AND l.debtor_account_id = $3))
        AND ($4::date IS NULL OR e.posting_date >= $4) AND ($5::date IS NULL OR e.posting_date <= $5)
        AND e.reverses_journal_entry_id IS NULL -- Tally shows an altered or cancelled voucher once, as it is now: its old entry and the reversal are left out
        AND NOT EXISTS (SELECT 1 FROM fin.sales_invoice x WHERE x.journal_entry_id = e.journal_entry_id AND x.stage IN ('amended', 'cancelled'))
      ORDER BY e.posting_date, e.posted_at, l.line_no`,
    [WS, q.ledgerCode ?? null, q.debtorAccountId ?? null, q.from ?? null, q.to ?? null],
  );
  const typeName: Record<string, string> = { ...TALLY_NAME, invoice: 'Sales', debit_note: 'Debit Note' };
  let bal = 0;
  const lines = rows.map((r) => {
    bal = r2(bal + Number(r.debit) - Number(r.credit));
    return { date: r.date, particulars: r.particulars, type: typeName[r.doc_type] ?? r.voucher_type, no: r.doc_no ?? r.source_ref_no, documentNo: r.invoice_no ?? null, debit: Number(r.debit), credit: Number(r.credit), balance: bal };
  });
  return { lines, totalDebit: sum(lines.map((l) => l.debit)), totalCredit: sum(lines.map((l) => l.credit)), closing: bal };
}
