# TallyPrime (EDU) – voucher screens filled in `2026-12-01_S2_tally.mp4`

Company shown on every screen: **Sahyadri Hydraulics Pvt Ltd**. Frame numbers below are `t_NNNN` (= second of the video). "fine" means a sub-second frame I pulled with ffmpeg into `03_tally/fields/frames/fine/`.
Note: Tally's own voucher **No.** differs from the business document numbers (SO 0391, SI/26-27/0420). Those numbers sit in other fields, noted below.

---

## 0. Prompt before the SO
| Prompt | Answer | Frame |
|---|---|---|
| Change Voucher Type = "Sales Order" → "You need to activate the Sales Order voucher type. Activate now?" Yes / No | The cursor is on **Yes**. The SO creation screen opens next (480). | 472 |

## 1. Sales Order (Order Voucher Creation)
**Header**
| Label | Value | Frame |
|---|---|---|
| Voucher type | Sales Order | 480, 542 |
| No. | 1 | 542 |
| Date | 1-Nov-26, Sunday. The screen opened on 1-Apr-26 Wednesday (480) and the date was changed before 490. | 480, 490, 542 |
| Party A/c name | Ganesh Engineering | 499, 542 |
| Current balance (party) | blank | 542 |
| Order no. | **SO 0391** (default was "1") | 481, 507, 542 |
| Sales ledger | Sales – Domestic | 516, 542 |
| Current balance (sales ledger) | blank | 542 |

**Sub-screen: Order Details / Dispatch Details (opened before Party Details)**
| Label | Value | Frame |
|---|---|---|
| Mode/Terms of Payment | 30 Days | 490, 493 |
| Other References | Quotation confirmed | 493 |
| Terms of Delivery | blank | 493 |
| Dispatch through / Destination / Carrier Name/Agent / Bill of Lading/LR-RR No. + Date / Motor Vehicle No. | all blank | 493 |

**Sub-screen: Party Details**
| Label | Value | Frame |
|---|---|---|
| Buyer (Bill to) | Ganesh Engineering | 499 |
| Mailing Name | Ganesh Engineering | 499 |
| Address | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru | 499 |
| State | Karnataka | 499 |
| Country | India | 499 |
| GST Registration type | Regular | 499 |
| GSTIN/UIN | 29AAPFG7315M1ZQ | 499 |
| Place of Supply | Karnataka | 499 |

**Item line and Stock Item Allocations ("Item Allocations for: Hydraulic Valve")**
| Item | Due on | Quantity | Rate | per | Amount | Frame |
|---|---|---|---|---|---|---|
| Hydraulic Valve | 1-Nov-26 | 100 NOS | 5,000.00 | NOS | 5,00,000.00 | 531, 533, 538, 542 |

- Allocation total: 100 NOS, 5,00,000.00 (538).
- No GST ledger lines were added to the SO.
- Voucher total: 100 NOS, 5,00,000.00 (549, 551).
- Narration: blank (551).
- Saved: the next frame shows Sales Order No. 2, Order no. 2 (558). I did not see an "Accept?" box in a 1-s frame.

## 2. Receipt 1 (advance) – Accounting Voucher Creation
| Label | Value | Frame |
|---|---|---|
| Voucher type / No. | Receipt / 1 | 571, 577 |
| Date | 1-Nov-26, Sunday | 577 |
| Account | HDFC Bank | 571, 577 |
| Current balance (Account) | 1,00,000.00 Dr (after the amount was entered) | 577 |
| Particulars line | Advance From Customers – Ganesh | 567, 577 |
| Cur Bal (line) | 1,00,000.00 Cr | 577 |
| Amount | 1,00,000.00 | 577 |
| Total | 1,00,000.00 | 577, 580 |
| Narration | blank | 580 |

- Sub-screens: none seen. There was no Bill-wise screen (the ledger is not the party) and no Bank Allocation screen in the 1-s frames 571–585.
- Saved: the next frame shows Receipt No. 2, blank (582, 585, 586).

## 3. Delivery Note 1 – Inventory Voucher Creation
**Prompt**
| Prompt | Answer | Frame |
|---|---|---|
| Change Voucher Type "Delivery" → Delivery Note (Alt+F8) | selected | 593 |
| "You need to activate the Delivery Note voucher type. Activate now?" | The cursor is on **Yes**. The DN screen opens next. | 596, 602 |

**Header**
| Label | Value | Frame |
|---|---|---|
| Voucher type / No. | Delivery Note / 1 | 602, 638 |
| Date | 2-Nov-26, Monday | 610, 638 |
| Party A/c name | Ganesh Engineering | 607, 638 |
| Current balance | blank | 638 |
| Sales ledger | Sales – Domestic (list showed Sales Returns and Sales – Domestic) | 631, 638 |

**Sub-screen: Order Details + Dispatch Details**
| Label | Value | Frame |
|---|---|---|
| Order No(s) | SO 0391 (from List of Orders: Not Applicable / SO 0391 1-Nov-26), then End of List | 612, 619 |
| Date (of order) | 1-Nov-26 | 620 |
| Mode/Terms of Payment | 30 Days | 620 |
| Other References | Quotation confirmed | 620 |
| Terms of Delivery | blank | 620 |
| Dispatch Doc No. / Dispatched through / Destination / Carrier Name/Agent / Bill of Lading/LR-RR No. + Date / Motor Vehicle No. | all blank | 620 |

**Sub-screen: Party Details** – same values as the SO (Ganesh Engineering, address as above, Karnataka, India, Regular, 29AAPFG7315M1ZQ, Place of Supply Karnataka) (626).

**Item line**
| Item | Quantity | Rate | per | Amount | Frame |
|---|---|---|---|---|---|
| Hydraulic Valve | 100 NOS | 5,000.00 | NOS | 5,00,000.00 | 638, 641 |

| Label | Value | Frame |
|---|---|---|
| Provide GST/e-Way Bill details | Yes | 641 |
| Narration | blank | 641 |
| Total | 100 NOS, 5,00,000.00 | 641 |

| Prompt | Answer | Frame |
|---|---|---|
| "Do you want to send voucher details for e-Way Bill generation?" Yes or No | The mouse is on **No**. The next frame (648) is a blank Delivery Note No. 2, and no e-Way Bill screen appeared. | 647, 648 |

## 4. Sales invoice 1 – Accounting Voucher Creation (Sales, item invoice)
**Header**
| Label | Value | Frame |
|---|---|---|
| Voucher type / No. | Sales / 1 | 657, 720 |
| Date | 2-Nov-26, Monday | 685, 720 |
| Party A/c name | Ganesh Engineering | 657, 720 |
| Current balance | blank | 720 |
| Sales ledger | Sales – Domestic | 685, 720 |
| Reference no. / invoice no. field | not shown on the screen. SI/26-27/0420 appears only as the Bill-wise ref name. | — |

**Sub-screen: Dispatch Details** (there is no Order Details block on this screen)
| Label | Value | Frame |
|---|---|---|
| Delivery Note No(s) | 1 (from List of Tracking Numbers: Not Applicable / 1 2-Nov-26), then End of List | 664, 670, 671 |
| Dispatch Doc No. / Dispatched through / Destination / Carrier Name/Agent / Bill of Lading/LR-RR No. + Date / Motor Vehicle No. | all blank | 671 |

**Sub-screen: Party Details** – same values as the SO (673, 677).

**Stock Item Allocations** – Tracking No.: 1. The List of Tracking Numbers showed "1  2-Nov-26  100 NOS  @ 5,000.00/NOS". Total 100 NOS, 5,00,000.00 (691).

**Lines**
| Line | Qty | Rate | per | Amount | Frame |
|---|---|---|---|---|---|
| Hydraulic Valve | 100 NOS | 5,000.00 | NOS | 5,00,000.00 | 694, 720 |
| Output CGST | | | | 45,000.00 | 711, 720 |
| Output SGST | | | | 45,000.00 | 720 |

| Label | Value | Frame |
|---|---|---|
| Provide GST/e-Way Bill details | No (it was "Yes" at 700 and changed to No) | 700, 720 |
| Narration | blank | 720, 738 |
| Total | 100 NOS, 5,90,000.00 | 720 |

**Sub-screen: Bill-wise Details for: Ganesh Engineering (Up to ₹ 5,90,000.00 Dr)**
| Type of Ref | Name | Due Date / Credit Days (wef 2-Nov-26) | Amount | Dr/Cr | Frame |
|---|---|---|---|---|---|
| New Ref | SI/26-27/0420 | 30 Days (2-Dec-26) | 5,90,000.00 | Dr | 727, 730 |

Total 5,90,000.00 Dr (730).

| Prompt | Answer | Frame |
|---|---|---|
| Accept? Yes or No | The mouse is on **Yes**. | 738 |
| "Do you want to send voucher details for e-Way Bill generation?" | The answer was not visible. The next frame (745) is a blank Sales No. 2, and no e-Way Bill screen appeared. | 744, 745 |

## 5. Journal 1 (advance adjusted)
| Label | Value | Frame |
|---|---|---|
| Voucher type / No. | Journal / 1 | 759, 773 |
| Date | 2-Nov-26, Monday | 773 |

| Dr/Cr | Ledger | Cur Bal | Debit | Credit | Frame |
|---|---|---|---|---|---|
| By (Dr) | Advance From Customers – Ganesh | 0.00 Dr | 1,00,000.00 | | 767, 773 |
| To (Cr) | Ganesh Engineering | 4,90,000.00 Dr | | 1,00,000.00 | 773 |

**Bill-wise Details for: Ganesh Engineering (Up to ₹ 1,00,000.00 Cr)**
| Type of Ref | Name | Due/Credit days (wef 2-Nov-26) | Amount | Dr/Cr | Frame |
|---|---|---|---|---|---|
| Agst Ref | SI/26-27/0420 | 30 Days (2-Dec-26) | 1,00,000.00 | Cr | 784, 787, 792 |

The Pending Bills list showed: SI/26-27/0420, Bill Date 2-Nov-26, Due Date 2-Dec-26, Balance 5,90,000.00 Dr, Final Balance 5,90,000.00 Dr (784).

| Label | Value | Frame |
|---|---|---|
| Totals | 1,00,000.00 / 1,00,000.00 | 792 |
| Narration | blank (the box opened empty) | 792 |
| Saved | the next frame shows Journal No. 2 (795, 800) | 795 |

## 6. Credit Note 1 (sales return)
**Mode and date**
- Opened "As Voucher" mode (803–811).
- Change Voucher Mode (H) list: Item Invoice / Accounting Invoice / As Voucher / Use for Interest Accounting. The mode was changed to Item Invoice; the screen then shows Party A/c name / Ledger account / Name of Item (815, 818, 821).
- Voucher Date dialog (F2): default 3-11-2026. The user typed "1", which became **1-12-2026** (fine frames cn_dt, around 804.5–806).

**Header**
| Label | Value | Frame |
|---|---|---|
| Voucher type / No. | Credit Note / 1 | 891, 977 |
| Date | 1-Dec-26, Tuesday | 818, 891 |
| Party A/c name | Ganesh Engineering | 821, 891 |
| Current balance | 4,90,000.00 Dr | 849, 891 |
| Ledger account | Sales Returns | 849, 891 |

**Sub-screen: Receipt Details + Original Invoice Details**
| Label | Value | Frame |
|---|---|---|
| Tracking No(s) | Not Applicable | 829, 833 |
| Dispatch Doc No. / Dispatched through / Destination / Carrier Name/Agent / Bill of Lading/LR-RR No. + Date / Motor Vehicle No. | blank | 833 |
| Original Invoice No. | SI/26-27/0420 | 833 |
| Original Invoice Date | typed "2-11-2026" (default was 1-Dec-26) | fine cn_od |

**Sub-screen: Party Details** – same values as the SO (838, 834).

**Stock Item Allocations ("Item Allocations for: Hydraulic Valve")**
| Label | Value | Frame |
|---|---|---|
| Tracking No. | Not Applicable | 856 |
| Order No. | Not Applicable. A "New Number" dialog was opened and then left without a value (865, 872). | 856, 865, 872, 877 |
| Quantity / Rate / per / Amount | 5 NOS / 5,000.00 / NOS / 25,000.00 | 877, 882 |

The stock-items list showed Hydraulic Valve (-)100 NOS (849).

| Prompt | Answer | Frame |
|---|---|---|
| Warning "Negative stock. (-)95 NOS – Press any key to continue" | continued | 882 |

**Lines**
| Line | Qty | Rate | per | Amount | Frame |
|---|---|---|---|---|---|
| Hydraulic Valve | 5 NOS | 5,000.00 | NOS | 25,000.00 | 891, 977 |
| Output CGST | | | | 2,250.00 | 957, 977 |
| Output SGST | | | | 2,250.00 | 957, 977 |

**Provide GST details:** Yes (896, 957, 977)

**Sub-screen: Statutory Details – "Additional Details : Local Sales - Taxable"** (this opened twice)
- 1st attempt (897–905): in Reason for Issuing Note the user typed "Ou", which raised an "Error Oops! Spelling Error" box (899). The list showed Not Applicable and 02-Post Sale Discount. The screen was left without a value, and the GST lines were then added (928–948).
- 2nd attempt (963–971):

| Label | Value | Frame |
|---|---|---|
| Reason for Issuing Note | **01-Sales Return** (list: Not Applicable, 01-Sales Return, 02-Post Sale Discount, 03-Deficiency in services, 04-Correction in Invoice, 05-Change in POS, 06-Finalization of Provisional assessment, 07-Others) | 963, 966, 971 |
| Buyer's Debit Note No. | blank | 971 |
| Date | blank | 971 |

**Sub-screen: Bill-wise Details for: Ganesh Engineering (Up to ₹ 29,500.00 Cr)**
| Type of Ref | Name | Due/Credit days (wef 1-Dec-26) | Amount | Dr/Cr | Frame |
|---|---|---|---|---|---|
| Agst Ref | SI/26-27/0420 | 30 Days (2-Dec-26) | 29,500.00 | Cr | 983, 987 |

| Label | Value | Frame |
|---|---|---|
| Total | 5 NOS, 29,500.00 | 977, 993 |
| Narration | "UAT step 8: 5 damaged units returned against SI/26-27/0420 dated 2-Nov-2026" | 993 |
| Saved | the next frame shows Credit Note No. 2, blank | 995 |

## 7. Debit Note 1 (price escalation)
- Mode changed from Item Invoice to **Accounting Invoice** (1011). The screen then shows Party A/c name / Particulars / Rate / per / Amount.

**Header**
| Label | Value | Frame |
|---|---|---|
| Voucher type / No. | Debit Note / 1 | 1003, 1090 |
| Date | 1-Dec-26, Tuesday | 1049, 1090 |
| Party A/c name | Ganesh Engineering | 1014, 1090 |
| Current balance | 4,60,500.00 Dr | 1042, 1090 |

**Sub-screen: Dispatch Details + Original Invoice Details**
| Label | Value | Frame |
|---|---|---|
| Tracking No(s) | Not Applicable | 1025 |
| Carrier Name/Agent / Bill of Lading/LR-RR No. + Date / Motor Vehicle No. | blank | 1025 |
| Original Invoice No. | SI/26-27/0420 | 1025 |
| Original Invoice Date | 2-11-2026 (being typed) | 1025 |

**Sub-screen: Party Details** – same values as the SO (1030).

**Lines**
| Particulars | Rate | per | Amount | Frame |
|---|---|---|---|---|
| Sales – Domestic | | | 9,500.00 | 1049, 1090 |
| Output CGST | | | 855.00. The amount was blank when the ledger was first picked (1058) and was then entered. | 1058, 1084, 1090 |
| Output SGST | | | 855.00 | 1078, 1084, 1090 |

| Label | Value | Frame |
|---|---|---|
| Total | 11,210.00 | 1084, 1090 |
| "Provide GST details" field / Statutory (reason) screen | not seen | — |

**Sub-screen: Bill-wise Details for: Ganesh Engineering (Up to ₹ 11,210.00 Dr)**
| Type of Ref | Name | Due/Credit days (wef 1-Dec-26) | Amount | Dr/Cr | Frame |
|---|---|---|---|---|---|
| Agst Ref | SI/26-27/0420 | 30 Days (2-Dec-26) | 11,210.00 | **Cr** (shown as Cr on screen) | 1114 |

Before the final line there were edits in this screen:
- The amount defaulted to 4,60,500.00 Cr (1099).
- A second "Agst Ref" row was started (1106).
- The final screen shows a single row of 11,210.00 Cr, total 11,210.00 Cr (1114).

| Label | Value | Frame |
|---|---|---|
| Narration | "UAT step 9: price escalation Rs 100 on 95 units kept, against SI/26-27/0420" | 1121 |
| Saved | the next frame shows Debit Note No. 2, blank | 1124 |

## 8. Journal 2 (discount)
| Label | Value | Frame |
|---|---|---|
| Voucher type / No. | Journal / 2 | 1130, 1155 |
| Date | 2-Dec-26, Wednesday (Voucher Date dialog showed 2-12-2026) | 1132, 1155 |

| Dr/Cr | Ledger | Cur Bal | Debit | Credit | Frame |
|---|---|---|---|---|---|
| By (Dr) | Discount Allowed | 10,000.00 Dr | 10,000.00 | | 1134, 1155 |
| To (Cr) | Ganesh Engineering | 4,61,710.00 Dr | | 10,000.00 | 1155 |

**Bill-wise Details for: Ganesh Engineering (Up to ₹ 10,000.00 Cr)**
| Type of Ref | Name | Due/Credit days (wef 2-Dec-26) | Amount | Dr/Cr | Frame |
|---|---|---|---|---|---|
| Agst Ref | SI/26-27/0420 | 30 Days (2-Dec-26) | 10,000.00 | Cr | 1166 |

| Label | Value | Frame |
|---|---|---|
| Totals | 10,000.00 / 10,000.00 | 1168 |
| Narration | "UAT step 10: prompt-payment discount approved by Sales Manager; no GST change" | 1168 |
| Saved | the next frame shows Journal No. 3, blank | 1177 |

## 9. Receipt 2 (balance)
**Header and line**
| Label | Value | Frame |
|---|---|---|
| Voucher type / No. | Receipt / 2 | 1183, 1226 |
| Date | 2-Dec-26, Wednesday | 1183, 1226 |
| Account | HDFC Bank | 1183 |
| Current balance (Account) | 1,00,000.00 Dr before the amount, 5,61,710.00 Dr after | 1183, 1226 |
| Particulars | Ganesh Engineering | 1183 |
| Cur Bal (line) | 4,61,710.00 Dr before, 0.00 Cr after | 1183, 1226 |
| Amount | 4,61,710.00 | 1201, 1226 |

**Sub-screen: Bill-wise Details for: Ganesh Engineering (Up to ₹ 4,61,710.00 Cr)**
| Type of Ref | Name | Due/Credit days (wef 2-Dec-26) | Amount | Dr/Cr | Frame |
|---|---|---|---|---|---|
| Agst Ref | SI/26-27/0420 | 30 Days (2-Dec-26) | 4,61,710.00 | Cr | 1197 |

**Sub-screen: Bank Allocations for: HDFC Bank (For: 4,61,710.00)**
| Label | Value | Frame |
|---|---|---|
| Transaction Type | **e-Fund Transfer**. It defaulted to Cheque/DD and was changed; the list showed Cheque/DD, e-Fund Transfer, UPI, Others. | 1206, 1217, 1218 |
| Amount | 4,61,710.00 | 1218 |
| Inst No. | blank | 1218 |
| Inst Date | 2-Dec-26 | 1218 |
| Bank Name | blank | 1218 |

| Label | Value | Frame |
|---|---|---|
| Total | 4,61,710.00 | 1226 |
| Narration | "UAT step 11: balance received by NEFT, allocated to SI/26-27/0420; nothing left open" | 1226 |

After saving, Receipt No. 3 (2-Dec-26) opened blank. A "Quit? Yes or No" box followed (1236), and the screen then went to the Gateway of Tally (1238). Gateway: Current period 1-Apr-26 to 31-Mar-27; Current date Wednesday, 2-Dec-2026; Date of last entry 2-Dec-26.

---

## 10. Report: Ledger Vouchers – Ganesh Engineering
Opened via Go To → "Ledger Vouchers" (Common Reports) (1245).
Columns: Date | Particulars | Vch Type | Vch No. | Debit | Credit.

**View A: period 1-Dec-26 to 2-Dec-26** (1251, 1256)
| Date | Particulars | Vch Type | Vch No. | Debit | Credit |
|---|---|---|---|---|---|
| 1-Dec-26 | Sales Returns | Credit Note | 1 | | 29,500.00 |
| 1-Dec-26 | Sales – Domestic | Debit Note | 1 | 11,210.00 | |
| 2-Dec-26 | Discount Allowed | Journal | 2 | | 10,000.00 |
| 2-Dec-26 | HDFC Bank | Receipt | 2 | | 4,61,710.00 |

Footer: Opening Balance 4,90,000.00 (Dr column); Current Total 11,210.00 / 5,01,210.00; Closing Balance blank.

**Change Period** (1262): From 1-4-2026, To 2-12-2026.

**View B: period 1-Apr-26 to 2-Dec-26** (1270)
| Date | Particulars | Vch Type | Vch No. | Debit | Credit |
|---|---|---|---|---|---|
| 2-Nov-26 | Sales – Domestic | Sales | 1 | 5,90,000.00 | |
| 2-Nov-26 | Advance From Customers – Ganesh | Journal | 1 | | 1,00,000.00 |
| 1-Dec-26 | Sales Returns | Credit Note | 1 | | 29,500.00 |
| 1-Dec-26 | Sales – Domestic | Debit Note | 1 | 11,210.00 | |
| 2-Dec-26 | Discount Allowed | Journal | 2 | | 10,000.00 |
| 2-Dec-26 | HDFC Bank | Receipt | 2 | | 4,61,710.00 |

Footer: Opening Balance blank; Current Total 6,01,210.00 / 6,01,210.00; Closing Balance blank.

## 11. Report: Trial Balance
Opened via Go To "Trial" → Trial Balance (Common Reports) (1277).
Header: Sahyadri Hydraulics Pvt Ltd, 1-Apr-26 to 2-Dec-26, Closing Balance, Debit | Credit (1292, 1307).

| Particulars | Debit | Credit |
|---|---|---|
| Opening Stock | | |
| Discount Allowed | 10,000.00 | |
| HDFC Bank | 5,61,710.00 | |
| Output CGST | | 43,605.00 |
| Output SGST | | 43,605.00 |
| Sales Returns | 25,000.00 | |
| Sales – Domestic | | 5,09,500.00 |
| **Grand Total** | **5,96,710.00** | **5,96,710.00** |

Ganesh Engineering and Advance From Customers – Ganesh are not listed (they have nil balances). From 1307 on, the Windows Snipping Tool is on screen, and from about 1309 the screen is no longer TallyPrime.

---

## Prompts and screens that appeared (summary)
| When | Prompt / screen | Answer | Frame |
|---|---|---|---|
| before SO | Activate Sales Order voucher type? | Yes (cursor) | 472 |
| before DN | Activate Delivery Note voucher type? | Yes (cursor) | 596 |
| DN save | Send voucher details for e-Way Bill generation? | not visible (mouse on No); no e-Way screen followed | 647 |
| Sales save | Accept? | Yes (mouse) | 738 |
| Sales save | Send voucher details for e-Way Bill generation? | not visible; no e-Way screen followed | 744 |
| CN | Change Voucher Mode → Item Invoice | — | 815–818 |
| CN | Voucher Date dialog 3-11-2026 → 1-12-2026 | — | fine cn_dt |
| CN item | Warning: Negative stock (-)95 NOS | key pressed | 882 |
| CN statutory | Error "Oops! Spelling Error" (typed "Ou") | left the screen, re-entered later | 899 |
| DN (debit) | Change Voucher Mode → Accounting Invoice | — | 1011 |
| J2 | Voucher Date 2-12-2026 | — | 1132 |
| end | Quit? Yes or No | went to Gateway (Yes) | 1236, 1238 |

## Could not read / not confirmed
1. The "Accept?" box for SO, Receipt 1, DN, Journal 1, CN, Debit Note, Journal 2 and Receipt 2 was not caught in a 1-s frame. Each voucher's save is inferred only from the next blank voucher number.
2. The key pressed at both e-Way Bill prompts (647, 744) is not visible.
3. The SO date change from 1-Apr-26 to 1-Nov-26 happened between 486 and 490. The date dialog itself is not in a 1-s frame.
4. The CN Original Invoice Date: I saw only the typed text "2-11-2026", not the formatted value after Enter. The same applies to the Debit Note (1025).
5. The Sales invoice shows no separate "Reference no." field. SI/26-27/0420 appears only as the bill-wise ref name and the voucher No. is 1. The same applies to the SO: Tally No. is 1 and "SO 0391" is the Order no.
6. No "Provide GST details" field or reason/statutory screen was seen on the Debit Note, so the GST reason for the Debit Note is not recorded.
7. The Debit Note bill-wise line reads "Cr" (1114) even though the screen header says "Up to ₹ 11,210.00 Dr". This is recorded as shown.
