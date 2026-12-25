import { eastBay as regions } from '../districts.js';
import { eastBay } from '../addresses.js';
import { addressModels, clearPaths } from '../santaCruz/landmarks/addresses.js';
import { sky, water, paint, structures } from '../santaBarbara/climate.js';

export default {
    id: 'eastBay', regions, structures,
    sky: { ...sky, horizon:'#c3d8e4', haze:'#d5e0e0', clouds:.22 },
    water: { ...water, deep:'#294659', shallow:'#537a78', lake:'#436b71' },
    paint: { ...paint, sidewalk:2.1 },
    streets: { lamp:{kind:'cobra',height:8,color:'#6f7472'}, lampSpacing:42, parked:.47, traffic:45, people:55 },
    landmarks: addressModels(eastBay,regions),
    plant: trees => clearPaths(trees,eastBay)
};
