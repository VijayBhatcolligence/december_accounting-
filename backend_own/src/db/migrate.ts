// npm run db:migrate    apply the migrations not yet applied, in order (creates the database if it is missing)
// npm run db:reset      drop everything and apply all migrations again
// npm run db:status     where the data is and which migrations are applied
// Migrations are plain SQL files in ./migrations, numbered. An applied file is never edited: a change is a new file.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { DATABASE_URL, SAFE_DATABASE_URL } from '../config';
import { closeDb, currentDb, db, urlFor } from './pool';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');
const SCHEMAS = ['sales', 'gst', 'rp', 'core', 'pc', 'fin', 'inv', 'tally']; // dropped on --reset (core, rp, gst, sales: 0014-0021)

async function ensureDatabase(name: string) {
  try {
    const c = new pg.Client({ connectionString: urlFor(name) });
    await c.connect();
    await c.end();
  } catch (e) {
    if ((e as { code?: string }).code !== '3D000') throw e; // 3D000 = database does not exist
    const url = new URL(DATABASE_URL);
    url.pathname = '/postgres';
    const c = new pg.Client({ connectionString: url.toString() });
    await c.connect();
    await c.query(`CREATE DATABASE "${name.replace(/"/g, '')}"`);
    await c.end();
    console.log(`database created: ${name}`);
  }
}

/** Apply the migrations to one company's database (default: the request's company, else the main one). */
export async function migrate(opts: { reset?: boolean; quiet?: boolean; database?: string } = {}) {
  const name = opts.database ?? currentDb();
  await ensureDatabase(name);
  const c = await db(name).connect();
  try {
    if (opts.reset) await c.query(`DROP SCHEMA IF EXISTS ${SCHEMAS.join(', ')} CASCADE; DROP TABLE IF EXISTS public.schema_migration`);
    await c.query(`CREATE TABLE IF NOT EXISTS public.schema_migration (file text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const done = new Set((await c.query('SELECT file FROM public.schema_migration')).rows.map((r) => r.file as string));
    const files = readdirSync(DIR).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
    const applied: string[] = [];
    for (const f of files) {
      if (done.has(f)) continue;
      await c.query('BEGIN');
      try {
        await c.query(readFileSync(join(DIR, f), 'utf8'));
        await c.query('INSERT INTO public.schema_migration (file) VALUES ($1)', [f]);
        await c.query('COMMIT');
        applied.push(f);
      } catch (e) {
        await c.query('ROLLBACK');
        throw new Error(`${f}: ${(e as Error).message}`);
      }
    }
    if (!opts.quiet) console.log(applied.length ? `applied: ${applied.join(', ')}` : 'up to date');
    return applied;
  } finally {
    c.release();
  }
}

async function status() {
  console.log(`database: ${SAFE_DATABASE_URL}`);
  const { rows } = await db().query(`SELECT file, applied_at FROM public.schema_migration ORDER BY file`).catch(() => ({ rows: [] }));
  for (const r of rows) console.log(`  ${r.file}  ${new Date(r.applied_at).toISOString()}`);
  if (!rows.length) console.log('  no migrations applied: npm run db:migrate');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = process.argv[2];
  (arg === '--status' ? status() : migrate({ reset: arg === '--reset' }))
    .catch((e) => {
      console.error(`✖ ${(e as Error).message}`);
      process.exitCode = 1;
    })
    .finally(() => closeDb());
}
