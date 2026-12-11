// F8 Sales on the engine's billing documents. The voucher IS the engine document: nothing is kept here.
//   Accept   → POST /accounting-billing/documents (a draft) → GET …/preview → POST …/approve (number + entry, all or nothing)
//              → goods out by their own call, one movement per goods line naming the line (be_flow 55; S3)
//   Optional → the draft only (Tally's Optional voucher: saved, not in the books)
//   Alter    → PUT the draft; an approved invoice never changes (E1): cancel it, or a credit/debit note
//   Cancel   → POST …/cancel (the engine reverses the entry; the number stays) → the goods come back, each against its issue
//              (be_flow 116-117; S3)
// Every movement key is stable (shared/keys.ts): a retry gives the same movement, never a second one.
import { APPROVALS, AUTO_APPROVER, GOODS_OUT_PERPETUAL, SOURCE_APP } from '../../config';
import { AppError } from '../../shared/errors';
import { stableKey } from '../../shared/keys';
import { autoApprover, ctx, gstinOf, sameBook, stateOf, who, type Ctx } from './context';
import { engine, refusal, type BillingDocument, type BillingDocumentIn, type BillingLine } from './engine_client';
import { pnc } from './pnc_client';

export type SalesInput = {
  date: string; debtorAccountId: string; salesLedgerCode?: string; narration?: string; creditDays?: number | null;
  sourceKey?: string; // the screen's own id for this voucher (E18): a second Accept of the same voucher gets the same document back
  items?: { itemCode: string; qty: number; rate: number; discount?: number }[];
  // Tally's Accounting Invoice mode (Ctrl+H), Event 003: a line is a ledger and an amount, no stock item. Tally takes the
  // SAC and GST rate from the ledger; the engine's account holds neither (E21), so the screen names the tax code and SAC.
  ledgers?: { ledgerId: string; amount: number; taxCodeId?: string; sac?: string }[];
  details?: Record<string, unknown>;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => r2(n).toFixed(2);
const addDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86400_000).toISOString().slice(0, 10);
const compact = (o: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(compact(v as Record<string, unknown>)).length)));

/** Everything a voucher needs from the engine and P&C, read once per call. The party is Connection B (Q-21). */
async function parts(c: Ctx, input: SalesInput) {
  const [items, codes, accounts, party] = await Promise.all([engine.items(), engine.taxCodes(), engine.accounts(c.book.book_id), pnc.party(input.debtorAccountId, input.date)]);
  return { items, codes, accounts, party };
}

/** The invoice worked out from the engine's own tax codes (each item's default code). The engine's preview is the check on
 *  Accept. Known SW-F1 (to the reviewer): the preview lines shown BEFORE Accept are worked out here, not by the engine. */
export async function build(c: Ctx, input: SalesInput, user: unknown) {
  const ledgerLines = input.ledgers ?? [];
  const itemLines = input.items ?? [];
  if (!itemLines.length && !ledgerLines.length) throw new AppError('NO_ITEMS', 'Add at least one item or ledger line', 400, 'items');
  const p = await parts(c, input);
  const ownGstin = c.ownGstin, ownState = c.ownState, pos = stateOf(p.party);
  const intra = !!pos && pos === ownState;
  const sales = input.salesLedgerCode ? p.accounts.find((a) => a.account_id === input.salesLedgerCode) : undefined;
  const lines: BillingLine[] = itemLines.map((x, i) => {
    const item = p.items.find((it) => it.item_id === x.itemCode);
    if (!item) throw new AppError('NO_SUCH_ITEM', `The engine has no item ${x.itemCode}`, 400, `items.${i}`, 'engine');
    const tc = p.codes.find((t) => t.tax_code_id === item.default_tax_code_id);
    const nil = p.codes.find((t) => t.code === 'GST0'); // J-009: every line names a tax code, GST0 for no tax
    const rate = (k: string) => Number(tc?.components.find((y) => y.kind === k)?.rate ?? 0);
    const taxable = r2(x.qty * x.rate - (x.discount ?? 0));
    const tax: Record<string, string> = intra ? { cgst: money(taxable * rate('cgst') / 100), sgst: money(taxable * rate('sgst') / 100) } : { igst: money(taxable * rate('igst') / 100) };
    return {
      item_id: item.item_id, quantity: String(x.qty), rate: money(x.rate), taxable: money(taxable), tax_code_id: tc?.tax_code_id ?? nil?.tax_code_id ?? null, tax,
      income_kind: item.kind === 'service' ? 'service' : 'goods',
      // E13 (PR #85): the Sales ledger picked on the voucher; the engine refuses one its rule does not allow for goods / service
      ...(sales ? { income_account_id: sales.account_id } : {}),
      // Tally's line fields with no engine field yet: in the line's details (Aryan: "put it in details"; Q-13 on 1.1)
      details: compact({ hsn: item.hsn_sac, unit: item.unit, discount: x.discount ? money(x.discount) : undefined,
        tracking_no: Array.isArray(input.details?.deliveryNoteNos) ? (input.details!.deliveryNoteNos as string[])[0] : undefined }), // 001c: the note this line came from
    };
  });
  // Event 003: ledger lines. Goods or service comes from the engine's own rule (which accounts it allows for each kind).
  if (ledgerLines.length) {
    const rule = await engine.rule('invoice_approved');
    const byKind = ((rule.lines as { allowed_by_kind?: Record<string, { account_id: string }[]> }[])[1]?.allowed_by_kind ?? {}) as Record<string, { account_id: string }[]>;
    const kindOf = (id: string) => (byKind.service ?? []).some((a) => a.account_id === id) ? 'service' : (byKind.goods ?? []).some((a) => a.account_id === id) ? 'goods' : null;
    ledgerLines.forEach((x, i) => {
      const acc = p.accounts.find((a) => a.account_id === x.ledgerId);
      if (!acc) throw new AppError('NO_SUCH_LEDGER', `The engine has no account ${x.ledgerId}`, 400, `ledgers.${i}`, 'engine');
      const kind = kindOf(acc.account_id);
      if (!kind) throw new AppError('LEDGER_NOT_INCOME', `${acc.name} is not a Sales or Service income account the engine's rule allows`, 400, `ledgers.${i}`, 'engine');
      const tc = p.codes.find((t) => t.tax_code_id === x.taxCodeId) ?? p.codes.find((t) => t.code === 'GST18');
      const rate = (k: string) => Number(tc?.components.find((y) => y.kind === k)?.rate ?? 0);
      const taxable = r2(x.amount);
      lines.push({
        item_id: null, quantity: null, rate: null, taxable: money(taxable), tax_code_id: tc?.tax_code_id ?? null,
        tax: intra ? { cgst: money(taxable * rate('cgst') / 100), sgst: money(taxable * rate('sgst') / 100) } : { igst: money(taxable * rate('igst') / 100) },
        income_kind: kind as 'goods' | 'service', income_account_id: acc.account_id,
        details: compact({ ledger: acc.name, sac: x.sac?.trim() || undefined, mode: 'accounting_invoice' }),
      });
    });
  }
  const sum = (k: string) => r2(lines.reduce((a, l) => a + Number(l.tax[k] ?? 0), 0));
  const taxable = r2(lines.reduce((a, l) => a + Number(l.taxable), 0));
  const calc = { intraState: intra, taxable, cgst: sum('cgst'), sgst: sum('sgst'), igst: sum('igst'), total: r2(taxable + sum('cgst') + sum('sgst') + sum('igst')) };
  const due = input.creditDays != null && input.creditDays > 0 ? addDays(input.date, input.creditDays) : input.date;
  const d = input.details ?? {};
  const doc: BillingDocumentIn = {
    book_id: c.book.book_id, kind: 'invoice', own_party_id: c.companyId, counterparty_id: p.party.party_id,
    document_date: input.date, due_date: due, place_of_supply: pos, own_gstin: ownGstin, counterparty_gstin: gstinOf(p.party),
    made_by: who(user), source_app: SOURCE_APP, lines,
    ...(input.sourceKey ? { source_key: input.sourceKey } : {}),
    narration: input.narration?.trim() || null, // E14 (PR #85): on the document, copied to the posted entry (the Day Book shows it)
    details: compact({
      voucher_type: 'Sales', voucher_mode: ledgerLines.length && !itemLines.length ? 'Accounting Invoice' : undefined, credit_period: input.creditDays ? `${input.creditDays} Days` : undefined,
      provide_gst_details: d.provideGstDetails, dispatch: d.dispatch, eway: d.eway, consignee: d.consignee,
      order_no: d.orderNo, terms_of_payment: d.termsOfPayment, other_references: d.otherReferences, terms_of_delivery: d.termsOfDelivery,
      app_state: d.appState,
      // Delivery Note No(s) typed on the invoice (Tally picks them from a list; the engine has no list of notes yet, E19)
      order_refs: Array.isArray(d.deliveryNoteNos) && d.deliveryNoteNos.length ? (d.deliveryNoteNos as string[]).map((no) => ({ type: 'delivery_note', no })) : undefined,
    }),
  };
  const name = (re: RegExp) => p.accounts.find((a) => re.test(a.name))?.name ?? re.source;
  // one Cr line per income account (Tally shows each ledger); item lines with no ledger picked: the engine picks by kind
  const incomeLines = () => {
    const m = new Map<string, number>();
    for (const l of lines) { const k = l.income_account_id ? (p.accounts.find((a) => a.account_id === l.income_account_id)?.name ?? l.income_account_id) : (sales?.name ?? 'Sales (the engine picks: goods → Sales – Domestic, E13)'); m.set(k, r2((m.get(k) ?? 0) + Number(l.taxable))); }
    return [...m].map(([label, amount]) => ({ side: 'Cr' as const, label, amount }));
  };
  const preview = {
    calc, placeOfSupply: pos, dueDate: due,
    lines: [
      { side: 'Dr' as const, label: p.party.legal_name ?? 'Party', amount: calc.total },
      ...incomeLines(),
      ...(calc.cgst ? [{ side: 'Cr' as const, label: name(/^output cgst/i), amount: calc.cgst }, { side: 'Cr' as const, label: name(/^output sgst/i), amount: calc.sgst }] : []),
      ...(calc.igst ? [{ side: 'Cr' as const, label: name(/^output igst/i), amount: calc.igst }] : []),
    ],
    from: "Worked out with the engine's tax codes; on Accept the engine's own preview is compared before it approves.",
  };
  return { doc, preview };
}

/** The engine's preview against ours: same totals, or Accept stops before approving. */
function differences(ours: { taxable: number; total: number }, d: BillingDocument) {
  const out: string[] = [];
  if (Number(d.taxable).toFixed(2) !== ours.taxable.toFixed(2)) out.push(`taxable: engine ${d.taxable}, ours ${ours.taxable.toFixed(2)}`);
  if (Number(d.total).toFixed(2) !== ours.total.toFixed(2)) out.push(`total: engine ${d.total}, ours ${ours.total.toFixed(2)}`);
  return out;
}

type Goods = { status: 'moved' | 'not_moved' | 'failed'; reason?: string; movements: { stock_movement_id: string; item_id: string; quantity: string; journal_entry_id: string | null }[] };

/** S3: the goods go out by their own call after the invoice is approved, one movement per goods line, naming the line
 *  (source_document_line_id, be_flow 55). The key is stable per line: a retry gives the same movement (extra 5). */
async function goodsOut(c: Ctx, d: BillingDocument, approvedBy: string): Promise<Goods> {
  const goodsLines = d.lines.filter((l) => l.item_id && l.income_kind === 'goods' && l.document_line_id && Number(l.quantity ?? 0) > 0);
  if (!goodsLines.length) return { status: 'not_moved', reason: 'no goods line (a service-only invoice moves no goods)', movements: [] };
  // The goods already went out on the delivery note (a stock movement): the invoice made from it does not issue them again
  if (Array.isArray(d.details?.order_refs) && (d.details.order_refs as { type: string }[]).some((r) => r.type === 'delivery_note')) return { status: 'not_moved', reason: 'the goods went out on the delivery note', movements: [] };
  const method = await engine.stockSetting(c.book.book_id).then((x) => x.stock_method).catch(() => null);
  if (!method) return { status: 'not_moved', reason: 'the book has no stock method yet (F11 Maintain Inventory)', movements: [] };
  if (method === 'perpetual' && !GOODS_OUT_PERPETUAL) return { status: 'not_moved', reason: 'perpetual book: goods out with cost waits for the cost source (Event 001 plan §6, V-24; setting GOODS_OUT_PERPETUAL)', movements: [] };
  const out: Goods['movements'] = [];
  for (const l of goodsLines) {
    const m = await engine.addMovement({
      book_id: d.book_id, item_id: l.item_id!, kind: 'issued', quantity: String(Number(l.quantity)), on: d.document_date, document_no: d.number ?? d.document_id,
      source_document_line_id: l.document_line_id!, source_key: stableKey('issued', l.document_line_id!), counterparty_id: d.counterparty_id,
      made_by: d.made_by, approved_by: approvedBy,
    });
    if (m.status >= 300) return { status: 'failed', reason: `${d.number} is approved, but line ${l.line_no ?? '?'}'s goods did not go out: ${m.code ?? m.status} ${m.reason ?? ''}. Accept again to retry (the same movement, never a second).`, movements: out };
    out.push({ stock_movement_id: m.body.stock_movement_id, item_id: m.body.item_id, quantity: m.body.quantity, journal_entry_id: m.body.journal_entry_id ?? null });
  }
  return { status: 'moved', movements: out };
}

/** S3: after a cancel, the goods that went out for the invoice come back, each against its own issue (be_flow 117). */
async function goodsBack(d: BillingDocument, madeBy: string, approvedBy: string): Promise<Goods> {
  if (!d.number) return { status: 'not_moved', reason: 'the invoice was never approved', movements: [] };
  const lineIds = new Set(d.lines.map((l) => l.document_line_id));
  const issued = (await engine.movements({ book_id: d.book_id, document_no: d.number, kind: 'issued' })).filter((m) => m.source_document_line_id && lineIds.has(m.source_document_line_id));
  if (!issued.length) return { status: 'not_moved', reason: 'no goods went out for this invoice', movements: [] };
  const out: Goods['movements'] = [];
  for (const m of issued) {
    const r = await engine.addMovement({
      book_id: d.book_id, item_id: m.item_id, kind: 'returned', quantity: String(Math.abs(Number(m.quantity))), on: d.document_date, document_no: d.number,
      returns_movement_id: m.stock_movement_id, source_key: stableKey('returned', m.stock_movement_id), counterparty_id: d.counterparty_id, made_by: madeBy, approved_by: approvedBy,
    });
    if (r.status >= 300) return { status: 'failed', reason: `${d.number} is cancelled, but the goods of movement ${m.stock_movement_id} did not come back: ${r.code ?? r.status} ${r.reason ?? ''}. Cancel again to retry.`, movements: out };
    out.push({ stock_movement_id: r.body.stock_movement_id, item_id: r.body.item_id, quantity: r.body.quantity, journal_entry_id: r.body.journal_entry_id ?? null });
  }
  return { status: 'moved', movements: out };
}

async function approve(c: Ctx, d: BillingDocument, approvedBy: string) {
  // 10-Dec (be_flow 52): approve takes no issue_goods (422 unknown_field); the goods go out by their own call after it
  const a = await engine.approveDocument(d.document_id, { approved_by: approvedBy });
  if (a.status >= 300) throw refusal(a, 'The engine did not approve the invoice');
  const entry = a.body.journal_entry_id ? await engine.entry(a.body.journal_entry_id) : null;
  const goods = await goodsOut(c, a.body, approvedBy);
  return { document: a.body, entry, goods };
}

/** Accept (Ctrl+A). With APPROVALS off: draft → preview → approve, as one step for the user. On: the draft waits for the checker. */
export async function accept(companyId: string | undefined, input: SalesInput, user: unknown) {
  const c = await ctx(companyId, input.date);
  const { doc, preview } = await build(c, input, user);
  const saved = await engine.saveDocument(doc);
  if (saved.status >= 300) throw refusal(saved, 'The engine did not take the invoice');
  return finish(c, saved.body, preview.calc);
}

async function finish(c: Ctx, d: BillingDocument, calc: { taxable: number; total: number }) {
  const pv = await engine.previewDocument(d.document_id);
  if (pv.status >= 300) throw refusal(pv, 'The engine could not preview the invoice');
  const diff = differences(calc, pv.body.document);
  if (diff.length) throw new AppError('ENGINE_DIFFERS', `The engine works this invoice out differently: ${diff.join('; ')}. Saved as a draft (${d.document_id}); not approved.`, 409, undefined, 'engine');
  if (APPROVALS) return { id: d.document_id, stage: 'submitted', number: pv.body.number, document: d, entryPreview: pv.body.preview };
  const a = await approve(c, d, AUTO_APPROVER);
  return { id: d.document_id, stage: 'posted', number: a.document.number, document: a.document, entry: a.entry, goods: a.goods };
}

/** Ctrl+L Optional: the engine's draft, left unapproved (Q-27: the engine's billing draft is interim on 1.1). */
export async function saveOptional(companyId: string | undefined, input: SalesInput, user: unknown) {
  const c = await ctx(companyId, input.date);
  const { doc } = await build(c, { ...input, details: { ...input.details, appState: 'optional' } }, user);
  const saved = await engine.saveDocument(doc);
  if (saved.status >= 300) throw refusal(saved, 'The engine did not take the Optional voucher');
  return { id: saved.body.document_id, stage: 'optional', number: null, document: saved.body };
}

/** Alter: only a draft (Optional, or waiting for approval). An approved invoice stays as issued (E1). */
export async function alter(companyId: string | undefined, id: string, input: SalesInput, user: unknown, thenAccept: boolean) {
  const c = await ctx(companyId, input.date);
  const cur = await engine.document(id);
  sameBook(c, cur);
  if (cur.status !== 'draft') throw new AppError('ISSUED_INVOICE_STAYS', `${cur.number ?? id} is ${cur.status}: an issued GST invoice is never changed (E1). Cancel it and issue a new one, or make a credit or debit note.`, 409);
  const { doc, preview } = await build(c, { ...input, details: { ...input.details, appState: thenAccept ? undefined : 'optional' } }, user);
  const r = await engine.replaceDraft(id, { ...doc, source_key: cur.source_key ?? undefined, version: cur.version }); // the key stays as first saved
  if (r.status >= 300) throw refusal(r, 'The engine did not save the alteration');
  return thenAccept ? finish(c, r.body, preview.calc) : { id, stage: 'optional', number: null, document: r.body };
}

/** The checker approves a waiting draft (APPROVALS on). The engine refuses the maker as checker. */
export async function approveWaiting(companyId: string | undefined, id: string, user: unknown) {
  const d = await engine.document(id);
  const c = await ctx(companyId, d.document_date);
  sameBook(c, d);
  const a = await approve(c, d, who(user));
  return { id, stage: 'posted', number: a.document.number, document: a.document, entry: a.entry, goods: a.goods };
}

/** Cancel (X). APPROVALS off: the company's auto-approve policy approves. On: refused until the checker has a step (S-04). */
export async function cancel(companyId: string | undefined, id: string, reason: string, user: unknown) {
  const d = await engine.document(id);
  const c = await ctx(companyId, d.document_date);
  sameBook(c, d);
  const approvedBy = autoApprover('The cancellation');
  const r = await engine.cancelDocument(id, { reason: `Cancelled: ${reason}`, made_by: who(user), approved_by: approvedBy });
  if (r.status >= 300) throw refusal(r, 'The engine did not cancel the invoice');
  const reversal = r.body.reversal_entry_id ? await engine.entry(r.body.reversal_entry_id) : null;
  const goods = r.body.kind === 'invoice' ? await goodsBack(r.body, who(user), approvedBy) : { status: 'not_moved' as const, movements: [] };
  return { id, stage: 'cancelled', number: r.body.number, document: r.body, reversal, goods };
}

const stageOf = (d: BillingDocument) => (d.status === 'approved' ? 'posted' : d.status === 'cancelled' ? 'cancelled' : d.details?.app_state === 'optional' ? 'optional' : 'submitted');

/** Our vouchers in the engine: the documents this app made (source_app), newest first. */
export async function list(companyId: string | undefined, stage?: string) {
  const c = await ctx(companyId);
  const docs = (await engine.documents({ book_id: c.book.book_id, kind: 'invoice', source_app: SOURCE_APP, limit: 200 })).documents.filter((d) => d.source_app === SOURCE_APP); // E18: the engine filters by our app
  const names = new Map<string, string>();
  const out = [];
  for (const d of docs) {
    const s = stageOf(d);
    if (stage && stage !== s && !(stage === 'draft' && s === 'optional')) continue;
    const pid = d.counterparty_id ?? '';
    if (pid && !names.has(pid)) names.set(pid, await pnc.party(pid, d.document_date).then((p) => p.legal_name ?? pid).catch(() => pid));
    out.push({ id: d.document_id, ref: d.document_id.slice(0, 8), invoice_no: d.number ?? '(no number until approved)', document_type: 'invoice', date: d.document_date, party: names.get(pid) ?? pid, total: Number(d.total), stage: s, revision_no: d.version });
  }
  return out;
}

/** One voucher, back into the screen's fields (Alter). Only from its own company (S-05). */
export async function get(companyId: string | undefined, id: string) {
  const d = await engine.document(id);
  sameBook(await ctx(companyId, d.document_date), d);
  const det = d.details ?? {};
  return {
    id: d.document_id, stage: stageOf(d), number: d.number, date: d.document_date, debtorAccountId: d.counterparty_id, narration: d.narration ?? (det.narration as string) ?? '',
    creditDays: d.due_date && d.due_date !== d.document_date ? Math.round((Date.parse(d.due_date) - Date.parse(d.document_date)) / 86400_000) : null,
    salesLedgerCode: d.lines.find((l) => l.item_id)?.income_account_id ?? null,
    items: d.lines.filter((l) => l.item_id).map((l) => ({ itemCode: l.item_id!, qty: Number(l.quantity), rate: Number(l.rate), discount: Number(l.details?.discount ?? 0) || undefined })),
    ledgers: d.lines.filter((l) => !l.item_id && l.income_account_id).map((l) => ({ ledgerId: l.income_account_id!, amount: Number(l.taxable), taxCodeId: l.tax_code_id ?? undefined, sac: (l.details?.sac as string) ?? undefined })),
    details: det, document: d,
  };
}

export async function nextNumber(companyId: string | undefined, date: string) {
  const c = await ctx(companyId, date);
  return { number: (await engine.peekNumber('invoice', c.book.book_id, date)).number, from: 'GET /accounting-billing/series/invoice/peek', note: 'The engine numbers on approve. Our own start number (SI/26-27/0420) is refused for 2026-27 (F-aryan-01).' };
}

export async function pendingBills(companyId: string | undefined, partyId: string) {
  const c = await ctx(companyId);
  return (await engine.openItems(c.book.book_id, partyId)).items.map((b) => ({ bill_ref: b.reference, date: b.own_date, due_date: b.due_date, amount: Number(b.amount), pending: Number(b.open), side: b.side }));
}

export async function previewOnly(companyId: string | undefined, input: SalesInput, user: unknown) {
  const c = await ctx(companyId, input.date);
  const { doc, preview } = await build(c, input, user);
  return { ...preview, document: doc };
}
