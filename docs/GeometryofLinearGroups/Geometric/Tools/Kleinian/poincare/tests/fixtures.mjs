// Shared inputs for the worker, geometry and certificate suites.
import assert from 'node:assert/strict';
import { exampleLibrary } from '../js/groupLibrary.js';
import { buildGroup } from '../js/matrixInput.js';
import { serializeTowerContext } from '../js/tower.js';
import { Matrix2x2 } from '../js/math.js';
import { atPoint, matToArr, runCompute } from '../js/compute.js';
import { deserializeDomain } from '../js/domain.js';
import { auditGeometry, incidence } from '../js/audit.js';

export function example(name) {
    const ex = exampleLibrary.find(e => e.name === name);
    assert.ok(ex, `Unknown preset “${name}”`);
    return ex;
}

export function sourceFor({ name, mats, anti = [], consts = [] }) {
    return { mats, anti, consts: name === 'Hecke group' ? [['n', '5'], ...consts] : consts };
}

export function loadPreset(ex) {
    return { ...buildGroup(sourceFor(ex)), depth: ex.depth || 8 };
}

export function workerInput(matrices, { exactCtx, depth = 8, ford = null, B = Matrix2x2.identity(), gens = matrices } = {}) {
    return {
        gens: gens.map(matToArr), origGens: matrices.map(matToArr), B: matToArr(B),
        maxFaces: 96, maxDepth: depth, fullDirichlet: false, ford,
        exact: exactCtx ? serializeTowerContext(exactCtx) : null
    };
}

export function compute(matrices, options) {
    return runCompute(JSON.parse(JSON.stringify(workerInput(matrices, options))));
}

// Cache only static presets within one test file. Give each caller its own
// result and fresh Three.js objects, including when a Ford domain is requested.
const domains = new Map();
export function presetDomain(name, ford = null) {
    const key = JSON.stringify([name, ford]);
    if (!domains.has(key)) {
        const { matrices, exactCtx, depth } = loadPreset(example(name));
        domains.set(key, compute(matrices, { exactCtx, depth, ford }));
    }
    const out = structuredClone(domains.get(key));
    return { out, home: deserializeDomain(out.domain),
        ford: out.ford?.domain ? deserializeDomain(out.ford.domain) : null };
}

export function inputFor(source, point = [0, 0, 0]) {
    const { matrices, exactCtx } = buildGroup(source);
    return atPoint(workerInput(matrices, { exactCtx }), point);
}

export function certificate(source, point) {
    const input = inputFor(source, point);
    const { domain, report, arithmetic } = runCompute(input);
    const poly = incidence(deserializeDomain(domain).poly);
    const geometry = auditGeometry(input, domain, poly);
    return JSON.parse(JSON.stringify({ schema: 'poincare/1', source, input, domain, report, arithmetic, poly, geometry }));
}
