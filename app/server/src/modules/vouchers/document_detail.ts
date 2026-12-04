// The details Tally keeps on a voucher (tally.document_detail, migration 0006): Tally's own No. for core documents, the
// voucher mode, Order Details, Dispatch Details, the Party Details as printed, the buyer's debit note.
// Party Details are COPIED at issue from P&C (name, address, state, GSTIN) and the account (P&C rule "keep what you used").
import { WORKSPACE as WS } from '../../config';
import { insert, nextNumber, type Tx } from '../../db/pool';
import { AppError } from '../../shared/errors';

export type TallyType = 'Sales' | 'Debit Note' | 'Credit Note' | 'Receipt' | 'Journal' | 'Sales Order' | 'Delivery Note';
export interface Dispatch {
  dispatchDocNo?: string;
  dispatchedThrough?: string;
  destination?: string;
  carrierName?: string;
  billOfLadingNo?: string;
  billOfLadingDate?: string;
  motorVehicleNo?: string;
}
/** Tally's Statutory Details > e-Way Bill Details (invoice_04): all optional, all blank in the Event 001 run. */
export interface EwayInput {
  billNo?: string;
  billDate?: string;
  dispatchFrom?: string;
  shipTo?: string;
  transporterName?: string;
  transporterId?: string;
  mode?: 'road' | 'rail' | 'air' | 'ship';
  docNo?: string;
  docDate?: string;
  vehicleNo?: string;
  vehicleType?: 'regular' | 'over_dimensional_cargo';
}
/** Tally's consignee (ship-to). Left out, it is the buyer, as Tally fills it (CONSIGNEE* = buyer in the XML). */
export interface ConsigneeInput {
  name?: string;
  addressLines?: string[];
  stateGstCode?: string;
  pincode?: string;
  gstin?: string;
}
export interface DetailInput {
  voucherMode?: 'item_invoice' | 'accounting_invoice' | 'as_voucher';
  orderNo?: string;
  termsOfPayment?: string;
  otherReferences?: string;
  termsOfDelivery?: string;
  dispatch?: Dispatch;
  buyerDebitNoteNo?: string;
  buyerDebitNoteDate?: string;
  provideGstDetails?: boolean;
  eway?: EwayInput;
  consignee?: ConsigneeInput;
}

const t = (x?: string | null) => (x && x.trim() ? x.trim() : null);

/** Party Details as Tally prints them, read from P&C and the account at the moment of issue. */
export async function partySnapshot(c: Tx, debtorAccountId: string) {
  const r = (await c.query(
    `SELECT d.account_name, p.legal_name, b.address_lines, b.country_code, b.postal_code, s.gst_code AS state_gst_code, r.registration_type, i.value AS gstin,
            (SELECT pan.value FROM pc.party_identifier pan WHERE pan.party_id = d.party_id AND pan.scheme_code = 'IN_PAN' AND pan.until IS NULL
              ORDER BY pan.recorded_at DESC LIMIT 1) AS pan
       FROM fin.debtor_account d
       JOIN pc.party p ON p.party_id = d.party_id
       LEFT JOIN fin.debtor_location l ON l.debtor_account_id = d.debtor_account_id AND l.usage = 'bill_to' AND l.is_primary AND l.until IS NULL
       LEFT JOIN pc.business_location b ON b.business_location_id = l.business_location_id
       LEFT JOIN fin.gst_state_code s ON s.iso_3166_2 = b.administrative_area_code AND NOT s.legacy
       LEFT JOIN fin.debtor_tax_registration r ON r.debtor_account_id = d.debtor_account_id AND r.is_default AND r.until IS NULL
       LEFT JOIN pc.party_identifier i ON i.party_identifier_id = r.party_identifier_id
      WHERE d.workspace_id = $1 AND d.debtor_account_id = $2`,
    [WS, debtorAccountId],
  )).rows[0];
  if (!r) throw new AppError('CUSTOMER_NOT_FOUND', 'No such customer', 404);
  const state = r.gstin ? String(r.gstin).slice(0, 2) : r.state_gst_code;
  return {
    buyer_name: r.account_name, buyer_mailing_name: r.legal_name, buyer_address_lines: r.address_lines, buyer_state_gst_code: r.state_gst_code,
    buyer_country_code: r.country_code, buyer_registration_type: r.registration_type ?? (r.gstin ? 'regular' : 'unregistered'), buyer_gstin: r.gstin,
    place_of_supply_gst_code: state, buyer_pincode: r.postal_code ?? null, buyer_pan: r.pan ?? null,
  };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Tally fills the consignee with the buyer; the screen may change it (ship to another place). */
function consignee(snap: Awaited<ReturnType<typeof partySnapshot>> | null, x: ConsigneeInput | undefined) {
  if (!snap && !x) return {};
  const gstin = t(x?.gstin) ?? (x?.name ? null : snap?.buyer_gstin ?? null);
  return {
    consignee_name: t(x?.name) ?? snap?.buyer_mailing_name ?? snap?.buyer_name ?? null,
    consignee_address_lines: x?.addressLines?.length ? x.addressLines.map((l) => l.trim()).filter(Boolean) : (snap?.buyer_address_lines ?? null),
    consignee_state_gst_code: t(x?.stateGstCode) ?? snap?.buyer_state_gst_code ?? null,
    consignee_country_code: snap?.buyer_country_code ?? null,
    consignee_pincode: t(x?.pincode) ?? (x?.name ? null : snap?.buyer_pincode ?? null),
    consignee_gstin: gstin,
    consignee_pan: gstin ? gstin.slice(2, 12) : x?.name ? null : (snap?.buyer_pan ?? null),
  };
}

const TYPE_CODE: Record<TallyType, string> = {
  Sales: 'SALES', 'Debit Note': 'DEBIT_NOTE', 'Credit Note': 'CREDIT_NOTE', Receipt: 'RECEIPT', Journal: 'JOURNAL', 'Sales Order': 'SALES_ORDER', 'Delivery Note': 'DELIVERY_NOTE',
};

/** Start of the numbering period that `date` falls in, counted from the restart row's Applicable From (Tally's periodicity). */
export function numberingPeriodStart(from: string, periodicity: string, date: string): string {
  if (periodicity === 'never') return from;
  if (periodicity === 'daily') return date;
  const d0 = new Date(`${from}T00:00:00Z`);
  const d = new Date(`${date}T00:00:00Z`);
  if (periodicity === 'weekly') {
    const weeks = Math.floor((d.getTime() - d0.getTime()) / (7 * 86400000));
    return new Date(d0.getTime() + weeks * 7 * 86400000).toISOString().slice(0, 10);
  }
  const step = periodicity === 'monthly' ? 1 : 12;
  let months = (d.getUTCFullYear() - d0.getUTCFullYear()) * 12 + (d.getUTCMonth() - d0.getUTCMonth());
  months -= months % step;
  const at = (m: number) => new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + m, d0.getUTCDate()));
  let p = at(months);
  if (p > d) p = at(months - step);
  return p.toISOString().slice(0, 10);
}

export interface TallyNumber {
  no: number; // the numerical part, Tally's No. (420)
  period: string | null; // start of its restart period; null when the type has no Restart Numbering row
  text: string; // the voucher number as Tally prints it: prefix + numerical part + suffix ("SI/26-27/0420")
}

/**
 * Tally's next voucher number for a core document of this type, on this date, from Voucher Type Alteration:
 * Starting Number, Width of Numerical Part, Prefill with zero, and the dated Restart / Prefix / Suffix rows in force.
 * Without any row, the series is the plain 1, 2, 3 … that Tally ships with (S2: Sales No. 1).
 */
export async function nextTallyNumber(c: Tx, operatedPartyId: string, type: TallyType, date: string): Promise<TallyNumber> {
  const code = TYPE_CODE[type];
  const vt = (await c.query(
    `SELECT prefix, number_width, starting_number, prefill_with_zero FROM tally.voucher_type WHERE workspace_id = $1 AND voucher_type_code = $2`,
    [WS, code],
  )).rows[0] ?? { prefix: '', number_width: 0, starting_number: 1, prefill_with_zero: false };
  const rows = (await c.query(
    `SELECT kind, applicable_from::text AS applicable_from, starting_number, periodicity, particulars FROM tally.voucher_numbering_row
      WHERE workspace_id = $1 AND voucher_type_code = $2 AND applicable_from <= $3 ORDER BY applicable_from DESC`,
    [WS, code, date],
  )).rows;
  const inForce = (kind: string) => rows.find((r) => r.kind === kind);
  const restart = inForce('restart');
  let key = `tally_no:${type}`;
  let start = Number(vt.starting_number);
  let period: string | null = null;
  if (restart) {
    period = numberingPeriodStart(restart.applicable_from, restart.periodicity, date);
    key = `${key}:${period}`;
    start = Number(restart.starting_number);
  }
  const no = start - 1 + (await nextNumber(c, WS, operatedPartyId, key));
  const digits = vt.prefill_with_zero ? String(no).padStart(Number(vt.number_width), '0') : String(no);
  return { no, period, text: `${inForce('prefix')?.particulars ?? vt.prefix}${digits}${inForce('suffix')?.particulars ?? ''}` };
}

export async function writeDetail(
  c: Tx,
  a: {
    sourceType: 'sales_invoice' | 'voucher'; sourceId: string; type: TallyType; tallyNo: number | null; tallyNoPeriod?: string | null; tallyNumber?: string | null; debtorAccountId: string | null;
    natureOfTransaction?: string | null; d?: DetailInput;
  },
) {
  const d = a.d ?? {};
  if (d.buyerDebitNoteDate && !DATE.test(d.buyerDebitNoteDate)) throw new AppError('DATE_NOT_VALID', "Buyer's debit note date is not a date", 400, 'details.buyerDebitNoteDate');
  const x = d.dispatch ?? {};
  const e = d.eway ?? {};
  for (const [k, v] of [['billDate', e.billDate], ['docDate', e.docDate]] as const)
    if (v && !DATE.test(v)) throw new AppError('DATE_NOT_VALID', 'e-Way Bill date is not a date', 400, `details.eway.${k}`);
  if (d.consignee?.stateGstCode && !/^\d{2}$/.test(d.consignee.stateGstCode)) throw new AppError('STATE_NOT_VALID', 'Consignee state is not a GST state code', 400, 'details.consignee.stateGstCode');
  const snap = a.debtorAccountId ? await partySnapshot(c, a.debtorAccountId) : null;
  // Tally writes the e-Way Bill block on a Sales voucher with GST details: document type "Tax Invoice", sub type "Supply".
  const ewayOn = a.type === 'Sales' && d.provideGstDetails !== false;
  // The voucher's record: an alteration of a posted sales voucher is a new row of the same record, with the same Tally number.
  const recordId = a.sourceType === 'sales_invoice'
    ? ((await c.query('SELECT original_sales_invoice_id FROM fin.sales_invoice WHERE sales_invoice_id = $1', [a.sourceId])).rows[0]?.original_sales_invoice_id ?? a.sourceId)
    : a.sourceId;
  await insert(c, 'tally.document_detail', {
    workspace_id: WS, source_type: a.sourceType, source_id: a.sourceId, record_id: recordId, tally_voucher_type: a.type, tally_voucher_no: a.tallyNo, tally_no_period: a.tallyNoPeriod ?? null, tally_voucher_number: a.tallyNumber ?? null,
    voucher_mode: d.voucherMode ?? null,
    order_no: t(d.orderNo), terms_of_payment: t(d.termsOfPayment), other_references: t(d.otherReferences), terms_of_delivery: t(d.termsOfDelivery),
    dispatch_doc_no: t(x.dispatchDocNo), dispatched_through: t(x.dispatchedThrough), destination: t(x.destination), carrier_name: t(x.carrierName),
    bill_of_lading_no: t(x.billOfLadingNo), bill_of_lading_date: t(x.billOfLadingDate), motor_vehicle_no: t(x.motorVehicleNo),
    ...(snap ?? {}),
    ...(a.sourceType === 'sales_invoice' ? consignee(snap, d.consignee) : {}),
    buyer_debit_note_no: t(d.buyerDebitNoteNo), buyer_debit_note_date: t(d.buyerDebitNoteDate), provide_gst_details: d.provideGstDetails ?? null,
    nature_of_transaction: a.natureOfTransaction ?? null,
    eway_bill_no: t(e.billNo), eway_bill_date: t(e.billDate), eway_dispatch_from: t(e.dispatchFrom), eway_ship_to: t(e.shipTo),
    transporter_name: t(e.transporterName), transporter_id: t(e.transporterId), transport_mode: e.mode ?? null, transport_doc_no: t(e.docNo),
    transport_doc_date: t(e.docDate), vehicle_no: t(e.vehicleNo), vehicle_type: e.vehicleType ?? null,
    eway_document_type: ewayOn ? 'Tax Invoice' : null, eway_sub_type: ewayOn ? 'Supply' : null,
  });
}

export async function readDetail(c: Tx, sourceType: 'sales_invoice' | 'voucher', sourceId: string) {
  return (await c.query(`SELECT * FROM tally.document_detail WHERE workspace_id = $1 AND source_type = $2 AND source_id = $3`, [WS, sourceType, sourceId])).rows[0] ?? null;
}
