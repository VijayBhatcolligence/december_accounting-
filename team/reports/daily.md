# Daily report · 11-Dec-2026 · Phase 0 wave 1 (set up both backends) · engine de8fe75, P&C 9f9e1a6

Result:
- **Tasks:** 4 of 4 wave 1 tasks written (T1 external, T2 own, T3 tracker, T4 analyst).
- **Reviews:** none yet. T1–T3 are `[TEAM]` tasks, so no review is required. T4 (Event 001) waits for the reviewer in wave 2.
- **Redo:** 0. **First-pass accuracy:** none (nothing reviewed).
- **Events:** 0 certified, 0 moved. status.csv is unchanged: the proposal in T3 waits for Bijay.
- **Tests:** 67 of 67 on `backend_own/` (T2). The engine replay matched 120 of 122 (T1). Our app has not yet run on either backend (task 0.5).

## Done
- **T1 · Backend 1.1 runs locally** (external).
  - Engine `de8fe75` (`accounting-anchor`, PR #108; 8 commits after 47ab7f3) answers on :8000. P&C `9f9e1a6` (forge, PR #59) answers on :8001 (`ready`).
  - Private PG 18 on 55450: `aikyat_engine` at `acct_0058` (58 migrations); `pnc_forge` has 33 tables in `pc`.
  - Replay of the 122 recorded calls (`T1_smoke/`):
    - 120 of 122 give the same status and code. 101 of 122 give the same body.
    - All 21 differences are "changed since 47ab7f3". None is a fault.
    - Steps #32–33 are refused because a book now needs a real own company (PR #98). The rest are fields added by #98 and #108.
  - Trial balance 5,99,000 = 5,99,000, the same as recorded.
- **T2 · Backend 1.2 restored** (own).
  - 54 files restored from `e296eb6` into `backend_own/`. `app/` was not touched.
  - 13 migrations build `tally_own`: 60 tables (fin 25, pc 15, tally 18, inv 2), 126 foreign keys, 168 checks.
  - 67 of 67 tests pass in 7 files; typecheck is clean.
  - `README.md`, `ARCHITECTURE.md` (bounded-context map, crossings C-1…C-5) and `TRACKER.md` are written.
- **T3 · Status re-baseline and Tally checks** (tracker).
  - Proposal for 15 events: 0 certified, 0 posts, 8 screen, 6 blocked (005, 006, 007, 049, 069, 141), 1 todo (120). No proposed status cites a deleted file.
  - `team/parity/to_verify.md` is a checklist of V-01…V-24 (rules R1–R9, quit without saving). 0 of 24 answered.
- **T4 · Event 001 steps 1–2** (analyst).
  - `team/events/AE-EV-001/parity.md`: 24 steps in Tally's order, 13 with a "to verify" part.
  - `accounting.md`: periodic = 4 lines, 5,90,000 = 5,90,000 (library = S2 = UAT = engine #59). Perpetual adds Dr COGS / Cr Inventory, posted by the Delivery Note, with the cost an illustration (#37).
  - Finding on F-13: Tally's F11 "Integrate Accounts with Inventory" does not choose periodic or perpetual. So `masters.ts:68` (Yes → perpetual) is not Tally's behaviour.
  - Added checks V-21…V-24.

## Left running (stop as in each README)
- PG 55441: aikyat-tally cluster, `tally_own` (T2). Stop with `pg_ctl … -m fast stop`.
- PG 55450: external cluster, `aikyat_engine` and `pnc_forge` (T1). `aikyat_engine` holds the smoke run's writes: rebuild it before a clean run.
- :8000 engine (uvicorn) and :8001 forge P&C (uvicorn) (T1). See `external/README.md`.

## Failed / risks
- `backend_own/`: `npm audit` shows 7 findings (3 moderate, 2 high, 2 critical). None is fixed (T2).
- Forge P&C has no party routes yet. The app uses the engine's own P&C routes (T1). P1/P2 are still proposals (Shivaprasad).
- `be_flow.json` is still the 47ab7f3 recording. Re-recording it at `de8fe75` has no owner (T1).
- `tools/events.py` has no read-only mode: even `--summary` rewrites status.csv (T3).

## Decisions waiting for Bijay
1. **Statuses (T3):** 15 events, with the exact `--set` commands ready.
2. **Event 001 (T4):**
   - D1: book type (recommend periodic).
   - D2: F11 mapping (recommend both → periodic).
   - D3: cost source if perpetual.
   - D4: Aryan's E17 advice.
3. **npm audit:** fix the 7 findings in `backend_own/`, or accept them (T2).
4. **Gaps:** add E19, E20 and E21 to `team/gaps.md`. AE-EV-141 can only be blocked on E19 once it is there (T3).
5. **Lessons:** the two drafts for the TA2 and TA4 fails (still no lesson; see "Learned today" below).
6. **`fin.debtor_account`:** placed in Sales in `backend_own/`, to agree with the reviewer (T2).
7. **Engine link in `backend_own/`:** remove `modules/engine`, `tally.engine_link` and `test/engine.e2e.test.ts`. This needs a task the lead approves (T2).

## Recorded in team/decisions.md (11-Dec-2026, Bijay)
- Backend 1.1 always runs the latest head of both repos (engine `accounting-anchor`, P&C `main`). Each run records its commit, and differences from 47ab7f3 are reported as "changed since".
- The clones live in `external/` (git-ignored). The external database is on 55450. Ours is `tally_own` on 55441.

## Next
- **Wave 2 waits for Bijay's yes:**
  - integration: task 0.5 (two adapters behind `BACKEND`; drop `issue_goods`);
  - qa: task 0.6 (suites A–D, reports 1–5);
  - reviewer: reviews T4 (task 0.8).
- Tally checks V-01…V-24 (Bijay, or Claude in the desktop app).

---

# Daily report · 11-Dec-2026 · audit run (check only) · engine 47ab7f3

Result:
- **Tasks:** 5 of 5 audit tasks written (TA1–TA5). Reviews: 0 pass, 2 fail (TA2, TA4: one point each), 3 not reviewed (TA1, TA3, TA5).
- **First-pass accuracy:** 0% (0 of the 2 reviewed tasks), with **2 redos**.
- **Events:** 0 of 10 certified. 0 posts on the real engine. Proposed: 7 screen, 3 blocked.
- **Tests:** 39 of 39 pass, but only on the test double.

Who found it: T1 tracker · T2 engine · T3 backend · T4 analyst · T5 reviewer. "#n" = a recorded answer in `04_engine/tools/er_page/be_flow.json` (122 answers).

## Events: status now → proposed (TA1; status.csv unchanged until Bijay agrees)
- **001: posts → screen.** Tally evidence: S2 video and UAT SI/26-27/0420. Ours: double only. The library entry is right (T5); the engine's shape matches #53/#59 (T2).
- **001b and 001c: no status row** (note under 001).
  - Tally: SO 1 with SI/0423, and DN 1 with SI/0424.
  - Ours: the order is not saved (E19, E20). The entry lines are not asserted by any test (T5).
- **002 (scenario A): todo → screen.** The entry passes on the double. There is no IGST invoice among the recorded answers (to verify, T2). The wrong party is used (see Conflicts).
- **003: todo → screen.** The entry passes on the double. There is no service-line invoice among the recorded answers (T2). Gap E21.
- **004: posts → screen.** The lines are right, but they go to the wrong account for the engine (see F-6).
- **005: posts → blocked (E24 on our path).** Refused `manual_journal_not_allowed` (#25). The engine's own route works (#88–#90) (T1 T2 T5).
- **006 (scenario C): todo → blocked** on E25, P1 and P3. Nothing built (T1 T2 T3 T5).
- **007 (scenario D): todo → blocked** on E23, P1 and P3. Nothing built (T1 T2 T3 T5).
- **008, 009, 010: posts → screen.** On the double the lines are right but the bill-wise is wrong; the real engine does it right (F-3). 009 has a tax risk (F-7).
- **069 (scenario B, receipt with TDS): todo → blocked (E24).** The test sends the wrong party and bill (F-10).

## Failed: what is wrong, with proof (duplicates merged)
- **F-1 · No event has run our app on the real engine** (T1 T2 T3 T5).
  - All 4 test files use `test/fake_engine.ts`. The app on :4100 points at 127.0.0.1:8765, the double's port (`config.ts`).
  - Planned in `daily/2026-12-09.md` ("Tomorrow"); not done.
  - Every "pass" or "posts" today is shape-level only (L-05).
- **F-2 · The stale "posts" evidence** (T1 T5).
  - Events 001, 004, 005, 008, 009 and 010 cite `server/test/ganesh.e2e.test.ts` (deleted) and `2026-12-02_S2_app_run.md` (our removed backend; no video).
  - The same holds for 049, 120, 139 and 141, so 10 "posts" in all.
- **F-3 · The test double is stale** (T2 F7, T5 F1; this is the reviewer's fail on T4).
  - Accounts fixture from 8-Dec: 15 accounts, against 19 in #1.
  - It has "71 calls" against 122, and no banking routes.
  - Note rules: `fake_engine.ts:301–317` runs v1/v2, where the engine runs v2/v3 (#65, #72).
  - So the tests for 008, 009 and 010 assert a bill of their own, while the engine gives Agst Ref to the invoice (#65, #72, #99).
- **F-4 · EV-001, 001b, 001c, 008: `issue_goods` is still sent** (T2 F1, T3 row 53, T5 F2).
  - `sales.ts:138` sends it on a periodic book. The engine has answered 422 `unknown_field` since PR #89 (#52).
  - The double still accepts it (`fake_engine.ts:336, 369, 421`). On Tally's periodic setup, Accept would be refused.
- **F-5 · EV-001: the invoice never issues its goods, and a cancel brings none back** (T2 F2, F3).
  - Goods out is now the app's own call with `source_document_line_id` (#55).
  - The return after a cancel is a separate call (#117).
  - `sales.ts` approve and cancel make neither call.
- **F-6 · EV-004 → 005: the advance account cannot be settled** (T2 rev.1, T4 R-10, T5 F4).
  - Ours credits a ledger the app creates, "Advance From Customers - Ganesh", with no party sub-ledger (`journal.ts`).
  - The engine's advance (#86) and adjustment (#89) use the control account Advance from Customers, with Ganesh as the sub-ledger.
  - So Ganesh cannot close at nil as in S2 (6,01,210 = 6,01,210).
  - Banking (#84–#97) exists, but our app does not use it (T2 F6).
- **F-7 · EV-009: the note sends tax code GST18 with empty tax** (T2 F8, T5 F5).
  - `notesCD.ts:63, 78`. The engine checks tax against the code (#50, #51), so it will probably answer `tax_invalid`.
  - Discount Allowed on a note is a guess of the double (`fake_engine.ts:219`; there is no recorded answer).
- **F-8 · EV-010: when no reason is typed, the app sends reason null**, which the engine refuses with `reason_required` (#70) (T2).
- **F-9 · Goods movements are not idempotent** (T2 F5). `notes.ts:30` and `notesCD.ts:173` make a new `randomUUID()` source_key each time. A retry issues twice (#77).
- **F-10 · Scenario B test: wrong party and bill.** It sends Cr Ganesh Agst SI/26-27/0420, where the scenario has Prestige's AMC invoice. Our app does not use the banking `tds` field (T5).
- **F-11 · Scenario A test: wrong party.** It uses Western Valve Traders (27); the scenario and Tally use Chennai Agencies (33), so they cannot be compared step by step (T5).
- **F-12 · EV-008 return: there is nothing to return against.** `notesCD.ts:173` sends no `returns_movement_id` (F-5 means there is no issue to name). Behaviour to verify (T2 F4).
- **F-13 · Perpetual vs periodic** (T5 F3).
  - `masters.ts:68` maps Integrate = Yes to `perpetual`.
  - The engine then posts COGS and Inventory (#121), two ledgers Tally's periodic S2 does not have.
- **F-14 · Routes exist but are not used: 29 fields still say "no place"** (T3 §4, T2 F9).
  - P&C create party (PR #87; `masters.ts`, `LedgerScreen.tsx:91`).
  - `registration_type_code` (pc_0053; `voucherParts.tsx:86`).
  - Items (PR #88; `masters.ts:389`; the client still reads `sample_cost`).
  - Series (PR #88; `routes.ts:85`).
  - `ZERO-LUT`.
- **F-15 · L-04 breached twice** (T3 §4).
  - Delivery Note party: `counterparty_id` may be dropped silently (row 50).
  - The "What this screen sends" panel at `LedgerScreen.tsx:203` lists fields that are never sent.
- **F-16 · 6 fields have two owners** (T3 §3): company GSTIN, registration status, credit period kept twice on the document, consignee/ship-to (3 homes), e-Way addresses typed, default credit period (3 owners named).
- **F-17 · 85 of the 263 fields have no engine or P&C owner**: none named 45, Sales 14, our app 12, split 10, disputed 4. 38 fields are parked in the engine's `details` (T3 §1, §4).
  - `decision_box.md` and `scope.ts` still say "our app keeps 116 fields", which contradicts the decision of 9-Dec.
- **F-18 · Screens: 49 differences from Tally on 7 vouchers** (T4).
  - 17 are sub-screens drawn inline instead of pop-ups (L-03 open).
  - Also: Esc drops the voucher with no Quit box (S-17); Ctrl+A has no Accept box (S-14); no negative-stock warning (S-16, N-09); Cash cannot be picked (S-19); To/By shows as Dr/Cr (R-02); credit days are not filled from the party (S-13).
- **F-19 · Stale docs and names** (T1 T2 F10 T4).
  - The variants README describes migration 0014 and an endpoint that no longer exist.
  - `event-002` speaks of `app_extras` (refused, #21). `event-003` says the CN is not built.
  - `notesCD.ts:46` quotes old rule versions.
  - The app screenshots of 3-Dec show the old layout.
  - `ui_check/2026-12-10/README.md`: the lines for `sales_03` and `sales_04` do not match their images.
- **F-20 · Tally evidence is thin** (T1 T4 T5).
  - Only 001, 001b, 001c and 008 have saved UAT vouchers. The S2 company (Sahyadri) is not loaded.
  - No screenshot exists for 002, 003, 009 (as a CN), 010, C currency/LUT or D lines: V-01…V-20 in `team/parity/to_verify.md`.
  - The XML read of Tally ledger balances timed out (T1).

## Passed (holds today)
- Library entries are right for 001, 002, 003 and 004; Dr = Cr everywhere; place of supply 29 = 29 gives CGST + SGST, 27 ≠ 29 gives IGST (T5).
- The engine's shape posts for 001, 001b, 001c, 008 and 010 (#41–#59, #64–#66, #71–#74, #76) (T2).
- E22's bill half is closed on the real engine (#65, #99) (T2; the reviewer confirmed).
- tsc is clean; 39/39 tests pass on the double (T1).
- L-01 and L-02 hold; 9 screen lines match Tally (T4).

## Conflicts Bijay must decide
- **EV-009:** a Journal (S2 step 10, video 1130–1168) or a Credit Note without GST (10-Dec check, our app)? See V-16.
- **EV-008:** the UAT Valves Credit Note 1 debits Sales – Domestic; library line 1 and S2 say Sales Returns. Certify on S2, or re-enter it in UAT (T5 F6).
- **Scenario A:** Chennai Agencies (scenario, Tally) or Western Valve Traders (the engine sample, our test)?
- **Folder names vs event ids:** `deliverables/aryan/event-002` is the mixed invoice, and `event-003` is the sales return (= EV-008). Add the id line, or rename?
- **EV-004 in the Tally layer:** Tally S2 has one ledger per customer ("Advance From Customers – Ganesh"); the engine has one control account with a party sub-ledger. The reviewer says the library's separate advance ledger is right. Show it as Tally's name on the engine's control account?
- **Book type for Event 001:** periodic (Tally S2; Aryan's E17 advice) or perpetual (adds COGS and Inventory, F-13)? Open since 9-Dec.
- **Owners:** default credit period (D-6), consignee/ship-to (D-4), Sales Order (Sales or engine, E19) (T3).

## Missing (owner) · proposals only, nothing written to gaps.md
- **Add to `team/gaps.md`:**
  - E19: order and delivery-note documents.
  - E20: pending-order balance.
  - E21: GST rate and SAC on the income ledger.
  - (T1; used in the app and the tests.) Owner: engine.
- **Proposed gap states (T2):**
  - E22: bill closed; ledger and CN without GST still open.
  - E24: closed except TDS (#84–#98).
  - E25: LUT closed (#35); currency to verify; no exchange rate.
  - E26: partly answered.
  - E23: open.
- **Proposed P-rows (T3):**
  - P1: close for an Indian party (#110).
  - P3: narrowed ("Unknown" has no code).
  - New: look up a party by `source_app` + `source_key`.
  - New: the credit-period owner.
- **06_gaps/:**
  - GAP-001…005 were written against the old core rev 19: check whether they are obsolete.
  - E- and P-gaps have no ticket file, though `--gap` expects one (T1).
- **8 recordings to ask Aryan (T2):**
  - IGST invoice; service line;
  - CN with a picked ledger and no GST;
  - receipt with TDS; USD export; cash memo;
  - journal with `source_doc_no`; return with no `returns_movement_id`.

## Learned today (proposed; tracker writes after Bijay agrees)
- **Proposed L · An entry test passes only if the double gives the engine's latest recorded answer for that rule version** (Accounting; Credit/Debit Note). Source: T5; the cause of the T4 fail.
- **Proposed L · A scenario run uses the scenario's own party and data, in Tally and in ours** (Accounting; scenario A). Source: T5.
- **Proposed L · A stock movement changes quantity, not the Tally ledger balances; check the book type before claiming a P&L effect** (Accounting; F8 Sales).
  - The T2 fail has no lesson yet: tracker draft.
- **Broken again (for the lead):**
  - **L-05** (the double guesses: notes v1/v2, `issue_goods`, Discount Allowed). This is the second break, so per the rule the tests for 008/009/010 stop until F-3 is fixed.
  - **L-04** (2 breaches, F-15).
  - L-03 is still open.

## Proposed fix list for the next run (none started; each needs Bijay's yes)

| # | Tag | What to fix | Owner | Done when |
| --- | --- | --- | --- | --- |
| 1 | `[EV-001]` | Run our app once against the real engine at 47ab7f3: EV-001 F8 Accept, then the Day Book and trial balance (F-1) | integration + qa | A `_run.md` in `05_verification/runs/` shows SI posted by the real engine, with its entry and trial balance |
| 2 | `[EV-001]` | Drop `issue_goods` (`sales.ts:138`); add goods out by its own call (#55); add the return after a cancel (#117); make the movement keys stable (`notes.ts:30`, `notesCD.ts:173`) (F-4, F-5, F-9) | integration | The real engine accepts it in a periodic and a perpetual run; a retry gives one movement |
| 3 | `[TEAM]` | Refresh `fake_engine.ts` to the 122 recorded answers: 19 accounts, banking, note rules v2/v3, refuse `issue_goods`, no Discount Allowed guess (F-3) | integration | The double replays be_flow 122/122; the 008/009/010 tests assert bill = the invoice |
| 4 | `[GAP:E24]` | Move EV-004, EV-005 and B onto banking (#84–#97): the advance on the control account, the adjustment, the receipt with `tds` (F-6, F-10) | integration | 005 posts on the real engine; Ganesh nil; B uses Prestige's invoice |
| 5 | `[TEAM]` | Re-baseline status.csv per TA1, including 049, 120, 139 and 141 (F-2) | tracker | Register rebuilt; no event cites a deleted file |
| 6 | `[EV-009]` | After Bijay picks Journal or CN: the tax code for a financial note (NON-GST / EXEMPT / GST0, per the engine) (F-7) | engine (answer), integration | A recorded or real-engine answer posts 10,000 |
| 7 | `[EV-010]` | Require the reason on the note (F-8) | ui | No null reason reaches the engine |
| 8 | `[GAP:E19]` | Gaps table: add E19, E20, E21; set the E22–E26 states; P-rows P1, P3, lookup, credit period | engine + backend | `team/gaps.md` matches T2/T3 |
| 9 | `[TEAM]` | Wire the routes that exist: P&C create, registration type, items (`standard_cost`), series, ZERO-LUT (F-14) | integration | 29 "no place" fields are stored or read |
| 10 | `[SCREEN:Ledger]` | Fix the 2 L-04 breaches (F-15) | ui + integration | The panel lists only what is sent; the DN party is marked if dropped |
| 11 | `[EV-002]` | Scenario A with Chennai Agencies (P&C sample: a draft for Shivaprasad if missing) (F-11) | qa + backend | The test and the run use the scenario's party |
| 12 | `[TEAM]` | Tally checks V-01…V-20; fix the `sales_03`/`sales_04` README lines; capture Tally balances (F-20) | Bijay / analyst (desktop app), qa | 20 screenshots in `03_tally/ui_check/`; balances file |
| 13 | `[SCREEN:F8 Sales]` | Pop-ups at Tally's moment, the Quit and Accept boxes, credit days from the party (F-18; plan tasks 10, 11) | ui | Analyst review pass against `parity/F8_sales.md` |
| 14 | `[TEAM]` | `contracts/field_owners.md` from T3; agree the 6 double owners; re-sort `decision_box.md` and `scope.ts` (F-16, F-17) | backend | One owner per field, the disputes listed for Bijay |
| 15 | `[GAP:E25]` | A draft for Aryan: the 8 recordings to ask for | engine | Draft in `deliverables/aryan/`; Bijay sends |
| 16 | `[TEAM]` | Stale docs and names (F-19) | engine (deliverables), integration (comment), qa (screenshots) | No doc names a removed table or route |
| 17 | `[TEAM]` | Write the 3 proposed lessons; mark L-05 and L-04 broken again | tracker | `team/lessons.md` updated |
| 18 | `[EV-001]` | After 1–4: the recorded S2 chain in our app (video + `_run.md`) against Tally's 5,96,710 | qa + reviewer + tally-verifier | First events certified with evidence |
