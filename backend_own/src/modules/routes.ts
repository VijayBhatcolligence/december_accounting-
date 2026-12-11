// The API, by module. Every route is thin: parse the input, call the module's command or query in one transaction.
// Naming follows Tally where the user sees it (company, ledgers, vouchers, day book, trial balance).
import type { FastifyInstance } from 'fastify';
import { APPROVALS, DEMO } from '../config';
import { asUser, isoDate, parse, run, z } from '../shared/http';
import { listGroups, listLedgers, createLedger } from './chart/chart.service';
import { alterGst, autoApprover, createCompany, enableGst, findCompany, gstDetails, listFeatures, setFeatures, listVoucherTypes, activateVoucherType, getVoucherNumbering, setVoucherNumbering } from './company/company.service';
import { createItem, createUnit, listItems, listUnits } from './inventory/inventory.service';
import { approveCustomer, correctCustomerTaxIds, listCustomerRequests, rejectCustomer, submitCustomer } from './parties/parties.service';
import { dayBook, ledgerBalances, setupStatus, trialBalance, profitAndLoss, chartOfAccounts, stockItemVouchers } from './reports/reports.service';
import { alterSalesVoucher, approveSalesVoucher, cancelSalesVoucher, getSalesVoucher, lastSalesRate, listSalesVouchers, previewSalesVoucher, rejectSalesVoucher, saveSalesDraft, submitSalesDraft, submitSalesVoucher } from './sales/sales.service';
import { buildSalesEntry, listLinks, readSalesEntry, setLink } from './engine/entry';
import { isLoopback, tableRows } from './inspect/inspect.service';
import { partyDetailsFromPc, engineCustomerLedger, engineDayBook, engineEntryOf, engineStatus, engineTrialBalance, reverseSalesInvoice, billingDocumentBody, sendSalesInvoice } from './engine/adapter';
import { engine, engineOn } from './engine/client';
import { listCompanies, newCompanyDatabase } from './company/companies';
import { nextTallyNumber, partySnapshot } from './vouchers/document_detail';
import { approveVoucher, getVoucher, ledgerVouchers, listVouchers, pendingBills, recordVoucher, rejectVoucher, submitDebitNote } from './vouchers/vouchers.service';

const gstCode = z.string().regex(/^\d{2}$/, 'a GST state code like 29');
const lines = z.array(z.string()).max(4).default([]);



// With ENGINE_URL set, a sales invoice that just got posted here is sent to the engine too, after our commit. The engine's
// answer rides back on the voucher (engine: {status, code, …}); a refusal never undoes the save here (both books run
// side by side until the engine holds everything).
const userWord = (name: string) => name.toLowerCase().replace(/\s+/g, '.'); // the engine's example: accounts.executive

async function withEngine<T extends { id: string; stage: string; documentType: string }>(v: T): Promise<T & { engine?: unknown }> {
  if (!engineOn() || v.stage !== 'posted' || v.documentType !== 'invoice') return v;
  try { return { ...v, engine: await run((c) => sendSalesInvoice(c, v.id)) }; }
  catch (e) { return { ...v, engine: { sent: false, code: (e as { code?: string }).code ?? 'ENGINE_ERROR', reason: (e as Error).message } }; }
}

export async function registerRoutes(app: FastifyInstance, opts: { demo?: boolean } = {}) {
  // Read-only: the rows of one listed table (the A1 demo shows what each step saved).
  // Q-26 / S-08: only with DEMO=on (default off), only for callers on this PC; allow-listed tables, sensitive fields masked.
  if (opts.demo ?? DEMO) {
    app.get('/api/inspect/:table', (req, reply) => {
      if (!isLoopback(req.ip)) return reply.status(403).send({ code: 'NOT_ALLOWED', message: 'The inspector answers only on this PC' });
      return run((c) => tableRows(c, (req.params as { table: string }).table));
    });
  }
  // ---------------------------------------------------------------- company (kernel): SET-01 … SET-04
  app.get('/api/mode', () => ({ approvals: APPROVALS }));
  // Tally's List of Companies (F3 / Alt+K > Change) and a place for another company (Alt+K > Create)
  app.get('/api/companies', () => listCompanies());
  app.post('/api/companies/new', () => newCompanyDatabase());
  app.get('/api/company', () => run((c) => findCompany(c)));
  app.post('/api/company', (req) =>
    run((c) => createCompany(c, parse(z.object({
      name: z.string().min(1), mailingName: z.string().optional(), addressLines: lines, stateGstCode: gstCode, countryCode: z.string().optional(),
      pin: z.string().optional(), telephone: z.string().optional(), mobile: z.string().optional(), fax: z.string().optional(), email: z.string().optional(),
      website: z.string().optional(), baseCurrencySymbol: z.string().optional(), baseCurrencyCode: z.string().optional(),
      financialYearFrom: isoDate, booksFrom: isoDate,
    }), req.body))));
  app.get('/api/company/features', () => run((c) => listFeatures(c)));
  app.post('/api/company/features', (req) => run((c) => setFeatures(c, parse(z.object({ features: z.record(z.boolean()) }), req.body).features)));
  app.get('/api/company/gst', () => run((c) => gstDetails(c)));
  const gstBody = z.object({
    gstin: z.string().min(1), registrationType: z.enum(['regular', 'composition', 'regular_sez']), assesseeOfOtherTerritory: z.boolean().optional(),
    gstr1Periodicity: z.enum(['monthly', 'quarterly']), gstUsername: z.string().optional(), modeOfFiling: z.string().optional(),
    einvoiceApplicable: z.boolean(), ewayBillApplicable: z.boolean(), ewayBillFrom: isoDate.optional(), ewayBillIntrastate: z.boolean().optional(),
  });
  app.post('/api/company/gst', (req) => run((c) => enableGst(c, parse(gstBody, req.body))));
  // GST Registration Alteration: Tally opens the existing registration (setup_03)
  app.put('/api/company/gst', (req) => run((c) => alterGst(c, parse(gstBody, req.body))));
  app.get('/api/states', () => run(async (c) => (await c.query(`SELECT gst_code, display_name, iso_3166_2 FROM fin.gst_state_code WHERE NOT legacy AND iso_3166_2 IS NOT NULL ORDER BY display_name`)).rows));

  // ---------------------------------------------------------------- chart (kernel): SET-05 … SET-07
  app.get('/api/groups', () => run((c) => listGroups(c)));
  app.get('/api/ledgers', () => run((c) => listLedgers(c)));
  app.post('/api/ledgers', (req) =>
    run((c) => createLedger(c, parse(z.object({
      name: z.string().min(1), alias: z.string().optional(), groupCode: z.string(), typeOfLedger: z.string().optional(), includeInAssessableValue: z.string().optional(),
      gstApplicable: z.boolean().optional(), hsnSacDetails: z.enum(['as_per_company_group', 'specify_here']).optional(), hsnSac: z.string().optional(),
      hsnDescription: z.string().optional(), gstRateDetails: z.enum(['as_per_company_group', 'specify_here']).optional(),
      taxabilityType: z.enum(['taxable', 'exempt', 'nil_rated', 'non_gst']).optional(), gstRate: z.number().optional(), typeOfSupply: z.enum(['goods', 'services']).optional(),
      typeOfDuty: z.literal('gst').optional(), taxType: z.enum(['central', 'state', 'integrated']).optional(), taxSide: z.enum(['output', 'input']).optional(),
      percentageOfCalculation: z.number().optional(), roundingMethod: z.string().optional(),
      mailingName: z.string().optional(), mailingAddressLines: z.array(z.string()).optional(), mailingStateGstCode: z.string().optional(),
      mailingCountryCode: z.string().optional(), mailingPincode: z.string().optional(), pan: z.string().optional(), registrationType: z.string().optional(),
      gstin: z.string().optional(), openingBalance: z.number().optional(),
      bank: z.object({ accountHolderName: z.string().optional(), accountNo: z.string().optional(), ifsc: z.string().optional(), swiftCode: z.string().optional(),
        bankName: z.string().optional(), branch: z.string().optional() }).optional(),
    }), req.body))));

  // ---------------------------------------------------------------- parties: SET-08 (maker submits, checker approves)
  app.get('/api/customers/requests', (req) => run((c) => listCustomerRequests(c, (req.query as { stage?: string }).stage)));
  app.post('/api/customers', (req) =>
    asUser(req, async (c, u) => {
      const r = await submitCustomer(c, u, parse(z.object({
      name: z.string().min(1), stateGstCode: gstCode, registrationType: z.enum(['regular', 'unregistered']), gstin: z.string().optional(),
      addressLines: lines, locality: z.string().optional(), pin: z.string().optional(), billWise: z.boolean().optional(), creditDays: z.number().int().optional(),
      alias: z.string().optional(), mailingName: z.string().optional(), pan: z.string().optional(), checkCreditDays: z.boolean().optional(),
    }), req.body));
      if (APPROVALS) return r;
      return { ...r, ...(await approveCustomer(c, await autoApprover(c), r.requestId)), stage: 'posted' };
    }));
  // Correct a customer's GSTIN and PAN (Tally: Alter > Ledger, these two fields; full ledger alteration: next part)
  app.put('/api/customers/:id/tax-ids', (req) =>
    run((c) => correctCustomerTaxIds(c, (req.params as { id: string }).id, parse(z.object({ gstin: z.string().min(1), pan: z.string().min(1) }), req.body))));
  app.post('/api/customers/requests/:id/approve', (req) => asUser(req, (c, u) => approveCustomer(c, u, (req.params as { id: string }).id)));
  app.post('/api/customers/requests/:id/reject', (req) =>
    asUser(req, (c, u) => rejectCustomer(c, u, (req.params as { id: string }).id, parse(z.object({ reason: z.string() }), req.body).reason)));

  // ---------------------------------------------------------------- inventory: SET-09
  app.get('/api/units', () => run((c) => listUnits(c)));
  app.post('/api/units', (req) =>
    run((c) => createUnit(c, parse(z.object({ type: z.literal('simple').optional(), symbol: z.string().min(1), formalName: z.string().default(''), uqc: z.string().optional(), decimalPlaces: z.number().int().optional() }), req.body))));
  app.get('/api/items', () => run((c) => listItems(c)));
  app.post('/api/items', (req) =>
    run((c) => createItem(c, parse(z.object({
      name: z.string().min(1), alias: z.string().optional(), stockGroup: z.string().optional(), unit: z.string().min(1), gstApplicable: z.boolean().optional(),
      hsnSacDetails: z.enum(['as_per_company_group', 'specify_here']).optional(), hsnSac: z.string().optional(), hsnDescription: z.string().optional(),
      gstRateDetails: z.enum(['as_per_company_group', 'specify_here']).optional(), taxabilityType: z.enum(['taxable', 'exempt', 'nil_rated', 'non_gst']).optional(),
      gstRate: z.number().optional(), typeOfSupply: z.enum(['goods', 'services', 'capital_goods']).optional(), rateOfDuty: z.number().optional(),
      openingQuantity: z.number().optional(), openingRate: z.number().optional(), openingValue: z.number().optional(),
    }), req.body))));

  // ---------------------------------------------------------------- sales vouchers: AE-EV-001 (F8)
  // Tally voucher details (tally.document_detail, migration 0006). Party Details are copied on the server, never typed.
  const details = z.object({
    voucherMode: z.enum(['item_invoice', 'accounting_invoice', 'as_voucher']).optional(), orderNo: z.string().optional(), termsOfPayment: z.string().optional(),
    otherReferences: z.string().optional(), termsOfDelivery: z.string().optional(),
    dispatch: z.object({
      dispatchDocNo: z.string().optional(), dispatchedThrough: z.string().optional(), destination: z.string().optional(), carrierName: z.string().optional(),
      billOfLadingNo: z.string().optional(), billOfLadingDate: isoDate.optional(), motorVehicleNo: z.string().optional(),
    }).optional(),
    buyerDebitNoteNo: z.string().optional(), buyerDebitNoteDate: isoDate.optional(), provideGstDetails: z.boolean().optional(),
    // Statutory Details > e-Way Bill (Event 001, invoice_04) and the consignee (ship-to), migration 0010
    eway: z.object({
      billNo: z.string().optional(), billDate: isoDate.optional(), dispatchFrom: z.string().optional(), shipTo: z.string().optional(),
      transporterName: z.string().optional(), transporterId: z.string().optional(), mode: z.enum(['road', 'rail', 'air', 'ship']).optional(),
      docNo: z.string().optional(), docDate: isoDate.optional(), vehicleNo: z.string().optional(), vehicleType: z.enum(['regular', 'over_dimensional_cargo']).optional(),
    }).optional(),
    consignee: z.object({
      name: z.string().optional(), addressLines: z.array(z.string()).optional(), stateGstCode: z.string().optional(), pincode: z.string().optional(), gstin: z.string().optional(),
    }).optional(),
  });
  const voucher = z.object({
    date: isoDate, debtorAccountId: z.string().uuid(), invoiceNo: z.string().optional(), salesLedgerCode: z.string(), narration: z.string().optional(),
    items: z.array(z.object({ itemCode: z.string(), qty: z.number(), rate: z.number(), discount: z.number().optional() })).min(1),
    ledgers: z.array(z.object({ ledgerCode: z.string(), amount: z.number() })).optional(),
    refs: z.array(z.object({ type: z.enum(['quotation', 'sales_order', 'delivery_note', 'sales_invoice', 'agreement', 'link']), id: z.string().uuid().optional(), no: z.string() })).optional(),
    details: details.optional(),
  });
  // Tally shows the voucher No. before saving (invoice_01: SI/26-27/0420). Peek at the next number without using it up.
  app.get('/api/sales-vouchers/next-number', (req) =>
    run(async (c) => {
      const date = (req.query as { date?: string }).date;
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { text: null };
      const co = await findCompany(c);
      if (!co) return { text: null };
      await c.query('SAVEPOINT peek_number');
      const n = await nextTallyNumber(c, co.operatedPartyId, 'Sales', date);
      await c.query('ROLLBACK TO SAVEPOINT peek_number');
      return { text: n.text };
    }));
  // Tally offers the rate of earlier sales when an item is picked (Rate stays editable)
  app.get('/api/sales-vouchers/last-rate', (req) =>
    run(async (c) => {
      const q = req.query as { item?: string; debtorAccountId?: string; date?: string };
      if (!q.item || !q.date || !/^\d{4}-\d{2}-\d{2}$/.test(q.date)) return { rate: null, from: null };
      const uuid = /^[0-9a-f-]{36}$/i.test(q.debtorAccountId ?? '') ? q.debtorAccountId : null;
      return lastSalesRate(c, { itemCode: q.item, debtorAccountId: uuid, date: q.date });
    }));
  app.post('/api/sales-vouchers/preview', (req) =>
    run(async (c) => {
      const p = await previewSalesVoucher(c, parse(voucher, req.body));
      return { calc: p.calc, lines: p.lines, placeOfSupply: p.placeOfSupply, dueDate: p.dueDate, party: p.party.name };
    }));
  // The entry Accept would send to the engine (common form v0.1), shown live on the screen while typing. Built exactly as
  // on Accept, inside a savepoint that is then rolled back: nothing is saved, no number is used up.
  app.post('/api/sales-vouchers/engine-entry-preview', (req) =>
    asUser(req, async (c, u) => {
      const input = parse(voucher, req.body);
      await c.query('SAVEPOINT entry_preview');
      try {
        const v = await submitSalesVoucher(c, u, input);
        const e = await buildSalesEntry(c, v.id);
        return { ...e, source_key: '<given on Accept: the invoice record\'s id>' };
      } finally {
        await c.query('ROLLBACK TO SAVEPOINT entry_preview');
      }
    }));
  app.post('/api/sales-vouchers', (req) =>
    asUser(req, async (c, u) => {
      const v = await submitSalesVoucher(c, u, parse(voucher, req.body));
      return APPROVALS ? v : approveSalesVoucher(c, await autoApprover(c), v.id);
    }).then(withEngine));
  // As Tally (03_tally/rules_check/2026-12-04): Optional vouchers (L), Alter of any voucher (posted too), Cancel (X).
  app.post('/api/sales-vouchers/optional', (req) => asUser(req, (c, u) => saveSalesDraft(c, u, parse(voucher, req.body))));
  app.put('/api/sales-vouchers/:id', (req) =>
    asUser(req, async (c, u) => {
      const v = await alterSalesVoucher(c, u, (req.params as { id: string }).id, parse(voucher, req.body));
      return APPROVALS || v.stage !== 'submitted' ? v : approveSalesVoucher(c, await autoApprover(c), v.id);
    }).then(withEngine));
  app.post('/api/sales-vouchers/:id/cancel', async (req) => {
    const id = (req.params as { id: string }).id;
    const reason = parse(z.object({ reason: z.string() }), req.body).reason;
    let people = { madeBy: '', approvedBy: '' };
    const v = await asUser(req, async (c, u) => {
      const by = APPROVALS ? u : await autoApprover(c);
      people = { madeBy: userWord(u.name), approvedBy: APPROVALS ? userWord(by.name) : 'tally_maker.auto' };
      if (people.madeBy === people.approvedBy) people.madeBy = userWord('accounts executive');
      return cancelSalesVoucher(c, by, id, reason);
    });
    // Tally's Cancel → the engine's reversal of the entry it holds (when the engine is set and has one)
    if (!engineOn()) return v;
    try { return { ...v, engine: await run((c) => reverseSalesInvoice(c, id, `Cancelled: ${reason}`, people.madeBy, people.approvedBy)) }; }
    catch (e) { return { ...v, engine: { code: (e as { code?: string }).code ?? 'ENGINE_ERROR', reason: (e as Error).message } }; }
  });
  app.post('/api/sales-vouchers/:id/submit', (req) =>
    asUser(req, async (c, u) => {
      const v = await submitSalesDraft(c, u, (req.params as { id: string }).id);
      return APPROVALS ? v : approveSalesVoucher(c, await autoApprover(c), v.id);
    }).then(withEngine));
  // The Accounting Engine's common form v0.1: the entry queued on Approve (or what Approve would send), and our id links.
  app.get('/api/sales-vouchers/:id/engine-entry', (req) => run((c) => readSalesEntry(c, (req.params as { id: string }).id)));
  app.get('/api/engine-links', () => run((c) => listLinks(c)));
  // ---------------------------------------------------------------- Aryan's engine (ENGINE_URL): the thin adapter
  // Our screens keep their words; these routes turn them into the engine's and P&C's ids and calls. Nothing is stored.
  app.get('/api/engine/status', () => (engineOn() ? run((c) => engineStatus(c)) : { configured: false }));
  app.get('/api/engine/sales-vouchers/:id/body', (req) => run(async (c) => {
    const b = await billingDocumentBody(c, (req.params as { id: string }).id);
    return { missing: b.missing, body: b.doc, expectedEntry: b.expected };
  }));
  app.post('/api/engine/sales-vouchers/:id/send', (req) => run((c) => sendSalesInvoice(c, (req.params as { id: string }).id)));
  app.get('/api/engine/sales-vouchers/:id', (req) => run((c) => engineEntryOf(c, (req.params as { id: string }).id)));
  app.post('/api/engine/sales-vouchers/:id/reverse', (req) => run((c) => {
    const b = parse(z.object({ reason: z.string().min(1), madeBy: z.string().min(1), approvedBy: z.string().min(1) }), req.body);
    return reverseSalesInvoice(c, (req.params as { id: string }).id, b.reason, b.madeBy, b.approvedBy);
  }));
  app.get('/api/engine/day-book', (req) => run((c) => {
    const q = parse(z.object({ from: isoDate, to: isoDate }), req.query);
    return engineDayBook(c, q.from, q.to);
  }));
  app.get('/api/engine/trial-balance', (req) => run((c) => engineTrialBalance(c, parse(z.object({ asOf: isoDate }), req.query).asOf)));
  // S10 Party Details from P&C (R1, as on the voucher date). Registration type is not in P&C (P3): our copy, marked as ours.
  app.get('/api/engine/customers/:id/party-details', (req) => run(async (c) => {
    const id = (req.params as { id: string }).id;
    const { on } = parse(z.object({ on: isoDate }), req.query);
    const pc = await partyDetailsFromPc(c, id, on);
    const ours = await partySnapshot(c, id) as { buyer_registration_type?: string | null };
    return { ...pc, buyer_registration_type: ours.buyer_registration_type ?? null, registration_type_from: 'ours: P&C has no registration type (P3)' };
  }));
  app.get('/api/engine/customers/:id/ledger', (req) => run((c) => engineCustomerLedger(c, (req.params as { id: string }).id)));
  app.get('/api/engine/pc/own-companies', () => engine.ownCompanies());
  app.get('/api/engine/pc/parties', (req) => engine.parties(req.query as Record<string, string>));

  app.put('/api/engine-links', (req) =>
    asUser(req, (c, u) => {
      const b = parse(z.object({ kind: z.string(), localId: z.string(), engineId: z.string() }), req.body);
      return setLink(c, u, b.kind, b.localId, b.engineId);
    }));
  app.get('/api/sales-vouchers', (req) => run((c) => listSalesVouchers(c, (req.query as { stage?: string }).stage)));
  app.get('/api/sales-vouchers/:id', (req) => run((c) => getSalesVoucher(c, (req.params as { id: string }).id)));
  app.post('/api/sales-vouchers/:id/approve', (req) => asUser(req, (c, u) => approveSalesVoucher(c, u, (req.params as { id: string }).id)).then(withEngine));
  app.post('/api/sales-vouchers/:id/reject', (req) =>
    asUser(req, (c, u) => rejectSalesVoucher(c, u, (req.params as { id: string }).id, parse(z.object({ reason: z.string() }), req.body).reason)));

  // ---------------------------------------------------------------- other vouchers: SO, DN, receipt, journal, credit note (migration 0004)
  const ref = z.object({ type: z.enum(['quotation', 'sales_order', 'delivery_note', 'sales_invoice', 'agreement', 'link']), id: z.string().uuid().optional(), no: z.string() });
  const tallyVoucher = z.object({
    type: z.enum(['receipt', 'journal', 'credit_note', 'sales_order', 'delivery_note']), date: isoDate, voucherNo: z.string().optional(),
    debtorAccountId: z.string().uuid().optional(), narration: z.string().optional(),
    lines: z.array(z.object({
      side: z.enum(['Dr', 'Cr']), ledgerCode: z.string().optional(), debtorAccountId: z.string().uuid().optional(), amount: z.number(),
      bills: z.array(z.object({ type: z.enum(['new_ref', 'agst_ref', 'advance', 'on_account']), name: z.string().optional(), amount: z.number() })).optional(),
    })).optional(),
    items: z.array(z.object({ itemCode: z.string(), qty: z.number(), rate: z.number(), dueOn: isoDate.optional() })).optional(),
    orderVoucherId: z.string().uuid().optional(), salesLedgerCode: z.string().optional(), againstSalesInvoiceId: z.string().uuid().optional(), returnsLedgerCode: z.string().optional(),
    refs: z.array(ref).optional(),
    details: details.optional(),
    bankAllocations: z.array(z.object({
      lineNo: z.number().int(), transactionType: z.enum(['cheque_dd', 'e_fund_transfer', 'upi', 'others']), amount: z.number(),
      instrumentNo: z.string().optional(), instrumentDate: isoDate.optional(), bankName: z.string().optional(),
    })).optional(),
  });
  app.post('/api/vouchers', (req) =>
    asUser(req, async (c, u) => {
      const v = await recordVoucher(c, u, parse(tallyVoucher, req.body));
      return APPROVALS || v.stage !== 'submitted' ? v : approveVoucher(c, await autoApprover(c), v.id);
    }));
  app.get('/api/vouchers', (req) => run((c) => listVouchers(c, req.query as { type?: string; stage?: string; debtorAccountId?: string })));
  app.get('/api/vouchers/:id', (req) => run((c) => getVoucher(c, (req.params as { id: string }).id)));
  app.post('/api/vouchers/:id/approve', (req) => asUser(req, (c, u) => approveVoucher(c, u, (req.params as { id: string }).id)));
  app.post('/api/vouchers/:id/reject', (req) =>
    asUser(req, (c, u) => rejectVoucher(c, u, (req.params as { id: string }).id, parse(z.object({ reason: z.string() }), req.body).reason)));
  app.post('/api/debit-notes', (req) =>
    asUser(req, async (c, u) => {
      const d = await submitDebitNote(c, u, parse(z.object({
        date: isoDate, againstSalesInvoiceId: z.string().uuid(), salesLedgerCode: z.string(), taxableValue: z.number(), noteNo: z.string().optional(), narration: z.string().optional(), details: details.optional(),
      }), req.body));
      if (APPROVALS) return d;
      await approveSalesVoucher(c, await autoApprover(c), d.id);
      return { ...d, stage: 'posted' };
    }));
  app.get('/api/customers/:id/party-details', (req) => run((c) => partySnapshot(c, (req.params as { id: string }).id)));
  app.get('/api/customers/:id/pending-bills', (req) => run((c) => pendingBills(c, (req.params as { id: string }).id)));
  app.get('/api/reports/ledger-vouchers', (req) => run((c) => ledgerVouchers(c, req.query as { ledgerCode?: string; debtorAccountId?: string; from?: string; to?: string })));

  // ---------------------------------------------------------------- reports (readers)
  app.get('/api/reports/stock-item-vouchers', (req) => {
    const q = req.query as { item?: string; from?: string; to?: string };
    return run((c) => stockItemVouchers(c, q.item ?? '', q.from ?? '0001-01-01', q.to ?? '9999-12-31'));
  });
  app.get('/api/reports/day-book', (req) => {
    const q = parse(z.object({ from: isoDate, to: isoDate }), req.query);
    return run((c) => dayBook(c, q.from, q.to));
  });
  app.get('/api/reports/trial-balance', (req) => run((c) => trialBalance(c, (req.query as { asOf?: string }).asOf)));
  app.get('/api/reports/profit-and-loss', (req) => run((c) => profitAndLoss(c, (req.query as { asOf?: string }).asOf)));
  app.get('/api/reports/chart-of-accounts', () => run((c) => chartOfAccounts(c)));
  app.get('/api/voucher-types', () => run((c) => listVoucherTypes(c)));
  app.post('/api/voucher-types/:type/activate', (req) => run((c) => activateVoucherType(c, (req.params as { type: string }).type)));
  // Voucher Type Alteration > numbering (Event 001): Method, Starting Number, Width, Prefill, Restart / Prefix / Suffix rows
  app.get('/api/voucher-types/:code/numbering', (req) => run((c) => getVoucherNumbering(c, (req.params as { code: string }).code)));
  app.post('/api/voucher-types/:code/numbering', (req) =>
    run((c) => setVoucherNumbering(c, (req.params as { code: string }).code, parse(z.object({
      method: z.enum(['automatic', 'automatic_manual_override', 'manual', 'multi_user_auto', 'none']), behaviour: z.enum(['retain_original', 'renumber']),
      showUnusedNumbers: z.boolean(), preventDuplicates: z.boolean().optional(), startingNumber: z.number().int(), width: z.number().int(), prefillWithZero: z.boolean(),
      restart: z.array(z.object({ applicableFrom: isoDate, startingNumber: z.number().int(), periodicity: z.enum(['daily', 'weekly', 'monthly', 'yearly', 'never']) })),
      prefix: z.array(z.object({ applicableFrom: isoDate, particulars: z.string() })),
      suffix: z.array(z.object({ applicableFrom: isoDate, particulars: z.string() })),
    }), req.body))));
  // The shape tools/compare.py reads: {ledger: {group, balance (debit-positive)}}. Save it as 05_verification/runs/ours_tb.json.
  app.get('/api/reports/ledger-balances', (req) => run((c) => ledgerBalances(c, (req.query as { asOf?: string }).asOf)));
  app.get('/api/setup-status', () => run((c) => setupStatus(c)));
}
