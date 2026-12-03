# Goal: the Tally-shaped maker

**Build an app that looks and works exactly like TallyPrime, on top of the shared Aikyat core, and prove event by event that it records the same books as real Tally.** Assigned to Bijay in the meeting of 01-Dec-2026 ([notes](meetings/2026-12-01_engine_and_tally_maker.md)).

## Why

| Reason | In the meeting's words, paraphrased |
| --- | --- |
| Prove the core is generic and correct | Stress-test one core with four products: Tally, Zoho, Odoo and QuickBooks. If all four work on it, the engine is ready for the market |
| Win customers who use Tally | An accountant used to Tally for 20 years should need no training |
| Find what the core lacks | Each mismatch becomes a ticket |

## What "done" means

| Level | Meaning |
| --- | --- |
| An event is **certified** | The same transactions in real TallyPrime and in our app give identical ledger balances; for a no-entry event, the same report. Evidence file in `05_verification/runs/` |
| A milestone is done | Every event in it is certified, or blocked by a written gap |
| The goal is done | All 149 events of the CA's library are certified or blocked by a written gap |

## The measure

The CA's library v2: **149 events in 33 areas** (115 post an entry, 34 don't). The meeting's "30 events" are the 30 areas of the first library (136 events); v2 added Masters, Context events and Inventory adjustments. Status per event: To do → Screen ready → Posts to core → **Certified**, or Blocked.

## The order (Tally's own)

| Milestone | Areas | Events |
| --- | --- | ---: |
| M0 Company and masters | Masters, context events (plus company, groups, ledgers, opening balances) | 5 |
| M1 Cash, bank and journal | Cash, petty cash, bank, transfers, journals, reimbursements | 31 |
| M2 Sales, purchase and expenses (GST) | Sales, purchase, direct and indirect expenses | 31 |
| M3 Returns and notes | Sales and purchase returns, credit and debit notes | 6 |
| M4 Taxes and statutory dues | GST, TDS, statutory dues | 17 |
| M5 Period-end and long-term | Provisions, prepaid, fixed assets, loans, payroll | 26 |
| M6 Inventory | Inventory adjustments | 3 |
| M7 Reports and checks | Reconciliations, ledger checks, schedules (no entry) | 26 |
| M8 Branches and group companies | Inter-branch and inter-company | 4 |

## Every day

At 6:30 pm we show: the numbers, one live demo, what is the same and what differs from Tally, and the gaps. The note is in `daily/` (`python tools/daily.py`).

## Not in scope (for now)

- Tax intelligence: the operator types the rate, as in Tally.
- Migrating a customer's Tally data (discussed in the meeting; a later step).
- The Zoho, Odoo and QuickBooks makers (other people; they reuse our checker).
