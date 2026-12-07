# Event 001 · every field of the set-up screens, and where it belongs

4 December 2026 · Bijay (Tally maker app) for the Accounting Engine (Aryan) · sample data only

`fields.md` lists the invoice screen. This file lists **the set-up screens** the invoice needed (the order of
`setup.md`), field by field, with the value of the Event 001 run and where we think each belongs:
**ENG** the engine · **PNC** Parties and Contacts · **APP** our app keeps it (a Tally setting or a screen choice) ·
**OTHER** another owner (inventory). Screens: `screens/tally/setup_01` … `setup_10b`. A field Tally shows but the run
left empty is listed too, with "–".

**For you (ENG):** the rows marked ENG are what our app would need the engine to hold or give back. Anything marked
APP stays with us; tell us if you see one that should be yours.

## 1. Company Creation (Alt+K > Create) · `setup_01`

| Field | Event 001 | Where | Note |
|---|---|---|---|
| Company Data Path | (Tally's folder) | – | Tally's files; nothing to keep |
| Company Name | UAT Valves Private Limited | PNC | Our own party's legal name (own party 852e36a7-…) |
| Mailing Name | UAT Valves Private Limited | APP | The printed name; PNC if it differs from the legal name (trade name, open with Shivaprasad) |
| Address (2 lines) | Plot 18, Peenya Industrial Area / Bengaluru | PNC | Our business location |
| State | Karnataka | PNC | Also gives `place_of_supply` logic: same state → CGST + SGST |
| Country · Pincode | India · 560058 | PNC | |
| Telephone · Mobile · Fax · E-mail · Website | – | PNC | Contact routes; P&C has no fax route yet |
| Base Currency symbol · Formal name | ₹ · INR | ENG | The book's currency |
| Financial year beginning from | 1-Apr-26 | ENG | The book's financial year (periods) |
| Books beginning from | 1-Apr-26 | ENG | The first date the book takes entries |

## 2. Company Features (F11) · `setup_02`

Tally opens a new company with **"Show more features: No"** and these 7 rows. All are Tally settings (APP); three
decide what the invoice carries.

| Field | Event 001 | Where | Note |
|---|---|---|---|
| Maintain Accounts | Yes | APP | |
| Enable Bill-wise entry | Yes | APP → ENG | Decides that the customer line carries a bill (`lines[0].bill`) |
| Maintain Inventory · Integrate Accounts with Inventory | Yes · Yes | APP → OTHER | Item lines (`app_extras.sales.items`) |
| Enable Goods and Services Tax (GST) | Yes | APP → ENG | Decides that the GST facts and tax lines exist |
| Set/Alter Company GST Rate and Other Details | No | APP | |
| Enable Tax Deducted at Source (TDS) | No | APP | ENG once TDS is built |

The other 21 rows appear only with "Show more features: Yes" (Online Access, Payroll, Others, more inventory and tax
switches). Event 001 does not use them; they stay at Tally's defaults and are not shown in our app. List:
`06_gaps/ui_next_part.md` in our repo.

## 3. GST Registration (Create > Statutory Masters > GST Registration) · `setup_03`

| Field | Event 001 | Where | Note |
|---|---|---|---|
| Registration status | Active | PNC | |
| State | Karnataka | PNC | |
| Registration type | Regular | PNC | Open with Shivaprasad (his GST registration type question) |
| Assessee of Other Territory | No | PNC | |
| GSTIN/UIN | 29AAECU0000U1Z1 | PNC → ENG | `facts.own_gstin`; your number series is per GSTIN |
| Periodicity of GSTR-1 | Monthly | APP | A filing setting |
| GST Username · Mode of Filing | – · Not Applicable | APP | Tally's portal link |
| e-Invoicing applicable | No | APP | |
| e-Way Bill applicable · Applicable from · for intrastate | Yes · 1-Apr-26 · Yes | APP | Asked on the invoice (fields.md D) |
| Create another GST Registration | No | APP | One GSTIN: no "From" choice on the invoice |

## 4. Ledgers Sales – Domestic, Output CGST, Output SGST (Create > Ledger) · `setup_04` – `setup_06`

| Field | Sales – Domestic | Output CGST · Output SGST | Where | Note |
|---|---|---|---|---|
| Name | Sales – Domestic | Output CGST · Output SGST | ENG | Your accounts (by name in event.json until you give ids) |
| (alias) | – | – | APP | |
| Under | Sales Accounts | Duties & Taxes | ENG | Your account head (Sales Accounts → income; Duties & Taxes → current liabilities) |
| Type of Ledger | Not Applicable | – | APP | |
| Type of Duty/Tax · Tax type | – | GST · CGST / SGST | ENG | Which tax head the account is |
| Percentage of calculation · Rounding method | – | 0 % · Not Applicable | APP | |
| Include in Assessable Value calculation | Not Applicable | – | APP | |
| GST applicability | Applicable | – | APP | |
| HSN/SAC Details · GST Rate Details | As per Company/Group · As per Company/Group | – | APP | The item's HSN and rate are used |
| Type of Supply | Goods | – | APP | |
| Mailing Name · Address · State · Country · Pincode | – | – | APP | Print details of a ledger that is not a party |
| Provide bank details | No | No | APP | |
| PAN/IT No. | – | – | APP | |
| Opening Balance | – | – | ENG | An opening entry (none in Event 001) |

## 5. The customer Ganesh Engineering (Create > Ledger, under Sundry Debtors) · `setup_07`

| Field | Event 001 | Where | Note |
|---|---|---|---|
| Name | Ganesh Engineering | PNC → ENG | The party (counterparty dcd8f864-…); the engine keeps only the id |
| (alias) | – | APP | |
| Under | Sundry Debtors | ENG | Your Trade Receivables |
| Maintain balances bill-by-bill | Yes | ENG | Open items per bill |
| Default credit period | 30 Days | Sales agreement (M13) | Gives `facts.due_date`; agreed with Shivaprasad: not P&C |
| Check for credit days during voucher entry | No | APP | |
| Mailing Name | Ganesh Engineering | PNC | |
| Address · State · Country · Pincode | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru · Karnataka · India · 560044 | PNC | State gives `place_of_supply` 29 |
| Provide bank details | No | APP | |
| PAN/IT No. | AAPFG7315M | PNC | |
| Registration type | Regular | PNC | Tally's 12 types: Shivaprasad's folder `ship-to-and-registration-type` |
| GSTIN/UIN | 29AAPFG7315M1ZQ | PNC | |
| Set/Alter additional GST details | No | APP | |
| Opening Balance | – | ENG | |

## 6. Unit (Create > Unit) · `setup_08`

| Field | Event 001 | Where |
|---|---|---|
| Type · Symbol · Formal name | Simple · NOS · Numbers | OTHER (inventory) |
| Unit Quantity Code (UQC) | NOS-NUMBERS | OTHER |
| Number of decimal places | 0 | OTHER |

## 7. Stock Item (Create > Stock Item) · `setup_09`

| Field | Event 001 | Where | Note |
|---|---|---|---|
| Name · (alias) · Under · Units | Hydraulic Valve · – · Primary · NOS | OTHER | `app_extras.sales.items` |
| GST applicability · HSN/SAC Details · HSN | Applicable · Specify Details Here · 8481 | OTHER | HSN on the invoice line |
| GST Rate Details · Taxability Type · GST Rate | Specify Details Here · Taxable · 18 % | OTHER → ENG | The rate gives the tax facts (cgst, sgst) |
| Type of Supply · Rate of Duty | Goods · – | OTHER | |
| Opening Balance: Quantity · Rate · Value | – | OTHER | |

## 8. The number (Alter > Voucher Type > Sales) · `setup_10a`, `setup_10b`

| Field | Event 001 | Where | Note |
|---|---|---|---|
| Method of Voucher Numbering | Automatic | APP | Decides whether the number can be typed |
| Numbering behaviour · Show unused numbers | Retain Original Voucher No. · Yes | APP | |
| Starting Number · Width · Prefill with zero | 420 · 4 · Yes | APP | |
| Restart Numbering | 1-Apr-26 · 420 · Yearly | APP | |
| Prefix Details | 1-Apr-26 · SI/26-27/ | APP | |
| Prevent creating duplicate Voucher Nos | No (Tally's default; shown only for Manual Override and Manual) | APP → ENG | Your `repeated_invoice_no` rule: discussed separately |
| (the number itself) | SI/26-27/0420 | ENG | `facts.invoice_no` |
