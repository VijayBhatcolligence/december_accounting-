# Contract A · our server ↔ Aryan's engine (Connection A), and the engine's test double

Owner: integration · 11-Dec-2026 (T22) · engine `accounting-anchor` @ **f98e5ac** (migration `acct_0059`).
Code: `app/server/src/adapters/external/engine_client.ts` (Connection A only). Party data is Connection B (`pnc_client.ts`, Q-21), not here.

## 1. What the engine's behaviour is taken from (L-05)

| Source | What | How it was made |
| --- | --- | --- |
| `app/server/test/fixtures/be_flow_f98e5ac.json` | 122 calls (requests + the engine's live answers) | `04_engine/tools/er_page/be_flow.json` (47ab7f3) replayed **once** over HTTP on a **fresh** database `aikyat_engine_f98e5ac_t22` (engine on :8010), `team/results/T1_smoke/smoke_replay.py`; turned into this file by `team/results/T22_evidence/make_flow.py`. 119 / 122 same status and code as 47ab7f3 (the 3 differences as in T9: #32, #33 `not_own_company`, #51 a line with no tax code is now taken) |
| `app/server/test/fixtures/engine_extra_f98e5ac.json` | 25 calls the be_flow does not hold | `team/results/T22_evidence/record_extra.py`, `record_extra2.py`, and two GETs, on the same database **after** the replay |
| `fixtures/engine_sample.json` | (f32988c / ac2c240, 15 accounts) | **No longer read** by the double (superseded). Kept, not deleted |

Cited in code as "be_flow N" and "extra N" (the `i` of each call).

## 2. The calls our adapter makes, and the recorded answer each rests on

| Our call | Route | Recorded |
| --- | --- | --- |
| books, accounts, rule | `GET /accounting-core/books`, `…/books/{id}/accounts`, `GET /accounting-core/rules/invoice_approved` | be_flow 0, 1 (**19 accounts**, two party control accounts: Trade Receivables, Advance from Customers), 3 |
| tax codes, registrations, items | `GET /accounting-tax/codes`, `/registrations`, `GET /accounting-inventory/items` | be_flow 35, 36, 37 (items carry `standard_cost`) |
| stock method | `GET/PUT /accounting-inventory/settings/{book}` | be_flow 38, 39; extra 0, 1 |
| invoice draft, replace, list, read | `POST/PUT/GET /accounting-billing/documents…` | be_flow 41-48, 50-51, 57-58 |
| preview | `GET …/documents/{id}/preview` | be_flow 49 (invoice_approved v2), 65 (credit_note_approved **v2**), 72 (debit_note_approved **v3**) |
| approve | `POST …/documents/{id}/approve {approved_by}` | be_flow 53, 54, 61, 63; **52: `issue_goods` refused (422 unknown_field)** |
| goods out for an invoice | `POST /accounting-inventory/movements` with `source_document_line_id` | be_flow 55 (perpetual: COGS entry); extra 4 (periodic: no entry), 5 (same key, same body → 200 same), 6 (same key, other body → `source_key_reused`), 7 (a line id that is no document line is still taken), 8 (`maker_is_checker`) |
| the goods back after a cancel | `POST /accounting-inventory/movements` kind `returned`, `returns_movement_id` | be_flow 116 (cancel: entry only), 117; extra 9, 10 |
| movements of a document | `GET /accounting-inventory/movements?book_id&document_no&kind` | extra 23, 24 |
| cancel | `POST …/documents/{id}/cancel` | be_flow 75, 114-116 |
| credit note line ledger | `POST /accounting-billing/documents` kind `credit_note` | **extra 13-17: any `income_account_id` on a credit note line is refused** ("a credit note follows its invoice line"); extra 19-22: no GST, no account → Dr Sales Returns / Cr Trade Receivables, bill = the invoice |
| manual journal | `POST /accounting-core/entries` (Idempotency-Key) | be_flow 23-25 |
| reports | entries, entry, trial balance, counterparty totals, party ledger, open items | be_flow 7, 9-13, 34, 99, 121 |
| field report | `GET /accounting-core/field-report` | be_flow 120 |
| periods | (not called; the double refuses dates before 1-Dec-2026) | be_flow 2: a fresh book has Apr–Nov 2026 closed, Dec–Mar open |

## 3. The double against the recording

`team/results/T22_evidence/double_replay_f98e5ac.txt`: the 122 recorded calls replayed on the double: **90 / 122 same status and code**. The 32 others are routes our adapter does not call yet: periods close/reopen (2, 28, 30), vocabulary (14), book create (32, 33), banking (84-98: step S5), series (100-104: F-aryan-01), item create/delete (105-109), P&C create and source keys (110-113: not used on 1.1, Q-21).

## 4. TEST DOUBLE GUESS: where the double answers without a recorded answer

| # | Where (`test/fake_engine.ts`) | Guess | To close |
| --- | --- | --- | --- |
| G1 | movements | `item_not_found` code for an unknown item | record once |
| G2 | movements | `movement_not_found` for a return naming an unknown issue | record once |
| G3 | movements | a return naming **no** issue is taken (EV-008 after an invoice whose goods never went out) | record once (EV-008 on the real engine) |
| G4 | movements | a movement on a book with **no** stock method set is treated as perpetual | record once |
| G5 | notes | a credit note on a **service** line debits Sales Returns, as for goods | record once (EV-008/009 variants) |
| G6 | documents | `line_not_on_invoice` for a note line naming no invoice line (labelled "TEST DOUBLE:" in its reason) | record once |
| G7 | approve | `double_only_one_income_kind`: one income kind per invoice (the engine makes one income part per kind) | record goods + service on one invoice (shape 3, Q-18) |
| G8 | documents | answers keep the values as sent (`quantity: "100"`); the engine answers `"100.0000"`, adds `amounts_are`, line `discount` | not relied on by the adapter; known difference |
| G9 | P&C routes | copied from the engine's own `pc` sample: **TEST DOUBLE only** (tests, ENGINE_STANDIN), never Backend 1.1 (Q-21) | Shivaprasad's party routes |
| G10 | `POST /accounting-core/entries` | banking allocation checks (`allocation_exceeds_open`, be_flow 94) are not modelled | step S5 |

## 5. Changed since the 47ab7f3 double (11-Dec, T22)

- 19 accounts (was 15): adds Advance from Customers (control, party, no manual journal), Bank Charges, HDFC Bank, TDS Receivable. **A test that creates "HDFC Bank" is now refused `ALREADY_EXISTS`** (as the real engine would).
- `issue_goods` on approve → 422 `unknown_field` (be_flow 52); goods out only by their own call.
- Credit note v2 / debit note v3; the party line's bill = the **invoice's** number.
- A credit note line naming any account → 422 `income_account_not_allowed` (extra 13-17). **The Discount Allowed guess is dropped.**
- A line with no tax code takes its item's default (be_flow 51, J-030).
- Movements: idempotent by key, `source_key_reused`, `return_exceeds_issue`, `maker_is_checker`, periodic without entry, list route.

## 6. Feedback evidence for external (Agent 3), not a workaround

| Finding | Evidence | Draft owner |
| --- | --- | --- |
| EV-009 (cash discount as a credit note on **Discount Allowed**) cannot be saved: a credit note line takes no ledger; the engine always debits Sales Returns | extra 13-17, 19-22 | external → Aryan (new F-aryan item) |
| A movement naming a `source_document_line_id` that is no document line is taken (no check) | extra 7 | external → Aryan (low) |
