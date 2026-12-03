> **Superseded on 1-Dec-2026** by [S2: Ganesh Engineering main scenario](S2_ganesh_main_scenario.md), taken from Swasthik's Sales UAT. Kept for history; the A1 demo data was deleted from Tally and our app.

# S1: one sales invoice, in real Tally and in ours

**Today's goal (01-Dec-2026):** record the CA's specimen invoice **A1** end to end, first in real TallyPrime and then in our app, and show side by side what is the same and what differs. Event **AE-EV-001** (credit sale of goods within Karnataka). Setup chain: SET-01 … SET-09, SET-12 ([register](../../02_events/event_register.md)).

## The scenario (specimen A1)

| Field | Value |
| --- | --- |
| Document | Tax invoice **TI/26-27/0101**, 02-Nov-2026, e-invoice |
| Seller | ABC Industries Pvt Ltd, Peenya, Bengaluru · Karnataka (29) · GSTIN 29AAACA1234A1Z5 |
| Buyer | **XYZ Traders**, Mysuru · Karnataka (29) · GSTIN 29ABCFX1234K1Z2 · 30 days credit |
| Line | Brass ball valve 1" (industrial) · HSN 8481 · 100 NOS × ₹1,000 = ₹1,00,000 · GST 18% |
| Tax | Place of supply Karnataka → CGST 9% ₹9,000 + SGST 9% ₹9,000 |
| Total | **₹1,18,000** |

**The entry the CA expects** (answer key `02_events/answer_keys/expected_postings.csv`, A1):

| Ledger | Dr ₹ | Cr ₹ |
| --- | ---: | ---: |
| XYZ Traders (Debtor) | 1,18,000 | |
| Sales – Domestic Goods | | 1,00,000 |
| Output CGST | | 9,000 |
| Output SGST | | 9,000 |

## Part A: in real TallyPrime

Sources: Tally's help pages on company GST setup, party ledgers and GST sales (links at the end). **Rehearse once before the meeting**: tick each step with what our TallyPrime release shows.

| # | Step | Where in TallyPrime | What to enter | Setup |
| --- | --- | --- | --- | --- |
| 1 | Create the company | Alt+K (Company) > Create | ABC Industries Pvt Ltd · Karnataka · financial year from 1-Apr-2026 · books beginning 1-Apr-2026 | SET-01, SET-03 |
| 2 | Turn on GST | F11 (Company Features) > Enable Goods and Services Tax (GST) = Yes | State Karnataka · Registration type Regular · GSTIN 29AAACA1234A1Z5 | SET-02 |
| 3 | Sales ledger | Create > Ledger | Sales – Domestic Goods · under Sales Accounts · GST applicable · type of supply Goods | SET-05, SET-06 |
| 4 | Tax ledgers | Create > Ledger (twice) | Output CGST · under Duties & Taxes · type of duty GST · Central Tax. Output SGST · same · State Tax | SET-07 |
| 5 | Customer | Create > Ledger | XYZ Traders · under Sundry Debtors · bill-by-bill Yes · credit 30 days · State Karnataka · Registration type Regular · GSTIN 29ABCFX1234K1Z2 | SET-08 |
| 6 | Unit and item | Create > Unit; Create > Stock Item | Unit NOS. Item "Brass ball valve 1 inch" · unit NOS · GST applicable · HSN 8481 · 18% | SET-09 |
| 7 | Numbering | Sales voucher type (default automatic) | Voucher no. TI/26-27/0101 (or keep Tally's number and put ours in Reference) | SET-04 |
| 8 | **The invoice** | Alt+G > Create Voucher > F8 (Sales); Ctrl+H > Item Invoice | Date 2-Nov-2026 (F2) · Party XYZ Traders · Sales ledger Sales – Domestic Goods · item 100 NOS @ 1,000 · select Output CGST and Output SGST (₹9,000 each) · bill-wise New Ref TI/26-27/0101, 30 days · Ctrl+A to save | AE-EV-001 |
| 9 | Check | Day Book (2-Nov) · Ledger XYZ Traders · Trial Balance | XYZ Traders ₹1,18,000 Dr; Sales ₹1,00,000 Cr; CGST and SGST ₹9,000 Cr each | Evidence |

The free educational mode of TallyPrime may limit which dates you can use; if 2-Nov is refused, use the date it allows **in both** apps.

## Part B: in our app (the AE app)

Run: `role-app-accounts-executive/app/sales` → `npm run db:start` (after a restart) → `npm run dev` → http://localhost:5174. Click-paths are from the code; **rehearse once**.

| # | Step | Where in our app | What happens | Setup status |
| --- | --- | --- | --- | --- |
| 1–4 | Company, GST registration, book, groups, ledgers, numbering | Already there: **seeded** by code. Show them in Rules → Backend view (tables read back from PostgreSQL) | Our company is **Aikyat Biscuits Pvt Ltd** (Karnataka, GSTIN 29AAECA0000A1ZQ), not ABC Industries. Same state, so the tax is the same | seeded: not counted |
| 5 | Customer | Tasks → Create a customer → "A blank form (type your own)" | Party XYZ Traders, GSTIN 29ABCFX1234K1Z2, category domestic B2B regular, 30 days → Submit → the checker approves → account active | screen ✓ |
| 6 | Item | Not possible today | Our items are seeded biscuits; the A1 item does not exist | **todo** (prep below) |
| — | Period | Not possible today | Only Oct-2026 is open; 2-Nov-2026 is refused | **todo** (prep below) |
| 8 | **The invoice** | Tasks → Sales: book a sales voucher → New sales voucher (+) → voucher type Tax invoice | Customer XYZ Traders · date · item line 100 × ₹1,000 · GST 18% calculated · **the entry typed** (since 27-Nov): Dr XYZ Traders 1,18,000 / Cr Sale of Products 1,00,000 / Cr Output CGST 9,000 / Cr Output SGST 9,000 → Submit → Rajan checks → posted | AE-EV-001 |
| 9 | Check | Rules → Backend view: `sales_invoice`, `journal_entry`, `journal_line`; the top bar shows "Saved to PostgreSQL" | Same four lines and amounts | Evidence |

### Prep for the demo: done 01-Dec-2026 (seed changes in the AE app, not committed)

1. **November 2026 opened**: `src/sales/catalogue.ts` → `PERIODS` gains `'2026-11': 'open'`.
2. **The A1 item added**: `ITEMS['BV-001']` Brass ball valve 1" (industrial), HSN 848180 (our app needs 6 digits; the specimen prints 8481), 18%, NOS, ₹1,000.
3. **Stock for it**: `src/sales/inventory.ts` → lot BV-2610, 500 nos at ₹700 (the CA's own cost in E1). A goods sale without stock is refused (STOCK_SHORT).

Typecheck passes. Run `npm test` on the Windows PC before the demo. Then `npm run db:reset` (or Demo → "Reset the demo") so the database holds the new item and lot.

These are seed changes: they make the demo run, and they are exactly what SET-09 and SET-12 say is missing (screens for items and periods).

## Part B2: in the new Tally maker app (`app/`, 01-Dec-2026)

Everything above is done **through screens, nothing seeded**: Create Company → GST details → ledgers (Sales – Domestic Goods, Output CGST, Output SGST, XYZ Traders under Sundry Debtors) → Unit and Stock Item → Accounts Manager approves XYZ Traders → F8 invoice TI/26-27/0101 → Accounts Manager approves → Day Book and Trial Balance. Steps and keys: [app/README.md](../../app/README.md) "The demo".

- The book is **periodic**, as Tally keeps stock, so the entry has **no cost lines**: exactly the four lines of the CA's A1 key.
- Tested end to end (`npm test`): XYZ Traders 1,18,000 Dr; Sales – Domestic Goods 1,00,000 Cr; Output CGST and SGST 9,000 Cr each; Trial Balance agrees.
- Not yet compared with real Tally: that is the step that certifies AE-EV-001.

## Part C: side by side

| | Real Tally | Ours today | Same? |
| --- | --- | --- | --- |
| Company, GST, ledgers | The user creates them, ~10 minutes | Seeded by code; no screen | **Different**: SET-01 … SET-07 to build |
| Customer | One ledger screen under Sundry Debtors | Request → approval → account (maker-checker) | Same data; ours adds control |
| Item | Created with HSN and rate | Seeded; A1 item missing | **Different**: SET-09 |
| Tax on the invoice | Computed from the item's rate and the party's state | Computed the same way (place of supply) | Same |
| Who writes the entry | Tally builds it from the voucher | The AE types it; the app checks Dr = Cr and the tax heads (27-Nov REC model) | **Different by choice**: ask the meeting |
| Approval | Saved at once | Checked by Rajan, then posted | Different by design (maker-checker) |
| Ledger names | Free text ("Sales – Domestic Goods") | CA's chart with codes ("401010 Sale of Products") | Mapping needed: same ledger, two names |
| Period control | Any date the licence allows | Only open months | Ours stricter |
| **The entry** | Dr 1,18,000 / Cr 1,00,000 + 9,000 + 9,000 | The same four lines | **Same: this is the proof** |
| Cost of the goods sold | Not posted at sale (Tally values stock at period end) | Posted in the same voucher: Dr Cost of Goods Sold 70,000 / Cr Finished Goods 70,000 (FIFO, perpetual) | **Different by design**: the CA's A1 key has no cost lines either. Ask the CA which the core should do |

## What to say at 6:30 pm

1. The same invoice gives the **same entry** in real Tally and in ours: the four revenue and tax lines match. Ours adds two cost lines (perpetual inventory), which Tally does not post: a question for the CA.
2. Around it, Tally lets the user create every master; ours seeds most of them. That is now visible as the **setup chain**: today 1 of 12 setup items is ready through a screen.
3. Next: build the setup screens in Tally's order (company → GST → ledgers → party → item → periods), then repeat this walkthrough with credit note E2 (S2) and debit note E4 (S3).

## Sources

- [Set Up GST in Your Company](https://help.tallysolutions.com/set-up-gst-details-in-company/) (F11, GST registration details)
- [Create party ledgers for GST](https://help.tallysolutions.com/gst-master-setup/india-gst-creating-party-ledgers-for-gst-tally/)
- [Record Sales Under GST](https://help.tallysolutions.com/gst-sales-tally/) (Alt+G > Create Voucher > F8, Ctrl+H Item Invoice, Ctrl+A save)
