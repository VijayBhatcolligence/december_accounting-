# 002 · Bill-wise references and outstanding

Date: 11-Dec-2026 · Author: own (Agent 4) · Task #13 · State: **answered by Bijay 11-Dec-2026: bill-wise moves to Core** (Q-16), subject to the check in [003_bill_placement.md](003_bill_placement.md), which refines §3 B (due date as a dated fact, neutral words, one reference per line as the lean). **Home decided in [003b](003b_bill_home_by_separation.md) (Q-22, delegated to own): a separate Receivables & Payables context, not Core**; "Core" in §3 B and §6 below reads "R&P". Depends on 001 (answered: C).
Evidence: [000_open_source_study.md](000_open_source_study.md) §4.

## 1. Problem

| # | Fact | Where |
| --- | --- | --- |
| 1 | Bills live in `tally.bill_allocation` (the **Tally layer**), yet a bill's outstanding is accounting: what a customer owes on SI/26-27/0420, its due date, ageing | 0004 (GAP-007) |
| 2 | Rule (CLAUDE.md §2, ARCHITECTURE §1): the Tally layer never keeps balances. Outstanding = sum of the rows, so it is a balance | — |
| 3 | Rows are written by the `vouchers` module, not by Core at posting; a bill row and its journal line are not tied (the row names the entry, not the line) | `tally.bill_allocation.journal_entry_id` |
| 4 | Customers only (`debtor_account_id NOT NULL`); vendors' bills have no home | 0004 |
| 5 | No database rule that the rows on a party line add up to the line, or that an Agst Ref names an open bill | 0004 |
| 6 | Events that need it: EV-001 (New Ref 30 days), EV-004 (Advance), EV-005 (Agst Ref adjustment), EV-008 / 009 / 010 (notes against the invoice), receipts (Agst Ref), Scenario B (TDS against the bill) | event register, research rows 3–11 |

## 2. What Tally does

| Point | Tally | Known from |
| --- | --- | --- |
| Rows | `BILLALLOCATIONS.LIST` under the party line: `NAME`, `BILLTYPE` ∈ New Ref, Agst Ref, Advance, On Account; `AMOUNT`; `BILLCREDITPERIOD` | Research A [S8][G1] |
| Open bill | Signed sum of rows with the same party + `NAME` ≠ 0; matched by name, not by a key | Research note 1 [S7][S8] |
| Due date | From `BILLCREDITPERIOD` on the New Ref, counted from the voucher date | Research note 2 [S17][S21] |
| Advance adjusted in the invoice | Two rows on the invoice's party line: Agst Ref (the advance's name) + New Ref (the rest) | Research row 6; the two-row split **to verify** in an export |
| Auto-adjust by due date | Available in receipts | Research row 11 [S20] |
| Agst Ref above the open amount | **Unverified** (to check in Tally) |
| A New Ref reusing an existing name for the same party | **Unverified** (to check in Tally) |
| Bill-wise on a non-party ledger | Tally allows bill-wise on other ledgers in some setups: **unverified**; not needed by any event yet |

## 3. Options

### A. Keep it in the Tally layer (today)
- **Means:** no work now; breaks the Tally-layer rule; other makers (Zoho, Odoo) cannot read outstanding from Core; vendors need a second table there too.

### B. Named references in Core, one row per allocation on a party line (recommended)
`core.bill_allocation(company, journal_line_id, party_id, ledger_account_code, bill_name, kind, amount_signed, bill_date, due_date)`, `kind ∈ {new_ref, agst_ref, advance, on_account}`. Written **only by Core**, in the same transaction as the line. Append-only (a cancel = the reversal's own rows).
- Database rules: (1) on a party line whose party ledger is bill-wise, Σ rows = the line's signed amount (deferred, like Dr = Cr); (2) `new_ref` / `advance` name once per (company, party, ledger); (3) `agst_ref` names an existing reference of the same party and ledger; (4) due date only on `new_ref`.
- Outstanding: a view, Σ by (company, party, ledger, bill_name); nothing stored twice.
- **Evidence:** Tally's own shape (research A); ERPNext's `Payment Ledger Entry` (party, against_voucher, amount, due_date, `delinked`); Aryan's `line_fact` + `receipt_allocation` + `clears_bill`.
- **Means:** Tally's Bills Receivable / Payable come straight from Core; one table for customers and vendors; the Tally layer keeps only the words (New Ref …) it shows.

### C. Line-to-line matching (Odoo, Tryton)
A match table linking a debit line to a credit line with an amount; names derived.
- **Evidence:** `account.partial.reconcile` (Odoo), `account.move.reconciliation` (Tryton).
- **Means:** strong for bank reconciliation; but Tally's Advance and On Account (money before a bill exists) and its by-name matching must be rebuilt on top, so Tally parity is indirect.

### D. Aryan's shape (one bill reference on each party line, in Core)
*Wording corrected 11-Dec-2026 after OA-7 and a read of `f98e5ac`. The first text said that settlement sits in Banking, that credit notes and journals need a second path, and that Core owns half the bill. That was wrong.*
- **Evidence:**
  - In Aryan's engine Core owns the whole bill: `line_fact` (reference, dates) beside the opening line, open items by (party, account, reference), and the `clears_bill` check.
  - Credit and debit notes settle the invoice through `original_invoice_no` (from 10-Dec).
  - Banking only proposes lines (allocations; `excess_as` = Tally's Advance / On Account).
- **Means:** the same placement as B (Core). The difference is the shape: one reference per party line, so a Tally line that settles three bills becomes three lines. There is no Σ-rows trigger. Balances and open items are the same as B. See 003 §6.

## 4. Choice and why

**B.** It is how Tally itself stores bills, so certification is direct; it puts outstanding in Core where Schedule III ageing will read it (Schedule III ageing of trade receivables / payables: paragraph **to cite**, unverified here); one table serves customers and vendors (note 001); the database refuses a party line whose bills do not add up, as it refuses an unbalanced entry.

CA's view: *"Every invoice opens a bill under the customer's name; every receipt, note or adjustment settles one by name. What is open is the sum, and the sum of all bills equals the customer's ledger."*

## 5. Later cost

| Item | Cost |
| --- | --- |
| Auto-adjust by due date (receipts) | A service that proposes rows; no table change |
| Bank reconciliation | A different matching (bank line ↔ statement); not this table |
| Foreign currency bills (Scenario C) | Amount in bill currency + rate: with note 003 |
| Over-allocation, duplicate names | Rules wait for the two Tally checks above; built as Tally behaves |

## 6. Migration impact (after Bijay's yes on 001 and 002)

| Area | Change |
| --- | --- |
| Tables | New `core.bill_allocation`; `tally.bill_allocation` becomes a read view over it, then is retired (no delete without Bijay's yes) |
| Rows | Existing `tally.bill_allocation` rows copied with their line found by (entry, party line) |
| Triggers | One deferred trigger (Σ rows = line), beside `check_journal_entry_at_commit` |
| Modules | `vouchers`, `sales`, `reports` stop writing / reading the Tally table; Core's posting service takes the rows with the lines |
| Tests | Event 001 New Ref 30 days; EV-004 Advance then Agst Ref; credit note Agst Ref; a line whose rows do not add up is refused; a vendor bill |

## 7. Draft question card (for the lead → `team/questions.json`)

- **from:** own · **event:** Backend 1.2 design (EV-001, EV-004, EV-005, EV-008…010, receipts) · **kind:** Decide
- **title:** Backend 1.2: where do bill-wise references (New Ref, Agst Ref, Advance, On Account) and outstanding live?
- **problem:** Our bills table sits in the Tally layer, which by our own rule may not hold balances, yet a bill's outstanding is a balance. It covers customers only, is written outside Core, and the database does not check that a party line's bills add up to the line.
- **why:** Event 001 opens a bill (30 days); EV-004 to EV-010 and every receipt settle bills. Tally's Bills Receivable must match ours to certify.
- **options:**
  - **A · Leave it in the Tally layer.** No work now; breaks the rule; vendors need another table; other makers cannot see outstanding.
  - **B · Move it to Core, named as Tally names bills.** One row per allocation on a party line, written with the line, checked by the database; outstanding is a sum. Same shape as Tally and ERPNext.
  - **C · Match lines to lines (Odoo, Tryton style).** Good for bank matching; Tally's advances and by-name bills must be rebuilt on top.
  - **D · Like Aryan's engine.** Bills also in Core, but one bill reference per line: a receipt that settles three bills is three lines. Same balances; no extra check table. *(Wording corrected 11-Dec; see 003.)*
- **recommend:** B
- **recommendWhy:** It is Tally's own storage, so the proof is direct; outstanding sits with the books; one table for customers and vendors; the database refuses bills that do not add up.
