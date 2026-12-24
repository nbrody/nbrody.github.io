import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Boost, TripleClick, aim, clearance, flightTime } from '../js/boost.js';

const dir = (x, y, z) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };
// Flat ground, a 10 m block for x in [20, 40], and a bridge at height 6 for x in [60, 70].
const city = { ground: () => 0, roof: x => x > 20 && x < 40 ? 10 : -Infinity, deck: (x, z, maxY) => x > 60 && x < 70 && 6 <= maxY ? 6 : -Infinity };

test('three quick clicks count once, slow ones do not', () => {
    const c = new TripleClick(450);
    assert.equal(c.add({ x: 1 }, 0), null); assert.equal(c.add({ x: 2 }, 200), null); assert.equal(c.add({ x: 3 }, 400).x, 1);
    assert.equal(c.add({ x: 4 }, 500), null, 'the next click starts a new group');
    c.clear(); c.add({}, 0); c.add({}, 300); assert.equal(c.add({}, 900), null); assert.equal(c.add({}, 1000), null); assert(c.add({}, 1100));
});

test('aiming finds ground, roofs, decks, the foot of a wall, and nothing in the sky', () => {
    const from = { x: 0, y: 40, z: 0 };
    const ground = aim(city, from, dir(10, -40, 0)); assert.equal(ground.y, 0); assert(Math.abs(ground.x - 10) < 1);
    const roof = aim(city, from, dir(30, -30, 0)); assert.equal(roof.y, 10); assert(Math.abs(roof.x - 30) < 2);
    const wall = aim(city, { x: 0, y: 6, z: 0 }, dir(20, -2, 0)); assert(wall.x < 20 && wall.x > 15); assert.equal(wall.y, 0);
    const deck = aim(city, { x: 65, y: 40, z: 0 }, dir(0, -1, .02)); assert.equal(deck.y, 6);
    assert.equal(aim(city, from, dir(1, .5, 0)), null);
    assert(aim(city, { x: 0, y: 300, z: 0 }, dir(-9000, -300, 0)), 'far away spots are reachable');
});

test('the arc clears what stands in the way and long flights stay short', () => {
    const a = { x: 0, y: 2, z: 0 }, b = { x: 100, y: 2, z: 0 }, tower = x => x > 45 && x < 55 ? 60 : 0, lift = clearance(a, b, tower);
    for (let i = 0; i <= 100; i++) { const t = i / 100, y = 2 + lift * 4 * t * (1 - t); if (t > .46 && t < .54) assert(y > 60); }
    assert(clearance(a, { x: 9000, y: 2, z: 0 }, () => 0) <= 420);
    assert(flightTime(20) < 1.2 && flightTime(9000) <= 3.6);
});

function game() {
    const player = { enabled: true, isGrounded: false, isFlying: true, eyeHeight: 1.7, yaw: 0, pitch: -.6, keys: { fly: true }, velocity: new THREE.Vector3(), localPosition: new THREE.Vector3(0, 40, 0), locationGroup: new THREE.Group(), getGroundHeight: () => 0, getObjectSurfaceHeight: () => -Infinity, getCollidables: () => [] };
    const camera = new THREE.PerspectiveCamera(60, 2, .1, 1e5); camera.position.copy(player.localPosition); camera.rotation.x = -.6; camera.updateMatrixWorld();
    const g = { player, camera, canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }) }, locationContent: { worldSize: 1000 }, messages: [], showLocation(m) { this.messages.push(m); } };
    return g;
}

test('a triple click in the air carries the player to the ground there', () => {
    const g = game(), b = new Boost(g); b.click(100, 50); b.click(100, 50); assert(b.click(100, 50)); assert(b.active);
    let t = 0; while (b.active && t < 5) { b.update(1 / 60); t += 1 / 60; }
    assert(!b.active && t < 3); assert(Math.abs(g.player.localPosition.y - 1.7) < 1e-6); assert(Math.abs(g.player.localPosition.z + 40 / Math.tan(.6)) < 1.5); assert(g.player.pitch > -.2, 'the view comes back up');
    assert.equal(g.player.locationGroup.children.length, 0, 'the ring is removed');
});

test('no boost on foot, indoors or toward the sky', () => {
    for (const set of [g => { g.player.isGrounded = true; }, g => { g.inInterior = true; }, g => { g.player.enabled = false; }]) { const g = game(); set(g); const b = new Boost(g); for (let i = 0; i < 3; i++) b.click(100, 50); assert(!b.active); }
    const g = game(); g.camera.rotation.x = .8; g.camera.updateMatrixWorld(); const b = new Boost(g); for (let i = 0; i < 3; i++) b.click(100, 50); assert(!b.active); assert.equal(g.messages.length, 1);
});

test('from the map only spots inside the loaded area are reached', () => {
    const b = new Boost(game()); assert(!b.toMap(4000, 0)); assert(!b.active); assert(b.toMap(100, -50)); assert(b.active);
});
