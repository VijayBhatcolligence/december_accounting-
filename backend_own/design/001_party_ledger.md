# 001 · The party's ledger in Core Accounting

Date: 11-Dec-2026 · Author: own (Agent 4) · Task #13 · State: **answered by Bijay 11-Dec-2026: option C** (Q-15, `team/decisions.md`). No migration written yet; the build is a later task.
Evidence: [000_open_source_study.md](000_open_source_study.md). Related open questions: Q-07 (owner of credit period, ship-to), Q-08 (EV-004 advance ledger).

> **Answer (11-Dec-2026):** Q-15 = C, control ledgers in the chart and the party named on each line (customers, vendors, advances). Also Q-12: Backend 1.2 offers a neutral core API, so the Tally names in §3 C ("Tally layer") are kept by the app's adapter. Whether `tally.party_ledger_profile` stays in Backend 1.2 or moves to the app is settled with the Q-12 build. Knowledge-base note (OA-13): a party-account model close to option B was proposed in the 10-Dec meeting (M-10Dec-10). It was not agreed; the written model (D-COI-04) matches C.

## 1. Problem

Brief v3 §2: everything that changes the books is changed by Core only; party data stays in P&C; "the party's ledger is an accounting record in Core that links to the P&C party. Debtor and creditor accounts separate, or one party-account model: Agent 4 decides by design note."

Today (rev 19 + Tally layer, read from `backend_own/src/db/migrations/`):

| # | Fact | Where |
| --- | --- | --- |
| 1 | The customer's account is `fin.debtor_account`, **42 columns**: 13 accounting (control ledger, currency, bill-wise, blocked …) mixed with **28 sales terms** (credit days, LUT, TCS, e-invoice, PO rule …) and 1 display name | 0001 |
| 2 | Sales owns it (ARCHITECTURE §2), so Core's journal depends on a Sales table | ARCHITECTURE.md |
| 3 | **12 foreign keys** point at it: 8 in 0001 (`debtor_tax_registration`, `debtor_location`, `debtor_credit_limit`, `debtor_account_history`, `journal_line`, `sales_invoice`, `sales_invoice_line`, `inv.stock_return`) and 4 in the Tally layer (`tally.voucher`, `tally.voucher_line`, `tally.bill_allocation`, `tally.customer_profile`) | 0001, 0004, 0005 |
| 4 | `fin.journal_line.creditor_account_id` exists **with no table and no foreign key**: the vendor side was never built | 0001 line 481 |
| 5 | The two-way sub-ledger rule covers **receivables only**; a payable line may post without a party | 0002 `SUBLEDGER_MISMATCH` |
| 6 | One receivable control ledger is seeded: `107010 Trade receivables (Sundry Debtors)`. No advance-from-customer control, no payable control with a party rule | 0003 |
| 7 | EV-004 (advance): the S2 Tally run used a separate ledger "Advance From Customers – Ganesh"; our app made a plain ledger with no party link (Q-08) | Q-08, research row 3′ |
| 8 | `fin.ledger_account` has no company column; isolation is one database per company | 0001 |

The question: what row in Core is "Ganesh's ledger", for a customer, a vendor, an advance, and a party that is both?

## 2. What Tally does

| Point | Tally | Known from |
| --- | --- | --- |
| A party is a ledger | Created under Sundry Debtors (or Creditors); name, mailing name, address, state, PAN, GST registration, place of supply | Research B "Customer" [S8][S10][G1] |
| Bill-wise flag | "Maintain balances bill-by-bill" on the ledger; tag `ISBILLWISEON` | Tag **to verify** |
| Credit period | Default credit period on the ledger (`BILLCREDITPERIOD`); "Check for credit days during voucher entry" | [G1]; our 0005 `tally.customer_profile` |
| Credit limit | A ledger field; TallyPrime option name **to verify** | Research B [S17] |
| Advance | Either a Bill-wise `Advance` row on the party's own ledger (Tally's way) or a separate ledger (the S2 run's way) | Research rows 3 and 3′ |
| Balance | One balance per ledger, Dr or Cr | Tally reports |
| Both customer and vendor | One ledger, one group. Whether a Sundry Debtors ledger can be picked in a purchase voucher: **unverified** (check V-new for the analyst) | — |

## 3. Options

### A. Two twin accounts (rev 19 as planned)
`fin.debtor_account` (exists) + a new `fin.creditor_account` twin; the line keeps two nullable ids.
- **Evidence:** rev 19's own plan ("the twin of fin.creditor_account"); no studied system does this (000 §1).
- **Means:** Purchase builds a ~42-column twin; every party report unions two tables; a party that buys and sells has two accounts and two ids; an advance from a customer sits on a liability ledger, but `debtor_account` names one receivable ledger, so EV-004 needs a third kind or a workaround; sales terms stay inside the accounting row (Core keeps depending on Sales).

### B. One party account per company, party **and control ledger**
`core.party_account(company, party_id, control_ledger)`; the line names `party_account_id`.
- **Evidence:** close to Tally (one "ledger" per party per head); not used by the studied systems.
- **Means:** one table for both sides; Ganesh gets one row per control ledger he touches (receivables, advances, payables); a new control ledger creates rows; the line's party id is ours, not P&C's, so Backend 1.1 (which sends a P&C party id) needs a translation in the adapter.

### C. Control ledger + P&C party id on the line; one thin party row per company (recommended)
- **Core** owns `core.party_ledger` (one row per company × P&C party): default receivable control, default payable control, bill-wise on/off, ledger currency, posting blocked, opened / closed, version, audit. **13 of the 42** `debtor_account` columns.
- **Core** journal line: `ledger_account_code` + `party_id` (replaces `debtor_account_id` and `creditor_account_id`), with a composite foreign key (company, party) → `core.party_ledger`. The chart's ledger gets `subledger ∈ {none, party}`; database rule **party set ⇔ ledger.subledger = party**, both ways, for every control ledger (receivable, payable, advance from customer, advance to vendor, security deposit …).
- **Sales** owns `sales.customer_terms` (the **28** sales columns: credit days, payment terms, credit limit, LUT, TCS, e-invoice, PO rule, delivery channel, category …). **Purchase** gets `purchase.vendor_terms` when a purchase event needs it. Both read the party ledger through Core's API.
- **Tally layer** keeps the ledger as Tally shows it: `tally.party_ledger_profile` (Tally name, alias, group Sundry Debtors / Creditors, "check credit days") → **1** column (`account_name`) moves here. A Tally ledger maps to exactly one (party, control ledger) pair, so "Advance From Customers – Ganesh" = Tally name over (Advances from customers, Ganesh): Q-08 option A, with no new accounting.
- **Evidence:** Odoo (`property_account_receivable_id` / `_payable_id`, company-dependent), ERPNext (`Party Account`: company, account, advance_account), Tryton (`party.party.account` + `party_required` two-way check), Aryan's engine (`subledger_type = 'party'`, `subledger_party_id`). 000 §1–3.
- **Means:** one model for every party and every control ledger; the line carries the same P&C party id Backend 1.1 uses, so the app's two adapters speak the same key; a party's balance on a ledger = Σ lines by (company, ledger, party); Tally's ledger balance for a party = the same sum for its mapped pair, so certification compares like with like.

### D. One chart ledger per party (Tally literal)
Each customer is a `fin.ledger_account` row under a Sundry Debtors group.
- **Evidence:** Tally only. Breaks CLAUDE.md §2: core follows accounting, not Tally's shape; Zoho / Odoo / QuickBooks makers need a control account.
- **Means:** the chart grows per party; no sub-ledger; party identity copied into the chart. Rejected.

## 4. Choice and why

**C.** It is the design all three open-source systems and Aryan's engine share; it puts every book-changing row in Core and every commercial term in its own context (brief §2); it fixes facts 4, 5 and 7 in one move; it keeps the P&C party id as the one key across both backends; and the Tally screen stays identical through the Tally layer.

How the CA would hear it: *"Trade receivables, trade payables and customer advances are each one ledger in the books. Each customer or vendor is a sub-ledger under them, so the control ledger always equals the sum of its parties. Tally's 'Ganesh' ledger is the screen's name for Ganesh's part of Trade receivables."*

## 5. Later cost

| Item | Cost |
| --- | --- |
| Schedule III: a debtor in credit (advance on the same ledger) | Reclassification is a report rule (show credit balances as a liability), not a posting. Needed for Schedule III, not for Tally parity |
| Party types beyond customer / vendor (employee, director loan) | None: any P&C party can have a party ledger; a new control ledger is a chart row |
| Line currency (Scenario C, USD) | Separate note 003 (candidate); `party_ledger.currency_code` is the hook. ERPNext fixes a party's account currency once entries exist: we would follow that |
| Reports | A party balance query joins `journal_line` on (company, party); index (company, party, ledger) needed |
| P&C link | `party_ledger.party_id` is validated through the P&C service when the row is created; within Backend 1.2 a database foreign key to `pc.party` is a choice (same database, our own P&C), listed for the reviewer, not assumed |

## 6. Migration impact (only after Bijay's yes; a new file `0014`, applied migrations are never edited)

| Area | Change |
| --- | --- |
| Tables new | `core.party_ledger`, `sales.customer_terms`, `tally.party_ledger_profile` (schema names to agree; today Core and Sales share `fin`) |
| Tables changed | `fin.ledger_account` + `subledger`; `fin.journal_line` + `party_id`, − `debtor_account_id`, − `creditor_account_id`; trigger `check_journal_entry_at_commit` rule rewritten for every party ledger |
| Foreign keys moved | 12 (fact 3): the 4 accounting ones (`journal_line`, `tally.bill_allocation`, `tally.voucher`, `tally.voucher_line`) to `party_ledger`; `sales_invoice(_line)`, `stock_return` to `party_ledger`; the 4 sales ones (`debtor_tax_registration`, `debtor_location`, `debtor_credit_limit`, `debtor_account_history`) to `customer_terms` |
| Append-only journal | `journal_line` refuses UPDATE. On a database with posted entries the migration must add `party_id`, fill it from `debtor_account.party_id`, inside one transaction with the append-only trigger suspended. **Needs Bijay's yes separately.** `tally_own` today holds only the restore; whether it holds entries Bijay keeps: **unverified** (cluster was stopped at writing) |
| Modules | 10 files read `debtor_account` today (chart, engine ×2, inspect, journal, parties, reports, sales, vouchers ×2). Core gets one posting service and one party-ledger service (fixes crossing C-1 for this table) |
| Tests | 67 today; party tests rewritten; new: payable line without a party is refused; advance on the advance control ledger with Ganesh; one party on receivables and payables |

## 7. Draft question card (for the lead → `team/questions.json`)

- **from:** own · **event:** Backend 1.2 design (EV-001, EV-004, all party events) · **kind:** Decide
- **title:** Backend 1.2: how is a customer's or vendor's ledger kept in our books?
- **problem:** Today a customer's account is one 42-column table owned by Sales that mixes the accounting (which control ledger, bill-wise, blocked) with 28 sales terms (credit days, LUT, TCS …). The vendor side has a column on the journal line but no table, and a payable can post without naming a vendor. EV-004's advance has no party link at all. Odoo, ERPNext, Tryton and Aryan's engine all keep one control ledger (Trade receivables, Trade payables, Advances) and name the party on each line.
- **why:** Every customer and vendor event posts to a party. The shape must be settled before Event 001 is rebuilt on Backend 1.2; changing it later means moving 12 links and posted entries.
- **options:**
  - **A · Keep separate customer and vendor accounts (rev 19 plan).** Build a vendor twin of the 42-column table. Least change now; two tables for every party report; an advance still has no home; sales terms stay inside the accounting.
  - **B · One account per party per control ledger.** One table for both sides, but Ganesh gets a row per ledger he touches, and our key differs from the P&C party id Aryan's engine uses.
  - **C · Control ledgers in the chart, the party named on each line, one small party row per company.** Accounting settings (13 columns) in Core; sales terms (28) in Sales; Tally's ledger name in the Tally layer. Same shape as the three open-source systems and Aryan's engine; fixes the vendor and advance gaps.
  - **D · A chart ledger per party, as Tally shows it.** Rejected: puts Tally's shape in the core.
- **recommend:** C
- **recommendWhy:** One model for customers, vendors and advances; Core alone changes the books; the same P&C party id on both backends; Tally's screen unchanged (Tally names sit in the Tally layer, which also answers Q-08 with option A).
