"""Match each tree in data/species.csv to its iNaturalist taxon id.

    python scripts/01_species.py

Writes data/clean/species.csv with a taxon_id column. A name iNaturalist
doesn't know is printed and left out, so the rest of the build carries on.
"""

import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inat  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "species.csv"
OUT = ROOT / "data" / "clean" / "species.csv"


def plain(name):
    """Lower case, with the hybrid sign and stray spaces evened out."""
    return " ".join((name or "").lower().replace("\u00d7", "x").split())


def best_match(name, results):
    """Pick the result whose name matches exactly, preferring species, hybrids and genera."""
    for taxon in results:
        if plain(taxon.get("name")) == plain(name) and taxon.get("rank") in ("species", "hybrid", "genus"):
            return taxon
    for taxon in results:
        if plain(taxon.get("matched_term")) == plain(name):
            return taxon
    return None


def main():
    rows = list(csv.DictReader(SRC.open()))
    missing = []
    for row in rows:
        data = inat.get("/taxa", {"q": row["scientific_name"], "is_active": "true", "per_page": 10})
        taxon = best_match(row["scientific_name"], data.get("results", []))
        if taxon is None:
            missing.append(row["scientific_name"])
            row["taxon_id"], row["inat_name"] = "", ""
        else:
            row["taxon_id"], row["inat_name"] = taxon["id"], taxon["name"]
        print(f'{row["scientific_name"]:<28} -> {row["taxon_id"] or "NOT FOUND"} {row["inat_name"]}')

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(r for r in rows if r["taxon_id"])     # a tree iNaturalist can't place is left out

    print(f"\nWrote {OUT.relative_to(ROOT)}: {len(rows) - len(missing)} of {len(rows)} trees matched")
    if missing:
        print("Left out, fix these names in data/species.csv:", ", ".join(missing))
    return 0


if __name__ == "__main__":
    sys.exit(main())
