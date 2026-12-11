// Settings come only from the environment (or app/.env). There is no database: the active backend is the record.
//   HOST              the address the server listens on (default 127.0.0.1: this PC only; Q-23). Set 0.0.0.0 only for a
//                     deliberate LAN demo.
//   PORT              the server's port (default 4100).
//   BACKEND           the backend the server STARTS on: external (Backend 1.1: Aryan's engine + Shivaprasad's P&C) or own
//                     (Backend 1.2, backend_own). Default external. Switched live from the app (Q-11): see adapters/switch.ts.
//   ENGINE_URL        Aryan's accounting engine, e.g. http://127.0.0.1:8000 (Connection A).
//   ENGINE_WORKSPACE  the engine's workspace (header X-Workspace-Id); its sample data is in 'sales-uat'.
//   ENGINE_STANDIN    'on': start the engine's TEST DOUBLE (test/fake_engine.ts) on 127.0.0.1:8765 and use it. Never the real engine.
//   PNC_SOURCE        Connection B. 'hosted' (default): Shivaprasad's hosted P&C API (Q-21: the only P&C source on Backend 1.1).
//                     'double': the P&C answers of the engine's TEST DOUBLE (tests and ENGINE_STANDIN only; never Backend 1.1).
//   PNC_URL           the hosted P&C address. Default: PNC_BASE_URL in external/.env (only that key is read from that file).
//   OWN_URL           Backend 1.2 (backend_own), e.g. http://127.0.0.1:4110. Empty: Backend 1.2 is not connected.
//   APPROVALS         'off' (default, like Tally): Accept approves at once. 'on': the maker saves a draft in the engine and
//                     the Accounts Manager approves it (maker-checker).
//   BODY_LIMIT        the largest request body in bytes (default 262144 = 256 KB; Q-25, S-11).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = join(SERVER_DIR, '..', '.env');
const EXTERNAL_ENV = join(SERVER_DIR, '..', '..', 'external', '.env');

function fromFile(file: string, key: string): string | undefined {
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[1] === key) return m[2].replace(/^["']|["']$/g, '');
  }
  return undefined;
}
const env = (key: string, fallback: string) => process.env[key] ?? fromFile(ENV_FILE, key) ?? fallback;

export const HOST = env('HOST', '127.0.0.1');
export const PORT = Number(env('PORT', '4100'));
export type BackendId = 'external' | 'own';
const backendSetting = env('BACKEND', 'external');
if (backendSetting !== 'external' && backendSetting !== 'own') throw new Error(`BACKEND must be external or own (it is "${backendSetting}")`);
export const START_BACKEND: BackendId = backendSetting;

export const ENGINE_STANDIN = env('ENGINE_STANDIN', 'off') === 'on';
export const ENGINE_STANDIN_PORT = 8765;
export const ENGINE_URL = env('ENGINE_URL', ENGINE_STANDIN ? `http://127.0.0.1:${ENGINE_STANDIN_PORT}` : '').replace(/\/+$/, '');
export const ENGINE_WORKSPACE = env('ENGINE_WORKSPACE', 'sales-uat');

// Connection B. Under the test runner (vitest) and ENGINE_STANDIN the default is the test double's P&C answers; everywhere
// else Shivaprasad's hosted API (Q-21). The double is never a Backend 1.1 source: /api/mode says "TEST DOUBLE".
const underTest = !!process.env.VITEST;
const pncSetting = env('PNC_SOURCE', underTest || ENGINE_STANDIN ? 'double' : 'hosted');
if (pncSetting !== 'hosted' && pncSetting !== 'double') throw new Error(`PNC_SOURCE must be hosted or double (it is "${pncSetting}")`);
export const PNC_SOURCE: 'hosted' | 'double' = pncSetting;
export const PNC_URL = (process.env.PNC_URL ?? fromFile(ENV_FILE, 'PNC_URL') ?? fromFile(EXTERNAL_ENV, 'PNC_BASE_URL') ?? '').replace(/\/+$/, '');

export const OWN_URL = env('OWN_URL', '').replace(/\/+$/, '');
export const APPROVALS = env('APPROVALS', 'off') === 'on';
export const BODY_LIMIT = Number(env('BODY_LIMIT', String(256 * 1024)));
// Goods out after an invoice is approved, by their own call (POST /accounting-inventory/movements naming the invoice line,
// be_flow 55). On a periodic book always (the movement only, no cost entry: extra 4). On a perpetual book the movement also
// posts Cost of Goods Sold at the engine's cost (be_flow 55); off by default until the perpetual cost source is settled
// (Event 001 plan §6, V-24). Replaces ENGINE_ISSUE_GOODS (issue_goods was removed from approve on 10-Dec: be_flow 52).
export const GOODS_OUT_PERPETUAL = env('GOODS_OUT_PERPETUAL', 'off') === 'on';
// Who the engine records. The two people of the Event 001 sample. With APPROVALS off nobody else approves, so the approver is a
// named company policy (Aryan, 9-Dec: common form 3.1), never the maker and never a person who did not act (S-04, Q-24).
export const USERS = { ae: 'accounts.executive', am: 'accounts.manager' } as const;
export const AUTO_APPROVER = env('AUTO_APPROVER', 'policy:company-auto-approve');
export const SOURCE_APP = 'tally_maker';
