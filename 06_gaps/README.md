# 06_gaps: what the core can't do yet

One file per gap: `GAP-001_short-name.md`, from [_template.md](_template.md) (or the skill `gap`). A gap is something **real Tally does that the core can't record or report**. It is the meeting's main output, so each one is written for a reader who did not see the problem.

An event waiting on a gap is set to `blocked`: `python tools/events.py --set AE-EV-014 blocked --gap GAP-001`.

| Status | Meaning |
| --- | --- |
| Open | Found, not yet designed |
| Designed | Core change agreed (expand → migrate → switch → remove) |
| Closed | Built; the blocked events re-verified |
