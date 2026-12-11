// KERNEL · company. Setup items SET-01 (company), SET-02 (GST registration), SET-03 (book and financial years),
// SET-04 (voucher numbering). Tally: Alt+K > Create Company, then F11 > Enable GST.
// Writes P&C's tables as P&C's stand-in (pc.*) and the core's (fin.*); Tally-only facts go to tally.*.
import { randomUUID } from 'node:crypto';
import { WORKSPACE as WS } from '../../config';
import { insert, type Tx } from '../../db/pool';
import { nextDay, todayLocal } from '../../shared/dates';
import { AppError } from '../../shared/errors';
import { gstinCheckChar, gstinProblem, panOfGstin, stateOfGstin } from '../../shared/gstin';

export interface CompanyCtx {
  workspace: string;
  operatedPartyId: string;
  partyId: string;
  name: string; // P&C pc.party.legal_name
  mailingName: string;
  stateGstCode: string; // from P&C pc.business_location (head office) via fin.gst_state_code
  booksFrom: string;
  gstEnabled: boolean; // F11 feature "gst"
  featuresSet: boolean; // F11 saved at least once
  pan: string | null;
  branch: { branchId: string; code: string; gstin: string; gstIdentifierId: string; stateGstCode: string } | null;
  bookId: string;
}

export { GSTIN_RE, PAN_RE } from '../../shared/gstin';

/** The company of this workspace, or null before SET-01. Identity is read from P&C; the books (start, currency, mailing
 *  name) from fin.book; F11 switches from fin.book_setting, the value in force today. */
export async function findCompany(c: Tx): Promise<CompanyCtx | null> {
  const { rows } = await c.query(
    `SELECT b.operated_party_id, b.books_from, b.mailing_name, b.base_currency_code, b.base_currency_symbol, p.party_id, p.legal_name, b.book_id, s.gst_code AS state_gst_code,
            (SELECT value FROM pc.party_identifier i WHERE i.party_id = p.party_id AND i.scheme_code = 'IN_PAN' AND i.until IS NULL ORDER BY i.recorded_at LIMIT 1) AS pan,
            (SELECT setting_value FROM fin.book_setting f WHERE f.book_id = b.book_id AND f.setting_code = 'gst' AND f.effective_until IS NULL) AS gst_enabled,
            (SELECT count(*) FROM fin.book_setting f JOIN tally.f11_screen x USING (setting_code) WHERE f.book_id = b.book_id)::int AS features
       FROM fin.book b
       JOIN pc.operated_party op ON op.operated_party_id = b.operated_party_id
       JOIN pc.party p ON p.party_id = op.party_id
       LEFT JOIN LATERAL (SELECT administrative_area_code FROM pc.business_location l WHERE l.party_id = p.party_id AND l.until IS NULL ORDER BY l.recorded_at LIMIT 1) hl ON true
       LEFT JOIN fin.gst_state_code s ON s.iso_3166_2 = hl.administrative_area_code AND NOT s.legacy
      WHERE b.workspace_id = $1 AND b.is_primary`,
    [WS],
  );
  if (!rows.length) return null;
  const r = rows[0];
  const br = await c.query(
    `SELECT b.branch_id, b.branch_code, b.gst_identifier_id, i.value AS gstin FROM fin.branch b JOIN pc.party_identifier i ON i.party_identifier_id = b.gst_identifier_id
      WHERE b.workspace_id = $1 AND b.operated_party_id = $2 AND b.until IS NULL ORDER BY b.branch_code LIMIT 1`,
    [WS, r.operated_party_id],
  );
  const b = br.rows[0];
  return {
    workspace: WS,
    operatedPartyId: r.operated_party_id,
    partyId: r.party_id,
    name: r.legal_name,
    mailingName: r.mailing_name,
    stateGstCode: r.state_gst_code,
    booksFrom: r.books_from,
    gstEnabled: r.gst_enabled === 'yes',
    featuresSet: r.features > 0,
    pan: r.pan ?? null,
    bookId: r.book_id,
    branch: b ? { branchId: b.branch_id, code: b.branch_code, gstin: b.gstin, gstIdentifierId: b.gst_identifier_id, stateGstCode: stateOfGstin(b.gstin) } : null,
  };
}

export async function requireCompany(c: Tx): Promise<CompanyCtx> {
  const co = await findCompany(c);
  if (!co) throw new AppError('NO_COMPANY', 'Create the company first (Gateway of Tally > Create Company)', 409);
  return co;
}

/** Tally Company Creation (frame t_0057): every field on that screen. */
export interface CreateCompanyInput {
  name: string;
  mailingName?: string;
  addressLines: string[];
  stateGstCode: string; // Tally "State", picked from the list of states
  countryCode?: string; // Tally "Country" (India)
  pin?: string;
  telephone?: string;
  mobile?: string;
  fax?: string;
  email?: string;
  website?: string;
  baseCurrencySymbol?: string;
  baseCurrencyCode?: string;
  financialYearFrom: string; // e.g. 2026-04-01
  booksFrom: string; // e.g. 2026-04-01
}

/** Financial years April–March: the one holding the date, and the next. */
function yearsFrom(fyStart: string) {
  const y = Number(fyStart.slice(0, 4));
  return [y, y + 1].map((s) => ({ label: `FY ${s}-${String(s + 1).slice(2)}`, start: `${s}-04-01`, end: `${s + 1}-03-31` }));
}

const anchor = (c: Tx, kind: 'organization' | 'person' | 'destination') =>
  insert(c, 'pc.private_anchor', { anchor_id: randomUUID(), workspace_id: WS, anchor_kind: kind, created_at: new Date() });

const blank = (s?: string) => !s || !s.trim();
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** P&C: a party's general phone / email / website = contact points of its general DESTINATION contact (P&C 002, 005; P2). */
export async function writeGeneralContact(c: Tx, partyId: string, partyName: string, r: { phones: string[]; email?: string; website?: string }) {
  const routes = [
    ...r.phones.filter((x) => !blank(x)).map((v) => ({ channel_kind: 'phone', route_value: v.trim() })),
    ...(blank(r.email) ? [] : [{ channel_kind: 'email', route_value: r.email!.trim() }]),
    ...(blank(r.website) ? [] : [{ channel_kind: 'url', route_value: r.website!.trim() }]),
  ];
  if (!routes.length) return null; // empty means not known (P&C): nothing is written
  if (!blank(r.email) && !EMAIL_RE.test(r.email!.trim())) throw new AppError('EMAIL_NOT_VALID', 'E-mail is not a valid address', 400, 'email');
  const a = await anchor(c, 'destination');
  await insert(c, 'pc.contact', {
    contact_id: a.anchor_id, workspace_id: WS, contact_kind: 'destination', display_name: `${partyName} (general)`, accountable_party_id: partyId, destination_role: 'general',
  });
  for (const x of routes) await insert(c, 'pc.contact_point', { contact_point_id: randomUUID(), workspace_id: WS, contact_id: a.anchor_id, ...x });
  return a.anchor_id as string;
}

export async function stateIso(c: Tx, gstCode: string, field = 'stateGstCode') {
  const st = await c.query('SELECT iso_3166_2 FROM fin.gst_state_code WHERE gst_code = $1 AND NOT legacy', [gstCode]);
  if (!st.rows.length || !st.rows[0].iso_3166_2) throw new AppError('STATE_NOT_KNOWN', `No state with GST code ${gstCode}`, 400, field);
  return st.rows[0].iso_3166_2 as string;
}

export async function createCompany(c: Tx, input: CreateCompanyInput) {
  if (await findCompany(c)) throw new AppError('COMPANY_EXISTS', 'This database already has its company (one company per database for now: GAP-004)', 409);
  const name = input.name.trim();
  if (!name) throw new AppError('MISSING_REQUIRED_DETAILS', 'Company name is required', 400, 'name');
  if (!/^\d{4}-04-01$/.test(input.financialYearFrom)) throw new AppError('FY_START_NOT_APRIL', 'The financial year starts on 1 April', 400, 'financialYearFrom');
  if (input.booksFrom < input.financialYearFrom) throw new AppError('BOOKS_BEFORE_YEAR', 'Books cannot begin before the financial year', 400, 'booksFrom');
  if ((input.countryCode ?? 'IN') !== 'IN') throw new AppError('NOT_SUPPORTED_YET', 'Only India for now', 400, 'countryCode');
  if (input.pin && !/^[1-9][0-9]{5}$/.test(input.pin.trim())) throw new AppError('PINCODE_NOT_VALID', 'Pincode is 6 digits', 400, 'pin');
  if (!blank(input.fax)) throw new AppError('NOT_SUPPORTED_YET', 'Fax: P&C has no fax route yet (question Q4); leave it empty', 400, 'fax');
  if ((input.baseCurrencyCode ?? 'INR') !== 'INR') throw new AppError('NOT_SUPPORTED_YET', 'The books are kept in rupees (INR)', 400, 'baseCurrencyCode');
  const iso = await stateIso(c, input.stateGstCode);
  const addressLines = input.addressLines.map((x) => x.trim()).filter(Boolean);

  // P&C (stand-in): the company is a party (organization) that this workspace operates.
  const org = await anchor(c, 'organization');
  const partyId = org.anchor_id as string;
  await insert(c, 'pc.party', { party_id: partyId, workspace_id: WS, party_kind: 'organization', legal_name: name }); // legal form: not asked by Tally → not known
  const operatedPartyId = randomUUID();
  // since: when the workspace began operating this business. Tally never asks it (books beginning is a book fact): not known.
  await insert(c, 'pc.operated_party', { operated_party_id: operatedPartyId, workspace_id: WS, party_id: partyId, since: null });
  await insert(c, 'pc.business_location', {
    business_location_id: randomUUID(), workspace_id: WS, party_id: partyId, display_name: 'Head office',
    address_lines: addressLines.length ? addressLines : null, postal_code: blank(input.pin) ? null : input.pin!.trim(), administrative_area_code: iso, country_code: 'IN',
  });
  await writeGeneralContact(c, partyId, name, { phones: [input.telephone ?? '', input.mobile ?? ''], email: input.email, website: input.website });

  // The two people who work in it. P&C: a person contact answers for itself (no accountable party); its tie to the
  // company is an association (P&C 002, 005).
  const users = [
    { code: 'ae', role: 'maker', name: 'Accounts Executive' },
    { code: 'am', role: 'checker', name: 'Accounts Manager' },
  ];
  const contactOf: Record<string, string> = {};
  for (const u of users) {
    const p = await anchor(c, 'person');
    await insert(c, 'pc.contact', { contact_id: p.anchor_id, workspace_id: WS, contact_kind: 'person', display_name: u.name, accountable_party_id: null });
    await insert(c, 'pc.contact_party_association', { association_id: randomUUID(), workspace_id: WS, contact_id: p.anchor_id, party_id: partyId, capacity_code: 'staff' });
    await insert(c, 'tally.app_user', { workspace_id: WS, user_code: u.code, contact_id: p.anchor_id, role: u.role, display_name: u.name });
    contactOf[u.code] = p.anchor_id as string;
  }

  // Core: financial years, the primary book and its settings (periodic inventory, as Tally keeps stock).
  for (const y of yearsFrom(input.financialYearFrom))
    await insert(c, 'fin.fiscal_year', { workspace_id: WS, operated_party_id: operatedPartyId, label: y.label, start_date: y.start, end_date: y.end, is_closed: false });
  // The book is the company in our accounting: its start, currency and the name its documents print (Tally's
  // "Books beginning from", "Base currency", "Mailing Name").
  const book = await insert(c, 'fin.book', {
    workspace_id: WS, operated_party_id: operatedPartyId, book_code: 'PRIMARY', display_name: `${name} · primary book`, is_primary: true,
    books_from: input.booksFrom, base_currency_symbol: input.baseCurrencySymbol ?? '₹', base_currency_code: 'INR',
    mailing_name: (blank(input.mailingName) ? name : input.mailingName!).trim(),
  });
  await insert(c, 'fin.book_setting', {
    workspace_id: WS, book_id: book.book_id, setting_code: 'inventory_mode', setting_value: 'periodic', effective_from: input.booksFrom,
    reason: 'Tally maker: stock is valued at period end, as Tally does (no cost lines on a sale)', approved_by_contact_id: contactOf.am, approved_at: new Date(),
  });

  // Tally's voucher types (SET-04: Sales Order and Delivery Note inactive, as Tally ships them) and its two predefined ledgers.
  for (const v of [
    { code: 'SALES', name: 'Sales', key: 'F8', doc: 'sales_invoice', active: true },
    { code: 'CREDIT_NOTE', name: 'Credit Note', key: 'Alt+F6', doc: 'credit_note', active: true },
    { code: 'DEBIT_NOTE', name: 'Debit Note', key: 'Alt+F5', doc: 'debit_note', active: true },
    { code: 'RECEIPT', name: 'Receipt', key: 'F6', doc: 'receipt', active: true },
    { code: 'JOURNAL', name: 'Journal', key: 'F7', doc: 'journal', active: true },
    { code: 'SALES_ORDER', name: 'Sales Order', key: 'Ctrl+F8', doc: 'sales_order', active: false },
    { code: 'DELIVERY_NOTE', name: 'Delivery Note', key: 'Alt+F8', doc: 'delivery_note', active: false },
  ])
    await insert(c, 'tally.voucher_type', { workspace_id: WS, voucher_type_code: v.code, display_name: v.name, shortcut: v.key, document_type: v.doc, prefix: '', is_active: v.active });
  await createSystemLedger(c, '108010', 'Cash', 'asset', 'BS-AS-2d', 'CASH');
  await createSystemLedger(c, '300010', 'Profit & Loss A/c', 'equity', 'BS-EL-1b', null); // Tally: under Primary

  return requireCompany(c);
}

/** Tally's predefined ledgers. The chart is not per company yet (GAP-004): an existing code is reused. */
async function createSystemLedger(c: Tx, code: string, name: string, kind: string, head: string, group: string | null) {
  await c.query(
    `INSERT INTO fin.ledger_account (account_code, display_name, kind, parent_account_code, is_group) VALUES ($1, $2, $3, $4, false) ON CONFLICT (account_code) DO NOTHING`,
    [code, name, kind, head],
  );
  await c.query(
    `INSERT INTO tally.ledger_profile (workspace_id, ledger_account_code, tally_group_code) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
    [WS, code, group],
  );
}

// ---------------------------------------------------------------- Voucher types (Tally: Sales Order and Delivery Note ship inactive)
export async function listVoucherTypes(c: Tx) {
  return (await c.query(`SELECT voucher_type_code AS code, display_name AS name, shortcut, document_type, is_active AS active FROM tally.voucher_type WHERE workspace_id = $1 ORDER BY display_name`, [WS])).rows;
}

/** A voucher of an inactive type is refused, as Tally refuses it until you answer "Activate now?" with Yes (frame 472). */
export async function requireActiveVoucherType(c: Tx, documentType: string) {
  const vt = (await c.query(`SELECT display_name, is_active FROM tally.voucher_type WHERE workspace_id = $1 AND document_type = $2`, [WS, documentType])).rows[0];
  if (!vt) throw new AppError('NO_VOUCHER_TYPE', `No voucher type for ${documentType}`, 409);
  if (!vt.is_active) throw new AppError('VOUCHER_TYPE_INACTIVE', `You need to activate the ${vt.display_name} voucher type`, 409, 'type');
}

/** Tally's "Activate now?" → Yes. */
export async function activateVoucherType(c: Tx, documentType: string) {
  const { rowCount } = await c.query(`UPDATE tally.voucher_type SET is_active = true WHERE workspace_id = $1 AND document_type = $2`, [WS, documentType]);
  if (!rowCount) throw new AppError('NO_VOUCHER_TYPE', `No voucher type for ${documentType}`, 404);
  return listVoucherTypes(c);
}

// ---------------------------------------------------------------- Voucher Type Alteration: numbering (Event 001, setup_10a/10b)
export interface NumberingInput {
  method: 'automatic' | 'automatic_manual_override' | 'manual' | 'multi_user_auto' | 'none';
  behaviour: 'retain_original' | 'renumber';
  showUnusedNumbers: boolean;
  preventDuplicates?: boolean; // Tally "Prevent creating duplicate Voucher Nos" (Manual Override, Manual); default No
  startingNumber: number;
  width: number;
  prefillWithZero: boolean;
  restart: { applicableFrom: string; startingNumber: number; periodicity: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never' }[];
  prefix: { applicableFrom: string; particulars: string }[];
  suffix: { applicableFrom: string; particulars: string }[];
}

export async function getVoucherNumbering(c: Tx, code: string) {
  const vt = (await c.query(
    `SELECT voucher_type_code AS code, display_name AS name, numbering_method AS method, numbering_behaviour AS behaviour, show_unused_numbers AS "showUnusedNumbers", prevent_duplicates AS "preventDuplicates",
            starting_number AS "startingNumber", number_width AS width, prefill_with_zero AS "prefillWithZero", prefix AS "basePrefix"
       FROM tally.voucher_type WHERE workspace_id = $1 AND voucher_type_code = $2`,
    [WS, code],
  )).rows[0];
  if (!vt) throw new AppError('NO_VOUCHER_TYPE', `No voucher type ${code}`, 404);
  const rows = (await c.query(
    `SELECT kind, applicable_from::text AS "applicableFrom", starting_number AS "startingNumber", periodicity, particulars FROM tally.voucher_numbering_row
      WHERE workspace_id = $1 AND voucher_type_code = $2 ORDER BY kind, applicable_from`,
    [WS, code],
  )).rows;
  return {
    ...vt,
    restart: rows.filter((r) => r.kind === 'restart').map(({ applicableFrom, startingNumber, periodicity }) => ({ applicableFrom, startingNumber, periodicity })),
    prefix: rows.filter((r) => r.kind === 'prefix').map(({ applicableFrom, particulars }) => ({ applicableFrom, particulars })),
    suffix: rows.filter((r) => r.kind === 'suffix').map(({ applicableFrom, particulars }) => ({ applicableFrom, particulars })),
  };
}

/** Ctrl+A on Voucher Type Alteration: the numbering fields and the three dated lists replace what was there, as Tally saves them. */
export async function setVoucherNumbering(c: Tx, code: string, n: NumberingInput) {
  await getVoucherNumbering(c, code);
  const date = /^\d{4}-\d{2}-\d{2}$/;
  if (!(Number.isInteger(n.startingNumber) && n.startingNumber >= 1)) throw new AppError('STARTING_NUMBER_NOT_VALID', 'Starting Number must be 1 or more', 400, 'startingNumber');
  if (!(Number.isInteger(n.width) && n.width >= 0 && n.width <= 9)) throw new AppError('WIDTH_NOT_VALID', 'Width of Numerical Part is 0 to 9', 400, 'width');
  for (const [list, rows] of [['restart', n.restart], ['prefix', n.prefix], ['suffix', n.suffix]] as const) {
    const seen = new Set<string>();
    for (const [i, r] of rows.entries()) {
      if (!date.test(r.applicableFrom)) throw new AppError('DATE_NOT_VALID', 'Applicable From is not a date', 400, `${list}.${i}.applicableFrom`);
      if (seen.has(r.applicableFrom)) throw new AppError('DUPLICATE_APPLICABLE_FROM', `Two ${list} lines from the same date`, 400, `${list}.${i}.applicableFrom`);
      seen.add(r.applicableFrom);
      if ('startingNumber' in r && !(Number.isInteger(r.startingNumber) && r.startingNumber >= 1)) throw new AppError('STARTING_NUMBER_NOT_VALID', 'Starting Number must be 1 or more', 400, `${list}.${i}.startingNumber`);
      if ('particulars' in r && !r.particulars) throw new AppError('MISSING_REQUIRED_DETAILS', 'Particulars are empty', 400, `${list}.${i}.particulars`);
    }
  }
  await c.query(
    `UPDATE tally.voucher_type SET numbering_method = $3, numbering_behaviour = $4, show_unused_numbers = $5, starting_number = $6, number_width = $7, prefill_with_zero = $8,
            prevent_duplicates = $9
      WHERE workspace_id = $1 AND voucher_type_code = $2`,
    // The field is on Tally's screen only for Automatic (Manual Override) and Manual (r07); for the others it is off.
    [WS, code, n.method, n.behaviour, n.showUnusedNumbers, n.startingNumber, n.width, n.prefillWithZero, ['automatic_manual_override', 'manual'].includes(n.method) && !!n.preventDuplicates],
  );
  await c.query(`DELETE FROM tally.voucher_numbering_row WHERE workspace_id = $1 AND voucher_type_code = $2`, [WS, code]);
  for (const r of n.restart)
    await insert(c, 'tally.voucher_numbering_row', { workspace_id: WS, voucher_type_code: code, kind: 'restart', applicable_from: r.applicableFrom, starting_number: r.startingNumber, periodicity: r.periodicity });
  for (const [kind, rows] of [['prefix', n.prefix], ['suffix', n.suffix]] as const)
    for (const r of rows) await insert(c, 'tally.voucher_numbering_row', { workspace_id: WS, voucher_type_code: code, kind, applicable_from: r.applicableFrom, particulars: r.particulars });
  return getVoucherNumbering(c, code);
}

// ---------------------------------------------------------------- F11 Company Features (frame t_0083)
// Each switch is a row of core's catalogue (fin.setting_definition); its value is a dated row of fin.book_setting.
// tally.f11_screen only says where the switch sits on Tally's screen and whether our app can do it yet.
export async function listFeatures(c: Tx) {
  const co = await findCompany(c);
  const { rows } = await c.query(
    `SELECT x.setting_code AS code, x.section, d.display_name AS label, d.concern, x.supported,
            (SELECT f.setting_value = 'yes' FROM fin.book_setting f WHERE f.book_id = $1 AND f.setting_code = x.setting_code AND f.effective_until IS NULL) AS enabled
       FROM tally.f11_screen x JOIN fin.setting_definition d USING (setting_code)
      ORDER BY x.sort_no`,
    [co?.bookId ?? null],
  );
  return rows;
}

/** The value of a yes / no book setting in force on a date (null when never set). Vouchers read it on their own date. */
export async function bookSwitchOn(c: Tx, bookId: string, code: string, date: string): Promise<boolean | null> {
  const { rows } = await c.query(
    `SELECT setting_value FROM fin.book_setting WHERE book_id = $1 AND setting_code = $2
        AND effective_from <= $3 AND (effective_until IS NULL OR effective_until > $3)`,
    [bookId, code, date],
  );
  return rows.length ? rows[0].setting_value === 'yes' : null;
}

/** F11 > Accept: every feature Yes / No. A feature we cannot do yet is refused when Yes, never silently ignored.
 *  Dated, so no posted voucher ever changes what it read: a new value starts on the later of today (books' time zone)
 *  and the day after the last posted voucher (forward-dated ones included); before anything is posted, from the books
 *  beginning. The old value is closed, never edited (core rule). One exception, stated: a row whose whole period
 *  holds no posted voucher was never read, so a change on the same day replaces it instead of stacking rows. */
export async function setFeatures(c: Tx, features: Record<string, boolean>) {
  const co = await requireCompany(c);
  const defs = (await c.query('SELECT x.setting_code AS code, d.display_name AS label, x.supported FROM tally.f11_screen x JOIN fin.setting_definition d USING (setting_code)')).rows;
  const missing = defs.filter((d) => typeof features[d.code] !== 'boolean').map((d) => d.label);
  if (missing.length) throw new AppError('MISSING_REQUIRED_DETAILS', `Answer Yes or No for: ${missing.join(', ')}`, 400, 'features');
  const unknown = Object.keys(features).filter((k) => !defs.some((d) => d.code === k));
  if (unknown.length) throw new AppError('INPUT_NOT_VALID', `Unknown features: ${unknown.join(', ')}`, 400, 'features');
  const notBuilt = defs.filter((d) => !d.supported && features[d.code]).map((d) => d.label);
  if (notBuilt.length) throw new AppError('NOT_SUPPORTED_YET', `Not built yet, set to No: ${notBuilt.join('; ')}`, 400, 'features');
  if (!features.maintain_accounts) throw new AppError('INPUT_NOT_VALID', 'Maintain Accounts must be Yes: this app keeps accounts', 400, 'features');
  if (features.integrate_accounts_inventory && !features.maintain_inventory) throw new AppError('INPUT_NOT_VALID', 'Integrate Accounts with Inventory needs Maintain Inventory', 400, 'features');
  if (!features.gst && co.branch) throw new AppError('GST_IN_USE', `GST is set up (${co.branch.gstin}); it cannot be switched off`, 409, 'features');
  const last = (await c.query('SELECT max(posting_date)::text AS d FROM fin.journal_entry WHERE workspace_id = $1 AND operated_party_id = $2', [WS, co.operatedPartyId])).rows[0].d as string | null;
  const from = last ? [todayLocal(), nextDay(last), co.booksFrom].sort().at(-1)! : co.booksFrom;
  const approver = (await autoApprover(c)).contactId;
  for (const d of defs) {
    const value = features[d.code] ? 'yes' : 'no';
    const cur = (await c.query(`SELECT book_setting_id, setting_value, effective_from::text AS f FROM fin.book_setting WHERE book_id = $1 AND setting_code = $2 AND effective_until IS NULL`, [co.bookId, d.code])).rows[0];
    if (cur?.setting_value === value) continue;
    if (cur && cur.f >= from) {
      // cur starts on or after `from`, so no posted voucher falls in its period: it was never read. Replace it; if that
      // only undoes it, reopen the row it had ended.
      await c.query(`DELETE FROM fin.book_setting WHERE book_setting_id = $1`, [cur.book_setting_id]);
      const back = await c.query(
        `UPDATE fin.book_setting SET effective_until = NULL WHERE book_id = $1 AND setting_code = $2 AND effective_until = $3 AND setting_value = $4 RETURNING 1`,
        [co.bookId, d.code, from, value],
      );
      if (back.rowCount) continue;
    } else if (cur) await c.query(`UPDATE fin.book_setting SET effective_until = $2 WHERE book_setting_id = $1`, [cur.book_setting_id, from]);
    await insert(c, 'fin.book_setting', {
      workspace_id: WS, book_id: co.bookId, setting_code: d.code, setting_value: value, effective_from: from,
      reason: 'Tally F11 Company Features', approved_by_contact_id: approver, approved_at: new Date(),
    });
  }
  return listFeatures(c);
}

// ---------------------------------------------------------------- GST Details (frame t_0124)
export interface GstDetailsInput {
  gstin: string;
  registrationType: 'regular' | 'composition' | 'regular_sez';
  assesseeOfOtherTerritory?: boolean;
  gstr1Periodicity: 'monthly' | 'quarterly';
  gstUsername?: string;
  modeOfFiling?: string;
  einvoiceApplicable: boolean;
  ewayBillApplicable: boolean;
  ewayBillFrom?: string;
  ewayBillIntrastate?: boolean;
}

/** F11 > GST Details. The GSTIN is a fact of our party (P&C), the branch every voucher is kept under (core), and the
 *  registration details neither has yet (ours, tally.gst_registration_detail). */
export async function enableGst(c: Tx, input: GstDetailsInput) {
  const co = await requireCompany(c);
  if (!co.gstEnabled) throw new AppError('GST_NOT_ENABLED', 'Switch on "Enable Goods and Services Tax (GST)" in F11 Company Features first', 409);
  if (co.branch) throw new AppError('GST_ALREADY_SET', `GST is already set up (${co.branch.gstin})`, 409);
  const gstin = input.gstin.trim().toUpperCase();
  const problem = gstinProblem(gstin);
  if (problem === 'format') throw new AppError('GSTIN_NOT_VALID', 'GSTIN must be 15 characters like 29AABCS4821K1Z5', 400, 'gstin');
  if (problem === 'check_digit') throw new AppError('GSTIN_CHECK_DIGIT', `The last character of ${gstin} is not its check digit (should be ${gstinCheckChar(gstin.slice(0, 14))})`, 400, 'gstin');
  if (stateOfGstin(gstin) !== co.stateGstCode)
    throw new AppError('GSTIN_STATE_MISMATCH', `The GSTIN is from state ${stateOfGstin(gstin)}, the company is in ${co.stateGstCode}`, 400, 'gstin');
  if (co.pan && panOfGstin(gstin) !== co.pan) throw new AppError('GSTIN_PAN_MISMATCH', `The GSTIN's PAN part (${panOfGstin(gstin)}) is not the company's PAN (${co.pan})`, 400, 'gstin');
  if (input.registrationType !== 'regular') throw new AppError('NOT_SUPPORTED_YET', 'Only Regular registration for now', 400, 'registrationType');
  if (input.assesseeOfOtherTerritory) throw new AppError('NOT_SUPPORTED_YET', 'Assessee of Other Territory: not built yet', 400, 'assesseeOfOtherTerritory');
  if (input.ewayBillApplicable && (!input.ewayBillFrom || input.ewayBillIntrastate === undefined))
    throw new AppError('MISSING_REQUIRED_DETAILS', 'e-Way Bill: give "Applicable from" and "Applicable for intrastate"', 400, 'ewayBillFrom');
  const iso = await stateIso(c, co.stateGstCode);

  // P&C: the PAN (scope IN, no standing: PAN has none) when Tally never asked it, and the GSTIN (scope = its state,
  // standing active = Tally "Registration status: Active").
  if (!co.pan)
    await insert(c, 'pc.party_identifier', { party_identifier_id: randomUUID(), workspace_id: WS, party_id: co.partyId, scheme_code: 'IN_PAN', jurisdiction_scope_code: 'IN', value: panOfGstin(gstin), standing_code: null });
  const ident = await insert(c, 'pc.party_identifier', {
    party_identifier_id: randomUUID(), workspace_id: WS, party_id: co.partyId, scheme_code: 'IN_GST', jurisdiction_scope_code: iso, value: gstin, standing_code: 'active', // registration date: Tally never asks it → not known
  });
  // Core: the GSTIN is the branch every voucher is kept under.
  const loc = await c.query(`SELECT business_location_id FROM pc.business_location WHERE party_id = $1 AND until IS NULL ORDER BY recorded_at LIMIT 1`, [co.partyId]);
  await insert(c, 'fin.branch', {
    workspace_id: WS, operated_party_id: co.operatedPartyId, branch_code: `${iso.slice(3)}-01`, display_name: `${co.name} (${gstin})`,
    business_location_id: loc.rows[0].business_location_id, gst_identifier_id: ident.party_identifier_id, since: co.booksFrom,
  });
  // Ours: what P&C (Q1) and core (Q6) do not hold yet.
  await insert(c, 'tally.gst_registration_detail', {
    workspace_id: WS, party_identifier_id: ident.party_identifier_id, since: co.booksFrom, registration_type: input.registrationType,
    assessee_of_other_territory: !!input.assesseeOfOtherTerritory, gstr1_periodicity: input.gstr1Periodicity, gst_username: blank(input.gstUsername) ? null : input.gstUsername!.trim(),
    mode_of_filing: blank(input.modeOfFiling) ? null : input.modeOfFiling, einvoice_applicable: input.einvoiceApplicable, eway_bill_applicable: input.ewayBillApplicable,
    eway_bill_from: input.ewayBillApplicable ? input.ewayBillFrom : null, eway_bill_intrastate: input.ewayBillApplicable ? input.ewayBillIntrastate : null,
  });
  return requireCompany(c);
}

/** GST Registration Alteration (Tally opens the existing registration, setup_03). The details change in place; the GSTIN
 *  itself is P&C's identifier and the branch every voucher is kept under, so changing it is not built (next part). */
export async function alterGst(c: Tx, input: GstDetailsInput) {
  const co = await requireCompany(c);
  if (!co.branch) throw new AppError('NO_GST_YET', 'Create the GST Registration first', 409);
  if (input.gstin.trim().toUpperCase() !== co.branch.gstin)
    throw new AppError('GSTIN_CHANGE_NOT_BUILT', `Changing the GSTIN (${co.branch.gstin}) is not built yet: it is P&C's identifier and the branch of every voucher`, 409, 'gstin');
  if (input.registrationType !== 'regular') throw new AppError('NOT_SUPPORTED_YET', 'Only Regular registration for now', 400, 'registrationType');
  if (input.assesseeOfOtherTerritory) throw new AppError('NOT_SUPPORTED_YET', 'Assessee of Other Territory: not built yet', 400, 'assesseeOfOtherTerritory');
  if (input.ewayBillApplicable && (!input.ewayBillFrom || input.ewayBillIntrastate === undefined))
    throw new AppError('MISSING_REQUIRED_DETAILS', 'e-Way Bill: give "Applicable from" and "Applicable for intrastate"', 400, 'ewayBillFrom');
  const { rowCount } = await c.query(
    `UPDATE tally.gst_registration_detail SET registration_type = $3, assessee_of_other_territory = $4, gstr1_periodicity = $5, gst_username = $6,
            mode_of_filing = $7, einvoice_applicable = $8, eway_bill_applicable = $9, eway_bill_from = $10, eway_bill_intrastate = $11, recorded_at = now()
      WHERE workspace_id = $1 AND party_identifier_id = $2
        AND since = (SELECT max(since) FROM tally.gst_registration_detail WHERE workspace_id = $1 AND party_identifier_id = $2)`,
    [WS, co.branch.gstIdentifierId, input.registrationType, !!input.assesseeOfOtherTerritory, input.gstr1Periodicity,
     blank(input.gstUsername) ? null : input.gstUsername!.trim(), blank(input.modeOfFiling) ? null : input.modeOfFiling,
     input.einvoiceApplicable, input.ewayBillApplicable, input.ewayBillApplicable ? input.ewayBillFrom : null, input.ewayBillApplicable ? input.ewayBillIntrastate : null],
  );
  if (!rowCount) throw new AppError('NO_GST_DETAILS', 'The registration details were not found', 404);
  return gstDetails(c);
}

export async function gstDetails(c: Tx) {
  const co = await requireCompany(c);
  if (!co.branch) return null;
  const d = (await c.query(`SELECT * FROM tally.gst_registration_detail WHERE workspace_id = $1 AND party_identifier_id = $2 ORDER BY since DESC LIMIT 1`, [WS, co.branch.gstIdentifierId])).rows[0];
  return { gstin: co.branch.gstin, status: 'active', stateGstCode: co.stateGstCode, ...d };
}

/** Who is acting: the header x-user ('ae' maker, 'am' checker). */
/** With approvals off (Tally's way), the one who decides at once: the Accounts Manager's record, used by the system. */
export async function autoApprover(c: Tx) {
  return userOf(c, 'am');
}

export async function userOf(c: Tx, code: string | undefined) {
  const { rows } = await c.query('SELECT * FROM tally.app_user WHERE workspace_id = $1 AND user_code = $2', [WS, code ?? 'ae']);
  if (!rows.length) throw new AppError('NO_USER', 'Create the company first: it creates its two users', 409);
  return { code: rows[0].user_code as string, contactId: rows[0].contact_id as string, role: rows[0].role as 'maker' | 'checker', name: rows[0].display_name as string };
}
export type User = Awaited<ReturnType<typeof userOf>>;
