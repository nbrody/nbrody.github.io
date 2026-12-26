import { arrivals, lagunaBeach } from '../addresses.js';

export default {
    ...arrivals(lagunaBeach,33.528,-117.768,110913.900013,92892.699282),
    northLaguna: { name:'North Laguna · Crescent Bay', lat:33.546884, lon:-117.803962, heading:145, description:'The headland above Crescent Bay and the rocky shore', type:'nature' },
    heislerPark: { name:'Heisler Park', lat:33.542975, lon:-117.78907, heading:154, description:'Clifftop paths and the ocean overlook', type:'nature' },
    laguna: { name:'Laguna Beach · Main Beach', lat:33.54197, lon:-117.78448, heading:212, description:'The white lifeguard tower and the promenade beside downtown', type:'landmark' },
    victoriaBeach: { name:'Victoria Beach', lat:33.520544, lon:-117.764615, heading:11, description:'The stone tower at the foot of the bluff', type:'landmark' },
    treasureIsland: { name:'Treasure Island Park', lat:33.5146355, lon:-117.758427, heading:200, description:'The coastal terraces above the coves', type:'nature' },
    southLaguna: { name:'South Laguna · Thousand Steps', lat:33.4982834, lon:-117.7402269, heading:237, description:'The stairway from Coast Highway down to the sand', type:'nature' }
};
