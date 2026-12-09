# Event 001 · the fields that go to Parties and Contacts, screen by screen

07-Dec-2026 · Bijay (Tally maker app) for Shivaprasad · **draft 2, after your reply on Cliq (7-Dec, 15:53)**

**The rule we sorted by:**
- **P&C holds the parties.** Our company is a party, and so is the customer. The customer is a party with no book.
- **The engine holds the books.** Only our own company has a book, and the engine borrows party details from P&C by id.
- So everything that describes **a party** (name, addresses, contacts, PAN, GSTIN and its GST registration details,
  being a customer) is listed here.

TallyPrime shows **220 fields** on the Event 001 screens:

| Where | Fields |
|---|---:|
| **P&C (this file)** | **35** |
| The engine (Aryan's file) | 69 |
| Neither: the fields still to sort (`decision/event-001/decision_box.md`) | 116 |

**What changed after your reply (7-Dec):**
- the 8 GST compliance settings moved to Taxation (decision file);
- the e-Way Bill "Dispatch from" and "Ship to" addresses came in (2 fields);
- C3 is filled in;
- S1, S2, S4 are answered; Fax is marked "to discuss";
- we now use your Ganesh values.

A field is in one file only.

**This is our best sorting, from what we know of P&C and the engine. Please correct it:** mark any field that is not
yours, any we put elsewhere that is yours, and anything we described wrongly. We will move it.

**How to read:**
- **W** = our screen writes it to you; **R** = our screen reads it from you. For Event 001 our screens **pick** the
  sample parties (your answer to S1), so everything is R. "Later W" means the screen writes it once create (C4) or
  change (C6) exist.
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


## Where it stands after your reply (7-Dec)

| Status | Fields | Which |
|---|---:|---|
| **Ready**: a route gives it today (C1, C2, C3) | 19 | Names, mailing names, state, country, PAN, GSTIN and status, the company list, and the customers of our company |
| **Waits for the street and PIN** you offered to add to the sample parties | 6 | Our company's address and PIN, Ganesh's address and PIN, his address on the invoice, and our address as the e-Way Bill's "Dispatch from" |
| **Agreed, to confirm the route returns it** | 3 | Registration type (with the GSTIN, dated): on our registration, on Ganesh, and on the invoice's Party Details |
| **Later**: P&C holds them, not used in Event 001 | 4 | Telephone, Mobile, E-mail, Website |
| **Open** | 3 | Fax (to discuss), alias (display name being decided), Ship to on the e-Way Bill (your ship-to proposal) |
| **Total** | **35** | |

Event 001 writes nothing to P&C: our screens pick the sample parties (S1). Writing comes with C4 (create) and C6
(change).

---

## S1 · Company Creation (Alt+K > Create) · `setup_01` · 11 fields

Our company as a party. Its book (currency, financial year) is the engine's.

| Field on the screen | Event 001 value | What it is for you | W/R | Route | Ready? |
|---|---|---|---|---|---|
| Company Name | UAT Valves Private Limited | Our own party's `legal_name` | R (pick, S1) | C1, C4 | **Ready** (C1) |
| Mailing Name | UAT Valves Private Limited | = the legal name (agreed 4-Dec) | R; later W | C1, C4 | **Ready** (C1) |
| Address | Plot 18, Peenya Industrial Area / Bengaluru | Our `business_location` | R; later W | C1, C4 | Waits: street + PIN in the sample party (you offered) |
| State | Karnataka | `administrative_area_code` `IN-KA` | R; later W | C1, C4 | **Ready** (C1) |
| Country | India | `country_code` `IN` | R; later W | C1, C4 | **Ready** (C1) |
| Pincode | 560058 | `postal_code` | R; later W | C1, C4 | Waits: street + PIN in the sample party |
| **Later:** Telephone · Mobile · E-mail · Website (4) | – | `contact_point`s of our party, held by you; they reach the engine on demand (your reply 7-Dec) | R; later W | C1, C4 | Later: contact points, not in Event 001 |
| **Later:** Fax (1) | – | **To discuss** (your reply 7-Dec) | – | – | Open: to discuss |

## S1b · Change Company (F3, Alt+K > Change) · 1 field

| Field on the screen | Event 001 value | What it is for you | W/R | Route | Ready? |
|---|---|---|---|---|---|
| The company names | UAT Valves Private Limited | **Our own companies** | R | C1 | **Ready** (C1) |

## S3 · GST Registration (Create > Statutory Masters) · `setup_03` · 4 fields

Our company's **GST registration**. Per your reply (7-Dec), only these four are P&C. The other 8 fields on this screen
are compliance settings and belong to **Taxation**:
- Assessee of Other Territory, GSTR-1 periodicity;
- GST username, mode of filing;
- e-Invoicing;
- the three e-Way Bill settings.

They are now in the decision file.

Tally also lets the user change the registration later: once it exists, Create (or Alter) > GST Registration opens it
as "GST Registration Alteration" (`setup_03`). So the registration type is written at creation (C4) and can change
later, dated (C6).

| Field on the screen | Event 001 value | What it is for you | W/R | Route | Ready? |
|---|---|---|---|---|---|
| GSTIN/UIN | 29AAECU0000U1Z1 | `party_identifier` `IN_GST` on our party, scope `IN-KA`. The engine gets it in the entry as `own_gstin` | R (pick, S1) | C1 | **Ready** (C1) |
| State | Karnataka | The GSTIN's scope | R | C1 | **Ready** (C1) |
| Registration status | Active | The identifier's standing: active | R | C1 | **Ready** (C1) |
| Registration type | Regular | With the GSTIN, dated (your answer to S4) | R; later W (C6) | C1, C6 | Agreed (S4); to confirm C1 returns it |

## S6 · Ledger under Sundry Debtors: Ganesh Engineering (the customer) · `setup_07` · 10 fields

**The customer is a party with no book.** The field "Under: Sundry Debtors" carries two things:
- **being a customer of UAT Valves** is yours: a `party_relationship` customer (R, C3; later W, C4);
- the account part (Trade Receivables) is in Aryan's file.

| Field on the screen | Event 001 value | What it is for you | W/R | Route | Ready? |
|---|---|---|---|---|---|
| Name | Ganesh Engineering | The customer party's `legal_name` | R (pick, S1) | C2, C4 | **Ready** (C2) |
| (alias) | – | A display name, for search: **being decided** (your reply to S5) | – | – | Open: display name being decided |
| Mailing Name | Ganesh Engineering | = the legal name | R; later W | C2, C4 | **Ready** (C2) |
| Address | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru | The customer's `business_location` | R; later W | C2, C4 | Waits: street + PIN in the sample party |
| State | Karnataka | `IN-KA` | R; later W | C2, C4 | **Ready** (C2) |
| Country | India | `IN` | R; later W | C2, C4 | **Ready** (C2) |
| Pincode | 560044 | `postal_code` | R; later W | C2, C4 | Waits: street + PIN in the sample party |
| PAN/IT No. | **AAECG0000G** (your sample; the Tally run used another value) | `IN_PAN` | R (pick, S1) | C2 | **Ready** (C2) |
| Registration type | Regular | With the GSTIN, dated (S4) | R | C2 | Agreed (S4); to confirm C2 returns it |
| GSTIN/UIN | **29AAECG0000G1Z8** (your sample) | `IN_GST`, scope `IN-KA` | R (pick, S1) | C2 | **Ready** (C2) |

## S10 · Sales voucher: Party A/c name, Party Details, e-Way Bill addresses · `invoice_01`, `invoice_03`, `invoice_04` · 9 fields

Party A/c name: the **list to pick from** is yours, the customers of our company (R, C3). The picked party's id goes
to the engine as `counterparty_id`.

| Field on the screen | Event 001 value | What it is for you | W/R | Route | Ready? |
|---|---|---|---|---|---|
| Party Details: Buyer (Bill to) | Ganesh Engineering | The party **as on the invoice date** (`?on=2026-12-02`) | R | C2 | **Ready** (C2) |
| Party Details: Mailing Name | Ganesh Engineering | The same | R | C2 | **Ready** (C2) |
| Party Details: Address | 12, 3rd Main, Rajajinagar Industrial Estate / Bengaluru | The same | R | C2 | Waits: street + PIN in the sample party |
| Party Details: State | Karnataka | The same | R | C2 | **Ready** (C2) |
| Party Details: Country | India | The same | R | C2 | **Ready** (C2) |
| Party Details: GST Registration type | Regular | The same (S4) | R | C2 | Agreed (S4); to confirm C2 returns it |
| Party Details: GSTIN/UIN | 29AAECG0000G1Z8 | `IN_GST` in force on the invoice date | R | C2 | **Ready** (C2) |
| e-Way Bill: Dispatch from (Place of Party) | – (Tally fills our address) | Our address, from P&C; the e-Way Bill keeps a copy (your reply 7-Dec, ship-to proposal) | R | C1 | Waits: street + PIN of our company |
| e-Way Bill: Ship to (Place of Party) | – (Tally fills the buyer's address) | The customer's ship-to address, from P&C; the e-Way Bill keeps a copy | R | C2 | Open: your ship-to proposal |

Also read (not a Tally field): **who saved the invoice** (`made_by`), a person id (S3, C5).

---

## The routes we need from you

| # | Route | Status, as we know it | Used by |
|---|---|---|---|
| C1 | Our own companies, with their GST registrations (`GET /parties-and-contacts/own-companies`) | exists in the engine's P&C slice | S1, S1b, S3 |
| C2 | One party on a date (`GET /parties-and-contacts/parties/{id}?on=`) | exists | S6, S10 |
| C3 | The customers of our company: `GET /parties-and-contacts/parties?relationship=customer&with_party_id=<our company id>` | **exists** (#69 merged, your reply 7-Dec) | S6, S10 |
| C4 | Create a party with its location, identifiers, registration details and the customer relationship (your Proposal 2, `POST /parties`) | proposal | S1, S3, S6 (question S1) |
| C5 | People (`/people`) | in the P&C service, **not in the engine yet** (your reply 7-Dec) | `made_by` |
| C6 | Change a party's details, dated: its registration type; later its address and contacts | not seen yet | S3 alteration (added 7-Dec); later events |

## Our questions to you, and your answers (7-Dec)

| # | Question | Your answer | What we do |
|---|---|---|---|
| S1 | Do our screens create parties, or only pick them? | **Pick the sample parties for Event 001; create comes later** | Our screens pick UAT Valves and Ganesh; create waits for C4 |
| S2 | Ganesh's sample values differ | **Use ours (29AAECG0000G1Z8); yours may be a real taxpayer's** | Done in our app (7-Dec): Ganesh now has 29AAECG0000G1Z8 / AAECG0000G. The Tally run and its screenshots still show the old values (Bijay to decide) |
| S3 | `made_by`: a person id from your `/people`? | C5 is not in the engine yet | Our app sends its own user until C5 is there |
| S4 | Do the GST registration's details sit with the GSTIN in P&C? | **Registration type: yes, with the GSTIN, dated. The other 8 are Taxation** | S3 cut to 4 fields; the 8 moved to the decision file |
| S5 | Alias as a display name? | **Being decided now** | Open |

**Your offer:** add the street and PIN of UAT Valves and Ganesh to the sample parties. Yes, please: then our screens
show only your values.
