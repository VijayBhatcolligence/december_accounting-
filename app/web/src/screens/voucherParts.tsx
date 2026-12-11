// Tally's voucher sub-screens, shared by the voucher screens (03_tally/fields/02_voucher_fields_from_video.md):
// Order Details, Dispatch Details, Party Details (read-only, from P&C), Bank Allocations.
import type { ReactNode } from 'react';
import { get, showDate } from '../api';
import { Field, useLoad } from '../ui';

export type Dispatch = { dispatchDocNo: string; dispatchedThrough: string; destination: string; carrierName: string; billOfLadingNo: string; billOfLadingDate: string; motorVehicleNo: string };
export const blankDispatch: Dispatch = { dispatchDocNo: '', dispatchedThrough: '', destination: '', carrierName: '', billOfLadingNo: '', billOfLadingDate: '', motorVehicleNo: '' };
export type OrderDetails = { orderNo: string; termsOfPayment: string; otherReferences: string; termsOfDelivery: string };
export const blankOrder: OrderDetails = { orderNo: '', termsOfPayment: '', otherReferences: '', termsOfDelivery: '' };

const trimmed = <T extends Record<string, string>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
export const dispatchBody = (d: Dispatch) => trimmed(d);

export function OrderDetailsPart({ v, on, withOrderNo, readOnly, bare }: { v: OrderDetails; on: (v: OrderDetails) => void; withOrderNo: boolean; readOnly?: boolean; bare?: boolean }) {
  const set = (k: keyof OrderDetails) => (e: { target: { value: string } }) => on({ ...v, [k]: e.target.value });
  const fields = (
    <>
      {withOrderNo && <Field label="Order no."><input value={v.orderNo} onChange={set('orderNo')} readOnly={readOnly} placeholder="SO 0391" /></Field>}
      <Field label="Mode/Terms of Payment"><input value={v.termsOfPayment} onChange={set('termsOfPayment')} readOnly={readOnly} placeholder="30 Days" /></Field>
      <Field label="Other References"><input value={v.otherReferences} onChange={set('otherReferences')} readOnly={readOnly} /></Field>
      <Field label="Terms of Delivery"><input value={v.termsOfDelivery} onChange={set('termsOfDelivery')} readOnly={readOnly} /></Field>
    </>
  );
  if (bare) return fields; // inside a sub-screen that has its own heading (the delivery note's Order Details)
  return (
    <fieldset className="subscreen">
      <legend>Order Details</legend>
      {fields}
    </fieldset>
  );
}

/** Tally's Dispatch Details. The Sales Order has no "Dispatch Doc No." (frame 493); the delivery note and invoice do (620). */
export type DnPick = { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void };
export function DispatchPart({ v, on, withDocNo = true, deliveryNote, bare }: { v: Dispatch; on: (v: Dispatch) => void; withDocNo?: boolean; deliveryNote?: DnPick; bare?: boolean }) {
  const set = (k: keyof Dispatch) => (e: { target: { value: string } }) => on({ ...v, [k]: e.target.value });
  const Box = bare ? BareBox : SubBox;
  return (
    <Box legend="Dispatch Details">
      {/* Tally shows it here, first in Dispatch Details (variant 001c, inv_01: the list of the party's delivery notes) */}
      {deliveryNote && !deliveryNote.options.length && (
        <Field label="Delivery Note No(s)" note="Typed: the engine cannot list delivery notes yet (E19). Comma between several.">
          <input value={deliveryNote.value} onChange={(e) => deliveryNote.onChange(e.target.value)} />
        </Field>
      )}
      {deliveryNote && !!deliveryNote.options.length && (
        <Field label="Delivery Note No(s)">
          <select value={deliveryNote.value} onChange={(e) => deliveryNote.onChange(e.target.value)}>
            <option value="">♦ Not Applicable</option>
            {deliveryNote.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
      )}
      {withDocNo && <Field label="Dispatch Doc No."><input value={v.dispatchDocNo} onChange={set('dispatchDocNo')} /></Field>}
      <Field label="Dispatched through"><input value={v.dispatchedThrough} onChange={set('dispatchedThrough')} /></Field>
      <Field label="Destination"><input value={v.destination} onChange={set('destination')} /></Field>
      <Field label="Carrier Name/Agent"><input value={v.carrierName} onChange={set('carrierName')} /></Field>
      <Field label="Bill of Lading/LR-RR No."><input value={v.billOfLadingNo} onChange={set('billOfLadingNo')} /></Field>
      <Field label="Date" note="of the Bill of Lading/LR-RR"><input type="date" value={v.billOfLadingDate} onChange={set('billOfLadingDate')} /></Field>
      <Field label="Motor Vehicle No."><input value={v.motorVehicleNo} onChange={set('motorVehicleNo')} /></Field>
    </Box>
  );
}

/** A sub-screen inline (a fieldset with its legend), or bare inside a pop-up, which has its own title. */
function SubBox({ legend, children, className = 'subscreen' }: { legend: string; children: ReactNode; className?: string }) {
  return <fieldset className={className}><legend>{legend}</legend>{children}</fieldset>;
}
function BareBox({ children }: { legend: string; children: ReactNode; className?: string }) {
  return <>{children}</>;
}

type Snapshot = {
  buyer_name: string; buyer_mailing_name: string; buyer_address_lines: string[] | null; buyer_state_gst_code: string | null; buyer_country_code: string | null;
  buyer_registration_type: string | null; buyer_gstin: string | null; place_of_supply_gst_code: string | null; buyer_pincode: string | null; buyer_pan: string | null;
};

/** Party Details as Tally fills them from the party (invoice_03), read from P&C (R1 · GET /parties-and-contacts/parties/{id}?on=<voucher date>). */
export function PartyDetailsPart({ debtorAccountId, date, bare }: { debtorAccountId: string; date?: string; bare?: boolean }) {
  const pc = useLoad(() => (debtorAccountId && date ? get<Snapshot & { route: string; missing: string[] }>(`/api/customers/${debtorAccountId}/party-details?on=${date}`) : Promise.resolve(null)), [debtorAccountId, date]);
  const states = useLoad(() => get<{ gst_code: string; display_name: string }[]>('/api/states'));
  const st = (code: string | null) => states.data?.find((x) => x.gst_code === code)?.display_name ?? code ?? '';
  const d = pc.data;
  if (!d) return pc.error ? <p className="problem">Party Details: P&amp;C not reached ({(pc.error as Error).message})</p> : bare ? <p className="muted">Reading the party from P&amp;C…</p> : null;
  const Box = bare ? BareBox : SubBox;
  return (
    <Box legend="Party Details" className="subscreen subscreen--readonly">
      <p className="note">Read-only for now (decision Q-14). From Parties and Contacts, as on {showDate(date)} ({d.route.split('?')[0]})</p>
      <Field label="Buyer (Bill to)"><output>{d.buyer_name}</output></Field>
      <Field label="Mailing Name" note="P&C has no mailing name: the legal name"><output>{d.buyer_mailing_name ?? ''}</output></Field>
      <Field label="Address" note={d.buyer_address_lines?.length ? undefined : 'not in P&C for this party yet'}><output>{(d.buyer_address_lines ?? []).join(', ')}</output></Field>
      <Field label="State"><output>{st(d.buyer_state_gst_code)}</output></Field>
      <Field label="Country"><output>{d.buyer_country_code === 'IN' ? 'India' : (d.buyer_country_code ?? '')}</output></Field>
      <Field label="GST Registration type" note="no place in P&C yet (P3, next push)"><output></output></Field>
      <Field label="GSTIN/UIN"><output>{d.buyer_gstin ?? ''}</output></Field>
      <Field label="Place of Supply"><output>{st(d.place_of_supply_gst_code ?? d.buyer_state_gst_code)}</output></Field>
    </Box>
  );
}

// ---------------------------------------------------------------- Consignee (Ship to) and e-Way Bill (Event 001, migration 0010)
export type Consignee = { same: boolean; name: string; addressLines: string; stateGstCode: string; pincode: string; gstin: string };
export const blankConsignee: Consignee = { same: true, name: '', addressLines: '', stateGstCode: '', pincode: '', gstin: '' };
/** Left as the buyer, nothing is sent: the server copies the buyer, as Tally does (CONSIGNEE* = buyer in its XML). */
export const consigneeBody = (c: Consignee) =>
  c.same ? undefined : {
    name: c.name.trim() || undefined, addressLines: c.addressLines.split(',').map((l) => l.trim()).filter(Boolean), stateGstCode: c.stateGstCode || undefined,
    pincode: c.pincode.trim() || undefined, gstin: c.gstin.trim() || undefined,
  };

export function ConsigneePart({ v, on }: { v: Consignee; on: (v: Consignee) => void }) {
  const states = useLoad(() => get<{ gst_code: string; display_name: string }[]>('/api/states'));
  const set = (k: keyof Consignee) => (e: { target: { value: string } }) => on({ ...v, [k]: e.target.value });
  return (
    <fieldset className="subscreen">
      <legend>Consignee (Ship to)</legend>
      <Field label="Same as Buyer (Bill to)" note="Tally fills the consignee with the buyer">
        <select value={v.same ? 'yes' : 'no'} onChange={(e) => on({ ...v, same: e.target.value === 'yes' })}><option value="yes">Yes</option><option value="no">No</option></select>
      </Field>
      {!v.same && (
        <>
          <Field label="Consignee name"><input value={v.name} onChange={set('name')} /></Field>
          <Field label="Address" note="Lines separated by commas"><input value={v.addressLines} onChange={set('addressLines')} /></Field>
          <Field label="State">
            <select value={v.stateGstCode} onChange={set('stateGstCode')}><option value="">Same as buyer</option>{states.data?.map((x) => <option key={x.gst_code} value={x.gst_code}>{x.display_name}</option>)}</select>
          </Field>
          <Field label="Pincode"><input value={v.pincode} onChange={set('pincode')} inputMode="numeric" /></Field>
          <Field label="GSTIN/UIN"><input value={v.gstin} onChange={set('gstin')} /></Field>
        </>
      )}
    </fieldset>
  );
}

export type Eway = {
  billNo: string; billDate: string; dispatchFrom: string; shipTo: string; transporterName: string; transporterId: string; mode: string; docNo: string; docDate: string;
  vehicleNo: string; vehicleType: string;
};
export const blankEway: Eway = { billNo: '', billDate: '', dispatchFrom: '', shipTo: '', transporterName: '', transporterId: '', mode: '', docNo: '', docDate: '', vehicleNo: '', vehicleType: '' };
export const ewayBody = (e: Eway) => trimmed(e);

/** Tally's "Additional Details : Local Sales - Taxable" (Statutory Details): e-Way Bill, Place of Party, Transport, Part B. */
export function EwayPart({ v, on, nature, bare }: { v: Eway; on: (v: Eway) => void; nature: string; bare?: boolean }) {
  const set = (k: keyof Eway) => (e: { target: { value: string } }) => on({ ...v, [k]: e.target.value });
  const Box = bare ? BareBox : SubBox;
  return (
    <Box legend={`Additional Details : ${nature}`}>
      <Field label="e-Way Bill No."><input value={v.billNo} onChange={set('billNo')} /></Field>
      <Field label="e-Way Bill Date"><input type="date" value={v.billDate} onChange={set('billDate')} /></Field>
      <Field label="Dispatch from" note="Place of Party"><input value={v.dispatchFrom} onChange={set('dispatchFrom')} /></Field>
      <Field label="Ship to" note="Place of Party"><input value={v.shipTo} onChange={set('shipTo')} /></Field>
      <Field label="Transporter Name"><input value={v.transporterName} onChange={set('transporterName')} placeholder="None" /></Field>
      <Field label="Transporter ID"><input value={v.transporterId} onChange={set('transporterId')} /></Field>
      <Field label="Mode" note="Part B">
        <select value={v.mode} onChange={set('mode')}><option value="">Not Applicable</option><option value="road">Road</option><option value="rail">Rail</option><option value="air">Air</option><option value="ship">Ship</option></select>
      </Field>
      <Field label="Doc/Lading/RR/AirWay No."><input value={v.docNo} onChange={set('docNo')} /></Field>
      <Field label="Doc date"><input type="date" value={v.docDate} onChange={set('docDate')} /></Field>
      <Field label="Vehicle Number"><input value={v.vehicleNo} onChange={set('vehicleNo')} /></Field>
      <Field label="Vehicle Type">
        <select value={v.vehicleType} onChange={set('vehicleType')}><option value="">Not Applicable</option><option value="regular">Regular</option><option value="over_dimensional_cargo">Over Dimensional Cargo</option></select>
      </Field>
    </Box>
  );
}

export type BankAlloc = { transactionType: string; instrumentNo: string; instrumentDate: string; bankName: string };
export const blankBankAlloc: BankAlloc = { transactionType: 'cheque_dd', instrumentNo: '', instrumentDate: '', bankName: '' };

/** Bank Allocations of a bank line (Receipt 2, frame 1218). One allocation for the whole line, as in the video. */
export function BankAllocationPart({ v, on, amount }: { v: BankAlloc; on: (v: BankAlloc) => void; amount: string }) {
  const set = (k: keyof BankAlloc) => (e: { target: { value: string } }) => on({ ...v, [k]: e.target.value });
  return (
    <fieldset className="subscreen">
      <legend>Bank Allocations</legend>
      <Field label="Transaction Type">
        <select value={v.transactionType} onChange={set('transactionType')}>
          <option value="cheque_dd">Cheque/DD</option><option value="e_fund_transfer">e-Fund Transfer</option><option value="upi">UPI</option><option value="others">Others</option>
        </select>
      </Field>
      <Field label="Allocation amount"><input value={amount} readOnly /></Field>
      <Field label="Inst No."><input value={v.instrumentNo} onChange={set('instrumentNo')} /></Field>
      <Field label="Inst Date"><input type="date" value={v.instrumentDate} onChange={set('instrumentDate')} /></Field>
      <Field label="Bank Name"><input value={v.bankName} onChange={set('bankName')} /></Field>
    </fieldset>
  );
}
