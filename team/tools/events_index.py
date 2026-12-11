"""Write team/events_index.json: the 149 events (id, area, name) from the CA's library, for the live board.

Run from the repo root: python team/tools/events_index.py
Reads 02_events/event_library_v2.xlsx (sheet "2 Event Master"); never changes it.
"""
import json
import os

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LIB = os.path.join(ROOT, "02_events", "event_library_v2.xlsx")
OUT = os.path.join(ROOT, "team", "events_index.json")

wb = openpyxl.load_workbook(LIB, read_only=True, data_only=True)
rows = list(wb["2 Event Master"].iter_rows(values_only=True))
head = [str(h or "").strip() for h in rows[0]]
i_id, i_area, i_name = head.index("Event ID"), head.index("Accounting Area"), head.index("Event Name")
events = [{"id": r[i_id], "area": r[i_area], "name": r[i_name]} for r in rows[1:] if r[i_id]]
with open(OUT, "w", encoding="utf-8") as f:
    json.dump({"source": "02_events/event_library_v2.xlsx", "count": len(events), "events": events}, f, ensure_ascii=False, indent=1)
print(f"{len(events)} events -> {os.path.relpath(OUT, ROOT)}")
