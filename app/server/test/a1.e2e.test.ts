// S1, end to end through the API, against a real PostgreSQL database: the setup chain (company → GST → ledgers →
// customer → unit and item) and then the CA's specimen A1 (TI/26-27/0101). The balances must be the CA's answer key.
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { DATABASE_URL } from '../src/config';
import { migrate } from '../src/db/migrate';
import { closeDb } from '../src/db/pool';

let app: FastifyInstance;
const call = async (method: 'GET' | 'POST' | 'PUT', url: string, body?: unknown, user = 'ae') => {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': user } });
  return { status: r.statusCode, body: r.json() };
};
const ok = async (method: 'GET' | 'POST' | 'PUT', url: string, body?: unknown, user = 'ae') => {
  const r = await call(method, url, body, user);
  if (r.status >= 300) throw new Error(`${method} ${url} → ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
};

beforeAll(async () => {
  if (!/_test(\?|$)/.test(new URL(DATABASE_URL).pathname + new URL(DATABASE_URL).search)) throw new Error(`refusing to reset ${DATABASE_URL}: the test database name must end in _test`);
  await migrate({ reset: true, quiet: true });
  app = await buildApp();
});
afterAll(async () => {
  await app?.close();
  await closeDb();
});

describe('S1: specimen A1 in our Tally maker', () => {
  let customerId = '';
  let salesLedger = '';
  let itemCode = '';
  let voucherId = '';

  it('setup: company, GST, ledgers, customer (maker → checker), unit and item', async () => {
    expect((await ok('GET', '/api/setup-status')).ready).toBe(1); // only Tally's groups exist
    await ok('POST', '/api/company', {
      name: 'ABC Industries Pvt Ltd', stateGstCode: '29', addressLines: ['Plot 42, 2nd Phase, Peenya Industrial Area', 'Bengaluru'], pin: '560058',
      financialYearFrom: '2026-04-01', booksFrom: '2026-04-01',
    });
    const f11 = Object.fromEntries((await ok('GET', '/api/company/features')).map((f: { code: string; supported: boolean }) => [f.code, ['maintain_accounts', 'bill_wise_entry', 'maintain_inventory', 'integrate_accounts_inventory', 'gst'].includes(f.code)]));
    await ok('POST', '/api/company/features', { features: f11 });
    const gst = { registrationType: 'regular', gstr1Periodicity: 'monthly', einvoiceApplicable: false, ewayBillApplicable: false };
    expect((await call('POST', '/api/company/gst', { ...gst, gstin: '29AAACA1234A1Z5' })).body.code).toBe('GSTIN_CHECK_DIGIT');
    expect((await call('POST', '/api/company/gst', { ...gst, gstin: '27AAACA1234A1ZK' })).body.code).toBe('GSTIN_STATE_MISMATCH');
    await ok('POST', '/api/company/gst', { ...gst, gstin: '29AAACA1234A1ZG' });
    // GST Registration Alteration (Tally opens the existing one, setup_03): details change, the GSTIN does not (next part)
    expect((await call('POST', '/api/company/gst', { ...gst, gstin: '29AAACA1234A1ZG' })).body.code).toBe('GST_ALREADY_SET');
    const altered = await ok('PUT', '/api/company/gst', { ...gst, gstin: '29AAACA1234A1ZG', gstr1Periodicity: 'quarterly', ewayBillApplicable: true, ewayBillFrom: '2026-04-01', ewayBillIntrastate: true });
    expect(altered).toMatchObject({ gstin: '29AAACA1234A1ZG', gstr1_periodicity: 'quarterly', eway_bill_applicable: true, eway_bill_intrastate: true });
    expect((await call('PUT', '/api/company/gst', { ...gst, gstin: '29AABCS4821K1Z5' })).body.code).toBe('GSTIN_CHANGE_NOT_BUILT');
    expect((await ok('GET', '/api/company/gst')).gstr1_periodicity).toBe('quarterly');
    salesLedger = (await ok('POST', '/api/ledgers', { name: 'Sales – Domestic Goods', groupCode: 'SALES', gstApplicable: true, typeOfSupply: 'goods' })).code;
    await ok('POST', '/api/ledgers', { name: 'Output CGST', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'central' });
    await ok('POST', '/api/ledgers', { name: 'Output SGST', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'state' });
    expect((await call('POST', '/api/ledgers', { name: 'output cgst', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'central' })).body.code).toBe('LEDGER_NAME_TAKEN');

    const req = await ok('POST', '/api/customers', {
      name: 'XYZ Traders', stateGstCode: '29', registrationType: 'regular', gstin: '29ABCFX1234K1ZY', addressLines: ['45, Sayyaji Rao Road'], locality: 'Mysuru',
      pin: '570001', billWise: true, creditDays: 30,
    });
    expect((await call('POST', `/api/customers/requests/${req.requestId}/approve`, {}, 'ae')).status).toBe(403); // the maker cannot approve
    customerId = (await ok('POST', `/api/customers/requests/${req.requestId}/approve`, {}, 'am')).debtorAccountId;

    await ok('POST', '/api/units', { symbol: 'NOS', formalName: 'Numbers', uqc: 'NOS' });
    itemCode = (await ok('POST', '/api/items', { name: 'Brass ball valve 1" (industrial)', unit: 'NOS', hsnSac: '8481', gstApplicable: true, gstRate: 18 })).item_code;

    const s = await ok('GET', '/api/setup-status');
    expect(s.items.filter((i: { ready: boolean }) => !i.ready)).toEqual([]);
  });

  it('the run typed its invoice number, so its Sales voucher type allows it: Automatic (Manual Override), as in Tally (r06, r09)', async () => {
    const n = await ok('GET', '/api/voucher-types/SALES/numbering');
    const { code: _c, name: _n, basePrefix: _b, ...rest } = n;
    expect((await ok('POST', '/api/voucher-types/SALES/numbering', { ...rest, method: 'automatic_manual_override' })).method).toBe('automatic_manual_override');
  });

  it('A1: the maker records TI/26-27/0101; the entry is worked out on the server', async () => {
    const body = { date: '2026-11-02', debtorAccountId: customerId, invoiceNo: 'TI/26-27/0101', salesLedgerCode: salesLedger, items: [{ itemCode, qty: 100, rate: 1000 }] };
    const preview = await ok('POST', '/api/sales-vouchers/preview', body);
    expect(preview.calc).toMatchObject({ intraState: true, taxable: 100000, cgst: 9000, sgst: 9000, total: 118000 });
    expect(preview.dueDate).toBe('2026-12-02');
    expect((await call('POST', '/api/sales-vouchers', body, 'am')).status).toBe(403); // the checker does not record
    const v = await ok('POST', '/api/sales-vouchers', body);
    voucherId = v.id;
    expect(v.stage).toBe('submitted');
    expect(v.lines.map((l: { side: string; ledger: string; amount: number }) => [l.side, l.ledger, l.amount])).toEqual([
      ['Dr', 'XYZ Traders', 118000], ['Cr', 'Sales – Domestic Goods', 100000], ['Cr', 'Output CGST', 9000], ['Cr', 'Output SGST', 9000],
    ]);
    // Tally allows a repeated number unless the voucher type prevents duplicates (r07); for the same customer it warns (r11, r12)
    const dup = await ok('POST', '/api/sales-vouchers', body);
    expect(dup.warnings).toEqual(["'TI/26-27/0101' has been used earlier!"]);
    await ok('POST', `/api/sales-vouchers/${dup.id}/reject`, { reason: 'entered twice' }, 'am');
  });

  it('A1: the checker approves → posted; balances equal the CA answer key; the journal cannot be edited', async () => {
    expect((await call('POST', `/api/sales-vouchers/${voucherId}/approve`, {}, 'ae')).status).toBe(403);
    const v = await ok('POST', `/api/sales-vouchers/${voucherId}/approve`, {}, 'am');
    expect(v.stage).toBe('posted');

    const bal = await ok('GET', '/api/reports/ledger-balances');
    expect(bal).toEqual({
      'XYZ Traders': { group: 'Sundry Debtors', balance: 118000 },
      'Sales – Domestic Goods': { group: 'Sales Accounts', balance: -100000 },
      'Output CGST': { group: 'Duties & Taxes', balance: -9000 },
      'Output SGST': { group: 'Duties & Taxes', balance: -9000 },
    });
    const tb = await ok('GET', '/api/reports/trial-balance');
    expect(tb.totals).toEqual({ debit: 118000, credit: 118000, agree: true });
    const day = await ok('GET', '/api/reports/day-book?from=2026-11-02&to=2026-11-02');
    expect(day).toHaveLength(1);
    expect(day[0].voucherNo).toBe('TI/26-27/0101');

    const { db } = await import('../src/db/pool');
    await expect(db().query('UPDATE fin.journal_line SET debit = debit + 1')).rejects.toThrow(/JOURNAL_IS_APPEND_ONLY/);
  });
});
