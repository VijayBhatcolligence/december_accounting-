# F-shivaprasad-01 · Sample parties UAT Valves and Ganesh Engineering have no street and no PIN

Owner: Shivaprasad (P&C) · Drafted: 11-Dec-2026 by external · Status: drafted · **on hold (Q-21, 11-Dec): the engine `pc` is not used on Backend 1.1; kept as information for the engine sample. The 1.1 gaps are F-shivaprasad-03 and -04** · Tested on: the engine's own P&C (`accounting-anchor` @ `f98e5ac`, sample parties from migration `20261203_0041_party_relationship_and_sample_parties.py`, author Shivaprasad). **Hosted P&C: unverified (address pending, Q-10)**

| Point | Detail |
| --- | --- |
| Event | AE-EV-001, Sales invoice to Ganesh Engineering (Event 001) |
| Application screen | S1 Company Creation (Address, Pincode); S6 Ledger Ganesh Engineering (Address, Pincode); S10 Sales voucher > Party Details (Address); S10 > Statutory Details > e-Way Bill "Dispatch from" (our address) |
| User action | Opening the company; picking Ganesh on the invoice; the Party Details and e-Way Bill pop-ups fill from the party |
| Field or function needed | `addresses[].address_lines` and `addresses[].postal_code` on UAT Valves Private Limited and Ganesh Engineering (6 Event 001 fields) |
| Mandatory or optional | Mandatory for Event 001 parity: Tally shows "Plot 18, Peenya Industrial Area, Bengaluru 560058" and "12, 3rd Main, Rajajinagar Industrial Estate, Bengaluru 560044". The e-Way Bill needs the PIN of dispatch and delivery (distance and validity) |
| Data type and behaviour | Text lines in order; PIN = 6 digits. Read by `GET /parties-and-contacts/parties/{id}?on=` and `GET /parties-and-contacts/own-companies?on=` |
| Why | Tax invoice must carry the recipient's address (Rule 46(e), CGST Rules); e-Way Bill Part A needs the PINs |
| What the API does now | Both parties answer `"address_lines": []`, `"postal_code": null`, locality Bengaluru, state IN-KA. The create route stores both correctly (probe party: `["14, Anna Salai"]`, `600002`, 201), so the model is fine; only the sample data is empty |
| What is missing | The street and PIN values in the two sample parties (you offered to add them on 7-Dec) |
| Expected behaviour | The two reads return the values above (or yours, if you prefer other sample values: we follow yours) |
| Evidence | `team/results/T9_evidence/get_own_companies.json`; Ganesh read 11-Dec (`GET /parties-and-contacts/parties/dcd8f864-…?on=2026-12-02`); `team/results/T12_evidence/post_party_probe.json`; commit `c41a9a8` ("city and PIN for the round-2 customers") did not cover these two |
| Steps to reproduce | `GET /parties-and-contacts/own-companies?on=2026-12-02` and `GET /parties-and-contacts/parties/dcd8f864-487a-52aa-81dd-35036b56a146?on=2026-12-02` with `X-Workspace-Id: sales-uat` → `address_lines: []`, `postal_code: null` |
| Suggested correction | Add the two addresses to the `sales-uat` sample (a new migration, as `c41a9a8` did for the round-2 customers); and the same in the hosted P&C's sample if it has its own |
