"""Pick one openly licensed photo for each tree, with its credit line.

    python scripts/04_photos.py

Asks iNaturalist for each tree's photos and keeps the first one whose licence
allows reuse with credit. That first photo is sometimes seed pods, bare
branches or a bird, so data/photo_choices.csv names a better one for those
trees: either another of the species' photos, or the photo on one sighting.
Writes data/clean/photos.json. The site links to the photo on iNaturalist's
servers and shows the credit; nothing is copied.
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
CHOICES = ROOT / "data" / "photo_choices.csv"
OPEN = {"cc0", "cc-by", "cc-by-nc", "cc-by-sa", "cc-by-nc-sa", "pd"}


def usable(photo):
    """This photo as the site stores it, or None when its licence doesn't allow reuse."""
    if (photo.get("license_code") or "").lower() not in OPEN:
        return None
    url = photo.get("medium_url") or (photo.get("url") or "").replace("/square.", "/medium.")
    if not url:
        return None
    return {"square": url.replace("/medium.", "/square."), "medium": url,
            "credit": photo.get("attribution") or "", "licence": photo["license_code"].lower()}


def chosen_photo(choice, taxon):
    """The hand-picked photo for this tree, or None if it has gone or lost its open licence."""
    if choice["source"] == "taxon":
        for tp in taxon.get("taxon_photos") or []:
            if str((tp.get("photo") or {}).get("id")) == choice["ref"]:
                return usable(tp["photo"])
        return None
    sighting = (inat.get(f"/observations/{choice['ref']}", {}).get("results") or [{}])[0]
    photos = sighting.get("photos") or []
    return usable(photos[0]) if photos else None


def pick(taxon):
    """The first photo of this taxon that carries an open licence, or None."""
    candidates = [taxon.get("default_photo") or {}] + [tp.get("photo") or {} for tp in taxon.get("taxon_photos") or []]
    for photo in candidates:
        found = usable(photo)
        if found:
            return found
    return None


def main():
    photos = {}
    choices = {c["scientific_name"]: c for c in csv.DictReader(CHOICES.open())} if CHOICES.exists() else {}
    for row in csv.DictReader(SPECIES.open()):
        data = inat.get(f"/taxa/{row['taxon_id']}", {})
        results = data.get("results") or [{}]
        choice = choices.get(row["scientific_name"])
        chosen = (chosen_photo(choice, results[0]) if choice else None) or pick(results[0])
        if chosen:
            photos[row["scientific_name"]] = chosen
        print(f"{row['scientific_name']:<28} {'ok  ' + chosen['licence'] if chosen else 'no open photo'}")
    OUT.write_text(json.dumps(photos, indent=1, ensure_ascii=False))
    print(f"\nWrote {OUT.relative_to(ROOT)}: {len(photos)} trees have a photo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
