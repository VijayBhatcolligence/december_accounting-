# AE-EV-001 · Tally research checklist (Track A)

Written by analyst, 11-Dec-2026 (task #11, brief v3 Phase 3). Tally was **not** driven by the analyst; the XML port was not used. Screen answers from the lead's 11-Dec run added (task #21 addendum).
This file lists **what we must know about Tally** for Event 001 and how each point is known. It adds or drops no field
(fields belong to `team/contracts/`). The step-by-step screen flow is in `team/events/AE-EV-001/parity.md` (24 rows); the
entry under both stock treatments is in `team/events/AE-EV-001/accounting.md`. This checklist points to them and does not
repeat them.

## How each point is known

| Code | Meaning | Counts as proof of Tally behaviour? |
| --- | --- | --- |
| **S** | Tally screen: a screenshot or S2 video frame we hold (path given) | Yes, for the company and release it was taken in |
| **D** | Tally documentation: help.tallysolutions.com, read 11-Dec-2026 (page in the Sources table) | Yes for the feature; **not** for exact words, order or defaults of our release (help pages describe TallyPrime 7.x; our release is unknown, R-B15) |
| **A** | Accounting check: the event library, the CA's rules, the law | For the entry only, not for the screen |
| **P** | Project document: our run logs, field lists, XML exports | Only as far as its own source (a screenshot, an XML tag) |
| **U** | **Unverified.** The line says what to check and where (V-nn in `team/parity/to_verify.md`) | No |

State: **known** = proven by S (or D for a feature's existence) · **partly** = proven in part, the rest U · **unverified**.
"Needs Tally" = only a screen check can settle it; "docs" = Tally documentation settled it; "XML" = the read-only XML port
can settle the data part; "Bijay" = needs his scope decision first.

Paths: `e1/` = `deliverables/aryan/event-001/screens/tally/`, `e2/` = `deliverables/aryan/event-002/screens/tally/`,
`1b/`, `1c/` = the variants' `screens/tally/`, `vid t_NNNN` = S2 video frame, `uc10/` = `03_tally/ui_check/2026-12-10/`, `uc11/` = `03_tally/ui_check/2026-12-11/` (lead's run, 11-Dec, TallyPrime 7.0 EDU).

## A. The business event (step 1)

| # | Point | What we know | How | Source | State |
| --- | --- | --- | --- | --- | --- |
| R-A01 | The event | Credit sale of goods within Karnataka: 100 units to a Bengaluru dealer on 30-day credit; AE checks the posted invoice and delivery challan | A | library v2 sheet 2, AE-EV-001 | known |
| R-A02 | Library documents | Sales tax invoice (**e-invoice with IRN**), delivery challan, approved sales order; supporting: e-way bill, customer PO | A | same row, "Source Document", "Supporting Files" | known. The Tally runs had e-invoicing **No** (R-B03), so the IRN part is not in any Tally evidence: R-F07 |
| R-A03 | Library checks | Customer GSTIN active; place of supply Karnataka → CGST + SGST; rate and HSN as per item master; invoice value = SO rate × dispatched qty; IRN generated; no duplicate invoice number | A | same row, "Verification Required" | known. Each check maps to a row below: GSTIN R-B07, place of supply R-D03, rate/HSN R-D09, SO rate R-F03, IRN R-F07, duplicate R-B13 / R-F12 |
| R-A04 | Two data sets | Library: Sri Lakshmi Traders, 2,50,000 + 22,500 + 22,500, SI/26-27/0412 against SO 0388. Tally runs: Ganesh Engineering, 100 × 5,000 = 5,00,000 + 45,000 + 45,000 | A, P | library sheet 3; `05_verification/runs/2026-12-01_S2_tally_run.md`; `e1/after_02` | known. Certification follows the S2 run (CLAUDE.md "Proof of a step"); no source figure is changed |
| R-A05 | Completion evidence (library) | Invoice posted with IRN reference; appears in sales register and GSTR-1 draft; customer ledger shows open item | A | library sheet 2, "Completion Evidence" | known as a requirement. Tally reports for it: section G |

## B. Configuration that decides the screen

| # | Point | What we know | How | Source | State · settle by |
| --- | --- | --- | --- | --- | --- |
| R-B01 | Company | UAT Valves Private Limited, Karnataka, FY from 1-Apr-26, INR | S | `e1/setup_01`; `deliverables/aryan/event-001/setup.md` row 1 | known |
| R-B02 | F11 features | 7 rows shown by default: Maintain Accounts Yes, Bill-wise Yes, Maintain Inventory Yes, Integrate Accounts with Inventory Yes, GST Yes, Company GST Rate No, TDS No | S | `e1/setup_02`; `03_tally/ui_check/2026-12-04/ui_04` | known |
| R-B03 | Company GST registration | Regular, GSTIN 29AAECU0000U1Z1, GSTR-1 Monthly; e-Way Bill applicable Yes from 1-Apr-26, for intrastate Yes; **e-Invoicing applicable No** | S | `e1/setup_03` | known |
| R-B04 | e-Way Bill threshold | Tally documentation: the threshold limit (interstate, intrastate) is set in Company GST Details and can be overridden under F11 from Release 2.0; e-Way Bill details are exported only when the value is ≥ the threshold. `e1/setup_03` shows **no threshold field**. The saved voucher has `ISEWAYBILLAPPLICABLE` No although the value is 5,90,000 | D, S, P | D: e-Way Bill FAQ; `e1/setup_03`; `deliverables/aryan/event-001/fields.md` §G | **unverified**. UAT look (`uc11/V-25_*`): no threshold field. Clue (test company UAT Test 11Dec, `uc11/`): the GST/e-Way line did not appear on a 5,900 invoice, did at 59,000 (`V-29_credit_days_2b`): a threshold between the two, to verify. **V-25** |
| R-B05 | Sales ledger | Sales – Domestic, Sales Accounts, GST Applicable, HSN/rate "As per Company/Group", Type of Supply Goods (Tally's default here is Services) | S | `e1/setup_04`; setup.md row 4 | known |
| R-B06 | Tax ledgers | Output CGST, Output SGST: Duties & Taxes, Type of Duty/Tax GST (default Others), tax type CGST / SGST-UTGST, 0 % | S | `e1/setup_05`, `setup_06` | known |
| R-B07 | Party ledger | Ganesh Engineering: Sundry Debtors, bill-by-bill Yes, Default credit period 30 Days, **Check for credit days No**, Regular, GSTIN 29AAPFG7315M1ZQ, Karnataka | S | `e1/setup_07`; setup.md row 7 | known. Whether Tally checks the GSTIN is *active* (library R-A03): no Tally evidence; GSTIN validation online needs a portal login, which we never do: **out of reach** |
| R-B08 | Credit limit on the party | Not set in the runs. Tally documentation: when a voucher takes the party over its credit limit, an error shows **at accept**, with the limit and the excess; the entry must be lowered (or post-dated override) | D | Tally documentation, "Exceeding Credit Limits" (Tally.ERP 9 pages te9rel61–65; the TallyPrime page was not opened) | **known** (test company UAT Test 11Dec, `uc11/`): F12 "Provide Credit Limits" (after "Show more configurations" Yes) → "Specify credit limit"; at Ctrl+A a red **Error** "Oops! Credit Limit of 'Ganesh Engineering' 8,00,000.00 Dr exceeded! (Current 9,44,000.00 Dr)"; the voucher is **not saved** (blocking) (`V-29_f12_1`, `_1b`, `V-29_ledger_2`, `V-29_credit_limit_1`) |
| R-B09 | Check for credit days | No in the runs. Tally documentation: Yes warns during voucher entry when the party is past its credit period or has pending bills | D, S | `e1/setup_07` (No); Tally documentation (credit limits pages) | **known** (test company UAT Test 11Dec, `uc11/`): with Yes, an orange **Warning** right after the party pick: "'1' bill(s) of 'Ganesh Engineering' is outstanding. Due date exceeded! Press any key to continue"; not blocking (`V-29_ledger_days_4`, `V-29_credit_days_2`) |
| R-B10 | Unit | NOS, UQC NOS-NUMBERS, 0 decimals | S | `e1/setup_08` | known |
| R-B11 | Stock item | Hydraulic Valve, NOS, HSN 8481, Taxable 18 %, Goods; no opening stock; no standard selling price | S, P | `e1/setup_09`; `tally_all_masters.xml` (`STANDARDPRICELIST` empty) | known |
| R-B12 | Sales voucher type | Method Automatic, Retain Original Voucher No., show unused numbers Yes, effective dates No, zero-valued No, Optional by default No, narration Yes, POS No, print after saving No, WhatsApp after saving No. Numbering details: prefix SI/26-27/, start 420, width 4, prefill 0, restart yearly | S | `e1/setup_10a`, `setup_10b` | known |
| R-B13 | Duplicate invoice numbers | `e1/setup_10a` (Method Automatic) shows **no "prevent duplicates" line**. Tally documentation: the option "Prevent creating duplicate Voucher Nos" exists on the voucher type, but pages differ on which methods show it (TallyPrime page: Automatic (Manual Override) and Multi-user Auto; older pages: Automatic and Manual) and it can be set only before the type has vouchers | S, D | `e1/setup_10a`; Tally documentation, voucher numbering pages | partly. Sales type: Automatic, no prevent line; methods offered Automatic, Automatic (Manual Override), Manual, Multi-user Auto, None (`uc11/V-30_prevent_dup_1`, `_1b`); which methods show the line: **V-30** rest |
| R-B14 | F12 Configure (Sales) | Every option as found (Buyer details Yes, Dispatch/Order/Export Yes, Order No, Export No, common ledger Yes, default bill-wise No, list of bills Yes, final balances Yes, negative stock warning Yes, voucher No. as bill ref Yes, modify GST/HSN No, send e-Way Bill after saving Yes …) | S | `e1/invoice_06`; fields.md §F | known |
| R-B15 | **Our TallyPrime release** | Not recorded anywhere. Help pages read today describe TallyPrime 7.x (7.0, 7.1, 7.2 named); some e-Way/e-Invoice behaviour changes by release | U | `e1/setup_*` show "TallyPrime EDU" only | **known: TallyPrime 7.0 (Latest), Educational Mode** (`uc11/V-26_release_1`, 11-Dec). D points from 7.x pages apply |
| R-B16 | Educational mode | EDU accepts only dates on the 1st, 2nd or 31st of a month | P | `03_tally/walkthroughs/S2_ganesh_main_scenario.md` line 29 | known (project). Test dates must follow it (2-Dec-26 does) |

## C. Screen flow and keys

The flow itself: `team/events/AE-EV-001/parity.md` §1, 24 rows, every row with a screenshot or frame; 13 rows carry a
to-verify part (V-01…V-07, V-18, V-21…V-23). Below: only what Tally documentation adds, and what stays open.

| # | Point | What we know | How | Source | State · settle by |
| --- | --- | --- | --- | --- | --- |
| R-C01 | Open the voucher | F8 from Gateway → Vouchers; title "Accounting Voucher Creation", tag "Sales" | S, D | `e1/invoice_01`; Tally documentation, GST sales: "Alt+G (Go To) > Create Voucher > F8 (Sales)" | known |
| R-C02 | Change mode | **Ctrl+H**, "To change mode – open vouchers in different modes" (right button "H: Change Mode"); list Item Invoice / Accounting Invoice / As Voucher | D, S, P | Tally documentation, keyboard shortcuts; `e1/invoice_00`; setup.md "Ctrl+H Change Mode → Item Invoice" (3-Dec run) | known. Ctrl+H list Item Invoice / Accounting Invoice / As Voucher seen 11-Dec (`uc11/V-01_f8_mode_3`) |
| R-C03 | Mode on reopening F8 | `e1/invoice_00` shows Accounting Invoice on a new company | S | `e1/invoice_00` | **known**: F8 remembers the last mode used (switched to Accounting Invoice, quit unsaved, F8 reopened in Accounting Invoice) (`uc11/V-01_f8_mode_1`…`_4`) |
| R-C04 | Other right-button keys | Ctrl+I "add more details to a master or voucher for the current instance"; Ctrl+L "mark a voucher as Optional"; Ctrl+T "mark a voucher as Post-Dated"; Ctrl+O "open Related Reports during voucher entry"; Ctrl+F "autofill details in stat vouchers"; F2 date; F12 configurations | D | Tally documentation, keyboard shortcuts | known (S, 11-Dec): Ctrl+I List of More Details; Ctrl+L → "Status : Optional", button "L: Regular"; Ctrl+T → "Status : Post-Dated", button "T: Current"; each toggles back (`uc11/V-18_buttons_2`…`_4b`) |
| R-C05 | Create from a list | Alt+C "create another master on the fly while creating masters and vouchers" ("Create" shown in the party list) | D, S | Tally documentation, keyboard shortcuts; `e1/invoice_01`, `invoice_03` | known (S): Alt+C opens "Ledger Creation (Secondary)" from the party list (`uc11/V-22_create_key_1`, `_1b`) |
| R-C06 | Alter a master from the voucher | Ctrl+Enter "alter a master during voucher entry" (bottom bar) | D | Tally documentation, keyboard shortcuts | known per docs; not used in Event 001 |
| R-C07 | Remove a line | Ctrl+D "remove item/ledger line in a voucher" | D | Tally documentation, keyboard shortcuts | known per docs |
| R-C08 | Narration from last time | Alt+R "retrieve Narration for the same party from the previous voucher entry" | D | Tally documentation, keyboard shortcuts | known per docs |
| R-C09 | Delete, cancel | Alt+D delete, Alt+X cancel (bottom bar); the bar shows "D: Delete", "X: Cancel Vch" | D, S | Tally documentation, keyboard shortcuts; `e1/invoice_07` | known as keys. What a cancel does to the books: R-F13 |
| R-C10 | Accept | Ctrl+A "accept or save a screen"; "Accept ?" box "Yes or No" in the S2 video | D, S | Tally documentation; vid t_0734 | **known**: Enter in empty Narration → "Accept ? Yes or No" (UAT, `uc11/V-04_accept_box_1`); **Ctrl+A saves at once with no box** (test company UAT Test 11Dec, `uc11/`) (`V-24_tc_ctrl_a_2`). Again in UAT Valves on Credit Note 2: Ctrl+A saved with no Accept? box (`uc11/EV008_cn_09_saved`) |
| R-C11 | Leave without saving | Esc "go back to the previous screen by closing the currently open screen"; Ctrl+Q "exit a screen"; "Quit ?" box seen on a blank receipt | D, S | Tally documentation; vid t_1236 | **known**: Esc clears a filled field; Esc on the empty field → "Quit ? Yes or No"; Y leaves unsaved (`uc11/V-05_quit_box_1`, `_2`, `V-05_after_quit_3`). Ctrl+Q leaves an untouched voucher (UAT) and a filled one (test company UAT Test 11Dec, `uc11/`) with no box (run note) |
| R-C12 | Pop-up order | Dispatch Details → Party Details → Sales ledger → items → tax ledgers → GST/e-Way question → Additional Details → Bill-wise → Narration → Accept | S, D | parity.md rows 6–18; Tally documentation, GST sales (Dispatch Details, then Party Details, then Sales ledger, items, tax ledgers, Ctrl+A) | known (S, 11-Dec): … tax ledgers → GST/e-Way question → Additional Details (Part B Mode Not Applicable closes it) → cursor on the **total** → Bill-wise Details → Narration → Accept (`uc11/V-03_order_1`, `_2`, `_last`, `V-04_accept_box_1`). No Accept? box on Dispatch, Party, Consignee pop-ups (run note) |
| R-C13 | "Provide GST/e-Way Bill details" | Shown **Yes** on new vouchers; Yes opens "Additional Details : Local Sales - Taxable"; not stored (reopened voucher shows No). Tally documentation names a Rs 50,000 threshold for e-Way Bill but none of the pages read verbatim says when the question itself appears or its default | S, D | `e1/invoice_07`, `invoice_04`, `after_03`; Tally documentation, e-Way Bill FAQ | **known**: shown above Narration from the first item line; default **Yes** (Yes/No list); no F12 line of that name (`uc11/V-02_gst_ewb_default_1`, `V-02_f12_2`, `V-07_after_items_0`). Its threshold link: V-25 |
| R-C14 | After saving | "Do you want to send voucher details for e-Way Bill generation?" (F12 "Send e-Way Bill details after saving Voucher" Yes). Tally documentation: with e-invoicing on, a message prompts to generate the e-Invoice after Ctrl+A, then a portal login | S, D | `e1/invoice_08`; vid t_0744; Tally documentation, e-Invoicing in TallyPrime; Generate e-Way Bill online | known for UAT (e-invoicing off). The e-invoice prompt: R-F07 |
| R-C15 | Negative stock | Box "Warning: Negative stock (-)200 NOS, Press any key to continue" on leaving Quantity | S | `e2/invoice_01` | known (seen on SI/0421; not captured on SI/0420) |
| R-C16 | Rate offered | 5,000.00 offered from earlier sales (no price list, no standard price) | S, D | `03_tally/reference/sales_rate_default.md` (7-Dec screen; help pages on price list and standard price) | partly: 5,000.00 filled in UAT (`uc11/V-23_after_item_3`); (test company UAT Test 11Dec, `uc11/`) the first invoice offered no rate, the second offered 5,000 (`V-24_tc_before_save_1`, `V-31_new_0`): the last rate is offered. Whose last rate (this party or any): still to verify (one party only) |
| R-C17 | Date before the party | Blank voucher shows no date; later screens show 2-Dec-26 Wednesday | S | `e1/invoice_01`, `invoice_02` | **known**: date blank while the party list is open; 2-Dec-26 Wednesday once it closes (`uc11/V-21_date_1`, `_2`) |
| R-C18 | Sales ledger list | Tally lets the user pick any Sales Accounts ledger (stated in our rule L-01 notes, no screenshot) | P | `06_gaps/ui_next_part.md` §4 | **known**: list = Sales – Domestic, Service Income – AMC, Service Income – Installation, with Create and Show More (`uc11/V-06_sales_ledger_list_1`). Ours lists goods only (L-01): deliberate difference |
| R-C19 | Tax ledger lines | User picks Output CGST, then Output SGST below the items; Tally fills 45,000.00 on pick. Tally documentation: "Choose CGST and SGST for intrastate sales" | S, D | vid t_0700; `e2/invoice_04`; Tally documentation, GST sales | **known**: no tax line added by itself; user types/picks Output CGST, Output SGST (list: End of List, Output CGST, Output IGST, Output SGST); amount 45,000.00 fills on pick (`uc11/V-07_tax_line_pick_1`, `_list_1b`, `_pick_2`, `V-07_tax_lines_3`) |
| R-C20 | Item allocation pop-up | Stock Item Allocations opens when the invoice comes from a note; on a plain invoice with godowns off: not seen | S | vid t_0691 | **known**: with an order pending (UAT) "Item Allocations for: Hydraulic Valve" opens after the item (`uc11/V-23_after_item_2`, `_2b`, `_3`); with nothing pending (test company UAT Test 11Dec, `uc11/`) no allocation pop-up (`V-24_tc_before_save_1`). The item list opens only after a letter is typed (`V-23_item_list_1`) |

## D. Fields: behaviour only

Every field of the run and its XML tag is in `deliverables/aryan/event-001/fields.md` (sections A–G). Nothing here adds
or drops a field. Open points about how fields behave:

| # | Point | What we know | How | Source | State · settle by |
| --- | --- | --- | --- | --- | --- |
| R-D01 | Party Details filled from the ledger | Buyer, mailing name, address, state, country, registration type, GSTIN, place of supply: filled, editable; Tally keeps the copy on the voucher | S, P | `e1/invoice_03`; fields.md §C | known |
| R-D02 | Consignee (Ship to) | Not on the Party Details screen in the run; the XML carries consignee name, state, pincode, GSTIN = the buyer. Tally documentation: a sales voucher can capture buyer and consignee; from 7.1, a Ship-To GSTIN is required when Bill To and Ship To differ (e-Way Bill) | S, P, D | `e1/invoice_03`; fields.md §C; `1b/inv_02` (I: More Details → "List of More Details" shows **Consignee Details** = Ganesh Engineering); Tally documentation, GST sales; Generate e-Way Bill online | **known**: Ctrl+I → Consignee Details → "Party Details" screen: Consignee (Ship to), Mailing Name, Address, State, Country, Pincode 560044, GSTIN, filled = buyer (`uc11/V-27_consignee_1`) |
| R-D03 | Place of Supply | On Party Details, Karnataka; drives CGST + SGST | S | `e1/invoice_03` | known |
| R-D04 | Due date | Shown as "30 Days (1-Jan-27)"; stored as base date + period (`BILLCREDITPERIOD JD=… P="30 Days"`), not as a date | S, P | `e1/invoice_05`; fields.md §E | known |
| R-D05 | Bill name | = voucher No. (F12 "Use Voucher No. as Bill Reference" Yes) | S | `e1/invoice_05`, `invoice_06` | known |
| R-D06 | GST/e-Way question not stored | Reopened voucher shows No; no XML tag | S, P | `e1/after_03`; fields.md §A | known |
| R-D07 | `ISEWAYBILLAPPLICABLE` No | Not explained (see R-B04) | P | fields.md §G | **unverified**: V-25 (see the 5,900 / 59,000 clue in R-B04) |
| R-D08 | Godown, batch filled though off | XML: Main Location, Primary Batch | P | fields.md §G | known (XML) |
| R-D09 | HSN and rate per line | From the stock item; not editable on the voucher while F12 "Modify GST & HSN/SAC related details" = No | S, P | `e1/invoice_06`; fields.md §F, §G | known that they come from the item; the edit with Yes: not needed for Event 001 |
| R-D10 | Rate inclusive of tax | F12 option No in the run | S | `e1/invoice_06` | known it is off; behaviour with Yes not researched (not in Event 001) |

## E. Accounting treatment

| # | Point | What we know | How | Source | State · settle by |
| --- | --- | --- | --- | --- | --- |
| R-E01 | Tally's entry | 4 lines: Dr Ganesh 5,90,000 · Cr Sales – Domestic 5,00,000 · Cr Output CGST 45,000 · Cr Output SGST 45,000; no stock or cost line | S, A | `e1/after_02`, `after_04`; library sheet 3 (same shape at 2,95,000); `team/events/AE-EV-001/accounting.md` | known. Accounting review of T4 is pending (reviewer) |
| R-E02 | Trial balance | 5,90,000 = 5,90,000 (event alone); 5,96,710 = 5,96,710 (whole S2) | S, P | `e1/after_04`; S2 run log §3 | known |
| R-E03 | Periodic vs perpetual | Tally posts no cost per voucher in either run; perpetual is the engine's option, not Tally's | S, A | accounting.md; Q-06 (open) | known for Tally; the choice is Bijay's (Q-06) |
| R-E04 | What F11 "Integrate Accounts with Inventory" does | Yes: stock balances come from the inventory records into the Balance Sheet and P&L; No: closing stock typed by hand | D | Tally documentation, "Integrating Accounts with Inventory" (**Tally.ERP 9** pages te9rel49–65; no TallyPrime page found) | **known**: Integrate = Yes (UAT): Balance Sheet has no Closing Stock line, P&L Opening / Closing Stock lines empty (`uc11/V-24_bs_yes_3`, `V-24_pl_yes_4`). Integrate = No (test company UAT Test 11Dec, `uc11/`): the same 4 lines post; Balance Sheet without stock; P&L has **no stock lines at all**; Stock Summary still (-)100 NOS: stock still moves (`V-24_daybook_1`, `V-24_bs_2`, `V-24_pl_2b`, `V-24_stock_2c`) |
| R-E05 | Stock after the sale | −100 NOS (no opening stock), quantity only | P | S2 run log §4 | known: Stock Summary 11-Dec shows Hydraulic Valve (-)365 NOS, no rate, no value, after all UAT vouchers (`uc11/V-28_stock_4`). After EV-008 (R1): (-)360 NOS (`uc11/EV008_after_04_stock`) |
| R-E06 | Tax worked out by Tally | Amount filled when the tax ledger is picked | S | `e2/invoice_04` | known |
| R-E07 | Rounding | `ROUNDTYPE` Not Applicable on the tax lines; amounts are whole rupees | P | fields.md §G | known; rounding is not part of Event 001's data |
| R-E08 | GST return class | XML `STATKEY` "Outward Invoice" | P | fields.md §G | known (XML); the GSTR-1 screen: **V-28** |

## F. Scenarios: what Tally supports, what we have seen

| # | Scenario | In Tally? | How | Source | State · settle by |
| --- | --- | --- | --- | --- | --- |
| R-F01 | Plain item invoice (no order, no note) | Seen, saved: SI/26-27/0420 | S | `e1/invoice_00`…`09`, `after_01`…`05` | known |
| R-F02 | Invoice from a delivery note | Seen, saved: S2 Sales 1 from DN 1; UAT SI/26-27/0424 from DN 1 (10 NOS) | S | vid t_0664–0745; `1c/inv_01`…`06`, `1c/dn_00`…`06` | known |
| R-F03 | Invoice against a sales order, part billed | Seen, saved: SI/26-27/0423 bills 60 of 100; Sales Order Outstanding shows 40 pending | S | `1b/inv_01`…`05`, `1b/after_02` | known |
| R-F04 | Goods with a service line | Seen, saved: SI/26-27/0421 (goods + installation) | S | `e2/invoice_*` (deliverables `event-002`, library EV-001 with a service line, TA1 finding 4) | known |
| R-F05 | Several items, one sales ledger | Not seen (every run had one item) | U | – | **unverified**; not in the scenario. Ask Bijay whether it belongs to Event 001 |
| R-F06 | A sales ledger per item (F12 common ledger No) | Our reading of the F12 option only; not seen | P | fields.md §F | **unverified**; not in the scenario (Bijay) |
| R-F07 | Invoice as an e-invoice with IRN (library) | UAT has e-invoicing **No**. Tally documentation: with e-invoicing on, Tally prompts to generate the e-Invoice after Ctrl+A, asks for a portal login, then writes the IRN into the voucher and prints IRN and QR | D, S | `e1/setup_03`; Tally documentation, e-Invoicing in TallyPrime | **unverified** on screen. Generating needs a portal login, which no agent does. What can be checked without login (the prompt, the IRN fields): needs **Bijay** (a company setting) |
| R-F08 | e-Way Bill generated from the invoice | Runs answered **No** at the question; online generation needs a portal login | S, D | `e1/invoice_08`; Tally documentation, Generate e-Way Bill online | the question is known; generation is **out of reach** (login) |
| R-F09 | Different ship-to (consignee ≠ buyer) | Entry point seen (R-D02); a different consignee never entered | S, D | `1b/inv_02`; R-D02 | partly: the Consignee Details screen is seen (`uc11/V-27_consignee_1`); a different consignee was never entered: to verify |
| R-F10 | Credit limit exceeded | Not seen | D | R-B08 | **known** (test company UAT Test 11Dec, `uc11/`): blocking Error at Ctrl+A (R-B08, `uc11/V-29_credit_limit_1`). Note for own / T24: Backend 1.2 treats an exceeded limit as a warning; Tally blocks |
| R-F11 | Negative stock | Warning seen; Tally allows it | S | `e2/invoice_01`; S2 run log §4 | known |
| R-F12 | Duplicate invoice number | Automatic numbering: the No. is not typed (parity row 3); the prevent option: R-B13 | S, D | `e1/invoice_01`, `setup_10a` | partly: V-30 |
| R-F13 | Alter, cancel or delete a saved invoice | Keys known (R-C09); what the books show after a cancel (number kept? amounts nil?) and after an alteration (`ALTERID` rises, fields.md §G): not seen | D, P | Tally documentation; fields.md §G | **known** (test company UAT Test 11Dec, `uc11/`): alteration ("Accounting Voucher Alteration (Secondary)") recomputes amount, CGST / SGST and the bill; Alt+X → "Cancel ? Yes or No" → the Day Book keeps "(cancelled)", Vch No. 2, no amount; bill removed; number not reused (next 3); Alt+D not tried (`V-31_alter_1`…`_bills_5`, `V-31_cancel_6`…`_9`, `V-31_next_no_10`) |
| R-F14 | Optional or post-dated invoice | Keys known (Ctrl+L, Ctrl+T); the voucher type default "Optional" is No | D, S | Tally documentation; `e1/setup_10a` | not in Event 001's scenario |
| R-F15 | Unregistered buyer, cash sale, inter-state, export | Not Event 001: EV-007 (D), EV-002 (A), EV-006 (C). Some screens exist (`uc10/sales_03`…`06`) | S | `03_tally/ui_check/2026-12-10/README.md` | tracked under those events (tracker.md) |

## G. Evidence after saving (what our app's books must match)

| # | Report | What we know | How | Source | State · settle by |
| --- | --- | --- | --- | --- | --- |
| R-G01 | Day Book | The 4 lines, no stock line | S | `e1/after_01`, `after_02` | known |
| R-G02 | Trial Balance | Group-wise and ledger-wise, 5,90,000 = 5,90,000 | S | `e1/after_04`, `after_05` | known. UAT Valves now (R1, after EV-008): 21,72,600 = 21,72,600; group-wise, Sales Accounts shows 25,000 Dr and 18,45,000 Cr on one row (`uc11/EV008_after_03_tb`) |
| R-G03 | Ledger Vouchers / current balance | Ganesh 5,90,000 Dr; Sales – Domestic 5,00,000 Cr | S, P | `e1/after_03`, `e2/invoice_01`; S2 run log §3 | known |
| R-G04 | Bills Receivable (customer open item, library R-A05) | No Tally screenshot | U | – | **known**: 0420 pending 5,60,500 (after CN 1), 0421…0424, all due 1-Jan-27, total 21,77,100 (`uc11/V-28_bills_rec_1`). After EV-008 (R1): 0420 **5,31,000**, total 21,47,600 (`uc11/EV008_after_02_bills`) |
| R-G05 | Sales Register | No Tally screenshot | U | – | **known**: December 0420…0424, 22,06,600 (`uc11/V-28_sales_reg_2`) |
| R-G06 | GSTR-1 (library R-A05) | No Tally screenshot. Tally documentation: Ctrl+O Related Reports → "GST Portal view of Invoice" in the voucher | D | Tally documentation, GST sales | **known**: opens on Nov; F2 to Dec: B2B 5 invoices 18,70,000 + 1,68,300 + 1,68,300; CDN 1 (-)29,500; not filed (`uc11/V-28_gstr1_3`, `_3a_nov`) |
| R-G07 | Stock Summary | −100 NOS per the log; no screenshot | P | S2 run log §4 | **known**: Hydraulic Valve (-)365 NOS, no value (`uc11/V-28_stock_4`). After EV-008 (R1): (-)360 NOS |

## G2. UAT Valves reference state (R1, after EV-008, 11-Dec-2026)

Figures in rows above marked "(UAT)" without "R1" were seen before EV-008. The current reference for any comparison in
UAT Valves is R1 (same table in `team/parity/to_verify.md` and the scripts §0b). The library entry for EV-008 now has a
Tally voucher in UAT Valves: Credit Note 2; its certification against our app is not done.

| Item | P0 (before EV-008, 11-Dec 18:12; backup `TDBK1800_100002.001`) | **R1: reference from 11-Dec, after EV-008** | Image (R1) |
| --- | --- | --- | --- |
| Masters | – | + ledger **Sales Returns** (Sales Accounts, GST Applicable, HSN/rate "As per Company/Group", Type of Supply Goods) | `uc11/EV008_ledger_0` |
| Day Book 2-Dec-26 | 8 lines: CN 1, Sales 0420…0424, DN 1, SO 1 | **9 lines**: + **Credit Note 2** (Dr Sales Returns 25,000 · Dr Output CGST 2,250 · Dr Output SGST 2,250 · Cr Ganesh 29,500); CN 1 unchanged (Dr Sales – Domestic) | `uc11/EV008_after_01_daybook`, `_01b_daybook_detailed` |
| Trial Balance (group-wise, 1-Apr-26 to 2-Dec-26) | Current Liabilities 3,32,100 Cr · Current Assets 21,77,100 Dr · Sales Accounts 18,45,000 Cr · **21,77,100 = 21,77,100** | Current Liabilities **3,27,600 Cr** · Current Assets **21,47,600 Dr** · Sales Accounts **25,000 Dr and 18,45,000 Cr on one row** · **21,72,600 = 21,72,600** | `uc11/EV008_after_03_tb` |
| Bills Receivable | 0420 5,60,500 · 0421 6,13,600 · 0422 5,90,000 · 0423 3,54,000 · 0424 59,000 = 21,77,100 | 0420 **5,31,000** (others unchanged) = **21,47,600** | `uc11/EV008_after_02_bills` |
| Stock Summary | Hydraulic Valve (-)365 NOS, no value | **(-)360 NOS**, no value | `uc11/EV008_after_04_stock` |
| Next numbers | F8 SI/26-27/0425 · Credit Note 2 | F8 **SI/26-27/0425** · Credit Note **3** | `uc11/EV008_cn_09_saved` |
| Pending order | SO 1, 40 NOS (offered again on CN 2's item allocation) | same | `uc11/EV008_cn_04b_orders` |

## H. Summary: what needs Tally, what docs settled

Counts after the 11-Dec-2026 screen runs (`uc11/` = `03_tally/ui_check/2026-12-11/`, TallyPrime 7.0 EDU): UAT Valves
inspect-only (nothing saved) and the test company UAT Test 11Dec (Q-19; its rows say so). Before: known 49, partly 11,
unverified 17; after the UAT run: 61 · 8 · 8.

| | Count | Rows |
| --- | ---: | --- |
| Points in this checklist | 81 | A 5 · B 16 · C 20 · D 10 · E 8 · F 15 · G 7 |
| Known (S, or D for a key or feature) | 68 | +12 UAT run: R-B15, R-C03, R-C11, R-C13, R-C17, R-C18, R-C19, R-D02, R-G04…R-G07; +7 test company: R-B08, R-B09, R-C10, R-C20, R-E04, R-F10, R-F13 |
| Partly | 4 | R-B13, R-C16, R-F09, R-F12 |
| Unverified | 5 | R-B04, R-D07 (V-25), R-F05, R-F06 (Q-18 scope), R-F07 (IRN, Q-17 later variant) |
| Out of reach (portal login) | 2 | R-B07 (the ledger is known; the "GSTIN active" check is not), R-F08 (e-Way Bill generation) |
| Not Event 001's scenario | 2 | R-F14, R-F15 |
| Settled or narrowed by Tally documentation (11-Dec, task #11) | 9 | R-C02, R-C04, R-C05, R-C06, R-C07, R-C08, R-C09 settled; R-B04, R-B13 narrowed |
| Screen checks for Event 001 | 19 | 17 verified (V-01…V-07, V-18, V-21…V-24, V-26…V-29, V-31), 1 partly (V-30), 1 unverified (V-25). V-19 belongs to 001b |
| Need Bijay first | 2 + scope | V-25's hidden lines (F11 "Show more features"); scope of R-F05, R-F06 (Q-18) |

Counts are checked by `python` over this file's rows (see T11 and T21 results).

## Sources (Tally documentation, read 11-Dec-2026)

| Topic | Page |
| --- | --- |
| Keyboard shortcuts | https://help.tallysolutions.com/tally-prime/keyboard-shortcuts/keyboard-shortcuts-tally/ |
| GST sales (flow, Ctrl+H, tax ledgers, Ctrl+O GST Portal view) | https://help.tallysolutions.com/tally-prime/sales-process/sales-of-goods-services/ (search summary of the GST sales pages) |
| e-Way Bill FAQ (threshold in Company GST Details; override from Release 2.0) | https://help.tallysolutions.com/tally/eway_bill_faq/ |
| Generate e-Way Bill online (Provide GST/e-Way Bill details = Yes; 7.1 Ship-To GSTIN) | https://help.tallysolutions.com/generate-e-way-bill-online/ |
| e-Invoicing in TallyPrime (prompt after Ctrl+A; IRN, QR) | https://help.tallysolutions.com/tally-prime/e-invoice-tallyprime/e-invoicing-in-tallyprime/ |
| Voucher numbering (prevent duplicate numbers) | https://help.tallysolutions.com/use-voucher-numbering-methods/ (search summary; pages disagree, R-B13) |
| Credit limits (Tally.ERP 9 pages) | https://help.tallysolutions.com/article/te9rel64/Advanced_Features/Advanced_Accounting_Features/Exceeding_Credit_Limits.htm |
| Integrate Accounts with Inventory (Tally.ERP 9 pages) | https://help.tallysolutions.com/docs/te9rel65/Reports/Display_Financial_Statements/Integrate_Accounts_with_Inventory.htm |
