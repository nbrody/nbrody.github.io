/** Chicago's lakefront from Hyde Park to Evanston on a clear June afternoon, as seven joined city maps.
 * Streets, footprints, heights, terrain and trees are mapped; see SOURCES.md for what is modeled or guessed. */
import { lookFor, stylesFor } from './looks.js';
import landmarks from './landmarks/index.js';
import rails from './landmarks/rails.js';
import skyline from './landmarks/skyline.js';
import places from './places.js';

const PLACE = { chicago: 'loop', lincolnPark: 'north', uptown: 'north', rogersPark: 'north', evanston: 'leafy', nearSouth: 'south', hydePark: 'south' };
const GRID = ['Van Buren Street', 'Jackson Boulevard', 'Adams Street', 'Monroe Street', 'Madison Street', 'Washington Street', 'Randolph Street', 'Lake Street'];
const WALKS = Object.fromEntries([['North Michigan Avenue', 6], ['South Michigan Avenue', 6], ['North State Street', 5], ['South State Street', 5], ['West Wacker Drive', 4.5], ['East Wacker Drive', 4.5], ['North Wabash Avenue', 4.2], ['South Wabash Avenue', 4.2],
    ...GRID.flatMap(n => [['West ' + n, 4.5], ['East ' + n, 4.5]]), ...['Wells Street', 'LaSalle Street', 'Dearborn Street', 'Franklin Street', 'Clark Street'].map(n => ['South ' + n, 4])].map(([n, width]) => [n, { width }]));

export function config(id) {
    const place = PLACE[id], loop = place === 'loop';
    return {
        id, landmarks: [...landmarks[id] || [], rails, skyline], places: places[id] || [], styles: stylesFor(place), building: lookFor(place),
        credit: 'Map data © OpenStreetMap contributors (ODbL) and Overture Maps Foundation. Elevation: USGS 3DEP lidar. Imagery: USDA NAIP 2025. Tree heights: Meta and WRI.',
        sky: { azimuth: 222, elevation: 50, sun: '#fff0d6', sunPower: 3.3, zenith: '#2a68b4', horizon: '#bdd7e8', haze: '#d2e0e6', skyLight: '#bfd3e6', ground: '#87847a', ambient: 1.75, clouds: .34, fog: [2600, 34000] },
        water: { deep: '#1f5a78', shallow: '#4f9aa0', lake: '#345c50', lakeWave: .3, surf: .35, foam: .5, wave: .7 },
        paint: { sidewalk: loop ? 2.6 : 2, walk: 'concrete', footway: 'concrete', plaza: 'pavers', colors: { concrete: '#b3aea4', asphalt: '#5e5c59', pavers: '#aaa297', gravel: '#c2a588', sand: '#dccaa4' }, crosswalkStyle: 'bars', walkStreets: WALKS },
        streets: { lamp: { kind: 'lantern', height: 4.4, color: '#2e3431' }, lamps: { cobra: { kind: 'cobra', height: 9, color: '#7f8583' } }, lampFor: r => /^(trunk|motorway|primary)/.test(r.c) ? 'cobra' : 'street', lampSpacing: 34, parked: loop ? .4 : .55, traffic: loop ? 60 : 36, people: loop ? 90 : 45,
            parkedOn: r => /Lake Shore|Wacker|Michigan|Columbus/.test(r.n || '') ? 0 : loop && /State|LaSalle|Wabash|Wells/.test(r.n || '') ? .25 : undefined },
        structures: { deck: '#6b6965', side: '#70463c', rail: '#6d4a40', wall: '#a9a294', fences: 'open' },
        pierHeight: () => 1.9
    };
}
