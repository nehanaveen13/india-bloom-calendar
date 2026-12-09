# What's blooming near you?

By Neha Naveen

Every few weeks a different tree takes over an Indian city: yellow, then pink and purple, then red. People notice, take a photo, and have no way to find out what the tree is, how long it will last, or where the best ones are. This site answers three questions for wherever you live: **what's in flower this month, what does it look like, and where do I go to see it.**

**[Open the live site](https://nehanaveen13.github.io/india-bloom-calendar/)**

It is built from every photo sighting of 52 flowering trees in India on iNaturalist (58,845 of them), turned into a month-by-month calendar for India, six regions, Bengaluru and Pune.

## What you can do with it

| You want to | The site gives you |
|---|---|
| Know what's out right now | A list of trees in bloom this month where you live, each with a photo, and which are at their peak, just starting or fading |
| See the whole year | A chart with one bar per tree in bloom, in the colour of its flowers. Tap a month or press play |
| Find the pinks (or yellows, reds, purples, whites) | A colour filter |
| Go and see one | "Where to see it": the parks and neighbourhoods (in Bengaluru) or cities (elsewhere) where it has been photographed most. Tap one and the map goes there |
| Check it's real | Tap any flower on the map to see the actual photo someone took on that street, with the date and the photographer's credit |
| Find what's close | "Near me" lists the nearest sighting of each tree in bloom, with the distance |
| Know what's flowering this week, not in a typical year | "Seen lately": everything photographed in the last 45 days |
| Keep track | Tick off each tree when you see one |
| Be reminded | A calendar you add once, with a note on the 1st of every month listing what's in bloom |
| Send it to a friend | Every view has its own link |

## Decisions, and what I got wrong first

1. **A tree list is only as good as the person checking it.** Version one had 24 trees. December in Bengaluru looked empty, which is wrong: the city turns pink in December. The winter pink trumpet, silk floss tree and 26 others were missing. The list is now 52 and the site has a link to ask for more.
2. **Dots on a blank map answer nothing.** Early versions drew a flower per sighting on a plain outline of India. It looked busy and told you nothing about where to go. Now sightings bunch together when zoomed out and open into single flowers on a real street map, with parks, lakes and road names, when zoomed in.
3. **"Where" needs names, not coordinates.** Each tree's sightings are grouped by the nearest park or neighbourhood, so the answer reads "Lalbagh, GKVK campus, Cubbon Park" and not a scatter of pins.
4. **Show the evidence.** A calendar inferred from photo counts is easy to doubt. Every flower opens the original photo, so you can judge for yourself.
5. **Typical year and this year are different questions.** The calendar pools all years. "Seen lately" is the answer for this year.
6. **Cut for now:** street-by-street blooms from the Bengaluru and Pune tree censuses. The census files can't be downloaded by an automated job, and named spots from sightings answered the same question sooner.

## How I'd know it's working

The number to watch is **people who come back the next month**, because the content changes monthly and the calendar reminder exists to bring them back. Supporting signs: how many trees get ticked off, how often "where to see it" is tapped, and whether people add the calendar. None of this is measured yet. The site has no tracking, and adding a cookie-free counter is on the list below.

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

- Testing the calendar against years it hasn't seen, and against SeasonWatch.
- A cookie-free visit counter, so "people who come back next month" can be measured.
- Named spots for more cities (it needs a list of neighbourhoods for each).
- Bengaluru and Pune street by street, from the two cities' tree censuses.
- Kannada and Hindi names.

## Run it yourself

Python 3.10 or newer. Reading iNaturalist data needs no account.

```
pip install -r requirements.txt
python scripts/01_species.py          # match the 52 trees to iNaturalist
python scripts/02_inat_download.py    # about 10 minutes, one request a second
python scripts/03_effort.py           # plant photos per state per month
python scripts/04_photos.py           # one openly licensed photo per tree, with its credit
python scripts/05_bloom_table.py      # the calendar
python scripts/10_build_site.py       # files for the map, the named spots and the calendar files
```

The same steps run on GitHub every Monday ([workflow](.github/workflows/build-data.yml)).

## Data and licences

Code is MIT. Sightings come from [iNaturalist](https://www.inaturalist.org) and are pulled only where the observer chose CC0, CC BY or CC BY-NC; this site is non-commercial. Photos are shown straight from iNaturalist with the photographer's credit and licence, and are never copied into this repo. Streets and place names are © OpenStreetMap contributors, served by [OpenFreeMap](https://openfreemap.org). The map draws no borders. Satellite imagery: Esri, Maxar, Earthstar Geographics.

Built with help from AI (Claude).

More by Neha Naveen: [Bengaluru's lost lakes](https://github.com/nehanaveen13/bengaluru-lost-lakes) · [India shade map](https://github.com/nehanaveen13/india-shade-map)
