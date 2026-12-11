// Labels (qa T20, 11-Dec-2026): Aryan's "Event 002" is an EV-001 variant (goods + an installation service line) and his
// "Event 003" is a sales-return credit note (library AE-EV-008 family); library AE-EV-002 is an inter-state IGST sale and
// AE-EV-003 an AMC service sale. The file name is kept (no rename without a yes); the test names say what they test.
// Aryan's runs (4-Dec-2026), replayed from the real TallyPrime runs of 4-Dec-2026 in UAT Valves Private
// Limited (EDU, so dated 2-Dec-26): 03_tally/event002 (goods + service on one invoice) and 03_tally/event003 (sales return
// credit note against SI/26-27/0420). The set-up and SI/26-27/0420 are Event 001's, as in Tally.
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { DATABASE_URL } from '../src/config';
import { migrate } from '../src/db/migrate';
import { closeDb } from '../src/db/pool';

let app: FastifyInstance;
const call = async (method: 'GET' | 'POST' | 'PUT' | 'PUT', url: string, body?: unknown, user = 'ae') => {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': user } });
  return { status: r.statusCode, body: r.json() };
};
const ok = async (method: 'GET' | 'POST' | 'PUT' | 'PUT', url: string, body?: unknown, user = 'ae') => {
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


describe('Aryan runs of 4-Dec-2026 (his "002" / "003"; not library AE-EV-002 / 003): goods + installation invoice, and a sales-return credit note', () => {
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
    // invoice_01: Tally shows the No. before saving; peeking twice uses no number
    expect(await ok('GET', '/api/sales-vouchers/next-number?date=2026-12-02')).toEqual({ text: 'SI/26-27/0420' });
    expect(await ok('GET', '/api/sales-vouchers/next-number?date=2026-12-02')).toEqual({ text: 'SI/26-27/0420' });
    // no earlier sale: Tally offers no rate (the item has no Standard Selling Price)
    expect(await ok('GET', `/api/sales-vouchers/last-rate?item=${item}&debtorAccountId=${ganesh}&date=2026-12-02`)).toEqual({ rate: null, from: null });
    // the live JSON on the screen: the entry Accept would send, without saving anything or using the number
    const live = await ok('POST', '/api/sales-vouchers/engine-entry-preview', {
      date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 100, rate: 5000 }],
      details: { provideGstDetails: true, dispatch: {}, eway: {} },
    });
    expect(live).toMatchObject({ event_type: 'invoice_approved', source_doc_no: 'SI/26-27/0420', facts: { taxable_value: '500000.00', cgst: '45000.00', sgst: '45000.00', total: '590000.00' } });
    expect(live.lines).toHaveLength(4);
    expect(await ok('GET', '/api/sales-vouchers/next-number?date=2026-12-02')).toEqual({ text: 'SI/26-27/0420' }); // still free
    const v = await ok('POST', '/api/sales-vouchers', {
      date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 100, rate: 5000 }],
      details: { provideGstDetails: true, dispatch: {}, eway: {} },
    });
    invId = v.id;
    // waiting for approval: not a sale yet, so no rate is offered
    expect((await ok('GET', `/api/sales-vouchers/last-rate?item=${item}&debtorAccountId=${ganesh}&date=2026-12-02`)).rate).toBeNull();
    expect(v).toMatchObject({ invoiceNo: 'SI/26-27/0420', tallyNo: 420, date: '2026-12-02', dueDate: '2027-01-01', stage: 'submitted' });
    expect((await call('POST', `/api/sales-vouchers/${invId}/approve`, {}, 'ae')).status).toBe(403); // made_by ≠ approved_by
    const p = await ok('POST', `/api/sales-vouchers/${invId}/approve`, {}, 'am');
    expect(p.stage).toBe('posted');
    expect(p.lines.map((l: { side: string; ledger: string; amount: number }) => [l.side, l.ledger, Number(l.amount)])).toEqual([
      ['Dr', 'Ganesh Engineering', 590000], ['Cr', 'Sales – Domestic', 500000], ['Cr', 'Output CGST', 45000], ['Cr', 'Output SGST', 45000],
    ]);
    // 7-Dec, SI/26-27/0422 in TallyPrime: picking the item again offers the earlier rate, 5,000.00
    expect(await ok('GET', `/api/sales-vouchers/last-rate?item=${item}&debtorAccountId=${ganesh}&date=2026-12-02`)).toEqual({ rate: 5000, from: 'party' });
    expect(await ok('GET', `/api/sales-vouchers/last-rate?item=${item}&date=2026-12-02`)).toEqual({ rate: 5000, from: 'item' }); // another party
    expect((await ok('GET', `/api/sales-vouchers/last-rate?item=${item}&debtorAccountId=${ganesh}&date=2026-12-01`)).rate).toBeNull(); // before the sale
  });


  it('EV-001 variant, goods + installation line (was "event002") setup_01: Service Income – Installation, under Sales Accounts, SAC 9987, GST 18%, Services', async () => {
    L.inst = (await ok('POST', '/api/ledgers', {
      name: 'Service Income – Installation', groupCode: 'SALES', typeOfLedger: '', includeInAssessableValue: '', gstApplicable: true,
      hsnSacDetails: 'specify_here', hsnSac: '9987', hsnDescription: 'Installation', gstRateDetails: 'specify_here', taxabilityType: 'taxable', gstRate: 18, typeOfSupply: 'services',
    })).code;
  });

  it('EV-001 variant, goods + installation line (was "event002") invoice_07 / after_01: SI/26-27/0421, valves + installation → Day Book lines as Tally posted them', async () => {
    const v = await ok('POST', '/api/sales-vouchers', {
      date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 100, rate: 5000 }],
      ledgers: [{ ledgerCode: L.inst, amount: 20000 }], details: { provideGstDetails: true },
    });
    expect(v.invoiceNo).toBe('SI/26-27/0421');
    await ok('POST', `/api/sales-vouchers/${v.id}/approve`, {}, 'am');
    const day = (await ok('GET', '/api/reports/day-book?from=2026-12-02&to=2026-12-02')).find((e: { voucherNo: string }) => e.voucherNo === 'SI/26-27/0421');
    expect(day.lines.map((l: { ledger: string; debit: number; credit: number }) => [l.ledger, l.debit || -l.credit])).toEqual([
      ['Ganesh Engineering', 613600], ['Sales – Domestic', -500000], ['Service Income – Installation', -20000], ['Output CGST', -46800], ['Output SGST', -46800],
    ]);
    const e = (await ok('GET', `/api/sales-vouchers/${v.id}/engine-entry`)).entry;
    if (process.env.DUMP) (await import('node:fs')).writeFileSync('/tmp/ev2_entry.json', JSON.stringify(e, null, 2));
    expect(e.facts).toMatchObject({ taxable_value: '520000.00', cgst: '46800.00', sgst: '46800.00', total: '613600.00' });
    expect(e.lines.map((l: { account: string; amount: string }) => [l.account, l.amount])).toEqual([
      ['Trade Receivables', '613600.00'], ['Sales – Domestic', '500000.00'], ['Service Income – Installation', '20000.00'], ['Output CGST', '46800.00'], ['Output SGST', '46800.00'],
    ]);    // Alter (web) brings the ledger line back: it is the one Cr line with no item and a GST rate; tax lines have none
    const got = await ok('GET', `/api/sales-vouchers/${v.id}`);
    expect(got.lines.filter((l: { side: string; inventory_item_code: string | null; gst_rate: unknown }) => l.side === 'Cr' && !l.inventory_item_code && l.gst_rate != null)
      .map((l: { ledger: string; amount: string }) => [l.ledger, Number(l.amount)])).toEqual([['Service Income – Installation', 20000]]);
  });

  it('EV-001 variant, goods + installation line (was "event002") check_01/03: two GST rates on one invoice, one CGST line in total; two items on one ledger → one Sales line', async () => {
    const t12 = (await ok('POST', '/api/ledgers', {
      name: 'TestRate12', groupCode: 'SALES', typeOfLedger: '', includeInAssessableValue: '', gstApplicable: true, hsnSacDetails: 'specify_here', hsnSac: '9987',
      hsnDescription: 'Test', gstRateDetails: 'specify_here', taxabilityType: 'taxable', gstRate: 12, typeOfSupply: 'services',
    })).code;
    const p = await ok('POST', '/api/sales-vouchers/preview', {
      date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 100, rate: 5000 }, { itemCode: item, qty: 1, rate: 5000 }],
      ledgers: [{ ledgerCode: t12, amount: 20000 }],
    });
    expect(p.calc).toMatchObject({ taxable: 525000, cgst: 46650, sgst: 46650, total: 618300 }); // as Tally showed: 6,18,300, CGST 46,650
    const v = await ok('POST', '/api/sales-vouchers/optional', {
      date: '2026-12-02', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 100, rate: 5000 }, { itemCode: item, qty: 1, rate: 5000 }],
      ledgers: [{ ledgerCode: t12, amount: 20000 }],
    });
    await ok('POST', `/api/sales-vouchers/${v.id}/submit`);
    await ok('POST', `/api/sales-vouchers/${v.id}/approve`, {}, 'am');
    const day = (await ok('GET', '/api/reports/day-book?from=2026-12-02&to=2026-12-02')).find((e: { voucherNo: string }) => e.voucherNo === v.invoiceNo);
    expect(day.lines.map((l: { ledger: string; debit: number; credit: number }) => [l.ledger, l.debit || -l.credit])).toEqual([
      ['Ganesh Engineering', 618300], ['Sales – Domestic', -505000], ['TestRate12', -20000], ['Output CGST', -46650], ['Output SGST', -46650],
    ]);
    // Tally: the check voucher was then deleted; ours cancels it (no deletion in the books)
    await ok('POST', `/api/sales-vouchers/${v.id}/cancel`, { reason: 'check voucher' }, 'am');
  });

  it('credit note, sales return against SI/26-27/0420 (was "event003") cn_01–11: Credit Note 1, 5 valves returned against SI/26-27/0420 dated 2-Dec-26, 01-Sales Return, Sales – Domestic', async () => {
    const inv420 = (await ok('GET', '/api/sales-vouchers?stage=posted')).find((x: { invoice_no: string }) => x.invoice_no === 'SI/26-27/0420').id;
    const cn = await ok('POST', '/api/vouchers', {
      type: 'credit_note', date: '2026-12-02', debtorAccountId: ganesh, againstSalesInvoiceId: inv420, returnsLedgerCode: L.sales,
      items: [{ itemCode: item, qty: 5, rate: 5000 }], details: { provideGstDetails: true, buyerDebitNoteNo: '', dispatch: {} },
    });
    expect(cn).toMatchObject({ no: '1', againstInvoiceNo: 'SI/26-27/0420', againstInvoiceDate: '2026-12-02', noteReason: 'sales_return' });
    await ok('POST', `/api/vouchers/${cn.id}/approve`, {}, 'am');
    const dd = await ok('GET', '/api/reports/day-book?from=2026-12-02&to=2026-12-02');
    const day = dd.find((e: { voucherType: string; voucherNo: string }) => e.voucherType === 'credit_note' && e.voucherNo === '1');
    expect(day.lines.map((l: { ledger: string; debit: number; credit: number }) => [l.ledger, l.debit || -l.credit]).sort()).toEqual([
      ['Ganesh Engineering', -29500], ['Output CGST', 2250], ['Output SGST', 2250], ['Sales – Domestic', 25000],
    ].sort());
    // after_02: the 5 valves come back on the same voucher, shown as a negative outward
    const st = await ok('GET', `/api/reports/stock-item-vouchers?item=${item}&from=2026-04-01&to=2026-12-02`);
    expect(st.lines.map((l: { voucherType: string; voucherNo: string; outwardsQty: number; outwardsValue: number }) => [l.voucherType, l.voucherNo, l.outwardsQty, l.outwardsValue])).toEqual([
      ['Credit Note', '1', -5, -25000], ['Sales', 'SI/26-27/0420', 100, 500000], ['Sales', 'SI/26-27/0421', 100, 500000],
    ]);
    // after_03: SI/26-27/0420 pending 5,60,500; SI/26-27/0421 6,13,600
    expect((await ok('GET', `/api/customers/${ganesh}/pending-bills`)).map((b: { billName: string; pending: number }) => [b.billName, b.pending])).toEqual([
      ['SI/26-27/0420', 560500], ['SI/26-27/0421', 613600],
    ]);
  });

  it('credit note, sales return against SI/26-27/0420 (was "event003") after_04: Trial Balance as Tally, 11,74,100 each side', async () => {
    const tb = await ok('GET', '/api/reports/trial-balance');
    expect(tb.totals).toEqual({ debit: 1174100, credit: 1174100, agree: true });
  });
});
