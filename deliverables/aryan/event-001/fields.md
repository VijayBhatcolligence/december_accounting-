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

**Screenshots:** `setup_*`, `invoice_*` and `after_*` are the real TallyPrime, in `screens/tally/`. `app_*` is our app,
in `screens/app/`. The column "Seen on" names the screenshot where each field can be seen, in Tally and in our app.

## Your facts, and the screen each one comes from

Every field of the common form v0.1 (header, `facts`, `lines`), the field on the screen it is read from, and where to see it.
(Updated 4 December: renamed fields, the record UUID as `source_key`, `rule_version`, and the four lines.)

| Your fact | Value in event.json | Field on Tally's screen | Seen in Tally | Field on our app's screen | Seen in our app |
|---|---|---|---|---|---|
| `event_type`, `rule_version` | `invoice_approved`, `1` | Voucher type **Sales** (F8) | `invoice_07` (top left) | Sales (F8), then Approve | `app_04` (title), `app_07` (approved) |
| `source_app` | `tally_maker` | none (our app's name) | – | none | – |
| `source_key` | `0c97a047-8eab-4af4-be20-d18aecc78f32` | none: Tally's voucher has its own internal id | – | not shown: the invoice record's id | – |
| `source_doc_type` | `sales_invoice` | Voucher type Sales | `invoice_07` | Sales voucher | `app_04` |
| `source_doc_no` | `SI/26-27/0420` | **No.** | `invoice_07`, `after_02` (Vch No.) | Invoice no. (given on save) | `app_05`, `app_08` (Vch No.) |
| `source_refs` | `[]` | Delivery Note No(s) (empty here); Order No(s) (hidden by F12) | `invoice_02`; `invoice_06` | Delivery note no(s) (None) | `app_04` |
| `book_id` | our book's id | the company: **UAT Valves Private Limited** (screen header) | `invoice_07` (header) | company in the top bar | every `app_*` (top bar) |
| `entry_date` | `2026-12-02` | **Date** 2-Dec-26 | `invoice_07` (top right) | Date | `app_04` |
| `made_by` | `accounts.executive` | none: Tally keeps no maker | – | the maker who saves (role bar: Accounts Executive) | `app_05` |
| `approved_by` | `null` | none: Tally has no approval | – | none: our app follows Tally (no approval) | – |
| `invoice_no` | `SI/26-27/0420` | **No.** | `invoice_07` | Invoice no. | `app_05`, `app_08` |
| `own_gstin` | `29AAECU0000U1Z1` | not on the invoice screen: the company's GST registration | `setup_03` (GSTIN/UIN) | top bar "GSTIN 29AAECU0000U1Z1" | every `app_*` (top bar) |
| `invoice_date` | `2026-12-02` | **Date** | `invoice_07` | Date | `app_04` |
| `due_date` | `2027-01-01` | Bill-wise Details: **Due Date, or Credit Days** "30 Days (1-Jan-27)" | `invoice_05` | entry heading "due 1-Jan-2027"; Pending bills | `app_04`, `app_10` |
| `counterparty_id` | Ganesh's party id | **Party A/c name** Ganesh Engineering (and Party Details) | `invoice_07`, `invoice_03` | Party A/c name (and Party Details) | `app_04` |
| `place_of_supply` | `29` | Party Details: **Place of Supply** Karnataka | `invoice_03` | Party Details: Place of Supply | `app_04` |
| `tax_type` | `cgst_sgst` | heading **Local Sales - Taxable**; tax lines CGST + SGST | `invoice_04`, `invoice_07` | "same state: CGST + SGST"; heading Local Sales - Taxable | `app_04` |
| `taxable_value` | `500000.00` | item line **Amount** 5,00,000.00 | `invoice_07` | item Amount; entry Sales – Domestic Cr | `app_04` |
| `cgst` | `45000.00` | ledger line **Output CGST** 45,000.00 | `invoice_07` | entry Output CGST Cr | `app_04` |
| `sgst` | `45000.00` | ledger line **Output SGST** 45,000.00 | `invoice_07` | entry Output SGST Cr | `app_04` |
| `igst` | `0.00` | no IGST line | `invoice_07` | no IGST line | `app_04` |
| `total` | `590000.00` | **Total** 5,90,000.00 (bottom right) | `invoice_07` | entry Total | `app_04` |
| line 1: Trade Receivables Dr | `590000.00`, Ganesh, bill SI/26-27/0420 due 1-Jan-27 | the party ledger and its **Bill-wise Details** (New Ref) | `invoice_05`, `after_02` | entry Ganesh Engineering Dr; Pending bills | `app_04`, `app_10` |
| line 2: Sales – Domestic Cr | `500000.00` | **Sales ledger** picked in the header (F12 common ledger = Yes) | `invoice_07` | Sales ledger picker | `app_04` |
| lines 3-4: Output CGST, Output SGST Cr | `45000.00` each | the tax ledger lines | `invoice_07` | entry Output CGST, Output SGST Cr | `app_04` |

After posting, the same numbers in the books: Tally `after_02` (Day Book), `after_05` (Trial Balance); our app `app_08`,
`app_09`.

## A. The voucher screen (Accounting Voucher Creation · Sales · Item Invoice) · `invoice_01`, `invoice_07`

| Field on your screen | Seen on (Tally · our app) | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|---|
| Voucher type | Tally: invoice_07 (top left "Sales") · App: app_04 (title "Sales (F8)") | Sales | yes | `event_type` = `invoice_approved` (with `source_doc_type` `sales_invoice`) | ENG | `tally.voucher_type` SALES; `fin.sales_invoice.document_type` invoice | F8. Tally's voucher type is how it knows the event. |
| Voucher mode | Tally: invoice_00 (Ctrl+H list), invoice_01 · App: app_04 (subtitle "Item Invoice") | Item Invoice | auto | none | APP | `tally.document_detail.voucher_mode` | Ctrl+H: Item Invoice / Accounting Invoice / As Voucher (`invoice_00`). XML `VCHENTRYMODE`, `PERSISTEDVIEW`. See README. |
| No. | Tally: invoice_07, after_02 (Vch No.) · App: app_05 (number given on save), app_08 (Vch No.) | SI/26-27/0420 | auto | `invoice_no`, `source_doc_no`, part of `source_key` | ENG | `fin.sales_invoice.invoice_no`; `tally.document_detail.tally_voucher_number` **(0010)** and its numerical part 420 in `tally_voucher_no` | From the Sales voucher type's numbering (`setup_10b`). XML `VOUCHERNUMBER`, `NUMBERINGSTYLE` Auto Retain. |
| Date | Tally: invoice_07 (top right) · App: app_04 (Date) | 2-Dec-26 | yes | `invoice_date`, `entry_date` | ENG | `fin.sales_invoice.invoice_date`, `posting_date` | F2. XML `DATE` 20261202; also `EFFECTIVEDATE` (same here). |
| Day | Tally: invoice_07 (under the date) · App: not on screen | Wednesday | shown | none | APP | derived | Printed under the date. |
| Party A/c name | Tally: invoice_07 · App: app_04 | Ganesh Engineering | yes | `counterparty_id` | PNC (the id goes to ENG) | `fin.sales_invoice.debtor_account_id` → `fin.debtor_account.party_id` → `pc.party` | A ledger under **Sundry Debtors** (= your Trade Receivables). XML `PARTYLEDGERNAME`, `PARTYNAME`. |
| Current balance (party) | Tally: after_03 · App: not on screen (Ledger Vouchers app_10 shows the balance) | 5,90,000.00 Dr after posting; blank before | shown | none | ENG (read) | computed from the journal | `after_03`. |
| Sales ledger | Tally: invoice_07 · App: app_04 | Sales – Domestic | yes (Item Invoice) | **none** | ENG | `fin.sales_invoice_line.ledger_account_code` | A ledger under **Sales Accounts**. The user picks the revenue account on the screen; the form has no fact for it. See README "did not fit" 1. |
| Current balance (sales ledger) | Tally: after_03 · App: not on screen | 5,00,000.00 Cr after posting | shown | none | ENG (read) | computed | |
| Name of Item | Tally: invoice_07 · App: app_04 (item row) | Hydraulic Valve | yes (Item Invoice) | none | OTHER (inventory) | `fin.sales_invoice_line.inventory_item_code` → `tally.stock_item` | XML `STOCKITEMNAME`. HSN 8481, 18 %, Goods come from the item master (G below). |
| Quantity | Tally: invoice_07 · App: app_04 (item row) | 100 NOS | yes | none | OTHER | `fin.sales_invoice_line.quantity` | XML `ACTUALQTY` and `BILLEDQTY` (both 100 NOS; they differ only with F11 "Actual and billed quantity"). |
| Rate | Tally: invoice_07 · App: app_04 (item row) | 5,000.00 | yes (amount must result) | none | OTHER | `fin.sales_invoice_line_detail.rate` | XML `RATE` 5000.00/NOS. |
| per | Tally: invoice_07 · App: not on screen | NOS | auto | none | OTHER | `fin.sales_invoice_line_detail.unit_code` | The item's unit. |
| Amount (item line) | Tally: invoice_07 · App: app_04 (item row; entry line Sales – Domestic Cr) | 5,00,000.00 | auto | `taxable_value` (sum of item lines) | ENG | `fin.sales_invoice_line.amount` (Cr, sales ledger) | Quantity × Rate. Tally has no separate "taxable value" tag: it is this amount (XML `ALLINVENTORYENTRIES.LIST/AMOUNT` and its `ACCOUNTINGALLOCATIONS`). |
| Ledger line: Output CGST | Tally: invoice_07 · App: app_04 (entry line Output CGST Cr) | 45,000.00 | needed for GST (saving without it not tested) | `cgst` | ENG | `fin.sales_invoice_line` Cr, a ledger with `fin.ledger_account.account_type` = output_cgst | Tally calculated it when the ledger was chosen. A ledger under **Duties & Taxes**, type GST, tax type CGST. |
| Ledger line: Output SGST | Tally: invoice_07 · App: app_04 (entry line Output SGST Cr) | 45,000.00 | needed for GST (as above) | `sgst` | ENG | `fin.sales_invoice_line` Cr, `account_type` = output_sgst | Tax type SGST/UTGST. |
| (no IGST line) | Tally: invoice_07 (no line) · App: app_04 (no line) | none | n/a | `igst` = "0.00" | ENG | no line | Same state: Tally adds no IGST line. |
| Total | Tally: invoice_07 (bottom right) · App: app_04 (entry Total) | 5,90,000.00 (100 NOS) | auto | `total` | ENG | `fin.sales_invoice_line.amount` (Dr, party) | XML party `AMOUNT` -590000.00 (Tally writes a debit as negative). |
| Provide GST/e-Way Bill details | Tally: invoice_07; after_03 shows No · App: app_04 | Yes | auto (Yes on this new voucher) | none | APP | `tally.document_detail.provide_gst_details` | Yes opens section D. It is a prompt, not stored: the XML has no tag for it, and the posted voucher reopened shows **No** (`after_03`). In the S2 video it was set to No. Our app keeps the answer given. After saving, Tally asked to send the voucher for e-Way Bill generation; we answered No (`invoice_08`). |
| Narration | Tally: invoice_07 · App: app_04 | (empty) | no | none (suggest optional `narration`) | ENG | `fin.sales_invoice.narration` | |

## B. Dispatch Details (sub-screen after the party) · `invoice_02`

| Field on your screen | Seen on (Tally · our app) | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|---|
| Delivery Note No(s) | Tally: invoice_02 · App: app_04 (Delivery note no(s), in the header) | (empty) | no | `source_refs` (`delivery_note`) | ENG (kept, not checked) | `tally.document_reference` | In the full S2 run this was Delivery Note 1, and the order SO 0391. |
| Dispatch Doc No. | Tally: invoice_02 · App: app_04 (Dispatch Details) | (empty) | no | none | APP | `tally.document_detail.dispatch_doc_no` | |
| Dispatched through | Tally: invoice_02 · App: app_04 (Dispatch Details) | (empty) | no | none | APP | `…dispatched_through` | |
| Destination | Tally: invoice_02 · App: app_04 (Dispatch Details) | (empty) | no | none | APP | `…destination` | |
| Carrier Name/Agent | Tally: invoice_02 · App: app_04 (Dispatch Details) | (empty) | no | none | APP | `…carrier_name` | |
| Bill of Lading/LR-RR No. | Tally: invoice_02 · App: app_04 (Dispatch Details) | (empty) | no | none | APP | `…bill_of_lading_no` | |
| Date (of the LR-RR) | Tally: invoice_02 · App: app_04 (Dispatch Details) | (empty) | no | none | APP | `…bill_of_lading_date` | |
| Motor Vehicle No. | Tally: invoice_02 · App: app_04 (Dispatch Details) | (empty) | no | none | APP | `…motor_vehicle_no` | |

## C. Party Details (sub-screen) · `invoice_03`

Filled by Tally from the party's ledger. Tally keeps the copy on the voucher (it does not re-read the ledger later). Our app
copies them from P&C at issue too.

| Field on your screen | Seen on (Tally · our app) | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|---|
| Buyer (Bill to) | Tally: invoice_03 · App: app_04 (Party Details) | Ganesh Engineering | auto | (`counterparty_id`) | PNC | `tally.document_detail.buyer_name` | XML `BASICBUYERNAME`. |
| Mailing Name | Tally: invoice_03 · App: app_04 (Party Details) | Ganesh Engineering | auto | none | PNC | `…buyer_mailing_name` | XML `PARTYMAILINGNAME`. |
| Address | Tally: invoice_03 · App: app_04 (Party Details) | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru | auto | none | PNC | `…buyer_address_lines` | XML `ADDRESS.LIST`, `BASICBUYERADDRESS.LIST`. |
| State | Tally: invoice_03 · App: app_04 (Party Details) | Karnataka | auto | none | PNC | `…buyer_state_gst_code` 29 | XML `STATENAME`. |
| Country | Tally: invoice_03 · App: app_04 (Party Details) | India | auto | none | PNC | `…buyer_country_code` IN | XML `COUNTRYOFRESIDENCE`. |
| GST Registration type | Tally: invoice_03 · App: app_04 (Party Details) | Regular | auto | none | PNC | `…buyer_registration_type` | XML `GSTREGISTRATIONTYPE`. |
| GSTIN/UIN | Tally: invoice_03 · App: app_04 (Party Details) | 29AAPFG7315M1ZQ | auto | none (the buyer's GSTIN is not a fact in v0) | PNC | `…buyer_gstin` | XML `PARTYGSTIN`. GSTR-1 needs it per invoice: see README "did not fit" 5. |
| Place of Supply | Tally: invoice_03 · App: app_04 (Party Details) | Karnataka | yes (for GST) | `place_of_supply` = "29" | ENG | `…place_of_supply_gst_code` 29 | XML `PLACEOFSUPPLY` gives the state **name**; the code 29 is ours. |
| (not on the screen) Pincode | Tally: not on screen (XML only) · App: app_04 (Party Details: Pincode) | 560044 | auto | none | PNC | `…buyer_pincode` **(0010)** | XML `PARTYPINCODE`. |
| (not on the screen) PAN | Tally: not on screen (XML only) · App: app_04 (Party Details: PAN/IT No.) | AAPFG7315M | auto | none | PNC | `…buyer_pan` **(0010)** | XML `BUYERPINNUMBER`. |
| (not on the screen) Consignee name, address, state, country, pincode, GSTIN, PAN | Tally: not on screen (XML only) · App: app_04 (Consignee (Ship to): Same as Buyer) | = the buyer | auto | none | PNC | `…consignee_*` **(0010)** | XML `CONSIGNEEMAILINGNAME`, `CONSIGNEESTATENAME`, `CONSIGNEECOUNTRYNAME`, `CONSIGNEEPINCODE`, `CONSIGNEEGSTIN`, `CONSIGNEEPINNUMBER`; the address only in `EWAYBILLDETAILS.LIST/CONSIGNEEADDRESS`. Tally fills the ship-to with the buyer. Our Sales screen has "Consignee (Ship to): Same as Buyer". |

## D. Statutory Details: "Additional Details : Local Sales - Taxable" (GST / e-Way Bill) · `invoice_04`

| Field on your screen | Seen on (Tally · our app) | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|---|
| Heading: nature of transaction | Tally: invoice_04 (heading) · App: app_04 (heading "Additional Details : Local Sales - Taxable") | Local Sales - Taxable | auto | `tax_type` = `cgst_sgst` | ENG | `tally.document_detail.nature_of_transaction` **(0010)** | Shown as the heading only; the XML has no tag with this text. Our app works it out (same state → "Local", tax > 0 → "Taxable") and stores it. "Interstate" → IGST; "Exempt", "Nil Rated", exports etc. come in round 2. |
| e-Way Bill No. | Tally: invoice_04 · App: app_04 (Additional Details) | (empty) | no | none | APP | `…eway_bill_no` **(0010)** | |
| Date (e-Way Bill) | Tally: invoice_04 · App: app_04 (Additional Details) | (empty) | no | none | APP | `…eway_bill_date` **(0010)** | |
| Dispatch from (Place of Party) | Tally: invoice_04 · App: app_04 (Additional Details) | (empty) | no | none | APP | `…eway_dispatch_from` **(0010)** | The XML fills the consignor address from the company: Plot 18, Peenya Industrial Area, Bengaluru, 560058. |
| Ship to (Place of Party) | Tally: invoice_04 · App: app_04 (Additional Details) | (empty) | no | none | APP | `…eway_ship_to` **(0010)** | The XML fills the consignee address and 560044. |
| Transporter Name | Tally: invoice_04 · App: app_04 (Additional Details) | None | no | none | APP | `…transporter_name` **(0010)** | |
| Transporter ID | Tally: invoice_04 · App: app_04 (Additional Details) | (empty) | no | none | APP | `…transporter_id` **(0010)** | |
| Part B: Mode | Tally: invoice_04 · App: app_04 (Additional Details) | Not Applicable | no | none | APP | `…transport_mode` **(0010)** | Road / Rail / Air / Ship. |
| Doc/Lading/RR/AirWay No. | Tally: invoice_04 · App: app_04 (Additional Details) | (empty) | no | none | APP | `…transport_doc_no` **(0010)** | |
| Date (transport document) | Tally: invoice_04 · App: app_04 (Additional Details) | (empty) | no | none | APP | `…transport_doc_date` **(0010)** | |
| Vehicle Number | Tally: invoice_04 · App: app_04 (Additional Details) | (empty) | no | none | APP | `…vehicle_no` **(0010)** | |
| Vehicle Type | Tally: invoice_04 · App: app_04 (Additional Details) | Not Applicable | no | none | APP | `…vehicle_type` **(0010)** | Regular / Over Dimensional Cargo. |
| (not on the screen) Document type, sub type | Tally: not on screen (XML only) · App: not on screen (stored) | Tax Invoice, Supply | auto | none | APP | `…eway_document_type`, `…eway_sub_type` **(0010)** | XML `DOCUMENTTYPE`, `SUBTYPE`. |

## E. Bill-wise Details for Ganesh Engineering · `invoice_05`

| Field on your screen | Seen on (Tally · our app) | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|---|
| Type of Ref | Tally: invoice_05 · App: not on screen (made on approval; stored) | New Ref | yes (bill-wise is on for the party) | none (an invoice always opens a new item) | ENG | `tally.bill_allocation.bill_type` new_ref | Advance / Agst Ref / New Ref / On Account. Agst Ref, Advance and On Account come in round 3 (receipts). |
| Name | Tally: invoice_05 · App: app_10 (Pending bills: SI/26-27/0420) | SI/26-27/0420 | auto | none (= `invoice_no`) | ENG | `tally.bill_allocation.bill_name` | F12 "Use Voucher No. as Bill Reference" = Yes. Your rule's line 1 "keeps the bill". |
| Due Date, or Credit Days | Tally: invoice_05 · App: app_04 (entry heading "due 1-Jan-2027"), app_10 (Pending bills) | 30 Days (1-Jan-27) | auto | `due_date` = 2027-01-01 | ENG | `fin.sales_invoice.due_date` | From the party's "Default credit period" (30 Days). **Tally stores a base date and a period, not the due date**: XML `BILLCREDITPERIOD JD="46357" P="30 Days"`. |
| (column heading) wef date | Tally: invoice_05 · App: app_10 (bill date 2-Dec-2026) | 2-Dec-26 | auto | (`invoice_date`) | ENG | `fin.sales_invoice.invoice_date` | "Due Date, or Credit Days (wef: 2-Dec-26)": the date the credit days count from; the `JD` above. |
| Amount | Tally: invoice_05 · App: app_10 (Pending bills 5,90,000.00 Dr) | 5,90,000.00 | auto | (`total`) | ENG | `tally.bill_allocation.amount` | |
| Dr/Cr | Tally: invoice_05 · App: app_10 | Dr | auto | none | ENG | side Dr | |

## F. F12 Configure on the Sales voucher · `invoice_06`

Every option on the F12 screen, as it stood (Tally's defaults; we changed none). Some of them hide or move fields, so
they decide what the screen above shows. Mandatory does not apply.

| Option on Tally's F12 screen | Seen on (Tally · our app) | Value in this run | Mandatory? | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|---|
| Show more configurations | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No | n/a | none | APP | n/a | Yes shows more options; not opened. |
| Provide Buyer details | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | Yes | n/a | none | APP | Party Details sub-screen always shown | Gives section C. |
| Provide Dispatch, Order, and Export details | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | Yes | n/a | none | APP | Dispatch sub-screen always shown | Gives section B. |
| Provide Order details | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No | n/a | `source_refs` (`sales_order`) when on | ENG (kept, not checked) | `tally.document_detail.order_no`, `terms_of_payment`, `other_references`, `terms_of_delivery`; `tally.document_reference` | Hidden here: Order No(s), Mode/Terms of Payment, Other References, Terms of Delivery. In S2: SO 0391. |
| Provide Export details | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No | n/a | none | APP | not kept yet | Hidden here: port, shipping bill … Round 2 (export sale). |
| Select common Ledger Account for Item Allocation | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | Yes | n/a | none | APP | sales ledger in the header | Why "Sales ledger" is asked once in the header. With No, a ledger is asked per item line. |
| Use default Bill-wise details for Bill Allocation | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No | n/a | none | APP | n/a | With Yes, Tally would skip the Bill-wise screen and use the default. |
| Show list of Bills for selection / Show Final Balances for each Bill | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | Yes / Yes | n/a | none | APP | n/a | Lists offered on the Bill-wise screen. |
| Provide Additional Descriptions for Ledgers / for Stock Items | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No / No | n/a | none | APP | not kept yet | |
| Warn on negative Stock Balance | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | Yes | n/a | none | OTHER | n/a | |
| Use Voucher No. as Bill Reference for Bill Allocation | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | Yes | n/a | none (bill name = `invoice_no`) | ENG | bill name = invoice no. | Why the bill is named SI/26-27/0420 (section E). |
| Modify all fields during voucher entry | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No | n/a | none | APP | n/a | |
| Enable Stripe View | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No | n/a | none | APP | n/a | Display only. |
| Provide Rate Inclusive of Tax for Stock Items | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No | n/a | none | OTHER | not kept yet | |
| Modify GST & HSN/SAC related details | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | No | n/a | none | OTHER | n/a | With Yes, HSN and GST rate could be changed per line on the voucher; here they come from the stock item. |
| Send e-Way Bill details after saving Voucher | Tally: invoice_06 · App: not on screen (no F12 screen; behaviour built in) | Yes | n/a | none | APP | n/a | Why Tally asked after saving (`invoice_08`). |

## G. Kept by Tally on the voucher, not shown on the screen (from the XML)

| XML tag (path) | Seen on (Tally · our app) | Value in this run | Our fact (or "none") | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|
| `CMPGSTIN`, `GSTREGISTRATION` (TAXREGISTRATION) | Tally: setup_03 (GST registration; not on the invoice screen) · App: top bar of every app screenshot ("GSTIN 29AAECU0000U1Z1") | 29AAECU0000U1Z1, "Karnataka Registration" | `own_gstin` | ENG | `fin.branch.gst_identifier_id` → `pc.party_identifier.value` (company GST Details) | Our GSTIN as printed. The registration's name is Tally's "tax unit". |
| `CMPGSTSTATE`, `CMPGSTREGISTRATIONTYPE` | Tally: not on screen (XML only) · App: not on screen | Karnataka, Regular | none | PNC | `fin.branch`, `tally.gst_registration_detail` | |
| `GUID`, `REMOTEID` | Tally: not on screen (XML only) · App: not on screen | 3cf4836c-…-00000001 | candidate for `source_key` | ENG | our `fin.sales_invoice.sales_invoice_id` | Tally's own unique id of the voucher. |
| `MASTERID`, `ALTERID`, `VOUCHERKEY`, `VOUCHERRETAINKEY` | Tally: not on screen (XML only) · App: not on screen | 1, 1, 199101798940680, 1 | none | APP | not kept (ours: `version_number`) | ALTERID goes up on every change: needed if invoices can be amended after the event (README "did not fit" 7). |
| `VOUCHERNUMBERSERIES`, `NUMBERINGSTYLE` | Tally: setup_10a (Voucher Type: Method of Voucher Numbering) · App: app_01, app_03 (Voucher Type Alteration) | Default, Auto Retain | none | APP | `tally.voucher_type.numbering_method`, `numbering_behaviour` **(0010)** | |
| `ISINVOICE`, `ISOPTIONAL`, `ISCANCELLED`, `ISPOSTDATED`, `ISDELETED`, `ISONHOLD`, `ISVOID` | Tally: not on screen (XML only) · App: not on screen | Yes, No, No, No, No, No, No | none | ENG (state) | stage on `fin.sales_invoice` | A cancelled or optional voucher must not post: needs events in later rounds. |
| `EFFECTIVEDATE` | Tally: not on screen (XML only) · App: not on screen | 20261202 | none | ENG | (= date) | Differs from `DATE` only with "Use effective dates" on the voucher type. |
| Item: `GSTHSNNAME`, `GSTOVRDNTAXABILITY`, `GSTOVRDNTYPEOFSUPPLY`, `HSNSOURCETYPE`, `GSTSOURCETYPE` | Tally: setup_09 (stock item; not on the invoice screen) · App: app_04 (item list shows "(18%)") | 8481, Taxable, Goods, Stock Item, Stock Item | none | OTHER | `fin.sales_invoice_line_detail.hsn_sac`, item master | GSTR-1 HSN summary needs the HSN per line. |
| Item: `RATEDETAILS.LIST` (`GSTRATEDUTYHEAD`, `GSTRATE`) | Tally: not on screen (XML only) · App: not on screen | CGST 9, SGST/UTGST 9, IGST 18, Cess –, State Cess – | none | OTHER | `fin.sales_invoice_line_detail.gst_rate` 18 | Tally keeps the rate per tax head on each line. |
| Item: `BATCHALLOCATIONS.LIST/GODOWNNAME`, `BATCHNAME` | Tally: not on screen (XML only) · App: not on screen | Main Location, Primary Batch | none | OTHER | `fin.sales_invoice_line_detail.godown_name`, `batch_name` **(0010)** | Tally fills them although godowns and batches are off: the answer to question 2. |
| Item: `ACCOUNTINGALLOCATIONS.LIST/LEDGERNAME` | Tally: invoice_07 (Sales ledger) · App: app_04 (Sales ledger) | Sales – Domestic | none | ENG | sales line's ledger | The sales ledger is stored on each item line. |
| Ledger lines: `ISDEEMEDPOSITIVE`, `AMOUNT` | Tally: not on screen (XML only) · App: not on screen | Yes / -590000.00 (party); No / 45000.00 (taxes) | (amounts) | ENG | `side` Dr/Cr and positive amounts | **Sign:** Tally writes a debit as a negative amount. |
| Tax lines: `ROUNDTYPE`, `VATEXPAMOUNT` | Tally: not on screen (XML only) · App: not on screen | Not Applicable, 45000.00 | none | ENG | not kept (rounding: round 2) | |
| `BILLALLOCATIONS.LIST` (`NAME`, `BILLTYPE`, `BILLCREDITPERIOD`, `AMOUNT`) | Tally: invoice_05 · App: app_10 | SI/26-27/0420, New Ref, 30 Days, -590000.00 | (`due_date`) | ENG | `tally.bill_allocation` | |
| `STAT.LIST/STATKEY` | Tally: not on screen (XML only) · App: not on screen | 2026 · 205 · Outward Invoice · SI/26-27/0420 | none | APP | not kept | Tally's GST return classification: "Outward Invoice". |
| `ISEWAYBILLAPPLICABLE`, `EWAYBILLDETAILS.LIST/INTRASTATEAPPLICABILITY` | Tally: not on screen (XML only) · App: not on screen | No, No | none | APP | not kept | **Not explained.** The company has e-Way Bill applicable from 1-Apr-26, intrastate Yes (`setup_03`), and the invoice is ₹5,90,000, yet the voucher says No. Possibly because we declined e-Way Bill generation after saving; not verified. |
| `VCHGSTSTATUS*`, `ISELIGIBLEFORITC`, `ISREVERSECHARGEAPPLICABLE`, `ISECOMMERCESUPPLY`, … (about 120 other Yes/No flags) | Tally: not on screen (XML only) · App: not on screen | as exported | none | APP | not kept | Full list in `extra/fields_tally_xml.md`. Reverse charge, e-commerce and the e-invoice (IRN) flags matter in later rounds. |

## Who made and approved it (not on Tally's screen)

| Field | Seen on (Tally · our app) | Value in this run | Our fact | Where it belongs | Our app | Notes |
|---|---|---|---|---|---|---|
| Made by | Tally: not on screen (Tally has no maker) · App: app_05 (saved by the Accounts Executive; role bar) | Tally: not recorded. Our app: Accounts Executive | `made_by` | ENG | `fin.sales_invoice.submitted_by_contact_id` | The XML has no user tag (`ISSECURITYONWHENENTERED` No). Answer to question 1 in the README. |
| Approved by | Tally: not on screen (Tally has no approval) · App: none (follows Tally; app_06, app_07 show the optional maker-checker mode) | none | `approved_by` (null) | ENG | – | Our app follows Tally: no approval step. |
