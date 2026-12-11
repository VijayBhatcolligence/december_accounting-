# T9 drafts (not applied): for the lead to apply or put to Bijay

Source: `team/results/T9.md` (11-Dec-2026). The lead writes the question card to `team/questions.json` and any decision line to `team/decisions.md`; external does not edit those files.

## 1. Question card (draft): remove the forge P&C database `pnc_forge`?

```json
{
  "id": "Q-nn",
  "from": "external",
  "event": "TEAM",
  "kind": "Approve",
  "title": "Remove the unused local database pnc_forge (Shivaprasad's forge P&C copy)?",
  "problem": "Brief v3 says Shivaprasad's local forge copy is reference only. Its service (port 8001) is stopped. Its database pnc_forge (10 MB, on our private PostgreSQL port 55450) holds only seed rows (18 rows in 4 lookup tables; no party, contact or address). Checked 11-Dec: no connection to it, no setting, script or code in this folder or its parent names it; only documents do.",
  "why": "Keeping it risks someone pointing the app at the wrong P&C. Removing it frees nothing important (10 MB) but makes the set-up match the brief. Nothing waits on it.",
  "options": [
    {"key": "drop", "label": "Remove it now", "means": "External drops pnc_forge and its login role; the forge code stays as reference; to read it again it can be rebuilt from its migrations in a few minutes."},
    {"key": "keep", "label": "Keep it, unused", "means": "Nothing changes; the README already marks it reference only and unused."}
  ],
  "recommend": "drop",
  "recommendWhy": "Nothing uses it and it can be rebuilt from the forge migrations at any time; one P&C (the hosted one) avoids confusion.",
  "status": "open"
}
```

## 2. Line for `team/decisions.md` (draft; only once Bijay confirms, or as a record of brief v3)

| Date | Decision | Why | By |
| --- | --- | --- | --- |
| 11-Dec-2026 | Backend 1.1 = Aryan's engine run locally (:8000, `aikyat_engine` on 55450) + Shivaprasad's **hosted** P&C API (address in `external/.env`). The forge P&C clone is reference only: its service (8001) stays off and its database `pnc_forge` is unused (removal waits for Bijay's yes) | Brief v3 §1; T9 proved nothing uses `pnc_forge` | Bijay |

## 3. Team update (draft, for the lead's message / daily)

- Phase 1 (environment) done by external, 11-Dec-2026:
  - Forge P&C (8001) off; `pnc_forge` used by nothing (proof in T9); removal = question card.
  - Engine pulled to `f98e5ac` (PR #110, J-030 correct-entry checks, `acct_0059`); answers on :8000; its 5 P&C routes answer (reads 200).
  - Clean replay of the 122 recorded answers: 119 / 122; the new difference is step 51 (a line with no tax code now takes the item's default tax code, 201 instead of 422). Deliberate, not a fault.
  - J-030 also refuses a currency other than the book's: scenario C (USD export) to be re-tested in Phase 4a.
  - Hosted P&C: no `external/.env` yet → Q-10 still open; Phase 4a will mark hosted P&C rows "unverified: hosted P&C address pending".
- App teams: for P&C on Backend 1.1, do not use port 8001 or `pnc_forge`.

## 4. Changes for the hosted doc "TALLY_Accounting team: execution plan" (draft)

- Phase 0 row 0.3 ("Clone and run Aryan's engine and P&C locally"): replace "and P&C locally" with "Aryan's engine locally; Shivaprasad's P&C is his hosted API (address from Bijay in `external/.env`). The forge P&C clone is reference only."
- Architecture box: Backend 1.1 = "Aryan's engine (local, :8000) + Shivaprasad's hosted P&C API". Remove ":8001 forge P&C".
- Phase 1 row: status **done 11-Dec** (T9): forge off; `pnc_forge` unused, removal pending Bijay; engine `f98e5ac` answers; hosted P&C pending Q-10.
- Add under "Standing rules": "Each engine head is replayed on a fresh database (never by dropping one); the result line names the commit (`f98e5ac`: 119 / 122)."

## 5. Changes for the hosted doc "gap report" (draft)

- Header: engine commit `47ab7f3` → "recorded at `47ab7f3`; re-run at `f98e5ac` (11-Dec-2026, 119 / 122 same)". P&C source: "Shivaprasad's hosted P&C API (address pending); the engine's own `pc` routes (5) tested meanwhile". Remove "forge P&C 9f9e1a6 on :8001" as a running source (keep it as the model reference).
- Changed since (new rows, not gaps):
  - Step 51: a line without a tax code takes the item's default tax code (J-030).
  - J-030: currency other than the book's refused (affects E25, scenario C: to re-test in Phase 4a, no verdict yet).
  - J-030: own party and own GSTIN checked on invoices; quantity × rate − discount = taxable within 0.01 a unit; optional line discount; `POST /accounting-tax/codes` (relevant to E21 tax on the income ledger: to re-test).
- No gap is closed or opened by T9 (T12 re-tests per event).
