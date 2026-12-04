// KERNEL · the journal. The ONLY way money reaches the books: postEntry(). Every module that posts calls it, in its own
// transaction. The same rules run here (clear messages, before writing) and in the database at COMMIT (migration 0002),
// so a bug here can never leave an unbalanced or misdirected entry behind.
import { WORKSPACE as WS } from '../../config';
import { insert, type Tx } from '../../db/pool';
import { AppError } from '../../shared/errors';
import { sum, toPaise } from '../../shared/money';
import type { CompanyCtx } from '../company/company.service';

export interface EntryLine {
  ledgerCode: string;
  debtorAccountId?: string | null;
  debit: number;
  credit: number;
}

export interface EntryInput {
  date: string;
  voucherType: 'sales' | 'payment' | 'receipt' | 'contra' | 'journal' | 'purchase' | 'opening';
  sourceDocumentId?: string;
  sourceRef?: string;
  narration?: string;
  postedBy: string; // contact id
  reverses?: string; // the entry this one reverses (Tally's Alter or Cancel of a posted voucher)
  lines: EntryLine[];
}

/** The rules as data: the list of problems, empty when the entry may be posted. Pure, so it is tested without a database. */
export function entryProblems(lines: EntryLine[], ledgers: Map<string, { isGroup: boolean; accountType: string | null; name: string }>) {
  const p: { code: string; message: string }[] = [];
  if (lines.length < 2) p.push({ code: 'ENTRY_TOO_SHORT', message: 'An entry needs at least two lines' });
  lines.forEach((l, i) => {
    const n = i + 1;
    if (l.debit < 0 || l.credit < 0) p.push({ code: 'AMOUNT_NOT_VALID', message: `Line ${n}: amounts cannot be negative` });
    if ((toPaise(l.debit) > 0) === (toPaise(l.credit) > 0)) p.push({ code: 'AMOUNT_NOT_VALID', message: `Line ${n}: a line is either a debit or a credit` });
    const led = ledgers.get(l.ledgerCode);
    if (!led) p.push({ code: 'LEDGER_NOT_FOUND', message: `Line ${n}: no ledger ${l.ledgerCode}` });
    else {
      if (led.isGroup) p.push({ code: 'POSTED_TO_A_GROUP', message: `Line ${n}: "${led.name}" is a group` });
      if ((led.accountType === 'receivable') !== !!l.debtorAccountId)
        p.push({ code: 'SUBLEDGER_MISMATCH', message: `Line ${n}: "${led.name}" ${led.accountType === 'receivable' ? 'needs a customer' : 'takes no customer'}` });
    }
  });
  const dr = sum(lines.map((l) => l.debit));
  const cr = sum(lines.map((l) => l.credit));
  if (toPaise(dr) !== toPaise(cr)) p.push({ code: 'ENTRY_NOT_BALANCED', message: `Debits ${dr} and credits ${cr} differ` });
  return p;
}

export async function openFiscalYear(c: Tx, co: CompanyCtx, date: string) {
  const { rows } = await c.query(
    `SELECT fiscal_year_id, label, is_closed FROM fin.fiscal_year WHERE workspace_id = $1 AND operated_party_id = $2 AND $3::date BETWEEN start_date AND end_date`,
    [WS, co.operatedPartyId, date],
  );
  if (!rows.length) throw new AppError('NO_FINANCIAL_YEAR', `No financial year holds ${date}`, 409, 'date');
  if (rows[0].is_closed) throw new AppError('FINANCIAL_YEAR_CLOSED', `${rows[0].label} is closed`, 409, 'date');
  if (date < co.booksFrom) throw new AppError('BEFORE_BOOKS_BEGIN', `The books begin on ${co.booksFrom}`, 409, 'date');
  return rows[0].fiscal_year_id as string;
}

export async function postEntry(c: Tx, co: CompanyCtx, e: EntryInput) {
  if (!co.branch) throw new AppError('NO_GST_REGISTRATION', 'Set up GST first (F11): every entry is kept under the GSTIN that made it', 409);
  const fy = await openFiscalYear(c, co, e.date);
  const codes = [...new Set(e.lines.map((l) => l.ledgerCode))];
  const { rows } = await c.query('SELECT account_code, display_name, is_group, account_type FROM fin.ledger_account WHERE account_code = ANY($1)', [codes]);
  const ledgers = new Map(rows.map((r) => [r.account_code as string, { isGroup: r.is_group as boolean, accountType: r.account_type as string | null, name: r.display_name as string }]));
  const problems = entryProblems(e.lines, ledgers);
  if (problems.length) throw new AppError(problems[0].code, problems.map((x) => x.message).join('; '), 409);

  const je = await insert(c, 'fin.journal_entry', {
    workspace_id: WS, operated_party_id: co.operatedPartyId, fiscal_year_id: fy, branch_id: co.branch.branchId, posting_date: e.date,
    voucher_type: e.voucherType, source_document_id: e.sourceDocumentId ?? null, source_ref_no: e.sourceRef ?? null, reverses_journal_entry_id: e.reverses ?? null, narration: e.narration ?? null,
    posted_by_contact_id: e.postedBy,
  });
  let n = 0;
  for (const l of e.lines)
    await insert(c, 'fin.journal_line', {
      workspace_id: WS, journal_entry_id: je.journal_entry_id, line_no: ++n, ledger_account_code: l.ledgerCode, debtor_account_id: l.debtorAccountId ?? null,
      branch_id: co.branch.branchId, debit: l.debit, credit: l.credit,
    });
  return je.journal_entry_id as string;
}

/** The mirror of a posted entry (every debit a credit), on the same date: the books lose its effect, the record stays. */
export async function reverseEntry(c: Tx, co: CompanyCtx, journalEntryId: string, postedBy: string, narration: string) {
  const je = (await c.query('SELECT * FROM fin.journal_entry WHERE workspace_id = $1 AND journal_entry_id = $2', [WS, journalEntryId])).rows[0];
  if (!je) throw new AppError('ENTRY_NOT_FOUND', 'No such entry', 404);
  const lines = (await c.query('SELECT * FROM fin.journal_line WHERE journal_entry_id = $1 ORDER BY line_no', [journalEntryId])).rows;
  return postEntry(c, co, {
    date: je.posting_date, voucherType: je.voucher_type, sourceDocumentId: je.source_document_id ?? undefined, sourceRef: je.source_ref_no ?? undefined,
    narration, postedBy, reverses: journalEntryId,
    lines: lines.map((l) => ({ ledgerCode: l.ledger_account_code, debtorAccountId: l.debtor_account_id, debit: Number(l.credit), credit: Number(l.debit) })),
  });
}
