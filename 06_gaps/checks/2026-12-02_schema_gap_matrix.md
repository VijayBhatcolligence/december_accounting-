> **Independent schema check, 2-Dec-2026** (a fresh agent that did not build the app). Inputs: core rev 19 (`04_engine/schema/out.sql`), our migrations 0002/0003, the P&C copy, the Sales UAT and the Tally run log.
> Reviewer notes (Claude): the agent was not given the server code or the GAP-001…005 files, so its remarks that "there is no server code" and "the GAP files do not exist" are wrong; both exist (`app/server/src`, `06_gaps/`). Its schema findings were spot-checked against the SQL: the missing commit rules (ACCOUNT_NOT_ON_ITS_LEDGER, REVERSAL_NOT_A_MIRROR, out.sql line 1184) and the dropped voucher_type constraint (0002 line 40) are confirmed.

# Schema gap matrix: Ganesh Engineering main scenario (steps 0–12) against core rev 19 + our 0002/0003

Independent check, 2-Dec-2026. Read only: `04_engine/schema/out.sql` (rev 19), `app/server/src/db/migrations/0002_tally_maker.sql`, `0003_reference.sql`, the UAT (Swasthik, 1-Dec), the Tally run log (2026-12-01_S2), the P&C reading (rev 11/12), the P&C logical model, the P&C M2 Tally proposals 1–2, the sales docs (03_gaps G-list, finalized scope, credit/debit notes doc).

**Not checked:** the app has no server code in `app/server/src` (only the two migrations and the React screens), so what the app actually writes is inferred from the screens (`SalesVoucher.tsx`, `LedgerScreen.tsx`) and the request summary. A verdict here is about the **schema**, not the app.

## Summary

| Verdict | Count | Steps |
| --- | ---: | --- |
| STORABLE NOW | 2 | 0, 9 |
| PARTLY | 7 | 3, 5, 6, 7, 10, 11, 12 |
| MISSING | 3 | 1, 2, 4 |
| CLASH | 1 | 8 (a sales return can't be stored under periodic inventory without making up stock lots) |

The 5 biggest gaps:
1. **No bill-wise allocation** (advance, receipt and note against a bill): this blocks the pass criteria of steps 3, 6, 10, 11 and 12 ("invoice shows ₹4,90,000 due", "nothing left open"). Core gap G29 tracks it but nobody owns it.
2. **No order, quotation or delivery documents, and no e-way bill or IRN.** Core removed them on purpose (rev 8 and rev 12: they belong to Billing/Stores, G30/G37). Steps 1, 2, 4 and 5 can't keep their links (quotation→order→challan→invoice).
3. **A sales return under periodic inventory is refused.** `inv.stock_return.from_stock_lot_id`, `to_stock_lot_id` and `unit_cost` are NOT NULL, and `sales_invoice_return_needs_receipt` forces the link. Core is the only place this can be fixed.
4. **Non-sales vouchers have no document or maker-checker record.** Receipts and journals (steps 3, 6, 10, 11) only get `fin.journal_entry`, and only after our 0002 widens `voucher_type`. They have no draft/submitted stage, no maker, and no bank instrument.
5. **GSTR-1 and numbering inputs are missing.** No buyer GSTIN/address/place-of-supply copy on the invoice, no GST-vs-financial flag on notes, and `fin.document_sequence` is company-wide with no GSTIN or FY reset.

---

## 1. Step-by-step matrix

Ledger codes in the posting checks are whatever the AE creates through the screens (`fin.ledger_account` + `tally.ledger_profile`). The customer "Ganesh" is **not** a ledger: it is `fin.debtor_account`, and its line posts to the receivable ledger `107010` (0003 seed, `account_type = 'receivable'`) naming `debtor_account_id`.

Allowed `fin.journal_entry.voucher_type`: core `journal_entry_voucher_type_valid` = `('purchase','opening','sales','stock_return')`. **Our 0002** drops and re-adds it as `+ 'payment','receipt','contra','journal'`. Commit rules in force = our `fin.check_journal_entry_at_commit` (0002), not core's `fin.check_journal_entry` (which is not in out.sql).

### Step 0: Create customer and item (AE-EV-139 + party approval)

| | |
| --- | --- |
| Must store | Customer: name, GSTIN (validated), state, PAN, address, registration type, credit period 30 days, **credit limit ₹8,00,000**, bill-wise yes. Item: Hydraulic Valve, unit NOS (UQC), HSN 8481, GST 18%, rate ₹5,000. |
| Core today | `fin.customer_request` (`gstin`, `pan`, `credit_days`, `credit_limit_amount`, `bill_wise_tracking`, address cols) → `fin.customer_request_approval` → `fin.debtor_account` (`credit_days`, `payment_terms_code`, `bill_wise_tracking`, `ledger_account_code`) + `fin.debtor_tax_registration` + `fin.debtor_location` + **`fin.debtor_credit_limit`** (`credit_limit_amount`, `effective_from`, `approved_by_contact_id` NOT NULL; `one_current_limit` index). Identity: `pc.party`, `pc.party_identifier` (`standing_code` for portal status), `pc.business_location`, `pc.party_standing`. Item: **none in core** (comment on `sales_invoice_line`: "the item master is in code until T8 (G20)"). Ours: `inv.unit` (`uqc`), `inv.item` (`hsn_sac`, `gst_rate`), both in 0002. |
| Verdict | **STORABLE NOW**, with these caveats: (a) the credit limit has a table, but the Tally-style Ledger screen has no credit-limit field (nor does TallyPrime in this release, per the run log), so in practice it isn't written. (b) Many core NOT NULL columns have no Tally equivalent, so the app must fill them with made-up values: `customer_request.paper_form_number`, `handed_over_by_contact_id`, `debtor_account.po_reference_rule`, `invoice_delivery_channel`, `e_invoice_applicable`, `tcs_applicability_confirmed`. (c) GSTIN "validated" means check digit only: the portal check is core gap G10. (d) `inv.item.gst_rate` has no date, which breaks the "rules versioned with dates" principle (G20: the HSN→rate master by date belongs to the Compliance Officer). The item master also sits in core's `inv` schema: see clash C-3. |
| Proposal | Item: move to `tally.item`/`tally.unit` until core T8 delivers, or ask core to adopt it as-is. Add `tally.item_tax_rate (workspace_id, item_code, gst_rate, effective_from, effective_until)` if dated rates are needed before G20. **Owner:** core engine (inventory, T8/S4) for the item; Compliance (G20) for the dated rate. |
| Posting check | None needed. |

### Step 1: Quotation (no event)

| | |
| --- | --- |
| Must store | Quotation header (customer, date, validity, branch), line 100 × ₹5,000, print/email, and a convert→order link "without retyping". |
| Core today | none. (A proforma or quotation is a Sales entity in the finalized scope §2/§4.11; core has nothing.) |
| Verdict | **MISSING** |
| Proposal | One document table for both quotation and order, since Tally prints a Sales Order titled "Quotation". `tally.sales_order (sales_order_id uuid PK, workspace_id, operated_party_id, branch_id → fin.branch, debtor_account_id → fin.debtor_account, document_kind CHECK IN ('quotation','order'), order_no, order_date, valid_until, converted_from_id → tally.sales_order, other_references, payment_terms_days, status CHECK IN ('open','partly_delivered','closed','cancelled','expired'), created_by_contact_id, recorded_at)` + `tally.sales_order_line (sales_order_line_id PK, sales_order_id, line_no, item_code, quantity, unit_code, rate, discount, ledger_account_code, due_on)`. **Owner:** sales (finalized scope: the SO engine and proforma are Sales entities). Ours until then. |
| Posting check | None (must never post). |

### Step 2: Sales order SO 0391 (AE-EV-141)

| | |
| --- | --- |
| Must store | SO 0391 header and lines, its link to the quotation, the pending-orders view (ordered − delivered), and the **credit limit check result** at confirmation. |
| Core today | none for the order. The limit is in `fin.debtor_credit_limit`. Exposure can be worked out as Σ(`journal_line.debit − credit`) by `debtor_account_id`, but it can't include open orders because there is no order table. |
| Verdict | **MISSING** |
| Proposal | `tally.sales_order` (as in step 1, `document_kind='order'`, `converted_from_id` = the quotation) + credit snapshot columns on it: `credit_limit_id → fin.debtor_credit_limit`, `exposure_at_check numeric(18,2)`, `credit_check_result CHECK IN ('within','over_warned','over_blocked','overridden')`, `override_by_contact_id`, `override_reason`. Pending = a view: order line qty − Σ delivery_note_line qty. **Owner:** sales. The finalized scope says the credit gate runs on every SO and reads exposure from AR. |
| Posting check | None. |

### Step 3: Advance by NEFT, ₹1,00,000 against SO 0391 (AE-EV-004)

| | |
| --- | --- |
| Must store | Receipt voucher (no., date, branch, bank, narration), a **link to SO 0391**, bill-wise type "Advance", bank allocation (e-Fund Transfer / UTR / instrument date), and maker/checker. |
| Core today | `fin.journal_entry` (`voucher_type`, `source_document_id` with no FK, `source_ref_no`, `narration`, `posted_by_contact_id`) + `fin.journal_line`. No receipt document, no allocation, no bank instrument. |
| Verdict | **PARTLY**. The posting can be stored (only through our 0002). The SO link, the advance reference, the bank allocation and the maker-checker record are missing. Putting "SO 0391" in `journal_entry.source_ref_no` would be a hack: the column means "the voucher number". |
| Proposal | `tally.voucher (voucher_id PK = journal_entry.source_document_id, workspace_id, branch_id, voucher_type_code → tally.voucher_type, voucher_no, voucher_date, stage CHECK IN ('draft','submitted','posted','rejected'), submitted_by_contact_id, decided_by_contact_id, decided_at, journal_entry_id, narration)`: one header for receipt, payment, journal and contra. `tally.bank_allocation (voucher_id, line_no, transaction_type CHECK IN ('e_fund_transfer','cheque','upi','cash','others'), instrument_no/utr, instrument_date, bank_name, amount)`. `tally.bill_allocation (allocation_id, workspace_id, voucher_id or sales_invoice_id, journal_line_no, debtor_account_id, ref_type CHECK IN ('advance','new_ref','agst_ref','on_account'), bill_name, against_sales_invoice_id NULL, sales_order_id NULL → tally.sales_order, amount, side)`. **Owner:** core engine for bill-wise allocation (an AR/AP open-items concern shared with Manoj's vendor side; G29). Note the finalized scope §4.7 says Sales owns "receipt posting and allocation": this must be agreed. The bank instrument belongs to the Banking module. Ours until then. |
| Posting check | Dr HDFC Bank 1,00,000 (`kind='asset'`, `account_type` NULL: core has **no `bank` account_type**) / Cr "Advance from Customers – Ganesh" 1,00,000 (`kind='liability'`, `account_type` NULL). **`voucher_type='receipt'` is rejected by core's CHECK** and only passes with 0002. `SUBLEDGER_MISMATCH` passes because neither line names a customer. **But** the advance can't name Ganesh's `debtor_account_id`: the rule allows a customer only on a `receivable` ledger. So the advance only stays tied to the customer through a per-customer ledger (Tally's way). That puts one row per customer in the global `fin.ledger_account` (no `workspace_id`, see X-7). GST: none (goods), as required. |

### Step 4: Delivery challan and e-way bill (no event)

| | |
| --- | --- |
| Must store | Delivery note against SO 0391 (100 NOS, ship-to, godown), "order shows delivered", **e-way bill no.** (+ date, validity, Part B vehicle/transporter). Periodic: a quantity-only stock movement. Perpetual: Dr COGS / Cr Inventory **at delivery**. |
| Core today | none. Core removed `sales.delivery_challan`/`_line` (history H12, rev 8: "G30 designs its own") and `fin.e_way_bill` (H16, rev 12: Billing's). `inv.stock_lot` is a cost-lot stub: `quantity_left >= 0`, so it can't hold Tally's negative stock (−100), and it has no movement rows. |
| Verdict | **MISSING** |
| Proposal | `tally.delivery_note (delivery_note_id PK, workspace_id, branch_id, debtor_account_id, delivery_note_no, note_date, sales_order_id, ship_to_debtor_location_id → fin.debtor_location, status)` + `tally.delivery_note_line (delivery_note_id, line_no, sales_order_line_id, item_code, quantity, godown_code)`. `tally.e_way_bill (e_way_bill_id PK, workspace_id, ewb_no char(12), ewb_date, valid_until, part_b_vehicle_no, transporter_id, distance_km, delivery_note_id NULL, sales_invoice_id NULL, entered_by_hand bool)`; the UAT allows typed numbers until sandbox credentials exist. Quantity movement: `tally.stock_movement (workspace_id, branch_id, godown_code, item_code, movement_date, quantity signed, source_kind, source_id)`, until the inventory module ships. **Owner:** challan = Stores/Sales (G30); e-way bill = Billing/Taxation (G37, finalized scope §4.13); stock movement = core inventory (S4/T8, G3). |
| Posting check | Periodic: nothing to post, which matches the run. **Perpetual: not representable as specified.** No `voucher_type` for a goods issue (even with 0002; `stock_return` exists only for the reverse). Core also puts the cost lines **on the invoice** (`sales_invoice_line` cost lines, rev 15), not on the challan, so the UAT's "COGS posted at delivery" contradicts core's design. It would have to go in as `journal` (0002), with no link back to the challan. |

### Step 5: Tax invoice SI/26-27/0420 with IRN (AE-EV-001)

| | |
| --- | --- |
| Must store | Header (no., date, due 30 days, customer, branch/GSTIN, place of supply), lines 100 × 5,000 with HSN/rate/GST rate, CGST/SGST, **IRN, Ack no./date, signed QR**, link "created from the challan", no duplicate number, bill-wise New Ref. |
| Core today | `fin.sales_invoice` (`invoice_no`, `invoice_key`, `invoice_date`, `due_date`, `debtor_account_id`, `branch_id`, `inventory_mode='periodic'`, `costing_method` NULL as forced by `sales_invoice_method_only_when_perpetual`, `stage`, maker/checker) + `fin.sales_invoice_line` (`side`, `ledger_account_code` or `debtor_account_id`, `inventory_item_code`, `quantity`, `amount`). Ours: `fin.sales_invoice_line_detail` (`rate`, `hsn_sac`, `gst_rate`, `unit_code`, `discount`). No duplicates: core EXCLUDE `sales_invoice_never_twice` (branch + `invoice_key` + FY). The invoice row itself is the bill (New Ref) with `due_date`. |
| Verdict | **PARTLY**. Missing: (1) IRN/ack/QR (core removed `fin.e_invoice`, rev 12). (2) Any link to the challan or SO. (3) **No copy of the buyer's name, GSTIN, address or place of supply on the invoice.** P&C's rule "keep what you used" says the statutory document copies them, but `fin.sales_invoice` has no such columns, so GSTR-1 would re-read the *current* `debtor_tax_registration`. (4) The detail table has no quantity: qty only exists when `inventory_item_code` is set. Per the core comment that marks a stock line; under periodic, putting the item on the Cr Sales line is allowed by `sales_invoice_line_item_on_a_ledger_line` but goes against the column's documented meaning. |
| Proposal | `tally.e_invoice (sales_invoice_id PK → fin.sales_invoice, irn char(64) UNIQUE, ack_no, ack_date, signed_qr text, status CHECK IN ('generated','cancelled','entered_by_hand'), cancelled_at)`. `tally.sales_invoice_source (sales_invoice_line_id, delivery_note_line_id, sales_order_line_id)`. `tally.sales_invoice_party_copy (sales_invoice_id PK, buyer_legal_name, buyer_gstin, buyer_address_lines, buyer_state_code → fin.gst_state_code, ship_to_address, place_of_supply_state_code, copied_at)`. Add `quantity` to `fin.sales_invoice_line_detail`. **Owner:** IRN and party copy = sales/Billing (G37); the links = sales; the quantity on the line = ours. |
| Posting check | Dr Ganesh 5,90,000 (107010, names debtor) / Cr Sales – Domestic 5,00,000 / Cr Output CGST 45,000 (`account_type='output_cgst'`) / Cr Output SGST 45,000 (`output_sgst`). `voucher_type='sales'` is allowed by core. `sales_invoice_line_side` passes (customer Dr; item line Cr). `SUBLEDGER_MISMATCH` passes. **OK.** |

### Step 6: Advance adjusted (AE-EV-005)

| | |
| --- | --- |
| Must store | Journal Dr Advance – Ganesh / Cr Ganesh, **Agst Ref SI/26-27/0420**, so that the invoice shows ₹4,90,000 due. Link advance ↔ SO ↔ invoice. |
| Core today | `fin.journal_entry` + `fin.journal_line` only. The customer's total balance can be worked out; the **invoice's** open amount can't. |
| Verdict | **PARTLY**. The posting can be stored (with 0002). The allocation, and so "₹4,90,000 due on SI/0420", is missing. |
| Proposal | `tally.voucher` (journal) + `tally.bill_allocation` rows: `ref_type='agst_ref'`, `against_sales_invoice_id` = SI/0420, 1,00,000. Optionally `consumes_allocation_id` pointing at the step-3 'advance' row, so the advance is closed. **Owner:** core engine (G29), as in step 3. |
| Posting check | Dr Advance – Ganesh 1,00,000 (no debtor) / Cr Ganesh 1,00,000 (107010 + debtor). **`voucher_type='journal'` is rejected by core's CHECK** and only passes with 0002. `SUBLEDGER_MISMATCH` passes. |

### Step 7: Print, PDF, email (no event)

| | |
| --- | --- |
| Must store | The client's invoice layout, the generated PDF (or its hash), the email sent (to whom, when, status). |
| Core today | `fin.debtor_account.invoice_delivery_channel`, `invoice_format_note` (free text); recipient address in `pc.contact_point.route_value`. No template, no send log (core gap G31: "the send is not built"). |
| Verdict | **PARTLY** (preferences only; no layout, no record that it was sent). |
| Proposal | `tally.print_layout (workspace_id, voucher_type_code, layout jsonb, effective_from)`. `tally.document_dispatch (dispatch_id, document_kind, document_id, channel, contact_point_id (plain uuid, see C-5), sent_at, file_ref, file_sha256, status, error)`. **Owner:** sales/Billing (G31, G37). |
| Posting check | None. |

### Step 8: Sales return, 5 damaged units: credit note against SI/0420 + goods return note (AE-EV-008)

| | |
| --- | --- |
| Must store | Credit note (own no./date), `against` SI/0420 (no. + date for GSTR-1), reason 01-Sales Return, lines 5 × 5,000 + tax, goods return note (5 NOS, condition damaged), stock comes back. |
| Core today | `fin.sales_invoice` (`document_type='credit_note'`, `against_sales_invoice_id`, `note_reason='return'`, `stock_return_id`, `return_stock_posting`) + lines; `inv.stock_return` (`from_stock_lot_id` **NOT NULL**, `to_stock_lot_id` **NOT NULL**, `unit_cost` **NOT NULL**, `condition IN ('saleable','damaged')`). |
| Verdict | **CLASH (periodic mode)**. `sales_invoice_return_needs_receipt` requires `stock_return_id` when `note_reason='return'`. `inv.stock_return` requires two `inv.stock_lot` rows and a cost, and periodic books have no lots: there is no opening stock, and Tally ran at −100. To insert it you would have to invent lots, which is fabricated data. Trigger `stock_return_not_more_than_sold` also counts only invoice lines that carry `inventory_item_code`; if the periodic invoice doesn't put the item on the Sales line, sold = 0 and you get `RETURN_MORE_THAN_SOLD`. Using `note_reason='price_correction'` to dodge this would misreport the reason and lose "stock comes back". |
| Proposal | A **core** change, because we can't relax a core CHECK: either make `inv.stock_return.from_stock_lot_id`, `to_stock_lot_id` and `unit_cost` nullable when the note's `inventory_mode='periodic'`, or let `stock_return_id` point at a quantity-only return record. The quantity goes to `tally.stock_movement` (+5, quarantine godown) until the inventory module exists. Only for a GSTR-1 reason code that `note_reason` doesn't cover: `tally.note_gst_reason (sales_invoice_id, gstn_reason_code)`. **Owner:** core engine/inventory (G47 says Stores owns `inv.stock_return`; G3). Reason: the CHECK and the NOT NULL columns are core's. |
| Posting check | Dr Sales Returns 25,000 / Dr Output CGST 2,250 / Dr Output SGST 2,250 / Cr Ganesh 29,500 (107010 + debtor). `voucher_type='sales'` is allowed (notes post as 'sales'). `sales_invoice_line_side` passes: customer Cr, and an item on the Dr Sales Returns line is allowed on a credit note. `sales_note_against_invoice` passes: SI/0420 is posted, same debtor and branch, 1-Dec ≥ 2-Nov. **The journal is fine; the blocker is the header and stock-return constraint above.** Under periodic, `return_stock_posting` must still be stamped, even though no stock-back entry is wanted. |

### Step 9: Price escalation, debit note ₹100 × 95 against SI/0420 (AE-EV-010)

| | |
| --- | --- |
| Must store | Debit note (no./date), against SI/0420, value 9,500 + CGST/SGST 855 each, reason price increase. |
| Core today | `fin.sales_invoice` (`document_type='debit_note'`, `note_reason='price_increase'`, `against_sales_invoice_id`) + `fin.sales_invoice_line` + ours `sales_invoice_line_detail` (`rate=100`, `gst_rate=18`, `hsn_sac`). |
| Verdict | **STORABLE NOW**. Caveat: "on 95 units" can only be stored as a quantity by putting `inventory_item_code`+`quantity` on the line, which core means as goods leaving stock. Keep it value-only and add `quantity` to the detail (see step 5). IRN on the note is missing, as in step 5. The UAT doesn't require it for notes. |
| Proposal | none beyond step 5 (`tally.e_invoice` keyed by `sales_invoice_id` serves notes too). |
| Posting check | Dr Ganesh 11,210 / Cr Sales – Domestic 9,500 / Cr Output CGST 855 / Cr Output SGST 855. Customer Dr on a debit note is allowed by the trigger. `voucher_type='sales'`. **OK.** |

### Step 10: Prompt-payment discount ₹10,000, approved by the Sales Manager (AE-EV-009)

| | |
| --- | --- |
| Must store | Financial credit (no GST), against SI/0420 (Tally: Journal, Agst Ref), the **Sales Manager's approval**, and it must **not** show in GSTR-1 CDNR. |
| Core today | Option A: `fin.sales_invoice` `document_type='credit_note'`, `note_reason='goodwill'` (the credit/debit notes doc maps goodwill → Discount Allowed, no GST, s.15(3)). This gets the invoice link and maker-checker, but "goodwill" is the wrong reason for a prompt-payment discount. Option B: `fin.journal_entry` `voucher_type='journal'` (0002), which has no link and no approval. Either way, `decided_by_contact_id` is the Accounts Manager (checker), not the Sales Manager. |
| Verdict | **PARTLY** |
| Proposal | Core: add `note_reason 'prompt_payment_discount'` to `sales_invoice_credit_note_reason_valid` (or confirm 'goodwill' with the CA). Also an explicit `gst_effect CHECK IN ('gst','no_gst')` derived from the reason, so GSTR-1 never has to guess. Ours: `tally.document_approval (document_kind, document_id, approver_role CHECK IN ('sales_manager',…), approver_contact_id, approved_at, limit_amount)`. Allocation: `tally.bill_allocation` agst SI/0420. **Owner:** core engine for the reason list (it's core's CHECK); sales for the business approval (finalized scope §8.3 maker-checker matrix). |
| Posting check | Dr Discount Allowed 10,000 (`kind='expense'`, Indirect Expenses) / Cr Ganesh 10,000 (107010 + debtor). Option A posts as `sales` (core). Option B needs `journal` (0002 only). No GST lines. **OK either way.** |

### Step 11: Balance received by NEFT ₹4,61,710 (AE-EV-049)

| | |
| --- | --- |
| Must store | Receipt, bank allocation (e-Fund Transfer, UTR), **allocated to SI/0420 and the debit note** so that nothing is left open. |
| Core today | `fin.journal_entry`/`journal_line` only. In core the debit note is its **own** `fin.sales_invoice` row (its own bill), whereas Tally put it under Agst Ref SI/26-27/0420. |
| Verdict | **PARTLY** (posting only). |
| Proposal | `tally.voucher` (receipt) + `tally.bank_allocation` + `tally.bill_allocation`. Two rows: against SI/0420 for 4,50,500 (5,90,000 − 1,00,000 − 29,500 − 10,000) and against the debit note for 11,210. Alternatively, treat the note as part of the invoice's bill (by `against_sales_invoice_id`); the owner must choose one rule. **Owner:** core engine (G29); bank instrument with Banking. |
| Posting check | Dr HDFC Bank 4,61,710 / Cr Ganesh 4,61,710 (107010 + debtor). **`voucher_type='receipt'` only passes with 0002.** `SUBLEDGER_MISMATCH` passes. |

### Step 12: Checker review (AE-EV-120)

| | |
| --- | --- |
| Must store / produce | Ganesh ledger nil; trial balance; **GSTR-1: the invoice under B2B, the two notes (steps 8 and 9) under CDNR**, the financial credit (step 10) excluded; the sales register agrees; who reviewed it and when. |
| Core today | Ledger nil: Σ(`journal_line.debit − credit`) where `debtor_account_id` = Ganesh → 5,90,000 + 11,210 − 1,00,000 − 29,500 − 10,000 − 4,61,710 = 0. **This works.** TB: `journal_line` grouped by `ledger_account_code`. **This works.** GSTR-1: invoice no./date/value from `fin.sales_invoice`, rate-wise taxable from ours `sales_invoice_line_detail.gst_rate`, note→original via `against_sales_invoice_id`. **Missing:** buyer GSTIN *as invoiced* and place of supply (step 5), a reliable GST-vs-financial flag on credit notes (step 10), reverse-charge/invoice-type flags, UQC per line (only via `inv.unit.uqc`, ours), and any sign-off record. |
| Verdict | **PARTLY** |
| Proposal | No GSTR-1 table: a view `tally.gstr1_lines` over invoices, notes and the party copy. Section: B2B if a buyer GSTIN was copied and the document is an invoice; CDNR if `document_type IN ('credit_note','debit_note')`, the note has a GST effect and the buyer has a GSTIN; B2CL/B2CS by value and inter-state. `tally.review_signoff (workspace_id, period_from, period_to, report_code, reviewed_by_contact_id, reviewed_at, result, notes)`. **Owner:** GSTR-1 = Taxation engine/Compliance (finalized scope: "Sales Register for GSTR-1 → Taxation Engine"); sign-off = core (G41 event intake / audit trail). |
| Posting check | None. |

---

## 2. Cross-cutting gaps

| # | Gap | What core has | Why it is not enough | Proposal / owner |
| --- | --- | --- | --- | --- |
| X-1 | **Document numbering per GSTIN and FY** | `fin.document_sequence` PK (`workspace_id`,`operated_party_id`,`document_type`), `last_number integer`; ours `tally.voucher_type.prefix`, `number_width` | Company-wide: no `branch_id`, no FY reset. The prefix is a fixed string, so "SI/26-27/" would have to be edited every April. The core comment says the GST number is Billing's and the sequence only gives `internal_ref_no` (SV-nnnn). `sales_invoice_never_twice` protects invoices and notes per branch+FY, but receipts, journals, SOs and DCs have no uniqueness at all. Rule 46: ≤16 chars, unique per FY per GSTIN. | `tally.number_series (workspace_id, branch_id, voucher_type_code, fiscal_year_id, prefix, suffix, next_number, width, numbering CHECK IN ('auto','manual'))`. **Owner: core engine.** The finalized scope §2 says "shared config, not a Sales-only table". |
| X-2 | **Bill-wise outstanding** | `debtor_account.bill_wise_tracking` (flag only); `sales_invoice.due_date` | No allocation table, so there is no open amount per bill, no ageing, no "advance / on account / agst ref". Core gap G29 is open and nobody owns it. | `tally.bill_allocation` (step 3). **Owner: core engine** (the same need exists on Manoj's vendor side), or agree that Sales owns it per scope §4.7. |
| X-3 | **Credit limit check** | `fin.debtor_credit_limit` (dated, `one_current_limit`) | Nothing to check *against* (no SO), exposure can't include open orders, there is no check-result snapshot, and no override/hold log (scope: Credit Hold Log). The UI doesn't capture the limit. | Snapshot columns on `tally.sales_order` (step 2); `tally.credit_hold_log`. **Owner: sales** (it reads the limit from core and outstanding from AR). |
| X-4 | **GSTR-1 B2B/CDNR classification** | invoice + note family, `against_sales_invoice_id`, `note_reason`; ours `line_detail.gst_rate/hsn_sac`, `inv.unit.uqc` | No buyer copy or place of supply on the document. A GST-vs-financial note (goodwill/discount) has to be inferred from `note_reason`. No reverse-charge or e-commerce flags, no IRN. | `tally.sales_invoice_party_copy`, `tally.e_invoice`, the view `tally.gstr1_lines`; core `gst_effect` on notes. **Owner: Taxation/Compliance**, inputs from sales/Billing. |
| X-5 | **Stock movement, periodic vs perpetual** | `inv.stock_lot` (cost lots, `quantity_left >= 0`), `inv.stock_return` (lots NOT NULL); cost lines on the invoice; book setting `inventory_mode` | Periodic: no quantity ledger at all, so "only quantity moves" (step 4) and "stock comes back" (step 8) can't be stored. Negative stock (Tally allows −100) is impossible. The return is blocked (step 8). Perpetual: core posts COGS on the **invoice**, but the UAT posts it at **delivery**, and there is no voucher_type for it. No closing-stock valuation record (core gap G40 / T11). | `tally.stock_movement` (interim); a core change to `inv.stock_return` nullability; agree where perpetual COGS posts (DC vs invoice). **Owner: core engine/inventory (S4/T8, G3, G40).** |
| X-6 | **Maker-checker for non-sales vouchers** | `sales_invoice` has `stage` and maker/checker; `journal_entry` only `posted_by_contact_id` | Receipts and journals post straight to the append-only journal with no draft or approval record, which contradicts maker-checker (`tally.app_user.role` exists but has nothing to act on). `journal_entry.source_document_id` has nothing to point at. | `tally.voucher` header (step 3). **Owner: core engine.** This is core gap G58 (the proposed-entry contract), and decision FW-D5 says to design it before any new capability. |
| X-7 | **Chart of accounts is global** | `fin.ledger_account.account_code` PK, **no `workspace_id`** | Per-customer ledgers such as "Advance from Customers – Ganesh", and every company's ledgers, share one namespace across workspaces. `tally.ledger_profile` has `workspace_id` but references a global code. Acknowledged as GAP-004 in 0003. | Core: `workspace_id` (or the book) on `ledger_account`. **Owner: core engine** (also core gap G28, one chart). |
| X-8 | **Customer advance outside the subledger** | `SUBLEDGER_MISMATCH` (our 0002 version: `account_type='receivable'` ⇔ `debtor_account_id` set) | An advance can't name the customer unless it sits on a receivable ledger, so the customer statement and credit exposure leave out the advance. | Core `account_type 'customer_advance'` that also takes `debtor_account_id` (and the rule updated). **Owner: core engine.** |
| X-9 | **No `bank`/`cash` account_type** | `ledger_account_account_type_valid` list | Bank allocation and BRS can't recognise bank ledgers in core; only `tally.ledger_profile.tally_group_code='BANK'` can. | Add `bank`, `cash` to the CHECK. **Owner: core engine.** |
| X-10 | **IRN / e-way bill** | none (removed rev 12 as Billing's) | Steps 4 and 5 pass criteria. | `tally.e_invoice`, `tally.e_way_bill`. **Owner: sales/Billing + Taxation (G37).** |

---

## 3. Clashes in our 0002 / 0003 with core or P&C

| # | Where | Clash | Severity / fix |
| --- | --- | --- | --- |
| C-1 | 0002 GAP-002 | `ALTER TABLE fin.journal_entry DROP CONSTRAINT journal_entry_voucher_type_valid` + re-add. That **edits a core object**: the brief says core must not be edited, and D-8 says "nothing in 0001 is edited". Core already drops and re-adds this CHECK itself (rev 18 `stock_return`), so its next revision will silently undo ours or collide with it. | High. File it as a core change request (GAP-002) and keep the values aligned with core history H17 (`receipt`,`payment`,`journal`,`credit_note`,`debit_note`). |
| C-2 | 0002 GAP-003 | `fin.check_journal_entry_at_commit` + `fin.journal_is_append_only` rewrite **core-owned** rules (out.sql line 3–4: `fin.check_journal_entry` and the append-only triggers are in the engine migrations). Ours differs: it **lacks** `ACCOUNT_NOT_ON_ITS_LEDGER` and `REVERSAL_NOT_A_MIRROR`; it **adds** `ENTRY_TOO_SHORT` (not one of core's 8); `ENTRY_ACROSS_COMPANIES` checks `workspace_id` only, not `operated_party_id`; line `branch_id` vs entry `branch_id` is not checked; a missing fiscal year gives NULL comparisons, so the entry passes silently. When the engine's real function arrives, both will run. | High. Take core's function verbatim when available; until then mark ours as a stand-in and close the missing rules. |
| C-3 | 0002 GAP-001/005 | `inv.unit`, `inv.item`, `fin.sales_invoice_line_detail` are created **inside core schemas** (`inv`, `fin`). Core T8 (item master, G20) will likely use the same names. There is no FK from core's `sales_invoice_line.inventory_item_code` / `stock_lot.item_code` to `inv.item`, so the master is advisory only. `gst_rate` has no date (G20 wants HSN→rate by date). `line_detail.unit_code` has no FK to `inv.unit`. | Medium. Move to `tally.*`, or get core to adopt the tables. |
| C-4 | 0002 `tally.company` | `display_name`, `mailing_name`, `state_gst_code` copy P&C identity. P&C Proposal 1 says accounting **drops** `name` and reads it from P&C; the GST state comes from `pc.party_identifier` via `fin.branch.gst_identifier_id`. PK `workspace_id` also means one company per workspace, while `pc.operated_party` allows many. | Medium. Keep only Tally-only settings (books_from, gst_enabled) keyed by `operated_party_id`; read names from P&C. |
| C-5 | 0002 `tally.company`, `tally.app_user` | Hard FKs into `pc` (`pc.operated_party`, `pc.contact`). The P&C reading rev 12 says "no FK into pc, no SQL join", and G57 says P&C ships as its own cell and database. Core does the same, so this is consistent with core but against P&C. | Low now, high if P&C moves out. Use plain uuids like P&C asks, or follow core's resolution of G57. |
| C-6 | 0002 `tally.ledger_profile` | `tax_type` ('central','state','integrated') + `type_of_duty` duplicate core `fin.ledger_account.account_type` (`output_cgst`/`output_sgst`/`output_igst`/input_*). That is two sources of truth for the GST head, and they can disagree; there is no CHECK tying them together. | Medium. Derive `tax_type` from `account_type`, or add a cross-check trigger. |
| C-7 | 0003 seeds | Seeds core reference tables that core seeds in its own migrations (out.sql line 4: "seeds" are in the engine migrations). `fin.gst_state_code`: **37 rows vs core's 41**: ours lacks `25`, `28` (legacy), `96` (Other Countries), `99` (Centre Jurisdiction), so legacy-28 GSTINs and exports can't resolve. `fin.ledger_account`: Schedule III groups coded `BS-EL-1a`… break core's 6-digit convention (`account_code` comment: "[group 1][sub-group 2][ledger 3]"). `107010` is named "Trade receivables (Sundry Debtors)" against core's "Trade Receivables – Domestic". `fin.debtor_category`: 1 row vs core's 16. When the engine seeds arrive, the inserts will fail with duplicate keys. | High at merge. Make the seeds idempotent (`ON CONFLICT DO NOTHING`), align codes with the CA's chart (G28), and fill the 4 missing state codes. |
| C-8 | 0003 `setting_definition` | Adds `return_stock_posting`. Core seeds 2 rows (it uses this setting from rev 18 but documents only 2): this may duplicate core's own seed. | Low; make it idempotent. |
| C-9 | 0002 header comments | Name GAP-001…005 "in december_start/06_gaps/", but `06_gaps/` contains **only `_template.md`**. The gaps the migration relies on aren't written down. | Low; write the gap files from the template. |
| C-10 | `tally.voucher_type.document_type` | Free text with no CHECK, and no link to `fin.journal_entry.voucher_type` or `fin.sales_invoice.document_type`. | Low; add a CHECK and map it explicitly. |

## 4. What the scenario needs in schema `tally` (proposed, all ours unless an owner takes it)

`tally.sales_order` + `_line` (steps 1–2, sales) · `tally.delivery_note` + `_line` (4, Stores/Sales) · `tally.e_way_bill` (4, Billing/Taxation) · `tally.e_invoice` (5, Billing) · `tally.sales_invoice_source` (5, sales) · `tally.sales_invoice_party_copy` (5, 12, Billing) · `tally.voucher` (3, 6, 10, 11, core) · `tally.bank_allocation` (3, 11, Banking) · `tally.bill_allocation` (3, 6, 10, 11, core) · `tally.stock_movement` (4, 8, core inventory) · `tally.document_approval` (10, sales) · `tally.print_layout` + `tally.document_dispatch` (7, Billing) · `tally.number_series` (all, core) · view `tally.gstr1_lines` + `tally.review_signoff` (12, Taxation/core).

Changes only core can make: `inv.stock_return` nullability under periodic (step 8) · `note_reason` for a prompt-payment discount and a `gst_effect` on notes (10, 12) · `voucher_type` values (C-1) · `account_type` `bank`/`cash`/`customer_advance` (X-8, X-9) · `workspace_id` on `fin.ledger_account` (X-7) · `quantity` on the line detail if core adopts it.
