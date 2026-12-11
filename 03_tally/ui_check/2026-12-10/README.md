# TallyPrime screen check · 10-Dec-2026

Taken by Claude on Bijay's PC (company UAT Valves Private Limited, voucher date 2-Dec-2026). Every voucher was quit without saving; the Day Book did not change. Masters created that day: HDFC Bank, Advance From Customers - Ganesh, Discount Allowed, TDS Receivable (Current Assets), ABC Inc. (Sundry Debtors, country USA).

| File | Event / scenario | What it shows |
| --- | --- | --- |
| journal_01_billwise_method_of_adj.jpg | EV-005 | F7 Journal, Cr Ganesh: Bill-wise pop-up, Method of Adj. list (Advance, Agst Ref, New Ref, On Account) |
| journal_02_billwise_pending_bills.jpg | EV-005 | Agst Ref: Pending Bills list (SI/26-27/0420 … 0424 with balances) |
| journal_03_agst_ref_filled.jpg | EV-005 | Journal: Dr Advance From Customers - Ganesh 1,00,000 / Cr Ganesh, Agst Ref SI/26-27/0420, 30 days, due 1-Jan-27 |
| receipt_01_change_mode_double_entry.jpg | B (EV-069) | F6 Receipt, Ctrl+H: Change Voucher Mode (Double Entry / Single Entry) |
| receipt_00_double_entry_agst_ref.jpg | B | Receipt, To Ganesh 70,800: Bill-wise Agst Ref SI/26-27/0420 |
| receipt_02_bank_allocations.jpg | B | By HDFC Bank 69,600: Bank Allocations pop-up (Transaction Type Cheque/DD, Inst No., Inst Date, Bank Name, Amount) |
| receipt_03_tds_receivable_before_save.jpg | B | Cr Ganesh 70,800; Dr HDFC Bank 69,600; Dr TDS Receivable 1,200 (filled by Tally); totals 70,800 |
| sales_01_more_details_list.jpg | C (EV-006) | F8 Sales, I: More Details list (Dispatch, Export, Narration, Order, Party, Consignee, Reference, Voucher No.; GST Registration) |
| sales_02_export_details.jpg | C | Export Details: Place of Receipt by Shipper, Vessel/Flight No., Port of Loading, Port of Discharge, Country to, Shipping Bill No., Date, Port Code |
| sales_03_party_details_foreign_usa.jpg | C | Party Details for ABC Inc.: State Not Applicable, Country USA, GST registration Unknown, Place of Supply Not Applicable |
| sales_05_cash_dispatch_details.jpg | D (EV-007) | F8 Sales, party Cash: Dispatch Details pop-up opens right after the party |
| sales_06_cash_party_details_unregistered.jpg | D | Party Details for Cash: Karnataka, India, Unregistered/Consumer, Place of Supply Karnataka |
| sales_04_cash_party_particulars.jpg | D | Accounting Invoice lines: Sales – Domestic 20,000, Output CGST line (not worked out automatically on this ledger) |

Not seen (to verify): multi-currency invoice and exchange rate (needs F11 multiple currencies), LUT number field, the ₹2,00,000 cash warning (needs a saved voucher).
