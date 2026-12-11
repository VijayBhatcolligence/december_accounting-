// S2, end to end through the API: Swasthik's Sales UAT main scenario (Ganesh Engineering), exactly as recorded in
// TallyPrime on 1-Dec-2026 (05_verification/runs/2026-12-01_S2_tally_run.md). Every posting, Ganesh's ledger (nil,
// 6,01,210 each side) and the Trial Balance (5,96,710) must equal the Tally run.
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { DATABASE_URL } from '../src/config';
import { migrate } from '../src/db/migrate';
import { closeDb } from '../src/db/pool';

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
const approve = (url: string) => ok('POST', url, {}, 'am');
const entry = (v: { lines: { side: string; ledger: string; amount: number }[] }) => v.lines.filter((l) => l.side).map((l) => [l.side, l.ledger, Number(l.amount)]);

beforeAll(async () => {
  if (!/_test$/.test(new URL(DATABASE_URL).pathname)) throw new Error(`refusing to reset ${DATABASE_URL}`);
  await migrate({ reset: true, quiet: true });
  app = await buildApp();
});
afterAll(async () => {
  await app?.close();
  await closeDb();
});

describe('S2: Ganesh Engineering, new customer to fully paid (same as the Tally run)', () => {
  const L: Record<string, string> = {};
  let ganesh = '';
  let item = '';
  let soId = '';
  let dnId = '';
  let invId = '';

  // The F11 screen exactly as in the video (frame t_0083).
  const F11 = {
    maintain_accounts: true, bill_wise_entry: true, cost_centres: false, interest_calculation: false,
    maintain_inventory: true, integrate_accounts_inventory: true, price_levels: false, batches: false, batch_expiry: false,
    job_order_processing: false, cost_tracking: false, job_costing: false, discount_column: false, actual_billed_qty: false,
    gst: true, company_gst_rate: false, tds: false, tcs: false, vat: false, excise: false, service_tax: false,
    browser_access: true, tally_net: false, payroll: false, payroll_statutory: false, payment_request: false, multiple_addresses: false, mark_modified_vouchers: false,
  };
  const rows = async (table: string) => (await ok('GET', `/api/inspect/${table}`)).rows as Record<string, unknown>[];

  it('step 0 · M1 Company Creation (t_0057), M2 F11 (t_0083), M3 GST Details (t_0124)', async () => {
    await ok('POST', '/api/company', {
      name: 'Sahyadri Hydraulics Pvt Ltd', mailingName: 'Sahyadri Hydraulics Pvt Ltd', addressLines: ['Plot 18, Peenya Industrial Area', 'Bengaluru'],
      stateGstCode: '29', countryCode: 'IN', pin: '560058', telephone: '', mobile: '', fax: '', email: '', website: '',
      baseCurrencySymbol: '₹', baseCurrencyCode: 'INR', financialYearFrom: '2026-04-01', booksFrom: '2026-04-01',
    });
    expect((await call('POST', '/api/company/gst', { gstin: '29AABCS4821K1Z5', registrationType: 'regular', gstr1Periodicity: 'monthly', einvoiceApplicable: false, ewayBillApplicable: false })).body.code).toBe('GST_NOT_ENABLED');
    expect((await call('POST', '/api/company/features', { features: { ...F11, cost_centres: true } })).body.code).toBe('NOT_SUPPORTED_YET');
    await ok('POST', '/api/company/features', { features: F11 });
    const gst = { registrationType: 'regular', assesseeOfOtherTerritory: false, gstr1Periodicity: 'monthly', gstUsername: '', modeOfFiling: 'Not Applicable', einvoiceApplicable: false, ewayBillApplicable: true, ewayBillFrom: '2026-04-01', ewayBillIntrastate: true };
    expect((await call('POST', '/api/company/gst', { ...gst, gstin: '29AABCS4821K1Z6' })).body.code).toBe('GSTIN_CHECK_DIGIT');
    await ok('POST', '/api/company/gst', { ...gst, gstin: '29AABCS4821K1Z5' });

    // Where each field landed. P&C: the company is a party, like any customer.
    const party = (await rows('pc.party')).find((r) => r.legal_name === 'Sahyadri Hydraulics Pvt Ltd')!;
    expect(party).toMatchObject({ party_kind: 'organization', legal_form_code: null });
    expect((await rows('pc.business_location')).find((r) => r.party_id === party.party_id)).toMatchObject({
      display_name: 'Head office', address_lines: ['Plot 18, Peenya Industrial Area', 'Bengaluru'], administrative_area_code: 'IN-KA', postal_code: '560058', country_code: 'IN',
    });
    // The inspector masks PAN (Q-26 / S-08, 11-Dec-2026): AABCS4821K is shown as AABCS****K; the GSTIN still carries it whole.
    const ids = (await rows('pc.party_identifier')).filter((r) => r.party_id === party.party_id).map((r) => [r.scheme_code, r.jurisdiction_scope_code, r.value, r.standing_code, r.since]);
    expect(ids).toEqual(expect.arrayContaining([['IN_PAN', 'IN', 'AABCS****K', null, null], ['IN_GST', 'IN-KA', '29AABCS4821K1Z5', 'active', null]]));
    expect(ids).toHaveLength(2);
    expect((await rows('pc.contact_point')).length).toBe(0); // phone, email, website empty in the video: nothing stored
    expect((await rows('pc.contact')).filter((r) => r.contact_kind === 'person').every((r) => r.accountable_party_id === null)).toBe(true);
    expect((await rows('pc.operated_party'))[0]).toMatchObject({ party_id: party.party_id, since: null });
    // Ours and core.
    // The book is the company in our accounting (0007: tally.company was a copy of it).
    expect((await rows('fin.book'))[0]).toMatchObject({ is_primary: true, mailing_name: 'Sahyadri Hydraulics Pvt Ltd', books_from: '2026-04-01', base_currency_symbol: '₹', base_currency_code: 'INR' });
    expect((await rows('fin.fiscal_year')).map((r) => r.label)).toEqual(['FY 2026-27', 'FY 2027-28']);
    // F11: one dated core book setting per switch, from the books beginning (0007: tally.company_feature was a copy).
    const f11 = new Set((await rows('tally.f11_screen')).map((r) => r.setting_code));
    const set = (await rows('fin.book_setting')).filter((r) => f11.has(r.setting_code));
    expect(Object.fromEntries(set.map((r) => [r.setting_code, r.setting_value === 'yes']))).toEqual(F11);
    expect(set.every((r) => r.effective_from === '2026-04-01' && r.effective_until === null && r.reason === 'Tally F11 Company Features')).toBe(true);
    expect((await rows('fin.book_setting')).find((r) => r.setting_code === 'inventory_mode')).toMatchObject({ setting_value: 'periodic' });
    expect((await rows('tally.gst_registration_detail'))[0]).toMatchObject({
      registration_type: 'regular', assessee_of_other_territory: false, gstr1_periodicity: 'monthly', gst_username: null, mode_of_filing: 'Not Applicable',
      einvoice_applicable: false, eway_bill_applicable: true, eway_bill_from: '2026-04-01', eway_bill_intrastate: true,
    });
    expect((await rows('fin.branch'))[0]).toMatchObject({ branch_code: 'KA-01', since: '2026-04-01' });
  });

  it('step 0 · M4–M10 the seven ledgers, field by field (t_0205 … t_0336)', async () => {
    const led = async (k: string, b: object) => (L[k] = (await ok('POST', '/api/ledgers', b)).code);
    const salesLike = { groupCode: 'SALES', typeOfLedger: '', includeInAssessableValue: '', gstApplicable: true, hsnSacDetails: 'as_per_company_group', gstRateDetails: 'as_per_company_group', typeOfSupply: 'goods' };
    await led('sales', { name: 'Sales – Domestic', ...salesLike });
    await led('cgst', { name: 'Output CGST', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'central', percentageOfCalculation: 0, roundingMethod: '' });
    await led('sgst', { name: 'Output SGST', groupCode: 'DUTIES_TAXES', typeOfDuty: 'gst', taxType: 'state', percentageOfCalculation: 0, roundingMethod: '' });
    await led('bank', { name: 'HDFC Bank', groupCode: 'BANK', mailingName: 'HDFC Bank', mailingStateGstCode: '29', mailingCountryCode: 'IN', bank: { accountHolderName: 'Sahyadri Hydraulics Pvt Ltd', accountNo: '', ifsc: '', swiftCode: '', bankName: '', branch: '' } });
    await led('adv', { name: 'Advance From Customers – Ganesh', groupCode: 'CURRENT_LIAB', includeInAssessableValue: '', mailingName: 'Advance From Customers – Ganesh', mailingStateGstCode: '29', mailingCountryCode: 'IN', registrationType: 'regular' });
    await led('ret', { name: 'Sales Returns', ...salesLike });
    await led('disc', { name: 'Discount Allowed', groupCode: 'INDIRECT_EXP', typeOfLedger: '', includeInAssessableValue: '', gstApplicable: false });
    expect((await call('POST', '/api/ledgers', { name: 'X', groupCode: 'BANK', openingBalance: 5 })).body.code).toBe('NOT_SUPPORTED_YET');

    const prof = Object.fromEntries((await rows('tally.ledger_profile')).map((r) => [r.ledger_account_code, r]));
    expect(prof[L.sales]).toMatchObject({ tally_group_code: 'SALES', gst_applicable: true, hsn_sac_details: 'as_per_company_group', hsn_sac: null, gst_rate_details: 'as_per_company_group', gst_rate: null, type_of_supply: 'goods', type_of_ledger: null });
    expect(prof[L.cgst]).toMatchObject({ tally_group_code: 'DUTIES_TAXES', type_of_duty: 'gst', tax_type: 'central', percentage_of_calculation: 0, gst_applicable: false });
    expect(prof[L.bank]).toMatchObject({ tally_group_code: 'BANK', mailing_name: 'HDFC Bank', mailing_state_gst_code: '29', mailing_country_code: 'IN' });
    expect(prof[L.adv]).toMatchObject({ tally_group_code: 'CURRENT_LIAB', mailing_name: 'Advance From Customers – Ganesh', registration_type: 'regular' });
    expect(prof[L.disc]).toMatchObject({ tally_group_code: 'INDIRECT_EXP', gst_applicable: false, hsn_sac_details: null, type_of_supply: null });
    const acc = Object.fromEntries((await rows('fin.ledger_account')).map((r) => [r.account_code, r]));
    expect([acc[L.cgst].account_type, acc[L.sgst].account_type]).toEqual(['output_cgst', 'output_sgst']);
    expect((await rows('fin.party_bank_account')).length).toBe(0); // no A/c No typed in the video
  });

  it('step 0 · M11 Ganesh Engineering (t_0376): party in P&C, account in core, Tally options ours', async () => {
    const body = {
      name: 'Ganesh Engineering', alias: '', mailingName: 'Ganesh Engineering', billWise: true, creditDays: 30, checkCreditDays: false,
      addressLines: ['12, 3rd Main, Rajajinagar Industrial Estate', 'Bengaluru'], stateGstCode: '29', pin: '560044',
      pan: 'AAPFG7315M', registrationType: 'regular', gstin: '29AAPFG7315M1ZQ',
    };
    expect((await call('POST', '/api/customers', { ...body, pan: 'AAPFG7315N' })).body.code).toBe('GSTIN_PAN_MISMATCH');
    const req = await ok('POST', '/api/customers', body);
    ganesh = (await approve(`/api/customers/requests/${req.requestId}/approve`)).debtorAccountId;

    const party = (await rows('pc.party')).find((r) => r.legal_name === 'Ganesh Engineering')!;
    expect(party).toMatchObject({ party_kind: 'organization', legal_form_code: null });
    expect((await rows('pc.business_location')).find((r) => r.party_id === party.party_id)).toMatchObject({
      address_lines: ['12, 3rd Main, Rajajinagar Industrial Estate', 'Bengaluru'], locality: null, administrative_area_code: 'IN-KA', postal_code: '560044', country_code: 'IN',
    });
    const ids = (await rows('pc.party_identifier')).filter((r) => r.party_id === party.party_id).map((r) => [r.scheme_code, r.jurisdiction_scope_code, r.value, r.standing_code]);
    expect(ids).toEqual(expect.arrayContaining([['IN_PAN', 'IN', 'AAPFG****M', null], ['IN_GST', 'IN-KA', '29AAPFG7315M1ZQ', null]]));
    const standing = (await rows('pc.party_standing')).find((r) => r.party_id === party.party_id)!;
    expect(standing).toMatchObject({ standing_type_code: 'customer' });
    expect((await rows('fin.debtor_account')).find((r) => r.debtor_account_id === ganesh)).toMatchObject({
      account_name: 'Ganesh Engineering', party_id: party.party_id, party_standing_id: standing.party_standing_id, bill_wise_tracking: true, credit_days: 30, check_credit_days: false,
    });
    expect((await rows('fin.debtor_tax_registration'))[0]).toMatchObject({ registration_type: 'regular', debtor_account_id: ganesh });
    expect((await rows('tally.customer_profile')).length).toBe(0); // alias blank in the video: not known, no row
  });

  it('step 0 · M12 unit, M13 stock item (t_0400, t_0438)', async () => {
    await ok('POST', '/api/units', { type: 'simple', symbol: 'NOS', formalName: 'Numbers', uqc: 'NOS', decimalPlaces: 0 });
    item = (await ok('POST', '/api/items', {
      name: 'Hydraulic Valve', alias: '', stockGroup: 'Primary', unit: 'NOS', gstApplicable: true, hsnSacDetails: 'specify_here', hsnSac: '8481', hsnDescription: 'Valves',
      gstRateDetails: 'specify_here', taxabilityType: 'taxable', gstRate: 18, typeOfSupply: 'goods',
    })).item_code;
    expect((await rows('tally.unit'))[0]).toMatchObject({ unit_type: 'simple', unit_code: 'NOS', display_name: 'Numbers', uqc: 'NOS', decimal_places: 0 });
    expect((await rows('tally.stock_item'))[0]).toMatchObject({
      display_name: 'Hydraulic Valve', stock_group: 'Primary', unit_code: 'NOS', gst_applicable: true, hsn_sac_details: 'specify_here', hsn_sac: '8481',
      hsn_description: 'Valves', gst_rate_details: 'specify_here', taxability_type: 'taxable', gst_rate: 18, type_of_supply: 'goods', rate_of_duty: null,
    });
  });

  it('steps 1–2: Sales Order No. 1, Order no. SO 0391 (frames 480–551): Order and Party Details; no posting', async () => {
    // Frame 472: Sales Order ships inactive; Tally asks "Activate now?" and the video answers Yes.
    expect((await call('POST', '/api/vouchers', { type: 'sales_order', date: '2026-11-01', debtorAccountId: ganesh, items: [] })).body.code).toBe('VOUCHER_TYPE_INACTIVE');
    await ok('POST', '/api/voucher-types/sales_order/activate');
    expect((await call('POST', '/api/vouchers', { type: 'sales_order', date: '2026-11-01', debtorAccountId: ganesh, items: [{ itemCode: item, qty: 1, rate: 1 }] })).body.code).toBe('MISSING_REQUIRED_DETAILS');
    // Tally's Sales Order asks for a Sales ledger (frame 516); a ledger outside Sales Accounts is refused.
    const soBase = { type: 'sales_order', date: '2026-11-01', debtorAccountId: ganesh, items: [{ itemCode: item, qty: 1, rate: 1 }], details: { orderNo: 'X' } };
    expect((await call('POST', '/api/vouchers', soBase)).body).toMatchObject({ code: 'MISSING_REQUIRED_DETAILS', field: 'salesLedgerCode' });
    expect((await call('POST', '/api/vouchers', { ...soBase, salesLedgerCode: L.bank })).body.code).toBe('NOT_A_SALES_LEDGER');
    const so = await ok('POST', '/api/vouchers', {
      type: 'sales_order', date: '2026-11-01', debtorAccountId: ganesh, salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 100, rate: 5000, dueOn: '2026-11-01' }],
      details: { orderNo: 'SO 0391', termsOfPayment: '30 Days', otherReferences: 'Quotation confirmed', termsOfDelivery: '', dispatch: {} },
    });
    soId = so.id;
    expect(so).toMatchObject({ no: '1', stage: 'recorded', postsToBooks: false, journalEntryId: null, narration: null });
    expect(so.detail).toMatchObject({
      tally_voucher_type: 'Sales Order', order_no: 'SO 0391', terms_of_payment: '30 Days', other_references: 'Quotation confirmed', terms_of_delivery: null, dispatched_through: null,
      buyer_name: 'Ganesh Engineering', buyer_mailing_name: 'Ganesh Engineering', buyer_address_lines: ['12, 3rd Main, Rajajinagar Industrial Estate', 'Bengaluru'],
      buyer_state_gst_code: '29', buyer_country_code: 'IN', buyer_registration_type: 'regular', buyer_gstin: '29AAPFG7315M1ZQ', place_of_supply_gst_code: '29',
    });
    expect(so.lines[0]).toMatchObject({ item: 'Hydraulic Valve', ledger: 'Sales – Domestic', quantity: 100, rate: 5000, amount: 500000, due_on: '2026-11-01' });
  });

  it('step 3: Receipt No. 1, advance 1,00,000 (frames 567–580): no bill-wise, no bank allocation, no narration', async () => {
    const r = await ok('POST', '/api/vouchers', {
      type: 'receipt', date: '2026-11-01', refs: [{ type: 'sales_order', id: soId, no: 'SO 0391' }],
      lines: [{ side: 'Dr', ledgerCode: L.bank, amount: 100000 }, { side: 'Cr', ledgerCode: L.adv, amount: 100000 }],
    });
    expect(r).toMatchObject({ no: '1', stage: 'submitted', narration: null, bankAllocations: [] });
    expect((await call('POST', `/api/vouchers/${r.id}/approve`, {}, 'ae')).status).toBe(403);
    expect(entry(await approve(`/api/vouchers/${r.id}/approve`))).toEqual([['Dr', 'HDFC Bank', 100000], ['Cr', 'Advance From Customers – Ganesh', 100000]]);
  });

  it('step 4: Delivery Note No. 1 against SO 0391 (frames 593–648): lines and Order Details come from the order', async () => {
    expect((await call('POST', '/api/vouchers', { type: 'delivery_note', date: '2026-11-02', debtorAccountId: ganesh, orderVoucherId: soId })).body.code).toBe('VOUCHER_TYPE_INACTIVE'); // frame 596
    await ok('POST', '/api/voucher-types/delivery_note/activate');
    const dn = await ok('POST', '/api/vouchers', { type: 'delivery_note', date: '2026-11-02', debtorAccountId: ganesh, orderVoucherId: soId, salesLedgerCode: L.sales, details: { provideGstDetails: true } }); // Sales ledger picked (frame 631)
    dnId = dn.id;
    expect(dn).toMatchObject({ no: '1', stage: 'recorded', refs: [{ ref_type: 'sales_order', ref_no: 'SO 0391' }] });
    expect(dn.detail).toMatchObject({ order_no: 'SO 0391', terms_of_payment: '30 Days', other_references: 'Quotation confirmed', provide_gst_details: true, buyer_gstin: '29AAPFG7315M1ZQ' });
    expect(dn.lines[0]).toMatchObject({ ledger: 'Sales – Domestic', quantity: 100, rate: 5000 });
  });

  it('the run typed its invoice number, so its Sales voucher type allows it: Automatic (Manual Override), as in Tally (r06, r09)', async () => {
    const n = await ok('GET', '/api/voucher-types/SALES/numbering');
    const { code: _c, name: _n, basePrefix: _b, ...rest } = n;
    expect((await ok('POST', '/api/voucher-types/SALES/numbering', { ...rest, method: 'automatic_manual_override' })).method).toBe('automatic_manual_override');
  });

  it('step 5: Sales No. 1 = SI/26-27/0420 from Delivery Note 1 (frames 657–745) → New Ref 5,90,000 due 2-Dec', async () => {
    const v = await ok('POST', '/api/sales-vouchers', {
      date: '2026-11-02', debtorAccountId: ganesh, invoiceNo: 'SI/26-27/0420', salesLedgerCode: L.sales, items: [{ itemCode: item, qty: 100, rate: 5000 }],
      refs: [{ type: 'delivery_note', id: dnId, no: '1' }], details: { provideGstDetails: false, dispatch: {} },
    });
    invId = v.id;
    await approve(`/api/sales-vouchers/${invId}/approve`);
    const v2 = await ok('GET', `/api/sales-vouchers/${invId}`);
    expect(v2).toMatchObject({ tallyNo: 1, invoiceNo: 'SI/26-27/0420', narration: null, detail: { voucher_mode: 'item_invoice', provide_gst_details: false, place_of_supply_gst_code: '29' } });
    expect(v2.lines.map((l: { side: string; ledger: string; amount: number }) => [l.side, l.ledger, l.amount])).toEqual([
      ['Dr', 'Ganesh Engineering', 590000], ['Cr', 'Sales – Domestic', 500000], ['Cr', 'Output CGST', 45000], ['Cr', 'Output SGST', 45000],
    ]);
    expect(await ok('GET', `/api/customers/${ganesh}/pending-bills`)).toEqual([{ billName: 'SI/26-27/0420', billDate: '2026-11-02', dueDate: '2026-12-02', pending: 590000, kind: 'bill' }]);
  });

  it('step 6: Journal No. 1, advance adjusted, Agst Ref SI/26-27/0420 (frames 759–795) → 4,90,000 pending', async () => {
    const j = await ok('POST', '/api/vouchers', {
      type: 'journal', date: '2026-11-02',
      lines: [{ side: 'Dr', ledgerCode: L.adv, amount: 100000 }, { side: 'Cr', debtorAccountId: ganesh, amount: 100000, bills: [{ type: 'agst_ref', name: 'SI/26-27/0420', amount: 100000 }] }],
    });
    expect(j).toMatchObject({ no: '1', narration: null });
    expect(entry(await approve(`/api/vouchers/${j.id}/approve`))).toEqual([['Dr', 'Advance From Customers – Ganesh', 100000], ['Cr', 'Ganesh Engineering', 100000]]);
    expect((await ok('GET', `/api/customers/${ganesh}/pending-bills`))[0].pending).toBe(490000);
  });

  it('step 8: Credit Note No. 1, 5 units returned, 01-Sales Return (frames 803–995): the server works out 25,000 + 2,250 + 2,250', async () => {
    const body = {
      type: 'credit_note', date: '2026-12-01', debtorAccountId: ganesh, againstSalesInvoiceId: invId, returnsLedgerCode: L.ret, items: [{ itemCode: item, qty: 5, rate: 5000 }],
      details: { provideGstDetails: true, buyerDebitNoteNo: '', dispatch: {} },
      narration: 'UAT step 8: 5 damaged units returned against SI/26-27/0420 dated 2-Nov-2026',
    };
    expect((await call('POST', '/api/vouchers', { ...body, items: [{ itemCode: item, qty: 101, rate: 5000 }] })).body.code).toBe('MORE_THAN_SOLD');
    const cn = await ok('POST', '/api/vouchers', body);
    expect(cn).toMatchObject({ no: '1', againstInvoiceNo: 'SI/26-27/0420', againstInvoiceDate: '2026-11-02', noteReason: 'sales_return', narration: body.narration });
    expect(cn.detail).toMatchObject({ voucher_mode: 'item_invoice', provide_gst_details: true, buyer_debit_note_no: null });
    expect(entry(await approve(`/api/vouchers/${cn.id}/approve`))).toEqual([
      ['Dr', 'Sales Returns', 25000], ['Dr', 'Output CGST', 2250], ['Dr', 'Output SGST', 2250], ['Cr', 'Ganesh Engineering', 29500],
    ]);
  });

  it('step 9: Debit Note No. 1, price escalation, Accounting Invoice (frames 1003–1124): 9,500 + 855 + 855 = 11,210', async () => {
    const dn = await ok('POST', '/api/debit-notes', {
      date: '2026-12-01', againstSalesInvoiceId: invId, salesLedgerCode: L.sales, taxableValue: 9500, details: { dispatch: {} },
      narration: 'UAT step 9: price escalation Rs 100 on 95 units kept, against SI/26-27/0420',
    });
    expect(dn).toMatchObject({ tallyNo: 1, calc: { taxable: 9500, cgst: 855, sgst: 855, total: 11210 } });
    const v = await approve(`/api/sales-vouchers/${dn.id}/approve`);
    expect(v).toMatchObject({ tallyNo: 1, documentType: 'debit_note', detail: { voucher_mode: 'accounting_invoice' } });
    expect(v.lines.map((l: { side: string; ledger: string; amount: number }) => [l.side, l.ledger, l.amount])).toEqual([
      ['Dr', 'Ganesh Engineering', 11210], ['Cr', 'Sales – Domestic', 9500], ['Cr', 'Output CGST', 855], ['Cr', 'Output SGST', 855],
    ]);
  });

  it('step 10: Journal No. 2, discount 10,000 (frames 1130–1177) → 4,61,710 pending', async () => {
    const j = await ok('POST', '/api/vouchers', {
      type: 'journal', date: '2026-12-02', narration: 'UAT step 10: prompt-payment discount approved by Sales Manager; no GST change',
      lines: [{ side: 'Dr', ledgerCode: L.disc, amount: 10000 }, { side: 'Cr', debtorAccountId: ganesh, amount: 10000, bills: [{ type: 'agst_ref', name: 'SI/26-27/0420', amount: 10000 }] }],
    });
    expect(j.no).toBe('2');
    await approve(`/api/vouchers/${j.id}/approve`);
    expect((await ok('GET', `/api/customers/${ganesh}/pending-bills`))[0].pending).toBe(461710);
  });

  it('step 11: Receipt No. 2, 4,61,710 by e-Fund Transfer dated 2-Dec (frames 1183–1236); more than pending is refused', async () => {
    const lines = (amt: number) => [{ side: 'Dr', ledgerCode: L.bank, amount: amt }, { side: 'Cr', debtorAccountId: ganesh, amount: amt, bills: [{ type: 'agst_ref', name: 'SI/26-27/0420', amount: amt }] }];
    expect((await call('POST', '/api/vouchers', { type: 'receipt', date: '2026-12-02', lines: lines(461711) })).body.code).toBe('MORE_THAN_PENDING');
    expect((await call('POST', '/api/vouchers', { type: 'receipt', date: '2026-12-02', lines: lines(461710), bankAllocations: [{ lineNo: 1, transactionType: 'e_fund_transfer', amount: 1 }] })).body.code).toBe('BANK_ALLOCATION_DOES_NOT_ADD_UP');
    const r = await ok('POST', '/api/vouchers', {
      type: 'receipt', date: '2026-12-02', narration: 'UAT step 11: balance received by NEFT, allocated to SI/26-27/0420; nothing left open',
      lines: lines(461710), bankAllocations: [{ lineNo: 1, transactionType: 'e_fund_transfer', amount: 461710, instrumentNo: '', instrumentDate: '2026-12-02', bankName: '' }],
    });
    expect(r).toMatchObject({ no: '2', bankAllocations: [{ line_no: 1, transaction_type: 'e_fund_transfer', amount: 461710, instrument_no: null, instrument_date: '2026-12-02', bank_name: null }] });
    await approve(`/api/vouchers/${r.id}/approve`);
    expect(await ok('GET', `/api/customers/${ganesh}/pending-bills`)).toEqual([]);
  });

  it('step 12: Ledger Vouchers of Ganesh as Tally shows them (frame 1270); Trial Balance 5,96,710 (frame 1292)', async () => {
    const lv = await ok('GET', `/api/reports/ledger-vouchers?debtorAccountId=${ganesh}`);
    expect(lv.lines.map((l: { date: string; particulars: string; type: string; no: string; debit: number; credit: number }) => [l.date, l.particulars, l.type, l.no, l.debit, l.credit])).toEqual([
      ['2026-11-02', 'Sales – Domestic', 'Sales', '1', 590000, 0],
      ['2026-11-02', 'Advance From Customers – Ganesh', 'Journal', '1', 0, 100000],
      ['2026-12-01', 'Sales Returns', 'Credit Note', '1', 0, 29500],
      ['2026-12-01', 'Sales – Domestic', 'Debit Note', '1', 11210, 0],
      ['2026-12-02', 'Discount Allowed', 'Journal', '2', 0, 10000],
      ['2026-12-02', 'HDFC Bank', 'Receipt', '2', 0, 461710],
    ]);
    expect(lv).toMatchObject({ totalDebit: 601210, totalCredit: 601210, closing: 0 });
    const tb = await ok('GET', '/api/reports/trial-balance');
    expect(tb.totals).toEqual({ debit: 596710, credit: 596710, agree: true });
    expect(tb.openingStock).toEqual({ debit: null, credit: null });
    const bal = await ok('GET', '/api/reports/ledger-balances');
    expect(Object.fromEntries(Object.entries(bal).filter(([, v]) => (v as { balance: number }).balance !== 0).map(([k, v]) => [k, (v as { balance: number }).balance]))).toEqual({
      'Discount Allowed': 10000, 'HDFC Bank': 561710, 'Output CGST': -43605, 'Output SGST': -43605, 'Sales Returns': 25000, 'Sales – Domestic': -509500,
    });
  });

  it('Profit & Loss A/c as Tally lays it out: net sales 4,84,500, nett profit 4,74,500', async () => {
    const pl = await ok('GET', '/api/reports/profit-and-loss?asOf=2026-12-02');
    expect(pl).toMatchObject({ from: '2026-04-01', to: '2026-12-02', financialYear: 'FY 2026-27', nettProfit: 474500 });
    const lines = (ls: { label: string; amount: number | null }[]) => ls.map((l) => [l.label, l.amount]);
    expect(lines(pl.trading.debit)).toEqual([['Opening Stock', null], ['Gross Profit c/o', 484500]]);
    expect(lines(pl.trading.credit)).toEqual([['Sales Accounts', 484500], ['Closing Stock', null]]);
    expect(pl.trading.credit[0].ledgers).toEqual([{ name: 'Sales – Domestic', amount: 509500 }, { name: 'Sales Returns', amount: -25000 }]);
    expect(pl.trading.total).toBe(484500);
    expect(lines(pl.pl.debit)).toEqual([['Indirect Expenses', 10000], ['Nett Profit', 474500]]);
    expect(lines(pl.pl.credit)).toEqual([['Gross Profit b/f', 484500]]);
    expect(pl.pl.total).toBe(484500);
    // Profit = income − expenses from the Trial Balance: (5,09,500 − 25,000) − 10,000.
    const tb = await ok('GET', '/api/reports/ledger-balances');
    expect(-tb['Sales – Domestic'].balance - tb['Sales Returns'].balance - tb['Discount Allowed'].balance).toBe(pl.nettProfit);
  });

  it('Chart of Accounts: Tally\'s 28 groups as a tree, every ledger under its group, P&L A/c under Primary', async () => {
    const coa = await ok('GET', '/api/reports/chart-of-accounts');
    expect(coa.primaryLedgers).toEqual(['Profit & Loss A/c']);
    expect(coa.groups.map((g: { name: string }) => g.name)).toEqual([
      'Capital Account', 'Loans (Liability)', 'Current Liabilities', 'Fixed Assets', 'Investments', 'Current Assets', 'Branch / Divisions',
      'Misc. Expenses (ASSET)', 'Suspense A/c', 'Sales Accounts', 'Purchase Accounts', 'Direct Incomes', 'Indirect Incomes', 'Direct Expenses', 'Indirect Expenses',
    ]);
    type N = { name: string; ledgers: string[]; groups: N[] };
    const flat = (ns: N[], path: string[] = []): [string, string][] => ns.flatMap((n) => [...n.ledgers.map((l) => [[...path, n.name].join(' > '), l] as [string, string]), ...flat(n.groups, [...path, n.name])]);
    expect(flat(coa.groups)).toEqual([
      ['Current Liabilities', 'Advance From Customers – Ganesh'],
      ['Current Liabilities > Duties & Taxes', 'Output CGST'], ['Current Liabilities > Duties & Taxes', 'Output SGST'],
      ['Current Assets > Sundry Debtors', 'Ganesh Engineering'], ['Current Assets > Cash-in-Hand', 'Cash'], ['Current Assets > Bank Accounts', 'HDFC Bank'],
      ['Sales Accounts', 'Sales – Domestic'], ['Sales Accounts', 'Sales Returns'], ['Indirect Expenses', 'Discount Allowed'],
    ]);
    expect(coa.counts).toEqual({ groups: 28, ledgers: 10, voucherTypes: 7, units: 1, stockItems: 1 });
    expect(coa.voucherTypes.every((v: { active: boolean }) => v.active)).toBe(true); // Sales Order and Delivery Note were activated in the run
    expect(coa.stockItems).toEqual([{ name: 'Hydraulic Valve', unit: 'NOS', stock_group: 'Primary', hsn_sac: '8481', gst_rate: 18 }]);
  });

  // Step 0 rule (design study): an F11 switch is a dated core book setting. A change never alters what a posted voucher
  // read: it starts on the later of today (India time, not UTC) and the day after the last posted voucher.
  it('after the run: F11 changes are dated, in India time, and never reach back over posted vouchers', async () => {
    const setInv = async (on: boolean) => ok('POST', '/api/company/features', { features: { ...F11, maintain_inventory: on, integrate_accounts_inventory: on } });
    const periods = async () => (await rows('fin.book_setting')).filter((r) => r.setting_code === 'maintain_inventory')
      .map((r) => `${r.setting_value} ${r.effective_from}→${r.effective_until ?? 'open'}`).sort();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-05T04:30:00Z')); // 5 Dec, 10:00 in India
      await setInv(false);
      expect(await periods()).toEqual(['no 2026-12-05→open', 'yes 2026-04-01→2026-12-05']);
      expect((await ok('GET', '/api/reports/trial-balance?asOf=2026-12-02')).openingStock).not.toBeNull(); // the run's dates still read Yes
      expect((await ok('GET', '/api/reports/trial-balance?asOf=2026-12-05')).openingStock).toBeNull();

      vi.setSystemTime(new Date('2026-12-05T20:30:00Z')); // 6 Dec, 02:00 in India (still 5 Dec in UTC)
      await setInv(true);
      expect(await periods()).toEqual(['no 2026-12-05→2026-12-06', 'yes 2026-04-01→2026-12-05', 'yes 2026-12-06→open']);
      await setInv(false); // undone the same day: today's row was never read, so it goes and the No period reopens
      expect(await periods()).toEqual(['no 2026-12-05→open', 'yes 2026-04-01→2026-12-05']);

      // A voucher posted for a later date (20 Dec) is protected too: the next change starts the day after it.
      const j = await ok('POST', '/api/vouchers', { type: 'journal', date: '2026-12-20', lines: [{ side: 'Dr', ledgerCode: L.disc, amount: 1 }, { side: 'Cr', ledgerCode: L.bank, amount: 1 }] });
      await approve(`/api/vouchers/${j.id}/approve`);
      await setInv(true);
      expect(await periods()).toEqual(['no 2026-12-05→2026-12-21', 'yes 2026-04-01→2026-12-05', 'yes 2026-12-21→open']);
    } finally {
      vi.useRealTimers();
    }
  });

  // After every comparison with the video (it adds a unit the video does not have).
  it('Unit: UQC may be left as Tally\'s "Not Applicable" (t_0400); a wrong code is refused', async () => {
    expect(await ok('POST', '/api/units', { type: 'simple', symbol: 'BOX', formalName: 'Box' })).toMatchObject({ unit_code: 'BOX', uqc: null });
    expect((await call('POST', '/api/units', { type: 'simple', symbol: 'KG', uqc: 'KILO' })).body.code).toBe('UQC_NOT_VALID');
  });
});
