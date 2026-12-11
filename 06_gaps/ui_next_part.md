# What TallyPrime shows that our app does not (yet): the next part

4 December 2026 · Bijay's rule (D-15): the app shows what Tally shows; a field with nothing behind it is not shown.
Proof screens: `03_tally/ui_check/2026-12-04/` (taken in the real TallyPrime today, company UAT Valves, nothing saved)
and the S2 video frames (`t_NNNN`).

**Who gives the data** for each item when it is built: **ENG** the Accounting Engine (Aryan) · **PNC** Parties and
Contacts (Shivaprasad) · **APP** our app keeps it (a Tally setting or a screen choice) · **OTHER** another owner
(inventory, banking, payroll).

## 1. Layout changed today (to match Tally)

| Before (ours) | Tally (proof) | Now |
|---|---|---|
| Company, F11 and GST Details listed inside Gateway > Create, with our step tags (SET-01 …) | Company is its own menu, **Alt+K** (`ui_03`); Create lists only masters, under Accounting / Inventory / Statutory Masters (`ui_02`) | Alt+K Company menu (Create, Features F11). Create = Ledger; Stock Item, Unit; GST Registration. No step tags |
| Voucher Type: Sales numbering under Create | Changing an existing voucher type's numbering is **Alter** > Voucher Type | Gateway > Alter > Voucher Type: Sales |
| Gateway listed every voucher type and every report | Gateway: Masters (Create, Alter, Chart of Accounts), Transactions (Vouchers, Day Book), Reports (… Display More Reports) (`ui_01`) | Same groups and keys (C, A, H, V, K, P, D). Voucher types are on the right-hand key bar (F6, F7, F8, Alt+F5, Alt+F6, Ctrl+F8, Alt+F8) |
| F11 showed all 28 rows, 21 of them "not built yet: No" | F11 opens with "Show more features: No" and **7 rows**: on a new company (event-001 `setup_02`) and on UAT Valves today (`ui_04`) | "Show more features: No" (fixed for now) and the same 7 rows. Defaults as Tally: GST **Yes** (ours was No) |
| Sales voucher: a "From" field (engine decision 10) and long notes | Tally asks for the GST Registration only when the company has more than one; no notes | "From" not shown (this app allows one GST registration per company; the entry still carries `own_gstin`); the invoice-number note removed |
| No company: the Gateway showed every menu, disabled | Without a company Tally's menus need one first (no screenshot of this state yet: to take) | No company: the Gateway shows only Create Company (key C) |
| Company Creation: State defaulted to Karnataka; Fax field shown though nothing can be kept | State starts at "Not Applicable" (`ui_07`) | State starts at Not Applicable; Fax not shown (P&C has no fax route: below) |
| Menus picked by mouse only | Each item has a highlighted letter | Create, Alter, Alt+K and Display More Reports pick by first letter |

## 2. Not built: Tally shows them, our app does not (the next part)

| Screen | Tally item (proof) | Needed for | Data from |
|---|---|---|---|
| Gateway | Utilities: Banking | Bank reconciliation, cheques | OTHER (Banking) |
| Gateway | Balance Sheet, Stock Summary, Ratio Analysis, Dashboard (`ui_01`) | Reports | ENG (balances), OTHER (stock) |
| Gateway | Quit; the left pane (Current Period, Current Date, Name of Company, Date of Last Entry) (`ui_01`) | – | APP (dates, company list) |
| Top bar | Y Data, Z Exchange, G Go To, O Import, E Export, M Share, P Print, F1 Help; our bar shows the company, GSTIN and books-from instead | Backup, import/export, printing | APP |
| Right bar | F2 Date, F3 Company (`ui_01`) | Changing the working date; more than one company | APP |
| Create | "Change Company", "Show More" (`ui_02`) | More than one company; the full masters list | APP |
| Company Creation | Company Data Path; R: Group Company (`ui_07`) | Tally's files; group companies | Tally only / APP |
| Company Creation | Fax (`ui_07`) | Printing the fax number | PNC (no fax route yet) |
| Alt+K Company | Alter, Change (F3), Select (Alt+F3), Shut (Ctrl+F3) (`ui_03`) | More than one company; company alteration | APP + PNC (company details) |
| Alt+K Company | Online Access: Connect, Disconnect, Connectivity Status, Remote Access, Browser Access | Tally's own cloud | Tally only: nothing to build |
| Alt+K Company | Configure: Security, TallyVault, Online Access | Users and passwords; encryption | APP (users: engine's made_by) |
| Create | Group, Currency, Voucher Type (new type) (`ui_02`) | Own groups; foreign currency; own voucher types | ENG (account heads, currency), APP (voucher type) |
| Create | Stock Group, Stock Category, Godown | Stock grouping; more than one location | OTHER (inventory) |
| Create | GST Classification; Statutory Details: Company GST Details, PAN/CIN Details | Company-level GST rate; PAN/CIN shown on the company | APP / PNC (PAN, CIN are party identifiers) |
| Alter | Every master except Voucher Type: Sales | Correcting a master | Same owners as Create |
| F11 | "Show more features: Yes" and its 21 rows (frame `t_0100`): Cost Centres, Interest Calculation; Price Levels, Batches, Expiry Dates, Job Order Processing, Cost Tracking, Job Costing, Discount column, Actual and Billed Quantity; TCS, VAT, Excise, Service Tax; **Online Access**: Browser Access for Reports (Tally: Yes), Tally.NET; **Payroll**: Maintain Payroll, Payroll Statutory; **Others**: Payment Request, Multiple addresses, Mark modified vouchers | Each is a later event. Not shown now; each is still stored at Tally's default (Browser Access Yes, the rest No) so the books say what Tally would say | APP (all are Tally settings). Two touch others: **Multiple addresses** → PNC (Shivaprasad's ship-to question); **Mark modified vouchers** → ENG (Aryan's alteration and audit trail research) |
| F11 (shown) | Set/Alter Company GST Rate and Other Details; Enable TDS | Shown as Tally shows them, fixed at No ("next part") | APP; TDS → ENG when built |

## 3. Why Online Access and Payroll are not in Event 001

Event 001 (one sales invoice) needs none of them. They were on our F11 screen only because the screen copied the full
"Show all features" list from the S2 video. They are now hidden, as in Tally's default view, and listed above.

## 4. UI rules learned (check every voucher screen against these)

| Date | Rule | Where it broke | Fixed |
|---|---|---|---|
| 10-Dec | **A quantity only goes on a goods ledger.** In Item Invoice the Sales ledger takes the items (quantity × rate), so it lists only the ledgers the engine's rule allows for goods (Sales – Domestic, Sales – Export). A service ledger (Service Income – Installation, AMC) never gets a quantity: it is an amount on a "ledger below the items" line, or a line in Accounting Invoice (Ctrl+H). Sales Returns and Discount Allowed belong to notes, not to an invoice. Tally itself lets you pick any Sales Accounts ledger; we follow the accounting, and the engine refuses items on a service ledger anyway. | F8 Sales: the Sales ledger list showed Installation and AMC (Bijay) | `app/web/src/screens/SalesVoucher.tsx`, ledgers carry `income_kind` from the engine rule (`server/src/bridge/masters.ts`); test in `server/test/event002_003.test.ts` |
| 10-Dec | **Every voucher built must be reachable by its Tally key.** | F6 Receipt and F7 Journal were built but their keys were off in Event 001 scope | `app/web/src/App.tsx` |
