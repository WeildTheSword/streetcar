#!/usr/bin/env python3
"""Download the Tulane course schedule for one term from tulanecourses.com and
write the compact resource the backend imports at startup.

    python3 backend/scripts/fetch_tulane_catalog.py [term]

Instructor emails are dropped on purpose. Nothing is invented: a field the site
leaves out is null.
"""
import json
import re
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

BASE = "https://tulanecourses.com"
CATALOG = Path(__file__).resolve().parent.parent / "src/main/resources/catalog"
DELAY = 0.25
SEASONS = {"10": "Spring", "20": "Summer", "30": "Fall"}


def term_name(code):
    """'Fall 2026' for 202630, 'Spring 2027' for 202710: the year, then the season code."""
    if not re.fullmatch(r"\d{6}", code) or code[4:] not in SEASONS:
        raise ValueError(f"not a Tulane term code: {code}")
    return f"{SEASONS[code[4:]]} {code[:4]}"


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "streetcar-catalog-fetch/1.0"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 3:
                raise
            time.sleep(2 * (attempt + 1))


def clock(text):
    m = re.fullmatch(r"(\d{1,2}:\d{2}) (am|pm)", text.strip())
    return (m.group(1), m.group(2)) if m else None


def meeting_text(m):
    """'MW 3:30-4:45 pm', or null for a meeting with no days or time (TBA)."""
    days, time_text = "".join(m.get("days") or []), m.get("time") or ""
    parts = time_text.split(" - ")
    if not days or len(parts) != 2:
        return None
    a, b = clock(parts[0]), clock(parts[1])
    if not a or not b:
        return None
    span = f"{a[0]}-{b[0]} {b[1]}" if a[1] == b[1] else f"{a[0]} {a[1]}-{b[0]} {b[1]}"
    return f"{days} {span}"


def rating_for(name, rmp):
    """The RateMyProfessors entry for this exact name, or null. Never a near match."""
    r = rmp.get(name) if name else None
    if not r:
        return None
    w = r.get("w")
    return {"score": r.get("r"), "count": r.get("n"), "difficulty": r.get("d"),
            "wouldTakeAgain": w if isinstance(w, (int, float)) and w >= 0 else None,
            "url": f"https://www.ratemyprofessors.com/professor/{r['id']}"}


def section(s, rmp):
    instructors, meetings, where = [], [], None
    for m in s.get("meetings") or []:
        for i in m.get("instructors") or []:
            if i.get("primary") and i.get("name") and i["name"] not in instructors:
                instructors.append(i["name"])
        text = meeting_text(m)
        if text and text not in meetings:
            meetings.append(text)
        w = (m.get("where") or "").strip()
        if where is None and w and w != "TBA":
            where = w
    return {
        "crn": s.get("crn"),
        "section": s.get("section"),
        "instructor": ", ".join(instructors) or None,
        "meeting": "; ".join(meetings) or None,
        "location": where,
        # Only a section with a single primary instructor is matched by name.
        "rating": rating_for(instructors[0], rmp) if len(instructors) == 1 else None,
    }


def credits_text(c):
    lo, hi = c.get("credits"), c.get("creditsMax")
    if lo is None:
        return None
    return f"{lo:g}" if hi is None else f"{lo:g}-{hi:g}"


def main():
    term = sys.argv[1] if len(sys.argv) > 1 else "202630"
    name = term_name(term)
    out = CATALOG / f"tulane-{term}.json"
    index = get(f"{BASE}/data/{term}/index.json")
    rmp = get(f"{BASE}/data/rmp.json")["professors"]
    subjects = sorted({c["s"] for c in index})
    courses = []
    for n, subj in enumerate(subjects, 1):
        for c in get(f"{BASE}/data/{term}/subjects/{subj}.json"):
            courses.append({
                "code": c["id"],
                "title": c["title"],
                "credits": c.get("credits"),
                "creditsText": credits_text(c),
                "description": c.get("description"),
                "sections": [section(s, rmp) for s in c.get("sections") or []],
            })
        print(f"{n}/{len(subjects)} {subj}", file=sys.stderr)
        time.sleep(DELAY)
    courses.sort(key=lambda c: c["code"])
    out.parent.mkdir(parents=True, exist_ok=True)
    doc = {"term": term, "termName": name, "source": BASE,
           "fetchedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "courses": courses}
    out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    secs = [s for c in courses for s in c["sections"]]
    print(f"{sum(1 for s in secs if s['rating'])} of {len(secs)} sections matched a rating", file=sys.stderr)
    print(f"{len(courses)} courses ({len(index)} in index), {out.stat().st_size} bytes -> {out}")


if __name__ == "__main__":
    main()
