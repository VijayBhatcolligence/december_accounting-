// Event 001 through our thin server, against the engine's test double. No database anywhere: every answer comes from the
// engine or P&C. The numbers are Tally's (2-Dec-2026, Ganesh Engineering, 100 Hydraulic Valves at 5,000, GST 18%).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { GANESH, UAT, startFakeEngine } from './fake_engine';

let app: FastifyInstance;
let fake: Awaited<ReturnType<typeof startFakeEngine>>;
const VALVE = 'ae87d61c-66b0-5ffe-80c9-06ecb35592bf';

async function call(method: 'GET' | 'POST' | 'PUT', url: string, body?: unknown, u = 'ae') {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': u, 'x-company': UAT } });
  return { status: r.statusCode, body: r.json() };
}
async function ok(method: 'GET' | 'POST' | 'PUT', url: string, body?: unknown, u = 'ae') {
  const r = await call(method, url, body, u);
  if (r.status >= 300) throw new Error(`${method} ${url} → ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}

beforeAll(async () => {
  fake = await startFakeEngine(0);
  process.env.ENGINE_URL = fake.url;
  const { buildApp } = await import('../src/app');
  app = await buildApp();
});
afterAll(async () => { await app?.close(); await fake?.close(); });

describe('Event 001 on the engine and P&C only', () => {
  let sales = '';
  it('company from P&C R2 and the engine book; F3 lists it', async () => {
    const c = await ok('GET', '/api/company');
    expect(c).toMatchObject({ id: UAT, name: 'UAT Valves Private Limited', stateGstCode: '29', branch: { gstin: '29AAECU0000U1Z1' }, booksFrom: expect.stringMatching(/-04-01$/) });
    expect(await ok('GET', '/api/companies')).toEqual([expect.objectContaining({ database: UAT, gstin: '29AAECU0000U1Z1' })]);
    expect((await call('POST', '/api/company', { name: 'New Co' })).body).toMatchObject({ code: 'NOT_SAVED' });
  });

  it('F11: the stock method goes to the engine; Maintain Accounts and Bill-wise are always on', async () => {
    const r = await ok('POST', '/api/company/features', { features: { maintain_accounts: true, bill_wise_entry: true, maintain_inventory: true, integrate_accounts_inventory: true, gst: true, company_gst_rate: false, tds: false } });
    expect(r).toMatchObject({ engine: { sent: true, stock_method: 'perpetual' }, notSaved: [] });
    const f = await ok('GET', '/api/company/features');
    expect(f.find((x: { code: string }) => x.code === 'integrate_accounts_inventory')).toMatchObject({ enabled: true });
  });

  it('ledgers: the engine accounts, and P&C customers under Sundry Debtors; a new ledger goes to the engine', async () => {
    const l = await ok('GET', '/api/ledgers');
    sales = l.find((x: { name: string }) => x.name === 'Sales – Domestic').code;
    expect(l.find((x: { name: string }) => x.name === 'Sales – Domestic')).toMatchObject({ group_code: 'SALES', source: 'ledger' });
    expect(l.find((x: { name: string }) => x.name === 'Output CGST')).toMatchObject({ group_code: 'DUTIES_TAXES' });
    expect(l.find((x: { name: string }) => x.name === 'Ganesh Engineering')).toMatchObject({ group_code: 'SUNDRY_DEBT', debtor_account_id: GANESH });
    const n = await ok('POST', '/api/ledgers', { name: 'Sales – Scrap', groupCode: 'SALES', gstApplicable: true });
    expect(n).toMatchObject({ engine: { sent: true, route: 'POST /accounting-core/accounts', nature: 'income' }, notSaved: ['Under (group: E5)', 'gstApplicable'] });
    expect((await call('POST', '/api/ledgers', { name: 'Sales – Scrap', groupCode: 'SALES' })).body.code).toBe('ALREADY_EXISTS');
    expect((await call('POST', '/api/customers', { name: 'Shree Traders' })).body).toMatchObject({ code: 'NOT_SAVED', message: expect.stringContaining('P1') });
  });

  it('items from the engine; party details from P&C R1 on the voucher date', async () => {
    expect(await ok('GET', '/api/items')).toEqual(expect.arrayContaining([expect.objectContaining({ item_code: VALVE, display_name: 'Hydraulic Valve', unit_code: 'NOS', hsn_sac: '8481', gst_rate: 18 })]));
    const p = await ok('GET', `/api/customers/${GANESH}/party-details?on=2026-12-02`);
    expect(p).toMatchObject({ buyer_name: 'Ganesh Engineering', buyer_gstin: '29AAECG0000G1Z8', buyer_state_gst_code: '29' });
    expect(fake.pcCalls.some((x) => x.url === `/parties-and-contacts/parties/${GANESH}` && x.query.on === '2026-12-02')).toBe(true);
  });

  const invoice = () => ({ date: '2026-12-02', debtorAccountId: GANESH, salesLedgerCode: sales, creditDays: 30, items: [{ itemCode: VALVE, qty: 100, rate: 5000 }], narration: 'Event 001', details: { provideGstDetails: true, dispatch: { dispatchDocNo: 'DD-1' } } });

  it('preview: the 4 lines, from the engine tax code', async () => {
    const p = await ok('POST', '/api/sales-vouchers/preview', invoice());
    expect(p.calc).toMatchObject({ intraState: true, taxable: 500000, cgst: 45000, sgst: 45000, igst: 0, total: 590000 });
    expect(p.lines.map((l: { side: string; label: string; amount: number }) => [l.side, l.label, l.amount])).toEqual([
      ['Dr', 'Ganesh Engineering', 590000], ['Cr', 'Sales – Domestic', 500000], ['Cr', 'Output CGST', 45000], ['Cr', 'Output SGST', 45000]]);
    expect(p.dueDate).toBe('2027-01-01');
  });

  let inv = '';
  it('Accept: the engine document, approved: engine number SI/26-27/0001 and the 4-line entry', async () => {
    const r = await ok('POST', '/api/sales-vouchers', invoice());
    inv = r.id;
    expect(r).toMatchObject({ stage: 'posted', number: 'SI/26-27/0001' });
    expect(r.entry.lines.map((l: { account_name: string; side: string; amount: string }) => [l.account_name, l.side, l.amount])).toEqual([
      ['Trade Receivables', 'debit', '590000.00'], ['Sales – Domestic', 'credit', '500000.00'], ['Output CGST', 'credit', '45000.00'], ['Output SGST', 'credit', '45000.00']]);
    const d = fake.docs.find((x) => x.document_id === inv)!;
    expect(d).toMatchObject({ made_by: 'accounts.executive', approved_by: 'policy:company-auto-approve', source_app: 'tally_maker', due_date: '2027-01-01',
      narration: 'Event 001', details: { voucher_type: 'Sales', credit_period: '30 Days', dispatch: { dispatchDocNo: 'DD-1' } } });
    // PR #85: the Sales ledger as income_account_id (E13), the narration on the document and the entry (E14)
    expect(d.lines[0]).toMatchObject({ item_id: VALVE, quantity: '100', rate: '5000.00', income_account_id: sales, details: { hsn: '8481', unit: 'NOS' } });
    expect(r.entry.narration).toBe('Event 001');
    expect((await ok('GET', '/api/engine/status')).unknownFieldsWeSent).toEqual([]);
  });

  it("E18: the screen's own key: Accept twice gives the same document; the same key with another body is refused", async () => {
    const key = '0b6f2d1e-3c4a-4b5d-8e9f-a0b1c2d3e4f5';
    const a = await ok('POST', '/api/sales-vouchers/optional', { ...invoice(), sourceKey: key, items: [{ itemCode: VALVE, qty: 3, rate: 5000 }] });
    const b = await ok('POST', '/api/sales-vouchers/optional', { ...invoice(), sourceKey: key, items: [{ itemCode: VALVE, qty: 3, rate: 5000 }] });
    expect(b.id).toBe(a.id);
    expect((await call('POST', '/api/sales-vouchers/optional', { ...invoice(), sourceKey: key, items: [{ itemCode: VALVE, qty: 4, rate: 5000 }] })).body.code).toBe('ENGINE_SOURCE_KEY_REUSED');
    expect((await call('POST', '/api/sales-vouchers', { ...invoice(), salesLedgerCode: (await ok('GET', '/api/ledgers')).find((x: { name: string }) => x.name === 'Cash in Hand').code })).body.code).toBe('ENGINE_INCOME_ACCOUNT_NOT_ALLOWED');
    await ok('POST', `/api/sales-vouchers/${a.id}/cancel`, { reason: 'test only' }).catch(() => undefined);
  });

  it('reads back: the voucher list, Day Book, Trial Balance with Ganesh under Trade Receivables, current balances', async () => {
    expect(await ok('GET', '/api/sales-vouchers?stage=posted')).toEqual([expect.objectContaining({ id: inv, invoice_no: 'SI/26-27/0001', party: 'Ganesh Engineering', total: 590000 })]);
    const db = await ok('GET', '/api/reports/day-book?from=2026-12-01&to=2026-12-31');
    expect(db.entries).toEqual([expect.objectContaining({ voucherType: 'Sales', voucherNo: 'SI/26-27/0001', particulars: 'Ganesh Engineering', debit: '590000.00', documentId: inv })]);
    const tb = await ok('GET', '/api/reports/trial-balance?asOf=2026-12-31');
    expect([tb.total_debit, tb.total_credit]).toEqual(['590000.00', '590000.00']);
    expect(tb.rows.find((x: { name: string }) => x.name === 'Trade Receivables').parties).toEqual([{ name: 'Ganesh Engineering', debit: '590000.00', credit: null }]);
    const b = await ok('GET', `/api/reports/ledger-balances?asOf=2026-12-02&party=${GANESH}`);
    expect([b[GANESH].balance, b['Sales – Domestic'].balance]).toEqual([590000, -500000]);
    expect(await ok('GET', `/api/customers/${GANESH}/pending-bills`)).toEqual([expect.objectContaining({ bill_ref: 'SI/26-27/0001', pending: 590000 })]);
  });

  it('Alter after approval is refused (E1); Optional is an engine draft and can be altered, then accepted', async () => {
    expect((await call('PUT', `/api/sales-vouchers/${inv}`, invoice())).body.code).toBe('ISSUED_INVOICE_STAYS');
    const o = await ok('POST', '/api/sales-vouchers/optional', { ...invoice(), items: [{ itemCode: VALVE, qty: 1, rate: 5000 }] });
    expect(o).toMatchObject({ stage: 'optional', number: null });
    expect(await ok('GET', '/api/sales-vouchers?stage=optional')).toEqual([expect.objectContaining({ id: o.id, total: 5900 })]);
    const a = await ok('PUT', `/api/sales-vouchers/${o.id}`, { ...invoice(), items: [{ itemCode: VALVE, qty: 2, rate: 5000 }], accept: true });
    expect(a).toMatchObject({ stage: 'posted', number: 'SI/26-27/0002' });
    await ok('POST', `/api/sales-vouchers/${o.id}/cancel`, { reason: 'test only' });
  });

  it('Cancel (X): the engine reverses the entry and keeps the number', async () => {
    const c = await ok('POST', `/api/sales-vouchers/${inv}/cancel`, { reason: 'Wrong rate' });
    expect(c).toMatchObject({ stage: 'cancelled', number: 'SI/26-27/0001', reversal: { narration: 'Reversal: Cancelled: Wrong rate' } });
    const tb = await ok('GET', '/api/reports/trial-balance?asOf=2026-12-31');
    expect([tb.total_debit, tb.total_credit]).toEqual(['0.00', '0.00']);
  });

  it('E17: on periodic stock the goods go out with no cost entry', async () => {
    await ok('POST', '/api/company/features', { features: { maintain_accounts: true, bill_wise_entry: true, maintain_inventory: true, integrate_accounts_inventory: false, gst: true } });
    const r = await ok('POST', '/api/sales-vouchers', { ...invoice(), date: '2026-12-03', items: [{ itemCode: VALVE, qty: 2, rate: 5000 }] });
    expect(fake.movements.filter((x) => x.document_id === r.id)).toEqual([expect.objectContaining({ kind: 'issued' })]);
    expect(fake.entries.filter((e) => e.event_type === 'goods_issued')).toEqual([]);
  });

  it('November is refused by the engine (period closed, E2): nothing is kept here', async () => {
    const r = await call('POST', '/api/sales-vouchers', { ...invoice(), date: '2026-11-20' });
    expect(r.status).toBe(409);
    expect(r.body.code).toMatch(/^ENGINE_/);
  });

  it('Sales Order is shown but not saved (E19)', async () => {
    expect((await call('POST', '/api/vouchers', { type: 'sales_order' })).body).toMatchObject({ code: 'NOT_SAVED', message: expect.stringContaining('E19') });
  });

  it('001c: Delivery Note 1 → engine stock movement (10 NOS, quantity only); the invoice against it does not issue the goods again', async () => {
    expect((await call('POST', '/api/vouchers', { type: 'delivery_note', date: '2026-12-04', debtorAccountId: GANESH, items: [{ itemCode: VALVE, qty: 10, rate: 5000 }] })).body.code).toBe('NO_NUMBER');
    const dn = await ok('POST', '/api/vouchers', { type: 'delivery_note', date: '2026-12-04', voucherNo: 'DN-1', debtorAccountId: GANESH, salesLedgerCode: sales, items: [{ itemCode: VALVE, qty: 10, rate: 5000 }], details: { dispatch: { motorVehicleNo: 'KA-01-AB-1234' } } });
    expect(dn).toMatchObject({ no: 'DN-1', stage: 'recorded', movements: [expect.objectContaining({ kind: 'issued', document_no: 'DN-1', details: expect.objectContaining({ voucher_type: 'Delivery Note', tracking_no: 'DN-1', rate: '5000.00', sales_ledger: 'Sales – Domestic', dispatch: { motorVehicleNo: 'KA-01-AB-1234' } }) })] });
    const before = fake.movements.length;
    const inv = await ok('POST', '/api/sales-vouchers', { ...invoice(), date: '2026-12-04', items: [{ itemCode: VALVE, qty: 10, rate: 5000 }], details: { deliveryNoteNos: ['DN-1'] } });
    expect(inv.stage).toBe('posted');
    expect(fake.docs.find((d) => d.document_id === inv.id)!.details).toMatchObject({ order_refs: [{ type: 'delivery_note', no: 'DN-1' }] });
    expect(fake.movements.length).toBe(before); // periodic book here: no second goods-out for the invoice
    expect(fake.docs.find((d) => d.document_id === inv.id)!.lines[0].details).toMatchObject({ tracking_no: 'DN-1' });
  });

  it('001b without a saved order: Order Details typed on the invoice go in the engine document\'s details', async () => {
    const inv = await ok('POST', '/api/sales-vouchers', { ...invoice(), date: '2026-12-05', items: [{ itemCode: VALVE, qty: 1, rate: 5000 }], details: { orderNo: '1', termsOfPayment: '30 Days', otherReferences: 'PO 77', termsOfDelivery: 'Ex works' } });
    expect(fake.docs.find((d) => d.document_id === inv.id)!.details).toMatchObject({ order_no: '1', terms_of_payment: '30 Days', other_references: 'PO 77', terms_of_delivery: 'Ex works' });
  });
});
