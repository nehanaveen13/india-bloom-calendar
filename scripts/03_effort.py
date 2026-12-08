"""How many plant photos does iNaturalist get in each state, each month of the year?

    python scripts/03_effort.py

This is the baseline that stops "more people post in April" (the City Nature
Challenge is in late April) from looking like "more trees bloom in April".
Writes data/clean/effort.csv: area, month, plant sightings.
"""

import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inat  # noqa: E402
from regions import CITY_BOXES  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
STATES = ROOT / "data" / "clean" / "states.csv"
OUT = ROOT / "data" / "clean" / "effort.csv"
PLANTS = 47126  # iNaturalist's taxon id for all plants


def by_month(**where):
    params = {"taxon_id": PLANTS, "photos": "true", "license": inat.LICENCES,
              "interval": "month_of_year", "date_field": "observed", **where}
    data = inat.get("/observations/histogram", params)
    hist = data.get("results", {}).get("month_of_year", {})
    return [int(hist.get(str(m), 0)) for m in range(1, 13)]


def main():
    rows = []
    for st in csv.DictReader(STATES.open()):
        counts = by_month(place_id=st["place_id"])
        rows += [("state", st["state"], st["region"], m + 1, n) for m, n in enumerate(counts)]
        print(st["state"], sum(counts), flush=True)
    for city, (w, s, e, n) in CITY_BOXES.items():
        counts = by_month(swlng=w, swlat=s, nelng=e, nelat=n)
        rows += [("city", city, "", m + 1, c) for m, c in enumerate(counts)]
        print(city, sum(counts), flush=True)
    counts = by_month(place_id=inat.india_place_id())
    rows += [("country", "India", "", m + 1, c) for m, c in enumerate(counts)]
    with OUT.open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["kind", "area", "region", "month", "plant_sightings"])
        writer.writerows(rows)
    print(f"Wrote {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
