# external/: Backend 1.1 (Aryan's engine, run locally + Shivaprasad's hosted P&C API)

Backend 1.1. **Theirs.** We run, test and report; we never edit, commit or push. Gaps go to `team/feedback/` (drafts; Bijay sends).
Standing rule (Bijay, 11-Dec-2026): always take the **latest head**, and record the commit run. Architecture: `team/brief_v3.md` §1.

## What is part of Backend 1.1 and what is not (brief v3, 11-Dec-2026)

| Piece | Part of Backend 1.1? | Where |
| --- | --- | --- |
| Aryan's engine (`aikyat-business-engine-poc`, branch `accounting-anchor`) | **Yes**, run locally | http://127.0.0.1:8000, database `aikyat_engine` on 55450 |
| The engine's own P&C (schema `pc` inside the engine, routes `/parties-and-contacts/...`) | Yes, as part of the engine | Same as the engine. Which party fields we take from here: `team/contracts/field_routing.md` (field by field, agreed by Bijay) |
| **Shivaprasad's hosted P&C API** | **Yes**: Backend 1.1's P&C | `external/.env` (git-ignored, address only): `PNC_BASE_URL=https://parties-contacts.aikyat.com` (production), `PNC_STAGING_BASE_URL=https://parties-contacts.staging.aikyat.com`; found in the forge repo (`aikyat.product.yaml:90-93`, `deployments/*/origins/*.origin-contract.json:9`), Q-10 answered 11-Dec. `/healthz` 200 on both. **At `9f9e1a6` it serves no party routes**: only `/healthz` and `/api/v1/workspaces/{id}/people` (shared read token, `Authorization: Bearer`, from Bijay). No agent signs in or types a credential |
| The forge clone `aikyat-parties-contacts/` | **No: read-only reference** (its model, migrations, docs) | Its local service (port 8001) is **not started**; its local database `pnc_forge` and role `aikyat_parties_contacts_api_runtime` were **removed 11-Dec-2026** (Q-20, Bijay; proof in `team/results/T9.md`). If ever needed, rebuild them from the clone's migrations (`python -m parties_contacts.migrate` in `runtime/aikyat-parties-contacts-runtime`, on a new database) |

| Clone | Repo | Branch | Commit run | Date of commit | Cloned |
| --- | --- | --- | --- | --- | --- |
| `aikyat-business-engine-poc/` | github.com/foundry-erp/aikyat-business-engine-poc (private) | `accounting-anchor` | `f98e5ac` (PR #110, J-030 correct-entry checks, migration `acct_0059`) | 11-Dec-2026 08:43 UTC | 11-Dec-2026 (pulled 11-Dec, was `de8fe75`) |
| `aikyat-parties-contacts/` (reference only) | forge.aikyat.com/aikyat/aikyat-parties-contacts | `main` | `9f9e1a6` (PR #59) | 03-Dec-2026 | 11-Dec-2026 |

The engine's P&C routes at `f98e5ac` (5): `GET /parties-and-contacts/own-companies`, `GET /parties-and-contacts/parties` (`on`, `relationship`, `with_party_id`, `search`), `GET /parties-and-contacts/parties/{party_id}`, `POST /parties-and-contacts/parties`, `POST /parties-and-contacts/parties/{party_id}/source-keys`. Header `X-Workspace-Id: sales-uat`.

## Ports and databases (this PC only, localhost)

| What | Where |
| --- | --- |
| PostgreSQL 18 cluster (ours, private) | `%LOCALAPPDATA%\aikyat-external\pgdata`, port **55450**, user `postgres`, trust auth, localhost only. Log `%LOCALAPPDATA%\aikyat-external\postgres.log` |
| Engine database (the one :8000 uses) | `aikyat_engine` (alembic head `acct_0059`; holds the smoke runs' writes) |
| Engine database, clean replay of `f98e5ac` | `aikyat_engine_f98e5ac` (created 11-Dec for T9; holds two replays' writes; not used by :8000) |
| Engine database, be_flow re-recording at `f98e5ac` | `aikyat_engine_f98e5ac_t22` (created 11-Dec for T22 by integration; one be_flow replay + the T22 supplement on :8010, then :8010 stopped; not used by :8000). Recording: `app/server/test/fixtures/be_flow_f98e5ac.json` (119 / 122 same as 47ab7f3) and `engine_extra_f98e5ac.json` |
| Forge P&C database | **Removed 11-Dec-2026** (Q-20). Rebuild from the forge migrations if ever needed |
| Engine API | http://127.0.0.1:8000 (`/docs`). Log `%LOCALAPPDATA%\aikyat-external\engine.log` |
| Hosted P&C API | `PNC_BASE_URL` in `external/.env`: https://parties-contacts.aikyat.com (staging: https://parties-contacts.staging.aikyat.com) |

Not used: port 8001 (forge P&C, stopped), port 5432 (the Windows service `postgresql-x64-18`), `%LOCALAPPDATA%\aikyat-ae`, `aikyat-tally`, `operations.env`.

## Start (Git Bash)

```bash
PG="/c/Program Files/PostgreSQL/18/bin"; D="$LOCALAPPDATA/aikyat-external"
"$PG/pg_ctl.exe" -D "$D/pgdata" -l "$D/postgres.log" start          # database

cd external/aikyat-business-engine-poc                                  # engine (.env points at 55450)
DATABASE_URL=postgresql://postgres@localhost:55450/aikyat_engine \
  .venv/Scripts/python.exe -m uvicorn backend.entrypoints.api.main:app --host 127.0.0.1 --port 8000
```

The forge P&C is **not started** (reference only). Its database was removed 11-Dec; to read the reference again, first create a new database and run its migrations, then:
`AIKYAT_PARTIES_CONTACTS_RUNTIME_DATABASE_URL=postgresql://postgres@localhost:55450/<new database> .venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8001 --workers 1` (in `runtime/aikyat-parties-contacts-runtime`).

## Stop

Ctrl+C in the uvicorn window (or end its `python.exe`), then `"$PG/pg_ctl.exe" -D "$D/pgdata" stop`.

## Take the latest and rebuild (each new head)

```bash
cd external/aikyat-business-engine-poc
GH_TOKEN=$(gh auth token --user VijayBhatcolligence) git -c credential.helper= -c 'credential.helper=!gh auth git-credential' pull --ff-only
uv pip install --python .venv/Scripts/python.exe -r requirements-dev.txt      # only if requirements changed
DATABASE_URL=postgresql://postgres@localhost:55450/aikyat_engine .venv/Scripts/python.exe -m alembic upgrade head
DATABASE_URL=... .venv/Scripts/python.exe -m backend.reference_data.verify_parties_and_contacts   # and verify_hr_master
```

For a clean replay, do not drop a database (nothing is deleted without Bijay's yes): create a new one (`create database aikyat_engine_<commit>`), migrate it, start a second engine on a spare port (e.g. 8010), replay once, stop it.

The forge clone is reference only: `git pull` there is allowed to keep the reference current (cloned with `core.longpaths=true`); its migrations are not run.

Never switch the active gh account; never push.

## Smoke test

Replay of `04_engine/tools/er_page/be_flow.json` (122 recorded answers, 47ab7f3) over HTTP: `team/results/T1_smoke/smoke_replay.py <be_flow.json> <base_url> <out.json>`. Run it **once** per fresh database (a second run on the same database gives `source_key_reused`).
Last runs: `de8fe75` 120 / 122 (`team/results/T1.md`); `f98e5ac` 119 / 122 on a fresh database (`team/results/T9.md`).
