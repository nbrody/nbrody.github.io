import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Player } from '../js/player.js';
import { UCSCCampus } from '../js/santaCruz/ucscCampus.js';

const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { getElementById: () => prompt, addEventListener() {} };
function playerFor(group) {
    const scene = new THREE.Scene(); scene.add(group); scene.updateMatrixWorld(true);
    return new Player(new THREE.PerspectiveCamera(), {}, {}, group);
}

test('McHenry foundation is level across its full footprint and grades back to the hillside', () => {
    const campus = new UCSCCampus(new THREE.Group(), (x, z) => .08 * x + .06 * z + Math.sin(x * .03));
    const pad = campus.getTerrainHeight(0, -35);
    for (const [x,z] of [[-23,-53],[23,-53],[-23,-23],[36,-47],[36,5],[0,-16]]) {
        assert(Math.abs(campus.getTerrainHeight(x,z) - pad) < 1e-5, `uneven library base at ${x}, ${z}`);
    }
    assert.equal(campus._combinedHeight(80,40), campus._naturalHeight(80,40));
    const boundary = campus._combinedHeight(40,-35);
    const beyond = campus._combinedHeight(40.001,-35);
    assert(Math.abs(boundary - beyond) < .001, 'the foundation joins the landscape without a vertical seam');
    campus.treeNursery.dispose();
});

test('campus ground heights match rendered terrain triangles and terrain is excluded from wall collision', () => {
    const group = new THREE.Group();
    const campus = new UCSCCampus(group, (x,z) => 2 * Math.sin(x * .11) + Math.cos(z * .07));
    campus.createTerrain(); group.updateMatrixWorld(true);
    const terrain = group.children[0];
    assert.equal(terrain.userData.noCollision, true);
    for (const [x,z] of [[52.3,40.2],[-61.7,33.4],[71.4,-85.1],[0.7,0.3]]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x,100,z), new THREE.Vector3(0,-1,0));
        const hit = ray.intersectObject(terrain)[0];
        assert(hit, `no rendered terrain at ${x}, ${z}`);
        assert(Math.abs(hit.point.y - campus.getTerrainHeight(x,z)) < .001, `player and terrain differ at ${x}, ${z}`);
    }
    campus.treeNursery.dispose();
});

test('a player falling more than a metre in one frame lands on a crossed platform', () => {
    const group = new THREE.Group();
    const platform = new THREE.Mesh(new THREE.BoxGeometry(10,.5,10), new THREE.MeshBasicMaterial());
    platform.position.y = 2.75; group.add(platform);
    const player = playerFor(group); player.setTerrainFunction(() => 0); player.enable();
    player.localPosition.set(0, 5 + player.eyeHeight, 0); player.velocity.y = -60;
    player.update(.05);
    assert(Math.abs(player.localPosition.y - (3 + player.eyeHeight)) < 1e-6);
    assert.equal(player.velocity.y, 0); assert.equal(player.isGrounded, true);
});

test('flight from below does not teleport the player onto a platform above', () => {
    const group = new THREE.Group();
    const platform = new THREE.Mesh(new THREE.BoxGeometry(10,.5,10), new THREE.MeshBasicMaterial());
    platform.position.y = 5; group.add(platform);
    const player = playerFor(group); player.setTerrainFunction(() => 0); player.enable();
    player.localPosition.set(0, 1.7, 0); player.keys.fly = true;
    player.update(.05);
    assert(player.localPosition.y < 3);
});

test('large frame gaps do not produce runaway horizontal acceleration', () => {
    const player = playerFor(new THREE.Group()); player.setTerrainFunction(() => 0); player.enable();
    const start = player.localPosition.z;
    player.keys.forward = true; player.update(2);
    assert(player.velocity.z < 0 && player.velocity.z >= -player.walkSpeed);
    assert(Math.abs(player.localPosition.z - start) < 1);
});

test('McHenry approach treads are walkable without snagging on the handrail or ground', () => {
    const group = new THREE.Group();
    const campus = new UCSCCampus(group, (x,z) => .03*x + .04*z);
    campus.createTerrain(); campus.createArrivalCourt(); group.updateMatrixWorld(true);
    const player = playerFor(group); player.setTerrainFunction((x,z) => campus.getTerrainHeight(x,z));
    player.placeOnTerrain(-17, 32); player.enable(); player.yaw = 0; player.keys.forward = true;
    for (let i=0; i<250; i++) player.update(.02);
    assert(player.localPosition.z < 12, `blocked before ascending the steps: z=${player.localPosition.z}`);
    assert(player.localPosition.y - player.eyeHeight >= campus.getTerrainHeight(-17, player.localPosition.z) - .01);
    campus.dispose();
});

test('closer arrival has an open route between steps and the lawn', () => {
    const group = new THREE.Group();
    const campus = new UCSCCampus(group, (x,z) => .03*x + .04*z);
    campus.createTerrain(); campus.createArrivalCourt(); group.updateMatrixWorld(true);
    const player = playerFor(group); player.setTerrainFunction((x,z) => campus.getTerrainHeight(x,z));
    player.placeOnTerrain(-1.5, 17); player.enable(); player.yaw = 0; player.keys.forward = true;
    for (let i=0; i<130; i++) player.update(.02);
    assert(player.localPosition.z < 7, `arrival path blocked: z=${player.localPosition.z}`);
    campus.dispose();
});

test('regional Santa Cruz terrain mask fades both layers and restores original alpha exactly', async () => {
    const { SantaCruzTerrain } = await import('../js/santaCruz/santaCruz.js');
    const scene = new THREE.Scene(), terrain = new SantaCruzTerrain(scene);
    const makeLayer = () => {
        const geometry = new THREE.PlaneGeometry(20,20,4,4), colors = new Float32Array(25*4);
        for (let i=0; i<25; i++) { colors[i*4]=.2; colors[i*4+1]=.4; colors[i*4+2]=.1; colors[i*4+3]=.3+i/100; }
        geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
        const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()); mesh.rotation.x=-Math.PI/2;
        scene.add(mesh); return mesh;
    };
    terrain.terrainMesh = makeLayer(); terrain.shorelineMesh = makeLayer();
    const original = Array.from(terrain.shorelineMesh.geometry.attributes.color.array);
    terrain.setDetailMask({x:0,z:0,halfSize:8,blend:4});
    for (const mesh of [terrain.terrainMesh,terrain.shorelineMesh]) {
        const colors = mesh.geometry.attributes.color;
        assert.equal(colors.getW(12),0, 'center of the patch should be transparent');
        assert.equal(colors.getW(0),original[3], 'outside color must be preserved');
        assert(colors.getW(11) > 0 && colors.getW(11) < original[11*4+3], 'blend is gradual');
    }
    terrain.setDetailMask(null);
    assert.deepEqual(Array.from(terrain.shorelineMesh.geometry.attributes.color.array), original);
});

test('regional shoreline sampler matches its rendered triangles', async () => {
    const { SantaCruzTerrain } = await import('../js/santaCruz/santaCruz.js');
    const scene = new THREE.Scene(), terrain = new SantaCruzTerrain(scene);
    const geometry = new THREE.PlaneGeometry(20,20,4,4), pos = geometry.attributes.position;
    for (let i=0; i<pos.count; i++) pos.setZ(i, .03*pos.getX(i)**2 + .02*pos.getY(i)**2 + .09*pos.getX(i)*pos.getY(i));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    mesh.rotation.x=-Math.PI/2; mesh.position.set(7,.1,-9); scene.add(mesh); scene.updateMatrixWorld(true);
    terrain.shorelineMesh=mesh;
    for (const [x,z] of [[1.3,-14.1],[5.1,-10.7],[11.8,-3.7],[13.7,-4.6]]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0));
        const hit = ray.intersectObject(mesh)[0]; assert(hit);
        assert(Math.abs(hit.point.y-terrain.getRenderedElevationAtLocal(x,z))<.0001, `shoreline mismatch at ${x}, ${z}`);
    }
});

test('mapped campus buildings have level foundations and shared wayfinding assets', () => {
    const previous = globalThis.document.createElement;
    const context = { fillRect() {}, strokeRect() {}, fillText() {}, measureText(text) { return { width: text.length * 12 }; } };
    globalThis.document.createElement = () => ({ width: 0, height: 0, getContext: () => context });
    try {
        const group = new THREE.Group(), campus = new UCSCCampus(group, (x,z) => .03*x - .04*z + Math.sin(x*.1));
        campus.createCampusBuildings();
        const buildings = group.children.filter(child => child.userData.building);
        assert.deepEqual(buildings.map(building => building.userData.name), [
            'Academic Resources Center', 'Digital Arts Research Center', 'Elena Baskin Visual Arts Center',
            'Academic Resource Center Multipurpose Building', 'Elena Baskin Building B',
            'Elena Baskin Building G', 'Elena Baskin Building I', 'Elena Baskin Building J',
            'Media Theater', 'Hahn Student Services', 'Kerr Hall'
        ]);
        assert.equal(group.children.filter(child => child.userData.sign).length, buildings.length);
        group.updateMatrixWorld(true);
        for (const building of buildings) {
            const { width, depth } = building.userData.building;
            for (const x of [-width/2, 0, width/2]) for (const z of [-depth/2, 0, depth/2]) {
                const point = building.localToWorld(new THREE.Vector3(x, 0, z));
                assert(Math.abs(point.x) < 300 && Math.abs(point.z) < 300, `${building.userData.name} leaves the local tile`);
                assert(Math.abs(campus.getTerrainHeight(point.x, point.z)-building.position.y) < .001,
                    `${building.userData.name} is floating at ${point.x}, ${point.z}`);
                assert(campus.isNearBuilding(point.x, point.z), `${building.userData.name} is not protected from trees`);
            }
        }
        assert(buildings[0].position.z > 120 && buildings[1].position.x < -140 && buildings[2].position.x < -170);
        const named = name => buildings.find(building => building.userData.name === name);
        assert(named('Hahn Student Services').position.x > 160 && named('Hahn Student Services').position.z < -70);
        assert(named('Kerr Hall').position.x < -270 && named('Kerr Hall').position.z < -170);
        for (const [start, end] of campus.routeSegments()) for (let i = 0; i <= 100; i++) {
            const t = i / 100;
            const p = new THREE.Vector3(THREE.MathUtils.lerp(start.x, end.x, t), 0,
                THREE.MathUtils.lerp(start.z, end.z, t));
            for (const building of buildings) {
                const local = building.worldToLocal(p.clone()), { width, depth } = building.userData.building;
                assert(!(Math.abs(local.x) < width/2 + 1.7 && Math.abs(local.z) < depth/2 + 1.7),
                    `route runs through ${building.userData.name}`);
            }
        }
        campus.dispose();
    } finally { globalThis.document.createElement = previous; }
});

test('mixed forest protects the courtyard, buildings and paths and stays on the rendered ground', () => {
    const group = new THREE.Group(), campus = new UCSCCampus(group, (x,z) => .01*x - .02*z);
    campus.createRedwoods();
    const forest = group.getObjectByName('Nursery forest'), trees = forest.userData.plantings;
    assert(trees.length >= 350, 'forest needs enough trees to frame the campus');
    assert(new Set(trees.map(tree => tree.species)).size >= 5);
    assert(forest.children.length < trees.length, 'trees should be instanced across stands');
    for (const tree of trees) {
        assert(!campus.isNearBuilding(tree.x, tree.z));
        assert(!campus.isNearRoute(tree.x, tree.z, 9));
        assert(Math.abs(tree.y - campus.getTerrainHeight(tree.x, tree.z)) < 1e-6);
    }
    const ferns = group.getObjectByName('Forest sword ferns');
    assert(ferns?.isInstancedMesh && ferns.userData.noCollision && ferns.count > 100);
    campus.dispose();
});
