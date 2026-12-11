# Report 6 · Security · 11-Dec-2026 · Phase 4e

Owner: security-reviewer (task #16). Format: brief v3 §9. Detail and evidence per finding: `team/security/tracker.md`.
Scope: our app (`app/server`, `app/web`), Backend 1.2 (`backend_own/`), Backend 1.1 as we run it (engine `f98e5ac` on `127.0.0.1:8000`, DB 55450). Hosted P&C: **unverified** (Q-10, not reachable).
Method: code read; read-only checks on this PC (ports, `pg_hba.conf`, roles, read-only SQL, GET calls to the engine and to our app on its **test double**); `npm audit` in `backend_own/` (and in `app/` for information). Nothing fixed, upgraded, committed or sent.

**Result: 22 checks on ours: 6 pass, 16 open (2 high, 1 high-when-shared, 4 medium, 9 low). Backend 1.1: 3 drafts for Aryan (1 high-if-hosted, 1 medium, 1 low-medium); Shivaprasad: 0 (not reachable). `npm audit`: 7 assessed, 1 touches runtime (zod), 0 fixed.**

## 1. In one box (for Bijay)

- **Business answer:** "The books are safe from outside only because everything runs on this PC. Two things break that: our app server answers the whole network, and nothing anywhere asks who you are. Inside, the database does refuse a maker approving their own voucher, but anyone can say they are the manager. Aryan's engine has the same open door (his POC, known) and its database protection is switched off in practice by the account it logs in with."
- **Engineer answer:** `app/server` listens on `0.0.0.0:4100` (proved reachable on a LAN address; node.exe has a Public-profile inbound allow rule); no route has authentication; identity = `X-User`, company = `X-Company` headers; engine: no `securitySchemes`, RLS forced on 117 tables but `postgres` superuser bypasses it (proved read-only).

## 2. Rows

| # | Scope | Event / scenario | Expected | Actual | Pass / fail | Evidence | Missing field / function | Action | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S-01 | App API exposure | all | Server reachable from this PC only | `0.0.0.0:4100`; 200 via LAN and a 100.x address; firewall allows node inbound (Public) | **fail (high)** | tracker S-01 | Bind `127.0.0.1` by default | QC-1 | integration | open |
| S-02 | Backend 1.2 API exposure | all | Same | `main.ts:26` `0.0.0.0` (code) | **fail (high)** | tracker S-02 | Same | QC-1 | own | open |
| S-03 | Authentication / authorization | all; maker-checker (`APPROVALS=on`) | Server knows who acts; checker is a real second person | Self-declared `X-User`, `X-Company` | **fail (high when shared; low on localhost)** | tracker S-03 | Server-side identity | QC-2 | integration, own | open |
| S-04 | Audit trail | cancel, delivery note with `APPROVALS=on` | Approver is the person who approved | Accounts Manager written as approver without acting | fail (medium) | `sales.ts:194`, `notes.ts:30` | Checker step for cancel / delivery note | fix task (after agreement) | integration | open |
| S-05 | Company isolation (1.1 path) | 2 companies in one workspace | Document acted on only from its own company | No `book_id` check on alter / approve / cancel / get | fail (medium, latent: 1 book today) | `sales.ts:173-196, 219` | Book check | fix task | integration | open |
| S-06 | Input → engine URL | any by-id route | Id cannot change the engine route | `..%2F` re-targets to `/accounting-core/books` (proved on test double) | fail (medium-low) | tracker S-06 | `encodeURIComponent`, uuid check | fix task | integration | open |
| S-07 | Errors | any 500 | Fixed text to browser, detail in log | Internal message returned | fail (low) | tracker S-07 | Error mapping | fix task | integration, own | open |
| S-08 | Sensitive data | inspector screen | Raw tables not open to callers | `/api/inspect/:table`: 47 tables incl. bank account, PAN, users | fail (medium) | tracker S-08 | Gate + mask | QC-4 | own | open |
| S-09 | Sensitive data | bank ledger | Account number masked on reads | Stored and returned whole | fail (low) | 0001:378-385 | Masking | with S-08 | own | open |
| S-10 | Database access | all | Least privilege, password or local-only | Trust auth on localhost, apps connect as superuser (both clusters) | fail (low here; high if shared) | `pg_hba.conf` ×2 | Runtime roles | QC-5 | own, external | open |
| S-11 | Input validation | all write routes | Types and limits | Types yes (zod); no max sizes; some casts; ids not uuid-checked | fail (low) | tracker S-11 | Limits | fix task | integration, own | open |
| S-12 | Cross-site writes | no-body POSTs | Writes need JSON or a custom header | Not enforced | **untested** (low) | code read | Custom header check | fix task | integration, own | open |
| S-13 | Destructive tool | start-up | Wipe needs an explicit setting | File `ERASE_BOOKS` alone wipes | fail (low) | `main.ts:8-15` | Setting guard | fix task | own | open |
| S-14 | Audit trail (1.2 → 1.1 link, off) | cancel with engine on | True names sent | Maker renamed | fail (low, dead path) | `routes.ts:201` | Remove with C-3 | with C-3 | own | open |
| S-15 | Access between modules | all | Only Core writes the books | Modules write Core tables by SQL; one superuser | fail (low, design) | ARCHITECTURE C-1, C-2 | Posting service | design notes | own | open |
| S-16 | Dependencies | – | No reachable known vulnerability | 7 findings, 1 runtime (zod) | assessed (low) | §3 | Major upgrades | QC-3 | own → Bijay | open |
| S-17 | Secrets | – | Only in git-ignored `.env`; not in logs | As expected | **pass** | tracker S-17 | – | – | – | verified |
| S-18 | Ports | – | Localhost only | All localhost except S-01/S-02 | **pass** (rest) | tracker S-18 | – | – | – | verified |
| S-19 | SQL building | – | Parameters only | As expected | **pass** | tracker S-19 | – | – | – | verified |
| S-20 | Company isolation (1.2) | multi-company | Other company's rows unreachable | One database per company; header checked | **pass** | tracker S-20 | Company key in Core (R-07) | – | own | verified |
| S-21 | Web client | – | No tokens stored; no raw HTML | As expected | **pass** | tracker S-21 | – | – | – | verified |
| S-22 | Logging | – | No secrets or bodies in logs | As expected | **pass** | tracker S-22 | Who-did-what (after S-03) | – | – | verified |
| A-01 | Engine authentication | all | Signed-in callers, rights | None (297 operations, POC) | fail (high if hosted; medium local) | `F-sec-aryan-01` | Sign-in | draft | Aryan | drafted |
| A-02 | Engine DB isolation | all | RLS as second wall | Superuser skips RLS; code filters hold | fail (medium) | `F-sec-aryan-02` | Runtime role | draft + QC-5 | Aryan; our run | drafted |
| A-03 | Engine CORS | browser apps | Exact origins | Pattern `role-app-*.onrender.com` echoed | fail (low-medium) | `F-sec-aryan-03` | Exact list | draft | Aryan | drafted |
| P-01 | Hosted P&C | all | – | Not reachable | **unverified** | Q-10 | Address and access | review when Q-10 answered | security-reviewer | waiting |

## 3. `npm audit` in `backend_own/` (11-Dec-2026): 7 findings, each assessed

`backend_own` runtime packages: fastify 5.12.8, pg 8.23.1, zod 3.25.76. Everything else is for tests or the TypeScript runner. `npm test` = `vitest run` (no `--ui`, no browser mode, no Vite dev server).

| # | Package | Severity (npm) | Direct? | Runtime or test? | Advisories | What it really affects here | Real risk | Fix npm offers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | vitest 2.1.9 | critical | direct (dev) | test only | GHSA-5xrq-8626-4rwp (arbitrary file read/execute **when the Vitest UI server is listening**); GHSA-82fw-gwwq-j7x9 (mock redirect path traversal) | We never start the UI server; mocks are our own test code | low | vitest 5.1.2 (major) |
| 2 | tinypool | critical | via vitest | test only | GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr (prototype-pollution gadget → code execution) | Needs attacker-controlled pollution inside the test process; no outside input reaches it | low | via vitest 5.1.2 |
| 3 | vite | high | via vitest | test only here | GHSA-587h-7wmj-h5pm (Windows `existsSync` bypass), GHSA-fx2h-pf6j-xcff (`fs.deny` bypass on Windows), launch-editor ×3, path traversal in deps `.map`, cross-origin script via middleware, `fs.allow` | All are the **Vite dev server**; `backend_own` never starts one | low here (see note on `app/`) | via vitest 5.1.2 |
| 4 | vite-node | moderate | via vitest | test only | via vite | As 3 | low | via vitest 5.1.2 |
| 5 | @vitest/mocker | moderate | via vitest | test only | GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8 (unauthenticated manual-mock registration) | Test-time only, local | low | via vitest 5.1.2 |
| 6 | esbuild | moderate | via vite | test only | GHSA-67mh-4wv8-2f99 (any website can call **esbuild's serve**) | esbuild's own dev server is not used | low | via vitest 5.1.2 |
| 7 | **zod 3.25.76** | high | **direct** | **runtime** | GHSA-mrhx-c7xc-m3w5 (memory exhaustion validating oversized constrained collections) | Every route validates bodies with zod; our arrays have no max size (S-11). Fastify's 1 MiB body limit bounds the input; exact trigger size: unverified | low-medium (local denial of service of our own server) | zod 4.6.7 (**major**: API changes, e.g. `z.record`, error format) |

- Both fixes are major upgrades that may change behaviour → **QC-3** (no upgrade done).
- Information: `app/` (`npm audit`, 11-Dec) has the same 7 names. There **vite 5.4.21 is direct** and its dev server runs for the screens (`[::1]:5180`, localhost only): the vite rows apply for real there (low, localhost). Not in this task's scope to decide; listed for integration.

## 4. Draft question cards (for the lead → `team/questions.json`)

**QC-1 · Bind our servers to this PC only?** (S-01, S-02)
- Problem: `app/server` (running now) and `backend_own` listen on every network address; proved reachable on the LAN; the firewall allows node.exe on Public networks.
- Why: anyone on the same Wi-Fi or VPN can post, cancel and read the books; there is no sign-in.
- Options: **A** default `127.0.0.1`, a `HOST` setting for a deliberate LAN demo (one line each, tests unaffected). **B** keep `0.0.0.0`, rely on the firewall (the current rule allows it). **C** no change.
- Recommendation: **A**, now (smallest safe change; owners integration and own).

**QC-2 · When do we add sign-in to our app and Backend 1.2?** (S-03, S-04)
- Problem: user and company are whatever the browser sends; maker-checker can be bypassed by saying "am".
- Why: approvals are an accounting control; the CA will ask who approved.
- Options: **A** now: simple local sign-in, server derives the user. **B** before any shared, hosted or `APPROVALS=on` demo; until then accepted risk on a localhost-bound PC (after QC-1 A). **C** never for the local maker.
- Recommendation: **B**, with S-04 fixed in the meantime so the trail never names a checker who did not act.

**QC-3 · `npm audit`: upgrade or accept?** (S-16)
- Problem: 7 findings; 6 test-only; 1 runtime (zod). Fixes are major upgrades.
- Options: **A** upgrade vitest 2→5 and zod 3→4 now (risk: tests and validation code need changes). **B** vitest now in its own task with a full test rerun; zod later, after S-11 limits. **C** accept all for now, re-assess each phase.
- Recommendation: **C now + S-11 limits** (removes most of zod's exposure), then **B** as a separate task when the own backend is next stable.

**QC-4 · The inspector route in Backend 1.2** (S-08, S-09)
- Problem: `/api/inspect/:table` returns raw rows of 47 tables, bank account numbers included.
- Options: **A** keep, but only when a demo setting is on, localhost only, account numbers masked. **B** remove. **C** keep as is.
- Recommendation: **A** (the demo uses it; the risk is the open default).

**QC-5 · Database log-ins: accept trust/superuser for local dev?** (S-10, A-02)
- Problem: both local clusters accept any local program as superuser without a password; both servers connect as superuser; for the engine this also switches off its row-level security.
- Options: **A** accept for this single-user PC, recorded as accepted risk; revisit before any shared use. **B** add non-superuser runtime roles now (ours: own; engine run: external, after Aryan answers F-sec-aryan-02 on which role he uses).
- Recommendation: **A now**, **B for the engine run** once Aryan answers (so Backend 1.1 is tested the way it will be hosted).

## 5. Not tested / limits

- Hosted P&C (Q-10). Nothing from another device on the network (S-01 proved from this PC's own LAN address). S-12 not tried in a browser. Engine: company isolation *within* one workspace (between books) not checked. `pip-audit` on the engine not run (not installed; not in scope).
- Backend 1.2 was not running: its findings are from code.
