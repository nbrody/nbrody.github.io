/**
 * Pure 3D molecular geometry builder & chemical property calculator
 * for amino acids (proteinogenic, modified, prebiotic, and synthetic).
 * No DOM or Three.js dependencies so it can be verified directly in Node.
 */

export const ELEMENT_INFO = {
  H:  { symbol: 'H',  name: 'Hydrogen',   mass: 1.008,   radius: 0.25, color: 0xe8eef8 },
  C:  { symbol: 'C',  name: 'Carbon',     mass: 12.011,  radius: 0.42, color: 0x4b5568 },
  N:  { symbol: 'N',  name: 'Nitrogen',   mass: 14.007,  radius: 0.40, color: 0x4d88ff },
  O:  { symbol: 'O',  name: 'Oxygen',     mass: 15.999,  radius: 0.39, color: 0xff5268 },
  S:  { symbol: 'S',  name: 'Sulfur',     mass: 32.06,   radius: 0.49, color: 0xf7cf46 },
  Se: { symbol: 'Se', name: 'Selenium',   mass: 78.971,  radius: 0.54, color: 0xff8c2e },
  Te: { symbol: 'Te', name: 'Tellurium',  mass: 127.60,  radius: 0.58, color: 0xd47a22 },
  P:  { symbol: 'P',  name: 'Phosphorus', mass: 30.974,  radius: 0.49, color: 0xff9b3d },
  F:  { symbol: 'F',  name: 'Fluorine',   mass: 18.998,  radius: 0.36, color: 0x6ef39e },
  Cl: { symbol: 'Cl', name: 'Chlorine',   mass: 35.45,   radius: 0.47, color: 0x3bd46b },
  Br: { symbol: 'Br', name: 'Bromine',    mass: 79.904,  radius: 0.52, color: 0xb5442e },
  I:  { symbol: 'I',  name: 'Iodine',     mass: 126.904, radius: 0.57, color: 0x9b4dff },
  B:  { symbol: 'B',  name: 'Boron',      mass: 10.81,   radius: 0.43, color: 0xf5a6b8 },
  Si: { symbol: 'Si', name: 'Silicon',    mass: 28.085,  radius: 0.50, color: 0xd4b48c },
};

const BOND_LENGTHS = {
  'C-C': 1.54, 'C=C': 1.34, 'C#C': 1.20,
  'C-N': 1.47, 'C=N': 1.29, 'C#N': 1.16,
  'C-O': 1.43, 'C=O': 1.22,
  'C-S': 1.82, 'S-S': 2.05, 'S=O': 1.48, 'S-O': 1.58,
  'C-Se': 1.96, 'C-Te': 2.15,
  'C-P': 1.84, 'P-O': 1.60, 'P=O': 1.48,
  'C-F': 1.35, 'C-Cl': 1.77, 'C-Br': 1.94, 'C-I': 2.14,
  'C-B': 1.56, 'B-O': 1.36, 'C-Si': 1.87,
  'N-N': 1.45, 'N=N': 1.23, 'N-O': 1.40, 'N=O': 1.22,
  'O-O': 1.48,
  'C-H': 1.09, 'N-H': 1.01, 'O-H': 0.96, 'S-H': 1.34, 'Se-H': 1.46, 'Te-H': 1.65,
  'Si-H': 1.48,
};

function getBondLength(elA, elB, order = 1) {
  const sym = order === 2 ? '=' : order === 3 ? '#' : '-';
  const k1 = `${elA}${sym}${elB}`;
  const k2 = `${elB}${sym}${elA}`;
  if (BOND_LENGTHS[k1]) return BOND_LENGTHS[k1];
  if (BOND_LENGTHS[k2]) return BOND_LENGTHS[k2];
  if (elA === 'H' || elB === 'H') return 1.05;
  return order === 2 ? 1.32 : order === 3 ? 1.18 : 1.50;
}

const TARGET_VALENCE = {
  H: 1, C: 4, N: 3, O: 2, S: 2, Se: 2, Te: 2, P: 3,
  F: 1, Cl: 1, Br: 1, I: 1, B: 3, Si: 4,
};

// Lightweight 3D vector math
const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vCross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vLen = (a) => Math.hypot(a[0], a[1], a[2]);
const vNorm = (a) => {
  const l = vLen(a);
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
};

function orthoBasis(u) {
  const un = vNorm(u);
  const ref = Math.abs(un[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
  const e1 = vNorm(vCross(ref, un));
  const e2 = vNorm(vCross(un, e1));
  return [e1, e2];
}

function rotateAroundAxis(vec, axis, angle) {
  const k = vNorm(axis);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const kDotV = vDot(k, vec);
  const kCrossV = vCross(k, vec);
  return [
    vec[0] * cos + kCrossV[0] * sin + k[0] * kDotV * (1 - cos),
    vec[1] * cos + kCrossV[1] * sin + k[1] * kDotV * (1 - cos),
    vec[2] * cos + kCrossV[2] * sin + k[2] * kDotV * (1 - cos),
  ];
}

const COS_TET = -1 / 3;
const SIN_TET = Math.sqrt(8) / 3;
const COS_HALF_TET = Math.sqrt(1 / 3);
const SIN_HALF_TET = Math.sqrt(2 / 3);

/**
 * MoleculeBuilder constructs a 3D molecular graph with realistic covalent
 * geometry, tracks explicit valences, and auto-caps remaining valences with H.
 */
class MoleculeBuilder {
  constructor() {
    this.atoms = [];
    this.bonds = [];
    this.adj = [];
  }

  addAtom(element, pos, maxValence = null) {
    const idx = this.atoms.length;
    this.atoms.push({
      element,
      pos: [pos[0], pos[1], pos[2]],
      maxValence: maxValence ?? TARGET_VALENCE[element] ?? 4,
      valenceUsed: 0,
      hyb: null,
    });
    this.adj.push([]);
    return idx;
  }

  addBond(a, b, order = 1) {
    if (a === b) return;
    this.bonds.push({ a, b, order });
    this.atoms[a].valenceUsed += order;
    this.atoms[b].valenceUsed += order;
    this.adj[a].push(b);
    this.adj[b].push(a);
  }

  neighborDirs(idx) {
    const p = this.atoms[idx].pos;
    return this.adj[idx].map((n) => vNorm(vSub(this.atoms[n].pos, p)));
  }

  /**
   * Compute a geometrically valid outgoing unit direction from `idx`
   * avoiding existing bonds, using sp3/sp2/sp hybridization rules.
   */
  nextDir(idx, { hyb = 'sp3', dihedral = Math.PI, refNormal = null } = {}) {
    const dirs = this.neighborDirs(idx);
    if (dirs.length === 0) return [0, 1, 0];

    if (hyb === 'sp') {
      return vScale(dirs[0], -1);
    }

    if (hyb === 'sp2') {
      if (dirs.length === 1) {
        const u = dirs[0];
        let n = refNormal ? vSub(refNormal, vScale(u, vDot(refNormal, u))) : null;
        if (!n || vLen(n) < 1e-4) n = orthoBasis(u)[1];
        else n = vNorm(n);
        const t = vNorm(vCross(n, u));
        const sign = Math.cos(dihedral) >= 0 ? 1 : -1;
        return vNorm(vAdd(vScale(u, -0.5), vScale(t, sign * Math.sqrt(3) / 2)));
      }
      if (dirs.length === 2) {
        const sum = vAdd(dirs[0], dirs[1]);
        return vLen(sum) > 1e-4 ? vNorm(vScale(sum, -1)) : orthoBasis(dirs[0])[0];
      }
      return orthoBasis(dirs[0])[0];
    }

    // sp3 tetrahedral
    if (dirs.length === 1) {
      const u = dirs[0];
      // Find grandparent direction if available so trans/gauche dihedral works predictably
      const parentIdx = this.adj[idx][0];
      const gpDirs = this.neighborDirs(parentIdx).filter((d) => vDot(d, vScale(u, -1)) < 0.99);
      let e1;
      if (gpDirs.length > 0) {
        const proj = vSub(gpDirs[0], vScale(u, vDot(gpDirs[0], u)));
        e1 = vLen(proj) > 1e-4 ? vNorm(proj) : orthoBasis(u)[0];
      } else {
        e1 = orthoBasis(u)[0];
      }
      const e2 = vNorm(vCross(u, e1));
      return vNorm(
        vAdd(
          vScale(u, COS_TET),
          vScale(vAdd(vScale(e1, Math.cos(dihedral)), vScale(e2, Math.sin(dihedral))), SIN_TET)
        )
      );
    }

    if (dirs.length === 2) {
      const bisector = vNorm(vAdd(dirs[0], dirs[1]));
      let planeNormal = vCross(dirs[0], dirs[1]);
      if (vLen(planeNormal) < 1e-4) planeNormal = orthoBasis(dirs[0])[0];
      else planeNormal = vNorm(planeNormal);
      const sign = Math.sin(dihedral) >= 0 ? 1 : -1;
      return vNorm(vAdd(vScale(bisector, -COS_HALF_TET), vScale(planeNormal, sign * SIN_HALF_TET)));
    }

    if (dirs.length === 3) {
      const sum = vAdd(vAdd(dirs[0], dirs[1]), dirs[2]);
      return vLen(sum) > 1e-4 ? vNorm(vScale(sum, -1)) : orthoBasis(dirs[0])[0];
    }

    return orthoBasis(dirs[0])[0];
  }

  /**
   * Place a bonded atom from `parentIdx` along `dir` (or computed `nextDir`).
   */
  attach(parentIdx, element, { order = 1, hyb = 'sp3', dihedral = Math.PI, dir = null, refNormal = null, maxValence = null, length = null } = {}) {
    const parentEl = this.atoms[parentIdx].element;
    const d = dir ? vNorm(dir) : this.nextDir(parentIdx, { hyb, dihedral, refNormal });
    const dist = length ?? getBondLength(parentEl, element, order);
    const pos = vAdd(this.atoms[parentIdx].pos, vScale(d, dist));
    const child = this.addAtom(element, pos, maxValence);
    this.atoms[child].hyb = hyb;
    this.addBond(parentIdx, child, order);
    return child;
  }

  /**
   * Attach a planar polygon ring starting from `anchorIdx` along `outDir`.
   * Returns `{ vertices, normal }` where vertices[0] is attached directly to anchorIdx.
   */
  attachRing(anchorIdx, elements, bondOrders, outDir, tiltNormal = [0, 0, 1], bondLen = 1.40) {
    const n = elements.length;
    const d0 = vNorm(outDir);
    const anchorEl = this.atoms[anchorIdx].element;
    const firstDist = getBondLength(anchorEl, elements[0], 1);
    const p0 = vAdd(this.atoms[anchorIdx].pos, vScale(d0, firstDist));

    let ringN = vSub(tiltNormal, vScale(d0, vDot(tiltNormal, d0)));
    if (vLen(ringN) < 1e-4) ringN = orthoBasis(d0)[1];
    else ringN = vNorm(ringN);

    const interiorAngle = ((n - 2) * Math.PI) / n;
    const halfInt = interiorAngle / 2;
    const tangent = vNorm(vCross(ringN, d0));

    // Place vertices[0]..vertices[n-1]
    const verts = [];
    verts.push(this.addAtom(elements[0], p0));
    this.atoms[verts[0]].hyb = 'sp2';
    this.addBond(anchorIdx, verts[0], 1);

    let currDir = vNorm(vAdd(vScale(d0, Math.cos(Math.PI / 2 - (Math.PI - interiorAngle) / 2)), vScale(tangent, Math.sin(Math.PI / 2 - (Math.PI - interiorAngle) / 2))));
    // Exact regular n-gon centered along d0:
    const circumR = bondLen / (2 * Math.sin(Math.PI / n));
    const center = vAdd(p0, vScale(d0, circumR));
    for (let i = 1; i < n; i++) {
      const theta = Math.PI + (2 * Math.PI * i) / n;
      const radial = vAdd(vScale(d0, Math.cos(theta)), vScale(tangent, Math.sin(theta)));
      const pos = vAdd(center, vScale(radial, circumR));
      const idx = this.addAtom(elements[i], pos);
      this.atoms[idx].hyb = 'sp2';
      verts.push(idx);
    }

    for (let i = 0; i < n; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % n];
      this.addBond(a, b, bondOrders[i] ?? 1);
    }
    return { vertices: verts, normal: ringN, center, tangent, d0 };
  }

  /**
   * Attach a carboxylic acid group `-C(=O)OH` at `carbonIdx` along `dir`.
   */
  attachCarboxyl(carbonIdx, dir) {
    const c = this.attach(carbonIdx, 'C', { dir, order: 1, hyb: 'sp2', maxValence: 4 });
    const basis = orthoBasis(dir);
    const refN = basis[1];
    const o1 = this.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0, refNormal: refN });
    const o2 = this.attach(c, 'O', { order: 1, hyb: 'sp2', dihedral: Math.PI, refNormal: refN });
    return { c, o1, o2 };
  }

  /**
   * Cap all remaining valences with Hydrogen atoms.
   */
  capHydrogens() {
    const count = this.atoms.length;
    for (let i = 0; i < count; i++) {
      const atom = this.atoms[i];
      if (atom.element === 'H') continue;
      let rem = atom.maxValence - atom.valenceUsed;
      if (rem <= 0) continue;
      const hyb = atom.hyb || (atom.maxValence === 4 && this.adj[i].length <= 3 && !this.hasDoubleBond(i) ? 'sp3' : 'sp2');
      let safety = 0;
      while (rem > 0 && safety < 6) {
        safety++;
        const dirs = this.neighborDirs(i);
        // Flip dihedral per hydrogen so H atoms spread properly
        const dihedral = dirs.length === 1 ? Math.PI / 3 : dirs.length === 2 ? Math.PI / 2 : 0;
        const d = this.nextDir(i, { hyb: this.hasDoubleBond(i) ? 'sp2' : hyb, dihedral });
        const dist = getBondLength(atom.element, 'H', 1);
        const hPos = vAdd(atom.pos, vScale(d, dist));
        const hIdx = this.addAtom('H', hPos, 1);
        this.addBond(i, hIdx, 1);
        rem--;
      }
    }
  }

  hasDoubleBond(idx) {
    return this.bonds.some((b) => (b.a === idx || b.b === idx) && b.order >= 2);
  }
}

// ─── Canonical L-tetrahedral basis at Cα ────────────────────────────────────
// Satisfies (uN x uC) · uR > 0 (exact L-isomer), all pairwise dots = -1/3.
const SQ2_3 = Math.sqrt(2 / 3);
const SQ1_3 = Math.sqrt(1 / 3);
const DIR_N = [-SQ2_3, 0, SQ1_3];
const DIR_C = [SQ2_3, 0, SQ1_3];
const DIR_R_L = [0, SQ2_3, -SQ1_3];
const DIR_H_L = [0, -SQ2_3, -SQ1_3];

// ─── Attach common functional terminal / substituent groups ───────────────────
function attachTerminalGroup(b, parentIdx, type, dir = null) {
  switch (type) {
    case 'Me':
      return b.attach(parentIdx, 'C', { dir });
    case 'Et': {
      const c1 = b.attach(parentIdx, 'C', { dir });
      return b.attach(c1, 'C', { dihedral: Math.PI });
    }
    case 'Pr': {
      const c1 = b.attach(parentIdx, 'C', { dir });
      const c2 = b.attach(c1, 'C', { dihedral: Math.PI });
      return b.attach(c2, 'C', { dihedral: Math.PI });
    }
    case 'Bu': {
      const c1 = b.attach(parentIdx, 'C', { dir });
      const c2 = b.attach(c1, 'C', { dihedral: Math.PI });
      const c3 = b.attach(c2, 'C', { dihedral: Math.PI });
      return b.attach(c3, 'C', { dihedral: Math.PI });
    }
    case 'OH':
      return b.attach(parentIdx, 'O', { dir });
    case 'OMe': {
      const o = b.attach(parentIdx, 'O', { dir });
      return b.attach(o, 'C', { dihedral: Math.PI });
    }
    case 'OEt': {
      const o = b.attach(parentIdx, 'O', { dir });
      const c1 = b.attach(o, 'C', { dihedral: Math.PI });
      return b.attach(c1, 'C', { dihedral: Math.PI });
    }
    case 'NH2':
      return b.attach(parentIdx, 'N', { dir });
    case 'NHMe': {
      const n = b.attach(parentIdx, 'N', { dir });
      return b.attach(n, 'C', { dihedral: Math.PI });
    }
    case 'NMe2': {
      const n = b.attach(parentIdx, 'N', { dir });
      b.attach(n, 'C', { dihedral: Math.PI / 3 });
      b.attach(n, 'C', { dihedral: -Math.PI / 3 });
      return n;
    }
    case 'F':
    case 'Cl':
    case 'Br':
    case 'I':
      return b.attach(parentIdx, type, { dir });
    case 'CF3': {
      const c = b.attach(parentIdx, 'C', { dir });
      b.attach(c, 'F', { dihedral: 0 });
      b.attach(c, 'F', { dihedral: (2 * Math.PI) / 3 });
      b.attach(c, 'F', { dihedral: -(2 * Math.PI) / 3 });
      return c;
    }
    case 'NO2': {
      const n = b.attach(parentIdx, 'N', { dir, hyb: 'sp2', maxValence: 4 });
      b.attach(n, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      b.attach(n, 'O', { order: 1, hyb: 'sp2', dihedral: Math.PI, maxValence: 1 });
      return n;
    }
    case 'CN': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp' });
      return b.attach(c, 'N', { order: 3, hyb: 'sp' });
    }
    case 'N3': {
      const n1 = b.attach(parentIdx, 'N', { dir, hyb: 'sp2', maxValence: 3 });
      const n2 = b.attach(n1, 'N', { order: 2, hyb: 'sp', maxValence: 4 });
      return b.attach(n2, 'N', { order: 2, hyb: 'sp', maxValence: 2 });
    }
    case 'Formyl': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      return b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
    }
    case 'Acetyl': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      return b.attach(c, 'C', { hyb: 'sp2', dihedral: Math.PI });
    }
    case 'Propionyl': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const c2 = b.attach(c, 'C', { hyb: 'sp2', dihedral: Math.PI });
      return b.attach(c2, 'C', { dihedral: Math.PI });
    }
    case 'Butyryl': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const c2 = b.attach(c, 'C', { hyb: 'sp2', dihedral: Math.PI });
      const c3 = b.attach(c2, 'C', { dihedral: Math.PI });
      return b.attach(c3, 'C', { dihedral: Math.PI });
    }
    case 'Crotonyl': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const c2 = b.attach(c, 'C', { hyb: 'sp2', dihedral: Math.PI });
      const c3 = b.attach(c2, 'C', { order: 2, hyb: 'sp2', dihedral: Math.PI });
      return b.attach(c3, 'C', { hyb: 'sp2', dihedral: Math.PI });
    }
    case 'Succinyl': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const c2 = b.attach(c, 'C', { hyb: 'sp2', dihedral: Math.PI });
      const c3 = b.attach(c2, 'C', { dihedral: Math.PI });
      const c4 = b.attach(c3, 'C', { hyb: 'sp2', dihedral: Math.PI });
      b.attach(c4, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      return b.attach(c4, 'O', { hyb: 'sp2', dihedral: Math.PI });
    }
    case 'Malonyl': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const c2 = b.attach(c, 'C', { hyb: 'sp2', dihedral: Math.PI });
      const c3 = b.attach(c2, 'C', { hyb: 'sp2', dihedral: Math.PI });
      b.attach(c3, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      return b.attach(c3, 'O', { hyb: 'sp2', dihedral: Math.PI });
    }
    case 'Glutaryl': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const c2 = b.attach(c, 'C', { hyb: 'sp2', dihedral: Math.PI });
      const c3 = b.attach(c2, 'C', { dihedral: Math.PI });
      const c4 = b.attach(c3, 'C', { dihedral: Math.PI });
      const c5 = b.attach(c4, 'C', { hyb: 'sp2', dihedral: Math.PI });
      b.attach(c5, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      return b.attach(c5, 'O', { hyb: 'sp2', dihedral: Math.PI });
    }
    case 'PO3H2': {
      const p = b.attach(parentIdx, 'P', { dir, hyb: 'sp3', maxValence: 5 });
      b.attach(p, 'O', { order: 2, dihedral: 0 });
      b.attach(p, 'O', { dihedral: (2 * Math.PI) / 3 });
      b.attach(p, 'O', { dihedral: -(2 * Math.PI) / 3 });
      return p;
    }
    case 'SO3H': {
      const s = b.attach(parentIdx, 'S', { dir, hyb: 'sp3', maxValence: 6 });
      b.attach(s, 'O', { order: 2, dihedral: 0 });
      b.attach(s, 'O', { order: 2, dihedral: (2 * Math.PI) / 3 });
      b.attach(s, 'O', { dihedral: -(2 * Math.PI) / 3 });
      return s;
    }
    case 'COOH': {
      const d = dir || b.nextDir(parentIdx, { hyb: 'sp3', dihedral: Math.PI });
      return b.attachCarboxyl(parentIdx, d).c;
    }
    case 'CONH2': {
      const c = b.attach(parentIdx, 'C', { dir, hyb: 'sp2' });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      return b.attach(c, 'N', { hyb: 'sp2', dihedral: Math.PI });
    }
    case 'Bn': {
      const c = b.attach(parentIdx, 'C', { dir });
      const out = b.nextDir(c, { dihedral: Math.PI });
      return b.attachRing(c, ['C', 'C', 'C', 'C', 'C', 'C'], [2, 1, 2, 1, 2, 1], out, [0, 0, 1], 1.40).vertices[0];
    }
    default:
      return null;
  }
}

// ─── Attach named side chains onto an anchor atom (`anchorIdx`) ──────────────
function attachSideChain(b, anchorIdx, sc, firstDir = null) {
  if (!sc || sc.kind === 'H') return;

  const startDir = firstDir || b.nextDir(anchorIdx, { hyb: 'sp3', dihedral: Math.PI });

  switch (sc.kind) {
    case 'alkyl': {
      // Straight chain of length n, optional terminal group or branch
      let cur = anchorIdx;
      for (let i = 0; i < sc.len; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      if (sc.term) attachTerminalGroup(b, cur, sc.term);
      break;
    }
    case 'val': {
      const cb = b.attach(anchorIdx, 'C', { dir: startDir });
      b.attach(cb, 'C', { dihedral: Math.PI });
      b.attach(cb, 'C', { dihedral: Math.PI / 3 });
      break;
    }
    case 'leu': {
      const cb = b.attach(anchorIdx, 'C', { dir: startDir });
      const cg = b.attach(cb, 'C', { dihedral: Math.PI });
      b.attach(cg, 'C', { dihedral: Math.PI });
      b.attach(cg, 'C', { dihedral: Math.PI / 3 });
      break;
    }
    case 'ile': {
      const cb = b.attach(anchorIdx, 'C', { dir: startDir });
      const cg1 = b.attach(cb, 'C', { dihedral: Math.PI });
      b.attach(cb, 'C', { dihedral: -Math.PI / 3 });
      b.attach(cg1, 'C', { dihedral: Math.PI });
      break;
    }
    case 'tBu': {
      const cb = b.attach(anchorIdx, 'C', { dir: startDir });
      b.attach(cb, 'C', { dihedral: Math.PI });
      b.attach(cb, 'C', { dihedral: Math.PI / 3 });
      b.attach(cb, 'C', { dihedral: -Math.PI / 3 });
      break;
    }
    case 'neopentyl': {
      const cb = b.attach(anchorIdx, 'C', { dir: startDir });
      const cg = b.attach(cb, 'C', { dihedral: Math.PI });
      b.attach(cg, 'C', { dihedral: Math.PI });
      b.attach(cg, 'C', { dihedral: Math.PI / 3 });
      b.attach(cg, 'C', { dihedral: -Math.PI / 3 });
      break;
    }
    case 'branched': {
      // Generalized branched alkyl: len carbons + methyls at specified 1-based positions
      let cur = anchorIdx;
      const nodes = [];
      for (let i = 0; i < sc.len; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
        nodes.push(cur);
      }
      if (sc.branches) {
        for (const br of sc.branches) {
          const host = nodes[br.at] ?? cur;
          attachTerminalGroup(b, host, br.group || 'Me');
        }
      }
      if (sc.term) attachTerminalGroup(b, cur, sc.term);
      break;
    }
    case 'unsaturated': {
      // Chain with C=C or C#C at `bondAt`
      let cur = anchorIdx;
      for (let i = 0; i < sc.len; i++) {
        const isSpec = i === sc.bondAt;
        const order = isSpec ? sc.order : 1;
        const hyb = order === 3 ? 'sp' : (isSpec || i === sc.bondAt + 1) ? 'sp2' : 'sp3';
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, order, hyb, dihedral: Math.PI });
      }
      if (sc.term) attachTerminalGroup(b, cur, sc.term);
      break;
    }
    case 'haloAlkyl': {
      let cur = anchorIdx;
      for (let i = 0; i < sc.len; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
        if (sc.halos && sc.halos[i]) {
          for (const h of sc.halos[i]) b.attach(cur, h, { dihedral: Math.PI / 3 });
        }
      }
      if (sc.term) {
        for (const h of sc.term) b.attach(cur, h, { dihedral: Math.PI / 3 });
      }
      break;
    }
    case 'hydroxy': {
      // Ser, Thr, Homoserine, Hydroxyvaline, etc.
      let cur = anchorIdx;
      const nodes = [];
      for (let i = 0; i < sc.len; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
        nodes.push(cur);
      }
      const ohHost = nodes[sc.ohAt ?? (nodes.length - 1)];
      const o = b.attach(ohHost, 'O', { dihedral: sc.ohDihedral ?? Math.PI / 3 });
      if (sc.oCap) attachTerminalGroup(b, o, sc.oCap);
      if (sc.extra) {
        for (const ex of sc.extra) attachTerminalGroup(b, nodes[ex.at] ?? ohHost, ex.group);
      }
      break;
    }
    case 'chalcogen': {
      // Cys, Sec, Tellurocysteine, Met, SeMet, TeMet, Ethionine, Homocysteine, Sulfoxide, Sulfone, Cysteic, Penicillamine
      let cur = anchorIdx;
      for (let i = 0; i < sc.preC; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
        if (sc.betaMe && i === 0) {
          b.attach(cur, 'C', { dihedral: Math.PI / 3 });
          if (sc.betaMe >= 2) b.attach(cur, 'C', { dihedral: -Math.PI / 3 });
        }
      }
      const el = sc.el || 'S';
      const maxVal = sc.ox === 2 ? 6 : sc.ox === 1 ? 4 : sc.acid ? 6 : 2;
      const ch = b.attach(cur, el, { dihedral: Math.PI, maxValence: maxVal });
      if (sc.ox >= 1) b.attach(ch, 'O', { order: 2, dihedral: Math.PI / 3 });
      if (sc.ox >= 2) b.attach(ch, 'O', { order: 2, dihedral: -Math.PI / 3 });
      if (sc.acid) {
        b.attach(ch, 'O', { order: 2, dihedral: Math.PI / 3 });
        b.attach(ch, 'O', { order: 2, dihedral: -Math.PI / 3 });
        b.attach(ch, 'O', { dihedral: Math.PI });
      } else if (sc.postC > 0) {
        let post = ch;
        for (let j = 0; j < sc.postC; j++) {
          post = b.attach(post, 'C', { dihedral: Math.PI });
        }
        if (sc.postTerm) attachTerminalGroup(b, post, sc.postTerm);
      } else if (sc.sCap) {
        attachTerminalGroup(b, ch, sc.sCap);
      }
      break;
    }
    case 'cystine': {
      // Disulfide dimer simplified representation: -CH2-S-S-CH2-CH(NH2)COOH
      const cb = b.attach(anchorIdx, 'C', { dir: startDir });
      const s1 = b.attach(cb, 'S', { dihedral: Math.PI });
      const s2 = b.attach(s1, 'S', { dihedral: Math.PI / 2 });
      const cb2 = b.attach(s2, 'C', { dihedral: Math.PI / 2 });
      const ca2 = b.attach(cb2, 'C', { dihedral: Math.PI });
      b.attach(ca2, 'N', { dihedral: Math.PI / 3 });
      const dC = b.nextDir(ca2, { dihedral: -Math.PI / 3 });
      b.attachCarboxyl(ca2, dC);
      break;
    }
    case 'acidic': {
      // Asp, Glu, Aad, Gla, b-OH-Asp, etc.
      let cur = anchorIdx;
      const nodes = [];
      for (let i = 0; i < sc.len; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
        nodes.push(cur);
      }
      if (sc.ohAt !== undefined) b.attach(nodes[sc.ohAt], 'O', { dihedral: Math.PI / 3 });
      if (sc.extraCoohAt !== undefined) {
        const d2 = b.nextDir(nodes[sc.extraCoohAt], { dihedral: Math.PI / 3 });
        b.attachCarboxyl(nodes[sc.extraCoohAt], d2);
      }
      const d = b.nextDir(cur, { hyb: 'sp3', dihedral: Math.PI });
      b.attachCarboxyl(cur, d);
      break;
    }
    case 'amide': {
      // Asn, Gln, Theanine, Homoglutamine, N-methyl-Asn
      let cur = anchorIdx;
      for (let i = 0; i < sc.len; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const c = b.attach(cur, 'C', { hyb: 'sp2', dihedral: Math.PI });
      b.attach(c, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const n = b.attach(c, 'N', { hyb: 'sp2', dihedral: Math.PI });
      if (sc.nSub) attachTerminalGroup(b, n, sc.nSub);
      break;
    }
    case 'basic': {
      // Dap, Dab, Orn, Lys, Homolysine, 5-OH-Lys, AcLys, MeLys, Me2Lys, Me3Lys, Thialysine
      let cur = anchorIdx;
      const nodes = [];
      for (let i = 0; i < sc.len; i++) {
        const el = sc.sAt === i ? 'S' : sc.oAt === i ? 'O' : 'C';
        cur = b.attach(cur, el, { dir: i === 0 ? startDir : null, dihedral: Math.PI });
        nodes.push(cur);
      }
      if (sc.ohAt !== undefined && nodes[sc.ohAt] !== undefined) {
        b.attach(nodes[sc.ohAt], 'O', { dihedral: Math.PI / 3 });
      }
      const n = b.attach(cur, 'N', { dihedral: Math.PI, maxValence: sc.quat ? 4 : 3 });
      if (sc.mods) {
        for (let m = 0; m < sc.mods.length; m++) {
          attachTerminalGroup(b, n, sc.mods[m]);
        }
      }
      break;
    }
    case 'guanidino': {
      // Arg, Homoarginine, Norarginine, Canavanine (O at delta), ADMA, SDMA
      let cur = anchorIdx;
      for (let i = 0; i < sc.len; i++) {
        const el = sc.oAt === i ? 'O' : 'C';
        cur = b.attach(cur, el, { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const ne = b.attach(cur, 'N', { hyb: 'sp2', dihedral: Math.PI });
      const cz = b.attach(ne, 'C', { hyb: 'sp2', dihedral: Math.PI });
      const nh1 = b.attach(cz, 'N', { order: 2, hyb: 'sp2', dihedral: 0 });
      const nh2 = b.attach(cz, 'N', { order: 1, hyb: 'sp2', dihedral: Math.PI });
      if (sc.adma) {
        b.attach(nh2, 'C', { dihedral: 0 });
        b.attach(nh2, 'C', { dihedral: Math.PI });
      } else if (sc.sdma) {
        b.attach(nh1, 'C', { dihedral: 0 });
        b.attach(nh2, 'C', { dihedral: Math.PI });
      } else if (sc.nMe) {
        b.attach(nh2, 'C', { dihedral: 0 });
      }
      break;
    }
    case 'urea': {
      // Citrulline, Homocitrulline
      let cur = anchorIdx;
      for (let i = 0; i < sc.len; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const ne = b.attach(cur, 'N', { hyb: 'sp2', dihedral: Math.PI });
      const cz = b.attach(ne, 'C', { hyb: 'sp2', dihedral: Math.PI });
      b.attach(cz, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      b.attach(cz, 'N', { order: 1, hyb: 'sp2', dihedral: Math.PI });
      break;
    }
    case 'phenyl': {
      // Phe, Tyr, DOPA, Phg, HomoPhe, halogenated Phe/Tyr, nitroTyr, sulfotyrosine, phosphotyrosine, T3, T4
      let cur = anchorIdx;
      const linkers = sc.linkers ?? 1;
      for (let i = 0; i < linkers; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const outDir = linkers === 0 ? startDir : b.nextDir(cur, { dihedral: Math.PI });
      const ring = b.attachRing(cur, ['C', 'C', 'C', 'C', 'C', 'C'], [2, 1, 2, 1, 2, 1], outDir, [0, 0, 1], 1.40);
      if (sc.subs) {
        // subs: array of { pos: 1..5 (2=ortho,3=meta,4=para,5=meta',6=ortho'), group: 'OH'|'F'|'Cl'|'Br'|'I'|'NO2'|'NH2'|'OMe'|'Me'|'CF3'|'CN'|'N3'|'PO3H2'|'SO3H' }
        for (const sub of sc.subs) {
          const vIdx = ring.vertices[sub.pos];
          const out = vNorm(vSub(b.atoms[vIdx].pos, ring.center));
          attachTerminalGroup(b, vIdx, sub.group, out);
        }
      }
      if (sc.diphenylEther) {
        // Thyroxine / T3 outer phenoxy ring at para (pos 3)
        const para = ring.vertices[3];
        const out = vNorm(vSub(b.atoms[para].pos, ring.center));
        const etherO = b.attach(para, 'O', { dir: out, hyb: 'sp2' });
        const out2 = b.nextDir(etherO, { hyb: 'sp2', dihedral: Math.PI });
        const ring2 = b.attachRing(etherO, ['C', 'C', 'C', 'C', 'C', 'C'], [2, 1, 2, 1, 2, 1], out2, [0, 1, 0.3], 1.40);
        // 4'-OH
        const p2 = ring2.vertices[3];
        attachTerminalGroup(b, p2, 'OH', vNorm(vSub(b.atoms[p2].pos, ring2.center)));
        for (const pos2 of (sc.outerIodines || [])) {
          const iv = ring2.vertices[pos2];
          attachTerminalGroup(b, iv, 'I', vNorm(vSub(b.atoms[iv].pos, ring2.center)));
        }
      }
      if (sc.biphenyl) {
        const para = ring.vertices[3];
        const out = vNorm(vSub(b.atoms[para].pos, ring.center));
        const ring2 = b.attachRing(para, ['C', 'C', 'C', 'C', 'C', 'C'], [2, 1, 2, 1, 2, 1], out, [0, 0.5, 1], 1.40);
        if (sc.biphenylSub) {
          const p2 = ring2.vertices[3];
          attachTerminalGroup(b, p2, sc.biphenylSub, vNorm(vSub(b.atoms[p2].pos, ring2.center)));
        }
      }
      break;
    }
    case 'naphthyl': {
      let cur = anchorIdx;
      const linkers = sc.linkers ?? 1;
      for (let i = 0; i < linkers; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const outDir = b.nextDir(cur, { dihedral: Math.PI });
      const ring1 = b.attachRing(cur, ['C', 'C', 'C', 'C', 'C', 'C'], [2, 1, 2, 1, 2, 1], outDir, [0, 0, 1], 1.40);
      // Fuse second 6-ring across vertices[2] and vertices[3] (2-naphthyl) or [1] and [2] (1-naphthyl)
      const iA = sc.pos1 ? 1 : 2;
      const iB = sc.pos1 ? 2 : 3;
      const vA = ring1.vertices[iA];
      const vB = ring1.vertices[iB];
      const edgeMid = vScale(vAdd(b.atoms[vA].pos, b.atoms[vB].pos), 0.5);
      const outFuse = vNorm(vSub(edgeMid, ring1.center));
      const edgeVec = vNorm(vSub(b.atoms[vB].pos, b.atoms[vA].pos));
      const len = 1.40;
      const pC = vAdd(b.atoms[vB].pos, vAdd(vScale(outFuse, len * Math.sqrt(3) / 2), vScale(edgeVec, len * 0.5)));
      const pD = vAdd(pC, vScale(outFuse, len));
      const pF = vAdd(b.atoms[vA].pos, vAdd(vScale(outFuse, len * Math.sqrt(3) / 2), vScale(edgeVec, -len * 0.5)));
      const pE = vAdd(pF, vScale(outFuse, len));
      const cC = b.addAtom('C', pC); b.atoms[cC].hyb = 'sp2';
      const cD = b.addAtom('C', pD); b.atoms[cD].hyb = 'sp2';
      const cE = b.addAtom('C', pE); b.atoms[cE].hyb = 'sp2';
      const cF = b.addAtom('C', pF); b.atoms[cF].hyb = 'sp2';
      b.addBond(vB, cC, 1);
      b.addBond(cC, cD, 2);
      b.addBond(cD, cE, 1);
      b.addBond(cE, cF, 2);
      b.addBond(cF, vA, 1);
      break;
    }
    case 'indole': {
      // Trp, 5-HTP, 5-F-Trp, 6-Cl-Trp, etc.
      let cur = anchorIdx;
      const linkers = sc.linkers ?? 1;
      for (let i = 0; i < linkers; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const outDir = b.nextDir(cur, { dihedral: Math.PI });
      // 5-membered pyrrole ring attached at C3 (vertex 0): [C3, C2, N1, C7a, C3a]
      const pyr = b.attachRing(cur, ['C', 'C', 'N', 'C', 'C'], [2, 1, 1, 2, 1], outDir, [0, 0, 1], 1.39);
      // Fuse benzene ring across edge C7a (v3) -> C3a (v4)
      const v3a = pyr.vertices[4];
      const v7a = pyr.vertices[3];
      const mid = vScale(vAdd(b.atoms[v3a].pos, b.atoms[v7a].pos), 0.5);
      const outFuse = vNorm(vSub(mid, pyr.center));
      const fuseEdge = vNorm(vSub(b.atoms[v7a].pos, b.atoms[v3a].pos));
      const bl = 1.40;
      const c4 = b.addAtom('C', vAdd(b.atoms[v3a].pos, vAdd(vScale(outFuse, bl * Math.sqrt(3) / 2), vScale(fuseEdge, -bl * 0.5))));
      const c5 = b.addAtom('C', vAdd(b.atoms[c4].pos, vScale(outFuse, bl)));
      const c7 = b.addAtom('C', vAdd(b.atoms[v7a].pos, vAdd(vScale(outFuse, bl * Math.sqrt(3) / 2), vScale(fuseEdge, bl * 0.5))));
      const c6 = b.addAtom('C', vAdd(b.atoms[c7].pos, vScale(outFuse, bl)));
      [c4, c5, c6, c7].forEach((ci) => { b.atoms[ci].hyb = 'sp2'; });
      b.addBond(v3a, c4, 1);
      b.addBond(c4, c5, 2);
      b.addBond(c5, c6, 1);
      b.addBond(c6, c7, 2);
      b.addBond(c7, v7a, 1);
      const benCenter = vScale(vAdd(vAdd(b.atoms[v3a].pos, b.atoms[c5].pos), vAdd(b.atoms[v7a].pos, b.atoms[c6].pos)), 0.25);
      if (sc.subs) {
        const map = { 2: pyr.vertices[1], 4: c4, 5: c5, 6: c6, 7: c7 };
        for (const sub of sc.subs) {
          const target = map[sub.pos];
          if (target !== undefined) {
            const refC = sub.pos === 2 ? pyr.center : benCenter;
            attachTerminalGroup(b, target, sub.group, vNorm(vSub(b.atoms[target].pos, refC)));
          }
        }
      }
      if (sc.nMe) {
        attachTerminalGroup(b, pyr.vertices[2], 'Me', vNorm(vSub(b.atoms[pyr.vertices[2]].pos, pyr.center)));
      }
      break;
    }
    case 'heterocycle5': {
      // Imidazole (His), Thiazole, Thiophene, Furan, Pyrazole, Isoxazole
      let cur = anchorIdx;
      const linkers = sc.linkers ?? 1;
      for (let i = 0; i < linkers; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const outDir = b.nextDir(cur, { dihedral: Math.PI });
      const ring = b.attachRing(cur, sc.elements, sc.orders, outDir, [0, 0, 1], 1.38);
      if (sc.subs) {
        for (const sub of sc.subs) {
          const target = ring.vertices[sub.pos];
          attachTerminalGroup(b, target, sub.group, vNorm(vSub(b.atoms[target].pos, ring.center)));
        }
      }
      break;
    }
    case 'heterocycle6': {
      // Pyridine, Pyrimidine, Pyridone (Mimosine)
      let cur = anchorIdx;
      const linkers = sc.linkers ?? 1;
      for (let i = 0; i < linkers; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const outDir = b.nextDir(cur, { dihedral: Math.PI });
      const ring = b.attachRing(cur, sc.elements, sc.orders, outDir, [0, 0, 1], 1.39);
      if (sc.subs) {
        for (const sub of sc.subs) {
          const target = ring.vertices[sub.pos];
          attachTerminalGroup(b, target, sub.group, vNorm(vSub(b.atoms[target].pos, ring.center)));
        }
      }
      break;
    }
    case 'alicyclic': {
      // Cyclopropyl, cyclobutyl, cyclopentyl, cyclohexyl + optional methylenes
      let cur = anchorIdx;
      const linkers = sc.linkers ?? 1;
      for (let i = 0; i < linkers; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const outDir = linkers === 0 ? startDir : b.nextDir(cur, { dihedral: Math.PI });
      const elems = Array(sc.ringSize).fill('C');
      const orders = Array(sc.ringSize).fill(1);
      const ring = b.attachRing(cur, elems, orders, outDir, [0, 0.35, 1], 1.52);
      ring.vertices.forEach((v) => { b.atoms[v].hyb = 'sp3'; });
      if (sc.subs) {
        for (const sub of sc.subs) {
          const target = ring.vertices[sub.pos];
          attachTerminalGroup(b, target, sub.group, vNorm(vSub(b.atoms[target].pos, ring.center)));
        }
      }
      break;
    }
    case 'pyrrolysine': {
      // 4-carbon lysine chain -> Nε -> C(=O) -> 4-methyl-1-pyrroline-5-yl (C12H21N3O3)
      let cur = anchorIdx;
      for (let i = 0; i < 4; i++) {
        cur = b.attach(cur, 'C', { dir: i === 0 ? startDir : null, dihedral: Math.PI });
      }
      const ne = b.attach(cur, 'N', { hyb: 'sp2', dihedral: Math.PI });
      const co = b.attach(ne, 'C', { hyb: 'sp2', dihedral: Math.PI });
      b.attach(co, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const outDir = b.nextDir(co, { hyb: 'sp2', dihedral: Math.PI });
      // Pyrroline ring: v0=C5(sp3), v1=N1(sp2), v2=C2(sp2), v3=C3(sp3), v4=C4(sp3)
      const ring = b.attachRing(co, ['C', 'N', 'C', 'C', 'C'], [1, 2, 1, 1, 1], outDir, [0, 0, 1], 1.46);
      b.atoms[ring.vertices[0]].hyb = 'sp3';
      b.atoms[ring.vertices[1]].hyb = 'sp2';
      b.atoms[ring.vertices[2]].hyb = 'sp2';
      b.atoms[ring.vertices[3]].hyb = 'sp3';
      b.atoms[ring.vertices[4]].hyb = 'sp3';
      // 4-methyl substituent at v4
      const v4 = ring.vertices[4];
      b.attach(v4, 'C', { dir: vNorm(vSub(b.atoms[v4].pos, ring.center)) });
      break;
    }
    case 'kynurenine': {
      // -CH2-C(=O)-(o-aminophenyl)
      const cb = b.attach(anchorIdx, 'C', { dir: startDir });
      const cg = b.attach(cb, 'C', { hyb: 'sp2', dihedral: Math.PI });
      b.attach(cg, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      const out = b.nextDir(cg, { hyb: 'sp2', dihedral: Math.PI });
      const ring = b.attachRing(cg, ['C', 'C', 'C', 'C', 'C', 'C'], [2, 1, 2, 1, 2, 1], out, [0, 0, 1], 1.40);
      const ortho = ring.vertices[1];
      attachTerminalGroup(b, ortho, 'NH2', vNorm(vSub(b.atoms[ortho].pos, ring.center)));
      break;
    }
    case 'levulinic': {
      // 5-Aminolevulinic acid side chain (Wait: backbone handles delta-amino; kept for keto-acids)
      const cb = b.attach(anchorIdx, 'C', { dir: startDir });
      const cg = b.attach(cb, 'C', { hyb: 'sp2', dihedral: Math.PI });
      b.attach(cg, 'O', { order: 2, hyb: 'sp2', dihedral: 0 });
      b.attach(cg, 'C', { hyb: 'sp2', dihedral: Math.PI });
      break;
    }
    default:
      break;
  }
}

/**
 * Build a complete 3D molecular structure (atoms, bonds, Hill formula, MW)
 * from an amino acid's structural spec.
 */
export function buildMolecule3D(aa) {
  const b = new MoleculeBuilder();
  const bb = aa.backbone || { type: 'alpha', stereo: 'L' };
  const sc = aa.sideChain || { kind: 'H' };

  if (bb.type === 'cyclicImino') {
    // 4 (azetidine), 5 (proline), or 6 (pipecolic) membered ring
    const ringSize = bb.ringSize || 5;
    const elems = ['N', ...Array(ringSize - 1).fill('C')];
    if (bb.sAt) elems[bb.sAt] = 'S';
    const orders = Array(ringSize).fill(1);
    const r = ringSize === 4 ? 1.08 : ringSize === 5 ? 1.28 : 1.46;
    const verts = [];
    for (let i = 0; i < ringSize; i++) {
      const a = (2 * Math.PI * i) / ringSize - Math.PI / 2;
      const pucker = (i % 2 === 0 ? 0.14 : -0.14);
      const idx = b.addAtom(elems[i], [r * Math.cos(a), r * Math.sin(a), pucker]);
      b.atoms[idx].hyb = 'sp3';
      verts.push(idx);
    }
    for (let i = 0; i < ringSize; i++) {
      b.addBond(verts[i], verts[(i + 1) % ringSize], 1);
    }
    // Carboxyl at Cα (verts[1])
    const ca = verts[1];
    const dCa = b.nextDir(ca, { dihedral: Math.PI / 3 });
    b.attachCarboxyl(ca, dCa);
    if (bb.nSub) attachTerminalGroup(b, verts[0], bb.nSub);
    if (bb.ringSubs) {
      for (const rs of bb.ringSubs) {
        const target = verts[rs.pos];
        if (target !== undefined) attachTerminalGroup(b, target, rs.group);
      }
    }
    if (bb.alphaSub) attachTerminalGroup(b, ca, bb.alphaSub);
  } else if (bb.type === 'aromaticBackbone') {
    // PABA (4-aminobenzoic) or Anthranilic (2-aminobenzoic)
    const c1 = b.addAtom('C', [0, 0, 0]);
    b.atoms[c1].hyb = 'sp2';
    const ring = b.attachRing(c1, ['C', 'C', 'C', 'C', 'C', 'C'], [2, 1, 2, 1, 2, 1], [1, 0, 0], [0, 0, 1], 1.40);
    // Wait: attachRing created a bond from c1 to ring.vertices[0]; instead for PABA put carboxyl on c1?
    // Cleanest: make c1 the carboxyl carbon!
    b.atoms[c1].maxValence = 4;
    b.attach(c1, 'O', { order: 2, hyb: 'sp2', dir: [-0.5, 0.866, 0] });
    b.attach(c1, 'O', { order: 1, hyb: 'sp2', dir: [-0.5, -0.866, 0] });
    const aminoPos = bb.ortho ? 1 : 3; // ortho = anthranilic, para = PABA
    const target = ring.vertices[aminoPos];
    const nIdx = b.attach(target, 'N', { dir: vNorm(vSub(b.atoms[target].pos, ring.center)) });
    if (bb.nSub) attachTerminalGroup(b, nIdx, bb.nSub);
  } else if (bb.type === 'omega') {
    // β, γ, δ, ε, ..., ω-amino acids: H2N-(CH2)_n-COOH
    const chainLen = bb.chainLen || 3; // number of carbons excluding carboxyl C (2=beta-Ala, 3=GABA, 4=delta-Ava, 5=eps-Acp)
    let cur = b.addAtom('C', [0, 0, 0]);
    const nodes = [cur];
    for (let i = 1; i < chainLen; i++) {
      cur = b.attach(cur, 'C', { dir: i === 1 ? [1, 0.3, 0] : null, dihedral: Math.PI });
      nodes.push(cur);
    }
    // Amino at nodes[0], carboxyl at nodes[last]
    const nIdx = b.attach(nodes[0], 'N', { dir: [-0.8, 0.5, 0] });
    if (bb.nSub) attachTerminalGroup(b, nIdx, bb.nSub);
    const cDir = b.nextDir(cur, { dihedral: Math.PI });
    b.attachCarboxyl(cur, cDir);
    if (bb.ketoAt !== undefined) {
      b.attach(nodes[bb.ketoAt], 'O', { order: 2, dihedral: Math.PI / 3 });
    }
    if (bb.ohAt !== undefined) {
      b.attach(nodes[bb.ohAt], 'O', { dihedral: Math.PI / 3 });
    }
    if (bb.sideChainAt !== undefined && sc.kind !== 'H') {
      attachSideChain(b, nodes[bb.sideChainAt], sc);
    } else if (sc.kind !== 'H') {
      attachSideChain(b, nodes[0], sc);
    }
  } else if (bb.type === 'beta') {
    // β³- or β²-amino acid: H2N-Cβ(R1)-Cα(R2)-COOH
    const cb = b.addAtom('C', [-0.75, 0, 0]);
    const ca = b.attach(cb, 'C', { dir: [1, 0, 0] });
    const nIdx = b.attach(cb, 'N', { dir: [-0.6, -0.5, 0.5] });
    if (bb.nSub) attachTerminalGroup(b, nIdx, bb.nSub);
    b.attachCarboxyl(ca, [0.7, -0.45, 0.5]);
    const scHost = bb.beta2 ? ca : cb;
    if (sc.kind !== 'H') {
      attachSideChain(b, scHost, sc, [0, 0.85, -0.4]);
    }
  } else {
    // Standard α-amino acid (L, D, achiral, or α,α-disubstituted)
    const isD = bb.stereo === 'D';
    const ca = b.addAtom('C', [0, 0, 0]);
    const nIdx = b.attach(ca, 'N', { dir: DIR_N });
    if (bb.nSub) {
      if (bb.nSub === 'Me2') {
        b.attach(nIdx, 'C', { dihedral: Math.PI / 3 });
        b.attach(nIdx, 'C', { dihedral: -Math.PI / 3 });
      } else {
        attachTerminalGroup(b, nIdx, bb.nSub);
      }
    }
    b.attachCarboxyl(ca, DIR_C);

    const dirR = isD ? DIR_H_L : DIR_R_L;
    const dirSecond = isD ? DIR_R_L : DIR_H_L;

    if (sc.kind !== 'H') {
      attachSideChain(b, ca, sc, dirR);
    }

    if (bb.alphaSub) {
      if (bb.alphaSub.startsWith('cyclo')) {
        // α,α-cycloalkyl amino acid (e.g. cycloleucine, ACC): spiro ring at Cα
        const rSize = Number(bb.alphaSub.slice(5)) || 5;
        const c1 = b.attach(ca, 'C', { dir: dirR });
        let cur = c1;
        for (let k = 1; k < rSize - 1; k++) {
          cur = b.attach(cur, 'C', { dihedral: 0.4 });
        }
        b.addBond(cur, ca, 1);
      } else {
        attachTerminalGroup(b, ca, bb.alphaSub, dirSecond);
      }
    }
  }

  b.capHydrogens();

  // Compute centroid & center coordinates
  let cx = 0, cy = 0, cz = 0;
  for (const a of b.atoms) {
    cx += a.pos[0]; cy += a.pos[1]; cz += a.pos[2];
  }
  const nAtoms = b.atoms.length || 1;
  cx /= nAtoms; cy /= nAtoms; cz /= nAtoms;
  for (const a of b.atoms) {
    a.pos[0] -= cx;
    a.pos[1] -= cy;
    a.pos[2] -= cz;
  }

  // Compute Hill-system molecular formula and exact molecular weight
  const counts = {};
  let mw = 0;
  let heavyAtoms = 0;
  for (const a of b.atoms) {
    counts[a.element] = (counts[a.element] || 0) + 1;
    mw += ELEMENT_INFO[a.element]?.mass ?? 12.011;
    if (a.element !== 'H') heavyAtoms++;
  }

  const parts = [];
  if (counts.C) parts.push(counts.C === 1 ? 'C' : `C${counts.C}`);
  if (counts.H) parts.push(counts.H === 1 ? 'H' : `H${counts.H}`);
  Object.keys(counts)
    .filter((el) => el !== 'C' && el !== 'H')
    .sort()
    .forEach((el) => {
      parts.push(counts[el] === 1 ? el : `${el}${counts[el]}`);
    });

  return {
    atoms: b.atoms.map((a) => ({ element: a.element, pos: a.pos })),
    bonds: b.bonds,
    formula: parts.join(''),
    mw: Number(mw.toFixed(2)),
    heavyAtoms,
    counts,
  };
}
