# F-aryan-02 · An account keeps no tax attributes (GST on the Sales ledger; duty type on a tax ledger)

Owner: Aryan (engine) · Drafted: 11-Dec-2026 by external · Status: drafted (Bijay sends) · Engine run: `accounting-anchor` @ `f98e5ac` · Earlier name: gap E21 (proposed, T1/T2 of 10-Dec) · **Not blocking Event 001**

| Point | Detail |
| --- | --- |
| Event | AE-EV-001 (set-up); used for real by later events where the ledger, not the item, carries the rate (services, AMC: AE-EV-003) |
| Application screen | S4 · Ledger Creation "Sales – Domestic" under Sales Accounts (`setup_04`): GST applicability, HSN/SAC details (4), GST rate details (4), Type of supply. S5 · Ledgers "Output CGST" / "Output SGST" under Duties & Taxes (`setup_05`, `setup_06`): Type of Duty/Tax, Tax type, Percentage of calculation, Rounding method |
| User action | Creating the ledgers before the first invoice |
| Field or function needed | Tax attributes on an account: GST applicability, HSN/SAC, taxability and rate (or a default tax code), goods/services; for a duty account: tax kind (GST), head (CGST / SGST / IGST), rate, rounding |
| Mandatory or optional | Optional in Event 001 (values are "As per Company/Group", "Not Available", 0 %: the rate comes from the item). Needed later when a ledger carries the rate |
| Data type and behaviour | Choices and codes; dated if the rate changes. Tally reads the rate from the ledger when the item has none |
| Why | In Tally an invoice with no stock item (Accounting Invoice, a service income ledger) takes its GST from the ledger. A Tally company set up that way cannot be recorded without it |
| What the API does now | `POST /accounting-core/accounts` (`CoreAccountIn`): `name`, `nature`, `subledger_type`, `manual_journal_allowed`, `is_suspense`, `group_id`, `code`. No tax attribute. Since J-030 a billing line with no tax code takes the **item's** default tax code (replay step R#51: 201, `tax_code_id` filled). The engine's rule picks the CGST / SGST accounts itself, so Event 001 posts correctly without these fields (`team/results/T12_evidence/ev001_entry.json`) |
| What is missing | Somewhere to keep the account's own tax default (or an answer that it belongs elsewhere, e.g. the line or a Tally-layer setting) |
| Expected behaviour | A line with no item and no tax code on an account that has a default tax code takes the account's code; or the engine states the line must always send it (then the Tally layer keeps the ledger's rate) |
| Evidence | openapi `CoreAccountIn` at `f98e5ac` (`team/results/T9_evidence/engine_openapi_f98e5ac.json`); R#51; Tally screens `deliverables/aryan/event-001/screens/tally/` (`setup_04`, `setup_05`, `setup_06`) |
| Steps to reproduce | `GET /openapi.json` → `components.schemas.CoreAccountIn`: no tax property. `POST /accounting-billing/documents` with a line without `item_id` and without `tax_code_id` → to be run in the AE-EV-003 cycle (not run yet: unverified) |
| Suggested correction | Your choice: (a) an optional `default_tax_code_id` on the account, used when a line has neither item nor code; or (b) a written rule "lines always carry the code", so we keep the ledger's rate in the Tally layer. Please say which |
