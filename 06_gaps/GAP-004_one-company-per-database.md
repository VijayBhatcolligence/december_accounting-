# GAP-004: one company per database; the chart is not per company

| | |
| --- | --- |
| Status | Open |
| Found | 01-Dec-2026, while building the Tally maker on schema rev 19 |
| Blocks | Multi-company work (Tally keeps many companies); M8 |
| Core area | Kernel K1 chart, tenancy |

## What Tally does
Tally keeps many companies, each with its own chart of accounts.

## What the core can't do
`fin.ledger_account` has no company or workspace key: one chart is shared by everything in the database. The Tally maker therefore keeps one company per database.

## Proposed change
Add `workspace_id` + `operated_party_id` to `fin.ledger_account` (expand → migrate → switch → remove), or one schema per company. To decide with the core's owner.

## Related: P&C draft PR #57 (02-Dec-2026)
The draft "Branches are parties" makes each of our branches an operated party too. If it is approved, `operated_party_id` can name a branch, not only the company. The chart key above must then name the **company's** operated party (one chart per company, branches as tags), or the chart splits per branch. Not approved yet; see decision D-9 and [the P&C doc §7](../docs/parties_contacts/00_pnc_what_we_have.md).

## How we will know it is closed
Two companies in one database, each with its own ledgers and Trial Balance.
