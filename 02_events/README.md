# 02_events: the measure

| File | What it is | Edited by |
| --- | --- | --- |
| [event_register.md](event_register.md) | **The scoreboard.** 149 events by milestone, with status | Generated: `python tools/events.py` |
| `status.csv` | Our status per event: status, date, evidence, gap, note | `python tools/events.py --set …` |
| `event_library_v2.xlsx` | The CA's library v2 (149 events, 33 areas): entries, documents, checks, RACI | **Never** (the CA's) |
| `completeness_map.html` | Kernel / capability / producer map of the 149 events | `python tools/build_completeness.py` |
| `answer_keys/` | Expected postings for 43 specimen invoices (CSV, JSON, PDF) + the invoices | Never |
| `archive/` | Library v1 (136 events in the 30 areas the meeting called "30 events") | Never |

**Statuses:** `todo` → `screen` (Tally screen exists) → `posts` (it saves to the core) → `certified` (matches real Tally, evidence attached). `blocked` = waits on a ticket in `06_gaps/`.

**If the CA sends a new library:** put it in as `event_library_v2.xlsx` (old one to `archive/`), run `python tools/events.py`: new events appear as `todo`, existing status is kept.
