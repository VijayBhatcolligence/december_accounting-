# Digest · engine docs, second pass: JSON shapes v3 (rest), glossary, conceptual / data-model decisions (targeted)

Engine repo `accounting-anchor` @ `f98e5ac`. Read 11-Dec-2026 by knowledge-keeper (task #18). Adds to [accounting-engine_docs.md](accounting-engine_docs.md) and [conceptual-model_and_odoo-08dec.md](conceptual-model_and_odoo-08dec.md).

| Doc | Read |
| --- | --- |
| [`accounting-engine/json-shapes-v3.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/accounting-engine/json-shapes-v3.md) | now **full** (lines 60–144 added) |
| [`accounting-engine/glossary.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/accounting-engine/glossary.md) | headings; "Ledger words" (118–145); "Added 8-Dec" (195–207); "Common language" (209–231). Other sections (platform, roles, HR words, new words) **not read** |
| [`engine-conceptual-model/concept-decisions.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/engine-conceptual-model/concept-decisions.md) (D1–D38) | heading list; **D9 in full**; others not read |
| [`engine-conceptual-model/data-model-decisions.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/engine-conceptual-model/data-model-decisions.md) (M0–M21) | heading list; **M8 opening (611–640), M13 opening (1082–1130), M15 and M16 openings**; others not read |
| `data-model-open-items.md`, `differences-from-ca-proposal.md`, `worked-examples.md`, the two `.html` maps | **still not read** |

## JSON shapes v3, rest

| Tag | Class | Point | Line |
| --- | --- | --- | --- |
| D-JS-03 | D | Number series: one per book, kind and year; `GET /accounting-billing/series/{kind}/peek` shows the next | 71–72 |
| D-JS-04 | S by D-CODE-01 | Approve body `{"approved_by", "issue_goods"}` | 67–75 |
| D-JS-05 | D | Cancel: `reason`, `made_by`, `approved_by`; reverses the entry (and goods); number stays used | 73–75 |
| D-JS-06 | D | Credit note: `against_document_id` + each line `against_line_id`; party, GSTINs and place of supply copied from the invoice | 77–79 |
| D-JS-07 | D | Stock movement: `kind` issued / returned, `quantity`, `on`, `document_no`, `source_key` (required), **`stock_method` optional per movement** (book default; a return takes its issue's), `returns_movement_id`, `counterparty_id`, `details` (e.g. vehicle, e-way bill) | 81–104 |
| D-JS-08 | D | Stock setting `PUT …/settings/{book_id}`; a change applies to new movements only | 106–107 |
| D-JS-09 | D | Billing refusals incl. `customer_required`, `tax_invalid`, `credit_exceeds_invoice`, `invoice_has_credit_notes`, `gst_credit_time_limit`; inventory incl. `cost_unknown`, `return_exceeds_issue` | 137–142 |
| D-JS-10 | D | Anything a document approve posts is also checked by the entry rules (balanced, open period, maker ≠ checker) | 144 |

## Glossary

| Tag | Class | Point | Line |
| --- | --- | --- | --- |
| D-GL-01 | C (house rule) | "We use the model's word… in everything we write and in code"; product words only with that product's users | 120–121 |
| D-GL-02 | D | Tally ledger = **Account**; Sundry Debtors = **Trade Receivables control account, each customer a subledger**; customer's ledger = "the customer's subledger on Trade Receivables" (a view) | 126–136 |
| D-GL-03 | D | Tally Company = **Book**; Voucher = Journal entry; Accept the voucher = approved → posted; Bill-wise New Ref = bill / open item; Agst Ref = settlement; Cost centres = tags | 213–228 |
| D-GL-04 | D | Tally `made_by` / `approved_by`: "none kept; no approval" | 229 |

## Conceptual and data-model decisions (targeted)

| Tag | Class | Point | Source |
| --- | --- | --- | --- |
| D-CD-09 | C (D9, 18-Nov) | **Manual journal is always "no" for control and clearing accounts**; advances for goods and stock are non-monetary (CA to confirm the list) | concept-decisions 125–146 |
| D-DM-08 | C (M8, agreed 29-Nov) | Three questions, three owners: **who is it** = P&C; **how do we deal** (credit period, billing, payment terms) = the business domain (Sales / Purchases); **what did it do in value** (journal lines, party on them, a bill's due date) = Accounting. A foundation never reads a business domain | data-model-decisions 611–631 |
| D-DM-13 | C (M13, agreed 29-Nov) | Customer and vendor are kinds of **party relationship** (P&C). Terms (**credit period, advance, price, discount**) sit in a **Sales agreement** owned by Sales (Purchase agreement in Purchases). A transaction names the agreement it applied as facts; no journal line names an agreement; a bill keeps only its due date | 1082–1130 |
| D-DM-15 | C (M15, agreed 29-Nov) | A bill is a journal line (no entity); its own date and reference are supporting facts beside the line | 1304–1318 |
| D-DM-16 | C (M16, agreed 30-Nov) | **"Settlement belongs to Accounting"**: a link between two journal lines | 1413–1424 |
