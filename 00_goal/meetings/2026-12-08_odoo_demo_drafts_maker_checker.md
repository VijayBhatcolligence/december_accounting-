# Meeting 08-Dec-2026: Odoo maker on the engine; drafts, maker-checker, inventory

Raw speech-to-text: [2026-12-08_transcript_raw.txt](2026-12-08_transcript_raw.txt) (about 55 min). It is rough; most speakers come through the room microphone ("Colligence Admin"); "H" is Harsha. "Udu / ODO" = **Odoo**; "IKET" = the **Aikyat engine**. This summary is our reading of the transcript; correct it if it is wrong. (Written on 9-Dec.)

## What was said

1. **Ayush's demo (Odoo maker on `accounting-anchor`).**
   - Two roles, accounts executive and accounts manager, so the maker is not the checker.
   - Invoice to Prestige Facilities, 100 units; on approve it went to the engine, passed its rules, and the lines came back: Trade Receivables, Sales – Domestic, output GST.
   - He also builds an "inventory" JSON: Cost of Goods Sold Dr 3,00,000 / Inventory Cr 3,00,000.
   - A credit note for 50 units against the invoice posted as well.
   - A November date is stopped in the app before it is sent (November is closed in the engine).
   - Drafts are kept in the browser's memory for now.
2. **The key question he could not answer clearly:** "Which APIs do you call, how many, with what payload? When you press approve, how many journal entries and lines are created, and in which tables?" The team asked every maker to be able to say this. (This is what our reports of 8-Dec answer for the Tally maker.)
3. **Drafts.** Long discussion, not decided.
   - Harsha: a draft is not a transaction; it should not enter any engine (not accounting, not sales). Keep it at the app / screen level, like a cart or a draft agreement. It may *read* the inventory (e.g. "only 2 in stock") but changes nothing.
   - Others: implementation options are a status column (draft rows ignored by the engine), a separate draft table per entity, or one common draft space. Sales-order example: draft table → sales order with a state and versions.
   - Two meanings of "draft" got mixed: my own unfinished work, and a document handed to a reviewer (a different state). A common rule is needed across the whole product, not just accounting.
4. **Maker and checker.** "Approve" is the checker's act; one person is not both. If the app (e.g. Odoo, Tally) has no approval step, don't invent one. The exact definition is to be studied (Swasthik).
5. **Inventory.** Stock should change when control of the goods passes, which may not be at the invoice. Keep inventory accounting separate from the sale: the engine gives two APIs (accounting, inventory); each app's thin backend decides whether to call the second one at once or later (delivery note, e-way bill, dispatch by the store officer).

## Decisions and directions

| ID | What |
| --- | --- |
| M8-D1 | Every maker must be able to state its API calls, payloads, entries, lines and tables |
| M8-D2 | Drafts: open. One common rule for the whole product, to be proposed |
| M8-D3 | Maker-checker only where the app itself has it; definition to be studied |
| M8-D4 | Inventory posting is separate from the invoice; the app decides when to call it |

## What this changes for us
- Our reports of 8-Dec answer M8-D1 for the Tally maker (calls, payloads, entries, lines, tables, screen by screen).
- Tally has no approval step: our app sends `approved_by` = a fixed maker id (E3), as M8-D3 says.
- `issue_goods` stays off: Tally's sales voucher posts no cost of goods (E17, M8-D4).
- The same evening the engine took drafts (billing documents: draft → approve); the draft question is answered for invoices by the engine.
