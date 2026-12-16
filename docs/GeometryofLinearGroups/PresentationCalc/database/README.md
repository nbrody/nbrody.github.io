# Presentation downloads

Open **details** on an arithmetic row to download JSON or GAP. In GAP,
read the file and use `pcGroup`. For a row shown up to conjugacy, check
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

## Rebuilding

With the local JSONL logs in place, run `node database/export-web.mjs`
and `node database/verify-web.mjs` from the calculator directory. Commit
the web previews, manifest, and `web/full` buckets together. Each download
fetches one compressed bucket. The verifier checks that the keys and
previews agree, checks word alphabets, and follows the table actions.
