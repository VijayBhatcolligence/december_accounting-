// Backend 1.2 (backend_own) client. Q-12: Backend 1.2 offers a NEUTRAL core API; the Tally translation lives in this adapter,
// as for Aryan's engine. Its Event 001 routes are not built yet (plan step 4), so this client only checks reachability.
// Errors say side 'own'. It never calls the engine or P&C.
import { OWN_URL } from '../../config';

export const ownOn = () => OWN_URL !== '';

export async function ownHealth(): Promise<{ url: string | null; reachable: boolean; status?: number; note: string }> {
  if (!ownOn()) return { url: null, reachable: false, note: 'OWN_URL is not set: Backend 1.2 is not connected.' };
  try {
    const r = await fetch(`${OWN_URL}/api/health`, { signal: AbortSignal.timeout(5000) });
    return { url: OWN_URL, reachable: r.ok, status: r.status, note: r.ok ? 'answers' : 'answers with an error' };
  } catch (e) {
    return { url: OWN_URL, reachable: false, note: (e as Error).message };
  }
}
