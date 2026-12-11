// npm run db:clean-demo   remove the demo runs: drop the extra demo and company databases and reset the main one to empty (all migrations, no data).
// Used on 1-Dec-2026 to clear the A1 rehearsal runs before the recorded run.
import pg from 'pg';
import { DATABASE_URL } from '../config';
import { closeDb } from './pool';
import { migrate } from './migrate';

const DEMO_DATABASES = ['tally_maker_a1', 'tally_maker_a2'];

async function main() {
  const url = new URL(DATABASE_URL);
  url.pathname = '/postgres';
  const c = new pg.Client({ connectionString: url.toString() });
  await c.connect();
  // and every extra company (Alt+K > Create: <main>_c1, _c2 …), so the reset leaves no company at all
  const main = decodeURIComponent(new URL(DATABASE_URL).pathname.slice(1));
  const extra = (await c.query(`SELECT datname FROM pg_database WHERE datname ~ $1`, [`^${main}_c[0-9]+$`])).rows.map((r) => r.datname as string);
  for (const name of [...DEMO_DATABASES, ...extra]) {
    await c.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`, [name]);
    await c.query(`DROP DATABASE IF EXISTS "${name}"`);
    console.log(`dropped: ${name}`);
  }
  await c.end();
  await migrate({ reset: true });
  console.log(`reset to empty: ${decodeURIComponent(new URL(DATABASE_URL).pathname.slice(1))}`);
}
main().catch((e) => { console.error(`✖ ${(e as Error).message}`); process.exitCode = 1; }).finally(() => closeDb());
