# Tally concept → core concept

What each Tally idea becomes in the core, and what the Tally layer keeps for itself. **Core** = generic, shared with the other makers. **Tally layer** = only Tally-only settings, keyed by core ids, never money.

| Tally concept | Core concept | Tally layer keeps | Milestone | Status |
| --- | --- | --- | --- | --- |
| Company | Operated company: a P&C party + its book | Features chosen in F11 | M0 | Depends on P&C `m2-tally` p01. P&C draft PR #57: each of our branches also becomes an operated party (see note) |
| Financial year, books beginning | Book + periods | — | M0 | |
| Group (28 predefined + user groups) | Chart node, mapped to a Schedule III head | Name, alias, parent, "behaves like sub-ledger", nett balances flags | M0 | |
| Ledger | Ledger | Tally-only options (e.g. inventory values affected) | M0 | |
| Ledger under Sundry Debtors / Creditors | Ledger + party account (P&C party) | Bill-wise on/off setting | M0 | Depends on P&C `m2-tally` p02. P&C draft PR #57: each outlet is its own party (see note) |
| Opening balance | An opening-balance entry | — | M0 | The library has no event for it: **gap to raise** |
| Bill-wise details (new ref / agst ref / advance / on account) | Open items (capability C04) | — | M1–M2 | Check core |
| Cost centre / cost category | (none yet) | — | later | Likely a gap |
| Voucher type (Sales, Payment …) and its numbering | Voucher kind + number series | Type settings, F-key, print options | M1 | |
| Voucher | Voucher + journal lines | Nothing: read back from the core | M1 | |
| GST on item / ledger (rate, HSN) | Tax lines on the voucher (amounts only) | The master's GST fields, so entry auto-fills like Tally | M2 | No tax intelligence (M-D3) |
| Stock item, unit, godown | Inventory capability (item, location, valuation) | Tally-only item options | M6 | P&C draft PR #57: a godown is a place (location), not a party |
| Day Book, Ledger, Trial Balance, P&L, Balance Sheet | Read views over the journal | Tally's layout | M1+ | |
| Memorandum, optional vouchers | Not posted | Kept as drafts | later | |

Every row that ends in "gap" gets a ticket in `06_gaps/` before its milestone starts.

**P&C draft "Branches are parties" (PR #57, 02-Dec-2026, not approved).** Every branch we transact with is a party (organization), linked to its company by "branch of"; two outlets may share a GSTIN (warn, never block); each of our own branches is an operated party; a godown stays a location. Nothing changes here until P&C updates its model. Effects and the open question: [the P&C doc §7](../../docs/parties_contacts/00_pnc_what_we_have.md) and decision D-9.

