import test from 'node:test';
import assert from 'node:assert/strict';
import { takeRecovery, noteCrash, watchGraphics } from '../js/graphicsRecovery.js';

const store = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('a crashed place reopens once, and later loads stay light', () => {
    const s = store();
    assert.deepEqual(takeRecovery(s), { id: null, lite: false });
    assert.equal(noteCrash('vieuxMontreal', s, 1000), true);
    assert.deepEqual(takeRecovery(s), { id: 'vieuxMontreal', lite: true });
    assert.deepEqual(takeRecovery(s), { id: null, lite: true });
});

test('repeated crashes stop reloading, and old ones are forgotten', () => {
    const s = store();
    assert.equal(noteCrash('a', s, 0), true); takeRecovery(s);
    assert.equal(noteCrash('a', s, 1000), true); takeRecovery(s);
    assert.equal(noteCrash('a', s, 2000), false);
    assert.equal(noteCrash('a', s, 400000), true);
});

test('without storage there is no reload loop', () => {
    assert.equal(noteCrash('a', null), false);
    assert.deepEqual(takeRecovery(null), { id: null, lite: false });
});

test('a lost context shows a message and reloads one time', async () => {
    const canvas = new EventTarget(), s = store(); let shown = 0, reloads = 0, gaveUp = 0;
    globalThis.document ??= { visibilityState: 'visible', addEventListener() {} };
    watchGraphics(canvas, { place: () => 'boardwalk', onCrash: () => shown++, onGiveUp: () => gaveUp++, reload: () => reloads++, store: s });
    const lost = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(lost); canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    await new Promise(r => setTimeout(r, 1300));
    assert.equal(lost.defaultPrevented, true); assert.deepEqual([shown, reloads, gaveUp], [1, 1, 0]);
    assert.equal(takeRecovery(s).id, 'boardwalk');
});
