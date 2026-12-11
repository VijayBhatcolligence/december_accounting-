// Shared set-up for the /v1 tests: a fresh _test database, the app, calls with x-company-id / x-user, and the Event 001
// masters (UAT Valves Private Limited, Ganesh Engineering, Hydraulic Valve), as in the Tally runs of 1-Dec / 3-Dec-2026.
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app';
import { DATABASE_URL } from '../../src/config';
import { migrate } from '../../src/db/migrate';
import { closeDb } from '../../src/db/pool';

export interface Api {
  app: FastifyInstance;
  company: string;
  call: (method: 'GET' | 'POST' | 'PUT', url: string, body?: unknown, o?: { user?: string; company?: string | null }) => Promise<{ status: number; body: any }>;
  ok: (method: 'GET' | 'POST' | 'PUT', url: string, body?: unknown, o?: { user?: string; company?: string | null }) => Promise<any>;
}

export async function start(opts: { demo?: boolean } = {}): Promise<Api> {
  if (!/_test$/.test(new URL(DATABASE_URL).pathname)) throw new Error(`refusing to reset ${DATABASE_URL}`);
  await migrate({ reset: true, quiet: true });
  const app = await buildApp({ demo: opts.demo });
  const api: Api = {
    app, company: '',
    call: async (method, url, body, o = {}) => {
      const company = o.company === undefined ? api.company : o.company;
      const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': o.user ?? 'ae', ...(company ? { 'x-company-id': company } : {}) } });
      return { status: r.statusCode, body: r.body ? r.json() : null };
    },
    ok: async (method, url, body, o) => {
      const r = await api.call(method, url, body, o);
      if (r.status >= 300) throw new Error(`${method} ${url} → ${r.status} ${JSON.stringify(r.body)}`);
      return r.body;
    },
  };
  return api;
}

export async function stop(api?: Api) {
  await api?.app.close();
  await closeDb();
}

export interface Uat {
  companyId: string; ganesh: string; ganeshLoc: string; valve: string; nos: string;
  acc: { receivable: string; sales: string; cgst: string; sgst: string; igst: string; inventory: string; cogs: string; cash: string; capital: string; advance: string };
}

/** The Event 001 masters through the neutral API. Every figure is from the Tally runs (plan §1). */
export async function uatValves(api: Api, name = 'UAT Valves Private Limited'): Promise<Uat> {
  const co = await api.ok('POST', '/v1/core/companies', {
    name, booksFrom: '2026-04-01', fiscalYearFrom: '2026-04-01', fiscalYearTo: '2027-03-31', gstin: '29AAECU0000U1Z1',
    address: { lines: ['Plot 18, Peenya Industrial Area', 'Bengaluru'], stateCode: '29', postalCode: '560058' },
  }, { company: null });
  api.company = co.companyId;
  const acc = async (code: string, n: string, nature: string, controlKind?: string) => (await api.ok('POST', '/v1/core/accounts', { code, name: n, nature, controlKind })).accountId as string;
  const a = {
    receivable: await acc('107010', 'Trade receivables', 'asset', 'receivable'),
    sales: await acc('401010', 'Sales – Domestic', 'income'),
    cgst: await acc('203010', 'Output CGST', 'liability'),
    sgst: await acc('203020', 'Output SGST', 'liability'),
    igst: await acc('203030', 'Output IGST', 'liability'),
    inventory: await acc('105010', 'Inventory', 'asset'),
    cogs: await acc('501010', 'Cost of goods sold', 'expense'),
    cash: await acc('108010', 'Cash', 'asset'),
    capital: await acc('301010', 'Capital', 'equity'),
    advance: await acc('205010', 'Advances from customers', 'liability', 'customer_advance'),
  };
  await api.ok('PUT', '/v1/sales/posting-setup', { cgstAccountId: a.cgst, sgstAccountId: a.sgst, igstAccountId: a.igst });
  await api.ok('POST', '/v1/sales/number-series', { docKind: 'invoice', prefix: 'SI/26-27/', nextNumber: 420, width: 4 });
  const g = await api.ok('POST', '/v1/pc/parties', {
    legalName: 'Ganesh Engineering', gstin: '29AAPFG7315M1ZQ', pan: 'AAPFG7315M',
    address: { lines: ['12, 3rd Main, Rajajinagar Industrial Estate', 'Bengaluru'], stateCode: '29', postalCode: '560044' },
  });
  await api.ok('POST', '/v1/core/party-ledgers', { partyId: g.partyId, receivableAccountId: a.receivable, billWise: true });
  await api.ok('PUT', `/v1/sales/customer-agreements/${g.partyId}`, { creditDays: 30 });
  await api.ok('PUT', `/v1/tally/account-names/${a.sales}`, { name: 'Sales – Domestic', group: 'Sales Accounts' });
  await api.ok('PUT', '/v1/tally/party-ledger-names', { partyId: g.partyId, accountId: a.receivable, name: 'Ganesh Engineering', group: 'Sundry Debtors' });
  const nos = (await api.ok('POST', '/v1/inventory/units', { symbol: 'NOS', name: 'Numbers', uqc: 'NOS', decimals: 0 })).unitId;
  const valve = (await api.ok('POST', '/v1/inventory/items', { name: 'Hydraulic Valve', unitId: nos, hsnSac: '8481', gstRate: 18 })).itemId;
  return { companyId: co.companyId, ganesh: g.partyId, ganeshLoc: g.locationId, valve, nos, acc: a };
}

/** The Event 001 invoice body: 100 Hydraulic Valve at 5,000, 2-Dec-2026, Sales – Domestic. */
export const invoice001 = (u: Uat, over: Record<string, unknown> = {}) => ({
  invoiceDate: '2026-12-02', partyId: u.ganesh, post: true,
  lines: [{ itemId: u.valve, qty: 100, rate: '5000.00', salesAccountId: u.acc.sales }], ...over,
});

export const tbOf = async (api: Api) => {
  const tb = await api.ok('GET', '/v1/core/trial-balance');
  return { totals: [tb.totalDebit, tb.totalCredit], by: Object.fromEntries(tb.accounts.map((a: any) => [a.name, a.debit !== '0.00' ? `Dr ${a.debit}` : `Cr ${a.credit}`])) };
};
