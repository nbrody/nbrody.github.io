import { AMINO_ACIDS } from '../../../chemistry/biochemistry/aminoAcids/js/data.js';

/**
 * Pure Genetics, Codon Translation & 3D Peptide Folding Engine:
 * - Connects directly to all 500 Amino Acids from data.js (canonical 20 + Sec + Pyl + 478 analogs)
 * - Complete 64-codon table with selectable expanded genetic code (UAG Amber / UGA Opal suppression)
 * - DNA transcription, translation, and mutation classification (Silent / Missense / Nonsense / Frameshift)
 * - NeRF 3D internal-coordinate peptide backbone builder with L/D stereochemistry
 * - Hydrophobic / electrostatic / H-bond / disulfide / steric folding energy evaluator & Metropolis folder
 */

export const ALL_AMINO_ACIDS = AMINO_ACIDS;
export const AA_BY_ID = new Map(AMINO_ACIDS.map((aa) => [aa.id, aa]));
export const AA_BY_CODE1 = new Map();
export const AA_BY_CODE3 = new Map();
for (const aa of AMINO_ACIDS) {
  if (aa.code1 && !AA_BY_CODE1.has(aa.code1)) AA_BY_CODE1.set(aa.code1, aa);
  if (aa.code3 && !AA_BY_CODE3.has(aa.code3.toUpperCase())) AA_BY_CODE3.set(aa.code3.toUpperCase(), aa);
}

const RAW_CODON_TO_CODE1 = {
  UUU: 'F', UUC: 'F', UUA: 'L', UUG: 'L',
  CUU: 'L', CUC: 'L', CUA: 'L', CUG: 'L',
  AUU: 'I', AUC: 'I', AUA: 'I', AUG: 'M',
  GUU: 'V', GUC: 'V', GUA: 'V', GUG: 'V',

  UCU: 'S', UCC: 'S', UCA: 'S', UCG: 'S',
  CCU: 'P', CCC: 'P', CCA: 'P', CCG: 'P',
  ACU: 'T', ACC: 'T', ACA: 'T', ACG: 'T',
  GCU: 'A', GCC: 'A', GCA: 'A', GCG: 'A',

  UAU: 'Y', UAC: 'Y', UAA: 'STOP', UAG: 'STOP',
  CAU: 'H', CAC: 'H', CAA: 'Q', CAG: 'Q',
  AAU: 'N', AAC: 'N', AAA: 'K', AAG: 'K',
  GAU: 'D', GAC: 'D', GAA: 'E', GAG: 'E',

  UGU: 'C', UGC: 'C', UGA: 'STOP', UGG: 'W',
  CGU: 'R', CGC: 'R', CGA: 'R', CGG: 'R',
  AGU: 'S', AGC: 'S', AGA: 'R', AGG: 'R',
  GGU: 'G', GGC: 'G', GGA: 'G', GGG: 'G',
};

export const CODON_TABLE = Object.fromEntries(
  Object.entries(RAW_CODON_TO_CODE1).map(([codon, c1]) => {
    if (c1 === 'STOP') return [codon, 'STOP'];
    const aa = AA_BY_CODE1.get(c1);
    return [codon, aa ? aa.id : 'ala'];
  })
);

// Curated synthetic / rare candidates for UAG (Amber) & UGA (Opal) genetic code expansion
export const EXPANDED_CODE_CANDIDATES = [
  { id: null, label: 'STOP (Terminate Translation)' },
  ...['sec', 'pyl', 'ldopa', 'htp5', 't4', 'kyn', 'orn', 'cit', 'nle', 'tle', 'hph', 'nme_trp', 'nme_phe']
    .map((id) => AA_BY_ID.get(id))
    .filter(Boolean)
    .map((aa) => ({ id: aa.id, label: `${aa.name} (${aa.code3})` })),
];

export const BASE_COLORS = {
  A: '#6ef3c4',
  T: '#ff6b8b',
  U: '#f39bd2',
  C: '#8ab4ff',
  G: '#ffd166',
};

export const BASE_PAIRS = { A: 'T', T: 'A', U: 'A', C: 'G', G: 'C' };

export const GENE_PRESETS = [
  {
    key: 'trpCage',
    name: 'Trp-Cage Mini-Protein (20 aa)',
    dna: 'AACCTCTATATCCAGTGGCTGAAGGATGGTGGTCCGAGTAGTGGCCGTCCACCGCCGAGC',
    amberAaId: null,
    opalAaId: null,
    motif: 'alpha',
    note: 'Designed 20-residue fast-folding mini-protein anchoring a hydrophobic core around Tryptophan-6 (Trp) and three prolines.',
  },
  {
    key: 'sickleHbb',
    name: 'β-Globin N-Terminus (HBB, E6V Target)',
    dna: 'GTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTG',
    amberAaId: null,
    opalAaId: null,
    mutatedDna: 'GTGCATCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCCCTG', // Codon 6 GAG (Glu) -> GTG (Val)
    motif: 'alpha',
    note: 'N-terminal fragment of human β-hemoglobin. Single A→T transversion at codon 6 (GAG→GTG, Glu6→Val) creates a hydrophobic patch causing Sickle-Cell polymerization.',
  },
  {
    key: 'oxytocin',
    name: 'Oxytocin Peptide Hormone (Cys¹–Cys⁶)',
    dna: 'TGCTACATTCAGAACTGCCCGCTGGGT',
    amberAaId: null,
    opalAaId: null,
    motif: 'hairpin',
    note: 'Nine-residue mammalian neuropeptide hormone stabilized into a cyclic ring by a disulfide bond between Cys-1 and Cys-6.',
  },
  {
    key: 'melittin',
    name: 'Melittin Amphipathic α-Helix',
    dna: 'GGCATTGGCGCTGTGCTGAAGGTGCTGACCACCGGTCTGCCGGCTCTGATTAGCTGG',
    amberAaId: null,
    opalAaId: null,
    motif: 'alpha',
    note: 'Classic amphipathic α-helical peptide from honeybee venom: one helical face is intensely hydrophobic, the other polar.',
  },
  {
    key: 'gb1Hairpin',
    name: 'GB1 β-Hairpin (16 aa)',
    dna: 'GGTGAATGGACCTACGATGATGCAACCAAGACCTTCACGGTTACCGAA',
    amberAaId: null,
    opalAaId: null,
    motif: 'hairpin',
    note: 'Model two-stranded antiparallel β-sheet linked by a tight reverse turn, demonstrating inter-strand backbone hydrogen bonds.',
  },
  {
    key: 'insulinB',
    name: 'Insulin B-Chain Core (20 aa)',
    dna: 'TTCGTTAACCAACACCTGTGCGGTTCTCACCTGGTGGAAGCGCTGTACCTGGTTTGTGGT',
    amberAaId: null,
    opalAaId: null,
    motif: 'alpha',
    note: 'Central hydrophobic & cysteine-bearing helix of human insulin B-chain.',
  },
  {
    key: 'selenoSite',
    name: 'Selenoenzyme GPx Site (UGA → Sec)',
    dna: 'GTGGCCGTGGCCTGAGGCACCACCGTTCGTGAC',
    amberAaId: null,
    opalAaId: 'sec',
    motif: 'hairpin',
    note: 'Contains an internal UGA codon recoded by a SECIS element into Selenocysteine (Sec, 21st amino acid), powering antioxidant peroxidases.',
  },
  {
    key: 'syntheticBio',
    name: 'Expanded-Code Bioorthogonal Peptide (UAG)',
    dna: 'ATGGCGAAATAGGTGAGCTGGAGCTAGGGT',
    amberAaId: 'pyl',
    opalAaId: null,
    motif: 'alpha',
    note: 'Demonstrates genetic code expansion: recoding the UAG Amber stop codon inserts Pyrrolysine or any non-canonical amino acid from the 500-AA atlas!',
  },
];

export function sanitizeDna(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/U/g, 'T')
    .replace(/[^ATCG]/g, '');
}

export function transcribeDnaToRna(dna) {
  const codingDna = sanitizeDna(dna);
  const templateDna = [...codingDna].map((b) => BASE_PAIRS[b] || 'N').join('');
  const mrna = codingDna.replace(/T/g, 'U');
  return { codingDna, templateDna, mrna };
}

export function translateRna(mrna, { amberAaId = null, opalAaId = null } = {}) {
  const clean = String(mrna || '').toUpperCase().replace(/T/g, 'U').replace(/[^AUCG]/g, '');
  const codons = [];
  const residues = [];
  let stoppedAt = -1;

  for (let i = 0; i + 2 < clean.length; i += 3) {
    const rna = clean.slice(i, i + 3);
    const dna = rna.replace(/U/g, 'T');
    let mappedId = CODON_TABLE[rna] || 'STOP';
    let isReassigned = false;

    if (rna === 'UAG' && amberAaId && AA_BY_ID.has(amberAaId)) {
      mappedId = amberAaId;
      isReassigned = true;
    } else if (rna === 'UGA' && opalAaId && AA_BY_ID.has(opalAaId)) {
      mappedId = opalAaId;
      isReassigned = true;
    }

    const isStop = mappedId === 'STOP';
    const aa = isStop ? null : AA_BY_ID.get(mappedId) || null;
    const index = Math.floor(i / 3);
    codons.push({ index, rna, dna, aaId: mappedId, aa, isStop, isReassigned, postStop: stoppedAt >= 0 });

    if (stoppedAt === -1) {
      if (isStop) {
        stoppedAt = index;
      } else if (aa) {
        residues.push({ aa, codon: rna, dnaCodon: dna, index, isReassigned });
      }
    }
  }

  return { codons, residues, stoppedAt, mrna: clean };
}

export function classifyMutation(wtDna, mutDna, opts = {}) {
  const wtClean = sanitizeDna(wtDna);
  const mutClean = sanitizeDna(mutDna);
  const wtRes = translateRna(transcribeDnaToRna(wtClean).mrna, opts);
  const mutRes = translateRna(transcribeDnaToRna(mutClean).mrna, opts);

  const mwWt = wtRes.residues.reduce((s, r) => s + r.aa.mw, 0) - Math.max(0, wtRes.residues.length - 1) * 18.015;
  const mwMut = mutRes.residues.reduce((s, r) => s + r.aa.mw, 0) - Math.max(0, mutRes.residues.length - 1) * 18.015;
  const chgWt = wtRes.residues.reduce((s, r) => s + r.aa.charge, 0);
  const chgMut = mutRes.residues.reduce((s, r) => s + r.aa.charge, 0);
  const hydWt = wtRes.residues.length ? wtRes.residues.reduce((s, r) => s + r.aa.hydropathy, 0) / wtRes.residues.length : 0;
  const hydMut = mutRes.residues.length ? mutRes.residues.reduce((s, r) => s + r.aa.hydropathy, 0) / mutRes.residues.length : 0;

  let kind = 'Wild-Type (Unchanged)';
  let diffIdx = -1;
  let desc = 'Mutant DNA matches wild-type coding sequence.';

  if (wtClean !== mutClean) {
    if ((mutClean.length - wtClean.length) % 3 !== 0) {
      kind = 'Frameshift Mutation';
      desc = `Insertion or deletion alters nucleotide length (${wtClean.length} → ${mutClean.length} nt), shifting downstream reading frames.`;
    } else if (mutRes.residues.length < wtRes.residues.length) {
      kind = 'Nonsense Mutation (Premature Stop)';
      diffIdx = mutRes.residues.length;
      desc = `A sense codon converted into a stop signal at position ${diffIdx + 1}, truncating the polypeptide.`;
    } else {
      const len = Math.min(wtRes.residues.length, mutRes.residues.length);
      const changed = [];
      for (let i = 0; i < len; i++) {
        if (wtRes.residues[i].aa.id !== mutRes.residues[i].aa.id) changed.push(i);
      }
      if (changed.length === 0) {
        kind = 'Silent (Synonymous) Mutation';
        desc = 'Nucleotide substitution preserves the encoded amino acid sequence thanks to genetic code degeneracy.';
      } else {
        diffIdx = changed[0];
        const a1 = wtRes.residues[diffIdx].aa;
        const a2 = mutRes.residues[diffIdx].aa;
        const radical = Math.abs(a1.charge - a2.charge) >= 0.8 || Math.abs(a1.hydropathy - a2.hydropathy) >= 2.8;
        kind = radical ? 'Missense (Radical)' : 'Missense (Conservative)';
        desc = `Position ${diffIdx + 1} changed from ${a1.name} (${a1.code3}) to ${a2.name} (${a2.code3}), altering local polarity/charge.`;
      }
    }
  }

  return {
    kind,
    diffIdx,
    desc,
    wtResidues: wtRes.residues,
    mutResidues: mutRes.residues,
    dMw: mwMut - mwWt,
    dCharge: chgMut - chgWt,
    dHydropathy: hydMut - hydWt,
  };
}

// ─── 3D NeRF Peptide Geometry & Folding Physics ──────────────────────────────
export const SECONDARY_ANGLES = {
  alpha:    { label: 'α-Helix',          phi: -57,  psi: -47 },
  beta:     { label: 'β-Strand',         phi: -139, psi: 135 },
  hairpin:  { label: 'β-Hairpin',        phi: -135, psi: 135 },
  pp2:      { label: 'Polyproline II',   phi: -75,  psi: 145 },
  extended: { label: 'Extended Chain',   phi: -155, psi: 155 },
};

export function createDihedralsForMotif(count, motif = 'alpha') {
  const mid = Math.floor(count / 2);
  return Array.from({ length: count }, (_, i) => {
    if (motif === 'hairpin') {
      if (i === mid - 1) return { phi: -60, psi: -30 };
      if (i === mid) return { phi: -90, psi: 0 };
      return { phi: -135, psi: 135 };
    }
    const base = SECONDARY_ANGLES[motif] || SECONDARY_ANGLES.alpha;
    return { phi: base.phi, psi: base.psi };
  });
}

const DEG2RAD = Math.PI / 180;

function placeNeRF(p1, p2, p3, len, bondAngleDeg, torsionDeg) {
  const m1x = p3[0] - p2[0], m1y = p3[1] - p2[1], m1z = p3[2] - p2[2];
  const m1Len = Math.hypot(m1x, m1y, m1z) || 1;
  const ux = m1x / m1Len, uy = m1y / m1Len, uz = m1z / m1Len;

  const ax = p2[0] - p1[0], ay = p2[1] - p1[1], az = p2[2] - p1[2];
  let nx = ay * uz - az * uy;
  let ny = az * ux - ax * uz;
  let nz = ax * uy - ay * ux;
  let nLen = Math.hypot(nx, ny, nz);
  if (nLen < 1e-6) {
    nx = 0; ny = 1; nz = 0;
    nLen = 1;
  }
  nx /= nLen; ny /= nLen; nz /= nLen;

  // m2 = n x m1 (points toward p1 from p2-p3 axis)
  const m2x = ny * uz - nz * uy;
  const m2y = nz * ux - nx * uz;
  const m2z = nx * uy - ny * ux;

  const theta = (180 - bondAngleDeg) * DEG2RAD;
  const chi = torsionDeg * DEG2RAD;
  const dx = len * Math.cos(theta);
  const dr = len * Math.sin(theta);
  const cChi = Math.cos(chi);
  const sChi = Math.sin(chi);

  return [
    p3[0] + dx * ux + dr * (cChi * m2x - sChi * nx),
    p3[1] + dx * uy + dr * (cChi * m2y - sChi * ny),
    p3[2] + dx * uz + dr * (cChi * m2z - sChi * nz),
  ];
}

export function buildPeptide3D(residues, dihedrals) {
  if (!residues || residues.length === 0) return { residues: [], atoms: [], center: [0, 0, 0] };

  const out = [];
  let prevN = [-1.2, 0.5, 0];
  let prevCA = [0, 0, 0];
  let prevC = [1.45, 0, 0];

  for (let i = 0; i < residues.length; i++) {
    const dih = dihedrals[i] || { phi: -57, psi: -47 };
    const aa = residues[i].aa;
    const isD = aa.backboneType === 'D-alpha' || aa.originGroup === 'dIsomer';
    const phi = dih.phi;
    const psi = dih.psi;

    let N, CA, C, O;
    if (i === 0) {
      N = prevN;
      CA = prevCA;
      C = placeNeRF([0, -1, 0], N, CA, 1.525, 111.2, psi);
      O = placeNeRF(N, CA, C, 1.231, 120.8, psi + 180);
    } else {
      const prevPsi = (dihedrals[i - 1]?.psi ?? -47);
      N = placeNeRF(prevN, prevCA, prevC, 1.329, 116.2, prevPsi);
      CA = placeNeRF(prevCA, prevC, N, 1.458, 121.7, 180); // trans omega = 180 deg
      C = placeNeRF(prevC, N, CA, 1.525, 111.2, phi);
      O = placeNeRF(N, CA, C, 1.231, 120.8, psi + 180);
    }

    // Sidechain centroid along tetrahedral C_alpha vector (respecting L vs D stereocenter)
    const v1x = N[0] - CA[0], v1y = N[1] - CA[1], v1z = N[2] - CA[2];
    const v2x = C[0] - CA[0], v2y = C[1] - CA[1], v2z = C[2] - CA[2];
    const l1 = Math.hypot(v1x, v1y, v1z) || 1;
    const l2 = Math.hypot(v2x, v2y, v2z) || 1;
    const u1x = v1x / l1, u1y = v1y / l1, u1z = v1z / l1;
    const u2x = v2x / l2, u2y = v2y / l2, u2z = v2z / l2;
    const bx = u1x + u2x, by = u1y + u2y, bz = u1z + u2z;
    const px = u1y * u2z - u1z * u2y;
    const py = u1z * u2x - u1x * u2z;
    const pz = u1x * u2y - u1y * u2x;
    const stereoSign = isD ? -1 : 1;
    const sx = -0.58 * bx + stereoSign * 0.81 * px;
    const sy = -0.58 * by + stereoSign * 0.81 * py;
    const sz = -0.58 * bz + stereoSign * 0.81 * pz;
    const sLen = Math.hypot(sx, sy, sz) || 1;
    const sideLen = aa.id === 'gly' ? 0.65 : 1.5 + Math.min(2.0, (aa.heavyAtoms || 5) * 0.11);
    const CB = [
      CA[0] + (sx / sLen) * sideLen,
      CA[1] + (sy / sLen) * sideLen,
      CA[2] + (sz / sLen) * sideLen,
    ];

    out.push({ N, CA, C, O, CB, aa, residue: residues[i], phi, psi, index: i });
    prevN = N; prevCA = CA; prevC = C;
  }

  // Center peptide around mean C_alpha position
  let cx = 0, cy = 0, cz = 0;
  for (const r of out) { cx += r.CA[0]; cy += r.CA[1]; cz += r.CA[2]; }
  cx /= out.length; cy /= out.length; cz /= out.length;
  for (const r of out) {
    for (const key of ['N', 'CA', 'C', 'O', 'CB']) {
      r[key][0] -= cx;
      r[key][1] -= cy;
      r[key][2] -= cz;
    }
  }

  return { residues: out, center: [cx, cy, cz] };
}

function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function evaluatePeptideEnergy(residues, coords, dihedrals) {
  const n = coords.length;
  if (n === 0) {
    return { totalEnergy: 0, hydrophobic: 0, electrostatic: 0, steric: 0, hbonds: [], disulfides: [], rg: 0, mw: 0, netCharge: 0 };
  }

  let hydrophobic = 0;
  let electrostatic = 0;
  let steric = 0;
  let rgSq = 0;
  const hbonds = [];
  const disulfides = [];

  for (let i = 0; i < n; i++) {
    const ri = coords[i];
    rgSq += ri.CA[0] ** 2 + ri.CA[1] ** 2 + ri.CA[2] ** 2;

    for (let j = i + 2; j < n; j++) {
      const rj = coords[j];
      const dCA = dist3(ri.CA, rj.CA);
      const dCB = dist3(ri.CB, rj.CB);

      if (dCA < 3.6) {
        steric += (3.6 - dCA) * (3.6 - dCA) * 9.5;
      }
      if (dCB < 2.6) {
        steric += (2.6 - dCB) * (2.6 - dCB) * 4.5;
      }

      // Hydrophobic collapse reward
      if (ri.aa.hydropathy > 1.0 && rj.aa.hydropathy > 1.0 && dCB < 9.5) {
        const strength = (ri.aa.hydropathy + rj.aa.hydropathy) * 0.28;
        hydrophobic -= strength * Math.exp(-Math.pow((dCB - 5.2) / 2.6, 2));
      }

      // Electrostatic salt-bridge attraction / repulsion
      if (Math.abs(ri.aa.charge) > 0.05 && Math.abs(rj.aa.charge) > 0.05 && dCB > 2.2) {
        electrostatic += (ri.aa.charge * rj.aa.charge * 6.5) / dCB;
      }

      // Backbone H-bonds (C=O_i ... N_j or O_j ... N_i)
      if (j - i >= 3) {
        const dON1 = dist3(ri.O, rj.N);
        if (dON1 >= 2.4 && dON1 <= 4.35) {
          hbonds.push([i, j, dON1]);
          hydrophobic -= 1.15;
        } else {
          const dON2 = dist3(rj.O, ri.N);
          if (dON2 >= 2.4 && dON2 <= 4.35) {
            hbonds.push([j, i, dON2]);
            hydrophobic -= 1.15;
          }
        }
      }

      // Disulfide / Diselenide bridges
      const isSulfur = (id) => id === 'cys' || id === 'sec';
      if (j - i >= 2 && isSulfur(ri.aa.id) && isSulfur(rj.aa.id) && dCB <= 6.2) {
        disulfides.push([i, j, dCB]);
        hydrophobic -= 3.8;
      }
    }
  }

  const mw = residues.reduce((s, r) => s + r.aa.mw, 0) - Math.max(0, n - 1) * 18.015;
  const netCharge = residues.reduce((s, r) => s + r.aa.charge, 0);
  const totalEnergy = hydrophobic + electrostatic + steric;

  return {
    totalEnergy,
    hydrophobic,
    electrostatic,
    steric,
    hbonds,
    disulfides,
    rg: Math.sqrt(rgSq / n),
    mw,
    netCharge,
    dihedrals,
  };
}

export function stepFoldingDihedrals(residues, dihedrals, { stepDeg = 8, temp = 0.5 } = {}) {
  if (!residues || residues.length < 3) {
    const geom = buildPeptide3D(residues, dihedrals);
    return { dihedrals, coords: geom.residues, metrics: evaluatePeptideEnergy(residues, geom.residues, dihedrals) };
  }

  const curGeom = buildPeptide3D(residues, dihedrals);
  let curMetrics = evaluatePeptideEnergy(residues, curGeom.residues, dihedrals);
  let bestDih = dihedrals.map((d) => ({ ...d }));
  let bestCoords = curGeom.residues;

  const wrap = (deg) => ((deg + 540) % 360) - 180;

  for (let trial = 0; trial < 4; trial++) {
    const idx = Math.floor(Math.random() * residues.length);
    const cand = bestDih.map((d) => ({ ...d }));
    const target = residues[idx].aa.chemGroup === 'aromatic' || residues[idx].aa.chemGroup === 'branched'
      ? SECONDARY_ANGLES.beta
      : SECONDARY_ANGLES.alpha;

    // Mix random perturbation with mild basin pull toward sterically favorable Ramachandran basins
    cand[idx].phi = wrap(cand[idx].phi + (Math.random() - 0.5) * 2 * stepDeg + (target.phi - cand[idx].phi) * 0.04);
    cand[idx].psi = wrap(cand[idx].psi + (Math.random() - 0.5) * 2 * stepDeg + (target.psi - cand[idx].psi) * 0.04);

    const candGeom = buildPeptide3D(residues, cand);
    const candMetrics = evaluatePeptideEnergy(residues, candGeom.residues, cand);
    const dE = candMetrics.totalEnergy - curMetrics.totalEnergy;

    if (dE <= 0 || Math.random() < Math.exp(-dE / Math.max(0.05, temp))) {
      bestDih = cand;
      bestCoords = candGeom.residues;
      curMetrics = candMetrics;
    }
  }

  return { dihedrals: bestDih, coords: bestCoords, metrics: curMetrics };
}
