# AE-EV-001 · Step 2 · the entry, under both stock treatments

Written by analyst, 11-Dec-2026 (plan Phase 0, row 0.8; task #4). For review by the accounting-reviewer (wave 2).
Nothing here is certified: certification needs our app's run against Tally's (`05_verification/runs/`).

## Inputs (stacked; a new input never replaces an old one)

| Date | Source | What it says | Effect here |
| --- | --- | --- | --- |
| (library v2) | `02_events/event_library_v2.xlsx`, sheet 3, AE-EV-001 lines 1–4 | Dr Sri Lakshmi Traders 2,95,000 · Cr Sales – Domestic 2,50,000 · Cr Output CGST 22,500 · Cr Output SGST 22,500. **4 lines, no cost line** | The shape of the entry (both treatments start from it) |
| (library v2) | sheet 2, AE-EV-145 | "Closing stock for monthly MIS (periodic method)": Dr Inventories · Cr Changes in Inventories, at month end | How the library brings stock value into the books under periodic |
| (library v2) | sheet 10 Change Log, row 5 | Inventory events 143–145 added; "Decision needed? **Yes – perpetual or periodic inventory?**" | The library itself leaves the treatment open |
| 01-Dec-2026 | Sales UAT (Swasthik), `reference/shared_by_swasthik/Sales_UAT_Tally_Zoho_Odoo_QuickBooks.md`, steps 4–5 | Step 5: Dr Ganesh 5,90,000 · Cr Sales – Domestic 5,00,000 · Cr Output CGST 45,000 · Cr Output SGST 45,000. Step 4 (delivery challan): "Perpetual: … cost of goods sold is posted (Dr Cost of Goods Sold, Cr Inventory). Periodic: only quantity moves; value is set by closing stock at period end" | The scenario's amounts; both treatments named, cost placed on the **challan** |
| 01-Dec-2026 | Tally S2 run, `05_verification/runs/2026-12-01_S2_tally_run.md` | Sales 1 (SI/26-27/0420), 2-Nov-26: the 4 lines above. "Inventory: Periodic (Tally's way)". F11 Integrate Accounts with Inventory = Yes. No opening stock: −100 NOS | The reference our app must match |
| 03-Dec-2026 | Tally UAT Valves, `deliverables/aryan/event-001/screens/tally/after_02`, `after_04` | Day Book: the same 4 lines; Trial Balance 5,90,000 = 5,90,000; no stock or cost line | Second Tally proof of the periodic shape |
| 09-Dec-2026 | `daily/2026-12-09.md` (E17) | Aryan's advice: Event 001's Tally company with Integrate = No (periodic). "Open for Bijay" | The decision still open |
| 10-Dec-2026 | Engine recordings `04_engine/tools/er_page/be_flow.json` (#n = index) | #54/#59 invoice approved, rule v2, 4 lines; #53 `issue_goods` refused; #39 stock method set to perpetual; #37 item standard cost 3,000.0000; #55 goods out for the invoice, cost 3,000 a unit, own journal; #121 trial balance with Cost of Goods Sold Dr / Inventory Cr | What the real engine does today |
| 11-Dec-2026 | Audit, `team/reports/daily.md` F-4, F-5, F-13; `team/results/TA5.md` F2, F3 | F-13: our `masters.ts:68` maps Integrate = Yes to perpetual, so the engine adds two ledgers Tally lacks | Why the two treatments must be shown side by side |
| (help page) | help.tallysolutions.com, "Integrating Accounts with Inventory" (te9rel65), read 11-Dec-2026 | Integrate = Yes: "stock/inventory balance figures are automatically updated from the inventory records" and reflect on the Balance Sheet and P&L; No: "closing stock balances have to be entered manually". No per-voucher cost posting is mentioned | What the Tally setting really does |

## The six questions (CLAUDE.md §6)

| # | Question | Answer |
| --- | --- | --- |
| 1 | Slice | Sales (our Tally maker, F8 Sales, Item Invoice) |
| 2 | Business event | A tax invoice for goods sold on credit within Karnataka (`sales.invoice.issued.v1` in the library; `invoice_approved` in the engine) |
| 3 | Recognised? | Yes: an invoice always posts (library: Treatment "Post"; engine #54 approve → entry) |
| 4 | Rule and conditions | Engine `invoice_approved` rule version 2 (#59). Conditions: place of supply 29 = own GSTIN state 29 → CGST + SGST; line kind goods; income account picked by the user from those a goods line may take (#48: Sales – Domestic, Sales – Export) |
| 5 | Entry | Below, per treatment |
| 6 | Exception | Tax not 9 % + 9 % (#50 `tax_invalid`); no tax code (#51); wrong income account (#48); `issue_goods` sent (#53 `unknown_field`); unknown customer → T12 / P&C first |

## Treatment 1 · Periodic (what Tally does; the S2 reference)

**Entry (S2 data: Ganesh Engineering, SI/26-27/0420; 2-Nov-26 in S2, 2-Dec-26 in UAT Valves)**

| Line | Dr / Cr | Tally ledger (group) | Engine account | Debit ₹ | Credit ₹ | Source |
| --- | --- | --- | --- | ---: | ---: | --- |
| 1 | Dr | Ganesh Engineering (Sundry Debtors), bill New Ref SI/26-27/0420, 30 Days | Trade Receivables, sub-ledger Ganesh, bill SI/26-27/0420 | 5,90,000.00 | | run log step 5; `e1/after_02`; #59 line 1 |
| 2 | Cr | Sales – Domestic (Sales Accounts) | Sales – Domestic | | 5,00,000.00 | same; #59 line 2 |
| 3 | Cr | Output CGST (Duties & Taxes) | Output CGST | | 45,000.00 | same; #59 line 3 |
| 4 | Cr | Output SGST (Duties & Taxes) | Output SGST | | 45,000.00 | same; #59 line 4 |
| | | **Total** | | **5,90,000.00** | **5,90,000.00** | Dr = Cr |

- **Stock:** 100 NOS leave in quantity only, no money: on the delivery note in S2 (step 4, "None (periodic; stock −100 NOS)"), on the invoice in UAT Valves (no note).
- **Cost of goods sold:** not posted at sale. It enters the P&L at period end through closing stock (library AE-EV-145: Dr Inventories · Cr Changes in Inventories). The scenario gives **no cost or closing-stock figure**, so no amount is shown here.
- **Trial balance after this event alone (UAT Valves):** 5,90,000 = 5,90,000 (`e1/after_04`). After the whole S2 chain: 5,96,710 = 5,96,710 (run log §3).

**Business answer (for the CA).** "The invoice records what Ganesh owes us (₹5,90,000), the sale (₹5,00,000) and the GST we
collected for the government. Ganesh is in Karnataka, as we are, so the tax is split into CGST and SGST, 9 % each. The
valves leave the store as a quantity; their cost reaches the profit and loss account at the month end, when closing stock
is counted and valued. This is how Tally keeps the books, and it is the entry in the event library."

**Engineer answer.** `POST /accounting-billing/documents` (kind `invoice`, `place_of_supply` "29", one goods line with
`tax_code_id`, `income_account_id` = Sales – Domestic, `tax` {cgst 45000.00, sgst 45000.00}, `due_date` = date + the
party's 30 days, sent by the app as given: #41) → `POST …/approve` with `approved_by` only (#54; `issue_goods` is refused,
#53) → journal entry `invoice_approved` v2 with exactly the 4 lines above (#59). Goods out is a separate call,
`POST /accounting-inventory/movements` (kind `issued`, `source_document_line_id`, stable `source_key`), from the delivery
note or the invoice line. **On a periodic book, what that call returns (quantity only, no journal?) has no recorded
answer: to ask the engine teammate.**

**Who supports it:** library AE-EV-001 (4 lines) and AE-EV-145; Sales UAT steps 4–5 ("Periodic"); Tally S2 and UAT Valves;
the engine's invoice entry (#59). **It is the only treatment Tally can certify** (same ledgers, same balances).

## Treatment 2 · Perpetual (the engine's `perpetual` stock method; F-13)

**Entry: the same 4 lines as Treatment 1, plus a cost entry when the goods leave**

| Line | Dr / Cr | Engine account | Amount ₹ | Source |
| --- | --- | --- | ---: | --- |
| 1–4 | as Treatment 1 | Trade Receivables / Sales – Domestic / Output CGST / Output SGST | 5,90,000.00 each side | #59 |
| 5 | Dr | Cost of Goods Sold | 100 × unit cost | #55 (movement with `cost_per_unit`, own `journal_entry_id`); side from #121 |
| 6 | Cr | Inventory | 100 × unit cost | same |

- **Unit cost: not in the scenario, the UAT or the library.** The engine's sample item has `standard_cost` 3,000.0000 (#37),
  which would give **3,00,000.00** (an illustration from the engine's sample data, **not a scenario number**).
- **The sides are proven, the lines are not read:** #55 returns only the journal's id; #121's trial balance shows Cost of
  Goods Sold 9,000.00 Dr and Inventory 9,000.00 Cr (3 valves net at 3,000, after the run's issues, returns and the
  invoice cancel). Reading #55's journal lines is still to do.
- **Which document posts the cost:** the one that moves the goods. In S2 that is **Delivery Note 1 (2-Nov, UAT step 4)**,
  not the invoice; the invoice then has only lines 1–4. Only a plain invoice with no note (UAT Valves) carries lines 5–6
  itself (#55 ties the movement to the invoice line). This follows the rule "cost of goods sold is posted by the delivery
  challan, not by the invoice" (CLAUDE.md §6) and UAT step 4.
- **No opening stock** in either Tally run (−100 NOS): under perpetual, Inventory would show a **credit** balance
  (3,00,000 Cr at the sample cost), a negative asset.
- **Trial balance after this event alone (UAT Valves, sample cost):** 8,90,000 = 8,90,000, against Tally's 5,90,000; two
  ledgers (Cost of Goods Sold, Inventory) that Tally does not have.

**Business answer (for the CA).** "Same invoice entry. In addition, the moment the valves leave the store, their cost is
moved from stock on hand (an asset) to cost of goods sold (an expense), so the profit of every sale is visible the same
day. The cost belongs to the delivery note that sends the goods out. Tally does not book this; it values stock at period
end instead."

**Engineer answer.** `PUT /accounting-inventory/settings/{book_id}` `{stock_method: "perpetual"}` (#39) → the same invoice
calls → `POST /accounting-inventory/movements` kind `issued` (#55 for an invoice line, #76 for a delivery challan) answers
`stock_method: perpetual`, `cost_per_unit`, `journal_entry_id`: the engine posts Dr Cost of Goods Sold · Cr Inventory at
quantity × cost. A cancel brings the goods back with kind `returned` and `returns_movement_id` (#117), reversing the cost.

**Who supports it:** Sales UAT step 4 ("Perpetual …"); the engine (#39, #55, #76, #121). **Not** library AE-EV-001 (no
cost line), **not** Tally (no per-voucher cost in S2 or UAT Valves). It **cannot be certified against Tally** ledger by
ledger: the two extra ledgers have no Tally twin.

## Side by side

| | Periodic | Perpetual |
| --- | --- | --- |
| Invoice entry | 4 lines, 5,90,000 | same 4 lines |
| Cost entry | none at sale; closing stock at period end (AE-EV-145) | Dr COGS · Cr Inventory, 100 × unit cost, on the document that moves the goods |
| Unit cost needed now | no | yes (not in the scenario) |
| Matches Tally S2 / UAT Valves | yes | no (+2 ledgers) |
| Matches library AE-EV-001 | yes | no (library has 4 lines) |
| Engine route | billing + movement (movement answer on periodic: to ask) | billing + movement (#55, recorded) |

## A finding on Tally's setting (for F-13)

Tally's F11 "Integrate Accounts with Inventory" does **not** choose periodic or perpetual. Both Tally runs had it **Yes**
and posted no cost per voucher (run log, `e1/after_02`). The help page says Yes only takes the stock balance from the
stock records into the Balance Sheet and P&L; No means closing stock is typed by hand. So both values are **periodic**
in accounting terms. Mapping Yes → engine `perpetual` (`app/server/src/bridge/masters.ts:68`, F-13) is therefore not Tally's behaviour. What a
company with Integrate = No shows on the same voucher is **to verify (V-24)**.

## What Bijay still has to decide

| # | Decision | Options | Recommendation (analyst; the reviewer and the CA to confirm) |
| --- | --- | --- | --- |
| D1 | Book type for Event 001 certification | Periodic · Perpetual | **Periodic**: the only way our app can match Tally S2 (5,96,710) and library AE-EV-001 |
| D2 | What F11 "Integrate Accounts with Inventory" sets in the engine | Yes → perpetual (today) · Yes and No → periodic | **Both → periodic**, as Tally behaves; perpetual stays a core option for makers whose product posts cost (not Tally) |
| D3 | Only if perpetual is chosen | Unit cost source (standard cost, weighted average, FIFO); opening stock for the run; the delivery note, not the invoice, posts the cost | Needs the CA; the scenario has no cost figure |
| D4 | Aryan's E17 advice (Integrate = No) | Follow it · Keep Yes as in S2 | Keep **Yes** (as S2, so the reference run stays valid) if D2 = both → periodic; check V-24 first |

Open questions for teammates (not decisions): the engine's answer for a goods-out movement on a **periodic** book (engine
teammate); the lines of #55's journal (engine teammate).
