# Report 5 · Integrated application (screens → BACKEND switch → 1.1 or 1.2) · started 11-Dec-2026

Result (11-Dec-2026 18:10, qa T20 fresh proof at git `e296eb6` + 114 changed paths): 4 of 14 rows pass (5-09…5-12) · first-pass 100% · 0 redone · app 39 / 39 tests on the test double, typecheck 0 errors, build ok · backend_own 63 / 63 run (4 not run) · engine `f98e5ac` posts Event 001 directly (5,90,000 = 5,90,000) · our app has still run on neither real backend (5-02, 5-04 fail) · the switch is designed, not built

Owner: integration (rows); qa adds test rows from suite C. Format: brief v3 §9. "Evidence" names a file, a recorded answer (#n) or "none".

| # | Scope | Event / scenario | Expected | Actual | Pass / fail | Evidence | Missing field / function | Action | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5-01 | Switch | all | `BACKEND=external\|own` picks one backend; the screen shows which | No `BACKEND` setting; one backend only (the engine) | fail | `app/server/src/config.ts` (11-Dec) | the switch | Build S0–S1 after the design is agreed | integration | designed |
| 5-02 | App on 1.1, real engine | AE-EV-001 | F8 Accept posts on Aryan's engine; Day Book and trial balance read back | Never run; every test uses the test double | fail | daily.md F-1; `app/server/test/*.test.ts` all start `fake_engine.ts` | a real-engine run | S4 (fix list 1) after S2, S3 | integration + qa | open |
| 5-03 | App on 1.1, hosted P&C | AE-EV-001 | The 35 P&C fields of the map read from Shivaprasad's hosted P&C | Party facts read from the engine's own `pc` routes; no hosted address. Map drafted (35 P&C fields: 18 work, 10 missing, 7 later, all on the engine's `pc`) | fail | `engine/client.ts` (3 P&C calls); `external/.env` absent; `field_routing.md` | hosted P&C address (Q-10); Bijay's agreement of the map | S6 | integration; Bijay (Q-10, map) | blocked |
| 5-08 | Party ids across Connection A and B | AE-EV-001 | A hosted P&C customer id is accepted as the engine's `counterparty_id`; our company has the same id on both sides | By code reading (engine `f98e5ac`): the customer id is kept as a plain id, no check against the engine's `pc`; our company must be an own company in the engine's `pc`. Not run | to verify | `backend_switch.md` §12.3 (engine files and lines) | a run with a hosted id | external runs it after Q-10 | external | open |
| 5-04 | App on 1.2 | AE-EV-001 | The same screens work on backend_own | No adapter for 1.2; backend_own's API for the app is undecided | fail | `backend_switch.md` §5 | `adapters/own`; own's API (QC-2) | S7 | integration; own (Agent 4) | blocked (QC-2) |
| 5-05 | Same shapes | all | Both adapters answer the same 59 screen routes with the same shapes | Untested; backend_own has 49 of the 59 method + path pairs, shapes unverified | to verify | script comparison of `routes.ts` files, 11-Dec | `team/contracts/screen_api.md` | S0; qa suite C on both | integration, qa | open |
| 5-06 | No copy between backends | all | Zero calls to the other backend in either mode | Not testable yet (one backend) | to verify | none | the network trap test | After S1 | qa | open |
| 5-09 | App server suite (test double) | AE-EV-001, 001b, 001c, 002, 003, 004, 005, 008, 009, 010 | All pass | 39 / 39 in 4 files (event001 15, 002_003 11, 004_005 6, 008_010 7), 10.0 s. Every file starts `fake_engine.ts`: proof of our app's logic only, not of the engine (L-05); 008–010 on the double stay stopped as proof (daily F-3) | pass | `team/results/T20_evidence/02_app_test.txt` | a run on the real engine (5-02) | none | qa | done 11-Dec |
| 5-10 | App typecheck + web build | all | 0 errors; build ok | server + web `tsc --noEmit` exit 0; vite build 51 modules, exit 0 | pass | `T20_evidence/01_app_typecheck.txt`, `03_app_build.txt` | none | none | qa | done 11-Dec |
| 5-11 | Backend 1.2 alone (restored rev 19 code) | AE-EV-001, 004, 005, 008, 009, 010 (S2 chain); A1 | All pass on `tally_own_test` | 63 / 63 in 6 files, 47.9 s; S2 Trial Balance 5,96,710 (Tally frame 1292); Event 001 TB 5,90,000 each side. `companies.e2e` (4 tests) **not run**: it drops `tally_own_test_c1/_c2` (rule: no database dropped). `engine.e2e` uses the test double. Typecheck exit 0 | pass | `T20_evidence/04_own_typecheck.txt`, `06_own_test.txt` | a companies test that does not drop databases, or Bijay's yes | own to decide | own | open |
| 5-12 | Engine alone, Event 001 (no app) | AE-EV-001 scenario 1 | Dr Ganesh 5,90,000 / Cr Sales – Domestic 5,00,000 / Cr Output CGST 45,000 / Cr Output SGST 45,000 | Same 4 lines, rule v2, bill SI/26-27/0004 due 1-Jan-27; TB moved +5,90,000 each side (11,89,000 → 17,79,000, balanced); Ganesh 5,90,000 → 11,80,000 Dr; same key again → same document. Number 0004, not 0420 (F-aryan-01) | pass | `T20_evidence/engine/` (14 files), key `t20-ev001-f98e5ac-0001` | series start 420 | Bijay sends F-aryan-01 | Aryan | open |
| 5-13 | Status evidence | AE-EV-001, 004, 005, 008, 009, 010 | Evidence column points at files that exist and pass today | `status.csv` cites `server/test/ganesh.e2e.test.ts`: the file is now `backend_own/test/ganesh.e2e.test.ts`; the 2-Dec run is older than Q-02 allows | fail | `02_events/status.csv` rows 2–11 | today's evidence | tracker applies T20 | tracker | open |
| 5-14 | Test names = event ids | AE-EV-002, 003 | A test named for an event tests that event | `backend_own/test/event002_003.e2e.test.ts`: "event002" = valves + installation on one invoice (Event 001 shape 3); "event003" = credit note (like EV-008). The library's 002 is an inter-state IGST sale, 003 an AMC service sale | fail | that file, lines 141–218 | renamed or re-scoped tests | own | own | open |
| 5-07 | Entry shown = backend's preview | AE-EV-001…003 | The Dr/Cr lines shown come from the backend's preview | The server builds its own tax and preview lines; compares totals only | fail | `bridge/sales.ts` `build()`, `differences()` (SW-F1) | showing the engine's preview lines | Reviewer to confirm; fix with S3 or later | integration; reviewer | open |

Passed (11-Dec-2026, T20)
- 5-09: app suite 39 / 39 on the test double (proves our app's logic, not the engine).
- 5-10: app typecheck 0 errors, build ok.
- 5-11: backend_own 63 / 63 run; S2 chain TB 5,96,710 as Tally; 4 tests not run (drop databases).
- 5-12: AE-EV-001 on engine `f98e5ac` directly: 4 lines, 5,90,000 = 5,90,000, idempotent retry.

Failed
- 5-01, 5-02, 5-03, 5-04, 5-07 (above); 5-13 (status evidence stale, tracker); 5-14 (test names, own).

Learned today
- A suite that drops databases cannot be run under "never drop a database": `companies.e2e` needs its own rule (proposed lesson, QA).

Missing (owner)
- Hosted P&C address and access (Bijay, Q-10).
- Bijay's agreement of the routing map (drafted by external, #12: 113 fields, 66 work).
- backend_own's API for the app (QC-2; own).
- A be_flow recording at the head we run (de8fe75) for the test double (no owner yet).

Next
- Bijay's answers to QC-1…QC-3; then S0 (screen API contract) and S1 (move, no behaviour change).
- Build step 2 gate: the 39 app tests (5-09) still pass after S0–S3; step 3: our app's own run on the real engine (5-02), same 4 lines as 5-12.
