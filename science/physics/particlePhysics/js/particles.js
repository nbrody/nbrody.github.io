import { ELEMENT_BY_Z, computeIsotopeStability } from '../../../shared/elementsData.js';

/**
 * Standard Model 17 fundamental particles (full quantum numbers & decays),
 * 32 hadron recipes (octet, decuplet, mesons, heavy & exotic),
 * 5 stellar/accelerator fusion chains, and radioactive decay simulator.
 * Pure ES module (no DOM or Three.js dependencies).
 */

export const PARTICLE_FAMILIES = {
  quark:  { label: 'Quarks',       color: '#ff6b8b', visualSummary: 'Spin-$\\tfrac{1}{2}$ precessing fermion core surrounded by $SU(3)_c$ RGB color-charge confinement loops.', desc: 'Strongly interacting fermions carrying color charge (R/G/B) and fractional electric charge.' },
  lepton: { label: 'Leptons',      color: '#6ef3c4', visualSummary: 'Spin-$\\tfrac{1}{2}$ core with generation shells & radial EM flux (or left-handed helical neutrino wave packet).', desc: 'Electroweak fermions (charged leptons & neutrinos) immune to the strong force.' },
  boson:  { label: 'Gauge Bosons', color: '#ffd166', visualSummary: 'Distinct propagator geometry: $\\mathbf{E}\\perp\\mathbf{B}$ light wave ($\\gamma$), QCD coiled spring ($g$), or 3-polarization massive vector triad ($W^\\pm, Z^0$).', desc: 'Spin-1 force carriers mediating strong, electromagnetic, and weak interactions.' },
  higgs:  { label: 'Scalar Boson', color: '#f39bd2', visualSummary: 'Spin-0 isotropic radial scalar pulse inside the $V(\\phi)$ symmetry-breaking Mexican-hat potential.', desc: 'Spin-0 excitation of the Higgs field conferring rest mass via symmetry breaking.' },
};

export const FUNDAMENTAL_PARTICLES = [
  // Quarks (6)
  {
    id: 'u', name: 'Up Quark', symbol: 'u', tex: 'u', antiTex: '\\bar{u}',
    family: 'quark', gen: 1, massMeV: 2.16, massTex: '2.16\\;\\mathrm{MeV}/c^2',
    charge: 2 / 3, chargeTex: '+\\tfrac{2}{3}e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '+1/2', hypercharge: '+1/3', baryonNum: '+1/3', leptonNum: '0',
    lifetime: 'Confined (Stable in p)', force: 'Strong, EM, Weak', colorCharge: 'R / G / B', year: 1964, color: '#ff6b8b',
    decays: [{ eqTex: 'u \\to d + e^+ + \\nu_e\\;(\\text{bound } \\beta^+)', mediator: 'W^+', prob: 'Bound only' }],
    visualModel: 'Dirac spin-$\\tfrac{1}{2}$ fermion core with precessing spin vector ($54.7^\\circ$ quantum cone) and three $SU(3)_c$ RGB color-confinement flux loops.',
    note: 'Lightest quark; pairs as uud in protons and udd in neutrons inside every atomic nucleus.',
  },
  {
    id: 'c', name: 'Charm Quark', symbol: 'c', tex: 'c', antiTex: '\\bar{c}',
    family: 'quark', gen: 2, massMeV: 1270, massTex: '1.27\\;\\mathrm{GeV}/c^2',
    charge: 2 / 3, chargeTex: '+\\tfrac{2}{3}e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '0', hypercharge: '+4/3', baryonNum: '+1/3', leptonNum: '0',
    lifetime: '~10⁻¹² s (in D mesons)', force: 'Strong, EM, Weak', colorCharge: 'R / G / B', year: 1974, color: '#ff7fa1',
    decays: [{ eqTex: 'c \\to s + W^{+*} \\to s + e^+ + \\nu_e', mediator: 'W^+', prob: '~95%' }],
    visualModel: 'Second-generation spin-$\\tfrac{1}{2}$ quark core (scaled radius) with $54.7^\\circ$ precessing spin vector and $SU(3)_c$ RGB confinement loops.',
    note: 'Second-generation +2/3 quark discovered via the J/\\psi charmonium resonance (November Revolution).',
  },
  {
    id: 't', name: 'Top Quark', symbol: 't', tex: 't', antiTex: '\\bar{t}',
    family: 'quark', gen: 3, massMeV: 172760, massTex: '172.8\\;\\mathrm{GeV}/c^2',
    charge: 2 / 3, chargeTex: '+\\tfrac{2}{3}e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '0', hypercharge: '+4/3', baryonNum: '+1/3', leptonNum: '0',
    lifetime: '5 × 10⁻²⁵ s', force: 'Strong, EM, Weak', colorCharge: 'R / G / B', year: 1995, color: '#ff4f79',
    decays: [{ eqTex: 't \\to b + W^+', mediator: 'W^+', prob: '~99.8%' }],
    visualModel: 'Heavy third-generation spin-$\\tfrac{1}{2}$ core with an intense Higgs-Yukawa mass corona ($y_t \\approx 1$), $54.7^\\circ$ spin vector, and RGB QCD loops.',
    note: 'Heaviest elementary particle (~173 GeV, nearly a gold atom); decays before hadronizing.',
  },
  {
    id: 'd', name: 'Down Quark', symbol: 'd', tex: 'd', antiTex: '\\bar{d}',
    family: 'quark', gen: 1, massMeV: 4.67, massTex: '4.67\\;\\mathrm{MeV}/c^2',
    charge: -1 / 3, chargeTex: '-\\tfrac{1}{3}e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '-1/2', hypercharge: '+1/3', baryonNum: '+1/3', leptonNum: '0',
    lifetime: '14.7 min (free n)', force: 'Strong, EM, Weak', colorCharge: 'R / G / B', year: 1964, color: '#ff9f59',
    decays: [{ eqTex: 'd \\to u + e^- + \\bar{\\nu}_e', mediator: 'W^-', prob: 'β⁻ decay' }],
    visualModel: 'Spin-$\\tfrac{1}{2}$ fermion core with precessing spin vector and $SU(3)_c$ RGB color-triplet confinement arcs.',
    note: 'Second lightest quark; β⁻ neutron decay converts a down quark into an up quark via a W⁻ boson.',
  },
  {
    id: 's', name: 'Strange Quark', symbol: 's', tex: 's', antiTex: '\\bar{s}',
    family: 'quark', gen: 2, massMeV: 93.4, massTex: '93.4\\;\\mathrm{MeV}/c^2',
    charge: -1 / 3, chargeTex: '-\\tfrac{1}{3}e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '0', hypercharge: '-2/3', baryonNum: '+1/3', leptonNum: '0',
    lifetime: '~10⁻¹⁰ s (in K, Λ)', force: 'Strong, EM, Weak', colorCharge: 'R / G / B', year: 1964, color: '#ffb578',
    decays: [{ eqTex: 's \\to u + e^- + \\bar{\\nu}_e', mediator: 'W^-', prob: 'Cabibbo suppressed' }],
    visualModel: 'Second-generation spin-$\\tfrac{1}{2}$ fermion core with $54.7^\\circ$ spin vector and three strong-force RGB color-charge flux loops.',
    note: 'Gives kaons and Λ/Σ hyperons anomalously long lifetimes before weak flavor-changing decay.',
  },
  {
    id: 'b', name: 'Bottom Quark', symbol: 'b', tex: 'b', antiTex: '\\bar{b}',
    family: 'quark', gen: 3, massMeV: 4180, massTex: '4.18\\;\\mathrm{GeV}/c^2',
    charge: -1 / 3, chargeTex: '-\\tfrac{1}{3}e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '0', hypercharge: '-2/3', baryonNum: '+1/3', leptonNum: '0',
    lifetime: '~1.5 × 10⁻¹² s', force: 'Strong, EM, Weak', colorCharge: 'R / G / B', year: 1977, color: '#f5823b',
    decays: [{ eqTex: 'b \\to c + W^{-*}', mediator: 'W^-', prob: '~99%' }],
    visualModel: 'Third-generation spin-$\\tfrac{1}{2}$ core with $54.7^\\circ$ spin-precession arrow and RGB $SU(3)_c$ color-confinement braids.',
    note: 'Key probe of matter-antimatter CP violation and dominant Higgs decay channel (H → b b̄).',
  },

  // Leptons (6)
  {
    id: 'e', name: 'Electron', symbol: 'e⁻', tex: 'e^-', antiTex: 'e^+',
    family: 'lepton', gen: 1, massMeV: 0.511, massTex: '0.511\\;\\mathrm{MeV}/c^2',
    charge: -1, chargeTex: '-e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '-1/2', hypercharge: '-1', baryonNum: '0', leptonNum: '+1 (L_e)',
    lifetime: 'Stable (> 6.6×10²⁸ y)', force: 'EM, Weak', colorCharge: 'None', year: 1897, color: '#6ef3c4',
    decays: [{ eqTex: 'e^- + e^+ \\to \\gamma + \\gamma', mediator: 'e^- / \\gamma', prob: 'Stable (Annihilation)' }],
    visualModel: 'Color-neutral spin-$\\tfrac{1}{2}$ Dirac core surrounded by 1st-generation shell and isotropic $U(1)_{\\mathrm{EM}}$ radial electric field vectors.',
    note: 'Lightest charged lepton; forms atomic electron shells governing every chemical bond.',
  },
  {
    id: 'mu', name: 'Muon', symbol: 'μ⁻', tex: '\\mu^-', antiTex: '\\mu^+',
    family: 'lepton', gen: 2, massMeV: 105.66, massTex: '105.66\\;\\mathrm{MeV}/c^2',
    charge: -1, chargeTex: '-e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '-1/2', hypercharge: '-1', baryonNum: '0', leptonNum: '+1 (L_μ)',
    lifetime: '2.197 μs', force: 'EM, Weak', colorCharge: 'None', year: 1936, color: '#4dd6f0',
    decays: [{ eqTex: '\\mu^- \\to e^- + \\bar{\\nu}_e + \\nu_\\mu', mediator: 'W^-', prob: '~100%' }],
    visualModel: 'Color-neutral spin-$\\tfrac{1}{2}$ Dirac core with 2 nested generation shells and radial $U(1)_{\\mathrm{EM}}$ electric flux needles.',
    note: 'Heavy cousin of the electron (207× mass); cosmic-ray muons reach sea level via relativistic time dilation.',
  },
  {
    id: 'tau', name: 'Tau', symbol: 'τ⁻', tex: '\\tau^-', antiTex: '\\tau^+',
    family: 'lepton', gen: 3, massMeV: 1776.86, massTex: '1.777\\;\\mathrm{GeV}/c^2',
    charge: -1, chargeTex: '-e', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '-1/2', hypercharge: '-1', baryonNum: '0', leptonNum: '+1 (L_τ)',
    lifetime: '2.90 × 10⁻¹³ s', force: 'EM, Weak', colorCharge: 'None', year: 1975, color: '#5ca9ff',
    decays: [
      { eqTex: '\\tau^- \\to \\pi^- + \\nu_\\tau', mediator: 'W^-', prob: '~10.8%' },
      { eqTex: '\\tau^- \\to e^- + \\bar{\\nu}_e + \\nu_\\tau', mediator: 'W^-', prob: '~17.8%' },
    ],
    visualModel: 'Heavy spin-$\\tfrac{1}{2}$ Dirac core with 3 nested generation shells and radial $U(1)_{\\mathrm{EM}}$ electric field needles.',
    note: 'Only lepton heavy enough to decay into hadrons (pions and kaons) as well as lighter leptons.',
  },
  {
    id: 'nue', name: 'Electron Neutrino', symbol: 'νₑ', tex: '\\nu_e', antiTex: '\\bar{\\nu}_e',
    family: 'lepton', gen: 1, massMeV: 0.000001, massTex: '< 0.8\\;\\mathrm{eV}/c^2',
    charge: 0, chargeTex: '0', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '+1/2', hypercharge: '-1', baryonNum: '0', leptonNum: '+1 (L_e)',
    lifetime: 'Stable (Oscillates)', force: 'Weak', colorCharge: 'None', year: 1956, color: '#9cf7da',
    decays: [{ eqTex: '\\nu_e \\leftrightarrow \\nu_\\mu \\leftrightarrow \\nu_\\tau', mediator: 'PMNS Mixing', prob: 'Oscillation' }],
    visualModel: 'Translucent, near-massless wave-packet core wrapped in a left-handed chiral weak helix ($\\mathbf{S}\\cdot\\hat{\\mathbf{p}}<0$) shimmering across flavors.',
    note: 'Ghostly neutral fermion emitted in solar pp fusion and nuclear beta decay.',
  },
  {
    id: 'numu', name: 'Muon Neutrino', symbol: 'ν_μ', tex: '\\nu_\\mu', antiTex: '\\bar{\\nu}_\\mu',
    family: 'lepton', gen: 2, massMeV: 0.000001, massTex: '< 0.17\\;\\mathrm{MeV}/c^2',
    charge: 0, chargeTex: '0', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '+1/2', hypercharge: '-1', baryonNum: '0', leptonNum: '+1 (L_μ)',
    lifetime: 'Stable (Oscillates)', force: 'Weak', colorCharge: 'None', year: 1962, color: '#8de2f7',
    decays: [{ eqTex: '\\pi^+ \\to \\mu^+ + \\nu_\\mu', mediator: 'W^+', prob: 'Production' }],
    visualModel: '2nd-flavor translucent neutrino packet with left-handed helical chirality ribbon and PMNS flavor-oscillation phase shimmer.',
    note: 'Second-generation neutrino produced alongside muons in pion decays and neutrino beams.',
  },
  {
    id: 'nutau', name: 'Tau Neutrino', symbol: 'ν_τ', tex: '\\nu_\\tau', antiTex: '\\bar{\\nu}_\\tau',
    family: 'lepton', gen: 3, massMeV: 0.000001, massTex: '< 18.2\\;\\mathrm{MeV}/c^2',
    charge: 0, chargeTex: '0', spin: '1/2', spinTex: '\\tfrac{1}{2}',
    isospin: '+1/2', hypercharge: '-1', baryonNum: '0', leptonNum: '+1 (L_τ)',
    lifetime: 'Stable (Oscillates)', force: 'Weak', colorCharge: 'None', year: 2000, color: '#94beff',
    decays: [{ eqTex: '\\nu_\\tau + n \\to \\tau^- + p', mediator: 'W^+', prob: 'Charged current' }],
    visualModel: '3rd-flavor ghostly wave packet with 3rd-harmonic left-handed chiral ribbon illustrating PMNS flavor mixing.',
    note: 'Final Standard Model lepton directly observed at Fermilab’s DONUT experiment.',
  },

  // Gauge Bosons (4)
  {
    id: 'g', name: 'Gluon', symbol: 'g', tex: 'g', antiTex: 'g',
    family: 'boson', gen: 1, massMeV: 0, massTex: '0\\;(\\text{Massless})',
    charge: 0, chargeTex: '0', spin: '1', spinTex: '1',
    isospin: '0', hypercharge: '0', baryonNum: '0', leptonNum: '0',
    lifetime: 'Confined', force: 'Strong', colorCharge: '8 Color Octet', year: 1979, color: '#ffd166',
    decays: [{ eqTex: 'g \\to q + \\bar{q}\\;(\\text{or } g + g)', mediator: 'QCD', prob: 'Self-coupling' }],
    visualModel: 'Feynman QCD coiled helical spring carrying continuous $SU(3)_c$ color-to-anticolor flux between color-charged endpoints.',
    note: 'Massless self-interacting strong force carrier generating ~99% of proton and neutron mass via QCD binding energy.',
  },
  {
    id: 'gamma', name: 'Photon', symbol: 'γ', tex: '\\gamma', antiTex: '\\gamma',
    family: 'boson', gen: 1, massMeV: 0, massTex: '0\\;(\\text{Massless})',
    charge: 0, chargeTex: '0', spin: '1', spinTex: '1',
    isospin: '0', hypercharge: '0', baryonNum: '0', leptonNum: '0',
    lifetime: 'Stable', force: 'Electromagnetic', colorCharge: 'None', year: 1905, color: '#ffe680',
    decays: [{ eqTex: '\\gamma + \\gamma \\to e^- + e^+\\;(E > 1.022\\;\\mathrm{MeV})', mediator: 'QED', prob: 'Pair production' }],
    visualModel: 'Massless spin-1 quantized electromagnetic wave packet: orthogonal transverse electric ($\\mathbf{E}$) and magnetic ($\\mathbf{B}$) waves propagating along $\\mathbf{k}$.',
    note: 'Massless quantum of light binding electrons to atomic nuclei and driving optical atomic spectra.',
  },
  {
    id: 'Z', name: 'Z Boson', symbol: 'Z⁰', tex: 'Z^0', antiTex: 'Z^0',
    family: 'boson', gen: 2, massMeV: 91187.6, massTex: '91.19\\;\\mathrm{GeV}/c^2',
    charge: 0, chargeTex: '0', spin: '1', spinTex: '1',
    isospin: '0', hypercharge: '0', baryonNum: '0', leptonNum: '0',
    lifetime: '2.6 × 10⁻²⁵ s', force: 'Weak', colorCharge: 'None', year: 1983, color: '#f5b041',
    decays: [
      { eqTex: 'Z^0 \\to q + \\bar{q}', mediator: 'Weak NC', prob: '~69.9%' },
      { eqTex: 'Z^0 \\to \\ell^+ + \\ell^-', mediator: 'Weak NC', prob: '~10.1%' },
    ],
    visualModel: 'Massive short-range Yukawa weak boson ($e^{-M_Z r}/r$) with 3 orthogonal spin-1 polarization axes ($m_s = -1,0,+1$) and neutral weak-current rings.',
    note: 'Massive neutral weak mediator whose invisible width proved there are exactly 3 light neutrino generations.',
  },
  {
    id: 'W', name: 'W± Boson', symbol: 'W±', tex: 'W^\\pm', antiTex: 'W^\\mp',
    family: 'boson', gen: 2, massMeV: 80377, massTex: '80.38\\;\\mathrm{GeV}/c^2',
    charge: 1, chargeTex: '\\pm e', spin: '1', spinTex: '1',
    isospin: '±1', hypercharge: '0', baryonNum: '0', leptonNum: '0',
    lifetime: '3.2 × 10⁻²⁵ s', force: 'Weak', colorCharge: 'None', year: 1983, color: '#ffae42',
    decays: [
      { eqTex: 'W^+ \\to \\ell^+ + \\nu_\\ell', mediator: 'Weak CC', prob: '~32.4%' },
      { eqTex: 'W^+ \\to u + \\bar{d}', mediator: 'Weak CC', prob: '~67.6%' },
    ],
    visualModel: 'Massive spin-1 Yukawa vector core with 3 polarization axes and asymmetric chiral $\\pm e$ dipole arcs illustrating parity-violating flavor change.',
    note: 'Charged weak mediator capable of changing quark flavors (u ↔ d) in radioactive beta decay and solar fusion.',
  },

  // Higgs Boson (1)
  {
    id: 'H', name: 'Higgs Boson', symbol: 'H⁰', tex: 'H^0', antiTex: 'H^0',
    family: 'higgs', gen: 3, massMeV: 125250, massTex: '125.25\\;\\mathrm{GeV}/c^2',
    charge: 0, chargeTex: '0', spin: '0', spinTex: '0',
    isospin: '-1/2', hypercharge: '+1', baryonNum: '0', leptonNum: '0',
    lifetime: '1.56 × 10⁻²² s', force: 'Higgs / Yukawa', colorCharge: 'None', year: 2012, color: '#f39bd2',
    decays: [
      { eqTex: 'H^0 \\to b + \\bar{b}', mediator: 'Yukawa', prob: '~58.2%' },
      { eqTex: 'H^0 \\to \\gamma + \\gamma\\;(\\text{loop})', mediator: 't / W loop', prob: '~0.23%' },
    ],
    visualModel: 'Spin-0 scalar excitation (no spin arrow): isotropic pulsing Yukawa waves suspended in the Mexican-hat potential $V(\\phi) = -\\mu^2|\\phi|^2 + \\lambda|\\phi|^4$.',
    note: 'Spin-0 excitation of the pervasive Higgs field that gives W/Z bosons, quarks, and charged leptons their rest mass.',
  },
];

export const QUARK_INGREDIENTS = {
  u:     { label: 'u (+2/3)',  tex: 'u',        charge: 2 / 3,  baryon: 1 / 3, s: 0,  c: 0,  color: '#ff6b8b', anti: false },
  d:     { label: 'd (−1/3)',  tex: 'd',        charge: -1 / 3, baryon: 1 / 3, s: 0,  c: 0,  color: '#ff9f59', anti: false },
  s:     { label: 's (−1/3)',  tex: 's',        charge: -1 / 3, baryon: 1 / 3, s: -1, c: 0,  color: '#ffb578', anti: false },
  c:     { label: 'c (+2/3)',  tex: 'c',        charge: 2 / 3,  baryon: 1 / 3, s: 0,  c: 1,  color: '#ff7fa1', anti: false },
  b:     { label: 'b (−1/3)',  tex: 'b',        charge: -1 / 3, baryon: 1 / 3, s: 0,  c: 0,  color: '#f5823b', anti: false },
  ubar:  { label: 'ū (−2/3)',  tex: '\\bar{u}', charge: -2 / 3, baryon: -1 / 3, s: 0, c: 0,  color: '#6ef3c4', anti: true },
  dbar:  { label: 'd̄ (+1/3)',  tex: '\\bar{d}', charge: 1 / 3,  baryon: -1 / 3, s: 0, c: 0,  color: '#8ab4ff', anti: true },
  sbar:  { label: 's̄ (+1/3)',  tex: '\\bar{s}', charge: 1 / 3,  baryon: -1 / 3, s: 1, c: 0,  color: '#b48eff', anti: true },
  cbar:  { label: 'c̄ (−2/3)',  tex: '\\bar{c}', charge: -2 / 3, baryon: -1 / 3, s: 0, c: -1, color: '#f39bd2', anti: true },
  bbar:  { label: 'b̄ (+1/3)',  tex: '\\bar{b}', charge: 1 / 3,  baryon: -1 / 3, s: 0, c: 0,  color: '#ffd166', anti: true },
};

export const HADRON_RECIPES = [
  // Baryon Octet (J=1/2)
  { id: 'proton',   name: 'Proton',          nameTex: 'p^+',          quarks: ['u', 'u', 'd'],           quarksTex: 'uud',               charge: 1,  baryon: 1, strangeness: 0,  charm: 0, spin: '1/2', massMeV: 938.27, note: 'Stable baryon (uud) defining atomic number Z.' },
  { id: 'neutron',  name: 'Neutron',         nameTex: 'n^0',          quarks: ['u', 'd', 'd'],           quarksTex: 'udd',               charge: 0,  baryon: 1, strangeness: 0,  charm: 0, spin: '1/2', massMeV: 939.57, note: 'Neutral baryon (udd) stabilizing nuclei against proton repulsion.' },
  { id: 'lambda0',  name: 'Lambda⁰',         nameTex: '\\Lambda^0',   quarks: ['u', 'd', 's'],           quarksTex: 'uds',               charge: 0,  baryon: 1, strangeness: -1, charm: 0, spin: '1/2', massMeV: 1115.68, note: 'Isospin-0 strange baryon containing one up, down, and strange quark.' },
  { id: 'sigmaP',   name: 'Sigma⁺',          nameTex: '\\Sigma^+',    quarks: ['u', 'u', 's'],           quarksTex: 'uus',               charge: 1,  baryon: 1, strangeness: -1, charm: 0, spin: '1/2', massMeV: 1189.37, note: 'Strange baryon octet member decaying to p + π⁰ or n + π⁺.' },
  { id: 'sigmaM',   name: 'Sigma⁻',          nameTex: '\\Sigma^-',    quarks: ['d', 'd', 's'],           quarksTex: 'dds',               charge: -1, baryon: 1, strangeness: -1, charm: 0, spin: '1/2', massMeV: 1197.45, note: 'Negatively charged strange baryon (dds).' },
  { id: 'xi0',      name: 'Xi⁰ (Cascade)',   nameTex: '\\Xi^0',       quarks: ['u', 's', 's'],           quarksTex: 'uss',               charge: 0,  baryon: 1, strangeness: -2, charm: 0, spin: '1/2', massMeV: 1314.86, note: 'Doubly strange cascade baryon decaying sequentially via Λ⁰.' },
  { id: 'xiM',      name: 'Xi⁻ (Cascade)',   nameTex: '\\Xi^-',       quarks: ['d', 's', 's'],           quarksTex: 'dss',               charge: -1, baryon: 1, strangeness: -2, charm: 0, spin: '1/2', massMeV: 1321.71, note: 'Doubly strange negatively charged cascade baryon.' },

  // Baryon Decuplet (J=3/2) & Heavy Baryons
  { id: 'deltaPP',  name: 'Delta⁺⁺',         nameTex: '\\Delta^{++}', quarks: ['u', 'u', 'u'],           quarksTex: 'uuu',               charge: 2,  baryon: 1, strangeness: 0,  charm: 0, spin: '3/2', massMeV: 1232.0, note: 'Spin-3/2 resonance whose three identical u quarks proved QCD color charge.' },
  { id: 'deltaM',   name: 'Delta⁻',          nameTex: '\\Delta^-',    quarks: ['d', 'd', 'd'],           quarksTex: 'ddd',               charge: -1, baryon: 1, strangeness: 0,  charm: 0, spin: '3/2', massMeV: 1232.0, note: 'Symmetric ddd spin-3/2 baryon resonance.' },
  { id: 'omegaM',   name: 'Omega⁻',          nameTex: '\\Omega^-',    quarks: ['s', 's', 's'],           quarksTex: 'sss',               charge: -1, baryon: 1, strangeness: -3, charm: 0, spin: '3/2', massMeV: 1672.45, note: 'Triumph of Gell-Mann’s Eightfold Way prediction (1964): triply strange sss.' },
  { id: 'lambdaC',  name: 'Charmed Lambda',  nameTex: '\\Lambda_c^+', quarks: ['u', 'd', 'c'],           quarksTex: 'udc',               charge: 1,  baryon: 1, strangeness: 0,  charm: 1, spin: '1/2', massMeV: 2286.46, note: 'Lightest charmed baryon.' },
  { id: 'lambdaB',  name: 'Bottom Lambda',   nameTex: '\\Lambda_b^0', quarks: ['u', 'd', 'b'],           quarksTex: 'udb',               charge: 0,  baryon: 1, strangeness: 0,  charm: 0, spin: '1/2', massMeV: 5619.6, note: 'Neutral bottom baryon used to study heavy-quark decay asymmetry.' },

  // Mesons (q qbar)
  { id: 'piPlus',   name: 'Pion⁺',           nameTex: '\\pi^+',       quarks: ['u', 'dbar'],             quarksTex: 'u\\bar{d}',         charge: 1,  baryon: 0, strangeness: 0,  charm: 0, spin: '0',   massMeV: 139.57, note: 'Lightest charged meson mediating the residual strong nuclear force.' },
  { id: 'piMinus',  name: 'Pion⁻',           nameTex: '\\pi^-',       quarks: ['d', 'ubar'],             quarksTex: 'd\\bar{u}',         charge: -1, baryon: 0, strangeness: 0,  charm: 0, spin: '0',   massMeV: 139.57, note: 'Negatively charged pion decaying into μ⁻ + ν̄_μ.' },
  { id: 'piZero',   name: 'Pion⁰',           nameTex: '\\pi^0',       quarks: ['u', 'ubar'],             quarksTex: 'u\\bar{u}',         charge: 0,  baryon: 0, strangeness: 0,  charm: 0, spin: '0',   massMeV: 134.98, note: 'Neutral pion decaying electromagnetically into two gamma photons (γγ).' },
  { id: 'kPlus',    name: 'Kaon⁺',           nameTex: 'K^+',          quarks: ['u', 'sbar'],             quarksTex: 'u\\bar{s}',         charge: 1,  baryon: 0, strangeness: 1,  charm: 0, spin: '0',   massMeV: 493.68, note: 'Strange meson key to discovering parity & CP symmetry violation.' },
  { id: 'kZero',    name: 'Kaon⁰',           nameTex: 'K^0',          quarks: ['d', 'sbar'],             quarksTex: 'd\\bar{s}',         charge: 0,  baryon: 0, strangeness: 1,  charm: 0, spin: '0',   massMeV: 497.61, note: 'Neutral kaon famous for quantum K⁰–K̄⁰ strangeness oscillations.' },
  { id: 'kMinus',   name: 'Kaon⁻',           nameTex: 'K^-',          quarks: ['s', 'ubar'],             quarksTex: 's\\bar{u}',         charge: -1, baryon: 0, strangeness: -1, charm: 0, spin: '0',   massMeV: 493.68, note: 'Negatively charged strange meson.' },
  { id: 'phi',      name: 'Phi Meson',       nameTex: '\\phi(1020)',  quarks: ['s', 'sbar'],             quarksTex: 's\\bar{s}',         charge: 0,  baryon: 0, strangeness: 0,  charm: 0, spin: '1',   massMeV: 1019.46, note: 'Vector strangeonium meson decaying preferentially to K⁺ K⁻ (OZI rule).' },
  { id: 'jpsi',     name: 'J/ψ Meson',       nameTex: 'J/\\psi',      quarks: ['c', 'cbar'],             quarksTex: 'c\\bar{c}',         charge: 0,  baryon: 0, strangeness: 0,  charm: 0, spin: '1',   massMeV: 3096.9, note: 'Charmonium discovery (1974) that proved the existence of the charm quark.' },
  { id: 'upsilon',  name: 'Upsilon',         nameTex: '\\Upsilon(1S)',quarks: ['b', 'bbar'],             quarksTex: 'b\\bar{b}',         charge: 0,  baryon: 0, strangeness: 0,  charm: 0, spin: '1',   massMeV: 9460.3, note: 'Bottomonium bound state discovered at Fermilab in 1977.' },
  { id: 'dPlus',    name: 'D⁺ Meson',        nameTex: 'D^+',          quarks: ['c', 'dbar'],             quarksTex: 'c\\bar{d}',         charge: 1,  baryon: 0, strangeness: 0,  charm: 1, spin: '0',   massMeV: 1869.66, note: 'Open-charm pseudoscalar meson.' },
  { id: 'dS',       name: 'Ds⁺ Meson',       nameTex: 'D_s^+',        quarks: ['c', 'sbar'],             quarksTex: 'c\\bar{s}',         charge: 1,  baryon: 0, strangeness: 1,  charm: 1, spin: '0',   massMeV: 1968.35, note: 'Charm-strange meson.' },
  { id: 'bPlus',    name: 'B⁺ Meson',        nameTex: 'B^+',          quarks: ['u', 'bbar'],             quarksTex: 'u\\bar{b}',         charge: 1,  baryon: 0, strangeness: 0,  charm: 0, spin: '0',   massMeV: 5279.34, note: 'Open-bottom meson probed at LHCb and Belle II.' },
  { id: 'bZero',    name: 'B⁰ Meson',        nameTex: 'B^0',          quarks: ['d', 'bbar'],             quarksTex: 'd\\bar{b}',         charge: 0,  baryon: 0, strangeness: 0,  charm: 0, spin: '0',   massMeV: 5279.66, note: 'Neutral B meson exhibiting large matter-antimatter CP asymmetry.' },
  { id: 'bS',       name: 'Bs⁰ Meson',       nameTex: 'B_s^0',        quarks: ['s', 'bbar'],             quarksTex: 's\\bar{b}',         charge: 0,  baryon: 0, strangeness: -1, charm: 0, spin: '0',   massMeV: 5366.88, note: 'Strange-bottom meson oscillating trillions of times per second.' },

  // Exotic Multiquark Hadrons
  { id: 'tccPlus',  name: 'Tetraquark',      nameTex: 'T_{cc}^+',     quarks: ['c', 'c', 'ubar', 'dbar'],quarksTex: 'cc\\bar{u}\\bar{d}',charge: 1,  baryon: 0, strangeness: 0,  charm: 2, spin: '1',   massMeV: 3875.1, note: 'Doubly charmed exotic tetraquark discovered at LHCb (2021).' },
  { id: 'pcPlus',   name: 'Pentaquark',      nameTex: 'P_c^+',        quarks: ['u', 'u', 'd', 'c', 'cbar'],quarksTex: 'uudc\\bar{c}',   charge: 1,  baryon: 1, strangeness: 0,  charm: 0, spin: '3/2', massMeV: 4440.3, note: 'Five-quark charmonium-pentaquark exotic baryon discovered at LHCb.' },
];

export const NUCLEAR_PRESETS = [
  { label: '¹H',   z: 1,  n: 0,   e: 1 },
  { label: '⁴He',  z: 2,  n: 2,   e: 2 },
  { label: '¹²C',  z: 6,  n: 6,   e: 6 },
  { label: '¹⁴C',  z: 6,  n: 8,   e: 6 },
  { label: '¹⁴N',  z: 7,  n: 7,   e: 7 },
  { label: '¹⁶O',  z: 8,  n: 8,   e: 8 },
  { label: '³²S',  z: 16, n: 16,  e: 16 },
  { label: '⁵⁶Fe', z: 26, n: 30,  e: 26 },
  { label: '⁷⁹Se', z: 34, n: 45,  e: 34 },
  { label: '¹⁹⁷Au',z: 79, n: 118, e: 79 },
  { label: '²³⁸U', z: 92, n: 146, e: 92 },
];

export const FUSION_CHAINS = [
  {
    id: 'pp',
    name: 'Solar Proton–Proton Chain',
    steps: [
      { z: 1, n: 0, e: 1, eqTex: 'p^+ + p^+ \\to {}^2_1\\mathrm{H} + e^+ + \\nu_e', note: 'Weak conversion of a proton to a neutron powers the Sun.' },
      { z: 1, n: 1, e: 1, eqTex: '{}^2_1\\mathrm{H} + p^+ \\to {}^3_2\\mathrm{He} + \\gamma', note: 'Deuterium fuses rapidly with a proton to form Helium-3.' },
      { z: 2, n: 1, e: 2, eqTex: '{}^3_2\\mathrm{He} + {}^3_2\\mathrm{He} \\to {}^4_2\\mathrm{He} + 2p^+', note: 'Two Helium-3 nuclei merge into ultra-stable Helium-4.' },
      { z: 2, n: 2, e: 2, eqTex: '\\text{Net: } 4p^+ \\to {}^4_2\\mathrm{He} + 2e^+ + 2\\nu_e + 26.7\\;\\mathrm{MeV}', note: 'Completed solar hydrogen burning to Helium-4.' },
    ],
  },
  {
    id: 'tripleAlpha',
    name: 'Triple-Alpha Carbon Synthesis',
    steps: [
      { z: 2, n: 2, e: 2, eqTex: '{}^4_2\\mathrm{He} + {}^4_2\\mathrm{He} \\rightleftharpoons {}^8_4\\mathrm{Be}', note: 'Two alpha particles fuse briefly into unstable Beryllium-8.' },
      { z: 4, n: 4, e: 4, eqTex: '{}^8_4\\mathrm{Be} + {}^4_2\\mathrm{He} \\to {}^{12}_6\\mathrm{C}^* \\to {}^{12}_6\\mathrm{C} + 2\\gamma', note: 'Hoyle state resonance allows a third alpha to forge Carbon-12.' },
      { z: 6, n: 6, e: 6, eqTex: '{}^{12}_6\\mathrm{C} + {}^4_2\\mathrm{He} \\to {}^{16}_8\\mathrm{O} + \\gamma', note: 'Carbon captures another alpha to seed Oxygen-16 for life.' },
      { z: 8, n: 8, e: 8, eqTex: '\\text{Biogenic } {}^{12}_6\\mathrm{C}\\text{ and }{}^{16}_8\\mathrm{O}\\text{ forged!}', note: 'Red giant helium burning creates the C and O backbones of amino acids.' },
    ],
  },
  {
    id: 'alphaLadder',
    name: 'Alpha Ladder to Iron-56',
    steps: [
      { z: 6,  n: 6,  e: 6,  eqTex: '{}^{12}_6\\mathrm{C} \\xrightarrow{+\\alpha} {}^{16}_8\\mathrm{O}', note: 'Start of the massive-star alpha-capture ladder.' },
      { z: 8,  n: 8,  e: 8,  eqTex: '{}^{16}_8\\mathrm{O} \\xrightarrow{+\\alpha} {}^{20}_{10}\\mathrm{Ne}', note: 'Neon burning stage.' },
      { z: 12, n: 12, e: 12, eqTex: '{}^{24}_{12}\\mathrm{Mg} \\xrightarrow{+\\alpha} {}^{28}_{14}\\mathrm{Si}', note: 'Silicon shell burning inside pre-supernova core.' },
      { z: 16, n: 16, e: 16, eqTex: '{}^{32}_{16}\\mathrm{S} \\xrightarrow{+2\\alpha} {}^{40}_{20}\\mathrm{Ca}', note: 'Sulfur & Calcium nucleosynthesis.' },
      { z: 26, n: 30, e: 26, eqTex: '{}^{56}_{28}\\mathrm{Ni} \\xrightarrow{2\\beta^+} {}^{56}_{26}\\mathrm{Fe}', note: 'Iron-56: peak of nuclear binding energy; fusion ends here!' },
    ],
  },
  {
    id: 'cno',
    name: 'CNO Biogenic Catalytic Cycle',
    steps: [
      { z: 6, n: 6, e: 6, eqTex: '{}^{12}_6\\mathrm{C} + p^+ \\to {}^{13}_7\\mathrm{N} + \\gamma', note: 'Carbon-12 captures a proton in hot massive stars.' },
      { z: 7, n: 6, e: 7, eqTex: '{}^{13}_7\\mathrm{N} \\to {}^{13}_6\\mathrm{C} + e^+ + \\nu_e', note: 'Positron emission yields Carbon-13.' },
      { z: 7, n: 7, e: 7, eqTex: '{}^{14}_7\\mathrm{N} + p^+ \\to {}^{15}_8\\mathrm{O} + \\gamma', note: 'Slowest bottleneck step accumulates abundant Nitrogen-14.' },
      { z: 7, n: 8, e: 7, eqTex: '{}^{15}_7\\mathrm{N} + p^+ \\to {}^{12}_6\\mathrm{C} + {}^4_2\\mathrm{He}', note: 'Returns Carbon-12 catalyst and releases Helium-4.' },
    ],
  },
  {
    id: 'superheavy',
    name: 'Superheavy Oganesson Synthesis',
    steps: [
      { z: 20, n: 28, e: 20, eqTex: '{}^{48}_{20}\\mathrm{Ca}\\;\\text{(doubly magic projectile)}', note: 'Neutron-rich Calcium-48 beam accelerated to ~10% speed of light.' },
      { z: 98, n: 151, e: 98, eqTex: '{}^{249}_{98}\\mathrm{Cf} + {}^{48}_{20}\\mathrm{Ca} \\to {}^{297}_{118}\\mathrm{Og}^*', note: 'Hot fusion onto Californium-249 target.' },
      { z: 118, n: 176, e: 118, eqTex: '{}^{297}_{118}\\mathrm{Og}^* \\to {}^{294}_{118}\\mathrm{Og} + 3n', note: 'Three neutrons evaporate leaving Oganesson-294 (Z = 118).' },
    ],
  },
];

export function evaluateQuarkCombo(quarkKeys) {
  let charge = 0;
  let baryon = 0;
  let strangeness = 0;
  let charm = 0;
  for (const k of quarkKeys) {
    const q = QUARK_INGREDIENTS[k];
    if (!q) continue;
    charge += q.charge;
    baryon += q.baryon;
    strangeness += q.s;
    charm += q.c;
  }
  const nQ = quarkKeys.filter((k) => !QUARK_INGREDIENTS[k]?.anti).length;
  const nAnti = quarkKeys.length - nQ;
  let colorNeutral = false;
  if ((quarkKeys.length === 3 && (nQ === 3 || nAnti === 3)) ||
      (quarkKeys.length === 2 && nQ === 1 && nAnti === 1) ||
      (quarkKeys.length === 4 && nQ === 2 && nAnti === 2) ||
      (quarkKeys.length === 5 && nQ === 4 && nAnti === 1)) {
    colorNeutral = true;
  }

  const sortedKey = [...quarkKeys].sort().join('+');
  const matched = HADRON_RECIPES.find((r) => [...r.quarks].sort().join('+') === sortedKey) || null;
  const chR = Math.round(charge * 3) / 3;
  const bR = Math.round(baryon * 3) / 3;
  const quarksTex = quarkKeys.length ? quarkKeys.map((k) => QUARK_INGREDIENTS[k].tex).join('') : '\\varnothing';
  const chargeTex = chR === 0 ? '0' : Number.isInteger(chR) ? `${chR > 0 ? '+' : ''}${chR}e` : `${chR > 0 ? '+' : '-'}\\tfrac{${Math.round(Math.abs(chR) * 3)}}{3}e`;

  return {
    matched,
    charge: chR,
    chargeTex,
    baryon: bR,
    strangeness,
    charm,
    colorNeutral,
    quarksTex,
    kind: quarkKeys.length === 0
      ? 'Vacuum (0 quarks)'
      : matched
        ? matched.name
        : colorNeutral
          ? (quarkKeys.length >= 4 ? 'Exotic Multiquark State' : bR === 1 ? 'Exotic Baryon' : 'Meson State')
          : 'Color-Confined (Unbound)',
    kindTex: matched ? matched.nameTex : quarksTex,
  };
}

export function simulateDecayStep(z, n) {
  const stab = computeIsotopeStability(z, n);
  const el = ELEMENT_BY_Z.get(z);
  const sym = el ? el.symbol : 'X';
  const A = z + n;

  if (stab.stable) {
    return {
      nextZ: z, nextN: n, mode: 'Stable', emitted: null, stable: true,
      eqTex: `{}^{${A}}_{${z}}\\mathrm{${sym}}\\;\\text{is stable}`,
    };
  }

  let nextZ = z, nextN = n, mode = stab.decayMode, emitted = '', emittedTex = '';

  if (stab.decayMode === 'Alpha' || (z >= 84 && Math.abs(n - (el?.commonN ?? stab.idealN)) <= 5)) {
    nextZ = Math.max(1, z - 2);
    nextN = Math.max(0, n - 2);
    mode = 'Alpha';
    emitted = 'α (⁴He)';
    emittedTex = '{}^4_2\\mathrm{He}';
  } else if (stab.decayMode.includes('Beta⁻') || n > stab.idealN) {
    nextZ = Math.min(118, z + 1);
    nextN = Math.max(0, n - 1);
    mode = 'Beta⁻';
    emitted = 'e⁻ + ν̄ₑ';
    emittedTex = 'e^- + \\bar{\\nu}_e';
  } else if (stab.decayMode.includes('Beta⁺') || n < stab.idealN) {
    if (z > 1) {
      nextZ = z - 1;
      nextN = n + 1;
      mode = 'Beta⁺';
      emitted = 'e⁺ + νₑ';
      emittedTex = 'e^+ + \\nu_e';
    } else {
      nextN = 0;
      mode = 'Neutron Emission';
      emitted = 'n⁰';
      emittedTex = 'n^0';
    }
  } else {
    nextZ = Math.max(1, z - 2);
    nextN = Math.max(0, n - 2);
    mode = 'Alpha';
    emitted = 'α (⁴He)';
    emittedTex = '{}^4_2\\mathrm{He}';
  }

  const nextEl = ELEMENT_BY_Z.get(nextZ);
  const nextSym = nextEl ? nextEl.symbol : 'Y';
  const nextA = nextZ + nextN;
  return {
    nextZ,
    nextN,
    mode,
    emitted,
    stable: false,
    eqTex: `{}^{${A}}_{${z}}\\mathrm{${sym}} \\longrightarrow {}^{${nextA}}_{${nextZ}}\\mathrm{${nextSym}} + ${emittedTex}`,
  };
}
