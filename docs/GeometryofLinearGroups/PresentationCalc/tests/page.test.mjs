// The page's control flow, in node (fixtures/fakePage.mjs).   node --test tests/page.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPage } from './fixtures/fakePage.mjs';
import { asLatex, cleanState, firstEmpty } from '../js/input.js';
import { mix } from '../js/zariskiView.js';
import { encodeState } from '../../Geometric/Tools/Kleinian/poincare/js/permalink.js';

const FIGURE_EIGHT = [[['1', '1', '0', '1'], ['1', '0', 'w', '1']], [{ name: 'w', poly: 'w^2+w+1', near: { re: -0.5, im: 0.87 } }]];

test('step 3 goes on to FlashBeam when the coset enumeration and the cusp search both fail', async () => {
    const page = await loadPage();
    page.setGroup([['0', '1', '-1', 'w/3'], ['1', '1', '-1', '0']], [{ name: 'w', poly: 'w^2+5', near: { re: 0, im: 2.236 } }]);
    page.m.compute();
    const answers = {
        numberRingWorker: { result: { applies: false } },
        quaternionWorker: { result: { index: null, error: 'the trace field has class number greater than 1', S: ['3'] } },
        cuspWorker: { result: { found: false } },
    };
    const asked = [];
    for (let k = 0; k < 40 && !page.worker('sarithWorker'); k++) {
        page.answerZariski();
        for (const [name, a] of Object.entries(answers)) {
            const w = page.worker(name);
            if (w) { asked.push(name); w.say(a); }
        }
        // no place at ∞ is discrete, so step 3 is a search
        page.worker('archWorker')?.say({ phase: 'done', cert: { nondiscrete: true, text: 'an elliptic of infinite order' }, summary: null });
        page.worker('finiteWorker')?.say({ msg: { type: 'done' } });
        await page.advance(1000);
    }
    assert.ok(page.worker('sarithWorker'), `FlashBeam starts (asked: ${asked.join(', ')})`);
    assert.equal(asked.filter((n) => n === 'quaternionWorker').length, 1, 'one coset enumeration');
    assert.equal(asked.filter((n) => n === 'cuspWorker').length, 1, 'one cusp search');
    assert.match(page.m.run().sarith.exactTried.error, /class number/, 'and the page still says why it failed');
});

test('no "No presentation found" while Poincaré is still working on a place settled by integrality', async () => {
    const page = await loadPage();
    page.setGroup(...FIGURE_EIGHT);
    page.m.compute();
    page.answerZariski();
    await page.advance(50);
    const arch = page.worker('archWorker');
    assert.ok(arch, 'Poincaré is running');
    for (const s of ['zariski', 'places', 'congruence', 'sarith']) page.m.setStep(s, 'yes', 'Settled');
    page.m.renderVerdict();
    assert.match(page.text('pres-rels'), /^Computing/);
    assert.equal(page.$('stop-btn').hidden, false, 'and it can be stopped');
    arch.say({ error: 'no domain' });
    for (const s of ['zariski', 'places', 'congruence', 'sarith']) page.m.setStep(s, 'yes', 'Settled');
    page.m.renderVerdict();
    assert.match(page.text('pres-rels'), /^No presentation found/);
    assert.equal(page.$('stop-btn').hidden, true);
});

test('no "No presentation found" while an elementary group is being presented', async () => {
    const page = await loadPage();
    page.setGroup([['6', '0', '0', '1'], ['1', '1', '0', '1']]);
    page.m.compute();
    for (let k = 0; k < 10 && !page.worker('elementaryWorker'); k++) {
        page.worker('compactWorker')?.say({ result: null });
        page.answerZariski();
        await page.advance(5000);
    }
    assert.ok(page.worker('elementaryWorker'), 'the elementary presentation is running');
    page.m.renderVerdict();
    assert.match(page.text('pres-rels'), /^Computing/);
});

test('an empty entry is not a 0', async () => {
    assert.equal(firstEmpty([['1', '1', '0', '1']]), null);
    assert.deepEqual(firstEmpty([['1', '1', '0', '1'], ['1', '\\ ', '1', '1']]), { gen: 1, entry: 1 });
    assert.deepEqual(firstEmpty([['1', '1', '0', '1'], ['', '', '', '']]), { gen: 1 });
    const page = await loadPage();
    page.setGroup([['1', '1', '0', '1'], ['1', '', '1', '1']]);
    page.m.compute();
    assert.equal(page.m.run(), null, 'nothing is computed');
    assert.match(page.text('compute-status'), /g_\{2\}.*has an empty entry/);
    // typed in full, it runs
    page.setGroup([['1', '1', '0', '1'], ['1', '0', '1', '1']]);
    page.m.compute();
    assert.ok(page.m.run());
});

test("a link's text never reaches the page as HTML", async () => {
    const evil = '\\text{<img src=x onerror="alert(1)">}';
    assert.doesNotMatch(asLatex(evil), /[<>"&]/);
    assert.equal(asLatex('w^12+\\frac{1}{2}'), 'w^{12}+\\frac{1}{2}');
    assert.doesNotMatch(mix(`$${evil}$ and ${evil}`), /<img/);
    // every way in, as MathQuill receives it
    const got = [];
    const MathQuill = { getInterface: () => ({ MathField: () => { let v = ''; return { latex: (x) => { if (x === undefined) return v; v = x; got.push(x); }, focus() { } }; } }) };
    await loadPage({ MathQuill, hash: encodeState({ v: 1, mats: [[evil, '1', '0', '1']], consts: [{ name: evil, poly: evil }, [evil, evil]] }) });
    assert.equal(got.length, 8);
    assert.ok(got.every((x) => !/[<>"&]/.test(x)), got.join(' '));
});

test('a link that is not of the right shape leaves a blank page that works', async () => {
    const good = { mats: [['1', 2, '0', '1']], consts: [['a', '3'], { name: 'w', poly: 'w^2+1', near: { re: 0, im: 1 } }] };
    assert.deepEqual(cleanState(good), { mats: [['1', '2', '0', '1']], anti: [false], consts: good.consts });
    for (const mats of [['x'], 'x', [['1', '1', '0']], [['1', '1', '0', {}]], [null]]) assert.equal(cleanState({ mats }), null);
    for (const consts of ['x', [null], [[{}, '1']], [{ name: 'w', poly: [] }]]) assert.equal(cleanState({ mats: good.mats, consts }), null);

    for (const hash of [encodeState({ v: 1, mats: ['x'] }), encodeState({ v: 1, gens: [1], consts: 5 }), encodeState({ v: 1, gens: 7 }), '#s=!!']) {
        const page = await loadPage({ hash });
        assert.equal(page.$('mats').children.length, 2, `two blank grids for ${hash}`);
        assert.match(page.text('compute-status'), /could not be read/);
    }
    // a good one runs
    const page = await loadPage({ hash: encodeState({ v: 1, mats: [['1', '1', '0', '1'], ['1', '0', '1', '1']] }) });
    await page.advance(200);
    assert.ok(page.m.run());
});
