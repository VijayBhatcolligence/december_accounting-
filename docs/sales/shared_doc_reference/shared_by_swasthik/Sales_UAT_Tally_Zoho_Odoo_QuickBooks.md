# Sales UAT: Tally, Zoho Books, Odoo and QuickBooks styles

1 December 2026 · Swasthik

Four developers build Sales in four styles over one engine. The sales events in the Accounts Executive event library are the user acceptance test. For each event we build every step the product offers around it: customer, quotation, order, delivery, invoice, notes, receipt.

## Types of sales

The library has 10 sales events plus the receipt, master and context events that surround them. They group into eight types of sale; the main scenario below covers the first type end to end, and the short scenarios cover the rest.

| Type of sale | Event IDs | What makes it different |
| --- | --- | --- |
| Credit sale of goods, same state | AE-EV-001, 141, 004, 005, 008, 009, 010 | Order, advance, delivery, CGST+SGST invoice with IRN, returns, discounts, price revision |
| Credit sale of goods, other state | AE-EV-002 | IGST instead of CGST+SGST; e-way bill Part A and B |
| Sale of services | AE-EV-003, 069 | No delivery; invoice within 30 days of service; customer deducts TDS on payment |
| Export under LUT | AE-EV-006, 080 | Foreign currency, zero-rated, shipping bill; exchange gain or loss on realisation |
| Cash sale at counter | AE-EV-007 | B2C; one summary voucher per day per counter; cash receipt limit check |
| Sales return | AE-EV-008 | GST credit note against the original invoice; goods come back into stock |
| Post-sale discount | AE-EV-009 | Financial credit note with no GST change |
| Price revision | AE-EV-010 | GST debit note (supplementary invoice) against the original invoice |

Related events every type needs: customer receipt by NEFT, UPI or cash (AE-EV-045, 049, 061), on-account receipt allocated later (AE-EV-068), cheque bounce (AE-EV-056), and GSTR-1 vs sales register (AE-EV-120).

Not in the library yet but common in client books: SEZ supplies, B2C large invoices, sale to unregistered buyers in another state, branch stock transfer (AE-EV-121 is the only one) and sale of fixed assets (AE-EV-094). Add them to the library once the eight types pass.

## Main scenario: Ganesh Engineering, from new customer to fully paid

One customer runs through 12 steps that touch 9 events. Every developer runs the same data in their style, and the postings must come out identical. The customer's ledger must close at nil.

**Set-up data:** our client is a Bengaluru manufacturer (Karnataka GSTIN). Customer Ganesh Engineering, Bengaluru, registered, 30-day credit, credit limit ₹8,00,000. Item: hydraulic valve, HSN 8481, GST 18%, ₹5,000 per unit. Bank: HDFC current account.

| # | Step | Event | Document and data | Posting | Pass when |
| --- | --- | --- | --- | --- | --- |
| 0 | Create customer and item | AE-EV-139 and party approval | GSTIN, state, credit period and limit; item with HSN and rate | None | Customer and item can be picked in every later step; GSTIN validated |
| 1 | Quotation | – | 100 units at ₹5,000 | None | Prints and emails; converts to an order without retyping |
| 2 | Sales order SO 0391 | AE-EV-141 | Quotation confirmed | None | Shows in pending orders; credit limit checked |
| 3 | Advance by NEFT | AE-EV-004 | ₹1,00,000 against SO 0391 | Dr HDFC Bank 1,00,000; Cr Advance from Customers – Ganesh 1,00,000 | Linked to SO 0391; no GST charged (goods) |
| 4 | Delivery challan and e-way bill | – | 100 units dispatched | None (stock moves out if perpetual) | Order shows delivered; e-way bill number stored. Perpetual: stock value falls and cost of goods sold is posted (Dr Cost of Goods Sold, Cr Inventory). Periodic: only quantity moves; value is set by closing stock at period end |
| 5 | Tax invoice SI/26-27/0420 with IRN | AE-EV-001 | 100 × ₹5,000; CGST 9% + SGST 9% | Dr Ganesh 5,90,000; Cr Sales – Domestic 5,00,000; Cr Output CGST 45,000; Cr Output SGST 45,000 | Created from the challan; IRN and QR on the print; no duplicate number |
| 6 | Advance adjusted | AE-EV-005 | Advance applied to SI/0420 | Dr Advance from Customers – Ganesh 1,00,000; Cr Ganesh 1,00,000 | Invoice shows ₹4,90,000 due |
| 7 | Print, PDF, email | – | Client's invoice format | None | Matches the client's layout; email reaches the customer |
| 8 | Sales return, 5 damaged units | AE-EV-008 | Credit note against SI/0420; goods return note | Dr Sales Returns 25,000; Dr Output CGST 2,250; Dr Output SGST 2,250; Cr Ganesh 29,500 | Quotes the original invoice; stock comes back |
| 9 | Price escalation, ₹100 on 95 units kept | AE-EV-010 | Debit note against SI/0420 | Dr Ganesh 11,210; Cr Sales – Domestic 9,500; Cr Output CGST 855; Cr Output SGST 855 | Quotes the original invoice; GST charged on the increase |
| 10 | Prompt-payment discount | AE-EV-009 | ₹10,000 approved by Sales Manager | Dr Discount Allowed 10,000; Cr Ganesh 10,000 | No GST change |
| 11 | Balance received by NEFT | AE-EV-049 | ₹4,61,710 | Dr HDFC Bank 4,61,710; Cr Ganesh 4,61,710 | Allocated to SI/0420 and the debit note; nothing left open |
| 12 | Checker review | AE-EV-120 | – | None | Ganesh ledger is nil; GSTR-1 shows the invoice under B2B and the two notes under CDNR; sales register agrees |

Check on the customer's ledger: debits 5,90,000 + 11,210 = 6,01,210; credits 1,00,000 + 29,500 + 10,000 + 4,61,710 = 6,01,210.

## Short scenarios for the other types

Each short scenario reuses the main flow and tests only what is different. Figures are taken from the event library.

| Scenario | Events | Data | Posting | Pass when |
| --- | --- | --- | --- | --- |
| A. Inter-state sale | AE-EV-002 | Chennai Agencies, Tamil Nadu (state code 33); ₹4,00,000 + IGST 18% | Dr Chennai Agencies 4,72,000; Cr Sales – Domestic 4,00,000; Cr Output IGST 72,000 | IGST is picked from the place of supply, never typed; e-way bill Part A and B complete |
| B. Service (AMC) with customer TDS | AE-EV-003, 069 | Prestige Facilities; AMC for October ₹60,000 + GST 18%; customer pays ₹69,600 after 2% TDS | Invoice: Dr Prestige 70,800; Cr Service Income – AMC 60,000; Cr Output CGST 5,400; Cr Output SGST 5,400. Receipt: Dr HDFC Bank 69,600; Dr TDS Receivable 1,200; Cr Prestige 70,800 | No delivery step; service period on the invoice; TDS receivable can be matched to Form 26AS/AIS later |
| C. Export under LUT | AE-EV-006, 080 | ABC Inc., USA; USD 10,000 booked at ₹83.50, received at ₹84.10 | Invoice: Dr ABC Inc. (USD) 8,35,000; Cr Sales – Export 8,35,000. Receipt: Dr HDFC Bank 8,41,000; Cr ABC Inc. 8,35,000; Cr Exchange Gain 6,000 | Invoice in USD with the LUT endorsement and shipping bill details; exchange rate from a set source, not typed; shown in GSTR-1 Table 6A |
| D. Cash sale at counter | AE-EV-007 | Walk-in customer; spares ₹20,000 + GST 18% | Dr Cash in Hand 23,600; Cr Sales – Domestic 20,000; Cr Output CGST 1,800; Cr Output SGST 1,800 | One summary voucher per counter per day; warns when cash from one person reaches ₹2,00,000 in a day; shown as B2C in GSTR-1 |

## US version of the main scenario (USD)

The same 12 steps run for a US client in USD, so the engine is tested without GST. QuickBooks style is the main style here; Zoho Books and Odoo also have US editions. What changes is tax and paperwork, not the flow. Step 7 (print, PDF, email) is the same as India.

**Set-up data:** our client is a US manufacturer registered for sales tax in Texas. Customer Lakeside Engineering LLC, Austin, Texas, an end user (so taxable), net 30, credit limit $10,000. Item: hydraulic valve, $60 per unit. Sales tax 8.25% is used for illustration only; the real rate comes from the client's tax set-up.

| # | Step | Differences from India | Posting | Pass when |
| --- | --- | --- | --- | --- |
| 0 | Create customer and item | No GSTIN; customer tax status (taxable, or exempt with a resale certificate) and ship-to address set the tax | None | Exempt customers stop sales tax on every later document |
| 1–2 | Estimate and sales order | Same as India | None | Converts without retyping |
| 3 | Customer deposit | $1,000 by ACH | Dr Bank 1,000; Cr Customer Deposits – Lakeside 1,000 | Held as a liability, linked to the order |
| 4 | Delivery | Packing slip or bill of lading; no e-way bill | None | Order shows shipped |
| 5 | Invoice | 100 × $60 = $6,000 + sales tax $495; no IRN or QR | Dr Lakeside 6,495; Cr Sales 6,000; Cr Sales Tax Payable 495 | Tax rate from the ship-to location, never typed |
| 6 | Deposit applied | Same as India | Dr Customer Deposits – Lakeside 1,000; Cr Lakeside 1,000 | $5,495 due |
| 8 | Return, 5 units | Credit memo | Dr Sales Returns 300.00; Dr Sales Tax Payable 24.75; Cr Lakeside 324.75 | Linked to the invoice; stock comes back |
| 9 | Price increase, $1 on 95 units | No debit note; a second invoice | Dr Lakeside 102.84; Cr Sales 95.00; Cr Sales Tax Payable 7.84 | References the original invoice |
| 10 | Discount | $100 approved; whether sales tax is reduced depends on the state | Dr Sales Discounts 100; Cr Lakeside 100 | Tax effect follows the state rule set in the engine |
| 11 | Payment | Check, ACH, wire or card; card fees may be netted | Dr Bank 5,173.09; Cr Lakeside 5,173.09 | Nothing left open |
| 12 | Checker review | Sales tax liability report by state replaces GSTR-1 | None | Lakeside ledger is nil; sales tax payable = $495 − 24.75 + 7.84 = $478.09 |

Check on the customer's ledger: debits 6,495.00 + 102.84 = 6,597.84; credits 1,000 + 324.75 + 100 + 5,173.09 = 6,597.84.

US short scenarios to add next: sale to a reseller with an exemption certificate (no tax), sale to a customer in a state where the client has no tax registration (no tax), and a services sale where the state does not tax that service.

## What each product offers at each step

Each developer builds a step only if their product has it; where a product skips a step, the engine takes the event from the next step the product does have. Nobody builds a workaround screen a product does not have.

| Step | Tally | Zoho Books | Odoo | QuickBooks |
| --- | --- | --- | --- | --- |
| Customer | Ledger under Sundry Debtors with GST details | Customer contact with GST treatment | Contact | Customer |
| Quotation | Sales Order printed with the title "Quotation" | Quote | Quotation in the Sales app | Estimate |
| Sales order | Sales Order voucher, tracked to closure, part-billing allowed | Sales Order | The confirmed quotation becomes the order | Desktop Premier and Enterprise only; Online uses estimates instead |
| Advance | Receipt with bill-wise "Advance" | Retainer invoice; the payment sits as customer credit until applied | Down-payment invoice from the order | Desktop: sales receipt to a customer-deposits liability |
| Delivery | Delivery Note; Rejections In for goods returned | Delivery Challan | Delivery order in the Inventory app | No separate delivery document |
| Invoice | Sales voucher, item or accounting mode | Invoice | Customer invoice | Invoice |
| e-invoice and e-way bill | Built in | Built in | Indian localisation modules | Not available: QuickBooks was withdrawn from India |
| Sales return | Credit Note voucher | Credit Note | Credit note (reversal of the invoice) | Credit memo |
| Price revision | Debit Note voucher | Debit note (India edition) | Debit note | No debit note; a second invoice is used |
| Receipt | Receipt voucher with bill-wise allocation | Payment Received, applied across invoices | Register Payment | Receive Payment |
| Cash sale | Sales voucher to cash, or a POS voucher type | Sales receipt | Point of Sale app, or an invoice paid at once | Sales Receipt |

**QuickBooks is for US clients.** Intuit ended QuickBooks in India: no access since 1 July 2023. A QuickBooks-style screen therefore serves US clients, using the US version of the scenario above, not Indian GST work.

Sources: [TallyPrime: Sales Order and Delivery Note](https://help.tallysolutions.com/tally-prime/sales-process/sales-order-tally/) · [TallyPrime: Delivery Note](https://help.tallysolutions.com/delivery-note/) · [Zoho Books: Retainer invoices](https://www.zoho.com/books/help/retainer-invoice/) · [Odoo: India localisation](https://www.odoo.com/documentation/17.0/applications/finance/fiscal_localizations/india.html) · [QuickBooks Desktop: customer workflows](https://quickbooks.intuit.com/learn-support/en-us/help-article/accounts-receivable/get-started-customer-transaction-workflows-desktop/L3pkPaW5h_US_en_US) · [QuickBooks Online: estimates instead of sales orders](https://quickbooks.intuit.com/community/do-more-with-quickbooks-6/quickbooks-online-and-purchase-orders-from-customers-283841) · [QuickBooks discontinued in India](https://quickbooks.intuit.com/in/mobile/)

## Decisions and open questions

- [x] QuickBooks style: needed for US clients. Decided: run the same scenario in the US, in USD (see the US version above).
- [ ] Which versions are the reference: TallyPrime release, Zoho Books India edition, Odoo version and edition?
- [x] Inventory perpetual or periodic? Decided: both. Run the main scenario once in each mode.
- [ ] Who supplies the e-invoice and e-way bill sandbox credentials for testing? Deferred: not needed for the first build; until then, IRN and e-way bill numbers are entered by hand in tests.
- [x] Split the four developers by product or by step? Decided: by product. Developer 1 Tally, Developer 2 Zoho Books, Developer 3 Odoo, Developer 4 QuickBooks (US scenario). Each runs the full main scenario in their product, and all four post to the same engine.
