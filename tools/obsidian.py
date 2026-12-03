"""Build the Obsidian knowledge graph for december_start (python tools/obsidian.py).

The vault root is december_start itself (open the folder in Obsidian). This script writes only kb/ (generated: never edit
by hand) and .obsidian/ settings on first run. Every event, setup item, gap, run, scenario step and proposal becomes a note
or a link, so Obsidian's graph shows what each event needs, what proves it and what blocks it, and Claude can start at
kb/Home.md instead of searching the whole repo.

Sources (the truth stays there): 02_events/event_register.md, 02_events/status.csv, 02_events/setup_chain.csv,
06_gaps/GAP-*.md, 05_verification/runs/*_run.md, 03_tally/walkthroughs/S*.md, 06_gaps/proposals/*.md (if any).
"""
from __future__ import annotations

import csv
import json
import re
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KB = ROOT / "kb"
EV_RE = re.compile(r"AE-EV-\d{3}")
SET_RE = re.compile(r"SET-\d{2}")


def rel(p: Path) -> str:
    """Obsidian link target for a real file (path from the vault root, no .md)."""
    s = p.relative_to(ROOT).as_posix()
    return s[:-3] if s.endswith(".md") else s


def read_events():
    events, milestone = {}, ""
    for line in (ROOT / "02_events/event_register.md").read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            milestone = line[3:].strip()
        m = re.match(r"\|\s*(AE-EV-\d{3})\s*\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|", line)
        if m:
            eid, area, name, entry, setup, status = (x.strip() for x in m.groups())
            events[eid] = dict(id=eid, area=area, name=name, entry=entry, setup=setup, status=status, milestone=milestone)
    with (ROOT / "02_events/status.csv").open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["event_id"] in events:
                events[r["event_id"]].update(raw_status=r["status"], updated=r["updated"], evidence=r["evidence"], gap=r["gap"], note=r["note"])
    return events


def read_setup():
    with (ROOT / "02_events/setup_chain.csv").open(encoding="utf-8") as f:
        return {r["setup_id"]: r for r in csv.DictReader(f)}


def scan(folder: str, pattern: str):
    """Files under folder matching pattern, with the event / setup ids they mention."""
    out = []
    for p in sorted((ROOT / folder).glob(pattern)):
        if p.name.startswith("_") or p.name == "README.md":
            continue
        text = p.read_text(encoding="utf-8", errors="ignore")
        title = next((l.lstrip("# ").strip() for l in text.splitlines() if l.startswith("# ")), p.stem)
        out.append(dict(path=p, title=title, events=set(EV_RE.findall(text)), setups=set(SET_RE.findall(text))))
    return out


def write(path: Path, text: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def obsidian_settings():
    cfg = ROOT / ".obsidian"
    cfg.mkdir(exist_ok=True)
    app = cfg / "app.json"
    if not app.exists():
        app.write_text(json.dumps({
            "userIgnoreFilters": ["app/node_modules/", "app/web/dist/", "_to_delete/", "docs/", "reference/archive/"],
            "newFileLocation": "folder", "newFileFolderPath": "kb/inbox", "alwaysUpdateLinks": True,
        }, indent=2), encoding="utf-8")
    graph = cfg / "graph.json"
    if not graph.exists():
        graph.write_text(json.dumps({
            "colorGroups": [
                {"query": "path:kb/events", "color": {"a": 1, "rgb": 0x2563EB}},
                {"query": "path:kb/setup", "color": {"a": 1, "rgb": 0x0D9488}},
                {"query": "path:06_gaps", "color": {"a": 1, "rgb": 0xDC2626}},
                {"query": "path:05_verification/runs", "color": {"a": 1, "rgb": 0x16A34A}},
                {"query": "path:03_tally", "color": {"a": 1, "rgb": 0xD97706}},
            ],
            "showOrphans": False,
        }, indent=2), encoding="utf-8")


def main():
    events, setup = read_events(), read_setup()
    gaps = scan("06_gaps", "GAP-*.md")
    proposals = scan("06_gaps/proposals", "*.md") if (ROOT / "06_gaps/proposals").exists() else []
    runs = scan("05_verification/runs", "*_run.md")
    walks = scan("03_tally/walkthroughs", "S*.md")
    needed_by = defaultdict(list)
    for sid, r in setup.items():
        for eid in EV_RE.findall(r.get("needed_by", "")):
            needed_by[eid].append(sid)

    def refs(items, eid):
        return [i for i in items if eid in i["events"]]

    # one note per event (only events that have something to say, plus every event of the current milestones)
    touched = set().union(*(i["events"] for i in gaps + runs + walks + proposals)) | set(needed_by)
    touched |= {e for e, v in events.items() if v.get("raw_status") not in (None, "", "todo")}
    for eid in sorted(touched & set(events)):
        e = events[eid]
        lines = [
            "---", f"id: {eid}", f"area: {e['area']}", f"status: {e.get('raw_status', 'todo')}", f"milestone: \"{e['milestone']}\"",
            "tags: [event]", "---", f"# {eid} · {e['name']}", "",
            f"**Status:** {e['status']}" + (f" (updated {e['updated']})" if e.get("updated") else ""), "",
        ]
        if e.get("note"):
            lines += [f"> {e['note']}", ""]
        if needed_by[eid]:
            lines += ["## Setup chain"] + [f"- [[kb/setup/{s}|{s}]] {setup[s]['name']} · {setup[s]['status']}" for s in needed_by[eid]] + [""]
        for head, items in (("Proof (runs)", refs(runs, eid)), ("Scenarios", refs(walks, eid)), ("Gaps", refs(gaps, eid)), ("Proposals awaiting a decision", refs(proposals, eid))):
            if items:
                lines += [f"## {head}"] + [f"- [[{rel(i['path'])}|{i['title']}]]" for i in items] + [""]
        if e.get("evidence"):
            lines += ["## Evidence", f"- [[{e['evidence'][:-3] if e['evidence'].endswith('.md') else e['evidence']}]]", ""]
        write(KB / "events" / f"{eid}.md", "\n".join(lines))

    for sid, r in setup.items():
        users = [f"[[kb/events/{e}|{e}]]" for e in EV_RE.findall(r.get("needed_by", "")) if e in touched]
        write(KB / "setup" / f"{sid}.md", "\n".join([
            "---", f"id: {sid}", f"status: {r['status']}", "tags: [setup]", "---", f"# {sid} · {r['name']}", "",
            f"- **Tally:** {r['tally_path']}", f"- **Our tables:** {r['our_tables']}", f"- **Our screen:** {r['our_screen_today']}",
            f"- **Status:** {r['status']}", f"- **Needed by:** {' '.join(users) or '—'}", (f"- **Note:** {r['note']}" if r.get('note') else ""),
        ]))

    certified = sum(1 for e in events.values() if e.get("raw_status") == "certified")
    in_progress = sum(1 for e in events.values() if e.get("raw_status") not in (None, "", "todo", "certified"))
    ready = sum(1 for r in setup.values() if r["status"] == "screen")
    home = [
        "# Home: Tally maker knowledge graph", "",
        f"Generated {date.today().isoformat()} by `python tools/obsidian.py` from the registers. Do not edit kb/ by hand: change the source and re-run.", "",
        f"**Score:** certified {certified}/{len(events)} · in progress {in_progress} · setup ready through screens {ready}/{len(setup)}", "",
        "## Start here", "- [[00_goal/goal|Goal]] · [[01_framework/framework|Framework]] · [[01_framework/decisions|Decisions]] · [[ARCHITECTURE|Architecture]]",
        "- [[02_events/event_register|Event register]] (generated) · [[06_gaps/README|Gaps]]", "",
        "## Scenarios (what we prove)"] + [f"- [[{rel(w['path'])}|{w['title']}]] → events " + ", ".join(f"[[kb/events/{e}|{e}]]" for e in sorted(w['events'] & touched)) for w in walks] + [
        "", "## Proof: recorded runs (video + log)"] + [f"- [[{rel(r['path'])}|{r['title']}]]" for r in runs] + [
        "", "## Open gaps"] + [f"- [[{rel(g['path'])}|{g['title']}]]" for g in gaps] + (
        ["", "## Proposals awaiting a decision (core / P&C / sales)"] + [f"- [[{rel(p['path'])}|{p['title']}]]" for p in proposals] if proposals else []) + [
        "", "## Events in play"] + [f"- [[kb/events/{e}|{e}]] {events[e]['name']} · {events[e]['status']}" for e in sorted(touched & set(events))] + [
        "", "## Setup chain"] + [f"- [[kb/setup/{s}|{s}]] {r['name']} · {r['status']}" for s, r in setup.items()]
    write(KB / "Home.md", "\n".join(home) + "\n")
    write(KB / "README.md", "# kb: generated knowledge graph\n\nOpen `december_start` as an Obsidian vault and start at [[kb/Home]]. Everything in kb/ is rebuilt by `python tools/obsidian.py`; edit the sources instead.\n")
    obsidian_settings()
    print(f"kb/ written: {len(touched & set(events))} event notes, {len(setup)} setup notes, {len(runs)} runs, {len(gaps)} gaps, {len(proposals)} proposals")


if __name__ == "__main__":
    main()
