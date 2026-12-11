// A TEST DOUBLE of Aryan's engine, for our adapter's tests only. It is NOT the engine: it copies the parts of
// accounting-anchor @ ac2c240 (8-Dec, PR #75/#76: billing, tax, inventory; app_extras refused, /events gone) our adapter
// calls, from be_flow.json (his engine's real answers, 71 calls) and, before that, aryan/accounting-core-hardening @ f32988c from its OpenAPI, its recorded answers (fixtures/
// engine_sample.json: books, the 15 accounts, rule invoice_approved v2) and its refusal codes. The real proof is the
// same run against the real engine (see deliverables/aryan/engine-run). Where this double guesses, it says so.
import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const S = JSON.parse(readFileSync(fileURLToPath(new URL('./fixtures/engine_sample.json', import.meta.url)), 'utf8'));
type Line = { account_id: string; side: 'debit' | 'credit'; amount: string; subledger_party_id?: string | null; counterparty_id?: string | null; note?: string | null; bill?: { reference: string; own_date: string; due_date?: string | null } | null };
type Entry = { journal_entry_id: string; book_id: string; entry_date: string; source: string; source_app: string | null; source_key: string | null; source_doc_type: string | null; source_doc_no: string | null; event_type: string | null; rule_version: number | null; made_by: string; approved_by: string; narration: string | null; facts: Record<string, unknown>; app_extras: unknown; reverses_entry_id: string | null; reversal_reason: string | null; lines: Line[]; body: string };

export const UAT = '852e36a7-7b30-5886-a207-813198a2f620';
export const GANESH = 'dcd8f864-487a-52aa-81dd-35036b56a146';
const BOOK = S.books[0].book_id as string;
const acc = (name: string) => S.accounts.find((a: { name: string }) => a.name === name).account_id as string;
const TR = acc('Trade Receivables');

// The engine repo's own P&C sample (migration 0041): our company and its customers. Values from Shivaprasad's sample.
const ident = (scheme: string, value: string, scope: string, gst: string | null) => ({ scheme_code: scheme, value, jurisdiction_scope_code: scope, gst_state_code: gst, standing_code: 'active', since: '2020-01-01', until: null });
const PARTIES: Record<string, { party_id: string; party_kind: string; legal_name: string; legal_form_code: string | null; identifiers: unknown[]; addresses: unknown[]; relationships: unknown[] }> = {
  [UAT]: { party_id: UAT, party_kind: 'organisation', legal_name: 'UAT Valves Private Limited', legal_form_code: 'IN_PVT_LTD', identifiers: [ident('IN_GST', '29AAECU0000U1Z1', 'IN-KA', '29'), ident('IN_PAN', 'AAECU0000U', 'IN', null)], addresses: [], relationships: [] },
  [GANESH]: { party_id: GANESH, party_kind: 'organisation', legal_name: 'Ganesh Engineering', legal_form_code: null, identifiers: [ident('IN_GST', '29AAECG0000G1Z8', 'IN-KA', '29'), ident('IN_PAN', 'AAECG0000G', 'IN', null)], addresses: [], relationships: [{ kind: 'customer', with_party_id: UAT }] },
};
const CUSTOMERS = [GANESH];

export async function startFakeEngine(port = 0) {
  const entries: Entry[] = [];
  const pcCalls: { url: string; query: Record<string, string>; workspace: string }[] = [];
  const used = new Map<string, string>(); // invoice number → entry id (per own GSTIN and year: one company here)
  const app = Fastify();
  const refuse = (code: string, reason: string, status = 422) => ({ status, body: { detail: { code, reason } } });
  const send = (reply: { code: (n: number) => { send: (b: unknown) => unknown } }, r: { status: number; body: unknown }) => reply.code(r.status).send(r.body);

  // rule invoice_approved v2, as GET /rules shows it: Dr TR total (party, bill) · Cr income taxable · Cr CGST · Cr SGST · Cr IGST
  function ruleLines(facts: Record<string, string>, pick?: string): Line[] | { code: string; reason: string } {
    for (const f of S.rule.facts.filter((x: { required: boolean }) => x.required)) if (facts[f.name] === undefined || facts[f.name] === null || facts[f.name] === '') return { code: 'missing_fact', reason: `Fact ${f.name} is missing.` };
    if (facts.tax_type === 'cgst_sgst' && facts.cgst !== facts.sgst) return { code: 'cgst_sgst_unequal', reason: 'CGST and SGST must be equal.' };
    const allowed = S.rule.lines[1].allowed_by_kind.goods.map((a: { account_id: string }) => a.account_id);
    const income = pick ?? allowed[0];
    if (!allowed.includes(income) && !S.rule.lines[1].allowed_by_kind.service.some((a: { account_id: string }) => a.account_id === income)) return { code: 'account_not_allowed', reason: 'Line 2: rule v2 does not allow this account.' };
    const p = facts.counterparty_id;
    const out: Line[] = [
      { account_id: TR, side: 'debit', amount: facts.total, subledger_party_id: p, counterparty_id: p, bill: { reference: facts.invoice_no, own_date: facts.invoice_date, due_date: facts.due_date } },
      { account_id: income, side: 'credit', amount: facts.taxable_value, counterparty_id: p },
      { account_id: acc('Output CGST'), side: 'credit', amount: facts.cgst, counterparty_id: p },
      { account_id: acc('Output SGST'), side: 'credit', amount: facts.sgst, counterparty_id: p },
      { account_id: acc('Output IGST'), side: 'credit', amount: facts.igst, counterparty_id: p },
    ];
    return out.filter((l) => Number(l.amount) !== 0); // a zero amount makes no line
  }
  const same = (a: Line, b: Line) => a.account_id === b.account_id && a.side === b.side && Number(a.amount).toFixed(2) === Number(b.amount).toFixed(2)
    && (a.subledger_party_id ?? null) === (b.subledger_party_id ?? null) && (a.counterparty_id ?? null) === (b.counterparty_id ?? null)
    && JSON.stringify(a.bill ? { r: a.bill.reference, o: a.bill.own_date, d: a.bill.due_date ?? null } : null) === JSON.stringify(b.bill ? { r: b.bill.reference, o: b.bill.own_date, d: b.bill.due_date ?? null } : null);
  const named = (e: Entry) => ({ ...e, body: undefined, lines: e.lines.map((l, i) => ({ line_no: i + 1, account_name: S.accounts.find((a: { account_id: string }) => a.account_id === l.account_id)?.name, ...l })) });

  app.get('/accounting-core/books', async () => S.books);
  app.get('/accounting-core/books/:id/accounts', async () => S.accounts);
  app.get('/accounting-core/rules/:t', async (req, reply) => ((req.params as { t: string }).t === 'invoice_approved' ? S.rule : reply.code(404).send({ detail: { code: 'event_type_unknown', reason: 'No such event.' } })));
  app.post('/accounting-core/rules/:t/lines', async (req, reply) => {
    const b = req.body as { facts: Record<string, string>; accounts?: Record<string, string> };
    const r = ruleLines(b.facts, b.accounts?.['2']);
    if ('code' in r) return send(reply, refuse(r.code, r.reason));
    const warnings = used.has(String(b.facts.invoice_no).toUpperCase()) ? [`repeated_invoice_no: ${b.facts.invoice_no}`] : [];
    return { event_type: 'invoice_approved', rule_version: 2, lines: r, warnings };
  });
  app.post('/accounting-core/entries', async (req, reply) => {
    const { header: h, lines } = req.body as { header: Record<string, unknown>; lines: Line[] };
    if (!h || !lines) return send(reply, { status: 422, body: { detail: [{ loc: ['body', 'header'], msg: 'Field required' }] } });
    if (Object.prototype.hasOwnProperty.call(h, 'app_extras')) return send(reply, refuse('app_extras_not_supported', 'app_extras was removed on 8-Dec: send document details to /accounting-billing/documents and goods to /accounting-inventory/movements.'));
    if (!h.source_key) return send(reply, refuse('source_key_required', 'Name the record\'s own id as source_key, so a retry never posts it twice.'));
    if (h.book_id !== BOOK) return send(reply, refuse('book_not_found', 'No such book.', 404));
    if (!h.made_by || !h.approved_by) return send(reply, { status: 422, body: { detail: [{ loc: ['body', 'header', !h.made_by ? 'made_by' : 'approved_by'], msg: 'Field required' }] } });
    if (h.made_by === h.approved_by) return send(reply, refuse('maker_is_checker', 'The person who made an entry cannot approve it.'));
    const key = String(h.source_key).toLowerCase();
    // a retry compares the money, not the words (narration, notes, source_refs and app_extras are not compared)
    const money = JSON.stringify({ b: h.book_id, d: h.entry_date, e: h.event_type, v: h.rule_version, f: h.facts, l: lines.map((l) => ({ ...l, note: undefined })) });
    const before = entries.find((e) => e.source_key === key);
    if (before) return before.body === money ? reply.code(200).send(named(before)) : send(reply, refuse('source_key_reused', 'This record was already posted with different values. To change a posted invoice, reverse it and post again, or raise a credit or debit note.'));
    if (String(h.entry_date) < '2026-12-01') return send(reply, refuse('period_closed', 'The entry date is in a closed period.'));
    const facts = h.facts as Record<string, string>;
    if (h.event_type === 'invoice_approved') {
      const want = ruleLines(facts, lines[1]?.account_id);
      if ('code' in want) return send(reply, refuse(want.code, want.reason));
      for (let i = 0; i < Math.max(want.length, lines.length); i++) if (!want[i] || !lines[i] || !same(lines[i], want[i])) return send(reply, refuse('lines_do_not_match_rule', `Line ${i + 1} is not what rule v2 gives from the facts.`));
      const no = String(facts.invoice_no).trim().toUpperCase();
      if (used.has(no)) return send(reply, refuse('repeated_invoice_no', `Invoice number ${facts.invoice_no} is already used by GSTIN ${facts.own_gstin} in 2026-27.`));
    }
    const dr = lines.filter((l) => l.side === 'debit').reduce((a, l) => a + Number(l.amount), 0), cr = lines.filter((l) => l.side === 'credit').reduce((a, l) => a + Number(l.amount), 0);
    if (Math.abs(dr - cr) > 0.001 || dr === 0) return send(reply, refuse('entry_unbalanced', `Debits ${dr} and credits ${cr} differ.`));
    const e: Entry = { journal_entry_id: randomUUID(), book_id: BOOK, entry_date: String(h.entry_date), source: 'event', source_app: (h.source_app as string) ?? null, source_key: key, source_doc_type: (h.source_doc_type as string) ?? null, source_doc_no: (h.source_doc_no as string) ?? null, event_type: (h.event_type as string) ?? null, rule_version: (h.rule_version as number) ?? null, made_by: String(h.made_by), approved_by: String(h.approved_by), narration: (h.narration as string) ?? null, facts, app_extras: null, reverses_entry_id: null, reversal_reason: null, lines, body: money };
    entries.push(e);
    if (h.event_type === 'invoice_approved') used.set(String(facts.invoice_no).trim().toUpperCase(), e.journal_entry_id);
    return reply.code(201).send(named(e));
  });
  app.get('/accounting-core/entries', async (req, reply) => {
    const e = entries.find((x) => x.source_key === String((req.query as { source_key: string }).source_key).toLowerCase());
    return e ? named(e) : reply.code(404).send({ detail: { code: 'entry_not_found', reason: 'No entry for this source_key.' } });
  });
  app.get('/accounting-core/entries/:id', async (req, reply) => {
    const e = entries.find((x) => x.journal_entry_id === (req.params as { id: string }).id);
    return e ? named(e) : reply.code(404).send({ detail: { code: 'entry_not_found', reason: 'No such entry.' } });
  });
  app.post('/accounting-core/entries/:id/reverse', async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const b = req.body as { reason: string; made_by: string; approved_by: string; on?: string };
    const o = entries.find((x) => x.journal_entry_id === id);
    if (!o) return send(reply, refuse('entry_not_found', 'No such entry.', 404));
    if (b.made_by === b.approved_by) return send(reply, refuse('maker_is_checker', 'The person who made an entry cannot approve it.'));
    if (entries.some((x) => x.reverses_entry_id === id)) return send(reply, refuse('entry_already_reversed', 'The entry is already reversed.'));
    const e: Entry = { ...o, journal_entry_id: randomUUID(), source_key: null, event_type: null, rule_version: null, facts: {}, app_extras: null, entry_date: b.on ?? o.entry_date, made_by: b.made_by, approved_by: b.approved_by, narration: `Reversal: ${b.reason}`, reverses_entry_id: id, reversal_reason: b.reason, lines: o.lines.map((l) => ({ ...l, side: l.side === 'debit' ? 'credit' : 'debit' })), body: '' };
    entries.push(e);
    return reply.code(201).send(named(e));
  });
  const total = (e: Entry) => e.lines.filter((l) => l.side === 'debit').reduce((a, l) => a + Number(l.amount), 0).toFixed(2);
  app.get('/accounting-core/books/:id/entries', async (req) => {
    const q = req.query as { from?: string; to?: string };
    return {
      entries: entries.filter((e) => (!q.from || e.entry_date >= q.from) && (!q.to || e.entry_date <= q.to)).reverse().map((e) => ({ journal_entry_id: e.journal_entry_id, entry_date: e.entry_date, source: e.source, source_app: e.source_app, source_key: e.source_key, source_doc_type: e.source_doc_type, source_doc_no: e.source_doc_no, event_type: e.event_type, narration: e.narration, made_by: e.made_by, approved_by: e.approved_by, total: total(e), reverses_entry_id: e.reverses_entry_id, reversed: entries.some((x) => x.reverses_entry_id === e.journal_entry_id) })),
      next_cursor: null,
    };
  });
  app.get('/accounting-core/books/:id/trial-balance', async (req) => {
    const asOf = (req.query as { as_of: string }).as_of;
    const bal = new Map<string, number>();
    for (const e of entries.filter((x) => x.entry_date <= asOf)) for (const l of e.lines) bal.set(l.account_id, (bal.get(l.account_id) ?? 0) + (l.side === 'debit' ? 1 : -1) * Number(l.amount));
    const rows = [...bal].filter(([, v]) => Math.abs(v) > 0.001).map(([id, v]) => { const a = S.accounts.find((x: { account_id: string }) => x.account_id === id); return { account_id: id, name: a.name, nature: a.nature, debit: v > 0 ? v.toFixed(2) : null, credit: v < 0 ? (-v).toFixed(2) : null }; }).sort((a, b) => a.name.localeCompare(b.name));
    const td = rows.reduce((s, r) => s + Number(r.debit ?? 0), 0), tc = rows.reduce((s, r) => s + Number(r.credit ?? 0), 0);
    return { book_id: BOOK, as_of: asOf, rows, total_debit: td.toFixed(2), total_credit: tc.toFixed(2) };
  });
  app.get('/accounting-core/books/:id/party-ledger', async (req) => {
    const q = req.query as { account_id: string; party_id: string };
    let run = 0;
    const lines = entries.flatMap((e) => e.lines.filter((l) => l.account_id === q.account_id && l.subledger_party_id === q.party_id).map((l) => {
      run += (l.side === 'debit' ? 1 : -1) * Number(l.amount);
      return { journal_entry_id: e.journal_entry_id, entry_date: e.entry_date, source_doc_no: e.source_doc_no, note: null, side: l.side, amount: Number(l.amount).toFixed(2), balance: Math.abs(run).toFixed(2), balance_side: run >= 0 ? 'debit' : 'credit' };
    }));
    return { opening: '0.00', opening_side: null, lines, closing: Math.abs(run).toFixed(2), closing_side: run === 0 ? null : run > 0 ? 'debit' : 'credit', next_cursor: null };
  });
  app.get('/accounting-core/books/:id/open-items', async (req) => {
    const party = (req.query as { party_id: string }).party_id;
    const bills = new Map<string, { account_id: string; reference: string; own_date: string; due_date: string | null; side: string; amount: number; open: number }>();
    for (const e of entries) for (const l of e.lines) if (l.subledger_party_id === party && l.bill) {
      const b = bills.get(l.bill.reference) ?? { account_id: l.account_id, reference: l.bill.reference, own_date: l.bill.own_date, due_date: l.bill.due_date ?? null, side: l.side, amount: Number(l.amount), open: 0 };
      b.open += (l.side === b.side ? 1 : -1) * Number(l.amount);
      bills.set(l.bill.reference, b);
    }
    const items = [...bills.values()].filter((b) => Math.abs(b.open) > 0.001).map((b) => ({ ...b, amount: b.amount.toFixed(2), open: b.open.toFixed(2) }));
    return { items, totals: [], next_cursor: null, note: 'Counts bill lines only (bills, credits and reversals); settlements come in round 3.' };
  });
  // Parties and Contacts (read only, as in the engine)
  // ── billing, tax, inventory (8-Dec), as be_flow.json's real answers show them ──────────────────────────────────
  type Doc = Record<string, unknown> & { document_id: string; status: string; version: number; lines: Record<string, unknown>[]; details: Record<string, unknown>; number: string | null; journal_entry_id: string | null; reversal_entry_id: string | null; made_by: string; approved_by: string | null; recorded: number };
  const docs: Doc[] = [];
  const series = new Map<string, number>(); // kind → last number taken (one book, 2026-27)
  let stockMethod: string | null = null;
  const peek = (kind: string) => `${kind === 'credit_note' ? 'CN' : 'SI'}/26-27/${String((series.get(kind) ?? 0) + 1).padStart(4, '0')}`;
  const sum = (d: Doc, k: string) => d.lines.reduce((a, l) => a + Number((l.tax as Record<string, string>)?.[k] ?? 0), 0);
  const shape = (b: Record<string, unknown>, keep?: Doc): Doc => {
    const lines = ((b.lines as Record<string, unknown>[]) ?? []).map((l, i) => ({ against_line_id: null, item_id: null, quantity: null, rate: null, tax_code_id: null, tax: {}, details: {}, ...l, taxable: Number(l.taxable).toFixed(2), document_line_id: randomUUID(), line_no: i + 1 }));
    const d = { document_id: keep?.document_id ?? randomUUID(), book_id: b.book_id, kind: b.kind, status: 'draft', own_party_id: b.own_party_id, counterparty_id: b.counterparty_id ?? null, ship_to_party_id: b.ship_to_party_id ?? null,
      document_date: b.document_date, due_date: b.due_date ?? null, currency: b.currency ?? 'INR', place_of_supply: b.place_of_supply ?? null, own_gstin: b.own_gstin ?? null, counterparty_gstin: b.counterparty_gstin ?? null,
      taxable: '0', tax: '0', total: '0', number: null, against_document_id: b.against_document_id ?? null, journal_entry_id: null, reversal_entry_id: null, made_by: b.made_by as string, approved_by: null,
      source_app: b.source_app ?? null, version: (keep?.version ?? 0) + 1, details: (b.details as Record<string, unknown>) ?? {}, lines, recorded: keep?.recorded ?? Date.now() + docs.length } as Doc;
    const taxable = lines.reduce((a, l) => a + Number(l.taxable), 0), tax = ['cgst', 'sgst', 'igst', 'cess'].reduce((a, k) => a + sum(d, k), 0);
    return Object.assign(d, { taxable: taxable.toFixed(2), tax: tax.toFixed(2), total: (taxable + tax).toFixed(2) });
  };
  const out = (d: Doc) => ({ ...d, recorded: undefined });
  const factsOf = (d: Doc, number: string) => {
    const igst = sum(d, 'igst');
    const kinds = [...new Set(d.lines.map((l) => String(l.income_kind)))];
    const account = (k: string) => S.rule.lines[1].allowed_by_kind[k][0].account_id as string; // the engine picks the income account by kind
    return {
      invoice_no: number, own_gstin: d.own_gstin, invoice_date: d.document_date, due_date: d.due_date ?? d.document_date, counterparty_id: d.counterparty_id, counterparty_gstin: d.counterparty_gstin,
      place_of_supply: d.place_of_supply, tax_type: igst > 0 ? 'igst' : 'cgst_sgst', taxable_value: d.taxable, cgst: sum(d, 'cgst').toFixed(2), sgst: sum(d, 'sgst').toFixed(2), igst: igst.toFixed(2), total: d.total,
      income_parts: kinds.map((k) => { const ls = d.lines.filter((l) => l.income_kind === k); return { kind: k, account: account(k), taxable: ls.reduce((a, l) => a + Number(l.taxable), 0).toFixed(2), cgst: '', sgst: '', igst: '' }; }),
      _income_account: account(kinds[0] ?? 'goods'), _kinds: kinds.length,
    } as Record<string, unknown>;
  };
  const docBad = (b: Record<string, unknown>) => {
    for (const k of ['book_id', 'kind', 'own_party_id', 'document_date', 'made_by']) if (!b[k]) return { status: 422, body: { detail: [{ type: 'missing', loc: ['body', k], msg: 'Field required' }] } };
    for (const [i, l] of ((b.lines as Record<string, unknown>[]) ?? []).entries()) if (l.taxable === undefined || !/^(goods|service)$/.test(String(l.income_kind))) return { status: 422, body: { detail: [{ type: 'missing', loc: ['body', 'lines', i, l.taxable === undefined ? 'taxable' : 'income_kind'], msg: 'Field required' }] } };
    if (b.book_id !== BOOK) return refuse('book_not_found', 'No such book.', 404);
    return null;
  };
  app.post('/accounting-billing/documents', async (req, reply) => {
    const b = req.body as Record<string, unknown>;
    const bad = docBad(b); if (bad) return send(reply, bad);
    const d = shape(b); docs.push(d); return reply.code(201).send(out(d));
  });
  app.put('/accounting-billing/documents/:id', async (req, reply) => {
    const b = req.body as Record<string, unknown>;
    const i = docs.findIndex((x) => x.document_id === (req.params as { id: string }).id);
    if (i < 0) return send(reply, refuse('document_not_found', 'No such document.', 404));
    if (docs[i].status !== 'draft') return send(reply, refuse('document_not_draft', 'Only a draft is saved again.'));
    if (b.version !== docs[i].version) return send(reply, refuse('document_changed', `The document was changed since version ${b.version} (now ${docs[i].version}); read it again.`, 409));
    const bad = docBad(b); if (bad) return send(reply, bad);
    docs[i] = shape(b, docs[i]); return out(docs[i]);
  });
  app.get('/accounting-billing/documents', async (req) => {
    const q = req.query as { kind?: string; status?: string };
    return { documents: docs.filter((d) => (!q.kind || d.kind === q.kind) && (!q.status || d.status === q.status)).sort((a, b) => b.recorded - a.recorded).map(out), next_cursor: null };
  });
  app.get('/accounting-billing/documents/:id', async (req, reply) => {
    const d = docs.find((x) => x.document_id === (req.params as { id: string }).id);
    return d ? out(d) : send(reply, refuse('document_not_found', 'No such document.', 404));
  });
  app.get('/accounting-billing/series/:kind/peek', async (req) => ({ number: peek((req.params as { kind: string }).kind) }));
  app.get('/accounting-billing/documents/:id/preview', async (req, reply) => {
    const d = docs.find((x) => x.document_id === (req.params as { id: string }).id);
    if (!d) return send(reply, refuse('document_not_found', 'No such document.', 404));
    if (d.status !== 'draft') {
      const entry = d.journal_entry_id ? named(entries.find((e) => e.journal_entry_id === d.journal_entry_id)!) : null;
      const reversal = d.reversal_entry_id ? named(entries.find((e) => e.journal_entry_id === d.reversal_entry_id)!) : null;
      return { final: true, document: out(d), number: d.number, preview: null, entry, reversal };
    }
    const number = peek(String(d.kind));
    const f = factsOf(d, number);
    const lines = ruleLines(f as Record<string, string>, f._income_account as string);
    if ('code' in lines) return send(reply, refuse(lines.code, lines.reason));
    return { final: false, document: out(d), number, preview: { event_type: 'invoice_approved', rule_version: 2, lines: lines.map((l) => ({ subledger_party_id: null, bill: null, ...l })), warnings: [] }, entry: null, reversal: null };
  });
  app.post('/accounting-billing/documents/:id/approve', async (req, reply) => {
    const b = req.body as { approved_by?: string; issue_goods?: boolean | string | null };
    const d = docs.find((x) => x.document_id === (req.params as { id: string }).id);
    if (!d) return send(reply, refuse('document_not_found', 'No such document.', 404));
    if (!b?.approved_by) return send(reply, { status: 422, body: { detail: [{ type: 'missing', loc: ['body', 'approved_by'], msg: 'Field required' }] } });
    if (d.status === 'approved') return out(d); // approved before: the same document and entry
    if (d.status !== 'draft') return send(reply, refuse('document_not_draft', 'Only a draft is approved.'));
    if (d.kind === 'invoice' && !d.counterparty_id) return send(reply, refuse('customer_required', 'A invoice names its customer (counterparty_id).'));
    if (b.approved_by === d.made_by) return send(reply, refuse('maker_is_checker', 'The person who made an entry cannot approve it.'));
    const number = peek(String(d.kind));
    const f = factsOf(d, number);
    if (Number(f._kinds) > 1) return send(reply, refuse('double_only_one_income_kind', 'TEST DOUBLE: one income kind per invoice here (the engine makes one income part per kind).'));
    const lines = ruleLines(f as Record<string, string>, f._income_account as string);
    if ('code' in lines) return send(reply, refuse(lines.code, lines.reason));
    const facts = { ...f }; delete facts._income_account; delete facts._kinds;
    const header = { book_id: d.book_id, entry_date: d.document_date, source_app: d.source_app, source_key: d.document_id, source_doc_type: d.kind, source_doc_no: number, source_refs: [], event_type: 'invoice_approved', rule_version: 2, made_by: d.made_by, approved_by: b.approved_by, narration: null, facts };
    const r = await app.inject({ method: 'POST', url: '/accounting-core/entries', payload: { header, lines } });
    if (r.statusCode >= 300) return reply.code(r.statusCode).send(r.json()); // period_closed and the rest: no number taken
    series.set(String(d.kind), (series.get(String(d.kind)) ?? 0) + 1);
    Object.assign(d, { status: 'approved', number, journal_entry_id: r.json().journal_entry_id, approved_by: b.approved_by, version: d.version + 1 });
    if (b.issue_goods) { // goods out at cost: Dr Cost of Goods Sold, Cr Inventory (perpetual)
      const cost = d.lines.filter((l) => l.item_id).reduce((a, l) => a + Number(l.quantity ?? 0) * Number(S.items.find((i: { item_id: string }) => i.item_id === l.item_id)?.sample_cost ?? 0), 0);
      if (cost > 0) entries.push({ journal_entry_id: randomUUID(), book_id: BOOK, entry_date: String(d.document_date), source: 'event', source_app: String(d.source_app), source_key: randomUUID(), source_doc_type: 'stock_movement', source_doc_no: number, event_type: 'goods_issued', rule_version: 1, made_by: d.made_by, approved_by: b.approved_by, narration: null, facts: {}, app_extras: null, reverses_entry_id: null, reversal_reason: null, lines: [{ account_id: acc('Cost of Goods Sold'), side: 'debit', amount: cost.toFixed(2) }, { account_id: acc('Inventory'), side: 'credit', amount: cost.toFixed(2) }], body: '' });
    }
    return out(d);
  });
  app.post('/accounting-billing/documents/:id/cancel', async (req, reply) => {
    const b = req.body as { reason: string; made_by: string; approved_by: string };
    const d = docs.find((x) => x.document_id === (req.params as { id: string }).id);
    if (!d) return send(reply, refuse('document_not_found', 'No such document.', 404));
    if (d.status === 'cancelled') return out(d);
    if (b.made_by === b.approved_by) return send(reply, refuse('maker_is_checker', 'The person who made an entry cannot approve it.'));
    if (d.status === 'approved' && d.journal_entry_id) {
      const r = await app.inject({ method: 'POST', url: `/accounting-core/entries/${d.journal_entry_id}/reverse`, payload: b });
      if (r.statusCode >= 300) return reply.code(r.statusCode).send(r.json());
      d.reversal_entry_id = r.json().journal_entry_id;
    }
    Object.assign(d, { status: 'cancelled', version: d.version + 1 });
    return out(d);
  });
  app.get('/accounting-tax/codes', async () => S.tax_codes);
  app.get('/accounting-tax/registrations', async () => S.tax_registrations);
  app.get('/accounting-inventory/items', async () => S.items);
  app.get('/accounting-inventory/settings/:id', async (req) => ({ book_id: (req.params as { id: string }).id, stock_method: stockMethod, changed_by: null, changed_at: null }));
  app.put('/accounting-inventory/settings/:id', async (req) => { const b = req.body as { stock_method: string; changed_by: string }; stockMethod = b.stock_method; return { book_id: (req.params as { id: string }).id, stock_method: stockMethod, changed_by: b.changed_by, changed_at: new Date().toISOString() }; });

  // every P&C call, with its query: the tests check ?on= is sent (Shivaprasad, 8-Dec)
  app.addHook('onRequest', async (req) => { if (req.url.startsWith('/parties-and-contacts')) pcCalls.push({ url: req.url.split('?')[0], query: { ...(req.query as Record<string, string>) }, workspace: String(req.headers['x-workspace-id'] ?? '') }); });
  app.get('/parties-and-contacts/own-companies', async () => [{ ...PARTIES[UAT], operated_party_id: UAT, branches: [] }]);
  app.get('/parties-and-contacts/parties', async (req) => {
    const q = req.query as { relationship?: string; with_party_id?: string; search?: string };
    const ids = q.relationship === 'customer' ? (q.with_party_id === UAT ? CUSTOMERS : []) : Object.keys(PARTIES);
    const s = (q.search ?? '').toLowerCase();
    return ids.map((id) => PARTIES[id]).filter((p) => !s || p.legal_name.toLowerCase().includes(s) || p.identifiers.some((i) => String((i as { value: string }).value).toLowerCase().includes(s)))
      .map((p) => ({ party_id: p.party_id, legal_name: p.legal_name, gstins: p.identifiers.filter((i) => (i as { scheme_code: string }).scheme_code === 'IN_GST').map((i) => ({ value: (i as { value: string }).value, state_code: (i as { jurisdiction_scope_code: string }).jurisdiction_scope_code, gst_state_code: (i as { gst_state_code: string }).gst_state_code })) }));
  });
  app.get('/parties-and-contacts/parties/:id', async (req, reply) => PARTIES[(req.params as { id: string }).id] ?? reply.code(404).send({ detail: { code: 'party_not_found', reason: 'No such party.' } }));

  const url = await app.listen({ port, host: '127.0.0.1' });
  return { url, close: () => app.close(), entries, pcCalls, docs };
}
