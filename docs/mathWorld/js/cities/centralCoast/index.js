import { beachCity } from '../beaches.js';
import * as districts from '../districts.js';
import { tables } from './destinations.js';
import { carmelValley } from '../addresses.js';
import { addressModels, clearPaths } from '../santaCruz/landmarks/addresses.js';
import { gradeBaths } from './springs.js';
import { marks } from './landmarks.js';

export function config(id) {
    const base = beachCity(id,districts[id]);
    const town = id==='carmel' || id==='carmelValley';
    return {
        ...base,
        // The inland grids still need the distant Pacific beyond the hills.
        prepare(world,doc) {
            doc.sea = true;
            if (id==='mcWay') gradeBaths(world.field);
        },
        sky: {...base.sky, horizon:'#ccdbe3', haze:'#cedce1', clouds:.23, fog:[1150,14500]},
        water: {...base.water,deep:'#163e55',shallow:'#428082'},
        streets: {...base.streets, parked:town ? .34 : .04, traffic:town?22:9, people:town?38:12,
            lampSpacing:town?60:240, lamp:{kind:'lantern',height:3.7,color:'#3f493f'}},
        structures: {...base.structures, customSupports:id==='bixby' ? [120270844] : []},
        building(b,r) {
            if(b.a>550 || b.t-b.y>14 || !b.R || b.part) return;
            const rustic = id==='carmel' || !town && id!=='santaLucia';
            return {style:rustic?'siding':'stucco', roof:r()<.75?'gable':'hip',
                roofCover:rustic?'shingle':'tile', slope:rustic ? .71 : .42,
                color:(rustic?['#b1a089','#e6d8c4','#968b79','#b0b49f']:['#ebdfca','#d2b497','#e4cead'])[Math.floor(r()*4)% (rustic?4:3)]};
        },
        landmarks: id==='carmelValley' ? addressModels(carmelValley,base.regions) : marks[id] || [],
        plant: id==='carmelValley' ? trees=>clearPaths(trees,carmelValley) : undefined,
        places: Object.values(tables[id]).filter(d=>!carmelValley.some(a=>a.name===d.name)).map(d=>({...d,radius:18}))
    };
}
