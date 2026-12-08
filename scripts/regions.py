"""Which of the six regions each state or union territory belongs to."""

REGIONS = ["South", "West", "North", "Central", "East", "Northeast"]

_STATES = {
    "South": ["karnataka", "kerala", "tamil nadu", "andhra pradesh", "telangana", "puducherry",
              "pondicherry", "lakshadweep", "andaman"],
    "West": ["maharashtra", "gujarat", "goa", "rajasthan", "dadra", "daman"],
    "North": ["delhi", "punjab", "haryana", "himachal", "uttarakhand", "uttaranchal", "uttar pradesh",
              "jammu", "kashmir", "ladakh", "chandigarh"],
    "Central": ["madhya pradesh", "chhattisgarh"],
    "East": ["west bengal", "odisha", "orissa", "bihar", "jharkhand"],
    "Northeast": ["assam", "arunachal", "manipur", "meghalaya", "mizoram", "nagaland", "tripura", "sikkim"],
}

# Rough city boxes (west, south, east, north).
CITY_BOXES = {
    "Bengaluru": (77.35, 12.75, 77.85, 13.20),
    "Pune": (73.70, 18.40, 74.05, 18.65),
}


def region_of(state_name):
    """Region for a state name as iNaturalist spells it, or None."""
    name = (state_name or "").lower()
    for region, keys in _STATES.items():
        if any(k in name for k in keys):
            return region
    return None


def city_of(lat, lng):
    for city, (w, s, e, n) in CITY_BOXES.items():
        if w <= lng <= e and s <= lat <= n:
            return city
    return None
