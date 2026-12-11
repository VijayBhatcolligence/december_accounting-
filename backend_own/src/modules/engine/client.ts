// ENGINE · the HTTP client for Aryan's engine (branch accounting-anchor @ ac2c240, 8-Dec, PR #75/#76): its accounting core
// (/accounting-core, 20 routes), billing (/accounting-billing: documents, series), tax (/accounting-tax), inventory
// (/accounting-inventory) and the Parties and Contacts routes it carries (/parties-and-contacts, 3 read routes).
// 8-Dec: POST /accounting-core/events is gone, and app_extras is refused (422 app_extras_not_supported): an invoice is a
// billing document now; its fields live in the document's and lines' details.
// Every call sends x-workspace-id. A refusal is 422 {detail: {code, reason}}; a wrong body is FastAPI's 422 {detail: [...]};
// 503 database_busy means "send the same request again". Nothing here stores anything: the engine is the record.
import { ENGINE_URL, ENGINE_WORKSPACE } from '../../config';
import { AppError } from '../../shared/errors';

export const engineOn = () => ENGINE_URL !== '';

export type EngineAnswer<T = unknown> = { status: number; body: T; code: string | null; reason: string | null };

type Query = Record<string, string | number | boolean | undefined | null>;

export async function engineCall<T = unknown>(method: 'GET' | 'POST' | 'PUT', path: string, opts: { query?: Query; body?: unknown; headers?: Record<string, string> } = {}): Promise<EngineAnswer<T>> {
  if (!engineOn()) throw new AppError('ENGINE_NOT_SET', 'The engine is not set up for this app (ENGINE_URL is empty)', 409);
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
      throw new AppError('ENGINE_UNREACHABLE', `The engine at ${ENGINE_URL} does not answer (${(e as Error).message})`, 502);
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
  if (a.status >= 300) throw new AppError(`ENGINE_${(a.code ?? String(a.status)).toUpperCase()}`, `Engine ${path}: ${a.reason ?? a.status}`, a.status === 404 ? 404 : 502);
  return a.body;
}

// ── the engine's shapes (from its OpenAPI and its real answers) ──────────────────────────────────────────────────
export type EngineBook = { book_id: string; own_party_id: string; name: string; currency: string; fiscal_year_start_month: number };
export type EngineAccount = { account_id: string; name: string; nature: string; subledger_type: string; manual_journal_allowed: boolean; control: boolean; postable: boolean };
export type EngineLine = { line_no?: number; account_id: string; account_name?: string; side: 'debit' | 'credit'; amount: string; subledger_party_id?: string | null; counterparty_id?: string | null; note?: string | null; tags?: string[] | null; bill?: { reference: string; own_date: string; due_date?: string | null } | null };
export type EngineEntry = { journal_entry_id: string; book_id: string; entry_date: string; source: string; source_key: string | null; source_doc_no: string | null; event_type: string | null; rule_version: number | null; made_by: string; approved_by: string; narration: string | null; reverses_entry_id: string | null; to_suspense: boolean; lines: EngineLine[]; facts: Record<string, unknown> };
export type PcIdentifier = { scheme_code: string; value: string | null; jurisdiction_scope_code: string; gst_state_code: string | null; standing_code: string | null; since: string | null; until: string | null };
export type PcAddress = { business_location_id: string; display_name: string; address_lines: string[]; locality: string | null; state_code: string | null; gst_state_code: string | null; postal_code: string | null; country_code: string | null };
export type PcParty = { party_id: string; party_kind: string; legal_name: string | null; legal_form_code: string | null; identifiers: PcIdentifier[]; addresses: PcAddress[]; relationships: unknown[] };
export type PcOwnCompany = PcParty & { operated_party_id: string; branches: PcParty[] };
export type PcMatch = { party_id: string; legal_name: string | null; gstins: { value: string; state_code: string; gst_state_code: string | null }[] };

export type BillingLine = { item_id?: string | null; quantity?: string | null; rate?: string | null; taxable: string; tax_code_id?: string | null; tax: Record<string, string>; income_kind: 'goods' | 'service'; against_line_id?: string | null; details: Record<string, unknown>; document_line_id?: string; line_no?: number };
export type BillingDocument = {
  document_id: string; book_id: string; kind: string; status: 'draft' | 'approved' | 'cancelled' | string; own_party_id: string; counterparty_id: string | null; ship_to_party_id: string | null;
  document_date: string; due_date: string | null; currency: string; place_of_supply: string | null; own_gstin: string | null; counterparty_gstin: string | null;
  taxable: string; tax: string; total: string; number: string | null; against_document_id: string | null; journal_entry_id: string | null; reversal_entry_id: string | null;
  made_by: string; approved_by: string | null; source_app: string | null; version: number; details: Record<string, unknown>; lines: BillingLine[];
};
export type BillingDocumentIn = Omit<BillingDocument, 'document_id' | 'status' | 'taxable' | 'tax' | 'total' | 'number' | 'journal_entry_id' | 'reversal_entry_id' | 'approved_by' | 'version' | 'currency' | 'ship_to_party_id' | 'against_document_id'> & { currency?: string; ship_to_party_id?: string | null; against_document_id?: string | null };
export type BillingPreview = { final: boolean; document: BillingDocument; number: string | null; preview: { event_type: string; rule_version: number; lines: EngineLine[]; warnings: { code: string; reason: string }[] } | null; entry: EngineEntry | null; reversal: EngineEntry | null };
export type TaxCode = { tax_code_id: string; code: string; treatment: string; reverse_charge: boolean; valid_from: string; valid_until: string | null; components: { kind: string; jurisdiction_code: string; rate: string }[] };
export type TaxRegistration = { tax_registration_id: string; own_party_id: string; tax_regime_id: string; tax_number: string; subdivision: string; valid_from: string; valid_until: string | null };
export type InventoryItem = { item_id: string; name: string; kind: 'goods' | 'service' | string; unit: string; hsn_sac: string | null; default_tax_code_id: string | null; sample_cost: string | null; details: Record<string, unknown> };

export const engine = {
  books: () => engineGet<EngineBook[]>('/accounting-core/books'),
  accounts: (bookId: string) => engineGet<EngineAccount[]>(`/accounting-core/books/${bookId}/accounts`),
  periods: (bookId: string, year?: number) => engineGet<{ period_id: string; start_date: string; end_date: string; status: string }[]>(`/accounting-core/books/${bookId}/periods`, { year }),
  rule: (eventType: string) => engineGet<{ event_type: string; version: number; facts: { name: string; required: boolean }[]; lines: unknown[] }>(`/accounting-core/rules/${eventType}`),
  previewLines: (eventType: string, body: { book_id: string; facts: Record<string, unknown>; accounts?: Record<string, string>; entry_date?: string }) =>
    engineCall<{ event_type: string; rule_version: number; lines: EngineLine[]; warnings: string[] }>('POST', `/accounting-core/rules/${eventType}/lines`, { body }),
  post: (body: { header: Record<string, unknown>; lines: EngineLine[] }) => engineCall<EngineEntry>('POST', '/accounting-core/entries', { body }),
  bySourceKey: (sourceKey: string) => engineCall<EngineEntry>('GET', '/accounting-core/entries', { query: { source_key: sourceKey } }),
  entry: (id: string) => engineGet<EngineEntry>(`/accounting-core/entries/${id}`),
  reverse: (id: string, body: { reason: string; made_by: string; approved_by: string; on?: string }) => engineCall<EngineEntry>('POST', `/accounting-core/entries/${id}/reverse`, { body }),
  dayBook: (bookId: string, q: { from?: string; to?: string; source_app?: string; limit?: number; cursor?: string }) =>
    engineGet<{ entries: { journal_entry_id: string; entry_date: string; source_doc_type: string | null; source_doc_no: string | null; event_type: string | null; narration: string | null; total: string; reversed: boolean; reverses_entry_id: string | null; source_app: string | null }[]; next_cursor: string | null }>(`/accounting-core/books/${bookId}/entries`, q),
  trialBalance: (bookId: string, asOf: string) => engineGet<{ rows: { account_id: string; name: string; nature: string; debit: string | null; credit: string | null }[]; total_debit: string; total_credit: string }>(`/accounting-core/books/${bookId}/trial-balance`, { as_of: asOf }),
  partyLedger: (bookId: string, q: { account_id: string; party_id: string; from?: string; to?: string }) => engineGet<{ opening: string; opening_side: string | null; lines: { journal_entry_id: string; entry_date: string; source_doc_no: string | null; side: string; amount: string; balance: string; balance_side: string }[]; closing: string; closing_side: string | null }>(`/accounting-core/books/${bookId}/party-ledger`, q),
  openItems: (bookId: string, partyId: string) => engineGet<{ items: { reference: string; own_date: string; due_date: string | null; side: string; amount: string; open: string }[]; totals: unknown[] }>(`/accounting-core/books/${bookId}/open-items`, { party_id: partyId }),
  counterpartyTotals: (bookId: string, accountId: string, asOf: string) => engineGet<{ totals: { counterparty_id: string; amount: string; side: string }[] }>(`/accounting-core/books/${bookId}/counterparty-totals`, { account_id: accountId, as_of: asOf }),
  createBook: (body: { own_party_id: string; name: string; currency?: string }) => engineCall<EngineBook>('POST', '/accounting-core/books', { body }),
  addFiscalYear: (bookId: string, firstYear: number) => engineCall<{ fiscal_year_id: string; start_date: string; end_date: string }>('POST', `/accounting-core/books/${bookId}/fiscal-years`, { body: { first_year: firstYear } }),
  addAccount: (body: { name: string; nature: string; subledger_type?: string; manual_journal_allowed?: boolean }) => engineCall<EngineAccount>('POST', '/accounting-core/accounts', { body }),
  // Billing (8-Dec): a draft, then approve = the number + the entry (+ goods out with issue_goods), all or nothing
  saveDocument: (body: BillingDocumentIn) => engineCall<BillingDocument>('POST', '/accounting-billing/documents', { body }),
  replaceDraft: (id: string, body: BillingDocumentIn & { version: number }) => engineCall<BillingDocument>('PUT', `/accounting-billing/documents/${id}`, { body }),
  documents: (q: { book_id: string; kind?: string; status?: string; limit?: number; cursor?: string }) => engineGet<{ documents: BillingDocument[]; next_cursor: string | null }>('/accounting-billing/documents', q),
  document: (id: string) => engineGet<BillingDocument>(`/accounting-billing/documents/${id}`),
  previewDocument: (id: string) => engineCall<BillingPreview>('GET', `/accounting-billing/documents/${id}/preview`),
  approveDocument: (id: string, body: { approved_by: string; issue_goods?: boolean | 'perpetual' | 'periodic' | null }) => engineCall<BillingDocument>('POST', `/accounting-billing/documents/${id}/approve`, { body }),
  cancelDocument: (id: string, body: { reason: string; made_by: string; approved_by: string }) => engineCall<BillingDocument>('POST', `/accounting-billing/documents/${id}/cancel`, { body }),
  peekNumber: (kind: string, bookId: string, on: string) => engineGet<{ number: string }>(`/accounting-billing/series/${kind}/peek`, { book_id: bookId, on }),
  // Tax and inventory (read; the stock method is also set)
  taxCodes: () => engineGet<TaxCode[]>('/accounting-tax/codes'),
  taxRegistrations: () => engineGet<TaxRegistration[]>('/accounting-tax/registrations'),
  items: () => engineGet<InventoryItem[]>('/accounting-inventory/items'),
  stockSetting: (bookId: string) => engineGet<{ book_id: string; stock_method: 'perpetual' | 'periodic' | null; changed_by: string | null; changed_at: string | null }>(`/accounting-inventory/settings/${bookId}`),
  // Parties and Contacts (read only: no create, no change yet)
  ownCompanies: (on?: string) => engineGet<PcOwnCompany[]>('/parties-and-contacts/own-companies', { on }),
  parties: (q: { relationship?: string; with_party_id?: string; search?: string; on?: string }) => engineGet<PcMatch[]>('/parties-and-contacts/parties', q),
  party: (id: string, on?: string) => engineGet<PcParty>(`/parties-and-contacts/parties/${id}`, { on }),
};
