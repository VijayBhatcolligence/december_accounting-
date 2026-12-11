// Backend 1.2: our own backend (backend_own), through its neutral core API (Q-12). Step S1: the adapter exists so the switch
// can be built and tested; every screen operation answers 501 NOT_SAVED (side 'own') until own's Event 001 API is built
// (plan step 4) and this adapter maps to it (step S7). Honest, no invention: nothing here keeps data or reads Backend 1.1.
// Fixed reference lists (GST states, Tally's 28 groups) are served by routes.ts for both backends.
import { OWN_URL } from '../../config';
import { notSaved } from '../../shared/errors';
import type { Backend, FieldCapability } from '../types';
import { ownHealth } from './own_client';

const WHY = 'Backend 1.2 has no route for this yet (own builds Event 001 in plan step 4; this adapter maps it in step S7).';
const none = (what: string) => async (): Promise<never> => { throw notSaved(what, WHY, 'own'); };

const capabilities = (): FieldCapability[] => [
  { screen: 'all', field: 'every field', state: 'not_saved', side: 'own', reason: WHY },
];

export const ownBackend: Backend = {
  id: 'own',
  label: 'Backend 1.2 · our backend',
  parts: () => [{ side: 'own', name: 'backend_own (neutral core API)', url: OWN_URL || null, detail: 'database tally_own on 55441' }],
  double: () => false,
  health: async () => ({ own: await ownHealth() }),
  capabilities,
  engineStatus: async () => ({ configured: false, reason: 'Backend 1.2 is active: the engine is not used.' }),

  companies: none('The company list'),
  company: none('The company'),
  createCompany: none('The company'),
  companyGst: none('The GST registration'),
  saveCompanyGst: none('The GST registration'),
  features: none('F11 Company Features'),
  saveFeatures: none('F11 Company Features'),

  ledgers: none('The ledgers'),
  createLedger: none('The ledger'),
  createCustomer: none('The customer'),
  partyDetails: none('Party Details'),
  pendingBills: none('The pending bills'),
  pendingOrders: none('The pending orders'),
  partyLedger: none('The party ledger'),
  items: none('The stock items'),
  taxCodes: none('The tax codes'),
  createItem: none('The stock item'),
  units: none('The units'),
  createUnit: none('The unit'),
  numbering: none('The numbering'),
  saveNumbering: none('The numbering'),

  salesList: none('The sales vouchers'),
  salesNextNumber: none('The next number'),
  salesLastRate: none('The last rate'),
  salesPreview: none('The preview'),
  salesAccept: none('The sales voucher'),
  salesOptional: none('The Optional voucher'),
  salesGet: none('The sales voucher'),
  salesAlter: none('The alteration'),
  salesApprove: none('The approval'),
  salesReject: none('The rejection'),
  salesCancel: none('The cancellation'),

  deliveryNote: none('The Delivery Note'),
  journal: none('The voucher'),
  otherVoucher: async (_type, name) => { throw notSaved(name, WHY, 'own'); },
  invoicesOf: none("The party's invoices"),
  noteNextNumber: none('The next number'),
  notePreview: none('The preview'),
  noteAccept: none('The note'),

  dayBook: none('The Day Book'),
  trialBalance: none('The Trial Balance'),
  ledgerBalances: none('The balances'),
  laterReport: none('This report'),
};
