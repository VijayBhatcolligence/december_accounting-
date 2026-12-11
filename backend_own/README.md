# backend_own: Backend 1.2 (our own backend)

Our own modular backend for the Tally-shaped maker. It runs alone on database `tally_own`; it never calls Backend 1.1
(Aryan's engine, Shivaprasad's P&C). The app picks a backend with `BACKEND = external | own` (task 0.5, integration).

- **Source:** restored on 11-Dec-2026 from git `e296eb6`, folder `app/server`, with `git show` only (54 files).
- **Schema:** core rev 19 (`0001`) + the Tally layer and its gaps (`0002`–`0013`) + the **neutral Backend 1.2 core for Event 001** (`0014`–`0021`: Core GL, R&P, Inventory, Sales, GST compliance, Tally names; task #24). An applied migration is never edited; a change is a new file.
- **Two APIs:** the old Tally-shaped `/api/...` (restored, crossings C-1…C-5) and the **neutral `/v1/...`** (Q-12), documented in [design/BUILD_EV001.md](design/BUILD_EV001.md) §3. The app's adapter (integration, S7) uses `/v1`.
- **Contexts:** see [ARCHITECTURE.md](ARCHITECTURE.md) (Core Accounting, P&C, Sales, Purchase, Inventory, the Tally layer).
- **Change log:** [TRACKER.md](TRACKER.md) (date, what, why, event).

## Status (11-Dec-2026, after task #24)

- `tally_own` built from 21 migrations: **94 tables** (fin 25, pc 15, tally 20, inv 13, sales 9, core 6, rp 3, gst 3), 1,146 columns, 211 foreign keys, 323 checks, 41 triggers, 1 view.
- `npm test`: **108 / 108 passed** in 11 files (77 s), on `tally_own_test`: 67 restored + 41 new (`test/v1/`). `npm run typecheck`: no errors.
- `test/engine.e2e.test.ts` runs against the test double `test/fake_engine.ts`, not Aryan's engine.
- Packages (npm install, 11-Dec): fastify 5.12.8, pg 8.23.1, zod 3.25.76, tsx 4.23.15, typescript 5.6.3, vitest 2.1.9. `npm audit` reports 7 (3 moderate, 2 high, 2 critical): accepted for now (Q-25); input limits added.

## Folders

| Path | What |
| --- | --- |
| `src/db/migrations/` | 13 SQL migrations, applied in order, recorded in `public.schema_migration` |
| `src/db/` | `pool.ts` (one pool per company database), `migrate.ts`, `localdb.ts` (local cluster), `clean_demo.ts` |
| `src/contexts/` | **Backend 1.2 neutral core** (task #24): `core`, `pnc`, `rp`, `gst`, `inventory`, `sales`, `tally` (names), `app/usecases.ts` (the only place contexts meet), `routes.ts` (`/v1`), `kernel.ts` |
| `src/modules/` | the restored Tally-shaped API, one folder per module: `chart`, `company`, `inventory`, `journal`, `parties`, `reports`, `sales`, `vouchers`, `inspect`; `engine` is the Backend 1.1 link (off, see ARCHITECTURE C-3); `routes.ts` |
| `src/shared/` | dates, errors, GSTIN, HTTP helpers, money |
| `test/` | 11 test files (vitest): 7 restored + `test/v1/` (core, event001, security, boundaries). They reset the schemas of their own `_test` database(s); no database is dropped |

## Settings (`backend_own/.env`, not committed)

| Key | Value here | Note |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://aikyat@localhost:55441/tally_own` | Extra companies are `tally_own_c1`, `_c2` … |
| `TEST_DATABASE_URL` | `postgresql://aikyat@localhost:55441/tally_own_test` | Must end in `_test`: the tests drop it |
| `PORT` | 4200 | Default 4200 (SW-F2: off the app's 4100) |
| `HOST` | 127.0.0.1 | Default 127.0.0.1 (Q-23). `0.0.0.0` only for a deliberate LAN demo |
| `DEMO` | off | `on` registers the inspector `/api/inspect/:table`: localhost only, allow-listed, PAN / account numbers masked (Q-26). The tests set `on` |
| `BODY_LIMIT` | 262144 | Largest request body in bytes (Q-25); above → 413 |
| `ENGINE_URL` | empty | Must stay empty: Backend 1.2 does not call Backend 1.1 |
| `APPROVALS` | off (default) | `on` = maker-checker; the tests set `on` |

## Run

```
cd backend_own
npm install                 # once
npm run db:local start      # the local cluster, %LOCALAPPDATA%\aikyat-tally\pgdata, port 55441
npm run db:migrate          # builds tally_own
npm test                    # builds tally_own_test, runs the tests
npm run typecheck
npm run dev                 # server on 127.0.0.1:4200
```

PostgreSQL 18 must be installed (`C:\Program Files\PostgreSQL\18`). Not ours, never touched: the AE cluster `%LOCALAPPDATA%\aikyat-ae` (port 55440), `%LOCALAPPDATA%\aikyat\operations.env`, the PostgreSQL service on port 5432.

## Changed from e296eb6 (all in TRACKER.md)

- `src/config.ts`: reads `backend_own/.env` (was `app/.env`); default database `tally_own`; default workspace `tally-own`.
- `vitest.config.ts`: default test database `tally_own_test`.
- `package.json`: name `@tally-own/backend`, description.
- New: `.env`, `.gitignore`, `README.md`, `ARCHITECTURE.md`, `TRACKER.md`.
