# Event 001 · the least set-up TallyPrime needed before posting the invoice

TallyPrime EDU, run on 3-Dec-2026 with a new, empty company. In order; only what this invoice needed. Menu paths are
TallyPrime's (Gateway of Tally, or Alt+K / Alt+G). Screenshots in `screens/`. Values Aryan did not give (addresses,
PINs, the customer's PAN and GSTIN) come from the same company in our earlier S2 run. The set-up screenshots named in
the last column are in `extra/screens/`.

| # | What | Menu path in TallyPrime | Fields set (everything else left at Tally's default) | Screen |
|---|---|---|---|---|
| 1 | Company | Alt+K Company > Create | Company Name **UAT Valves Private Limited**; Mailing Name same; Address Plot 18, Peenya Industrial Area / Bengaluru; State **Karnataka**; Country India; Pincode 560058; Financial year beginning from **1-Apr-26**; Books beginning from 1-Apr-26; Base Currency ₹, INR. Telephone, mobile, fax, e-mail, website left empty | `setup_01` (data path blacked out) |
| 2 | Company Features (F11) | Shown by Tally right after the company is created (later: F11) | Left at Tally's defaults: Maintain Accounts Yes, Enable Bill-wise entry Yes, Maintain Inventory Yes, Integrate Accounts with Inventory Yes, Enable Goods and Services Tax (GST) Yes, Set/Alter Company GST Rate and Other Details No, Enable Tax Deducted at Source (TDS) No | `setup_02` |
| 3 | GST registration of the company | Gateway > Create > GST Registration (under Statutory Masters). Tally had already made "Karnataka Registration" from the company's state, so the screen opened as GST Registration Alteration | State Karnataka; Registration type Regular; Assessee of Other Territory No; **GSTIN/UIN 29AAECU0000U1Z1**; Periodicity of GSTR-1 Monthly; e-Way Bill applicable Yes, from 1-Apr-26, for intrastate Yes; e-Invoicing No | `setup_03` |
| 4 | Sales ledger | Create > Ledger | Name **Sales – Domestic**; Under **Sales Accounts**; GST applicability Applicable; HSN/SAC and GST Rate details "As per Company/Group"; **Type of Supply: Goods** (Tally's default here is Services) | `setup_04` |
| 5 | Output CGST ledger | Create > Ledger | Name **Output CGST**; Under **Duties & Taxes**; **Type of Duty/Tax: GST** (Tally's default is Others); Tax type CGST; Percentage of calculation 0 %; Rounding method Not Applicable | `setup_05` |
| 6 | Output SGST ledger | Create > Ledger | As 5, Name **Output SGST**, Tax type SGST/UTGST | `setup_06` |
| 7 | The customer | Create > Ledger | Name **Ganesh Engineering**; Under **Sundry Debtors**; Maintain balances bill-by-bill Yes; **Default credit period 30 Days**; Check for credit days No; Address 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru; State Karnataka; Country India; Pincode 560044; PAN AAPFG7315M; Registration type Regular; GSTIN/UIN 29AAPFG7315M1ZQ | `setup_07` |
| 8 | Unit | Create > Unit | Type Simple; Symbol **NOS**; Formal name Numbers; UQC NOS-NUMBERS; Number of decimal places 0 | `setup_08` |
| 9 | Stock item | Create > Stock Item | Name **Hydraulic Valve**; Under Primary; Units NOS; GST applicability Applicable; HSN/SAC Details "Specify Details Here", **HSN 8481**; GST Rate Details "Specify Details Here", Taxability Taxable, **GST Rate 18 %**; Type of Supply Goods. No opening stock, no godown | `setup_09` |
| 10 | The invoice number (only so that Tally's own number is SI/26-27/0420) | Alter > Voucher Type > Sales > Set/Alter additional numbering details: Yes | Starting Number 420; Width of Numerical Part 4; Prefill with zero Yes; Restart Numbering 1-Apr-26, 420, Yearly; Prefix Details 1-Apr-26, "SI/26-27/". Method stays Automatic, Retain Original Voucher No. | `setup_10a` (Tally's defaults), `setup_10b` |

**Not needed** for this invoice: groups (Tally's 28 are built in), a godown (Tally uses "Main Location"), a stock group,
a bank or cash ledger, opening balances, a price list, cost centres, the Sales voucher type itself (it ships active).
Without step 10 the invoice still posts, with Tally's default numbering (Starting Number 1 on `setup_10a`); we did not post one that way.

**The invoice itself** (`invoice_00` … `invoice_09`): Gateway > Vouchers > F8 Sales; F2 date 2-12-26; Ctrl+H Change Mode
→ Item Invoice; Party A/c name Ganesh Engineering → Dispatch Details (left empty) → Party Details (as filled by Tally);
Sales ledger Sales – Domestic; Hydraulic Valve, 100, 5000; End of List; Output CGST and Output SGST (Tally fills 45,000
each); Provide GST/e-Way Bill details Yes → Additional Details (left empty); Bill-wise Details New Ref SI/26-27/0420,
30 Days; Narration empty; Accept Yes; "send for e-Way Bill generation?" No.

**In our app** the Create menu lists the same masters in this order (Company, F11, GST Details, Ledger, Unit, Stock Item,
Voucher Type: Sales). For the app screenshots the masters were entered through its API with the same values;
`extra/screens/app_01` … `app_03` show the voucher type numbering entered on the screen.
