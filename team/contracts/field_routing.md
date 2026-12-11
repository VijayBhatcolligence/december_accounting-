# Field routing, Backend 1.1: Event 001 (AE-EV-001, Sales invoice to Ganesh Engineering)

Owner: external · Task #12 (Phase 4a) · 11-Dec-2026 · **Draft until Bijay agrees** (brief v3 §1: routing is decided field by field by Bijay; until then we test and report both, and change nothing).

Backend 1.1 = Aryan's engine `f98e5ac` (local, http://127.0.0.1:8000) + Shivaprasad's hosted P&C API (address found 11-Dec: https://parties-contacts.aikyat.com; `/healthz` 200; **at `9f9e1a6` it has no party routes**, so no Event 001 party field can come from it yet: `team/results/T9.md` addendum). Meanwhile the party side was tested on the engine's own P&C (`/parties-and-contacts/...`, schema `pc`, sample parties written by Shivaprasad in the engine repo, migration `20261203_0041`).

## Q-21 (Bijay, 11-Dec-2026): on Backend 1.1, party data comes ONLY from Shivaprasad's APIs

**This section overrides the P&C rows further down.** The engine's own `pc` (`/parties-and-contacts/...`) is **not used on 1.1**; its answers below stay as information only, marked "engine `pc`: not used on 1.1 (Q-21)". Source: `external/aikyat-parties-contacts`, fetched 11-Dec (64 remote branches; `main` = `9f9e1a6`, 03-Dec). Hosted: https://parties-contacts.aikyat.com (`/healthz` 200).

### Shivaprasad's APIs found (every branch searched)

| # | API | Where | Auth | Party fields it gives | Class |
| --- | --- | --- | --- | --- | --- |
| H1 | `GET /healthz` | `main` `main.py:260` | none | none (`{"status":"ok"}`) | on main, deployed (origin contract `record_status: applied`; probed 200) |
| H2 | `GET /api/v1/workspaces/{workspace_id}/people` | `main` `main.py:316` | shared read token, `Authorization: Bearer` | none for a party; persons: `contact_id`, `rendered_name`, `email`, `position`, `status`, `kind` … (a candidate for `made_by`, later) | on main; deployed with main (which build is live: unverified, needs the token) |
| H3 | `GET /readyz` | `main` `main.py:276` | none | none | on main, **not exposed** through ingress (404) |
| B1 | `GET /api/v1/workspaces/{workspace_id}/operated-parties` | branch `codex/pnc-gst-onboarding-review` `5919884` (05-Nov, piyushkumar), `main.py:526`; not merged | separate "reference-read" token, Bearer | our company: `party_id`, `legal_name`, `legal_form_code`, `trade_names[]`, `locations[]` (`address_lines`, `locality`, `administrative_area_code`, `postal_code`, `country_code`, since/until), `identifiers[]` (IN_PAN / IN_GST: `value`, `jurisdiction_scope_code`, `standing_code`, since/until). **No registration type** | only on a branch (not on main, so not deployed) |
| B2 | `POST /api/v1/workspaces/{workspace_id}/parties/{party_id}/gst-registrations` | same branch, `main.py:564` | separate "onboarding-write" token | writes a GSTIN for our company (`gstin`, `business_location_id`, `standing`, since/until, evidence and decision refs) | only on a branch; a write, not used by Event 001 |
| D1 | `POST /api/v1/workspaces/{workspace_id}/parties` (Idempotency-Key `account:<ledger GUID>`; `party_kind`, `legal_name`, `identifiers`, `standing` customer/supplier, `location` {address, pincode}, `email`, `phone`, `source`) → 201/200 `party_id` | `docs/proposals/m2-tally/p02-customers-vendors.html:123` (16-Oct) | "the connector's own service token" | create a customer / vendor | only specified in docs (not built on any branch) |
| D2 | "a read API for Accounting" | `p01-operated-company.html`, `p02-customers-vendors.html` ("To build") | – | not specified | only named in docs |

Not P&C's own APIs (outbound calls P&C makes): Control Plane `/api/v1/control/workspaces…` and Identity `/api/identity/admin/v1/workspaces/{id}/members`.

### The 35 Event 001 party fields on Backend 1.1

"Served" = on `main` and deployed. Branch-only and docs-only APIs are shown but do not count as served.

| Screen | Field | Event 001 value | Shivaprasad's API (1.1) | State on 1.1 | Feedback | Engine `pc` (information only; not used on 1.1, Q-21) |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | Company Name | UAT Valves Private Limited | none on main; B1 `legal_name` (branch only) | gap | F-shivaprasad-03 | ✅ |
| S1 | Mailing Name | = legal name | none on main; B1 (branch only) | gap | F-shivaprasad-03 | ✅ |
| S1 | Address (street) | Plot 18, Peenya Industrial Area | none on main; B1 `address_lines` (branch only) | gap | F-shivaprasad-03 | ❌ empty |
| S1 | State | Karnataka | none on main; B1 `administrative_area_code` (branch only) | gap | F-shivaprasad-03 | ✅ |
| S1 | Country | India | none on main; B1 `country_code` (branch only) | gap | F-shivaprasad-03 | ✅ |
| S1 | Pincode | 560058 | none on main; B1 `postal_code` (branch only) | gap | F-shivaprasad-03 | ❌ empty |
| S1 | Telephone · Mobile · E-mail · Website (4) | – (later) | none (D1 specifies email, phone on create only) | gap, later | F-shivaprasad-05 | none |
| S1 | Fax | – (open) | none | gap, later / open | F-shivaprasad-05 | none |
| S1b | The company names | UAT Valves Private Limited | none on main; B1 (branch only) | gap | F-shivaprasad-03 | ✅ |
| S3 | GSTIN/UIN | 29AAECU0000U1Z1 | none on main; B1 identifier IN_GST (branch only) | gap | F-shivaprasad-03 | ✅ |
| S3 | State (of the GSTIN) | Karnataka | none on main; B1 `jurisdiction_scope_code` (branch only) | gap | F-shivaprasad-03 | ✅ |
| S3 | Registration status | Active | none on main; B1 `standing_code` (branch only) | gap | F-shivaprasad-03 | ❌ null |
| S3 | Registration type | Regular | none (not in B1's model either) | gap | F-shivaprasad-03 | ❌ null |
| S6 | Name | Ganesh Engineering | none (no read of a customer anywhere) | gap | F-shivaprasad-04 | ✅ |
| S6 | (alias) | – (open) | none | gap, later / open | F-shivaprasad-05 | none |
| S6 | Mailing Name | Ganesh Engineering | none | gap | F-shivaprasad-04 | ✅ |
| S6 | Address (street) | 12, 3rd Main, Rajajinagar Industrial Estate | none | gap | F-shivaprasad-04 | ❌ empty |
| S6 | State | Karnataka | none | gap | F-shivaprasad-04 | ✅ |
| S6 | Country | India | none | gap | F-shivaprasad-04 | ✅ |
| S6 | Pincode | 560044 | none | gap | F-shivaprasad-04 | ❌ empty |
| S6 | PAN/IT No. | AAECG0000G | none | gap | F-shivaprasad-04 | ✅ |
| S6 | Registration type | Regular | none | gap | F-shivaprasad-04 | ❌ null |
| S6 | GSTIN/UIN | 29AAECG0000G1Z8 | none | gap | F-shivaprasad-04 | ✅ |
| S10 | Party Details: Buyer (Bill to) | Ganesh Engineering, on 2-Dec-26 | none (no party read on a date, no customer list) | gap | F-shivaprasad-04 | ✅ |
| S10 | Party Details: Mailing Name | Ganesh Engineering | none | gap | F-shivaprasad-04 | ✅ |
| S10 | Party Details: Address | as S6 | none | gap | F-shivaprasad-04 | ❌ empty |
| S10 | Party Details: State | Karnataka | none | gap | F-shivaprasad-04 | ✅ |
| S10 | Party Details: Country | India | none | gap | F-shivaprasad-04 | ✅ |
| S10 | Party Details: GST Registration type | Regular | none | gap | F-shivaprasad-04 | ❌ null |
| S10 | Party Details: GSTIN/UIN | 29AAECG0000G1Z8 | none | gap | F-shivaprasad-04 | ✅ |
| S10 | e-Way Bill: Dispatch from | our address | none on main; B1 `locations` (branch only) | gap | F-shivaprasad-03 | ❌ empty |
| S10 | e-Way Bill: Ship to | – (open) | none | gap, later / open | F-shivaprasad-05 | none |

Rows: 32 lines = 35 fields (S1 contacts count 4).

| Count (35 fields) | Fields |
| --- | ---: |
| **Served by Shivaprasad's API on main, deployed** | **0** |
| Gap, needed by Event 001 | 28 (our company 12: F-shivaprasad-03; the customer 16: F-shivaprasad-04) |
| Gap, later / open (empty in Event 001) | 7 (contacts 4, fax, alias, ship-to: F-shivaprasad-05) |
| Of the 35, would be served if branch B1 were merged and deployed | 11 (our company: all of F-shivaprasad-03 except Registration type) |

Also needed by the invoice flow (not a Tally field): the **customer pick list** (customers of our company) and the party's id for the engine's `counterparty_id`: no API (F-shivaprasad-04).

## How to read

- **Field set:** the Event 001 fields already sorted for Aryan (`deliverables/aryan/event-001/what_we_need_by_screen.md`, 78 fields) and for Shivaprasad (`deliverables/shivaprasad/event-001/what_we_need_by_screen.md` draft 2, 35 fields) = **113 of Tally's 220**. The other 107 are in the decision box (not routed here). Note: the Aryan file's header still says "P&C 41 / neither 101"; Shivaprasad's draft 2 says "P&C 35 / engine 69 / neither 116". Its row totals give 78 + 35: the headers are stale, to be aligned (no field is lost).
- **Route to:** `engine` · `P&C` (hosted, or the engine's `pc` meanwhile) · `both` (two homes: listed, not decided) · `none` (no place in Backend 1.1) · `Tally layer` (a Tally-only setting; brief v3 / CLAUDE.md §2: kept in the Tally layer linked to core ids, never balances).
- **State:** ✅ works (run or recorded answer) · ◐ partly · ❌ missing (feedback file) · ⏳ later (not used in Event 001) · ? unverified.
- **Evidence:** `T12/…` = `team/results/T12_evidence/…` (live calls at `f98e5ac`, 11-Dec); `R#n` = step n of the clean replay of `be_flow.json` at `f98e5ac` (`team/results/T9_evidence/smoke_out_f98e5ac.json`). Header `X-Workspace-Id: sales-uat` on every call.

## The calls (Backend 1.1)

| Id | Call | Returns | Evidence |
| --- | --- | --- | --- |
| P1 | `GET /parties-and-contacts/own-companies?on=` | Our companies: `party_id`, `legal_name`, `legal_form_code`, `identifiers[]` (scheme, value, scope, `gst_state_code`, `standing_code`, `registration_type_code`, since/until), `addresses[]` (`address_lines`, `locality`, `state_code`, `postal_code`, `country_code`, `purposes`), `operated_party_id`, `branches` | `T9_evidence/get_own_companies.json` |
| P2 | `GET /parties-and-contacts/parties/{id}?on=` | One party, as P1 + `relationships[]` | `T9_evidence/get_party_prestige.json`, Ganesh read 11-Dec |
| P3 | `GET /parties-and-contacts/parties?relationship=customer&with_party_id=<UAT>&on=` (also `search=`) | List: `party_id`, `legal_name`, `gstins[]` | `T12/c3_customers.json` (4 customers), `T12/c3_search.json` |
| P4 | `POST /parties-and-contacts/parties` | Creates a party with identifiers, addresses, relationship; 201 / 200 same key | `T12/post_party_probe.json` (201), `T12/post_party_no_regtype.json` (422) |
| P5 | `POST /parties-and-contacts/parties/{id}/source-keys` | Attaches our id to a party | R#113 |
| E1 | `GET/POST /accounting-core/books`, `POST …/books/{id}/fiscal-years`, `GET …/periods` | Book: `currency`, `fiscal_year_start_month`, `statement_layout`; periods | `T12/books.json`, R#0, R#2, R#32 (create needs an own company) |
| E2 | `POST /accounting-core/accounts`, `GET/POST /accounting-core/account-groups` (+ `from-template`) | Account: `name`, `nature`, `group_id`, `code`, `subledger_type` | R#31, R#1 |
| E3 | `POST /accounting-billing/documents` → `POST …/{id}/approve` (draft → number + entry) | Document, then `journal_entry_id`, `number` | `T12/ev001_draft.json`, `T12/ev001_approve.json`, R#41–R#59 |
| E3b | `GET /accounting-billing/documents/{id}/preview` | The entry before approval | `T12/ev001_preview.json`, R#49 |
| E4 | `GET /accounting-core/entries?source_key=` / `GET /accounting-billing/documents?source_key=` | The entry / document by our key | R#8, R#44 |
| E5 | `GET /accounting-core/books/{id}/party-ledger?account_id=&party_id=&from=&to=`; `…/counterparty-totals?account_id=&as_of=` | Party balance (closing + side); balances by party for one account | `T12/counterparty_totals_TR_after.json` (Ganesh 5,90,000 Dr), R#9 |
| E6 | `GET /accounting-core/books/{id}/entries?from=&to=` + `GET /accounting-core/entries/{id}` | Entries (date, `source_doc_no`, `source_doc_type`, total); lines need one read per entry | R#12, R#7, `T12/ev001_entry.json` |
| E7 | `GET /accounting-core/books/{id}/trial-balance?as_of=` | Rows per account (debit / credit), totals; no rows per party | `T12/tb_after.json`, R#11 |
| E8 | `GET /accounting-core/books/{id}/accounts` | 20 accounts with `nature`, `group_name`, `control`, `postable` | R#1 |
| E10 | `GET/POST /accounting-billing/series`, `GET …/series/invoice/peek?book_id=&on=` | Series per book, kind and fiscal year: `prefix`, `width`, `next`; peek gives the next number without using it | `T12/series.json`, `T12/peek.json`, `T12/series_2026_start420.txt` (409) |
| T1 | `GET /accounting-tax/registrations`, `GET /accounting-tax/codes` | Our GST registration (`tax_number`, `subdivision`, `valid_from`); tax codes (GST0…GST28, EXEMPT) | `T12/regs.json`, `T12/taxcodes.json` |

## Event 001 proved on Backend 1.1 (`f98e5ac`, live, 11-Dec)

Draft → approve of the recorded Event 001 invoice (new key `t12-ev001-f98e5ac-0001`): HTTP 200, entry **Dr Trade Receivables (party Ganesh, bill SI/26-27/0003 due 1-Jan-27) 5,90,000 / Cr Sales – Domestic 5,00,000 / Cr Output CGST 45,000 / Cr Output SGST 45,000**; party balance 5,90,000 Dr (party ledger and counterparty totals); trial balance balanced. The number is 0003, not 0420: see S9.

## Routing by screen

**P&C rows in the tables below show the engine's own `pc`: information only, not used on 1.1 (Q-21). The 1.1 routing of the 35 party fields is the Q-21 section above.**

### S1 · Company Creation · 4 engine + 11 P&C fields

| Field | Route to | Call | Returns / does today | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| Company Name | P&C | P1 | `legal_name` "UAT Valves Private Limited" | ✅ (engine `pc`); ? hosted | `get_own_companies.json` |
| Mailing Name | P&C (= legal name, agreed 4-Dec) | P1 | no separate field; legal name used | ✅ by agreement | same |
| Address (street) | P&C | P1 | `address_lines: []` on the sample | ❌ F-shivaprasad-01 | same |
| State · Country | P&C | P1 | `state_code` IN-KA, `country_code` IN | ✅ | same |
| Pincode | P&C | P1 | `postal_code: null` on the sample | ❌ F-shivaprasad-01 | same |
| Telephone · Mobile · E-mail · Website (4) | P&C | none in P1/P4 | no contact points in the party answer or create body | ⏳ later | openapi `PartyCreateIn` |
| Fax | open (to discuss with Shivaprasad) | – | – | ⏳ open | – |
| Base currency symbol · Formal name | engine | E1 | book `currency` INR (no symbol; ₹ follows from INR) | ✅ | `books.json` |
| Financial year beginning · Books beginning | engine | E1 | `fiscal_year_start_month` 4; fiscal year 2026 periods Apr–Mar | ✅ (book exists in the sample; creating another needs another own company, R#32 `not_own_company`) | R#2, R#32 |

### S1b · Change Company · 1 + 1

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| The companies to choose from | **both**: names from P&C (P1), books from the engine (E1) | P1 + E1 | P1 lists UAT Valves; E1 lists its book (`own_party_id` = UAT) | ✅ | both files |

### S2 · Company Features (F11) · 7

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| Maintain Accounts · Enable Bill-wise · Enable GST | engine behaviour (always on) | – | the engine always keeps accounts, open items by bill, GST facts | ✅ implied | R#5, R#10 |
| Maintain Inventory · Integrate Accounts with Inventory | engine (stock method) | `PUT /accounting-inventory/settings/{book_id}` | `stock_method` perpetual / periodic; nothing for "maintain inventory" itself | ◐ (Integrate ↔ perpetual is our mapping, F-13; periodic vs perpetual is Q-06) | R#38–R#39 |
| Set/Alter Company GST Rate · Enable TDS | **none** in `BookIn`: Tally layer or decision box (Bijay) | – | – | none: to agree | openapi `BookIn` |

### S3 · GST Registration · 4 P&C

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| GSTIN/UIN · State | **both**: P&C identifier (P1) and the engine's tax registration (T1) | P1, T1 | both give 29AAECU0000U1Z1, IN-KA; T1 adds `valid_from` 2026-04-01 | ✅ · two homes, not decided | `get_own_companies.json`, `regs.json` |
| Registration status (Active) | P&C | P1 | `standing_code: null` on the sample | ❌ F-shivaprasad-02 | same |
| Registration type (Regular) | P&C | P1 | `registration_type_code: null` on the sample, though P4 refuses a GSTIN without it | ❌ F-shivaprasad-02 | `post_party_no_regtype.json` |

### S4 · Ledger Sales – Domestic · 16 engine

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| Name | engine | E2 | `name` | ✅ | R#31 |
| (alias) | engine? (no field) | – | – | ⏳ (empty in Event 001) | `CoreAccountIn` |
| Under | engine | E2 (`group_id`), account groups (J-029) | groups and codes; the sample's accounts are `ungrouped` | ◐ (groups exist; Tally's 28 groups → engine groups map not yet made by us) | R#1, `tb_after.json` |
| Type of Ledger · Include in Assessable Value | none (no field) | – | – | ⏳ (Not Applicable in Event 001) | `CoreAccountIn` |
| GST applicability · HSN/SAC (4) · GST rate (4) · Type of supply | none on the account; the engine takes tax from the **item's** default tax code and the line (J-030) | – | – | ⏳ F-aryan-02 (Event 001 posts without them: values are "As per Company/Group / Not Available") | R#51, `CoreAccountIn` |
| Opening balance | engine (later) | – | – | ⏳ | – |

### S5 · Ledgers Output CGST, Output SGST · 8 engine

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| Name · Under | engine | E2 | as S4 | ✅ / ◐ | R#1 |
| Type of Duty/Tax · Tax type · Percentage · Rounding | none on the account; the engine's rule picks the CGST / SGST accounts itself | – | – | ⏳ F-aryan-02 (Event 001 posts to the right accounts without them) | `ev001_entry.json` |
| (alias) · Opening balance | – | – | – | ⏳ | – |

### S6 · Ledger Ganesh Engineering · 3 engine + 10 P&C

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| Name · Mailing Name | P&C | P2 / P3 | `legal_name` | ✅ | Ganesh read 11-Dec |
| Address (street) · Pincode | P&C | P2 | `address_lines: []`, `postal_code: null` | ❌ F-shivaprasad-01 | same |
| State · Country | P&C | P2 | IN-KA, IN | ✅ | same |
| PAN · GSTIN | P&C | P2 | AAECG0000G · 29AAECG0000G1Z8 | ✅ | same |
| Registration type | P&C | P2 | `null` | ❌ F-shivaprasad-02 | same |
| (alias) | open (display name, Shivaprasad) | – | – | ⏳ open | – |
| Under Sundry Debtors (account part) | engine | E8 | Trade Receivables (control) + the party on the line | ✅ | `ev001_entry.json` line 1 |
| Under Sundry Debtors (being a customer) | P&C | P3 | relationship `customer` with UAT | ✅ | `c3_customers.json` |
| Maintain balances bill-by-bill | engine behaviour | – | each invoice opens a bill | ✅ | R#10 |
| Opening balance | engine (later) | – | – | ⏳ | – |

### S9 · Voucher Type Sales: numbering · 9 engine

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| Method Automatic · Retain original · Show unused | engine behaviour / Tally layer | – | the engine numbers on approve; a cancelled invoice keeps its number (no unused numbers) | ✅ / Tally layer | R#53, R#116 |
| Starting Number 420 | engine | E10 `POST series` (`start`) | for FY 2026 the sample book already has a series starting at 1: **409 `series_exists`**, and there is no route to change a series | ❌ F-aryan-01 | `series_2026_start420.txt`, R#40 (fresh book: SI/26-27/0001) |
| Width 4 · Prefill with zero | engine | E10 (`width`) | `SI/26-27/0003` | ✅ | `peek.json` |
| Restart yearly | engine | E10 (one series per kind and fiscal year) | a new series per year (2027 at 0420 in R#103) | ✅ | R#102–R#104 |
| Prefix SI/26-27/ | engine | E10 (`prefix`) | as sent | ✅ | `series.json` |
| Suffix | none (no field) | – | – | ⏳ (empty in Event 001) | `SeriesIn` |

### S10 · Sales voucher · 20 engine + 9 P&C

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| Voucher type · Date · Narration | engine | E3 (`kind` invoice, `document_date`, `narration`, `details.voucher_type`) | stored; entry `source_doc_type` sales_invoice | ✅ | `ev001_draft.json` |
| No. | engine | E10 peek, then E3 approve | next number before saving; number given on approve | ✅ (0420 blocked by S9) | `peek.json`, `ev001_approve.json` |
| Party A/c name (list, id) | P&C (list) → engine (`counterparty_id`) | P3 → E3 | 4 customers of UAT | ✅ | `c3_customers.json` |
| Current balance (party) | engine | E5 | 5,90,000 Dr | ✅ | `counterparty_totals_TR_after.json` |
| Sales ledger | engine | E8 → E3 (`income_account_id`) | Cash refused as a sales ledger | ✅ | R#48 |
| Current balance (sales ledger) | engine | E7 (whole TB `as_of`) | per account | ✅ (no single-account balance call; TB used) | `tb_after.json` |
| Amount · CGST · SGST · Total | engine | E3 lines (`quantity`, `rate`, `taxable`, `tax`) | totals worked out; 18% checked; qty × rate = taxable checked (J-030) | ✅ | R#50, `ev001_draft.json` |
| Place of Supply · "Local Sales – Taxable" | engine | E3 (`place_of_supply` 29) | `tax_type` cgst_sgst | ✅ | `ev001_entry.json` facts |
| Bill-wise: New Ref · Name · Due date · Amount · Dr/Cr | engine | E3 (`due_date`) | bill = invoice number, due 2027-01-01, 5,90,000 Dr | ✅ | `ev001_entry.json` line 1 |
| Delivery note (later) | engine | – | – | ⏳ | – |
| Party Details: Buyer · Mailing name · State · Country · GSTIN | **both**: P&C (P2 `?on=`) and a copy on the invoice (E3 `counterparty_gstin`) | P2, E3 | values as S6 | ✅ · two homes (the invoice keeps the GSTIN as a fact; by design) | `ev001_draft.json` |
| Party Details: Address | P&C | P2 | street and PIN empty | ❌ F-shivaprasad-01 | – |
| Party Details: Registration type | P&C | P2 | null | ❌ F-shivaprasad-02 | – |
| e-Way Bill: Dispatch from | P&C (our address) | P1 | street and PIN empty | ❌ F-shivaprasad-01 | – |
| e-Way Bill: Ship to | open (Shivaprasad's ship-to proposal); the engine has `ship_to_party_id` on the document | P2 / E3 | `ship_to_party_id: null` | ⏳ open | `ev001_draft.json` |
| `made_by` / `approved_by` (not a Tally field) | engine (free text today); people route not in the engine | E3 | names stored; maker ≠ checker checked | ✅ / ⏳ people (C5) later | R#63 |

### S11 · Day Book and Trial Balance · 10 engine

| Field | Route to | Call | Returns | State | Evidence |
| --- | --- | --- | --- | --- | --- |
| Day Book: Date · Vch Type · Vch No. · Debit · Credit · Particulars | engine | E6 (list) + one entry read per voucher for Particulars and lines | the list gives date, type, number, total; the party and lines come from the entry read | ✅ (two calls) | R#12, R#7 |
| Trial Balance: Particulars · Closing Dr · Cr · Grand Total | engine | E7 + E5 `counterparty-totals` on Trade Receivables for Tally's per-party rows | TB per account; Ganesh 5,90,000 Dr from counterparty totals | ✅ (two calls) | `tb_after.json`, `counterparty_totals_TR_after.json` |

## Two homes, listed for Bijay (decide nothing)

| Field | Home 1 | Home 2 | Note |
| --- | --- | --- | --- |
| Our GSTIN and its state | P&C identifier `IN_GST` (P1) | Engine tax registration (T1, with `valid_from`) | Same value today |
| Customer's GSTIN on the invoice | P&C (P2) | Invoice fact `counterparty_gstin` (E3) | The invoice copy is the GSTR-1 fact; by design |
| The company list | P&C own companies (P1) | Engine books (E1) | One book per own company |
| Party fields: engine `pc` vs Shivaprasad's hosted API | engine `/parties-and-contacts/...` (tested) | hosted P&C | **unverified: hosted P&C address pending** (Q-10) |

## Counts (113 routed fields, counted row by row from the two source files)

**Under Q-21 (Backend 1.1):** engine 78 as below; P&C 35 → **0 served, 28 gap, 7 gap later** (section Q-21). The P&C column below is the engine's `pc`, information only.

| State | Engine (78) | P&C (35) | Total |
| --- | ---: | ---: | ---: |
| ✅ works (incl. by agreement, or two calls) | 48 | 18 | **66** |
| ◐ partly | 4 (Maintain Inventory, Integrate, Under ×2) | 0 | **4** |
| ❌ missing (3 feedback items: F-aryan-01, F-shivaprasad-01, F-shivaprasad-02) | 1 (Starting Number) | 10 (street + PIN 6: S1 2, S6 2, S10 Address 1, Dispatch from 1; registration type / status 4: S3 2, S6 1, S10 1) | **11** |
| ⏳ later / open (empty in Event 001; F-aryan-02 covers 14 of them) | 23 | 7 | **30** |
| none: to agree (Tally layer / decision box) | 2 (GST rate, TDS switches) | 0 | **2** |

Hosted P&C: every P&C row is "? unverified" until Q-10 is answered; the P&C states above are the engine's own `pc` at `f98e5ac`.
