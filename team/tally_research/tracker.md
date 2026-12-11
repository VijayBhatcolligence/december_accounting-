# Tally research tracker (Track A)

Owner: analyst. Started 11-Dec-2026 (task #11, brief v3 §3 and §10 Phase 3). Track A finds how TallyPrime behaves;
Track B (our app) is built from it, never from assumption.

## Rules

| # | Rule |
| --- | --- |
| T1 | Every point says how it is known: **S** Tally screen · **D** Tally documentation · **A** accounting check · **P** project document · **U** unverified (with what to check) |
| T2 | Never invent a Tally behaviour. Not seen → **unverified** + a V-check in `team/parity/to_verify.md` |
| T3 | Tally documentation proves that a feature or key exists; exact words, order of pop-ups and defaults need a screen (S), because the help pages describe TallyPrime 7.x and our release is unknown (V-26) |
| T4 | Only the analyst drives Tally, from the Claude desktop app, after Bijay approves the event plan; quit without saving; the XML port is read only |
| T5 | One file per event: `team/tally_research/<event>_checklist.md`, sections A event · B configuration · C flow and keys · D fields (behaviour only) · E accounting · F scenarios · G evidence after saving |

## What needs Tally, what documentation can settle

| Question kind | Settled by | Example (Event 001) |
| --- | --- | --- |
| Does the feature / key exist? | Tally documentation | Ctrl+H change mode, Alt+C create (R-C02, R-C05) |
| Exact words, pop-up order, defaults, when a box opens | Tally screen | Accept box (V-04), GST/e-Way question default (V-02) |
| A setting's value in our company | Tally screen (look only) or the XML port | e-Way threshold (V-25), duplicate prevention (V-30) |
| Balances, vouchers, bills after saving | XML port (read only), then screen for the layout | Bills Receivable, Sales Register (V-28) |
| The entry and its ledgers | Accounting check (library, CA) + Tally Day Book | 4-line entry (R-E01) |
| Online portal (IRN, e-Way generation, GSTIN active) | **Out of reach**: needs a login; no agent signs in | R-F07 (part), R-F08, R-B07 (part) |
| A scenario that changes masters or saved books | Bijay's yes first, test company only | credit limit (V-29), cancel / alter (V-31), Integrate = No (V-24) |

## Events

12-step lifecycle (brief v3 §4): Track A owns step 2 (research Tally) and supplies steps 3–5 (scenarios, screens and
fields, accounting). Counts are rows of the event's checklist.

| Event | Checklist | Points | Known | Partly | Unverified | Out of reach / not this event | V-checks | Waiting for |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| AE-EV-001 credit sale, Karnataka (001b, 001c) | `AE-EV-001_checklist.md` (11-Dec) | 81 | 49 | 11 | 17 | 2 / 2 | V-01…V-07, V-18, V-21…V-31 (19); V-19 for 001b | Review of T11; Bijay: plan approval before screen checks; Q-06 (book type); scope of R-F05, R-F06, R-F07, R-F13, V-24, V-29, V-31 |
| AE-EV-002 inter-state (scenario A) | not started | – | – | – | – | – | V-08 | Q-05 (which customer) |
| AE-EV-003 / 069 AMC with TDS (scenario B) | not started | – | – | – | – | – | V-09, V-12 | Event 001 done first |
| AE-EV-006 / 080 export under LUT (scenario C) | not started | – | – | – | – | – | V-10 | Event 001 done first |
| AE-EV-007 cash sale (scenario D) | not started | – | – | – | – | – | V-11 | Event 001 done first |
| AE-EV-004 / 005 / 008 / 009 / 010 / 049 | not started | – | – | – | – | – | V-13…V-17, V-20 | Q-03, Q-04, Q-08 |

Existing Tally evidence for the events not started: `team/results/TA4.md` (49 screen differences, 7 vouchers) and
`03_tally/ui_check/2026-12-10/` (`sales_01`…`06`, receipt, journal).

## Open points for the lead

| # | Point | Why |
| --- | --- | --- |
| O-1 | Our TallyPrime release is not recorded (V-26) | Every D point holds only for the release its page describes |
| O-2 | The event library asks for an e-invoice with IRN; UAT Valves has e-invoicing No | Event 001's library documents cannot be fully reproduced in Tally without a company setting change and a portal login (R-F07): Bijay to scope |
| O-3 | `team/tally_research/` is a new folder | The repo `README.md` needs a line (CLAUDE.md §5); the analyst may not edit it |
| O-4 | Integrate Accounts with Inventory: the only help pages found are Tally.ERP 9 | `team/events/AE-EV-001/accounting.md` cites one as "help page"; V-24 stays open for TallyPrime |

## Log

| Date | What changed | By |
| --- | --- | --- |
| 11-Dec-2026 | Tracker started; Event 001 checklist (81 points); V-25…V-31 added to `team/parity/to_verify.md`; 9 points settled or narrowed by Tally documentation | analyst (task #11) |
| 11-Dec-2026 | Track A, step 1 scripts: `AE-EV-001_screen_scripts.md`, 24 blocks in run order (P0 backup and initial state; 16 inspect-only checks in UAT Valves + V-24a display + INS-END; TC-0, V-24b, V-31, V-29, TC-END in test company UAT Test 11Dec; EV-008 credit note deliberate save last, behind stop questions S-1, S-2) | analyst (task #21) |
| 11-Dec-2026 | Lead's runs turned into answers: UAT Valves inspect-only (14 verified) and test company UAT Test 11Dec (V-24, V-29, V-31 verified; observations only). Event 001 checklist 81 points: known 68 · partly 4 · unverified 5 (was 49 · 11 · 17); screen checks 17 verified · V-30 partly · V-25 unverified | analyst (task #21 addenda) |
| 11-Dec-2026 | EV-008 saved in UAT Valves (Credit Note 2, Sales Returns); reference state R1 (TB 21,72,600, bill 0420 5,31,000, stock (-)360) recorded in scripts §0b, to_verify, checklist G2; later UAT controls compare with R1 | analyst (task #21 addendum 3) |
