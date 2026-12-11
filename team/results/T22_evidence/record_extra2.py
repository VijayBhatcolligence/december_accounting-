"""T22 supplement, part 2 (appended to engine_extra_f98e5ac.json): a credit note with no GST and no income account
(the nearest the engine allows to EV-009), its preview, approval and entry. Same database, same port, after part 1."""
import json
import sys
import urllib.error
import urllib.request

base, path = sys.argv[1].rstrip("/"), sys.argv[2]
doc = json.load(open(path, encoding="utf-8"))
calls = doc["calls"]
inv = next(c for c in calls if c["step"] == "Approve it")["response"]


def call(step, method, p, body=None):
    data = json.dumps(body).encode() if body is not None else None
    h = {"x-workspace-id": "sales-uat", **({"content-type": "application/json"} if data is not None else {})}
    req = urllib.request.Request(base + p, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            status, raw = r.status, r.read()
    except urllib.error.HTTPError as e:
        status, raw = e.code, e.read()
    out = json.loads(raw) if raw else None
    calls.append({"i": len(calls), "step": step, "method": method, "path": p, "body": body, "status": status, "response": out})
    print(status, method, p, "|", step)
    return out


body = {"book_id": inv["book_id"], "kind": "credit_note", "own_party_id": inv["own_party_id"], "against_document_id": inv["document_id"],
        "document_date": "2026-12-10", "made_by": "accounts.executive", "source_app": "tally_maker", "reason": "02-Post Sale Discount",
        "lines": [{"against_line_id": inv["lines"][0]["document_line_id"], "item_id": None, "quantity": None, "rate": None, "taxable": "10000.00",
                   "tax_code_id": inv["lines"][0]["tax_code_id"], "tax": {}, "income_kind": "goods"}]}
x = call("Credit note, no GST, no income account (nearest to EV-009)", "POST", "/accounting-billing/documents", body)
if isinstance(x, dict) and x.get("document_id"):
    call("Preview it", "GET", f"/accounting-billing/documents/{x['document_id']}/preview")
    y = call("Approve it (credit note)", "POST", f"/accounting-billing/documents/{x['document_id']}/approve", {"approved_by": "policy:company-auto-approve"})
    if isinstance(y, dict) and y.get("journal_entry_id"):
        call("Its entry", "GET", f"/accounting-core/entries/{y['journal_entry_id']}")
json.dump(doc, open(path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
