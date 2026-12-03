---
id: AE-EV-010
area: Debit notes and credit notes
status: posts
milestone: "M3 Returns and notes"
tags: [event]
---
# AE-EV-010 · Debit note to customer for upward price revision

**Status:** To do (updated 2026-12-01)

> Our app matches the Tally run of 1-Dec (API test + UI dry run 2-Dec); recorded video pending

## Setup chain
- [[kb/setup/SET-01|SET-01]] Company (name; address; state; PAN; financial year; books beginning) · screen
- [[kb/setup/SET-02|SET-02]] Company GST registration (state; Regular; GSTIN) · screen
- [[kb/setup/SET-03|SET-03]] Book and financial year · screen
- [[kb/setup/SET-05|SET-05]] Groups: Sales Accounts; Duties & Taxes; Sundry Debtors · screen
- [[kb/setup/SET-06|SET-06]] Sales ledger (Sales – Domestic; GST applicable; goods) · screen
- [[kb/setup/SET-07|SET-07]] Output CGST and Output SGST ledgers · screen
- [[kb/setup/SET-08|SET-08]] Customer Ganesh Engineering (Regular; GSTIN 29AAPFG7315M1ZQ; Karnataka; bill-wise; 30 days; credit limit 8,00,000) · screen
- [[kb/setup/SET-09|SET-09]] Unit NOS and stock item Hydraulic valve (HSN 8481; GST 18%; 5,000) · screen
- [[kb/setup/SET-11|SET-11]] Credit and debit note numbering CN/26-27/ and DN/26-27/ · todo
- [[kb/setup/SET-12|SET-12]] Accounting periods open for the document dates (Nov and Dec 2026) · screen

## Proof (runs)
- [[05_verification/runs/2026-12-01_S2_tally_run|Run log: Sales UAT main scenario in TallyPrime (1-Dec-2026)]]

## Scenarios
- [[03_tally/walkthroughs/S2_ganesh_main_scenario|S2: Ganesh Engineering main scenario, in real Tally and in ours]]

## Gaps
- [[06_gaps/GAP-001_no-item-master|GAP-001: the core has no item master]]

## Evidence
- [[05_verification/runs/2026-12-02_S2_app_run.md; server/test/ganesh.e2e.test.ts]]
