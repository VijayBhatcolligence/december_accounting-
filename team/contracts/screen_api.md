# Contract: the screen API (app/web ↔ app/server), the same on both backends

Owner: integration · S0 of the backend switch (`backend_switch.md` §9) · 11-Dec-2026 (T22) · source: `app/server/src/routes.ts` as built today.
State: built for Backend 1.1 (external); Backend 1.2 (own) answers every screen route `501 NOT_SAVED` (side `own`) until step S7. For review: backend (contract), ui (task #25).

## 0. Rules every route follows

| Rule | What it means for the screen |
| --- | --- |
| **One error shape** | `{ code, message, field?, side? }`. `side`: `engine` (Aryan's engine refused), `pnc` (Shivaprasad's P&C), `own` (Backend 1.2), `app` (this server's own check). Show "Engine (Aryan) refused: …", "P&C (Shivaprasad): …", "Backend 1.2: …" |
| **Not saved** | `501 { code: 'NOT_SAVED', message: '<what> is not saved: <why, gap id>', side }`: the screen stays, the field or action is marked **Not saved** with the message (L-04) |
| **P&C gap (Q-21)** | `501 { code: 'PNC_NO_ROUTE', side: 'pnc', message: '… (F-shivaprasad-03 / -04) …' }` on Backend 1.1 with the hosted P&C: Shivaprasad's API has no party route yet. Show it as a P&C gap, never fill the value from elsewhere |
| **Headers the screen sends** | `x-user: ae \| am` (self-declared until sign-in, Q-24) · `x-company: <company id of the ACTIVE backend>` (letters, digits, `_ . : -`, ≤ 100) · **`x-backend-gen: <generation>`** (new, Q-11: see §1) · `content-type: application/json` |
| **Headers every `/api` answer carries** | `x-backend: external \| own` · `x-backend-gen: <generation>` |
| **Sizes (Q-25, S-11)** | body ≤ 256 KB (`413`); names ≤ 200; narration ≤ 2,000; reason ≤ 500; codes and ids ≤ 100; `details` ≤ 16,384 characters as JSON; ≤ 200 item / ledger / journal lines; ≤ 50 bills per line. Over → `400 INVALID` with `field` |
| **Ids in a path** | must be a uuid (`400 INVALID` otherwise, S-06). Dates in a query: `YYYY-MM-DD` |
| **Unexpected error** | `500 { code: 'SERVER_ERROR', message: 'The server met an unexpected error; the detail is in its log.' }` (S-07) |
| **A document of another company** | `404 NOT_FOUND` (S-05) |

## 1. The backend switch (Q-11, new)

| Method · path | Body | Answer |
| --- | --- | --- |
| `GET /api/mode` | – | `{ approvals: boolean, backend: 'external'\|'own', label: string, parts: { side, name, url, detail? }[], double: boolean, generation: uuid, switches: number, since: ISO time }` |
| `GET /api/backend` | – | the mode answer + `choices: [{ id: 'external', label }, { id: 'own', label }]` (for the switch menu) |
| `POST /api/backend/switch` | `{ to: 'external' \| 'own' }` | the mode answer (new `generation`) + `next: 'Go to the Home page: …'`. Same backend → nothing changes. Other value → `400 INVALID` |
| `GET /api/backend/capabilities` | – | `{ backend, fields: { screen, field, state: 'saved'\|'parked'\|'not_saved'\|'missing', side, reason? }[] }`: the marks for the active backend (the web stops keeping its own lists) |
| `GET /api/backend/health` | – | external: `{ backend, engine: {...}, pnc: { source, url, reachable, note } }`; own: `{ backend, own: { url, reachable, note } }`. No secrets |
| `GET /api/health` | – | `{ ok, database: 'none', backend, generation, …health }` |

**What the web does (ui, task #25):**
1. On start: `GET /api/mode`; keep `generation`; show the badge from `label` (red **TEST DOUBLE** when `double`).
2. Send `x-backend-gen: <generation>` on **every** `/api` call.
3. The switch menu: `POST /api/backend/switch {to}` → clear the remembered company (`tm-company`), keep the new `generation`, go to the **Home page** and reload its data.
4. Any answer `409 BACKEND_CHANGED` → show "The backend was switched: nothing was sent", clear `tm-company`, `GET /api/mode`, go to Home. **Never resend** the refused request (it belongs to the other backend).
5. `NO_SUCH_COMPANY` after a switch: open the company list (F3), do not fall back silently to the first company (SW-F4).

**Server rule:** a request naming an old generation → `409 BACKEND_CHANGED` (reads and writes). A write with **no** `x-backend-gen` after a switch → `409 BACKEND_CHANGED` (until the web sends the header). `/api/mode`, `/api/health`, `/api/backend*` are never refused. The generation also changes when the server restarts.

## 2. Company and F11

| Method · path | In | Answer (Backend 1.1) |
| --- | --- | --- |
| `GET /api/companies?on=` | – | `[{ database: <company id>, name, nameFrom?, booksFrom, gstin, bookId, backend: 'external', missing: string[] }]` |
| `GET /api/company` | x-company | `{ id, bookId, name, mailingName, nameFrom, stateGstCode, booksFrom, gstEnabled, featuresSet, branch: { gstin, code } \| null, pan, from: { company, gstin, book }, missing: string[] }` or `null` when there is no company |
| `POST /api/company`, `POST /api/companies/new` | – | `501 NOT_SAVED` (side pnc) |
| `GET /api/company/gst` | x-company | `{ gstin, stateGstCode, from }` |
| `POST /api/company/gst` | – | `501 NOT_SAVED` (side engine) |
| `GET /api/company/features` | x-company | `[{ code, section, label, supported, enabled: boolean \| null, from }]` (7 rows) |
| `POST /api/company/features` | `{ features: Record<code, boolean> }` (≤ 50) | `{ engine: { sent, route?, stock_method?, status?, reason? }, notSaved: string[] }` |

On the hosted P&C (Q-21): `name` = the engine's book name (`nameFrom: 'engine book name'`), `mailingName` and `pan` = `null`, `missing` lists them with **F-shivaprasad-03**; our GSTIN from the engine's tax registration (`from.gstin`).

## 3. Masters

| Method · path | In | Answer |
| --- | --- | --- |
| `GET /api/states` | – | `[{ gst_code, display_name, iso_3166_2 }]` (36, reference) |
| `GET /api/groups` | – | `[{ group_code, display_name, parent_group_code, party_kind, tally_nature, core_head_name }]` (Tally's 28, reference) |
| `GET /api/ledgers` | x-company | `[{ code, name, group_code, group_name, income_kind?, source: 'ledger'\|'customer', debtor_account_id, account_type, credit_days }]`. Header **`x-not-served`** (URL-encoded text) when part of the list cannot be read, e.g. "Sundry Debtors: the customers (P&C, F-shivaprasad-04)" → show it above the list |
| `POST /api/ledgers` | `{ name ≤ 200, groupCode, …Tally fields }` | `{ name, stage: 'posted', engine: { sent, route, status, account_id, nature }, notSaved: string[] }`; `409 ALREADY_EXISTS`; Sundry Debtors → `501 NOT_SAVED` (side pnc) |
| `POST /api/customers` | `{ name? }` | `501 NOT_SAVED` (side pnc) |
| `GET /api/customers/requests` | – | `[]` |
| `GET /api/customers/:id/party-details?on=` | – | `{ source, route, party_id, buyer_name, buyer_mailing_name, buyer_address_lines, buyer_state_gst_code, buyer_country_code, buyer_pincode, buyer_gstin, buyer_pan, buyer_registration_type, place_of_supply_gst_code, missing }`; hosted P&C → `501 PNC_NO_ROUTE` |
| `GET /api/customers/:id/pending-bills` | x-company | `[{ bill_ref, date, due_date, amount, pending, side }]` |
| `GET /api/customers/:id/pending-orders` | – | `[]` (E19) |
| `GET /api/customers/:id/ledger` | x-company | `{ account, ledger: { opening, opening_side, lines[], closing, closing_side }, openItems[] }` |
| `GET /api/customers/:id/invoices` | x-company | `[{ id, number, date, total, taxable, credited, placeOfSupply, intraState, lines: [{ lineId, itemId, item, unit, qty, rate, taxable, taxCodeId, incomeKind }] }]` |
| `GET /api/items` | – | `[{ item_code, display_name, unit_code, hsn_sac, gst_rate, kind, tax_code }]` |
| `POST /api/items` | `{ name? }` | `501 NOT_SAVED` (side engine) |
| `GET /api/units` | – | `[{ unit_code, display_name, uqc }]` |
| `POST /api/units` | – | `501 NOT_SAVED` |
| `GET /api/tax-codes` | – | `[{ id, code, treatment, gst_rate, cgst, sgst, igst }]` |

## 4. Voucher types (Tally layer)

| Method · path | Answer |
| --- | --- |
| `GET /api/voucher-types` | `[{ document_type, name, active: true }]` (7) |
| `GET /api/voucher-types/:type` | `{ document_type, name, active }` (`:type` = `[a-z_]`, ≤ 40) |
| `POST /api/voucher-types/:type/activate` | `{ active: true, saved: false, note }` |
| `GET /api/voucher-types/:type/numbering` | `{ method: 'automatic', from }` |
| `POST /api/voucher-types/:type/numbering` | `501 NOT_SAVED` (F-aryan-01) |

## 5. F8 Sales

**Sales body** (`SalesBody`): `{ date: YYYY-MM-DD, debtorAccountId, salesLedgerCode?, narration?, creditDays?: 0..3650 | null, sourceKey?: uuid (the screen's own id for this voucher: send the same one on every Accept of the same voucher), items: [{ itemCode, qty > 0, rate ≥ 0, discount? }] (≤ 200), ledgers?: [{ ledgerId, amount > 0, taxCodeId?, sac? }] (≤ 200), details?: { provideGstDetails, dispatch, eway, consignee, orderNo, termsOfPayment, otherReferences, termsOfDelivery, deliveryNoteNos[] } }`. At least one item or ledger line.

| Method · path | In | Answer |
| --- | --- | --- |
| `GET /api/sales-vouchers?stage=` | stage ∈ posted, optional, submitted, cancelled, draft | `[{ id, ref, invoice_no, document_type, date, party, total, stage, revision_no }]` |
| `GET /api/sales-vouchers/next-number?date=` | – | `{ number, from, note }` |
| `GET /api/sales-vouchers/last-rate` | – | `{ rate: null, note }` |
| `POST /api/sales-vouchers/preview` | Sales body | `{ calc: { intraState, taxable, cgst, sgst, igst, total }, placeOfSupply, dueDate, lines: [{ side: 'Dr'\|'Cr', label, amount }], from, document }` (SW-F1: worked out before the engine sees it; to the reviewer) |
| `POST /api/sales-vouchers` (Accept) | Sales body | APPROVALS off: `{ id, stage: 'posted', number, document, entry: <the engine's entry>, goods: { status: 'moved'\|'not_moved'\|'failed', reason?, movements: [{ stock_movement_id, item_id, quantity, journal_entry_id }] } }`. On: `{ id, stage: 'submitted', number, document, entryPreview: <the engine's preview> }` |
| `POST /api/sales-vouchers/optional` | Sales body | `{ id, stage: 'optional', number: null, document }` |
| `GET /api/sales-vouchers/:id` | uuid | `{ id, stage, number, date, debtorAccountId, narration, creditDays, salesLedgerCode, items, ledgers, details, document }` |
| `PUT /api/sales-vouchers/:id` | Sales body + `accept?` | as Optional, or as Accept when `accept: true`; an approved invoice → `409 ISSUED_INVOICE_STAYS` |
| `POST /api/sales-vouchers/:id/approve` | (x-user am) | as Accept (posted) |
| `POST /api/sales-vouchers/:id/reject` | – | `501 NOT_SAVED` |
| `POST /api/sales-vouchers/:id/cancel` | `{ reason ≤ 500 }` | `{ id, stage: 'cancelled', number, document, reversal, goods }`; APPROVALS on → `501 NOT_SAVED` (S-04: no checker step yet) |

`goods.status`: `moved` (one movement per goods line, naming it), `not_moved` with the reason (service-only, from a delivery note, no stock method, perpetual waiting for the cost source), `failed` with the reason (the invoice is approved; Accept again retries the same movement, never a second one). Show `not_moved` / `failed` reasons under the voucher.

## 6. Other vouchers

| Method · path | In | Answer |
| --- | --- | --- |
| `GET /api/vouchers` | – | `[]` |
| `GET /api/vouchers/:id` | – | `404 NOT_FOUND` |
| `POST /api/vouchers` `type: 'delivery_note'` | `{ date, voucherNo (required), debtorAccountId, salesLedgerCode?, narration?, items: [{ itemCode, qty, rate? }], details? }` | `{ no, stage: 'recorded', movements[], note }`. The same note again → the same movements; the same number with other goods → `409 ENGINE_SOURCE_KEY_REUSED`. APPROVALS on → `501` |
| `POST /api/vouchers` `type: 'receipt' \| 'journal'` | `{ date, voucherNo?, narration?, idempotencyKey?: uuid (send one per voucher), lines: [{ side, ledgerCode? \| debtorAccountId?, amount, bills? }] (2..200), bankAllocations? }` | `{ no, stage: 'posted', entry, sent, notSaved }`. APPROVALS on → `501` |
| `POST /api/vouchers` other type | – | `501 NOT_SAVED` with the reason |
| `GET /api/note-reasons` | – | 7 GST reasons |
| `GET /api/notes/next-number?kind=&date=` | – | `{ number }` |
| `POST /api/credit-notes/preview`, `/api/debit-notes/preview` | Note body | `{ calc, lines, original: { no, date, total }, party, document }` |
| `POST /api/credit-notes`, `/api/debit-notes` | Note body | `{ id, stage: 'posted', number, document, entry, movements }` or `submitted` with `entryPreview` |

**Note body:** `{ date, invoiceId, narration?, sourceKey?, ledgerId?, withGst?, reasonCode?, reasonText? ≤ 500, buyerDebitNoteNo?, creditDays?, items?: [{ againstLineId, qty, rate }], amount?, goodsBack?, details? }`.
On Backend 1.1 a **credit note on any ledger but Sales Returns** → `501 NOT_SAVED` (side engine): the engine (f98e5ac) takes no ledger on a credit note line (EV-009 Discount Allowed: feedback for Aryan).

## 7. Reports

| Method · path | Answer |
| --- | --- |
| `GET /api/reports/day-book?from=&to=` | `{ entries: [{ id, date, voucherType, voucherNo, narration, particulars, debit, credit, cancelled, documentId, documentStatus, ours, lines: [{ account, side, amount }] }], nextCursor, from, missing: string[] }` |
| `GET /api/reports/trial-balance?asOf=` | `{ asOf, rows: [{ account_id, name, nature, debit, credit, parties? }], total_debit, total_credit, from, missing }` |
| `GET /api/reports/ledger-balances?asOf=&party=` | `{ [account id or name or party id]: { balance, from } }` |
| `GET /api/reports/profit-and-loss`, `chart-of-accounts`, `ledger-vouchers`, `stock-item-vouchers` | `501 NOT_SAVED` |
| `GET /api/engine/status`, `GET /api/setup-status` | the engine's reachability (external) or "not used" (own) |

`missing` on the hosted P&C: "Party names (P&C, F-shivaprasad-04): ids shown": the party column shows the party id; show the note.

## 8. Counts

64 method + path pairs: 63 in `routes.ts` (the 59 of 9-Dec: 51 written out + 4 note routes and 4 report placeholders from two loops; + 4 new: `/api/backend`, `/api/backend/switch`, `/api/backend/capabilities`, `/api/backend/health`) + `/api/health` in `app.ts` (counted by script: 58 `app.get/post/put(` lines, loops 2×2 and 4×1). Changed shapes since 9-Dec: `error.side`; `company.missing/nameFrom/from`; `companies[].backend/missing`; Accept/approve/cancel `goods`; day book / trial balance `missing`; `x-not-served` on ledgers; `mode` (was `{ approvals, backend: 'none: …' }`).
