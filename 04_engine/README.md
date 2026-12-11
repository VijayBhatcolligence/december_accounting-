# 04_engine: the core as built so far

The accounting core built before the Tally maker started (the "AE engine", schema rev 19, after the 27-Nov REC change). It is the starting point for the core the Tally layer sits on.

| Folder | Holds |
| --- | --- |
| `schema/` | `customer_onboarding_schema.dbml` (the model), `out.sql` (rev 19, 37 tables, run as is), `t24_schema_test.sql` (database checks, wrong rows refused) |
| `er/` | ER pages: the sales engine, the business engine, and `accounting_core_er.html` (Aryan's accounting engine, `accounting-anchor` @ `47ab7f3`, 10-Dec (PR #86–#90: tax check, series and items set-up, goods by their own call, P&C creates a party, receipts through banking): 5 schemas (core, billing, tax, inventory, banking), 26 tables + 49 API routes, Event 001 run both ways plus notes, receipts and set-up: 122 real answers; with our app's section and the P&C band. Build: `mk_tpl_ac.py` → `mk_er.py` → `mk_api.py` → `add_our_app.py`. Runs locally only: the hosted engine on Render deploys `main`, which does not have this work yet) |
| `walkthroughs/` | Customer creation, customer backend, vendor creation, vendor backend |
| `explained/` | Plain-words notes: book setup, credit/debit notes, invoice upload, customer field ownership |
| `tracker/` | Task register, engine history, gaps G1–G58, the REC change (`proposals/REC.md`, `REC/cycle.md`), the cycle template |
| `tools/` | `er_page/` (builds the ER pages; `mk_api.py` + `api_part.js` + `be_flow.py` add the API part for the accounting engine; `mk_tpl_ac.py` makes its template), `schema_checks.py` |

The running app for this core lives outside this repo (`role-app-accounts-executive/app/sales`, React + PostgreSQL); see its `DATABASE.md`. Gaps found by the Tally maker go to [../06_gaps/](../06_gaps/), not into `tracker/03_gaps.md` (that file is the earlier history).
