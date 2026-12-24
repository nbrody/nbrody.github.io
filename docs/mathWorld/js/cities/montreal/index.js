/** Montréal: one continuous city between Westmount, the Plateau, the river and Île Sainte-Hélène, on a clear early-autumn afternoon. */
import { montreal as regions } from '../districts.js';
import styles from './styles.js';
import trees from './trees.js';
import { Fronts } from './fronts.js';
import { zoneOf } from './zones.js';
import { makeFacades } from './facades.js';
import { Plexes } from './plexes.js';
import { takeFences, buildFences } from './fences.js';
import places from './places.js';
import landmarks from './landmarks/index.js';

/** The old city and the port keep their lanterns, even on main streets. */
const oldTown = road => /^(old|port)$/.test(zoneOf(road.p[0], road.p[1]));

let look = null, plexes = null, fences = [];
export default {
    regions,
    id: 'montreal',
    sky: { azimuth: 240, elevation: 33, sun: '#ffe6bd', sunPower: 3.5, zenith: '#2c66b0', horizon: '#bcd3e4', haze: '#d3dde2', skyLight: '#bccfe2', ground: '#84796a', ambient: 1.7, clouds: .3, fog: [2200, 30000] },
    water: { deep: '#2f4a4c', shallow: '#55706a', surf: 0, foam: 0, wave: .5 },
    paint: { sidewalk: 2.1, walk: 'concrete', plaza: 'pavers', footway: 'concrete', colors: { concrete: '#aba79e', cobble: '#7d7a76', pavers: '#a29b91', asphalt: '#57585c' }, center: 'yellow', doubleCenter: false, cyclewayColor: '#55565a' },
    streets: { lamp: { kind: 'lantern', height: 3.6, color: '#2c3230' }, lamps: { cobra: { kind: 'cobra', height: 8.5, color: '#7b8280' } }, lampFor: road => /^(primary|secondary|trunk)/.test(road.c) && !oldTown(road) ? 'cobra' : 'street', stop: 'ARRÊT', parked: .62, traffic: 46 },
    styles, trees,
    prepare(world, doc) { fences = takeFences(doc); look = makeFacades(world.fronts = new Fronts(world, doc)); },
    building: (b, r, world) => look(b, r, world),
    structures: { wall: '#8d8a82', retaining_wall: '#8d8a82', hedge: '#4a6234' },
    landmarks,
    places,
    ready(world) {
        plexes = world.plexes = new Plexes(world, world.fronts); world.root.add(plexes.group);
        const rails = buildFences(world, fences); world.root.add(rails.group);
        world.updaters.push((dt, time, eye) => { plexes.update(eye); rails.update(eye); });
    },
    dispose() { plexes?.dispose(); look = plexes = null; fences = []; }
};
