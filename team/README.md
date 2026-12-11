# team: the TALLY_Accounting agent team

Eight Claude Code teammates and a lead build the Tally maker together, one event at a time, against Swasthik's event library (149 events). This folder is the team's shared source of truth: plan, lessons, gaps, results, reports, contracts and the live board.

The way we feed Aryan (engine) and Shivaprasad (P&C) does not change: teammates draft in `deliverables/aryan/` and `deliverables/shivaprasad/`; **Bijay reads and sends**.

## Start the team (on Bijay's PC)

0. **Once:** double-click `team\tools\install_claude.cmd`. It copies the agents, hooks and settings from `_claude\` into `.claude\`, which is where Claude Code reads them (our tools cannot write into `.claude\` directly). Run it again after any change in `_claude\`.
1. Claude Code 2.1 or later, in a terminal: `cd C:\Users\bijay\OneDrive\Desktop\role_wise_procure_to_pay\december_start` then `claude`.
   Agent teams are switched on by `.claude/settings.json` (`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`). They are experimental: see "Limits".
2. Trust the folder when Claude Code asks (it needs that to load `.claude/agents/`).
3. In a second terminal, start the board: `node team/board/serve.js`, then open http://localhost:5190.
4. Tell the lead, for example:
   > Read team/LEAD.md and team/plan.md. You are the lead of the TALLY_Accounting team. Start wave 1: spawn teammates named tracker (tally-tracker), analyst (tally-analyst), engine (engine-liaison) and backend (backend-architect). Create the wave 1 tasks from team/plan.md and assign them.
5. Watch the board; talk to any teammate from the agent panel (arrow keys, Enter). Shut a wave down by name before starting the next.

## Who is who

| # | Teammate name → agent type (`_claude/agents/`, installed to `.claude/agents/`) | Owns (may write) |
| --- | --- | --- |
| 0 | lead (the session you start; playbook [LEAD.md](LEAD.md)) | `team/plan.md`, `team/decisions.md` |
| 1 | analyst → `tally-analyst` | `03_tally/`, `team/parity/` |
| 2 | ui → `tally-ui` | `app/web/` |
| 3 | engine → `engine-liaison` | `04_engine/`, drafts in `deliverables/aryan/`, E-rows of `gaps.md` |
| 4 | backend → `backend-architect` | `team/contracts/B_backend.md`, `field_owners.md`, drafts in `deliverables/shivaprasad/` and `deliverables/decision/`, P-rows of `gaps.md` |
| 5 | integration → `integration` | `app/server/src/`, `app/server/test/fake_engine.ts`, `team/contracts/A_engine.md` |
| 6 | qa → `qa` | `app/server/test/` (not the double), `app/web/e2e/`, `05_verification/runs/`, `team/reports/` |
| 7 | reviewer → `accounting-reviewer` | review lines and lessons only |
| 8 | tracker → `tally-tracker` | `team/lessons.md`, `team/reports/daily.md`, `02_events/status.csv` (via `tools/events.py`) |

The two older agents stay: `tally-researcher` (finds Tally help pages; the analyst can use it) and `tally-verifier` (independent certification check; the reviewer asks for it).

## Files here

| File | What | Who writes |
| --- | --- | --- |
| [LEAD.md](LEAD.md) | The lead's playbook: waves, task tags, the gate, the never-list | Bijay |
| [plan.md](plan.md) | Tasks by wave, with what each waits on | lead |
| [decisions.md](decisions.md) | Team decisions, dated | lead |
| [lessons.md](lessons.md) | What failed and the rule that prevents it; read before every task | tracker, reviewers |
| [gaps.md](gaps.md) | Open gaps by owner (E = engine, P = P&C) | engine, backend, tracker |
| `results/T<id>.md` | One file per finished task: Result line, points, review lines | the teammate, then its reviewer |
| `reports/` | Report A (engine), B (backend), C (integrated), daily | qa, tracker |
| `contracts/` | Connection A, Connection B, field owners | integration, backend |
| `parity/` | Tally checklist per screen | analyst |
| `log.jsonl` | One line per task created, completed, blocked, idle (written by the hook `_claude/hooks/team-hook.js`) | hooks |
| `board/` | The live board (`node team/board/serve.js`) | — |
| `events_index.json` | The 149 events (id, area, name) from the library, for the board; rebuild with `python team/tools/events_index.py` | — |

## The rules the hooks enforce

- **Task tags.** A team task starts with `[EV-nnn]`, `[SCREEN:name]`, `[GAP:Exx]` or `[TEAM]`. Otherwise `TaskCreated` refuses it.
- **Done means written and reviewed.** `TaskCompleted` refuses until `team/results/T<id>.md` has a `Result:` line; `[EV-…]` and `[SCREEN:…]` tasks also need a last line `Review: pass by <reviewer>`.
- Gates apply only inside a team; Bijay's ordinary sessions are not affected.

## Limits (from the Claude Code docs, 10-Dec-2026)

Experimental. `/resume` does not bring back in-process teammates; task status can lag (nudge the teammate or mark it by hand); one team per session; teammates cannot start teammates; cost grows with each teammate, so at most 5 at a time. `_claude/` and `.claude/` are not in git (personal tools): copy `_claude/` to another PC and run the installer there.
