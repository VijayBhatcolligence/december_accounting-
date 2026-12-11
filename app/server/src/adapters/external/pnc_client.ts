// CONNECTION B · party data for Backend 1.1. Q-21 (Bijay, 11-Dec-2026): on Backend 1.1 party data comes ONLY from the APIs
// Shivaprasad has provided; what is not there is a P&C gap, never a fallback to the engine's own `pc` copy.
//
// What Shivaprasad's hosted API serves at main 9f9e1a6 (team/contracts/field_routing.md, "Q-21"; T9 addendum):
//   GET /healthz (no auth) · GET /api/v1/workspaces/{id}/people (shared read token).
//   No route for our company, a party, the customers of a company or a party on a date. So each of those reads answers
//   501 PNC_NO_ROUTE with its feedback id (F-shivaprasad-03: our company; F-shivaprasad-04: the customer), side 'pnc'.
//   No call is made for a route that does not exist; nothing is guessed.
//
// PNC_SOURCE=double (tests and ENGINE_STANDIN only): the TEST DOUBLE's P&C answers (test/fake_engine.ts), recorded from the
// engine's `pc` routes. It is never a Backend 1.1 source; /api/mode shows it as TEST DOUBLE.
import { ENGINE_URL, ENGINE_WORKSPACE, PNC_SOURCE, PNC_URL } from '../../config';
import { AppError } from '../../shared/errors';
import { seg } from './engine_client';

export type PcIdentifier = { scheme_code: string; value: string | null; jurisdiction_scope_code: string; gst_state_code: string | null; standing_code: string | null; since: string | null; until: string | null };
export type PcAddress = { business_location_id: string; display_name: string; address_lines: string[]; locality: string | null; state_code: string | null; gst_state_code: string | null; postal_code: string | null; country_code: string | null };
export type PcParty = { party_id: string; party_kind: string; legal_name: string | null; legal_form_code: string | null; identifiers: PcIdentifier[]; addresses: PcAddress[]; relationships: unknown[] };
export type PcOwnCompany = PcParty & { operated_party_id: string; branches: PcParty[] };
export type PcMatch = { party_id: string; legal_name: string | null; gstins: { value: string; state_code: string; gst_state_code: string | null }[] };

/** The feedback item for each read the hosted API cannot serve (drafts in team/feedback/). */
export const PNC_GAPS = {
  ownCompany: 'F-shivaprasad-03',
  customer: 'F-shivaprasad-04',
} as const;

export const pncIsDouble = () => PNC_SOURCE === 'double';

function noRoute(what: string, gap: string): never {
  throw new AppError('PNC_NO_ROUTE', `${what}: Shivaprasad's P&C API (main 9f9e1a6) has no route for it yet (${gap}). Backend 1.1 takes party data only from his APIs (Q-21).`, 501, undefined, 'pnc');
}

async function doubleGet<T>(path: string, query: Record<string, string | undefined> = {}): Promise<T> {
  if (!ENGINE_URL) throw new AppError('PNC_NOT_SET', 'The P&C test double is not running (ENGINE_URL is empty)', 409, undefined, 'pnc');
  const qs = Object.entries(query).filter(([, v]) => v).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
  let r: Response;
  try {
    r = await fetch(`${ENGINE_URL}${path}${qs ? `?${qs}` : ''}`, { headers: { 'x-workspace-id': ENGINE_WORKSPACE }, signal: AbortSignal.timeout(15000) });
  } catch (e) {
    throw new AppError('PNC_UNREACHABLE', `The P&C test double does not answer (${(e as Error).message})`, 502, undefined, 'pnc');
  }
  const body = await r.json().catch(() => null) as { detail?: { code?: string; reason?: string } } | null;
  if (r.status >= 300) throw new AppError(`PNC_${(body?.detail?.code ?? String(r.status)).toUpperCase()}`, `P&C ${path}: ${body?.detail?.reason ?? r.status}`, r.status === 404 ? 404 : 502, undefined, 'pnc');
  return body as T;
}

export const pnc = {
  /** Our companies (Tally's company list). Hosted: no route (F-shivaprasad-03). */
  ownCompanies: (on?: string): Promise<PcOwnCompany[]> =>
    pncIsDouble() ? doubleGet<PcOwnCompany[]>('/parties-and-contacts/own-companies', { on }) : Promise.resolve().then(() => noRoute('Our company (name, address, GSTIN)', PNC_GAPS.ownCompany)),
  /** The customers of a company (the Sundry Debtors list). Hosted: no route (F-shivaprasad-04). */
  parties: (q: { relationship?: string; with_party_id?: string; search?: string; on?: string }): Promise<PcMatch[]> =>
    pncIsDouble() ? doubleGet<PcMatch[]>('/parties-and-contacts/parties', q) : Promise.resolve().then(() => noRoute('The customer list', PNC_GAPS.customer)),
  /** One party as on a date (Party Details on the voucher). Hosted: no route (F-shivaprasad-04). */
  party: (id: string, on?: string): Promise<PcParty> =>
    pncIsDouble() ? doubleGet<PcParty>(`/parties-and-contacts/parties/${seg(id)}`, { on }) : Promise.resolve().then(() => noRoute('The party (name, GSTIN, address)', PNC_GAPS.customer)),
  /** Reachability only (no secret is sent): the hosted /healthz, or the double. */
  async health(): Promise<{ source: string; url: string | null; reachable: boolean; note: string }> {
    if (pncIsDouble()) return { source: 'TEST DOUBLE (engine pc shapes)', url: ENGINE_URL || null, reachable: !!ENGINE_URL, note: 'Not Backend 1.1: tests and ENGINE_STANDIN only (Q-21).' };
    if (!PNC_URL) return { source: "Shivaprasad's hosted P&C", url: null, reachable: false, note: 'PNC_URL is not set (external/.env PNC_BASE_URL).' };
    try {
      const r = await fetch(`${PNC_URL}/healthz`, { signal: AbortSignal.timeout(5000) });
      return { source: "Shivaprasad's hosted P&C", url: PNC_URL, reachable: r.ok, note: 'main 9f9e1a6 serves /healthz and /people only: no party route (F-shivaprasad-03, -04).' };
    } catch (e) {
      return { source: "Shivaprasad's hosted P&C", url: PNC_URL, reachable: false, note: (e as Error).message };
    }
  },
};
