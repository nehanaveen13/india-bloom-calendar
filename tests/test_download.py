"""Checks that run offline, on made-up sightings."""

import csv
import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import inat  # noqa: E402
import regions  # noqa: E402


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


download = load("02_inat_download")
species = load("01_species")
table = load("05_bloom_table")

FLOWERING = {"controlled_attribute_id": 12, "controlled_value_id": 13}
FRUITING = {"controlled_attribute_id": 12, "controlled_value_id": 14}


def obs(i, date, lat, lng, annotations, **extra):
    return {"id": i, "observed_on": date, "location": f"{lat},{lng}", "annotations": annotations,
            "license_code": "cc-by-nc", "quality_grade": "casual", "captive": True,
            "place_ids": [6681, 7], **extra}


def test_flowering_tag():
    assert inat.is_flowering({"annotations": [FLOWERING]})
    assert not inat.is_flowering({"annotations": [FRUITING]})
    assert not inat.is_flowering({"annotations": None})
    assert inat.has_phenology_tag({"annotations": [FRUITING]})
    assert not inat.has_phenology_tag({"annotations": []})


def test_row():
    row = download.to_row(obs(7, "2025-04-12", 12.97, 77.59, [FLOWERING]), "Delonix regia")
    assert row["month"] == 4 and row["year"] == 2025 and row["flowering"] == 1
    assert row["captive"] == 1 and row["grade"] == "casual" and row["_places"] == [6681, 7]
    assert download.to_row({"id": 9, "observed_on": None, "location": None}, "x") is None
    assert download.to_row({"id": 9, "observed_on": "2025-04-01", "location": ""}, "x") is None


def test_regions_and_cities():
    assert regions.region_of("Karnataka") == "South"
    assert regions.region_of("NCT of Delhi") == "North"
    assert regions.region_of("Orissa") == "East"
    assert regions.region_of("Sri Lanka") is None
    assert regions.city_of(12.97, 77.59) == "Bengaluru"
    assert regions.city_of(18.52, 73.85) == "Pune"
    assert regions.city_of(28.6, 77.2) is None


def test_effort_cancels_a_busy_month():
    # Twice the photos in April, but April also has twice the plant photos overall.
    photos = [10, 10, 10, 20, 10, 10, 10, 10, 10, 10, 10, 10]
    effort = [100, 100, 100, 200, 100, 100, 100, 100, 100, 100, 100, 100]
    big = [p * 20 for p in photos]
    assert table.bloom_index(big, effort) == [1.0] * 12
    assert table.bloom_index([0] * 12, effort) is None


def test_bloom_window_drops_stray_months_but_keeps_a_second_season():
    spring = [0.1, 0.6, 1.0, 0.7, 0.2, 0.1, 0.1, 0.1, 0.1, 0.55, 0.1, 0.1]
    assert table.bloom_window(spring) == [2, 3, 4]                    # October's blip is left out
    twice = [0.1, 0.6, 1.0, 0.7, 0.2, 0.1, 0.1, 0.1, 0.6, 0.85, 0.1, 0.1]
    assert table.bloom_window(twice) == [2, 3, 4, 9, 10]
    winter = [0.9, 0.6, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.3, 0.7, 1.0]
    assert table.bloom_window(winter) == [1, 2, 11, 12]               # wraps round the new year
    assert table.bloom_window([1.0] * 12) == list(range(1, 13))


def test_summarise_picks_the_signal():
    effort = [1000] * 12
    spring = [0, 5, 40, 60, 30, 5, 0, 0, 0, 0, 0, 0]
    tagged = table.summarise(spring, spring, effort, showy=False)
    assert tagged["method"] == "flowering tags" and tagged["peak"] == 4 and 4 in tagged["window"]
    showy = table.summarise(spring, [0] * 12, effort, showy=True)
    assert showy["method"] == "all photos" and showy["peak"] == 4
    quiet = table.summarise(spring, [0] * 12, effort, showy=False)
    assert quiet["method"] == "not enough" and "index" not in quiet
    assert table.summarise([1] * 12, [0] * 12, effort, showy=True)["method"] == "not enough"


def test_thin_city_borrows_its_region():
    sp = [{"scientific_name": "Delonix regia", "showy": "1"}]
    rows = [{"scientific_name": "Delonix regia", "month": "4", "lat": "15.3", "lng": "75.1",
             "region": "South", "flowering": "0"} for _ in range(60)]
    rows += [{"scientific_name": "Delonix regia", "month": "5", "lat": "12.97", "lng": "77.59",
              "region": "South", "flowering": "0"} for _ in range(6)]
    effort = {a: [100] * 12 for a in table.AREAS}
    cal = table.build(rows, effort, sp)["Delonix regia"]
    assert cal["South"]["method"] == "all photos" and cal["South"]["peak"] == 4
    assert cal["Bengaluru"]["method"] == "not enough" and cal["Bengaluru"]["borrowed_from"] == "South"
    assert cal["Bengaluru"]["peak"] == 4
    # No photos at all in Pune, so we don't claim it blooms there.
    assert cal["Pune"]["method"] == "not seen here" and "index" not in cal["Pune"]


def test_best_match_prefers_exact_name():
    results = [{"id": 1, "name": "Cassia fistula var. x", "rank": "variety"},
               {"id": 2, "name": "Cassia fistula", "rank": "species"}]
    assert species.best_match("Cassia fistula", results)["id"] == 2
    assert species.best_match("Nothing here", results) is None


def test_hybrid_names_match():
    results = [{"id": 5, "name": "Bauhinia \u00d7 blakeana", "rank": "hybrid"}]
    assert species.best_match("Bauhinia \u00d7 blakeana", results)["id"] == 5
    assert species.best_match("Bauhinia x blakeana", results)["id"] == 5
    synonym = [{"id": 9, "name": "Melaleuca viminalis", "rank": "species", "matched_term": "Callistemon viminalis"}]
    assert species.best_match("Callistemon viminalis", synonym)["id"] == 9


def test_species_list_has_52_trees_with_colours():
    rows = list(csv.DictReader((ROOT / "data" / "species.csv").open()))
    assert len(rows) == 52
    assert all(r["hex"].startswith("#") and len(r["hex"]) == 7 for r in rows)
    assert len({r["scientific_name"] for r in rows}) == 52
    assert sum(r["showy"] == "1" for r in rows) == 36


def test_spots_group_sightings_by_named_place():
    import spots
    places = [{"name": "Park", "lat": 12.97, "lng": 77.59}, {"name": "Lake", "lat": 13.05, "lng": 77.59}]
    namer = lambda lat, lng: spots.nearest(lat, lng, places, 1500)
    pts = [(12.971, 77.591), (12.969, 77.589), (12.972, 77.590), (13.051, 77.591), (12.5, 77.0)]   # the last is near nothing
    out = spots.top_spots(pts, namer)
    assert [s[0] for s in out] == ["Park"] and out[0][3] == 3          # the lake has one sighting, under the floor of two
    assert spots.top_spots(pts[3:], namer) == [["Lake", 77.591, 13.051, 1]]   # with nothing over the floor, singles are kept
    assert 1090 < spots.metres(12.97, 77.59, 12.98, 77.59) < 1130


def test_calendar_lines_are_folded():
    import importlib.util
    spec = importlib.util.spec_from_file_location("site", Path(__file__).resolve().parents[1] / "scripts" / "10_build_site.py")
    site = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(site)
    folded = site.fold("SUMMARY:" + "Gulmohar, " * 20)
    assert all(len(line.encode()) <= 75 for line in folded.split("\r\n")) and folded.replace("\r\n ", "") == "SUMMARY:" + "Gulmohar, " * 20


def test_photo_choice_beats_the_default_and_needs_an_open_licence():
    import importlib.util
    spec = importlib.util.spec_from_file_location("photos", Path(__file__).resolve().parents[1] / "scripts" / "04_photos.py")
    photos = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(photos)
    pods = {"id": 1, "license_code": "cc-by", "medium_url": "https://x/1/medium.jpg", "attribution": "(c) A"}
    flowers = {"id": 2, "license_code": "CC-BY-NC", "medium_url": "https://x/2/medium.jpg", "attribution": "(c) B"}
    closed = {"id": 3, "license_code": None, "medium_url": "https://x/3/medium.jpg"}
    taxon = {"default_photo": pods, "taxon_photos": [{"photo": pods}, {"photo": flowers}, {"photo": closed}]}
    assert photos.pick(taxon)["medium"].endswith("/1/medium.jpg")
    assert photos.chosen_photo({"source": "taxon", "ref": "2"}, taxon) == {
        "square": "https://x/2/square.jpg", "medium": "https://x/2/medium.jpg", "credit": "(c) B", "licence": "cc-by-nc"}
    assert photos.chosen_photo({"source": "taxon", "ref": "3"}, taxon) is None      # all rights reserved
    assert photos.chosen_photo({"source": "taxon", "ref": "9"}, taxon) is None      # no longer among the tree's photos


def test_every_photo_choice_names_a_tree_on_the_list():
    import csv
    root = Path(__file__).resolve().parents[1]
    trees = {r["scientific_name"] for r in csv.DictReader((root / "data" / "species.csv").open())}
    for choice in csv.DictReader((root / "data" / "photo_choices.csv").open()):
        assert choice["scientific_name"] in trees, choice["scientific_name"]
        assert choice["source"] in ("taxon", "observation") and choice["ref"].isdigit()
