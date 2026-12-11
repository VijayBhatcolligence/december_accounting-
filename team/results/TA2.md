# TA2 · [EV-001] Engine check: EV-001…010 and scenarios B, C, D

Agent: engine
Event: EV-001 (with 001b, 001c), EV-002…EV-010, scenarios B, C, D · gaps E22–E26
Result: 15 items checked against the 122 recorded answers in `04_engine/tools/er_page/be_flow.json` (engine `accounting-anchor` @ 47ab7f3). On the path our app uses today, 5 post, 2 are refused, 4 are "to verify" (no recorded answer) and 4 are missing. Gaps: 1 closed (E24, except TDS), 4 open (E22, E25 and E26 partly answered; E23 not answered). 11 new findings, 6 of them for the reviewer.

Audit run, 11-Dec-2026. Findings only: nothing outside `team/results/` was changed.

## How this was checked

- **Proof** means a recorded answer in `be_flow.json`, quoted below as `#n` (its index in the file, 0-based) with its step name. `be_flow.py` records these by running the real engine code (TestClient, throwaway database), not our app.
- **What our app sends** comes from reading the code: `app/server/src/bridge/{sales,notes,notesCD,journal,masters}.ts` and `engine/client.ts`.
- **Our app has never been run against the real engine.** `app/README.md` says so, the daily notes for 9-Dec and 10-Dec say so, and `05_verification/runs/` has no engine run. The tests (event001, 002_003, 004_005, 008_010) run against `test/fake_engine.ts`, the test double. Under L-05 they prove nothing about the engine.
- So "posts" below means: **the shape our app sends equals a shape the engine took in a recorded answer.** It does not mean our app was seen posting.
- The schema checks quote `be_openapi.json`. That file is the engine's spec, not a recorded answer. Where only the spec speaks, the item is marked "to verify".

## Per event: on our app's path

| Item | What our app sends | The engine's recorded answer | State |
| --- | --- | --- | --- |
| **EV-001** credit sale, Karnataka | F8 Accept → `POST /accounting-billing/documents` (invoice draft, item line, tax_code_id, cgst/sgst, income_account_id, details) → `GET …/preview` → `POST …/approve {approved_by}` | #41 "Save the invoice as a draft" 201 · #49 "Preview the draft's entry" · #53 "Approve: number + entry, all or nothing (no goods)" 200, number SI/26-27/0001 · entry #59: Dr Trade Receivables 5,90,000 (bill SI/26-27/0001) / Cr Sales – Domestic 5,00,000 / Cr Output CGST 45,000 / Cr Output SGST 45,000 | **posts** (invoice entry). Goods: **missing in our app** (F2) |
| **001b** invoice against a sales order | The same invoice; the order no. goes in `details` | #41: `details.order_ref` "SO 0391" is taken. The engine has no sales-order document or route (openapi: no such path). `routes.ts:71` has pending orders = [] | **posts** (invoice). Sales order and order outstanding: **missing** (E19, E20) |
| **001c** invoice against a delivery note | Alt+F8 → `POST /accounting-inventory/movements` kind `issued` with document_no; then the invoice with `details.order_refs` delivery_note; no goods on approve | #76 "Goods out on a delivery challan (5 valves)" 201 · #77 the same key gives the same movement (200) · invoice as #53 | **posts**. There is no route to list movements (E19). Retry risk: F5 |
| **EV-002** credit sale, inter-state | Invoice with `tax: {igst}`, place_of_supply = the party's state | Rule #3 has line 5 "Output IGST" and fact `tax_type` (`cgst_sgst` or `igst`). **No IGST invoice is recorded** (every recorded invoice is place 29, cgst_sgst) | **to verify** |
| **EV-003** AMC service billing | Invoice with a ledger line: item_id null, income_kind `service`, income_account_id Service Income – AMC, tax GST18, SAC in details | Rule #3 `allowed_by_kind.service` = Installation, AMC. **No service-line invoice is recorded.** #100 lists a `service_invoice` series (SV/26-27/), but which series numbers a service-only invoice is not recorded | **to verify** |
| **EV-004** advance by NEFT (F6 Receipt) | A manual journal: `POST /accounting-core/entries` (source manual, Idempotency-Key), Dr HDFC Bank / Cr a ledger the app creates itself, "Advance From Customers - Ganesh" (`POST /accounting-core/accounts`, plain liability) | No recorded answer for this pair. Close patterns: #31 "Add an account" 201 and #24 "Manual journal (Journal voucher)" 201. **The engine's own route is recorded:** #84 "Record an advance" 201 → #86 posting_request posted: Dr HDFC Bank 1,00,000 / Cr **Advance from Customers** 1,00,000 (party sub-ledger Ganesh, bill RV/26-27/0001) → #87 marked posted | **to verify** on our path (likely posts, wrong account: F6). Engine route: posts (#84–#87) |
| **EV-005** advance adjusted (F7 Journal) | A manual journal: Dr our advance ledger / Cr Ganesh (Trade Receivables + party, bill Agst SI/…) | **Refused:** #25 "Manual journal on a control account" 422 `manual_journal_not_allowed` ("Trade Receivables takes no manual journal"). Engine route recorded: #88 "Adjust the advance against the invoice" 201 → #89 posted: Dr Advance from Customers (bill RV/26-27/0001) / Cr Trade Receivables (bill SI/26-27/0002) 1,00,000 → #90 marked posted | **refused** `manual_journal_not_allowed` (#25). Engine route: posts (#88–#90) |
| **EV-006** export under LUT | Not built (`routes.ts`; daily note 10-Dec) | #3: Sales – Export is allowed for goods. #35: tax code `ZERO-LUT`, treatment `zero_rated`, no components. The billing document has `currency` (openapi BillingDocumentIn), but every recorded document is "INR". There is **no exchange-rate field** (openapi). **No export invoice is recorded.** P&C create, #110: Indian party only | **missing** (E25, P1) |
| **EV-007** cash sale at counter | Not built | #100: series kind `cash_memo_summary` CS/26-27/0001 exists. No document of that kind is recorded. Rule #3 line 1 allows only Trade Receivables, so an invoice cannot debit Cash. Spec ReceiptIn `mode` allows "cash" and `bank_account_id` takes "bank or cash accounts the rule allows", but no cash receipt is recorded | **missing** (E23, P3) |
| **EV-008** sales return, GST credit note | Alt+F6 → billing `credit_note` against the invoice; item lines with against_line_id, tax_code_id, tax; income_account_id only if a ledger is picked; then a `returned` movement per line | #64 "Save a credit note against the invoice (10 valves)" 201 · #65 preview `credit_note_approved` v2: Dr **Sales Returns** 50,000 / Dr CGST 4,500 / Dr SGST 4,500 / Cr Trade Receivables 59,000, **bill SI/26-27/0001** · #66 approved CN/26-27/0001. Refusals: #68 `credit_exceeds_invoice`, #69 `credit_note_mismatch`, #75 `invoice_has_credit_notes` | **posts** (entry). A picked ledger: not recorded. Goods back: to verify (F4) |
| **EV-009** post-sale cash discount (CN without GST) | A credit note, one amount against invoice line 1: tax_code_id = that line's code (GST18), `tax: {}`, income_account_id Discount Allowed | **Not recorded.** No credit note is recorded with income_account_id or with empty tax. #50 "Tax that is not 18% (SGST 0)" 422 `tax_invalid` is recorded on an invoice: a GST18 line with no tax may be refused the same way. Only the double allows Discount Allowed (`fake_engine.ts:219`), and that is a guess (L-05) | **to verify** (E22 part 2, F8) |
| **EV-010** debit note, price up | Alt+F5 → billing `debit_note` against the invoice, reason, due_date, item lines | #71 "Save a debit note against the invoice (200 a valve more)" 201 · #72 preview `debit_note_approved` v3 · #73 approved DN/26-27/0001 · #74 entry: Dr Trade Receivables 23,600 (bill SI/26-27/0001) / Cr Sales – Domestic 20,000 / Cr CGST 1,800 / Cr SGST 1,800. #70 with no reason: 422 `reason_required` | **posts**. Our app sends reason null when no reason is typed, and that gets `reason_required` |
| **Scenario B** AMC receipt less 2 % TDS | A manual journal: Cr Ganesh (Trade Receivables) 70,800 / Dr HDFC 69,600 / Dr TDS Receivable 1,200 | **Refused:** #25 `manual_journal_not_allowed`. Engine route: banking receipt. Spec ReceiptIn has `tds` ("what the customer deducted as TDS") and `charges`. Recorded receipts carry tds "0.00" only (#93, #95). **A receipt with TDS is not recorded**, so which account takes the TDS is unknown. #1 has TDS Receivable (asset, manual allowed) | **refused** on our path (#25). Engine route: **to verify** |
| **Scenario C** export under LUT | As EV-006 | As EV-006 | **missing** (E25, P1) |
| **Scenario D** cash sale | As EV-007 | As EV-007 | **missing** (E23, P3) |

Counts: posts 5 (001, 001b, 001c, 008, 010) · refused 2 (005, B) · to verify 4 (002, 003, 004, 009) · missing 4 (006, 007, C, D). Total 15.

## E22–E26: open or closed (proposed; `team/gaps.md` not edited)

| Gap | Proposed state | Recorded answer |
| --- | --- | --- |
| **E22** credit note opens its own bill; note ledger not proven | **open, half answered.** The bill part is **closed**: #65 has the CN's Cr Trade Receivables line on bill reference **SI/26-27/0001**, the invoice, i.e. Agst Ref. #99 "Ganesh's open items after payment" shows only SI/26-27/0001, amount 6,13,600 (5,90,000 + DN 23,600) and open 5,54,600 (less CN 59,000). There is no CN bill. The ledger part is **still open**: the default is Sales Returns (#65), but a picked ledger (Sales – Domestic, Discount Allowed) and a CN without GST are not recorded. To verify | #65, #99 |
| **E23** cash memo summary shape | **open.** Only a series kind exists: #100 `cash_memo_summary` CS/26-27/0001. No document, rule or route for it is recorded. #3: the invoice debit is Trade Receivables only | #100, #3 |
| **E24** no customer receipt event | **closed, except TDS.** Banking covers the advance (#84–#87), the advance adjusted against an invoice (#88–#90) and a receipt against a bill (#95–#97, open = 0 on SI/26-27/0002). Refusals: #91 `maker_is_checker`, #92 `excess_not_placed`, #94 `allocation_exceeds_open`. The manual-journal refusal (#25) stays, by design. **TDS on a receipt: to verify** (field in the spec, nothing non-zero recorded). `credit_applied` (spec AdjustmentIn) is not recorded. New: a receipt the books refuse stays `awaiting_posting` (#93, #98) and there is no route to withdraw it | #84–#98 |
| **E25** export: currency, rate, LUT code | **open, partly answered.** LUT code: **closed**, #35 `ZERO-LUT` (zero_rated). Currency: a field on the document (spec), only INR recorded. To verify. Exchange rate: **no field** (spec). No export invoice recorded | #35 (+ openapi) |
| **E26** Receipt and Journal: no series, no bank allocations | **open, partly answered.** A banking receipt carries our number (#84 `number` RV/26-27/0001; spec: "the app's own number … once a book"), `mode` NEFT and `bank_reference` HDFC0000123. Still missing: a receipt or journal **series** (#100 and spec SeriesIn kinds: invoice, service_invoice, credit_note, debit_note, cash_memo_summary only), instrument date, transaction type and favouring name. A journal's number: the header has `source_doc_no` (#5), but no manual journal with it is recorded. To verify | #84, #100 |

P1 is the backend's, noted only: #110 "P&C: create a customer" 201 and #112 `address_required`. That closes P1 for an Indian customer; a foreign party is not recorded.

## Other findings (app vs the recorded engine; for the lead, next run's fix list)

- **F1 · `issue_goods` still sent.** `sales.ts:138` adds `issue_goods: true` when the book is periodic or `ENGINE_ISSUE_GOODS=on`. The engine refuses it: #52 "Approve with issue_goods (removed 10-Dec)" 422 `unknown_field`. The double still accepts it (`fake_engine.ts:336, 369, 421`), which breaks L-05.
- **F2 · An invoice never issues its goods.** Since PR #89, goods go out by the app's own call: #55 "Goods out for the invoice: the app's own call", `POST /accounting-inventory/movements` with `source_document_line_id`. Our F8 makes no such call (`sales.ts approve`). EV-001, 001b, 002: stock is not reduced, and on perpetual no Cost of Goods Sold is posted.
- **F3 · Cancel does not bring goods back.** #116 "Cancel the invoice: its entry only". The engine needs a separate return: #117 "Goods back for the cancelled invoice". `sales.ts cancel` sends none.
- **F4 · A credit-note return has nothing to return against.** `notesCD.ts:173` sends `returned` with no `returns_movement_id`. The recorded returns (#78, #117) name the issue and take its cost. Because of F2 there is no issue to name. Behaviour without it: to verify.
- **F5 · Movements are not idempotent on retry.** `notes.ts:30` and `notesCD.ts:173` use a new `randomUUID()` as source_key on every call. #77 shows the engine dedups only the same key, so a retry issues the goods twice.
- **F6 · EV-004, EV-005 and B use manual journals, not banking.** E24's route exists (#84–#97) but our app does not use it yet (`journal.ts`).
- **F7 · The test double is stale.** Its accounts fixture is from 8-Dec: 15 accounts, against 19 in #1. It lacks Advance from Customers, HDFC Bank, Bank Charges and TDS Receivable. Its header says "71 calls", against 122 now. It has no banking routes. It allows Discount Allowed on a credit note, which is a guess.
- **F8 · EV-009 shape risk.** A GST18 tax code with empty tax. By the tax check (#50, #51), a financial credit note probably needs `GST0`, `NON-GST` or `EXEMPT`. To verify.
- **F9 · Setup routes are not adopted.** `routes.ts:85` (numbering) and `masters.ts:389` (items) say "no route, next week". Both are recorded now: #103 series 201 and #105 item 201.
- **F10 · Stale texts in the drafts and the code.** `deliverables/aryan/event-002` and `event-003` are numbered by Aryan's asks (mixed invoice; sales return), not by library EV-002 (inter-state) and EV-003 (AMC). `event-002` still speaks of `app_extras` (refused, #21). `event-003` says "we have not built the engine entry for a credit note". `notesCD.ts:46` says CN v1 / DN v2; the recorded rules are v2 (#65) and v3 (#72).
- **F11 · Our server works out amounts (reported, as the role asks).**
  - The GST of each line is computed in `sales.ts:48, 75` and `notesCD.ts:105`, then sent; the engine checks it within 0.01 (#50).
  - A Dr/Cr preview is drawn locally (`sales.ts:108–117`, `notesCD.ts:136–143`). Only its totals are compared with the engine's preview before approve.
  - The posted entry is always the engine's. No entry is posted from our own lines, except the manual journals the user types.

## For reviewer (entries: ledger, Dr/Cr, amount)

1. **EV-004.** Our app credits a ledger it creates itself, "Advance From Customers - Ganesh", a plain liability with no party sub-ledger. The engine's recorded advance (#86) credits **Advance from Customers** (control, party sub-ledger Ganesh, bill RV/26-27/0001). Under our entry the advance is not on Ganesh's party ledger or open items, and EV-005 cannot settle it.
2. **EV-008.** When no ledger is picked, the engine debits **Sales Returns** (#65). Tally's run on 4-Dec (`deliverables/aryan/event-003`) debited Sales – Domestic, as the user picked. Check which ledger the library expects. A picked ledger on a CN is not recorded.
3. **EV-008 bill date.** On the CN's Cr Trade Receivables line, the bill is SI/26-27/0001 with own_date **2026-12-05**, the note date, not the invoice date (#65). Check against Tally's Agst Ref.
4. **EV-010.** The engine picks Cr **Sales – Domestic** for the price difference (#74), and the bill is the invoice's (SI/26-27/0001, due 2027-01-05). Check against the library and Tally (Agst Ref or New Ref).
5. **EV-001, 002, 001b goods (F2, F3).** No stock movement, so on a perpetual book Dr Cost of Goods Sold / Cr Inventory is missing. The recorded #55 posts it at standard cost 3,000 a valve. This matters for the stock and P&L balances against Tally.
6. **EV-009.** Dr Discount Allowed 10,000 / Cr Ganesh 10,000 is proven only on the double (`event008_010.test.ts:74`). There is no recorded answer (L-05).

## Done
- Read 122/122 recorded answers. Mapped each of 15 items to its recorded answers by index and step name (tables above).
- Read our app's engine calls in 6 server files and compared them with the recorded shapes.
- Proposed states for E22–E26. 11 findings, 6 for the reviewer.

## Not done / missing (owner)
- No run of our app against the real engine: Bijay or integration. Without it, every "posts" above is shape-level only.
- Recordings to ask for, each closing a "to verify" (draft for Aryan in the next run, Bijay sends):
  - an IGST invoice (EV-002)
  - a service-line invoice (EV-003)
  - a CN with a picked ledger and without GST (EV-009, E22)
  - a receipt with TDS (B, E24)
  - an export invoice in USD (EV-006, E25)
  - a cash memo summary (EV-007, E23)
  - a manual journal with `source_doc_no` (E26)
  - a return with no `returns_movement_id` (F4)
- Tally was not read (not needed for this task).

Lessons read: L-05, L-07 (Engine, Team); L-04 also applies to F9 and F10.

<!-- Reviews are added below by the reviewer, newest last. Do not edit someone else's line. -->
Review: fail by reviewer — For reviewer point 5 (EV-001, 002, 001b goods): expected no Cost of Goods Sold line, because library sheet 3 has only 4 lines for AE-EV-001 and 3 for AE-EV-002, and Tally's S2 run (periodic stock) posts no cost per voucher (trial balance 5,96,710 has no COGS or Inventory); got "Dr Cost of Goods Sold / Cr Inventory is missing … matters for the P&L balances against Tally". The direction is the wrong way round: a missing stock movement changes stock quantity, not the ledger balances against Tally, and it is a perpetual book that would add two ledgers Tally does not have (TA5 F3). Points 1, 2, 3, 4 and 6 are correct (2: library line 1 is Sales Returns, so the engine default matches the library and S2; 4: Agst Ref to the invoice, as S2 Debit Note 1).
