# Backend 1.2: bounded-context map

> **11-Dec-2026, task #24:** the neutral Backend 1.2 core is built beside the restored code, in its own schemas and in
> `src/contexts/` (section 6). Sections 1–5 describe the restored Tally-shaped code, which keeps its crossings until a task
> retires it (nothing removed without Bijay's yes).

Restored from git `e296eb6` (`app/server`) on 11-Dec-2026. This page maps what exists today to the five contexts of the plan.
It changes no code: where today's code crosses a line, the line is listed as a **crossing** to fix in a later task.

## 1. The rule

- One context owns each table. Only the owner writes it. Another context reads it **through the owner's service**, not by SQL.
- Backend 1.2 never calls Backend 1.1 (Aryan's engine, Shivaprasad's P&C). It holds its own copy of the P&C shape (`pc` schema).
- Core follows accounting (Schedule III). The **Tally layer** (`tally` schema) keeps Tally-only settings, linked to core ids; it never keeps balances.

## 2. Contexts, tables, modules

Schemas: `pc` (P&C), `fin` (accounting and sales documents), `inv` (stock), `tally` (the Tally layer). Counts are read from the built database (section 5).

| Context | Owns (tables) | Module today | Writes it today |
| --- | --- | --- | --- |
| **Core Accounting** (chart, journal, periods, books) | `fin.ledger_account`, `fin.journal_entry`, `fin.journal_line`, `fin.fiscal_year`, `fin.book`, `fin.book_setting`, `fin.setting_definition`, `fin.branch`, `fin.document_sequence`, `fin.outbox`; reference `fin.gst_state_code` | `chart`, `journal`, `reports` (read only), part of `company` | `chart`, `journal`, `company`, `sales`, `vouchers` |
| **P&C** (parties, identifiers, addresses, contacts) | `pc.operated_party`, `pc.private_anchor`, `pc.party`, `pc.party_trade_name`, `pc.party_identifier`, `pc.business_location`, `pc.party_standing`, `pc.contact`, `pc.contact_party_association`, `pc.contact_point`, `pc.record_history`; reference `pc.legal_form`, `pc.identifier_scheme`, `pc.identifier_scheme_standing`, `pc.party_standing_type` | part of `parties`, part of `company` | `parties` (customer approval), `company` (the company we run) |
| **Sales** (customers, receivable accounts, sales documents) | `fin.customer_request`, `fin.customer_request_approval`, `fin.customer_request_history`, `fin.debtor_category`, `fin.debtor_account`, `fin.debtor_account_history`, `fin.debtor_tax_registration`, `fin.debtor_location`, `fin.debtor_credit_limit`, `fin.party_bank_account`, `fin.sales_invoice`, `fin.sales_invoice_line`, `fin.sales_invoice_history`, `fin.sales_invoice_line_detail` | `sales`, `sales.calc`, part of `parties`, part of `vouchers` | `sales`, `parties`, `vouchers` (credit / debit notes) |
| **Purchase** | none yet. Created when a purchase event needs it | none | – |
| **Inventory** (units, items, lots, returns) | `inv.stock_lot`, `inv.stock_return`; masters `tally.unit`, `tally.stock_item` (see crossing C-4) | `inventory` | `inventory`, `sales` (stock out) |
| **Tally layer** (not a context: Tally's shape over the core) | `tally.group` (Tally's 28 predefined groups, 0003), `tally.app_user`, `tally.ledger_profile`, `tally.voucher_type`, `tally.voucher_numbering_row`, `tally.voucher`, `tally.voucher_line`, `tally.bill_allocation`, `tally.bank_allocation`, `tally.document_reference`, `tally.document_detail`, `tally.gst_registration_detail`, `tally.bank_ledger_account`, `tally.customer_profile`, `tally.f11_screen` | `vouchers`, `company`, `chart` | same |
| **Out of bounds (Backend 1.1 link)** | `tally.engine_link` | `engine` (`adapter.ts`, `client.ts`, `entry.ts`), `test/fake_engine*.ts` | only when `ENGINE_URL` is set (empty in `backend_own/.env`) |
| Tooling | `public.schema_migration` | `inspect` (reads every table for the inspector screen) | – |

Where `fin.debtor_account` sits: it is the customer's receivable account (a sub-ledger under the control ledger). It is placed in **Sales** because Sales creates it (T12) and owns its life; Core reads it as the sub-ledger key on `fin.journal_line`. To agree with the reviewer (proposed, not decided).

## 3. Shared code (no tables)

`src/shared/` (`dates`, `errors`, `gstin`, `http`, `money`), `src/db/` (`pool`, `migrate`, `localdb`, `clean_demo`), `src/app.ts`, `src/main.ts`, `src/config.ts`, `src/modules/routes.ts` (all HTTP routes in one file).

## 4. Crossings found (today's code against the rule)

| # | Crossing | Where | Fix (later task, not Phase 0) |
| --- | --- | --- | --- |
| C-1 | Modules write other contexts' tables by SQL | `sales` and `vouchers` write `fin.journal_entry` / `journal_line`; `parties` and `company` write `pc.*` | One posting service in Core; one party service in P&C |
| C-2 | Modules read other contexts' tables by SQL | `vouchers` reads `pc.*` and `fin.debtor_*`; `reports` reads sales and Tally tables | Read services per owner |
| C-3 | Backend 1.1 client lives inside Backend 1.2 | `modules/engine/*`, `tally.engine_link`, routes `/api/engine/*`, `test/engine.e2e.test.ts`, `ENGINE_STANDIN` in `main.ts` | Off by default (`ENGINE_URL` empty). Remove in a task the lead approves (we do not delete files on our own) |
| C-4 | Units and stock items live in the Tally schema | 0005 moved `inv.unit`, `inv.item` to `tally.unit`, `tally.stock_item` | Decide with the reviewer: Inventory owns the item master, Tally keeps only its own settings |
| C-5 | One routes file for every context | `modules/routes.ts` | A routes file per context |

## 5. Counts (from the built database `tally_own`, 11-Dec-2026)

| Schema | Tables | Context(s) |
| --- | --- | --- |
| `fin` | 25 | Core Accounting 11 (incl. reference `gst_state_code`), Sales 14 |
| `pc` | 15 | P&C |
| `inv` | 2 | Inventory |
| `tally` | 18 | Tally layer 15, Inventory masters 2 (`unit`, `stock_item`), Backend 1.1 link 1 (`engine_link`) |
| **Total** | **60** | + `public.schema_migration` (tooling) |

Also: 745 columns, 126 foreign keys, 168 CHECK constraints, 9 triggers (schemas `pc`, `fin`, `inv`, `tally`). Read by SQL from `information_schema` / `pg_catalog`.

## 6. The neutral core (task #24, Event 001): contexts, schemas, who calls whom

| Context | Schema · tables | Code | Calls |
| --- | --- | --- | --- |
| Core Accounting (GL) | `core`: company, fiscal_period, account, party_ledger, journal_entry, journal_line | `src/contexts/core/` | nobody |
| P&C | `pc` (restored tables; + reference `fin.gst_state_code`) | `src/contexts/pnc/` | nobody |
| Receivables & Payables (003b) | `rp`: open_item, due_date_fact, settlement; view open_item_balance | `src/contexts/rp/` | Core (read) |
| GST compliance (004) | `gst`: registration, eway_bill, eway_bill_part_b | `src/contexts/gst/` | – |
| Inventory | `inv` (new): unit_of_measure, stock_item, location, stock_setting, number_series, goods_movement(_line), delivery_note(_line), shipment, shipment_document | `src/contexts/inventory/` | Core (perpetual cost posting, reversal) |
| Sales | `sales`: customer_agreement, posting_setup, number_series, sales_order(_line), invoice, invoice_line, document_party, document_terms | `src/contexts/sales/` | – (its use cases do) |
| Tally names (not a context) | `tally`: account_profile, party_ledger_profile | `src/contexts/tally/` | – |
| Use cases | no tables, no SQL | `src/contexts/app/usecases.ts` | all of the above, in one transaction |

- **Only Core writes journal lines.** Inventory and the use cases ask Core to post (`core.post`, `core.reverse`).
- **One owner per table**, checked by `test/v1/boundaries.test.ts` (a context's SQL names only its own schema).
- **Database foreign keys across contexts** exist for integrity only (same database): e.g. `rp.open_item → core.journal_line`, `sales.invoice_line → inv.delivery_note_line`. Code still reads other contexts through their services.
- **Company key** on every new table, composite foreign keys `(company_id, id)` (this answers candidate note 006 for the new tables).
- Crossings C-1, C-2, C-5 do not exist in `src/contexts/`. C-3 (engine link) and C-4 stay in the restored code.
