// Inventory: units, items, the stock setting (Q-06), goods movements, delivery notes, shipments. SQL on schema `inv` only.
// Periodic (default, Tally's way): a movement moves quantity only. Perpetual: an issue asks Core to post
// Dr Cost of goods sold · Cr Inventory at cost (the document that moves the goods posts the cost).
import * as core from '../core/core.service';
import { type Ctx, dbPaise, money, newId, paise, refuse } from '../kernel';

const qtyText = (q: number) => q.toFixed(3);

// ------------------------------------------------------------------ masters
export async function createUnit(x: Ctx, u: { symbol: string; name: string; uqc?: string | null; decimals?: number }) {
  const id = newId();
  await x.c.query(`INSERT INTO inv.unit_of_measure (company_id, unit_id, symbol, name, uqc, decimals, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [x.companyId, id, u.symbol, u.name, u.uqc ?? null, u.decimals ?? 0, x.user]);
  return { unitId: id, symbol: u.symbol, name: u.name, uqc: u.uqc ?? null, decimals: u.decimals ?? 0 };
}

export interface Item { itemId: string; name: string; unitId: string; unit: string; hsnSac: string | null; gstRate: number | null; standardCost: string | null }
const itemOf = (r: Record<string, unknown>): Item => ({
  itemId: r.item_id as string, name: r.name as string, unitId: r.unit_id as string, unit: r.symbol as string, hsnSac: (r.hsn_sac as string) ?? null,
  gstRate: r.gst_rate === null ? null : Number(r.gst_rate), standardCost: r.standard_cost === null ? null : Number(r.standard_cost).toFixed(4),
});

export async function createItem(x: Ctx, i: { name: string; unitId: string; hsnSac?: string | null; gstRate?: number | null; standardCost?: number | null }) {
  const id = newId();
  await x.c.query(
    `INSERT INTO inv.stock_item (company_id, item_id, name, unit_id, hsn_sac, gst_rate, standard_cost, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8)`,
    [x.companyId, id, i.name, i.unitId, i.hsnSac ?? null, i.gstRate ?? null, i.standardCost ?? null, x.user]);
  return getItem(x, id);
}

export async function getItem(x: Ctx, itemId: string): Promise<Item> {
  const { rows } = await x.c.query(
    `SELECT i.*, u.symbol FROM inv.stock_item i JOIN inv.unit_of_measure u ON u.unit_id = i.unit_id WHERE i.company_id = $1 AND i.item_id = $2`, [x.companyId, itemId]);
  if (!rows[0]) throw refuse('ITEM_NOT_FOUND', `No item ${itemId} in this company`, 404, 'itemId');
  return itemOf(rows[0]);
}

export async function listItems(x: Ctx) {
  const { rows } = await x.c.query(`SELECT i.*, u.symbol FROM inv.stock_item i JOIN inv.unit_of_measure u ON u.unit_id = i.unit_id WHERE i.company_id = $1 ORDER BY i.name`, [x.companyId]);
  return rows.map(itemOf);
}

/** With a new company: the default location and the default stock setting (periodic). */
export async function initCompany(x: Ctx) {
  await x.c.query(`INSERT INTO inv.location (company_id, location_id, name, is_default, created_by) VALUES ($1,$2,'Main location',true,$3)`, [x.companyId, newId(), x.user]);
  await x.c.query(`INSERT INTO inv.stock_setting (company_id, created_by, updated_by) VALUES ($1,$2,$2)`, [x.companyId, x.user]);
}

async function defaultLocation(x: Ctx) {
  const { rows } = await x.c.query(`SELECT location_id FROM inv.location WHERE company_id = $1 AND is_default`, [x.companyId]);
  if (!rows[0]) throw refuse('NO_LOCATION', 'The company has no default stock location');
  return rows[0].location_id as string;
}

export interface StockSetting { stockMethod: 'periodic' | 'perpetual'; costMethod: 'weighted_average' | 'standard'; inventoryAccountId: string | null; cogsAccountId: string | null }

export async function getSettings(x: Ctx): Promise<StockSetting> {
  const { rows } = await x.c.query(`SELECT * FROM inv.stock_setting WHERE company_id = $1`, [x.companyId]);
  if (!rows[0]) return { stockMethod: 'periodic', costMethod: 'weighted_average', inventoryAccountId: null, cogsAccountId: null };
  const r = rows[0];
  return { stockMethod: r.stock_method, costMethod: r.cost_method, inventoryAccountId: r.inventory_account_id, cogsAccountId: r.cogs_account_id };
}

export async function putSettings(x: Ctx, s: StockSetting) {
  if (s.inventoryAccountId) {
    const a = await core.getAccount(x, s.inventoryAccountId);
    if (a.nature !== 'asset' || a.subledger !== 'none') throw refuse('ACCOUNT_NOT_FIT', 'The inventory account must be an asset account without a party', 400, 'inventoryAccountId');
  }
  if (s.cogsAccountId) {
    const a = await core.getAccount(x, s.cogsAccountId);
    if (a.nature !== 'expense') throw refuse('ACCOUNT_NOT_FIT', 'The cost of goods sold account must be an expense account', 400, 'cogsAccountId');
  }
  await x.c.query(
    `INSERT INTO inv.stock_setting (company_id, stock_method, cost_method, inventory_account_id, cogs_account_id, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$6)
     ON CONFLICT (company_id) DO UPDATE SET stock_method = EXCLUDED.stock_method, cost_method = EXCLUDED.cost_method, inventory_account_id = EXCLUDED.inventory_account_id,
       cogs_account_id = EXCLUDED.cogs_account_id, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [x.companyId, s.stockMethod, s.costMethod, s.inventoryAccountId, s.cogsAccountId, x.user]);
  return getSettings(x);
}

// ------------------------------------------------------------------ stock on hand and cost
export async function onHand(x: Ctx, itemId: string) {
  const { rows } = await x.c.query(
    `SELECT coalesce(sum(CASE WHEN m.kind = 'issue' THEN -l.qty ELSE l.qty END), 0) AS qty,
            coalesce(sum(CASE WHEN l.value IS NULL THEN 0 WHEN m.kind = 'issue' THEN -l.qty ELSE l.qty END), 0) AS costed_qty,
            coalesce(sum(CASE WHEN l.value IS NULL THEN 0 WHEN m.kind = 'issue' THEN -l.value ELSE l.value END), 0) AS value
       FROM inv.goods_movement_line l JOIN inv.goods_movement m ON m.movement_id = l.movement_id
      WHERE l.company_id = $1 AND l.item_id = $2`, [x.companyId, itemId]);
  return { itemId, qty: Number(rows[0].qty), costedQty: Number(rows[0].costed_qty), valuePaise: dbPaise(rows[0].value), value: money(dbPaise(rows[0].value)) };
}

/** The unit cost of an issue (perpetual). Weighted average of what is on hand at cost, or the item's standard cost.
 *  No cost known → refused (an exception for a person, never a guess). Cost source to settle with V-24. */
async function unitCost(x: Ctx, itemId: string, method: StockSetting['costMethod']) {
  if (method === 'standard') {
    const it = await getItem(x, itemId);
    if (it.standardCost === null) throw refuse('COST_UNKNOWN', `"${it.name}" has no standard cost`);
    return Number(it.standardCost);
  }
  const h = await onHand(x, itemId);
  if (h.costedQty <= 0 || h.valuePaise <= 0) {
    const it = await getItem(x, itemId);
    throw refuse('COST_UNKNOWN', `"${it.name}": no stock at cost on hand to take a weighted average from (perpetual)`);
  }
  return Math.round((h.valuePaise / 100 / h.costedQty) * 10000) / 10000;
}

// ------------------------------------------------------------------ movements
export interface MoveLineIn { itemId: string; qty: number; unitCost?: number | null; sourceLineId?: string | null }

async function insertMovement(x: Ctx, m: { movementId: string; date: string; kind: string; stockMethod: string; sourceContext: string; sourceDocType: string; sourceDocId: string | null; returnsMovementId?: string | null; journalEntryId?: string | null }, lines: { itemId: string; qty: number; unitCost: number | null; sourceLineId?: string | null }[]) {
  await x.c.query(
    `INSERT INTO inv.goods_movement (company_id, movement_id, movement_date, kind, stock_method, source_context, source_doc_type, source_doc_id, returns_movement_id, journal_entry_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [x.companyId, m.movementId, m.date, m.kind, m.stockMethod, m.sourceContext, m.sourceDocType, m.sourceDocId, m.returnsMovementId ?? null, m.journalEntryId ?? null, x.user]);
  const loc = await defaultLocation(x);
  let n = 0;
  for (const l of lines) {
    const value = l.unitCost === null ? null : money(Math.round(l.qty * l.unitCost * 100));
    await x.c.query(
      `INSERT INTO inv.goods_movement_line (company_id, movement_line_id, movement_id, line_no, item_id, location_id, qty, unit_cost, value, source_line_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [x.companyId, newId(), m.movementId, ++n, l.itemId, loc, qtyText(l.qty), l.unitCost === null ? null : l.unitCost.toFixed(4), value, l.sourceLineId ?? null, x.user]);
  }
}

/** Opening stock or a receipt: quantity (and cost, if given). It posts no journal (an opening balance is a setup task). */
export async function receive(x: Ctx, r: { kind: 'opening' | 'receipt'; date: string; lines: MoveLineIn[] }) {
  const s = await getSettings(x);
  const id = newId();
  for (const l of r.lines) await getItem(x, l.itemId);
  await insertMovement(x, { movementId: id, date: r.date, kind: r.kind, stockMethod: s.stockMethod, sourceContext: 'inventory', sourceDocType: r.kind, sourceDocId: id },
    r.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, unitCost: l.unitCost ?? null })));
  return getMovement(x, id);
}

/** Goods out. Perpetual: Core posts Dr COGS · Cr Inventory at cost, the movement keeps its entry. */
export async function issue(x: Ctx, i: { date: string; sourceContext: 'sales' | 'inventory'; sourceDocType: string; sourceDocId: string; lines: MoveLineIn[] }) {
  const s = await getSettings(x);
  const id = newId();
  const costed: { itemId: string; qty: number; unitCost: number | null; sourceLineId?: string | null }[] = [];
  for (const l of i.lines) {
    await getItem(x, l.itemId);
    costed.push({ itemId: l.itemId, qty: l.qty, unitCost: s.stockMethod === 'perpetual' ? await unitCost(x, l.itemId, s.costMethod) : null, sourceLineId: l.sourceLineId });
  }
  let entryId: string | null = null;
  if (s.stockMethod === 'perpetual') {
    if (!s.inventoryAccountId || !s.cogsAccountId) throw refuse('STOCK_ACCOUNTS_MISSING', 'Perpetual stock needs the inventory and cost of goods sold accounts');
    const total = costed.reduce((t, l) => t + Math.round(l.qty * (l.unitCost as number) * 100), 0);
    if (total > 0) {
      const e = await core.post(x, {
        postingDate: i.date, narration: `Cost of goods issued (${i.sourceDocType})`, source: { context: 'inventory', docType: 'goods_issue', docId: id },
        idempotencyKey: `inventory:issue:${id}`,
        lines: [{ accountId: s.cogsAccountId, debit: total, credit: 0 }, { accountId: s.inventoryAccountId, debit: 0, credit: total }],
      });
      entryId = e.entryId;
    } else throw refuse('COST_UNKNOWN', 'The issue has no cost to post (perpetual)');
  }
  await insertMovement(x, { movementId: id, date: i.date, kind: 'issue', stockMethod: s.stockMethod, sourceContext: i.sourceContext, sourceDocType: i.sourceDocType, sourceDocId: i.sourceDocId, journalEntryId: entryId }, costed);
  const warnings: { code: string; message: string }[] = [];
  for (const l of costed) {
    const h = await onHand(x, l.itemId);
    if (h.qty < 0) warnings.push({ code: 'NEGATIVE_STOCK', message: `${(await getItem(x, l.itemId)).name}: ${h.qty} on hand after this issue` });
  }
  return { ...(await getMovement(x, id)), warnings };
}

/** Goods back after a cancel: a return movement; perpetual also reverses the cost entry through Core. */
export async function returnIssue(x: Ctx, movementId: string, date: string, reason: string) {
  const m = await getMovement(x, movementId);
  if (m.kind !== 'issue') throw refuse('NOT_AN_ISSUE', 'Only an issue is returned');
  let entryId: string | null = null;
  if (m.journalEntryId) {
    const r = await core.reverse(x, m.journalEntryId, { postingDate: date, reason, source: { context: 'inventory', docType: 'goods_return', docId: movementId } });
    entryId = r.reversal.entryId;
  }
  const id = newId();
  await insertMovement(x, { movementId: id, date, kind: 'return', stockMethod: m.stockMethod, sourceContext: m.sourceContext as 'sales', sourceDocType: m.sourceDocType, sourceDocId: m.sourceDocId, returnsMovementId: movementId, journalEntryId: entryId },
    m.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, unitCost: l.unitCost === null ? null : Number(l.unitCost), sourceLineId: l.sourceLineId })));
  return getMovement(x, id);
}

export async function getMovement(x: Ctx, movementId: string) {
  const { rows } = await x.c.query(`SELECT * FROM inv.goods_movement WHERE company_id = $1 AND movement_id = $2`, [x.companyId, movementId]);
  if (!rows[0]) throw refuse('MOVEMENT_NOT_FOUND', 'No such goods movement', 404);
  const m = rows[0];
  const ls = await x.c.query(`SELECT * FROM inv.goods_movement_line WHERE movement_id = $1 ORDER BY line_no`, [movementId]);
  return {
    movementId, date: m.movement_date as string, kind: m.kind as string, stockMethod: m.stock_method as string, sourceContext: m.source_context as string,
    sourceDocType: m.source_doc_type as string, sourceDocId: m.source_doc_id as string | null, journalEntryId: m.journal_entry_id as string | null,
    lines: ls.rows.map((l) => ({ itemId: l.item_id as string, qty: Number(l.qty), unitCost: l.unit_cost === null ? null : Number(l.unit_cost).toFixed(4), value: l.value === null ? null : money(dbPaise(l.value)), sourceLineId: l.source_line_id as string | null })),
  };
}

// ------------------------------------------------------------------ delivery notes and shipments
async function takeDnNumber(x: Ctx) {
  const { rows } = await x.c.query(
    `UPDATE inv.number_series SET next_number = next_number + 1, updated_at = now(), updated_by = $2 WHERE company_id = $1 AND doc_kind = 'delivery_note'
     RETURNING prefix, suffix, next_number - 1 AS n, width`, [x.companyId, x.user]);
  if (!rows[0]) throw refuse('NUMBER_REQUIRED', 'No delivery note series: give dnNo', 400, 'dnNo');
  return `${rows[0].prefix}${String(rows[0].n).padStart(rows[0].width, '0')}${rows[0].suffix}`;
}

export async function putDnSeries(x: Ctx, s: { prefix: string; suffix?: string; nextNumber: number; width: number }) {
  await x.c.query(
    `INSERT INTO inv.number_series (company_id, doc_kind, prefix, suffix, next_number, width, updated_by) VALUES ($1,'delivery_note',$2,$3,$4,$5,$6)
     ON CONFLICT (company_id, doc_kind) DO UPDATE SET prefix = EXCLUDED.prefix, suffix = EXCLUDED.suffix, next_number = EXCLUDED.next_number, width = EXCLUDED.width, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [x.companyId, s.prefix, s.suffix ?? '', s.nextNumber, s.width, x.user]);
}

export interface DnLineIn { itemId: string; qty: number; rate: number | string; salesAccountId?: string | null; orderLineId?: string | null }

export async function createDeliveryNote(x: Ctx, d: { date: string; partyId: string; dnNo?: string | null; narration?: string | null; lines: DnLineIn[] }) {
  const dnId = newId();
  const dnNo = d.dnNo || (await takeDnNumber(x));
  const lineIds = d.lines.map(() => newId());
  const mv = await issue(x, { date: d.date, sourceContext: 'inventory', sourceDocType: 'delivery_note', sourceDocId: dnId, lines: d.lines.map((l, k) => ({ itemId: l.itemId, qty: l.qty, sourceLineId: lineIds[k] })) });
  await x.c.query(`INSERT INTO inv.delivery_note (company_id, delivery_note_id, dn_no, dn_date, party_id, movement_id, narration, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [x.companyId, dnId, dnNo, d.date, d.partyId, mv.movementId, d.narration ?? null, x.user]);
  let n = 0;
  for (const [k, l] of d.lines.entries()) {
    const rate = paise(l.rate);
    await x.c.query(
      `INSERT INTO inv.delivery_note_line (company_id, dn_line_id, delivery_note_id, line_no, item_id, qty, rate, amount, sales_account_id, order_line_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [x.companyId, lineIds[k], dnId, ++n, l.itemId, qtyText(l.qty), money(rate), money(Math.round(l.qty * rate)), l.salesAccountId ?? null, l.orderLineId ?? null, x.user]);
  }
  return { ...(await getDeliveryNote(x, dnId)), warnings: mv.warnings };
}

export async function getDeliveryNote(x: Ctx, dnId: string) {
  const { rows } = await x.c.query(`SELECT * FROM inv.delivery_note WHERE company_id = $1 AND delivery_note_id = $2`, [x.companyId, dnId]);
  if (!rows[0]) throw refuse('DELIVERY_NOTE_NOT_FOUND', 'No such delivery note', 404);
  const d = rows[0];
  const ls = await x.c.query(`SELECT * FROM inv.delivery_note_line WHERE delivery_note_id = $1 ORDER BY line_no`, [dnId]);
  return {
    deliveryNoteId: dnId, dnNo: d.dn_no as string, date: d.dn_date as string, partyId: d.party_id as string, movementId: d.movement_id as string, narration: d.narration as string | null,
    lines: ls.rows.map((l) => ({ dnLineId: l.dn_line_id as string, lineNo: l.line_no as number, itemId: l.item_id as string, qty: Number(l.qty), rate: money(dbPaise(l.rate)), amount: money(dbPaise(l.amount)), salesAccountId: l.sales_account_id as string | null, orderLineId: l.order_line_id as string | null })),
  };
}

export async function getDnLine(x: Ctx, dnLineId: string) {
  const { rows } = await x.c.query(
    `SELECT l.*, d.party_id, d.dn_no FROM inv.delivery_note_line l JOIN inv.delivery_note d ON d.delivery_note_id = l.delivery_note_id WHERE l.company_id = $1 AND l.dn_line_id = $2`,
    [x.companyId, dnLineId]);
  if (!rows[0]) throw refuse('DELIVERY_NOTE_LINE_NOT_FOUND', `No delivery note line ${dnLineId}`, 404, 'deliveryNoteLineId');
  const l = rows[0];
  return { dnLineId, dnNo: l.dn_no as string, partyId: l.party_id as string, itemId: l.item_id as string, qty: Number(l.qty), orderLineId: l.order_line_id as string | null };
}

/** Delivered quantity per order line (for the order's pending). */
export async function deliveredByOrderLine(x: Ctx, orderLineIds: string[]) {
  if (!orderLineIds.length) return new Map<string, number>();
  const { rows } = await x.c.query(`SELECT order_line_id, sum(qty) AS q FROM inv.delivery_note_line WHERE company_id = $1 AND order_line_id = ANY($2::uuid[]) GROUP BY order_line_id`, [x.companyId, orderLineIds]);
  return new Map(rows.map((r) => [r.order_line_id as string, Number(r.q)]));
}

export async function createShipment(x: Ctx, s: {
  date: string; dispatchDocNo?: string | null; dispatchedThrough?: string | null; destination?: string | null; carrierPartyId?: string | null; carrierName?: string | null;
  transporterId?: string | null; lrNo?: string | null; lrDate?: string | null; mode?: string | null; vehicleNo?: string | null; vehicleType?: string | null;
  fromLocationId?: string | null; toLocationId?: string | null; documents: { kind: 'sales_invoice' | 'delivery_note'; id: string }[];
}) {
  const id = newId();
  await x.c.query(
    `INSERT INTO inv.shipment (company_id, shipment_id, shipment_date, dispatch_doc_no, dispatched_through, destination, carrier_party_id, carrier_name, transporter_id, lr_no, lr_date,
       mode, vehicle_no, vehicle_type, from_location_id, to_location_id, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    [x.companyId, id, s.date, s.dispatchDocNo ?? null, s.dispatchedThrough ?? null, s.destination ?? null, s.carrierPartyId ?? null, s.carrierName ?? null, s.transporterId ?? null,
      s.lrNo ?? null, s.lrDate ?? null, s.mode ?? null, s.vehicleNo ?? null, s.vehicleType ?? null, s.fromLocationId ?? null, s.toLocationId ?? null, x.user]);
  for (const d of s.documents) {
    await x.c.query(`INSERT INTO inv.shipment_document (company_id, shipment_id, document_kind, document_id, created_by) VALUES ($1,$2,$3,$4,$5)`, [x.companyId, id, d.kind, d.id, x.user]);
  }
  return getShipment(x, id);
}

export async function getShipment(x: Ctx, shipmentId: string) {
  const { rows } = await x.c.query(`SELECT * FROM inv.shipment WHERE company_id = $1 AND shipment_id = $2`, [x.companyId, shipmentId]);
  if (!rows[0]) throw refuse('SHIPMENT_NOT_FOUND', 'No such shipment', 404);
  const s = rows[0];
  const docs = await x.c.query(`SELECT document_kind, document_id FROM inv.shipment_document WHERE shipment_id = $1 ORDER BY created_at`, [shipmentId]);
  return {
    shipmentId, date: s.shipment_date, dispatchDocNo: s.dispatch_doc_no, dispatchedThrough: s.dispatched_through, destination: s.destination, carrierPartyId: s.carrier_party_id,
    carrierName: s.carrier_name, transporterId: s.transporter_id, lrNo: s.lr_no, lrDate: s.lr_date, mode: s.mode, vehicleNo: s.vehicle_no, vehicleType: s.vehicle_type,
    fromLocationId: s.from_location_id, toLocationId: s.to_location_id, documents: docs.rows.map((d) => ({ kind: d.document_kind, id: d.document_id })),
  };
}
