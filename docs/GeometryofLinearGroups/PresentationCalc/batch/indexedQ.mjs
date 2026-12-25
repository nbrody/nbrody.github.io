// Recover missing presentations of rational groups already certified arithmetic.
// node batch/indexedQ.mjs [--keys FILE] [--check-only] [--limit N]
// Run export-web.mjs first so the previews reflect the current raw logs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { parseCliArgs } from './workerPool.mjs';
import { PRESENTATION_VERSION } from './presentations.mjs';
import { reduceToLambda } from '../js/sarithIndex.js';
import { kernelZero, engineLevels, fiveLink } from '../js/congruence.js';
import { jointIndex, certifyLevels } from '../js/congruenceChain.js';
import { rationalSchreier } from '../js/rationalSchreier.js';
import { verifyAction } from '../js/indexedSchreier.js';

const require = createRequire(import.meta.url);
globalThis.self = globalThis;
globalThis.NumberRingEngine = require('../../Algebraic/Tools/numberRings/ringEngine.js');
globalThis.PGL2Engine = require('../../Algebraic/Tools/zariskiClosure/pgl2Engine.js');
globalThis.ExprEngine = require('../../Algebraic/Tools/expressionParser/exprEngine.js');
const Z = require('../../Algebraic/Tools/zariskiClosure/zariskiInput.js');

export function recover(r) {
    if (r.verdict !== 'sarith' || r.degree !== 1 || r.sarith.quaternion || r.sarith.ring)
        throw Error('Requires an independently proved rational split arithmetic group');
    const t = Date.now();
    const S = (r.sarith.S || r.arith.S).map(Number);
    if (!S.length || S.some((p) => !Number.isSafeInteger(p) || p < 2)) throw Error('Invalid localization');
    const R = reduceToLambda(r.g, S);
    if (!R || R.reps.size > 2) throw Error('Unsupported parity quotient');
    const target = r.sarith.index;
    if (target && (r.sarith.kernelIndex ?? 1) !== R.reps.size) throw Error('Wrong parity kernel');
    const z = Z.analyze({ gens: R.kernelGens.map((m) => m.map(String)) });
    const C = z.arith?.congruence;
    if (!C || C.error) throw Error(C?.error || z.error || 'Missing prime support');
    const support = engineLevels(C, S, fiveLink(R.kernelGens, S));
    if (!target && (!C.complete || !support.certified || !['covered', 'cusp'].includes(r.sarith.status)))
        throw Error('Missing certified support or arithmeticity proof');
    const start = [...support.start];
    const { index, powers } = certifyLevels(R.kernelGens, S, start, target);
    const deeper = new Map(start);
    for (const p of [2, 3, 5]) if (!S.includes(p) && !deeper.has(p)) deeper.set(p, 1);
    for (const [p, e] of powers) deeper.set(p, Math.max(deeper.get(p) || 0, e));
    const extra = [...deeper].reverse().map(([p, e]) => [p, Math.max(e, p === 2 ? 2 : 1) + 1]);
    if (jointIndex(kernelZero(R.kernelGens, S), S, extra) !== index) throw Error('Index grew at deeper levels');
    const result = rationalSchreier(r.g, S, powers, index);
    verifyAction(result);
    result.pres.ms = Date.now() - t;
    result.pres.proof = { source: target ? 'recorded index' : 'arithmeticity and joint closure', powers, start };
    return result;
}

function withIndex(r, { pres: p }) {
    const levels = p.proof.powers.map(([prime, e]) => prime ** e);
    const sarith = {
        ...r.sarith,
        index: p.index,
        kernelIndex: p.kernelIndex,
        indexMethod: 'joint closure',
        S: r.sarith.S || r.arith.S,
        modulus: p.action.modulus,
    };
    let congruenceClosure = r.congruenceClosure;
    if (p.conjugatedAt.length) Object.assign(sarith, { frame: p.frame, conjugatedAt: p.conjugatedAt });
    if (!p.conjugatedAt.length && p.kernelIndex === 1) {
        if (congruenceClosure?.status === 'exact' && congruenceClosure.index !== p.index)
            throw Error('Conflict with previous exact closure');
        congruenceClosure = { ...congruenceClosure, status: 'exact', index: p.index, levels, notes: [], reason: null };
    }
    return { ...r, sarith, congruenceClosure };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const opt = parseCliArgs(process.argv.slice(2), { allowed: new Set(['keys', 'check-only', 'limit']) });
    const file = (name) => new URL('../database/' + name, import.meta.url);
    const read = (name) => fs.readFileSync(file(name), 'utf8');
    const done = new Set(
        JSON.parse(read('web/presentations.json'))
            .filter((p) => p.file)
            .map((p) => p.key),
    );
    const only = opt.keys ? new Set(fs.readFileSync(opt.keys, 'utf8').trim().split(/\r?\n/)) : null;
    const jobs = new Map();
    for (const line of read('results.jsonl').split('\n')) {
        if (!line.trim()) continue;
        const r = JSON.parse(line);
        if (r.verdict !== 'sarith' || r.degree !== 1 || (only ? !only.has(r.key) : done.has(r.key))) continue;
        if (!jobs.has(r.key) || jobs.get(r.key).at < r.at) jobs.set(r.key, r);
    }
    const append = (name, data) => fs.appendFileSync(file(name), JSON.stringify(data) + '\n');
    for (const r of [...jobs.values()].slice(0, opt.limit ? Number(opt.limit) : jobs.size)) {
        try {
            const data = recover(r);
            const at = new Date().toISOString();
            if (!opt['check-only']) {
                if (!r.sarith.index) append('results.jsonl', { ...withIndex(r, data), at });
                append('presentations.jsonl', { key: r.key, v: PRESENTATION_VERSION, at, ...data });
            }
            console.log(r.key, data.pres.index, data.pres.nRelators);
        } catch (e) {
            console.error(r.key, e.message);
            process.exitCode = 1;
        }
    }
}
