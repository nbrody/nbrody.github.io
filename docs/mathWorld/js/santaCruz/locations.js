/**
 * Santa Cruz Locations
 * GPS coordinates and metadata for all Santa Cruz area locations
 */

import { cityLocations } from '../cities/index.js';

export const SANTA_CRUZ_LOCATIONS = {
    ucsc: {
        name: 'UC Santa Cruz',
        description: 'Redwood campus in the hills',
        lat: 36.9916,
        lon: -122.0583,
        type: 'campus',
        hasContent: false // group — drill down for specific buildings
    },

    mchenryLibrary: {
        name: 'McHenry Library',
        description: 'UC Santa Cruz main library - brutalist architecture',
        // Local scene datum aligns the library model to the OSM footprint.
        lat: 36.9954384,
        lon: -122.0588675,
        type: 'campus',
        hasContent: true
    },

    // Downtown, the boardwalk, the lighthouse and the coast stand in the real-data city.
    ...cityLocations('santaCruz')
};

// Get default starting location
export const DEFAULT_LOCATION = 'mchenryLibrary';

// Get all locations as array
export function getAllLocations() {
    return Object.entries(SANTA_CRUZ_LOCATIONS).map(([key, loc]) => ({
        id: key,
        ...loc
    }));
}

// Get locations with content only
export function getActiveLocations() {
    return getAllLocations().filter(loc => loc.hasContent);
}
