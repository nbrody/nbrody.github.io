import { ELEMENT_BY_SYMBOL } from '../../../shared/elementsData.js';

/**
 * Pure 3D Molecule Builder engine:
 * Graph editing, VSEPR placement, 14 functional group stamps, peptide condensation,
 * 24 preset molecules, partial charges, dipole moment, Lipinski descriptors,
 * measurement tools, and XYZ export.
 */

const DEFAULT_BOND_LEN = {
  'C-C': 1.54, 'C=C': 1.34, 'C#C': 1.20,
  'C-N': 1.47, 'C=N': 1.29, 'C#N': 1.16,
  'C-O': 1.43, 'C=O': 1.22,
  'C-S': 1.82, 'C-Se': 1.96, 'C-P': 1.84,
  'C-F': 1.35, 'C-Cl': 1.77, 'C-Br': 1.94, 'C-I': 2.14,
  'O-H': 0.96, 'N-H': 1.01, 'C-H': 1.09, 'S-H': 1.34, 'Se-H': 1.46,
  'S=O': 1.48, 'S-O': 1.58, 'P=O': 1.48, 'P-O': 1.60,
};

export function targetBondLength(elA, elB, order = 1) {
  const sym = order === 2 ? '=' : order === 3 ? '#' : '-';
  const k1 = `${elA}${sym}${elB}`;
  const k2 = `${elB}${sym}${elA}`;
  if (DEFAULT_BOND_LEN[k1]) return DEFAULT_BOND_LEN[k1];
  if (DEFAULT_BOND_LEN[k2]) return DEFAULT_BOND_LEN[k2];
  const rA = ELEMENT_BY_SYMBOL.get(elA)?.radius ?? 0.76;
  const rB = ELEMENT_BY_SYMBOL.get(elB)?.radius ?? 0.76;
  const scale = order === 2 ? 0.87 : order === 3 ? 0.78 : 1.0;
  return Number(((rA + rB) * scale).toFixed(3));
}

export function getMaxValence(element, g = null, atomId = null) {
  // Support hypervalent S (4/6) and P (5) when double-bonded to O
  if (g && atomId != null && (element === 'S' || element === 'P')) {
    const hasOxo = g.bonds.some((b) => (b.a === atomId || b.b === atomId) && b.order === 2);
    if (hasOxo) return element === 'S' ? 6 : 5;
  }
  const el = ELEMENT_BY_SYMBOL.get(element);
  return el ? el.valence : 4;
}

export function createMoleculeGraph() {
  return { nextId: 1, atoms: [], bonds: [] };
}

export function cloneGraph(g) {
  return {
    nextId: g.nextId,
    atoms: g.atoms.map((a) => ({ id: a.id, element: a.element, pos: [...a.pos] })),
    bonds: g.bonds.map((b) => ({ a: b.a, b: b.b, order: b.order })),
  };
}

export function addAtom(g, element, pos = [0, 0, 0]) {
  const id = g.nextId++;
  g.atoms.push({ id, element, pos: [pos[0], pos[1], pos[2]] });
  return id;
}

function getNeighborDirs(g, atomId) {
  const host = g.atoms.find((a) => a.id === atomId);
  if (!host) return [];
  const dirs = [];
  for (const b of g.bonds) {
    const otherId = b.a === atomId ? b.b : b.b === atomId ? b.a : null;
    if (otherId == null) continue;
    const o = g.atoms.find((a) => a.id === otherId);
    if (!o) continue;
    const dx = o.pos[0] - host.pos[0];
    const dy = o.pos[1] - host.pos[1];
    const dz = o.pos[2] - host.pos[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    dirs.push([dx / l, dy / l, dz / l]);
  }
  return dirs;
}

function nextVseprDir(g, parentId, idxOffset = 0) {
  const dirs = getNeighborDirs(g, parentId);
  if (dirs.length === 0) return [1, 0.25, 0.15];
  if (dirs.length === 1) {
    const u = dirs[0];
    const ref = Math.abs(u[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    let e1 = [ref[1] * u[2] - ref[2] * u[1], ref[2] * u[0] - ref[0] * u[2], ref[0] * u[1] - ref[1] * u[0]];
    const l1 = Math.hypot(...e1) || 1;
    e1 = e1.map((v) => v / l1);
    const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
    const phi = Math.PI + (idxOffset * (2 * Math.PI)) / 3;
    const cosT = -1 / 3;
    const sinT = Math.sqrt(8) / 3;
    return [
      u[0] * cosT + (e1[0] * Math.cos(phi) + e2[0] * Math.sin(phi)) * sinT,
      u[1] * cosT + (e1[1] * Math.cos(phi) + e2[1] * Math.sin(phi)) * sinT,
      u[2] * cosT + (e1[2] * Math.cos(phi) + e2[2] * Math.sin(phi)) * sinT,
    ];
  }
  let sx = 0, sy = 0, sz = 0;
  for (const d of dirs) { sx += d[0]; sy += d[1]; sz += d[2]; }
  const l = Math.hypot(sx, sy, sz);
  if (l > 1e-4) {
    const base = [-sx / l, -sy / l, -sz / l];
    if (dirs.length === 2 && idxOffset % 2 === 1) {
      const c = [
        dirs[0][1] * dirs[1][2] - dirs[0][2] * dirs[1][1],
        dirs[0][2] * dirs[1][0] - dirs[0][0] * dirs[1][2],
        dirs[0][0] * dirs[1][1] - dirs[0][1] * dirs[1][0],
      ];
      const cl = Math.hypot(...c) || 1;
      return [base[0] * 0.6 + (c[0] / cl) * 0.8, base[1] * 0.6 + (c[1] / cl) * 0.8, base[2] * 0.6 + (c[2] / cl) * 0.8];
    }
    return base;
  }
  return [0, 1, 0];
}

export function addBondedAtom(g, parentId, element, order = 1) {
  const parent = g.atoms.find((a) => a.id === parentId);
  if (!parent) return addAtom(g, element, [0, 0, 0]);
  const dir = nextVseprDir(g, parentId, g.atoms.length);
  const dl = Math.hypot(...dir) || 1;
  const dist = targetBondLength(parent.element, element, order);
  const pos = [
    parent.pos[0] + (dir[0] / dl) * dist,
    parent.pos[1] + (dir[1] / dl) * dist,
    parent.pos[2] + (dir[2] / dl) * dist,
  ];
  const childId = addAtom(g, element, pos);
  g.bonds.push({ a: parentId, b: childId, order });
  return childId;
}

export function connectOrCycleBond(g, idA, idB, preferredOrder = null) {
  if (idA === idB) return;
  const existing = g.bonds.find((b) => (b.a === idA && b.b === idB) || (b.a === idB && b.b === idA));
  if (existing) existing.order = preferredOrder ?? ((existing.order % 3) + 1);
  else g.bonds.push({ a: idA, b: idB, order: preferredOrder ?? 1 });
}

export function replaceAtomElement(g, atomId, newEl) {
  const a = g.atoms.find((x) => x.id === atomId);
  if (a) a.element = newEl;
}

export function deleteAtom(g, atomId) {
  g.atoms = g.atoms.filter((a) => a.id !== atomId);
  g.bonds = g.bonds.filter((b) => b.a !== atomId && b.b !== atomId);
}

export function valenceUsed(g, atomId) {
  let sum = 0;
  for (const b of g.bonds) {
    if (b.a === atomId || b.b === atomId) sum += b.order;
  }
  return sum;
}

export function saturateHydrogens(g) {
  const snapshot = [...g.atoms];
  for (const atom of snapshot) {
    if (atom.element === 'H') continue;
    const maxV = getMaxValence(atom.element, g, atom.id);
    let rem = maxV - valenceUsed(g, atom.id);
    let step = 0;
    while (rem > 0 && step < 6) {
      addBondedAtom(g, atom.id, 'H', 1);
      rem--;
      step++;
    }
  }
  return g;
}

export function stripHydrogens(g) {
  const hIds = new Set(g.atoms.filter((a) => a.element === 'H').map((a) => a.id));
  g.atoms = g.atoms.filter((a) => !hIds.has(a.id));
  g.bonds = g.bonds.filter((b) => !hIds.has(b.a) && !hIds.has(b.b));
  return g;
}

export function centerGraph(g) {
  if (!g.atoms.length) return g;
  let cx = 0, cy = 0, cz = 0;
  for (const a of g.atoms) { cx += a.pos[0]; cy += a.pos[1]; cz += a.pos[2]; }
  cx /= g.atoms.length; cy /= g.atoms.length; cz /= g.atoms.length;
  for (const a of g.atoms) { a.pos[0] -= cx; a.pos[1] -= cy; a.pos[2] -= cz; }
  return g;
}

export function relaxGeometry(g, steps = 45) {
  if (g.atoms.length <= 1) return centerGraph(g);
  const byId = new Map(g.atoms.map((a) => [a.id, a]));
  const bondedPairs = new Set();
  for (const b of g.bonds) {
    bondedPairs.add(b.a < b.b ? `${b.a}-${b.b}` : `${b.b}-${b.a}`);
  }

  for (let s = 0; s < steps; s++) {
    const forces = new Map(g.atoms.map((a) => [a.id, [0, 0, 0]]));
    for (const b of g.bonds) {
      const a1 = byId.get(b.a);
      const a2 = byId.get(b.b);
      if (!a1 || !a2) continue;
      const dx = a2.pos[0] - a1.pos[0];
      const dy = a2.pos[1] - a1.pos[1];
      const dz = a2.pos[2] - a1.pos[2];
      const d = Math.hypot(dx, dy, dz) || 0.01;
      const target = targetBondLength(a1.element, a2.element, b.order);
      const k = 0.24 * (d - target) / d;
      const f1 = forces.get(a1.id);
      const f2 = forces.get(a2.id);
      f1[0] += dx * k; f1[1] += dy * k; f1[2] += dz * k;
      f2[0] -= dx * k; f2[1] -= dy * k; f2[2] -= dz * k;
    }

    for (let i = 0; i < g.atoms.length; i++) {
      for (let j = i + 1; j < g.atoms.length; j++) {
        const a1 = g.atoms[i];
        const a2 = g.atoms[j];
        const key = a1.id < a2.id ? `${a1.id}-${a2.id}` : `${a2.id}-${a1.id}`;
        if (bondedPairs.has(key)) continue;
        const dx = a2.pos[0] - a1.pos[0];
        const dy = a2.pos[1] - a1.pos[1];
        const dz = a2.pos[2] - a1.pos[2];
        const d2 = dx * dx + dy * dy + dz * dz + 0.04;
        if (d2 < 9.0) {
          const d = Math.sqrt(d2);
          const rep = 0.16 / (d2 * d);
          const f1 = forces.get(a1.id);
          const f2 = forces.get(a2.id);
          f1[0] -= dx * rep; f1[1] -= dy * rep; f1[2] -= dz * rep;
          f2[0] += dx * rep; f2[1] += dy * rep; f2[2] += dz * rep;
        }
      }
    }

    for (const a of g.atoms) {
      const f = forces.get(a.id);
      a.pos[0] += Math.max(-0.22, Math.min(0.22, f[0]));
      a.pos[1] += Math.max(-0.22, Math.min(0.22, f[1]));
      a.pos[2] += Math.max(-0.22, Math.min(0.22, f[2]));
    }
  }
  return centerGraph(g);
}

// ─── 14 Functional Group Stamps ──────────────────────────────────────────────
export const FUNCTIONAL_GROUPS = [
  { key: 'methyl',    label: 'Methyl',     tex: '-\\mathrm{CH}_3' },
  { key: 'hydroxyl',  label: 'Hydroxyl',   tex: '-\\mathrm{OH}' },
  { key: 'amine',     label: 'Amine',      tex: '-\\mathrm{NH}_2' },
  { key: 'carboxyl',  label: 'Carboxyl',   tex: '-\\mathrm{COOH}' },
  { key: 'aldehyde',  label: 'Aldehyde',   tex: '-\\mathrm{CHO}' },
  { key: 'amide',     label: 'Amide',      tex: '-\\mathrm{CONH}_2' },
  { key: 'thiol',     label: 'Thiol',      tex: '-\\mathrm{SH}' },
  { key: 'selenol',   label: 'Selenol',    tex: '-\\mathrm{SeH}' },
  { key: 'cf3',       label: 'Trifluoromethyl', tex: '-\\mathrm{CF}_3' },
  { key: 'nitro',     label: 'Nitro',      tex: '-\\mathrm{NO}_2' },
  { key: 'phosphate', label: 'Phosphate',  tex: '-\\mathrm{PO}_3\\mathrm{H}_2' },
  { key: 'phenyl',    label: 'Phenyl',     tex: '-\\mathrm{C}_6\\mathrm{H}_5' },
  { key: 'indole',    label: 'Indole',     tex: '-\\mathrm{C}_8\\mathrm{H}_6\\mathrm{N}' },
  { key: 'imidazole', label: 'Imidazole',  tex: '-\\mathrm{C}_3\\mathrm{H}_3\\mathrm{N}_2' },
];

function attachPlanarRing(g, anchorId, elements, orders, bondLen = 1.40) {
  const anchor = g.atoms.find((a) => a.id === anchorId);
  const dir = nextVseprDir(g, anchorId, g.atoms.length);
  const dl = Math.hypot(...dir) || 1;
  const d0 = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
  const n = elements.length;
  const circumR = bondLen / (2 * Math.sin(Math.PI / n));
  const dist0 = targetBondLength(anchor.element, elements[0], 1);
  const p0 = [anchor.pos[0] + d0[0] * dist0, anchor.pos[1] + d0[1] * dist0, anchor.pos[2] + d0[2] * dist0];
  const center = [p0[0] + d0[0] * circumR, p0[1] + d0[1] * circumR, p0[2] + d0[2] * circumR];

  const ref = Math.abs(d0[2]) < 0.85 ? [0, 0, 1] : [1, 0, 0];
  let tang = [ref[1] * d0[2] - ref[2] * d0[1], ref[2] * d0[0] - ref[0] * d0[2], ref[0] * d0[1] - ref[1] * d0[0]];
  const tl = Math.hypot(...tang) || 1;
  tang = tang.map((v) => v / tl);

  const verts = [];
  const v0 = addAtom(g, elements[0], p0);
  g.bonds.push({ a: anchorId, b: v0, order: 1 });
  verts.push(v0);
  for (let i = 1; i < n; i++) {
    const theta = Math.PI + (2 * Math.PI * i) / n;
    const pos = [
      center[0] + (d0[0] * Math.cos(theta) + tang[0] * Math.sin(theta)) * circumR,
      center[1] + (d0[1] * Math.cos(theta) + tang[1] * Math.sin(theta)) * circumR,
      center[2] + (d0[2] * Math.cos(theta) + tang[2] * Math.sin(theta)) * circumR,
    ];
    verts.push(addAtom(g, elements[i], pos));
  }
  for (let i = 0; i < n; i++) {
    g.bonds.push({ a: verts[i], b: verts[(i + 1) % n], order: orders[i] });
  }
  return verts;
}

export function stampFunctionalGroup(g, parentId, groupKey) {
  // If parent is an H atom, replace it on its heavy parent instead
  const host = g.atoms.find((a) => a.id === parentId);
  if (!host) return g;
  let anchorId = parentId;
  if (host.element === 'H') {
    const b = g.bonds.find((x) => x.a === parentId || x.b === parentId);
    if (b) {
      anchorId = b.a === parentId ? b.b : b.a;
      deleteAtom(g, parentId);
    }
  }

  switch (groupKey) {
    case 'methyl': {
      const c = addBondedAtom(g, anchorId, 'C', 1);
      addBondedAtom(g, c, 'H', 1); addBondedAtom(g, c, 'H', 1); addBondedAtom(g, c, 'H', 1);
      break;
    }
    case 'hydroxyl': {
      const o = addBondedAtom(g, anchorId, 'O', 1);
      addBondedAtom(g, o, 'H', 1);
      break;
    }
    case 'amine': {
      const n = addBondedAtom(g, anchorId, 'N', 1);
      addBondedAtom(g, n, 'H', 1); addBondedAtom(g, n, 'H', 1);
      break;
    }
    case 'carboxyl': {
      const c = addBondedAtom(g, anchorId, 'C', 1);
      addBondedAtom(g, c, 'O', 2);
      const oh = addBondedAtom(g, c, 'O', 1);
      addBondedAtom(g, oh, 'H', 1);
      break;
    }
    case 'aldehyde': {
      const c = addBondedAtom(g, anchorId, 'C', 1);
      addBondedAtom(g, c, 'O', 2);
      addBondedAtom(g, c, 'H', 1);
      break;
    }
    case 'amide': {
      const c = addBondedAtom(g, anchorId, 'C', 1);
      addBondedAtom(g, c, 'O', 2);
      const n = addBondedAtom(g, c, 'N', 1);
      addBondedAtom(g, n, 'H', 1); addBondedAtom(g, n, 'H', 1);
      break;
    }
    case 'thiol': {
      const s = addBondedAtom(g, anchorId, 'S', 1);
      addBondedAtom(g, s, 'H', 1);
      break;
    }
    case 'selenol': {
      const se = addBondedAtom(g, anchorId, 'Se', 1);
      addBondedAtom(g, se, 'H', 1);
      break;
    }
    case 'cf3': {
      const c = addBondedAtom(g, anchorId, 'C', 1);
      addBondedAtom(g, c, 'F', 1); addBondedAtom(g, c, 'F', 1); addBondedAtom(g, c, 'F', 1);
      break;
    }
    case 'nitro': {
      const n = addBondedAtom(g, anchorId, 'N', 1);
      addBondedAtom(g, n, 'O', 2); addBondedAtom(g, n, 'O', 1);
      break;
    }
    case 'phosphate': {
      const p = addBondedAtom(g, anchorId, 'P', 1);
      addBondedAtom(g, p, 'O', 2);
      const o1 = addBondedAtom(g, p, 'O', 1); addBondedAtom(g, o1, 'H', 1);
      const o2 = addBondedAtom(g, p, 'O', 1); addBondedAtom(g, o2, 'H', 1);
      break;
    }
    case 'phenyl': {
      const verts = attachPlanarRing(g, anchorId, ['C', 'C', 'C', 'C', 'C', 'C'], [2, 1, 2, 1, 2, 1], 1.40);
      for (let i = 1; i < verts.length; i++) addBondedAtom(g, verts[i], 'H', 1);
      break;
    }
    case 'indole': {
      const pyr = attachPlanarRing(g, anchorId, ['C', 'C', 'N', 'C', 'C'], [2, 1, 1, 2, 1], 1.38);
      addBondedAtom(g, pyr[1], 'H', 1);
      addBondedAtom(g, pyr[2], 'H', 1);
      // Fuse 4 carbons to complete indole
      const a3 = g.atoms.find((a) => a.id === pyr[4]).pos;
      const a7 = g.atoms.find((a) => a.id === pyr[3]).pos;
      const mid = [(a3[0] + a7[0]) / 2, (a3[1] + a7[1]) / 2, (a3[2] + a7[2]) / 2];
      const ctr = g.atoms.find((a) => a.id === pyr[0]).pos;
      let out = [mid[0] - ctr[0], mid[1] - ctr[1], mid[2] - ctr[2]];
      const ol = Math.hypot(...out) || 1;
      out = out.map((v) => v / ol);
      let ed = [a7[0] - a3[0], a7[1] - a3[1], a7[2] - a3[2]];
      const el = Math.hypot(...ed) || 1;
      ed = ed.map((v) => v / el);
      const c4 = addAtom(g, 'C', [a3[0] + out[0] * 1.21 - ed[0] * 0.7, a3[1] + out[1] * 1.21 - ed[1] * 0.7, a3[2] + out[2] * 1.21 - ed[2] * 0.7]);
      const c5 = addAtom(g, 'C', [a3[0] + out[0] * 2.61 - ed[0] * 0.7, a3[1] + out[1] * 2.61 - ed[1] * 0.7, a3[2] + out[2] * 2.61 - ed[2] * 0.7]);
      const c7 = addAtom(g, 'C', [a7[0] + out[0] * 1.21 + ed[0] * 0.7, a7[1] + out[1] * 1.21 + ed[1] * 0.7, a7[2] + out[2] * 1.21 + ed[2] * 0.7]);
      const c6 = addAtom(g, 'C', [a7[0] + out[0] * 2.61 + ed[0] * 0.7, a7[1] + out[1] * 2.61 + ed[1] * 0.7, a7[2] + out[2] * 2.61 + ed[2] * 0.7]);
      g.bonds.push({ a: pyr[4], b: c4, order: 1 }, { a: c4, b: c5, order: 2 }, { a: c5, b: c6, order: 1 }, { a: c6, b: c7, order: 2 }, { a: c7, b: pyr[3], order: 1 });
      [c4, c5, c6, c7].forEach((ci) => addBondedAtom(g, ci, 'H', 1));
      break;
    }
    case 'imidazole': {
      const verts = attachPlanarRing(g, anchorId, ['C', 'N', 'C', 'N', 'C'], [2, 1, 1, 2, 1], 1.38);
      addBondedAtom(g, verts[2], 'H', 1);
      addBondedAtom(g, verts[3], 'H', 1);
      addBondedAtom(g, verts[4], 'H', 1);
      break;
    }
  }
  return relaxGeometry(g, 35);
}

// ─── Peptide Bond Condensation (-H2O) ─────────────────────────────────────────
export function condensePeptide(g, aa) {
  if (g.atoms.length === 0) return importFromAminoAcid(aa);

  // Locate C-terminal carboxyl carbon (C bonded to =O and -OH)
  let carbC = null;
  let carbOH = null;
  for (const cAtom of g.atoms) {
    if (cAtom.element !== 'C') continue;
    const adjBonds = g.bonds.filter((b) => b.a === cAtom.id || b.b === cAtom.id);
    const hasDoubleO = adjBonds.some((b) => {
      const o = g.atoms.find((x) => x.id === (b.a === cAtom.id ? b.b : b.a));
      return b.order === 2 && o?.element === 'O';
    });
    if (!hasDoubleO) continue;
    for (const b of adjBonds) {
      if (b.order !== 1) continue;
      const oId = b.a === cAtom.id ? b.b : b.a;
      const oAtom = g.atoms.find((x) => x.id === oId);
      if (oAtom?.element !== 'O') continue;
      const oBonds = g.bonds.filter((xb) => xb.a === oId || xb.b === oId);
      const hOther = oBonds.every((xb) => {
        const nid = xb.a === oId ? xb.b : xb.a;
        return nid === cAtom.id || g.atoms.find((x) => x.id === nid)?.element === 'H';
      });
      if (hOther) {
        carbC = cAtom;
        carbOH = oAtom;
      }
    }
  }

  const incoming = importFromAminoAcid(aa);
  if (!carbC || !carbOH) {
    // Fallback: attach incoming N-terminus to last heavy atom
    const host = [...g.atoms].reverse().find((a) => a.element !== 'H') || g.atoms[0];
    const idMap = new Map();
    const offset = [host.pos[0] + 3.2, host.pos[1], host.pos[2]];
    incoming.atoms.forEach((a) => idMap.set(a.id, addAtom(g, a.element, [a.pos[0] + offset[0], a.pos[1] + offset[1], a.pos[2] + offset[2]])));
    incoming.bonds.forEach((b) => g.bonds.push({ a: idMap.get(b.a), b: idMap.get(b.b), order: b.order }));
    const firstN = incoming.atoms.find((a) => a.element === 'N');
    if (firstN) g.bonds.push({ a: host.id, b: idMap.get(firstN.id), order: 1 });
    return relaxGeometry(g, 35);
  }

  // Delete -OH from C-terminus
  const ohH = g.bonds
    .filter((b) => b.a === carbOH.id || b.b === carbOH.id)
    .map((b) => (b.a === carbOH.id ? b.b : b.a))
    .filter((id) => g.atoms.find((a) => a.id === id)?.element === 'H');
  ohH.forEach((hid) => deleteAtom(g, hid));
  const shiftVec = [carbOH.pos[0] - carbC.pos[0], carbOH.pos[1] - carbC.pos[1], carbOH.pos[2] - carbC.pos[2]];
  const sl = Math.hypot(...shiftVec) || 1;
  const dir = shiftVec.map((v) => v / sl);
  deleteAtom(g, carbOH.id);

  // Strip one H from incoming N-terminus
  const amineN = incoming.atoms.find((a) => a.element === 'N' && incoming.bonds.some((b) => {
    const oid = b.a === a.id ? b.b : b.b === a.id ? b.a : null;
    return oid != null && incoming.atoms.find((x) => x.id === oid)?.element === 'H';
  })) || incoming.atoms.find((a) => a.element === 'N');

  if (amineN) {
    const nHBond = incoming.bonds.find((b) => {
      const oid = b.a === amineN.id ? b.b : b.b === amineN.id ? b.a : null;
      return oid != null && incoming.atoms.find((x) => x.id === oid)?.element === 'H';
    });
    if (nHBond) {
      const hid = nHBond.a === amineN.id ? nHBond.b : nHBond.a;
      deleteAtom(incoming, hid);
    }
  }

  // Translate incoming residue so amineN aligns at 1.35 Å from carbC
  const nPos = amineN ? amineN.pos : [0, 0, 0];
  const targetNPos = [carbC.pos[0] + dir[0] * 1.35, carbC.pos[1] + dir[1] * 1.35, carbC.pos[2] + dir[2] * 1.35];
  const dx = targetNPos[0] - nPos[0];
  const dy = targetNPos[1] - nPos[1];
  const dz = targetNPos[2] - nPos[2];

  const idMap = new Map();
  incoming.atoms.forEach((a) => {
    idMap.set(a.id, addAtom(g, a.element, [a.pos[0] + dx, a.pos[1] + dy, a.pos[2] + dz]));
  });
  incoming.bonds.forEach((b) => {
    g.bonds.push({ a: idMap.get(b.a), b: idMap.get(b.b), order: b.order });
  });
  if (amineN) {
    g.bonds.push({ a: carbC.id, b: idMap.get(amineN.id), order: 1 });
  }
  return relaxGeometry(g, 40);
}

// ─── Physical Chemistry: Partial Charges, Dipole Moment, Lipinski, Measure ───
export function computePartialCharges(g) {
  const charges = new Map(g.atoms.map((a) => [a.id, 0]));
  const byId = new Map(g.atoms.map((a) => [a.id, a]));
  for (const b of g.bonds) {
    const a1 = byId.get(b.a);
    const a2 = byId.get(b.b);
    if (!a1 || !a2) continue;
    const en1 = ELEMENT_BY_SYMBOL.get(a1.element)?.en ?? 2.2;
    const en2 = ELEMENT_BY_SYMBOL.get(a2.element)?.en ?? 2.2;
    const delta = (en2 - en1) * 0.26 * Math.sqrt(b.order);
    charges.set(a1.id, charges.get(a1.id) + delta);
    charges.set(a2.id, charges.get(a2.id) - delta);
  }
  return charges;
}

export function computeDipoleMoment(g, charges) {
  let dx = 0, dy = 0, dz = 0;
  for (const a of g.atoms) {
    const q = charges.get(a.id) ?? 0;
    dx += q * a.pos[0];
    dy += q * a.pos[1];
    dz += q * a.pos[2];
  }
  // 1 e·Å ≈ 4.803 Debye
  const vec = [dx * 4.803, dy * 4.803, dz * 4.803];
  const mag = Math.hypot(...vec);
  return { vector: vec, magnitudeDebye: Number(mag.toFixed(2)) };
}

export function measureDistance(g, idA, idB) {
  const a = g.atoms.find((x) => x.id === idA);
  const b = g.atoms.find((x) => x.id === idB);
  if (!a || !b) return null;
  return Number(Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]).toFixed(3));
}

export function measureAngle(g, idA, idB, idC) {
  const a = g.atoms.find((x) => x.id === idA);
  const b = g.atoms.find((x) => x.id === idB);
  const c = g.atoms.find((x) => x.id === idC);
  if (!a || !b || !c) return null;
  const v1 = [a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]];
  const v2 = [c.pos[0] - b.pos[0], c.pos[1] - b.pos[1], c.pos[2] - b.pos[2]];
  const l1 = Math.hypot(...v1) || 1;
  const l2 = Math.hypot(...v2) || 1;
  const cos = Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / (l1 * l2)));
  return Number(((Math.acos(cos) * 180) / Math.PI).toFixed(1));
}

export function exportXYZ(g, title = 'Molecule') {
  const lines = [String(g.atoms.length), title];
  for (const a of g.atoms) {
    lines.push(`${a.element.padEnd(3)} ${a.pos[0].toFixed(5).padStart(10)} ${a.pos[1].toFixed(5).padStart(10)} ${a.pos[2].toFixed(5).padStart(10)}`);
  }
  return lines.join('\n');
}

export function analyzeMolecule(g, aminoAcids = []) {
  const counts = {};
  let mw = 0;
  let heavyAtoms = 0;
  for (const a of g.atoms) {
    counts[a.element] = (counts[a.element] || 0) + 1;
    const info = ELEMENT_BY_SYMBOL.get(a.element);
    mw += info ? info.mass : 12.011;
    if (a.element !== 'H') heavyAtoms++;
  }

  const parts = [];
  if (counts.C) parts.push(counts.C === 1 ? 'C' : `C${counts.C}`);
  if (counts.H) parts.push(counts.H === 1 ? 'H' : `H${counts.H}`);
  Object.keys(counts).filter((el) => el !== 'C' && el !== 'H').sort().forEach((el) => {
    parts.push(counts[el] === 1 ? el : `${el}${counts[el]}`);
  });
  const formula = parts.join('') || 'Empty';

  const issues = [];
  let hbd = 0;
  let hba = 0;
  for (const a of g.atoms) {
    const used = valenceUsed(g, a.id);
    const maxV = getMaxValence(a.element, g, a.id);
    if (used > maxV) issues.push(`${a.element}#${a.id} over-valent (${used}/${maxV})`);
    else if (a.element !== 'H' && used < maxV) issues.push(`${a.element}#${a.id} open (${used}/${maxV})`);
    if (a.element === 'O' || a.element === 'N') {
      hba++;
      const hasH = g.bonds.some((b) => {
        const oid = b.a === a.id ? b.b : b.b === a.id ? b.a : null;
        return oid != null && g.atoms.find((x) => x.id === oid)?.element === 'H';
      });
      if (hasH) hbd++;
    }
  }

  const adj = new Map(g.atoms.map((a) => [a.id, []]));
  for (const b of g.bonds) {
    adj.get(b.a)?.push(b.b);
    adj.get(b.b)?.push(b.a);
  }
  let comps = 0;
  const vis = new Set();
  for (const a of g.atoms) {
    if (vis.has(a.id)) continue;
    comps++;
    const q = [a.id];
    vis.add(a.id);
    while (q.length) {
      const u = q.shift();
      for (const v of (adj.get(u) || [])) {
        if (!vis.has(v)) { vis.add(v); q.push(v); }
      }
    }
  }
  const rings = Math.max(0, g.bonds.length - g.atoms.length + comps);
  const tpsa = Number((hba * 14.2 + hbd * 8.1).toFixed(1));
  const lipinskiPass = mw <= 500 && hbd <= 5 && hba <= 10;
  const charges = computePartialCharges(g);
  const dipole = computeDipoleMoment(g, charges);
  const aaMatches = formula !== 'Empty' ? aminoAcids.filter((aa) => aa.formula === formula) : [];

  return {
    formula,
    mw: Number(mw.toFixed(2)),
    atomCount: g.atoms.length,
    heavyAtoms,
    bondCount: g.bonds.length,
    rings,
    hbd,
    hba,
    tpsa,
    lipinskiPass,
    charges,
    dipole,
    issues,
    counts,
    aaMatches,
  };
}

export function importFromAminoAcid(aa) {
  const g = createMoleculeGraph();
  const idxToId = new Map();
  aa.mol.atoms.forEach((a, idx) => idxToId.set(idx, addAtom(g, a.element, a.pos)));
  aa.mol.bonds.forEach((b) => g.bonds.push({ a: idxToId.get(b.a), b: idxToId.get(b.b), order: b.order }));
  return centerGraph(g);
}

// ─── 24 Preset Molecules ─────────────────────────────────────────────────────
export function buildPresetMolecule(key) {
  const g = createMoleculeGraph();
  if (key === 'water') {
    const o = addAtom(g, 'O', [0, 0, 0]);
    const h1 = addAtom(g, 'H', [0.757, -0.586, 0]);
    const h2 = addAtom(g, 'H', [-0.757, -0.586, 0]);
    g.bonds.push({ a: o, b: h1, order: 1 }, { a: o, b: h2, order: 1 });
    return centerGraph(g);
  }
  if (key === 'methane') { addAtom(g, 'C', [0, 0, 0]); saturateHydrogens(g); return centerGraph(relaxGeometry(g, 30)); }
  if (key === 'ammonia') { addAtom(g, 'N', [0, 0, 0]); saturateHydrogens(g); return centerGraph(relaxGeometry(g, 30)); }
  if (key === 'co2') {
    const c = addAtom(g, 'C', [0, 0, 0]);
    const o1 = addAtom(g, 'O', [-1.22, 0, 0]);
    const o2 = addAtom(g, 'O', [1.22, 0, 0]);
    g.bonds.push({ a: c, b: o1, order: 2 }, { a: c, b: o2, order: 2 });
    return centerGraph(g);
  }
  if (key === 'ethanol') {
    const c1 = addAtom(g, 'C', [-1.2, 0, 0]);
    const c2 = addBondedAtom(g, c1, 'C', 1);
    addBondedAtom(g, c2, 'O', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 40));
  }
  if (key === 'acetone') {
    const c2 = addAtom(g, 'C', [0, 0, 0]);
    addBondedAtom(g, c2, 'O', 2);
    addBondedAtom(g, c2, 'C', 1);
    addBondedAtom(g, c2, 'C', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 40));
  }
  if (key === 'acetic') {
    const c1 = addAtom(g, 'C', [-1.2, 0, 0]);
    const c2 = addBondedAtom(g, c1, 'C', 1);
    addBondedAtom(g, c2, 'O', 2);
    addBondedAtom(g, c2, 'O', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 40));
  }
  if (key === 'urea') {
    const c = addAtom(g, 'C', [0, 0, 0]);
    addBondedAtom(g, c, 'O', 2);
    addBondedAtom(g, c, 'N', 1);
    addBondedAtom(g, c, 'N', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 35));
  }
  if (key === 'formaldehyde') {
    const c = addAtom(g, 'C', [0, 0, 0]);
    addBondedAtom(g, c, 'O', 2);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 25));
  }
  if (key === 'h2o2') {
    const o1 = addAtom(g, 'O', [-0.7, 0, 0]);
    const o2 = addAtom(g, 'O', [0.7, 0, 0]);
    g.bonds.push({ a: o1, b: o2, order: 1 });
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 30));
  }
  if (key === 'h2so4') {
    const s = addAtom(g, 'S', [0, 0, 0]);
    addBondedAtom(g, s, 'O', 2);
    addBondedAtom(g, s, 'O', 2);
    addBondedAtom(g, s, 'O', 1);
    addBondedAtom(g, s, 'O', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 40));
  }
  if (key === 'h3po4') {
    const p = addAtom(g, 'P', [0, 0, 0]);
    addBondedAtom(g, p, 'O', 2);
    addBondedAtom(g, p, 'O', 1);
    addBondedAtom(g, p, 'O', 1);
    addBondedAtom(g, p, 'O', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 40));
  }
  if (key === 'benzene' || key === 'phenol') {
    const ring = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ring.push(addAtom(g, 'C', [1.4 * Math.cos(a), 1.4 * Math.sin(a), 0]));
    }
    for (let i = 0; i < 6; i++) g.bonds.push({ a: ring[i], b: ring[(i + 1) % 6], order: i % 2 === 0 ? 2 : 1 });
    if (key === 'phenol') addBondedAtom(g, ring[0], 'O', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 35));
  }
  if (key === 'pyridine') {
    const els = ['N', 'C', 'C', 'C', 'C', 'C'];
    const ring = els.map((el, i) => {
      const a = (i * Math.PI) / 3;
      return addAtom(g, el, [1.38 * Math.cos(a), 1.38 * Math.sin(a), 0]);
    });
    for (let i = 0; i < 6; i++) g.bonds.push({ a: ring[i], b: ring[(i + 1) % 6], order: i % 2 === 0 ? 2 : 1 });
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 35));
  }
  if (key === 'naphthalene') {
    const r1 = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      r1.push(addAtom(g, 'C', [1.4 * Math.cos(a), 1.4 * Math.sin(a), 0]));
    }
    // Share edge r1[0] (1.4,0) and r1[5] (0.7, -1.21)
    const c7 = addAtom(g, 'C', [2.8, 0, 0]);
    const c8 = addAtom(g, 'C', [3.5, -1.21, 0]);
    const c9 = addAtom(g, 'C', [2.8, -2.42, 0]);
    const c10 = addAtom(g, 'C', [1.4, -2.42, 0]);
    g.bonds.push(
      { a: r1[0], b: r1[1], order: 1 }, { a: r1[1], b: r1[2], order: 2 }, { a: r1[2], b: r1[3], order: 1 },
      { a: r1[3], b: r1[4], order: 2 }, { a: r1[4], b: r1[5], order: 1 }, { a: r1[5], b: r1[0], order: 2 },
      { a: r1[0], b: c7, order: 1 }, { a: c7, b: c8, order: 2 }, { a: c8, b: c9, order: 1 },
      { a: c9, b: c10, order: 2 }, { a: c10, b: r1[5], order: 1 }
    );
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 40));
  }
  if (key === 'cyclohexane') {
    const ring = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ring.push(addAtom(g, 'C', [1.45 * Math.cos(a), 1.45 * Math.sin(a), (i % 2 === 0 ? 0.25 : -0.25)]));
    }
    for (let i = 0; i < 6; i++) g.bonds.push({ a: ring[i], b: ring[(i + 1) % 6], order: 1 });
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 40));
  }
  if (key === 'caffeine') {
    // Xanthine core + 3 methyls => C8H10N4O2
    const n1 = addAtom(g, 'N', [-1.2, 1.2, 0]);
    const c2 = addAtom(g, 'C', [-1.8, 0.0, 0]);
    const n3 = addAtom(g, 'N', [-1.2, -1.2, 0]);
    const c4 = addAtom(g, 'C', [0.1, -0.7, 0]);
    const c5 = addAtom(g, 'C', [0.1, 0.7, 0]);
    const c6 = addAtom(g, 'C', [-0.4, 1.8, 0]);
    const n7 = addAtom(g, 'N', [1.4, 1.0, 0]);
    const c8 = addAtom(g, 'C', [2.1, 0.0, 0]);
    const n9 = addAtom(g, 'N', [1.4, -1.0, 0]);
    g.bonds.push(
      { a: n1, b: c2, order: 1 }, { a: c2, b: n3, order: 1 }, { a: n3, b: c4, order: 1 },
      { a: c4, b: c5, order: 2 }, { a: c5, b: c6, order: 1 }, { a: c6, b: n1, order: 1 },
      { a: c5, b: n7, order: 1 }, { a: n7, b: c8, order: 1 }, { a: c8, b: n9, order: 2 }, { a: n9, b: c4, order: 1 }
    );
    addBondedAtom(g, c2, 'O', 2);
    addBondedAtom(g, c6, 'O', 2);
    addBondedAtom(g, n1, 'C', 1);
    addBondedAtom(g, n3, 'C', 1);
    addBondedAtom(g, n7, 'C', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 55));
  }
  if (key === 'aspirin') {
    const ring = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ring.push(addAtom(g, 'C', [1.4 * Math.cos(a), 1.4 * Math.sin(a), 0]));
    }
    for (let i = 0; i < 6; i++) g.bonds.push({ a: ring[i], b: ring[(i + 1) % 6], order: i % 2 === 0 ? 2 : 1 });
    const coohC = addBondedAtom(g, ring[0], 'C', 1);
    addBondedAtom(g, coohC, 'O', 2);
    addBondedAtom(g, coohC, 'O', 1);
    const estO = addBondedAtom(g, ring[1], 'O', 1);
    const acC = addBondedAtom(g, estO, 'C', 1);
    addBondedAtom(g, acC, 'O', 2);
    addBondedAtom(g, acC, 'C', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 50));
  }
  if (key === 'dopamine') {
    const ring = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ring.push(addAtom(g, 'C', [1.4 * Math.cos(a), 1.4 * Math.sin(a), 0]));
    }
    for (let i = 0; i < 6; i++) g.bonds.push({ a: ring[i], b: ring[(i + 1) % 6], order: i % 2 === 0 ? 2 : 1 });
    addBondedAtom(g, ring[2], 'O', 1);
    addBondedAtom(g, ring[3], 'O', 1);
    const c1 = addBondedAtom(g, ring[0], 'C', 1);
    const c2 = addBondedAtom(g, c1, 'C', 1);
    addBondedAtom(g, c2, 'N', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 50));
  }
  if (key === 'serotonin') {
    const c0 = addAtom(g, 'C', [-2.5, 0, 0]);
    const c1 = addBondedAtom(g, c0, 'C', 1);
    addBondedAtom(g, c1, 'N', 1);
    const ind = attachPlanarRing(g, c0, ['C', 'C', 'N', 'C', 'C'], [2, 1, 1, 2, 1], 1.38);
    const a3 = g.atoms.find((a) => a.id === ind[4]).pos;
    const a7 = g.atoms.find((a) => a.id === ind[3]).pos;
    const c4 = addAtom(g, 'C', [a3[0] + 1.2, a3[1] + 0.7, 0]);
    const c5 = addAtom(g, 'C', [c4[0] ? 0 : a3[0] + 2.5, a3[1] + 0.7, 0]);
    const pC4 = g.atoms.find((a) => a.id === c4).pos;
    const c5b = g.atoms.find((a) => a.id === c5).pos;
    c5b[0] = pC4[0] + 1.35; c5b[1] = pC4[1];
    const c7 = addAtom(g, 'C', [a7[0] + 1.2, a7[1] - 0.7, 0]);
    const pC7 = g.atoms.find((a) => a.id === c7).pos;
    const c6 = addAtom(g, 'C', [pC7[0] + 1.35, pC7[1], 0]);
    g.bonds.push({ a: ind[4], b: c4, order: 1 }, { a: c4, b: c5, order: 2 }, { a: c5, b: c6, order: 1 }, { a: c6, b: c7, order: 2 }, { a: c7, b: ind[3], order: 1 });
    addBondedAtom(g, c5, 'O', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 55));
  }
  if (key === 'adenine') {
    const n1 = addAtom(g, 'N', [-1.2, 1.1, 0]);
    const c2 = addAtom(g, 'C', [-1.9, 0.0, 0]);
    const n3 = addAtom(g, 'N', [-1.2, -1.1, 0]);
    const c4 = addAtom(g, 'C', [0.0, -0.7, 0]);
    const c5 = addAtom(g, 'C', [0.0, 0.7, 0]);
    const c6 = addAtom(g, 'C', [-0.4, 1.7, 0]);
    const n7 = addAtom(g, 'N', [1.3, 1.0, 0]);
    const c8 = addAtom(g, 'C', [2.0, 0.0, 0]);
    const n9 = addAtom(g, 'N', [1.3, -1.0, 0]);
    g.bonds.push(
      { a: n1, b: c2, order: 2 }, { a: c2, b: n3, order: 1 }, { a: n3, b: c4, order: 2 },
      { a: c4, b: c5, order: 1 }, { a: c5, b: c6, order: 2 }, { a: c6, b: n1, order: 1 },
      { a: c5, b: n7, order: 1 }, { a: n7, b: c8, order: 2 }, { a: c8, b: n9, order: 1 }, { a: n9, b: c4, order: 1 }
    );
    addBondedAtom(g, c6, 'N', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 45));
  }
  if (key === 'uracil') {
    const n1 = addAtom(g, 'N', [-1.2, -0.7, 0]);
    const c2 = addAtom(g, 'C', [0.0, -1.35, 0]);
    const n3 = addAtom(g, 'N', [1.2, -0.7, 0]);
    const c4 = addAtom(g, 'C', [1.2, 0.7, 0]);
    const c5 = addAtom(g, 'C', [0.0, 1.35, 0]);
    const c6 = addAtom(g, 'C', [-1.2, 0.7, 0]);
    g.bonds.push(
      { a: n1, b: c2, order: 1 }, { a: c2, b: n3, order: 1 }, { a: n3, b: c4, order: 1 },
      { a: c4, b: c5, order: 1 }, { a: c5, b: c6, order: 2 }, { a: c6, b: n1, order: 1 }
    );
    addBondedAtom(g, c2, 'O', 2);
    addBondedAtom(g, c4, 'O', 2);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 40));
  }
  if (key === 'thymine') {
    const n1 = addAtom(g, 'N', [-1.2, -0.7, 0]);
    const c2 = addAtom(g, 'C', [0.0, -1.35, 0]);
    const n3 = addAtom(g, 'N', [1.2, -0.7, 0]);
    const c4 = addAtom(g, 'C', [1.2, 0.7, 0]);
    const c5 = addAtom(g, 'C', [0.0, 1.35, 0]);
    const c6 = addAtom(g, 'C', [-1.2, 0.7, 0]);
    g.bonds.push(
      { a: n1, b: c2, order: 1 }, { a: c2, b: n3, order: 1 }, { a: n3, b: c4, order: 1 },
      { a: c4, b: c5, order: 1 }, { a: c5, b: c6, order: 2 }, { a: c6, b: n1, order: 1 }
    );
    addBondedAtom(g, c2, 'O', 2);
    addBondedAtom(g, c4, 'O', 2);
    addBondedAtom(g, c5, 'C', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 45));
  }
  if (key === 'cytosine') {
    const n1 = addAtom(g, 'N', [-1.2, -0.7, 0]);
    const c2 = addAtom(g, 'C', [0.0, -1.35, 0]);
    const n3 = addAtom(g, 'N', [1.2, -0.7, 0]);
    const c4 = addAtom(g, 'C', [1.2, 0.7, 0]);
    const c5 = addAtom(g, 'C', [0.0, 1.35, 0]);
    const c6 = addAtom(g, 'C', [-1.2, 0.7, 0]);
    g.bonds.push(
      { a: n1, b: c2, order: 1 }, { a: c2, b: n3, order: 1 }, { a: n3, b: c4, order: 2 },
      { a: c4, b: c5, order: 1 }, { a: c5, b: c6, order: 2 }, { a: c6, b: n1, order: 1 }
    );
    addBondedAtom(g, c2, 'O', 2);
    addBondedAtom(g, c4, 'N', 1);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 45));
  }
  if (key === 'guanine') {
    const n1 = addAtom(g, 'N', [-1.2, 1.1, 0]);
    const c2 = addAtom(g, 'C', [-1.9, 0.0, 0]);
    const n3 = addAtom(g, 'N', [-1.2, -1.1, 0]);
    const c4 = addAtom(g, 'C', [0.0, -0.7, 0]);
    const c5 = addAtom(g, 'C', [0.0, 0.7, 0]);
    const c6 = addAtom(g, 'C', [-0.4, 1.7, 0]);
    const n7 = addAtom(g, 'N', [1.3, 1.0, 0]);
    const c8 = addAtom(g, 'C', [2.0, 0.0, 0]);
    const n9 = addAtom(g, 'N', [1.3, -1.0, 0]);
    g.bonds.push(
      { a: n1, b: c2, order: 1 }, { a: c2, b: n3, order: 2 }, { a: n3, b: c4, order: 1 },
      { a: c4, b: c5, order: 2 }, { a: c5, b: c6, order: 1 }, { a: c6, b: n1, order: 1 },
      { a: c5, b: n7, order: 1 }, { a: n7, b: c8, order: 2 }, { a: c8, b: n9, order: 1 }, { a: n9, b: c4, order: 1 }
    );
    addBondedAtom(g, c2, 'N', 1);
    addBondedAtom(g, c6, 'O', 2);
    saturateHydrogens(g);
    return centerGraph(relaxGeometry(g, 50));
  }
  // Default: Glycine (C2H5NO2)
  const ca = addAtom(g, 'C', [0, 0, 0]);
  addBondedAtom(g, ca, 'N', 1);
  const cc = addBondedAtom(g, ca, 'C', 1);
  addBondedAtom(g, cc, 'O', 2);
  addBondedAtom(g, cc, 'O', 1);
  saturateHydrogens(g);
  return centerGraph(relaxGeometry(g, 45));
}

export const PRESET_GROUPS = [
  {
    label: 'Small Molecules & Acids',
    items: [
      { key: 'glycine',      name: 'Glycine (C2H5NO2)' },
      { key: 'water',        name: 'Water (H2O)' },
      { key: 'methane',      name: 'Methane (CH4)' },
      { key: 'ammonia',      name: 'Ammonia (NH3)' },
      { key: 'co2',          name: 'Carbon Dioxide (CO2)' },
      { key: 'ethanol',      name: 'Ethanol (C2H6O)' },
      { key: 'acetone',      name: 'Acetone (C3H6O)' },
      { key: 'acetic',       name: 'Acetic Acid (C2H4O2)' },
      { key: 'urea',         name: 'Urea (CH4N2O)' },
      { key: 'formaldehyde', name: 'Formaldehyde (CH2O)' },
      { key: 'h2o2',         name: 'Hydrogen Peroxide (H2O2)' },
      { key: 'h2so4',        name: 'Sulfuric Acid (H2SO4)' },
      { key: 'h3po4',        name: 'Phosphoric Acid (H3PO4)' },
    ],
  },
  {
    label: 'Aromatics & Rings',
    items: [
      { key: 'benzene',     name: 'Benzene (C6H6)' },
      { key: 'phenol',      name: 'Phenol (C6H6O)' },
      { key: 'pyridine',    name: 'Pyridine (C5H5N)' },
      { key: 'naphthalene', name: 'Naphthalene (C10H8)' },
      { key: 'cyclohexane', name: 'Cyclohexane (C6H12)' },
    ],
  },
  {
    label: 'Biomolecules & Pharmacology',
    items: [
      { key: 'caffeine',  name: 'Caffeine (C8H10N4O2)' },
      { key: 'aspirin',   name: 'Aspirin (C9H8O4)' },
      { key: 'dopamine',  name: 'Dopamine (C8H11NO2)' },
      { key: 'serotonin', name: 'Serotonin (C10H12N2O)' },
      { key: 'adenine',   name: 'Adenine (C5H5N5)' },
      { key: 'guanine',   name: 'Guanine (C5H5N5O)' },
      { key: 'cytosine',  name: 'Cytosine (C4H5N3O)' },
      { key: 'thymine',   name: 'Thymine (C5H6N2O2)' },
      { key: 'uracil',    name: 'Uracil (C4H4N2O2)' },
    ],
  },
];

export const PRESET_LIST = PRESET_GROUPS.flatMap((grp) => grp.items);
