import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeShare, decodeShare, previewName } from '../js/share.js';

const view = { dep: 3, N: 5, lam: 0.8, h: -1, edges: 'q', base: 'disk', far: true, hor: false,
    ortho: true, dur: 1.2, palette: 'iris', rule: 'type', carry: false };
const camera = { target: [0, 1, -2], dir: [0, 0, 1], size: 3.25 };
const state = { v: 1, view, mats: [['1', '\\omega', '0', '1']], example: '0', word: [-1], a: 'π+ω',
    collapse: 1, camera, source: camera, preset: 'jewels', trace: { samples: 80 } };
const token = encodeShare(state);
assert.match(token, /^2\.[A-Za-z0-9_-]+$/);
assert.deepEqual(decodeShare(token), state);
assert.deepEqual(decodeShare(encodeURIComponent(JSON.stringify(state))), state);

const cards = new Set();
for (const [field, base] of [['Q', 'half'], ['Q', 'disk'], ['i', 'half'], ['omega', 'half']]) {
    for (const ortho of [true, false]) for (const light of [true, false]) for (const collapse of [0, 1]) {
        const name = previewName(field, { ortho, base }, collapse, light);
        cards.add(name);
        const root = new URL('../../../../../2d/' + name, import.meta.url);
        const html = readFileSync(new URL(root.href + '.html'), 'utf8');
        assert.ok(html.includes('property="og:image" content="https://nbrody.github.io/2d/' + name + '.jpg"'));
        assert.ok(html.includes('theme=' + (light ? 'light' : 'dark')));
        if (field !== 'Q') assert.ok(html.includes('field=' + field));
        assert.ok(html.includes('location.hash'));
        assert.equal(readFileSync(new URL(root.href + '.jpg')).readUInt16BE(0), 0xffd8);
    }
}
assert.equal(cards.size, 32);
const panel = readFileSync(new URL('../js/panel.js', import.meta.url), 'utf8');
assert.match(panel, /export function safeLatex/);
assert.match(panel, /mf\.latex\(safeLatex\(initial\)\)/);
console.log('Legacy and compact links and all 32 preview cards passed');
