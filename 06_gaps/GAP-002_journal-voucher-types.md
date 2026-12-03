# GAP-002: the journal accepts only four voucher types

| | |
| --- | --- |
| Status | Designed (in the Tally maker) |
| Found | 01-Dec-2026, while building the Tally maker on schema rev 19 |
| Blocks | All of M1 (payment, receipt, contra, journal) |
| Core area | Kernel K2 journal |

## What Tally does
Tally records Contra (F4), Payment (F5), Receipt (F6) and Journal (F7) vouchers.

## What the core can't do
`fin.journal_entry.voucher_type` allowed only purchase, opening, sales, stock_return (rev 19).

## Proposed change
Migration 0002 widens the CHECK to add payment, receipt, contra and journal. Credit and debit notes still post as 'sales' (rev 18).

## How we will know it is closed
The first M1 events certified.
