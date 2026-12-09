"""Presentation Calculator for finitely generated subgroups of PGL₂(Q̄)."""

from .arithmetic import (
    Group,
    InfinitePlace,
    NFPrime,
    NumberField,
    RationalField,
    RationalPrime,
    Undecidable,
    classify_element,
    element_order,
    make_field,
    parse_group,
    word_tex,
    word_text,
)
from .cgt import GroupPresentation, abelianization
from .charsets import (
    format_generator_table_markdown,
    format_generator_table_text,
    generator_table,
)
from .congruence_shape import (
    compute_congruence_closure_Q,
    describe_closure,
    format_congruence_text,
)
from .graph_of_groups import decompose_graph_of_groups, format_graph_of_groups_text
from .number_rings import (
    FIELDS,
    integral_index_bianchi,
    integral_index_Q,
    number_ring_analysis,
)
from .pipeline import DEFAULTS, Result, analyze
from .random_group import analyze_random, in_database_scope, random_group
from .rewriting import RewritingSystem, prune_presentation, prune_relators
from .sarith_q_orbits import certify_thin_Q, congruence_index
from .volumes import (
    bloch_wigner,
    borel_covolume,
    dirichlet_cycle,
    place_volumes,
    recognize_rational,
    zeta_k2,
)

__version__ = "0.2.0"

__all__ = [
    "DEFAULTS",
    "FIELDS",
    "Group",
    "GroupPresentation",
    "InfinitePlace",
    "NFPrime",
    "NumberField",
    "RationalField",
    "RationalPrime",
    "Result",
    "RewritingSystem",
    "Undecidable",
    "abelianization",
    "analyze",
    "analyze_random",
    "bloch_wigner",
    "borel_covolume",
    "certify_thin_Q",
    "classify_element",
    "compute_congruence_closure_Q",
    "congruence_index",
    "decompose_graph_of_groups",
    "describe_closure",
    "dirichlet_cycle",
    "element_order",
    "format_congruence_text",
    "format_generator_table_markdown",
    "format_generator_table_text",
    "format_graph_of_groups_text",
    "generator_table",
    "in_database_scope",
    "integral_index_Q",
    "integral_index_bianchi",
    "make_field",
    "number_ring_analysis",
    "parse_group",
    "place_volumes",
    "prune_presentation",
    "prune_relators",
    "random_group",
    "recognize_rational",
    "word_tex",
    "word_text",
    "zeta_k2",
]
