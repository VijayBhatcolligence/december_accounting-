// Which company a call is for, and its book, read fresh on every call. Nothing is kept.
//   P&C double (tests, ENGINE_STANDIN): the company is the P&C own company; its book is the engine's book for it.
//   Hosted P&C (Backend 1.1, Q-21): Shivaprasad's API has no route for our company (F-shivaprasad-03). The engine's book names
//   its own company (own_party_id: the engine's field) and the engine's tax registration holds our GSTIN (route T1, the
//   second home of "our GSTIN" in field_routing.md "two homes"). The P&C fields (legal name, PAN, address) stay MISSING with
//   their gap id: nothing is filled from the engine's own `pc`.
import { APPROVALS, AUTO_APPROVER, USERS } from '../../config';
import { AppError, notSaved } from '../../shared/errors';
import { engine, type EngineBook } from './engine_client';
import { PNC_GAPS, pnc, pncIsDouble, type PcParty } from './pnc_client';

export const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10); // India's calendar day

export const gstinOf = (p: PcParty) => p.identifiers.find((i) => i.scheme_code === 'IN_GST' && !i.until)?.value ?? null;
export const panOf = (p: PcParty) => p.identifiers.find((i) => i.scheme_code === 'IN_PAN')?.value ?? null;
export const stateOf = (p: PcParty) => gstinOf(p)?.slice(0, 2) ?? p.addresses.find((a) => a.gst_state_code)?.gst_state_code ?? null;

export type Ctx = {
  companyId: string; companyName: string | null; pan: string | null; ownGstin: string | null; ownState: string | null;
  book: EngineBook; on: string;
  from: { company: string; gstin: string; book: string };
  missing: string[]; // P&C fields the active P&C source cannot give, with their gap id
};

async function fromDouble(companyId: string | undefined, on: string): Promise<Ctx> {
  const own = await pnc.ownCompanies(on);
  const company = (companyId ? own.find((c) => c.party_id === companyId) : own[0]) ?? null;
  if (!company) throw new AppError('NO_SUCH_COMPANY', companyId ? `P&C has no own company ${companyId}` : 'P&C has no own company yet', companyId ? 400 : 404, undefined, 'pnc');
  const book = (await engine.books()).find((b) => b.own_party_id === company.party_id);
  if (!book) throw new AppError('ENGINE_NO_BOOK', `The engine has no book for ${company.legal_name}`, 409, undefined, 'engine');
  const gstin = gstinOf(company);
  return {
    companyId: company.party_id, companyName: company.legal_name, pan: panOf(company), ownGstin: gstin, ownState: stateOf(company), book, on,
    from: { company: 'P&C TEST DOUBLE: own-companies', gstin: 'P&C TEST DOUBLE: identifier IN_GST', book: 'GET /accounting-core/books' }, missing: [],
  };
}

async function fromHosted(companyId: string | undefined, on: string): Promise<Ctx> {
  const books = await engine.books();
  const book = (companyId ? books.find((b) => b.own_party_id === companyId) : books[0]) ?? null;
  if (!book) throw new AppError('NO_SUCH_COMPANY', companyId ? `The engine has no book for company ${companyId}` : 'The engine has no book yet', companyId ? 400 : 404, undefined, 'engine');
  const regs = await engine.taxRegistrations().catch(() => []);
  const reg = regs.find((r) => r.own_party_id === book.own_party_id && r.valid_from <= on && (!r.valid_until || r.valid_until >= on)) ?? null;
  const gap = PNC_GAPS.ownCompany;
  return {
    companyId: book.own_party_id, companyName: null, pan: null, ownGstin: reg?.tax_number ?? null, ownState: reg?.tax_number.slice(0, 2) ?? null, book, on,
    from: { company: `engine book (own_party_id); P&C company: no route (${gap})`, gstin: reg ? 'engine GET /accounting-tax/registrations (T1)' : 'none', book: 'GET /accounting-core/books' },
    missing: [`Company name (P&C, ${gap})`, `Mailing name (P&C, ${gap})`, `Address (P&C, ${gap})`, `PAN (P&C, ${gap})`, ...(reg ? [] : ['Our GSTIN (no engine tax registration on this date)'])],
  };
}

/** The company open on the screen (Tally's current company): the header X-Company names it; empty = the first one. */
export async function ctx(companyId: string | undefined, on = today()): Promise<Ctx> {
  return pncIsDouble() ? fromDouble(companyId, on) : fromHosted(companyId, on);
}

/** A document is acted on only from its own company (S-05): another book's document is "not found" here. */
export function sameBook(c: Ctx, d: { book_id: string }, what = 'Voucher') {
  if (d.book_id !== c.book.book_id) throw new AppError('NOT_FOUND', `${what} not found in this company`, 404);
}

/** The engine's name for the person working (header X-User: ae maker, am checker). Self-declared until sign-in (Q-24). */
export const who = (u: unknown) => (u === 'am' ? USERS.am : USERS.ae);

/** The approver recorded when nobody else approves (APPROVALS off): the company's auto-approve policy, never a person.
 *  With APPROVALS on, a step with no checker step of its own is refused: nobody is recorded as approving who did not act
 *  (S-04, Q-24). */
export function autoApprover(what: string): string {
  if (APPROVALS) throw notSaved(what, "with approvals on it needs the checker's own approval step, which is not built yet; nobody is recorded as approver who did not act (S-04, Q-24). Switch APPROVALS off, or wait for sign-in.");
  return AUTO_APPROVER;
}
