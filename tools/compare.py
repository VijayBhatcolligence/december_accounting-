"""Compare two trial balances (Tally's and ours) and write the evidence file.

Both inputs are JSON: {ledger: {"balance": debit-positive number, "group": "..."}}
(tools/tally/tally_client.py balances writes Tally's; our app's /api/reports/ledger-balances
must write the same shape).

  python tools/compare.py 05_verification/runs/tally_tb.json 05_verification/runs/ours_tb.json --event AE-EV-001

Exit code 0 = identical to the paisa (the event can be certified), 1 = differences.
The report goes to 05_verification/runs/<date>_<event>.md and is the --evidence for
python tools/events.py --set <event> certified.
"""
import argparse
import datetime
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load(p):
    d = json.load(open(p, encoding="utf-8"))
    return {k.strip(): (v["balance"] if isinstance(v, dict) else float(v)) for k, v in d.items()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("tally")
    ap.add_argument("ours")
    ap.add_argument("--event", default="run")
    a = ap.parse_args()
    t, o = load(a.tally), load(a.ours)
    names = sorted(set(t) | set(o))
    rows, bad = [], 0
    for n in names:
        tv, ov = round(t.get(n, 0.0), 2), round(o.get(n, 0.0), 2)
        if tv == 0 and ov == 0:
            continue
        ok = tv == ov
        bad += not ok
        rows.append(f"| {n} | {tv:,.2f} | {ov:,.2f} | {'same' if ok else 'DIFFERENT'} |")
    tt, ot = round(sum(t.values()), 2), round(sum(o.values()), 2)
    today = datetime.date.today().isoformat()
    verdict = "MATCH: certify" if bad == 0 and tt == 0 and ot == 0 else f"{bad} ledger(s) differ"
    md = [f"# Verification {a.event}, {today}", "", f"**Result: {verdict}**", "",
          f"Tally: `{a.tally}` · ours: `{a.ours}`. Balances are debit-positive.", "",
          "| Ledger | Tally | Ours | |", "| --- | ---: | ---: | --- |", *rows,
          f"| **Total (must be 0)** | **{tt:,.2f}** | **{ot:,.2f}** | |", ""]
    out = os.path.join(ROOT, "05_verification", "runs", f"{today}_{a.event}.md")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w", encoding="utf-8").write("\n".join(md))
    print(f"{verdict} -> {os.path.relpath(out, ROOT)}")
    sys.exit(0 if bad == 0 else 1)


if __name__ == "__main__":
    main()
