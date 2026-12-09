"""Main Presentation Calculator pipeline: matrices → full 3-step analysis + exact presentation.

Step 1: Zariski closure, trace field k, quaternion algebra A, unbounded primes S,
        generator classification table across all places, and congruence closure Δ.
Step 2: Discreteness at every unbounded place (Bruhat–Tits trees at primes in S;
        Dirichlet domains in H²/H³ with Poincaré's theorem, hyperbolic area/volume,
        Bloch–Wigner Galois-conjugate volumes, and Borel covolume).
Step 3: Arithmeticity (both when discrete — lattice vs thin — and when non-discrete:
        coset enumeration + Bass–Serre graph of groups, vertex orbits, congruence
        stabilizers, thinness certificates, Euclidean Bianchi & number rings,
        quaternion orders, Vaserstein/Benoist–Oh cusps, and FlashBeam coverings).
"""

from __future__ import annotations

from fractions import Fraction
from time import monotonic

import flint

from .algebra import (
    F_prime_above,
    Place,
    descend_to_Q,
    descend_to_real,
    infinite_places,
    quaternion_algebra,
    trace_field,
    unbounded_primes,
)
from .arithmetic import (
    Group,
    InfinitePlace,
    RationalField,
    RationalPrime,
    Undecidable,
    element_order,
    gp,
    parse_group,
    pdeg,
    word_text,
)
from .bianchi import _BIANCHI_RINGS, bianchi_index_F, bianchi_ring
from .cgt import GroupPresentation
from .charsets import (
    format_generator_table_markdown,
    format_generator_table_text,
    generator_table,
)
from .congruence_shape import compute_congruence_closure_Q, format_congruence_text
from .covering import covering_certificate
from .cusps import cusp_certificate, vaserstein_applies
from .dirichlet_h2 import _enumerate, dirichlet, fuchsian_pair_test
from .dirichlet_h3 import dirichlet3
from .graph_of_groups import decompose_graph_of_groups, format_graph_of_groups_text
from .number_rings import integral_index_bianchi, integral_index_Q, number_ring_analysis
from .quaternion_orders import definite_index_Q_NF
from .rewriting import prune_presentation
from .sarith_q_cosets import arithmetic_index_Q
from .sarith_q_orbits import (
    certify_congruence_stabilizer,
    certify_thin_Q,
    orbit_decide_auto,
)
from .tree import decide_at_prime
from .volumes import (
    borel_covolume,
    dirichlet_cycle,
    place_volumes,
    recognize_rational,
)
from .zariski import zariski_closure

DEFAULTS = dict(
    tree_seconds=6,
    h2_seconds=30,
    h2_depth=6,
    h2_cap=6000,
    h3_seconds=60,
    h3_depth=5,
    h3_cap=3000,
    coset_seconds=8,
    max_cosets=1_000_000,
    orbit_seconds=12,
    cong_stab_seconds=8,
    cong_closure_seconds=3.0,
    thin_seconds=6,
    cusp_seconds=10,
    cusp_elements=40000,
    bianchi_seconds=15,
    bianchi_cosets=2_000_000,
    quat_seconds=10,
    quat_cosets=1_500_000,
    covering_seconds=12,
    covering_beam=350,
    covering_flash=24,
    compute_charsets=True,
    compute_congruence=True,
    compute_volumes=True,
    compute_graph_of_groups=True,
    prune_relators=True,
)


class Result:
    """Structured result of `analyze(...)`, matching the webapp's 3-step cards."""

    def __init__(self):
        self.verdict: str = "undecided"
        self.reason: str = ""
        self.arithmeticity: str | None = None        # 'arithmetic' | 'thin' | 'unknown' | None
        self.arithmeticity_reason: str = ""
        self.presentation = None
        self.steps: list[tuple[str, str]] = []
        self.places: list = []
        self.unbounded_primes: list[str] = []
        self.closure = None
        self.field = None
        self.trace_field = None
        self.algebra = None
        self.generator_table: dict | None = None
        self.congruence_closure: dict | None = None
        self.place_volumes: dict | None = None
        self.borel_covolume: dict | None = None
        self.covolume_ratio: Fraction | None = None
        self.graph_of_groups: dict | None = None
        self.index = None
        self.orbits = None
        self.congruence = None
        self.thin = None
        self.cusps = None
        self.covering = None
        self.seconds: float = 0.0
        self.input = None

    def _input_lines(self) -> list[str]:
        g = self.input
        if not g:
            return []
        fld = f"over ℚ(w), {g['field']} = 0" if g["field"] else "over ℚ"
        mats = "; ".join("[" + ", ".join(f"[{a}, {b}]" for a, b in m) + "]" for m in g["mats"])
        return [
            f"Random group (seed {g['seed']}): {g['label']} {fld}"
            + (" — in the database range" if g.get("scope") else ""),
            mats,
        ]

    def __repr__(self) -> str:
        out = self._input_lines()
        head = f"{self.verdict.upper()}"
        if self.verdict == "geometric" and self.arithmeticity in ("arithmetic", "thin"):
            head += f" ({self.arithmeticity})"
        out.append(f"{head} — {self.reason}")
        if self.arithmeticity_reason and self.verdict == "geometric":
            out.append(f"Arithmeticity: {self.arithmeticity_reason}")
        if self.presentation is not None:
            out.append("Presentation: " + repr(self.presentation))
        else:
            out.append("Presentation: not computed")
        return "\n".join(out)

    def report(self) -> str:
        """Full structured 3-step plain-text report matching the webapp."""
        lines = []
        lines.extend(self._input_lines())
        head = self.verdict.upper()
        if self.verdict == "geometric" and self.arithmeticity in ("arithmetic", "thin"):
            head += f" ({self.arithmeticity})"
        lines.append(f"=== {head} ===")
        lines.append(self.reason)
        if self.arithmeticity_reason and self.verdict == "geometric":
            lines.append(f"Arithmeticity: {self.arithmeticity_reason}")

        if self.presentation is not None:
            P = self.presentation
            lines.append("")
            lines.append("Presentation:")
            lines.append(f"  {repr(P)}")
            try:
                lines.append(f"  H1(Γ) = {P.abelianization()}")
            except Exception:
                pass
            if getattr(P, "note", ""):
                lines.append(f"  Note: {P.note}")
            if getattr(P, "pruned", None):
                pr = P.pruned
                lines.append(f"  Knuth–Bendix pruned {pr['dropped']} redundant relator(s) (from {pr['before']})")

        # Step 1
        lines.append("")
        lines.append("[Step 1 · Zariski closure & arithmetic data]")
        if self.closure is not None:
            lines.append(f"  Closure: {self.closure.summary}")
        if self.trace_field is not None:
            lines.append(f"  Trace field k = {self.trace_field}")
        if self.algebra is not None:
            A = self.algebra
            if A.split:
                lines.append("  Quaternion algebra A = M₂(k) (split)")
            else:
                rams = [f"∞{i + 1}" for i in A.ram_real] + [self.trace_field.prime_label(p) for p in A.ram_finite]
                lines.append(f"  Quaternion algebra A ramified at: {', '.join(rams)}")
        if self.trace_field is not None:
            S_txt = f"{{{', '.join(self.unbounded_primes)}}}" if self.unbounded_primes else "∅"
            lines.append(f"  Unbounded primes S = {S_txt}")
        if self.congruence_closure is not None:
            Sp = [int(p) for p in self.unbounded_primes if p.isdigit()]
            lines.append(f"  Congruence closure Δ: {format_congruence_text(self.congruence_closure, Sp)}")
        if self.generator_table and self.generator_table.get("columns"):
            lines.append("  Generators across places:")
            for ln in format_generator_table_text(self.generator_table).splitlines():
                lines.append("    " + ln)

        # Step 2
        if self.places:
            lines.append("")
            lines.append("[Step 2 · Discreteness at each place]")
            for pl in self.places:
                extra = []
                if isinstance(pl.data, dict):
                    if "area" in pl.data:
                        extra.append(f"area ≈ {pl.data['area']:.6f}")
                    if "faces" in pl.data:
                        extra.append(f"{pl.data['faces']} faces")
                    if "sides" in pl.data:
                        extra.append(f"{pl.data['sides']} sides")
                ex_s = f" ({', '.join(extra)})" if extra else ""
                lines.append(f"  {pl.label:6s}: {pl.status:11s}{ex_s} — {pl.detail}")
            if self.place_volumes and self.place_volumes.get("ok"):
                pv = self.place_volumes
                at_s = ", ".join(f"{k}: {v['value']:.8f}" for k, v in pv["at"].items())
                lines.append(f"  Bloch–Wigner volumes: {at_s}")
            if self.borel_covolume:
                bc = self.borel_covolume
                s = f"  Borel covolume P(O¹): {bc['covol']:.8f} (|d_k|={bc['disc']}, ζ_k(2)≈{bc['zeta2']:.6f})"
                if self.covolume_ratio is not None:
                    s += f" → ratio = {self.covolume_ratio}"
                lines.append(s)

        # Step 3
        step3_lines = []
        if self.arithmeticity_reason:
            step3_lines.append(f"  Verdict: {self.arithmeticity} — {self.arithmeticity_reason}")
        if self.index and isinstance(self.index, dict) and self.index.get("index"):
            step3_lines.append(f"  Index: {self.index['index']} (ambient: {self.index.get('ambient', 'Λ')})")
        if self.graph_of_groups:
            for ln in format_graph_of_groups_text(self.graph_of_groups).splitlines():
                step3_lines.append("  " + ln)
        if self.covering and isinstance(self.covering, dict):
            step3_lines.append(
                f"  FlashBeam covering: {self.covering.get('status')} "
                f"({self.covering.get('covered', 0)}/{self.covering.get('targets', 0)} targets, "
                f"{self.covering.get('reps', 0)} reps)"
            )
        if step3_lines:
            lines.append("")
            lines.append("[Step 3 · Arithmeticity]")
            lines.extend(step3_lines)

        lines.append("")
        lines.append(f"Elapsed: {self.seconds:.2f} s")
        return "\n".join(lines)

    def _repr_markdown_(self) -> str:
        inp = self._input_lines()
        head = f"**{self.verdict.upper()}**"
        if self.verdict == "geometric" and self.arithmeticity in ("arithmetic", "thin"):
            head += f" *({self.arithmeticity})*"
        lines = (
            ([f"<small>{inp[0]}<br><code>{inp[1]}</code></small>", ""] if inp else [])
            + [f"{head} — {self.reason}", ""]
        )
        if self.arithmeticity_reason and self.verdict == "geometric":
            lines.append(f"**Arithmeticity:** {self.arithmeticity_reason}")
            lines.append("")

        if self.presentation is not None:
            P = self.presentation
            if P.size <= 3000:
                lines.append(f"$${P.tex()}$$")
            else:
                lines.append(
                    f"A presentation on {len(P.names)} generators with {len(P.relators)} relators ({P.size} letters); see `.presentation`."
                )
            extra = []
            if not P.complete:
                extra.append("relations found; completeness not proved")
            if P.note:
                extra.append(P.note)
            if getattr(P, "pruned", None):
                extra.append(f"KB-pruned {P.pruned['dropped']} relators")
            try:
                extra.append(f"$H_1 = {_h1_tex(P.abelianization())}$")
            except Exception:
                pass
            if extra:
                lines.append("<small>" + " · ".join(extra) + "</small>")
        else:
            lines.append("*Presentation not computed.*")

        if self.trace_field is not None:
            S_txt = r"\{" + ", ".join(self.unbounded_primes) + r"\}" if self.unbounded_primes else r"\varnothing"
            alg_txt = (
                "split ($M_2(k)$)"
                if self.algebra.split
                else "ramified at "
                + ", ".join(
                    [f"∞{i + 1}" for i in self.algebra.ram_real]
                    + [self.trace_field.prime_label(p) for p in self.algebra.ram_finite]
                )
            )
            lines.append("")
            lines.append(f"**1 · Arithmetic data:** trace field $k = {self.trace_field}$, quaternion algebra {alg_txt}, unbounded primes $S = {S_txt}$.")

        if self.congruence_closure is not None:
            Sp = [int(p) for p in self.unbounded_primes if p.isdigit()]
            lines.append(f"**Congruence closure Δ:** {format_congruence_text(self.congruence_closure, Sp)}")

        if self.generator_table and self.generator_table.get("columns"):
            lines.append("")
            lines.append(format_generator_table_markdown(self.generator_table))

        if self.place_volumes and self.place_volumes.get("ok"):
            pv = self.place_volumes
            at_s = ", ".join(f"{k}: `{v['value']:.8f}`" for k, v in pv["at"].items())
            lines.append("")
            lines.append(f"**Volumes (Bloch–Wigner):** {at_s}")
        if self.borel_covolume:
            bc = self.borel_covolume
            s = f"**Borel covolume $P(\\mathcal{{O}}^1)$:** `{bc['covol']:.8f}`"
            if self.covolume_ratio is not None:
                s += f" (ratio `{self.covolume_ratio}`)"
            lines.append(s)

        if self.graph_of_groups:
            lines.append("")
            lines.append("```text\n" + format_graph_of_groups_text(self.graph_of_groups) + "\n```")

        lines.append(f"\n<small>{self.seconds:.2f} s</small>")
        return "\n".join(lines)

    def details(self) -> str:
        """Full report plus every pipeline step log."""
        out = [self.report(), "", "--- Step log ---"]
        for t, s in self.steps:
            out.append(f"[{t}] {s}")
        return "\n".join(out)

    def to_dict(self) -> dict:
        """JSON-serializable summary of the analysis."""
        d = {
            "verdict": self.verdict,
            "reason": self.reason,
            "arithmeticity": self.arithmeticity,
            "arithmeticity_reason": self.arithmeticity_reason,
            "seconds": round(self.seconds, 4),
            "trace_field": str(self.trace_field) if self.trace_field is not None else None,
            "unbounded_primes": list(self.unbounded_primes),
            "presentation": repr(self.presentation) if self.presentation is not None else None,
            "H1": self.presentation.abelianization() if self.presentation is not None else None,
            "places": [
                {"label": p.label, "kind": p.kind, "status": p.status, "detail": p.detail}
                for p in self.places
            ],
        }
        if self.congruence_closure is not None:
            d["congruence_closure"] = {
                "index": self.congruence_closure.get("index"),
                "levels": self.congruence_closure.get("levels"),
                "classes": self.congruence_closure.get("classes"),
            }
        if self.place_volumes and self.place_volumes.get("ok"):
            d["volumes"] = {k: v["value"] for k, v in self.place_volumes["at"].items()}
        if self.borel_covolume:
            d["borel_covolume"] = self.borel_covolume["covol"]
            if self.covolume_ratio is not None:
                d["covolume_ratio"] = str(self.covolume_ratio)
        if self.graph_of_groups:
            d["graph_of_groups"] = self.graph_of_groups
        if self.index and isinstance(self.index, dict) and self.index.get("index") is not None:
            d["index"] = self.index["index"]
        return d


def _h1_tex(s: str) -> str:
    return s.replace("ℤ", r"\mathbb{Z}").replace(" × ", r" \times ")


def _rational_descent(F, G):
    """If every generator is projectively rational, re-read Γ over ℚ."""
    if F.is_Q:
        return None
    Q = RationalField()
    out = []
    for g in G:
        es = F.entries(g)
        piv = next(e for e in es if not F.is_zero(e))
        inv = 1 / piv
        row = []
        for e in es:
            x = gp("lift")(e * inv)
            if pdeg(x) > 0:
                return None
            row.append(Fraction(str(x)))
        out.append(Q.from_entries(row))
    return Q, out


def analyze(mats, field=None, root=None, **settings) -> Result:
    """Decide Γ = ⟨mats⟩ ⊂ PGL₂(F) and return a structured Result.

    Parameters
    ----------
    mats : list
        2×2 nested lists of ints, Fractions, or strings in `w` (e.g. `'(1+w)/2'`).
    field : str or None
        Minimal polynomial of `w` (e.g. `'w^2+1'`), or `None` for ℚ.
    root : int or complex or None
        Which embedding to display (does not affect the verdict).
    **settings
        Overrides for `DEFAULTS`.
    """
    S_ = dict(DEFAULTS)
    S_.update(settings)
    t0 = monotonic()
    R = Result()
    F, G = parse_group(mats, field, root)
    d = _rational_descent(F, G)
    if d is not None:
        F, G = d
        R.steps.append(("field", "Every generator is a scalar multiple of a rational matrix: computing over ℚ."))
    R.field = F
    names = [f"g{i + 1}" for i in range(len(G))]
    try:
        _run(R, F, G, names, S_)
    except Undecidable as e:
        R.verdict, R.reason = "undecided", f"an exact test could not be completed ({e})"
    if R.presentation is not None:
        if S_.get("prune_relators", True) and len(R.presentation.relators) > 1:
            try:
                R.presentation = prune_presentation(R.presentation, seconds=1.5)
            except Exception:
                pass
        _check_relators(F, G, R.presentation)
    R.seconds = monotonic() - t0
    return R


def _run(R: Result, F, G, names: list[str], S_: dict) -> None:
    # 1 ── Zariski closure
    C = zariski_closure(F, G)
    R.closure = C
    R.steps.append(("zariski", C.summary))
    if not C.dense:
        R.verdict = "algebraic"
        R.reason = f"not Zariski dense — {C.summary}"
        R.presentation = C.presentation
        if R.presentation is not None:
            _check_relators(F, G, R.presentation)
        return

    # Trace field & quaternion algebra
    K = trace_field(F, G)
    A = quaternion_algebra(F, K, G)
    R.trace_field, R.algebra = K, A

    # Skolem–Noether descent when k = ℚ over a bigger field of definition
    if not F.is_Q and K.is_Q and S_.get("descent", True):
        if A.split:
            d_res = descend_to_Q(F, G)
            if d_res is not None:
                Q_f, G_q, _ = d_res
                R.steps.append(("descent", "trace field k = ℚ and quaternion algebra splits: conjugated Γ into PGL₂(ℚ)."))
                _run(R, Q_f, G_q, names, dict(S_, descent=False))
                return
        elif F.r1 == 0 and not A.ram_real:
            d_res = descend_to_real(F, G)
            if d_res is not None:
                L_f, G_l, d_sq = d_res
                R.steps.append(("descent", f"trace field k = ℚ and quaternion algebra splits at ∞: embedded Γ in PGL₂(ℚ(√{d_sq}))."))
                _run(R, L_f, G_l, names, dict(S_, descent=False))
                return

    S, wit = unbounded_primes(F, K, G)
    infs = infinite_places(F, K, A)
    R.unbounded_primes = [K.prime_label(p) for p in S]
    R.steps.append((
        "places",
        f"trace field k = {K}; quaternion algebra "
        f"{'split' if A.split else 'ramified at ' + ', '.join([f'∞{i + 1}' for i in A.ram_real] + [K.prime_label(p) for p in A.ram_finite])}; "
        f"Γ unbounded at S = {{{', '.join(R.unbounded_primes)}}}; "
        f"noncompact places at ∞: {', '.join(p.label for p in infs if not p.ramified) or 'none'}",
    ))

    # 1b ── Generator table across all places (charSets.js)
    if S_.get("compute_charsets", True):
        try:
            R.generator_table = generator_table(F, K, A, G, S, infs)
        except Exception:
            pass

    # 1c ── Congruence closure Δ over ℚ (congruence.js + congruenceShape.js)
    if F.is_Q and S_.get("compute_congruence", True):
        try:
            Sp = [int(p) for p in S]
            R.congruence_closure = compute_congruence_closure_Q(G, Sp, seconds=S_.get("cong_closure_seconds", 3.0))
            if R.congruence_closure is not None:
                R.steps.append(("congruence", format_congruence_text(R.congruence_closure, Sp)))
        except Exception:
            pass

    nc = [p for p in infs if not p.ramified]
    discrete_at = []
    pres_candidates = []

    # 2a ── Primes in S
    for pr in S:
        P = F_prime_above(F, K, pr)
        pl = Place("finite", K.prime_label(pr), k_prime=pr, F_prime=P)
        r = decide_at_prime(F, P, G, seconds=S_["tree_seconds"])
        pl.status = r["verdict"]
        pl.detail = r["reason"]
        pl.data = r
        R.places.append(pl)
        R.steps.append((f"prime {pl.label}", f"{pl.status}: {r['reason']}"))
        if r["verdict"] == "discrete":
            discrete_at.append(pl)
            if "relators" in r:
                note = r.get("free_product") or (f"free of rank {r['free_rank']}" if r.get("free_rank") else "")
                pres_candidates.append(
                    GroupPresentation(names, r["relators"], True, note=f"from the tree at {pl.label}: {note}").simplified()
                )

    # 2b ── Places at ∞
    integral = (not S) and (len(nc) == 1)
    for pl in nc:
        if pl.kind == "real" and pl.F_inf is not None and pl.F_inf.real:
            r = dirichlet(F, pl.F_inf, G, depth=S_["h2_depth"], cap=S_["h2_cap"], seconds=S_["h2_seconds"])
            pl.status = r.status
            pl.detail = r.reason
            pl.data = r.info
            if r.status == "discrete":
                discrete_at.append(pl)
                pres_candidates.insert(0, r.presentation)
                fa = r.info.get("finite_area")
                pl.headline = "Fuchsian, " + ("finite area" if fa else "infinite area")
                if fa and integral and S_.get("compute_volumes", True):
                    try:
                        bc = borel_covolume(K, A, "real")
                        if bc and "area" in r.info:
                            R.borel_covolume = bc
                            R.covolume_ratio = recognize_rational(r.info["area"] / bc["covol"])
                    except Exception:
                        pass
            else:
                if F.is_Q and r.status != "nondiscrete":
                    fp = fuchsian_pair_test(G)
                    if fp is not None:
                        if fp["status"] == "discrete":
                            pl.status = "discrete"
                            pl.detail = f"{fp['reason']}; Γ⁺ has index ≤ 2 in Γ."
                            pl.headline = "Fuchsian"
                            discrete_at.append(pl)
                            if fp.get("free_plus"):
                                pres_candidates.insert(0, GroupPresentation(names, [], True, note="free of rank 2 (Fricke/Sanov)"))
                        elif fp["status"] == "nondiscrete":
                            pl.status = "nondiscrete"
                            pl.detail = fp["reason"]
                if pl.status not in ("discrete", "nondiscrete") and integral:
                    pl.status = "discrete"
                    pl.detail = (
                        "Γ is bounded at every prime and the quaternion algebra splits at only this place at ∞, "
                        f"so Γ lies in a lattice there (the units of an order): discrete. (Dirichlet: {r.reason})"
                    )
                    discrete_at.append(pl)
        else:
            w = _complex_elliptic_witness(F, K, G, pl)
            jw = None if w is not None else _jorgensen_witness(F, G, pl.F_inf)
            if w is not None:
                pl.status = "nondiscrete"
                pl.detail = f"{word_text(w)} is elliptic of infinite order at this place, so Γ is not discrete there."
            elif jw is not None:
                pl.status = "nondiscrete"
                pl.detail = f"Jørgensen’s inequality fails for the Zariski-dense pair {word_text(jw[0])}, {word_text(jw[1])}, so Γ is not discrete there."
            elif pl.F_inf is None:
                pl.status, pl.detail = "unknown", "no embedding of F above this place"
            else:
                r = dirichlet3(F, pl.F_inf, G, depth=S_["h3_depth"], cap=S_["h3_cap"], seconds=S_["h3_seconds"])
                pl.status, pl.detail, pl.data = r.status, r.reason, r.info
                if r.status == "discrete":
                    discrete_at.append(pl)
                    pres_candidates.insert(0, r.presentation)
                    fv = r.info.get("finite_volume")
                    pl.headline = "Kleinian, " + ("finite volume" if fv else "infinite volume")
                    if fv and S_.get("compute_volumes", True) and "walls" in r.info:
                        try:
                            cyc = dirichlet_cycle(r.info["walls"], basepoint=r.info.get("basepoint", (0.0, 0.0, 0.0, 1.0)))
                            pv = place_volumes(cyc, F, G, infs, pl)
                            if pv.get("ok"):
                                R.place_volumes = pv
                                R.steps.append(("volumes", ", ".join(f"{k}: {v['value']:.8f}" for k, v in pv["at"].items())))
                                if integral:
                                    bc = borel_covolume(K, A, "complex")
                                    if bc:
                                        R.borel_covolume = bc
                                        R.covolume_ratio = recognize_rational(pv["value"] / bc["covol"])
                        except Exception:
                            pass
                elif integral:
                    pl.status = "discrete"
                    pl.detail = (
                        "Γ is bounded at every prime and the quaternion algebra splits at only this place at ∞, "
                        f"so Γ lies in an arithmetic lattice of PSL₂(ℂ) (the units of an order): discrete. (Dirichlet polyhedron: {r.reason})"
                    )
                    discrete_at.append(pl)
        R.places.append(pl)
        R.steps.append((f"place {pl.label}", f"{pl.status}: {pl.detail}"))

    # ── If discrete at one or more places: GEOMETRIC + Step 3 discrete arithmeticity check!
    if discrete_at:
        R.verdict = "geometric"
        where = ", ".join(p.label for p in discrete_at)
        R.reason = f"discrete at {where}" + (f" ({discrete_at[0].headline})" if discrete_at[0].headline else "")
        R.presentation = pres_candidates[0] if pres_candidates else None
        _check_discrete_arithmeticity(R, F, K, A, G, S, nc, discrete_at, names, S_)
        if R.presentation is not None:
            _check_relators(F, G, R.presentation)
        return

    # 3 ── Arithmeticity when NOT discrete at any single place
    if not S and not nc:
        R.verdict, R.reason = "undecided", "Γ is bounded at every place (impossible for a dense Γ; check the input)"
        return

    if F.is_Q and S:
        Sp = [int(p) for p in S]
        r = arithmetic_index_Q(list(G), Sp, seconds=S_["coset_seconds"], max_cosets=S_["max_cosets"], names=names)
        if r.get("index"):
            R.index = r
            ki = r["kernel_index"]
            lam = f"PGL₂(ℤ[1/{','.join(map(str, Sp))}])"
            r["ambient"] = lam
            R.verdict = "arithmetic"
            R.arithmeticity = "arithmetic"
            R.reason = (
                f"not discrete at any single place; [{lam} : Γ] = {r['index']}"
                if ki == 1
                else f"not discrete at any single place; the subgroup of index {ki} fixing a vertex at every prime outside S has index {r['index']} in {lam}"
            )
            if r.get("conjugated_at"):
                R.reason += f" (after conjugating a fixed vertex to o at {', '.join(map(str, r['conjugated_at']))})"
            R.arithmeticity_reason = R.reason
            if S_.get("compute_graph_of_groups", True) and r.get("table") and r.get("ambient_pres"):
                try:
                    R.graph_of_groups = decompose_graph_of_groups(r["ambient_pres"], r["table"])
                except Exception:
                    pass
            R.presentation = r.get("presentation")
            if R.presentation is not None:
                _check_relators(F, G, R.presentation)
            R.steps.append(("arithmetic", R.reason))
            return

        # 3b ── vertex orbits on ∏ T_p with Stallings stabilizers
        o = orbit_decide_auto(list(G), Sp, seconds=S_["orbit_seconds"])
        R.orbits = o
        if o.get("verdict") == "sarith":
            R.index = o
            ki = o["kernel_index"]
            lam = f"PGL₂(ℤ[1/{','.join(map(str, Sp))}])"
            o["ambient"] = lam
            R.verdict = "arithmetic"
            R.arithmeticity = "arithmetic"
            R.reason = (
                f"not discrete at any single place; [{lam} : Γ] = {o['index']} (via vertex orbits on ∏T_p)"
                if ki == 1
                else f"not discrete at any single place; the subgroup of index {ki} fixing a vertex at every prime outside S has index {o['index']} in {lam} (via vertex orbits)"
            )
            R.arithmeticity_reason = R.reason
            R.steps.append(("orbits", R.reason))
            return
        if o.get("verdict") == "thin" and o.get("finite_stabilizers") and len(Sp) == 1:
            p0 = Sp[0]
            R.verdict = "geometric"
            R.arithmeticity = "thin"
            R.reason = f"discrete at {p0} — cocompact lattice on T_{p0 + 1} ({o['reps']} vertex orbit(s) with finite stabilizers)"
            R.arithmeticity_reason = "discrete at one place with ≥ 2 unbounded places (thin)"
            for pl in R.places:
                if pl.kind == "finite" and str(pl.label) == str(p0):
                    pl.status, pl.headline, pl.detail = "discrete", "cocompact lattice on tree", R.reason
            R.steps.append(("orbits", R.reason))
            return
        if o.get("verdict") == "thin":
            R.verdict = "thin"
            R.arithmeticity = "thin"
            R.reason = f"infinite-index subgroup of PGL₂(ℤ[1/{','.join(map(str, Sp))}]) ({o['reps']} vertex orbit(s) on ∏T_p, infinite vertex stabilizer)"
            R.arithmeticity_reason = R.reason
            R.steps.append(("orbits", R.reason))
            return

        # 3c ── congruence-targeted stabilizer search
        cs = certify_congruence_stabilizer(list(G), Sp, seconds=S_["cong_stab_seconds"])
        R.congruence = cs
        if cs.get("ok"):
            R.verdict = "arithmetic"
            R.arithmeticity = "arithmetic"
            lam = f"PGL₂(ℤ[1/{','.join(map(str, Sp))}])"
            R.reason = (
                f"not discrete at any single place; arithmetic in {lam} via congruence stabilizer "
                f"([PGL₂(ℤ) : Γ_o] = {cs['stab_index']}"
                + (f", kernel index {cs['kernel_index']}" if cs.get("kernel_index", 1) > 1 else "")
                + ")"
            )
            R.arithmeticity_reason = R.reason
            R.steps.append(("congStab", R.reason))
            return

        # 3d ── exact thin-group certificates
        Q_f = RationalField()
        inf_pl = InfinitePlace(Q_f, 0, True, None)

        def _arch_check(H_mats):
            hr = dirichlet(Q_f, inf_pl, H_mats, depth=10, cap=6000, seconds=3)
            return {"verified": True, "faces": hr.info.get("faces")} if hr.status == "discrete" else None

        th = certify_thin_Q(list(G), Sp, seconds=S_["thin_seconds"], arch_check=_arch_check)
        R.thin = th
        if th.get("thin"):
            R.verdict = "thin"
            R.arithmeticity = "thin"
            R.reason = th["detail"]
            R.arithmeticity_reason = R.reason
            if th.get("relators"):
                R.presentation = GroupPresentation(names, th["relators"], True, note=th.get("note", ""))
                _check_relators(F, G, R.presentation)
            R.steps.append(("thinCert", R.reason))
            return

        R.verdict = "undecided"
        R.reason = f"not discrete at any single place, and coset enumeration in PGL₂(ℤ[1/S]) did not close ({r.get('reason')})"
        R.steps.append(("arithmetic", R.reason))
        return

    # 3c (NF) ── Totally definite quaternion order N(O[1/S])/k^×
    expected_r1 = 1 if K.is_Q else K.r1
    if not F.is_Q and S and getattr(K, "r2", 0) == 0 and len(A.ram_real) == expected_r1 and S_.get("quaternion", True):
        qr = definite_index_Q_NF(
            F, K, A, G, S, names=names, seconds=S_["quat_seconds"],
            max_cosets=S_["quat_cosets"], want_presentation=True,
        )
        R.index = qr
        if qr and qr.get("index"):
            R.verdict = "arithmetic"
            R.arithmeticity = "arithmetic"
            S_txt = ", ".join(qr["S"])
            k_lbl = "ℚ" if K.is_Q else "k"
            ki_txt = f" (subgroup of index {qr['kernel_index']})" if qr["kernel_index"] > 1 else ""
            qr["ambient"] = f"N(𝒪[1/{{{S_txt}}}])/{k_lbl}^×"
            R.reason = f"not discrete at any single place; finite index {qr['index']} in {qr['ambient']}{ki_txt}"
            R.arithmeticity_reason = R.reason
            R.steps.append(("quaternion", R.reason))
            if qr.get("presentation") is not None:
                _check_relators(F, G, qr["presentation"])
                R.presentation = qr["presentation"]
            return
        elif qr and (qr.get("reason") or qr.get("error")):
            R.steps.append(("quaternion", qr.get("reason") or qr.get("error")))

    # 3d (NF) ── Bianchi coset enumeration in PGL₂(O[1/S]) over ℚ(√−1), ℚ(√−2), ℚ(√−3)
    if not F.is_Q and S and bianchi_ring(F) is not None and S_.get("bianchi", True):
        br = bianchi_index_F(
            F, G, seconds=S_["bianchi_seconds"], max_cosets=S_["bianchi_cosets"],
            want_presentation=True, names=names,
        )
        R.index = br
        if br and br.get("index"):
            R.verdict = "arithmetic"
            R.arithmeticity = "arithmetic"
            S_txt = ", ".join(br["S"])
            ring_nm = _BIANCHI_RINGS[br["ring"]]["name"]
            lam = f"PGL₂({ring_nm}[1/{{{S_txt}}}])"
            br["ambient"] = lam
            R.reason = f"not discrete at any single place; finite index {br['index']} in {lam}"
            R.arithmeticity_reason = R.reason
            R.steps.append(("bianchi", R.reason))
            if br.get("presentation") is not None:
                _check_relators(F, G, br["presentation"])
                R.presentation = br["presentation"]
            return
        elif br and (br.get("reason") or br.get("error")):
            R.steps.append(("bianchi", br.get("reason") or br.get("error")))

    # 3e (NF) ── Vaserstein / Benoist–Oh cusp certificate over number fields
    if vaserstein_applies(F, K, A, S):
        S_F = [RationalPrime(F, p) if F.is_Q else F_prime_above(F, K, pr) for pr in S]
        c_res = cusp_certificate(F, G, S_F=S_F, max_elements=S_["cusp_elements"], seconds=S_["cusp_seconds"])
        R.cusps = c_res
        if c_res.get("found"):
            R.verdict = "arithmetic"
            R.arithmeticity = "arithmetic"
            S_txt = ", ".join(c_res["S"]) if c_res.get("S") else "∅"
            R.reason = (
                f"not discrete at any single place; S-arithmetic (S = {{{S_txt}}}) via a lattice of unipotents "
                f"at cusp {c_res['cusp']} (Vaserstein; Benoist–Oh, parabolic {word_text(c_res['parabolic'], names)})"
            )
            R.arithmeticity_reason = R.reason
            R.steps.append(("cusps", R.reason))
            return

    # 3f (NF) ── FlashBeam covering certificate
    if S_.get("covering", True) and (S or vaserstein_applies(F, K, A, S)):
        cov_res = covering_certificate(
            F, K, A, G, S, infs,
            seconds=S_["covering_seconds"],
            beam_width=S_["covering_beam"],
            flash_size=S_["covering_flash"],
        )
        R.covering = cov_res
        R.steps.append((
            "covering",
            f"{cov_res.get('status')} ({cov_res.get('covered', 0)}/{cov_res.get('targets', 0)} targets, {cov_res.get('reps', 0)} reps)",
        ))
        if cov_res.get("ok"):
            R.verdict = "arithmetic"
            R.arithmeticity = "arithmetic"
            S_txt = ", ".join(K.prime_label(pr) for pr in S) if S else "∅"
            R.reason = f"not discrete at any single place; S-arithmetic (S = {{{S_txt}}}) via {cov_res['method']}"
            R.arithmeticity_reason = R.reason
            return

    R.verdict = "undecided"
    unknown = [p.label for p in R.places if p.status == "unknown"]
    if unknown:
        R.reason = f"discreteness not decided at {', '.join(unknown)}"
    else:
        R.reason = "not discrete at any single place, and no arithmeticity certificate succeeded"


def _check_discrete_arithmeticity(R: Result, F, K, A, G, S, nc, discrete_at, names, S_) -> None:
    """Step 3 when Γ is discrete at one or more places: determine arithmetic (lattice) vs thin."""
    n_unb = len(S) + len(nc)
    if n_unb >= 2:
        R.arithmeticity = "thin"
        R.arithmeticity_reason = (
            f"thin (infinite index in Λ): Γ is discrete at {discrete_at[0].label}, "
            f"whereas the ambient arithmetic group Λ is an irreducible lattice across {n_unb} unbounded places"
        )
        R.steps.append(("arithmeticity", R.arithmeticity_reason))
        return

    # Exactly 1 unbounded place: Γ is arithmetic iff it is a lattice there!
    pl = discrete_at[0]
    if pl.kind == "real":
        if F.is_Q and not S:
            ir = integral_index_Q(G)
            if ir is not None:
                R.index = ir
                if ir["finite_index"]:
                    R.arithmeticity = "arithmetic"
                    R.arithmeticity_reason = f"arithmetic lattice: [PGL₂(ℤ) : Γ] = {ir['index']} (via Stallings folding)"
                else:
                    R.arithmeticity = "thin"
                    R.arithmeticity_reason = "thin: infinite index in PGL₂(ℤ) (via Stallings folding)"
                R.steps.append(("arithmeticity", R.arithmeticity_reason))
                return
        if isinstance(pl.data, dict) and "finite_area" in pl.data:
            if pl.data["finite_area"]:
                R.arithmeticity = "arithmetic"
                area_s = f" (area ≈ {pl.data['area']:.6f})" if "area" in pl.data else ""
                R.arithmeticity_reason = f"arithmetic Fuchsian lattice: single unbounded place and finite area{area_s}"
            else:
                R.arithmeticity = "thin"
                R.arithmeticity_reason = "thin: infinite-area Fuchsian subgroup"
            R.steps.append(("arithmeticity", R.arithmeticity_reason))
            return

    if pl.kind == "complex":
        if not S and bianchi_ring(F) is not None:
            br = integral_index_bianchi(F, G, names=names, seconds=min(S_["bianchi_seconds"], 6.0))
            if br and br.get("index"):
                R.index = br
                R.arithmeticity = "arithmetic"
                R.arithmeticity_reason = f"arithmetic Kleinian lattice: index {br['index']} in {br['ambient']}"
                R.steps.append(("arithmeticity", R.arithmeticity_reason))
                return
        if isinstance(pl.data, dict) and "finite_volume" in pl.data:
            if pl.data["finite_volume"]:
                R.arithmeticity = "arithmetic"
                vol_s = (
                    f" (vol ≈ {R.place_volumes['value']:.6f})"
                    if R.place_volumes and R.place_volumes.get("ok")
                    else ""
                )
                R.arithmeticity_reason = f"arithmetic Kleinian lattice: single unbounded place and finite volume{vol_s}"
            else:
                R.arithmeticity = "thin"
                R.arithmeticity_reason = "thin: infinite-volume Kleinian subgroup"
            R.steps.append(("arithmeticity", R.arithmeticity_reason))
            return

    R.arithmeticity = "unknown"
    R.arithmeticity_reason = "discrete at the single unbounded place; covolume not yet certified"


def _jorgensen_witness(F, G, place, depth=3, cap=150):
    if place is None:
        return None
    elems = list(_enumerate(F, G, depth, cap).values())
    vals = []
    for g, w in elems:
        t = F.tau(g)
        z = complex(F.acb_of(t, place, 64)) if not F.is_Q else complex(float(t))
        vals.append((g, w, t, z))
    cands = [v for v in vals if abs(v[3] - 4) < 1]
    for A, wA, tA, zA in cands:
        for B, wB, tB, zB in vals:
            if B is A:
                continue
            c = F.tr(
                _raw_mul(
                    F,
                    _raw_mul(F, F.entries(A), F.entries(B)),
                    _raw_mul(F, F.entries(F.adj(A)), F.entries(F.adj(B))),
                )
            ) / (F.det(A) * F.det(B))
            zc = complex(F.acb_of(c, place, 64)) if not F.is_Q else complex(float(c))
            if abs(zA - 4) + abs(zc - 2) >= 0.999:
                continue
            if F.is_Q:
                ok = abs(Fraction(tA) - 4) + abs(Fraction(c) - 2) < 1
            else:
                a1 = (F.acb_of(tA, place, 200) - 4).abs_upper()
                a2 = (F.acb_of(c, place, 200) - 2).abs_upper()
                ok = (a1 + a2) < 1
            if not ok or F.is_zero(c - 2 * F.one if not F.is_Q else c - 2):
                continue
            if zariski_closure(F, [A, B]).dense:
                return wA, wB
    return None


def _raw_mul(F, X, Y):
    return [
        X[0] * Y[0] + X[1] * Y[2],
        X[0] * Y[1] + X[1] * Y[3],
        X[2] * Y[0] + X[3] * Y[2],
        X[2] * Y[1] + X[3] * Y[3],
    ]


def _check_relators(F, G, P, max_letters=20000):
    if P.size > max_letters:
        return
    gens = []
    extra = getattr(P, "extra", None) or {}
    words = getattr(P, "words", None) or {}
    G_orig = Group(F, G)
    for nm in P.names:
        if nm in extra:
            gens.append(F.from_entries(list(extra[nm])))
        elif isinstance(words, dict) and nm in words:
            gens.append(G_orig.eval(words[nm]))
        elif nm.startswith("g") and nm[1:].isdigit():
            gens.append(G[int(nm[1:]) - 1])
        else:
            return
    Gr = Group(F, gens)
    for r in P.relators:
        if not F.is_scalar(Gr.eval(r)):
            raise AssertionError(f"internal: relator {r} is not trivial")


def _complex_elliptic_witness(F, K, G, pl, depth=4):
    if pl.F_inf is None:
        return None
    elems = _enumerate(F, G, depth, 400)
    for k, (g, w) in elems.items():
        t = F.tau(g)
        if element_order(F, g) is not None:
            continue
        mp = gp("minpoly")(t)
        coeffs = [Fraction(str(c)) for c in gp("Vecrev")(mp)]
        from math import lcm
        L = 1
        for c in coeffs:
            L = lcm(L, c.denominator)
        P = flint.fmpz_poly([int(c * L) for c in coeffs])
        z = F.acb_of(t, pl.F_inf, 256)
        roots = [r for r, m in P.complex_roots()]
        near = [r for r in roots if r.overlaps(z)]
        if len(near) != 1:
            continue
        r = near[0]
        if not r.imag.is_zero():
            continue
        x = r.real
        if x > 0 and x < 4:
            return w
    return None
