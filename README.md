# Civic Perks — OpenStreetMap raw captures

The raw answers the Civic Perks dataset was built from, kept by the day they were read.

```
osm/<YYYY-MM-DD>/<city>.json   one city's capture, exactly as Overpass answered after cleaning
index.json                     every capture: day, count, sha256, coverage and licence
```

## The canonical data lives elsewhere

| What | Where |
| --- | --- |
| The world list (cities, names, countries) | [civic-perks-osm-data](https://github.com/Civic-Perks/civic-perks-osm-data) `world/` |
| The places tree, index → continent → country → city | same repository, `places/` |
| The world icon catalogue | same repository, `icons/` |

This repository used to carry a byte-identical copy of the world list. It was removed so a reader never has to
ask which file is canonical; the copy stays in this repository's history.

`index.json` is generated here: the repository's `validate.yml` workflow rebuilds it from `osm/` on every push
(day, count, bytes, sha256), so this publisher leaves it alone and only writes the captures and this page.

## Licence

Data © OpenStreetMap contributors, **ODbL-1.0**, read through the Overpass API. Every file repeats the licence
and the attribution. Corrections belong in OpenStreetMap.
