import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Grid,
  Heart,
  List,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_LIST, CATEGORY_META } from '../engine/taxonomy';
import type {
  AvatarConfig,
  GarmentCategory,
  OutfitHistoryEntry,
  SavedOutfit,
  WardrobeItem,
} from '../types/fashion';
import { GarmentThumbnail } from './GarmentThumbnail';
import { LayeredAvatar } from './LayeredAvatar';

interface ClosetScreenProps {
  avatar: AvatarConfig;
  wardrobe: WardrobeItem[];
  savedOutfits: SavedOutfit[];
  history: OutfitHistoryEntry[];
  initialTab?: 'clothes' | 'saved' | 'history';
  onAddItem: () => void;
  onEditItem: (item: WardrobeItem) => void;
  onDeleteItem: (item: WardrobeItem) => void;
  onToggleFavorite: (item: WardrobeItem) => void;
  onToggleAvailable: (item: WardrobeItem) => void;
  onMarkItemWorn: (item: WardrobeItem) => void;
  onDeleteSavedOutfit: (outfitId: string) => void;
  onUpdateSavedNotes: (outfitId: string, notes: string) => void;
  onMarkSavedWorn: (outfit: SavedOutfit) => void;
}

export const ClosetScreen: React.FC<ClosetScreenProps> = ({
  avatar,
  wardrobe,
  savedOutfits,
  history,
  initialTab = 'clothes',
  onAddItem,
  onEditItem,
  onDeleteItem,
  onToggleFavorite,
  onToggleAvailable,
  onMarkItemWorn,
  onDeleteSavedOutfit,
  onUpdateSavedNotes,
  onMarkSavedWorn,
}) => {
  const [section, setSection] = useState<'clothes' | 'saved' | 'history'>(initialTab);
  useEffect(() => {
    setSection(initialTab);
  }, [initialTab]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<GarmentCategory | 'all' | 'favorites'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'wears' | 'formality'>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedItem, setSelectedItem] = useState<WardrobeItem | null>(null);
  const [selectedSaved, setSelectedSaved] = useState<SavedOutfit | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = wardrobe.filter((item) => {
      if (categoryFilter === 'favorites' && !item.favorite) return false;
      if (categoryFilter !== 'all' && categoryFilter !== 'favorites' && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.primaryColor.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.brand ?? '').toLowerCase().includes(q) ||
        (item.fabric ?? '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'wears') return b.wearCount - a.wearCount;
      if (sortBy === 'formality') return b.formality - a.formality;
      return 0;
    });
  }, [wardrobe, search, categoryFilter, sortBy]);

  const activeItemCategories = useMemo(() => {
    const set = new Set(wardrobe.map((w) => w.category));
    return CATEGORY_LIST.filter((c) => set.has(c.id));
  }, [wardrobe]);

  const resolveItems = (ids: string[]) =>
    ids.map((id) => wardrobe.find((w) => w.id === id)).filter((x): x is WardrobeItem => Boolean(x));

  const outfitsContainingItem = (itemId: string) =>
    savedOutfits.filter((o) => o.itemIds.includes(itemId));

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-semibold text-[#171614]">My closet</h1>
          <p className="mt-1 text-sm text-[#5C5852]">
            {wardrobe.length} garments · {savedOutfits.length} saved looks
          </p>
        </div>
        <button
          type="button"
          onClick={onAddItem}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#171614] px-4 text-sm font-medium text-[#FAF9F7] hover:bg-[#2E2B27] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Add garment</span>
        </button>
      </div>

      {/* Section segmented tabs */}
      <div className="inline-flex rounded-xl bg-[#EFECE5] p-1">
        {(
          [
            { id: 'clothes', label: `My clothes (${wardrobe.length})` },
            { id: 'saved', label: `Saved looks (${savedOutfits.length})` },
            { id: 'history', label: `History (${history.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
              section === tab.id ? 'bg-white text-[#171614] shadow-sm' : 'text-[#5C5852] hover:text-[#171614]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {section === 'clothes' && (
        <div className="space-y-4">
          {/* Search + Sort + View toggle */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78736B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search garment, colour, fabric..."
                aria-label="Search wardrobe"
                className="min-h-[44px] w-full rounded-xl border border-[#D8D4CC] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#171614]"
              />
            </div>

            <select
              aria-label="Sort wardrobe"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="min-h-[44px] rounded-xl border border-[#D8D4CC] bg-white px-3 text-xs text-[#171614]"
            >
              <option value="recent">Recently added</option>
              <option value="name">Name (A–Z)</option>
              <option value="wears">Most worn</option>
              <option value="formality">Formality</option>
            </select>

            <div className="flex rounded-xl border border-[#D8D4CC] bg-white p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode('grid')}
                className={`flex h-10 w-10 items-center justify-center rounded-lg ${viewMode === 'grid' ? 'bg-[#171614] text-white' : 'text-[#5C5852]'}`}
              >
                <Grid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setViewMode('list')}
                className={`flex h-10 w-10 items-center justify-center rounded-lg ${viewMode === 'list' ? 'bg-[#171614] text-white' : 'text-[#5C5852]'}`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Category filter row */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                categoryFilter === 'all' ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('favorites')}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                categoryFilter === 'favorites' ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
              }`}
            >
              Favourites
            </button>
            {activeItemCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(c.id)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  categoryFilter === c.id ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8D4CC] bg-[#F2F0EC]/50 p-10 text-center">
              <p className="text-sm font-medium text-[#171614]">No garments match this view</p>
              <p className="mt-1 text-xs text-[#78736B]">Try clearing your search or add a new clothing piece.</p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="group flex flex-col rounded-2xl border border-[#E4E1DA] bg-white overflow-hidden text-left hover:border-[#171614] transition-colors"
                >
                  <div className="relative aspect-square w-full bg-[#F2F0EC] overflow-hidden">
                    <GarmentThumbnail item={item} />
                    {!item.available && (
                      <div className="absolute inset-0 bg-white/70 flex items-center justify-center text-xs font-medium text-[#8C342B]">
                        Unavailable
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="text-sm font-medium text-[#171614] truncate">{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-[#78736B] truncate">
                      {item.primaryColor} · {CATEGORY_META[item.category].label} · <span className="font-mono tabular-nums">{item.formality}/5</span>
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-[#E4E1DA] rounded-2xl border border-[#E4E1DA] bg-white overflow-hidden">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="flex w-full items-center gap-3 p-3 text-left hover:bg-[#FAF9F7] transition-colors"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#F2F0EC]">
                    <GarmentThumbnail item={item} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#171614] truncate">{item.name}</p>
                    <p className="text-xs text-[#78736B] truncate">
                      {item.primaryColor} · {CATEGORY_META[item.category].label} · {item.fit} · Worn {item.wearCount}x
                    </p>
                  </div>
                  {item.favorite && <Heart className="h-4 w-4 fill-[#5C4F3A] text-[#5C4F3A] shrink-0" />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'saved' && (
        savedOutfits.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8D4CC] bg-[#F2F0EC]/50 p-10 text-center">
            <p className="text-sm font-medium text-[#171614]">No saved outfits yet</p>
            <p className="mt-1 text-xs text-[#78736B]">Generate outfits and swipe right or tap Save to build your lookbook.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {savedOutfits.map((outfit) => {
              const items = resolveItems(outfit.itemIds);
              return (
                <button
                  key={outfit.id}
                  type="button"
                  onClick={() => {
                    setSelectedSaved(outfit);
                    setNoteDraft(outfit.notes ?? '');
                  }}
                  className="rounded-2xl border border-[#E4E1DA] bg-white p-4 text-left hover:border-[#171614] transition-colors"
                >
                  <div className="flex items-center justify-between text-xs text-[#78736B]">
                    <span className="capitalize">{outfit.occasion.replace('_', ' ')}</span>
                    <span className="font-mono tabular-nums text-[#171614]">{outfit.score}/100</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#171614] truncate">{outfit.title}</p>
                  <div className="mt-3 grid grid-cols-4 gap-1.5">
                    {items.slice(0, 4).map((it) => (
                      <div key={it.id} className="aspect-square overflow-hidden rounded-lg bg-[#F2F0EC]">
                        <GarmentThumbnail item={it} />
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[11px] text-[#78736B]">
                    {items.length} pieces · Worn <span className="font-mono tabular-nums">{outfit.wearCount}</span>x
                  </p>
                </button>
              );
            })}
          </div>
        )
      )}

      {section === 'history' && (
        history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8D4CC] bg-[#F2F0EC]/50 p-10 text-center">
            <p className="text-sm font-medium text-[#171614]">No outfit history yet</p>
            <p className="mt-1 text-xs text-[#78736B]">Marking an outfit as worn tracks usage so recommendations keep rotating fresh combinations.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E4E1DA] rounded-2xl border border-[#E4E1DA] bg-white">
            {history.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#171614] truncate">{entry.title}</p>
                  <p className="text-xs text-[#78736B] capitalize">
                    {entry.occasion.replace('_', ' ')} · {entry.itemIds.length} pieces
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#78736B] shrink-0">
                  {new Date(entry.wornAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )
      )}

      {/* Item Detail Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedItem.name}
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl bg-[#FAF9F7] sm:rounded-2xl border border-[#E4E1DA] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#78736B]">{CATEGORY_META[selectedItem.category].label}</p>
                <h2 className="font-display text-3xl font-semibold text-[#171614]">{selectedItem.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close item details"
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F2F0EC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="aspect-square w-full max-h-64 overflow-hidden rounded-xl bg-[#F2F0EC]">
              <GarmentThumbnail item={selectedItem} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-white border border-[#E4E1DA] p-2.5">
                <p className="text-[#78736B]">Colour</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-medium text-[#171614]">
                  <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: selectedItem.primaryHex }} />
                  {selectedItem.primaryColor}
                </p>
              </div>
              <div className="rounded-lg bg-white border border-[#E4E1DA] p-2.5">
                <p className="text-[#78736B]">Formality</p>
                <p className="mt-0.5 font-mono tabular-nums font-medium text-[#171614]">{selectedItem.formality} / 5</p>
              </div>
              <div className="rounded-lg bg-white border border-[#E4E1DA] p-2.5">
                <p className="text-[#78736B]">Fit &amp; fabric</p>
                <p className="mt-0.5 font-medium text-[#171614] capitalize">{selectedItem.fit}{selectedItem.fabric ? ` · ${selectedItem.fabric}` : ''}</p>
              </div>
              <div className="rounded-lg bg-white border border-[#E4E1DA] p-2.5">
                <p className="text-[#78736B]">Usage</p>
                <p className="mt-0.5 font-mono tabular-nums font-medium text-[#171614]">Worn {selectedItem.wearCount} times</p>
              </div>
            </div>

            {selectedItem.notes && (
              <p className="text-xs text-[#5C5852] leading-relaxed">{selectedItem.notes}</p>
            )}

            {outfitsContainingItem(selectedItem.id).length > 0 && (
              <div>
                <p className="text-xs font-medium text-[#78736B] mb-1">Saved looks using this piece</p>
                <ul className="space-y-1 text-xs text-[#171614]">
                  {outfitsContainingItem(selectedItem.id).map((o) => (
                    <li key={o.id}>• {o.title}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(selectedItem);
                  setSelectedItem({ ...selectedItem, favorite: !selectedItem.favorite });
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D8D4CC] bg-white text-xs font-medium"
              >
                <Heart className={`h-3.5 w-3.5 ${selectedItem.favorite ? 'fill-[#5C4F3A] text-[#5C4F3A]' : ''}`} />
                <span>{selectedItem.favorite ? 'Unfavourite' : 'Favourite'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleAvailable(selectedItem);
                  setSelectedItem({ ...selectedItem, available: !selectedItem.available });
                }}
                className="min-h-[42px] rounded-xl border border-[#D8D4CC] bg-white text-xs font-medium"
              >
                {selectedItem.available ? 'Mark unavailable' : 'Mark available'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onMarkItemWorn(selectedItem);
                  setSelectedItem({ ...selectedItem, wearCount: selectedItem.wearCount + 1 });
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D8D4CC] bg-white text-xs font-medium"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Log wear</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedItem;
                  setSelectedItem(null);
                  onEditItem(target);
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#171614] text-[#FAF9F7] text-xs font-medium"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onDeleteItem(selectedItem);
                setSelectedItem(null);
              }}
              className="min-h-[40px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#8C342B] hover:bg-[#8C342B]/5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete from closet</span>
            </button>
          </div>
        </div>
      )}

      {/* Saved Outfit Modal */}
      {selectedSaved && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedSaved.title}
        >
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl bg-[#FAF9F7] sm:rounded-2xl border border-[#E4E1DA] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#78736B] capitalize">
                  {selectedSaved.occasion.replace('_', ' ')} · <span className="font-mono tabular-nums">{selectedSaved.score}/100</span>
                </p>
                <h2 className="font-display text-2xl font-semibold text-[#171614]">{selectedSaved.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSaved(null)}
                aria-label="Close saved look"
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F2F0EC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F2F0EC] py-3 flex justify-center">
              <LayeredAvatar avatar={avatar} items={resolveItems(selectedSaved.itemIds)} pose="editorial" size="md" showCaption />
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Notes</span>
              <textarea
                rows={2}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onBlur={() => onUpdateSavedNotes(selectedSaved.id, noteDraft)}
                placeholder="Where you wore this or styling tweaks..."
                className="mt-1 w-full rounded-xl border border-[#D8D4CC] bg-white px-3 py-2 text-xs"
              />
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onMarkSavedWorn(selectedSaved);
                  setSelectedSaved({ ...selectedSaved, wearCount: selectedSaved.wearCount + 1 });
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-[#171614] text-xs font-medium text-[#FAF9F7]"
              >
                Mark as worn
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSavedOutfit(selectedSaved.id);
                  setSelectedSaved(null);
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[#8C342B]/30 text-xs font-medium text-[#8C342B]"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
