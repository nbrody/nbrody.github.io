// The coset-table form of a long presentation over a number field (opts.maxLetters): the same group as the
// written-out one. The table is an action of Λ on the cosets, the given generators fix coset 0, and
// Reidemeister–Schreier on it has the same H₁.
import test from 'node:test';
import assert from 'node:assert/strict';
import { presentationReportNumberRing } from '../js/numberRingPresentation.js';
import { localizedReport } from '../js/localizedPresentation.js';
import { reidemeisterSchreier, abelianInvariants } from '../js/presentation.js';
import { complete } from '../database/archive.js';

const letters = (w) => w.map((x) => (x > 0 ? 2 * x - 2 : -2 * x - 1));
function check(full, short) {
    assert.ok(!full.pres.error && full.pres.route !== 'table', full.pres.error);
    assert.equal(short.pres.route, 'table');
    assert.ok(complete(JSON.parse(JSON.stringify(short))));
    const { table, inputWords, index, abelian } = short.pres, { gens, relators } = short.lambda;
    assert.equal(index, full.pres.index);
    const walk = (i, w) => letters(w).reduce((j, x) => table[j][x], i);
    table.forEach((row, i) => row.forEach((j, x) => assert.equal(table[j][x ^ 1], i)));
    for (const w of relators) for (let i = 0; i < index; i++) assert.equal(walk(i, w), i);
    for (const w of inputWords) assert.equal(walk(0, w), 0);
    const RS = reidemeisterSchreier({ nLetters: 2 * gens.length, inv: (x) => x ^ 1, relators: relators.map(letters), table });
    const h1 = abelianInvariants(RS.gens.length, RS.relators);
    const plain = (a) => ({ rank: Number(a.rank), torsion: (a.torsion || []).map(Number) });
    assert.deepEqual(plain(h1), plain(full.pres.abelian));
    assert.deepEqual(plain(abelian), plain(full.pres.abelian));
}

test('PGL₂(ℤ[√2]): written out and as a table', () => {
    const rows = [['1', 'w', '0', '1'], ['1', '1', '0', '1'], ['0', '-1', '1', '0']];
    check(presentationReportNumberRing('w^2-2', rows, {}), presentationReportNumberRing('w^2-2', rows, { maxLetters: 1 }));
});

test('PGL₂(ℤ[√2][1/7]): written out and as a table', () => {
    const rows = [['1', 'w', '0', '1'], ['1', '1', '0', '1'], ['0', '-1', '1', '0'], ['3+w', '0', '0', '1']];
    check(localizedReport('w^2-2', rows, [7], {}), localizedReport('w^2-2', rows, [7], { maxLetters: 1 }));
});
