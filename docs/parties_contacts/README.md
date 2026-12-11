# Aikyat Parties & Contacts (P&C): schema copy

**Start with [00_pnc_what_we_have.md](00_pnc_what_we_have.md)**; the engine P&C's write API (create a customer or supplier, 10-Dec) is in [02_engine_pnc_write_api.md](02_engine_pnc_write_api.md): what P&C is, what is built or proposed, the 32 tables, how it meets the engine, the draft PR #57 and our asks. This README only describes the copied files.

**What this is:** the party-identity schema the accounting engine follows (who the party is: name, PAN, GSTIN, address, contacts, customer / supplier standing). Another team builds and owns it. **We follow it and never change it.** Its schema `pc` sits in the same PostgreSQL database; our tables keep only `party_id` (uuid) and the money facts (CLAUDE.md §5).

| | |
|---|---|
| **Repo** | https://forge.aikyat.com/aikyat/aikyat-parties-contacts |
| **Branch · commit** | `main` · `9f9e1a6fac` (03-Dec-2026, PR #59). Before: `60a7a50` (02-Dec-2026, PR #56) |
| **Copied** | 02-Dec-2026, for `december_start`; refreshed 07-Dec-2026; checked 09-Dec and 10-Dec-2026 (no new commits) |
| **Files** | 25 from `main` (the draft PR #57 is now on `main`), verbatim, at the **same paths** as in the repo. Never edited here |
| **Schema** | `pc`: **32 tables** (migrations 001–007); 008–010 change comments, the catalogue and the runtime role |

## Inputs

| Date | Who | Input | Effect |
|---|---|---|---|
| 10-Dec-2026 | Vijay | "P&C also got a write API: check once and update it here properly." | Forge `main` still `9f9e1a6`: copy unchanged. The write API is the engine P&C's (PR #87): new [02_engine_pnc_write_api.md](02_engine_pnc_write_api.md) |
| 09-Dec-2026 | Vijay | "You can update with P&C also." | Forge `main` still `9f9e1a6`: copy unchanged. The engine's own P&C (Shivaprasad) added to [00_pnc_what_we_have.md](00_pnc_what_we_have.md) §10 |
| 07-Dec-2026 | Vijay | "Pull from P&C and keep our doc updated." | Refreshed to `9f9e1a6`: PR #57 merged as a draft; `model/README.md` and `db/README.md` updated (section below) |
| 2-Dec-2026 | Vijay | "Check again: he said he'll update a draft; it will help us." | Draft PR #57 added (section below) |
| 2-Dec-2026 | Vijay | "Take the updated schema and put it in `december_start/docs`; mention the repo link." | This folder |
| 30-Oct-2026 | Vijay | First copy (commit `8760abc`, 17 files) in `docs/business_core/` | Kept; our reading is `docs/business_core/01_parties_contacts_schema.md` |

## What changed on 07-Dec-2026 (`60a7a50` → `9f9e1a6`)

- **Schema, model, architecture, m2-tally proposals: no change** (`git diff 60a7a50 9f9e1a6`). Still 32 tables.
- **PR #57 merged** ("Branches are parties"), but **as a draft**: `model/README.md` now lists it under "Changes under discussion": *not part of the approved model; nothing is built from it until `logical-model.md` is updated*. Our copy of the draft is identical.
- **PR #59:** `runtime/.../db/README.md` lists migration `010_api_runtime_role` in its file table (documentation only).
- **PR #58:** production DNS record (deployment only; not copied).
- **Not changed:** P1, P2 still proposals; the GST branch `codex/pnc-gst-onboarding-review` still unmerged, no new commits.
- **Updated here:** `model/README.md`, `runtime/aikyat-parties-contacts-runtime/db/README.md`.

## What changed at the first refresh (`8760abc`, 26-Oct-2026 → `60a7a50`)

- **Schema, model, architecture, proposals: no change.** The files are identical (checked by `git diff 8760abc HEAD` and by comparing with `docs/business_core/aikyat-parties-contacts/`, ignoring line endings).
- **28 newer commits** touch only deployment and CI: `deployments/` (staging, production cell), `.gitea/workflows`, `tools/`, product manifests, evals, and a 2-line comment in `runtime/.../main.py` (the in-cell route answers 404 through ingress).
- **New in this copy (7 files):** they existed at `8760abc` but were not in the first copy:
  - `architecture/proposal-*.md` (4): P&C's own proposal, Control Plane workspaces and companies, identity member sync, person profile fields;
  - `model/README.md`, `model/logical-model-explained.html`, `model/logical-model-by-scenario.html`.
- **Still true:** the service has no `POST /parties` or party read API yet. These are proposals P1 and P2 (`docs/proposals/m2-tally/`).

## Draft under discussion: "Branches are parties" (PR #57, merged 03-Dec as a draft; not in the model)

| | |
|---|---|
| **File** | `docs/proposals/2026-11-25-branches-are-parties.md` (commit `091a627`; on `main` since 03-Dec-2026, unchanged) |
| **PR** | https://forge.aikyat.com/aikyat/aikyat-parties-contacts/pulls/57 · Shivaprasad Devadiga · opened 02-Dec, merged 03-Dec-2026 · **still a draft** |
| **Status** | Records the review of 25-Nov-2026. **Not in the model, nothing built.** Their rule: build against the approved model until `logical-model.md` is updated, then new migrations follow |
| **Also in the PR** | `model/README.md` gets a "Changes under discussion" table pointing to it (copied 07-Dec) |

**The 9 rules, in short:**
1. Anyone we transact with is a party.
2. Each branch of another company is its own party.
3. Our own branches are parties too.
4. Every branch is a party of kind `organization`; there is no "branch" kind.
5. A branch is linked to its company by one `party_relationship` row, "branch of".
6. Recording the company of an outside party is optional.
7. Two branches can share a GSTIN or a PAN: the system warns and never blocks.
8. A customer is a customer of each of our branches, so **each of our branches is an operated party**.
9. A godown is a place (a location), not a party.

**What it means for the engine** (helps blocks K6, C09, C14; rule 8 clashes with "one set of books, branch tags": decision D-9): see [00_pnc_what_we_have.md](00_pnc_what_we_have.md) §7.

## Read in this order (their authority order)

| # | Path | What it is |
|---|---|---|
| 1 | `architecture/ra-aikyat-business-core.md` | Product charter: governs everything below |
| 2 | `architecture/seams-aikyat-business-core.md` | Boundary map: what P&C owns, what its neighbours keep |
| 3 | `model/logical-model.md` | Approved logical model (2-Oct-2026): every record, field and invariant |
| — | `model/logical-model-explained.html`, `logical-model-by-scenario.html`, `model/README.md` | The same model, explained and by scenario |
| — | `runtime/aikyat-parties-contacts-runtime/db/README.md` | The physical schema: files, conventions, what the database does not enforce |
| — | `runtime/.../db/migrations/000…010` | The DDL (schema `pc`) |
| — | `docs/proposals/m2-tally/p01-operated-company.html`, `p02-customers-vendors.html` | Proposals: the company we run; customers and vendors (`POST /parties`) |
| — | `architecture/proposal-*.md` | Other proposals (Control Plane, identity sync, person profile) |

## The 32 tables, by migration

| Migration | Tables |
|---|---|
| `001_platform_catalogues` | legal_form, identifier_scheme, identifier_scheme_standing, purpose_type, party_standing_type, party_relationship_type, capacity_type |
| `002_identity_kernel` | private_anchor, party, contact, identity_merge |
| `003_parties` | operated_party, party_trade_name, party_standing, business_location, party_relationship |
| `004_legal_identity` | party_identifier |
| `005_contacts` | capacity, contact_party_association, contact_point, route_use, handler, representation, principal_binding |
| `006_workspace_vocabulary` | purpose, contact_party_association_purpose, route_use_purpose, business_location_purpose |
| `007_evidence` | claim, proposal, proposal_supporting_claim, record_history |
| `000`, `008`–`010` | No tables: schemas, a comment fix, the Indian legal-identity catalogue, the API runtime role |

## What the accounting engine uses from it

- **`party`** → `party_id` on every party account (customer, vendor, employee …): the K6 "Party accounts" block in `accounting_completeness_map.html`.
- **`operated_party`** → the company we run (`operated_party_id`), the key customer and vendor accounts hang on.
- **`party_standing`** (customer / supplier standing), **`party_identifier`** (PAN, GSTIN), **`business_location`** (address, state for the place of supply).

## How to refresh

Checkout fails on Windows (long paths). Clone without checkout, then read each file:

```bash
git clone --no-checkout https://forge.aikyat.com/aikyat/aikyat-parties-contacts pc_repo
cd pc_repo
git -c core.longpaths=true cat-file -p HEAD:model/logical-model.md > logical-model.md
git diff --stat 9f9e1a6 HEAD -- architecture model docs/proposals runtime/aikyat-parties-contacts-runtime/db   # what changed since this copy
```
