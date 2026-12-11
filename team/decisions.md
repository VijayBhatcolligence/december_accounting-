# Team decisions

Dated, newest first. Project-wide decisions still go to `01_framework/decisions.md`; this file holds how the team works.

| Date | Decision | Why | By |
| --- | --- | --- | --- |
| 11-Dec-2026 | Event 001 plan (`team/events/AE-EV-001/plan.md`) approved; build starts (steps 0–8). Migrations in `backend_own/` follow design notes 001–004 as answered | Bijay: "Approve, start build" | Bijay |
| 11-Dec-2026 | Q-25: npm audit findings accepted for now; input size limits next build; vitest upgrade as its own task; zod later | Bijay | Bijay |
| 11-Dec-2026 | Q-26: inspector route kept only behind DEMO=on (off by default), localhost only, sensitive fields masked, allow-listed tables, never LAN/VPN | Bijay | Bijay |
| 11-Dec-2026 | Q-27: drafts use Aryan's billing draft on 1.1 (flagged as interim); on 1.2 drafts live in Sales, never Core | Bijay | Bijay |
| 11-Dec-2026 | Q-28: we state the differences with the group's proposals (tally-maker-app/, shared repo, 'feel same') and change nothing; a draft for Bijay | Bijay | Bijay |
| 11-Dec-2026 | Q-07 revised: credit days and credit limit belong to the Sales agreement (not P&C), per shared model M13 and Shivaprasad's note | Bijay, after the knowledge check | Bijay |
| 11-Dec-2026 | Q-03: EV-009 cash discount supported and certified both ways: Credit Note without GST and Journal | Bijay | Bijay |
| 11-Dec-2026 | Q-08: advance kept on the control account 'Advance from customers' with the party on the line; Tally screen = Receipt with bill-wise 'Advance' | Bijay | Bijay |
| 11-Dec-2026 | Q-09: folders sent to Aryan keep their names; each README gets an 'This is AE-EV-0xx' line | Bijay | Bijay |
| 11-Dec-2026 | Q-23 (S-01/S-02): app server and backend_own bind to 127.0.0.1 by default; HOST setting for a deliberate LAN demo | Bijay | Bijay |
| 11-Dec-2026 | Q-24 (S-03/S-04): sign-in before any shared, hosted or approvals-on use; fix the fake approver record (S-04) meanwhile | Bijay | Bijay |
| 11-Dec-2026 | Q-05: Scenario A uses Chennai Agencies (Tamil Nadu, 33) | Bijay | Bijay |
| 11-Dec-2026 | Q-04: EV-008 is certified on a credit note re-entered in UAT Valves debiting Sales Returns | Bijay | Bijay |
| 11-Dec-2026 | Q-13 follow-through (delegated): Backend 1.2 dispatch / e-way fields in tables by owner (Sales, Inventory shipment, a GST-compliance context, app settings), design note 004 | own, under Bijay's Q-13 answer | own |
| 11-Dec-2026 | Knowledge from Aryan's repo (`docs/accounting-anchor/`, incl. `parties-and-contacts-engine/` and meeting recordings) is read by knowledge-keeper on every new engine head; it can affect both backends | Bijay, with Q-22 | Bijay |
| 11-Dec-2026 | Q-22: where the invoice's bill lives in Backend 1.2 is decided by own on module separation (Bijay: the party/settlement side is not 'core' by default); on 1.1 use Aryan's slot if he gives one, else a gap | Bijay's answer to Q-22 | Bijay |
| 11-Dec-2026 | Q-13: on 1.1 the 38 dispatch / e-way / print fields follow Aryan's advice ('details'); on 1.2 they get proper tables, researched, with module separation | Bijay's answer to Q-13 | Bijay |
| 11-Dec-2026 | Q-07: credit period = P&C party terms; ship-to = P&C party address picked on the invoice; Sales Order = Sales module (ours in 1.2; request to Aryan for 1.1) | Bijay's answer to Q-07 | Bijay |
| 11-Dec-2026 | Q-14: Party Details on the sales voucher are read-only for now (gap logged) | Bijay's answer to Q-14 | Bijay |
| 11-Dec-2026 | Q-21: on Backend 1.1, party data comes only from the APIs Shivaprasad has provided (his repo); what is not there is listed as a P&C gap (no fallback to the engine's own P&C copy) | Bijay's answer to Q-21 | Bijay |
| 11-Dec-2026 | Q-17: Event 001 is certified without IRN; the e-invoice (IRN) is a later variant | Bijay's answer to Q-17 | Bijay |
| 11-Dec-2026 | Q-18: Event 001 must pass shape 1 (one item, one ledger); shape 2 (several items, same ledger) only if part of the agreed scenario; shape 3 (ledger per item) confirmed separately; ask Aryan and the team to decide 2 and 3 | Bijay's answer to Q-18 | Bijay |
| 11-Dec-2026 | Q-19: V-24, V-29, V-31 may be run in a separate disposable Tally test company only (backup and initial state first; exact steps and screenshots; no other experiments); UAT Valves untouched; findings are test-company observations | Bijay's answer to Q-19 | Bijay |
| 11-Dec-2026 | Q-11: one backend switch at app level; switching refreshes the app to the Home page, which then reads and writes the switched backend (no data copied) | Bijay's answer to Q-11 | Bijay |
| 11-Dec-2026 | Q-12: Backend 1.2 offers a neutral core API; the Tally translation lives in the app's adapter, as for Aryan's engine | Bijay's answer to Q-12 | Bijay |
| 11-Dec-2026 | Q-15: Backend 1.2 party model = control ledgers in the chart, the party named on each line (customers, vendors, advances) | Bijay's answer to Q-15 | Bijay |
| 11-Dec-2026 | Q-16: bill-wise moves to Core, subject to a check of where the invoice's bill belongs (sales vs core) against the knowledge base | Bijay's answer to Q-16 | Bijay |
| 11-Dec-2026 | Q-06: stock accounting supports **both** periodic and perpetual, chosen per company (company setting); the default is the most common practice; certify the default first | Bijay's answer to Q-06 | Bijay |
| 11-Dec-2026 | Q-02: an event's status rests only on proof that works today (tests and runs re-done now), never on old evidence | Bijay's answer to Q-02 | Bijay |
| 11-Dec-2026 | Q-20: remove the unused local database `pnc_forge` and its role (the forge code stays as reference) | Bijay's answer to Q-20 | Bijay |
| 11-Dec-2026 | Q-10: the hosted P&C address is taken from Shivaprasad's repo on forge.aikyat.com (forge access as VijayBhatcolligence); no agent signs in | Bijay's answer to Q-10 | Bijay |
| 11-Dec-2026 | Backend 1.1 = Aryan's engine run locally (:8000, `aikyat_engine` on 55450) + Shivaprasad's **hosted** P&C API (address in `external/.env`). The forge P&C clone is reference only: its service (8001) stays off and its database `pnc_forge` is unused (removal waits for Bijay's yes, Q-20) | Brief v3 §1; T9 proved nothing uses `pnc_forge` | Bijay |
| 11-Dec-2026 | Backend 1.1 always runs the latest head of both repos (engine `accounting-anchor`, P&C `main`); each run records its commit; differences from the 47ab7f3 recordings are reported as "changed since" | Keep up with Aryan's and Shivaprasad's updates | Bijay |
| 11-Dec-2026 | The engine clone uses the VijayBhatcolligence token (credential helper, no account switch, never push); clones live in `external/` (git-ignored, README line); external DB = private PG 18 on 55450; ours = `tally_own` on the aikyat-tally cluster, 55441 | Repo is private; 5432 taken; nothing shared with aikyat-ae | Bijay |
| 10-Dec-2026 | The team runs as a Claude Code agent team: a lead and up to 5 teammates at a time, in waves | Claude Code docs: experimental, cost per teammate, 3–5 advised | Bijay |
| 10-Dec-2026 | Swasthik's event library (149 events) is the measure; every task names its event or area | Same measure as `02_events/` | Bijay |
| 10-Dec-2026 | Connection A = Aryan's engine, Connection B = Shivaprasad's P&C; inputs to both continue as drafts that Bijay sends | Keep today's process | Bijay |
| 10-Dec-2026 | A task is done only with a results file and, for events and screens, a passing review | Count redo and first-pass accuracy | Bijay |
| 10-Dec-2026 | `_claude/` stays the source of the agents, skills, hooks and settings; `team/tools/install_claude.cmd` copies them into `.claude/`, which Claude Code reads | Remote tools may not write `.claude/`; nothing is moved or lost | Bijay |
| 09-Dec-2026 | Our app keeps no data; a field with no home is not shown or is marked Not saved | One source of truth | Bijay |
