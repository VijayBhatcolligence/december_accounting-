// The screens' API (team/contracts/screen_api.md). Every route asks the ACTIVE backend (adapters/switch.ts); nothing is stored
// here. A screen whose data has no place in the active backend answers 501 NOT_SAVED with the reason (the screen stays,
// marked not saved). Input is checked for form and size here (Q-25, S-11), never for accounting.
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { APPROVALS } from './config';
import { AppError } from './shared/errors';
import { GST_STATES, TALLY_GROUPS } from './shared/reference';
import { activeBackend, backendState, switchBackend } from './adapters/switch';
import { today } from './adapters/external/context';

// ── form and size checks (S-06, S-11) ────────────────────────────────────────────────────────────────────────────
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIMITS = { name: 200, text: 2000, code: 100, lines: 200, details: 16_384 } as const;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'a date as YYYY-MM-DD');
const id = z.string().regex(UUID, 'an id (uuid)');
const text = (n: number = LIMITS.text) => z.string().max(n);
const details = z.record(z.unknown()).refine((v) => JSON.stringify(v).length <= LIMITS.details, `details: at most ${LIMITS.details} characters`);

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.output<S> {
  const p = schema.safeParse(body);
  if (!p.success) { const i = p.error.issues[0]; throw new AppError('INVALID', `${i.path.join('.') || 'body'}: ${i.message}`, 400, i.path.join('.')); }
  return p.data;
}
/** The company header: the active backend's company id; empty = the first company. */
const co = (req: FastifyRequest) => {
  const h = req.headers['x-company'];
  if (typeof h !== 'string' || !h) return undefined;
  if (h.length > LIMITS.code || !/^[A-Za-z0-9_.:-]+$/.test(h)) throw new AppError('INVALID', 'x-company: not a company id', 400, 'x-company');
  return h;
};
const user = (req: FastifyRequest) => req.headers['x-user'];
const q = (req: FastifyRequest) => req.query as Record<string, string | undefined>;
const qDate = (req: FastifyRequest, k: string, fallback: string) => { const v = q(req)[k]; return v ? parse(isoDate, v) : fallback; };
/** A path id that is sent on to a backend: must be an id, so it can never change the backend's route (S-06). */
const pid = (req: FastifyRequest) => parse(id, (req.params as { id: string }).id);
const b = () => activeBackend(); // read at the start of each request: a request never changes backend halfway

const salesBase = z.object({
  date: isoDate, debtorAccountId: z.string().min(1, 'pick the party').max(LIMITS.code), salesLedgerCode: text(LIMITS.code).optional(), narration: text().optional(),
  creditDays: z.number().int().min(0).max(3650).nullable().optional(), sourceKey: z.string().uuid().optional(),
  items: z.array(z.object({ itemCode: text(LIMITS.code), qty: z.number().positive().max(1e9), rate: z.number().min(0).max(1e12), discount: z.number().min(0).max(1e12).optional() })).max(LIMITS.lines).default([]),
  ledgers: z.array(z.object({ ledgerId: z.string().min(1, 'pick the ledger').max(LIMITS.code), amount: z.number().positive('type the amount').max(1e12), taxCodeId: text(LIMITS.code).optional(), sac: text(20).optional() })).max(LIMITS.lines).optional(),
  details: details.optional(),
});
const oneLine = (v: { items: unknown[]; ledgers?: unknown[] }) => v.items.length > 0 || (v.ledgers?.length ?? 0) > 0;
const salesInput = salesBase.refine(oneLine, { message: 'add at least one item or ledger line', path: ['items'] });
const noteInput = z.object({
  date: isoDate, invoiceId: z.string().min(1, 'pick the original invoice').max(LIMITS.code), narration: text().optional(), sourceKey: z.string().uuid().optional(),
  ledgerId: text(LIMITS.code).optional(), withGst: z.boolean().optional(), reasonCode: text(LIMITS.code).optional(), reasonText: text(500).optional(),
  buyerDebitNoteNo: text(LIMITS.code).optional(), creditDays: z.number().int().min(0).max(3650).nullable().optional(),
  items: z.array(z.object({ againstLineId: text(LIMITS.code), qty: z.number().min(0).max(1e9), rate: z.number().min(0).max(1e12) })).max(LIMITS.lines).optional(),
  amount: z.number().positive().max(1e12).optional(), goodsBack: z.boolean().optional(), details: details.optional(),
});

// Tally's other vouchers, and what each is waiting for before it can be saved
const WAITING: Record<string, string> = {
  sales_order: 'the engine has no sales order document yet (E19, asked)',
  credit_note: 'a later event (Event 003)', debit_note: 'debit notes come in the engine today (Aryan, 9-Dec); a later event',
  receipt: 'a later event', journal: 'a later event',
};
// Tally layer: Tally's voucher types (not company data, not a backend's)
const VOUCHER_TYPES = [
  { document_type: 'sales', name: 'Sales' }, { document_type: 'sales_order', name: 'Sales Order' }, { document_type: 'delivery_note', name: 'Delivery Note' },
  { document_type: 'credit_note', name: 'Credit Note' }, { document_type: 'debit_note', name: 'Debit Note' }, { document_type: 'receipt', name: 'Receipt' }, { document_type: 'journal', name: 'Journal' },
];
const vtype = (req: FastifyRequest) => parse(z.string().regex(/^[a-z_]{1,40}$/, 'a voucher type'), (req.params as { id: string }).id);

/** The mode answer: which backend is active, its parts, and the generation the screens send back (Q-11). */
function mode() {
  const a = b(), st = backendState();
  return { approvals: APPROVALS, backend: a.id, label: a.label, parts: a.parts(), double: a.double(), generation: st.generation, switches: st.switches, since: st.since };
}

export async function registerRoutes(app: FastifyInstance) {
  // ── The backend switch (Q-11) ──────────────────────────────────────────────────────────────────────────────────
  app.get('/api/mode', () => mode());
  app.get('/api/backend', () => ({ ...mode(), choices: [{ id: 'external', label: "Backend 1.1 · Aryan's engine + Shivaprasad's P&C" }, { id: 'own', label: 'Backend 1.2 · our backend' }] }));
  app.post('/api/backend/switch', (req) => {
    const { to } = parse(z.object({ to: z.enum(['external', 'own']) }), req.body);
    switchBackend(to);
    return { ...mode(), next: 'Go to the Home page: the screens read and write the switched backend from now on.' };
  });
  app.get('/api/backend/capabilities', () => ({ backend: b().id, fields: b().capabilities() }));
  app.get('/api/backend/health', async () => ({ backend: b().id, ...(await b().health() as object) }));
  app.get('/api/engine/status', () => b().engineStatus());
  app.get('/api/setup-status', async () => ({ engine: await b().engineStatus() }));

  // ── Company and F11 ────────────────────────────────────────────────────────────────────────────────────────────
  app.get('/api/companies', (req) => b().companies(q(req).on ? parse(isoDate, q(req).on) : undefined));
  app.get('/api/company', (req) => b().company(co(req)).catch((e) => (e.code === 'NO_SUCH_COMPANY' && e.status === 404 ? null : Promise.reject(e))));
  app.post('/api/company', () => b().createCompany());
  app.post('/api/companies/new', () => b().createCompany());
  app.get('/api/company/gst', (req) => b().companyGst(co(req)));
  app.post('/api/company/gst', () => b().saveCompanyGst());
  app.get('/api/company/features', (req) => b().features(co(req)));
  app.post('/api/company/features', (req) => b().saveFeatures(co(req), user(req), parse(z.object({ features: z.record(z.boolean()).refine((f) => Object.keys(f).length <= 50, 'at most 50 features') }), req.body).features));

  // ── Masters ────────────────────────────────────────────────────────────────────────────────────────────────────
  app.get('/api/states', () => GST_STATES);
  app.get('/api/groups', () => TALLY_GROUPS.map((g) => ({ ...g, core_head_name: g.tally_nature })));
  app.get('/api/ledgers', async (req, reply: FastifyReply) => {
    const l = await b().ledgers(co(req));
    if (l.notServed.length) reply.header('x-not-served', encodeURIComponent(l.notServed.join('; ')));
    return l.list;
  });
  app.post('/api/ledgers', (req) => b().createLedger(co(req), parse(z.object({ name: z.string().trim().min(1, 'type the name').max(LIMITS.name), groupCode: text(LIMITS.code) }).passthrough(), req.body)));
  app.post('/api/customers', (req) => b().createCustomer(parse(z.object({ name: text(LIMITS.name).optional() }).passthrough(), req.body ?? {})));
  app.get('/api/customers/requests', () => []);
  app.get('/api/customers/:id/party-details', (req) => b().partyDetails(pid(req), qDate(req, 'on', today())));
  app.get('/api/customers/:id/pending-bills', (req) => b().pendingBills(co(req), pid(req)));
  app.get('/api/customers/:id/pending-orders', (req) => b().pendingOrders(co(req), pid(req)));
  app.get('/api/customers/:id/ledger', (req) => b().partyLedger(co(req), pid(req)));
  app.get('/api/items', () => b().items());
  app.get('/api/tax-codes', () => b().taxCodes());
  app.post('/api/items', (req) => b().createItem(parse(z.object({ name: text(LIMITS.name).optional() }).passthrough(), req.body ?? {})));
  app.get('/api/units', () => b().units());
  app.post('/api/units', () => b().createUnit());

  // ── Voucher types: Tally's list (Tally layer); numbering is the backend's ──────────────────────────────────────
  app.get('/api/voucher-types', () => VOUCHER_TYPES.map((v) => ({ ...v, active: true })));
  app.get('/api/voucher-types/:id', (req) => { const t = vtype(req); return { ...(VOUCHER_TYPES.find((v) => v.document_type === t) ?? { document_type: t, name: t }), active: true }; });
  app.post('/api/voucher-types/:id/activate', (req) => { vtype(req); return { active: true, saved: false, note: "Tally's activation has no place in the backend; the type is shown as active" }; });
  app.get('/api/voucher-types/:id/numbering', (req) => b().numbering(vtype(req)));
  app.post('/api/voucher-types/:id/numbering', (req) => b().saveNumbering(vtype(req)));

  // ── F8 Sales ───────────────────────────────────────────────────────────────────────────────────────────────────
  app.get('/api/sales-vouchers', (req) => b().salesList(co(req), q(req).stage ? parse(z.enum(['posted', 'optional', 'submitted', 'cancelled', 'draft']), q(req).stage) : undefined));
  app.get('/api/sales-vouchers/next-number', (req) => b().salesNextNumber(co(req), qDate(req, 'date', today())));
  app.get('/api/sales-vouchers/last-rate', () => b().salesLastRate());
  app.post('/api/sales-vouchers/preview', (req) => b().salesPreview(co(req), parse(salesInput, req.body), user(req)));
  app.post('/api/sales-vouchers', (req) => b().salesAccept(co(req), parse(salesInput, req.body), user(req)));
  app.post('/api/sales-vouchers/optional', (req) => b().salesOptional(co(req), parse(salesInput, req.body), user(req)));
  app.get('/api/sales-vouchers/:id', (req) => b().salesGet(co(req), pid(req)));
  app.put('/api/sales-vouchers/:id', (req) => {
    const v = parse(salesBase.extend({ accept: z.boolean().optional() }).refine(oneLine, { message: 'add at least one item or ledger line', path: ['items'] }), req.body);
    return b().salesAlter(co(req), pid(req), v, user(req), !!v.accept);
  });
  app.post('/api/sales-vouchers/:id/approve', (req) => b().salesApprove(co(req), pid(req), user(req)));
  app.post('/api/sales-vouchers/:id/reject', (req) => b().salesReject(co(req), pid(req)));
  app.post('/api/sales-vouchers/:id/cancel', (req) => b().salesCancel(co(req), pid(req), parse(z.object({ reason: z.string().trim().min(1, 'give the reason').max(500) }), req.body).reason, user(req)));

  // ── Tally's other vouchers ─────────────────────────────────────────────────────────────────────────────────────
  app.get('/api/vouchers', () => []);
  app.get('/api/vouchers/:id', () => { throw new AppError('NOT_FOUND', 'No such voucher: other vouchers are not saved yet', 404); });
  app.post('/api/vouchers', (req) => {
    const t = String((req.body as { type?: string })?.type ?? '').slice(0, 40);
    if (t === 'delivery_note') return b().deliveryNote(co(req), parse(z.object({
      type: z.literal('delivery_note'), date: isoDate, voucherNo: text(LIMITS.code).optional(), debtorAccountId: z.string().min(1, 'pick the party').max(LIMITS.code), salesLedgerCode: text(LIMITS.code).optional(), narration: text().optional(),
      items: z.array(z.object({ itemCode: text(LIMITS.code), qty: z.number().positive().max(1e9), rate: z.number().min(0).max(1e12).optional() })).max(LIMITS.lines).optional(), details: details.optional(),
    }), req.body), user(req));
    // F6 Receipt, F7 Journal: the engine's manual journal (EV-004, EV-005)
    if (t === 'receipt' || t === 'journal') return b().journal(co(req), parse(z.object({
      type: z.enum(['receipt', 'journal']), date: isoDate, voucherNo: text(LIMITS.code).optional(), narration: text().optional(), idempotencyKey: z.string().uuid().optional(),
      lines: z.array(z.object({ side: z.enum(['Dr', 'Cr']), ledgerCode: text(LIMITS.code).optional(), debtorAccountId: text(LIMITS.code).optional(), amount: z.number().min(0).max(1e12),
        bills: z.array(z.object({ type: text(40), name: text(LIMITS.code).optional(), amount: z.number().max(1e12) })).max(50).optional() })).min(2, 'a debit and a credit line').max(LIMITS.lines),
      bankAllocations: z.array(z.unknown()).max(50).optional(),
    }), req.body), user(req));
    return b().otherVoucher(t, VOUCHER_TYPES.find((v) => v.document_type === t)?.name ?? 'This voucher', WAITING[t] ?? 'no place in the backend yet');
  });
  // Alt+F6 Credit Note, Alt+F5 Debit Note (EV-008, EV-009, EV-010)
  const kindOf = (k: string) => (k === 'credit-notes' ? 'credit_note' : 'debit_note') as 'credit_note' | 'debit_note';
  app.get('/api/customers/:id/invoices', (req) => b().invoicesOf(co(req), pid(req)));
  app.get('/api/note-reasons', () => ['01-Sales Return', '02-Post Sale Discount', '03-Deficiency in services', '04-Correction in Invoice', '05-Change in POS', '06-Finalization of Provisional assessment', '07-Others']);
  app.get('/api/notes/next-number', (req) => b().noteNextNumber(co(req), (q(req).kind === 'debit_note' ? 'debit_note' : 'credit_note'), qDate(req, 'date', today())));
  for (const k of ['credit-notes', 'debit-notes']) {
    app.post(`/api/${k}/preview`, (req) => b().notePreview(co(req), kindOf(k), parse(noteInput, req.body), user(req)));
    app.post(`/api/${k}`, (req) => b().noteAccept(co(req), kindOf(k), parse(noteInput, req.body), user(req)));
  }

  // ── Reports ────────────────────────────────────────────────────────────────────────────────────────────────────
  app.get('/api/reports/day-book', (req) => b().dayBook(co(req), qDate(req, 'from', '2026-04-01'), qDate(req, 'to', today())));
  app.get('/api/reports/trial-balance', (req) => b().trialBalance(co(req), qDate(req, 'asOf', today())));
  app.get('/api/reports/ledger-balances', (req) => b().ledgerBalances(co(req), qDate(req, 'asOf', today()), q(req).party ? parse(id, q(req).party) : undefined));
  for (const p of ['/api/reports/profit-and-loss', '/api/reports/chart-of-accounts', '/api/reports/ledger-vouchers', '/api/reports/stock-item-vouchers'])
    app.get(p, () => b().laterReport(p));
}
