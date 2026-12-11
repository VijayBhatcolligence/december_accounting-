// EV-004 (customer advance received by NEFT: F6 Receipt) and EV-005 (advance adjusted against the invoice: F7 Journal)
// against the engine's test double, as manual journals. Event library: Dr HDFC Bank 1,00,000 / Cr Advance from
// Customers – Ganesh; then Dr Advance / Cr Ganesh Engineering (Agst Ref SI/26-27/0001) 1,00,000.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { GANESH, UAT, startFakeEngine } from './fake_engine';

let app: FastifyInstance;
let fake: Awaited<ReturnType<typeof startFakeEngine>>;

async function call(method: 'GET' | 'POST', url: string, body?: unknown) {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': 'ae', 'x-company': UAT } });
  return { status: r.statusCode, body: r.json() };
}
async function ok(method: 'GET' | 'POST', url: string, body?: unknown) {
  const r = await call(method, url, body);
  if (r.status >= 300) throw new Error(`${method} ${url} → ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}
let ledgers: { name: string; code: string; group_code: string }[] = [];
const L = (n: string) => ledgers.find((x) => x.name === n)!.code;

beforeAll(async () => {
  fake = await startFakeEngine(0);
  process.env.ENGINE_URL = fake.url;
  const { buildApp } = await import('../src/app');
  app = await buildApp();
  // The two ledgers Tally has for the event (created on TallyPrime on 10-Dec the same way): Bank Accounts and Current Liabilities
  await ok('POST', '/api/ledgers', { name: 'HDFC Bank', groupCode: 'BANK' });
  await ok('POST', '/api/ledgers', { name: 'Advance From Customers - Ganesh', groupCode: 'CURRENT_LIAB' });
  ledgers = await ok('GET', '/api/ledgers');
});
afterAll(async () => { await app?.close(); await fake?.close(); });

describe('EV-004: advance received by NEFT (F6 Receipt)', () => {
  it('the new ledgers sit under Bank Accounts and Current Liabilities', () => {
    expect(ledgers.find((l) => l.name === 'HDFC Bank')?.group_code).toBe('BANK');
    expect(ledgers.find((l) => l.name === 'Advance From Customers - Ganesh')?.group_code).toBe('CURRENT_LIAB');
  });
  it('posts Dr HDFC Bank / Cr Advance From Customers - Ganesh 1,00,000 as a manual journal', async () => {
    const r = await ok('POST', '/api/vouchers', { type: 'receipt', date: '2026-12-02', narration: 'Advance from Ganesh by NEFT', lines: [
      { side: 'Dr', ledgerCode: L('HDFC Bank'), amount: 100000 }, { side: 'Cr', ledgerCode: L('Advance From Customers - Ganesh'), amount: 100000 }] });
    expect(r.stage).toBe('posted');
    expect(r.entry.source).toBe('manual');
    expect(r.sent.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
    expect(r.entry.lines.map((l: { side: string; account_name: string; amount: string }) => [l.side, l.account_name, Number(l.amount)]))
      .toEqual([['debit', 'HDFC Bank', 100000], ['credit', 'Advance From Customers - Ganesh', 100000]]);
    expect(r.notSaved[0]).toMatch(/Voucher No/);
  });
  it('the same Idempotency-Key twice posts once', async () => {
    const body = { type: 'receipt', date: '2026-12-02', idempotencyKey: '7f1c2a40-1111-4b2b-9c3d-000000000004', lines: [
      { side: 'Dr', ledgerCode: L('HDFC Bank'), amount: 5 }, { side: 'Cr', ledgerCode: L('Advance From Customers - Ganesh'), amount: 5 }] };
    const a = await ok('POST', '/api/vouchers', body), b = await ok('POST', '/api/vouchers', body);
    expect(b.entry.journal_entry_id).toBe(a.entry.journal_entry_id);
  });
  it('an unbalanced receipt is stopped here', async () => {
    const r = await call('POST', '/api/vouchers', { type: 'receipt', date: '2026-12-02', lines: [
      { side: 'Dr', ledgerCode: L('HDFC Bank'), amount: 100000 }, { side: 'Cr', ledgerCode: L('Advance From Customers - Ganesh'), amount: 90000 }] });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('UNBALANCED');
  });
});

describe('EV-005: advance adjusted against the invoice (F7 Journal)', () => {
  it('the engine refuses the customer line: Trade Receivables is a control account (gap)', async () => {
    const r = await call('POST', '/api/vouchers', { type: 'journal', date: '2026-12-02', lines: [
      { side: 'Dr', ledgerCode: L('Advance From Customers - Ganesh'), amount: 100000 },
      { side: 'Cr', debtorAccountId: GANESH, amount: 100000, bills: [{ type: 'agst_ref', name: 'SI/26-27/0420', amount: 100000 }] }] });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('ENGINE_MANUAL_JOURNAL_NOT_ALLOWED');
  });
});

describe('Scenario B: customer pays the AMC invoice less 2% TDS (F6 Receipt, Double Entry)', () => {
  it('Dr HDFC 69,600 and Dr TDS Receivable 1,200 are fine; Cr the customer is refused by the engine (gap)', async () => {
    await ok('POST', '/api/ledgers', { name: 'TDS Receivable', groupCode: 'CURRENT_ASSETS' });
    ledgers = await ok('GET', '/api/ledgers');
    const r = await call('POST', '/api/vouchers', { type: 'receipt', date: '2026-12-02', lines: [
      { side: 'Cr', debtorAccountId: GANESH, amount: 70800, bills: [{ type: 'agst_ref', name: 'SI/26-27/0420', amount: 70800 }] },
      { side: 'Dr', ledgerCode: L('HDFC Bank'), amount: 69600 }, { side: 'Dr', ledgerCode: L('TDS Receivable'), amount: 1200 }] });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('ENGINE_MANUAL_JOURNAL_NOT_ALLOWED');
  });
});
