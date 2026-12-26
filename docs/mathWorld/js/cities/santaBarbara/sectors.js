// Offsets put each source height grid on the same three-meter lattice.
// Rectangles are in coastal meters, east and south of downtown Santa Barbara.
// The two arms of the valley wrap around the airport and join both western maps.
export const sectors = [
    { id: 'islaVista', x: -13852, z: 753, boxes: [[-17295, -510, -12330, 2286]] },
    { id: 'goleta', x: -11840, z: -1576, boxes: [[-16947, -4290, -9165, -510]] },
    { id: 'hopeRanch', x: -7978, z: -466, boxes: [[-12330, -510, -3570, 2661], [-9165, -3483, -3570, -510]] },
    { id: 'santaBarbara', x: 1, z: 0, boxes: [[-3570, -3150, 3990, 2994]] },
    { id: 'montecito', x: 6270, z: -1022, boxes: [[3990, -3804, 9756, 1314]] }
];

export function distance(section, x, z) {
    return Math.min(...section.boxes.map(([a,b,c,d]) =>
        Math.hypot(Math.max(a-x, 0, x-c), Math.max(b-z, 0, z-d))));
}

export function owner(x, z, sections = sectors) {
    return sections.find(s => s.boxes.some(([a,b,c,d]) => a <= x && x < c && b <= z && z < d))
        || sections.reduce((best, s) => distance(s, x, z) < distance(best, x, z) ? s : best);
}

// The two sides of a crossing use identical samples. Ease each source grid
// toward the common edge over eight samples, leaving all other elevations untouched.
export function stitch(field, section, edges) {
    const edits = new Map();
    for (const { ids, x, z, dx, dz, heights } of edges) {
        if (!ids.includes(section.id)) continue;
        for (let i = 0; i < heights.length; i++) for (let j = -7; j <= 7; j++) {
            const col = (x - section.x - field.x0 + i*dx + j*dz) / field.cell;
            const row = (z - section.z - field.z0 + i*dz + j*dx) / field.cell;
            if (col < 0 || row < 0 || col >= field.cols || row >= field.rows) continue;
            const k = row * field.cols + col, w = 1 - Math.abs(j) / 8;
            if ((edits.get(k)?.w ?? 0) < w) edits.set(k, { w, y: heights[i] / 100 });
        }
    }
    for (const [k, { w, y }] of edits) field.h[k] += (y - field.h[k]) * w * w * (3 - 2*w);
}
