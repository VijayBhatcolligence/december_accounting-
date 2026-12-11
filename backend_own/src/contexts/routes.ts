// The neutral Backend 1.2 API (/v1), Q-12: accounting words, no Tally words; the app's adapter translates.
// Every route: parse with limits (Q-25 / S-11), one transaction, one company (x-company-id), one user (x-user).
// The contract is backend_own/design/BUILD_EV001.md §3.
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { tx } from '../db/pool';
import { AppError } from '../shared/errors';
import { isoDate, parse, z } from '../shared/http';
import * as uc from './app/usecases';
import * as core from './core/core.service';
import * as gst from './gst/gst.service';
import * as inv from './inventory/inventory.service';
import type { Ctx } from './kernel';
import * as pnc from './pnc/pnc.service';
import * as rp from './rp/rp.service';
import * as sales from './sales/sales.service';
import * as names from './tally/names.service';

// ------------------------------------------------------------------ input pieces, each with a limit
const id = z.string().uuid();
const text = (max = 200) => z.string().trim().min(1).max(max);
const optText = (max = 200) => z.string().trim().max(max).nullish();
const amount = z.union([z.number().finite().min(0).max(1e13), z.string().max(20).regex(/^\d{1,13}(\.\d{1,2})?$/, 'an amount like 5000.00')]);
const qty = z.number().finite().positive().max(1e9);
const gstCode = z.string().regex(/^\d{2}$/, 'a GST state code like 29');
const address = z.object({
  lines: z.array(text(120)).max(4).default([]), locality: optText(100), stateCode: gstCode, postalCode: z.string().regex(/^\d{6}$/).nullish(),
  country: z.string().regex(/^[A-Z]{2}$/).optional(),
});
const MAX_LINES = 200;
const params = <T extends z.ZodRawShape>(req: FastifyRequest, shape: T) => parse(z.object(shape), req.params);
const query = <T extends z.ZodRawShape>(req: FastifyRequest, shape: T) => parse(z.object(shape), req.query);

function userOf(req: FastifyRequest) {
  const u = req.headers['x-user'];
  if (typeof u !== 'string' || !/^[\w .@-]{1,60}$/.test(u)) throw new AppError('USER_REQUIRED', 'Header x-user (1-60 letters, digits, . @ - _) names who acts', 400);
  return u;
}

/** One transaction in the request's company. The company must exist. */
async function inCo<T>(req: FastifyRequest, fn: (x: Ctx) => Promise<T>) {
  const user = userOf(req);
  const companyId = req.headers['x-company-id'];
  if (typeof companyId !== 'string' || !z.string().uuid().safeParse(companyId).success) throw new AppError('COMPANY_REQUIRED', 'Header x-company-id (a uuid) names the company', 400);
  return tx(async (c) => {
    if (!(await core.getCompany(c, companyId))) throw new AppError('NO_SUCH_COMPANY', `No company ${companyId}`, 404);
    return fn({ c, companyId, user });
  });
}

const invoiceBody = z.object({
  invoiceDate: isoDate, partyId: id, invoiceNo: optText(16), shipTo: z.object({ partyId: id, locationId: id }).nullish(), placeOfSupply: gstCode.nullish(),
  creditDays: z.number().int().min(0).max(3650).nullish(), narration: optText(500),
  terms: z.object({ orderRefs: optText(), paymentTerms: optText(), otherRefs: optText(), deliveryTerms: optText(), buyersDebitNoteNo: optText(50), buyersDebitNoteDate: isoDate.nullish() }).nullish(),
  lines: z.array(z.object({
    itemId: id, qty, rate: amount, salesAccountId: id, gstRate: z.number().min(0).max(100).nullish(), orderLineId: id.nullish(), deliveryNoteLineId: id.nullish(),
  })).min(1).max(MAX_LINES),
});

export async function registerV1(app: FastifyInstance) {
  // ---------------------------------------------------------------- Core Accounting
  app.post('/v1/core/companies', async (req, reply) => {
    const user = userOf(req);
    const b = parse(z.object({
      name: text(), baseCurrency: z.string().regex(/^[A-Z]{3}$/).optional(), booksFrom: isoDate, fiscalYearFrom: isoDate, fiscalYearTo: isoDate, address,
      gstin: z.string().max(15).nullish(), pan: z.string().max(10).nullish(), registrationType: z.enum(['regular', 'composition']).optional(),
    }), req.body);
    reply.status(201);
    return tx((c) => uc.createCompany(c, user, b));
  });
  app.get('/v1/core/companies', () => tx((c) => core.listCompanies(c)));
  app.get('/v1/core/companies/:id', (req) => tx(async (c) => (await core.getCompany(c, params(req, { id }).id)) ?? Promise.reject(new AppError('NO_SUCH_COMPANY', 'No such company', 404))));
  app.get('/v1/core/periods', (req) => inCo(req, (x) => core.listPeriods(x)));
  app.post('/v1/core/periods', (req) => inCo(req, (x) => { const b = parse(z.object({ startsOn: isoDate, endsOn: isoDate }), req.body); return core.openPeriod(x, b.startsOn, b.endsOn); }));
  app.post('/v1/core/periods/:id/close', (req) => inCo(req, (x) => core.setPeriodStatus(x, params(req, { id }).id, 'closed')));
  app.post('/v1/core/periods/:id/reopen', (req) => inCo(req, (x) => core.setPeriodStatus(x, params(req, { id }).id, 'open')));
  app.post('/v1/core/accounts', (req) => inCo(req, (x) => core.createAccount(x, parse(z.object({
    code: text(40), name: text(), nature: z.enum(['asset', 'liability', 'equity', 'income', 'expense']),
    controlKind: z.enum(['receivable', 'payable', 'customer_advance', 'vendor_advance']).nullish(), allowManual: z.boolean().optional(),
  }), req.body))));
  app.get('/v1/core/accounts', (req) => inCo(req, (x) => core.listAccounts(x)));
  app.post('/v1/core/party-ledgers', (req) => inCo(req, async (x) => {
    const b = parse(z.object({ partyId: id, receivableAccountId: id.nullish(), payableAccountId: id.nullish(), billWise: z.boolean().default(true), currency: z.string().regex(/^[A-Z]{3}$/).optional() }), req.body);
    await pnc.getParty(x.c, b.partyId);
    return core.putPartyLedger(x, b);
  }));
  app.get('/v1/core/party-ledgers/:partyId', (req) => inCo(req, async (x) => (await core.getPartyLedger(x, params(req, { partyId: id }).partyId)) ?? Promise.reject(new AppError('NOT_FOUND', 'No party ledger', 404))));
  app.post('/v1/core/entries', (req) => inCo(req, (x) => uc.manualEntry(x, parse(z.object({
    postingDate: isoDate, narration: optText(500), idempotencyKey: text(200),
    lines: z.array(z.object({ accountId: id, partyId: id.nullish(), debit: amount.default(0), credit: amount.default(0), note: optText(500) })).min(2).max(MAX_LINES),
  }), req.body))));
  app.get('/v1/core/entries/:id', (req) => inCo(req, (x) => core.getEntry(x, params(req, { id }).id)));
  app.get('/v1/core/entries', (req) => inCo(req, (x) => core.entriesOfSource(x, query(req, { sourceDocId: id }).sourceDocId)));
  app.post('/v1/core/entries/:id/reverse', (req) => inCo(req, (x) => uc.reverseEntry(x, params(req, { id }).id, parse(z.object({ postingDate: isoDate, reason: text() }), req.body))));
  app.get('/v1/core/trial-balance', (req) => inCo(req, (x) => core.trialBalance(x, query(req, { asOf: isoDate.optional() }).asOf)));
  app.get('/v1/core/party-balance', (req) => inCo(req, async (x) => {
    const q = query(req, { partyId: id, accountId: id });
    const { balancePaise: _p, ...rest } = await core.partyBalance(x, q.partyId, q.accountId);
    return rest;
  }));

  // ---------------------------------------------------------------- P&C
  app.post('/v1/pc/parties', async (req, reply) => {
    userOf(req);
    const b = parse(z.object({ kind: z.enum(['organization', 'person']).default('organization'), legalName: text(), gstin: z.string().max(15).nullish(), pan: z.string().max(10).nullish(), address }), req.body);
    reply.status(201);
    return tx((c) => pnc.createParty(c, b));
  });
  app.get('/v1/pc/parties/:id', (req) => tx((c) => pnc.getParty(c, params(req, { id }).id)));
  app.post('/v1/pc/parties/:id/locations', (req) => { userOf(req); const b = parse(z.object({ name: text(100), address }), req.body); return tx((c) => pnc.addLocation(c, params(req, { id }).id, b.name, b.address)); });

  // ---------------------------------------------------------------- Receivables & Payables
  app.get('/v1/rp/open-items', (req) => inCo(req, (x) => {
    const q = query(req, { partyId: id.optional(), accountId: id.optional(), openOnly: z.enum(['true', 'false']).optional() });
    return rp.listItems(x, { partyId: q.partyId, accountId: q.accountId, openOnly: q.openOnly === 'true' }).then((r) => r.map(({ openPaise: _p, ...i }) => i));
  }));
  app.post('/v1/rp/open-items/:id/due-date', (req) => inCo(req, async (x) => {
    const b = parse(z.object({ dueDate: isoDate, reason: text() }), req.body);
    const { openPaise: _p, ...i } = await rp.changeDueDate(x, params(req, { id }).id, b.dueDate, b.reason);
    return i;
  }));
  app.get('/v1/rp/settlements', (req) => inCo(req, (x) => rp.listSettlements(x, query(req, { openItemId: id }).openItemId)));

  // ---------------------------------------------------------------- GST compliance
  app.put('/v1/gst/registration', (req) => inCo(req, (x) => gst.putRegistration(x, parse(z.object({ gstin: z.string().max(15), registrationType: z.enum(['regular', 'composition']), effectiveFrom: isoDate }), req.body))));
  const partB = z.object({
    vehicleNo: z.string().regex(/^[A-Z0-9]{4,15}$/).nullish(), mode: z.enum(['road', 'rail', 'air', 'ship']), vehicleType: z.enum(['regular', 'over_dimensional']).nullish(),
    transportDocNo: optText(50), transportDocDate: isoDate.nullish(), fromPlace: optText(100),
  });
  app.post('/v1/gst/eway-bills', async (req, reply) => {
    const r = await inCo(req, (x) => gst.createEwayBill(x, parse(z.object({
      ewayBillNo: z.string().regex(/^\d{12}$/), generatedAt: z.string().datetime({ offset: true }), validUntil: z.string().datetime({ offset: true }).nullish(),
      documentKind: z.enum(['sales_invoice', 'delivery_note']), documentId: id, docType: z.enum(['tax_invoice', 'bill_of_supply', 'delivery_challan', 'other']),
      subType: z.enum(['supply', 'export', 'job_work', 'others']), fromGstin: text(15), toGstin: text(15), fromPlace: optText(100), fromPin: z.string().regex(/^\d{6}$/).nullish(),
      toPlace: optText(100), toPin: z.string().regex(/^\d{6}$/).nullish(), value: amount, distanceKm: z.number().int().min(0).max(5000).nullish(), shipmentId: id.nullish(), partB: partB.nullish(),
    }), req.body)));
    reply.status(201);
    return r;
  });
  app.post('/v1/gst/eway-bills/:id/part-b', (req) => inCo(req, (x) => gst.updatePartB(x, params(req, { id }).id, parse(partB.extend({ reason: text() }), req.body))));
  app.post('/v1/gst/eway-bills/:id/cancel', (req) => inCo(req, (x) => gst.cancelEwayBill(x, params(req, { id }).id, parse(z.object({ reason: text() }), req.body).reason)));
  app.get('/v1/gst/eway-bills/:id', (req) => inCo(req, (x) => gst.getEwayBill(x, params(req, { id }).id)));

  // ---------------------------------------------------------------- Inventory
  app.post('/v1/inventory/units', (req) => inCo(req, (x) => inv.createUnit(x, parse(z.object({ symbol: text(20), name: text(100), uqc: optText(10), decimals: z.number().int().min(0).max(3).optional() }), req.body))));
  app.post('/v1/inventory/items', (req) => inCo(req, (x) => inv.createItem(x, parse(z.object({
    name: text(), unitId: id, hsnSac: z.string().regex(/^\d{4,8}$/).nullish(), gstRate: z.number().min(0).max(100).nullish(), standardCost: z.number().min(0).max(1e13).nullish(),
  }), req.body))));
  app.get('/v1/inventory/items', (req) => inCo(req, (x) => inv.listItems(x)));
  app.get('/v1/inventory/stock', (req) => inCo(req, async (x) => { const { valuePaise: _v, ...h } = await inv.onHand(x, query(req, { itemId: id }).itemId); return h; }));
  app.get('/v1/inventory/settings', (req) => inCo(req, (x) => inv.getSettings(x)));
  app.put('/v1/inventory/settings', (req) => inCo(req, (x) => inv.putSettings(x, parse(z.object({
    stockMethod: z.enum(['periodic', 'perpetual']), costMethod: z.enum(['weighted_average', 'standard']).default('weighted_average'),
    inventoryAccountId: id.nullish().transform((v) => v ?? null), cogsAccountId: id.nullish().transform((v) => v ?? null),
  }), req.body))));
  app.post('/v1/inventory/movements', (req) => inCo(req, (x) => inv.receive(x, parse(z.object({
    kind: z.enum(['opening', 'receipt']), date: isoDate, lines: z.array(z.object({ itemId: id, qty, unitCost: z.number().min(0).max(1e13).nullish() })).min(1).max(MAX_LINES),
  }), req.body))));
  app.put('/v1/inventory/number-series/delivery-note', (req) => inCo(req, async (x) => {
    const b = parse(z.object({ prefix: z.string().max(20), suffix: z.string().max(20).optional(), nextNumber: z.number().int().positive(), width: z.number().int().min(1).max(9) }), req.body);
    await inv.putDnSeries(x, b);
    return b;
  }));
  app.post('/v1/inventory/delivery-notes', (req) => inCo(req, (x) => uc.createDeliveryNote(x, parse(z.object({
    date: isoDate, partyId: id, dnNo: optText(50), narration: optText(500),
    lines: z.array(z.object({ itemId: id, qty, rate: amount, salesAccountId: id.nullish(), orderLineId: id.nullish() })).min(1).max(MAX_LINES),
  }), req.body))));
  app.get('/v1/inventory/delivery-notes/:id', (req) => inCo(req, (x) => uc.getDeliveryNote(x, params(req, { id }).id)));
  app.post('/v1/inventory/shipments', (req) => inCo(req, (x) => inv.createShipment(x, parse(z.object({
    date: isoDate, dispatchDocNo: optText(50), dispatchedThrough: optText(100), destination: optText(100), carrierPartyId: id.nullish(), carrierName: optText(),
    transporterId: optText(15), lrNo: optText(50), lrDate: isoDate.nullish(), mode: z.enum(['road', 'rail', 'air', 'ship']).nullish(),
    vehicleNo: z.string().regex(/^[A-Z0-9]{4,15}$/).nullish(), vehicleType: z.enum(['regular', 'over_dimensional']).nullish(), fromLocationId: id.nullish(), toLocationId: id.nullish(),
    documents: z.array(z.object({ kind: z.enum(['sales_invoice', 'delivery_note']), id })).max(20).default([]),
  }), req.body))));
  app.get('/v1/inventory/shipments/:id', (req) => inCo(req, (x) => inv.getShipment(x, params(req, { id }).id)));

  // ---------------------------------------------------------------- Sales
  app.put('/v1/sales/customer-agreements/:partyId', (req) => inCo(req, async (x) => {
    const p = params(req, { partyId: id }).partyId;
    await pnc.getParty(x.c, p);
    return sales.putAgreement(x, p, parse(z.object({ creditDays: z.number().int().min(0).max(3650), creditLimit: z.number().min(0).max(1e13).nullish(), currency: z.string().regex(/^[A-Z]{3}$/).optional() }), req.body));
  }));
  app.get('/v1/sales/customer-agreements/:partyId', (req) => inCo(req, async (x) => (await sales.getAgreement(x, params(req, { partyId: id }).partyId)) ?? Promise.reject(new AppError('NOT_FOUND', 'No agreement', 404))));
  app.put('/v1/sales/posting-setup', (req) => inCo(req, (x) => sales.putPostingSetup(x, parse(z.object({ cgstAccountId: id.nullish(), sgstAccountId: id.nullish(), igstAccountId: id.nullish() }), req.body))));
  app.post('/v1/sales/number-series', (req) => inCo(req, (x) => sales.putSeries(x, parse(z.object({
    docKind: z.enum(['invoice', 'order']), prefix: z.string().max(20), suffix: z.string().max(20).optional(), nextNumber: z.number().int().positive(), width: z.number().int().min(1).max(9),
  }), req.body))));
  app.post('/v1/sales/orders', (req) => inCo(req, (x) => uc.createOrder(x, parse(z.object({
    orderDate: isoDate, partyId: id, orderNo: optText(50), narration: optText(500),
    lines: z.array(z.object({ itemId: id, qty, rate: amount, salesAccountId: id.nullish() })).min(1).max(MAX_LINES),
  }), req.body))));
  app.get('/v1/sales/orders/:id', (req) => inCo(req, (x) => uc.getOrder(x, params(req, { id }).id)));
  app.post('/v1/sales/invoices/preview', (req) => inCo(req, (x) => uc.previewInvoice(x, parse(invoiceBody, req.body))));
  app.post('/v1/sales/invoices', (req) => inCo(req, (x) => uc.createInvoice(x, parse(invoiceBody.extend({ post: z.boolean() }), req.body))));
  app.put('/v1/sales/invoices/:id', (req) => inCo(req, (x) => uc.replaceDraft(x, params(req, { id }).id, parse(invoiceBody, req.body))));
  app.post('/v1/sales/invoices/:id/post', (req) => inCo(req, (x) => uc.postInvoice(x, params(req, { id }).id)));
  app.post('/v1/sales/invoices/:id/discard', (req) => inCo(req, async (x) => { const i = params(req, { id }).id; await sales.discard(x, i); return sales.getInvoice(x, i); }));
  app.post('/v1/sales/invoices/:id/cancel', (req) => inCo(req, (x) => uc.cancelInvoice(x, params(req, { id }).id, parse(z.object({ date: isoDate, reason: text() }), req.body))));
  app.get('/v1/sales/invoices/:id', (req) => inCo(req, (x) => sales.getInvoice(x, params(req, { id }).id)));
  app.get('/v1/sales/invoices', (req) => inCo(req, (x) => sales.listInvoices(x, query(req, { status: z.enum(['draft', 'posted', 'cancelled', 'discarded']).optional() }).status)));

  // ---------------------------------------------------------------- Tally names (the adapter's dictionary)
  app.put('/v1/tally/account-names/:accountId', (req) => inCo(req, (x) => names.putAccountName(x, params(req, { accountId: id }).accountId, parse(z.object({ name: text(), group: text(100) }), req.body))));
  app.put('/v1/tally/party-ledger-names', (req) => inCo(req, (x) => names.putPartyLedgerName(x, parse(z.object({ partyId: id, accountId: id, name: text(), group: text(100) }), req.body))));
  app.get('/v1/tally/names', (req) => inCo(req, (x) => names.listNames(x)));
}
