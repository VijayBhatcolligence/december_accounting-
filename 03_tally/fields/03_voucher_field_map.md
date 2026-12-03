# Steps 1–12 · Vouchers: every Tally field in the video → where our app stores it

| Date | Who | Input | Effect |
|---|---|---|---|
| 02-Dec-2026 | Bijay | "I should see the exact same data filled in my application as in the video … backend very careful" | This map. Fields read from the video by an agent, frame by frame: [02_voucher_fields_from_video.md](02_voucher_fields_from_video.md) |

**Owner:** Core = `fin` · Ours = `tally` (PROPOSED) · Derived = read from another row, never stored twice · UI = a screen choice.

## 1. What every voucher has

| Tally field | Where |
|---|---|
| Voucher type, **No.** (1, 2 … per type) | Ours `tally.voucher.voucher_type`, `voucher_no` · for core documents (Sales, Debit Note): `tally.document_detail.tally_voucher_no` (core's `internal_ref_no` is one series for all its documents, so it cannot be Tally's No.) |
| Date | `tally.voucher.voucher_date` · core `fin.sales_invoice.invoice_date` |
| Party A/c name | `debtor_account_id` (the account; the party is P&C's) |
| Party Details (Buyer, Mailing Name, Address, State, Country, GST Registration type, GSTIN, Place of Supply) | Ours `tally.document_detail.buyer_*`, `place_of_supply_gst_code`: **copied from P&C and the account at issue** (P&C rule "keep what you used"); shown, not typed |
| Voucher mode (Item Invoice / Accounting Invoice) | `tally.document_detail.voucher_mode` |
| Narration | `tally.voucher.narration` · core `fin.sales_invoice.narration` |
| Current balance shown | Derived (journal) |

## 2. Per voucher

| Step · voucher (frames) | Tally fields and video values | Stored |
|---|---|---|
| 2 · Sales Order No. 1 (480–551) | Order no. **SO 0391**; Mode/Terms of Payment **30 Days**; Other References **Quotation confirmed**; Terms of Delivery, Dispatch: blank; Sales ledger Sales – Domestic; Hydraulic Valve, due on 1-Nov-26, 100 NOS × 5,000 | `document_detail.order_no`, `terms_of_payment`, `other_references`, `terms_of_delivery`, dispatch columns; lines `tally.voucher_line` (item, `due_on`, qty, rate, amount). No posting. "Activate Sales Order voucher type?" → `tally.voucher_type.is_active` |
| 3 · Receipt No. 1 (567–580) | Account HDFC Bank; Advance From Customers – Ganesh 1,00,000; no bill-wise, no bank allocation, no narration | `tally.voucher` + lines → `fin.journal_entry` (receipt) |
| 4 · Delivery Note No. 1 (593–648) | Order No(s) SO 0391 (its Order Details come with it); Party Details; 100 NOS × 5,000; Provide GST/e-Way Bill details **Yes** | lines with `order_voucher_id`; `document_reference` → SO; `document_detail` (order fields copied from the order, `provide_gst_details`). No posting |
| 5 · Sales No. 1 (657–745) | Delivery Note No(s) 1; Party Details; 100 × 5,000 + CGST 45,000 + SGST 45,000 = 5,90,000; Provide GST/e-Way Bill details **No**; Bill-wise **New Ref SI/26-27/0420**, 30 days, due 2-Dec-26 | core `fin.sales_invoice` (invoice_no SI/26-27/0420, due_date) + lines; `document_detail` (No. 1, item_invoice, provide_gst_details false); `document_reference` → DN 1; `tally.bill_allocation` new_ref |
| 6 · Journal No. 1 (759–795) | Advance Dr 1,00,000 / Ganesh Cr 1,00,000, **Agst Ref SI/26-27/0420** | `tally.voucher` + lines (`bill_plan`) → journal + `bill_allocation` agst_ref |
| 8 · Credit Note No. 1 (803–995) | Item Invoice; Ledger account Sales Returns; Original Invoice SI/26-27/0420 dated 2-Nov-26; 5 NOS × 5,000 + 2,250 + 2,250; Provide GST details **Yes**; Reason **01-Sales Return**; Buyer's Debit Note No./Date blank; Agst Ref 29,500; narration "UAT step 8: …" | `tally.voucher` (credit_note, `against_sales_invoice_id`, `note_reason` sales_return): original no./date **derived** from that invoice; `document_detail` (item_invoice, provide_gst_details, buyer_debit_note_*) |
| 9 · Debit Note No. 1 (1003–1124) | Accounting Invoice; Original Invoice SI/26-27/0420; Sales – Domestic 9,500, CGST 855, SGST 855 = 11,210; Agst Ref 11,210; narration "UAT step 9: …" | core `fin.sales_invoice` (debit_note, against_sales_invoice_id, note_reason price_increase: core requires a reason; Tally showed none); `document_detail` (No. 1, accounting_invoice). GST worked out by the server (in Tally it was typed) |
| 10 · Journal No. 2 (1130–1177) | Discount Allowed Dr / Ganesh Cr 10,000, Agst Ref; narration "UAT step 10: …" | as step 6 |
| 11 · Receipt No. 2 (1183–1236) | HDFC Bank 4,61,710 from Ganesh, Agst Ref; **Bank Allocations: e-Fund Transfer, Inst Date 2-Dec-26**, Inst No. and Bank Name blank; narration "UAT step 11: …" | `tally.voucher` + lines + **`tally.bank_allocation`** (transaction_type, amount, instrument_no, instrument_date, bank_name) |
| 12 · Ledger Vouchers, Trial Balance (1245–1307) | Vch No. column shows Tally's numbers (Sales 1, Journal 1, Credit Note 1, Debit Note 1, Journal 2, Receipt 2); Ganesh 6,01,210 = 6,01,210; TB with an **Opening Stock** line (blank), 5,96,710 = 5,96,710 | Derived (journal + `document_detail` / `voucher_no`); Opening Stock shown when F11 "Maintain Inventory" is Yes |

## 3. Not reproduced, on purpose (and why)

| In the video | Why not |
|---|---|
| e-Way Bill prompts ("send voucher details for e-Way Bill generation?") | No portal; the answer is not visible in the video |
| Negative stock warning on the credit note ((-)95 NOS) | Our books are periodic with no stock register yet (milestone M6) |
| The first, abandoned reason entry ("Oops! Spelling Error") | A typing slip, not data |
| Debit note bill-wise line shown as "Cr" | A Tally display quirk: the posting is Dr Ganesh 11,210; ours shows it as it posts |

## 4. Built and checked (2-Dec-2026)

- Migration `0006_voucher_fields.sql`: `tally.document_detail`, `tally.bank_allocation`.
- Test `app/server/test/ganesh.e2e.test.ts`: every voucher's No., details, lines, postings, bill-wise, Ledger Vouchers (with Vch No.) and Trial Balance as in the video. 22 / 22 tests pass.
- Robot run through the screens with the video's values: same postings, numbers, details, bank allocation and narrations; Ganesh nil; TB 5,96,710.
