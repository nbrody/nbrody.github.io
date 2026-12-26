// Seven maps, Hyde Park to Evanston, on one three-meter grid measured east and south
// from Cloud Gate. Neighboring source grids overlap by about 260 meters.
export const sectors = [
    { id: 'evanston', x: -4980, z: -19380, boxes: [[-6900, -22320, -3060, -16440]] },
    { id: 'rogersPark', x: -4380, z: -14520, boxes: [[-6300, -16440, -2460, -12600]] },
    { id: 'uptown', x: -2820, z: -10170, boxes: [[-4740, -12600, -900, -7740]] },
    { id: 'lincolnPark', x: -1620, z: -5310, boxes: [[-3540, -7740, 300, -2880]] },
    { id: 'chicago', x: 0, z: 0, boxes: [[-2520, -2880, 2340, 3000]] },
    { id: 'nearSouth', x: 420, z: 4920, boxes: [[-1500, 3000, 2340, 6840]] },
    { id: 'hydePark', x: 2430, z: 9270, boxes: [[0, 6840, 4860, 11700]] }
];
