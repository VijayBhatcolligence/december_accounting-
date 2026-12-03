# S2: Ganesh Engineering main scenario, in real Tally and in ours

**Source:** [Sales UAT: Tally, Zoho Books, Odoo and QuickBooks styles](../../reference/shared_by_swasthik/Sales_UAT_Tally_Zoho_Odoo_QuickBooks.md), Swasthik, 1-Dec-2026. That document wins over this one. It replaces specimen A1 ([S1](S1_sales_invoice_A1.md)) as the scenario we record.

Developer 1 (Tally style) runs the main scenario: one customer, 12 steps, 9 events. The postings must match the UAT table, and Ganesh's ledger must close at nil.

## Data

### From the UAT (do not change)

| Item | Value |
| --- | --- |
| Our client | Bengaluru manufacturer, Karnataka GSTIN |
| Customer | Ganesh Engineering, Bengaluru, registered, 30-day credit, credit limit ₹8,00,000 |
| Item | Hydraulic valve, HSN 8481, GST 18%, ₹5,000 per unit |
| Bank | HDFC current account |
| Documents | SO 0391; tax invoice SI/26-27/0420 |
| Inventory | Run once periodic (Tally's way, and our book today) and once perpetual (later) |

### Extras we chose (not in the UAT; only so the screens can be filled)

| Item | Value | Why |
| --- | --- | --- |
| Company name | Sahyadri Hydraulics Pvt Ltd, Plot 18, Peenya Industrial Area, Bengaluru 560058 | The UAT names no company |
| Company PAN / GSTIN | AABCS4821K / 29AABCS4821K1Z5 | Made up, with a valid check digit so Tally does not warn |
| Customer PAN / GSTIN | AAPFG7315M / 29AAPFG7315M1ZQ (a firm) | Made up, valid check digit |
| Customer address | 12, 3rd Main, Rajajinagar Industrial Estate, Bengaluru 560044 | Made up |
| Unit | NOS | Valves are counted |
| Dates | 1-Nov-2026 to 2-Dec-2026, only the 1st, 2nd or 31st of a month | TallyPrime Educational mode accepts only those days |
| Ledger "Advance from Customers – Ganesh" | Under Current Liabilities | The UAT posts the advance to this ledger |

## Steps and expected postings

| # | Step | Event | Date | In TallyPrime | Posting (UAT) | In our app today |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Create customer and item | AE-EV-139 + party approval | 1-Nov | Ledger Ganesh Engineering under Sundry Debtors with GST details; Unit NOS; Stock Item Hydraulic valve | None | ✓ Ledger under Sundry Debtors → Accounts Manager approves; Unit; Stock Item |
| 1 | Quotation | – | 1-Nov | Sales Order printed with the title "Quotation" | None | Not built |
| 2 | Sales order SO 0391 | AE-EV-141 | 1-Nov | Sales Order voucher (F11: order processing on) | None | Not built |
| 3 | Advance by NEFT | AE-EV-004 | 1-Nov | Receipt: HDFC Bank → Advance from Customers – Ganesh | Dr HDFC Bank 1,00,000; Cr Advance from Customers – Ganesh 1,00,000 | Not built |
| 4 | Delivery challan and e-way bill | – | 2-Nov | Delivery Note against SO 0391 | None (periodic) | Not built |
| 5 | Tax invoice SI/26-27/0420 | AE-EV-001 | 2-Nov | Sales voucher against the Delivery Note, 100 × 5,000, CGST + SGST | Dr Ganesh 5,90,000; Cr Sales – Domestic 5,00,000; Cr Output CGST 45,000; Cr Output SGST 45,000 | ✓ F8 → Accounts Manager approves → posted |
| 6 | Advance adjusted | AE-EV-005 | 2-Nov | Journal: Dr Advance from Customers – Ganesh, Cr Ganesh (Agst Ref SI/26-27/0420) | Dr Advance – Ganesh 1,00,000; Cr Ganesh 1,00,000 | Not built |
| 7 | Print, PDF, email | – | – | Print preview of the invoice | None | Not built |
| 8 | Sales return, 5 units | AE-EV-008 | 1-Dec | Credit Note against SI/26-27/0420 | Dr Sales Returns 25,000; Dr Output CGST 2,250; Dr Output SGST 2,250; Cr Ganesh 29,500 | Not built |
| 9 | Price escalation ₹100 on 95 units | AE-EV-010 | 1-Dec | Debit Note against SI/26-27/0420 | Dr Ganesh 11,210; Cr Sales – Domestic 9,500; Cr Output CGST 855; Cr Output SGST 855 | Not built |
| 10 | Prompt-payment discount | AE-EV-009 | 2-Dec | Journal (or Credit Note without GST) | Dr Discount Allowed 10,000; Cr Ganesh 10,000 | Not built |
| 11 | Balance received by NEFT | AE-EV-049 | 2-Dec | Receipt from Ganesh to HDFC Bank, bill-wise against SI/26-27/0420 | Dr HDFC Bank 4,61,710; Cr Ganesh 4,61,710 | Not built |
| 12 | Checker review | AE-EV-120 | 2-Dec | Ledger Ganesh Engineering; Trial Balance | None | Not built |

Check on Ganesh's ledger: debits 5,90,000 + 11,210 = 6,01,210; credits 1,00,000 + 29,500 + 10,000 + 4,61,710 = 6,01,210 → nil.

## What gets recorded

1. **Tally:** the whole run, from opening TallyPrime and creating the company to the Trial Balance and Ganesh's ledger at nil: `05_verification/runs/2026-12-01_S2_tally.mp4`.
2. **Our app:** the same set-up, the customer approval and the invoice (step 0 and step 5), then Day Book and Trial Balance: `05_verification/runs/2026-12-01_S2_our_app.mp4`.

The invoice's entry is compared line by line with Tally. The other eight steps are the next events to build, in this order: AE-EV-141 (order), 004 (advance), 005 (adjustment), 008 (return), 010 (debit note), 009 (discount), 049 (receipt), 120 (review).

## Ledgers to create in Tally

| Ledger | Group |
| --- | --- |
| Sales – Domestic | Sales Accounts (GST applicable, goods) |
| Output CGST / Output SGST | Duties & Taxes (GST, Central / State) |
| HDFC Bank | Bank Accounts |
| Advance from Customers – Ganesh | Current Liabilities |
| Sales Returns | Sales Accounts |
| Discount Allowed | Indirect Expenses |
| Ganesh Engineering | Sundry Debtors (bill-wise, 30 days, GSTIN 29AAPFG7315M1ZQ) |
