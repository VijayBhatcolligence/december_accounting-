# Meeting 01-Dec-2026, 10:48–11:15: the engine, Foundry and the Tally maker

Raw speech-to-text: [2026-12-01_transcript_raw.txt](2026-12-01_transcript_raw.txt). It is rough: "icon / I get / I can engine" = the **Aikyat engine**; "Jo / johoo" = Zoho; "udoo" = Odoo. This summary is our reading; correct it if it is wrong.

## What was said

1. **Two layers.** One common Aikyat engine, the same for every customer; accounting is one part of it (P&C is another). Foundry (the developer tool) generates each customer's role apps and customer backend from an interview. A customer backend can't invent ledgers or parties: it uses the engine's tables. Each generated backend gets a version tag.
2. **Role apps do the business; accounting listens.** For example, the store officer adjusts stock and the double entry happens on its own. Foundry builds that knowledge when it generates the customer backend.
3. **Accounting must be hardened.** It is the most important part of the product; incumbents survive because people trust their numbers.
4. **Four makers on one engine:** Tally, Zoho, Odoo (India) and QuickBooks (international). Each looks like the original, so its users need no training. Each reads and writes the engine through its own translation, and has its own copy of the engine and database.
5. **The proof:** the engine must support all the events (Swasthik's ~30 areas and their events). Same entries in the original product and in our maker; compare the reports. Progress is counted event by event, in the product's own order (masters, then vouchers).
6. **No tax intelligence.** The operator knows the rate and enters it as he does in the product.
7. **Output:** the mismatches between the product and the engine, raised as tickets.
8. **Every day at 6:30 pm:** show what was done, and the similarities and differences across products.
9. **Schedule III and reporting units** are set up when a customer is implemented; the engine stays generic.

## Decisions taken

| ID | Decision |
| --- | --- |
| M-D1 | Four makers on the one engine; **Bijay builds the Tally maker** |
| M-D2 | Each maker's screens copy the original product |
| M-D3 | No tax intelligence; only the correct entries |
| M-D4 | Each maker has its own engine and database copy |
| M-D5 | Proof = same entries in the original product and in ours, same reports |
| M-D6 | Daily review at 6:30 pm |

## Open after the meeting

| Question | Our proposal |
| --- | --- |
| Does each maker build its own report checker, or is there one shared service? | One shared: `tools/compare.py` + the Tally client pattern |
| Hosting | Render was mentioned; to confirm |
| Is P&C's party model enough for customers, suppliers and employees? | Check against M0 and M5 (payroll) events |
| Migration from Tally | Later; the library also lacks an "opening balances" event |
