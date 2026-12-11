// Core Accounting's non-negotiables, proved at the database (raw SQL that skips the services) and through the API:
// Dr = Cr, one side per line, the party rule both ways, open periods, base currency, append-only, reversal once,
// idempotency, company isolation, and R&P's tie-out (every bill-wise party line has its open item). Task #24.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tx } from '../../src/db/pool';
import { type Api, invoice001, start, stop, type Uat, uatValves } from './helpers';

let api: Api;
let u: Uat;
beforeAll(async () => {
  api = await start();
  u = await uatValves(api);
});
afterAll(() => stop(api));

/** Raw SQL in one transaction, as a buggy module would write: the database alone must refuse. */
const raw = (fn: (q: (sql: string, v?: unknown[]) => Promise<unknown>) => Promise<unknown>) =>
  tx(async (c) => fn((sql, v) => c.query(sql, v as unknown[])));
const entry = (q: (s: string, v?: unknown[]) => Promise<unknown>, o: { id?: string; date?: string; currency?: string; context?: string; docType?: string } = {}) =>
  q(`INSERT INTO core.journal_entry (company_id, entry_id, posting_date, source_context, source_doc_type, idempotency_key, currency_code, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'test')`, [u.companyId, o.id ?? randomUUID(), o.date ?? '2026-12-02', o.context ?? 'sales', o.docType ?? 'test', randomUUID(), o.currency ?? 'INR']);
const line = (q: (s: string, v?: unknown[]) => Promise<unknown>, entryId: string, n: number, accountId: string, dr: string, cr: string, partyId: string | null = null, company = u.companyId) =>
  q(`INSERT INTO core.journal_line (company_id, line_id, entry_id, line_no, account_id, party_id, debit, credit, currency_code, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'INR','test')`, [company, randomUUID(), entryId, n, accountId, partyId, dr, cr]);

describe('the database refuses what the books must never hold', () => {
  it('Dr <> Cr and a one-line entry are refused at COMMIT', async () => {
    const id = randomUUID();
    await expect(raw(async (q) => { await entry(q, { id }); await line(q, id, 1, u.acc.cash, '100.00', '0'); await line(q, id, 2, u.acc.capital, '0', '50.00'); })).rejects.toThrow(/NOT_BALANCED/);
    const id2 = randomUUID();
    await expect(raw(async (q) => { await entry(q, { id: id2 }); await line(q, id2, 1, u.acc.cash, '100.00', '0'); })).rejects.toThrow(/TOO_FEW_LINES/);
  });

  it('a line is one side, never negative, never both', async () => {
    const id = randomUUID();
    await expect(raw(async (q) => { await entry(q, { id }); await line(q, id, 1, u.acc.cash, '100.00', '100.00'); })).rejects.toThrow(/journal_line_one_side/);
    const id2 = randomUUID();
    await expect(raw(async (q) => { await entry(q, { id: id2 }); await line(q, id2, 1, u.acc.cash, '-100.00', '0'); })).rejects.toThrow(/journal_line_one_side/);
  });

  it('the party rule, both ways: a control account needs a party; another account refuses one', async () => {
    const id = randomUUID();
    await expect(raw(async (q) => { await entry(q, { id }); await line(q, id, 1, u.acc.receivable, '100.00', '0'); })).rejects.toThrow(/PARTY_REQUIRED/);
    const id2 = randomUUID();
    await expect(raw(async (q) => { await entry(q, { id: id2 }); await line(q, id2, 1, u.acc.cash, '100.00', '0', u.ganesh); })).rejects.toThrow(/PARTY_NOT_ALLOWED/);
  });

  it('R&P tie-out: a party line on a bill-wise ledger without its open item is refused at COMMIT', async () => {
    const id = randomUUID();
    await expect(raw(async (q) => {
      await entry(q, { id }); await line(q, id, 1, u.acc.receivable, '100.00', '0', u.ganesh); await line(q, id, 2, u.acc.sales, '0', '100.00');
    })).rejects.toThrow(/OPEN_ITEM_MISSING/);
  });

  it('no period, a closed period, a foreign currency: refused', async () => {
    await expect(raw(async (q) => entry(q, { date: '2025-12-02' }))).rejects.toThrow(/NO_PERIOD/);
    await expect(raw(async (q) => entry(q, { currency: 'USD' }))).rejects.toThrow(/CURRENCY_NOT_BASE/);
    const [p] = await api.ok('GET', '/v1/core/periods');
    await api.ok('POST', `/v1/core/periods/${p.periodId}/close`);
    const r = await api.call('POST', '/v1/core/entries', { postingDate: '2026-12-02', idempotencyKey: 'k-closed', lines: [{ accountId: u.acc.cash, debit: 1 }, { accountId: u.acc.capital, credit: 1 }] });
    expect(r.body.code).toBe('PERIOD_CLOSED');
    await api.ok('POST', `/v1/core/periods/${p.periodId}/reopen`);
  });

  it('posted rows are never edited or deleted (journal, open items, invoices)', async () => {
    const inv = await api.ok('POST', '/v1/sales/invoices', invoice001(u));
    await expect(raw((q) => q(`UPDATE core.journal_line SET debit = 1 WHERE entry_id = $1`, [inv.entryId]))).rejects.toThrow(/APPEND_ONLY/);
    await expect(raw((q) => q(`DELETE FROM core.journal_entry WHERE entry_id = $1`, [inv.entryId]))).rejects.toThrow(/APPEND_ONLY/);
    await expect(raw((q) => q(`DELETE FROM rp.open_item WHERE open_item_id = $1`, [inv.openItemId]))).rejects.toThrow(/APPEND_ONLY/);
    await expect(raw((q) => q(`UPDATE sales.invoice SET grand_total = 1, taxable_total = 1, cgst_total = 0, sgst_total = 0 WHERE invoice_id = $1`, [inv.invoiceId]))).rejects.toThrow(/INVOICE_POSTED/);
    await expect(raw((q) => q(`DELETE FROM sales.invoice_line WHERE invoice_id = $1`, [inv.invoiceId]))).rejects.toThrow(/INVOICE_POSTED/);
  });

  it('a settlement matches a debit item with a credit item, and never exceeds what is open (row lock per item)', async () => {
    const [bill] = await api.ok('GET', `/v1/rp/open-items?partyId=${u.ganesh}`);
    const settle = (d: string, c: string, amt: string) => raw((q) => q(`INSERT INTO rp.settlement (company_id, settlement_id, debit_item_id, credit_item_id, amount, currency_code, settled_on, source_doc_type, created_by)
      VALUES ($1,$2,$3,$4,$5,'INR','2026-12-02','test','test')`, [u.companyId, randomUUID(), d, c, amt]));
    await expect(settle(bill.openItemId, bill.openItemId, '1.00')).rejects.toThrow(/SETTLEMENT_SIDES/);
    const inv = await api.ok('POST', '/v1/sales/invoices', invoice001(u, { lines: [{ itemId: u.valve, qty: 1, rate: 100, salesAccountId: u.acc.sales }] }));
    await api.ok('POST', `/v1/sales/invoices/${inv.invoiceId}/cancel`, { date: '2026-12-02', reason: 'test' });
    const items = await api.ok('GET', `/v1/rp/open-items?partyId=${u.ganesh}`);
    const own = items.find((i: any) => i.openItemId === inv.openItemId);
    const settling = items.find((i: any) => i.kind === 'settling' && i.reference === inv.invoiceNo);
    expect([own.open, settling.open, settling.side]).toEqual(['0.00', '0.00', 'cr']);
    await expect(settle(own.openItemId, settling.openItemId, '0.01')).rejects.toThrow(/EXCEEDS_OPEN/);
    await expect(settle(bill.openItemId, settling.openItemId, '0.01')).rejects.toThrow(/EXCEEDS_OPEN/);
  });
});

describe('the API: manual journal, reversal, idempotency, isolation', () => {
  let manual = '';
  it('a manual entry posts once per idempotency key', async () => {
    const body = { postingDate: '2026-12-01', narration: 'Capital brought in', idempotencyKey: 'cap-1', lines: [{ accountId: u.acc.cash, debit: '100000.00' }, { accountId: u.acc.capital, credit: 100000 }] };
    const a = await api.ok('POST', '/v1/core/entries', body);
    const b = await api.ok('POST', '/v1/core/entries', body);
    expect(b.entryId).toBe(a.entryId);
    expect(b.replay).toBe(true);
    manual = a.entryId;
  });

  it('a manual entry may not touch a control account (D-CD-09); an unbalanced one is refused', async () => {
    const r = await api.call('POST', '/v1/core/entries', { postingDate: '2026-12-01', idempotencyKey: 'ctl', lines: [{ accountId: u.acc.receivable, partyId: u.ganesh, debit: 5 }, { accountId: u.acc.cash, credit: 5 }] });
    expect(r.body.code).toBe('CONTROL_ACCOUNT_MANUAL');
    const r2 = await api.call('POST', '/v1/core/entries', { postingDate: '2026-12-01', idempotencyKey: 'unb', lines: [{ accountId: u.acc.cash, debit: 5 }, { accountId: u.acc.capital, credit: 4 }] });
    expect(r2.body.code).toBe('NOT_BALANCED');
  });

  it('reversal: mirrored once; a document\'s entry is reversed only by cancelling the document', async () => {
    const r = await api.ok('POST', `/v1/core/entries/${manual}/reverse`, { postingDate: '2026-12-02', reason: 'wrong date' });
    expect(r.reversesEntryId).toBe(manual);
    expect(r.lines.map((l: any) => [l.debit, l.credit])).toEqual([['0.00', '100000.00'], ['100000.00', '0.00']]);
    expect((await api.call('POST', `/v1/core/entries/${manual}/reverse`, { postingDate: '2026-12-02', reason: 'again' })).body.code).toBe('ALREADY_REVERSED');
    const inv = (await api.ok('GET', '/v1/sales/invoices'))[0];
    expect((await api.call('POST', `/v1/core/entries/${inv.entryId}/reverse`, { postingDate: '2026-12-02', reason: 'x' })).body.code).toBe('REVERSE_THROUGH_DOCUMENT');
  });

  it('company isolation: another company cannot post to this company\'s account, nor read its entry', async () => {
    const first = api.company;
    const other = await uatValves(api, 'Another Company');
    const r = await api.call('POST', '/v1/core/entries', { postingDate: '2026-12-01', idempotencyKey: 'x-co', lines: [{ accountId: u.acc.cash, debit: 1 }, { accountId: other.acc.capital, credit: 1 }] });
    expect(r.body.code).toBe('REFERENCE_MISSING');
    expect((await api.call('GET', `/v1/core/entries/${manual}`)).status).toBe(404);
    expect((await api.call('GET', '/v1/core/accounts', undefined, { company: randomUUID() })).body.code).toBe('NO_SUCH_COMPANY');
    expect((await api.call('GET', '/v1/core/accounts', undefined, { company: null })).body.code).toBe('COMPANY_REQUIRED');
    api.company = first;
  });
});
