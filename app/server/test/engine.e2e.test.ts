// Our app wired to the engine (ENGINE_URL), run as Aryan asked on 7-Dec ("What to try, in order"), against a TEST DOUBLE
// of his engine (fake_engine.ts: his recorded answers, rule v2 and refusal codes). Event 001: UAT Valves, Ganesh
// Engineering, 100 Hydraulic Valve at 5,000, CGST + SGST 9%, SI/26-27/0420 dated 2-Dec-2026.
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GANESH, startFakeEngine } from './fake_engine';

let app: FastifyInstance;
let fake: Awaited<ReturnType<typeof startFakeEngine>>;
let closeDb: () => Promise<void>;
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
  fake = await startFakeEngine();
  process.env.ENGINE_URL = fake.url;
  const { DATABASE_URL } = await import('../src/config');
  if (!/_test$/.test(new URL(DATABASE_URL).pathname)) throw new Error(`refusing to reset ${DATABASE_URL}`);
  const { migrate } = await import('../src/db/migrate');
  await migrate({ reset: true, quiet: true });
  ({ closeDb } = await import('../src/db/pool'));
  app = await (await import('../src/app')).buildApp();
});
afterAll(async () => {
  await app?.close();
  await closeDb?.();
  await fake?.close();
});

describe('Our app on the engine: Event 001, Aryan\'s 5 steps', () => {
  let ganesh = '', item = '', sales = '', inv = '';

  it('set-up in our app: company with GSTIN 29AAECU0000U1Z1, ledgers, Ganesh with P&C\'s sample GSTIN, item, numbering', async () => {
    await ok('POST', '/api/company', {
      name: 'UAT Valves Private Limited', mailingName: 'UAT Valves Private Limited', addressLines: ['Plot 18, Peenya Industrial Area', 'Bengaluru'],
      stateGstCode: '29', countryCode: 'IN', pin: '560058', telephone: '', mobile: '', fax: '', email: '', website: '',
      baseCurrencySymbol: '₹', baseCurrencyCode: 'INR', financialYearFrom: '2026-04-01', booksFrom: '2026-04-01',
    });
    await ok('POST', '/api/company/features', { features: {
      maintain_accounts: true, bill_wise_entry: true, cost_centres: false, interest_calculation: false,
      maintain_inventory: true, integrate_accounts_inventory: true, price_levels: false, batches: false, batch_expiry: false,
      job_order_processing: false, cost_tracking: false, job_costing: false, discount_column: false, actual_billed_qty: false,
      gst: true, company_gst_rate: false, tds: false, tcs: false, vat: false, excise: false, service_tax: false,
      browser_access: true, tally_net: false, payroll: false, payroll_statutory: false, payment_request: false, multiple_addresses: false, mark_modified_vouchers: false,
    } });
    await ok('POST', '/api/company/gst', {
      gstin: '29AAECU0000U1Z1', registrationType: 'regular', assesseeOfOtherTerritory: false, gstr1Periodicity: 'monthly', gstUsername: '',
      modeOfFiling: 'Not Applicable', einvoiceApplicable: false, ewayBillApplicable: true, ewayBillFrom: '2026-04-01', ewayBillIntrastate: true,
    });
    sales = (await ok('POST', '/api/ledgers', { name: 'Sales – Domestic', groupCode: 'SALES', typeOfLedger: '', includeInAssessableValue: '', gstApplicable: true, hsnSacDetails: 'as_per_company_group', gstRateDetails: 'as_per_company_group', typeOfSupply: 'goods' })).code;
    await ok('POST', '/api/ledgers', { name: 'Output CGST', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'central', percentageOfCalculation: 0, roundingMethod: '' });
    await ok('POST', '/api/ledgers', { name: 'Output SGST', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'state', percentageOfCalculation: 0, roundingMethod: '' });
    const req = await ok('POST', '/api/customers', {
      name: 'Ganesh Engineering', alias: '', mailingName: 'Ganesh Engineering', billWise: true, creditDays: 30, checkCreditDays: false,
      addressLines: ['12, 3rd Main, Rajajinagar Industrial Estate', 'Bengaluru'], stateGstCode: '29', pin: '560044',
      pan: 'AAECG0000G', registrationType: 'regular', gstin: '29AAECG0000G1Z8',
    });
    ganesh = (await ok('POST', `/api/customers/requests/${req.requestId}/approve`, {}, 'am')).debtorAccountId;
    await ok('POST', '/api/units', { type: 'simple', symbol: 'NOS', formalName: 'Numbers', uqc: 'NOS', decimalPlaces: 0 });
    item = (await ok('POST', '/api/items', {
      name: 'Hydraulic Valve', alias: '', stockGroup: 'Primary', unit: 'NOS', gstApplicable: true, hsnSacDetails: 'specify_here', hsnSac: '8481',
      gstRateDetails: 'specify_here', taxabilityType: 'taxable', gstRate: 18, typeOfSupply: 'goods',
    })).item_code;
    await ok('POST', '/api/voucher-types/SALES/numbering', {
      method: 'automatic', behaviour: 'retain_original', showUnusedNumbers: true, startingNumber: 420, width: 4, prefillWithZero: true,
      restart: [{ applicableFrom: '2026-04-01', startingNumber: 420, periodicity: 'yearly' }], prefix: [{ applicableFrom: '2026-04-01', particulars: 'SI/26-27/' }], suffix: [],
    });
  });

  it('the engine answers; our company is found in P&C by its GSTIN and its book is "UAT Valves books"', async () => {
    const s = await ok('GET', '/api/engine/status');
    expect(s).toMatchObject({ reachable: true, ourBook: { book_id: '380ae7ba-31e9-56e6-b297-9b36c299561f', name: 'UAT Valves books', how: 'gstin' }, rule: { event_type: 'invoice_approved', version: 2, facts: 14 } });
  });

  it('steps 1–3 (8-Dec): Accept saves a billing draft, the engine previews its entry (same 4 lines as ours), approve numbers and posts it', async () => {
    const v = await ok('POST', '/api/sales-vouchers', { date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: sales, items: [{ itemCode: item, qty: 100, rate: 5000 }], details: { provideGstDetails: true, dispatch: {}, eway: {} } });
    inv = v.id;
    expect(v.engine).toBeUndefined(); // submitted, not posted yet (approvals on in tests): nothing goes to the engine
    const p = await ok('POST', `/api/sales-vouchers/${inv}/approve`, {}, 'am');
    expect(p.stage).toBe('posted');
    expect(p.engine).toMatchObject({ sent: true, status: 201, meaning: 'approved by the engine: numbered and posted', differences: [], warnings: [] });
    expect(p.engine.calls).toEqual([
      'GET /accounting-billing/documents', 'POST /accounting-billing/documents', `GET /accounting-billing/documents/${p.engine.document.document_id}/preview`,
      `POST /accounting-billing/documents/${p.engine.document.document_id}/approve`, `GET /accounting-core/entries/${p.engine.document.journal_entry_id}`,
    ]);
    // the engine takes its own number from its series (it starts at 0001); our screen said 0420: E7
    expect([p.engine.number, p.engine.numberDiffers]).toEqual(['SI/26-27/0001', true]);
    expect(p.engine.entry.lines.map((l: { account_name: string; side: string; amount: string }) => [l.side, l.account_name, l.amount])).toEqual([
      ['debit', 'Trade Receivables', '590000.00'], ['credit', 'Sales – Domestic', '500000.00'], ['credit', 'Output CGST', '45000.00'], ['credit', 'Output SGST', '45000.00'],
    ]);
    const d = p.engine.body;
    expect(d).not.toHaveProperty('app_extras');
    expect(d).toMatchObject({ book_id: '380ae7ba-31e9-56e6-b297-9b36c299561f', kind: 'invoice', own_party_id: '852e36a7-7b30-5886-a207-813198a2f620', counterparty_id: GANESH, document_date: '2026-12-02', due_date: '2027-01-01',
      place_of_supply: '29', own_gstin: '29AAECU0000U1Z1', counterparty_gstin: '29AAECG0000G1Z8', source_app: 'tally_maker',
      details: { app_record_id: inv, app_invoice_no: 'SI/26-27/0420', voucher_type: 'Sales', credit_period: '30 Days' } });
    expect(d.lines).toEqual([expect.objectContaining({ item_id: 'ae87d61c-66b0-5ffe-80c9-06ecb35592bf', quantity: '100', rate: '5000.00', taxable: '500000.00', tax_code_id: '9c7ea88c-223d-5b81-bf3c-2ed5acb5cfcf',
      tax: { cgst: '45000.00', sgst: '45000.00' }, income_kind: 'goods', details: expect.objectContaining({ item: 'Hydraulic Valve', hsn: '8481', unit: 'NOS', sales_ledger: 'Sales – Domestic' }) })]);
    expect(d.made_by).not.toBe(p.engine.document.approved_by);
    expect(p.engine.entry.lines[0]).toMatchObject({ subledger_party_id: GANESH, bill: { reference: 'SI/26-27/0001', own_date: '2026-12-02', due_date: '2027-01-01' } });
    expect(fake.entries.filter((e) => e.event_type === 'goods_issued')).toEqual([]); // issue_goods off (ENGINE_ISSUE_GOODS): Tally's sales voucher posts no cost of goods
  });

  it('step 4: read it back: the entry by our record id, Ganesh\'s ledger and open bill, the trial balance, the day book', async () => {
    const e = await ok('GET', `/api/engine/sales-vouchers/${inv}`);
    expect(e).toMatchObject({ found: true, invoiceNo: 'SI/26-27/0420', number: 'SI/26-27/0001', document: { status: 'approved', details: { app_record_id: inv } } });
    const l = await ok('GET', `/api/engine/customers/${ganesh}/ledger`);
    expect(l).toMatchObject({ customer: 'Ganesh Engineering', partyId: GANESH, account: 'Trade Receivables', ledger: { closing: '590000.00', closing_side: 'debit' } });
    expect(l.openItems).toEqual([expect.objectContaining({ reference: 'SI/26-27/0001', due_date: '2027-01-01', open: '590000.00' })]);
    const tb = await ok('GET', '/api/engine/trial-balance?asOf=2026-12-31');
    expect([tb.total_debit, tb.total_credit]).toEqual(['590000.00', '590000.00']);
    const db = await ok('GET', '/api/engine/day-book?from=2026-12-01&to=2026-12-31');
    expect(db.entries.map((x: { source_doc_no: string; total: string }) => [x.source_doc_no, x.total])).toEqual([['SI/26-27/0001', '590000.00']]);
  });

  it('P&C as on the voucher date: ?on=2026-12-02 and X-Workspace-Id on every P&C call (Shivaprasad, 8-Dec)', async () => {
    // every call so far carries a date and the workspace; Accept's two lookups carry the invoice date
    expect(fake.pcCalls.length).toBeGreaterThan(0);
    for (const x of fake.pcCalls) expect([x.query.on, x.workspace]).toEqual([expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), 'sales-uat']);
    const onInvoiceDate = fake.pcCalls.filter((x) => x.query.on === '2026-12-02').map((x) => x.url);
    expect(onInvoiceDate).toEqual(expect.arrayContaining(['/parties-and-contacts/own-companies', '/parties-and-contacts/parties']));
  });

  it('S10 Party Details read from P&C (R1 · GET /parties/{id}?on=), registration type marked as ours (P3)', async () => {
    fake.pcCalls.length = 0;
    const d = await ok('GET', `/api/engine/customers/${ganesh}/party-details?on=2026-12-02`);
    expect(d).toMatchObject({ source: 'P&C', party_id: GANESH, found_by: 'gstin', buyer_name: 'Ganesh Engineering', buyer_mailing_name: 'Ganesh Engineering',
      buyer_gstin: '29AAECG0000G1Z8', gstin_in_force: true, buyer_pan: 'AAECG0000G', buyer_state_gst_code: '29', buyer_registration_type: 'regular' });
    expect(d.registration_type_from).toMatch(/P3/);
    expect(fake.pcCalls.map((x) => [x.url, x.query.on])).toEqual([
      ['/parties-and-contacts/own-companies', '2026-12-02'], ['/parties-and-contacts/parties', '2026-12-02'], [`/parties-and-contacts/parties/${GANESH}`, '2026-12-02'],
    ]);
  });

  it('step 5: the same voucher again → 200 and the same document and entry (found by our record id); app_extras is refused', async () => {
    const first = (await ok('GET', `/api/engine/sales-vouchers/${inv}`)).entry.journal_entry_id;
    const again = await ok('POST', `/api/engine/sales-vouchers/${inv}/send`);
    expect(again).toMatchObject({ status: 200, meaning: 'sent before: the engine returned the approved document', number: 'SI/26-27/0001' });
    expect(again.entry.journal_entry_id).toBe(first);
    expect(fake.docs.filter((d) => d.details.app_record_id === inv)).toHaveLength(1); // no second draft
    // 8-Dec: an entry that carries app_extras, even empty, is refused and nothing posts
    const r = await fetch(`${fake.url}/accounting-core/entries`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-workspace-id': 'sales-uat' },
      body: JSON.stringify({ header: { book_id: '380ae7ba-31e9-56e6-b297-9b36c299561f', entry_date: '2026-12-02', source_key: '0b7d6c1e-2f4a-4e5b-9c8d-7a6b5c4d3e2f', made_by: 'a', approved_by: 'b', app_extras: {} }, lines: [] }) });
    expect([r.status, (await r.json()).detail.code]).toEqual([422, 'app_extras_not_supported']);
  });

  it('a voucher dated in November posts in our app (Tally allows it) but the engine refuses it: period_closed', async () => {
    const v = await ok('POST', '/api/sales-vouchers', { date: '2026-11-20', debtorAccountId: ganesh, salesLedgerCode: sales, items: [{ itemCode: item, qty: 1, rate: 1000 }] });
    const p = await ok('POST', `/api/sales-vouchers/${v.id}/approve`, {}, 'am');
    expect(p.stage).toBe('posted');
    expect(p.engine).toMatchObject({ sent: true, status: 422, code: 'period_closed', meaning: 'refused by the engine' });
  });

  it('Cancel (X) → the engine reverses the entry once; the trial balance is back to the November voucher only', async () => {
    const c = await ok('POST', `/api/sales-vouchers/${inv}/cancel`, { reason: 'Wrong rate' }, 'am');
    expect(c.stage).toBe('cancelled');
    expect(c.engine).toMatchObject({ status: 201, document: { status: 'cancelled', number: 'SI/26-27/0001' }, entry: { narration: 'Reversal: Cancelled: Wrong rate' } });
    const tb = await ok('GET', '/api/engine/trial-balance?asOf=2026-12-31');
    expect([tb.total_debit, tb.total_credit]).toEqual(['0.00', '0.00']);
  });

  it('a customer P&C does not have: our adapter says so, by name and GSTIN, and sends nothing', async () => {
    const req = await ok('POST', '/api/customers', {
      name: 'Shree Traders', alias: '', mailingName: 'Shree Traders', billWise: true, creditDays: 0, checkCreditDays: false,
      addressLines: ['Mysuru'], stateGstCode: '29', pin: '570001', pan: '', registrationType: 'unregistered', gstin: '',
    });
    const shree = (await ok('POST', `/api/customers/requests/${req.requestId}/approve`, {}, 'am')).debtorAccountId;
    const v = await ok('POST', '/api/sales-vouchers', { date: '2026-12-02', debtorAccountId: shree, salesLedgerCode: sales, items: [{ itemCode: item, qty: 1, rate: 1000 }] });
    const p = await ok('POST', `/api/sales-vouchers/${v.id}/approve`, {}, 'am');
    expect(p.stage).toBe('posted');
    expect(p.engine).toMatchObject({ sent: false, code: 'PC_CUSTOMER_NOT_FOUND' });
  });
  it('Alter (Tally) of a posted invoice: the approved document does not change, so our app does not send it (E1)', async () => {
    const v = await ok('POST', '/api/sales-vouchers', { date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: sales, items: [{ itemCode: item, qty: 10, rate: 5000 }] });
    const p = await ok('POST', `/api/sales-vouchers/${v.id}/approve`, {}, 'am');
    expect(p.engine).toMatchObject({ status: 201 });
    const a = await ok('PUT', `/api/sales-vouchers/${v.id}`, { date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: sales, items: [{ itemCode: item, qty: 12, rate: 5000 }] });
    const p2 = await ok('POST', `/api/sales-vouchers/${a.id}/approve`, {}, 'am');
    expect(p2.stage).toBe('posted'); // our books: the old entry reversed, the new one posted
    expect(p2.engine).toMatchObject({ sent: false, status: 409, code: 'document_already_approved' }); // the engine: the first version stays, nothing reversed
    expect(p2.engine.differences.join()).toMatch(/10 × 5000.00 → 12 × 5000.00/);
  });
});

