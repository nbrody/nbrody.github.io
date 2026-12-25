import { reduceToLambda, presentationPGL2ZS, wordInPGL2ZS } from './sarithIndex.js';
import { finiteAction } from './congruenceChain.js';

const adj = ([a, b, c, d]) => [d, -b, -c, a];
const mul = ([a, b, c, d], [e, f, g, h]) => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
const conjugate = (T, M) => mul(mul(T, M), adj(T));
const identity = [1n, 0n, 0n, 1n];
const letter = (x) => x + 1;

// Given an independently certified index of K and a level attaining it,
// construct a presentation indexed by cosets, without a simplification pass.
export function rationalSchreier(rows, S, powers, index, P = presentationPGL2ZS(S)) {
    const R = reduceToLambda(rows, S);
    if (!R || R.reps.size > 2) throw Error('Expected at most two parity classes');
    const action = finiteAction(R.kernelGens, S, powers, P.gens, index);
    const toWord = (M) => wordInPGL2ZS(M, P).map(letter);
    const inFrame = (M) => conjugate(adj(R.C), M);
    const lambda = {
        gens: P.gens.map((M, i) => ({ name: 'p' + (i + 1), M: M.map(String) })),
        relators: P.relators.map((w) => w.map(letter)).concat(P.gens.map((_, i) => [i + 1, i + 1])),
    };
    let extension;
    if (R.reps.size === 2) {
        // Hall extension. The parity Schreier generators generate K, so
        // they suffice for the conjugation relations, even for huge tables.
        const lift = [...R.reps.values()][1],
            U = inFrame(lift.M);
        extension = {
            matrix: U.map(String),
            lift: lift.w,
            odd: R.mats.map((M) => R.parity(M).some(Boolean)),
            square: toWord(mul(U, U)),
            pairs: R.kernelGens
                .filter((M) => M[1] || M[2] || M[0] !== M[3])
                .map((M) => [toWord(M), toWord(conjugate(U, M))]),
        };
    }
    const inputWords = R.mats.map((M, i) =>
        toWord(extension?.odd[i] ? mul(adj(extension.matrix.map(BigInt)), inFrame(M)) : inFrame(M)),
    );
    const pres = {
        route: 'indexed',
        tableFrom: 'congruence',
        index,
        kernelIndex: R.reps.size,
        frame: R.C.map(String),
        conjugatedAt: R.conjugatedAt,
        action,
        extension,
        inputWords,
        nGenerators: index * P.gens.length + (extension ? 1 : 0),
        nRelators: index * lambda.relators.length + index - 1 + (extension ? extension.pairs.length + 1 : 0),
    };
    return { S, lambda, pres };
}
