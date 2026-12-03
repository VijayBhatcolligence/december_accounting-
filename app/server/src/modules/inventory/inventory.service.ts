// INVENTORY · units and stock items. Setup item SET-09. Tally: Create > Unit; Create > Stock Item (unit, GST, HSN, rate).
// OURS: tally.unit and tally.stock_item (GAP-001, Q9: core has no unit or item master; moved out of core's inv schema by
// 0005). Every field of Tally's Unit Creation (frame t_0400) and Stock Item Creation (frame t_0438). Stock quantities and
// valuation come with milestone M6; the book is periodic, so a sale posts no cost.
import { WORKSPACE as WS } from '../../config';
import { insert, type Tx } from '../../db/pool';
import { AppError } from '../../shared/errors';
import { requireCompany } from '../company/company.service';

export interface UnitInput {
  type?: 'simple'; // Tally "Type" (compound units not built)
  symbol: string;
  formalName: string;
  uqc?: string; // empty or "Not Applicable" = none (Tally's default, frame t_0400)
  decimalPlaces?: number;
}

export async function createUnit(c: Tx, input: UnitInput) {
  await requireCompany(c);
  const symbol = input.symbol.trim().toUpperCase();
  if (!symbol) throw new AppError('MISSING_REQUIRED_DETAILS', 'Symbol is required', 400, 'symbol');
  if ((input.type ?? 'simple') !== 'simple') throw new AppError('NOT_SUPPORTED_YET', 'Compound units are not built yet', 400, 'type');
  const uqcIn = (input.uqc ?? '').trim().toUpperCase();
  const uqc = uqcIn === '' || uqcIn === 'NOT APPLICABLE' ? null : uqcIn;
  if (uqc !== null && !/^[A-Z]{3}$/.test(uqc)) throw new AppError('UQC_NOT_VALID', 'The GST unit (UQC) is three letters, e.g. NOS, or Not Applicable', 400, 'uqc');
  if (!(Number.isInteger(input.decimalPlaces ?? 0) && (input.decimalPlaces ?? 0) >= 0 && (input.decimalPlaces ?? 0) <= 4)) throw new AppError('INPUT_NOT_VALID', 'Number of decimal places is 0 to 4', 400, 'decimalPlaces');
  return insert(c, 'tally.unit', {
    workspace_id: WS, unit_code: symbol, display_name: input.formalName.trim() || symbol, uqc, decimal_places: input.decimalPlaces ?? 0,
  });
}

export async function listUnits(c: Tx) {
  return (await c.query('SELECT unit_code, display_name, uqc, decimal_places FROM tally.unit WHERE workspace_id = $1 ORDER BY unit_code', [WS])).rows;
}

export interface ItemInput {
  name: string;
  alias?: string;
  stockGroup?: string; // Tally "Under" (Primary only: stock groups not built)
  unit: string;
  gstApplicable?: boolean;
  hsnSacDetails?: 'as_per_company_group' | 'specify_here';
  hsnSac?: string;
  hsnDescription?: string;
  gstRateDetails?: 'as_per_company_group' | 'specify_here';
  taxabilityType?: 'taxable' | 'exempt' | 'nil_rated' | 'non_gst';
  gstRate?: number;
  typeOfSupply?: 'goods' | 'services' | 'capital_goods';
  rateOfDuty?: number;
  openingQuantity?: number;
  openingRate?: number;
  openingValue?: number;
}

export async function createItem(c: Tx, input: ItemInput) {
  await requireCompany(c);
  const name = input.name.trim();
  if (!name) throw new AppError('MISSING_REQUIRED_DETAILS', 'Item name is required', 400, 'name');
  if ((input.stockGroup ?? 'Primary') !== 'Primary') throw new AppError('NOT_SUPPORTED_YET', 'Stock groups are not built yet: Under is Primary', 400, 'stockGroup');
  if (input.openingQuantity || input.openingValue) throw new AppError('NOT_SUPPORTED_YET', 'Opening stock is not built yet (gap)', 400, 'openingQuantity');
  const unit = input.unit.trim().toUpperCase();
  if (!(await c.query('SELECT 1 FROM tally.unit WHERE workspace_id = $1 AND unit_code = $2', [WS, unit])).rows.length)
    throw new AppError('UNIT_NOT_FOUND', `No unit ${unit}: create it first (Create > Unit)`, 400, 'unit');
  const gst = input.gstApplicable ?? true;
  const hsnHere = gst && (input.hsnSacDetails ?? 'specify_here') === 'specify_here';
  const rateHere = gst && (input.gstRateDetails ?? 'specify_here') === 'specify_here';
  if (hsnHere && !/^[0-9]{4,8}$/.test(input.hsnSac?.trim() ?? '')) throw new AppError('HSN_NOT_VALID', 'HSN/SAC is 4 to 8 digits', 400, 'hsnSac');
  const taxability = rateHere ? (input.taxabilityType ?? 'taxable') : null;
  if (taxability === 'taxable' && !(input.gstRate! > 0 && input.gstRate! <= 100)) throw new AppError('MISSING_REQUIRED_DETAILS', 'GST rate is required for a taxable item', 400, 'gstRate');
  const { rows } = await c.query('SELECT count(*)::int AS n FROM tally.stock_item WHERE workspace_id = $1', [WS]);
  const code = `IT-${String(rows[0].n + 1).padStart(4, '0')}`;
  return insert(c, 'tally.stock_item', {
    workspace_id: WS, item_code: code, display_name: name, alias: input.alias?.trim() || null, stock_group: 'Primary', unit_code: unit,
    gst_applicable: gst, hsn_sac_details: gst ? (input.hsnSacDetails ?? 'specify_here') : null, hsn_sac: hsnHere ? input.hsnSac!.trim() : null,
    hsn_description: hsnHere ? input.hsnDescription?.trim() || null : null, gst_rate_details: gst ? (input.gstRateDetails ?? 'specify_here') : null,
    taxability_type: taxability, gst_rate: taxability === 'taxable' ? input.gstRate : taxability ? 0 : null,
    type_of_supply: gst ? (input.typeOfSupply ?? 'goods') : null, rate_of_duty: input.rateOfDuty ?? null,
  });
}

export async function listItems(c: Tx) {
  return (await c.query('SELECT item_code, display_name, alias, unit_code, hsn_sac, hsn_description, gst_applicable, taxability_type, gst_rate, type_of_supply FROM tally.stock_item WHERE workspace_id = $1 ORDER BY display_name', [WS])).rows;
}

export async function getItem(c: Tx, itemCode: string) {
  const { rows } = await c.query('SELECT * FROM tally.stock_item WHERE workspace_id = $1 AND item_code = $2', [WS, itemCode]);
  if (!rows[0]) throw new AppError('ITEM_NOT_FOUND', `No stock item ${itemCode}`, 400);
  return rows[0] as { item_code: string; display_name: string; unit_code: string; hsn_sac: string | null; gst_applicable: boolean; gst_rate: number | null };
}
