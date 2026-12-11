// GST compliance (note 004): the company's registration, e-way bills and their Part B history. SQL on schema `gst` only.
import { gstinProblem } from '../../shared/gstin';
import { type Ctx, dbPaise, money, newId, paise, refuse } from '../kernel';

export async function putRegistration(x: Ctx, r: { gstin: string; registrationType: 'regular' | 'composition'; effectiveFrom: string }) {
  const prob = gstinProblem(r.gstin);
  if (prob) throw refuse('GSTIN_NOT_VALID', `GSTIN ${r.gstin}: ${prob === 'format' ? 'wrong format' : 'check character wrong'}`, 400, 'gstin');
  await x.c.query(
    `INSERT INTO gst.registration (company_id, registration_id, gstin, state_code, registration_type, effective_from, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [x.companyId, newId(), r.gstin, r.gstin.slice(0, 2), r.registrationType, r.effectiveFrom, x.user]);
  return registrationOn(x, r.effectiveFrom);
}

/** The registration in force on a date (the latest that started on or before it). */
export async function registrationOn(x: Ctx, on: string) {
  const { rows } = await x.c.query(
    `SELECT gstin, state_code, registration_type, effective_from FROM gst.registration WHERE company_id = $1 AND effective_from <= $2 ORDER BY effective_from DESC LIMIT 1`,
    [x.companyId, on]);
  if (!rows[0]) return null;
  return { gstin: rows[0].gstin as string, stateCode: rows[0].state_code as string, registrationType: rows[0].registration_type as string, effectiveFrom: rows[0].effective_from as string };
}

export interface PartBIn { vehicleNo?: string | null; mode: 'road' | 'rail' | 'air' | 'ship'; vehicleType?: 'regular' | 'over_dimensional' | null; transportDocNo?: string | null; transportDocDate?: string | null; fromPlace?: string | null; reason: string }

async function addPartB(x: Ctx, ewayBillId: string, b: PartBIn) {
  await x.c.query(
    `INSERT INTO gst.eway_bill_part_b (company_id, part_b_id, eway_bill_id, vehicle_no, mode, vehicle_type, transport_doc_no, transport_doc_date, from_place, reason, recorded_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [x.companyId, newId(), ewayBillId, b.vehicleNo ?? null, b.mode, b.vehicleType ?? null, b.transportDocNo ?? null, b.transportDocDate ?? null, b.fromPlace ?? null, b.reason, x.user]);
}

export async function createEwayBill(x: Ctx, e: {
  ewayBillNo: string; generatedAt: string; validUntil?: string | null; documentKind: 'sales_invoice' | 'delivery_note'; documentId: string;
  docType: string; subType: string; fromGstin: string; toGstin: string; fromPlace?: string | null; fromPin?: string | null; toPlace?: string | null; toPin?: string | null;
  value: number | string; distanceKm?: number | null; shipmentId?: string | null; partB?: Omit<PartBIn, 'reason'> | null;
}) {
  const id = newId();
  await x.c.query(
    `INSERT INTO gst.eway_bill (company_id, eway_bill_id, eway_bill_no, generated_at, valid_until, document_kind, document_id, doc_type, sub_type, from_gstin, to_gstin,
       from_place, from_pin, to_place, to_pin, value, distance_km, shipment_id, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
    [x.companyId, id, e.ewayBillNo, e.generatedAt, e.validUntil ?? null, e.documentKind, e.documentId, e.docType, e.subType, e.fromGstin, e.toGstin,
      e.fromPlace ?? null, e.fromPin ?? null, e.toPlace ?? null, e.toPin ?? null, money(paise(e.value)), e.distanceKm ?? null, e.shipmentId ?? null, x.user]);
  if (e.partB) await addPartB(x, id, { ...e.partB, reason: 'at generation' });
  return getEwayBill(x, id);
}

export async function updatePartB(x: Ctx, ewayBillId: string, b: PartBIn) {
  await getEwayBill(x, ewayBillId);
  await addPartB(x, ewayBillId, b);
  return getEwayBill(x, ewayBillId);
}

export async function cancelEwayBill(x: Ctx, ewayBillId: string, reason: string) {
  await getEwayBill(x, ewayBillId);
  await x.c.query(`UPDATE gst.eway_bill SET status = 'cancelled', cancelled_at = now(), cancel_reason = $3, cancelled_by = $4 WHERE company_id = $1 AND eway_bill_id = $2`,
    [x.companyId, ewayBillId, reason, x.user]);
  return getEwayBill(x, ewayBillId);
}

export async function getEwayBill(x: Ctx, ewayBillId: string) {
  const { rows } = await x.c.query(`SELECT * FROM gst.eway_bill WHERE company_id = $1 AND eway_bill_id = $2`, [x.companyId, ewayBillId]);
  if (!rows[0]) throw refuse('EWAY_NOT_FOUND', 'No such e-way bill', 404);
  const r = rows[0];
  const pb = await x.c.query(`SELECT * FROM gst.eway_bill_part_b WHERE eway_bill_id = $1 ORDER BY recorded_at, part_b_id`, [ewayBillId]);
  const history = pb.rows.map((b) => ({ vehicleNo: b.vehicle_no, mode: b.mode, vehicleType: b.vehicle_type, transportDocNo: b.transport_doc_no, transportDocDate: b.transport_doc_date, fromPlace: b.from_place, reason: b.reason, recordedAt: b.recorded_at }));
  return {
    ewayBillId, ewayBillNo: r.eway_bill_no, generatedAt: r.generated_at, validUntil: r.valid_until, documentKind: r.document_kind, documentId: r.document_id,
    docType: r.doc_type, subType: r.sub_type, fromGstin: r.from_gstin, toGstin: r.to_gstin, fromPlace: r.from_place, fromPin: r.from_pin, toPlace: r.to_place, toPin: r.to_pin,
    value: money(dbPaise(r.value)), distanceKm: r.distance_km, shipmentId: r.shipment_id, status: r.status, cancelReason: r.cancel_reason,
    partB: history.at(-1) ?? null, partBHistory: history,
  };
}
