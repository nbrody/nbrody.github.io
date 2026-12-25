/** Santa Cruz, California: the city's character on top of the shared city engine. See SOURCES.md. */
import { styles, makeBuilding } from './look.js';
import * as boardwalk from './landmarks/boardwalk.js';
import * as downtown from './landmarks/downtown.js';
import * as harbor from './landmarks/harbor.js';
import * as campus from './landmarks/campus.js';
import { prepareWharf } from './landmarks/wharf.js';
import { prepareCoast } from './landmarks/coast.js';
import * as capitola from './landmarks/capitola.js';
import * as shadowbrook from './landmarks/shadowbrook.js';
import * as eastCliff from './landmarks/eastCliff.js';
import { prepareCapitolaWharf } from './landmarks/capitolaWharf.js';
import { prepareTrestle } from './landmarks/trestle.js';
import * as crepePlace from './landmarks/crepePlace.js';
import * as catalyst from './landmarks/catalyst.js';
import * as lighthouse from './landmarks/lighthouseLife.js';
import * as moesAlley from './landmarks/moesAlley.js';
import * as woodhouse from './landmarks/woodhouse.js';
import * as mchenry from './landmarks/mchenry.js';
import { Details, driveways, prepareDetails } from './details.js';
import { materials } from './kit.js';
import { places } from './places.js';
import { regions } from './regions.js';
import { clearEntrances } from './landmarks/addresses.js';
import { gardenDecals } from './landmarks/errett.js';
import { landmarks } from './landmarks/index.js';

/** Places one can enter; each levels its ground, keeps parked cars out and owns a sound. */
const VENUES = [catalyst, moesAlley, woodhouse, lighthouse, mchenry];

export default {
    id: 'santaCruz', regions, styles, building: makeBuilding(), landmarks, places,
    prepare(world, doc) { world.looks = { ...boardwalk.LOOKS, ...downtown.LOOKS, ...harbor.LOOKS, ...campus.LOOKS, ...capitola.LOOKS, ...shadowbrook.LOOKS, ...eastCliff.LOOKS, ...crepePlace.LOOKS }; const TOPS = { ...boardwalk.TOPS, ...downtown.TOPS }; for (const b of doc.buildings) if (TOPS[b.i]) b.t = TOPS[b.i]; prepareWharf(world, doc); prepareCoast(world, doc); prepareCapitolaWharf(world, doc); prepareTrestle(world, doc); shadowbrook.prepareShadowbrook(world, doc); crepePlace.prepareCrepePlace(world); for (const v of VENUES) v.prepare(world, doc); prepareDetails(world, doc); },
    plant(T, world, region) {
        T = clearEntrances(T);
        // Apply each venue's clearing only to its own trees. The garden adds new trees.
        if (!region) return VENUES.reduce((t, v) => v.plant(t, world), crepePlace.plantGarden(T, world));
        switch (region) {
            case 'campus': return mchenry.plant(T, world);
            case 'downtown': return woodhouse.plant(catalyst.plant(T, world), world);
            case 'liveOak': return moesAlley.plant(T, world);
            case 'westCliff': return lighthouse.plant(T, world);
            case 'midtownHarbor': return crepePlace.plantGarden(T, world);
            default: return T;
        }
    },
    keepClear: (x, z) => crepePlace.inGarden(x, z) || VENUES.some(v => v.clear(x, z)), dispose() { for (const v of [crepePlace, ...VENUES]) v.sound.dispose(); },
    decals: world => [...driveways(world), ...mchenry.decals(), ...gardenDecals()],
    ready(world) { const d = new Details(world, world.scMaterials ||= materials()); world.landmarks.add(d.group); world.updaters.push((dt, t, eye) => d.update(eye)); },
    // A clear afternoon with the marine layer waiting on the horizon.
    sky: { azimuth: 222, elevation: 44, sun: '#fff0d6', sunPower: 3.1, skyLight: '#c9d8e4', zenith: '#3f7fbf', horizon: '#c9dce6', haze: '#dfe6e6', ground: '#9a907a', ambient: 1.95, clouds: .16, fog: [2200, 21000] },
    water: { deep: '#1d4b5a', shallow: '#4c8f88', foam: 1.05, surf: 1.15, wave: 1, lake: '#4d5f4e', lakeWave: .3 },
    paint: { sidewalk: 1.9, walk: 'concrete', colors: { sand: '#d8c7a0', concrete: '#b0aba0', asphalt: '#5a5b5e' }, path: 'dirt', footway: 'concrete', center: 'yellow', plaza: 'pavers', walkStreets: { 'Pacific Avenue': { walk: 'pavers', width: 4.2 }, 'Cooper Street': { walk: 'pavers', width: 3.4 } }, areasById: { r7063039: { pattern: 'concrete', alpha: .95 } } },
    streets: { lamp: { kind: 'cobra', height: 8.2, color: '#6f7472' }, lamps: { avenue: { kind: 'globe', height: 4.4, color: '#2f4a42' } }, lampFor: r => /^(Pacific Avenue|Cooper Street|Front Street|Church Street|Locust Street|Walnut Avenue|Lincoln Street|Beach Street)$/.test(r.n || '') ? 'avenue' : 'street', lampSpacing: 52, lampStreets: /^(primary|secondary|tertiary)$/, parked: .42, traffic: 44, people: 48 },
    structures: { deck: '#74726c', side: '#b3aea2', rail: '#868b89', pier: '#8d7a62', pile: '#5b4d40', wall: '#a8a090', fence: '#94836a', hedge: '#4d6337' },
    trees: { redwood: { leaf: '#466638', dark: '#26401f', bark: '#6b5244' }, cypress: { leaf: '#46603a', dark: '#2b3f24' }, oak: { leaf: '#56683a', dark: '#35472a' } }
};
