import test from 'node:test';
import assert from 'node:assert/strict';
import { createSign } from './signs.js';

const rendered = [];
globalThis.document = { createElement(type) {
    assert.equal(type, 'canvas');
    return { getContext() { return {
        fillRect() {}, strokeRect() {}, measureText(text) { return { width: text.length * 16 }; },
        fillText(text) { rendered.push(text); }
    }; } };
} };

test('wall signs keep their readable faces at the requested center', () => {
    rendered.length = 0;
    const sign = createSign({ title: 'Bibliothèque', subtitle: 'Place d’Armes', mount: 'wall', width: 6, height: 2, doubleSided: true });
    assert.equal(sign.getObjectByName('Sign post'), undefined);
    const face = sign.getObjectByName('Sign face'), back = sign.getObjectByName('Sign back face');
    assert.equal(face.position.y, 0); assert(face.position.z > 0); assert(back.position.z < 0);
    assert.equal(back.rotation.y, Math.PI);
    assert.equal(face.geometry.parameters.width, 6 * .97);
    assert(face.userData.noCollision);
    assert(rendered.includes('Bibliothèque')); assert(rendered.includes('Place d’Armes'));
});

test('ground posts and arrows carry the requested dimensions and text', () => {
    rendered.length = 0;
    const sign = createSign({ title: 'Trail', mount: 'post', width: 2, height: .8, postHeight: 2, arrow: 'right', preset: 'park' });
    assert.equal(sign.getObjectByName('Sign post').position.y, 1);
    assert.equal(sign.getObjectByName('Sign face').position.y, 2.4);
    assert(rendered.includes('Trail  →'));
});

test('invalid settings fail before any sign is created', () => {
    for (const options of [{ width: 0 }, { height: NaN }, { preset: 'missing' }, { mount: 'other' }, { arrow: 'up' }, { doubleSided: 'yes' }]) {
        assert.throws(() => createSign(options));
    }
});

test('UCSB and Steamer Lane wayfinding uses the shared sign assets', async () => {
    const THREE = await import('three');
    const { UCSBCampus } = await import('../../js/santaBarbara/ucsbCampus.js');
    const { SteamerLane } = await import('../../js/santaCruz/steamerLane.js');
    const campusGroup = new THREE.Group(), campus = new UCSBCampus(campusGroup);
    campus.getTerrainHeight = () => 0;
    campus.createSignage();
    assert.equal(campusGroup.children.length, 4);
    assert(campusGroup.children.every(item => item.userData.sign?.preset === 'civic'));
    assert(campusGroup.children.some(item => item.userData.name === '↑ Davidson Library'));
    const coastGroup = new THREE.Group(), coast = new SteamerLane(coastGroup);
    coast.createSignage(); coast._addMonarchInfoSign(0, 0);
    assert.equal(coastGroup.children.length, 3);
    assert(coastGroup.children.every(item => item.userData.sign?.preset === 'park' && item.userData.isInteractable));
    assert(coastGroup.children.some(item => item.userData.name === 'Monarch Butterfly Grove'));
});
