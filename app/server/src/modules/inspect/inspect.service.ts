// Read-only view of the tables a demo step writes to, so the A1 demo can show "what got saved" next to each screen.
// Only the tables listed here can be read, and only by SELECT. Nothing here writes.
import type { Tx } from '../../db/pool';

export const INSPECTABLE = [
  'pc.party', 'pc.operated_party', 'pc.party_identifier', 'pc.business_location', 'pc.contact',
  'tally.app_user', 'tally.voucher_type', 'tally.voucher_numbering_row', 'tally.engine_link', 'tally.ledger_profile',
  'fin.fiscal_year', 'fin.book', 'fin.book_setting', 'fin.branch', 'fin.ledger_account',
  'fin.customer_request', 'fin.customer_request_history', 'fin.customer_request_approval',
  'fin.debtor_account', 'fin.debtor_account_history', 'fin.debtor_tax_registration', 'fin.debtor_location',
  'tally.unit', 'tally.stock_item', 'tally.f11_screen', 'fin.setting_definition', 'tally.gst_registration_detail', 'tally.customer_profile', 'tally.bank_ledger_account',
  'pc.party_standing', 'pc.contact_point', 'pc.contact_party_association', 'fin.party_bank_account',
  'fin.sales_invoice', 'fin.sales_invoice_line', 'fin.sales_invoice_line_detail', 'fin.sales_invoice_history',
  'fin.journal_entry', 'fin.journal_line', 'fin.outbox',
  'tally.voucher', 'tally.voucher_line', 'tally.bill_allocation', 'tally.document_reference', 'tally.document_detail', 'tally.bank_allocation',
] as const;

export async function tableRows(c: Tx, table: string) {
  if (!(INSPECTABLE as readonly string[]).includes(table)) return { table, error: 'not inspectable', rows: [] };
  const [schema, name] = table.split('.');
  const { rows } = await c.query(`SELECT * FROM "${schema}"."${name}" LIMIT 1000`);
  return { table, rows };
}
