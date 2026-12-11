// A TEST DOUBLE of Aryan's engine, for our adapter's tests only. It is NOT the engine.
// Refreshed 11-Dec-2026 (T22, step S2) to accounting-anchor @ f98e5ac (migration acct_0059). Its data and behaviour come from
// the engine's RECORDED answers at that head (L-05):
//   fixtures/be_flow_f98e5ac.json   be_flow.json's 122 calls replayed once on a FRESH database (aikyat_engine_f98e5ac_t22,
//                                   engine on :8010), each request with the engine's live answer ("be_flow N" below)
//   fixtures/engine_extra_f98e5ac.json  the T22 supplement on the same database ("extra N" below): periodic goods-out,
//                                   movement idempotency, the credit note ledger, the movement list
// Where this double does something no recorded answer shows, the line says TEST DOUBLE GUESS; the list is in
// team/contracts/A_engine.md. The P&C routes here copy the engine's own `pc` sample: they are a TEST DOUBLE for the tests and
// ENGINE_STANDIN only, never a Backend 1.1 source (Q-21).
// fixtures/engine_sample.json (f32988c / ac2c240, 15 accounts) is no longer read: superseded by the recording.
import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FLOW = (JSON.parse(readFileSync(fileURLToPath(new URL('./fixtures/be_flow_f98e5ac.json', import.meta.url)), 'utf8')) as { calls: { response: unknown }[] }).calls;
// A fresh database's data, as be_flow's first reads show it: 0 books, 1 accounts (19), 3 rule invoice_approved v2, 35 tax codes,
// 36 tax registrations, 37 items (standard_cost). Copied, so a test that adds an account never changes the recording.
const S = JSON.parse(JSON.stringify({ books: FLOW[0].response, accounts: FLOW[1].response, rule: FLOW[3].response, tax_codes: FLOW[35].response, tax_registrations: FLOW[36].response, items: FLOW[37].response }));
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
// round-2 customers of the same sample (P&C migration 0041, ids as in the engine repo): inter-state (Event 002) and service (Event 003)
export const WESTERN = '96300561-a6ee-5960-a029-a6b152bd17cc';
export const PRESTIGE = '9cb4f71d-4099-5e66-93f6-b04ddbc3a34a';
PARTIES[WESTERN] = { party_id: WESTERN, party_kind: 'organisation', legal_name: 'Western Valve Traders', legal_form_code: null, identifiers: [ident('IN_GST', '27AAECW0000W1ZZ', 'IN-MH', '27')], addresses: [{ business_location_id: 'b1e0a2c4-0000-4000-8000-000000000027', display_name: 'Pune', address_lines: [], locality: 'Pune', state_code: 'IN-MH', gst_state_code: '27', postal_code: '411018', country_code: 'IN' }], relationships: [{ kind: 'customer', with_party_id: UAT }] };
PARTIES[PRESTIGE] = { party_id: PRESTIGE, party_kind: 'organisation', legal_name: 'Prestige Facilities', legal_form_code: null, identifiers: [ident('IN_GST', '29AAECP0000P1ZG', 'IN-KA', '29')], addresses: [{ business_location_id: 'b1e0a2c4-0000-4000-8000-000000000029', display_name: 'Bengaluru', address_lines: [], locality: 'Bengaluru', state_code: 'IN-KA', gst_state_code: '29', postal_code: '560001', country_code: 'IN' }], relationships: [{ kind: 'customer', with_party_id: UAT }] };
const CUSTOMERS = [GANESH, WESTERN, PRESTIGE];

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
  app.post('/accounting-core/accounts', async (req, reply) => { // one chart per workspace (E8); be_flow call 31
    const b = req.body as { name: string; nature: string; subledger_type?: string; manual_journal_allowed?: boolean };
    if (S.accounts.some((a: { name: string }) => a.name === b.name)) return send(reply, refuse('account_exists', `An account named ${b.name} already exists.`));
    const a = { account_id: randomUUID(), name: b.name, nature: b.nature, subledger_type: b.subledger_type ?? 'none', manual_journal_allowed: b.manual_journal_allowed ?? true, control: false, postable: true };
    S.accounts.push(a); return reply.code(201).send(a);
  });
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
    // A manual journal (be_flow 23-25): no event, an Idempotency-Key header instead of source_key; never on a control account
    if (h.source === 'manual') {
      const k = req.headers['idempotency-key'];
      if (!k) return send(reply, refuse('idempotency_key_required', 'A manual journal is sent with an Idempotency-Key header (a UUID), so a retry never posts it twice.'));
      for (const [i, l] of lines.entries()) {
        const a = S.accounts.find((x: { account_id: string }) => x.account_id === l.account_id);
        if (!a) return send(reply, refuse('account_not_found', `Line ${i + 1}: no such account.`, 404));
        if (a.control || a.manual_journal_allowed === false) return send(reply, refuse('manual_journal_not_allowed', `Line ${i + 1}: ${a.name} takes no manual journal.`));
      }
      h.source_key = String(k);
    }
    if (!h.source_key) return send(reply, refuse('source_key_required', 'Name the record\'s own id as source_key, so a retry never posts it twice.'));
    if (h.book_id !== BOOK) return send(reply, refuse('book_not_found', 'No such book.', 404));
    if (!h.made_by || !h.approved_by) return send(reply, { status: 422, body: { detail: [{ loc: ['body', 'header', !h.made_by ? 'made_by' : 'approved_by'], msg: 'Field required' }] } });
    if (h.made_by === h.approved_by) return send(reply, refuse('maker_is_checker', 'The person who made an entry cannot approve it.'));
    const key = String(h.source_key).toLowerCase();
    // a retry compares the money, not the words (narration, notes, source_refs and app_extras are not compared)
    const money = JSON.stringify({ b: h.book_id, d: h.entry_date, e: h.event_type, v: h.rule_version, f: h.facts, l: lines.map((l) => ({ ...l, note: undefined })) });
    const before = entries.find((e) => e.source_key === key);
    if (before) return before.body === money ? reply.code(200).send(named(before)) : send(reply, refuse('source_key_reused', 'This record was already posted with different values. To change a posted invoice, reverse it and post again, or raise a credit or debit note.'));
    if (String(h.entry_date) < '2026-12-01') return send(reply, refuse('period_closed', 'The entry date is in a closed period.')); // be_flow 2: a fresh book has Apr-Nov 2026 closed, Dec-Mar open; 29: period_closed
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
    const e: Entry = { journal_entry_id: randomUUID(), book_id: BOOK, entry_date: String(h.entry_date), source: h.source === 'manual' ? 'manual' : 'event', source_app: (h.source_app as string) ?? null, source_key: key, source_doc_type: (h.source_doc_type as string) ?? null, source_doc_no: (h.source_doc_no as string) ?? null, event_type: (h.event_type as string) ?? null, rule_version: (h.rule_version as number) ?? null, made_by: String(h.made_by), approved_by: String(h.approved_by), narration: (h.narration as string) ?? null, facts, app_extras: null, reverses_entry_id: null, reversal_reason: null, lines, body: money };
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
  // As recorded (be_flow "Sales by customer"): one account's balance split by counterparty, as on a date.
  app.get('/accounting-core/books/:id/counterparty-totals', async (req) => {
    const q = req.query as { account_id: string; as_of: string };
    const bal = new Map<string, number>();
    for (const e of entries.filter((x) => x.entry_date <= q.as_of)) for (const l of e.lines) if (l.account_id === q.account_id && l.subledger_party_id) bal.set(l.subledger_party_id, (bal.get(l.subledger_party_id) ?? 0) + (l.side === 'debit' ? 1 : -1) * Number(l.amount));
    return { totals: [...bal].filter(([, v]) => Math.abs(v) > 0.001).map(([id, v]) => ({ counterparty_id: id, amount: Math.abs(v).toFixed(2), side: v > 0 ? 'debit' : 'credit' })), next_cursor: null };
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
  // document_id: kept by this double only, for the tests (the engine's movement names the document LINE: source_document_line_id)
  type Mv = { stock_movement_id: string; document_id: string | null; book_id: string; item_id: string; quantity: string; kind: string; stock_method: string; source_key: string; document_no: string; movement_date: string; on: string; source_document_line_id: string | null; returns_movement_id: string | null; counterparty_id: string | null; cost_per_unit: string | null; made_by: string; approved_by: string; journal_entry_id: string | null; details: Record<string, unknown>; sent: string };
  const movements: Mv[] = [];
  const peek = (kind: string) => `${kind === 'credit_note' ? 'CN' : kind === 'debit_note' ? 'DN' : 'SI'}/26-27/${String((series.get(kind) ?? 0) + 1).padStart(4, '0')}`;
  const sum = (d: Doc, k: string) => d.lines.reduce((a, l) => a + Number((l.tax as Record<string, string>)?.[k] ?? 0), 0);
  const shape = (b: Record<string, unknown>, keep?: Doc): Doc => {
    const lines = ((b.lines as Record<string, unknown>[]) ?? []).map((l, i) => ({ against_line_id: null, item_id: null, quantity: null, rate: null, tax_code_id: null, tax: {}, details: {}, ...l, taxable: Number(l.taxable).toFixed(2), document_line_id: randomUUID(), line_no: i + 1 }));
    const d = { document_id: keep?.document_id ?? randomUUID(), book_id: b.book_id, kind: b.kind, status: 'draft', own_party_id: b.own_party_id, counterparty_id: b.counterparty_id ?? null, ship_to_party_id: b.ship_to_party_id ?? null,
      document_date: b.document_date, due_date: b.due_date ?? null, currency: b.currency ?? 'INR', place_of_supply: b.place_of_supply ?? null, own_gstin: b.own_gstin ?? null, counterparty_gstin: b.counterparty_gstin ?? null,
      taxable: '0', tax: '0', total: '0', number: null, against_document_id: b.against_document_id ?? null, journal_entry_id: null, reversal_entry_id: null, made_by: b.made_by as string, approved_by: null,
      source_app: b.source_app ?? null, source_key: b.source_key ?? null, narration: b.narration ?? null, reason: b.reason ?? null, version: (keep?.version ?? 0) + 1, details: (b.details as Record<string, unknown>) ?? {}, lines, recorded: keep?.recorded ?? Date.now() + docs.length } as Doc;
    const taxable = lines.reduce((a, l) => a + Number(l.taxable), 0), tax = ['cgst', 'sgst', 'igst', 'cess'].reduce((a, k) => a + sum(d, k), 0);
    return Object.assign(d, { taxable: taxable.toFixed(2), tax: tax.toFixed(2), total: (taxable + tax).toFixed(2) });
  };
  const out = (d: Doc) => ({ ...d, recorded: undefined, sent: undefined });
  const factsOf = (d: Doc, number: string) => {
    const igst = sum(d, 'igst');
    const kinds = [...new Set(d.lines.map((l) => String(l.income_kind)))];
    const account = (k: string) => S.rule.lines[1].allowed_by_kind[k][0].account_id as string; // the engine picks the income account by kind
    return {
      invoice_no: number, own_gstin: d.own_gstin, invoice_date: d.document_date, due_date: d.due_date ?? d.document_date, counterparty_id: d.counterparty_id, counterparty_gstin: d.counterparty_gstin,
      place_of_supply: d.place_of_supply, tax_type: igst > 0 ? 'igst' : 'cgst_sgst', taxable_value: d.taxable, cgst: sum(d, 'cgst').toFixed(2), sgst: sum(d, 'sgst').toFixed(2), igst: igst.toFixed(2), total: d.total,
      income_parts: kinds.map((k) => { const ls = d.lines.filter((l) => l.income_kind === k); return { kind: k, account: account(k), taxable: ls.reduce((a, l) => a + Number(l.taxable), 0).toFixed(2), cgst: '', sgst: '', igst: '' }; }),
      _income_account: (d.lines.find((l) => l.income_account_id)?.income_account_id as string | undefined) ?? account(kinds[0] ?? 'goods'), _kinds: kinds.length,
    } as Record<string, unknown>;
  };
  // PR #85 (E13): a line may name its Sales ledger, one the rule allows for its kind
  const incomeBad = (b: Record<string, unknown>) => {
    for (const [i, l] of ((b.lines as Record<string, unknown>[]) ?? []).entries()) {
      if (!l.income_account_id) continue;
      // extra 13-17: any account on a credit note line, even Sales Returns, is refused
      if (b.kind === 'credit_note') return refuse('income_account_not_allowed', `Line ${i + 1}: a credit note follows its invoice line; send no income_account_id.`);
      const allowed = (S.rule.lines[1].allowed_by_kind[String(l.income_kind)] ?? []) as { account_id: string; name?: string }[];
      if (!allowed.some((a) => a.account_id === l.income_account_id)) return refuse('income_account_not_allowed', `Line ${i + 1}: that account is not one a ${l.income_kind} line may take. Allowed: ${allowed.map((a) => a.name).join(', ')}.`); // be_flow 48
    }
    return null;
  };
  const docBad = (b: Record<string, unknown>) => {
    for (const k of ['book_id', 'kind', 'own_party_id', 'document_date', 'made_by']) if (!b[k]) return { status: 422, body: { detail: [{ type: 'missing', loc: ['body', k], msg: 'Field required' }] } };
    for (const [i, l] of ((b.lines as Record<string, unknown>[]) ?? []).entries()) if (l.taxable === undefined || !/^(goods|service)$/.test(String(l.income_kind))) return { status: 422, body: { detail: [{ type: 'missing', loc: ['body', 'lines', i, l.taxable === undefined ? 'taxable' : 'income_kind'], msg: 'Field required' }] } };
    if (b.book_id !== BOOK) return refuse('book_not_found', 'No such book.', 404);
    // J-009 (migration 0050, 9-Dec): every line names a tax code, and the tax sent is checked (never worked out):
    // same state as our GSTIN → CGST + SGST, another state → IGST, each kind within 1 paisa. A credit note line: full tax or none.
    const ownState = String(b.own_gstin ?? '').slice(0, 2), intra = !b.place_of_supply || String(b.place_of_supply) === ownState;
    for (const [i, l] of ((b.lines as Record<string, unknown>[]) ?? []).entries()) {
      if (!l.tax_code_id && l.item_id) l.tax_code_id = S.items.find((x: { item_id: string }) => x.item_id === l.item_id)?.default_tax_code_id ?? null; // be_flow 51 (J-030): the item's default
      const tc = (S.tax_codes as { tax_code_id: string; code: string; components: { kind: string; rate: string }[] }[]).find((t) => t.tax_code_id === l.tax_code_id);
      if (!tc) return refuse('tax_invalid', `Line ${i + 1}: name a tax code (GST18, GST12, or GST0 for no tax).`);
      const rate = (k: string) => Number(tc.components.find((c) => c.kind === k)?.rate ?? 0);
      const want: Record<string, number> = intra ? { cgst: Number(l.taxable) * rate('cgst') / 100, sgst: Number(l.taxable) * rate('sgst') / 100 } : { igst: Number(l.taxable) * rate('igst') / 100 };
      const sent = (l.tax ?? {}) as Record<string, string>;
      const none = Object.values(sent).every((v) => Number(v) === 0);
      if (b.kind === 'credit_note' && none) continue;
      for (const k of intra ? ['cgst', 'sgst', 'igst'] : ['igst', 'cgst', 'sgst']) { // the head the state calls for first
        const w = Math.round((want[k] ?? 0) * 100) / 100, g = Number(sent[k] ?? 0);
        if (Math.abs(w - g) > 0.01) return refuse('tax_invalid', `Line ${i + 1}: ${tc.code} gives ${k.toUpperCase()} ${w.toFixed(2)} (${intra ? 'same state' : 'another state'}), not ${g.toFixed(2)}.`);
      }
    }
    return null;
  };
  // Credit and debit notes (PR #84; be_flow calls 60-79, the engine's real answers): a note names the approved invoice it
  // changes (against_document_id) and each line the invoice line (against_line_id); party, GSTINs and place of supply are
  // the invoice's (another GSTIN: credit_note_mismatch); a debit note says why (reason_required).
  const noteBad = (b: Record<string, unknown>) => {
    if (b.kind !== 'credit_note' && b.kind !== 'debit_note') return null;
    const inv = docs.find((x) => x.document_id === b.against_document_id && x.kind === 'invoice');
    if (!inv) return refuse('invoice_not_found', 'A note names the approved invoice it changes (against_document_id).', 404);
    if (inv.status !== 'approved') return refuse('invoice_not_approved', 'Only an approved invoice takes a note.');
    for (const k of ['counterparty_id', 'counterparty_gstin', 'own_gstin', 'place_of_supply'] as const)
      if (b[k] != null && b[k] !== (inv as Record<string, unknown>)[k]) return refuse(`${b.kind}_mismatch`, `${k} is the invoice's: ${(inv as Record<string, unknown>)[k]}, not ${b[k]}.`);
    for (const [i, l] of ((b.lines as Record<string, unknown>[]) ?? []).entries())
      if (!inv.lines.some((x) => x.document_line_id === l.against_line_id)) return refuse('line_not_on_invoice', `TEST DOUBLE: line ${i + 1} names no line of the invoice.`);
    if (b.kind === 'debit_note' && !String(b.reason ?? '').trim()) return refuse('reason_required', 'A debit note says why it was raised (reason).');
    return null;
  };
  const fromInvoice = (b: Record<string, unknown>) => {
    if (b.kind !== 'credit_note' && b.kind !== 'debit_note') return b;
    const inv = docs.find((x) => x.document_id === b.against_document_id) as Record<string, unknown> | undefined;
    return inv ? { ...b, counterparty_id: inv.counterparty_id, counterparty_gstin: inv.counterparty_gstin, own_gstin: inv.own_gstin, place_of_supply: inv.place_of_supply } : b;
  };
  app.post('/accounting-billing/documents', async (req, reply) => {
    const b0 = req.body as Record<string, unknown>;
    const nb = noteBad(b0); if (nb) return send(reply, nb);
    const b = fromInvoice(b0);
    const bad = docBad(b) ?? incomeBad(b); if (bad) return send(reply, bad);
    // PR #85 (E18): the app's own key; the same key with the same body gives back the same document
    if (b.source_key) {
      const was = docs.find((x) => x.source_app === b.source_app && x.source_key === b.source_key);
      if (was) return JSON.stringify(was.sent) === JSON.stringify(b0) ? reply.code(200).send(out(was)) : send(reply, refuse('source_key_reused', `${b.source_app} key ${b.source_key} is document ${was.document_id}, saved with another body. Send the same body, or a new key.`));
    }
    const d = shape(b); (d as Record<string, unknown>).sent = b0; docs.push(d); return reply.code(201).send(out(d));
  });
  app.put('/accounting-billing/documents/:id', async (req, reply) => {
    const b = req.body as Record<string, unknown>;
    const i = docs.findIndex((x) => x.document_id === (req.params as { id: string }).id);
    if (i < 0) return send(reply, refuse('document_not_found', 'No such document.', 404));
    if (docs[i].status !== 'draft') return send(reply, refuse('document_not_draft', 'Only a draft is saved again.'));
    if (b.version !== docs[i].version) return send(reply, refuse('document_changed', `The document was changed since version ${b.version} (now ${docs[i].version}); read it again.`, 409));
    const bad = docBad(b) ?? incomeBad(b) ?? ((b.source_key ?? null) !== ((docs[i] as Record<string, unknown>).source_key ?? null) || (b.source_app ?? null) !== (docs[i].source_app ?? null) ? refuse('source_key_fixed', "A document's source_app and source_key are kept as first saved: send them unchanged.") : null);
    if (bad) return send(reply, bad);
    docs[i] = shape(b, docs[i]); return out(docs[i]);
  });
  app.get('/accounting-billing/documents', async (req) => {
    const q = req.query as { kind?: string; status?: string; source_app?: string; source_key?: string };
    return { documents: docs.filter((d) => (!q.kind || d.kind === q.kind) && (!q.status || d.status === q.status) && (!q.source_app || d.source_app === q.source_app) && (!q.source_key || d.source_key === q.source_key)).sort((a, b) => b.recorded - a.recorded).map(out), next_cursor: null };
  });
  app.get('/accounting-billing/documents/:id', async (req, reply) => {
    const d = docs.find((x) => x.document_id === (req.params as { id: string }).id);
    return d ? out(d) : send(reply, refuse('document_not_found', 'No such document.', 404));
  });
  app.get('/accounting-billing/series/:kind/peek', async (req) => ({ number: peek((req.params as { kind: string }).kind) }));
  // credit_note_approved v2 (be_flow 65; extra 21): Dr Sales Returns taxable, Dr each tax, Cr Trade Receivables total with the
  // bill of the INVOICE (reference = the invoice number, own date = the note's date, no due date); debit_note_approved v3
  // (be_flow 72): Dr Trade Receivables total (bill = the invoice number, the note's date and due date), Cr the income account
  // by kind, Cr each tax. A credit note on a service line: TEST DOUBLE GUESS (Sales Returns, as for goods; not recorded).
  const noteLines = (d: Doc, number: string): Line[] => {
    void number;
    const p = d.counterparty_id as string, cn = d.kind === 'credit_note';
    const inv = docs.find((x) => x.document_id === d.against_document_id)!;
    const byAcc = new Map<string, number>();
    for (const l of d.lines) { const a = cn ? acc('Sales Returns') : ((l.income_account_id as string) ?? S.rule.lines[1].allowed_by_kind[String(l.income_kind)][0].account_id); byAcc.set(a, (byAcc.get(a) ?? 0) + Number(l.taxable)); }
    const tax = (k: string) => sum(d, k);
    const own = cn ? 'debit' : 'credit', party = cn ? 'credit' : 'debit';
    const out: Line[] = [
      ...(cn ? [] : [{ account_id: TR, side: 'debit' as const, amount: d.total as string, subledger_party_id: p, counterparty_id: p, bill: { reference: String(inv.number), own_date: String(d.document_date), due_date: (d.due_date as string) ?? null } }]),
      ...[...byAcc].map(([a, v]) => ({ account_id: a, side: own as 'debit' | 'credit', amount: v.toFixed(2), counterparty_id: p })),
      ...[['cgst', 'Output CGST'], ['sgst', 'Output SGST'], ['igst', 'Output IGST']].filter(([k]) => tax(k) > 0).map(([k, n]) => ({ account_id: acc(n), side: own as 'debit' | 'credit', amount: tax(k).toFixed(2), counterparty_id: p })),
      ...(cn ? [{ account_id: TR, side: 'credit' as const, amount: d.total as string, subledger_party_id: p, counterparty_id: p, bill: { reference: String(inv.number), own_date: String(d.document_date), due_date: null } }] : []),
    ];
    void party; return out;
  };
  const isNote = (d: Doc) => d.kind === 'credit_note' || d.kind === 'debit_note';
  const noteEvent = (d: Doc) => (d.kind === 'credit_note' ? { event_type: 'credit_note_approved', rule_version: 2 } : { event_type: 'debit_note_approved', rule_version: 3 }); // be_flow 65, 72
  app.get('/accounting-billing/documents/:id/preview', async (req, reply) => {
    const d = docs.find((x) => x.document_id === (req.params as { id: string }).id);
    if (!d) return send(reply, refuse('document_not_found', 'No such document.', 404));
    if (d.status !== 'draft') {
      const entry = d.journal_entry_id ? named(entries.find((e) => e.journal_entry_id === d.journal_entry_id)!) : null;
      const reversal = d.reversal_entry_id ? named(entries.find((e) => e.journal_entry_id === d.reversal_entry_id)!) : null;
      return { final: true, document: out(d), number: d.number, preview: null, entry, reversal };
    }
    const number = peek(String(d.kind));
    if (isNote(d)) return { final: false, document: out(d), number, preview: { ...noteEvent(d), lines: noteLines(d, number).map((l) => ({ subledger_party_id: null, bill: null, details: {}, ...l })), warnings: [] }, entry: null, reversal: null };
    const f = factsOf(d, number);
    const lines = ruleLines(f as Record<string, string>, f._income_account as string);
    if ('code' in lines) return send(reply, refuse(lines.code, lines.reason));
    return { final: false, document: out(d), number, preview: { event_type: 'invoice_approved', rule_version: 2, lines: lines.map((l) => ({ subledger_party_id: null, bill: null, ...l })), warnings: [] }, entry: null, reversal: null };
  });
  app.post('/accounting-billing/documents/:id/approve', async (req, reply) => {
    const b = req.body as { approved_by?: string };
    const d = docs.find((x) => x.document_id === (req.params as { id: string }).id);
    if (!d) return send(reply, refuse('document_not_found', 'No such document.', 404));
    if (!b?.approved_by) return send(reply, { status: 422, body: { detail: [{ type: 'missing', loc: ['body', 'approved_by'], msg: 'Field required' }] } });
    if (d.status === 'approved') return out(d); // approved before: the same document and entry
    if (d.status !== 'draft') return send(reply, refuse('document_not_draft', 'Only a draft is approved.'));
    if (d.kind === 'invoice' && !d.counterparty_id) return send(reply, refuse('customer_required', 'A invoice names its customer (counterparty_id).'));
    if (b.approved_by === d.made_by) return send(reply, refuse('maker_is_checker', 'The person who made an entry cannot approve it.'));
    const number = peek(String(d.kind));
    if (isNote(d)) {
      const inv = docs.find((x) => x.document_id === d.against_document_id)!;
      if (d.kind === 'credit_note') { // be_flow 64: never more than is left of the invoice
        const done = docs.filter((x) => x.kind === 'credit_note' && x.status === 'approved' && x.against_document_id === inv.document_id).reduce((a, x) => a + Number(x.taxable), 0);
        const left = Number(inv.taxable) - done;
        if (Number(d.taxable) > left + 0.001) return send(reply, refuse('credit_exceeds_invoice', `The invoice has ${left.toFixed(2)} of taxable left to credit; this note is ${Number(d.taxable).toFixed(2)}.`));
      }
      const header = { book_id: d.book_id, entry_date: d.document_date, source_app: d.source_app, source_key: d.document_id, source_doc_type: d.kind, source_doc_no: number, source_refs: [], ...noteEvent(d), made_by: d.made_by, approved_by: b.approved_by, narration: (d as Record<string, unknown>).narration ?? null, facts: { original_invoice_no: inv.number, reason: (d as Record<string, unknown>).reason ?? null } };
      const r = await app.inject({ method: 'POST', url: '/accounting-core/entries', headers: { 'x-workspace-id': String(req.headers['x-workspace-id']) }, payload: { header, lines: noteLines(d, number) } });
      if (r.statusCode >= 300) return reply.code(r.statusCode).send(r.json());
      series.set(String(d.kind), (series.get(String(d.kind)) ?? 0) + 1);
      Object.assign(d, { status: 'approved', number, journal_entry_id: r.json().journal_entry_id, approved_by: b.approved_by, version: d.version + 1 });
      return out(d); // goods never move on a note (PR #84); a return's goods come back as a stock movement
    }
    const f = factsOf(d, number);
    if (Number(f._kinds) > 1) return send(reply, refuse('double_only_one_income_kind', 'TEST DOUBLE: one income kind per invoice here (the engine makes one income part per kind).'));
    const lines = ruleLines(f as Record<string, string>, f._income_account as string);
    if ('code' in lines) return send(reply, refuse(lines.code, lines.reason));
    const facts = { ...f }; delete facts._income_account; delete facts._kinds;
    const header = { book_id: d.book_id, entry_date: d.document_date, source_app: d.source_app, source_key: d.document_id, source_doc_type: d.kind, source_doc_no: number, source_refs: [], event_type: 'invoice_approved', rule_version: 2, made_by: d.made_by, approved_by: b.approved_by, narration: (d as Record<string, unknown>).narration ?? null, facts };
    const r = await app.inject({ method: 'POST', url: '/accounting-core/entries', headers: { 'x-workspace-id': String(req.headers['x-workspace-id']) }, payload: { header, lines } });
    if (r.statusCode >= 300) return reply.code(r.statusCode).send(r.json()); // period_closed and the rest: no number taken
    series.set(String(d.kind), (series.get(String(d.kind)) ?? 0) + 1);
    Object.assign(d, { status: 'approved', number, journal_entry_id: r.json().journal_entry_id, approved_by: b.approved_by, version: d.version + 1 });
    return out(d); // goods never move on approve (10-Dec): they go out by their own call (be_flow 55)
  });
  app.post('/accounting-billing/documents/:id/cancel', async (req, reply) => {
    const b = req.body as { reason: string; made_by: string; approved_by: string };
    const d = docs.find((x) => x.document_id === (req.params as { id: string }).id);
    if (!d) return send(reply, refuse('document_not_found', 'No such document.', 404));
    if (d.status === 'cancelled') return out(d);
    if (d.kind === 'invoice' && docs.some((x) => x.kind === 'credit_note' && x.status === 'approved' && x.against_document_id === d.document_id)) return send(reply, refuse('invoice_has_credit_notes', 'The invoice has approved credit notes; cancel those first.'));
    if (b.made_by === b.approved_by) return send(reply, refuse('maker_is_checker', 'The person who made an entry cannot approve it.'));
    if (d.status === 'approved' && d.journal_entry_id) {
      const r = await app.inject({ method: 'POST', url: `/accounting-core/entries/${d.journal_entry_id}/reverse`, headers: { 'x-workspace-id': String(req.headers['x-workspace-id']) }, payload: b });
      if (r.statusCode >= 300) return reply.code(r.statusCode).send(r.json());
      d.reversal_entry_id = r.json().journal_entry_id;
    }
    Object.assign(d, { status: 'cancelled', version: d.version + 1 });
    return out(d);
  });
  app.get('/accounting-tax/codes', async () => S.tax_codes);
  app.get('/accounting-tax/registrations', async () => S.tax_registrations);
  app.get('/accounting-inventory/items', async () => S.items);
  // Goods out or back, quantity only (be_flow 55, 76-81, 117; extra 4-10). One stock method per book (be_flow 38-39).
  app.post('/accounting-inventory/movements', async (req, reply) => {
    const b = req.body as { book_id: string; item_id: string; kind: string; quantity: string; on: string; document_no: string; source_key: string | null; counterparty_id?: string | null; source_document_line_id?: string | null; returns_movement_id?: string | null; made_by: string; approved_by: string; details?: Record<string, unknown> };
    if (!b.source_key) return send(reply, refuse('source_key_required', "Name the movement's own id as source_key.")); // be_flow 81
    const sent = JSON.stringify(b);
    const same = movements.find((m) => m.source_key === b.source_key);
    if (same) return same.sent === sent ? reply.code(200).send(mvOut(same)) : send(reply, refuse('source_key_reused', 'This movement was recorded with other values.')); // be_flow 77; extra 5, 6
    const item = S.items.find((i: { item_id: string }) => i.item_id === b.item_id);
    if (!item) return send(reply, refuse('item_not_found', 'No such item.', 404)); // TEST DOUBLE GUESS: code not recorded
    if (item.kind !== 'goods') return send(reply, refuse('item_not_goods', `${item.name} is a service: it is never issued or returned.`)); // be_flow 80
    if (b.made_by === b.approved_by) return send(reply, refuse('maker_is_checker', 'The person who made an entry cannot approve it.')); // extra 8
    let cost = item.standard_cost ?? null;
    if (b.kind === 'returned' && b.returns_movement_id) { // a return names its issue: never more than is left, at the issue's cost (be_flow 78-79, 117)
      const issue = movements.find((m) => m.stock_movement_id === b.returns_movement_id);
      if (!issue) return send(reply, refuse('movement_not_found', 'No such issue.', 404)); // TEST DOUBLE GUESS: code not recorded
      const back = movements.filter((m) => m.returns_movement_id === issue.stock_movement_id).reduce((a, m) => a + Number(m.quantity), 0);
      const left = Math.abs(Number(issue.quantity)) - back;
      if (Number(b.quantity) > left + 1e-9) return send(reply, refuse('return_exceeds_issue', `Only ${left} of the issue is left to return.`));
      cost = issue.cost_per_unit;
    } // a return naming no issue (EV-008 after an invoice whose goods never went out): TEST DOUBLE GUESS, taken as given
    const method = stockMethod ?? 'perpetual'; // TEST DOUBLE GUESS: a movement on a book with no stock method set is not recorded
    let journal: string | null = null;
    if (method === 'perpetual') { // be_flow 55, 76, 78: the cost moves too (Dr Cost of Goods Sold, Cr Inventory; a return the other way)
      const amount = (Number(b.quantity) * Number(cost ?? 0)).toFixed(2);
      journal = randomUUID();
      entries.push({ journal_entry_id: journal, book_id: BOOK, entry_date: b.on, source: 'event', source_app: null, source_key: b.source_key, source_doc_type: 'stock_movement', source_doc_no: b.document_no, event_type: b.kind === 'returned' ? 'goods_returned' : 'goods_issued', rule_version: 1, made_by: b.made_by, approved_by: b.approved_by, narration: null, facts: {}, app_extras: null, reverses_entry_id: null, reversal_reason: null, lines: b.kind === 'returned' ? [{ account_id: acc('Inventory'), side: 'debit', amount }, { account_id: acc('Cost of Goods Sold'), side: 'credit', amount }] : [{ account_id: acc('Cost of Goods Sold'), side: 'debit', amount }, { account_id: acc('Inventory'), side: 'credit', amount }], body: '' });
    } // periodic: the movement only, no entry (extra 4)
    const line = b.source_document_line_id ? docs.find((d) => d.lines.some((l) => l.document_line_id === b.source_document_line_id)) : undefined; // extra 7: a line id that is no document line is still taken
    const m: Mv = { stock_movement_id: randomUUID(), document_id: line?.document_id ?? null, book_id: b.book_id, item_id: b.item_id, quantity: b.kind === 'returned' ? String(b.quantity) : `-${b.quantity}`, kind: b.kind, stock_method: method, source_key: b.source_key, document_no: b.document_no, movement_date: b.on, on: b.on, source_document_line_id: b.source_document_line_id ?? null, returns_movement_id: b.returns_movement_id ?? null, counterparty_id: b.counterparty_id ?? null, cost_per_unit: cost, made_by: b.made_by, approved_by: b.approved_by, journal_entry_id: journal, details: b.details ?? {}, sent };
    movements.push(m);
    return reply.code(201).send(mvOut(m));
  });
  const mvOut = (m: Mv) => ({ ...m, document_id: undefined, on: undefined, counterparty_id: undefined, sent: undefined });
  // extra 23-24: the book's movements, by document number and kind
  app.get('/accounting-inventory/movements', async (req) => {
    const q = req.query as { book_id: string; document_no?: string; kind?: string; item_id?: string };
    return movements.filter((m) => m.book_id === q.book_id && (!q.document_no || m.document_no === q.document_no) && (!q.kind || m.kind === q.kind) && (!q.item_id || m.item_id === q.item_id)).map(mvOut);
  });
  app.get('/accounting-inventory/settings/:id', async (req) => ({ book_id: (req.params as { id: string }).id, stock_method: stockMethod, changed_by: null, changed_at: null }));
  app.put('/accounting-inventory/settings/:id', async (req) => { const b = req.body as { stock_method: string; changed_by: string }; stockMethod = b.stock_method; return { book_id: (req.params as { id: string }).id, stock_method: stockMethod, changed_by: b.changed_by, changed_at: new Date().toISOString() }; });

  // 9-Dec (097152e): the workspace header is required; a field the engine does not know is refused and counted
  const fieldReport: { source_app: string; route: string; field: string; count: number; first_seen: string; last_seen: string }[] = [];
  const KNOWN: Record<string, { top: string[]; line?: string[] }> = {
    'POST /accounting-billing/documents': { top: ['book_id', 'kind', 'own_party_id', 'counterparty_id', 'ship_to_party_id', 'document_date', 'due_date', 'currency', 'place_of_supply', 'own_gstin', 'counterparty_gstin', 'against_document_id', 'made_by', 'source_app', 'source_key', 'narration', 'reason', 'lines', 'details'], line: ['against_line_id', 'item_id', 'quantity', 'rate', 'taxable', 'tax_code_id', 'tax', 'income_kind', 'income_account_id', 'details'] },
    'PUT /accounting-billing/documents/:id': { top: ['book_id', 'kind', 'own_party_id', 'counterparty_id', 'ship_to_party_id', 'document_date', 'due_date', 'currency', 'place_of_supply', 'own_gstin', 'counterparty_gstin', 'against_document_id', 'made_by', 'source_app', 'source_key', 'narration', 'reason', 'lines', 'details', 'version'], line: ['against_line_id', 'item_id', 'quantity', 'rate', 'taxable', 'tax_code_id', 'tax', 'income_account_id', 'income_kind', 'details'] },
    'POST /accounting-billing/documents/:id/approve': { top: ['approved_by'] }, // be_flow 52: issue_goods refused
    'POST /accounting-billing/documents/:id/cancel': { top: ['reason', 'made_by', 'approved_by'] },
    'POST /accounting-inventory/movements': { top: ['book_id', 'item_id', 'kind', 'quantity', 'on', 'made_by', 'approved_by', 'document_no', 'source_key', 'counterparty_id', 'source_document_line_id', 'returns_movement_id', 'stock_method', 'details'] },
  };
  app.addHook('preHandler', async (req, reply) => {
    if (!req.headers['x-workspace-id']) return reply.code(400).send({ detail: { code: 'workspace_required', reason: 'Send the X-Workspace-Id header with your workspace.' } });
    const known = KNOWN[`${req.method} ${req.routeOptions.url}`];
    if (!known || !req.body || typeof req.body !== 'object') return;
    const b = req.body as Record<string, unknown>;
    const bad = Object.keys(b).find((k) => !known.top.includes(k)) ?? (known.line ? ((b.lines as Record<string, unknown>[]) ?? []).flatMap((l, i) => Object.keys(l).filter((k) => !known.line!.includes(k)).map((k) => `lines[${i}].${k}`))[0] : undefined);
    if (!bad) return;
    const field = bad.replace(/\[\d+\]/, ''), now = new Date().toISOString(), route = req.routeOptions.url!.replace(':id', '{document_id}');
    const row = fieldReport.find((r) => r.route === route && r.field === field && r.source_app === String(b.source_app ?? ''));
    if (row) Object.assign(row, { count: row.count + 1, last_seen: now }); else fieldReport.push({ source_app: String(b.source_app ?? ''), route, field, count: 1, first_seen: now, last_seen: now });
    const [where, name] = bad.includes('.') ? bad.split('.') : ['the document', bad];
    if (!known.line && !known.top.includes('details')) return reply.code(422).send({ detail: { code: 'unknown_field', reason: `${name} is not a field of the request. Ask the accounting team to add a place for it.` } }); // be_flow 52
    return reply.code(422).send({ detail: { code: 'unknown_field', reason: `${name} is not a field of ${where}. Put it in details there, or ask the accounting team to add a place for it.` } }); // be_flow 119
  });
  app.get('/accounting-core/field-report', async () => ({ rows: fieldReport, next_cursor: null }));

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
  return { url, close: () => app.close(), entries, pcCalls, docs, movements };
}
