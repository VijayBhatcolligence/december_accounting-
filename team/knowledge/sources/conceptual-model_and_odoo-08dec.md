# Digest · engine conceptual model (open items) and the Odoo answers of 08-Dec · PARTIAL

Engine repo `accounting-anchor` @ `f98e5ac`. Read 11-Dec-2026 by knowledge-keeper (task #10).

| Doc | Read |
| --- | --- |
| [`engine-conceptual-model/README.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/engine-conceptual-model/README.md) | full |
| [`engine-conceptual-model/concept-open-items.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/engine-conceptual-model/concept-open-items.md) | lines 1–60 and 118–160 (examples, account, reports, subledger and party, bill and settlement, currencies, for the CA, party model) |
| [`odoo-maker-app/odoo-20-valuation-answers-2026-12-08/README.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/odoo-maker-app/odoo-20-valuation-answers-2026-12-08/README.md) | full |
| `concept-decisions.md` (166 KB, D1–D38), `data-model-decisions.md` (170 KB, M0–M21), `data-model-open-items.md`, `differences-from-ca-proposal.md`, `worked-examples.md`, the two `.html` maps | **not read** (headings only for two of them). The D / M numbers below are quoted as the open-items file cites them, not checked in the decision files |
| `odoo-maker-app/` (other runs), `parties-and-contacts-engine/`, `presentations/`, `reference/`, recordings 02/03/07-Dec | **not read** |

Owner of the conceptual model: Krishnamurthy (README line 3). Status as written: D1–D38, M0–M21, "Status (2 Dec 2026)" (README 10–17), open items "last updated 28 Nov 2026" (open items line 3). **Older than the engine code; read as background.**

## Confirmed (settled in the model, as the open-items file reports it)

| Tag | Point | Source |
| --- | --- | --- |
| D-COI-01 | Stock method is a **policy of the legal entity**; the model supports both perpetual and periodic; the product takes no side; a change of policy is dated | open items 12 (item 32, settled 28-Nov, "on the user's decision") |
| D-COI-02 | A bill's due date is a dated fact outside the entry; it can change after posting without a reversal | open items 11 (item 31, settled 28-Nov) |
| D-COI-03 | A bill = the journal line that opens a claim; a settlement = a link between two lines; every line on a party control account is an open item until settled; **a settlement stays within one account and one sub-ledger**; anything that moves value is a journal entry (D21, D22, D23) | open items 44 (item 8) |
| D-COI-04 | No common sub-ledger record (M7); the journal line names the party as sub-ledger or counterparty; "a subledger is the party's financial view in one of our legal entities' books, not a second identity" | open items 129, 138 |
| D-COI-05 | A party is shared by the legal entities of the workspace, with balances and terms per legal entity (D17) | open items 136 (D17, as summarised there) |
| D-COI-06 | Every line has an amount in book currency, plus a transaction-currency amount when it differs (D27); exchange difference at settlement is a journal entry | open items 56 |

## Open (in the model)

| Tag | Point | Source |
| --- | --- | --- |
| D-COI-07 | Where an advance sits (concept open item 10), still for the CA | cited by X45 line 18; item 10 itself not read |
| D-COI-08 | A difference at settlement (discount, **TDS deducted by the customer**, exchange gain / loss, write-off): each is a journal entry, details open | open items 48 |
| D-COI-09 | Where credit period and credit limit sit (with the party model, item 22) | open items 38 |
| D-COI-10 | Reclassification rules (e.g. a debtor in credit shown as a liability) are a report rule (D11), how they are defined is open | open items 26 |
| D-COI-11 | For the CA: whether an advance for goods is non-monetary (D9); the treatment of an unregistered customer under GST (D20) | open items 120, 122 |
| D-COI-12 | Opening bills when a business moves in from another system | open items 52 |

## Odoo 20 answers, 08-Dec (Ayush's folder; facts observed in Odoo, not decisions)

| Tag | Class | Point | Source line |
| --- | --- | --- | --- |
| D-ODV-01 | Discussed (observed) | Odoo 20 has only "Periodic (at closing)" and "Perpetual (at invoicing)"; in perpetual **cost follows the invoice, not the delivery** (an invoice with no delivery still posted cost) | 19–22 |
| D-ODV-02 | Discussed (observed) | Odoo's down payment books Dr Debtors / Cr 200100 Advance from customers (a liability account set in Settings), with GST removed by hand | 14, 23–24 |
| D-ODV-03 | Open | Periodic mode in Odoo not tested | 29 |

## Tally behaviour claimed
None.
