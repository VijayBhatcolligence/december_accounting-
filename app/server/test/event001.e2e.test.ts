// Event 001 (Aryan, 3-Dec-2026): the sales invoice, exactly as run in the real TallyPrime on 3-Dec-2026 for the
// Accounting Engine. Company UAT Valves Private Limited; Ganesh Engineering; 100 Hydraulic Valve at 5,000, GST 18%;
// Sales SI/26-27/0420 dated 2-Dec-2026, due 1-Jan-2027. Every expected value below is what Tally showed or exported
// (deliverables/aryan/event-001/screens and exports/tally_daybook_2-Dec-26.xml).
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { DATABASE_URL } from '../src/config';
import { migrate } from '../src/db/migrate';
import { closeDb } from '../src/db/pool';
import { numberingPeriodStart } from '../src/modules/vouchers/document_detail';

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
const rows = async (table: string) => (await ok('GET', `/api/inspect/${table}`)).rows as Record<string, unknown>[];

beforeAll(async () => {
  if (!/_test$/.test(new URL(DATABASE_URL).pathname)) throw new Error(`refusing to reset ${DATABASE_URL}`);
  await migrate({ reset: true, quiet: true });
  app = await buildApp();
});
afterAll(async () => {
  await app?.close();
  await closeDb();
});

describe('Event 001: Sales SI/26-27/0420, as in the TallyPrime run of 3-Dec-2026', () => {
  const L: Record<string, string> = {};
  let ganesh = '';
  let item = '';
  let invId = '';

  it('setup_01–03: company, F11 as Tally defaults it, GST registration 29AAECU0000U1Z1', async () => {
    await ok('POST', '/api/company', {
      name: 'UAT Valves Private Limited', mailingName: 'UAT Valves Private Limited', addressLines: ['Plot 18, Peenya Industrial Area', 'Bengaluru'],
      stateGstCode: '29', countryCode: 'IN', pin: '560058', telephone: '', mobile: '', fax: '', email: '', website: '',
      baseCurrencySymbol: '₹', baseCurrencyCode: 'INR', financialYearFrom: '2026-04-01', booksFrom: '2026-04-01',
    });
    const F11 = {
      maintain_accounts: true, bill_wise_entry: true, cost_centres: false, interest_calculation: false,
      maintain_inventory: true, integrate_accounts_inventory: true, price_levels: false, batches: false, batch_expiry: false,
      job_order_processing: false, cost_tracking: false, job_costing: false, discount_column: false, actual_billed_qty: false,
      gst: true, company_gst_rate: false, tds: false, tcs: false, vat: false, excise: false, service_tax: false,
      browser_access: true, tally_net: false, payroll: false, payroll_statutory: false, payment_request: false, multiple_addresses: false, mark_modified_vouchers: false,
    };
    await ok('POST', '/api/company/features', { features: F11 });
    await ok('POST', '/api/company/gst', {
      gstin: '29AAECU0000U1Z1', registrationType: 'regular', assesseeOfOtherTerritory: false, gstr1Periodicity: 'monthly', gstUsername: '',
      modeOfFiling: 'Not Applicable', einvoiceApplicable: false, ewayBillApplicable: true, ewayBillFrom: '2026-04-01', ewayBillIntrastate: true,
    });
  });

  it('setup_04–09: Sales – Domestic, Output CGST, Output SGST, Ganesh Engineering, NOS, Hydraulic Valve', async () => {
    L.sales = (await ok('POST', '/api/ledgers', { name: 'Sales – Domestic', groupCode: 'SALES', typeOfLedger: '', includeInAssessableValue: '', gstApplicable: true, hsnSacDetails: 'as_per_company_group', gstRateDetails: 'as_per_company_group', typeOfSupply: 'goods' })).code;
    await ok('POST', '/api/ledgers', { name: 'Output CGST', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'central', percentageOfCalculation: 0, roundingMethod: '' });
    await ok('POST', '/api/ledgers', { name: 'Output SGST', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'state', percentageOfCalculation: 0, roundingMethod: '' });
    const req = await ok('POST', '/api/customers', {
      name: 'Ganesh Engineering', alias: '', mailingName: 'Ganesh Engineering', billWise: true, creditDays: 30, checkCreditDays: false,
      addressLines: ['12, 3rd Main, Rajajinagar Industrial Estate', 'Bengaluru'], stateGstCode: '29', pin: '560044',
      pan: 'AAPFG7315M', registrationType: 'regular', gstin: '29AAPFG7315M1ZQ',
    });
    ganesh = (await ok('POST', `/api/customers/requests/${req.requestId}/approve`, {}, 'am')).debtorAccountId;
    await ok('POST', '/api/units', { type: 'simple', symbol: 'NOS', formalName: 'Numbers', uqc: 'NOS', decimalPlaces: 0 });
    item = (await ok('POST', '/api/items', {
      name: 'Hydraulic Valve', alias: '', stockGroup: 'Primary', unit: 'NOS', gstApplicable: true, hsnSacDetails: 'specify_here', hsnSac: '8481',
      gstRateDetails: 'specify_here', taxabilityType: 'taxable', gstRate: 18, typeOfSupply: 'goods',
    })).item_code;
  });

  it('engine v0.1: our ids are linked to the engine\'s and P&C\'s (Ganesh dcd8f864-…, UAT Valves 852e36a7-…)', async () => {
    const co = await ok('GET', '/api/company');
    await ok('PUT', '/api/engine-links', { kind: 'counterparty', localId: ganesh, engineId: 'dcd8f864-487a-52aa-81dd-35036b56a146' }, 'am');
    await ok('PUT', '/api/engine-links', { kind: 'own_party', localId: co.partyId, engineId: '852e36a7-7b30-5886-a207-813198a2f620' }, 'am');
    expect((await call('PUT', '/api/engine-links', { kind: 'customer', localId: ganesh, engineId: 'x' }, 'am')).body.code).toBe('KIND_NOT_VALID');
    expect((await call('PUT', '/api/engine-links', { kind: 'counterparty', localId: ganesh, engineId: 'x' }, 'ae')).status).toBe(403); // not the maker
    expect((await ok('GET', '/api/engine-links')).map((r: { kind: string }) => r.kind).sort()).toEqual(['counterparty', 'own_party']);
  });

  it('setup_10a: the Sales voucher type ships with Tally\'s numbering defaults', async () => {
    expect(await ok('GET', '/api/voucher-types/SALES/numbering')).toEqual({
      code: 'SALES', name: 'Sales', method: 'automatic', behaviour: 'retain_original', showUnusedNumbers: true, preventDuplicates: false, startingNumber: 1, width: 0, prefillWithZero: false,
      basePrefix: '', restart: [], prefix: [], suffix: [],
    });
  });

  it('setup_10b: Starting Number 420, Width 4, Prefill Yes, Restart 1-Apr-26 420 Yearly, Prefix 1-Apr-26 "SI/26-27/"', async () => {
    const n = {
      method: 'automatic', behaviour: 'retain_original', showUnusedNumbers: true, startingNumber: 420, width: 4, prefillWithZero: true,
      restart: [{ applicableFrom: '2026-04-01', startingNumber: 420, periodicity: 'yearly' }], prefix: [{ applicableFrom: '2026-04-01', particulars: 'SI/26-27/' }], suffix: [],
    };
    expect((await call('POST', '/api/voucher-types/SALES/numbering', { ...n, width: 12 })).body.code).toBe('WIDTH_NOT_VALID');
    expect((await call('POST', '/api/voucher-types/SALES/numbering', { ...n, prefix: [...n.prefix, ...n.prefix] })).body.code).toBe('DUPLICATE_APPLICABLE_FROM');
    expect(await ok('POST', '/api/voucher-types/SALES/numbering', n)).toMatchObject({ ...n, basePrefix: '' });
    expect((await rows('tally.voucher_numbering_row')).map((r) => [r.kind, r.applicable_from, r.starting_number, r.periodicity, r.particulars])).toEqual(
      expect.arrayContaining([['restart', '2026-04-01', 420, 'yearly', null], ['prefix', '2026-04-01', null, null, 'SI/26-27/']]),
    );
  });

  it('invoice_01–07: Sales in Item Invoice mode, no number typed → SI/26-27/0420; entry as Tally posted it', async () => {
    const v = await ok('POST', '/api/sales-vouchers', {
      date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 100, rate: 5000 }],
      details: { provideGstDetails: true, dispatch: {}, eway: {} },
    });
    invId = v.id;
    expect(v).toMatchObject({ invoiceNo: 'SI/26-27/0420', tallyNo: 420, date: '2026-12-02', dueDate: '2027-01-01', stage: 'submitted' });
    expect((await call('POST', `/api/sales-vouchers/${invId}/approve`, {}, 'ae')).status).toBe(403); // made_by ≠ approved_by
    const p = await ok('POST', `/api/sales-vouchers/${invId}/approve`, {}, 'am');
    expect(p.stage).toBe('posted');
    expect(p.lines.map((l: { side: string; ledger: string; amount: number }) => [l.side, l.ledger, Number(l.amount)])).toEqual([
      ['Dr', 'Ganesh Engineering', 590000], ['Cr', 'Sales – Domestic', 500000], ['Cr', 'Output CGST', 45000], ['Cr', 'Output SGST', 45000],
    ]);
  });

  it('invoice_03/04 + XML: Party Details, consignee, nature of transaction, e-Way block, godown and batch', async () => {
    const v = await ok('GET', `/api/sales-vouchers/${invId}`);
    expect(v.detail).toMatchObject({
      tally_voucher_type: 'Sales', tally_voucher_no: 420, tally_voucher_number: 'SI/26-27/0420', tally_no_period: '2026-04-01', voucher_mode: 'item_invoice',
      buyer_name: 'Ganesh Engineering', buyer_mailing_name: 'Ganesh Engineering', buyer_address_lines: ['12, 3rd Main, Rajajinagar Industrial Estate', 'Bengaluru'],
      buyer_state_gst_code: '29', buyer_country_code: 'IN', buyer_registration_type: 'regular', buyer_gstin: '29AAPFG7315M1ZQ', place_of_supply_gst_code: '29',
      buyer_pincode: '560044', buyer_pan: 'AAPFG7315M', // XML PARTYPINCODE, BUYERPINNUMBER
      consignee_name: 'Ganesh Engineering', consignee_gstin: '29AAPFG7315M1ZQ', consignee_pincode: '560044', consignee_state_gst_code: '29', consignee_country_code: 'IN', consignee_pan: 'AAPFG7315M',
      nature_of_transaction: 'Local Sales - Taxable', provide_gst_details: true, eway_bill_no: null, transport_mode: null, vehicle_type: null,
      eway_document_type: 'Tax Invoice', eway_sub_type: 'Supply',
    });
    const line = v.lines.find((l: { inventory_item_code: string | null }) => l.inventory_item_code);
    expect(line).toMatchObject({ quantity: 100, rate: 5000, unit_code: 'NOS', hsn_sac: '8481', godown_name: 'Main Location', batch_name: 'Primary Batch' });
  });

  it('after_04/05: bill SI/26-27/0420 due 1-Jan-27; Trial Balance 5,90,000 each side, as Tally', async () => {
    expect(await ok('GET', `/api/customers/${ganesh}/pending-bills`)).toEqual([{ billName: 'SI/26-27/0420', billDate: '2026-12-02', dueDate: '2027-01-01', pending: 590000, kind: 'bill' }]);
    expect((await ok('GET', '/api/reports/trial-balance')).totals).toEqual({ debit: 590000, credit: 590000, agree: true });
    // Ledger Vouchers shows Tally's voucher number as printed, as Tally's Day Book does (after_02)
    const lv = await ok('GET', `/api/reports/ledger-vouchers?debtorAccountId=${ganesh}`);
    expect(lv.lines.map((l: { type: string; no: string; debit: number }) => [l.type, l.no, l.debit])).toEqual([['Sales', 'SI/26-27/0420', 590000]]);
    const bal = await ok('GET', '/api/reports/ledger-balances');
    expect(Object.fromEntries(Object.entries(bal).filter(([, x]) => (x as { balance: number }).balance !== 0).map(([k, x]) => [k, (x as { balance: number }).balance]))).toEqual({
      'Ganesh Engineering': 590000, 'Output CGST': -45000, 'Output SGST': -45000, 'Sales – Domestic': -500000,
    });
  });

  it('invoice_09: the next Sales is SI/26-27/0421, as Tally offered; with Automatic the number cannot be typed (r09, r10)', async () => {
    const base = { date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 1, rate: 100 }] };
    expect(await ok('POST', '/api/sales-vouchers', base)).toMatchObject({ invoiceNo: 'SI/26-27/0421', tallyNo: 421 });
    expect((await call('POST', '/api/sales-vouchers', { ...base, invoiceNo: 'TI/26-27/0101' })).body.code).toBe('NUMBER_IS_AUTOMATIC');
    expect(await ok('POST', '/api/sales-vouchers', base)).toMatchObject({ invoiceNo: 'SI/26-27/0422', tallyNo: 422 });
    expect((await call('POST', '/api/sales-vouchers', { ...base, details: { eway: { billDate: '2-12-26' } } })).status).toBe(400);
  });

  it('engine v0.1: Approve queues the entry; it equals deliverables/aryan/event-001/event.json', async () => {
    const q = await ok('GET', `/api/sales-vouchers/${invId}/engine-entry`);
    expect(q.status).toBe('queued');
    expect(q.entry.source_key).toBe(invId); // the record's UUID, never the number
    expect(q.entry.book_id).toMatch(/^<not linked: /); // no engine book yet: shown, never guessed
    const { book_id: _b, source_key: _k, ...rest } = q.entry;
    expect(rest).toEqual({
      entry_date: '2026-12-02', source_app: 'tally_maker', source_doc_type: 'sales_invoice', source_doc_no: 'SI/26-27/0420', source_refs: [],
      event_type: 'invoice_approved', rule_version: 1, made_by: 'accounts.executive', approved_by: 'accounts.manager',
      facts: {
        invoice_no: 'SI/26-27/0420', own_gstin: '29AAECU0000U1Z1', invoice_date: '2026-12-02', due_date: '2027-01-01',
        counterparty_id: 'dcd8f864-487a-52aa-81dd-35036b56a146', place_of_supply: '29', tax_type: 'cgst_sgst',
        taxable_value: '500000.00', cgst: '45000.00', sgst: '45000.00', igst: '0.00', total: '590000.00',
      },
      lines: [
        {
          account: 'Trade Receivables', side: 'debit', amount: '590000.00', subledger_party_id: 'dcd8f864-487a-52aa-81dd-35036b56a146',
          counterparty_id: 'dcd8f864-487a-52aa-81dd-35036b56a146', bill: { reference: 'SI/26-27/0420', invoice_date: '2026-12-02', due_date: '2027-01-01' },
        },
        { account: 'Sales – Domestic', side: 'credit', amount: '500000.00', counterparty_id: 'dcd8f864-487a-52aa-81dd-35036b56a146' },
        { account: 'Output CGST', side: 'credit', amount: '45000.00' },
        { account: 'Output SGST', side: 'credit', amount: '45000.00' },
      ],
      app_extras: {
        sales: {
          items: [{
            item: 'Hydraulic Valve', hsn: '8481', quantity: '100', unit: 'NOS', rate: '5000.00', discount: '0.00', amount: '500000.00',
            gst_rate: { cgst: '9', sgst: '9', igst: '18' }, godown: 'Main Location', batch: 'Primary Batch',
          }],
          credit_period: '30 Days',
        },
        app: { voucher_type: 'Sales', sales_ledger_picked: 'Sales – Domestic', nature_of_transaction: 'Local Sales - Taxable', narration: '', revision_no: 0 },
      },
    });
  });

  it('Tally Optional (L) and Alter: number fixed with Automatic numbering; a posted voucher is altered, then cancelled (X)', async () => {
    const base = { date: '2026-12-03', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 2, rate: 5000 }] };
    const d = await ok('POST', '/api/sales-vouchers/optional', base);
    expect(d).toMatchObject({ stage: 'draft', invoiceNo: 'SI/26-27/0423', tallyNo: 423 });
    expect((await call('POST', `/api/sales-vouchers/${d.id}/approve`, {}, 'am')).body.code).toBe('NOT_WAITING'); // Optional: not in the books
    expect((await ok('GET', `/api/sales-vouchers/${d.id}/engine-entry`)).status).toMatch(/^not approved yet/);
    // r03: with Method Automatic, Tally's No. is not reachable on Alter
    expect((await call('PUT', `/api/sales-vouchers/${d.id}`, { ...base, invoiceNo: 'SI/26-27/0499' })).body.code).toBe('NUMBER_IS_AUTOMATIC');
    expect((await call('PUT', `/api/sales-vouchers/${d.id}`, base, 'am')).status).toBe(403);
    expect(await ok('PUT', `/api/sales-vouchers/${d.id}`, { ...base, items: [{ itemCode: item, qty: 3, rate: 5000 }] })).toMatchObject({ id: d.id, stage: 'draft', invoiceNo: 'SI/26-27/0423' });
    expect((await ok('POST', `/api/sales-vouchers/${d.id}/submit`)).stage).toBe('submitted');
    expect((await call('PUT', `/api/sales-vouchers/${d.id}`, base)).body.code).toBe('WAITING_FOR_APPROVAL');
    await ok('POST', `/api/sales-vouchers/${d.id}/reject`, { reason: 'quantity is 2' }, 'am');
    expect(await ok('PUT', `/api/sales-vouchers/${d.id}`, base)).toMatchObject({ id: d.id, stage: 'draft', decisionReason: null });
    await ok('POST', `/api/sales-vouchers/${d.id}/submit`);
    expect((await ok('POST', `/api/sales-vouchers/${d.id}/approve`, {}, 'am')).stage).toBe('posted');

    // r01, r02: Tally alters a posted voucher. Ours: the alteration waits for the checker, then replaces the posted one.
    const a0 = await ok('PUT', `/api/sales-vouchers/${d.id}`, { ...base, items: [{ itemCode: item, qty: 4, rate: 5000 }] });
    expect(a0).toMatchObject({ stage: 'submitted', amendsId: d.id, originalId: d.id, revisionNo: 1, invoiceNo: 'SI/26-27/0423' });
    expect((await call('PUT', `/api/sales-vouchers/${d.id}`, base)).body.code).toBe('ALTERATION_WAITING');
    await ok('POST', `/api/sales-vouchers/${a0.id}/reject`, { reason: 'not 4' }, 'am'); // a rejected alteration: the posted one stays
    const a = await ok('PUT', `/api/sales-vouchers/${d.id}`, { ...base, items: [{ itemCode: item, qty: 4, rate: 5000 }] });
    expect(a).toMatchObject({ stage: 'submitted', revisionNo: 2, ref: `${d.ref}/A2` });
    expect((await ok('POST', `/api/sales-vouchers/${a.id}/approve`, {}, 'am')).stage).toBe('posted');
    expect((await ok('GET', `/api/sales-vouchers/${d.id}`)).stage).toBe('amended');
    expect((await ok('GET', `/api/sales-vouchers/${a.id}`)).tallyNo).toBe(423); // the Tally number moved to the current version
    const e = await ok('GET', `/api/sales-vouchers/${a.id}/engine-entry`);
    expect(e.entry).toMatchObject({ source_key: d.id, source_doc_no: 'SI/26-27/0423', facts: { total: '23600.00' }, app_extras: { app: { revision_no: 2 } } });
    const dayBook = await ok('GET', '/api/reports/day-book?from=2026-12-03&to=2026-12-03');
    expect(dayBook.map((x: { voucherNo: string; lines: { debit: number }[] }) => [x.voucherNo, x.lines[0].debit])).toEqual([['SI/26-27/0423', 23600]]); // once, as altered
    expect((await ok('GET', `/api/customers/${ganesh}/pending-bills`)).map((b: { billName: string; pending: number }) => [b.billName, b.pending])).toEqual([['SI/26-27/0420', 590000], ['SI/26-27/0423', 23600]]);

    // r14–r19: a receipt against the bill does not stop the cancel; it stays against the bill name, as a credit
    const rc = await ok('POST', '/api/vouchers', { type: 'receipt', date: '2026-12-04', lines: [{ side: 'Dr', ledgerCode: '108010', amount: 10000 }, { side: 'Cr', debtorAccountId: ganesh, amount: 10000, bills: [{ type: 'agst_ref', name: 'SI/26-27/0423', amount: 10000 }] }] });
    await ok('POST', `/api/vouchers/${rc.id}/approve`, {}, 'am');
    // r01: X Cancel Vch. The entry is reversed; the number stays used.
    expect((await call('POST', `/api/sales-vouchers/${a.id}/cancel`, { reason: 'order withdrawn' }, 'ae')).status).toBe(403);
    expect((await call('POST', `/api/sales-vouchers/${a.id}/cancel`, { reason: ' ' }, 'am')).body.code).toBe('NO_REASON_GIVEN');
    expect((await ok('POST', `/api/sales-vouchers/${a.id}/cancel`, { reason: 'order withdrawn' }, 'am')).stage).toBe('cancelled');
    expect((await call('PUT', `/api/sales-vouchers/${a.id}`, base)).body.code).toBe('NOT_CURRENT');
    expect((await ok('GET', `/api/customers/${ganesh}/pending-bills`)).map((b: { billName: string; pending: number }) => [b.billName, b.pending])).toEqual([['SI/26-27/0420', 590000], ['SI/26-27/0423', -10000]]);
    // r18: Tally keeps it in the Day Book as "(cancelled)", with no amount
    expect((await ok('GET', '/api/reports/day-book?from=2026-12-03&to=2026-12-03')).map((x: { voucherNo: string; cancelled?: boolean; lines: unknown[] }) => [x.voucherNo, x.cancelled, x.lines.length])).toEqual([['SI/26-27/0423', true, 0]]);
    expect((await ok('GET', '/api/reports/trial-balance')).totals).toEqual({ debit: 590000, credit: 590000, agree: true });
    expect((await ok('GET', `/api/sales-vouchers/${a.id}/engine-entry`)).cancel).toMatchObject({ reverse: { source_key: d.id }, body: { reason: 'order withdrawn' } });
    expect((await rows('fin.sales_invoice_history')).filter((h) => h.sales_invoice_id === d.id).map((h) => h.operation)).toEqual(
      ['save_draft', 'alter', 'submit', 'decide', 'alter', 'submit', 'decide', 'amended'],
    );
  });

  it('Tally numbering r06, r07: Manual Override lets the number change; repeats allowed unless Prevent duplicates', async () => {
    const n = {
      method: 'automatic_manual_override', behaviour: 'retain_original', showUnusedNumbers: true, preventDuplicates: false, startingNumber: 420, width: 4, prefillWithZero: true,
      restart: [{ applicableFrom: '2026-04-01', startingNumber: 420, periodicity: 'yearly' }], prefix: [{ applicableFrom: '2026-04-01', particulars: 'SI/26-27/' }], suffix: [],
    };
    await ok('POST', '/api/voucher-types/SALES/numbering', n);
    const base = { date: '2026-12-04', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 1, rate: 100 }] };
    const req = await ok('POST', '/api/customers', {
      name: 'Lakeside Pumps', alias: '', mailingName: 'Lakeside Pumps', billWise: true, creditDays: 0, checkCreditDays: false,
      addressLines: ['Whitefield', 'Bengaluru'], stateGstCode: '29', pin: '560066', pan: '', registrationType: 'unregistered', gstin: '',
    });
    const lakeside = (await ok('POST', `/api/customers/requests/${req.requestId}/approve`, {}, 'am')).debtorAccountId;
    const v = await ok('POST', '/api/sales-vouchers/optional', { ...base, debtorAccountId: lakeside });
    const other = { ...base, debtorAccountId: lakeside };
    expect((await ok('PUT', `/api/sales-vouchers/${v.id}`, { ...base, invoiceNo: 'SI/26-27/0420' })).warnings).toEqual(["'SI/26-27/0420' has been used earlier!"]); // r11: Tally warns and goes on
    expect(await ok('PUT', `/api/sales-vouchers/${v.id}`, { ...other, invoiceNo: 'SI/26-27/0420' })).toMatchObject({ invoiceNo: 'SI/26-27/0420' }); // Tally default: No
    expect((await ok('POST', '/api/voucher-types/SALES/numbering', { ...n, preventDuplicates: true })).preventDuplicates).toBe(true);
    expect((await call('PUT', `/api/sales-vouchers/${v.id}`, { ...other, invoiceNo: 'SI/26-27/0420' })).body.code).toBe('DUPLICATE_INVOICE');
    expect(await ok('PUT', `/api/sales-vouchers/${v.id}`, { ...other, invoiceNo: 'SI/26-27/0500' })).toMatchObject({ invoiceNo: 'SI/26-27/0500' });
    expect((await ok('POST', '/api/voucher-types/SALES/numbering', { ...n, method: 'automatic', preventDuplicates: true })).preventDuplicates).toBe(false); // not on Tally's screen for Automatic
  });

  it('Restart Numbering periods follow Tally: counted from Applicable From', () => {
    expect(numberingPeriodStart('2026-04-01', 'yearly', '2026-12-02')).toBe('2026-04-01');
    expect(numberingPeriodStart('2026-04-01', 'yearly', '2027-03-31')).toBe('2026-04-01');
    expect(numberingPeriodStart('2026-04-01', 'yearly', '2027-04-01')).toBe('2027-04-01');
    expect(numberingPeriodStart('2026-04-01', 'monthly', '2026-12-02')).toBe('2026-12-01');
    expect(numberingPeriodStart('2026-04-01', 'weekly', '2026-04-15')).toBe('2026-04-15');
    expect(numberingPeriodStart('2026-04-01', 'daily', '2026-12-02')).toBe('2026-12-02');
    expect(numberingPeriodStart('2026-04-01', 'never', '2030-01-01')).toBe('2026-04-01');
  });
});
