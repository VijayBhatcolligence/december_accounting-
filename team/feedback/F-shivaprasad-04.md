# F-shivaprasad-04 · No API to list our customers or read a customer on a date

Owner: Shivaprasad (P&C) · Drafted: 11-Dec-2026 by external · Status: drafted (Bijay sends) · Repo: `aikyat-parties-contacts`, all 64 remote branches @ 11-Dec; `main` `9f9e1a6`; hosted https://parties-contacts.aikyat.com · Rule: Q-21

| Point | Detail |
| --- | --- |
| Event | AE-EV-001, Sales invoice to Ganesh Engineering (Event 001) |
| Application screen | S6 Ledger "Ganesh Engineering" under Sundry Debtors (Name, Mailing Name, Address, State, Country, Pincode, PAN, Registration type, GSTIN); S10 Sales voucher: Party A/c name (the pick list) and Party Details (Buyer, Mailing Name, Address, State, Country, GST Registration type, GSTIN) |
| User action | Picking the customer on the invoice; the Party Details pop-up fills from the party as on the invoice date |
| Field or function needed | (a) the customers of our company (list: id, name, GSTINs), with search; (b) one party on a date: legal name, address lines, locality, state, PIN, country, PAN, GSTIN with state, standing and registration type, and its customer relationship (16 Event 001 fields + the pick list and the `party_id` the engine needs as `counterparty_id`) |
| Mandatory or optional | Mandatory: no invoice can name its customer on Backend 1.1 without it |
| Data type and behaviour | Read only; `?on=<date>` so a later change (new address, new GSTIN) does not alter an old invoice's Party Details |
| Why | The invoice must carry the recipient's name, address and GSTIN (Rule 46(e), CGST Rules); B2B vs B2C in GSTR-1 depends on the registration type |
| What the API does now | No such route on `main` (only `/healthz`, `/readyz`, `/people`), nor on any branch (the only branch with party routes, `codex/pnc-gst-onboarding-review`, reads our **operated** companies only). The proposal `docs/proposals/m2-tally/p02-customers-vendors.html` (16-Oct) specifies `POST /api/v1/workspaces/{workspace_id}/parties` (create) and names "a read API for Accounting" as to build; neither exists in code |
| What is missing | Both reads (a) and (b) |
| Expected behaviour | (a) `…/parties?relationship=customer&with_party_id=<UAT>&on=2026-12-02` lists Ganesh Engineering (29AAECG0000G1Z8) among the customers; (b) `…/parties/<Ganesh id>?on=2026-12-02` returns Ganesh Engineering, 12, 3rd Main, Rajajinagar Industrial Estate, Bengaluru, IN-KA, 560044, IN; PAN AAECG0000G; GSTIN 29AAECG0000G1Z8, IN-KA, active, regular; customer of UAT Valves |
| Evidence | `main.py` @ `9f9e1a6` lines 260, 276, 316; search of all remote branches for party routes (only `5919884`: operated-parties and gst-registrations); `p02-customers-vendors.html:123` and "To build" table; for reference, Aryan's engine already has the same reads in its own `pc` (`GET /parties-and-contacts/parties?relationship=&with_party_id=&on=`, `GET …/parties/{id}?on=`), which Q-21 does not let Backend 1.1 use |
| Steps to reproduce | `git grep -n "@app\." origin/main -- runtime`; for each remote branch, `git grep -E '"/api/v1/workspaces/[^"]*part' <branch> -- runtime` |
| Suggested correction | Add the two reads to the hosted P&C (the engine's `pc` shapes could serve as a model, your choice); deploy; tell us the token |
