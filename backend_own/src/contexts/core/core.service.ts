// Core Accounting (general ledger). The only writer of journal entries and lines. SQL on schema `core` only.
// It calls no other context ("the books call no one"): R&P, Sales and Inventory call it, inside their transaction.
import { notFound } from '../../shared/errors';
import { type Ctx, dbPaise, money, newId, refuse } from '../kernel';
import type { Tx } from '../../db/pool';

export type Nature = 'asset' | 'liability' | 'equity' | 'income' | 'expense';
export type ControlKind = 'receivable' | 'payable' | 'customer_advance' | 'vendor_advance';

export interface Account {
  accountId: string; code: string; name: string; nature: Nature; subledger: 'none' | 'party';
  controlKind: ControlKind | null; allowManual: boolean; active: boolean;
}
export interface PartyLedger {
  partyId: string; receivableAccountId: string | null; payableAccountId: string | null; billWise: boolean; currency: string; blocked: boolean;
}
export interface LineIn { accountId: string; partyId?: string | null; debit: number; credit: number; note?: string | null } // paise
export interface PostedLine { lineId: string; lineNo: number; accountId: string; partyId: string | null; debit: string; credit: string; note: string | null }
export interface Entry {
  entryId: string; postingDate: string; documentDate: string | null; narration: string | null; source: { context: string; docType: string; docId: string | null };
  idempotencyKey: string; reversesEntryId: string | null; reversedByEntryId: string | null; currency: string; createdBy: string; lines: PostedLine[];
}

// ------------------------------------------------------------------ company and periods
export async function createCompany(c: Tx, x: { companyId: string; partyId: string; name: string; baseCurrency: string; booksFrom: string; user: string }) {
  await c.query(`INSERT INTO core.company (company_id, party_id, name, base_currency, books_from, created_by) VALUES ($1,$2,$3,$4,$5,$6)`,
    [x.companyId, x.partyId, x.name, x.baseCurrency, x.booksFrom, x.user]);
  return getCompany(c, x.companyId);
}

export async function getCompany(c: Tx, companyId: string) {
  const { rows } = await c.query(`SELECT company_id, party_id, name, base_currency, books_from FROM core.company WHERE company_id = $1`, [companyId]);
  if (!rows[0]) return null;
  const r = rows[0];
  return { companyId: r.company_id as string, partyId: r.party_id as string, name: r.name as string, baseCurrency: r.base_currency as string, booksFrom: r.books_from as string };
}

export async function listCompanies(c: Tx) {
  const { rows } = await c.query(`SELECT company_id, party_id, name, base_currency, books_from FROM core.company ORDER BY created_at`);
  return rows.map((r) => ({ companyId: r.company_id, partyId: r.party_id, name: r.name, baseCurrency: r.base_currency, booksFrom: r.books_from }));
}

export async function openPeriod(x: Ctx, startsOn: string, endsOn: string) {
  const id = newId();
  await x.c.query(`INSERT INTO core.fiscal_period (company_id, period_id, starts_on, ends_on, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$5)`,
    [x.companyId, id, startsOn, endsOn, x.user]);
  return { periodId: id, startsOn, endsOn, status: 'open' };
}

export async function setPeriodStatus(x: Ctx, periodId: string, status: 'open' | 'closed') {
  const { rows } = await x.c.query(
    `UPDATE core.fiscal_period SET status = $3, updated_at = now(), updated_by = $4 WHERE company_id = $1 AND period_id = $2
     RETURNING period_id, starts_on, ends_on, status`, [x.companyId, periodId, status, x.user]);
  if (!rows[0]) throw notFound('Period');
  return { periodId: rows[0].period_id, startsOn: rows[0].starts_on, endsOn: rows[0].ends_on, status: rows[0].status };
}

export async function listPeriods(x: Ctx) {
  const { rows } = await x.c.query(`SELECT period_id, starts_on, ends_on, status FROM core.fiscal_period WHERE company_id = $1 ORDER BY starts_on`, [x.companyId]);
  return rows.map((r) => ({ periodId: r.period_id, startsOn: r.starts_on, endsOn: r.ends_on, status: r.status }));
}

// ------------------------------------------------------------------ accounts and party ledgers
const accountOf = (r: Record<string, unknown>): Account => ({
  accountId: r.account_id as string, code: r.code as string, name: r.name as string, nature: r.nature as Nature,
  subledger: r.subledger as 'none' | 'party', controlKind: (r.control_kind as ControlKind) ?? null, allowManual: r.allow_manual as boolean, active: r.active as boolean,
});

export async function createAccount(x: Ctx, a: { code: string; name: string; nature: Nature; controlKind?: ControlKind | null; allowManual?: boolean }) {
  const id = newId();
  const control = a.controlKind ?? null;
  const { rows } = await x.c.query(
    `INSERT INTO core.account (company_id, account_id, code, name, nature, subledger, control_kind, allow_manual, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9) RETURNING *`,
    [x.companyId, id, a.code, a.name, a.nature, control ? 'party' : 'none', control, control ? false : (a.allowManual ?? true), x.user]);
  return accountOf(rows[0]);
}

export async function listAccounts(x: Ctx) {
  const { rows } = await x.c.query(`SELECT * FROM core.account WHERE company_id = $1 ORDER BY code`, [x.companyId]);
  return rows.map(accountOf);
}

export async function getAccount(x: Ctx, accountId: string): Promise<Account> {
  const { rows } = await x.c.query(`SELECT * FROM core.account WHERE company_id = $1 AND account_id = $2`, [x.companyId, accountId]);
  if (!rows[0]) throw refuse('ACCOUNT_NOT_FOUND', `No account ${accountId} in this company`, 404, 'accountId');
  return accountOf(rows[0]);
}

const partyLedgerOf = (r: Record<string, unknown>): PartyLedger => ({
  partyId: r.party_id as string, receivableAccountId: (r.receivable_account_id as string) ?? null, payableAccountId: (r.payable_account_id as string) ?? null,
  billWise: r.bill_wise as boolean, currency: r.currency_code as string, blocked: r.blocked as boolean,
});

export async function putPartyLedger(x: Ctx, p: { partyId: string; receivableAccountId?: string | null; payableAccountId?: string | null; billWise: boolean; currency?: string }) {
  const { rows } = await x.c.query(
    `INSERT INTO core.party_ledger (company_id, party_id, receivable_account_id, payable_account_id, bill_wise, currency_code, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$7)
     ON CONFLICT (company_id, party_id) DO UPDATE SET receivable_account_id = EXCLUDED.receivable_account_id, payable_account_id = EXCLUDED.payable_account_id,
       bill_wise = EXCLUDED.bill_wise, currency_code = EXCLUDED.currency_code, updated_at = now(), updated_by = EXCLUDED.updated_by
     RETURNING *`,
    [x.companyId, p.partyId, p.receivableAccountId ?? null, p.payableAccountId ?? null, p.billWise, p.currency ?? 'INR', x.user]);
  return partyLedgerOf(rows[0]);
}

export async function getPartyLedger(x: Ctx, partyId: string): Promise<PartyLedger | null> {
  const { rows } = await x.c.query(`SELECT * FROM core.party_ledger WHERE company_id = $1 AND party_id = $2`, [x.companyId, partyId]);
  return rows[0] ? partyLedgerOf(rows[0]) : null;
}

// ------------------------------------------------------------------ posting
export interface PostIn {
  postingDate: string; documentDate?: string | null; narration?: string | null;
  source: { context: 'core' | 'sales' | 'inventory' | 'purchase' | 'rp'; docType: string; docId?: string | null };
  idempotencyKey: string; lines: LineIn[]; reversesEntryId?: string | null;
}

/** Post one entry. The database checks Dr = Cr at COMMIT, the party rule, the open period, the currency. The same
 *  idempotency key answers the entry already posted (never twice). */
export async function post(x: Ctx, e: PostIn): Promise<Entry & { replay: boolean }> {
  const old = await x.c.query(`SELECT entry_id FROM core.journal_entry WHERE company_id = $1 AND idempotency_key = $2`, [x.companyId, e.idempotencyKey]);
  if (old.rows[0]) return { ...(await getEntry(x, old.rows[0].entry_id)), replay: true };
  if (e.lines.length < 2) throw refuse('TOO_FEW_LINES', 'An entry needs at least two lines');
  const dr = e.lines.reduce((t, l) => t + l.debit, 0);
  const cr = e.lines.reduce((t, l) => t + l.credit, 0);
  if (dr !== cr) throw refuse('NOT_BALANCED', `debits ${money(dr)} <> credits ${money(cr)}`);
  const co = await getCompany(x.c, x.companyId);
  if (!co) throw refuse('NO_SUCH_COMPANY', 'Unknown company', 400);
  const id = newId();
  await x.c.query(
    `INSERT INTO core.journal_entry (company_id, entry_id, posting_date, document_date, narration, source_context, source_doc_type, source_doc_id,
       idempotency_key, reverses_entry_id, currency_code, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [x.companyId, id, e.postingDate, e.documentDate ?? null, e.narration ?? null, e.source.context, e.source.docType, e.source.docId ?? null,
      e.idempotencyKey, e.reversesEntryId ?? null, co.baseCurrency, x.user]);
  let n = 0;
  for (const l of e.lines) {
    await x.c.query(
      `INSERT INTO core.journal_line (company_id, line_id, entry_id, line_no, account_id, party_id, debit, credit, currency_code, note, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [x.companyId, newId(), id, ++n, l.accountId, l.partyId ?? null, money(l.debit), money(l.credit), co.baseCurrency, l.note ?? null, x.user]);
  }
  return { ...(await getEntry(x, id)), replay: false };
}

export async function getEntry(x: Ctx, entryId: string): Promise<Entry> {
  const { rows } = await x.c.query(
    `SELECT e.*, (SELECT r.entry_id FROM core.journal_entry r WHERE r.reverses_entry_id = e.entry_id) AS reversed_by
       FROM core.journal_entry e WHERE e.company_id = $1 AND e.entry_id = $2`, [x.companyId, entryId]);
  if (!rows[0]) throw notFound('Entry');
  const e = rows[0];
  const ls = await x.c.query(`SELECT * FROM core.journal_line WHERE entry_id = $1 ORDER BY line_no`, [entryId]);
  return {
    entryId: e.entry_id, postingDate: e.posting_date, documentDate: e.document_date, narration: e.narration,
    source: { context: e.source_context, docType: e.source_doc_type, docId: e.source_doc_id }, idempotencyKey: e.idempotency_key,
    reversesEntryId: e.reverses_entry_id, reversedByEntryId: e.reversed_by, currency: e.currency_code, createdBy: e.created_by,
    lines: ls.rows.map((l) => ({ lineId: l.line_id, lineNo: l.line_no, accountId: l.account_id, partyId: l.party_id, debit: money(dbPaise(l.debit)), credit: money(dbPaise(l.credit)), note: l.note })),
  };
}

export async function entriesOfSource(x: Ctx, sourceDocId: string) {
  const { rows } = await x.c.query(`SELECT entry_id FROM core.journal_entry WHERE company_id = $1 AND source_doc_id = $2 ORDER BY created_at`, [x.companyId, sourceDocId]);
  return Promise.all(rows.map((r) => getEntry(x, r.entry_id)));
}

/** The reversal: the same lines with the sides swapped, linked to the original (once). Returns the pairs of lines. */
export async function reverse(x: Ctx, entryId: string, r: { postingDate: string; reason: string; source?: PostIn['source'] }) {
  const orig = await getEntry(x, entryId);
  if (orig.reversesEntryId) throw refuse('IS_A_REVERSAL', 'A reversal is not reversed again; post a new entry');
  if (orig.reversedByEntryId) throw refuse('ALREADY_REVERSED', 'This entry is already reversed');
  const rev = await post(x, {
    postingDate: r.postingDate, documentDate: orig.documentDate, narration: `Reversal: ${r.reason}`.slice(0, 500),
    source: r.source ?? { context: 'core', docType: 'reversal', docId: entryId }, idempotencyKey: `reversal:${entryId}`, reversesEntryId: entryId,
    lines: orig.lines.map((l) => ({ accountId: l.accountId, partyId: l.partyId, debit: dbPaise(l.credit), credit: dbPaise(l.debit), note: l.note })),
  });
  return { original: orig, reversal: rev, pairs: orig.lines.map((l, i) => ({ original: l, reversal: rev.lines[i] })) };
}

// ------------------------------------------------------------------ reads
export async function trialBalance(x: Ctx, asOf?: string) {
  const { rows } = await x.c.query(
    `SELECT a.account_id, a.code, a.name, a.nature, coalesce(sum(l.debit), 0) AS dr, coalesce(sum(l.credit), 0) AS cr
       FROM core.account a
       LEFT JOIN core.journal_line l ON l.company_id = a.company_id AND l.account_id = a.account_id
       LEFT JOIN core.journal_entry e ON e.entry_id = l.entry_id
      WHERE a.company_id = $1 AND (l.line_id IS NULL OR $2::date IS NULL OR e.posting_date <= $2::date)
      GROUP BY a.account_id, a.code, a.name, a.nature ORDER BY a.code`, [x.companyId, asOf ?? null]);
  const accounts = rows
    .map((r) => ({ accountId: r.account_id, code: r.code, name: r.name, nature: r.nature, dr: dbPaise(r.dr), cr: dbPaise(r.cr) }))
    .filter((r) => r.dr !== 0 || r.cr !== 0)
    .map((r) => ({ ...r, debit: money(r.dr > r.cr ? r.dr - r.cr : 0), credit: money(r.cr > r.dr ? r.cr - r.dr : 0) }));
  const td = accounts.reduce((t, r) => t + (r.dr > r.cr ? r.dr - r.cr : 0), 0);
  const tc = accounts.reduce((t, r) => t + (r.cr > r.dr ? r.cr - r.dr : 0), 0);
  return { asOf: asOf ?? null, accounts: accounts.map(({ dr: _d, cr: _c, ...rest }) => rest), totalDebit: money(td), totalCredit: money(tc) };
}

/** A party's balance on one control account (debit positive), in paise and as text. */
export async function partyBalance(x: Ctx, partyId: string, accountId: string) {
  const { rows } = await x.c.query(
    `SELECT coalesce(sum(debit), 0) - coalesce(sum(credit), 0) AS bal FROM core.journal_line WHERE company_id = $1 AND party_id = $2 AND account_id = $3`,
    [x.companyId, partyId, accountId]);
  const p = dbPaise(rows[0].bal);
  return { partyId, accountId, balancePaise: p, balance: money(p) };
}
