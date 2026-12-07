// The database connection and the one way to write: tx(), a single transaction per command.
import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import { DATABASE_URL } from '../config';

pg.types.setTypeParser(1082, (v: string) => v); // DATE stays '2026-11-02' (a JS Date would shift it by the time zone)
pg.types.setTypeParser(1700, (v: string) => Number(v)); // NUMERIC → number (money is numeric(18,2): exact in a double)

// Many companies, as in Tally: each company is its own database, as each Tally company is its own data folder
// (one company per database: GAP-004). The main database is the first company; the others are <main>_c1, <main>_c2 …
// A request names its company with the header X-Company (the database name); without it, the main database is used.
export const MAIN_DB = decodeURIComponent(new URL(DATABASE_URL).pathname.slice(1));
export const isCompanyDb = (name: string) => name === MAIN_DB || new RegExp(`^${MAIN_DB}_c\\d+$`).test(name);
export const urlFor = (name: string) => {
  const u = new URL(DATABASE_URL);
  u.pathname = `/${name}`;
  return u.toString();
};
const current = new AsyncLocalStorage<string>();
/** Run fn with every db() / tx() call inside it going to that company's database. */
export const inCompany = <T>(name: string, fn: () => T) => current.run(name, fn);
export const currentDb = () => current.getStore() ?? MAIN_DB;

const pools = new Map<string, pg.Pool>();
export const db = (name = currentDb()) => {
  let p = pools.get(name);
  if (!p) pools.set(name, (p = new pg.Pool({ connectionString: urlFor(name), max: name === MAIN_DB ? 8 : 4 })));
  return p;
};
export async function closeDb() {
  await Promise.all([...pools.values()].map((p) => p.end()));
  pools.clear();
}

export type Tx = pg.PoolClient;

/** Every write of a command, or none. Deferred checks (foreign keys, the journal rules) run at COMMIT. */
export async function tx<T>(fn: (c: Tx) => Promise<T>): Promise<T> {
  const c = await db().connect();
  try {
    await c.query('BEGIN');
    await c.query('SET CONSTRAINTS ALL DEFERRED');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}

type Row = Record<string, unknown>;
const ident = (n: string) => n.split('.').map((p) => `"${p}"`).join('.');

/** INSERT one row; returns it. */
export async function insert<T extends Row = Row>(c: Tx, table: string, row: Row): Promise<T> {
  const cols = Object.keys(row);
  const { rows } = await c.query(
    `INSERT INTO ${ident(table)} (${cols.map((k) => `"${k}"`).join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    cols.map((k) => row[k]),
  );
  return rows[0] as T;
}

/** The next number of a document series (row-locked: two users never get the same number). */
export async function nextNumber(c: Tx, workspace: string, operatedPartyId: string, documentType: string): Promise<number> {
  const { rows } = await c.query(
    `INSERT INTO fin.document_sequence (workspace_id, operated_party_id, document_type, last_number) VALUES ($1, $2, $3, 1)
     ON CONFLICT (workspace_id, operated_party_id, document_type) DO UPDATE SET last_number = fin.document_sequence.last_number + 1
     RETURNING last_number`,
    [workspace, operatedPartyId, documentType],
  );
  return rows[0].last_number as number;
}
