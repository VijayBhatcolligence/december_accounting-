# Event 001 · the fields that belong to neither the engine nor P&C

07-Dec-2026 · Bijay (Tally maker app) · **for the meeting with Aryan and Shivaprasad, not sent**

**The rule we sorted by:**
- **P&C holds the parties.** Our company and the customer are parties; the customer has no book.
- **The engine holds the books** of our own parties: settings, accounts and entries.

TallyPrime shows **220 fields** on the Event 001 screens:

| Where | Fields | File |
|---|---:|---|
| The engine | 69 | `deliverables/aryan/event-001/what_we_need_by_screen.md` |
| P&C | 35 | `deliverables/shivaprasad/event-001/what_we_need_by_screen.md` |
| **Neither: listed here, with the reason** | **116** | this file |

**Updated 7-Dec after Shivaprasad's reply:**
- the 8 GST compliance settings came here, under Taxation (D5);
- the e-Way Bill Dispatch from / Ship to addresses went to P&C;
- D1 and D2 are confirmed.

A field is in one file only.

**This is our best sorting.** In the meeting, Aryan and Shivaprasad tell us what is wrong. A field here may belong to
one of them, and a field in their files may belong here. We move it.

| Group | Fields | Why it is not the engine's or P&C's | What we ask |
|---|---:|---|---|
| 1. Tally's own screen settings | 43 | They change how Tally's screens behave, not the books and not a party | Agree that our app keeps them |
| 2. Printed and shipping details | 22 | Printed on the invoice or the e-Way Bill; not a book's data and not a party's record | Agree that our app keeps them |
| 3. Another owner | 51 | They belong to sales terms, banking, inventory, voucher numbering or Taxation | Confirm or name the owner: **D1 – D5** |

Screens:
- S1 Company Creation, S2 F11;
- S4 ledger Sales – Domestic, S5 ledgers Output CGST / SGST, S6 ledger Ganesh Engineering;
- S7 Unit, S8 Stock Item, S9 Voucher Type Sales;
- S10 Sales voucher, S11 Day Book and Trial Balance.

Proof: `deliverables/aryan/event-001/screens/tally/`.

---

## Group 1 · Tally's own screen settings · 43 fields

**Why neither:** these options decide what Tally's screens show and ask. They don't change the books or a party. Where
one matters (the F11 switches), it is already in the engine's file as a book setting.

| Screen | Fields | Count |
|---|---|---:|
| S1 Company Creation | Company Data Path (Tally's folder on the PC) | 1 |
| S2 F11 Features | Show more features (shows more rows) | 1 |
| S6 Ganesh Engineering | Set/Alter additional GST details (opens more GST fields) | 1 |
| S9 Voucher Type Sales (`setup_10a`) | Name; (alias); Select type of voucher; Abbreviation; Activate this Voucher Type; Use effective dates; Allow zero-valued transactions; Make 'Optional' by default; Allow narration in voucher; Provide narrations for each ledger; Enable default accounting allocations; WhatsApp voucher after saving; Print voucher after saving; Use for POS invoicing; Default title to print; Default bank; Default jurisdiction; Set/alter declaration; Name of Class | 19 |
| S10 Sales voucher | Voucher mode (Ctrl+H: Item Invoice); Day (shown under the date); Provide GST/e-Way Bill details (opens the sub-screen) | 3 |
| S10 F12 Configure (`invoice_06`) | the 18 options (Provide Buyer details; Provide Dispatch, Order and Export details; Select common Ledger Account for Item Allocation; Use Voucher No. as Bill Reference …), all at Tally's defaults | 18 |

## Group 2 · Printed and shipping details · 22 fields

**Why neither:** they are printed on the invoice or the e-Way Bill. A sales or tax ledger is an account, not a party, so
its mailing details are print text. All of them are empty in Event 001. Our app keeps them with the invoice or the
ledger.

For Shivaprasad: the carrier and the transporter can become parties later (a relationship code, settled 4-Dec). Today
Tally keeps them as plain text.

| Screen | Fields | Count |
|---|---|---:|
| S4 Sales – Domestic | Mailing Name; Address; PAN/IT No. | 3 |
| S5 Output CGST / SGST | Mailing Name; Address; PAN/IT No. | 3 |
| S10 Dispatch Details (`invoice_02`) | Dispatch Doc No.; Dispatched through; Destination; Carrier Name/Agent; Bill of Lading/LR-RR No.; Date; Motor Vehicle No. | 7 |
| S10 Additional Details: e-Way Bill (`invoice_04`) | e-Way Bill No.; Date; Transporter Name; Transporter ID; Mode; Doc/Lading/RR/AirWay No.; Date; Vehicle Number; Vehicle Type. (Dispatch from and Ship to are addresses from P&C: Shivaprasad, 7-Dec) | 9 |

## Group 3 · Another owner · 51 fields: D1 – D5

**Why neither:** these are business data, but they belong to sales terms, banking, inventory or voucher numbering. Our
app keeps them **until** the owner takes them.

| # | Owner | Fields | Count | Status | Who confirms | Our proposal |
|---|---|---|---:|---|---|---|
| D1 | **Sales terms** (the agreement with the customer) | S6: Default credit period (30 Days, which gives the due date); Check for credit days during voucher entry | 2 | **Confirmed by Shivaprasad, 7-Dec:** Sales (M13), not P&C | Aryan | Confirm. Our app keeps them until Sales exists; the due date goes to the engine as a fact |
| D2 | **Banking** | S4, S5, S6: Provide bank details (No) | 3 | **Confirmed by Shivaprasad, 7-Dec:** Banking | Aryan | Confirm. Not used in Event 001 |
| D3 | **Inventory** (no owner named yet) | S7 Unit: Type, Symbol, Formal name, UQC, Number of decimal places (5). S8 Stock Item: Name, (alias), Under, Units, GST applicability, HSN/SAC Details, HSN/SAC, Description, GST Rate Details, Taxability Type, GST Rate (18 %), Type of Supply, Rate of Duty, Opening Quantity, Rate, Value (16). S10 item line: Name of Item, Quantity, Rate, per (4). S11 Day Book: Inwards Qty, Outwards Qty (2); Trial Balance: Opening Stock (1) | 28 | Open | Aryan (program) | Our app keeps them for now; only the amounts go to the engine. **The item's GST rate (18 %) makes the tax**, so its owner matters |
| D4 | **Voucher numbering**: our app, or a number series kept with the book in the engine? | S9: Method of Voucher Numbering; Numbering behaviour on insertion/deletion; Set/Alter additional numbering details; Show unused vch nos.; Starting Number; Width of Numerical Part; Prefill with zero; Restart Numbering; Prefix Details; Suffix Details | 10 | Open | Aryan | Our app: Tally users set the numbering per voucher type. The number goes to the engine as `invoice_no` (A4 in Aryan's file: does the engine also refuse a repeat?) |
| D5 | **Taxation** (no owner named yet) | S3 GST Registration: Assessee of Other Territory; Periodicity of GSTR-1; GST Username; Mode of Filing; e-Invoicing applicable; e-Way Bill applicable; Applicable from; Applicable for intrastate | 8 | **Shivaprasad, 7-Dec:** compliance settings, Taxation, not P&C | Aryan (program) | Our app keeps them until Taxation exists. Ask the same owner about the GST rate and HSN of items and ledgers (D3, and A8 in Aryan's file): they are tax data too |

---

## Decided already (for the record)

| Point | Decided by | When |
|---|---|---|
| Mailing Name = the party's legal name | Shivaprasad | 4-Dec |
| Our own party is UAT Valves itself (one GSTIN, no branch party) | Shivaprasad | 4-Dec |
| CIN is covered (`IN_CIN`); a transporter is a relationship code | Shivaprasad | 4-Dec |
| Credit terms with Sales (M13); bank details with Banking | Shivaprasad and Aryan; confirmed by Shivaprasad | 4-Dec, 7-Dec |
| Event 001 picks the sample parties; creating parties comes later | Shivaprasad | 7-Dec |
| Use P&C's sample values for Ganesh (29AAECG0000G1Z8 / AAECG0000G) | Shivaprasad | 7-Dec |
| GST registration type sits with the GSTIN in P&C, dated; the other registration settings are Taxation's | Shivaprasad | 7-Dec |
| The invoice number is a reference; the key is the record's UUID (`source_key`) | the 3-Dec meeting | 3-Dec |
| One control account (Trade Receivables) plus the party tag | the 3-Dec meeting | 3-Dec |
