/** CityWorld configuration for Santa Barbara. See SOURCES.md for what each part is based on. */
import { santaBarbara as regions } from '../districts.js';
import { sky, water, paint, structures } from './climate.js';
import { styles, building } from './looks.js';
import trees from './trees.js';
import { tileCopings } from './details.js';
import { channelIslands } from './channelIslands.js';
import { decals } from './decals.js';
import { forgetMaterials } from './kit.js';
import { mission } from './landmarks/mission.js';
import { courthouse } from './landmarks/courthouse.js';
import { wharf, dolphins, claimWharf, DECK, WHARF } from './landmarks/wharf.js';
import { harbor, breakwater, nets, chromaticGate } from './landmarks/harbor.js';
import { arlington, granada, lobero } from './landmarks/theatres.js';
import { museumOfArt, library, cityHall, casaDeLaGuerra, presidio, station } from './landmarks/civic.js';
import { sorrows, trinity } from './landmarks/churches.js';
import { chalkArt } from './chalkArt.js';
import { places } from './places.js';
import { figTree } from './landmarks/figTree.js';

/** Marina docks float; the harbor's few fixed piers stand a little above high tide. */
const FIXED = { [WHARF]: DECK, w803261245: 3.2, w52135881: 2.6, w803261263: 3.2, w803261262: 3.2 };

import { santaBarbara as homes } from '../addresses.js';
import { addressModels, clearPaths } from '../santaCruz/landmarks/addresses.js';

export default {
    plant: trees => clearPaths(trees,homes),
    regions,
    id: 'santaBarbara', sky, water, structures, pierHeight: a => FIXED[a.i] ?? .6, styles, building, trees, decals,
    paint: { ...paint, walkStreets: { 'State Street': { walk: 'brick', width: 3.8 } } },
    streets: { lamp: { kind: 'lantern', height: 3.7, color: '#26302c' }, lampSpacing: 34, parked: .5, traffic: 48, people: 60 },
    landmarks: [...addressModels(homes,regions), mission, courthouse, wharf, dolphins, harbor, breakwater, nets, chromaticGate, arlington, granada, lobero, museumOfArt, library, cityHall, casaDeLaGuerra, presidio, station, sorrows, trinity, figTree, chalkArt],
    places,
    prepare: claimWharf,
    buildingDetails: tileCopings, ready: channelIslands,
    dispose() { forgetMaterials(); },
};
