/**
 * Parse a word in the generators: lower case for a generator and upper case
 * for its inverse (`a b A B`), or explicit `g1`, `g2`, …, with optional `'`
 * and `^n` / `^{-n}` exponents. Separators are optional.
 */
export function parseWord(str, nGens) {
    const s = String(str || '');
    const out = [];
    let i = 0;
    while (i < s.length) {
        const ch = s[i];
        if (/[\s*,.·]/.test(ch)) { i++; continue; }
        let idx, sign = 1;
        if (ch === 'g' || ch === 'G') {
            const m = /^[gG]_?\{?(\d+)\}?/.exec(s.slice(i));
            if (!m) throw new Error(`expected a generator number after “${ch}”`);
            idx = parseInt(m[1], 10);
            i += m[0].length;
        } else if (/[a-z]/.test(ch)) { idx = ch.charCodeAt(0) - 96; i++; }
        else if (/[A-Z]/.test(ch)) { idx = ch.charCodeAt(0) - 64; sign = -1; i++; }
        else throw new Error(`unexpected character “${ch}”`);
        if (!(idx >= 1 && idx <= nGens)) throw new Error(`g${idx} is not a generator of this group (it has ${nGens})`);
        while (s[i] === "'" || s[i] === '′') { sign = -sign; i++; }
        let exp = 1;
        if (s[i] === '^') {
            i++;
            const m = /^\s*\{?\s*(-?\d+)\s*\}?/.exec(s.slice(i));
            if (!m) throw new Error('expected an integer exponent after “^”');
            exp = parseInt(m[1], 10);
            i += m[0].length;
        }
        const total = sign * exp;
        if (out.length + Math.abs(total) > 10000) throw new Error('Word exceeds 10,000 letters');
        for (let k = 0; k < Math.abs(total); k++) out.push(total >= 0 ? idx : -idx);
    }
    return out;
}
