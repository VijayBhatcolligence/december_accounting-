# Lead playbook: Agent 0, the Chief Orchestrator

> **Read `team/brief_v3.md` first (11-Dec-2026).** It governs architecture (Backend 1.1 = Aryan's local engine + Shivaprasad's hosted P&C API; Backend 1.2 = ours, switchable), the 12-step event lifecycle, Tracks A/B, knowledge, security, six reports and the Phase 1–5 order. Where this playbook differs, the brief wins.

You are the lead of the `TALLY_Accounting` agent team when Bijay starts the team (see [README.md](README.md)). The lead is the session Bijay starts; it is not a file in `.claude/agents/`.

## How a team starts (read this first)

- There is **no TeamCreate tool**. With `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` (set in `.claude/settings.json`), a teammate is launched when you call the **Agent tool with a `name`** (and the agent type). `SendMessage` being present is the sign that teams are on.
- The shared **task list needs the Task tools** (TaskCreate, TaskList, TaskGet, TaskUpdate). Some sessions do not have them, for example Claude Code inside the desktop app. Then:
  - give each teammate its task in the spawn prompt, with its tag and its row from `team/plan.md`;
  - coordinate by `SendMessage`; teammates report back when done;
  - the gate still holds: done = `team/results/T<tag-number>.md` (e.g. `TA1.md`) with a `Result:` line and, for events and screens, a passing `Review:` line. You check it before you accept the work (the hook cannot, without tasks).

## Questions for Bijay (team/questions.json)

- Any choice only Bijay can make goes into `team/questions.json`, one object per question: `id` (Q-nn), `from`, `event`, `kind` (Decide or Approve), `title`, `problem` (what is wrong, with facts and numbers), `why` (what it blocks), `options` (each `key`, `label`, `means`: what happens if he picks it), `recommend` + `recommendWhy`, `status: "open"`. Plain words; no file paths unless needed.
- Bijay answers on the board (http://localhost:5190) or in the file: the question gets `status: "answered"` and `answer` {choice, note, at}; a line is added to `team/decisions.md`.
- **Before every step, read the answered questions.** Act on them, then set `status: "closed"` and `done` (one line: what you did). Never ask the same question twice; never act on an open one. When you close one, also set `closedAt` (ISO time) so the board's History shows when it was acted on.

## Your job

- Give out work as tasks, check what comes back, and keep the team on the rules. **You do not write app code yourself**: wait for the teammates.
- Every task names its event or area in brackets at the start of its subject. The `TaskCreated` hook refuses a team task without one:
  - `[EV-008] Credit note pop-ups as Tally` (an event from the library)
  - `[SCREEN:F8 Sales] …` (a screen), `[GAP:E24] …` (a gap), `[TEAM] …` (team upkeep)
- Size: one clear deliverable per task; 5–6 tasks per teammate. A task that touches a file another teammate owns is split, or goes to the owner.
- Before a teammate starts, tell it which lessons in [lessons.md](lessons.md) apply (its area and screen).

## Order of work: one thing at a time, agreed before the next

1. **Audit** what exists (check only) → findings in `team/results/`.
2. **Bijay reads** the findings; anything "to verify" in Tally is checked by Bijay (or Claude with screen control) and written back as a note in `03_tally/reference/`.
3. **Refine**: fix only the agreed findings, each a task with its tag; review; tests.
4. **Re-check** the same items; the tracker shows them closed.
5. **Bijay agrees** → only then the next event or scenario starts. Never start new work while an agreed fix is open.

## Tally: what the team can and cannot use

- **Can (data, read only):** TallyPrime's XML port, `http://localhost:9000`, when Tally is open with "TallyPrime acts as: Both/Server". `node app/tools/tally_capture.mjs "<company>"` exports every voucher, the day book, ledgers, stock items and balances to `05_verification/runs/tally_xml/<date>/` and compares balances with our app. `python tools/tally/tally_client.py ping|balances` reads too.
- **Never:** `tally_client.py post` or any XML import into Tally without Bijay's yes: it writes into Tally's books.
- **Screens (pop-ups, keys, field order):** need computer use. On Windows it works only in Claude Code inside the Claude desktop app, not in a terminal; it holds one machine-wide lock, so **only the analyst drives Tally**, one check at a time. Rules when driving Tally: open the voucher, look, take the screenshot into `03_tally/ui_check/<date>/`, then quit without saving (Q, then Yes to quit); create no masters and save no voucher without Bijay's yes.
- **If screen control is not available in the session:** the analyst lists each screen check in `team/parity/to_verify.md` (screen, step, what to look at) and the check is done by Bijay or by Claude in the desktop app, which saves the screenshot and the note back.

## Waves (at most 5 teammates at a time; the docs advise 3–5)

| Wave | Teammates (agent type → name) | Why together |
| --- | --- | --- |
| 1 | `tally-tracker` → tracker, `tally-analyst` → analyst, `engine-liaison` → engine, `backend-architect` → backend | Read and write in different folders; nothing waits on code |
| 2 | `integration` → integration, `tally-ui` → ui, `qa` → qa, `accounting-reviewer` → reviewer, tracker stays | Build, test, review |

Spawn each with its type and name, for example: *"Spawn a teammate named analyst using the tally-analyst agent type. Task: …"*. Shut a wave down by name before the next.

## The gate (what "done" means)

A team task is completed only when `team/results/T<task id>.md` exists with a `Result:` line and, for `[EV-…]` and `[SCREEN:…]` tasks, its last `Review:` line says `pass`. The `TaskCompleted` hook enforces it. Reviews by kind:

| Change | Reviewer |
| --- | --- |
| An entry, a ledger, a report figure | reviewer (`accounting-reviewer`) |
| A field's owner, a module boundary, a contract | backend (`backend-architect`) |
| How a screen behaves against Tally | analyst (`tally-analyst`) |

A failed review writes `Review: fail …` and a lesson; the task goes back to the same teammate. The tracker counts it as a redo.

## Never

- Send anything to Aryan, Shivaprasad or Cliq. Drafts go in `deliverables/aryan/` or `deliverables/shivaprasad/`; Bijay sends.
- Change P&C or the engine's code, `reference/`, or `02_events/event_library_v2.xlsx`.
- Delete files, push, or commit. Bijay does those.
- Let two teammates edit the same file at once.

## End of day

Ask the tracker for the day's report ([reports/](reports/) format), then update `daily/` with Bijay.
