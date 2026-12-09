# What's blooming near you?

By Neha Naveen

India's flowering trees come in waves: yellow, then pink and purple, then red, a few weeks apart from south to north. I wanted a map that tells me what's out this month where I live. So I pulled every photo sighting of 52 flowering trees in India from iNaturalist and worked out, region by region, when each one blooms.

**[Open the live map](https://nehanaveen13.github.io/india-bloom-calendar/)**. Tap a month on the wheel, press play, choose your region or city, or tap "Seen lately" for what people photographed in the last 45 days.

## What I found

1. **58,845 photo sightings of the 52 trees, but only 5% are tagged "flowering".** iNaturalist lets people tag a photo as flowering, fruiting or budding. Only 2,991 of these sightings carry the flowering tag, so tags alone can't carry a calendar for every region.
2. **April gets nearly six times the plant photos of January.** 2,69,974 plant sightings in April against 46,619 in January, across all years. That's the City Nature Challenge, a four-day event in late April when cities compete to photograph the most wildlife. Count raw photos and every tree in India "peaks in April".
3. **Spring moves north.** Once the April spike is corrected for, the same tree peaks one to two months later in the north than in the south:

| Tree | South India | West India | North India |
|---|---|---|---|
| Amaltas | March | May | May |
| Jacaranda | March | April | May |
| Palash | February | February | March |
| Semal | February | February | March |
| Jarul | May | May | June |

4. **Bengaluru's year, from its own sightings:** winter pink trumpet in December and January, pink trumpet, palash and semal in February, jacaranda and silver trumpet in March, amaltas and copper pod in April, gulmohar and jarul in May, kadamba in July, silk floss tree and Indian cork tree in October.
5. **The first version missed Bengaluru's winter.** I started with 24 trees and December looked empty, which anyone who has walked the city in December knows is wrong. The list is now 52 trees. The winter pink trumpet (*Handroanthus impetiginosus*) has only 72 usable photos in all of India, 25 of them in Bengaluru, so its calendar is thin. More photos on iNaturalist would fix that.

All the numbers are in [outputs/bloom_table.csv](outputs/bloom_table.csv).

## How a bloom month is decided

For each tree, in each region and city, month by month:

**bloom rate = the tree's sightings ÷ all plant sightings there that month**

Dividing by all plant sightings is what cancels the April spike. Then:

- **Where a tree has 30 or more sightings tagged flowering**, only those are counted.
- **Otherwise, for 36 showy trees** (gulmohar, amaltas, jacaranda and so on), every photo counts, because people mostly photograph them when they're in flower. This needs at least 60 photos.
- **Sixteen quiet bloomers** (neem, mango, honge and others) only ever use flowering tags. People photograph a neem tree all year.
- **Peak month** is the highest rate. **In bloom** is the run of months around the peak at half that rate or more. Seed pods get photographed in the off season, so a stray month far from the peak is left out, and a second season only counts when flowering tags show it.
- **Too little data** in a city borrows its region's calendar, and a region borrows India's. The map says so on the tree's card. A tree with fewer than 5 photos in a place is left off that place's calendar, so a Himalayan rhododendron doesn't turn up in Bengaluru.

Street trees are planted, and iNaturalist files planted trees as "casual" rather than "research grade". Keeping only research-grade sightings would have thrown away most of Bengaluru's avenue trees (pink trumpet had none), so every sighting with a photo, a date and a place is kept.

## What it can't tell you

- **It's a typical year, not this year.** The calendar pools every year of sightings.
- **Thin places.** South and West India have 76% of the sightings. Central India has about 1,600 and the Northeast about 1,850, so many trees there borrow India's calendar. Three trees (Persian lilac, kapok, cockspur coral tree) don't have enough flowering sightings anywhere to get a calendar yet.
- **Look-alikes.** The pink trumpets are easy to mix up in photos, and planted trees rarely get a second opinion on iNaturalist, so some labels will be wrong.
- **Trees still missing.** 52 is not every flowering tree in India. The site has a link to ask for one.
- **Photo months are a stand-in for bloom months** for the showy trees. It holds up where I can compare it with flowering tags, but it is still a stand-in.

## What's next

- Bengaluru and Pune street by street, from the two cities' tree censuses.
- Testing the calendar against years it hasn't seen, and against SeasonWatch.
- A bloom calendar you can add to Google Calendar, and a bloom passport for ticking off the 52 trees.

## Run it yourself

Python 3.10 or newer. Reading iNaturalist data needs no account.

```
pip install -r requirements.txt
python scripts/01_species.py          # match the 52 trees to iNaturalist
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
