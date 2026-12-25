// Run after export-web.mjs. Verify the downloadable data independently
// of the preview, including every transition in a compact presentation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { verifyAction } from '../js/indexedSchreier.js';
import { complete } from './archive.js';
import { indexValue, verifiedPresentation } from './indices.js';

const read = name => fs.readFileSync(new URL('./web/' + name, import.meta.url));
const json = name => JSON.parse(read(name));
const { counts } = json('manifest.json');

function checkWords(words, m) {
    for (const w of words) {
        assert.ok(Array.isArray(w));
        for (const x of w) if (!Number.isInteger(x) || !x || Math.abs(x) > m) assert.fail('Invalid letter ' + x);
    }
}

function checkTable({ pres: p, lambda, g }) {
    const { table, inputWords } = p;
    const m = lambda.gens.length;
    checkWords(lambda.relators, m);
    checkWords(inputWords, m);
    assert.equal(inputWords.length, g.length);
    const walk = (i, w) => {
        for (const x of w) i = table[i][x > 0 ? 2*x-2 : -2*x-1];
        return i;
    };
    const seen = new Set([0]);
    for (const i of seen) {
        table[i].forEach((j, x) => {
            assert.equal(table[j]?.[x ^ 1], i);
            seen.add(j);
        });
        for (const w of lambda.relators) assert.equal(walk(i, w), i);
    }
    assert.equal(seen.size, p.index);
    for (const w of inputWords) assert.equal(walk(0, w), 0);
}

for (const suffix of ['', '-nf']) {
    const rows = new Map(json('results' + suffix + '.json').map(r => [r.key, r]));
    const previews = new Map(json('presentations' + suffix + '.json').map(p => [p.key, p]));
    const files = new Set();
    for (const [key, r] of rows) {
        const p = previews.get(key);
        if (r.verdict === 'open') assert.equal(indexValue(r, p), null);
        if (!verifiedPresentation(r, p)) continue;
        assert.ok(p.file, key);
        files.add(p.file);
    }
    let tables = 0, indexed = 0;
    const keys = new Set();
    for (const file of files) {
        for (const data of JSON.parse(gunzipSync(read('full/' + file)))) {
            const { key, pres: p } = data;
            const preview = previews.get(key);
            assert.equal(preview.file, file, key);
            assert.ok(!keys.has(key) && complete(data), key);
            assert.deepEqual(data.g, rows.get(key).g);
            assert.equal(p.index, preview.pres.index, key);
            if (!preview.alternate) {
                assert.equal(p.nRelators, preview.pres.nRelators, key);
                const first = preview.pres.relators;
                if (first) assert.deepEqual(p.relators.slice(0, first.length), first);
            }
            if (p.route === 'indexed') {
                const m=data.lambda.gens.length;
                checkWords(data.lambda.relators,m);
                checkWords(p.inputWords,m);
                assert.equal(p.inputWords.length,data.g.length);
                if (p.extension) checkWords([p.extension.square,...p.extension.pairs.flat()],m);
                verifyAction(data);
                indexed++;
            } else if (p.route === 'table') {
                checkTable(data);
                tables++;
            } else {
                checkWords(p.relators, p.gens.length);
                if (p.gamma) checkWords(p.gamma, p.gens.length);
            }
            keys.add(key);
        }
    }
    assert.equal(keys.size, suffix ? counts.downloadsNF : counts.downloadsQ);
    console.log(suffix ? 'Number fields' : 'Q', keys.size, 'downloads checked, including', tables, 'tables and', indexed, 'indexed presentations');
}
