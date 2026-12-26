// Only accept known controls and bounded inputs from a shared URL.
export function validateState(data, palettes, rules) {
    const check = ok => { if (!ok) throw new Error('Invalid shared configuration'); };
    const { view, mats, word, a, collapse, camera, source, trace } = data;
    const between = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;
    const vector = v => Array.isArray(v) && v.length === 3 && v.every(x => between(x, -1e12, 1e12));
    const pose = p => vector(p.target) && vector(p.dir) && Math.hypot(...p.dir) > 0 && between(p.size, 1e-12, 1e12);
    check(data.v === 1 && pose(camera) && (!source || pose(source)));
    check(['half', 'disk'].includes(view.base) && ['q', 'levels', 'zero'].includes(view.edges));
    check(palettes.some(p => p.id === view.palette) && rules.some(r => r.id === view.rule));
    for (const k of ['far', 'hor', 'ortho', 'carry']) check(typeof view[k] === 'boolean');
    for (const [k, id] of Object.entries({ dep: 'dep', N: 'den', lam: 'lam', h: 'hgt', dur: 'dur' })) {
        const slider = document.getElementById(id);
        const steps = (view[k] - slider.min) / slider.step;
        check(between(view[k], +slider.min, +slider.max) && Math.abs(steps - Math.round(steps)) < 1e-6);
    }
    const expression = s => typeof s === 'string' && s.length <= 1024 && !/[<>&$]/.test(s);
    check(expression(a) && between(collapse, 0, 1));
    check(Array.isArray(mats) && mats.length <= 64 && mats.every(m => Array.isArray(m) && m.length === 4 && m.every(expression)));
    check(Array.isArray(word) && word.length <= 512 && word.every(n => Number.isInteger(n) && Math.abs(n) > 0 && Math.abs(n) <= mats.length));
    check(!trace || Object.values(trace).every(v => Number.isFinite(v) || (typeof v === 'string' && /^[\w.-]{0,64}$/.test(v))));
    return data;
}

// v2 keeps the URL fragment in the ASCII base64url alphabet. The field, theme
// and view in the page name let preview clients choose a card without the hash.
const viewKeys = ['dep', 'N', 'lam', 'h', 'edges', 'base', 'far', 'hor', 'ortho', 'dur', 'palette', 'rule', 'carry'];
const packPose = p => p && [...p.target, ...p.dir, p.size].map(x => +x.toPrecision(10));
const unpackPose = a => a && { target: a.slice(0, 3), dir: a.slice(3, 6), size: a[6] };

export function encodeShare(s) {
    const fields = [s.mats, s.example, s.word, s.a, s.collapse, packPose(s.camera), packPose(s.source),
        viewKeys.map(k => s.view[k]), s.preset, s.trace];
    let binary = '';
    for (const byte of new TextEncoder().encode(JSON.stringify(fields))) binary += String.fromCharCode(byte);
    return '2.' + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function decodeShare(payload) {
    if (!payload.startsWith('2.')) return JSON.parse(decodeURIComponent(payload));
    const binary = atob(payload.slice(2).replaceAll('-', '+').replaceAll('_', '/'));
    const json = new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
    const [mats, example, word, a, collapse, camera, source, values, preset, trace] = JSON.parse(json);
    return { v: 1, mats, example, word, a, collapse, camera: unpackPose(camera), source: unpackPose(source),
        view: Object.fromEntries(viewKeys.map((k, i) => [k, values[i]])), preset, trace };
}

export function previewName(field, view, collapse, light) {
    const model = field === 'Q' ? view.base : field;
    return model + (view.ortho ? '-ortho' : '') + (collapse >= 0.9 ? '-flat' : '') + (light ? '-light' : '');
}
