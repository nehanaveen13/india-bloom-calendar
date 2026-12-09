"""Pick one openly licensed photo for each tree, with its credit line.

    python scripts/04_photos.py

Asks iNaturalist for each tree's photos and keeps the first one whose licence
allows reuse with credit. Writes data/clean/photos.json. The site links to the
photo on iNaturalist's servers and shows the credit; nothing is copied.
"""

import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inat  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SPECIES = ROOT / "data" / "clean" / "species.csv"
OUT = ROOT / "data" / "clean" / "photos.json"
OPEN = {"cc0", "cc-by", "cc-by-nc", "cc-by-sa", "cc-by-nc-sa", "pd"}


def pick(taxon):
    """The first photo of this taxon that carries an open licence, or None."""
    candidates = [taxon.get("default_photo") or {}] + [tp.get("photo") or {} for tp in taxon.get("taxon_photos") or []]
    for photo in candidates:
        if (photo.get("license_code") or "").lower() in OPEN and photo.get("medium_url"):
            return {"square": photo.get("square_url") or photo["medium_url"], "medium": photo["medium_url"],
                    "credit": photo.get("attribution") or "", "licence": photo["license_code"].lower()}
    return None


def main():
    photos = {}
    for row in csv.DictReader(SPECIES.open()):
        data = inat.get(f"/taxa/{row['taxon_id']}", {})
        results = data.get("results") or [{}]
        chosen = pick(results[0])
        if chosen:
            photos[row["scientific_name"]] = chosen
        print(f"{row['scientific_name']:<28} {'ok  ' + chosen['licence'] if chosen else 'no open photo'}")
    OUT.write_text(json.dumps(photos, indent=1, ensure_ascii=False))
    print(f"\nWrote {OUT.relative_to(ROOT)}: {len(photos)} trees have a photo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
