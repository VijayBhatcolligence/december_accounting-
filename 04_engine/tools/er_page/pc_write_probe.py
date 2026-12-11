"""P&C write API (engine PR #87, accounting-anchor 47ab7f3): 21 checks of POST /parties-and-contacts/parties and
/source-keys, in-process on a database at head that already ran be_flow.py (Nilgiri Pumps and Ganesh's key exist).
Run from the extracted repo: DATABASE_URL=... python ../pc_write_probe.py  -> ../pc_write_probe.json
Explained in docs/parties_contacts/02_engine_pnc_write_api.md."""
import copy, json, os, sys
sys.path.insert(0, os.getcwd())
from fastapi.testclient import TestClient
from backend.entrypoints.api.main import app
c = TestClient(app); H = {"x-workspace-id": "sales-uat"}; P = "/parties-and-contacts/parties"
OWN = "852e36a7-7b30-5886-a207-813198a2f620"; GANESH = "dcd8f864-487a-52aa-81dd-35036b56a146"
B = {"source_app": "tally_maker", "source_key": "ledger-probe-1", "party_kind": "organization", "legal_name": "Probe Traders",
     "identifiers": [{"scheme_code": "IN_GST", "value": "29aaecn0000n1zm", "jurisdiction_scope_code": "IN-KA", "registration_type_code": "regular"}],
     "addresses": [{"display_name": "Office", "state_code": "IN-KA", "country_code": "IN"}], "relationship": "customer", "with_party_id": OWN}
out = []
def go(step, body, path=P, hdr=H):
    r = c.post(path, json=body, headers=hdr); j = r.json()
    d = j.get("detail") if isinstance(j, dict) else None
    out.append({"step": step, "status": r.status_code, "code": d.get("code") if isinstance(d, dict) else (None if r.status_code < 300 else "fields at fault"),
                "reason": d.get("reason") if isinstance(d, dict) else None, "party_id": j.get("party_id") if isinstance(j, dict) else None})
def w(**k):
    b = copy.deepcopy(B); b.update(k); return b
gst = lambda **k: [{**B["identifiers"][0], **k}]
go("Nilgiri's GSTIN again under a new key (already held)", w(source_key="ledger-probe-2"))
go("Ganesh's GSTIN under a new key", w(source_key="ledger-probe-3", identifiers=gst(value="29AAECG0000G1Z8")))
go("GSTIN with a typing slip (check character)", w(source_key="ledger-probe-4", identifiers=gst(value="29AAECN0000N1ZX")))
go("GSTIN of Karnataka sent as Maharashtra", w(source_key="ledger-probe-5", identifiers=gst(jurisdiction_scope_code="IN-MH")))
go("GSTIN without a registration type", w(source_key="ledger-probe-6", identifiers=gst(registration_type_code=None)))
go("PAN that is not inside the GSTIN", w(source_key="ledger-probe-7", identifiers=gst() + [{"scheme_code": "IN_PAN", "value": "AAECX0000X", "jurisdiction_scope_code": "IN"}]))
go("A special GSTIN (state 97)", w(source_key="ledger-probe-8", identifiers=gst(value="97AAECN0000N1ZM")))
go("with_party_id is Ganesh, not our company", w(source_key="ledger-probe-9", with_party_id=GANESH))
go("relationship 'bank'", w(source_key="ledger-probe-10", relationship="bank"))
go("state code KA (not IN-KA)", w(source_key="ledger-probe-11", addresses=[{"display_name": "Office", "state_code": "KA", "country_code": "IN"}]))
go("purpose 'registered'", w(source_key="ledger-probe-12", addresses=[{"display_name": "Office", "state_code": "IN-KA", "country_code": "IN", "purposes": ["registered"]}]))
go("An unregistered customer (no GSTIN), Bengaluru", w(source_key="ledger-probe-13", legal_name="Ravi Hardware", identifiers=[]))
go("A person, unregistered", w(source_key="ledger-probe-14", party_kind="person", legal_name="Suresh Kumar", identifiers=[]))
go("A supplier", w(source_key="ledger-probe-15", legal_name="Shree Castings", relationship="supplier", identifiers=[]))
go("A US customer (Texas, no GSTIN)", w(source_key="ledger-probe-16", legal_name="ABC Inc.", identifiers=[], addresses=[{"display_name": "HQ", "locality": "Austin", "state_code": "US-TX", "postal_code": "78701", "country_code": "US"}]))
go("Key reused with another name", w(source_key="ledger-probe-13", legal_name="Ravi Hardware Stores", identifiers=[]))
go("An unknown field (credit_days)", dict(w(source_key="ledger-probe-17", identifiers=[]), credit_days=30))
go("No workspace header", w(source_key="ledger-probe-18", identifiers=[]), hdr={})
go("Attach the same ledger id to Western Valve", {"source_app": "tally_maker", "source_key": "ledger-ganesh-engineering"}, path=f"{P}/96300561-a6ee-5960-a029-a6b152bd17cc/source-keys")
go("Attach it to Ganesh again", {"source_app": "tally_maker", "source_key": "ledger-ganesh-engineering"}, path=f"{P}/{GANESH}/source-keys")
pid = [x for x in out if x["step"].startswith("An unregistered")][0]["party_id"]
r = c.get(f"{P}/{pid}", headers=H); out.append({"step": "R1 read of Ravi Hardware", "status": r.status_code, "body": r.json()})
r = c.get(P, params={"relationship": "customer", "with_party_id": OWN, "search": "ravi"}, headers=H); out.append({"step": "R3 search 'ravi'", "status": r.status_code, "body": r.json()})
json.dump(out, open("../pc_write_probe.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
for x in out: print(x["status"], x.get("code") or "", "|", x["step"], "|", (x.get("reason") or json.dumps(x.get("body"))[:300] if x.get("body") else x.get("reason") or "")[:230])
