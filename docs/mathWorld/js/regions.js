// Loaded together when a visit needs the world beyond the office.
import {
    SantaCruzTerrain,
    gpsToLocal as scGpsToLocal,
    getElevation as scGetElevation
} from './santaCruz/santaCruz.js';
import {
    BayAreaTerrain,
    gpsToLocal as baGpsToLocal,
    getElevation as baGetElevation
} from './bayArea/bayArea.js';
import {
    SantaBarbaraTerrain,
    gpsToLocal as sbGpsToLocal,
    getElevation as sbGetElevation
} from './santaBarbara/index.js';
import {
    LABasinTerrain,
    gpsToLocal as laGpsToLocal,
    getElevation as laGetElevation
} from './laBasin/index.js';
import {
    SedonaTerrain,
    gpsToLocal as sedonaGpsToLocal,
    getElevation as sedonaGetElevation
} from './sedona/index.js';
import { VegasTerrain, gpsToLocal as vegasGpsToLocal, getElevation as vegasGetElevation } from './vegas/index.js';
import { MontrealTerrain, gpsToLocal as montrealGpsToLocal, getElevation as montrealGetElevation } from './montreal/index.js';
import { ChicagoTerrain, gpsToLocal as chicagoGpsToLocal, getElevation as chicagoGetElevation } from './chicago/index.js';
import { LagunaTerrain, gpsToLocal as lagunaGpsToLocal, getElevation as lagunaGetElevation } from './laguna/index.js';
import { BarbudaTerrain, gpsToLocal as barbudaGpsToLocal, getElevation as barbudaGetElevation } from './barbuda/index.js';
import { ChillicotheTerrain, gpsToLocal as chillicotheGpsToLocal, getElevation as chillicotheGetElevation } from './chillicothe/index.js';
import { WindsorTerrain, gpsToLocal as riverGpsToLocal, getElevation as riverGetElevation } from './windsor/index.js';
import { SantaMonicaTerrain, gpsToLocal as monicaGpsToLocal, getElevation as monicaGetElevation } from './santaMonica/index.js';
import { MalibuTerrain, gpsToLocal as malibuGpsToLocal, getElevation as malibuGetElevation } from './malibu/index.js';
import { BoiseTerrain, gpsToLocal as boiseGpsToLocal, getElevation as boiseGetElevation } from './boise/index.js';
import { SingaporeTerrain, gpsToLocal as singaporeGpsToLocal, getElevation as singaporeGetElevation } from './singapore/index.js';
export const REGION_COORDS = {
    santaCruz: { gpsToLocal: scGpsToLocal, getElevation: scGetElevation },
    bayArea: { gpsToLocal: baGpsToLocal, getElevation: baGetElevation },
    santaBarbara: { gpsToLocal: sbGpsToLocal, getElevation: sbGetElevation },
    laBasin: { gpsToLocal: laGpsToLocal, getElevation: laGetElevation },
    sedona: { gpsToLocal: sedonaGpsToLocal, getElevation: sedonaGetElevation },
    vegas: { gpsToLocal: vegasGpsToLocal, getElevation: vegasGetElevation },
    montreal: { gpsToLocal: montrealGpsToLocal, getElevation: montrealGetElevation },
    chicago: { gpsToLocal: chicagoGpsToLocal, getElevation: chicagoGetElevation },
    laguna: { gpsToLocal: lagunaGpsToLocal, getElevation: lagunaGetElevation },
    barbuda: { gpsToLocal: barbudaGpsToLocal, getElevation: barbudaGetElevation },
    chillicothe: { gpsToLocal: chillicotheGpsToLocal, getElevation: chillicotheGetElevation },
    russianRiver: { gpsToLocal: riverGpsToLocal, getElevation: riverGetElevation },
    santaMonica: { gpsToLocal: monicaGpsToLocal, getElevation: monicaGetElevation },
    malibu: { gpsToLocal: malibuGpsToLocal, getElevation: malibuGetElevation },
    boise: { gpsToLocal: boiseGpsToLocal, getElevation: boiseGetElevation },
    singapore: { gpsToLocal: singaporeGpsToLocal, getElevation: singaporeGetElevation }
};

export const constructors = {
    santaCruz: SantaCruzTerrain,
    bayArea: BayAreaTerrain,
    santaBarbara: SantaBarbaraTerrain,
    laBasin: LABasinTerrain,
    sedona: SedonaTerrain,
    vegas: VegasTerrain,
    montreal: MontrealTerrain,
    chicago: ChicagoTerrain,
    laguna: LagunaTerrain,
    barbuda: BarbudaTerrain,
    chillicothe: ChillicotheTerrain,
    russianRiver: WindsorTerrain,
    santaMonica: SantaMonicaTerrain,
    malibu: MalibuTerrain,
    boise: BoiseTerrain,
    singapore: SingaporeTerrain
};
export { Atlas } from './atlas.js';
export { INTERIORS } from './interiors/index.js';
export { destinationFor } from './destinations.js';
export { cityLabel, cityOf, createCity } from './cities/index.js';
export { RegionSky, REGION_SKIES } from './regionSky.js';
