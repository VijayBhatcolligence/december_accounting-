# Team knowledge: what the shared sources say, and what it means for us

Kept by knowledge-keeper. **Every agent reads this before each task.** One line per point; the digests hold the detail and the links. A point is **Confirmed** only when its source says it was agreed (or Bijay confirms it); a discussion never becomes a rule. Old points are marked Superseded, never deleted.

Classes: **C** Confirmed · **P** Proposed · **D** Discussed · **O** Open · **S** Superseded by <tag>.

## Sources read

| Date read | Source (engine `accounting-anchor` @ `f98e5ac`) | Coverage | Digest |
| --- | --- | --- | --- |
| 11-Dec-2026 | Recording 08-Dec-2026 (`recordings/2026-12-08/…070230…vtt`) | **full** | [sources/rec_2026-12-08.md](knowledge/sources/rec_2026-12-08.md) |
| 11-Dec-2026 | Recordings 09-Dec and 10-Dec-2026 | **partial** (searched by topic) | [sources/rec_2026-12-09_and_10.md](knowledge/sources/rec_2026-12-09_and_10.md) |
| 11-Dec-2026 | `accounting-engine/` decisions, common form v0.2–v0.5, JSON shapes v3 (part), expected results 001 and 004/005 | full except JSON shapes (first 60 lines) | [sources/accounting-engine_docs.md](knowledge/sources/accounting-engine_docs.md) |
| 11-Dec-2026 | `engine-conceptual-model/` README + open items (part); Odoo answers of 08-Dec | **partial** | [sources/conceptual-model_and_odoo-08dec.md](knowledge/sources/conceptual-model_and_odoo-08dec.md) |

**Second pass (task #18, 11-Dec-2026, same head `f98e5ac`):**

| Source | Coverage | Digest |
| --- | --- | --- |
| `parties-and-contacts-engine/` (README, event-001-parties.md, .sql) | full (SQL: structure only) | [sources/parties-and-contacts-engine.md](knowledge/sources/parties-and-contacts-engine.md) |
| `tally-maker-app/`, `checker-app/`, `how-to-add-your-work.md`, `reference/` (Sales UAT, Van sales E/F, Samples/POS/Fixed asset G/H/I) | full (except the `.xlsx` and the UAT `.pdf`) | [sources/group-folders_and_reference.md](knowledge/sources/group-folders_and_reference.md) |
| Recordings 02-Dec and 03-Dec | full (read by a helper; speakers all "room mic", names unverified) | [sources/rec_2026-12-02_and_03.md](knowledge/sources/rec_2026-12-02_and_03.md) |
| Recording 07-Dec | full (read by a helper; one quote spot-checked) | [sources/rec_2026-12-07.md](knowledge/sources/rec_2026-12-07.md) |
| `json-shapes-v3.md` (rest), `glossary.md` (ledger words, 8-Dec words, common language), concept D9, data-model M8 / M13 / M15 / M16 (openings) | json full; others targeted | [sources/engine-docs_second-pass.md](knowledge/sources/engine-docs_second-pass.md) |

**Still not read:** recordings 09 and 10-Dec in full (only searched by topic); the rest of `concept-decisions.md` and `data-model-decisions.md`; `data-model-open-items.md`, `differences-from-ca-proposal.md`, `worked-examples.md`, the two `.html` maps; `presentations/`; the other `odoo-maker-app/` runs; `reference/*.xlsx` and `.pdf`; glossary sections on platform, roles, HR words.

**Read this first:** Aryan's docs stop at v0.5 (PR #81, 09-Dec); the engine we run is `f98e5ac` (PR #110). **For Backend 1.1, the code we ran wins over the docs** (D-CODE-01…04).

## Points

### 08-Dec meeting (full read). Speakers mostly unidentifiable (room mic); "H" probably Harsha (unverified)
| Tag | Class | Point (short) | Means for the build |
| --- | --- | --- | --- |
| M-08Dec-01 | D | Odoo maker demo: approve sends two JSONs, accounting lines and inventory lines (COGS / Inventory) (00:00:58) | Nothing to copy: today the engine takes goods by their own call (D-CODE-01) |
| M-08Dec-02 | O | How many calls / journal entries one approve makes: asked, not answered (00:04:58) | Our app must be able to say this for every Tally voucher (calls + entries), on both backends |
| M-08Dec-03 | O | Invoice and goods-out: one event or two? Depends on the company (00:11:11) | Same as Tally's choice of Sales voucher with or without Delivery Note; keep both paths |
| M-08Dec-04 | D | Engine refuses maker = checker, closed period, repeated number; the app pre-warns on a closed period (00:13:10, 00:16:08) | UI may pre-warn; the engine / our Core is still the control |
| M-08Dec-05 | P | Drafts never enter any engine; keep them at app / screen level (H, 00:21:59–00:35:25) | Conflicts with D-DEC-25 (drafts in billing). Not a rule. See "Risks" |
| M-08Dec-06 | P | Three ways to store drafts (separate context; per-entity draft table; status = draft ignored by the engine) (00:33:10) | Backend 1.2: decide by design note, not now |
| M-08Dec-07 | O | Meaning of maker and checker; Swasthik asked to define (00:49:45) | Our `APPROVALS` / `AUTO_APPROVER` follow D-DEC-21 meanwhile |
| M-08Dec-08 | P | Inventory accounted when control transfers; keep financial and inventory accounting separate (H, 00:50:33) | Supports keeping the stock movement apart from the invoice entry in our Core |
| M-08Dec-09 | P | Two independent engine APIs; each app's thin back end decides when to call inventory (00:53:09) | Matches the engine at `f98e5ac`; the Tally adapter owns the "when" |
| M-08Dec-10 | P | Standardise maker, checker and draft across the product (00:55:45) | Watch for a product standard; do not invent ours as final |

### 09-Dec and 10-Dec meetings (partial read)
Minor points with no build impact (M-09Dec-03, -08; M-10Dec-02, -06, -07, -08, -14) are only in the digest.

| Tag | Class | Point (short) | Means for the build |
| --- | --- | --- | --- |
| M-09Dec-01 | P | Stock method = book setting with a default; maybe a per-call override where allowed (01:00:52–01:02:00) | Q-06: on 1.1 the choice is per book; per-call override not seen in code (unverified) |
| M-09Dec-02 | P | Inventory method = engine setting; dispatch-first vs invoice-with-goods = app level (01:02:11) | The Tally layer decides the call order, not the core |
| M-09Dec-04 | D | Tax: user picks a slab; values arrive calculated (01:24:59) | The engine checks, does not calculate (D-CF-03, D-CODE-02): our app / Core computes |
| M-09Dec-05 | O | How thick is an app's "thin back end" (01:26:06) | Our server's role on 1.1 stays: translate, store nothing (decision 09-Dec) |
| M-09Dec-06 | O | Modelling payment terms across products (01:27:07) | Bears on Q-07 (credit period owner) |
| M-09Dec-07 | D | Double posting after a lost connection: same key / same invoice must post once (01:30:00) | Our keys must be stable per record (audit F-9) |
| M-09Dec-09 | P | First milestone: five apps post the sales scenarios; engine stands alone (01:45:43) | Our Event plan should line up with the shared sales scenarios |
| M-09Dec-10 | P | Define sales / draft engine concepts; sales touches accounting only through billing (01:48:12) | Sales Order owner (Q-07, E19) may move; do not fix it in 1.1 terms |
| M-10Dec-01 | O | Cash sale with no named buyer: Tally debits Cash; others use a one-time / walk-in party. Support both or mandate one? (00:00:06, 00:15:56) | EV-007 (scenario D), E23, P1/P3: still open on their side |
| M-10Dec-03 | P | If the engine requires a one-time-customer form, the Tally app (Vijay) converts and sends the lines (00:17:07) | Tally screen stays Tally; any conversion is in our adapter, never a Tally-layer workaround in Core |
| M-10Dec-04 | P | A "one-time customer" party created at accounting onboarding (00:17:54) | A possible seed party for Backend 1.2 (EV-007); not decided |
| M-10Dec-05 | D | Credit sale must name a real party; an out-of-state walk-in may need IGST (00:20:13, 00:34:31) | EV-007 variation: place of supply for a walk-in |
| M-10Dec-09 | D | Is a tax authority a party? Research (00:38:49) | No change now |
| M-10Dec-10 | P | Party-account model: every postable account relates to a party; a party has several accounts (00:46:25–00:53:18) | Not agreed. Bears on Q-15 (resembles our option B, not C) |
| M-10Dec-11 | D | Counter-view: accruals have no party; the transaction, not every account, names the party (00:50:10, 00:55:01) | Matches the written model (D-COI-04) and our Q-15 option C |
| M-10Dec-12 | D | Tally's groups are one reporting hierarchy; storage may differ (01:01:38) | Supports "Tally layer = names and groups, Core = accounting" |
| M-10Dec-13 | P | Next: for each sale type, capture what each product posts (01:10:58) | Our Tally runs (`05_verification/runs/`) are exactly this evidence for Tally |

### Engine documents (decisions, common form, JSON shapes, expected results)
| Tag | Class | Point (short) | Means for the build |
| --- | --- | --- | --- |
| D-DEC-01 | C | One write door (journal entry); rule-made lines; account fixed or user-picked | 1.1 adapter sends lines (or billing documents); 1.2 Core: same single write door |
| D-DEC-02 | C | One Suspense account per book (asset); no close with a balance (advisor) | 1.2: seed Suspense; period close check |
| D-DEC-03 | C | `source_key` = record UUID; once only | Stable keys per voucher in both adapters (F-9) |
| D-DEC-04 | C | One invoice number per own GSTIN per FY | Tally numbering must respect it; series per GSTIN |
| D-DEC-05 | C | Suspected duplicate posts and is flagged | UI shows the flag |
| D-DEC-06 | P | India model for every app (to confirm with advisor) | Tally alter of a posted voucher → reversal + reissue on 1.1 |
| D-DEC-07 | C | Books only for own parties | Tally company = a book |
| D-DEC-08 | S by D-DEC-27 | Screen fields kept in `app_extras` | Never send `app_extras` |
| D-DEC-11 | C | Own party ≠ counterparty | – |
| D-DEC-12 | C | Words: own party / counterparty | Adapter maps Tally's "Party A/c name" |
| D-DEC-14 | C | No checker app; proof by matching reports | Our certification method agrees |
| D-DEC-15 | C | One invoice rule v2 with `income_parts` (agreed with lead) | Mixed goods + service invoice possible on 1.1 |
| D-DEC-16 | C | Same key, changed body → `source_key_reused` | Retry with the same body only |
| D-DEC-17 | C | Cancel / delete of a posted entry = reversal; number stays used; draft not in books | Tally "Cancel" maps to reversal |
| D-DEC-20 | C | Note → header `narration` | Tally Narration → `narration` |
| D-DEC-21 | C | Checker = different person or a named policy (agreed with lead) | Our `AUTO_APPROVER = policy:company-auto-approve` fits |
| D-DEC-22 | C | Engine vocabulary; each app maps its own words (agreed with lead) | The Tally word map lives in our adapter |
| D-DEC-23 | C | Apps store nothing | Same as our 09-Dec decision |
| D-DEC-24 | C (example S by D-CODE-01) | Billing, tax, inventory separate parts; books call no one | Use billing + inventory routes, not `issue_goods` |
| D-DEC-25 | C (interim) | Drafts are billing `draft` documents until the product's draft standard | May change (M-08Dec-05/06) |
| D-DEC-26 | C | Stock method per book (perpetual / periodic); a return follows its issue | Q-06: one book = one method |
| D-DEC-27 | C | `app_extras` and event door removed; no-column fields in `details` | Q-13 |
| D-DEC-28 | C | Credit notes only against an approved invoice of the same book; copied and locked; never more than the invoice; GST credit time limit (advisor) | EV-008/009/010: no free-standing credit note on 1.1 |
| D-DEC-29 | C | Never silent: `unknown_field`, workspace header, field report | Every new field is refused until it has a place: list them for Aryan |
| D-CF-01 | P | Who may act for which own party: owner to agree; all books meanwhile | No user-to-company rule on 1.1 yet |
| D-CF-02 | P | Policy check on `approved_by` being built; today only "two names differ" | Don't rely on the engine for approver rights |
| D-CF-03 | D (refined by D-CODE-02) | Engine never calculates tax | Our side computes tax on both backends |
| D-CF-05 | D | A field the books need gets a column: send it as a gap item | Q-13 option A agrees |
| D-CF-06 | D | "Done" = app sends the form, exact lines, TB + party ledger match the real product | Same as our "certified" |
| D-JS-01 | D (half S by D-CODE-01) | One call per moment | Goods-out by its own call |
| D-JS-02 | D | Billing fields incl. `currency`, `ship_to_party_id`, `against_document_id`; `counterparty_id` optional for "a day-end cash memo summary" (JS line 56) | E25 (currency), Q-07 (ship-to), E23 (cash memo) |
| D-X01-01 | C (approved 2-Dec) | Event 001: 4 lines, 5,90,000; bill due 1-Jan-27; Trade Receivables no manual journal | Matches our Event 001 accounting (`team/events/AE-EV-001/accounting.md`) |
| D-X45-01 | P | Advance: Option B (own account + party sub-ledger) default; Option A (on Trade Receivables) by book policy; **CA's choice open** | Q-08 |
| D-X45-02 | P | Refusal 17: reverse the adjustment before the advance | 1.2 Core: same rule proposed |
| D-X45-03 | C (approved 2-Dec) | EV-004/005 under B: two settlements, each in one account and one sub-ledger; bill open 4,90,000 | Q-16; our expected results |
| D-X45-04 | D | Under A, EV-005 posts no entry, only a settlement | Q-08 / Q-16 |
| D-X45-05 | D | Checker compares balances and open items, not line counts | Same as our certify rule |
| D-X45-06 | D | Services advance refused for now (needs output tax on receipt) | Scenario B variations with an advance are blocked on 1.1 |
| D-X45-07 | D | Settlements never cross accounts or sub-ledgers | 1.2 bill-wise rule (Q-16 option B) must hold it too |

### Conceptual model (open items) and Odoo answers (partial)
| Tag | Class | Point (short) | Means for the build |
| --- | --- | --- | --- |
| D-COI-01 | C | Stock method = dated policy of the legal entity; model supports both | Q-06 |
| D-COI-02 | C | Due date = dated fact outside the entry; may change without reversal | 1.2: due date not on the posted line |
| D-COI-03 | C | Bill = opening line; settlement = link between two lines within one account and one sub-ledger | Q-16 |
| D-COI-04 | C | No common sub-ledger record; the line names the party | Q-15 option C |
| D-COI-05 | C | Party shared across our legal entities; balances and terms per entity | Q-15 (one party row per company) |
| D-COI-06 | C | Book-currency and transaction-currency amounts on each line | E25; 1.2 line needs both |
| D-COI-07 | O | Where an advance sits (item 10), for the CA | Q-08 |
| D-COI-08 | O | Settlement differences (discount, TDS, exchange, write-off) are journal entries; details open | Scenario B, C |
| D-COI-09 | O | Where credit period / limit sit | Q-07 |
| D-COI-10 | O | Reclassification (debtor in credit → liability) is a report rule | Schedule III later |
| D-COI-11 | O | For the CA: advance for goods non-monetary; unregistered customer under GST | P3, EV-007 |
| D-ODV-01 | D | Odoo 20 perpetual: cost follows the invoice, not the delivery | Differs from the engine (cost on the goods movement) and from our Event 001 note (cost by Delivery Note): a product difference, not a rule |

### Second pass (task #18): P&C folder, group folders and reference, 02/03/07-Dec meetings, engine docs
Only the points with a build effect are listed here; every other point is in its digest.

| Tag | Class | Point (short) | Means for the build |
| --- | --- | --- | --- |
| D-PC-01 | C | A branch we deal through is its own party, `branch_of` the company; invoices name the selling branch (Harsha and KM decided) | 1.2: own party = company or branch; Tally company with several GSTINs → several own parties |
| D-PC-04 | D | Engine `pc` seed: Western Valve Traders = "the inter-state customer", Prestige = service customer; **no Chennai Agencies** | Q-05 |
| D-PC-06 | D | Customer codes are not P&C's | Tally alias / code stays in the Tally layer |
| D-PC-09 | C (P&C's statement) | **Credit days and credit limit are not P&C's: Sales agreement (M13)** | Conflicts with our Q-07 answer (OA-14) |
| D-PC-10 | C (P&C's statement) | Bank account is Banking's, not P&C's; the bank is a party | Bank ledger details route to Banking |
| D-PC-13 | C | **Place of supply: the invoice decides**; party state is only the default | Event 001 screen: place of supply editable per invoice, defaulted from the party |
| D-PC-16 | S by engine PR #87 | "Party create not done yet" | Doc stale |
| D-DM-08 | C (M8, 29-Nov) | Who is it = P&C; how we deal (credit period, terms) = Sales/Purchases; what it did in value (lines, party, **bill due date**) = Accounting | Q-07, Q-22 |
| D-DM-13 | C (M13, 29-Nov) | Customer / vendor = party relationship in P&C; **terms (credit period, advance, price, discount) in a Sales agreement** | OA-14 |
| D-DM-16 | C (M16, 30-Nov) | **Settlement belongs to Accounting** | Q-22 / Q-16 (OA-15) |
| D-CD-09 | C (D9, 18-Nov) | Manual journal is always "no" on control accounts | E24's "manual journal cannot touch Trade Receivables" is **by design**, not a gap (OA-16) |
| D-JS-07 | D | Stock movement takes an optional `stock_method` (book default; a return takes its issue's) | Per-movement override exists (OA-8 updated) |
| D-JS-03 | D | One number series per book, kind and year; `…/series/{kind}/peek` | Tally voucher numbering on 1.1 |
| D-GL-01 | C (house rule) | Write and code in the model's words; product words only with that product's users | Our adapter maps Tally words ↔ engine words |
| D-GL-02 | D | Tally ledger = Account; Sundry Debtors = Trade Receivables control account + subledger | Same as Q-15 answer |
| D-TMA-01 | C | Tally maker (Vijay): Tally-shaped, translation layer, **its own copy of the engine** | Matches Backend 1.1 run locally |
| D-TMA-02 | C | Per event: same entries in Tally and app, reports match; engine gaps as tickets; note how Tally stores entries and chart | Matches our certify rule |
| D-HOW-01 | P | Each owner's folder holds status, findings, progress per event, tickets | Our `tally-maker-app/` folder holds only the README: nothing of ours is published there (OA-17) |
| D-HOW-02 | P | "The engine is the one backend for every app; no app has its own" | Differs from our Backend 1.2 (brief v3, Bijay): a difference to state, not to change (OA-18) |
| D-HOW-03 | P | Maker app code goes in `aikyat-reference-role-apps-poc` (`apps/accounting/tally-maker-app/`) | Our app lives in this repo (OA-18) |
| D-UAT-02 | C | Event 001 = SI/0420 **with IRN**, created from the challan | Q-17 (IRN later) is a deliberate step back from the UAT (OA-19) |
| D-UAT-03 / -04 | C / D | Advance posts to "Advance from Customers – Ganesh"; Tally's way listed as "Receipt with bill-wise Advance" | Q-08 |
| D-UAT-06 | C | Perpetual or periodic: "Decided: both. Run the main scenario once in each mode" | Matches Bijay's Q-06 answer |
| D-UAT-07 | C | EV-008: Dr **Sales Returns** | Q-04 |
| D-UAT-08 | C | EV-009: Dr Discount Allowed, no GST change, a "financial credit note" | Q-03 |
| D-UAT-10 | C | Scenario A = **Chennai Agencies (33)** | Q-05 |
| D-UAT-13 | D | Tally per step (quotation = Sales Order titled Quotation; cash sale = Sales to cash or POS voucher type) | Track A to verify |
| D-UAT-14 | C | Build a step only if the product has it; no workaround screens | Same as our rule |
| D-UAT-19 | C | Van sales: small cash shops billed to a common "Cash Customer – Route 12" | One answer to M-10Dec-01 for van sales; scenario D / H still post to Cash with no party |
| D-UAT-23 | C | POS: bills held, one summary voucher per counter per day at Z report | E23 / EV-007 |
| M-02Dec-15 | D | Tally company features (bill-wise, inventory, taxation) are Tally-only settings, not engine | Tally layer |
| M-02Dec-17 | P | Tally maker lists fields per event for Aryan; Aryan decides names and form | Our deliverables/aryan process |
| M-02Dec-19 | D | Manager approval on ledger creation: leave it out for now | Ledger create without approval on 1.1 |
| M-03Dec-12 | O | Invoice edit after save: India model vs QuickBooks | Later settled for the engine as D-DEC-06 (still "to confirm") |
| M-03Dec-22 | P | Engine posts to a control account with the party; Tally makes a ledger per party | Same as Q-15 answer |
| M-07Dec-11 | D | GST follows the ship-to place, not bill-to | Event 001 place of supply: ship-to state when different (to verify in law / Tally) |
| M-07Dec-13 | P | One-time ship-to stays on the voucher, not in the party | Q-07 ship-to: pick a P&C address, or type a one-off on the voucher |
| M-07Dec-17 / -18 | P / P | Address purposes (bill-to, ship-to, dispatch-from…) vs only billing / shipping on the party | Ship-to routing open on their side |
| M-07Dec-24 / -26 | P / O | Registration type on the GST identifier row; may move to taxation | P3 / F-shivaprasad-02 |
| M-07Dec-31 | P | A person becomes a party when invoiced; leads stay in CRM | – |
| M-07Dec-33 / -41 | P | The app orchestrates calls (P&C, accounting, sales) and decides which ledgers are hit | Our adapter's job |
| M-07Dec-39 | P | Maker skins "feel same, but should not look same" (logo, terms) | **Differs from our goal** (exact Tally look and work, `00_goal/goal.md`): flag to Bijay (OA-20) |
| M-07Dec-40 | P | A "made-from" label on vouchers (manual, quote, order, delivery note …) | Tally "Tracking"; not in the engine |

### What our own runs add (code / evidence)
| Tag | Class | Point | Means |
| --- | --- | --- | --- |
| D-CODE-01 | C (code) | No `issue_goods` at `f98e5ac`; goods out by `/accounting-inventory/movements` | Fix list 2 / backend_switch S3 stand |
| D-CODE-02 | C (evidence) | J-030: engine checks qty × rate and the rate against the tax code | Tax must be right before sending |
| D-CODE-03 | C (code, **not run**) | Banking receipt: `kind` receipt / advance, `allocations`, `tds`, `charges`, `excess_as` advance / on_account, app's own `number` | E24, E26, Q-16 |
| D-CODE-04 | C (code, **not run**) | No `advance_placement` setting found; banking advance goes to "Advance from Customers" → Option B only | Q-08 |

## What it means

### Backend 1.1 (Aryan's engine + Shivaprasad's hosted P&C)
1. **Trust the code over the docs.** `common-form.md` and `json-shapes-v3.md` still show `issue_goods` on approve; the engine refuses it. Build against our recordings at `f98e5ac`.
2. **Receipts exist in banking** (D-CODE-03): advance, allocation to bills, TDS, bank charges, excess as advance / on account. EV-004, EV-005, EV-069 (scenario B receipt) and E24 / E26 should be **retested, not assumed blocked**.
3. **Advance = Option B only** (D-CODE-04, D-X45-01). The CA has not chosen A or B; Aryan built B.
4. **Credit notes** only against an approved invoice (D-DEC-28): EV-009 as a "Credit Note without GST" must still name the invoice.
5. **Stock method is per book** (D-DEC-26). One book cannot run periodic and perpetual on the same day; "both" means two books or two dated periods.
6. **Cash sale party** (M-10Dec-01) is unanswered on their side; JS line 56 hints the engine allows a day-end cash memo summary with no counterparty (to verify by a call).
7. **Drafts live in billing** today, but the product's draft standard is open (D-DEC-25 vs M-08Dec-05).
8. Every field the engine has no place for is refused and counted (D-DEC-29): the field report `GET /accounting-core/field-report` is a ready list for our gap reports.

### Backend 1.2 (ours)
1. The written model (D-COI-03, D-COI-04, D-COI-05) supports **Q-15 option C** and **Q-16's rule** "a settlement stays within one account and one sub-ledger".
2. Keep invoice entry and goods movement as two Core facts (M-08Dec-08/09, D-DEC-26); the Tally voucher may carry both.
3. Stock method: a **dated book policy**, not a flag per voucher (D-COI-01).
4. Seed Suspense (asset) and refuse period close with a balance (D-DEC-02); cancel = reversal, number never reused (D-DEC-17).
5. Each line needs book and transaction currency amounts (D-COI-06) before scenario C.
6. A one-time / walk-in party for EV-007 is an open practice question (M-10Dec-01/04): design both "Cash" and "one-time party" paths, decide with Bijay.

### Second pass: what touches Event 001 and the P&C routing
1. **P&C routing for 1.1 does not change.** The P&C folder in Aryan's repo describes the engine's `pc`; by Q-21 we use only Shivaprasad's own APIs, which serve no Event 001 party field yet.
2. **Credit period (S6 / S10, 30 days):** the shared model and Shivaprasad say Sales agreement, not P&C; Bijay said P&C (Q-07). Ask before routing (OA-14).
3. **Place of supply:** agreed on their side that the invoice decides (D-PC-13); 07-Dec says GST follows ship-to (M-07Dec-11, to verify). Event 001 is 29 = 29 either way.
4. **Bank account fields** (HDFC) route to Banking, not P&C (D-PC-10).
5. **Event 001 shape:** the group UAT has one item (shape 1), IRN, and "created from the challan"; perpetual and periodic both to be run (D-UAT-02, -06).
6. **Settlement and the bill's due date** are Accounting's in the shared model (OA-15): evidence for own's Q-22 note.

### UI (Tally screens)
1. Tally screens stay Tally (M-10Dec-03, D-DEC-22): any translation lives in the adapter.
2. Show the engine's refusal in our words (CF line 293), and the duplicate flag (D-DEC-05).
3. Pre-warn on a closed period (M-08Dec-04), but never instead of the backend check.
4. Tally Narration → `narration` (D-DEC-20); line notes → `note` (CF line 55).
5. Advance ledger name "Advance From Customers – Ganesh" can be shown over one control account (Q-08 option A) on both backends.

## Our outdated or at-risk assumptions

| # | Our assumption | Where | What the sources / code say | Action (owner) |
| --- | --- | --- | --- | --- |
| OA-1 | E24: no customer receipt event; advances, TDS receipts, settlements fail | `team/gaps.md` E24 (state "check 47ab7f3") | Banking `ReceiptIn` has advance, allocations, `tds`, `charges`, `excess_as` at `f98e5ac` (D-CODE-03; read, not run) | Retest EV-004/005/069 on `f98e5ac`; restate E24 (external, engine) |
| OA-2 | E26: receipt has no number, nowhere for bank allocations | `team/gaps.md` E26 | `ReceiptIn` has the app's own `number` (once per book), `bank_account_id`, `allocations` (D-CODE-03). Number **series** by the engine: not seen | Narrow E26 to "series" after a run (external) |
| OA-3 | E23: cash memo shape unknown | `team/gaps.md` E23; brief v3 §5 D | JS line 56: `counterparty_id` not required for "a day-end cash memo summary"; the practice (Cash vs one-time party) is open in the 10-Dec meeting | Test a summary document; keep E23 open on the practice (external, analyst for Tally) |
| OA-4 | E25: no currency | `team/gaps.md` E25 | Billing document has `currency` (INR in the sample, JS line 56); model D27 has two amounts per line. Exchange rate: not seen | Test a USD document (external) |
| OA-5 | Approve with `issue_goods` (any doc-based reading) | Aryan's `common-form.md` lines 39–40, `json-shapes-v3.md` lines 22–23, `decisions.md` decision 24 | Removed in code (D-CODE-01) | Nobody follows those lines; note for Aryan's docs (engine-liaison draft) |
| OA-6 | Q-08 is a two-way choice: Tally ledger per customer vs control account + sub-ledger | `team/questions.json` Q-08 | The shared model also specifies **Option A: the advance on Trade Receivables itself** (Tally's Bill-wise "Advance" on the party ledger is close to it), chosen by a book policy; the CA's choice is still open; Aryan built B only | Add Option A to Q-08's problem text, or a note (lead) |
| OA-7 | Q-16 option D: "Aryan's split… credit notes and journals then need a second path" | `team/questions.json` Q-16; `backend_own/design/002_bill_wise.md` §D | Engine credit notes already settle the invoice (E22 bill half closed, #65, #99); banking `excess_as` mirrors Tally's Advance / On Account; the model's settlement is a line-to-line link (D-COI-03) | Own to re-check option D's wording (own) |
| OA-8 | Q-06 option C "both together" in one company | `team/questions.json` Q-06 | Engine: one stock method per book, dated (D-DEC-26, D-COI-01); per-call override only proposed (M-09Dec-01) | Add to Q-06: "both" = two books / two runs on 1.1 (lead) |
| OA-9 | Perpetual cost is posted by the Delivery Note | `team/reports/daily.md` T4; `team/events/AE-EV-001/accounting.md` | True for the engine (cost on the goods movement); **Odoo posts cost at the invoice** (D-ODV-01). Tally's own rule: unverified | Tally check for Track A (analyst) |
| OA-10 | The engine page / ER shows the engine we run | `04_engine/README.md` line 8 (ER at `47ab7f3`) | We run `f98e5ac` (two heads later) | Refresh the ER page when asked (engine-liaison) |
| OA-11 | Drafts are settled: billing `draft` → approve | `team/contracts/field_routing.md` E3; backend_switch | D-DEC-25 calls it interim; 08-Dec proposals say drafts should not enter any engine (M-08Dec-05) | Risk only: keep the draft step behind the adapter (integration) |
| OA-12 | P1: no route to create a customer | `team/gaps.md` P1 | Engine's own P&C has `POST /parties-and-contacts/parties` (external README); hosted P&C unknown (Q-10); foreign party still open | Restate P1 after Q-10 (external) |
| OA-13 | Q-15 option C is "the same shape as Aryan's engine" (so it is settled there) | `team/questions.json` Q-15; `001_party_ledger.md` | True for the written model (D-COI-04), but the 10-Dec meeting **proposed** a party-account model (M-10Dec-10) close to our option B. Not agreed | Mention in Q-15 that the shared model is still being discussed (lead) |

**Added by the second pass (task #18):**

| # | Our assumption | Where | What the sources say | Action (owner) |
| --- | --- | --- | --- | --- |
| OA-8 (update) | "Per-call stock method override only proposed" (first pass) | this file, OA-8 | `json-shapes-v3.md` 102: a stock movement takes an optional `stock_method` (book default; a return takes its issue's); code has a `stock_method` column on `stock_movement` (`accounting_inventory/models.py:121, 139`) | Q-06 answer (per company, default) still fits; a per-movement value exists on 1.1 (external to test) |
| OA-14 | **Credit period = P&C party terms** (Bijay's Q-07 answer, 11-Dec) | `team/decisions.md` Q-07 row; `team/contracts/field_routing.md` credit-period rows | Shared model M13 (agreed 29-Nov) and Shivaprasad's own P&C note (event-001-parties.md line 87): credit days and credit limit belong to the **Sales agreement**, not P&C. Tally shows "Default credit period" on the party ledger (to verify) | **Show Bijay the difference** before building; on 1.1 Shivaprasad will not hold it, so a "P&C gap" for credit period would be against his design (lead) |
| OA-15 | Q-22: the ledger / settlement side is "not core for sure" (Bijay's view; own to decide) | `team/decisions.md` Q-22 row; own's design notes | Shared model: settlement **belongs to Accounting** (M16, agreed 30-Nov); a bill is a journal line and its due date is Accounting's (M8, M15, D21–D23). The engine built it so (bill on the line; banking settles) | Own to weigh this in the Q-22 note; it is evidence, not a rule for 1.2 (own) |
| OA-16 | E24 includes "a manual journal cannot touch Trade Receivables" as a fault | `team/gaps.md` E24; daily audit F-6 | By design: D9 (18-Nov) "manual journal always no for control accounts"; receipts and adjustments go through banking (D-CODE-03) | Drop that half from E24; keep only what a banking run fails (external) |
| OA-17 | Our progress reaches the group through Bijay's drafts only | `team/brief_v3.md` §8 | Group proposal: each owner keeps status, findings, progress per event and engine tickets in their folder (`tally-maker-app/` has only its README) | Question for Bijay: publish anything there? (lead; nothing is pushed without his ask) |
| OA-18 | Backend 1.2 and our app in this repo are part of the plan | `team/brief_v3.md` §1 | Group proposal: "no app has its own" backend; maker app code goes in `aikyat-reference-role-apps-poc` | A known difference (Bijay's brief v3 decided); state it when presenting (lead) |
| OA-19 | Event 001 certified without IRN (Q-17) | `team/decisions.md` Q-17 | Group UAT step 5 has IRN, but the UAT also defers e-invoice sandbox: IRN numbers typed by hand in tests (UAT line 112) | Consistent if presented as "IRN typed / later"; say so in the Event 001 plan (lead) |
| OA-20 | The app looks and works exactly like TallyPrime | `00_goal/goal.md`; `CLAUDE.md` §1 | 07-Dec proposal (senior voice): skins "feel same, but should not look same" (01:47:45) | Not a decision; flag to Bijay (lead) |
| OA-21 | Scenario A data are settled | brief v3 §5 A (Chennai Agencies) vs our test (Western Valve Traders) | Group UAT says Chennai Agencies (33); the engine's P&C seed has only Western Valve Traders (27) as "the inter-state customer" | Q-05: both sources exist; Chennai Agencies needs creating on 1.1 (via P&C) |

Checked and **still consistent** (no change): our 09-Dec "app keeps no data" (D-DEC-23); `AUTO_APPROVER = policy:company-auto-approve` (D-DEC-21, `app/server/src/config.ts:36`); field_routing's "Integrate ↔ perpetual is our mapping" (F-13); Event 001's 4 lines (D-X01-01); EV-004/005 on the control account (D-X45-03, audit F-6).

## Question cards this bears on (`team/questions.json`)

| Card | Bearing | Tags |
| --- | --- | --- |
| Q-06 book type | Engine: per-book dated policy; the model takes no side; "both together" = two books / runs | D-DEC-26, D-COI-01, M-09Dec-01, D-ODV-01 |
| Q-07 owners | Credit period / payment terms owner open in the model and the 09-Dec meeting; Sales Order may move to a "sales engine" | D-COI-09, M-09Dec-06, M-09Dec-10, D-JS-02 (`ship_to_party_id`) |
| Q-08 advance | Option A missing from our card; CA's choice open; engine built B | D-X45-01, D-COI-07, D-CODE-04 |
| Q-13 details | The engine's own rule: a field the books need gets a column via a gap item; field report counts refusals | D-CF-05, D-DEC-27, D-DEC-29 |
| Q-15 party ledger | Model supports C; a different idea was proposed 10-Dec, not agreed | D-COI-04, D-COI-05, M-10Dec-10, M-10Dec-11 |
| Q-16 bill-wise | Settlement within one account and one sub-ledger; option D text partly outdated | D-COI-03, D-X45-03, D-X45-07, D-CODE-03 |
| Q-03 EV-009 | A credit note must name an approved invoice on 1.1 | D-DEC-28 |
| Q-12 neutral core | Engine vocabulary + per-app word map supports a neutral core (option B) | D-DEC-22 |

**Second pass (11-Dec, task #18).** Open now: Q-03, Q-04, Q-05, Q-08, Q-09 (and Q-18 partly).

| Card | State | Bearing | Tags |
| --- | --- | --- | --- |
| Q-03 EV-009 | open | Group UAT posts Dr Discount Allowed / Cr Ganesh, no GST change, and names it a "financial credit note"; on 1.1 a credit note must name the approved invoice | D-UAT-08, D-DEC-28 |
| Q-04 EV-008 | open | Group UAT: Dr **Sales Returns** (S2 and library agree; UAT Valves' CN 1 used Sales – Domestic) | D-UAT-07 |
| Q-05 Scenario A | open | UAT: Chennai Agencies (33); engine P&C seed: Western Valve Traders (27) as "the inter-state customer". Both are group sources | D-UAT-10, D-PC-04, OA-21 |
| Q-08 Advance | open | UAT step 3: ledger "Advance from Customers – Ganesh"; UAT product table: Tally = "Receipt with bill-wise Advance"; engine: Option B control account; CA's A/B choice open | D-UAT-03/04, D-X45-01, D-CODE-04 |
| Q-09 Folder names | open | Group naming rule: lower case, hyphens, e.g. `event-001-credit-sale.md` (how-to line 68) | D-HOW-01 |
| Q-18 Shapes | answered; shapes 2/3 to ask | Group UAT main scenario has **one item** (100 valves): shape 1 only. Shape 3 (income on two accounts) exists in the engine as `income_parts` (D-DEC-15, agreed with the lead 7-Dec) and in Odoo's mixed invoice of 4-Dec | D-UAT-01/02, D-DEC-15 |
| Q-07 (answered) | **conflict** | Credit period: Bijay = P&C; shared model and P&C's own note = Sales agreement | OA-14, D-DM-13, D-PC-09 |
| Q-22 (answered, delegated) | evidence for own | Shared model: settlement and the bill's due date are Accounting's | OA-15, D-DM-16 |
| Q-06 (answered) | consistent | UAT "Decided: both"; engine per book + per movement | D-UAT-06, D-JS-07 |
| Q-21 (answered) | consistent | The P&C folder describes the engine's `pc`, not Shivaprasad's service: no new route for 1.1 | D-PC-* |

## Proposed new questions for Bijay (not written to `questions.json`: this task may write only here)

1. **Cash sale party (EV-007, scenario D):** in our Backend 1.2 and on the Tally screen, a direct Cash party (Tally) only, or also a seeded "one-time customer" party (M-10Dec-01/04)? Their side has not decided.
2. **Drafts in our app:** keep using the engine's billing draft (D-DEC-25), or keep an unapproved voucher only in the app's screen state as proposed on 08-Dec (M-08Dec-05)? Tally itself saves a voucher only on Accept.
3. **Credit period owner (re-open Q-07 in part?):** the shared model (M13) and Shivaprasad's P&C note put credit days and credit limit in a Sales agreement, not P&C (OA-14).
4. **Our folder in Aryan's repo:** publish status, findings and tickets in `tally-maker-app/` as the group proposes (OA-17), or keep sending drafts through Bijay only?
5. **"Feel same, not look same"** (07-Dec proposal, OA-20): does it change our "exactly like TallyPrime" goal? (Recommend: no change unless the group decides it.)

## Tally claims to verify (for Track A; not written to `team/tally_research/tracker.md` by this task)

| Claim | Source | What to check |
| --- | --- | --- |
| "In Tally… they directly put entry to cash" for a cash sale | 10-Dec 00:00:06 | EV-007: party = Cash? lines posted? |
| Tally's bill-wise "Advance" on the party's own ledger is how Tally keeps an advance (vs a separate ledger as in S2) | our `002_bill_wise.md` row "Advance" (not the shared sources) | Which one the CA's library expects for EV-004 |
| When perpetual stock posts cost in Tally (invoice or delivery note) | OA-9 | Integrated-stock company: Sales voucher with and without a Delivery Note |
| Tally advance = "Receipt with bill-wise Advance" | Group UAT line 94 | EV-004: bill type Advance on the party ledger vs a separate advance ledger |
| Quotation = Sales Order titled "Quotation"; cash sale = Sales voucher to cash or a POS voucher type | Group UAT lines 92, 101 | Event 141 / 007 screens |
| One party used for both sale and purchase gives "two ledgers" in Tally (doubtful) | 03-Dec 00:53:28 (see digest) | Party used as debtor and creditor |
| Further Tally claims from 07-Dec (M-07Dec-T1…T6) | [rec_2026-12-07.md](knowledge/sources/rec_2026-12-07.md) | as listed there |
