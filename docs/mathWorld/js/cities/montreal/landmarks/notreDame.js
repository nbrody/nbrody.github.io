/** Notre-Dame Basilica (James O'Donnell, 1824-29; towers 1841-43) and the Sulpician seminary's clock gate. */
import { gps, landmark, rect } from './model.js';

const STONE = '#a7a59d', LIGHT = '#b8b5ab', SHADE = '#8d8b85', COPPER = '#869d91', H = 69;

/** One face of a tower, drawn toward the viewer at z = 0 of the current frame; w = clear width between buttresses. */
function towerFace(m, w, front) {
    const stages = [[2.5, 13.5], [19.5, 10.5], [33, 9]];
    for (const [y, h] of stages) {
        m.window(0, y, 0, w * .34, h, { arch: 2, lights: 2, rows: 4, trimColor: LIGHT, trim: .3 });
        for (const s of [-1, 1]) m.window(s * w * .36, y + .8, 0, w * .13, h - 2, { arch: 2, trimColor: LIGHT, trim: .16, glass: '#6f6e69' });
    }
    // Belfry: one tall louvered lancet
    m.window(0, 45.5, 0, w * .42, 15.5, { arch: 2, lights: 2, rows: 12, trimColor: LIGHT, trim: .35, glass: '#3a3732', bar: '#8b8880' });
    for (const s of [-1, 1]) m.window(s * w * .38, 47, 0, w * .12, 12.5, { arch: 2, trimColor: LIGHT, trim: .14, glass: '#6f6e69' });
}
function tower(m, cx, cz, w, bell) {
    const h = w / 2, a = h - .75; m.prism(rect(cx - a, cz - a, cx + a, cz + a), -4, H - 3.6, { style: 'ashlar', color: STONE });
    m.block(rect(cx - h, cz - h, cx + h, cz + h), -5, H);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {        // corner buttresses step back and end in pinnacles
        const px = cx + x * (h - .8), pz = cz + z * (h - .8); m.box(px, -4, pz, 1.9, 22, 1.9, { color: LIGHT }); m.box(px, 18, pz, 1.7, 25, 1.7, { color: STONE }); m.box(px, 43, pz, 1.5, H - 45, 1.5, { color: LIGHT }); m.pinnacle(px, H - 2.6, pz, 1.35, 6.2, LIGHT);
    }
    m.sides(cx, cz, a, () => towerFace(m, 2 * a - 1.2));
    for (const [y, d] of [[17.6, .5], [31.2, .45], [43, .6], [H - 5.2, .75]]) m.block3(cx, y, cz, w + d - .5, .7, w + d - .5, LIGHT);
    m.battlements(rect(cx - a, cz - a, cx + a, cz + a), H - 3.9, .75, 1.7, .5, LIGHT);
    if (bell) m.lathe(cx, 50, cz, [[1.7, 0], [1.45, .5], [1.05, 1.6], [.8, 2.3], [.2, 2.6]], '#6a5a3a', 'metal');
}
function build(m) {
    const [x0, x1] = [-10.3, 12.9], mid = (x0 + x1) / 2, bay = 6.7;
    tower(m, -14.9, -4.9, 9.4, true); tower(m, 17.1, -4.9, 9.4, false);
    // Center bay: three tall pointed arches open onto the portico, statues in the niches above.
    const arches = [-1, 0, 1].map(i => ({ x: mid + i * bay, w: 4.5, y: -.4, h: 17, arch: 2 })), niches = [-1, 0, 1].map(i => ({ x: mid + i * bay, w: 2.5, y: 21.4, h: 7, arch: 2 }));
    m.pierced(x0, x1, -4, 38, -.6, 1.6, [...arches, ...niches], STONE);
    for (const i of [-1.5, -.5, .5, 1.5]) { m.box(mid + i * bay, -4, -.2, 1.2, 40, 1.2, { color: LIGHT }); m.pinnacle(mid + i * bay, 38.6, -.3, 1.1, 4.4, LIGHT); }
    for (const [y, h] of [[18.6, .8], [31, .6], [36.8, .7]]) m.block3(mid, y, -.35, x1 - x0, h, 1, LIGHT);
    for (let i = 0; i < 12; i++) m.window(mid + (i - 5.5) * 1.72, 31.9, -.62, .85, 4.2, { arch: 2, trim: .12, trimColor: LIGHT, glass: '#77756f' });
    m.battlements([[x0, -.9], [x1, -.9], [x1, -1.3], [x0, -1.3]], 38, .7, 1.5, .5, LIGHT);
    // Portico interior: back wall with three doors, side walls, vault
    m.box(mid, -4, -6.6, x1 - x0, 24, .8, { color: SHADE }); m.box(mid, 19.3, -3.9, x1 - x0 - .4, .3, 5.4, { color: '#7b7974' });
    for (const i of [-1, 0, 1]) { m.window(mid + i * bay, 0, -6.18, 3, 7.4, { arch: 2, lights: 2, rows: 3, glass: '#4b2f1f', bar: '#38241a', trim: .35, trimColor: LIGHT }); m.window(mid + i * bay, 9.6, -6.18, 2.2, 5.4, { arch: 2, lights: 2, trimColor: LIGHT }); }
    for (const [i, who] of [[-1, 0], [0, 1], [1, 0]]) { m.box(mid + i * bay, 21, -2.4, 3, 8.5, .5, { color: SHADE }); m.block3(mid + i * bay, 21.4, -1.3, 1.3, .7, 1.2, LIGHT); m.statue(mid + i * bay, 22.1, -1.3, who ? 3.6 : 3.2, '#d6d2c6'); }
    m.block3(mid, 40, -1.1, .32, 5.4, .32, '#b08a3a', 'metal'); m.block3(mid, 43.3, -1.1, 2.4, .32, .32, '#b08a3a', 'metal');
    for (let i = 0; i < 5; i++) m.block3(mid, -.9 + i * .16, 1.1 - i * .42 - .5, x1 - x0 - .4, .17, 2, '#9b988f');
    // Nave: walls of two tiers of lancets under a low gable, chapel to the south-east
    const nave = [[-18.4, -9.4], [21.6, -9.4], [22.7, -103], [-6.5, -108.6], [-7.8, -103.3], [-18.1, -103.4]];
    m.prism(nave, -6, 24.5, { style: 'lancet', color: STONE, floor: 12.6, bay: 6.4, base: -1.2, roof: false, solid: true });
    m.gable(-18.6, -103.4, 22.1, -9.3, 24.5, 11.5, 'z', { color: '#7f9088', cover: 'copper', eaves: .5, wall: { color: STONE } });
    m.box(-18.3, 24, -56, .6, 1.4, 94, { color: LIGHT }); m.box(22.2, 24, -56, .6, 1.4, 94, { color: LIGHT });
    for (let i = 0; i < 14; i++) for (const x of [-18.9, 22.9]) m.box(x, -5, -14 - i * 6.6, 1.1, 27, 1.1, { color: LIGHT });
}
/** Seminary of Saint-Sulpice (1684-87): the clock over the garden gate on Notre-Dame Street, dated 1701. */
function seminary(m) {
    m.clock(0, 12.6, .15, 1.5, { face: '#e4dcc4', rim: '#4a3f35' }); m.box(0, 9.6, -1.6, 4.2, 6.4, 3.2, { color: '#a4a199' }); m.gable(-2.2, -3.3, 2.2, .1, 16, 1.7, 'z', { color: COPPER, cover: 'copper', wall: { color: '#a4a199' } });
    m.lathe(0, 17.4, -1.6, [[.9, 0], [.9, 1.5], [1.1, 1.6], [.7, 2.3], [.15, 3.4]], COPPER, 'metal', 8);
}
export default [
    landmark('Basilique Notre-Dame', gps(49.2, 6.9), 115.8, ['w4320792'], build, { radius: 34, description: 'Built from 1824 to 1829 by James O’Donnell, an Irish architect from New York who became Catholic near the end of his life and is buried in the crypt. The two towers were finished in 1843 and rise 69 meters. The west one holds the great bell, Jean-Baptiste, which weighs more than ten tonnes.' }),
    landmark('Vieux Séminaire de Saint-Sulpice', gps(4, 63), 116, [], seminary, { radius: 16, y: 21, description: 'Begun in 1684, this is among the oldest buildings still standing in Montréal. The clock on its front was installed in 1701 and is one of the oldest public clocks in North America.' })
];
