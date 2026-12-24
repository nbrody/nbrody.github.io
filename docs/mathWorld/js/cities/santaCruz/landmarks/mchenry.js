/** McHenry Library with its rooms, and the walk to it from Lot 101. The parts are in ../mchenry/; see SOURCES.md. */
import * as THREE from 'three';
import { plainMaterial } from '../../../city/depth.js';
import { Batch, Signs } from '../kit.js';
import { Club, company, random, wardrobe, whenNear } from '../bandstand.js';
import { Puppets } from '../puppets.js';
import { buildShell } from '../mchenry/shell.js';
import { buildCourt, buildMain, mainPeople } from '../mchenry/mainFloor.js';
import { buildDead, deadPeople, headphones, sound } from '../mchenry/deadCentral.js';
import { buildFourth, fourthPeople } from '../mchenry/fourthFloor.js';
import { Elevator } from '../mchenry/elevator.js';
import { buildPath } from '../mchenry/path.js';
import { L4, ROUTE, campus, site } from '../mchenry/plan.js';
import { stroll } from '../puppets.js';

export { REPLACES, clear, plant, prepare, site } from '../mchenry/plan.js';
export { decals } from '../mchenry/path.js';
export { headphones, sound };
export { FRAMES } from '../mchenry/fourthFloor.js';
/** Shared with the places one can use: the elevator, once it is built. */
export const library = { elevator: null };
/** The button of the elevator, on either floor or in the cab. */
export function press() { const p = globalThis.mathWorld?.player, g = globalThis.mathWorld?.locationGroup?.position; if (p && g) library.elevator?.press({ x: p.localPosition.x + g.x, y: p.localPosition.y + g.y, z: p.localPosition.z + g.z }); }

const NONE = { segment() { return {}; }, box() {}, ring() {}, cylinder() {} };
/** Windows behind which there is a real room: [u0, v0, u1, v1] around the glass. */
const OPEN = [[4.5, -1, 8.7, 1], [13.9, -1, 21.7, 1], [-1, 6, 1, 14.1], [4.8, 41, 7.4, 43], [13.6, 20.5, 19.3, 22.5]];

export function buildMcHenry(kit, M, signs) {
    const clearGlass = kit.world.scGlass ||= plainMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .2, roughness: .08, metalness: .1, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }));
    const context = signs => ({ day: new Batch(), glass: new Batch(), lamp: new Batch(), dark: new Batch(), solids: kit.solids, decks: kit.decks, none: NONE, site, world: kit.world, M, sign: site.signs(signs), board: (...a) => signs.board(...a), rooms: [], extra: [] });
    const draw = (ctx, group) => { group.add(ctx.day.mesh(M.matte), ctx.lamp.mesh(M.lamp, { shadow: false })); if (!ctx.dark.empty) group.add(ctx.dark.mesh(M.glass)); for (const r of ctx.rooms) group.add(r.mesh(M)); if (!ctx.glass.empty) { const g = ctx.glass.mesh(clearGlass, { shadow: false }); g.renderOrder = 3; group.add(g); } for (const e of ctx.extra) group.add(e); };
    const out = context(signs); out.open = (p, q, s) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = p[0] + (q[0] - p[0]) * s / L, v = p[1] + (q[1] - p[1]) * s / L; return OPEN.some(([a, b, c, d]) => u > a && u < c && v > b && v < d); };
    site.frame([out.day, out.glass, out.lamp, out.dark], () => buildShell(out)); draw(out, kit.group);
    const near = whenNear(kit, site.at(20, 15), 190, () => {
        const group = new THREE.Group(), own = new Signs(2048), c = context(own); buildInside(c); draw(c, group); group.add(library.elevator.group); own.meshes(group); const crowd = people(M.matte); for (const [list, material, shadows] of crowd) { const p = new Puppets(list, material, kit.world.lowQuality ? 3 : 2); p.mesh.castShadow = !!shadows; group.add(p.mesh); crowds.push(p); } return { group, update: live };
    }), crowds = [];
    const lift = dy => { const p = globalThis.mathWorld?.player; p?.carry?.(dy); };
    function live(dt, time, eye) { library.elevator.update(dt, eye, lift); for (const p of crowds) p.update(time * 1.4, eye); if (headphones.on && eye) { const [u, v] = site.to(eye.x, eye.z); if (Math.hypot(u - headphones.at[0], v - headphones.at[1]) > 5) headphones.on = false; else { const [x, z] = site.at(headphones.at[0] + 20, headphones.at[1]); sound.update({ x, z }); } } }
    // The walk from the parking lot, with students on their way.
    const walk = whenNear(kit, campus(60, -55), 330, () => {
        const group = new THREE.Group(), own = new Signs(1024), c = context(own); buildPath(c); draw(c, group); group.add(c.leaves.mesh(M.matte, { shadow: false })); own.meshes(group); const walkers = new Puppets(students(c.height), M.matte, kit.world.lowQuality ? 3 : 2); walkers.mesh.castShadow = true; walkers.mesh.frustumCulled = false; group.add(walkers.mesh); return { group, update(dt, time, eye) { walkers.update(time * 1.9, eye); } };
    });
    return { update(dt, time, eye) { near(dt, time, eye); walk(dt, time, eye); } };
}
function buildInside(c) {
    site.frame([c.day, c.glass, c.lamp, c.dark], () => { buildMain(c); const lobby = c.rooms[1]; buildDead(c); buildCourt(c); const k = c.rooms.length; buildFourth(c); library.elevator = new Elevator(c, [[lobby, '#d9d4c8'], [c.rooms[k], '#e6e1d4']]); });
}
const pack = color => b => b.box(0, .02, .2, .3, .42, .16, color).box(0, .04, .3, .24, .2, .06, color);
/** People walking between the lot and the library; each knows the height of the ground and of the bridges. */
function students(height) { const r = random(17), look = wardrobe(r, { dyed: .12 }), line = ROUTE.slice(2), [x, z] = campus(60, -87); return Array.from({ length: 11 }, (_, i) => ({ x, z, y: site.y, heading: 0, ...look(i, { skirt: 0, hat: 0, wear: i % 3 ? pack(['#2f5f8c', '#a03a30', '#26282a', '#3f7a5a'][i % 4]) : undefined }), pose: stroll(line, { speed: .68 + r() * .2, phase: i / 11 + r() * .04, side: .5 + r() * .25, height }) })); }
/** Everybody indoors, lit by a few soft lamps per floor, and the ones out in the courtyard. */
export function people(daylight) {
    const r = random(2008), look = wardrobe(r, { dyed: .08 }), { list, add } = company(site); mainPeople(add, look, r); deadPeople(add, look, r); fourthPeople(add, look, r);
    const top = list.filter(p => p.y > site.y + 6), low = list.filter(p => p.y < site.y + 6), out = p => { const [u, v] = site.to(p.x, p.z); return v > 19.6 || v < 0; }, soft = '#a39c90', warm = '#ffe7c4';
    const main = new Club(site, [[6, 6], [18, 6], [18, 15], [6, 15], [30, 13], [37, 13]].map(([u, v]) => ({ at: [u, v, 3.9], color: warm, power: .9, reach: 4 })), soft), math = new Club(site, [[10, 12], [10, 18], [16, 12], [16, 18], [17.8, 3], [6, 20], [22, 7.5], [2.6, 11]].map(([u, v]) => ({ at: [u, v, L4 + 3.8], color: warm, power: .8, reach: 3.6 })), soft);
    return [[low.filter(p => !out(p)), main.material], [top, math.material], [low.filter(out), daylight, true]];
}
