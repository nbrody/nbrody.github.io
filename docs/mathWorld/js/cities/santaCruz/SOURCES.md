# Santa Cruz: what the city is based on

**Everywhere.** Terrain, footprints, heights, streets, trees, fences, docks, courts and ride tracks come from the shared
city data: OpenStreetMap (© OpenStreetMap contributors, ODbL) and public lidar, elevation and aerial imagery (see
`devTools/geodata/README.md`). Models stand on the mapped footprint at the mapped angle. Colors and roof shapes were read
from the aerial imagery and from descriptions. No photograph or logo was copied; all lettering is drawn in generic fonts.

**Ordinary buildings** (`look.js`). Style follows building tags, size, height, measured roof color and the mapped
neighborhood outline (Capitola Village, Beach Hill, Beach Flats, Seabright, Westside, downtown, campus, industrial Westside, mobile home
parks). Which particular house is a Victorian, a bungalow or a ranch house is a weighted guess, except for the buildings
listed in `KNOWN` and in the `LOOKS` of the landmark files. Porches, front doors, garage doors, driveways, yards and utility poles (`details.js`) are plausible,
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
| Palomar, Del Mar, Octagon, Cooper House, St. George, Rittenhouse | Footprints, imagery, histories [9][10][11][12] | Ornament, marquee text, tower setbacks; Palomar and Rittenhouse heights were raised because the measured roof missed them |
| Civic Auditorium, City Hall | Footprints and roof imagery | Facade composition |
| Holy Cross Church, granite arch | Footprint; 1889, white painted brick, tall spire [13] | Window tracery; spire about 45 m to match the 149 ft record |
| Mission replica and plaza | Footprint; half-size copy of 1931 [14] | Bell tower details, fountain |
| Railroad bridge | Mapped line; plate girder and two 120 ft through trusses of 1905 [15] | Member sizes, pier shapes |
| Harbor | Mapped docks and breakwaters; Walton Lighthouse height and color [16][17] | Which boats lie in which slip; armor stones are scattered by rule |
| Foot of campus | Footprints; Barn Theater converted in 1968 [18] | Entrance sign, siding color |
| Beach | Mapped courts and lifeguard towers | Tower model, people and towels |
| The Crepe Place | Mapped footprint; two-story Victorian, green awning, storefront and tin policeman from press photographs [28][29]; history [30] | Side walls, upstairs bays, rear wing, windows |
| Its garden on a Grateful Sunday | Outline, path and trees from the aerial imagery; stage in the back corner with its metal roof, plank wall, planters and salvaged letters, garden bar, wooden Buddha, bottle pergola, water, totem and bronze [28][29]; the event [31][32] | Where each thing stands inside the garden, the side entrance by the alley, the gate, tables, planting, shapes of totem and bronze. Musicians and crowd are invented figures, not portraits, and their instruments are assumed. The music is original, computed by `jam.js`; no recording or existing song is used |
| The Catalyst | Footprint; bowling alley until 1976, main room for about 800, Atrium for about 350 [33][34] | Front, lettering, rooms, stage and lights |
| Moe's Alley and its Yard | Footprint; opened 1992, stage of 14 by 20 ft, outdoor stage of 2021 [35][36] | Front, rooms, position of bar and stages, gazebo |
| Woodhouse | Footprint and deck; patio with a stage, opened 2020 [37][38] | Fence, turf stage, tables, bar and tanks |
| The shows, and the afternoon at Lighthouse Point | Nothing real: players and guests are invented, all tunes are original and computed in the browser (`jam.js`). No source was found for musicians at the Point | Everything |
| Footpath at Lighthouse Point | Mapped line, slid inland by up to 4 m where it ran over the measured cliff edge | Position along the brink |
| Capitola trestle | Mapped line; span types and the 150 ft wrought iron deck truss [19][20] | Panel layout, member sizes, spacing of the timber bents |
| Capitola Wharf | Mapped outline, widened to the 36 ft of the 2024 rebuild; 855 ft [21] | Piles, railings, benches, hoist |
| Venetian Court | Mapped rows, 1924-25 [22][23] | Division of the rows into houses, colors, doors and balconies |
| Six Sisters | Three mapped double footprints [24] | Facades, colors, fence |
| Shadowbrook | Footprints, green roofs and cable car line from map and imagery [25] | Car, stations, speed |
| Rispin Mansion | Imagery and lidar, 1921 [26] | Outline and floors: the roof is half hidden by trees |
| East Cliff Drive, Pleasure Point, the Hook | Lidar bluffs, mapped paths and stairs [27] | Rail design, surfers |
| Corcoran Lagoon | Open water traced from the 2024 imagery (the map tags it as marsh); two masts seen in it | Mast height and paint |

Known differences: the hotel under construction on Beach Street is missing (the survey shows a bare lot),
and most public sculptures downtown are not modeled.

## McHenry Library and the walk from Lot 101

Files: `mchenry/` (plan, shell, rooms, path, elevator, pictures) and `landmarks/mchenry.js`. `mchenry/plan.js` holds the building's own coordinates (u along the entrance front, v into the building).

- From data: footprint, path and both footbridges (OpenStreetMap), roof height, ravine and ground (USGS lidar).
- From the department and library pages [39-44]: the main floor is the second; elevator "North Elevator - Mathematics Offices" to the left of the doors; 4111 on the corner of the two main halls; 4130 has chalkboards and a projector; tea in 4161 across the hall; the art show "Math in McHenry" (December 2026).
- Architects and dates [45-47]; Dead Central and the Grateful Dead Archive [48-54].
- Our own: everything not listed above, in particular the inside of the rooms, seat counts, where the cases stand, and 4167, which has no public description. Posters, pictures, papers and people are invented; the pictures are computed in `mchenry/art.js`.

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
19. https://www.santacruztrains.com/2018/01/bridges-soquel-creek.html
20. https://www.cityofcapitola.org (trestle questions and answers)
21. https://www.santacruz.org (reopening of the Capitola Wharf)
22. https://en.wikipedia.org/wiki/Venetian_Court
23. https://www.capitolavenetian.com/history
24. https://noehill.com (Six Sisters, Capitola)
25. https://www.shadowbrook-capitola.com/about
26. https://en.wikipedia.org/wiki/Rispin_Mansion
27. https://en.wikipedia.org/wiki/Pleasure_Point,_California
28. https://www.yahoo.com/lifestyle/articles/sf-theater-moguls-took-chance-120000072.html (SFGATE, April 2026)
29. https://www.goodtimes.sc/crepe-place-spirit-of-santa-cruz-remodels/ (March 2025)
30. https://crepeplace.squarespace.com/history
31. https://www.thecrepeplace.com/shows-list/3psamk86a3dc368nafxpc57ceypg2r
32. https://matthartlemusic.com
33. https://en.wikipedia.org/wiki/The_Catalyst_(nightclub)
34. https://lookout.co/the-iconic-catalyst-club-a-must-visit-for-music-aficionados-in-santa-cruz
35. https://moesalley.com/venue-info/
36. https://www.goodtimes.sc/?p=47336
37. https://lookout.co/santa-cruz-city-council-unanimously-backs-live-music-at-woodhouse-brewing/story
38. https://ediblemontereybay.com/?p=22723
39. https://sites.google.com/ucsc.edu/math-visitor-guide/day-of-your-talk
40. https://sites.google.com/ucsc.edu/math-visitor-guide/campus-map-directions
41. https://math.ucsc.edu/about/contact-visitor-info/
42. https://news.ucsc.edu/2026/12/seeing-beauty-in-math
43. https://guides.library.ucsc.edu/mchenry-library/directions
44. https://digitalcollections.library.ucsc.edu/Documents/Detail/mchenry-library-north-entrance/34800
45. https://bora.co/project/mchenry-library-expansion-and-renovation/
46. https://pcad.lib.washington.edu/building/17866
47. https://news.ucsc.edu/2008/04/mchenry-library-moves-its-way-into-the-21st-century/
48. https://library.ucsc.edu/node/3416
49. https://news.ucsc.edu/2012/05/brittingham-dead-central/
50. https://news.ucsc.edu/2012/06/dead-opening/
51. https://news.ucsc.edu/2013/06/dead-second-exhibit/
52. https://news.ucsc.edu/2018/06/grateful-library-exhibit/
53. https://guides.library.ucsc.edu/gratefuldeadarchive/exhibits
54. https://en.wikipedia.org/wiki/Grateful_Dead_Archive

## Walk-in addresses

These are original models. Listing views can show neighboring buildings,
older paint or only part of a frontage. The door positions are gameplay
choices and all interiors are imagined. No listing photos ship with the game.

- [129 Prospect Ct](https://www.trulia.com/home/129-prospect-ct-santa-cruz-ca-95065-240364054) uses the balcony visible in the street view and blue siding specified by the site owner.
- [751 Prospect Heights](https://www.redfin.com/CA/Santa-Cruz/751-Prospect-Hts-95065/home/2172333) uses the split façade, shutters, garage and stair approach in the listing view. [Zillow](https://www.zillow.com/homedetails/751-Prospect-Hts-Santa-Cruz-CA-95065/16109744_zpid/) mentions a large deck and a three-car carport. Their placement is approximate.
- [150 Clay St](https://www.zillow.com/b/150-clay-st-santa-cruz-ca-9rB2Pv/) uses the small gabled unit pictured in the building listing.
- [1751 30th Ave](https://www.redfin.com/CA/Santa-Cruz/1751-30th-Ave-95062/home/2264135) and [217 First Ave](https://www.redfin.com/CA/Santa-Cruz/217-1st-Ave-95062/home/2183993) use the visible garage openings, white balconies and planting.
- [120 Phelan Ct](https://www.redfin.com/CA/Santa-Cruz/120-Phelan-Ct-95060/home/52342506), [230 Poplar Ave](https://www.redfin.com/CA/Santa-Cruz/230-Poplar-Ave-95062/home/2176214) and [727 Almar Ave](https://www.redfin.com/CA/Santa-Cruz/727-Almar-Ave-95060/home/2139422) use the visible roofs, siding and porch details.
- 375 Coral St follows the mapped long industrial footprint. The loading bays, colors and trim are illustrative.
