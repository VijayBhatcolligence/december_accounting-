# Aikyat Accounting: the Tally-shaped maker

A Tally-identical accounting app built on the shared **Aikyat core**, used to prove that the core records every business event correctly. Each event is checked against **real TallyPrime**: same transactions in, same reports out.

**Owner:** Bijay (sole developer) · **Started:** 01-Dec-2026 · **Review:** every day, 6:30 pm

## Where we are

See the newest note in [`daily/`](daily/) and the scoreboard [`02_events/event_register.md`](02_events/event_register.md).

## Start here

| Read | Why |
| --- | --- |
| [00_goal/goal.md](00_goal/goal.md) | What we build, why, and what "done" means |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Core vs the Tally layer; how verification works |
| [02_events/event_register.md](02_events/event_register.md) | The scoreboard: 149 events and their status |
| [CLAUDE.md](CLAUDE.md) | The rules every agent (and person) follows here |
| [01_framework/framework.md](01_framework/framework.md) | The longer reasoning behind the architecture |
| [01_framework/events_and_setup.md](01_framework/events_and_setup.md) | How setup (company, ledgers, party …) counts toward an event |
| [03_tally/walkthroughs/](03_tally/walkthroughs/) | The same document in real Tally and in ours: today's demo scripts |

## The folders

| Folder | Holds | Who edits |
| --- | --- | --- |
| [00_goal/](00_goal/) | The goal, meeting notes (summary + raw transcript) | Us |
| [01_framework/](01_framework/) | Framework and the decision log | Us |
| [02_events/](02_events/) | **The measure.** The CA's event library, our status per event, answer keys, the completeness map | `status.csv` via `tools/events.py`; the library never |
| [03_tally/](03_tally/) | How real Tally behaves, and how each Tally concept maps to the core | Us |
| [04_engine/](04_engine/) | The core as built so far: schema, ER pages, walkthroughs, tracker | Us |
| [05_verification/](05_verification/) | Scenarios, runs against real Tally, comparison reports (the evidence) | Tools |
| [06_gaps/](06_gaps/) | What the core can't do yet: one ticket per gap | Us |
| [07_ux/](07_ux/) | UI designs and the screen formulas | Us |
| [reference/](reference/) | Material shared with us by others. **Never edited** | Nobody |
| [docs/parties_contacts/](docs/parties_contacts/) | P&C's schema, model and proposals, verbatim from their repo (`main` @ `9f9e1a6`, read 07-Dec), including the draft "Branches are parties" (PR #57, merged as a draft, not in the model). Start with `00_pnc_what_we_have.md` | Copied, never edited (README ours) |
| [deliverables/](deliverables/) | What we hand to others. `aryan/event-001/` is laid out exactly as the engine owner asked (03-Dec); `aryan/CHECKLIST.md` tracks every ask. `shivaprasad/event-001/` lists what the Tally maker needs from P&C for Event 001 (04-Dec). Four folders only: `aryan/` (engine), `shivaprasad/` (P&C), `decision/` (the fields that don't go to core, with the reason, and the owners to decide), `presentations/`. Each owner's `event-001/what_we_need_by_screen.md` says, screen by screen, what we need from them (07-Dec) | Us |
| [daily/](daily/) | One note per day (plan, achieved with proof, not done) and the progress log, one line per day: [daily/README.md](daily/README.md) | `tools/daily.py` + us |
| [tools/](tools/) | Scripts: register, daily note, Tally client, comparison, completeness map | Us |
| [team/](team/) | **The agent team** (TALLY_Accounting, from 10-Dec): lead playbook, plan, lessons, gaps, task results, reports A/B/C, contracts, Tally parity checklists, the live board (`node team/board/serve.js`). Start at `team/README.md` | The team + us |
| [external/](external/README.md) | Local clones of Aryan's engine (`accounting-anchor`) and Shivaprasad's P&C (forge `main`), run on their own database (PostgreSQL 55450). We run and test them; never edit, commit or push. Repo, commit, start / stop and ports in `external/README.md` | The external analyst (clones: never edited) |
| [backend_own/](backend_own/README.md) | Backend 1.2: our own backend, restored from git `e296eb6`; database `tally_own` on PostgreSQL 55441. See `backend_own/README.md` | own-backend |
| [team/tally_research/](team/tally_research/) | Track A: how real TallyPrime behaves, per event (tracker + checklists, each point with how it is known or "unverified"), from 11-Dec | analyst |
| [team/events/](team/events/) | Per-event working files of the team, e.g. `AE-EV-001/` parity and accounting | analyst |
| [app/](app/) | **The Tally maker app**: server (modular monolith) + screens. S1 works end to end | Us |
| `.claude/` | Skills and agents for Claude working in this repo | Us |

## The daily loop

```bash
python tools/daily.py                       # start today's note with fresh numbers
# build: take the next event in 02_events/event_register.md to "posts", then verify it
python tools/tally/tally_client.py post 05_verification/scenarios/AE-EV-001.json
python tools/tally/tally_client.py balances --out 05_verification/runs/tally_tb.json
python tools/compare.py 05_verification/runs/tally_tb.json 05_verification/runs/ours_tb.json --event AE-EV-001
python tools/events.py --set AE-EV-001 certified --evidence 05_verification/runs/2026-12-03_AE-EV-001.md
```

Needs Python 3.10+ and `pip install openpyxl`. The Tally client runs on the PC with TallyPrime.

## Conventions

- Dates are written `01-Dec-2026`; files use `2026-12-01`.
- IDs: events `AE-EV-001` (the CA's), milestones `M0`–`M8`, gaps `GAP-001`, decisions `FW-D1` / `M-D1` / `D-1`.
- Links are plain relative Markdown, so they work on GitHub and in Obsidian (open this folder as a vault).
- When sources disagree: the CA's library wins on accounting; real Tally wins on how the app behaves; `reference/` wins over our notes about it.

## What is not in git (kept on Bijay's PC only)

The shared repository has the app, our documents, the verification runs, the gaps, the daily notes and what we send
(`deliverables/aryan/event-001/`). These stay on this PC (`.gitignore`), so links to them from shared files open only here:

| Not shared | Why |
|---|---|
| `reference/` | Material others gave us (Aryan, Swasthik, the CA library): theirs to share |
| `00_goal/meetings/*_transcript_raw.txt` | Raw transcripts: people's own words. The written-up meeting notes are shared |
| `03_tally/fields/frames/`, `*.tar`, `*.mp4` | Working copies of the Tally videos (110 MB of frames, 1-2 GB videos); kept in OneDrive |
| `deliverables/aryan/CHECKLIST.md` | Our own working list |
| `CLAUDE.md`, `_claude/` (agents, skills, hooks, settings; copied to `.claude/` by `team\tools\install_claude.cmd`), `.obsidian/` | Personal tools |
| `_to_delete/`, `02_events/archive/` | Old or moved-aside copies |
| `external/` (except its README) | Clones of the engine and P&C repos: theirs, 1.7 GB |
| `team/results/**/engine_openapi_*.json`, `smoke_out*.json`, `*replay_*.json` | Raw engine dumps: a copy of Aryan's API (theirs) and full replay outputs, regenerable; the `T*.md` results quote what matters |
