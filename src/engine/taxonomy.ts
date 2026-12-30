import type {
  ColorFamily,
  DressCodeId,
  GarmentCategory,
  OccasionId,
  SlotRole,
  StyleId,
  Undertone,
} from '../types/fashion';

export const TAXONOMY_VERSION = '1.0.0';
export const DEFAULT_MIN_SCORE_THRESHOLD = 72;

export const SCORING_WEIGHTS = {
  colorHarmony: 20,
  silhouette: 16,
  occasion: 15,
  formality: 12,
  styleCoherence: 10,
  patternTexture: 8,
  weatherSeason: 8,
  footwear: 6,
  personalPreference: 5,
} as const;

export const CATEGORY_META: Record<
  GarmentCategory,
  { label: string; slotRole: SlotRole; defaultFormality: 1 | 2 | 3 | 4 | 5; defaultWarmth: number }
> = {
  tops: { label: 'Tops', slotRole: 'top', defaultFormality: 2, defaultWarmth: 1 },
  shirts: { label: 'Shirts', slotRole: 'top', defaultFormality: 3, defaultWarmth: 1 },
  t_shirts: { label: 'T-shirts', slotRole: 'top', defaultFormality: 2, defaultWarmth: 1 },
  knitwear: { label: 'Knitwear', slotRole: 'top', defaultFormality: 3, defaultWarmth: 3 },
  jackets: { label: 'Jackets', slotRole: 'outerwear', defaultFormality: 3, defaultWarmth: 3 },
  coats: { label: 'Coats', slotRole: 'outerwear', defaultFormality: 4, defaultWarmth: 5 },
  trousers: { label: 'Trousers', slotRole: 'bottom', defaultFormality: 4, defaultWarmth: 2 },
  jeans: { label: 'Jeans', slotRole: 'bottom', defaultFormality: 2, defaultWarmth: 3 },
  shorts: { label: 'Shorts', slotRole: 'bottom', defaultFormality: 1, defaultWarmth: 0 },
  skirts: { label: 'Skirts', slotRole: 'bottom', defaultFormality: 3, defaultWarmth: 1 },
  dresses: { label: 'Dresses', slotRole: 'one_piece', defaultFormality: 3, defaultWarmth: 1 },
  jumpsuits: { label: 'Jumpsuits', slotRole: 'one_piece', defaultFormality: 3, defaultWarmth: 2 },
  shoes: { label: 'Shoes', slotRole: 'shoes', defaultFormality: 3, defaultWarmth: 2 },
  sneakers: { label: 'Sneakers', slotRole: 'shoes', defaultFormality: 2, defaultWarmth: 2 },
  boots: { label: 'Boots', slotRole: 'shoes', defaultFormality: 3, defaultWarmth: 4 },
  sandals: { label: 'Sandals', slotRole: 'shoes', defaultFormality: 1, defaultWarmth: 0 },
  bags: { label: 'Bags', slotRole: 'accessory', defaultFormality: 3, defaultWarmth: 0 },
  belts: { label: 'Belts', slotRole: 'accessory', defaultFormality: 3, defaultWarmth: 0 },
  watches: { label: 'Watches', slotRole: 'accessory', defaultFormality: 3, defaultWarmth: 0 },
  jewellery: { label: 'Jewellery', slotRole: 'accessory', defaultFormality: 3, defaultWarmth: 0 },
  accessories: { label: 'Accessories', slotRole: 'accessory', defaultFormality: 2, defaultWarmth: 1 },
  other: { label: 'Other', slotRole: 'accessory', defaultFormality: 2, defaultWarmth: 1 },
};

export const CATEGORY_LIST: { id: GarmentCategory; label: string }[] = (
  Object.keys(CATEGORY_META) as GarmentCategory[]
).map((id) => ({ id, label: CATEGORY_META[id].label }));

export interface OccasionSpec {
  id: OccasionId;
  label: string;
  defaultDressCode: DressCodeId;
  formalityRange: [number, number];
  preferredStyles: StyleId[];
  allowCleanSneakers: boolean;
  allowShorts: boolean;
  allowSandals: boolean;
  description: string;
}

export const OCCASION_SPECS: Record<OccasionId, OccasionSpec> = {
  casual: {
    id: 'casual',
    label: 'Casual',
    defaultDressCode: 'casual',
    formalityRange: [1, 3],
    preferredStyles: ['casual', 'minimalist', 'streetwear', 'relaxed'],
    allowCleanSneakers: true,
    allowShorts: true,
    allowSandals: true,
    description: 'Relaxed everyday ease',
  },
  smart_casual: {
    id: 'smart_casual',
    label: 'Smart casual',
    defaultDressCode: 'smart_casual',
    formalityRange: [2, 4],
    preferredStyles: ['smart_casual', 'minimalist', 'classic', 'contemporary'],
    allowCleanSneakers: true,
    allowShorts: false,
    allowSandals: false,
    description: 'Polished without stiffness',
  },
  work: {
    id: 'work',
    label: 'Work',
    defaultDressCode: 'business_casual',
    formalityRange: [3, 5],
    preferredStyles: ['business_casual', 'classic', 'minimalist', 'sophisticated'],
    allowCleanSneakers: true,
    allowShorts: false,
    allowSandals: false,
    description: 'Focused office tailoring',
  },
  school: {
    id: 'school',
    label: 'School',
    defaultDressCode: 'casual',
    formalityRange: [1, 3],
    preferredStyles: ['casual', 'preppy', 'streetwear', 'minimalist'],
    allowCleanSneakers: true,
    allowShorts: true,
    allowSandals: true,
    description: 'Comfortable for full days',
  },
  date_night: {
    id: 'date_night',
    label: 'Date night',
    defaultDressCode: 'smart_casual',
    formalityRange: [3, 4],
    preferredStyles: ['elegant', 'sophisticated', 'minimalist', 'contemporary'],
    allowCleanSneakers: true,
    allowShorts: false,
    allowSandals: false,
    description: 'Refined evening presence',
  },
  dinner: {
    id: 'dinner',
    label: 'Dinner',
    defaultDressCode: 'smart_casual',
    formalityRange: [3, 4],
    preferredStyles: ['smart_casual', 'sophisticated', 'minimalist', 'classic'],
    allowCleanSneakers: true,
    allowShorts: false,
    allowSandals: false,
    description: 'Mature, put-together evening',
  },
  party: {
    id: 'party',
    label: 'Party',
    defaultDressCode: 'smart_casual',
    formalityRange: [2, 4],
    preferredStyles: ['contemporary', 'streetwear', 'elegant', 'avant_garde'],
    allowCleanSneakers: true,
    allowShorts: false,
    allowSandals: false,
    description: 'Confident social dressing',
  },
  wedding: {
    id: 'wedding',
    label: 'Wedding',
    defaultDressCode: 'semi_formal',
    formalityRange: [4, 5],
    preferredStyles: ['elegant', 'classic', 'sophisticated', 'old_money'],
    allowCleanSneakers: false,
    allowShorts: false,
    allowSandals: false,
    description: 'Ceremonial polish',
  },
  church: {
    id: 'church',
    label: 'Church',
    defaultDressCode: 'smart_casual',
    formalityRange: [3, 5],
    preferredStyles: ['classic', 'elegant', 'old_money', 'smart_casual'],
    allowCleanSneakers: false,
    allowShorts: false,
    allowSandals: false,
    description: 'Respectful, classic attire',
  },
  travel: {
    id: 'travel',
    label: 'Travel',
    defaultDressCode: 'casual',
    formalityRange: [1, 3],
    preferredStyles: ['minimalist', 'relaxed', 'athleisure', 'smart_casual'],
    allowCleanSneakers: true,
    allowShorts: true,
    allowSandals: false,
    description: 'Layer-ready comfort',
  },
  vacation: {
    id: 'vacation',
    label: 'Vacation',
    defaultDressCode: 'resort',
    formalityRange: [1, 3],
    preferredStyles: ['relaxed', 'bohemian', 'old_money', 'casual'],
    allowCleanSneakers: true,
    allowShorts: true,
    allowSandals: true,
    description: 'Breezy warm-weather looks',
  },
  beach: {
    id: 'beach',
    label: 'Beach',
    defaultDressCode: 'resort',
    formalityRange: [1, 2],
    preferredStyles: ['relaxed', 'bohemian', 'casual'],
    allowCleanSneakers: true,
    allowShorts: true,
    allowSandals: true,
    description: 'Light, airy, coastal ease',
  },
  gym: {
    id: 'gym',
    label: 'Gym',
    defaultDressCode: 'activewear',
    formalityRange: [1, 1],
    preferredStyles: ['sporty', 'athleisure'],
    allowCleanSneakers: true,
    allowShorts: true,
    allowSandals: false,
    description: 'Built for movement',
  },
  formal_event: {
    id: 'formal_event',
    label: 'Formal events',
    defaultDressCode: 'formal',
    formalityRange: [4, 5],
    preferredStyles: ['elegant', 'classic', 'sophisticated'],
    allowCleanSneakers: false,
    allowShorts: false,
    allowSandals: false,
    description: 'Evening and black-tie lean',
  },
  everyday: {
    id: 'everyday',
    label: 'Everyday wear',
    defaultDressCode: 'casual',
    formalityRange: [1, 3],
    preferredStyles: ['minimalist', 'casual', 'classic', 'smart_casual'],
    allowCleanSneakers: true,
    allowShorts: true,
    allowSandals: true,
    description: 'Effortless daily rotation',
  },
};

export const OCCASION_LIST: OccasionSpec[] = Object.values(OCCASION_SPECS);

export const DRESS_CODE_RANGE: Record<DressCodeId, [number, number]> = {
  very_casual: [1, 2],
  casual: [1, 3],
  resort: [1, 2],
  activewear: [1, 1],
  smart_casual: [2, 4],
  business_casual: [3, 4],
  business: [4, 5],
  semi_formal: [4, 5],
  formal: [5, 5],
};

export interface CanonicalColor {
  name: string;
  hex: string;
  family: ColorFamily;
  isNeutral: boolean;
  undertone: Undertone;
  isEarthTone?: boolean;
}

export const COLOR_DICTIONARY: Record<string, CanonicalColor> = {
  black: { name: 'Black', hex: '#181818', family: 'black', isNeutral: true, undertone: 'neutral' },
  obsidian: { name: 'Black', hex: '#161617', family: 'black', isNeutral: true, undertone: 'neutral' },
  charcoal: { name: 'Charcoal', hex: '#3B3D40', family: 'grey', isNeutral: true, undertone: 'cool' },
  slate: { name: 'Slate', hex: '#5A6169', family: 'grey', isNeutral: true, undertone: 'cool' },
  grey: { name: 'Grey', hex: '#8A8B8E', family: 'grey', isNeutral: true, undertone: 'neutral' },
  gray: { name: 'Grey', hex: '#8A8B8E', family: 'grey', isNeutral: true, undertone: 'neutral' },
  heather: { name: 'Heather Grey', hex: '#A6A7A8', family: 'grey', isNeutral: true, undertone: 'cool' },
  stone: { name: 'Stone', hex: '#C8C3BA', family: 'beige', isNeutral: true, undertone: 'neutral', isEarthTone: true },
  taupe: { name: 'Taupe', hex: '#9E9083', family: 'beige', isNeutral: true, undertone: 'warm', isEarthTone: true },
  white: { name: 'White', hex: '#F7F7F5', family: 'white', isNeutral: true, undertone: 'neutral' },
  'off-white': { name: 'Off-White', hex: '#F2EFE9', family: 'white', isNeutral: true, undertone: 'warm' },
  offwhite: { name: 'Off-White', hex: '#F2EFE9', family: 'white', isNeutral: true, undertone: 'warm' },
  cream: { name: 'Cream', hex: '#EFE8D8', family: 'white', isNeutral: true, undertone: 'warm' },
  ivory: { name: 'Ivory', hex: '#F4F0E6', family: 'white', isNeutral: true, undertone: 'warm' },
  ecru: { name: 'Ecru', hex: '#E6DFCE', family: 'beige', isNeutral: true, undertone: 'warm', isEarthTone: true },
  beige: { name: 'Beige', hex: '#D8CBB8', family: 'beige', isNeutral: true, undertone: 'warm', isEarthTone: true },
  sand: { name: 'Sand', hex: '#CFC0A8', family: 'beige', isNeutral: true, undertone: 'warm', isEarthTone: true },
  oatmeal: { name: 'Oatmeal', hex: '#DCD4C5', family: 'beige', isNeutral: true, undertone: 'warm', isEarthTone: true },
  khaki: { name: 'Khaki', hex: '#B5A689', family: 'beige', isNeutral: true, undertone: 'warm', isEarthTone: true },
  camel: { name: 'Camel', hex: '#B68E65', family: 'brown', isNeutral: true, undertone: 'warm', isEarthTone: true },
  tan: { name: 'Tan', hex: '#A9845E', family: 'brown', isNeutral: true, undertone: 'warm', isEarthTone: true },
  brown: { name: 'Brown', hex: '#6B4C35', family: 'brown', isNeutral: true, undertone: 'warm', isEarthTone: true },
  espresso: { name: 'Espresso', hex: '#3D2B22', family: 'brown', isNeutral: true, undertone: 'warm', isEarthTone: true },
  chocolate: { name: 'Chocolate', hex: '#4B3326', family: 'brown', isNeutral: true, undertone: 'warm', isEarthTone: true },
  cognac: { name: 'Cognac', hex: '#8F552E', family: 'brown', isNeutral: false, undertone: 'warm', isEarthTone: true },
  navy: { name: 'Navy', hex: '#1E2A44', family: 'navy', isNeutral: true, undertone: 'cool' },
  'midnight blue': { name: 'Navy', hex: '#18233A', family: 'navy', isNeutral: true, undertone: 'cool' },
  'dark blue': { name: 'Navy', hex: '#1F2F4F', family: 'navy', isNeutral: true, undertone: 'cool' },
  indigo: { name: 'Indigo', hex: '#2F4368', family: 'blue', isNeutral: true, undertone: 'cool' },
  denim: { name: 'Denim Blue', hex: '#4A6587', family: 'blue', isNeutral: true, undertone: 'cool' },
  'light blue': { name: 'Light Blue', hex: '#A9C3DC', family: 'blue', isNeutral: false, undertone: 'cool' },
  sky: { name: 'Sky Blue', hex: '#8FB5D9', family: 'blue', isNeutral: false, undertone: 'cool' },
  blue: { name: 'Blue', hex: '#3B6699', family: 'blue', isNeutral: false, undertone: 'cool' },
  cobalt: { name: 'Cobalt', hex: '#2148A3', family: 'blue', isNeutral: false, undertone: 'cool' },
  teal: { name: 'Teal', hex: '#2D6A6A', family: 'green', isNeutral: false, undertone: 'cool' },
  olive: { name: 'Olive', hex: '#6B7259', family: 'green', isNeutral: true, undertone: 'warm', isEarthTone: true },
  sage: { name: 'Sage', hex: '#8D9884', family: 'green', isNeutral: false, undertone: 'cool', isEarthTone: true },
  forest: { name: 'Forest Green', hex: '#2C4A38', family: 'green', isNeutral: false, undertone: 'cool', isEarthTone: true },
  green: { name: 'Green', hex: '#3D6B4E', family: 'green', isNeutral: false, undertone: 'neutral' },
  red: { name: 'Red', hex: '#B3352D', family: 'red', isNeutral: false, undertone: 'warm' },
  crimson: { name: 'Crimson', hex: '#9E2326', family: 'red', isNeutral: false, undertone: 'cool' },
  burgundy: { name: 'Burgundy', hex: '#5D232E', family: 'burgundy', isNeutral: false, undertone: 'cool' },
  wine: { name: 'Burgundy', hex: '#622631', family: 'burgundy', isNeutral: false, undertone: 'cool' },
  rust: { name: 'Rust', hex: '#9C4D31', family: 'orange', isNeutral: false, undertone: 'warm', isEarthTone: true },
  terracotta: { name: 'Terracotta', hex: '#B4644A', family: 'orange', isNeutral: false, undertone: 'warm', isEarthTone: true },
  orange: { name: 'Orange', hex: '#D4722C', family: 'orange', isNeutral: false, undertone: 'warm' },
  mustard: { name: 'Mustard', hex: '#C69939', family: 'yellow', isNeutral: false, undertone: 'warm', isEarthTone: true },
  yellow: { name: 'Yellow', hex: '#DEC14D', family: 'yellow', isNeutral: false, undertone: 'warm' },
  pink: { name: 'Pink', hex: '#D99BA8', family: 'pink', isNeutral: false, undertone: 'cool' },
  blush: { name: 'Blush', hex: '#E3C6C1', family: 'pink', isNeutral: false, undertone: 'warm' },
  purple: { name: 'Purple', hex: '#5F467A', family: 'purple', isNeutral: false, undertone: 'cool' },
  lavender: { name: 'Lavender', hex: '#B7A9C9', family: 'purple', isNeutral: false, undertone: 'cool' },
  gold: { name: 'Gold', hex: '#BFA265', family: 'metallic', isNeutral: true, undertone: 'warm' },
  silver: { name: 'Silver', hex: '#BFC2C7', family: 'metallic', isNeutral: true, undertone: 'cool' },
  neon: { name: 'Neon', hex: '#A4FF00', family: 'green', isNeutral: false, undertone: 'cool' },
};

// Curated Style Compatibility Matrix (0..100). Symmetric lookups via helper.
export const STYLE_COMPATIBILITY_MATRIX: Record<string, Record<string, number>> = {
  minimalist: {
    minimalist: 100, classic: 92, smart_casual: 90, contemporary: 92, old_money: 86,
    business_casual: 88, elegant: 88, casual: 82, sophisticated: 92, mature: 90,
    streetwear: 76, relaxed: 84, preppy: 72, sporty: 65, athleisure: 72,
    vintage: 70, bohemian: 60, avant_garde: 80,
  },
  classic: {
    classic: 100, old_money: 96, business_casual: 94, smart_casual: 92, elegant: 94,
    preppy: 88, mature: 94, sophisticated: 92, minimalist: 92, contemporary: 82,
    casual: 78, vintage: 82, relaxed: 72, streetwear: 58, sporty: 50,
    athleisure: 52, bohemian: 58, avant_garde: 55,
  },
  old_money: {
    old_money: 100, classic: 96, preppy: 92, elegant: 92, smart_casual: 90,
    business_casual: 88, mature: 92, sophisticated: 92, minimalist: 86, relaxed: 82,
    casual: 76, vintage: 78, contemporary: 75, streetwear: 48, sporty: 56,
    athleisure: 52, bohemian: 62, avant_garde: 42,
  },
  smart_casual: {
    smart_casual: 100, minimalist: 90, classic: 92, business_casual: 92, contemporary: 90,
    old_money: 90, mature: 90, sophisticated: 90, casual: 86, elegant: 84,
    relaxed: 80, preppy: 84, vintage: 78, streetwear: 74, athleisure: 64,
    sporty: 55, bohemian: 66, avant_garde: 68,
  },
  business_casual: {
    business_casual: 100, classic: 94, smart_casual: 92, minimalist: 88, old_money: 88,
    mature: 92, sophisticated: 90, elegant: 86, contemporary: 84, preppy: 82,
    casual: 72, vintage: 68, relaxed: 68, streetwear: 48, sporty: 40,
    athleisure: 44, bohemian: 45, avant_garde: 52,
  },
  streetwear: {
    streetwear: 100, casual: 90, sporty: 88, athleisure: 88, contemporary: 88,
    minimalist: 76, relaxed: 86, vintage: 84, avant_garde: 82, smart_casual: 74,
    bohemian: 62, classic: 58, preppy: 56, mature: 58, sophisticated: 60,
    business_casual: 48, old_money: 48, elegant: 50,
  },
  sporty: {
    sporty: 100, athleisure: 98, casual: 88, streetwear: 88, relaxed: 80,
    minimalist: 65, contemporary: 68, preppy: 62, smart_casual: 55, vintage: 62,
    classic: 50, old_money: 56, business_casual: 40, elegant: 32, mature: 44,
    sophisticated: 40, bohemian: 45, avant_garde: 55,
  },
  athleisure: {
    athleisure: 100, sporty: 98, casual: 90, streetwear: 88, relaxed: 84,
    minimalist: 72, contemporary: 72, smart_casual: 64, vintage: 60, preppy: 58,
    classic: 52, old_money: 52, business_casual: 44, elegant: 36, mature: 48,
    sophisticated: 44, bohemian: 48, avant_garde: 54,
  },
  elegant: {
    elegant: 100, sophisticated: 96, classic: 94, old_money: 92, mature: 94,
    minimalist: 88, business_casual: 86, smart_casual: 84, contemporary: 88,
    avant_garde: 78, vintage: 78, preppy: 76, relaxed: 66, bohemian: 66,
    casual: 56, streetwear: 50, athleisure: 36, sporty: 32,
  },
  contemporary: {
    contemporary: 100, minimalist: 92, smart_casual: 90, streetwear: 88, elegant: 88,
    sophisticated: 88, mature: 84, avant_garde: 86, classic: 82, business_casual: 84,
    casual: 82, relaxed: 82, vintage: 76, old_money: 75, preppy: 70,
    athleisure: 72, sporty: 68, bohemian: 68,
  },
  vintage: {
    vintage: 100, streetwear: 84, classic: 82, bohemian: 84, casual: 84,
    relaxed: 80, smart_casual: 78, old_money: 78, elegant: 78, preppy: 76,
    contemporary: 76, minimalist: 70, mature: 70, sophisticated: 72, business_casual: 68,
    sporty: 62, athleisure: 60, avant_garde: 74,
  },
  preppy: {
    preppy: 100, old_money: 92, classic: 88, smart_casual: 84, business_casual: 82,
    casual: 80, vintage: 76, elegant: 76, mature: 78, sophisticated: 76,
    minimalist: 72, contemporary: 70, relaxed: 72, sporty: 62, athleisure: 58,
    streetwear: 56, bohemian: 54, avant_garde: 44,
  },
  bohemian: {
    bohemian: 100, relaxed: 92, vintage: 84, casual: 82, contemporary: 68,
    smart_casual: 66, elegant: 66, old_money: 62, streetwear: 62, minimalist: 60,
    classic: 58, preppy: 54, mature: 60, sophisticated: 60, avant_garde: 70,
    athleisure: 48, sporty: 45, business_casual: 45,
  },
  casual: {
    casual: 100, relaxed: 92, streetwear: 90, athleisure: 90, sporty: 88,
    smart_casual: 86, minimalist: 82, vintage: 84, contemporary: 82, bohemian: 82,
    preppy: 80, classic: 78, old_money: 76, business_casual: 72, mature: 70,
    sophisticated: 68, elegant: 56, avant_garde: 64,
  },
  avant_garde: {
    avant_garde: 100, contemporary: 86, streetwear: 82, minimalist: 80, elegant: 78,
    sophisticated: 78, vintage: 74, bohemian: 70, smart_casual: 68, casual: 64,
    classic: 55, sporty: 55, athleisure: 54, business_casual: 52, mature: 62,
    preppy: 44, old_money: 42, relaxed: 68,
  },
};

export function getStylePairScore(a: StyleId, b: StyleId): number {
  const rowA = STYLE_COMPATIBILITY_MATRIX[a];
  if (rowA && typeof rowA[b] === 'number') return rowA[b];
  const rowB = STYLE_COMPATIBILITY_MATRIX[b];
  if (rowB && typeof rowB[a] === 'number') return rowB[a];
  // Map descriptor aliases (mature, sophisticated, relaxed)
  const alias: Record<string, StyleId> = {
    mature: 'classic',
    sophisticated: 'elegant',
    relaxed: 'casual',
  };
  const na = alias[a] ?? a;
  const nb = alias[b] ?? b;
  if (na === nb) return 96;
  return STYLE_COMPATIBILITY_MATRIX[na]?.[nb] ?? STYLE_COMPATIBILITY_MATRIX[nb]?.[na] ?? 70;
}

export const ALL_STYLES: { id: StyleId; label: string }[] = [
  { id: 'minimalist', label: 'Minimalist' },
  { id: 'smart_casual', label: 'Smart casual' },
  { id: 'classic', label: 'Classic' },
  { id: 'old_money', label: 'Old money' },
  { id: 'contemporary', label: 'Contemporary' },
  { id: 'elegant', label: 'Elegant' },
  { id: 'business_casual', label: 'Business casual' },
  { id: 'streetwear', label: 'Streetwear' },
  { id: 'casual', label: 'Casual' },
  { id: 'relaxed', label: 'Relaxed' },
  { id: 'preppy', label: 'Preppy' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'bohemian', label: 'Bohemian' },
  { id: 'sporty', label: 'Sporty' },
  { id: 'athleisure', label: 'Athleisure' },
  { id: 'avant_garde', label: 'Avant-garde' },
  { id: 'sophisticated', label: 'Sophisticated' },
  { id: 'mature', label: 'Mature' },
];
