"""Build verification scenarios from the CA's own entries.

Reads sheet "3 Accounting Entries" of 02_events/event_library_v2.xlsx (the CA's Dr/Cr lines
per event) and writes one JSON scenario per event to 05_verification/scenarios/<event>.json.
A scenario is what we post into REAL Tally and into OUR app; then the two trial balances
are compared (tools/compare.py).

Each scenario guesses the Tally group of every ledger and the Tally voucher type from the
lines. A guess is marked `"check": true` so a person confirms it once; after that, the
confirmed names live in 03_tally/mapping/ledger_groups.csv and win over the guess.

Usage
  python tools/tally/scenario.py                 all events
  python tools/tally/scenario.py AE-EV-001 ...   some events
"""
import csv
import json
import os
import re
import sys
from collections import OrderedDict, defaultdict

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
XLSX = os.path.join(ROOT, "02_events", "event_library_v2.xlsx")
OUTDIR = os.path.join(ROOT, "05_verification", "scenarios")
CONFIRMED = os.path.join(ROOT, "03_tally", "mapping", "ledger_groups.csv")
DEFAULT_DATE = "2026-11-05"  # inside FY 2026-27; change per run if the Tally licence limits dates

# (pattern, Tally predefined group). First match wins. Order matters.
GROUP_RULES = [
    (r"bank charges|charges a/c|interest paid|interest on", "Indirect Expenses"),
    (r"\(customer\)|debtor", "Sundry Debtors"),
    (r"\(vendor\)|\(supplier\)|creditor|\(contractor\)|\(transporter\)", "Sundry Creditors"),
    (r"\bcgst\b|\bsgst\b|\bigst\b|\bcess\b|\bgst\b|\btds\b|\btcs\b|duties", "Duties & Taxes"),
    (r"\bbank\b|\bhdfc\b|\bicici\b|\bsbi\b|\baxis\b|current a/c|od a/c", "Bank Accounts"),
    (r"\bcash\b|petty", "Cash-in-Hand"),
    (r"^sales\b|sales -|\bsales a/c", "Sales Accounts"),
    (r"^purchase|purchases? -", "Purchase Accounts"),
    (r"income|discount received|interest received|commission received", "Indirect Incomes"),
    (r"salary|wages|payable|outstanding|provision", "Current Liabilities"),
    (r"advance|prepaid|deposit|receivable", "Loans & Advances (Asset)"),
    (r"depreciation", "Indirect Expenses"),
    (r"machinery|building|furniture|vehicle|computer|equipment|fixed asset|plant", "Fixed Assets"),
    (r"stock|inventory|raw material|finished goods", "Stock-in-Hand"),
    (r"loan", "Loans (Liability)"),
    (r"capital", "Capital Account"),
    (r"freight|carriage|power|consumable", "Direct Expenses"),
]
CASH_BANK = {"Bank Accounts", "Cash-in-Hand"}


def load_confirmed():
    out = {}
    if os.path.exists(CONFIRMED):
        with open(CONFIRMED, newline="", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                out[r["ledger"].strip()] = r["group"].strip()
    return out


def clean_name(name):
    return re.sub(r"\s+A/c$", "", name.strip())


def guess_group(name, confirmed):
    if name in confirmed:
        return confirmed[name], False
    low = name.lower()
    for pat, grp in GROUP_RULES:
        if re.search(pat, low):
            return grp, True
    return "Indirect Expenses", True


def guess_voucher(lines):
    groups_dr = {l["group"] for l in lines if l["side"] == "Dr"}
    groups_cr = {l["group"] for l in lines if l["side"] == "Cr"}
    if groups_dr <= CASH_BANK and groups_cr <= CASH_BANK:
        return "Contra"
    if "Sales Accounts" in groups_cr and "Sundry Debtors" in groups_dr:
        return "Sales"
    if "Purchase Accounts" in groups_dr and "Sundry Creditors" in groups_cr:
        return "Purchase"
    if "Sales Accounts" in groups_dr and "Sundry Debtors" in groups_cr:
        return "Credit Note"
    if "Purchase Accounts" in groups_cr and "Sundry Creditors" in groups_dr:
        return "Debit Note"
    if groups_cr & CASH_BANK:
        return "Payment"
    if groups_dr & CASH_BANK:
        return "Receipt"
    return "Journal"


def read_entries():
    wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)
    ws = wb["3 Accounting Entries"]
    by_event, names = OrderedDict(), {}
    last = None
    for r in ws.iter_rows(min_row=2, values_only=True):
        eid = r[0] or last
        if not eid:
            continue
        last = eid
        if r[1]:
            names[eid] = r[1]
        if not r[4]:
            continue
        by_event.setdefault(eid, []).append({
            "side": str(r[3]).strip(), "account": str(r[4]).strip(),
            "debit": float(r[5] or 0), "credit": float(r[6] or 0),
            "assumption": r[7] or "",
        })
    return by_event, names


def build(eid, raw, name, confirmed):
    lines = []
    for x in raw:
        ledger = clean_name(x["account"])
        grp, check = guess_group(ledger, confirmed)
        lines.append({"side": x["side"], "ledger": ledger, "group": grp, "check": check,
                      "amount": x["debit"] or x["credit"]})
    dr = round(sum(l["amount"] for l in lines if l["side"] == "Dr"), 2)
    cr = round(sum(l["amount"] for l in lines if l["side"] == "Cr"), 2)
    ledgers = OrderedDict((l["ledger"], {"name": l["ledger"], "group": l["group"], "check": l["check"]})
                          for l in lines)
    return {
        "event": eid,
        "name": name,
        "date": DEFAULT_DATE,
        "voucher_type": guess_voucher(lines),
        "narration": f"{eid} {name}",
        "balanced": dr == cr,
        "totals": {"debit": dr, "credit": cr},
        "needs_review": dr != cr or any(l["check"] for l in lines),
        "ledgers": list(ledgers.values()),
        "lines": lines,
        "assumptions": [x["assumption"] for x in raw if x["assumption"]],
    }


def main():
    os.makedirs(OUTDIR, exist_ok=True)
    by_event, names = read_entries()
    confirmed = load_confirmed()
    want = sys.argv[1:] or list(by_event)
    stats = defaultdict(int)
    for eid in want:
        if eid not in by_event:
            print(f"{eid}: no entry lines in the library (a no-entry event: certify by report)")
            continue
        sc = build(eid, by_event[eid], names.get(eid, ""), confirmed)
        with open(os.path.join(OUTDIR, f"{eid}.json"), "w", encoding="utf-8") as f:
            json.dump(sc, f, indent=2, ensure_ascii=False)
        stats["written"] += 1
        stats["unbalanced"] += not sc["balanced"]
        stats["review"] += sc["needs_review"]
    print(f"scenarios written: {stats['written']} · unbalanced (several entries in one event, split by hand): "
          f"{stats['unbalanced']} · with a guess to confirm: {stats['review']}")


if __name__ == "__main__":
    main()
