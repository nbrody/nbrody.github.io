/**
 * Exact indices for the arithmetic groups over number fields that have none: coset enumeration in
 * PGL₂(O_k), PGL₂(O_k[1/S]) or the quaternion normalizer, through the pipeline with FlashBeam and the
 * cusp certificate off (arithmeticity is already proved). A record is appended to
 * database/results-nf.jsonl only when it gives the index of Γ (or of its parity kernel), at least
 * the congruence lower bound.
 *
 *   node batch/indexNF.mjs [--jobs 8] [--timeout 180] [--seconds 40] [--cosets N] [--limit N] [--keys FILE] [--check-only]
 *
 * Resumable: a row that has an index is no longer in the queue. Then run batch/presentations.mjs --nf.
 */
import fs from 'node:fs';
import { FIELDS, polyText } from '../js/fields.js';
import { indexValue } from '../database/indices.js';
import { preferred } from '../database/archive.js';
import { DEFAULTS, PIPELINE_VERSION } from './pipeline.mjs';
import { parseCliArgs, defaultJobs, runWorkerPool } from './workerPool.mjs';

const DB = new URL('../database/results-nf.jsonl', import.meta.url);
const PRES = new URL('../database/presentations-nf.jsonl', import.meta.url);
const opt = parseCliArgs(process.argv.slice(2), {
    allowed: new Set(['jobs', 'timeout', 'seconds', 'cosets', 'limit', 'keys', 'check-only']),
    usage: 'Usage: node batch/indexNF.mjs [--jobs N] [--timeout SEC] [--seconds SEC] [--cosets N] [--limit N] [--keys FILE] [--check-only]',
});
const jobs = Number(opt.jobs || Math.min(8, defaultJobs())), timeoutS = Number(opt.timeout || 180);
const seconds = Number(opt.seconds || 40);
const settings = { ...DEFAULTS, beamSeconds: 1, flashbeam: false, cusps: false, nrSeconds: seconds, bianchiSeconds: seconds, tcSeconds: seconds };
if (opt.cosets) settings.bianchiCosets = settings.nrCosets = settings.tcCosets = Number(opt.cosets);
const tag = `${PIPELINE_VERSION}|${JSON.stringify(settings)}`;

const lines = (url) => (fs.existsSync(url) ? fs.readFileSync(url, 'utf8').split('\n').filter((x) => x.trim()).map((x) => JSON.parse(x)) : []);
const UNDETERMINED = new Set(['open', 'timeout', 'error']);
const decided = (r) => !UNDETERMINED.has(r.verdict);
const rows = new Map(), pres = new Map();
for (const r of lines(DB)) {
    const old = rows.get(r.key);
    if (!old || (decided(r) === decided(old) ? r.at > old.at : decided(r))) rows.set(r.key, r);
}
for (const p of lines(PRES)) pres.set(p.key, preferred(pres.get(p.key), p));

/** The engine's lower bound "Index ≥ n", or null. */
const bound = (r) => { const m = /^Index ≥ (\d+)/.exec(r.congruence?.head || ''); return m ? Number(m[1]) : null; };
const known = (r) => indexValue(r, pres.get(r.key)) ?? indexValue(r, pres.get(r.key), 'intersection');

const only = typeof opt.keys === 'string' ? new Set(fs.readFileSync(opt.keys, 'utf8').split('\n').map((x) => x.trim()).filter(Boolean)) : null;
let queue = [...rows.values()].filter((r) => r.verdict === 'sarith' && known(r) == null && (!only || only.has(r.key)));
console.log(`${queue.length} arithmetic rows without an index. ${jobs} workers, ${timeoutS} s each.`);
if (opt.limit) queue = queue.slice(0, Number(opt.limit));
if (opt['check-only'] || !queue.length) process.exit(0);

const out = fs.openSync(DB, 'a');
const counts = {}, t0 = Date.now();
let finished = 0;
const note = (r, what, extra = '') => {
    counts[what] = (counts[what] || 0) + 1;
    finished++;
    if (what !== 'index') console.log(`  ${what}: ${r.key} ${extra}`);
    if (finished % 50 === 0 || finished === queue.length) console.log(`[${finished}/${queue.length} ${((Date.now() - t0) / 1000).toFixed(0)}s] ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}`);
};

runWorkerPool({
    workerUrl: new URL('./groupWorker.mjs', import.meta.url),
    items: queue,
    jobs,
    timeoutS,
    maxOldGenerationSizeMb: 3072,
    toMessage: (r) => ({ state: { mats: r.g, anti: r.g.map(() => false), consts: [{ name: 'w', poly: polyText(FIELDS[r.field].poly), near: FIELDS[r.field].root }] }, settings }),
    onResult: (r, m) => {
        const n = m.result;
        if (!n) return note(r, 'error', m.error);
        const index = n.sarith?.index;
        // discrete at its one unbounded place and arithmetic, a lattice there: the pipeline stops before
        // the index. Any other decided answer would contradict the stored proof of arithmeticity.
        if (n.verdict === 'discrete' && n.places.some((p) => p.status === 'discrete' && p.integral)) return note(r, 'lattice at its one place');
        if (decided(n) && n.verdict !== 'sarith') return note(r, 'CONFLICT', `stored sarith, now ${n.verdict}`);
        if (n.verdict !== 'sarith' || index == null) return note(r, 'no index', n.exactIndex?.limit || n.exactIndex?.error || n.why || '');
        const whole = !(n.sarith.kernelIndex > 1);
        if (whole && n.sarith.subgroup) return note(r, 'subgroup only', `index ${index}`);
        const low = Math.max(bound(n) ?? 1, bound(r) ?? 1);
        if (whole && low > index) return note(r, 'CONFLICT', `index ${index} below the bound ${low}`);
        const { field, key, g, h, hmax, set } = r;
        fs.writeSync(out, JSON.stringify({ field, key, g, h, hmax, tag, set, at: new Date().toISOString(), ...n }) + '\n');
        note(r, 'index');
    },
    onTimeout: (r) => note(r, 'timeout'),
    onCrash: (r, e) => note(r, 'crash', e.message),
    onDone: () => { fs.closeSync(out); console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(0)} s.`); process.exit(0); },
});
