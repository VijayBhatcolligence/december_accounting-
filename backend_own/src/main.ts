import { buildApp } from './app';
import { HOST, PORT, SAFE_DATABASE_URL } from './config';
import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE_STANDIN, ENGINE_STANDIN_PORT, SERVER_DIR } from './config';
import { migrate } from './db/migrate';

// A file named ERASE_BOOKS next to package.json asks for one clean start: every table is dropped and rebuilt (all data
// gone), then the file is removed so it happens only once.
const ERASE = join(SERVER_DIR, 'ERASE_BOOKS');
if (existsSync(ERASE)) {
  await migrate({ reset: true, quiet: true });
  unlinkSync(ERASE);
  console.log('ERASE_BOOKS: the books were erased and rebuilt empty');
}

if (ENGINE_STANDIN) {
  // The engine's TEST DOUBLE (not Aryan's engine): started here so the screens can be shown on "the engine" today.
  const { startFakeEngine } = await import('../test/fake_engine');
  const f = await startFakeEngine(ENGINE_STANDIN_PORT);
  console.log(`ENGINE_STANDIN: the engine's test double runs at ${f.url} (NOT the real engine)`);
}

const app = await buildApp({ logger: true });
await migrate({ quiet: true }); // the database is always at the latest migration when the server starts
await app.listen({ port: PORT, host: HOST }); // Q-23: 127.0.0.1 unless HOST is set on purpose
app.log.info(`Backend 1.2 on http://${HOST}:${PORT} · database ${SAFE_DATABASE_URL}`);
