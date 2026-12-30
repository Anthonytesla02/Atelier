import type {
  ColorFamily,
  DominantColor,
  HarmonyKind,
  NormalizedItem,
  PalettePreference,
  Undertone,
} from '../types/fashion';
import { COLOR_DICTIONARY } from './taxonomy';

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 128, g: 128, b: 128 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/**
 * Converts sRGB hex to OKLCH (perceptually uniform color space).
 * l in [0, 1], c in [0, ~0.37], h in [0, 360).
 */
export function hexToOklch(hex: string): { l: number; c: number; h: number } {
  const { r, g, b } = hexToRgb(hex);
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l_ = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m_ = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s_ = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const l3 = Math.cbrt(l_);
  const m3 = Math.cbrt(m_);
  const s3 = Math.cbrt(s_);

  const L = 0.2104542553 * l3 + 0.793617785 * m3 - 0.0040720468 * s3;
  const a = 1.9779984951 * l3 - 2.428592205 * m3 + 0.4505937099 * s3;
  const bb = 0.0259040371 * l3 + 0.7827717662 * m3 - 0.808675766 * s3;

  const C = Math.hypot(a, bb);
  let h = (Math.atan2(bb, a) * 180) / Math.PI;
  if (h < 0) h += 360;

  return {
    l: Math.max(0, Math.min(1, L)),
    c: Math.max(0, C),
    h: Number.isFinite(h) ? h : 0,
  };
}

export function hueDistance(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function perceptualDistance(
  c1: { l: number; c: number; h: number },
  c2: { l: number; c: number; h: number }
): number {
  const rad1 = (c1.h * Math.PI) / 180;
  const rad2 = (c2.h * Math.PI) / 180;
  const a1 = c1.c * Math.cos(rad1);
  const b1 = c1.c * Math.sin(rad1);
  const a2 = c2.c * Math.cos(rad2);
  const b2 = c2.c * Math.sin(rad2);
  return Math.hypot(c1.l - c2.l, a1 - a2, b1 - b2);
}

export function inferUndertone(oklch: { l: number; c: number; h: number }): Undertone {
  if (oklch.c < 0.025) return 'neutral';
  if (oklch.h >= 20 && oklch.h <= 125) return 'warm';
  if (oklch.h >= 165 && oklch.h <= 315) return 'cool';
  return 'neutral';
}

export function inferColorFamily(oklch: { l: number; c: number; h: number }): ColorFamily {
  if (oklch.l < 0.23 && oklch.c < 0.04) return 'black';
  if (oklch.l > 0.91 && oklch.c < 0.04) return 'white';
  if (oklch.c < 0.03) return 'grey';
  if (oklch.c < 0.065 && oklch.h >= 40 && oklch.h <= 105 && oklch.l > 0.55) return 'beige';
  if (oklch.h >= 15 && oklch.h < 65 && oklch.l < 0.58) return 'brown';
  if (oklch.h >= 230 && oklch.h <= 280 && oklch.l < 0.36) return 'navy';
  if (oklch.h >= 210 && oklch.h < 285) return 'blue';
  if (oklch.h >= 115 && oklch.h < 210) return 'green';
  if (oklch.h >= 340 || oklch.h < 22) {
    if (oklch.l < 0.42) return 'burgundy';
    if (oklch.l > 0.72) return 'pink';
    return 'red';
  }
  if (oklch.h >= 22 && oklch.h < 70) return 'orange';
  if (oklch.h >= 70 && oklch.h < 115) return 'yellow';
  if (oklch.h >= 285 && oklch.h < 340) return oklch.l > 0.7 ? 'pink' : 'purple';
  return 'grey';
}

export function isNeutralOklch(oklch: { l: number; c: number; h: number }, family: ColorFamily): boolean {
  if (['black', 'white', 'grey', 'beige', 'navy', 'metallic'].includes(family)) return true;
  if (family === 'brown' && oklch.c < 0.085) return true;
  if (family === 'green' && oklch.c < 0.055 && oklch.l < 0.58) return true; // muted olive
  return oklch.c < 0.035;
}

export function buildDominantColor(
  rawName: string,
  rawHex?: string,
  percentage = 100
): DominantColor {
  const key = rawName.trim().toLowerCase();
  const dict = COLOR_DICTIONARY[key];
  const hex =
    rawHex && /^#[0-9a-fA-F]{6}$/.test(rawHex)
      ? rawHex.toUpperCase()
      : dict?.hex ?? '#8A8B8E';
  const oklch = hexToOklch(hex);
  const family = dict?.family ?? inferColorFamily(oklch);
  const isNeutral = dict?.isNeutral ?? isNeutralOklch(oklch, family);
  const undertone = dict?.undertone ?? inferUndertone(oklch);

  return {
    name: rawName.trim() || dict?.name || 'Grey',
    hex,
    percentage,
    family,
    isNeutral,
    undertone,
    oklch,
  };
}

export function resolveColorNameToFamily(name: string): ColorFamily | null {
  const key = name.trim().toLowerCase();
  if (COLOR_DICTIONARY[key]) return COLOR_DICTIONARY[key].family;
  for (const [k, v] of Object.entries(COLOR_DICTIONARY)) {
    if (key.includes(k) || k.includes(key)) return v.family;
  }
  return null;
}

export interface ColorHarmonyEvaluation {
  score: number;
  kind: HarmonyKind;
  detail: string;
  contrastRange: number;
  paletteHexes: string[];
  matchesPreferredPalette: boolean;
}

export function evaluateColorHarmony(
  items: NormalizedItem[],
  preferredPalettes: PalettePreference[] = [],
  preferredColors: string[] = []
): ColorHarmonyEvaluation {
  if (items.length === 0) {
    return {
      score: 0,
      kind: 'neutral',
      detail: 'No garments to evaluate.',
      contrastRange: 0,
      paletteHexes: [],
      matchesPreferredPalette: false,
    };
  }

  // Weight core garments (non-accessories) higher for harmony assessment
  const coreItems = items.filter((i) => i.slotRole !== 'accessory');
  const activeItems = coreItems.length >= 2 ? coreItems : items;
  const allColors: DominantColor[] = [];
  for (const item of activeItems) {
    for (const c of item.dominantColors) {
      allColors.push(c);
    }
  }

  const primaries = activeItems.map((i) => i.primaryProfile);
  const neutrals = primaries.filter((c) => c.isNeutral);
  const accents = primaries.filter((c) => !c.isNeutral);
  const highSatAccents = accents.filter((c) => c.oklch.c > 0.14);

  const lightnesses = primaries.map((c) => c.oklch.l);
  const contrastRange = Math.max(...lightnesses) - Math.min(...lightnesses);
  const avgChroma = primaries.reduce((acc, c) => acc + c.oklch.c, 0) / primaries.length;

  const isEarth = (c: DominantColor) =>
    ['beige', 'brown'].includes(c.family) ||
    (c.family === 'green' && c.oklch.c < 0.085) ||
    (c.family === 'orange' && c.oklch.l < 0.65 && c.oklch.c < 0.14) ||
    c.family === 'white' ||
    c.family === 'black';
  const earthRatio = primaries.filter(isEarth).length / primaries.length;

  // Check if a plain garment echoes a secondary color from a patterned garment
  let patternPickupBonus = 0;
  const patterned = activeItems.filter((i) => i.normalizedPattern !== 'solid' && i.dominantColors.length > 1);
  const solids = activeItems.filter((i) => i.normalizedPattern === 'solid');
  for (const p of patterned) {
    for (const sec of p.dominantColors.slice(1)) {
      for (const s of solids) {
        if (perceptualDistance(sec.oklch, s.primaryProfile.oklch) < 0.14 || sec.family === s.primaryProfile.family) {
          patternPickupBonus = 8;
        }
      }
    }
  }

  let score = 80;
  let kind: HarmonyKind = 'neutral';
  let detail = 'Cohesive neutral pairing.';

  if (accents.length === 0) {
    // Pure neutral outfit
    const maxHueDist = primaries.reduce((max, a, idx) => {
      for (let j = idx + 1; j < primaries.length; j++) {
        max = Math.max(max, perceptualDistance(a.oklch, primaries[j].oklch));
      }
      return max;
    }, 0);

    if (maxHueDist < 0.16 && contrastRange < 0.18) {
      kind = 'monochromatic';
      score = 86;
      detail = 'Monochromatic neutral silhouette with quiet tonal continuity.';
    } else if (earthRatio >= 0.8 && primaries.some((c) => c.family === 'beige' || c.family === 'brown' || c.family === 'green')) {
      kind = 'earth_tone';
      score = contrastRange >= 0.18 ? 92 : 88;
      detail = 'Grounded earth-tone palette with soft tonal depth.';
    } else if (contrastRange >= 0.42) {
      kind = 'high_contrast';
      score = 93;
      detail = 'Crisp high-contrast neutral pairing with clear visual hierarchy.';
    } else {
      kind = 'neutral';
      score = 90;
      detail = 'Refined neutral combination that reads calm and intentional.';
    }

    // Subtle nuance for black + warm brown (contextual, NOT rejected)
    const hasBlack = primaries.some((c) => c.family === 'black');
    const hasWarmBrown = primaries.some((c) => c.family === 'brown' && c.oklch.c > 0.05);
    if (hasBlack && hasWarmBrown) {
      score = Math.max(76, score - 5);
      detail = 'Intentional black and brown pairing balanced by clean contrast.';
    }
  } else if (accents.length === 1) {
    kind = 'neutral_with_accent';
    score = neutrals.length >= 1 ? 92 : 84;
    if (contrastRange < 0.15) score -= 6;
    detail = `Neutral foundation anchoring a single ${accents[0].name.toLowerCase()} accent.`;
  } else {
    // 2+ non-neutral accents — evaluate hue wheel relationships in OKLCH
    const pairScores: number[] = [];
    let detectedKind: HarmonyKind = 'muted';

    for (let i = 0; i < accents.length; i++) {
      for (let j = i + 1; j < accents.length; j++) {
        const a = accents[i];
        const b = accents[j];
        const dh = hueDistance(a.oklch.h, b.oklch.h);
        const dl = Math.abs(a.oklch.l - b.oklch.l);
        const bothVerySaturated = a.oklch.c > 0.16 && b.oklch.c > 0.16;

        if (dh <= 18) {
          detectedKind = dl > 0.16 ? 'tonal' : 'monochromatic';
          pairScores.push(dl > 0.14 ? 91 : 82);
        } else if (dh <= 45) {
          detectedKind = 'analogous';
          pairScores.push(bothVerySaturated ? 78 : 89);
        } else if (dh >= 155 && dh <= 205) {
          detectedKind = 'complementary';
          pairScores.push(bothVerySaturated ? 72 : 90);
        } else if (dh >= 135 && dh < 155) {
          detectedKind = 'split_complementary';
          pairScores.push(bothVerySaturated ? 70 : 85);
        } else if (dh >= 105 && dh <= 135) {
          detectedKind = 'triadic';
          pairScores.push(bothVerySaturated ? 52 : 76);
        } else if (dh >= 50 && dh < 105) {
          // Clashing intermediate hues if high saturation (e.g. neon green + bright orange)
          pairScores.push(bothVerySaturated ? 34 : 62);
        } else {
          pairScores.push(bothVerySaturated ? 38 : 66);
        }
      }
    }

    const avgPair = pairScores.reduce((s, v) => s + v, 0) / pairScores.length;
    kind = detectedKind;
    score = avgPair;

    if (highSatAccents.length >= 3) {
      score -= 18;
      detail = 'Multiple high-saturation colours compete for attention.';
    } else if (avgChroma < 0.095 && earthRatio >= 0.5) {
      kind = 'earth_tone';
      score = Math.max(score, 85);
      detail = 'Muted earth-toned harmony with soft natural warmth.';
    } else if (avgChroma < 0.09) {
      kind = 'muted';
      score = Math.max(score, 82);
      detail = 'Restrained muted palette that blends effortlessly.';
    } else if (kind === 'complementary') {
      detail = 'Balanced complementary contrast that creates deliberate energy.';
    } else if (kind === 'analogous') {
      detail = 'Analogous colour flow that feels cohesive and modern.';
    } else if (kind === 'triadic') {
      detail = 'Triadic accent mix softened by neutral grounding.';
    } else if (kind === 'tonal' || kind === 'monochromatic') {
      detail = 'Layered tonal depth within the same colour family.';
    } else {
      detail = score >= 68 ? 'Eclectic colour pairing softened by shade contrast.' : 'Competing accent hues create visual friction.';
    }
  }

  // Undertone clash penalty only when strong warm & cool saturated items fight
  const warmStrong = accents.filter((c) => c.undertone === 'warm' && c.oklch.c > 0.14).length;
  const coolStrong = accents.filter((c) => c.undertone === 'cool' && c.oklch.c > 0.14).length;
  if (warmStrong > 0 && coolStrong > 0 && kind !== 'complementary') {
    score -= 8;
  }

  score += patternPickupBonus;
  if (patternPickupBonus > 0) {
    detail += ' Solid piece echoes the secondary tone of the pattern.';
  }

  // Evaluate preferred palette alignment
  let matchesPreferredPalette = false;
  if (preferredPalettes.length > 0) {
    const avgL = primaries.reduce((s, c) => s + c.oklch.l, 0) / primaries.length;
    const warmCount = primaries.filter((c) => c.undertone === 'warm').length;
    const coolCount = primaries.filter((c) => c.undertone === 'cool').length;

    for (const pref of preferredPalettes) {
      if (pref === 'neutral' && accents.length <= 1) matchesPreferredPalette = true;
      if (pref === 'dark_neutrals' && accents.length === 0 && avgL < 0.48) matchesPreferredPalette = true;
      if (pref === 'light_neutrals' && accents.length <= 1 && avgL > 0.62) matchesPreferredPalette = true;
      if (pref === 'earth_tones' && earthRatio >= 0.75) matchesPreferredPalette = true;
      if (pref === 'monochrome' && (kind === 'monochromatic' || kind === 'tonal')) matchesPreferredPalette = true;
      if (pref === 'muted' && avgChroma < 0.09) matchesPreferredPalette = true;
      if (pref === 'high_contrast' && contrastRange >= 0.4) matchesPreferredPalette = true;
      if (pref === 'warm' && warmCount >= coolCount && warmCount > 0) matchesPreferredPalette = true;
      if (pref === 'cool' && coolCount >= warmCount && coolCount > 0) matchesPreferredPalette = true;
      if (pref === 'pastel' && avgL > 0.72 && avgChroma > 0.03 && avgChroma < 0.12) matchesPreferredPalette = true;
      if (pref === 'accent' && accents.length >= 1) matchesPreferredPalette = true;
    }

    if (matchesPreferredPalette) {
      score += 5;
    } else if (preferredPalettes.includes('dark_neutrals') && avgL > 0.7) {
      score -= 12;
    } else if (preferredPalettes.includes('light_neutrals') && avgL < 0.35) {
      score -= 12;
    } else if (preferredPalettes.includes('neutral') && highSatAccents.length >= 2) {
      score -= 16;
    }
  }

  if (preferredColors.length > 0) {
    const preferredFamilies = preferredColors.map((c) => resolveColorNameToFamily(c)).filter(Boolean);
    const hasMatch = allColors.some((c) => preferredFamilies.includes(c.family));
    if (hasMatch) {
      score += 4;
      matchesPreferredPalette = true;
    }
  }

  const uniqueHexes = Array.from(new Set(primaries.map((c) => c.hex))).slice(0, 5);

  return {
    score: Math.round(Math.max(0, Math.min(100, score))),
    kind,
    detail,
    contrastRange,
    paletteHexes: uniqueHexes,
    matchesPreferredPalette,
  };
}
