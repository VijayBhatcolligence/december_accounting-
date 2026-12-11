// ENGINE · the thin adapter between our Tally screens and Aryan's engine.
// Our screens keep their words (company, ledger, party, voucher); this file turns them into the engine's ids and calls:
//   our company        → P&C own company (by its GSTIN) → the engine book whose own_party_id it is
//   our customer       → P&C party (customers of our company, found by GSTIN)
//   our ledger         → engine account (by name; tally.engine_link overrides)
//   our sales invoice  → a billing document (8-Dec): POST /accounting-billing/documents (draft) → GET …/preview →
//                        POST …/approve (the engine takes the number and posts the entry, all or nothing)
//   our item / GST rate → engine item (by name) / tax code (by rate)
// Nothing here is stored: the engine is the record. What we learn from the engine is read again when needed
// (an entry by our source_key), and the last answer per voucher is kept in memory only, for the screen (Aryan, 7-Dec:
// "keep any temporary state in memory"). Anything the engine or P&C cannot take is named, never guessed.
import { type Tx } from '../../db/pool';
import { AppError } from '../../shared/errors';
import { requireCompany } from '../company/company.service';
import { getCustomer } from '../parties/parties.service';
import { readDetail } from '../vouchers/document_detail';
import { buildSalesEntry, listLinks } from './entry';
import { ENGINE_ISSUE_GOODS } from '../../config';
import { engine, type BillingDocument, type BillingDocumentIn, type BillingLine, type EngineAccount, type EngineBook, type EngineLine, type InventoryItem, type TaxCode } from './client';

const norm = (s: string) => s.toLowerCase().replace(/[–—-]/g, '-').replace(/\s+/g, ' ').trim();
const money = (s: string | number) => Number(s).toFixed(2);
/** P&C's "as on" date when no voucher date applies (status, ledger screen): today. */
const today = () => new Date().toISOString().slice(0, 10);

export type Unresolved = { what: string; ours: string; owner: 'engine' | 'P&C'; why: string };

/** Our company's engine book, through P&C. */
/** on = the voucher date: P&C answers "as on" that date (Shivaprasad, 8-Dec: add ?on=<invoice date> on all 3 routes). */
export async function resolveBook(c: Tx, on: string = today()) {
  const co = await requireCompany(c);
  const links = await listLinks(c);
  const linked = links.find((l) => l.kind === 'book' && l.local_id === co.bookId)?.engine_id;
  const books = await engine.books();
  if (linked) {
    const b = books.find((x) => x.book_id === linked);
    if (!b) throw new AppError('ENGINE_BOOK_NOT_FOUND', `The linked engine book ${linked} is not in the engine`, 409);
    return { co, book: b, ownPartyId: b.own_party_id, how: 'linked' as const };
  }
  const own = await engine.ownCompanies(on);
  const gstin = co.branch?.gstin ?? null;
  const match = own.find((o) => gstin && [o, ...o.branches].some((p) => p.identifiers.some((i) => i.scheme_code === 'IN_GST' && i.value === gstin)))
    ?? own.find((o) => o.legal_name && norm(o.legal_name) === norm(co.name));
  if (!match) throw new AppError('PC_OWN_COMPANY_NOT_FOUND', `P&C has no own company with GSTIN ${gstin ?? '(none)'} or the name "${co.name}". P&C has no create route yet (C4), so our company cannot be written there`, 409);
  const book = books.find((b) => b.own_party_id === match.party_id);
  if (!book) throw new AppError('ENGINE_NO_BOOK', `P&C knows ${match.legal_name}, but the engine has no book for it: open one (Company Creation)`, 409);
  return { co, book, ownPartyId: match.party_id, ownCompany: match, how: gstin ? ('gstin' as const) : ('name' as const) };
}

/** Our customer's P&C party: the customers of our company, searched by GSTIN (then by name). */
export async function resolveCustomer(c: Tx, debtorAccountId: string, ownPartyId: string, on: string = today()) {
  const links = await listLinks(c);
  const linked = links.find((l) => l.kind === 'counterparty' && l.local_id === debtorAccountId)?.engine_id;
  const cu = await getCustomer(c, debtorAccountId);
  if (linked) return { partyId: linked, customer: cu, how: 'linked' as const };
  if (cu.gstin) {
    const hits = await engine.parties({ relationship: 'customer', with_party_id: ownPartyId, search: cu.gstin, on });
    const h = hits.find((p) => p.gstins.some((g) => g.value === cu.gstin));
    if (h) return { partyId: h.party_id, customer: cu, how: 'gstin' as const, gstinState: h.gstins.find((g) => g.value === cu.gstin)?.gst_state_code ?? null };
  }
  const byName = await engine.parties({ relationship: 'customer', with_party_id: ownPartyId, search: cu.name, on });
  const n = byName.find((p) => p.legal_name && norm(p.legal_name) === norm(cu.name));
  if (n) return { partyId: n.party_id, customer: cu, how: 'name' as const };
  throw new AppError('PC_CUSTOMER_NOT_FOUND', `P&C has no customer of our company with GSTIN ${cu.gstin ?? '(none)'} or the name "${cu.name}". P&C has no create route yet (C4)`, 409);
}

/** Our ledger (by its name on the screen) → the engine account. */
export function accountFinder(accounts: EngineAccount[], links: { kind: string; local_id: string; engine_id: string }[]) {
  return (ourCode: string, ourName: string) => {
    const direct = accounts.find((a) => a.account_id === ourName); // our builder already put a linked engine id
    if (direct) return direct;
    const linked = links.find((l) => l.kind === 'account' && l.local_id === ourCode)?.engine_id;
    if (linked) return accounts.find((a) => a.account_id === linked) ?? null;
    return accounts.find((a) => norm(a.name) === norm(ourName)) ?? null;
  };
}

type Form = Awaited<ReturnType<typeof buildSalesEntry>>;

/** Our v0.1 form → the engine's v0.2 body, every id resolved, or the list of what could not be resolved. */
export async function salesInvoiceBody(c: Tx, id: string) {
  const form: Form = await buildSalesEntry(c, id);
  const inv = (await c.query("SELECT debtor_account_id, to_char(invoice_date, 'YYYY-MM-DD') AS on_date FROM fin.sales_invoice WHERE sales_invoice_id = $1", [id])).rows[0];
  const { book, ownPartyId } = await resolveBook(c, inv.on_date);
  const party = await resolveCustomer(c, inv.debtor_account_id, ownPartyId, inv.on_date);
  const accounts = await engine.accounts(book.book_id);
  const find = accountFinder(accounts, await listLinks(c));
  const missing: Unresolved[] = [];
  const facts = form.facts as Record<string, unknown>;
  const ourLines = form.lines as { account: string; side: 'debit' | 'credit'; amount: string; bill?: { reference: string; invoice_date: string; due_date: string } }[];
  const lines: EngineLine[] = ourLines.map((l, i) => {
    const a = find(i === 0 ? 'trade_receivables' : l.account, l.account);
    if (!a) missing.push({ what: `account for line ${i + 1}`, ours: l.account, owner: 'engine', why: 'no engine account with this name (and no link)' });
    return {
      account_id: a?.account_id ?? `<no engine account: ${l.account}>`,
      side: l.side,
      amount: money(l.amount),
      ...(i === 0 ? { subledger_party_id: party.partyId } : {}),
      counterparty_id: party.partyId, // the rule names the party on every line (counterparty_fact on lines 1–5)
      ...(l.bill ? { bill: { reference: l.bill.reference, own_date: l.bill.invoice_date, due_date: l.bill.due_date } } : {}),
    };
  });
  const incomeLines = lines.slice(1).filter((_, i) => !['output cgst', 'output sgst', 'output igst'].includes(norm(ourLines[i + 1].account)));
  if (incomeLines.length > 1) missing.push({ what: 'income parts', ours: `${incomeLines.length} income ledgers`, owner: 'engine', why: 'an invoice with more than one income ledger needs facts.income_parts with each part\'s tax; not built in our adapter yet (Event 002)' });
  const header = {
    book_id: book.book_id,
    entry_date: form.entry_date,
    source_app: form.source_app,
    source_key: form.source_key,
    source_doc_type: form.source_doc_type,
    source_doc_no: form.source_doc_no,
    source_refs: form.source_refs,
    event_type: form.event_type,
    rule_version: 2, // the approved version today (GET /rules/invoice_approved → version 2); read again before sending
    made_by: form.made_by ?? 'tally_maker.unknown',
    // Tally has no approval step; the engine demands two different people (maker_is_checker). With approvals off our core
    // records the system user 'auto' as the approver, so the engine gets the same. GAP E-G1.
    approved_by: form.approved_by ?? 'tally_maker.auto',
    narration: ((form.app_extras as { app?: { narration?: string } }).app?.narration || null), // our own data; never sent as app_extras
    facts: {
      ...facts,
      counterparty_id: party.partyId,
      ...(party.customer.gstin ? { counterparty_gstin: party.customer.gstin } : {}),
    },
  };
  return { header, lines, missing, book, ownPartyId, partyId: party.partyId, accounts, form };
}

// The last answer per voucher, for the screen only (memory, as Aryan asked).
const lastAnswer = new Map<string, { at: string; status: number; code: string | null; reason: string | null; journalEntryId: string | null; documentId: string | null; number: string | null }>();
export const engineAnswerOf = (id: string) => lastAnswer.get(id) ?? null;

type OurItem = { item: string; hsn: string | null; quantity: string; unit: string | null; rate: string; discount: string; amount: string; gst_rate: { cgst: string; sgst: string; igst: string }; godown: string | null; batch: string | null };
type OurLedgerLine = { ledger: string; sac: string | null; amount: string; gst_rate: { cgst: string; sgst: string; igst: string } };

/** Our posted sales voucher → the engine's billing document (no app_extras: every field in the document's or a line's details). */
export async function billingDocumentBody(c: Tx, id: string) {
  const b = await salesInvoiceBody(c, id); // ids resolved (book, P&C parties, accounts): the entry we expect, to compare
  const f = b.header.facts as Record<string, string>;
  const ours = b.form.app_extras as { sales: { items: OurItem[]; ledger_lines?: OurLedgerLine[]; credit_period: string }; app: { voucher_type: string; sales_ledger_picked: string; nature_of_transaction: string | null; narration: string; revision_no: number } };
  const [items, codes] = await Promise.all([engine.items(), engine.taxCodes()]);
  const missing = [...b.missing];
  const onDate = String(f.invoice_date);
  const codeFor = (rate: number, what: string) => {
    const ok = (t: TaxCode) => t.valid_from <= onDate && (!t.valid_until || t.valid_until >= onDate);
    const t = codes.find((x) => ok(x) && x.code === `GST${rate}`) ?? codes.find((x) => ok(x) && Number(x.components.find((k) => k.kind === 'igst')?.rate) === rate);
    if (!t) missing.push({ what: `tax code for ${what}`, ours: `GST ${rate}%`, owner: 'engine', why: 'no engine tax code with this rate (GET /accounting-tax/codes)' });
    return t?.tax_code_id ?? null;
  };
  const itemFor = (name: string) => {
    const it = items.find((x: InventoryItem) => norm(x.name) === norm(name));
    if (!it) missing.push({ what: 'engine item', ours: name, owner: 'engine', why: 'no engine item with this name (GET /accounting-inventory/items has no create route yet)' });
    return it ?? null;
  };
  // Tax per line from our voucher's rates; the last line takes the rounding so the lines add up to the voucher's own tax.
  const taxOf = (amount: number, r: { cgst: string; sgst: string; igst: string }): Record<string, string> => f.tax_type === 'igst'
    ? { igst: (amount * Number(r.igst) / 100).toFixed(2) } : { cgst: (amount * Number(r.cgst) / 100).toFixed(2), sgst: (amount * Number(r.sgst) / 100).toFixed(2) };
  const lines: BillingLine[] = [
    ...ours.sales.items.map((x) => {
      const it = itemFor(x.item);
      return {
        item_id: it?.item_id ?? null, quantity: x.quantity, rate: x.rate, taxable: money(x.amount), tax_code_id: codeFor(Number(x.gst_rate.igst), x.item),
        tax: taxOf(Number(x.amount), x.gst_rate), income_kind: (it?.kind === 'service' ? 'service' : 'goods') as 'goods' | 'service',
        details: { item: x.item, hsn: x.hsn, unit: x.unit, discount: x.discount, godown: x.godown, ...(x.batch ? { batch: x.batch } : {}), sales_ledger: ours.app.sales_ledger_picked },
      };
    }),
    ...(ours.sales.ledger_lines ?? []).map((x) => ({
      item_id: null, quantity: null, rate: null, taxable: money(x.amount), tax_code_id: codeFor(Number(x.gst_rate.igst), x.ledger),
      tax: taxOf(Number(x.amount), x.gst_rate), income_kind: 'service' as const, details: { ledger: x.ledger, sac: x.sac },
    })),
  ];
  for (const k of ['cgst', 'sgst', 'igst'] as const) {
    const want = Number(f[k] ?? 0), got = lines.reduce((a, l) => a + Number(l.tax[k] ?? 0), 0);
    const last = [...lines].reverse().find((l) => l.tax[k] !== undefined);
    if (last && Math.abs(want - got) > 0.001) last.tax[k] = (Number(last.tax[k]) + want - got).toFixed(2);
  }
  const detail = (await readDetail(c, 'sales_invoice', id)) as Record<string, unknown> | null;
  const kept = detail ? Object.fromEntries(Object.entries(detail).filter(([k, v]) => v !== null && v !== '' && /^(dispatch|eway|consignee|buyer|transport|vehicle|lr_|despatch)/.test(k))) : {};
  const doc: BillingDocumentIn = {
    book_id: b.book.book_id, kind: 'invoice', own_party_id: b.ownPartyId, counterparty_id: b.partyId,
    document_date: f.invoice_date, due_date: f.due_date ?? null, place_of_supply: f.place_of_supply ?? null,
    own_gstin: f.own_gstin ?? null, counterparty_gstin: f.counterparty_gstin ?? null,
    made_by: String(b.header.made_by), source_app: String(b.header.source_app),
    lines,
    details: {
      app_record_id: b.header.source_key, // our voucher's own id: how we find this document again (no source_key on documents)
      app_invoice_no: f.invoice_no, // the number our screen gave; the engine takes its own at approval (E7)
      voucher_type: ours.app.voucher_type, narration: ours.app.narration || null, credit_period: ours.sales.credit_period,
      ...(ours.app.nature_of_transaction ? { nature_of_transaction: ours.app.nature_of_transaction } : {}),
      ...((b.header.source_refs as unknown[])?.length ? { order_refs: b.header.source_refs } : {}),
      ...(Object.keys(kept).length ? { dispatch_and_eway: kept } : {}),
      revision_no: ours.app.revision_no,
    },
  };
  return { doc, expected: b.lines, accounts: b.accounts, missing, approvedBy: String(b.header.approved_by), header: b.header };
}

/** The engine's billing document for one of our vouchers, found by details.app_record_id (newest first, a page at a time). */
async function findDocument(bookId: string, recordId: string) {
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const p = await engine.documents({ book_id: bookId, kind: 'invoice', limit: 200, cursor });
    const d = p.documents.find((x) => String(x.details?.app_record_id ?? '').toLowerCase() === recordId.toLowerCase() && x.status !== 'cancelled')
      ?? p.documents.find((x) => String(x.details?.app_record_id ?? '').toLowerCase() === recordId.toLowerCase());
    if (d) return d;
    if (!p.next_cursor) return null;
    cursor = p.next_cursor;
  }
  return null;
}

/** Send one posted sales invoice: save it as a draft, read the engine's preview of its entry, approve it. Sent before: the same document. */
export async function sendSalesInvoice(c: Tx, id: string) {
  const inv = (await c.query('SELECT stage, document_type, invoice_no, original_sales_invoice_id FROM fin.sales_invoice WHERE sales_invoice_id = $1', [id])).rows[0];
  if (!inv) throw new AppError('NOT_FOUND', 'Sales voucher not found', 404);
  if (inv.document_type !== 'invoice') throw new AppError('NOT_IN_FORM_YET', 'Only the sales invoice (Event 001) goes to the engine so far', 409);
  if (inv.stage !== 'posted') throw new AppError('NOT_POSTED', `This voucher is ${inv.stage}; only a posted (accepted) invoice is sent`, 409);
  const b = await billingDocumentBody(c, id);
  if (b.missing.length) return { sent: false as const, invoiceNo: inv.invoice_no, missing: b.missing, body: b.doc };
  const calls: string[] = [];
  let doc = await findDocument(b.doc.book_id, inv.original_sales_invoice_id);
  calls.push('GET /accounting-billing/documents');
  if (doc && doc.status === 'approved') {
    const changed = sameMoney(doc, b.doc);
    if (changed.length) { // Tally's Alter after posting: an approved document never changes (E1)
      lastAnswer.set(id, { at: new Date().toISOString(), status: 409, code: 'document_already_approved', reason: changed.join('; '), journalEntryId: doc.journal_entry_id, documentId: doc.document_id, number: doc.number });
      return { sent: false as const, invoiceNo: inv.invoice_no, status: 409, code: 'document_already_approved', reason: `The engine approved ${doc.number} before; it does not change (${changed.join('; ')}). Cancel it and send again, or raise a credit or debit note (E1)`, meaning: 'not sent: changed after approval', document: doc, number: doc.number, entry: null, differences: changed, warnings: [], calls, body: b.doc };
    }
    lastAnswer.set(id, { at: new Date().toISOString(), status: 200, code: null, reason: null, journalEntryId: doc.journal_entry_id, documentId: doc.document_id, number: doc.number });
    const entry = doc.journal_entry_id ? await engine.entry(doc.journal_entry_id) : null;
    return { sent: true as const, invoiceNo: inv.invoice_no, status: 200, code: null, reason: null, meaning: 'sent before: the engine returned the approved document', document: doc, number: doc.number, entry, differences: [], warnings: [], calls, body: b.doc };
  }
  if (doc && doc.status === 'draft') {
    const r = await engine.replaceDraft(doc.document_id, { ...b.doc, version: doc.version });
    calls.push(`PUT /accounting-billing/documents/${doc.document_id}`);
    if (r.status >= 300) return refused(id, inv.invoice_no, r, calls, b.doc, null);
    doc = r.body;
  } else {
    const r = await engine.saveDocument(b.doc);
    calls.push('POST /accounting-billing/documents');
    if (r.status >= 300) return refused(id, inv.invoice_no, r, calls, b.doc, null);
    doc = r.body;
  }
  const pv = await engine.previewDocument(doc.document_id);
  calls.push(`GET /accounting-billing/documents/${doc.document_id}/preview`);
  const ruleLines = pv.status === 200 && pv.body.preview ? pv.body.preview.lines : null;
  const expected = b.expected.map((l, i) => (i === 0 && l.bill && pv.body?.number ? { ...l, bill: { ...l.bill, reference: pv.body.number } } : l));
  const differences = ruleLines ? compareLines(expected, ruleLines, b.accounts) : [`preview refused: ${pv.code} ${pv.reason}`];
  const a = await engine.approveDocument(doc.document_id, { approved_by: b.approvedBy, ...(ENGINE_ISSUE_GOODS ? { issue_goods: true } : {}) });
  calls.push(`POST /accounting-billing/documents/${doc.document_id}/approve`);
  if (a.status >= 300) return refused(id, inv.invoice_no, a, calls, b.doc, doc, differences);
  const entry = a.body.journal_entry_id ? await engine.entry(a.body.journal_entry_id) : null;
  calls.push(`GET /accounting-core/entries/${a.body.journal_entry_id}`);
  lastAnswer.set(id, { at: new Date().toISOString(), status: a.status, code: null, reason: null, journalEntryId: a.body.journal_entry_id, documentId: a.body.document_id, number: a.body.number });
  await c.query(`UPDATE fin.outbox SET published_at = coalesce(published_at, now()) WHERE aggregate_id = $1 AND event_type = 'engine.entry.invoice_approved'`, [id]);
  return {
    sent: true as const, invoiceNo: inv.invoice_no, status: 201, code: null, reason: null, meaning: 'approved by the engine: numbered and posted',
    document: a.body, number: a.body.number, numberDiffers: a.body.number !== inv.invoice_no, entry,
    ruleLines, warnings: pv.body?.preview?.warnings ?? [], differences, calls, body: b.doc,
  };
}

/** What differs in money or dates between an approved document and what we would send now. */
function sameMoney(d: BillingDocument, n: BillingDocumentIn) {
  const out: string[] = [];
  if (d.document_date !== n.document_date) out.push(`date ${d.document_date} → ${n.document_date}`);
  if ((d.due_date ?? null) !== (n.due_date ?? null)) out.push(`due date ${d.due_date} → ${n.due_date}`);
  if (d.counterparty_id !== n.counterparty_id) out.push('customer changed');
  const key = (l: BillingLine) => `${l.item_id ?? ''}|${Number(l.quantity ?? 0)}|${Number(l.rate ?? 0)}|${money(l.taxable)}|${['cgst', 'sgst', 'igst'].map((k) => money(l.tax[k] ?? 0)).join('/')}`;
  const a = d.lines.map(key).join(';'), b = n.lines.map(key).join(';');
  if (a !== b) out.push(`lines ${d.lines.map((l) => `${Number(l.quantity ?? 0)} × ${money(l.rate ?? 0)}`).join(', ')} → ${n.lines.map((l) => `${Number(l.quantity ?? 0)} × ${money(l.rate ?? 0)}`).join(', ')}`);
  return out;
}

function refused(id: string, invoiceNo: string, a: { status: number; code: string | null; reason: string | null }, calls: string[], body: unknown, doc: BillingDocument | null, differences: string[] = []) {
  lastAnswer.set(id, { at: new Date().toISOString(), status: a.status, code: a.code, reason: a.reason, journalEntryId: null, documentId: doc?.document_id ?? null, number: null });
  return { sent: true as const, invoiceNo, status: a.status, code: a.code, reason: a.reason, meaning: 'refused by the engine', document: doc, number: null, entry: null, differences, warnings: [], calls, body };
}

function compareLines(ours: EngineLine[], rule: EngineLine[], accounts: EngineAccount[]) {
  const name = (id: string) => accounts.find((a) => a.account_id === id)?.name ?? id;
  const out: string[] = [];
  if (ours.length !== rule.length) out.push(`we expect ${ours.length} lines, the engine makes ${rule.length}`);
  rule.forEach((r, i) => {
    const o = ours[i];
    if (!o) return out.push(`engine line ${i + 1} (${r.side} ${name(r.account_id)} ${r.amount}) is not in ours`);
    if (o.account_id !== r.account_id || o.side !== r.side || money(o.amount) !== money(r.amount))
      out.push(`line ${i + 1}: ours ${o.side} ${name(o.account_id)} ${money(o.amount)}, the engine ${r.side} ${name(r.account_id)} ${money(r.amount)}`);
  });
  return out;
}

/** What the engine holds for one of our invoices: its billing document (by our record id), and the entry it posted.
 *  An invoice sent before 8-Dec (straight to /entries) is still found by its source_key. */
export async function engineEntryOf(c: Tx, id: string) {
  const inv = (await c.query('SELECT original_sales_invoice_id, invoice_no FROM fin.sales_invoice WHERE sales_invoice_id = $1', [id])).rows[0];
  if (!inv) throw new AppError('NOT_FOUND', 'Sales voucher not found', 404);
  const { book } = await resolveBook(c);
  const doc = await findDocument(book.book_id, inv.original_sales_invoice_id);
  if (doc) {
    const entry = doc.journal_entry_id ? await engine.entry(doc.journal_entry_id) : null;
    return { invoiceNo: inv.invoice_no, found: !!entry, document: doc, number: doc.number, entry, code: null, last: engineAnswerOf(id) };
  }
  const a = await engine.bySourceKey(inv.original_sales_invoice_id);
  return { invoiceNo: inv.invoice_no, found: a.status === 200, document: null, number: null, entry: a.status === 200 ? a.body : null, code: a.code, last: engineAnswerOf(id) };
}

/** Tally's Cancel (X) → the engine cancels the document: its entry is reversed, its number kept. */
export async function reverseSalesInvoice(c: Tx, id: string, reason: string, madeBy: string, approvedBy: string) {
  const found = await engineEntryOf(c, id);
  if (found.document) {
    const a = await engine.cancelDocument(found.document.document_id, { reason, made_by: madeBy, approved_by: approvedBy });
    const reversal = a.status < 300 && a.body.reversal_entry_id ? await engine.entry(a.body.reversal_entry_id) : null;
    return { status: a.status < 300 ? 201 : a.status, code: a.code, reason: a.reason, document: a.status < 300 ? a.body : null, entry: reversal };
  }
  if (!found.entry) throw new AppError('ENGINE_ENTRY_NOT_FOUND', `The engine has no document or entry for ${found.invoiceNo}: nothing to cancel`, 409);
  const a = await engine.reverse(found.entry.journal_entry_id, { reason, made_by: madeBy, approved_by: approvedBy });
  return { status: a.status, code: a.code, reason: a.reason, document: null, entry: a.status === 201 ? a.body : null };
}

// ── reads: our report screens, from the engine ──────────────────────────────────────────────────────────────────
export async function engineDayBook(c: Tx, from: string, to: string) {
  const { book } = await resolveBook(c, to);
  const accounts = await engine.accounts(book.book_id);
  const page = await engine.dayBook(book.book_id, { from, to, limit: 200 });
  return { book, entries: page.entries, nextCursor: page.next_cursor, accounts: accounts.length };
}

export async function engineTrialBalance(c: Tx, asOf: string) {
  const { book } = await resolveBook(c, asOf);
  const tb = await engine.trialBalance(book.book_id, asOf);
  return { book, asOf, ...tb };
}

export async function engineCustomerLedger(c: Tx, debtorAccountId: string) {
  const { book, ownPartyId } = await resolveBook(c);
  const p = await resolveCustomer(c, debtorAccountId, ownPartyId);
  const tr = (await engine.accounts(book.book_id)).find((a) => a.control && a.subledger_type === 'party');
  if (!tr) throw new AppError('ENGINE_NO_CONTROL_ACCOUNT', 'The engine book has no control account for customers (Trade Receivables)', 409);
  const [ledger, open] = await Promise.all([engine.partyLedger(book.book_id, { account_id: tr.account_id, party_id: p.partyId }), engine.openItems(book.book_id, p.partyId)]);
  return { customer: p.customer.name, partyId: p.partyId, account: tr.name, ledger, openItems: open.items };
}

/** Engine status for the screen: is it set, does it answer, which book is ours. */
export async function engineStatus(c: Tx) {
  const out: Record<string, unknown> = {};
  try {
    const books = await engine.books();
    out.reachable = true;
    out.books = books.map((b: EngineBook) => ({ book_id: b.book_id, name: b.name, own_party_id: b.own_party_id }));
    try {
      const r = await resolveBook(c);
      out.ourBook = { book_id: r.book.book_id, name: r.book.name, how: r.how };
    } catch (e) { out.ourBook = { problem: (e as AppError).code, reason: (e as Error).message }; }
    const rule = await engine.rule('invoice_approved');
    out.rule = { event_type: rule.event_type, version: rule.version, facts: rule.facts.length };
  } catch (e) { out.reachable = false; out.problem = (e as AppError).code; out.reason = (e as Error).message; }
  return out;
}

/** S10 Party Details, read from P&C (R1 · GET /parties-and-contacts/parties/{id}?on=<voucher date>).
 *  P&C has no mailing name (the legal name is shown) and no GST registration type (P3): that one stays ours, and says so. */
export async function partyDetailsFromPc(c: Tx, debtorAccountId: string, on: string) {
  const { ownPartyId } = await resolveBook(c, on);
  const r = await resolveCustomer(c, debtorAccountId, ownPartyId, on);
  const p = await engine.party(r.partyId, on);
  const gst = p.identifiers.find((i) => i.scheme_code === 'IN_GST' && (!r.customer.gstin || i.value === r.customer.gstin)) ?? p.identifiers.find((i) => i.scheme_code === 'IN_GST');
  const pan = p.identifiers.find((i) => i.scheme_code === 'IN_PAN');
  const addr = p.addresses.find((a) => gst?.gst_state_code && a.gst_state_code === gst.gst_state_code) ?? p.addresses[0];
  return {
    source: 'P&C' as const, route: `GET /parties-and-contacts/parties/${r.partyId}?on=${on}`, on, party_id: r.partyId, found_by: r.how,
    buyer_name: p.legal_name, buyer_mailing_name: p.legal_name, legal_form_code: p.legal_form_code,
    buyer_address_lines: addr ? [...addr.address_lines, ...(addr.locality ? [addr.locality] : [])] : [],
    buyer_state_gst_code: addr?.gst_state_code ?? gst?.gst_state_code ?? null, buyer_postal_code: addr?.postal_code ?? null,
    buyer_country_code: addr?.country_code ?? null,
    buyer_gstin: gst?.value ?? null, gstin_in_force: !!gst, buyer_pan: pan?.value ?? null,
    relationships: p.relationships,
  };
}
