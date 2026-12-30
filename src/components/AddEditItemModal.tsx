import React, { useRef, useState } from 'react';
import { Camera, Loader2, Upload, X } from 'lucide-react';
import { ALL_STYLES, CATEGORY_LIST, COLOR_DICTIONARY, OCCASION_LIST } from '../engine/taxonomy';
import { classifyGarmentPhoto } from '../services/aiClient';
import { compressImageFile, IMAGE_STORAGE_MODE, saveLocalImage } from '../services/imageStorage';
import { makeSafeId } from '../services/dataStore';
import type {
  FitType,
  GarmentCategory,
  OccasionId,
  PatternType,
  SilhouetteType,
  StyleId,
  WardrobeItem,
  WeatherCondition,
} from '../types/fashion';

interface AddEditItemModalProps {
  ownerId: string;
  initialItem?: WardrobeItem | null;
  onSave: (item: WardrobeItem, isEdit: boolean) => Promise<void> | void;
  onClose: () => void;
}

const COLOR_PRESETS = [
  'Black', 'Charcoal', 'White', 'Cream', 'Beige', 'Sand', 'Camel', 'Brown',
  'Espresso', 'Navy', 'Indigo', 'Light Blue', 'Olive', 'Sage', 'Forest',
  'Burgundy', 'Red', 'Rust', 'Pink', 'Silver',
];

const PATTERN_OPTIONS: PatternType[] = [
  'solid', 'striped', 'checked', 'floral', 'geometric', 'abstract', 'animal_print', 'camouflage', 'textured',
];

const FIT_OPTIONS: FitType[] = ['slim', 'fitted', 'regular', 'relaxed', 'oversized', 'tailored', 'flowing'];
const SILHOUETTE_OPTIONS: SilhouetteType[] = ['streamlined', 'straight', 'tapered', 'wide_leg', 'boxy', 'a_line', 'structured', 'draped'];
const WEATHER_OPTIONS: WeatherCondition[] = ['hot', 'warm', 'mild', 'cool', 'cold', 'rainy', 'windy', 'sunny'];

export const AddEditItemModal: React.FC<AddEditItemModalProps> = ({
  ownerId,
  initialItem,
  onSave,
  onClose,
}) => {
  const isEdit = Boolean(initialItem);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initialItem?.name ?? '');
  const [category, setCategory] = useState<GarmentCategory>(initialItem?.category ?? 'shirts');
  const [subcategory, setSubcategory] = useState(initialItem?.subcategory ?? '');
  const [brand, setBrand] = useState(initialItem?.brand ?? '');
  const [primaryColor, setPrimaryColor] = useState(initialItem?.primaryColor ?? 'Cream');
  const [primaryHex, setPrimaryHex] = useState(initialItem?.primaryHex ?? '#EFE8D8');
  const [formality, setFormality] = useState<1 | 2 | 3 | 4 | 5>(initialItem?.formality ?? 3);
  const [fit, setFit] = useState<FitType>(initialItem?.fit ?? 'regular');
  const [silhouette, setSilhouette] = useState<SilhouetteType>(initialItem?.silhouette ?? 'straight');
  const [pattern, setPattern] = useState<PatternType>(initialItem?.pattern ?? 'solid');
  const [fabric, setFabric] = useState(initialItem?.fabric ?? '');
  const [texture, setTexture] = useState(initialItem?.texture ?? '');
  const [styleTags, setStyleTags] = useState<StyleId[]>(initialItem?.styleTags ?? ['minimalist', 'smart_casual']);
  const [occasions, setOccasions] = useState<OccasionId[]>(initialItem?.occasions ?? ['casual', 'smart_casual', 'everyday']);
  const [weather, setWeather] = useState<WeatherCondition[]>(initialItem?.weather ?? ['mild', 'warm']);
  const [notes, setNotes] = useState(initialItem?.notes ?? '');
  const [available, setAvailable] = useState(initialItem?.available ?? true);
  const [favorite, setFavorite] = useState(initialItem?.favorite ?? false);

  const [imageRef, setImageRef] = useState(initialItem?.imageRef ?? '');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(
    initialItem?.imageRef && !initialItem.imageRef.startsWith('idb:') ? initialItem.imageRef : null
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setAiNote(null);

    try {
      const compressed = await compressImageFile(file);
      const localId = makeSafeId('img');
      const ref = await saveLocalImage(localId, compressed.blob);
      setImageRef(ref);
      setPreviewDataUrl(`data:${compressed.mimeType};base64,${compressed.base64}`);

      // Optional AI-assisted classification (editable before saving!)
      setAnalyzing(true);
      const result = await classifyGarmentPhoto(compressed.base64, compressed.mimeType);
      setConfidence(result.confidence.overall);
      if (result.source === 'gemini') {
        if (result.name && !name) setName(result.name);
        setCategory(result.category);
        if (result.subcategory) setSubcategory(result.subcategory);
        setPrimaryColor(result.primaryColor);
        setPrimaryHex(result.primaryHex);
        setPattern(result.pattern);
        if (result.fabric && result.fabric !== 'unknown') setFabric(result.fabric);
        if (result.texture && result.texture !== 'unknown') setTexture(result.texture);
        setFit(result.fit);
        setFormality(result.formality);
        if (result.styleTags.length > 0) setStyleTags(result.styleTags);
        if (result.occasions.length > 0) setOccasions(result.occasions);
        setAiNote(result.note ?? 'Suggested from your photo — review and adjust any field before saving.');
      } else {
        setAiNote(result.note ?? 'Photo saved locally. Please enter garment attributes manually.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setAnalyzing(false);
    }
  };

  const selectColorPreset = (label: string) => {
    setPrimaryColor(label);
    const dict = COLOR_DICTIONARY[label.toLowerCase()];
    if (dict) setPrimaryHex(dict.hex);
  };

  const toggleArr = <T extends string>(arr: T[], val: T, setter: (next: T[]) => void) => {
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a garment name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const item: WardrobeItem = {
        id: initialItem?.id ?? makeSafeId('item'),
        ownerId,
        name: name.trim().slice(0, 100),
        category,
        subcategory: subcategory.trim() || undefined,
        brand: brand.trim() || undefined,
        notes: notes.trim() || undefined,
        imageRef: imageRef || undefined,
        imageStorageKind: imageRef.startsWith('idb:')
          ? 'indexeddb'
          : imageRef
          ? 'asset'
          : 'none',
        primaryColor: primaryColor.trim() || 'Grey',
        primaryHex: /^#[0-9a-fA-F]{6}$/.test(primaryHex) ? primaryHex.toUpperCase() : '#8A8B8E',
        formality,
        styleTags,
        occasions,
        fit,
        silhouette,
        pattern,
        fabric: fabric.trim() || undefined,
        texture: texture.trim() || undefined,
        weather,
        favorite,
        available,
        wearCount: initialItem?.wearCount ?? 0,
        lastWornAt: initialItem?.lastWornAt,
      };
      await onSave(item, isEdit);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save clothing item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Edit garment' : 'Add garment'}
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-3xl bg-[#FAF9F7] sm:rounded-2xl border border-[#E4E1DA]">
        <div className="flex items-center justify-between border-b border-[#E4E1DA] px-5 py-4">
          <h2 className="font-display text-2xl font-semibold text-[#171614]">
            {isEdit ? 'Edit garment' : 'Add to closet'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garment form"
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F2F0EC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Photo upload & AI identification */}
          <div className="rounded-xl border border-dashed border-[#CFCAC0] bg-[#F2F0EC]/70 p-4">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
              id="garment-photo-input"
            />
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white border border-[#E4E1DA] flex items-center justify-center">
                {previewDataUrl ? (
                  <img src={previewDataUrl} alt="Uploaded preview" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-6 w-6 text-[#78736B]" aria-hidden="true" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#171614] px-3.5 py-2 text-xs font-medium text-[#FAF9F7] hover:bg-[#2E2B27]"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{previewDataUrl ? 'Replace photo' : 'Take or upload photo'}</span>
                </button>
                <p className="mt-1.5 text-[11px] leading-snug text-[#78736B]">
                  JPEG/PNG/WebP · compressed locally ({IMAGE_STORAGE_MODE.label}).
                </p>
              </div>
            </div>
            {analyzing && (
              <div className="mt-3 flex items-center gap-2 text-xs text-[#5C5852]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Analyzing garment attributes...</span>
              </div>
            )}
            {aiNote && (
              <p className="mt-3 text-xs text-[#5C5852]">
                {aiNote}
                {confidence !== null && confidence > 0 && (
                  <span className="ml-1 font-mono tabular-nums text-[#78736B]">
                    ({Math.round(confidence * 100)}% confidence)
                  </span>
                )}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#5C5852]">Garment name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Cream Merino Crewneck"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D8D4CC] bg-white px-3.5 text-sm outline-none focus:border-[#171614]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GarmentCategory)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D8D4CC] bg-white px-3 text-sm outline-none focus:border-[#171614]"
              >
                {CATEGORY_LIST.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Brand (optional)</span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Optional"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D8D4CC] bg-white px-3.5 text-sm outline-none focus:border-[#171614]"
              />
            </label>
          </div>

          {/* Color picker */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#5C5852]">Primary colour</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Primary colour hex"
                  value={primaryHex}
                  onChange={(e) => setPrimaryHex(e.target.value.toUpperCase())}
                  className="h-6 w-8 cursor-pointer rounded border border-[#D8D4CC]"
                />
                <input
                  type="text"
                  aria-label="Primary colour name"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-28 rounded-lg border border-[#D8D4CC] bg-white px-2 py-1 text-xs"
                />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {COLOR_PRESETS.map((c) => {
                const hex = COLOR_DICTIONARY[c.toLowerCase()]?.hex ?? '#888888';
                const active = primaryColor.toLowerCase() === c.toLowerCase();
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => selectColorPreset(c)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition-colors ${
                      active ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                    }`}
                  >
                    <span className="h-2.5 w-2.5 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Formality slider */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#5C5852]">Formality rating</span>
              <span className="font-mono tabular-nums text-[#171614]">{formality} / 5</span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {([1, 2, 3, 4, 5] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setFormality(lvl)}
                  className={`min-h-[38px] rounded-lg border text-xs font-medium tabular-nums ${
                    formality === lvl
                      ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]'
                      : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Fit</span>
              <select
                value={fit}
                onChange={(e) => setFit(e.target.value as FitType)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-white px-2.5 text-sm capitalize"
              >
                {FIT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Silhouette</span>
              <select
                value={silhouette}
                onChange={(e) => setSilhouette(e.target.value as SilhouetteType)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-white px-2.5 text-sm capitalize"
              >
                {SILHOUETTE_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Pattern</span>
              <select
                value={pattern}
                onChange={(e) => setPattern(e.target.value as PatternType)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-white px-2.5 text-sm capitalize"
              >
                {PATTERN_OPTIONS.map((p) => <option key={p} value={p}>{p.replace('_', ' ')}</option>)}
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Fabric</span>
              <input
                type="text"
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                placeholder="e.g., linen, wool, cotton"
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-white px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Texture</span>
              <input
                type="text"
                value={texture}
                onChange={(e) => setTexture(e.target.value)}
                placeholder="e.g., fine knit, twill, smooth"
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-white px-3 text-sm"
              />
            </label>
          </div>

          <div>
            <span className="text-xs font-medium text-[#5C5852]">Style tags</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ALL_STYLES.slice(0, 12).map((s) => {
                const active = styleTags.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleArr(styleTags, s.id, setStyleTags)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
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
            <span className="text-xs font-medium text-[#5C5852]">Occasions</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {OCCASION_LIST.map((o) => {
                const active = occasions.includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => toggleArr(occasions, o.id, setOccasions)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      active ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                    }`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-[#5C5852]">Weather suitability</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {WEATHER_OPTIONS.map((w) => {
                const active = weather.includes(w);
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => toggleArr(weather, w, setWeather)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs capitalize ${
                      active ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                    }`}
                  >
                    {w}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#5C5852]">Notes (optional)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Care notes, tailoring details, or pairing reminders..."
              className="mt-1 w-full rounded-xl border border-[#D8D4CC] bg-white px-3 py-2 text-sm outline-none focus:border-[#171614]"
            />
          </label>

          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} className="h-4 w-4 accent-[#171614]" />
              <span>Available to wear</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} className="h-4 w-4 accent-[#171614]" />
              <span>Favourite</span>
            </label>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-[#8C342B]/30 bg-[#8C342B]/5 p-3 text-xs text-[#8C342B]">
              {error}
            </p>
          )}

          <div className="flex gap-3 pt-2 pb-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-[#D8D4CC] bg-white text-sm font-medium text-[#171614]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || analyzing}
              className="min-h-[46px] flex-[2] rounded-xl bg-[#171614] text-sm font-medium text-[#FAF9F7] disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Add garment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
