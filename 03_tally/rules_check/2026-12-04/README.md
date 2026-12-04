# Aryan's 4-Dec rules, checked in the real TallyPrime (4 Dec 2026)

Rule D-15: Tally decides how our app behaves. Each of Aryan's rules for Event 001 was checked in TallyPrime (EDU),
company UAT Valves Private Limited. Only looked: every screen was left with Quit, nothing saved; SI/26-27/0420 unchanged.

| # | Aryan's rule (decisions.md) | What Tally does (proof) | Our app should |
|---|---|---|---|
| 1 | The user picks the sales account from the ones the rule allows | Yes: Sales ledger on the invoice (`deliverables/aryan/event-001/screens/tally/invoice_07`) | Keep (already so) |
| 2 | One Suspense account per book | Yes: built-in group **Suspense A/c** (`r08`) | Nothing for Event 001 |
| 3, 6 | Number editable only in draft; locked after approval | **No.** A posted voucher opens in **Accounting Voucher Alteration** from the Day Book (Enter: Alter) and its date, party, items and amounts can be changed (`r01`, `r02`). The **No.** is not reachable with Method **Automatic** (`r03`: the cursor stops at Date) | Allow Alter after posting (reverse and post again, as Tally changes the books); the number follows the numbering method, not a draft rule |
| 4 | One number per own GSTIN per year | Only if set: Methods Automatic, Automatic (Manual Override), Manual, Multi-user Auto, None (`r06`); with Manual Override, **Prevent creating duplicate Voucher Nos** appears, default **No** (`r07`) | To decide: our core schema refuses duplicates always |
| 6 | Cancel and reissue; a cancelled number is never reused | Yes: **X: Cancel Vch** (and **D: Delete**) in the Day Book and the voucher (`r01`, `r02`) | Build Cancel (X) as Tally; Delete is in Tally too |
| — | A draft | Tally's **Optional** voucher: **L: Optional** on the voucher (`r02`), and "Make this voucher type as 'Optional' by default" on the voucher type (`r05`) | Our "Save as draft" becomes Optional (L) |
| 10 | "From" picker (own party) | Tally keeps **GST Registration** as a master (`r04`); a company can hold more than one, and the voucher picks one | Keep |
| 8 | Everything on the screen kept | n/a (engine) | Already in `app_extras` |

## Second check (4 Dec, 12:47): typing a number, and a repeated bill name (nothing saved; Day Book unchanged, r13)

| Question | What Tally does | Proof |
|---|---|---|
| With Method Automatic, can a new Sales voucher's number be typed? | **No.** The No. (SI/26-27/0421) is shown but the cursor starts at Party A/c name; clicking the No. and typing puts the text into Party A/c name | r09, r10 |
| Can one customer get a second bill with the same name (New Ref SI/26-27/0420 for Ganesh again)? | **Yes, with a warning:** "'SI/26-27/0420' has been used earlier! Press any key to continue", then the entry goes on | r11, r12 |
| Can an invoice with a receipt against it be cancelled or renamed? | Not checked: needs a saved receipt in Tally | — |

## Third check (4 Dec, 14:44): a bill with a receipt against it — test company "Sfdghsfhggs" (UAT Valves untouched)

Set-up saved there for the test: ledgers TestCustomer (Sundry Debtors, bill-by-bill) and TestSales; Sales No. 1, 1,000
(Accounting Invoice, New Ref 1); Receipt No. 1, Cash 500 Agst Ref 1 (r14).

| Question | What Tally does | Proof |
|---|---|---|
| Alter the invoice to 300, below the 500 received | **Allowed, no warning.** Saved; the Day Book shows Sales 1 at 300, changed in place | r15, r16 |
| Cancel the invoice (X) with the receipt against it | **Allowed.** "Cancel ? Yes or No"; the Day Book keeps the voucher as **(cancelled)** with no amount; the receipt stays | r17, r18 |
| What happens to the receipt's bill | It stays against bill 1: Bills Payable shows TestCustomer, Ref 1, **500.00** (a credit) | r19 |
| Rename the bill or change the party with a receipt against it | Not tried separately; Tally did not stop the two changes above | — |
