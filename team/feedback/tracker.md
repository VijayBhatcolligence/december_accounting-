# Feedback tracker: Backend 1.1 (Aryan's engine, Shivaprasad's P&C)

One row per item; the item's file is `F-<owner>-<nn>.md` in this folder. Status: drafted / sent by Bijay / answered / fixed / retested / closed. **Bijay sends; the team never does.** Drafts for sending go to `deliverables/aryan/` and `deliverables/shivaprasad/` when Bijay asks.

| Id | Date | Owner | Event | Item | Blocks Event 001? | Status | Run on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-aryan-01 | 11-Dec-2026 | Aryan | AE-EV-001 | Invoice series starting number (420) cannot be set for the current year: 409 `series_exists`, no change route | Yes (number 0420) | drafted | `f98e5ac` |
| F-aryan-02 | 11-Dec-2026 | Aryan | AE-EV-001 set-up (later AE-EV-003) | Account keeps no tax attributes (was E21) | No | drafted | `f98e5ac` |
| F-shivaprasad-01 | 11-Dec-2026 | Shivaprasad | AE-EV-001 | Sample parties UAT Valves and Ganesh: no street, no PIN | No on 1.1 (Q-21: engine `pc` not used); information for the engine's sample | drafted · on hold (Q-21) | engine `pc` @ `f98e5ac` |
| F-shivaprasad-02 | 11-Dec-2026 | Shivaprasad | AE-EV-001 | Sample GSTINs: no registration type / status, though create requires the type | No on 1.1 (Q-21: engine `pc` not used); information for the engine's sample | drafted · on hold (Q-21) | engine `pc` @ `f98e5ac` |
| F-sec-aryan-01 | 11-Dec-2026 | Aryan | all | Security: no sign-in on 297 operations; workspace and people are free headers / text (POC state, his own note) | No | drafted | `f98e5ac` |
| F-sec-aryan-02 | 11-Dec-2026 | Aryan | all | Security: row-level security forced on 117 tables but the superuser connection skips it (31 rows of 2 workspaces seen under a wrong workspace); isolation rests on code filters alone | No | drafted | `f98e5ac` (local DB 55450) |
| F-sec-aryan-03 | 11-Dec-2026 | Aryan | all | Security: CORS allows any `role-app-*.onrender.com` origin, any method and header | No | drafted | `f98e5ac` |
| F-shivaprasad-03 | 11-Dec-2026 | Shivaprasad | AE-EV-001 | No read of our own company on hosted P&C `main` (12 fields); branch `5919884` operated-parties would cover 11 (no registration type) | Yes | drafted | P&C repo `9f9e1a6` + all branches; hosted `/healthz` 200 |
| F-shivaprasad-04 | 11-Dec-2026 | Shivaprasad | AE-EV-001 | No customer list and no party read on a date (16 fields + pick list) | Yes | drafted | same |
| F-shivaprasad-05 | 11-Dec-2026 | Shivaprasad | AE-EV-001 (later) | Contact points, fax, alias, ship-to (7 fields, empty in Event 001) | No | drafted | same |
