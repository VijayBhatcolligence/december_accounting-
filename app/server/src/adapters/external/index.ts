// Backend 1.1: Aryan's engine (Connection A, engine_client.ts) + Shivaprasad's P&C (Connection B, pnc_client.ts).
// The mapping of Tally's words lives in the files beside this one; this file only wires them to the Backend interface.
import { ENGINE_STANDIN, ENGINE_URL, ENGINE_WORKSPACE, PNC_URL } from '../../config';
import { notSaved } from '../../shared/errors';
import type { Backend, FieldCapability } from '../types';
import { today } from './context';
import { engineOn } from './engine_client';
import * as j from './journal';
import * as m from './masters';
import { deliveryNote } from './notes';
import * as cd from './notesCD';
import { PNC_GAPS, pnc, pncIsDouble } from './pnc_client';
import * as r from './reports';
import * as s from './sales';

/** What each Event 001 field does on Backend 1.1 (from team/contracts/field_routing.md; L-04). Fields not listed follow the map. */
function capabilities(): FieldCapability[] {
  const party = (screen: string, field: string, gap: string): FieldCapability => pncIsDouble()
    ? { screen, field, state: 'saved', side: 'pnc', reason: 'TEST DOUBLE only (not Backend 1.1, Q-21)' }
    : { screen, field, state: 'missing', side: 'pnc', reason: `no route in Shivaprasad's API (main 9f9e1a6): ${gap}` };
  const parked = (screen: string, field: string): FieldCapability => ({ screen, field, state: 'parked', side: 'engine', reason: "in the engine's details (Aryan's advice; Q-13 on 1.1)" });
  return [
    party('Company', 'Company name, mailing name, address, PAN', PNC_GAPS.ownCompany),
    { screen: 'Company', field: 'Our GSTIN and state', state: 'saved', side: 'engine', reason: pncIsDouble() ? 'TEST DOUBLE P&C' : 'engine tax registration (T1); P&C has no route (F-shivaprasad-03)' },
    party('Ledgers (Sundry Debtors)', 'The customer list', PNC_GAPS.customer),
    party('F8 Sales', 'Party A/c name (pick list)', PNC_GAPS.customer),
    party('F8 Sales · Party Details', 'Buyer, mailing name, address, state, GSTIN, PAN', PNC_GAPS.customer),
    { screen: 'F8 Sales · Party Details', field: 'GST Registration type', state: 'missing', side: 'pnc', reason: 'F-shivaprasad-02 (null in P&C)' },
    { screen: 'F8 Sales', field: 'Voucher No. (own series, start 420)', state: 'not_saved', side: 'engine', reason: 'the engine numbers on approve; start 420 refused for 2026-27 (F-aryan-01)' },
    { screen: 'F8 Sales', field: 'Date, items, quantity, rate, discount, Sales ledger, narration, due date', state: 'saved', side: 'engine' },
    parked('F8 Sales · Dispatch Details', 'Dispatch Doc No., through, destination, carrier, bill of lading, vehicle'),
    parked('F8 Sales · e-Way Bill', 'e-Way Bill No., mode, vehicle, transporter'),
    parked('F8 Sales · Order Details', 'Order No(s)., terms of payment, other references, terms of delivery'),
    parked('F8 Sales', 'Delivery Note No(s). typed on the invoice'),
    { screen: 'F8 Sales', field: 'Ship to (consignee)', state: 'parked', side: 'engine', reason: 'open: the engine has ship_to_party_id, P&C has no party read (Q-07, F-shivaprasad-05)' },
    { screen: 'Alt+F6 Credit Note', field: 'Ledger other than Sales Returns (EV-009 Discount Allowed)', state: 'not_saved', side: 'engine', reason: 'the engine takes no ledger on a credit note line (f98e5ac, extra 13-17): feedback for Aryan' },
    { screen: 'F11 Features', field: 'Set/Alter GST Rate details, Enable TDS', state: 'not_saved', side: 'app', reason: 'Tally layer: to agree (Bijay)' },
    { screen: 'F6 Receipt', field: 'Bank Allocations, Voucher No.', state: 'not_saved', side: 'engine', reason: 'no place in the engine yet (E7)' },
    { screen: 'Ledger', field: 'Under (group), GST details, mailing details, opening balance', state: 'not_saved', side: 'engine', reason: 'groups not mapped to Tally (J-029); others no place yet' },
  ];
}

export const externalBackend: Backend = {
  id: 'external',
  label: "Backend 1.1 · Aryan's engine + Shivaprasad's P&C",
  parts: () => [
    { side: 'engine', name: ENGINE_STANDIN ? "Aryan's engine: TEST DOUBLE" : "Aryan's engine", url: ENGINE_URL || null, detail: `workspace ${ENGINE_WORKSPACE}` },
    pncIsDouble()
      ? { side: 'pnc', name: 'P&C: TEST DOUBLE (not Backend 1.1, Q-21)', url: ENGINE_URL || null }
      : { side: 'pnc', name: "Shivaprasad's hosted P&C", url: PNC_URL || null, detail: 'no party routes at main 9f9e1a6 (F-shivaprasad-03, -04)' },
  ],
  double: () => ENGINE_STANDIN || pncIsDouble(),
  health: async () => ({ engine: await r.status(), pnc: await pnc.health() }),
  capabilities,
  engineStatus: () => r.status(),

  companies: (on) => m.companies(on),
  company: (co) => m.company(co),
  createCompany: async () => m.createCompany(),
  companyGst: async (co) => { const c = await m.company(co) as { branch: { gstin: string } | null; stateGstCode: string | null; from: { gstin: string } }; return { gstin: c.branch?.gstin ?? null, stateGstCode: c.stateGstCode, from: c.from.gstin }; },
  saveCompanyGst: async () => { throw notSaved('The GST registration', 'set up through the engine (E15); P&C holds the GSTIN (Shivaprasad).', 'engine'); },
  features: (co) => m.features(co),
  saveFeatures: (co, user, f) => m.saveFeatures(co, user, f),

  ledgers: (co) => m.ledgers(co),
  createLedger: (co, b) => m.createLedger(co, b),
  createCustomer: async (b) => m.createCustomer(b),
  partyDetails: (id, on) => m.partyDetails(id, on),
  pendingBills: (co, id) => s.pendingBills(co, id),
  pendingOrders: async () => [], // no sales orders in the engine yet (E19, E20)
  partyLedger: (co, id) => r.partyLedger(co, id),
  items: () => m.items(),
  taxCodes: () => m.taxCodes(),
  createItem: async (b) => m.createItem(b),
  units: () => m.units(),
  createUnit: async () => m.createUnit(),
  numbering: async () => ({ method: 'automatic', from: 'the engine numbers on approve (SI/26-27/0001…); our own series start 0420 is refused for 2026-27 (F-aryan-01)' }),
  saveNumbering: async () => { throw notSaved('The numbering', 'the engine sets number series through POST /accounting-billing/series; start 0420 for 2026-27 is refused (F-aryan-01).', 'engine'); },

  salesList: (co, stage) => s.list(co, stage),
  salesNextNumber: (co, date) => s.nextNumber(co, date),
  salesLastRate: async () => ({ rate: null, note: 'not read yet' }),
  salesPreview: (co, b, u) => s.previewOnly(co, b, u),
  salesAccept: (co, b, u) => s.accept(co, b, u),
  salesOptional: (co, b, u) => s.saveOptional(co, b, u),
  salesGet: (co, id) => s.get(co, id),
  salesAlter: (co, id, b, u, accept) => s.alter(co, id, b, u, accept),
  salesApprove: (co, id, u) => s.approveWaiting(co, id, u),
  salesReject: async () => { throw notSaved('The rejection', 'the engine has no reject for a draft; alter it or leave it as Optional.', 'engine'); },
  salesCancel: (co, id, reason, u) => s.cancel(co, id, reason, u),

  deliveryNote: (co, b, u) => deliveryNote(co, b, u),
  journal: (co, b, u) => j.postJournal(co, b, u),
  otherVoucher: async (_type, name, waiting) => { throw notSaved(name, waiting, 'engine'); },
  invoicesOf: (co, id) => cd.invoicesOf(co, id),
  noteNextNumber: (co, kind, date) => cd.nextNoteNumber(co, kind, date || today()),
  notePreview: (co, kind, b, u) => cd.previewNote(co, kind, b, u),
  noteAccept: (co, kind, b, u) => cd.acceptNote(co, kind, b, u),

  dayBook: (co, from, to) => r.dayBook(co, from, to),
  trialBalance: (co, asOf) => r.trialBalance(co, asOf),
  ledgerBalances: (co, asOf, party) => r.ledgerBalances(co, asOf, party),
  laterReport: async () => { throw notSaved('This report', 'a later event (P&L, groups: E5).', 'engine'); },
};

export const externalReady = () => engineOn();
