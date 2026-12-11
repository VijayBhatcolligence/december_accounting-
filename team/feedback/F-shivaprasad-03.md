# F-shivaprasad-03 · No read API for our own company on the hosted P&C (`main`)

Owner: Shivaprasad (P&C) · Drafted: 11-Dec-2026 by external · Status: drafted (Bijay sends) · Repo: `aikyat-parties-contacts` `main` @ `9f9e1a6`; hosted https://parties-contacts.aikyat.com · Rule: Q-21 (Bijay, 11-Dec): on Backend 1.1 party data comes only from Shivaprasad's APIs

| Point | Detail |
| --- | --- |
| Event | AE-EV-001, Sales invoice to Ganesh Engineering (Event 001) |
| Application screen | S1 Company Creation (Company Name, Mailing Name, Address, State, Country, Pincode); S1b Change Company (the company list); S3 GST Registration (GSTIN/UIN, State, Registration status, Registration type); S10 Sales voucher > e-Way Bill "Dispatch from" |
| User action | Opening / choosing the company; opening our GST registration; the e-Way Bill pop-up fills our address |
| Field or function needed | A read of the workspace's own (operated) companies, on a date, with: legal name, address lines, locality, state, PIN, country, PAN, GSTIN with its state, standing (Active) and **registration type (Regular)** (12 Event 001 fields) |
| Mandatory or optional | Mandatory: without it the app cannot show or pick the company on Backend 1.1 |
| Data type and behaviour | Read only, `?on=<date>` for history; ids stable (`party_id`, `business_location_id`) so the engine's book (`own_party_id`) can point at the same company |
| Why | The company is a party (P&C owns it); the invoice must show the supplier's name, address and GSTIN (Rule 46(a), CGST Rules); the GST registration type decides the return the company files |
| What the API does now | `main` serves only `GET /healthz`, `GET /readyz` (in-cell) and `GET /api/v1/workspaces/{id}/people` (persons, shared Bearer token). No party route. The hosted address answers `/healthz` 200; `/openapi.json` 404 |
| What is missing | The operated-company read on `main` and deployed. Branch `codex/pnc-gst-onboarding-review` (`5919884`, 05-Nov, piyushkumar, not merged) has `GET /api/v1/workspaces/{workspace_id}/operated-parties` with name, legal form, trade names, locations (lines, locality, state, PIN, country) and PAN / GST identifiers with standing: it would serve 11 of the 12 fields. **Registration type** is in neither `main` nor that branch's response model |
| Expected behaviour | `GET …/operated-parties?on=2026-12-02` (or your path) returns UAT Valves Private Limited with Plot 18, Peenya Industrial Area, Bengaluru, IN-KA, 560058, IN; PAN AAECU0000U; GSTIN 29AAECU0000U1Z1, IN-KA, active, regular, since 2026-04-01 |
| Evidence | `external/aikyat-parties-contacts` @ `9f9e1a6`: `runtime/aikyat-parties-contacts-runtime/main.py` lines 260, 276, 316 (the only routes); branch `5919884` `main.py:526` (operated-parties) and its `PartyIdentifier` model (no registration type); `team/results/T9_evidence/hosted_pnc_probe.txt` |
| Steps to reproduce | `git grep -n "@app\." origin/main -- runtime` → 3 routes; `git branch -r --contains 5919884` → only the branch; `curl https://parties-contacts.aikyat.com/healthz` → 200 (no data route can be called without a token) |
| Suggested correction | Merge and deploy the operated-parties read (or your equivalent); add `registration_type_code` (regular / composition / SEZ, dated) to the GST identifier; say which token our app uses to call it (Bijay holds it) |
