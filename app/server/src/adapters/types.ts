// The one interface both backends answer (team/contracts/backend_switch.md §3; the shapes: team/contracts/screen_api.md).
// routes.ts calls only this; the screens never know which backend answered. An adapter never keeps data, never reads the
// other backend, never builds an entry of its own (the entry shown is the backend's preview).
import type { BackendId } from '../config';
import type { Side } from '../shared/errors';

export type User = unknown; // header X-User ('ae' maker, 'am' checker): self-declared until sign-in (Q-24)
export type Co = string | undefined; // header X-Company: the company id of the ACTIVE backend
type A = Promise<unknown>;

/** What happens to one screen field on this backend (L-04). */
export type FieldCapability = {
  screen: string; field: string;
  state: 'saved' | 'parked' | 'not_saved' | 'missing';
  side: Side; // who holds it, or who should
  reason?: string; // gap or feedback id, decision
};

export type Part = { side: Side; name: string; url: string | null; detail?: string };

export interface Backend {
  id: BackendId;
  label: string;
  parts(): Part[];
  double(): boolean; // true when any part is a TEST DOUBLE
  health(): A;
  capabilities(): FieldCapability[];
  engineStatus(): A;

  // Company and F11
  companies(on?: string): A;
  company(co: Co): A;
  createCompany(): A;
  companyGst(co: Co): A;
  saveCompanyGst(): A;
  features(co: Co): A;
  saveFeatures(co: Co, user: User, f: Record<string, boolean>): A;

  // Masters
  ledgers(co: Co): Promise<{ list: unknown[]; notServed: string[] }>;
  createLedger(co: Co, b: { name: string; groupCode: string } & Record<string, unknown>): A;
  createCustomer(b: { name?: string }): A;
  partyDetails(partyId: string, on: string): A;
  pendingBills(co: Co, partyId: string): A;
  pendingOrders(co: Co, partyId: string): A;
  partyLedger(co: Co, partyId: string): A;
  items(): A;
  taxCodes(): A;
  createItem(b: { name?: string }): A;
  units(): A;
  createUnit(): A;
  numbering(type: string): A;
  saveNumbering(type: string): A;

  // F8 Sales
  salesList(co: Co, stage?: string): A;
  salesNextNumber(co: Co, date: string): A;
  salesLastRate(): A;
  salesPreview(co: Co, b: SalesBody, user: User): A;
  salesAccept(co: Co, b: SalesBody, user: User): A;
  salesOptional(co: Co, b: SalesBody, user: User): A;
  salesGet(co: Co, id: string): A;
  salesAlter(co: Co, id: string, b: SalesBody, user: User, accept: boolean): A;
  salesApprove(co: Co, id: string, user: User): A;
  salesReject(co: Co, id: string): A;
  salesCancel(co: Co, id: string, reason: string, user: User): A;

  // Other vouchers
  deliveryNote(co: Co, b: DeliveryNoteBody, user: User): A;
  journal(co: Co, b: JournalBody, user: User): A;
  otherVoucher(type: string, name: string, waiting: string): A;
  invoicesOf(co: Co, partyId: string): A;
  noteNextNumber(co: Co, kind: NoteKind, date: string): A;
  notePreview(co: Co, kind: NoteKind, b: NoteBody, user: User): A;
  noteAccept(co: Co, kind: NoteKind, b: NoteBody, user: User): A;

  // Reports
  dayBook(co: Co, from: string, to: string): A;
  trialBalance(co: Co, asOf: string): A;
  ledgerBalances(co: Co, asOf: string, party?: string): A;
  laterReport(path: string): A;
}

export type NoteKind = 'credit_note' | 'debit_note';
export type SalesBody = {
  date: string; debtorAccountId: string; salesLedgerCode?: string; narration?: string; creditDays?: number | null; sourceKey?: string;
  items: { itemCode: string; qty: number; rate: number; discount?: number }[];
  ledgers?: { ledgerId: string; amount: number; taxCodeId?: string; sac?: string }[];
  details?: Record<string, unknown>;
};
export type DeliveryNoteBody = { date: string; voucherNo?: string; debtorAccountId: string; salesLedgerCode?: string; narration?: string; items?: { itemCode: string; qty: number; rate?: number }[]; details?: Record<string, unknown> };
export type JournalBody = { type: 'receipt' | 'journal'; date: string; voucherNo?: string; narration?: string; idempotencyKey?: string; lines: { side: 'Dr' | 'Cr'; ledgerCode?: string; debtorAccountId?: string; amount: number; bills?: { type: string; name?: string; amount: number }[] }[]; bankAllocations?: unknown[] };
export type NoteBody = {
  date: string; invoiceId: string; narration?: string; sourceKey?: string; ledgerId?: string; withGst?: boolean; reasonCode?: string; reasonText?: string;
  buyerDebitNoteNo?: string; creditDays?: number | null; items?: { againstLineId: string; qty: number; rate: number }[]; amount?: number; goodsBack?: boolean; details?: Record<string, unknown>;
};
