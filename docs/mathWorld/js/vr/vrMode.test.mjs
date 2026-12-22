import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Player } from '../player.js';
import { VRMode, findGroundTarget, readStick, snapTurnAroundHead } from './vrMode.js';

const context = { clearRect() {}, fillRect() {}, strokeRect() {}, fillText() {}, measureText(s) { return { width: s.length * 18 }; } };
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { createElement: () => ({ getContext: () => context }), getElementById: () => prompt, addEventListener() {} };

function makeFixture() {
    const scene = new THREE.Scene(), locationGroup = new THREE.Group(), camera = new THREE.PerspectiveCamera();
    scene.add(locationGroup, camera);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(5, 3, .1), new THREE.MeshBasicMaterial());
    wall.position.set(0, 1.5, -3); locationGroup.add(wall); scene.updateMatrixWorld(true);
    const world = { scene, camera, locationGroup, currentLocationId: 'mchenryLibrary', isRunning: true, hideInfoCard() {} };
    const player = new Player(camera, {}, world, locationGroup); world.player = player;
    player.setTerrainFunction(() => 0); player.localPosition.set(0, player.eyeHeight, 0); player.enabled = true;
    const controllers = [new THREE.Group(), new THREE.Group()];
    const listeners = new Map();
    const session = { addEventListener(type, cb) { listeners.set(type, cb); }, removeEventListener(type) { listeners.delete(type); }, async end() { listeners.get('end')?.(); } };
    const xr = { getController: n => controllers[n], getReferenceSpace: () => ({}), updateCamera(cam) { cam.position.set(.25, 1.65, .1); cam.updateMatrixWorld(true); }, async setSession() {} };
    world.renderer = { xr };
    const calls = [];
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { xr: { requestSession(mode, options) { calls.push({mode, options}); return Promise.resolve(session); } } } });
    const vr = new VRMode(world, { onStart: () => calls.push('start'), onEnd: () => calls.push('end') });
    const frame = { getViewerPose: () => ({ transform: { position: { x: .25, y: 1.65, z: .1 }, orientation: { x: 0, y: 0, z: 0, w: 1 } } }) };
    return { world, player, wall, vr, frame, session, controllers, calls };
}

test('xr-standard thumbsticks have a deadzone and use the correct axes', () => {
    assert.deepEqual(readStick({ gamepad: { axes: [1, 1, .05, -.05] } }), { x: 0, y: 0 });
    assert.deepEqual(readStick({ gamepad: { axes: [0, 0, 0, -1] } }), { x: 0, y: -1 });
    assert.deepEqual(readStick(null), { x: 0, y: 0 });
});

test('snap turn pivots around the tracked headset even if it is offset in the room', () => {
    const rig = new THREE.Group(); rig.position.set(5, 1, -8); rig.updateMatrixWorld(true);
    const localHead = new THREE.Vector3(.7, 1.6, -.3); const head = rig.localToWorld(localHead.clone());
    snapTurnAroundHead(rig, head, Math.PI / 6);
    assert(rig.localToWorld(localHead.clone()).distanceTo(head) < 1e-8);
});

test('teleport ray finds offset terrain and rejects an upward ray', () => {
    const group = new THREE.Group(); group.position.set(3, 4, 8); group.updateMatrixWorld(true);
    const hit = findGroundTarget(new THREE.Vector3(3, 6, 8), new THREE.Vector3(0, -1, -1), group, () => 0);
    assert(hit); assert(Math.abs(hit.world.y - 4) < 1e-8);
    assert.equal(findGroundTarget(new THREE.Vector3(3, 6, 8), new THREE.Vector3(0, 1, -1), group, () => 0), null);
});

test('VR requests directly, uses tracked floor pose and restores desktop when the session ends', async () => {
    const { world, player, vr, session, frame, controllers, calls } = makeFixture();
    const pending = vr.enter();
    assert.equal(calls[0].mode, 'immersive-vr', 'session request is made during the gesture');
    assert.deepEqual(calls[0].options.requiredFeatures, ['local-floor']);
    await pending;
    assert(vr.active); assert.equal(player.enabled, false); assert.equal(world.isRunning, false);
    controllers[0].dispatchEvent({ type: 'connected', data: { handedness: 'left', gamepad: { axes: [0, 0, 0, -1] } } });
    vr.update(.05, frame);
    assert(Math.abs(vr.lastHeadWorld.y - 1.65) < 1e-8, 'head height comes from XR rather than an extra player eye offset');
    assert(vr.hud.isInfoVisible()); vr.hud.hideInfo();
    const before = vr.lastHeadWorld.z; vr.update(.05, frame);
    assert(vr.lastHeadWorld.z < before, 'left stick walks forward');
    controllers[0].dispatchEvent({ type: 'disconnected' });
    assert.equal(vr._source('left'), null);
    await session.end();
    assert(!vr.active); assert.equal(cameraParent(world.camera), world.scene); assert(player.enabled); assert(world.isRunning);
    assert.deepEqual(calls.slice(1), ['start', 'end']);
});
function cameraParent(camera) { return camera.parent; }

test('teleport rejects a target beyond a wall using the full swept collision path', async () => {
    const { world, vr, frame, session, controllers } = makeFixture();
    await vr.enter(); vr.update(.016, frame); vr.hud.hideInfo();
    const c = controllers[1];
    c.dispatchEvent({ type: 'connected', data: { handedness: 'right', gamepad: { axes: [0, 0, 0, 0] } } });
    c.position.set(0, 1.4, 0); c.rotation.x = -Math.atan2(1.4, 6);
    world.scene.updateMatrixWorld(true);
    assert.equal(vr._aim(vr.controllers[1]), null, 'the destination lies beyond a solid wall');
    await session.end();
});

test('failed renderer setup unwinds the rig and restores desktop state', async () => {
    const { world, player, vr, calls } = makeFixture();
    world.renderer.xr.setSession = async () => { throw new Error('headset setup failed'); };
    await assert.rejects(vr.enter(), /headset setup failed/);
    assert.equal(vr.active, false); assert.equal(world.camera.parent, world.scene);
    assert.equal(player.enabled, true); assert.equal(world.isRunning, true);
    assert.equal(vr.controllers.length, 0); assert.equal(vr.rig.parent, null);
    assert.deepEqual(calls.slice(1), ['start', 'end']);
});

test('failure during startup also unwinds partially initialized state', async () => {
    const { world, player, vr } = makeFixture();
    vr.onStart = () => { throw new Error('startup failed'); };
    await assert.rejects(vr.enter(), /startup failed/);
    assert.equal(vr.active, false); assert.equal(world.camera.parent, world.scene);
    assert.equal(player.enabled, true); assert.equal(world.isRunning, true);
    assert.equal(vr.controllers.length, 0); assert.equal(vr.rig.parent, null);
});

test('VR does not execute scene-changing interaction handlers', async () => {
    const { vr, frame, session } = makeFixture();
    await vr.enter(); vr.update(.016, frame); vr.hud.hideInfo();
    let called = false;
    vr._aim = () => ({ type: 'interaction', object: { userData: { name: 'Door', interiorId: 'library', onInteract() { called = true; } } } });
    vr._select(vr.controllers[0]);
    assert.equal(called, false); assert(vr.hud.isInfoVisible());
    await session.end();
});

test('VR follows a nearby bridge deck without snapping up from underneath', async () => {
    const { world, player, vr, frame, session } = makeFixture();
    world.locationContent = { getBridgeSurfaceHeight: (x, z) =>
        Math.abs(x) < 2 && Math.abs(z) < 2 ? .25 : null };
    await vr.enter();
    vr.update(.016, frame);
    assert(Math.abs(vr.rig.position.y - .25) < 1e-8);
    assert(Math.abs(player.localPosition.y - (player.eyeHeight + .25)) < 1e-8);
    const hit = findGroundTarget(new THREE.Vector3(.25, 1.65, .1),
        new THREE.Vector3(0, -1, 0), player.locationGroup, (x, z) => vr._floorAt(x, z));
    assert(hit && Math.abs(hit.local.y - .25) < 1e-8, 'teleport targets the walkable deck');
    world.locationContent.getBridgeSurfaceHeight = () => 4;
    vr.rig.position.y = 0;
    assert.equal(vr._floorAt(0, 0), 0, 'a bridge overhead is not a floor');
    await session.end();
});
