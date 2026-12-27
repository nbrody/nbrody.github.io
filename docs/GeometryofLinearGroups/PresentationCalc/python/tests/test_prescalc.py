"""Comprehensive test suite for prescalc (compatible with both unittest and pytest)."""

from __future__ import annotations

import json
import math
import subprocess
import sys
import unittest
from fractions import Fraction
from pathlib import Path

SRC_DIR = Path(__file__).resolve().parent.parent / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

import prescalc  # noqa: E402
from prescalc import (  # noqa: E402
    analyze,
    analyze_random,
    bloch_wigner,
    certify_thin_Q,
    prune_relators,
    random_group,
    recognize_rational,
    zeta_k2,
)


class TestAlgebraicGroups(unittest.TestCase):
    def test_klein_four(self):
        r = analyze([[[0, 1], [-1, 0]], [[0, 1], [1, 0]]])
        self.assertEqual(r.verdict, "algebraic")
        self.assertIsNotNone(r.presentation)
        self.assertEqual(r.presentation.abelianization(), "ℤ/2 × ℤ/2")

    def test_bs12_borel(self):
        r = analyze([[[2, 0], [0, 1]], [[1, 1], [0, 1]]])
        self.assertEqual(r.verdict, "algebraic")
        self.assertIsNotNone(r.presentation)
        self.assertEqual(r.presentation.abelianization(), "ℤ")


class TestGeometricAndDiscreteArithmeticity(unittest.TestCase):
    def test_psl2z_arithmetic_lattice(self):
        r = analyze([[[1, 1], [0, 1]], [[0, -1], [1, 0]]])
        self.assertEqual(r.verdict, "geometric")
        self.assertEqual(r.arithmeticity, "arithmetic")
        self.assertEqual(r.index["index"], 2)
        self.assertEqual(r.presentation.abelianization(), "ℤ/6")
        self.assertIsNotNone(r.generator_table)
        self.assertIsNotNone(r.congruence_closure)

    def test_thin_fuchsian(self):
        r = analyze([[[1, 3], [0, 1]], [[1, 0], [3, 1]]])
        self.assertEqual(r.verdict, "geometric")
        self.assertEqual(r.arithmeticity, "thin")
        self.assertEqual(r.presentation.abelianization(), "ℤ^2")

    def test_tree_discrete_thin(self):
        r = analyze([[[0, 1], [2, 0]], [[1, 1], [-1, 0]]])
        self.assertEqual(r.verdict, "geometric")
        self.assertEqual(r.arithmeticity, "thin")
        self.assertIsNotNone(r.presentation)

    def test_figure_eight_volumes_and_bianchi(self):
        r = analyze([[[1, 1], [0, 1]], [[1, 0], ["-w", 1]]], field="w^2+w+1")
        self.assertEqual(r.verdict, "geometric")
        self.assertEqual(r.arithmeticity, "arithmetic")
        self.assertEqual(r.index["index"], 12)
        self.assertIsNotNone(r.place_volumes)
        self.assertTrue(r.place_volumes["ok"])
        self.assertAlmostEqual(r.place_volumes["value"], 2.0298832128193, places=10)
        self.assertEqual(r.covolume_ratio, Fraction(12, 1))
        self.assertEqual(r.presentation.abelianization(), "ℤ")

    def test_picard_group(self):
        r = analyze([[[1, 1], [0, 1]], [[1, "w"], [0, 1]], [[0, -1], [1, 0]]], field="w^2+1")
        self.assertEqual(r.verdict, "geometric")
        self.assertEqual(r.arithmeticity, "arithmetic")
        self.assertIsNotNone(r.place_volumes)
        self.assertAlmostEqual(r.place_volumes["value"], 0.3053218647257, places=10)
        self.assertEqual(r.covolume_ratio, Fraction(1, 1))

    def test_schottky_thin(self):
        r = analyze([[[1, 4], [0, 1]], [[1, 0], ["4w", 1]]], field="w^2+1")
        self.assertEqual(r.verdict, "geometric")
        self.assertEqual(r.arithmeticity, "thin")


class TestSArithmeticAndNewModules(unittest.TestCase):
    def test_sarith_q_congruence_gog_kb(self):
        r = analyze([[[1, 1], [0, 1]], [[1, 0], [3, 1]], [[2, 0], [0, 1]]])
        self.assertEqual(r.verdict, "arithmetic")
        self.assertEqual(r.index["index"], 8)
        self.assertIsNotNone(r.congruence_closure)
        self.assertEqual(r.congruence_closure["index"], 8)
        self.assertIsNotNone(r.graph_of_groups)
        self.assertEqual(r.graph_of_groups["n_vertices"], 1)
        self.assertEqual(r.graph_of_groups["n_inversions"], 1)
        self.assertIsNotNone(r.presentation)
        self.assertEqual(len(r.presentation.relators), 4)
        self.assertIn("Congruence closure", r.report())
        self.assertIn("Bass–Serre", r.report())

    def test_descent_to_Q(self):
        r = analyze([[["w", "w"], [0, "w"]], [[0, "-w"], ["w", 0]], [["2*w", 0], [0, "w"]]], field="w^2+1")
        self.assertEqual(r.verdict, "arithmetic")
        self.assertEqual(r.index["index"], 2)

    def test_bianchi_sarith(self):
        r = analyze([[[1, 1], [0, 1]], [[1, 0], ["w/3", 1]]], field="w^2+1")
        self.assertEqual(r.verdict, "arithmetic")
        self.assertEqual(r.index["index"], 32)

    def test_hurwitz_quaternion_order(self):
        r = analyze([[["1+w", "1"], ["-1", "1-w"]], [["1+2*w", "0"], ["0", "1-2*w"]]], field="w^2+1")
        self.assertEqual(r.verdict, "arithmetic")
        self.assertEqual(r.index["index"], 48)

    def test_thin_cert_q(self):
        th = certify_thin_Q([(7, 2, 3, 1), (0, 2, 3, 0)], [2, 3])
        self.assertTrue(th.get("thin"))

    def test_knuth_bendix_pruning(self):
        res = prune_relators(2, [[2, 2], [2, -1, 2, -1], [2, 1, 1, 2, 1, 1]])
        self.assertEqual(res["dropped"], 1)
        self.assertEqual(len(res["relators"]), 2)

    def test_bloch_wigner_and_zeta(self):
        # Regular ideal tetrahedron: D(e^{i pi/3}) = 1.0149416064096536...
        v = bloch_wigner(complex(0.5, math.sqrt(3) / 2))
        self.assertAlmostEqual(v, 1.0149416064096536, places=12)
        self.assertEqual(recognize_rational(12.0000001), Fraction(12, 1))
        from prescalc.arithmetic import RationalField
        self.assertAlmostEqual(zeta_k2(RationalField())["value"], math.pi**2 / 6, places=12)

    def test_random_group_seeded(self):
        g1 = random_group(5)
        g2 = random_group(5)
        self.assertEqual(g1["mats"], g2["mats"])
        r = analyze_random(5)
        self.assertIn(r.verdict, ("algebraic", "geometric", "arithmetic", "thin", "undecided"))

    def test_cli_json(self):
        proc = subprocess.run(
            [sys.executable, "-m", "prescalc.cli", "1,1,0,1|0,-1,1,0", "--json"],
            env={"PYTHONPATH": str(SRC_DIR)},
            capture_output=True,
            text=True,
            check=True,
        )
        data = json.loads(proc.stdout)
        self.assertEqual(data["verdict"], "geometric")
        self.assertEqual(data["arithmeticity"], "arithmetic")
        self.assertEqual(data["index"], 2)


class TestBianchiIndex(unittest.TestCase):
    def test_generator_too_long_is_not_dropped(self):
        """No index, rather than the index of the subgroup the other generators generate."""
        from prescalc.bianchi import index_in_bianchi

        o, one = (0, 0), (1, 0)

        def index(n, **kw):
            gens = [(one, (2, 0), o, one), (one, (1, 1), o, one), (o, (-1, 0), one, o), (one, (n, 0), o, one)]
            return index_in_bianchi(1, gens, **kw)

        self.assertEqual(index(1)["index"], 1)
        long = index(100001)  # the same group: 100001 is odd
        self.assertIsNone(long["index"])
        self.assertIn("too long", long["limit"])
        self.assertEqual(index(100001, max_word=200000)["index"], 1)


if __name__ == "__main__":
    unittest.main()
