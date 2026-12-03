# S2 Ganesh Engineering: the scenario explained in business terms

Written 2-Dec-2026 for Bijay. Source: Swasthik's Sales UAT main scenario, recorded in TallyPrime on 1-Dec-2026 (`05_verification/runs/2026-12-01_S2_tally_run.md`) and replayed in our app on 2-Dec-2026.

## 1. The scenario

Sahyadri Hydraulics Pvt Ltd (Bengaluru) sells hydraulic valves to a new customer, Ganesh Engineering, who is also in Bengaluru, so the sale carries CGST + SGST. The scenario follows him from order to fully paid.

**Coverage.** It covers **10 of the  149 events**. Those 10 fall in 7 areas:
- 5 of the meeting's "30 events". The "30 events" are the 30 areas of library v1.
- 2 areas added in library v2: Masters and Context events.

| # | Business step | Date | event | Area |
|---|---|---|---|---|
| 1 | Quotation accepted; sales order SO 0391 for 100 valves | 1-Nov | AE-EV-141 Sales order confirmed, filed | Context events (v2) |
| 2 | Advance ₹1,00,000 received by NEFT | 1-Nov | AE-EV-004 Advance received against sales order | Sales accounting |
| 3 | Goods sent with a delivery note | 2-Nov | (no event: stock only, no accounting) | – |
| 4 | Tax invoice SI/26-27/0420 for ₹5,90,000 | 2-Nov | AE-EV-001 Credit sale of goods within Karnataka | Sales accounting |
| 5 | Advance adjusted against the invoice | 2-Nov | AE-EV-005 Adjustment of advance against final invoice | Sales accounting |
| 6 | 5 damaged valves returned (credit note) | 1-Dec | AE-EV-008 Sales return with GST credit note | Sales returns |
| 7 | Price raised by ₹100 per unit on the 95 kept (debit note) | 1-Dec | AE-EV-010 Debit note for upward price revision | Debit and credit notes |
| 8 | ₹10,000 prompt-payment discount | 2-Dec | AE-EV-009 Post-sale cash discount (no GST) | Sales returns |
| 9 | Balance ₹4,61,710 received by NEFT | 2-Dec | AE-EV-049 Customer receipt credited to bank (NEFT) | Bank receipts and payments |
| 10 | Checker reviews Ganesh's ledger and GSTR-1 | 2-Dec | AE-EV-120 GSTR-1 vs sales register | GST accounting |
| – | Stock item created | setup | AE-EV-139 New stock item | Masters (v2) |

**End result:**
- Ganesh owes ₹0.
- The Trial Balance totals ₹5,96,710 on both sides.

## 2. Company and its settings

The company comes first, because no entry can be recorded without one. We record:
- name, address and state (Karnataka)
- PAN
- financial year and books beginning from 1-Apr-2026

| F11 setting | Video | Why | Stored in |
|---|---|---|---|
| Maintain Accounts | Yes | We keep books | `fin.book_setting` |
| Enable Bill-wise entry | Yes | Track each invoice separately: what is open and what is settled | `fin.book_setting` |
| Maintain Inventory | Yes | We sell goods with quantities | `fin.book_setting` |
| Integrate Accounts with Inventory | Yes | Stock value flows into the accounts | `fin.book_setting` |
| Enable GST | Yes | We charge GST | `fin.book_setting` |
| Browser access for reports | Yes | Screen convenience only | `fin.book_setting` |
| The other 22 switches | No | Not needed here | `fin.book_setting` |

**GST Details** (the screen opens because GST = Yes):

| Field | Value in the video | Stored in | Why there |
|---|---|---|---|
| GSTIN | 29AABCS4821K1Z5 | P&C | It is the company's identity |
| Registration type | Regular | P&C | Identity |
| GSTR-1 periodicity | Monthly | `tally.gst_registration_detail` | GST setting |
| e-Invoice | No | `tally.gst_registration_detail` | GST setting |
| e-Way bill | Yes, from 1-Apr-26, intrastate Yes | `tally.gst_registration_detail` | GST setting |

**Inventory accounting is periodic.**
- Tally posts no cost entry when goods are sold.
- Stock is valued at the end of the period.
- We store this as `inventory_mode = periodic` on the book.

## 3. Masters: ledgers and the stock item

**Ledgers.** A ledger is an account, and Tally puts each ledger under a group.

| Ledger | Tally group | Why it is needed |
|---|---|---|
| Sales – Domestic | Sales Accounts | Income from selling the valves |
| Output CGST | Duties & Taxes | Central GST collected (9%), owed to the government |
| Output SGST | Duties & Taxes | State GST collected (9%), owed to the government |
| HDFC Bank | Bank Accounts | Where the NEFT money comes in |
| Advance From Customers – Ganesh | Current Liabilities | Holds the advance until the goods are billed. It is a liability: we owe him goods |
| Sales Returns | Sales Accounts | Reduces sales when goods come back; kept separate so returns are visible |
| Discount Allowed | Indirect Expenses | The ₹10,000 discount is our expense |
| Ganesh Engineering | Sundry Debtors | The customer: what he owes. 30 days credit, bill-wise on |

Tally creates two ledgers by itself: Cash, and Profit & Loss A/c.

**Inventory.** Tally calls these "Unit of Measure" and "Stock Item".
- Unit: NOS (numbers).
- Stock Item: Hydraulic Valve, with HSN 8481 and GST 18%. The invoice takes the HSN and the rate from here.

**How stock moves:**
- The sales order does not move stock; it only records the promise.
- The delivery note sends 100 valves out.
- The invoice is tied to that delivery note, so it touches accounts only and stock is not counted twice.
- The credit note brings 5 valves back.
- The debit note changes value only, not quantity.
- No opening stock was entered in the video, so the stock goes negative: −100, then −95. Tally warns but allows it.

## 4. The entries (Dr = debit, Cr = credit)

| # | Voucher | Entry | Why |
|---|---|---|---|
| – | Sales Order SO 0391 | no entry | An order is a promise, not money |
| 1 | Receipt 1, 1-Nov | Dr HDFC Bank 1,00,000 · Cr Advance From Customers – Ganesh 1,00,000 | Money came in before any sale, so we owe him goods (a liability) |
| – | Delivery Note 1, 2-Nov | no entry · stock out 100 | Goods moved; billing comes next |
| 2 | Sales 1 (SI/26-27/0420), 2-Nov | Dr Ganesh 5,90,000 · Cr Sales – Domestic 5,00,000 · Cr Output CGST 45,000 · Cr Output SGST 45,000 | 100 × ₹5,000 + 18% GST. Ganesh owes the full amount: bill New Ref SI/26-27/0420, due in 30 days |
| 3 | Journal 1, 2-Nov | Dr Advance From Customers – Ganesh 1,00,000 · Cr Ganesh 1,00,000 (Agst Ref SI/26-27/0420) | The goods are now billed, so the advance pays part of the invoice. The liability is gone; he now owes 4,90,000 |
| 4 | Credit Note 1, 1-Dec | Dr Sales Returns 25,000 · Dr Output CGST 2,250 · Dr Output SGST 2,250 · Cr Ganesh 29,500 | 5 valves come back: sales and GST reverse and his dues fall. The 5 valves return to stock |
| 5 | Debit Note 1, 1-Dec | Dr Ganesh 11,210 · Cr Sales – Domestic 9,500 · Cr Output CGST 855 · Cr Output SGST 855 | Price +₹100 on 95 valves, plus GST. He owes more; quantity is unchanged |
| 6 | Journal 2, 2-Dec | Dr Discount Allowed 10,000 · Cr Ganesh 10,000 | Discount for paying early: our expense, and his dues fall. No GST change |
| 7 | Receipt 2, 2-Dec | Dr HDFC Bank 4,61,710 · Cr Ganesh 4,61,710 (Agst Ref SI/26-27/0420, e-Fund Transfer) | Final payment. The bill closes and Ganesh is at ₹0 |

**What "journal entry" means here:**
- **In Tally,** a Journal is the voucher used when no cash or bank moves. Here that is moving the advance onto the invoice (Journal 1) and booking the discount (Journal 2).
- **In our backend,** every voucher above becomes one `fin.journal_entry` with its Dr/Cr lines (`fin.journal_line`). That includes the receipts, the sale, both notes and both journals. It is the only door into the books, so every report reads the same lines.
- **No entry:** the sales order and the delivery note move no money, so they make no journal entry.

**Ganesh's account, as a check:** 5,90,000 − 1,00,000 − 29,500 + 11,210 − 10,000 − 4,61,710 = **0**.

**Tally's own way for steps 1 and 3** is different from the video. Tally would record the advance on Ganesh himself as a bill-wise "Advance", then adjust it inside the invoice. That needs no separate advance ledger and no journal. The video used the separate ledger and the journal, so our replay does too.

## 5. The result in the reports

**Trial Balance** (closing balances):

| Ledger | Dr | Cr |
|---|---:|---:|
| HDFC Bank | 5,61,710 | |
| Discount Allowed | 10,000 | |
| Sales Returns | 25,000 | |
| Output CGST | | 43,605 |
| Output SGST | | 43,605 |
| Sales – Domestic | | 5,09,500 |
| **Total** | **5,96,710** | **5,96,710** |

These Ledgers close at nil, so the Trial Balance does not list them:
- Ganesh Engineering
- Advance From Customers – Ganesh

**Profit & Loss** (worked out from the entries):

| Line | Calculation | Amount |
|---|---|---:|
| Net sales | 5,09,500 − 25,000 | 4,84,500 |
| Gross profit | No purchases and no stock value entered, so equal to net sales | 4,84,500 |
| Less: Discount Allowed | | 10,000 |
| **Nett profit** | | **4,74,500** |

The video did not open Profit & Loss, so check this report against TallyPrime once.
