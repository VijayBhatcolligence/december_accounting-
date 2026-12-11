# F-sec-aryan-01 · The engine has no sign-in: workspace and people are whatever the caller sends

Owner: Aryan (engine) · Drafted: 11-Dec-2026 by security-reviewer (task #16) · Status: drafted (Bijay sends) · Engine run: `accounting-anchor` @ `f98e5ac`, local, `127.0.0.1:8000` · **Not blocking Event 001** (known POC state; matters before hosting real books)

| Point | Detail |
| --- | --- |
| Event | All events (every write and read of the books) |
| Application screen | All screens of our app that call the engine (through `app/server`) |
| User action | Any: save, approve, cancel an invoice; read Day Book, Trial Balance, party details |
| Field or function needed | An authenticated caller: the engine knows who calls, in which workspace, with which right (maker, checker, read only) |
| Mandatory or optional | Mandatory before the engine holds real company books or is reachable by more than one trusted app |
| Data type and behaviour | A token per caller (app or person); the workspace and the performer come from the token, not from free headers or body text; a checker right is needed to approve |
| Why | Accounting data is sensitive and an approval must be by a real second person. Today any program that can reach the engine can read every workspace, and post or approve as anyone |
| What the API does now | `openapi.json` at `f98e5ac`: 237 paths, 297 operations, **no `securitySchemes`**. The workspace is the `X-Workspace-Id` header (missing → `workspace_required`); the performer is the optional `X-Performer-Contact-Id` header; `made_by` / `approved_by` are text in the body. `backend/foundation/authority/__init__.py:3-5` says so: "The POC has no sign-in yet … Replace `request_context` when authentication arrives." |
| What is missing | Authentication, and authorization per right (post, approve, cancel, read) |
| Expected behaviour | No token → 401; token without the right → 403; workspace and performer taken from the token; `approved_by` ≠ `made_by` checked on authenticated identities |
| Evidence | `external/aikyat-business-engine-poc/openapi.json`; `backend/foundation/authority/__init__.py`; our tracker `team/security/tracker.md` row A-01 |
| Steps to reproduce | `GET /accounting-core/books` with `X-Workspace-Id: sales-uat` and no other credential → 200 with the book (run on our local copy, 11-Dec, read only) |
| Suggested correction | Your plan, your timing. We only ask: (a) when sign-in is planned; (b) whether role apps will send a token, and in which header, so our app's adapter is built for it now |

How we protect it meanwhile (our side, no change to the engine): the engine runs bound to `127.0.0.1` on our PC only.
