// Settings come only from the environment (or app/.env), so the same code runs locally, on Render and against Supabase.
//   DATABASE_URL  where the books live. Local default: the cluster `npm run db:local init` makes (port 55441).
//   PORT          the server's port (default 4100).
//   WORKSPACE     the workspace key written on every row (one company per database for now: GAP-004).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = join(SERVER_DIR, '..', '.env');

function fromEnvFile(key: string): string | undefined {
  if (!existsSync(ENV_FILE)) return undefined;
  for (const line of readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[1] === key) return m[2].replace(/^["']|["']$/g, '');
  }
  return undefined;
}
const env = (key: string, fallback: string) => process.env[key] ?? fromEnvFile(key) ?? fallback;

export const LOCAL_DATABASE_URL = 'postgresql://aikyat@localhost:55441/tally_maker';
export const DATABASE_URL = env('DATABASE_URL', LOCAL_DATABASE_URL);
export const SAFE_DATABASE_URL = DATABASE_URL.replace(/:\/\/([^:@/]+):[^@]*@/, '://$1:***@');
export const PORT = Number(env('PORT', '4100'));
export const WORKSPACE = env('WORKSPACE', 'tally-maker');

// APPROVALS  'off' (default, like Tally): what the Accounts Executive saves is posted at once. 'on': maker-checker, the
//            Accounts Manager approves in Approvals. Core rev 19 still demands a second person on every posted document
//            (maker may not decide), so with 'off' the posting is recorded as decided by the system user 'auto'.
export const APPROVALS = env('APPROVALS', 'off') === 'on';
// The company's time zone: which calendar day "today" is for dated settings and defaults.
export const BOOKS_TIMEZONE = env('BOOKS_TIMEZONE', 'Asia/Kolkata');

// ENGINE_URL        Aryan's accounting engine (with its Parties and Contacts routes), e.g. http://localhost:8000.
//                   Empty (default): the app keeps its own books only, as before. Set: approved sales invoices are also
//                   sent to the engine's one write door, and the engine screens read from it.
// ENGINE_WORKSPACE  the engine's workspace (header x-workspace-id); the engine's sample data lives in 'sales-uat'.
// ENGINE_STANDIN    'on': our server also starts the TEST DOUBLE of the engine (test/fake_engine.ts) on 127.0.0.1:8765 and
//                   uses it, to show the screens on the engine before the real one runs. Never the real engine.
export const ENGINE_STANDIN = env('ENGINE_STANDIN', 'off') === 'on';
export const ENGINE_STANDIN_PORT = 8765;
export const ENGINE_URL = env('ENGINE_URL', ENGINE_STANDIN ? `http://127.0.0.1:${ENGINE_STANDIN_PORT}` : '').replace(/\/+$/, '');
export const ENGINE_WORKSPACE = env('ENGINE_WORKSPACE', 'sales-uat');
// Approve with issue_goods (goods out: Cost of Goods Sold / Inventory posted at cost). Off until Aryan's questionnaire is
// answered: Tally's sales voucher posts Party / Sales / GST only (its stock value moves in the Stock Summary, not the books).
export const ENGINE_ISSUE_GOODS = env('ENGINE_ISSUE_GOODS', 'off') === 'on';
