"""Replay be_flow.json (recorded at 47ab7f3, in-process) over HTTP against a live engine.
Ids returned live are mapped onto the recorded ids so later steps use the live ones.
Usage: python smoke_replay.py <be_flow.json> <base_url> <out.json>"""
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
flow = json.load(open(sys.argv[1], encoding="utf-8"))
base = sys.argv[2].rstrip("/")
idmap = {}


def sub(x):
    if isinstance(x, str):
        for old, new in idmap.items():
            if old in x:
                x = x.replace(old, new)
        return x
    if isinstance(x, list):
        return [sub(v) for v in x]
    if isinstance(x, dict):
        return {k: sub(v) for k, v in x.items()}
    return x


def learn(rec, live):
    if isinstance(rec, dict) and isinstance(live, dict):
        for k in rec:
            if k in live:
                learn(rec[k], live[k])
    elif isinstance(rec, list) and isinstance(live, list):
        for a, b in zip(rec, live):
            learn(a, b)
    elif isinstance(rec, str) and isinstance(live, str) and rec != live and UUID.match(rec) and UUID.match(live):
        idmap.setdefault(rec, live)


def ecode(x):
    if not isinstance(x, dict):
        return None
    d = x.get("detail")
    if isinstance(d, dict) and "code" in d:
        return d["code"]
    if isinstance(d, list):
        return "fastapi_validation"
    return x.get("code") if isinstance(x.get("code"), str) else None


def keys(x):
    return sorted(x) if isinstance(x, dict) else None


out = []
for i, c in enumerate(flow):
    path = sub(c["path"])
    url = base + path
    if c.get("params"):
        url += "?" + urllib.parse.urlencode(sub(c["params"]), doseq=True)
    data = json.dumps(sub(c["body"])).encode() if c.get("body") is not None else None
    h = dict(sub(c.get("headers") or {}))
    if data is not None:
        h["content-type"] = "application/json"
    req = urllib.request.Request(url, data=data, method=c["method"], headers=h)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            status, raw = r.status, r.read()
    except urllib.error.HTTPError as e:
        status, raw = e.code, e.read()
    try:
        live = json.loads(raw) if raw else None
    except ValueError:
        live = raw.decode(errors="replace")[:300]
    if status < 300:
        learn(c["response"], live)
    code_rec = ecode(c["response"])
    code_live = ecode(live)
    row = {"i": i, "step": c["step"], "method": c["method"], "path": c["path"],
           "rec_status": c["status"], "live_status": status,
           "rec_code": code_rec, "live_code": code_live,
           "same_status": status == c["status"], "same_code": code_rec == code_live,
           "rec_keys": keys(c["response"]), "live_keys": keys(live), "live": live}
    out.append(row)
    flag = "OK  " if row["same_status"] and row["same_code"] else "DIFF"
    print(f"{flag} {i:3} {c['method']:6} rec {c['status']} live {status} {code_rec or ''}->{code_live or ''} | {c['step'][:60]}")

json.dump(out, open(sys.argv[3], "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print("same:", sum(r["same_status"] and r["same_code"] for r in out), "of", len(out))
