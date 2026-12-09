# Meeting 07-Dec-2026: team progress (migration, P&C needs, invoice routes, how apps call the engines)

Raw speech-to-text: [2026-12-07_transcript_raw.txt](2026-12-07_transcript_raw.txt) (about 1 h 50 min). It is rough, and most speakers come through the room microphone ("Colligence Admin"), so who said what is often not clear. "ICAT / IKETH / IQ" = the **Aikyat engine**; "Udu / Udo" = **Odoo**; "PNC / POC" = **P&C**; "Aaron / Aryan" = the **engine owner**. This summary is our reading of the transcript; correct it if it is wrong. (Bijay shared the transcript on 8-Dec; the note was written on 9-Dec.)

## What was said

1. **Migration from another ERP (the connector work).**
   - The question: what is the smallest set of books that lets us rebuild a client's accounts in Aikyat? Hypothesis: Day Book + opening balances + chart of accounts.
   - Two steps: **build** (mostly deterministic) and **prove** (checks; AI helps here). A book is *necessary* if removing it breaks a check, a set is *sufficient* if all checks pass.
   - A CA will not sign off a migration. The client's own accounts team / CEO signs off, based on our assurance report.
   - **Current year must match exactly. Earlier years are for reference and intelligence only.** If earlier years don't match, say so and ask the client to keep one licence of the old software for audits. A confidence score per ERP decides when we can say "delete the old software".
   - Complexities listed: cutover or full history, number of years, books, branches, ERP versions; and a later "live" (continuous) migration while the client still uses parts of the old ERP.
2. **P&C needs raised by the makers (Tally, Zoho, QuickBooks and others).**
   - **Bill-to and ship-to addresses.** Today a party has one address, so an invoice can't show a different ship-to. Proposal: P&C's business location gets a purpose code. Discussion: a party has only **billing and shipping** addresses (many, each tagged, one default); an invoice has four (our bill-from / dispatch-from, their bill-to / ship-to). Addresses of a third party we don't trade with are not stored as a party.
   - **GST registration type** (regular, composition, SEZ…; about 8–9 kinds) is not in P&C. Options: a registration-type code on the party's identifier row (per scheme, e.g. IN GST), or keep it in taxation. GST *treatment* of one invoice belongs to taxation. Not decided.
   - **Jurisdictions**: state codes like IN-KA, and finer ones (city tax, US FIPS codes); to think through.
3. **Ways an invoice is made** (Zoho 7 routes, others ~10): direct, from quotation, from sales order, from delivery challan, recurring, billable cost, copy / memorize, billing schedule / milestones, import from file. Leads and prospects belong in CRM, not P&C; someone becomes a party when we invoice them.
4. **How apps call the engines.** There is no single door any more: **one door per engine** (P&C, accounting, later sales). The app splits a document's fields and calls each engine in its own order (orchestration on the caller side). The engine owner had added the GET APIs, so entries can be read back.
5. **Where invoices are kept.** Ayush asked where an invoice document is saved (not in the maker app). Answer: in an engine (sales, not built yet; a generic API for now). A scanned or printed copy can be a file (e.g. S3) with its record kept separately.
6. **Same event, same entries.** "Five branches of one restaurant, one recipe": the same business event must give the same entries in every maker app; if not, it is a bug in that app. Our apps may look like Tally / Zoho / Odoo but must not copy their look or names.

## Decisions and directions

| ID | What |
| --- | --- |
| M7-D1 | Migration: current year exact; earlier years for reference; the client signs off on our assurance report |
| M7-D2 | A party has billing and shipping addresses (many, tagged, one default); an invoice carries four |
| M7-D3 | GST registration type: where it lives is open (P&C identifier row or taxation) |
| M7-D4 | One door per engine; the app orchestrates the calls |
| M7-D5 | The invoice document is kept by an engine, not by the maker app |
| M7-D6 | Same business event → same entries in every maker app |

## What this changes for us
- Our app must call P&C and the engine separately and say in which order (we do: P&C first for the parties, then the engine).
- Ship-to and registration type stay as open items with Shivaprasad (our P3, and the ship-to file in `deliverables/shivaprasad/`).
- The invoice should be kept by the engine: done on 8-Dec when the engine added billing documents.
