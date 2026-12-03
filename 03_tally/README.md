# 03_tally: how real Tally behaves, and how it maps to the core

| Folder / file | Holds |
| --- | --- |
| [reference/tally_basics.md](reference/tally_basics.md) | The fixed parts of TallyPrime we copy: predefined groups, voucher types and keys, the screens. Each fact says where it was checked |
| `reference/<feature>.md` | One note per feature, written with the skill `tally-ref` |
| [walkthroughs/](walkthroughs/) | One specimen document recorded in real Tally and in ours, side by side (S1 sales invoice, S2 credit note, S3 debit note) |
| [mapping/concept_map.md](mapping/concept_map.md) | Each Tally concept → the core concept → what the Tally layer keeps |
| `mapping/ledger_groups.csv` | **Confirmed** Tally group of every ledger the CA's events use. Wins over the guesses in the scenarios |
| `mapping/ledger_groups_draft.csv` | The guesses, to confirm. Fix the group, then copy the row to `ledger_groups.csv` |

Rule: nothing here is written from memory alone. A fact is "checked in TallyPrime <release> on <date>" or "from help.tallysolutions.com/<page>", else marked **to verify**.
