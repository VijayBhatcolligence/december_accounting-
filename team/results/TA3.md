# TA3 · [EV-001] Field owners: EV-001…010 and A–D

Agent: backend
Event: AE-EV-001 (with 001b, 001c), AE-EV-002…010, scenarios A (= EV-002), B (EV-069 receipt with TDS), C (= EV-006), D (= EV-007)
Result: 263 fields on our screens for this scope, in 80 rows. Each has one owner: engine 114, Inventory 30, P&C 34, Sales 14, our app 12, none named 45, agreed split 10, disputed 4. States: stored 52, stored in the engine's `details` 38, read 36, derived 7, to wire 29, Not saved and marked 57, screen only 3, refused 11, missing 29, to verify 1. Fields with two owners: 6. L-04 breaches: 2. Fields marked "no place" that now have one: 29. The 176 count could not be checked row by row (the rev-24 list is not in the repo); the totals line up on the engine side.

Audit run, 11-Dec-2026. Nothing was changed: findings only. Read-only sources:
- app code: `app/server/src/routes.ts`, `bridge/*.ts`, `engine/client.ts`, `app/web/src/screens/*.tsx`;
- the engine's recorded answers: `04_engine/tools/er_page/be_flow.json` (122 calls), `screen_fields.json` (132 rows, 9-Dec);
- P&C: `docs/parties_contacts/00_pnc_what_we_have.md` §10, `02_engine_pnc_write_api.md`;
- our own drafts: `deliverables/shivaprasad/event-001/*`, `deliverables/decision/event-001/decision_box.md`, `03_tally/fields/*`, `03_tally/ui_check/2026-12-10/README.md`.

Tally was not used. The Tally fields for C, D and B come from the 10-Dec screenshots in `03_tally/ui_check/2026-12-10/`.

## 1. The count, against 176

| Source | Date | Fields | Engine | P&C | Other owners |
|---|---|---:|---:|---:|---:|
| `decision_box.md` (Event 001 only) | 07-Dec | 220 | 69 | 35 | 116 ("our app keeps") |
| `04_engine/tools/er_page/screen_fields.json` (Event 001, 001b, 001c) | 09-Dec | 132 | 104 | 28 | 0 |
| Gap report rev 24 (daily note, 10-Dec) | 10-Dec | **176** | 144 | 32 | 0 |
| **This audit** (EV-001…010, A–D, by screen) | 11-Dec | **263** | 114 + Inventory 30 = **144** | **34** | **85** |

- **The engine side matches: 144 = 144.** "Engine" in the gap report includes `/accounting-inventory`. This audit names Inventory separately, as its own owner.
- **P&C: 34 here against 32.** The 2 extra are the e-Way Bill "Dispatch from" and "Ship to" addresses. P&C claimed them on 7-Dec; today the app sends them as typed text inside the engine's `details` (row 44 below).
- **85 fields are not in the 176 at all:** none named 45, Sales 14, our app 12, split 10, disputed 4. The gap report counts only engine and P&C fields. It has no "our app" or "no owner" column, so a field with no home is either filed under the engine as "missing" or left out. Since 9-Dec our app keeps nothing (decision of 09-Dec), so these 85 are exactly the fields that need a home decided.
- **To verify:** the rev-24 row list is not in the repo; only its totals in `daily/2026-12-10.md` are. The match is on the totals, not row by row. The local `screen_fields.json` is still the 9-Dec list of 132 and lacks events 002–010 and A–D.

## 2. One owner per field

What the states mean:
- **stored:** the owner holds it in a typed column, through the API named.
- **stored in engine details:** sent inside the engine's free `details` object. The engine offers this itself: be_flow, "Put it in details there, or ask the accounting team to add a place". The value is kept, but nobody owns what it means.
- **read** or **derived:** shown from the owner, or worked out from its data.
- **to wire:** the owner now has a route, but our app does not use it yet.
- **Not saved, marked:** shown with the Not saved note (L-04 followed).
- **refused:** sent, and the owner says no.
- **missing:** not on our screen, or the event is not built.

| # | Event | Screen | Fields | n | Owner | API that writes / reads it | State | Note |
|---|---|---|---|---:|---|---|---|---|
| 1 | 001 | S1 Company | Company Name; Mailing Name; Address; State; Country; Pincode | 6 | P&C | R2 GET /own-companies (no create: E12) | read | Mailing Name has no own column (= legal_name); create shown Not saved |
| 2 | 001 | S1 Company | Base Currency symbol; Formal name; Financial year beginning from | 3 | engine | GET /accounting-core/books | read |  |
| 3 | 001 | S1 Company | Books beginning from | 1 | engine | none | derived | worked out from fiscal_year_start_month (E4) |
| 4 | 001 | S1b F3 | Company list; book opened | 2 | P&C + engine | R2; GET /books | read | split, not double: party = P&C, book = engine |
| 5 | 001 | S2 F11 | Maintain Accounts; Enable Bill-wise entry | 2 | engine | none (always on, E4) | derived |  |
| 6 | 001 | S2 F11 | Maintain Inventory; Integrate Accounts with Inventory | 2 | engine | PUT /accounting-inventory/settings/{book} | stored | Maintain Inventory = No has no engine value: returned as not sent |
| 7 | 001 | S2 F11 | Enable GST | 1 | P&C | R2 (GSTIN present) | derived |  |
| 8 | 001 | S2 F11 | Set/Alter Company GST Rate; Enable TDS | 2 | none (Taxation) | none | not saved, marked | returned in notSaved[] |
| 9 | 001 | S2 F11 | Show more features | 1 | our app (screen setting) | none | screen only |  |
| 10 | 001 | S3 GST Registration | GSTIN/UIN; State | 2 | P&C | R2 | read | GSTIN also in engine accounting_tax.tax_registration: see double owners |
| 11 | 001 | S3 GST Registration | Registration status | 1 | P&C (and engine) | R2 standing_code; engine tax_registration.valid_from/until | read | DOUBLE: two places |
| 12 | 001 | S3 GST Registration | Registration type | 1 | P&C | R2 registration_type_code (pc_0053, 10-Dec) | to wire | app still says "no place (P3)" |
| 13 | 001 | S3 GST Registration | Assessee of Other Territory; GSTR-1 periodicity; GST Username; Mode of Filing; e-Invoicing; e-Way Bill applicable; Applicable from; Applicable for intrastate | 8 | none (Taxation, D5) | none | not saved, marked | POST /api/company/gst = 501 |
| 14 | 001 | S4-S5 Ledgers (Sales, Output tax) | Name | 1 | engine | POST /accounting-core/accounts | stored |  |
| 15 | 001 | S4-S5 Ledgers | Under | 1 | engine | none (nature only; groups E5) | not saved, marked | nature is derived from Under and sent |
| 16 | 001 | S4-S5 Ledgers | (alias); Type of Ledger; Include in Assessable Value; Percentage of calculation; Rounding method | 5 | engine | none (E5) | not saved, marked | banner OK, but the Sends panel lists them under "to engine" |
| 17 | 001 | S4-S5 Ledgers | GST applicability; HSN/SAC details; GST rate details | 3 | engine (tax code on the line / item) | none on the account (E5, E21) | not saved, marked | Tally keeps them on the ledger; engine on item/line |
| 18 | 001 | S4-S5 Ledgers | Type of Supply | 1 | engine | GET /rules/invoice_approved (allowed_by_kind) | read |  |
| 19 | 001 | S4-S5 Ledgers | Type of Duty/Tax; Tax type | 2 | engine | GET /accounting-tax/codes | read |  |
| 20 | 001 | S4-S5 Ledgers | Mailing Name; Address; PAN/IT No. (non-party ledger) | 3 | our app (print text) | none | not saved, marked | decision group 2 said "our app keeps": impossible since 9-Dec |
| 21 | 001 | S4-S6 Ledgers | Opening Balance | 1 | engine | none (no opening rule, E6) | not saved, marked |  |
| 22 | 001 | S6 Customer ledger | Name; Mailing Name; Address; State; Country; Pincode; PAN; GSTIN; Registration type | 9 | P&C | POST /parties-and-contacts/parties (PR #87) + /source-keys | to wire | app still answers 501 "no create route (P1)" |
| 23 | 001 | S6 Customer ledger | (alias) | 1 | P&C (trade name) | none (not in the create body) | not saved, marked |  |
| 24 | 001 | S6 Customer ledger | Under: Sundry Debtors | 1 | P&C + engine | relationship=customer (P&C) + Trade Receivables with party tag (engine) | to wire | one Tally field, two facts: agreed split, not double |
| 25 | 001 | S6 Customer ledger | Maintain balances bill-by-bill | 1 | engine | always on (open items) | derived |  |
| 26 | 001 | S6 Customer ledger | Default credit period; Check for credit days | 2 | Sales (D1) - disputed | none: P&C refuses credit_days (unknown_field); engine has no customer master | not saved, marked | three different owners named in our own docs |
| 27 | 001 | S6 Customer ledger | Provide bank details | 1 | none (Banking, D2) | none | not saved, marked |  |
| 28 | 001 | S6 Customer ledger | Set/Alter additional GST details | 1 | our app (screen setting) | none | screen only |  |
| 29 | 001 | S7 Unit | Type; Symbol; Formal name; UQC; Number of decimal places | 5 | Inventory (engine /accounting-inventory) | none (item.unit is text) | not saved, marked |  |
| 30 | 001 | S8 Stock Item | Name; Units; HSN/SAC; GST Rate (tax code); Type of Supply (kind); Rate (standard_cost) | 6 | Inventory (engine /accounting-inventory) | POST items (PR #88) | to wire | app says "no route (E16, next week)"; client still reads sample_cost (renamed standard_cost) |
| 31 | 001 | S8 Stock Item | (alias); Under; GST applicability; HSN/SAC Details; Description; GST Rate Details; Taxability Type; Rate of Duty; Opening Quantity; Opening Value | 10 | Inventory | to verify against PR #88 | not saved, marked |  |
| 32 | 001 | S9 Voucher Type | Method; Numbering behaviour; Starting Number; Width; Prefill with zero; Restart Numbering; Prefix; Suffix; Show unused vch nos.; Set/Alter additional numbering | 10 | engine (number series) | POST /accounting-billing/series (PR #88) | to wire | app says "E7, next week"; D4 owner question was ours-or-engine |
| 33 | 001 | S9 Voucher Type | Name; Activate this Voucher Type | 2 | our app (screen setting) | none | not saved, marked | activate returns saved:false |
| 34 | 001 | S10 Sales | Voucher type; No.; Date; Party A/c name; Sales ledger; Item; Quantity; Rate; Amount; Output CGST; Output SGST; Total; Narration; Place of Supply; tax code (Local Sales - Taxable) | 15 | engine | POST /accounting-billing/documents (+ preview, approve) | stored | No. is the engine's series, not Tally's typed one |
| 35 | 001 | S10 Sales | Current balance (party); Current balance (sales ledger) | 2 | engine | GET party-ledger; trial-balance | read |  |
| 36 | 001 | S10 Sales | Day (under the date); per (unit) | 2 | our app (display) | none | derived |  |
| 37 | 001 | S10 Sales | Bill-wise: Type of Ref; Name; Due Date / Credit Days; Amount; Dr/Cr | 5 | engine | document.due_date -> open item on approve | stored | credit_period also copied into details: second record of the same fact |
| 38 | 001 | S10 Sales | Mode (Ctrl+H); Provide GST/e-Way Bill details | 2 | our app (screen setting) | document.details.voucher_mode / provide_gst_details | stored in engine details | screen settings parked in the engine |
| 39 | 001 | S10 Sales | Party Details: Buyer; Mailing Name; Address; State; Country; Pincode; GSTIN/UIN | 7 | P&C | R1 GET /parties/{id}?on= | read | engine copies GSTIN, POS on the document (allowed: keep what you used) |
| 40 | 001 | S10 Sales | Party Details: GST Registration type | 1 | P&C | R1 registration_type_code (pc_0053) | to wire | shown empty, note "no place in P&C yet (P3)": stale |
| 41 | 001 | S10 Sales | Consignee (Ship to): Same as Buyer; Consignee name | 2 | disputed: P&C ship-to / engine ship_to_party_id / details | document.details.consignee (free text) | stored in engine details | engine has ship_to_party_id, unused; P&C has address purposes=shipping since pc_0053 |
| 42 | 001 | S10 Sales | Dispatch: Dispatch Doc No.; Dispatched through; Destination; Carrier Name/Agent; Bill of Lading/LR-RR No.; Date; Motor Vehicle No. | 7 | none (print/shipping, group 2) | document.details.dispatch | stored in engine details |  |
| 43 | 001 | S10 Sales | e-Way: No.; Date; Transporter Name; Transporter ID; Mode; Doc/Lading No.; Doc date; Vehicle Number; Vehicle Type | 9 | none (Taxation / e-Way) | document.details.eway | stored in engine details |  |
| 44 | 001 | S10 Sales | e-Way: Dispatch from; Ship to | 2 | P&C (addresses; copy on the e-Way bill) | document.details.eway (typed copy) | stored in engine details | typed, not read from P&C |
| 45 | 001 | S11 Day Book, TB | Date; Vch Type; Vch No.; Particulars; Debit; Credit; TB Particulars; Closing Dr; Closing Cr; Grand Total | 10 | engine | GET /books/{id}/entries, /trial-balance | read |  |
| 46 | 001b | S12 Sales Order | Order No.; Date; Order no.; Mode/Terms of Payment; Other References; Terms of Delivery; Due on (per item) | 7 | Sales (order) - engine asked (E19) | none | not saved, marked | Accept refused 501 |
| 47 | 001b | S10 Sales | Order Details typed: Order No(s); Mode/Terms of Payment; Other References; Terms of Delivery | 4 | Sales (order) | document.details.order_no etc. | stored in engine details |  |
| 48 | 001b | S10 Sales | Order date; Order No. per item (pick); pending balance | 3 | Sales (order) | none (E19, E20) | missing | not shown (list empty) |
| 49 | 001c | S13 Delivery Note | No.; Date; Item; Quantity | 4 | Inventory (engine /accounting-inventory) | POST /accounting-inventory/movements (issued) | stored | No. typed: no series (E7, E19) |
| 50 | 001c | S13 Delivery Note | Party A/c name | 1 | Inventory (engine) | counterparty_id sent | to verify | movement answer has no counterparty: maybe dropped, not marked |
| 51 | 001c | S13 Delivery Note | Rate; Sales ledger; Order No(s); Tracking No.; Dispatch; Narration | 6 | none (Sales / print) | movement.details | stored in engine details |  |
| 52 | 001c | S10 Sales | Delivery Note No(s) (typed); Tracking No. (line) | 2 | Inventory (link) | document.details.order_refs; line details.tracking_no | stored in engine details | typed: engine cannot list notes (E19) |
| 53 | 001 | S10 Sales | Goods out with the invoice (no delivery note) | 1 | Inventory (engine) | POST /accounting-inventory/movements with source_document_line_id (PR #89) | refused | app still sends issue_goods on approve (periodic): 422 unknown_field since 10-Dec |
| 54 | A=002 | S10 Sales (inter-state) | Output IGST; Place of Supply = 27 | 2 | engine | POST /accounting-billing/documents | stored | POS from the party's GSTIN (P&C) |
| 55 | 003 | S10 Sales (Accounting Invoice) | Particulars (ledger); Amount; GST rate (tax code) | 3 | engine | document_line.income_account_id, taxable, tax_code_id | stored |  |
| 56 | 003 | S10 Sales (Accounting Invoice) | SAC | 1 | engine (ledger SAC, E21) | line details.sac (typed) | stored in engine details | Tally takes it from the ledger |
| 57 | 004 | F6 Receipt | Date; Account (bank); Particulars (ledger); Amount; Narration | 5 | engine | POST /accounting-core/entries (manual) | stored |  |
| 58 | 004 | F6 Receipt | No. | 1 | engine (series E26) | source_doc_no if typed | not saved, marked | returned in notSaved[] when empty |
| 59 | 004 | F6 Receipt | Bank Allocations: Transaction Type; Inst No.; Inst Date; Bank Name; Amount | 5 | engine (banking, PR #90) | none used; banking route to verify | not saved, marked |  |
| 60 | 005 | F7 Journal | Dr ledger; Cr party; Amount; Bill-wise Type of Ref; Name; Amount | 6 | engine | POST /accounting-core/entries | refused | manual_journal_not_allowed on Trade Receivables (E24); #90 route to verify |
| 61 | C=006 | F8 Sales export (C) | Party ABC Inc.; Country USA; State Not Applicable | 3 | P&C | POST /parties (country US, no GSTIN) - possible since #87 | missing | not built in our app |
| 62 | C=006 | F8 Sales export (C) | GST registration type "Unknown" | 1 | P&C | none: no code for Unknown | missing | P3 |
| 63 | C=006 | F8 Sales export (C) | Place of Supply Not Applicable | 1 | engine | place_of_supply (foreign code to verify) | missing |  |
| 64 | C=006 | F8 Sales export (C) | Export Details: Place of Receipt by Shipper; Vessel/Flight No.; Port of Loading; Port of Discharge; Country to; Shipping Bill No.; Date; Port Code | 8 | none (Taxation / export) | none (document.details possible) | missing | not on our screen |
| 65 | C=006 | F8 Sales export (C) | Currency; Exchange rate | 2 | engine | none (E25) | missing | to verify in Tally (F11 multi-currency) |
| 66 | C=006 | F8 Sales export (C) | Zero-rated LUT tax code | 1 | engine | ZERO-LUT tax code (PR #86) | to wire |  |
| 67 | C=006 | F8 Sales export (C) | LUT number / validity | 1 | none (company setting, Taxation) | none | missing | to verify in Tally |
| 68 | D=007 | F8 Sales cash (D) | Party Cash | 1 | engine (cash account; memo shape E23) | none | missing | not built |
| 69 | D=007 | F8 Sales cash (D) | Party Details: State; Country; Registration type Unregistered/Consumer; Place of Supply | 4 | P&C (no GSTIN row) + engine (POS) | R1 / document | missing | not built |
| 70 | D=007 | F8 Sales cash (D) | Sales - Domestic amount; Output CGST; Output SGST | 3 | engine | POST /accounting-billing/documents | missing | not built |
| 71 | 008-010 | Alt+F6/F5 Notes | No.; Date; Party A/c name; Original Invoice No.; Original invoice date; Ledger account; Narration; Item lines (qty, rate); Amount; GST lines; Total | 11 | engine | POST /accounting-billing/documents kind credit_note/debit_note (against_document_id) | stored | party and date derived from the invoice |
| 72 | 008-010 | Alt+F6/F5 Notes | Reason for Issuing Note; Why (our words) | 2 | engine | document.reason (+ details.gst_reason) | stored |  |
| 73 | 008-010 | Alt+F6/F5 Notes | GST on this note (with GST / financial note); Mode (Ctrl+H) | 2 | engine / our app | details.with_gst; tax lines | stored in engine details |  |
| 74 | 008-010 | Alt+F6/F5 Notes | Buyer's Debit Note No. | 1 | none (document reference) | document.details.buyer_debit_note_no | stored in engine details |  |
| 75 | 008-010 | Alt+F6/F5 Notes | Buyer's Debit Note Date | 1 | none (document reference) | none | missing | Tally shows it; NoteVoucher does not |
| 76 | 008 | Alt+F6 Credit Note | Goods back to stock | 1 | Inventory (engine) | POST /accounting-inventory/movements (returned) | stored |  |
| 77 | 010 | Alt+F5 Debit Note | Credit days (due date) | 1 | engine | document.due_date | stored |  |
| 78 | B (EV-069) | F6 Receipt (TDS) | Voucher mode Double Entry | 1 | our app (screen setting) | none | screen only |  |
| 79 | B (EV-069) | F6 Receipt (TDS) | Cr Ganesh Agst Ref; Dr HDFC Bank; Dr TDS Receivable; amounts | 4 | engine | POST /accounting-core/entries | refused | customer line refused (E24); banking #90 to verify |
| 80 | B (EV-069) | F6 Receipt (TDS) | TDS section / certificate (Form 16A) | 1 | none (Taxation) | none | missing | to verify in Tally which fields it shows |

**Totals by owner and state** (computed by script from the 80 rows):

| Owner | stored | in engine details | read | derived | to wire | Not saved (marked) | screen only | refused | missing | to verify | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| engine | 47 | 1 | 18 | 4 | 11 | 16 | 0 | 10 | 7 | 0 | 114 |
| P&C | 0 | 2 | 15 | 1 | 11 | 1 | 0 | 0 | 4 | 0 | 34 |
| Inventory | 5 | 2 | 0 | 0 | 6 | 15 | 0 | 1 | 0 | 1 | 30 |
| Sales | 0 | 4 | 0 | 0 | 0 | 7 | 0 | 0 | 3 | 0 | 14 |
| our app (screen settings) | 0 | 2 | 0 | 2 | 0 | 5 | 3 | 0 | 0 | 0 | 12 |
| none named (Taxation, Banking, print) | 0 | 23 | 0 | 0 | 0 | 11 | 0 | 0 | 11 | 0 | 45 |
| agreed split (one Tally field, two facts) | 0 | 2 | 3 | 0 | 1 | 0 | 0 | 0 | 4 | 0 | 10 |
| disputed | 0 | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 4 |
| **Total** | **52** | **38** | **36** | **7** | **29** | **57** | **3** | **11** | **29** | **1** | **263** |

By event: 001 163 · 001b 14 · 001c 13 · A/002 2 · 003 4 · 004 11 · 005 6 · C/006 17 · D/007 8 · 008–010 19 · B 6.

There are no Purchase fields in this scope.

## 3. Fields with two owners (6)

| # | Field | Owner 1 | Owner 2 | Why it matters | Proposal (a draft for Bijay, not a change) |
|---|---|---|---|---|---|
| D-1 | Our company's GSTIN (S3) | P&C `party_identifier` IN_GST, read through R2 | Engine `accounting_tax.tax_registration` (screen_fields row 20) | Two records of one number can disagree. The app reads P&C's, but the engine's tax checks may use its own | P&C owns the number; the engine keeps only the id, or a copy at issue (R9). Ask Aryan (E-row) |
| D-2 | Registration status (S3) | P&C `standing_code` | Engine `tax_registration.valid_from/until` | Same as D-1 | As D-1 |
| D-3 | Credit period / due date (S10, F5) | Engine `document.due_date` | The same document's `details.credit_period` ("30 Days") | One fact kept twice in one record; an alter can change one and not the other | Keep `due_date` only. Credit days live with the customer's terms (row 26, disputed) |
| D-4 | Consignee / ship-to (S10) | `details.consignee`, free text | Engine `ship_to_party_id` (unused) and P&C `business_location.purposes = shipping` (pc_0053) | Three candidate homes. Ship-to feeds the place of supply, so this is tax, not print | To agree with Shivaprasad and Aryan (00 §9 point 7): a ship-to party or location id, not text |
| D-5 | e-Way Dispatch from / Ship to (S10) | P&C addresses (Shivaprasad, 7-Dec: "from P&C, the e-Way Bill keeps a copy") | Typed by the user into `details.eway` | The copy is typed, not read from P&C, so it can differ from the party's address | Fill from R1/R2 and keep the copy at issue |
| D-6 | Default credit period (S6) | Sales (decision D1, Shivaprasad 7-Dec) | Engine (02 doc §3: "money terms … the engine's job") and the 30-Nov explainer (party setting on `debtor_account`) | Three owners named in our own docs; none stores it | One owner to decide (Bijay): a P-row and a decision line |

Not doubles (checked):
- Under: Sundry Debtors is P&C's relationship plus the engine's Trade Receivables with the party tag. That split is agreed.
- The GSTIN, place of supply and HSN copied onto an invoice at issue are allowed: P&C rule R9, "keep what you used".
- The sales ledger's *name*, copied into line `details.ledger` and movement `details.sales_ledger`, sits beside the id. It is a stale-name risk only.

## 4. Fields with no home, and L-04

**What L-04 asks:** a field with no home is not shown, or is marked Not saved.

**Followed (57 fields):**
- Ledger: the banner on the screen.
- Unit and Stock Item: `NotSaved`.
- Voucher Type numbering: `NotSaved`.
- Company create and GST registration: 501 `NOT_SAVED`.
- F11: `notSaved[]`.
- Receipt No. and Bank Allocations: `notSaved[]` and the note on the screen.
- Sales Order: Accept refused with 501.

**Breaches (2):**
1. **Delivery Note, Party A/c name (row 50).** `notes.ts` sends `counterparty_id`. The recorded answer of `POST /accounting-inventory/movements` does not return it, and `screen_fields.json` row 001c-p says "stock_movement has no column for it". If the engine drops it, the screen says nothing. To verify with a recorded answer (rule L-05).
2. **Ledger screen, the "What this screen sends" panel** (`LedgerScreen.tsx:203`). It lists Under, alias, type of duty, tax type, GST and HSN details under "to engine". The server sends only name and nature (`masters.ts` `createLedger`). The banner on the same screen says they are not saved, so the screen contradicts itself.

**The reverse fault (29 fields): marked "no place", but the owner has one since 10-Dec.**
- The customer ledger, 9 fields + alias: `POST /parties-and-contacts/parties`, PR #87. The app still answers "no create route (P1)" (`masters.ts`, `LedgerScreen.tsx:91`).
- The GST registration type, on Party Details and S3: `registration_type_code`, pc_0053, returned by R1 and R2. The screen says "no place in P&C yet (P3)" (`voucherParts.tsx:86`). The `PcIdentifier` type in `client.ts` has no such field.
- Stock Item, 6 fields: the create route of PR #88. The app says "E16, next week". The client still reads `sample_cost`, now renamed `standard_cost`.
- Voucher numbering, 10 fields: `POST /accounting-billing/series`, PR #88. The app says "E7, next week".
- The export LUT tax code: `ZERO-LUT`, PR #86.

**Parked in the engine's `details` (38 fields).**
- This is a home only in storage. 23 of the 38 belong to no named owner: Dispatch 7, e-Way 9, the Delivery Note's print fields 6, Buyer's Debit Note No. 1.
- The rest are other owners' facts: Sales order details 4, Inventory links 2, P&C addresses 2, our screen settings 2, the disputed consignee 2, the engine's own SAC 1, and the note's GST-or-not switch 1 (row 73, split).
- These are not breaches: the engine invites `details`. But nobody answers "what does this field mean, and who reads it next?"

**Missing (29), not on our screen or not built:**
- C/EV-006, 17: the foreign party, Export Details 8, currency and exchange rate, place of supply, LUT number.
- D/EV-007, 8.
- The order date, the order pick and the pending balance (001b), 3.
- The Buyer's Debit Note Date on the notes, 1: Tally shows it, our NoteVoucher does not. To verify against the Tally screenshots of EV-008.

**Our own documents still say "our app keeps it":**
- `deliverables/decision/event-001/decision_box.md`: groups 1–3, 116 fields.
- `app/web/src/scope.ts`, comment at the top.

Both conflict with the decision of 09-Dec. They need re-sorting into: owner, engine `details`, or not saved.

## 5. Other findings for the next run

- **The goods out with the invoice are refused (row 53).** `sales.ts` `approve()` still sends `issue_goods: true` on a periodic book. The engine has refused this since PR #89 (be_flow: 422 `unknown_field`). The movement must now be its own call, with `source_document_line_id`. This is EV-001's Inventory field: integration's to fix; engine (A2) to confirm.
- **P1 can likely close on the engine P&C.** A create route exists, and a foreign party (country US, no GSTIN) was created in the 10-Dec probe. Gap P1 in `team/gaps.md` still says open.
- **P3 is only partly closed.**
  - P&C has `regular`, `composition` and `sez`; an unregistered party is "no IN_GST row".
  - Tally lists 12 types (`ship-to-and-registration-type/README.md`). "Unknown", used for the foreign party in C, has no code.
  - Proposed P-row: "P3 narrowed: Unknown, Deemed Exporter, EOU, Government/TDS, Embassy …, to map".
- **New P-row candidate: look up a party by our id.** `02_engine_pnc_write_api.md` §8.2 says "we must store every party_id ourselves". That clashes with the no-data decision. Ask P&C for a lookup by `source_app` + `source_key`.
- **The Sales Order owner is disputed.** Decision D-box says Sales; we asked the engine (E19). One owner is to be named.
- **TDS receivable in scenario B.** The section and certificate fields have no owner (Taxation). Which fields Tally shows here is to verify.

## Done
- 263 fields, in 80 rows, each with one owner, one API and one state: the table in §2. It was built from the app's code and the screens' labels, and counted by script (the row counts were checked against the field lists).
- The 176 count reconciled by its totals (§1); 6 double owners (§3); the L-04 check (§4).

## Not done / missing (owner)
- A row-by-row match with the gap report rev 24 (176): its list is not in the repo. Bijay or the lead should export it, or refresh `screen_fields.json` (engine).
- `team/contracts/field_owners.md` is not written: this run is check-only. This table is its first draft for the next run (backend).
- No Tally capture was run. The B, C and D fields come from the 10-Dec screenshots only; LUT number, currency and the TDS fields are to verify (analyst / Bijay).
- The P-row changes proposed above (P1 close, P3 narrowed, a lookup by our id, the credit-period owner) are not written to `team/gaps.md`: this run is findings only.

Lessons read: L-04, L-05, L-07 (Backend, Engine, Team); L-01..L-03 and L-06 skimmed (not Backend).

<!-- Reviews are added below by the reviewer, newest last. Do not edit someone else's line. -->
