# Event 001 · the fields that go to the Accounting Engine, screen by screen

07-Dec-2026 · Bijay (Tally maker app) for Aryan · **draft for the meeting, not sent**

**The rule we sorted by:**
- **P&C holds the parties.** Our company and the customer are parties.
- **The engine holds the books.** Only our own company has a book, and the engine borrows party details from P&C by id.
- So everything that describes **the book, its settings, its accounts and its entries** is listed here.

TallyPrime shows **220 fields** on the Event 001 screens:

| Where | Fields |
|---|---:|
| **The engine (this file)** | **78** |
| P&C (Shivaprasad's file) | 41 |
| Neither: the fields still to sort (`decision/event-001/decision_box.md`) | 101 |

A field is in one file only.

**This is our best sorting, from what we know of the engine and P&C. Please correct it:** mark any field that is not
yours, any we put elsewhere that is yours, and anything we described wrongly. We will move it.

**How to read:**
- **W** = our screen writes it to you; **R** = our screen reads it from you.
- **E1 … E10** are the APIs; **A1 … A9** are our questions (both at the end).
- Each screen has **Event 001** rows (used in this run) and **Later** rows (Tally shows them, Event 001 leaves them
  empty; ours to send you when their event comes).
- Proof: `screens/tally/` in this folder.

**These screens need nothing from you:** GST Registration, Unit, Stock Item.

---

## S1 · Company Creation (Alt+K > Create) · `setup_01` · 4 fields

Creating a company = **opening a book** for our company's party (UAT Valves, `852e36a7-…`). The name and address are
P&C's; the book borrows them.

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| Base Currency symbol | ₹ | The book's currency | W | E1 |
| Formal name (currency) | INR | The book's currency code | W | E1 |
| Financial year beginning from | 1-Apr-26 | The book's periods | W | E1 |
| Books beginning from | 1-Apr-26 | The first date the book takes entries | W | E1 |

## S1b · Change Company (F3, Alt+K > Change) · 1 field

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| The companies to choose from | UAT Valves Private Limited, books from 1-Apr-2026 | **The books we may open**: Tally keeps many companies, one book each | R | E9 |

## S2 · Company Features (F11) · `setup_02` · 7 fields

These switches say **what this company's book keeps**: book settings. Our app already stores them as book settings
(`fin.book_setting`).

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| Maintain Accounts | Yes | The book keeps accounts | W | E1 |
| Enable Bill-wise entry | Yes | The book keeps open items by bill (line 1 carries the bill) | W | E1 |
| Maintain Inventory | Yes | The book's company keeps stock | W | E1 |
| Integrate Accounts with Inventory | Yes | Stock values come from the stock records | W | E1 |
| Enable Goods and Services Tax (GST) | Yes | The book's entries carry GST facts and tax lines | W | E1 |
| Set/Alter Company GST Rate and Other Details | No | A company-wide GST rate (not used) | W | E1 |
| Enable Tax Deducted at Source (TDS) | No | TDS lines (not used) | W | E1 |

## S4 · Ledger under Sales Accounts: Sales – Domestic · `setup_04` · 16 fields

A ledger = **an account in the book**, with its attributes.

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| Name | Sales – Domestic | An **income account** | W | E2 |
| (alias) | – | The account's second name | W | E2 |
| Under | Sales Accounts | Your **account head** (we keep a fixed table: Tally's 28 groups → your heads) | R + W | E2, E8 |
| Type of Ledger | Not Applicable | The account's kind (Tally uses it for discount and rounding accounts) | W | E2 |
| Include in Assessable Value calculation | Not Applicable | Whether this account's amount is taxed with the goods | W | E2 |
| GST applicability | Applicable | The account's tax setting (A8) | W | E2 |
| HSN/SAC Details · Source of details · HSN/SAC · Description | As per Company/Group · Not Available · – · – | The account's HSN (here: taken from the item) (A8) | W | E2 |
| GST Rate Details · Source of details · Taxability Type · GST Rate | As per Company/Group · Not Available · – · 0 % | The account's GST rate (here: taken from the item) (A8) | W | E2 |
| Type of Supply | Goods | Goods or services (A8) | W | E2 |
| **Later:** Opening Balance (on 1-Apr-26) | – | An opening entry | W | E3 |

(The two HSN rows hold 4 fields each, so the table counts 16 fields.)

## S5 · Ledgers under Duties & Taxes: Output CGST, Output SGST · `setup_05`, `setup_06` · 8 fields

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| Name | Output CGST · Output SGST | Two **tax liability accounts** | W | E2 |
| (alias) | – | The account's second name | W | E2 |
| Under | Duties & Taxes | Your head for them | R + W | E2, E8 |
| Type of Duty/Tax | GST | Which tax the account is for | W | E2 |
| Tax type | CGST · SGST/UTGST | The tax head | W | E2 |
| Percentage of calculation | 0 % | The account's own rate (0 = worked out from the items) | W | E2 |
| Rounding method | Not Applicable | How the tax amount is rounded | W | E2 |
| **Later:** Opening Balance | – | An opening entry | W | E3 |

## S6 · Ledger under Sundry Debtors: Ganesh Engineering · `setup_07` · 3 fields

**The customer is a party (P&C) and has no book.** In our book he only appears as a tag on Trade Receivables.

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| Under (the account part) | Sundry Debtors | **No new account:** your Trade Receivables, with Ganesh's party id as the tag (A3). Being a customer is P&C's | R | E8 |
| Maintain balances bill-by-bill | Yes | Open items by bill for this party; each invoice opens its bill | – | – |
| **Later:** Opening Balance | – | An opening entry on Trade Receivables, tagged Ganesh | W | E3 |

## S9 · Voucher Type Sales: numbering (Alter > Voucher Type) · `setup_10a`, `setup_10b` · 9 fields

The voucher number is **the book's number series** for sales invoices. The core already keeps the series per book
(`fin.document_sequence`), and you told us the series is per GSTIN. So the numbering fields are yours (A9). The other
20 options of this screen are Tally's own (decision box).

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| Method of Voucher Numbering | Automatic | The series gives the number (it cannot be typed) | W | E10 |
| Numbering behaviour on insertion/deletion | Retain Original Voucher No. | A number stays with its invoice | W | E10 |
| Show unused vch nos. in transactions | Yes | Offer the gaps left by deleted invoices | W | E10 |
| Starting Number | 420 | The series' first number | W | E10 |
| Width of Numerical Part | 4 | 0420 | W | E10 |
| Prefill with zero | Yes | 0420, not 420 | W | E10 |
| Restart Numbering | 1-Apr-26 · 420 · Yearly | The series restarts every financial year | W | E10 |
| Prefix Details | 1-Apr-26 · SI/26-27/ | The prefix from that date | W | E10 |
| Suffix Details | – | (none) | W | E10 |

Result in Event 001: **SI/26-27/0420**, then SI/26-27/0421. Tally shows the next number on the voucher before saving
(R, E10).

## S10 · Sales voucher, Item Invoice · `invoice_01` – `invoice_07` · 20 fields

The screen reads balances from you while the user types. **On Accept it sends you one entry** (W, E3).

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| Voucher type | Sales | `event_type` invoice_approved, `source_doc_type` sales_invoice | W | E3 |
| No. | SI/26-27/0420 | `invoice_no`, `source_doc_no`: the next number of the series (S9) | R, then W | E10, E3 |
| Date | 2-Dec-26 | `invoice_date`, `entry_date` | W | E3 |
| Party A/c name (the id) | Ganesh Engineering | `counterparty_id` `dcd8f864-…`. The list to pick from comes from P&C | W | E3 |
| Current balance (party) | blank before; 5,90,000.00 Dr after (`after_03`) | Balance of Trade Receivables for one party, on a date | R | E5 |
| Sales ledger | Sales – Domestic | The list of our income accounts; then credit line 2 (A5) | R, then W | E8, E3 |
| Current balance (sales ledger) | blank before; 5,00,000.00 Cr after | Balance of an account on a date | R | E5 |
| Amount (item line) | 5,00,000.00 | `taxable_value` (100 × 5,000, worked out by us) | W | E3 |
| Output CGST line | 45,000.00 | `cgst`; credit line 3 | W | E3 |
| Output SGST line | 45,000.00 | `sgst`; credit line 4 (`igst` 0.00) | W | E3 |
| Total | 5,90,000.00 | `total`; debit line 1 | W | E3 |
| Narration | – | `narration`: we propose it as an optional fact | W | E3 |
| Party Details: Place of Supply | Karnataka | `place_of_supply` 29, worked out by us from the buyer's state | W | E3 |
| Additional Details heading "Local Sales - Taxable" | – | `tax_type` cgst_sgst | W | E3 |
| Bill-wise Details: Type of Ref | New Ref | Line 1 opens a new bill | W | E3 |
| Bill-wise Details: Name | SI/26-27/0420 | The bill's name | W | E3 |
| Bill-wise Details: Due Date, or Credit Days | 30 Days (1-Jan-27) | `due_date` 2027-01-01 | W | E3 |
| Bill-wise Details: Amount | 5,90,000.00 | The bill amount | W | E3 |
| Bill-wise Details: Dr/Cr | Dr | The side | W | E3 |
| **Later:** Dispatch Details: Delivery Note No(s) | – | `source_refs` (the delivery note), with the delivery note event | W | E3 |

**The entry, put together:**

| Part | Event 001 value | Who works it out |
|---|---|---|
| `source_app`, `source_key` | tally_maker, the invoice record's UUID | our app |
| `book_id` | UAT Valves' book | you (E1) |
| `own_gstin` | 29AAECU0000U1Z1 | P&C (our GST registration) |
| `made_by` · `approved_by` | the person who saved · null | A7 |
| line 1 Dr | Trade Receivables 5,90,000.00, party Ganesh, bill SI/26-27/0420 due 1-Jan-27 | our app, by the rule |
| line 2 Cr | Sales – Domestic 5,00,000.00 | the user's pick |
| lines 3–4 Cr | Output CGST 45,000.00, Output SGST 45,000.00 | our app, by the rule |

**The rule, in words:**
- Debit the customer with the total.
- Credit the picked sales ledger with the item amounts.
- Credit the tax: same state → CGST and SGST at half the item's rate each; other state → IGST at the full rate.
- The due date is the invoice date plus the customer's credit period.

**What you check:** debits = credits, the accounts exist, the book is open on the date.

## S11 · After posting: Day Book and Trial Balance · `after_01` – `after_05` · 10 fields

| Field on the screen | Event 001 value | What it is for you | W/R | API |
|---|---|---|---|---|
| Day Book: Date · Particulars · Vch Type · Vch No. · Debit · Credit (6) | the 4 lines of SI/26-27/0420 | **Entries between two dates**, with their lines | R | E6 |
| Trial Balance "For 2-Dec-26": Particulars · Closing Debit · Closing Credit · Grand Total (4) | Ganesh 5,90,000 Dr; Sales – Domestic 5,00,000 Cr; Output CGST 45,000 Cr; Output SGST 45,000 Cr | **Trial balance on a date**, per account and per party on Trade Receivables | R | E7 |

Also read for our own panel "Event for the Accounting Engine" (not a Tally field): the entry by our `source_key` (E4).

---

## The APIs we need from you

| # | API | Used by |
|---|---|---|
| E1 | Create a book for a company's party, with its settings (currency, periods, first date, the F11 switches); or give us its `book_id` | S1, S2 |
| E2 | Create an account in a book, under one of your heads, with its attributes | S4, S5 |
| E3 | Post an entry (common form v0.1); give back its id. Later: opening entries | S10; S4–S6 later |
| E4 | Read an entry by our `source_key` | our engine panel |
| E5 | Balance of an account on a date, also for one party | S10 |
| E6 | Entries between two dates | S11 Day Book |
| E7 | Trial balance on a date | S11 Trial Balance |
| E8 | List the accounts of a book, with their heads | S4, S5, S6, S10 |
| E9 | List the books we may open | S1b |
| E10 | Keep a book's number series (sales invoices: prefix, start, width, restart); give the next number without using it, and take it on posting | S9, S10 No. |

**To start:** access to the engine repo (`foundry-erp/aikyat-business-engine-poc`, branch `accounting-anchor`), so that
we run it locally as you asked, post Event 001 and read it back.

## Our questions to you (about the fields above)

| # | Question | Fields | Our proposal |
|---|---|---|---|
| A1 | Does creating a company create a book? Tally keeps many companies | S1, S1b | Yes: one book per own party, keyed to its party id, plus the list of books (E9) |
| A2 | Is a ledger an account you create, or a mapping to a fixed list of yours? | S4, S5 Name, Under | You create it, under the head from our fixed Tally group → head table |
| A3 | The customer: Trade Receivables plus the party tag, no account per customer (as agreed on 3-Dec)? | S6 Under | Yes; bill-by-bill = open items |
| A4 | Do you refuse a repeated `invoice_no` in a book? | S10 No. | Yes, as the last check, even when a number is typed (Tally's manual methods) |
| A5 | Lines or facts only? Your request of 3-Dec says facts; the form v0.1 and the 3-Dec meeting say the app sends rule-made lines | S10 Sales ledger, tax lines | Your choice. With facts only, add a `revenue_account` fact: Tally lets the user pick the sales ledger on every invoice |
| A6 | Do you take the buyer's GSTIN as a fact (29AAECG0000G1Z8, P&C's sample)? GSTR-1 needs it per invoice; it is not in the form v0.1. The GSTIN itself comes from P&C | S10 Party Details | Yes, `buyer_gstin`, for the GSTIN only |
| A7 | `approved_by`: null, since Tally has no approval step? Your question 1 suggested one | S10 (not on Tally's screen) | Null. Our app has an optional maker-checker mode if you want one |
| A8 | Do you keep an account's tax attributes (GST applicability, HSN, rate, type of supply)? In Tally they sit on the ledger | S4 | Yes, as attributes of the account. Our app works the tax out from them and sends the amounts; you check the totals |
| A9 | Do you keep the book's number series (Tally's voucher numbering), or does each app keep its own? | S9, S10 No. | You keep it per book and GSTIN (the core already has `fin.document_sequence`). Each app only shows and uses the next number |
