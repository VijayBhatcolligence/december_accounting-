# F-shivaprasad-02 · Sample GSTINs have no registration type and no status, though create requires the type

Owner: Shivaprasad (P&C) · Drafted: 11-Dec-2026 by external · Status: drafted · **on hold (Q-21, 11-Dec): the engine `pc` is not used on Backend 1.1; kept as information for the engine sample. The 1.1 gaps are F-shivaprasad-03 and -04** · Tested on: the engine's own P&C (`accounting-anchor` @ `f98e5ac`, sample parties from migration `20261203_0041`). **Hosted P&C: unverified (address pending, Q-10)**

| Point | Detail |
| --- | --- |
| Event | AE-EV-001, Sales invoice to Ganesh Engineering (Event 001) |
| Application screen | S3 GST Registration (Registration status: Active; Registration type: Regular); S6 Ledger Ganesh Engineering (Registration type); S10 Sales voucher > Party Details (GST Registration type) |
| User action | Opening our GST registration; picking Ganesh on the invoice |
| Field or function needed | `identifiers[IN_GST].registration_type_code` = `regular` and `standing_code` = `active` on UAT Valves (29AAECU0000U1Z1) and Ganesh Engineering (29AAECG0000G1Z8) (4 Event 001 fields) |
| Mandatory or optional | Mandatory: the type decides B2B vs B2C on the invoice and in GSTR-1 (agreed with you on 7-Dec, answer S4: "with the GSTIN, dated") |
| Data type and behaviour | Code (`regular`, `composition`, `sez`); standing (`active`, `suspended`, `cancelled`); dated with `since` |
| Why | A Regular buyer's invoice is B2B (GSTR-1 table 4A); composition / SEZ change the treatment |
| What the API does now | Reads give `"registration_type_code": null`, `"standing_code": null`, `"since": null` for both GSTINs. But `POST /parties-and-contacts/parties` refuses a GSTIN without the type: **422 `registration_type_required`** ("Send the registration_type_code of GSTIN …: regular, composition, sez"). With it, 201 and the read returns `regular` / `active` |
| What is missing | The values in the sample data, so the sample obeys the rule the create route enforces |
| Expected behaviour | Both reads return `registration_type_code: "regular"`, `standing_code: "active"` (and a `since`, e.g. 2026-04-01 as the engine's tax registration has) |
| Evidence | `team/results/T9_evidence/get_own_companies.json`; Ganesh read 11-Dec; `team/results/T12_evidence/post_party_no_regtype.json` (422); `team/results/T12_evidence/post_party_probe.json` (201 with `regular`) |
| Steps to reproduce | 1. `GET /parties-and-contacts/parties/dcd8f864-487a-52aa-81dd-35036b56a146?on=2026-12-02` → `registration_type_code: null`. 2. `POST /parties-and-contacts/parties` with an `IN_GST` identifier and no `registration_type_code` → 422 `registration_type_required` |
| Suggested correction | Set `regular` / `active` / since on the sample GSTINs (both parties, and the other `sales-uat` customers) in a new migration |
