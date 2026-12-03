# Architecture

**In one line:** a Tally-identical front end and a thin translation layer sit on the shared, generic Aikyat core, and an automatic checker compares every event against real TallyPrime.

## The picture

```
 ┌──────────────────────────────────────────────┐
 │ Tally-shaped UI  (app/web)                    │  Gateway of Tally, F-keys, masters, vouchers,
 │ keyboard-first, Tally's names and layouts     │  reports: identical to TallyPrime
 └───────────────────────┬──────────────────────┘
                         │ HTTP (typed client)
 ┌───────────────────────▼──────────────────────┐
 │ Tally layer = BFF + translation  (app/server) │  Tally concept ↔ core concept
 │ tally_* tables: group tree, voucher types,    │  keeps ONLY Tally-only settings, by core id
 │ numbering, display options                    │  no balances, no copy of the books
 └───────────────────────┬──────────────────────┘
                         │ core commands (post voucher…) + read views
 ┌───────────────────────▼──────────────────────┐
 │ Aikyat core (generic, same for all makers)    │  chart, journal, periods, vouchers,
 │ kernel + capabilities (GST, TDS, bank, stock) │  approvals; parties from P&C
 └───────────────────────┬──────────────────────┘
                         │
                 PostgreSQL (one copy per maker)

 Verification (05_verification, tools/)
 scenario.json ──► real TallyPrime (XML, :9000) ──► ledger balances ─┐
            └────► our app (API)                ──► ledger balances ─┴► compare ─► evidence ─► certified
```

## The rules

| # | Rule | Why |
| --- | --- | --- |
| 1 | The core follows accounting, not Tally | The same core must carry the Zoho, Odoo and QuickBooks makers; that is what the exercise tests |
| 2 | The Tally layer follows Tally exactly | A Tally accountant needs no training |
| 3 | The Tally layer stores no money and no balance | One truth: the core's journal |
| 4 | Something Tally needs that the core lacks = a gap ticket, not a workaround | The gaps are the meeting's main output |
| 5 | Every maker has its own database copy | Makers can't affect each other's proof |
| 6 | Certified = same balances as real Tally, with an evidence file | Trust comes from proof, not from code review |
| 7 | No tax intelligence: the operator enters rates as in Tally | Agreed in the 01-Dec meeting |

## How a Tally concept lands in the core

The full list is in [03_tally/mapping/concept_map.md](03_tally/mapping/concept_map.md). The short version:

| Tally | Core | Tally layer keeps |
| --- | --- | --- |
| Company | Operated company (a P&C party) + its book | Tally's company features (F11) |
| Group (28 predefined + own) | Chart node under a Schedule III head | Tally's group name, alias, parent, behaviour flags |
| Ledger | Ledger (+ party account for debtors and creditors) | Tally-only ledger options |
| Voucher type | Voucher kind + number series | Tally's voucher-type settings, F-key |
| Voucher | Voucher + journal lines | Nothing (it reads them back) |
| Reports | Read views (balances, day book, ledger) | Tally's layout only |

## Code layout (app/, built 01-Dec-2026)

One server process (a modular monolith) and its screens. **All processing is on the server**: the screen sends the invoice, the server works out the tax and the entry, checks it and posts it. Details: [app/README.md](app/README.md).

```
app/server/src/
  db/migrations/   0001 core schema rev 19 (untouched copy of 04_engine/schema/out.sql)
                   0002 Tally maker additions, each naming its gap (06_gaps/GAP-001…005)
                   0003 reference data: GST states, Schedule III heads, Tally's 28 groups
  modules/         company · chart · journal (KERNEL) · parties · inventory · sales · reports
                   a module calls another only through its exported functions;
                   journal.postEntry() is the only door to the books
app/web/src/       React screens: Gateway, Create, F8 Sales, Approvals, Day Book, Trial Balance
```

| Layer | Here |
| --- | --- |
| Screens (Tally-like) | `app/web` (React + TypeScript, Vite) |
| BFF / translation | `app/server/src/modules/routes.ts` + the Tally layer tables (`tally.*`) |
| Application (commands) | each module's service: one transaction per command (`db/pool.ts` tx) |
| Domain rules | pure functions (`sales.calc.ts`, `journal.entryProblems`) + the database's CHECKs and triggers |
| Adapters | PostgreSQL (`pg`), migrations; outbox rows written (`fin.outbox`), no publisher yet |

Stack: Node 22 + TypeScript, Fastify, zod, `pg`; React 18 + Vite; PostgreSQL 16+. Tests: vitest against a real PostgreSQL.

## Hosting

Planned on Render (to confirm). From day one: settings only in environment variables (`DATABASE_URL`, `PORT`), no paths tied to this PC, one database per maker.

## Open questions

| Question | Blocks |
| --- | --- |
| Is the core owned by us or by an engine team? Until answered, core changes still go through `06_gaps/` | How fast gaps close |
| Which TallyPrime licence do we have? The free educational mode limits voucher dates | Choosing scenario dates |
| P&C's `m2-tally` proposals (our company as a party; creating customers and vendors): built yet? | M0 masters |
| One shared checker for all four makers? (proposed: yes, `tools/compare.py` shape) | The other makers |
