# TA1 · [TEAM] Re-baseline status.csv for EV-001…010

Agent: tracker
Event: AE-EV-001…010, variants 001b and 001c, scenarios A–D (audit run, 11-Dec-2026)
Result: 0 of 10 events can be certified, and 0 can stay "posts". Proposed: 7 screen (001, 002, 003, 004, 008, 009, 010) and 3 blocked (005 E24; 006 E25+P1+P3; 007 E23+P1+P3), plus EV-069 blocked (E24) for scenario B. Today's tests: 39/39 pass and tsc is clean, but only against the engine's test double. status.csv is not changed: it waits for Bijay's yes.

## The facts this rests on (checked 11-Dec-2026)

| # | Fact | Proof |
| --- | --- | --- |
| F1 | status.csv shows 6 of the 10 as `posts` (001, 004, 005, 008, 009, 010), dated 1-Dec. All 6 cite `05_verification/runs/2026-12-02_S2_app_run.md` and `server/test/ganesh.e2e.test.ts` | `02_events/status.csv` rows 2–11 |
| F2 | Both cited evidence files belong to our own backend, which was removed on 9-Dec. `ganesh.e2e.test.ts` is no longer in the working tree (git shows `app/server/test/` with other files). The 2-Dec run log describes `tally.voucher`, `fin.journal_entry` and migration 0004, which no longer exist | `ls app/server/test`; `daily/2026-12-09.md` ("Our own backend removed", backup branch `backup/own-backend-2026-12-09`) |
| F3 | No run of our app has a video. `05_verification/runs/` holds 1 video, the Tally run of 1-Dec (Sahyadri Hydraulics, S2). The app run of 2-Dec has only a log and 2 PNGs. Its own row says "Still to do: the recorded run … (video)" | `05_verification/runs/` (7 files) |
| F4 | Today's tests: `npm test` in `app/` gives **39/39 pass** (4 files: event001 15, event002_003 11, event004_005 6, event008_010 7). `npm run typecheck` is clean (server and web). All 4 files run against `test/fake_engine.ts`, the test double | Run 11-Dec-2026 11:07 |
| F5 | The app running on :4100 uses the engine at `127.0.0.1:8765`. This is the test double's port (`ENGINE_STANDIN_PORT`, `app/server/src/config.ts`). Our app has never run against the real engine. Last stated in `daily/2026-12-08.md` and the plan in `daily/2026-12-09.md` ("Tomorrow: run 001–003 against the real engine"). It was not done on 10-Dec | `GET :4100/api/health`; daily notes |
| F6 | Tally's XML port answered (HTTP 200). Two companies are loaded: "UAT Valves Private Limited" and "Sfdghsfhggs". The Sahyadri company of the 1-Dec run is **not** loaded, so it cannot be re-read | Read-only XML query, 11-Dec |
| F7 | UAT Valves holds 8 saved vouchers, all dated 2-Dec-2026: Sales SI/26-27/0420 (5,90,000), 0421 (6,13,600), 0422 (5,90,000), 0423 (3,54,000), 0424 (59,000); Credit Note 1 (29,500); Sales Order 1 (5,00,000); Delivery Note 1 (50,000). There is no receipt, journal, debit note, IGST, AMC, cash or export voucher: those checks (9-Dec and 10-Dec) were quit without saving | Same XML query (voucher collection) |
| F8 | Tally ledger balances could not be read: the ledger query timed out twice (30 s, 90 s). **To verify:** re-run `tally_capture.mjs` when Tally is idle | – |

Rule applied (CLAUDE.md §3; 02_events/README.md):
- **posts** means it saves to the core. Since 9-Dec the core is Aryan's engine, and a save there by our app has not been shown (L-05).
- **certified** needs the same transactions in Tally and in our app, with the video and the `_run.md` under the same name. No event has this.

## Proposed status per event

| Event | Now | Proposed | Tally evidence | Our app evidence | Gap |
| --- | --- | --- | --- | --- | --- |
| AE-EV-001 Credit sale, Karnataka | posts | **screen** | 1-Dec run: `2026-12-01_S2_tally.mp4` + `_run.md` (step 5). UAT Valves SI/26-27/0420. `deliverables/aryan/event-001/screens/tally/` (26 JPG) | `event001.test.ts` 15/15 on the double only. No app video. The cited evidence is gone (F2) | none blocks it; needs one run on the real engine, then the recorded app run |
| ↳ 001b against a Sales Order | (no row) | note on 001 | UAT Valves Sales Order 1 + SI/26-27/0423 (60 × 5,000). Screens in `deliverables/aryan/event-001/variants/001b…/screens` | The Sales Order is shown but not saved (test "Sales Order is shown but not saved (E19)"). No pending-order balance | **E19, E20: not in team/gaps.md** |
| ↳ 001c against a Delivery Note | (no row) | note on 001 | UAT Valves Delivery Note 1 + SI/26-27/0424 (59,000) | Test "001c: Delivery Note 1 → engine stock movement", on the double only | E19 (note document) |
| AE-EV-002 Inter-state sale (= scenario A) | todo | **screen** | Checked in Tally 9-Dec and 10-Dec, **not saved** (F7). The IGST screenshots were not found: `deliverables/aryan/event-002/` is a different case (see finding 4). To verify | `event002_003.test.ts` Event 002, 4 tests, double only | none |
| AE-EV-003 AMC service sale (scenario B, invoice) | todo | **screen** | Checked 9-Dec, not saved. Screenshots not found. To verify | `event002_003.test.ts` Event 003, 5 tests, double only | **E21** (GST rate and SAC on the income ledger): **not in team/gaps.md** |
| AE-EV-004 Advance received | posts | **screen** | 1-Dec run, step 3 (video). 10-Dec check, not saved, no screenshot of the plain receipt | `event004_005.test.ts` 3 tests: a manual journal on the double | E26 (no number series, no bank allocations); E24 (since engine 47ab7f3 a receipt should go through banking: A2 to confirm) |
| AE-EV-005 Advance adjusted | posts | **blocked** | 1-Dec run, step 6 (video). `03_tally/ui_check/2026-12-10/journal_01…03` | The engine refuses it, `manual_journal_not_allowed` (control account). Test on the double, taken from the recorded answer | **E24** |
| AE-EV-006 Export under LUT (= scenario C) | todo | **blocked** | `ui_check/2026-12-10/sales_01…03` (not saved). USD and exchange rate not seen (to verify) | Not built | **E25, P1, P3** |
| AE-EV-007 Cash sale (= scenario D) | todo | **blocked** | `ui_check/2026-12-10/sales_04…06` (not saved) | Not built | **E23, P1, P3** |
| AE-EV-008 Sales return, credit note | posts | **screen** | 1-Dec run, step 8 (video). UAT Valves Credit Note 1 (29,500). Screens in `deliverables/aryan/event-003/screens/tally/cn_01…11` | `event008_010.test.ts` 4 tests, double only | E22 (the note opens its own bill instead of Agst Ref). Ledger balances still match, so not blocking; bill-wise does not match |
| AE-EV-009 Cash discount, no GST | posts | **screen** | 1-Dec run, step 10, done as a **Journal**. 10-Dec check done as a **Credit Note** (not saved). Which is the reference? To verify (Bijay) | `event008_010.test.ts` 1 test, double only | E22 (note ledger choice not proven) |
| AE-EV-010 Debit note, price rise | posts | **screen** | 1-Dec run, step 9 (video). 10-Dec check not saved | `event008_010.test.ts` 2 tests, double only | none (engine has debit notes since 48f8e0d, not run by our app) |

**Scenario B (AMC with customer TDS):** invoice = EV-003 (screen). The TDS receipt is AE-EV-069, now `todo`; proposed **blocked, E24**. The test "Scenario B" passes because it expects the refusal. The engine's banking (#90) may close it; A2 to confirm.

**Counts, EV-001…010:**
- now: 6 posts, 4 todo, 0 certified;
- proposed: 0 certified, 0 posts, 7 screen, 3 blocked.

Commands for after Bijay agrees (not run):
`python tools/events.py --set AE-EV-001 screen --note "…"` (likewise 002, 003, 004, 008, 009, 010);
`--set AE-EV-005 blocked --gap E24`; `--set AE-EV-006 blocked --gap E25`; `--set AE-EV-007 blocked --gap E23`; `--set AE-EV-069 blocked --gap E24`. Then `python tools/events.py` and `python tools/obsidian.py`.

## Findings

1. **The 6 "posts" rest on evidence that no longer exists.** The cited files are a deleted test and a log of a removed backend (F1, F2). Out of scope but the same fault: AE-EV-049, 120, 139 and 141 are also `posts` with the same evidence, so 10 posts in all. Proposed: re-baseline them in the next run.
2. **No event has run on the real engine.** All 39 tests and the running app use the test double (F4, F5). This is lesson L-05 again. The step that turns `screen` into `posts` is one run of our app on engine 47ab7f3. Nothing else in our code blocks it.
3. **Gaps used by the app are missing from team/gaps.md.** E19 (order and delivery-note documents), E20 (pending-order balance) and E21 (GST rate and SAC on an income ledger) appear in the app, the tests and the 9-Dec note, but not in the board's table. Also:
   - `06_gaps/` holds only GAP-001…005, written against the old core rev 19. E22–E26, P1 and P3 have no file there.
   - The `--gap` column and 02_events/README.md expect a 06_gaps ticket.
   - Proposed: the engine and backend teammates add E19–E21 to team/gaps.md and agree one gap id scheme with Bijay.
   - Proposed: GAP-001…005 are checked as possibly closed or obsolete.
4. **Folder names clash with library ids.** In `deliverables/aryan/`:
   - `event-002` is Aryan's mixed goods + service invoice (SI/26-27/0421);
   - `event-003` is the sales return, which is AE-EV-008.

   These are not AE-EV-002 and 003. Anyone reading for evidence will pick the wrong screens. Proposed: a line in each README naming the AE-EV id, or a rename agreed with Bijay.
5. **Stale doc.** `deliverables/aryan/event-001/variants/README.md` still describes migration 0014, `GET /api/customers/:id/pending-orders` and `event001.e2e.test.ts`. All three went with the own backend. Today's app does not save the order (E19).
6. **EV-009 has two Tally references.** It was a Journal on 1-Dec (S2 step 10) and a Credit Note on 10-Dec. Bijay should pick one before certification.
7. **Tally evidence is thin outside the S2 run.**
   - Only 001, 001b, 001c and 008 have saved vouchers in UAT Valves.
   - The S2 company (Sahyadri) is not loaded, so its balances cannot be re-read.
   - Certification needs a saved Tally run per event (video + `_run.md`), or a decision that the 1-Dec S2 video is the reference.
8. **No reviews yet.** `team/results/` holds only the template, so redo = 0 and first-pass = none. No `Review: fail` exists, so no lesson is missing. The board was down and is now running on :5190.

## Not done / missing (owner)

| What is missing | Why / next step | Owner |
| --- | --- | --- |
| status.csv not changed | Waits for Bijay | Bijay, then tracker |
| Tally ledger balances not read | XML timeout | to verify, next run |
| EV-002 and EV-003 Tally screenshots | Not located | analyst (A4) to confirm |
| Whether engine 47ab7f3 closes E24, E25, P1 | Not checked here | engine (A2) |

Lessons read: L-04, L-05, L-07 (area Team; L-01…L-07 all read)

<!-- Reviews are added below by the reviewer, newest last. Do not edit someone else's line. -->
