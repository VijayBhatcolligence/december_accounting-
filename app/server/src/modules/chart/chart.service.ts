// KERNEL · chart of accounts. Setup items SET-05 (groups), SET-06 (sales ledger), SET-07 (tax ledgers), SET-10.
// Tally: Create > Ledger, "Under" one of the 28 groups. Core: fin.ledger_account under the group's Schedule III head;
// the Tally-only options go to tally.ledger_profile. Party ledgers (Sundry Debtors) are customers: parties module.
import { randomUUID } from 'node:crypto';
import { WORKSPACE as WS } from '../../config';
import { insert, type Tx } from '../../db/pool';
import { AppError } from '../../shared/errors';
import { gstinProblem, PAN_RE } from '../../shared/gstin';
import { requireCompany } from '../company/company.service';

export async function listGroups(c: Tx) {
  const { rows } = await c.query(`SELECT g.*, h.display_name AS core_head_name FROM tally."group" g JOIN fin.ledger_account h ON h.account_code = g.core_head_code ORDER BY sort_order`);
  return rows;
}

/** Every ledger as Tally lists it: the company's ledgers, and each customer account as a ledger under Sundry Debtors. */
export async function listLedgers(c: Tx) {
  const { rows: ledgers } = await c.query(
    `SELECT a.account_code AS code, a.display_name AS name, a.kind, a.account_type, a.parent_account_code AS head_code,
            p.tally_group_code AS group_code, coalesce(g.display_name, 'Primary') AS group_name, p.gst_applicable, p.type_of_supply, p.type_of_duty, p.tax_type,
            'ledger' AS source, NULL::uuid AS debtor_account_id
       FROM tally.ledger_profile p JOIN fin.ledger_account a ON a.account_code = p.ledger_account_code LEFT JOIN tally."group" g ON g.group_code = p.tally_group_code
      WHERE p.workspace_id = $1 ORDER BY g.sort_order NULLS FIRST, a.display_name`,
    [WS],
  );
  const { rows: parties } = await c.query(
    `SELECT d.ledger_account_code AS code, d.account_name AS name, 'asset' AS kind, 'receivable' AS account_type, 'BS-AS-2c' AS head_code,
            'SUNDRY_DEBT' AS group_code, 'Sundry Debtors' AS group_name, false AS gst_applicable, NULL AS type_of_supply, NULL AS type_of_duty, NULL AS tax_type,
            'customer' AS source, d.debtor_account_id
       FROM fin.debtor_account d WHERE d.workspace_id = $1 AND d.closed_at IS NULL ORDER BY d.account_name`,
    [WS],
  );
  return [...ledgers, ...parties];
}

/** A ledger name is unique in the books, case and spaces ignored (as Tally insists). */
export async function nameTaken(c: Tx, name: string) {
  const key = name.trim().toLowerCase().replace(/\s+/g, ' ');
  const { rows } = await c.query(
    `SELECT 1 FROM tally.ledger_profile p JOIN fin.ledger_account a ON a.account_code = p.ledger_account_code
      WHERE p.workspace_id = $1 AND lower(regexp_replace(btrim(a.display_name), '\\s+', ' ', 'g')) = $2
     UNION ALL
     SELECT 1 FROM fin.debtor_account WHERE workspace_id = $1 AND lower(regexp_replace(btrim(account_name), '\\s+', ' ', 'g')) = $2`,
    [WS, key],
  );
  return rows.length > 0;
}

/** Tally Ledger Creation (frames t_0205 … t_0336): every field on that screen. */
export interface CreateLedgerInput {
  name: string;
  alias?: string;
  groupCode: string; // Tally "Under"
  typeOfLedger?: string; // Tally "Type of Ledger" (Not Applicable → empty)
  includeInAssessableValue?: string; // Tally "Include in Assessable Value calculation" (Not Applicable → empty)
  gstApplicable?: boolean;
  hsnSacDetails?: 'as_per_company_group' | 'specify_here';
  hsnSac?: string;
  hsnDescription?: string;
  gstRateDetails?: 'as_per_company_group' | 'specify_here';
  taxabilityType?: 'taxable' | 'exempt' | 'nil_rated' | 'non_gst';
  gstRate?: number;
  typeOfSupply?: 'goods' | 'services';
  typeOfDuty?: 'gst';
  taxType?: 'central' | 'state' | 'integrated';
  /** For a GST duty ledger: is it the tax we charge (output) or the tax we pay (input)? Tally does not ask; the core must know. */
  taxSide?: 'output' | 'input';
  percentageOfCalculation?: number;
  roundingMethod?: string;
  mailingName?: string;
  mailingAddressLines?: string[];
  mailingStateGstCode?: string;
  mailingCountryCode?: string;
  mailingPincode?: string;
  pan?: string;
  registrationType?: string;
  gstin?: string;
  bank?: { accountHolderName?: string; accountNo?: string; ifsc?: string; swiftCode?: string; bankName?: string; branch?: string };
  openingBalance?: number;
}

const CLASS_DIGIT: Record<string, string> = { asset: '1', liability: '2', equity: '3', income: '4', expense: '5' };

/** Codes for ledgers created in the app: class digit + 9 + a 4-digit number (the CA's own codes never use x9xxxx). */
async function nextCode(c: Tx, kind: string) {
  const prefix = `${CLASS_DIGIT[kind]}9`;
  const { rows } = await c.query(`SELECT max(account_code) AS m FROM fin.ledger_account WHERE account_code ~ $1`, [`^${prefix}[0-9]{4}$`]);
  const n = rows[0].m ? Number(String(rows[0].m).slice(2)) + 1 : 1;
  if (n > 9999) throw new AppError('CHART_FULL', `No code left for a new ${kind} ledger`, 409);
  return `${prefix}${String(n).padStart(4, '0')}`;
}

export async function createLedger(c: Tx, input: CreateLedgerInput) {
  await requireCompany(c);
  if (input.openingBalance) throw new AppError('NOT_SUPPORTED_YET', 'Opening balances are not built yet (no opening entry: gap)', 400, 'openingBalance');
  const name = input.name.trim();
  if (!name) throw new AppError('MISSING_REQUIRED_DETAILS', 'Ledger name is required', 400, 'name');
  const g = (await c.query(`SELECT * FROM tally."group" WHERE group_code = $1`, [input.groupCode])).rows[0];
  if (!g) throw new AppError('GROUP_NOT_KNOWN', `No group ${input.groupCode}`, 400, 'groupCode');
  if (g.party_kind === 'debtor') throw new AppError('USE_PARTY_LEDGER', 'A ledger under Sundry Debtors is a customer: create it as a party ledger', 400, 'groupCode');
  if (g.party_kind === 'creditor') throw new AppError('NOT_SUPPORTED_YET', 'Sundry Creditors (vendors) come with the purchase milestone', 400, 'groupCode');
  if (await nameTaken(c, name)) throw new AppError('LEDGER_NAME_TAKEN', `A ledger "${name}" already exists`, 409, 'name');

  let accountType: string | null = null;
  if (input.typeOfDuty) {
    if (g.group_code !== 'DUTIES_TAXES') throw new AppError('DUTY_NEEDS_DUTIES_TAXES', 'A tax ledger goes under Duties & Taxes', 400, 'groupCode');
    if (!input.taxType) throw new AppError('MISSING_REQUIRED_DETAILS', 'Tax type (Central, State or Integrated) is required for a GST ledger', 400, 'taxType');
    const side = input.taxSide ?? (/input/i.test(name) ? 'input' : 'output');
    accountType = `${side}_${{ central: 'cgst', state: 'sgst', integrated: 'igst' }[input.taxType]}`;
  }
  if (input.gstApplicable && !['SALES', 'PURCHASE', 'DIRECT_INC', 'INDIRECT_INC', 'DIRECT_EXP', 'INDIRECT_EXP'].includes(g.group_code))
    throw new AppError('GST_NOT_ON_THIS_GROUP', 'GST applicability is set on sales, purchase, income and expense ledgers', 400, 'gstApplicable');

  const code = await nextCode(c, g.core_kind);
  await insert(c, 'fin.ledger_account', { account_code: code, display_name: name, kind: g.core_kind, parent_account_code: g.core_head_code, is_group: false, account_type: accountType });
  const t = (x?: string) => (x && x.trim() ? x.trim() : null);
  const gst = !!input.gstApplicable;
  const specifyHsn = gst && input.hsnSacDetails === 'specify_here';
  const specifyRate = gst && input.gstRateDetails === 'specify_here';
  if (specifyRate && !(input.gstRate! >= 0 && input.gstRate! <= 100)) throw new AppError('GST_RATE_NOT_VALID', 'GST rate must be between 0 and 100', 400, 'gstRate');
  if (input.pan && !PAN_RE.test(input.pan.trim().toUpperCase())) throw new AppError('PAN_NOT_VALID', 'PAN must look like AABCS4821K', 400, 'pan');
  if (input.gstin && gstinProblem(input.gstin.trim().toUpperCase())) throw new AppError('GSTIN_NOT_VALID', 'GSTIN is not valid (format or check digit)', 400, 'gstin');
  await insert(c, 'tally.ledger_profile', {
    workspace_id: WS, ledger_account_code: code, tally_group_code: g.group_code, alias: t(input.alias), type_of_ledger: t(input.typeOfLedger),
    include_in_assessable_value: t(input.includeInAssessableValue), gst_applicable: gst,
    hsn_sac_details: gst ? (input.hsnSacDetails ?? 'as_per_company_group') : null, hsn_sac: specifyHsn ? t(input.hsnSac) : null, hsn_description: specifyHsn ? t(input.hsnDescription) : null,
    gst_rate_details: gst ? (input.gstRateDetails ?? 'as_per_company_group') : null, taxability_type: specifyRate ? (input.taxabilityType ?? 'taxable') : null, gst_rate: specifyRate ? input.gstRate : null,
    type_of_supply: gst ? (input.typeOfSupply ?? 'goods') : null, type_of_duty: input.typeOfDuty ?? null, tax_type: input.typeOfDuty ? input.taxType : null,
    percentage_of_calculation: input.typeOfDuty ? (input.percentageOfCalculation ?? 0) : null, rounding_method: input.typeOfDuty ? t(input.roundingMethod) : null,
    mailing_name: t(input.mailingName), mailing_address_lines: input.mailingAddressLines?.map((x) => x.trim()).filter(Boolean).length ? input.mailingAddressLines.map((x) => x.trim()).filter(Boolean) : null,
    mailing_state_gst_code: t(input.mailingStateGstCode), mailing_country_code: t(input.mailingCountryCode), mailing_pincode: t(input.mailingPincode),
    pan: t(input.pan)?.toUpperCase() ?? null, registration_type: t(input.registrationType), gstin: t(input.gstin)?.toUpperCase() ?? null,
  });
  // Bank details: our OWN bank account is core's fin.party_bank_account (party = our company); the ledger tie is ours.
  // Written only when an account number is typed (the video typed none).
  const b = input.bank;
  if (b && t(b.accountNo)) {
    if (g.group_code !== 'BANK') throw new AppError('BANK_DETAILS_ON_BANK_LEDGER', 'Bank details go on a ledger under Bank Accounts', 400, 'bank');
    const ifsc = (b.ifsc ?? '').trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) throw new AppError('IFSC_NOT_VALID', 'IFS Code is 11 characters like HDFC0001234', 400, 'bank.ifsc');
    if (!t(b.bankName)) throw new AppError('MISSING_REQUIRED_DETAILS', 'Bank Name is required with an account number', 400, 'bank.bankName');
    const co = await requireCompany(c);
    const acct = await insert(c, 'fin.party_bank_account', {
      party_bank_account_id: randomUUID(), workspace_id: WS, party_id: co.partyId, account_no: b.accountNo!.trim(), ifsc,
      beneficiary_name: t(b.accountHolderName) ?? co.name, bank_name: b.bankName!.trim(), branch: t(b.branch),
    });
    await insert(c, 'tally.bank_ledger_account', { workspace_id: WS, ledger_account_code: code, party_bank_account_id: acct.party_bank_account_id, swift_code: t(b.swiftCode) });
  }
  return { code, name, groupCode: g.group_code, groupName: g.display_name, kind: g.core_kind, accountType, scheduleIIIHead: g.core_head_code };
}
