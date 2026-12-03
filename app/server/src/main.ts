import { buildApp } from './app';
import { PORT, SAFE_DATABASE_URL } from './config';
import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { SERVER_DIR } from './config';
import { migrate } from './db/migrate';

// A file named ERASE_BOOKS next to package.json asks for one clean start: every table is dropped and rebuilt (all data
// gone), then the file is removed so it happens only once.
const ERASE = join(SERVER_DIR, 'ERASE_BOOKS');
if (existsSync(ERASE)) {
  await migrate({ reset: true, quiet: true });
  unlinkSync(ERASE);
  console.log('ERASE_BOOKS: the books were erased and rebuilt empty');
}

const app = await buildApp({ logger: true });
await migrate({ quiet: true }); // the database is always at the latest migration when the server starts
await app.listen({ port: PORT, host: '0.0.0.0' });
app.log.info(`Tally maker server on http://localhost:${PORT} · database ${SAFE_DATABASE_URL}`);
