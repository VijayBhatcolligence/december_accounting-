# Tally screen checks · 11-Dec-2026 · run note (lead, from the Claude desktop app)

Scripts: `team/tally_research/AE-EV-001_screen_scripts.md` (analyst, T21). TallyPrime **7.0 (Latest), Educational mode**.
Company: **UAT Valves Private Limited (100002)**. Also loaded: Sfdghsfhggs (100000), never opened. Nothing was saved in
UAT Valves: INS-END shows the same next number, Trial Balance and Day Book as P0. After that, EV-008 saved on purpose
(Sales Returns ledger + Credit Note 2); see its section.

Before the run, Bijay's own unsaved "Jgcjg" ledger form was quit without saving, on his yes.

## P0 · starting state and backup (Q-19 part 1)

| Item | Seen | Image |
| --- | --- | --- |
| Gateway | Period 1-Apr-26 to 31-Mar-27, current date Wed 2-Dec-2026 | `P0_gateway_1` |
| Companies | Sfdghsfhggs (100000), UAT Valves Private Limited (100002); data folder also holds Sahyadri Hydraulics Pvt Ltd (100001), not loaded | `P0_companies_2`, `P0_backup_6` |
| V-26 release | TallyPrime **7.0 (Latest)**, Educational Mode, backup location default TallyDrive. (Image shows PC details: keep local) | `V-26_release_1` |
| Trial Balance | Current Liabilities 3,32,100 Cr · Current Assets 21,77,100 Dr · Sales Accounts 18,45,000 Cr · **21,77,100 = 21,77,100** | `P0_trial_balance_4` |
| Day Book 2-Dec-26 | Credit Note 1 (29,500), Sales 0420 (5,90,000), 0421 (6,13,600), 0422 (5,90,000), 0423 (3,54,000), 0424 (59,000), Delivery Note 1 (10 NOS), Sales Order 1 (5,00,000) | `P0_daybook_5` |
| Backup | Alt+Y → Backup & Restore → Backup → Specify Path `C:\TallyBackup\2026-12-11` → UAT Valves only → End of List → **Accept? Y**. File `TDBK1800_100002.001`, 48,561 bytes, 11-Dec 18:12 | `P0_backup_6`, `P0_backup_done_7` |

## Inspect-only answers (UAT Valves)

| Check | Answer seen | Images |
| --- | --- | --- |
| V-01 mode | F8 opens in **Item Invoice**; N0 = **SI/26-27/0425**. Ctrl+H list: Item Invoice / Accounting Invoice / As Voucher. After switching to Accounting Invoice and quitting, F8 reopened in **Accounting Invoice** (mode is remembered). Switched back to Item Invoice | `V-01_f8_mode_1..4` |
| Quitting an empty voucher | Ctrl+Q leaves an untouched voucher with **no** Quit? box | – |
| V-21 date | Top right **blank while the party list is open**; shows "2-Dec-26 / Wednesday" once the list closes (Dispatch pop-up, Change Mode box) | `V-21_date_1`, `_2` |
| V-22 Alt+C | Alt+C in the party list opens **"Ledger Creation (Secondary)"**, Under = Sundry Debtors, bill-by-bill Yes, State Karnataka. Esc on the empty form → "Quit?" → Y returns to the party field | `V-22_create_key_1`, `_1b`, `_2` |
| Party list | ABC Inc, Cash, Chennai Agencies, Ganesh Engineering, HDFC Bank | `V-21_date_1` |
| Dispatch Details (Ganesh) | Delivery Note No(s) list: **New Number / Not Applicable** only (DN 1 not offered). Fields: Dispatch Doc No., Dispatched through, Destination, Carrier Name/Agent, Bill of Lading/LR-RR No. + Date, Motor Vehicle No. Enter on the last field closes it with **no Accept? box** | `V-21_date_2` |
| Party Details (buyer) | Buyer (Bill to) list (with Create, New Party), Mailing Name, Address (2 lines), State (list), Country, GST Registration type (list: Unknown, Composition, Regular, Unregistered/Consumer, Show More), GSTIN 29AAPFG7315M1ZQ, Place of Supply (list). Fields are **editable** in Tally. Closes on the last Enter with **no Accept? box** | `GEN_party_details_1` |
| V-06 sales ledger list | Sales – Domestic, Service Income – AMC, Service Income – Installation; "Create" and "Show More" at the top | `V-06_sales_ledger_list_1` |
| V-18 buttons | Ctrl+I → "List of More Details" (Dispatch, Export, Voucher Narration, Order, Party, Consignee, Reference No. & Date, Voucher No. Details, GST Registration Details, e-Way Bill Default/All). **Ctrl+L** → header "Status : Optional", button becomes "L: Regular"; again → back. **Ctrl+T** → "Status : Post-Dated", button becomes "T: Current"; again → back | `V-18_buttons_2..4b` |
| V-27 consignee | Ctrl+I → Consignee Details → "Party Details" screen: Consignee (Ship to) Ganesh Engineering, Mailing Name, Address, State Karnataka, Country India, **Pincode 560044**, GSTIN. Closes on the last Enter, no Accept? box | `V-27_consignee_1` |
| V-23 item | Cursor on Name of Item: **no list until a letter is typed**; then "List of Stock Items": End of List, Hydraulic Valve **(-)365 NOS**. After the item: "Item Allocations for: Hydraulic Valve" → **Tracking No.** list (New Number, Not Applicable) → **Order No.** list (Not Applicable; order 1 due 12-Dec-26, 40 NOS) → Quantity → **Rate 5,000.00 filled** → per NOS → Amount. Quantity 100 → **Warning "Negative stock (-)465 NOS — Press any key to continue"**. Next allocation line: Tracking list with End of List | `V-23_*` |
| V-07 tax lines | After the item line, Enter on the empty item → cursor on a **ledger line, no tax line added by itself**. Typing "Output" lists End of List (highlighted first), Output CGST, Output IGST, Output SGST. Picking Output CGST **fills 45,000.00 itself**; SGST the same. Total 5,90,000 | `V-07_*` |
| V-02 GST/e-Way question | "Provide GST/e-Way Bill details" sits **above Narration**, shown from the first item line; default **Yes** (Yes/No list). F12 Configuration has no line of that name; related: "Send e-Way Bill details after saving Voucher : Yes" (full F12 list in image) | `V-02_*`, `V-07_after_items_0` |
| V-03 order | Yes → **"Additional Details : Local Sales - Taxable"** (e-Way Bill No./Date, Dispatch from, Ship to, Transporter Name list New/None, Transporter ID, Part B Mode list Not Applicable/Road/Rail/Air/Ship). Mode = Not Applicable closes it (Part B skipped, no Accept? box) → cursor on the **total 5,90,000** → **Bill-wise Details for Ganesh: New Ref, name SI/26-27/0425, 30 Days (1-Jan-27), 5,90,000 Dr** (Method of Adj. list: Advance, Agst Ref, New Ref, On Account) → **Narration** | `V-03_order_1`, `_2`, `_last` |
| V-04 accept | Enter in empty Narration → **"Accept ? Yes or No"**. N → cursor back on Party A/c name, voucher kept, not saved | `V-04_*` |
| V-05 quit | Filled voucher: Esc 1 **clears the field** (party); Esc 2 on the empty field → **"Quit ? Yes or No"**; Y → Gateway, nothing saved | `V-05_*` |
| V-25 e-Way threshold | GST Registration (Karnataka): e-Way Bill applicable Yes, from 1-Apr-26, for intrastate Yes. More Details → e-Way Bill Details shows **only those 3 fields: no threshold visible**. F11 shows no e-Way line without "Show more features" (not opened). **Unverified: needs Bijay's yes to open hidden lines** | `V-25_*` |
| F11 (seen) | Maintain Accounts Yes, Bill-wise Yes, Maintain Inventory Yes, **Integrate Accounts with Inventory Yes**, GST Yes, Set/Alter Company GST Rate No, TDS No | `V-25_f11_5` |
| V-28 Bills Receivable | 0420 **5,60,500** · 0421 6,13,600 · 0422 5,90,000 · 0423 3,54,000 · 0424 59,000, all due 1-Jan-27; total 21,77,100 | `V-28_bills_rec_1` |
| V-28 Sales Register | December: 0420…0424, total 22,06,600 | `V-28_sales_reg_2` |
| V-28 GSTR-1 (Dec) | Opened on Nov by default; F2 → 1-12-26…31-12-26. 8 vouchers: 6 included, 2 not relevant. B2B 5 · taxable 18,70,000 · CGST 1,68,300 · SGST 1,68,300 · 22,06,600. CDN (Registered) 1 · (-)25,000 · (-)2,250 · (-)2,250 · (-)29,500. Total 18,45,000 / 3,32,100 / 21,77,100. Not Filed | `V-28_gstr1_3` |
| V-28 Stock Summary | Hydraulic Valve **(-)365 NOS, no rate, no value** | `V-28_stock_4` |
| V-24a BS / P&L (Integrate = Yes) | Balance Sheet: **no Closing Stock / Stock-in-hand line**; P&L 18,45,000 = Current Period. P&L: Opening Stock and Closing Stock lines **empty**; Sales 18,45,000 = Gross = Nett Profit | `V-24_bs_yes_3`, `V-24_pl_yes_4` |
| V-30 numbering | Sales voucher type: Method **Automatic**, Numbering behaviour Retain Original Voucher No., no "Prevent duplicate" line. Methods offered: Automatic, Automatic (Manual Override), Manual, Multi-user Auto, None. **Other methods not tried** (my Down key did not move off Automatic; quit with Ctrl+Q, no prompt). Partly answered | `V-30_*` |
| INS-END | F8 No. still **SI/26-27/0425**; Trial Balance 21,77,100 = 21,77,100; Day Book same 8 lines | `INS_END_*` |

## Operator notes (for lesson L-06)

- **Esc clears a field with a value even in F12 Configuration** ("Provide Buyer details" was blanked on screen). A second
  Esc closed the screen **without** a Quit? box and the value stayed Yes (rechecked: `CHK_f12_unchanged_1`). Use
  **Ctrl+Q** to leave config and master screens.
- Ctrl+Q left every untouched screen without a prompt.
- Typed text goes in via the clipboard fast path; lists filter on it fine.

## Q-19 parts 2–3 · test company "UAT Test 11Dec" (company no. 100003), on Bijay's "Yes, run them"

**All findings below are observations in the test company UAT Test 11Dec, not outcomes in UAT Valves.** The company is
left on disk (data folder `100003`), shut; deleting it needs Bijay's yes.

| Step | What was done / seen | Images |
| --- | --- | --- |
| TC-0 company | Alt+K → Create. Name typed with explicit spaces (the fast typing path dropped spaces once: "UATTest11Dec", corrected before saving). Address, Karnataka, 560058, FY/books 1-Apr-26 as setup row 1. Ctrl+A → "Loading Company" → "Company created successfully" features box: **Integrate Accounts with Inventory set to No**, rest as Tally showed | `TC0_create_1/2`, `TC0_loading_2b`, `TC0_f11_3a/3`, `TC0_gateway_4` |
| TC-0 masters | Rows 3–9 of setup.md: GST registration (Tally offered "Create New / Alter Existing": Alter; GSTIN 29AAECU0000U1Z1 accepted, **no refusal for a GSTIN used by another company**); Sales – Domestic (en dash typed fine; Type of Supply Goods); Output CGST; Output SGST; Ganesh Engineering (30 Days, credit-days No); Unit NOS (Unit creation ends with an **Accept? box**); Hydraulic Valve (HSN 8481, 18 %). Ledger Creation defaulted Under to the last group used | `TC0_m3_gst`, `TC0_m4_sales`, `TC0_m7_ganesh`, `TC0_m9_item` |
| V-24b invoice (Integrate = No) | F8 No. **1**, 2-Dec-26, same inputs as 3-Dec: no Item Allocations pop-up (no orders); negative stock warning (-)100; no rate prefilled (typed 5000); tax lines picked, 45,000 each filled; total **5,90,000**; GST question Yes → Additional Details → total → Bill-wise New Ref "1", 30 Days, 1-Jan-27 → Narration | `V-24_tc_before_save_1` |
| V-04 Ctrl+A part | **Ctrl+A saved at once, no Accept? box**; then "Do you want to send voucher details for e-Way Bill generation? Yes or No" → N | `V-24_tc_ctrl_a_2` |
| V-24b reports | Day Book: Sales 1, 5,90,000. Balance Sheet: Current Liabilities 90,000 + P&L 5,00,000 = Current Assets 5,90,000, **no stock line**. P&L: **no Opening Stock / Closing Stock lines at all** (with Integrate = Yes in UAT they were shown empty); Sales 5,00,000 = Gross = Nett. Stock Summary: **(-)100 NOS**, no value (inventory still moves) | `V-24_daybook_1`, `V-24_bs_2`, `V-24_pl_2b`, `V-24_stock_2c` |
| V-31 new | Invoice **2**: 10 @ 5,000 (rate now filled by itself), 59,000; saved (no Accept? box), e-Way → N | `V-31_new_0`, `V-31_daybook_0b` |
| V-31 alter | Day Book → Enter opens **"Accounting Voucher Alteration (Secondary)"**; on the saved voucher the GST/e-Way question reads **No**. Quantity 10 → 20: **Amount 1,00,000 and CGST / SGST 9,000 each changed by themselves**, total 1,18,000. Ctrl+A → e-Way box → N. Day Book 1,18,000; **Bills Receivable bill 2 = 1,18,000** (followed the change; total 7,08,000) | `V-31_alter_1`, `_3`, `_3b`, `_4`, `V-31_alter_bills_5` |
| V-31 cancel | Day Book, voucher 2 highlighted, **Alt+X → box "Cancel ? Yes or No"** → Y. Day Book keeps the line: **"(cancelled)", Vch No. 2, no amount**. Bills Receivable: only bill 1 (5,90,000). Trial Balance **5,90,000 = 5,90,000**. Next F8 No. = **3** (2 not reused) | `V-31_cancel_6…9`, `V-31_next_no_10` |
| V-29a credit limit | Ledger F12: "Provide Credit Limits" is hidden until **Show more configurations = Yes**; set Yes. Ledger gets **"Specify credit limit"** → 8,00,000 → shows "8,00,000.00 Dr", plus a new line "Override credit limit using post-dated transactions : No". In F8 the party line shows "Current balance 5,90,000.00 Dr · Credit Limit 8,00,000.00 Dr". 60 @ 5,000 = 3,54,000, no message during entry. **Ctrl+A → red "Error" box: "Oops! Credit Limit of 'Ganesh Engineering' 8,00,000.00 Dr exceeded! (Current 9,44,000.00 Dr)"**; cursor back on Party; **not saved**. Ctrl+Q then left the filled voucher **without a Quit? box** | `V-29_f12_1/1b`, `V-29_ledger_1c/2`, `V-29_entry_3a/3/3b`, `V-29_credit_limit_1` |
| V-29b credit days | Ledger: "Check for credit days during voucher entry" → Yes, saved. F8, F2 **2-1-27 accepted** (Saturday). Right after picking Ganesh: orange **"Warning: '1' bill(s) of 'Ganesh Engineering' is outstanding. Due date exceeded! Press any key to continue"**. Rest of entry (1 @ 5,000, 5,900): no further warning. Not accepted; Ctrl+Q | `V-29_ledger_days_4`, `V-29_credit_days_2`, `_2b` |
| V-25 clue (seen, not tested) | On the 5,900 invoice the line **"Provide GST/e-Way Bill details" did not appear at all**; it appeared on 59,000 and more. Suggests a value threshold between 5,900 and 59,000 (to verify) | `V-29_credit_days_2b` |
| TC-END | Alt+K → Shut → list showed Sfdghsfhggs (100000), **UAT Test 11Dec (100003)**, UAT Valves (100002) → shut 100003. Gateway then showed current date **2-Jan-2027** (session date carried from V-29b) → F2 back to 2-12-26. UAT Valves: F8 No. **SI/26-27/0425**, Trial Balance **21,77,100 = 21,77,100**, Day Book **same 8 lines** = P0. Loaded companies: Sfdghsfhggs, UAT Valves; folder 100003 on disk | `TC_END_*` |

Masters and vouchers made in UAT Test 11Dec: GST registration (altered), 4 ledgers, unit NOS, item Hydraulic Valve,
ledger Ganesh altered twice (credit limit 8,00,000; credit days Yes; F12 show-more Yes, credit limits Yes), Sales 1
(5,90,000), Sales 2 (59,000 → 1,18,000 → cancelled). Not saved: the 3,54,000 and 5,900 invoices.

## EV-008 · Credit note re-entered with Sales Returns · DELIBERATE SAVE in UAT Valves (Bijay: "Yes, run EV-008", S-1 and S-2 = go)

| Step | Seen | Images |
| --- | --- | --- |
| 0 Ledger (S-1) | Gateway → Create → Ledger: **Sales Returns**, Under **Sales Accounts**, Type of Ledger Not Applicable, Assessable Value Not Applicable, GST Applicable, HSN/SAC and Rate "As per Company/Group", Type of Supply **Goods** (default was Services). Ctrl+A saved, no Accept? box | `EV008_ledger_0` |
| 1 Open | Vouchers → Alt+F6: **Credit Note No. 2**, item-invoice layout (Party A/c name, Ledger account, Name of Item) | `EV008_cn_01` |
| 3 Receipt Details | Party Ganesh → Tracking list (New Number / Not Applicable) → Not Applicable; dispatch fields empty; **Original Invoice No. SI/26-27/0420, Date 2-12-26** | `EV008_cn_02a_tracking`, `EV008_cn_02` |
| 4 Party Details | Ganesh Engineering, address, Karnataka, India, Regular, 29AAPFG7315M1ZQ, Place of Supply Karnataka (State and Reg type open lists; kept) | `EV008_cn_03` |
| 5 Ledger account | List shows Sales Returns and Sales – Domestic → **Sales Returns** | `EV008_cn_04a_ledgers`, `EV008_cn_04` |
| 6 Item | Hydraulic Valve → Item Allocations: Tracking No. Not Applicable; **Order No. list offers sales order 1 (12-Dec-26, 40 NOS)** → Not Applicable; Quantity 5 → **Rate 5,000.00 filled**, 25,000.00. Warning **"Negative stock (-)360 NOS"** (stock after this line: (-)365 + 5) | `EV008_cn_04b_orders`, `EV008_cn_04c_negstock` |
| 7 Taxes | Output CGST **2,250.00** and Output SGST **2,250.00** filled by themselves after picking; total 29,500.00 | `EV008_cn_05` |
| 8 GST | Provide GST details **Yes** → "Additional Details : Local Sales - Taxable": Reason list (Not Applicable, 01-Sales Return … 07-Others) → **01-Sales Return**; Buyer's Debit Note No. and Date empty | `EV008_cn_06a_reasons`, `EV008_cn_06` |
| 9 Bill-wise | "Up to ₹ 29,500.00 Cr"; Method list offers **Agst Ref first** (Advance, Agst Ref, New Ref, On Account) → Pending Bills: **0420 5,60,500.00 Dr** (0421 6,13,600 · 0422 5,90,000 · 0423 3,54,000 · 0424 59,000) → 0420, 30 Days (1-Jan-27), 29,500.00 Cr | `EV008_cn_07a_method`, `EV008_cn_07`, `EV008_cn_07b` |
| 10–11 Check | Narration empty. UAT Valves · Credit Note 2 · 2-Dec-26 · Ganesh · Sales Returns · 5 NOS @ 5,000 = 25,000 · CGST 2,250 · SGST 2,250 · 29,500: **all as expected** | `EV008_cn_08_before_save` |
| 12 Save | **Ctrl+A saved at once: no Accept? box, no e-Way box**; next blank Credit Note **No. 3** → Ctrl+Q | `EV008_cn_09_saved` |
| 13 Day Book | 9 lines. Detailed (Alt+F5): CN 2 = **Dr Sales Returns 25,000 · Dr Output CGST 2,250 · Dr Output SGST 2,250 · Cr Ganesh 29,500**; CN 1 unchanged (Dr Sales – Domestic) | `EV008_after_01_daybook`, `EV008_after_01b_daybook_detailed` |
| 13 Bills Receivable | **0420 = 5,31,000.00** (was 5,60,500); others unchanged; total **21,47,600.00** | `EV008_after_02_bills` |
| 13 Trial Balance | Current Liabilities **3,27,600 Cr** (3,32,100 − 4,500) · Current Assets **21,47,600 Dr** (21,77,100 − 29,500) · Sales Accounts **25,000 Dr / 18,45,000 Cr** · **21,72,600 = 21,72,600** | `EV008_after_03_tb` |
| 13 Stock Summary | Hydraulic Valve **(-)360 NOS** (was (-)365) | `EV008_after_04_stock` |

UAT Valves new state (the new reference): Sales Returns ledger; Credit Note 2. Next F8 no. still SI/26-27/0425; next
Credit Note no. 3. The P0 backup `C:\TallyBackup\2026-12-11\TDBK1800_100002.001` holds the state before EV-008.
Certification of EV-008 against our app (video + `_run.md`, both balance sets) is its own step, not done here.

Extra V-29 images: `V-29_after_error_1c` (after the error the voucher stays open, cursor on Party), `V-29_daybook_not_saved_1d`
(Day Book: only 1 and 2 (cancelled)), `V-29_credit_days_2a_negstock` ((-)101 warning).

## Not run yet

Nothing from the 11-Dec scripts. Open: V-25 threshold, V-30 numbering methods (need Bijay's yes for the ways to test).
