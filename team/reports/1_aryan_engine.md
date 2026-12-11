# Report 1 · Aryan's engine (Backend 1.1) · Event 001 · 11-Dec-2026 · engine `accounting-anchor` @ `f98e5ac` (`acct_0059`)

Result: Event 001 **posts** on the engine at `f98e5ac` (live, 5,90,000 = 5,90,000); replay of the 122 recorded answers **119 / 122** same (3 differences, all "changed since", no fault); Event 001 field routing: engine 78 fields → 48 work, 4 partly, 1 missing (F-aryan-01), 23 later, 2 to agree. 2 feedback drafts (F-aryan-01 blocks the number 0420; F-aryan-02 later).

Written by external (tasks #9, #12). Run and report only: no engine code touched. Routing detail: `team/contracts/field_routing.md`. Evidence: `team/results/T9_evidence/`, `team/results/T12_evidence/`.

| # | Scope | Event / scenario | Expected | Actual | Pass / fail | Evidence | Missing field / function | Action | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A1-01 | Post the invoice (draft → approve) | AE-EV-001 | Dr Trade Receivables (Ganesh) 5,90,000 / Cr Sales – Domestic 5,00,000 / Cr Output CGST 45,000 / Cr Output SGST 45,000 | Same 4 lines; bill on line 1, due 1-Jan-27 | pass | `T12_evidence/ev001_entry.json`, `ev001_approve.json` | – | – | – | – |
| A1-02 | Invoice number | AE-EV-001 | SI/26-27/0420 | SI/26-27/0003 on the test database; a fresh book gives 0001; starting number 420 refused (409 `series_exists`), no change route | fail | `T12_evidence/series_2026_start420.txt`, R#40 | Set the start of an unused series | F-aryan-01 drafted | Aryan | drafted |
| A1-03 | Party balance after posting | AE-EV-001 | Ganesh 5,90,000 Dr | 5,90,000 Dr (party ledger and counterparty totals on Trade Receivables) | pass | `T12_evidence/counterparty_totals_TR_after.json`, R#9 | – | – | – | – |
| A1-04 | Trial balance | AE-EV-001 | 5,90,000 = 5,90,000 (one invoice) | Balanced (test database holds earlier runs: 11,89,000 = 11,89,000); per-party rows need a second call (counterparty totals) | pass | `T12_evidence/tb_after.json`, R#11 (fresh: 5,90,000 = 5,90,000) | – | – | – | – |
| A1-05 | Day Book | AE-EV-001 | Date, party, type, number, Dr / Cr | List gives date, type, number, total; party and lines from one entry read per voucher | pass (two calls) | R#12, R#7 | – | – | – | – |
| A1-06 | Refusals around Event 001 | AE-EV-001 | Repeated number, same key changed, maker = checker, wrong ledger, closed period refused | All refused with their codes, as recorded | pass | R#15–R#29, R#48, R#50, R#63 | – | – | – | – |
| A1-07 | Line with no tax code | AE-EV-001 | Recorded at 47ab7f3: 422 `tax_invalid` | 201: the item's default tax code is used (J-030, deliberate) | changed since | R#51 | – | Re-record `be_flow.json` (engine page tooling) | lead | open |
| A1-08 | Create a book for a made-up company | set-up | Recorded 201 | 422 `not_own_company` (since #98) | changed since | R#32–R#33 | – | as A1-07 | lead | open |
| A1-09 | Ledger tax attributes | AE-EV-001 set-up | Sales ledger GST details; duty ledger type, head, rate | No place on the account; Event 001 posts without them (rate from the item, accounts from the rule) | later | `CoreAccountIn`, R#51 | Account tax defaults (was E21) | F-aryan-02 drafted | Aryan | drafted |
| A1-10 | F11 switches | AE-EV-001 set-up | Inventory, Integrate, GST rate, TDS | Stock method only (`perpetual` / `periodic`); GST rate and TDS switches have no field | partly | R#38–R#39, `BookIn` | – (Tally layer or decision box: to agree) | Bijay to agree the home | Bijay | open (Q-06 for periodic / perpetual) |
| A1-11 | Engine at the latest head | all | Pull, migrate, verify scripts pass | `f98e5ac`, `acct_0059`, PC-S01 and HR-S01 pass; answers on :8000 | pass | `team/results/T9.md` | – | – | – | – |

Changed since `de8fe75` that later events must re-test (from J-030's commit message, not run yet: **unverified**)
- A currency other than the book's is refused → scenario C (USD export, AE-EV-006, gap E25).
- Our own party and GSTIN are checked on invoices; quantity × rate − discount must equal taxable within 0.01 a unit; optional line discount.
- `POST /accounting-tax/codes` (new tax codes with shape and overlap checks).

Next
- Bijay reviews F-aryan-01 and F-aryan-02 and sends what he approves.
- Retest A1-02 when Aryan answers.
