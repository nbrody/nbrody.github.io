# Presentation downloads

Open **details** on an arithmetic row to download JSON or GAP. In GAP,
read the file and use `pcGroup` for small examples. For a row shown up to conjugacy, check
which generating tuple the download uses.

The JSON key identifies the input. The matrices in `g` are in row-major
order. In an explicit presentation, `pres.gens` gives the ordered
generators. A zero-based `given` points to an input matrix. Auxiliary
generators carry their matrices or defining relations. Words in `relators`
and `gamma` use signed, one-based letters. The latter express the input
matrices in the presentation.

For `route = "table"` the download specifies a Reidemeister–Schreier
presentation. The ambient presentation is `lambda`. Right cosets are
numbered from zero and columns come in pairs for a generator and its
inverse. Take a generator for each positive edge, kill the edges of a
breadth-first spanning tree from zero, and read every ambient relator
at every vertex. Read `inputWords` at zero. The GAP download does this
construction. Some older lists were truncated when saved. In those cases
the page identifies a fresh presentation of the group on different
generators.

## Indexed presentations over ℚ

When the index is in the millions, even writing down the relations
can take a while. For `route = "indexed"`, the JSON stores a finite
coset action by its congruence data. Download **Module** and import
the .mjs file in Node to reconstruct the table once. For example,

```js
import { gamma, relator, nRelators, generatorMatrix } from './example.mjs';
console.log(gamma, relator(0), relator(nRelators - 1), generatorMatrix(1));
```

The relators are numbered from zero in JavaScript and from one in GAP.
In GAP use `pcRelator(i)`, `pcCount` and `pcInputs`. Above 50,000
relations the file leaves `pcGroup := pcBuild();;` to you. The largest
examples can exhaust memory if expanded.

Each column is an involution. We keep a generator for each directed
edge, kill the tree edges and include the involution squares among the
ambient relations read at each vertex. If [Γ:K] = 2, these steps present
K. We then add a lift u of the other coset, specify u² and give the
action of u by conjugation on the parity Schreier generators of K.
This presents Γ since every word reduces to a word in K or u times one.

To find the action, compute the image at all prime powers together,
including determinant classes and a single simultaneous sign. If the
finite quotient attains a known index, the preimage equals the subgroup.
Otherwise we require independent arithmeticity and certified prime
support. Test successive layers starting at least at p for odd p and
at 4 for p = 2. Equality of indices at consecutive levels gives the
entire next kernel. Taking pth powers lifts the traceless directions
one layer at a time, since (1 + p^e X)^p = 1 + p^(e+1) X mod p^(e+2)
in this range. We also check the primes together one layer deeper.

## Index filters

* **Γ** uses a proved subgroup index. **K** is for the index in the ambient
  group of the intersection or parity kernel when it is proper in Γ.
* **Δ** is the exact index of the congruence closure. The bound filter
  compares the *number obtained as a lower bound* for the subgroup index.
  It includes partial calculations. For example, ≤24 here makes no claim
  that the subgroup has index at most 24.
* For a rational localization with a finite prime inverted, an independent
  proof of finite index allows the exact joint closure to be used. Apply
  [Serre’s theorem, Section 2](https://www.college-de-france.fr/media/jean-pierre-serre/UPL8543926451197744553_Serre_Pb._Congruence_SL2.pdf)
  to the inverse image of the intersection with PSL₂ in SL₂. The joint
  calculation also keeps track of determinant classes. A finite image alone
  gives no such proof.

## Discrete rows

When the trace field is ℚ, the export adds `lattice` to a discrete row
(`js/discreteLattice.js`). With `kind = "arith"`, a subgroup of index
`kernelIndex` in Γ (Γ itself if this is 1) has the given `index` in a
conjugate of PGL₂(ℤ), by Stallings folding. With `kind = "infinite"`,
Γ has infinite index in PGL₂(ℤ[1/S]). In that case `lattice = true` marks
the groups with verified finite area in ℍ², which are non-arithmetic
lattices in PGL₂(ℝ).

## Rebuilding

`node batch/indexNF.mjs` looks for the exact index of each arithmetic
row over a number field that has none. Then run
`node batch/presentations.mjs --nf` for the presentations.


To recover missing rational split presentations, first refresh the web
previews, then run `node batch/indexedQ.mjs`. Use `--check-only` for a
dry run or `--keys FILE` for one key per line, including existing rows.

With the local JSONL logs in place, run `node database/export-web.mjs`
and `node database/verify-web.mjs` from the calculator directory. Commit
the web previews, manifest, and `web/full` buckets together. Each download
fetches one compressed bucket. The verifier checks that the keys and
previews agree, checks word alphabets, and follows the table actions.
