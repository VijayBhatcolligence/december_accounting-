# Daily notes and progress log

One note per working day: `YYYY-MM-DD.md`. Start it in the morning with `python tools/daily.py`: it fills the numbers from the event register. Write the plan at the top and the achievements as they happen. Close it in the evening with what was shown at 6:30 pm and the plan for tomorrow. Template: [_template.md](_template.md).

**How to keep it:**
- **Achieved** means done with proof: a test, a run log, a screenshot or a file. Anything without proof goes under "Not done" or "Plan".
- Every row in the log below links to that day's note.
- Meetings go in [00_goal/meetings/](../00_goal/meetings/) and are linked from the note of that day.

## Progress log

| Day | Certified | In progress | Headline achievement | Meeting |
|---|---:|---:|---|---|
| [01-Dec-2026](2026-12-01.md) | 0/149 | 0 | Repo, goal, event register and checker set up. First Tally maker app: specimen A1 invoice end to end. Scenario switched to the Sales UAT (Ganesh Engineering); full run recorded in TallyPrime | [engine and Tally maker](../00_goal/meetings/2026-12-01_engine_and_tally_maker.md) |
| [02-Dec-2026](2026-12-02.md) | 0/149 | 10 | Whole Ganesh scenario in our app, field by field, with the same books as Tally (TB 5,96,710). Backend explainer, step 0 (no fact stored twice), Chart of Accounts, P&L, demo script. Approach accepted | [requirements approach](../00_goal/meetings/2026-12-02_engine_requirements_approach.md) |
| [03-Dec-2026](2026-12-03.md) | 0/149 | 10 | **Event 001 sent to Aryan**: real TallyPrime run (SI/26-27/0420) = his expected entry; every field mapped to his facts and to Tally's and our app's screens; our app closed 5 gaps found against Tally (migration 0010, tests 35/35). Shared repo on GitHub | – |
| [04-Dec-2026](2026-12-04.md) | 0/149 | 10 | Event 001 for P&C: read the POC channel (what Shivaprasad agreed with Aryan); Aryan's folder aligned to the shared sample data; P&C note drafted for Shivaprasad (to review) | – |
| [07-Dec-2026](2026-12-07.md) | 0/149 | 10 | Event 001 by screen: every Tally field given one owner (engine 69, P&C 35, decision 116); files sent to Aryan and Shivaprasad on Cliq (12:16). App trimmed to Event 001; many companies as in Tally; live "what this screen sends" | [team: migration, P&C needs, engine doors](../00_goal/meetings/2026-12-07_team_migration_pnc_engine.md) |
| [08-Dec-2026](2026-12-08.md) | 0/149 | 10 | Our app wired to Aryan's engine and P&C (test double from his answers); gap report of 108 fields by screen; moved to his new engine the same evening (billing documents, no app_extras): 43 wired, 20 to wire, gaps 52 → 45; tests 67/67 | [Odoo demo; drafts, maker-checker, inventory](../00_goal/meetings/2026-12-08_odoo_demo_drafts_maker_checker.md) |
