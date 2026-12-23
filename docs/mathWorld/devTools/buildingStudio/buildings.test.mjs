import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBuildingStudio, BUILDING_STYLES } from './buildings.js';
import { VegasStrip } from '../../js/vegas/vegasStrip.js';
import { Montreal } from '../../js/montreal/montreal.js';

test('each architectural style produces a grounded, named, solid exterior', () => {
    const studio = createBuildingStudio();
    for (const style of Object.keys(BUILDING_STYLES)) {
        const building = studio.createBuilding({ style, seed: 'same' });
        const body = building.children[0], windows = building.getObjectByName('Windows');
        assert.equal(building.userData.building.style, style);
        assert.equal(body.position.y - body.scale.y / 2, 0);
        assert(!body.userData.noCollision);
        assert(windows?.isInstancedMesh && windows.userData.noCollision);
        assert(windows.count > 0);
    }
    studio.dispose();
});

test('seeded façade details repeat and dimension errors fail clearly', () => {
    const studio = createBuildingStudio();
    const windows = seed => studio.createBuilding({style:'modernGlass',width:12,depth:10,height:18,floors:3,seed}).getObjectByName('Windows');
    const a=windows('a'), b=windows('a'), c=windows('b');
    assert.deepEqual([...a.instanceMatrix.array], [...b.instanceMatrix.array]);
    assert.deepEqual([...a.instanceColor.array], [...b.instanceColor.array]);
    assert.notDeepEqual([...a.instanceColor.array], [...c.instanceColor.array]);
    assert.throws(() => studio.createBuilding({style:'absent'}), /Unknown/);
    assert.throws(() => studio.createBuilding({width:-1}), /width/);
    assert.throws(() => studio.createBuilding({floors:0}), /floors/);
    assert.throws(() => studio.createBuilding({height:4,floors:3}), /each floor/);
    studio.dispose();
    assert.throws(() => studio.createBuilding(), /disposed/);
});

test('studio shares and disposes resources without destroying sibling instances early', () => {
    const studio = createBuildingStudio(), a=studio.createBuilding(), b=studio.createBuilding();
    assert.equal(a.children[0].geometry, b.children[0].geometry);
    assert.equal(a.children[0].material, b.children[0].material);
    let disposals=0; a.children[0].geometry.addEventListener('dispose', () => disposals++);
    a.getObjectByName('Windows').dispose();
    assert.equal(disposals,0); studio.dispose(); studio.dispose(); assert.equal(disposals,1);
});

function canvasStub() {
    const ctx = new Proxy({ measureText: () => ({ width: 300 }), createLinearGradient: () => ({ addColorStop() {} }) },
        { get: (target, key) => key in target ? target[key] : () => {} });
    return { width: 0, height: 0, getContext: () => ctx };
}
function colliders(group) {
    const out=[];
    function visit(node,excluded=false) { excluded ||= !!node.userData?.noCollision; if(node.isMesh && !excluded) out.push(node); for(const child of node.children)visit(child,excluded); }
    visit(group); return out;
}

test('the actual Montréal and Vegas scenes use studio façades and preserve their arrival routes', async () => {
    const previous = globalThis.document;
    globalThis.document = { createElement: name => { if (name !== 'canvas') throw new Error(name); return canvasStub(); } };
    try {
        for (const [Ctor, expected, start] of [[VegasStrip,10,new THREE.Vector3(0,1.7,0)],[Montreal,8,new THREE.Vector3(-24,1.7,0)]]) {
            const group = new THREE.Group(), location = new Ctor(group, () => 0); await location.generate(); group.updateMatrixWorld(true);
            let buildings=0; group.traverse(object => { if(object.userData?.building) buildings++; });
            assert.equal(buildings, expected);
            const hit = new THREE.Raycaster(start,new THREE.Vector3(1,0,0),0,30).intersectObjects(colliders(group), false)[0];
            assert(!hit, `${Ctor.name} has an obstructed arrival`);
            location.dispose();
        }
    } finally { globalThis.document = previous; }
});
