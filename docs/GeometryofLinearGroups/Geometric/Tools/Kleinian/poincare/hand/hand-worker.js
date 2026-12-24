'use strict';
// Writes words with Lecture Ink III (docs/handwriting). That page's own worker is imported
// for its generate(), so there is one copy of the model code; here the model stays loaded.
// Checkouts without docs/handwriting fall back to the deployed copy.
const HOMES = [new URL('../../../../../../handwriting/', self.location.href).href, 'https://nbrody.github.io/handwriting/'];
let home = null;
for (const url of HOMES) {
    try { importScripts(url + 'lecture-worker.js?v=4'); home = url; break; } catch (e) { /* try the next */ }
}
const model = home
    ? fetch(home + 'models/lecture-v3.json?v=3').then(r => { if (!r.ok) throw Error('model: HTTP ' + r.status); return r.json(); })
    : Promise.reject(Error('the handwriting model was not found'));
model.catch(() => {});

// generate() lays text out on its page: 36 px per output unit, letters 22 px, origin (65, 85.6).
// Convert to hundredths of an x-height, baseline 0.
function strokes(points) {
    const out = [[]];
    for (const p of points) {
        out.at(-1).push([(p.x * 36 - 65) / 0.22, (p.y * 36 - 85.6) / 0.22]);
        if (p.lift) out.push([]);
    }
    return out.filter(s => s.length);
}

// Ramer–Douglas–Peucker: 40 points a stroke is far more than 14px text can show.
function simplify(s, tol) {
    if (s.length < 3) return s;
    const [a, b] = [s[0], s.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    let far = 0, at = 0;
    for (let i = 1; i < s.length - 1; i++) {
        const px = s[i][0] - a[0], py = s[i][1] - a[1];
        const d = len < 1e-6 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / len;
        if (d > far) { far = d; at = i; }
    }
    if (far <= tol) return [a, b];
    return [...simplify(s.slice(0, at + 1), tol).slice(0, -1), ...simplify(s.slice(at), tol)];
}

const r = Math.round;
// Full stops and colons come out of the model as specks. At 11px a decimal point then melts into
// the digit beside it, so dots are pressed harder (pathOf) and given room (write).
const isDot = s => s.every(p => Math.abs(p[0] - s[0][0]) < 9 && Math.abs(p[1] - s[0][1]) < 9);
function pathOf(s) {
    const xs = s.map(p => p[0]), ys = s.map(p => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
    if (isDot(s)) return `M${r(x) - 6} ${r(y)}a6 6 0 1 0 12 0a6 6 0 1 0 -12 0`;
    s = simplify(s, 1.6);
    let d = `M${r(s[0][0])} ${r(s[0][1])}`;
    if (s.length < 3) return d + `L${r(s.at(-1)[0])} ${r(s.at(-1)[1])}`;
    for (let i = 1; i < s.length - 1; i++) {
        const end = i === s.length - 2 ? s[i + 1] : [(s[i][0] + s[i + 1][0]) / 2, (s[i][1] + s[i + 1][1]) / 2];
        d += `Q${r(s[i][0])} ${r(s[i][1])} ${r(end[0])} ${r(end[1])}`;
    }
    return d;
}

function write(net, word, seed, variation) {
    const plain = word.replace(/é/g, 'e').replace(/É/g, 'E');
    const ink = strokes(generate(net, plain, seed, variation, null)[0]);
    if (/é$/i.test(word)) {             // the model has no accents; draw one over the final letter
        const e = ink.at(-1), x = (Math.min(...e.map(p => p[0])) + Math.max(...e.map(p => p[0]))) / 2;
        const y = /É$/.test(word) ? -68 : 0;
        ink.push([[x - 5, y - 132], [x + 14, y - 152], [x + 34, y - 178]]);
    }
    let room = 0;
    for (const s of ink) {
        const dot = isDot(s) && /[.:]\S/.test(word);
        if (dot) room += 9;
        for (const p of s) p[0] += room;
        if (dot) room += 11;
    }
    const xs = ink.flat().map(p => p[0]), left = Math.min(...xs);
    for (const s of ink) for (const p of s) p[0] -= left;
    return { w: r(Math.max(...xs) - left), d: ink.map(pathOf).join('') };
}

self.onmessage = async ({ data: { jobs, variation } }) => {
    let net;
    try { net = await model; } catch (e) { self.postMessage({ error: e.message }); return; }
    for (let i = 0; i < jobs.length; i += 40) {
        self.postMessage({
            words: jobs.slice(i, i + 40).map(({ key, word, seed }) => {
                try { return { key, ...write(net, word, seed, variation) }; }
                catch (e) { return { key, d: null }; }      // leave this word in the baked face
            }),
        });
    }
};
