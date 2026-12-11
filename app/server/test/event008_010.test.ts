// EV-008 (sales return, credit note with GST, goods back), EV-009 (prompt-payment discount, credit note without GST) and
// EV-010 (price escalation, debit note) against the engine's test double. The numbers are the UAT scenario's (Ganesh
// Engineering, SI of 100 valves at 5,000): return of 5 damaged valves; discount 10,000; 100 more on the 95 valves kept.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { GANESH, UAT, startFakeEngine } from './fake_engine';

let app: FastifyInstance;
let fake: Awaited<ReturnType<typeof startFakeEngine>>;
const VALVE = 'ae87d61c-66b0-5ffe-80c9-06ecb35592bf';

async function call(method: 'GET' | 'POST', url: string, body?: unknown) {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': 'ae', 'x-company': UAT } });
  return { status: r.statusCode, body: r.json() };
}
async function ok(method: 'GET' | 'POST', url: string, body?: unknown) {
  const r = await call(method, url, body);
  if (r.status >= 300) throw new Error(`${method} ${url} → ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}
const entryRows = (e: { lines: { side: string; account_name: string; amount: string }[] }) => e.lines.map((l) => [l.side, l.account_name, Number(l.amount)]);

let inv: { id: string; number: string; lines: { lineId: string; qty: number; rate: number }[] };
let ledgers: { name: string; code: string }[] = [];
const L = (n: string) => ledgers.find((x) => x.name === n)!.code;

beforeAll(async () => {
  fake = await startFakeEngine(0);
  process.env.ENGINE_URL = fake.url;
  const { buildApp } = await import('../src/app');
  app = await buildApp();
  ledgers = await ok('GET', '/api/ledgers');
  await ok('POST', '/api/sales-vouchers', { date: '2026-12-02', debtorAccountId: GANESH, salesLedgerCode: L('Sales – Domestic'), creditDays: 30, items: [{ itemCode: VALVE, qty: 100, rate: 5000 }] });
  inv = (await ok('GET', `/api/customers/${GANESH}/invoices`))[0];
});
afterAll(async () => { await app?.close(); await fake?.close(); });

describe('EV-008: sales return with a GST credit note', () => {
  it('the original invoice and its lines come from the engine (Tally: Original Invoice No. and Date)', () => {
    expect(inv).toMatchObject({ number: 'SI/26-27/0001', total: 590000, credited: 0, intraState: true, lines: [{ item: 'Hydraulic Valve', qty: 100, rate: 5000 }] });
  });
  const note = () => ({ date: '2026-12-02', invoiceId: inv.id, ledgerId: L('Sales Returns'), reasonCode: '01-Sales Return', reasonText: '5 valves damaged',
    items: [{ againstLineId: inv.lines[0].lineId, qty: 5, rate: 5000 }], goodsBack: true, narration: 'Being 5 valves returned against SI/26-27/0001' });

  it('preview: Dr Sales Returns 25,000, Dr CGST 2,250, Dr SGST 2,250, Cr Ganesh 29,500', async () => {
    const p = await ok('POST', '/api/credit-notes/preview', note());
    expect(p.calc).toMatchObject({ taxable: 25000, cgst: 2250, sgst: 2250, total: 29500 });
    expect(p.lines.map((l: { side: string; label: string; amount: number }) => [l.side, l.label, l.amount])).toEqual([
      ['Dr', 'Sales Returns', 25000], ['Dr', 'Output CGST', 2250], ['Dr', 'Output SGST', 2250], ['Cr', 'Ganesh Engineering', 29500]]);
    expect(p.document).toMatchObject({ kind: 'credit_note', against_document_id: inv.id, reason: '01-Sales Return: 5 valves damaged', details: { original_invoice_no: 'SI/26-27/0001', gst_reason: '01-Sales Return' } });
  });

  it('Accept: the engine approves CN/26-27/0001 and posts the entry; the 5 valves come back to stock', async () => {
    const r = await ok('POST', '/api/credit-notes', note());
    expect(r).toMatchObject({ stage: 'posted', number: 'CN/26-27/0001', document: { counterparty_id: GANESH, place_of_supply: '29', total: '29500.00' } });
    expect(entryRows(r.entry)).toEqual([['debit', 'Sales Returns', 25000], ['debit', 'Output CGST', 2250], ['debit', 'Output SGST', 2250], ['credit', 'Trade Receivables', 29500]]);
    expect(r.movements).toHaveLength(1);
    expect(fake.movements.find((m) => m.kind === 'returned')).toMatchObject({ document_no: 'CN/26-27/0001', quantity: '5' });
  });

  it('the engine refuses a credit note for more than is left of the invoice', async () => {
    const r = await call('POST', '/api/credit-notes', { ...note(), items: [{ againstLineId: inv.lines[0].lineId, qty: 96, rate: 5000 }], goodsBack: false });
    expect(r.body).toMatchObject({ code: 'ENGINE_CREDIT_EXCEEDS_INVOICE' });
  });
});

describe('EV-009: prompt-payment discount, a credit note without GST', () => {
  const note = () => ({ date: '2026-12-02', invoiceId: inv.id, ledgerId: L('Discount Allowed'), withGst: false, amount: 10000, reasonCode: '02-Post Sale Discount', reasonText: 'Prompt payment, approved by the Sales Manager' });
  it('Accept: Dr Discount Allowed 10,000 / Cr Ganesh 10,000; GST untouched', async () => {
    const p = await ok('POST', '/api/credit-notes/preview', note());
    expect(p.calc).toMatchObject({ taxable: 10000, cgst: 0, sgst: 0, total: 10000 });
    const r = await ok('POST', '/api/credit-notes', note());
    expect(r.number).toBe('CN/26-27/0002');
    expect(entryRows(r.entry)).toEqual([['debit', 'Discount Allowed', 10000], ['credit', 'Trade Receivables', 10000]]);
    expect(r.document.lines[0]).toMatchObject({ item_id: null, tax: {}, income_account_id: L('Discount Allowed') });
  });
});

describe('EV-010: price escalation, a debit note', () => {
  const note = () => ({ date: '2026-12-02', invoiceId: inv.id, reasonCode: '07-Others', reasonText: 'Metal price escalation: 100 a valve on the 95 kept',
    items: [{ againstLineId: inv.lines[0].lineId, qty: 95, rate: 100 }], creditDays: 30 });
  it('Accept: DN/26-27/0001, Dr Ganesh 11,210 / Cr Sales – Domestic 9,500 / Cr CGST 855 / Cr SGST 855; no goods move', async () => {
    const r = await ok('POST', '/api/debit-notes', note());
    expect(r).toMatchObject({ stage: 'posted', number: 'DN/26-27/0001', document: { due_date: '2027-01-01', reason: '07-Others: Metal price escalation: 100 a valve on the 95 kept' } });
    expect(entryRows(r.entry)).toEqual([['debit', 'Trade Receivables', 11210], ['credit', 'Sales – Domestic', 9500], ['credit', 'Output CGST', 855], ['credit', 'Output SGST', 855]]);
    expect(r.movements).toEqual([]);
  });
  it('a debit note with no reason is refused by the engine', async () => {
    expect((await call('POST', '/api/debit-notes', { ...note(), reasonCode: undefined, reasonText: undefined })).body).toMatchObject({ code: 'ENGINE_REASON_REQUIRED' });
  });
});
