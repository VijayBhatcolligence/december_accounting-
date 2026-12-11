# Parties & Contacts (P&C): what we have, and what it means for the engine

| Date | Who | Input | Effect |
|---|---|---|---|
| 10-Dec-2026 (2) | Vijay | "P&C also got a write API: check once and update it here properly." | Forge P&C checked again: still `9f9e1a6`, no write. The write is the **engine P&C's** (PR #87). Full reference in the new [02_engine_pnc_write_api.md](02_engine_pnc_write_api.md) (25 real calls); §1, §2, §8, §9, §10 updated |
| 10-Dec-2026 | Vijay | "Engine got updated: check and update our knowledge." | **The engine P&C can now create a customer or supplier** (PR #87, migration `pc_0053`): §1, §10.1 and the new §10.5. Forge P&C not re-checked today |
| 09-Dec-2026 | Vijay | "You can update with P&C also." | Forge P&C checked: `main` still `9f9e1a6`, nothing new. **New §10:** the engine's own P&C (Shivaprasad, in the engine repo), which the engine and our maker app read today: 11 tables, 3 read routes, the sample parties and ids, the 7-Dec addresses, the ship-to draft. §1, §9 updated |
| 07-Dec-2026 | Vijay | "Pull from P&C and keep our doc updated." | Refreshed to `main` @ `9f9e1a6` (03-Dec): PR #57 merged as a draft; schema unchanged. §2, §7, §8, §9 updated |
| 02-Dec-2026 | Vijay | "It's not a daily thing: a proper doc of what we have on P&C." | **This document** |
| 02-Dec-2026 | Vijay | "Check again: he said he'll update a draft; it will help us." | §7 the draft PR #57 |
| 02-Dec-2026 | Vijay | "Take the updated schema and put it in `december_start/docs`; mention the repo link." | The copy in this folder ([README.md](README.md)) |
| 30-Oct / 2-Nov-2026 | Vijay | First reading of P&C at `8760abc`; rev 11 "one database, hand P&C the party, get `party_id` or an error" | Kept in [reference/parties_contacts/01_parties_contacts_schema.md](../../reference/parties_contacts/01_parties_contacts_schema.md) (Task 1 / Task 2 view). This document replaces it for `december_start` |

**Source:** https://forge.aikyat.com/aikyat/aikyat-parties-contacts · `main` @ `9f9e1a6` (03-Dec-2026; read 07-Dec, checked again 09-Dec: no change), which holds the draft PR #57, + unmerged branch `codex/pnc-gst-onboarding-review`. **Their files win** over this reading. We follow P&C and never change it.

---

## 1. In one minute

- **P&C owns who a party is:** name, kind, legal form, PAN, GSTINs, addresses, trade names, what the party is to us (customer, supplier …), how parties are tied, and the people and desks we talk to.
- **P&C owns no money:** no ledger, no terms, no credit limit, no bank, no MSME, no TDS. "Standing does not create the customer account, supplier account, … ledger … that another product owns" (DDL 003).
- **The engine keeps only the ids** (`party_id`, `operated_party_id`) plus its own money facts.
- **Built today:** 32 tables, 236 columns, schema `pc`. **The service** has one business read (people) and a daily sync. **There is no write API for parties yet** in the forge P&C; the engine P&C has one since 10-Dec (§10.5).
- **New 10-Dec: the engine P&C can create a customer or supplier** (`POST /parties-and-contacts/parties`, PR #87), and attach our ledger id to a party it has. No update yet. See [02_engine_pnc_write_api.md](02_engine_pnc_write_api.md).
- **Two P&Cs today (§10):** the forge P&C above (32 tables, the model) and a smaller **engine P&C** in Aryan's engine repo (Shivaprasad: 11 tables, 3 read routes, the Event 001 sample parties). **The engine and our maker app read the engine one**; party ids are plain uuids, so they do not depend on which.
- **Coming in the forge P&C:** customers and vendors (`POST /parties`, proposal P2; the engine P&C has its own since 10-Dec), our company (P1), GST registrations of our company (unmerged branch), and branches as parties (a draft, PR #57, on `main` but not in the model).

```text
  Control Plane, Identity       ┌────────────────────────────────────────┐      Accounting engine, Tally maker,
  (workspaces, people)  ──────► │  P&C (schema pc)                        │ ───► Billing, Procurement …
                                │  PARTY    anyone we transact with       │      keep ONLY party_id / operated_party_id
                                │  CONTACT  anyone we communicate with    │      + their own facts (money, terms)
                                └────────────────────────────────────────┘
```

---

## 2. What is built, proposed, or drafted (forge P&C; checked 07-Dec-2026, again 10-Dec-2026: no change)

| Item | State | Where | What it gives us |
|---|---|---|---|
| The schema: 32 tables | **Built** (DDL, migrations 000–010). Unchanged since 26-Oct | `runtime/…/db/migrations/` | Party, identifiers, locations, standings, contacts |
| `GET /api/v1/workspaces/{id}/people` + daily sync from Control Plane | **Built** | `main` | People (for communication tools). Not parties |
| `GET /healthz`, `/readyz` | **Built** | `main` | Health only |
| Our company as an operated party (P1) | **Proposal** | `docs/proposals/m2-tally/p01-operated-company.html` | Tally's "Company" |
| Customers and vendors, `POST /parties` (P2) | **Proposal** in the forge P&C. **Built in the engine P&C** on 10-Dec (PR #87, [02](02_engine_pnc_write_api.md)) | `docs/proposals/m2-tally/p02-customers-vendors.html` | Tally's party ledgers under Sundry Debtors / Creditors |
| `GET …/operated-parties` + `POST …/parties/{id}/gst-registrations` | **Unmerged branch** (piyushkumar, 05-Nov-2026), with migration `011_gst_onboarding_api_grants` | branch `codex/pnc-gst-onboarding-review` | Our company's PAN / GSTINs and locations; recording one approved GST registration (Tally F11 GST details) |
| Branches are parties | **Draft**, merged to `main` 03-Dec-2026 (PR #57) under "Changes under discussion". Not in the model, nothing built | `docs/proposals/2026-11-25-branches-are-parties.md` | Our branches and customers' outlets as parties (§7) |
| The commits since 26-Oct (except PR #57, #59) | Deployment and CI only. PR #59 only adds migration 010 to the db README's file table | `deployments/`, `.gitea/`, `tools/` | Nothing for us |

---

## 3. The 32 tables

Every workspace table has `workspace_id` and `recorded_at`; ids are uuids. Column counts from the DDL (identical to our 26-Oct reading).

| Migration | Tables | Cols | What they hold |
|---|---|---|---|
| 001 catalogues | `legal_form`, `identifier_scheme`, `identifier_scheme_standing`, `purpose_type`, `party_standing_type`, `party_relationship_type`, `capacity_type` | 30 | Code lists. Seeded: only `IN_PVT_LTD`; `IN_PAN`, `IN_GST`; GST standings active / suspended / cancelled / none_held. **Standing types (customer, supplier) are named, not seeded** |
| 002 identity kernel | `private_anchor`, **`party`**, `contact`, `identity_merge` | 24 | A party = a company or a person (`party_kind`, `legal_name`, `legal_form_code`). Merges are decided by a person |
| 003 parties | **`operated_party`**, `party_trade_name`, **`party_standing`**, **`business_location`**, `party_relationship` | 47 | Which party is ours; what a party is to us (customer **of which** operated party); addresses with state `IN-KA`; party ↔ party ties |
| 004 legal identity | **`party_identifier`** | 11 | PAN (scope `IN`) and GSTINs (scope `IN-KA` …), with GST standing and since / until |
| 005 contacts | `capacity`, `contact_party_association`, `contact_point`, `route_use`, `handler`, `representation`, `principal_binding` | 67 | People, desks and systems we reach; email, phone, postal routes |
| 006 workspace vocabulary | `purpose` + 3 link tables | 20 | Business functions a contact, route or location serves |
| 007 evidence | `claim`, `proposal`, `proposal_supporting_claim`, `record_history` | 37 | Evidence and audit: claims are never overwritten |
| **Total** | **32** | **236** | Migrations 000, 008–010: schemas, a comment fix, the catalogue seed, the API's role |

**The 5 tables the engine reads** are in bold: `party`, `operated_party`, `party_standing`, `business_location`, `party_identifier`.

---

## 4. Rules P&C follows, and what they mean for us

| P&C rule | What it means for the engine |
|---|---|
| **End it, never delete it** (`since` / `until`); **no status column** | "Is it still our customer?" = a standing with no `until`, or one in the future. We never ask P&C to delete anything |
| **A match never merges by itself**; no uniqueness on GSTIN | Two parties can share a GSTIN or a PAN. Our "already exists?" check warns and lets a person decide |
| **Empty means not known** | We send nothing for an unknown value, never a guess |
| **Workspace isolation**, row-level security forced | Our company maps to one workspace (and one operated party, see §7) |
| **Keep what you used** | An invoice **copies** the buyer's name, GSTIN and address at issue; it does not re-read them later |
| **Neighbours never write each other's state** | No foreign key and no SQL join into `pc`; P&C ids in our tables are plain uuids. Writes only through P&C's hand-over |
| **Evidence is not acceptance** | Our last approval is the governed action; the hand-over carries its source (request id, form number) |

---

## 5. How P&C meets the accounting engine

| Engine need | From P&C | Stays in the engine |
|---|---|---|
| **The company we keep books for** | `operated_party` (+ its `party`, PAN, GSTINs, locations) | The book, periods, chart. GAP-004: the chart has no company key yet |
| **A party account (the sub-ledger)**: block K6 | `party_id`, and `party_standing` (customer / supplier **of** our operated party) | The account (6 core fields), party settings (terms, credit days, currency, bill-wise, blocked, bank, MSME, TDS section, resident status) |
| **Place of supply** (CGST + SGST or IGST) | Buyer: `business_location.administrative_area_code` / GSTIN scope. Seller: our `party_identifier` GSTIN for the branch's state | The GST code ↔ ISO list (29 = `IN-KA`) and the tax split |
| **The invoice header** | Buyer name, GSTIN, address | A copy on the document, taken at issue |
| **One party, two roles** (our customer is also our vendor) | One `party`, two `party_standing` rows | Two accounts (receivable and payable), one `party_id` |
| **Employees** (claims, advances) | A `person` party with an employee standing (standing type not seeded) | Employee accounts (block C03) |

**Tally's view of the same thing:**

| Tally | P&C | Engine |
|---|---|---|
| Company (F11 GST details) | Operated party + its PAN / GSTINs (P1, unmerged GST branch) | Book |
| Party ledger under Sundry Debtors / Creditors | Party + standing (P2) | Ledger + party account |
| Godown | `business_location` (a place; draft rule 9) | Inventory location |

---

## 6. Where P&C sits in the build path

From the build path, [02_events/completeness_map.html](../../02_events/completeness_map.html) (18 steps):

| Step | Engine block | P&C needed | P&C ready? |
|---|---|---|---|
| 1 | Bookkeeping kernel | Our company (operated party) | P1: proposal |
| 3 | Party accounts + vendor accounts | Party, PAN, GSTIN, location, standing "supplier" | P2: proposal; standing type not seeded |
| 8, 10 | Customer accounts, GST on sales | Party + standing "customer"; buyer state; our GSTIN per state | P2: proposal; our GSTINs on the unmerged branch |
| 14 | Employee accounts | Person party, standing "employee" | Standing type not seeded |
| 18 | Branches and group | Our branches as parties, "branch of" | Draft PR #57 |

**So P&C is on the critical path from Step 1.** Until P1 and P2 land, the engine and the Tally maker keep a labelled stand-in for the company and parties (a seeded row does not count for certification: decision D-6).

---

## 7. The draft: "Branches are parties" (PR #57)

**Status:** draft by Shivaprasad Devadiga, from the review of 25-Nov-2026. Opened 02-Dec, **merged to `main` 03-Dec-2026 as a draft**: their `model/README.md` lists it under "Changes under discussion". **Still not in the model, nothing built.** P&C's rule: build against the approved model until `logical-model.md` is updated; then new migrations follow. File: [docs/proposals/2026-11-25-branches-are-parties.md](docs/proposals/2026-11-25-branches-are-parties.md) · https://forge.aikyat.com/aikyat/aikyat-parties-contacts/pulls/57

| # | Rule |
|---|---|
| 1 | Anyone we transact with is a party |
| 2 | Each branch (outlet) of another company is its own party |
| 3 | Our own branches are parties too |
| 4 | A branch is a party of kind `organization`; there is no "branch" kind |
| 5 | A branch is linked to its company by one `party_relationship`, "branch of" |
| 6 | Recording an outside party's company is optional |
| 7 | Two branches may share a GSTIN or a PAN: warn, never block |
| 8 | A customer is a customer of each of our branches, so **each of our branches is an operated party** |
| 9 | A godown is a place, not a party |

**What it means for the engine:**

| Rule | Effect | Helps or clashes |
|---|---|---|
| 2, 7 | One outlet = one party = one sub-ledger (as Tally: one ledger per outlet). Duplicate GSTIN: warn only | Helps (block K6) |
| 3, 5 | The branch party for stock transfers and inter-branch accounts exists (AE-EV-121 to 124) | Helps (block C14) |
| 9 | Godowns stay locations, as Tally's godown master | Helps (block C09) |
| 8 | Customer and vendor accounts are keyed to `operated_party_id`. If each branch is an operated party, one customer could get **one account per selling branch**. The CA's library (change log #9) wants **one set of books with branch tags** | **Clash: to agree** (decision D-9). Our proposal: one account per customer per company, branch on the journal line |
| 8 | The chart's company key (GAP-004) must name the company's operated party, not a branch's | To agree with GAP-004 |

---

## 8. What we need from P&C

Carried from the 2-Nov reading (ids A1–A9 there); status checked on `main` @ `9f9e1a6` (07-Dec-2026).

| # | Ask | For | Status on 07-Dec-2026 |
|---|---|---|---|
| A1 | The hand-over: give P&C a party, get `party_id` or an error | Step 3 onward | Forge: still proposal P2. **Engine P&C: built 10-Dec** (`POST /parties-and-contacts/parties`: `party_id` or 422 `{code, reason}`) |
| A2 | Read rights on `pc` for the engine | Every read in §5 | Migration 010 grants only their API role (011 on the unmerged branch adds the GST API's grants) |
| A3 | Standing types `customer`, `supplier`, `employee` seeded | Steps 3, 8, 14 | Not seeded |
| A4 | Legal forms beyond `IN_PVT_LTD` (partnership, LLP, trust, HUF …) | Party creation | Not seeded |
| A6 | Our company as an operated party | Step 1 | P1 proposal; the unmerged branch reads operated parties |
| A7 | Add a standing to an existing party (customer becomes vendor) | Steps 3, 8 | Not built (engine P&C: create only; no route adds a relationship to an existing party) |
| A9 | A check that writes nothing (validate before approval) | Party creation | Not built (engine P&C refuses with nothing saved, but there is no dry run) |
| **New** | Answer on rule 8 of PR #57: account per company or per branch (D-9) | Steps 8, 10, 18 | Open. The draft is merged, so raise it before `logical-model.md` is updated |

---

## 9. Open points for us

| # | Point | Where it is tracked |
|---|---|---|
| 1 | Account per company or per branch (PR #57 rule 8) | [decisions.md](../../01_framework/decisions.md) D-9 |
| 2 | The chart needs a company key | [GAP-004](../../06_gaps/GAP-004_one-company-per-database.md) |
| 3 | Their papers say "API"; our 2-Nov rule says "same database, hand-over". Today the only P&C writes are API routes (unmerged branch) | To confirm with P&C |
| 4 | The Tally concept map rows that depend on P1 / P2 | [concept_map.md](../../03_tally/mapping/concept_map.md) |
| 5 | Refresh this copy when P1, P2 or the GST branch merges, or `logical-model.md` takes in PR #57 | [README.md](README.md) "How to refresh" |
| 6 | Two P&Cs: when does the engine read the forge P&C (32 tables) instead of its own `pc` (11)? Same ids? | §10; ask Aryan and Shivaprasad |
| 7 | Bill-to and ship-to with a default each (Shivaprasad's draft, 4 Dec): our Sales voucher has both (Party A/c and Buyer / Consignee) | §10.4; to agree before we build the ship-to field |
| 8 | Engine P&C write API gaps: no update, no lookup by our id, credit days / contacts / trade name have no place, refusals not in the field report | [02 §8](02_engine_pnc_write_api.md) |

---

## 10. The engine's own P&C (Shivaprasad, in the engine repo) · checked 10-Dec-2026

**Source:** `foundry-erp/aikyat-business-engine-poc`, branch `accounting-anchor` @ `47ab7f3` (10-Dec; was `097152e` on 09-Dec), folder
`docs/accounting-anchor/parties-and-contacts-engine/`, code `backend/capabilities/parties_and_contacts/`, migration
`0041` (sample parties) and `pc_0053` (create a party, 10-Dec). Owner: Shivaprasad. Read from the engine's own database (all 54 migrations run on PostgreSQL, 10-Dec).

### 10.1 What it is

| | Forge P&C (§1–§9) | Engine P&C (this section) |
|---|---|---|
| Where | its own repo, `forge.aikyat.com` | inside Aryan's engine repo, schema `pc` |
| Tables | 32 | **12** (since 10-Dec: + `party_source_key`); were 11: `party` (7 columns), `party_identifier` (11), `business_location` (13), `party_relationship` (9), `operated_party` (7), `contact` (8), `legal_form` (3), `identifier_scheme` (3), `identifier_scheme_standing` (5), `private_anchor` (4), `record_history` (11) |
| Customer / supplier | `party_standing` | `party_relationship.relationship_code`: `customer`, `supplier`, `employee`, `bank`, `branch_of` (open list) |
| Reads | `GET /people` only | **3 routes** (below) |
| Writes (routes) | none | **2 since 10-Dec:** `POST /parties`, `POST /parties/{id}/source-keys` ([02](02_engine_pnc_write_api.md)) |
| Writes | proposals (P1, P2) | **since 10-Dec:** create a customer or supplier, attach an app's own id (§10.5). No update yet. Sample parties still come from migration `0041` |
| Who reads it | nobody yet | **the accounting engine and our maker app** (party ids in every entry) |

### 10.2 The three read routes (header `X-Workspace-Id`; `?on=YYYY-MM-DD`, today if left out)

| # | Route | Returns | Our screen |
|---|---|---|---|
| R1 | `GET /parties-and-contacts/parties/{party_id}` | name, legal form, identifiers in force (GSTIN with `gst_state_code`), addresses, relationships; 404 `party_not_found` | Party details on the voucher |
| R2 | `GET /parties-and-contacts/own-companies` | our companies, each GSTIN in force, and their `branches` | Company (F3) and its GSTIN |
| R3 | `GET /parties-and-contacts/parties?relationship=customer&with_party_id=…&search=…` | pick list: `party_id`, name, GSTINs | Party A/c name picker |

**Not held:** email (no contact-point table yet), payment terms and credit limit (Sales), bank account (Banking).

### 10.3 The sample parties (fixed ids, 46 parties in the database)

| Workspace | Party | Party id | Is | Place |
|---|---|---|---|---|
| `sales-uat` | UAT Valves Private Limited | `852e36a7-7b30-5886-a207-813198a2f620` | our company | `IN-KA`, GSTIN `29AAECU0000U1Z1` |
| `sales-uat` | Ganesh Engineering | `dcd8f864-487a-52aa-81dd-35036b56a146` | customer (Event 001) | `IN-KA`, `29AAECG0000G1Z8` |
| `sales-uat` | Western Valve Traders | `96300561-a6ee-5960-a029-a6b152bd17cc` | customer, inter-state | **Pune 411018** (new 7-Dec), `27AAECW0000W1ZZ` |
| `sales-uat` | Prestige Facilities | `9cb4f71d-4099-5e66-93f6-b04ddbc3a34a` | customer, service | **Bengaluru 560001** (new 7-Dec), `29AAECP0000P1ZG` |
| `sales-uat` | HDFC Bank | `4be9d4da-4d46-5821-85b2-9ea535c16b75` | bank | `IN-KA`; GSTIN, PAN not known |
| `sales-uat-us` | UAT Valves USA LLC | `f398c770-2e32-564b-ab1a-ab562a77ff5e` | our US company | **Austin TX 78702** (new 7-Dec) |
| `aikyat-biscuits` | Aikyat Biscuits + branches Bengaluru, Hosur; customers C-01 to C-03 | see their doc | branches are parties (`branch_of`) | |

**Changed on 7-Dec (commit `c41a9a8`, in `accounting-anchor`):** city and PIN for the round-2 customers and ZIP for
UAT Valves USA LLC, because invoices print an address (Aryan's review of 4 Dec). All made up; street lines still not
known. Checked in the database 09-Dec: Western Valve Traders Pune 411018, Prestige Facilities Bengaluru 560001,
Konkan Distributors Ratnagiri 415612, Mysore Maintenance Services Mysuru 570001, UAT Valves USA LLC Austin 78702.

**Branches are parties here already** (`branch_of`), as the forge draft PR #57 (§7) proposes. The company and its
branch both hold the branch's GSTIN for now: read the GSTIN of the branch that sells.

### 10.4 Draft: bill-to and ship-to with defaults (4 Dec deck; branch `shivaprasad/pc-ship-to-draft`, not merged)

- **Why:** four of the five maker apps asked for a separate bill-to and ship-to address, with a default for each.
  Ship-to matters for tax (place of supply).
- **Proposal:** `purpose_codes` and `default_purpose_codes` on `business_location` (e.g. a location that is both
  bill-to and ship-to, and the default ship-to). A slide deck with a clickable invoice demo
  (`drafts/2026-12-04_ship-to-and-defaults.html`). **Nothing is built.**
- **For us:** Tally's Sales voucher has Party A/c (bill-to) and Buyer / Consignee (ship-to). Billing's document
  already takes `ship_to_party_id` (a party, not an address). To agree: ship-to as a party or as a location of the
  party (open point 7).

### 10.5 New 10-Dec: apps create a customer or supplier (PR #87, migration `pc_0053`)

**The full reference is [02_engine_pnc_write_api.md](02_engine_pnc_write_api.md):** every field, the 12 checks in order with their real answers, what a create writes, the Tally mapping and the open points. In short:

| Route | What it does |
|---|---|
| `POST /parties-and-contacts/parties` | Creates a customer or supplier of our company or branch: legal name, GSTIN (+ registration type) and PAN, at least one address. Our ledger id is `source_key`: the same request again → 200 with the first party |
| `POST /parties-and-contacts/parties/{id}/source-keys` | Attaches our ledger id to a party P&C already has (Ganesh). P&C never merges parties on a matching GSTIN: a create with a GSTIN already held is refused and names the party |

Not yet: update a party, look one up by our id, credit days, contacts, trade name.
