"""Checks for the iNaturalist download that run offline, on made-up sightings."""

import csv
import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import inat  # noqa: E402


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


download = load("02_inat_download")
species = load("01_species")

FLOWERING = {"controlled_attribute_id": 12, "controlled_value_id": 13}
FRUITING = {"controlled_attribute_id": 12, "controlled_value_id": 14}


def obs(i, date, lat, lng, annotations):
    return {"id": i, "observed_on": date, "location": f"{lat},{lng}",
            "annotations": annotations, "license_code": "cc-by-nc"}


def test_flowering_tag():
    assert inat.is_flowering({"annotations": [FLOWERING]})
    assert not inat.is_flowering({"annotations": [FRUITING]})
    assert not inat.is_flowering({"annotations": None})
    assert inat.has_phenology_tag({"annotations": [FRUITING]})
    assert not inat.has_phenology_tag({"annotations": []})


def test_row_and_city():
    row = download.to_row(obs(7, "2025-04-12", 12.97, 77.59, [FLOWERING]), "Delonix regia", 1)
    assert row["month"] == 4 and row["flowering"] == 1 and row["phenology_tagged"] == 1
    assert download.city_of(row) == "Bengaluru"
    pune = download.to_row(obs(8, "2025-04-12", 18.52, 73.85, []), "Delonix regia", 1)
    assert download.city_of(pune) == "Pune" and pune["flowering"] == 0
    nowhere = download.to_row({"id": 9, "observed_on": None, "location": None}, "x", 1)
    assert nowhere["month"] == "" and download.city_of(nowhere) is None


def test_summary_flags_thin_cities():
    rows = [download.to_row(obs(i, "2025-04-01", 12.97, 77.59, [FLOWERING]), "Delonix regia", 1)
            for i in range(25)]
    rows += [download.to_row(obs(100 + i, "2025-05-01", 18.52, 73.85, [FLOWERING]), "Delonix regia", 1)
             for i in range(3)]
    text = download.summary(rows)
    assert "28 sightings" in text and "4:25 5:3" in text
    assert "Bengaluru: 25 flowering sightings (enough)" in text
    assert "Pune: 3 flowering sightings (too few" in text


def test_best_match_prefers_exact_name():
    results = [{"id": 1, "name": "Cassia fistula var. x", "rank": "variety"},
               {"id": 2, "name": "Cassia fistula", "rank": "species"}]
    assert species.best_match("Cassia fistula", results)["id"] == 2
    assert species.best_match("Nothing here", results) is None


def test_species_list_has_24_trees_with_colours():
    rows = list(csv.DictReader((ROOT / "data" / "species.csv").open()))
    assert len(rows) == 24
    assert all(r["hex"].startswith("#") and len(r["hex"]) == 7 for r in rows)
    assert len({r["scientific_name"] for r in rows}) == 24
