import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Info,
  Loader2,
  Pin,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ALL_STYLES, OCCASION_LIST, OCCASION_SPECS } from '../engine/taxonomy';
import type {
  AvatarConfig,
  DressCodeId,
  FallbackSuggestion,
  GenerationRequest,
  GenerationResult,
  OccasionId,
  OutfitCandidate,
  PalettePreference,
  StyleId,
  WardrobeItem,
  WeatherCondition,
} from '../types/fashion';
import { GarmentThumbnail } from './GarmentThumbnail';
import { LayeredAvatar } from './LayeredAvatar';

interface GenerateScreenProps {
  avatar: AvatarConfig;
  wardrobe: WardrobeItem[];
  result: GenerationResult | null;
  activeRequest: GenerationRequest;
  generating: boolean;
  interpretationNote?: string | null;
  savedOutfitKeys: Set<string>;
  onRunGenerate: (req: GenerationRequest, useAiPrompt: boolean) => Promise<void>;
  onRunRefine: (text: string) => Promise<void>;
  onSaveOutfit: (outfit: OutfitCandidate) => void;
  onSkipOutfit: (outfit: OutfitCandidate) => void;
  onInspectOutfit: (outfit: OutfitCandidate) => void;
  onTogglePin: (itemId: string) => void;
  onExcludeItem: (itemId: string) => void;
  onRelaxConstraint: (action: NonNullable<FallbackSuggestion['relaxAction']>) => void;
  onOpenAddItem: () => void;
}

const DRESS_CODES: { id: DressCodeId; label: string }[] = [
  { id: 'very_casual', label: 'Very casual' },
  { id: 'casual', label: 'Casual' },
  { id: 'smart_casual', label: 'Smart casual' },
  { id: 'business_casual', label: 'Business casual' },
  { id: 'business', label: 'Business' },
  { id: 'semi_formal', label: 'Semi-formal' },
  { id: 'formal', label: 'Formal' },
  { id: 'resort', label: 'Resort' },
  { id: 'activewear', label: 'Activewear' },
];

const PALETTES: { id: PalettePreference; label: string }[] = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'dark_neutrals', label: 'Dark neutrals' },
  { id: 'light_neutrals', label: 'Light neutrals' },
  { id: 'earth_tones', label: 'Earth tones' },
  { id: 'monochrome', label: 'Monochrome' },
  { id: 'muted', label: 'Muted' },
  { id: 'high_contrast', label: 'High contrast' },
];

const WEATHERS: { id: WeatherCondition; label: string }[] = [
  { id: 'hot', label: 'Hot' },
  { id: 'warm', label: 'Warm' },
  { id: 'mild', label: 'Mild' },
  { id: 'cool', label: 'Cool' },
  { id: 'cold', label: 'Cold' },
  { id: 'rainy', label: 'Rainy' },
  { id: 'windy', label: 'Windy' },
];

const QUICK_PROMPTS = [
  'Five smart-casual outfits for a dinner date, neutral colours, avoid red sneakers.',
  'Beach party this weekend — relaxed, comfortable, lighter colours.',
  'Sharp work outfits with structured tailoring and dark neutrals.',
];

export const GenerateScreen: React.FC<GenerateScreenProps> = ({
  avatar,
  wardrobe,
  result,
  activeRequest,
  generating,
  interpretationNote,
  savedOutfitKeys,
  onRunGenerate,
  onRunRefine,
  onSaveOutfit,
  onSkipOutfit,
  onInspectOutfit,
  onTogglePin,
  onExcludeItem,
  onRelaxConstraint,
  onOpenAddItem,
}) => {
  const [prompt, setPrompt] = useState(activeRequest.prompt ?? '');
  const [showFilters, setShowFilters] = useState(false);
  const [occasion, setOccasion] = useState<OccasionId>(activeRequest.occasion);
  const [dressCode, setDressCode] = useState<DressCodeId | ''>(activeRequest.dressCode ?? '');
  const [styleTags, setStyleTags] = useState<StyleId[]>(activeRequest.styleTags ?? []);
  const [palette, setPalette] = useState<PalettePreference[]>(activeRequest.preferredPalette ?? []);
  const [weather, setWeather] = useState<WeatherCondition | ''>(activeRequest.weather ?? '');
  const [useOnlyCloset, setUseOnlyCloset] = useState(activeRequest.useOnlyCloset ?? true);
  const [includeMissing, setIncludeMissing] = useState(activeRequest.includeMissingSuggestions ?? true);
  const [refineText, setRefineText] = useState('');

  // Swipe deck state
  const [cardIndex, setCardIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; locked: 'x' | 'y' | null } | null>(null);
  const [swipeFeedback, setSwipeFeedback] = useState<'save' | 'skip' | null>(null);

  useEffect(() => {
    setPrompt(activeRequest.prompt ?? '');
    setOccasion(activeRequest.occasion);
    setDressCode(activeRequest.dressCode ?? '');
    setStyleTags(activeRequest.styleTags ?? []);
    setPalette(activeRequest.preferredPalette ?? []);
    setWeather(activeRequest.weather ?? '');
    setUseOnlyCloset(activeRequest.useOnlyCloset ?? true);
    setIncludeMissing(activeRequest.includeMissingSuggestions ?? true);
    setCardIndex(0);
  }, [
    activeRequest.prompt,
    activeRequest.occasion,
    activeRequest.dressCode,
    activeRequest.weather,
    activeRequest.useOnlyCloset,
    activeRequest.includeMissingSuggestions,
    activeRequest.styleTags,
    activeRequest.preferredPalette,
  ]);

  const outfits = result?.outfits ?? [];
  const safeIdx = outfits.length > 0 ? Math.min(cardIndex, outfits.length - 1) : 0;
  const currentOutfit = outfits[safeIdx];
  const pinnedIds = activeRequest.requiredItemIds ?? [];
  const excludedIds = activeRequest.excludedItemIds ?? [];

  const handleGenerate = async (e?: React.FormEvent, promptOverride?: string) => {
    if (e) e.preventDefault();
    const text = (promptOverride ?? prompt).trim();
    setCardIndex(0);
    await onRunGenerate(
      {
        ...activeRequest,
        prompt: text || undefined,
        occasion,
        dressCode: dressCode || undefined,
        styleTags: styleTags.length > 0 ? styleTags : undefined,
        preferredPalette: palette.length > 0 ? palette : undefined,
        weather: weather || null,
        useOnlyCloset,
        includeMissingSuggestions: includeMissing,
        limit: 5,
      },
      Boolean(text)
    );
  };

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refineText.trim()) return;
    setCardIndex(0);
    await onRunRefine(refineText.trim());
    setRefineText('');
  };

  const triggerSkip = () => {
    if (!currentOutfit) return;
    onSkipOutfit(currentOutfit);
    setSwipeFeedback('skip');
    setTimeout(() => {
      setSwipeFeedback(null);
      setCardIndex((prev) => (prev + 1 < outfits.length ? prev + 1 : 0));
    }, 180);
  };

  const triggerSave = () => {
    if (!currentOutfit) return;
    onSaveOutfit(currentOutfit);
    setSwipeFeedback('save');
    setTimeout(() => {
      setSwipeFeedback(null);
    }, 350);
  };

  // Touch/Pointer horizontal swipe handlers (avoids browser back nav!)
  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY, locked: null };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (!dragStartRef.current.locked) {
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        dragStartRef.current.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
    }
    if (dragStartRef.current.locked === 'x') {
      setDragX(Math.max(-180, Math.min(180, dx)));
    }
  };

  const handlePointerUp = () => {
    if (!dragStartRef.current) return;
    const finalX = dragX;
    dragStartRef.current = null;
    setIsDragging(false);
    setDragX(0);
    if (finalX > 85) {
      triggerSave();
    } else if (finalX < -85) {
      triggerSkip();
    }
  };

  const toggleStyle = (s: StyleId) =>
    setStyleTags((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  const togglePalette = (p: PalettePreference) =>
    setPalette((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-4xl font-semibold text-[#171614]">Generate outfits</h1>
        <p className="mt-1 text-sm text-[#5C5852]">
          Describe what you need or adjust filters. Scoring always runs locally through the matching engine.
        </p>
      </div>

      {/* Prompt + collapsible filters */}
      <form onSubmit={handleGenerate} className="rounded-2xl border border-[#E4E1DA] bg-white p-4 sm:p-5 space-y-4">
        <div>
          <label htmlFor="outfit-prompt-input" className="text-xs font-medium text-[#5C5852]">
            What are you dressing for?
          </label>
          <textarea
            id="outfit-prompt-input"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., Five smart-casual outfits for a dinner date, neutral colours, avoid red sneakers."
            className="mt-1.5 w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm leading-snug text-[#171614] outline-none focus:border-[#171614] resize-none"
          />
          <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => {
                  setPrompt(qp);
                  handleGenerate(undefined, qp);
                }}
                className="shrink-0 rounded-lg border border-[#E4E1DA] bg-[#FAF9F7] px-2.5 py-1.5 text-[11px] text-[#5C5852] hover:border-[#171614] hover:text-[#171614] transition-colors max-w-[240px] truncate"
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        {/* Primary occasion + generate action row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Occasion"
            value={occasion}
            onChange={(e) => setOccasion(e.target.value as OccasionId)}
            className="min-h-[44px] flex-1 min-w-[140px] rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-3 text-sm text-[#171614]"
          >
            {OCCASION_LIST.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D8D4CC] bg-white px-3.5 text-sm font-medium text-[#171614] hover:bg-[#F2F0EC]"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Filters</span>
            {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-[#171614] px-6 text-sm font-medium text-[#FAF9F7] hover:bg-[#2E2B27] disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            <span>{generating ? 'Scoring...' : 'Generate'}</span>
          </button>
        </div>

        {/* Collapsible advanced filters */}
        {showFilters && (
          <div className="pt-4 border-t border-[#E4E1DA] space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-[#5C5852]">Dress code</span>
                <select
                  value={dressCode}
                  onChange={(e) => setDressCode(e.target.value as DressCodeId | '')}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-3 text-sm"
                >
                  <option value="">Default for occasion</option>
                  {DRESS_CODES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#5C5852]">Weather</span>
                <select
                  value={weather}
                  onChange={(e) => setWeather(e.target.value as WeatherCondition | '')}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-3 text-sm"
                >
                  <option value="">Any mild weather</option>
                  {WEATHERS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                </select>
              </label>
            </div>

            <div>
              <span className="text-xs font-medium text-[#5C5852]">Style direction</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ALL_STYLES.slice(0, 12).map((s) => {
                  const active = styleTags.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleStyle(s.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                        active ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="text-xs font-medium text-[#5C5852]">Colour palette</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {PALETTES.map((p) => {
                  const active = palette.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePalette(p.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                        active ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-xs text-[#171614]">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={useOnlyCloset} onChange={(e) => setUseOnlyCloset(e.target.checked)} className="h-4 w-4 accent-[#171614]" />
                <span>Use only items in my closet</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={includeMissing} onChange={(e) => setIncludeMissing(e.target.checked)} className="h-4 w-4 accent-[#171614]" />
                <span>Suggest optional finishing pieces</span>
              </label>
            </div>
          </div>
        )}

        {/* Active pinned / excluded chips */}
        {(pinnedIds.length > 0 || excludedIds.length > 0) && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E4E1DA] text-xs">
            {pinnedIds.map((id) => {
              const it = wardrobe.find((w) => w.id === id);
              return (
                <button
                  key={`pin_${id}`}
                  type="button"
                  onClick={() => onTogglePin(id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#171614] px-2.5 py-1 text-[#FAF9F7]"
                >
                  <Pin className="h-3 w-3" />
                  <span>Pinned: {it?.name ?? id}</span>
                  <X className="h-3 w-3" />
                </button>
              );
            })}
            {excludedIds.map((id) => {
              const it = wardrobe.find((w) => w.id === id);
              return (
                <button
                  key={`ex_${id}`}
                  type="button"
                  onClick={() => onExcludeItem(id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#8C342B]/35 bg-[#8C342B]/5 px-2.5 py-1 text-[#8C342B]"
                >
                  <Ban className="h-3 w-3" />
                  <span>Avoiding: {it?.name ?? id}</span>
                  <X className="h-3 w-3" />
                </button>
              );
            })}
          </div>
        )}
      </form>

      {interpretationNote && (
        <p className="text-xs text-[#78736B] px-1">{interpretationNote}</p>
      )}

      {/* Results Area */}
      {result && outfits.length === 0 ? (
        /* Stage 5: Honest No-Good-Outfit Fallback */
        <div className="rounded-2xl border border-[#E4E1DA] bg-white p-6 space-y-4">
          <div>
            <p className="text-xs text-[#8A5E26] font-medium">No combinations reached the quality threshold ({result.minThreshold}/100)</p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[#171614]">
              Your closet needs a few adjustments for this request
            </h2>
            <p className="mt-1.5 text-sm text-[#5C5852]">
              We evaluated <span className="font-mono tabular-nums">{result.totalEvaluated}</span> candidate combinations and rejected unsuitable pairings rather than showing a weak match.
            </p>
          </div>
          <div className="space-y-2.5">
            {result.fallbackSuggestions.map((s, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#F2F0EC] p-4">
                <div>
                  <p className="text-sm font-medium text-[#171614]">{s.title}</p>
                  <p className="text-xs text-[#5C5852] mt-0.5">{s.reason}</p>
                </div>
                {s.relaxAction ? (
                  <button
                    type="button"
                    onClick={() => onRelaxConstraint(s.relaxAction!)}
                    className="min-h-[40px] shrink-0 rounded-lg bg-[#171614] px-4 text-xs font-medium text-[#FAF9F7]"
                  >
                    {s.relaxLabel}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAddItem}
                    className="min-h-[40px] shrink-0 rounded-lg border border-[#171614] bg-white px-4 text-xs font-medium text-[#171614]"
                  >
                    Add item
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : currentOutfit ? (
        <div className="space-y-5">
          {/* Swipeable active card */}
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 min-w-0">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  transform: `translateX(${dragX}px) rotate(${dragX * 0.03}deg)`,
                  transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
                className="swipe-card-area relative w-full min-w-0 rounded-2xl border border-[#E4E1DA] bg-white p-4 sm:p-5 select-none"
              >
                {swipeFeedback && (
                  <div
                    className={`pointer-events-none absolute top-5 right-5 z-10 rounded-lg px-3 py-1 text-xs font-medium ${
                      swipeFeedback === 'save'
                        ? 'bg-[#3B5B45] text-white'
                        : 'bg-[#171614] text-white'
                    }`}
                  >
                    {swipeFeedback === 'save' ? 'Saved' : 'Skipped'}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-[#78736B] mb-2">
                  <span>
                    Look <span className="font-mono tabular-nums text-[#171614]">{safeIdx + 1}/{outfits.length}</span> · {OCCASION_SPECS[currentOutfit.occasion].label}
                  </span>
                  <span className="font-mono tabular-nums text-sm font-medium text-[#171614]">
                    {currentOutfit.score}/100
                  </span>
                </div>

                {/* Large avatar + garments */}
                <div className="grid gap-4 sm:grid-cols-2 items-center min-w-0">
                  <button
                    type="button"
                    onClick={() => onInspectOutfit(currentOutfit)}
                    aria-label="Open full outfit breakdown"
                    className="w-full min-w-0 rounded-xl bg-[#F2F0EC] py-3 flex justify-center hover:bg-[#ECE8E0] transition-colors"
                  >
                    <LayeredAvatar avatar={avatar} items={currentOutfit.items} pose="editorial" size="md" showCaption />
                  </button>

                  <div className="space-y-3 min-w-0">
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-[#171614] leading-tight">
                        {currentOutfit.styleSummary}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#5C5852]">
                        {currentOutfit.explanation}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {currentOutfit.paletteHexes.map((hex) => (
                        <span key={hex} className="h-5 w-5 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
                      ))}
                      <span className="ml-1 text-[11px] capitalize text-[#78736B]">
                        {currentOutfit.harmonyKind.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {currentOutfit.items.slice(0, 6).map((item) => (
                        <div key={item.id} className="flex flex-col">
                          <div className="aspect-square overflow-hidden rounded-lg bg-[#F2F0EC]">
                            <GarmentThumbnail item={item} />
                          </div>
                          <span className="mt-1 text-[10px] text-[#5C5852] truncate">{item.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Hint bar */}
                <p className="mt-4 text-center text-[11px] text-[#78736B]">
                  Swipe left to skip · swipe right to save · tap avatar for full breakdown
                </p>

                {/* Primary action buttons */}
                <div className="mt-3 grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={triggerSkip}
                    aria-label="Skip this outfit"
                    className="min-h-[46px] flex flex-col items-center justify-center rounded-xl border border-[#E4E1DA] bg-[#FAF9F7] text-[#5C5852] hover:border-[#171614] hover:text-[#171614]"
                  >
                    <X className="h-4 w-4" />
                    <span className="text-[10px] mt-0.5">Skip</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectOutfit(currentOutfit)}
                    aria-label="View outfit details"
                    className="min-h-[46px] flex flex-col items-center justify-center rounded-xl border border-[#E4E1DA] bg-[#FAF9F7] text-[#5C5852] hover:border-[#171614] hover:text-[#171614]"
                  >
                    <Info className="h-4 w-4" />
                    <span className="text-[10px] mt-0.5">Details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerate()}
                    aria-label="Regenerate similar looks"
                    className="min-h-[46px] flex flex-col items-center justify-center rounded-xl border border-[#E4E1DA] bg-[#FAF9F7] text-[#5C5852] hover:border-[#171614] hover:text-[#171614]"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span className="text-[10px] mt-0.5">Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={triggerSave}
                    aria-label="Save look"
                    className="min-h-[46px] flex flex-col items-center justify-center rounded-xl bg-[#171614] text-[#FAF9F7] hover:bg-[#2E2B27]"
                  >
                    <Bookmark className={`h-4 w-4 ${savedOutfitKeys.has(currentOutfit.id) ? 'fill-current' : ''}`} />
                    <span className="text-[10px] mt-0.5">{savedOutfitKeys.has(currentOutfit.id) ? 'Saved' : 'Save'}</span>
                  </button>
                </div>

                {/* Prev / Next arrows for effortless one-tap browsing */}
                {outfits.length > 1 && (
                  <div className="mt-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setCardIndex((prev) => (prev - 1 + outfits.length) % outfits.length)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#5C5852] hover:text-[#171614]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span>Previous</span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      {outfits.map((o, idx) => (
                        <button
                          key={o.id}
                          type="button"
                          aria-label={`View recommendation ${idx + 1}`}
                          onClick={() => setCardIndex(idx)}
                          className={`h-2 rounded-full transition-all ${idx === safeIdx ? 'w-5 bg-[#171614]' : 'w-2 bg-[#D8D4CC]'}`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCardIndex((prev) => (prev + 1) % outfits.length)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#5C5852] hover:text-[#171614]"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Side list + Conversational Refinement */}
            <div className="lg:col-span-5 min-w-0 space-y-4">
              <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
                <p className="text-xs font-medium text-[#78736B] mb-2">Refine results</p>
                <form onSubmit={handleRefineSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={refineText}
                    onChange={(e) => setRefineText(e.target.value)}
                    placeholder="e.g., Make it more casual, keep the loafers"
                    className="min-h-[42px] flex-1 rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-3 text-xs outline-none focus:border-[#171614]"
                  />
                  <button
                    type="submit"
                    disabled={generating || !refineText.trim()}
                    className="min-h-[42px] rounded-xl bg-[#171614] px-4 text-xs font-medium text-[#FAF9F7] disabled:opacity-50"
                  >
                    Apply
                  </button>
                </form>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {['More casual', 'More elegant', 'Dark neutrals', 'Warmer weather'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setCardIndex(0);
                        onRunRefine(chip);
                      }}
                      className="rounded-lg border border-[#E4E1DA] bg-[#FAF9F7] px-2.5 py-1 text-[11px] text-[#5C5852] hover:border-[#171614]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
                <p className="text-xs font-medium text-[#78736B] mb-2.5">All recommendations</p>
                <div className="space-y-2">
                  {outfits.map((o, idx) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setCardIndex(idx)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        idx === safeIdx ? 'border-[#171614] bg-[#F2F0EC]' : 'border-[#E4E1DA] bg-white hover:bg-[#FAF9F7]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#171614] truncate pr-2">{o.styleSummary}</span>
                        <span className="font-mono tabular-nums text-[#171614] shrink-0">{o.score}/100</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#78736B] truncate">
                        {o.items.map((i) => i.name).join(' · ')}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#D8D4CC] bg-[#F2F0EC]/40 p-10 text-center">
          <p className="font-display text-2xl font-semibold text-[#171614]">Ready when you are</p>
          <p className="mt-1.5 text-sm text-[#5C5852]">Type what you need above or tap Generate to build outfits from your closet.</p>
        </div>
      )}
    </div>
  );
};
