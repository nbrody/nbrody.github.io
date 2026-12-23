import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/player.js';

const player = () => Object.assign(Object.create(Player.prototype), { enabled: true, canvas: {}, yaw: 0, pitch: 0, minPitch: -1.4, maxPitch: 1.4,
    mouseSensitivity: .002, dragSensitivity: .004, drag: null, dragged: false, keys: {} });
const at = (clientX, clientY, more) => ({ clientX, clientY, button: 0, buttons: 1, pointerType: 'mouse', ...more });

test('dragging turns the camera when the pointer is not locked', () => {
    globalThis.document = { pointerLockElement: null }; const p = player();
    p.onDragMove(at(50, 0)); assert.equal(p.yaw, 0);                       // no button held on the canvas
    p.onDragStart(at(100, 100)); assert.equal(p.dragged, false);
    p.onDragMove(at(150, 75)); assert.ok(Math.abs(p.yaw + .2) < 1e-9 && Math.abs(p.pitch - .1) < 1e-9); assert.equal(p.dragged, true);
    p.onDragMove(at(150, -9000)); assert.equal(p.pitch, 1.4);              // never flips over
    p.enabled = false; p.onDragMove(at(300, 0)); assert.equal(p.drag, null);  // paused in the middle of a drag
});

test('a locked pointer looks by movement and ignores drags; a still click is not a drag', () => {
    const p = player(); globalThis.document = { pointerLockElement: p.canvas };
    p.onDragStart(at(0, 0)); assert.equal(p.drag, null);
    p.onMouseMove({ movementX: 10, movementY: 0 }); assert.ok(Math.abs(p.yaw + .02) < 1e-9);
    globalThis.document.pointerLockElement = null; p.onMouseMove({ movementX: 10, movementY: 0 }); assert.ok(Math.abs(p.yaw + .02) < 1e-9);
    p.onDragStart(at(0, 0)); p.onDragMove(at(1, 1)); assert.equal(p.dragged, false);
    p.disable(); assert.equal(p.drag, null);
});
