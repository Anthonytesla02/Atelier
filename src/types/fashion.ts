export type GarmentCategory =
  | 'tops'
  | 'shirts'
  | 't_shirts'
  | 'knitwear'
  | 'jackets'
  | 'coats'
  | 'trousers'
  | 'jeans'
  | 'shorts'
  | 'skirts'
  | 'dresses'
  | 'jumpsuits'
  | 'shoes'
  | 'sneakers'
  | 'boots'
  | 'sandals'
  | 'bags'
  | 'belts'
  | 'watches'
  | 'jewellery'
  | 'accessories'
  | 'other';

export type SlotRole = 'top' | 'bottom' | 'one_piece' | 'outerwear' | 'shoes' | 'accessory';

export type OccasionId =
  | 'casual'
  | 'smart_casual'
  | 'work'
  | 'school'
  | 'date_night'
  | 'dinner'
  | 'party'
  | 'wedding'
  | 'church'
  | 'travel'
  | 'vacation'
  | 'beach'
  | 'gym'
  | 'formal_event'
  | 'everyday';

export type DressCodeId =
  | 'very_casual'
  | 'casual'
  | 'smart_casual'
  | 'business_casual'
  | 'business'
  | 'semi_formal'
  | 'formal'
  | 'activewear'
  | 'resort';

export type StyleId =
  | 'minimalist'
  | 'old_money'
  | 'classic'
  | 'streetwear'
  | 'smart_casual'
  | 'business_casual'
  | 'sporty'
  | 'athleisure'
  | 'elegant'
  | 'contemporary'
  | 'vintage'
  | 'preppy'
  | 'bohemian'
  | 'casual'
  | 'avant_garde'
  | 'relaxed'
  | 'mature'
  | 'sophisticated';

export type FitType = 'slim' | 'fitted' | 'regular' | 'relaxed' | 'oversized' | 'tailored' | 'flowing';
export type SilhouetteType = 'streamlined' | 'straight' | 'tapered' | 'wide_leg' | 'boxy' | 'a_line' | 'structured' | 'draped';
export type VolumeType = 'low' | 'medium' | 'high';
export type GarmentLength = 'cropped' | 'short' | 'regular' | 'midi' | 'long' | 'maxi';
export type WaistRise = 'low' | 'mid' | 'high';
export type SleeveLength = 'sleeveless' | 'short' | 'three_quarter' | 'long';
export type PatternType =
  | 'solid'
  | 'striped'
  | 'checked'
  | 'floral'
  | 'geometric'
  | 'abstract'
  | 'animal_print'
  | 'camouflage'
  | 'textured'
  | 'other';
export type PatternScale = 'none' | 'small' | 'medium' | 'large';
export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter' | 'all_season';
export type WeatherCondition = 'hot' | 'warm' | 'mild' | 'cool' | 'cold' | 'rainy' | 'windy' | 'sunny' | 'humid';
export type Undertone = 'warm' | 'cool' | 'neutral';
export type ColorFamily =
  | 'black'
  | 'white'
  | 'grey'
  | 'beige'
  | 'brown'
  | 'blue'
  | 'navy'
  | 'green'
  | 'red'
  | 'burgundy'
  | 'pink'
  | 'orange'
  | 'yellow'
  | 'purple'
  | 'metallic';

export type PalettePreference =
  | 'neutral'
  | 'dark_neutrals'
  | 'light_neutrals'
  | 'earth_tones'
  | 'monochrome'
  | 'cool'
  | 'warm'
  | 'muted'
  | 'high_contrast'
  | 'pastel'
  | 'accent';

export type HarmonyKind =
  | 'monochromatic'
  | 'tonal'
  | 'analogous'
  | 'complementary'
  | 'split_complementary'
  | 'triadic'
  | 'neutral_with_accent'
  | 'neutral'
  | 'earth_tone'
  | 'high_contrast'
  | 'muted'
  | 'warm'
  | 'cool';

export interface DominantColor {
  name: string;
  hex: string;
  percentage: number;
  family: ColorFamily;
  isNeutral: boolean;
  undertone: Undertone;
  oklch: { l: number; c: number; h: number };
}

export interface WardrobeItem {
  id: string;
  ownerId: string;
  name: string;
  category: GarmentCategory;
  subcategory?: string;
  brand?: string;
  notes?: string;
  imageRef?: string;
  imageStorageKind?: 'indexeddb' | 'firebase_storage' | 'asset' | 'none';
  primaryColor: string;
  primaryHex: string;
  secondaryColors?: string[];
  secondaryHexes?: string[];
  formality: 1 | 2 | 3 | 4 | 5;
  styleTags?: StyleId[];
  occasions?: OccasionId[];
  fit: FitType;
  silhouette?: SilhouetteType;
  volume?: VolumeType;
  length?: GarmentLength;
  waistRise?: WaistRise;
  sleeveLength?: SleeveLength;
  neckline?: string;
  fabric?: string;
  texture?: string;
  pattern?: PatternType;
  patternScale?: PatternScale;
  seasons?: SeasonType[];
  weather?: WeatherCondition[];
  favorite: boolean;
  available: boolean;
  wearCount: number;
  lastWornAt?: string;
  userTags?: string[];
  rating?: 1 | 2 | 3 | 4 | 5;
  setId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface NormalizedItem extends WardrobeItem {
  slotRole: SlotRole;
  primaryProfile: DominantColor;
  dominantColors: DominantColor[];
  normalizedStyles: StyleId[];
  normalizedOccasions: OccasionId[];
  normalizedSilhouette: SilhouetteType;
  normalizedVolume: VolumeType;
  normalizedLength: GarmentLength;
  normalizedPattern: PatternType;
  normalizedPatternScale: PatternScale;
  normalizedFabric: string;
  normalizedTexture: string;
  normalizedSeasons: SeasonType[];
  normalizedWeather: WeatherCondition[];
  warmthLevel: number; // 0 (breezy) to 5 (heavy winter)
  shoeChunkiness?: VolumeType;
  isCleanSneaker: boolean;
  isDressShoe: boolean;
}

export interface ScoreBreakdown {
  colorHarmony: number;
  silhouette: number;
  occasion: number;
  formality: number;
  styleCoherence: number;
  patternTexture: number;
  weatherSeason: number;
  footwear: number;
  personalPreference: number;
}

export interface RejectionReason {
  code: string;
  message: string;
  severity: 'hard' | 'threshold';
}

export interface ValidationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface OutfitCandidate {
  id: string;
  templateId: string;
  items: NormalizedItem[];
  itemIds: string[];
  score: number;
  breakdown: ScoreBreakdown;
  harmonyKind: HarmonyKind;
  paletteHexes: string[];
  occasion: OccasionId;
  dressCode: DressCodeId;
  styleSummary: string;
  explanation: string;
  tradeOffs: string[];
  validationChecks: ValidationCheck[];
  suggestedMissingPieces?: string[];
  diversityScore?: number;
}

export interface RejectedCandidate {
  itemIds: string[];
  itemNames: string[];
  templateId: string;
  stage: 'hard_filter' | 'threshold';
  score?: number;
  reasons: RejectionReason[];
}

export interface GenerationRequest {
  prompt?: string;
  occasion: OccasionId;
  dressCode?: DressCodeId;
  formalityRange?: [number, number];
  styleTags?: StyleId[];
  preferredPalette?: PalettePreference[];
  preferredColors?: string[];
  excludedColors?: string[];
  weather?: WeatherCondition | null;
  temperatureC?: number | null;
  requiredItemIds?: string[];
  excludedItemIds?: string[];
  fitPreferences?: FitType[];
  useOnlyCloset?: boolean;
  includeMissingSuggestions?: boolean;
  limit?: number;
  minScore?: number;
  avoidRecentItemIds?: string[];
}

export interface FallbackSuggestion {
  title: string;
  reason: string;
  category?: GarmentCategory;
  relaxAction?: 'relax_color' | 'relax_weather' | 'relax_dress_code' | 'relax_exclusions' | 'lower_threshold';
  relaxLabel?: string;
}

export interface GenerationResult {
  request: GenerationRequest;
  outfits: OutfitCandidate[];
  rejected: RejectedCandidate[];
  totalEvaluated: number;
  totalPassedHard: number;
  totalAboveThreshold: number;
  fallbackSuggestions: FallbackSuggestion[];
  taxonomyVersion: string;
  minThreshold: number;
}

export interface AvatarConfig {
  id: string;
  ownerId: string;
  name: string;
  skinTone: string;
  faceShape: 'oval' | 'round' | 'square' | 'heart';
  hairstyle: 'short_crop' | 'buzz' | 'side_part' | 'curly' | 'afro' | 'bob' | 'long_wave' | 'bun' | 'braids' | 'slick_back';
  hairColor: string;
  eyeStyle: 'almond' | 'round' | 'soft' | 'defined';
  facialHair: 'none' | 'stubble' | 'trimmed_beard' | 'mustache';
  facialDetail: 'none' | 'freckles' | 'beauty_mark' | 'dimples';
  bodyFrame: 'slim' | 'balanced' | 'athletic' | 'broad' | 'curvy';
  heightProportion: 'petite' | 'average' | 'tall';
  glasses: 'none' | 'round_wire' | 'tortoise' | 'minimal_rect';
  earrings: boolean;
  updatedAt?: string;
}

export interface LearnedWeights {
  styles: Record<string, number>;
  palettes: Record<string, number>;
  fits: Record<string, number>;
  occasions: Record<string, number>;
}

export interface UserPreferences {
  ownerId: string;
  preferredStyles: StyleId[];
  preferredColors: string[];
  avoidedColors: string[];
  fitPreferences: FitType[];
  defaultWeather: WeatherCondition;
  temperatureUnit: 'C' | 'F';
  privacyLocalImagesOnly: boolean;
  learnedWeights: LearnedWeights;
  updatedAt?: string;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email?: string;
  onboardingComplete: boolean;
  storageNoticeDismissed?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SavedOutfit {
  id: string;
  ownerId: string;
  title: string;
  itemIds: string[];
  occasion: OccasionId;
  dressCode?: DressCodeId;
  score: number;
  styleSummary?: string;
  explanation?: string;
  notes?: string;
  rating?: 1 | 2 | 3 | 4 | 5;
  wearCount: number;
  lastWornAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OutfitHistoryEntry {
  id: string;
  ownerId: string;
  outfitId?: string;
  title: string;
  itemIds: string[];
  occasion: OccasionId;
  wornAt: string;
}

export interface OutfitFeedback {
  id: string;
  ownerId: string;
  action: 'like' | 'dislike' | 'save' | 'skip' | 'worn' | 'rate' | 'prefer_style' | 'avoid_style';
  itemIds?: string[];
  styleTags?: string[];
  palette?: string[];
  fits?: string[];
  occasion?: OccasionId;
  rating?: 1 | 2 | 3 | 4 | 5;
  createdAt: string;
}

export interface GarmentClassificationResult {
  name: string;
  category: GarmentCategory;
  subcategory: string;
  primaryColor: string;
  primaryHex: string;
  secondaryColors: string[];
  pattern: PatternType;
  fabric: string;
  texture: string;
  fit: FitType;
  formality: 1 | 2 | 3 | 4 | 5;
  styleTags: StyleId[];
  occasions: OccasionId[];
  confidence: {
    overall: number;
    category: number;
    color: number;
    fabric: number;
  };
  source: 'gemini' | 'manual_fallback';
  note?: string;
}
