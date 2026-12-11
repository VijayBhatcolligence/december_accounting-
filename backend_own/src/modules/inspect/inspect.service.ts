// Read-only view of the tables a demo step writes to, so the A1 demo can show "what got saved" next to each screen.
// Q-26 / S-08 (11-Dec-2026): the route exists only with DEMO=on, answers only callers on this PC, reads only the tables
// listed here (no users table), and masks PAN and bank account numbers (S-09). Nothing here writes.
import type { Tx } from '../../db/pool';

export const INSPECTABLE = [
  'pc.party', 'pc.operated_party', 'pc.party_identifier', 'pc.business_location', 'pc.contact',
  'tally.voucher_type', 'tally.voucher_numbering_row', 'tally.engine_link', 'tally.ledger_profile',
  'fin.fiscal_year', 'fin.book', 'fin.book_setting', 'fin.branch', 'fin.ledger_account',
  'fin.customer_request', 'fin.customer_request_history', 'fin.customer_request_approval',
  'fin.debtor_account', 'fin.debtor_account_history', 'fin.debtor_tax_registration', 'fin.debtor_location',
  'tally.unit', 'tally.stock_item', 'tally.f11_screen', 'fin.setting_definition', 'tally.gst_registration_detail', 'tally.customer_profile', 'tally.bank_ledger_account',
  'pc.party_standing', 'pc.contact_point', 'pc.contact_party_association', 'fin.party_bank_account',
  'fin.sales_invoice', 'fin.sales_invoice_line', 'fin.sales_invoice_line_detail', 'fin.sales_invoice_history',
  'fin.journal_entry', 'fin.journal_line', 'fin.outbox',
  'tally.voucher', 'tally.voucher_line', 'tally.bill_allocation', 'tally.document_reference', 'tally.document_detail', 'tally.bank_allocation',
  // Backend 1.2 neutral core (0014-0021)
  'core.company', 'core.fiscal_period', 'core.account', 'core.party_ledger', 'core.journal_entry', 'core.journal_line',
  'rp.open_item', 'rp.due_date_fact', 'rp.settlement', 'gst.registration', 'gst.eway_bill', 'gst.eway_bill_part_b',
  'inv.unit_of_measure', 'inv.stock_item', 'inv.location', 'inv.stock_setting', 'inv.goods_movement', 'inv.goods_movement_line',
  'inv.delivery_note', 'inv.delivery_note_line', 'inv.shipment', 'inv.shipment_document',
  'sales.customer_agreement', 'sales.posting_setup', 'sales.number_series', 'sales.sales_order', 'sales.sales_order_line',
  'sales.invoice', 'sales.invoice_line', 'sales.document_party', 'sales.document_terms', 'tally.account_profile', 'tally.party_ledger_profile',
] as const;

/** Keep the first 5 and the last character of a PAN; the last 4 digits of an account number. */
export const maskPan = (v: string) => (v.length > 6 ? `${v.slice(0, 5)}${'*'.repeat(v.length - 6)}${v.slice(-1)}` : '*'.repeat(v.length));
export const maskAccountNo = (v: string) => (v.length > 4 ? `${'*'.repeat(v.length - 4)}${v.slice(-4)}` : '*'.repeat(v.length));

function mask(table: string, row: Record<string, unknown>) {
  if (table === 'pc.party_identifier' && row.scheme_code === 'IN_PAN' && typeof row.value === 'string') return { ...row, value: maskPan(row.value) };
  if (table === 'fin.party_bank_account' && typeof row.account_no === 'string') return { ...row, account_no: maskAccountNo(row.account_no) };
  return row;
}

export const isLoopback = (ip: string) => ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';

export async function tableRows(c: Tx, table: string) {
  if (!(INSPECTABLE as readonly string[]).includes(table)) return { table, error: 'not inspectable', rows: [] };
  const [schema, name] = table.split('.');
  const { rows } = await c.query(`SELECT * FROM "${schema}"."${name}" LIMIT 1000`);
  return { table, rows: rows.map((r) => mask(table, r)) };
}
