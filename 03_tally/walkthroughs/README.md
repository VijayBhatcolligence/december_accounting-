# Walkthroughs: the same document in real Tally and in ours

Each walkthrough takes one specimen document from the CA's answer keys, records it in real TallyPrime and in our app, and compares. It is the script for a demo and the first step of certifying its event.

| # | Document | Event | Expected entry (answer key) | Status |
| --- | --- | --- | --- | --- |
| S1 | A1 tax invoice TI/26-27/0101, XYZ Traders, ₹1,18,000 | AE-EV-001 | Dr XYZ Traders 1,18,000 / Cr Sales – Domestic Goods 1,00,000 / Cr Output CGST 9,000 / Cr Output SGST 9,000 | [Written](S1_sales_invoice_A1.md), to rehearse |
| S2 | E2 credit note CN/26-27/0010 against TI/26-27/0101: post-supply discount, s.15(3)(b), ₹5,900 | nearest AE-EV-008 (GST credit note); the library has no "discount with GST" event | Dr Discount Allowed 5,000 / Dr Output CGST 450 / Dr Output SGST 450 / Cr XYZ Traders 5,900 | Next |
| S3 | E4 debit note DN/26-27/0003 against TI/26-27/0101: short billing, revised price, ₹11,800 | AE-EV-010 | Dr XYZ Traders 11,800 / Cr Sales – Domestic Goods 10,000 / Cr Output CGST 900 / Cr Output SGST 900 | Next |

**S2 and S3 in Tally:** Alt+G > Create Voucher > F10 (Other Vouchers) > Credit Note / Debit Note; enter the original invoice number and date; for a GST note, give the reason. **In ours:** Sales → voucher type Credit note / Debit note → pick the posted invoice it corrects → the entry typed → Submit. Both need S1 posted first, and the setup items SET-10 and SET-11.

Note for the CA: the library's AE-EV-009 is a discount credit note **without** GST, while specimen E2 is a discount **with** GST. Proposal: add it as an event, or confirm E2 belongs under AE-EV-008.

| [S2: Ganesh Engineering main scenario](S2_ganesh_main_scenario.md) | Swasthik's Sales UAT main scenario, 12 steps, 9 events. **The scenario we record.** S1 (specimen A1) is superseded. |
