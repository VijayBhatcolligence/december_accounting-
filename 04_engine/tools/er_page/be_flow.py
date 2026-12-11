"""Event 001 through Aryan's accounting engine, in-process (FastAPI TestClient) on a throwaway database.
Part 1: his original steps through POST /accounting-core/entries. Part 2 (8-Dec, PR #75/#76; 9-Dec, PR #81): the same sale the
new way, through billing (draft -> preview -> approve with goods), a credit note, stock moves and cancels.
9-Dec PM (PR #84/#85): a debit note, the app's own key on documents, a named Sales ledger per line, the narration.
10-Dec (PR #86-#90): goods by their own call (issue_goods gone), the tax check, series and items set up, P&C creates a
customer, receipts and advances through banking.
Records every request and the engine's real answer into be_flow.json for the API page.
Run from the extracted repo (accounting-anchor): DATABASE_URL=... python ../be_flow.py"""
import copy
import json
import os
import sys

sys.path.insert(0, os.getcwd())
from fastapi.testclient import TestClient  # noqa: E402

from backend.entrypoints.api.main import app  # noqa: E402

c = TestClient(app)
H = {"x-workspace-id": "sales-uat"}
BOOK = "380ae7ba-31e9-56e6-b297-9b36c299561f"
GANESH = "dcd8f864-487a-52aa-81dd-35036b56a146"
TR = "f5ff1990-4be9-51a8-a7d4-0fc99b7add16"
SALES = "4319fa8c-e5fa-5708-add5-a68ba46cc31e"
CGST = "aa966ef5-f9f5-59f6-8c35-242ae508baae"
SGST = "aa88f665-17b5-5222-9bb9-667e83f3ec6c"
KEY = "8f2c41d0-6b1e-4c3a-9f7e-2d5a1b0c9e44"
calls = []


def call(step, method, path, body=None, params=None, headers=None, trim=None, bare=False):
    sent = {} if bare else {**H, **(headers or {})}
    r = c.request(method, path, json=body, params=params, headers=sent)
    out = r.json() if r.content else None
    shown = trim(copy.deepcopy(out)) if trim and r.status_code < 300 else out
    calls.append({"step": step, "method": method, "path": path, "params": params, "headers": sent,
                  "body": body, "status": r.status_code, "response": shown})
    print(r.status_code, method, path, (json.dumps(out)[:160] if out is not None else ""))
    return out


FACTS = {
    "invoice_no": "SI/26-27/0420", "own_gstin": "29AAECU0000U1Z1", "invoice_date": "2026-12-02",
    "due_date": "2027-01-01", "counterparty_id": GANESH, "counterparty_gstin": "29AAECG0000G1Z8",
    "place_of_supply": "29", "tax_type": "cgst_sgst", "taxable_value": "500000.00", "cgst": "45000.00",
    "sgst": "45000.00", "igst": "0.00", "total": "590000.00",
}
LINES = [
    {"account_id": TR, "side": "debit", "amount": "590000.00", "subledger_party_id": GANESH, "counterparty_id": GANESH,
     "bill": {"reference": "SI/26-27/0420", "own_date": "2026-12-02", "due_date": "2027-01-01"}},
    {"account_id": SALES, "side": "credit", "amount": "500000.00", "counterparty_id": GANESH,
     "note": "Hydraulic valve DN50 x 100 @ 5,000"},
    {"account_id": CGST, "side": "credit", "amount": "45000.00", "counterparty_id": GANESH},
    {"account_id": SGST, "side": "credit", "amount": "45000.00", "counterparty_id": GANESH},
]
HEADER = {
    "book_id": BOOK, "entry_date": "2026-12-02", "source_app": "tally_maker", "source_key": KEY,
    "source_doc_type": "sales_invoice", "source_doc_no": "SI/26-27/0420",
    "source_refs": [{"type": "sales_order", "no": "SO 0391"}],
    "event_type": "invoice_approved", "rule_version": 2,
    "made_by": "accounts_executive", "approved_by": "accounts_manager",
    "narration": "Being goods sold to Ganesh Engineering against SO 0391",
    "facts": FACTS,
}
ENTRY = {"header": HEADER, "lines": LINES}
first10 = lambda x: x[:10] if isinstance(x, list) else x

# 1. set-up reads
call("Read the books (pick the one for 'From')", "GET", "/accounting-core/books")
call("Read the accounts of the book", "GET", f"/accounting-core/books/{BOOK}/accounts")
call("Read the periods (open / closed)", "GET", f"/accounting-core/books/{BOOK}/periods", params={"year": 2026},
     trim=lambda x: x[7:9])
call("Read the approved rule for invoice_approved", "GET", "/accounting-core/rules/invoice_approved")
call("Preview the lines (nothing stored)", "POST", "/accounting-core/rules/invoice_approved/lines",
     body={"book_id": BOOK, "facts": FACTS, "entry_date": "2026-12-02"})
# 2. post
e = call("Post the entry on Approve", "POST", "/accounting-core/entries", body=ENTRY)
eid = e["journal_entry_id"]
call("Send the same voucher again (retry)", "POST", "/accounting-core/entries", body=ENTRY)
# 3. read back
call("Read the entry back", "GET", f"/accounting-core/entries/{eid}")
call("Find the entry by your record's key", "GET", "/accounting-core/entries", params={"source_key": KEY})
call("Ganesh's party ledger", "GET", f"/accounting-core/books/{BOOK}/party-ledger",
     params={"account_id": TR, "party_id": GANESH})
call("Ganesh's open items (unpaid bills)", "GET", f"/accounting-core/books/{BOOK}/open-items", params={"party_id": GANESH})
call("Trial balance", "GET", f"/accounting-core/books/{BOOK}/trial-balance", params={"as_of": "2026-12-31"})
call("The book's entries (day book)", "GET", f"/accounting-core/books/{BOOK}/entries", params={"source_app": "tally_maker"})
call("Sales by customer", "GET", f"/accounting-core/books/{BOOK}/counterparty-totals",
     params={"account_id": SALES, "as_of": "2026-12-31"})
call("The engine's words", "GET", "/accounting-core/vocabulary", trim=lambda x: [w for w in x if w["word"] in
     ("own_party", "counterparty", "bill", "narration", "suspense", "maker_checker")])
# 4. refusals
new = copy.deepcopy(ENTRY); new["header"]["source_key"] = "0b7d6c1e-2f4a-4e5b-9c8d-7a6b5c4d3e2f"
call("Same invoice number on a new record", "POST", "/accounting-core/entries", body=new)
chg = copy.deepcopy(ENTRY); chg["header"]["facts"]["due_date"] = "2027-01-15"; chg["lines"][0]["bill"]["due_date"] = "2027-01-15"
call("Same key, changed values", "POST", "/accounting-core/entries", body=chg)
mc = copy.deepcopy(new); mc["header"]["source_doc_no"] = mc["header"]["facts"]["invoice_no"] = "SI/26-27/0421"
mc["lines"][0]["bill"]["reference"] = "SI/26-27/0421"; mc["header"]["approved_by"] = "accounts_executive"
call("Maker is the checker", "POST", "/accounting-core/entries", body=mc)
wl = copy.deepcopy(mc); wl["header"]["approved_by"] = "accounts_manager"; wl["lines"][1]["amount"] = "499000.00"; wl["lines"][2]["amount"] = "46000.00"
call("Lines that differ from the rule", "POST", "/accounting-core/entries", body=wl)
wa = copy.deepcopy(mc); wa["header"]["approved_by"] = "accounts_manager"; wa["lines"][1]["account_id"] = "2aa6c044-5b8e-5438-a981-1b60b57cd0af"
call("An account the rule does not allow (Cash for income)", "POST", "/accounting-core/entries", body=wa)
nk = copy.deepcopy(mc); nk["header"]["approved_by"] = "accounts_manager"; nk["header"]["source_key"] = None
call("No source_key", "POST", "/accounting-core/entries", body=nk)
ax = copy.deepcopy(mc); ax["header"]["approved_by"] = "accounts_manager"; ax["header"]["app_extras"] = {"sales": {"payment_terms": "Net 30"}}
call("Sending app_extras (removed 8-Dec)", "POST", "/accounting-core/entries", body=ax)
ub = copy.deepcopy(mc); ub["header"]["approved_by"] = "accounts_manager"; del ub["header"]["made_by"]
call("A field missing (FastAPI's own 422)", "POST", "/accounting-core/entries", body=ub)
# 5. manual journal
MJ = {"header": {"book_id": BOOK, "entry_date": "2026-12-05", "source": "manual", "source_app": "tally_maker",
                 "made_by": "accounts_executive", "approved_by": "accounts_manager",
                 "narration": "Being sales booked to Domestic moved to Export"},
      "lines": [{"account_id": SALES, "side": "debit", "amount": "1000.00", "counterparty_id": GANESH},
                {"account_id": "e64eac07-390b-58bf-bf3f-457e634805c9", "side": "credit", "amount": "1000.00",
                 "counterparty_id": GANESH}]}
call("Manual journal without Idempotency-Key", "POST", "/accounting-core/entries", body=MJ)
call("Manual journal (Journal voucher)", "POST", "/accounting-core/entries", body=MJ,
     headers={"Idempotency-Key": "5d1c9a7e-3b2f-4c6d-8e9a-0f1b2c3d4e5f"})
mjt = copy.deepcopy(MJ); mjt["lines"][0]["account_id"] = TR; mjt["lines"][0]["subledger_party_id"] = GANESH
call("Manual journal on a control account", "POST", "/accounting-core/entries", body=mjt,
     headers={"Idempotency-Key": "6e2d0b8f-4c3a-4d7e-9fab-1a2b3c4d5e6f"})
# 6. reverse (cancel)
call("Cancel the invoice (reversal)", "POST", f"/accounting-core/entries/{eid}/reverse",
     body={"reason": "Wrong rate on SI/26-27/0420", "made_by": "accounts_executive", "approved_by": "accounts_manager"})
call("Reverse it again", "POST", f"/accounting-core/entries/{eid}/reverse",
     body={"reason": "again", "made_by": "accounts_executive", "approved_by": "accounts_manager"})
# 7. set-up writes
call("Close November", "POST", f"/accounting-core/books/{BOOK}/periods/2026-11-15/close")
nov = copy.deepcopy(mc); nov["header"]["approved_by"] = "accounts_manager"; nov["header"]["entry_date"] = "2026-11-20"
nov["header"]["source_key"] = "1c2d3e4f-5a6b-4c7d-8e9f-a0b1c2d3e4f5"
call("Post into the closed month", "POST", "/accounting-core/entries", body=nov)
call("Re-open November", "POST", f"/accounting-core/books/{BOOK}/periods/2026-11-15/open")
call("Add an account", "POST", "/accounting-core/accounts",
     body={"name": "Freight Outward", "nature": "expense", "subledger_type": "none", "manual_journal_allowed": True})
nb = call("Create a book", "POST", "/accounting-core/books",
          body={"own_party_id": "11111111-2222-4333-8444-555555555555", "name": "Test branch books", "currency": "INR"})
call("Add its fiscal year (12 months, open)", "POST", f"/accounting-core/books/{nb['book_id']}/fiscal-years",
     body={"first_year": 2026})
call("Trial balance after the cancel", "GET", f"/accounting-core/books/{BOOK}/trial-balance", params={"as_of": "2026-12-31"})


# ───────── Part 2: the same sale the new way, through billing, tax and inventory (8-Dec) ─────────
OWN = "852e36a7-7b30-5886-a207-813198a2f620"       # UAT Valves (P&C sample)
VALVE = "ae87d61c-66b0-5ffe-80c9-06ecb35592bf"     # item Hydraulic Valve, sample cost 3,000
INSTALL = "dc322c01-c7f0-5e45-9252-64f7b8dad66b"   # item Installation (service)
GST18 = "9c7ea88c-223d-5b81-bf3c-2ed5acb5cfcf"
B = "/accounting-billing/documents"
call("Tax codes (GST18, GST0)", "GET", "/accounting-tax/codes")
call("Our tax registrations", "GET", "/accounting-tax/registrations")
call("Items", "GET", "/accounting-inventory/items")
call("The book's stock method (not set yet)", "GET", f"/accounting-inventory/settings/{BOOK}")
call("Set the stock method: perpetual", "PUT", f"/accounting-inventory/settings/{BOOK}",
     body={"stock_method": "perpetual", "changed_by": "accounts_manager"})
call("Peek: the next invoice number", "GET", "/accounting-billing/series/invoice/peek", params={"book_id": BOOK, "on": "2026-12-02"})
DOC = {"book_id": BOOK, "kind": "invoice", "own_party_id": OWN, "counterparty_id": GANESH, "document_date": "2026-12-02",
       "due_date": "2027-01-01", "place_of_supply": "29", "own_gstin": "29AAECU0000U1Z1", "counterparty_gstin": "29AAECG0000G1Z8",
       "made_by": "accounts_executive", "source_app": "tally_maker",
       "lines": [{"item_id": VALVE, "quantity": "100", "rate": "5000.00", "taxable": "500000.00", "tax_code_id": GST18,
                  "tax": {"cgst": "45000.00", "sgst": "45000.00"}, "income_kind": "goods",
                  "income_account_id": SALES,
                  "details": {"hsn": "8481", "unit": "Nos", "godown": "Main Location"}}],
       "details": {"voucher_type": "Sales", "payment_terms": "Net 30", "order_ref": "SO 0391"}}
DKEY = "7a1e5c3b-2d4f-4e6a-8b9c-0d1e2f3a4b5c"
FIRST = dict(copy.deepcopy(DOC), source_key=DKEY, narration="Being goods sold to Ganesh Engineering against SO 0391")
d = call("Save the invoice as a draft (no number, nothing posted)", "POST", B, body=FIRST)
did = d["document_id"]
call("Send the same draft again (same app key)", "POST", B, body=FIRST)
rk = copy.deepcopy(FIRST); rk["lines"][0].update(rate="5100.00", taxable="510000.00", tax={"cgst": "45900.00", "sgst": "45900.00"})
call("Same app key, another amount", "POST", B, body=rk)
call("Find the invoice by the app's key", "GET", B, params={"book_id": BOOK, "source_app": "tally_maker", "source_key": DKEY})
d2 = copy.deepcopy(FIRST); d2["due_date"] = "2027-01-16"; d2["version"] = 1
call("Save the draft again (version 1)", "PUT", f"{B}/{did}", body=d2)
call("Save it with the old version again", "PUT", f"{B}/{did}", body=d2)
call("Change the app key on the draft", "PUT", f"{B}/{did}", body=dict(d2, version=2, source_key="8b2f6d4c-3e5a-4f7b-9cad-1e2f3a4b5c6d"))
ia = copy.deepcopy(DOC); ia["lines"][0]["income_account_id"] = "2aa6c044-5b8e-5438-a981-1b60b57cd0af"
call("A line naming Cash as its Sales ledger", "POST", B, body=ia)
call("Preview the draft's entry", "GET", f"{B}/{did}/preview")
wt = copy.deepcopy(DOC); wt["lines"][0]["tax"] = {"cgst": "45000.00", "sgst": "0.00"}
call("Tax that is not 18% (SGST 0)", "POST", B, body=wt)
nt = copy.deepcopy(DOC); del nt["lines"][0]["tax_code_id"]
call("A line with no tax code", "POST", B, body=nt)
call("Approve with issue_goods (removed 10-Dec)", "POST", f"{B}/{did}/approve",
     body={"approved_by": "accounts_manager", "issue_goods": True})
a = call("Approve: number + entry, all or nothing (no goods)", "POST", f"{B}/{did}/approve", body={"approved_by": "accounts_manager"})
call("Approve again (double click)", "POST", f"{B}/{did}/approve", body={"approved_by": "accounts_manager"})
ILINE = a["lines"][0]["document_line_id"]
GI = {"book_id": BOOK, "item_id": VALVE, "kind": "issued", "quantity": "100", "on": "2026-12-02", "document_no": a["number"],
      "source_document_line_id": ILINE, "source_key": "2a9d4f6e-1b3c-4d5e-8f70-9a1b2c3d4e5f", "counterparty_id": GANESH,
      "made_by": "store_keeper", "approved_by": "store_manager"}
gi = call("Goods out for the invoice: the app's own call", "POST", "/accounting-inventory/movements", body=GI)
call("Preview after approval (final: the posted entry)", "GET", f"{B}/{did}/preview")
call("Read the document", "GET", f"{B}/{did}")
call("The book's invoices", "GET", B, params={"book_id": BOOK, "kind": "invoice"})
call("Read its entry from the books", "GET", f"/accounting-core/entries/{a['journal_entry_id']}")
nc = copy.deepcopy(DOC); del nc["counterparty_id"]; nc["counterparty_gstin"] = None
n = call("Save a draft with no customer", "POST", B, body=nc)
call("Approve it", "POST", f"{B}/{n['document_id']}/approve", body={"approved_by": "accounts_manager"})
mk = call("Save another draft", "POST", B, body=DOC)
call("Approve with maker = checker", "POST", f"{B}/{mk['document_id']}/approve", body={"approved_by": "accounts_executive"})
# credit note: 10 valves back
CN = {"book_id": BOOK, "kind": "credit_note", "own_party_id": OWN, "against_document_id": did, "document_date": "2026-12-05",
      "made_by": "accounts_executive", "source_app": "tally_maker",
      "lines": [{"against_line_id": ILINE, "item_id": VALVE, "quantity": "10", "rate": "5000.00", "taxable": "50000.00",
                 "tax": {"cgst": "4500.00", "sgst": "4500.00"}, "income_kind": "goods"}],
      "details": {"reason": "10 valves returned damaged"}}
cn = call("Save a credit note against the invoice (10 valves)", "POST", B, body=CN)
call("Preview the credit note", "GET", f"{B}/{cn['document_id']}/preview")
cna = call("Approve the credit note", "POST", f"{B}/{cn['document_id']}/approve", body={"approved_by": "accounts_manager"})
big = copy.deepcopy(CN); big["lines"][0].update(quantity="95", taxable="475000.00", tax={"cgst": "42750.00", "sgst": "42750.00"})
b2 = call("A second credit note for 95 valves", "POST", B, body=big)
call("Approve it (more than is left)", "POST", f"{B}/{b2['document_id']}/approve", body={"approved_by": "accounts_manager"})
mm = copy.deepcopy(CN); mm["counterparty_gstin"] = "29AAECX0000X1Z1"
call("A credit note with another GSTIN", "POST", B, body=mm)
# debit note: the agreed price was 5,200 a valve, billed at 5,000 (PR #84)
DN = {"book_id": BOOK, "kind": "debit_note", "own_party_id": OWN, "against_document_id": did, "document_date": "2026-12-06",
      "due_date": "2027-01-05", "made_by": "accounts_executive", "source_app": "tally_maker",
      "reason": "Agreed price 5,200 a valve, billed at 5,000",
      "lines": [{"against_line_id": ILINE, "item_id": VALVE, "quantity": "100", "rate": "200.00", "taxable": "20000.00",
                 "tax": {"cgst": "1800.00", "sgst": "1800.00"}, "income_kind": "goods"}]}
call("A debit note with no reason", "POST", B, body={k: v for k, v in DN.items() if k != "reason"})
dn = call("Save a debit note against the invoice (200 a valve more)", "POST", B, body=DN)
call("Preview the debit note", "GET", f"{B}/{dn['document_id']}/preview")
dna = call("Approve the debit note (DN number + entry, no goods)", "POST", f"{B}/{dn['document_id']}/approve",
           body={"approved_by": "accounts_manager"})
call("Read the debit note's entry", "GET", f"/accounting-core/entries/{dna['journal_entry_id']}")
call("Cancel the invoice while it has a credit note", "POST", f"{B}/{did}/cancel",
     body={"reason": "Wrong rate", "made_by": "accounts_executive", "approved_by": "accounts_manager"})
# goods on their own (delivery challan) and a return
MK = "3b1f6e2a-7c45-4d8e-9a01-5f2c8e7d4b60"
MV = {"book_id": BOOK, "item_id": VALVE, "kind": "issued", "quantity": "5", "on": "2026-12-03", "document_no": "DC/26-27/0112",
      "source_key": MK, "counterparty_id": GANESH, "made_by": "store_keeper", "approved_by": "store_manager",
      "details": {"vehicle": "KA-01-AB-1234"}}
mv = call("Goods out on a delivery challan (5 valves)", "POST", "/accounting-inventory/movements", body=MV)
call("Send the same movement again", "POST", "/accounting-inventory/movements", body=MV)
RT = {"book_id": BOOK, "item_id": VALVE, "kind": "returned", "quantity": "2", "on": "2026-12-04", "document_no": "RN/26-27/0007",
      "source_key": "4c2a7f3b-8d56-4e9f-ab12-6a3d9f8e5c71", "returns_movement_id": mv["stock_movement_id"],
      "counterparty_id": GANESH, "made_by": "store_keeper", "approved_by": "store_manager"}
call("2 valves come back (return at the issue's cost)", "POST", "/accounting-inventory/movements", body=RT)
rt2 = dict(RT, quantity="10", source_key="5d3b8a4c-9e67-4fa0-bc23-7b4eaf9f6d82")
call("Return 10 of that issue", "POST", "/accounting-inventory/movements", body=rt2)
call("Move a service item", "POST", "/accounting-inventory/movements",
     body=dict(MV, item_id=INSTALL, source_key="6e4c9b5d-af78-4ab1-8d34-8c5fb0a07e93"))
call("A movement with no source_key", "POST", "/accounting-inventory/movements", body=dict(MV, source_key=None))
# ───────── receipts and advances through banking (10-Dec, PR #90): a second invoice, paid in three steps ─────────
HDFC = "acc39f9c-7397-56cb-900e-e19619feb028"
i2 = call("A second invoice (to be paid)", "POST", B, body=dict(copy.deepcopy(DOC), document_date="2026-12-08",
          source_key="9c3b5a7d-4e6f-4a8b-9c0d-1e2f3a4b5c6d", narration="Being goods sold to Ganesh Engineering, SO 0402"))
i2a = call("Approve the second invoice", "POST", f"{B}/{i2['document_id']}/approve", body={"approved_by": "accounts_manager"})
INV2 = i2a["number"]
RB = "/accounting-banking"
ADV = {"book_id": BOOK, "kind": "advance", "counterparty_id": GANESH, "number": "RV/26-27/0001", "receipt_date": "2026-12-07",
       "mode": "NEFT", "bank_reference": "HDFC0000123", "bank_account_id": HDFC, "received": "100000.00",
       "made_by": "accounts_executive", "approved_by": "accounts_manager"}
adv = call("1. Record an advance (banking: awaiting posting)", "POST", f"{RB}/receipts", body=ADV)
call("Record it again (same number)", "POST", f"{RB}/receipts", body=ADV)
ae = call("2. Post its posting_request to the books", "POST", "/accounting-core/entries", body=adv["posting_request"])
call("3. Tell banking it is posted", "POST", f"{RB}/receipts/{adv['receipt_id']}/posted", body={"journal_entry_id": ae["journal_entry_id"]})
ADJ = {"book_id": BOOK, "kind": "advance_adjusted", "counterparty_id": GANESH, "from_reference": "RV/26-27/0001",
       "invoice_reference": INV2, "amount": "100000.00", "adjustment_date": "2026-12-08", "app_key": "adj/RV/26-27/0001",
       "made_by": "accounts_executive", "approved_by": "accounts_manager"}
adj = call("Adjust the advance against the invoice", "POST", f"{RB}/adjustments", body=ADJ)
je = call("Post the adjustment", "POST", "/accounting-core/entries", body=adj["posting_request"])
call("Mark the adjustment posted", "POST", f"{RB}/adjustments/{adj['adjustment_id']}/posted", body={"journal_entry_id": je["journal_entry_id"]})
RC = {"book_id": BOOK, "kind": "receipt", "counterparty_id": GANESH, "number": "RC/26-27/0001", "receipt_date": "2026-12-12",
      "mode": "NEFT", "bank_account_id": HDFC, "received": "490000.00", "allocations": [{"reference": INV2, "amount": "490000.00"}],
      "made_by": "accounts_executive", "approved_by": "accounts_manager"}
call("A receipt with maker = checker", "POST", f"{RB}/receipts", body=dict(RC, number="RC/26-27/0099", approved_by="accounts_executive"))
call("A receipt with money left over and no excess_as", "POST", f"{RB}/receipts", body=dict(RC, number="RC/26-27/0098", received="500000.00"))
ov = call("A receipt allocating more than is open (recorded)", "POST", f"{RB}/receipts",
          body=dict(RC, number="RC/26-27/0097", received="600000.00", allocations=[{"reference": INV2, "amount": "600000.00"}]))
call("Post it: the books refuse it", "POST", "/accounting-core/entries", body=ov["posting_request"])
rc = call("Receive the rest: 4,90,000 against the invoice", "POST", f"{RB}/receipts", body=RC)
re_ = call("Post the receipt", "POST", "/accounting-core/entries", body=rc["posting_request"])
call("Mark the receipt posted", "POST", f"{RB}/receipts/{rc['receipt_id']}/posted", body={"journal_entry_id": re_["journal_entry_id"]})
call("Half-done work (awaiting posting)", "GET", f"{RB}/receipts", params={"book_id": BOOK, "state": "awaiting_posting"})
call("Ganesh's open items after payment", "GET", f"/accounting-core/books/{BOOK}/open-items", params={"party_id": GANESH})
# ───────── set-up through the engine (10-Dec, PR #88) and P&C creates a customer (PR #87) ─────────
call("The book's number series", "GET", "/accounting-billing/series", params={"book_id": BOOK})
SER = {"book_id": BOOK, "kind": "invoice", "fiscal_year": 2027, "prefix": "SI/27-28/", "width": 4, "start": 420, "made_by": "accounts_manager"}
call("Next year's series before the book has 2027-28", "POST", "/accounting-billing/series", body=dict(SER, start=1))
call("Add fiscal year 2027-28 to the book", "POST", f"/accounting-core/books/{BOOK}/fiscal-years", body={"first_year": 2027})
call("Set up next year's invoice series, starting at 0420", "POST", "/accounting-billing/series", body=SER)
call("The same series again", "POST", "/accounting-billing/series", body=SER)
IT = {"name": "Gate Valve DN80", "kind": "goods", "unit": "NOS", "hsn_sac": "8481", "default_tax_code_id": GST18,
      "standard_cost": "4200.00", "made_by": "accounts_manager", "source_app": "tally_maker", "source_key": "stockitem-gate-valve-dn80",
      "details": {"stock_group": "Valves"}}
call("Create a stock item", "POST", "/accounting-inventory/items", body=IT)
call("Send the same item again", "POST", "/accounting-inventory/items", body=IT)
call("Another item with that name (other case, outer spaces)", "POST", "/accounting-inventory/items", body=dict(IT, name="  GATE VALVE DN80 ", source_key="stockitem-x"))
call("A name that differs only by an inner space", "POST", "/accounting-inventory/items", body=dict(IT, name="Gate Valve  DN80", source_key="stockitem-y"))
call("Delete an item used on an invoice", "DELETE", f"/accounting-inventory/items/{VALVE}")
P = "/parties-and-contacts/parties"
NIL = {"source_app": "tally_maker", "source_key": "ledger-nilgiri-pumps", "party_kind": "organization",
       "legal_name": "Nilgiri Pumps Private Limited",
       "identifiers": [{"scheme_code": "IN_GST", "value": "29aaecn0000n1zm", "jurisdiction_scope_code": "IN-KA",
                        "standing_code": "active", "registration_type_code": "regular"},
                       {"scheme_code": "IN_PAN", "value": "AAECN0000N", "jurisdiction_scope_code": "IN"}],
       "addresses": [{"display_name": "Head office", "address_lines": ["12, 3rd Main", "Peenya Industrial Area"],
                      "locality": "Bengaluru", "state_code": "IN-KA", "postal_code": "560058", "country_code": "IN",
                      "purposes": ["billing", "shipping"]}],
       "relationship": "customer", "with_party_id": OWN}
call("P&C: create a customer (Tally ledger)", "POST", P, body=NIL)
call("P&C: send it again", "POST", P, body=NIL)
call("P&C: no address", "POST", P, body=dict(NIL, source_key="ledger-x", addresses=[]))
call("P&C: attach our ledger id to Ganesh", "POST", f"{P}/{GANESH}/source-keys",
     body={"source_app": "tally_maker", "source_key": "ledger-ganesh-engineering"})
# cancels
call("Cancel the debit note (reversal)", "POST", f"{B}/{dn['document_id']}/cancel",
     body={"reason": "Price kept at 5,000", "made_by": "accounts_executive", "approved_by": "accounts_manager"})
call("Cancel the credit note (reversal)", "POST", f"{B}/{cn['document_id']}/cancel",
     body={"reason": "Return not accepted", "made_by": "accounts_executive", "approved_by": "accounts_manager"})
call("Cancel the invoice: its entry only", "POST", f"{B}/{did}/cancel",
     body={"reason": "Wrong rate", "made_by": "accounts_executive", "approved_by": "accounts_manager"})
call("Goods back for the cancelled invoice (return against the issue)", "POST", "/accounting-inventory/movements",
     body={"book_id": BOOK, "item_id": VALVE, "kind": "returned", "quantity": "100", "on": "2026-12-09", "document_no": a["number"],
           "returns_movement_id": gi["stock_movement_id"], "source_key": "3b0e5a7f-2c4d-4e6f-9081-ab2c3d4e5f60",
           "counterparty_id": GANESH, "made_by": "store_keeper", "approved_by": "store_manager"})
# ───────── never silent (9-Dec, PR #81) ─────────
call("No X-Workspace-Id header", "GET", "/accounting-core/books", bare=True)
uf = copy.deepcopy(DOC); uf["lines"][0]["godown"] = "Main Location"
call("An unknown field on an invoice line (godown)", "POST", B, body=uf)
call("The field report: what apps sent that has no place", "GET", "/accounting-core/field-report")
call("Trial balance at the end", "GET", f"/accounting-core/books/{BOOK}/trial-balance", params={"as_of": "2026-12-31"})

json.dump(calls, open("../be_flow.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print(len(calls), "calls")
