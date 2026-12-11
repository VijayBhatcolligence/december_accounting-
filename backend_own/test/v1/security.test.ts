// Security in Backend 1.2 (task #24): Q-26 inspector (off by default; on only with DEMO, localhost only, allow-listed,
// masked), Q-25 input limits (body size, text length, ids), Q-23 / SW-F2 defaults (127.0.0.1, port 4200), x-user required.
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { closeDb } from '../../src/db/pool';
import { maskAccountNo, maskPan } from '../../src/modules/inspect/inspect.service';
import { type Api, start, uatValves } from './helpers';

let api: Api;
afterAll(async () => {
  await api?.app.close();
  await closeDb();
});

describe('inspector (Q-26 / S-08)', () => {
  it('off unless DEMO is on: the route does not exist', async () => {
    const off = await buildApp({ demo: false });
    expect((await off.inject({ method: 'GET', url: '/api/inspect/pc.party' })).statusCode).toBe(404);
    await off.close();
  });

  it('with DEMO: this PC only; listed tables only (no users table); PAN masked', async () => {
    api = await start({ demo: true });
    await uatValves(api);
    const far = await api.app.inject({ method: 'GET', url: '/api/inspect/pc.party', remoteAddress: '192.168.1.20' });
    expect(far.statusCode).toBe(403);
    expect((await api.app.inject({ method: 'GET', url: '/api/inspect/tally.app_user' })).json()).toMatchObject({ error: 'not inspectable', rows: [] });
    const ids = (await api.app.inject({ method: 'GET', url: '/api/inspect/pc.party_identifier' })).json().rows;
    const pans = ids.filter((r: any) => r.scheme_code === 'IN_PAN').map((r: any) => r.value);
    expect(pans).toContain('AAPFG****M');
    expect(pans.join()).not.toMatch(/AAPFG7315M/);
  });

  it('masks keep only what identifies the row', () => {
    expect(maskPan('AAPFG7315M')).toBe('AAPFG****M');
    expect(maskAccountNo('50100123456789')).toBe('**********6789');
  });
});

describe('input limits (Q-25 / S-11)', () => {
  it('a body above 256 KiB is refused with 413', async () => {
    const r = await api.app.inject({ method: 'POST', url: '/v1/pc/parties', headers: { 'x-user': 'ae', 'content-type': 'application/json' }, payload: JSON.stringify({ legalName: 'x'.repeat(300 * 1024) }) });
    expect(r.statusCode).toBe(413);
  });

  it('over-long text, too many lines, a bad id, a missing user: refused with 400', async () => {
    expect((await api.call('POST', '/v1/pc/parties', { legalName: 'x'.repeat(201), address: { lines: ['a'], stateCode: '29' } })).status).toBe(400);
    const lines = Array.from({ length: 201 }, () => ({ itemId: '00000000-0000-0000-0000-000000000000', qty: 1, rate: 1, salesAccountId: '00000000-0000-0000-0000-000000000000' }));
    expect((await api.call('POST', '/v1/sales/invoices/preview', { invoiceDate: '2026-12-02', partyId: '00000000-0000-0000-0000-000000000000', lines })).body.code).toBe('INPUT_NOT_VALID');
    expect((await api.call('GET', '/v1/core/entries/not-a-uuid')).body.code).toBe('INPUT_NOT_VALID');
    const noUser = await api.app.inject({ method: 'GET', url: '/v1/core/accounts', headers: { 'x-company-id': api.company } });
    expect(noUser.json().code).toBe('USER_REQUIRED');
  });
});

describe('defaults (Q-23, SW-F2)', () => {
  it('binds 127.0.0.1 and port 4200 unless HOST / PORT are set', async () => {
    const cfg = await import('../../src/config');
    if (!process.env.HOST) expect(cfg.HOST).toBe('127.0.0.1');
    if (!process.env.PORT) expect(cfg.PORT).toBe(4200);
    expect(cfg.DEMO).toBe(true); // vitest.config sets DEMO=on for the old tests' inspector reads
  });
});
