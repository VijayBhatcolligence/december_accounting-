# app: the Tally maker

A Tally-like accounting app on the shared Aikyat core. **The server does all the processing**: tax, the entry, every check. The screens only show and send. The design is in [../ARCHITECTURE.md](../ARCHITECTURE.md).

**Status 01-Dec-2026:** the whole S1 path works end to end, through the screens and in the tests. Company → GST → ledgers → customer (maker submits, checker approves) → unit and item → sales voucher (F8) → approval → Day Book and Trial Balance. The balances equal the CA's answer key for specimen A1.

## Run it (Windows, first time)

```bash
cd december_start/app
npm install
npm run db:local init        # a PostgreSQL cluster for this app: %LOCALAPPDATA%\aikyat-tally, port 55441
npm run db:migrate           # the core schema rev 19 + our additions + reference data
npm run dev                  # server on :4100 and screens on http://localhost:5180
```

After a restart of the PC: `npm run db:local start`, then `npm run dev`. To start the books again: `npm run db:reset`.
Using Docker or Supabase instead: copy `.env.example` to `.env`, set `DATABASE_URL`, and skip `db:local`.

## Test it

```bash
npm test                     # needs TEST_DATABASE_URL (default: tally_maker_test on the local cluster; it is dropped and rebuilt)
```

The tests:
- the invoice arithmetic and the journal rules on their own;
- **S1 through the API**: the whole setup chain, then A1, checking the balances against the CA's answer key;
- maker ≠ checker, the same invoice number refused twice, and the journal refusing an edit.

## The demo (S1)

1. **C** Create → Company (ABC Industries Pvt Ltd, state 29, PAN AAACA1234A) → GST details (29AAACA1234A1Z5).
2. Create → Ledger: Sales – Domestic Goods (Sales Accounts, GST applicable); Output CGST and Output SGST (Duties & Taxes, Central / State Tax); XYZ Traders (Sundry Debtors, GSTIN 29ABCFX1234K1Z2, 30 days).
3. Create → Unit NOS → Stock Item "Brass ball valve 1" (industrial)" (HSN 8481, 18%).
4. Switch to **Accounts Manager** → **A** Approvals → approve XYZ Traders.
5. Switch to **Accounts Executive** → **F8** → invoice TI/26-27/0101, 2-Nov-2026, 100 × ₹1,000. The entry appears as you type (worked out by the server). Then **Ctrl+A**.
6. Accounts Manager → Approvals → approve → **D** Day Book, **T** Trial Balance.
7. For the Tally check: `GET http://localhost:4100/api/reports/ledger-balances` → save it as `05_verification/runs/ours_tb.json` → `python tools/compare.py …`.

## How the code is laid out

```
server/src/
  main.ts, app.ts          start the server; the error shape { code, message, field }
  config.ts                settings from the environment only (DATABASE_URL, PORT, WORKSPACE)
  db/migrations/           0001 core schema rev 19 (untouched copy of 04_engine/schema/out.sql)
                           0002 the Tally maker's additions, each naming its gap (06_gaps/)
                           0003 reference data: GST states, Schedule III heads, Tally's 28 groups
  db/                      pool + tx (one transaction per command), migrate, localdb
  modules/                 one folder per module; a module calls another only through its exported functions
    company/   KERNEL      company, GST registration (branch), books, years, users        SET-01…04
    chart/     KERNEL      Tally groups ↔ Schedule III heads, ledgers                      SET-05…07
    journal/   KERNEL      postEntry(): the ONLY door to the books                          all events
    parties/               customers: request (maker) → approval (checker) → account        SET-08
    inventory/             units and stock items                                            SET-09
    sales/                 sales voucher: preview, submit, approve → journal                AE-EV-001
    reports/               Day Book, Trial Balance, ledger balances, setup status           readers
    routes.ts              the API, thin: parse input, call the module in one transaction
server/test/               unit tests + the S1 end-to-end test against PostgreSQL
web/src/                   React screens: App (Gateway, keys), screens/*, api.ts (every call goes to the server)
```

## API (all JSON; `x-user: ae | am` says who is acting)

| Area | Calls |
| --- | --- |
| Company | `GET/POST /api/company` · `POST /api/company/gst` |
| Chart | `GET /api/groups` · `GET/POST /api/ledgers` |
| Customers | `POST /api/customers` · `GET /api/customers/requests?stage=` · `POST /api/customers/requests/:id/approve` · `/reject` |
| Inventory | `GET/POST /api/units` · `GET/POST /api/items` |
| Sales | `POST /api/sales-vouchers/preview` · `POST /api/sales-vouchers` · `GET /api/sales-vouchers?stage=` · `GET /api/sales-vouchers/:id` · `POST …/:id/approve` · `…/:id/reject` |
| Reports | `GET /api/reports/day-book?from&to` · `/trial-balance` · `/ledger-balances` · `GET /api/setup-status` · `GET /api/health` |

## Next

- **S2 credit note (E2), S3 debit note (E4)**: same tables (`document_type`, `against_sales_invoice_id`), new screens.
- **M1 payment, receipt, contra, journal**: the journal already accepts these voucher types (GAP-002).
- Deploy: server on Render, database on Supabase. Set `DATABASE_URL`; the server migrates when it starts.
