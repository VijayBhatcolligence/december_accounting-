# Screen audit: Tally video vs our app, screen by screen

**What this is:** each screen of the S2 scenario (Ganesh Engineering) is checked against the frames of the Tally video (`03_tally/fields/frames/all/t_NNNN.jpg`, NNNN = second of `05_verification/runs/2026-12-01_S2_tally.mp4`). We check every field, the default values, the lists Tally offers, the prompts, and what our backend keeps. Anything Tally shows that we lack is fixed in both the screen and the backend, or written down here with a reason.

**Video notes:** [02_voucher_fields_from_video.md](02_voucher_fields_from_video.md) (frame numbers per field). **Kept up to date:** one section per screen. The audit status of each screen is in the table below. Newest changes are at the top of the change log.

| Verdict | Meaning |
|---|---|
| **Same** | Field, value and behaviour match the video |
| **Fixed** | Was different; fixed in screen + backend, with the date and a test |
| **Open** | Different and not fixed yet; reason given |
| **Not in video** | Tally has it, but the video never used it; recorded, not built |
| **Tally only** | Tally's own machinery (file path, company number); nothing to build |

## Status by screen

| # | Step / screen | Tally frames | Audited | Result |
|---|---|---|---|---|
| 0 | Company Creation | 0057 | 03-Dec-2026 | Same, except the date display (A-01) |
| 1 | Company Features (F11) | 0068, 0083 | 03-Dec-2026 | Same values; 2 small screen differences (A-02, A-03) |
| 2 | GST Details | 0110, 0124 | 03-Dec-2026 | 2 fixed (A-04, A-05); 1 to verify (A-06) |
| 3 | Ledgers (8) | 0205, 0223, 0247, 0265, 0301, 0336 | 03-Dec-2026 | Same fields and defaults for every group; 3 small screen differences (A-16 to A-18) |
| 4 | Customer Ganesh Engineering | 0376 | 03-Dec-2026 | Same (A-19) |
| 5 | Unit, Stock Item | 0400, 0438 | 03-Dec-2026 | 2 fixed (A-22, A-23); rest same |
| 6 | Sales Order SO 0391 | 472–551 | 03-Dec-2026 | 1 real gap fixed (A-07); 1 bug fixed (A-08); 4 small differences |
| 7 | Receipt 1 (advance) | 567–580 | to do | |
| 8 | Delivery Note 1 | 593–648 | partly (Sales ledger, A-07) | |
| 9 | Sales SI/26-27/0420 | 657–745 | to do | |
| 10 | Journal 1 | 759–795 | to do | |
| 11 | Credit Note 1 | 803–995 | to do | |
| 12 | Debit Note 1 | 1003–1124 | to do | |
| 13 | Journal 2 | 1130–1177 | to do | |
| 14 | Receipt 2 | see video notes §9 | to do | |
| 15 | Reports: Ledger Vouchers, Trial Balance | see video notes §10–11 | to do | |

## Findings

| ID | Screen | Tally (frame) | Ours before | Verdict | What was done / why not |
|---|---|---|---|---|---|
| A-01 | Company, all dates | Dates show as `1-Apr-26` (0057) | The browser's date box shows `04/01/2026`, which reads as 4 January | **Open** | Display only; the stored date is right. Fix once, app-wide: show `1-Apr-26` like Tally. Decide with Bijay |
| A-02 | F11 | Opens with "Show more features: No" and only 6 rows; "Show all features: Yes" opens all (0068 → 0083) | All 28 rows always shown | **Open** (screen only) | Nothing stored differs. Low priority |
| A-03 | F11 | "Maintain Expiry Date for Batches" and "Enable Payroll Statutory" are greyed while their parent is No (0083) | Editable | **Open** (screen only) | Both are "not built yet" anyway; low priority |
| A-04 | GST Details | State shows **Karnataka** (0124) | Showed "(from the company)" | **Fixed** 03-Dec | Now reads the company's state name |
| A-05 | GST Details | Registration type list: Regular, Composition, **Regular - SEZ** (0110) | Regular, Composition | **Fixed** 03-Dec | Added. The backend already accepted it; only Regular is built, so choosing the others is refused with a clear message, the same as Composition |
| A-06 | GST Details | Mode of Filing shows "♦ Not Applicable" (0124); the other options never appeared | Only "Not Applicable" | **Not in video** | To verify in TallyPrime which options exist |
| A-07 | **Sales Order**, Delivery Note | Header has **Sales ledger: Sales – Domestic** (SO 516, 542; DN 631, 638) | No Sales ledger on either screen; not kept in the backend | **Fixed** 03-Dec | Field added on both screens (default Sales – Domestic, only Sales Accounts ledgers allowed). Kept on each item line, as Tally keeps it in the item line's accounting allocation. A delivery note that names none takes the order's. Tests assert it |
| A-08 | Debit Note (found while auditing the SO code) | Tally asks to activate an inactive voucher type before entry (472, 596) | Since 2-Dec, the Debit Note's activation check had gone into the Credit Note path; the Debit Note had none | **Fixed** 03-Dec | Each now checks its own type. It never showed, because Debit Note ships active |
| A-09 | Sales Order | Dispatch Details has no "Dispatch Doc No." (493); the Delivery Note has it (620) | Shown on the SO too | **Fixed** 03-Dec | Hidden on the Sales Order only |
| A-10 | Sales Order | "Due on" sits per item, in Stock Item Allocations (533) | One "Due on" in the header, copied to every line | **Open** (screen only) | Stored per line already (`voucher_line.due_on`), as Tally does. With one item it is the same; per-line entry is needed when an order has two dates |
| A-11 | Sales Order | Item line shows "per NOS"; a total line "100 NOS 5,00,000.00" at the bottom (542) | No unit column; no total line | **Open** (screen only) | Display; low priority |
| A-12 | Sales Order | "Current balance" under the party and the sales ledger (blank) (542) | Not shown | **Open** (screen only) | Display only |
| A-13 | Sales Order | Side keys **L: Optional** (a quotation is an optional SO), T: Post-Dated, W: Pre-Close Order (542) | None | **Not in video** | The quotation (UAT step 1) was not done in Tally either. Built when a scenario uses it |
| A-14 | Company | Company Data Path, company number 100001 (0057, 0095) | – | **Tally only** | Tally's files; nothing to build |
| A-16 | Ledgers under Sales Accounts | With "As per Company/Group", Tally still shows the greyed rows Source of details: Not Available, HSN/SAC, Description, Taxability Type, GST Rate 0 % (0205, 0301) | Those rows are hidden | **Open** (screen only) | The stored values are the same (nothing set at the ledger) |
| A-17 | HDFC Bank (Bank Accounts) | Bank Name is a list showing "♦ Not Applicable"; "Set/Alter Bank configuration: No" (0247) | Bank Name is a text box; no Bank configuration row | **Open** (screen only) | No A/c No. was typed, so Tally and ours both store no bank details |
| A-18 | Every ledger | A "Total Opening Balance" panel at the top right; the parent group in brackets under the group, e.g. "Duties & Taxes (Current Liabilities)" (0223) | Not shown | **Open** (screen only) | Display only |
| A-19 | Customer Ganesh Engineering | 13 fields (0376) | Same fields, same defaults (bill-by-bill Yes, mailing name = ledger name, Karnataka, India, Regular, Set/Alter No) | **Same** | – |
| A-20 | Advance ledger (Current Liabilities), Discount Allowed (Indirect Expenses), Output CGST/SGST | 0265, 0336, 0223 | Same fields, same defaults; Discount Allowed's mailing State and Country stay empty, as in Tally | **Same** | – |
| A-21 | Ledger screen, group by group | Fields change with the group (bank → bank details; party → bill-by-bill; tax → duty type) | Same switching | **Same** | – |
| A-22 | Unit | Unit Quantity Code (UQC) starts as "♦ Not Applicable" (0400) | A 3-letter code was required | **Fixed** 03-Dec | UQC may be left empty = Not Applicable (migration `0009_unit_uqc_optional.sql`); a wrong code is still refused; test added. Tally offers UQC from a list; we type the code (the list itself to copy from Tally when a scenario needs another unit) |
| A-23 | Stock Item | Units is picked from the List of Units (0438) | Typed in a text box (the backend refused unknown units) | **Fixed** 03-Dec | Now a list of the units created; demo script updated |
| A-24 | Stock Item | Other fields and lists (0438): Under Primary, GST applicability, HSN/SAC Details, Taxability, Type of Supply = Capital Goods / Goods / Services, Rate of Duty, Opening Balance | Same | **Same** | – |
| A-15 | Gateway | Tally's Gateway also lists Alter, Banking, Balance Sheet, Stock Summary, Ratio Analysis, Dashboard, plus Current Period / Current Date (0095) | Not on ours | **Not in video** | The scenario never opened them. Balance Sheet is the likely next one to be asked for |
| A-25 | Voucher Type Alteration: Sales (Event 001 `setup_10a/10b`, live Tally 3-Dec) | Method of Voucher Numbering, Numbering behaviour, Show unused vch nos., Set/Alter additional numbering details: Starting Number, Width, Prefill with zero, dated Restart Numbering / Prefix / Suffix lists. Defaults Automatic · Retain Original · 1 · 0 · No · Yes | Only a prefix and a width (4) on `tally.voucher_type`; no screen | **Fixed** 03-Dec | Migration `0010_event001_tally_fields.sql` (numbering columns + `tally.voucher_numbering_row`); Create > Voucher Type: Sales screen; the Sales number now comes from it (SI/26-27/0420 from prefix + 420, width 4, prefill). Method stored but manual numbering not enforced yet |
| A-26 | Sales, Party Details (Event 001 `invoice_03`; XML) | Tally keeps the buyer's PIN code (`PARTYPINCODE`) and PAN (`BUYERPINNUMBER`) on the voucher | Not copied | **Fixed** 03-Dec | `tally.document_detail.buyer_pincode`, `buyer_pan`, copied from P&C at issue; shown on the Party Details sub-screen (now wrapping text, nothing cut off) |
| A-27 | Sales, consignee (XML `CONSIGNEE*`) | Ship-to block, filled with the buyer | Not kept | **Fixed** 03-Dec | `consignee_*` columns; "Consignee (Ship to): Same as Buyer" sub-screen; may be changed |
| A-28 | Sales, Statutory Details (Event 001 `invoice_04`) | "Additional Details : Local Sales - Taxable": e-Way Bill No., Date, Dispatch from, Ship to, Transporter Name/ID, Part B Mode, Doc No., Date, Vehicle No., Vehicle Type; XML document type Tax Invoice, sub type Supply | Only the Yes/No "Provide GST/e-Way Bill details" | **Fixed** 03-Dec | e-Way columns + `nature_of_transaction`; sub-screen on the Sales screen when the answer is Yes |
| A-29 | Sales, item line (XML `BATCHALLOCATIONS.LIST`) | Godown "Main Location", batch "Primary Batch" on every stock line, although godowns and batches are off | Not kept | **Fixed** 03-Dec | `fin.sales_invoice_line_detail.godown_name`, `batch_name` |
| A-30 | Sales voucher mode (Event 001 `invoice_00`) | F8 opens in Accounting Invoice mode on a new company; Ctrl+H lists Item Invoice / Accounting Invoice / As Voucher | Sales is always Item Invoice | **Open** (screen only) | Item Invoice is what the scenarios use; the Debit Note uses Accounting Invoice already |
| A-31 | After saving a Sales voucher (Event 001 `invoice_08`) | "Do you want to send voucher details for e-Way Bill generation?" Yes/No | No such question | **Not needed** | Sends to the government portal; out of scope |
| A-32 | Ledger defaults (live Tally 3-Dec) | Sales ledger "Type of Supply" defaults to **Services**; Duties & Taxes "Type of Duty/Tax" defaults to **Others** | Ours default to Goods and GST | **Open** | Values stored are the same once chosen; to match the defaults when the ledger screen is next touched |
| A-33 | Tally's XML export | Debits are negative amounts; due date kept as "30 Days" (credit period), not a date; files are UTF-16 | – | **Note** | Told to Aryan in the Event 001 README |

## Change log

| Date | Change | Proof |
|---|---|---|
| 03-Dec-2026 | Event 001 for Aryan: live TallyPrime run (UAT Valves, SI/26-27/0420) compared with our app. Fixed: A-25 to A-29 (migration 0010) | `event001.e2e.test.ts` 9/9; all tests 35/35; app screenshots `deliverables/aryan/event-001/screens/app_*` |
| 03-Dec-2026 | Ledgers (all 7 groups), customer, unit, stock item audited. Fixed: A-22 (UQC may be Not Applicable), A-23 (Units from a list) | tests 26/26; demo rehearsal 20/20 from an empty database |
| 03-Dec-2026 | Company, F11, GST Details, Sales Order audited (15 findings). Fixed: A-04, A-05, A-07, A-08, A-09 | `ganesh.e2e.test.ts` 25/25; demo rehearsal 20/20 from an empty database; screenshots in the audit run |
