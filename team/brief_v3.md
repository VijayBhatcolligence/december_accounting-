# TALLY_Accounting · Brief v3 (11-Dec-2026)

This brief **replaces brief v2** where they differ and keeps everything else (agents, gate, board, rules). Every agent reads it before each task. Source: Bijay's instructions of 11-Dec-2026 (architecture correction, event research, execution order) plus his clarification the same afternoon.

## 1. What we are building

**One application, two separate backends, a switch.**

| | Backend 1.1 (external) | Backend 1.2 (ours) |
| --- | --- | --- |
| What | **Aryan's accounting engine** + **Shivaprasad's P&C API**, treated as one backend | Our own complete backend: Core Accounting, P&C, Sales, Purchase, Inventory, own tables, own API |
| Where | Engine: cloned, run **locally** (http://127.0.0.1:8000, database on port 55450). P&C: **hosted by Shivaprasad**; we call his API | `backend_own/`, database `tally_own` on port 55441 |
| Ours to change? | **No.** We run, test, report gaps; they fix | **Yes.** We design, build, test |
| Field routing | Each field goes to the engine **or** the hosted P&C (`team/contracts/field_routing.md`) | All fields in our own tables |

- "Connect to our backend" → the app works fully on Backend 1.2. "Connect to Aryan's backend + Shivaprasad's API" → the app works on Backend 1.1, as far as they provide it. Bijay switches; the screen shows which one is active; switching never copies data.
- **Shivaprasad's local forge clone is reference only.** Its local service (port 8001) and local database `pnc_forge` are not part of anything. The hosted P&C API is.
- The hosted P&C address and access: Bijay puts them in `external/.env` (git-ignored). No agent signs in or types a credential. If missing → question card.
- The engine also has its own `pc` schema and `/parties-and-contacts/...` routes. Which party fields our app takes from the engine and which from Shivaprasad's hosted API is decided **field by field** in the routing map, agreed by Bijay. Until agreed: test and report both, change nothing.

## 2. Backend 1.2: strong core, designed before built

- **Everything that changes the books is changed by Core Accounting only** (ledgers, journal lines, balances, bill-wise, periods, posting rules). Sales, Purchase, Inventory ask Core to post.
- **Party data is kept separate** (P&C). The party's ledger is an accounting record in Core that links to the P&C party. Debtor and creditor accounts separate, or one party-account model: Agent 4 decides by design note.
- Tables may be **re-arranged** (rev 19 is a start, not a constraint), with proper logic, scale and future growth.
- **Study 2–3 open-source accounting models first** (Odoo, ERPNext, and one of Apache OFBiz / Tryton / Frappe Books): learn the design, never copy code. Compare with Tally and Aryan's engine.
- Each decision = `backend_own/design/NNN_<topic>.md` (problem, options with evidence, choice, why, later cost, migration impact) → question card → **no migration before Bijay approves**.
- Non-negotiables: debits = credits enforced in the database; posted lines never edited (reversal instead); company isolation everywhere; exact decimals with currency; audit fields.
- Goal: **support every Tally feature**, event by event. Do not wait for Backend 1.1 fixes.

## 3. Two tracks, kept apart

- **Track A, Tally behaviour research** (analyst; `team/tally_research/`): screens, fields, options, configuration, accounting treatment, supported/unsupported scenarios, edge cases, evidence. Each point says how it is known: Tally screen / Tally documentation / accounting check / project document. Not seen in Tally → **unverified**, with what to check. Only the analyst drives Tally, from the Claude desktop app, quitting without saving.
- **Track B, our application**: requirements, screens and fields, APIs, engine needs, Backend 1.2, tests. Built from Track A, never from assumption.

## 4. Event by event: 12 steps, one event finished before the next

1 understand the business event → 2 research Tally → 3 all relevant scenarios → 4 screens and fields → 5 accounting treatments → 6 backend APIs and data → 7 test Backend 1.1 → 8 external gaps → 9 complete Backend 1.2 → 10 complete UI and integration → 11 independent and end-to-end tests → 12 reports, event complete.

- **Field gap report** (Backend 1.1), one file per item: event id and name; screen; user action; field; why required; mandatory or optional; data type and behaviour; current API response; what is missing; expected correction; evidence. To Aryan (engine) or Shivaprasad (P&C) by who owns the field.
- No gap after a cycle → the report says: **"No new gaps identified. Tested functionality is working as expected for the scenarios covered."** Never invent an issue.
- An event is complete only when its agreed scenarios and edge cases pass, not just the main one.

## 5. Scenarios (from the event library; verify before final)

| | Event | Data | Expected |
| --- | --- | --- | --- |
| A Inter-state sale | AE-EV-002 | Chennai Agencies, Tamil Nadu (33), 4,00,000 + IGST 18% | Dr Chennai Agencies 4,72,000 / Cr Sales – Domestic 4,00,000 / Cr Output IGST 72,000. IGST from place of supply; e-way bill Part A/B; balances and tax reports |
| B AMC with TDS | AE-EV-003, AE-EV-069 | Prestige Facilities, October AMC 60,000 + GST 18%, TDS 2% | Invoice: Dr 70,800 / Cr Service Income – AMC 60,000 / CGST 5,400 / SGST 5,400. Receipt: Dr HDFC Bank 69,600 / Dr TDS Receivable 1,200 / Cr Prestige 70,800. No delivery; service period captured; 26AS/AIS reconciliation later |
| C Export under LUT | AE-EV-006, AE-EV-080 | ABC Inc. USA, USD 10,000 at 83.50, received at 84.10 | Invoice: Dr ABC Inc. 8,35,000 / Cr Sales – Export 8,35,000. Receipt: Dr HDFC Bank 8,41,000 / Cr ABC Inc. 8,35,000 / Cr Exchange Gain 6,000. Invoice in USD; LUT and shipping bill; rate from a configured source; GSTR-1 6A |
| D Cash sale at counter | AE-EV-007 | Walk-in, spares 20,000 + GST 18% | Dr Cash 23,600 / Cr Sales – Domestic 20,000 / CGST 1,800 / SGST 1,800. Counter workflow; summary voucher per counter per day?; ₹2,00,000 cash limit; B2C in GSTR-1 |

Never silently change a source figure. Variations only where relevant to the event (party, GST treatment, intra/inter-state, cash/bank, part payment, advance, return, several ledgers, stock impact, configuration).

## 6. Knowledge: meetings and the shared accounting documents

- Bijay drops meeting transcripts into `team/meetings/<yyyy-mm-dd>_<name>/transcript.txt` (git-ignored) and tells the lead. The lead runs **knowledge-keeper** (a helper started fresh, not a standing teammate) → `digest.md` + `team/knowledge.md`.
- Same for Aryan's `docs/accounting-anchor/` (start: `recordings/2026-12-08/GMT20261208-070230_Recording.transcript.vtt`), on every new engine head.
- Every point is classed **Confirmed / Proposed / Discussed / Open / Superseded**. A discussion never becomes a rule without confirmation. Sources are linked, never copied or rewritten.
- Every agent reads `team/knowledge.md` before each task.

## 7. Security

**security-reviewer** (helper, once per phase and before an event is complete): authentication and authorization, database access, sensitive data, input validation, API exposure, secrets, logging and errors, company isolation, access between modules. `team/security/tracker.md` + report 6. Ours: fix when safe and agreed. Backend 1.1: risk + evidence + recommended correction as a draft for the owner. `npm audit` findings in `backend_own/`: assessed here; an upgrade that may break behaviour is a question for Bijay.

## 8. Feedback to Aryan and Shivaprasad

After each relevant test cycle: gap report drafts in `deliverables/aryan/` and `deliverables/shivaprasad/`, tracker `team/feedback/tracker.md` (drafted / sent by Bijay / answered / fixed / retested / closed). **Bijay sends; the team never posts to Cliq or messages anyone.** Retest when they push.

## 9. Six reports

`team/reports/1_aryan_engine.md`, `2_shivaprasad_pnc.md`, `3_own_backend.md`, `4_ui_parity.md`, `5_integrated.md`, `6_security.md`. Each row: scope, event/scenario, expected, actual, pass/fail, evidence, missing field/function, action, owner, resolution status.

## 10. Execution order now (before the next event)

| Phase | Work | Owner | Stop point |
| --- | --- | --- | --- |
| 1 Correct the environment | Stop the local forge P&C (port 8001). Prove `pnc_forge` is used by nothing else → question card to remove it (remove only after Bijay's yes). Keep the forge clone as read-only reference. Re-check the engine (8000) and its P&C routes. Ask Bijay for the hosted P&C address and access. Update `external/README.md`, `team/decisions.md`, the team update, the two hosted docs (plan doc and gap report: drafts of the change for Claude/Bijay to apply). | external | Report + question cards |
| 2 Knowledge | knowledge-keeper on `docs/accounting-anchor/` and the 08-Dec recording → `team/knowledge.md`; list outdated assumptions | lead + knowledge-keeper | `team/knowledge.md` |
| 3 Tally research set-up | `team/tally_research/tracker.md`; what needs Tally, what docs can settle; Event 001 research checklist; unverified marked | analyst | Checklist |
| 4 Backend and app analysis | Backend 1.1: routing map, calls, gaps (engine + hosted P&C). Backend 1.2: open-source study + design notes (party ledger first). App: the BACKEND switch design. UI screen gaps. Security review of both. Separate reports. | external, own, integration, ui, security-reviewer | Reports + design notes as question cards |
| 5 Event plan | First event (Event 001): main scenario and variations; expected UI, backend and accounting; test criteria on both backends | lead with all | **Present for Bijay's approval. Build nothing before.** |

Up to 5 teammates at a time; helpers (knowledge-keeper, security-reviewer, tally-verifier) are started when needed and finish.

## 11. Three responsibilities, always

1. **Understand Tally** (Track A).
2. **Evaluate Backend 1.1** (Aryan's engine + Shivaprasad's hosted P&C): integrate, find gaps, give feedback.
3. **Own Backend 1.2**: complete, independent, strong.

## 12. Rules that still hold (from before)

- Accuracy first: never invent a Tally behaviour, a number or a law; say "unverified".
- Never change Aryan's or Shivaprasad's code, or P&C; never sign in or type credentials.
- Nothing deleted without Bijay's yes; nothing committed or pushed without his ask.
- Nothing sent to Aryan, Shivaprasad or Cliq; drafts only.
- Our internal P&C tables are not shared officially.
- `deliverables/` keeps four folders: aryan, shivaprasad, decision, presentations.
- Follow TallyPrime; keyboard-first, Tally feel (not a pixel copy).
- Tally: XML port read only; never post; quit vouchers without saving; only the analyst drives Tally.
- A task is done with `team/results/T<id>.md` (a `Result:` line) and, for events and screens, a passing review.
- Questions for Bijay go to `team/questions.json`; read answered ones before each step; close with `done` and `closedAt`.
- Daily note and progress log kept current.
