import React from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { OCCASION_LIST } from '../engine/taxonomy';
import type {
  AvatarConfig,
  OccasionId,
  OutfitCandidate,
  SavedOutfit,
  UserProfile,
  WardrobeItem,
} from '../types/fashion';
import { GarmentThumbnail } from './GarmentThumbnail';
import { LayeredAvatar } from './LayeredAvatar';

interface DiscoverScreenProps {
  profile: UserProfile;
  isDemo: boolean;
  avatar: AvatarConfig;
  wardrobe: WardrobeItem[];
  recentGenerated: OutfitCandidate[];
  savedOutfits: SavedOutfit[];
  onQuickOccasion: (occasion: OccasionId) => void;
  onQuickPrompt: (prompt: string) => void;
  onOpenAddItem: () => void;
  onSelectOutfit: (outfit: OutfitCandidate) => void;
  onOpenSavedLooks: () => void;
  onOpenAvatar: () => void;
}

export const DiscoverScreen: React.FC<DiscoverScreenProps> = ({
  profile,
  isDemo,
  avatar,
  wardrobe,
  recentGenerated,
  savedOutfits,
  onQuickOccasion,
  onQuickPrompt,
  onOpenAddItem,
  onSelectOutfit,
  onOpenSavedLooks,
  onOpenAvatar,
}) => {
  const featured = recentGenerated[0];
  const availableCount = wardrobe.filter((w) => w.available).length;
  const favCount = wardrobe.filter((w) => w.favorite).length;
  const firstName = profile.displayName.split(' ')[0] || 'there';

  const resolveItems = (ids: string[]) =>
    ids.map((id) => wardrobe.find((w) => w.id === id)).filter((x): x is WardrobeItem => Boolean(x));

  return (
    <div className="space-y-8 pb-6">
      {/* Editorial Hero Split */}
      <section className="grid gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-[#E4E1DA] bg-white p-6 sm:p-8">
          <div>
            <p className="text-xs text-[#78736B]">
              {isDemo ? 'Sample wardrobe mode' : 'Personal wardrobe'} · {availableCount} available pieces
            </p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#171614] leading-[1.08]">
              Good to see you, {firstName}.
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#5C5852]">
              Describe the moment or choose an occasion. Atelier builds compatible outfits from the pieces you own using colour harmony, proportion, formality, and weather rules.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onQuickPrompt('Smart-casual outfits for a dinner date, neutral colours, avoid red sneakers.')}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#171614] px-5 py-2.5 text-sm font-medium text-[#FAF9F7] hover:bg-[#2E2B27] transition-colors whitespace-nowrap"
              >
                <span>Generate outfits</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenAddItem}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-4 py-2.5 text-sm font-medium text-[#171614] hover:bg-[#F2F0EC] transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add clothing</span>
              </button>
            </div>

            {/* Clean inline wardrobe overview */}
            <div className="pt-4 border-t border-[#E4E1DA] grid grid-cols-3 gap-4">
              <div>
                <p className="font-mono text-xl font-medium tabular-nums text-[#171614]">{wardrobe.length}</p>
                <p className="text-xs text-[#78736B]">Total pieces</p>
              </div>
              <div>
                <p className="font-mono text-xl font-medium tabular-nums text-[#171614]">{savedOutfits.length}</p>
                <p className="text-xs text-[#78736B]">Saved looks</p>
              </div>
              <div>
                <p className="font-mono text-xl font-medium tabular-nums text-[#171614]">{favCount}</p>
                <p className="text-xs text-[#78736B]">Favourites</p>
              </div>
            </div>
          </div>
        </div>

        {/* Avatar featuring latest top outfit */}
        <div className="lg:col-span-5 rounded-2xl border border-[#E4E1DA] bg-[#F2F0EC] p-5 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#78736B]">
                {featured ? `Featured look · ${featured.score}/100` : 'Avatar preview'}
              </p>
              <p className="text-sm font-medium text-[#171614] truncate">
                {featured ? featured.styleSummary : avatar.name}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAvatar}
              className="min-h-[36px] text-xs font-medium text-[#5C4F3A] hover:underline whitespace-nowrap shrink-0"
            >
              Customize
            </button>
          </div>

          <button
            type="button"
            onClick={() => (featured ? onSelectOutfit(featured) : onOpenAvatar())}
            aria-label={featured ? 'Inspect featured outfit' : 'Customize avatar'}
            className="my-2 flex-1 flex items-center justify-center w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] rounded-xl"
          >
            <LayeredAvatar
              avatar={avatar}
              items={featured?.items ?? []}
              pose="editorial"
              size="md"
              showCaption
            />
          </button>

          {featured && (
            <div className="w-full flex items-center justify-between pt-2 border-t border-[#E4E1DA]">
              <div className="flex items-center gap-1.5">
                {featured.paletteHexes.map((hex) => (
                  <span key={hex} className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
                ))}
              </div>
              <button
                type="button"
                onClick={() => onSelectOutfit(featured)}
                className="text-xs font-medium text-[#171614] hover:underline"
              >
                View breakdown
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Suggested occasions */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-display text-2xl font-semibold text-[#171614]">Dress for an occasion</h2>
          <span className="text-xs text-[#78736B]">{OCCASION_LIST.length} presets</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {OCCASION_LIST.map((occ) => (
            <button
              key={occ.id}
              type="button"
              onClick={() => onQuickOccasion(occ.id)}
              className="group min-h-[58px] rounded-xl border border-[#E4E1DA] bg-white px-3.5 py-2.5 text-left hover:border-[#171614] transition-colors flex flex-col justify-center"
            >
              <span className="text-sm font-medium text-[#171614]">{occ.label}</span>
              <span className="text-[11px] text-[#78736B] truncate">{occ.description}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Recently generated outfits */}
      {recentGenerated.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="font-display text-2xl font-semibold text-[#171614]">Recently generated</h2>
            <span className="text-xs text-[#78736B]">Ranked by compatibility</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentGenerated.slice(0, 3).map((outfit) => (
              <button
                key={outfit.id}
                type="button"
                onClick={() => onSelectOutfit(outfit)}
                className="rounded-2xl border border-[#E4E1DA] bg-white p-4 text-left hover:border-[#171614] transition-colors flex flex-col"
              >
                <div className="flex items-center justify-between text-xs text-[#78736B]">
                  <span className="capitalize">{outfit.occasion.replace('_', ' ')}</span>
                  <span className="font-mono tabular-nums font-medium text-[#171614]">{outfit.score}/100</span>
                </div>
                <p className="mt-1 text-sm font-medium text-[#171614] line-clamp-1">{outfit.styleSummary}</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {outfit.items.slice(0, 3).map((item) => (
                    <div key={item.id} className="aspect-square overflow-hidden rounded-lg bg-[#F2F0EC]">
                      <GarmentThumbnail item={item} />
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-[#5C5852] line-clamp-2">{outfit.explanation}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recently saved looks */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-display text-2xl font-semibold text-[#171614]">Recently saved looks</h2>
          <button
            type="button"
            onClick={onOpenSavedLooks}
            className="text-xs font-medium text-[#5C4F3A] hover:underline"
          >
            Open saved looks
          </button>
        </div>
        {savedOutfits.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8D4CC] bg-[#F2F0EC]/50 p-6 text-center">
            <p className="text-sm text-[#5C5852]">No saved outfits yet.</p>
            <p className="mt-1 text-xs text-[#78736B]">Swipe right or tap Save look on any generated recommendation.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedOutfits.slice(0, 3).map((look) => {
              const items = resolveItems(look.itemIds);
              return (
                <button
                  key={look.id}
                  type="button"
                  onClick={onOpenSavedLooks}
                  className="rounded-2xl border border-[#E4E1DA] bg-white p-4 text-left hover:border-[#171614] transition-colors"
                >
                  <div className="flex items-center justify-between text-xs text-[#78736B]">
                    <span className="capitalize">{look.occasion.replace('_', ' ')}</span>
                    <span className="font-mono tabular-nums text-[#171614]">{look.score}/100</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#171614] truncate">{look.title}</p>
                  <div className="mt-3 flex gap-2">
                    {items.slice(0, 4).map((it) => (
                      <div key={it.id} className="h-12 w-12 overflow-hidden rounded-lg bg-[#F2F0EC]">
                        <GarmentThumbnail item={it} />
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
