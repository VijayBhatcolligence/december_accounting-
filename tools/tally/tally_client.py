"""Talk to REAL TallyPrime running on your PC. Run it on the Windows machine that has Tally.

  set TALLY_URL=http://localhost:9000          (default)
  set TALLY_COMPANY=Aikyat Verification        (the company loaded in Tally)

  python tools/tally/tally_client.py ping
  python tools/tally/tally_client.py post 05_verification/scenarios/AE-EV-001.json
  python tools/tally/tally_client.py balances --out 05_verification/runs/tally_tb.json

Use a COMPANY MADE ONLY FOR VERIFICATION. Posting adds real vouchers to it.
"""
import argparse
import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tally_xml as tx  # noqa: E402

URL = os.environ.get("TALLY_URL", "http://localhost:9000")
COMPANY = os.environ.get("TALLY_COMPANY", "Aikyat Verification")


def send(xml):
    req = urllib.request.Request(URL, data=xml.encode("utf-8"),
                                 headers={"Content-Type": "text/xml;charset=utf-8"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", errors="replace")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("ping")
    p = sub.add_parser("post")
    p.add_argument("scenario")
    b = sub.add_parser("balances")
    b.add_argument("--out", required=True)
    a = ap.parse_args()

    if a.cmd == "ping":
        try:
            print(send("<ENVELOPE></ENVELOPE>")[:300] or "Tally answered (empty).")
        except Exception as e:  # noqa: BLE001
            sys.exit(f"Tally not reachable at {URL}: {e}")
    elif a.cmd == "post":
        sc = json.load(open(a.scenario, encoding="utf-8"))
        if not sc.get("balanced", True):
            sys.exit("scenario does not balance: split it by hand first")
        m = tx.import_result(send(tx.masters_request(sc, COMPANY)))
        v = tx.import_result(send(tx.voucher_request(sc, COMPANY)))
        print(json.dumps({"masters": {k: m[k] for k in ("created", "altered", "errors")},
                          "voucher": {k: v[k] for k in ("created", "altered", "errors")}}))
        if v["errors"]:
            print(v["text"], file=sys.stderr)
            sys.exit(1)
    elif a.cmd == "balances":
        bal = tx.parse_balances(send(tx.balances_request(COMPANY)))
        os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
        json.dump(bal, open(a.out, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
        print(f"{len(bal)} ledgers -> {a.out}")


if __name__ == "__main__":
    main()
