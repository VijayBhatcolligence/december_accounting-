# 004 · Dispatch, consignee, e-way bill and delivery-note print fields

Date: 11-Dec-2026 · Author: own (Agent 4) · Task #19 · State: **proposal. No migration before Bijay's yes.**
Asked by: Bijay's answer to Q-13 (11-Dec): "Backend 1.1: do as Aryan says (his 'details' box). Backend 1.2: define proper tables for these fields, researched and professional, with the module separation kept."

## Inputs

| Date | Who | What | Effect |
| --- | --- | --- | --- |
| 11-Dec-2026 | Bijay | Q-13 split: 1.1 → `details`; 1.2 → proper tables | This note (1.2 only) |
| 11-Dec-2026 | Bijay | Q-07: ship-to = a P&C party address picked on the invoice; Sales Order = Sales module | Consignee and order homes |
| 11-Dec-2026 | Bijay | Q-12: neutral core API; Tally's words in the app's adapter | Screen settings |
| 11-Dec-2026 | ui / integration | `team/results/TA3.md` rows 38, 41–44, 47, 51, 52, 56, 73, 74, 64 | The field list |
| 2-Dec-2026 | analyst | `03_tally/reference/tally_storage_research.md` rows A, 4, 5 | Tally's storage |
| Today | Backend 1.2 | `tally.document_detail` (0006 + 0010): one wide Tally-layer table, about 50 columns: order, dispatch, party snapshot, consignee, e-way, notes | What is replaced |

## 1. Problem

- **TA3 says 38 fields are parked in the engine's `details`.** Its own breakdown adds to **37**:
  - Dispatch 7
  - e-Way 9
  - Delivery Note print 6
  - Buyer's Debit Note No. 1
  - Sales order details 4
  - Inventory links 2
  - P&C addresses 2
  - Screen settings 2
  - Consignee 2
  - SAC 1
  - Note GST switch 1
  - One field is unaccounted for: to reconcile with integration.
- Row 64's 8 export fields (shipping bill, ports) are "missing". They are listed here as the next step, not counted in the 38.
- On Backend 1.2 the same fields sit in one Tally-layer table, `tally.document_detail`. It mixes four owners' facts, so nobody answers "what does this field mean, and who reads it next?"

## 2. What the law and Tally say

| Point | Says | Known from |
| --- | --- | --- |
| e-way bill | Needed for a movement of goods above ₹50,000 consignment value (with exceptions). Form GST EWB-01 has **Part A** (supplier and recipient GSTIN, place of dispatch, place of delivery, document no and date, value, HSN, reason for transport, transport document no) and **Part B** (vehicle number). Part B may be updated when the vehicle changes. Validity runs by distance | CGST Rules 2017, rule 138 and Form EWB-01: **to verify against the notified text** (no source file in the repo yet) |
| Who generates it | Supplier, recipient or transporter | Rule 138: **to verify** |
| Tally, Dispatch Details | Dispatch Doc No., Dispatched through, Destination, Carrier Name/Agent, Bill of Lading/LR-RR No. + Date, Motor Vehicle No. | Our screen (TA3 row 42), 0006 comments from the video frames |
| Tally, e-Way Bill | No., Date, Dispatch from, Ship to, Transporter Name / ID, Mode, Doc/Lading No. + Date, Vehicle No., Vehicle Type; XML `EWAYBILLDETAILS.LIST`; document type "Tax Invoice", sub type "Supply" | 0010 comments; research A (tag to verify) |
| Tally, Consignee | `CONSIGNEE*` block on the voucher (name, address, state, PIN, GSTIN) | 0010 comments; research A [S10] |
| Tally, Delivery Note | Carries dispatch details; tracking no. links the invoice line to it | Research row 4 |

## 3. How others model it

| System | Where dispatch / transport sits | Where the e-way bill sits | Source (read 11-Dec-2026) |
| --- | --- | --- | --- |
| ERPNext 15 | **On the Delivery Note** (stock module): `transporter` (link to Supplier), `transporter_name`, `driver`, `lr_no`, `lr_date`, `vehicle_no`, `dispatch_address_name`, `shipping_address_name`, `company_address` (links to Address) | **India Compliance app** (separate GST module): custom fields `gst_transporter_id`, `mode_of_transport`, `gst_vehicle_type`, `distance`, `ewaybill`; an **`e-Waybill Log`** doctype: number, valid until, cancelled, cancel reason / remark, extension, reference document | github frappe/erpnext version-15 `delivery_note.json`; resilient-tech/india-compliance version-15 `custom_fields.py`, `e_waybill_log.json` |
| Odoo 17 | – | **India e-waybill module** (`l10n_in_edi_ewaybill`) adds to the invoice: type (document / sub-type table), distance, mode, vehicle no / type, transport doc no / date, transporter (a partner) | github odoo 17.0 `l10n_in_edi_ewaybill/models/account_move.py`, `ewaybill_type.py` |
| Aryan's engine `f98e5ac` | None (no vehicle, transporter or e-way column found by search) | None → `details` | grep of `backend/capabilities` |

**Pattern:**
- The transporter is a **party** (ERPNext: Supplier; Odoo: partner), not text.
- Addresses are **links** to the party's addresses.
- The e-way bill is a **compliance record of its own**, with a life (generated, Part B updated, extended, cancelled). It is kept in a **GST module**, apart from sales and stock.

## 4. Options

### A. Keep one wide Tally-layer table (today)
- **Means:** no work, but it breaks Q-12 (the Tally layer is the adapter's job) and mixes four owners. The e-way bill has no life (cancel, extend, Part B update).

### B. One "logistics details" table per document, owned by Sales
- **Means:** simpler, but GST compliance (e-way, export) and transport sit in Sales. A delivery note (Inventory) would have to write to Sales.

### C. Proper tables by owner (recommended)

| Context | Table (proposed name) | Holds | TA3 rows |
| --- | --- | --- | --- |
| **Sales** | `sales.document_party` (one per sales document) | Bill-to: party id + snapshot (name, mailing name, address, state, PIN, GSTIN, registration type). Ship-to / consignee: P&C party id + **location id** picked on the invoice (Q-07) + snapshot ("keep what you used"). Place of supply | 41 (2), part of 39 |
| **Sales** | `sales.document_terms` | Order no(s) as typed or as a link to `sales.sales_order` (Q-07), mode / terms of payment, other references, terms of delivery | 47 (4) |
| **Sales** | sales note header | Buyer's debit note no + date; `with_gst` (GST note or financial note) | 74 (1), 73 (1) |
| **Sales** | sales line | SAC / HSN as used (snapshot of the item / ledger's code) | 56 (1) |
| **Inventory (Dispatch)** | `inv.shipment` (one transport leg; one shipment can serve a delivery note and its invoice) | Dispatch doc no, dispatched through, destination, **carrier = P&C party id** + name snapshot, transporter GSTIN / ID, LR-RR / bill of lading no + date, mode (road / rail / air / ship), vehicle no, vehicle type, from location id (our P&C address), to location id (the ship-to) | 42 (7); the transport half of 43 |
| **Inventory** | `inv.shipment_document` | Which documents a shipment serves (delivery note, sales invoice) | links |
| **Inventory** | delivery note line | Rate, intended sales ledger, order line link, tracking no (= the DN number the invoice line quotes) | 51 (6), 52 (2) |
| **GST compliance** (new context, see §5) | `gst.eway_bill` | E-way bill no, generated at, valid until, document type + sub type, supply / transaction type, from GSTIN + place / PIN, to GSTIN + place / PIN (copies at generation), value, distance, status (active / cancelled / extended), cancel reason, generated by (supplier / recipient / transporter); link to the shipment and the document(s) | the e-way half of 43; 44 (2) |
| **GST compliance** | `gst.eway_bill_part_b` (history) | Each Part B update: vehicle no, mode, transport doc no + date, from place, reason, at. The current row = what Tally shows | part of 43 |
| **GST compliance** | `gst.export_detail` (Scenario C, next) | Shipping bill no + date, port code, port of loading / discharge, country to, vessel / flight, LUT reference | 64 (8): next note, not in the 38 |
| **App adapter** (Q-12) | No backend table | Voucher mode (Item / Accounting Invoice / As Voucher), "Provide GST / e-Way Bill details". Screen state, not business facts. If Tally's re-open view must persist, a Tally-only setting keyed to the document id (to agree with integration) | 38 (2) |

- **Rules carried as database checks:**
  - mode and vehicle-type lists;
  - Part B only on an active e-way bill;
  - an e-way bill number once per company;
  - a cancelled e-way bill is never edited;
  - the snapshot is written once at issue;
  - the carrier and the ship-to are P&C ids.
- **Who reads it next:**
  - The invoice print reads `document_party`, `document_terms` and the shipment.
  - The GSTR-1 / e-way reports read `gst.eway_bill`.
  - Place of supply reads the ship-to (tax).
  - The delivery note and the invoice share the shipment.

### D. Everything in one GST context
- **Means:** puts commercial terms and transport (not tax) under GST. Rejected.

## 5. Choice and why

**C.** Each fact goes to the part that owns its meaning:
- **Sales:** what was agreed with the buyer and where it goes.
- **Inventory / Dispatch:** how the goods physically move.
- **GST compliance:** the statutory e-way record and its life.
- **Adapter:** screen settings (Q-12).

This is how ERPNext (Delivery Note + India Compliance) and Odoo (India e-waybill module) separate it. The transporter and the addresses become P&C ids, not typed text, as Q-07 asks for the ship-to.

**A new context, "GST compliance":** EV-001 and Scenario A ask for the e-way bill Part A / B, and Scenario C asks for the export details and LUT. So an event needs it (brief rule). The IRN / e-invoice fields (research A) belong here too, later. The tax codes and rates stay with Core's tax setup until a note says otherwise.

**On Backend 1.1:** follow Aryan: the fields go in `details` (Q-13). Each one is listed in the gap report as "parked, no proper field". Nothing changes in his engine.

## 6. Later cost

| Item | Cost |
| --- | --- |
| e-way generation through the GST portal (API) | A GST-compliance service; out of scope (Tally also needs its own connector) |
| Consolidated e-way bill (several bills, one vehicle) | A table in GST compliance when an event needs it |
| One shipment, several invoices | Covered by `shipment_document` |
| Part B history | Covered; the screen shows the latest |

## 7. Migration impact (after Bijay's yes)

- **New:**
  - `sales.document_party`
  - `sales.document_terms`
  - `inv.shipment`
  - `inv.shipment_document`
  - `gst.eway_bill`
  - `gst.eway_bill_part_b`
  - later `gst.export_detail`
- **Changed:** the delivery note line (Inventory) and the sales note header and line.
- **`tally.document_detail` (about 50 columns):** rows split into the new tables by group. The table stays until Bijay says it may go (nothing deleted without his yes).
- **Modules:** `vouchers/document_detail.ts` and `sales` write through the new owners' services.
- **Tests:** an Event 001 invoice with a consignee and an e-way bill; a delivery note and its invoice sharing one shipment; a Part B update; a cancelled e-way bill refused for edit.

## 8. Short card (plain words, for Bijay)

- **Title:** Dispatch, consignee and e-way bill fields in our backend: one table per owner.
- **Problem:**
  - Today 38 fields (dispatch, e-way bill, consignee, delivery-note print, order terms) sit in one "everything" table in the Tally layer.
  - On Aryan's engine they sit in the free `details` box, as you agreed for 1.1.
  - For our backend you asked for proper tables.
- **Options:**
  - **A · Keep one wide table.** No work, but mixed owners, and an e-way bill cannot be cancelled or have its vehicle changed.
  - **B · One table in Sales.** Simpler, but transport and GST rules sit in Sales, and a delivery note would write into Sales.
  - **C · One table per owner.**
    - Sales keeps buyer and ship-to (picked from the party's addresses) and the order terms.
    - Inventory keeps the shipment: transporter, LR, vehicle.
    - A GST part keeps the e-way bill, with its cancel and vehicle changes.
    - Screen settings stay in the app.
- **Recommend:** C
- **Why:**
  - Each fact sits with the part that owns its meaning.
  - It is how ERPNext and Odoo do it for India.
  - The transporter and the addresses are picked, not typed.
  - The e-way bill keeps its legal history.
  - The Tally screen is unchanged.
