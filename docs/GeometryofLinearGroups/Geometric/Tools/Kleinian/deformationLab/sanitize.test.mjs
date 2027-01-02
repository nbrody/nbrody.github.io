import test from 'node:test';
import assert from 'node:assert/strict';
import { safeLatex } from './sanitize.js';

test('safeLatex strips HTML that MathQuill would insert from a permalink', () => {
    const evil = String.raw`\text{<img id=xssprobe src=x onerror=document.documentElement.dataset.xss=1>}`;
    assert.equal(safeLatex(evil).includes('<'), false);
    assert.equal(safeLatex(evil).includes('>'), false);
    assert.doesNotMatch(safeLatex(evil), /[<>&"]/);
    assert.equal(safeLatex('ab'), 'ab');
    assert.equal(safeLatex('\\frac{1+\\sqrt{5}}{2}'), '\\frac{1+\\sqrt{5}}{2}');
    assert.equal(safeLatex('1+i'), '1+i');
});
