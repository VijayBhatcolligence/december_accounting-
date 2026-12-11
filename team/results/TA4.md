# TA4 · [SCREEN:F8 Sales] Our screens vs Tally: EV-001…010 and A–D

Agent: analyst
Event: F8 Sales, Alt+F6 Credit Note, Alt+F5 Debit Note, F6 Receipt, F7 Journal, Ctrl+F8 Sales Order, Alt+F8 Delivery Note · EV-001 (001b, 001c) … EV-010 · scenarios A–D
Result: 49 differences found on 7 voucher screens (F8 Sales 24, notes 9, receipt/journal 10, order/delivery 6); 9 lines match Tally; 20 Tally behaviours with no screenshot listed in team/parity/to_verify.md; 10 findings touch an entry (For reviewer); L-01 and L-02 hold, L-03 still open on every voucher.

Method: our side read from the code as it is on 11-Dec-2026 (`app/web/src/App.tsx`, `screens/SalesVoucher.tsx`, `NoteVoucher.tsx`, `OtherVouchers.tsx`, `voucherParts.tsx`, `ui.tsx`, `scope.ts`: SCOPE = event-001, VARIANTS_001 on). Tally side: 40 of the 99 Tally screenshots opened (86 in `deliverables/aryan/event-*`, 13 in `03_tally/ui_check/2026-12-10/`; the 59 not opened are setup masters, after-save reports and steps already described in the video notes) and the S2 video notes (`03_tally/fields/02_voucher_fields_from_video.md`, frames `t_NNNN`). Tally was not driven; the XML port was not needed (no data question). Paths below are short: `e1/` = `deliverables/aryan/event-001/screens/tally/`, `e2/`, `e3/` likewise, `1b/` and `1c/` = `deliverables/aryan/event-001/variants/001b_…` and `001c_…/screens/tally/`, `uc/` = `03_tally/ui_check/2026-12-10/`, `vid` = S2 video frame.

Note on numbering: deliverables `event-002` is the goods + installation invoice (library EV-001 with a service line), deliverables `event-003` is the sales return (library EV-008). Library EV-003 (AMC) has no Tally screenshot.

## Done

### F8 Sales (EV-001, 001b, 001c, EV-002 / A, EV-003 / B, EV-006 / C, EV-007 / D)

| # | Event | Step | Tally | Ours | Proof |
| --- | --- | --- | --- | --- | --- |
| S-01 | EV-001 | F8 opens | Opened in **Accounting Invoice** on a new company; Ctrl+H list: Item Invoice / Accounting Invoice / As Voucher | Always opens Item Invoice; Ctrl+H toggles two modes, no list pop-up | `e1/invoice_00` |
| S-02 | EV-001 | After Party A/c name | **Dispatch Details pop-up** opens at once (Delivery Note No(s) first, then Dispatch Doc No. … Motor Vehicle No.); F12 "Provide Dispatch, Order, and Export details: Yes" | Dispatch Details drawn only when "Provide GST/e-Way Bill details" = Yes, inline, below Narration (L-03) | `e1/invoice_02`, `e1/invoice_06`, `uc/sales_05`, vid 664–671 |
| S-03 | 001c | Delivery Note No(s) | List of Tracking Numbers (♦ Not Applicable, New Number, "1 2-Dec-26") in that Dispatch pop-up, right after the party; picking it fills the item, qty, rate and sales ledger | The list sits inside the hidden Dispatch block (only when GST = Yes); a second, typed "Delivery Note No(s)" field is always shown below Narration. Two places for one field | `1c/inv_01`, `1c/inv_03`; `SalesVoucher.tsx` lines 356, 366 |
| S-04 | EV-001 | After Dispatch | **Party Details pop-up**, editable (Buyer focused; List of Ledger Accounts with New Party; button L: Fetch Details Using GSTIN/UIN): Buyer, Mailing Name, Address, State, Country, GST Registration type, GSTIN/UIN, Place of Supply | A one-line read-only "Party Details (P&C)" strip, always visible: GSTIN, State, Place of Supply, address. No pop-up (L-03). Field set per contract (A3), not judged here | `e1/invoice_03`, `uc/sales_06`; `PartyLine` in `SalesVoucher.tsx` |
| S-05 | EV-001 | Sales ledger | Empty, user picks (no default) | Auto-picked when only one goods ledger exists | `e1/invoice_01` |
| S-06 | EV-001 | Sales ledger list | Tally lists any Sales Accounts ledger (per L-01) | Goods ledgers only: **deliberate** (L-01), proof of Tally's list to verify (V-06) | L-01; `SalesVoucher.tsx` line 43 |
| S-07 | EV-001 | Tax lines | User picks Output CGST, Output SGST below the items; Tally fills the amount on pick | Added by the server, read-only; the user never picks them | `e2/invoice_04`, vid 711; `03_tally/walkthroughs/S1_sales_invoice_A1.md` step 8 |
| S-08 | EV-001 (event-002) | Ledger below the items | Same column, straight after the items (End of List → ledger list), e.g. Service Income – Installation 20,000 | A separate table "Ledger below the items" with "+ Ledger line"; Enter on End of List jumps to Credit days and skips it | `e2/invoice_03`; `itemKey` in `SalesVoucher.tsx` |
| S-09 | 001b | Order No. | In the **Stock Item Allocations pop-up** after the item ("Item Allocations for: Hydraulic Valve"), List of Orders: Name, Due On, Balance; ♦ Not Applicable; New Number | An "Order No." column in the item grid | `1b/new_03`, `1b/new_04` |
| S-10 | 001b | Order Details, Reference | Reached from **I: More Details** (Order Details: Mode/Terms of Payment 30 Days, Other References, Terms of Delivery; Reference No. & Date: 1, 2-Dec-26) | An "Order Details No/Yes" question (not Tally) or a read-only block with an "Order No(s)" row; no Reference No. & Date; no More Details list | `1b/inv_02`, `1b/inv_03`, `1b/inv_04` |
| S-11 | EV-001 | Provide GST/e-Way Bill details | Above Narration, shows **Yes** before the user reaches it | Below Narration, default **No** | `e1/invoice_07`, `e2/invoice_03`, vid 700 |
| S-12 | EV-001 | Additional Details : Local Sales - Taxable | Pop-up on Yes | Inline block. Field words and lists the same (♦ None, ♦ Not Applicable) | `e1/invoice_04`; `EwayPart` |
| S-13 | EV-001 | Bill-wise Details | Pop-up near the end, editable: New Ref, name = voucher No., **30 Days filled from the party** (1-Jan-27) | Always-open read-only block above Narration; credit days typed, blank. The ledger list already carries `credit_days` (SO and DN prefill "30 Days" from it), the invoice does not use it | `e1/invoice_05`, vid 727–730; `SalesVoucher.tsx` line 346, `OtherVouchers.tsx` line 102 |
| S-14 | EV-001 | Ctrl+A | "Accept? Yes or No" box | Saves at once | vid 738 (V-04) |
| S-15 | EV-001 | After save | "Do you want to send voucher details for e-Way Bill generation? Yes or No" | None (A-31 "not needed": **deliberate**, keep listed) | `e1/invoice_08` |
| S-16 | EV-001 | Quantity typed beyond stock | Warning "Negative stock (-)200 NOS · Press any key to continue" | No warning | `e2/invoice_01`, vid 882 |
| S-17 | all | Esc | "Quit? Yes or No" | Esc leaves the screen at once; the typed voucher is lost | vid 1236, LEAD.md ("Q, then Yes") (V-05) |
| S-18 | EV-001 | Header | Voucher type tag + No. top left; date and weekday top right, changed by F2 | Date is the first input; F2 not bound | `e1/invoice_01`, vid 190 |
| S-19 | D, C | Party list | List of Ledger Accounts: Cash, Ganesh Engineering, Chennai Agencies, Create, New Party | P&C customers only: Cash cannot be picked, no Create (gap P1, E23) | `e1/invoice_01`, `uc/sales_06` |
| S-20 | C, 001b | I: More Details | List: Dispatch, Export, Voucher Narration, Order, Party, Consignee Details, Reference No. & Date, Voucher No. Details; GST Registration Details; e-Way Bill | No More Details | `uc/sales_01`, `1b/inv_02` |
| S-21 | C (EV-006) | Export Details | Place of Receipt by Shipper, Vessel/Flight No., Port of Loading, Port of Discharge, Country to, Shipping Bill No., Date, Port Code | Not built (gap E25, P1). Currency and LUT not seen in Tally (V-10) | `uc/sales_02` |
| S-22 | D (EV-007) | Cash sale | Party Cash → Dispatch pop-up → Party Details: Karnataka, India, **Unregistered/Consumer**, POS Karnataka; Accounting Invoice | Cannot be entered (no Cash party; no registration type, P3) | `uc/sales_05`, `uc/sales_06`, `uc/sales_04` |
| S-23 | B (EV-003) | Accounting Invoice lines | Particulars / Rate / per / Amount (rate and SAC come from the ledger) | Adds "GST rate (engine tax code)" and "SAC" columns on each line (gap E21 workaround) | `uc/sales_04`, vid 255 |
| S-24 | all | Non-Tally parts on the voucher | – | "The entry this voucher will post", "What this screen sends…" (folded), "Event for the Accounting Engine": labelled "not a Tally screen". **Deliberate** (CLAUDE.md two answers); listed so the UI task keeps them folded | `SalesVoucher.tsx` lines 382–424 |

### Alt+F6 Credit Note, Alt+F5 Debit Note (EV-008, EV-009, EV-010)

| # | Event | Step | Tally | Ours | Proof |
| --- | --- | --- | --- | --- | --- |
| N-01 | EV-008 | After Party | **Receipt Details pop-up**: Tracking No(s), dispatch fields, then "Original Invoice Details": Original Invoice No. (typed) and Date | "Original Invoice No." is a header list of approved invoices; no Receipt Details | `e3/cn_02`, `e3/cn_03`, vid 829–833 |
| N-02 | EV-008 | Then | Party Details pop-up | None on the note | `e3/cn_04` |
| N-03 | EV-008 | Ledger account | List of Sales Accounts ledgers, no default (UAT: Sales – Domestic; S2: Sales Returns) | Pre-picks Sales Returns (CN) or Domestic (DN); CN list also adds Discount ledgers | `e3/cn_05`, vid 849 |
| N-04 | EV-008 | Provide GST details → Reason | "Provide GST details: Yes" opens "Additional Details : Local Sales - Taxable": Reason for Issuing Note (default **♦ Not Applicable**), Buyer's Debit Note No. | No "Provide GST details"; Reason inline, defaults to 01-Sales Return on a CN. Reason words match (7 + Not Applicable) | `e3/cn_08`, `e3/cn_11`; `notesCD.ts` line 27 |
| N-05 | EV-008/009/010 | Questions Tally does not ask | – | "Why (our words)", "GST on this note", "Goods back to stock" on the note screen. Fields are the contracts' (A3); listed only as screen differences | `NoteVoucher.tsx` lines 136–149 |
| N-06 | EV-008 | Bill-wise | Pop-up, Agst Ref, Pending Bills (Name, Bill Date, Due Date, Balance, Final Balance) | None on the credit note (gap E22) | `e3/cn_10`, vid 983 |
| N-07 | EV-010 | Mode | Debit Note changed to **Accounting Invoice**: Particulars Sales – Domestic 9,500, Output CGST / SGST picked | Opens Item Invoice with an "Extra rate" per item (not a Tally column) | vid 1011–1090 (V-17) |
| N-08 | EV-010 | Bill-wise | Agst Ref SI/26-27/0420 | A "Credit days" field: the note opens its own bill (E22) | vid 1114; `NoteVoucher.tsx` line 141 |
| N-09 | EV-008 | Item typed | Negative stock warning | None | `e3/cn_06`, vid 882 |

### F6 Receipt, F7 Journal (EV-004, EV-005, B)

| # | Event | Step | Tally | Ours | Proof |
| --- | --- | --- | --- | --- | --- |
| R-01 | EV-004, B | Mode | Ctrl+H list Double Entry / Single Entry; S2 receipts in Single Entry (Account, then Particulars) | Dr/Cr grid only; no Ctrl+H | `uc/receipt_01`, vid 571–577 (V-13) |
| R-02 | EV-005, B | Line labels | **To** / **By** | Dr / Cr list | `uc/receipt_03`, `uc/journal_03` (V-15) |
| R-03 | EV-005, B | Under each ledger | Cur Bal | None | `uc/receipt_03`, `uc/journal_03` |
| R-04 | EV-005, B | Party line → Bill-wise | Pop-up after the amount; Method of Adj. list order **Advance, Agst Ref, New Ref, On Account** | Inline selects, order Agst Ref, New Ref, Advance, On Account | `uc/journal_01` |
| R-05 | EV-005 | Pending Bills | Name, Bill Date, Due Date, Balance, Final Balance; the row then shows 30 Days (1-Jan-27) | Name and pending amount only; no credit days on the row | `uc/journal_02`, `uc/journal_03` |
| R-06 | B | Bank line → Bank Allocations | Pop-up after the amount; Transaction Type Cheque/DD; **Inst Date = voucher date** | A "Provide bank allocations No/Yes" question (not Tally), inline; Inst Date blank; not saved (E26) | `uc/receipt_02`, vid 1206–1218 |
| R-07 | B | TDS line | TDS Receivable 1,200 filled (README) | Typed | `uc/receipt_03` (V-12) |
| R-08 | EV-004/005 | No. | "1" shown before saving | Empty box "Empty: the next number" (E26) | `uc/receipt_03`, `uc/journal_03` |
| R-09 | EV-004/005 | Title | Accounting Voucher Creation | "Voucher Creation" | `uc/receipt_03` |
| R-10 | EV-004 | Advance receipt | S2: Cr ledger "Advance From Customers – Ganesh", no bill-wise | Offers the party line with an "Advance" ref (engine refuses: E24) | vid 57–70 |

### Ctrl+F8 Sales Order, Alt+F8 Delivery Note (001b, 001c)

| # | Event | Step | Tally | Ours | Proof |
| --- | --- | --- | --- | --- | --- |
| O-01 | 001b | After Party | One pop-up: Order Details + Dispatch Details (no Dispatch Doc No.) | Inline blocks (L-03) | `1b/so_new_02`, vid 490–493 |
| O-02 | 001b | Due on | In Item Allocations pop-up after the item, default the order date | A "Due on" column | `1b/so_new_04` |
| O-03 | 001c | After Party | Order Details (Order No(s) list first) + Dispatch Details pop-up | Inline block with a select | `1c/dn_01`, vid 612–620 |
| O-04 | 001c | Tracking No. | In Item Allocations pop-up | A column showing the note's No. | `1c/dn_02` |
| O-05 | 001b/1c | Titles | "Order Voucher Creation" / "Inventory Voucher Creation" | "Voucher Creation" | vid 13, 73 |
| O-06 | 001c | After save | e-Way Bill question | None (as S-15, deliberate) | `1c/dn_06` |

### Same as Tally (9)
- Activation prompt "You need to activate the Delivery Note voucher type. Activate now?" Yes / No (`1c/dn_00`, vid 472, 596) = `OtherVouchers.tsx` line 50.
- Current balance under the party and the sales ledger (`e1/invoice_07`, `e2/invoice_03`).
- No. shown before saving on Sales (SI/26-27/0420, `e1/invoice_01`): peeked, not used up.
- Rate offered from the last sale (`03_tally/reference/sales_rate_default.md`; one case still to verify there).
- Ctrl+H changes mode on Sales and notes; Ctrl+A accepts (`e1/invoice_01` buttons H, A).
- e-Way Additional Details: same 11 fields and words (`e1/invoice_04`).
- GST reason list words (`e3/cn_08`).
- SO / DN Mode/Terms of Payment "30 Days" from the party (`1b/so_new_02`).
- Item total line "100 NOS … 5,90,000.00" under the items (`e1/invoice_07`).

### Lessons
- **L-01 holds:** Item Invoice lists goods ledgers only (`SalesVoucher.tsx` line 43).
- **L-02 holds:** in the Event 001 scope F6, F7, F8, Alt+F5, Alt+F6, Ctrl+F8, Alt+F8 all open their voucher (`App.tsx` lines 68–70) and show on the key bar.
- **L-03 open:** 17 of the 49 differences are a sub-screen drawn inline instead of a pop-up at Tally's moment (S-02, S-03, S-04, S-09, S-10, S-12, S-13, N-01, N-02, N-04, N-06, R-04, R-06, O-01, O-02, O-03, O-04). Plan tasks 10 and 11 own them.

## For reviewer (findings that touch an entry)
1. **EV-009:** Tally's S2 run recorded the prompt-payment discount as **Journal 2** (By Discount Allowed 10,000 / To Ganesh Engineering, Agst Ref SI/26-27/0420; vid 1130–1168). Ours makes it a **Credit Note** without GST on Discount Allowed. Same two ledgers expected; voucher type and bill link differ.
2. **EV-010:** Tally: Accounting Invoice, Sales – Domestic 9,500 + Output CGST 855 + Output SGST 855 = 11,210, **Agst Ref** SI/26-27/0420 (vid 1049–1114). Ours: Item Invoice "Extra rate" and a new bill with credit days (N-07, N-08; E22).
3. **EV-008:** Tally credits the party **Agst Ref SI/26-27/0420** (`e3/cn_10`); ours has no bill-wise on the note (E22). Debit ledger: Tally user's pick (UAT Sales – Domestic, S2 Sales Returns); ours pre-picks Sales Returns.
4. **EV-004:** Tally S2 credited the ledger "Advance From Customers – Ganesh" with no bill-wise (vid 57–70); ours lets the party line take an "Advance" ref (refused by the engine, E24). Which ledger is right is the reviewer's call.
5. **EV-005 / B:** Agst Ref against SI/26-27/0420 on Ganesh: Tally posts (`uc/journal_03`, `uc/receipt_03`); ours is refused on Trade Receivables (E24).
6. **Scenario B TDS:** Dr HDFC Bank 69,600 + Dr TDS Receivable 1,200 / Cr Ganesh 70,800 (`uc/receipt_03`); ours typed, blocked by E24.
7. **EV-001 tax lines:** the user does not pick Output CGST / SGST in ours (S-07). Amounts match Tally in the Event 001 run; the ledger is chosen by the server, not the user.
8. **EV-003 / B:** the GST rate and SAC are chosen on the line in ours (default GST18), not read from the ledger as Tally does (S-23, E21).
9. **Scenario D:** the Cash entry (Dr Cash / Cr Sales – Domestic + CGST + SGST) cannot be made on our F8 (S-19, S-22; E23, P1, P3).
10. **Scenario C:** no export voucher in ours; zero-rated LUT tax code missing (E25).

## Not done / missing (owner)
- No Tally screenshot for: inter-state invoice (A), AMC invoice (EV-003), debit note (EV-010, video only), discount as a credit note (EV-009), export currency / LUT (C), the cash lines (D): 20 checks in `team/parity/to_verify.md` (Bijay, or Claude in the desktop app).
- Two lines in `03_tally/ui_check/2026-12-10/README.md` do not match their image: `sales_03` is the Ledger Creation (Secondary) screen for ABC Inc., not the voucher's Party Details, and does not show Place of Supply; `sales_04` shows an empty Particulars area, not "Sales – Domestic 20,000, Output CGST line". README not changed (audit run); fix by whoever re-takes them (analyst, next run).
- Our own screenshots in `deliverables/aryan/event-001/screens/app/` are from 3-Dec (old layout: Dispatch, Party, Consignee always open; an "Invoice no." field). They no longer show the code. Fresh screenshots of every voucher in this list are needed (qa).
- Credit / debit note number format in ours (from the engine's series) not seen; Tally shows "1" (`e3/cn_01`). Check in a run of our app (qa).
- `team/parity/F8_sales.md` and the other per-screen checklists (plan tasks 4, 5) are not written in this task; the tables above are their raw input.

Lessons read: L-01, L-02, L-03, L-06

<!-- Reviews are added below by the reviewer, newest last. Do not edit someone else's line. -->
Review: fail by reviewer — For reviewer point 2 (EV-010; also the bill part of point 3, EV-008): expected the note's party line on the original invoice's bill, as Tally's Agst Ref. The real engine's recorded answers put it there: be_flow #72 debit_note_approved v3, bill SI/26-27/0001; #65 credit_note_approved v2, the same; #99 has one open item, the invoice net of both notes. Got "ours: a new bill with credit days (E22)" and "no bill-wise on the note". The 'own bill' is only what the stale test double does (fake_engine.ts:301-317, rules v1/v2). What remains true is the screen difference: no Bill-wise pop-up, and a Credit days field. Points 1, 4, 5, 6, 7, 8, 9 and 10 are correct. On point 4, library line 2 is a separate advance ledger (its assumption: advances are not netted with receivables), so the ledger is right, not the party line.
