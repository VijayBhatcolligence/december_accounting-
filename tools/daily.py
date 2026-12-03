"""Start today's note for the 6:30 pm meeting: daily/YYYY-MM-DD.md

Fills the numbers from the event register and lists what changed since the last note
(events whose status changed, gap tickets, git commits). You add the demo and the asks.

  python tools/daily.py
"""
import csv
import datetime
import glob
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import events as ev  # noqa: E402


def last_note_date(today):
    notes = sorted(p for p in glob.glob(os.path.join(ROOT, "daily", "20*.md"))
                   if os.path.basename(p)[:10] < today)
    return os.path.basename(notes[-1])[:10] if notes else "2000-01-01"


def git_log(since):
    if not os.path.isdir(os.path.join(ROOT, ".git")):
        return []
    try:
        out = subprocess.run(["git", "-C", ROOT, "log", f"--since={since}", "--pretty=- %s (%h)"],
                             capture_output=True, text=True, timeout=20).stdout
        return [l for l in out.splitlines() if l.strip()]
    except Exception:  # noqa: BLE001
        return []


def main():
    today = datetime.date.today().isoformat()
    path = os.path.join(ROOT, "daily", f"{today}.md")
    events = ev.load_events()
    rows = ev.load_status(events)
    with open(ev.OUT, "w", encoding="utf-8") as f:  # keep the register fresh
        f.write(ev.render(events, rows))
    if os.path.exists(path):
        print(f"exists: {os.path.relpath(path, ROOT)} (numbers refreshed in the register)")
        return
    since = last_note_date(today)
    changed = [f"- {r['event_id']}: {ev.LABEL[r['status']]}"
               + (f" ({r['evidence'] or r['gap']})" if (r['evidence'] or r['gap']) else "")
               for r in rows.values() if r.get("updated", "") > since]
    gaps = []
    for g in sorted(glob.glob(os.path.join(ROOT, "06_gaps", "GAP-*.md"))):
        with open(g, encoding="utf-8") as f:
            title = f.readline().lstrip("# ").strip()
        gaps.append(f"- {title}")
    lines_m = ["| Milestone | Certified | In progress | Blocked |", "| --- | ---: | ---: | ---: |"]
    for m, (name, _) in ev.MILESTONES.items():
        c = ev.counts(events, rows, m)
        lines_m.append(f"| {m} {name} | {c['certified']}/{c['total']} | {c['screen'] + c['posts']} | {c['blocked']} |")
    tpl = open(os.path.join(ROOT, "daily", "_template.md"), encoding="utf-8").read()
    note = (tpl.replace("{{date}}", datetime.date.today().strftime("%d-%b-%Y"))
               .replace("{{summary}}", ev.summary(events, rows))
               .replace("{{milestones}}", "\n".join(lines_m))
               .replace("{{changed}}", "\n".join(changed) or "- (no status changes)")
               .replace("{{gaps}}", "\n".join(gaps) or "- (none open)")
               .replace("{{commits}}", "\n".join(git_log(since)) or "- (no commits)"))
    open(path, "w", encoding="utf-8").write(note)
    print(f"written: {os.path.relpath(path, ROOT)}")


if __name__ == "__main__":
    main()
