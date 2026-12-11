# Reports

Four reports, one page each, points only. A failure in A is the engine's, in B it is P&C's or a boundary, in C it is ours.

| File | What it tests | Written by |
| --- | --- | --- |
| `A_engine.md` | The engine alone: facts in, entry out, refusals, reads | qa (engine checks it) |
| `B_backend.md` | P&C alone and field owners | qa (backend checks it) |
| `C_integrated.md` | Screen to both backends, keys and pop-ups, balances against real Tally | qa (analyst and reviewer check it) |
| `daily.md` | The day: events moved, redo, accuracy, lessons | tracker |

## Format

```
# Report A – Accounting engine · 10-Dec-2026 · engine 47ab7f3

Result: 37 of 39 pass · first-pass 84% · 2 redone

Passed
- EV-008 sales return: 29,500, same as Tally

Failed
- EV-005 journal: refused manual_journal_not_allowed (E24)

Missing (owner)
- Customer receipt event (Aryan)

Learned today
- L-01: a quantity only goes on a goods ledger

Next
- Re-run EV-004..010 on 47ab7f3
```

- Result line first: pass count, first-pass accuracy, redo count.
- Each point names its event and the number that proves it. One line per point; no paragraphs, no history.
