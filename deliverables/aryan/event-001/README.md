# Event 001 · the sales invoice · Tally maker app

3 December 2026 · Bijay (Tally maker app) for the Accounting Engine (Aryan) · sample data only

## What we did

1. **Ran it in the real TallyPrime** (EDU), on a new, empty company **UAT Valves Private Limited**, GSTIN 29AAECU0000U1Z1.
   We made only the set-up the invoice needed (`setup.md`), then posted **Sales SI/26-27/0420** dated **2-Dec-2026** to
   Ganesh Engineering: Hydraulic Valve, 100 NOS at ₹5,000, HSN 8481, GST 18 %. Tally gave the number itself and showed the
   due date 1-Jan-2027 from the customer's 30-day credit period. We captured every sub-screen the invoice opened before posting, and the
   reports after (`screens/tally/`), and exported the voucher and the trial balance with Tally's own export (`exports/`; all masters in `extra/exports/`).
2. **Checked the result.** Tally posted exactly your expected entry. The Day Book (`after_02`) shows Ganesh Engineering
   Dr 5,90,000.00; Sales – Domestic Cr 5,00,000.00; Output CGST Cr 45,000.00; Output SGST Cr 45,000.00. The Trial Balance on
   2-Dec-26 is 5,90,000.00 on each side (`after_04`, `after_05`, `exports/tally_trial_balance_2-Dec-26.xml`).
3. **Listed every field** (`fields.md`): the screen, its sub-screens (Dispatch Details, Party Details, Statutory Details/e-Way Bill, Bill-wise Details), the F12 options that hide fields, and what
   Tally keeps in the voucher without showing it. The complete tag list of the voucher XML, all 329 tags with a value,
   is in `extra/fields_tally_xml.md`.
4. **Our app.** Our app copies TallyPrime. Where it lacked something Tally keeps on this invoice, we added it (voucher type
   numbering, the buyer's PIN code and PAN, consignee, e-Way Bill details, godown and batch). The same invoice in our app
   gives the same number, entry, bill and trial balance (`screens/app/app_*`, `extra/exports/app_*.json`).
5. **Filled your common form** for the run (`event.json`), by hand, from our app's posted invoice (approved by a second person).
   Our app does not build or send the event yet; that is our next step (see question 1).

## Invoice mode or voucher mode, and why

TallyPrime's Sales voucher has three modes (Ctrl+H, `invoice_00`): **Item Invoice**, Accounting Invoice, As Voucher.
F8 opened it in Accounting Invoice mode; we switched to **Item Invoice**, for three reasons:

- The test data is a sale of goods with quantity, rate and HSN. Item Invoice is the mode for that. It also prints a GST tax invoice.
- In Item Invoice mode the user enters the business facts (party, sales ledger, item, quantity, rate). Tally works out
  the tax and the lines. As Voucher means typing Dr/Cr lines by hand, which is what your "facts, not lines" rule avoids.
- Your facts map one to one: item amounts give `taxable_value`, tax lines `cgst`/`sgst`, the party total `total`.

Accounting Invoice mode posts the same entry without a stock item (party, sales ledger with an amount, tax ledgers). It is
the mode for a service invoice or a price escalation (in our S2 run, the Debit Note used it).

## Answers to your questions

**1. Who is `approved_by`?** Tally has no approval step, and its voucher keeps no user at all: the XML has no maker or
approver tag (`ISSECURITYONWHENENTERED` No). TallyPrime can keep user details when the company uses security control or
its audit features; this company did not, and we did not test those.
**Our app has the Approve step you suggest:**
- the **Accounts Executive** saves the invoice (it waits, `screens/app/app_05`);
- the **Accounts Manager** approves it (`screens/app/app_06`, `app_07`), and only then is it posted;
- only the Accounts Manager can approve (the test checks that the maker is refused); the database also refuses an
  approval by the same person who saved it.

`made_by` = the Accounts Executive, `approved_by` = the Accounts Manager. Our app will send the event on Approve; today it
records the approval and posts, and `event.json` was filled by hand from that record.

**2. Does a Tally sales voucher need a godown or stock item?** In **Item Invoice** mode it needs a **stock item**, and the
item had a **unit** (NOS; we did not try an item without one). It does **not** need a godown to be created: Tally has one built in, "Main Location" (it is in
`extra/exports/tally_all_masters.xml`). With godowns off Tally asks for none and stores the line in "Main Location", batch "Primary
Batch", by itself (XML `BATCHALLOCATIONS.LIST`). It also needs a **sales ledger**: with F12 "Select common Ledger Account for Item Allocation" = Yes
(Tally's default, `invoice_06`) it is asked once in the header; with No it is asked per item line (see "did not fit" 1).
Accounting Invoice mode asks for no stock item (not tried in this run; our earlier S2 run used it for the Debit Note). Item lines stay in our app (OTHER), as
your v0 says. Our app now keeps the godown and batch names too.

**3. Who sets the voucher number?** **Tally's numbering**, on the Sales voucher type, set once (`screens/tally/setup_10a`, `setup_10b`):
- prefix "SI/26-27/" from 1-Apr-26;
- starting number 420;
- width 4, prefill with zero;
- restart yearly.

Tally then gave SI/26-27/0420 itself, and offered SI/26-27/0421 for the next invoice (`invoice_09`). The bill takes the
same name (F12 "Use Voucher No. as Bill Reference"). We send it as `invoice_no`. Our app now numbers the same way. A
different GST invoice number can still be typed; then it is kept as typed.

**A caution on this set-up:** the restart row (1-Apr-26, 420, Yearly) restarts at 420 every year, and there is only one
prefix row. On 1-Apr-27 Tally would give SI/26-27/0420 again unless a prefix row "SI/27-28/" from 1-Apr-27 is added
(with a restart row from 1-Apr-27 giving that year's first number). Your open item is keyed on `invoice_no`, so a repeated number would be refused.

## What did not fit the common form v0

1. **The sales ledger.** The Tally user picks the revenue account on the invoice ("Sales – Domestic"; a company may have
   Sales – Export, Sales – Services …). The form has no fact for it, so the engine's rule would have to choose.
   Suggestion: a fact such as `revenue_account_hint`, or one event type per kind of sale.
2. **The due date is a credit period in Tally.** Tally stores a base date and a period, not the due date: XML
   `BILLCREDITPERIOD JD="46357" P="30 Days"` (46357 = 2-Dec-26, the "wef" date on `invoice_05`). We send the worked-out
   date (2-Dec-26 + 30 = 2027-01-01). Tally's party master also has "Check for credit days during voucher entry".
3. **The bill.** Tally keeps a bill reference with its type (New Ref here). Its name is the voucher number by default but
   can be changed. Your open item is named by `invoice_no`; if the bill name differs, we have no fact for it.
4. **Item lines.** HSN 8481, quantity 100 NOS, rate 5,000, the GST rate per tax head (CGST 9, SGST 9, IGST 18), godown and
   batch. Not facts in v0 (OTHER). GSTR-1's HSN summary needs them per invoice.
5. **The party as printed.** Tally copies the buyer's name, address, state, PIN code, GSTIN, PAN and the consignee onto the
   voucher at the time of issue. `customer_party_id` points to P&C, which may change later; GSTR-1 needs the buyer's GSTIN
   as it was on the invoice. Our app keeps the copy (P&C rule "keep what you used").
6. **Nature of transaction.** Tally's "Local Sales - Taxable" carries more than `tax_type`: also Exempt, Nil Rated,
   exports, SEZ, deemed exports. Round 2 will need more values than `cgst_sgst` / `igst`.
7. **Changes after posting.** A Tally voucher can be altered or cancelled after it is saved. The XML has `ALTERID`
   (version), `ISCANCELLED`, `ISOPTIONAL`, `ISPOSTDATED`, and an effective date. v0 has only "approved"; amend and cancel
   events will be needed.
8. **Narration** (empty here) has no fact. Suggestion: an optional `narration` kept on the entry.
9. **e-Way Bill, transport, dispatch details**: APP, as your v0 says. Tally asked after saving whether to send the voucher
   for e-Way Bill generation (we said No).
10. **`source_refs`** is empty: this minimal run had no sales order or delivery note. In our full S2 run the same invoice
    referred to Delivery Note 1 (`[{"type": "delivery_note", "no": "1"}]`), which was made against Sales Order SO 0391.

## Notes for reading Tally's exports

- The XML files are **UTF-16**, as Tally writes them; open them with an editor that reads UTF-16.
- **Signs:** Tally writes a debit as a **negative** amount (party -590000.00; trial balance Ganesh -590000.00).
- "Sales – Domestic" has an **en dash** (–), not a hyphen; match ledger names exactly.
- The Day Book export carries the whole voucher (every tag), not only the Day Book lines. `extra/exports/tally_all_masters.xml` has the
  company's groups, ledgers, unit, stock item, voucher types and GST registration as Tally exported them.

## The ids in `event.json`

Parties and Contacts has not given ids yet, so `book_id` and `customer_party_id` are the ids from our own reference
backend for this run: `fin.book.book_id` c922b561-60fe-443d-9e28-ff67d5da005b (UAT Valves Private Limited) and
`pc.party.party_id` e7154d24-5f3a-464b-85e2-a09f6d6a02f5 (Ganesh Engineering). Replace them with your sample ids when you
send them. `made_by` and `approved_by` are our two users' role names (`tally.app_user.display_name`); their contact ids in
this run are 9aac2bd6-cfcd-4567-8c93-9915341dcfe0 (Accounts Executive, `fin.sales_invoice.submitted_by_contact_id`) and
b80460fa-ca41-4de3-adf7-b41ac6dba8f7 (Accounts Manager, `decided_by_contact_id`). Tell us whether you want names or ids.

## Differences between Tally and our app that remain

- **Ledger defaults:** on the creation screens Tally offered **Services** as a sales ledger's Type of Supply and **Others**
  as a Duties & Taxes ledger's Type of Duty (seen while entering; not in a screenshot). The masters export agrees: fields
  we did not touch keep these defaults (Output CGST `GSTTYPEOFSUPPLY` Services; Sales – Domestic `TAXTYPE` Others). Our
  app defaults to Goods and GST. The values chosen and posted are the same.
- **The event is not sent yet:** our app posts on Approve and writes its own outbox record; building and sending your
  `invoice_approved` form is the next step.
- **Numbering method:** our app stores the method (Automatic, Manual …) but numbers every voucher automatically. Manual
  numbering is not enforced yet.

## The folder

| File | What |
|---|---|
| `README.md` | this |
| `fields.md` | first your facts → the screen field and screenshot each comes from (Tally and our app); then every field: screen, sub-screens, F12, XML-only; where it is seen, value, mandatory, fact, ENG/PNC/APP/OTHER, our app |
| `setup.md` | the least set-up, in order, with menu paths |
| `event.json` | the common form, filled in |
| `screens/tally/` | **The real TallyPrime** (26): `setup_*` the set-up behind `setup.md`; `invoice_*` the invoice (mode, every sub-screen it opened, F12, before posting, after save; not opened: I More Details, L Optional, T Post-Dated); `after_*` after posting (Day Book, the posted voucher, Trial Balance) |
| `screens/app/` | **Our app** (11): `app_*` numbering, the invoice, maker → checker, Day Book, Trial Balance, Ledger Vouchers |
| `exports/tally_*.xml` | TallyPrime's own export: Day Book (whole voucher) and Trial Balance |
| **`extra/`** | **More than you asked, for checking if you want it:** |
| `extra/fields_tally_xml.md` | all 329 tags of Tally's posted voucher, each explained (proof no field was missed) |
| `extra/exports/tally_all_masters.xml` | TallyPrime's export of all masters |
| `extra/exports/app_*.json` | our app's posted invoice and trial balance |
