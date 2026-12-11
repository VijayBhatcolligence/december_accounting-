// Tally names over core ids (the adapter's dictionary, note 001 §3 C). SQL on the two new tally tables only; no balances.
import type { Ctx } from '../kernel';

export async function putAccountName(x: Ctx, accountId: string, n: { name: string; group: string }) {
  await x.c.query(
    `INSERT INTO tally.account_profile (company_id, account_id, tally_name, tally_group, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$5)
     ON CONFLICT (company_id, account_id) DO UPDATE SET tally_name = EXCLUDED.tally_name, tally_group = EXCLUDED.tally_group, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [x.companyId, accountId, n.name, n.group, x.user]);
  return { accountId, name: n.name, group: n.group };
}

export async function putPartyLedgerName(x: Ctx, n: { partyId: string; accountId: string; name: string; group: string }) {
  await x.c.query(
    `INSERT INTO tally.party_ledger_profile (company_id, party_id, account_id, tally_name, tally_group, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$6)
     ON CONFLICT (company_id, party_id, account_id) DO UPDATE SET tally_name = EXCLUDED.tally_name, tally_group = EXCLUDED.tally_group, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [x.companyId, n.partyId, n.accountId, n.name, n.group, x.user]);
  return n;
}

export async function listNames(x: Ctx) {
  const a = await x.c.query(`SELECT account_id, tally_name, tally_group FROM tally.account_profile WHERE company_id = $1 ORDER BY tally_name`, [x.companyId]);
  const p = await x.c.query(`SELECT party_id, account_id, tally_name, tally_group FROM tally.party_ledger_profile WHERE company_id = $1 ORDER BY tally_name`, [x.companyId]);
  return {
    accounts: a.rows.map((r) => ({ accountId: r.account_id, name: r.tally_name, group: r.tally_group })),
    partyLedgers: p.rows.map((r) => ({ partyId: r.party_id, accountId: r.account_id, name: r.tally_name, group: r.tally_group })),
  };
}
