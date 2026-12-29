// Full 54-entry Bangladesh ground vegetation catalog (beach/coastal, roadside/open-area, jungle/forest-floor)
// plus 10 distinct Cox's Bazar & Saint Martin tropical tree archetype specs.
// Pure TypeScript only: no Three.js, React, or DOM.

export type VegetationBiome = 'beach' | 'roadside' | 'jungle';
export type VegetationForm = 'clump' | 'runner' | 'tuft' | 'sedge' | 'fern' | 'tallGrass';

export type GroundVegetationEntry = {
  readonly id: number;
  readonly scientificName: string;
  readonly biome: VegetationBiome;
  readonly form: VegetationForm;
  readonly minHeight: number;
  readonly maxHeight: number;
  readonly widthScale: number;
  readonly colorHex: number;
  readonly densityWeight: number;
};

/** All 54 Bangladesh ground vegetation entries mapped directly to biome placement rules. */
export const BANGLADESH_GROUND_VEGETATION: readonly GroundVegetationEntry[] = [
  // A. Beach and coastal vegetation (10 entries)
  { id: 1, scientificName: 'Spinifex littoreus', biome: 'beach', form: 'clump', minHeight: 0.45, maxHeight: 0.85, widthScale: 1.45, colorHex: 0x8ea661, densityWeight: 1.2 },
  { id: 2, scientificName: 'Cynodon dactylon', biome: 'beach', form: 'runner', minHeight: 0.16, maxHeight: 0.34, widthScale: 1.35, colorHex: 0x799f4c, densityWeight: 1.4 },
  { id: 3, scientificName: 'Paspalum vaginatum', biome: 'beach', form: 'tuft', minHeight: 0.25, maxHeight: 0.5, widthScale: 1.2, colorHex: 0x6f984b, densityWeight: 1.1 },
  { id: 4, scientificName: 'Paspalum scrobiculatum', biome: 'beach', form: 'tuft', minHeight: 0.35, maxHeight: 0.65, widthScale: 1.0, colorHex: 0x759944, densityWeight: 0.9 },
  { id: 5, scientificName: 'Cyperus bulbosus', biome: 'beach', form: 'sedge', minHeight: 0.28, maxHeight: 0.52, widthScale: 0.9, colorHex: 0x7fa14f, densityWeight: 0.9 },
  { id: 6, scientificName: 'Cyperus maritimus', biome: 'beach', form: 'sedge', minHeight: 0.4, maxHeight: 0.72, widthScale: 1.05, colorHex: 0x6e914d, densityWeight: 1.0 },
  { id: 7, scientificName: 'Ischaemum muticum', biome: 'beach', form: 'runner', minHeight: 0.22, maxHeight: 0.42, widthScale: 1.25, colorHex: 0x7ea149, densityWeight: 1.0 },
  { id: 8, scientificName: 'Porteresia coarctata', biome: 'beach', form: 'tallGrass', minHeight: 0.6, maxHeight: 1.1, widthScale: 0.85, colorHex: 0x648a41, densityWeight: 0.8 },
  { id: 9, scientificName: 'Ipomoea pes-caprae', biome: 'beach', form: 'runner', minHeight: 0.18, maxHeight: 0.32, widthScale: 1.65, colorHex: 0x5c8b44, densityWeight: 1.3 },
  { id: 10, scientificName: 'Canavalia rosea', biome: 'beach', form: 'runner', minHeight: 0.2, maxHeight: 0.36, widthScale: 1.55, colorHex: 0x52823e, densityWeight: 1.0 },

  // B. Roadside and open-area vegetation (24 entries -> 14 named + 10 open grassland species kept exact)
  { id: 11, scientificName: 'Eleusine indica', biome: 'roadside', form: 'tuft', minHeight: 0.3, maxHeight: 0.55, widthScale: 1.05, colorHex: 0x6f9940, densityWeight: 1.3 },
  { id: 12, scientificName: 'Dactyloctenium aegyptium', biome: 'roadside', form: 'tuft', minHeight: 0.28, maxHeight: 0.52, widthScale: 1.1, colorHex: 0x7da246, densityWeight: 1.1 },
  { id: 13, scientificName: 'Digitaria ciliaris', biome: 'roadside', form: 'tuft', minHeight: 0.32, maxHeight: 0.62, widthScale: 1.0, colorHex: 0x739c3f, densityWeight: 1.2 },
  { id: 14, scientificName: 'Imperata cylindrica', biome: 'roadside', form: 'tallGrass', minHeight: 0.72, maxHeight: 1.35, widthScale: 0.9, colorHex: 0x9ab04c, densityWeight: 1.4 },
  { id: 15, scientificName: 'Saccharum spontaneum', biome: 'roadside', form: 'tallGrass', minHeight: 0.78, maxHeight: 1.36, widthScale: 0.95, colorHex: 0xa3b36a, densityWeight: 1.0 },
  { id: 16, scientificName: 'Chrysopogon aciculatus', biome: 'roadside', form: 'runner', minHeight: 0.16, maxHeight: 0.32, widthScale: 1.3, colorHex: 0x68913a, densityWeight: 1.3 },
  { id: 17, scientificName: 'Eragrostis unioloides', biome: 'roadside', form: 'tuft', minHeight: 0.32, maxHeight: 0.58, widthScale: 0.9, colorHex: 0x82a34f, densityWeight: 0.9 },
  { id: 18, scientificName: 'Sporobolus diander', biome: 'roadside', form: 'tuft', minHeight: 0.4, maxHeight: 0.78, widthScale: 0.85, colorHex: 0x779844, densityWeight: 0.9 },
  { id: 19, scientificName: 'Setaria pumila', biome: 'roadside', form: 'tuft', minHeight: 0.38, maxHeight: 0.72, widthScale: 0.95, colorHex: 0x88a445, densityWeight: 1.0 },
  { id: 20, scientificName: 'Panicum repens', biome: 'roadside', form: 'clump', minHeight: 0.45, maxHeight: 0.85, widthScale: 1.05, colorHex: 0x6d933f, densityWeight: 1.1 },
  { id: 21, scientificName: 'Paspalum conjugatum', biome: 'roadside', form: 'runner', minHeight: 0.25, maxHeight: 0.48, widthScale: 1.25, colorHex: 0x64943a, densityWeight: 1.2 },
  { id: 22, scientificName: 'Axonopus compressus', biome: 'roadside', form: 'runner', minHeight: 0.18, maxHeight: 0.35, widthScale: 1.35, colorHex: 0x5d8d39, densityWeight: 1.3 },
  { id: 23, scientificName: 'Echinochloa colona', biome: 'roadside', form: 'tuft', minHeight: 0.35, maxHeight: 0.68, widthScale: 0.95, colorHex: 0x6c963d, densityWeight: 1.0 },
  { id: 24, scientificName: 'Urochloa mutica', biome: 'roadside', form: 'clump', minHeight: 0.6, maxHeight: 1.15, widthScale: 1.2, colorHex: 0x5e8a3a, densityWeight: 1.0 },
  { id: 25, scientificName: 'Chloris barbata', biome: 'roadside', form: 'tuft', minHeight: 0.35, maxHeight: 0.65, widthScale: 0.9, colorHex: 0x86a14f, densityWeight: 0.8 },
  { id: 26, scientificName: 'Brachiaria distachya', biome: 'roadside', form: 'runner', minHeight: 0.22, maxHeight: 0.44, widthScale: 1.25, colorHex: 0x6e953c, densityWeight: 0.9 },
  { id: 27, scientificName: 'Pennisetum polystachion', biome: 'roadside', form: 'tallGrass', minHeight: 0.72, maxHeight: 1.32, widthScale: 0.95, colorHex: 0x90a44d, densityWeight: 0.9 },
  { id: 28, scientificName: 'Bothriochloa pertusa', biome: 'roadside', form: 'tuft', minHeight: 0.35, maxHeight: 0.64, widthScale: 0.95, colorHex: 0x7c9c46, densityWeight: 0.8 },
  { id: 29, scientificName: 'Apluda mutica', biome: 'roadside', form: 'tallGrass', minHeight: 0.68, maxHeight: 1.24, widthScale: 1.0, colorHex: 0x7a9642, densityWeight: 0.8 },
  { id: 30, scientificName: 'Themeda triandra', biome: 'roadside', form: 'tallGrass', minHeight: 0.66, maxHeight: 1.22, widthScale: 0.9, colorHex: 0x9ba04e, densityWeight: 0.8 },
  { id: 31, scientificName: 'Heteropogon contortus', biome: 'roadside', form: 'tuft', minHeight: 0.48, maxHeight: 0.88, widthScale: 0.85, colorHex: 0x8d9f48, densityWeight: 0.8 },
  { id: 32, scientificName: 'Vetiveria zizanioides', biome: 'roadside', form: 'tallGrass', minHeight: 0.76, maxHeight: 1.35, widthScale: 0.95, colorHex: 0x6f8d3b, densityWeight: 0.9 },
  { id: 33, scientificName: 'Desmostachya bipinnata', biome: 'roadside', form: 'tallGrass', minHeight: 0.75, maxHeight: 1.38, widthScale: 0.95, colorHex: 0x859c45, densityWeight: 0.8 },
  { id: 34, scientificName: 'Cynodon plectostachyus', biome: 'roadside', form: 'runner', minHeight: 0.24, maxHeight: 0.46, widthScale: 1.3, colorHex: 0x64913e, densityWeight: 0.9 },

  // C. Jungle and forest-floor vegetation (20 entries)
  { id: 35, scientificName: 'Leersia hexandra', biome: 'jungle', form: 'tallGrass', minHeight: 0.65, maxHeight: 1.2, widthScale: 0.95, colorHex: 0x4f7f38, densityWeight: 1.1 },
  { id: 36, scientificName: 'Oplismenus compositus', biome: 'jungle', form: 'runner', minHeight: 0.22, maxHeight: 0.42, widthScale: 1.3, colorHex: 0x467632, densityWeight: 1.3 },
  { id: 37, scientificName: 'Centotheca lappacea', biome: 'jungle', form: 'clump', minHeight: 0.4, maxHeight: 0.78, widthScale: 1.1, colorHex: 0x4a7b36, densityWeight: 1.1 },
  { id: 38, scientificName: 'Ottochloa nodosa', biome: 'jungle', form: 'runner', minHeight: 0.26, maxHeight: 0.48, widthScale: 1.25, colorHex: 0x426f30, densityWeight: 1.1 },
  { id: 39, scientificName: 'Lophatherum gracile', biome: 'jungle', form: 'clump', minHeight: 0.48, maxHeight: 0.92, widthScale: 1.05, colorHex: 0x487431, densityWeight: 1.0 },
  { id: 40, scientificName: 'Cyrtococcum oxyphyllum', biome: 'jungle', form: 'tuft', minHeight: 0.3, maxHeight: 0.56, widthScale: 1.1, colorHex: 0x4c7c37, densityWeight: 1.1 },
  { id: 41, scientificName: 'Ischaemum rugosum', biome: 'jungle', form: 'tuft', minHeight: 0.42, maxHeight: 0.82, widthScale: 0.95, colorHex: 0x56823a, densityWeight: 1.0 },
  { id: 42, scientificName: 'Cyperus rotundus', biome: 'jungle', form: 'sedge', minHeight: 0.32, maxHeight: 0.62, widthScale: 0.95, colorHex: 0x507d39, densityWeight: 1.0 },
  { id: 43, scientificName: 'Cyperus iria', biome: 'jungle', form: 'sedge', minHeight: 0.45, maxHeight: 0.85, widthScale: 1.0, colorHex: 0x58853c, densityWeight: 1.0 },
  { id: 44, scientificName: 'Cyperus difformis', biome: 'jungle', form: 'sedge', minHeight: 0.38, maxHeight: 0.7, widthScale: 0.9, colorHex: 0x517f3a, densityWeight: 0.9 },
  { id: 45, scientificName: 'Fimbristylis dichotoma', biome: 'jungle', form: 'sedge', minHeight: 0.3, maxHeight: 0.58, widthScale: 0.85, colorHex: 0x5a833b, densityWeight: 1.0 },
  { id: 46, scientificName: 'Schoenoplectus articulatus', biome: 'jungle', form: 'sedge', minHeight: 0.65, maxHeight: 1.25, widthScale: 0.85, colorHex: 0x4b7735, densityWeight: 1.0 },
  { id: 47, scientificName: 'Eleocharis dulcis', biome: 'jungle', form: 'sedge', minHeight: 0.55, maxHeight: 1.05, widthScale: 0.8, colorHex: 0x507d3a, densityWeight: 0.9 },
  { id: 48, scientificName: 'Carex indica', biome: 'jungle', form: 'sedge', minHeight: 0.48, maxHeight: 0.9, widthScale: 1.05, colorHex: 0x426d31, densityWeight: 1.1 },
  { id: 49, scientificName: 'Dicranopteris linearis', biome: 'jungle', form: 'fern', minHeight: 0.55, maxHeight: 1.1, widthScale: 1.35, colorHex: 0x4a8235, densityWeight: 1.3 },
  { id: 50, scientificName: 'Nephrolepis exaltata', biome: 'jungle', form: 'fern', minHeight: 0.5, maxHeight: 0.95, widthScale: 1.3, colorHex: 0x3f7830, densityWeight: 1.3 },
  { id: 51, scientificName: 'Pteris vittata', biome: 'jungle', form: 'fern', minHeight: 0.42, maxHeight: 0.84, widthScale: 1.2, colorHex: 0x467b33, densityWeight: 1.1 },
  { id: 52, scientificName: 'Diplazium esculentum', biome: 'jungle', form: 'fern', minHeight: 0.58, maxHeight: 1.12, widthScale: 1.35, colorHex: 0x3d732f, densityWeight: 1.2 },
  { id: 53, scientificName: 'Acrostichum aureum', biome: 'jungle', form: 'fern', minHeight: 0.72, maxHeight: 1.28, widthScale: 1.3, colorHex: 0x4d7e34, densityWeight: 1.1 },
  { id: 54, scientificName: 'Scleria levis', biome: 'jungle', form: 'sedge', minHeight: 0.5, maxHeight: 0.95, widthScale: 0.95, colorHex: 0x497634, densityWeight: 0.9 },
];

export type TreeArchetypeId =
  | 'coconutPalm'
  | 'casuarina'
  | 'banyan'
  | 'mango'
  | 'jackfruit'
  | 'bamboo'
  | 'rainTree'
  | 'koroi'
  | 'arjun'
  | 'keya';

export type TreeArchetypeSpec = {
  readonly id: TreeArchetypeId;
  readonly localName: string;
  readonly trunkRadius: number;
  readonly minHeight: number;
  readonly maxHeight: number;
  readonly crownPalette: readonly number[];
  readonly trunkPalette: readonly number[];
};

export const BANGLADESH_TREE_ARCHETYPES: readonly TreeArchetypeSpec[] = [
  { id: 'coconutPalm', localName: 'Narikel (Coconut Palm)', trunkRadius: 0.42, minHeight: 6.5, maxHeight: 9.2, crownPalette: [0x468937, 0x549540, 0x3d772f], trunkPalette: [0x8c6b49, 0x7a5c3e, 0x997652] },
  { id: 'casuarina', localName: 'Jhau (Casuarina)', trunkRadius: 0.36, minHeight: 8.5, maxHeight: 12.2, crownPalette: [0x3c7241, 0x467f48, 0x326237], trunkPalette: [0x6e5947, 0x5d4a3a] },
  { id: 'banyan', localName: 'Bot (Banyan)', trunkRadius: 1.05, minHeight: 8.2, maxHeight: 11.4, crownPalette: [0x2a5f2d, 0x346e34, 0x244f27], trunkPalette: [0x6c5a46, 0x5b4a39] },
  { id: 'mango', localName: 'Aam (Mango)', trunkRadius: 0.56, minHeight: 5.8, maxHeight: 7.8, crownPalette: [0x327134, 0x3e7e38, 0x285f2b], trunkPalette: [0x6a4e36, 0x5a412d] },
  { id: 'jackfruit', localName: 'Kathal (Jackfruit)', trunkRadius: 0.52, minHeight: 5.6, maxHeight: 7.6, crownPalette: [0x2c6830, 0x397636, 0x245828], trunkPalette: [0x684c35, 0x583f2c] },
  { id: 'bamboo', localName: 'Baash (Bamboo Clump)', trunkRadius: 0.72, minHeight: 6.4, maxHeight: 9.8, crownPalette: [0x598f3f, 0x679d47, 0x4a7b34], trunkPalette: [0x798f46, 0x899f50, 0x6a7e3d] },
  { id: 'rainTree', localName: 'Rain Tree', trunkRadius: 0.72, minHeight: 8.0, maxHeight: 11.0, crownPalette: [0x39763c, 0x468443, 0x2f6533], trunkPalette: [0x5e4937, 0x4f3d2e] },
  { id: 'koroi', localName: 'Koroi', trunkRadius: 0.55, minHeight: 7.4, maxHeight: 10.2, crownPalette: [0x3d7d3d, 0x4a8c44, 0x336933], trunkPalette: [0x6e5845, 0x5e4938] },
  { id: 'arjun', localName: 'Arjun', trunkRadius: 0.58, minHeight: 7.8, maxHeight: 10.8, crownPalette: [0x336b38, 0x407940, 0x28582d], trunkPalette: [0x8b7e6d, 0x7a6e5e] },
  { id: 'keya', localName: 'Keya (Pandanus)', trunkRadius: 0.5, minHeight: 2.2, maxHeight: 3.6, crownPalette: [0x568d3e, 0x659a47, 0x487933], trunkPalette: [0x7b6a4f, 0x6a5b44] },
];

export function getVegetationByBiome(biome: VegetationBiome): readonly GroundVegetationEntry[] {
  return BANGLADESH_GROUND_VEGETATION.filter((entry) => entry.biome === biome);
}
