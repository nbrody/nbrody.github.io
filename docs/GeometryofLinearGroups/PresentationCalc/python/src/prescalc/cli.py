"""Command-line interface for the Presentation Calculator."""

from __future__ import annotations

import argparse
import ast
import json
import sys

from .pipeline import analyze
from .random_group import analyze_random


def _parse_matrices_arg(spec: str):
    """Parse matrices from either JSON/Python nested lists or pipe-separated 4-tuples 'a,b,c,d|e,f,g,h'."""
    s = spec.strip()
    if s.startswith("["):
        try:
            return json.loads(s)
        except json.JSONDecodeError:
            return ast.literal_eval(s)
    mats = []
    for part in s.split("|"):
        part = part.strip()
        if not part:
            continue
        entries = [e.strip() for e in part.split(",")]
        if len(entries) != 4:
            raise ValueError(f"Expected 4 comma-separated entries per matrix, got: {part!r}")
        mats.append([[entries[0], entries[1]], [entries[2], entries[3]]])
    if not mats:
        raise ValueError("No matrices parsed from input.")
    return mats


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="prescalc",
        description="Presentation Calculator for finitely generated subgroups of PGL₂(Q̄).",
    )
    parser.add_argument(
        "matrices",
        nargs="?",
        help="Matrices as 'a,b,c,d|e,f,g,h' or Python/JSON list '[[[1,1],[0,1]],[[0,-1],[1,0]]]'.",
    )
    parser.add_argument(
        "-f",
        "--field",
        default=None,
        help="Minimal polynomial of w (e.g. 'w^2+1', 'w^2+w+1', 'w^2-2'). Omit for ℚ.",
    )
    parser.add_argument(
        "--random",
        nargs="?",
        const=-1,
        type=int,
        default=None,
        help="Analyze a random group (optional integer seed).",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Output structured JSON summary.",
    )
    parser.add_argument(
        "--details",
        action="store_true",
        help="Include full step-by-step execution log.",
    )
    parser.add_argument(
        "--scale",
        type=float,
        default=1.0,
        help="Multiplier for time limits (default: 1.0).",
    )

    args = parser.parse_args(argv)
    if args.random is None and not args.matrices:
        parser.error("Provide matrices or --random [SEED].")

    kwargs = {}
    if args.scale != 1.0:
        from .pipeline import DEFAULTS
        for k, v in DEFAULTS.items():
            if k.endswith("_seconds"):
                kwargs[k] = v * args.scale

    if args.random is not None:
        seed = None if args.random < 0 else args.random
        R = analyze_random(seed, **kwargs)
    else:
        mats = _parse_matrices_arg(args.matrices)
        R = analyze(mats, field=args.field, **kwargs)

    if args.json:
        print(json.dumps(R.to_dict(), indent=2, ensure_ascii=False))
    elif args.details:
        print(R.details())
    else:
        print(R.report())
    return 0


if __name__ == "__main__":
    sys.exit(main())
