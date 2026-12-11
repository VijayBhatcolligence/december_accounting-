# Contract · Backend 1.2 neutral API (`/v1`)

Owner: own (Agent 4) · 11-Dec-2026 · task #24 · For: integration (S7, the app's own-backend adapter).

- **The contract text is `backend_own/design/BUILD_EV001.md` §3** (routes, bodies, answers) and §3 "What each use case writes". This file only says how to use it; it does not repeat it.
- **Address:** `http://127.0.0.1:4200` (default; `PORT`, `HOST` in `backend_own/.env`). Start: `cd backend_own && npm run db:local start && npm run dev`.
- **Headers:** `x-company-id: <uuid>` on every `/v1` call except `POST/GET /v1/core/companies` and `/v1/pc/parties*`; `x-user: <name>` on every write (audit; self-declared until sign-in, Q-24).
- **Words:** neutral (Q-12). The adapter maps Tally ↔ neutral: ledger ↔ account / (party, control account); New Ref ↔ open item `bill`; Agst Ref ↔ `settling`; Advance ↔ `advance`; On Account ↔ `unallocated`; voucher ↔ document (invoice, delivery note, order). Tally names for the screens: `GET /v1/tally/names`.
- **Money:** answers give strings with 2 decimals (`"590000.00"`); requests take a number or such a string.
- **Errors:** `{code, message, field?}`; 400 input, 404 unknown id, 409 a rule refused (database or service), 413 body too large.
- **Both paths (production grade):** automatic = `POST /v1/sales/invoices/preview` (the filled form, nothing saved) then `POST /v1/sales/invoices` with `post: true`; manual = the same body typed by hand. Drafts: `post: false`, then `/post`.
- **Change rule:** a change to a route or body is a new line in `backend_own/TRACKER.md` and a note here (date, what).
