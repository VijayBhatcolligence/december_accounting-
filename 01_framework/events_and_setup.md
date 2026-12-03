# Events and their setup chain

Written 01-Dec-2026. Answers: "company, party, ledger and book creation are needed before a sales invoice, but they are not events. How do they count?"

**In short:** the CA's events stay the measure of progress. Every event carries a **setup chain**: the masters and settings it needs before it can be recorded (company, GST registration, book, numbering, ledgers, party, item). Each setup item is built once, through a screen, and reused by every later event. **An event cannot be certified until every item in its chain is built through a screen and created the same way in real Tally.** A row that only exists because we seeded it does not count.

## Why

| For the CA (business words) | For the engineer |
| --- | --- |
| In Tally you cannot raise an invoice until the company, its GST details, the sales and tax ledgers and the customer exist. An accountant judges the whole path, not only the voucher screen | Today our company, branches, chart, ledgers, numbering and items are **seed rows** written by code (`catalogue.ts`). They prove nothing about whether the core can hold masters a user creates |
| The meeting asked to show "how it is done in Tally and how it is done in ours". The setup is half of that story | Building setup through screens tests the same tables the events use (`pc.*`, `fin.*`), with no new tables unless a gap says so |
| Setup done once serves many events, so it is counted where it first unlocks something | The chain makes the dependency explicit: the register shows "setup 6/9" beside an event, so nothing is hidden |

## The words

| Word | Meaning | Example |
| --- | --- | --- |
| **Event** | A business event from the CA's library: the unit of progress | AE-EV-001 Credit sale of goods within Karnataka |
| **Setup item** | A master or setting an event needs; our ID `SET-nn` | SET-08 Customer XYZ Traders with GSTIN |
| **Setup chain** | The ordered setup items of one event | AE-EV-001 needs SET-01 … SET-09 |
| **Scenario** | One real document that exercises an event, from the CA's answer keys | A1, tax invoice TI/26-27/0101, ₹1,18,000 |

## Status of a setup item

| Status | Meaning | Counts as ready? |
| --- | --- | --- |
| `todo` | Not in our app at all | No |
| `seeded` | Exists only because code inserted it | **No** |
| `screen` | A user creates it through a screen; saved in the core's tables | Yes |
| `certified` | Created the same way in real Tally; same name, group and details | Yes |

## The order (the same as Tally's)

1. **Company**: name, address, state, PAN, financial year, books beginning.
2. **GST registration**: state, registration type, GSTIN.
3. **Book and financial year**: our book and its dated settings.
4. **Voucher numbering**: series per document type (TI/26-27/…, CN/…, DN/…).
5. **Groups**: Tally's predefined groups ↔ our Schedule III heads.
6. **Ledgers**: sales, output tax, returns, discount.
7. **Party**: the customer, with GST details and credit terms.
8. **Unit and stock item**: with HSN and GST rate.
9. **The event itself**: the voucher, then the reports.

## How it shows in progress

- `02_events/setup_chain.csv` lists every setup item: its Tally path, our tables and screen, its status, and which events need it.
- `python tools/events.py` adds the setup list to the register and shows "setup x/y" beside each event that has a chain.
- The daily number reads: `Certified 0/149 · … · setup ready 1/11`.
- The CA's library has only three master events (supplier, employee, stock item: AE-EV-137 to 139). The ones it lacks (company, customer, ledger, opening balances) live here as `SET-nn` and are proposed to the CA as library additions.

## UI rule (decision D-5)

The screens are **similar to Tally, not a copy**: the same order of work, the same names (Gateway → Create → Ledger; Vouchers → F8 Sales), the same keys where it helps (F8, Ctrl+A to save, Alt+C to create a master on the fly). Our layout, our checks, our look.

## Which app is "ours" today

The working app is the AE app (`role-app-accounts-executive/app/sales`, schema rev 19, PostgreSQL). It already records the sales voucher (T24), credit and debit notes (T25, T26) and creates customers (T12). The Tally-shaped app grows from it: **same tables**, screens reshaped Tally-like, seeded setup replaced by setup screens, one item at a time.
