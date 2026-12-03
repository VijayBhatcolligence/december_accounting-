# The framework to build the product

Written 30-Nov-2026; adjusted 01-Dec-2026 for the Tally maker. The shareable version is the Claude doc "Aikyat Accounting: the framework to build the product"; this file is the repo copy.

**In short:** one modular backend. A small accounting kernel sits at the centre, capabilities plug into it through five fixed sockets, and apps reach it only through versioned contracts. Events carry facts between parts, tasks carry people's work, and AI only proposes.

## 1. Approach: a hybrid

| | Task-based | Event-based | **Hybrid (ours)** |
| --- | --- | --- | --- |
| Answers | What does a person do, who approves? | What happened that the books must record? | Both, each in its layer |
| Weak at | Misses events no task owns; repeats logic per task | No home for judgement: 34 of 149 events post nothing | More words to learn |
| Unit we build | A task | An event | **A capability** (one build unlocks many events) |
| Measure | Tasks done | Events at a level | **Events, certified against Tally** |

**The path of every transaction:** event (a fact, stored once) → proposed entry (from the role app, or none) → task (opens filled or blank) → approval (maker ≠ checker) → voucher posted → anything failing a check becomes an exception task, never a guess.

**A voucher is the only thing that reaches the journal.** No full event sourcing: normal tables + history + an outbox of events. The journal is already never edited; corrections are reversals.

## 2. Core: what it is and how everything refers to it

| Ring | Test | Holds |
| --- | --- | --- |
| Kernel | Would every company need it, in exactly this form? | Chart, journal, periods, vouchers, maker-checker, party account, inbox, books out |
| Capability | Accounting knowledge only some events need? | GST, TDS, bank, open items, inventory, assets, schedules, FX … |
| Producer / product layer | A fact about the business, or a product's shape? | Role apps; **the Tally maker's layer** |

**One rule: arrows point inward.** The kernel knows no capability; capabilities point at the kernel; apps (and the Tally layer) see only the contract.

**Five ways to plug in:** settings (dated, per party account) · line details (1:1 with a voucher line) · registers (tie to a ledger) · generators (make vouchers through the same approval) · readers (views only).

**Table rules:** one schema per ring/capability · uuid keys, business codes are columns never foreign keys · every row carries workspace, company and (where it posts) book · read the kernel through `core_api` views, write only through its commands · extension tables share the kernel row's key · effective dates on anything law or policy can change · money `numeric(18,2)` · every check in the database and the app under one code · nothing in the journal is edited · a field registry lists every column's ring, socket and owner.

**Moving a field into or out of core:** add → copy over → switch readers (old view kept) → remove old. Example: `book_id` on the journal entry (gap G39).

## 3. Architecture

One modular backend, clean layers inside, a BFF per app in front, events through a transactional outbox. Not microservices: Dr = Cr must hold in one transaction.

| Layer | Holds | Never holds |
| --- | --- | --- |
| App (UI) | Screens, fields | Ledgers, rules |
| BFF / product layer | Shapes data per screen; **for the Tally maker, the translation to and from the core** | Accounting rules, balances |
| Application | One command per task action; the transaction; the outbox row | SQL details |
| Domain | Kernel + capabilities | I/O |
| Adapters | PostgreSQL, outbox, AI client, IRP, banks, P&C | Rules |

Between our backend and another (P&C, another team's app): events + ids only, no foreign key across databases (gap G57). The outbox + inbox make "never posts twice" a mechanism.

## 4. AI-native

AI proposes, the deterministic core checks, a person approves. The AE app and kernel stay unintelligent (REC-D1). We keep, beside each entry: the source document, what the machine read, the proposal and its reason, the person's decision, similar past cases. Corrections become the training data and the test. Each event type climbs 0 not supported → 1 recorded → 2 controlled → 3 proposed → 4 automatic, only when the CA's answer keys pass. Rule: if a rule can be written, it is code, not AI.

## 5. What a product needs

Tenancy and books · **the audit trail (an edit log that can't be switched off; to confirm with the CA)** · period close · roles and approval limits · law packs (GST, TDS, dated) · numbering · import from Tally · export to the CA · integration hygiene · reports · testing on every change · operations (tracing, backups, data in India) · decision records.

## 6. The recipe for every capability or event

1. Place it: ring, socket, the events it unlocks.
2. Contract first: the events and the proposed entry.
3. Its own tables: links point inward only.
4. Commands: one per task action, with checks.
5. Both paths through one command: automatic and typed.
6. AI hook, if any: what it proposes, what is logged.
7. Tests: the CA's answer keys must pass. **For the Tally maker: certified against real Tally.**
8. Screens in the product's design (here: Tally's).
9. Release checks.
10. Update the register and the daily note.

Decisions from this framework are in [decisions.md](decisions.md) (FW-D1 to FW-D8).
