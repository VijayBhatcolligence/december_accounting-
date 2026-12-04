# Event 002 · one invoice with goods and a service · Tally maker app

4 December 2026 · Bijay (Tally maker app) for the Accounting Engine (Aryan) · sample data only

Your ask (DM, 4 Dec, and `12-04-message-mixed-invoice-check.md` in the group): one sales voucher to Ganesh Engineering with
100 valves at ₹5,000 and installation ₹20,000; valves to the Sales ledger, installation to a Service Income – Installation
ledger. Does Tally credit each to its own ledger? Can one voucher carry two GST rates?

## What we did in the real TallyPrime (company UAT Valves Private Limited, date 2-Dec-26)

1. Made one ledger: **Service Income – Installation**, under Sales Accounts, GST applicable, SAC 9987, 18 %, type of
   supply Services (`screens/tally/setup_01_service_ledger.jpg`).
2. Posted **Sales SI/26-27/0421** in Item Invoice mode: Hydraulic Valve 100 NOS @ 5,000 (Sales – Domestic), then, below the
   items, the ledger Service Income – Installation 20,000; Tally worked out Output CGST and Output SGST
   (`invoice_01` … `invoice_08`).
3. Day Book after saving (`after_01_daybook_detailed.jpg`):

| Ledger | Dr | Cr |
|---|---:|---:|
| Ganesh Engineering | 6,13,600.00 | |
| Sales – Domestic | | 5,00,000.00 |
| Service Income – Installation | | 20,000.00 |
| Output CGST | | 46,800.00 |
| Output SGST | | 46,800.00 |

4. Two-rate check (`check_01` … `check_04`): a second ledger at 12 % on the same voucher, saved as Optional so the books were
   not touched, then deleted. Nothing of it is left in the company.

## Answers

1. **Does Tally credit each to its own ledger?** Yes. The goods go to the Sales ledger of the item lines; a ledger typed
   below the items gets its own Cr line. Two item lines on the *same* sales ledger give **one** Cr line for that ledger
   (`check_03`).
2. **Two GST rates on one voucher?** Yes. Each line keeps its own rate (18 % valves and installation, 12 % in the check),
   but Tally posts **one** Output CGST and **one** Output SGST line for the whole voucher, not one per rate (`check_01`, `check_03`).
   The rate-wise split is kept on the lines (HSN/SAC summary), not in the ledgers.
3. **Number:** Tally gave SI/26-27/0421 itself (Automatic), the next after 0420.
4. **The service line has no quantity or unit:** only ledger, amount, SAC and GST rate.

## The entry our app sends (`event.json`, common form v0.1)

Five lines, exactly as Tally's Day Book. `taxable_value` 5,20,000 (both lines), CGST 46,800, SGST 46,800, total 6,13,600.
The service line's SAC and rate are in `app_extras.sales.ledger_lines`; the item in `app_extras.sales.items`.
`approved_by` is null (Tally has no approval step). `source_key` is our record's UUID from the test run.

## Our app does the same

Sales voucher → "Ledger below the items" (+ Ledger line): pick the ledger, type the amount; the server works out the tax and
the entry. Same Day Book, same journal. Two items on one ledger → one line; two rates → one CGST and one SGST line.
Proven by `app/server/test/event002_003.e2e.test.ts` (all 52 tests pass).

**Not yet as Tally (on our list):** a Round Off or discount ledger with a (-) amount below the items, and ledgers set to
"include in assessable value" (freight, packing). Neither is in this event.
