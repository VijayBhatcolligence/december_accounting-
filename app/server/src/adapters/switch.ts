// The LIVE backend switch (Q-11, Bijay 11-Dec-2026): one switch at app level. The user switches in the app; the app refreshes
// to the Home page and from then on reads and writes the switched backend. No data is copied.
//
// The guard: every switch makes a new GENERATION id. The server sends it on every /api answer (header x-backend-gen) and the
// screens send back the one they were opened with. A request that names an older generation is refused with 409
// BACKEND_CHANGED, so a voucher opened before a switch is never sent to the other backend. Until the screens send the header
// (ui, S8), a WRITE without it is refused once a switch has happened since the server started.
// The active backend is a setting of this process, not data: a restart starts again on BACKEND (app/.env).
import { randomUUID } from 'node:crypto';
import { START_BACKEND, type BackendId } from '../config';
import { AppError } from '../shared/errors';
import { externalBackend } from './external';
import { ownBackend } from './own';
import type { Backend } from './types';

const backends: Record<BackendId, Backend> = { external: externalBackend, own: ownBackend };
let current: BackendId = START_BACKEND;
let generation = randomUUID();
let switches = 0;
let since = new Date().toISOString();

export const activeBackend = (): Backend => backends[current];
export const backendState = () => ({ backend: current, generation, switches, since });

/** Switch to the other backend. Same backend: nothing changes (the generation stays). */
export function switchBackend(to: BackendId) {
  if (to !== current) {
    current = to;
    generation = randomUUID();
    switches += 1;
    since = new Date().toISOString();
  }
  return backendState();
}

const WRITE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** The generation check for one request (S1 guard). Throws 409 BACKEND_CHANGED when the screen is from before a switch. */
export function checkGeneration(method: string, sent: string | undefined) {
  if (sent && sent !== generation) {
    throw new AppError('BACKEND_CHANGED', `The backend was switched to ${backends[current].label} after this screen was opened. Nothing was sent. Go to the Home page and open it again.`, 409);
  }
  if (!sent && WRITE.has(method) && switches > 0) {
    throw new AppError('BACKEND_CHANGED', `The backend was switched to ${backends[current].label} since the server started, and this screen did not say which backend it was opened on (header x-backend-gen). Nothing was sent. Reload the app.`, 409);
  }
}

/** For tests only: back to the start state. */
export function resetSwitchForTests() {
  current = START_BACKEND; generation = randomUUID(); switches = 0; since = new Date().toISOString();
}
