# Event 001 · TallyPrime's party fields vs Parties and Contacts

4 December 2026 · Tally maker app (Vijay) to Parties and Contacts · **Draft 2** · the sales invoice · sample data only

**Draft 2 (4 December), after your reply in #Accounting Engine POC and the engine's common form v0.1:**

- Being a customer is now a `party_relationship` with code customer, linked to our company or branch (M13), not a `party_standing`.
- Places marked **†** are in the P&C model but not yet in the engine's P&C slice (PR #69: party, identifiers, addresses, our
  companies, contacts, `party_relationship`). None of them is needed for Event 001.
- The engine's words changed: `customer_party_id` is now `counterparty_id`, `seller_gstin` is now `own_gstin`, and the
  document's own party is picked on the invoice ("From": company or branch). Question 7 is new.
- **Your answers of 4 December (direct message) are in:** our own party is UAT Valves itself (one GSTIN, no branch party);
  CIN is covered (`IN_CIN`); a transporter needs only a relationship code; Mailing Name = legal name. §4 and §5 show what
  is settled and what stays open for the meeting.

## Why this note

For Event 001 the invoice carries only P&C ids: the customer's `party_id` (the counterparty), and our GSTIN as printed. We ran the invoice
in the real TallyPrime and went through every field of the invoice, its sub-screens and the masters behind it. This note
lists the ones that describe a party, a person or a place, and checks whether each has a place in P&C.

- **Tally side:** our TallyPrime run of 3 Dec (company UAT Valves, customer Ganesh Engineering, Sales SI/26-27/0420).
  Screenshots named below (`setup_07` …) are in `deliverables/aryan/event-001/screens/tally/`.
- **P&C side:** `model/logical-model.md` (approved) for the meaning, and the DDL in `runtime/…/db/migrations/` for column
  names (`address_lines`, `administrative_area_code`, `postal_code`, `country_code`), as of 2 Dec; your messages
  of 3 and 4 Dec in #Accounting Engine POC (sample parties, read routes, branches as parties, the engine's slice).
- **Sample data:** the shared parties in `event-001-parties.md`: UAT Valves Private Limited, GSTIN 29AAECU0000U1Z1;
  Ganesh Engineering, GSTIN 29AAECG0000G1Z8, party id `dcd8f864-487a-52aa-81dd-35036b56a146`.
- Which field goes where is **our reading** of the model; please correct it.

**Result:** everything Event 001 needs fits P&C. Of the four gaps (§4), CIN and the transporter are settled; the
registration type and the alias stay open. None blocks Event 001.

## 1. What the engine reads from P&C for Event 001

| Engine fact | Event 001 value | P&C place | Read (your routes, with `?on=2026-12-02`) |
|---|---|---|---|
| `counterparty_id` | `dcd8f864-…` | `party.party_id`, with a customer `party_relationship` to UAT Valves (or its branch) | `GET /parties-and-contacts/parties/{party_id}` |
| `own_gstin` | 29AAECU0000U1Z1 | the From party's `party_identifier` (`IN_GST`, scope `IN-KA`, standing active) | `GET /parties-and-contacts/own-companies` |
| The From party (behind the engine's `book_id`) | UAT Valves Private Limited, `852e36a7-7b30-5886-a207-813198a2f620` | our company itself: one GSTIN, no branch party | `GET /parties-and-contacts/own-companies` |
| `place_of_supply` | 29 | the customer's `business_location.administrative_area_code` `IN-KA` (or its GSTIN's scope) | same as the customer |

## 2. What fits in P&C

### Customer (Tally ledger under Sundry Debtors: `setup_07`; the invoice's Party Details: `invoice_03`)

| Tally field | Event 001 value | P&C place |
|---|---|---|
| Name (ledger name) | Ganesh Engineering | `party.legal_name` (`party_kind` organization) |
| Under Sundry Debtors (being a customer) | customer of UAT Valves | `party_relationship` code customer, linked to UAT Valves or its branch (M13); inactive = the relationship ends |
| Mailing Name | Ganesh Engineering | `party.legal_name`, or a `party_trade_name` † when it is printed under a trade name |
| Address (lines) | as in `event-001-parties.md` | `business_location.address` (`address_lines`) |
| State | Karnataka | `business_location.administrative_area_code` `IN-KA` |
| Country | India | `business_location.country_code` `IN` |
| Pincode | as in `event-001-parties.md` | `business_location.postal_code` |
| PAN/IT No. | AAECG0000G | `party_identifier` `IN_PAN`, scope `IN` |
| GSTIN/UIN | 29AAECG0000G1Z8 | `party_identifier` `IN_GST`, scope `IN-KA`, standing `active`, `since` |
| Registration type: Unregistered/Consumer | (not this customer) | `party_identifier` `IN_GST` with standing `none_held` |
| Telephone, e-mail (not on the screen in this run) | (empty) | `contact_point` † on the party's general Destination |
| Contact person (not on the screen in this run) | (empty) | Person `contact` + `contact_party_association` † |

### Ship-to (consignee) on the invoice (Tally's XML; e-Way Bill)

| Tally field | Event 001 value | P&C place |
|---|---|---|
| Consignee = the buyer | Ganesh Engineering, same address | the customer's `business_location` with a ship-to `purpose` |
| Consignee at another address of the buyer | (not used) | another `business_location` of the same party |
| Consignee is another party | (not used) | that party, its location, and a `party_relationship` if one is needed |

### Our company (Create Company: `setup_01`; GST Registration: `setup_03`)

| Tally field | Event 001 value | P&C place |
|---|---|---|
| Company Name, Mailing Name | UAT Valves Private Limited | `operated_party` → `party.legal_name`; `legal_form_code` `IN_PVT_LTD` |
| Address, State, Country, Pincode | as in `event-001-parties.md`; Karnataka, India | `business_location` of our party (`address_lines`, `administrative_area_code` `IN-KA`, `postal_code`, `country_code`) |
| Telephone, Mobile, E-mail, Website | (empty) | `contact_point` † on our general Destination |
| GST Registration "Karnataka Registration": State, GSTIN | Karnataka, 29AAECU0000U1Z1 | `party_identifier` `IN_GST`, scope `IN-KA`, on UAT Valves itself (one GSTIN, so no branch party). A company with GSTINs in several states has a branch party per state (as Aikyat Biscuits: Bengaluru, Hosur) |
| PAN (PAN/CIN Details master) | (empty) | `party_identifier` `IN_PAN`, scope `IN` |

### Other parties, people and places on the invoice (`invoice_02`, `invoice_04`; Tally's XML)

| Tally field | Event 001 value | P&C place |
|---|---|---|
| Transporter Name | None | an organization `party`; its standing is §4 G3 |
| Carrier Name/Agent (Dispatch Details) | (empty) | the same: a `party` (Tally keeps it as text) |
| Dispatch from (e-Way Bill; Tally fills our address) | our company's address | our `business_location` with a dispatch `purpose` |
| Ship to (e-Way Bill) | the buyer's address | the customer's ship-to `business_location` |
| Godown on the item line | Main Location | our `business_location`; the godown and its stock stay with inventory (your model: a location does not become the warehouse) |
| Made by, Approved by (not on Tally's screen; our maker and checker) | Accounts Executive, Accounts Manager | Person `contact` (people from the Control Plane, your `/people` read) |

### Tally's printed invoice header, from P&C alone

```
Buyer (Bill to)
Ganesh Engineering              ← party.legal_name (or party_trade_name †)
<address lines>                 ← business_location.address
Bengaluru, Karnataka, <pincode> ← administrative_area_code IN-KA, postal_code
GSTIN/UIN: 29AAECG0000G1Z8      ← party_identifier IN_GST, in force on the invoice date
State Name: Karnataka, Code: 29 ← IN-KA ↔ GST state code 29
```

As Tally does, the invoice copies these when it is saved (your rule "keep what you used"); it reads them with
`?on=<invoice date>`.

## 3. Outside P&C by design (not asked of you)

Your model leaves customer and supplier accounts and commercial terms outside P&C; Aryan agreed where these go.

| Tally field | Event 001 value | Where it goes |
|---|---|---|
| Maintain balances bill-by-bill; Default credit period; Check for credit days | Yes; 30 Days; No | Sales (the agreement) |
| Provide bank details | No | Banking |
| The ledger itself ("Under Sundry Debtors" as an account), Opening balance | Trade Receivables | The engine (the customer's account) |
| Place of Supply on the invoice (may be changed there) | Karnataka | The invoice; P&C gives the default from the customer's state |
| Godown stock; e-Way Bill numbers, vehicle, transport document | Main Location; (empty) | Inventory; our app |

## 4. Gaps: Tally data with no clear place in P&C

| # | Tally data | Example | What P&C has | The gap | Blocks Event 001? |
|---|---|---|---|---|---|
| G1 | **Registration type** of a GST-registered party: Regular, Composition, SEZ (and others in Tally's list) | Regular | `IN_GST` standings active / suspended / cancelled / none_held. Your model says taxpayer types "are registration classifications, not GST standings" | No field for the classification. Tally shows it on the ledger and on every invoice's Party Details, and it changes the tax (a sale to an SEZ unit is zero-rated) | No: Ganesh is Regular and the engine does not take it. Needed in round 2 |
| G2 | **Alias** of a ledger | (empty) | `party.legal_name`, `party_trade_name`, `business_location.display_name` | No second name for search that is neither legal nor trading name | No |
| G3 | **Transporter**: its role and the **Transporter ID** (the e-Way Bill id of a transporter without a GSTIN) | (none in the run) | `party_relationship` codes, an open list; identifier schemes `IN_PAN`, `IN_GST`, `IN_CIN` | **Settled (4 Dec):** a transporter is a `party_relationship` with a new code, nothing new needed. A Transporter ID scheme is added when a scenario needs it | No |
| G4 | **CIN** of our company (Tally's PAN/CIN Details) | (empty) | the `IN_CIN` scheme, already in the engine | **Settled (4 Dec):** covered | No |

## 5. Questions for P&C

| # | Question | Our suggestion | Status (4 Dec) |
|---|---|---|---|
| 1 | The party ids of our company and of its Karnataka branch (PC-E)? | Send them with the shared sample data | **Answered:** UAT Valves itself, `852e36a7-7b30-5886-a207-813198a2f620`; one GSTIN, no branch party |
| 2 | Where does the GST registration type (G1) live: P&C, or Taxation? | With the GSTIN in P&C, dated, since Tally prints it from the party | Open: for the meeting |
| 3 | Is our mapping of the ship-to right: a `business_location` with a ship-to purpose, and another party when the goods go to someone else? | Yes | Open: ship-to, dispatch-from and the default address, for the meeting |
| 4 | Mailing Name: `legal_name`, or a `party_trade_name`? | Legal name; a trade name only when the party trades under one | **Agreed** |
| 5 | Alias (G2), transporter (G3), CIN (G4): add when a scenario needs them? | Yes; none is needed for Event 001 | G3, G4 settled; alias / display name open, for the meeting |
| 6 | `made_by` and `approved_by`: Person contact ids from your `/people` read, used by every app and the engine? | Yes: one person id everywhere | Open: with Aryan, for the meeting |
| 7 | The From picker: who may act for which own party (company or branch)? The engine's decision 10 leaves the owner open: P&C or Foundry. | P&C, as contacts associated with our company or branch; until then, all own parties of the workspace | Not answered yet |
