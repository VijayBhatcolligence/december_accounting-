# 003 · Where an invoice's bill belongs: Core or Sales

Date: 11-Dec-2026 · Author: own (Agent 4) · Task #13 (addendum) · State: **recommendation replaced by [003b](003b_bill_home_by_separation.md)** (Bijay, Q-22, 11-Dec: decide by separation; the party side is "not core for sure"). §3 (Aryan's code) and §6 (impact on 002) remain valid evidence.
Asked by: Bijay's answer to Q-16 (11-Dec): "bill-wise moves to Core, subject to a check of where the invoice's bill belongs (sales vs core) against the knowledge base" (`team/decisions.md`).
Builds on: [001](001_party_ledger.md) (Q-15 = C, answered), [002](002_bill_wise.md) (Q-16), [000](000_open_source_study.md).

## Inputs

| Date | Who | What | Effect here |
| --- | --- | --- | --- |
| 11-Dec-2026 | Bijay | Q-15 = C; Q-12 = neutral core API, Tally translation in the app's adapter; Q-16 = Core, after this check | Frame of this note |
| 11-Dec-2026 | knowledge-keeper | `team/knowledge.md` + `team/knowledge/sources/*` (engine docs at `f98e5ac`) | Sections 2 and 3 |
| 11-Dec-2026 | own | Aryan's code at `f98e5ac` (read only): `accounting_core`, `accounting_billing`, `accounting_banking` | Section 3 |

## 1. Problem

An invoice (Tally F8, EV-001) opens a bill: SI/26-27/0420, 5,90,000, due 30 days later. Receipts, credit and debit notes, discounts and advance adjustments then settle it by name. Two contexts could own that bill:

- **Sales**, because Sales makes the invoice and knows the credit terms.
- **Core**, because the bill is the open part of a party's ledger balance. That makes it accounting, and brief v3 §2 says only Core changes the books.

Which one holds the bill, its due date and its settlements decides who writes `bill_allocation` in note 002, and whether a receipt, a journal or a credit note can settle a bill without reading Sales.

## 2. What the knowledge base says

| Tag (`team/knowledge.md`) | Class | Says | Bears on |
| --- | --- | --- | --- |
| D-COI-03 | Confirmed (model) | A bill **is the journal line that opens a claim**. A settlement is a link between two lines. Every line on a party control account is an open item until settled. A settlement stays within one account and one sub-ledger | The bill is a Core line, not a Sales row |
| D-COI-02 | Confirmed (model) | A bill's due date is a dated fact **outside the entry**; it may change after posting without a reversal | The due date is not part of the posted, append-only line |
| D-COI-04 | Confirmed (model) | No common sub-ledger record; the line names the party | Already taken (Q-15 = C) |
| D-X45-07 | Discussed | Settlements never cross accounts or sub-ledgers; moving value between parties is its own entry | A database rule in Core |
| D-X45-03 | Confirmed (approved 2-Dec) | EV-004/005 under the advance-account option: two settlements, each inside one account and one sub-ledger; bill open 4,90,000 | Test case |
| D-DEC-24 | Confirmed | Billing, tax and inventory are separate parts; **the books call no one** | Core must not read Sales to know a bill |
| M-09Dec-10 | Proposed | "Sales directly doesn't touch accounting, only through billing"; a sales engine is still to be defined | Sales = documents; accounting goes through one door |
| M-08Dec-08 / -09 | Proposed | Keep financial and inventory accounting separate; two independent APIs; the app decides when to call | Same separation logic |
| D-COI-09, M-09Dec-06 | Open | Where credit period / payment terms sit | Q-07: who computes the due date, not who holds the bill |
| OA-7 (the coordinator cited it as OA-5) | – | The engine's credit notes already settle the invoice bill; banking's `excess_as` mirrors Tally's Advance / On Account; our 002 option D wording is partly outdated | Corrected in 002 |

## 3. What Aryan's code does (`f98e5ac`, read only)

| Part | Holds | Code |
| --- | --- | --- |
| **accounting_billing** (the invoice document) | Document with `counterparty_id`, `document_date`, **`due_date`**, `number`, `against_document_id` (note → invoice), `journal_entry_id`. It **proposes** the facts `invoice_no`, `invoice_date`, `due_date` to Core when it posts. A credit note sends `original_invoice_no`. Module rule: "Billing may call the books; **the books never read billing** (B1)" | `accounting_billing/models.py` lines 1–4, 130–160; `service.py` ~960–990 |
| **accounting_core** (the books) | **The bill**: `line_fact` (reference, own date, due date) 1:1 beside the opening journal line. **Open items**: the party's lines with a bill fact, grouped by (account, reference), net ≠ 0 (`_open_bills`). **The settlement check**: a rule line with `clears_bill` must find an open bill of the same party on the same account, on the other side, for at least its amount. Otherwise it is refused with `allocation_not_open` or `allocation_exceeds_open`, under a lock per bill | `models.py` `LineFact`; `reads.py` ~404–455; `intake.py` ~720–760 |
| **accounting_banking** (receipts) | Receipt (`kind` receipt / advance), `receipt_allocation` (reference, amount), `excess_as` advance / on_account, `adjustment` (advance_adjusted, credit_applied, tds_credited). It turns these into **Core lines that carry the bill reference**; it keeps no open amount of its own | `accounting_banking/models.py`, `service.py` ~129, 211–276 |
| Credit / debit notes | From 10-Dec, a note's customer line carries `bill_reference_fact = original_invoice_no`, so it settles the invoice's bill in Core | migration `20261210_0054…` lines 16–17, 509–534 |
| Due date change | No update path found for `line_fact.due_date` (searched by name). Whether it can change after posting: **unverified** | – |

**Aryan's split:** the documents (billing, banking) propose; **Core owns the bill, its open amount and every settlement check.** A bill opened by a journal or an opening balance works the same way, because Core never asks billing.

## 4. Options

### A. Bills in Core; Sales proposes the bill facts (recommended)
- Sales makes the invoice and works out the due date from the terms (owner of the terms: Q-07).
- At posting it hands Core the party line with the bill facts: reference = invoice number, bill date, due date.
- Core records the bill on the line, keeps the due date as a dated fact beside it, checks every settlement and answers "what is open".
- Receipts, notes, journals, opening balances and purchase bills all go through the same Core door.
- **Means:** one home for every bill, customer or vendor; Core never reads Sales (D-DEC-24, B1). This is the model (D-COI-03) and Aryan's code. Sales still shows "due / overdue" by asking Core.

### B. Bill facts in Sales, settlement in Core
- The sales invoice row keeps the reference, due date and outstanding.
- Core records the settlement lines but must ask Sales what is open.
- **Means:**
  - Core reads Sales, which breaks the books-call-no-one rule.
  - A bill without a sales invoice needs a second home: an opening balance, a journal "New Ref", a debit note, a vendor bill, an advance.
  - Outstanding is split across two owners, and the party's ledger and its bills can drift apart.

### C. A separate Receivables / Payables context owns bills and settlement; Core keeps only the journal
- **Means:**
  - Two writes per posting (the entry in Core, the bill in the new context), which must agree.
  - The party balance (Core) and the bills (the new context) can disagree.
  - It adds a sixth context that no event needs yet (brief: "more only when an event needs it").
  - Nobody in the knowledge base proposes it.

## 5. Choice and why

**A.** All three sources agree:
- **The shared model:** a bill is a journal line (D-COI-03).
- **Aryan's code:** Core holds `line_fact`, the open items and the settlement check; billing and banking only propose.
- **Our own rule:** only Core changes the books.

It also keeps Q-12: Core's API speaks in neutral words (opens bill / settles bill / unallocated). The app's Tally adapter turns them into New Ref, Agst Ref, Advance and On Account.

CA's view: *"The invoice is Sales' document; the amount the customer owes on it is in the books. Sales tells the books the invoice number and when it falls due; from then on every receipt, note or adjustment is matched in the books, inside the customer's account."*

## 6. Impact on 002

| 002 said | After this check | Why |
| --- | --- | --- |
| Option B: Core `bill_allocation`, written by Core only | **Kept**: Core owns bills | Section 5 |
| Due date on the `new_ref` row | **Changed**: due date is a dated fact beside the bill (it may change without reversal); the posted rows stay append-only | D-COI-02 |
| Rows named `new_ref`, `agst_ref`, `advance`, `on_account` | **Changed to neutral Core words**: the line opens a bill / settles a bill / is unallocated. Tally's four words are mapped in the app's adapter | Q-12 |
| Several bill rows under one party line (Tally's shape), Σ rows = line | **Open sub-choice, to settle in the build note.** (a) Keep an allocation table, n rows per line, with the Σ check. (b) One bill reference per party line, as the model and Aryan's engine do: the adapter splits Tally's three-bill receipt line into three lines. Balances and open items are identical either way; only the line count differs from Tally, which the checker does not compare (D-X45-05). **Lean: (b)**, the same shape on both backends, with no extra Σ trigger | D-COI-03, Aryan `line_fact`, D-X45-05 |
| Agst Ref above the open amount | Core refuses it (Aryan: `allocation_exceeds_open`). Tally's own behaviour: **still to verify** | Section 3 |
| Two settlements at once | A lock per bill (party, account, reference) at posting | Aryan `_bill_lock` |
| Option D wording ("credit notes and journals need a second path; Core owns half the bill") | **Corrected in 002**: in Aryan's engine Core owns the whole bill; credit notes settle via `original_invoice_no`; banking only proposes | OA-7 |

Migration impact: as in 002 §6, plus a small dated due-date table beside the bill. Nothing is built before Bijay's yes.

## 7. Draft question card (short; for the lead → `team/questions.json`)

- **from:** own · **event:** EV-001 and every settlement (EV-004, 005, 008–010, receipts) · **kind:** Decide
- **title:** An invoice's bill: kept in the books (Core) or in Sales?
- **problem:** Ganesh's invoice SI/26-27/0420 opens a bill of 5,90,000, due in 30 days. Later, an advance of 1,00,000, a credit note of 29,500, a debit note of 11,210, a discount of 10,000 and a receipt of 4,61,710 settle it to nil. Someone must hold "what is still open on SI/26-27/0420". Our shared model and Aryan's engine both keep it in the books: Sales tells the books the invoice number and the due date, and the books match everything after.
- **why:** It decides who writes the bill-wise table you agreed to move (Q-16) before Event 001 is rebuilt.
- **options:**
  - **A · In the books (Core).** Sales sends the invoice number and the due date when the invoice posts. The books keep the bill and check every receipt, note and adjustment against it. One home for customer and vendor bills, including opening balances and journals.
  - **B · In Sales, settled in the books.** The invoice row keeps what is open. The books must ask Sales before every settlement. Bills with no sales invoice (opening balance, journal, vendor bill, advance) need a second home.
  - **C · A new Receivables context.** Bills in their own part, separate from the books. Two places to keep in step, and no event needs it yet.
- **recommend:** A
- **recommendWhy:** The shared model, Aryan's engine and our "only Core changes the books" rule all agree. Tally's New Ref / Agst Ref words stay on the screen, translated by the app.
