/** Playable destinations: one registration controls their region, content and arrival. */
import { UCSCCampus } from './santaCruz/index.js';
import { cityDestinations } from './cities/index.js';
import { UCBerkeleyCampus } from './berkeley/index.js';
import { TopangaCanyon, VeniceBeach } from './laBasin/index.js';
import { RedRockCrossing } from './sedona/index.js';
import { VegasStrip } from './vegas/index.js';
import { MillenniumPark } from './chicago/index.js';
import { MainBeach } from './laguna/index.js';
import { SanFranciscoWaterfront, SF_SPAWN } from './sanFrancisco/index.js';
import { StanfordQuad, STANFORD_SPAWN } from './paloAlto/index.js';
import { CanneryRow, MONTEREY_SPAWN } from './monterey/index.js';
import { CocoPointBeach, BARBUDA_SPAWN } from './barbuda/index.js';
import { ThreeSistersPark, CHILLICOTHE_SPAWN } from './chillicothe/index.js';
import { RussianRiverPark, RUSSIAN_RIVER_SPAWN } from './windsor/index.js';
import { PointDume, MALIBU_SPAWN } from './malibu/index.js';
import { SantaMonicaPier, SANTA_MONICA_SPAWN } from './santaMonica/index.js';
import { BoiseCampus, BOISE_SPAWN } from './boise/index.js';
import { IMSCampus, SINGAPORE_SPAWN } from './singapore/index.js';
import { SANTA_CRUZ_LOCATIONS } from './santaCruz/locations.js';
import { REGIONAL_LOCATIONS } from './regionalLocations.js';

export const DESTINATIONS = Object.freeze({
    boise: { region: 'boise', Content: BoiseCampus, spawn: BOISE_SPAWN },
    singapore: { region: 'singapore', Content: IMSCampus, spawn: SINGAPORE_SPAWN },
    russianRiver: { region: 'russianRiver', Content: RussianRiverPark, spawn: RUSSIAN_RIVER_SPAWN },
    malibu: { region: 'malibu', Content: PointDume, datumElevation: 0, spawn: MALIBU_SPAWN },
    santaMonica: { region: 'santaMonica', Content: SantaMonicaPier, datumElevation: 0, spawn: SANTA_MONICA_SPAWN },
    barbuda: { region: 'barbuda', Content: CocoPointBeach, datumElevation: 0, spawn: BARBUDA_SPAWN },
    chillicothe: { region: 'chillicothe', Content: ThreeSistersPark, spawn: CHILLICOTHE_SPAWN },
    chicago: { region: 'chicago', Content: MillenniumPark, spawn: { x: 0, z: 27, yaw: 0 } },
    laguna: { region: 'laguna', Content: MainBeach, datumElevation: 0, spawn: { x: 129.2, z: 160, yaw: Math.atan(.67) } },
    sanFrancisco: { region: 'bayArea', Content: SanFranciscoWaterfront, spawn: SF_SPAWN },
    stanford: { region: 'bayArea', Content: StanfordQuad, spawn: STANFORD_SPAWN },
    monterey: { region: 'santaCruz', Content: CanneryRow, datumElevation: 0, spawn: MONTEREY_SPAWN },
    vegas: { region: 'vegas', Content: VegasStrip, spawn: { x: 0, z: 0, yaw: -Math.PI / 2 } },
    // Santa Cruz itself remains a navigable regional view.
    santaCruz: { region: 'santaCruz', Content: null, spawn: { x: 0, z: -12 } },
    // The first campus level, kept because it is light enough for a headset. McHenry itself is in the real-data city.
    ucscCampus: { region: 'santaCruz', Content: UCSCCampus, spawn: { x: -1.5, z: 17, yaw: 0 } },
    berkeley: { region: 'bayArea', Content: UCBerkeleyCampus, spawn: { x: -11, z: 318, yaw: 0 } },
    topanga: { region: 'laBasin', Content: TopangaCanyon, spawn: { x: 0, z: 12, yaw: 0 } },
    venice: { region: 'laBasin', Content: VeniceBeach, spawn: { x: 3, z: 8, yaw: 0 } },
    sedona: { region: 'sedona', Content: RedRockCrossing, spawn: { x: 56, z: -268, yaw: 0 } },
    // Santa Cruz, Santa Barbara, Isla Vista and Montréal: real cities built from map data.
    ...cityDestinations()
});

export function destinationFor(id) {
    const entry = DESTINATIONS[id];
    const location = SANTA_CRUZ_LOCATIONS[id] || REGIONAL_LOCATIONS[id];
    if (!entry || !location || !location.hasContent || !Number.isFinite(location.lat) || !Number.isFinite(location.lon)) {
        throw new Error(`Destination is unavailable or invalid: ${id}`);
    }
    return { ...entry, location };
}
