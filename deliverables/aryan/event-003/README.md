# Event 003 · sales return with a credit note · Tally maker app

4 December 2026 · Bijay (Tally maker app) for the Accounting Engine (Aryan) · sample data only

Your ask: Ganesh returns 5 valves (₹25,000 + GST) against SI/26-27/0420 of 2 Dec. Does the credit note link the original
invoice number and date? Which ledger does it debit (Sales or Sales Returns)? Does stock come back on the same voucher?

## What we did in the real TallyPrime (company UAT Valves Private Limited, date 2-Dec-26)

Posted **Credit Note 1** (Alt+F6) to Ganesh Engineering, Hydraulic Valve 5 NOS @ 5,000 (`screens/tally/cn_01` … `cn_11`).

Day Book (`after_01_daybook_detailed.jpg`):

| Ledger | Dr | Cr |
|---|---:|---:|
| Sales – Domestic | 25,000.00 | |
| Output CGST | 2,250.00 | |
| Output SGST | 2,250.00 | |
| Ganesh Engineering | | 29,500.00 |

## Answers

1. **Original invoice number and date: yes.** The credit note has *Original Invoice No.* and *Date* fields (in Receipt /
   statutory details), filled as SI/26-27/0420, 2-Dec-26 (`cn_02`, `cn_03`). The **reason** is picked from GST's list:
   "01-Sales Return" (`cn_08`, `cn_09`).
2. **Which ledger is debited: the one the user picks.** Tally lists the Sales Accounts ledgers (`cn_05`). A new company has no
   Sales Returns ledger, so we picked **Sales – Domestic**. A company that wants a separate one creates "Sales Returns" under
   Sales Accounts and picks it; Tally does not decide. So the rule should let the user pick any ledger under Sales Accounts.
3. **Stock comes back on the same voucher: yes.** The item lines of the credit note bring the 5 NOS back; there is no separate
   stock voucher. Stock Item Vouchers shows Credit Note 1 as **(-)5 NOS, (-)25,000.00 outward** (`after_02`). Tally showed a
   negative-stock warning while typing because of the 0421 run (`cn_06`); it is a warning only.
4. **The bill:** Bill-wise details go **Agst Ref SI/26-27/0420** (`cn_10`); Bills Receivable then shows 0420 pending
   **5,60,500** (5,90,000 − 29,500) and 0421 6,13,600 (`after_03`). Trial Balance 11,74,100 each side (`after_04`).

## For the engine

- A credit note entry would carry: the original invoice (`source_refs` → the invoice's source_key, no. and date), the reason
  code, the returns ledger the user picked, the tax reversal (CGST/SGST Dr), the party Cr against the original bill, and the
  items (quantity back to stock) in `app_extras`.
- We have **not** built the engine entry for a credit note yet: we need your event type and shape (e.g. `credit_note_approved`).
  Until then our app posts it in its own books only.

## Our app does the same

Credit Note screen: original invoice no. and date, reason (01-Sales Return …), ledger picked from Sales Accounts, items back
to stock on the same voucher, bill Agst Ref the original invoice. Day Book shows "Credit Note 1"; new **Stock Item Vouchers**
report shows (-)5 outward; pending bills and Trial Balance match Tally. Proven by `app/server/test/event002_003.e2e.test.ts`.
