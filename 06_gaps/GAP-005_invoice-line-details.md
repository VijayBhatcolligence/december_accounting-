# GAP-005: the invoice line keeps no rate, HSN or GST rate

| | |
| --- | --- |
| Status | Designed (in the Tally maker) |
| Found | 01-Dec-2026, while building the Tally maker on schema rev 19 |
| Blocks | AE-EV-001 printing; GSTR-1 (M4) |
| Core area | Sales (line details socket) |

## What Tally does
A Tally invoice keeps each item's quantity, rate, HSN and tax rate, and prints them.

## What the core can't do
`fin.sales_invoice_line` holds the entry (side, ledger, amount, item, quantity) but not the rate, discount, HSN or GST rate.

## Proposed change
Migration 0002 adds `fin.sales_invoice_line_detail`, 1:1 with the line (framework socket 2, line details).

## How we will know it is closed
The voucher read back shows rate, HSN and GST rate (done in S1).
