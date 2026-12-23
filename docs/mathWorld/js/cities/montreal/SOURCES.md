# Montréal: what the models are based on

Everything ordinary (terrain, building outlines and heights, streets, trees, water, shop names) comes from the shared city pipeline in `devTools/geodata`: OpenStreetMap outlines and tags, and airborne lidar for the ground, roofs and tree crowns. This file covers what was added by hand. Shapes were modeled from general knowledge of the buildings and fitted to the mapped outlines and lidar heights. No photographs, drawings or logos were copied. Everything is generated geometry and canvas textures.

"Measured" below means taken from the map outline or lidar. "Estimated" means judged by eye.

## Data corrections (`devTools/geodata/cities/montreal.py`)
- Terrain under the Oratory's terrace and stairs is lowered so the ground does not poke through the model.
- Trees: heights that were really facades, cranes or bridge steel are removed; species are guessed by block and place, not surveyed; clearings are cut around the mountain cross, the Cartier monument, the belvedere and the Oratory's stairs.
- Road ways of the Jacques Cartier Bridge are replaced by the modeled deck.

## Landmarks
| Landmark | Measured | Estimated |
| --- | --- | --- |
| Notre-Dame Basilica | outline, tower height, nave ridge | openings, niches, buttress count, ornament |
| Maisonneuve monument | position | all figures (simple standing shapes) |
| Bank of Montreal, New York Life | outline, height | column and window spacing; the red stone of New York Life is evened out |
| City Hall | outline, eaves, tower top | roof pavilions, dormers, clock stage |
| Nelson's Column, Vauquelin | position | reliefs left plain |
| Bonsecours Market, Bon-Secours chapel | outline, dome and roof heights | portico details, statues |
| Clock Tower, Grande Roue | position, height | wheel spokes, supports and turning speed |
| Grain silo no. 5, Bota Bota, Pointe-à-Callière | outline, height | machinery, galleries, ship fittings |
| Farine Five Roses sign | position | letter shapes; plain lettering, not the real neon type |
| Jacques Cartier Bridge | centerline and deck profile | truss layout, pier shapes, finials left out |
| Marie-Reine-du-Monde | outline, dome height | statues are generic figures |
| Windsor Station | outline, wing heights | tower crown, arch count |
| Christ Church, Sun Life | outline, spire and roof heights | tracery; the Sun Life walls keep their mapped setbacks |
| Mountain cross, chalet, belvedere wall | position, height, line of the wall | chalet woodwork; no paintings inside |
| Cartier monument, Oratory | position, main heights | figures; the pilgrims' stairs are simplified |
| Roddick Gates, Arts Building | outline, height | clock faces, moldings |
| Chinatown gates | position | brackets, colors, no inscriptions |
| Palais des congrès | outline | order of the colored panes |
| L'Anneau | position, 30 m diameter | hung slightly in front of its real place, because the mapped gap is narrower than the ring |
| Habitat 67 | stacks of boxes from the lidar roof grid | windows, garden walls |
| Biosphère | sphere size and position | bar pattern is a standard geodesic division; the exhibition platforms inside are sketched |
| Olympic Stadium | position, tower height | a distant silhouette outside the walkable map |
| Carré Saint-Louis fountain | basin size and position | bowls and figures |
| La Joute | basin size and position | the bronze figures are free sketches, not copies of Riopelle's work |
| 49 church steeples | position and height from lidar | belfry and spire shapes follow a few patterns |

## Citywide look
- Neighborhood zones (`zones.js`) set the mix of graystone, brick, precast and glass. Colors are typical, not per building, except for the towers listed in `overrides.js` and the painted houses near Carré Saint-Louis, whose colors are invented.
- Outside stairs, balconies, doors and cornices (`plexes.js`) are placed by rule on row houses with a front yard. They follow the common patterns but do not record which house has which stair.
- Fences follow the map; the picket and mesh patterns are generic.
- Season and light: a clear early-autumn afternoon, with some maples already turned.

## Facts in the information cards
Checked by web search in December 2026: Place Ville Marie and its beacon and L'Anneau (Wikipedia, mtl.org, Global News), Jacques Cartier Bridge dates (jacquescartierchamplain.ca), La Joute (Wikipedia, macm.org), Square Saint-Louis and its fountain (spacing.ca, artpublicmontreal.ca), outside stairs (Atlas Obscura, Bloomberg, montreal.ca), Farine Five Roses (farinefiveroses.ca, montreal.ca). Sources disagree on when the Five Roses wording changed and on the exact year La Joute moved, so the cards stay general. The other cards were written from general knowledge and not checked again one by one.
