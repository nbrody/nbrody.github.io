import { ELEMENTS, ELEMENT_BY_Z, SPECTRAL_LINES, getSpectralLines } from '../../../shared/elementsData.js';

/**
 * Pure Quantum Mechanics & Molecular Orbital Engine:
 * - Exact hydrogenic wavefunctions psi_{n,l,m}(r, theta, phi) (n=1..5, l=0..n-1)
 * - Slater effective nuclear charge (Z_eff) & element valence assignment for Z=1..118
 * - 3D Metropolis cloud sampler with optional octant cutaway for radial/angular nodes
 * - Hybridization (sp, sp2, sp3, sp3d, sp3d2) and LCAO Molecular Orbitals (sigma, sigma*, pi, pi*, benzene)
 * - Optical photon emission transitions (Balmer/Lyman/Paschen) & atomic line spectra
 */

const FACT_CACHE = [1, 1];
function factorial(n) {
  for (let i = FACT_CACHE.length; i <= n; i++) {
    FACT_CACHE[i] = FACT_CACHE[i - 1] * i;
  }
  return FACT_CACHE[n] ?? 1;
}

export function assocLegendre(l, mAbs, x) {
  let pmm = 1.0;
  if (mAbs > 0) {
    const somx2 = Math.sqrt(Math.max(0, (1.0 - x) * (1.0 + x)));
    let fact = 1.0;
    for (let i = 1; i <= mAbs; i++) {
      pmm *= -fact * somx2;
      fact += 2.0;
    }
  }
  if (l === mAbs) return pmm;
  let pmmp1 = x * (2.0 * mAbs + 1.0) * pmm;
  if (l === mAbs + 1) return pmmp1;
  let pll = 0.0;
  for (let ll = mAbs + 2; ll <= l; ll++) {
    pll = ((2.0 * ll - 1.0) * x * pmmp1 - (ll + mAbs - 1.0) * pmm) / (ll - mAbs);
    pmm = pmmp1;
    pmmp1 = pll;
  }
  return pll;
}

export function genLaguerre(k, alpha, x) {
  if (k <= 0) return 1.0;
  if (k === 1) return 1.0 + alpha - x;
  let l0 = 1.0;
  let l1 = 1.0 + alpha - x;
  for (let i = 2; i <= k; i++) {
    const lk = ((2 * i - 1 + alpha - x) * l1 - (i - 1 + alpha) * l0) / i;
    l0 = l1;
    l1 = lk;
  }
  return l1;
}

export function realSphericalHarmonic(l, m, cosTheta, phi) {
  const mAbs = Math.abs(m);
  const norm = Math.sqrt(((2 * l + 1) / (4 * Math.PI)) * (factorial(l - mAbs) / factorial(l + mAbs)));
  const p = assocLegendre(l, mAbs, Math.max(-1, Math.min(1, cosTheta)));
  if (m === 0) return norm * p;
  const signAdjust = mAbs % 2 === 1 ? -1 : 1; // Undo Condon-Shortley sign for intuitive lobe parity
  if (m > 0) return Math.SQRT2 * norm * signAdjust * p * Math.cos(mAbs * phi);
  return Math.SQRT2 * norm * signAdjust * p * Math.sin(mAbs * phi);
}

export function radialWavefunction(n, l, r, zEff = 1) {
  const rho = (2.0 * zEff * r) / n;
  const k = n - l - 1;
  if (k < 0) return 0;
  const norm = Math.sqrt(Math.pow((2.0 * zEff) / n, 3) * (factorial(k) / (2 * n * factorial(n + l))));
  const lag = genLaguerre(k, 2 * l + 1, rho);
  return norm * Math.exp(-rho * 0.5) * Math.pow(rho, l) * lag;
}

export function evalOrbitalPsi(n, l, m, x, y, z, zEff = 1) {
  const r = Math.hypot(x, y, z);
  const cosTheta = r > 1e-8 ? z / r : 1.0;
  const phi = Math.atan2(y, x);
  return radialWavefunction(n, l, r, zEff) * realSphericalHarmonic(l, m, cosTheta, phi);
}

export const SUBSHELL_LETTERS = ['s', 'p', 'd', 'f', 'g'];

const ORBITAL_SUBSCRIPT_MAP = {
  '0,0': '',
  '1,0': 'z', '1,1': 'x', '1,-1': 'y',
  '2,0': 'z^2', '2,1': 'xz', '2,-1': 'yz', '2,2': 'x^2-y^2', '2,-2': 'xy',
  '3,0': 'z^3', '3,1': 'xz^2', '3,-1': 'yz^2', '3,2': 'z(x^2-y^2)', '3,-2': 'xyz', '3,3': 'x(x^2-3y^2)', '3,-3': 'y(3x^2-y^2)',
  '4,0': 'z^4', '4,1': 'xz^3', '4,-1': 'yz^3', '4,2': 'z^2(x^2-y^2)', '4,-2': 'xyz^2', '4,3': 'xz^3\\text{-}y', '4,-3': 'yz^3\\text{-}x', '4,4': 'x^4\\text{-}y^4', '4,-4': 'xy(x^2-y^2)',
};

export function orbitalInfo(n, l, m, zEff = 1) {
  const sub = SUBSHELL_LETTERS[l] || 'g';
  const subTex = ORBITAL_SUBSCRIPT_MAP[`${l},${m}`] ?? `m=${m}`;
  const orbitalTex = subTex ? `${n}${sub}_{${subTex}}` : `${n}${sub}`;
  const energyEv = -13.6057 * (zEff * zEff) / (n * n);
  const radialNodes = Math.max(0, n - l - 1);
  const angularNodes = l;
  const totalNodes = n - 1;
  return {
    orbitalTex,
    psiTex: `\\psi_{${n},${l},${m}}(r,\\theta,\\phi) = R_{${n}${sub}}(r)\\,Y_{${l}}^{${m}}(\\theta,\\phi)`,
    energyEv,
    radialNodes,
    angularNodes,
    totalNodes,
    desc: `${n}${sub} atomic orbital with ${radialNodes} spherical radial node${radialNodes === 1 ? '' : 's'} and ${angularNodes} angular nodal plane${angularNodes === 1 ? '' : 's'}/cone${angularNodes === 1 ? '' : 's'}.`,
  };
}

// Compute approximate Slater effective nuclear charge Z_eff & highest occupied (n, l, m)
const SLATER_ORDER = [
  [1, 0, 2], [2, 0, 2], [2, 1, 6], [3, 0, 2], [3, 1, 6], [4, 0, 2], [3, 2, 10], [4, 1, 6],
  [5, 0, 2], [4, 2, 10], [5, 1, 6], [6, 0, 2], [4, 3, 14], [5, 2, 10], [6, 1, 6], [7, 0, 2],
  [5, 3, 14], [6, 2, 10], [7, 1, 6],
];

function slaterGroupIndex(n, l) {
  if (n === 1) return 0;
  if (l <= 1) return n * 2 - 2; // (ns, np)
  if (l === 2) return n * 2 - 3; // (nd) below (ns,np)
  return n * 2 - 4;              // (nf)
}

export function getSlaterZeff(el) {
  if (!el) return { n: 2, l: 1, m: 0, zEff: 3.25, subshellLabel: '2p' };
  let rem = el.z;
  const occ = [];
  for (const [n, l, cap] of SLATER_ORDER) {
    if (rem <= 0) break;
    const take = Math.min(rem, cap);
    occ.push({ n, l, count: take });
    rem -= take;
  }

  // Pick valence orbital prioritizing highest l in outer shells or block
  const blockL = { s: 0, p: 1, d: 2, f: 3 }[el.block] ?? 1;
  let target = [...occ].reverse().find((o) => o.l === blockL) || occ[occ.length - 1];
  if (!target) target = { n: 1, l: 0, count: 1 };

  const targetG = slaterGroupIndex(target.n, target.l);
  let sigma = 0;
  for (const o of occ) {
    const g = slaterGroupIndex(o.n, o.l);
    const sameCount = o === target ? Math.max(0, o.count - 1) : o.count;
    if (o === target) {
      sigma += sameCount * (target.n === 1 ? 0.30 : 0.35);
    } else if (g === targetG) {
      sigma += sameCount * 0.35;
    } else if (target.l <= 1) {
      // s or p electron: n-1 shields 0.85, deeper shields 1.0
      if (o.n === target.n - 1) sigma += o.count * 0.85;
      else if (o.n < target.n - 1) sigma += o.count * 1.00;
    } else {
      // d or f electron: any lower group shields 1.00
      if (g < targetG) sigma += o.count * 1.00;
    }
  }
  const zEff = Number(Math.max(1.0, el.z - sigma).toFixed(2));
  const clampedN = Math.min(5, target.n);
  const clampedL = Math.min(clampedN - 1, target.l);
  const m = clampedL === 1 ? 0 : clampedL === 2 ? 0 : 0;
  return {
    n: clampedN,
    l: clampedL,
    m,
    zEff,
    rawN: target.n,
    subshellLabel: `${target.n}${SUBSHELL_LETTERS[target.l]}`,
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussRand(rng) {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Sample 3D orbital probability cloud |psi_{n,l,m}|^2 via Metropolis-Hastings.
 * Maps physics (x, y, z_quantization) -> Three.js (x, z_up, y).
 */
export function sampleOrbitalCloud({ n = 2, l = 1, m = 0, zEff = 1, count = 13000, cutaway = false } = {}) {
  const rng = mulberry32(n * 1009 + l * 131 + (m + 10) * 37 + Math.round(zEff * 100));
  const rChar = (n * n + 1.5 * n) / Math.max(0.5, zEff);
  const stepSigma = Math.max(0.35, rChar * 0.42);
  const displayScale = 4.2 / Math.max(2.0, rChar * 1.15);

  // Pick a non-nodal starting point near characteristic radius
  let x = 0.25 * rChar;
  let y = 0.22 * rChar;
  let z = 0.55 * rChar;
  if (l === 1 && m === 1) { x = 0.7 * rChar; y = 0.05; z = 0.05; }
  if (l === 1 && m === -1) { x = 0.05; y = 0.7 * rChar; z = 0.05; }
  if (l >= 2 && m === -2) { x = 0.5 * rChar; y = 0.5 * rChar; z = 0.1; }
  if (l >= 2 && m === 2) { x = 0.7 * rChar; y = 0.05; z = 0.05; }

  let psi = evalOrbitalPsi(n, l, m, x, y, z, zEff);
  let prob = psi * psi + 1e-18;

  const positions = new Float32Array(count * 3);
  const signs = new Int8Array(count);
  const densities = new Float32Array(count);

  const burnIn = 500;
  let recorded = 0;
  let iter = 0;
  const maxIter = count * 8 + burnIn;

  while (recorded < count && iter < maxIter) {
    iter++;
    const nx = x + gaussRand(rng) * stepSigma;
    const ny = y + gaussRand(rng) * stepSigma;
    const nz = z + gaussRand(rng) * stepSigma;

    const nPsi = evalOrbitalPsi(n, l, m, nx, ny, nz, zEff);
    const nProb = nPsi * nPsi + 1e-18;

    if (nProb >= prob || rng() < nProb / prob) {
      x = nx; y = ny; z = nz;
      psi = nPsi; prob = nProb;
    }

    if (iter > burnIn && iter % 2 === 0) {
      const tx = x * displayScale;
      const ty = z * displayScale; // Quantization z -> Three.js Y-up
      const tz = y * displayScale;
      if (cutaway && tx > 0 && ty > 0 && tz > 0) continue;

      const idx = recorded * 3;
      positions[idx] = tx;
      positions[idx + 1] = ty;
      positions[idx + 2] = tz;
      signs[recorded] = psi >= 0 ? 1 : -1;
      densities[recorded] = Math.min(1, Math.pow(prob, 0.25) * 2.5);
      recorded++;
    }
  }

  return {
    positions: positions.subarray(0, recorded * 3),
    signs: signs.subarray(0, recorded),
    densities: densities.subarray(0, recorded),
    count: recorded,
    rScale: displayScale,
  };
}

export function computeRadialDistribution(n, l, zEff = 1, samples = 130) {
  const rMax = ((n * n + 3.5 * n) / Math.max(0.5, zEff)) * 1.4;
  const rValues = [];
  const pValues = [];
  let maxP = 1e-9;

  for (let i = 0; i < samples; i++) {
    const r = (i / (samples - 1)) * rMax;
    const R = radialWavefunction(n, l, r, zEff);
    const P = 4 * Math.PI * r * r * R * R;
    rValues.push(r);
    pValues.push(P);
    if (P > maxP) maxP = P;
  }

  return { rValues, pValues, maxP, radialNodes: Math.max(0, n - l - 1), rMax };
}

// ─── Hybridization Presets ───────────────────────────────────────────────────
export const HYBRID_PRESETS = {
  sp: {
    key: 'sp',
    name: 'sp Linear',
    tex: 'sp',
    geometryName: 'Linear',
    angleTex: '180^\\circ',
    angleDeg: 180,
    unhybridized: '2 orthogonal $p$ orbitals ($\\pi$ capable)',
    eqTex: '\\psi_{\\pm} = \\tfrac{1}{\\sqrt{2}}(\\psi_{2s} \\pm \\psi_{2p_z})',
    moleculeName: 'Carbon Dioxide / Acetylene',
    moleculePreset: 'co2',
    axes: [[0, 1, 0], [0, -1, 0]],
    note: 'Mixes one s and one p orbital into two 180° lobes, leaving two unhybridized p orbitals to form triple bonds (C≡C) or cumulated double bonds (O=C=O).',
  },
  sp2: {
    key: 'sp2',
    name: 'sp² Trigonal Planar',
    tex: 'sp^2',
    geometryName: 'Trigonal Planar',
    angleTex: '120^\\circ',
    angleDeg: 120,
    unhybridized: '1 orthogonal $p_z$ orbital ($\\pi$ bond)',
    eqTex: '\\psi_k = \\tfrac{1}{\\sqrt{3}}\\psi_{2s} + \\sqrt{\\tfrac{2}{3}}\\,(\\hat{\\mathbf{u}}_k \\cdot \\boldsymbol{\\psi}_{2p})',
    moleculeName: 'Formaldehyde / Benzene Ring C',
    moleculePreset: 'formaldehyde',
    axes: [
      [1, 0, 0],
      [-0.5, 0, Math.sqrt(3) / 2],
      [-0.5, 0, -Math.sqrt(3) / 2],
    ],
    note: 'Governs every planar double bond (C=O, C=C), peptide amide bond resonance, and aromatic rings such as benzene, Phe, Tyr, Trp, and DNA bases.',
  },
  sp3: {
    key: 'sp3',
    name: 'sp³ Tetrahedral',
    tex: 'sp^3',
    geometryName: 'Tetrahedral',
    angleTex: '109.5^\\circ',
    angleDeg: 109.47,
    unhybridized: 'None (all 4 valence orbitals hybridized)',
    eqTex: '\\psi_k = \\tfrac{1}{2}(\\psi_{2s} + \\sqrt{3}\\,\\hat{\\mathbf{u}}_k \\cdot \\boldsymbol{\\psi}_{2p})',
    moleculeName: 'Methane / Peptide C_α',
    moleculePreset: 'methane',
    axes: [
      [0, 1, 0],
      [Math.sqrt(8 / 9), -1 / 3, 0],
      [-Math.sqrt(2 / 9), -1 / 3, Math.sqrt(2 / 3)],
      [-Math.sqrt(2 / 9), -1 / 3, -Math.sqrt(2 / 3)],
    ],
    note: 'Creates tetrahedral 109.5° single-bond geometry, responsible for saturated hydrocarbons, water H–O–H (two lone pairs), and amino-acid C_α chirality centers.',
  },
  sp3d: {
    key: 'sp3d',
    name: 'sp³d Trigonal Bipyramidal',
    tex: 'sp^3d',
    geometryName: 'Trigonal Bipyramidal',
    angleTex: '90^\\circ / 120^\\circ',
    angleDeg: 90,
    unhybridized: 'Hypervalent 3-center-4-electron / d-participation',
    eqTex: '\\mathrm{PCl_5}:\\; 3\\;\\text{equatorial } (120^\\circ) + 2\\;\\text{axial } (180^\\circ)',
    moleculeName: 'Pentacoordinate Phosphorus',
    moleculePreset: 'h3po4',
    axes: [
      [0, 1, 0], [0, -1, 0],
      [1, 0, 0], [-0.5, 0, Math.sqrt(3) / 2], [-0.5, 0, -Math.sqrt(3) / 2],
    ],
    note: 'Characteristic transition-state & hypervalent geometry of pentavalent phosphorus reactions, including kinase ATP phosphoryl transfer.',
  },
  sp3d2: {
    key: 'sp3d2',
    name: 'sp³d² Octahedral',
    tex: 'sp^3d^2',
    geometryName: 'Octahedral',
    angleTex: '90^\\circ',
    angleDeg: 90,
    unhybridized: 'Metal d_{xy}, d_{xz}, d_{yz} t_{2g} nonbonding orbitals',
    eqTex: '6\\;\\text{equivalent lobes along } \\pm x, \\pm y, \\pm z',
    moleculeName: 'Hexaaqua / Heme Fe²⁺ Complex',
    moleculePreset: 'h2so4',
    axes: [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ],
    note: 'Six symmetric octahedral coordination lobes along cartesian axes—seen in SF₆ and biological heme-iron complexes in hemoglobin.',
  },
};

export function sampleHybridCloud(typeKey = 'sp3', count = 11000) {
  const preset = HYBRID_PRESETS[typeKey] || HYBRID_PRESETS.sp3;
  const rng = mulberry32(typeKey.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const axes = preset.axes;
  const weightS = 1 / Math.sqrt(axes.length);
  const weightP = Math.sqrt(1 - weightS * weightS);

  const positions = new Float32Array(count * 3);
  const signs = new Int8Array(count);

  const evalHybridMax = (x, y, z) => {
    const r = Math.hypot(x, y, z) + 1e-6;
    const radialExp = Math.exp(-r * 0.95);
    const psiS = (2.0 - r) * radialExp * 0.55;
    const ux = x / r;
    const uy = y / r;
    const uz = z / r;
    const radialP = r * radialExp * 0.95;

    let bestAbs = -1;
    let bestVal = 0;
    for (let i = 0; i < axes.length; i++) {
      const [ax, ay, az] = axes[i];
      const dot = ux * ax + uy * ay + uz * az;
      const val = weightS * psiS + weightP * radialP * dot;
      if (Math.abs(val) > bestAbs) {
        bestAbs = Math.abs(val);
        bestVal = val;
      }
    }
    return bestVal;
  };

  let x = axes[0][0] * 1.4, y = axes[0][1] * 1.4, z = axes[0][2] * 1.4;
  let psi = evalHybridMax(x, y, z);
  let prob = psi * psi + 1e-12;
  let recorded = 0;
  let iter = 0;

  while (recorded < count && iter < count * 8 + 400) {
    iter++;
    const nx = x + gaussRand(rng) * 0.85;
    const ny = y + gaussRand(rng) * 0.85;
    const nz = z + gaussRand(rng) * 0.85;
    const nPsi = evalHybridMax(nx, ny, nz);
    const nProb = nPsi * nPsi + 1e-12;
    if (nProb >= prob || rng() < nProb / prob) {
      x = nx; y = ny; z = nz;
      psi = nPsi; prob = nProb;
    }
    if (iter > 400 && iter % 2 === 0) {
      const idx = recorded * 3;
      const scale = 1.25;
      positions[idx] = x * scale;
      positions[idx + 1] = y * scale;
      positions[idx + 2] = z * scale;
      signs[recorded] = psi >= 0 ? 1 : -1;
      recorded++;
    }
  }

  return { positions: positions.subarray(0, recorded * 3), signs: signs.subarray(0, recorded), count: recorded, axes };
}

// ─── Molecular Orbital (LCAO) Presets ────────────────────────────────────────
export const MO_PRESETS = {
  h2_sigma: {
    id: 'h2_sigma',
    name: 'H₂ σ₁ₛ Bonding',
    tex: '\\sigma_{1s}',
    eqTex: '\\psi_{\\sigma_{1s}} = \\tfrac{1}{\\sqrt{2(1+S)}}(\\psi_{1s,A} + \\psi_{1s,B})',
    moleculeName: 'Hydrogen (H₂)',
    moleculePreset: 'water',
    bondOrder: '1.0',
    bondOrderTex: '\\mathrm{BO} = 1',
    homoLumoGapEv: 11.4,
    levels: [
      { labelTex: '\\sigma^*_{1s}', energy: +0.7, electrons: 0, role: 'LUMO' },
      { labelTex: '\\sigma_{1s}', energy: -0.75, electrons: 2, role: 'HOMO' },
    ],
    note: 'Constructive in-phase overlap concentrates electron density between the two nuclei, shielding nuclear repulsion and forming a stable covalent σ bond.',
  },
  h2_sigma_star: {
    id: 'h2_sigma_star',
    name: 'H₂ σ*₁ₛ Antibonding',
    tex: '\\sigma^*_{1s}',
    eqTex: '\\psi_{\\sigma^*_{1s}} = \\tfrac{1}{\\sqrt{2(1-S)}}(\\psi_{1s,A} - \\psi_{1s,B})',
    moleculeName: 'Excited H₂* / He₂',
    moleculePreset: 'water',
    bondOrder: '0.0 (Dissociates)',
    bondOrderTex: '\\mathrm{BO} = \\tfrac{2-2}{2} = 0',
    homoLumoGapEv: 11.4,
    levels: [
      { labelTex: '\\sigma^*_{1s}', energy: +0.75, electrons: 1, role: 'SOMO*' },
      { labelTex: '\\sigma_{1s}', energy: -0.75, electrons: 1, role: 'Lower' },
    ],
    note: 'Destructive out-of-phase subtraction creates a central nodal plane (psi = 0) perpendicular to the bond axis, raising energy and destabilizing He₂.',
  },
  o2_pi: {
    id: 'o2_pi',
    name: 'O₂ / C=C π Bonding',
    tex: '\\pi_{2p}',
    eqTex: '\\psi_{\\pi_{2p}} = \\tfrac{1}{\\sqrt{2}}(\\psi_{2p_y,A} + \\psi_{2p_y,B})',
    moleculeName: 'Formaldehyde / Ethylene π',
    moleculePreset: 'formaldehyde',
    bondOrder: '2.0',
    bondOrderTex: '\\mathrm{BO} = 2',
    homoLumoGapEv: 6.2,
    levels: [
      { labelTex: '\\sigma^*_{2p}', energy: +0.85, electrons: 0, role: 'Empty' },
      { labelTex: '\\pi^*_{2p}', energy: +0.42, electrons: 2, role: 'SOMO (O₂ triplet)' },
      { labelTex: '\\pi_{2p}', energy: -0.35, electrons: 4, role: 'Filled π' },
      { labelTex: '\\sigma_{2p}', energy: -0.75, electrons: 2, role: 'Filled σ' },
    ],
    note: 'Side-by-side overlap of parallel 2p orbitals forms continuous electron clouds above and below the molecular nodal plane—explaining why double bonds restrict peptide rotation.',
  },
  o2_pi_star: {
    id: 'o2_pi_star',
    name: 'O₂ π* Antibonding',
    tex: '\\pi^*_{2p}',
    eqTex: '\\psi_{\\pi^*_{2p}} = \\tfrac{1}{\\sqrt{2}}(\\psi_{2p_y,A} - \\psi_{2p_y,B})',
    moleculeName: 'Paramagnetic O₂',
    moleculePreset: 'co2',
    bondOrder: '2.0 (Triplet)',
    bondOrderTex: 'S = 1\\;(\\uparrow\\;\\uparrow)',
    homoLumoGapEv: 4.1,
    levels: [
      { labelTex: '\\sigma^*_{2p}', energy: +0.85, electrons: 0, role: 'LUMO' },
      { labelTex: '\\pi^*_{2p}', energy: +0.35, electrons: 2, role: 'HOMO (2 unpaired)' },
      { labelTex: '\\pi_{2p}', energy: -0.45, electrons: 4, role: 'Filled' },
    ],
    note: 'Two orthogonal nodal planes slice both along and across the bond axis. In O₂, two unpaired electrons occupy degenerate π* orbitals, making liquid oxygen paramagnetic!',
  },
  n2_sigma2p: {
    id: 'n2_sigma2p',
    name: 'N₂ σ₂ₚ Head-On Bond',
    tex: '\\sigma_{2p_x}',
    eqTex: '\\psi_{\\sigma_{2p}} = \\tfrac{1}{\\sqrt{2}}(\\psi_{2p_x,A} - \\psi_{2p_x,B})',
    moleculeName: 'Nitrogen (N₂)',
    moleculePreset: 'ammonia',
    bondOrder: '3.0',
    bondOrderTex: '\\mathrm{BO} = 3\\;(\\sigma + 2\\pi)',
    homoLumoGapEv: 10.8,
    levels: [
      { labelTex: '\\pi^*_{2p}', energy: +0.55, electrons: 0, role: 'LUMO' },
      { labelTex: '\\sigma_{2p}', energy: -0.22, electrons: 2, role: 'HOMO' },
      { labelTex: '\\pi_{2p}', energy: -0.48, electrons: 4, role: 'Filled π' },
    ],
    note: 'In-phase head-to-head overlap of axial 2p lobes builds an intense central bonding cylinder between the two nuclei, giving N₂ its extraordinary triple-bond strength.',
  },
  benzene_pi: {
    id: 'benzene_pi',
    name: 'Benzene Ring π₁ Delocalized',
    tex: '\\pi_1\\;(a_{2u})',
    eqTex: '\\psi_{\\pi_1} = \\tfrac{1}{\\sqrt{6}}\\sum_{j=1}^{6} \\psi_{2p_y,j}',
    moleculeName: 'Benzene / Aromatic Rings',
    moleculePreset: 'benzene',
    bondOrder: '1.5 per C–C',
    bondOrderTex: '\\mathrm{BO} = 1.5\\;(\\text{Aromatic})',
    homoLumoGapEv: 6.1,
    levels: [
      { labelTex: '\\pi^*_4,\\pi^*_5\\;(e_{2u})', energy: +0.48, electrons: 0, role: 'LUMO' },
      { labelTex: '\\pi_2,\\pi_3\\;(e_{1g})', energy: -0.25, electrons: 4, role: 'HOMO' },
      { labelTex: '\\pi_1\\;(a_{2u})', energy: -0.78, electrons: 2, role: 'Lowest π' },
    ],
    note: 'Six carbon 2p orbitals fuse into twin aromatic donut clouds above and below the ring—creating Hückel 4n+2 stabilization in Phe, Tyr, Trp, and DNA bases.',
  },
};

export function sampleMolecularOrbital(moId = 'h2_sigma', bondDist = 1.6, count = 12000) {
  const rng = mulberry32(moId.split('').reduce((a, c) => a * 37 + c.charCodeAt(0), 19) + Math.round(bondDist * 50));
  const halfD = bondDist * 0.5;
  const positions = new Float32Array(count * 3);
  const signs = new Int8Array(count);

  const nuclei = moId === 'benzene_pi'
    ? Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3;
        const rRing = bondDist * 1.1;
        return { x: Math.cos(a) * rRing, y: 0, z: Math.sin(a) * rRing, label: `C${i + 1}`, color: '#6b758f' };
      })
    : [
        { x: -halfD, y: 0, z: 0, label: moId.startsWith('h2') ? 'H_A' : moId.startsWith('n2') ? 'N_A' : 'A', color: moId.startsWith('o2') ? '#ff5268' : '#8ab4ff' },
        { x: halfD, y: 0, z: 0, label: moId.startsWith('h2') ? 'H_B' : moId.startsWith('n2') ? 'N_B' : 'B', color: moId.startsWith('o2') ? '#ff5268' : '#8ab4ff' },
      ];

  const evalMO = (x, y, z) => {
    if (moId === 'benzene_pi') {
      let sum = 0;
      const rRing = bondDist * 1.1;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const dx = x - Math.cos(a) * rRing;
        const dz = z - Math.sin(a) * rRing;
        const r = Math.hypot(dx, y, dz);
        sum += y * Math.exp(-r * 1.25);
      }
      return sum * 0.55;
    }

    const rA = Math.hypot(x + halfD, y, z);
    const rB = Math.hypot(x - halfD, y, z);
    if (moId === 'h2_sigma') return Math.exp(-rA * 1.15) + Math.exp(-rB * 1.15);
    if (moId === 'h2_sigma_star') return Math.exp(-rA * 1.15) - Math.exp(-rB * 1.15);
    if (moId === 'o2_pi') return y * Math.exp(-rA * 1.05) + y * Math.exp(-rB * 1.05);
    if (moId === 'o2_pi_star') return y * Math.exp(-rA * 1.05) - y * Math.exp(-rB * 1.05);
    // n2_sigma2p: head-on lobes pointed along bond axis (+/-)
    const pA = (x + halfD) * Math.exp(-rA * 1.0);
    const pB = -(x - halfD) * Math.exp(-rB * 1.0);
    return pA + pB;
  };

  let x = moId === 'benzene_pi' ? bondDist : 0.1;
  let y = (moId.includes('pi') || moId === 'benzene_pi') ? 0.75 : 0.05;
  let z = 0.05;
  if (moId === 'h2_sigma_star' || moId === 'o2_pi_star') x = -halfD * 0.7;

  let psi = evalMO(x, y, z);
  let prob = psi * psi + 1e-12;
  let recorded = 0;
  let iter = 0;
  const visualScale = 1.65;

  while (recorded < count && iter < count * 8 + 450) {
    iter++;
    const nx = x + gaussRand(rng) * 1.1;
    const ny = y + gaussRand(rng) * 0.9;
    const nz = z + gaussRand(rng) * 0.9;
    const nPsi = evalMO(nx, ny, nz);
    const nProb = nPsi * nPsi + 1e-12;
    if (nProb >= prob || rng() < nProb / prob) {
      x = nx; y = ny; z = nz;
      psi = nPsi; prob = nProb;
    }
    if (iter > 450 && iter % 2 === 0) {
      const idx = recorded * 3;
      positions[idx] = x * visualScale;
      positions[idx + 1] = y * visualScale;
      positions[idx + 2] = z * visualScale;
      signs[recorded] = psi >= 0 ? 1 : -1;
      recorded++;
    }
  }

  return {
    positions: positions.subarray(0, recorded * 3),
    signs: signs.subarray(0, recorded),
    count: recorded,
    nuclei: nuclei.map((nu) => ({ ...nu, x: nu.x * visualScale, y: nu.y * visualScale, z: nu.z * visualScale })),
  };
}

// ─── Photon Transitions & Emission Spectra ───────────────────────────────────
export function wavelengthToHex(nm) {
  let r = 0, g = 0, b = 0;
  if (nm < 380) {
    r = 0.45; g = 0.25; b = 0.85; // UV representation
  } else if (nm < 440) {
    r = -(nm - 440) / (440 - 380); g = 0; b = 1;
  } else if (nm < 490) {
    r = 0; g = (nm - 440) / (490 - 440); b = 1;
  } else if (nm < 510) {
    r = 0; g = 1; b = -(nm - 510) / (510 - 490);
  } else if (nm < 580) {
    r = (nm - 510) / (580 - 510); g = 1; b = 0;
  } else if (nm < 645) {
    r = 1; g = -(nm - 645) / (645 - 580); b = 0;
  } else if (nm <= 780) {
    r = 1; g = 0; b = 0;
  } else {
    r = 0.65; g = 0.12; b = 0.12; // Near-IR representation
  }

  let factor = 1.0;
  if (nm >= 380 && nm < 420) factor = 0.35 + 0.65 * (nm - 380) / (420 - 380);
  else if (nm > 700 && nm <= 780) factor = 0.35 + 0.65 * (780 - nm) / (780 - 700);
  else if (nm < 380 || nm > 780) factor = 0.72;

  const to255 = (v) => Math.max(0, Math.min(255, Math.round(Math.pow(v * factor, 0.85) * 255)));
  return (to255(r) << 16) | (to255(g) << 8) | to255(b);
}

export function computeTransition(z = 1, nUpper = 3, nLower = 2) {
  const hi = Math.max(2, Math.round(nUpper));
  const lo = Math.max(1, Math.min(hi - 1, Math.round(nLower)));
  // Hydrogenic exact when z=1; valence-screened optical scaling for heavier atoms
  const zOptical = z === 1 ? 1 : 1.0 + 0.12 * Math.min(z - 1, 8);
  const deltaEv = 13.6057 * (zOptical * zOptical) * (1 / (lo * lo) - 1 / (hi * hi));
  const wavelengthNm = 1239.842 / Math.max(0.01, deltaEv);
  const freqTHz = 299792.458 / wavelengthNm;
  const series = lo === 1 ? 'Lyman (UV)' : lo === 2 ? 'Balmer (Visible)' : lo === 3 ? 'Paschen (IR)' : 'Brackett (IR)';
  const band = wavelengthNm < 380 ? 'Ultraviolet' : wavelengthNm > 750 ? 'Infrared' : 'Visible';
  return {
    nUpper: hi,
    nLower: lo,
    zOptical,
    deltaEv,
    wavelengthNm,
    freqTHz,
    series,
    band,
    hexColor: wavelengthToHex(wavelengthNm),
    eqTex: `n=${hi} \\to n=${lo}:\\; \\Delta E = ${deltaEv.toFixed(2)}\\;\\mathrm{eV},\\; \\lambda = ${wavelengthNm.toFixed(1)}\\;\\mathrm{nm}`,
  };
}

export function getElementSpectrumData(z = 6) {
  const el = ELEMENT_BY_Z.get(z) || ELEMENTS[0];
  const lines = getSpectralLines(el);
  return {
    el,
    isMeasuredSet: Boolean(SPECTRAL_LINES[el.symbol]),
    lines: lines.map((nm) => ({
      nm,
      hex: `#${wavelengthToHex(nm).toString(16).padStart(6, '0')}`,
      ev: 1239.842 / nm,
    })),
  };
}
