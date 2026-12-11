# Lessons: read before every task

Every failed review or redo adds one lesson. Before a task starts, the teammate reads the lessons for its **area** and **screen**. Breaking the same lesson twice stops the task (the tracker tells the lead).

Format (the board reads it; keep it):

```
## L-nn · <the rule, one line>
- Area: UI | Tally | Engine | Backend | Integration | QA | Accounting | Team
- Screen: <screen or event, or "all">
- Failed: <what went wrong, where, when>
- Broken again: 0
```

## L-01 · A quantity only goes on a goods ledger
- Area: UI
- Screen: F8 Sales
- Failed: the Sales ledger list in Item Invoice showed Service Income – Installation and AMC, so items with quantity could be put on a service ledger (Bijay, 10-Dec-2026). Fixed: goods ledgers only; services go as an amount below the items.
- Broken again: 0

## L-02 · Every voucher built opens with its Tally key
- Area: UI
- Screen: all
- Failed: F6 Receipt and F7 Journal were built on 10-Dec but their keys were off in the Event 001 scope, so nobody could open them.
- Broken again: 0

## L-03 · Sub-screens open as pop-ups at Tally's moment
- Area: UI
- Screen: all vouchers
- Failed: Sales, notes and receipt draw Dispatch, Party Details, Bill-wise and Bank Allocations inline, always open; Tally opens each as a pop-up after a set field (Bijay, 10-Dec-2026). Open: tasks 10 and 11.
- Broken again: 0

## L-04 · A field with no home is not shown, or marked Not saved
- Area: Backend
- Screen: all
- Failed: (rule from 9-Dec-2026, when our own backend was removed) nothing is stored by our app.
- Broken again: 0

## L-05 · The engine's behaviour is what a recorded answer shows
- Area: Engine
- Screen: all
- Failed: on 10-Dec the credit-note accounts (Discount Allowed) worked only in our test double, which guessed; the real engine was never asked.
- Broken again: 0

## L-06 · In Tally automation, wait between keys and send space as a key
- Area: Tally
- Screen: all
- Failed: typed names and amounts were lost in voucher fields (9–10-Dec); Ctrl+A in Tally accepts, it is not select-all; Esc clears a field.
- Broken again: 0

## L-07 · Messages to Aryan, Shivaprasad or Cliq go out only after Bijay approves the exact text
- Area: Team
- Screen: all
- Failed: (standing rule) drafts only, in `deliverables/`.
- Broken again: 0

## L-08 (proposal) · Leave Tally screens with Ctrl+Q, not Esc: Esc clears a field first, even in F12
- Area: Tally
- Screen: all (vouchers, F12 Configuration, masters)
- Failed: 11-Dec-2026 run (lead): in F12 Configuration, Esc blanked "Provide Buyer details" on screen; a second Esc closed the screen with no Quit? box (the value stayed Yes, `03_tally/ui_check/2026-12-11/CHK_f12_unchanged_1.jpg`). In a voucher, Esc 1 clears the field and Esc 2 on the empty field asks "Quit ? Yes or No" (`V-05_quit_box_1`, `_2`). Ctrl+Q left every untouched screen without a prompt. Proposed by analyst (task #21); extends L-06; the lead accepts or drops it.
- Broken again: 0

## L-09 · When a Tally screenshot shows a value, build that value and flag it "to verify"; never keep our old default
- Area: UI
- Screen: F8 Sales (all vouchers)
- Failed: T25 (11-Dec-2026) kept "Provide GST/e-Way Bill details" at No and the tax lines automatic while waiting for V-02 / V-07, although `e1/invoice_07` showed Yes and `e2/invoice_04` showed the tax amount filled after the user's pick. The 11-Dec run confirmed both (`03_tally/ui_check/2026-12-11/V-02_*`, `V-07_*`). Review fail by analyst.
- Broken again: 0

