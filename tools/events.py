"""The event register: the CA's library + our status -> 02_events/event_register.md

The CA's library (02_events/event_library_v2.xlsx) says WHAT must work: 149 events.
02_events/status.csv says HOW FAR each event is in the Tally maker. Only this script
and you edit status.csv; the register is generated, never edited by hand.

Usage
  python tools/events.py                      rebuild the register, print the summary
  python tools/events.py --summary            print the one-line summary only
  python tools/events.py --set AE-EV-001 posts
  python tools/events.py --set AE-EV-001 certified --evidence 05_verification/runs/2026-12-03_AE-EV-001.md
  python tools/events.py --set AE-EV-014 blocked --gap GAP-002 --note "no bill-wise in core"

Statuses, in order: todo -> screen -> posts -> certified;  blocked = waiting on a gap ticket.
"""
import argparse
import csv
import datetime
import os
import sys
from collections import OrderedDict

try:
    import openpyxl
except ImportError:
    sys.exit("openpyxl is missing: pip install openpyxl")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX = os.path.join(ROOT, "02_events", "event_library_v2.xlsx")
STATUS = os.path.join(ROOT, "02_events", "status.csv")
OUT = os.path.join(ROOT, "02_events", "event_register.md")
SETUP = os.path.join(ROOT, "02_events", "setup_chain.csv")
SETUP_READY = {"screen", "certified"}  # "seeded" does not count: a seed row proves nothing
FIELDS = ["event_id", "status", "updated", "evidence", "gap", "note"]
STATUSES = ["todo", "screen", "posts", "certified", "blocked"]
LABEL = {"todo": "To do", "screen": "Screen ready", "posts": "Posts to core",
         "certified": "Certified vs Tally", "blocked": "Blocked (gap)"}

# Tally's own order of work. Each of the library's 33 areas belongs to one milestone.
MILESTONES = OrderedDict([
    ("M0", ("Company and masters", ["Masters", "Context events"])),
    ("M1", ("Cash, bank and journal (no tax)", ["Cash receipts and payments", "Petty cash",
            "Bank receipts and payments", "Bank transfers", "Journal entries",
            "Employee reimbursements"])),
    ("M2", ("Sales, purchase and expenses (GST)", ["Sales accounting", "Purchase accounting",
            "Direct expenses", "Indirect expenses"])),
    ("M3", ("Returns and notes", ["Sales returns", "Purchase returns",
            "Debit notes and credit notes"])),
    ("M4", ("Taxes and statutory dues", ["GST accounting", "TDS accounting",
            "Statutory dues and reconciliations"])),
    ("M5", ("Period-end and long-term", ["Provisions and accruals", "Prepaid expenses",
            "Fixed assets and depreciation", "Loans and advances",
            "Salary and payroll accounting"])),
    ("M6", ("Inventory", ["Inventory adjustments"])),
    ("M7", ("Reports and checks (no entry)", ["Bank reconciliation", "Customer ledger verification",
            "Vendor ledger verification", "General ledger verification",
            "Outstanding receivables and payables", "Financial statement schedules and reconciliations",
            "Supporting document management", "Accounting error identification and rectification"])),
    ("M8", ("Branches and group companies", ["Inter-branch / inter-company transactions"])),
])
AREA_TO_M = {a: m for m, (_, areas) in MILESTONES.items() for a in areas}


def load_events():
    wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)
    ws = wb["2 Event Master"]
    rows = ws.iter_rows(values_only=True)
    head = [str(h).strip() if h else "" for h in next(rows)]
    ix = {h: i for i, h in enumerate(head)}
    events = []
    for r in rows:
        if not r or not r[ix["Event ID"]]:
            continue
        entry = str(r[ix["Accounting Entry"]] or "")
        area = str(r[ix["Accounting Area"]]).strip()
        events.append({
            "id": str(r[ix["Event ID"]]).strip(),
            "area": area,
            "m": AREA_TO_M.get(area, "M?"),
            "name": str(r[ix["Event Name"]]).strip(),
            "posts": entry.strip().startswith("Dr") or " Dr " in entry or entry.startswith("(a) Dr"),
            "entry": entry,
        })
    return events


def load_setup():
    """02_events/setup_chain.csv -> list of setup items (masters an event needs first)."""
    if not os.path.exists(SETUP):
        return []
    with open(SETUP, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def setup_of(eid, setup):
    chain = [x for x in setup if eid in x.get("needed_by", "").split()]
    return sum(1 for x in chain if x["status"] in SETUP_READY), len(chain)


def load_status(events):
    rows = {}
    if os.path.exists(STATUS):
        with open(STATUS, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                rows[row["event_id"]] = row
    for e in events:  # every library event has a row; new library events start as todo
        rows.setdefault(e["id"], {"event_id": e["id"], "status": "todo", "updated": "",
                                  "evidence": "", "gap": "", "note": ""})
    return rows


def save_status(rows, events):
    order = [e["id"] for e in events] + sorted(set(rows) - {e["id"] for e in events})
    with open(STATUS, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for k in order:
            w.writerow({fld: rows[k].get(fld, "") for fld in FIELDS})


def counts(events, rows, m=None):
    sel = [e for e in events if m is None or e["m"] == m]
    c = {s: 0 for s in STATUSES}
    for e in sel:
        c[rows[e["id"]]["status"]] += 1
    c["total"] = len(sel)
    c["posting"] = sum(1 for e in sel if e["posts"])
    return c


def summary(events, rows):
    c = counts(events, rows)
    pct = round(100 * c["certified"] / c["total"]) if c["total"] else 0
    active = c["screen"] + c["posts"]
    # the current milestone = the first one not fully certified
    cur = next((m for m in MILESTONES if counts(events, rows, m)["certified"] < counts(events, rows, m)["total"]), None)
    curtxt = ""
    if cur:
        cm = counts(events, rows, cur)
        curtxt = f" · now {cur} {MILESTONES[cur][0]}: {cm['certified']}/{cm['total']}"
    setup = load_setup()
    st = f" · setup ready {sum(1 for x in setup if x['status'] in SETUP_READY)}/{len(setup)}" if setup else ""
    return (f"Certified {c['certified']}/{c['total']} ({pct}%) · in progress {active} · "
            f"blocked {c['blocked']}{curtxt}{st}")


def render(events, rows):
    today = datetime.date.today().strftime("%d-%b-%Y")
    out = [
        "# Event register: the Tally maker's scoreboard",
        "",
        f"Generated {today} by `python tools/events.py` from the CA's library and `status.csv`. "
        "**Do not edit this file**: change `status.csv` with `--set`, then rebuild.",
        "",
        f"**{summary(events, rows)}**",
        "",
        "Statuses: To do → Screen ready → Posts to core → **Certified vs Tally**; Blocked = waiting on a gap in `06_gaps/`.",
        "",
        "## By milestone (Tally's order of work)",
        "",
        "| Milestone | Events | Post an entry | Certified | In progress | Blocked |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for m, (name, _) in MILESTONES.items():
        c = counts(events, rows, m)
        out.append(f"| {m} {name} | {c['total']} | {c['posting']} | {c['certified']} | "
                   f"{c['screen'] + c['posts']} | {c['blocked']} |")
    c = counts(events, rows)
    out.append(f"| **All** | **{c['total']}** | **{c['posting']}** | **{c['certified']}** | "
               f"**{c['screen'] + c['posts']}** | **{c['blocked']}** |")
    setup = load_setup()
    if setup:
        out += ["", "## Setup items (what events need first)", "",
                "Masters and settings built once and reused. `seeded` does not count as ready: see "
                "[01_framework/events_and_setup.md](../01_framework/events_and_setup.md).", "",
                "| Setup | What | In Tally | Ours today | Status | Needed by |",
                "| --- | --- | --- | --- | --- | --- |"]
        for x in setup:
            out.append(f"| {x['setup_id']} | {x['name']} | {x['tally_path']} | {x['our_screen_today']} | "
                       f"{x['status']} | {x['needed_by']} |")
    for m, (name, _) in MILESTONES.items():
        out += ["", f"## {m} {name}", "",
                "| Event | Area | Name | Entry? | Setup | Status | Updated | Evidence / gap |",
                "| --- | --- | --- | :---: | :---: | --- | --- | --- |"]
        for e in [e for e in events if e["m"] == m]:
            s = rows[e["id"]]
            ev = " ".join(x for x in [s.get("evidence", ""), s.get("gap", ""), s.get("note", "")] if x)
            ready, total = setup_of(e["id"], setup)
            stp = f"{ready}/{total}" if total else ""
            out.append(f"| {e['id']} | {e['area']} | {e['name']} | {'yes' if e['posts'] else 'no'} | {stp} | "
                       f"{LABEL[s['status']]} | {s.get('updated', '')} | {ev} |")
    out.append("")
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--summary", action="store_true")
    ap.add_argument("--set", nargs=2, metavar=("EVENT_ID", "STATUS"))
    ap.add_argument("--evidence", default=None)
    ap.add_argument("--gap", default=None)
    ap.add_argument("--note", default=None)
    a = ap.parse_args()

    events = load_events()
    rows = load_status(events)
    if a.set:
        eid, st = a.set
        if eid not in rows:
            sys.exit(f"unknown event {eid}")
        if st not in STATUSES:
            sys.exit(f"status must be one of {STATUSES}")
        if st == "certified" and not (a.evidence or rows[eid].get("evidence")):
            sys.exit("certified needs --evidence (the verification run that proves it)")
        if st == "blocked" and not (a.gap or rows[eid].get("gap")):
            sys.exit("blocked needs --gap (the ticket in 06_gaps/)")
        rows[eid]["status"] = st
        rows[eid]["updated"] = datetime.date.today().isoformat()
        for k in ("evidence", "gap", "note"):
            v = getattr(a, k)
            if v is not None:
                rows[eid][k] = v
    save_status(rows, events)
    if a.summary:
        print(summary(events, rows))
        return
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(render(events, rows))
    print(summary(events, rows))


if __name__ == "__main__":
    main()
