// T22 (integration, 11-Dec-2026): S-04 / Q-24. With APPROVALS on, nobody is recorded as approver who did not act: the
// checker approves the invoice himself; a step with no checker step of its own (cancel, delivery note, receipt) is refused.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { GANESH, UAT, startFakeEngine } from './fake_engine';

let app: FastifyInstance;
let fake: Awaited<ReturnType<typeof startFakeEngine>>;
const VALVE = 'ae87d61c-66b0-5ffe-80c9-06ecb35592bf';
async function call(method: 'GET' | 'POST', url: string, body?: unknown, u = 'ae') {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': u, 'x-company': UAT } });
  return { status: r.statusCode, body: r.json() };
}

beforeAll(async () => {
  fake = await startFakeEngine(0);
  process.env.ENGINE_URL = fake.url;
  process.env.APPROVALS = 'on';
  const { buildApp } = await import('../src/app');
  app = await buildApp();
});
afterAll(async () => { delete process.env.APPROVALS; await app?.close(); await fake?.close(); });

describe('APPROVALS on: the approver is the person who acted (S-04)', () => {
  let id = '';
  it('the maker submits; the checker approves himself: the engine records accounts.manager', async () => {
    const s = await call('POST', '/api/sales-vouchers', { date: '2026-12-02', debtorAccountId: GANESH, items: [{ itemCode: VALVE, qty: 1, rate: 5000 }] });
    expect(s.body).toMatchObject({ stage: 'submitted' });
    id = s.body.id;
    expect((await call('POST', `/api/sales-vouchers/${id}/approve`, {}, 'ae')).body.code).toBe('ENGINE_MAKER_IS_CHECKER');
    const a = await call('POST', `/api/sales-vouchers/${id}/approve`, {}, 'am');
    expect(a.body).toMatchObject({ stage: 'posted' });
    expect(fake.docs.find((d) => d.document_id === id)).toMatchObject({ made_by: 'accounts.executive', approved_by: 'accounts.manager' });
  });
  it('cancel, delivery note and receipt have no checker step yet: refused, nothing sent, no approver invented', async () => {
    const before = { docs: JSON.stringify(fake.docs.map((d) => d.status)), mv: fake.movements.length, je: fake.entries.length };
    const c = await call('POST', `/api/sales-vouchers/${id}/cancel`, { reason: 'x' });
    expect(c.body).toMatchObject({ code: 'NOT_SAVED', message: expect.stringContaining('S-04') });
    expect((await call('POST', '/api/vouchers', { type: 'delivery_note', date: '2026-12-04', voucherNo: 'DN-9', debtorAccountId: GANESH, items: [{ itemCode: VALVE, qty: 1 }] })).body.code).toBe('NOT_SAVED');
    expect((await call('POST', '/api/vouchers', { type: 'receipt', date: '2026-12-04', lines: [{ side: 'Dr', ledgerCode: 'acc39f9c-7397-56cb-900e-e19619feb028', amount: 1 }, { side: 'Cr', ledgerCode: '7e063ccf-203d-504a-a700-bf1076af0ada', amount: 1 }] })).body.code).toBe('NOT_SAVED');
    expect({ docs: JSON.stringify(fake.docs.map((d) => d.status)), mv: fake.movements.length, je: fake.entries.length }).toEqual(before);
  });
});
