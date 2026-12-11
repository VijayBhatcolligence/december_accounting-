# Plan: tasks by wave

The lead creates these as team tasks (the tag starts the subject). Order matters only where a task waits on another. Updated: 10-Dec-2026.

## Phase 0 (from 11-Dec-2026): set up both backends, change no feature

Plan: Claude Doc "TALLY_Accounting team: execution plan" (revised 11-Dec). Backend 1.1 = Aryan's engine + Shivaprasad's P&C (external, we test and report). Backend 1.2 = ours in `backend_own/` (database `tally_own`), works alone. The app picks one with `BACKEND = external | own`. Agent types: `external-analyst` (Agent 3) and `own-backend` (Agent 4) replace `engine-liaison` and `backend-architect`.

| # | Task (subject as created) | Teammate (agent type) | Waits on | Done when |
| --- | --- | --- | --- | --- |
| 0.3 | `[TEAM] Clone and run Aryan's engine and P&C locally` | external (external-analyst) | Bijay's yes on repo + commit | Engine answers on localhost; smoke run in `team/results/` |
| 0.4 | `[TEAM] Restore our backend from git e296eb6 into backend_own/` | own (own-backend) | – | `tally_own` built from the migrations; its tests pass; README + bounded-context map |
| 0.5 | `[TEAM] Two adapters behind BACKEND; drop issue_goods` | integration (integration) | 0.3, 0.4 | App starts on each backend; 39 tests still pass |
| 0.6 | `[TEAM] Tests into suites A–D; Reports 1–5 started` | qa (qa) | 0.5 | Same tests, sorted; five report files |
| 0.7 | `[TEAM] Re-baseline status.csv; list Tally checks V-01…V-20 for the desktop app` | tracker (tally-tracker) | Bijay agrees statuses | Register rebuilt; checklist ready |
| 0.8 | `[TEAM] Event 001 step 1–2: Tally behaviour and accounting, both treatments` | analyst (tally-analyst), reviewer (accounting-reviewer) | – | `team/events/AE-EV-001/` with parity and accounting files |

Wave 1: external, own, tracker, analyst. Wave 2: integration, qa, reviewer. The UI agent joins at Event 001 step 5.

## Audit run (first run, 10-Dec-2026): check what we built, change nothing

Goal: the team checks everything done so far — Event 001 and its variants, events 002–010, and the four scenarios A–D (inter-state, AMC with customer TDS, export under LUT, cash sale) — against Tally and the event library, and writes what is wrong. **No teammate edits app code or deliverables in this run**; findings go to `team/results/`, fixes come in the next run after Bijay reads them.

| # | Task (subject as created) | Teammate | Checks against | Writes |
| --- | --- | --- | --- | --- |
| A1 | `[TEAM] Re-baseline status.csv for EV-001…010` | tracker | Evidence in `05_verification/runs/`, today's tests | Proposed status per event in its results file (status.csv changed only after Bijay agrees) |
| A2 | `[EV-001] Engine check: EV-001…010 and scenarios B, C, D` | engine | `04_engine/tools/er_page/be_flow.json` (recorded answers), engine `47ab7f3` notes | Per event: posts / refused / missing, with the recorded answer; E22–E26 open or closed |
| A3 | `[EV-001] Field owners: EV-001…010 and A–D` | backend | `docs/parties_contacts/`, gap report counts (176) | One owner per field; double owners and fields with no home |
| A4 | `[SCREEN:F8 Sales] Our screens vs Tally: EV-001…010 and A–D` | analyst | Tally screenshots in `deliverables/aryan/event-*/screens/tally/`, `03_tally/` | Each difference: screen, step, Tally, ours, proof; "to verify" where no screenshot |
| A5 | `[EV-001] Entries vs the library: EV-001…010 and A–D` | reviewer (start it in this run too) | `02_events/event_library_v2.xlsx` sheet 3, Tally runs, our tests | Pass or fail per event, with the line that differs |

Spawn tracker, engine, backend, analyst, reviewer (5). Each reads `team/lessons.md` first. At the end the tracker writes `team/reports/daily.md` with every finding, and a fix list for the next run.

## Wave 1: tracker, analyst, engine, backend

| # | Task (subject as created) | Teammate | Waits on | Done when |
| --- | --- | --- | --- | --- |
| 1 | `[TEAM] Re-baseline 02_events/status.csv from today's facts` | tracker | – | Each sales event 001–010 has the status its evidence supports (note: the 1-Dec "posts" came from our own backend, removed 9-Dec); register rebuilt |
| 2 | `[GAP:E24] Read engine 47ab7f3: customer receipts through banking, P&C creates a party` | engine | – | Each of E22–E26 and P1 marked open or closed in `gaps.md`, with the recorded answer or "to verify" |
| 3 | `[TEAM] Field owner map for the 176 counted fields` | backend | – | `contracts/field_owners.md`: one owner per field, its API, its state |
| 4 | `[SCREEN:F8 Sales] Pop-up checklist` | analyst | – | `parity/F8_sales.md`: every pop-up, when it opens, its keys, with a screenshot or "to verify" |
| 5 | `[SCREEN:Notes Receipt Journal] Pop-up checklists` | analyst | 4 | Same for Alt+F6, Alt+F5, F6 (Single/Double Entry, Bank Allocations), F7, Ctrl+F8, Alt+F8 |
| 6 | `[GAP:E24] Draft inputs for Aryan (E22–E26)` | engine | 2 | Draft in `deliverables/aryan/` for Bijay to send |
| 7 | `[GAP:P1] Draft inputs for Shivaprasad (P1, P3, foreign party)` | backend | 3 | Draft in `deliverables/shivaprasad/` for Bijay to send |

## Wave 2: integration, ui, qa, reviewer (tracker stays)

| # | Task | Teammate | Waits on | Done when |
| --- | --- | --- | --- | --- |
| 8 | `[TEAM] Write contracts A and B from the code as it is` | integration | 2, 3 | `contracts/A_engine.md`, `contracts/B_backend.md` complete |
| 9 | `[TEAM] Split the 39 tests into suites A, B, C; first three reports` | qa | 8 | Same 39 tests pass; reports A, B, C written |
| 10 | `[SCREEN:F8 Sales] Pop-up building block; Sales voucher on Tally's pop-up flow` | ui | 4 | Matches `parity/F8_sales.md`; analyst review pass; tests unchanged and passing |
| 11 | `[SCREEN:Notes Receipt Journal] Same for the other vouchers` | ui | 5, 10 | As above, per screen |
| 12 | `[EV-008] Review entries of EV-001…010` | reviewer | 9 | Pass or fail per event in its results file |

## After wave 2

Sales events 001–010 to "certified" (evidence against real Tally), then bank receipts and payments (14 events; the customer receipt unblocks several), then purchase (11).
