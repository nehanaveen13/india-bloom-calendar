"""Work out when each tree blooms in each region and city.

    python scripts/05_bloom_table.py

For every tree and area, month by month:

    bloom rate = the tree's sightings / all plant sightings in that area that month

Dividing by all plant sightings cancels out the months when everyone is out
photographing (the City Nature Challenge is in late April). Where a tree has at
least 30 sightings tagged "flowering", only those are counted. Otherwise, for
showy trees, every photo counts, because people mostly photograph them in bloom.
Quiet bloomers (neem, mango and so on) only ever use flowering tags.

Writes outputs/bloom_table.csv and docs/data/calendar.json.
"""

import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from regions import REGIONS, city_of  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SIGHTINGS = ROOT / "data" / "clean" / "sightings.csv"
EFFORT = ROOT / "data" / "clean" / "effort.csv"
SPECIES = ROOT / "data" / "clean" / "species.csv"
TABLE = ROOT / "outputs" / "bloom_table.csv"
CALENDAR = ROOT / "docs" / "data" / "calendar.json"

AREAS = ["India"] + REGIONS + ["Bengaluru", "Pune"]
PARENT = {"Bengaluru": "South", "Pune": "West"}
MIN_TAGGED = 30      # flowering-tagged sightings needed to rely on tags alone
MIN_PHOTOS = 60      # photos needed to read a season off all photos
WINDOW = 0.5         # a month is "in bloom" at half the peak rate or more
SECOND_SEASON = 0.8  # a separate run of months only counts as a second season if it gets this high
SMOOTH_BELOW = 400   # with fewer sightings than this, smooth month to month
MIN_LOCAL = 5        # fewer photos than this in a place and we don't claim the tree grows there


def smooth(values):
    """Light 3-month smoothing that wraps from December to January."""
    n = len(values)
    return [0.25 * values[(i - 1) % n] + 0.5 * values[i] + 0.25 * values[(i + 1) % n] for i in range(n)]


def bloom_index(signal, effort):
    """Month-by-month index from 0 to 1, or None when there is nothing to go on."""
    if sum(signal) == 0:
        return None
    rate = [s / e if e > 0 else 0.0 for s, e in zip(signal, effort)]
    if sum(signal) < SMOOTH_BELOW:
        rate = smooth(rate)
    top = max(rate)
    if top <= 0:
        return None
    return [round(r / top, 3) for r in rate]


def bloom_window(index, second_season=True):
    """The months in bloom: the run of months around the peak, plus any real second season.

    A stray month far from the peak (people photograph seed pods too) is left out
    unless it comes close to the peak itself, and a second season is only trusted
    when it comes from sightings tagged as flowering.
    """
    n = len(index)
    on = [v >= WINDOW for v in index]
    if all(on):
        return list(range(1, n + 1))
    start = next(i for i in range(n) if on[i] and not on[i - 1])     # i - 1 wraps to December
    runs, run = [], []
    for k in range(n):
        i = (start + k) % n
        if on[i]:
            run.append(i)
        elif run:
            runs.append(run)
            run = []
    if run:
        runs.append(run)
    peak = index.index(max(index))
    keep = [r for r in runs if peak in r or (second_season and max(index[i] for i in r) >= SECOND_SEASON)]
    return sorted(i + 1 for r in keep for i in r)


def summarise(photos, flowering, effort, showy):
    """Pick the signal for one tree in one area and turn it into a calendar entry."""
    n, nf = sum(photos), sum(flowering)
    if nf >= MIN_TAGGED:
        method, signal = "flowering tags", flowering
    elif showy and n >= MIN_PHOTOS:
        method, signal = "all photos", photos
    else:
        return {"n": n, "n_flowering": nf, "method": "not enough"}
    index = bloom_index(signal, effort)
    if index is None:
        return {"n": n, "n_flowering": nf, "method": "not enough"}
    peak = index.index(max(index)) + 1
    return {"n": n, "n_flowering": nf, "method": method, "index": index, "peak": peak,
            "window": bloom_window(index, second_season=method == "flowering tags")}


def areas_of(row):
    """Every area a sighting counts towards."""
    out = ["India"]
    if row["region"]:
        out.append(row["region"])
    city = city_of(float(row["lat"]), float(row["lng"]))
    if city:
        out.append(city)
    return out


def load_effort():
    effort = {a: [0] * 12 for a in AREAS}
    for r in csv.DictReader(EFFORT.open()):
        m, n = int(r["month"]) - 1, int(r["plant_sightings"])
        if r["kind"] == "state" and r["region"] in effort:
            effort[r["region"]][m] += n
        elif r["area"] in effort:
            effort[r["area"]][m] += n
    return effort


def build(sightings, effort, species):
    photos = defaultdict(lambda: [0] * 12)
    flowering = defaultdict(lambda: [0] * 12)
    for row in sightings:
        m = int(row["month"]) - 1
        for area in areas_of(row):
            photos[row["scientific_name"], area][m] += 1
            if row["flowering"] == "1":
                flowering[row["scientific_name"], area][m] += 1
    calendar = {}
    for sp in species:
        name, showy = sp["scientific_name"], sp["showy"] == "1"
        calendar[name] = {}
        for area in AREAS:
            entry = summarise(photos[name, area], flowering[name, area], effort[area], showy)
            calendar[name][area] = entry
        # A city or region with too little data borrows the calendar one level up.
        for area in AREAS[1:]:
            entry = calendar[name][area]
            if entry["method"] != "not enough":
                continue
            if entry["n"] < MIN_LOCAL:
                # A rhododendron's Himalayan calendar says nothing about Bengaluru.
                entry["method"] = "not seen here"
                continue
            for parent in [PARENT.get(area), "India"]:
                up = calendar[name].get(parent) if parent else None
                if up and up["method"] != "not enough":
                    entry.update({k: up[k] for k in ("index", "peak", "window")})
                    entry["borrowed_from"] = parent
                    break
    return calendar


def main():
    species = list(csv.DictReader(SPECIES.open()))
    sightings = list(csv.DictReader(SIGHTINGS.open()))
    calendar = build(sightings, load_effort(), species)

    TABLE.parent.mkdir(parents=True, exist_ok=True)
    with TABLE.open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["scientific_name", "area", "photos", "flowering_tagged", "method",
                         "borrowed_from", "peak_month", "bloom_months"] + [f"m{m}" for m in range(1, 13)])
        for name, areas in calendar.items():
            for area, e in areas.items():
                writer.writerow([name, area, e["n"], e["n_flowering"], e["method"], e.get("borrowed_from", ""),
                                 e.get("peak", ""), " ".join(str(m) for m in e.get("window", []))]
                                + e.get("index", [""] * 12))
    CALENDAR.parent.mkdir(parents=True, exist_ok=True)
    CALENDAR.write_text(json.dumps({"areas": AREAS, "trees": calendar}, separators=(",", ":")))
    known = sum(1 for a in calendar.values() for e in a.values() if "index" in e)
    print(f"Wrote {TABLE.relative_to(ROOT)} and {CALENDAR.relative_to(ROOT)}: "
          f"{known} of {len(calendar) * len(AREAS)} tree-area calendars filled")
    return 0


if __name__ == "__main__":
    sys.exit(main())
