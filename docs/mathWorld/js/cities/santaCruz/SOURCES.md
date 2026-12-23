# Santa Cruz: what the city is based on

**Everywhere.** Terrain, footprints, heights, streets, trees, fences, docks, courts and ride tracks come from the shared
city data: OpenStreetMap (© OpenStreetMap contributors, ODbL) and public lidar, elevation and aerial imagery (see
`devTools/geodata/README.md`). Models stand on the mapped footprint at the mapped angle. Colors and roof shapes were read
from the aerial imagery and from descriptions. No photograph or logo was copied; all lettering is drawn in generic fonts.

**Ordinary buildings** (`look.js`). Style follows building tags, size, height, measured roof color and the mapped
neighborhood outline (Beach Hill, Beach Flats, Seabright, Westside, downtown, campus, industrial Westside, mobile home
parks). Which particular house is a Victorian, a bungalow or a ranch house is a weighted guess, except for the buildings
listed in `KNOWN`. Porches, front doors, garage doors, driveways, yards and utility poles (`details.js`) are plausible,
not surveyed. Mapped fences are real in position; their material is assumed.

**Trees** (`devTools/geodata/cities/santaCruz.py`). Positions and heights are measured. Species are assigned from land
cover, height, slope and place (redwood and Douglas fir in the upper campus and canyons, oak on slopes, cypress and pine
along West Cliff, eucalyptus at Natural Bridges, Arana Gulch and Neary Lagoon, palms near the beach) unless the map names one.

| Landmark | Based on | Approximate |
|---|---|---|
| Giant Dipper | Mapped track line; length, 70 ft height, opening date, designers [1][2] | Heights of the hills after the first drop, direction of travel, bracing pattern, train details |
| Looff Carousel, Casino, Neptune's Kingdom, arcade strip | Footprints, imagery, histories [2][3] | Arcade rhythm, interiors, shop names |
| Double Shot, Sky Glider, Logger's Revenge, Undertow, smaller rides | Mapped tracks and points; 125 ft tower [3] | Flume, Undertow and children's coaster heights; ride decoration |
| Municipal Wharf | Mapped outline after the December 2024 storm; pile count and deck height [4] | Fronts and names of the shops, sea lion openings to within a few meters, pile grid |
| Mark Abbott Memorial Lighthouse | Footprint; history and dimensions [5][6] | Window layout, brick color, planting |
| West Cliff Drive, Steamer Lane, Seal Rock | Lidar bluffs, mapped paths, stairs and fences | Rail design; surfers and sea lions are illustrations |
| To Honor Surfing | Mapped point; 18 ft overall, bronze, 1992 [7] | Figure is a simplified reading of the pose |
| Natural Bridges | Rock outline from imagery; history of the arches [8] | Shape of the opening and of the fallen blocks |
| Town Clock | Mapped footprint; brick arches with the 1873 clock stage [9] | Heights and moldings; the clock shows a fixed time |
| Palomar, Del Mar, Catalyst, Octagon, Cooper House, St. George, Rittenhouse | Footprints, imagery, histories [9][10][11][12] | Ornament, marquee text, tower setbacks; Palomar and Rittenhouse heights were raised because the measured roof missed them |
| Civic Auditorium, City Hall | Footprints and roof imagery | Facade composition |
| Holy Cross Church, granite arch | Footprint; 1889, white painted brick, tall spire [13] | Window tracery; spire about 45 m to match the 149 ft record |
| Mission replica and plaza | Footprint; half-size copy of 1931 [14] | Bell tower details, fountain |
| Railroad bridge | Mapped line; plate girder and two 120 ft through trusses of 1905 [15] | Member sizes, pier shapes |
| Harbor | Mapped docks and breakwaters; Walton Lighthouse height and color [16][17] | Which boats lie in which slip; armor stones are scattered by rule |
| Foot of campus | Footprints; Barn Theater converted in 1968 [18] | Entrance sign, siding color |
| Beach | Mapped courts and lifeguard towers | Tower model, people and towels |

Known differences: the hotel under construction on Beach Street is missing (the survey shows a bare lot), McHenry Library
in the city is only a plain building (its detailed scene is separate), and most public sculptures downtown are not modeled.

## References
1. https://en.wikipedia.org/wiki/Giant_Dipper
2. https://en.wikipedia.org/wiki/Santa_Cruz_Looff_Carousel_and_Roller_Coaster
3. https://en.wikipedia.org/wiki/Santa_Cruz_Beach_Boardwalk
4. https://en.wikipedia.org/wiki/Santa_Cruz_Wharf
5. https://www.history.uscg.mil (Santa Cruz Lighthouse)
6. https://history.santacruzpl.org
7. https://www.roadsideamerica.com/story/28728
8. https://www.parks.ca.gov (Natural Bridges State Beach brochure)
9. https://history.santacruzpl.org (Town Clock, Cooper House, Pacific Avenue)
10. https://cinematreasures.org/theaters/324
11. https://pcad.lib.washington.edu/building/17602 and https://www.santacruz.courts.ca.gov/history-santa-cruz-superior-court
12. https://en.wikipedia.org/wiki/The_Catalyst_(nightclub) and https://lookout.co
13. https://www.santacruzca.gov (Mission Hill Historic District)
14. https://www.parks.ca.gov (Santa Cruz Mission State Historic Park brochure)
15. https://www.santacruztrains.com/2020/12/bridges-san-lorenzo-river-mouth.html
16. https://en.wikipedia.org/wiki/Santa_Cruz_Breakwater_Light and https://www.lighthousefriends.com/light.asp?id=836
17. https://santacruzharbor.specialdistrict.org/about-the-harbor
18. https://limeworks.ucsc.edu and https://ppd.ucsc.edu/node/105
