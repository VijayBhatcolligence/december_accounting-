# Our app against the real P&C (main @ 60a7a50, copied 2-Dec-2026)

> **Checked 10-Dec-2026:** forge P&C still `9f9e1a6`. The **engine P&C now creates a customer or supplier** (PR #87): Tally's Create Ledger under Sundry Debtors / Creditors can go to `POST /parties-and-contacts/parties`, with our ledger id as `source_key`. Field by field: [02_engine_pnc_write_api.md](../../docs/parties_contacts/02_engine_pnc_write_api.md) §3 and §7.
>
> **Checked 09-Dec-2026:** forge P&C `main` still `9f9e1a6`, no change. The engine's own P&C (which the engine reads today) now has city and PIN for the round-2 customers, and a draft for bill-to / ship-to defaults: see [00_pnc_what_we_have.md §10](../../docs/parties_contacts/00_pnc_what_we_have.md).
>
> **Checked 07-Dec-2026:** P&C `main` is now `9f9e1a6`. The schema, model and proposals are unchanged, so this note still holds. Only change: the draft PR #57 is merged as "under discussion" (not in the model).

| Date | Who | Input | Effect |
|---|---|---|---|
| 02-Dec-2026 | Bijay | "In P&C some update is going to come … check once and understand and continue accordingly" | This note: what the update means for the Tally maker's backend, and what we change |

Sources: [docs/parties_contacts/00_pnc_what_we_have.md](../../docs/parties_contacts/00_pnc_what_we_have.md), the DDL in `docs/parties_contacts/runtime/.../migrations/001–010`, proposals P1 (operated company) and P2 (customers and vendors). **Their files win.**

## 1. The rules that bind our writes

| # | P&C rule (where) | What our app must do |
|---|---|---|
| R1 | P&C owns **who** a party is; no money (00 §1) | Name, PAN, GSTIN, address, phone, email of our company AND of Ganesh go to `pc`, the same way for both. Credit days, bill-wise, credit limit, bank stay in `fin` (party settings) |
| R2 | A PAN has **no standing**; GST standings are active / suspended / cancelled / none_held (009) | PAN row: `standing_code` NULL. Our company's GSTIN: active (Tally GST Details "Registration status: Active"). A customer's GSTIN: NULL (Tally shows no status for it: not known) |
| R3 | A GSTIN is scoped to its **state**: `jurisdiction_scope_code` IN-KA; PAN is scope IN (P1, 004) | GSTIN rows: IN-KA (from the GST state code), not IN |
| R4 | An organization is never a contact; a **person** contact has no accountable party; system / destination contacts must have one (002) | Our two users: person contacts **without** accountable_party_id, tied to the company by `contact_party_association`. The company's general phone / email: a **destination** contact (role general) of the company with `contact_point` rows |
| R5 | `contact_point.channel_kind` ∈ email, phone, url, postal (005) | Tally company fields: Telephone, Mobile → phone; E-mail → email; Website → url |
| R6 | "Customer of" is a `party_standing` of the party **relative to our operated party** (003). Type `customer` is named but **not seeded** (ask A3) | When Ganesh is accepted: one `party_standing` row (customer of our operated party), and `fin.debtor_account.party_standing_id` points at it |
| R7 | End it, never delete; no status column; empty = not known (00 §4) | We never send guesses (no default country "India" invented where the user typed nothing … except what Tally itself fixes) |
| R8 | Legal form: only `IN_PVT_LTD` seeded (009) | Company "… Pvt Ltd": `legal_form_code` IN_PVT_LTD; customers: legal form unknown (NULL) unless typed |
| R9 | An invoice copies the buyer's name, GSTIN and address at issue (00 §4 "keep what you used") | Sales documents keep their own copy (today they re-read: to fix in the voucher pass) |
| R10 | No FK and no SQL join from our tables into `pc` (00 §4) | Core rev 19 (0001) has such FKs; we keep 0001 unchanged (D-8). **Our** tables (0002, 0004) stop adding new FKs into `pc` |

## 2. What our backend does wrong today (found 2-Dec)

| # | Where | Wrong | Fix |
|---|---|---|---|
| B1 | company.service, parties.service | PAN saved with `standing_code` active | NULL (R2) |
| B2 | company.service, parties.service | GSTIN saved with scope IN | IN-KA from the state (R3) |
| B3 | company.service | User contacts (person) carry `accountable_party_id` | Person without it + `contact_party_association` (R4) |
| B4 | company.service | No legal form on our company | IN_PVT_LTD when the user picks "Private limited" (R8) |
| B5 | parties.service | No `party_standing` row for an accepted customer | Add it (R6) |
| B6 | tally.company | Copies name and state already in P&C | Keep only Tally's own settings (mailing name, books from, features) |
| B7 | 0002, 0004 | FKs into `pc` from our tables (tally.company, tally.app_user, tally.voucher) | Plain uuids in new tables (R10); the old ones to remove in a later migration |
| B8 | our `pc` stand-in | Has none of P&C's catalogue checks, so B1–B3 were accepted silently | Migration adds P&C's catalogues (verbatim from 001 / 009) and their checks to the stand-in, so the database refuses what real P&C refuses |

## 3. Still open with P&C (questions, not guesses)

| # | Question | Why |
|---|---|---|
| Q1 | Where is the **GST registration type** (Regular / Composition / SEZ, "assessee of other territory")? `party_identifier` has value + standing only | Tally's GST Details asks it; a composition dealer cannot charge GST. The unmerged branch `codex/pnc-gst-onboarding-review` (POST …/gst-registrations) may carry it: not copied, to read |
| Q2 | Seed standing types `customer`, `supplier` (ask A3) | We write `customer` in the stand-in meanwhile, labelled |
| Q3 | Legal forms beyond IN_PVT_LTD (ask A4) | Ganesh Engineering is a firm (PAN 4th letter F): partnership form not seeded |
