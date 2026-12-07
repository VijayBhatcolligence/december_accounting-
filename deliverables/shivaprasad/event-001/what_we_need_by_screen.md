# Event 001 · the fields that go to Parties and Contacts, screen by screen

07-Dec-2026 · Bijay (Tally maker app) for Shivaprasad · **draft for the meeting, not sent**

**The rule we sorted by:**
- **P&C holds the parties.** Our company is a party, and so is the customer. The customer is a party with no book.
- **The engine holds the books.** Only our own company has a book, and the engine borrows party details from P&C by id.
- So everything that describes **a party** (name, addresses, contacts, PAN, GSTIN and its GST registration details,
  being a customer) is listed here.

TallyPrime shows **220 fields** on the Event 001 screens:

| Where | Fields |
|---|---:|
| **P&C (this file)** | **41** |
| The engine (Aryan's file) | 69 |
| Neither: the fields still to sort (`decision/event-001/decision_box.md`) | 110 |

A field is in one file only.

**This is our best sorting, from what we know of P&C and the engine. Please correct it:** mark any field that is not
yours, any we put elsewhere that is yours, and anything we described wrongly. We will move it.

**How to read:**
- **W** = our screen writes it to you; **R** = our screen reads it from you. Your routes only read today, so every W
  stays an R until you answer S1.
- **C1 … C5** are the routes; **S1 … S5** are our questions (both at the end).
- Each screen has **Event 001** rows (used in this run) and **Later** rows (Tally shows them, Event 001 leaves them
  empty; yours when their event comes).
- The mapping to your model: [fields-for-parties-and-contacts.md](fields-for-parties-and-contacts.md) (Draft 2).
  Proof: `deliverables/aryan/event-001/screens/tally/`.

Two parties appear in Event 001:
- **our company**, UAT Valves Private Limited (`852e36a7-…`);
- **the customer**, Ganesh Engineering (`dcd8f864-…`).

**These screens need nothing from you:**
- F11 Features;
- the ledgers Sales – Domestic, Output CGST and Output SGST (they are accounts);
- Unit, Stock Item, Voucher Type;
- Day Book and Trial Balance.

---

## S1 · Company Creation (Alt+K > Create) · `setup_01` · 11 fields

Our company as a party. Its book (currency, financial year) is the engine's.

| Field on the screen | Event 001 value | What it is for you | W/R | Route |
|---|---|---|---|---|
| Company Name | UAT Valves Private Limited | Our own party's `legal_name` | W or R (S1) | C1, C4 |
| Mailing Name | UAT Valves Private Limited | = the legal name (agreed 4-Dec) | W or R | C1, C4 |
| Address | Plot 18, Peenya Industrial Area / Bengaluru | Our `business_location` | W or R | C1, C4 |
| State | Karnataka | `administrative_area_code` `IN-KA` | W or R | C1, C4 |
| Country | India | `country_code` `IN` | W or R | C1, C4 |
| Pincode | 560058 | `postal_code` | W or R | C1, C4 |
| **Later:** Telephone · Mobile · Fax · E-mail · Website (5) | – | `contact_point`s of our party. Not in the engine's slice yet; no fax route | W or R | C1, C4 |

## S1b · Change Company (F3, Alt+K > Change) · 1 field

| Field on the screen | Event 001 value | What it is for you | W/R | Route |
|---|---|---|---|---|
| The company names | UAT Valves Private Limited | **Our own companies** | R | C1 |

## S3 · GST Registration (Create > Statutory Masters) · `setup_03` · 12 fields

Our company's **GST registration**: the GSTIN and everything Tally keeps with it.

| Field on the screen | Event 001 value | What it is for you | W/R | Route |
|---|---|---|---|---|
| GSTIN/UIN | 29AAECU0000U1Z1 | `party_identifier` `IN_GST` on our party, scope `IN-KA`. The engine gets it in the entry as `own_gstin` | W or R (S1) | C1, C4 |
| State | Karnataka | The GSTIN's scope | R | C1 |
| Registration status | Active | The identifier's standing: active | W or R | C1, C4 |
| Registration type | Regular | The registration's type: Regular, Composition, SEZ … (gap G1 of 4-Dec; S4) | W or R | C1, C4 |
| Assessee of Other Territory | No | An attribute of the registration (S4) | W or R | C1, C4 |
| Periodicity of GSTR-1 | Monthly | The registration's return frequency (S4) | W or R | C1, C4 |
| GST Username | – | The registration's login name on the GST portal (S4) | W or R | C1, C4 |
| Mode of Filing | Not Applicable | How the returns are filed (S4) | W or R | C1, C4 |
| e-Invoicing applicable | No | Whether this registration must issue e-invoices (S4) | W or R | C1, C4 |
| e-Way Bill applicable | Yes | Whether e-Way Bills apply to this registration (S4) | W or R | C1, C4 |
| e-Way Bill: Applicable from | 1-Apr-26 | Since when (S4) | W or R | C1, C4 |
| e-Way Bill: Applicable for intrastate | Yes | Also within the state (S4) | W or R | C1, C4 |

## S6 · Ledger under Sundry Debtors: Ganesh Engineering (the customer) · `setup_07` · 10 fields

**The customer is a party with no book.** The field "Under: Sundry Debtors" carries two things:
- **being a customer of UAT Valves** is yours: a `party_relationship` customer (W or R, C3, C4);
- the account part (Trade Receivables) is in Aryan's file.

| Field on the screen | Event 001 value | What it is for you | W/R | Route |
|---|---|---|---|---|
| Name | Ganesh Engineering | The customer party's `legal_name` | W or R (S1) | C2, C4 |
| (alias) | – | A second name, for search (gap G2 of 4-Dec; S5) | W or R | C2, C4 |
| Mailing Name | Ganesh Engineering | = the legal name | W or R | C2, C4 |
| Address | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru | The customer's `business_location` | W or R | C2, C4 |
| State | Karnataka | `IN-KA` | W or R | C2, C4 |
| Country | India | `IN` | W or R | C2, C4 |
| Pincode | 560044 | `postal_code` | W or R | C2, C4 |
| PAN/IT No. | AAPFG7315M (yours: AAECG0000G, S2) | `IN_PAN` | W or R | C2, C4 |
| Registration type | Regular | The customer's GST registration type (S4) | W or R | C2, C4 |
| GSTIN/UIN | 29AAPFG7315M1ZQ (yours: 29AAECG0000G1Z8, S2) | `IN_GST`, scope `IN-KA` | W or R | C2, C4 |

## S10 · Sales voucher: Party A/c name and Party Details · `invoice_01`, `invoice_03` · 7 fields

Party A/c name: the **list to pick from** is yours, the customers of our company (R, C3). The picked party's id goes
to the engine as `counterparty_id`.

| Field on the screen | Event 001 value | What it is for you | W/R | Route |
|---|---|---|---|---|
| Party Details: Buyer (Bill to) | Ganesh Engineering | The party **as on the invoice date** (`?on=2026-12-02`) | R | C2 |
| Party Details: Mailing Name | Ganesh Engineering | The same | R | C2 |
| Party Details: Address | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru | The same | R | C2 |
| Party Details: State | Karnataka | The same | R | C2 |
| Party Details: Country | India | The same | R | C2 |
| Party Details: GST Registration type | Regular | The same (S4) | R | C2 |
| Party Details: GSTIN/UIN | 29AAPFG7315M1ZQ (yours: 29AAECG0000G1Z8) | `IN_GST` in force on the invoice date | R | C2 |

Also read (not a Tally field): **who saved the invoice** (`made_by`), a person id (S3, C5).

---

## The routes we need from you

| # | Route | Status, as we know it | Used by |
|---|---|---|---|
| C1 | Our own companies, with their GST registrations (`GET /parties-and-contacts/own-companies`) | exists in the engine's P&C slice | S1, S1b, S3 |
| C2 | One party on a date (`GET /parties-and-contacts/parties/{id}?on=`) | exists | S6, S10 |
| C3 | The customers of our company | not seen yet | S6, S10 |
| C4 | Create a party with its location, identifiers, registration details and the customer relationship (your Proposal 2, `POST /parties`) | proposal | S1, S3, S6 (question S1) |
| C5 | People (`/people`) | exists in the P&C service | `made_by` |

## Our questions to you (about the fields above)

| # | Question | Fields | Our proposal |
|---|---|---|---|
| S1 | **Do our screens create parties, or only pick them?** In Tally the user types the company and each customer; your routes only read today | S1, S3, S6 | Create, through C4, because that is how Tally works. Until C4 exists, the screens pick the two sample parties |
| S2 | **Ganesh's sample values differ.** The Tally run used GSTIN 29AAPFG7315M1ZQ / PAN AAPFG7315M; your shared party has 29AAECG0000G1Z8 / AAECG0000G | S6, S10 | Keep yours; our screen shows them once it reads the party. The engine's facts don't change |
| S3 | `made_by`: a person id from your `/people`, the same in every app? | (not on Tally's screen) | Yes |
| S4 | **The GST registration's details.** Do the type (Regular, Composition, SEZ …), Assessee of Other Territory, GSTR-1 periodicity, GST username, mode of filing, e-Invoicing and e-Way Bill applicability sit with the GSTIN in P&C? On 4-Dec you said P&C does not hold the registration type yet | S3, S6, S10 | Yes, dated, with the `IN_GST` identifier: they describe the registration, and Tally prints the type from the party |
| S5 | **Alias**: a second name for search. A display name in P&C? (gap G2) | S6 | Yes, a display name |
