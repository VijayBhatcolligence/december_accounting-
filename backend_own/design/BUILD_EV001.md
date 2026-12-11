# BUILD_EV001 · Backend 1.2 for Event 001 (Core, R&P, Sales, Inventory, GST compliance)

Date: 11-Dec-2026 · Author: own (Agent 4) · Task #24 `[EV-001] Build step 4` · Plan: `team/events/AE-EV-001/plan.md` (approved 11-Dec).
Follows design notes 001 (Q-15 = C), 002 + 003b (bill in R&P, Q-16 / Q-22), 004 (tables by owner, Q-13), Q-06, Q-07 revised, Q-12, Q-27, Q-23, Q-25, Q-26.
The integration teammate builds the app's adapter on **§3 (the API)**. This file is the contract until `team/contracts/own_api.md` copies it.

## Inputs

| Date | Who | What | Effect here |
| --- | --- | --- | --- |
| 11-Dec-2026 | Bijay | Plan approved, build starts | This build |
| 11-Dec-2026 | Bijay | Q-12: neutral core API; Tally words in the app's adapter | Routes use accounting words (account, party, open item), never "ledger / New Ref / voucher" |
| 11-Dec-2026 | Bijay | Q-15 = C: control accounts + the party on each line | `core.journal_line.party_id`, `core.party_ledger` |
| 11-Dec-2026 | own (Q-22 delegated) | 003b: bills in a Receivables & Payables context | `rp.*` |
| 11-Dec-2026 | Bijay | Q-07 revised: credit days and limit in the Sales agreement | `sales.customer_agreement` |
| 11-Dec-2026 | Bijay | Q-06: periodic and perpetual per company, default the common one | `inv.stock_setting.stock_method`, default `periodic` |
| 11-Dec-2026 | Bijay | Q-27: drafts in Sales, never Core | `sales.invoice.status = 'draft'` writes no entry |
| 11-Dec-2026 | Bijay | Q-13 + note 004: dispatch / e-way by owner | `sales.document_party`, `sales.document_terms`, `inv.shipment*`, `gst.eway_bill*` |
| 11-Dec-2026 | Bijay | Q-23, Q-25, Q-26 | §5 security |

## 1. Shape

- **Existing code stays** (`fin`, `tally`, `pc`, old `inv`, routes `/api/...`, 67 tests). It is the old Tally-shaped API (crossings C-1…C-5). Nothing is dropped (no delete without Bijay's yes). The new neutral API is **`/v1/...`** on new schemas.
- **Contexts and their schemas.** Code in `src/contexts/<context>/`; a context's SQL touches only its own schema. A boundary test enforces it (§4, `boundaries.test.ts`).

| Context | Schema | Owns | Calls |
| --- | --- | --- | --- |
| Core Accounting (GL) | `core` | company, periods, accounts, party ledgers, journal entries and lines | nobody ("the books call no one") |
| P&C | `pc` (existing tables) | party, identifiers (GSTIN, PAN), locations | nobody |
| Receivables & Payables | `rp` | open items, due-date facts, settlements | reads Core lines through Core's service |
| GST compliance | `gst` | the company's GST registration, e-way bill and its Part B history | P&C (read) |
| Inventory | `inv` (new tables beside the old 2) | units, items, stock setting, goods movements, delivery notes, shipments | Core (post cost, perpetual only), P&C (read) |
| Sales | `sales` | customer agreement, posting setup, number series, sales orders, invoices, document party / terms | Core, R&P, Inventory, GST, P&C |
| Tally names | `tally` (2 new tables) | Tally's names over core ids (not a context; never balances) | – |

- **One transaction per use case.** The route opens `tx()`; Sales' use case calls the other services with the same client; everything commits together and the deferred checks run at COMMIT.
- **Company isolation.** Every new table has `company_id`; every link between new tables is a composite foreign key `(company_id, x_id)`, so a row cannot point into another company even inside one database. The request names its company with header `x-company-id` (uuid); the old "one database per company" (`x-company`) still works around it.
- **Money.** `numeric(18,2)` with a `currency_code char(3)` on entries, lines, open items, settlements, invoices. Quantities `numeric(18,3)`, unit costs `numeric(18,4)`. Until note 005 (foreign currency) a line's currency must equal the company's base currency (checked in the database).
- **Audit fields.** `created_at`, `created_by` on every row; `updated_at`, `updated_by` on rows that may change (drafts, settings, agreements). Posted rows are append-only by trigger.

## 2. Migrations (new files only; 0001–0013 untouched)

| File | Schema | Tables (new) | Database rules |
| --- | --- | --- | --- |
| `0014_core_gl.sql` | `core` | `company`, `fiscal_period`, `account`, `party_ledger`, `journal_entry`, `journal_line` (6) | Dr = Cr per entry at COMMIT (deferred), ≥ 2 lines; one side per line, > 0; party set ⇔ account is a party sub-ledger (both ways); party needs a party ledger (FK); posting date in an **open** period; line currency = entry currency = company base currency; manual entries may not touch control accounts (D-CD-09); entries and lines append-only (UPDATE / DELETE refused); a reversal reverses once and only an existing entry of the same company; idempotency key once per company |
| `0015_rp.sql` | `rp` | `open_item`, `due_date_fact`, `settlement` (3) | Open item = one Core line (amount, party, account, side copied and checked against the line); reference once per (company, party, account) for bills; due date only on bills; settlement: same company, party and account, opposite sides, amount > 0, Σ settled ≤ each item's amount (row lock); append-only (due date changes are new facts); **deferred tie-out**: every party line on a bill-wise party ledger has its open item at COMMIT |
| `0016_inventory.sql` | `inv` | `unit_of_measure`, `stock_item`, `location`, `stock_setting`, `number_series`, `goods_movement`, `goods_movement_line`, `shipment`, `shipment_document` (9) | `stock_method ∈ {periodic, perpetual}` (default periodic); perpetual needs both accounts; a movement keeps the method it was made under; perpetual issue / return carries its Core entry, nothing else does; a return names its issue, once; movements append-only |
| `0017_sales_terms_orders.sql` | `sales` | `customer_agreement`, `posting_setup`, `number_series`, `sales_order`, `sales_order_line` (5) | Credit days 0–3650, limit ≥ 0; order lines qty > 0, rate ≥ 0, amount = qty × rate; order lines append-only |
| `0018_inventory_delivery_note.sql` | `inv` | `delivery_note`, `delivery_note_line` (2) | Amount = qty × rate; a line may name the order line it delivers; append-only |
| `0019_sales_invoice.sql` | `sales` | `invoice`, `invoice_line`, `document_party`, `document_terms` (4) | Draft has no entry; posted ⇒ number + entry; cancelled ⇒ reversal entry; posted header frozen except the cancel; lines only on a draft; header totals = Σ lines at COMMIT; taxable = qty × rate; intra ⇒ no IGST, inter ⇒ no CGST / SGST; number once per company (≤ 16 characters, GST rule 46: to verify) |
| `0020_gst.sql` | `gst` | `registration`, `eway_bill`, `eway_bill_part_b` (3) | GSTIN format, state = GSTIN[0..1]; e-way number 12 digits, once per company; Part A fixed; Part B only on an active bill (history kept); a cancelled bill is never edited; mode and vehicle-type lists |
| `0021_tally_names.sql` | `tally` | `account_profile`, `party_ledger_profile` (2) | One Tally name per account and per (party, control account); one name space for both (Tally ledger names are unique) |

The order follows the links: Inventory masters → Sales orders → delivery notes (link order lines) → invoices (link delivery-note lines) → GST (links shipments).

Total new: **34 tables** (core 6, rp 3, inv 11, sales 9, gst 3, tally 2) + 1 view (`rp.open_item_balance`). Old tables untouched. Built database `tally_own` (11-Dec-2026): 94 tables, 1,146 columns, 211 foreign keys, 323 CHECKs, 41 triggers (schemas core, rp, gst, sales, inv, tally, pc, fin).

`src/db/migrate.ts`: `--reset` also drops the new schemas `core`, `rp`, `gst`, `sales`.

## 3. The neutral API (`/v1`, JSON, for the app's adapter)

Headers on every `/v1` call except company create / list: `x-company-id: <uuid>` (required), `x-user: <name>` (audit; self-declared until sign-in, S-03). Errors: `{ code, message, field? }`, status 4xx. Amounts are strings or numbers with 2 decimals; responses give strings for money (`"590000.00"`) so no float ever touches a figure.

### Core Accounting
| Method | Route | Body → answer |
| --- | --- | --- |
| POST | `/v1/core/companies` | `{name, baseCurrency:'INR', booksFrom, fiscalYearFrom, fiscalYearTo, address{lines[], locality, stateCode, postalCode}, gstin?, pan?}` → `{companyId, partyId}`. Creates the P&C party (the company we run), the company, its first open period |
| GET | `/v1/core/companies` · `/v1/core/companies/:id` | list · one |
| GET / POST | `/v1/core/periods` · `/v1/core/periods/:id/close` · `/reopen` | periods; posting into a closed one is refused `PERIOD_CLOSED` |
| POST | `/v1/core/accounts` | `{code, name, nature: asset|liability|equity|income|expense, subledger: none|party, controlKind?: receivable|payable|customer_advance|vendor_advance, allowManual?}` → account |
| GET | `/v1/core/accounts` | all accounts of the company |
| POST | `/v1/core/party-ledgers` | `{partyId, receivableAccountId?, payableAccountId?, billWise, currency?}` → party ledger |
| GET | `/v1/core/party-ledgers/:partyId` | one |
| POST | `/v1/core/entries` | manual journal `{postingDate, narration?, idempotencyKey, lines[{accountId, partyId?, debit, credit, note?}]}` → `{entryId, lines[]}` (control accounts refused) |
| GET | `/v1/core/entries/:id` · `/v1/core/entries?sourceDocId=` | entry with lines |
| POST | `/v1/core/entries/:id/reverse` | `{postingDate, reason}` → reversal entry |
| GET | `/v1/core/trial-balance?asOf=` | per account: debit, credit, balance; totals |
| GET | `/v1/core/party-balance?partyId=&accountId=` | the party's balance on a control account |

### P&C
| POST | `/v1/pc/parties` | `{kind: organization|person, legalName, gstin?, pan?, address{lines[], locality, stateCode, postalCode, country?}}` → `{partyId, locationId}` |
| GET | `/v1/pc/parties/:id` | party, identifiers, locations (state code given as GST code) |
| POST | `/v1/pc/parties/:id/locations` | add a ship-to address → `{locationId}` |

### Receivables & Payables
| GET | `/v1/rp/open-items?partyId=&accountId=&openOnly=` | `[{openItemId, reference, kind: bill|advance|unallocated, side: dr|cr, amount, settled, open, billDate, dueDate, creditDays, lineId}]` |
| POST | `/v1/rp/open-items/:id/due-date` | `{dueDate, reason}` → a new dated fact (no reversal; D-COI-02) |
| GET | `/v1/rp/settlements?openItemId=` | settlements of an item |

### GST compliance
| PUT | `/v1/gst/registration` | `{gstin, registrationType: regular|composition, effectiveFrom}` → state from the GSTIN |
| POST | `/v1/gst/eway-bills` | `{ewayBillNo, generatedAt, validUntil?, documentKind, documentId, docType, subType, fromGstin, toGstin, fromPlace, toPlace, fromPin, toPin, value, distanceKm?, shipmentId?, partB?{vehicleNo, mode, vehicleType, transportDocNo?, transportDocDate?}}` |
| POST | `/v1/gst/eway-bills/:id/part-b` · `/cancel` | Part B update (`{vehicleNo, mode, …, reason}`) · cancel (`{reason}`) |
| GET | `/v1/gst/eway-bills/:id` | bill + Part B history |

### Inventory
| POST | `/v1/inventory/units` · `/v1/inventory/items` | `{symbol, name, uqc?, decimals}` · `{name, unitId, hsnSac?, gstRate?, standardCost?}` |
| GET | `/v1/inventory/items` · `/v1/inventory/stock?itemId=` | items · on hand qty (and value, perpetual) |
| GET / PUT | `/v1/inventory/settings` | `{stockMethod: periodic|perpetual, costMethod: weighted_average|standard, inventoryAccountId?, cogsAccountId?}` (default periodic) |
| POST | `/v1/inventory/movements` | opening stock / receipt `{kind: opening|receipt, date, lines[{itemId, qty, unitCost?}]}` |
| POST | `/v1/inventory/delivery-notes` | `{date, partyId, dnNo?, lines[{itemId, qty, rate, salesAccountId?, orderLineId?}], shipment?{…}}` → goods out; perpetual → Core entry Dr COGS · Cr Inventory |
| GET | `/v1/inventory/delivery-notes/:id` | with each line's invoiced and pending qty |
| PUT | `/v1/inventory/number-series/delivery-note` | `{prefix, suffix?, nextNumber, width}` |
| GET | `/v1/inventory/shipments/:id` | shipment with its documents |
| POST | `/v1/inventory/shipments` | `{date, carrierPartyId?, carrierName?, transporterId?, lrNo?, lrDate?, mode?, vehicleNo?, vehicleType?, dispatchDocNo?, dispatchedThrough?, destination?, fromLocationId?, toLocationId?, documents[{kind, id}]}` |

### Sales
| PUT / GET | `/v1/sales/customer-agreements/:partyId` | `{creditDays, creditLimit?, currency?}` (Q-07 revised) |
| PUT | `/v1/sales/posting-setup` | `{cgstAccountId, sgstAccountId, igstAccountId}` (Sales' accounting layer; CLAUDE.md §3 box) |
| POST | `/v1/sales/number-series` | `{docKind: invoice|order, prefix, suffix?, nextNumber, width}` (SI/26-27/0420 = prefix `SI/26-27/`, next 420, width 4) |
| POST | `/v1/sales/orders` · GET `/v1/sales/orders/:id` | `{orderDate, partyId, orderNo?, lines[{itemId, qty, rate, salesAccountId?}]}` · with each line's invoiced and pending qty |
| POST | `/v1/sales/invoices/preview` | same body as below → the proposed entry, tax, due date, warnings; saves nothing (the "filled from an event" path) |
| POST | `/v1/sales/invoices` | `{invoiceDate, partyId, invoiceNo?, post: true|false, shipTo?{partyId, locationId}, placeOfSupply?, creditDays?, narration?, terms?{orderRefs, paymentTerms, otherRefs, deliveryTerms, buyersDebitNoteNo?}, lines[{itemId, qty, rate, salesAccountId, gstRate?, orderLineId?, deliveryNoteLineId?}]}` → invoice with `entryId`, `openItemId`, `dueDate`, `warnings` (`post:false` = draft, Q-27) |
| PUT | `/v1/sales/invoices/:id` | replace a **draft** (refused once posted) |
| POST | `/v1/sales/invoices/:id/post` · `/cancel` · `/discard` | post a draft · cancel a posted invoice (`{date, reason}`: Core reversal + R&P settles the bill + goods back) · discard a draft |
| GET | `/v1/sales/invoices/:id` · `/v1/sales/invoices?status=` | one · list |

### Tally names (Tally layer; the adapter's dictionary, no balances)
| PUT | `/v1/tally/account-names/:accountId` | `{name, group}` |
| PUT | `/v1/tally/party-ledger-names` | `{partyId, accountId, name, group}` |
| GET | `/v1/tally/names` | both lists |

### What each use case writes (one transaction)

| Use case | Sales | Core | R&P | Inventory |
| --- | --- | --- | --- | --- |
| Invoice, no order / DN, periodic | invoice + lines + document party / terms | 1 entry, 4 lines | 1 open item (bill) + 1 due-date fact | 1 goods movement (qty only) |
| same, perpetual | same | + 1 entry Dr COGS · Cr Inventory (source = the movement) | same | movement with its entry |
| Invoice against an order (001b) | lines carry `order_line_id`; pending = ordered − invoiced | as above | as above | as above |
| Invoice from a DN (001c) | lines carry `delivery_note_line_id` | 4 lines only | as above | **no** movement (the DN moved the goods; perpetual cost was posted by the DN) |
| Delivery note | – | perpetual only: Dr COGS · Cr Inventory | – | DN + movement |
| Cancel invoice | status cancelled, `reversal_entry_id` | reversal entry | open item for the reversal's party line + settlement against the bill (bill → nil) | return movement (+ cost reversal, perpetual) |

## 4. Tests (`npm test`; new files in `test/v1/`): 41 new, 108 in all, passing 11-Dec-2026

| File | Proves |
| --- | --- |
| `test/v1/core.e2e.test.ts` (11) | Dr ≠ Cr refused at COMMIT; one-sided / negative line refused; party on a non-party account refused and missing party on a control account refused; posting in a closed period refused; manual entry on a control account refused; UPDATE / DELETE of a posted line refused; reversal once; idempotency key replays the same entry; company A cannot post to company B's account (composite FK); currency other than base refused; R&P tie-out (party line without open item refused); settlement sides and EXCEEDS_OPEN |
| `test/v1/event001.e2e.test.ts` (16) | **Scenario 1 (periodic):** Ganesh, 100 × 5,000, CGST / SGST 9 %: entry 5,90,000 = 5,90,000 in 4 lines; bill SI/26-27/0420 open 5,90,000, due date + 30 days (2-Dec-2026 → 1-Jan-2027); goods −100 qty, no cost entry; trial balance 5,90,000 = 5,90,000. Preview = the same figures, nothing saved. Draft writes no entry; posting the draft does. Due-date change is a new fact, entry untouched. Cancel: reversal, bill nil, stock back |
| | **Scenario 2 (perpetual):** opening 100 @ 3,000 (illustrative, labelled), same invoice → + Dr COGS 3,00,000 · Cr Inventory 3,00,000 on the movement; no cost known → refused `COST_UNKNOWN` |
| | **001b:** order 100; invoice 60 → order pending 40; invoice 50 more → refused `ORDER_QTY_EXCEEDED` (Tally behaviour **to verify**) |
| | **001c:** DN 10 (goods out on the DN); invoice of 10 from the DN: entry 4 lines on 10 × 5,000 (59,000), no second goods movement; DN pending 0 |
| | Dispatch / e-way: shipment for the invoice; e-way bill with Part A; Part B update kept as history; cancelled bill refuses Part B; number once per company. Credit limit exceeded → warning (Tally behaviour V-29 **to verify**) |
| `test/v1/security.test.ts` (6) | inspector off without DEMO; on with DEMO only from localhost; masked PAN / bank account; not allow-listed table refused; body above the limit refused (413); over-long text refused (400) |
| `test/v1/boundaries.test.ts` (8) | Each `src/contexts/<x>/` file writes SQL only on its own schema (static scan) |

## 5. Security (in `backend_own`)

| Item | Done how |
| --- | --- |
| Q-23 / S-02 bind | `HOST` setting, default `127.0.0.1` (`main.ts`); `0.0.0.0` only when set on purpose |
| SW-F2 port | default **4200** (`PORT`), off the app's 4100 |
| Q-26 / S-08 inspector | Route registered only when `DEMO=on` (default off); answers only loopback callers; allow-listed tables (users table removed); PAN, bank account numbers masked |
| Q-25 / S-11 limits | Fastify `bodyLimit` 256 KiB; `/v1` bodies validated by zod with max lengths (text 200, narration 500, lines ≤ 200, ids uuid) |

## 6. Not in this build (and why)

- Shapes 2 and 3 (Q-18 open); IRN (Q-17 later); export details (note 004 "next"); purchase; receipts. Round-off.
- Opening stock posts no journal (an opening balance entry is a setup task, not Event 001).
- Perpetual unit cost: weighted average of movements so far (or item standard cost if the company chose `standard`). **Cost source to settle with V-24.**
- Over-billing an order, credit-limit behaviour: Tally behaviour unverified (V-29); built as a refusal / a warning, to adjust after the check.
- The old `/api` code keeps its crossings C-1…C-5 until a task retires it (Bijay's yes needed to remove anything).

## 7. Every value the backend fills in, answered twice (CLAUDE.md §2)

| Value | Business answer (CA) | Engineer answer |
| --- | --- | --- |
| Customer's account | Ganesh is a sub-ledger of Trade receivables; the control equals the sum of its customers | `core.party_ledger.receivable_account_id`; the line carries `party_id` (Q-15); trigger `journal_line_fits` |
| Place of supply | The invoice decides; by default the ship-to state, else the buyer's address state | `prepareInvoice`: `placeOfSupply ?? shipTo.loc.stateCode ?? party.locations[0].stateCode` (D-PC-13) |
| CGST + SGST or IGST | Place of supply 29 = our registration's state 29 → local sale, 9 % + 9 % | `gst.registrationOn(date).stateCode`; `computeLines`: half the item rate each, per line, rounded to the paisa |
| Rate and HSN | From the item (18 %, 8481) unless the line says otherwise | `inv.stock_item.gst_rate`, `hsn_sac`; line `gstRate` overrides |
| Tax ledgers | Output CGST / SGST / IGST set once by Sales' accounting setup | `sales.posting_setup` (CLAUDE.md §3 box: the role app's accounting layer) |
| Invoice number | Next in the series SI/26-27/, starting 420, width 4 | `sales.number_series`, row-locked `UPDATE … RETURNING` at posting (a draft has none) |
| Due date | Invoice date + the credit days in Ganesh's sales agreement (30) | `sales.customer_agreement.credit_days` → `rp.due_date_fact` (dated; a change is a new fact) |
| Bill | The invoice opens bill SI/26-27/0420 for 5,90,000 under Ganesh | `rp.open_item` on the party line (kind `bill`), tie-out trigger at COMMIT |
| Cost (perpetual only) | The goods' cost moves from stock to cost of goods sold when they leave | `inv.issue`: weighted average of stock at cost (or standard cost) → Core entry Dr COGS · Cr Inventory; **cost source to verify (V-24)** |
