"""Small, polite iNaturalist API client shared by the scripts.

- One request a second at most.
- Every response is cached in data/raw/inat/, so a rerun never asks twice.
"""

import hashlib
import json
import time
from pathlib import Path
from urllib.parse import urlencode

import requests

API = "https://api.inaturalist.org/v1"
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data" / "raw" / "inat"
HEADERS = {"User-Agent": "india-bloom-calendar (github.com/nehanaveen13/india-bloom-calendar)"}

# iNaturalist's codes for "plant phenology = flowering"
PHENOLOGY_TERM = 12
FLOWERING = 13
# The licences iNaturalist itself shares with GBIF. The site is non-commercial.
LICENCES = "cc0,cc-by,cc-by-nc"

_last_call = 0.0


def get(path, params, use_cache=True):
    """GET an API path, from the cache when we already have it."""
    global _last_call
    query = urlencode(sorted(params.items()))
    key = hashlib.sha1(f"{path}?{query}".encode()).hexdigest()[:16]
    cached = CACHE / f"{key}.json"
    if use_cache and cached.exists():
        return json.loads(cached.read_text())

    wait = 1.0 - (time.monotonic() - _last_call)
    if wait > 0:
        time.sleep(wait)
    for attempt in range(4):
        _last_call = time.monotonic()
        resp = requests.get(f"{API}{path}", params=params, headers=HEADERS, timeout=60)
        if resp.status_code == 429 or resp.status_code >= 500:
            time.sleep(5 * (attempt + 1))
            continue
        resp.raise_for_status()
        data = resp.json()
        CACHE.mkdir(parents=True, exist_ok=True)
        cached.write_text(json.dumps(data))
        return data
    resp.raise_for_status()
    return None


def india_place_id():
    """Look up India's place id once instead of hard-coding it."""
    data = get("/places/autocomplete", {"q": "India"})
    for place in data.get("results", []):
        if place.get("name") == "India" and place.get("admin_level") == 0:
            return place["id"]
    raise RuntimeError("Could not find India in iNaturalist places")


def is_flowering(obs):
    """True when the sighting carries the 'flowering' annotation."""
    for ann in obs.get("annotations") or []:
        if ann.get("controlled_attribute_id") == PHENOLOGY_TERM and \
                ann.get("controlled_value_id") == FLOWERING:
            return True
    return False


def has_phenology_tag(obs):
    """True when someone tagged the sighting's phenology at all."""
    return any(a.get("controlled_attribute_id") == PHENOLOGY_TERM
               for a in obs.get("annotations") or [])
