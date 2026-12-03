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
const call = async (method: 'GET' | 'POST', url: string, body?: unknown, user = 'ae') => {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': user } });
  return { status: r.statusCode, body: r.json() };
};
const ok = async (method: 'GET' | 'POST', url: string, body?: unknown, user = 'ae') => {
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

  it('setup_10a: the Sales voucher type ships with Tally\'s numbering defaults', async () => {
    expect(await ok('GET', '/api/voucher-types/SALES/numbering')).toEqual({
      code: 'SALES', name: 'Sales', method: 'automatic', behaviour: 'retain_original', showUnusedNumbers: true, startingNumber: 1, width: 0, prefillWithZero: false,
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

  it('invoice_09: the next Sales is SI/26-27/0421, as Tally offered; a typed GST invoice number is kept as typed', async () => {
    const base = { date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 1, rate: 100 }] };
    expect(await ok('POST', '/api/sales-vouchers', base)).toMatchObject({ invoiceNo: 'SI/26-27/0421', tallyNo: 421 });
    expect(await ok('POST', '/api/sales-vouchers', { ...base, invoiceNo: 'TI/26-27/0101' })).toMatchObject({ invoiceNo: 'TI/26-27/0101', tallyNo: 422 });
    expect((await call('POST', '/api/sales-vouchers', { ...base, details: { eway: { billDate: '2-12-26' } } })).status).toBe(400);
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
