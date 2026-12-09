"""Turn a tree's sightings into a short list of named places to go and see it."""

import csv
from collections import defaultdict
from math import cos, hypot, radians
from pathlib import Path

PLACES = Path(__file__).resolve().parents[1] / "data" / "places"
AREA_REACH_M = 1500      # a sighting belongs to the nearest neighbourhood within this distance
CITY_REACH_M = 30000     # and, on the India map, to the nearest city within this one


def metres(lat1, lng1, lat2, lng2):
    """Straight-line distance, good to a percent or so over tens of kilometres."""
    return hypot((lat2 - lat1) * 111320, (lng2 - lng1) * 111320 * cos(radians((lat1 + lat2) / 2)))


def read(name):
    path = PLACES / name
    if not path.exists():
        return []
    return [{**r, "lat": float(r["lat"]), "lng": float(r["lng"])} for r in csv.DictReader(path.open())]


def nearest(lat, lng, places, reach):
    best, best_d = None, reach
    for p in places:
        if abs(p["lat"] - lat) * 111320 > best_d:
            continue
        d = metres(lat, lng, p["lat"], p["lng"])
        if d <= best_d:
            best, best_d = p["name"], d
    return best


def city_namer(city):
    """Names a point inside a city: a well-known park or campus first, else the nearest neighbourhood."""
    landmarks, areas = read(f"{city}_landmarks.csv"), read(f"{city}_areas.csv")
    if not areas:
        return None

    def name(lat, lng):
        for lm in landmarks:
            if metres(lat, lng, lm["lat"], lm["lng"]) <= float(lm["radius_m"]):
                return lm["name"]
        return nearest(lat, lng, areas, AREA_REACH_M)
    return name


def india_namer():
    cities = read("cities.csv")
    return lambda lat, lng: nearest(lat, lng, cities, CITY_REACH_M)


def top_spots(points, namer, keep=6, min_sightings=2):
    """points: (lat, lng) pairs for one tree. Returns [name, lng, lat, sightings], busiest first."""
    groups = defaultdict(list)
    for lat, lng in points:
        name = namer(lat, lng)
        if name:
            groups[name].append((lat, lng))
    ranked = sorted(groups.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    if not any(len(pts) >= min_sightings for _, pts in ranked):
        min_sightings = 1
    out = []
    for name, pts in ranked[:keep]:
        if len(pts) < min_sightings:
            break
        out.append([name, round(sum(p[1] for p in pts) / len(pts), 5), round(sum(p[0] for p in pts) / len(pts), 5), len(pts)])
    return out
