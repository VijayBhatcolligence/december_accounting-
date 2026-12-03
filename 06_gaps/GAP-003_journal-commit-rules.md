# GAP-003: the journal's commit rules are not in the schema file

| | |
| --- | --- |
| Status | Designed (in the Tally maker) |
| Found | 01-Dec-2026, while building the Tally maker on schema rev 19 |
| Blocks | Every event that posts |
| Core area | Kernel K2 journal |

## What Tally does
Tally never saves an entry whose debits and credits differ.

## What the core can't do
`out.sql` says the 8 commit rules (`fin.check_journal_entry`) live in the engine repo's migrations, not in the schema file. A database built from `out.sql` alone accepts an unbalanced entry.

## Proposed change
Migration 0002 adds them as a deferred constraint trigger: ENTRY_TOO_SHORT, ENTRY_NOT_BALANCED, POSTED_TO_A_GROUP, SUBLEDGER_MISMATCH, ENTRY_OUTSIDE_ITS_YEAR, FINANCIAL_YEAR_CLOSED, ENTRY_ACROSS_COMPANIES. It also makes the journal append-only (the audit trail). Still missing: REVERSAL_NOT_A_MIRROR, ACCOUNT_NOT_ON_ITS_LEDGER.

## How we will know it is closed
Tested: an unbalanced insert straight into the database is refused at COMMIT; an UPDATE of a journal line is refused.
