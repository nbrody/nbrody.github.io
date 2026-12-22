/** Montréal wall styles, in the format documented in js/city/buildings.js (STYLES). */
const BRICK = [1, 1, .92, .22], STONE = [3, .62, .9, .22], PANEL = [4, 1, .85, .4], CURTAIN = [5, 1, .3, 1];
export const HALF_MOON = 'spanish', MODULES = 'shingle';

export default {
    // Row houses
    plexBrick:   { win: [.42, .6, .2, 0],    mull: [1, 2, .055, 0], wall: BRICK, bay: 2.35, floor: 3.3, trim: '#c9c4b8' },
    plexArch:    { win: [.42, .64, .18, .4], mull: [1, 2, .055, 0], wall: BRICK, bay: 2.35, floor: 3.4, trim: '#bdb4a4' },
    graystone:   { win: [.42, .63, .18, 0],  mull: [1, 2, .06, 0],  wall: STONE, bay: 2.35, floor: 3.4, trim: '#aeaba2' },
    // Old Montréal
    rubble:      { win: [.36, .52, .24, 0],  mull: [2, 4, .06, 0],  wall: STONE, bay: 2.8, floor: 3.3, trim: '#bcb8ad', awning: 0 },
    magasin:     { win: [.68, .74, .12, .12], mull: [2, 2, .06, 0], wall: STONE, bay: 2.3, floor: 4.1, trim: '#b1ada2', shop: true, awning: 0 },
    // Industry
    loft:        { win: [.7, .62, .2, .22],  mull: [4, 5, .04, 0],  wall: BRICK, bay: 3.9, floor: 4.2, trim: '#8f8577' },
    // Downtown
    precast:     { win: [.58, .6, .22, 0],   mull: [1, 1, .05, 0],  wall: PANEL, bay: 1.7, floor: 3.7, trim: '#6e6d69' },
    slab:        { win: [.86, .5, .3, 0],    mull: [3, 1, .06, 0],  wall: PANEL, bay: 4.2, floor: 2.9, trim: '#77736b' },
    bronze:      { win: [.94, .9, .05, 0],   mull: [1, 1, .06, 0],  wall: CURTAIN, bay: 1.5, floor: 3.8, trim: '#2b2825' },
    greenGlass:  { win: [.96, .92, .04, 0],  mull: [2, 1, .05, 0],  wall: CURTAIN, bay: 3, floor: 3.9, trim: '#6f8a86' },
    condo:       { win: [.8, .74, .1, 0],    mull: [2, 1, .05, 0],  wall: BRICK, bay: 3.6, floor: 3, trim: '#3a3c3e' },
    // Landmarks
    cruciform:   { win: [.8, .66, .2, 0],    mull: [1, 1, .05, 0],  wall: [4, 1, .45, .55], bay: 1.45, floor: 3.95, trim: '#8d9296' },
    lancet:      { win: [.27, .62, .2, 1],   mull: [2, 5, .08, 0],  wall: STONE, bay: 5.2, floor: 11, trim: '#aeaba2' },
    ashlar:      { win: [0, 0, 0, 0],        mull: [1, 1, .05, 0],  wall: STONE, bay: 4, floor: 4, trim: '#aeaba2' },
    beaux:       { win: [.42, .62, .2, 0],   mull: [2, 2, .07, 0],  wall: STONE, bay: 3, floor: 4, trim: '#c4c0b6' },
    brickPlain:  { win: [0, 0, 0, 0],        mull: [1, 1, .05, 0],  wall: BRICK, bay: 4, floor: 4, trim: '#c9c4b8' },
    // The material holds 32 styles, so two more take over slots of standard styles that Montréal does not use
    [HALF_MOON]: { win: [.84, .66, .12, .95], mull: [2, 1, .05, 0], wall: [4, 1, .6, .5], bay: 3.6, floor: 3.05, trim: '#c9c2b4' },
    [MODULES]:   { win: [.44, .5, .22, 0],   mull: [2, 1, .05, 0],  wall: [4, 1, .8, .4], bay: 5.6, floor: 3.05, trim: '#8f897c' },
    // Smaller stone courses than the standard ones
    stone:       { win: [.4, .6, .22, 0],    mull: [2, 3, .07, 0],  wall: STONE, bay: 2.8, floor: 3.8, trim: '#c9c5b8', awning: 0 },
    stoneArch:   { win: [.42, .66, .18, .9], mull: [2, 3, .07, 0],  wall: STONE, bay: 3.1, floor: 4.2, trim: '#c4c0b4', awning: 0 }
};
