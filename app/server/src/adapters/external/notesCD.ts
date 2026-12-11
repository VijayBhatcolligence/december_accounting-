// Alt+F6 Credit Note and Alt+F5 Debit Note (sales side) on the engine's billing documents (PR #84). Nothing is kept here.
//   EV-008 sales return: a credit note against the invoice, item lines with GST; the goods come back as a stock movement
//   EV-009 prompt-payment discount: a credit note with no GST (a financial credit note)
//   EV-010 price escalation: a debit note against the invoice, with GST and a reason
// The engine takes the party, GSTINs and place of supply from the invoice, checks that a credit note never passes what is
// left of the invoice (credit_exceeds_invoice) and makes the entry from its rule (f98e5ac: credit_note_approved v2, debit_note_approved
// v3; the party line's bill is the INVOICE's number: be_flow 65, 72).
// f98e5ac (extra 13-17): "a credit note follows its invoice line; send no income_account_id". The engine debits Sales Returns
// (extra 21-22). So a credit note on another ledger (EV-009: Discount Allowed) cannot be saved on Backend 1.1: refused here
// as NOT_SAVED (side engine), never sent to another ledger.
import { APPROVALS, SOURCE_APP } from '../../config';
import { AppError, notSaved } from '../../shared/errors';
import { stableKey } from '../../shared/keys';
import { autoApprover, ctx, who } from './context';
import { engine, refusal, type BillingDocument, type BillingLine } from './engine_client';
import { pnc } from './pnc_client';

export type NoteKind = 'credit_note' | 'debit_note';
export type NoteInput = {
  date: string; invoiceId: string; narration?: string; sourceKey?: string;
  ledgerId?: string; // CN: Sales Returns (the engine's own) / anything else is refused; DN: the Sales ledger (Tally: "Ledger account")
  withGst?: boolean; // false: a financial credit note (EV-009), no GST change
  reasonCode?: string; reasonText?: string; // Tally's "Reason for Issuing Note" (01-Sales Return …) and our words
  buyerDebitNoteNo?: string; creditDays?: number | null;
  items?: { againstLineId: string; qty: number; rate: number }[]; // Item Invoice mode: lines of the invoice
  amount?: number; // Accounting Invoice mode: one amount (a discount, a price difference) against the invoice
  goodsBack?: boolean; // a return: the goods come back to stock (a stock movement, kind returned)
  details?: Record<string, unknown>;
};

export const GST_NOTE_REASONS = ['01-Sales Return', '02-Post Sale Discount', '03-Deficiency in services', '04-Correction in Invoice', '05-Change in POS', '06-Finalization of Provisional assessment', '07-Others'];

const r2 = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => r2(n).toFixed(2);
const addDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86400_000).toISOString().slice(0, 10);
const NAME: Record<NoteKind, string> = { credit_note: 'Credit Note', debit_note: 'Debit Note' };
const CREDIT_NOTE_LEDGER = /^sales returns?$/i; // the account the engine's credit_note_approved v2 debits (be_flow 65, extra 22)

/** The party's approved invoices, with their lines and what is left to credit (Tally lists them as "Agst Ref"). */
export async function invoicesOf(companyId: string | undefined, partyId: string) {
  const c = await ctx(companyId);
  const [docs, items, notes] = await Promise.all([
    engine.documents({ book_id: c.book.book_id, kind: 'invoice', status: 'approved', limit: 200 }),
    engine.items(), engine.documents({ book_id: c.book.book_id, kind: 'credit_note', status: 'approved', limit: 200 }),
  ]);
  return docs.documents.filter((d) => d.counterparty_id === partyId).map((d) => {
    const credited = notes.documents.filter((n) => n.against_document_id === d.document_id).reduce((a, n) => a + Number(n.taxable), 0);
    return {
      id: d.document_id, number: d.number, date: d.document_date, total: Number(d.total), taxable: Number(d.taxable), credited: r2(credited),
      placeOfSupply: d.place_of_supply, intraState: !!d.place_of_supply && d.place_of_supply === d.own_gstin?.slice(0, 2),
      lines: d.lines.map((l) => ({ lineId: l.document_line_id!, itemId: l.item_id ?? null, item: items.find((i) => i.item_id === l.item_id)?.name ?? (l.details?.ledger as string) ?? 'Ledger line', unit: items.find((i) => i.item_id === l.item_id)?.unit ?? '', qty: Number(l.quantity ?? 0), rate: Number(l.rate ?? 0), taxable: Number(l.taxable), taxCodeId: l.tax_code_id ?? null, incomeKind: l.income_kind })),
    };
  });
}

async function build(companyId: string | undefined, kind: NoteKind, input: NoteInput, user: unknown) {
  const c = await ctx(companyId, input.date);
  const inv = await engine.document(input.invoiceId).catch(() => null);
  if (!inv || inv.kind !== 'invoice' || inv.book_id !== c.book.book_id) throw new AppError('NO_SUCH_INVOICE', 'Pick the original invoice', 400, 'invoiceId');
  const [codes, accounts, party] = await Promise.all([engine.taxCodes(), engine.accounts(c.book.book_id), pnc.party(inv.counterparty_id!, input.date)]);
  const intra = !!inv.place_of_supply && inv.place_of_supply === inv.own_gstin?.slice(0, 2);
  const withGst = input.withGst !== false;
  const ledger = input.ledgerId ? accounts.find((a) => a.account_id === input.ledgerId) : undefined;
  if (input.ledgerId && !ledger) throw new AppError('NO_SUCH_LEDGER', `The engine has no account ${input.ledgerId}`, 400, 'ledgerId', 'engine');
  if (kind === 'credit_note' && ledger && !CREDIT_NOTE_LEDGER.test(ledger.name))
    throw notSaved(`A credit note on ${ledger.name}`, "the engine (f98e5ac) takes no ledger on a credit note line: it follows the invoice line and debits Sales Returns (income_account_not_allowed). Feedback for Aryan (EV-009); the voucher is not sent to another ledger.", 'engine');
  // The credit note's own ledger is the engine's (Sales Returns): nothing is sent for it. A debit note may name its Sales ledger.
  const lineLedger = kind === 'debit_note' && ledger ? { income_account_id: ledger.account_id } : {};
  const taxOf = (codeId: string | null | undefined, taxable: number): Record<string, string> => {
    if (!withGst) return {};
    const tc = codes.find((t) => t.tax_code_id === codeId);
    const rate = (k: string) => Number(tc?.components.find((y) => y.kind === k)?.rate ?? 0);
    return intra ? { cgst: money(taxable * rate('cgst') / 100), sgst: money(taxable * rate('sgst') / 100) } : { igst: money(taxable * rate('igst') / 100) };
  };
  let lines: BillingLine[] = [];
  if (input.items?.length) {
    lines = input.items.filter((x) => x.qty > 0).map((x, i) => {
      const l = inv.lines.find((y) => y.document_line_id === x.againstLineId);
      if (!l) throw new AppError('NOT_ON_INVOICE', 'That line is not on the invoice', 400, `items.${i}`);
      const taxable = r2(x.qty * x.rate);
      return { against_line_id: l.document_line_id, item_id: l.item_id ?? null, quantity: String(x.qty), rate: money(x.rate), taxable: money(taxable), tax_code_id: l.tax_code_id ?? null, tax: taxOf(l.tax_code_id, taxable), income_kind: l.income_kind, ...lineLedger, details: {} };
    });
  } else if (input.amount && input.amount > 0) {
    const l = inv.lines[0]; // one amount against the invoice (Tally: Accounting Invoice); the engine wants a line of the invoice
    const taxable = r2(input.amount);
    lines = [{ against_line_id: l.document_line_id, item_id: null, quantity: null, rate: null, taxable: money(taxable), tax_code_id: l.tax_code_id ?? null, tax: taxOf(l.tax_code_id, taxable), income_kind: l.income_kind, ...lineLedger, details: ledger ? { ledger: ledger.name } : {} }];
  }
  if (!lines.length) throw new AppError('NO_LINES', 'Give the items or the amount', 400, 'items');
  const reason = [input.reasonCode, input.reasonText?.trim()].filter(Boolean).join(': ') || null;
  const doc = {
    book_id: c.book.book_id, kind, own_party_id: c.companyId, against_document_id: inv.document_id, document_date: input.date,
    ...(kind === 'debit_note' ? { due_date: input.creditDays ? addDays(input.date, input.creditDays) : input.date } : {}),
    made_by: who(user), source_app: SOURCE_APP, ...(input.sourceKey ? { source_key: input.sourceKey } : {}),
    narration: input.narration?.trim() || null, reason, lines,
    details: Object.fromEntries(Object.entries({
      voucher_type: NAME[kind], original_invoice_no: inv.number, original_invoice_date: inv.document_date, gst_reason: input.reasonCode,
      buyer_debit_note_no: input.buyerDebitNoteNo?.trim() || undefined, with_gst: withGst, goods_back: kind === 'credit_note' && input.goodsBack ? true : undefined,
      ...(input.details ?? {}),
    }).filter(([, v]) => v !== undefined && v !== '')),
  };
  const sum = (k: string) => r2(lines.reduce((a, l) => a + Number(l.tax[k] ?? 0), 0));
  const taxable = r2(lines.reduce((a, l) => a + Number(l.taxable), 0));
  const calc = { intraState: intra, taxable, cgst: sum('cgst'), sgst: sum('sgst'), igst: sum('igst'), total: r2(taxable + sum('cgst') + sum('sgst') + sum('igst')) };
  const name = (re: RegExp) => accounts.find((a) => re.test(a.name))?.name ?? re.source;
  const own = kind === 'credit_note' ? (accounts.find((a) => CREDIT_NOTE_LEDGER.test(a.name))?.name ?? 'Sales Returns') : (ledger?.name ?? 'Sales – Domestic (the engine picks by kind)');
  const ownSide = kind === 'credit_note' ? 'Dr' : 'Cr', partySide = kind === 'credit_note' ? 'Cr' : 'Dr';
  const taxLines = [['cgst', /^output cgst/i], ['sgst', /^output sgst/i], ['igst', /^output igst/i]].filter(([k]) => calc[k as 'cgst']).map(([k, re]) => ({ side: ownSide, label: name(re as RegExp), amount: calc[k as 'cgst'] }));
  const entry = kind === 'credit_note'
    ? [{ side: ownSide, label: own, amount: taxable }, ...taxLines, { side: partySide, label: party.legal_name ?? 'Party', amount: calc.total }]
    : [{ side: partySide, label: party.legal_name ?? 'Party', amount: calc.total }, { side: ownSide, label: own, amount: taxable }, ...taxLines];
  return { c, inv, doc, preview: { calc, lines: entry, original: { no: inv.number, date: inv.document_date, total: Number(inv.total) }, party: party.legal_name } };
}

export async function previewNote(companyId: string | undefined, kind: NoteKind, input: NoteInput, user: unknown) {
  const { doc, preview } = await build(companyId, kind, input, user);
  return { ...preview, document: doc };
}

/** Accept: draft → the engine's preview (totals compared) → approve; a return then brings its goods back. */
export async function acceptNote(companyId: string | undefined, kind: NoteKind, input: NoteInput, user: unknown) {
  const { c, inv, doc, preview } = await build(companyId, kind, input, user);
  const saved = await engine.saveDocument(doc as never);
  if (saved.status >= 300) throw refusal(saved, `The engine did not take the ${NAME[kind]}`);
  const d = saved.body;
  const pv = await engine.previewDocument(d.document_id);
  if (pv.status >= 300) throw refusal(pv, `The engine could not preview the ${NAME[kind]}`);
  if (Number(pv.body.document.total).toFixed(2) !== preview.calc.total.toFixed(2))
    throw new AppError('ENGINE_DIFFERS', `The engine works this ${NAME[kind]} out at ${pv.body.document.total}, ours ${preview.calc.total.toFixed(2)}. Saved as a draft (${d.document_id}); not approved.`, 409, undefined, 'engine');
  if (APPROVALS) return { id: d.document_id, stage: 'submitted', number: pv.body.number, document: d, entryPreview: pv.body.preview };
  const approvedBy = autoApprover(`The ${NAME[kind]}`);
  const a = await engine.approveDocument(d.document_id, { approved_by: approvedBy });
  if (a.status >= 300) throw refusal(a, `The engine did not approve the ${NAME[kind]}`);
  const entry = a.body.journal_entry_id ? await engine.entry(a.body.journal_entry_id) : null;
  const movements = kind === 'credit_note' && input.goodsBack ? await goodsBack(c.book.book_id, inv, a.body, user, approvedBy) : [];
  return { id: d.document_id, stage: 'posted', number: a.body.number, document: a.body, entry, movements };
}

/** EV-008: the returned goods back to stock (PR #84: goods never move on a note; the engine takes a "returned" movement).
 *  Each return names the invoice line's issue when the invoice's goods went out by their own call (be_flow 78, 117); the key
 *  is stable per note line, so a retry never brings the goods back twice. */
async function goodsBack(bookId: string, inv: BillingDocument, d: BillingDocument, user: unknown, approvedBy: string) {
  const issued = inv.number ? await engine.movements({ book_id: bookId, document_no: inv.number, kind: 'issued' }).catch(() => []) : [];
  const out = [];
  for (const l of d.lines.filter((x) => x.item_id && Number(x.quantity) > 0)) {
    const issue = issued.find((m) => m.source_document_line_id === l.against_line_id);
    const m = await engine.addMovement({ book_id: bookId, item_id: l.item_id!, kind: 'returned', quantity: String(Number(l.quantity)), on: d.document_date, made_by: who(user), approved_by: approvedBy, document_no: d.number ?? d.document_id, source_key: stableKey('returned', d.document_id, l.document_line_id ?? String(l.line_no)), counterparty_id: d.counterparty_id, ...(issue ? { returns_movement_id: issue.stock_movement_id } : {}), details: { credit_note_id: d.document_id, rate: l.rate } });
    if (m.status >= 300) throw refusal(m, `The credit note ${d.number} is approved, but the goods did not come back to stock`);
    out.push({ stock_movement_id: m.body.stock_movement_id, journal_entry_id: m.body.journal_entry_id ?? null, quantity: l.quantity });
  }
  return out;
}

/** The engine's next number for a note (peek; nothing used up). */
export async function nextNoteNumber(companyId: string | undefined, kind: NoteKind, date: string) {
  const c = await ctx(companyId, date);
  return { number: (await engine.peekNumber(kind, c.book.book_id, date)).number };
}
