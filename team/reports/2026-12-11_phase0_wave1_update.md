# Update · 11-Dec-2026 · Phase 0, wave 1: both backends set up

**In one line:** wave 1 is finished. 4 of 4 tasks are done. Both backends now run on Bijay's PC. Event 001 is written up (Tally behaviour + accounting). No event moved yet: that needs wave 2.

## 1. How much is done

| Phase 0 task | Who | State | Number that proves it |
| --- | --- | --- | --- |
| 0.3 Run Aryan's engine and P&C locally (Backend 1.1) | external | **Done** | Engine replay: 120 / 122 calls give the same answer status as recorded |
| 0.4 Restore our own backend (Backend 1.2) | own | **Done** | `tally_own`: 60 tables; 67 / 67 tests pass; typecheck clean |
| 0.7 Re-baseline event statuses; Tally check list | tracker | **Done** (statuses only proposed) | 15 events re-baselined; 24 Tally checks listed |
| 0.8 Event 001 steps 1–2 | analyst | **Done**, review in wave 2 | 24 Tally steps; entry 5,90,000 = 5,90,000 |
| 0.5 App on both backends (`BACKEND = external \| own`) | integration | Not started (wave 2) | – |
| 0.6 Tests into suites A–D; Reports 1–5 | qa | Not started (wave 2) | – |

**Phase 0 score: 4 of 6 tasks done (67%).** Events: 0 of 149 certified, 0 posting on the real engine.

## 2. What was done, and how

### 0.3 · Aryan's engine and P&C, running on this PC (external)

| What | How |
| --- | --- |
| Got the code | Cloned the engine (`accounting-anchor`, latest head `de8fe75`, 11-Dec) with the VijayBhatcolligence token through git's credential helper; the active gh account was not switched. Cloned P&C (forge `main`, `9f9e1a6`) with long paths on. Both in `external/` |
| Database | A new private PostgreSQL 18 server on port 55450 (localhost only). `aikyat_engine`: 58 migrations applied, both verify scripts pass. `pnc_forge`: 33 tables |
| Started | A Python environment inside each clone (nothing global). Engine on http://127.0.0.1:8000, P&C on :8001 |
| Tested | A script replayed all 122 recorded engine calls (`be_flow.json`) in order over HTTP and compared each answer |
| Result | 120 / 122 same status; 101 / 122 same body; trial balance 5,99,000 = 5,99,000 as recorded. The 21 differences are all Aryan's changes since `47ab7f3` (book needs a real company, account groups and codes, 12 periods, receipt cancel). **No fault found** |

**Business answer:** Aryan's engine runs here and still gives the same answers we recorded, plus his new features.
**Engineer answer:** `team/results/T1_smoke/smoke_replay.py` → `smoke_out.json`; start / stop / rebuild in `external/README.md`.

### 0.4 · Our own backend restored (own)

| What | How |
| --- | --- |
| Got the code | 54 files copied from git commit `e296eb6` with `git show` only, into `backend_own/`. The working copy and `app/` were not touched |
| Database | Started our earlier PostgreSQL 18 server (port 55441); created `tally_own` and `tally_own_test` |
| Built | `npm install` in `backend_own/` only; 13 / 13 migrations → 60 tables (accounts 25, parties 15, Tally layer 18, inventory 2), 126 foreign keys, 168 checks |
| Tested | 67 / 67 tests pass in 7 files; typecheck clean |
| Documented | `backend_own/README.md`, `ARCHITECTURE.md` (which module owns which table; 5 crossings C-1…C-5), `TRACKER.md` |

**Business answer:** we again have our own complete backend, so the app can run even without Aryan's engine.

### 0.7 · Event statuses and Tally check list (tracker)

- **How:** compared each event's claimed evidence with the files that exist today. 10 events said "posts", but they all pointed to a deleted test or to our backend removed on 9-Dec.
- **Proposed (not applied):** 0 certified, 0 posts, 8 screen, 6 blocked, 1 todo.

| Proposed | Events |
| --- | --- |
| Screen built (test double only) | 001, 002, 003, 004, 008, 009, 010, 139 |
| Blocked on a gap | 005, 049, 069 (E24) · 006 (E25) · 007 (E23) · 141 (E19) |
| Todo | 120 |

- `status.csv` is **unchanged** until Bijay agrees.
- Tally check list `team/parity/to_verify.md`: V-01…V-24, with rules (e.g. quit without saving). 0 of 24 done.

### 0.8 · Event 001: how Tally does it, and the entry (analyst)

- **How:** from the saved Tally screenshots, the 1-Dec S2 video frames, the run logs and a Tally help page. Tally was not driven.
- **Tally behaviour:** 24 steps in Tally's order (Dispatch Details after the party → Party Details → items → tax → GST details → Bill-wise → Accept). 13 steps have a part still to check in Tally.
- **Entry (periodic, as Tally S2):**

| Ledger | Dr | Cr |
| --- | --- | --- |
| Ganesh (customer) | 5,90,000 | |
| Sales – Domestic | | 5,00,000 |
| Output CGST | | 45,000 |
| Output SGST | | 45,000 |

- Perpetual would add Dr Cost of Goods Sold / Cr Inventory; the unit cost is not in the scenario.
- **Finding:** Tally's "Integrate Accounts with Inventory = Yes" is still periodic, so our app's mapping of Yes to perpetual (`masters.ts:68`) is wrong.

## 3. What is not done

| Item | Owner |
| --- | --- |
| Our app run on either backend (task 0.5) | integration, wave 2 |
| Tests sorted into suites; Reports 1–5 (task 0.6) | qa, wave 2 |
| Review of Event 001 accounting | reviewer, wave 2 |
| 24 Tally checks (screens) | Bijay or Claude in the desktop app |
| Engine recordings redone at `de8fe75` | not assigned |
| Engine database cleaned (holds the replay's writes) | integration, before its run |
| `npm audit` in `backend_own/`: 7 findings, 2 critical | Bijay decides |
| Forge P&C tested beyond health checks (it has no party routes yet) | Shivaprasad |

## 4. Decisions waiting for Bijay

1. Agree the proposed statuses (T3), then the tracker updates `status.csv`.
2. Event 001 book type, D1–D4 (recommended: periodic).
3. `npm audit` fixes: now or later.
4. Add gaps E19, E20, E21; write the lessons from the TA2 and TA4 fails.
5. Where `fin.debtor_account` belongs; remove the old engine link from `backend_own`?
6. Re-record the engine answers at `de8fe75`?
7. Go for wave 2: integration (0.5), qa (0.6), reviewer.

## 5. Decided today (`team/decisions.md`)

- Backend 1.1 always runs the **latest head** of both repos; each run records its commit.
- Clones live in `external/` (git-ignored except its README); external database on 55450; ours (`tally_own`) on 55441.

## 6. Left running on this PC

| Port | What | Stop with |
| --- | --- | --- |
| 55441 | PostgreSQL, `tally_own` (ours) | `pg_ctl -D %LOCALAPPDATA%\aikyat-tally\pgdata stop` |
| 55450 | PostgreSQL, engine and P&C databases | `pg_ctl -D %LOCALAPPDATA%\aikyat-external\pgdata stop` |
| 8000 | Aryan's engine | Ctrl+C / end its `python.exe` |
| 8001 | Forge P&C | Ctrl+C / end its `python.exe` |

## 7. Rules kept

Nothing was committed, pushed or deleted. `app/` was not touched. Nothing was sent to Aryan, Shivaprasad or Cliq. TallyPrime was not driven. Every install and server start had Bijay's yes first.

## Sources

`team/results/T1.md` (+ `T1_smoke/`), `T2.md`, `T3.md`, `T4.md`; `team/events/AE-EV-001/`; `team/reports/daily.md`; `external/README.md`; `backend_own/README.md`, `ARCHITECTURE.md`.
