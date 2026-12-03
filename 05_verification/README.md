# 05_verification: the proof

**An event is certified when the same transactions give identical ledger balances in real TallyPrime and in our app.** This folder holds the inputs and the evidence.

| Folder | Holds |
| --- | --- |
| `scenarios/` | One JSON per event, built from the CA's own Dr/Cr lines by `python tools/tally/scenario.py` (115 events that post an entry) |
| `runs/` | Balances pulled from Tally and from our app, and the comparison report per event (the evidence) |
| `test_docs/` | Test documents (see its README) |

## How one event is verified

1. **Confirm the scenario.** Each ledger's Tally group is a guess until it is in `03_tally/mapping/ledger_groups.csv`. Fix it once; rebuild with `python tools/tally/scenario.py AE-EV-001`.
2. **Real Tally** (on the PC with TallyPrime, company "Aikyat Verification" loaded, server on port 9000):
   `python tools/tally/tally_client.py post 05_verification/scenarios/AE-EV-001.json`
   `python tools/tally/tally_client.py balances --out 05_verification/runs/tally_tb.json`
3. **Our app:** post the same scenario through the app's API, then save its ledger balances as `runs/ours_tb.json` (same shape: `{ledger: {"balance": debit-positive}}`).
4. **Compare:** `python tools/compare.py 05_verification/runs/tally_tb.json 05_verification/runs/ours_tb.json --event AE-EV-001` → `runs/<date>_AE-EV-001.md`.
5. **Record:** `python tools/events.py --set AE-EV-001 certified --evidence 05_verification/runs/<date>_AE-EV-001.md`.

## Rules

- Use a Tally company made only for verification. Balances are cumulative: either verify events in order and compare cumulative balances, or restore an empty company per event.
- No-entry events (34) are certified by matching the report (BRS, ledger, ageing), not balances.
- The Tally XML format in `tools/tally/tally_xml.py` is marked "verify on the first run": fix it there once if our TallyPrime release answers differently.
