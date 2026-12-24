/** The north elevator: a cab that really travels, between the lobby (0) and the fourth floor (1). */
import * as THREE from 'three';
import { L4, SHAFT, rect, site } from './plan.js';
import { Room, partition, plates } from './rooms.js';

const [U0, V0, U1, V1] = SHAFT, U = (U0 + U1) / 2, GAP = .72, H = 2.5, STEEL = '#b4b8ba', FLOORS = [0, L4], SPEED = 2.6, FRONT = V1 + .12;
export const inCab = (x, z) => site.within(x, z, [[U0, V0, U1, V1 + .05]]);

export class Elevator {
    constructor(ctx, front) {
        const { solids, decks, M, sign } = ctx; this.y = 0; this.floor = 0; this.goal = 0; this.open = 1; this.wait = 0; this.group = new THREE.Group();
        // Wall with the doorway on both floors; `front` lists [room, color] for the lobby below and above.
        for (const [i, y] of FLOORS.entries()) partition(ctx, [24.5, FRONT], [31.3, FRONT], y, i ? L4 + 4.2 : L4 - .05, null, front[i], { holes: [{ a: U - GAP - 24.5, b: U + GAP - 24.5, h: H }] });
        for (const [i, y] of FLOORS.entries()) { const b = front[i][0].b; for (const s of [-1, 1]) b.box(U + s * (GAP + .06), y, FRONT + .1, .12, H + .1, .06, '#8d9294'); b.box(U, y + H, FRONT + .1, 2 * GAP + .24, .12, .06, '#8d9294').box(U + 1.25, y + 1, FRONT + .11, .16, .3, .03, '#d6d9da').box(U + 1.25, y + 1.18, FRONT + .13, .06, .06, .02, '#ffd98a').box(U + 1.25, y + 1.06, FRONT + .13, .06, .06, .02, '#e9e6dc'); sign(i ? '4' : '2', U - 1.35, FRONT + .1, y + 1.75, .42, .42, 0, { bg: '#3f7fa8', fg: '#fff', px: 90, lit: true, font: 'bold {}px "Helvetica Neue", Arial, sans-serif' }); sign('NORTH ELEVATOR', U, FRONT + .1, y + H + .36, 1.7, .22, 0, { bg: '#e9e4d6', fg: '#24506b', px: 44, lit: true }); }
        for (const [p, q] of [[[U0, V0], [U0, V1]], [[U0, V0], [U1, V0]], [[U1, V0], [U1, V1]]]) solids.segment(...site.at(...p), ...site.at(...q), site.y - 1, site.y + L4 + 4.4);
        this.deck = decks.area(rect([U0, V0, U1, FRONT + .1]), site.y + .03);
        this.gates = FLOORS.map(y => solids.segment(...site.at(U - GAP - .1, FRONT - .05), ...site.at(U + GAP + .1, FRONT - .05), site.y + y - .3, site.y + y + H));
        this.cab = new THREE.Group(); const c = new Room('#9a9484'), b = c.b; c.light(U, 1.9, 2.3, '#fff3dc', .8, 2.4); { plates(c, [U0 + .05, V0 + .05, U1 - .05, V1], .02, 2.62, '#54585c', '#e8e4da', .7); const w = (p, q) => partition({ ...ctx, solids: ctx.none }, p, q, 0, 2.62, null, [c, '#b98d5c']); w([U0 + .1, V0 + .1], [U1 - .1, V0 + .1]); w([U1 - .1, V0 + .1], [U1 - .1, V1]); w([U0 + .1, V1], [U0 + .1, V0 + .1]); b.beam([U0 + .3, .95, V0 + .26], [U1 - .3, .95, V0 + .26], .05, .05, STEEL).box(U1 - .3, 1, V1 - .5, .03, .5, .3, STEEL); for (let i = 0; i < 4; i++) b.box(U1 - .33, 1.08 + i * .1, V1 - .5, .02, .06, .06, i === 1 || i === 3 ? '#ffd98a' : '#e9e6dc'); }
        this.cab.add(c.mesh(M)); this.group.add(this.cab);
        this.leaves = FLOORS.map(y => [-1, 1].map(s => { const d = new Room('#8f8c85'); d.light(U, FRONT + 2, y + 3.4, '#fff0d4', .8, 3); d.b.box(U + s * GAP / 2, y, FRONT - .02, GAP, H, .05, STEEL).box(U + s * .02, y, FRONT + .01, .02, H, .02, '#6c7072'); const m = d.mesh(M); this.group.add(m); return [m, s]; }));
        this.pose();
    }
    get moving() { return this.floor === null; }
    /** Call the cab to a floor, or send it to the other one from inside. */
    call(floor) { this.goal = floor; this.wait = 0; }
    press(eye) { const inside = inCab(eye.x, eye.z) && Math.abs(eye.y - site.y - this.y) < 2.6; if (inside) this.call(this.floor === null ? this.goal : 1 - this.floor); else { const f = eye.y - site.y > 6 ? 1 : 0; if (this.floor === f) this.wait = 0; this.call(f); } }
    pose() { this.cab.position.y = this.y; this.deck.h = site.y + this.y + .03; this.leaves.forEach((pair, i) => { const o = this.floor === i ? this.open : 0; for (const [m, s] of pair) { const [x, z] = site.at(s * GAP * .98 * o, 0); m.position.set(x - site.x, 0, z - site.z); } const g = this.gates[i], free = this.floor === i && o > .6; g.y1 = free ? g.y0 : site.y + FLOORS[i] + H; }); }
    /** rider: { eye, lift(dy) } while somebody stands in the cab. */
    update(dt, eye, lift) {
        dt = Math.min(dt, .1); const inside = eye && inCab(eye.x, eye.z) && Math.abs(eye.y - site.y - this.y) < 2.8;
        if (this.floor !== null) {
            if (this.goal === this.floor) this.open = Math.min(1, this.open + dt * 1.1);
            else { this.wait += dt; if (this.wait < .5) return; const [u, v] = eye ? site.to(eye.x, eye.z) : [0, 0], door = Math.abs(u - U) < GAP + .4 && Math.abs(v - FRONT) < .5 && Math.abs(eye.y - site.y - this.y) < 2.8; if (door) this.open = Math.min(1, this.open + dt); else this.open = Math.max(0, this.open - dt * 1.1); if (this.open === 0) this.floor = null; }
        } else { const to = FLOORS[this.goal], left = Math.abs(to - this.y), run = Math.abs(this.y - FLOORS[1 - this.goal]), v = Math.min(SPEED, .35 + 1.5 * Math.min(left, run)), d = Math.sign(to - this.y) * Math.min(left, v * dt); this.y += d; if (inside) lift?.(d); if (Math.abs(to - this.y) < .004) { this.y = to; this.floor = this.goal; this.open = 0; this.wait = 0; } }
        this.pose();
    }
}
