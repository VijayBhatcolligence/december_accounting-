# tools

Python 3.10+, `pip install openpyxl`. Run from the repo root.

| Script | Does |
| --- | --- |
| `events.py` | Builds `02_events/event_register.md` from the CA's library + `status.csv`; `--set` changes an event's status; `--summary` prints the one-line number |
| `daily.py` | Starts today's note in `daily/` with fresh numbers and what changed |
| `tally/scenario.py` | Builds a verification scenario per event from the CA's Dr/Cr lines |
| `tally/tally_xml.py` | TallyPrime XML: import masters and vouchers, read ledger balances |
| `tally/tally_client.py` | Talks to real TallyPrime on `TALLY_URL` (default `http://localhost:9000`): `ping`, `post`, `balances` |
| `compare.py` | Compares Tally's and our balances; writes the evidence file; exit 0 = match |
| `build_completeness.py` | Builds `02_events/completeness_map.html` (kernel / capability / producer map) |
