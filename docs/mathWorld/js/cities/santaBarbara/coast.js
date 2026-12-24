import { sky, water, paint, structures } from './climate.js';
import { styles, building } from './looks.js';
import trees from './trees.js';
import { tileCopings } from './details.js';
import { channelIslands } from './channelIslands.js';

// Separate terrain grids keep the eastern and western ends of the coast
// independent of the downtown height field and street network.
export function coast(id, regions, neighborhood) {
    return {
        id, regions, sky, water, paint, structures, styles, trees,
        credit: 'Map data © OpenStreetMap contributors (ODbL) and Overture Maps Foundation. Elevation and imagery: USGS. Tree heights: Meta and WRI.',
        building, neighborhood,
        streets: { lamp: { kind: 'cobra', height: 7, color: '#626560' }, lampSpacing: 47, parked: .34, traffic: 24, people: 30 },
        buildingDetails: tileCopings, ready: channelIslands
    };
}
