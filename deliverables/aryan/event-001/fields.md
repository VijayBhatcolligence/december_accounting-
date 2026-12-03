# Event 001 · the fields of TallyPrime's Sales invoice

Source: the real TallyPrime (EDU) run of 3-Dec-2026 on the test data (screens in `screens/`), and Tally's own XML of the
posted voucher (`exports/tally_daybook_2-Dec-26.xml`). Every field the screen and its sub-screens show is listed, also the
ones that were empty in this run. Section G lists what Tally keeps in the voucher without showing it on the screen; the
complete tag list is in `extra/fields_tally_xml.md`.

Columns as in your template. "Where it belongs" is our suggestion. We added one column: **Our app**: where the Tally
maker app keeps the field (table.column). "yes, 0010" means it was missing and was added for this event (migration 0010).

Mandatory: **yes** = needed for this voucher to post as it did; **auto** = Tally filled it and it may be changed;
**no** = optional; **shown** = displayed only, not entered. **Basis:** our reading of the run. We did not try saving with
each field empty, so "yes" is not a tested refusal. Sections G and the last table have no Mandatory column: nothing there
is typed on the screen.

## A. The voucher screen (Accounting Voucher Creation · Sales · Item Invoice) · `invoice_01`, `invoice_07`

| Field on your screen | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|
| Voucher type | Sales | yes | `event_type` = `invoice_approved` (with `source_doc_type` `sales_invoice`) | ENG | `tally.voucher_type` SALES; `fin.sales_invoice.document_type` invoice | F8. Tally's voucher type is how it knows the event. |
| Voucher mode | Item Invoice | auto | none | APP | `tally.document_detail.voucher_mode` | Ctrl+H: Item Invoice / Accounting Invoice / As Voucher (`invoice_00`). XML `VCHENTRYMODE`, `PERSISTEDVIEW`. See README. |
| No. | SI/26-27/0420 | auto | `invoice_no`, `source_doc_no`, part of `source_key` | ENG | `fin.sales_invoice.invoice_no`; `tally.document_detail.tally_voucher_number` **(0010)** and its numerical part 420 in `tally_voucher_no` | From the Sales voucher type's numbering (`extra/screens/setup_10b`). XML `VOUCHERNUMBER`, `NUMBERINGSTYLE` Auto Retain. |
| Date | 2-Dec-26 | yes | `invoice_date`, `event_date` | ENG | `fin.sales_invoice.invoice_date`, `posting_date` | F2. XML `DATE` 20261202; also `EFFECTIVEDATE` (same here). |
| Day | Wednesday | shown | none | APP | derived | Printed under the date. |
| Party A/c name | Ganesh Engineering | yes | `customer_party_id` | PNC (the id goes to ENG) | `fin.sales_invoice.debtor_account_id` → `fin.debtor_account.party_id` → `pc.party` | A ledger under **Sundry Debtors** (= your Trade Receivables). XML `PARTYLEDGERNAME`, `PARTYNAME`. |
| Current balance (party) | 5,90,000.00 Dr after posting; blank before | shown | none | ENG (read) | computed from the journal | `after_03`. |
| Sales ledger | Sales – Domestic | yes (Item Invoice) | **none** | ENG | `fin.sales_invoice_line.ledger_account_code` | A ledger under **Sales Accounts**. The user picks the revenue account on the screen; the form has no fact for it. See README "did not fit" 1. |
| Current balance (sales ledger) | 5,00,000.00 Cr after posting | shown | none | ENG (read) | computed | |
| Name of Item | Hydraulic Valve | yes (Item Invoice) | none | OTHER (inventory) | `fin.sales_invoice_line.inventory_item_code` → `tally.stock_item` | XML `STOCKITEMNAME`. HSN 8481, 18 %, Goods come from the item master (G below). |
| Quantity | 100 NOS | yes | none | OTHER | `fin.sales_invoice_line.quantity` | XML `ACTUALQTY` and `BILLEDQTY` (both 100 NOS; they differ only with F11 "Actual and billed quantity"). |
| Rate | 5,000.00 | yes (amount must result) | none | OTHER | `fin.sales_invoice_line_detail.rate` | XML `RATE` 5000.00/NOS. |
| per | NOS | auto | none | OTHER | `fin.sales_invoice_line_detail.unit_code` | The item's unit. |
| Amount (item line) | 5,00,000.00 | auto | `taxable_value` (sum of item lines) | ENG | `fin.sales_invoice_line.amount` (Cr, sales ledger) | Quantity × Rate. Tally has no separate "taxable value" tag: it is this amount (XML `ALLINVENTORYENTRIES.LIST/AMOUNT` and its `ACCOUNTINGALLOCATIONS`). |
| Ledger line: Output CGST | 45,000.00 | needed for GST (saving without it not tested) | `cgst` | ENG | `fin.sales_invoice_line` Cr, a ledger with `fin.ledger_account.account_type` = output_cgst | Tally calculated it when the ledger was chosen. A ledger under **Duties & Taxes**, type GST, tax type CGST. |
| Ledger line: Output SGST | 45,000.00 | needed for GST (as above) | `sgst` | ENG | `fin.sales_invoice_line` Cr, `account_type` = output_sgst | Tax type SGST/UTGST. |
| (no IGST line) | none | n/a | `igst` = "0.00" | ENG | no line | Same state: Tally adds no IGST line. |
| Total | 5,90,000.00 (100 NOS) | auto | `total` | ENG | `fin.sales_invoice_line.amount` (Dr, party) | XML party `AMOUNT` -590000.00 (Tally writes a debit as negative). |
| Provide GST/e-Way Bill details | Yes | auto (Yes on this new voucher) | none | APP | `tally.document_detail.provide_gst_details` | Yes opens section D. It is a prompt, not stored: the XML has no tag for it, and the posted voucher reopened shows **No** (`after_03`). In the S2 video it was set to No. Our app keeps the answer given. After saving, Tally asked to send the voucher for e-Way Bill generation; we answered No (`invoice_08`). |
| Narration | (empty) | no | none (suggest optional `narration`) | ENG | `fin.sales_invoice.narration` | |

## B. Dispatch Details (sub-screen after the party) · `invoice_02`

| Field on your screen | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|
| Delivery Note No(s) | (empty) | no | `source_refs` (`delivery_note`) | ENG (kept, not checked) | `tally.document_reference` | In the full S2 run this was Delivery Note 1, and the order SO 0391. |
| Dispatch Doc No. | (empty) | no | none | APP | `tally.document_detail.dispatch_doc_no` | |
| Dispatched through | (empty) | no | none | APP | `…dispatched_through` | |
| Destination | (empty) | no | none | APP | `…destination` | |
| Carrier Name/Agent | (empty) | no | none | APP | `…carrier_name` | |
| Bill of Lading/LR-RR No. | (empty) | no | none | APP | `…bill_of_lading_no` | |
| Date (of the LR-RR) | (empty) | no | none | APP | `…bill_of_lading_date` | |
| Motor Vehicle No. | (empty) | no | none | APP | `…motor_vehicle_no` | |

## C. Party Details (sub-screen) · `invoice_03`

Filled by Tally from the party's ledger. Tally keeps the copy on the voucher (it does not re-read the ledger later). Our app
copies them from P&C at issue too.

| Field on your screen | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|
| Buyer (Bill to) | Ganesh Engineering | auto | (`customer_party_id`) | PNC | `tally.document_detail.buyer_name` | XML `BASICBUYERNAME`. |
| Mailing Name | Ganesh Engineering | auto | none | PNC | `…buyer_mailing_name` | XML `PARTYMAILINGNAME`. |
| Address | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru | auto | none | PNC | `…buyer_address_lines` | XML `ADDRESS.LIST`, `BASICBUYERADDRESS.LIST`. |
| State | Karnataka | auto | none | PNC | `…buyer_state_gst_code` 29 | XML `STATENAME`. |
| Country | India | auto | none | PNC | `…buyer_country_code` IN | XML `COUNTRYOFRESIDENCE`. |
| GST Registration type | Regular | auto | none | PNC | `…buyer_registration_type` | XML `GSTREGISTRATIONTYPE`. |
| GSTIN/UIN | 29AAPFG7315M1ZQ | auto | none (the buyer's GSTIN is not a fact in v0) | PNC | `…buyer_gstin` | XML `PARTYGSTIN`. GSTR-1 needs it per invoice: see README "did not fit" 5. |
| Place of Supply | Karnataka | yes (for GST) | `place_of_supply` = "29" | ENG | `…place_of_supply_gst_code` 29 | XML `PLACEOFSUPPLY` gives the state **name**; the code 29 is ours. |
| (not on the screen) Pincode | 560044 | auto | none | PNC | `…buyer_pincode` **(0010)** | XML `PARTYPINCODE`. |
| (not on the screen) PAN | AAPFG7315M | auto | none | PNC | `…buyer_pan` **(0010)** | XML `BUYERPINNUMBER`. |
| (not on the screen) Consignee name, address, state, country, pincode, GSTIN, PAN | = the buyer | auto | none | PNC | `…consignee_*` **(0010)** | XML `CONSIGNEEMAILINGNAME`, `CONSIGNEESTATENAME`, `CONSIGNEECOUNTRYNAME`, `CONSIGNEEPINCODE`, `CONSIGNEEGSTIN`, `CONSIGNEEPINNUMBER`; the address only in `EWAYBILLDETAILS.LIST/CONSIGNEEADDRESS`. Tally fills the ship-to with the buyer. Our Sales screen has "Consignee (Ship to): Same as Buyer". |

## D. Statutory Details: "Additional Details : Local Sales - Taxable" (GST / e-Way Bill) · `invoice_04`

| Field on your screen | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|
| Heading: nature of transaction | Local Sales - Taxable | auto | `tax_type` = `cgst_sgst` | ENG | `tally.document_detail.nature_of_transaction` **(0010)** | Shown as the heading only; the XML has no tag with this text. Our app works it out (same state → "Local", tax > 0 → "Taxable") and stores it. "Interstate" → IGST; "Exempt", "Nil Rated", exports etc. come in round 2. |
| e-Way Bill No. | (empty) | no | none | APP | `…eway_bill_no` **(0010)** | |
| Date (e-Way Bill) | (empty) | no | none | APP | `…eway_bill_date` **(0010)** | |
| Dispatch from (Place of Party) | (empty) | no | none | APP | `…eway_dispatch_from` **(0010)** | The XML fills the consignor address from the company: Plot 18, Peenya Industrial Area, Bengaluru, 560058. |
| Ship to (Place of Party) | (empty) | no | none | APP | `…eway_ship_to` **(0010)** | The XML fills the consignee address and 560044. |
| Transporter Name | None | no | none | APP | `…transporter_name` **(0010)** | |
| Transporter ID | (empty) | no | none | APP | `…transporter_id` **(0010)** | |
| Part B: Mode | Not Applicable | no | none | APP | `…transport_mode` **(0010)** | Road / Rail / Air / Ship. |
| Doc/Lading/RR/AirWay No. | (empty) | no | none | APP | `…transport_doc_no` **(0010)** | |
| Date (transport document) | (empty) | no | none | APP | `…transport_doc_date` **(0010)** | |
| Vehicle Number | (empty) | no | none | APP | `…vehicle_no` **(0010)** | |
| Vehicle Type | Not Applicable | no | none | APP | `…vehicle_type` **(0010)** | Regular / Over Dimensional Cargo. |
| (not on the screen) Document type, sub type | Tax Invoice, Supply | auto | none | APP | `…eway_document_type`, `…eway_sub_type` **(0010)** | XML `DOCUMENTTYPE`, `SUBTYPE`. |

## E. Bill-wise Details for Ganesh Engineering · `invoice_05`

| Field on your screen | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|
| Type of Ref | New Ref | yes (bill-wise is on for the party) | none (an invoice always opens a new item) | ENG | `tally.bill_allocation.bill_type` new_ref | Advance / Agst Ref / New Ref / On Account. Agst Ref, Advance and On Account come in round 3 (receipts). |
| Name | SI/26-27/0420 | auto | none (= `invoice_no`) | ENG | `tally.bill_allocation.bill_name` | F12 "Use Voucher No. as Bill Reference" = Yes. Your rule's line 1 "keeps the bill". |
| Due Date, or Credit Days | 30 Days (1-Jan-27) | auto | `due_date` = 2027-01-01 | ENG | `fin.sales_invoice.due_date` | From the party's "Default credit period" (30 Days). **Tally stores a base date and a period, not the due date**: XML `BILLCREDITPERIOD JD="46357" P="30 Days"`. |
| (column heading) wef date | 2-Dec-26 | auto | (`invoice_date`) | ENG | `fin.sales_invoice.invoice_date` | "Due Date, or Credit Days (wef: 2-Dec-26)": the date the credit days count from; the `JD` above. |
| Amount | 5,90,000.00 | auto | (`total`) | ENG | `tally.bill_allocation.amount` | |
| Dr/Cr | Dr | auto | none | ENG | side Dr | |

## F. F12 Configure on the Sales voucher · `invoice_06`

Every option on the F12 screen, as it stood (Tally's defaults; we changed none). Some of them hide or move fields, so
they decide what the screen above shows. Mandatory does not apply.

| Option on Tally's F12 screen | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|
| Show more configurations | No | n/a | none | APP | n/a | Yes shows more options; not opened. |
| Provide Buyer details | Yes | n/a | none | APP | Party Details sub-screen always shown | Gives section C. |
| Provide Dispatch, Order, and Export details | Yes | n/a | none | APP | Dispatch sub-screen always shown | Gives section B. |
| Provide Order details | No | n/a | `source_refs` (`sales_order`) when on | ENG (kept, not checked) | `tally.document_detail.order_no`, `terms_of_payment`, `other_references`, `terms_of_delivery`; `tally.document_reference` | Hidden here: Order No(s), Mode/Terms of Payment, Other References, Terms of Delivery. In S2: SO 0391. |
| Provide Export details | No | n/a | none | APP | not kept yet | Hidden here: port, shipping bill … Round 2 (export sale). |
| Select common Ledger Account for Item Allocation | Yes | n/a | none | APP | sales ledger in the header | Why "Sales ledger" is asked once in the header. With No, a ledger is asked per item line. |
| Use default Bill-wise details for Bill Allocation | No | n/a | none | APP | n/a | With Yes, Tally would skip the Bill-wise screen and use the default. |
| Show list of Bills for selection / Show Final Balances for each Bill | Yes / Yes | n/a | none | APP | n/a | Lists offered on the Bill-wise screen. |
| Provide Additional Descriptions for Ledgers / for Stock Items | No / No | n/a | none | APP | not kept yet | |
| Warn on negative Stock Balance | Yes | n/a | none | OTHER | n/a | |
| Use Voucher No. as Bill Reference for Bill Allocation | Yes | n/a | none (bill name = `invoice_no`) | ENG | bill name = invoice no. | Why the bill is named SI/26-27/0420 (section E). |
| Modify all fields during voucher entry | No | n/a | none | APP | n/a | |
| Enable Stripe View | No | n/a | none | APP | n/a | Display only. |
| Provide Rate Inclusive of Tax for Stock Items | No | n/a | none | OTHER | not kept yet | |
| Modify GST & HSN/SAC related details | No | n/a | none | OTHER | n/a | With Yes, HSN and GST rate could be changed per line on the voucher; here they come from the stock item. |
| Send e-Way Bill details after saving Voucher | Yes | n/a | none | APP | n/a | Why Tally asked after saving (`invoice_08`). |

## G. Kept by Tally on the voucher, not shown on the screen (from the XML)

| XML tag (path) | Value in this run | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|
| `CMPGSTIN`, `GSTREGISTRATION` (TAXREGISTRATION) | 29AAECU0000U1Z1, "Karnataka Registration" | `seller_gstin` | ENG | `fin.branch.gst_identifier_id` → `pc.party_identifier.value` (company GST Details) | Our GSTIN as printed. The registration's name is Tally's "tax unit". |
| `CMPGSTSTATE`, `CMPGSTREGISTRATIONTYPE` | Karnataka, Regular | none | PNC | `fin.branch`, `tally.gst_registration_detail` | |
| `GUID`, `REMOTEID` | 3cf4836c-…-00000001 | candidate for `source_key` | ENG | our `fin.sales_invoice.sales_invoice_id` | Tally's own unique id of the voucher. |
| `MASTERID`, `ALTERID`, `VOUCHERKEY`, `VOUCHERRETAINKEY` | 1, 1, 199101798940680, 1 | none | APP | not kept (ours: `version_number`) | ALTERID goes up on every change: needed if invoices can be amended after the event (README "did not fit" 7). |
| `VOUCHERNUMBERSERIES`, `NUMBERINGSTYLE` | Default, Auto Retain | none | APP | `tally.voucher_type.numbering_method`, `numbering_behaviour` **(0010)** | |
| `ISINVOICE`, `ISOPTIONAL`, `ISCANCELLED`, `ISPOSTDATED`, `ISDELETED`, `ISONHOLD`, `ISVOID` | Yes, No, No, No, No, No, No | none | ENG (state) | stage on `fin.sales_invoice` | A cancelled or optional voucher must not post: needs events in later rounds. |
| `EFFECTIVEDATE` | 20261202 | none | ENG | (= date) | Differs from `DATE` only with "Use effective dates" on the voucher type. |
| Item: `GSTHSNNAME`, `GSTOVRDNTAXABILITY`, `GSTOVRDNTYPEOFSUPPLY`, `HSNSOURCETYPE`, `GSTSOURCETYPE` | 8481, Taxable, Goods, Stock Item, Stock Item | none | OTHER | `fin.sales_invoice_line_detail.hsn_sac`, item master | GSTR-1 HSN summary needs the HSN per line. |
| Item: `RATEDETAILS.LIST` (`GSTRATEDUTYHEAD`, `GSTRATE`) | CGST 9, SGST/UTGST 9, IGST 18, Cess –, State Cess – | none | OTHER | `fin.sales_invoice_line_detail.gst_rate` 18 | Tally keeps the rate per tax head on each line. |
| Item: `BATCHALLOCATIONS.LIST/GODOWNNAME`, `BATCHNAME` | Main Location, Primary Batch | none | OTHER | `fin.sales_invoice_line_detail.godown_name`, `batch_name` **(0010)** | Tally fills them although godowns and batches are off: the answer to question 2. |
| Item: `ACCOUNTINGALLOCATIONS.LIST/LEDGERNAME` | Sales – Domestic | none | ENG | sales line's ledger | The sales ledger is stored on each item line. |
| Ledger lines: `ISDEEMEDPOSITIVE`, `AMOUNT` | Yes / -590000.00 (party); No / 45000.00 (taxes) | (amounts) | ENG | `side` Dr/Cr and positive amounts | **Sign:** Tally writes a debit as a negative amount. |
| Tax lines: `ROUNDTYPE`, `VATEXPAMOUNT` | Not Applicable, 45000.00 | none | ENG | not kept (rounding: round 2) | |
| `BILLALLOCATIONS.LIST` (`NAME`, `BILLTYPE`, `BILLCREDITPERIOD`, `AMOUNT`) | SI/26-27/0420, New Ref, 30 Days, -590000.00 | (`due_date`) | ENG | `tally.bill_allocation` | |
| `STAT.LIST/STATKEY` | 2026 · 205 · Outward Invoice · SI/26-27/0420 | none | APP | not kept | Tally's GST return classification: "Outward Invoice". |
| `ISEWAYBILLAPPLICABLE`, `EWAYBILLDETAILS.LIST/INTRASTATEAPPLICABILITY` | No, No | none | APP | not kept | **Not explained.** The company has e-Way Bill applicable from 1-Apr-26, intrastate Yes (`extra/screens/setup_03`), and the invoice is ₹5,90,000, yet the voucher says No. Possibly because we declined e-Way Bill generation after saving; not verified. |
| `VCHGSTSTATUS*`, `ISELIGIBLEFORITC`, `ISREVERSECHARGEAPPLICABLE`, `ISECOMMERCESUPPLY`, … (about 120 other Yes/No flags) | as exported | none | APP | not kept | Full list in `extra/fields_tally_xml.md`. Reverse charge, e-commerce and the e-invoice (IRN) flags matter in later rounds. |

## Who made and approved it (not on Tally's screen)

| Field | Value in this run | Our fact | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|
| Made by | Tally: not recorded. Our app: Accounts Executive | `made_by` | ENG | `fin.sales_invoice.submitted_by_contact_id` | The XML has no user tag (`ISSECURITYONWHENENTERED` No). Answer to question 1 in the README. |
| Approved by | Tally: no approval step. Our app: Accounts Manager | `approved_by` | ENG | `fin.sales_invoice.decided_by_contact_id` | Our app refuses an approval by the person who saved it. |
