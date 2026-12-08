# Build plan

By Neha Naveen. Nothing below is built yet unless it says so.

## The question

What's flowering near me right now, and when will my favourite tree bloom where I live?

## How a bloom month is decided

- Six regions (South, West, North, Central, East, Northeast), grouped by state, plus city calendars for Bengaluru and Pune.
- For each tree, region and month: **flowering share** = sightings tagged flowering ÷ all sightings of that tree with a phenology tag.
- **Peak month** = highest share. **Bloom window** = months at least half of the peak.
- Fewer than 20 flowering sightings shows "not enough sightings yet". A city with too few falls back to its region.

## Street by street

1. Match census species names to the 24 trees (cleaning spellings and old names, for example *Pongamia pinnata* is now *Millettia pinnata*).
2. Attach each tree to the nearest street within 15 m. Further away = park or campus tree, shown as a dot.
3. For each street and month, the colour with the most trees in bloom, and brightness = trees in bloom per 100 m.
4. Bengaluru's census is unfinished, so uncounted wards show grey ("not counted yet").

## Checking it's right

1. Build the table from sightings before 2025, then see how often the 2025 and 2026 peak month lands within one month of it.
2. Compare with SeasonWatch where both have enough records.
3. Visit 10 streets the map ranks best for a colour, and count how many were in bloom.
4. Sample size on every card.

## Pipeline

| Script | What it does |
|---|---|
| `01_species.py` | Match names to iNaturalist taxon ids (built) |
| `02_inat_download.py` | Download research-grade sightings in India, CC0 / CC BY / CC BY-NC only; `--test` for 3 trees (built) |
| `03_seasonwatch.py` | SeasonWatch flowering records from GBIF |
| `04_regions.py` | State, region and city for each sighting |
| `05_bloom_table.py` | Flowering share, peak month, bloom window |
| `06_city_trees.py` | Clean the Bengaluru and Pune censuses |
| `07_street_blooms.py` | Trees to streets, bloom colour per street per month |
| `08_validate.py` | Held-out year check, SeasonWatch comparison, street walk sheet |
| `09_analyze.py` | Findings and charts |
| `10_build_site.py` | Site data and PMTiles |
| `11_weekly_update.py` | GitHub Actions, every Monday: fresh sightings, calendar files, RSS |

## Bringing people back

A bloom calendar people add to Google Calendar, "fresh this week" sightings, a monthly email, a bloom passport for ticking off the 24 trees, a "next up" countdown, visitors' own iNaturalist sightings on the map, and a bloom hunt during the City Nature Challenge each April.

**One number to grow:** visitors who come back the next month. Target set before launch, for example 1 in 10.

## Timeline

| When | What |
|---|---|
| Dec 9 to Dec 13 | Three-tree data check |
| Dec 14 to Dec 27 | Bloom table, India map live |
| Dec 28 to Jan 17 | Bengaluru and Pune streets |
| Jan 11 to Jan 24 | Validation, findings |
| Jan 18 to Jan 31 | Calendar, passport, weekly job |
| **Feb 1** | **Public launch** |
