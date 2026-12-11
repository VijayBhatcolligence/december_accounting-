// CONNECTION A · the HTTP client for Aryan's engine (branch accounting-anchor @ f98e5ac, 11-Dec, migration acct_0059): its
// accounting core (/accounting-core), billing (/accounting-billing: documents, series), tax (/accounting-tax) and inventory
// (/accounting-inventory). The engine's own Parties and Contacts routes are NOT called from here: party data is Connection B
// (pnc_client.ts; Q-21: on Backend 1.1 only Shivaprasad's APIs).
// Recorded answers: app/server/test/fixtures/be_flow_f98e5ac.json (be_flow replayed on a fresh database) and
// engine_extra_f98e5ac.json (T22 supplement). 10-Dec (PR #86-#90): approve takes no issue_goods (422 unknown_field, be_flow
// 52); goods go out by their own call naming the invoice line (be_flow 55).
// Every call sends x-workspace-id. A refusal is 422 {detail: {code, reason}}; a wrong body is FastAPI's 422 {detail: [...]};
// 503 database_busy means "send the same request again". Every id put in a path is encoded (S-06). Nothing is stored here.
import { ENGINE_URL, ENGINE_WORKSPACE } from '../../config';
import { AppError } from '../../shared/errors';

export const engineOn = () => ENGINE_URL !== '';

export type EngineAnswer<T = unknown> = { status: number; body: T; code: string | null; reason: string | null };

type Query = Record<string, string | number | boolean | undefined | null>;
/** One path segment from a value we were given (an id): encoded, so it can never change the route (S-06). */
export const seg = (v: string) => encodeURIComponent(v);

export async function engineCall<T = unknown>(method: 'GET' | 'POST' | 'PUT', path: string, opts: { query?: Query; body?: unknown; headers?: Record<string, string> } = {}): Promise<EngineAnswer<T>> {
  if (!engineOn()) throw new AppError('ENGINE_NOT_SET', 'The engine is not set up for this app (ENGINE_URL is empty)', 409, undefined, 'engine');
  const qs = Object.entries(opts.query ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
  const url = `${ENGINE_URL}${path}${qs ? `?${qs}` : ''}`;
  let res: Response | null = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      res = await fetch(url, {
        method,
        headers: { 'x-workspace-id': ENGINE_WORKSPACE, ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(opts.headers ?? {}) },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: AbortSignal.timeout(15000),
      });
    } catch (e) {
      throw new AppError('ENGINE_UNREACHABLE', `The engine at ${ENGINE_URL} does not answer (${(e as Error).message})`, 502, undefined, 'engine');
    }
    if (res.status !== 503 || attempt === 2) break; // database_busy: the same request once more, as the engine asks
  }
  const text = await res!.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  const d = (body as { detail?: unknown } | null)?.detail;
  const code = d && typeof d === 'object' && !Array.isArray(d) ? ((d as { code?: string }).code ?? null) : Array.isArray(d) ? 'fields_at_fault' : null;
  const reason = d && typeof d === 'object' && !Array.isArray(d) ? ((d as { reason?: string }).reason ?? null)
    : Array.isArray(d) ? d.map((x: { loc?: unknown[]; msg?: string }) => `${(x.loc ?? []).join('.')}: ${x.msg}`).join('; ') : null;
  return { status: res!.status, body: body as T, code, reason };
}

/** A read that must succeed: anything but 2xx becomes our error, with the engine's own code and reason. */
export async function engineGet<T>(path: string, query?: Query): Promise<T> {
  const a = await engineCall<T>('GET', path, { query });
  if (a.status >= 300) throw new AppError(`ENGINE_${(a.code ?? String(a.status)).toUpperCase()}`, `Engine ${path.split('?')[0]}: ${a.reason ?? a.status}`, a.status === 404 ? 404 : 502, undefined, 'engine');
  return a.body;
}

/** The engine refused a write: its code, with what we were doing. */
export const refusal = (a: EngineAnswer<unknown>, what: string) =>
  new AppError(`ENGINE_${(a.code ?? String(a.status)).toUpperCase()}`, `${what}: ${a.reason ?? `the engine answered ${a.status}`}`, a.status === 404 ? 404 : 409, undefined, 'engine');

// ── the engine's shapes (from its OpenAPI and its recorded answers) ──────────────────────────────────────────────────
export type EngineBook = { book_id: string; own_party_id: string; name: string; currency: string; fiscal_year_start_month: number };
export type EngineAccount = { account_id: string; name: string; nature: string; subledger_type: string; manual_journal_allowed: boolean; control: boolean; postable: boolean; group_name?: string | null };
export type EngineLine = { line_no?: number; account_id: string; account_name?: string; side: 'debit' | 'credit'; amount: string; subledger_party_id?: string | null; counterparty_id?: string | null; note?: string | null; tags?: string[] | null; bill?: { reference: string; own_date: string; due_date?: string | null } | null };
export type EngineEntry = { journal_entry_id: string; book_id: string; entry_date: string; source: string; source_key: string | null; source_doc_no: string | null; event_type: string | null; rule_version: number | null; made_by: string; approved_by: string; narration: string | null; reverses_entry_id: string | null; to_suspense: boolean; lines: EngineLine[]; facts: Record<string, unknown> };

export type BillingLine = { income_account_id?: string | null; item_id?: string | null; quantity?: string | null; rate?: string | null; taxable: string; tax_code_id?: string | null; tax: Record<string, string>; income_kind: 'goods' | 'service'; against_line_id?: string | null; details: Record<string, unknown>; document_line_id?: string; line_no?: number };
export type BillingDocument = {
  document_id: string; book_id: string; kind: string; status: 'draft' | 'approved' | 'cancelled' | string; own_party_id: string; counterparty_id: string | null; ship_to_party_id: string | null;
  document_date: string; due_date: string | null; currency: string; place_of_supply: string | null; own_gstin: string | null; counterparty_gstin: string | null;
  taxable: string; tax: string; total: string; number: string | null; against_document_id: string | null; journal_entry_id: string | null; reversal_entry_id: string | null;
  made_by: string; approved_by: string | null; source_app: string | null; source_key?: string | null; narration?: string | null; reason?: string | null; version: number; details: Record<string, unknown>; lines: BillingLine[];
};
export type BillingDocumentIn = Omit<BillingDocument, 'document_id' | 'status' | 'taxable' | 'tax' | 'total' | 'number' | 'journal_entry_id' | 'reversal_entry_id' | 'approved_by' | 'version' | 'currency' | 'ship_to_party_id' | 'against_document_id'> & { currency?: string; ship_to_party_id?: string | null; against_document_id?: string | null };
export type BillingPreview = { final: boolean; document: BillingDocument; number: string | null; preview: { event_type: string; rule_version: number; lines: EngineLine[]; warnings: { code: string; reason: string }[] } | null; entry: EngineEntry | null; reversal: EngineEntry | null };
export type TaxCode = { tax_code_id: string; code: string; treatment: string; reverse_charge: boolean; valid_from: string; valid_until: string | null; components: { kind: string; jurisdiction_code: string; rate: string }[] };
export type TaxRegistration = { tax_registration_id: string; own_party_id: string; tax_regime_id: string; tax_number: string; subdivision: string; valid_from: string; valid_until: string | null };
export type InventoryItem = { item_id: string; name: string; kind: 'goods' | 'service' | string; unit: string; hsn_sac: string | null; default_tax_code_id: string | null; standard_cost?: string | null; details: Record<string, unknown> };
export type MovementIn = { book_id: string; item_id: string; kind: 'issued' | 'returned'; quantity: string; on: string; made_by: string; approved_by: string; document_no: string; source_key: string; counterparty_id?: string | null; source_document_line_id?: string | null; returns_movement_id?: string | null; details?: Record<string, unknown> };
export type Movement = { stock_movement_id: string; book_id: string; item_id: string; quantity: string; kind: string; stock_method: string; source_key: string; document_no: string; movement_date: string; source_document_line_id: string | null; returns_movement_id: string | null; cost_per_unit: string | null; made_by: string; approved_by: string; journal_entry_id: string | null; details: Record<string, unknown> };

const B = (bookId: string) => `/accounting-core/books/${seg(bookId)}`;

export const engine = {
  books: () => engineGet<EngineBook[]>('/accounting-core/books'),
  accounts: (bookId: string) => engineGet<EngineAccount[]>(`${B(bookId)}/accounts`),
  periods: (bookId: string, year?: number) => engineGet<{ period_id: string; start_date: string; end_date: string; status: string }[]>(`${B(bookId)}/periods`, { year }),
  rule: (eventType: string) => engineGet<{ event_type: string; version: number; facts: { name: string; required: boolean }[]; lines: unknown[] }>(`/accounting-core/rules/${seg(eventType)}`),
  post: (body: { header: Record<string, unknown>; lines: EngineLine[] }, idempotencyKey?: string) =>
    engineCall<EngineEntry>('POST', '/accounting-core/entries', { body, headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined }),
  entry: (id: string) => engineGet<EngineEntry>(`/accounting-core/entries/${seg(id)}`),
  dayBook: (bookId: string, q: { from?: string; to?: string; source_app?: string; limit?: number; cursor?: string }) =>
    engineGet<{ entries: { journal_entry_id: string; entry_date: string; source_doc_type: string | null; source_doc_no: string | null; event_type: string | null; narration: string | null; total: string; reversed: boolean; reverses_entry_id: string | null; source_app: string | null }[]; next_cursor: string | null }>(`${B(bookId)}/entries`, q),
  trialBalance: (bookId: string, asOf: string) => engineGet<{ rows: { account_id: string; name: string; nature: string; debit: string | null; credit: string | null }[]; total_debit: string; total_credit: string }>(`${B(bookId)}/trial-balance`, { as_of: asOf }),
  partyLedger: (bookId: string, q: { account_id: string; party_id: string; from?: string; to?: string }) => engineGet<{ opening: string; opening_side: string | null; lines: { journal_entry_id: string; entry_date: string; source_doc_no: string | null; side: string; amount: string; balance: string; balance_side: string }[]; closing: string; closing_side: string | null }>(`${B(bookId)}/party-ledger`, q),
  openItems: (bookId: string, partyId: string) => engineGet<{ items: { reference: string; own_date: string; due_date: string | null; side: string; amount: string; open: string }[]; totals: unknown[] }>(`${B(bookId)}/open-items`, { party_id: partyId }),
  counterpartyTotals: (bookId: string, accountId: string, asOf: string) => engineGet<{ totals: { counterparty_id: string; amount: string; side: string }[] }>(`${B(bookId)}/counterparty-totals`, { account_id: accountId, as_of: asOf }),
  addAccount: (body: { name: string; nature: string; subledger_type?: string; manual_journal_allowed?: boolean }) => engineCall<EngineAccount>('POST', '/accounting-core/accounts', { body }),
  // Billing: a draft, then approve = the number + the entry, all or nothing. Goods never move on approve (10-Dec).
  saveDocument: (body: BillingDocumentIn) => engineCall<BillingDocument>('POST', '/accounting-billing/documents', { body }),
  replaceDraft: (id: string, body: BillingDocumentIn & { version: number }) => engineCall<BillingDocument>('PUT', `/accounting-billing/documents/${seg(id)}`, { body }),
  documents: (q: { book_id: string; kind?: string; status?: string; source_app?: string; source_key?: string; limit?: number; cursor?: string }) => engineGet<{ documents: BillingDocument[]; next_cursor: string | null }>('/accounting-billing/documents', q),
  document: (id: string) => engineGet<BillingDocument>(`/accounting-billing/documents/${seg(id)}`),
  previewDocument: (id: string) => engineCall<BillingPreview>('GET', `/accounting-billing/documents/${seg(id)}/preview`),
  approveDocument: (id: string, body: { approved_by: string }) => engineCall<BillingDocument>('POST', `/accounting-billing/documents/${seg(id)}/approve`, { body }),
  cancelDocument: (id: string, body: { reason: string; made_by: string; approved_by: string }) => engineCall<BillingDocument>('POST', `/accounting-billing/documents/${seg(id)}/cancel`, { body }),
  peekNumber: (kind: string, bookId: string, on: string) => engineGet<{ number: string }>(`/accounting-billing/series/${seg(kind)}/peek`, { book_id: bookId, on }),
  // 9-Dec: what apps sent that the engine does not know (refused as unknown_field), per app, route and field
  fieldReport: () => engineGet<{ rows: { source_app: string; route: string; field: string; count: number; first_seen: string; last_seen: string }[]; next_cursor: string | null }>('/accounting-core/field-report'),
  // Tax and inventory
  taxCodes: () => engineGet<TaxCode[]>('/accounting-tax/codes'),
  taxRegistrations: () => engineGet<TaxRegistration[]>('/accounting-tax/registrations'),
  items: () => engineGet<InventoryItem[]>('/accounting-inventory/items'),
  // Goods out or back, quantity only: POST /accounting-inventory/movements (be_flow 55, 76-81, 117). The same source_key
  // with the same body gives the same movement back (200); with another body 422 source_key_reused (extra 5, 6).
  addMovement: (body: MovementIn) => engineCall<Movement>('POST', '/accounting-inventory/movements', { body }),
  movements: (q: { book_id: string; document_no?: string; kind?: string; item_id?: string }) => engineGet<Movement[]>('/accounting-inventory/movements', q),
  setStockSetting: (bookId: string, body: { stock_method: 'perpetual' | 'periodic'; changed_by: string }) => engineCall<{ book_id: string; stock_method: string; changed_by: string; changed_at: string }>('PUT', `/accounting-inventory/settings/${seg(bookId)}`, { body }),
  stockSetting: (bookId: string) => engineGet<{ book_id: string; stock_method: 'perpetual' | 'periodic' | null; changed_by: string | null; changed_at: string | null }>(`/accounting-inventory/settings/${seg(bookId)}`),
};
