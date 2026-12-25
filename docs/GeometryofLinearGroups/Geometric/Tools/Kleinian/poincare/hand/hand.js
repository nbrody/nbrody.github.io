// ?hand — every word on the page in Nic's handwriting.
//
// Prose and labels are written word by word by the V3 model (hand-worker.js) as inline SVG.
// The real text stays in the DOM, transparent, underneath: selection, find, screen readers and
// the app's own textContent reads are unaffected. Text that SVG cannot replace (inputs, MathQuill,
// menus, MathJax) uses faces baked from the same models (hand.css, build/), which also
// show until the ink arrives, and while a readout is changing too fast to be worth writing.
(() => {
    const VARIATION = 45;           // of 100; the handwriting page defaults to 68
    const VARIANTS = 3;             // ways of writing each word
    const QUIET = 250;              // ms a readout must hold still before it is inked
    const UNIT = 0.48, BEARING = 11, CACHE = 4000;      // em per x-height; hundredths of one
    const INK = /[A-Za-z0-9éÉ’‘“”"'!(),+\-.\/:;=?]+/g;
    const SKIP = 'script,style,noscript,template,textarea,select,svg,math,hw-run,mjx-container,' +
        '.matrix-bracket,.mq-math-mode,.mq-editable-field,[contenteditable="true"]';
    const TEX = /\\[([\])]|\$/;     // not typeset yet; MathJax will replace it and we will see that
    const NS = 'http://www.w3.org/2000/svg';

    const written = new Map(), asked = new Set(), waiting = new Map(), changed = new WeakMap(), salt = new WeakMap();
    let salts = 0, timer = 0, dead = false;
    const worker = new Worker(new URL('hand-worker.js?v=4', document.currentScript.src));
    worker.onmessage = ({ data }) => {
        if (data.error) { dead = true; waiting.clear(); console.warn('[hand] baked face only:', data.error); return; }
        for (const { key, w, d } of data.words) { asked.delete(key); written.set(key, { w, d }); }
        for (const [node, plan] of waiting) if (ready(plan)) { waiting.delete(node); ink(node, plan); }
        if (written.size > CACHE) for (const key of [...written.keys()].slice(0, CACHE / 4)) written.delete(key);
    };

    const hash = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.codePointAt(0) | 0; return h >>> 0; };
    const ready = plan => plan.parts.every(p => !p.key || written.has(p.key));

    function planFor(node) {
        const text = node.data, el = node.parentElement, style = getComputedStyle(el);
        if (!salt.has(el)) salt.set(el, salts++);
        const caps = style.textTransform === 'uppercase', parts = [];
        let at = 0, n = salt.get(el);
        for (const m of text.matchAll(INK)) {
            if (m.index > at) parts.push({ text: text.slice(at, m.index) });
            const word = caps ? m[0].toUpperCase() : m[0];
            // Generator names (g1, g2, or a g before a <sub>) stay in the baked face, whose g cannot be taken for a q.
            if (/^g\d*\W*$/.test(m[0])) { parts.push({ text: m[0] }); at = m.index + m[0].length; continue; }
            // The same words in the same place keep their shape when the app rewrites them.
            const v = n++ % VARIANTS;
            parts.push({ text: m[0], word, v, key: v + word });
            at = m.index + m[0].length;
        }
        if (at < text.length) parts.push({ text: text.slice(at) });
        return { text, parts, bold: +style.fontWeight >= 600 };
    }

    function ink(node, plan) {
        if (!node.isConnected || node.data !== plan.text) return;
        const run = document.createElement('hw-run');
        if (plan.bold) run.className = 'bold';
        for (const { text, key } of plan.parts) {
            const mark = key && written.get(key);
            if (!mark || !mark.d) { run.append(text); continue; }
            const word = document.createElement('hw-word'), real = document.createElement('hw-text');
            const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
            real.textContent = text;
            // A sliver of a box standing on the baseline; the ink overflows it, so lines keep their height.
            const w = mark.w + 2 * BEARING;
            svg.setAttribute('viewBox', `${-BEARING} -10 ${w} 10`);
            svg.setAttribute('aria-hidden', 'true');
            svg.style.width = `${(w * UNIT / 100).toFixed(3)}em`;
            path.setAttribute('d', mark.d);
            svg.append(path);
            word.append(real, svg);
            run.append(word);
        }
        node.replaceWith(run);
    }

    function ask() {
        timer = 0;
        const jobs = [];
        for (const [node, plan] of waiting) {
            if (!node.isConnected || node.data !== plan.text) { waiting.delete(node); continue; }
            for (const { key, word, v } of plan.parts) {
                if (!key || written.has(key) || asked.has(key)) continue;
                asked.add(key);
                jobs.push({ key, word, seed: 305 + 97 * v + hash(word) % 9973 });
            }
        }
        if (jobs.length) worker.postMessage({ jobs, variation: VARIATION });
    }

    // `now` is one time for a whole batch of changes, so text runs that share a parent count once.
    function visit(node, now) {
        const el = node.parentElement;
        if (dead || !el || !node.isConnected || el.closest(SKIP)) return;
        if (TEX.test(node.data) || node.data.search(INK) < 0) return;
        const c = changed.get(el);
        if (!c) changed.set(el, { last: now, before: -Infinity });
        else if (c.last !== now) { c.before = c.last; c.last = now; }
        if (c && now - c.before < QUIET) setTimeout(later, QUIET + 10, node);
        else settle(node);
    }
    function later(node) {                  // a readout that was changing: ink it if it has settled
        if (node.isConnected && performance.now() - changed.get(node.parentElement).last >= QUIET) settle(node);
    }
    function settle(node) {
        const plan = planFor(node);
        if (ready(plan)) ink(node, plan);
        else {
            waiting.set(node, plan);
            clearTimeout(timer);
            timer = setTimeout(ask, 60);
        }
    }

    function sweep(root, now) {
        if (root.nodeType === Node.TEXT_NODE) return visit(root, now);
        if (root.nodeType !== Node.ELEMENT_NODE || root.closest(SKIP)) return;
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
        while (walk.nextNode()) nodes.push(walk.currentNode);
        for (const node of nodes) visit(node, now);
    }

    new MutationObserver(records => {
        const now = performance.now();
        for (const r of records) {
            if (r.type === 'characterData') visit(r.target, now);
            else for (const node of r.addedNodes) if (node.isConnected) sweep(node, now);
        }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    sweep(document.body, performance.now());
})();
