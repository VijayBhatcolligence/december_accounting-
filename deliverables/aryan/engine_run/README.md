# Our Tally app on Aryan's engine: mapping, run and gaps

08-Dec-2026 · Bijay (Tally maker app) · **our working file, not sent**

Engine: `foundry-erp/aikyat-business-engine-poc`, branch `aryan/accounting-core-hardening` @ `f32988c`. It carries the
accounting core (`/accounting-core`, 21 routes) and the P&C read routes (`/parties-and-contacts`, 3 routes).

> **Run status, honestly:** our app is wired to the engine, and Aryan's 5 test steps pass **against a test double of the
> engine** (built from its OpenAPI, its recorded answers and its rule v2). It has **not yet run against the real engine**:
> the repo is private and GitHub is not linked to this workspace. Next: start the real engine on the PC and run the same
> steps (section 7).

---

## 1. What changed in our app

| Part | What it does |
|---|---|
| `server/src/modules/engine/client.ts` | The HTTP client: every engine and P&C route we use, with `x-workspace-id`; a 503 is sent once more, as Aryan asks |
| `server/src/modules/engine/adapter.ts` | The thin adapter: our words → engine and P&C ids; our v0.1 form → the engine's v0.2 body; send, read back, reverse; the reports |
| `server/src/modules/routes.ts` | `/api/engine/...` routes; a posted sales invoice is sent after our own commit; Cancel → engine reversal |
| `web/src/screens/SalesVoucher.tsx` | After Accept, the engine's own answer shows under the voucher (status, code, entry id, differences from the rule) |
| `web/src/screens/EngineScreen.tsx` | Display More Reports → *Day Book and Trial Balance (engine)*: read from the engine itself |
| `server/test/engine.e2e.test.ts` + `fake_engine.ts` | Aryan's 5 steps, plus 4 cases that show gaps; 9/9 pass on the double; all 64 tests pass |

**Switch:** the server reads `ENGINE_URL` (empty = as before). With it set, both books run side by side: our database
still posts (so nothing is lost while the engine cannot hold everything), and the engine gets every posted sales
invoice. **No new tables**; the engine's answers are kept in memory only, as Aryan asked.

**How our ids are found (no hand linking needed):**

| Our thing | Found as | Route |
|---|---|---|
| Our company | P&C own company with the same GSTIN (then same name) | `GET /parties-and-contacts/own-companies` |
| Its book | The engine book whose `own_party_id` is that party | `GET /accounting-core/books` |
| A customer | A customer of our company with the same GSTIN (then same name) | `GET /parties-and-contacts/parties?relationship=customer&with_party_id=…&search=…` |
| A ledger | The engine account with the same name | `GET /accounting-core/books/{id}/accounts` |
| Any of them | A manual link (`tally.engine_link`) wins over the search | our table, already there |

---

## 2. What the other maker app did (Ayush, Odoo, 7-Dec)

| | Ayush (Odoo) | Us (Tally) |
|---|---|---|
| Backend of its own | **None**: the browser calls the engine directly | **Our server as a thin adapter** (the screens unchanged) |
| Engine client | Regenerated from the OpenAPI, typed | Hand-written for the 20 routes we use (17 engine, 3 P&C), typed |
| Books and chart | Read at start; Odoo names mapped to engine accounts | Read on each send; Tally ledger names = engine names |
| Parties | P&C read at start and cached; Customer field searches P&C by name or GSTIN as you type | Our customer matched to P&C by GSTIN, then name, on each send |
| Party create | No P&C route: stays in the app, marked "Made in this app" | No P&C route: stays in our database; the send says `PC_CUSTOMER_NOT_FOUND` |
| Company create | Opens a book + fiscal year in the engine | **Not yet** (to do: section 6) |
| Post | On Approve, common form v0.2; refusals shown in Odoo's words; engine down → waits, "Send again" | On Accept, v0.2 after our own post; refusals shown with the engine's code; "send again" route |
| Repeated number | Catches up: tries the next number, up to 20 | Our app never repeats a number (Tally numbering) |
| Credit note | Built (`credit note approved`) | Not yet (Event 003 is in our app; not sent) |
| Reports | Trial balance from the engine | Day Book, Trial Balance, customer ledger and open bills from the engine |
| His asks | Entries between dates (now there); FY start month on `POST /books`; P&C create; accounts for advance and payment | Section 5 |

**What we take from him:** P&C search as you type for the Party field (instead of matching after save), "Send again"
on the voucher, and opening a book on Company Creation.

---

## 3. Screen by screen: where each screen's data goes now

| Screen | Goes to | Route | Status |
|---|---|---|---|
| S1 Company Creation | P&C: name, address, state, PAN, GSTIN · Engine: the book (currency, FY) | `own-companies` (read) · `POST /books`, `POST /books/{id}/fiscal-years` | P&C: **read only**, the company must already be there · Engine: route exists, **not wired yet** |
| S1b Change Company (F3) | Engine: the books we may open | `GET /books` | Works (read) |
| S2 Features (F11) | Engine book settings | none | **Gap E-G8**: the book has currency and FY start only |
| S3 GST Registration | P&C: GSTIN, state, status · registration type | `own-companies` | GSTIN read works · registration type: **gap P-G3** · alter: **gap P-G2** |
| S4/S5 Ledgers (Sales, Output CGST/SGST) | Engine accounts | `GET /books/{id}/accounts` · `POST /accounts` | Found by name: works · create: route exists, **not wired** · attributes (GST, HSN, type of duty), group: **gaps E-G6, E-G7** |
| S6 Customer ledger (Ganesh) | P&C: the party · Engine: **no account per customer**, Trade Receivables + party id | `parties` (read) | Read works · create: **gap P-G1** · opening balance: **gap E-G3** |
| S7/S8 Unit, Stock Item | Inventory (Aryan: J-010) | none | **Gap E-G5**: stays in our database |
| S9 Voucher Type numbering | Engine number series (Aryan: J-010) | none | **Gap E-G4**: the engine only refuses a repeated number |
| S10 Sales voucher: Party list | P&C customers of our company | `parties?relationship=customer` | Works (not yet used as the screen's list) |
| S10 Sales voucher: Accept | Engine entry | `POST /rules/invoice_approved/lines` (check) · `POST /entries` | **Works (201)**, lines equal the rule's |
| S10 Current balance | Engine | `trial-balance?as_of` (ledger) · `party-ledger` (party) | Route works · screen not switched yet |
| S10 Alter a posted voucher | Engine: reverse + post again | `/entries/{id}/reverse` + `POST /entries` | **Gap E-G12**: refused `source_key_reused` |
| S10 Cancel (X) | Engine reversal | `POST /entries/{id}/reverse` | **Works (201)** |
| S10 Optional voucher, Sales Order, Delivery Note | Sales engine (none) | none | **Gap E-G11**: no posting, stays in our database |
| S11 Day Book | Engine | `GET /books/{id}/entries?from&to` | **Works** (engine screen) |
| S11 Trial Balance | Engine | `GET /books/{id}/trial-balance?as_of` | **Works** (engine screen) |
| Ledger of a customer, bill-wise | Engine | `party-ledger`, `open-items` | **Works** |

### Our earlier asks (E1–E10) against the real routes

| # | We asked | Real route | Status |
|---|---|---|---|
| E1 | Create a book with its settings | `POST /books` + `/fiscal-years` | Book and FY yes; F11 settings and FY start month no |
| E2 | Create an account with attributes | `POST /accounts` | Name, nature, control only |
| E3 | Post an entry | `POST /entries` | ✅ |
| E4 | Entry by source_key | `GET /entries?source_key` | ✅ |
| E5 | Balance on a date | `trial-balance?as_of`, `party-ledger` | ✅ (two routes) |
| E6 | Entries between dates | `GET /books/{id}/entries` | ✅ |
| E7 | Trial balance | `GET /books/{id}/trial-balance` | ✅ |
| E8 | List accounts | `GET /books/{id}/accounts` | ✅ (per workspace, not per book) |
| E9 | List books | `GET /books` | ✅ |
| E10 | Number series | none | J-010 |

---

## 4. The run: Aryan's 5 steps from our app (on the test double)

| # | What we did | Answer | Expected? |
|---|---|---|---|
| 0 | Status: our company → P&C by GSTIN 29AAECU0000U1Z1 → book "UAT Valves books"; rule `invoice_approved` v2, 14 facts | found | yes |
| 1 | Build the entry for SI/26-27/0420 from our Sales voucher (v0.2: header + 4 lines, `counterparty_id` Ganesh `dcd8f864-…`, `counterparty_gstin`, bill due 1-Jan-27) | built | yes |
| 2 | Preview with `POST /rules/invoice_approved/lines` (line 2 = the ledger picked on the screen) | 200, 0 warnings, **0 differences** from our lines | yes |
| 3 | On Accept: `POST /entries` (made_by `accounts.executive`, approved_by the Accounts Manager) | **201**: Dr Trade Receivables 5,90,000 · Cr Sales – Domestic 5,00,000 · Cr Output CGST 45,000 · Cr Output SGST 45,000 | yes |
| 4 | Read back: entry by our record id; Ganesh's ledger; open bills; trial balance; day book | found · closing 5,90,000 Dr · SI/26-27/0420 open, due 1-Jan-27 · 5,90,000 = 5,90,000 · 1 entry | yes |
| 5a | Send the same voucher again | **200**, the same entry id | yes |
| 5b | The same invoice number on a new record | **422 `repeated_invoice_no`** | yes |
| + | Cancel (X) in our app | engine **201** reversal; trial balance back to 0 | yes |
| + | A voucher dated 20-Nov-2026 | ours posts; engine **422 `period_closed`** | gap E-G2 |
| + | Alter a posted voucher (qty 10 → 12) | ours reverses and reposts; engine **422 `source_key_reused`** | gap E-G12 |
| + | A customer P&C does not have (Shree Traders) | not sent: `PC_CUSTOMER_NOT_FOUND` | gap P-G1 |

---

## 5. Gap list (in the form we proposed to Aryan)

### For Aryan (engine)

| # | App · screen · field | Event / case | Why it matters | Where we think it belongs | Example |
|---|---|---|---|---|---|
| E-G1 | Tally · Sales · (no field) | every invoice | Tally has no approval step; the engine needs two different people. We send `approved_by: tally_maker.auto` | Engine: say if an app-level "auto" approver is acceptable for apps without approval | `"approved_by": "tally_maker.auto"` |
| E-G2 | Tally · Sales · Date | invoice dated in a closed month | Tally takes any date in the books; the sample book has Apr–Nov closed, so our books and the engine's differ | Engine: test data open from 1-Apr-26, or tell apps to date tests in December | `entry_date 2026-11-20 → period_closed` |
| E-G3 | Tally · Ledger · Opening Balance | opening balances (ledgers and customers) | Tally takes them on the ledger screen; no route or rule for them | Engine: an opening event or `source: migration` with a rule | `Ganesh opening 1,00,000 Dr on 1-Apr-26` |
| E-G4 | Tally · Voucher Type · numbering | every invoice number | Tally gives the next number before saving; the engine only refuses a repeated one | Engine (J-010): issue and hold the series per GSTIN and year | `next: SI/26-27/0421` |
| E-G5 | Tally · Unit, Stock Item · all | items on the invoice | No home; sent only in `app_extras.sales.items` | Engine (J-010) / inventory engine | `{item: Hydraulic Valve, hsn: 8481, unit: NOS}` |
| E-G6 | Tally · Ledger · GST applicability, HSN, type of supply, type of duty, tax type | ledger create | An account has name, nature and control only | Engine (account attributes) or Taxation | `Output CGST: tax GST, head CGST` |
| E-G7 | Tally · Ledger · Under (group) | every ledger | 28 Tally groups; the engine has nature only, so TB and P&L cannot be grouped as Tally shows | Engine: account heads/groups | `Sales – Domestic under Sales Accounts` |
| E-G8 | Tally · F11 Features · 7 switches; Company · FY start | company create | `POST /books` takes name and currency; FY start month is not settable (Ayush asked too) | Engine: book settings | `fiscal_year_start_month: 4` |
| E-G9 | Tally · Change Company | two companies | The chart belongs to the workspace, not the book: two books share one chart | Engine: confirm intended | – |
| E-G10 | Tally · Sales · two income ledgers | Event 002 (goods + service) | Rule v2 needs `income_parts` with each part's tax | **Ours** (adapter): to build | `income_parts: [{kind: goods, …}, {kind: service, …}]` |
| E-G11 | Tally · Sales Order, Delivery Note, Optional, Quotation | order to invoice | No posting; no home (sales engine) | Sales engine (later) | `Sales Order 1: 100 NOS, 40 pending` |
| E-G12 | Tally · Sales · Alter | a posted invoice changed | Our app keeps the record id on an alteration (Tally keeps the voucher); the engine refuses the same key with new values, and the first entry stays | Engine: say the way: reverse + a new key (e.g. `<id>:rev1`), or allow a key to post again after its reversal | `source_key_reused` |
| E-G13 | Tally · any voucher · Cost Centre | cost centres | `tags` refused today | Engine | `tags: ["Branch-BLR"]` |
| E-G14 | Tally · Journal to a party | write-off, adjustment | A manual journal cannot touch Trade Receivables | Engine: a rule per action | `manual_journal_not_allowed` |
| E-G15 | Tally · Receipt, Credit Note, Debit Note | Events 002/003 and later | Credit note exists (Ayush posts it); receipts and settlements come in "round 3" | Engine | – |
| E-G16 | Tally · Sales · made_by | every entry | Free text today; a P&C person id needs `/people` | Engine + P&C | `x-performer-contact-id` |

### For Shivaprasad (P&C) · **on hold, as agreed**

| # | Screen · field | Why | Example |
|---|---|---|---|
| P-G1 | Company Creation, Customer ledger · all party fields | No create route (C4): a new company or customer cannot reach P&C | Shree Traders → `PC_CUSTOMER_NOT_FOUND` |
| P-G2 | GST Registration Alteration · registration type | No dated change route (C6) | Regular → Composition from 1-Jan-27 |
| P-G3 | GST Registration, Party Details · registration type | `PartyIdentifierOut` has `standing_code` (active), no registration type field | `registration_type: regular` |
| P-G4 | Company, Customer · address, PIN | `AddressOut` exists; the sample parties' street and PIN to be filled (his offer) | `560058` |
| P-G5 | made_by | `/people` not in the engine yet (C5) | – |

---

## 6. Still to do in our app

1. Company Creation → `POST /books` + `/fiscal-years` (when P&C has the company; otherwise say so).
2. Ledger Creation → `POST /accounts` for a new ledger the engine does not have.
3. Party field on the Sales voucher → P&C search as you type (Ayush's way), instead of matching after save.
4. Current balance on the Sales voucher → the engine (`trial-balance` / `party-ledger`).
5. `income_parts` for invoices with more than one income ledger (E-G10).
6. A "Send again" button on a voucher the engine refused or could not reach.

## 7. Run it on the PC against the real engine

1. Start Aryan's engine (his steps of 7-Dec): clone, `git checkout aryan/accounting-core-hardening`, Python 3.13 venv,
   `pip install -r requirements-dev.txt`, `docker compose up -d --wait postgres`, `alembic upgrade head`,
   `uvicorn backend.entrypoints.api.main:app --reload`. Check http://localhost:8000/docs.
2. In `december_start/app/.env` add `ENGINE_URL=http://localhost:8000` (and `ENGINE_WORKSPACE=sales-uat`), restart our server.
3. In our app: Company UAT Valves with GSTIN 29AAECU0000U1Z1; Ganesh with GSTIN 29AAECG0000G1Z8; ledgers *Sales – Domestic*,
   *Output CGST*, *Output SGST*; the invoice **dated in December**.
4. Display More Reports → *Day Book and Trial Balance (engine)* shows what the engine holds.
5. Fill section 4 again with the real answers, then send Aryan the table he asked for.
