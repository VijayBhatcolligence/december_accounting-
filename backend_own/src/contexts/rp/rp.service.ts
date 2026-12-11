// Receivables & Payables (the party sub-ledger, note 003b). SQL on schema `rp` only. Writes no journal line: it records
// open items for posted party lines, their due dates (dated facts) and settlements. Reads Core through Core's service.
import * as core from '../core/core.service';
import { type Ctx, dbPaise, money, newId, refuse } from '../kernel';

export interface OpenItem {
  openItemId: string; lineId: string; partyId: string; accountId: string; kind: string; side: 'dr' | 'cr'; reference: string; billDate: string;
  amount: string; settled: string; open: string; openPaise: number; dueDate: string | null; creditDays: number | null; sourceDocType: string; sourceDocId: string | null;
}

const itemOf = (r: Record<string, unknown>): OpenItem => ({
  openItemId: r.open_item_id as string, lineId: r.line_id as string, partyId: r.party_id as string, accountId: r.account_id as string,
  kind: r.kind as string, side: r.side as 'dr' | 'cr', reference: r.reference as string, billDate: r.bill_date as string,
  amount: money(dbPaise(r.amount)), settled: money(dbPaise(r.settled)), open: money(dbPaise(r.open_amount)), openPaise: dbPaise(r.open_amount),
  dueDate: (r.due_date as string) ?? null, creditDays: (r.credit_days as number) ?? null, sourceDocType: r.source_doc_type as string, sourceDocId: (r.source_doc_id as string) ?? null,
});

/** Does this party line need an open item? (a bill-wise party ledger) */
export async function tracks(x: Ctx, partyId: string) {
  const pl = await core.getPartyLedger(x, partyId);
  return !!pl?.billWise;
}

/** Open an item for a posted party line. A bill gets its first due date. */
export async function openItem(x: Ctx, i: {
  line: core.PostedLine; kind: 'bill' | 'advance' | 'unallocated' | 'settling'; reference: string; billDate: string;
  dueDate?: string | null; creditDays?: number | null; sourceDocType: string; sourceDocId: string | null; currency: string;
}) {
  if (!i.line.partyId) throw refuse('NOT_A_PARTY_LINE', 'An open item needs a party line');
  const id = newId();
  const side = dbPaise(i.line.debit) > 0 ? 'dr' : 'cr';
  const amount = side === 'dr' ? i.line.debit : i.line.credit;
  await x.c.query(
    `INSERT INTO rp.open_item (company_id, open_item_id, line_id, party_id, account_id, kind, side, reference, bill_date, amount, currency_code, source_doc_type, source_doc_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [x.companyId, id, i.line.lineId, i.line.partyId, i.line.accountId, i.kind, side, i.reference, i.billDate, amount, i.currency, i.sourceDocType, i.sourceDocId, x.user]);
  if (i.kind === 'bill') {
    if (!i.dueDate) throw refuse('DUE_DATE_MISSING', `Bill ${i.reference} needs a due date`);
    await addDueDate(x, id, i.dueDate, i.creditDays ?? null, 'at posting');
  }
  return getItem(x, id);
}

async function addDueDate(x: Ctx, openItemId: string, dueDate: string, creditDays: number | null, reason: string) {
  await x.c.query(`INSERT INTO rp.due_date_fact (company_id, fact_id, open_item_id, due_date, credit_days, reason, recorded_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [x.companyId, newId(), openItemId, dueDate, creditDays, reason, x.user]);
}

/** A due date changes as a new dated fact; the entry is untouched (D-COI-02). */
export async function changeDueDate(x: Ctx, openItemId: string, dueDate: string, reason: string) {
  await getItem(x, openItemId);
  await addDueDate(x, openItemId, dueDate, null, reason);
  return getItem(x, openItemId);
}

export async function getItem(x: Ctx, openItemId: string) {
  const { rows } = await x.c.query(`SELECT * FROM rp.open_item_balance WHERE company_id = $1 AND open_item_id = $2`, [x.companyId, openItemId]);
  if (!rows[0]) throw refuse('OPEN_ITEM_NOT_FOUND', 'No such open item', 404);
  return itemOf(rows[0]);
}

export async function itemOfLine(x: Ctx, lineId: string) {
  const { rows } = await x.c.query(`SELECT * FROM rp.open_item_balance WHERE company_id = $1 AND line_id = $2`, [x.companyId, lineId]);
  return rows[0] ? itemOf(rows[0]) : null;
}

export async function listItems(x: Ctx, f: { partyId?: string; accountId?: string; openOnly?: boolean }) {
  const { rows } = await x.c.query(
    `SELECT * FROM rp.open_item_balance WHERE company_id = $1 AND ($2::uuid IS NULL OR party_id = $2) AND ($3::uuid IS NULL OR account_id = $3)
       AND (NOT $4 OR open_amount <> 0) ORDER BY bill_date, created_at`, [x.companyId, f.partyId ?? null, f.accountId ?? null, !!f.openOnly]);
  return rows.map(itemOf);
}

export async function settle(x: Ctx, s: { debitItemId: string; creditItemId: string; amountPaise: number; settledOn: string; sourceDocType: string; sourceDocId: string | null; currency: string }) {
  const id = newId();
  await x.c.query(
    `INSERT INTO rp.settlement (company_id, settlement_id, debit_item_id, credit_item_id, amount, currency_code, settled_on, source_doc_type, source_doc_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [x.companyId, id, s.debitItemId, s.creditItemId, money(s.amountPaise), s.currency, s.settledOn, s.sourceDocType, s.sourceDocId, x.user]);
  return id;
}

export async function listSettlements(x: Ctx, openItemId: string) {
  const { rows } = await x.c.query(
    `SELECT * FROM rp.settlement WHERE company_id = $1 AND (debit_item_id = $2 OR credit_item_id = $2) ORDER BY created_at`, [x.companyId, openItemId]);
  return rows.map((r) => ({ settlementId: r.settlement_id, debitItemId: r.debit_item_id, creditItemId: r.credit_item_id, amount: money(dbPaise(r.amount)), settledOn: r.settled_on, sourceDocType: r.source_doc_type, sourceDocId: r.source_doc_id }));
}

/** After Core reversed an entry: each reversal party line opens a 'settling' item that settles the original's item
 *  (Tally: the cancelled voucher drops out of the bills). What cannot settle stays open as the settling item. */
export async function onReversal(x: Ctx, pairs: { original: core.PostedLine; reversal: core.PostedLine }[], on: string, currency: string, sourceDocType: string, sourceDocId: string | null) {
  const out: string[] = [];
  for (const p of pairs) {
    if (!p.reversal.partyId || !(await tracks(x, p.reversal.partyId))) continue;
    const orig = await itemOfLine(x, p.original.lineId);
    const item = await openItem(x, { line: p.reversal, kind: 'settling', reference: orig?.reference ?? `REV-${p.original.lineId.slice(0, 8)}`, billDate: on, sourceDocType, sourceDocId, currency });
    if (orig && orig.openPaise > 0) {
      const amt = Math.min(orig.openPaise, item.openPaise);
      await settle(x, {
        debitItemId: orig.side === 'dr' ? orig.openItemId : item.openItemId, creditItemId: orig.side === 'dr' ? item.openItemId : orig.openItemId,
        amountPaise: amt, settledOn: on, sourceDocType, sourceDocId, currency,
      });
    }
    out.push(item.openItemId);
  }
  return out;
}
