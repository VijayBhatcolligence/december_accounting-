# AE-EV-001 · Tally screen scripts (Track A, plan step 1)

Written by analyst, 11-Dec-2026 (task #21). For the lead, who runs them from the Claude desktop app on Bijay's PC and
saves the screenshots. The analyst did **not** drive Tally and did not use the XML port to write this.

Inputs: plan `team/events/AE-EV-001/plan.md` (approved 11-Dec), checks `team/parity/to_verify.md` (V-01…V-31),
checklist `team/tally_research/AE-EV-001_checklist.md`, decisions Q-04, Q-19 (`team/decisions.md`), lesson L-06.

## 0. Run order

| Order | Block | Company | Saves anything? | Gate before it |
| ---: | --- | --- | --- | --- |
| 1 | **P0** Initial state and backup (Q-19 part 1, incl. V-26) | UAT Valves | A backup file only | none |
| 2 | V-01 F8 mode on opening (sets the control number N0) | UAT Valves | No | P0 done |
| 3 | V-05 Quit box | UAT Valves | No | |
| 4 | V-21 date before the party | UAT Valves | No | |
| 5 | V-18 right-hand buttons | UAT Valves | No | |
| 6 | V-22 Alt+C in the party list | UAT Valves | No | |
| 7 | V-27 Consignee Details | UAT Valves | No | |
| 8–13 | One voucher, six blocks in a row: V-06 → V-23 → V-07 → V-02 → V-03 → V-04 | UAT Valves | No (V-04 answers **N**) | |
| 14 | V-25 e-Way Bill threshold (GST registration, F11) | UAT Valves | No | |
| 15 | V-28 reports | UAT Valves | No | |
| 16 | V-24a Balance Sheet / P&L with Integrate = Yes (display only) | UAT Valves | No | |
| 17 | V-30 duplicate-number option (Voucher Type, changes discarded) | UAT Valves | No | |
| 18 | **INS-END** end-of-inspection control | UAT Valves | No | |
| 19 | **TC-0** Create the test company "UAT Test 11Dec" (Q-19 part 2) | test company | Yes: company + masters | INS-END clean |
| 20 | V-24b Integrate Accounts with Inventory = No | test company | Yes: 1 invoice | |
| 21 | V-31 alter, then cancel a saved invoice | test company | Yes: 1 invoice, altered, cancelled | |
| 22 | V-29 credit limit and credit days | test company | Ledger change; invoices quit | |
| 23 | **TC-END** leave the test company, prove UAT Valves untouched (Q-19 part 3) | both | No | |
| 24 | **EV-008** credit note re-entry with Sales Returns (Q-04) | UAT Valves | **Yes: a deliberate save** | **Only after Event 001 checks (1–23)**, and the two stop questions S-1, S-2 answered |

Inspect-only first, test company after, the deliberate save last. V-24 is split: V-24a is a display in UAT Valves
(the to_verify line asks for it); V-24b is the test-company part. If the lead prefers every V-24 step in the test
company, skip V-24a.

## 0b. UAT Valves reference state (use R1 from now on)

P0 was recorded before EV-008. EV-008 then saved on purpose (Bijay's go on S-1, S-2), so **every later control in UAT
Valves (INS-END, TC-END, any new script) compares with R1, not P0.** To return to P0, restore the backup (Bijay's call).

| Item | P0 (before EV-008, 11-Dec 18:12; backup `TDBK1800_100002.001`) | **R1: reference from 11-Dec, after EV-008** | Image (R1) |
| --- | --- | --- | --- |
| Masters | – | + ledger **Sales Returns** (Sales Accounts, GST Applicable, HSN/rate "As per Company/Group", Type of Supply Goods) | `uc11/EV008_ledger_0` |
| Day Book 2-Dec-26 | 8 lines: CN 1, Sales 0420…0424, DN 1, SO 1 | **9 lines**: + **Credit Note 2** (Dr Sales Returns 25,000 · Dr Output CGST 2,250 · Dr Output SGST 2,250 · Cr Ganesh 29,500); CN 1 unchanged (Dr Sales – Domestic) | `uc11/EV008_after_01_daybook`, `_01b_daybook_detailed` |
| Trial Balance (group-wise, 1-Apr-26 to 2-Dec-26) | Current Liabilities 3,32,100 Cr · Current Assets 21,77,100 Dr · Sales Accounts 18,45,000 Cr · **21,77,100 = 21,77,100** | Current Liabilities **3,27,600 Cr** · Current Assets **21,47,600 Dr** · Sales Accounts **25,000 Dr and 18,45,000 Cr on one row** · **21,72,600 = 21,72,600** | `uc11/EV008_after_03_tb` |
| Bills Receivable | 0420 5,60,500 · 0421 6,13,600 · 0422 5,90,000 · 0423 3,54,000 · 0424 59,000 = 21,77,100 | 0420 **5,31,000** (others unchanged) = **21,47,600** | `uc11/EV008_after_02_bills` |
| Stock Summary | Hydraulic Valve (-)365 NOS, no value | **(-)360 NOS**, no value | `uc11/EV008_after_04_stock` |
| Next numbers | F8 SI/26-27/0425 · Credit Note 2 | F8 **SI/26-27/0425** · Credit Note **3** | `uc11/EV008_cn_09_saved` |
| Pending order | SO 1, 40 NOS (offered again on CN 2's item allocation) | same | `uc11/EV008_cn_04b_orders` |

## 1. Rules for every block

| # | Rule | Source |
| --- | --- | --- |
| K1 | Wait **0.5 s** between keys; **1 s** after a key that opens a list, pop-up or screen. Screenshot only after the screen is still | L-06 |
| K2 | Type names **one letter at a time**. Send a space as the key `space`. Prefer a short prefix with no space (`Ganesh`, `Hydraulic`, `Output`), then read the highlighted line before Enter. Never type the dash in "Sales – Domestic": type `Sales`, then Down/Up to the line | L-06 |
| K3 | **Ctrl+A accepts** (saves the screen). It is not select-all. In UAT Valves, Ctrl+A is never pressed (except EV-008) | L-06; docs "accept or save a screen" |
| K4 | **Esc clears a field** that has typed text; on an empty field it goes back. To change a value: Esc, then type | L-06 |
| K5 | Never press Esc at **Gateway of Tally** (it may offer to close TallyPrime). If a box asks to quit TallyPrime: **N** | precaution (to verify the box) |
| K6 | Before every key that could save (Enter on the last field, Ctrl+A), read the **company name in the top bar** (centre, e.g. "UAT Valves Private Limited") | `e1/invoice_01` shows it there |
| K7 | Screenshot names: `03_tally/ui_check/2026-12-11/<check>_<short>_<n>.jpg` (use the day of the run). One line per image in that folder's `README.md`: check, what it shows. The image must show what the line says | to_verify R7 |
| K8 | Never type a credential; never open Sfdghsfhggs; change no F11/F12 value in UAT Valves | to_verify R2, R5; brief v3 §12 |

**EXIT-V: leave a voucher without saving** (used by every inspect block)
1. Press `Ctrl+Q` once (bottom bar "Q: Quit", seen on `e1/invoice_01`; docs: Ctrl+Q exits a screen). Wait 1 s.
2. If a box "Quit? Yes or No" shows: press `Y`.
3. If the voucher (or a pop-up of it) is still shown: press `Esc`, wait 1 s; repeat up to 5 times until the voucher screen
   is gone. At any "Quit?" box: `Y`. At any "Accept?" box: `N`.
4. Check: the screen is the voucher list / Gateway, **not** a new blank voucher with a higher number. A higher number, or
   the box "Do you want to send voucher details for e-Way Bill generation?" (`e1/invoice_08`), means a save: go to STOP-SAVED.

Which of these boxes appear is itself V-05: note what you saw the first time.

**Pop-up rule (UAT Valves).** In Dispatch Details, Party Details, Additional Details, Bill-wise Details: press `Enter`
field by field; do not press Ctrl+A. If an "Accept? Yes or No" box shows while the **top-left title is the pop-up's
name** (e.g. "Party Details", `cn_02`), press `Y` and check the main voucher is still open with the cursor on the next
field (to verify that this accepts the pop-up only; screenshot the first one: `GEN_popup_accept_1.jpg`). If the box
shows while the top-left title is "Accounting Voucher Creation", press `N`.

**Lists that UAT Valves now shows for Ganesh.** UAT Valves holds Sales Order 1 (40 NOS pending) and Delivery Note 1, so a
new Ganesh invoice may show "List of Tracking Numbers" in Dispatch Details (`1c/inv_01`) and "Item Allocations for:
Hydraulic Valve" with "List of Orders" after the item (`1b/new_03`). In every inspect block pick **Not Applicable**
(highlighted first, marked ♦) with `Enter`. Never pick an order or a note number.

**STOP-SAVED** (a voucher was saved by mistake in UAT Valves): at the e-Way Bill box press `N`. Do not delete or alter
anything. Screenshot the Day Book line (`STOP_saved_<n>.jpg`), write the voucher type and number in the run note, stop
all blocks, tell the lead (to_verify R4). Bijay decides.

**STOP-UNKNOWN**: any box or screen the block does not foresee: screenshot it (`<check>_unexpected_<n>.jpg`), press
nothing else, report. Resume only on the lead's word.

## 2. Q-19 procedure, part 1: P0 · initial state and backup (run first)

Starting screen: TallyPrime open, Gateway of Tally, company UAT Valves Private Limited loaded.

| Step | Keys | Look at | Screenshot |
| --- | --- | --- | --- |
| 1 | none | Top bar: company name; Gateway shows CURRENT PERIOD and CURRENT DATE (seen faded behind `setup_03`) | `P0_gateway_1.jpg` |
| 2 | `F3` (right bar "F3: Company", `e1/setup_01`) | The company list / company menu that opens. Record every company listed or loaded and its number if shown. If F3 opens a menu, pick the item that lists companies (its words: record them). `Esc` once to close | `P0_companies_2.jpg` |
| 3 | `F1` → pick **About** (docs: F1 Help → About, Product & Features; to verify the words) | **V-26:** product name, **release number**, edition (EDU), licence mode. `Esc` back | `V-26_release_1.jpg` (and `_2` if a second page) |
| 4 | `Alt+Y` (top bar "Y: Data", `e1/setup_01`) → pick **Data Path Configuration** if listed (docs, Rel 6.2 and earlier) | Company Data Path and Company Backup Path. **Look only**, then `Esc` (if "Quit?" → `Y`). The path is private to this PC: blank it before any copy leaves `03_tally/` (as `setup_01` did) | `P0_data_path_3.jpg` |
| 5 | `Alt+G` → type `Trial` → Enter on "Trial Balance" | Totals of both columns and the period shown. Do not change the period | `P0_trial_balance_4.jpg` |
| 6 | `Esc` → `Alt+G` → type `Day` → Enter on "Day Book" | The vouchers shown for the current date (2-Dec-26 expected) with numbers. `F2` only if the lead wants the whole year: record the period typed. Then `Esc` | `P0_daybook_5.jpg` |
| 7 | Backup, by release (from step 3). **Release 7.0 or later:** `Alt+Y` → **Backup & Restore** → **Backup**. "Backup Data Path" defaults to **TallyDrive** (cloud): press `Backspace` and type a local folder (e.g. `C:\TallyBackup\2026-12-11`; the folder may have to exist first: to verify). "Company Name": pick **UAT Valves Private Limited** only. Select **End of List**, `Enter` to save. **Release 6.2 or earlier:** `Alt+Y` → **Backup** → "Backup Companies" screen; check "Backup Destination Path" (set a local folder as above); pick UAT Valves; `Enter`; Ctrl+A to save is allowed **on this backup screen only** | The path, the company picked, the message after saving. File name per docs: `TDBK1800_<company number>` (7.0+) or `TBK1800…` (6.2-). If asked to overwrite an existing file: answer so the old file is kept (pick another name or folder) | `P0_backup_6.jpg`, `P0_backup_done_7.jpg` |
| 8 | (outside Tally) the lead lists the backup folder | The backup file exists, with today's date and a size > 0 | `P0_backup_file_8.jpg` or the `ls` output pasted in the run note |
| 9 | (optional, outside Tally) the lead may run the read-only XML capture `node app/tools/tally_capture.mjs "UAT Valves Private Limited"` | It writes to `05_verification/runs/tally_xml/<date>/` and a compare file (lead's folder, not ours). A second run the same day overwrites the folder: rename the first one before INS-END or TC-END | – |

Not used: **copying the company data folder by hand.** The two help pages read (Rel 6.2 and 7.0) describe only Tally's
own Backup; neither mentions copying the folder. Unverified, so it is not part of this procedure. If Bijay wants it as a
second copy: only with TallyPrime closed, and only on his yes.

Stop early if: the loaded company is not UAT Valves; Tally asks for a TallyVault password (we never type one); the backup
fails or no file appears; the Backup screen offers only TallyDrive and no local path. Then stop the **test-company**
blocks (19–23) and EV-008; the inspect-only blocks may still run on the lead's word (they save nothing).

## 3. Inspect-only blocks · UAT Valves Private Limited

Every block starts at **Gateway of Tally** with UAT Valves loaded and ends with EXIT-V (or Esc out of a report).
"Open F8" = at Gateway pick **Vouchers** (arrow to it and `Enter`; the hot letter is to verify), then `F8`. Docs: "Alt+G (Go
To) > Create Voucher > F8 (Sales)" also works.

### V-01 · Mode F8 opens in (and the control number N0)

1. Open F8. Wait 1 s. Screenshot `V-01_f8_mode_1.jpg`.
2. Look: Item Invoice shows "Sales ledger" and "Name of Item" (`e1/invoice_01`); Accounting Invoice shows "Particulars"
   (faded behind `e1/invoice_00`). Write the mode and the voucher **No.** (e.g. SI/26-27/04nn) = **N0**.
3. EXIT-V. Open F8 again. Screenshot `V-01_f8_mode_2.jpg`. Same mode? Same No.?
4. `Ctrl+H` → list "Change Voucher Mode" (`e1/invoice_00`) → pick the **other** mode (Down/Up, read, `Enter`). Screenshot
   `V-01_f8_mode_3.jpg`.
5. EXIT-V. Open F8 again. Screenshot `V-01_f8_mode_4.jpg`: which mode now (kept the switched mode, or back)?
6. If the mode in step 5 is not Item Invoice: `Ctrl+H` → **Item Invoice**, then EXIT-V, so later blocks start in Item Invoice.

Answer: mode at steps 1, 3, 5. Stop early if: No. differs from N0 at any opening (STOP-SAVED).

### V-05 · "Quit?" box on a filled voucher

1. Open F8 (Item Invoice). Party A/c name: type `Ganesh` → read "Ganesh Engineering" highlighted → `Enter`.
2. Dispatch Details opens (`e1/invoice_02`): list → **Not Applicable** → `Enter` through every field to its end. Party
   Details opens (`e1/invoice_03`): `Enter` through to its end (pop-up rule).
3. Sales ledger: type `Sales` → read "Sales – Domestic" → `Enter`. Name of Item: type `Hydraulic` → `Enter`. If a pop-up
   opens, pick Not Applicable (order) and screenshot it as `V-05_alloc_0.jpg`. Quantity `1` `0` → `Enter`.
4. Press `Esc` once. Wait 1 s. Screenshot `V-05_quit_box_1.jpg`. Repeat `Esc` one at a time, a screenshot after each
   (`_2`, `_3` …), until a box shows or the voucher closes.
5. At "Quit? Yes or No": `Y`. Screenshot what follows `V-05_after_quit_n.jpg`.

Look at: how many Esc presses, which box (exact words), whether the typed data was dropped silently. Stop early if: an
"Accept?" box shows (press `N`, note it) or the e-Way box shows (STOP-SAVED).

### V-21 · Date shown before the party?

1. Open F8. Before typing: screenshot `V-21_date_1.jpg`. Look at the top right: date and weekday shown or blank
   (`e1/invoice_01` blank while the party list is open; `e1/invoice_02` shows 2-Dec-26 Wednesday).
2. `Esc` once only if the party list must close to see the top right; do not leave the voucher. Screenshot `_1b`.
3. Pick Ganesh (type `Ganesh`, `Enter`). Screenshot `V-21_date_2.jpg` with Dispatch Details open.
4. EXIT-V.

Do not press F2 (it would change the date). Stop early if: none.

### V-18 · Right-hand buttons H, I, L, T

1. Open F8. Pick Ganesh, Not Applicable, `Enter` through Dispatch and Party Details. Cursor on Sales ledger.
2. `Ctrl+H` → screenshot `V-18_buttons_1.jpg` (Change Voucher Mode list) → `Esc`.
3. `Ctrl+I` → screenshot `V-18_buttons_2.jpg` (expect "List of More Details", as `uc10/sales_01`) → `Esc`.
4. `Ctrl+L` → screenshot `V-18_buttons_3.jpg`: what marks the voucher as Optional (title, tag, message). Press `Ctrl+L`
   again and screenshot `_3b`: does it toggle back? (to verify)
5. `Ctrl+T` → screenshot `V-18_buttons_4.jpg`: what marks Post-Dated; `Ctrl+T` again, `_4b`.
6. EXIT-V.

Look at: the key that worked for each (docs: Ctrl+H, Ctrl+I, Ctrl+L, Ctrl+T). If a Ctrl key does nothing, try the Alt
key once and note it. Stop early if: Ctrl+L or Ctrl+T asks for a date or a confirmation: screenshot, `Esc`, note, go on.

### V-22 · "Create" in the party list answers Alt+C?

1. Open F8. Party list open ("List of Ledger Accounts", "Create" top right, `e1/invoice_01`).
2. `Alt+C`. Wait 1 s. Screenshot `V-22_create_key_1.jpg` (title of the screen that opens, e.g. a Ledger Creation screen).
3. Type nothing. `Esc` (if "Quit?" → `Y`) until back on the voucher's party field. Screenshot `V-22_create_key_2.jpg`.
4. EXIT-V.

Stop early if: any "Accept?" box (press `N`); a ledger name already filled (Esc to clear, then leave).

### V-27 · Consignee Details screen

1. Open F8. Pick Ganesh; Dispatch Details: Not Applicable, `Enter` through; Party Details: `Enter` through.
2. `Ctrl+I` → "List of More Details" → type `Consignee` → `Enter`. Screenshot `V-27_consignee_1.jpg`.
3. Read every field name and pre-filled value (expect Ganesh as buyer = consignee, per the XML). Do not type. If the
   screen scrolls, `Down` and screenshot `_2`.
4. `Esc` (if "Quit?" → `Y`) back to the voucher. EXIT-V.

Stop early if: "Consignee Details" is not in the list: screenshot the list, note, EXIT-V.

### Voucher V-06 → V-04 (one voucher, six blocks in a row)

Start: Gateway. Open F8 in Item Invoice. Do the blocks in this order without leaving the voucher. If any block stops, do
EXIT-V and mark the remaining blocks "not reached".

**V-06 · Sales ledger list**
1. Pick Ganesh; Dispatch Details: Not Applicable, `Enter` through; Party Details: `Enter` through.
2. Cursor on "Sales ledger": the list opens. Screenshot `V-06_sales_ledger_list_1.jpg`.
3. Look: which ledgers are listed (Sales – Domestic, Service Income – Installation, Service Income – AMC?), and whether
   "Show More" is shown (`cn_05` shows it on the credit note). If "Show More" is shown, click it once (display only),
   screenshot `_2`, `Esc` back to the list.
4. Type `Sales` → read "Sales – Domestic" → `Enter`.

**V-23 · Item list and pop-ups around Quantity**
1. Cursor on "Name of Item": the list opens. Screenshot `V-23_item_list_1.jpg` (title, entries, "End of List").
2. Type `Hydraulic` → `Enter`. Wait 1 s. Screenshot `V-23_after_item_2.jpg`: any pop-up before Quantity ("Item
   Allocations for: Hydraulic Valve", "List of Orders", godown, batch)?
3. If "List of Orders": pick **Not Applicable**, `Enter`; screenshot `_3` (what the pop-up asks next: Quantity, Rate?
   to verify); type `1` `0` `0` `Enter`; rate: if 5,000.00 is offered, `Enter`; else type `5` `0` `0` `0` `Enter`. Enter
   through to the pop-up's end.
   If no pop-up: Quantity `1` `0` `0` `Enter`.
4. A "Warning: Negative stock …" box may show (`e2/invoice_01`): screenshot `V-23_neg_stock_4.jpg`, press `Enter` once.
5. Rate: offered 5,000.00 → `Enter` (if not offered, type `5000`, `Enter`). Screenshot `V-23_line_5.jpg`.

**V-07 · Tax lines: picked by the user, amount filled on pick?**
1. Back on the next "Name of Item" line: the list shows "End of List". Read it highlighted (Up if needed), `Enter`.
2. Wait 1 s. Screenshot `V-07_tax_line_pick_1.jpg`: what the cursor is on now (a ledger line with a list? which
   ledgers?). Write whether any tax line was added by itself.
3. Type `Output` → read "Output CGST" → `Enter`. Screenshot `V-07_tax_line_pick_2.jpg`: amount filled (45,000.00
   expected, `e2/invoice_04`) or blank?
4. `Enter` on the amount (do not type). Next line: type `Output` → Down to "Output SGST" → `Enter`, `Enter`.
5. Next line: "End of List" → `Enter`.

**V-02 · "Provide GST/e-Way Bill details": default, and its F12 line**
1. The cursor reaches "Provide GST/e-Way Bill details" (`e1/invoice_07`). Before any key: screenshot
   `V-02_gst_ewb_default_1.jpg`. Value shown: Yes or No?
2. `F12` (look only). Screenshot `V-02_f12_2.jpg`; `Down`/`Page Down` and screenshot `_3` if the list is longer. Find a
   line about GST/e-Way Bill details. Change nothing. `Esc` (if "Quit?" → `Y`).
3. Back on the question, value unchanged (screenshot `_4` if the screen was redrawn).

**V-03 · Order of the questions after the last ledger line**
1. On the question, press `Enter` (keeps the shown value). Screenshot each screen that follows, in order:
   `V-03_order_1.jpg`, `_2`, `_3` … Expected from 3-Dec (setup.md): "Additional Details : Local Sales - Taxable"
   (`e1/invoice_04`), then Bill-wise Details (New Ref, name = No., 30 Days, `e1/invoice_05`), then Narration. Confirm or
   correct this order.
2. In each pop-up: `Enter` through every field without typing (pop-up rule). In Bill-wise: keep New Ref, name, 30 Days.
3. Stop when the cursor is in **Narration** (empty). Screenshot `V-03_order_last.jpg`.

**V-04 · "Accept?" box at the end (answer N)**
1. Read the top bar: UAT Valves Private Limited (K6). In Narration, empty, press `Enter` once.
2. Wait 1 s. Screenshot `V-04_accept_box_1.jpg`. Expected: "Accept ? Yes or No" (S2 video t_0734).
3. Press **`N`**. Screenshot `V-04_after_no_2.jpg` (cursor back on the voucher?).
4. EXIT-V.

Whether **Ctrl+A** skips the box is **not** tested in UAT Valves (it may save). It is observed in the test company,
where V-24b and V-31 must save anyway. Stop early if: no box appears and the e-Way Bill question or a new blank voucher
shows: STOP-SAVED.

### V-25 · e-Way Bill threshold (look only)

1. Gateway → **Alter** → **GST Registration** → "Karnataka Registration" (`Enter`). (setup.md row 3 path: Gateway > Create >
   GST Registration opened as Alteration; the Alter menu words are to verify.) Screenshot `V-25_eway_threshold_1.jpg`
   (the "GST Details" box, as `e1/setup_03`).
2. Look for a threshold line under "e-Way Bill Details". Do not move through the fields with Enter.
3. `Ctrl+I` (right bar "I: More Details", `e1/setup_03`). Screenshot `V-25_more_2.jpg`. If a line names the e-Way Bill or a
   threshold, `Enter` on it, screenshot `_3`, `Esc`. Change nothing.
4. `F12` (look only), screenshot `_4`, `Esc`.
5. Leave: `Esc`; at "Quit?" → `Y`. Back at Gateway.
6. `F11` (look only). Screenshot `V-25_f11_5.jpg` (Company Features; "Show more features : No" on `e1/setup_02`). Look for
   an e-Way Bill override. Do **not** set "Show more features" or "Set/Alter Company GST Rate…" to Yes. `Esc`; "Quit?" → `Y`.

Answer: where the threshold is and its value, or "not visible without changing a value: to verify (needs Bijay's yes to
open the hidden lines)". Stop early if: any value changed by mistake (Esc to restore, then quit with `Y`, note it).

### V-28 · Reports (display only)

Each: `Alt+G` → type the first word → read the line → `Enter`. Do not press Enter on a line inside a report except where
said; never Ctrl+A, Alt+E (export), Alt+P (print), or any "Upload", "Resolve", "Accept as is", "Mark" action.

| # | Report | Keys | Look at | Screenshot |
| --- | --- | --- | --- | --- |
| a | Bills Receivable | `Alt+G`, type `Bills`, read "Bills Receivable", `Enter` | SI/26-27/0420: pending amount, due date 1-Jan-27, overdue days. Last known: 5,60,500 after Credit Note 1 (`event-003/after_03`); do not assume, record | `V-28_bills_rec_1.jpg` |
| b | Sales Register | `Esc`, `Alt+G`, type `Sales`, Down to "Sales Register", `Enter`; month list → Down to **December** → `Enter` | The invoice lines (0420 …), totals | `V-28_sales_reg_2.jpg` |
| c | GSTR-1 | `Esc`, `Alt+G`, type `GSTR`, read "GSTR-1", `Enter`. If the period is not December: `F2`, From `1-12-26`, To `31-12-26` (EDU dates), `Enter` | Summary; then `Down` to the B2B line, `Enter` (display), screenshot `_3b`, `Esc` | `V-28_gstr1_3.jpg` |
| d | Stock Summary | `Esc`, `Alt+G`, type `Stock`, read "Stock Summary", `Enter` | Hydraulic Valve closing quantity and value | `V-28_stock_4.jpg` |

Then `Esc` to Gateway. Note any F2 period change (it may stay for the session: to verify). Stop early if: a report asks
to sign in (GST portal) → `Esc`, note, skip that report.

### V-24a · Balance Sheet and P&L with Integrate = Yes (UAT Valves, display only)

1. `Alt+G`, type `Balance`, read "Balance Sheet", `Enter`. Screenshot `V-24_bs_yes_3.jpg`. Look: the Closing Stock /
   Stock-in-hand line and its value with negative stock; the period shown.
2. `Esc`, `Alt+G`, type `Profit`, read "Profit & Loss A/c", `Enter`. Screenshot `V-24_pl_yes_4.jpg`: Opening / Closing
   Stock lines.
3. `Esc` to Gateway.

### V-30 · Which numbering methods offer "Prevent creating duplicate Voucher Nos" (changes discarded)

Riskier (a master screen): run last of the inspect blocks.

1. Gateway → **Alter** → **Voucher Type** → type `Sales` → read "Sales" (not "Sales Order") → `Enter`. Screenshot
   `V-30_prevent_dup_0.jpg` (expect `e1/setup_10a`: Method Automatic, no prevent line).
2. `Enter` field by field (values unchanged) until the cursor is on "Method of voucher numbering": its list opens.
   Screenshot `V-30_prevent_dup_1.jpg` (all methods).
3. For the **first method that is not Automatic**: Down to it, `Enter`. If a message refuses the change (vouchers exist):
   screenshot `V-30_refused.jpg`, `Esc`, go to step 5. Else screenshot `V-30_prevent_dup_2.jpg`: is a line "Prevent
   creating duplicate Voucher Nos" shown?
4. Discard: `Esc` (until "Quit? Yes or No") → `Y`. Never Ctrl+A; at an "Accept?" box press `N`. Reopen (step 1) and
   repeat step 3 for the next method (`_3`, `_4` …), one method per opening.
5. Final control: reopen Alter → Voucher Type → Sales. Screenshot `V-30_after_9.jpg`: Method still **Automatic**,
   numbering as `e1/setup_10b`. `Esc`; "Quit?" → `Y`.

Stop early if: the final control shows any change (stop all, tell the lead: it is a master change in UAT Valves).

### INS-END · End-of-inspection control

1. Open F8: the No. must equal **N0**. Screenshot `INS_END_number_1.jpg`. EXIT-V.
2. Trial Balance as P0 step 5: same totals. Screenshot `INS_END_tb_2.jpg`.
3. Day Book as P0 step 6: same lines. Screenshot `INS_END_daybook_3.jpg`.

If anything differs: STOP-SAVED; the test-company blocks wait. (11-Dec run: equal to P0. From now on compare with **R1**, section 0b.)

## 4. Q-19 procedure, part 2: the test company (V-24b, V-31, V-29 only)

Bijay's Q-19: V-24, V-29, V-31 only; a separate disposable company; UAT Valves untouched; findings are **test-company
observations**, never UAT outcomes; no other experiments. The company is left in place afterwards: deleting it needs
Bijay's yes.

### TC-0 · Create "UAT Test 11Dec"

Start: Gateway, UAT Valves loaded, P0 backup done, INS-END clean.

1. `Alt+K` (top bar "K: Company") → **Create** (docs: "Alt+K > Create"; also F3 > Create Company). Screenshot
   `TC0_create_1.jpg`.
2. Company Data Path: leave as shown (record it; private). Company Name: type `UAT` `space` `Test` `space` `11Dec`, read
   it. Then as `e1/setup_01`, except the name: Mailing Name as filled; Address `Plot 18, Peenya Industrial Area` /
   `Bengaluru`; State `Karnataka`; Country India; Pincode `560058`; Financial year beginning `1-4-26`; Books beginning
   `1-4-26`; currency ₹ INR as filled. Screenshot `TC0_create_2.jpg` before accepting.
3. Read the name on screen = "UAT Test 11Dec". `Ctrl+A`.
4. Company Features box "Company created successfully." (`e1/setup_02`): set **Integrate Accounts with Inventory = No**
   (Down to it, `N`); leave all else as Tally shows. Screenshot `TC0_f11_3.jpg`. `Ctrl+A`. Note any message.
5. Top bar now reads **UAT Test 11Dec** (K6). From here every save is checked against this name.
6. Masters, exactly as `deliverables/aryan/event-001/setup.md` rows 3–9, each by Gateway → Create → … , `Ctrl+A` per
   master, one screenshot each before accepting (`TC0_m3_gst.jpg` … `TC0_m9_item.jpg`):
   row 3 GST Registration (Regular, GSTIN `29AAECU0000U1Z1` as UAT; if Tally refuses a GSTIN used by another company,
   screenshot, stop TC-0 and ask the lead), GSTR-1 Monthly, e-Way Bill Yes from 1-Apr-26, intrastate Yes, e-Invoicing No;
   row 4 Sales – Domestic; rows 5–6 Output CGST, Output SGST; row 7 Ganesh Engineering (30 Days, Check for credit days
   **No**, no credit limit); row 8 Unit NOS; row 9 Hydraulic Valve (HSN 8481, 18 %, no opening stock).
   Row 10 (numbering 420) is **not** done: invoices number from Tally's default.
7. Type the dash in "Sales – Domestic" the way the 3-Dec run did (to verify; if the dash cannot be sent, use the name
   `Sales - Domestic` and note it: only the test company is affected).

Stop early if: the top bar shows UAT Valves at any Ctrl+A in TC-0 (press nothing, Esc, quit with `Y`, report); the
company cannot be created in EDU; any master would be created in UAT Valves.

### V-24b · Same invoice with Integrate Accounts with Inventory = No

Start: Gateway of **UAT Test 11Dec**.

1. Open F8. If the mode is Accounting Invoice: `Ctrl+H` → Item Invoice. `F2` → `2-12-26` → `Enter`.
2. Ganesh; Dispatch Details `Enter` through; Party Details `Enter` through; Sales ledger Sales – Domestic; Hydraulic Valve
   `100`, rate `5000`; End of List; Output CGST (`Enter`), Output SGST (`Enter`); End of List; GST/e-Way question: keep the
   shown value, `Enter`; Additional Details `Enter` through; Bill-wise: keep New Ref, 30 Days; Narration empty.
   Screenshot `V-24_tc_before_save_1.jpg` (expect 5,90,000.00, as `e1/invoice_07`).
3. K6: top bar = UAT Test 11Dec. Press **`Ctrl+A`**. Wait 1 s. Screenshot `V-24_tc_ctrl_a_2.jpg`: did an "Accept?" box
   show (V-04's Ctrl+A part, test-company observation)? If yes: `Y`.
4. e-Way Bill box (`e1/invoice_08`) → `N`.
5. `Alt+G` Day Book → screenshot `V-24_daybook_1.jpg`: lines of the voucher (4 lines as UAT? any stock line?).
6. `Alt+G` Balance Sheet → `V-24_bs_2.jpg`; `Alt+G` Profit & Loss A/c → `V-24_pl_2b.jpg`: Closing Stock shown or not,
   and how (docs, Tally.ERP 9 only: closing stock typed by hand when No).
7. `Alt+G` Stock Summary → `V-24_stock_2c.jpg` (the inventory still moves: −100 NOS?).

Stop early if: the voucher shows lines that differ from the 3-Dec run before saving (screenshot, quit with EXIT-V, ask
the lead before saving).

### V-31 · Alter a saved invoice, then cancel it

Start: Gateway of UAT Test 11Dec, after V-24b.

1. Open F8. Date 2-Dec-26 (F2 if needed). Ganesh; Sales – Domestic; Hydraulic Valve `10` @ `5000`; Output CGST, Output
   SGST; GST question `Enter`; pop-ups `Enter` through; Narration empty. Screenshot `V-31_new_0.jpg` (59,000.00 expected).
   K6, `Ctrl+A` (box → `Y`), e-Way box → `N`. Write its No. (= **N1**).
2. `Alt+G` Day Book → Down to No. N1 → `Enter` (opens the voucher for alteration, to verify the title). Screenshot
   `V-31_alter_1.jpg`.
3. `Enter` to the Quantity of the item line; `Esc` (clears, K4), type `2` `0`, `Enter`; `Enter` on the rate.
   Screenshot `V-31_alter_2.jpg`: did the Amount and the CGST / SGST lines change by themselves (to 1,00,000 and 9,000)?
   Pass through the tax lines with `Enter`; never type a tax amount. Screenshot `_3` before saving.
4. K6, `Ctrl+A` (box → `Y`; e-Way box → `N`). Day Book screenshot `V-31_alter_4.jpg`; `Alt+G` Bills Receivable
   screenshot `V-31_alter_bills_5.jpg` (the bill N1 amount).
5. Day Book → N1 → `Enter`. `Alt+X` (bottom bar "X: Cancel Vch", `e1/invoice_01`). Screenshot the box
   `V-31_cancel_6.jpg` (exact words). Answer `Y` only if it asks to confirm the cancellation; anything else: STOP-UNKNOWN.
6. Day Book screenshot `V-31_cancel_7.jpg`: N1 still listed? "(Cancelled)"? amounts nil? Bills Receivable
   `V-31_cancel_bills_8.jpg`; Trial Balance `V-31_cancel_tb_9.jpg` (should equal V-24b's 5,90,000 = 5,90,000 if the
   cancel removes the amounts: record, do not assume). Then F8: next No. after N1? (`V-31_next_no_10.jpg`, EXIT-V).

Do not try Alt+D (delete): not in V-31. Stop early if: K6 shows UAT Valves.

### V-29 · Credit limit exceeded; credit-days warning

Start: Gateway of UAT Test 11Dec, after V-31. Ganesh owes 5,90,000 (V-24b; check Bills Receivable first,
`V-29_bills_0.jpg`).

**a. Credit limit**
1. Gateway → Alter → Ledger → Ganesh Engineering → `Enter`. `F12`: set "Provide Credit Limits" (docs, TallyPrime
   page) to Yes, `Ctrl+A` on F12. Screenshot `V-29_f12_1.jpg`.
2. Field "Specify Credit Limit" (docs' words; record the screen's): type `800000` (the scenario's limit, S2 walkthrough
   data). Screenshot `V-29_ledger_2.jpg`. K6, `Ctrl+A`.
3. Open F8, date 2-12-26. Ganesh; Sales – Domestic; Hydraulic Valve `60` @ `5000`; Output CGST, SGST (3,54,000 total;
   5,90,000 + 3,54,000 = 9,44,000 > 8,00,000). Pop-ups `Enter` through; Narration empty. Note any message during entry
   (`V-29_entry_3.jpg`).
4. K6, `Ctrl+A`. Screenshot `V-29_credit_limit_1.jpg` (the to_verify name): exact words, limit and excess shown?
   Docs (Tally.ERP 9): an error at accept. Do not override.
5. `Esc` / EXIT-V (quit without saving). If it saved anyway: screenshot the Day Book (`V-29_saved_anyway.jpg`), note it
   (test company only; no further action).

**b. Credit days**
6. Alter Ganesh again: "Check for credit days during voucher entry" = Yes (docs' words; record the screen's). K6, `Ctrl+A`.
   Screenshot `V-29_ledger_days_4.jpg`.
7. Open F8. `F2` → `2-1-27` (after the bill's due date 1-Jan-27; EDU accepts the 2nd) → `Enter`. Pick Ganesh. Screenshot
   at once `V-29_credit_days_2.jpg` (the to_verify name): any warning, its words, when it shows (after the party? at
   accept?). Continue with Hydraulic Valve `1` @ `5000` and taxes (5,900; stays under the limit) to see if a warning
   comes later (`_2b`).
8. EXIT-V (quit without saving). Do not press Ctrl+A in step 7.

Stop early if: K6 shows UAT Valves; F2 refuses 2-1-27 (note it; try nothing else).

## 5. Q-19 procedure, part 3: TC-END · leave the test company, prove UAT Valves untouched

1. `Alt+K` → **Shut** (or the key the menu shows; docs name both Ctrl+F3 and Alt+F1: record which worked) → pick
   UAT Test 11Dec. Screenshot `TC_END_shut_1.jpg`.
2. Make sure UAT Valves is the loaded company (top bar). If not: `F3` / `Alt+K` → Select → UAT Valves Private Limited.
3. Repeat INS-END (F8 No. = N0; Trial Balance; Day Book). Screenshots `TC_END_number_2.jpg`, `_tb_3`, `_daybook_4`.
   They must equal P0 (11-Dec run: equal). From now on: **R1** (section 0b).
4. Company list screenshot `TC_END_companies_5.jpg`: UAT Valves and UAT Test 11Dec both present.
5. Run note lists: test company name and number, every master and voucher made there, the three findings marked
   "observed in test company UAT Test 11Dec", and the leftover company (delete only on Bijay's yes).

Stop early if: any UAT Valves figure differs from P0: stop, tell the lead; the backup from P0 is the way back (restore
is Bijay's call: Alt+Y → Restore, or Backup & Restore → Restore on 7.0+, per docs).

## 6. EV-008 · Credit note re-entered with Sales Returns (Q-04) · DELIBERATE SAVE · **DONE 11-Dec-2026: do not run again** (it would add a Credit Note 3; result in section 0b)

**Run only after the Event 001 checks (order 1–23) and after the lead has answered S-1 and S-2.** This block saves a
voucher in UAT Valves on purpose (Bijay, Q-04 B: "Re-enter the credit note in UAT Valves with Sales Returns.").

### Stop questions before the run (the lead asks Bijay if needed)

| # | Question | Why |
| --- | --- | --- |
| S-1 | UAT Valves seems to have **no "Sales Returns" ledger**. May it be created (a master in UAT Valves), as S2 row M9: Sales Returns, under Sales Accounts, GST applicable, Type of Supply Goods? | `cn_05` (4-Dec) lists only Sales – Domestic and Service Income – Installation; the 3-Dec masters export has no Sales Returns; the 10-Dec masters (HDFC Bank, Advance From Customers - Ganesh, Discount Allowed, TDS Receivable, ABC Inc.) do not include it (`uc10/README.md`). Q-04's answer does not name the ledger creation |
| S-2 | Credit Note 1 (Dr Sales – Domestic, 4-Dec) **stays**. Re-entering makes a second return of 5 NOS against SI/26-27/0420: the bill's pending falls again by 29,500 (from 5,60,500 last seen to 5,31,000), stock comes back 5 more, both notes show in the Day Book. Is that intended, or should Credit Note 1 be altered (ledger changed) instead? | Q-04 option B: "the old one stays as it is unless you delete it". Deleting or altering CN 1 is not approved |

### Script (after S-1 and S-2 are answered "go")

Start: Gateway, UAT Valves loaded (K6). P0 backup exists (else take one first: P0 step 7).

0. **If S-1 = create:** Gateway → Create → Ledger. Name `Sales` `space` `Returns`; Under: type `Sales` → read "Sales
   Accounts" → `Enter`; GST applicability Applicable; HSN/SAC and GST Rate details as "As per Company/Group" (as
   Sales – Domestic, `e1/setup_04`); Type of Supply **Goods**. Screenshot `EV008_ledger_0.jpg`. K6, `Ctrl+A`.
1. Open the Credit Note: from Gateway → Vouchers → `Alt+F6` (S2 run key). Screenshot `EV008_cn_01.jpg`. Expect
   "Credit Note", No. **2** (CN 1 exists), item-invoice layout (Party A/c name, Ledger account, Name of Item, `cn_01`);
   if "Particulars" shows: `Ctrl+H` → Item Invoice.
2. Date: top right should be 2-Dec-26 (as CN 1). If not: `F2` → `2-12-26` → `Enter`.
3. Party A/c name: type `Ganesh` → `Enter`. "Receipt Details" opens (`cn_02`): `Enter` through Tracking No(s) (pick Not
   Applicable if a list shows) and the dispatch fields; **Original Invoice No.**: type `SI/26-27/0420` (character by
   character; `/` and `-` as keys); **Date**: `2-12-26` (`cn_03`). Screenshot `EV008_cn_02.jpg`. `Enter` to the end.
4. Party Details (`cn_04`): `Enter` through; values as filled (Ganesh, Karnataka, Regular, 29AAPFG7315M1ZQ, Place of
   Supply Karnataka). Screenshot `EV008_cn_03.jpg`.
5. Ledger account: list opens (`cn_05`). Type `Sales` → Down to **Sales Returns** → read → `Enter`. Screenshot
   `EV008_cn_04.jpg`. **If Sales Returns is not in the list: EXIT-V, stop (S-1).**
6. Name of Item: type `Hydraulic` → `Enter`; any order/allocation list → Not Applicable; Quantity `5` → `Enter`; a
   negative-stock box may show (`cn_06`): `Enter`; Rate 5,000.00 (type `5000` if not offered) → `Enter`. Amount 25,000.00.
7. End of List → `Enter`; `Output` → "Output CGST" → `Enter` (2,250.00 expected, `cn_07`), `Enter`; `Output` → Down to
   "Output SGST" → `Enter`, `Enter`; End of List → `Enter`. Screenshot `EV008_cn_05.jpg`.
8. "Provide GST details": keep **Yes** (`cn_07`), `Enter`. "Additional Details : Local Sales - Taxable" (`cn_08`): Reason
   for Issuing Note list → Down to **01-Sales Return** → `Enter` (`cn_09`); Buyer's Debit Note No. empty → `Enter`.
   Screenshot `EV008_cn_06.jpg`.
9. Bill-wise Details for Ganesh Engineering (`cn_10`), Up to ₹ 29,500.00 Cr: Type of Ref **Agst Ref** (pick from the
   list); Name: the Pending Bills list → **SI/26-27/0420** → `Enter`; amount 29,500.00 Cr as offered → `Enter`; finish
   the pop-up. Screenshot the Pending Bills list first (`EV008_cn_07.jpg`: record 0420's balance before).
10. Narration: empty (as CN 1), unless the lead gives a text. Screenshot `EV008_cn_08_before_save.jpg` (as `cn_11`, but
    Ledger account **Sales Returns**, total 29,500.00).
11. Check on screen: Ganesh; Sales Returns; Hydraulic Valve 5 NOS @ 5,000.00 = 25,000.00; Output CGST 2,250.00; Output
    SGST 2,250.00; total 29,500.00; date 2-Dec-26; top bar UAT Valves Private Limited (K6). Any difference: EXIT-V, stop.
12. Save: `Ctrl+A` (or `Enter` on Narration, then `Y` at "Accept?"). If a box asks about e-Way Bill: `N`. Screenshot
    `EV008_cn_09_saved.jpg` (the next blank Credit Note, No. 3), then EXIT-V.
13. Evidence after saving: Day Book (2-Dec-26, detailed if the lead wants: same view as `event-003/after_01`) →
    `EV008_after_01_daybook.jpg`; Bills Receivable → `EV008_after_02_bills.jpg`; Trial Balance → `EV008_after_03_tb.jpg`;
    Stock Summary → `EV008_after_04_stock.jpg`.

Expected entry (library and S2 run step 8): **Dr Sales Returns 25,000 · Dr Output CGST 2,250 · Dr Output SGST 2,250 ·
Cr Ganesh Engineering 29,500**, bill Agst Ref SI/26-27/0420, reason 01-Sales Return. The certification itself (balances
against our app, video + `_run.md`) is EV-008's own step, not this block.

Stop early if: the voucher number is not 2 (another credit note exists: screenshot, stop, ask); SI/26-27/0420 is not in
Pending Bills; any tax amount differs from 2,250.00; K6 shows another company.

## 7. After the run: what comes back to the analyst

- The lead sends the screenshot folder and the run note. The analyst turns each image into an answer in
  `team/parity/to_verify.md` ("Answer" column), updates `AE-EV-001_checklist.md` (U → S), and writes confirmed behaviour
  for `03_tally/reference/` (skill `tally-ref`).
- Test-company findings are written as "observed in test company UAT Test 11Dec (Integrate = No)", never as UAT Valves
  outcomes (Q-19).

## Sources (Tally documentation, read 11-Dec-2026)

| Topic | Page | Used for |
| --- | --- | --- |
| Backup and restore, Rel 6.2 and earlier: Alt+Y > Backup, "Backup Companies", "Backup Destination Path", file TBK1800… | https://help.tallysolutions.com/tally-prime/data-management/backup-restore-company-data-tally/ | P0 step 7 |
| Local backup, Rel 7.0 and later: Alt+Y > Backup & Restore > Backup, "Backup Data Path" (default TallyDrive), "Company Name", End of List, file TDBK1800_(Company Number) | https://help.tallysolutions.com/local-backup/ | P0 step 7 |
| Release: F1 Help > About | https://help.tallysolutions.com/upgrade-to-latest-tallyprime/ (search summary) | P0 step 3, V-26 |
| Create company Alt+K > Create; shut Ctrl+F3 (shortcuts page) vs Alt+F1 (FAQ) | https://help.tallysolutions.com/tally-prime/keyboard-shortcuts/keyboard-shortcuts-tally/ | TC-0, TC-END |
| Credit limit: F12 "Provide Credit Limits", "Specify Credit Limit"; "Check for credit days during voucher entry" | https://help.tallysolutions.com/set-up-receivables-and-payables-tracking-in-tallyprime/ | V-29 |
| Credit limit exceeded at accept (Tally.ERP 9) | https://help.tallysolutions.com/article/te9rel64/Advanced_Features/Advanced_Accounting_Features/Exceeding_Credit_Limits.htm | V-29 |
| Keys Ctrl+A, Ctrl+Q, Ctrl+H, Ctrl+I, Ctrl+L, Ctrl+T, Alt+C, Alt+X | keyboard shortcuts page above | all |

Unverified in these scripts (each marked in its block): the Gateway hot letter for Vouchers and the Alter menu words;
whether Ctrl+A in a pop-up accepts only the pop-up; the "Quit?" and "Accept?" boxes in UAT Valves (V-05, V-04); the
allocation pop-up fields with "Not Applicable"; whether a backup folder must exist first; which shut key works; whether
Tally takes the same GSTIN in two companies; the report and menu words typed in Alt+G.
