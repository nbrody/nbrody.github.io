/**
 * The page's own main.js in node, with no browser: a stub DOM, a clock moved by hand and workers
 * answered by hand, to test the control flow between the steps.
 *
 *   const page = await loadPage({ hash });      // main.js, evaluated afresh as a page load would
 *   page.setGroup(mats, consts); page.m.compute();
 *   page.answerZariski();                       // step 1, by the real engine
 *   page.worker('cuspWorker')?.say({ … });      // what a worker posts back
 *   await page.advance(100);                    // ms of the page's clock
 */
import { registerHooks } from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../../', import.meta.url);
const ZARISKI = new URL('../../../Algebraic/Tools/zariskiClosure/', import.meta.url);
const HTML = fs.readFileSync(new URL('index.html', ROOT), 'utf8');
const realTimeout = globalThis.setTimeout;
const INSIDE = ['compute', 'input', 'setStep', 'renderVerdict', 'readInputs', 'edited', 'stateFromURL', 'working'];

registerHooks({
    load(url, ctx, next) {
        if (!url.includes('PresentationCalc/js/main.js?page=')) return next(url, ctx);
        const source = fs.readFileSync(new URL(url), 'utf8');
        return { format: 'module', shortCircuit: true, source: `${source}\nglobalThis.__page = { run: () => run, ${INSIDE.join(', ')} };` };
    },
});

class ClassList {
    set = new Set();
    add(...a) { a.forEach((x) => this.set.add(x)); }
    remove(...a) { a.forEach((x) => this.set.delete(x)); }
    toggle(x, on = !this.set.has(x)) { if (on) this.set.add(x); else this.set.delete(x); return on; }
    contains(x) { return this.set.has(x); }
}
class El {
    constructor(id = '') {
        Object.assign(this, { id, children: [], dataset: {}, classList: new ClassList(), value: '', hidden: false, textContent: '', attrs: {}, html: '', found: {} });
        this.style = new Proxy({}, { get: (t, k) => (k === 'setProperty' ? () => { } : t[k] ?? '') });
    }
    get innerHTML() { return this.html; }
    set innerHTML(v) { this.html = String(v); this.children = []; this.found = {}; }
    append(...a) { this.children.push(...a.filter((x) => x instanceof El)); }
    appendChild(a) { this.append(a); return a; }
    prepend(...a) { this.children.unshift(...a); }
    replaceChildren(...a) { this.children = a; this.html = ''; }
    querySelector(s) { return this.found[s] ??= s === '.def-row' ? Object.assign(new El(), { children: [new El(), new El(), new El()] }) : new El(s); }
    querySelectorAll(s) { return s === '.grid2 > span' ? [0, 1, 2, 3].map(() => new El()) : []; }
    setAttribute(k, v) { this.attrs[k] = v; }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    hasAttribute(k) { return k in this.attrs; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }; }
    getContext() { return new Proxy({}, { get: () => () => ({ addColorStop() { }, width: 1 }), set: () => true }); }
    get firstChild() { return this.children[0] ?? null; }
    get offsetWidth() { return 100; }
    get clientWidth() { return 100; }
    get options() { return this.children; }
    get parentElement() { return this.parent ??= new El(); }
    closest() { return null; }
    matches() { return false; }
    contains() { return false; }
}
for (const f of ['replaceWith', 'remove', 'insertAdjacentHTML', 'insertAdjacentElement', 'before', 'after', 'addEventListener', 'removeEventListener', 'focus', 'click', 'scrollIntoView']) El.prototype[f] = () => { };

/** Step 1's worker (a classic one), run on one request. */
function zariski(request) {
    const out = [];
    const ctx = { console, setTimeout: realTimeout, performance, TextEncoder, postMessage: (m) => out.push(m) };
    ctx.self = ctx.globalThis = ctx;
    const load = (f) => vm.runInContext(fs.readFileSync(new URL(f, ZARISKI), 'utf8'), ctx, { filename: f });
    ctx.importScripts = (...a) => a.forEach(load);
    vm.createContext(ctx);
    load('zariskiWorker.js');
    ctx.self.onmessage({ data: request });
    return JSON.parse(JSON.stringify(out[0], (k, v) => (typeof v === 'bigint' ? String(v) : v)));
}

let pages = 0;
export async function loadPage({ hash = '', MathQuill = undefined } = {}) {
    let now = 0, timerId = 0;
    const timers = new Map(), ids = {}, workers = [];
    const $ = (id) => ids[id] ??= new El(id);
    for (const [tag, id] of HTML.matchAll(/<input[^>]*id="([^"]+)"[^>]*>/g)) $(id).value = /value="([^"]*)"/.exec(tag)?.[1] ?? '';
    for (const [, id, options] of HTML.matchAll(/<select[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
        $(id).value = (/<option[^>]*value="([^"]*)"[^>]*selected/.exec(options) || /<option[^>]*value="([^"]*)"/.exec(options))?.[1] ?? '';
    }
    class Worker {
        constructor(url) { this.name = String(url).replace(/.*\/|\.js.*/g, ''); this.posts = []; this.dead = false; workers.push(this); }
        postMessage(m) { this.posts.push(m); }
        terminate() { this.dead = true; }
        say(data) { if (!this.dead) this.onmessage?.({ data }); }
    }
    Object.assign(globalThis, {
        window: globalThis, Worker, MathQuill,
        setTimeout: (f, ms = 0) => { timers.set(++timerId, { f, t: now + ms }); return timerId; },
        clearTimeout: (id) => timers.delete(id),
        setInterval: () => 0, clearInterval: () => { },
        addEventListener: () => { }, requestAnimationFrame: (f) => globalThis.setTimeout(f, 16),
        location: new URL(`http://localhost/x/${hash}`), history: { replaceState() { }, pushState() { } },
        matchMedia: () => ({ matches: false, addEventListener() { } }), getComputedStyle: () => ({ getPropertyValue: () => '' }),
        document: {
            getElementById: (id) => (ids[id] || HTML.includes(`id="${id}"`) ? $(id) : null),
            createElement: (t) => new El(t), createElementNS: (n, t) => new El(t), createTextNode: () => new El(),
            querySelector: () => new El(), querySelectorAll: () => [], addEventListener() { },
            body: new El('body'), documentElement: new El('html'), head: new El('head'),
        },
    });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem() { }, removeItem() { } } });
    await import(new URL(`js/main.js?page=${++pages}`, ROOT));
    const m = globalThis.__page;
    const advance = async (ms) => {
        const end = now + ms;
        for (;;) {
            const next = [...timers].filter(([, x]) => x.t <= end).sort((a, b) => a[1].t - b[1].t)[0];
            if (!next) break;
            timers.delete(next[0]);
            now = next[1].t;
            next[1].f();
            for (let i = 0; i < 5; i++) await null;
        }
        now = end;
    };
    const worker = (name) => workers.findLast((w) => w.name === name && !w.dead);
    return {
        m, $, advance, workers, worker,
        setGroup: (mats, consts = []) => m.input.setState({ mats, consts }),
        text: (id) => $(id).innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        /** Answer each request step 1 has made so far. */
        answerZariski() {
            for (const w of workers.filter((x) => x.name === 'zariskiWorker' && !x.dead)) for (const r of w.posts.splice(0)) w.say(zariski(r));
        },
    };
}
