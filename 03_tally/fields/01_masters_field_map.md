# Step 0 · Masters: every Tally field in the video → where our app stores it

| Date | Who | Input | Effect |
|---|---|---|---|
| 03-Dec-2026 | Screen audit | Table names brought up to date after step 0 (0007: `tally.company` → `fin.book`, F11 → `fin.book_setting`, check credit days → `fin.debtor_account`) and 0009 (UQC optional). Findings: [04_screen_audit.md](04_screen_audit.md) | This map |
| 02-Dec-2026 | Reviewer agent | 23 findings ([review](checks/2026-12-02_review_masters_map.md)): Ganesh's GSTIN status is not shown in Tally (not 'active'); books beginning is a book fact, not P&C's operated_party.since; our bank account is core's fin.party_bank_account; HDFC frame is t_0247 | Applied below and in migration 0005 |
| 02-Dec-2026 | Bijay | "I should see the exact same data filled in my application as in the video … backend very careful … GST registration is already in party for us, this customer is also a party … analyse the relation between P&C and accounting first" | This map. Read from the video frames (cited), decided with [00_pnc_alignment.md](00_pnc_alignment.md) |

**Owner:** **P&C** = schema `pc` (we write only what P&C's own rules allow) · **Core** = `fin` (rev 19, unchanged) · **Ours** = schema `tally` (each table PROPOSED, with the question to its future owner) · **UI** = a screen choice, nothing stored · **n/a** = Tally's own machinery, not business data.
**Frames:** `03_tally/fields/frames/all/t_NNNN.jpg`, NNNN = second of `05_verification/runs/2026-12-01_S2_tally.mp4`.

## 1. Company Creation (Alt+K) · frame t_0057

| Tally field | Video value | Owner | Table.column | Note |
|---|---|---|---|---|
| Company Data Path | C:\Users\bijay\Downloads\100000 (1)\100000 | n/a | – | Tally's file folder |
| Company Name | Sahyadri Hydraulics Pvt Ltd | P&C | `pc.party.legal_name` (party_kind organization) | Not copied into `tally.company` any more (B6) |
| (legal form, implied by "Pvt Ltd") | – | P&C | `pc.party.legal_form_code` = IN_PVT_LTD | Only when the user picks it; Tally does not ask |
| Mailing Name | Sahyadri Hydraulics Pvt Ltd | Book | `fin.book.mailing_name` (0007) | The name Tally prints. Q: a `pc.party_trade_name` when it differs? |
| Address (2 lines) | Plot 18, Peenya Industrial Area / Bengaluru | P&C | `pc.business_location.address_lines` ("Head office") | |
| State | Karnataka | P&C | `pc.business_location.administrative_area_code` = IN-KA | Picked from a list of states (`fin.gst_state_code`), not typed as 29 |
| Country | India | P&C | `pc.business_location.country_code` = IN | |
| Pincode | 560058 | P&C | `pc.business_location.postal_code` | |
| Telephone, Mobile (+91) | empty | P&C | `pc.contact_point` channel phone, on the company's **general destination** contact | Field on screen; nothing stored when empty (R7) |
| Fax | empty | P&C | (no fax channel in P&C) | **Q to P&C**: fax as a phone route? Field shown; refused if typed until answered |
| E-mail | empty | P&C | `pc.contact_point` channel email (same contact) | |
| Website | empty | P&C | `pc.contact_point` channel url (same contact) | |
| Base Currency symbol / Formal name | ₹ / INR | Book | `fin.book.base_currency_symbol`, `base_currency_code` (0007) | |
| Financial year beginning from | 1-Apr-26 | Core | `fin.fiscal_year` (2026-27, 2027-28) | |
| Books beginning from | 1-Apr-26 | Book | `fin.book.books_from` (0007) | `pc.operated_party.since` stays empty: it means "since when we operate this business", which Tally never asks |
| (PAN: not asked by Tally) | – | P&C | `pc.party_identifier` IN_PAN, scope IN, **standing NULL** | Taken from the GSTIN at GST Details, as Tally does |

## 2. Company Features (F11) · frame t_0083

Since 03-Dec (migration 0007): each switch is a row of `fin.setting_definition` (with its concern) and its answer a dated `fin.book_setting` row from the books beginning; `tally.f11_screen` keeps only the screen layout. A feature that changes accounting is **also** a core book setting where core has one (`fin.book_setting`: `inventory_mode` = periodic because Integrate Accounts with Inventory = Yes and the book keeps stock at period end). A feature our app cannot do yet is **refused** if switched to Yes (honest, not ignored).

| Section | Feature | Video | Our app |
|---|---|---|---|
| – | Show more features / Show all features | Yes / Yes | UI only |
| Accounting | Maintain Accounts | Yes | Stored; must be Yes |
| | Enable Bill-wise entry | Yes | Stored; drives the bill-wise screen (tally.bill_allocation) |
| | Enable Cost Centres | No | Stored; Yes refused (not built) |
| | Enable Interest Calculation | No | Stored; Yes refused |
| Inventory | Maintain Inventory | Yes | Stored |
| | Integrate Accounts with Inventory | Yes | Stored + `fin.book_setting` inventory_mode = periodic |
| | Enable multiple Price Levels | No | Stored; Yes refused |
| | Enable Batches / Maintain Expiry Date | No / No | Stored; Yes refused |
| | Enable Job Order Processing | No | Stored; Yes refused |
| | Enable Cost Tracking / Job Costing | No / No | Stored; Yes refused |
| | Use Discount column in invoices | No | Stored; Yes refused |
| | Use separate Actual and Billed Quantity columns | No | Stored; Yes refused |
| Taxation | Enable Goods and Services Tax (GST) | Yes | Stored; opens GST Details (§3) |
| | Set/Alter Company GST Rate and Other Details | No | Stored (company-level rate not used) |
| | Enable TDS / TCS / VAT / Excise / Service Tax | No ×5 | Stored; Yes refused |
| Online Access | Enable Browser Access for Reports | Yes | Stored (Tally-only, no effect here) |
| | Enable Tally.NET Services | No | Stored (Tally-only) |
| Payroll | Maintain Payroll / Payroll Statutory | No / No | Stored; Yes refused |
| Others | Enable Payment Request (link / QR) | No | Stored; Yes refused |
| | Enable multiple addresses | No | Stored; Yes refused |
| | Mark modified vouchers | No | Stored; Yes refused |

## 3. GST Details (GST Registration) · frame t_0124

The GSTIN is a fact of the party (P&C); the GSTIN as "the branch every voucher is kept under" is core (`fin.branch`). What neither has yet goes to **Ours** `tally.gst_registration_detail`, keyed by the GSTIN's `party_identifier_id`, dated.

| Tally field | Video | Owner | Table.column | Note |
|---|---|---|---|---|
| Registration status | Active | P&C | `pc.party_identifier.standing_code` = active | |
| State | Karnataka | P&C | `pc.party_identifier.jurisdiction_scope_code` = IN-KA | Must equal the company's state (checked) |
| Registration type | Regular | Ours → **Q1 P&C** | `tally.gst_registration_detail.registration_type` | Core has it only for customers (`fin.debtor_tax_registration.registration_type`) |
| Assessee of Other Territory | No | Ours → Q1 P&C | `…assessee_of_other_territory` | |
| GSTIN/UIN | 29AABCS4821K1Z5 | P&C | `pc.party_identifier.value` (IN_GST) | Checked: state 29, PAN inside = company PAN, **check digit** (as Tally) |
| Periodicity of GSTR-1 | Monthly | Ours → Q core | `…gstr1_periodicity` | A filing obligation of our GSTIN |
| GST Username / Mode of Filing | empty / Not Applicable | Ours | `…gst_username`, `…mode_of_filing` | Tally's portal link; no effect here |
| e-Invoicing applicable | No | Ours → Q core | `…einvoice_applicable` | Today wrongly on the customer in core (`fin.debtor_account.e_invoice_applicable`: a company setting) |
| e-Way Bill applicable / from / intrastate | Yes / 1-Apr-26 / Yes | Ours → Q core | `…eway_bill_applicable`, `…eway_bill_from`, `…eway_bill_intrastate` | Read by the delivery note and the invoice |
| (the GSTIN as our branch) | – | Core | `fin.branch` (gst_identifier_id, business_location_id) | As today |
| Create another GST Registration | No | UI | – | One GSTIN per company for now |

## 4. Ledgers (Create → Ledger) · frames t_0205, 0223, 0233, 0247 (HDFC Bank), 0265, 0301, 0336

Every ledger: **Core** `fin.ledger_account` (name, kind, parent head, account_type for tax ledgers) + **Ours** `tally.ledger_profile` (Tally's group and every Tally-only option below). The customer is different (§5).

| Tally field | Sales – Domestic | Output CGST / SGST | HDFC Bank | Advance From Customers – Ganesh | Sales Returns | Discount Allowed | Stored in |
|---|---|---|---|---|---|---|---|
| Name | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `fin.ledger_account.display_name` |
| (alias) | – | – | – | – | – | – | `tally.ledger_profile.alias` |
| Under | Sales Accounts | Duties & Taxes | Bank Accounts | Current Liabilities | Sales Accounts | Indirect Expenses | `ledger_profile.tally_group_code` + `fin.ledger_account.parent_account_code` |
| Type of Ledger | Not Applicable | – | – | – | Not Applicable | Not Applicable | `ledger_profile.type_of_ledger` |
| Type of Duty/Tax · Tax type | – | GST · CGST / SGST | – | – | – | – | `ledger_profile.type_of_duty`, `tax_type`; core `account_type` output_cgst / output_sgst |
| Percentage of calculation · Rounding method | – | 0 % · (none) | – | – | – | – | `ledger_profile.percentage_of_calculation`, `rounding_method` |
| Include in Assessable Value calculation | Not Applicable | – | – | Not Applicable | Not Applicable | Not Applicable | `ledger_profile.include_in_assessable_value` |
| GST applicability | Applicable | – | – | – | Applicable | Not Applicable | `ledger_profile.gst_applicable` |
| HSN/SAC Details · HSN/SAC · Description | As per Company/Group · – · – | – | – | – | As per Company/Group | – | `ledger_profile.hsn_sac_details`, `hsn_sac`, `hsn_description` |
| GST Rate Details · Taxability · GST Rate | As per Company/Group · – · 0 % | – | – | – | As per Company/Group · – · 0 % | – | `ledger_profile.gst_rate_details`, `taxability_type`, `gst_rate` |
| Type of Supply | Goods | – | – | – | Goods | – | `ledger_profile.type_of_supply` |
| Mailing Name · Address · State · Country · Pincode | – | – | HDFC Bank · – · Karnataka · India · – | Advance From Customers – Ganesh · – · Karnataka · India · – | – | – | `ledger_profile.mailing_name`, `mailing_address_lines`, `mailing_state_gst_code`, `mailing_country_code`, `mailing_pincode` (a ledger that is not a party: Tally print details only) |
| Provide bank details | No | No | – | No | No | No | UI |
| Bank: A/c Holder · A/c No · IFS · SWIFT · Bank Name · Branch · Bank configuration | – | – | Sahyadri Hydraulics Pvt Ltd · – · – · – · Not Applicable · – · No | – | – | – | **Core** `fin.party_bank_account` (party = our company: account no, IFSC, holder = beneficiary, bank name, branch) + **Ours** `tally.bank_ledger_account` (which ledger, SWIFT: Q7). Nothing written while A/c No is empty, as in the video |
| PAN/IT No. | – | – | – | – | – | – | `ledger_profile.pan` (a ledger that is not a party) |
| Registration type · GSTIN · Set/Alter additional GST details (non-party) | – | – | (GSTIN) – | Regular · – · No | – | – | `ledger_profile.registration_type`, `gstin`; the last is a screen choice |
| Opening Balance (on 1-Apr-26) | – | – | – | – | – | – | Empty in the video. A non-zero opening balance needs an opening entry: **gap** (refused until built) |

## 5. The customer: Ganesh Engineering (a ledger under Sundry Debtors) · frame t_0376

Ganesh is a **party** (P&C), exactly like our company; the account is core; Tally-only options are ours.

| Tally field | Video value | Owner | Table.column |
|---|---|---|---|
| Name (the ledger) | Ganesh Engineering | Core | `fin.debtor_account.account_name` |
| (alias) | – | Ours | `tally.customer_profile.alias` |
| Under | Sundry Debtors | Core | `fin.debtor_account.ledger_account_code` (the receivables ledger) |
| Maintain balances bill-by-bill | Yes | Core (party setting) | `fin.debtor_account.bill_wise_tracking` |
| Default credit period | 30 Days | Core (party setting) | `fin.debtor_account.credit_days` |
| Check for credit days during voucher entry | No | Account | `fin.debtor_account.check_credit_days` (0007, beside credit_days) |
| Mailing Name | Ganesh Engineering | P&C | `pc.party.legal_name` (P2: "mailing name → party.legal_name") |
| Address (2 lines) | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru | P&C | `pc.business_location.address_lines` (Ganesh's own) + core `fin.debtor_location` usage bill_to |
| State · Country · Pincode | Karnataka · India · 560044 | P&C | `pc.business_location.administrative_area_code` IN-KA, `country_code` IN, `postal_code` |
| Provide bank details | No | UI | (if Yes: core `fin.party_bank_account`) |
| PAN/IT No. | AAPFG7315M | P&C | `pc.party_identifier` IN_PAN, scope IN, standing NULL — **typed**, checked against the GSTIN |
| Registration type | Regular | Core | `fin.debtor_tax_registration.registration_type` = regular |
| GSTIN/UIN | 29AAPFG7315M1ZQ | P&C + Core | `pc.party_identifier` IN_GST, scope IN-KA, **standing NULL** (Tally shows no status for a customer: not known); `fin.debtor_tax_registration.party_identifier_id` |
| Set/Alter additional GST details | No | UI | – |
| (customer of our company) | – | P&C | `pc.party_standing` customer of our operated party; `fin.debtor_account.party_standing_id` |
| Opening Balance | – | gap if non-zero | – |

## 6. Unit (Create → Unit) · frame t_0400 (empty form) + run log M12: the typed values are in no frame (typed within one second)

**Ours** `tally.unit` (moved out of core's `inv` schema: core has no unit table; Q core inventory).

| Tally field | Video value | Column |
|---|---|---|
| Type | Simple | `unit_type` (simple only; compound refused) |
| Symbol | NOS | `symbol` |
| Formal name | Numbers | `formal_name` |
| Unit Quantity Code (UQC) | NOS-NUMBERS | `uqc` = NOS (may be empty = Tally's "Not Applicable", 0009) |
| Number of decimal places | 0 | `decimal_places` |

## 7. Stock Item (Create → Stock Item) · frame t_0438

**Ours** `tally.stock_item` (moved out of `inv`; Q core inventory).

| Tally field | Video value | Column |
|---|---|---|
| Name · (alias) | Hydraulic Valve · – | `display_name`, `alias` |
| Under | Primary | `stock_group` (only Primary until stock groups are built) |
| Units | NOS | `unit_symbol` |
| GST applicability | Applicable | `gst_applicable` |
| HSN/SAC Details | Specify Details Here | `hsn_sac_details` |
| HSN/SAC · Description | 8481 · Valves | `hsn_sac`, `hsn_description` |
| GST Rate Details | Specify Details Here | `gst_rate_details` |
| Taxability Type | Taxable | `taxability_type` |
| GST Rate | 18 % | `gst_rate` |
| Type of Supply | Goods | `type_of_supply` |
| Rate of Duty (eg 5) | – | `rate_of_duty` |
| Opening Balance: Quantity · Rate · Value | – | Empty in the video; non-zero refused (opening stock not built: gap) |

## 8. Open questions this map raises

| # | To | Question |
|---|---|---|
| Q1 | P&C | Registration type / other territory of a GSTIN (ours meanwhile) |
| Q2 | P&C | Standing type `customer` not seeded (A3) |
| Q3 | P&C | Partnership legal form (Ganesh's PAN is a firm's: 4th letter F) not seeded (A4) |
| Q4 | P&C | Fax: no channel |
| Q5 | P&C | Mailing name ≠ legal name: a trade name? |
| Q6 | Core | Base currency, GSTR-1 periodicity, e-invoice, e-way bill as book or branch settings |
| Q7 | Core | Our own bank account details (bank ledger) |
| Q8 | Core | "Check for credit days during voucher entry" as a party setting |
| Q9 | Core (inventory) | Unit and stock item masters (ours meanwhile, outside core's `inv` schema) |
| Q10 | Core | Opening balances (ledgers, stock): no event yet |

## 9. Built and checked (2-Dec-2026)

- Migration `0005_masters_fields.sql`: P&C's catalogues and checks on the pc stand-in; every column above.
- Test `app/server/test/ganesh.e2e.test.ts` step 0: each value of the video is asserted in its table and column.
- Robot run through the screens (`Create → Company → F11 → GST Details → 8 ledgers → unit → item`): every value lands as mapped. One miss found and fixed: Discount Allowed had State = Karnataka saved; the video shows it empty.
