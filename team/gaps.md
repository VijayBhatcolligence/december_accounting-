# Open gaps by owner

E = Aryan's engine (Connection A) · P = Shivaprasad's P&C (Connection B). The full write-ups are in the gap report doc and `06_gaps/`. The board reads this table: keep its columns.

| Id | Gap | Owner | Events | Opened | State |
| --- | --- | --- | --- | --- | --- |
| E22 | A credit note opens its own bill (CN number) instead of settling the invoice (Tally: Agst Ref); note ledger choice not proven | Aryan | EV-008, EV-009 | 10-Dec-2026 | open |
| E23 | Cash memo summary: its shape (party Cash, B2C, one per day) | Aryan | EV-007 | 10-Dec-2026 | open |
| E24 | No customer receipt event; a manual journal cannot touch Trade Receivables, so advances, TDS receipts and settlements fail | Aryan | EV-005, EV-069, EV-080 | 10-Dec-2026 | open · check 47ab7f3 (banking) |
| E25 | Export: currency, exchange rate, zero-rated LUT tax code (GST0 is nil) | Aryan | EV-006, EV-080 | 10-Dec-2026 | open |
| E26 | Receipt and Journal: no number series; nowhere for bank allocations | Aryan | EV-004 | 10-Dec-2026 | open |
| P1 | No route to create a customer; no foreign party | Shivaprasad | EV-006, EV-007 | 04-Dec-2026 | open · check 47ab7f3 |
| P3 | GST registration type (Regular, Unregistered/Consumer, Unknown for foreign) | Shivaprasad | EV-006, EV-007 | 04-Dec-2026 | open |
