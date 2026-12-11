# Digest · Aryan's accounting-engine documents (accounting-anchor)

Engine repo `accounting-anchor` @ `f98e5ac` (11-Dec-2026). Folder: [`docs/accounting-anchor/accounting-engine/`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/accounting-engine/). Read 11-Dec-2026 by knowledge-keeper (task #10).

| Doc | Short name | Last changed (git) | Read |
| --- | --- | --- | --- |
| [`decisions.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/accounting-engine/decisions.md) | DEC | 09-Dec (`2f9378b`) | full |
| [`common-form.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/accounting-engine/common-form.md) (v0.2 + v0.3/0.4/0.5 notes) | CF | 09-Dec | full |
| [`json-shapes-v3.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/accounting-engine/json-shapes-v3.md) | JS | 09-Dec | first 60 lines (billing shape) |
| [`event-001-expected.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/accounting-engine/event-001-expected.md) | X01 | 04-Dec | §1–§5 |
| [`events-004-005-expected.md`](../../../external/aikyat-business-engine-poc/docs/accounting-anchor/accounting-engine/events-004-005-expected.md) | X45 | 02-Dec | full |
| `glossary.md`, `intake-spec.md` | – | – | **not read** (intake is retired by CF; glossary is words only) |

**Important: the docs lag the code.** The docs stop at v0.5 (PR #81, 09-Dec). The engine we run is `f98e5ac` (PR #110). Our own replays show later changes the docs do not describe (e.g. `issue_goods` refused since PR #89; banking receipts PR #84–#97; correct-entry checks J-030, PR #110). Where a doc and the code differ, **the code we ran wins for Backend 1.1** and the doc point is marked Superseded.

## Decisions confirmed (said as decided in the doc; who)

Tag `D-DEC-n` = decision n in DEC (line = DEC line number).

| Tag | Point | Who / status in source | Line |
| --- | --- | --- | --- |
| D-DEC-01 | One write door: the journal entry; lines made by an approved posting rule in the app's SDK; account fixed or user-picked from the rule's list | Aryan, 4-Dec | 9 |
| D-DEC-02 | One Suspense account per book (an asset); period cannot close while it has a balance | Aryan; **confirmed by the advisor 4-Dec** | 10 |
| D-DEC-03 | `source_key` = the app's record UUID, never a document number; same key twice posts once | Aryan | 11 |
| D-DEC-04 | One invoice number per own GSTIN per financial year | Aryan | 12 |
| D-DEC-05 | A suspected duplicate posts and is flagged | Aryan | 13 |
| D-DEC-07 | Books only for own parties (company, branch, subsidiary), never for a customer / supplier; TB for one or several books | Aryan | 15 |
| D-DEC-08 | Everything a screen holds is kept, in `app_extras` | **confirmed by the lead 4-Dec** · **Superseded by D-DEC-27** | 16 |
| D-DEC-10 | "From" picker: user picks the own party (book) on each order / invoice | Aryan | 18 |
| D-DEC-11 | Own party ≠ counterparty; inter-branch / intercompany allowed and tagged | Aryan | 19 |
| D-DEC-12 | Two words: own party, counterparty (`counterparty_id`, `own_gstin`) | Aryan | 20 |
| D-DEC-14 | No checker app; approval in each maker app; proof = matching reports | Aryan | 22 |
| D-DEC-15 | One invoice rule v2 with optional `income_parts`; v1 retired | **agreed with the lead 7-Dec** | 28 |
| D-DEC-16 | Same `source_key` + changed body → `source_key_reused` | Aryan | 29 |
| D-DEC-17 | Cancel and delete of a posted entry are both a reversal; number stays used; a draft is not in the books | Aryan | 30 |
| D-DEC-19 | Every refusal is a 422 with code + reason | Aryan | 32 |
| D-DEC-20 | The note goes in the header `narration` | Aryan, 7-Dec | 33 |
| D-DEC-21 | Checker = a different person, or a named company policy when the app has no approval step; never empty | **agreed with the lead 7-Dec** | 34 |
| D-DEC-22 | The engine keeps its vocabulary; each app keeps the map of its own words | **agreed with the lead 7-Dec** | 35 |
| D-DEC-23 | Apps store nothing; each app = front end + thin back end calling each engine | Aryan | 36 |
| D-DEC-24 | Billing, tax and inventory are separate parts of the engine; books call no one | Aryan, 8-Dec (PR #75). Its example "approve… with `issue_goods`" is **Superseded by D-CODE-01** | 37 |
| D-DEC-25 | Drafts are `draft` documents in billing (no number, nothing in the books) **until the product's drafts standard** | Aryan, 8-Dec · interim by its own words (see M-08Dec O1) | 38 |
| D-DEC-26 | Each book has a stock method (perpetual or periodic), set in the engine; a return follows its issue | Aryan, 8-Dec | 39 |
| D-DEC-27 | Event door and `app_extras` removed; fields with no column go in the record's `details`; apps keep nothing | Aryan, 8-Dec (PR #76) | 40 |
| D-DEC-28 | Credit notes only against an approved invoice of the same book; GSTINs and place of supply copied and locked; never more than the invoice; no GST credit after 30-Nov of the following year | **finance advisor, 8-Dec** | 41 |
| D-DEC-29 | Never silent: unknown field → `unknown_field`; `X-Workspace-Id` required; `details` on journal lines | Aryan, 9-Dec (PR #81) | 42 |

## Proposed (not yet agreed in the source)

| Tag | Point | Source |
| --- | --- | --- |
| D-DEC-06 | The India model for every app (edit only in draft; fix by note or cancel-and-reissue; cancelled number never reused) | DEC line 14, "*To confirm with the advisor*" |
| D-DEC-09 | Reads for every drop-down (periods, approved rule, accounts by nature) | DEC 17; CF §10 shows periods / rule reads "being built" (CF 301–302) |
| D-DEC-13 | Run it yourself; TypeScript client from `openapi.json` | DEC 21; CF 334–335 "planned, once an app asks" |
| D-CF-01 | Who may act for which own party: a read from HR org units / Foundry, owner to be agreed; until then all books of the workspace | CF 228–230 |
| D-CF-02 | `approved_by` policy check is "being built"; today the engine only checks two different names | CF 120 |
| D-X45-01 | Advance placement: **Option B (own account "Advances from Customers", party sub-ledger) is the default**; Option A (on Trade Receivables) also specified, chosen by a book policy `advance_placement` | X45 lines 18–22, §5. **CA's choice still open** (X45 173–176) |
| D-X45-02 | Refusal 17: reversing an applied advance is refused until the adjustment is reversed | X45 167, "to confirm with the model owner" |

## Discussed / facts of the model (stated, not decisions)

| Tag | Point | Source |
| --- | --- | --- |
| D-CF-03 | "The engine never calculates tax. Tax amounts come from the app." | CF 105 · see D-CODE-02: the engine now **checks** tax against the code, still does not calculate (by our T12 evidence) |
| D-CF-04 | Field homes: ENG / PNC / billing / inventory / tax / banking / `details` ("no column yet") | CF 237–253 |
| D-CF-05 | A field the books need gets a proper column: "send it as a gap item" | CF 253 |
| D-CF-06 | Done for an event = the app sends the form, the engine posts exactly the expected lines (or refuses as expected), and TB + party ledger match the real product | CF 337–341 |
| D-JS-01 | "One call for one moment, two calls for two moments" (invoice approve vs goods movement on another day) | JS 22–23 · the `issue_goods` half is Superseded by D-CODE-01 |
| D-JS-02 | Billing document fields: `ship_to_party_id`, `currency` (INR), `against_document_id` (credit note), line `income_kind`, `tax_code_id`, `tax` per component, `details` | JS 53–60 |
| D-X01-01 | Event 001 expected: 4 lines, 5,90,000 = 5,90,000; Trade Receivables is a control account (party sub-ledger, no manual journal); line 1 is a bill due 2027-01-01; Nov closed, Dec open | X01 20–27, 46–59 · **Approved 2-Dec** |
| D-X45-03 | Events 004/005 expected under B: E-004 Bank Dr / Advances from Customers (Ganesh) Cr 1,00,000; E-005 Advances Dr / Trade Receivables Cr 1,00,000 with **two settlements, each inside one account and one sub-ledger**; bill open 4,90,000 | X45 68–113 · **Approved 2-Dec** |
| D-X45-04 | Under Option A, EV-005 posts **no journal entry**, only a settlement on Trade Receivables | X45 129–130 |
| D-X45-05 | "The checker compares balances and open items, not line counts" | X45 140 |
| D-X45-06 | A services advance (output tax on receipt; scenario B) is refused for now: no approved assessment | X45 159 |
| D-X45-07 | Settlements never cross accounts or sub-ledgers; moving value between parties is its own entry | X45 151–152 |

## Open questions (in the source)

- CA's choice of advance option A / B (X45 174; concept open item 10).
- Home of the "advance against SO" fact under Option A (X45 176).
- Refusal 17 (X45 175).

## What our own runs add (code / evidence, not documents)

| Tag | Point | Evidence |
| --- | --- | --- |
| D-CODE-01 | `issue_goods` no longer exists in the engine: goods out is its own call (`/accounting-inventory/movements`, `source_document_line_id`) | grep of `backend/capabilities` at `f98e5ac`: no match; replay #52 → 422 `unknown_field` (daily report, audit F-4) |
| D-CODE-02 | J-030 (PR #110): the engine checks qty × rate = taxable and the rate against the tax code | `team/contracts/field_routing.md` lines 85, 132; T12 evidence |
| D-CODE-03 | Banking receipt (`ReceiptIn`): `kind` receipt / advance; `allocations` to bills; `tds`; `charges`; `excess_as` advance / on_account | `backend/capabilities/accounting_banking/schemas.py` lines 28–52 at `f98e5ac` (**read, not run**) |
| D-CODE-04 | `advance_placement` policy (Option A/B) is **not found** in the code; only `stock_method` is a book setting | grep at `f98e5ac`; banking `kind advance` posts to "Advance from Customers" (schema docstring) → Option B only, as far as read |

## Backend 1.1 — what this means
See [`../../knowledge.md`](../../knowledge.md) § "What it means".

## Tally behaviour claimed
None about Tally in these documents.
