// Company, features, ledgers, items and parties on Backend 1.1: read from P&C (Connection B) and the engine (Connection A),
// written only where they have a route. A Tally field with no place there is shown on the screen and reported back as not
// saved; we keep nothing.
import { AppError, notSaved } from '../../shared/errors';
import { GST_STATES, TALLY_GROUPS } from '../../shared/reference';
import { ctx, gstinOf, panOf, stateOf, who, type Ctx } from './context';
import { engine } from './engine_client';
import { PNC_GAPS, pnc, pncIsDouble, type PcParty } from './pnc_client';

const booksFrom = (c: { book: { fiscal_year_start_month: number }; on: string }) => {
  const m = c.book.fiscal_year_start_month, [y, mm] = c.on.split('-').map(Number);
  return `${mm >= m ? y : y - 1}-${String(m).padStart(2, '0')}-01`;
};

// ── Company (P&C + the engine's book) ────────────────────────────────────────────────────────────────────────────
export async function companies(on?: string) {
  const day = on ?? new Date().toISOString().slice(0, 10);
  const books = await engine.books();
  if (pncIsDouble()) {
    const own = await pnc.ownCompanies(on);
    return own.map((c) => {
      const b = books.find((x) => x.own_party_id === c.party_id);
      return { database: c.party_id, name: c.legal_name ?? c.party_id, booksFrom: b ? booksFrom({ book: b, on: day }) : null, gstin: gstinOf(c), bookId: b?.book_id ?? null, backend: 'external' as const, missing: [] as string[] };
    });
  }
  // Hosted P&C has no company route (F-shivaprasad-03): the list is the engine's books, each named by its book name
  const out = [];
  for (const b of books) {
    const c = await ctx(b.own_party_id, day);
    out.push({ database: b.own_party_id, name: b.name, nameFrom: 'engine book name', booksFrom: booksFrom(c), gstin: c.ownGstin, bookId: b.book_id, backend: 'external' as const, missing: c.missing });
  }
  return out;
}

export async function company(companyId?: string) {
  const c = await ctx(companyId);
  const gstin = c.ownGstin;
  return {
    id: c.companyId, bookId: c.book.book_id, name: c.companyName ?? c.book.name, mailingName: c.companyName, nameFrom: c.companyName ? 'P&C' : 'engine book name',
    stateGstCode: c.ownState, booksFrom: booksFrom(c), gstEnabled: !!gstin, featuresSet: true,
    branch: gstin ? { gstin, code: gstin.slice(0, 2) } : null, pan: c.pan,
    from: c.from, missing: c.missing,
  };
}

export const createCompany = () => { throw notSaved('The company', 'P&C has no route to create a company; who creates companies for non-HR apps is with the team lead (E12). Pick UAT Valves with F3.', 'pnc'); };

// ── F11 Company Features ─────────────────────────────────────────────────────────────────────────────────────────
// Maintain Accounts and Bill-wise are always on in the engine (Aryan, 9-Dec, E4); the stock method is the engine's book
// setting; GST is on when our GSTIN is known. The rest has no place yet.
const FEATURES = [
  { code: 'maintain_accounts', section: 'Accounting', label: 'Maintain Accounts' },
  { code: 'bill_wise_entry', section: 'Accounting', label: 'Enable Bill-wise entry' },
  { code: 'maintain_inventory', section: 'Inventory', label: 'Maintain Inventory' },
  { code: 'integrate_accounts_inventory', section: 'Inventory', label: 'Integrate Accounts with Inventory' },
  { code: 'gst', section: 'Taxation', label: 'Enable Goods and Services Tax (GST)' },
  { code: 'company_gst_rate', section: 'Taxation', label: 'Set/Alter GST Rate details' },
  { code: 'tds', section: 'Taxation', label: 'Enable Tax Deducted at Source (TDS)' },
];

export async function features(companyId?: string) {
  const c = await ctx(companyId);
  const stock = (await engine.stockSetting(c.book.book_id).catch(() => null))?.stock_method ?? null;
  const value: Record<string, boolean | null> = {
    maintain_accounts: true, bill_wise_entry: true, gst: !!c.ownGstin,
    maintain_inventory: stock ? true : null, integrate_accounts_inventory: stock ? stock === 'perpetual' : null,
  };
  const from: Record<string, string> = {
    maintain_accounts: 'always on in the engine (E4)', bill_wise_entry: 'always on in the engine (E4)', gst: `our GSTIN: ${c.from.gstin}`,
    maintain_inventory: 'GET /accounting-inventory/settings/{book}', integrate_accounts_inventory: 'GET /accounting-inventory/settings/{book}',
  };
  return FEATURES.map((f) => ({ ...f, supported: f.code in value, enabled: value[f.code] ?? null, from: from[f.code] ?? null }));
}

export async function saveFeatures(companyId: string | undefined, user: unknown, f: Record<string, boolean>) {
  const c = await ctx(companyId);
  const fixed: Record<string, boolean> = { maintain_accounts: true, bill_wise_entry: true, gst: !!c.ownGstin };
  const notSavedRows = Object.entries(fixed).filter(([k, v]) => k in f && f[k] !== v).map(([k]) => FEATURES.find((x) => x.code === k)!.label)
    .concat(['company_gst_rate', 'tds'].filter((k) => f[k]).map((k) => FEATURES.find((x) => x.code === k)!.label));
  if (!f.maintain_inventory) return { engine: { sent: false, reason: 'Maintain Inventory = No: the engine has no "no stock" setting' }, notSaved: notSavedRows };
  // Known F-13 / Q-06: "Integrate Accounts with Inventory" is mapped to the engine's stock method until the company setting
  // of Q-06 replaces it (accounting.md: periodic is the default to certify first).
  const stock_method = f.integrate_accounts_inventory ? 'perpetual' as const : 'periodic' as const;
  const r = await engine.setStockSetting(c.book.book_id, { stock_method, changed_by: who(user) });
  if (r.status >= 300) throw new AppError(`ENGINE_${(r.code ?? r.status).toString().toUpperCase()}`, r.reason ?? 'The engine refused the stock setting', 409, undefined, 'engine');
  return { engine: { sent: true, route: 'PUT /accounting-inventory/settings/{book_id}', stock_method, status: r.status }, notSaved: notSavedRows };
}

// ── Ledgers: the engine's accounts, and P&C's customers under Sundry Debtors ─────────────────────────────────────
const group = (code: string) => TALLY_GROUPS.find((g) => g.group_code === code)!;
/** The engine's account groups are not mapped to Tally's 28 yet (J-029; field_routing §12.4). The group shown is worked out
 *  from what the engine does say: the account's nature, and whether rule invoice_approved lets it take goods or service
 *  income. Shown, never sent. */
async function groupOf() {
  const rule = await engine.rule('invoice_approved').catch(() => null) as null | { lines: { allowed_by_kind?: Record<string, { account_id: string }[]> | null }[] };
  const allowed = rule?.lines.find((l) => l.allowed_by_kind)?.allowed_by_kind ?? {};
  const goods = new Set((allowed.goods ?? []).map((a) => a.account_id)), service = new Set((allowed.service ?? []).map((a) => a.account_id));
  const kind = (id: string) => (goods.has(id) ? 'goods' : service.has(id) ? 'service' : null);
  return Object.assign((a: { account_id: string; name: string; nature: string }) =>
    // Tally keeps service income and Sales Returns under Sales Accounts too (seen on TallyPrime, 4-Dec and 9-Dec)
    goods.has(a.account_id) || service.has(a.account_id) || (a.nature === 'income' && /^sales return/i.test(a.name)) ? 'SALES'
      : a.nature === 'income' ? 'INDIRECT_INC' : a.nature === 'expense' ? 'INDIRECT_EXP' : a.nature === 'equity' ? 'CAPITAL'
        : a.nature === 'liability' ? (/^(output|input) /i.test(a.name) ? 'DUTIES_TAXES' : 'CURRENT_LIAB') : /cash/i.test(a.name) ? 'CASH' : /\bbank\b/i.test(a.name) ? 'BANK' : 'CURRENT_ASSETS', { kind });
}

/** The ledger list. On hosted P&C the customers cannot be read (F-shivaprasad-04): the list holds the engine's accounts only,
 *  and notServed names what is missing (the route puts it in the x-not-served header). */
export async function ledgers(companyId?: string) {
  const c = await ctx(companyId);
  const [accounts, g] = await Promise.all([engine.accounts(c.book.book_id), groupOf()]);
  let customers: { party_id: string; legal_name: string | null }[] = [];
  const notServed: string[] = [];
  try {
    customers = await pnc.parties({ relationship: 'customer', with_party_id: c.companyId, on: c.on });
  } catch (e) {
    if ((e as AppError).code !== 'PNC_NO_ROUTE') throw e;
    notServed.push(`Sundry Debtors: the customers (P&C, ${PNC_GAPS.customer})`);
  }
  const own = accounts.filter((a) => !(a.control && a.subledger_type === 'party')).map((a) => {
    const gc = g(a);
    // income_kind: which lines the engine's rule lets this ledger take (goods: an item line; service: a ledger line)
    return { code: a.account_id, name: a.name, group_code: gc, group_name: group(gc).display_name, income_kind: g.kind(a.account_id), source: 'ledger' as const, debtor_account_id: null, account_type: a.nature, credit_days: null };
  });
  const debtors = customers.map((p) => ({ code: p.party_id, name: p.legal_name ?? p.party_id, group_code: 'SUNDRY_DEBT', group_name: 'Sundry Debtors', source: 'customer' as const, debtor_account_id: p.party_id, account_type: null, credit_days: null }));
  return { list: [...own, ...debtors], notServed };
}

export async function taxCodes() {
  const r = (k: string, t: { components: { kind: string; rate: string }[] }) => Number(t.components.find((c) => c.kind === k)?.rate ?? 0);
  return (await engine.taxCodes()).map((t) => ({ id: t.tax_code_id, code: t.code, treatment: t.treatment, gst_rate: r('igst', t), cgst: r('cgst', t), sgst: r('sgst', t), igst: r('igst', t) }));
}

export const groups = () => TALLY_GROUPS.map((g) => ({ ...g, core_head_name: g.tally_nature }));
export const states = () => GST_STATES;

const NATURE: Record<string, string> = { SALES: 'income', DIRECT_INC: 'income', INDIRECT_INC: 'income', PURCHASE: 'expense', DIRECT_EXP: 'expense', INDIRECT_EXP: 'expense', CAPITAL: 'equity', RESERVES: 'equity' };
/** Ledger creation: the engine takes a name and a nature (POST /accounting-core/accounts). Everything else on Tally's ledger
 *  screen (Under, GST details, mailing details, PAN, opening balance) has no place yet and is reported as not saved. */
export async function createLedger(companyId: string | undefined, b: { name: string; groupCode: string } & Record<string, unknown>) {
  if (b.groupCode === 'SUNDRY_DEBT') throw notSaved(`Customer "${b.name}"`, 'P&C has no route to create a party yet (P1: Shivaprasad shares the shape first). Use the sample customers.', 'pnc');
  const g = TALLY_GROUPS.find((x) => x.group_code === b.groupCode);
  if (!g) throw new AppError('NO_SUCH_GROUP', `No group ${b.groupCode}`, 400, 'groupCode');
  const c = await ctx(companyId);
  if ((await engine.accounts(c.book.book_id)).some((a) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase())) throw new AppError('ALREADY_EXISTS', `The engine already has a ledger "${b.name}"`, 409, 'name', 'engine');
  const nature = NATURE[b.groupCode] ?? g.tally_nature;
  const r = await engine.addAccount({ name: b.name.trim(), nature });
  if (r.status >= 300) throw new AppError(`ENGINE_${(r.code ?? r.status).toString().toUpperCase()}`, r.reason ?? 'The engine refused the ledger', 409, undefined, 'engine');
  const filled = Object.entries(b).filter(([k, v]) => !['name', 'groupCode'].includes(k) && v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k]) => k);
  return { name: r.body.name, stage: 'posted', engine: { sent: true, route: 'POST /accounting-core/accounts', status: r.status, account_id: r.body.account_id, nature }, notSaved: ['Under (group: E5)', ...filled] };
}

export const createCustomer = (b: { name?: string }) => { throw notSaved(`Customer "${b.name ?? ''}"`, 'P&C has no route to create a party yet (P1: Shivaprasad shares the shape first). Use the sample customers.', 'pnc'); };

// ── Party Details on the voucher (P&C, as on the voucher date) ───────────────────────────────────────────────────
export async function partyDetails(partyId: string, on: string) {
  const p: PcParty = await pnc.party(partyId, on);
  const gstin = gstinOf(p), st = stateOf(p);
  const addr = p.addresses.find((a) => a.gst_state_code === st) ?? p.addresses[0];
  return {
    source: 'P&C', route: `GET /parties-and-contacts/parties/${partyId}?on=${on}`, party_id: partyId,
    buyer_name: p.legal_name, buyer_mailing_name: p.legal_name, buyer_address_lines: addr ? [...addr.address_lines, ...(addr.locality ? [addr.locality] : [])] : [],
    buyer_state_gst_code: st, buyer_country_code: addr?.country_code ?? (gstin ? 'IN' : null), buyer_pincode: addr?.postal_code ?? null,
    buyer_gstin: gstin, buyer_pan: panOf(p), buyer_registration_type: null, place_of_supply_gst_code: st,
    missing: ['GST Registration type (P3)', ...(addr ? [] : ['Address (not in the sample yet)'])],
  };
}

// ── Items and units: the engine's inventory items ────────────────────────────────────────────────────────────────
export async function items() {
  const [list, codes] = await Promise.all([engine.items(), engine.taxCodes()]);
  return list.map((i) => {
    const tc = codes.find((t) => t.tax_code_id === i.default_tax_code_id);
    const rate = tc ? Number(tc.components.find((x) => x.kind === 'igst')?.rate ?? 0) : null;
    return { item_code: i.item_id, display_name: i.name, unit_code: i.unit, hsn_sac: i.hsn_sac, gst_rate: rate, kind: i.kind, tax_code: tc?.code ?? null };
  });
}
export async function units() {
  return [...new Set((await engine.items()).map((i) => i.unit))].map((u) => ({ unit_code: u, display_name: u, uqc: u }));
}
export const createItem = (b: { name?: string }) => { throw notSaved(`Stock item "${b.name ?? ''}"`, 'the engine has an item route (be_flow 105) that this app does not call yet. Use the two sample items.', 'engine'); };
export const createUnit = () => { throw notSaved('The unit', 'units come with the engine items (E16).', 'engine'); };

export type { Ctx };
