import type { FullScoreEvaluation } from './scoring';
import type { GenerationRequest, NormalizedItem } from '../types/fashion';
import { OCCASION_SPECS } from './taxonomy';

export function buildOutfitExplanation(
  items: NormalizedItem[],
  evaluation: FullScoreEvaluation,
  request: GenerationRequest
): { styleSummary: string; explanation: string; tradeOffs: string[] } {
  const occLabel = OCCASION_SPECS[request.occasion].label;
  const harmonyLabel = evaluation.colorEval.kind.replace(/_/g, ' ');

  const topStyles = new Map<string, number>();
  for (const item of items) {
    for (const s of item.normalizedStyles) {
      topStyles.set(s, (topStyles.get(s) ?? 0) + 1);
    }
  }
  const sortedStyles = [...topStyles.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([s]) => s.replace(/_/g, ' '));

  const styleSummary =
    sortedStyles.length > 0
      ? `${sortedStyles.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(' · ')} — ${harmonyLabel}`
      : `${occLabel} — ${harmonyLabel}`;

  const reasons: string[] = [];
  reasons.push(evaluation.colorEval.detail);

  if (evaluation.breakdown.silhouette >= 82) {
    reasons.push(evaluation.silhouetteDetail);
  }
  if (evaluation.breakdown.footwear >= 84) {
    reasons.push(evaluation.footwearDetail);
  }
  if (evaluation.breakdown.patternTexture >= 88 && items.some((i) => i.normalizedPattern !== 'solid')) {
    reasons.push(evaluation.patternDetail);
  }

  const explanation = reasons.slice(0, 2).join(' ');

  const tradeOffs: string[] = [];
  if (evaluation.breakdown.weatherSeason < 74) {
    tradeOffs.push('Thermal weight is slightly off ideal for the selected weather.');
  }
  if (evaluation.breakdown.formality < 76) {
    tradeOffs.push(evaluation.formalityDetail);
  }
  if (evaluation.breakdown.silhouette < 72) {
    tradeOffs.push(evaluation.silhouetteDetail);
  }
  if (evaluation.breakdown.patternTexture < 70) {
    tradeOffs.push(evaluation.patternDetail);
  }
  if (evaluation.breakdown.colorHarmony < 74) {
    tradeOffs.push('Colour contrast is bolder than standard neutral pairings.');
  }

  return { styleSummary, explanation, tradeOffs };
}

export function suggestMissingPieces(
  items: NormalizedItem[],
  request: GenerationRequest
): string[] {
  const suggestions: string[] = [];
  const hasOuter = items.some((i) => i.slotRole === 'outerwear');
  const hasAcc = items.some((i) => i.slotRole === 'accessory');

  if (!hasOuter && ['dinner', 'date_night', 'work', 'wedding', 'church'].includes(request.occasion)) {
    suggestions.push('Structured blazer or lightweight overshirt to sharpen the silhouette');
  }
  if (!hasAcc && ['dinner', 'date_night', 'smart_casual', 'work', 'party'].includes(request.occasion)) {
    suggestions.push('Leather belt or classic watch to tie the neutral palette together');
  }
  if (request.occasion === 'beach' && !items.some((i) => i.category === 'sandals')) {
    suggestions.push('Minimal leather sandals for effortless coastal comfort');
  }
  return suggestions;
}
