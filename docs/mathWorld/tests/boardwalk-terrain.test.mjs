import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BeachBoardwalk } from '../js/santaCruz/boardwalk.js';

test('boardwalk arrivals stand on the deck and use regional ground beyond the developed area', () => {
    const scene = new BeachBoardwalk(new THREE.Group(), () => 3.5);
    assert.equal(scene.getTerrainHeight(0, -20), .5);
    assert.equal(scene.getTerrainHeight(0, 30), 0);
    assert.equal(scene.getTerrainHeight(180, 100), 3.5);
});
