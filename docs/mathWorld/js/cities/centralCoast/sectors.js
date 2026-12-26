// A common six-metre grid measured east and south from 36.55, -121.92.
// Each box sits inside its source raster with room to sample both sides.
export const sectors = [
    {id: "carmel", x: 1050, z: 1950, boxes: [[-4200, -3600, 6300, 7500]]},
    {id: "carmelValley", x: 13350, z: 4560, boxes: [[6300, -1200, 20400, 10080]]},
    {id: "santaLucia", x: 10650, z: 15360, boxes: [[4500, 10080, 16800, 20400]]},
    {id: "bixby", x: 1350, z: 13950, boxes: [[-3600, 7500, 4500, 20400], [4500, 7500, 6300, 10080]]},
    {id: "pointSur", x: 1350, z: 26700, boxes: [[-4200, 20400, 6900, 33000]]},
    {id: "bigSur", x: 12000, z: 27750, boxes: [[6900, 20400, 17100, 35100]]},
    {id: "mcWay", x: 18150, z: 41100, boxes: [[11100, 35100, 25740, 47640]]},
];
