# What's blooming near you?

By Neha Naveen

India's flowering trees come in waves: yellow, then pink and purple, then red, a few weeks apart from south to north. I wanted a map that tells me what's out this month where I live. So I pulled every photo sighting of 24 common flowering trees in India from iNaturalist and worked out, region by region, when each one blooms.

**[Open the live map](https://nehanaveen13.github.io/india-bloom-calendar/)**. Pick a month, press play, choose your region or city.

## What I found

1. **42,729 photo sightings of the 24 trees, but only 5% are tagged "flowering".** iNaturalist lets people tag a photo as flowering, fruiting or budding. Only 2,123 of these sightings carry the flowering tag, so tags alone can't carry a calendar for every region.
2. **April gets nearly six times the plant photos of January.** 2,69,965 plant sightings in April against 46,618 in January, across all years. That's the City Nature Challenge, a four-day event in late April when cities compete to photograph the most wildlife. Count raw photos and every tree in India "peaks in April".
3. **Spring moves north.** Once the April spike is corrected for, the same tree peaks one to two months later in the north than in the south:

| Tree | South India | West India | North India |
|---|---|---|---|
| Amaltas | March | May | May |
| Jacaranda | March | April | May |
| Palash | February | February | March |
| Semal | February | February | March |
| Jarul | May | May | June |

4. **Bengaluru's year, from its own sightings:** pink trumpet and palash in February, jacaranda and silver trumpet in March, amaltas in April, gulmohar and jarul in May, Indian cork tree in October, African tulip through the winter.

All the numbers are in [outputs/bloom_table.csv](outputs/bloom_table.csv).

## How a bloom month is decided

For each tree, in each region and city, month by month:

**bloom rate = the tree's sightings ÷ all plant sightings there that month**

Dividing by all plant sightings is what cancels the April spike. Then:

- **Where a tree has 30 or more sightings tagged flowering**, only those are counted.
- **Otherwise, for 14 showy trees** (gulmohar, amaltas, jacaranda and so on), every photo counts, because people mostly photograph them when they're in flower. This needs at least 60 photos.
- **Ten quiet bloomers** (neem, mango, honge and others) only ever use flowering tags. People photograph a neem tree all year.
- **Peak month** is the highest rate. **In bloom** is the run of months around the peak at half that rate or more. Seed pods get photographed in the off season, so a stray month far from the peak is left out, and a second season only counts when flowering tags show it.
- **Too little data** in a city borrows its region's calendar, and a region borrows India's. The map says so on the tree's card.

Street trees are planted, and iNaturalist files planted trees as "casual" rather than "research grade". Keeping only research-grade sightings would have thrown away most of Bengaluru's avenue trees (pink trumpet had none), so every sighting with a photo, a date and a place is kept.

## What it can't tell you

- **It's a typical year, not this year.** The calendar pools every year of sightings.
- **Thin places.** South and West India have 77% of the sightings. Central and Northeast India have about 1,250 each, so many trees there borrow India's calendar.
- **Photo months are a stand-in for bloom months** for the showy trees. It holds up where I can compare it with flowering tags, but it is still a stand-in.

## What's next

- Bengaluru and Pune street by street, from the two cities' tree censuses.
- Testing the calendar against years it hasn't seen, and against SeasonWatch.
- A bloom calendar you can add to Google Calendar, and a weekly update (the data job already runs every Monday).

## Run it yourself

Python 3.10 or newer. Reading iNaturalist data needs no account.

```
pip install -r requirements.txt
python scripts/01_species.py          # match the 24 trees to iNaturalist
python scripts/02_inat_download.py    # about 10 minutes, one request a second
python scripts/03_effort.py           # plant photos per state per month
python scripts/05_bloom_table.py      # the calendar
python scripts/10_build_site.py       # files for the map
```

The same steps run on GitHub every Monday ([workflow](.github/workflows/build-data.yml)).

## Data and licences

Code is MIT. Sightings come from [iNaturalist](https://www.inaturalist.org) and are pulled only where the observer chose CC0, CC BY or CC BY-NC; this site is non-commercial, and photos are linked, never copied. Satellite imagery: Esri, Maxar, Earthstar Geographics.

Built with help from AI (Claude).

More by Neha Naveen: [Bengaluru's lost lakes](https://github.com/nehanaveen13/bengaluru-lost-lakes) · [India shade map](https://github.com/nehanaveen13/india-shade-map)
