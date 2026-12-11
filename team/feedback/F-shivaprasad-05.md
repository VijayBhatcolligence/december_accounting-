# F-shivaprasad-05 · Later and open party fields: contact points, fax, alias, ship-to (not blocking Event 001)

Owner: Shivaprasad (P&C) · Drafted: 11-Dec-2026 by external · Status: drafted (Bijay sends) · Repo: `aikyat-parties-contacts` `main` @ `9f9e1a6` and all branches · Rule: Q-21

| Point | Detail |
| --- | --- |
| Event | AE-EV-001 (fields empty in this run); used by later events (e-mail on invoices, ship-to on dispatch) |
| Application screen | S1 Company Creation: Telephone, Mobile, E-mail, Website, Fax; S6 Ledger: (alias); S10 Sales voucher > e-Way Bill: Ship to |
| User action | Filling the company's contacts; giving a customer a short name; shipping to an address other than the buyer's |
| Field or function needed | Read (and later write) of a party's contact points; a display name / alias; a ship-to address (or ship-to party) for a customer (7 fields) |
| Mandatory or optional | Optional in Event 001 (all empty); fax and alias are open questions with you (7-Dec), ship-to is your proposal |
| Data type and behaviour | Contact points: kind + value; alias: text, searchable; ship-to: an address or party, dated |
| Why | Tally keeps them on the company and the ledger; the e-Way Bill needs the ship-to place when goods go elsewhere |
| What the API does now | No route serves them. The create proposal (`p02-customers-vendors.html:123`, docs only) carries `email` and `phone` on create; nothing reads them. Branch `5919884`'s operated-party read has `trade_names` (possibly the alias) but no contact points |
| What is missing | Reads of contact points, alias and ship-to; your decisions on fax and alias |
| Expected behaviour | When their event comes: the party read returns them, dated |
| Evidence | `main.py` @ `9f9e1a6` (3 routes); `p02-customers-vendors.html`; branch `5919884` `OperatedParty` model; Shivaprasad's reply of 7-Dec (`deliverables/shivaprasad/event-001/what_we_need_by_screen.md`) |
| Steps to reproduce | As F-shivaprasad-04 |
| Suggested correction | Plan them with the party reads of F-shivaprasad-03 / -04; no change needed for Event 001 |
