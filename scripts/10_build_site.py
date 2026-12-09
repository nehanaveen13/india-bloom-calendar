"""Pack the sightings and the tree list into small files for the map.

    python scripts/10_build_site.py

Writes docs/data/trees.json, sightings.json and recent.json. A sighting is drawn
in its month when it is tagged flowering, or when it is a showy tree
photographed inside that area's bloom months. "Recent" means photographed in
the last 45 days, for the map's "seen lately" view.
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
from regions import city_of  # noqa: E402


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
              "photos": counts[sp["scientific_name"]]} for sp in species]
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "trees.json").write_text(json.dumps(
        {"updated": date.today().isoformat(), "sightings": len(rows), "trees": trees}, separators=(",", ":")))
    (OUT / "sightings.json").write_text(json.dumps(points, separators=(",", ":")))
    (OUT / "recent.json").write_text(json.dumps(
        {"since": since, "areas": {a: c.most_common() for a, c in lately.items()}}, separators=(",", ":")))
    print(f"Wrote trees.json and sightings.json: {len(points)} of {len(rows)} sightings drawn")
    return 0


if __name__ == "__main__":
    sys.exit(main())
