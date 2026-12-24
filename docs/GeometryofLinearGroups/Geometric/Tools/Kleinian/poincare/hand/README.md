# `?hand`: the page in Nic's handwriting (pilot)

Open `poincare/?hand`. Without the parameter nothing here is loaded.

- `hand.js` replaces each word of prose and each label with inline SVG written by the V3 model
  (`docs/handwriting`). The real text stays in the DOM, transparent, for selection and screen readers.
- `hand-worker.js` runs that model, importing `docs/handwriting/lecture-worker.js` itself. A checkout
  without that folder uses the deployed copy at nbrody.github.io/handwriting.
- `NicHand-*.woff2` and `NicTeX-*.woff2` are sampled from the V3 and math models for text that
  SVG cannot replace: inputs, MathQuill, menus, MathJax, and readouts that are still changing.

Rebuild the faces after retraining a model:

```sh
python3 -m venv /tmp/hand && /tmp/hand/bin/pip install fonttools brotli shapely
node build/sample-strokes.cjs ../../../../../../handwriting > /tmp/strokes.json
/tmp/hand/bin/python build/build_fonts.py /tmp/strokes.json ../../vendor/mathjax/output/chtml/fonts/woff-v2 .
```

`g` and the parentheses in the faces come from the handwritten samples stored in the V3 model, not its
decoder: at 13px the decoded `g` reads as `q`, and the decoded `(` has corners that show at matrix size.

Characters neither model was trained on are assembled in `build/sample-strokes.cjs`. Most are built
from trained strokes (é, %, …, ½, ↗); λ, ζ, Γ, ✓, ∠ and | are drawn by hand there. `&` is written `+`.
