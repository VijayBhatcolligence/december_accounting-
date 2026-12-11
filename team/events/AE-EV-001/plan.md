# AE-EV-001 · Event plan (Phase 5) · for Bijay's approval

Written by the lead, 11-Dec-2026, from the team's Phase 1–4 work and Bijay's answers Q-01…Q-28 (`team/decisions.md`). **Nothing is built until Bijay approves this plan.**

## 1. The event

| | |
| --- | --- |
| Business event | UAT Valves sells goods on credit within Karnataka: a tax invoice (F8 Sales, Item Invoice) |
| Reference data | Ganesh Engineering (29), 100 × Hydraulic Valve @ 5,000 = 5,00,000 + CGST 45,000 + SGST 45,000 = **5,90,000**, SI/26-27/0420, due 30 days |
| Tally proof held | S2 run (`05_verification/runs/2026-12-01_S2_tally_run.md`) and UAT Valves screens (`deliverables/aryan/event-001/screens/tally/`): 4 lines, TB 5,90,000 = 5,90,000 |
| Entry (periodic) | Dr Ganesh 5,90,000 (bill New Ref SI/26-27/0420, 30 days) · Cr Sales – Domestic 5,00,000 · Cr Output CGST 45,000 · Cr Output SGST 45,000 |
| Entry (perpetual, adds) | Dr Cost of Goods Sold · Cr Inventory at cost, posted by the goods movement (cost source: to set with the treatment) |

## 2. Scenarios: what Event 001 must pass

| # | Scenario | In scope | Source of the decision | Tally proof |
| --- | --- | --- | --- | --- |
| 1 | Plain item invoice, one item, one ledger (shape 1), **periodic** | **Must pass** | Q-18, Q-06 (certify the default first) | held (S2, UAT 0420) |
| 2 | Same invoice, **perpetual** (company setting) | Must pass, after 1 | Q-06: both, chosen per company | **none yet**: V-24 in a test company (Q-19) |
| 3 | 001b: against a Sales Order, part billed (60 of 100; 40 pending) | Must pass | existing variant | held (UAT SO 1 + SI/0423) |
| 4 | 001c: from a Delivery Note (10 NOS) | Must pass | existing variant | held (UAT DN 1 + SI/0424) |
| 5 | Several items, same ledger (shape 2) | **Only if** part of the agreed sales scenario | Q-18: ask Aryan and the team | none |
| 6 | Goods + a service line on another ledger / ledger per item (shape 3) | **Not added**; confirm separately | Q-18 | SI/0421 seen (goods + installation) |
| 7 | With e-invoice (IRN) | Later variant | Q-17 | none (portal login needed) |
| Edge | Credit limit exceeded; alter and cancel a saved invoice | Observed in a test company only | Q-19 (V-29, V-31) | none yet |

## 3. Expected, layer by layer

**UI (Tally layer, F8 Sales)** — from `team/reports/4_ui_parity.md` (32 rows; 23 fail, 10 of them pop-ups) and the analyst's checklist (81 points, 17 unverified):
- Party, sales ledger and item start **empty**; date top right, F2 changes it.
- Pop-ups at Tally's moment (L-03): Dispatch, Party Details (**read-only**, Q-14), Bill-wise, Additional Details, More Details, order / delivery-note pop-ups.
- "Provide GST/e-Way Bill details" above Narration, default as Tally (V-02 to confirm); Accept? and Quit? boxes; negative-stock warning.
- Due date filled from the customer's credit period (**Sales agreement**, Q-07 revised); ship-to picked from P&C addresses (Q-07).
- A badge shows the active backend; switching refreshes to Home (Q-11).

**Backend 1.1 (Aryan's engine f98e5ac + Shivaprasad's provided APIs)** — from `team/contracts/field_routing.md`:
- Engine side: Event 001 **posts live** (5,90,000 = 5,90,000) when called directly (T12). 78 engine fields: 48 work, 4 partly, 1 missing, 23 later, 2 to agree.
- Party side: under Q-21 only Shivaprasad's provided APIs count: **0 of 35 party fields served** (28 needed by Event 001). Our company would be served if his unmerged branch were deployed. → Event 001 on 1.1 is **blocked on the P&C gaps** (F-shivaprasad-03, -04) until he deploys party routes; reported, not worked around.
- Known engine gaps: series start number 420 (F-aryan-01), account GST details (F-aryan-02), due date change after posting and journal against a bill (own 003b), drafts interim (Q-27).
- 38 dispatch / e-way fields go in the engine's `details` (Q-13), marked "parked" on screen.

**Backend 1.2 (ours, `backend_own/`)** — design notes 000–004, all agreed or delegated:
- Neutral core API; Tally translation in the app's adapter (Q-12).
- Core = general ledger: control ledgers with the party on each line (Q-15); only Core writes journal lines.
- Receivables & Payables context keeps the bill, due date and settlements (003b, Q-22 delegated).
- Credit terms and Sales Order in Sales; dispatch / e-way in tables by owner (004, Q-13).
- Both stock treatments as a company setting (Q-06); drafts in Sales, never Core (Q-27).

**Accounting** — `team/events/AE-EV-001/accounting.md` (reviewed): periodic 4 lines; perpetual adds COGS / Inventory by the goods movement; our current `masters.ts` mapping (Integrate = Yes → perpetual) is wrong and is replaced by the company setting.

## 4. Build order (after approval), owners and gates

| Step | Work | Owner | Gate |
| --- | --- | --- | --- |
| 0 | Fresh proof (Q-02): run today's tests and the engine run; tracker sets status.csv only from what passes now | qa, tracker | results file |
| 1 | Tally checks: V-01…V-07, V-18, V-21…V-23, V-25…V-28, V-30 (inspect only, UAT Valves); V-24, V-29, V-31 in a **disposable test company** with backup and initial state first (Q-19); EV-008 credit note re-entered in UAT Valves (Q-04, a later event) | analyst from the desktop app | screenshots + notes in `team/tally_research/` |
| 2 | Switch S0–S1 (no behaviour change), S2 test double refreshed to f98e5ac recordings, S3 drop `issue_goods` | integration | 39 tests still pass |
| 3 | S4: first run of our app on the real engine (scenario 1) | integration + qa | `_run.md` with the engine's entry |
| 4 | Backend 1.2: build Core, R&P, Sales parts for Event 001 per notes 001–004 (migrations only after each note's approval) | own | own tests; reviewer pass on entries |
| 5 | S7 own adapter; S8 badge / Not saved marks; UI pop-ups and fixes from report 4 | integration, ui | analyst review pass |
| 6 | Security fixes agreed: bind 127.0.0.1 + HOST (Q-23), fake approver S-04 (Q-24), inspector behind DEMO (Q-26), input limits (Q-25) | integration, own | security re-check |
| 7 | Tests on both backends; certification of scenarios 1, 3, 4 on 1.2 (and on 1.1 as far as the P&C gaps allow), then 2 | qa, reviewer, tally-verifier | evidence: video + `_run.md` per scenario |
| 8 | Reports 1–6 and gap drafts updated; Bijay sends the drafts | all, tracker | Bijay |

## 5. Test criteria (Event 001 complete when)

- Each in-scope scenario: same transactions in Tally and our app give **identical ledger balances** (and Day Book lines), with the video and `_run.md` under one name (CLAUDE.md "Proof of a step").
- Both paths work: typed by hand, and filled from an event.
- On **Backend 1.2**: all in-scope scenarios pass.
- On **Backend 1.1**: engine side passes; party side either passes on Shivaprasad's APIs or every missing field is a gap report (no invented issue; "No new gaps identified…" only if true).
- Reviews: reviewer (entries), analyst (screens), security pass.

## 6. Open before or during the build

| Item | Who |
| --- | --- |
| Shapes 2 and 3 in scope? (Q-18) | Aryan and the team; Bijay sends the question |
| Shivaprasad: which build is deployed, when party routes go live | Bijay sends F-shivaprasad-03/-04 |
| Aryan: F-aryan-01, -02, security F-sec-aryan-01…03, drafts rule (Q-27), due date change, journal against a bill | Bijay sends |
| Perpetual cost source (standard cost or weighted average) | to settle with V-24 |
| `be_flow` re-recording at f98e5ac (for the test double) | external (to assign) |
| Hosted docs (plan doc, gap report): changes drafted in `team/results/T9_drafts.md` | Bijay / Claude applies |
