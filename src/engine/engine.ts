import type {
  FallbackSuggestion,
  GenerationRequest,
  GenerationResult,
  LearnedWeights,
  NormalizedItem,
  OutfitCandidate,
  RejectedCandidate,
  ValidationCheck,
  WardrobeItem,
} from '../types/fashion';
import { evaluateHardFilters } from './compatibility';
import { buildOutfitExplanation, suggestMissingPieces } from './explanations';
import { normalizeItem } from './normalize';
import { evaluateOutfitScore } from './scoring';
import {
  DEFAULT_MIN_SCORE_THRESHOLD,
  OCCASION_SPECS,
  TAXONOMY_VERSION,
} from './taxonomy';
import { buildCandidateCombinations } from './templates';

/**
 * Computes Jaccard-like similarity between two outfits to penalize
 * duplicate or near-duplicate combinations (e.g. only one accessory swapped).
 */
export function computeOutfitSimilarity(a: OutfitCandidate, b: OutfitCandidate): number {
  const coreA = new Set(a.items.filter((i) => i.slotRole !== 'accessory').map((i) => i.id));
  const coreB = new Set(b.items.filter((i) => i.slotRole !== 'accessory').map((i) => i.id));

  let intersection = 0;
  for (const id of coreA) {
    if (coreB.has(id)) intersection += 1;
  }
  const union = new Set([...coreA, ...coreB]).size;
  const itemSim = union > 0 ? intersection / union : 0;

  // Also encourage variety in colour palette & silhouette
  const paletteSim =
    a.harmonyKind === b.harmonyKind &&
    a.paletteHexes.some((h) => b.paletteHexes.includes(h))
      ? 0.25
      : 0;

  return Math.min(1, itemSim * 0.8 + paletteSim * 0.2);
}

/**
 * Stage 4: Maximal Marginal Relevance (MMR) diversity ranking.
 * Adapts automatically when the pool of passing candidates is small.
 */
export function rankWithDiversity(
  candidates: OutfitCandidate[],
  limit = 5,
  poolSize = 0
): OutfitCandidate[] {
  if (candidates.length === 0) return [];

  const sorted = [...candidates].sort((a, b) => b.score - a.score);
  const selected: OutfitCandidate[] = [];
  const remaining = [...sorted];

  // Adapt diversity weight based on wardrobe size
  const lambda = poolSize < 10 ? 0.82 : sorted.length <= limit * 2 ? 0.72 : 0.62;
  const usedCoreItemCounts = new Map<string, number>();

  while (selected.length < limit && remaining.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const normQuality = cand.score / 100;

      // Exact core-combo dedup: skip if identical non-accessory garments already picked
      const coreKey = cand.items
        .filter((it) => it.slotRole !== 'accessory')
        .map((it) => it.id)
        .sort()
        .join('|');
      const dupCore = selected.some(
        (s) =>
          s.items
            .filter((it) => it.slotRole !== 'accessory')
            .map((it) => it.id)
            .sort()
            .join('|') === coreKey
      );
      if (dupCore && remaining.length > limit - selected.length) {
        continue;
      }

      let maxSim = 0;
      for (const s of selected) {
        maxSim = Math.max(maxSim, computeOutfitSimilarity(cand, s));
      }

      // Mild repetition penalty per reused core item
      let repeatPenalty = 0;
      for (const it of cand.items) {
        if (it.slotRole === 'accessory') continue;
        repeatPenalty += (usedCoreItemCounts.get(it.id) ?? 0) * 0.04;
      }

      const mmr = lambda * normQuality - (1 - lambda) * maxSim - repeatPenalty;
      if (mmr > bestMmr) {
        bestMmr = mmr;
        bestIdx = i;
      }
    }

    const picked = remaining.splice(bestIdx, 1)[0];
    picked.diversityScore = Math.round(Math.max(0, Math.min(100, bestMmr * 100)));
    selected.push(picked);

    for (const it of picked.items) {
      if (it.slotRole !== 'accessory') {
        usedCoreItemCounts.set(it.id, (usedCoreItemCounts.get(it.id) ?? 0) + 1);
      }
    }
  }

  return selected;
}

function buildFallbackSuggestions(
  normalized: NormalizedItem[],
  rejected: RejectedCandidate[],
  request: GenerationRequest
): FallbackSuggestion[] {
  const suggestions: FallbackSuggestion[] = [];
  const available = normalized.filter((i) => i.available);
  const tops = available.filter((i) => i.slotRole === 'top');
  const bottoms = available.filter((i) => i.slotRole === 'bottom');
  const onePieces = available.filter((i) => i.slotRole === 'one_piece');
  const shoes = available.filter((i) => i.slotRole === 'shoes');
  const outerwear = available.filter((i) => i.slotRole === 'outerwear');

  if ((tops.length === 0 || bottoms.length === 0) && onePieces.length === 0) {
    suggestions.push({
      title: 'Add essential base pieces',
      reason: 'Every outfit requires either a top and bottom or a one-piece dress/jumpsuit.',
      category: tops.length === 0 ? 'shirts' : 'trousers',
    });
  }
  if (shoes.length === 0) {
    suggestions.push({
      title: 'Add footwear to your closet',
      reason: 'At least one available pair of shoes is required to complete a look.',
      category: 'shoes',
    });
  }

  const countCode = (code: string) =>
    rejected.filter((r) => r.reasons.some((reason) => reason.code === code)).length;

  if (countCode('DRESS_CODE_MISMATCH') > 0 || countCode('TOO_FORMAL') > 0) {
    const occLabel = OCCASION_SPECS[request.occasion].label.toLowerCase();
    suggestions.push({
      title: `Dress code pieces missing for ${occLabel}`,
      reason: `Several items were filtered out because their formality does not suit ${occLabel}.`,
      relaxAction: 'relax_dress_code',
      relaxLabel: 'Relax dress code range',
    });
  }

  if (countCode('EXCLUDED_COLOR') > 0 || (request.preferredPalette && request.preferredPalette.length > 0)) {
    suggestions.push({
      title: 'Broaden your colour palette',
      reason: 'Current colour restrictions eliminated several otherwise compatible combinations.',
      relaxAction: 'relax_color',
      relaxLabel: 'Remove colour restrictions',
    });
  }

  if (countCode('WEATHER_MISMATCH') > 0) {
    suggestions.push({
      title:
        request.weather === 'cold' && outerwear.length === 0
          ? 'Add a warm layering piece'
          : 'Adjust weather constraint',
      reason: 'Your available garments do not match the selected temperature conditions.',
      category: request.weather === 'cold' && outerwear.length === 0 ? 'coats' : undefined,
      relaxAction: 'relax_weather',
      relaxLabel: 'Ignore weather filter',
    });
  }

  if (countCode('EXCLUDED_ITEM') > 0) {
    suggestions.push({
      title: 'Review excluded garments',
      reason: 'Re-including excluded wardrobe items opens up additional pairings.',
      relaxAction: 'relax_exclusions',
      relaxLabel: 'Clear item exclusions',
    });
  }

  const nearMisses = rejected.filter((r) => r.stage === 'threshold' && (r.score ?? 0) >= 60);
  if (nearMisses.length > 0) {
    suggestions.push({
      title: 'Explore near-threshold combinations',
      reason: `${nearMisses.length} valid combination${nearMisses.length === 1 ? '' : 's'} passed every hard rule and scored between 60 and ${request.minScore ?? DEFAULT_MIN_SCORE_THRESHOLD - 1}.`,
      relaxAction: 'lower_threshold',
      relaxLabel: 'Show close matches (62+)',
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      title: 'Expand your wardrobe options',
      reason: 'Try adding a neutral top, versatile trousers, or clean footwear to unlock more combinations.',
      category: 'shoes',
    });
  }

  return suggestions.slice(0, 4);
}

/**
 * Core deterministic outfit generation pipeline.
 * Runs 100% locally with zero AI dependencies.
 */
export function generateOutfits(
  wardrobe: WardrobeItem[],
  request: GenerationRequest,
  learned?: LearnedWeights
): GenerationResult {
  const minThreshold = request.minScore ?? DEFAULT_MIN_SCORE_THRESHOLD;
  const limit = Math.max(1, Math.min(12, request.limit ?? 5));
  const dressCode = request.dressCode ?? OCCASION_SPECS[request.occasion].defaultDressCode;

  const normalized = wardrobe.map(normalizeItem);
  const rawCandidates = buildCandidateCombinations(normalized, request);

  const rejected: RejectedCandidate[] = [];
  const scoredCandidates: OutfitCandidate[] = [];
  let totalPassedHard = 0;

  for (const raw of rawCandidates) {
    const hardResult = evaluateHardFilters(raw.items, request);
    if (!hardResult.passed) {
      if (rejected.length < 120) {
        rejected.push({
          itemIds: raw.items.map((i) => i.id),
          itemNames: raw.items.map((i) => i.name),
          templateId: raw.templateId,
          stage: 'hard_filter',
          reasons: hardResult.reasons,
        });
      }
      continue;
    }

    totalPassedHard += 1;
    const evaluation = evaluateOutfitScore(raw.items, request, learned);
    const validationChecks: ValidationCheck[] = [
      { name: 'Essential garments', passed: true, detail: 'Complete valid silhouette.' },
      { name: 'Dress code fit', passed: evaluation.breakdown.formality >= 65, detail: evaluation.formalityDetail },
      { name: 'Colour harmony', passed: evaluation.breakdown.colorHarmony >= 65, detail: evaluation.colorEval.detail },
      { name: 'Weather fit', passed: evaluation.breakdown.weatherSeason >= 65, detail: evaluation.weatherDetail },
      { name: 'Pattern balance', passed: evaluation.breakdown.patternTexture >= 65, detail: evaluation.patternDetail },
    ];

    if (evaluation.score < minThreshold) {
      if (rejected.length < 120) {
        rejected.push({
          itemIds: raw.items.map((i) => i.id),
          itemNames: raw.items.map((i) => i.name),
          templateId: raw.templateId,
          stage: 'threshold',
          score: evaluation.score,
          reasons: [
            {
              code: 'BELOW_THRESHOLD',
              message: `Scored ${evaluation.score}/100 (minimum threshold is ${minThreshold}/100).`,
              severity: 'threshold',
            },
          ],
        });
      }
      continue;
    }

    const { styleSummary, explanation, tradeOffs } = buildOutfitExplanation(
      raw.items,
      evaluation,
      request
    );
    const itemIds = raw.items.map((i) => i.id);
    const id = `outfit_${[...itemIds].sort().join('_')}`;

    scoredCandidates.push({
      id,
      templateId: raw.templateId,
      items: raw.items,
      itemIds,
      score: evaluation.score,
      breakdown: evaluation.breakdown,
      harmonyKind: evaluation.colorEval.kind,
      paletteHexes: evaluation.colorEval.paletteHexes,
      occasion: request.occasion,
      dressCode,
      styleSummary,
      explanation,
      tradeOffs,
      validationChecks,
      suggestedMissingPieces: request.includeMissingSuggestions
        ? suggestMissingPieces(raw.items, request)
        : undefined,
    });
  }

  const ranked = rankWithDiversity(scoredCandidates, limit, normalized.filter((i) => i.available).length);
  const fallbackSuggestions =
    ranked.length === 0 ? buildFallbackSuggestions(normalized, rejected, request) : [];

  return {
    request,
    outfits: ranked,
    rejected,
    totalEvaluated: rawCandidates.length,
    totalPassedHard,
    totalAboveThreshold: scoredCandidates.length,
    fallbackSuggestions,
    taxonomyVersion: TAXONOMY_VERSION,
    minThreshold,
  };
}
