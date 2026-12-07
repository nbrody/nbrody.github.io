import { buildMolecule3D } from './molecules.js';

/**
 * Curated & systematically constructed dataset of 500 amino acids:
 * - 20 canonical proteinogenic amino acids
 * - 2 rare genetically encoded proteinogenic amino acids (Sec, Pyl)
 * - ~80 famous non-proteinogenic metabolic, neuroactive, PTM, plant, & meteoritic amino acids
 * - ~398 systematically built real chemical analogs (D-isomers, N-alkyl, alpha-disub, beta/omega, halogenated, heteroaromatic, chalcogen, bioorthogonal)
 */

const CANONICAL_RAW = [
  {
    id: 'gly', name: 'Glycine', code3: 'Gly', code1: 'G', tier: 'canonical',
    chemGroup: 'nonpolar', originGroup: 'canonical', backboneType: 'achiral',
    codons: ['GGU', 'GGC', 'GGA', 'GGG'], essentiality: 'Non-essential',
    hydropathy: -0.4, pI: 5.97, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'achiral' },
    sideChain: { kind: 'H' },
    note: 'The only achiral proteinogenic amino acid. Its single-hydrogen side chain grants exceptional backbone flexibility in tight turns and collagen helices.',
  },
  {
    id: 'ala', name: 'Alanine', code3: 'Ala', code1: 'A', tier: 'canonical',
    chemGroup: 'nonpolar', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['GCU', 'GCC', 'GCA', 'GCG'], essentiality: 'Non-essential',
    hydropathy: 1.8, pI: 6.00, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'alkyl', len: 1 },
    note: 'Compact methyl side chain with high alpha-helix propensity. Central hub in the glucose-alanine cycle between muscle and liver.',
  },
  {
    id: 'val', name: 'Valine', code3: 'Val', code1: 'V', tier: 'canonical',
    chemGroup: 'nonpolar', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['GUU', 'GUC', 'GUA', 'GUG'], essentiality: 'Essential',
    hydropathy: 4.2, pI: 5.96, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'val' },
    note: 'Beta-branched hydrophobic amino acid that favors beta-sheets and packs tightly inside protein hydrophobic cores.',
  },
  {
    id: 'leu', name: 'Leucine', code3: 'Leu', code1: 'L', tier: 'canonical',
    chemGroup: 'nonpolar', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['UUA', 'UUG', 'CUU', 'CUC', 'CUA', 'CUG'], essentiality: 'Essential',
    hydropathy: 3.8, pI: 5.98, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'leu' },
    note: 'Most abundant residue in transmembrane helices and leucine-zipper transcription factor coiled coils.',
  },
  {
    id: 'ile', name: 'Isoleucine', code3: 'Ile', code1: 'I', tier: 'canonical',
    chemGroup: 'nonpolar', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['AUU', 'AUC', 'AUA'], essentiality: 'Essential',
    hydropathy: 4.5, pI: 6.02, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'ile' },
    note: 'Most hydrophobic canonical residue by Kyte-Doolittle index (4.5), bearing two chiral centers at Cα and Cβ.',
  },
  {
    id: 'pro', name: 'Proline', code3: 'Pro', code1: 'P', tier: 'canonical',
    chemGroup: 'cyclic', originGroup: 'canonical', backboneType: 'cyclicImino',
    codons: ['CCU', 'CCC', 'CCA', 'CCG'], essentiality: 'Non-essential',
    hydropathy: -1.6, pI: 6.30, pKa: null, charge: 0,
    backbone: { type: 'cyclicImino', ringSize: 5, stereo: 'L' },
    sideChain: { kind: 'H' },
    note: 'Cyclic secondary imino acid that locks φ near -60°, acting as an alpha-helix breaker and stabilizing beta-turns and collagen.',
  },
  {
    id: 'met', name: 'Methionine', code3: 'Met', code1: 'M', tier: 'canonical',
    chemGroup: 'chalcogen', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['AUG'], essentiality: 'Essential',
    hydropathy: 1.9, pI: 5.74, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'chalcogen', preC: 2, el: 'S', postC: 1 },
    note: 'Universal translation initiator (AUG) and precursor of S-adenosylmethionine (SAM), the cell’s primary methyl donor.',
  },
  {
    id: 'phe', name: 'Phenylalanine', code3: 'Phe', code1: 'F', tier: 'canonical',
    chemGroup: 'aromatic', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['UUU', 'UUC'], essentiality: 'Essential',
    hydropathy: 2.8, pI: 5.48, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'phenyl', linkers: 1 },
    note: 'Nonpolar benzyl side chain engaging in π-stacking and cation-π interactions inside folded proteins.',
  },
  {
    id: 'tyr', name: 'Tyrosine', code3: 'Tyr', code1: 'Y', tier: 'canonical',
    chemGroup: 'aromatic', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['UAU', 'UAC'], essentiality: 'Conditionally essential',
    hydropathy: -1.3, pI: 5.66, pKa: 10.07, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 3, group: 'OH' }] },
    note: 'Phenolic hydroxyl allows hydrogen bonding, receptor tyrosine kinase phosphorylation, and radical electron transfer in photosystems.',
  },
  {
    id: 'trp', name: 'Tryptophan', code3: 'Trp', code1: 'W', tier: 'canonical',
    chemGroup: 'aromatic', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['UGG'], essentiality: 'Essential',
    hydropathy: -0.9, pI: 5.89, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'indole', linkers: 1 },
    note: 'Largest canonical amino acid; its UV-fluorescent indole ring anchors membrane proteins at lipid-water interfaces and yields serotonin.',
  },
  {
    id: 'ser', name: 'Serine', code3: 'Ser', code1: 'S', tier: 'canonical',
    chemGroup: 'polar', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['UCU', 'UCC', 'UCA', 'UCG', 'AGU', 'AGC'], essentiality: 'Non-essential',
    hydropathy: -0.8, pI: 5.68, pKa: 13.0, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'hydroxy', len: 1 },
    note: 'Primary alcohol nucleophile in catalytic triads of serine proteases and major site of O-linked glycosylation and phosphorylation.',
  },
  {
    id: 'thr', name: 'Threonine', code3: 'Thr', code1: 'T', tier: 'canonical',
    chemGroup: 'polar', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['ACU', 'ACC', 'ACA', 'ACG'], essentiality: 'Essential',
    hydropathy: -0.7, pI: 5.60, pKa: 13.0, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'hydroxy', len: 2, ohAt: 0 },
    note: 'Beta-branched secondary alcohol with two chiral centers; prominent phosphorylation target and beta-sheet stabilizer.',
  },
  {
    id: 'cys', name: 'Cysteine', code3: 'Cys', code1: 'C', tier: 'canonical',
    chemGroup: 'chalcogen', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['UGU', 'UGC'], essentiality: 'Conditionally essential',
    hydropathy: 2.5, pI: 5.07, pKa: 8.18, charge: -0.1,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'chalcogen', preC: 1, el: 'S', postC: 0 },
    note: 'Reactive thiol forms structural disulfide bridges, coordinates Zn²⁺/Fe-S clusters, and drives redox signaling.',
  },
  {
    id: 'asn', name: 'Asparagine', code3: 'Asn', code1: 'N', tier: 'canonical',
    chemGroup: 'polar', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['AAU', 'AAC'], essentiality: 'Non-essential',
    hydropathy: -3.5, pI: 5.41, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'amide', len: 1 },
    note: 'First amino acid ever isolated (1806 from asparagus); its carboxamide accepts N-linked glycans in the ER.',
  },
  {
    id: 'gln', name: 'Glutamine', code3: 'Gln', code1: 'Q', tier: 'canonical',
    chemGroup: 'polar', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['CAA', 'CAG'], essentiality: 'Conditionally essential',
    hydropathy: -3.5, pI: 5.65, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'amide', len: 2 },
    note: 'Most abundant free amino acid in human blood; primary nitrogen shuttle across tissues and fuel for rapidly dividing cells.',
  },
  {
    id: 'asp', name: 'Aspartic Acid', code3: 'Asp', code1: 'D', tier: 'canonical',
    chemGroup: 'acidic', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['GAU', 'GAC'], essentiality: 'Non-essential',
    hydropathy: -3.5, pI: 2.77, pKa: 3.65, charge: -1,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'acidic', len: 1 },
    note: 'Negatively charged carboxylate at physiological pH; coordinates Mg²⁺/Ca²⁺ ions and serves as proton relay in active sites.',
  },
  {
    id: 'glu', name: 'Glutamic Acid', code3: 'Glu', code1: 'E', tier: 'canonical',
    chemGroup: 'acidic', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['GAA', 'GAG'], essentiality: 'Non-essential',
    hydropathy: -3.5, pI: 3.22, pKa: 4.25, charge: -1,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'acidic', len: 2 },
    note: 'Primary excitatory neurotransmitter in the vertebrate CNS and source of savory umami taste.',
  },
  {
    id: 'lys', name: 'Lysine', code3: 'Lys', code1: 'K', tier: 'canonical',
    chemGroup: 'basic', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['AAA', 'AAG'], essentiality: 'Essential',
    hydropathy: -3.9, pI: 9.74, pKa: 10.53, charge: 1,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'basic', len: 4 },
    note: 'Long flexible butylammonium side chain; histone lysine acetylation/methylation forms the core of epigenetic regulation.',
  },
  {
    id: 'arg', name: 'Arginine', code3: 'Arg', code1: 'R', tier: 'canonical',
    chemGroup: 'basic', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['CGU', 'CGC', 'CGA', 'CGG', 'AGA', 'AGG'], essentiality: 'Conditionally essential',
    hydropathy: -4.5, pI: 10.76, pKa: 12.48, charge: 1,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'guanidino', len: 3 },
    note: 'Resonance-stabilized guanidinium (pKa 12.48) stays protonated even in buried salt bridges and binds DNA/RNA phosphate backbones.',
  },
  {
    id: 'his', name: 'Histidine', code3: 'His', code1: 'H', tier: 'canonical',
    chemGroup: 'basic', originGroup: 'canonical', backboneType: 'L-alpha',
    codons: ['CAU', 'CAC'], essentiality: 'Essential',
    hydropathy: -3.2, pI: 7.59, pKa: 6.00, charge: 0.1,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'heterocycle5', linkers: 1, elements: ['C', 'N', 'C', 'N', 'C'], orders: [2, 1, 1, 2, 1] },
    note: 'Imidazole pKa (~6.0) sits right near physiological pH, making histidine nature’s premier general acid-base catalyst and heme ligand.',
  },
];

const RARE_ENCODED_RAW = [
  {
    id: 'sec', name: 'Selenocysteine', code3: 'Sec', code1: 'U', tier: 'rareEncoded',
    chemGroup: 'chalcogen', originGroup: 'rareEncoded', backboneType: 'L-alpha',
    codons: ['UGA (+SECIS)'], essentiality: '21st encoded',
    hydropathy: 2.3, pI: 5.47, pKa: 5.20, charge: -1,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'chalcogen', preC: 1, el: 'Se', postC: 0 },
    note: 'The 21st proteinogenic amino acid across all domains of life. Replacing sulfur with selenium lowers selenol pKa to ~5.2 for hyper-reactive redox catalysis.',
  },
  {
    id: 'pyl', name: 'Pyrrolysine', code3: 'Pyl', code1: 'O', tier: 'rareEncoded',
    chemGroup: 'basic', originGroup: 'rareEncoded', backboneType: 'L-alpha',
    codons: ['UAG (+PYLIS)'], essentiality: '22nd encoded',
    hydropathy: -1.4, pI: 7.80, pKa: 9.20, charge: 0.5,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'pyrrolysine' },
    note: 'The 22nd proteinogenic amino acid, encoded by UAG in methanogenic archaea and select bacteria; forms an electrophilic Schiff base for methylamine metabolism.',
  },
];

// ─── ~80 Famous Non-Proteinogenic Amino Acids ────────────────────────────────
const FAMOUS_RAW = [
  // Metabolic & Neuroactive
  { id: 'orn', name: 'L-Ornithine', code3: 'Orn', originGroup: 'metabolic', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -3.8, pI: 9.7, pKa: 10.7, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 3 }, note: 'Key urea cycle intermediate carrying the amino group before citrulline synthesis.' },
  { id: 'cit', name: 'L-Citrulline', code3: 'Cit', originGroup: 'metabolic', chemGroup: 'polar', backboneType: 'L-alpha', hydropathy: -2.9, pI: 5.9, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'urea', len: 3 }, note: 'Urea cycle amino acid and nitric oxide synthase byproduct; abundant in watermelon rind.' },
  { id: 'hcys', name: 'L-Homocysteine', code3: 'Hcy', originGroup: 'metabolic', chemGroup: 'chalcogen', backboneType: 'L-alpha', hydropathy: 2.1, pI: 5.3, pKa: 8.9, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'chalcogen', preC: 2, el: 'S', postC: 0 }, note: 'Methyl-cycle intermediate connecting methionine and cysteine; elevated plasma levels mark vascular stress.' },
  { id: 'hser', name: 'L-Homoserine', code3: 'Hse', originGroup: 'metabolic', chemGroup: 'polar', backboneType: 'L-alpha', hydropathy: -1.1, pI: 5.7, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'hydroxy', len: 2 }, note: 'Central plant/microbial precursor to methionine, threonine, and isoleucine.' },
  { id: 'gaba', name: 'γ-Aminobutyric Acid (GABA)', code3: 'GABA', originGroup: 'metabolic', chemGroup: 'polar', backboneType: 'omega', hydropathy: -2.4, pI: 7.3, pKa: null, charge: 0, backbone: { type: 'omega', chainLen: 3 }, sideChain: { kind: 'H' }, note: 'Principal inhibitory neurotransmitter in the mature mammalian central nervous system.' },
  { id: 'bala', name: 'β-Alanine', code3: 'βAla', originGroup: 'metabolic', chemGroup: 'polar', backboneType: 'omega', hydropathy: -1.6, pI: 6.9, pKa: null, charge: 0, backbone: { type: 'omega', chainLen: 2 }, sideChain: { kind: 'H' }, note: 'Naturally occurring beta-amino acid forming carnosine and pantothenic acid (vitamin B5).' },
  { id: 'ldopa', name: 'L-DOPA (Levodopa)', code3: 'DOPA', originGroup: 'metabolic', chemGroup: 'aromatic', backboneType: 'L-alpha', hydropathy: -1.9, pI: 5.6, pKa: 9.8, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 2, group: 'OH' }, { pos: 3, group: 'OH' }] }, note: 'Catechol amino acid precursor of dopamine and melanin; crosses the blood-brain barrier.' },
  { id: 'htp5', name: '5-Hydroxy-L-tryptophan (5-HTP)', code3: '5HTP', originGroup: 'metabolic', chemGroup: 'aromatic', backboneType: 'L-alpha', hydropathy: -1.6, pI: 5.8, pKa: 10.0, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'indole', linkers: 1, subs: [{ pos: 5, group: 'OH' }] }, note: 'Direct biosynthetic precursor of the neurotransmitter serotonin.' },
  { id: 'kyn', name: 'L-Kynurenine', code3: 'Kyn', originGroup: 'metabolic', chemGroup: 'aromatic', backboneType: 'L-alpha', hydropathy: -1.4, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'kynurenine' }, note: 'Major tryptophan catabolite linking immune regulation, NAD+ synthesis, and UV filtering in the eye lens.' },
  { id: 'sarc', name: 'Sarcosine (N-Methylglycine)', code3: 'Sar', originGroup: 'metabolic', chemGroup: 'nonpolar', backboneType: 'nAlkyl', hydropathy: -0.2, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'achiral', nSub: 'Me' }, sideChain: { kind: 'H' }, note: 'Glycine-betaine demethylation intermediate and natural glycine transporter-1 inhibitor.' },
  { id: 'dmg', name: 'N,N-Dimethylglycine', code3: 'DMG', originGroup: 'metabolic', chemGroup: 'nonpolar', backboneType: 'nAlkyl', hydropathy: 0.1, pI: 6.2, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'achiral', nSub: 'Me2' }, sideChain: { kind: 'H' }, note: 'Choline-betaine pathway intermediate found in beans and cereal grains.' },
  { id: 'pip', name: 'L-Pipecolic Acid', code3: 'Pip', originGroup: 'metabolic', chemGroup: 'cyclic', backboneType: 'cyclicImino', hydropathy: -0.6, pI: 6.3, pKa: null, charge: 0, backbone: { type: 'cyclicImino', ringSize: 6, stereo: 'L' }, sideChain: { kind: 'H' }, note: 'Six-membered homolog of proline generated during lysine catabolism and plant systemic immunity.' },
  { id: 'aad', name: 'L-α-Aminoadipic Acid', code3: 'Aad', originGroup: 'metabolic', chemGroup: 'acidic', backboneType: 'L-alpha', hydropathy: -3.2, pI: 3.3, pKa: 4.4, charge: -1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'acidic', len: 3 }, note: 'One-methylene-longer homolog of glutamate formed in mammalian lysine breakdown.' },
  { id: 'ala5', name: '5-Aminolevulinic Acid', code3: '5ALA', originGroup: 'metabolic', chemGroup: 'polar', backboneType: 'omega', hydropathy: -2.1, pI: 6.0, pKa: null, charge: 0, backbone: { type: 'omega', chainLen: 4, ketoAt: 1 }, sideChain: { kind: 'H' }, note: 'Universal committed precursor of all tetrapyrroles: heme, chlorophyll, and vitamin B12.' },
  { id: 'paba', name: 'p-Aminobenzoic Acid (PABA)', code3: 'PABA', originGroup: 'metabolic', chemGroup: 'aromatic', backboneType: 'omega', hydropathy: 0.4, pI: 4.1, pKa: 4.9, charge: -0.5, backbone: { type: 'aromaticBackbone', ortho: false }, sideChain: { kind: 'H' }, note: 'Essential bacterial intermediate for folic acid biosynthesis, targeted by sulfonamide antibiotics.' },
  { id: 'anth', name: 'Anthranilic Acid', code3: 'Ant', originGroup: 'metabolic', chemGroup: 'aromatic', backboneType: 'omega', hydropathy: 0.7, pI: 3.9, pKa: 4.9, charge: -0.5, backbone: { type: 'aromaticBackbone', ortho: true }, sideChain: { kind: 'H' }, note: 'Ortho-aminobenzoic acid intermediate on the shikimate pathway to tryptophan.' },
  { id: 't4', name: 'L-Thyroxine (T4)', code3: 'T4', originGroup: 'metabolic', chemGroup: 'halogen', backboneType: 'L-alpha', hydropathy: 3.2, pI: 5.1, pKa: 6.7, charge: -0.5, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 2, group: 'I' }, { pos: 4, group: 'I' }], diphenylEther: true, outerIodines: [2, 4] }, note: 'Tetraiodinated thyroid hormone amino acid regulating basal metabolic rate in vertebrates.' },
  { id: 't3', name: 'Triiodothyronine (T3)', code3: 'T3', originGroup: 'metabolic', chemGroup: 'halogen', backboneType: 'L-alpha', hydropathy: 2.9, pI: 5.3, pKa: 8.4, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 2, group: 'I' }, { pos: 4, group: 'I' }], diphenylEther: true, outerIodines: [2] }, note: 'Biologically active thyroid hormone bound by nuclear thyroid hormone receptors.' },
  { id: 'azet', name: 'L-Azetidine-2-carboxylic Acid', code3: 'Aze', originGroup: 'plant', chemGroup: 'cyclic', backboneType: 'cyclicImino', hydropathy: -1.1, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'cyclicImino', ringSize: 4, stereo: 'L' }, sideChain: { kind: 'H' }, note: 'Four-membered proline mimic produced by lilies that disrupts collagen folding when misincorporated.' },
  { id: 'canav', name: 'L-Canavanine', code3: 'Can', originGroup: 'plant', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -3.6, pI: 8.2, pKa: 7.0, charge: 0.4, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'guanidino', len: 3, oAt: 2 }, note: 'Oxyguanidino arginine antimetabolite abundant in jack beans as an herbivore defense.' },
  { id: 'mimo', name: 'L-Mimosine', code3: 'Mim', originGroup: 'plant', chemGroup: 'aromatic', backboneType: 'L-alpha', hydropathy: -2.4, pI: 5.5, pKa: 8.8, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'heterocycle6', linkers: 1, elements: ['N', 'C', 'C', 'C', 'C', 'C'], orders: [1, 2, 1, 2, 1, 1], subs: [{ pos: 2, group: 'OH' }, { pos: 3, group: 'Formyl' }] }, note: 'Toxic iron-chelating pyridinone amino acid from Mimosa and Leucaena legumes.' },
  { id: 'thea', name: 'L-Theanine', code3: 'The', originGroup: 'plant', chemGroup: 'polar', backboneType: 'L-alpha', hydropathy: -2.2, pI: 5.7, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'amide', len: 2, nSub: 'Et' }, note: 'N-ethyl-L-glutamine responsible for the calming umami character of green tea.' },
  { id: 'alliin', name: 'L-Alliin', code3: 'All', originGroup: 'plant', chemGroup: 'chalcogen', backboneType: 'L-alpha', hydropathy: -0.9, pI: 5.4, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'chalcogen', preC: 1, el: 'S', ox: 1, postC: 3 }, note: 'S-allyl-L-cysteine sulfoxide in garlic converted by alliinase into allicin when crushed.' },
  { id: 'sac', name: 'S-Allyl-L-cysteine', code3: 'SAC', originGroup: 'plant', chemGroup: 'chalcogen', backboneType: 'L-alpha', hydropathy: 2.0, pI: 5.5, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'chalcogen', preC: 1, el: 'S', postC: 3 }, note: 'Organosulfur antioxidant enriched in aged garlic extract.' },
  { id: 'bmaa', name: 'β-N-Methylamino-L-alanine', code3: 'BMAA', originGroup: 'plant', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -2.9, pI: 8.6, pKa: 9.2, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 1, mods: ['Me'] }, note: 'Cyanobacterial and cycad neurotoxin capable of misincorporation into proteins.' },
  { id: 'abu', name: 'L-2-Aminobutyric Acid', code3: 'Abu', originGroup: 'metabolic', chemGroup: 'nonpolar', backboneType: 'L-alpha', hydropathy: 2.2, pI: 6.0, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'alkyl', len: 2 }, note: 'Ethyl-side-chain alpha-amino acid bridging alanine and valine in ophthalmic acid.' },
  { id: 'nva', name: 'L-Norvaline', code3: 'Nva', originGroup: 'metabolic', chemGroup: 'nonpolar', backboneType: 'L-alpha', hydropathy: 3.1, pI: 6.0, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'alkyl', len: 3 }, note: 'Unbranched propyl side chain; potent arginase inhibitor and ancient metabolic side-product.' },
  { id: 'nle', name: 'L-Norleucine', code3: 'Nle', originGroup: 'synthetic', chemGroup: 'nonpolar', backboneType: 'L-alpha', hydropathy: 3.7, pI: 6.0, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'alkyl', len: 4 }, note: 'Isosteric sulfur-free mimic of methionine used to probe protein stability and avoid oxidation.' },
  { id: 'tle', name: 'L-tert-Leucine', code3: 'Tle', originGroup: 'synthetic', chemGroup: 'nonpolar', backboneType: 'L-alpha', hydropathy: 4.3, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'tBu' }, note: 'Sterically bulky tert-butyl amino acid used in asymmetric catalysis and protease inhibitors.' },
  { id: 'phg', name: 'L-Phenylglycine', code3: 'Phg', originGroup: 'plant', chemGroup: 'aromatic', backboneType: 'L-alpha', hydropathy: 2.3, pI: 5.5, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'phenyl', linkers: 0 }, note: 'Phenyl ring attached directly to Cα; core motif in ampicillin and vancomycin.' },
  { id: 'hph', name: 'L-Homophenylalanine', code3: 'Hph', originGroup: 'synthetic', chemGroup: 'aromatic', backboneType: 'L-alpha', hydropathy: 3.1, pI: 5.7, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'phenyl', linkers: 2 }, note: 'Extended phenethyl side chain widely used in ACE inhibitors such as enalapril.' },

  // Post-Translational Modifications (PTMs)
  { id: 'hyp', name: '4-Hydroxy-L-proline', code3: 'Hyp', originGroup: 'ptm', chemGroup: 'cyclic', backboneType: 'cyclicImino', hydropathy: -2.4, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'cyclicImino', ringSize: 5, stereo: 'L', ringSubs: [{ pos: 3, group: 'OH' }] }, sideChain: { kind: 'H' }, note: 'Essential collagen triple-helix stabilizer (~14% of collagen mass) via stereoelectronic gauche effect.' },
  { id: 'hyl', name: '5-Hydroxy-L-lysine', code3: 'Hyl', originGroup: 'ptm', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -4.2, pI: 9.5, pKa: 10.2, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 4, ohAt: 3 }, note: 'Hydroxylated collagen residue serving as glycosylation and cross-link anchor.' },
  { id: 'gla', name: 'γ-Carboxy-L-glutamate (Gla)', code3: 'Gla', originGroup: 'ptm', chemGroup: 'acidic', backboneType: 'L-alpha', hydropathy: -4.8, pI: 2.1, pKa: 2.9, charge: -2, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'acidic', len: 2, extraCoohAt: 1 }, note: 'Vitamin K-dependent dicarboxylate motif enabling Ca²⁺-mediated blood clotting.' },
  { id: 'pser', name: 'O-Phospho-L-serine', code3: 'pSer', originGroup: 'ptm', chemGroup: 'acidic', backboneType: 'L-alpha', hydropathy: -4.6, pI: 1.9, pKa: 6.1, charge: -2, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'hydroxy', len: 1, oCap: 'PO3H2' }, note: 'Most frequent reversible protein phosphorylation switch in eukaryotic cell signaling.' },
  { id: 'pthr', name: 'O-Phospho-L-threonine', code3: 'pThr', originGroup: 'ptm', chemGroup: 'acidic', backboneType: 'L-alpha', hydropathy: -4.4, pI: 2.0, pKa: 6.2, charge: -2, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'hydroxy', len: 2, ohAt: 0, oCap: 'PO3H2' }, note: 'Kinase signaling mark recognized by FHA and 14-3-3 phosphoprotein-binding domains.' },
  { id: 'ptyr', name: 'O-Phospho-L-tyrosine', code3: 'pTyr', originGroup: 'ptm', chemGroup: 'acidic', backboneType: 'L-alpha', hydropathy: -3.7, pI: 2.2, pKa: 5.9, charge: -2, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 3, group: 'PO3H2' }] }, note: 'Growth-factor receptor phosphorylation mark recruiting SH2 and PTB domains.' },
  { id: 'aclys', name: 'Nε-Acetyl-L-lysine', code3: 'Kac', originGroup: 'ptm', chemGroup: 'polar', backboneType: 'L-alpha', hydropathy: -1.8, pI: 5.9, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 4, mods: ['Acetyl'] }, note: 'Neutralizes positive histone charge to open chromatin for active transcription.' },
  { id: 'melys', name: 'Nε-Methyl-L-lysine', code3: 'Kme1', originGroup: 'ptm', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -3.3, pI: 9.8, pKa: 10.6, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 4, mods: ['Me'] }, note: 'Monomethylated histone mark directing chromatin remodeling complexes.' },
  { id: 'me2lys', name: 'Nε,Nε-Dimethyl-L-lysine', code3: 'Kme2', originGroup: 'ptm', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -2.9, pI: 9.8, pKa: 10.3, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 4, mods: ['Me', 'Me'] }, note: 'Dimethyl histone code residue modulating transcriptional elongation.' },
  { id: 'me3lys', name: 'Nε,Nε,Nε-Trimethyl-L-lysine', code3: 'Kme3', originGroup: 'ptm', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -3.1, pI: 10.2, pKa: null, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 4, quat: true, mods: ['Me', 'Me', 'Me'] }, note: 'Permanent quaternary ammonium mark on H3K4/H3K27 and precursor of L-carnitine.' },
  { id: 'adma', name: 'Asymmetric Dimethylarginine', code3: 'ADMA', originGroup: 'ptm', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -3.5, pI: 10.4, pKa: 12.1, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'guanidino', len: 3, adma: true }, note: 'Endogenous nitric oxide synthase inhibitor released during methylated protein turnover.' },
  { id: 'sdma', name: 'Symmetric Dimethylarginine', code3: 'SDMA', originGroup: 'ptm', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -3.5, pI: 10.4, pKa: 12.1, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'guanidino', len: 3, sdma: true }, note: 'PRMT5-generated arginine methylation isomer used clinically as a renal marker.' },
  { id: 'mhis3', name: '3-Methyl-L-histidine', code3: '3mHis', originGroup: 'ptm', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -2.6, pI: 7.4, pKa: 6.5, charge: 0.2, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'heterocycle5', linkers: 1, elements: ['C', 'N', 'C', 'N', 'C'], orders: [2, 1, 1, 2, 1], subs: [{ pos: 1, group: 'Me' }] }, note: 'Actin and myosin post-translational modification excreted unchanged as a muscle turnover index.' },
  { id: 'ntyr', name: '3-Nitro-L-tyrosine', code3: '3NT', originGroup: 'ptm', chemGroup: 'aromatic', backboneType: 'L-alpha', hydropathy: -0.6, pI: 4.9, pKa: 7.2, charge: -0.5, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 2, group: 'NO2' }, { pos: 3, group: 'OH' }] }, note: 'Biomarker of peroxynitrite oxidative and nitrative stress in tissues.' },
  { id: 'styr', name: 'O-Sulfo-L-tyrosine', code3: 'sTyr', originGroup: 'ptm', chemGroup: 'acidic', backboneType: 'L-alpha', hydropathy: -3.4, pI: 2.3, pKa: 1.5, charge: -1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 3, group: 'SO3H' }] }, note: 'Golgi-catalyzed sulfation critical for chemokine receptor binding and blood coagulation.' },
  { id: 'cya', name: 'L-Cysteic Acid', code3: 'Cya', originGroup: 'ptm', chemGroup: 'acidic', backboneType: 'L-alpha', hydropathy: -4.1, pI: 1.8, pKa: 1.3, charge: -1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'chalcogen', preC: 1, el: 'S', acid: true }, note: 'Irreversibly oxidized trioxygenated cysteine sulfonic acid.' },
  { id: 'meto', name: 'L-Methionine Sulfoxide', code3: 'MetO', originGroup: 'ptm', chemGroup: 'chalcogen', backboneType: 'L-alpha', hydropathy: -1.3, pI: 5.6, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'chalcogen', preC: 2, el: 'S', ox: 1, postC: 1 }, note: 'Reversibly oxidized methionine acting as an endogenous reactive-oxygen sponge.' },
  { id: 'meto2', name: 'L-Methionine Sulfone', code3: 'MetO2', originGroup: 'ptm', chemGroup: 'chalcogen', backboneType: 'L-alpha', hydropathy: -1.8, pI: 5.5, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'chalcogen', preC: 2, el: 'S', ox: 2, postC: 1 }, note: 'Doubly oxidized polar methionine derivative produced under severe oxidative stress.' },
  { id: 'fmet', name: 'N-Formyl-L-methionine', code3: 'fMet', originGroup: 'ptm', chemGroup: 'chalcogen', backboneType: 'nAlkyl', hydropathy: 1.4, pI: 3.1, pKa: null, charge: -1, backbone: { type: 'alpha', stereo: 'L', nSub: 'Formyl' }, sideChain: { kind: 'chalcogen', preC: 2, el: 'S', postC: 1 }, note: 'Initiator residue for bacterial, mitochondrial, and chloroplast protein synthesis.' },
  { id: 'bhasp', name: 'β-Hydroxy-L-aspartate', code3: 'Hya', originGroup: 'ptm', chemGroup: 'acidic', backboneType: 'L-alpha', hydropathy: -3.9, pI: 2.5, pKa: 3.2, charge: -1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'acidic', len: 1, ohAt: 0 }, note: 'Found in EGF-like calcium-binding domains of coagulation factors IX and X.' },
  { id: 'allys', name: 'L-Allysine', code3: 'Alls', originGroup: 'ptm', chemGroup: 'polar', backboneType: 'L-alpha', hydropathy: -0.9, pI: 5.8, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'alkyl', len: 3, term: 'Formyl' }, note: 'Lysyl-oxidase aldehyde product that spontaneously crosslinks elastin and collagen fibers.' },
  { id: 'pyroglu', name: 'L-Pyroglutamic Acid', code3: 'pGlu', originGroup: 'ptm', chemGroup: 'cyclic', backboneType: 'cyclicImino', hydropathy: -1.4, pI: 3.1, pKa: null, charge: -1, backbone: { type: 'cyclicImino', ringSize: 5, stereo: 'L', ringSubs: [{ pos: 4, group: 'Formyl' }] }, sideChain: { kind: 'H' }, note: 'Cyclic lactam N-terminal cap shielding peptide hormones like TRH and antibodies from aminopeptidases.' },

  // Meteoritic & Prebiotic (e.g. Murchison meteorite, Miller-Urey)
  { id: 'aib', name: 'α-Aminoisobutyric Acid (Aib)', code3: 'Aib', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'alphaDisub', hydropathy: 2.3, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'achiral', alphaSub: 'Me' }, sideChain: { kind: 'alkyl', len: 1 }, note: 'Most abundant non-protein amino acid in the Murchison carbonaceous meteorite; strongly locks peptide helices.' },
  { id: 'isoval', name: 'L-Isovaline', code3: 'Iva', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'alphaDisub', hydropathy: 2.9, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L', alphaSub: 'Me' }, sideChain: { kind: 'alkyl', len: 2 }, note: 'Quaternary α-methyl amino acid showing up to 18% L-enantiomeric excess in carbonaceous meteorites.' },
  { id: 'amnva', name: 'α-Methyl-L-norvaline', code3: 'αMeNva', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'alphaDisub', hydropathy: 3.4, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L', alphaSub: 'Me' }, sideChain: { kind: 'alkyl', len: 3 }, note: 'Abiotic α-methylated 6-carbon amino acid recovered from CM2 chondrite meteorites.' },
  { id: 'amval', name: 'α-Methyl-L-valine', code3: 'αMeVal', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'alphaDisub', hydropathy: 4.3, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L', alphaSub: 'Me' }, sideChain: { kind: 'val' }, note: 'Sterically hindered α-methylated valine found in meteorites and peptaibol antibiotics.' },
  { id: 'amleu', name: 'α-Methyl-L-leucine', code3: 'αMeLeu', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'alphaDisub', hydropathy: 4.0, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L', alphaSub: 'Me' }, sideChain: { kind: 'leu' }, note: 'α-Methylated leucine resistant to proteolytic cleavage and recovered from chondrites.' },
  { id: 'baba', name: 'β-Aminobutyric Acid (BABA)', code3: 'BABA', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'beta', hydropathy: -0.7, pI: 6.7, pKa: null, charge: 0, backbone: { type: 'beta' }, sideChain: { kind: 'alkyl', len: 1 }, note: 'Prebiotic β-amino acid that also primes broad-spectrum pathogen resistance in plants.' },
  { id: 'dava', name: 'δ-Aminovaleric Acid', code3: 'δAva', originGroup: 'meteoritic', chemGroup: 'polar', backboneType: 'omega', hydropathy: -1.8, pI: 7.4, pKa: null, charge: 0, backbone: { type: 'omega', chainLen: 4 }, sideChain: { kind: 'H' }, note: 'Linear C5 ω-amino acid abundant in Murchison meteorite extracts and nylon-5 chemistry.' },
  { id: 'eacp', name: 'ε-Aminocaproic Acid', code3: 'εAcp', originGroup: 'meteoritic', chemGroup: 'polar', backboneType: 'omega', hydropathy: -1.4, pI: 7.5, pKa: null, charge: 0, backbone: { type: 'omega', chainLen: 5 }, sideChain: { kind: 'H' }, note: 'Linear C6 ω-amino acid used clinically as a fibrinolysis inhibitor and in peptide linkers.' },
  { id: 'nmala', name: 'N-Methyl-L-alanine', code3: 'NMeAla', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'nAlkyl', hydropathy: 1.5, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'L', nSub: 'Me' }, sideChain: { kind: 'alkyl', len: 1 }, note: 'Prebiotic N-alkylated amino acid abundant in spark-discharge experiments and cyclosporine.' },
  { id: 'negly', name: 'N-Ethylglycine', code3: 'NEtGly', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'nAlkyl', hydropathy: 0.4, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'achiral', nSub: 'Et' }, sideChain: { kind: 'H' }, note: 'Abiotic N-alkylated glycine isomer detected in carbonaceous chondrites.' },
  { id: 'dap', name: 'L-2,3-Diaminopropionic Acid', code3: 'Dap', originGroup: 'meteoritic', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -3.4, pI: 9.1, pKa: 9.6, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 1 }, note: 'Shortest diamino acid found in meteorites and non-ribosomal peptide antibiotics like viomycin.' },
  { id: 'dab', name: 'L-2,4-Diaminobutyric Acid', code3: 'Dab', originGroup: 'meteoritic', chemGroup: 'basic', backboneType: 'L-alpha', hydropathy: -3.6, pI: 9.3, pKa: 10.2, charge: 1, backbone: { type: 'alpha', stereo: 'L' }, sideChain: { kind: 'basic', len: 2 }, note: 'C4 diamino acid central to polymyxin antibiotics and prebiotic peptide nucleic acids.' },
  { id: 'deab', name: '2-Amino-2-ethylbutyric Acid', code3: 'Deg', originGroup: 'meteoritic', chemGroup: 'nonpolar', backboneType: 'alphaDisub', hydropathy: 3.1, pI: 6.1, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'achiral', alphaSub: 'Et' }, sideChain: { kind: 'alkyl', len: 2 }, note: 'Symmetric α,α-diethyl glycine detected in Murchison meteorite extracts.' },
  { id: 'cleu', name: 'Cycloleucine (1-Aminocyclopentanecarboxylic Acid)', code3: 'Cle', originGroup: 'synthetic', chemGroup: 'cyclic', backboneType: 'alphaDisub', hydropathy: 2.7, pI: 6.0, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'achiral', alphaSub: 'cyclo5' }, sideChain: { kind: 'H' }, note: 'Conformationally constrained spiro-cyclopentyl amino acid used as an S-adenosylmethionine inhibitor.' },
  { id: 'acc', name: '1-Aminocyclopropane-1-carboxylic Acid (ACC)', code3: 'ACC', originGroup: 'plant', chemGroup: 'cyclic', backboneType: 'alphaDisub', hydropathy: 1.4, pI: 6.0, pKa: null, charge: 0, backbone: { type: 'alpha', stereo: 'achiral', alphaSub: 'cyclo3' }, sideChain: { kind: 'H' }, note: 'Strained cyclopropyl plant amino acid oxidized directly to the ripening hormone ethylene.' },
];

// ─── Systematic Builder Helpers to Reach Exact 500 Amino Acids ──────────────
const entries = [...CANONICAL_RAW, ...RARE_ENCODED_RAW, ...FAMOUS_RAW];
const seenIds = new Set(entries.map((e) => e.id));
const seenNames = new Set(entries.map((e) => e.name));

function pushUnique(item) {
  if (entries.length >= 500) return false;
  if (seenIds.has(item.id) || seenNames.has(item.name)) return false;
  seenIds.add(item.id);
  seenNames.add(item.name);
  entries.push(item);
  return true;
}

// 1) 19 D-Enantiomers of Chiral Canonical Amino Acids
for (const c of CANONICAL_RAW) {
  if (c.id === 'gly') continue;
  const bb = c.backbone.type === 'cyclicImino'
    ? { ...c.backbone, stereo: 'D' }
    : { type: 'alpha', stereo: 'D' };
  pushUnique({
    id: `d_${c.id}`,
    name: `D-${c.name}`,
    code3: `D-${c.code3}`,
    tier: 'explored',
    chemGroup: c.chemGroup,
    originGroup: 'dIsomer',
    backboneType: c.backbone.type === 'cyclicImino' ? 'cyclicImino' : 'D-alpha',
    hydropathy: c.hydropathy,
    pI: c.pI,
    pKa: c.pKa,
    charge: c.charge,
    backbone: bb,
    sideChain: c.sideChain,
    note: `Mirror-image D-enantiomer of L-${c.name}; found in bacterial peptidoglycan cell walls, peptide antibiotics, and D-amino acid neuromodulators.`,
  });
}

// 2) N-Methylated L-Amino Acids (19 chiral + sarcosine already present -> 18)
for (const c of CANONICAL_RAW) {
  if (c.id === 'gly' || c.id === 'pro') continue;
  pushUnique({
    id: `nme_${c.id}`,
    name: `N-Methyl-L-${c.name.toLowerCase()}`,
    code3: `Me${c.code3}`,
    tier: 'explored',
    chemGroup: c.chemGroup,
    originGroup: 'synthetic',
    backboneType: 'nAlkyl',
    hydropathy: Number((c.hydropathy + 0.35).toFixed(2)),
    pI: c.pI,
    pKa: c.pKa,
    charge: c.charge,
    backbone: { type: 'alpha', stereo: 'L', nSub: 'Me' },
    sideChain: c.sideChain,
    note: `N-methylated peptide-backbone analog of ${c.name}; removes the amide H-bond donor to boost membrane permeability and protease resistance.`,
  });
}

// 3) N-Ethyl, N-Propyl, N-Benzyl Peptoid / N-Alkyl Analogs
const peptoidSubs = [
  { key: 'Et', label: 'N-Ethyl', dH: 0.7 },
  { key: 'Pr', label: 'N-Propyl', dH: 1.1 },
  { key: 'Bn', label: 'N-Benzyl', dH: 1.6 },
  { key: 'Acetyl', label: 'N-Acetyl', dH: -0.3 },
];
const peptoidBases = ['ala', 'val', 'leu', 'ile', 'phe', 'tyr', 'trp', 'ser', 'thr', 'asp', 'glu', 'lys', 'arg', 'asn', 'gln'];
for (const sub of peptoidSubs) {
  for (const baseId of peptoidBases) {
    const c = CANONICAL_RAW.find((x) => x.id === baseId);
    if (!c) continue;
    pushUnique({
      id: `n_${sub.key.toLowerCase()}_${c.id}`,
      name: `${sub.label}-L-${c.name.toLowerCase()}`,
      code3: `${sub.key}${c.code3}`,
      tier: 'explored',
      chemGroup: sub.key === 'Bn' ? 'aromatic' : c.chemGroup,
      originGroup: 'synthetic',
      backboneType: 'nAlkyl',
      hydropathy: Number(Math.max(-4.8, Math.min(4.8, c.hydropathy + sub.dH)).toFixed(2)),
      pI: sub.key === 'Acetyl' ? Number(Math.max(2.0, c.pI - 2.1).toFixed(2)) : c.pI,
      pKa: c.pKa,
      charge: sub.key === 'Acetyl' ? c.charge - 1 : c.charge,
      backbone: { type: 'alpha', stereo: 'L', nSub: sub.key },
      sideChain: c.sideChain,
      note: `${sub.label}-substituted backbone analog of ${c.name} used in peptidomimetic and cyclic-peptide drug design.`,
    });
  }
}

// 4) α-Methyl & α-Ethyl α,α-Disubstituted Helix-Inducers
for (const c of CANONICAL_RAW) {
  if (c.id === 'gly' || c.id === 'ala') continue;
  pushUnique({
    id: `ame_${c.id}`,
    name: `α-Methyl-L-${c.name.toLowerCase()}`,
    code3: `αMe${c.code3}`,
    tier: 'explored',
    chemGroup: c.chemGroup,
    originGroup: 'synthetic',
    backboneType: 'alphaDisub',
    hydropathy: Number(Math.min(4.8, c.hydropathy + 0.4).toFixed(2)),
    pI: c.pI,
    pKa: c.pKa,
    charge: c.charge,
    backbone: c.backbone.type === 'cyclicImino'
      ? { ...c.backbone, alphaSub: 'Me' }
      : { type: 'alpha', stereo: 'L', alphaSub: 'Me' },
    sideChain: c.sideChain,
    note: `Quaternary α-methylated ${c.name} restricting (φ, ψ) torsion angles to stabilize 3₁₀- and α-helices against proteolysis.`,
  });
}

// α-Ethyl & α-Propyl disubstituted analogs
for (const baseId of ['ala', 'val', 'leu', 'phe', 'tyr', 'trp', 'ser', 'asp', 'glu', 'lys', 'cys']) {
  const c = CANONICAL_RAW.find((x) => x.id === baseId);
  for (const aSub of ['Et', 'Pr']) {
    pushUnique({
      id: `a${aSub.toLowerCase()}_${c.id}`,
      name: `α-${aSub === 'Et' ? 'Ethyl' : 'Propyl'}-L-${c.name.toLowerCase()}`,
      code3: `α${aSub}${c.code3}`,
      tier: 'explored',
      chemGroup: c.chemGroup,
      originGroup: 'synthetic',
      backboneType: 'alphaDisub',
      hydropathy: Number(Math.min(4.8, c.hydropathy + (aSub === 'Et' ? 0.8 : 1.2)).toFixed(2)),
      pI: c.pI,
      pKa: c.pKa,
      charge: c.charge,
      backbone: { type: 'alpha', stereo: 'L', alphaSub: aSub },
      sideChain: c.sideChain,
      note: `Quaternary α-${aSub === 'Et' ? 'ethyl' : 'propyl'} stereocenter locking backbone geometry in foldamers.`,
    });
  }
}

// Spiro-cycloalkyl α,α-amino acids (C4, C6, C7)
for (const [sz, nm] of [[4, '1-Aminocyclobutanecarboxylic Acid'], [6, '1-Aminocyclohexanecarboxylic Acid'], [7, '1-Aminocycloheptanecarboxylic Acid']]) {
  pushUnique({
    id: `spiro_c${sz}`,
    name: nm,
    code3: `Ac${sz}c`,
    tier: 'explored',
    chemGroup: 'cyclic',
    originGroup: 'synthetic',
    backboneType: 'alphaDisub',
    hydropathy: Number((1.2 + sz * 0.35).toFixed(2)),
    pI: 6.0,
    pKa: null,
    charge: 0,
    backbone: { type: 'alpha', stereo: 'achiral', alphaSub: `cyclo${sz}` },
    sideChain: { kind: 'H' },
    note: `Conformationally rigid ${sz}-membered spiro-cycloalkyl α-amino acid for helical foldamer engineering.`,
  });
}

// 5) β³- and β²-Homoamino Acids (for beta-peptide foldamers)
for (const c of CANONICAL_RAW) {
  if (c.id === 'pro' || c.id === 'gly') continue;
  pushUnique({
    id: `b3_${c.id}`,
    name: `β³-Homo-${c.name.toLowerCase()}`,
    code3: `β³h${c.code3}`,
    tier: 'explored',
    chemGroup: c.chemGroup,
    originGroup: 'synthetic',
    backboneType: 'beta',
    hydropathy: Number((c.hydropathy - 0.1).toFixed(2)),
    pI: c.pI,
    pKa: c.pKa,
    charge: c.charge,
    backbone: { type: 'beta', beta2: false },
    sideChain: c.sideChain,
    note: `β³-homolog of ${c.name} inserting an extra backbone methylene for protease-resistant β-peptide foldamers.`,
  });
  pushUnique({
    id: `b2_${c.id}`,
    name: `β²-Homo-${c.name.toLowerCase()}`,
    code3: `β²h${c.code3}`,
    tier: 'explored',
    chemGroup: c.chemGroup,
    originGroup: 'synthetic',
    backboneType: 'beta',
    hydropathy: Number((c.hydropathy - 0.1).toFixed(2)),
    pI: c.pI,
    pKa: c.pKa,
    charge: c.charge,
    backbone: { type: 'beta', beta2: true },
    sideChain: c.sideChain,
    note: `β²-regioisomer placing the ${c.name.toLowerCase()} side chain adjacent to the carbonyl in mixed α/β-peptides.`,
  });
}

// 6) ω-Amino Acids (C7–C14 chains) + γ/δ substituted
const omegaNames = [
  [6, '7-Aminoheptanoic Acid'],
  [7, '8-Aminooctanoic Acid'],
  [8, '9-Aminononanoic Acid'],
  [9, '10-Aminodecanoic Acid'],
  [10, '11-Aminoundecanoic Acid'],
  [11, '12-Aminododecanoic Acid'],
];
for (const [len, nm] of omegaNames) {
  pushUnique({
    id: `omega_${len}`,
    name: nm,
    code3: `ωC${len + 1}`,
    tier: 'explored',
    chemGroup: len >= 8 ? 'nonpolar' : 'polar',
    originGroup: 'synthetic',
    backboneType: 'omega',
    hydropathy: Number((-1.2 + (len - 5) * 0.55).toFixed(2)),
    pI: 7.4,
    pKa: null,
    charge: 0,
    backbone: { type: 'omega', chainLen: len },
    sideChain: { kind: 'H' },
    note: `Linear ${len + 1}-carbon ω-amino acid serving as a flexible hydrophobic spacer in peptide-drug conjugates.`,
  });
}

// γ-Amino acid analogs (statine-like / gabapentin-like chains)
for (const [subId, subLabel, sc, h] of [
  ['val', '4-Amino-3-hydroxy-5-methylhexanoic Acid', { kind: 'val' }, 0.9],
  ['leu', 'Statine (4-Amino-3-hydroxy-6-methylheptanoic Acid)', { kind: 'leu' }, 1.2],
  ['phe', '4-Amino-3-hydroxy-5-phenylpentanoic Acid', { kind: 'phenyl', linkers: 1 }, 0.8],
  ['ala', 'γ-Aminovaleric Acid', { kind: 'alkyl', len: 1 }, -0.8],
  ['abu', '4-Aminohexanoic Acid', { kind: 'alkyl', len: 2 }, 0.1],
]) {
  pushUnique({
    id: `gamma_${subId}`,
    name: subLabel,
    code3: `γ${subId}`,
    tier: 'explored',
    chemGroup: subId === 'phe' ? 'aromatic' : 'polar',
    originGroup: subId === 'leu' ? 'plant' : 'synthetic',
    backboneType: 'omega',
    hydropathy: h,
    pI: 6.4,
    pKa: null,
    charge: 0,
    backbone: { type: 'omega', chainLen: 3, ohAt: subId === 'ala' || subId === 'abu' ? undefined : 1 },
    sideChain: sc,
    note: `γ-amino acid scaffold modeled after transition-state protease inhibitors and meteoritic γ-amino acids.`,
  });
}

// 7) Halogenated & Fluorinated Amino Acids (Phe, Tyr, Trp, Pro, Aliphatic)
const HALOS = [
  { g: 'F', label: 'Fluoro', dH: 0.3 },
  { g: 'Cl', label: 'Chloro', dH: 0.7 },
  { g: 'Br', label: 'Bromo', dH: 0.9 },
  { g: 'I', label: 'Iodo', dH: 1.1 },
  { g: 'CF3', label: 'Trifluoromethyl', dH: 1.2 },
];
const RING_POS = [
  { pos: 1, prefix: '2-' },
  { pos: 2, prefix: '3-' },
  { pos: 3, prefix: '4-' },
];

for (const h of HALOS) {
  for (const rp of RING_POS) {
    pushUnique({
      id: `phe_${rp.pos}_${h.g.toLowerCase()}`,
      name: `${rp.prefix}${h.label}-L-phenylalanine`,
      code3: `${rp.prefix}${h.g}F`,
      tier: 'explored',
      chemGroup: 'halogen',
      originGroup: 'synthetic',
      backboneType: 'L-alpha',
      hydropathy: Number((2.8 + h.dH).toFixed(2)),
      pI: 5.4,
      pKa: null,
      charge: 0,
      backbone: { type: 'alpha', stereo: 'L' },
      sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: rp.pos, group: h.g }] },
      note: `Ring-halogenated phenylalanine used for ¹⁹F-NMR probes, X-ray phasing, and genetic code expansion.`,
    });
  }
  // Polyhalogenated Phe (2,4-, 3,4-, 3,5-, pentafluoro)
  pushUnique({
    id: `phe_34_${h.g.toLowerCase()}`,
    name: `3,4-Di${h.label.toLowerCase()}-L-phenylalanine`,
    code3: `34${h.g}2F`,
    tier: 'explored',
    chemGroup: 'halogen',
    originGroup: 'synthetic',
    backboneType: 'L-alpha',
    hydropathy: Number(Math.min(4.8, 2.8 + h.dH * 1.4).toFixed(2)),
    pI: 5.3,
    pKa: null,
    charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 2, group: h.g }, { pos: 3, group: h.g }] },
    note: `Di-substituted halogenated phenylalanine altering quadrupole moment and π-stacking electronics.`,
  });
  pushUnique({
    id: `phe_35_${h.g.toLowerCase()}`,
    name: `3,5-Di${h.label.toLowerCase()}-L-phenylalanine`,
    code3: `35${h.g}2F`,
    tier: 'explored',
    chemGroup: 'halogen',
    originGroup: 'synthetic',
    backboneType: 'L-alpha',
    hydropathy: Number(Math.min(4.8, 2.8 + h.dH * 1.4).toFixed(2)),
    pI: 5.3,
    pKa: null,
    charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 2, group: h.g }, { pos: 4, group: h.g }] },
    note: `Symmetric meta-dihalogenated phenylalanine tuning aromatic edge-to-face interactions.`,
  });
}

// Pentafluorophenylalanine
pushUnique({
  id: 'phe_f5',
  name: 'Pentafluoro-L-phenylalanine',
  code3: 'F5Phe',
  tier: 'explored',
  chemGroup: 'halogen',
  originGroup: 'synthetic',
  backboneType: 'L-alpha',
  hydropathy: 4.1,
  pI: 5.2,
  pKa: null,
  charge: 0,
  backbone: { type: 'alpha', stereo: 'L' },
  sideChain: {
    kind: 'phenyl', linkers: 1,
    subs: [{ pos: 1, group: 'F' }, { pos: 2, group: 'F' }, { pos: 3, group: 'F' }, { pos: 4, group: 'F' }, { pos: 5, group: 'F' }],
  },
  note: 'Inverted aromatic quadrupole flips electron-rich π-face to electron-poor for fluorous self-assembly.',
});

// Halogenated Tyrosines (3-halo, 3,5-dihalo, 2-halo)
for (const h of HALOS) {
  for (const [pos, pref] of [[2, '3-'], [1, '2-']]) {
    pushUnique({
      id: `tyr_${pos}_${h.g.toLowerCase()}`,
      name: `${pref}${h.label}-L-tyrosine`,
      code3: `${pref}${h.g}Y`,
      tier: 'explored',
      chemGroup: 'halogen',
      originGroup: h.g === 'I' && pos === 2 ? 'metabolic' : 'synthetic',
      backboneType: 'L-alpha',
      hydropathy: Number((-1.3 + h.dH * 1.1).toFixed(2)),
      pI: 5.0,
      pKa: 7.4,
      charge: -0.3,
      backbone: { type: 'alpha', stereo: 'L' },
      sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos, group: h.g }, { pos: 3, group: 'OH' }] },
      note: `${pref}${h.label} substituent depresses phenolic pKa; 3-iodotyrosine is a natural thyroid hormone precursor.`,
    });
  }
  pushUnique({
    id: `tyr_35_${h.g.toLowerCase()}`,
    name: `3,5-Di${h.label.toLowerCase()}-L-tyrosine`,
    code3: `35${h.g}2Y`,
    tier: 'explored',
    chemGroup: 'halogen',
    originGroup: h.g === 'I' ? 'metabolic' : 'synthetic',
    backboneType: 'L-alpha',
    hydropathy: Number((-0.8 + h.dH * 1.5).toFixed(2)),
    pI: 4.5,
    pKa: 6.4,
    charge: -0.7,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: 2, group: h.g }, { pos: 3, group: 'OH' }, { pos: 4, group: h.g }] },
    note: `3,5-Dihalotyrosine; 3,5-diiodotyrosine (MIT/DIT) couples enzymatically to form thyroxine.`,
  });
}

// Halogenated Tryptophans (4, 5, 6, 7 positions)
for (const h of HALOS.slice(0, 4)) {
  for (const pos of [4, 5, 6, 7]) {
    pushUnique({
      id: `trp_${pos}_${h.g.toLowerCase()}`,
      name: `${pos}-${h.label}-L-tryptophan`,
      code3: `${pos}${h.g}W`,
      tier: 'explored',
      chemGroup: 'halogen',
      originGroup: pos === 7 && h.g === 'Cl' ? 'plant' : 'synthetic',
      backboneType: 'L-alpha',
      hydropathy: Number((-0.9 + h.dH * 0.9).toFixed(2)),
      pI: 5.8,
      pKa: null,
      charge: 0,
      backbone: { type: 'alpha', stereo: 'L' },
      sideChain: { kind: 'indole', linkers: 1, subs: [{ pos, group: h.g }] },
      note: `Indole-halogenated tryptophan shifting fluorescence lifetime and biosynthetic natural product activity.`,
    });
  }
}

// Fluorinated Aliphatic & Proline Analogs
const fluoroAliph = [
  ['tfala', 'Trifluoro-L-alanine', 'F3Ala', 1, { 0: ['F', 'F', 'F'] }, 2.6],
  ['hfval', 'Hexafluoro-L-valine', 'F6Val', 3, { 1: ['F', 'F', 'F'], 2: ['F', 'F', 'F'] }, 4.6],
  ['tfleu', '5,5,5-Trifluoro-L-leucine', 'F3Leu', 4, { 3: ['F', 'F', 'F'] }, 4.3],
  ['tfmet', 'Trifluoromethionine', 'F3Met', 3, { 2: ['F', 'F', 'F'] }, 2.8],
  ['dfabu', '4,4-Difluoro-L-2-aminobutyric Acid', 'F2Abu', 2, { 1: ['F', 'F'] }, 2.4],
  ['tfabu', '4,4,4-Trifluoro-L-2-aminobutyric Acid', 'F3Abu', 2, { 1: ['F', 'F', 'F'] }, 2.9],
  ['f3nva', '5,5,5-Trifluoro-L-norvaline', 'F3Nva', 3, { 2: ['F', 'F', 'F'] }, 3.6],
  ['f3nle', '6,6,6-Trifluoro-L-norleucine', 'F3Nle', 4, { 3: ['F', 'F', 'F'] }, 4.1],
];
for (const [id, name, code3, len, halos, hyd] of fluoroAliph) {
  pushUnique({
    id, name, code3, tier: 'explored',
    chemGroup: 'halogen', originGroup: 'synthetic', backboneType: 'L-alpha',
    hydropathy: hyd, pI: 5.6, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: { kind: 'haloAlkyl', len, halos },
    note: `Fluorous-tagged aliphatic amino acid packing into hyper-stable fluorinated protein cores.`,
  });
}

for (const [id, name, code3, ringSubs] of [
  ['fpro4', '4-Fluoro-L-proline', '4FPro', [{ pos: 3, group: 'F' }]],
  ['dfpro4', '4,4-Difluoro-L-proline', 'F2Pro', [{ pos: 3, group: 'F' }, { pos: 3, group: 'F' }]],
  ['fpro3', '3-Fluoro-L-proline', '3FPro', [{ pos: 2, group: 'F' }]],
]) {
  pushUnique({
    id, name, code3, tier: 'explored',
    chemGroup: 'halogen', originGroup: 'synthetic', backboneType: 'cyclicImino',
    hydropathy: -1.0, pI: 6.1, pKa: null, charge: 0,
    backbone: { type: 'cyclicImino', ringSize: 5, stereo: 'L', ringSubs },
    sideChain: { kind: 'H' },
    note: `Fluorinated pyrrolidine ring tuning exo/endo ring pucker and cis/trans amide bond equilibrium.`,
  });
}

// 8) Bioorthogonal / Click-Chemistry & Functionalized Phenylalanines
const orthoMetaPara = [
  ['N3', 'Azido', -0.4],
  ['CN', 'Cyano', -0.6],
  ['NO2', 'Nitro', -0.3],
  ['NH2', 'Amino', -1.8],
  ['OMe', 'Methoxy', 0.4],
  ['OEt', 'Ethoxy', 0.9],
  ['Me', 'Methyl', 0.6],
  ['Acetyl', 'Acetyl', -0.5],
];
for (const [g, lbl, dH] of orthoMetaPara) {
  for (const rp of RING_POS) {
    pushUnique({
      id: `phe_${rp.pos}_${g.toLowerCase()}`,
      name: `${rp.prefix}${lbl}-L-phenylalanine`,
      code3: `${rp.prefix}${g}F`,
      tier: 'explored',
      chemGroup: g === 'NH2' ? 'basic' : g === 'CN' || g === 'N3' || g === 'Acetyl' ? 'polar' : 'aromatic',
      originGroup: 'synthetic',
      backboneType: 'L-alpha',
      hydropathy: Number((2.8 + dH).toFixed(2)),
      pI: g === 'NH2' ? 7.6 : 5.5,
      pKa: g === 'NH2' ? 4.6 : null,
      charge: 0,
      backbone: { type: 'alpha', stereo: 'L' },
      sideChain: { kind: 'phenyl', linkers: 1, subs: [{ pos: rp.pos, group: g }] },
      note: `${rp.prefix}${lbl} aromatic amino acid used in bioorthogonal genetic code expansion, IR spectroscopy, or click chemistry.`,
    });
  }
}

// 9) Extended Aromatic & Heteroaromatic Amino Acids
const heteroAromatics = [
  ['nal1', '3-(1-Naphthyl)-L-alanine', '1Nal', { kind: 'naphthyl', linkers: 1, pos1: true }, 3.8],
  ['nal2', '3-(2-Naphthyl)-L-alanine', '2Nal', { kind: 'naphthyl', linkers: 1, pos1: false }, 3.9],
  ['bip', 'L-4,4\'-Biphenylalanine', 'Bip', { kind: 'phenyl', linkers: 1, biphenyl: true }, 4.2],
  ['bip_oh', '4\'-Hydroxy-L-biphenylalanine', 'BipOH', { kind: 'phenyl', linkers: 1, biphenyl: true, biphenylSub: 'OH' }, 2.7],
  ['pal2', '3-(2-Pyridyl)-L-alanine', '2Pal', { kind: 'heterocycle6', linkers: 1, elements: ['C', 'N', 'C', 'C', 'C', 'C'], orders: [2, 1, 2, 1, 2, 1] }, -0.8],
  ['pal3', '3-(3-Pyridyl)-L-alanine', '3Pal', { kind: 'heterocycle6', linkers: 1, elements: ['C', 'C', 'N', 'C', 'C', 'C'], orders: [2, 1, 2, 1, 2, 1] }, -0.9],
  ['pal4', '3-(4-Pyridyl)-L-alanine', '4Pal', { kind: 'heterocycle6', linkers: 1, elements: ['C', 'C', 'C', 'N', 'C', 'C'], orders: [2, 1, 2, 1, 2, 1] }, -1.0],
  ['thi2', '3-(2-Thienyl)-L-alanine', '2Thi', { kind: 'heterocycle5', linkers: 1, elements: ['C', 'S', 'C', 'C', 'C'], orders: [1, 1, 2, 1, 2] }, 2.3],
  ['thi3', '3-(3-Thienyl)-L-alanine', '3Thi', { kind: 'heterocycle5', linkers: 1, elements: ['C', 'C', 'S', 'C', 'C'], orders: [2, 1, 1, 2, 1] }, 2.3],
  ['fur2', '3-(2-Furyl)-L-alanine', '2Fur', { kind: 'heterocycle5', linkers: 1, elements: ['C', 'O', 'C', 'C', 'C'], orders: [1, 1, 2, 1, 2] }, 1.2],
  ['fur3', '3-(3-Furyl)-L-alanine', '3Fur', { kind: 'heterocycle5', linkers: 1, elements: ['C', 'C', 'O', 'C', 'C'], orders: [2, 1, 1, 2, 1] }, 1.2],
  ['thz2', '3-(2-Thiazolyl)-L-alanine', '2Thz', { kind: 'heterocycle5', linkers: 1, elements: ['C', 'S', 'C', 'C', 'N'], orders: [1, 1, 2, 1, 2] }, 0.4],
  ['thz4', '3-(4-Thiazolyl)-L-alanine', '4Thz', { kind: 'heterocycle5', linkers: 1, elements: ['C', 'N', 'C', 'S', 'C'], orders: [2, 1, 1, 1, 2] }, 0.3],
  ['pyr1', '3-(1-Pyrazolyl)-L-alanine', '1PzA', { kind: 'heterocycle5', linkers: 1, elements: ['N', 'N', 'C', 'C', 'C'], orders: [1, 2, 1, 2, 1] }, -0.6],
  ['pyr3', '3-(3-Pyrazolyl)-L-alanine', '3PzA', { kind: 'heterocycle5', linkers: 1, elements: ['C', 'N', 'N', 'C', 'C'], orders: [2, 1, 1, 2, 1] }, -0.7],
  ['ibotenic', 'Ibotenic Acid', 'Ibo', { kind: 'heterocycle5', linkers: 0, elements: ['C', 'C', 'O', 'N', 'C'], orders: [1, 2, 1, 1, 2], subs: [{ pos: 1, group: 'OH' }] }, -1.8],
  ['nme_trp', '1-Methyl-L-tryptophan', '1MeW', { kind: 'indole', linkers: 1, nMe: true }, 0.4],
  ['h_trp', 'L-Homotryptophan', 'hTrp', { kind: 'indole', linkers: 2 }, -0.4],
  ['ind_gly', '2-(3-Indolyl)-L-glycine', 'IndG', { kind: 'indole', linkers: 0 }, -0.7],
];
for (const [id, name, code3, sc, hyd] of heteroAromatics) {
  pushUnique({
    id, name, code3, tier: 'explored',
    chemGroup: 'aromatic',
    originGroup: id === 'ibotenic' ? 'plant' : 'synthetic',
    backboneType: 'L-alpha',
    hydropathy: hyd, pI: 5.7, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: sc,
    note: `Heteroaromatic or fused-ring amino acid expanding π-stacking, UV fluorescence, and receptor selectivity.`,
  });
}

// 10) Extended Aliphatic, Unsaturated, & Alicyclic Amino Acids
const aliphatics = [
  ['cpg', 'L-Cyclopropylglycine', 'Cpg', { kind: 'alicyclic', ringSize: 3, linkers: 0 }, 2.1],
  ['cpa', '3-Cyclopropyl-L-alanine', 'Cpa', { kind: 'alicyclic', ringSize: 3, linkers: 1 }, 2.6],
  ['cbg', 'L-Cyclobutylglycine', 'Cbg', { kind: 'alicyclic', ringSize: 4, linkers: 0 }, 2.7],
  ['cba', '3-Cyclobutyl-L-alanine', 'Cba', { kind: 'alicyclic', ringSize: 4, linkers: 1 }, 3.2],
  ['cpentg', 'L-Cyclopentylglycine', 'CpentG', { kind: 'alicyclic', ringSize: 5, linkers: 0 }, 3.3],
  ['cpenta', '3-Cyclopentyl-L-alanine', 'CpentA', { kind: 'alicyclic', ringSize: 5, linkers: 1 }, 3.8],
  ['chg', 'L-Cyclohexylglycine', 'Chg', { kind: 'alicyclic', ringSize: 6, linkers: 0 }, 3.9],
  ['cha', '3-Cyclohexyl-L-alanine', 'Cha', { kind: 'alicyclic', ringSize: 6, linkers: 1 }, 4.4],
  ['ch_hph', '4-Cyclohexyl-L-homoalanine', 'ChhA', { kind: 'alicyclic', ringSize: 6, linkers: 2 }, 4.6],
  ['neopen', 'L-Neopentylglycine', 'Npg', { kind: 'neopentyl' }, 4.1],
  ['n_hep', 'L-2-Aminoheptanoic Acid', 'Ahp', { kind: 'alkyl', len: 5 }, 4.0],
  ['n_oct', 'L-2-Aminooctanoic Acid', 'Aoc', { kind: 'alkyl', len: 6 }, 4.3],
  ['n_non', 'L-2-Aminononanoic Acid', 'Ano', { kind: 'alkyl', len: 7 }, 4.5],
  ['n_dec', 'L-2-Aminodecanoic Acid', 'Ade', { kind: 'alkyl', len: 8 }, 4.7],
  ['vinylgly', 'L-Vinylglycine', 'Vgl', { kind: 'unsaturated', len: 2, bondAt: 1, order: 2 }, 1.6],
  ['allylgly', 'L-Allylglycine', 'Alg', { kind: 'unsaturated', len: 3, bondAt: 2, order: 2 }, 2.2],
  ['homoallylgly', 'L-Homoallylglycine', 'Hag', { kind: 'unsaturated', len: 4, bondAt: 3, order: 2 }, 2.7],
  ['propargylgly', 'L-Propargylglycine', 'Pra', { kind: 'unsaturated', len: 3, bondAt: 2, order: 3 }, 1.1],
  ['homopropargylgly', 'L-Homopropargylglycine', 'Hpg', { kind: 'unsaturated', len: 4, bondAt: 3, order: 3 }, 1.7],
  ['ethynylphe', '4-Ethynyl-L-phenylalanine', 'pEf', { kind: 'phenyl', linkers: 1, subs: [{ pos: 3, group: 'CN' }] }, 2.4],
  ['azidohomoala', 'L-Azidohomoalanine', 'Aha', { kind: 'alkyl', len: 2, term: 'N3' }, 0.3],
  ['azidonorval', 'L-Azidonorvaline', 'Anv', { kind: 'alkyl', len: 3, term: 'N3' }, 0.8],
  ['azidonorleu', 'L-Azidonorleucine', 'Anl', { kind: 'alkyl', len: 4, term: 'N3' }, 1.3],
  ['homoleu', 'L-Homoleucine', 'hLeu', { kind: 'branched', len: 4, branches: [{ at: 2, group: 'Me' }] }, 4.2],
  ['allo_ile', 'L-allo-Isoleucine', 'aIle', { kind: 'ile' }, 4.4],
  ['allo_thr', 'L-allo-Threonine', 'aThr', { kind: 'hydroxy', len: 2, ohAt: 0 }, -0.7],
];
for (const [id, name, code3, sc, hyd] of aliphatics) {
  pushUnique({
    id, name, code3, tier: 'explored',
    chemGroup: sc.kind === 'alicyclic' ? 'cyclic' : sc.term === 'N3' ? 'polar' : 'nonpolar',
    originGroup: id.startsWith('allo_') || id === 'vinylgly' ? 'plant' : 'synthetic',
    backboneType: 'L-alpha',
    hydropathy: hyd, pI: 6.0, pKa: null, charge: 0,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: sc,
    note: `Aliphatic, strained-ring, or bioorthogonal clickable amino acid for hydrophobic packing and metabolic protein labeling.`,
  });
}

// 11) Chalcogen (Sulfur, Selenium, Tellurium) Analogs
const chalcogens = [
  ['semet', 'L-Selenomethionine', 'SeMet', { kind: 'chalcogen', preC: 2, el: 'Se', postC: 1 }, 2.1],
  ['sehcys', 'L-Selenohomocysteine', 'SeHcy', { kind: 'chalcogen', preC: 2, el: 'Se', postC: 0 }, 2.0],
  ['se_et', 'L-Selenoethionine', 'SeEt', { kind: 'chalcogen', preC: 2, el: 'Se', postC: 2 }, 2.6],
  ['se_msc', 'Se-Methylselenocysteine', 'MSeC', { kind: 'chalcogen', preC: 1, el: 'Se', postC: 1 }, 2.2],
  ['temet', 'L-Telluromethionine', 'TeMet', { kind: 'chalcogen', preC: 2, el: 'Te', postC: 1 }, 2.3],
  ['tecys', 'L-Tellurocysteine', 'TeCys', { kind: 'chalcogen', preC: 1, el: 'Te', postC: 0 }, 2.1],
  ['ethionine', 'L-Ethionine', 'Eth', { kind: 'chalcogen', preC: 2, el: 'S', postC: 2 }, 2.5],
  ['smecys', 'S-Methyl-L-cysteine', 'SMC', { kind: 'chalcogen', preC: 1, el: 'S', postC: 1 }, 2.1],
  ['secys', 'S-Ethyl-L-cysteine', 'SEC', { kind: 'chalcogen', preC: 1, el: 'S', postC: 2 }, 2.6],
  ['s_cm_cys', 'S-Carboxymethyl-L-cysteine', 'CMC', { kind: 'chalcogen', preC: 1, el: 'S', postC: 1, postTerm: 'COOH' }, -2.1],
  ['s_cam_cys', 'S-Carbamidomethyl-L-cysteine', 'CAM', { kind: 'chalcogen', preC: 1, el: 'S', postC: 1, postTerm: 'CONH2' }, -1.5],
  ['penicil', 'L-Penicillamine (β,β-Dimethylcysteine)', 'Pen', { kind: 'chalcogen', preC: 1, el: 'S', postC: 0, betaMe: 2 }, 2.7],
  ['bm_cys', 'β-Methyl-L-cysteine', 'βMeCys', { kind: 'chalcogen', preC: 1, el: 'S', postC: 0, betaMe: 1 }, 2.6],
  ['thiopro', 'L-Thioproline (Thiazolidine-4-carboxylic Acid)', 'ThzPro', null, 0.2],
  ['thialys', 'L-Thialysine (S-2-Aminoethylcysteine)', 'ThLys', { kind: 'basic', len: 4, sAt: 1 }, -2.4],
  ['oxalys', 'L-Oxalysine', 'OxLys', { kind: 'basic', len: 4, oAt: 1 }, -3.0],
  ['homocysteic', 'L-Homocysteic Acid', 'Hca', { kind: 'chalcogen', preC: 2, el: 'S', acid: true }, -3.9],
  ['cystine', 'L-Cystine (Disulfide Dimer)', 'Cys2', { kind: 'cystine' }, 1.2],
];
for (const [id, name, code3, sc, hyd] of chalcogens) {
  const isThiopro = id === 'thiopro';
  pushUnique({
    id, name, code3, tier: 'explored',
    chemGroup: isThiopro ? 'cyclic' : hyd < -2 ? 'acidic' : 'chalcogen',
    originGroup: id === 'semet' || id === 'se_msc' ? 'plant' : id === 'cystine' ? 'ptm' : 'synthetic',
    backboneType: isThiopro ? 'cyclicImino' : 'L-alpha',
    hydropathy: hyd,
    pI: hyd < -2 ? 2.1 : 5.6,
    pKa: null,
    charge: hyd < -2 ? -1 : 0,
    backbone: isThiopro ? { type: 'cyclicImino', ringSize: 5, stereo: 'L', sAt: 3 } : { type: 'alpha', stereo: 'L' },
    sideChain: sc || { kind: 'H' },
    note: `Chalcogen (S/Se/Te) amino acid used in heavy-atom X-ray phasing, redox biology, or metabolic antimetabolite studies.`,
  });
}

// 12) Extended Basic, Acidic, & Post-Translationally Acylated Lysine/Arginine/Polar Variants
const ptmExtra = [
  ['k_formyl', 'Nε-Formyl-L-lysine', 'Kfor', { kind: 'basic', len: 4, mods: ['Formyl'] }, -2.1, 0, 'polar'],
  ['k_prop', 'Nε-Propionyl-L-lysine', 'Kpr', { kind: 'basic', len: 4, mods: ['Propionyl'] }, -1.3, 0, 'polar'],
  ['k_but', 'Nε-Butyryl-L-lysine', 'Kbu', { kind: 'basic', len: 4, mods: ['Butyryl'] }, -0.8, 0, 'polar'],
  ['k_crot', 'Nε-Crotonyl-L-lysine', 'Kcr', { kind: 'basic', len: 4, mods: ['Crotonyl'] }, -0.9, 0, 'polar'],
  ['k_mal', 'Nε-Malonyl-L-lysine', 'Kmal', { kind: 'basic', len: 4, mods: ['Malonyl'] }, -3.4, -1, 'acidic'],
  ['k_suc', 'Nε-Succinyl-L-lysine', 'Ksuc', { kind: 'basic', len: 4, mods: ['Succinyl'] }, -3.2, -1, 'acidic'],
  ['k_glu', 'Nε-Glutaryl-L-lysine', 'Kglu', { kind: 'basic', len: 4, mods: ['Glutaryl'] }, -3.0, -1, 'acidic'],
  ['hlys', 'L-Homolysine', 'hLys', { kind: 'basic', len: 5 }, -3.5, 1, 'basic'],
  ['harg', 'L-Homoarginine', 'hArg', { kind: 'guanidino', len: 4 }, -4.1, 1, 'basic'],
  ['narg', 'L-Norarginine', 'nArg', { kind: 'guanidino', len: 2 }, -4.3, 1, 'basic'],
  ['mma', 'ω-NG-Monomethyl-L-arginine', 'MMA', { kind: 'guanidino', len: 3, nMe: true }, -3.9, 1, 'basic'],
  ['hcit', 'L-Homocitrulline', 'hCit', { kind: 'urea', len: 4 }, -2.7, 0, 'polar'],
  ['hgln', 'L-Homoglutamine', 'hGln', { kind: 'amide', len: 3 }, -3.1, 0, 'polar'],
  ['pimelic', 'L-α-Aminopimelic Acid', 'Api', { kind: 'acidic', len: 4 }, -2.9, -1, 'acidic'],
  ['suberic', 'L-α-Aminosuberic Acid', 'Asu', { kind: 'acidic', len: 5 }, -2.5, -1, 'acidic'],
  ['hser_ome', 'O-Methyl-L-homoserine', 'HseMe', { kind: 'hydroxy', len: 2, oCap: 'Me' }, -0.2, 0, 'polar'],
  ['ser_ome', 'O-Methyl-L-serine', 'SerMe', { kind: 'hydroxy', len: 1, oCap: 'Me' }, -0.3, 0, 'polar'],
  ['thr_ome', 'O-Methyl-L-threonine', 'ThrMe', { kind: 'hydroxy', len: 2, ohAt: 0, oCap: 'Me' }, 0.1, 0, 'polar'],
  ['bhleu', 'β-Hydroxy-L-leucine', 'HyLeu', { kind: 'branched', len: 3, branches: [{ at: 1, group: 'Me' }, { at: 0, group: 'OH' }] }, 1.9, 0, 'polar'],
  ['bhval', 'β-Hydroxy-L-valine', 'HyVal', { kind: 'hydroxy', len: 2, ohAt: 0, extra: [{ at: 0, group: 'Me' }] }, 1.1, 0, 'polar'],
  ['bhglu', 'β-Hydroxy-L-glutamate', 'HyGlu', { kind: 'acidic', len: 2, ohAt: 0 }, -4.1, -1, 'acidic'],
  ['bhphe', 'β-Hydroxy-L-phenylalanine', 'HyPhe', { kind: 'phenyl', linkers: 1 }, 1.3, 0, 'aromatic'],
];
for (const [id, name, code3, sc, hyd, chg, cg] of ptmExtra) {
  pushUnique({
    id, name, code3, tier: 'explored',
    chemGroup: cg,
    originGroup: id.startsWith('k_') || id === 'mma' || id === 'hcit' ? 'ptm' : 'metabolic',
    backboneType: 'L-alpha',
    hydropathy: hyd,
    pI: chg > 0 ? 9.8 : chg < 0 ? 3.1 : 5.8,
    pKa: null,
    charge: chg,
    backbone: { type: 'alpha', stereo: 'L' },
    sideChain: sc,
    note: `Histone acyl/methyl PTM or side-chain homolog modulating epigenetic signaling, charge, and metabolic pathways.`,
  });
}

// 13) Combinatorial & D-Enantiomer / N-Methylated Non-Proteinogenic Variants to Complete 500
// D-enantiomers of key non-proteinogenic amino acids
const dExtras = ['orn', 'cit', 'abu', 'nva', 'nle', 'tle', 'phg', 'hph', 'dap', 'dab', 'hyp', 'pip', 'ldopa', 'nal1', 'nal2', 'cha', 'penicil', 'semet', 'hser'];
for (const refId of dExtras) {
  const ref = entries.find((e) => e.id === refId);
  if (!ref) continue;
  const bb = ref.backbone.type === 'cyclicImino'
    ? { ...ref.backbone, stereo: 'D' }
    : { type: 'alpha', stereo: 'D' };
  const cleanName = ref.name.startsWith('L-') ? `D-${ref.name.slice(2)}` : `D-${ref.name}`;
  pushUnique({
    id: `d_${ref.id}`,
    name: cleanName,
    code3: `D-${ref.code3}`,
    tier: 'explored',
    chemGroup: ref.chemGroup,
    originGroup: 'dIsomer',
    backboneType: ref.backbone.type === 'cyclicImino' ? 'cyclicImino' : 'D-alpha',
    hydropathy: ref.hydropathy,
    pI: ref.pI,
    pKa: ref.pKa,
    charge: ref.charge,
    backbone: bb,
    sideChain: ref.sideChain,
    note: `D-stereoisomer of ${ref.name} conferring complete resistance to L-specific peptidases.`,
  });
}

// N-methylated & α-methylated analogs of non-proteinogenic amino acids
const nMeExtras = ['orn', 'cit', 'abu', 'nva', 'nle', 'phg', 'hph', 'ldopa', 'nal1', 'nal2', 'cha', 'dap', 'dab', 'semet', 'kyn', 'pal2', 'pal3', 'pal4', 'thi2'];
for (const refId of nMeExtras) {
  const ref = entries.find((e) => e.id === refId);
  if (!ref) continue;
  pushUnique({
    id: `nme_${ref.id}`,
    name: `N-Methyl-${ref.name}`,
    code3: `Me${ref.code3}`,
    tier: 'explored',
    chemGroup: ref.chemGroup,
    originGroup: 'synthetic',
    backboneType: 'nAlkyl',
    hydropathy: Number(Math.min(4.8, ref.hydropathy + 0.35).toFixed(2)),
    pI: ref.pI, pKa: ref.pKa, charge: ref.charge,
    backbone: { type: 'alpha', stereo: 'L', nSub: 'Me' },
    sideChain: ref.sideChain,
    note: `N-methylated derivative of ${ref.name} for macrocyclic peptide therapeutics.`,
  });
}

// D-halogenated phenylalanines & tryptophans and N-methylated halophenylalanines
const haloRefs = entries.filter((e) => e.chemGroup === 'halogen' && e.backbone?.type === 'alpha' && !e.backbone.nSub && e.backbone.stereo === 'L');
for (const ref of haloRefs) {
  if (entries.length >= 500) break;
  const cleanName = ref.name.replace('-L-', '-D-');
  pushUnique({
    id: `d_${ref.id}`,
    name: cleanName === ref.name ? `D-${ref.name}` : cleanName,
    code3: `D-${ref.code3}`,
    tier: 'explored',
    chemGroup: 'halogen',
    originGroup: 'dIsomer',
    backboneType: 'D-alpha',
    hydropathy: ref.hydropathy, pI: ref.pI, pKa: ref.pKa, charge: ref.charge,
    backbone: { type: 'alpha', stereo: 'D' },
    sideChain: ref.sideChain,
    note: `D-enantiomer of ${ref.name} combining proteolytic stability with halogen tuning.`,
  });
}

for (const ref of haloRefs) {
  if (entries.length >= 500) break;
  pushUnique({
    id: `nme_${ref.id}`,
    name: `N-Methyl-${ref.name}`,
    code3: `Me${ref.code3}`,
    tier: 'explored',
    chemGroup: 'halogen',
    originGroup: 'synthetic',
    backboneType: 'nAlkyl',
    hydropathy: Number(Math.min(4.8, ref.hydropathy + 0.3).toFixed(2)),
    pI: ref.pI, pKa: ref.pKa, charge: ref.charge,
    backbone: { type: 'alpha', stereo: 'L', nSub: 'Me' },
    sideChain: ref.sideChain,
    note: `N-methylated halogenated analog of ${ref.name} improving lipophilicity and oral bioavailability.`,
  });
}

// Additional β³-homo analogs of famous non-proteinogenic amino acids if still < 500
const betaExtras = ['orn', 'cit', 'abu', 'nva', 'nle', 'phg', 'hph', 'nal1', 'nal2', 'cha', 'dap', 'dab', 'ldopa', 'pal3', 'thi2'];
for (const refId of betaExtras) {
  if (entries.length >= 500) break;
  const ref = entries.find((e) => e.id === refId);
  if (!ref) continue;
  pushUnique({
    id: `b3_${ref.id}`,
    name: `β³-Homo-${ref.name}`,
    code3: `β³${ref.code3}`,
    tier: 'explored',
    chemGroup: ref.chemGroup,
    originGroup: 'synthetic',
    backboneType: 'beta',
    hydropathy: ref.hydropathy, pI: ref.pI, pKa: ref.pKa, charge: ref.charge,
    backbone: { type: 'beta', beta2: false },
    sideChain: ref.sideChain,
    note: `β³-homolog of ${ref.name} expanding foldamer backbone diversity.`,
  });
}

// Additional α-methyl halogenated / heteroaromatic analogs if still < 500
for (const ref of haloRefs) {
  if (entries.length >= 500) break;
  pushUnique({
    id: `ame_${ref.id}`,
    name: `α-Methyl-${ref.name}`,
    code3: `αMe${ref.code3}`,
    tier: 'explored',
    chemGroup: 'halogen',
    originGroup: 'synthetic',
    backboneType: 'alphaDisub',
    hydropathy: Number(Math.min(4.8, ref.hydropathy + 0.4).toFixed(2)),
    pI: ref.pI, pKa: ref.pKa, charge: ref.charge,
    backbone: { type: 'alpha', stereo: 'L', alphaSub: 'Me' },
    sideChain: ref.sideChain,
    note: `α-Methylated ${ref.name} locking helical conformation in halogenated peptides.`,
  });
}

// Build 3D structures and compute exact formulas / MWs for all 500 entries
export const AMINO_ACIDS = entries.slice(0, 500).map((raw, index) => {
  const mol = buildMolecule3D(raw);
  const isCanonical = raw.tier === 'canonical';
  const isRareEncoded = raw.tier === 'rareEncoded';
  const isProteinogenic = isCanonical || isRareEncoded;
  return {
    index,
    ...raw,
    isCanonical,
    isRareEncoded,
    isProteinogenic,
    earthTier: isCanonical ? 'canonical20' : isRareEncoded ? 'rare2' : 'explored',
    formula: mol.formula,
    mw: mol.mw,
    heavyAtoms: mol.heavyAtoms,
    atomCount: mol.atoms.length,
    bondCount: mol.bonds.length,
    mol,
  };
});

// ─── 6 Property Grouping Schemes ────────────────────────────────────────────
export const GROUPINGS = {
  chemistry: {
    label: 'Side-Chain Chemistry',
    description: 'Grouped by dominant side-chain functional group and electronic character.',
    categories: {
      nonpolar:  { label: 'Nonpolar Aliphatic', color: '#f5b041', shape: 'sphere',    desc: 'Hydrophobic hydrocarbon side chains driving core packing.' },
      aromatic:  { label: 'Aromatic',           color: '#b48eff', shape: 'octahedron',desc: 'Planar conjugated rings enabling π-stacking and UV absorption.' },
      polar:     { label: 'Polar Uncharged',    color: '#6ef3c4', shape: 'box',       desc: 'Hydroxyl, amide, and polar neutral groups forming H-bonds.' },
      basic:     { label: 'Basic / Positive',   color: '#5ca9ff', shape: 'cone',      desc: 'Proton-accepting amines, guanidiniums, and imidazoles.' },
      acidic:    { label: 'Acidic / Negative',  color: '#ff6b8b', shape: 'tetra',     desc: 'Carboxylates, phosphates, and sulfates carrying negative charge.' },
      chalcogen: { label: 'Sulfur & Chalcogen', color: '#f7df5c', shape: 'dodeca',    desc: 'Thiol, thioether, sulfoxide, selenium, and tellurium chemistry.' },
      halogen:   { label: 'Halogenated',        color: '#4de6b0', shape: 'octahedron',desc: 'F, Cl, Br, I, and CF₃ substitutions tuning electronics and NMR.' },
      cyclic:    { label: 'Cyclic / Constrained',color: '#ff9a52', shape: 'torus',     desc: 'Imino rings and strained spiro-alicyclic constraints.' },
    },
    classify: (aa) => aa.chemGroup,
  },

  origin: {
    label: 'Biological Origin',
    description: 'Grouped by evolutionary role: Earth’s 20–22 encoded set vs. PTMs, metabolism, meteorites, and synthesis.',
    categories: {
      canonical:   { label: 'Canonical 20 (Earth)',  color: '#6ef3c4', shape: 'sphere',    desc: 'Standard 20 amino acids encoded in the universal genetic code.' },
      rareEncoded: { label: 'Rare Encoded (+2)',     color: '#ffd166', shape: 'octahedron',desc: '21st (Sec) & 22nd (Pyl) genetically recoded from stop codons.' },
      ptm:         { label: 'Post-Translational Mod',color: '#f39bd2', shape: 'box',       desc: 'Enzymatic protein modifications after ribosomal synthesis.' },
      metabolic:   { label: 'Metabolic & Neuroactive',color: '#8ab4ff', shape: 'cone',     desc: 'Urea cycle, hormone, and neurotransmitter intermediates.' },
      plant:       { label: 'Plant & Natural Product',color: '#7ee787', shape: 'dodeca',   desc: 'Specialized defensive, secondary-metabolite, and marine natural amino acids.' },
      meteoritic:  { label: 'Meteoritic & Prebiotic',color: '#ff9f59', shape: 'tetra',     desc: 'Abiotic amino acids found in carbonaceous chondrites (Murchison).' },
      dIsomer:     { label: 'D-Enantiomers',         color: '#ff6b8b', shape: 'octahedron',desc: 'Mirror-image D-amino acids in bacterial cell walls and signaling.' },
      synthetic:   { label: 'Synthetic & Expanded',  color: '#b48eff', shape: 'box',       desc: 'Designed foldamer, bioorthogonal, and peptidomimetic chemical space.' },
    },
    classify: (aa) => aa.originGroup,
  },

  backbone: {
    label: 'Backbone Architecture',
    description: 'Grouped by α, β, ω spacing, stereochemistry, N-alkylation, and ring constraints.',
    categories: {
      'L-alpha':     { label: 'L-α-Amino',          color: '#6ef3c4', shape: 'sphere',    desc: 'Standard ribosomal L-α-amino backbone.' },
      'D-alpha':     { label: 'D-α-Amino',          color: '#ff6b8b', shape: 'octahedron',desc: 'Mirror-image D-α-amino stereochemistry.' },
      'achiral':     { label: 'Achiral α-Amino',    color: '#ffd166', shape: 'sphere',    desc: 'Glycine backbone lacking a chiral Cα stereocenter.' },
      'alphaDisub':  { label: 'α,α-Disubstituted',  color: '#ff9f59', shape: 'tetra',     desc: 'Quaternary Cα locking helical backbone torsion.' },
      'nAlkyl':      { label: 'N-Alkylated / Acyl', color: '#b48eff', shape: 'box',       desc: 'N-substituted peptoid-like backbone lacking amide H.' },
      'beta':        { label: 'β-Amino',            color: '#8ab4ff', shape: 'cone',      desc: 'Two-carbon backbone spacing between NH₂ and COOH.' },
      'omega':       { label: 'γ / δ / ω-Amino',    color: '#7ee787', shape: 'dodeca',    desc: 'Extended multi-carbon or aromatic backbone spacing.' },
      'cyclicImino': { label: 'Cyclic Imino',       color: '#f39bd2', shape: 'torus',     desc: 'Secondary amine locked into a 4-, 5-, or 6-membered ring.' },
    },
    classify: (aa) => aa.backboneType,
  },

  hydropathy: {
    label: 'Hydropathy (Water Affinity)',
    description: 'Grouped by Kyte-Doolittle hydropathy index from water-loving to strongly hydrophobic.',
    categories: {
      veryHydrophobic: { label: 'Strongly Hydrophobic (≥ 3.0)', color: '#ff9f59', shape: 'sphere',    desc: 'Partitions strongly into membranes and protein cores.' },
      hydrophobic:     { label: 'Moderately Hydrophobic (1–3)', color: '#f7df5c', shape: 'octahedron',desc: 'Favors nonpolar contacts while tolerating surfaces.' },
      neutral:         { label: 'Amphipathic / Neutral (-1–1)', color: '#6ef3c4', shape: 'box',       desc: 'Balanced interfacial residues at water-lipid boundaries.' },
      hydrophilic:     { label: 'Polar Hydrophilic (-3 to -1)', color: '#8ab4ff', shape: 'cone',      desc: 'Readily forms hydrogen bonds with bulk solvent.' },
      veryHydrophilic: { label: 'Strongly Hydrophilic (< -3)',  color: '#f39bd2', shape: 'tetra',     desc: 'Charged or heavily H-bonding solvent-exposed residues.' },
    },
    classify: (aa) => {
      if (aa.hydropathy >= 3.0) return 'veryHydrophobic';
      if (aa.hydropathy >= 1.0) return 'hydrophobic';
      if (aa.hydropathy > -1.0) return 'neutral';
      if (aa.hydropathy > -3.0) return 'hydrophilic';
      return 'veryHydrophilic';
    },
  },

  charge: {
    label: 'Charge at pH 7.4',
    description: 'Grouped by net side-chain ionization state under physiological conditions.',
    categories: {
      positive:    { label: 'Positive (+)',         color: '#5ca9ff', shape: 'cone',   desc: 'Net cationic side chain (Lys, Arg, Orn, Dap).' },
      partialPos:  { label: 'Partially Ionizable',  color: '#ffd166', shape: 'octahedron', desc: 'pKa near pH 6–7.5 allowing reversible protonation (His, Cys, Pyl).' },
      neutral:     { label: 'Zwitterionic Neutral', color: '#6ef3c4', shape: 'sphere', desc: 'Zero net side-chain charge at pH 7.4.' },
      negative:    { label: 'Negative (−)',         color: '#ff6b8b', shape: 'tetra',  desc: 'Net anionic carboxylate, phosphate, sulfate, or selenol.' },
    },
    classify: (aa) => {
      if (aa.charge >= 0.75) return 'positive';
      if (aa.charge <= -0.5) return 'negative';
      if (Math.abs(aa.charge) > 0.01) return 'partialPos';
      return 'neutral';
    },
  },

  size: {
    label: 'Molecular Mass',
    description: 'Grouped by exact molecular weight from tiny prebiotic scaffolds to bulky aromatic hormones.',
    categories: {
      tiny:   { label: 'Tiny (< 115 Da)',     color: '#6ef3c4', shape: 'sphere',    desc: 'Minimal C2–C4 scaffolds.' },
      small:  { label: 'Small (115–150 Da)',  color: '#8ab4ff', shape: 'box',       desc: 'Compact aliphatic and polar side chains.' },
      medium: { label: 'Medium (150–195 Da)', color: '#ffd166', shape: 'cone',      desc: 'Mid-sized rings, basic chains, and chalcogens.' },
      large:  { label: 'Large (195–250 Da)',  color: '#b48eff', shape: 'octahedron',desc: 'Indoles, halogenated aromatics, and PTMs.' },
      bulky:  { label: 'Bulky (> 250 Da)',    color: '#ff6b8b', shape: 'dodeca',    desc: 'Heavy iodinated, biphenyl, or pyrrolysine structures.' },
    },
    classify: (aa) => {
      if (aa.mw < 115) return 'tiny';
      if (aa.mw < 150) return 'small';
      if (aa.mw < 195) return 'medium';
      if (aa.mw < 250) return 'large';
      return 'bulky';
    },
  },
};
