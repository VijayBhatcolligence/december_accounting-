// Every call goes to the server. The screen never works out an entry, a tax or a balance itself.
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

// The company open on this screen (Tally's current company): the database the server keeps it in. Empty = the first one.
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
export interface CompanyEntry { database: string; name: string; booksFrom: string; gstin: string | null }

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
