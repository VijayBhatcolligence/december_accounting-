# Digest · `parties-and-contacts-engine/` in Aryan's repo (owner: Shivaprasad)

Engine repo `accounting-anchor` @ `f98e5ac`. Read in full 11-Dec-2026 by knowledge-keeper (task #18).

| Doc | Read |
| --- | --- |
| [`README.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/parties-and-contacts-engine/README.md) | full |
| [`event-001-parties.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/parties-and-contacts-engine/event-001-parties.md) (03-Dec) | full |
| [`event-001-parties.sql`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/parties-and-contacts-engine/event-001-parties.sql) (generated from engine migration 0041; 347 lines) | header and statement list; not each value |

**What this folder is.** It describes the party data **inside Aryan's engine** (schema `pc`, migration `0041`, routes `/parties-and-contacts/...`), written by Shivaprasad on 03-Dec as an answer to the engine's request. It is **not** Shivaprasad's own hosted service (`aikyat-parties-contacts`, `/api/v1/workspaces/...`).
By Bijay's Q-21 answer (11-Dec), Backend 1.1 takes party data **only from Shivaprasad's own APIs**; the engine's `pc` is not used on 1.1. So this folder is **design evidence** (what Shivaprasad intends a party to hold and who owns what), not a source of routes for 1.1.

It is dated 03-Dec: §5 "not done yet" lists party create, which the engine later added (`POST /parties-and-contacts/parties`, PR #87); the doc was not updated.

## Points

| Tag | Class | Point | Source line |
| --- | --- | --- | --- |
| D-PC-01 | C | A branch we transact with is a party of its own, `branch_of` the company; an invoice of a branch names the branch as own party; a customer is a customer of the branch it buys from. "As Harsha and KM decided" | md 34–38 |
| D-PC-02 | D | One GSTIN may sit on two parties for now (company and its branch); read the GSTIN of the selling branch | md 40–42 |
| D-PC-03 | C | Party ids are fixed: `uuid5(namespace, '<workspace>:<kind>:<code>')`, namespace `20634d25-2cb7-57f5-8603-d70ab2669806` | md 73–75 |
| D-PC-04 | D | Sample parties in `sales-uat`: UAT Valves (own), Ganesh Engineering, **Western Valve Traders (Pune, 27, "the inter-state customer")**, **Prestige Facilities (the service customer)**, HDFC Bank. **No Chennai Agencies** | md 30–32, 46–49 |
| D-PC-05 | D | State held as ISO 3166-2 (`IN-KA`); GST state code = first two digits of the GSTIN; PAN = GSTIN chars 3–12; a branch's PAN is its company's | md 66–68 |
| D-PC-06 | D | Customer codes (C-01) are **not** held by P&C | md 69 |
| D-PC-07 | D | "Empty means not known" (legal forms, street lines of round-2 customers, HDFC's GSTIN/PAN) | md 70–72 |
| D-PC-08 | C (as stated by P&C) | P&C holds: name, GSTIN with dates, PAN, state and address, relationship codes (`customer`, `supplier`, `employee`, `bank`, `branch_of`; open list) | md 79–92 |
| D-PC-09 | C (as stated by P&C) | **Payment terms (credit days) and credit limit are not P&C's**: they belong to "the sales agreement, in Sales (engine conceptual model, M13)" | md 87 |
| D-PC-10 | C (as stated by P&C) | **Bank account is not P&C's** (Banking, M7); P&C holds the bank as a party | md 88, 123 |
| D-PC-11 | P | Email / contact points: later | md 86, 129 |
| D-PC-12 | D | Reads: R1 party by id, R2 own companies (with `operated_party_id` and branches), R3 pick list by relationship / search; all "as on" a date | md 94–107 |
| D-PC-13 | C | **Place of supply: "Agreed: the invoice decides."** Our state is only the default shown | md 121 |
| D-PC-14 | C (built) | GSTIN kept with dates and a standing (active, suspended, cancelled, none held) | md 122 |
| D-PC-15 | O | Country and place of effective management of a company: later, owner not decided | md 124 |
| D-PC-16 | S by engine PR #87 (our T12 `post_party_probe.json`) | "Creating a party through the API: not done yet" | md 128 |
| D-PC-17 | O | How two party records are "recorded as the same" (M20) | md 130–131 |

## Compared with our routing map and Q-21

| Our row (`team/contracts/field_routing.md`) | What this folder says | Effect |
| --- | --- | --- |
| Q-21 section: 35 party fields from Shivaprasad's own APIs; main `9f9e1a6` serves none (F-shivaprasad-03/04) | This folder describes the engine's `pc`, not his service | **No change**: still a P&C gap on 1.1. This folder does not add a route to Shivaprasad's service |
| S1 / S6 Address (street) · Pincode empty (F-shivaprasad-01) | "Empty means not known": street lines were never given (md 53, 70) | Expected empty in the sample; still a gap for Tally's fields |
| S3 / S6 Registration type null (F-shivaprasad-02) | Not mentioned here (the 07-Dec meeting proposed it on the GST identifier row, M-07Dec-24) | Gap stands |
| Telephone · Mobile · E-mail (F-shivaprasad-05, "later") | "Email: later" (md 86) | Consistent |
| **Default credit period** — Q-07 answer (Bijay, 11-Dec): **P&C party terms** | **Not P&C's**: Sales agreement (md 87; model M13, agreed 29-Nov) | **Conflict.** See OA-14 |
| S6 alias (open) / customer code | Codes not held by P&C (md 69) | Alias / code belongs to the Tally layer or Sales, not P&C |
| Bank ledger details (HDFC account no., IFSC) | Bank account = Banking, not P&C (md 88) | Route bank-account fields to Banking (engine) on 1.1, not to Shivaprasad |
| Scenario A customer (Q-05) | The engine's P&C seed names Western Valve Traders as the inter-state customer; Chennai Agencies is not seeded | Q-05 |
| Ship-to (Q-07: P&C party address picked on the invoice) | Addresses are `business_location` rows; purposes not described in this folder (field_routing P1 shows `purposes`) | Consistent with Q-07; 07-Dec meeting proposed purpose codes (M-07Dec-17) |

## Tally behaviour claimed
None.
