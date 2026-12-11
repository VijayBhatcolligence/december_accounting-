// The use cases: the only place where contexts meet. No SQL here; each step calls the owner's service, all inside the
// one transaction of the request, so the deferred checks (Dr = Cr, open item per party line, totals) run at COMMIT.
import type { Tx } from '../../db/pool';
import { addDays } from '../../shared/money';
import * as core from '../core/core.service';
import * as gst from '../gst/gst.service';
import * as inv from '../inventory/inventory.service';
import { type Ctx, money, newId, paise, refuse } from '../kernel';
import * as pnc from '../pnc/pnc.service';
import * as rp from '../rp/rp.service';
import * as sales from '../sales/sales.service';

type Warning = { code: string; message: string };

// ------------------------------------------------------------------ company
export async function createCompany(c: Tx, user: string, b: {
  name: string; baseCurrency?: string; booksFrom: string; fiscalYearFrom: string; fiscalYearTo: string;
  address: pnc.AddressIn; gstin?: string | null; pan?: string | null; registrationType?: 'regular' | 'composition';
}) {
  const party = await pnc.createParty(c, { kind: 'organization', legalName: b.name, gstin: b.gstin, pan: b.pan, address: b.address });
  const companyId = newId();
  await core.createCompany(c, { companyId, partyId: party.partyId, name: b.name, baseCurrency: b.baseCurrency ?? 'INR', booksFrom: b.booksFrom, user });
  const x: Ctx = { c, companyId, user };
  const period = await core.openPeriod(x, b.fiscalYearFrom, b.fiscalYearTo);
  await inv.initCompany(x);
  const registration = b.gstin ? await gst.putRegistration(x, { gstin: b.gstin, registrationType: b.registrationType ?? 'regular', effectiveFrom: b.booksFrom }) : null;
  return { companyId, partyId: party.partyId, locationId: party.locationId, period, registration };
}

// ------------------------------------------------------------------ journal (manual) and reversal
export async function manualEntry(x: Ctx, b: { postingDate: string; narration?: string | null; idempotencyKey: string; lines: { accountId: string; partyId?: string | null; debit: number | string; credit: number | string; note?: string | null }[] }) {
  return core.post(x, {
    postingDate: b.postingDate, narration: b.narration, source: { context: 'core', docType: 'manual' }, idempotencyKey: b.idempotencyKey,
    lines: b.lines.map((l) => ({ accountId: l.accountId, partyId: l.partyId, debit: paise(l.debit), credit: paise(l.credit), note: l.note })),
  });
}

/** Reverse a manual entry. A document's entry is reversed by cancelling the document (so the document knows). */
export async function reverseEntry(x: Ctx, entryId: string, b: { postingDate: string; reason: string }) {
  const e = await core.getEntry(x, entryId);
  if (e.source.context !== 'core') throw refuse('REVERSE_THROUGH_DOCUMENT', `This entry belongs to a ${e.source.context} ${e.source.docType}: cancel that document`);
  const r = await core.reverse(x, entryId, b);
  await rp.onReversal(x, r.pairs, b.postingDate, e.currency, 'reversal', r.reversal.entryId);
  return r.reversal;
}

// ------------------------------------------------------------------ sales orders and delivery notes (pending)
async function orderLinePending(x: Ctx, orderLineId: string, exceptInvoiceId?: string) {
  const ol = await sales.getOrderLine(x, orderLineId);
  const delivered = (await inv.deliveredByOrderLine(x, [orderLineId])).get(orderLineId) ?? 0;
  const invoiced = (await sales.invoicedByOrderLine(x, [orderLineId], exceptInvoiceId)).get(orderLineId) ?? 0;
  return { line: ol, delivered, invoiced, pending: ol.qty - delivered - invoiced };
}

export async function createOrder(x: Ctx, b: { orderNo?: string | null; orderDate: string; partyId: string; narration?: string | null; lines: { itemId: string; qty: number; rate: number | string; salesAccountId?: string | null }[] }) {
  await pnc.getParty(x.c, b.partyId);
  for (const l of b.lines) await inv.getItem(x, l.itemId);
  const o = await sales.createOrder(x, { ...b, lines: b.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, ratePaise: paise(l.rate), salesAccountId: l.salesAccountId })) });
  return getOrder(x, o.orderId);
}

export async function getOrder(x: Ctx, orderId: string) {
  const o = await sales.getOrder(x, orderId);
  const ids = o.lines.map((l) => l.orderLineId);
  const del = await inv.deliveredByOrderLine(x, ids);
  const bil = await sales.invoicedByOrderLine(x, ids);
  return { ...o, lines: o.lines.map((l) => ({ ...l, delivered: del.get(l.orderLineId) ?? 0, invoiced: bil.get(l.orderLineId) ?? 0, pending: l.qty - (del.get(l.orderLineId) ?? 0) - (bil.get(l.orderLineId) ?? 0) })) };
}

export async function createDeliveryNote(x: Ctx, b: { date: string; partyId: string; dnNo?: string | null; narration?: string | null; lines: inv.DnLineIn[] }) {
  await pnc.getParty(x.c, b.partyId);
  const asked = new Map<string, number>();
  for (const l of b.lines) {
    await inv.getItem(x, l.itemId);
    if (l.salesAccountId) await incomeAccount(x, l.salesAccountId);
    if (l.orderLineId) {
      const p = await orderLinePending(x, l.orderLineId);
      if (p.line.partyId !== b.partyId || p.line.itemId !== l.itemId) throw refuse('ORDER_LINE_MISMATCH', `Order ${p.line.orderNo}: another party or item`, 409, 'orderLineId');
      const total = (asked.get(l.orderLineId) ?? 0) + l.qty;
      asked.set(l.orderLineId, total);
      if (total > p.pending) throw refuse('ORDER_QTY_EXCEEDED', `Order ${p.line.orderNo}: ${p.pending} pending, ${total} asked`);
    }
  }
  const dn = await inv.createDeliveryNote(x, b);
  return { ...(await getDeliveryNote(x, dn.deliveryNoteId)), warnings: dn.warnings };
}

export async function getDeliveryNote(x: Ctx, dnId: string) {
  const dn = await inv.getDeliveryNote(x, dnId);
  const bil = await sales.invoicedByDnLine(x, dn.lines.map((l) => l.dnLineId));
  return { ...dn, lines: dn.lines.map((l) => ({ ...l, invoiced: bil.get(l.dnLineId) ?? 0, pending: l.qty - (bil.get(l.dnLineId) ?? 0) })) };
}

// ------------------------------------------------------------------ the sales invoice
export interface InvoiceIn {
  invoiceDate: string; partyId: string; invoiceNo?: string | null; shipTo?: { partyId: string; locationId: string } | null; placeOfSupply?: string | null;
  creditDays?: number | null; narration?: string | null; terms?: sales.InvoiceDraft['terms'];
  lines: { itemId: string; qty: number; rate: number | string; salesAccountId: string; gstRate?: number | null; orderLineId?: string | null; deliveryNoteLineId?: string | null }[];
}

async function incomeAccount(x: Ctx, accountId: string) {
  const a = await core.getAccount(x, accountId);
  if (a.nature !== 'income' || a.subledger !== 'none') throw refuse('NOT_A_SALES_ACCOUNT', `"${a.name}" is not an income account`, 409, 'salesAccountId');
  return a;
}

/** Everything the invoice will be, without saving: the lines with GST, the entry Core will post, the bill R&P will open,
 *  and the warnings. The "filled from an event" path shows exactly this. */
export async function prepareInvoice(x: Ctx, b: InvoiceIn, exceptInvoiceId?: string) {
  const party = await pnc.getParty(x.c, b.partyId);
  const pl = await core.getPartyLedger(x, b.partyId);
  if (!pl?.receivableAccountId) throw refuse('NO_PARTY_LEDGER', 'This party has no receivable account in our books: create the customer first (T12)', 409, 'partyId');
  const reg = await gst.registrationOn(x, b.invoiceDate);
  if (!reg) throw refuse('NO_GST_REGISTRATION', `The company has no GST registration on ${b.invoiceDate}`);
  const agreement = await sales.getAgreement(x, b.partyId);
  const creditDays = b.creditDays ?? agreement?.creditDays ?? 0;

  let shipTo: { party: pnc.Party; loc: pnc.Location } | null = null;
  if (b.shipTo) {
    const sp = await pnc.getParty(x.c, b.shipTo.partyId);
    const loc = sp.locations.find((l) => l.locationId === b.shipTo!.locationId);
    if (!loc) throw refuse('LOCATION_NOT_OF_PARTY', 'The ship-to address is not one of that party\'s addresses', 409, 'shipTo.locationId');
    shipTo = { party: sp, loc };
  }
  // Place of supply: the invoice decides (D-PC-13); default the ship-to state, else the buyer's address state.
  const pos = b.placeOfSupply ?? shipTo?.loc.stateCode ?? party.locations[0]?.stateCode;
  if (!pos) throw refuse('PLACE_OF_SUPPLY_MISSING', 'No place of supply: give one or an address with a state', 400, 'placeOfSupply');
  const supply: 'intra' | 'inter' = pos === reg.stateCode ? 'intra' : 'inter';

  const orderAsked = new Map<string, number>();
  const dnAsked = new Map<string, number>();
  const raw: Parameters<typeof sales.computeLines>[1] = [];
  for (const [k, l] of b.lines.entries()) {
    const item = await inv.getItem(x, l.itemId);
    await incomeAccount(x, l.salesAccountId);
    const gstRate = l.gstRate ?? item.gstRate;
    if (gstRate === null || gstRate === undefined) throw refuse('TAX_RATE_MISSING', `Line ${k + 1}: "${item.name}" has no GST rate`, 409, `lines.${k}.gstRate`);
    if (l.orderLineId) {
      const p = await orderLinePending(x, l.orderLineId, exceptInvoiceId);
      if (p.line.partyId !== b.partyId || p.line.itemId !== l.itemId) throw refuse('ORDER_LINE_MISMATCH', `Order ${p.line.orderNo}: another party or item`, 409, `lines.${k}.orderLineId`);
      const total = (orderAsked.get(l.orderLineId) ?? 0) + l.qty;
      orderAsked.set(l.orderLineId, total);
      if (!l.deliveryNoteLineId && total > p.pending) throw refuse('ORDER_QTY_EXCEEDED', `Order ${p.line.orderNo}: ${p.pending} pending, ${total} asked (Tally behaviour to verify)`);
    }
    if (l.deliveryNoteLineId) {
      const d = await inv.getDnLine(x, l.deliveryNoteLineId);
      if (d.partyId !== b.partyId || d.itemId !== l.itemId) throw refuse('DELIVERY_NOTE_MISMATCH', `Delivery note ${d.dnNo}: another party or item`, 409, `lines.${k}.deliveryNoteLineId`);
      const done = (await sales.invoicedByDnLine(x, [d.dnLineId], exceptInvoiceId)).get(d.dnLineId) ?? 0;
      const total = (dnAsked.get(d.dnLineId) ?? 0) + l.qty;
      dnAsked.set(d.dnLineId, total);
      if (total > d.qty - done) throw refuse('DELIVERY_NOTE_QTY_EXCEEDED', `Delivery note ${d.dnNo}: ${d.qty - done} not yet invoiced, ${total} asked`);
    }
    raw.push({ itemId: l.itemId, qty: l.qty, ratePaise: paise(l.rate), salesAccountId: l.salesAccountId, hsnSac: item.hsnSac, gstRate, orderLineId: l.orderLineId ?? null, dnLineId: l.deliveryNoteLineId ?? null });
  }
  const lines = sales.computeLines(supply, raw);
  const t = sales.totals(lines);

  const setup = await sales.getPostingSetup(x);
  const need = supply === 'intra' ? [['cgst', setup.cgstAccountId, t.cgst], ['sgst', setup.sgstAccountId, t.sgst]] as const : [['igst', setup.igstAccountId, t.igst]] as const;
  const entry: core.LineIn[] = [{ accountId: pl.receivableAccountId, partyId: b.partyId, debit: t.grand, credit: 0 }];
  const bySales = new Map<string, number>();
  for (const l of lines) bySales.set(l.salesAccountId, (bySales.get(l.salesAccountId) ?? 0) + l.taxablePaise);
  for (const [acc, amt] of bySales) entry.push({ accountId: acc, debit: 0, credit: amt });
  for (const [kind, acc, amt] of need) {
    if (amt === 0) continue;
    if (!acc) throw refuse('TAX_ACCOUNT_MISSING', `No ${kind.toUpperCase()} account in the sales posting setup`);
    entry.push({ accountId: acc, debit: 0, credit: amt });
  }

  const warnings: Warning[] = [];
  if (agreement?.creditLimitPaise !== null && agreement?.creditLimitPaise !== undefined) {
    const bal = await core.partyBalance(x, b.partyId, pl.receivableAccountId);
    if (bal.balancePaise + t.grand > agreement.creditLimitPaise) {
      warnings.push({ code: 'CREDIT_LIMIT_EXCEEDED', message: `Balance ${bal.balance} + this invoice ${money(t.grand)} exceeds the credit limit ${agreement.creditLimit} (Tally behaviour V-29 to verify)` });
    }
  }
  const draft: sales.InvoiceDraft = {
    invoiceNo: b.invoiceNo ?? null, invoiceDate: b.invoiceDate, partyId: b.partyId, shipToPartyId: b.shipTo?.partyId ?? null, shipToLocationId: b.shipTo?.locationId ?? null,
    placeOfSupply: pos, supply, creditDays, dueDate: addDays(b.invoiceDate, creditDays), narration: b.narration ?? null, lines, terms: b.terms ?? null,
  };
  return { draft, totals: t, entry, party, shipTo, receivableAccountId: pl.receivableAccountId, billWise: pl.billWise, warnings };
}

const show = (p: Awaited<ReturnType<typeof prepareInvoice>>) => ({
  invoiceDate: p.draft.invoiceDate, partyId: p.draft.partyId, placeOfSupply: p.draft.placeOfSupply, supply: p.draft.supply, creditDays: p.draft.creditDays, dueDate: p.draft.dueDate,
  lines: p.draft.lines.map((l, k) => ({ lineNo: k + 1, itemId: l.itemId, qty: l.qty, rate: money(l.ratePaise), taxable: money(l.taxablePaise), gstRate: l.gstRate, hsnSac: l.hsnSac, cgst: money(l.cgstPaise), sgst: money(l.sgstPaise), igst: money(l.igstPaise), salesAccountId: l.salesAccountId })),
  taxableTotal: money(p.totals.taxable), cgstTotal: money(p.totals.cgst), sgstTotal: money(p.totals.sgst), igstTotal: money(p.totals.igst), grandTotal: money(p.totals.grand),
  proposedEntry: p.entry.map((l) => ({ accountId: l.accountId, partyId: l.partyId ?? null, debit: money(l.debit), credit: money(l.credit) })),
  bill: p.billWise ? { reference: p.draft.invoiceNo ?? '(next number)', amount: money(p.totals.grand), dueDate: p.draft.dueDate } : null,
  warnings: p.warnings,
});

export async function previewInvoice(x: Ctx, b: InvoiceIn) {
  return show(await prepareInvoice(x, b));
}

export async function createInvoice(x: Ctx, b: InvoiceIn & { post: boolean }) {
  const p = await prepareInvoice(x, b);
  const id = await sales.saveDraft(x, p.draft);
  if (!b.post) return { ...(await sales.getInvoice(x, id)), warnings: p.warnings };
  return postInvoice(x, id);
}

export async function replaceDraft(x: Ctx, invoiceId: string, b: InvoiceIn) {
  const cur = await sales.loadDraft(x, invoiceId);
  if (cur.status !== 'draft') throw refuse('INVOICE_POSTED', `A ${cur.status} invoice is not changed; cancel it and issue a new one`);
  const p = await prepareInvoice(x, b, invoiceId);
  await sales.saveDraft(x, p.draft, invoiceId);
  return { ...(await sales.getInvoice(x, invoiceId)), warnings: p.warnings };
}

const inputOf = (d: sales.InvoiceDraft): InvoiceIn => ({
  invoiceDate: d.invoiceDate, partyId: d.partyId, invoiceNo: d.invoiceNo, shipTo: d.shipToPartyId ? { partyId: d.shipToPartyId, locationId: d.shipToLocationId as string } : null,
  placeOfSupply: d.placeOfSupply, creditDays: d.creditDays, narration: d.narration, terms: d.terms,
  lines: d.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, rate: money(l.ratePaise), salesAccountId: l.salesAccountId, gstRate: l.gstRate, orderLineId: l.orderLineId, deliveryNoteLineId: l.dnLineId })),
});

/** Post a draft: number, Core entry, R&P bill with its due date, goods out (unless a delivery note moved them), snapshot. */
export async function postInvoice(x: Ctx, invoiceId: string) {
  const d = await sales.loadDraft(x, invoiceId);
  if (d.status !== 'draft') throw refuse('INVOICE_POSTED', `This invoice is already ${d.status}`);
  const p = await prepareInvoice(x, inputOf(d), invoiceId); // every check again, at posting
  await sales.saveDraft(x, p.draft, invoiceId);
  const invoiceNo = d.invoiceNo ?? (await sales.takeNumber(x, 'invoice'));
  const entry = await core.post(x, {
    postingDate: d.invoiceDate, documentDate: d.invoiceDate, narration: d.narration, source: { context: 'sales', docType: 'sales_invoice', docId: invoiceId },
    idempotencyKey: `sales:invoice:${invoiceId}`, lines: p.entry,
  });
  const partyLine = entry.lines.find((l) => l.partyId === d.partyId) as core.PostedLine;
  const co = await core.getCompany(x.c, x.companyId);
  const bill = p.billWise
    ? await rp.openItem(x, { line: partyLine, kind: 'bill', reference: invoiceNo, billDate: d.invoiceDate, dueDate: p.draft.dueDate, creditDays: p.draft.creditDays, sourceDocType: 'sales_invoice', sourceDocId: invoiceId, currency: co!.baseCurrency })
    : null;
  const goods = p.draft.lines.filter((l) => !l.dnLineId);
  const mv = goods.length
    ? await inv.issue(x, { date: d.invoiceDate, sourceContext: 'sales', sourceDocType: 'sales_invoice', sourceDocId: invoiceId, lines: goods.map((l) => ({ itemId: l.itemId, qty: l.qty })) })
    : null;
  await sales.markPosted(x, invoiceId, { invoiceNo, entryId: entry.entryId, openItemId: bill?.openItemId ?? null, movementId: mv?.movementId ?? null });
  const bl = p.party.locations[0];
  await sales.writeDocumentParty(x, invoiceId, {
    billTo: { partyId: p.party.partyId, name: p.party.legalName, address: bl?.lines ?? [], state: bl?.stateCode ?? null, postalCode: bl?.postalCode ?? null, gstin: p.party.gstin },
    shipTo: p.shipTo ? { partyId: p.shipTo.party.partyId, locationId: p.shipTo.loc.locationId, name: p.shipTo.party.legalName, address: p.shipTo.loc.lines, state: p.shipTo.loc.stateCode, postalCode: p.shipTo.loc.postalCode, gstin: p.shipTo.party.gstin } : null,
    placeOfSupply: p.draft.placeOfSupply,
  });
  return { ...(await sales.getInvoice(x, invoiceId)), warnings: [...p.warnings, ...(mv?.warnings ?? [])] };
}

/** Cancel: Core reverses the entry, R&P settles the bill with the reversal, Inventory takes the goods back. */
export async function cancelInvoice(x: Ctx, invoiceId: string, b: { date: string; reason: string }) {
  const i = await sales.getInvoice(x, invoiceId);
  if (i.status !== 'posted') throw refuse('NOT_POSTED', `Only a posted invoice is cancelled (this one is ${i.status})`);
  const r = await core.reverse(x, i.entryId as string, { postingDate: b.date, reason: b.reason, source: { context: 'sales', docType: 'sales_invoice_cancel', docId: invoiceId } });
  await rp.onReversal(x, r.pairs, b.date, i.currency, 'sales_invoice_cancel', invoiceId);
  if (i.movementId) await inv.returnIssue(x, i.movementId, b.date, b.reason);
  await sales.markCancelled(x, invoiceId, { reversalEntryId: r.reversal.entryId, reason: b.reason });
  return sales.getInvoice(x, invoiceId);
}
