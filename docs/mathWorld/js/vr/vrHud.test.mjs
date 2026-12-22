import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVrHud, wrapText } from './vrHud.js';

const rendered = [];
const ctx = { clearRect() {}, fillRect() {}, strokeRect() {},
    fillText(text) { rendered.push(text); }, measureText(text) { return { width: text.length * 20 }; } };
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };

function fixture() {
    const scene = new THREE.Scene(); const rig = new THREE.Group(); const camera = new THREE.PerspectiveCamera();
    rig.position.set(45, 20, -10); rig.rotation.y = .65; camera.position.set(.2, 1.7, -.1);
    scene.add(rig); rig.add(camera); scene.updateMatrixWorld(true);
    const hud = createVrHud(rig, { camera });
    return { scene, rig, camera, hud };
}

test('help is placed in front of the tracked viewer and can be dismissed', () => {
    const { rig, camera, hud } = fixture(); hud.showHelp(); rig.updateMatrixWorld(true);
    const card = rig.children.find(o => o.isMesh && o.visible);
    assert(card, 'help panel exists in the scene');
    assert.equal(hud.getCardKind(), 'help');
    const eye = camera.getWorldPosition(new THREE.Vector3());
    const toCard = card.getWorldPosition(new THREE.Vector3()).sub(eye);
    const view = camera.getWorldDirection(new THREE.Vector3());
    assert(toCard.clone().normalize().dot(view) > .95, 'panel sits in front of the headset');
    assert(toCard.length() > 1.5 && toCard.length() < 3, 'panel is at a comfortable reading distance');
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(card.getWorldQuaternion(new THREE.Quaternion()));
    assert(normal.dot(toCard.clone().negate().normalize()) > .95, 'readable front faces the headset');
    hud.hideInfo(); assert.equal(hud.isInfoVisible(), false); hud.dispose();
});

test('in-world information and prompt use landmark text and do not remain on disposal', () => {
    const { rig, hud } = fixture(); rendered.length = 0;
    hud.showInfo({name:'McHenry Library', type:'building', description:'A campus library and place to explore.'});
    assert(hud.isInfoVisible()); assert(rendered.includes('McHenry Library'));
    assert(rendered.some(s => s.includes('campus library')));
    hud.showPrompt('Trigger · Read');
    assert.equal(rig.children.filter(o => o.isMesh && o.visible).length, 1, 'prompt does not overlap a card');
    hud.hideInfo(); hud.showPrompt('Trigger · Read');
    assert.equal(rig.children.filter(o => o.isMesh && o.visible).length, 1);
    hud.dispose(); assert.equal(rig.children.filter(o => o.isMesh).length, 0);
});

test('long landmark descriptions wrap and truncate to fit', () => {
    const lines = wrapText(ctx, 'A long landmark description containing multiple words', 220, 3);
    assert(lines.length <= 3); assert(lines.at(-1).endsWith('…'));
    assert(lines.every(line => ctx.measureText(line).width <= 220));
});
