/**
 * Add a prime P without assuming P=(pi). Write R for the ring with the
 * earlier primes inverted, G=GL2(R)/R*, and h for the order of [P] in Pic(R).
 *
 * An element fixing o in the larger group has content P^j over R and
 * determinant ideal P^(2j). Modulo scalar matrices j is defined mod h.
 * Thus the vertex group is G for odd h and an extension of G by C2 for
 * even h. The latter has TWO vertex orbits: no determinant has odd valuation.
 * Both vertex groups act transitively on their links (elementary matrices).
 * We present the second one over the common edge group by its coset action.
 *
 * Matrices below are integral representatives of projective classes.
 * In particular adj(M) represents the inverse even when det(M) is a nonunit.
 */
import { RI } from '../../Arithmetic/Tools/numberRingGroups/js/ring.js';
import { identity, hnf, bgcd } from './intlin.js';
import { idealGenerator, imaginaryGenerator } from './numberRingIndex.js';

const check = (ok, msg) => {
    if (!ok) throw Error(msg);
};
const inv = (w) =>
    w
        .slice()
        .reverse()
        .map((x) => -x);
const abs = (x) => (x < 0n ? -x : x);
const product = (F, A, B) => hnf(A.flatMap((x) => B.map((y) => F.mul(x, y)))).H.slice(0, F.n);
const norm = (H) => abs(RI.hnfIndex(H));

// An unsuccessful short-vector search is never a proof of nonprincipality.
// In degree two an exhaustive bound follows from a positive binary form.
// In a real quadratic field balance the two absolute values by a power
// of a unit u. Their squared sum is then at most 2 N (|Tr u|+1).
function excludesGenerator(L, H) {
    const F = L.nf;
    if (F.n !== 2) return false;
    const N = norm(H);
    if (!F.r1) return !imaginaryGenerator(F, H, N);
    const Q = (x) => F.trace(F.mul(x, x));
    const limit = 2n * N * (abs(F.trace(L.R._internal.units.fundamental[0])) + 1n);
    const [u, v] = H,
        a = Q(u),
        c = Q(v),
        b = Q(F.add(u, v)) - a - c,
        D = 4n * a * c - b * b;
    check(D > 0n, 'Invalid quadratic norm bound');
    // D x² <= 4c Q(xu+yv), and similarly for y.
    const bound = (t) => {
        let n = 0n;
        while ((n + 1n) ** 2n <= t && n <= 10000n) n++;
        return n;
    };
    const X = bound((4n * c * limit) / D),
        Y = bound((4n * a * limit) / D);
    if (X > 10000n || Y > 10000n || (2n * X + 1n) * (2n * Y + 1n) > 500000n) return false;
    for (let x = -X; x <= X; x++)
        for (let y = -Y; y <= Y; y++) {
            if (abs(F.norm(F.add(F.scale(u, x), F.scale(v, y)))) === N) return false;
        }
    return true;
}

// Representatives for the subgroup of the class group killed by earlier
// localizations. Repetitions are harmless. An odd multiple of h suffices.
// An even multiple d suffices if P^(d/2) is provably nonprincipal over R:
// then d/h is odd and P^(d/2) represents the unique class of order two
// in <[P]>. This also proves that the determinant parity is even.
export function idealSteps(L, primes, deadline) {
    const F = L.nf,
        O = identity(F.n);
    let previous = [O];
    return primes.map((r) => {
        if (r.pi) return { ...r, d: 1, alpha: r.pi };
        const powers = [O];
        for (let d = 1; d <= 16; d++) {
            powers.push(product(F, powers[d - 1], r.pr.H));
            for (const B of previous) {
                check(Date.now() < deadline, 'Ideal class search time limit');
                const H = product(F, powers[d], B);
                const alpha = idealGenerator(F, H, norm(H));
                if (!alpha || !RI.hnfContains(H, alpha) || abs(F.norm(alpha)) !== norm(H)) continue;
                if (!(d % 2) && !previous.every((C) => excludesGenerator(L, product(F, powers[d / 2], C)))) continue;
                check(previous.length * d <= 256, 'Too many localized ideal classes');
                previous = previous.flatMap((C) => powers.slice(0, d).map((A) => product(F, A, C)));
                return { ...r, d, alpha, powers };
            }
        }
        throw Error('Could not certify the ideal class at ' + r.p + ' within the search limits');
    });
}

// Solve a*d - b*c = alpha, with c,d in B, by integer row operations.
function complete(F, a, b, B, alpha) {
    const rows = [...B.map((t) => F.mul(a, t)), ...B.map((t) => F.neg(F.mul(b, t)))];
    const { H, U, rank } = hnf(rows);
    if (rank !== F.n) return null;
    let v = alpha.slice(),
        z = Array(rows.length).fill(0n);
    for (let i = 0; i < rank; i++) {
        if (v[i] % H[i][i]) return null;
        const m = v[i] / H[i][i];
        v = v.map((x, j) => x - m * H[i][j]);
        z = z.map((x, j) => x + m * U[i][j]);
    }
    // Keep the lift short by adding homogeneous solutions.
    for (const t of U.slice(rank).slice().reverse()) {
        const dot = (y) => y.reduce((s, x, j) => s + x * t[j], 0n);
        const n = dot(t),
            m = dot(z);
        const k = (m + (m < 0n ? -n : n) / 2n) / n;
        z = z.map((x, j) => x - k * t[j]);
    }
    const take = (i) => B.reduce((s, x, j) => F.add(s, F.scale(x, z[i + j])), F.zero());
    return [
        [a, b],
        [take(F.n), take(0)],
    ];
}

function lift(F, r, det) {
    const { d, powers, alpha } = r,
        k = Math.floor(d / 2);
    if (d === 1)
        return [
            [F.zero(), F.one()],
            [alpha, F.zero()],
        ];
    const A = powers[k],
        B = powers[d - k];
    // Odd: a,c,d in P^(k+1), b in P^k, so the induced edge is
    // infinity and is reversed. Even: all four entries in P^k.
    const candidates = (H) => {
        const rows = H;
        return rows.concat(rows.flatMap((x, i) => rows.slice(i + 1).flatMap((y) => [F.add(x, y), F.sub(x, y)])));
    };
    let best = null,
        score = null;
    for (const a of candidates(B))
        for (const b of candidates(A)) {
            const M = complete(F, a, b, B, alpha);
            if (!M || !F.eq(det(M), alpha)) continue;
            const size = M.flat(2).reduce((n, x) => n + x * x, 0n);
            if (!best || size < score) {
                best = M;
                score = size;
            }
        }
    check(best, 'No short matrix lift at ' + r.p);
    return best;
}

function primitive(M) {
    const g = M.flat(2).reduce((s, x) => bgcd(s, x), 0n);
    return g <= 1n ? M : M.map((row) => row.map((x) => x.map((t) => t / g)));
}

export function addIdealTree(ctx, r, older) {
    const { F, gens, rels, space, mul, adj, scalar, det, I, deadline } = ctx;
    const { pr, d, q } = r,
        odd = d % 2 === 1;
    const one = F.one(),
        zero = F.zero(),
        p = F.fromInt(pr.p);
    const checkTime = () => check(Date.now() < deadline, 'Ideal edge stabilizer time limit');
    const val = (x) => RI.valuationInt(F.subData.O, pr, x);
    const min = (M) => Math.min(...M.flat().map(val));
    const dist = (M) => val(det(M)) - 2 * min(M);
    const inside = (x) => RI.hnfContains(pr.H, x);
    // b/p has valuation -1 at P and is integral everywhere else.
    const local = (M) => {
        const k = min(M);
        if (!k) return M;
        const b = F.pow(pr.b, k),
            den = pr.p ** BigInt(k);
        return M.map((row) =>
            row.map((x) =>
                F.mul(x, b).map((t) => {
                    check(t % den === 0n, 'Invalid anti-uniformizer');
                    return t / den;
                }),
            ),
        );
    };
    const X = lift(F, r, det);
    check(dist(X) === (odd ? 1 : 0), 'Incorrect distance of the ideal lift');
    const j = gens.length + 1;
    let vertex = older;
    if (!odd) {
        const square = older(mul(X, X));
        rels.push([j, j, ...inv(square)]);
        for (let i = 0; i < gens.length; i++) {
            const image = older(mul(X, mul(gens[i], adj(X))));
            rels.push([j, i + 1, -j, ...inv(image)]);
        }
        gens.push(X);
        vertex = (M) => {
            // Either M or X^-1 M is in the old group. Test by exact word recovery.
            try {
                return older(M);
            } catch {
                return [j, ...older(primitive(mul(adj(X), M)))];
            }
        };
    }
    const base = gens.map(local);
    const points = [[one, zero]],
        T = [I],
        paths = [[]];
    const line = (v) => points.findIndex(([x, y]) => inside(F.sub(F.mul(x, v[1]), F.mul(y, v[0]))));
    for (let i = 0; i < points.length; i++)
        for (let k = 0; k < base.length; k++) {
            checkTime();
            const v = space.act(base[k], points[i]);
            if (line(v) >= 0) continue;
            points.push(v);
            T.push(mul(base[k], T[i]));
            paths.push([k + 1, ...paths[i]]);
            check(points.length <= q + 1, 'Too many residue lines');
        }
    check(points.length === q + 1, 'Incomplete link of the first vertex');
    const edges = [];
    for (let i = 0; i < points.length; i++)
        for (let k = 0; k < base.length; k++) {
            const t = line(space.act(base[k], points[i]));
            check(t >= 0, 'Missing residue line');
            const word = [...inv(paths[t]), k + 1, ...paths[i]];
            const M = primitive(mul(adj(T[t]), mul(base[k], T[i])));
            if (!scalar(M)) edges.push({ M, word });
        }
    let reps;
    if (odd) {
        check(dist(mul(X, X)) === 0, 'The lift does not reverse the edge');
        rels.push([j, j, ...inv(older(mul(X, X)))]);
        for (const { M, word } of edges) {
            checkTime();
            const h = primitive(mul(X, mul(M, adj(X))));
            check(dist(h) === 0, 'Invalid edge conjugation');
            rels.push([j, ...word, -j, ...inv(older(h))]);
        }
        gens.push(X);
    } else {
        // At the other vertex use the lattice R + P. U translates by b/p
        // and sends o to a different neighbor. Lower translations by P then
        // reach the remaining q-1 neighbors. They already belong to H.
        const U = [
                [p, pr.b],
                [zero, p],
            ],
            u = gens.length + 1;
        check(dist(U) === 2, 'Invalid upper translation');
        const same = (A, B) => dist(mul(adj(A), B)) === 0;
        reps = [
            { M: I, word: [] },
            { M: U, word: [u] },
        ];
        for (let i = 1; i < reps.length && reps.length <= q; i++)
            for (const c of pr.H) {
                const B = [
                        [one, zero],
                        [c, one],
                    ],
                    M = mul(B, reps[i].M);
                if (reps.some((t) => same(t.M, M))) continue;
                reps.push({ M, word: older(B).concat(reps[i].word) });
            }
        check(reps.length === q + 1, 'Incomplete link of the second vertex');
        // These relations reduce every word in H and U to t_i h. Each
        // generator permutes the transversal, so inverses reduce as well.
        // H embeds via the first vertex and the t_i H are distinct.
        for (const g of [...edges, { M: U, word: [u] }]) {
            const seen = new Set();
            for (const t of reps) {
                checkTime();
                const M = mul(g.M, t.M),
                    s = reps.find((a) => same(a.M, M));
                check(s && !seen.has(s), 'Invalid action on the second link');
                seen.add(s);
                if (t === reps[0] && s === t) continue;
                const h = primitive(mul(adj(s.M), M));
                check(inside(local(h)[1][0]), 'Invalid edge correction');
                rels.push([...g.word, ...t.word, ...inv(vertex(h)), ...inv(s.word)]);
            }
        }
        gens.push(U);
    }
    return (M) => {
        const path = [];
        let n = dist(M);
        check(Number.isFinite(n) && n <= 10000 && (odd || n % 2 === 0), 'Invalid determinant parity or distance');
        while (n > 0) {
            const A = local(M),
                c = inside(A[0][0]) && inside(A[1][0]) ? 1 : 0;
            const a = line([A[0][c], A[1][c]]);
            check(a >= 0, 'Missing initial direction');
            const B = mul(adj(T[a]), A);
            const t = odd ? { M: X, word: [j] } : reps.find((t) => dist(mul(adj(t.M), B)) === n - 2);
            check(t, 'Missing second edge');
            path.push(...paths[a], ...t.word);
            M = primitive(mul(adj(t.M), B));
            n -= odd ? 1 : 2;
            check(dist(M) === n && path.length <= 50000, 'The ideal tree walk did not descend');
        }
        return path.concat(vertex(M));
    };
}
