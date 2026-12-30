import type { LearnedWeights, OutfitCandidate, OutfitFeedback } from '../types/fashion';

const CLAMP_MIN = -6;
const CLAMP_MAX = 8;

function clamp(n: number): number {
  return Math.round(Math.max(CLAMP_MIN, Math.min(CLAMP_MAX, n)) * 10) / 10;
}

const ACTION_DELTAS: Record<OutfitFeedback['action'], number> = {
  save: 1.4,
  like: 1.0,
  worn: 1.2,
  prefer_style: 2.0,
  skip: -0.6,
  dislike: -1.1,
  avoid_style: -2.0,
  rate: 0,
};

/**
 * Predictably updates user learned preference weights from explicit feedback.
 * A single dislike never permanently eliminates a style (bounded to [-6, 8]).
 */
export function applyFeedbackToWeights(
  current: LearnedWeights,
  feedback: Pick<OutfitFeedback, 'action' | 'styleTags' | 'palette' | 'fits' | 'occasion' | 'rating'>
): LearnedWeights {
  let delta = ACTION_DELTAS[feedback.action] ?? 0;
  if (feedback.action === 'rate' && typeof feedback.rating === 'number') {
    delta = (feedback.rating - 3) * 0.7;
  }

  const next: LearnedWeights = {
    styles: { ...current.styles },
    palettes: { ...current.palettes },
    fits: { ...current.fits },
    occasions: { ...current.occasions },
  };

  for (const s of feedback.styleTags ?? []) {
    next.styles[s] = clamp((next.styles[s] ?? 0) + delta);
  }
  for (const p of feedback.palette ?? []) {
    next.palettes[p] = clamp((next.palettes[p] ?? 0) + delta);
  }
  for (const f of feedback.fits ?? []) {
    next.fits[f] = clamp((next.fits[f] ?? 0) + delta);
  }
  if (feedback.occasion) {
    next.occasions[feedback.occasion] = clamp((next.occasions[feedback.occasion] ?? 0) + delta * 0.6);
  }

  return next;
}

export function extractFeedbackTagsFromOutfit(outfit: OutfitCandidate) {
  const styleSet = new Set<string>();
  const paletteSet = new Set<string>();
  const fitSet = new Set<string>();

  for (const item of outfit.items) {
    if (item.slotRole === 'accessory') continue;
    for (const s of item.normalizedStyles) styleSet.add(s);
    paletteSet.add(item.primaryProfile.isNeutral ? 'neutral' : item.primaryProfile.family);
    fitSet.add(item.fit);
  }

  return {
    itemIds: outfit.itemIds,
    styleTags: [...styleSet].slice(0, 8),
    palette: [...paletteSet].slice(0, 6),
    fits: [...fitSet].slice(0, 5),
    occasion: outfit.occasion,
  };
}
