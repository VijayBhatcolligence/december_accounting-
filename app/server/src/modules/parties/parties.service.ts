// PARTIES · customers. Setup item SET-08. Tally: Create > Ledger under Sundry Debtors (state, registration type, GSTIN,
// bill-by-bill, credit period). Core: the T12 path the AE app built: a customer request (maker) → approval (checker, not
// the maker) → party + GSTIN + address (pc.*, as P&C's stand-in) + a customer account on the receivable ledger (fin.*).
import { randomUUID } from 'node:crypto';
import { WORKSPACE as WS } from '../../config';
import { insert, nextNumber, type Tx } from '../../db/pool';
import { todayLocal } from '../../shared/dates';
import { AppError, forbidden, notFound } from '../../shared/errors';
import { requireCompany, stateIso, type User } from '../company/company.service';
import { gstinCheckChar, gstinProblem, PAN_RE, panOfGstin, stateOfGstin } from '../../shared/gstin';
import { nameTaken } from '../chart/chart.service';

/** Tally Ledger Creation under Sundry Debtors (frame t_0376): every field on that screen. */
export interface CustomerInput {
  name: string; // Tally "Name" = the account's name (core)
  alias?: string; // Tally "(alias)" (ours)
  mailingName?: string; // Tally Mailing Details "Name" = the party's legal name (P&C, proposal P2)
  pan?: string; // Tally "PAN/IT No." (P&C)
  checkCreditDays?: boolean; // Tally "Check for credit days during voucher entry" (ours, Q8)
  stateGstCode: string;
  registrationType: 'regular' | 'unregistered';
  gstin?: string;
  addressLines: string[];
  locality?: string;
  pin?: string;
  billWise?: boolean;
  creditDays?: number;
}

const CATEGORY = 'DOMESTIC_B2B_REGULAR';

function check(input: CustomerInput) {
  const name = input.name.trim();
  if (!name) throw new AppError('MISSING_REQUIRED_DETAILS', 'Party name is required', 400, 'name');
  if (input.pin && !/^\d{6}$/.test(input.pin)) throw new AppError('PIN_NOT_VALID', 'PIN code has 6 digits', 400, 'pin');
  if ((input.creditDays ?? 0) < 0) throw new AppError('CREDIT_DAYS_NOT_VALID', 'Credit days cannot be negative', 400, 'creditDays');
  const pan = input.pan?.trim().toUpperCase() || undefined;
  if (pan && !PAN_RE.test(pan)) throw new AppError('PAN_NOT_VALID', 'PAN must look like AAPFG7315M', 400, 'pan');
  if (input.registrationType === 'regular') {
    const g = (input.gstin ?? '').trim().toUpperCase();
    const problem = gstinProblem(g);
    if (problem === 'format') throw new AppError('GSTIN_NOT_VALID', 'A Regular party needs a GSTIN like 29AAPFG7315M1ZQ', 400, 'gstin');
    if (problem === 'check_digit') throw new AppError('GSTIN_CHECK_DIGIT', `The last character of ${g} is not its check digit (should be ${gstinCheckChar(g.slice(0, 14))})`, 400, 'gstin');
    if (stateOfGstin(g) !== input.stateGstCode) throw new AppError('GSTIN_STATE_MISMATCH', `The GSTIN is from state ${stateOfGstin(g)}, not ${input.stateGstCode}`, 400, 'gstin');
    if (pan && panOfGstin(g) !== pan) throw new AppError('GSTIN_PAN_MISMATCH', `The GSTIN's PAN part (${panOfGstin(g)}) is not the PAN typed (${pan})`, 400, 'gstin');
  } else if (input.gstin) throw new AppError('GSTIN_FOR_UNREGISTERED', 'An unregistered party has no GSTIN', 400, 'gstin');
  const mailingName = input.mailingName?.trim() || name; // Tally fills the mailing name with the ledger name
  return { ...input, name, mailingName, pan, gstin: input.gstin?.trim().toUpperCase(), alias: input.alias?.trim() || undefined };
}

/** The maker submits the party ledger. Nothing is a customer until the checker approves it. */
export async function submitCustomer(c: Tx, user: User, raw: CustomerInput) {
  const co = await requireCompany(c);
  const input = check(raw);
  if (await nameTaken(c, input.name)) throw new AppError('LEDGER_NAME_TAKEN', `A ledger "${input.name}" already exists`, 409, 'name');
  if (input.gstin) {
    const dup = await c.query(
      `SELECT d.account_name FROM fin.debtor_tax_registration r JOIN pc.party_identifier i ON i.party_identifier_id = r.party_identifier_id
         JOIN fin.debtor_account d ON d.debtor_account_id = r.debtor_account_id WHERE d.workspace_id = $1 AND i.value = $2 AND r.until IS NULL`,
      [WS, input.gstin],
    );
    if (dup.rows.length) throw new AppError('ALREADY_OUR_CUSTOMER', `GSTIN ${input.gstin} is already the customer "${dup.rows[0].account_name}"`, 409, 'gstin');
  }
  const iso = await stateIso(c, input.stateGstCode);
  const addressLines = input.addressLines.map((x) => x.trim()).filter(Boolean);
  const n = await nextNumber(c, WS, co.operatedPartyId, 'customer_request');
  const req = await insert(c, 'fin.customer_request', {
    request_id: randomUUID(), workspace_id: WS, operated_party_id: co.operatedPartyId, stage: 'submitted',
    paper_form_number: `TALLY-LEDGER-${String(n).padStart(4, '0')}`, handed_over_by_contact_id: user.contactId,
    customer_name: input.name, legal_name: input.mailingName, debtor_category_code: CATEGORY,
    customer_type_code: input.registrationType === 'regular' ? 'b2b' : 'b2c', resident_status: 'resident', account_name: input.name,
    gst_registered: input.registrationType === 'regular', gstin: input.gstin ?? null, gst_registration_type: input.registrationType === 'regular' ? 'regular' : null,
    gst_registration_count: input.registrationType === 'regular' ? 1 : null, billing_gstin: input.gstin ?? null, pan: input.pan ?? (input.gstin ? panOfGstin(input.gstin) : null),
    address_lines: addressLines.length ? addressLines : null, locality: input.locality?.trim() || null, administrative_area_code: iso, postal_code: input.pin ?? null, country_code: 'IN',
    credit_or_cash: (input.creditDays ?? 0) > 0 ? 'credit' : 'cash', credit_days: input.creditDays ?? 0, payment_terms_code: 'NET',
    bill_wise_tracking: input.billWise ?? true, currency_code: 'INR', e_invoice_applicable: 'no', tcs_applicability_confirmed: 'not_applicable',
    po_reference_rule: 'none', invoice_delivery_channel: 'email', created_by_contact_id: user.contactId,
    submitted_by_contact_id: user.contactId, submitted_at: new Date(), submission_number: 1,
    remarks: 'Created as a party ledger under Sundry Debtors (Tally maker)',
  });
  await history(c, req.request_id as string, 1, 'submit', user.contactId, { ...req, tally: { alias: input.alias ?? null, checkCreditDays: input.checkCreditDays ?? null } });
  return { requestId: req.request_id as string, stage: 'submitted', name: input.name };
}

async function history(c: Tx, requestId: string, version: number, operation: string, by: string, snapshot: unknown, reason?: string) {
  await insert(c, 'fin.customer_request_history', {
    history_id: randomUUID(), workspace_id: WS, request_id: requestId, version_number: version, operation, performer_contact_id: by,
    reason: reason ?? null, row_snapshot: JSON.stringify(snapshot),
  });
}

/** The checker approves: one transaction opens the party, its GSTIN, its address and the customer account. */
export async function approveCustomer(c: Tx, user: User, requestId: string) {
  const co = await requireCompany(c);
  if (user.role !== 'checker') throw forbidden('Only the Accounts Manager approves a new customer');
  const { rows } = await c.query('SELECT * FROM fin.customer_request WHERE workspace_id = $1 AND request_id = $2 FOR UPDATE', [WS, requestId]);
  const r = rows[0];
  if (!r) throw notFound('Customer request');
  if (r.stage !== 'submitted') throw new AppError('NOT_WAITING', `This request is ${r.stage}, not waiting for approval`, 409);
  if (r.submitted_by_contact_id === user.contactId) throw new AppError('MAKER_MAY_NOT_DECIDE', 'The person who submitted it cannot approve it', 409);
  if (await nameTaken(c, r.account_name)) throw new AppError('LEDGER_NAME_TAKEN', `A ledger "${r.account_name}" already exists`, 409);

  const tallyOnly = (await c.query(`SELECT row_snapshot FROM fin.customer_request_history WHERE request_id = $1 AND operation = 'submit' ORDER BY version_number DESC LIMIT 1`, [requestId])).rows[0]?.row_snapshot?.tally ?? {};
  const partyId = randomUUID();
  await insert(c, 'pc.private_anchor', { anchor_id: partyId, workspace_id: WS, anchor_kind: 'organization', created_at: new Date() });
  await insert(c, 'pc.party', { party_id: partyId, workspace_id: WS, party_kind: 'organization', legal_name: r.legal_name });
  const loc = await insert(c, 'pc.business_location', {
    business_location_id: randomUUID(), workspace_id: WS, party_id: partyId, display_name: 'Billing address', address_lines: r.address_lines,
    locality: r.locality, administrative_area_code: r.administrative_area_code, postal_code: r.postal_code, country_code: 'IN',
  });
  // P&C: what the party is to us = customer OF our operated party (P&C 003). Since: not known (Tally does not ask).
  const standing = await insert(c, 'pc.party_standing', {
    party_standing_id: randomUUID(), workspace_id: WS, party_id: partyId, operated_party_id: co.operatedPartyId, standing_type_code: 'customer',
  });
  const n = await nextNumber(c, WS, co.operatedPartyId, 'customer');
  const today = todayLocal();
  const acc = await insert(c, 'fin.debtor_account', {
    debtor_account_id: randomUUID(), workspace_id: WS, operated_party_id: co.operatedPartyId, party_id: partyId, party_standing_id: standing.party_standing_id, opened_from_request_id: requestId,
    customer_code: `C-${String(n).padStart(4, '0')}`, account_name: r.account_name, debtor_category_code: r.debtor_category_code,
    ledger_account_code: (await c.query('SELECT ledger_account_code FROM fin.debtor_category WHERE debtor_category_code = $1', [r.debtor_category_code])).rows[0].ledger_account_code,
    customer_type_code: r.customer_type_code, resident_status: r.resident_status, e_invoice_applicable: r.e_invoice_applicable,
    tcs_applicability_confirmed: r.tcs_applicability_confirmed, credit_or_cash: r.credit_or_cash, payment_terms_code: r.payment_terms_code,
    credit_days: r.credit_days, check_credit_days: tallyOnly.checkCreditDays ?? null, bill_wise_tracking: r.bill_wise_tracking, po_reference_rule: r.po_reference_rule,
    invoice_delivery_channel: r.invoice_delivery_channel, opened_at: new Date(), remarks: r.remarks,
  });
  let registrationId: string | null = null;
  if (r.gstin) {
    // P&C: GSTIN scoped to its state; its status was not shown in Tally → standing not known (NULL). PAN: scope IN, no standing.
    const gst = await insert(c, 'pc.party_identifier', { party_identifier_id: randomUUID(), workspace_id: WS, party_id: partyId, scheme_code: 'IN_GST', jurisdiction_scope_code: r.administrative_area_code, value: r.gstin, standing_code: null });
    const reg = await insert(c, 'fin.debtor_tax_registration', {
      debtor_tax_registration_id: randomUUID(), workspace_id: WS, debtor_account_id: acc.debtor_account_id, party_identifier_id: gst.party_identifier_id,
      registration_type: 'regular', is_default: true, since: null,
    });
    registrationId = reg.debtor_tax_registration_id as string;
  }
  if (r.pan)
    await insert(c, 'pc.party_identifier', { party_identifier_id: randomUUID(), workspace_id: WS, party_id: partyId, scheme_code: 'IN_PAN', jurisdiction_scope_code: 'IN', value: r.pan, standing_code: null });
  await insert(c, 'fin.debtor_location', {
    debtor_location_id: randomUUID(), workspace_id: WS, debtor_account_id: acc.debtor_account_id, business_location_id: loc.business_location_id,
    usage: 'bill_to', debtor_tax_registration_id: registrationId, is_primary: true, since: today,
  });
  // Tally's alias is a screen name only; blank in Tally = not known = no row.
  if (tallyOnly.alias?.trim()) await insert(c, 'tally.customer_profile', { workspace_id: WS, debtor_account_id: acc.debtor_account_id, alias: tallyOnly.alias.trim() });
  await insert(c, 'fin.customer_request_approval', {
    approval_id: randomUUID(), workspace_id: WS, request_id: requestId, submission_number: r.submission_number, approval_part_code: 'accounts',
    approver_role_code: 'accounts_manager', approver_contact_id: user.contactId, outcome: 'approved', decided_at: new Date(),
  });
  await c.query(
    `UPDATE fin.customer_request SET stage = 'active', party_id = $3, debtor_account_id = $4, activated_at = now(), version_number = version_number + 1, updated_at = now()
      WHERE workspace_id = $1 AND request_id = $2`,
    [WS, requestId, partyId, acc.debtor_account_id],
  );
  await history(c, requestId, r.version_number + 1, 'approve', user.contactId, { stage: 'active', debtor_account_id: acc.debtor_account_id });
  await insert(c, 'fin.debtor_account_history', {
    history_id: randomUUID(), workspace_id: WS, debtor_account_id: acc.debtor_account_id, version_number: 1, operation: 'open', performer_contact_id: user.contactId,
    row_snapshot: JSON.stringify(acc),
  });
  await insert(c, 'fin.outbox', {
    event_id: randomUUID(), workspace_id: WS, event_type: 'customer.account.opened', aggregate_type: 'debtor_account', aggregate_id: acc.debtor_account_id,
    payload: JSON.stringify({ customerCode: acc.customer_code, name: acc.account_name, gstin: r.gstin }), occurred_at: new Date(),
  });
  return { debtorAccountId: acc.debtor_account_id as string, customerCode: acc.customer_code as string, name: acc.account_name as string };
}

export async function rejectCustomer(c: Tx, user: User, requestId: string, reason: string) {
  if (user.role !== 'checker') throw forbidden('Only the Accounts Manager decides on a new customer');
  if (!reason?.trim()) throw new AppError('NO_REASON_GIVEN', 'Say why it is sent back', 400, 'reason');
  const { rows } = await c.query('SELECT * FROM fin.customer_request WHERE workspace_id = $1 AND request_id = $2 FOR UPDATE', [WS, requestId]);
  if (!rows[0]) throw notFound('Customer request');
  if (rows[0].stage !== 'submitted') throw new AppError('NOT_WAITING', `This request is ${rows[0].stage}`, 409);
  await c.query(`UPDATE fin.customer_request SET stage = 'returned', return_reason = $3, version_number = version_number + 1, updated_at = now() WHERE workspace_id = $1 AND request_id = $2`, [WS, requestId, reason]);
  await history(c, requestId, rows[0].version_number + 1, 'return', user.contactId, { stage: 'returned' }, reason);
  return { requestId, stage: 'returned' };
}

export async function listCustomerRequests(c: Tx, stage?: string) {
  const { rows } = await c.query(
    `SELECT request_id, stage, account_name, gstin, credit_days, submitted_at, return_reason FROM fin.customer_request
      WHERE workspace_id = $1 AND ($2::text IS NULL OR stage = $2) ORDER BY submitted_at DESC NULLS LAST`,
    [WS, stage ?? null],
  );
  return rows;
}

/** A customer account with what a voucher needs: its ledger, its state (from the default GSTIN, else its address) and terms. */
export async function getCustomer(c: Tx, debtorAccountId: string) {
  const { rows } = await c.query(
    `SELECT d.debtor_account_id, d.account_name, d.customer_code, d.ledger_account_code, d.credit_days, d.closed_at, d.sales_blocked, d.posting_blocked,
            i.value AS gstin, s.gst_code AS address_state
       FROM fin.debtor_account d
       LEFT JOIN fin.debtor_tax_registration r ON r.debtor_account_id = d.debtor_account_id AND r.is_default AND r.until IS NULL
       LEFT JOIN pc.party_identifier i ON i.party_identifier_id = r.party_identifier_id
       LEFT JOIN fin.debtor_location l ON l.debtor_account_id = d.debtor_account_id AND l.usage = 'bill_to' AND l.is_primary AND l.until IS NULL
       LEFT JOIN pc.business_location b ON b.business_location_id = l.business_location_id
       LEFT JOIN fin.gst_state_code s ON s.iso_3166_2 = b.administrative_area_code
      WHERE d.workspace_id = $1 AND d.debtor_account_id = $2`,
    [WS, debtorAccountId],
  );
  const r = rows[0];
  if (!r) throw notFound('Customer');
  return {
    debtorAccountId: r.debtor_account_id as string, name: r.account_name as string, code: r.customer_code as string, ledgerCode: r.ledger_account_code as string,
    creditDays: (r.credit_days as number | null) ?? 0, gstin: (r.gstin as string | null) ?? null,
    stateGstCode: (r.gstin ? String(r.gstin).slice(0, 2) : r.address_state) as string | null,
    usable: !r.closed_at && !r.sales_blocked && !r.posting_blocked,
  };
}

/** Correct a customer's GSTIN and PAN (Tally: Alter > Ledger, the two fields only). A correction of a wrong value, so the
 *  P&C identifiers change in place; vouchers already saved keep the Party Details they copied (Tally does the same).
 *  First use, 7-Dec-2026: Ganesh Engineering to P&C's shared sample values (Shivaprasad, Cliq 7-Dec). */
export async function correctCustomerTaxIds(c: Tx, debtorAccountId: string, input: { gstin: string; pan: string }) {
  await requireCompany(c);
  const gstin = input.gstin.trim().toUpperCase();
  const pan = input.pan.trim().toUpperCase();
  const problem = gstinProblem(gstin);
  if (problem === 'format') throw new AppError('GSTIN_NOT_VALID', 'GSTIN must look like 29AAECG0000G1Z8', 400, 'gstin');
  if (problem === 'check_digit') throw new AppError('GSTIN_CHECK_DIGIT', `The last character of ${gstin} is not its check digit (should be ${gstinCheckChar(gstin.slice(0, 14))})`, 400, 'gstin');
  if (!PAN_RE.test(pan)) throw new AppError('PAN_NOT_VALID', 'PAN must look like AAECG0000G', 400, 'pan');
  if (panOfGstin(gstin) !== pan) throw new AppError('GSTIN_PAN_MISMATCH', `The GSTIN's PAN part (${panOfGstin(gstin)}) is not the PAN (${pan})`, 400, 'gstin');
  const cur = (await c.query(
    `SELECT d.party_id, i.party_identifier_id AS gst_id, i.value AS gstin
       FROM fin.debtor_account d
       LEFT JOIN fin.debtor_tax_registration r ON r.debtor_account_id = d.debtor_account_id AND r.is_default AND r.until IS NULL
       LEFT JOIN pc.party_identifier i ON i.party_identifier_id = r.party_identifier_id
      WHERE d.workspace_id = $1 AND d.debtor_account_id = $2`,
    [WS, debtorAccountId],
  )).rows[0];
  if (!cur) throw notFound('Customer');
  if (!cur.gst_id) throw new AppError('NO_GSTIN', 'This customer has no GSTIN to correct', 409);
  if (stateOfGstin(gstin) !== String(cur.gstin).slice(0, 2)) throw new AppError('GSTIN_STATE_MISMATCH', `The new GSTIN is from state ${stateOfGstin(gstin)}, the customer's is ${String(cur.gstin).slice(0, 2)}`, 400, 'gstin');
  await c.query(`UPDATE pc.party_identifier SET value = $2, updated_at = now() WHERE party_identifier_id = $1`, [cur.gst_id, gstin]);
  const p = await c.query(
    `UPDATE pc.party_identifier SET value = $3, updated_at = now() WHERE workspace_id = $1 AND party_id = $2 AND scheme_code = 'IN_PAN' AND until IS NULL`,
    [WS, cur.party_id, pan],
  );
  if (!p.rowCount)
    await insert(c, 'pc.party_identifier', { party_identifier_id: randomUUID(), workspace_id: WS, party_id: cur.party_id, scheme_code: 'IN_PAN', jurisdiction_scope_code: 'IN', value: pan, standing_code: null });
  return { debtorAccountId, gstin, pan, was: cur.gstin };
}
