/** Exact point tests for the numerical orbit search. The input matrices are
 * projective and in the original frame. Work on a private field: adjoining i
 * or complex conjugates must not change the reported group field. */
import { ExactMat, exactFromWord, fracFromNumber, deserializeExactContext } from './exact.js';
import { geometryContext } from './arithmetic.js';

// Only group products survive a move. Point decisions are strictly per request.
let groupCache;
export function stabilizerOracle(input) {
    if (!input.exact) return null;
    // Old callers that supply a nontrivial frame but no point must not be
    // silently tested at j. The UI sends the decimal ball coordinates.
    const origin = [1,0,0,0,0,0,1,0,0];
    if (!input.basepointBall && input.B?.some((x,i) => x !== origin[i])) return null;
    const point = input.basepointBall || [0,0,0];
    if (point.length !== 3 || !(Math.hypot(...point) < 1)) return null;
    let K, words, lift, B, Bi, unavailable = false;
    let products;
    const answers = new Map();
    function init() {
        const data = input.exact;
        const key = JSON.stringify(data);
        if (groupCache?.key !== key || groupCache.products.size > 2048) {
            const ctx = data.kind === 'tower' ? geometryContext(data) : deserializeExactContext(data);
            groupCache = { key, K:ctx.field, words:ctx.words || ctx, lift:ctx.lift || (M=>M), products:new Map() };
        }
        ({K, words, lift, products} = groupCache);
        if (data.kind === 'tower') K.maxDegree = Math.max(64, K.deg);
        // In the ball, [[1+z,x+iy],[x-iy,1-z]] takes j to (x,y,z)
        // projectively. No transcendental distance or square root is needed.
        if (point.some(x => x !== 0)) {
            const [x,y,z] = point.map(t => K.fromFrac(fracFromNumber(t)));
            const one = K.one();
            const iy = y.isZero() ? y : y.mul(K.adjoinRoot([one,K.zero(),one], {re:0, im:1}, {text:'i',tex:'i'}));
            B = new ExactMat(one.add(z), x.add(iy), x.sub(iy), one.sub(z));
            Bi = B.adj();
        }
        products.set('', ExactMat.identity(words.field));
    }
    function element(word) {
        if (!K) init();
        const id = word.join(',');
        if (!products.has(id)) products.set(id, exactFromWord(word, words.gens, words.field));
        return products.get(id);
    }
    return {
        get available() { return !unavailable; },
        get checked() { return answers.size; },
        element,
        // Normalize only inside the stabilizer. Exact proportionality, including
        // the orientation bit, decides equality in closure, not rounded PSL keys.
        key(M) {
            const row = [M.a,M.b,M.c,M.d], inv = row.find(x => !x.isZero()).inv();
            return Number(M.anti) + ':' + row.map(x => x.mul(inv).c.join(',')).join('|');
        },
        fixes(word) {
            if (unavailable) return null;
            const id = word.join(',');
            if (answers.has(id)) return answers.get(id);
            try {
                const product = element(word);
                const g = lift(product);
                // ExactMat.mul conjugates the right operand for anti-isometries.
                // j is fixed by conjugation. A fixes j iff AA* is scalar.
                const {a,b,c,d} = B ? Bi.mul(g).mul(B) : g;
                // A rational symmetry in a large complex field (Riley cusps)
                // needs no field extension. Only construct σ if actually needed.
                const bar = x => x.rational?.() ? x : x.conj();
                const ok = a.mul(bar(c)).add(b.mul(bar(d))).isZero()
                    && a.mul(bar(a)).add(b.mul(bar(b))).equals(c.mul(bar(c)).add(d.mul(bar(d))));
                answers.set(id, ok);
                return ok;
            } catch (err) {
                unavailable = true;
                console.warn('Stabilizer check switched to numerical arithmetic:', err.message);
                return null;
            }
        }
    };
}
