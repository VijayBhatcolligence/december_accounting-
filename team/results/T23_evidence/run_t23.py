"""T23 · the first run of our app (app/server) on Aryan's real engine f98e5ac, Backend 1.1 with Shivaprasad's hosted P&C (Q-21).
Every step is a call to OUR server (the screens' API); the engine's own state is read directly before and after, to prove what
reached it. Usage: python run_t23.py <our_server_url> <engine_url> <out.json>"""
import json
import sys
import urllib.error
import urllib.parse
import urllib.request

app, eng, out_path = sys.argv[1].rstrip("/"), sys.argv[2].rstrip("/"), sys.argv[3]
UAT = "852e36a7-7b30-5886-a207-813198a2f620"
GANESH = "dcd8f864-487a-52aa-81dd-35036b56a146"
VALVE = "ae87d61c-66b0-5ffe-80c9-06ecb35592bf"
BOOK = "380ae7ba-31e9-56e6-b297-9b36c299561f"
steps = []
gen = None


def http(base, method, path, body=None, headers=None):
    data = json.dumps(body).encode() if body is not None else None
    h = dict(headers or {})
    if data is not None:
        h["content-type"] = "application/json"
    req = urllib.request.Request(base + path, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, dict(r.headers), json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, dict(e.headers), json.loads(raw or b"null")
        except ValueError:
            return e.code, dict(e.headers), raw.decode(errors="replace")


def step(n, what, method, path, body=None, path_kind="hand"):
    h = {"x-user": "ae", "x-company": UAT}
    if gen:
        h["x-backend-gen"] = gen
    s, hd, b = http(app, method, path, body, h)
    row = {"n": n, "what": what, "path_kind": path_kind, "method": method, "path": path, "body": body, "status": s,
           "x_not_served": urllib.parse.unquote(hd.get("x-not-served", "")) or None, "answer": b}
    steps.append(row)
    code = b.get("code") if isinstance(b, dict) else None
    print(f"{n:>3} {s} {method:5} {path[:60]:60} {code or ''} | {what}")
    return s, b


def engine_state():
    H = {"x-workspace-id": "sales-uat"}
    _, _, docs = http(eng, "GET", f"/accounting-billing/documents?book_id={BOOK}&limit=200", headers=H)
    _, _, ents = http(eng, "GET", f"/accounting-core/books/{BOOK}/entries?from=2026-04-01&to=2027-03-31&limit=200", headers=H)
    _, _, tb = http(eng, "GET", f"/accounting-core/books/{BOOK}/trial-balance?as_of=2026-12-31", headers=H)
    _, _, fr = http(eng, "GET", "/accounting-core/field-report", headers=H)
    return {"documents": len(docs.get("documents", [])), "entries": len(ents.get("entries", [])),
            "tb": [tb.get("total_debit"), tb.get("total_credit")], "tally_maker_unknown_fields": [r for r in fr.get("rows", []) if r.get("source_app") == "tally_maker"]}


before = engine_state()
print("engine before:", before)
s, m = step(1, "Which backend is active (badge)", "GET", "/api/mode")
gen = m.get("generation")
step(2, "Reachability of each part (engine, hosted P&C)", "GET", "/api/backend/health")
step(3, "F3 company list", "GET", "/api/companies")
step(4, "The open company (Gateway header)", "GET", "/api/company")
step(5, "F11 features (stock method from the engine)", "GET", "/api/company/features")
step(6, "Ledgers (engine accounts + P&C customers)", "GET", "/api/ledgers")
step(7, "Stock items", "GET", "/api/items")
step(8, "Tax codes", "GET", "/api/tax-codes")
step(9, "F8 Sales: next voucher number on 2-Dec-2026", "GET", "/api/sales-vouchers/next-number?date=2026-12-02")
step(10, "F8 Sales: Party Details of Ganesh Engineering on 2-Dec-2026", "GET", f"/api/customers/{GANESH}/party-details?on=2026-12-02")
ev001 = {"date": "2026-12-02", "debtorAccountId": GANESH, "salesLedgerCode": "4319fa8c-e5fa-5708-add5-a68ba46cc31e", "creditDays": 30,
         "items": [{"itemCode": VALVE, "qty": 100, "rate": 5000}], "narration": "Event 001: 100 Hydraulic Valves to Ganesh Engineering"}
step(11, "Path 1 (typed by hand): preview of EV-001", "POST", "/api/sales-vouchers/preview", ev001)
step(12, "Path 1 (typed by hand): Accept EV-001", "POST", "/api/sales-vouchers", {**ev001, "sourceKey": "0e1a2b3c-4d5e-4f60-8a71-b2c3d4e5f001"})
# Path 2: filled from an event. The event (the role app's proposed invoice) carries the same facts: the customer's id from P&C,
# the item, quantity, rate, ledger, credit days. Our server receives it on the same route; the screen opens filled.
event = {"event_id": "AE-EV-001-run-t23", "source": "sales role app (illustrative event, our own body)", "invoice": {**ev001, "sourceKey": "0e1a2b3c-4d5e-4f60-8a71-b2c3d4e5f002"}}
step(13, "Path 2 (filled from an event): the event's invoice, preview", "POST", "/api/sales-vouchers/preview", event["invoice"], "event")
step(14, "Path 2 (filled from an event): Accept", "POST", "/api/sales-vouchers", event["invoice"], "event")
step(15, "Day Book, December 2026", "GET", "/api/reports/day-book?from=2026-12-01&to=2026-12-31")
step(16, "Trial Balance as on 31-Dec-2026", "GET", "/api/reports/trial-balance?asOf=2026-12-31")
step(17, "Field marks for the active backend", "GET", "/api/backend/capabilities")
after = engine_state()
print("engine after:", after)
json.dump({"engine_before": before, "engine_after": after, "event": event, "steps": steps}, open(out_path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
