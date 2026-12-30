import type {
  FitType,
  GenerationRequest,
  LearnedWeights,
  NormalizedItem,
  ScoreBreakdown,
} from '../types/fashion';
import { evaluateColorHarmony, type ColorHarmonyEvaluation } from './color';
import {
  DRESS_CODE_RANGE,
  getStylePairScore,
  OCCASION_SPECS,
  SCORING_WEIGHTS,
} from './taxonomy';

export interface SilhouetteEvaluation {
  score: number;
  detail: string;
}

export function evaluateSilhouette(
  items: NormalizedItem[],
  fitPrefs: FitType[] = []
): SilhouetteEvaluation {
  const top = items.find((i) => i.slotRole === 'top');
  const bottom = items.find((i) => i.slotRole === 'bottom');
  const onePiece = items.find((i) => i.slotRole === 'one_piece');
  const outer = items.find((i) => i.slotRole === 'outerwear');
  const shoes = items.find((i) => i.slotRole === 'shoes');

  let score = 82;
  const notes: string[] = [];

  if (top && bottom) {
    const tv = top.normalizedVolume;
    const bv = bottom.normalizedVolume;

    if (tv === 'high' && bv === 'low') {
      score = 94;
      notes.push('Oversized upper volume balances streamlined bottoms cleanly.');
    } else if (tv === 'low' && bv === 'high') {
      score = 94;
      notes.push('Fitted top offsets wide-leg lower volume for crisp proportion.');
    } else if (tv === 'medium' && bv === 'medium') {
      score = 88;
      notes.push('Balanced straight-line silhouette throughout.');
    } else if ((tv === 'medium' && bv === 'high') || (tv === 'high' && bv === 'medium')) {
      score = fitPrefs.includes('relaxed') || fitPrefs.includes('oversized') ? 88 : 80;
      notes.push('Relaxed, modern proportion with easy drape.');
    } else if (tv === 'high' && bv === 'high') {
      // Penalize unless user specifically prefers oversized silhouette
      score = fitPrefs.includes('oversized') ? 76 : 58;
      notes.push('Double high-volume pieces risk looking heavy without deliberate cropping.');
    } else if (tv === 'low' && bv === 'low') {
      score = fitPrefs.includes('fitted') || fitPrefs.includes('slim') ? 88 : 78;
      notes.push('Sharp, close-cut silhouette.');
    } else {
      score = 86;
      notes.push('Clean proportional pairing between top and bottom.');
    }

    // Cropped/regular top with high-waist wide leg
    if (bottom.normalizedSilhouette === 'wide_leg' && top.normalizedLength === 'cropped') {
      score += 5;
      notes.push('Cropped length defines the waist above wide-leg trousers.');
    }
    if (bottom.normalizedSilhouette === 'wide_leg' && top.normalizedLength === 'long') {
      score -= 10;
      notes.push('Long top may flatten the drape of wide-leg bottoms.');
    }
  } else if (onePiece) {
    score = 90;
    notes.push('Continuous one-piece line maintains effortless vertical proportion.');
    if (outer && outer.normalizedLength === 'cropped' && onePiece.normalizedLength === 'maxi') {
      score += 4;
    }
  }

  // Outerwear layering balance
  if (outer) {
    const baseVol = top?.normalizedVolume ?? onePiece?.normalizedVolume ?? 'medium';
    if (outer.normalizedVolume === 'high' && baseVol === 'high') {
      score -= 10;
      notes.push('Bulky outerwear over a boxy base adds visual weight.');
    } else if (outer.normalizedSilhouette === 'structured' && baseVol !== 'high') {
      score += 4;
      notes.push('Structured outer layer frames the silhouette.');
    }
  }

  // Shoe volume vs trouser width
  if (bottom && shoes) {
    if (bottom.normalizedSilhouette === 'wide_leg' && shoes.shoeChunkiness === 'low' && shoes.category === 'sandals') {
      score -= 4;
    } else if (bottom.normalizedSilhouette === 'wide_leg' && (shoes.shoeChunkiness === 'medium' || shoes.shoeChunkiness === 'high' || shoes.isDressShoe)) {
      score += 3;
    } else if (bottom.normalizedSilhouette === 'streamlined' && shoes.shoeChunkiness === 'high') {
      score -= 5;
    }
  }

  // User fit preference alignment
  if (fitPrefs.length > 0) {
    const matchCount = items.filter(
      (i) => i.slotRole !== 'accessory' && fitPrefs.includes(i.fit)
    ).length;
    if (matchCount > 0) score += Math.min(6, matchCount * 2);
  }

  return {
    score: Math.round(Math.max(0, Math.min(100, score))),
    detail: notes[0] ?? 'Balanced garment proportions.',
  };
}

export function evaluateFormality(
  items: NormalizedItem[],
  request: GenerationRequest
): { score: number; detail: string } {
  const core = items.filter((i) => i.slotRole !== 'accessory');
  if (core.length === 0) return { score: 0, detail: 'No core garments.' };

  const spec = OCCASION_SPECS[request.occasion];
  const dressCode = request.dressCode ?? spec.defaultDressCode;
  const [minF, maxF] = request.formalityRange ?? DRESS_CODE_RANGE[dressCode];
  const targetMid = (minF + maxF) / 2;

  const scores = core.map((i) => i.formality);
  const spread = Math.max(...scores) - Math.min(...scores);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;

  let score = 95;

  // Distance from requested formality band
  for (const i of core) {
    if (i.formality < minF) {
      const intentionalSneaker = i.isCleanSneaker && spec.allowCleanSneakers && dressCode !== 'formal';
      score -= intentionalSneaker ? 4 : (minF - i.formality) * 14;
    } else if (i.formality > maxF) {
      score -= (i.formality - maxF) * 12;
    }
  }

  // Collective spread check (not naive averaging!)
  if (spread >= 3) {
    const hasCleanSneakerBridge =
      core.some((i) => i.isCleanSneaker) &&
      spec.allowCleanSneakers &&
      Math.max(...scores) <= 4;
    score -= hasCleanSneakerBridge ? 8 : 26;
  } else if (spread === 2) {
    const deliberateSmartContrast =
      ['smart_casual', 'dinner', 'date_night', 'work', 'party'].includes(request.occasion) &&
      core.some((i) => i.isCleanSneaker || i.category === 't_shirts' || i.category === 'knitwear');
    score -= deliberateSmartContrast ? 4 : 10;
  }

  // Gentle bonus for hitting midpoint of requested formality
  score += Math.max(0, 4 - Math.abs(avg - targetMid) * 3);

  const clamped = Math.round(Math.max(0, Math.min(100, score)));
  const detail =
    spread <= 1
      ? `Consistent formality across every piece (${avg.toFixed(1)}/5).`
      : spread === 2
      ? `Intentional high-low tension across pieces (spread ${spread} levels).`
      : `Noticeable formality gap between garments (spread ${spread} levels).`;

  return { score: clamped, detail };
}

export function evaluateOccasion(
  items: NormalizedItem[],
  request: GenerationRequest
): { score: number; detail: string } {
  const core = items.filter((i) => i.slotRole !== 'accessory');
  if (core.length === 0) return { score: 0, detail: 'No garments.' };

  const spec = OCCASION_SPECS[request.occasion];
  let matched = 0;
  for (const item of core) {
    if (item.normalizedOccasions.includes(request.occasion)) {
      matched += 1;
    } else if (
      (request.occasion === 'dinner' && item.normalizedOccasions.includes('date_night')) ||
      (request.occasion === 'date_night' && item.normalizedOccasions.includes('dinner')) ||
      (request.occasion === 'smart_casual' && item.normalizedOccasions.includes('dinner')) ||
      (request.occasion === 'vacation' && item.normalizedOccasions.includes('beach'))
    ) {
      matched += 0.8;
    }
  }

  let score = 55 + (matched / core.length) * 40;

  // Contextual boosts
  if (request.occasion === 'beach') {
    const breezy = core.filter(
      (i) => i.normalizedFabric.includes('linen') || i.category === 'sandals' || i.category === 'shorts' || i.primaryProfile.oklch.l > 0.65
    ).length;
    score += breezy * 3;
  }
  if (request.occasion === 'dinner' || request.occasion === 'date_night') {
    const polished = core.filter((i) => i.isDressShoe || i.category === 'jackets' || i.category === 'knitwear' || i.category === 'dresses').length;
    score += polished * 2.5;
  }

  return {
    score: Math.round(Math.max(0, Math.min(100, score))),
    detail: matched === core.length ? `Every core piece suits ${spec.label.toLowerCase()}.` : `Mostly aligned with ${spec.label.toLowerCase()} expectations.`,
  };
}

export function evaluateStyleCoherence(
  items: NormalizedItem[],
  request: GenerationRequest
): { score: number; detail: string } {
  const core = items.filter((i) => i.slotRole !== 'accessory');
  if (core.length < 2) return { score: 85, detail: 'Unified single-piece styling.' };

  let total = 0;
  let pairs = 0;
  for (let i = 0; i < core.length; i++) {
    for (let j = i + 1; j < core.length; j++) {
      let bestPair = 50;
      for (const sa of core[i].normalizedStyles) {
        for (const sb of core[j].normalizedStyles) {
          bestPair = Math.max(bestPair, getStylePairScore(sa, sb));
        }
      }
      total += bestPair;
      pairs += 1;
    }
  }

  let score = pairs > 0 ? total / pairs : 80;

  // Alignment with requested style tags
  if (request.styleTags && request.styleTags.length > 0) {
    let reqMatchSum = 0;
    for (const item of core) {
      let best = 45;
      for (const wanted of request.styleTags) {
        for (const has of item.normalizedStyles) {
          best = Math.max(best, getStylePairScore(wanted, has));
        }
      }
      reqMatchSum += best;
    }
    const reqAvg = reqMatchSum / core.length;
    score = score * 0.55 + reqAvg * 0.45;
  }

  return {
    score: Math.round(Math.max(0, Math.min(100, score))),
    detail: score >= 85 ? 'Cohesive aesthetic direction across garments.' : score >= 70 ? 'Deliberate mixed-style balance.' : 'Slightly fragmented style direction.',
  };
}

export function evaluatePatternAndTexture(items: NormalizedItem[]): { score: number; detail: string } {
  const core = items.filter((i) => i.slotRole !== 'accessory');
  const patterned = core.filter((i) => i.normalizedPattern !== 'solid' && i.normalizedPattern !== 'textured');
  let score = 88;
  let detail = 'Clean visual hierarchy across fabrics and surfaces.';

  if (patterned.length === 0) {
    // Reward tactile fabric contrast (e.g., knitwear + wool/denim/leather)
    const textures = new Set(core.map((i) => i.normalizedTexture));
    const fabrics = new Set(core.map((i) => i.normalizedFabric));
    if (textures.size >= 2 || fabrics.size >= 3) {
      score = 93;
      detail = 'Varied fabric textures add quiet depth without competing patterns.';
    }
  } else if (patterned.length === 1) {
    score = 92;
    detail = `Single ${patterned[0].normalizedPattern.replace('_', ' ')} statement anchored by solid pieces.`;
  } else if (patterned.length === 2) {
    const [a, b] = patterned;
    const diffScale = a.normalizedPatternScale !== b.normalizedPatternScale;
    const sameFamily = a.primaryProfile.family === b.primaryProfile.family || a.primaryProfile.isNeutral || b.primaryProfile.isNeutral;
    if (diffScale && sameFamily) {
      score = 80;
      detail = 'Controlled two-pattern mix balanced by scale and palette.';
    } else {
      score = 54;
      detail = 'Two competing patterns reduce visual clarity.';
    }
  } else {
    score = 35;
    detail = 'Too many competing patterns create visual clutter.';
  }

  return { score: Math.round(Math.max(0, Math.min(100, score))), detail };
}

export function evaluateWeatherAndSeason(
  items: NormalizedItem[],
  request: GenerationRequest
): { score: number; detail: string } {
  const core = items.filter((i) => i.slotRole !== 'accessory');
  if (core.length === 0) return { score: 80, detail: 'No garments.' };

  const totalWarmth = core.reduce((sum, i) => sum + i.warmthLevel, 0);
  const avgWarmth = totalWarmth / core.length;

  let targetWarmth = 1.8;
  let weatherLabel = 'mild';
  if (request.weather === 'hot' || (typeof request.temperatureC === 'number' && request.temperatureC >= 27)) {
    targetWarmth = 0.8;
    weatherLabel = 'hot';
  } else if (request.weather === 'warm' || (typeof request.temperatureC === 'number' && request.temperatureC >= 21)) {
    targetWarmth = 1.3;
    weatherLabel = 'warm';
  } else if (request.weather === 'cool' || (typeof request.temperatureC === 'number' && request.temperatureC >= 11 && request.temperatureC < 18)) {
    targetWarmth = 2.4;
    weatherLabel = 'cool';
  } else if (request.weather === 'cold' || (typeof request.temperatureC === 'number' && request.temperatureC <= 10)) {
    targetWarmth = 3.2;
    weatherLabel = 'cold';
  } else if (request.weather === 'rainy' || request.weather === 'windy') {
    targetWarmth = 2.5;
    weatherLabel = request.weather;
  }

  const diff = Math.abs(avgWarmth - targetWarmth);
  let score = 96 - diff * 18;

  if (request.weather === 'rainy') {
    const hasOuter = items.some((i) => i.slotRole === 'outerwear');
    const hasSandals = items.some((i) => i.category === 'sandals');
    if (hasOuter) score += 6;
    if (hasSandals) score -= 22;
  }

  return {
    score: Math.round(Math.max(0, Math.min(100, score))),
    detail: `Thermal weight suits ${weatherLabel} conditions.`,
  };
}

export function evaluateFootwearCompatibility(
  items: NormalizedItem[],
  request: GenerationRequest
): { score: number; detail: string } {
  const shoe = items.find((i) => i.slotRole === 'shoes');
  const bottom = items.find((i) => i.slotRole === 'bottom');
  const onePiece = items.find((i) => i.slotRole === 'one_piece');
  if (!shoe) return { score: 0, detail: 'Missing footwear.' };

  let score = 84;
  let detail = `${shoe.name} anchors the look cleanly.`;

  const anchor = onePiece ?? bottom;
  if (anchor) {
    const gap = Math.abs(shoe.formality - anchor.formality);
    if (gap === 0) {
      score = 96;
      detail = `${shoe.name} matches the formality of the look exactly.`;
    } else if (gap === 1) {
      score = 90;
    } else if (gap === 2 && shoe.isCleanSneaker && ['smart_casual', 'dinner', 'work', 'casual', 'date_night'].includes(request.occasion)) {
      score = 84;
      detail = `Clean leather sneakers soften the tailored line intentionally.`;
    } else if (gap >= 2) {
      score = 62;
      detail = `${shoe.name} sits slightly out of step with the garment formality.`;
    }
  }

  if (request.occasion === 'beach' && (shoe.category === 'sandals' || shoe.isCleanSneaker)) score = Math.max(score, 94);
  if (['formal_event', 'wedding'].includes(request.occasion) && shoe.isDressShoe) score = Math.max(score, 96);

  return { score: Math.round(Math.max(0, Math.min(100, score))), detail };
}

export function evaluatePersonalPreferences(
  items: NormalizedItem[],
  learned?: LearnedWeights,
  avoidRecentIds: string[] = []
): { score: number; detail: string } {
  let score = 76;
  const favCount = items.filter((i) => i.favorite).length;
  score += Math.min(10, favCount * 5);

  if (learned) {
    let delta = 0;
    for (const item of items) {
      for (const s of item.normalizedStyles) {
        delta += (learned.styles[s] ?? 0) * 1.5;
      }
      const fam = item.primaryProfile.isNeutral ? 'neutral' : item.primaryProfile.family;
      delta += (learned.palettes[fam] ?? 0) * 1.2;
      delta += (learned.fits[item.fit] ?? 0) * 1.2;
    }
    score += Math.max(-20, Math.min(18, delta));
  }

  if (avoidRecentIds.length > 0) {
    const recentSet = new Set(avoidRecentIds);
    const overlap = items.filter((i) => recentSet.has(i.id) && i.slotRole !== 'shoes').length;
    score -= overlap * 5;
  }

  return {
    score: Math.round(Math.max(0, Math.min(100, score))),
    detail: favCount > 0 ? 'Incorporates wardrobe favourites.' : 'Balanced with your style profile.',
  };
}

export function computeWeightedScore(breakdown: ScoreBreakdown): number {
  const total =
    (breakdown.colorHarmony * SCORING_WEIGHTS.colorHarmony +
      breakdown.silhouette * SCORING_WEIGHTS.silhouette +
      breakdown.occasion * SCORING_WEIGHTS.occasion +
      breakdown.formality * SCORING_WEIGHTS.formality +
      breakdown.styleCoherence * SCORING_WEIGHTS.styleCoherence +
      breakdown.patternTexture * SCORING_WEIGHTS.patternTexture +
      breakdown.weatherSeason * SCORING_WEIGHTS.weatherSeason +
      breakdown.footwear * SCORING_WEIGHTS.footwear +
      breakdown.personalPreference * SCORING_WEIGHTS.personalPreference) /
    100;
  return Math.round(Math.max(0, Math.min(100, total)));
}

export interface FullScoreEvaluation {
  score: number;
  breakdown: ScoreBreakdown;
  colorEval: ColorHarmonyEvaluation;
  silhouetteDetail: string;
  formalityDetail: string;
  occasionDetail: string;
  styleDetail: string;
  patternDetail: string;
  weatherDetail: string;
  footwearDetail: string;
  personalDetail: string;
}

export function evaluateOutfitScore(
  items: NormalizedItem[],
  request: GenerationRequest,
  learned?: LearnedWeights
): FullScoreEvaluation {
  const colorEval = evaluateColorHarmony(
    items,
    request.preferredPalette,
    request.preferredColors
  );
  const silhouetteEval = evaluateSilhouette(items, request.fitPreferences);
  const occasionEval = evaluateOccasion(items, request);
  const formalityEval = evaluateFormality(items, request);
  const styleEval = evaluateStyleCoherence(items, request);
  const patternEval = evaluatePatternAndTexture(items);
  const weatherEval = evaluateWeatherAndSeason(items, request);
  const footwearEval = evaluateFootwearCompatibility(items, request);
  const personalEval = evaluatePersonalPreferences(items, learned, request.avoidRecentItemIds);

  const breakdown: ScoreBreakdown = {
    colorHarmony: colorEval.score,
    silhouette: silhouetteEval.score,
    occasion: occasionEval.score,
    formality: formalityEval.score,
    styleCoherence: styleEval.score,
    patternTexture: patternEval.score,
    weatherSeason: weatherEval.score,
    footwear: footwearEval.score,
    personalPreference: personalEval.score,
  };

  return {
    score: computeWeightedScore(breakdown),
    breakdown,
    colorEval,
    silhouetteDetail: silhouetteEval.detail,
    formalityDetail: formalityEval.detail,
    occasionDetail: occasionEval.detail,
    styleDetail: styleEval.detail,
    patternDetail: patternEval.detail,
    weatherDetail: weatherEval.detail,
    footwearDetail: footwearEval.detail,
    personalDetail: personalEval.detail,
  };
}
