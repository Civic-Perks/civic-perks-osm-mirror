# Civic Perks — OpenStreetMap place datasets

This repository is the public mirror of the place answers the Civic Perks map draws: named cafés,
shops, parks and other OpenStreetMap features, one JSON file per map view per day, plus an index.

It exists so that a copy of the place layer survives outside the app, can be read by anyone without
an API key, and can be checked against what the map showed.

## What is in here

```
index.json                                  every dataset, with its bounds, size and sha256
osm/<YYYY-MM-DD>/<south>,<west>,<north>,<east>.json
world/places.json                           the most known cities and landmarks, in 17 languages
```

Each dataset is one view: the Overpass answer for that rectangle, the day it was read, and the
licence and attribution the data travels with.

```json
{
  "version": 1,
  "source": "OpenStreetMap via Overpass",
  "license": "ODbL-1.0",
  "attribution": "© OpenStreetMap contributors",
  "bounds": { "south": 41.148, "west": -8.612, "north": 41.152, "east": -8.606 },
  "at": "2026-12-02T10:00:00.000Z",
  "page": 1,
  "count": 80,
  "elements": [{ "type": "node", "id": 123, "lat": 41.15, "lon": -8.61, "tags": { "name": "…" } }]
}
```

## World places

`world/places.json` is the other kind of data: not what one map view returned, but the places a
person anywhere is likely to recognise — 207 entries, 170 cities and 37 landmarks, across 114
countries. Every entry carries a point, an OSM-free Wikidata id, its country with an ISO code, and
the name in all 17 languages the app speaks (`en`, `pt`, `pt-br`, `es`, `es-419`, `fr`, `fr-ca`, `de`,
`it`, `nl`, `ru`, `ar`, `he`, `hi`, `ja`, `zh-Hans`, `vi`).

```json
{
  "id": "lisbon", "qid": "Q597", "kind": "city",
  "point": { "lat": 38.708, "lon": -9.139 },
  "country": { "qid": "Q45", "code": "PT", "names": { "en": "Portugal", "pt": "Portugal", "…": "…" } },
  "names": { "en": "Lisbon", "pt": "Lisboa", "fr": "Lisbonne", "…": "…" },
  "fallback": []
}
```

The names are Wikidata labels, not typed here, and the file is CC0 with the attribution inside it.
`fallback` lists the languages whose label Wikidata did not have; those entries use the base language
or English, and the list is short enough to read (`3` of 207 entries). Rebuild it with
`node scripts/world-places.mjs` in the app repository; `scripts/validate-world.mjs` checks the
published file.

## What is not in here, deliberately

Only what the map draws: a type, an OSM id, a point to five decimals, and a small tag whitelist —
`name`, `name:<language>`, `amenity`, `shop`, `tourism`, `leisure`, `historic`, `railway`, `natural`,
`highway`, `place`, `cuisine`, `opening_hours`, `wheelchair`, `brand`.

No phone, email, website, street address, postcode, opening contact, mapper name, place description,
account, presence count or token ever reaches a document. The writer refuses a document whose keys
name any of them, so a mistake fails loudly instead of publishing.

## What runs here

`.github/workflows/validate.yml` keeps this repository honest on every push and pull request. Positions
arrive from the Worker one file per cell per day and the Worker never spends a request on the index, so
the workflow first rebuilds `index.json` from the files (`scripts/build-index.mjs`) and commits it only
when it changed, then proves the whole repository is consistent (`scripts/validate-datasets.mjs`):

- `index.json` parses and still carries `license: ODbL-1.0` and the OpenStreetMap attribution;
- every dataset the index names exists, with the byte count and the sha256 the index recorded;
- every file under `osm/` is named by the index;
- each document carries its own licence and attribution, its `count` matches its elements, and its
  bounds are a real box;
- no key names a private field.

Both scripts are dependency-free Node, so the same commands run on a laptop:

```
node scripts/build-index.mjs
node scripts/validate-datasets.mjs
```

## Reading it

`https://raw.githubusercontent.com/Civic-Perks/civic-perks-osm-mirror/main/<path>` — no token, no
Worker, about a third of a second per read. That is what this repository is for: a static dataset,
read rarely.

## Generating it

In the app repository:

```
node scripts/github-mirror.mjs --repo Civic-Perks/civic-perks-osm-mirror --out mirror
```

`--out` writes the dataset and refreshes `index.json`; nothing is committed without `--push` and a
token. The same script refuses a document holding a private key.

## Licence

The data is © OpenStreetMap contributors, under the Open Database License (ODbL 1.0). See
`NOTICE.md`. Reuse must keep the attribution and share adaptations of the database alike.
