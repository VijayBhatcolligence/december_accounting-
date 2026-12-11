# AE-EV-001 · Step 1 · the F8 Sales voucher as TallyPrime does it

Written by analyst, 11-Dec-2026 (plan Phase 0, row 0.8; task #4). Behaviour only: no field is added or dropped here
(fields belong to `team/contracts/`). Tally was **not** driven for this file; every line is from a screenshot, the S2
video, a run log or a help page, or it says **to verify** (rows V-xx in `team/parity/to_verify.md`).

## Sources

| Short | Path | What it is |
| --- | --- | --- |
| `e1/` | `deliverables/aryan/event-001/screens/tally/` | UAT Valves Private Limited, Sales SI/26-27/0420, 2-Dec-26, captured 3-Dec-2026 (plain invoice, no order, no note) |
| `e2/` | `deliverables/aryan/event-002/screens/tally/` | Same company, SI/26-27/0421, 4-Dec-2026 (goods + installation) |
| `1c/` | `deliverables/aryan/event-001/variants/001c_invoice_against_delivery_note/screens/tally/` | Invoice SI/26-27/0424 against Delivery Note 1, 9-Dec-2026 |
| `vid t_NNNN` | `03_tally/fields/frames/all/t_NNNN.jpg` (second NNNN of `05_verification/runs/2026-12-01_S2_tally.mp4`) | S2 run, Sahyadri Hydraulics, Sales No. 1 from Delivery Note 1, 2-Nov-26 |
| run log | `05_verification/runs/2026-12-01_S2_tally_run.md` | S2 reference run (periodic stock) |
| video notes | `03_tally/fields/02_voucher_fields_from_video.md` §4 | Frame-by-frame reading of the S2 invoice |
| fields | `deliverables/aryan/event-001/fields.md` | Every field of the UAT Valves invoice, with its XML tag |

The two Tally runs for Event 001 enter the invoice two ways. Both are listed: **A** = plain invoice (UAT Valves, the
event as the library writes it); **B** = invoice made from Delivery Note 1 (S2, the reference run our app must match).
Where B differs from A, the row says so.

## 0. Set-up that decides what the screen shows

| # | Setting | Value in the runs | Effect on the voucher | Source |
| --- | --- | --- | --- | --- |
| 0.1 | F11 Maintain Inventory; Integrate Accounts with Inventory | Yes; Yes (Tally's defaults, both runs) | Item Invoice mode is available; stock value comes from the stock records (no posting per voucher, see accounting file) | `deliverables/aryan/event-001/setup.md` row 2 (`e1/setup_02`); run log M2 |
| 0.2 | Sales voucher type, Method of Voucher Numbering | A: Automatic, prefix "SI/26-27/" from 1-Apr-26, start 420, width 4, prefill 0, restart yearly. B: Tally default (No. 1, 2 …) | A shows SI/26-27/0420 before anything is typed; B shows 1 | `e1/setup_10a`, `e1/setup_10b`; vid t_0700 |
| 0.3 | F12 Configure (Sales), as found, nothing changed | Provide Buyer details Yes · Provide Dispatch, Order, and Export details Yes · Provide Order details No · Provide Export details No · Select common Ledger Account for Item Allocation Yes · Use default Bill-wise details for Bill Allocation No · Show list of Bills for selection Yes · Show Final Balances for each Bill Yes · Warn on negative Stock Balance Yes · Use Voucher No. as Bill Reference for Bill Allocation Yes · Modify GST & HSN/SAC related details No · Send e-Way Bill details after saving Voucher Yes | Each Yes/No below is the reason a pop-up opens or not | `e1/invoice_06` |
| 0.4 | Party ledger Ganesh Engineering | Sundry Debtors, bill-by-bill Yes, Default credit period 30 Days, Regular, GSTIN 29AAPFG7315M1ZQ, Karnataka | Fills Party Details and the 30 Days in Bill-wise | `e1/setup_07`; run log M11 |
| 0.5 | Stock item Hydraulic Valve | NOS, HSN 8481, Taxable 18 %, Goods; no Standard Selling Price | Tax worked out from the item; rate 5,000.00 offered from earlier sales | `e1/setup_09`; `03_tally/reference/sales_rate_default.md` |

## 1. The voucher, step by step in Tally's order

Columns: **Opens / when** = the key or the moment the step appears; **Default** = what Tally shows before the user acts;
**Words** = Tally's exact text.

| # | Step | Opens / when | Default | Keys | Words on screen | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Open the Sales voucher | F8 (right bar "F8: Sales", greyed while on it) | Mode **Accounting Invoice** on a new company | F8 | Title bar "Accounting Voucher Creation"; voucher type tag "Sales"; company name centre | `e1/invoice_00`, `e1/invoice_01` | seen. Mode when F8 is pressed again after an Item Invoice: **to verify (V-01)** |
| 2 | Change the mode | "H: Change Mode" (right bar), any time on the voucher | Box "Change Voucher Mode", list "List of Modes/Usages": Item Invoice, Accounting Invoice, As Voucher | H button; Ctrl+H **to verify (V-18)** | "Change Voucher Mode", "List of Modes/Usages" | `e1/invoice_00` | seen; Event 001 uses **Item Invoice** |
| 3 | No. | Shown at once, top left beside "Sales" | A: SI/26-27/0420; B: 1 | none (Automatic: not typed) | "No." | `e1/invoice_01`; vid t_0700 | seen |
| 4 | Date | Top right, with the weekday below | 2-Dec-26 Wednesday (A); 2-Nov-26 Monday (B) | F2: Date | "F2: Date" | `e1/invoice_07`; vid t_0700 | seen. `e1/invoice_01` shows no date before the party is picked: **to verify (V-21)** |
| 5 | Party A/c name | Cursor starts here | Empty; list "List of Ledger Accounts" with "Create", **Cash** highlighted first, Ganesh Engineering | Enter picks; "Create" key **to verify (V-22)** | "Party A/c name", "Current balance" (blank before posting) | `e1/invoice_01` | seen |
| 6 | Dispatch Details pop-up | **Right after Party A/c name** (Enter). Because F12 "Provide Dispatch, Order, and Export details" = Yes | All blank; cursor in Delivery Note No(s) | Enter through; Ctrl+A accepts the box **to verify (L-06 says Ctrl+A accepts)** | Screen tag "Party Details" (top left), box "Dispatch Details": Delivery Note No(s) · Dispatch Doc No. · Dispatched through · Destination · Carrier Name/Agent · Bill of Lading/LR-RR No. · Date · Motor Vehicle No. | `e1/invoice_02`; vid t_0664–0671 | seen |
| 6B | (B) Delivery Note No(s) | In the same pop-up, first field | List "List of Tracking Numbers": New Number, ♦ Not Applicable (highlighted), then each open note ("1  2-Dec-26") | Enter picks; End of List closes | "List of Tracking Numbers", "New Number", "♦ Not Applicable" | `1c/inv_01`; vid t_0664–0671 | seen. Picking a note fills item, quantity, rate and sales ledger (`1c/inv_03`) |
| 7 | Party Details pop-up | **After Dispatch Details.** Because F12 "Provide Buyer details" = Yes | Filled from the party ledger, editable; cursor on Buyer (Bill to) with list "List of Ledger Accounts": Create, New Party, Ganesh Engineering | Enter through; "L: Fetch Details Using GSTIN/UIN" | Box "Party Details": Buyer (Bill to) · Mailing Name · Address · State · Country · GST Registration type · GSTIN/UIN · (line) · Place of Supply | `e1/invoice_03`; vid t_0673–0677 | seen |
| 8 | Sales ledger | Back on the voucher, after Party Details. In the header because F12 "Select common Ledger Account for Item Allocation" = Yes | **Empty: the user picks** (no default) | Enter picks | "Sales ledger", "Current balance" | `e1/invoice_01`, `e1/invoice_07` | seen. Which ledgers the list shows: **to verify (V-06)** |
| 9 | Name of Item | Item grid under the header | Empty | Enter picks | Columns "Name of Item · Quantity · Rate · per · Amount" | `e1/invoice_07` | seen. Item list title: to verify (V-23) |
| 9B | (B) Stock Item Allocations pop-up | After the item, when the invoice comes from a note | Tracking No. with "List of Tracking Numbers" (Name, Date, Balance, Rate): ♦ Not Applicable, "1  2-Nov-26  100 NOS  @ 5,000.00/NOS"; New Number | Enter picks | Screen "Stock Item Allocations", box "Item Allocations for : Hydraulic Valve", "Tracking No." | vid t_0691 | seen (B only). Whether any allocation pop-up opens in A (godowns off): **to verify (V-23)** |
| 10 | Quantity | After the item | Empty (A); 100 NOS from the note (B) | type, Enter | "100 NOS" | `e1/invoice_07`; vid t_0700 | seen |
| 10a | Negative stock warning | **On leaving Quantity**, when stock goes below zero. Because F12 "Warn on negative Stock Balance" = Yes | – | any key | Box "Warning": "Negative stock" · "(-)200 NOS" · "Press any key to continue" | `e2/invoice_01` (SI/26-27/0421); run log §4 "Tally warns but allows" | seen on the next invoice of the same company; not captured on SI/0420 itself |
| 11 | Rate | After Quantity | **5,000.00 offered** (from earlier sales; no price list, no standard price); editable | type, Enter | "Rate", "per" NOS | `03_tally/reference/sales_rate_default.md` (7-Dec) | seen |
| 12 | Amount | After Rate | Quantity × Rate = 5,00,000.00 | Enter | "Amount" | `e1/invoice_07` | seen |
| 13 | Ledger lines below the items | Enter on an empty item row moves to a ledger line (End of List) | Empty row; the user **picks Output CGST, then Output SGST**; Tally fills each amount on pick (45,000.00) | Enter picks | ledger name left, amount right | vid t_0700 (empty row under the item), `e1/invoice_07`; `e2/invoice_04` ("cgst worked out") | seen. Whether the user must pick them every time: **to verify (V-07)** |
| 14 | Provide GST/e-Way Bill details | After the last ledger line (End of List) | **Yes** shown | Y / N, Enter | "Provide GST/e-Way Bill details : Yes" (above Narration) | `e1/invoice_07`; vid t_0700 (Yes), t_0722 (changed to No) | seen. Default rule (always Yes, or last answer): **to verify (V-02)** |
| 15 | Additional Details pop-up (Statutory Details) | **Only when step 14 = Yes** | Transporter Name ♦ None; Mode ♦ Not Applicable; Vehicle Type ♦ Not Applicable; rest blank; cursor in Dispatch from | Enter through; "W: e-Way Bill History", "L: Calculate Distance on Portal" | Screen "Statutory Details", box "Additional Details : Local Sales - Taxable": e-Way Bill Details (e-Way Bill No., Date) · Place of Party (Dispatch from, Ship to) · Transport Details (Transporter Name, Transporter ID) · Part B Details (Mode, Doc/Lading/RR/AirWay No., Date, Vehicle Number, Vehicle Type) | `e1/invoice_04` | seen. "Local" = same state; "Taxable" = tax > 0 (`fields.md` §D) |
| 16 | Bill-wise Details pop-up | **After step 14/15, before Accept** (A: file order 04 → 05; B: GST No at t_0722, bill-wise t_0722–0730, Accept t_0734). Because the party is bill-by-bill and F12 "Use default Bill-wise details" = No | Type of Ref **New Ref** (list "Method of Adj.": Advance, Agst Ref, New Ref, On Account; New Ref highlighted) · Name = **voucher No.** (F12 "Use Voucher No. as Bill Reference" = Yes) · **30 Days** from the party, due date in brackets · Amount = the total, Dr | Enter through | "Bill-wise Details for : Ganesh Engineering", "Up to: ₹ 5,90,000.00 Dr", columns "Type of Ref · Name · Due Date, or Credit Days (wef: 2-Dec-26) · Amount · Dr/Cr" | `e1/invoice_05` (30 Days, 1-Jan-27); vid t_0722 (30 Days, 2-Dec-26) | seen. B: Name typed SI/26-27/0420 because the voucher No. was 1 (run log §4 "Voucher numbers") |
| 17 | Narration | Bottom left, always on the screen | Blank | type, Enter | "Narration:" | `e1/invoice_07` (cursor in Narration, Bill-wise already done by file order) | seen. Exact order Bill-wise vs Narration: **to verify (V-03)** |
| 18 | Accept | Ctrl+A, or Enter past Narration; button "A: Accept" | Box bottom right "Accept ?" with "Yes or No" | Y / Enter = Yes; N = back | "Accept ?", "Yes or No" | vid t_0734 | seen in S2. In UAT Valves: **to verify (V-04)** |
| 19 | e-Way Bill question | **After the voucher is saved.** Because F12 "Send e-Way Bill details after saving Voucher" = Yes | – | Yes / No | "Do you want to send voucher details for e-Way Bill generation?" · "Yes or No" | `e1/invoice_08`; vid t_0744 | seen. Runs answered No; no e-Way screen followed |
| 20 | Next voucher | After the question | Blank Sales voucher, next number | – | No. SI/26-27/0421 (A); 2 (B) | `e1/invoice_09`; vid t_0745 | seen |
| 21 | Quit without saving | Esc, or "Q: Quit" | Box "Quit ?" "Yes or No" | Y = leave, N = stay | "Quit ?", "Yes or No" | vid t_1236 (on a blank receipt) | seen once; on a filled Sales voucher: **to verify (V-05)** |

Other buttons on the Sales voucher (right bar / bottom bar), not used in Event 001: F: Autofill (greyed) · I: More Details ·
O: Related Reports · L: Optional · T: Post-Dated · D: Delete · X: Cancel Vch · F12: Configure · F2 Date · F3 Company ·
F4–F10 other vouchers (`e1/invoice_07`). Their Ctrl/Alt keys: **to verify (V-18)**.

## 2. What Tally shows after saving (the check our app must match)

| Report | Tally shows | Source |
| --- | --- | --- |
| Day Book, 2-Dec-26 (A) | Ganesh Engineering · Sales · SI/26-27/0420 · Debit 5,90,000.00; below: Sales – Domestic 5,00,000.00 Cr, Output CGST 45,000.00 Cr, Output SGST 45,000.00 Cr. **No stock or cost line.** | `e1/after_02` |
| Trial Balance, group-wise, for 2-Dec-26 (A) | Current Liabilities 90,000.00 Cr · Current Assets 5,90,000.00 Dr · Sales Accounts 5,00,000.00 Cr · Grand Total 5,90,000.00 = 5,90,000.00. No Stock-in-Hand / Closing Stock line | `e1/after_04` |
| Ledger Vouchers, Ganesh (B) | 2-Nov-26 Sales – Domestic · Sales · 1 · 5,90,000.00 Dr | run log §3 |
| Current balance on the next voucher | Party 5,90,000.00 Dr; Sales ledger 5,00,000.00 Cr | `e2/invoice_01` |

## 3. Behaviour that is easy to get wrong (for the UI task, L-03)

- Each of steps 6, 7, 9B, 15, 16 is a **pop-up over the voucher**, opened at the moment in its row; never drawn inline. (L-03)
- Step 6 comes **before** step 7: Dispatch, then Party Details. Both come before the Sales ledger.
- Step 15 opens only on Yes at step 14. Step 19 comes **after** the save, not before.
- The tax lines are ledger lines the user picks under the items; Tally fills the amount (step 13).
- The bill name follows the voucher No. (step 16); the 30 Days come from the party (step 16).
- Ctrl+A in Tally accepts; it is not select-all (L-06).

## 4. Counts

- 24 rows (steps 1–21 plus 6B, 9B, 10a). **All 24 have a screenshot or video frame** behind what they state; **13 rows also
  carry a "to verify" part**, through 11 checks: V-01 to V-07, V-18, V-21, V-22, V-23 (row 6's Ctrl+A rests on lesson L-06).
- 5 pop-ups (Dispatch Details, Party Details, Stock Item Allocations [B], Additional Details, Bill-wise Details) and 4 boxes (Change Voucher Mode, Warning, Accept ?, e-Way Bill question), plus Quit ?.
- New rows asked of Bijay: V-21, V-22, V-23, V-24 (`team/parity/to_verify.md`).
