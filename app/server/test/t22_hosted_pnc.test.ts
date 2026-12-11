// T22 (integration, 11-Dec-2026): Q-21. On Backend 1.1 party data comes only from Shivaprasad's APIs. With the hosted P&C
// (main 9f9e1a6: no party route) every party read is a P&C gap with its feedback id; nothing falls back to the engine's `pc`.
// The engine side here is the test double; the P&C side is the real rule (no call is made for a route that does not exist).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { GANESH, UAT, startFakeEngine } from './fake_engine';

let app: FastifyInstance;
let fake: Awaited<ReturnType<typeof startFakeEngine>>;
const VALVE = 'ae87d61c-66b0-5ffe-80c9-06ecb35592bf';
async function call(method: 'GET' | 'POST', url: string, body?: unknown) {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': 'ae', 'x-company': UAT } });
  return { status: r.statusCode, body: r.json(), headers: r.headers };
}

beforeAll(async () => {
  fake = await startFakeEngine(0);
  process.env.ENGINE_URL = fake.url;
  process.env.PNC_SOURCE = 'hosted';
  process.env.PNC_URL = '';
  const { buildApp } = await import('../src/app');
  app = await buildApp();
});
afterAll(async () => { delete process.env.PNC_SOURCE; delete process.env.PNC_URL; await app?.close(); await fake?.close(); });

describe('Backend 1.1 with the hosted P&C (Q-21)', () => {
  it('mode: the P&C part is the hosted API, not a double', async () => {
    const m = (await call('GET', '/api/mode')).body;
    expect(m.parts[1]).toMatchObject({ side: 'pnc', name: "Shivaprasad's hosted P&C" });
  });
  it('company: the engine book and its tax registration; the P&C fields are missing with F-shivaprasad-03', async () => {
    const c = (await call('GET', '/api/company')).body;
    expect(c).toMatchObject({ id: UAT, name: 'UAT Valves books', nameFrom: 'engine book name', mailingName: null, pan: null, stateGstCode: '29', branch: { gstin: '29AAECU0000U1Z1' } });
    expect(c.missing).toEqual(expect.arrayContaining([expect.stringContaining('F-shivaprasad-03')]));
  });
  it('ledgers: the engine accounts only; the customers are named as not served (F-shivaprasad-04)', async () => {
    const r = await call('GET', '/api/ledgers');
    expect(r.body.some((l: { group_code: string }) => l.group_code === 'SUNDRY_DEBT')).toBe(false);
    expect(decodeURIComponent(String(r.headers['x-not-served']))).toContain('F-shivaprasad-04');
  });
  it('Party Details and an invoice: 501 PNC_NO_ROUTE, side pnc; nothing reaches the engine; no engine pc call', async () => {
    const pc = fake.pcCalls.length, docs = fake.docs.length;
    expect((await call('GET', `/api/customers/${GANESH}/party-details?on=2026-12-02`)).body).toMatchObject({ code: 'PNC_NO_ROUTE', side: 'pnc', message: expect.stringContaining('F-shivaprasad-04') });
    const a = await call('POST', '/api/sales-vouchers', { date: '2026-12-02', debtorAccountId: GANESH, items: [{ itemCode: VALVE, qty: 1, rate: 5000 }] });
    expect([a.status, a.body.code, a.body.side]).toEqual([501, 'PNC_NO_ROUTE', 'pnc']);
    expect(fake.docs.length).toBe(docs);
    expect(fake.pcCalls.length).toBe(pc);
  });
  it('reports from the engine still answer', async () => {
    const tb = (await call('GET', '/api/reports/trial-balance?asOf=2026-12-31')).body;
    expect([tb.total_debit, tb.total_credit]).toEqual(['0.00', '0.00']);
  });
});
