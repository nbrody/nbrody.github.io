# Roadmap to the Living 3D Virtual Cell

**Target Destination:** `science/biology/cellBiology/`  
**Unifying Principle:** Every single component inside the 3D Virtual Cell—from a mitochondrion or nuclear pore down to a phospholipid bilayer, catalytic serine triad, heme iron atom, $3d$ orbital, or quark—can be interactively **broken down** through the Matter Atlas all the way to $10^{-18}\;\mathrm{m}$ and stepped back up to live cellular physiology.

---

## 1. Vision & Powers-of-Ten Scale Architecture

Right now, the Matter Atlas (`science/shared/matterBridge.js`) links **7 live interactive 3D web apps** spanning particle physics, quantum wavefunctions, atomic elements, covalent molecules, crystalline water/ice phases, 500 amino acids, and DNA-to-peptide folding.

To go directly from individual folded ~20-residue peptides (`genetics`) and small molecules (`moleculeBuilder`) to a coherent, physiologically alive eukaryotic/prokaryotic cell (`cellBiology`), we need **4 intermediate complexity stages**:
- **Stage 7 — Biomolecules & Cofactors:** Phospholipids, cholesterol, glycans, $\mathrm{ATP/ADP}$, $\mathrm{NAD}^+/\mathrm{NADH}$, $\mathrm{FAD}$, Acetyl-CoA, and Heme $b$ — the non-protein building blocks cells are constructed from and powered by.
- **Stage 8 — Membranes, Self-Assembly & Bioelectricity:** How hydrophobic lipid tails and polar headgroups spontaneously assemble into bilayers, micelles, and vesicles in water, host ion channels/pumps, and generate membrane voltage ($V_m$).
- **Stage 9 — Molecular Machines, Enzymes & Cytoskeleton:** Multi-subunit catalysts, rotary motors ($\mathrm{F_oF_1}$ ATP Synthase), ribosomes, dynamic microtubules/actin filaments, and kinesin/myosin cargo walkers.
- **Stage 10 — Metabolic & Gene Regulatory Networks:** Real-time coupled ODE flux linking glycolysis, the Krebs cycle, oxidative phosphorylation, second-messenger signaling ($\mathrm{Ca}^{2+}$, cAMP), and genetic feedback switches.

Together, these form an unbroken **11-stage ladder of emergence**:

```mermaid
flowchart TD
    S1["1. Particle Physics (Quarks, Gauge Bosons, Nuclei) [10^-18 m]"]
    S2["2. Quantum Orbitals & MO Bonding (psi Wavefunctions, sp3, pi) [10^-11 m]"]
    S3["3. Periodic Table (118 Elements, Biological Ions & Spectra) [10^-10 m]"]
    S4["4. Molecule Builder (Covalent Graphs, Nucleobases, Valences) [10^-9 m]"]
    S5["5. Ice Lab (H2O H-Bond Networks, Ice I-XVIII, Phase Diagram) [Solvent]"]
    S6A["6A. Amino Acids Atlas (22 Proteinogenic + 478 Analogs) [Monomers]"]
    S6B["6B. Genetics & Folding (B-DNA, 64 Codons, Peptides) [Macromolecules]"]

    S7["7. Biomolecules & Cofactors (Lipids, ATP, NADH, Heme, Glycans) [1-5 nm]"]
    S8["8. Membranes & Bioelectricity (Bilayers, Rafts, Channels, Nernst) [5-100 nm]"]
    S9["9. Molecular Machines & Cytoskeleton (ATP Synthase, Kinesin, 80S) [10-500 nm]"]
    S10["10. Metabolic & Regulatory Networks (Glycolysis, Krebs, ETC, GRN) [Systems]"]
    S11["11. Living 3D Virtual Cell (Organelles, Transport, Homeostasis) [1-50 um]"]

    S1 --> S2
    S2 --> S3
    S3 --> S4
    S3 --> S5
    S4 --> S5
    S4 --> S6A
    S4 --> S6B
    S6A --> S6B

    S4 --> S7
    S3 --> S7
    S7 --> S8
    S5 --> S8
    S6B --> S8
    S6B --> S9
    S7 --> S9
    S8 --> S9
    S7 --> S10
    S8 --> S10
    S9 --> S10

    S8 --> S11
    S9 --> S11
    S10 --> S11
    S6B --> S11
```

---

## 2. Audit of Existing 7 Foundation Pages

All 7 existing Matter Atlas apps already expose pure ES computational engines (no DOM/Three.js coupling) alongside full-bleed 3D Three.js + KaTeX stages. Here is how each existing module plugs upward into the Virtual Cell:

| Stage & App | Location in Workspace | Pure Engine Module | Scale | Cellular Primitives Already Supplied |
| :--- | :--- | :--- | :--- | :--- |
| **1 · Particle Physics** | `science/physics/particlePhysics/` | `js/particles.js` | $10^{-18}\;\mathrm{m}$ | Quarks, leptons, photon/gluon/Higgs glyphs, atomic nuclei ($Z, N, e^-$), nuclear decay, cosmic origin of bioelements |
| **2 · Quantum Orbitals** | `science/physics/quantumMechanics/` | `js/quantumEngine.js` | $10^{-11}\;\mathrm{m}$ | Hydrogenic orbitals $\psi_{n,\ell,m}$, $sp/sp^2/sp^3$ hybridization (peptide $C_\alpha$, amide $\pi$ conjugation, heme $d$-orbitals), HOMO–LUMO gaps |
| **3 · Periodic Table** | `science/chemistry/periodicTable/` | `science/shared/elementsData.js` | $10^{-10}\;\mathrm{m}$ | All 118 elements, Earth/500-AA tags, ionic radii & oxidation states for $\mathrm{Na}^+, \mathrm{K}^+, \mathrm{Ca}^{2+}, \mathrm{Mg}^{2+}, \mathrm{Fe}^{2+/3+}, \mathrm{Zn}^{2+}, \mathrm{Cl}^-$ |
| **4 · Molecule Builder** | `science/chemistry/moleculeBuilder/` | `js/builderEngine.js` | $10^{-9}\;\mathrm{m}$ | 3D covalent bond relaxation, valence validation, partial charges/dipoles, all 5 nucleobases (`A, T, C, G, U`), functional-group stamping |
| **5 · Ice Lab ($\mathrm{H_2O}$)** | `science/chemistry/physicalChemistry/iceLab/` | `js/iceEngine.js` | Solvent | Polar water H-bond networks, proton hopping, liquid/phase thermodynamics ($T, P$) underlying cytoplasmic crowding & hydrophobic effect |
| **6A · Amino Acids** | `science/chemistry/biochemistry/aminoAcids/` | `js/data.js`, `js/molecules.js` | Monomers | 20 canonical + `Sec` + `Pyl` + 478 expanded AAs with exact 3D coordinates, $\mathrm{p}K_a$, $\mathrm{pI}$, Kyte–Doolittle hydropathy, charge |
| **6B · Genetics & Folding** | `science/biology/genetics/` | `js/geneticsEngine.js` | Polymers | B-DNA double helix, mRNA transcription, 64-codon wheel (`UAG`/`UGA` expansion), NeRF 3D peptide folding, H-bonds, disulfide bridges, mutations |

**Shared Infrastructure:**
- `science/shared/matterBridge.js`: URL parameter deep-linking, `localStorage` workspace persistence (`nbrody_matter_atlas_v1`), `BroadcastChannel` cross-tab sync, and `.atlas-nav` toolbar.
- `science/shared/latex.js` & `science/shared/theme.css`: Unified KaTeX equation helpers and accessible dark-lab layout.

---

## 3. The 4 Intermediate Complexity Stages (Stages 7–10)

### Stage 7 — Biomolecules & Cofactors Studio
- **Directory:** `science/chemistry/biochemistry/biomolecules/`
- **Core Engine:** `js/biomoleculesEngine.js` (pure ES module importing `ELEMENT_BY_SYMBOL` and sharing structural graph compatibility with `builderEngine.js`)
- **Why Needed:** Cells are not built from amino acids and DNA alone. Phospholipids create compartments, glycans build energy reserves & walls, and small organic/organometallic cofactors carry electrons, phosphate energy, and oxygen.
- **3D Interactive Modes:**
  1. **Membrane Lipids & Amphiphiles:** POPC, POPE, Phosphatidylserine ($\mathrm{PS}^-$), Sphingomyelin, Cardiolipin (mitochondrial inner-membrane dimer!), and Cholesterol, highlighting **hydrophilic headgroup vs. hydrophobic acyl tails** and packing parameter $P_c = \frac{v}{a_0 l_c}$.
  2. **Energy & Redox Cofactors:** $\mathrm{ATP}^{4-} / \mathrm{ADP}^{3-} / \mathrm{AMP}$, $\mathrm{NAD}^+/\mathrm{NADH}$, $\mathrm{NADP}^+/\mathrm{NADPH}$, $\mathrm{FAD}/\mathrm{FADH_2}$, Acetyl-CoA, with highlighted high-energy phosphoanhydride/thioester bonds ($\Delta G^{\circ\prime} \approx -30.5\;\mathrm{kJ/mol}$).
  3. **Carbohydrates & Nucleoside Triphosphates:** $\alpha/\beta$-D-glucose (chair conformation + mutarotation), ribose/deoxyribose, $\mathrm{ATP/GTP/CTP/UTP}$ & $\mathrm{dNTP}$ monomers, and branched glycogen/cellulose oligomers.
  4. **Metalloprotein Prosthetic Groups:** **Heme $b$** ($\mathrm{Fe}^{2+}$-protoporphyrin IX), **Chlorophyll $a$** ($\mathrm{Mg}^{2+}$ chlorin ring), and $\mathrm{Fe_4S_4}$ iron-sulfur clusters.
- **Mathematical Models:**
  $$\Delta G_{\mathrm{ATP}} = \Delta G^{\circ\prime} + RT \ln \frac{[\mathrm{ADP}][\mathrm{P_i}]}{[\mathrm{ATP}]}, \qquad P_c = \frac{v_{\text{tail}}}{a_0 l_c}$$
- **Links:**
  - **Downward:** Click any functional moiety or metal center $\to$ `moleculeBuilder?preset=...`, `periodicTable?z=26|15|12`, `quantumMechanics?mode=mo`.
  - **Upward:** **"Send Lipid to Membrane Builder →"**, **"Export Cofactor to Metabolism →"**, **"Use NTP in Genetics →"**.

---

### Stage 8 — Membranes, Self-Assembly & Bioelectricity
- **Directory:** `science/chemistry/biochemistry/membranes/`
- **Core Engine:** `js/membraneEngine.js`
- **Why Needed:** A cell must separate "inside" from "outside," maintain selective ion gradients, and bend sheets into organelles (ER cisternae, mitochondrial cristae, transport vesicles).
- **3D Interactive Modes:**
  1. **Hydrophobic Self-Assembly Simulator:** Coarse-grained Langevin / coarse-bead physics of amphiphilic lipid molecules in polar water (`iceLab` solvent model): users watch randomly dispersed lipids spontaneously minimize hydrophobic free energy into a **planar bilayer**, **spherical micelle**, or **closed liposome vesicle** depending on lipid packing parameter $P_c$.
  2. **Lipid Bilayer Fluidity & Rafts:** Live lateral diffusion (FRAP photobleaching experiment in 3D!), unsaturated kinked cis-oleoyl vs. saturated stearoyl tails, and cholesterol ordering transitioning between gel ($L_\beta$), liquid-ordered ($L_o$ raft), and liquid-disordered ($L_\alpha$) phases.
  3. **Transmembrane Channels, Pumps & Osmosis:** Embed rotatable 3D membrane proteins (`Aquaporin`, $\mathrm{K^+}$ selectivity filter, voltage-gated $\mathrm{Na^+}$ channel, $\mathrm{Na^+/K^+}$-ATPase consuming 1 $\mathrm{ATP}$ from Stage 7 to pump $3\;\mathrm{Na^+}$ out / $2\;\mathrm{K^+}$ in) and trigger **osmotic swelling vs. crenation** by changing extracellular osmolarity.
  4. **Bioelectric Capacitor & Action Potential Lab:** Real-time **Nernst** equilibrium & **Goldman–Hodgkin–Katz (GHK)** membrane voltage solver with Hodgkin–Huxley gating stimulus.
- **Mathematical Models:**
  $$E_X = \frac{RT}{z_X F} \ln \frac{[X]_{\text{out}}}{[X]_{\text{in}}}, \qquad V_m = \frac{RT}{F} \ln \left( \frac{P_{\mathrm{K}}[\mathrm{K}^+]_o + P_{\mathrm{Na}}[\mathrm{Na}^+]_o + P_{\mathrm{Cl}}[\mathrm{Cl}^-]_i}{P_{\mathrm{K}}[\mathrm{K}^+]_i + P_{\mathrm{Na}}[\mathrm{Na}^+]_i + P_{\mathrm{Cl}}[\mathrm{Cl}^-]_o} \right)$$
- **Links:**
  - **Downward:** Inspect individual lipids in `biomolecules`, pore selectivity helices ($\mathrm{TVGYG}$) in `genetics` / `aminoAcids`, or solvated $\mathrm{Na}^+, \mathrm{K}^+$ hydration shells in `periodicTable` / `iceLab`.
  - **Upward:** **"Apply Membrane Composition to Virtual Cell Plasma Membrane / Cristae →"**.

---

### Stage 9 — Molecular Machines, Enzymes & Cytoskeleton
- **Directory:** `science/chemistry/biochemistry/molecularMachines/`
- **Core Engine:** `js/machinesEngine.js`
- **Why Needed:** Organelles do work via nanomechanical protein assemblies—motors walking along filaments, rotary turbines synthesizing ATP, and enzymatic active sites catalyzing reactions $10^{10}\times$ faster than uncatalyzed chemistry.
- **3D Interactive Modes:**
  1. **Active-Site Enzyme Catalysis & Kinetics:** Interactive 3D catalytic clefts (e.g., **Chymotrypsin Ser–His–Asp catalytic triad**, **Carbonic Anhydrase $\mathrm{Zn}^{2+}$ site**, **Hexokinase** induced fit) with live **Michaelis–Menten & Lineweaver–Burk** curves + competitive/allosteric inhibition sliders. Users can mutate the catalytic triad (jumping to `genetics`) and watch $k_{\text{cat}}$ collapse!
  2. **$\mathrm{F_oF_1}$ ATP Synthase Rotary Motor:** Real-time 3D chemo-mechanical simulation driven by proton motive force ($\Delta p$): $\mathrm{H}^+$ ions flow through the $c$-ring rotor, spinning the $\gamma$-stalk asymmetrically inside $\alpha_3\beta_3$ to cyclically switch Loose $\to$ Tight $\to$ Open states synthesizing $\mathrm{ADP} + \mathrm{P_i} \to \mathrm{ATP}$.
  3. **Cytoskeletal Tracks & Motor Walkers:** 3D **13-protofilament Microtubule** showing dynamic instability (**GTP-cap growth vs. catastrophe depolymerization**) and **F-Actin** double helix, with an ATP-hydrolyzing **Kinesin-1** dimer physically stepping hand-over-hand ($8\;\mathrm{nm}$ per $\mathrm{ATP}$) toward the $(+)$ end while hauling a lipid vesicle!
  4. **Central Dogma Complexes (80S Ribosome / RNA Pol II / Proteasome):** Multi-subunit macromolecular machines showing tRNA translocation (`genetics` mRNA + `aminoAcids` monomers) and ubiquitin-tagged protein degradation back into individual amino acids.
- **Mathematical Models:**
  $$v_0 = \frac{V_{\max}[S]}{K_M\left(1 + \frac{[I]}{K_I}\right) + [S]}, \qquad \Delta p = \Delta\Psi - \frac{2.303\,RT}{F}\Delta\mathrm{pH}$$
- **Links:**
  - **Downward:** Click any catalytic residue $\to$ `aminoAcids`; click bound $\mathrm{ATP}$/GTP/Heme $\to$ `biomolecules`; inspect subunit fold/mutation $\to$ `genetics`.
  - **Upward:** **"Mount Machine in Virtual Cell →"**.

---

### Stage 10 — Metabolic & Gene Regulatory Networks
- **Directory:** `science/chemistry/biochemistry/metabolism/`
- **Core Engine:** `js/metabolismEngine.js` (pure Runge–Kutta RK4 ODE solver tracking metabolite concentrations, $\mathrm{ATP}/\mathrm{ADP}$, $\mathrm{NADH}/\mathrm{NAD}^+$, proton gradient $\Delta\Psi_m$, $\mathrm{O_2}$, lactate, and mRNA/protein expression levels over time)
- **Why Needed:** A Virtual Cell isn't a static museum model—when you remove glucose or block oxygen or toggle a gene, real concentrations and fluxes must propagate through the entire cell.
- **3D Interactive Modes:**
  1. **Spatial 3D Pathway Map (Glycolysis $\to$ Krebs $\to$ ETC):** Cytosolic glycolysis (10 enzymatic steps yielding $2\;\mathrm{ATP} + 2\;\mathrm{NADH} + 2\;\text{Pyruvate}$) feeds across mitochondrial membranes into the **PDH + Citric Acid Cycle** ($8$ steps generating $\mathrm{NADH}$ & $\mathrm{FADH_2}$), driving **Complexes I–IV + ATP Synthase** ($\sim 30\text{–}32\;\mathrm{ATP}/\text{Glucose}$).
  2. **Perturbation & Inhibitor Workbench:** Flip real biochemical switches and watch dynamic steady states shift live on integrated phase/time-series plots:
     - *Hypoxia (Remove $\mathrm{O_2}$)* $\to$ ETC halts, $\mathrm{NADH}$ backs up, flux diverts into **Lactate Dehydrogenase fermentation**.
     - *Cyanide / CO (Complex IV block)* vs. *Oligomycin (ATP Synthase block)* vs. *DNP Protonophore (Uncoupler: $\Delta\Psi_m$ collapses into heat!)*.
  3. **Second-Messenger Signaling ($\mathrm{Ca}^{2+}$ / cAMP / MAPK):** Ligand $\to$ GPCR $\to$ $\mathrm{G_\alpha}$ $\to$ Adenylyl Cyclase $\to$ cAMP/PKA oscillation waves and ER $\mathrm{IP_3}$-mediated $\mathrm{Ca}^{2+}$ spikes.
  4. **Gene Regulatory Network (GRN) Simulator:** Coupled Hill-function transcriptional circuits (**Lac Operon bistable switch**, **Synthetic Repressilator 3-gene oscillator**, **Heat-Shock / Hypoxia HIF-1$\alpha$ stress response**) generating live mRNA transcripts passed directly into `genetics`.
- **Mathematical Models:**
  $$\frac{d[m_i]}{dt} = \frac{\alpha_i}{1 + ([p_j]/K_{ij})^{n_H}} - \gamma_m [m_i], \qquad \Delta G_{\text{redox}} = -nF\,\Delta E^{\circ\prime}$$
- **Links:**
  - **Downward:** Click any enzyme node $\to$ `molecularMachines` (Stage 9); click any metabolite/cofactor $\to$ `biomolecules` (Stage 7); click regulated gene $\to$ `genetics` (Stage 6B).
  - **Upward:** **"Drive Virtual Cell Physiology with This Metabolic State →"**.

---

## 4. Stage 11 — The Living 3D Virtual Cell (`science/biology/cellBiology/`)

Once Stages 7–10 are built, the **Virtual Cell** brings everything together as a real-time cutaway 3D organelle simulation with a unified **"Break Down / Drill-Down Inspector"**: clicking any organelle, macromolecule, ion channel, or metabolite lets you either dissect it *in place* (cross-section LOD) OR jump down into the specialized Matter Atlas page seeded with that exact component.

### Organelle & Component Decomposition Matrix

Every component inside `cellBiology` decomposes cleanly down the Matter Atlas stack:

| # | Cellular Component | Live Role Inside Virtual Cell | Sub-Components Inside `cellBiology` | Complete Drill-Down Chain (Down to Atoms & Quarks) |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Plasma Membrane & Ion Channels** | Maintains cell boundary, osmotic balance, and $V_m \approx -70\;\mathrm{mV}$ | Phospholipid bilayer, cholesterol rafts, $\mathrm{Na^+/K^+}$-ATPase, $\mathrm{K^+}/\mathrm{Na^+}$ channels, aquaporins, glycocalyx | **Cell** $\to$ **Membranes (8)** $\to$ **Biomolecules (7)** (`POPC`, cholesterol) & **Genetics (6B)** (channel TM helices) $\to$ **Amino Acids (6A)** $\to$ **Molecules (4)** $\to$ **Elements (3)** ($\mathrm{Na, K, P}$) $\to$ **Quantum (2)** $\to$ **Particles (1)** |
| **2** | **Cytosol & Crowded Aqueous Solvent** | Diffusive medium ($70\%\;\mathrm{H_2O}$), ionic strength, pH buffer, glycolysis | Crowded macromolecular environment, $\mathrm{H_2O}$ H-bond solvent, buffered ions ($\mathrm{K^+, Mg^{2+}, Cl^-}$), glycolytic enzymes | **Cell** $\to$ **Metabolism (10)** (glycolysis) & **Ice Lab (5)** ($\mathrm{H_2O}$ H-bonds) $\to$ **Molecules (4)** $\to$ **Elements (3)** ($\mathrm{H, O, Mg}$) $\to$ **Quantum (2)** ($sp^3$ $104.5^\circ$) $\to$ **Particles (1)** |
| **3** | **Nucleus, Chromatin & Nuclear Pores** | Houses genome, replicates DNA, regulates transcription, exports mRNA | Double nuclear envelope, NPC basket channels, euchromatin/heterochromatin nucleosomes, nucleolus | **Cell** $\to$ **Metabolism / GRN (10)** (gene switches) $\to$ **Genetics (6B)** (3D B-DNA + mRNA + Lys acetylation) $\to$ **Molecules (4)** (`A, T, C, G, U`) $\to$ **Elements (3)** ($\mathrm{P, N, C, H, O}$) $\to$ **Quantum (2)** $\to$ **Particles (1)** |
| **4** | **Ribosomes & Polysomes** | Translates exported mRNA transcripts into nascent polypeptides | Free cytosolic vs. ER-docked 80S/70S ribosomes, tRNA A/P/E sites, nascent chains | **Cell** $\to$ **Molecular Machines (9)** (80S translocation) $\to$ **Genetics (6B)** (64-codon wheel + peptide fold) $\to$ **Amino Acids (6A)** (22 / 500 AAs) $\to$ **Molecules (4)** $\to$ **Elements (3)** $\to$ **Quantum (2)** $\to$ **Particles (1)** |
| **5** | **Endoplasmic Reticulum (Rough & Smooth)** | Co-translational protein folding, $N$-glycosylation, disulfide isomerization, lipid & $\mathrm{Ca}^{2+}$ storage | Flattened cisternae with Sec61 translocons, chaperone BiP, PDI disulfide foldases, SERCA $\mathrm{Ca}^{2+}$ pumps, phospholipid synthesis | **Cell** $\to$ **Molecular Machines (9)** (chaperones) & **Membranes (8)** (ER membrane) $\to$ **Biomolecules (7)** (lipids, glycans) & **Genetics (6B)** (S–S disulfide folding) $\to$ **Elements (3)** ($\mathrm{Ca, S, Se}$) $\to$ **Quantum (2)** $\to$ **Particles (1)** |
| **6** | **Golgi Apparatus & Vesicles** | Sorts, glycosylates, and packages cargo into clathrin/COPI/COPII vesicles | *cis* / *medial* / *trans*-Golgi stacked cisternae, budding secretory & endocytic vesicles | **Cell** $\to$ **Membranes (8)** (budding curvature physics) & **Biomolecules (7)** (oligosaccharide glycans) $\to$ **Molecules (4)** $\to$ **Elements (3)** $\to$ **Quantum (2)** $\to$ **Particles (1)** |
| **7** | **Mitochondria (Cristae Powerhouses)** | Generates ~90% of cellular $\mathrm{ATP}$ via Krebs cycle + ETC + $\Delta\Psi_m$ | Porin outer membrane, folded inner cristae (cardiolipin-rich), matrix mtDNA, Complexes I–IV, $\mathrm{F_oF_1}$ ATP Synthase | **Cell** $\to$ **Metabolism (10)** (Krebs + ETC ODE) $\to$ **Molecular Machines (9)** (ATP Synthase rotor) $\to$ **Biomolecules (7)** ($\mathrm{ATP, NADH, FAD}$, Heme $b$) $\to$ **Periodic Table (3)** ($\mathrm{Fe, Cu, S, P}$) $\to$ **Quantum (2)** $\to$ **Particles (1)** |
| **8** | **Cytoskeleton & Motor Transport** | Structural polarity, cell shape, organelle positioning, vesicle highways | Centrosome MTOC, $25\;\mathrm{nm}$ dynamic Microtubules, cortical F-Actin mesh, Intermediate Filaments, Kinesin/Dynein walkers | **Cell** $\to$ **Molecular Machines (9)** (Kinesin $8\;\mathrm{nm}$ stepping + GTP catastrophe) $\to$ **Biomolecules (7)** ($\mathrm{ATP/GTP}$) & **Genetics (6B)** (tubulin fold) $\to$ **Amino Acids (6A)** $\to$ **Molecules (4)** $\to$ **Elements (3)** $\to$ **Quantum (2)** $\to$ **Particles (1)** |
| **9** | **Lysosomes, Peroxisomes & Proteasomes** | Acidic ($\mathrm{pH}\;4.8$) autophagy, $\mathrm{H_2O_2}$ catalase detoxification, protein recycling | V-ATPase proton pumps, hydrolases, catalase heme tetramers, 26S proteasome barrels | **Cell** $\to$ **Molecular Machines (9)** (proteasome / catalase) $\to$ **Biomolecules (7)** (Heme, $\mathrm{H_2O_2}$) $\to$ **Amino Acids (6A)** (recycled monomers) $\to$ **Molecules (4)** $\to$ **Elements (3)** $\to$ **Quantum (2)** $\to$ **Particles (1)** |
| **10** | **Archetype-Specific Modules** *(Plant & Prokaryote Modes)* | Photosynthetic energy capture, turgor wall support, or streamlined prokaryotic minimalism | **Plant:** Chloroplast (thylakoid Photosystems I/II, chlorophyll, Rubisco) + central vacuole + cellulose wall. **Prokaryote:** Nucleoid, 70S ribosomes, peptidoglycan wall (D-Ala/D-Glu!), rotary flagellum | **Cell** $\to$ **Metabolism (10)** (Calvin Cycle) & **Molecular Machines (9)** (bacterial flagellar motor / Photosystem) $\to$ **Biomolecules (7)** (Chlorophyll $\mathrm{Mg}^{2+}$, cellulose) & **Amino Acids (6A)** (D-isomers) $\to$ **Elements (3)** ($\mathrm{Mg, Mn}$) $\to$ **Quantum (2)** $\to$ **Particles (1)** |

### Live Virtual Cell Interactive Modes
1. **3D Organelle Atlas & Cutaway:** Interactive cutaway clipping plane, individual organelle solo/xray toggles, and raycasted click-to-inspect + **"Break Down Component ↓"** breadcrumb jumps.
2. **Real-Time Physiology & Stress Experiments:** Connects directly to Stage 10's ODE engine so cutting $\mathrm{O_2}$, starving glucose, applying Cyanide or Oligomycin, or causing **osmotic shock** visually alters live 3D organelle behavior (mitochondrial membrane glow drops, kinesin motors stall when $\mathrm{ATP}$ runs dry, cell swells or shrinks).
3. **Central Dogma End-to-End Trace:** Follow a single mutated gene (e.g., *Sickle-Cell $\beta$-Globin* or an *expanded-code UAG protein* from `genetics`) as it leaves a nuclear pore, translates at an ER/cytosol ribosome, buds through the Golgi, or misfolds in the proteasome!
4. **Cell Archetype Switcher:** Compare **Animal Eukaryote** vs. **Plant Cell (Chloroplast + Cell Wall)** vs. **Prokaryote (*E. coli* / Minimal Cell)** sharing conserved chemistry (`ATP`, phospholipids, genetic code) on different architectural scales.

---

## 5. Cross-App Integration Architecture (`matterBridge.js` v2)

Expanding from 7 apps to 11 apps requires upgrading `science/shared/matterBridge.js` cleanly so navigation stays intuitive rather than overflowing the top bar:

1. **Hierarchical Scale Menu + Drill-Down Breadcrumb Stack (`drillStack`):**
   - Replace a flat 11-button single row with a compact **4-group Scale Stepper** (`Matter [Particles · Quantum · Elements]` $\to$ `Chemistry [Molecules · Ice Lab · Biomolecules]` $\to$ `Macromolecules [Amino Acids · Genetics · Membranes · Machines]` $\to$ `Systems & Cell [Metabolism · Virtual Cell]`), keeping the current group expanded in `.atlas-nav`.
   - Store a lightweight `drillStack` in `localStorage` / URL (`?from=cellBiology&focus=mitochondrion`) so whenever a user drills down from `Virtual Cell → Mitochondrion → ATP Synthase → ATP → Phosphorus → 3p Orbital`, a prominent pill appears in the top bar: **`← Return to Mitochondrion (Virtual Cell)`**.
2. **Extended Workspace Schema (`nbrody_matter_atlas_v2`, backward-compatible with `v1`):**
   - Preserve existing keys: `forgedElements`, `elementPalette`, `customMolecules`, `lastActiveElementZ`, `peptideChain`, `geneticSettings`.
   - Add:
     - `selectedBiomoleculeId` / `customLipids`: lipids & cofactors sent upward from Stage 7 to Stages 8–11.
     - `membraneProfile`: lipid composition + computed resting voltage $V_m$ synced between Stage 8 and Stage 11's plasma membrane.
     - `metabolicProfile`: substrate inputs (`glucoseMm`, `o2Fraction`, `inhibitors`) and live flux outputs (`atpRatio`, `nadhRatio`, `lactateRate`, `deltaPsiM`) driving Stage 11 in real time.
     - `cellArchetype`: `'animal' | 'plant' | 'prokaryote'`.
     - `drillStack`: `[{ appKey, label, query }]`.

---

## 6. Engineering Standards & Phased Build Roadmap

### Shared Quality Standards (Across Stages 7–11)
- **Decoupled Pure Engines:** Every app splits numerical physics, thermodynamics, crystallography, or ODE math into a pure ES module (`*Engine.js`) with zero DOM/Three.js dependencies so every equation can be verified in Node.js before touching the browser.
- **Real-Time Performance Budget:** Use `THREE.InstancedMesh` for lipids, solvent water, nucleosomes, and metabolite particles, preallocated geometry pools, and capped frame loops so full-cell scenes sustain smooth interaction without memory leaks on mode switch (`disposeGroup`).
- **Mathematical & Visual Honesty:** Every formula, concentration ratio, free energy ($\Delta G$), Nernst/GHK voltage, and kinetic rate uses KaTeX (`science/shared/latex.js`) — zero Unicode subscripts/superscripts in math notation.
- **Accessibility & Modern Web Guidance:** Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), `<button type="button">` toggles with `aria-pressed`, explicit `<label for>`, `accent-color` with `@supports not` slider fallbacks, single `#liveAnnouncer` (`aria-live="polite"`), and `prefers-reduced-motion` animation guards.

### Implementation Phases

- **Phase A — Bridge v2 + Stage 7 (`Biomolecules & Cofactors`):**
  - *Deliverables:* Upgrade `matterBridge.js` + `theme.css` grouped scale nav + `drillStack`; create `science/chemistry/biochemistry/biomolecules/` (`index.html`, `style.css`, `js/biomoleculesEngine.js`, `js/app.js`) with phospholipids, cholesterol, $\mathrm{ATP/NADH/FAD}$, glycans, and Heme/Chlorophyll.
  - *Done When:* Node verifies molecular formulas/MW/packing parameters across all biomolecules, and clicking a heme/nucleobase jumps seamlessly to `moleculeBuilder`, `periodicTable`, or `quantumMechanics`.

- **Phase B — Stage 8 (`Membranes, Self-Assembly & Bioelectricity`):**
  - *Deliverables:* Create `science/chemistry/biochemistry/membranes/` (`index.html`, `style.css`, `js/membraneEngine.js`, `js/app.js`) with bilayer/vesicle self-assembly, fluidity phase slider, ion channels, osmotic stress, and interactive Nernst/GHK plot.
  - *Done When:* Node verifies exact Nernst & GHK equilibrium potentials ($V_m \approx -70\;\mathrm{mV}$), bilayer packing transitions, and osmotic balance; live 3D membrane links down to `biomolecules`, `iceLab`, and `genetics`.

- **Phase C — Stage 9 (`Molecular Machines, Enzymes & Cytoskeleton`):**
  - *Deliverables:* Create `science/chemistry/biochemistry/molecularMachines/` (`index.html`, `style.css`, `js/machinesEngine.js`, `js/app.js`) with catalytic triad enzyme kinetics, rotating $\mathrm{F_oF_1}$ ATP Synthase, dynamic microtubules + stepping Kinesin, and 80S ribosome.
  - *Done When:* Node verifies Michaelis–Menten rates under competitive inhibition, proton-motive torque coupling, and catalytic-site mutation effects linked from `genetics` and `aminoAcids`.

- **Phase D — Stage 10 (`Metabolic & Gene Regulatory Networks`):**
  - *Deliverables:* Create `science/chemistry/biochemistry/metabolism/` (`index.html`, `style.css`, `js/metabolismEngine.js`, `js/app.js`) with coupled RK4 ODEs for Glycolysis, Krebs, ETC, fermentation fallback, $\mathrm{Ca}^{2+}$ spikes, and Lac/Repressilator GRN circuits.
  - *Done When:* Node verifies conservation/steady-state stability under normoxia, hypoxia (lactate surge), cyanide Complex IV block, and DNP uncoupling, exporting live metabolic state via `matterBridge`.

- **Phase E — Stage 11 (`Living 3D Virtual Cell`):**
  - *Deliverables:* Create `science/biology/cellBiology/` (`index.html`, `style.css`, `js/cellEngine.js`, `js/app.js`) implementing the 3D cutaway Animal / Plant / Prokaryote cell, live organelle stress experiments driven by Stage 10's ODEs, central-dogma molecule tracking, and full multi-scale drill-down + `← Return` breadcrumbs across all **11** Matter Atlas stages.
  - *Done When:* Every row of the **Organelle Decomposition Matrix** successfully drills down to Stages 1–10 and returns cleanly via `drillStack`, passes Node engine checks, and renders with zero console/KaTeX errors in live browser verification.
