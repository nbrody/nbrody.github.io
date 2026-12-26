# City geodata

`fetch.py` downloads public data for the areas in `cities.json`; `build.py` turns it into the compact files in `assets/cities/<id>/`.

```bash
python3 -m venv venv && venv/bin/pip install numpy scipy pillow rasterio shapely duckdb pyproj requests mapbox-earcut
export GEODATA_CACHE=~/some/cache        # downloads, a few GB; never commit them
venv/bin/python fetch.py santaCruz && venv/bin/python build.py santaCruz
venv/bin/python build.py santaCruz --only trees      # stages: far, height, image, features, trees
```

`trees` reads `features.json`, so run it after `features`.
Areas wider than 8 km store tree positions in steps of 25 cm instead of 12.5 cm (`treeScale` in `meta.json`).

## Sources

| data | source | license |
| --- | --- | --- |
| streets, buildings, paths, water, shops | OpenStreetMap | ODbL, © OpenStreetMap contributors |
| extra footprints and heights | Overture Maps Foundation | ODbL / CDLA |
| ground elevation, California | USGS 3DEP lidar | public domain |
| ground elevation and building heights, Montréal | NRCan HRDEM lidar | Open Government Licence – Canada |
| aerial imagery, California | USDA NAIP 2024 | public domain |
| ground cover, Montréal | Ville de Montréal 2022 surface classification, drawn in natural colors (it is a measured classification, not a photograph) | CC BY 4.0 |
| tree heights, California | Meta / World Resources Institute canopy height | CC BY 4.0 |
| distant terrain and imagery | Terrarium tiles, USGS, Sentinel-2 cloudless | see their pages |

## Hooks: `cities/<id>.py`

Optional functions, each called with the city `c` first. `c.xz(lat, lon)` and `c.ll(x, z)` convert coordinates; `c.cache` holds the downloads. Return the changed value.

| hook | receives |
| --- | --- |
| `water(c, water)` | lakes and rivers: dicts with polygon `g`, level `y`, name `n`, kind `k` |
| `terrain(c, h)` | height array (rows south, `c.cell` meters) |
| `imagery(c, rgb)` | 1 m/px uint8 array |
| `buildings_raw(c, raw)` | dicts `{i, g: Polygon, t: tags}` before heights are chosen; add or drop buildings here |
| `buildings(c, out)` | finished records (see js/city/README.md for the fields) |
| `areas`, `points`, `roads` | finished records |
| `trees(c, T, features)` | dict of arrays `x, z, h, r` (meters) and `sp` (index into `SPECIES`); assign species here |

Stage results depend on the hook file, so rerun the affected stage after editing it.

### Regional loading

Run `node devTools/geodata/splitRegions.mjs` from `docs/mathWorld` after changing
trees or boundaries. Pass city IDs to repack only those cities. Commit the
generated files in `assets/cities/<id>/regions/` alongside the source inventory.
Santa Cruz has its own boundary manifest. The other cities share
`js/cities/districts.js`. Coordinates are local meters east and south.
Models with GPS anchors follow these boundaries unless explicitly assigned a
region or marked citywide.

Goleta and Montecito use USGS Imagery Only for ground tiles. Their elevation,
buildings, roads and canopy use the same sources as downtown Santa Barbara.
The species mix is estimated from canopy height and mapped trees.

## Continuous maps

East Bay covers Oakland and Berkeley in a single coordinate system with 14
regions. Its terrain and building index are shared on first visit. Trees,
landmarks, building detail and street paint load by proximity. East Bay and
the Goleta Valley map (`hopeRanch`) use USGS imagery and estimated tree species.

The Santa Barbara coast joins five maps. Run `node coastEdges.mjs` from this
directory after rebuilding a height grid or changing `sectors.js`. Include
`assets/cities/santaBarbara/coastEdges.bin` with the regenerated maps. Test
edge samples and Atlas placement with `tests/coast.test.mjs`.

## Address references

The models use local footprint IDs and door coordinates. Recheck these against
new building extracts after updating the source data. Window spacing, colors,
roof details and obscured elevations are estimates. The rooms are fictional.
Google Maps was used for visual reference only.

Santa Cruz street views, cross-checked against [county mapping](https://sccgis.santacruzcountyca.gov/server/rest/services/data/MapServer/0)
and the building data above

- [129 Prospect Ct](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.992116,-121.994067&heading=314)
- [1751 30th Ave](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.9749725,-121.9729784&heading=278)
- [150 Clay St](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.9723592,-122.0191305&heading=71)
- [217 First Ave](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.9655009,-122.0070559&heading=267)
- [120 Phelan Ct](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.9552368,-122.0289298&heading=264)
- [751 Prospect Heights](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.9915037,-121.9949854&heading=4)
- [230 Poplar Ave](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.9824329,-122.0083449&heading=85)
- [727 Almar Ave](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.9593097,-122.0433472&heading=263)
- [375 Coral St](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.981118,-122.0332048&heading=103)

The [111 Errett Circle project](https://www.santacruzca.gov/Government/City-Departments/Community-Development/Current-Planning/Significant-Projects-Planning/Projects/Errett-Circle-111)
uses Alternative 2, including the shared garden, ten detached lots and two
rows of three condos. Landscape sheet L1 informed the layout. The detached
houses are illustrative.

The [Garden Street](https://www.google.com/maps/search/?api=1&query=1114+Garden+St+Santa+Barbara+CA)
stop belongs to the downtown grid. Berkeley's
[Dwight Way](https://www.google.com/maps/search/?api=1&query=2506+Dwight+Way+Berkeley+CA)
stop and Evans Hall are on the continuous East Bay grid. The older Berkeley
campus walk remains a separate Atlas destination.

## Southern California beaches

Santa Monica and Venice use one grid with eight regions. The Laguna Beach grid
has six regions from Crescent Bay to South Laguna. Both use USGS imagery.
The build used OpenStreetMap extracts from Overpass and
[Geofabrik Southern California](https://download.geofabrik.de/north-america/us/california/socal.html).
After fetching and building, run `node splitRegions.mjs santaMonica lagunaBeach`
from this directory. The old pier, Main Beach and Venice attraction models are
reused on the city terrain. The deck and stair profiles, park planting, stalls
and building appearances are interpretations. References include the
[county path map](https://beaches.lacounty.gov/la-county-beach-bike-path/),
[Crescent Bay](https://www.lagunabeachcity.net/Home/Components/FacilityDirectory/FacilityDirectory/30/31),
[Heisler Park](https://www.lagunabeachcity.net/Home/Components/FacilityDirectory/FacilityDirectory/132/31),
[La Tour](https://www.visitlagunabeach.com/stories/lagunas-hidden-history-the-victoria-beach-pirate-tower)
and [Thousand Steps](https://www.lagunabeachcity.net/Home/Components/FacilityDirectory/FacilityDirectory/186/).

## Carmel and Big Sur

These seven sections use a common projection and 6 m terrain grid. The inland
sections need extra height range for the Santa Lucia Mountains. Imagery uses
smaller tiles in rural areas. Rebuild the shared edge data after changing any
height grid or section boundary.

```bash
set -- carmel carmelValley santaLucia bixby pointSur bigSur mcWay
venv/bin/python fetch.py "$@"
venv/bin/python build.py "$@"
node splitRegions.mjs "$@"
node coastEdges.mjs centralCoast
```

The initial build used the Geofabrik Northern California OpenStreetMap extract
and USGS 3DEP 1/3 arc-second elevation data. When using a local extract, keep
whole ways crossing tile boundaries. Run the coast tests to catch gaps in
Highway 1, Carmel Valley Road and Rancho San Carlos Road. Building details and
tree species are approximations. Virtual paths include private land.

## Chicago

Seven sections share one projection, from Hyde Park to Evanston. Their hooks are all in `cities/chicagoland.py`; the
files named after each section only import them.

```bash
set -- chicago hydePark nearSouth lincolnPark uptown rogersPark evanston
venv/bin/python fetch.py "$@"
venv/bin/python build.py "$@"
node coastEdges.mjs chicago
node skyline.mjs
```

Run `coastEdges.mjs` after changing a height grid or a section boundary, and `skyline.mjs` after changing any buildings.
Lake Michigan is 176 m above sea level, so heights are measured from the lake. The hooks also remove haze from the
aerial photos, correct a height tagged in feet, lower mapped canopies, and set towers back 20 cm from a podium they
overlap so that shared walls do not flicker.
