# Customer module (T12): what each fin field is

| Date | Who | What | Effect |
|---|---|---|---|
| 27-Nov-2026 | Vijay | "Per table: how many fields are core accounting, how many sales, etc." | First version (5 owners, P&C included) |
| 27-Nov-2026 | Vijay | "The sub-ledger is core: is the debtor account approach wrong?" | The design is right; `ledger_account` + `debtor_account` belong in Books core, T12 only writes them |
| 30-Nov-2026 | Vijay | "Only the fin tables: core accounting, company setting, customer / vendor setting (like MSME)" | P&C tables left out |
| 30-Nov-2026 | Vijay | "Why are journal entry and journal line not there?" · "Check anything else you left" | All 24 fin tables of rev 19 added |
| 02-Dec-2026 | Vijay | P&C's draft "Branches are parties" (PR #57) | Question 6 added in §7; nothing else changes until P&C approves it |
| 30-Nov-2026 | Vijay | "How are credit days and payment terms core? The account is tagged to a party; on the party we tag credit days and all. Keep core to the building blocks; the rest is party setting; there may be ~5 types of party" | **This version.** Core cut to the building blocks (77 → 38). Credit days, payment terms, currency, bill-wise, blocked → **party setting**. Party settings split: common to every party type / customer only. Voucher fields are their own layer (document). *Replaces the 27-Nov line "payment terms are core"* |

Source: `customer_onboarding_schema.dbml` rev 19, **all 24 fin tables, 348 fields**. Left out: the 11 `pc` tables (P&C, read only) and the 2 `inv` tables (Stores). Analysis only: nothing changed.

## 1. The building blocks

```
 Chart of accounts ──< Journal line >── Journal entry ──> Fiscal year (period)
 (ledger_account)        │  (Dr / Cr)       (the voucher in the books)
                         │
                         └──> Party account ──> the party (P&C, party_id)
                              (debtor_account / creditor_account)
                                   │
                                   └── tagged with: PARTY SETTINGS (credit days, terms, limit, TCS, MSME …)
```

- **Core accounting = what posting and the books need, nothing more:** the ledger, the entry, the lines, the period, and the party account the line is tagged to.
- **The test:** remove the field. Can we still post, get the trial balance and every party's balance? **Yes → it is not core.**
- **Credit days and payment terms fail the test.** The journal never reads them. The voucher reads them once (due date = invoice date + credit days) and stamps the date on itself (`sales_invoice.due_date`). They are a **party setting** tagged to the account.
- Same for currency (the journal is in rupees: no currency on the line), bill-wise, posting blocked: settings on the party, read by the voucher or a check (K17).

## 2. The categories

| Category | What it is | Examples |
|---|---|---|
| **Core accounting** | The building blocks: post, balance, report | Ledger, journal entry / line, Dr / Cr, period, party account (party_id + its ledger + code + name + open / closed) |
| **Party setting: common** | Tagged to any party account, whatever its type | Payment terms, credit days, currency, bill-wise, posting blocked, resident status, bank |
| **Party setting: customer only** | Only a customer has it | Category, credit limit, deposit, TCS, export realisation, billing GSTIN, bill-to / ship-to, PO rule |
| **Company setting** | Our company's fact, same for every party | Branches (our GSTINs), voucher numbers, inventory / costing policy, LUT, AD bank, e-invoice applicability |
| **Document (voucher)** | The business document the entry is posted for | Invoice no., date, due date (stamped), note reason, the typed lines |
| **Identity (form only)** | Who the party is: typed on the T12 form, handed to P&C | Name, PAN, GSTIN, addresses, contacts, certificates (MSME …) |
| **Keys / workflow** | Ids, links, approvals, history, timestamps | `request_id`, `version_number`, `recorded_at` |
| **Drop** | Stored twice | `sez_customer` |

## 3. Party types: one core account, settings per type

The core party account is the **same shape for every type**; the type decides which settings attach. *Proposed list, to agree with the CA:*

| # | Party type | Sub-ledger under | Its own settings (examples, illustrative) |
|---|---|---|---|
| 1 | Customer | Trade receivables | Credit limit, deposit, TCS, export realisation, billing (built: T12) |
| 2 | Vendor | Trade payables | **MSME** (pay within 45 days: MSMED Act s.15; s.43B(h)), TDS section, RCM (Manoj's side) |
| 3 | Employee | Salary payable, advances | Advance limit, reimbursement rules |
| 4 | Related party / group company | Inter-company | Ind AS 24 disclosure, elimination |
| 5 | Other (lender, deposit holder, government) | Loans, deposits, statutory dues | Interest, TDS on interest |

- **Common settings (terms, currency, bill-wise, blocked, bank) are the same for all 5.** Today they sit on `debtor_account`; Manoj's `creditor_account` (the twin) is expected to hold its own copy: to confirm by a twin diff.
- Today `journal_line` has two tags: `debtor_account_id` and `creditor_account_id`. Types 3–5 have no account yet (no task on the card).

## 4. Per table

| # | Table | Fields | Core | Party: common | Party: customer | Company | Document | Identity | Keys / workflow | Drop |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `ledger_account` | 8 | **8** | | | | | | | |
| 2 | `journal_entry` | 13 | **10** | | | | | | 3 | |
| 3 | `journal_line` | 10 | **7** | | | | | | 3 | |
| 4 | `fiscal_year` | 9 | **6** | | | | | | 3 | |
| 5 | `debtor_account` | 42 | **6** | 7 | 15 | 4 | | | 9 | 1 |
| 6 | `party_bank_account` | 15 | | 10 | | | | | 5 | |
| 7 | `debtor_category` | 13 | | | 13 | | | | | |
| 8 | `debtor_credit_limit` | 10 | | | 6 | | | | 4 | |
| 9 | `debtor_tax_registration` | 9 | | | 5 | | | | 4 | |
| 10 | `debtor_location` | 10 | | | 6 | | | | 4 | |
| 11 | `customer_request` (the form) | 76 | 1 | 11 | 16 | 4 | | 23 | 20 | 1 |
| 12 | `customer_request_approval` | 11 | | | | | | | 11 | |
| 13 | `customer_request_history` | 9 | | | | | | | 9 | |
| 14 | `debtor_account_history` | 9 | | | | | | | 9 | |
| 15 | `outbox` | 9 | | | | | | | 9 | |
| 16 | `gst_state_code` | 3 | | | | 3 | | | | |
| 17 | `branch` | 9 | | | | 6 | | | 3 | |
| 18 | `document_sequence` | 4 | | | | 2 | | | 2 | |
| 19 | `book` | 8 | | | | 3 | | | 5 | |
| 20 | `setting_definition` | 5 | | | | 5 | | | | |
| 21 | `book_setting` | 11 | | | | 7 | | | 4 | |
| 22 | `sales_invoice` | 34 | | | | 3 | 18 | | 13 | |
| 23 | `sales_invoice_line` | 11 | | | | | 8 | | 3 | |
| 24 | `sales_invoice_history` | 10 | | | | | | | 10 | |
| | **Total** | **348** | **38** | **28** | **61** | **37** | **26** | **23** | **133** | **2** |

## 5. The fields

**Core accounting (38)**
- `ledger_account` (8): account_code, display_name, kind, parent_account_code, is_group, account_type (receivable / payable …), since, until.
- `journal_entry` (10): fiscal_year_id, branch_id, posting_date, voucher_type, source_document_id, source_ref_no, reverses_journal_entry_id, narration, posted_by_contact_id, posted_at.
- `journal_line` (7): line_no, ledger_account_code, debtor_account_id, creditor_account_id, branch_id, debit, credit.
- `fiscal_year` (6): label, start_date, end_date, is_closed, closed_by_contact_id, closed_at.
- `debtor_account` (6): party_id (the tag to the party), ledger_account_code (its ledger), customer_code, account_name, opened_at, closed_at.
- `customer_request` (1): account_name (feeds the account).

**Party setting: common to every type (28)**
- `debtor_account` (7): payment_terms_code, credit_days, currency_code, bill_wise_tracking, posting_blocked, resident_status, refund_bank_account_id.
- `party_bank_account` (10): account_no, ifsc, beneficiary_name, bank_name, branch, proof_attached, verified_at, verification_ref, since, until (already shared with vendors).
- `customer_request` (11): payment_terms_code, credit_days, currency_code, bill_wise_tracking, resident_status, bank (6).

**Party setting: customer only (61)**
- `debtor_account` (15):
  - category: debtor_category_code;
  - credit: credit_or_cash, security_deposit_amount, collection_owner_contact_id;
  - tax and export: customer_type_code, export_customer, tcs_applicability_confirmed, realisation_mode_code, firc_brc_tracking, export_category_code, edpms_softex_reference;
  - billing: po_reference_rule, invoice_delivery_channel, invoice_format_note, sales_blocked.
- `debtor_category` (13): the CA's list of customer kinds and the defaults each gives (its ledger, type, export, related party, TCS, credit period).
- `debtor_credit_limit` (6): credit_limit_amount, currency_code, effective_from, effective_until, approved_by, reason.
- `debtor_tax_registration` (5): which GSTIN we bill, its type, default, since, until.
- `debtor_location` (6): bill-to / ship-to, its GSTIN, primary, since, until.
- `customer_request` (16): the same fields on the form, + credit_limit_amount, billing_gstin.

**Company setting (37)**
- On the customer by mistake (8): e_invoice_applicable, ad_bank_name, lut_number, lut_valid_until, on the account (4) and the form (4).
- In their own tables (29):
  - gst_state_code (3);
  - branch (6: our GSTINs);
  - document_sequence (2);
  - book (3);
  - setting_definition (5);
  - book_setting (7: dated policies).
- Stamped on the voucher as used (3): inventory_mode, costing_method, return_stock_posting.

**Document (voucher) (26)**
- `sales_invoice` (18): debtor_account_id, branch_id, internal_ref_no, posting_date, invoice_no, invoice_key, invoice_date, **due_date** (stamped from the party's credit days), invoice_financial_year, narration, document_type, against_sales_invoice_id, note_reason, scheme_reference, amends / original / revision_no, journal_entry_id.
- `sales_invoice_line` (8): line_no, side, ledger_account_code, debtor_account_id, item, quantity, stock_lot_id, amount (the entry typed; it becomes the journal lines at approval).

**Identity, form only (23):** customer name, legal name, constitution, PAN, GST (5), address (5), shipping address (5), contacts, GST / PAN / **MSME** certificate attached.

**Drop (2):** sez_customer on the account and the form (the category and the GST registration already say it).

## 6. What it says

- **Core is small: 38 fields in 5 tables.** The ledger, the entry, the lines, the period, and a 6-field party account: party, ledger, code, name, open, closed.
- **The party account today carries 36 fields that are not core.** 22 are party settings (7 common + 15 customer), 4 are company settings, 1 is a duplicate, 9 are keys.
- **Party settings are the biggest layer: 89 fields.** 28 would be the same for any party type; 61 are only for customers.
- **Company settings on the customer (8 fields)** belong in `book_setting`, stored once.
- **How the tagging works:** create the party account (core) → tag the party settings to it → the voucher reads them on its date (due date, credit check, TCS) and stamps the result on itself → the journal posts only ledger, party, Dr / Cr.
- **Bill-wise:** the journal line has no bill number or due date. A party's open bills come from the voucher (`sales_invoice`). Knocking a receipt off a bill needs an allocation record: gap G29.

## 7. For you to decide

| # | Question | Recommended |
|---|---|---|
| 1 | Core party account = 6 fields + keys, the same shape for every party type | Yes |
| 2 | Party settings in their own tables: one **common** (terms, credit days, currency, bill-wise, blocked, resident status, bank) + one **per type** (customer now; vendor with Manoj) | Yes;  to agree (twin diff with his `creditor_account` first) |
| 3 | The party types: customer, vendor, employee, related party, other | To agree with the CA; build only customer now (T12), log the rest as gaps |
| 4 | Move the 4 company fields to `book_setting`; drop `sez_customer` | Yes |
| 5 | Party settings dated (effective from / until), like the credit limit, so an old voucher shows the terms of its date | Yes (the voucher stamps them today, so old vouchers stay right either way) |
| 6 | P&C draft PR #57 (02-Dec-2026, not approved): every outlet is its own party, and each of our branches is an operated party. The core party account is keyed to `party_id` + `operated_party_id`: one account per customer **per company**, or **per branch**? | Per company, with the branch on the journal line (the CA's change log #9). Decision D-9; see [the P&C doc §7](../../docs/parties_contacts/00_pnc_what_we_have.md) |
