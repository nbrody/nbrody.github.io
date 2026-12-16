import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInsideHoneycomb } from '../js/insideHoneycomb.js';
import { Matrix2x2 } from '../js/math.js';
import { presetDomain } from './fixtures.mjs';

test('Quest honeycomb builds and updates for a closed and cusped domain', () => {
    for (const name of ['Weeks manifold (closed)', 'PSL(2,Z[w])']) {
        const { out: result, home } = presetDomain(name);
        const scene = new THREE.Scene();
        const honey = createInsideHoneycomb(scene);
        honey.rebuild(home, result.report, home.walls.map(() => [0.6, 0.6, 0.8]));
        honey.setFrame(Matrix2x2.identity());
        honey.setVisible(true);
        assert.equal(scene.children[0].visible, true);
        assert.ok(scene.children[0].children[0].count > 1, name);
        honey.rebuild(null, null, []);
        assert.equal(scene.children[0].children.length, 0);
    }
});
