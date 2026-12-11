// Every call goes to our thin server, which passes it to the engine or P&C. Nothing is kept by us.
export type UserCode = 'ae' | 'am';

let user: UserCode = (() => {
  try {
    return (localStorage.getItem('tm-user') as UserCode) || 'ae';
  } catch {
    return 'ae';
  }
})();
export const currentUser = () => user;
export function setUser(u: UserCode) {
  user = u;
  try {
    localStorage.setItem('tm-user', u);
  } catch {
    /* a viewer without storage keeps the choice for this visit only */
  }
}

// The company open on this screen (Tally's current company): its P&C party id. Empty = the first own company in P&C.
let companyDb: string = (() => {
  try {
    return localStorage.getItem('tm-company') ?? '';
  } catch {
    return '';
  }
})();
export const currentCompanyDb = () => companyDb;
export function setCompanyDb(d: string) {
  companyDb = d;
  try {
    localStorage.setItem('tm-company', d);
  } catch {
    /* kept for this visit only */
  }
}
export interface CompanyEntry { database: string; name: string; booksFrom: string | null; gstin: string | null } // database = the P&C party id

export class ApiError extends Error {
  constructor(public code: string, message: string, public field?: string) {
    super(message);
  }
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json', 'x-user': user, ...(companyDb ? { 'x-company': companyDb } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  // the remembered company is gone (for example after a reset): fall back to the first company and try again
  if (r.status === 400 && data.code === 'NO_SUCH_COMPANY' && companyDb) {
    setCompanyDb('');
    return call<T>(method, url, body);
  }
  // The backend was switched and the remembered company belongs to the other one (contract backend_switch.md §7, SW-F4,
  // proposed): forget it and let the shell open the company list. Not answered by the server yet (task #22).
  if (r.status === 409 && data.code === 'BACKEND_CHANGED') {
    setCompanyDb('');
    window.dispatchEvent(new CustomEvent('tm-backend-changed'));
  }
  if (!r.ok) throw new ApiError(data.code ?? 'ERROR', data.message ?? r.statusText, data.field);
  return data as T;
}
export const get = <T>(url: string) => call<T>('GET', url);
export const post = <T>(url: string, body: unknown = {}) => call<T>('POST', url, body);
export const put = <T>(url: string, body: unknown = {}) => call<T>('PUT', url, body);

export const inr = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function showDate(iso: string | null | undefined) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${Number(d)}-${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m) - 1]}-${y}`;
}

export interface Company {
  id: string;
  bookId: string;
  name: string;
  mailingName: string;
  stateGstCode: string;
  booksFrom: string;
  gstEnabled: boolean;
  featuresSet: boolean;
  branch: { gstin: string; code: string } | null;
}
export interface Ledger {
  code: string;
  name: string;
  group_code: string;
  group_name: string;
  source: 'ledger' | 'customer';
  debtor_account_id: string | null;
  account_type: string | null;
  credit_days?: number | null;
  income_kind?: 'goods' | 'service' | null; // the engine's rule: goods ledgers take item lines, service ledgers take amounts only
}
export interface Group {
  group_code: string;
  display_name: string;
  parent_group_code: string | null;
  core_head_name: string;
  party_kind: string | null;
}
export interface Item {
  item_code: string;
  display_name: string;
  unit_code: string;
  hsn_sac: string | null;
  gst_rate: number | null;
}

// ---------------------------------------------------------------- The backend in use (brief v3 §1, Q-11)
/** GET /api/mode. Today's server answers { approvals, backend: 'none: engine and P&C only' }. The switch contract
 *  (team/contracts/backend_switch.md §7) adds backend 'external' | 'own', a label, its parts and double (test double on).
 *  Every field past approvals is optional here until team/contracts/screen_api.md (task #22) fixes the shape. */
export interface Mode {
  approvals: boolean;
  backend?: string; // 'external' (Backend 1.1) | 'own' (Backend 1.2); any other text is shown as it came
  label?: string;
  double?: boolean;
  parts?: { side: string; url?: string; workspace?: string; database?: string; commit?: string }[];
  switchable?: boolean; // the server lets the screen switch (Q-11); absent = not yet
}
export const backendShort = (m: Mode | null | undefined) =>
  !m?.backend ? 'Backend: not told' : m.backend === 'external' ? 'Backend 1.1 · external' : m.backend === 'own' ? 'Backend 1.2 · own' : `Backend: ${m.backend}`;

/** Q-11: one switch for the whole app; switching takes the app back to the Home page (Gateway), which then reads and writes
 *  the switched backend. Nothing is copied between the two.
 *  TODO(task #22, team/contracts/screen_api.md): the route is not in the contract yet. Until it is, this refuses honestly and
 *  the top-bar control says so; the screen side (back to Home, forget the company, reload) is built and waits only for it. */
export async function switchBackend(to: 'external' | 'own'): Promise<Mode> {
  void to;
  throw new ApiError('NOT_BUILT', 'The backend switch route is not in the screen API yet (team/contracts/screen_api.md, task #22).');
}

/** The marks a backend answer may carry for fields with no typed home (contract backend_switch.md §6, L-04):
 *  parked = kept in the engine's free details; notSaved = no home on this backend; missing = a read the backend lacks.
 *  The screen shows only what the answer says; it keeps no list of its own. */
export interface FieldMarks { parked?: string[]; notSaved?: string[]; missing?: string[] }
