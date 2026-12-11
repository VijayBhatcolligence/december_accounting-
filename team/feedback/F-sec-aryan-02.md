# F-sec-aryan-02 · Row-level security is on, but the superuser connection skips it

Owner: Aryan (engine) · Drafted: 11-Dec-2026 by security-reviewer (task #16) · Status: drafted (Bijay sends) · Engine run: `accounting-anchor` @ `f98e5ac`, local DB `aikyat_engine` on 55450 · **Not blocking Event 001**

| Point | Detail |
| --- | --- |
| Event | All events (workspace isolation of every table) |
| Application screen | All |
| User action | Any |
| Field or function needed | A documented runtime database role that does **not** bypass row-level security |
| Mandatory or optional | Mandatory for the row-level security to protect anything |
| Data type and behaviour | Role `NOSUPERUSER NOBYPASSRLS`, not the tables' owner (or owner with `FORCE`, which the tables already have) |
| Why | PostgreSQL never applies row-level security to a superuser or a `BYPASSRLS` role. The engine's default connection (`settings.py` default `database_url`, `.env.example`) uses `postgres`, a superuser in a standard install. Then the only wall between workspaces is each query's own filter: one missed filter shows another company's books |
| What the API does now | Row-level security is enabled and forced on 117 of 131 tables. The code also filters by workspace: `GET /accounting-core/books` → `sales-uat` 1 book, `no-such-workspace` 0. So isolation holds today **by the code alone** |
| What is missing | The database layer as a second wall: a non-superuser runtime role, in the docs and the defaults (P&C already has one: `aikyat_parties_contacts_api_runtime`, seen in the same database) |
| Expected behaviour | Connected as the runtime role with `app.current_workspace` = W, a query sees only W's rows even if the code forgets the filter |
| Evidence | Read-only query on our copy, 11-Dec: `pg_roles`: `postgres` super = true, bypassrls = true. In a read-only transaction with `set_config('app.current_workspace','no-such-workspace',true)`, `SELECT count(*), count(DISTINCT workspace_id) FROM accounting_core.account` → **31 rows, 2 workspaces** (expected 0 under row-level security). `backend/foundation/database/__init__.py:27-35` sets the workspace; `backend/foundation/configuration/settings.py:11` default URL user `postgres` (the default password there is a placeholder, not repeated here) |
| Steps to reproduce | As in Evidence, as `postgres`; repeat as a `NOSUPERUSER NOBYPASSRLS` role to see 0 rows |
| Suggested correction | (a) A runtime role in a migration or setup script, granted only DML on the engine's schemas; (b) the README and `.env.example` connect as that role, migrations as the owner; (c) say which role the hosted engine uses today |

Our side (not Aryan's): our local run connects as `postgres` too (`external/aikyat-business-engine-poc/.env`, value not shown). Changing that is a question for Bijay (report 6, QC-5).
