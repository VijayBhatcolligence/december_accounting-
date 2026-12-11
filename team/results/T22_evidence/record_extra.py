"""T22 supplement: facts the test double needs that be_flow does not hold, asked of the real engine f98e5ac on the fresh
database aikyat_engine_f98e5ac_t22 (port 8010), AFTER the one be_flow replay. Each request and the engine's answer is kept.
Usage: python record_extra.py <base_url> <out.json>"""
import json
import sys
import urllib.error
import urllib.request
import uuid

base = sys.argv[1].rstrip("/")
H = {"x-workspace-id": "sales-uat"}
BOOK = "380ae7ba-31e9-56e6-b297-9b36c299561f"
UAT = "852e36a7-7b30-5886-a207-813198a2f620"
GANESH = "dcd8f864-487a-52aa-81dd-35036b56a146"
VALVE = "ae87d61c-66b0-5ffe-80c9-06ecb35592bf"
GST18 = "9c7ea88c-223d-5b81-bf3c-2ed5acb5cfcf"
GST0 = "f4cabcbe-88dd-5019-8ada-9ab0900fb1ac"
DISC = "176fba7f-039d-5e81-8078-cc45fa58bf91"
SALES = "4319fa8c-e5fa-5708-add5-a68ba46cc31e"
CASH = "2aa6c044-5b8e-5438-a981-1b60b57cd0af"
RETURNS = "739ed2de-6a6a-540d-b2ff-df14117eb2de"
calls = []


def call(step, method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    h = dict(H, **({"content-type": "application/json"} if data is not None else {}))
    req = urllib.request.Request(base + path, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            status, raw = r.status, r.read()
    except urllib.error.HTTPError as e:
        status, raw = e.code, e.read()
    out = json.loads(raw) if raw else None
    calls.append({"i": len(calls), "step": step, "method": method, "path": path, "body": body, "status": status, "response": out})
    code = out.get("detail", {}).get("code") if isinstance(out, dict) and isinstance(out.get("detail"), dict) else ""
    print(status, method, path, code, "|", step)
    return out


def invoice(date, qty, key=None):
    return {"book_id": BOOK, "kind": "invoice", "own_party_id": UAT, "counterparty_id": GANESH, "document_date": date, "due_date": date,
            "place_of_supply": "29", "own_gstin": "29AAECU0000U1Z1", "counterparty_gstin": "29AAECG0000G1Z8", "made_by": "accounts.executive",
            "source_app": "tally_maker", **({"source_key": key} if key else {}),
            "lines": [{"item_id": VALVE, "quantity": str(qty), "rate": "5000.00", "taxable": f"{qty * 5000}.00", "tax_code_id": GST18,
                       "tax": {"cgst": f"{qty * 450}.00", "sgst": f"{qty * 450}.00"}, "income_kind": "goods", "income_account_id": SALES}]}


# 1. periodic stock: does a goods-out post a cost entry?
call("Stock method now (perpetual from be_flow 39)", "GET", f"/accounting-inventory/settings/{BOOK}")
call("Set the stock method: periodic", "PUT", f"/accounting-inventory/settings/{BOOK}", {"stock_method": "periodic", "changed_by": "accounts.manager"})
d = call("Periodic: an invoice draft (2 valves)", "POST", "/accounting-billing/documents", invoice("2026-12-10", 2, str(uuid.uuid4())))
a = call("Periodic: approve it", "POST", f"/accounting-billing/documents/{d['document_id']}/approve", {"approved_by": "policy:company-auto-approve"})
line = a["lines"][0]["document_line_id"]
key = str(uuid.uuid4())
mv = {"book_id": BOOK, "item_id": VALVE, "kind": "issued", "quantity": "2", "on": "2026-12-10", "document_no": a["number"],
      "source_document_line_id": line, "source_key": key, "counterparty_id": GANESH, "made_by": "accounts.executive", "approved_by": "policy:company-auto-approve"}
m = call("Periodic: goods out for the invoice line (own call)", "POST", "/accounting-inventory/movements", mv)
call("Periodic: the same goods-out again (same source_key)", "POST", "/accounting-inventory/movements", mv)
call("Periodic: the same source_key, another quantity", "POST", "/accounting-inventory/movements", {**mv, "quantity": "3"})
call("Periodic: goods out naming a line that is not a document line", "POST", "/accounting-inventory/movements", {**mv, "source_key": str(uuid.uuid4()), "source_document_line_id": str(uuid.uuid4())})
call("Approve with an unknown approver name the same as the maker (maker = checker on a movement)", "POST", "/accounting-inventory/movements", {**mv, "source_key": str(uuid.uuid4()), "approved_by": "accounts.executive"})
c = call("Periodic: cancel the invoice", "POST", f"/accounting-billing/documents/{d['document_id']}/cancel", {"reason": "Cancelled: test", "made_by": "accounts.executive", "approved_by": "policy:company-auto-approve"})
call("Periodic: goods back for the cancelled invoice (return against the issue)", "POST", "/accounting-inventory/movements",
     {"book_id": BOOK, "item_id": VALVE, "kind": "returned", "quantity": "2", "on": "2026-12-10", "document_no": a["number"], "returns_movement_id": m["stock_movement_id"],
      "source_key": str(uuid.uuid4()), "counterparty_id": GANESH, "made_by": "accounts.executive", "approved_by": "policy:company-auto-approve"})
# 2. credit note lines: which accounts may a credit note line name? (EV-009 Discount Allowed, no GST)
inv = call("An invoice to credit (10 valves)", "POST", "/accounting-billing/documents", invoice("2026-12-10", 10, str(uuid.uuid4())))
inv = call("Approve it", "POST", f"/accounting-billing/documents/{inv['document_id']}/approve", {"approved_by": "policy:company-auto-approve"})
il = inv["lines"][0]["document_line_id"]


def cn(acc, tax, taxable="10000.00", code=GST18):
    return {"book_id": BOOK, "kind": "credit_note", "own_party_id": UAT, "against_document_id": inv["document_id"], "document_date": "2026-12-10",
            "made_by": "accounts.executive", "source_app": "tally_maker", "reason": "02-Post Sale Discount",
            "lines": [{"against_line_id": il, "item_id": None, "quantity": None, "rate": None, "taxable": taxable, "tax_code_id": code, "tax": tax,
                       "income_kind": "goods", **({"income_account_id": acc} if acc else {})}]}


x = call("Credit note, no GST, line on Discount Allowed", "POST", "/accounting-billing/documents", cn(DISC, {}))
if isinstance(x, dict) and x.get("document_id"):
    call("Preview it", "GET", f"/accounting-billing/documents/{x['document_id']}/preview")
    y = call("Approve it", "POST", f"/accounting-billing/documents/{x['document_id']}/approve", {"approved_by": "policy:company-auto-approve"})
    if isinstance(y, dict) and y.get("journal_entry_id"):
        call("Its entry", "GET", f"/accounting-core/entries/{y['journal_entry_id']}")
x = call("Credit note, line on Cash in Hand", "POST", "/accounting-billing/documents", cn(CASH, {}))
x = call("Credit note, with GST, line on Sales Returns", "POST", "/accounting-billing/documents", cn(RETURNS, {"cgst": "900.00", "sgst": "900.00"}, "10000.00"))
x = call("Credit note, with GST, line on Sales - Domestic", "POST", "/accounting-billing/documents", cn(SALES, {"cgst": "900.00", "sgst": "900.00"}, "10000.00"))
x = call("Credit note, no GST, line on Discount Allowed, tax code GST0", "POST", "/accounting-billing/documents", cn(DISC, {}, "1000.00", GST0))
call("The stock method back to perpetual (as be_flow left it)", "PUT", f"/accounting-inventory/settings/{BOOK}", {"stock_method": "perpetual", "changed_by": "accounts.manager"})
json.dump({"meta": {"engine_commit": "f98e5ac", "database": "aikyat_engine_f98e5ac_t22", "port": 8010, "after": "the one be_flow replay"}, "calls": calls},
          open(sys.argv[2], "w", encoding="utf-8"), indent=1, ensure_ascii=False)
