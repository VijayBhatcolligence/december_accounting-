# Report 2 · Shivaprasad's P&C (Backend 1.1) · Event 001 · 11-Dec-2026 · repo `aikyat-parties-contacts` `main` @ `9f9e1a6` (all 64 branches searched); hosted https://parties-contacts.aikyat.com

Result: Under Q-21 (party data only from Shivaprasad's APIs), **0 of 35** Event 001 party fields are served: `main` (deployed) has no party route, only `/healthz` and `/people` (Bearer token). Gaps: 28 needed by Event 001 (our company 12: F-shivaprasad-03; the customer 16: F-shivaprasad-04) + 7 later (F-shivaprasad-05). An unmerged branch (`5919884`, operated-parties) would serve 11 of the 12 company fields. The engine's own `pc` answers are kept below as information only (not used on 1.1).

Written by external (tasks #9, #12, Q-21 addendum). Run and report only. Routing: `team/contracts/field_routing.md` (section Q-21).

## On Backend 1.1 (Q-21)

| # | Scope | Event / scenario | Expected | Actual | Pass / fail | Evidence | Missing field / function | Action | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B2-Q1 | Hosted P&C up | all | Answers at the hosted address | `/healthz` 200 (production, staging); `/readyz`, `/openapi.json` 404 | pass | `T9_evidence/hosted_pnc_probe.txt` | – | – | – | – |
| B2-Q2 | Our company (S1, S1b, S3, e-Way Bill dispatch-from) | AE-EV-001 | 12 fields from a P&C read | No route on `main`; branch-only `GET …/operated-parties` (not deployed) lacks the registration type | fail | `main.py` @ `9f9e1a6`: 260, 276, 316; branch `5919884` `main.py:526` | Operated-company read on main + registration type | F-shivaprasad-03 drafted | Shivaprasad | drafted |
| B2-Q3 | The customer (S6, S10 Party Details, pick list) | AE-EV-001 | 16 fields + customer list on a date | No route on any branch; docs specify only a create (`POST …/parties`, p02) and "a read API for Accounting" (unspecified) | fail | all-branch search; `p02-customers-vendors.html:123` | Customer list + party read on a date | F-shivaprasad-04 drafted | Shivaprasad | drafted |
| B2-Q4 | Contacts, fax, alias, ship-to | later | 7 fields | No route | later | as above | Reads, decisions | F-shivaprasad-05 drafted | Shivaprasad | drafted |
| B2-Q5 | Which build is deployed; tokens | all | Known build and access | Unverified: only `/healthz` callable without a token. `/people` needs the shared read token; branch B1 a "reference-read" token | not tested | `main.py:316`; branch `main.py:526` | – | Bijay decides whether to supply a token | Bijay | open |

## Information only: the engine's own `pc` (not used on 1.1, Q-21)

| # | Scope | Event / scenario | Expected | Actual | Pass / fail | Evidence | Missing field / function | Action | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B2-01 (superseded by B2-Q1…Q5) | Hosted P&C reachable, with party routes | all | Party reads at the hosted address | Address found (Q-10, 11-Dec): https://parties-contacts.aikyat.com (+ staging); `/healthz` 200; at `9f9e1a6` it serves **no party routes** (only `/people`, bearer token) | fail (no party route hosted) | `team/results/T9.md` addendum, `T9_evidence/hosted_pnc_probe.txt` | Party read routes on the hosted API | Question to Bijay; draft ask to Shivaprasad (lead) | Shivaprasad / Bijay | open |
| B2-02 | Our company (own-companies) | AE-EV-001 | UAT Valves Private Limited, IN-KA, IN, PAN, GSTIN 29AAECU0000U1Z1 | Same | pass (engine `pc`) | `T9_evidence/get_own_companies.json` | – | Retest on hosted | external | open (hosted) |
| B2-03 | The customers of our company | AE-EV-001 | Ganesh in the list | 4 customers incl. Ganesh; `search=ganesh` finds him | pass (engine `pc`) | `T12_evidence/c3_customers.json`, `c3_search.json` | – | Retest on hosted | external | open (hosted) |
| B2-04 | Ganesh on the invoice date | AE-EV-001 | Name, state, country, PAN AAECG0000G, GSTIN 29AAECG0000G1Z8, customer of UAT | Same | pass (engine `pc`) | Ganesh read 11-Dec (`?on=2026-12-02`) | – | Retest on hosted | external | open (hosted) |
| B2-05 | Street and PIN | AE-EV-001 | Plot 18, Peenya Industrial Area 560058; 12, 3rd Main, Rajajinagar Industrial Estate 560044 | `address_lines: []`, `postal_code: null` on both | fail | same + `T12_evidence/post_party_probe.json` (model stores them) | Sample values | F-shivaprasad-01 drafted | Shivaprasad | drafted |
| B2-06 | GST registration type and status | AE-EV-001 | Regular, Active, on both GSTINs | `null`, `null`; create refuses a GSTIN without the type | fail | `T12_evidence/post_party_no_regtype.json` | Sample values | F-shivaprasad-02 drafted | Shivaprasad | drafted |
| B2-07 | Create a party | later (AE-EV-002, scenario A) | 201 with identifiers, address, relationship | 201; street, PIN, type, standing returned | pass (engine `pc`) | `T12_evidence/post_party_probe.json` | – | – | – | – |
| B2-08 | Contact points, change a party (dated), people, alias, ship-to | later | Phone, e-mail; C6 change; C5 people; display name; ship-to proposal | No route or field in the engine's P&C | later / open | openapi `PartyCreateIn`; no PATCH / PUT under `/parties-and-contacts`; no `/people` | – (not used in Event 001) | Ask when their event comes | Shivaprasad | open |

Two homes (listed, decide nothing): our GSTIN is both a P&C identifier and an engine tax registration (`/accounting-tax/registrations`, `valid_from` 2026-04-01); party fields exist both in the engine's `pc` and (to verify) in the hosted API.

Test data note: two probe parties were sent to the engine's test database (`aikyat_engine`): "T12 Probe Traders" (created, `source_app` `t12_probe`) and "T12 Probe Two" (refused, nothing stored).

Next
- Bijay puts the hosted address in `external/.env` (Q-10); then every B2 row is re-run on the hosted API and both are compared.
