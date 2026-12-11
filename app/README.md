# app: the Tally maker

TallyPrime's screens, on Aryan's accounting engine and Shivaprasad's Parties & Contacts (P&C).

**Since 9-Dec-2026 our app keeps no data of its own.** There is no database and there are no migrations.
- Every screen reads from, or writes to, the engine or P&C, through a thin server in between.
- The thin server adds the engine's headers, turns Tally's fields into the engine's fields, and passes the call on.
- A screen whose data has no place in the engine or P&C yet is still shown, as Tally has it, with a **Not saved** note that gives the reason. Its Accept is refused with `NOT_SAVED`.
- The old app, with its own database (14 migrations, 73 routes), is kept in git branch `backup/own-backend-2026-12-09`.

## Run it

```bash
cd december_start/app
npm install
npm run dev        # server on :4100, screens on http://localhost:5180
```

- **Real engine:** put `ENGINE_URL=http://localhost:8000` (wherever Aryan's engine runs) in `app/.env`. The workspace is `sales-uat` by default (`ENGINE_WORKSPACE`).
- **Without it:** `start.cmd` sets `ENGINE_STANDIN=on`. That starts the engine's **test double** (`server/test/fake_engine.ts`), which is not the real engine.
- **Approvals:** `APPROVALS=on` turns on maker-checker. The maker's voucher waits as an engine draft, and the Accounts Manager approves it.

## Where each screen's data lives

| Screen | Reads | Writes |
|---|---|---|
| Company, F3 | P&C own companies (R2), engine books | none: no create route (E12) |
| F11 Features | engine stock setting; Maintain Accounts and Bill-wise always on (E4) | `PUT /accounting-inventory/settings/{book}` |
| Ledgers | engine accounts; customers from P&C (R3) | `POST /accounting-core/accounts` (name and nature only); customers: not saved (P1) |
| Items, units | engine items and tax codes | not saved (E16) |
| F8 Sales | items, tax codes, party (P&C R1, on the voucher date) | billing document: `POST …/documents` → `GET …/preview` → `POST …/approve`; Optional = draft; Alter = `PUT` draft only (E1); Cancel = `POST …/cancel` |
| Sales Order, Delivery Note | none | not saved (E19) |
| Day Book | engine entries, each read once (E10); names from P&C | none |
| Trial Balance | engine trial balance, plus customers under Trade Receivables (counterparty-totals, E11) | none |

## The code

- `server/src/routes.ts`: every route the screens call.
- `server/src/bridge/`: the mapping.
  - `context.ts`: the company and its book.
  - `masters.ts`: company, F11, ledgers, items, party details.
  - `sales.ts`: F8 Sales on billing documents.
  - `reports.ts`: Day Book, Trial Balance, balances.
- `server/src/engine/client.ts`: the engine's routes and shapes.
- `server/src/shared/reference.ts`: Tally's fixed lists, the GST state codes and the 28 ledger groups. This is reference data, not company data.

## Test it

```bash
npm test           # Event 001 through our server against the engine's test double; no database needed
```
