// T22 (integration, 11-Dec-2026): the live backend switch (Q-11), goods out by their own call (S3) and the app-server security
// fixes (S-05, S-06, S-07, S-11), on the engine's test double refreshed to f98e5ac. New file: QA owns it from here.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { GANESH, UAT, startFakeEngine } from './fake_engine';

let app: FastifyInstance;
let fake: Awaited<ReturnType<typeof startFakeEngine>>;
let gen = '';
const VALVE = 'ae87d61c-66b0-5ffe-80c9-06ecb35592bf';

async function call(method: 'GET' | 'POST' | 'PUT', url: string, body?: unknown, headers: Record<string, string> = {}) {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': 'ae', 'x-company': UAT, ...(gen ? { 'x-backend-gen': gen } : {}), ...headers } });
  return { status: r.statusCode, body: r.json(), headers: r.headers };
}
async function ok(method: 'GET' | 'POST' | 'PUT', url: string, body?: unknown) {
  const r = await call(method, url, body);
  if (r.status >= 300) throw new Error(`${method} ${url} → ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}

beforeAll(async () => {
  fake = await startFakeEngine(0);
  process.env.ENGINE_URL = fake.url;
  const { buildApp } = await import('../src/app');
  app = await buildApp();
  app.get('/api/t22-boom', () => { throw new Error('secret internal detail'); }); // S-07: an unexpected error
});
afterAll(async () => { await app?.close(); await fake?.close(); });

const invoice = (o: Record<string, unknown> = {}) => ({ date: '2026-12-02', debtorAccountId: GANESH, creditDays: 30, items: [{ itemCode: VALVE, qty: 4, rate: 5000 }], ...o });

describe('Q-11: the live switch', () => {
  it('mode names the active backend, its parts and the generation; every answer carries the generation', async () => {
    const m = await call('GET', '/api/mode');
    expect(m.body).toMatchObject({ backend: 'external', label: expect.stringContaining('Backend 1.1'), double: true, switches: 0, generation: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    expect(m.body.parts.map((p: { side: string }) => p.side)).toEqual(['engine', 'pnc']);
    expect(m.headers['x-backend-gen']).toBe(m.body.generation);
    gen = m.body.generation;
  });

  it('capabilities come from the active adapter (not a list in the web)', async () => {
    const c = await ok('GET', '/api/backend/capabilities');
    expect(c.backend).toBe('external');
    expect(c.fields).toEqual(expect.arrayContaining([expect.objectContaining({ screen: 'F8 Sales · Dispatch Details', state: 'parked', side: 'engine' })]));
  });

  let doc = '';
  it('switch to Backend 1.2: a screen opened before it is refused (409 BACKEND_CHANGED), nothing reaches the other backend', async () => {
    const before = fake.docs.length;
    const old = gen;
    const s = await ok('POST', '/api/backend/switch', { to: 'own' });
    expect(s).toMatchObject({ backend: 'own', label: expect.stringContaining('Backend 1.2'), switches: 1 });
    expect(s.generation).not.toBe(old);
    // the old screen: read and write refused
    expect((await call('GET', '/api/ledgers')).body.code).toBe('BACKEND_CHANGED');
    expect((await call('POST', '/api/sales-vouchers', invoice())).body).toMatchObject({ code: 'BACKEND_CHANGED' });
    // a write with no generation after a switch: refused too
    expect((await app.inject({ method: 'POST', url: '/api/sales-vouchers', payload: invoice(), headers: { 'x-company': UAT } })).statusCode).toBe(409);
    expect(fake.docs.length).toBe(before);
    // the refreshed screen: Backend 1.2 answers, honestly not saved (side own)
    gen = s.generation;
    const r = await call('POST', '/api/sales-vouchers', invoice());
    expect(r.status).toBe(501);
    expect(r.body).toMatchObject({ code: 'NOT_SAVED', side: 'own' });
    expect(fake.docs.length).toBe(before);
  });

  it('switch back: Backend 1.1 answers again with the new generation', async () => {
    const s = await ok('POST', '/api/backend/switch', { to: 'external' });
    gen = s.generation;
    const r = await ok('POST', '/api/sales-vouchers', invoice());
    expect(r.stage).toBe('posted');
    doc = r.id;
    expect(doc).toBeTruthy();
    expect((await call('POST', '/api/backend/switch', { to: 'sideways' })).status).toBe(400);
  });
});

describe('S3: goods out by their own call, a stable key, the return after a cancel', () => {
  let inv: { id: string; number: string; goods: { status: string; movements: { stock_movement_id: string }[] } };
  const key = '5e0c3a1d-7b2f-4c8e-9a6d-2f1e0b9c8a71';
  it('periodic: Accept approves with no issue_goods, then one movement per goods line names the invoice line', async () => {
    await ok('POST', '/api/company/features', { features: { maintain_accounts: true, bill_wise_entry: true, maintain_inventory: true, integrate_accounts_inventory: false, gst: true } });
    inv = await ok('POST', '/api/sales-vouchers', invoice({ sourceKey: key, date: '2026-12-03' }));
    expect(inv.goods.status).toBe('moved');
    const d = fake.docs.find((x) => x.document_id === inv.id)!;
    const mv = fake.movements.filter((m) => m.document_id === inv.id);
    expect(mv).toEqual([expect.objectContaining({ kind: 'issued', quantity: '-4', source_document_line_id: d.lines[0].document_line_id, document_no: inv.number, journal_entry_id: null })]);
    expect((await ok('GET', '/api/engine/status')).unknownFieldsWeSent).toEqual([]); // issue_goods never sent
  });
  it('Accept again with the same screen key: the same document, still one movement', async () => {
    const again = await ok('POST', '/api/sales-vouchers', invoice({ sourceKey: key, date: '2026-12-03' }));
    expect(again.id).toBe(inv.id);
    expect(fake.movements.filter((m) => m.document_id === inv.id && m.kind === 'issued')).toHaveLength(1);
  });
  it('Cancel: the entry is reversed and the goods come back against their issue (once, even if sent twice)', async () => {
    const c = await ok('POST', `/api/sales-vouchers/${inv.id}/cancel`, { reason: 'test' });
    const issue = fake.movements.find((m) => m.document_id === inv.id && m.kind === 'issued')!;
    expect(c.goods).toMatchObject({ status: 'moved' });
    expect(fake.movements.filter((m) => m.returns_movement_id === issue.stock_movement_id)).toEqual([expect.objectContaining({ kind: 'returned', quantity: '4' })]);
    await ok('POST', `/api/sales-vouchers/${inv.id}/cancel`, { reason: 'test' });
    expect(fake.movements.filter((m) => m.returns_movement_id === issue.stock_movement_id)).toHaveLength(1);
  });
  it('perpetual: goods out waits for the cost source (GOODS_OUT_PERPETUAL off), said in the answer', async () => {
    await ok('POST', '/api/company/features', { features: { maintain_accounts: true, bill_wise_entry: true, maintain_inventory: true, integrate_accounts_inventory: true, gst: true } });
    const r = await ok('POST', '/api/sales-vouchers', invoice({ date: '2026-12-04', items: [{ itemCode: VALVE, qty: 1, rate: 5000 }] }));
    expect(r.goods).toMatchObject({ status: 'not_moved', reason: expect.stringContaining('GOODS_OUT_PERPETUAL') });
    expect(fake.movements.filter((m) => m.document_id === r.id)).toEqual([]);
    await ok('POST', '/api/company/features', { features: { maintain_accounts: true, bill_wise_entry: true, maintain_inventory: true, integrate_accounts_inventory: false, gst: true } });
  });
  it('Delivery Note: the same note sent twice is one movement per line; the same number with other goods is refused', async () => {
    const body = { type: 'delivery_note', date: '2026-12-05', voucherNo: 'DN-T22', debtorAccountId: GANESH, items: [{ itemCode: VALVE, qty: 3, rate: 5000 }] };
    const a = await ok('POST', '/api/vouchers', body);
    const n = fake.movements.length;
    const b = await ok('POST', '/api/vouchers', body);
    expect(b.movements[0].stock_movement_id).toBe(a.movements[0].stock_movement_id);
    expect(fake.movements.length).toBe(n);
    expect((await call('POST', '/api/vouchers', { ...body, items: [{ itemCode: VALVE, qty: 5, rate: 5000 }] })).body.code).toBe('ENGINE_SOURCE_KEY_REUSED');
  });
});

describe('Security fixes in the app server', () => {
  it('S-06: an id that would change the engine route is refused before any call', async () => {
    for (const bad of ['..%2F..%2Faccounting-core%2Fbooks', 'abc', '00000000-0000-0000-0000-00000000000g'])
      expect((await call('GET', `/api/sales-vouchers/${bad}`)).body).toMatchObject({ code: 'INVALID' });
    expect((await call('GET', '/api/customers/..%2Fown-companies/party-details')).status).toBe(400);
    expect((await call('GET', '/api/reports/day-book?from=2026-12-01;drop')).status).toBe(400);
  });
  it('S-05: a document of another company is not found here', async () => {
    const d = fake.docs.find((x) => x.status === 'approved')!;
    fake.docs.push({ ...d, document_id: '7c1d9e2a-0000-4000-8000-000000000005', book_id: '00000000-0000-4000-8000-0000000000bb' });
    for (const [m, u, b] of [['GET', '/api/sales-vouchers/7c1d9e2a-0000-4000-8000-000000000005', undefined], ['POST', '/api/sales-vouchers/7c1d9e2a-0000-4000-8000-000000000005/cancel', { reason: 'x' }], ['POST', '/api/sales-vouchers/7c1d9e2a-0000-4000-8000-000000000005/approve', {}]] as const) {
      const r = await call(m, u, b);
      expect([r.status, r.body.code]).toEqual([404, 'NOT_FOUND']);
    }
  });
  it('S-07: an unexpected error gives a fixed text, never the detail', async () => {
    const r = await call('GET', '/api/t22-boom');
    expect(r.status).toBe(500);
    expect(r.body).toEqual({ code: 'SERVER_ERROR', message: 'The server met an unexpected error; the detail is in its log.', side: 'app' });
  });
  it('S-11 / Q-25: sizes are limited', async () => {
    expect((await call('POST', '/api/sales-vouchers/preview', invoice({ narration: 'x'.repeat(2001) }))).body).toMatchObject({ code: 'INVALID', field: 'narration' });
    expect((await call('POST', '/api/sales-vouchers/preview', invoice({ details: { note: 'y'.repeat(17000) } }))).body).toMatchObject({ code: 'INVALID', field: 'details' });
    expect((await call('POST', '/api/sales-vouchers/preview', invoice({ items: Array.from({ length: 201 }, () => ({ itemCode: VALVE, qty: 1, rate: 1 })) }))).body).toMatchObject({ code: 'INVALID', field: 'items' });
    const big = await call('POST', '/api/sales-vouchers/preview', { ...invoice(), pad: 'z'.repeat(300_000) });
    expect(big.status).toBe(413);
    expect((await call('GET', '/api/company', undefined, { 'x-company': 'a/b' })).body).toMatchObject({ code: 'INVALID', field: 'x-company' });
  });
  it('errors say which side refused', async () => {
    expect((await call('POST', '/api/sales-vouchers', invoice({ date: '2026-11-20' }))).body).toMatchObject({ code: 'ENGINE_PERIOD_CLOSED', side: 'engine' });
    expect((await call('POST', '/api/customers', { name: 'X' })).body).toMatchObject({ code: 'NOT_SAVED', side: 'pnc' });
  });
});
