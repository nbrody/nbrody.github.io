/**
 * Original music for the stages of Santa Cruz County, computed from random seeds: a jam for the Crepe Place, rock for the
 * Catalyst, a blues shuffle for Moe's Alley, reggae for Woodhouse, bluegrass for Felton, and a guitar over the surf at the
 * lighthouse. No recording and no existing song is used. Pure arithmetic, so it runs in a worker or in a test.
 */
export const RATE = 32000;
const hz = m => 440 * Math.pow(2, (m - 69) / 12), random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SINE = Float32Array.from({ length: 4097 }, (_, i) => Math.sin(i / 4096 * 2 * Math.PI)), sine = p => { const x = (p - Math.floor(p)) * 4096, i = x | 0; return SINE[i] + (SINE[i + 1] - SINE[i]) * (x - i); };

/** Instruments and a mixer for one loop. `finish` adds the room and evens out the level. */
function studio({ bpm, bars, swing: swingBy = 0, seed = 1 }, rate) {
    const BEAT = 60 / bpm;
    const N = Math.round(bars * 4 * BEAT * rate), L = new Float32Array(N), R = new Float32Array(N), send = new Float32Array(N), r = random(seed);
    /** Mix one mono note into the loop; tails run around the end to the beginning. */
    const put = (beat, note, gain, pan, wet = .15) => { const at = Math.round(beat * BEAT * rate), l = gain * Math.cos((pan + 1) * Math.PI / 4), q = gain * Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < note.length; i++) { const k = (at + i) % N; L[k] += note[i] * l; R[k] += note[i] * q; send[k] += note[i] * gain * wet; } };
    const swing = b => { const f = b % 1; return b + (Math.abs(f - .5) < .01 ? swingBy : 0); };
    /** String-like tone: harmonics that die away faster the higher they are, with a bend into the note and vibrato. */
    const string = (midi, beats, { tilt = 1.1, count = 10, decay = 1.6, bend = 0, vibrato = 0, attack = .004, drive = 0 } = {}) => {
        const f = hz(midi), dur = beats * BEAT + .12, n = Math.ceil(dur * rate), o = new Float32Array(n), H = Math.min(count, Math.floor(rate * .42 / f)), amp = Float64Array.from({ length: H }, (_, h) => Math.pow(h + 1, -tilt) * (.35 + .65 * Math.abs(Math.sin(Math.PI * (h + 1) * .17)))), k = Float64Array.from({ length: H }, (_, h) => Math.exp(-(decay + h * h * .06 + h * .5) / rate)); let ph = 0;
        for (let i = 0; i < n; i++) { const t = i / rate, c = bend * Math.exp(-t * 16) + vibrato * Math.min(1, t * 2.5) * SINE[(t * 5.6 % 1) * 4096 | 0]; ph += f * (1 + c * .0578) / rate; let v = 0; for (let h = 0; h < H; h++) { v += amp[h] * sine(ph * (h + 1)); amp[h] *= k[h]; } const e = Math.min(1, t / attack) * Math.min(1, (dur - t) / .08); v *= e; o[i] = drive ? Math.tanh(v * drive) / Math.tanh(drive) : v; } return o;
    };
    /** Envelope filter: a resonant band that opens with each note, for the "quack". */
    const quack = (x, lo = 420, hi = 2100) => { let a = 0, b = 0, e = 0; const o = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const m = Math.abs(x[i]); e += (m - e) * (m > e ? .004 : .0004); const f = 2 * Math.sin(Math.PI * Math.min(.22, (lo + (hi - lo) * Math.min(1, e * 2.6)) / rate)), h = x[i] - a - .32 * b; b += f * h; a += f * b; o[i] = b * .8 + x[i] * .25; } return o; };
    const noise = (sec, decay, color, tone = 0, drop = 0) => { const n = Math.ceil(sec * rate), o = new Float32Array(n); let y = 0, ph = 0; for (let i = 0; i < n; i++) { const t = i / rate, w = r() * 2 - 1; y += (w - y) * color; const e = Math.exp(-t * decay); ph += tone * (1 + drop * Math.exp(-t * 28)) / rate; o[i] = ((w - y) * (tone ? .55 : 1) + (tone ? .7 * sine(ph) * Math.exp(-t * decay * .6) : 0)) * e; } return o; };
    const kick = (() => { const n = Math.ceil(.32 * rate), o = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / rate; p += (47 + 85 * Math.exp(-t * 38)) / rate; o[i] = sine(p) * Math.exp(-t * 11) + (i < 60 ? (r() - .5) * .25 : 0); } return o; })(), snare = noise(.24, 19, .32, 188, .25), hat = noise(.07, 65, .75), ride = (() => { const n = Math.ceil(.7 * rate), o = noise(.7, 7, .82); for (let i = 0; i < n; i++) { const t = i / rate; o[i] = o[i] * .5 + .12 * Math.exp(-t * 6) * (sine(t * 3170) + sine(t * 4310) + sine(t * 5230)); } return o; })(), crash = noise(1.9, 2.4, .6), tom = f => { const n = Math.ceil(.4 * rate), o = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / rate; p += f * (1 + .5 * Math.exp(-t * 26)) / rate; o[i] = sine(p) * Math.exp(-t * 9); } return o; };
    const finish = () => {
        for (const [out, spread] of [[L, 0], [R, 23]]) { const wet = new Float32Array(N), combs = [1187, 1289, 1427, 1523].map(d => ({ b: new Float32Array(Math.round((d + spread) * rate / 32000)), i: 0, y: 0 })), pass = [373, 131].map(d => ({ b: new Float32Array(Math.round((d + spread) * rate / 32000)), i: 0 })); for (let k = 0; k < 2 * N; k++) { const x = send[k % N]; let s = 0; for (const c of combs) { const v = c.b[c.i]; c.y += (v - c.y) * .55; c.b[c.i] = x + c.y * .76; if (++c.i === c.b.length) c.i = 0; s += v; } s *= .25; for (const c of pass) { const v = c.b[c.i], w = s + v * .5; c.b[c.i] = w; if (++c.i === c.b.length) c.i = 0; s = v - w * .5; } wet[k % N] = s; } for (let k = 0; k < N; k++) out[k] += wet[k] * .9; }
        let peak = 0; for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 1.05); R[i] = Math.tanh(R[i] * 1.05); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); } for (let i = 0; i < N; i++) { L[i] *= .89 / peak; R[i] *= .89 / peak; } return { left: L, right: R, rate };
    };
    return { N, L, R, r, rate, BEAT, bars, put, swing, string, quack, noise, kick, snare, hat, ride, crash, tom, finish };
}

const major = m => [m, [0, 4, 7]], minor = m => [m, [0, 3, 7]], A = major(57), G = major(55), D = major(50), Bm = minor(59), Em = minor(52);
/** Move a note by octaves until it lies in [lo, lo + 12). */
const near = (m, lo) => { while (m >= lo + 12) m -= 12; while (m < lo) m += 12; return m; };

/** Grateful Sunday: guitar, bass, keys and drums, Mixolydian. */
function garden({ r, rate, BEAT, bars, put, swing, string, quack, kick, snare, hat, ride, crash, tom }) {
    const CHORDS = [A, A, G, D, A, A, G, D, Bm, Bm, G, A, Em, G, D, D, A, A, G, D, A, G, D, D], SCALE = [9, 11, 1, 2, 4, 6, 7];
    // Drums: a loose two-and-four with a swung ride, ghost notes, and a fill every eight bars.
    for (let bar = 0; bar < bars; bar++) {
        const b = bar * 4, fill = bar % 8 === 7; put(b, kick, .62, 0, .03); if (bar % 2) put(swing(b + 1.5), kick, .4, 0, .03); put(b + 2, kick, .5, 0, .03); if (r() < .4) put(swing(b + 2.5), kick, .36, 0, .03); if (bar % 8 === 0) put(b, crash, .13, .45, .2);
        for (const k of [1, 3]) if (!(fill && k === 3)) put(b + k + .008, snare, .52 + r() * .05, -.08, .2); for (let k = 0; k < 8; k++) { if (r() < .16) put(swing(b + k / 2) + .25 * (r() < .5), snare, .05 + r() * .05, -.08, .15); put(swing(b + k / 2), bar % 16 < 8 ? hat : ride, (k % 2 ? .2 : .32) * (.85 + r() * .3), .38, .08); }
        if (fill) [[2.5, 165], [3, 165], [3.25, 138], [3.5, 112], [3.75, 88]].forEach(([k, f], i) => put(b + k, tom(f), .36, -.35 + i * .17, .2));
    }
    // Bass: lands on the root, then wanders through the chord and walks into the next one.
    for (let bar = 0; bar < bars; bar++) {
        const [root, third] = CHORDS[bar], next = CHORDS[(bar + 1) % bars][0], lo = m => { while (m > 45) m -= 12; while (m < 33) m += 12; return m; }, R0 = lo(root), tones = third.map(q => lo(root + q)), step = lo(next) > R0 ? -1 : 1, plan = [[0, R0, 1.3], ...(r() < .6 ? [[1.5, tones[2], .5]] : [[1, tones[1], .8]]), [2, r() < .5 ? R0 + (R0 < 38 ? 12 : 0) : tones[1], .9], [3, tones[2], .5], [3.5, lo(next) + step * (r() < .5 ? 1 : 2), .45]];
        for (const [k, m, d] of plan) put(swing(bar * 4 + k), string(m, d, { tilt: 1.5, count: 8, decay: 1.4, attack: .007, drive: 1.1 }), .34, -.05, .04);
    }
    // Keys: soft organ underneath, electric piano on the off beats.
    for (let bar = 0; bar < bars; bar++) {
        const [root, q] = CHORDS[bar], close = q.map(v => { let m = root + v; while (m > 71) m -= 12; while (m < 60) m += 12; return m; }), n = Math.ceil((4 * BEAT + .1) * rate), pad = new Float32Array(n); for (const m of close) { const f = hz(m) / rate; for (let i = 0; i < n; i++) { const t = i / rate, e = Math.min(1, t / .09) * Math.min(1, (n / rate - t) / .1), p = f * i + .035 * SINE[(t * 5.9 % 1) * 4096 | 0]; pad[i] += e * (sine(p) + .5 * sine(2 * p) + .22 * sine(3 * p)) * .3; } } put(bar * 4, pad, .1, -.4, .5);
        const comp = [[1.5, .4], [2.5, .3], [3.5, .35]].filter(() => r() < .72); if (bar % 4 === 3) comp.push([0, .7]); for (const [k, d] of comp) for (const m of close) { const f = hz(m + 12) / rate, z = Math.ceil((d * BEAT + .25) * rate), o = new Float32Array(z); for (let i = 0; i < z; i++) { const t = i / rate; o[i] = sine(f * i + .22 * Math.exp(-t * 9) * sine(f * i * 2)) * Math.exp(-t * 5) * Math.min(1, t * 300) * Math.min(1, (z - i) / 400); } put(swing(bar * 4 + k), o, .13, -.45, .25); }
    }
    // Guitar: phrases that climb and fall along the scale, resting between, landing on chord tones on the strong beats.
    const inScale = m => SCALE.includes(((m % 12) + 12) % 12), move = (m, s) => { const d = Math.sign(s); for (let k = Math.abs(s); k; ) { m += d; if (inScale(m)) k--; } return m; }, SHAPES = [[0, .5, 1, 1.5, 2, 3], [0, .5, 1, 2, 2.5, 3, 3.5], [.5, 1, 1.5, 2.5, 3], [0, 1 / 3, 2 / 3, 1, 2, 2.5, 3], [0, 1.5, 2, 2.5, 3.5], [0, .5, 1, 4 / 3, 5 / 3, 2, 3]]; let m = 69, way = 1;
    for (let bar = 0; bar < bars; bar++) {
        const [root, q] = CHORDS[bar], rest = bar % 4 === 3 && r() < .75, shape = rest ? [0, 1] : SHAPES[r() * SHAPES.length | 0], wah = bar % 16 >= 8, tone = x => q.some(v => (x - root - v) % 12 === 0), top = bar % 8 > 4 ? 84 : 79;
        shape.forEach((k, i) => { if (r() < .22) way = -way; if (m > top) way = -1; if (m < 64) way = 1; m = move(m, way * (r() < .72 ? 1 : 2)); if (k % 2 === 0) for (let s = 1; !tone(m) && s < 5; s++) m += s % 2 ? s * way : -s * way; const end = shape[i + 1] ?? (rest ? 3 : 4.2), d = Math.max(.25, end - k), long = d > .8; let v = string(m, d * 1.02, { tilt: .95, count: 12, decay: long ? 1.1 : 1.9, bend: r() < .3 ? -1.6 : -.25, vibrato: long ? .28 : .06, drive: 1.5 }); if (wah) v = quack(v); put(swing(bar * 4 + k) + (r() - .5) * .02, v, (wah ? .34 : .25) * (.82 + r() * .3), .25, .32); });
    }
}

/** The Catalyst: fast minor-key rock, palm-muted verses and open choruses, with a surf-guitar tune on top. */
function rock({ r, bars, put, string, kick, snare, hat, ride, crash, tom }) {
    const E = 40, VERSE = [E, E, E + 3, E + 5, E, E, E + 8, E + 10], LIFT = [E + 8, E + 3, E + 10, E + 5, E + 8, E + 3, E + 10, E + 10], TUNE = [[0, 1.5], [1.5, .5], [2, 1], [3, 1]], SCALE = [0, 2, 3, 5, 7, 8, 10], step = k => 64 + 12 * Math.floor(k / 7) + SCALE[((k % 7) + 7) % 7]; let k = 4;
    for (let bar = 0; bar < bars; bar++) {
        const b = bar * 4, open = bar % 16 >= 8, root = (open ? LIFT : VERSE)[bar % 8], end = bar % 8 === 7;
        put(b, kick, .7, 0, .03); put(b + (open ? 1.5 : 2.5), kick, .55, 0, .03); put(b + 2, kick, .5, 0, .03); if (!end) for (const q of [1, 3]) put(b + q, snare, .62, -.05, .2); else [[1, 0], [2, 165], [2.5, 138], [3, 112], [3.25, 112], [3.5, 88], [3.75, 88]].forEach(([q, f], i) => put(b + q, f ? tom(f) : snare, .5, -.4 + i * .13, .2)); if (bar % 8 === 0) put(b, crash, .2, .4, .2); for (let q = 0; q < 8; q++) put(b + q / 2, open ? ride : hat, q % 2 ? .22 : .34, .4, .06);
        for (let q = 0; q < 8; q++) put(b + q / 2, string(near(root, 33), .5, { tilt: 1.2, count: 8, decay: 1.6, attack: .004, drive: 1.6 }), .27, 0, .02);
        for (const [pan, off] of [[-.6, 0], [.6, .012]]) { if (open) for (const [q, d] of [[0, 1.5], [1.5, 1], [2.5, 1.5]]) for (const [m, g] of [[0, .16], [7, .13], [12, .1]]) put(b + q + off, string(root + m, d, { tilt: .45, count: 18, decay: .7, drive: 3.4 }), g * 1.15, pan, .12); else for (let q = 0; q < 8; q++) for (const m of [0, 7]) put(b + q / 2 + off, string(root + m, .4, { tilt: .6, count: 16, decay: q % 4 ? 9 : 4, drive: 2.6 }), .15, pan, .05); }
        if (bar >= 8) for (const [q, d] of end ? [[0, 3]] : TUNE) { k += [-2, -1, -1, 1, 1, 2][r() * 6 | 0]; if (k > 10) k -= 3; if (k < 1) k += 3; let m = step(k); if (q === 0) { const c = [0, 3, 7, 4]; while (!c.includes((m - root + 1200) % 12)) m = step(++k); } if (d >= 1 && bar % 16 >= 12) for (let t = 0; t < d * 4; t++) put(b + q + t / 4, string(m, .25, { tilt: .75, count: 12, decay: 5 }), .15, .1, .5); else put(b + q, string(m, d, { tilt: .75, count: 12, decay: 1.4, bend: -.2, vibrato: d > 1 ? .4 : 0, drive: 1.3 }), .2, .1, .5); }
    }
}

/** Moe's Alley: a twelve-bar shuffle, twice around. */
function blues({ r, rate, BEAT, bars, put, swing, string, kick, snare, hat, ride, crash, tom }) {
    const FORM = [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7], LICK = [0, 3, 5, 6, 7, 10, 12, 15, 17], SHAPES = [[0, .5, 1, 1.5, 2], [.5, 1, 1.5, 2.5, 3], [0, 1 / 3, 2 / 3, 1, 2, 2.5], [1, 1.5, 2, 3], [0, .5, 1, 2, 2.5, 3, 3.5]]; let k = 6;
    for (let bar = 0; bar < bars; bar++) {
        const b = bar * 4, up = FORM[bar % 12], root = 40 + up, turn = bar % 12 === 11;
        put(b, kick, .6, 0, .03); put(b + 2, kick, .52, 0, .03); if (r() < .5) put(swing(b + 2.5), kick, .3, 0, .03); for (const q of [1, 3]) put(b + q + .01, snare, .58, -.06, .2); for (let q = 0; q < 8; q++) put(swing(b + q / 2), bar < 12 ? hat : ride, q % 2 ? .18 : .34, .4, .08); if (bar % 12 === 0) put(b, crash, .15, .4, .2); if (turn) [[3, 165], [3.33, 138], [3.67, 100]].forEach(([q, f]) => put(b + q, tom(f), .4, .1, .2));
        const walk = turn ? [0, 4, 5, 6] : r() < .5 ? [0, 4, 7, 9] : [12, 10, 7, 4]; walk.forEach((m, q) => put(b + q, string(near(root, 33) + m, .95, { tilt: 1.5, count: 7, decay: 1.6, attack: .007, drive: 1.1 }), .36, -.04, .04));
        for (let q = 0; q < 8; q++) for (const m of [0, q % 4 < 2 ? 7 : 9]) put(swing(b + q / 2), string(root + 12 + m, .42, { tilt: 1.05, count: 10, decay: q % 2 ? 6 : 3.4, drive: 1.8 }), .1, -.5, .1);
        for (const q of [1.5, 3.5]) if (r() < .7) for (const m of [4, 7, 10]) { const f = hz(near(root + m, 60)) / rate, n = Math.ceil((.3 * BEAT + .2) * rate), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / rate; o[i] = (sine(f * i) + .5 * sine(2 * f * i) + .35 * sine(3 * f * i)) * Math.min(1, t * 200) * Math.min(1, (n - i) / 900) * Math.exp(-t * 3); } put(swing(b + q), o, .075, .55, .25); }
        if (bar % 4 === 3 && r() < .6) continue; const shape = SHAPES[r() * SHAPES.length | 0]; shape.forEach((q, i) => { k += [-2, -1, -1, 1, 1, 2][r() * 6 | 0]; k = Math.max(1, Math.min(8, k)); const last = i === shape.length - 1, d = last ? 1.6 : (shape[i + 1] - q); if (last) k = [0, 4, 6][k / 3 | 0] || 6; put(swing(b + q), string(64 + LICK[k], d * 1.02, { tilt: .9, count: 12, decay: d > .8 ? .9 : 2, bend: r() < .45 ? -2 : -.3, vibrato: d > .8 ? .5 : .05, drive: 2.4 }), .24 * (.85 + r() * .3), .2, .3); });
    }
}

/** Woodhouse: one-drop reggae with chopped chords, a deep bass line and a breathy tune. */
function reggae({ r, rate, BEAT, bars, put, swing, string, noise, kick, hat, crash, tom }) {
    const Am = minor(57), Dm = minor(50), F = major(53), C = major(48), CHORDS = [Am, Am, Dm, G, Am, Am, F, G, C, G, Am, F, C, G, Dm, Em], rim = noise(.12, 38, .7, 820, .1), slap = noise(.12, 30, .5, 420, .3), RIFFS = [[[0, 0, .7], [.75, 0, .4], [1.5, 7, .4], [2.5, 10, .4], [3, 12, .6]], [[0, 0, 1], [1.5, 0, .4], [2, 7, .7], [3, 5, .4], [3.5, 3, .4]], [[.5, 0, .4], [1, 0, .4], [1.5, 7, .9], [3, 0, .8]]], SCALE = [69, 72, 74, 76, 79, 81, 84]; let k = 3;
    for (let bar = 0; bar < bars; bar++) {
        const b = bar * 4, [root, q] = CHORDS[bar % 16], low = near(root, 33), third = q[1]; put(b + 2, kick, .72, 0, .05); put(b + 2, rim, .4, -.1, .35); if (bar % 4 === 3) put(b + 3.5, kick, .4, 0, .04); for (let i = 0; i < 8; i++) put(swing(b + i / 2), hat, i % 2 ? .3 : .18, .4, .1); if (bar % 8 === 0) put(b, crash, .1, .4, .3); if (bar % 8 === 7) [[3, 138], [3.25, 138], [3.5, 112], [3.75, 90]].forEach(([i, f]) => put(b + i, tom(f), .4, .2, .3)); for (const [i, g] of [[.5, .2], [1.5, .16], [1.75, .24], [2.75, .2], [3.5, .26]]) if (r() < .75) put(b + i, r() < .5 ? slap : tom(210), g, .5, .15);
        for (const [i, m, d] of RIFFS[(bar >> 1) % 3]) put(swing(b + i), string(low + (m === 10 || m === 3 ? third : m === 5 ? 7 : m), d, { tilt: 2.1, count: 6, decay: 1, attack: .01, drive: 1.4 }), .4, 0, .02);
        const close = q.map(v => near(root + v, 60)); for (const i of [1, 3]) for (const [off, g, pan] of [[0, .16, -.55], [.02, .1, .5]]) for (const m of close) put(b + i + off, string(m, .16, { tilt: .85, count: 12, decay: 8 }), g * 1.7, pan, .4);
        for (const i of [.5, 1.5, 2.5, 3.5]) for (const m of close) { const f = hz(m) / rate, n = Math.ceil(.3 * BEAT * rate), o = new Float32Array(n); for (let j = 0; j < n; j++) o[j] = (sine(f * j) + .6 * sine(2 * f * j) + .3 * sine(4 * f * j)) * Math.min(1, j / 200) * Math.min(1, (n - j) / 500); put(swing(b + i), o, .09, -.25, .25); }
        if (bar % 4 < 3) for (const [i, d] of [[[0, 1.4], [1.5, .5], [2, 1.8]], [[.5, .5], [1, 1], [2.5, 1.4]], [[0, 2.6], [3, .8]]][r() * 3 | 0]) { k = Math.max(0, Math.min(6, k + [-1, -1, 1, 1, 2, -2][r() * 6 | 0])); put(swing(b + i), string(SCALE[k], d, { tilt: 1.3, count: 7, decay: .25, attack: .045, vibrato: .35 }), .25, .15, .55); }
    }
}

/** Felton Music Hall: bluegrass with banjo rolls, mandolin chops, fiddle and an upright bass; no drums. */
function bluegrass({ r, bars, put, string, noise }) {
    const C = major(48), g = major(43), PART = [g, g, C, g, g, g, D, D, g, g, C, g, g, D, g, g, C, C, g, g, D, D, g, g], ROLL = [0, 2, 3, 1, 2, 3, 0, 3], chop = noise(.05, 70, .6), SCALE = [67, 69, 71, 74, 76, 79, 81, 83, 86]; let k = 4;
    for (let bar = 0; bar < bars; bar++) {
        const b = bar * 4, [root, q] = PART[bar % 24], low = near(root, 31), close = q.map(v => near(root + v, 60)).sort((x, y) => x - y), end = bar % 8 === 7;
        put(b, string(low, 1.3, { tilt: 1.9, count: 6, decay: 3, attack: .008 }), .62, 0, .06); put(b + 2, string(near(root + 7, 31), 1.2, { tilt: 1.9, count: 6, decay: 3, attack: .008 }), .56, 0, .06); if (end) put(b + 3, string(low + 2, .8, { tilt: 1.9, count: 6, decay: 3 }), .5, 0, .06);
        for (const i of [1, 3]) { put(b + i, chop, .2, -.5, .12); for (const m of close) put(b + i, string(m + 12, .18, { tilt: .8, count: 10, decay: 16 }), .11, -.5, .15); }
        for (const i of [0, 1, 2, 3]) for (const [j, m] of [low + 12, low + 19, ...close].entries()) if (i % 2 || j < 2) put(b + i + j * .012, string(m, .7, { tilt: 1.2, count: 9, decay: 3.4 }), i % 2 ? .055 : .1, .5, .12);
        const tones = [close[0], close[1], close[2], 79]; for (let i = 0; i < 16; i++) { if (end && i > 11) break; put(b + i / 4, string(tones[ROLL[i % 8]] + (i % 8 === 4 && r() < .4 ? 2 : 0), .3, { tilt: .55, count: 14, decay: 7, attack: .002 }), i % 4 ? .13 : .19, .3, .1); }
        if (bar % 16 < 14) for (const [i, d] of [[[0, 1], [1, .5], [1.5, .5], [2, 2]], [[0, .5], [.5, .5], [1, 1], [2, 1], [3, 1]], [[0, 1.5], [1.5, .5], [2, 1], [3, .5], [3.5, .5]]][r() * 3 | 0]) { k = Math.max(0, Math.min(8, k + [-2, -1, -1, 1, 1, 2][r() * 6 | 0])); let m = SCALE[k]; if (i === 0) { let n = 0; while (!q.some(v => (m - root - v + 1200) % 12 === 0) && n++ < 9) m = SCALE[k = (k + 1) % 9]; } for (const [x, y] of [[0, .15], [q[1] === 4 && i === 0 ? 5 : 12, .035]]) put(b + i, string(m + x, d * 1.03, { tilt: 1, count: 14, decay: .1, attack: .05, bend: -.5, vibrato: d > .8 ? .4 : .1 }), y, -.15, .3); }
    }
}

/** Lighthouse Point: a picked guitar with a hand drum, over waves, a few gulls, and sea lions on the rock. */
function lighthouse({ N, L, R, r, rate, bars, put, swing, string, noise, tom }) {
    const PART = [D, A, Bm, G, D, A, G, A, Bm, G, D, A, G, D, A, D, Em, G, D, A], shake = noise(.09, 34, .85), SCALE = [62, 64, 66, 69, 71, 74, 76, 78]; let k = 4;
    for (let bar = 0; bar < bars; bar++) {
        const b = bar * 4, [root, q] = PART[bar % 20], low = near(root, 38), close = q.map(v => near(root + v, 57)).sort((x, y) => x - y), pick = [low, close[1], close[2], close[0] + 12, near(root + 7, 38), close[2], close[1] + 12, close[2]]; pick.forEach((m, i) => put(swing(b + i / 2), string(m, i % 4 ? .9 : 1.8, { tilt: 1.15, count: 11, decay: 2.2 }), i % 4 ? .2 : .32, -.1, .2));
        for (let i = 0; i < 8; i++) put(swing(b + i / 2), shake, i % 2 ? .12 : .07, .45, .05); for (const [i, f, g] of [[0, 92, .4], [1.5, 175, .2], [2, 92, .28], [3, 175, .24]]) put(swing(b + i), tom(f), g, .3, .1);
        if (bar % 4 !== 3) for (const [i, d] of [[[0, 1.5], [2, 1.5]], [[.5, .5], [1, 1], [2.5, 1.2]], [[0, 1], [1, 1], [2, 2]]][r() * 3 | 0]) { k = Math.max(0, Math.min(7, k + [-2, -1, -1, 1, 1, 2][r() * 6 | 0])); put(swing(b + i), string(SCALE[k] + 12, d, { tilt: 1.25, count: 9, decay: 1.7, bend: -.2, vibrato: .15 }), .17, .1, .35); }
    }
    // Waves: slow swells of filtered noise, different in each ear, five to the loop.
    [L, R].forEach((out, side) => { let a = 0, c = 0; for (let i = 0; i < 2 * N; i++) { const t = i % N / N, w = r() * 2 - 1, s = Math.pow(.5 + .5 * Math.sin(2 * Math.PI * (5 * t + side * .07)), 3); a += (w - a) * (.03 + .22 * s); c += (a - c) * .5; if (i >= N) out[i - N] += c * (.05 + .3 * s); } });
    for (const [at, pan] of [[9, -.6], [10.2, -.5], [31, .7], [47, .2], [48, .3], [66, -.3]]) { const n = Math.ceil(.34 * rate), o = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / n; p += (1650 - 700 * t + 260 * Math.sin(Math.PI * Math.min(1, t * 3))) / rate; o[i] = (sine(p) + .6 * sine(2 * p) + .3 * sine(3 * p)) * Math.sin(Math.PI * t); } put(at, o, .035, pan, .6); }
    for (const at of [20, 20.8, 21.6, 55, 55.9]) { const n = Math.ceil(.22 * rate), o = new Float32Array(n); let p = 0, y = 0; for (let i = 0; i < n; i++) { const t = i / n; p += (300 - 90 * t) / rate; const v = p % 1 * 2 - 1; y += (v - y) * .25; o[i] = y * Math.sin(Math.PI * t) * (.7 + .3 * Math.sin(i * .02)); } put(at, o, .05, .75, .7); }
}

/** Each tune's tempo and length in bars of four beats. */
export const TUNES = {
    garden: { bpm: 104, bars: 24, swing: .07, seed: 1965, play: garden }, rock: { bpm: 148, bars: 32, seed: 1976, play: rock }, blues: { bpm: 116, bars: 24, swing: 1 / 6, seed: 1992, play: blues },
    reggae: { bpm: 78, bars: 16, swing: .06, seed: 2020, play: reggae }, bluegrass: { bpm: 124, bars: 24, seed: 2019, play: bluegrass }, lighthouse: { bpm: 92, bars: 20, swing: .05, seed: 1967, play: lighthouse }
};
export function renderTune(name = 'garden', rate = RATE) { const tune = TUNES[name], s = studio(tune, rate); tune.play(s); return s.finish(); }
