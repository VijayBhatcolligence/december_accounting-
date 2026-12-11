// F6 Receipt and F7 Journal as the engine's manual journal (be_flow calls 23-25). Nothing is kept here.
//   EV-004 advance by NEFT: Receipt, Account HDFC Bank, Cr Advance From Customers - Ganesh (both ordinary ledgers): posts.
//   EV-005 advance adjusted: Journal, Dr Advance / Cr Ganesh. Ganesh is the customer, i.e. Trade Receivables (control) with
//   the party; the engine takes no manual journal on a control account (manual_journal_not_allowed), so it is refused there
//   and shown as a gap. We do not work around it. (Banking receipts, be_flow 84-97, are step S5.)
// A manual journal has no event and no source_key: it is sent with an Idempotency-Key header (a UUID), source "manual".
// The screen sends its own idempotencyKey once per voucher (a retry posts once). Without one a new key is made: two vouchers
// with the same lines are two vouchers, so the key is never worked out from the content.
import { randomUUID } from 'node:crypto';
import { SOURCE_APP } from '../../config';
import { AppError } from '../../shared/errors';
import { autoApprover, ctx, who } from './context';
import { engine, type EngineLine } from './engine_client';
import { receivables } from './reports';

export type JournalLine = { side: 'Dr' | 'Cr'; ledgerCode?: string; debtorAccountId?: string; amount: number; bills?: { type: string; name?: string; amount: number }[] };
export type JournalInput = { type: 'receipt' | 'journal'; date: string; voucherNo?: string; narration?: string; lines: JournalLine[]; bankAllocations?: unknown[]; idempotencyKey?: string };

const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

export async function postJournal(companyId: string | undefined, input: JournalInput, user: unknown) {
  const approvedBy = autoApprover(input.type === 'receipt' ? 'The Receipt' : 'The Journal');
  const c = await ctx(companyId, input.date);
  const accounts = await engine.accounts(c.book.book_id);
  const tr = receivables(accounts);
  const lines: EngineLine[] = input.lines.filter((l) => l.amount > 0).map((l, i) => {
    const side = l.side === 'Dr' ? 'debit' : 'credit';
    if (l.debtorAccountId) {
      if (!tr) throw new AppError('NO_RECEIVABLES', 'The engine has no Trade Receivables account', 409, undefined, 'engine');
      const b = l.bills?.[0];
      // Tally's bill-wise line (Agst Ref SI/26-27/0420, New Ref, Advance) goes as the line's bill; On Account has none
      return { account_id: tr.account_id, side, amount: money(l.amount), subledger_party_id: l.debtorAccountId, counterparty_id: l.debtorAccountId, bill: b && b.type !== 'on_account' && b.name ? { reference: b.name, own_date: input.date } : null };
    }
    const a = accounts.find((x) => x.account_id === l.ledgerCode);
    if (!a) throw new AppError('NO_SUCH_LEDGER', `Line ${i + 1}: pick a ledger`, 400, `lines.${i}`);
    return { account_id: a.account_id, side, amount: money(l.amount) };
  });
  if (lines.length < 2) throw new AppError('NO_LINES', 'A voucher needs a debit and a credit line', 400, 'lines');
  const dr = lines.filter((l) => l.side === 'debit').reduce((s, l) => s + Number(l.amount), 0), cr = lines.filter((l) => l.side === 'credit').reduce((s, l) => s + Number(l.amount), 0);
  if (Math.abs(dr - cr) > 0.001) throw new AppError('UNBALANCED', `Debit ${money(dr)} and credit ${money(cr)} differ`, 400, 'lines');
  const header = {
    book_id: c.book.book_id, entry_date: input.date, source: 'manual', source_app: SOURCE_APP,
    source_doc_type: input.type, source_doc_no: input.voucherNo || null, made_by: who(user), approved_by: approvedBy, narration: input.narration || null,
  };
  const key = input.idempotencyKey ?? randomUUID();
  const sent = { route: 'POST /accounting-core/entries', headers: { 'Idempotency-Key': key }, body: { header, lines } };
  const a = await engine.post({ header, lines }, key);
  if (a.status >= 300) {
    throw new AppError(`ENGINE_${(a.code ?? String(a.status)).toUpperCase()}`, `The engine refused the ${input.type === 'receipt' ? 'Receipt' : 'Journal'}: ${a.reason ?? a.status}`, 409, undefined, 'engine');
  }
  return {
    no: input.voucherNo || a.body.journal_entry_id.slice(0, 8), stage: 'posted', entry: a.body, sent,
    notSaved: [...(input.voucherNo ? [] : ['Voucher No. (the engine keeps no receipt or journal series: E7)']), ...(input.bankAllocations?.length ? ['Bank Allocations (transaction type, instrument no./date: no place in the engine)'] : [])],
  };
}
