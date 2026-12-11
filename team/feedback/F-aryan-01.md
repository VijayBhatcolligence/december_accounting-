# F-aryan-01 · The invoice series' starting number cannot be set for the current year

Owner: Aryan (engine) · Drafted: 11-Dec-2026 by external · Status: drafted (Bijay sends) · Engine run: `accounting-anchor` @ `f98e5ac`

| Point | Detail |
| --- | --- |
| Event | AE-EV-001, Sales invoice to Ganesh Engineering (Event 001) |
| Application screen | S9 · Alter > Voucher Type "Sales" > Method of Voucher Numbering: Automatic > Restart Numbering / Starting Number (`setup_10a`, `setup_10b`); then S10 Sales voucher "No." |
| User action | The Accounts Executive sets the Sales numbering for FY 2026-27: prefix `SI/26-27/`, width 4, prefill with zero, **starting number 420**; then saves the first invoice |
| Field or function needed | Set (or change, before its first number is used) the **starting number** of a book's invoice series for the current fiscal year |
| Mandatory or optional | Mandatory for Event 001 (Tally gives SI/26-27/0420; the certified run must match it) |
| Data type and behaviour | Integer ≥ 1 fitting the width. Tally lets the user alter the starting number of a voucher type; the next voucher takes it |
| Why | A company that moves to the system mid-year continues its paper or Tally numbering (Event 001 starts at 0420). GST requires a consecutive serial number, unique for the financial year (Rule 46(b), CGST Rules), so a series already in use on paper or in Tally for 2026-27 must continue (0420), not restart at 1 |
| What the API does now | `POST /accounting-billing/series` with `start` exists, but the sample book already has an invoice series for 2026 starting at 1, so it answers **409 `series_exists`** ("one per kind and year (a new prefix starts with the next year's)"). There is no route to change a series (`GET/POST /accounting-billing/series`, `GET …/peek` only). On a fresh database the peek gives `SI/26-27/0001` |
| What is missing | A way to set the starting number of an existing, unused series (or to create the current year's series with `start` when the sample book seeds one) |
| Expected behaviour | Before the series' first number is used: the start can be set (e.g. 420) and peek returns `SI/26-27/0420`. After a number is used: refused (as now), so numbers stay consecutive |
| Evidence | `team/results/T12_evidence/series_2026_start420.txt` (409); `team/results/T12_evidence/series.json`; replay step R#40 (fresh book: `SI/26-27/0001`, `team/results/T9_evidence/smoke_out_f98e5ac.json`); R#103 shows `start` works for a new year (2027 at 0420) |
| Steps to reproduce | 1. Fresh `aikyat_engine` at `acct_0059`. 2. `GET /accounting-billing/series/invoice/peek?book_id=380ae7ba-…&on=2026-12-02` → `SI/26-27/0001`. 3. `POST /accounting-billing/series` `{"book_id":"380ae7ba-…","kind":"invoice","fiscal_year":2026,"prefix":"SI/26-27/","width":4,"start":420,"made_by":"x"}` with `X-Workspace-Id: sales-uat` → 409 `series_exists` |
| Suggested correction | Either `PATCH /accounting-billing/series/{id}` (`start`, `prefix`, `width`) allowed while `next_number` = `start` (nothing used), or do not seed the sample book's 2026 invoice series so the app creates it. Your choice; we only need one way |

Note: suffix (Tally's "Suffix Details") has no field in `SeriesIn`; empty in Event 001, so not part of this item.
