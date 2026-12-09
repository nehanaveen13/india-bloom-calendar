"""Pack the sightings and the tree list into small files for the map.

    python scripts/10_build_site.py

Writes docs/data/trees.json, sightings.json, recent.json and spots.json, and a
calendar file per area in docs/cal/. A sighting is drawn
in its month when it is tagged flowering, or when it is a showy tree
photographed inside that area's bloom months. "Recent" means photographed in
the last 45 days, for the map's "seen lately" view. "Spots" are the named
places where each tree has been photographed most: neighbourhoods and parks
inside Bengaluru, cities everywhere else.
"""

import csv
import json
import sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SIGHTINGS = ROOT / "data" / "clean" / "sightings.csv"
SPECIES = ROOT / "data" / "clean" / "species.csv"
CALENDAR = ROOT / "docs" / "data" / "calendar.json"
OUT = ROOT / "docs" / "data"
RECENT_DAYS = 45

sys.path.insert(0, str(Path(__file__).parent))
import spots  # noqa: E402
from regions import city_of  # noqa: E402

PHOTOS = ROOT / "data" / "clean" / "photos.json"
CAL = ROOT / "docs" / "cal"
SITE_URL = "https://nehanaveen13.github.io/india-bloom-calendar/"
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
IN_BLOOM = 0.5      # same cut-off the site uses for "in bloom this month"


def slug(area):
    return area.lower().replace(" ", "-")


def fold(line):
    """Calendar files want lines of at most 75 bytes, continued with a leading space."""
    out, raw = [], line.encode()
    while len(raw) > 73:
        cut = 73
        while raw[cut] & 0xC0 == 0x80:      # don't split a multi-byte character
            cut -= 1
        out.append(raw[:cut].decode())
        raw = b" " + raw[cut:]
    return "\r\n".join(out + [raw.decode()])


def month_calendar(area, calendar, species):
    """One reminder on the 1st of each month, repeating every year, listing what's in bloom in this area."""
    place = "India" if area == "India" else area if area in ("Bengaluru", "Pune") else f"{area} India"
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//india-bloom-calendar//EN", "CALSCALE:GREGORIAN",
             f"X-WR-CALNAME:What's blooming in {place}", "REFRESH-INTERVAL;VALUE=DURATION:P7D", "X-PUBLISHED-TTL:P7D"]
    for m in range(12):
        blooming = sorted(((calendar[sp["scientific_name"]][area]["index"][m], sp["common_name"].split(",")[0])
                           for sp in species if calendar[sp["scientific_name"]].get(area, {}).get("index")), reverse=True)
        names = [name for strength, name in blooming if strength >= IN_BLOOM]
        if not names:
            continue
        head = ", ".join(names[:3]) + (f" and {len(names) - 3} more" if len(names) > 3 else "")
        lines += ["BEGIN:VEVENT", f"UID:{slug(area)}-{m + 1:02d}@india-bloom-calendar", "DTSTAMP:20260101T000000Z",
                  f"DTSTART;VALUE=DATE:2026{m + 1:02d}01", f"DTEND;VALUE=DATE:2026{m + 1:02d}02", "RRULE:FREQ=YEARLY",
                  fold(f"SUMMARY:Blooming in {place} this {MONTHS[m]}: {head}"),
                  fold("DESCRIPTION:In bloom this month: " + "\\, ".join(names) + f".\\n\\nSee where: {SITE_URL}#a={area}&m={m + 1}"),
                  f"URL:{SITE_URL}#a={area}&m={m + 1}", "TRANSP:TRANSPARENT", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"


def all_spots(rows, index):
    """{area: {tree number: [[name, lng, lat, sightings], ...]}}"""
    india = spots.india_namer()
    by_area = {}
    for row in rows:
        lat, lng, tree = float(row["lat"]), float(row["lng"]), index[row["scientific_name"]]
        for area in ["India"] + ([row["region"]] if row["region"] else []):
            by_area.setdefault(area, {}).setdefault(tree, []).append((lat, lng))
        city = city_of(lat, lng)
        if city:
            by_area.setdefault(city, {}).setdefault(tree, []).append((lat, lng))
    out = {}
    for area, trees in by_area.items():
        namer = spots.city_namer(slug(area)) if area in ("Bengaluru", "Pune") else india
        if namer is None:
            continue
        floor = 2 if area in ("Bengaluru", "Pune") else 3
        out[area] = {t: s for t, pts in trees.items() if (s := spots.top_spots(pts, namer, min_sightings=floor))}
    return out


def in_bloom(row, calendar, showy):
    if row["flowering"] == "1":
        return True
    if not showy:
        return False
    areas = calendar[row["scientific_name"]]
    entry = areas.get(row["region"]) or areas["India"]
    if "window" not in entry:
        entry = areas["India"]
    return int(row["month"]) in entry.get("window", [])


def main():
    species = list(csv.DictReader(SPECIES.open()))
    index = {sp["scientific_name"]: i for i, sp in enumerate(species)}
    calendar = json.loads(CALENDAR.read_text())["trees"]
    rows = list(csv.DictReader(SIGHTINGS.open()))

    photos = json.loads(PHOTOS.read_text()) if PHOTOS.exists() else {}
    since = (date.today() - timedelta(days=RECENT_DAYS)).isoformat()
    points, counts = [], Counter()
    lately = {}
    for row in rows:
        counts[row["scientific_name"]] += 1
        tree = index[row["scientific_name"]]
        showy = species[tree]["showy"] == "1"
        fresh = row["observed_on"] >= since and (showy or row["flowering"] == "1")
        if fresh:
            areas = ["India"] + ([row["region"]] if row["region"] else [])
            city = city_of(float(row["lat"]), float(row["lng"]))
            for area in areas + ([city] if city else []):
                lately.setdefault(area, Counter())[tree] += 1
        if not fresh and not in_bloom(row, calendar, showy):
            continue
        # lng, lat, month, tree, tagged flowering, sighting id, photographed recently
        points.append([float(row["lng"]), float(row["lat"]), int(row["month"]), tree,
                       int(row["flowering"]), int(row["obs_id"]), int(fresh)])

    trees = [{"name": sp["common_name"], "sci": sp["scientific_name"], "colour": sp["colour"],
              "hex": sp["hex"], "showy": sp["showy"] == "1", "taxon_id": int(sp["taxon_id"]),
              "photos": counts[sp["scientific_name"]], "other": sp.get("other_names", ""),
              **({"photo": photos[sp["scientific_name"]]} if sp["scientific_name"] in photos else {})} for sp in species]
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "trees.json").write_text(json.dumps(
        {"updated": date.today().isoformat(), "sightings": len(rows), "trees": trees}, separators=(",", ":")))
    (OUT / "sightings.json").write_text(json.dumps(points, separators=(",", ":")))
    (OUT / "recent.json").write_text(json.dumps(
        {"since": since, "areas": {a: c.most_common() for a, c in lately.items()}}, separators=(",", ":")))
    where = all_spots(rows, index)
    (OUT / "spots.json").write_text(json.dumps(where, separators=(",", ":"), ensure_ascii=False))
    CAL.mkdir(parents=True, exist_ok=True)
    areas = json.loads(CALENDAR.read_text())["areas"]
    for area in areas:
        (CAL / f"{slug(area)}.ics").write_bytes(month_calendar(area, calendar, species).encode())
    print(f"Wrote trees.json and sightings.json: {len(points)} of {len(rows)} sightings drawn")
    print(f"Wrote spots.json for {len(where)} areas and {len(areas)} calendar files. {len(photos)} trees have a photo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
