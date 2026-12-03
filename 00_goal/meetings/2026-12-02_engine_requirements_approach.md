# Meeting 02-Dec-2026, evening: how the makers give requirements to the engine

Raw speech-to-text: [2026-12-02_transcript_raw.txt](2026-12-02_transcript_raw.txt). It is rough. "ICAT / iClip / Ikeath" = the **Aikyat engine**; "Udo / Udu / Woodo" = **Odoo**; "Tiley" = Tally; "Ariane / RN / Aaron" = the **engine owner** (Arian, the name as heard); "PNC / partisan contacts" = **P&C**. This summary is our reading of the transcript; correct it if it is wrong.

Time was short. Bijay showed the Tally video and explained the scenario and the approach. The live demo of our app was not shown.

## What was said

1. **What the accounting engine is.** The engine only has to store entries: a header, and lines that say which party, which account, debit or credit, and how much, plus a reference to the source document (sales order, PO, voucher no.). It does not need to know whether a sale was "credit" or "cash", or to group entries by event. That meaning is decided by the sender: a role app (later, Foundry's accounting AI) or a maker app such as Tally or Odoo. A sender may send two lines or five.
2. **The invoice stays a billing object.** The engine keeps the entry and a link to where it came from.
3. **Money and goods are two accounts.** Ask two questions separately: did goods move, and did money move? Inventory is a separate engine, to be thought through later.
4. **Who does what.**
   - The 5 makers (Tally, Zoho, Odoo, QuickBooks, NetSuite) act as front-end people.
   - The engine owner acts as the back-end person and has to accommodate all of them.
   - Each maker builds its own translation layer.
   - The engine owner "learns the five languages" and makes one common language from them.
5. **How requirements are given.**
   - One event at a time, one screen at a time.
   - For each screen, say what data the screen needs to show, such as the customer and account drop-downs, the posting period and the date.
   - Also say what data it sends when saved.
   - The engine owner decides where and how to store each item: in the engine, in P&C, or in a maker's own table. Makers do not decide table names.
   - A post-mortem comes later, for example "100 tables, of which about 12 are core accounting".
6. **Tally-only settings are not engine.** Settings that only shape Tally's screens (UI features) stay in the maker.
7. **The different thought: work backward from the transaction.** This was the "sambar" and "laptop" examples.
   - Start from the screen where the transaction happens, for example the sales invoice.
   - List only what that screen needs: company, currency, fiscal year, the receivable part of the chart, the party, the ledger, the item, quantity, rate and amount.
   - Bring only those, not every company-setup field. NetSuite's company setup, with fax, subsidiaries and return address, was the example of what not to start from.
   - Progress is counted in events, so the aim is to reach the first event fastest.
8. **Order of work.** Start with the "set up the books" block and the credit sales event, with only the setup that event needs.
9. **Bijay's approach was accepted** ("what you have done is also correct"): the end-to-end Tally video, the scenario covering 10 of the 149 events, and the field lists. The remark was about direction only: start from the screen and go back to the masters.
10. **Logistics.**
    - The engine owner first gives a draft (a common SQL).
    - The makers then say what they need.
    - Separate local copies come after that.

## Decisions taken

| ID | Decision |
| --- | --- |
| M2-D1 | The engine stores entries only: header + party/account lines (debit, credit, amount) + reference to the source document. Event meaning is the sender's job |
| M2-D2 | Makers are front-end; the engine owner is back-end and decides storage (engine, P&C or maker table) |
| M2-D3 | Requirements go to the engine owner one event and one screen at a time: what the screen reads, what it sends |
| M2-D4 | Work backward from the transaction screen; only the setup that event needs |
| M2-D5 | Tally-only UI settings stay in the Tally maker, not the engine |
| M2-D6 | Bijay's approach (scenario video, events covered, field lists) is accepted |

## What this changes for us

| Before the meeting | Now |
| --- | --- |
| Masters first, in Tally's order (company → features → GST → ledgers → items → vouchers) | Start from the voucher screen and go back. For each screen: what it reads, what it sends |
| We designed the `fin` tables ourselves (step 0 on 2-Dec changed `fin.book`, `fin.setting_definition`, `fin.book_setting`, `fin.debtor_account`) | `fin` is the engine owner's. Our step-0 changes and the design study become **requirements and proposals to him**; our local copy keeps them until he decides |
| One document per area (masters field map, voucher field map) | One requirement sheet per screen, per event: fields read, fields sent, and our suggestion of where each sits (engine / P&C / Tally layer) |
| Tally-only settings in our `tally` schema | Unchanged: the meeting agrees they stay with the maker |

## Open after the meeting

| Question | Our proposal |
| --- | --- |
| Who exactly is the engine owner, and in what form does he want requirements (a document per screen, an API shape, SQL)? | Send one sheet per screen, starting with the sales invoice (AE-EV-001) |
| Bijay said on 2-Dec that "everything except P&C is ours". The meeting puts `fin` with the engine owner | Treat `fin` as his. Keep our changes as proposals with reasons (the design study has them) |
| Inventory as a separate engine: who owns it? | Ask. Until then our stock lines stay in the Tally layer, as today |
