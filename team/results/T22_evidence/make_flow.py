"""Turn one replay of be_flow.json (smoke_replay.py output) into a be_flow-shaped recording at the engine head replayed.
The ids the replay learned are worked out again from the saved live answers (same rule as smoke_replay.learn), so every
request is written exactly as it was sent. No call is made here.
Usage: python make_flow.py <be_flow.json> <replay_out.json> <commit> <database> <out.json>"""
import json
import re
import sys

UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
flow = json.load(open(sys.argv[1], encoding="utf-8"))
rep = json.load(open(sys.argv[2], encoding="utf-8"))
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


out = []
for c, r in zip(flow, rep):
    assert c["step"] == r["step"]
    out.append({"i": r["i"], "step": c["step"], "method": c["method"], "path": sub(c["path"]), "params": sub(c.get("params")),
                "headers": sub(c.get("headers")), "body": sub(c.get("body")), "status": r["live_status"], "response": r["live"],
                "status_47ab7f3": c["status"]})
    if r["live_status"] < 300:
        learn(c["response"], r["live"])
meta = {"engine_commit": sys.argv[3], "database": sys.argv[4], "calls": len(out),
        "how": "be_flow.json (47ab7f3) replayed once over HTTP on a fresh database (smoke_replay.py), live answers kept"}
json.dump({"meta": meta, "calls": out}, open(sys.argv[5], "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print("written", len(out), "calls;", sum(1 for x in out if x["status"] == x["status_47ab7f3"]), "same status as 47ab7f3")
