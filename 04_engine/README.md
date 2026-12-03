# 04_engine: the core as built so far

The accounting core built before the Tally maker started (the "AE engine", schema rev 19, after the 27-Nov REC change). It is the starting point for the core the Tally layer sits on.

| Folder | Holds |
| --- | --- |
| `schema/` | `customer_onboarding_schema.dbml` (the model), `out.sql` (rev 19, 37 tables, run as is), `t24_schema_test.sql` (database checks, wrong rows refused) |
| `er/` | ER pages: the sales engine and the business engine |
| `walkthroughs/` | Customer creation, customer backend, vendor creation, vendor backend |
| `explained/` | Plain-words notes: book setup, credit/debit notes, invoice upload, customer field ownership |
| `tracker/` | Task register, engine history, gaps G1–G58, the REC change (`proposals/REC.md`, `REC/cycle.md`), the cycle template |
| `tools/` | `er_page/` (builds the ER pages), `schema_checks.py` |

The running app for this core lives outside this repo (`role-app-accounts-executive/app/sales`, React + PostgreSQL); see its `DATABASE.md`. Gaps found by the Tally maker go to [../06_gaps/](../06_gaps/), not into `tracker/03_gaps.md` (that file is the earlier history).
