import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chapters, steps, searchSteps } from '../js/guide.js';

test('guide steps have distinct resume targets and actionable instructions', () => {
    assert.equal(new Set(steps.map(s => s.target)).size,steps.length);
    for (const chapter of chapters) {
        assert.ok(chapter.steps.length);
        for (const s of chapter.steps) assert.ok(s.title && s.explanation && s.action);
    }
});

test('common help searches lead directly to the feature', () => {
    for (const [term,control] of [
        ['duality','#duality'], ['Delaunay','[data-domain="delaunay"]'],
        ['cusps','#toggle-cusp'], ['SVG','#save-svg'], ['matrices','#matrixInputs'],
        ['word length','#wordLength'], ['stabilizers','#stabilizer-info'],
        ['words','#word-input'], ['keyboard shortcuts','#copy-link'],
        ['illustration','#illustration'], ['Tie Dye','#toggle-mirror'],
        ['3mf','#export-3mf'], ['Cayley','#cayley-s']
    ]) assert.equal(searchSteps(term)[0]?.target.split('|')[0],control,term);
    assert.equal(searchSteps('Poincare').length,searchSteps('Poincaré').length);
    assert.deepEqual(searchSteps('a nonsense query'),[]);
});

test('every guide step has an anchor in the page even before results arrive', () => {
    const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
    for (const {target} of steps) {
        const present = target.split('|').some(selector => {
            if (selector.startsWith('#')) return html.includes('id="'+selector.slice(1)+'"');
            if (selector.startsWith('[')) return html.includes(selector.slice(1,-1));
            return html.includes('class="'+selector.slice(1)+'"');
        });
        assert.ok(present,target);
    }
});
