// Shared links restore matrix entries through MathQuill, which writes \text{…}
// into the page as HTML.   node --test tests/html-sanitize.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { safeLatex } from '../js/matrixInput.js';

test('permalink and paste latex cannot carry tags into MathQuill', () => {
    const evil = '\\text{<img src=x onerror="alert(1)">}';
    assert.doesNotMatch(safeLatex(evil), /[<>"&]/);
    assert.equal(safeLatex('w**2+\\frac{1}{2}'), 'w^2+\\frac{1}{2}');
    assert.equal(safeLatex('1+i'), '1+i');
});
