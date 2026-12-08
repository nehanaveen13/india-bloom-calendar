# What's blooming near you?

By Neha Naveen

India's flowering trees come in waves: yellow, then pink and purple, then red, a few weeks apart from south to north. I'm mapping which of 24 common trees bloom where in India, month by month, and street by street for Bengaluru and Pune, so you know where to go to see pink this March.

**Status: being built.** Public launch planned for 1 February 2027, ahead of the spring blooms.

## What it will show

- **India:** press play and watch the country change colour from January to December.
- **Bengaluru and Pune, street by street:** every counted tree, coloured by what's in bloom that month, with "the 10 best streets for pink this month".
- **See the tree:** a satellite view, a Street View button, and links to recent photos of that tree in flower near you.

## How it's built

The full plan is in [PLAN.md](PLAN.md). In short:

| Source | Used for |
|---|---|
| iNaturalist research-grade sightings tagged "flowering" | When each tree blooms, by region and city |
| SeasonWatch (Nature Conservation Foundation, via GBIF) | A second check on bloom months |
| BBMP tree census (OpenCity) | Every counted tree in Bengaluru |
| Pune tree census 2019 (OpenCity) | Every tree in Pune |
| OpenStreetMap | Streets |

**How a bloom month is decided:** for each tree, region and month, the share of tagged sightings that are flowering. A share, not a count, so "more people post photos in December" never looks like "more trees bloom in December".

## Run it yourself

You need Python 3.10 or newer. Reading iNaturalist data needs no account.

```
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python scripts/01_species.py
python scripts/02_inat_download.py --test
```

The `--test` run pulls 3 trees (amaltas, gulmohar, pink trumpet) and prints how many flowering sightings there are by month and for each city. That shows early whether there's enough data. Downloads are cached in `data/raw/`, so reruns are instant.

## Data licences

Code is MIT. iNaturalist sightings are pulled only where the observer chose CC0, CC BY or CC BY-NC, credited to iNaturalist contributors; photos are linked, never copied. The Pune census is public domain on OpenCity. OpenStreetMap is ODbL. Satellite basemap: Esri, Maxar, Earthstar Geographics.

Built with help from AI (Claude).

More by Neha Naveen: [Bengaluru's lost lakes](https://github.com/nehanaveen13/bengaluru-lost-lakes) · [India shade map](https://github.com/nehanaveen13/india-shade-map)
