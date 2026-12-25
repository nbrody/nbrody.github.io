import { sky, water, paint, structures } from './santaBarbara/climate.js';
import trees from './santaBarbara/trees.js';

export function beachCity(id, regions) {
    return {
        id, regions, sky, water, structures, trees,
        credit:'Map data © OpenStreetMap contributors (ODbL) and Overture Maps Foundation. Elevation and imagery: USGS. Tree heights: Meta and WRI.',
        paint: { ...paint, cyclewayColor:'#a69f92', colors:{...paint.colors,sand:'#e4c99f'} },
        streets: { lamp:{kind:'cobra',height:7,color:'#747e7c'}, lampSpacing:44, parked:.43, traffic:32, people:50 }
    };
}
