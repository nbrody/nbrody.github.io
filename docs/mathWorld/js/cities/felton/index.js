/** CityWorld configuration for Felton, in the redwoods of the San Lorenzo Valley. See SOURCES.md. */
import { felton as regions } from '../districts.js';
import { styles, makeBuilding } from '../santaCruz/look.js';
import * as hall from './landmarks/musicHall.js';
import { buildBridge, prepareBridge, plantBridge, REPLACES as BRIDGE } from './landmarks/coveredBridge.js';
import { buildRiver } from './landmarks/river.js';
import { landmark } from '../santaCruz/landmark.js';
import { places } from './places.js';

export default {
    regions,
    id: 'felton', styles, building: makeBuilding(), places,
    landmarks: [{ ...landmark('Felton Music Hall', hall.REPLACES, hall.buildMusicHall), region: 'town' }, { ...landmark('Felton Covered Bridge', BRIDGE, buildBridge), region: 'town' }, landmark('San Lorenzo River', [], buildRiver)],
    prepare(world, doc) { doc.roads = doc.roads.filter(r => r.i !== 39933865); hall.prepare(world); prepareBridge(world); }, decals: () => hall.forecourt(),
    plant: T => plantBridge(hall.plant(T)), keepClear: hall.clear, dispose() { hall.sound.dispose(); },
    sky: { azimuth: 222, elevation: 47, sun: '#fff0d2', sunPower: 3.1, skyLight: '#c6d6e0', zenith: '#3b7bbd', horizon: '#c3d8e4', haze: '#d5e0e0', ground: '#7a7a5c', ambient: 1.9, clouds: .12, fog: [1500, 16000] },
    water: { deep: '#1f3d33', shallow: '#4c7264', foam: .3, wave: .5, lake: '#46583f', lakeWave: .35 },
    paint: { sidewalk: 1.6, walk: 'concrete', colors: { concrete: '#b0aba0', asphalt: '#5a5b5e' }, path: 'dirt', footway: 'concrete', center: 'yellow' },
    streets: { lamp: { kind: 'cobra', height: 8, color: '#6f7472' }, lampSpacing: 60, parked: .3, traffic: 16, people: 30 },
    structures: { deck: '#74726c', side: '#b3aea2', rail: '#868b89', pier: '#8d7a62', pile: '#5b4d40', wall: '#8f897b', fence: '#8a745a', hedge: '#4d6337' },
    trees: { redwood: { leaf: '#466638', dark: '#26401f', bark: '#6b5244' }, oak: { leaf: '#56683a', dark: '#35472a' } }
};
