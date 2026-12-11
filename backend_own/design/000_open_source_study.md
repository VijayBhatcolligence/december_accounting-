# 000 · Open-source study: the party's ledger and its bills

Date: 11-Dec-2026 · Author: own (Agent 4) · Task #13 · Decides nothing; it is the evidence for notes 001 and 002.

## Inputs

| Date read | What | Where | Used for |
| --- | --- | --- | --- |
| 11-Dec-2026 | Odoo 17.0, module `account` | github.com/odoo/odoo, branch 17.0: `addons/account/models/account_move_line.py`, `partner.py`, `account_account.py`, `account_partial_reconcile.py` | Party on the line; per-company receivable / payable account; reconciliation |
| 11-Dec-2026 | ERPNext version-15 | github.com/frappe/erpnext, branch version-15: doctypes `gl_entry`, `payment_ledger_entry`, `party_account`, `account`, `customer`; `accounts/party.py` | Party on the GL line; Party Account table; outstanding ledger |
| 11-Dec-2026 | Tryton 7.0, module `account` | github.com/tryton/tryton, branch 7.0: `modules/account/move.py`, `party.py`, `account.py` | `party_required` on the account; per-company party accounts |
| 11-Dec-2026 | Aryan's engine, `de8fe75` (11-Dec) | `external/aikyat-business-engine-poc/backend/capabilities/accounting_core/models.py`, `accounting_banking/models.py` (read only) | Backend 1.1's own answer |
| 2-Dec-2026 | Tally storage research | `03_tally/reference/tally_storage_research.md` (rows A "Bill-wise", B "Customer", notes 1–4) | Tally's shape |
| 11-Dec-2026 | Our rev 19 + Tally layer | `backend_own/src/db/migrations/0001`, `0002`, `0004`, `0005` | Today's shape |

Frappe Books was not read (ERPNext is its parent design; one Frappe model is enough). OFBiz not read.

Source code was read for design only; nothing was copied.

## 1. Where the party sits on a posted line

| System | Line holds | Party required when | Enforced where |
| --- | --- | --- | --- |
| **Tally** | The party **is** a ledger (`LEDGERNAME`, `ISPARTYLEDGER`) under Sundry Debtors / Creditors | Always: the party is the ledger | Tally itself |
| **Odoo 17** | `account_id` + `partner_id` on `account.move.line` | Not a database rule. A receivable / payable account must allow reconciliation (`_check_reconcile`, `account_account.py`) | Python |
| **ERPNext 15** | `account` + `party_type` + `party` (dynamic link) on `GL Entry` | Receivable / Payable account types need a party (in `accounts/general_ledger.py`: **unverified**, file not read) | Python |
| **Tryton 7.0** | `account` + `party` on `account.move.line` | `party` set **exactly when** `account.party_required` (`check_account`, `move.py` ~line 1343: both ways) | Python |
| **Aryan's engine** | `account_id` + `subledger_party_id` (P&C id, no foreign key) + `counterparty_id` | `account.subledger_type = 'party'` makes it a control account: asset / liability / equity only, no manual journal (`account_control_rules`) | Database CHECK + service |
| **Ours, rev 19** | `ledger_account_code` + `debtor_account_id` **or** `creditor_account_id` | Receivable ledger ⇔ `debtor_account_id` (`SUBLEDGER_MISMATCH`, deferred trigger, 0002). **Payables have no rule; `creditor_account_id` has no table and no foreign key** | Database trigger |

**Pattern.** All three open-source models and Aryan's engine keep **one control account in the chart** and **name the party on the line**. None makes a chart account per party. Only Tally does, and Tally is the screen we copy, not the core.

## 2. Where the party's per-company accounting settings sit

| System | Table | Holds |
| --- | --- | --- |
| Tally | The party ledger master | Group, bill-by-bill flag (`ISBILLWISEON`, tag to verify), credit period (`BILLCREDITPERIOD`), credit limit (option name to verify), GST details, address, PAN |
| Odoo 17 | `res.partner` fields with `company_dependent=True` | `property_account_receivable_id`, `property_account_payable_id`, payment terms (customer and supplier separately), fiscal position, `trust` |
| ERPNext 15 | `Party Account` child table on Customer / Supplier (`company`, `account`, `advance_account`) | The party's receivable or payable (and advance) account per company. Resolution in `get_party_account`: party → party group (Customer Group / Supplier Group) → company default. A party's account currency is fixed once it has GL entries (`validate_party_gle_currency`) |
| Tryton 7.0 | `party.party.account` (`PartyAccount`, a company value) | `account_receivable`, `account_payable` (domain `party_required = True`); fallback to the configuration's default (`account_receivable_used`) |
| Aryan's engine | none | No per-party settings; the rule's facts give the party on each event |
| Ours, rev 19 | `fin.debtor_account` (42 columns, Sales owns it today) | The control ledger **and** 28 sales terms (credit days, LUT, TCS, e-invoice, PO rule …) in one row; no vendor twin |

**Pattern.** The party's accounting setting is a **small per-company row**: which control account(s), sometimes currency. Commercial terms (payment terms, credit limit) sit beside it, per side (customer / supplier). ERPNext and Odoo keep the customer side and the supplier side separate; Tryton too.

## 3. Customer and vendor: one model or two

| System | A party that both buys and sells |
| --- | --- |
| Tally | One ledger can sit in only one group. Whether a Sundry Debtors ledger can be picked in a purchase voucher: **unverified** (to check in Tally) |
| Odoo | One partner, two accounts (receivable and payable) per company |
| ERPNext | Two records (a Customer and a Supplier), each with its Party Account rows; GL line says `party_type` |
| Tryton | One party, two accounts per company |
| Aryan's engine | One P&C party id; the control account decides the side |
| Rev 19 | Twin tables planned (`debtor_*` / `creditor_*`); only the debtor side exists |

## 4. Bills and outstanding (for note 002)

| System | How an open bill is known | Advance before the bill |
| --- | --- | --- |
| Tally | `BILLALLOCATIONS.LIST` under the party line: `NAME`, `BILLTYPE` (New Ref, Agst Ref, Advance, On Account), `AMOUNT`, `BILLCREDITPERIOD`. Open while the signed sum per party + `NAME` ≠ 0 (research note 1) | `BILLTYPE = Advance` with a name |
| Odoo 17 | `amount_residual` on each receivable line; `account.partial.reconcile` links a debit line to a credit line with an amount; `full_reconcile_id` when nil | An unreconciled credit line on the receivable account |
| ERPNext 15 | `Payment Ledger Entry`: one row per party movement with `against_voucher_type / against_voucher_no`, `amount`, `due_date`, `delinked` (for cancels). Outstanding = sum by against-voucher. GL Entry also has `against_voucher`, `is_advance`, `due_date` | `is_advance`; optional separate `advance_account` |
| Tryton 7.0 | `account.move.reconciliation` groups lines that net to nil; `maturity_date` on the line | Unreconciled line |
| Aryan's engine | **All in Core:** `line_fact` (reference, own date, due date) beside the opening line; open items by (party, account, reference); a rule line with `clears_bill` must find an open bill on the other side for at least its amount. Notes settle via `original_invoice_no`. Banking keeps `receipt_allocation` and `adjustment` only as proposals that become Core lines (see 003 §3) | `receipt.kind = 'advance'`; `excess_as` advance / on_account |
| Ours, rev 19 | `tally.bill_allocation` (Tally layer): debtor only; `new_ref`, `agst_ref`, `advance`, `on_account`; signed amount; due date on New Ref | Row with `bill_type = 'advance'` |

**Pattern.** Every system keeps settlement **inside accounting**, written in the same transaction as the line. Two styles: named references (Tally, ERPNext, Aryan) or line-to-line matching (Odoo, Tryton). Ours keeps it in the Tally layer, which by our rule must not hold balances.

## 5. What carries over to Backend 1.2

1. Control ledger in the chart + party id on the line (all five except Tally).
2. Party-required as a **two-way** database rule on the control ledger (Tryton's rule; Aryan's CHECK; our `SUBLEDGER_MISMATCH` already does it for receivables).
3. A small per-company party row for accounting settings; commercial terms per side, outside Core.
4. Bills as named references inside Core (Tally's and ERPNext's shape), written only by Core at posting.
5. Not carried over: Odoo's computed-and-stored residuals (a cache that can drift); ERPNext's dynamic `party_type` link (we have one party model, P&C).

## Question card

None: this note decides nothing. Its findings feed the cards in 001 and 002.
