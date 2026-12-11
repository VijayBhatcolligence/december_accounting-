# Backend 1.2 design notes

One note per design decision. A note is a proposal until Bijay answers its question card; **no migration is written before his yes** (brief v3 §2).

| # | Note | Decides | State (11-Dec-2026) |
| --- | --- | --- | --- |
| 000 | [000_open_source_study.md](000_open_source_study.md) | Nothing. The evidence: how Odoo, ERPNext, Tryton, Tally and Aryan's engine model a party's ledger and its bills | Written |
| 001 | [001_party_ledger.md](001_party_ledger.md) | How a party's ledger (customer, vendor, advance) is held in Core Accounting | **Answered by Bijay 11-Dec: C** (Q-15) |
| 002 | [002_bill_wise.md](002_bill_wise.md) | Where bill-wise references and outstanding live (Tally's New Ref / Agst Ref / Advance / On Account) | **Answered by Bijay 11-Dec: Core** (Q-16), subject to 003 |
| 003 | [003_bill_placement.md](003_bill_placement.md) | Whether an invoice's bill belongs to Core or to Sales (Bijay's condition on Q-16) | Recommendation replaced by 003b (Q-22) |
| 003b | [003b_bill_home_by_separation.md](003b_bill_home_by_separation.md) | The bill's home by module separation: a Receivables & Payables context; 1.1 slot or gap | Decided by own (Q-22 delegated); card shown to Bijay |
| 004 | [004_dispatch_eway_fields.md](004_dispatch_eway_fields.md) | Dispatch, consignee, e-way bill and delivery-note print fields: tables by owner (Sales, Inventory, GST compliance, app) | Card drafted, waiting for Bijay (Q-13 answered: proper tables on 1.2) |

Candidates, not written yet: 005 line currency and exchange rate (Scenario C, export in USD; D-COI-06: book and transaction amounts on each line); 006 company key on every Core table (today isolation is one database per company). Q-12 (11-Dec): Backend 1.2 offers a neutral core API; Tally's words live in the app's adapter. Every note follows it.

## Format of a note

1. Problem (facts, numbers, where in today's schema)
2. What Tally does (with source, or "to verify")
3. Options, each with evidence and what it means
4. Choice and why
5. Later cost
6. Migration impact (tables, foreign keys, modules, tests)
7. Draft question card (problem, why, options, recommendation + why)

Rules: no code is copied from the projects studied; facts from them carry the file and branch they were read from. Anything not seen is marked **unverified**.
