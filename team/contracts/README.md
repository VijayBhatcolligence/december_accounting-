# Contracts

| File | What | Owner | State |
| --- | --- | --- | --- |
| `A_engine.md` | Connection A: every engine route our server calls, with the body we send and the answer, from `04_engine/tools/er_page/be_flow.json` | integration | to write (plan task 8) |
| `B_backend.md` | Connection B: every P&C route we call and what we read | backend, then integration | to write (plan task 8) |
| `field_owners.md` | Every counted field (176 on 10-Dec) → its one owner, its API, its state | backend | to write (plan task 3) |
| `field_routing.md` | Backend 1.1, Event 001: 113 fields → engine (78) or P&C (35), with the call, the state and the evidence (engine `f98e5ac`; hosted P&C unverified, Q-10) | external | draft until Bijay agrees (task #12, 11-Dec) |
| `backend_switch.md` | The app's `BACKEND` switch (1.1 external / 1.2 own): the setting, one screen API, two adapters, Not saved per backend, the badge, no copying, build steps S0–S8, the routing map's use | integration | draft for backend review and Bijay's QC-1…QC-3 (task #14, 11-Dec) |

Until they exist, the sources are `app/server/src/engine/client.ts` (the calls), `04_engine/er/accounting_core_er.html` (tables and routes) and the gap report doc.
