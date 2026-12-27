// node --test tests/wasmKernels.test.mjs
// Differential and edge-case tests comparing WASM kernels against JS fallbacks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWasmReady } from '../wasm/kernels.js';
import {
    enumerateFelsch,
    enumerateFelschAugmented,
    subgroupPresentation,
    expressGenerators,
} from '../js/felsch.js';
import {
    enumerateFelsch as enumerateInvFelsch,
    enumerateHLT as enumerateInvHLT,
    enumerateInvolutions,
} from '../js/modularIndex.js';
import { enumerateGeneral } from '../js/bianchi.js';
import { RewritingSystem, pruneRelators } from '../js/rewriting.js';

let seed = 1337;
const rand = (k) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % k;
};
const randWord = (nLetters, len) => Array.from({ length: len }, () => rand(nLetters));

test('kernels.wasm is loaded and active in Node.js', () => {
    assert.equal(isWasmReady(), true);
});

test('felsch.enumerateFelsch: differential WASM vs JS and edge cases', () => {
    // 0 generators edge case
    assert.deepEqual(
        enumerateFelsch(0, [], [], { wasm: true }),
        enumerateFelsch(0, [], [], { wasm: false }),
    );
    // Empty relators on 1 generator with trivial subgroup
    assert.deepEqual(
        enumerateFelsch(1, [], [[0]], { wasm: true }),
        enumerateFelsch(1, [], [[0]], { wasm: false }),
    );

    const PSL2Z_RELS = [[0, 0], [2, 2, 2]];
    for (let t = 0; t < 30; t++) {
        const sub = Array.from({ length: 2 + rand(2) }, () => randWord(4, 1 + rand(7)));
        const j = enumerateFelsch(2, PSL2Z_RELS, sub, { maxCosets: 5000, seconds: 2, wasm: false });
        const w = enumerateFelsch(2, PSL2Z_RELS, sub, { maxCosets: 5000, seconds: 2, wasm: true });
        assert.equal(w.index, j.index);
        assert.equal(w.limit, j.limit);
        if (w.index) assert.deepEqual(w.table, j.table);
    }

    // Coset limit hit on infinite quotient
    const limCosets = enumerateFelsch(2, [], [], { maxCosets: 20, wasm: true });
    assert.equal(limCosets.limit, 'cosets');
    assert.equal(limCosets.defined, 20);

    // Time limit hit when seconds = 0 on an infinite group
    const limTime = enumerateFelsch(2, [], [], { maxCosets: 1000000, seconds: 0, wasm: true });
    assert.equal(limTime.limit, 'time');
});

test('felsch.enumerateFelschAugmented: differential WASM vs JS, skipped words, limits, concurrent handles', () => {
    const RELS = [[0, 0], [2, 2, 2]]; // PSL2(Z)
    // Subgroup list with an empty-after-reduction word in the middle: preserves ±(s+1) indices!
    const SUB = [[0, 2], [0, 1], [2, 0, 2]]; // [0,1] cancels to empty -> skipped; 3rd word must be letter ±3
    const j = enumerateFelschAugmented(2, RELS, SUB, { maxCosets: 5000, seconds: 2, wasm: false });
    const w = enumerateFelschAugmented(2, RELS, SUB, { maxCosets: 5000, seconds: 2, wasm: true });
    assert.equal(w.index, j.index);
    assert.equal(w.defined, j.defined);
    assert.deepEqual(w.table, j.table);
    assert.deepEqual(w.live, j.live);
    assert.deepEqual(w.defs, j.defs);

    // Verify expand, length, traceWord match
    for (let c = 0; c < w.index; c++) {
        for (let x = 0; x < 4; x++) {
            assert.equal(w.length(w.labels[c][x]), j.length(j.labels[c][x]));
            assert.deepEqual(w.expand(w.labels[c][x]), j.expand(j.labels[c][x]));
        }
    }
    assert.deepEqual(w.traceWord(0, [0, 2, 0, 2]), j.traceWord(0, [0, 2, 0, 2]));
    // maxLength overflow returns null / { word: null, end: -1 }
    const bigNode = w.labels.flat().find((id) => (w.expand(id)?.length ?? 0) > 0);
    assert.equal(w.expand(bigNode, 0), null);
    assert.deepEqual(w.traceWord(0, [0, 2, 0, 2], 0), { word: null, end: -1 });
    // After failing with maxLength = 0, expanding again with default maxLength must succeed
    assert.ok(w.expand(bigNode).length > 0);

    // maxNodes limit
    const lblLim = enumerateFelschAugmented(2, RELS, [[0, 2, 0, 2, 2]], { maxNodes: 5, wasm: true });
    assert.equal(lblLim.limit, 'labels');

    // Concurrent handles: earlier rewrite closure must remain valid after newer enumerations
    const p1j = subgroupPresentation(2, RELS, [[0, 2], [2, 0]], { wasm: false });
    const p2j = subgroupPresentation(2, RELS, [[0], [2, 2]], { wasm: false });
    const p1 = subgroupPresentation(2, RELS, [[0, 2], [2, 0]], { wasm: true });
    const p2 = subgroupPresentation(2, RELS, [[0], [2, 2]], { wasm: true });
    const e3 = expressGenerators(2, RELS, [[0], [2]], { wasm: true });
    assert.equal(e3.index, 1);
    assert.ok(p1.index && p2.index);
    assert.deepEqual(p1.rewrite([0, 2, 2, 0]), p1j.rewrite([0, 2, 2, 0]));
    assert.deepEqual(p2.rewrite([0, 2, 2, 0]), p2j.rewrite([0, 2, 2, 0]));
});

test('modularIndex.enumerateFelsch / enumerateHLT / enumerateInvolutions: differential WASM vs JS', () => {
    const PGL2Z_RELS = [[0, 1, 0, 1], [1, 2, 1, 2, 1, 2]];
    for (let t = 0; t < 25; t++) {
        const sub = Array.from({ length: 2 + rand(2) }, () => randWord(3, 1 + rand(8)));
        const jf = enumerateInvFelsch(3, PGL2Z_RELS, sub, { maxCosets: 5000, seconds: 2, wasm: false });
        const wf = enumerateInvFelsch(3, PGL2Z_RELS, sub, { maxCosets: 5000, seconds: 2, wasm: true });
        assert.equal(wf.index, jf.index);
        assert.equal(wf.limit, jf.limit);
        if (wf.index) assert.deepEqual(wf.table, jf.table);

        const jh = enumerateInvHLT(3, PGL2Z_RELS, sub, { maxCosets: 5000, seconds: 2, wasm: false });
        const wh = enumerateInvHLT(3, PGL2Z_RELS, sub, { maxCosets: 5000, seconds: 2, wasm: true });
        assert.equal(wh.index, jh.index);
        assert.equal(wh.limit, jh.limit);
        if (wh.index) assert.deepEqual(wh.table, jh.table);

        const wi = enumerateInvolutions(3, PGL2Z_RELS, sub, { maxCosets: 5000, seconds: 2, wasm: true });
        if (wf.index) assert.equal(wi.index, wf.index);
    }

    assert.equal(enumerateInvFelsch(3, [], [], { maxCosets: 15, wasm: true }).limit, 'cosets');
    assert.equal(enumerateInvHLT(3, [], [], { maxCosets: 15, wasm: true }).limit, 'cosets');
});

test('bianchi.enumerateGeneral: differential WASM vs JS', () => {
    // PSL2(Z[i]) relators (4 generators = 8 letters)
    const RELS = [
        [1, 1], [7, 7], [7, 1, 7, 1], [2, 7, 2, 7], [4, 7, 4, 7],
        [7, 7, 1, 1], [6, 2, 7, 2], [4, 2, 7, 4, 2, 7],
        [4, 7, 4, 7, 1, 1], [2, 1, 2, 1, 2, 1], [4, 7, 1, 4, 7, 1, 4, 7, 1],
    ];
    // Finite index subgroup of PSL2(Z[i]): generated by a, t^2, u^2, l, t u t^-1 ...
    const sub = [[0], [2, 2], [4, 4], [6], [2, 4, 3], [4, 2, 5]];
    const j = enumerateGeneral(4, RELS, sub, { maxCosets: 10000, seconds: 3, wasm: false });
    const w = enumerateGeneral(4, RELS, sub, { maxCosets: 10000, seconds: 3, wasm: true });
    assert.equal(w.index, j.index);
    assert.equal(w.defined, j.defined);
    assert.deepEqual(w.table, j.table);

    assert.equal(enumerateGeneral(2, [], [], { maxCosets: 15, wasm: true }).limit, 'cosets');
});

test('rewriting.RewritingSystem and pruneRelators: exact parity WASM vs JS', () => {
    // S4 normal forms and exact work/live/truncated parity
    const S4 = [[1, 1], [2, 2, 2], [1, 2, 1, 2, 1, 2, 1, 2]];
    for (const useWasm of [false, true]) {
        const S = new RewritingSystem(2, { maxRules: 5000, maxLen: 20, wasm: useWasm });
        for (const r of S4) S.addRelator(r);
        assert.equal(S.complete(), true);
        assert.equal(S.truncated, false);
        assert.equal(S.kills([1, 2, 1, 2, 1, 2, 1, 2]), true);
        assert.equal(S.kills([1, 2]), false);
    }

    const jS = new RewritingSystem(2, { maxRules: 5000, maxLen: 20, wasm: false });
    const wS = new RewritingSystem(2, { maxRules: 5000, maxLen: 20, wasm: true });
    for (const r of S4) { jS.addRelator(r); wS.addRelator(r); }
    assert.equal(wS.complete(), jS.complete());
    assert.equal(wS.live, jS.live);
    assert.equal(wS.work, jS.work);
    for (let t = 0; t < 30; t++) {
        const word = Array.from({ length: 1 + rand(12) }, () => (rand(2) + 1) * (rand(2) ? 1 : -1));
        assert.deepEqual(wS.reduce(word), jS.reduce(word));
    }

    // Inclusion overlap
    const jInc = new RewritingSystem(3, { maxRules: 500, maxLen: 16, wasm: false });
    const wInc = new RewritingSystem(3, { maxRules: 500, maxLen: 16, wasm: true });
    for (const S of [jInc, wInc]) {
        S.addRelator([1, 2, 2, 1, -3]);
        S.addRelator([2, 2]);
        S.complete();
    }
    assert.deepEqual(wInc.reduce([1, 1]), jInc.reduce([1, 1]));
    assert.deepEqual(wInc.reduce([1, 1]), wInc.reduce([3]));

    // Truncation by maxWork
    const jTr = new RewritingSystem(2, { maxWork: 50, wasm: false });
    const wTr = new RewritingSystem(2, { maxWork: 50, wasm: true });
    for (const r of S4) { jTr.addRelator(r); wTr.addRelator(r); }
    assert.equal(wTr.complete(), jTr.complete());
    assert.equal(wTr.truncated, true);
    assert.equal(wTr.truncated, jTr.truncated);

    // pruneRelators parity on redundant PSL(2,7) relators
    const psl27 = [
        [1, 1],
        [2, 2, 2],
        [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2],
        [1, -2, 1, 2, 1, -2, 1, 2, 1, -2, 1, 2, 1, -2, 1, 2],
        [1, 1, 2, 2, 2],
        [2, 1, 1, -2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2],
    ];
    const jp = pruneRelators(2, psl27, { wasm: false });
    const wp = pruneRelators(2, psl27, { wasm: true });
    assert.deepEqual(wp.relators, jp.relators);
    assert.equal(wp.dropped, jp.dropped);
});
