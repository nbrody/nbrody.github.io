import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { IMSAuditoriumInterior } from './imsAuditorium.js';
import { Player } from '../player.js';

const context = new Proxy({ measureText: t => ({ width: String(t).length * 10 }) },
    { get: (object, key) => object[key] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { createElement: () => ({ getContext: () => context }),
    getElementById: () => prompt, addEventListener() {} };

async function fixture() {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const room = new IMSAuditoriumInterior(group); await room.generate();
    scene.updateMatrixWorld(true);
    const camera = new THREE.PerspectiveCamera(); scene.add(camera);
    const player = new Player(camera, {}, { hideInfoCard() {} }, group);
    player.setTerrainFunction((x, z) => room.getTerrainHeight(x, z));
    const spawn = room.getSpawnPoint(); player.setPositionOnGround(spawn.x, spawn.y, spawn.z);
    player.yaw = spawn.yaw; player.enable();
    return { scene, group, room, player, camera };
}

test('auditorium contains seating, a blank screen and a clearly marked exit', async () => {
    const { group, room } = await fixture();
    assert.equal(group.children.filter(child => child.name === 'Auditorium seat').length, 72);
    const screen = group.getObjectByName('Blank presentation screen');
    assert(screen && !screen.material.map, 'screen must not contain math content');
    assert(room.getInteractables().some(item => item.userData.exitInterior && item.userData.name === 'Exit to IMS grounds'));
    const spawn = room.getSpawnPoint(); assert.equal(room.getTerrainHeight(spawn.x, spawn.z), 0);
});

test('center aisle stays walkable from the entrance to the front and back', async () => {
    const { player, scene } = await fixture();
    player.keys.forward = true;
    for (let i = 0; i < 110; i++) player.update(.05);
    assert(player.localPosition.z < -5, `aisle blocked at ${player.localPosition.z}`);
    assert(Math.abs(player.localPosition.y - player.eyeHeight) < .01);
    player.keys.forward = false; player.keys.backward = true;
    for (let i = 0; i < 110; i++) player.update(.05);
    assert(player.localPosition.z > 6.5, `return route blocked at ${player.localPosition.z}`);
    player.keys.backward = false; player.yaw = Math.PI; player.updateCamera();
    scene.updateMatrixWorld(true); player.checkInteraction();
    assert(player.currentInteractable?.userData.exitInterior, 'exit must be reachable and interactable from the aisle');
});
