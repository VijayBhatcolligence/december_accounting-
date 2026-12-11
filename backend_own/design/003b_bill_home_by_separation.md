# 003b · The bill's home, decided by module separation

Date: 11-Dec-2026 · Author: own (Agent 4) · Task #19 · State: **decided by own on Bijay's delegation (Q-22); shown to Bijay as a card. No migration before the build task.**
Replaces the recommendation of [003](003_bill_placement.md) for Backend 1.2. Note 003 §3, which reads Aryan's code, still holds and is used below.

## Inputs

| Date | Who | What | Effect |
| --- | --- | --- | --- |
| 11-Dec-2026 | Bijay | Q-15 = C: control ledgers + the party on each line | Kept |
| 11-Dec-2026 | Bijay | Q-12: Backend 1.2 has a neutral core API; Tally's words in the app's adapter | Kept |
| 11-Dec-2026 | Bijay | Q-16: bill-wise out of the Tally layer | Kept |
| 11-Dec-2026 | Bijay | Q-22 (delegated): "Think it through by separation. Once the entry happens, the ledger side — whom I'll pay, who pays me — is not core for sure. Where the SI bill is kept, you decide. On 1.1: use Aryan's slot if he gives one, else a gap" | This note |
| 11-Dec-2026 | Bijay | Q-07: credit period = P&C party terms | Who computes the due date |

## 1. The honest re-think

003 put the bill in Core because the shared model calls a bill "a journal line" (D-COI-03) and Aryan's engine keeps it in `accounting_core`. That answers *what a bill is*. It does not answer *which module should own the work around it*. Separating by the job each part does gives a different answer:

| Job | Changes ledger balances? | How often its rules change | Who needs it |
| --- | --- | --- | --- |
| Record the entry: ledger, party, Dr / Cr, period, Dr = Cr | **Yes** | Rarely (accounting law) | Every report |
| Know which bills are open, by name, and their due dates | No | Often: allocation rules, auto-adjust, advances, TDS credit, credit checks, ageing buckets, payment runs | Sales, Purchase, Banking, collections |
| Change a due date after posting | No (D-COI-02: no reversal) | – | Collections |
| Settle bill A with payment B | No (the receipt already moved the balance) | Often | Receipts, notes, adjustments |

Only the first job changes the books. The others track *who owes what, on which bill, by when*. That is a party sub-ledger, and Bijay's view matches it: "not core for sure".

## 2. How others separate it

| System | General ledger | Party sub-ledger (open items, settlement) | Source |
| --- | --- | --- | --- |
| Tally | Ledger entries of the voucher | Bill allocations stored under the party line of the same voucher. Reports (Bills Receivable / Payable, ageing) are separate | 03_tally research A |
| ERPNext 15 | `GL Entry` | **`Payment Ledger Entry`, a separate ledger** of party movements with `against_voucher`, `amount`, `due_date` and `delinked` (on a cancel). Outstanding is read from it, not from the GL | doctype JSONs, version-15 (000 §4) |
| Odoo 17 | `account.move.line` | Reconciliation on the same lines (`account.partial.reconcile`, `amount_residual`): same module, separate tables | 000 §4 |
| Tryton 7.0 | `account.move.line` | `account.move.reconciliation` and `maturity_date` on the line: same module | 000 §4 |
| SAP, Oracle (general knowledge, not read for this note: **unverified detail**) | GL | AR / AP sub-ledgers with their own open-item management, tied to GL control accounts | – |
| Aryan's engine | `accounting_core` journal | **Also `accounting_core`**: `line_fact`, open items, `clears_bill`. Billing and banking only propose | 003 §3 |

Two schools exist: one module with separate tables (Odoo, Tryton, Aryan), or a separate party ledger (ERPNext's Payment Ledger, the classic AR / AP sub-ledger). Both tie the sub-ledger to the GL control account. Neither lets the sub-ledger post to the GL by itself.

## 3. Options

### A. Bills in Core (003's recommendation)
- **Means:** one module does the entry and the open items. It is simple and matches Aryan. But Core grows with every settlement rule (auto-adjust, TDS credit, dunning, vendor payment runs), and changeable due dates sit beside an append-only journal.

### B. Bills in Sales (and Purchase)
- **Means:** each document module keeps its own bills. Rejected, as in 003:
  - Bills with no invoice (opening balance, journal New Ref, advance) have no home.
  - A receipt would have to ask Sales and Purchase.
  - Customer and vendor bills would split across two modules.

### C. A separate **Receivables & Payables** context (the party sub-ledger) — recommended
- **Core (General Ledger)** owns the entry and its lines: control ledger, the party on the line (Q-15), amount, period, balances. Only Core writes journal lines. A party's balance on a control ledger is a Core query.
- **Receivables & Payables (R&P)** owns:
  - **Open items:** one per posted party line on a bill-wise party ledger, keyed by that line's id (so "a bill is the line", D-COI-03, still holds). It keeps the reference, the bill date, the kind (bill · advance · unallocated) and the side.
  - **Due-date facts**, dated and changeable without a reversal (D-COI-02).
  - **Settlements:** open item ↔ open item, with the amount, the date and the document that made it. Never across accounts or sub-ledgers (D-X45-07).
  - The **open-items, ageing and outstanding reads**, and the allocation checks ("not open", "exceeds open"), with a lock per bill.
- **R&P writes no journal line.** A settlement that moves value (discount, TDS, write-off, exchange difference) is a journal entry through Core plus a settlement in R&P (D-COI-08).
- **Documents** (Sales invoice and notes, Purchase bill, Receipts / Payments) propose the lines and the allocation instructions. Sales supplies the bill's reference (the invoice number) and the first due date, computed from the P&C party terms (Q-07).
- **Means:**
  - Core stays small and append-only.
  - The settlement rules grow in one place, for customers and vendors alike.
  - Due dates can change without touching the books.
  - Bijay's separation holds, and "only Core changes the books" holds.

### D. An R&P context that posts its own GL lines (Oracle-style "subledger accounting")
- **Means:** two writers of the books. Breaks "only Core changes the books". Rejected.

## 4. Choice: C, and why

1. **Separation by job:** the books record value; R&P tracks who owes whom, on which bill, by when. Different jobs, different change rates.
2. **Every rule still holds:**
   - Only Core writes journal lines.
   - Q-15: the party is on the GL line, so the GL alone gives party balances.
   - D-COI-03: the open item *is* the line, referenced by its id.
   - D-COI-02: due dates change outside the entry.
3. **Precedent:** ERPNext split its outstanding ledger (Payment Ledger) from its GL for this reason. The classic AR / AP sub-ledger is the same idea.
4. **Tally parity is unchanged:** the adapter maps "opens a bill / settles / advance / unallocated" to New Ref, Agst Ref, Advance and On Account (Q-12).

**Where the SI bill is kept:** in R&P, as the open item of the invoice's party line. Its reference is SI/26-27/0420 and its due date comes from Ganesh's P&C credit period. Not in Sales, not in Core.

## 5. Keeping the two in step (the control)

| Risk | Control |
| --- | --- |
| A party line posts without an open item | One database transaction per posting, run by the document's use case: (1) R&P checks the allocations, (2) Core posts and returns the line ids, (3) R&P records the open items and settlements. Core never calls R&P ("the books call no one", D-DEC-24) |
| The sub-ledger drifts from the GL | A deferred check at commit, owned by R&P (it reads Core's line; it writes nothing there). For each party line, the open item exists and its amount = the line's amount. A tie-out report: Σ open items per (party, control ledger) = the Core balance |
| Two receipts settle the same bill at once | A lock per (party, control ledger, reference), as Aryan's `_bill_lock` |
| A reversal in Core | Its lines become open items that settle the originals (Tally: the cancelled voucher drops out) |

## 6. What posts in the GL vs what R&P tracks (Ganesh, S2 figures)

| Step | Core (GL) entry | R&P |
| --- | --- | --- |
| Invoice SI/26-27/0420 | Dr Ganesh (Trade receivables) 5,90,000 · Cr Sales, CGST, SGST | Opens bill SI/26-27/0420 5,90,000, due date fact 30 days |
| Advance 1,00,000 (EV-004) | Dr Bank · Cr Ganesh on the advance control ledger (Q-08 still open: which ledger) | Opens advance item ADV-… 1,00,000 |
| Advance adjusted (EV-005) | Dr Advances (Ganesh) · Cr Trade receivables (Ganesh) 1,00,000 | Two settlements, one inside each ledger (D-X45-03) |
| Credit note 29,500 · debit note 11,210 · discount 10,000 | Their entries | Settle / add to SI/26-27/0420 by reference |
| Receipt 4,61,710 | Dr Bank · Cr Ganesh | Settles SI/26-27/0420 → nil |

The bill nets to nil: 5,90,000 − 1,00,000 − 29,500 + 11,210 − 10,000 − 4,61,710 = 0 (research note 1).

## 7. Backend 1.1 (Aryan's engine, `f98e5ac`): which slot, or gap

| Need | Aryan's slot | State |
| --- | --- | --- |
| Bill reference, bill date, due date at posting | **`accounting_core`**: `line_fact`, from billing's `invoice_no` / `due_date` facts | **Slot exists: use it** |
| Open items / outstanding | `accounting_core` `GET /books/{id}/open-items`, `/party-ledger` | Slot exists |
| Settle by receipt (Agst Ref, Advance, On Account) | `accounting_banking` receipts: `allocations`, `excess_as` advance / on_account → core lines with `clears_bill` | Slot exists (read, not run: D-CODE-03) |
| Settle by credit / debit note | Billing note → core line with `original_invoice_no` | Slot exists |
| Advance adjusted, TDS credited | Banking `adjustment` (advance_adjusted, credit_applied, tds_credited) | Slot exists (read, not run) |
| **Change a due date after posting** (D-COI-02) | No route: the core routes at `f98e5ac` change only books, accounts, groups and chart settings | **Gap for Aryan** |
| **A journal against a bill on a control account** (Tally F7 Agst Ref: the S2 run's discount and advance clearing) | Control accounts refuse manual journals (`account_control_rules`); only banking's adjustment kinds | **Gap for Aryan** (same family as E22 / E24; prompt-payment discount has no adjustment kind) |
| "On Account" outside a receipt (sales or journal) | Not seen | **Unverified**: test before reporting |

Aryan keeps the party sub-ledger in his core. Our 1.2 separates it. That is a difference by design: the adapter talks to each backend in its own shape. On 1.1 nothing changes in his engine.

## 8. Impact on 002 and 003

- **002:** Q-16 is answered (out of the Tally layer). The table moves to **R&P, not Core**. The neutral words, the dated due date and the lean to one reference per line (003 §6) still apply.
- **003:** its recommendation (A, Core) is replaced by C. Its §3 and §6 stay as evidence.
- **Contexts:** R&P becomes the sixth context, beside Core, P&C, Sales, Purchase and Inventory. The brief allows a new one "only when an event needs it": EV-001 opens a bill, so it does.

## 9. Short card (plain words, for Bijay)

- **Title:** Where Ganesh's bill lives in our backend: a separate "Receivables & Payables" part.
- **Problem:** Ganesh's invoice SI/26-27/0420 opens a bill of 5,90,000 due in 30 days. Later, an advance, two notes, a discount and a receipt settle it to nil.
  - The books must record each entry.
  - Someone must also track which bill is open, by name and due date, and match each payment to it.
  - You said the second job is not the core's.
- **Options:**
  - **A · In the books (Core).** One part does both jobs. Simple, and like Aryan's engine, but the books grow with every settlement rule.
  - **B · In Sales.** Rejected: bills without an invoice (opening balances, advances, vendor bills) would have no home.
  - **C · A separate Receivables & Payables part.**
    - The books record the entries; this part keeps the open bills, due dates and matching, for customers and vendors.
    - It never posts to the books.
    - Both are saved together and checked to agree at every save.
- **Recommend:** C
- **Why:**
  - It is your separation: the books record value, and the sub-ledger tracks who owes whom.
  - ERPNext does the same with its Payment Ledger.
  - Due dates can change without touching the books.
  - The Tally screen is unchanged.
- **On Aryan's engine:** his core already has the slot (bill facts, open items, receipts, notes). We use it. Two gaps go to him: changing a due date after posting, and a journal against a bill.
