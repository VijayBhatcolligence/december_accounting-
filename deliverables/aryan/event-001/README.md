# Event 001 · the sales invoice · Tally maker app

3 December 2026, updated 4 December for the common form v0.1 · Bijay (Tally maker app) for the Accounting Engine (Aryan) · sample data only

## What changed on 4 December

`event.json` is now in the **common form v0.1** shape, following your decisions of 4 December:

- **One write door:** the file is the entry the app would send, with the header, the facts, the **four lines** the rule makes,
  and `app_extras`. Line 2 is the sales ledger the user picked (Sales – Domestic), which settles our earlier point 1 below.
- **`source_key`** is our app's record UUID for this invoice (`0c97a047-…`), no longer the invoice number.
- **Renamed:** `customer_party_id` → `counterparty_id`, `seller_gstin` → `own_gstin`, `event_date` → `entry_date`; `rule_version` added;
  `made_by` written like your example (`accounts.executive`); `approved_by` is **null**: our app follows Tally, which has no
  approval step (see question 1).
- **`app_extras`:** the item line (HSN, quantity, rate, discount, GST rates, godown, batch) and the credit period under `sales`;
  the voucher type, the sales ledger picked, the nature of transaction and the narration under `app`.
- **Not taken from your form, so to check against `common-form.md`:** we had the 4 December decisions, the engine flow page and
  the updated report, but not `common-form.md` itself. The header and fact names follow the report's "Our Event 001 entry,
  field by field" table. The key names inside `lines` (`account`, `side`, `amount`, `subledger_party_id`, `counterparty_id`,
  `bill`) and inside `app_extras` are ours; we will rename them to match yours. Accounts are given by name; the ids come from
  your set-up. The optional `counterparty_gstin` is left out (see "The ids and the sample data").
- `app_extras.app.revision_no`: 0 as first approved; 1, 2 … when the posted voucher is altered, as Tally allows (below).
- The v0 file is replaced; the Tally run, the screenshots and `fields.md` are unchanged.

**Your rules checked in the real TallyPrime (4 Dec)** — screenshots in `03_tally/rules_check/2026-12-04/` of our repo.
Our app follows Tally; where your rules differ, we ask the engine to support Tally's behaviour (sent to you on 4 Dec):

| Your rule | Tally | Our app |
|---|---|---|
| 1 User picks the account the rule allows | Yes: Sales ledger on the invoice | Same |
| 2 Suspense per book | Yes: Suspense A/c group | Nothing for Event 001 |
| 3, 6 Number editable only in draft; locked after approval | No: a posted voucher is altered from the Day Book (date, party, items, amounts); the No. is fixed only because the method is Automatic | Alter after posting (approved by the Accounts Manager); old entry reversed, new one posted; same `source_key`, `revision_no` + 1 |
| 4 One number per own GSTIN a year | Only if "Prevent creating duplicate Voucher Nos" = Yes (Manual Override, Manual; default No) | As Tally |
| 6 Cancel, number never reused | Yes: X Cancel Vch (also D Delete) | Cancel: entry reversed, number stays used; we queue `invoice_cancelled` (our shape until you give yours) |
| Draft | Tally's Optional voucher (L) | Optional: nothing sent until it is made regular |
| 10 From picker | GST Registration is a Tally master (several per company) | From field |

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
5. **Filled your common form** for the run (`event.json`, now v0.1), by hand, from our app's posted invoice (approved by a
   second person). Our app does not build or send the entry yet; that is our next step (see question 1).

## Invoice mode or voucher mode, and why

TallyPrime's Sales voucher has three modes (Ctrl+H, `invoice_00`): **Item Invoice**, Accounting Invoice, As Voucher.
F8 opened it in Accounting Invoice mode; we switched to **Item Invoice**, for three reasons:

- The test data is a sale of goods with quantity, rate and HSN. Item Invoice is the mode for that. It also prints a GST tax invoice.
- In Item Invoice mode the user enters the business facts (party, sales ledger, item, quantity, rate). Tally works out
  the tax and the lines. As Voucher means typing Dr/Cr lines by hand; with v0.1 the approved posting rule makes the lines at the click instead.
- Your facts map one to one: item amounts give `taxable_value`, tax lines `cgst`/`sgst`, the party total `total`.

Accounting Invoice mode posts the same entry without a stock item (party, sales ledger with an amount, tax ledgers). It is
the mode for a service invoice or a price escalation (in our S2 run, the Debit Note used it).

## Answers to your questions

**1. Who is `approved_by`?** Tally has no approval step, and its voucher keeps no user at all: the XML has no maker or
approver tag (`ISSECURITYONWHENENTERED` No). TallyPrime can keep user details when the company uses security control or
its audit features; this company did not, and we did not test those.
**Our app follows Tally (decided 4 Dec):** no approval step. The Accounts Executive accepts the invoice and it is posted at
once. So `made_by` = the Accounts Executive and `approved_by` = **null**. Your check "maker ≠ approver" would refuse this:
please let the engine take an entry with no approver from an app that has no approval step, as Tally.
(Our app can still switch on a maker-checker mode; the run's screenshots `screens/app/app_05` to `app_07` were taken with it
on, before this decision. The entry and books are the same either way.)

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
same name (F12 "Use Voucher No. as Bill Reference"). We send it as `invoice_no`. Our app now numbers the same way. With
Method **Automatic** the number cannot be typed, in Tally or in our app (`03_tally/rules_check/2026-12-04`, r09, r10); with
Automatic (Manual Override) or Manual it can.

**A caution on this set-up:** the restart row (1-Apr-26, 420, Yearly) restarts at 420 every year, and there is only one
prefix row. On 1-Apr-27 Tally would give SI/26-27/0420 again unless a prefix row "SI/27-28/" from 1-Apr-27 is added
(with a restart row from 1-Apr-27 giving that year's first number). Your rule of one invoice number per own GSTIN per financial year (decision 4) would refuse it.

## What did not fit the common form v0, and where each stands with v0.1

1. **The sales ledger.** The Tally user picks the revenue account on the invoice ("Sales – Domestic"; a company may have
   Sales – Export, Sales – Services …). The form has no fact for it, so the engine's rule would have to choose.
   Suggestion: a fact such as `revenue_account_hint`, or one event type per kind of sale.
   **v0.1: settled** (decision 1): the user picks from the accounts the rule allows; line 2 of `event.json`.
2. **The due date is a credit period in Tally.** Tally stores a base date and a period, not the due date: XML
   `BILLCREDITPERIOD JD="46357" P="30 Days"` (46357 = 2-Dec-26, the "wef" date on `invoice_05`). We send the worked-out
   date (2-Dec-26 + 30 = 2027-01-01). Tally's party master also has "Check for credit days during voucher entry".
   **v0.1:** unchanged; the period itself is kept in `app_extras.sales.credit_period`.
3. **The bill.** Tally keeps a bill reference with its type (New Ref here). Its name is the voucher number by default but
   can be changed. Your open item is named by `invoice_no`; if the bill name differs, we have no fact for it.
   **v0.1:** the bill now sits on line 1 (reference, dates); a different bill name would go in its reference. Please confirm.
4. **Item lines.** HSN 8481, quantity 100 NOS, rate 5,000, the GST rate per tax head (CGST 9, SGST 9, IGST 18), godown and
   batch. Not facts in v0 (OTHER). GSTR-1's HSN summary needs them per invoice.
   **v0.1:** kept in `app_extras.sales` (decision 8, awaiting the lead).
5. **The party as printed.** Tally copies the buyer's name, address, state, PIN code, GSTIN, PAN and the consignee onto the
   voucher at the time of issue. `customer_party_id` (now `counterparty_id`) points to P&C, which may change later; GSTR-1 needs the buyer's GSTIN
   as it was on the invoice. Our app keeps the copy (P&C rule "keep what you used").
   **v0.1:** partly settled: the optional `counterparty_gstin` covers the GSTIN; the rest stays with P&C and our app.
6. **Nature of transaction.** Tally's "Local Sales - Taxable" carries more than `tax_type`: also Exempt, Nil Rated,
   exports, SEZ, deemed exports. Round 2 will need more values than `cgst_sgst` / `igst`.
   **v0.1:** still open; we put Tally's value in `app_extras.app.nature_of_transaction`.
7. **Changes after posting.** A Tally voucher can be altered or cancelled after it is saved. The XML has `ALTERID`
   (version), `ISCANCELLED`, `ISOPTIONAL`, `ISPOSTDATED`, and an effective date. v0 has only "approved"; amend and cancel
   events will be needed.
   **v0.1: Tally differs from your rule 6.** Tally alters a posted voucher (and cancels or deletes it); our app does the same,
   so the engine receives a new version of the same `source_key` (or a cancel). Asked on 4 Dec: reverse and repost, or replace;
   and the cancel and delete shapes.
8. **Narration** (empty here) has no fact. Suggestion: an optional `narration` kept on the entry.
   **v0.1:** in `app_extras.app.narration`.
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

## The ids and the sample data

- `counterparty_id` (was `customer_party_id`) is Ganesh Engineering's shared sample id from Parties and Contacts
  (`dcd8f864-487a-52aa-81dd-35036b56a146`, `event-001-parties.md`), as all apps use.
- `book_id` comes from the engine (the From picker: UAT Valves' book, own party `852e36a7-7b30-5886-a207-813198a2f620`,
  which P&C confirmed on 4 December: one GSTIN, no branch party); we have not set up a book on the engine yet. With your
  fixed-id migration (decision 13) we will put the real id in.
- `source_key` `0c97a047-8eab-4af4-be20-d18aecc78f32` is the id of this invoice's record in our app (made when the record is
  created; it stays the same if the number changes in draft).
- `made_by` and `approved_by` are our two users, written as in your example. Tell us if you want P&C person ids instead.
- The Tally run used the customer details from our earlier S2 run (Ganesh's GSTIN 29AAPFG7315M1ZQ), made before the shared
  sample data was agreed. The shared GSTIN is 29AAECG0000G1Z8. The buyer's GSTIN was not one of your v0 facts, so `event.json`
  and the entry are the same either way; only the Party Details screenshots show the older GSTIN. For that reason we left
  the new optional `counterparty_gstin` out; if sent, it would be the shared 29AAECG0000G1Z8.

## Differences between Tally and our app that remain

- **Ledger defaults:** on the creation screens Tally offered **Services** as a sales ledger's Type of Supply and **Others**
  as a Duties & Taxes ledger's Type of Duty (seen while entering; not in a screenshot). The masters export agrees: fields
  we did not touch keep these defaults (Output CGST `GSTTYPEOFSUPPLY` Services; Sales – Domestic `TAXTYPE` Others). Our
  app defaults to Goods and GST. The values chosen and posted are the same.
- **The entry is not sent yet:** our app posts on Accept and writes its own outbox record; building and sending your
  v0.1 entry is the next step, once the rule read (`GET /accounting-core/rules/{event_type}`) and the TypeScript SDK are ready.
- **Numbering method:** Automatic (the number cannot be typed) and Automatic (Manual Override) (it can, and "Prevent
  creating duplicate Voucher Nos" applies) work as in Tally. Manual still offers the next number instead of a blank field.

## The folder

| File | What |
|---|---|
| `README.md` | this |
| `fields.md` | first your facts → the screen field and screenshot each comes from (Tally and our app); then every field: screen, sub-screens, F12, XML-only; where it is seen, value, mandatory, fact, ENG/PNC/APP/OTHER, our app |
| `setup.md` | the least set-up, in order, with menu paths |
| `event.json` | the common form v0.1, filled in (the entry: header, facts, lines, `app_extras`) |
| `screens/tally/` | **The real TallyPrime** (26): `setup_*` the set-up behind `setup.md`; `invoice_*` the invoice (mode, every sub-screen it opened, F12, before posting, after save; not opened: I More Details, L Optional, T Post-Dated); `after_*` after posting (Day Book, the posted voucher, Trial Balance) |
| `screens/app/` | **Our app** (11): `app_*` numbering, the invoice, maker → checker, Day Book, Trial Balance, Ledger Vouchers |
| `exports/tally_*.xml` | TallyPrime's own export: Day Book (whole voucher) and Trial Balance |
| **`extra/`** | **More than you asked, for checking if you want it:** |
| `extra/fields_tally_xml.md` | all 329 tags of Tally's posted voucher, each explained (proof no field was missed) |
| `extra/exports/tally_all_masters.xml` | TallyPrime's export of all masters |
| `extra/exports/app_*.json` | our app's posted invoice and trial balance |
