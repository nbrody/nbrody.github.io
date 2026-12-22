import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Player } from '../js/player.js';

const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { getElementById: () => prompt, addEventListener() {} };

function createPlayer(group = new THREE.Group()) {
    const scene = new THREE.Scene();
    scene.add(group);
    scene.updateMatrixWorld(true);
    return new Player(new THREE.PerspectiveCamera(), {}, {}, group);
}

test('collision respects parent exclusions and detects a wall without blocking open space', () => {
    const group = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 0.1), new THREE.MeshBasicMaterial());
    wall.position.set(0, 1.5, -2);
    group.add(wall);
    const decoration = new THREE.Group();
    decoration.userData.noCollision = true;
    const child = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    decoration.add(child);
    group.add(decoration);
    const player = createPlayer(group);
    assert(player.getCollidables().includes(wall));
    assert(!player.getCollidables().includes(child), 'a noncollidable parent excludes its descendants');
    assert(player.checkObjectCollision(0, -1.8).blocked);
    assert(!player.checkObjectCollision(2, 0).blocked);
});

test('arrival uses destination terrain and clears stale velocity', () => {
    const player = createPlayer();
    player.velocity.set(2, -7, 3);
    player.setTerrainFunction((x, z) => 10 + x - z);
    player.placeOnTerrain(3, 1);
    assert.equal(player.localPosition.y, 12 + player.eyeHeight);
    assert.deepEqual(player.velocity.toArray(), [0, 0, 0]);
    assert.deepEqual(player.camera.position.toArray(), player.localPosition.toArray());
});

test('switching scenes replaces cached colliders and interactables', () => {
    const oldGroup = new THREE.Group();
    const board = new THREE.Group();
    board.userData.isInteractable = true;
    board.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
    oldGroup.add(board);
    const player = createPlayer(oldGroup);
    assert(player.interactables.includes(board));
    assert.equal(player.getCollidables().length, 1);
    player.setLocationGroup(new THREE.Group());
    assert.equal(player.interactables.length, 0);
    assert.equal(player.getCollidables().length, 0);
    assert.equal(player.currentInteractable, null);
});
