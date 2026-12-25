import { arrivals, eastBay } from '../addresses.js';

export default {
    ...arrivals(eastBay,37.839,-122.26,110993.439,88024.2214),
    oakland: { name:'Oakland · City Hall', lat:37.804945, lon:-122.27214, heading:330, description:'Frank Ogawa Plaza and the downtown skyline' },
    lakeMerritt: { name:'Lake Merritt', lat:37.80544, lon:-122.26342, heading:120, description:'Lakeside Drive on the west shore', type:'nature' },
    telegraph: { name:'Telegraph Avenue', lat:37.86873, lon:-122.25885, heading:350, description:'Walk north to the Berkeley campus' }
};
