// Day Book, Trial Balance, Current balance and the party ledger: read from the engine; party names from P&C (Connection B).
// On hosted P&C (Q-21) a party's name cannot be read (F-shivaprasad-04): the row shows the party's id, and the answer's
// `missing` says why. Nothing is filled from the engine's own `pc`.
import { ENGINE_URL, ENGINE_WORKSPACE, SOURCE_APP } from '../../config';
import { AppError } from '../../shared/errors';
import { ctx } from './context';
import { engine, engineOn, type EngineAccount } from './engine_client';
import { PNC_GAPS, pnc } from './pnc_client';

const money = (v: string | number) => Number(v).toFixed(2);

function names(on: string) {
  const seen = new Map<string, string>();
  const missing = new Set<string>();
  const fn = async (id: string) => {
    if (!seen.has(id)) {
      seen.set(id, await pnc.party(id, on).then((p) => p.legal_name ?? id).catch((e: AppError) => {
        missing.add(e.code === 'PNC_NO_ROUTE' ? `Party names (P&C, ${PNC_GAPS.customer}): ids shown` : `Party ${id}: ${e.code}`);
        return id;
      }));
    }
    return seen.get(id)!;
  };
  return Object.assign(fn, { missing: () => [...missing] });
}

/** The customer control account (Trade Receivables). f98e5ac has two party control accounts (be_flow 1: Trade Receivables and
 *  Advance from Customers), so it is picked by name, then by being the first one. */
export const receivables = (accounts: EngineAccount[]) =>
  accounts.find((a) => a.control && a.subledger_type === 'party' && /receivable/i.test(a.name)) ?? accounts.find((a) => a.control && a.subledger_type === 'party');

/** Tally's Day Book. The list gives each entry's total only (E10), so each entry is read once. */
export async function dayBook(companyId: string | undefined, from: string, to: string) {
  const c = await ctx(companyId, to);
  const [accounts, page, docs] = await Promise.all([
    engine.accounts(c.book.book_id), engine.dayBook(c.book.book_id, { from, to, limit: 200 }),
    engine.documents({ book_id: c.book.book_id, limit: 200 }).then((r) => r.documents).catch(() => []),
  ]);
  const party = names(to);
  const accName = (id: string) => accounts.find((a) => a.account_id === id)?.name ?? id;
  const rows = [];
  for (const e of page.entries) {
    const full = await engine.entry(e.journal_entry_id);
    const control = full.lines.find((l) => accounts.find((a) => a.account_id === l.account_id)?.control && (l.subledger_party_id || l.counterparty_id));
    const main = control ?? full.lines[0];
    const pid = control ? (control.subledger_party_id ?? control.counterparty_id) : null;
    const doc = docs.find((d) => d.journal_entry_id === e.journal_entry_id || d.reversal_entry_id === e.journal_entry_id);
    rows.push({
      id: e.journal_entry_id, date: e.entry_date, voucherType: e.reverses_entry_id ? 'Reversal' : e.source_doc_type === 'invoice' ? 'Sales' : (e.source_doc_type ?? e.event_type ?? ''),
      voucherNo: e.source_doc_no, narration: e.narration, particulars: pid ? await party(pid) : accName(main.account_id),
      debit: main.side === 'debit' ? money(main.amount) : null, credit: main.side === 'credit' ? money(main.amount) : null,
      cancelled: !!e.reversed, documentId: doc?.document_id ?? null, documentStatus: doc?.status ?? null, ours: e.source_app === SOURCE_APP,
      lines: full.lines.map((l) => ({ account: accName(l.account_id), side: l.side, amount: money(l.amount) })),
    });
  }
  return { entries: rows, nextCursor: page.next_cursor, from: 'GET /accounting-core/books/{id}/entries, then GET /accounting-core/entries/{id} each', missing: party.missing() };
}

/** Trial Balance. Tally lists Sundry Debtors' parties under it: counterparty-totals (E11), named from P&C. */
export async function trialBalance(companyId: string | undefined, asOf: string) {
  const c = await ctx(companyId, asOf);
  const [tb, accounts] = await Promise.all([engine.trialBalance(c.book.book_id, asOf), engine.accounts(c.book.book_id)]);
  const party = names(asOf);
  const rows = [];
  for (const r of tb.rows) {
    const ctl = accounts.find((a) => a.account_id === r.account_id && a.control && a.subledger_type === 'party');
    if (!ctl) { rows.push(r); continue; }
    const split = await engine.counterpartyTotals(c.book.book_id, ctl.account_id, asOf).catch(() => null);
    const parties = [];
    for (const t of split?.totals ?? []) parties.push({ name: await party(t.counterparty_id), debit: t.side === 'debit' ? t.amount : null, credit: t.side === 'credit' ? t.amount : null });
    rows.push({ ...r, parties });
  }
  return { asOf, ...tb, rows, from: 'GET /accounting-core/books/{id}/trial-balance, counterparty-totals', missing: party.missing() };
}

/** Tally's "Current balance" under the party and the ledgers: the trial balance by name, the party from its ledger. */
export async function ledgerBalances(companyId: string | undefined, asOf: string, partyId?: string) {
  const c = await ctx(companyId, asOf);
  const [tb, accounts] = await Promise.all([engine.trialBalance(c.book.book_id, asOf), engine.accounts(c.book.book_id)]);
  const out: Record<string, { balance: number; from: string }> = {};
  for (const r of tb.rows) out[r.account_id] = out[r.name] = { balance: Number(r.debit ?? 0) - Number(r.credit ?? 0), from: 'trial-balance' };
  const tr = receivables(accounts);
  if (partyId && tr) {
    const l = await engine.partyLedger(c.book.book_id, { account_id: tr.account_id, party_id: partyId, to: asOf });
    out[partyId] = { balance: (l.closing_side === 'credit' ? -1 : 1) * Number(l.closing ?? 0), from: 'party-ledger' };
  }
  return out;
}

export async function partyLedger(companyId: string | undefined, partyId: string) {
  const c = await ctx(companyId);
  const tr = receivables(await engine.accounts(c.book.book_id));
  if (!tr) throw new AppError('ENGINE_NO_CONTROL_ACCOUNT', 'The engine book has no customer control account (Trade Receivables)', 409, undefined, 'engine');
  const [ledger, open] = await Promise.all([engine.partyLedger(c.book.book_id, { account_id: tr.account_id, party_id: partyId }), engine.openItems(c.book.book_id, partyId)]);
  return { account: tr.name, ledger, openItems: open.items };
}

export async function status() {
  if (!engineOn()) return { configured: false, reason: 'ENGINE_URL is empty: set it, or ENGINE_STANDIN=on for the test double' };
  try {
    const books = await engine.books();
    const fr = await engine.fieldReport().catch(() => null);
    return { configured: true, reachable: true, url: ENGINE_URL, workspace: ENGINE_WORKSPACE, books: books.map((b) => ({ book_id: b.book_id, name: b.name })), unknownFieldsWeSent: fr ? fr.rows.filter((r) => r.source_app === SOURCE_APP) : 'field report not reachable' };
  } catch (e) {
    return { configured: true, reachable: false, url: ENGINE_URL, problem: (e as AppError).code, reason: (e as Error).message };
  }
}
