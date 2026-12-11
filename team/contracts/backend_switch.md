# Contract: the BACKEND switch (Backend 1.1 external / Backend 1.2 own)

Owner: integration · Task #14 (Phase 4c) · 11-Dec-2026. §12 updated the same day from the routing map (#12, engine `f98e5ac`).
**Revision 2, 11-Dec-2026 (T22, after Bijay's answers): S0–S3 BUILT.** Q-11 = a **live** switch (§2 rewritten); Q-12 = neutral core API (§5); Q-21 = party data on 1.1 only from Shivaprasad's APIs (§4); Q-23…Q-25 security (§13). Where this revision and the text below differ, this revision wins. State: for backend review (contract) and reviewer (entry-shaping: SW-F1, goods out).
Sources read: `team/brief_v3.md` §1–§2, `app/server/src/**` (routes.ts, config.ts, main.ts, app.ts, engine/client.ts, bridge/*), `app/web/src/api.ts`, `App.tsx`, `vite.config.ts`, `backend_own/src/app.ts`, `config.ts`, `modules/routes.ts`, `backend_own/ARCHITECTURE.md`, `external/README.md`, `team/reports/daily.md` (fix list 1–4), TA2, TA3, lessons L-04, L-05.

## 0. In one box

```
 Screens (app/web)  ── same /api routes, same shapes, whichever backend ──┐
                                                                         ▼
 Thin server (app/server): routes.ts → backend() picked ONCE at start from BACKEND
        │                                                     │
        ▼ BACKEND=external (1.1)                              ▼ BACKEND=own (1.2)
 adapters/external/                                    adapters/own/
   engine_client.ts  ── Connection A ──► Aryan's engine    own_client.ts ──► backend_own API
   pnc_client.ts     ── Connection B ──► hosted P&C        (tally_own, port 55441)
   routing.ts  (field → engine | pnc | none, from field_routing.md)
   bridge files (Tally words ↔ engine / P&C words)
```

- **Business answer (for Bijay / the CA):** "A switch in the app says which books the app works on: Aryan's and Shivaprasad's, or ours. Switching takes you back to the Home page; from then on everything you read and save goes to the books you switched to. A voucher you had open before the switch is never saved into the other books: the app refuses it and says so. Nothing is copied between the two. The top of the screen always says which one is open."
- **Engineer answer:** the server holds both adapters; `adapters/switch.ts` keeps the active one and a **generation id** that changes on every switch. `BACKEND=external|own` in `app/.env` is only the start value. Every `/api` answer carries `x-backend-gen`; the screens send it back; an older one → `409 BACKEND_CHANGED`. `routes.ts` calls one `Backend` interface (`adapters/types.ts`), read once at the start of each request. No shared database, no shared accounting code, no sync job.

## 1. Where the server is today (read 11-Dec-2026)

| Fact | Where | Meaning for the switch |
| --- | --- | --- |
| One backend only: the engine, with P&C **through the engine's own** `/parties-and-contacts/...` routes | `engine/client.ts` (`ownCompanies`, `parties`, `party`) | Connection A and B are mixed in one client. A P&C failure comes out as `ENGINE_*`. Must split (rule: "a failure says which side") |
| Settings: `PORT`, `ENGINE_URL`, `ENGINE_WORKSPACE`, `ENGINE_STANDIN`, `APPROVALS`, `ENGINE_ISSUE_GOODS`, `AUTO_APPROVER` | `config.ts` | No `BACKEND` yet; `ENGINE_STANDIN` starts the test double |
| 59 routes (51 written out + 4 note routes and 4 report placeholders from two loops) | `routes.ts` | These are the **screen API**: both adapters must answer them |
| 7 bridge files call `engine.*` directly | `bridge/*.ts` | Move under `adapters/external/` (S1) |
| The server works out tax and a **preview entry** (Dr/Cr lines) itself before the engine's preview | `bridge/sales.ts` `build()` (≈ lines 33–125) | Against the rule "the entry comes from the backend's preview". Finding **SW-F1**, to the reviewer |
| Integrate = Yes is mapped to `perpetual` | `bridge/masters.ts` `saveFeatures` | Known F-13; not the switch's, but it sits in adapters/external after S1 |
| `issue_goods` is still sent on a periodic book | `bridge/sales.ts:138` | Fix list 2 (S3) |
| Movement keys are new `randomUUID()` each time | `notes.ts:30`, `notesCD.ts:133` | Fix list 2 (S3) |
| The company the screen holds is an opaque id from `/api/companies` (`database` field), kept in `localStorage` `tm-company`, sent as `x-company` | `web/src/api.ts:24–49` | Works for both: external = P&C party id, own = database name. A stale id → 400 `NO_SUCH_COMPANY` → the web silently falls back to the first company (SW-F4) |
| `backend_own` serves its own `/api/*`: 71 routes; 49 of our 59 method + path pairs exist there, 10 only ours (credit-note routes, note previews, tax codes, invoices of a customer …) | `backend_own/src/modules/routes.ts` (compared by script, path parameters normalised) | Same paths do **not** prove same shapes: the web was rewritten for the thin server on 9-Dec. Shapes **unverified** |
| `backend_own` default port is **4100**, the same as our server | `backend_own/src/config.ts:25`, `app/server/src/config.ts` | They cannot both run on defaults (SW-F2) |
| `backend_own` still holds a Backend 1.1 client (`modules/engine`, `/api/engine/*`, `tally.engine_link`), off while its `ENGINE_URL` is empty | `backend_own/ARCHITECTURE.md` C-3 | Backend 1.2 must never call 1.1. Already a crossing for own (C-3) |
| `app/.env` holds `DATABASE_URL` (unused since 9-Dec) and `ENGINE_STANDIN` | `app/.env` (keys only were read) | Stale key; Bijay's file (SW-F5) |
| No hosted P&C address: `external/.env` does not exist | checked 11-Dec | Q-10 open; Connection B to the hosted API cannot be built or tested |

## 2. The switch: where it lives, how it is read

| Setting (`app/.env`) | Values | Used by | Notes |
| --- | --- | --- | --- |
| `BACKEND` | `external` \| `own` | `config.ts`, once at start | **Required** (QC-1): missing or other value → the server refuses to start with one line: `BACKEND must be external or own`. No silent default |
| `ENGINE_URL`, `ENGINE_WORKSPACE` | as today | adapters/external, Connection A | Read only when `BACKEND=external` |
| `ENGINE_STANDIN` | `on` \| `off` | adapters/external tests and demos | Allowed only with `BACKEND=external`; the mode answer says "test double" (L-05) |
| `PNC_URL`, `PNC_TOKEN` | hosted P&C | adapters/external, Connection B | Bijay writes them in `external/.env` (brief §1). The server reads **only these two keys** from that file; the token is never logged, never sent to the web, never in an error message |
| `OWN_URL` | e.g. `http://127.0.0.1:<port>` | adapters/own | backend_own must move off 4100 (SW-F2); the port is own's to choose in `backend_own/.env` |
| `APPROVALS`, `PORT` | as today | the server | Same meaning on both |

- ~~Switching = stop the server, change `BACKEND`, start again~~ **Replaced by Q-11 (Bijay, 11-Dec): a LIVE switch at app level.** Built in T22:

| Piece | Built as |
| --- | --- |
| Start value | `BACKEND` in `app/.env` (`external` default; any other value stops the server with one line). A restart starts again on it |
| The switch | `POST /api/backend/switch {to}` → the mode answer with a new `generation`; same backend = no change. `GET /api/backend` lists the two choices |
| The guard | `app.ts` preHandler → `checkGeneration()`: a request with `x-backend-gen` ≠ the current one → `409 BACKEND_CHANGED` (reads and writes; nothing reaches either backend). A **write without** the header after a switch → `409` too (until the web sends it). `/api/mode`, `/api/health`, `/api/backend*` are exempt |
| A request in flight | the adapter is read once at the start of a request (`b()` in `routes.ts`): a request never changes backend halfway |
| The screens (ui, #25) | send `x-backend-gen`; on switch or `409`: clear `tm-company`, re-read `/api/mode`, go Home, never resend (`screen_api.md` §1) |
| Company ids | each backend's own; after a switch the web clears `tm-company` and shows F3 (SW-F4); `companies[].backend` names the side |
| Proof | `test/t22_switch_s3.test.ts` "Q-11: the live switch" (4 tests): old generation refused for read and write, no header refused after a switch, zero documents reach the engine while `own` is active, switch back works |

- `ENGINE_ISSUE_GOODS` is gone (S3). New `GOODS_OUT_PERPETUAL` (off): goods out on a perpetual book waits for the cost source (§9 S3). New `HOST` (127.0.0.1), `PNC_SOURCE` (`hosted` \| `double`), `PNC_URL` (default `PNC_BASE_URL` from `external/.env`, the only key read there), `OWN_URL`, `BODY_LIMIT` (256 KB).

## 3. One screen API, two adapters

- **The contract the screens see** is `routes.ts` as it is: same paths, same bodies, same answer shapes, same error shape `{ code, message, field? }`. It is written out route by route in a later contract `team/contracts/screen_api.md` (S0) from today's code; until then `routes.ts` is the source.
- `routes.ts` keeps the zod checks of the input (they check form, not accounting) and calls `backend()`, which returns the one adapter picked at start.
- **The interface** (`adapters/types.ts`, sketch; the exact list comes from S0). Grouped by screen, about 35 operations:

```ts
export interface Backend {
  id: 'external' | 'own';
  mode(): Promise<BackendMode>;                       // for the badge and /api/health
  capabilities(): Promise<FieldCapability[]>;         // field → saved | parked | not_saved (+ reason), section 6
  // Company, F11
  companies(on?: string): Promise<CompanyEntry[]>;  company(co?: string): Promise<Company>;
  features(co?: string): Promise<Feature[]>;        saveFeatures(co: string | undefined, user: User, f: Record<string, boolean>): Promise<SaveAnswer>;
  // Masters
  ledgers(co?: string): Promise<Ledger[]>;          createLedger(co: string | undefined, b: LedgerIn): Promise<SaveAnswer>;
  createCustomer(b: CustomerIn): Promise<SaveAnswer>;   partyDetails(partyId: string, on: string): Promise<PartyDetails>;
  items(): Promise<Item[]>;  units(): Promise<Unit[]>;  taxCodes(): Promise<TaxCode[]>;  createItem(b: ItemIn): Promise<SaveAnswer>; createUnit(b: UnitIn): Promise<SaveAnswer>;
  // F8 Sales
  sales: { list; nextNumber; preview; accept; saveOptional; get; alter; approveWaiting; cancel; pendingBills };
  // Other vouchers
  deliveryNote(...); postJournal(...); notes: { invoicesOf; nextNumber; preview; accept };
  // Reports
  dayBook(...); trialBalance(...); ledgerBalances(...); partyLedger(...);
}
```

- **Same shapes, checked by test:** QA's suite C runs the same screen-API tests against both adapters (the shape check is shared, the data is each backend's own). A shape that one adapter cannot fill → the field is `null` plus a `notSaved` / `missing` entry with the reason, never an invented value.
- **Reference lists stay in the server** for both: GST state codes and Tally's 28 groups (`shared/reference.ts`). They are reference data, not company data (as `app/README.md` says). Whether backend_own's `tally.group` should feed this list instead is for QC-2.
- **What each adapter must never do:** keep data; read the other backend; build an entry. The entry shown on Accept or Preview is the backend's preview (engine `GET …/documents/{id}/preview`; own's preview route), shown as it is (SW-F1).

## 4. Backend 1.1: `adapters/external/`

| File (after S1) | From today's | Job |
| --- | --- | --- |
| `engine_client.ts` | `engine/client.ts` minus the 3 P&C calls | **Connection A** only. Errors `ENGINE_<code>` with `side: 'engine'` |
| `pnc_client.ts` | the 3 P&C calls (`ownCompanies`, `parties`, `party`) | **Connection B** only. Errors `PNC_<code>` with `side: 'pnc'`. **Built (Q-21):** `PNC_SOURCE=hosted` (default) = Shivaprasad's hosted API: at main `9f9e1a6` it has no party route, so each read answers `501 PNC_NO_ROUTE` with F-shivaprasad-03 / -04, **no call made, no fallback to the engine's `pc`**. `PNC_SOURCE=double` = the test double's P&C (tests, `ENGINE_STANDIN` only; `main.ts` refuses it otherwise) |
| `routing.ts` | new | The agreed map from `team/contracts/field_routing.md` as one typed table: field → `engine` \| `pnc` \| `both: <which one wins>` \| `none`. The bridges look a field up here; they never decide a side on their own |
| `context.ts`, `masters.ts`, `sales.ts`, `notes.ts`, `notesCD.ts`, `journal.ts`, `reports.ts` | `bridge/*` | The mapping, unchanged in S1 |
| `index.ts` | new | `externalBackend: Backend` |

- **"A failure says which side":** `AppError` gains `side: 'engine' | 'pnc' | 'own' | 'app'`. The web shows "Engine (Aryan) refused: …" or "P&C (Shivaprasad) refused: …". Every refusal or missing field from 1.1 also goes to Agent 3 (external) as evidence for a gap item, in the brief §4 format. **Never a workaround in the adapter.**
- **Connection B and the engine's party ids (SW-F6, answered in part, §12.3):** by reading the engine's code at `f98e5ac`, a customer's `party_id` is kept by the engine as a plain id (no link to its own `pc`), so a hosted P&C id would be taken as `counterparty_id`; **our company** must still be an own company in the engine's own `pc` (book and document checks). Not run; the design does not build a bridge between two ids.
- **The test double** (`test/fake_engine.ts`) serves only `BACKEND=external`. It answers only what a recorded answer shows; a guess is marked `TEST DOUBLE GUESS` and listed in `team/contracts/A_engine.md` (L-05). A hosted P&C double, if needed, follows the same rule from a recording of the hosted API (none exists yet).

## 5. Backend 1.2: `adapters/own/`

- `own_client.ts` → `OWN_URL`; errors `OWN_<code>` with `side: 'own'`. `index.ts` → `ownBackend: Backend`.
- **What backend_own offers the app is open (QC-2).** Two shapes are possible:
  - **(A) Tally-shaped `/api`** as restored from `e296eb6` (49 of our 59 routes exist there by method and path). The adapter is then almost a pass-through, but the shapes differ in places (unverified) and the Tally mapping lives inside backend_own.
  - **(B) A maker-neutral API** (Core Accounting, P&C, Sales, Inventory, plus a Tally-layer route set for Tally-only settings). The adapter maps Tally words to it, the same job as `adapters/external`. The core can then carry the Zoho, Odoo and QuickBooks makers too (repo CLAUDE.md §2).
- **Answered Q-12 = (B), neutral core API** (Bijay, 11-Dec). Built in T22: `adapters/own/index.ts` answers every screen operation `501 NOT_SAVED` (side `own`) until own's Event 001 API exists (plan step 4) and S7 maps it; `own_client.ts` checks reachability only (`OWN_URL`).
- backend_own's `/api/engine/*` and `tally.engine_link` (C-3) are never called by `adapters/own`; removing them is own's task with the lead's yes.

## 6. A field with no home (L-04) on either backend

| State | Meaning | What the server answers | What the screen shows |
| --- | --- | --- | --- |
| `saved` | The backend has a typed home and the adapter sends it | value | the value |
| `parked` | Sent into the engine's free `details` (Aryan: "put it in details"); 38 fields today (TA3) | value, plus `parked: ['<field> (details)']` | the value, with a small "parked" mark. **Whether parked counts as saved is QC-3** |
| `not_saved` | No home on the active backend | `notSaved: ['<field>: <reason, gap id>']`; an Accept that *needs* the field → 501 `NOT_SAVED` | Tally's field stays, marked **Not saved** with the reason |
| `missing` | The backend should give it and does not (a read) | `null` + `missing: [...]` | blank, marked missing |

- The marks come from the **active adapter's** `capabilities()` and answers, **not from lists in the web** (`scope.ts`, `LedgerScreen.tsx:203` "What this screen sends"). A field can be `saved` on 1.2 and `not_saved` on 1.1; the screen must show the truth for the backend in use (fixes the F-15 kind of breach). Web changes: request to ui.
- A field with no home is **never stored by the server** and never copied to the other backend to "keep it somewhere".

## 7. How the screen shows the active backend

- `GET /api/mode` → `{ approvals, backend: 'external' | 'own', label, parts, double, generation, switches, since }` (built; full shape in `screen_api.md` §1):
  - external: `label: "Backend 1.1 · Aryan's engine + Shivaprasad's P&C"`, `parts: [{side:'engine', url, workspace, commit?}, {side:'pnc', url | 'engine pc routes (until the map is agreed)'}]`, `double: true` when `ENGINE_STANDIN=on`;
  - own: `label: "Backend 1.2 · our backend"`, `parts: [{side:'own', url, database}]`, `double: false`.
- `GET /api/health` → reachability per part (engine, P&C, own) without secrets.
- Screen (ui's task): a badge always visible (e.g. in the header next to the company), "1.1 external" / "1.2 own"; red "TEST DOUBLE" when `double`. Tally has no such element; it is our app's own marker. Where Tally's own screen would put it: **unverified**, not needed.
- **Company id after a switch (SW-F4):** today a stale `tm-company` makes the web fall back silently to the first company. Proposal: `/api/companies` answers ids prefixed by backend (`external:<party_id>`, `own:<database>`); an id with the other prefix → 409 `BACKEND_CHANGED`, and the screen opens the company list (F3) with "The backend changed: pick the company". Web change → ui.

## 8. Never copies data

- No code path reads one backend and writes the other. No shared database, no sync, no export/import between them. Each backend's ids (company, party, ledger, voucher) are meaningful only to it.
- Switching keeps both sets of data as they were; the same Tally voucher entered on both is entered twice, by hand or by the same test script (that is how parity is compared, report 5).
- Tested by QA (suite C): with `BACKEND=own`, a network trap shows zero calls to the engine or P&C; with `BACKEND=external`, zero calls to `OWN_URL`.

## 9. Order of work (each step its own task, after this design is agreed)

| Step | What | Owner | Waits on | Done when |
| --- | --- | --- | --- | --- |
| S0 ✅ | `team/contracts/screen_api.md`: the routes, bodies and answers, from today's code | integration (backend reviews) | this design | **Done T22:** 64 routes with their shapes |
| S1 ✅ | Move `engine/client.ts` + `bridge/` under `adapters/external/`; split `pnc_client.ts`; add `Backend`, the live switch (Q-11), `side`; `adapters/own` answers 501 for all | integration | S0 | **Done T22:** `tsc` clean; 35 / 39 old tests passed on the old double (the 4 others needed S2/S3: movements list, goods link, EV-009) |
| S2 ✅ | Refresh `fake_engine.ts` to the recorded answers (fix list 3): 19 accounts, note rules v2/v3, refuse `issue_goods` (422 `unknown_field`), drop the Discount Allowed guess, mark every remaining guess. Banking → S5 | integration | A recording at the head we run | **Done T22:** be_flow re-recorded at f98e5ac on a fresh database + a 25-call supplement; the double gives 90 / 122 recorded calls the same status and code, the 32 others are routes we do not call yet (`A_engine.md` §3); 10 guesses listed (§4). Tests asserting bill = invoice: QA's |
| S3 ✅ | Drop `issue_goods`; goods out by its own call with `source_document_line_id` (#55); the return after a cancel (#117); stable movement keys (fix list 2) | integration | S2 | **Done T22 on the double** (tests in `t22_switch_s3.test.ts`): a retry gives one movement; a cancel returns once. Periodic: always. **Perpetual: only with `GOODS_OUT_PERPETUAL=on`** (cost source open, plan §6, V-24): to the reviewer. Real engine: #23 |
| S4 | First run of our app on the real engine: EV-001 F8 Accept, Day Book, trial balance (fix list 1) | integration + qa | S3 | `_run.md` in `05_verification/runs/` with the engine's entry |
| S5 | Banking for EV-004/005 and scenario B (fix list 4) | integration | S3, Q-08 | 005 posts on the real engine; Ganesh nil |
| S6 | `pnc_client.ts` to the hosted P&C; `routing.ts` from the agreed map | integration | Q-10 answered, `field_routing.md` agreed by Bijay | Party fields read from the side the map names; failures say `pnc` |
| S7 | `adapters/own` for Event 001 | integration | QC-2, own's Event 001 API built | The same screen-API tests pass on 1.2 |
| S8 | Badge, `BACKEND_CHANGED`, Not saved marks from `capabilities()` | ui (web), integration (server) | S1 | Screenshot of both badges; no hard-coded Not saved list in the web |

- **Placing fix list items 2 and 3:** S2 before S3, because the goods-out call (#55) and the refused `issue_goods` must first exist in the double, or the tests of S3 pass on a guess (L-05). Both are inside `adapters/external` only; `adapters/own` is untouched.
- **Which recording the double follows:** `be_flow.json` is the 47ab7f3 recording (122 answers). Decision of 11-Dec: Backend 1.1 runs the **latest head** (now `f98e5ac`, `acct_0059`; T9 clean replay: 119 of 122 same status and code, the 3 differences "changed since"; T1 at de8fe75: 21 of 122 bodies differed). A double built from 47ab7f3 would test against an engine we no longer run. Re-recording be_flow at the head has **no owner** (daily.md, T1). For the lead: assign it (external owns the engine run) before S2.
- Fix list 1 (S4) depends on 2 and 3, as the daily report says.

## 10. Draft question cards (for the lead → `team/questions.json`)

**QC-1 · How does Bijay switch between Backend 1.1 and 1.2?** (Decide) · **Answered Q-11: live switch at app level, refresh to Home (built, §2)**
- Problem: the brief says Bijay switches and the screen shows the active backend; it does not say how. A live switch lets a voucher start on one backend and finish on the other, and the screen's remembered company id belongs to one backend only.
- Why: S1 builds the switch; the choice changes the server and the screens.
- Options: **A · Setting + restart**: `BACKEND` in `app/.env`, server restarted; required, no default (missing = server does not start). **B · Live switch on the screen**: a menu item flips it while running; the server holds both adapters; every open screen must reload. **C · Setting with a default of external**: as A, but a missing setting means 1.1 (today's behaviour).
- Recommend **A**: one backend per run, nothing can mix, and the badge cannot lie. B adds risk for a few seconds saved; C hides which one is active when the line is forgotten.

**QC-2 · What API does our backend (1.2) give the app?** (Decide; with own's design notes, #13) · **Answered Q-12: B, neutral core**
- Problem: backend_own was restored with the old Tally-shaped `/api` (49 of our 59 routes by method and path; shapes unverified). The brief wants a strong core that other makers (Zoho, Odoo, QuickBooks) can also use.
- Why: decides what `adapters/own` is: a near pass-through or a real mapping layer like 1.1's.
- Options: **A · Keep the Tally-shaped `/api`**: fastest for Event 001; Tally's shape lives inside our core's server; the other makers need their own copy. **B · A neutral core API** (accounting, parties, sales, stock, plus Tally-only settings routes); the Tally mapping sits in `adapters/own`, the same job as for 1.1. **C · A now, B later**: works sooner, the API is changed once more after.
- Recommend **B**: both adapters do the same job, so 1.1 and 1.2 are compared fairly, and the core stays maker-neutral as the repo rule says. Own (Agent 4) to confirm in its design note.

**QC-3 · Does a field parked in the engine's `details` count as saved?** (Decide) · **Answered Q-13: on 1.1 as Aryan says (his `details`), marked `parked` in capabilities; on 1.2 proper tables**
- Problem: 38 Tally fields go into the engine's free `details` today (TA3), as Aryan advised. The engine keeps them and gives them back, but no report, check or other app can use them.
- Why: decides whether the screen marks these 38 as saved or Not saved on 1.1 (L-04), and whether each becomes a gap item for Aryan.
- Options: **A · Saved, marked "parked"**: kept and shown, with a small mark, and each listed in the gap report asking for a typed field. **B · Not saved**: only a typed field counts; the 38 show Not saved and are not sent. **C · Saved, no mark**: as today.
- Recommend **A**: nothing typed is lost, the screen stays honest, and Aryan gets the list of fields that need a proper home.

## 11. Findings from reading the code (for the owners named)

| # | Finding | Evidence | To |
| --- | --- | --- | --- |
| SW-F1 | The server builds its own tax and Dr/Cr preview lines before the engine's preview, and compares only totals | `bridge/sales.ts` `build()`, `differences()` | reviewer (entry-shaping); fix in S3 or later: show the engine's preview lines |
| SW-F2 | backend_own and our server both default to port 4100 | `backend_own/src/config.ts:25`, `app/server/src/config.ts` | own (pick another port), integration (`OWN_URL`) |
| SW-F3 | P&C reads go through the engine client and fail as `ENGINE_*` | `engine/client.ts` last 3 calls; `context.ts` | integration (S1) |
| SW-F4 | A stale company id after a switch falls back silently to the first company | `web/src/api.ts:52–55` | ui + integration (S8) |
| SW-F5 | `app/.env` still has `DATABASE_URL` (no database since 9-Dec) | `app/.env` keys | Bijay (his file) |
| SW-F6 | Hosted `party_id` vs the engine's `counterparty_id`. **Answered in part by code reading (§12.3):** customer id taken as a plain id; our company must be in the engine's own `pc`. Not run | engine `f98e5ac`: `accounting_billing/models.py:138`, `accounting_billing/service.py:144, 953`, `accounting_core/own_companies.py`, `accounting_core/service.py:144` | external (a run, once Q-10 gives the hosted address); Aryan / Shivaprasad via a draft if the own company ids differ |

## 12. Routing map (from `team/contracts/field_routing.md`, task #12)

Source: `field_routing.md` (external, 11-Dec-2026, **draft until Bijay agrees**), evidence `team/results/T12.md` and `T12_evidence/` (live calls on engine `f98e5ac`, `acct_0059`). The hosted P&C was not reachable (Q-10): every P&C row was tested on the engine's own `pc` and is "unverified" for the hosted API.

### 12.1 What the map gives (Event 001 only)

| State | Engine | P&C | Total |
| --- | ---: | ---: | ---: |
| works | 48 | 18 | 66 |
| partly | 4 | 0 | 4 |
| missing (feedback F-aryan-01, F-shivaprasad-01, -02) | 1 | 10 | 11 |
| later / open | 23 | 7 | 30 |
| none: to agree (Tally layer or decision box) | 2 | 0 | 2 |
| **Fields** | **78** | **35** | **113** |

- 16 calls: P1–P5 (P&C), E1–E10 (engine), T1 (tax). The other 107 of Tally's 220 Event 001 fields (decision box) are **not routed yet**.
- Event 001 posted live on the engine at `f98e5ac`, sent by external's own calls (**not through our app**): Dr Trade Receivables (Ganesh) 5,90,000 / Cr Sales – Domestic 5,00,000 / Cr Output CGST 45,000 / Cr Output SGST 45,000 (T12). So the engine side is proved; our app on the engine is still not (report 5, row 5-02).

### 12.2 How `adapters/external/routing.ts` carries each kind of row

| Map says | Adapter does (1.1) | Screen shows | On 1.2 (`adapters/own`) |
| --- | --- | --- | --- |
| `engine` (78) | `engine_client.ts`; refusal → `ENGINE_*`, side `engine` | value | own's route for the same field |
| `P&C` (35) | `pnc_client.ts`; base = the engine's `pc` routes until Q-10, then the hosted P&C; refusal → `PNC_*`, side `pnc` | value | own's P&C context |
| `both` (4 "two homes" rows) | Reads the side today's code reads, **until Bijay decides**; never writes both, never compares them silently | value, with the side named in the engineer view | one home in our backend |
| `none` / Tally layer (2: Company GST rate, Enable TDS) | On 1.1 our app has no store (decision of 9-Dec): `not_saved` with "to agree (Bijay)" | **Not saved** | `tally` schema in backend_own, if QC-2 / own agree |
| missing (11) | `missing` (a read) or `not_saved` (a write), with the feedback id | blank or Not saved, with the id | as own has it |
| later / open (30) | `not_saved`, reason from the map | Not saved | as own has it |

The 4 "both" rows and what the adapter reads until Bijay decides (from the map's "two homes" table):

| Field | Home 1 | Home 2 | Read today by our code |
| --- | --- | --- | --- |
| Our GSTIN and its state | P&C identifier `IN_GST` (P1) | engine tax registration (T1) | P&C (`context.ts` `gstinOf(company)`) |
| Customer's GSTIN on the invoice | P&C (P2) | invoice fact `counterparty_gstin` (E3) | read from P&C, copied onto the invoice: the copy is the invoice's GST fact, by design (not a second owner) |
| The company list | P&C own companies (P1) | engine books (E1) | both, joined on `own_party_id` (`masters.ts` `companies()`) |
| Party fields: engine `pc` vs hosted P&C | engine `/parties-and-contacts/...` | hosted P&C | engine `pc` (hosted pending Q-10) |

### 12.3 SW-F6: can a P&C `party_id` be the engine's `counterparty_id`?

**Answer, in part, by reading the engine's code at `f98e5ac` (not run):**

| Id | What the engine does with it | Where (engine clone, read only) | Meaning for a hosted P&C |
| --- | --- | --- | --- |
| Customer (`counterparty_id` on a document; `subledger_party_id` / `counterparty_id` on journal lines) | Kept as a plain uuid: **no foreign key and no lookup** in the engine's `pc`. The only check is that an invoice names one (`customer_required`). The customer's GSTIN is a fact copied onto the document, not checked against `pc` | `accounting_billing/models.py:138`; `accounting_billing/service.py:953–955` | A hosted P&C `party_id` would be **taken** as the customer (to verify by a run) |
| Our company (`own_party_id` on a book and a document) | Must be one of the workspace's own companies **in the engine's own `pc`** when a book is created (`not_own_company`); a document's `own_party_id` must equal its book's (`own_party_mismatch`); our GSTIN must be a known registration in the engine's tax data (`own_gstin_unknown`) | `accounting_core/service.py:144`; `accounting_billing/service.py:144, 153–160`; `accounting_core/own_companies.py` ("the one port the core asks … a deployment without it swaps this file", J-027) | Our company's id in the hosted P&C must be **the same id** the engine's `pc` holds for UAT, or Aryan swaps that port to the hosted P&C. **Unverified** which holds |

- Consequences for the design: no id translation table in our server (it would be a copy of party data, against "never copies"). If the hosted id for our company differs from the engine's, that is a gap for Aryan and Shivaprasad (draft by external), not a workaround in the adapter.
- To close SW-F6: external runs one invoice with a hosted P&C customer id once Q-10 gives the address, and compares UAT's id in both.

### 12.4 Where the map and today's adapter code differ (work for S6 and later, not built now)

| Map row | Map says | Today's code | Step |
| --- | --- | --- | --- |
| P4 create party | 201 on the engine's `pc`; 422 `registration_type_required` without the GSTIN's registration type | `createCustomer`, `createLedger(SUNDRY_DEBT)` answer Not saved (P1) | S6 (F-14) |
| P5 source keys | attaches our id to a party | not used | S6 |
| P1/P2 `registration_type_code` | in the answer (null on the sample: F-shivaprasad-02) | `PcIdentifier` type has no such field; `partyDetails` returns `buyer_registration_type: null` and "missing (P3)" | S6 |
| E10 series | `GET/POST /accounting-billing/series`; start 420 refused for FY 2026 (409 `series_exists`, F-aryan-01) | numbering answers Not saved (E7) | after F-aryan-01 |
| E2 / E8 account groups (J-029) | groups exist; accounts carry `group_name`; Tally 28 → engine groups map not made | `groupOf()` works the group out from nature and name patterns | its own task (map to agree with the reviewer) |
| S2 Integrate ↔ perpetual | partly: our mapping (F-13), Q-06 open | `saveFeatures` maps Yes → perpetual | after Q-06 |
| S10 Ship to | open; engine has `ship_to_party_id` | sent inside `details.consignee` (`sales.ts` `build()`) | after Q-07 |

- Calls the map confirms as our code makes them today: P1, P2, P3, E1, E3/E3b, E5, E6 (list + one read per entry), E7 + counterparty totals, E8, T1.


## 13. Security fixes in app/server (T22; Q-23…Q-25, report 6)

| Finding | Fix | Proof |
| --- | --- | --- |
| S-01 (Q-23) | `HOST` setting, default `127.0.0.1`; a warning line when set to anything else | `main.ts`; run log of #23 (`netstat`) |
| S-04 (Q-24) | With `APPROVALS=on` nobody is recorded as approver who did not act: invoice approval is the checker's own step (`x-user: am`); cancel, delivery note, receipt / journal, a note's approval have no checker step yet → `501 NOT_SAVED` (S-04). With approvals off the approver stays the named company policy (`AUTO_APPROVER`) | `test/t22_approvals_on.test.ts` |
| S-05 | A document is read, altered, approved or cancelled only from its own company (`sameBook`): another book's → `404 NOT_FOUND`; a note's original invoice must be in the company's book | `t22_switch_s3.test.ts` "S-05" |
| S-06 | Path ids must be uuids (`400 INVALID`); every id put in an engine path is `encodeURIComponent`-ed (`seg()`); query dates must be `YYYY-MM-DD` | "S-06" test |
| S-07 | An unexpected error answers a fixed text; the detail goes to the log only | "S-07" test |
| S-11 (Q-25) | `bodyLimit` 256 KB; zod limits on every string, array and `details` (16 KB); `x-company` form checked | "S-11 / Q-25" test |
| S-12, S-03 | not in this task (S-03: sign-in before shared use, Q-24) | – |
