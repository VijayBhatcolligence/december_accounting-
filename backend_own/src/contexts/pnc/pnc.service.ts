// P&C (who the party is): party, GSTIN / PAN identifiers, addresses. SQL on schema `pc` only (+ the shared reference
// table fin.gst_state_code, which maps GST state codes to ISO 3166-2). Party identity is shared by all companies of the
// workspace, as in P&C; accounting per company lives in Core (core.party_ledger).
import type { Tx } from '../../db/pool';
import { WORKSPACE } from '../../config';
import { gstinProblem, PAN_RE, panOfGstin, stateOfGstin } from '../../shared/gstin';
import { newId, refuse } from '../kernel';

export interface AddressIn { lines: string[]; locality?: string | null; stateCode: string; postalCode?: string | null; country?: string }
export interface Location { locationId: string; name: string; lines: string[]; locality: string | null; stateCode: string | null; postalCode: string | null; country: string | null }
export interface Party { partyId: string; kind: string; legalName: string; gstin: string | null; pan: string | null; locations: Location[] }

async function isoOf(c: Tx, gstCode: string) {
  const { rows } = await c.query(`SELECT iso_3166_2 FROM fin.gst_state_code WHERE gst_code = $1`, [gstCode]);
  if (!rows[0]) throw refuse('STATE_NOT_VALID', `No GST state ${gstCode}`, 400, 'stateCode');
  return rows[0].iso_3166_2 as string;
}

async function addLocationRow(c: Tx, partyId: string, name: string, a: AddressIn) {
  const id = newId();
  await c.query(
    `INSERT INTO pc.business_location (business_location_id, workspace_id, party_id, display_name, address_lines, locality, administrative_area_code, postal_code, country_code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, WORKSPACE, partyId, name, a.lines.length ? a.lines : null, a.locality || null, await isoOf(c, a.stateCode), a.postalCode || null, a.country ?? 'IN']);
  return id;
}

export async function createParty(c: Tx, p: { kind: 'organization' | 'person'; legalName: string; gstin?: string | null; pan?: string | null; address: AddressIn }) {
  if (p.gstin) {
    const prob = gstinProblem(p.gstin);
    if (prob) throw refuse('GSTIN_NOT_VALID', `GSTIN ${p.gstin}: ${prob === 'format' ? 'wrong format' : 'check character wrong'}`, 400, 'gstin');
    if (stateOfGstin(p.gstin) !== p.address.stateCode) throw refuse('GSTIN_STATE_MISMATCH', `GSTIN state ${stateOfGstin(p.gstin)} differs from the address state ${p.address.stateCode}`, 400, 'gstin');
    if (p.pan && panOfGstin(p.gstin) !== p.pan) throw refuse('PAN_GSTIN_MISMATCH', 'The PAN is not the one inside the GSTIN', 400, 'pan');
  }
  if (p.pan && !PAN_RE.test(p.pan)) throw refuse('PAN_NOT_VALID', `PAN ${p.pan}: wrong format`, 400, 'pan');
  const partyId = newId();
  await c.query(`INSERT INTO pc.private_anchor (anchor_id, workspace_id, anchor_kind, created_at) VALUES ($1,$2,$3, now())`, [partyId, WORKSPACE, p.kind]);
  await c.query(`INSERT INTO pc.party (party_id, workspace_id, party_kind, legal_name) VALUES ($1,$2,$3,$4)`, [partyId, WORKSPACE, p.kind, p.legalName]);
  const locationId = await addLocationRow(c, partyId, 'Primary', p.address);
  const iso = await isoOf(c, p.address.stateCode);
  if (p.gstin) {
    await c.query(`INSERT INTO pc.party_identifier (party_identifier_id, workspace_id, party_id, scheme_code, jurisdiction_scope_code, value, standing_code)
                   VALUES ($1,$2,$3,'IN_GST',$4,$5,'active')`, [newId(), WORKSPACE, partyId, iso, p.gstin]);
  }
  const pan = p.pan ?? (p.gstin ? panOfGstin(p.gstin) : null);
  if (pan) {
    await c.query(`INSERT INTO pc.party_identifier (party_identifier_id, workspace_id, party_id, scheme_code, jurisdiction_scope_code, value, standing_code)
                   VALUES ($1,$2,$3,'IN_PAN','IN',$4,NULL)`, [newId(), WORKSPACE, partyId, pan]);
  }
  return { partyId, locationId };
}

export async function addLocation(c: Tx, partyId: string, name: string, a: AddressIn) {
  await getParty(c, partyId);
  return { locationId: await addLocationRow(c, partyId, name, a) };
}

export async function getParty(c: Tx, partyId: string): Promise<Party> {
  const { rows } = await c.query(`SELECT party_id, party_kind, legal_name FROM pc.party WHERE party_id = $1 AND workspace_id = $2`, [partyId, WORKSPACE]);
  if (!rows[0]) throw refuse('PARTY_NOT_FOUND', `No party ${partyId}`, 404, 'partyId');
  const ids = await c.query(`SELECT scheme_code, value FROM pc.party_identifier WHERE party_id = $1 AND until IS NULL`, [partyId]);
  const locs = await c.query(
    `SELECT b.*, s.gst_code FROM pc.business_location b LEFT JOIN fin.gst_state_code s ON s.iso_3166_2 = b.administrative_area_code
      WHERE b.party_id = $1 AND b.until IS NULL ORDER BY b.recorded_at, b.business_location_id`, [partyId]);
  return {
    partyId, kind: rows[0].party_kind, legalName: rows[0].legal_name,
    gstin: ids.rows.find((i) => i.scheme_code === 'IN_GST')?.value ?? null,
    pan: ids.rows.find((i) => i.scheme_code === 'IN_PAN')?.value ?? null,
    locations: locs.rows.map((l) => ({
      locationId: l.business_location_id, name: l.display_name, lines: l.address_lines ?? [], locality: l.locality, stateCode: l.gst_code ?? null,
      postalCode: l.postal_code, country: l.country_code,
    })),
  };
}
