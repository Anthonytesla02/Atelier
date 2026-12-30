import type {
  DressCodeId,
  FitType,
  GenerationRequest,
  OccasionId,
  PalettePreference,
  StyleId,
  WardrobeItem,
  WeatherCondition,
} from '../types/fashion';
import { COLOR_DICTIONARY, OCCASION_SPECS } from './taxonomy';

const VALID_OCCASIONS = new Set<string>(Object.keys(OCCASION_SPECS));
const VALID_DRESS_CODES = new Set<string>([
  'very_casual',
  'casual',
  'smart_casual',
  'business_casual',
  'business',
  'semi_formal',
  'formal',
  'activewear',
  'resort',
]);
const VALID_PALETTES = new Set<string>([
  'neutral',
  'dark_neutrals',
  'light_neutrals',
  'earth_tones',
  'monochrome',
  'cool',
  'warm',
  'muted',
  'high_contrast',
  'pastel',
  'accent',
]);
const VALID_WEATHER = new Set<string>(['hot', 'warm', 'mild', 'cool', 'cold', 'rainy', 'windy', 'sunny', 'humid']);

export function parsePromptDeterministically(
  rawPrompt: string,
  wardrobe: WardrobeItem[] = []
): Partial<GenerationRequest> {
  const p = rawPrompt.toLowerCase();
  const out: Partial<GenerationRequest> = { prompt: rawPrompt };

  // Occasion detection
  if (p.includes('beach')) out.occasion = 'beach';
  else if (p.includes('dinner date') || p.includes('date night') || p.includes('date')) out.occasion = 'date_night';
  else if (p.includes('dinner')) out.occasion = 'dinner';
  else if (p.includes('wedding')) out.occasion = 'wedding';
  else if (p.includes('church')) out.occasion = 'church';
  else if (p.includes('gym') || p.includes('workout')) out.occasion = 'gym';
  else if (p.includes('vacation') || p.includes('holiday') || p.includes('resort')) out.occasion = 'vacation';
  else if (p.includes('travel') || p.includes('airport') || p.includes('flight')) out.occasion = 'travel';
  else if (p.includes('office') || p.includes('work') || p.includes('meeting')) out.occasion = 'work';
  else if (p.includes('school') || p.includes('class') || p.includes('campus')) out.occasion = 'school';
  else if (p.includes('party') || p.includes('night out')) out.occasion = 'party';
  else if (p.includes('formal') || p.includes('gala') || p.includes('black tie')) out.occasion = 'formal_event';
  else if (p.includes('smart casual') || p.includes('smart-casual')) out.occasion = 'smart_casual';
  else if (p.includes('everyday')) out.occasion = 'everyday';
  else if (p.includes('casual')) out.occasion = 'casual';

  // Dress code
  if (p.includes('smart casual') || p.includes('smart-casual')) out.dressCode = 'smart_casual';
  else if (p.includes('business casual')) out.dressCode = 'business_casual';
  else if (p.includes('semi-formal') || p.includes('semi formal')) out.dressCode = 'semi_formal';
  else if (p.includes('too formal')) {
    out.dressCode = out.dressCode ?? 'smart_casual';
    out.formalityRange = [2, 4];
  } else if (p.includes('more formal') || p.includes('dressier') || p.includes('formal')) {
    out.formalityRange = [4, 5];
  } else if (p.includes('more casual') || p.includes('relaxed')) {
    out.formalityRange = [1, 3];
  }

  // Style tags
  const styles: StyleId[] = [];
  const styleChecks: [string, StyleId][] = [
    ['minimal', 'minimalist'],
    ['mature', 'mature'],
    ['sophisticat', 'sophisticated'],
    ['elegant', 'elegant'],
    ['classic', 'classic'],
    ['old money', 'old_money'],
    ['streetwear', 'streetwear'],
    ['sporty', 'sporty'],
    ['relaxed', 'relaxed'],
    ['comfortable', 'relaxed'],
    ['contemporary', 'contemporary'],
    ['modern', 'contemporary'],
    ['vintage', 'vintage'],
    ['preppy', 'preppy'],
    ['bohemian', 'bohemian'],
    ['boho', 'bohemian'],
    ['smart casual', 'smart_casual'],
    ['smart-casual', 'smart_casual'],
  ];
  for (const [needle, id] of styleChecks) {
    if (p.includes(needle) && !styles.includes(id)) styles.push(id);
  }
  if (styles.length > 0) out.styleTags = styles;

  // Palettes
  const palettes: PalettePreference[] = [];
  if (p.includes('dark neutral')) palettes.push('dark_neutrals');
  else if (p.includes('light neutral') || p.includes('lighter colour') || p.includes('lighter color') || p.includes('light color')) {
    palettes.push('light_neutrals');
  } else if (p.includes('neutral')) palettes.push('neutral');
  if (p.includes('earth')) palettes.push('earth_tones');
  if (p.includes('monochrom')) palettes.push('monochrome');
  if (p.includes('muted')) palettes.push('muted');
  if (palettes.length > 0) out.preferredPalette = palettes;

  // Excluded colors ("no flashy", "avoid red")
  const excludedColors: string[] = [];
  if (p.includes('no flashy') || p.includes('no neon') || p.includes('not flashy')) {
    excludedColors.push('neon');
  }
  for (const colorName of Object.keys(COLOR_DICTIONARY)) {
    if (p.includes(`no ${colorName}`) || p.includes(`avoid ${colorName}`) || p.includes(`without ${colorName}`)) {
      if (!excludedColors.includes(colorName)) excludedColors.push(colorName);
    }
  }
  if (excludedColors.length > 0) out.excludedColors = excludedColors;

  // Match wardrobe item mentions for avoid/exclude or required/keep/wear
  const excludedItemIds: string[] = [];
  const requiredItemIds: string[] = [];
  const familySynonyms: Record<string, string[]> = {
    red: ['red', 'crimson', 'scarlet'],
    navy: ['navy', 'dark blue', 'midnight blue'],
    white: ['white', 'off-white', 'cream', 'ivory'],
    black: ['black', 'obsidian'],
    grey: ['grey', 'gray', 'charcoal', 'slate'],
    beige: ['beige', 'sand', 'ecru', 'stone', 'khaki', 'oatmeal'],
    brown: ['brown', 'tan', 'camel', 'espresso', 'chocolate'],
    green: ['green', 'olive', 'sage', 'forest'],
    blue: ['blue', 'indigo', 'denim'],
  };

  for (const item of wardrobe) {
    const nm = item.name.toLowerCase();
    const catBase = item.category.replace(/_/g, ' ');
    const catSingular = catBase.endsWith('s') ? catBase.slice(0, -1) : catBase;
    const colorWords = new Set<string>([item.primaryColor.toLowerCase()]);
    for (const [, syns] of Object.entries(familySynonyms)) {
      if (syns.some((s) => item.primaryColor.toLowerCase().includes(s) || nm.includes(s))) {
        syns.forEach((s) => colorWords.add(s));
      }
    }
    const shortMatch = nm
      .split(/\s+/)
      .filter((w) => w.length >= 3)
      .slice(-2)
      .join(' ');

    const phrases = new Set<string>([nm]);
    if (shortMatch.length >= 5) phrases.add(shortMatch);
    for (const cw of colorWords) {
      phrases.add(`${cw} ${catBase}`);
      phrases.add(`${cw} ${catSingular}`);
    }

    let matchedPhrase: string | null = null;
    for (const ph of phrases) {
      if (p.includes(ph)) {
        matchedPhrase = ph;
        break;
      }
    }
    if (!matchedPhrase) continue;

    const isExcluded =
      p.includes(`avoid my ${matchedPhrase}`) ||
      p.includes(`avoid ${matchedPhrase}`) ||
      p.includes(`no ${matchedPhrase}`) ||
      p.includes(`skip my ${matchedPhrase}`) ||
      p.includes(`without my ${matchedPhrase}`) ||
      p.includes(`without ${matchedPhrase}`);
    const isRequired =
      p.includes(`wear my ${matchedPhrase}`) ||
      p.includes(`keep the ${matchedPhrase}`) ||
      p.includes(`keep my ${matchedPhrase}`) ||
      p.includes(`with my ${matchedPhrase}`) ||
      p.includes(`using my ${matchedPhrase}`);
    if (isExcluded) excludedItemIds.push(item.id);
    else if (isRequired) requiredItemIds.push(item.id);
  }
  if (excludedItemIds.length > 0) out.excludedItemIds = excludedItemIds;
  if (requiredItemIds.length > 0) out.requiredItemIds = requiredItemIds;

  // Weather
  if (p.includes('cold') || p.includes('winter') || p.includes('chilly')) out.weather = 'cold';
  else if (p.includes('cool') || p.includes('autumn') || p.includes('fall')) out.weather = 'cool';
  else if (p.includes('hot') || p.includes('heat') || p.includes('summer')) out.weather = 'hot';
  else if (p.includes('warm') || p.includes('sunny') || p.includes('beach')) out.weather = 'warm';
  else if (p.includes('rain')) out.weather = 'rainy';

  // Fit exclusions
  if (p.includes("don't like oversized") || p.includes('no oversized') || p.includes('not oversized')) {
    out.fitPreferences = ['fitted', 'regular', 'tailored'];
  }

  return out;
}

/**
 * Strictly validates and sanitizes AI-returned JSON constraints before they ever
 * reach the deterministic fashion matching engine.
 */
export function sanitizeAiConstraints(
  raw: unknown,
  wardrobe: WardrobeItem[],
  fallbackPrompt = ''
): Partial<GenerationRequest> {
  if (!raw || typeof raw !== 'object') {
    return parsePromptDeterministically(fallbackPrompt, wardrobe);
  }
  const obj = raw as Record<string, unknown>;
  const validItemIds = new Set(wardrobe.map((w) => w.id));
  const sanitized: Partial<GenerationRequest> = {};

  if (typeof obj.occasion === 'string' && VALID_OCCASIONS.has(obj.occasion)) {
    sanitized.occasion = obj.occasion as OccasionId;
  }
  if (typeof obj.dressCode === 'string' && VALID_DRESS_CODES.has(obj.dressCode)) {
    sanitized.dressCode = obj.dressCode as DressCodeId;
  }
  if (
    Array.isArray(obj.formalityRange) &&
    obj.formalityRange.length === 2 &&
    typeof obj.formalityRange[0] === 'number' &&
    typeof obj.formalityRange[1] === 'number'
  ) {
    const lo = Math.max(1, Math.min(5, Math.round(obj.formalityRange[0])));
    const hi = Math.max(lo, Math.min(5, Math.round(obj.formalityRange[1])));
    sanitized.formalityRange = [lo, hi];
  }
  if (Array.isArray(obj.styleTags)) {
    sanitized.styleTags = obj.styleTags
      .filter((s): s is string => typeof s === 'string')
      .slice(0, 6) as StyleId[];
  }
  if (Array.isArray(obj.preferredPalette)) {
    sanitized.preferredPalette = obj.preferredPalette
      .filter((s): s is string => typeof s === 'string' && VALID_PALETTES.has(s))
      .slice(0, 4) as PalettePreference[];
  }
  if (Array.isArray(obj.preferredColors)) {
    sanitized.preferredColors = obj.preferredColors
      .filter((s): s is string => typeof s === 'string' && s.length <= 32)
      .slice(0, 6);
  }
  if (Array.isArray(obj.excludedColors)) {
    sanitized.excludedColors = obj.excludedColors
      .filter((s): s is string => typeof s === 'string' && s.length <= 32)
      .slice(0, 8);
  }
  if (typeof obj.weather === 'string' && VALID_WEATHER.has(obj.weather)) {
    sanitized.weather = obj.weather as WeatherCondition;
  }
  if (typeof obj.temperatureC === 'number' && obj.temperatureC >= -30 && obj.temperatureC <= 55) {
    sanitized.temperatureC = Math.round(obj.temperatureC);
  }
  if (Array.isArray(obj.requiredItemIds)) {
    sanitized.requiredItemIds = obj.requiredItemIds.filter(
      (id): id is string => typeof id === 'string' && validItemIds.has(id)
    );
  }
  if (Array.isArray(obj.excludedItemIds)) {
    sanitized.excludedItemIds = obj.excludedItemIds.filter(
      (id): id is string => typeof id === 'string' && validItemIds.has(id)
    );
  }
  if (Array.isArray(obj.fitPreferences)) {
    sanitized.fitPreferences = obj.fitPreferences
      .filter((s): s is string => typeof s === 'string')
      .slice(0, 4) as FitType[];
  }
  if (typeof obj.useOnlyCloset === 'boolean') {
    sanitized.useOnlyCloset = obj.useOnlyCloset;
  }

  return sanitized;
}

export function validateUploadFile(file: { type: string; size: number }): { valid: boolean; error?: string } {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    return { valid: false, error: 'Only JPEG, PNG, or WebP images are supported.' };
  }
  const maxBytes = 8 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, error: 'Image must be smaller than 8 MB.' };
  }
  return { valid: true };
}
