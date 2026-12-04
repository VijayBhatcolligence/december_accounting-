# Decision log

Newest first. **Proposed** = waiting for agreement; **Agreed** = in force.

| ID | Date | Decision | Status | Where |
| --- | --- | --- | --- | --- |
| M2-D1 … M2-D6 | 02-Dec-2026 | From the meeting: the engine stores entries only (header, party/account lines, source reference); makers are front-end and the engine owner decides storage; requirements go one event and one screen at a time; work backward from the transaction screen; Tally-only UI settings stay in the maker; Bijay's approach accepted | Agreed | [meeting notes](../00_goal/meetings/2026-12-02_engine_requirements_approach.md) |
| D-10 | 03-Dec-2026 | Our tables (`fin`, `tally`, our `pc` stand-in) are **our reference backend**: they let our app run and host on its own, and they are input for Aryan, who owns the engine. For each step we give him the screen and its data; he decides the engine tables and replies with which tables each screen should use. Until he decides, we keep ours | Agreed (Bijay, 03-Dec) | [meeting notes](../00_goal/meetings/2026-12-02_engine_requirements_approach.md) |
| D-11 | 03-Dec-2026 | Progress is kept day by day in `daily/`: one note per day (plan, achieved with proof, not done) and a one-line-per-day log in `daily/README.md` | Agreed (Bijay, 03-Dec) | [daily/README.md](../daily/README.md) |
| D-12 | 03-Dec-2026 | A shared GitHub repo ([december_accounting-](https://github.com/VijayBhatcolligence/december_accounting-)) holds the app, our documents, runs, gaps, daily notes and what we send. It does **not** hold: `reference/` (others' material), raw meeting transcripts, video frames and videos, our checklist, personal tools, old copies (`.gitignore`; README "What is not in git") | Agreed (Bijay, 03-Dec) | [README](../README.md) |
| D-13 | 04-Dec-2026 | For each event we send what each owner needs, from the same real Tally run: **one folder for the engine (Aryan)** and **one for Parties and Contacts (Shivaprasad)**, in the format the other maker apps use. How our app stores things (our own tables) is internal and not sent | Agreed (Bijay, 04-Dec) | [deliverables/](../deliverables/) |
| D-14 | 04-Dec-2026 | We use the shared sample parties agreed by Shivaprasad and Aryan (`event-001-parties.md`): UAT Valves 29AAECU0000U1Z1; Ganesh Engineering 29AAECG0000G1Z8, party id `dcd8f864-487a-52aa-81dd-35036b56a146`. Payment terms and credit limit sit with Sales, bank details with Banking, not P&C | Adopted (from the POC channel, 03-Dec) | #Accounting Engine POC |
| D-9 | 02-Dec-2026 | P&C draft "Branches are parties" (PR #57) makes each of our branches an operated party. Customer and vendor accounts are keyed to `operated_party_id`, so a customer could get one account per selling branch. **Open:** one party account per company with the branch on the journal line (the CA's change log #9: one set of books, branch tags) or one account per branch. To agree with P&C and the CA before PR #57 is approved; nothing built until then | Proposed | [P&C doc §7](../docs/parties_contacts/00_pnc_what_we_have.md) |
| D-8 | 01-Dec-2026 | The Tally maker is its own app in `december_start/app`: one server (modular monolith, Node + TypeScript + Fastify) doing all processing, React screens, PostgreSQL (local now; Supabase + Render later, via `DATABASE_URL`). The core schema rev 19 is migration 0001, unchanged; our additions are later migrations naming their gaps | Agreed | [app/README.md](../app/README.md) |
| D-7 | 01-Dec-2026 | Today's goal: one sales invoice (specimen A1) shown in real Tally and in ours, side by side; then credit note E2 and debit note E4 | Agreed | [walkthroughs](../03_tally/walkthroughs/README.md) |
| D-6 | 01-Dec-2026 | Events stay the measure; each event carries a setup chain (company, GST, book, numbering, ledgers, party, item, periods). A seeded row does not count; an event is certified only when its chain is built through screens | Agreed | [events_and_setup.md](events_and_setup.md) |
| D-5 | 01-Dec-2026 | The UI is similar to Tally, not a copy: same order, names and keys where they help; our layout and checks | Agreed | [events_and_setup.md](events_and_setup.md) |
| D-4 | 01-Dec-2026 | Verification is automated against real TallyPrime over its XML port; scenarios come from the CA's own entries | Agreed | [ARCHITECTURE.md](../ARCHITECTURE.md) |
| D-3 | 01-Dec-2026 | Bijay is the sole developer and owner of this repo | Agreed | README |
| D-2 | 01-Dec-2026 | Memory = plain Markdown in this repo (Obsidian-compatible, git-tracked). Graphify only later, as a generated index, never a second store | Agreed | README |
| D-1 | 01-Dec-2026 | Folder layout of this repo | Agreed | README |
| M-D1 … M-D6 | 01-Dec-2026 | From the meeting: four makers, Bijay on Tally, screens copy the product, no tax intelligence, own database per maker, proof by same reports, daily 6:30 pm review | Agreed | [meeting notes](../00_goal/meetings/2026-12-01_engine_and_tally_maker.md) |
| FW-D1 | 30-Nov-2026 | Hybrid approach: events between apps, tasks for people, capability as the build unit, the CA's events as the measure | Proposed | [framework.md](framework.md) §1 |
| FW-D2 | 30-Nov-2026 | One modular backend + BFF + outbox, not microservices | Proposed | §3 |
| FW-D3 | 30-Nov-2026 | Kernel tables stay where they are; new capabilities get their own schemas | Proposed | §2 |
| FW-D4 | 30-Nov-2026 | A fixed system tag on each ledger, so renumbering breaks nothing | Proposed | §6 |
| FW-D5 | 30-Nov-2026 | Design the proposed-entry contract (G58) before any new capability | Proposed | §6 |
| FW-D6 | 30-Nov-2026 | Update the completeness map to the 27-Nov (REC) model | Proposed | §6 |
| FW-D7 | 30-Nov-2026 | First capability: bank and cash | Proposed, see note | §6 |
| FW-D8 | 30-Nov-2026 | Build the audit trail into the kernel now | Proposed | §5 |
| REC-D1 | 27-Nov-2026 | Role apps own their accounting and propose the entry; the AE app records like Tally | Agreed | [04_engine/tracker/proposals/REC.md](../04_engine/tracker/proposals/REC.md) |

**Note on FW-D7:** the 01-Dec meeting puts Tally's own order first, so M1 (cash, bank and journal) comes right after M0 masters. Bank and cash is still first among the capabilities.
