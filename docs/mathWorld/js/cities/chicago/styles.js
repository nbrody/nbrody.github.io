/** Chicago wall styles, in the format documented in js/city/buildings.js (STYLES). */
const BRICK = [1, 1, .92, .22], STONE = [3, .8, .9, .25], PANEL = [4, 1, .82, .45], CURTAIN = [5, 1, .3, 1], NONE = [0, 0, 0, 0];

export default {
    // Glass, steel and concrete
    mies:        { win: [.84, .74, .15, 0],  mull: [1, 1, .06, 0], wall: [4, 1, .45, .9], bay: 1.6, floor: 3.8, trim: '#191a1b' },
    corten:      { win: [.88, .66, .2, 0],   mull: [2, 1, .06, 0], wall: [4, 1, .7, .8],  bay: 4.4, floor: 4.6, trim: '#3f281f' },
    blueGlass:   { win: [.97, .9, .05, 0],   mull: [1, 1, .045, 0], wall: CURTAIN, bay: 1.5, floor: 3.9, trim: '#8d9ca4' },
    greenGlass:  { win: [.96, .92, .04, 0],  mull: [2, 1, .05, 0], wall: CURTAIN, bay: 3, floor: 3.9, trim: '#6f8a86' },
    bronze:      { win: [.93, .88, .06, 0],  mull: [1, 1, .06, 0], wall: CURTAIN, bay: 1.5, floor: 3.8, trim: '#2b2825' },
    slabRed:     { win: [.76, .58, .22, 0],  mull: [2, 1, .06, 0], wall: [4, 1, .5, .6], bay: 3.6, floor: 3.8, trim: '#7c241d' },
    concrete2:   { win: [.66, .6, .2, 0],    mull: [1, 1, .06, 0], wall: PANEL, bay: 2.1, floor: 3.4, trim: '#8b8579' },
    precast:     { win: [.6, .58, .22, 0],   mull: [1, 1, .05, 0], wall: PANEL, bay: 1.9, floor: 3.7, trim: '#726a60' },
    condo:       { win: [.8, .74, .1, 0],    mull: [2, 1, .05, 0], wall: PANEL, bay: 3.6, floor: 3.1, trim: '#4b4e50' },
    balcony:     { win: [.94, .78, .02, 0],  mull: [3, 1, .05, 0], wall: [4, 1, .7, .8], bay: 4, floor: 3.05, trim: '#575c5f' },
    slab:        { win: [.86, .5, .3, 0],    mull: [3, 1, .06, 0], wall: PANEL, bay: 4.2, floor: 2.9, trim: '#77736b' },
    // The Chicago School and the 1920s
    terra:       { win: [.8, .64, .18, 0],   mull: [3, 1, .1, 0],  wall: [3, .9, .6, .35], bay: 5, floor: 3.9, trim: '#f1ece0' },
    deco:        { win: [.46, .68, .17, 0],  mull: [1, 2, .06, 0], wall: [3, 1.6, .9, .3], bay: 2.3, floor: 3.7, trim: '#a79f8f' },
    beaux:       { win: [.44, .62, .2, 0],   mull: [2, 2, .07, 0], wall: STONE, bay: 3, floor: 4, trim: '#cdc4b0' },
    lime:        { win: [.5, .56, .24, 0],   mull: [2, 2, .07, 0], wall: STONE, bay: 3.4, floor: 3.8, trim: '#b8ae9a' },
    loft:        { win: [.72, .62, .2, 0],   mull: [3, 3, .05, 0], wall: BRICK, bay: 4.3, floor: 4, trim: '#c3b9a6' },
    loftArch:    { win: [.56, .7, .16, .6],  mull: [2, 2, .07, 0], wall: BRICK, bay: 3.2, floor: 4.1, trim: '#5f4335' },
    brickStone:  { win: [.44, .56, .22, 0],  mull: [2, 2, .06, 0], wall: BRICK, bay: 2.9, floor: 3.2, trim: '#cfc5b0' },
    // Two- and three-flats, graystones and workers' cottages
    greystone:   { win: [.48, .62, .2, 0],   mull: [1, 2, .07, 0], wall: STONE, bay: 2.45, floor: 3.6, trim: '#c9c1b0', awning: 0 },
    flat:        { win: [.48, .6, .2, 0],    mull: [1, 2, .07, 0], wall: BRICK, bay: 2.45, floor: 3.5, trim: '#d3c8b2', awning: 0 },
    commonBrick: { win: [.24, .4, .34, 0],   mull: [1, 2, .06, 0], wall: BRICK, bay: 4.8, floor: 3.5, trim: '#b7a78f', awning: 0 },
    workers:     { win: [.4, .56, .24, 0],   mull: [1, 2, .1, 0],  wall: [2, .14, .85, .2], bay: 2.4, floor: 3.2, trim: '#ece7da' },
    plain:       { win: NONE,                mull: [1, 1, .05, 0], wall: BRICK, bay: 4, floor: 4, trim: '#b7a78f' },
    ashlar:      { win: NONE,                mull: [1, 1, .05, 0], wall: STONE, bay: 4, floor: 4, trim: '#c4bba8' },
    lancet:      { win: [.4, .8, .1, 1],     mull: [2, 5, .1, 0],  wall: STONE, bay: 4.6, floor: 10, trim: '#c4bba8' },
    // Standard styles Chicago does not use make room for these (the material holds 32)
    stucco: null, siding: null, victorian: null, shingle: null, brickArch: null, spanish: null, dormer: null, warehouse: null, concrete: null, office: null
};
