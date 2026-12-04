# Sales (India): what the Tally maker app needs from Parties and Contacts

4 December 2026 · Tally maker app (Vijay) to Parties and Contacts · **Draft 1** · Event 001, the sales invoice · sample data only

This lists everything TallyPrime's screens use from Parties and Contacts (P&C) for Event 001, from our run of the
invoice in the real TallyPrime: every field of the invoice, its sub-screens and the masters behind it was checked, and
the ones that belong to a party, a person or a place are here. The engine handover is in `deliverables/aryan/event-001/`, and the Tally screenshots named below are
in its `screens/tally/` folder.

Sample data: the shared parties in `event-001-parties.md`: UAT Valves Private Limited (GSTIN 29AAECU0000U1Z1) and Ganesh
Engineering (GSTIN 29AAECG0000G1Z8, party id `dcd8f864-487a-52aa-81dd-35036b56a146`).

## 1. What the engine needs from P&C

Only ids, and our GSTIN as printed, on every invoice:

| Engine fact | Who | Event 001 value | Needed from P&C |
|---|---|---|---|
| `customer_party_id` | The customer | `dcd8f864-487a-52aa-81dd-35036b56a146` | The party id (have it) |
| `seller_gstin` | Our company's GST registration in the state we bill from | `29AAECU0000U1Z1` | Our GSTIN in force on the invoice date |
| `place_of_supply` | The customer's state | `29` | The customer's state (from its address or GSTIN) on the invoice date |

## 2. Customer: the fields Tally's screens use

From Tally's customer ledger (Create > Ledger, under Sundry Debtors; `setup_07`) and the invoice's Party Details
(`invoice_03`). Tally copies the Party Details onto the invoice when it is saved, so the invoice keeps them as printed.

| Field on Tally's screen | Example (sample) | Used by | Notes |
|---|---|---|---|
| Party id | `dcd8f864-…` | every engine event | Have it |
| Being our customer | Under **Sundry Debtors** | the customer list, Party A/c name on the invoice | The customer standing (PC-A). The account itself is the engine's |
| Name (the ledger name) | Ganesh Engineering | every voucher, lists, reports | Unique in the company |
| Alias | (empty) | search | Optional; another name to find the party by |
| Mailing Name | Ganesh Engineering | Party Details, printed invoice | Usually the legal name |
| Address (lines) | as in `event-001-parties.md` | Party Details, printed invoice | |
| State | Karnataka | Party Details; **decides Place of Supply** | |
| Country | India | Party Details | |
| Pincode | as in `event-001-parties.md` | printed invoice, e-Way Bill | |
| PAN/IT No. | AAECG0000G | the customer ledger (Tax Registration Details) | Also inside the GSTIN (characters 3–12) |
| Registration type | Regular | Party Details; **decides how GST applies** | Regular / Composition / Unregistered/Consumer / others. **P&C does not hold it yet** (question 2) |
| GSTIN/UIN | 29AAECG0000G1Z8 | Party Details, GST returns | The one in force on the invoice date |
| Place of Supply (on the invoice) | Karnataka | the invoice | From the customer's state; can be changed on the invoice |

## 3. Ship-to (consignee) on the invoice

Tally keeps a consignee on every invoice. It is the buyer unless changed (Tally's XML: consignee name, address, state,
country, pincode, GSTIN). The e-Way Bill uses it.

| Field | Example (sample) | Notes |
|---|---|---|
| Consignee name, address, state, country, pincode, GSTIN | = the buyer | Needs several addresses per customer, one the default (question 3) |

## 4. Our company

From Tally's company (Create Company; `setup_01`) and its GST registration (`setup_03`).

| Field on Tally's screen | Example (sample) | Used by |
|---|---|---|
| Party id | | the book; **needed** (question 1) |
| Company name, Mailing name | UAT Valves Private Limited | every voucher and print |
| Address, State, Country, Pincode | Karnataka, India | prints; our state decides CGST + SGST or IGST |
| Telephone, Mobile, E-mail, Website | (empty in the run) | prints |
| GST registration: State, Registration type, GSTIN/UIN | Karnataka, Regular, 29AAECU0000U1Z1 | `seller_gstin`; Tally names it "Karnataka Registration", one per state |
| PAN, CIN | (empty in the run) | Tally's "PAN/CIN Details" master; printed on invoices when filled |
| Our dispatch place | the company address (Tally fills it as the e-Way Bill consignor) | e-Way Bill "Dispatch from"; the godown "Main Location" (below) |

## 5. Other parties, people and places on the invoice

All empty or defaulted in the Event 001 run, but on Tally's invoice screens.

| Field on Tally's screen | Where | Example (sample) | Notes |
|---|---|---|---|
| Transporter Name, Transporter ID | e-Way Bill details (`invoice_04`) | None | The transporter is a party, with its GSTIN or a Transporter ID (question 6) |
| Carrier Name/Agent | Dispatch Details (`invoice_02`) | (empty) | A party too: the carrier or agent. Tally keeps it as text |
| Dispatch from, Ship to (Place of Party) | e-Way Bill details | (empty); Tally's XML fills our company address and the buyer's | Places: P&C addresses of ours and of the customer |
| Godown | each item line (Tally's XML) | Main Location | A place of ours. The stock is inventory's; its address would be a P&C location (question 7) |
| Made by, Approved by | not on Tally's screen; our app's maker and checker | Accounts Executive, Accounts Manager | People. Tally keeps no user on the voucher; the engine needs both (question 8) |

## 6. Not P&C (as agreed with Aryan)

| Field on Tally's customer ledger | Where it goes |
|---|---|
| Maintain balances bill-by-bill; Default credit period (30 Days); Check for credit days | Sales (the agreement) |
| Provide bank details | Banking |
| Under (Sundry Debtors); Opening balance | The engine (the customer's account) |

## 7. Questions for P&C

| # | Question | Our suggestion |
|---|---|---|
| 1 | The party ids for our company and its Karnataka branch (PC-E)? Tally keeps one GST registration per state. | Send them with the shared sample data; the app maps each Tally GST registration to its branch party |
| 2 | GST registration type (Regular, Composition, Unregistered/Consumer, SEZ …) of a customer? | Held with the GST registration, by date |
| 3 | Several addresses per customer (bill-to, ship-to), one the default? | Yes; the invoice picks the ship-to |
| 4 | Mailing name: the legal name, or a trade name when there is one? | Legal name by default; trade name when P&C holds one |
| 5 | Contact person, phone and e-mail of a customer? | Not needed for Event 001; later |
| 6 | Transporters and carriers: parties in P&C, with their GSTIN or Transporter ID? | Yes, with the standing "transporter" |
| 7 | Our godowns and dispatch places: locations of our company (or branch) in P&C? | Yes, as locations; the stock in them stays with inventory |
| 8 | The people who make and approve (`made_by`, `approved_by`): ids from P&C contacts, or from the engine's users? | One person id from P&C, used by every app and the engine |
