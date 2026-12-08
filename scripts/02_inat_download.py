"""Download every photo sighting of each tree in India from iNaturalist.

    python scripts/02_inat_download.py --test      # 3 trees
    python scripts/02_inat_download.py             # all 24 trees

Run 01_species.py first. Street trees are planted, and iNaturalist files planted
trees as "casual" rather than "research grade", so this keeps every sighting that
has a photo, a date and a place, and records its grade. Only sightings whose
owners chose CC0, CC BY or CC BY-NC are pulled.

Writes data/clean/sightings.csv (one row per sighting) and data/clean/states.csv
(the iNaturalist place id of each state, used for the effort baseline).
"""

import argparse
import csv
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inat  # noqa: E402
from regions import region_of  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SPECIES = ROOT / "data" / "clean" / "species.csv"
OUT = ROOT / "data" / "clean" / "sightings.csv"
STATES = ROOT / "data" / "clean" / "states.csv"
TEST_TREES = ["Cassia fistula", "Delonix regia", "Tabebuia rosea"]
STATE_LEVEL = 10  # iNaturalist's admin_level for a state or province
FIELDS = ["scientific_name", "obs_id", "observed_on", "year", "month", "lat", "lng", "state",
          "region", "grade", "captive", "phenology_tagged", "flowering", "obscured", "licence"]


def sightings_for(taxon_id, place_id):
    """Yield every sighting, paging with id_above so big trees work too."""
    last_id = 0
    while True:
        data = inat.get("/observations", {
            "taxon_id": taxon_id, "place_id": place_id, "photos": "true",
            "license": inat.LICENCES, "per_page": 200, "order_by": "id", "order": "asc",
            "id_above": last_id,
        }, use_cache=False)
        results = data.get("results", [])
        if not results:
            return
        yield from results
        last_id = results[-1]["id"]


def to_row(obs, scientific_name):
    """One CSV row, or None when the sighting has no usable date or place."""
    loc = obs.get("location") or ""
    date = obs.get("observed_on") or ""
    if "," not in loc or len(date) < 7:
        return None
    lat, lng = loc.split(",")[:2]
    return {
        "scientific_name": scientific_name, "obs_id": obs["id"], "observed_on": date,
        "year": int(date[:4]), "month": int(date[5:7]),
        "lat": round(float(lat), 4), "lng": round(float(lng), 4), "state": "", "region": "",
        "grade": obs.get("quality_grade") or "", "captive": int(bool(obs.get("captive"))),
        "phenology_tagged": int(inat.has_phenology_tag(obs)),
        "flowering": int(inat.is_flowering(obs)),
        "obscured": int(bool(obs.get("obscured"))),
        "licence": obs.get("license_code") or "",
        "_places": obs.get("place_ids") or [],
    }


def find_states(rows):
    """Work out which place ids are states, by asking iNaturalist about the common ones."""
    counts = Counter(p for r in rows for p in r["_places"])
    ids = [p for p, n in counts.most_common(1500) if n >= 2]
    states = {}
    for i in range(0, len(ids), 100):
        chunk = ",".join(str(p) for p in ids[i:i + 100])
        for place in inat.get(f"/places/{chunk}", {"per_page": 100}).get("results", []):
            if place.get("admin_level") == STATE_LEVEL and region_of(place.get("name")):
                states[place["id"]] = place["name"]
    return states


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", action="store_true", help="only the 3 test trees")
    args = parser.parse_args(argv)

    if not SPECIES.exists():
        print("Run scripts/01_species.py first.")
        return 1
    species = [r for r in csv.DictReader(SPECIES.open()) if r["taxon_id"]]
    if args.test:
        species = [r for r in species if r["scientific_name"] in TEST_TREES]

    place_id = inat.india_place_id()
    rows = []
    for sp in species:
        n0 = len(rows)
        for obs in sightings_for(sp["taxon_id"], place_id):
            row = to_row(obs, sp["scientific_name"])
            if row:
                rows.append(row)
        print(f'{sp["scientific_name"]}: {len(rows) - n0} sightings', flush=True)

    states = find_states(rows)
    print(f"{len(states)} states and union territories found")
    for row in rows:
        for p in row.pop("_places"):
            if p in states:
                row["state"] = states[p]
                row["region"] = region_of(states[p])
                break

    out = OUT.with_name("sightings_test.csv") if args.test else OUT
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    with STATES.open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["place_id", "state", "region"])
        for pid, name in sorted(states.items(), key=lambda kv: kv[1]):
            writer.writerow([pid, name, region_of(name)])
    no_state = sum(1 for r in rows if not r["state"])
    print(f"Wrote {out.relative_to(ROOT)}: {len(rows)} sightings, {no_state} without a state")
    return 0


if __name__ == "__main__":
    sys.exit(main())
