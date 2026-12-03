# GAP-001: the core has no item master

| | |
| --- | --- |
| Status | Designed (in the Tally maker) |
| Found | 01-Dec-2026, while building the Tally maker on schema rev 19 |
| Blocks | AE-EV-001, AE-EV-010, all of M6 |
| Core area | Inventory (C09) |

## What Tally does
Tally creates units and stock items as masters (Create > Unit; Create > Stock Item: unit, GST applicability, HSN, rate).

## What the core can't do
Items lived in code (`catalogue.ts`, gap G20 / T8). The core had only `inv.stock_lot`, which names an item by text with no master behind it.

## Proposed change
Migration 0002 adds `inv.unit` and `inv.item` (workspace key, HSN digits, allowed GST rates). Next: a foreign key from `inv.stock_lot.item_code` and `fin.sales_invoice_line.inventory_item_code` once the AE app's items are moved in (expand → migrate → switch → remove).

## How we will know it is closed
S1 re-run: the item is created through the screen; sales lines name it.
