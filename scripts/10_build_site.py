"""Pack the sightings and the tree list into small files for the map.

    python scripts/10_build_site.py

Writes docs/data/trees.json and docs/data/sightings.json. A sighting is drawn
in its month when it is tagged flowering, or when it is a showy tree
photographed inside that area's bloom months.
"""

import csv
import json
import sys
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SIGHTINGS = ROOT / "data" / "clean" / "sightings.csv"
SPECIES = ROOT / "data" / "clean" / "species.csv"
CALENDAR = ROOT / "docs" / "data" / "calendar.json"
OUT = ROOT / "docs" / "data"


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

    points, counts = [], Counter()
    for row in rows:
        counts[row["scientific_name"]] += 1
        sp = species[index[row["scientific_name"]]]
        if not in_bloom(row, calendar, sp["showy"] == "1"):
            continue
        # lng, lat, month, tree, tagged flowering, sighting id
        points.append([float(row["lng"]), float(row["lat"]), int(row["month"]),
                       index[row["scientific_name"]], int(row["flowering"]), int(row["obs_id"])])

    trees = [{"name": sp["common_name"], "sci": sp["scientific_name"], "colour": sp["colour"],
              "hex": sp["hex"], "showy": sp["showy"] == "1", "taxon_id": int(sp["taxon_id"]),
              "photos": counts[sp["scientific_name"]]} for sp in species]
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "trees.json").write_text(json.dumps(
        {"updated": date.today().isoformat(), "sightings": len(rows), "trees": trees}, separators=(",", ":")))
    (OUT / "sightings.json").write_text(json.dumps(points, separators=(",", ":")))
    print(f"Wrote trees.json and sightings.json: {len(points)} of {len(rows)} sightings drawn")
    return 0


if __name__ == "__main__":
    sys.exit(main())
