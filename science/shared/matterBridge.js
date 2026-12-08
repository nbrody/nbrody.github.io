/**
 * Cross-page Matter Atlas Bridge:
 * Syncs forged isotopes, active element palette, and saved custom molecules
 * across Particle Physics, Periodic Table, Molecule Builder, and Amino Acid Atlas
 * via URL params + localStorage + BroadcastChannel, and renders the accessible scale toolbar.
 */

const STORAGE_KEY = 'nbrody_matter_atlas_v1';
const CHANNEL_NAME = 'nbrody-matter-atlas';

export const ATLAS_APPS = [
  { key: 'particlePhysics',  label: '1 · Particle Physics',   short: 'Particles',   rel: 'physics/particlePhysics/index.html',       scale: '10⁻¹⁸ m' },
  { key: 'quantumMechanics', label: '2 · Quantum Orbitals',   short: 'Quantum',     rel: 'physics/quantumMechanics/index.html',      scale: '10⁻¹¹ m' },
  { key: 'periodicTable',    label: '3 · Periodic Table',     short: 'Elements',    rel: 'chemistry/periodicTable/index.html',       scale: '10⁻¹⁰ m' },
  { key: 'moleculeBuilder',  label: '4 · Molecule Builder',   short: 'Molecules',   rel: 'chemistry/moleculeBuilder/index.html',     scale: '10⁻⁹ m' },
  { key: 'aminoAcids',       label: '5 · Amino Acids',        short: 'Amino Acids', rel: 'chemistry/biochemistry/aminoAcids/index.html', scale: 'Monomers (22/500)' },
  { key: 'genetics',         label: '6 · Genetics & Folding', short: 'Genetics',    rel: 'biology/genetics/index.html',              scale: 'DNA → Proteins' },
  { key: 'iceLab',           label: '7 · Ice Lab (H₂O)',      short: 'Ice Lab',     rel: 'chemistry/physicalChemistry/iceLab/index.html', scale: 'Snow & Ice I–XVIII' },
];

const DEFAULT_WORKSPACE = {
  forgedElements: [], // [{ z, n, e, symbol, name, status, ts }]
  elementPalette: ['C', 'H', 'N', 'O', 'S', 'Se'],
  customMolecules: [], // [{ id, name, formula, mw, atoms, bonds, ts }]
  lastActiveElementZ: 6,
  peptideChain: [], // [{ aaId, code3, code1, name, codon }]
  geneticSettings: { dna: '', amberAaId: null, opalAaId: null },
};

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WORKSPACE };
    const parsed = JSON.parse(raw);
    return {
      forgedElements: Array.isArray(parsed.forgedElements) ? parsed.forgedElements : [],
      elementPalette: Array.isArray(parsed.elementPalette) && parsed.elementPalette.length
        ? parsed.elementPalette
        : [...DEFAULT_WORKSPACE.elementPalette],
      customMolecules: Array.isArray(parsed.customMolecules) ? parsed.customMolecules : [],
      lastActiveElementZ: Number.isFinite(parsed.lastActiveElementZ) ? parsed.lastActiveElementZ : 6,
      peptideChain: Array.isArray(parsed.peptideChain) ? parsed.peptideChain : [],
      geneticSettings: parsed.geneticSettings && typeof parsed.geneticSettings === 'object'
        ? {
            dna: typeof parsed.geneticSettings.dna === 'string' ? parsed.geneticSettings.dna : '',
            amberAaId: parsed.geneticSettings.amberAaId || null,
            opalAaId: parsed.geneticSettings.opalAaId || null,
          }
        : { ...DEFAULT_WORKSPACE.geneticSettings },
    };
  } catch {
    return { ...DEFAULT_WORKSPACE };
  }
}

let bc = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    bc = new BroadcastChannel(CHANNEL_NAME);
    if (typeof bc.unref === 'function') bc.unref();
  }
} catch {
  bc = null;
}

function writeState(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  if (bc) {
    try { bc.postMessage({ type: 'workspace-update', ts: Date.now() }); } catch {}
  }
}

export function createBridge(depthToScience = '../../') {
  const basePrefix = depthToScience.endsWith('/') ? depthToScience : `${depthToScience}/`;

  function urlFor(appKey, params = {}) {
    const app = ATLAS_APPS.find((a) => a.key === appKey);
    if (!app) return '#';
    const usp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') {
        usp.set(k, String(v));
      }
    }
    const qs = usp.toString();
    return `${basePrefix}${app.rel}${qs ? `?${qs}` : ''}`;
  }

  return {
    urlFor,

    getWorkspace: readState,

    getForgedElements() {
      return readState().forgedElements;
    },

    recordForgedElement({ z, n, e, symbol, name, status }) {
      const ws = readState();
      const filtered = ws.forgedElements.filter((x) => !(x.z === z && x.n === n));
      filtered.unshift({ z, n, e, symbol, name, status, ts: Date.now() });
      ws.forgedElements = filtered.slice(0, 24);
      ws.lastActiveElementZ = z;
      if (symbol && !ws.elementPalette.includes(symbol)) {
        ws.elementPalette = [...ws.elementPalette, symbol].slice(-16);
      }
      writeState(ws);
      return ws;
    },

    getElementPalette() {
      return readState().elementPalette;
    },

    setElementPalette(symbols) {
      const ws = readState();
      ws.elementPalette = [...new Set(symbols.filter(Boolean))].slice(0, 18);
      writeState(ws);
      return ws.elementPalette;
    },

    togglePaletteElement(symbol) {
      const ws = readState();
      const set = new Set(ws.elementPalette);
      if (set.has(symbol) && set.size > 1) set.delete(symbol);
      else set.add(symbol);
      ws.elementPalette = [...set];
      writeState(ws);
      return ws.elementPalette;
    },

    setLastActiveElementZ(z) {
      const ws = readState();
      ws.lastActiveElementZ = z;
      writeState(ws);
    },

    getCustomMolecules() {
      return readState().customMolecules;
    },

    saveCustomMolecule(molRecord) {
      const ws = readState();
      const filtered = ws.customMolecules.filter((m) => m.id !== molRecord.id);
      filtered.unshift({ ...molRecord, ts: Date.now() });
      ws.customMolecules = filtered.slice(0, 20);
      writeState(ws);
      return ws.customMolecules;
    },

    deleteCustomMolecule(id) {
      const ws = readState();
      ws.customMolecules = ws.customMolecules.filter((m) => m.id !== id);
      writeState(ws);
      return ws.customMolecules;
    },

    getPeptideChain() {
      return readState().peptideChain;
    },

    setPeptideChain(chain) {
      const ws = readState();
      ws.peptideChain = Array.isArray(chain) ? chain.slice(0, 80) : [];
      writeState(ws);
      return ws.peptideChain;
    },

    appendPeptideResidue(res) {
      const ws = readState();
      ws.peptideChain = [...ws.peptideChain, res].slice(-80);
      writeState(ws);
      return ws.peptideChain;
    },

    getGeneticSettings() {
      return readState().geneticSettings;
    },

    setGeneticSettings(patch) {
      const ws = readState();
      ws.geneticSettings = { ...ws.geneticSettings, ...patch };
      writeState(ws);
      return ws.geneticSettings;
    },

    onWorkspaceSync(callback) {
      const onStorage = (ev) => {
        if (ev.key === STORAGE_KEY) callback(readState());
      };
      window.addEventListener('storage', onStorage);
      const onMsg = () => callback(readState());
      if (bc) bc.addEventListener('message', onMsg);
      return () => {
        window.removeEventListener('storage', onStorage);
        if (bc) bc.removeEventListener('message', onMsg);
      };
    },
  };
}

/**
 * Mounts an accessible Matter Scale navigation toolbar (`role="toolbar"`)
 * with native `focusgroup="toolbar wrap"` and a roving-tabindex fallback.
 */
export function mountAtlasNav(container, currentAppKey, bridge) {
  const topBar = document.querySelector('.top-bar');
  if (topBar && typeof ResizeObserver !== 'undefined') {
    const syncTop = () => {
      const rect = topBar.getBoundingClientRect();
      document.documentElement.style.setProperty('--topbar-h', `${Math.ceil(rect.bottom)}px`);
    };
    new ResizeObserver(syncTop).observe(topBar);
    syncTop();
  }
  if (!container) return;
  container.classList.add('atlas-nav');
  container.setAttribute('role', 'toolbar');
  container.setAttribute('aria-label', 'Matter scale navigation');
  container.setAttribute('focusgroup', 'toolbar wrap');

  container.innerHTML = ATLAS_APPS.map((app) => {
    const isCurrent = app.key === currentAppKey;
    return `<a class="atlas-nav__link" href="${bridge.urlFor(app.key)}"${isCurrent ? ' aria-current="page"' : ''} title="${app.label} (${app.scale})">${app.short}</a>`;
  }).join('');

  // Roving tabindex fallback only when native focusgroup is unsupported
  if (!('focusGroup' in HTMLElement.prototype)) {
    const items = [...container.querySelectorAll('a')];
    const activeIdx = Math.max(0, items.findIndex((el) => el.getAttribute('aria-current') === 'page'));
    items.forEach((el, i) => { el.tabIndex = i === activeIdx ? 0 : -1; });
    container.addEventListener('focusin', ({ target }) => {
      if (items.includes(target)) {
        items.forEach((el) => { el.tabIndex = el === target ? 0 : -1; });
      }
    });
    container.addEventListener('keydown', (e) => {
      const idx = items.indexOf(document.activeElement);
      if (idx === -1) return;
      let next = -1;
      if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = items.length - 1;
      if (next !== -1) {
        e.preventDefault();
        items[next].focus();
      }
    });
  }
}
