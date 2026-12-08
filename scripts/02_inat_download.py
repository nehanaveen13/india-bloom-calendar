"""Download every research-grade sighting of each tree in India.

    python scripts/02_inat_download.py --test      # 3 trees, prints a data check
    python scripts/02_inat_download.py             # all 24 trees

Run 01_species.py first. Writes data/clean/sightings.csv with one row per
sighting: tree, date, coordinates, whether it was tagged flowering, licence
and the sighting's id (so the site can link back to the photo).
"""

import argparse
import csv
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inat  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SPECIES = ROOT / "data" / "clean" / "species.csv"
OUT = ROOT / "data" / "clean" / "sightings.csv"
TEST_TREES = ["Cassia fistula", "Delonix regia", "Tabebuia rosea"]

# Rough city boxes, only for the data check printout. Real city and region
# assignment uses boundaries in 04_regions.py.
CITY_BOXES = {
    "Bengaluru": (77.35, 12.75, 77.85, 13.20),
    "Pune": (73.70, 18.40, 74.05, 18.65),
}
FIELDS = ["scientific_name", "taxon_id", "observed_on", "month", "lat", "lng",
          "phenology_tagged", "flowering", "licence", "obs_id"]


def sightings_for(taxon_id, place_id):
    """Yield every sighting, paging with id_above so large trees work too."""
    last_id = 0
    while True:
        data = inat.get("/observations", {
            "taxon_id": taxon_id, "place_id": place_id, "quality_grade": "research",
            "license": inat.LICENCES, "per_page": 200, "order_by": "id", "order": "asc",
            "id_above": last_id,
        })
        results = data.get("results", [])
        if not results:
            return
        yield from results
        last_id = results[-1]["id"]


def to_row(obs, scientific_name, taxon_id):
    loc = obs.get("location") or ""
    lat, lng = (loc.split(",") + ["", ""])[:2]
    date = obs.get("observed_on") or ""
    return {
        "scientific_name": scientific_name, "taxon_id": taxon_id, "observed_on": date,
        "month": int(date[5:7]) if len(date) >= 7 else "", "lat": lat, "lng": lng,
        "phenology_tagged": int(inat.has_phenology_tag(obs)),
        "flowering": int(inat.is_flowering(obs)),
        "licence": obs.get("license_code") or "", "obs_id": obs["id"],
    }


def city_of(row):
    try:
        lat, lng = float(row["lat"]), float(row["lng"])
    except ValueError:
        return None
    for city, (w, s, e, n) in CITY_BOXES.items():
        if w <= lng <= e and s <= lat <= n:
            return city
    return None


def summary(rows):
    """The early data check: is there enough to work with?"""
    lines = []
    by_tree = {}
    for row in rows:
        by_tree.setdefault(row["scientific_name"], []).append(row)
    for name, tree_rows in by_tree.items():
        tagged = [r for r in tree_rows if r["phenology_tagged"]]
        flowering = [r for r in tree_rows if r["flowering"]]
        months = Counter(r["month"] for r in flowering)
        cities = Counter(city_of(r) for r in flowering)
        lines.append(f"\n{name}: {len(tree_rows)} sightings, {len(tagged)} with a phenology tag, "
                     f"{len(flowering)} flowering")
        lines.append("  flowering by month: " +
                     " ".join(f"{m}:{months.get(m, 0)}" for m in range(1, 13)))
        for city in CITY_BOXES:
            n = cities.get(city, 0)
            verdict = "enough" if n >= 20 else "too few, will use the region"
            lines.append(f"  {city}: {n} flowering sightings ({verdict})")
    return "\n".join(lines)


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
            rows.append(to_row(obs, sp["scientific_name"], sp["taxon_id"]))
        print(f'{sp["scientific_name"]}: {len(rows) - n0} sightings')

    out = OUT.with_name("sightings_test.csv") if args.test else OUT
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    print(f"\nWrote {out.relative_to(ROOT)}")
    print(summary(rows))
    return 0


if __name__ == "__main__":
    sys.exit(main())
