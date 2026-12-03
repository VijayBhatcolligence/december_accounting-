// npm run db:local init | start | stop   A PostgreSQL cluster on THIS computer, only for the Tally maker.
//   Data: %LOCALAPPDATA%\aikyat-tally\pgdata (outside OneDrive), port 55441, user aikyat, local connections only.
//   PostgreSQL must be installed (the AE app found C:\Program Files\PostgreSQL\18). Another bin folder: set PG_BIN.
// After init: npm run db:migrate. With Docker or Supabase instead, skip this and set DATABASE_URL in app/.env.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(process.env.LOCALAPPDATA ?? join(homedir(), '.local', 'share'), 'aikyat-tally');
const DATA = join(ROOT, 'pgdata');
const LOG = join(ROOT, 'postgres.log');
const PORT = '55441';

function bin(tool: string) {
  const dirs = [process.env.PG_BIN, ...['18', '17', '16'].map((v) => `C:\\Program Files\\PostgreSQL\\${v}\\bin`)].filter(Boolean) as string[];
  for (const d of dirs) {
    const f = join(d, process.platform === 'win32' ? `${tool}.exe` : tool);
    if (existsSync(f)) return f;
  }
  return tool;
}
const run = (tool: string, args: string[]) => {
  const r = spawnSync(bin(tool), args, { encoding: 'utf8' });
  if (r.error) throw r.error;
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};

function start() {
  if (!existsSync(DATA)) throw new Error('no local cluster yet: npm run db:local init');
  if (run('pg_ctl', ['-D', DATA, 'status']).ok) return console.log(`already running (port ${PORT})`);
  const r = spawnSync(bin('pg_ctl'), ['-D', DATA, '-l', LOG, '-o', `-p ${PORT} -c listen_addresses=localhost`, '-w', 'start'], { stdio: 'ignore', windowsHide: true });
  if (r.status !== 0) throw new Error(`PostgreSQL did not start: see ${LOG}`);
  console.log(`PostgreSQL started (port ${PORT}, data ${DATA})`);
}

try {
  const cmd = process.argv[2];
  if (cmd === 'init') {
    if (!existsSync(DATA)) {
      mkdirSync(ROOT, { recursive: true });
      const r = run('initdb', ['-D', DATA, '-U', 'aikyat', '--auth=trust', '-E', 'UTF8', '--locale=C']);
      if (!r.ok) throw new Error(r.out);
      console.log(`cluster created: ${DATA}`);
    }
    start();
    console.log('next: npm run db:migrate');
  } else if (cmd === 'start') start();
  else if (cmd === 'stop') console.log(run('pg_ctl', ['-D', DATA, '-m', 'fast', 'stop']).out);
  else console.log('usage: npm run db:local init | start | stop');
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  process.exitCode = 1;
}
