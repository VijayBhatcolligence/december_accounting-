# Digest · group folders (`tally-maker-app/`, `checker-app/`, `how-to-add-your-work.md`) and `reference/`

Engine repo `accounting-anchor` @ `f98e5ac`. Read 11-Dec-2026 by knowledge-keeper (task #18).

| Doc | Read |
| --- | --- |
| [`tally-maker-app/README.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/tally-maker-app/README.md) (the only file in our folder) | full |
| [`checker-app/README.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/checker-app/README.md) | full |
| [`how-to-add-your-work.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/how-to-add-your-work.md) | full |
| [`reference/README.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/reference/README.md) | full |
| [`reference/Sales_UAT_Tally_Zoho_Odoo_QuickBooks.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/reference/Sales_UAT_Tally_Zoho_Odoo_QuickBooks.md) (Swasthik, 01-Dec) | full (the `.pdf` copy not read) |
| [`reference/Van_Sales_UAT_Scenarios_E_F.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/reference/Van_Sales_UAT_Scenarios_E_F.md) (10-Dec) | full |
| [`reference/Samples_POS_Fixed_Asset_UAT_Scenarios_G_H_I.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/reference/Samples_POS_Fixed_Asset_UAT_Scenarios_G_H_I.md) (11-Dec) | full |
| `reference/Accounts_Executive_Task_Master_Accounting_Event_Library_v2.xlsx` | **not read** (our `02_events/event_library_v2.xlsx` is the copy we follow; identity not checked) |
| `zoho-maker-app/`, `quickbooks-maker-app/` READMEs | full (same text as ours, other product) |

## Our folder and the group's working rules

| Tag | Class | Point | Source |
| --- | --- | --- | --- |
| D-TMA-01 | C (group README) | Tally maker owner: Vijay. Shaped like Tally so a Tally accountant needs no training; reads and writes the engine through a translation layer, **on its own copy of the engine** | tally-maker-app/README 1–6 |
| D-TMA-02 | C | Each event: same entries into real Tally and our app; reports must match. Build what each event needs. Raise engine gaps as tickets. Note how Tally stores and shows entries and its chart. Free / trial Tally; flag any purchase. Sample data only | tally-maker-app/README 8–12 |
| D-HOW-01 | P ("a proposal, to confirm at today's 6:30") | Each owner's folder holds `README.md` with status, findings, **progress per event**, and **tickets for the Accounting Engine** | how-to 3, 61–66 |
| D-HOW-02 | P | "The engine is the one backend for every app; **no app has its own**" | how-to 32 |
| D-HOW-03 | P | Maker **app code lives in `aikyat-reference-role-apps-poc`**, branch `accounting-anchor`, `apps/accounting/tally-maker-app/`; deployed only once listed in `role-apps.json`; older `role-app-*` repos not used | how-to 47–59 |
| D-HOW-04 | P | Gaps: write them as tickets in your folder and bring them to the 6:30 meeting; don't edit another person's folder | how-to 117–119 |
| D-HOW-05 | P | Docs-only changes to your own folder may be pushed straight to `accounting-anchor`; code via PR reviewed by the engine owner | how-to 83–111 |
| D-CHK-01 | O | Checker app (Manoj): one Aikyat checker or one per product; reports in each product's format — open | checker-app/README 17–20 |
| D-CHK-02 | S by D-DEC-14 (no checker app, 4-Dec) | Checker app as where the Accounts Manager approves | checker-app/README 17 vs decisions.md decision 14 |

## Sales UAT (Swasthik, 01-Dec) — the shared scenario

| Tag | Class | Point | Line |
| --- | --- | --- | --- |
| D-UAT-01 | C (group reference) | Main scenario: Ganesh Engineering, 12 steps, 9 events; Ganesh ledger closes at nil; 6,01,210 = 6,01,210 | 26–48 |
| D-UAT-02 | C | Step 5 Event 001: SI/26-27/0420 **with IRN**, "created from the challan"; 4 lines 5,90,000 | 39 |
| D-UAT-03 | C | Step 3 advance: Dr HDFC / **Cr "Advance from Customers – Ganesh"**; step 6 adjustment against it | 37, 40 |
| D-UAT-04 | D (product table) | Tally's way of an advance: **"Receipt with bill-wise 'Advance'"** | 94 |
| D-UAT-05 | C | Step 4: perpetual posts COGS at the delivery challan; periodic moves quantity only | 38 |
| D-UAT-06 | C | "Inventory perpetual or periodic? **Decided: both.** Run the main scenario once in each mode" | 111 |
| D-UAT-07 | C | Step 8 return: **Dr Sales Returns** 25,000 + GST / Cr Ganesh 29,500, against SI/0420 | 42 |
| D-UAT-08 | C | Step 10 EV-009: **Dr Discount Allowed 10,000 / Cr Ganesh**, no GST change; type table calls it a "financial credit note" | 19, 44 |
| D-UAT-09 | C | Step 11 receipt 4,61,710 allocated to SI/0420 and the debit note | 45 |
| D-UAT-10 | C | Scenario A: **Chennai Agencies (33)**, 4,00,000 + IGST 72,000 | 56 |
| D-UAT-11 | C | Scenario B: Prestige AMC 60,000; receipt Dr HDFC 69,600 / Dr TDS Receivable 1,200 / Cr Prestige 70,800 | 57 |
| D-UAT-12 | C | Scenario D: Dr Cash in Hand 23,600 …; one summary voucher per counter per day; ₹2,00,000 cash warning; B2C | 59 |
| D-UAT-13 | D | Tally per step: Quotation = Sales Order titled "Quotation"; Delivery Note; Sales voucher item or accounting mode; Credit / Debit Note vouchers; Receipt with bill-wise; cash sale = "Sales voucher to cash, or a POS voucher type" | 89–101 |
| D-UAT-14 | C | Build a step only if the product has it; "Nobody builds a workaround screen a product does not have" | 87 |
| D-UAT-15 | O | Which TallyPrime release is the reference | 110 |
| D-UAT-16 | P (deferred) | e-invoice / e-way sandbox: not needed for the first build; IRN and e-way numbers typed by hand in tests | 112 |
| D-UAT-17 | C | Developers split by product; all four post to the same engine | 113 |

## New scenarios E–I (Swasthik, 10/11-Dec)

| Tag | Class | Point | Source |
| --- | --- | --- | --- |
| D-UAT-18 | C (group reference) | Van sales E/F: godowns as vans, a van invoice series each, van cash accounts, stock transfer to van (no posting), day-end van settlement with shortage to "Salesman Recoverable"; new event ids "to be added to the library" | Van E/F, set-up and tables |
| D-UAT-19 | C | Small cash shops are billed to the route's **"Cash Customer – Route 12"** (one common customer); a shop gets its own party only for credit, GSTIN or tracking | Van E/F, set-up note |
| D-UAT-20 | C | Pending (unapproved) customer: cash only, credit blocked | Van E step 6 |
| D-UAT-21 | C | Pre-sell F: invoice follows the delivered quantity; order short-closed with a reason; day 1 has no accounting entries | Van F steps 4–5, 9 |
| D-UAT-22 | C | Free samples G: no sale; perpetual Dr Sales Promotion / Cr Inventory; periodic Cr Purchases (samples withdrawn); ITC reversal s.17(5)(h) generated, not typed | G steps 2–3 |
| D-UAT-23 | C | POS H: bills held in a POS day file; one summary voucher per counter per day at Z report; cash difference to Cash Short/Excess with approval | H steps 2–5 |
| D-UAT-24 | C | Fixed-asset sale I: depreciation to date; s.18(6) higher of reduced ITC or tax on value; loss / profit separate, not netted; asset picked from the register | I-1, I-2 |

## Tally behaviour claimed (to verify; for Track A)
- Advance in Tally = Receipt with bill-wise "Advance" (D-UAT-04) vs the step-3 posting to a separate "Advance from Customers – Ganesh" ledger (D-UAT-03): both in one document.
- Quotation = Sales Order with the title "Quotation" (line 92).
- Cash sale = Sales voucher to cash, or a POS voucher type (line 101).
- Sources cited by the UAT: TallyPrime help pages on Sales Order and Delivery Note (line 105).
