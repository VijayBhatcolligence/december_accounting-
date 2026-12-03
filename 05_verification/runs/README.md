# Runs: the recorded proof

Every run is two files with the same name: a **video** (`.mp4`, the whole screen, from opening the app) and a **run log** (`_run.md`, every step, value, voucher, posting, deviation and the final balances). The run log is the reference for what needs to be done; the video shows it was done.

| Date | Run | Product | Video | Log | Result |
| --- | --- | --- | --- | --- | --- |
| 1-Dec-2026 | S2 Sales UAT main scenario (Ganesh Engineering), steps 0–12 | TallyPrime (Educational) | [2026-12-01_S2_tally.mp4](2026-12-01_S2_tally.mp4) (22 min) | [2026-12-01_S2_tally_run.md](2026-12-01_S2_tally_run.md) | Pass: postings = UAT; Ganesh nil |
| next | S2, the same steps | Our app (Tally maker) | `2026-12-01_S2_our_app.mp4` | `2026-12-01_S2_our_app_run.md` | Steps 0 and 5 today; the rest flagged as gaps |

Rules:
- Same scenario, same data, same order in every product ([S2 walkthrough](../../03_tally/walkthroughs/S2_ganesh_main_scenario.md)).
- A deviation (a date, a field a product lacks) is written in the log, never hidden.
- Videos are large (1–2 GB): they stay out of git (`.gitignore`) and are shared from OneDrive.
