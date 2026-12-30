import React, { useState } from 'react';
import {
  Ban,
  Bookmark,
  Check,
  CheckCircle2,
  Pin,
  RefreshCw,
  Star,
  X,
} from 'lucide-react';
import { enhanceOutfitExplanation } from '../services/aiClient';
import { OCCASION_SPECS, SCORING_WEIGHTS } from '../engine/taxonomy';
import type { AvatarConfig, OutfitCandidate, WardrobeItem } from '../types/fashion';
import { GarmentThumbnail } from './GarmentThumbnail';
import { LayeredAvatar } from './LayeredAvatar';

interface OutfitDetailModalProps {
  outfit: OutfitCandidate;
  avatar: AvatarConfig;
  pinnedIds: string[];
  isSaved: boolean;
  onClose: () => void;
  onSave: () => void;
  onMarkWorn: () => void;
  onTogglePin: (itemId: string) => void;
  onExcludeItem: (itemId: string) => void;
  onQuickRefine: (instruction: string) => void;
  onRate?: (rating: 1 | 2 | 3 | 4 | 5) => void;
  allWardrobe?: WardrobeItem[];
}

const SCORE_ROWS: { key: keyof OutfitCandidate['breakdown']; label: string; weight: number }[] = [
  { key: 'colorHarmony', label: 'Colour harmony', weight: SCORING_WEIGHTS.colorHarmony },
  { key: 'silhouette', label: 'Silhouette & proportions', weight: SCORING_WEIGHTS.silhouette },
  { key: 'occasion', label: 'Occasion suitability', weight: SCORING_WEIGHTS.occasion },
  { key: 'formality', label: 'Formality consistency', weight: SCORING_WEIGHTS.formality },
  { key: 'styleCoherence', label: 'Style coherence', weight: SCORING_WEIGHTS.styleCoherence },
  { key: 'patternTexture', label: 'Pattern & texture', weight: SCORING_WEIGHTS.patternTexture },
  { key: 'weatherSeason', label: 'Weather & season', weight: SCORING_WEIGHTS.weatherSeason },
  { key: 'footwear', label: 'Footwear pairing', weight: SCORING_WEIGHTS.footwear },
  { key: 'personalPreference', label: 'Personal preference', weight: SCORING_WEIGHTS.personalPreference },
];

export const OutfitDetailModal: React.FC<OutfitDetailModalProps> = ({
  outfit,
  avatar,
  pinnedIds,
  isSaved,
  onClose,
  onSave,
  onMarkWorn,
  onTogglePin,
  onExcludeItem,
  onQuickRefine,
  onRate,
}) => {
  const [pose, setPose] = useState<'front' | 'editorial'>('editorial');
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [rating, setRating] = useState<number>(0);

  const handleRefineCopy = async () => {
    setLoadingExplain(true);
    const enhanced = await enhanceOutfitExplanation(outfit);
    if (enhanced) setAiExplanation(enhanced);
    setLoadingExplain(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Outfit breakdown"
    >
      <div className="flex max-h-[93vh] w-full max-w-2xl flex-col rounded-t-3xl bg-[#FAF9F7] sm:rounded-2xl border border-[#E4E1DA]">
        <div className="flex items-center justify-between border-b border-[#E4E1DA] px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-xs text-[#78736B]">
              {OCCASION_SPECS[outfit.occasion]?.label ?? outfit.occasion} · <span className="font-mono tabular-nums text-[#171614]">{outfit.score}/100</span>
            </p>
            <h2 className="font-display text-2xl font-semibold truncate">{outfit.styleSummary}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close outfit details"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[#F2F0EC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Avatar + summary split */}
          <div className="grid gap-5 sm:grid-cols-2 items-center">
            <div className="rounded-2xl bg-[#F2F0EC] py-3 border border-[#E4E1DA] flex flex-col items-center">
              <LayeredAvatar avatar={avatar} items={outfit.items} pose={pose} size="md" showCaption />
              <div className="mt-2 flex items-center gap-1 rounded-lg bg-[#E9E6DE] p-1">
                <button
                  type="button"
                  onClick={() => setPose('front')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${pose === 'front' ? 'bg-white text-[#171614]' : 'text-[#5C5852]'}`}
                >
                  Front
                </button>
                <button
                  type="button"
                  onClick={() => setPose('editorial')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${pose === 'editorial' ? 'bg-white text-[#171614]' : 'text-[#5C5852]'}`}
                >
                  3/4 stance
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-[#78736B]">Why it works</p>
                <p className="mt-1 text-sm leading-relaxed text-[#171614]">
                  {aiExplanation ?? outfit.explanation}
                </p>
                {!aiExplanation && (
                  <button
                    type="button"
                    onClick={handleRefineCopy}
                    disabled={loadingExplain}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#5C4F3A] hover:underline disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingExplain ? 'animate-spin' : ''}`} />
                    <span>{loadingExplain ? 'Refining note...' : 'Polish styling note'}</span>
                  </button>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-[#78736B]">Palette</p>
                <div className="mt-1.5 flex items-center gap-2">
                  {outfit.paletteHexes.map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      className="h-6 w-6 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <span className="text-xs capitalize text-[#5C5852] ml-1">
                    {outfit.harmonyKind.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              {outfit.tradeOffs.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#8A5E26]">Trade-offs</p>
                  <ul className="mt-1 space-y-1 text-xs text-[#5C5852]">
                    {outfit.tradeOffs.map((t, idx) => <li key={idx}>• {t}</li>)}
                  </ul>
                </div>
              )}

              {onRate && (
                <div>
                  <p className="text-xs font-medium text-[#78736B] mb-1">Rate this look</p>
                  <div className="flex items-center gap-1">
                    {([1, 2, 3, 4, 5] as const).map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} stars`}
                        onClick={() => {
                          setRating(star);
                          onRate(star);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F2F0EC]"
                      >
                        <Star
                          className={`h-4 w-4 ${star <= rating ? 'fill-[#5C4F3A] text-[#5C4F3A]' : 'text-[#B5B0A6]'}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Garment pieces with Pin / Exclude actions */}
          <div>
            <p className="text-xs font-medium text-[#78736B] mb-2.5">Garments in this outfit</p>
            <div className="divide-y divide-[#E4E1DA] rounded-xl border border-[#E4E1DA] bg-white">
              {outfit.items.map((item) => {
                const pinned = pinnedIds.includes(item.id);
                return (
                  <div key={item.id} className="flex items-center gap-3 p-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#F2F0EC]">
                      <GarmentThumbnail item={item} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#171614] truncate">{item.name}</p>
                      <p className="text-xs text-[#78736B] capitalize">
                        {item.primaryColor} · {item.fit} · {item.formality}/5 formality
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTogglePin(item.id)}
                        aria-label={pinned ? `Unpin ${item.name}` : `Pin ${item.name}`}
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                          pinned
                            ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]'
                            : 'border-[#E4E1DA] bg-white text-[#5C5852] hover:bg-[#F2F0EC]'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onExcludeItem(item.id);
                          onClose();
                        }}
                        aria-label={`Exclude ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E1DA] bg-white text-[#5C5852] hover:text-[#8C342B] hover:border-[#8C342B]/30"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Score breakdown */}
          <div>
            <p className="text-xs font-medium text-[#78736B] mb-2.5">Compatibility breakdown</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {SCORE_ROWS.map((row) => {
                const val = outfit.breakdown[row.key];
                return (
                  <div key={row.key} className="rounded-lg bg-[#F2F0EC]/80 px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#5C5852]">{row.label} ({row.weight}%)</span>
                      <span className="font-mono tabular-nums font-medium text-[#171614]">{val}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E4E1DA] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#171614]"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Validation checks */}
          <div>
            <p className="text-xs font-medium text-[#78736B] mb-2">Validation checks</p>
            <div className="space-y-1.5">
              {outfit.validationChecks.map((check) => (
                <div key={check.name} className="flex items-start gap-2 text-xs">
                  <CheckCircle2 className={`h-4 w-4 shrink-0 mt-0.5 ${check.passed ? 'text-[#3B5B45]' : 'text-[#8A5E26]'}`} />
                  <div>
                    <span className="font-medium text-[#171614]">{check.name}</span>
                    <span className="text-[#78736B]"> — {check.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Suggested missing pieces */}
          {outfit.suggestedMissingPieces && outfit.suggestedMissingPieces.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[#78736B] mb-1.5">Optional finishing ideas</p>
              <ul className="space-y-1 text-xs text-[#5C5852]">
                {outfit.suggestedMissingPieces.map((s, idx) => <li key={idx}>• {s}</li>)}
              </ul>
            </div>
          )}

          {/* Quick refinement buttons */}
          <div>
            <p className="text-xs font-medium text-[#78736B] mb-2">Adjust direction</p>
            <div className="flex flex-wrap gap-2">
              {['Make it more casual', 'Make it more formal', 'Use neutral colours', 'Warmer weather'].map((txt) => (
                <button
                  key={txt}
                  type="button"
                  onClick={() => {
                    onQuickRefine(txt);
                    onClose();
                  }}
                  className="min-h-[38px] rounded-lg border border-[#D8D4CC] bg-white px-3 text-xs font-medium text-[#171614] hover:bg-[#F2F0EC]"
                >
                  {txt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky modal footer actions */}
        <div className="flex gap-2.5 border-t border-[#E4E1DA] px-5 py-3.5 bg-[#FAF9F7]">
          <button
            type="button"
            onClick={onMarkWorn}
            className="min-h-[46px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8D4CC] bg-white text-sm font-medium text-[#171614] hover:bg-[#F2F0EC]"
          >
            <Check className="h-4 w-4" />
            <span>Mark worn</span>
          </button>
          <button
            type="button"
            onClick={onSave}
            className="min-h-[46px] flex-[1.5] inline-flex items-center justify-center gap-2 rounded-xl bg-[#171614] text-sm font-medium text-[#FAF9F7] hover:bg-[#2E2B27]"
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save look'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
