// Many companies, as in TallyPrime (Bijay, 07-Dec-2026): Alt+K > Create makes another company with its own books; F3
// (Alt+K > Change) switches. Each company is its own database (db/pool.ts); the request names it with X-Company.
import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { DATABASE_URL } from '../src/config';
import { migrate } from '../src/db/migrate';
import { closeDb, MAIN_DB } from '../src/db/pool';

let app: FastifyInstance;
const call = async (method: 'GET' | 'POST', url: string, body?: unknown, company?: string) => {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': 'ae', ...(company ? { 'x-company': company } : {}) } });
  return { status: r.statusCode, body: r.json() };
};
const ok = async (method: 'GET' | 'POST', url: string, body?: unknown, company?: string) => {
  const r = await call(method, url, body, company);
  if (r.status >= 300) throw new Error(`${method} ${url} → ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
};
const company = (name: string, state: string) => ({
  name, mailingName: name, addressLines: ['Line 1', 'Bengaluru'], stateGstCode: state, countryCode: 'IN', pin: '560058', telephone: '', mobile: '', fax: '',
  email: '', website: '', baseCurrencySymbol: '₹', baseCurrencyCode: 'INR', financialYearFrom: '2026-04-01', booksFrom: '2026-04-01',
});

beforeAll(async () => {
  if (!/_test$/.test(new URL(DATABASE_URL).pathname)) throw new Error(`refusing to reset ${DATABASE_URL}`);
  // Never DROP DATABASE (qa T20, 11-Dec-2026): the extra company databases of earlier runs (<main>_cN, inside a _test
  // database name only) are emptied by resetting their schemas, so the test finds them empty and reuses them.
  const u = new URL(DATABASE_URL);
  u.pathname = '/postgres';
  const c = new pg.Client({ connectionString: u.toString() });
  await c.connect();
  const extra = (await c.query(`SELECT datname FROM pg_database WHERE datname ~ $1`, [`^${MAIN_DB}_c[0-9]+$`])).rows.map((r) => r.datname as string);
  await c.end();
  for (const name of extra) await migrate({ database: name, reset: true, quiet: true });
  await migrate({ reset: true, quiet: true });
  app = await buildApp();
});
afterAll(async () => {
  await app?.close();
  await closeDb();
});

describe('Many companies, each with its own books', () => {
  let second = '';

  it('the first company goes into the main database; the list shows it', async () => {
    expect(await ok('GET', '/api/companies')).toEqual([]);
    expect(await ok('POST', '/api/companies/new')).toEqual({ database: MAIN_DB }); // empty: used first
    await ok('POST', '/api/company', company('UAT Valves Private Limited', '29'));
    expect((await ok('GET', '/api/companies')).map((x: { name: string }) => x.name)).toEqual(['UAT Valves Private Limited']);
  });

  it('Alt+K > Create again: a new database; the second company is created there, the first is untouched', async () => {
    second = (await ok('POST', '/api/companies/new')).database;
    expect(second).toBe(`${MAIN_DB}_c1`);
    expect(await ok('GET', '/api/company', undefined, second)).toBeNull();
    await ok('POST', '/api/company', company('Aikyat Biscuits Private Limited', '33'), second);
    expect((await ok('GET', '/api/company', undefined, second)).name).toBe('Aikyat Biscuits Private Limited');
    expect((await ok('GET', '/api/company')).name).toBe('UAT Valves Private Limited');
    expect(await ok('GET', '/api/companies')).toMatchObject([
      { database: MAIN_DB, name: 'UAT Valves Private Limited', booksFrom: '2026-04-01' },
      { database: second, name: 'Aikyat Biscuits Private Limited', booksFrom: '2026-04-01' },
    ]);
  });

  it('each company has its own ledgers (F3: switch, and the books change)', async () => {
    await ok('POST', '/api/ledgers', { name: 'Sales – Domestic', groupCode: 'SALES', gstApplicable: true, hsnSacDetails: 'as_per_company_group', gstRateDetails: 'as_per_company_group', typeOfSupply: 'goods' });
    const names = async (co?: string) => (await ok('GET', '/api/ledgers', undefined, co)).map((l: { name: string }) => l.name);
    expect(await names()).toContain('Sales – Domestic');
    expect(await names(second)).not.toContain('Sales – Domestic');
  });

  it('an empty company database is reused, not a new one made; an unknown company is refused', async () => {
    const third = (await ok('POST', '/api/companies/new')).database;
    expect(third).toBe(`${MAIN_DB}_c2`);
    expect((await ok('POST', '/api/companies/new')).database).toBe(third);
    expect((await call('GET', '/api/company', undefined, 'postgres')).body.code).toBe('NO_SUCH_COMPANY');
    expect((await call('GET', '/api/company', undefined, `${MAIN_DB}_c99`)).body.code).toBe('NO_SUCH_COMPANY'); // dropped or never made
  });
});
