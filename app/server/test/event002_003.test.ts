// Events 002 and 003 through our thin server, against the engine's test double (engine at migration 0050: every billing
// line names a tax code and its tax is checked). The numbers are the event library's (AE-EV-002, AE-EV-003); the parties
// are the engine sample's own customers for these events (P&C): Western Valve Traders (Maharashtra, 27) for inter-state,
// Prestige Facilities (Karnataka, 29) for the AMC service. Tally (checked 9-Dec on TallyPrime EDU): 002 is an Item Invoice
// with Output IGST worked out by Tally; 003 is an Accounting Invoice (Ctrl+H) with the ledger Service Income – AMC.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { PRESTIGE, UAT, WESTERN, startFakeEngine } from './fake_engine';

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
const rows = (p: { lines: { side: string; label: string; amount: number }[] }) => p.lines.map((l) => [l.side, l.label, l.amount]);
const entryRows = (e: { lines: { side: string; account_name: string; amount: string }[] }) => e.lines.map((l) => [l.side, l.account_name, Number(l.amount)]);

beforeAll(async () => {
  fake = await startFakeEngine(0);
  process.env.ENGINE_URL = fake.url;
  const { buildApp } = await import('../src/app');
  app = await buildApp();
});
afterAll(async () => { await app?.close(); await fake?.close(); });

describe('Event 002: credit sale of goods to another state (IGST)', () => {
  let sales = '';
  it('the inter-state customer comes from P&C (R3 pick list, R1 details: state 27)', async () => {
    const l = await ok('GET', '/api/ledgers');
    sales = l.find((x: { name: string }) => x.name === 'Sales – Domestic').code;
    expect(l.find((x: { name: string }) => x.name === 'Western Valve Traders')).toMatchObject({ group_code: 'SUNDRY_DEBT', debtor_account_id: WESTERN });
    const p = await ok('GET', `/api/customers/${WESTERN}/party-details?on=2026-12-02`);
    expect(p).toMatchObject({ buyer_name: 'Western Valve Traders', buyer_gstin: '27AAECW0000W1ZZ', buyer_state_gst_code: '27' });
  });

  const invoice = () => ({ date: '2026-12-02', debtorAccountId: WESTERN, salesLedgerCode: sales, creditDays: 30, items: [{ itemCode: VALVE, qty: 80, rate: 5000 }],
    narration: 'Being goods sold to M/s Western Valve Traders', details: { provideGstDetails: true, eway: { ewayBillNo: '331000123456', mode: 'Road', docNo: 'LR-5521', vehicleNo: 'KA01AB1234' } } });

  it('preview: place of supply 27, so IGST 18% (not CGST + SGST): 3 lines', async () => {
    const p = await ok('POST', '/api/sales-vouchers/preview', invoice());
    expect(p.calc).toMatchObject({ intraState: false, taxable: 400000, cgst: 0, sgst: 0, igst: 72000, total: 472000 });
    expect(p.placeOfSupply).toBe('27');
    expect(rows(p)).toEqual([['Dr', 'Western Valve Traders', 472000], ['Cr', 'Sales – Domestic', 400000], ['Cr', 'Output IGST', 72000]]);
    expect(p.document.lines[0]).toMatchObject({ tax_code_id: expect.any(String), tax: { igst: '72000.00' } });
  });

  it('Accept: the engine approves it; the entry is Dr party 4,72,000 / Cr Sales 4,00,000 / Cr Output IGST 72,000', async () => {
    const r = await ok('POST', '/api/sales-vouchers', invoice());
    expect(r).toMatchObject({ stage: 'posted', number: expect.stringMatching(/^SI\/26-27\/\d{4}$/) });
    expect(r.document).toMatchObject({ place_of_supply: '27', counterparty_gstin: '27AAECW0000W1ZZ', total: '472000.00', details: { eway: { ewayBillNo: '331000123456' } } });
    expect(entryRows(r.entry)).toEqual([['debit', 'Trade Receivables', 472000], ['credit', 'Sales – Domestic', 400000], ['credit', 'Output IGST', 72000]]);
  });

  it('J-009: the engine refuses a wrong tax head (CGST + SGST on an inter-state sale) with tax_invalid', async () => {
    const r = await fetch(`${fake.url}/accounting-billing/documents`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-workspace-id': 'sales-uat' }, body: JSON.stringify({
      book_id: (await (await fetch(`${fake.url}/accounting-core/books`, { headers: { 'x-workspace-id': 'sales-uat' } })).json())[0].book_id, kind: 'invoice', own_party_id: UAT, counterparty_id: WESTERN,
      document_date: '2026-12-02', place_of_supply: '27', own_gstin: '29AAECU0000U1Z1', made_by: 'accounts.executive',
      lines: [{ item_id: VALVE, quantity: '80', rate: '5000.00', taxable: '400000.00', tax_code_id: '9c7ea88c-223d-5b81-bf3c-2ed5acb5cfcf', tax: { cgst: '36000.00', sgst: '36000.00' }, income_kind: 'goods' }] }) });
    expect(r.status).toBe(422);
    expect((await r.json()).detail).toMatchObject({ code: 'tax_invalid', reason: expect.stringContaining('IGST 72000.00') });
  });
});

describe('Event 003: sale of services (AMC), Tally Accounting Invoice', () => {
  let amc = '', gst18 = '';
  it('Service Income – AMC is an engine account the rule allows for a service line; GST18 is an engine tax code', async () => {
    const l = await ok('GET', '/api/ledgers');
    amc = l.find((x: { name: string }) => x.name === 'Service Income – AMC').code;
    expect(l.find((x: { name: string }) => x.name === 'Prestige Facilities')).toMatchObject({ debtor_account_id: PRESTIGE });
    gst18 = (await ok('GET', '/api/tax-codes')).find((t: { code: string }) => t.code === 'GST18').id;
  });

  const invoice = () => ({ date: '2026-12-02', debtorAccountId: PRESTIGE, creditDays: 30, items: [], ledgers: [{ ledgerId: amc, amount: 60000, taxCodeId: gst18, sac: '9987' }],
    narration: 'Being AMC charges for October 2026 billed to M/s Prestige Facilities' });

  it('preview: no stock item; Cr Service Income – AMC 60,000, CGST 5,400, SGST 5,400', async () => {
    const p = await ok('POST', '/api/sales-vouchers/preview', invoice());
    expect(p.calc).toMatchObject({ intraState: true, taxable: 60000, cgst: 5400, sgst: 5400, igst: 0, total: 70800 });
    expect(rows(p)).toEqual([['Dr', 'Prestige Facilities', 70800], ['Cr', 'Service Income – AMC', 60000], ['Cr', 'Output CGST', 5400], ['Cr', 'Output SGST', 5400]]);
    expect(p.document.lines[0]).toMatchObject({ item_id: null, income_kind: 'service', income_account_id: amc, tax_code_id: gst18, details: { sac: '9987', ledger: 'Service Income – AMC' } });
    expect(p.document.details).toMatchObject({ voucher_mode: 'Accounting Invoice' });
  });

  it('Accept: approved; the entry posts to Service Income – AMC; no goods move', async () => {
    const r = await ok('POST', '/api/sales-vouchers', invoice());
    expect(r).toMatchObject({ stage: 'posted' });
    expect(entryRows(r.entry)).toEqual([['debit', 'Trade Receivables', 70800], ['credit', 'Service Income – AMC', 60000], ['credit', 'Output CGST', 5400], ['credit', 'Output SGST', 5400]]);
    expect(fake.movements.filter((m) => m.document_id === r.id)).toEqual([]);
    const back = await ok('GET', `/api/sales-vouchers/${r.id}`);
    expect(back).toMatchObject({ items: [], ledgers: [{ ledgerId: amc, amount: 60000, taxCodeId: gst18, sac: '9987' }] });
  });

  it('a ledger the rule does not allow for income (Output CGST) is refused before the engine', async () => {
    const l = await ok('GET', '/api/ledgers');
    const cgst = l.find((x: { name: string }) => x.name === 'Output CGST').code;
    const r = await call('POST', '/api/sales-vouchers/preview', { ...invoice(), ledgers: [{ ledgerId: cgst, amount: 60000 }] });
    expect(r.body).toMatchObject({ code: 'LEDGER_NOT_INCOME' });
  });

  it('a voucher with neither items nor ledger lines is refused', async () => {
    expect((await call('POST', '/api/sales-vouchers/preview', { ...invoice(), ledgers: [] })).body).toMatchObject({ code: 'INVALID' });
  });
});

describe('Item Invoice: only a goods ledger takes the items (Bijay, 10-Dec: a quantity on Installation makes no sense)', () => {
  it('ledgers say which lines they take, from the engine rule', async () => {
    const l: { name: string; income_kind: string | null }[] = await ok('GET', '/api/ledgers');
    const k = (n: string) => l.find((x) => x.name === n)?.income_kind;
    expect(k('Sales – Domestic')).toBe('goods');
    expect(k('Service Income – Installation')).toBe('service');
    expect(k('Service Income – AMC')).toBe('service');
  });
  it('items on a service ledger are refused by the engine', async () => {
    const l: { name: string; code: string }[] = await ok('GET', '/api/ledgers');
    const r = await call('POST', '/api/sales-vouchers', { date: '2026-12-02', debtorAccountId: PRESTIGE, salesLedgerCode: l.find((x) => x.name === 'Service Income – Installation')!.code, creditDays: 30, items: [{ itemCode: VALVE, qty: 2, rate: 5000 }] });
    expect(r.status).toBeGreaterThanOrEqual(400);
  });
});
