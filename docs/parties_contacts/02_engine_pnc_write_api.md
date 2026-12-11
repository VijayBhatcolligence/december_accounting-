# The engine P&C write API: create a customer or supplier

| Date | Who | Input | Effect |
|---|---|---|---|
| 10-Dec-2026 | Vijay | "P&C also got a write API: check once and update it here properly in the knowledge base; I'll look into it further." | **This document.** It covers PR #87, read from the code and checked with 25 real calls |

**Source:**
- Repo and branch: `foundry-erp/aikyat-business-engine-poc`, branch `accounting-anchor` @ `47ab7f3`.
- PR #87 (Shivaprasad), merged 10-Dec-2026 09:36.
- Code: `backend/capabilities/parties_and_contacts/` (`api.py`, `actions.py`, `gstin.py`, `schemas.py`).
- Migration: `pc_0053` (file `20261210_0053_parties_create_party.py`).

**Which P&C:** this is the **engine's own P&C** (schema `pc` in Aryan's engine, see [00 §10](00_pnc_what_we_have.md)). It is the one our app and the engine read today. The **forge P&C** (`aikyat-parties-contacts`) still has no party write: `main` is `9f9e1a6`, 03-Dec-2026, checked again 10-Dec-2026.

**How it was checked:**
- All 54 migrations were run on an empty PostgreSQL 18 database.
- 25 calls were sent in-process (FastAPI TestClient), with no server:
  - 4 in our engine run (`04_engine/tools/er_page/be_flow.py`, steps "P&C: …");
  - 21 in [`pc_write_probe.py`](../../04_engine/tools/er_page/pc_write_probe.py), recorded in `pc_write_probe.json`.
- Every answer below is the engine's real answer.

---

## 1. In one minute

- **Before 10-Dec:** an app could only **read** P&C (R1 one party, R2 our companies, R3 a pick list). Parties came only from sample migrations.
- **Now:** an app can **create a customer or supplier**, and **attach its own id** to a party P&C already has.
- **Our own id is the key.** We send our Tally ledger's id as `source_key`.
  - Sending the same request again gives the same party back (200), never a duplicate.
  - A GSTIN already held by another party is refused. P&C never merges parties by itself; the answer names the party, so we can attach our id to it.
- **Still missing:**
  - updating a party;
  - looking a party up by our id;
  - credit terms, contacts, trade name.

```text
Tally: Create Ledger "Nilgiri Pumps" under Sundry Debtors
   │  our app sends who the party is (name, GSTIN, PAN, address) + our ledger id
   ▼
POST /parties-and-contacts/parties ──► P&C checks it ──► refused: 422 {code, reason}, nothing saved
   │                                                 └─► 201 the party (party_id) ── keep it on our ledger
   ▼
billing documents, entries and receipts carry only that party_id (counterparty_id)
```

---

## 2. The two routes

Every call sends the header `X-Workspace-Id` (missing: 400 `workspace_required`). A field P&C does not know is refused: 422 `unknown_field`, "Ask the P&C team for a place". It is **not** counted in the engine's field report: that report is accounting's table.

| Route | Answers | When to use it |
|---|---|---|
| `POST /parties-and-contacts/parties` | **201** the new party, in R1's shape. **200** the first party, if the same `source_app` + `source_key` comes again with the same meaning | A ledger under Sundry Debtors / Creditors that P&C does not have |
| `POST /parties-and-contacts/parties/{party_id}/source-keys` | **201** attached · **200** already attached to this party · 422 `source_key_reused` if our key names another party · 422 `party_not_found` | A party P&C already has (Ganesh, Western Valve Traders): give it our ledger id |

The three read routes are unchanged:
- R1 `GET /parties/{id}`;
- R2 `GET /own-companies`;
- R3 `GET /parties?relationship=&with_party_id=&search=`.

Since `pc_0053`, R1 and R2 also return a GSTIN's `registration_type_code` and an address's `purposes`.

---

## 3. The create body, field by field (Tally ledger → P&C)

The Tally column uses Ganesh's ledger as recorded in [01_masters_field_map.md §5](../../03_tally/fields/01_masters_field_map.md) (frame t_0376).

| Field | Required | What P&C accepts | Tally ledger field |
|---|---|---|---|
| `source_app` | yes | Our app's name, not blank (we send `tally_maker`) | – |
| `source_key` | yes | Our own id for the ledger, not blank. One party per workspace + app + key | (our ledger's id) |
| `party_kind` | yes | `organization` or `person`, else `party_kind_unknown` | – (a company or a person) |
| `legal_name` | yes | Not blank (`legal_name_blank`). Trimmed | Mailing Name |
| `identifiers[]` | no (empty list = none known) | One row per number: `scheme_code`, `value`, `jurisdiction_scope_code`, `standing_code` (optional), `registration_type_code` (GSTIN only), `since` (optional) | GSTIN/UIN, PAN/IT No., Registration type |
| `addresses[]` | **at least one** (`address_required`) | `display_name` (required), `address_lines[]`, `locality`, `state_code` (ISO: `IN-KA`, `US-TX`), `postal_code`, `country_code` (`IN`, `US`), `purposes` (`billing`, `shipping`) | Address, State, Country, Pincode |
| `relationship` | yes | `customer` or `supplier` (else `relationship_unknown`) | Under: Sundry Debtors / Sundry Creditors |
| `with_party_id` | yes | **Our company or one of our branches** (from R2), else `with_party_not_ours`. A customer is a customer of the branch it buys from | (the company the ledger is in, F3) |

**An identifier row:**

| Number | `scheme_code` | `jurisdiction_scope_code` | `registration_type_code` | Example |
|---|---|---|---|---|
| GSTIN | `IN_GST` | its state: `IN-KA` for 29… | **required**: `regular`, `composition` or `sez` | `29AAECN0000N1ZM` |
| PAN | `IN_PAN` | `IN` | not sent | `AAECN0000N` |

- **No GSTIN (unregistered, or a consumer):** send no `IN_GST` row. Our run created "Ravi Hardware" with no identifiers.
- **Values are stored in capitals.** We sent `29aaecn0000n1zm`, and R1 returns `29AAECN0000N1ZM`.

**Not in the body (no place in P&C):**
- **Default credit period and bill-by-bill:** money terms, not identity. They are the engine's job (the invoice's `due_date` today).
- **Trade name, contacts (phone, email), bank details, TDS, currency, US tax exemption:** "not in this PR".

---

## 4. The checks, in the order P&C runs them

Nothing is saved when any check fails. The first failure is the answer.

| # | Check | Refusal (422 unless noted) | Real answer from our run |
|---|---|---|---|
| 1 | `source_app`, `source_key` not blank | `source_key_blank` | – |
| 2 | Our key seen before? Same meaning → **200**, the first party. Other meaning → refused | `source_key_reused` | "tally_maker ledger-probe-13 already names party 9be418ba…, created with other values. Changes go through the update routes." |
| 3 | `legal_name` not blank | `legal_name_blank` | – |
| 4 | `party_kind` is `organization` or `person` | `party_kind_unknown` | – |
| 5 | `relationship` is `customer` or `supplier` | `relationship_unknown` | "bank is not customer or supplier." |
| 6 | `with_party_id` is our company or our branch, today | `with_party_not_ours` | "dcd8f864… is not one of our companies or branches in this workspace. Pick one from GET /parties-and-contacts/own-companies." |
| 7 | At least one address | `address_required` | "Send at least one address." |
| 8 | Each address: a name; ISO country; a state of that country (an Indian state must have a GST code); purposes billing / shipping | `address_name_blank`, `country_code_invalid`, `state_code_invalid`, `address_purpose_unknown` | "KA is not an ISO 3166-2 state of IN, like IN-KA or US-TX." · "registered is not billing or shipping." |
| 9 | Each identifier: known scheme; a value; ISO scope; not sent twice; standing known | `identifier_scheme_unknown`, `identifier_value_blank`, `jurisdiction_scope_invalid`, `identifier_repeated`, `standing_unknown` | – |
| 10 | A GSTIN: regular form only; check character; its state = the scope's state; a registration type | `gstin_kind_not_supported`, `gstin_format_invalid`, `gstin_checksum_invalid`, `gstin_state_mismatch`, `registration_type_required`, `registration_type_unknown` | "29AAECN0000N1ZX does not end in its check character. Check the number for a typing slip." · "29AAECN0000N1ZM starts with state code 29, but jurisdiction_scope_code is IN-MH (state code 27)." · "97AAECN0000N1ZM is a special GSTIN (UN body, embassy, non-resident, or state code 97 or 99). Only a regular GSTIN can be sent for now." |
| 11 | A PAN sent with a GSTIN: the PAN inside the GSTIN (characters 3–12) | `pan_gstin_mismatch` | "GSTIN 29AAECN0000N1ZM carries PAN AAECN0000N, not the PAN sent." |
| 12 | The GSTIN is not in force on another party in the workspace (locked, so two requests at once can't both pass) | `identifier_held_by_another_party` | "GSTIN 29AAECG0000G1Z8 is in force on party dcd8f864…. To give that party this app's id, POST /parties-and-contacts/parties/dcd8f864…/source-keys." |

**Two notes on the checks:**
- **A PAN may repeat across parties.** Two GSTINs of one company in two states share a PAN.
- **"The same meaning" for a retry** is a digest of the request's cleaned values:
  - spaces trimmed, numbers in capitals, blanks treated as not known, lists in one order;
  - `source_app` and `source_key` are not part of it.

  The same request sent again matches; one changed value is `source_key_reused`.

---

## 5. What a create writes

One transaction. Every row gets a `record_history` row with the action `create_party` and our `source_app`.

| Table | Rows | What |
|---|---|---|
| `pc.private_anchor` + `pc.party` | 1 | The party: kind, legal name (a person is registered through `register_person`) |
| `pc.party_identifier` | one per number | GSTIN with `registration_type_code`; PAN; `standing_code` as sent |
| `pc.business_location` | one per address | Address lines, locality, state, PIN, country, `purposes` |
| `pc.party_relationship` | 1 | `customer` or `supplier` **with** our company or branch |
| `pc.party_source_key` (**new table**) | 1 | `source_app`, `source_key`, `request_digest`; unique (workspace, app, key); foreign key to the party |

**Migration `pc_0053`:**
- **New table `pc.party_source_key`:** 8 columns, 2 not-blank checks, unique `party_source_key_once`, index on (workspace, party).
- **New column `pc.party_identifier.registration_type_code`:** `regular`, `composition` or `sez`.
- **New column `pc.business_location.purposes`:** `billing` or `shipping`.
- **The engine's `pc` now has 12 tables** (was 11).

An attach (`/source-keys`) writes only a `party_source_key` row (with no digest) and its history.

---

## 6. What we ran (all as expected)

| Call | Answer |
|---|---|
| Create Nilgiri Pumps (GSTIN 29AAECN0000N1ZM, PAN, Bengaluru office for billing and shipping), customer of UAT Valves | 201, new `party_id` |
| The same again | 200, the same `party_id` |
| The same body, no address | 422 `address_required` |
| Attach `ledger-ganesh-engineering` to Ganesh | 201; again → 200 |
| The same key to Western Valve Traders | 422 `source_key_reused` ("already names party dcd8f864…") |
| Nilgiri's GSTIN under a new key | 422 `identifier_held_by_another_party` |
| Ganesh's GSTIN under a new key | 422 `identifier_held_by_another_party`, pointing to `/source-keys` |
| A GSTIN typo / Karnataka GSTIN with IN-MH / no registration type / PAN not inside / state 97 | 422 `gstin_checksum_invalid` / `gstin_state_mismatch` / `registration_type_required` / `pan_gstin_mismatch` / `gstin_kind_not_supported` |
| `with_party_id` = Ganesh; relationship `bank`; state `KA`; purpose `registered` | 422 `with_party_not_ours` / `relationship_unknown` / `state_code_invalid` / `address_purpose_unknown` |
| Unregistered customer (no GSTIN); a person; a supplier; a US customer in Austin, TX (no GSTIN) | 201 each |
| Key reused with another legal name | 422 `source_key_reused` |
| `credit_days` in the body | 422 `unknown_field` |
| No `X-Workspace-Id` | 400 `workspace_required` |
| R1 of the new party; R3 `search=ravi` | 200: the party with its address (state `IN-KA`, `gst_state_code` 29) and relationship `customer` with UAT Valves; the pick list finds it |

---

## 7. For our Tally app

| Tally action | What our app sends |
|---|---|
| Create Ledger under **Sundry Debtors**, new customer | `POST /parties` with `relationship: customer`, `with_party_id` = the company (R2), our ledger id as `source_key`. Keep the returned `party_id` on our ledger |
| The same, customer P&C already has (same GSTIN) | The create is refused `identifier_held_by_another_party` with that party's id. Ask the user if it is the same party; if yes, `POST /parties/{id}/source-keys` |
| The sample customers (Ganesh, Western Valve, Prestige) | `/source-keys` once, so our ledgers point to them |
| Sundry **Creditors** | The same with `relationship: supplier` |
| Registration type **Regular** | `registration_type_code: regular` |
| Registration type **Unregistered/Consumer** (seen in Tally on 10-Dec, EV-007 party Cash) | No `IN_GST` row |
| Other Tally registration types (Composition, SEZ …) | `composition`, `sez`. Tally's full list: **to verify** in Tally |
| **Alter** a ledger (name, address, GSTIN) | **No route yet.** Show "not saved" |
| Default credit period, bill-by-bill | Not P&C. It stays on our side / the invoice's `due_date` (gap) |
| Foreign customer (EV-006, export) | Now possible: `country_code` + ISO state (`US-TX`), no GSTIN. Currency is still missing in the engine (E25) |

---

## 8. Open points (to raise with Shivaprasad)

| # | Point | Why it matters |
|---|---|---|
| 1 | **No update route**, yet `source_key_reused` says "Changes go through the update routes" | Tally's Alter ledger has nowhere to go |
| 2 | **No lookup by our own id** (`source_app` + `source_key` → party) | We must store every `party_id` ourselves, and can't recover it if lost (a retry of the exact same create does return it) |
| 3 | **A refused field is not counted in the field report** (P&C has its own `unknown_field`) | Our engine status page won't show P&C refusals |
| 4 | **Credit period, bill-by-bill, contacts, trade name** have no place | Tally ledger fields with no home (credit days: P&C says money, the engine has no customer master) |
| 5 | **Registration types:** only `regular`, `composition`, `sez`; unregistered = no row | Map Tally's list once it is checked |
| 6 | **Not verified by the P&C team** (from PR #87): two requests at the same moment with real commits; row-level security as a non-superuser | The GSTIN lock is tested in one rolled-back transaction only |
| 7 | **Two P&Cs:** this write API exists only in the engine's P&C; the forge P&C still has proposals P1 and P2 | Which one wins later, and do ids carry over? ([00 §9](00_pnc_what_we_have.md) point 6) |
