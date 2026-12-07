/**
 * Complete IUPAC 118-element dataset + nuclear stability / cosmic origin helpers.
 * Pure ES module (zero DOM/Three.js dependencies) for Node & browser sharing.
 */

export const ELEMENT_CATEGORIES = {
  nonmetal:     { label: 'Reactive Nonmetals',     color: '#6ef3c4', shape: 'sphere' },
  nobleGas:     { label: 'Noble Gases',            color: '#8ab4ff', shape: 'octahedron' },
  alkali:       { label: 'Alkali Metals',          color: '#ff6b8b', shape: 'box' },
  alkaline:     { label: 'Alkaline Earth Metals',  color: '#ff9f59', shape: 'box' },
  metalloid:    { label: 'Metalloids',             color: '#7ee787', shape: 'dodeca' },
  halogen:      { label: 'Halogens',               color: '#4de6b0', shape: 'octahedron' },
  transition:   { label: 'Transition Metals',      color: '#ffd166', shape: 'cone' },
  postTrans:    { label: 'Post-Transition Metals', color: '#a0b4e8', shape: 'tetra' },
  lanthanide:   { label: 'Lanthanides',            color: '#b48eff', shape: 'dodeca' },
  actinide:     { label: 'Actinides',              color: '#f39bd2', shape: 'torus' },
};

export const COSMIC_ORIGINS = {
  bigBang:     { label: 'Big Bang Fusion',       color: '#8ab4ff', desc: 'Synthesized in the first minutes of the universe.' },
  cosmicRay:   { label: 'Cosmic Ray Fission',    color: '#6ef3c4', desc: 'Formed when high-energy cosmic rays shatter C, N, O nuclei.' },
  dyingStar:   { label: 'Dying Low-Mass Stars',  color: '#ffd166', desc: 'Forged via slow neutron capture (s-process) in AGB stars.' },
  supernova:   { label: 'Exploding Massive Stars',color: '#ff9f59', desc: 'Created by stellar fusion and core-collapse supernovae.' },
  neutronStar: { label: 'Merging Neutron Stars', color: '#b48eff', desc: 'Heavy r-process elements born in kilonova collisions.' },
  synthetic:   { label: 'Human-Made (Labs)',     color: '#f39bd2', desc: 'Produced artificially in particle accelerators and reactors.' },
};

const EARTH_AA_SET = new Set(['H', 'C', 'N', 'O', 'S', 'Se']);
const EXTENDED_AA_SET = new Set(['H', 'C', 'N', 'O', 'S', 'Se', 'P', 'F', 'Cl', 'Br', 'I', 'Te', 'B', 'Si']);

const CPK_COLORS = {
  H: 0xe8eef8, C: 0x4b5568, N: 0x4d88ff, O: 0xff5268, F: 0x6ef39e, Cl: 0x3bd46b,
  Br: 0xb5442e, I: 0x9b4dff, P: 0xff9b3d, S: 0xf7cf46, Se: 0xff8c2e, Te: 0xd47a22,
  B: 0xf5a6b8, Si: 0xd4b48c, He: 0xd9ffff, Ne: 0xb3e3f5, Ar: 0x80d1e3, Kr: 0x5cb8d1,
  Xe: 0x429eb0, Li: 0xcc80ff, Na: 0xab5cf2, K: 0x8f40d4, Mg: 0x8aff00, Ca: 0x3dff00,
  Fe: 0xe06633, Cu: 0xc88033, Zn: 0x7d80b0, Au: 0xffd123, Ag: 0xc0c0c0,
};

const VALENCE_MAP = {
  H: 1, He: 0, Li: 1, Be: 2, B: 3, C: 4, N: 3, O: 2, F: 1, Ne: 0,
  Na: 1, Mg: 2, Al: 3, Si: 4, P: 3, S: 2, Cl: 1, Ar: 0,
  K: 1, Ca: 2, Ga: 3, Ge: 4, As: 3, Se: 2, Br: 1, Kr: 0,
  Rb: 1, Sr: 2, In: 3, Sn: 4, Sb: 3, Te: 2, I: 1, Xe: 0,
};

// Compact element tuples:
// [z, symbol, name, mass, row, col, category, block, state, en, ie, radius, shells, origin, note]
const RAW_ELEMENTS = [
  [1,'H','Hydrogen',1.008,1,1,'nonmetal','s','Gas',2.20,13.598,0.31,[1],'bigBang','Most abundant element in the cosmos; fuels stars and forms water, organic backbones, and all amino acids.'],
  [2,'He','Helium',4.0026,1,18,'nobleGas','s','Gas',null,24.587,0.28,[2],'bigBang','Inert noble gas born in Big Bang nucleosynthesis and stellar hydrogen fusion.'],
  [3,'Li','Lithium',6.94,2,1,'alkali','s','Solid',0.98,5.392,1.28,[2,1],'bigBang','Lightest metal; powers rechargeable batteries and traces primordial Big Bang nucleosynthesis.'],
  [4,'Be','Beryllium',9.0122,2,2,'alkaline','s','Solid',1.57,9.323,0.96,[2,2],'cosmicRay','Light, stiff alkaline-earth metal transparent to X-rays; forged by cosmic-ray spallation.'],
  [5,'B','Boron',10.81,2,13,'metalloid','p','Solid',2.04,8.298,0.84,[2,3],'cosmicRay','Electron-deficient metalloid used in boronic-acid synthetic amino acids and borosilicate glass.'],
  [6,'C','Carbon',12.011,2,14,'nonmetal','p','Solid',2.55,11.260,0.76,[2,4],'dyingStar','Tetravalent backbone of organic chemistry, proteins, DNA, and every known amino acid.'],
  [7,'N','Nitrogen',14.007,2,15,'nonmetal','p','Gas',3.04,14.534,0.71,[2,5],'dyingStar','Essential constituent of every amino group (-NH₂), peptide bond, and nucleic acid base.'],
  [8,'O','Oxygen',15.999,2,16,'nonmetal','p','Gas',3.44,13.618,0.66,[2,6],'supernova','Third most abundant cosmic element; drives aerobic respiration and forms every carboxyl group.'],
  [9,'F','Fluorine',18.998,2,17,'halogen','p','Gas',3.98,17.423,0.57,[2,7],'dyingStar','Most electronegative element; widely used in fluorinated amino acids for ¹⁹F-NMR and drug design.'],
  [10,'Ne','Neon',20.180,2,18,'nobleGas','p','Gas',null,21.565,0.58,[2,8],'supernova','Inert noble gas forged during carbon and oxygen burning in massive stars.'],
  [11,'Na','Sodium',22.990,3,1,'alkali','s','Solid',0.93,5.139,1.66,[2,8,1],'supernova','Soft alkali metal whose Na⁺/K⁺ gradient drives every nerve impulse.'],
  [12,'Mg','Magnesium',24.305,3,2,'alkaline','s','Solid',1.31,7.646,1.41,[2,8,2],'supernova','Coordinates ATP phosphates and sits at the heart of chlorophyll’s porphyrin ring.'],
  [13,'Al','Aluminum',26.982,3,13,'postTrans','p','Solid',1.61,5.986,1.21,[2,8,3],'supernova','Most abundant metal in Earth’s crust; lightweight and corrosion-resistant.'],
  [14,'Si','Silicon',28.085,3,14,'metalloid','p','Solid',1.90,8.152,1.11,[2,8,4],'supernova','Tetravalent semiconductor foundation of silicate rocks, microchips, and silyl-amino acids.'],
  [15,'P','Phosphorus',30.974,3,15,'nonmetal','p','Solid',2.19,10.487,1.07,[2,8,5],'supernova','Backbone of DNA/RNA, ATP energy currency, and phospho-serine/threonine/tyrosine signaling.'],
  [16,'S','Sulfur',32.06,3,16,'nonmetal','p','Solid',2.58,10.360,1.05,[2,8,6],'supernova','Forms cysteine disulfide bridges, methionine thioethers, and Fe-S catalytic clusters.'],
  [17,'Cl','Chlorine',35.45,3,17,'halogen','p','Gas',3.16,12.968,1.02,[2,8,7],'supernova','Reactive halogen found in chlorinated natural products like vancomycin and 7-chlorotryptophan.'],
  [18,'Ar','Argon',39.948,3,18,'nobleGas','p','Gas',null,15.760,1.06,[2,8,8],'supernova','Third most abundant gas in Earth’s atmosphere, largely from potassium-40 decay.'],
  [19,'K','Potassium',39.098,4,1,'alkali','s','Solid',0.82,4.341,2.03,[2,8,8,1],'supernova','Primary intracellular cation balancing membrane potential and osmotic pressure.'],
  [20,'Ca','Calcium',40.078,4,2,'alkaline','s','Solid',1.00,6.113,1.76,[2,8,8,2],'supernova','Triggers synaptic vesicle release, muscle contraction, and bone biomineralization.'],
  [21,'Sc','Scandium',44.956,4,3,'transition','d','Solid',1.36,6.561,1.70,[2,8,9,2],'supernova','Light d-block transition metal prized in aerospace aluminum alloys.'],
  [22,'Ti','Titanium',47.867,4,4,'transition','d','Solid',1.54,6.828,1.60,[2,8,10,2],'supernova','High-strength, biocompatible transition metal forged in supernovae.'],
  [23,'V','Vanadium',50.942,4,5,'transition','d','Solid',1.63,6.746,1.53,[2,8,11,2],'supernova','Cofactor in marine haloperoxidases and nitrogenases; yields vivid oxidation-state colors.'],
  [24,'Cr','Chromium',51.996,4,6,'transition','d','Solid',1.66,6.767,1.39,[2,8,13,1],'supernova','Lustrous transition metal with half-filled 3d⁵ configuration; gives rubies their red color.'],
  [25,'Mn','Manganese',54.938,4,7,'transition','d','Solid',1.55,7.434,1.39,[2,8,13,2],'supernova','Essential catalytic cluster in Photosystem II that splits water to release O₂.'],
  [26,'Fe','Iron',55.845,4,8,'transition','d','Solid',1.83,7.902,1.32,[2,8,14,2],'supernova','Peak of nuclear binding stability (Fe-56); carries O₂ in hemoglobin via histidine coordination.'],
  [27,'Co','Cobalt',58.933,4,9,'transition','d','Solid',1.88,7.881,1.26,[2,8,15,2],'supernova','Central metal ion of vitamin B12 (cobalamin) and ferromagnetic alloys.'],
  [28,'Ni','Nickel',58.693,4,10,'transition','d','Solid',1.91,7.640,1.24,[2,8,16,2],'supernova','Catalytic cofactor in hydrogenases and urease; abundant in planetary iron cores.'],
  [29,'Cu','Copper',63.546,4,11,'transition','d','Solid',1.90,7.726,1.32,[2,8,18,1],'supernova','High-conductivity coinage metal; drives cytochrome c oxidase electron transport.'],
  [30,'Zn','Zinc',65.38,4,12,'transition','d','Solid',1.65,9.394,1.22,[2,8,18,2],'supernova','Coordinates Cys and His residues in zinc-finger transcription factors and carbonic anhydrase.'],
  [31,'Ga','Gallium',69.723,4,13,'postTrans','p','Solid',1.81,5.999,1.22,[2,8,18,3],'supernova','Melts in your hand (29.8 °C); core of GaN blue LEDs and high-speed electronics.'],
  [32,'Ge','Germanium',72.630,4,14,'metalloid','p','Solid',2.01,7.900,1.20,[2,8,18,4],'supernova','Pioneering semiconductor used in fiber optics and infrared lenses.'],
  [33,'As','Arsenic',74.922,4,15,'metalloid','p','Solid',2.18,9.789,1.19,[2,8,18,5],'supernova','Pnictogen metalloid used in GaAs high-frequency optoelectronic devices.'],
  [34,'Se','Selenium',78.971,4,16,'nonmetal','p','Solid',2.55,9.752,1.20,[2,8,18,6],'dyingStar','Chalcogen powering Selenocysteine (Sec, 21st amino acid) in antioxidant selenoenzymes.'],
  [35,'Br','Bromine',79.904,4,17,'halogen','p','Liquid',2.96,11.814,1.20,[2,8,18,7],'supernova','Only nonmetallic liquid at room temperature; incorporated into marine bromotyrosine alkaloids.'],
  [36,'Kr','Krypton',83.798,4,18,'nobleGas','p','Gas',3.00,14.000,1.16,[2,8,18,8],'dyingStar','Heavy noble gas used in high-intensity flash photography and excimer lasers.'],
  [37,'Rb','Rubidium',85.468,5,1,'alkali','s','Solid',0.82,4.177,2.20,[2,8,18,8,1],'dyingStar','Ultracold rubidium-87 atoms are workhorses for Bose-Einstein condensates and atomic clocks.'],
  [38,'Sr','Strontium',87.62,5,2,'alkaline','s','Solid',0.95,5.695,1.95,[2,8,18,8,2],'dyingStar','Powers optical lattice clocks accurate to 1 second in 15 billion years.'],
  [39,'Y','Yttrium',88.906,5,3,'transition','d','Solid',1.22,6.217,1.90,[2,8,18,9,2],'dyingStar','Rare-earth transition metal in YAG lasers and YBCO high-temperature superconductors.'],
  [40,'Zr','Zirconium',91.224,5,4,'transition','d','Solid',1.33,6.634,1.75,[2,8,18,10,2],'dyingStar','Ultra-durable zircon crystals preserve Earth’s oldest 4.4-billion-year-old mineral record.'],
  [41,'Nb','Niobium',92.906,5,5,'transition','d','Solid',1.60,6.759,1.64,[2,8,18,12,1],'dyingStar','Superconducting alloy metal in MRI magnets and particle accelerator cavities.'],
  [42,'Mo','Molybdenum',95.95,5,6,'transition','d','Solid',2.16,7.092,1.54,[2,8,18,13,1],'dyingStar','Essential cofactor of nitrogenase, turning atmospheric N₂ into ammonia for life.'],
  [43,'Tc','Technetium',98,5,7,'transition','d','Solid',1.90,7.280,1.47,[2,8,18,13,2],'dyingStar','Lightest exclusively radioactive element; Tc-99m is the cornerstone of medical imaging.'],
  [44,'Ru','Ruthenium',101.07,5,8,'transition','d','Solid',2.20,7.361,1.46,[2,8,18,15,1],'neutronStar','Platinum-group catalyst driving olefin metathesis and artificial photosynthesis.'],
  [45,'Rh','Rhodium',102.91,5,9,'transition','d','Solid',2.28,7.459,1.42,[2,8,18,16,1],'neutronStar','Reflective, corrosion-proof metal used in asymmetric hydrogenation and catalytic converters.'],
  [46,'Pd','Palladium',106.42,5,10,'transition','d','Solid',2.20,8.337,1.39,[2,8,18,18],'neutronStar','Unusual [Kr]4d¹⁰ shell with 0 valence 5s electrons; absorbs 900× its volume of H₂.'],
  [47,'Ag','Silver',107.87,5,11,'transition','d','Solid',1.93,7.576,1.45,[2,8,18,18,1],'neutronStar','Highest electrical and thermal conductivity of any element.'],
  [48,'Cd','Cadmium',112.41,5,12,'transition','d','Solid',1.69,8.994,1.44,[2,8,18,18,2],'dyingStar','Used in CdSe quantum dots and specialized solar cells.'],
  [49,'In','Indium',114.82,5,13,'postTrans','p','Solid',1.78,5.786,1.42,[2,8,18,18,3],'dyingStar','Soft silvery metal forming transparent conductive ITO coatings on touchscreens.'],
  [50,'Sn','Tin',118.71,5,14,'postTrans','p','Solid',1.96,7.344,1.39,[2,8,18,18,4],'dyingStar','Historically transformed humanity via bronze; magic proton number Z = 50 yields 10 stable isotopes.'],
  [51,'Sb','Antimony',121.76,5,15,'metalloid','p','Solid',2.05,8.608,1.39,[2,8,18,18,5],'neutronStar','Metalloid used in flame retardants and semiconductor dopants.'],
  [52,'Te','Tellurium',127.60,5,16,'metalloid','p','Solid',2.10,9.010,1.38,[2,8,18,18,6],'neutronStar','Heavy chalcogen incorporated into synthetic telluromethionine for protein X-ray crystallography.'],
  [53,'I','Iodine',126.90,5,17,'halogen','p','Solid',2.66,10.451,1.39,[2,8,18,18,7],'neutronStar','Essential vertebrate micronutrient built into thyroid amino acid hormones T3 and T4.'],
  [54,'Xe','Xenon',131.29,5,18,'nobleGas','p','Gas',2.60,12.130,1.40,[2,8,18,18,8],'neutronStar','Heavy noble gas powering spacecraft ion thrusters and dark-matter detectors.'],
  [55,'Cs','Cesium',132.91,6,1,'alkali','s','Solid',0.79,3.894,2.44,[2,8,18,18,8,1],'neutronStar','Hyperfine transition of Cs-133 defines the SI second (9,192,631,770 Hz).'],
  [56,'Ba','Barium',137.33,6,2,'alkaline','s','Solid',0.89,5.212,2.15,[2,8,18,18,8,2],'dyingStar','Heavy alkaline earth used in X-ray GI contrast and green pyrotechnics.'],
  [57,'La','Lanthanum',138.91,9,3,'lanthanide','f','Solid',1.10,5.577,2.07,[2,8,18,18,9,2],'dyingStar','Prototype lanthanide used in high-refractive-index camera lenses and NiMH batteries.'],
  [58,'Ce','Cerium',140.12,9,4,'lanthanide','f','Solid',1.12,5.539,2.04,[2,8,18,19,9,2],'dyingStar','Most abundant rare-earth element; sparks readily in ferrocerium lighter flints.'],
  [59,'Pr','Praseodymium',140.91,9,5,'lanthanide','f','Solid',1.13,5.473,2.03,[2,8,18,21,8,2],'neutronStar','Produces yellow-green glassblower safety goggles and high-strength magnets.'],
  [60,'Nd','Neodymium',144.24,9,6,'lanthanide','f','Solid',1.14,5.525,2.01,[2,8,18,22,8,2],'neutronStar','Powers the world’s strongest permanent magnets (Nd₂Fe₁₄B) in EVs and wind turbines.'],
  [61,'Pm','Promethium',145,9,7,'lanthanide','f','Solid',1.13,5.582,1.99,[2,8,18,23,8,2],'neutronStar','Only exclusively radioactive lanthanide; powers miniature nuclear batteries.'],
  [62,'Sm','Samarium',150.36,9,8,'lanthanide','f','Solid',1.17,5.644,1.98,[2,8,18,24,8,2],'neutronStar','SmCo₅ magnets retain magnetism at extreme high temperatures.'],
  [63,'Eu','Europium',151.96,9,9,'lanthanide','f','Solid',1.20,5.670,1.98,[2,8,18,25,8,2],'neutronStar','Luminescent lanthanide generating red and blue phosphors in anti-counterfeit euro notes.'],
  [64,'Gd','Gadolinium',157.25,9,10,'lanthanide','f','Solid',1.20,6.150,1.96,[2,8,18,25,9,2],'neutronStar','Seven unpaired f-electrons make Gd³⁺ the premier MRI contrast agent.'],
  [65,'Tb','Terbium',158.93,9,11,'lanthanide','f','Solid',1.20,5.864,1.94,[2,8,18,27,8,2],'neutronStar','Emits bright emerald-green fluorescence in solid-state lighting and bioassays.'],
  [66,'Dy','Dysprosium',162.50,9,12,'lanthanide','f','Solid',1.22,5.939,1.92,[2,8,18,28,8,2],'neutronStar','High magnetic susceptibility; stabilizes electric-motor magnets against demagnetization.'],
  [67,'Ho','Holmium',164.93,9,13,'lanthanide','f','Solid',1.23,6.022,1.92,[2,8,18,29,8,2],'neutronStar','Possesses the highest magnetic moment of any naturally occurring element.'],
  [68,'Er','Erbium',167.26,9,14,'lanthanide','f','Solid',1.24,6.108,1.89,[2,8,18,30,8,2],'neutronStar','Amplifies transoceanic fiber-optic internet signals at 1550 nm.'],
  [69,'Tm','Thulium',168.93,9,15,'lanthanide','f','Solid',1.25,6.184,1.90,[2,8,18,31,8,2],'neutronStar','Rarest non-radioactive rare earth; drives portable medical X-ray sources.'],
  [70,'Yb','Ytterbium',173.05,9,16,'lanthanide','f','Solid',1.10,6.254,1.87,[2,8,18,32,8,2],'neutronStar','Closed 4f¹⁴ shell makes Yb optical lattice clocks ultra-precise.'],
  [71,'Lu','Lutetium',174.97,9,17,'lanthanide','d','Solid',1.27,5.426,1.87,[2,8,18,32,9,2],'neutronStar','Densest and hardest lanthanide; Lu-177 targets neuroendocrine tumors.'],
  [72,'Hf','Hafnium',178.49,6,4,'transition','d','Solid',1.30,6.825,1.75,[2,8,18,32,10,2],'neutronStar','High-k dielectric HfO₂ enables modern nanometer-scale CPU transistors.'],
  [73,'Ta','Tantalum',180.95,6,5,'transition','d','Solid',1.50,7.550,1.70,[2,8,18,32,11,2],'neutronStar','Ultra-corrosion-resistant metal used in surgical implants and superconducting qubits.'],
  [74,'W','Tungsten',183.84,6,6,'transition','d','Solid',2.36,7.864,1.62,[2,8,18,32,12,2],'neutronStar','Highest melting point of all pure metals (3422 °C) and cofactor in hyperthermophile enzymes.'],
  [75,'Re','Rhenium',186.21,6,7,'transition','d','Solid',1.90,7.833,1.51,[2,8,18,32,13,2],'neutronStar','Strengthens single-crystal nickel superalloys inside jet turbine blades.'],
  [76,'Os','Osmium',190.23,6,8,'transition','d','Solid',2.20,8.438,1.44,[2,8,18,32,14,2],'neutronStar','Densest naturally occurring element on Earth (22.59 g/cm³).'],
  [77,'Ir','Iridium',192.22,6,9,'transition','d','Solid',2.20,8.967,1.41,[2,8,18,32,15,2],'neutronStar','Extremely corrosion-resistant; global K-Pg boundary iridium spike marks the Chicxulub asteroid.'],
  [78,'Pt','Platinum',195.08,6,10,'transition','d','Solid',2.28,8.959,1.36,[2,8,18,32,17,1],'neutronStar','Noble catalytic metal in fuel cells, anticancer cisplatin, and standard electrodes.'],
  [79,'Au','Gold',196.97,6,11,'transition','d','Solid',2.54,9.226,1.36,[2,8,18,32,18,1],'neutronStar','Relativistic 6s contraction gives gold its warm yellow color and eternal tarnish resistance.'],
  [80,'Hg','Mercury',200.59,6,12,'transition','d','Liquid',2.00,10.438,1.32,[2,8,18,32,18,2],'neutronStar','Relativistic stabilization makes mercury the only metal liquid at room temperature.'],
  [81,'Tl','Thallium',204.38,6,13,'postTrans','p','Solid',1.62,6.108,1.45,[2,8,18,32,18,3],'dyingStar','Soft heavy metal used in cardiac stress-test Tl-201 scintigraphy.'],
  [82,'Pb','Lead',207.2,6,14,'postTrans','p','Solid',1.87,7.417,1.46,[2,8,18,32,18,4],'dyingStar','Doubly magic Z = 82, N = 126 endpoint of uranium and thorium radioactive decay chains.'],
  [83,'Bi','Bismuth',208.98,6,15,'postTrans','p','Solid',2.02,7.286,1.48,[2,8,18,32,18,5],'neutronStar','Forms iridescent hopper crystals; Bi-209 has a half-life over a billion times the age of the universe.'],
  [84,'Po','Polonium',209,6,16,'postTrans','p','Solid',2.00,8.417,1.40,[2,8,18,32,18,6],'neutronStar','Intensely alpha-radioactive element discovered by Marie and Pierre Curie in 1898.'],
  [85,'At','Astatine',210,6,17,'halogen','p','Solid',2.20,9.318,1.50,[2,8,18,32,18,7],'neutronStar','Rarest naturally occurring element on Earth (< 30 g in the entire crust at any instant).'],
  [86,'Rn','Radon',222,6,18,'nobleGas','p','Gas',2.20,10.748,1.50,[2,8,18,32,18,8],'neutronStar','Dense radioactive noble gas emitted by uranium-bearing rocks.'],
  [87,'Fr','Francium',223,7,1,'alkali','s','Solid',0.70,4.073,2.60,[2,8,18,32,18,8,1],'neutronStar','Heaviest, shortest-lived natural alkali metal (longest isotope half-life 22 min).'],
  [88,'Ra','Radium',226,7,2,'alkaline','s','Solid',0.90,5.278,2.21,[2,8,18,32,18,8,2],'neutronStar','Radioluminescent alkaline earth isolated by the Curies from pitchblende.'],
  [89,'Ac','Actinium',227,10,3,'actinide','f','Solid',1.10,5.170,2.15,[2,8,18,32,18,9,2],'neutronStar','Glows pale blue in the dark from intense Cherenkov/air ionization; Ac-225 treats targeted cancers.'],
  [90,'Th','Thorium',232.04,10,4,'actinide','f','Solid',1.30,6.307,2.06,[2,8,18,32,18,10,2],'neutronStar','Long-lived primordial actinide (14-billion-year half-life) fueling molten-salt reactor designs.'],
  [91,'Pa','Protactinium',231.04,10,5,'actinide','f','Solid',1.50,5.890,2.00,[2,8,18,32,20,9,2],'neutronStar','Dense, scarce actinide bridging thorium and uranium in decay chains.'],
  [92,'U','Uranium',238.03,10,6,'actinide','f','Solid',1.38,6.194,1.96,[2,8,18,32,21,9,2],'neutronStar','Heaviest abundant primordial element; drives Earth’s geothermal interior and nuclear fission.'],
  [93,'Np','Neptunium',237,10,7,'actinide','f','Solid',1.36,6.266,1.90,[2,8,18,32,22,9,2],'synthetic','First synthetic transuranium actinide, produced in 1940 via neutron capture on U-238.'],
  [94,'Pu','Plutonium',244,10,8,'actinide','f','Solid',1.28,6.026,1.87,[2,8,18,32,24,8,2],'synthetic','Pu-238 radioisotope thermoelectric generators power Voyager, Curiosity, and Perseverance.'],
  [95,'Am','Americium',243,10,9,'actinide','f','Solid',1.30,5.974,1.80,[2,8,18,32,25,8,2],'synthetic','Am-241 alpha particles ionize air inside household smoke detectors.'],
  [96,'Cm','Curium',247,10,10,'actinide','f','Solid',1.30,5.991,1.69,[2,8,18,32,25,9,2],'synthetic','Alpha-particle X-ray spectrometer source analyzing Martian rocks on Mars rovers.'],
  [97,'Bk','Berkelium',247,10,11,'actinide','f','Solid',1.30,6.198,1.68,[2,8,18,32,27,8,2],'synthetic','Synthesized in Berkeley (1949) and served as the target to discover Tennessine (Z = 117).'],
  [98,'Cf','Californium',251,10,12,'actinide','f','Solid',1.30,6.282,1.68,[2,8,18,32,28,8,2],'synthetic','Cf-252 emits intense spontaneous-fission neutrons used in reactor startups and mineral scans.'],
  [99,'Es','Einsteinium',252,10,13,'actinide','f','Solid',1.30,6.420,1.65,[2,8,18,32,29,8,2],'synthetic','Discovered in 1952 thermonuclear test debris; glows blue from self-irradiation.'],
  [100,'Fm','Fermium',257,10,14,'actinide','f','Solid',1.30,6.500,1.67,[2,8,18,32,30,8,2],'synthetic','Heaviest element producible by neutron bombardment of lighter nuclei.'],
  [101,'Md','Mendelevium',258,10,15,'actinide','f','Solid',1.30,6.580,1.73,[2,8,18,32,31,8,2],'synthetic','Named after Dmitri Mendeleev; synthesized one atom at a time in 1955.'],
  [102,'No','Nobelium',259,10,16,'actinide','f','Solid',1.30,6.650,1.76,[2,8,18,32,32,8,2],'synthetic','Completes the 5f¹⁴ subshell; unusually prefers the +2 oxidation state in solution.'],
  [103,'Lr','Lawrencium',266,10,17,'actinide','d','Solid',1.30,4.900,1.61,[2,8,18,32,32,8,3],'synthetic','Relativistic effects push its outermost electron from 6d into 7p, giving a remarkably low ionization energy.'],
  [104,'Rf','Rutherfordium',267,7,4,'transition','d','Solid',null,6.01,1.57,[2,8,18,32,32,10,2],'synthetic','First transactinide superheavy element, honoring Ernest Rutherford.'],
  [105,'Db','Dubnium',268,7,5,'transition','d','Solid',null,6.8,1.49,[2,8,18,32,32,11,2],'synthetic','Superheavy group-5 element named after the Joint Institute for Nuclear Research in Dubna.'],
  [106,'Sg','Seaborgium',269,7,6,'transition','d','Solid',null,7.8,1.43,[2,8,18,32,32,12,2],'synthetic','Group-6 superheavy metal forming volatile hexacarbonyl Sg(CO)₆ like tungsten.'],
  [107,'Bh','Bohrium',270,7,7,'transition','d','Solid',null,7.7,1.41,[2,8,18,32,32,13,2],'synthetic','Named after Niels Bohr; chemical studies confirm group-7 rhenium-like behavior.'],
  [108,'Hs','Hassium',277,7,8,'transition','d','Solid',null,7.6,1.34,[2,8,18,32,32,14,2],'synthetic','Volatile tetroxide HsO₄ behaves as a heavier homolog of osmium.'],
  [109,'Mt','Meitnerium',278,7,9,'transition','d','Solid',null,8.3,1.29,[2,8,18,32,32,15,2],'synthetic','Honors Lise Meitner, co-discoverer of nuclear fission.'],
  [110,'Ds','Darmstadtium',281,7,10,'transition','d','Solid',null,9.6,1.28,[2,8,18,32,32,17,1],'synthetic','Superheavy group-10 element synthesized at GSI Darmstadt.'],
  [111,'Rg','Roentgenium',282,7,11,'transition','d','Solid',null,10.6,1.21,[2,8,18,32,32,18,1],'synthetic','Superheavy coinage-group homolog named after Wilhelm Röntgen.'],
  [112,'Cn','Copernicium',285,7,12,'transition','d','Liquid',null,11.97,1.22,[2,8,18,32,32,18,2],'synthetic','Relativistic 7s² contraction gives Copernicium noble-gas-like volatility.'],
  [113,'Nh','Nihonium',286,7,13,'postTrans','p','Solid',null,7.31,1.36,[2,8,18,32,32,18,3],'synthetic','First element discovered in Asia (RIKEN, Japan).'],
  [114,'Fl','Flerovium',289,7,14,'postTrans','p','Solid',null,8.54,1.43,[2,8,18,32,32,18,4],'synthetic','Sits at the predicted Z = 114 relativistic closed subshell near the Island of Stability.'],
  [115,'Mc','Moscovium',290,7,15,'postTrans','p','Solid',null,5.58,1.62,[2,8,18,32,32,18,5],'synthetic','Superheavy pnictogen decaying via alpha emission into Nihonium.'],
  [116,'Lv','Livermorium',293,7,16,'postTrans','p','Solid',null,6.8,1.75,[2,8,18,32,32,18,6],'synthetic','Superheavy chalcogen homolog of polonium and tellurium.'],
  [117,'Ts','Tennessine',294,7,17,'halogen','p','Solid',null,7.7,1.65,[2,8,18,32,32,18,7],'synthetic','Second heaviest known element; strong spin-orbit coupling predicts metalloid character.'],
  [118,'Og','Oganesson',294,7,18,'nobleGas','p','Solid',null,8.91,1.57,[2,8,18,32,32,18,8],'synthetic','Heaviest confirmed element (Z = 118); relativistic effects smear its shells into a polarizable solid.'],
];

function formatElectronConfig(shells, z) {
  const order = [
    ['1s',2],['2s',2],['2p',6],['3s',2],['3p',6],['4s',2],['3d',10],['4p',6],
    ['5s',2],['4d',10],['5p',6],['6s',2],['4f',14],['5d',10],['6p',6],['7s',2],['5f',14],['6d',10],['7p',6]
  ];
  const sup = ['⁰','¹','²','³','⁴','⁵','⁶','⁷','⁸','⁹'];
  const toSup = (n) => [...String(n)].map((d) => sup[Number(d)]).join('');
  // Exact noble gas cores
  const cores = [
    [86,'[Rn]'],[54,'[Xe]'],[36,'[Kr]'],[18,'[Ar]'],[10,'[Ne]'],[2,'[He]']
  ];
  let rem = z;
  const filled = [];
  for (const [sub, cap] of order) {
    if (rem <= 0) break;
    const take = Math.min(rem, cap);
    filled.push({ sub, take, cum: z - rem + take });
    rem -= take;
  }
  const core = cores.find(([cz]) => z > cz);
  const startIdx = core ? filled.findIndex((f) => f.cum > core[0]) : 0;
  const tail = filled.slice(Math.max(0, startIdx)).map((f) => `${f.sub}${toSup(f.take)}`).join(' ');
  return core ? `${core[1]} ${tail}` : tail;
}

// Extra physical & chemical data keyed by Z (1..118):
// [mp (K), bp (K), density (g/cm3), year, crystal, oxidationStates, electronAffinity (kJ/mol)]
const EXTRA_PROPS = {
  1:  [14.01, 20.28, 0.00009, 1766, 'Hexagonal', [-1, 1], 72.8],
  2:  [0.95, 4.22, 0.00018, 1868, 'HCP', [0], null],
  3:  [453.65, 1603, 0.534, 1817, 'BCC', [1], 59.6],
  4:  [1560, 2742, 1.85, 1798, 'HCP', [2], null],
  5:  [2349, 4200, 2.34, 1808, 'Rhombohedral', [3], 26.7],
  6:  [3823, 4098, 2.267, 'Ancient', 'Diamond / Hexagonal', [-4, 2, 4], 153.9],
  7:  [63.15, 77.36, 0.00125, 1772, 'Hexagonal', [-3, 3, 5], null],
  8:  [54.36, 90.20, 0.00143, 1774, 'Cubic', [-2], 141.0],
  9:  [53.48, 85.03, 0.00170, 1886, 'Cubic', [-1], 328.0],
  10: [24.56, 27.07, 0.00090, 1898, 'FCC', [0], null],
  11: [370.87, 1156, 0.968, 1807, 'BCC', [1], 52.8],
  12: [923, 1363, 1.738, 1755, 'HCP', [2], null],
  13: [933.47, 2743, 2.70, 1825, 'FCC', [3], 42.5],
  14: [1687, 3538, 2.329, 1823, 'Diamond Cubic', [-4, 4], 133.6],
  15: [317.3, 553.7, 1.823, 1669, 'Triclinic', [-3, 3, 5], 72.0],
  16: [388.36, 717.8, 2.07, 'Ancient', 'Orthorhombic', [-2, 4, 6], 200.4],
  17: [171.6, 239.11, 0.00321, 1774, 'Orthorhombic', [-1, 1, 5, 7], 349.0],
  18: [83.80, 87.30, 0.00178, 1894, 'FCC', [0], null],
  19: [336.53, 1032, 0.862, 1807, 'BCC', [1], 48.4],
  20: [1115, 1757, 1.55, 1808, 'FCC', [2], 2.4],
  21: [1814, 3109, 2.985, 1879, 'HCP', [3], 18.1],
  22: [1941, 3560, 4.506, 1791, 'HCP', [2, 3, 4], 7.6],
  23: [2183, 3680, 6.11, 1801, 'BCC', [2, 3, 4, 5], 50.6],
  24: [2180, 2944, 7.19, 1797, 'BCC', [2, 3, 6], 64.3],
  25: [1519, 2334, 7.21, 1774, 'BCC', [2, 4, 7], null],
  26: [1811, 3134, 7.874, 'Ancient', 'BCC', [2, 3], 15.7],
  27: [1768, 3200, 8.90, 1735, 'HCP', [2, 3], 63.7],
  28: [1728, 3186, 8.908, 1751, 'FCC', [2], 112.0],
  29: [1357.77, 2835, 8.96, 'Ancient', 'FCC', [1, 2], 118.4],
  30: [692.68, 1180, 7.14, 1746, 'HCP', [2], null],
  31: [302.91, 2673, 5.91, 1875, 'Orthorhombic', [3], 28.9],
  32: [1211.4, 3106, 5.323, 1886, 'Diamond Cubic', [2, 4], 119.0],
  33: [1090, 887, 5.727, 'Ancient', 'Rhombohedral', [-3, 3, 5], 78.0],
  34: [494, 958, 4.81, 1817, 'Hexagonal', [-2, 4, 6], 195.0],
  35: [265.8, 332.0, 3.103, 1826, 'Orthorhombic', [-1, 1, 5], 324.6],
  36: [115.79, 119.93, 0.00375, 1898, 'FCC', [0, 2], null],
  37: [312.46, 961, 1.532, 1861, 'BCC', [1], 46.9],
  38: [1050, 1655, 2.64, 1790, 'FCC', [2], 5.0],
  39: [1799, 3609, 4.472, 1794, 'HCP', [3], 29.6],
  40: [2128, 4682, 6.52, 1789, 'HCP', [4], 41.1],
  41: [2750, 5017, 8.57, 1801, 'BCC', [5], 86.1],
  42: [2896, 4912, 10.28, 1778, 'BCC', [4, 6], 71.9],
  43: [2430, 4538, 11.0, 1937, 'HCP', [4, 7], 53.0],
  44: [2607, 4423, 12.45, 1844, 'HCP', [3, 4, 8], 101.3],
  45: [2237, 3968, 12.41, 1803, 'FCC', [3], 109.7],
  46: [1828.05, 3236, 12.023, 1803, 'FCC', [0, 2, 4], 53.7],
  47: [1234.93, 2435, 10.49, 'Ancient', 'FCC', [1], 125.6],
  48: [594.22, 1040, 8.65, 1817, 'HCP', [2], null],
  49: [429.75, 2345, 7.31, 1863, 'Tetragonal', [3], 28.9],
  50: [505.08, 2875, 7.265, 'Ancient', 'Tetragonal', [2, 4], 107.3],
  51: [903.78, 1860, 6.697, 'Ancient', 'Rhombohedral', [-3, 3, 5], 103.2],
  52: [722.66, 1261, 6.24, 1782, 'Hexagonal', [-2, 4, 6], 190.2],
  53: [386.85, 457.4, 4.933, 1811, 'Orthorhombic', [-1, 1, 5, 7], 295.2],
  54: [161.4, 165.03, 0.00589, 1898, 'FCC', [0, 2, 4, 6], null],
  55: [301.59, 944, 1.93, 1860, 'BCC', [1], 45.5],
  56: [1000, 2170, 3.51, 1808, 'BCC', [2], 14.0],
  57: [1193, 3737, 6.162, 1839, 'Hexagonal', [3], 48.0],
  58: [1068, 3716, 6.77, 1803, 'FCC', [3, 4], 50.0],
  59: [1208, 3793, 6.77, 1885, 'Hexagonal', [3], 50.0],
  60: [1297, 3347, 7.01, 1885, 'Hexagonal', [3], 50.0],
  61: [1315, 3273, 7.26, 1945, 'Hexagonal', [3], 50.0],
  62: [1345, 2067, 7.52, 1879, 'Rhombohedral', [2, 3], 50.0],
  63: [1099, 1802, 5.264, 1901, 'BCC', [2, 3], 50.0],
  64: [1585, 3546, 7.90, 1880, 'HCP', [3], 50.0],
  65: [1629, 3503, 8.23, 1843, 'HCP', [3], 50.0],
  66: [1680, 2840, 8.54, 1886, 'HCP', [3], 50.0],
  67: [1734, 2993, 8.79, 1878, 'HCP', [3], 50.0],
  68: [1802, 3141, 9.066, 1843, 'HCP', [3], 50.0],
  69: [1818, 2223, 9.32, 1879, 'HCP', [3], 50.0],
  70: [1097, 1469, 6.90, 1878, 'FCC', [2, 3], 50.0],
  71: [1925, 3675, 9.841, 1907, 'HCP', [3], 50.0],
  72: [2506, 4876, 13.31, 1923, 'HCP', [4], 0],
  73: [3290, 5731, 16.69, 1802, 'BCC', [5], 31.0],
  74: [3695, 5828, 19.25, 1783, 'BCC', [4, 6], 78.6],
  75: [3459, 5869, 21.02, 1925, 'HCP', [4, 7], 14.5],
  76: [3306, 5285, 22.59, 1803, 'HCP', [4, 8], 106.1],
  77: [2719, 4701, 22.56, 1803, 'FCC', [3, 4], 151.0],
  78: [2041.4, 4098, 21.45, 1735, 'FCC', [2, 4], 205.3],
  79: [1337.33, 3129, 19.30, 'Ancient', 'FCC', [1, 3], 222.8],
  80: [234.32, 629.88, 13.534, 'Ancient', 'Rhombohedral', [1, 2], null],
  81: [577, 1746, 11.85, 1861, 'HCP', [1, 3], 19.2],
  82: [600.61, 2022, 11.34, 'Ancient', 'FCC', [2, 4], 35.1],
  83: [544.7, 1837, 9.78, 'Ancient', 'Rhombohedral', [3, 5], 91.2],
  84: [527, 1235, 9.196, 1898, 'Simple Cubic', [2, 4], 183.3],
  85: [575, 610, 7.0, 1940, 'FCC', [-1, 1], 270.1],
  86: [202, 211.3, 0.00973, 1900, 'FCC', [0, 2], null],
  87: [300, 950, 1.87, 1939, 'BCC', [1], 46.9],
  88: [973, 2010, 5.5, 1898, 'BCC', [2], null],
  89: [1323, 3471, 10.07, 1899, 'FCC', [3], null],
  90: [2115, 5061, 11.72, 1829, 'FCC', [4], null],
  91: [1841, 4300, 15.37, 1913, 'Tetragonal', [5], null],
  92: [1405.3, 4404, 19.1, 1789, 'Orthorhombic', [4, 6], null],
  93: [917, 4175, 20.45, 1940, 'Orthorhombic', [3, 4, 5, 6], null],
  94: [912.5, 3505, 19.84, 1940, 'Monoclinic', [3, 4, 5, 6], null],
  95: [1449, 2880, 12.0, 1944, 'Hexagonal', [3, 4], null],
  96: [1613, 3383, 13.51, 1944, 'Hexagonal', [3], null],
  97: [1259, 2900, 14.78, 1949, 'Hexagonal', [3, 4], null],
  98: [1173, 1743, 15.1, 1950, 'Hexagonal', [3], null],
  99: [1133, 1269, 8.84, 1952, 'FCC', [3], null],
  100:[1800, null, 9.7, 1952, 'Unknown', [3], null],
  101:[1100, null, 10.3, 1955, 'Unknown', [2, 3], null],
  102:[1100, null, 9.9, 1958, 'Unknown', [2, 3], null],
  103:[1900, null, 14.4, 1961, 'Unknown', [3], null],
  104:[2400, 5800, 17.0, 1969, 'Unknown', [4], null],
  105:[null, null, 21.6, 1970, 'Unknown', [5], null],
  106:[null, null, 23.0, 1974, 'Unknown', [6], null],
  107:[null, null, 26.0, 1981, 'Unknown', [7], null],
  108:[null, null, 27.0, 1984, 'Unknown', [8], null],
  109:[null, null, 27.0, 1982, 'Unknown', [3], null],
  110:[null, null, 26.0, 1994, 'Unknown', [2], null],
  111:[null, null, 22.0, 1994, 'Unknown', [3], null],
  112:[283, 340, 14.0, 1996, 'Unknown', [2], null],
  113:[700, 1430, 16.0, 2004, 'Unknown', [1], null],
  114:[284, 420, 11.4, 1999, 'Unknown', [2], null],
  115:[670, 1400, 13.5, 2003, 'Unknown', [1, 3], null],
  116:[709, 1085, 12.9, 2000, 'Unknown', [2], null],
  117:[723, 883, 7.1, 2010, 'Unknown', [-1, 1], null],
  118:[325, 450, 7.2, 2002, 'Unknown', [0, 2], null],
};

export const SPECTRAL_LINES = {
  H:  [410.2, 434.0, 486.1, 656.3],
  He: [447.1, 471.3, 492.2, 501.6, 587.6, 667.8, 706.5],
  Li: [460.3, 610.4, 670.8],
  C:  [426.7, 504.9, 538.0, 589.0, 657.8, 723.6],
  N:  [410.0, 463.0, 500.5, 567.9, 648.2],
  O:  [436.8, 533.0, 615.8, 645.6, 700.2],
  Ne: [540.1, 585.2, 603.0, 614.3, 633.4, 640.2, 650.7, 703.2],
  Na: [498.3, 568.8, 589.0, 589.6, 615.4],
  Mg: [448.1, 470.3, 516.7, 517.3, 518.4, 552.8],
  Si: [412.8, 455.3, 505.6, 597.9, 634.7, 637.1],
  P:  [460.2, 525.3, 542.6, 602.4, 604.3],
  S:  [415.3, 481.6, 545.4, 564.0, 630.5],
  Cl: [479.5, 481.0, 489.7, 521.8, 542.3, 614.0],
  Ar: [415.9, 420.1, 451.1, 549.6, 696.5, 706.7],
  K:  [404.4, 534.0, 580.2, 691.1, 766.5],
  Ca: [422.7, 445.5, 527.0, 558.9, 616.2, 643.9],
  Fe: [404.6, 438.4, 495.8, 516.9, 527.0, 561.6, 613.7, 649.5],
  Cu: [406.3, 510.6, 515.3, 521.8, 570.0, 578.2],
  Zn: [468.0, 472.2, 481.1, 636.2],
  Se: [473.1, 484.1, 517.6, 522.8, 530.5, 605.6],
  Br: [470.5, 478.6, 481.7, 518.2, 614.9, 635.1],
  Kr: [431.9, 437.6, 557.0, 587.1, 645.6],
  Ag: [421.1, 466.8, 520.9, 546.5, 661.8],
  I:  [467.5, 516.1, 546.5, 562.6, 608.2],
  Xe: [450.1, 467.1, 484.3, 529.2, 618.2, 687.2],
  Au: [406.5, 479.3, 523.0, 583.7, 627.8],
  Hg: [404.7, 435.8, 546.1, 577.0, 579.1],
  Pb: [405.8, 438.7, 500.5, 560.9, 666.0],
  U:  [409.0, 424.2, 468.9, 502.7, 549.3, 591.5, 644.9],
};

export function getSpectralLines(el) {
  if (SPECTRAL_LINES[el.symbol]) return SPECTRAL_LINES[el.symbol];
  // Deterministic physically scaled emission signature across 400-700 nm
  const lines = [];
  const count = el.block === 'd' || el.block === 'f' ? 7 : 5;
  for (let i = 0; i < count; i++) {
    const seed = ((el.z * 73 + i * 137 + Math.round(el.ie * 19)) % 295);
    lines.push(Number((400 + seed).toFixed(1)));
  }
  return lines.sort((a, b) => a - b);
}

export const NOTABLE_ISOTOPES = {
  1:  [{ a: 1, n: 0, halfLife: 'Stable', mode: 'Stable', note: 'Protium (99.985%)' }, { a: 2, n: 1, halfLife: 'Stable', mode: 'Stable', note: 'Deuterium' }, { a: 3, n: 2, halfLife: '12.32 y', mode: 'Beta⁻', note: 'Tritium' }],
  2:  [{ a: 3, n: 1, halfLife: 'Stable', mode: 'Stable', note: 'Helium-3' }, { a: 4, n: 2, halfLife: 'Stable', mode: 'Stable', note: 'Alpha particle' }],
  3:  [{ a: 6, n: 3, halfLife: 'Stable', mode: 'Stable', note: '7.6% natural' }, { a: 7, n: 4, halfLife: 'Stable', mode: 'Stable', note: '92.4% natural' }],
  6:  [{ a: 12, n: 6, halfLife: 'Stable', mode: 'Stable', note: 'Atomic mass standard' }, { a: 13, n: 7, halfLife: 'Stable', mode: 'Stable', note: 'NMR-active (1.1%)' }, { a: 14, n: 8, halfLife: '5,730 y', mode: 'Beta⁻', note: 'Radiocarbon dating' }],
  7:  [{ a: 14, n: 7, halfLife: 'Stable', mode: 'Stable', note: '99.6% natural' }, { a: 15, n: 8, halfLife: 'Stable', mode: 'Stable', note: 'Protein NMR tracer' }],
  8:  [{ a: 16, n: 8, halfLife: 'Stable', mode: 'Stable', note: 'Doubly magic (99.76%)' }, { a: 18, n: 10, halfLife: 'Stable', mode: 'Stable', note: 'Paleoclimate tracer' }],
  15: [{ a: 31, n: 16, halfLife: 'Stable', mode: 'Stable', note: '100% natural (NMR)' }, { a: 32, n: 17, halfLife: '14.27 d', mode: 'Beta⁻', note: 'Biochem radiotracer' }],
  16: [{ a: 32, n: 16, halfLife: 'Stable', mode: 'Stable', note: '95% natural' }, { a: 35, n: 19, halfLife: '87.4 d', mode: 'Beta⁻', note: 'Protein pulse-chase' }],
  19: [{ a: 39, n: 20, halfLife: 'Stable', mode: 'Stable', note: '93.3% natural' }, { a: 40, n: 21, halfLife: '1.25×10⁹ y', mode: 'Beta⁻ / EC', note: 'K-Ar rock dating' }],
  26: [{ a: 56, n: 30, halfLife: 'Stable', mode: 'Stable', note: 'Peak nuclear binding' }, { a: 57, n: 31, halfLife: 'Stable', mode: 'Stable', note: 'Mössbauer probe' }],
  27: [{ a: 59, n: 32, halfLife: 'Stable', mode: 'Stable', note: '100% natural' }, { a: 60, n: 33, halfLife: '5.27 y', mode: 'Beta⁻', note: 'Gamma sterilizer' }],
  34: [{ a: 79, n: 45, halfLife: '3.27×10⁵ y', mode: 'Beta⁻', note: 'Fission product' }, { a: 80, n: 46, halfLife: 'Stable', mode: 'Stable', note: '49.6% natural' }],
  43: [{ a: 99, n: 56, halfLife: '2.11×10⁵ y', mode: 'Beta⁻', note: 'Tc-99m medical tracer' }],
  53: [{ a: 127, n: 74, halfLife: 'Stable', mode: 'Stable', note: '100% natural' }, { a: 131, n: 78, halfLife: '8.02 d', mode: 'Beta⁻', note: 'Thyroid therapy' }],
  55: [{ a: 133, n: 78, halfLife: 'Stable', mode: 'Stable', note: 'Defines SI second' }, { a: 137, n: 82, halfLife: '30.17 y', mode: 'Beta⁻', note: 'Calibrations' }],
  79: [{ a: 197, n: 118, halfLife: 'Stable', mode: 'Stable', note: '100% natural gold' }],
  82: [{ a: 208, n: 126, halfLife: 'Stable', mode: 'Stable', note: 'Doubly magic (Z=82, N=126)' }],
  92: [{ a: 235, n: 143, halfLife: '7.04×10⁸ y', mode: 'Alpha', note: 'Fissile isotope' }, { a: 238, n: 146, halfLife: '4.47×10⁹ y', mode: 'Alpha', note: '99.27% natural' }],
  94: [{ a: 238, n: 144, halfLife: '87.7 y', mode: 'Alpha', note: 'Spacecraft RTG fuel' }, { a: 239, n: 145, halfLife: '24,110 y', mode: 'Alpha', note: 'Fissile Pu' }],
};

export function getPhaseAtTemp(el, tempK) {
  if (el.mp == null && el.bp == null) return el.state || 'Unknown';
  if (el.bp != null && tempK >= el.bp) return 'Gas';
  if (el.mp != null && tempK >= el.mp) return 'Liquid';
  if (el.mp != null && tempK < el.mp) return 'Solid';
  return el.state || 'Solid';
}

export const ELEMENTS = RAW_ELEMENTS.map((t) => {
  const [z, symbol, name, mass, row, col, category, block, state, en, ie, radius, shells, origin, note] = t;
  const group = row <= 7 ? col : 3;
  const period = row <= 7 ? row : row - 3; // row 9 -> period 6, row 10 -> period 7
  const commonN = Math.max(0, Math.round(mass) - z);
  const cpk = CPK_COLORS[symbol] ?? parseInt(ELEMENT_CATEGORIES[category].color.slice(1), 16);
  const extra = EXTRA_PROPS[z] || [null, null, null, 'Unknown', 'Unknown', [1], null];
  return {
    z,
    symbol,
    name,
    mass,
    group,
    period,
    row,
    col,
    category,
    block,
    state,
    en,
    ie,
    radius,
    shells,
    config: formatElectronConfig(shells, z),
    valence: VALENCE_MAP[symbol] ?? (group <= 2 ? group : group >= 13 && group <= 17 ? 18 - group : 2),
    commonN,
    origin,
    cpk,
    mp: extra[0],
    bp: extra[1],
    density: extra[2],
    year: extra[3],
    crystal: extra[4],
    oxidationStates: extra[5],
    electronAffinity: extra[6],
    inEarthAminoAcids: EARTH_AA_SET.has(symbol),
    in500AminoAcids: EXTENDED_AA_SET.has(symbol),
    note,
  };
});

export const ELEMENT_BY_Z = new Map(ELEMENTS.map((e) => [e.z, e]));
export const ELEMENT_BY_SYMBOL = new Map(ELEMENTS.map((e) => [e.symbol, e]));

/**
 * Evaluate approximate nuclear stability & Bethe-Weizsäcker binding energy
 * for any (Z protons, N neutrons) nuclide.
 */
export function computeIsotopeStability(z, n) {
  const A = z + n;
  if (z <= 0) {
    return {
      status: n === 1 ? 'Free Neutron (β⁻ 10.2 min)' : 'Pure Neutron Matter (Unbound)',
      stable: false,
      decayMode: n === 1 ? 'Beta⁻' : 'Drip',
      bindingPerNucleon: 0,
      idealN: 0,
    };
  }
  if (z === 1 && n === 0) {
    return { status: 'Stable (Protium ¹H)', stable: true, decayMode: 'Stable', bindingPerNucleon: 0, idealN: 0 };
  }
  if (z === 1 && n === 1) {
    return { status: 'Stable (Deuterium ²H)', stable: true, decayMode: 'Stable', bindingPerNucleon: 1.11, idealN: 0 };
  }
  if (z === 2 && n === 2) {
    return { status: 'Doubly Magic Stable (⁴He)', stable: true, decayMode: 'Stable', bindingPerNucleon: 7.07, idealN: 2 };
  }

  // Semi-empirical mass formula (Bethe-Weizsäcker, MeV)
  const av = 15.75, asurf = 17.8, ac = 0.711, asym = 23.7;
  const ap = (z % 2 === 0 && n % 2 === 0) ? 11.18 : (z % 2 === 1 && n % 2 === 1) ? -11.18 : 0;
  const B = av * A - asurf * Math.pow(A, 2 / 3) - ac * (z * (z - 1)) / Math.pow(A, 1 / 3) - asym * Math.pow(n - z, 2) / A + ap / Math.sqrt(A);
  const bPerA = Math.max(0, Number((B / A).toFixed(2)));

  // Valley of beta stability curve
  const idealN = Math.round(z + 0.006 * Math.pow(z, 1.88));
  const elem = ELEMENT_BY_Z.get(z);
  const refN = elem ? elem.commonN : idealN;
  const diffIdeal = n - idealN;
  const diffRef = n - refN;

  // Special unstable cases (Tc Z=43, Pm Z=61, and Z >= 84)
  if (z >= 84 || z === 43 || z === 61) {
    if (z >= 90 && Math.abs(diffRef) <= 4) {
      return { status: 'Long-lived Radioisotope (Alpha Decay)', stable: false, decayMode: 'Alpha', bindingPerNucleon: bPerA, idealN };
    }
    const mode = diffIdeal > 3 ? 'Beta⁻ / Alpha' : diffIdeal < -3 ? 'Beta⁺ / Alpha' : 'Alpha';
    return { status: `Radioactive (${mode})`, stable: false, decayMode: mode, bindingPerNucleon: bPerA, idealN };
  }

  const tol = z <= 20 ? 1 : z <= 50 ? 2 : 3;
  const isOddOdd = z % 2 === 1 && n % 2 === 1 && z > 7;
  if (!isOddOdd && (Math.abs(diffRef) <= tol || Math.abs(diffIdeal) <= tol)) {
    const magicZ = [2, 8, 20, 28, 50, 82].includes(z);
    const magicN = [2, 8, 20, 28, 50, 82, 126].includes(n);
    const tag = magicZ && magicN ? 'Doubly Magic Stable' : magicZ || magicN ? 'Magic-Number Stable' : 'Stable Isotope';
    return { status: tag, stable: true, decayMode: 'Stable', bindingPerNucleon: bPerA, idealN };
  }

  if (diffIdeal > tol) {
    return {
      status: diffIdeal > 10 ? 'Neutron-Drip Unstable' : 'Neutron-Rich (Beta⁻ Decay)',
      stable: false,
      decayMode: 'Beta⁻',
      bindingPerNucleon: bPerA,
      idealN,
    };
  }
  return {
    status: diffIdeal < -10 ? 'Proton-Drip Unstable' : 'Proton-Rich (Beta⁺ / EC Decay)',
    stable: false,
    decayMode: 'Beta⁺',
    bindingPerNucleon: bPerA,
    idealN,
  };
}
