// Many companies, as in TallyPrime: Alt+K > Create makes another company; F3 (Alt+K > Change) switches between them.
// Each company is its own database (db/pool.ts), as each Tally company is its own data folder. In the target model each
// company is a book in the engine (decision/event-001, D2); the separate databases are our stand-in until then.
import { db, inCompany, isCompanyDb, MAIN_DB, tx } from '../../db/pool';
import { findCompany } from './company.service';
import { migrate } from '../../db/migrate';

export interface CompanyEntry { database: string; name: string | null; booksFrom: string | null; gstin: string | null }

async function companyDatabases(): Promise<string[]> {
  const { rows } = await db(MAIN_DB).query(`SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY datname`);
  const names = rows.map((r) => r.datname as string).filter(isCompanyDb);
  return names.sort((a, b) => (a === MAIN_DB ? -1 : b === MAIN_DB ? 1 : Number(a.split('_c').pop()) - Number(b.split('_c').pop())));
}

async function companyIn(database: string): Promise<CompanyEntry> {
  const co = await inCompany(database, () => tx(findCompany)).catch(() => null); // a database not migrated yet holds no company
  return { database, name: co?.name ?? null, booksFrom: co?.booksFrom ?? null, gstin: co?.branch?.gstin ?? null };
}

/** Tally's List of Companies: every company database that holds a company. */
export async function listCompanies(): Promise<CompanyEntry[]> {
  const all = await Promise.all((await companyDatabases()).map(companyIn));
  return all.filter((c) => c.name);
}

/** A place for a new company (Alt+K > Create): the first company database still empty, else a new one, migrated. */
export async function newCompanyDatabase(): Promise<{ database: string }> {
  const dbs = await companyDatabases();
  for (const d of dbs) if (!(await companyIn(d)).name) return { database: d };
  const n = Math.max(0, ...dbs.filter((d) => d !== MAIN_DB).map((d) => Number(d.split('_c').pop()))) + 1;
  const database = `${MAIN_DB}_c${n}`;
  await migrate({ database, quiet: true });
  return { database };
}
