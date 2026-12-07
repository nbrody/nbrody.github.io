/**
 * Pure Ice, Snowflake & Water Phase Thermodynamics Engine:
 * - 16 Crystalline Ice Polymorphs (Ih, Ic, II..XII, XV, XVI, Superionic XVIII)
 * - 3D Atomic H-Bonded Crystal Lattice Generators (including dual interpenetrating sublattices & FCC superionic XVIII)
 * - Full Water (T, P) Phase Classifier & Planetary Environment Presets
 * - Nakaya Snowflake Morphology Classifier & 6-Fold Symmetric Hexagonal Reiter Cellular Automaton
 * - Ice Cube Directional Freezing, Air-Bubble Trapping, & Archimedes Buoyancy Engine
 * Zero DOM / Three.js dependencies.
 */

export const ICE_POLYMORPHS = [
  {
    id: 'Ih', roman: 'Iₕ', name: 'Ice Iₕ (Hexagonal)', tex: '\\mathrm{I_h}',
    spaceGroup: 'P6₃/mmc', spaceGroupTex: 'P6_3/mmc', crystalSystem: 'Hexagonal',
    density: 0.917, protonOrder: 'Disordered', tRangeK: '72 – 273 K', pRangeMPa: '0 – 210 MPa',
    pRepMPa: 0.1, tRepK: 255, ringSizes: '6-membered puckered rings',
    environment: 'Snowflakes, glaciers, sea ice, kitchen ice cubes',
    builderKind: 'hexagonal', color: '#6ef3c4',
    note: 'Ordinary Earth ice. Open tetrahedral 6-membered hexagonal channels hold water molecules farther apart than liquid water, lowering density to 0.917 g/cm³ so icebergs float.',
  },
  {
    id: 'Ic', roman: 'I_c', name: 'Ice I_c (Cubic Diamond)', tex: '\\mathrm{I_c}',
    spaceGroup: 'Fd3̄m', spaceGroupTex: 'Fd\\bar{3}m', crystalSystem: 'Cubic',
    density: 0.920, protonOrder: 'Disordered', tRangeK: '130 – 220 K', pRangeMPa: 'Ambient (Metastable)',
    pRepMPa: 0.05, tRepK: 170, ringSizes: '6-membered chair rings (ABC stacking)',
    environment: 'High-altitude mesospheric & noctilucent clouds',
    builderKind: 'cubicDiamond', color: '#8de2f7',
    note: 'Tetrahedral oxygen lattice identical to carbon atoms in diamond (ABC stacking instead of Ih ABAB stacking). Forms rapidly in very cold upper-atmosphere clouds.',
  },
  {
    id: 'II', roman: 'II', name: 'Ice II', tex: '\\mathrm{II}',
    spaceGroup: 'R3̄', spaceGroupTex: 'R\\bar{3}', crystalSystem: 'Rhombohedral',
    density: 1.170, protonOrder: 'Ordered', tRangeK: '50 – 245 K', pRangeMPa: '210 – 500 MPa',
    pRepMPa: 320, tRepK: 170, ringSizes: 'Compressed hexagonal channels',
    environment: 'Mid-crust of icy moons (Europa / Ganymede)',
    builderKind: 'iceII', color: '#8ab4ff',
    note: 'Compact rhombohedral phase built from twisted hexagonal columns with completely ordered proton positions, ~28% denser than ordinary ice.',
  },
  {
    id: 'III', roman: 'III', name: 'Ice III', tex: '\\mathrm{III}',
    spaceGroup: 'P4₁2₁2', spaceGroupTex: 'P4_12_12', crystalSystem: 'Tetragonal',
    density: 1.160, protonOrder: 'Disordered', tRangeK: '238 – 256 K', pRangeMPa: '210 – 350 MPa',
    pRepMPa: 280, tRepK: 248, ringSizes: '5-membered rings & helical chains',
    environment: 'High-pressure subsurface icy mantles',
    builderKind: 'tetragonalSpiral', color: '#78c6ff',
    note: 'Proton-disordered tetragonal phase stabilized by 5-membered hydrogen-bonded rings that pack more efficiently than Ice Ih.',
  },
  {
    id: 'IV', roman: 'IV', name: 'Ice IV (Metastable)', tex: '\\mathrm{IV}',
    spaceGroup: 'R3̄c', spaceGroupTex: 'R\\bar{3}c', crystalSystem: 'Rhombohedral',
    density: 1.270, protonOrder: 'Disordered', tRangeK: '150 – 260 K', pRangeMPa: '350 – 650 MPa (Metastable)',
    pRepMPa: 480, tRepK: 220, ringSizes: 'Self-threaded 6-rings',
    environment: 'Nucleated inside supercooled high-pressure water (often D₂O)',
    builderKind: 'denseTetragonal', color: '#a59bff',
    note: 'Metastable rhombohedral framework in which hydrogen bonds thread directly through the centers of adjacent 6-membered rings.',
  },
  {
    id: 'V', roman: 'V', name: 'Ice V', tex: '\\mathrm{V}',
    spaceGroup: 'A2/a', spaceGroupTex: 'A2/a', crystalSystem: 'Monoclinic',
    density: 1.230, protonOrder: 'Disordered', tRangeK: '170 – 273 K', pRangeMPa: '350 – 630 MPa',
    pRepMPa: 500, tRepK: 245, ringSizes: '4, 5, 6 & 8-membered rings',
    environment: 'Deep ocean floor boundary inside Callisto & Titan',
    builderKind: 'monoclinicDense', color: '#b48eff',
    note: 'Complex monoclinic structure containing a mosaic of 4-, 5-, 6-, and 8-membered rings—one of the most intricate molecular crystals known.',
  },
  {
    id: 'VI', roman: 'VI', name: 'Ice VI', tex: '\\mathrm{VI}',
    spaceGroup: 'P4₂/nmc', spaceGroupTex: 'P4_2/nmc', crystalSystem: 'Tetragonal',
    density: 1.310, protonOrder: 'Disordered', tRangeK: '130 – 355 K', pRangeMPa: '630 – 2100 MPa',
    pRepMPa: 1100, tRepK: 270, ringSizes: '2 interpenetrating H-bonded chains',
    environment: 'Deep high-pressure ice mantles of Ganymede & Titan',
    builderKind: 'interpenetratingTet', color: '#f39bd2',
    note: 'Contains TWO independent, non-bonded tetrahedral frameworks interpenetrating through each other’s voids—a true self-clathrate geometry.',
  },
  {
    id: 'VII', roman: 'VII', name: 'Ice VII', tex: '\\mathrm{VII}',
    spaceGroup: 'Pn3̄m', spaceGroupTex: 'Pn\\bar{3}m', crystalSystem: 'Cubic (BCC Oxygen)',
    density: 1.650, protonOrder: 'Disordered', tRangeK: '273 – 1100 K', pRangeMPa: '2.1 – 62 GPa',
    pRepMPa: 8000, tRepK: 340, ringSizes: '2 interpenetrating diamond sublattices',
    environment: 'Trapped inside natural Earth mantle diamonds & exoplanet oceans',
    builderKind: 'interpenetratingCubic', color: '#ff9f59',
    note: 'Formed by two interpenetrating cubic diamond-ice sublattices occupying a body-centered cubic (BCC) lattice. Discovered naturally inside super-deep Earth diamonds!',
  },
  {
    id: 'VIII', roman: 'VIII', name: 'Ice VIII', tex: '\\mathrm{VIII}',
    spaceGroup: 'I4₁/amd', spaceGroupTex: 'I4_1/amd', crystalSystem: 'Tetragonal',
    density: 1.660, protonOrder: 'Antiferroelectric Ordered', tRangeK: '50 – 273 K', pRangeMPa: '2.1 – 62 GPa',
    pRepMPa: 6000, tRepK: 150, ringSizes: '2 ordered interpenetrating sublattices',
    environment: 'Cold high-pressure planetary interiors',
    builderKind: 'interpenetratingOrdered', color: '#ff7fa1',
    note: 'Low-temperature proton-ordered twin of Ice VII: one interpenetrating sublattice points all dipoles +c while the other points −c, cancelling net polarization.',
  },
  {
    id: 'IX', roman: 'IX', name: 'Ice IX (Real Crystal)', tex: '\\mathrm{IX}',
    spaceGroup: 'P4₁2₁2', spaceGroupTex: 'P4_12_12', crystalSystem: 'Tetragonal',
    density: 1.160, protonOrder: 'Ordered', tRangeK: '50 – 165 K', pRangeMPa: '200 – 400 MPa',
    pRepMPa: 300, tRepK: 120, ringSizes: 'Ordered 5-membered spirals',
    environment: 'Laboratory high-pressure cryogenic phase (non-infectious!)',
    builderKind: 'tetragonalSpiralOrdered', color: '#5ca9ff',
    note: 'Real Ice IX is the proton-ordered low-temperature twin of Ice III formed only above 200 MPa—unlike Kurt Vonnegut’s fictional ambient-pressure seed crystal in Cat’s Cradle!',
  },
  {
    id: 'X', roman: 'X', name: 'Ice X (Symmetric Ionic)', tex: '\\mathrm{X}',
    spaceGroup: 'Pn3̄m', spaceGroupTex: 'Pn\\bar{3}m', crystalSystem: 'Cubic',
    density: 2.510, protonOrder: 'Symmetric O—H—O Bonds', tRangeK: '50 – 1400 K', pRangeMPa: '62 – 300 GPa',
    pRepMPa: 85000, tRepK: 300, ringSizes: 'Cuprite dual-network with centered H⁺',
    environment: 'Deep interiors of water-rich super-Earths & diamond-anvil cells',
    builderKind: 'symmetricX', color: '#ffd166',
    note: 'Above ~62 GPa, neighboring oxygens squeeze so close (~2.2 Å) that protons sit halfway between them (O—H—O). Discrete H₂O molecules vanish into an atomic solid!',
  },
  {
    id: 'XI', roman: 'XI', name: 'Ice XI', tex: '\\mathrm{XI}',
    spaceGroup: 'Cmc2₁', spaceGroupTex: 'Cmc2_1', crystalSystem: 'Orthorhombic',
    density: 0.930, protonOrder: 'Ferroelectric Ordered', tRangeK: '< 72 K', pRangeMPa: '0 – 200 MPa',
    pRepMPa: 0.1, tRepK: 55, ringSizes: 'Polar-ordered hexagonal 6-rings',
    environment: 'Interstellar ice grains, comets & outer Kuiper Belt objects (KOH-doped)',
    builderKind: 'hexagonalOrdered', color: '#4de6b0',
    note: 'Ferroelectric ground-state cousin of everyday Ice Ih below 72 K: every water dipole aligns along the c-axis, giving crystals a permanent electric polarization.',
  },
  {
    id: 'XII', roman: 'XII', name: 'Ice XII (Metastable)', tex: '\\mathrm{XII}',
    spaceGroup: 'I4̄2d', spaceGroupTex: 'I\\bar{4}2d', crystalSystem: 'Tetragonal',
    density: 1.290, protonOrder: 'Disordered', tRangeK: '77 – 260 K', pRangeMPa: '500 – 1200 MPa (Metastable)',
    pRepMPa: 700, tRepK: 200, ringSizes: 'Dense 7- and 8-membered rings',
    environment: 'Fast compression of supercooled water or amorphous ice warming',
    builderKind: 'denseTetragonal', color: '#94beff',
    note: 'High-density metastable phase built exclusively of interconnected 7- and 8-membered rings rather than standard 6-membered rings.',
  },
  {
    id: 'XV', roman: 'XV', name: 'Ice XV', tex: '\\mathrm{XV}',
    spaceGroup: 'P1̄', spaceGroupTex: 'P\\bar{1}', crystalSystem: 'Triclinic',
    density: 1.330, protonOrder: 'Antiferroelectric Ordered', tRangeK: '< 130 K', pRangeMPa: '630 – 1600 MPa',
    pRepMPa: 1000, tRepK: 100, ringSizes: 'Ordered twin-sublattice Ice VI',
    environment: 'Cold deep high-pressure shells of large icy moons',
    builderKind: 'interpenetratingOrdered', color: '#d78cff',
    note: 'Proton-ordered low-temperature counterpart of Ice VI discovered in 2009 via HCl-catalyzed cooling under ~1 GPa.',
  },
  {
    id: 'XVI', roman: 'XVI', name: 'Ice XVI (Empty Clathrate)', tex: '\\mathrm{XVI}',
    spaceGroup: 'Fd3̄m', spaceGroupTex: 'Fd\\bar{3}m', crystalSystem: 'Cubic (Porous sII)',
    density: 0.810, protonOrder: 'Disordered Cage', tRangeK: '< 145 K', pRangeMPa: 'Vacuum / Negative P',
    pRepMPa: 0.001, tRepK: 100, ringSizes: 'Hollow 5¹² pentagonal dodecahedral cages',
    environment: 'Synthesized by pumping neon out of neon-clathrate hydrate',
    builderKind: 'clathrateCage', color: '#9cf7da',
    note: 'The least dense crystalline ice known (0.81 g/cm³)—built of huge hollow pentagonal-dodecahedral cages that collapse if heated above ~145 K.',
  },
  {
    id: 'XVIII', roman: 'XVIII', name: 'Ice XVIII (Superionic)', tex: '\\mathrm{XVIII}',
    spaceGroup: 'Fm3̄m', spaceGroupTex: 'Fm\\bar{3}m', crystalSystem: 'FCC Oxygen + Fluid H⁺',
    density: 3.800, protonOrder: 'Superionic Mobile H⁺', tRangeK: '1800 – 4500 K', pRangeMPa: '100 – 400 GPa',
    pRepMPa: 180000, tRepK: 3000, ringSizes: 'Face-centered cubic (FCC) O²⁻ cage',
    environment: 'Deep mantles of Uranus & Neptune, driving eccentric magnetic fields',
    builderKind: 'superionicFCC', color: '#ff6b8b',
    note: 'Exotic hot, jet-black superionic state: oxygen ions lock into an FCC crystal while H⁺ protons melt and flow freely like a liquid metal-proton plasma!',
  },
];

export const POLYMORPH_BY_ID = new Map(ICE_POLYMORPHS.map((p) => [p.id, p]));

// ─── 3D Crystal Lattice Generators ───────────────────────────────────────────
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSublatticeFromCoords(oxySpecs, maxDist, mode = 'disordered', symmetric = false, superionic = false) {
  const oxygens = oxySpecs.map((o, idx) => ({
    idx,
    pos: [o.pos[0], o.pos[1], o.pos[2]],
    sublattice: o.sublattice ?? 0,
  }));

  // Center coordinates cleanly around origin
  let cx = 0, cy = 0, cz = 0;
  for (const o of oxygens) { cx += o.pos[0]; cy += o.pos[1]; cz += o.pos[2]; }
  cx /= Math.max(1, oxygens.length);
  cy /= Math.max(1, oxygens.length);
  cz /= Math.max(1, oxygens.length);
  for (const o of oxygens) {
    o.pos[0] -= cx; o.pos[1] -= cy; o.pos[2] -= cz;
  }

  // Detect nearest-neighbor edges ONLY within same sublattice
  const edges = [];
  let sumDist = 0;
  for (let i = 0; i < oxygens.length; i++) {
    for (let j = i + 1; j < oxygens.length; j++) {
      if (oxygens[i].sublattice !== oxygens[j].sublattice) continue;
      const dx = oxygens[i].pos[0] - oxygens[j].pos[0];
      const dy = oxygens[i].pos[1] - oxygens[j].pos[1];
      const dz = oxygens[i].pos[2] - oxygens[j].pos[2];
      const d = Math.hypot(dx, dy, dz);
      if (d > 1.2 && d <= maxDist) {
        edges.push([i, j, d]);
        sumDist += d;
      }
    }
  }

  const hydrogens = [];
  const covalentBonds = [];
  const hBonds = [];

  if (superionic) {
    // Place interstitial mobile H+ protons inside tetrahedral/octahedral FCC voids
    const rng = mulberry32(1818);
    const totalH = oxygens.length * 2;
    for (let k = 0; k < totalH; k++) {
      const baseO = oxygens[k % oxygens.length];
      const angle = rng() * Math.PI * 2;
      const zOff = (rng() - 0.5) * 1.6;
      const hp = [
        baseO.pos[0] + Math.cos(angle) * 1.15,
        baseO.pos[1] + zOff,
        baseO.pos[2] + Math.sin(angle) * 1.15,
      ];
      hydrogens.push({ pos: hp, ownerA: baseO.idx, ownerB: baseO.idx, symmetric: false, mobile: true, seed: k });
    }
    return {
      oxygens,
      hydrogens,
      covalentBonds,
      hBonds,
      stats: {
        oCount: oxygens.length,
        hCount: hydrogens.length,
        coordNum: 12,
        ooDistA: edges.length ? sumDist / edges.length : 2.52,
      },
    };
  }

  if (symmetric) {
    // Ice X: symmetric O--H--O midpoint covalent bonds
    for (const [i, j] of edges) {
      const a = oxygens[i].pos;
      const b = oxygens[j].pos;
      const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5];
      hydrogens.push({ pos: mid, ownerA: i, ownerB: j, symmetric: true, mobile: false });
      covalentBonds.push([a, mid]);
      covalentBonds.push([b, mid]);
    }
    return {
      oxygens,
      hydrogens,
      covalentBonds,
      hBonds,
      stats: {
        oCount: oxygens.length,
        hCount: hydrogens.length,
        coordNum: 4,
        ooDistA: edges.length ? sumDist / edges.length : 2.25,
      },
    };
  }

  // Assign proton directions obeying Bernal-Fowler ~2 donors per oxygen
  const rng = mulberry32(42 + oxygens.length);
  const donorCount = new Array(oxygens.length).fill(0);
  const adj = Array.from({ length: oxygens.length }, () => []);
  edges.forEach(([i, j], eIdx) => {
    adj[i].push([j, eIdx]);
    adj[j].push([i, eIdx]);
  });

  // Sort edges deterministically for ordered variants (XI ferroelectric, VIII/XV antiferroelectric)
  const dir = edges.map(([i, j]) => {
    const a = oxygens[i].pos;
    const b = oxygens[j].pos;
    if (mode === 'ferro') {
      return (b[1] >= a[1]) ? [i, j] : [j, i];
    }
    if (mode === 'antiferro') {
      const sign = oxygens[i].sublattice === 0 ? 1 : -1;
      return ((b[1] - a[1]) * sign >= 0) ? [i, j] : [j, i];
    }
    return rng() < 0.5 ? [i, j] : [j, i];
  });

  dir.forEach(([u]) => { donorCount[u]++; });

  // Relax disordered edges so interior 4-coord oxygens approach exact 2-in / 2-out
  if (mode === 'disordered') {
    for (let sweep = 0; sweep < 5; sweep++) {
      for (let eIdx = 0; eIdx < dir.length; eIdx++) {
        const [u, v] = dir[eIdx];
        if (donorCount[u] > 2 && donorCount[v] < 2) {
          dir[eIdx] = [v, u];
          donorCount[u]--;
          donorCount[v]++;
        }
      }
    }
  }

  for (const [u, v] of dir) {
    const oA = oxygens[u].pos;
    const oB = oxygens[v].pos;
    const dx = oB[0] - oA[0];
    const dy = oB[1] - oA[1];
    const dz = oB[2] - oA[2];
    const len = Math.hypot(dx, dy, dz) || 2.75;
    const frac = Math.min(0.45, 0.98 / len);
    const hp = [oA[0] + dx * frac, oA[1] + dy * frac, oA[2] + dz * frac];
    hydrogens.push({ pos: hp, ownerA: u, ownerB: v, symmetric: false, mobile: false });
    covalentBonds.push([oA, hp]);
    hBonds.push([hp, oB, oxygens[u].sublattice]);
  }

  const avgDeg = edges.length ? (edges.length * 2) / oxygens.length : 4;
  return {
    oxygens,
    hydrogens,
    covalentBonds,
    hBonds,
    stats: {
      oCount: oxygens.length,
      hCount: hydrogens.length,
      coordNum: Number(avgDeg.toFixed(1)),
      ooDistA: edges.length ? sumDist / edges.length : 2.75,
    },
  };
}

export function buildIceCrystal3D(polyId = 'Ih') {
  const poly = POLYMORPH_BY_ID.get(polyId) || ICE_POLYMORPHS[0];
  const kind = poly.builderKind;

  if (kind === 'hexagonal' || kind === 'hexagonalOrdered') {
    // True wurtzite/Ice-Ih hexagonal channels (120 deg basis, a=4.52 A, c=7.36 A)
    const a = 4.52;
    const c = 7.36;
    const oxySpecs = [];
    const fracBasis = [
      [1 / 3, 2 / 3, 0],
      [1 / 3, 2 / 3, 3 / 8],
      [2 / 3, 1 / 3, 1 / 2],
      [2 / 3, 1 / 3, 7 / 8],
    ];
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          for (const [fu, fv, fw] of fracBasis) {
            const u = ix + fu;
            const v = iy + fv;
            const w = iz + fw;
            const x = u * a - v * a * 0.5;
            const z = v * a * Math.sqrt(3) * 0.5;
            const y = w * c; // c-axis upright
            oxySpecs.push({ pos: [x, y, z], sublattice: 0 });
          }
        }
      }
    }
    return buildSublatticeFromCoords(oxySpecs, 3.05, kind === 'hexagonalOrdered' ? 'ferro' : 'disordered');
  }

  if (kind === 'cubicDiamond') {
    const a = 6.35;
    const basis = [
      [0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0],
      [0.25, 0.25, 0.25], [0.25, 0.75, 0.75], [0.75, 0.25, 0.75], [0.75, 0.75, 0.25],
    ];
    const oxySpecs = [];
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          if (ix + iy + iz > 3) continue; // Keep neat globular ~32-48 atom block
          for (const [bx, by, bz] of basis) {
            oxySpecs.push({ pos: [(ix + bx) * a, (iy + by) * a, (iz + bz) * a], sublattice: 0 });
          }
        }
      }
    }
    return buildSublatticeFromCoords(oxySpecs, 3.05, 'disordered');
  }

  if (
    kind === 'interpenetratingCubic' ||
    kind === 'interpenetratingOrdered' ||
    kind === 'interpenetratingTet' ||
    kind === 'symmetricX'
  ) {
    // True BCC two-sublattice interpenetrating diamond frameworks (Ice VI, VII, VIII, XV, X)
    const a = kind === 'symmetricX' ? 4.82 : kind === 'interpenetratingTet' ? 5.95 : 5.45;
    const cScale = (kind === 'interpenetratingTet') ? 0.88 : (kind === 'interpenetratingOrdered' ? 1.04 : 1.0);
    const diamondA = [
      [0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0],
      [0.25, 0.25, 0.25], [0.25, 0.75, 0.75], [0.75, 0.25, 0.75], [0.75, 0.75, 0.25],
    ];
    const diamondB = diamondA.map(([x, y, z]) => [(x + 0.5) % 1.0, (y + 0.5) % 1.0, (z + 0.5) % 1.0]);

    const oxySpecs = [];
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          if (ix + iy + iz >= 2 && ix * iy * iz === 0 && (ix + iy + iz === 3)) continue;
          if (ix === 1 && iy === 1 && iz === 1) continue;
          for (const [bx, by, bz] of diamondA) {
            oxySpecs.push({ pos: [(ix + bx) * a, (iy + by) * a * cScale, (iz + bz) * a], sublattice: 0 });
          }
          for (const [bx, by, bz] of diamondB) {
            oxySpecs.push({ pos: [(ix + bx) * a, (iy + by) * a * cScale, (iz + bz) * a], sublattice: 1 });
          }
        }
      }
    }
    const maxD = a * 0.48 * Math.max(1, cScale);
    const orderMode = kind === 'interpenetratingOrdered' ? 'antiferro' : 'disordered';
    return buildSublatticeFromCoords(oxySpecs, maxD, orderMode, kind === 'symmetricX');
  }

  if (kind === 'clathrateCage') {
    // Ice XVI: Empty sII pentagonal dodecahedron (5^12 cage = 20 O atoms, zero guest) + outer anchor ring
    const phi = (1 + Math.sqrt(5)) / 2;
    const rScale = 2.38; // Gives O-O edge = (2 / phi) * rScale = ~2.94 A
    const rawVerts = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) rawVerts.push([sx, sy, sz]);
      }
    }
    for (const s1 of [-1, 1]) {
      for (const s2 of [-1, 1]) {
        rawVerts.push([0, s1 * phi, s2 / phi]);
        rawVerts.push([s1 / phi, 0, s2 * phi]);
        rawVerts.push([s1 * phi, s2 / phi, 0]);
      }
    }
    const oxySpecs = rawVerts.map(([x, y, z]) => ({ pos: [x * rScale, y * rScale, z * rScale], sublattice: 0 }));
    // Attach outer tetrahedral struts on 8 cube corners showing inter-cage framework
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          oxySpecs.push({ pos: [sx * rScale * 1.92, sy * rScale * 1.92, sz * rScale * 1.92], sublattice: 0 });
        }
      }
    }
    return buildSublatticeFromCoords(oxySpecs, 3.25, 'disordered');
  }

  if (kind === 'superionicFCC') {
    const a = 3.58;
    const fccBasis = [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]];
    const oxySpecs = [];
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          for (const [bx, by, bz] of fccBasis) {
            oxySpecs.push({ pos: [(ix + bx) * a, (iy + by) * a, (iz + bz) * a], sublattice: 0 });
          }
        }
      }
    }
    return buildSublatticeFromCoords(oxySpecs, 2.7, 'disordered', false, true);
  }

  if (kind === 'iceII') {
    // Rhombohedral compressed stacked 6-membered rings (tilted channels)
    const oxySpecs = [];
    for (let layer = -1; layer <= 1; layer++) {
      const twist = layer * 0.24;
      const rRing = 2.68;
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3 + twist;
        const pucker = (k % 2 === 0 ? 0.34 : -0.34);
        oxySpecs.push({
          pos: [Math.cos(ang) * rRing, layer * 2.55 + pucker, Math.sin(ang) * rRing],
          sublattice: 0,
        });
      }
      // Outer channel nodes
      for (let k = 0; k < 6; k += 2) {
        const ang = (k * Math.PI) / 3 + twist;
        oxySpecs.push({
          pos: [Math.cos(ang) * (rRing + 2.55), layer * 2.55 - 0.35, Math.sin(ang) * (rRing + 2.55)],
          sublattice: 0,
        });
      }
    }
    return buildSublatticeFromCoords(oxySpecs, 3.05, 'ferro');
  }

  if (kind === 'tetragonalSpiral' || kind === 'tetragonalSpiralOrdered') {
    // Ice III / IX: 4_1 helical 5-ring tetragonal spirals
    const oxySpecs = [];
    const offsets = [[0, 0], [4.2, 0], [0, 4.2], [4.2, 4.2]];
    offsets.forEach(([ox, oz], cIdx) => {
      for (let s = 0; s < 8; s++) {
        const a = (s * Math.PI) / 2 + cIdx * 0.4;
        oxySpecs.push({
          pos: [ox + Math.cos(a) * 1.55, s * 1.45, oz + Math.sin(a) * 1.55],
          sublattice: 0,
        });
      }
    });
    return buildSublatticeFromCoords(oxySpecs, 3.15, kind === 'tetragonalSpiralOrdered' ? 'ferro' : 'disordered');
  }

  // Dense monoclinic / tetragonal strained networks (Ice IV, V, XII)
  const scale = kind === 'monoclinicDense' ? 0.90 : 0.87;
  const shear = kind === 'monoclinicDense' ? 0.22 : 0.14;
  const a = 6.1 * scale;
  const basis = [
    [0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0],
    [0.24, 0.27, 0.24], [0.26, 0.73, 0.76], [0.74, 0.23, 0.74], [0.76, 0.77, 0.26],
  ];
  const oxySpecs = [];
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        if (ix + iy + iz > 2) continue;
        for (const [bx, by, bz] of basis) {
          const x = (ix + bx) * a + (iy + by) * a * shear;
          const y = (iy + by) * a * 0.94;
          const z = (iz + bz) * a;
          oxySpecs.push({ pos: [x, y, z], sublattice: 0 });
        }
      }
    }
  }
  return buildSublatticeFromCoords(oxySpecs, 2.95, 'disordered');
}

// ─── Water (T, P) Phase Diagram & Planetary Presets ──────────────────────────
export const PLANETARY_PRESETS = [
  { key: 'freezer',    name: 'Earth Kitchen Freezer (Ih)',       tempK: 255,   pressMPa: 0.1,      note: 'Ambient 1 atm (0.1 MPa), −18 °C: ordinary hexagonal Ice Ih floating on water.' },
  { key: 'triple',     name: 'Water Triple Point',               tempK: 273.16, pressMPa: 0.000612, note: 'Unique coexistence of solid Ice Ih, liquid water, and water vapor (273.16 K, 611.66 Pa).' },
  { key: 'europa',     name: 'Europa Cryogenic Shell (Ih/XI)',   tempK: 100,   pressMPa: 0.1,      note: 'Jupiter’s moon Europa surface (~100 K): brittle hexagonal Ice Ih transitioning toward ordered Ice XI below 72 K.' },
  { key: 'ganymede',   name: 'Ganymede Deep Mantle (Ice VI)',    tempK: 265,   pressMPa: 1100,     note: '1.1 GPa beneath Ganymede’s subsurface ocean: high-density Ice VI sinks below liquid water!' },
  { key: 'diamond',    name: 'Earth Deep-Mantle Diamond (Ice VII)', tempK: 320, pressMPa: 12000,   note: '12 GPa inside descending oceanic slabs: natural cubic Ice VII trapped inside mantle diamonds.' },
  { key: 'superearth', name: 'Super-Earth Mantle (Ice X)',       tempK: 400,   pressMPa: 85000,    note: '85 GPa: O–H bonds symmetrize halfway between oxygens (Ice X atomic solid).' },
  { key: 'uranus',     name: 'Uranus / Neptune Core (Ice XVIII)',tempK: 3000,  pressMPa: 180000,   note: '180 GPa & 3000 K: superionic black ice conducting protonic electric currents.' },
];

export function classifyWaterPhase(tempK = 255, pressMPa = 0.1) {
  const T = Math.max(40, Math.min(4500, tempK));
  const P = Math.max(0.0001, Math.min(350000, pressMPa));

  // Superionic Ice XVIII: extreme T & P in ice giants
  if (P >= 95000 && T >= 1750) {
    return { phaseId: 'XVIII', label: 'Ice XVIII (Superionic)', state: 'superionic', poly: POLYMORPH_BY_ID.get('XVIII') };
  }

  // Ice X: symmetric atomic solid above ~62 GPa
  if (P >= 62000) {
    const tMeltX = 1100 + 28 * Math.pow((P - 62000) / 1000, 0.55);
    if (T <= tMeltX) {
      return { phaseId: 'X', label: 'Ice X (Symmetric Atomic)', state: 'solid', poly: POLYMORPH_BY_ID.get('X') };
    }
    return { phaseId: 'supercritical', label: 'Dense Supercritical Fluid', state: 'supercritical', poly: null };
  }

  // Supercritical fluid above critical point (647.1 K, 22.06 MPa) when above melting curve
  // High-pressure melting line T_melt(P)
  let tMelt = 273.15;
  if (P < 0.00061166) {
    // Sublimation boundary Ih <-> Vapor (Clausius-Clapeyron approx)
    const tSub = 273.16 / (1 - 0.044 * Math.log(P / 0.00061166));
    return T <= tSub
      ? (T < 72 ? { phaseId: 'XI', label: 'Ice XI', state: 'solid', poly: POLYMORPH_BY_ID.get('XI') }
               : { phaseId: 'Ih', label: 'Ice Iₕ', state: 'solid', poly: POLYMORPH_BY_ID.get('Ih') })
      : { phaseId: 'Vapor', label: 'Water Vapor (Gas)', state: 'gas', poly: null };
  }

  if (P <= 209.9) {
    tMelt = 273.16 - 0.1047 * P; // Negative dP/dT slope of Ice Ih!
  } else if (P <= 350) {
    tMelt = 251.16 + 0.036 * (P - 209.9);
  } else if (P <= 632) {
    tMelt = 256.16 + 0.060 * (P - 350);
  } else if (P <= 2150) {
    tMelt = 273.3 + 0.053 * (P - 632);
  } else {
    tMelt = 355 + 14.5 * Math.pow((P - 2150) / 1000, 0.65);
  }

  if (T > tMelt) {
    if (T >= 647.1 && P >= 22.064) {
      return { phaseId: 'Supercritical', label: 'Supercritical Water Fluid', state: 'supercritical', poly: null };
    }
    // Vaporization curve (Antonine / Clausius-Clapeyron approx from triple point to critical point)
    if (P < 22.064) {
      const logRatio = Math.log(P / 0.00061166) / Math.log(22.064 / 0.00061166);
      const tBoil = 273.16 + logRatio * (647.1 - 273.16);
      if (T > tBoil) {
        return { phaseId: 'Vapor', label: 'Water Vapor (Gas)', state: 'gas', poly: null };
      }
    }
    return { phaseId: 'Liquid', label: 'Liquid Water (H₂O)', state: 'liquid', poly: null };
  }

  // Solid ice region by P and T
  if (P < 210) {
    if (T < 72) return { phaseId: 'XI', label: 'Ice XI (Proton-Ordered)', state: 'solid', poly: POLYMORPH_BY_ID.get('XI') };
    return { phaseId: 'Ih', label: 'Ice Iₕ (Hexagonal)', state: 'solid', poly: POLYMORPH_BY_ID.get('Ih') };
  }
  if (P < 350) {
    if (T < 238) return { phaseId: 'II', label: 'Ice II', state: 'solid', poly: POLYMORPH_BY_ID.get('II') };
    return { phaseId: 'III', label: 'Ice III', state: 'solid', poly: POLYMORPH_BY_ID.get('III') };
  }
  if (P < 632) {
    if (T < 170) return { phaseId: 'II', label: 'Ice II', state: 'solid', poly: POLYMORPH_BY_ID.get('II') };
    return { phaseId: 'V', label: 'Ice V', state: 'solid', poly: POLYMORPH_BY_ID.get('V') };
  }
  if (P < 2150) {
    if (T < 130) return { phaseId: 'XV', label: 'Ice XV', state: 'solid', poly: POLYMORPH_BY_ID.get('XV') };
    return { phaseId: 'VI', label: 'Ice VI', state: 'solid', poly: POLYMORPH_BY_ID.get('VI') };
  }
  if (T < 273) {
    return { phaseId: 'VIII', label: 'Ice VIII (Ordered)', state: 'solid', poly: POLYMORPH_BY_ID.get('VIII') };
  }
  return { phaseId: 'VII', label: 'Ice VII (Cubic BCC)', state: 'solid', poly: POLYMORPH_BY_ID.get('VII') };
}

// ─── Nakaya Snowflake Morphology & 6-Fold Reiter Cellular Automaton ──────────
export function classifyNakayaHabit(tempC = -15, supersat = 0.22) {
  const T = Math.max(-42, Math.min(0, tempC));
  const S = Math.max(0.01, Math.min(0.35, supersat));

  if (T >= -4.2) {
    return {
      habitKey: S > 0.14 ? 'branchedPlate' : 'thinPlate',
      habit: S > 0.14 ? 'Simple Dendritic / Sectored Plate' : 'Thin Hexagonal Plates',
      family: 'plate',
      cOverA: 0.28,
      note: 'Near 0 to −4 °C, basal prism faces collect water molecules preferentially at edges, forming flat hexagonal plates.',
    };
  }
  if (T >= -9.8) {
    return {
      habitKey: S > 0.16 ? 'needle' : 'hollowColumn',
      habit: S > 0.16 ? 'Slender Needles & Sheaths' : 'Solid & Hollow Columns',
      family: 'column',
      cOverA: S > 0.16 ? 4.2 : 2.3,
      note: 'Between −4 °C and −10 °C, basal plane (c-axis) growth overtakes prism edges, stretching crystals into hollow hexagonal prisms and needles.',
    };
  }
  if (T >= -22) {
    const isDendrite = S >= 0.14 && T <= -11.5 && T >= -18.5;
    const isSector = S >= 0.08;
    return {
      habitKey: isDendrite ? 'stellarDendrite' : isSector ? 'sectoredPlate' : 'thickPlate',
      habit: isDendrite ? 'Stellar Fern Dendrites' : isSector ? 'Sectored / Broad-Branch Plates' : 'Solid Thick Plates',
      family: isDendrite ? 'dendrite' : 'plate',
      cOverA: 0.16,
      note: 'In the −10 to −22 °C sweet spot, diffusion instability amplifies sharp hexagon tips into intricate fernlike stellar dendrites.',
    };
  }
  return {
    habitKey: S > 0.15 ? 'rosette' : 'coldColumn',
    habit: S > 0.15 ? 'Bullet Rosettes & Crossed Columns' : 'Prismatic Cold Columns & Plates',
    family: 'rosette',
    cOverA: 2.6,
    note: 'In frigid upper-troposphere clouds below −22 °C, slow diffusion builds polyhedral columns and radiating 6-arm bullet rosettes.',
  };
}

/**
 * Deterministic 6-fold symmetric hexagonal axial-grid cellular automaton (Reiter-style)
 * operating on a 1/12th fundamental wedge and unfolding to full D6 symmetry.
 */
export function generateSnowflakeCells({ tempC = -15, supersat = 0.22, steps = 42, seed = 7, cloudHistory = false } = {}) {
  const habitInfo = classifyNakayaHabit(tempC, supersat);
  const R = 22;
  const N = 2 * R + 1;
  const idxOf = (q, r) => (r + R) * N + (q + R);

  const frozen = new Uint8Array(N * N);
  const born = new Uint16Array(N * N);
  let vapor = new Float32Array(N * N);
  let nextVapor = new Float32Array(N * N);
  let iceMass = new Float32Array(N * N);

  const rng = mulberry32(seed * 977 + Math.round((tempC + 50) * 13));

  // Tune background saturation beta & additive constant gamma from (T, supersat)
  const dendriteBoost = Math.exp(-Math.pow((tempC + 15) / 4.2, 2));
  const beta = Math.min(0.84, Math.max(0.32, 0.34 + supersat * 1.48 - dendriteBoost * 0.08));
  const alpha = 0.85;
  const gammaBase = 0.001 + (1 - dendriteBoost) * 0.012 + (supersat < 0.10 ? 0.015 : 0);

  for (let i = 0; i < N * N; i++) vapor[i] = beta;
  const centerIdx = idxOf(0, 0);
  frozen[centerIdx] = 1;
  born[centerIdx] = 0;
  vapor[centerIdx] = 0;
  iceMass[centerIdx] = 1.0;

  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  const totalSteps = Math.max(6, Math.min(80, Math.round(steps)));
  for (let st = 1; st <= totalSteps; st++) {
    // Cloud history dynamically pulses supersaturation & temperature across storm layers
    const wave = cloudHistory ? 0.018 * Math.sin(st * 0.45) : 0;
    const gamma = Math.max(0.0005, gammaBase + wave);

    const receptive = new Uint8Array(N * N);
    for (let r = -R; r <= R; r++) {
      for (let q = -R; q <= R; q++) {
        if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > R) continue;
        const id = idxOf(q, r);
        if (frozen[id]) {
          receptive[id] = 1;
          for (const [dq, dr] of DIRS) {
            const nq = q + dq, nr = r + dr;
            if (Math.max(Math.abs(nq), Math.abs(nr), Math.abs(nq + nr)) <= R) {
              receptive[idxOf(nq, nr)] = 1;
            }
          }
        }
      }
    }

    // Separate non-receptive diffusion field
    for (let r = -R; r <= R; r++) {
      for (let q = -R; q <= R; q++) {
        const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
        if (dist > R) continue;
        const id = idxOf(q, r);
        if (dist === R) {
          nextVapor[id] = beta + (cloudHistory ? 0.08 * Math.cos(st * 0.35) : 0);
          continue;
        }
        if (receptive[id]) {
          const freezeThreshold = 0.96 - (rng() - 0.5) * 0.03;
          let sumFree = 0;
          for (const [dq, dr] of DIRS) {
            const nid = idxOf(q + dq, r + dr);
            if (!receptive[nid]) sumFree += vapor[nid];
          }
          const newV = vapor[id] + gamma + (alpha / 12) * sumFree;
          if (!frozen[id] && newV >= freezeThreshold) {
            frozen[id] = 1;
            born[id] = st;
            iceMass[id] = newV;
            nextVapor[id] = 0;
          } else if (frozen[id]) {
            iceMass[id] += newV * 0.35;
            nextVapor[id] = 0;
          } else {
            nextVapor[id] = newV;
          }
        } else {
          let avgFree = 0;
          for (const [dq, dr] of DIRS) {
            const nid = idxOf(q + dq, r + dr);
            if (!receptive[nid]) avgFree += vapor[nid];
          }
          avgFree /= 6;
          nextVapor[id] = vapor[id] + (alpha / 2) * (avgFree - vapor[id]);
        }
      }
    }

    const tmp = vapor;
    vapor = nextVapor;
    nextVapor = tmp;
  }

  // Collect frozen hexagonal prisms in world X-Z coordinates
  const cells = [];
  const spacing = 0.24;
  let maxRadius = 0.24;
  for (let r = -R; r <= R; r++) {
    for (let q = -R; q <= R; q++) {
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > R) continue;
      const id = idxOf(q, r);
      if (!frozen[id]) continue;
      const x = spacing * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r);
      const z = spacing * (1.5 * r);
      const dist = Math.hypot(x, z);
      if (dist > maxRadius) maxRadius = dist;
      const mass = iceMass[id];
      cells.push({
        q, r, x, z,
        stepBorn: born[id],
        thickness: Math.min(0.45, 0.14 + mass * 0.08 * (1 - dist / (R * spacing * 1.4))),
      });
    }
  }

  return {
    habitInfo,
    cells,
    diameterMm: Number((maxRadius * 0.88).toFixed(2)),
    massUg: Number((cells.length * (0.018 + supersat * 0.06)).toFixed(2)),
    cellCount: cells.length,
  };
}

// ─── Ice Cube Freezing, Optical Clarity & Archimedes Buoyancy ────────────────
export const TANK_LIQUIDS = {
  water:    { key: 'water',    name: 'Fresh Water (H₂O)',   density: 1.000, color: '#3b82f6', formulaTex: '\\mathrm{H_2O}' },
  seawater: { key: 'seawater', name: 'Ocean Seawater',      density: 1.028, color: '#2ea8c8', formulaTex: '\\mathrm{H_2O + NaCl}' },
  d2o:      { key: 'd2o',      name: 'Heavy Water (D₂O)',   density: 1.105, color: '#6ef3c4', formulaTex: '\\mathrm{D_2O}' },
  ethanol:  { key: 'ethanol',  name: 'Liquid Ethanol',      density: 0.789, color: '#b48eff', formulaTex: '\\mathrm{C_2H_5OH}' },
};

export function computeIceCubePhysics({
  polyId = 'Ih',
  freezeMode = 'directional', // 'allSides' | 'directional' | 'flash'
  freezeProgress = 100,
  liquidKey = 'water',
  tyndall = false,
} = {}) {
  const poly = POLYMORPH_BY_ID.get(polyId) || ICE_POLYMORPHS[0];
  const liquid = TANK_LIQUIDS[liquidKey] || TANK_LIQUIDS.water;

  const rhoIce = poly.density;
  const rhoLiq = liquid.density;
  const floats = rhoIce < rhoLiq;
  const submergedFraction = Math.min(1.0, rhoIce / rhoLiq);
  const volumeExpansionPct = ((rhoLiq / rhoIce) - 1) * 100;

  let clarityPct = 98;
  let bubbleCount = 8;
  if (freezeMode === 'allSides') {
    clarityPct = Math.max(24, Math.round(92 - freezeProgress * 0.62));
    bubbleCount = Math.round(12 + (freezeProgress / 100) * 58);
  } else if (freezeMode === 'flash') {
    clarityPct = 42;
    bubbleCount = 46;
  } else {
    // Directional top-down freezing pushes dissolved N2/O2 gases downward ahead of front!
    clarityPct = 97;
    bubbleCount = 4;
  }

  // Deterministic internal air bubbles / fractures
  const rng = mulberry32(bubbleCount * 31 + (freezeMode === 'allSides' ? 7 : 19));
  const bubbles = [];
  for (let i = 0; i < bubbleCount; i++) {
    if (freezeMode === 'allSides') {
      // Concentrated toward core along radial freezing needles
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const rad = Math.pow(rng(), 1.4) * 1.15;
      bubbles.push({
        pos: [rad * Math.sin(phi) * Math.cos(theta), rad * Math.cos(phi), rad * Math.sin(phi) * Math.sin(theta)],
        r: 0.035 + rng() * 0.055,
      });
    } else if (freezeMode === 'flash') {
      bubbles.push({
        pos: [(rng() - 0.5) * 2.4, (rng() - 0.5) * 2.4, (rng() - 0.5) * 2.4],
        r: 0.03 + rng() * 0.04,
      });
    } else {
      // Pushed to very bottom boundary edge
      bubbles.push({
        pos: [(rng() - 0.5) * 2.1, -1.2 + rng() * 0.25, (rng() - 0.5) * 2.1],
        r: 0.035 + rng() * 0.04,
      });
    }
  }

  return {
    poly,
    liquid,
    floats,
    submergedFraction,
    exposedFraction: 1 - submergedFraction,
    volumeExpansionPct,
    clarityPct,
    bubbles,
    tyndallActive: Boolean(tyndall),
  };
}
