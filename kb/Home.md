# Home: Tally maker knowledge graph

Generated 2026-12-02 by `python tools/obsidian.py` from the registers. Do not edit kb/ by hand: change the source and re-run.

**Score:** certified 0/149 · in progress 10 · setup ready through screens 11/12

## Start here
- [[00_goal/goal|Goal]] · [[01_framework/framework|Framework]] · [[01_framework/decisions|Decisions]] · [[ARCHITECTURE|Architecture]]
- [[02_events/event_register|Event register]] (generated) · [[06_gaps/README|Gaps]]

## Scenarios (what we prove)
- [[03_tally/walkthroughs/S1_sales_invoice_A1|S1: one sales invoice, in real Tally and in ours]] → events [[kb/events/AE-EV-001|AE-EV-001]]
- [[03_tally/walkthroughs/S2_ganesh_main_scenario|S2: Ganesh Engineering main scenario, in real Tally and in ours]] → events [[kb/events/AE-EV-001|AE-EV-001]], [[kb/events/AE-EV-004|AE-EV-004]], [[kb/events/AE-EV-005|AE-EV-005]], [[kb/events/AE-EV-008|AE-EV-008]], [[kb/events/AE-EV-009|AE-EV-009]], [[kb/events/AE-EV-010|AE-EV-010]], [[kb/events/AE-EV-049|AE-EV-049]], [[kb/events/AE-EV-120|AE-EV-120]], [[kb/events/AE-EV-139|AE-EV-139]], [[kb/events/AE-EV-141|AE-EV-141]]

## Proof: recorded runs (video + log)
- [[05_verification/runs/2026-12-01_S2_tally_run|Run log: Sales UAT main scenario in TallyPrime (1-Dec-2026)]]
- [[05_verification/runs/2026-12-02_S2_app_run|Run log: Sales UAT main scenario in OUR app (2-Dec-2026, dry run before the recording)]]

## Open gaps
- [[06_gaps/GAP-001_no-item-master|GAP-001: the core has no item master]]
- [[06_gaps/GAP-002_journal-voucher-types|GAP-002: the journal accepts only four voucher types]]
- [[06_gaps/GAP-003_journal-commit-rules|GAP-003: the journal's commit rules are not in the schema file]]
- [[06_gaps/GAP-004_one-company-per-database|GAP-004: one company per database; the chart is not per company]]
- [[06_gaps/GAP-005_invoice-line-details|GAP-005: the invoice line keeps no rate, HSN or GST rate]]

## Events in play
- [[kb/events/AE-EV-001|AE-EV-001]] Credit sale of goods within Karnataka · Posts to core
- [[kb/events/AE-EV-004|AE-EV-004]] Advance received from customer against sales order (goods) · To do
- [[kb/events/AE-EV-005|AE-EV-005]] Adjustment of customer advance against final invoice · To do
- [[kb/events/AE-EV-008|AE-EV-008]] Sales return of goods with GST credit note · To do
- [[kb/events/AE-EV-009|AE-EV-009]] Post-sale cash discount (financial credit note without GST) · To do
- [[kb/events/AE-EV-010|AE-EV-010]] Debit note to customer for upward price revision · To do
- [[kb/events/AE-EV-049|AE-EV-049]] Customer receipt directly credited to bank (NEFT) · To do
- [[kb/events/AE-EV-120|AE-EV-120]] GSTR-1 vs sales register reconciliation · To do
- [[kb/events/AE-EV-139|AE-EV-139]] New stock item created - valuation mapping · To do
- [[kb/events/AE-EV-141|AE-EV-141]] Sales order confirmed - filed · To do

## Setup chain
- [[kb/setup/SET-01|SET-01]] Company (name; address; state; PAN; financial year; books beginning) · screen
- [[kb/setup/SET-02|SET-02]] Company GST registration (state; Regular; GSTIN) · screen
- [[kb/setup/SET-03|SET-03]] Book and financial year · screen
- [[kb/setup/SET-04|SET-04]] Voucher numbering: sales SI/26-27/ (UAT SI/26-27/0420) · screen
- [[kb/setup/SET-05|SET-05]] Groups: Sales Accounts; Duties & Taxes; Sundry Debtors · screen
- [[kb/setup/SET-06|SET-06]] Sales ledger (Sales – Domestic; GST applicable; goods) · screen
- [[kb/setup/SET-07|SET-07]] Output CGST and Output SGST ledgers · screen
- [[kb/setup/SET-08|SET-08]] Customer Ganesh Engineering (Regular; GSTIN 29AAPFG7315M1ZQ; Karnataka; bill-wise; 30 days; credit limit 8,00,000) · screen
- [[kb/setup/SET-09|SET-09]] Unit NOS and stock item Hydraulic valve (HSN 8481; GST 18%; 5,000) · screen
- [[kb/setup/SET-10|SET-10]] Sales Returns and Discount Allowed ledgers · screen
- [[kb/setup/SET-11|SET-11]] Credit and debit note numbering CN/26-27/ and DN/26-27/ · todo
- [[kb/setup/SET-12|SET-12]] Accounting periods open for the document dates (Nov and Dec 2026) · screen
