# Report A – Accounting engine · 10-Dec-2026 · test double from recorded answers

Result: suites not split yet · 39 of 39 app tests pass against the test double · first-pass not measured yet

Passed
- EV-001 credit sale: Ganesh 5,90,000 = Sales 5,00,000 + CGST 45,000 + SGST 45,000
- EV-008 sales return: Sales Returns 25,000 + CGST 2,250 + SGST 2,250 = 29,500
- EV-010 debit note: 11,210 = Sales 9,500 + CGST 855 + SGST 855
- EV-004 advance: Dr HDFC Bank / Cr Advance From Customers - Ganesh 1,00,000 (manual journal)

Failed
- EV-005 advance adjusted: refused manual_journal_not_allowed (E24)

Missing (owner)
- Customer receipt event (Aryan, E24) · cash memo shape (Aryan, E23) · currency and LUT code (Aryan, E25)

Learned today
- L-05: the engine's behaviour is what a recorded answer shows

Next
- Task 2: read engine 47ab7f3; task 9: split the suites (qa)
