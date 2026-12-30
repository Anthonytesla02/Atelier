import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import type { AvatarConfig, OutfitCandidate, WardrobeItem } from '../types/fashion';
import { LayeredAvatar } from './LayeredAvatar';

interface AvatarScreenProps {
  avatar: AvatarConfig;
  recentOutfits: OutfitCandidate[];
  wardrobe: WardrobeItem[];
  onSaveAvatar: (next: AvatarConfig) => Promise<void> | void;
}

const SKIN_TONES = ['#F7E2D0', '#F0CEB3', '#DFB695', '#C89B7B', '#AE7D59', '#8C5B3D', '#663E28', '#442819'];
const HAIR_COLORS = ['#181513', '#2E221B', '#543A28', '#8B623D', '#B69467', '#9A5434', '#A7A49E', '#E3D4B3'];
const HAIRSTYLES: { id: AvatarConfig['hairstyle']; label: string }[] = [
  { id: 'short_crop', label: 'Short crop' },
  { id: 'buzz', label: 'Buzz' },
  { id: 'side_part', label: 'Side part' },
  { id: 'slick_back', label: 'Slick back' },
  { id: 'curly', label: 'Curly' },
  { id: 'afro', label: 'Afro' },
  { id: 'bob', label: 'Bob' },
  { id: 'long_wave', label: 'Long wave' },
  { id: 'bun', label: 'Low bun' },
  { id: 'braids', label: 'Braids' },
];

export const AvatarScreen: React.FC<AvatarScreenProps> = ({
  avatar,
  recentOutfits,
  onSaveAvatar,
}) => {
  const [draft, setDraft] = useState<AvatarConfig>(avatar);
  useEffect(() => {
    setDraft(avatar);
  }, [avatar]);
  const [pose, setPose] = useState<'front' | 'editorial'>('front');
  const [previewOutfitIdx, setPreviewOutfitIdx] = useState<number>(recentOutfits.length > 0 ? 0 : -1);
  useEffect(() => {
    if (previewOutfitIdx === -1 && recentOutfits.length > 0) {
      setPreviewOutfitIdx(0);
    } else if (previewOutfitIdx >= recentOutfits.length) {
      setPreviewOutfitIdx(recentOutfits.length > 0 ? 0 : -1);
    }
  }, [recentOutfits.length, previewOutfitIdx]);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeItems = previewOutfitIdx >= 0 ? recentOutfits[previewOutfitIdx]?.items ?? [] : [];

  const handleSave = async () => {
    await onSaveAvatar(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-semibold text-[#171614]">My avatar</h1>
          <p className="mt-1 text-sm text-[#5C5852]">
            Inclusive layered style preview — updates live with every generated look.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#171614] px-5 text-sm font-medium text-[#FAF9F7] hover:bg-[#2E2B27]"
        >
          {savedNotice && <Check className="h-4 w-4" />}
          <span>{savedNotice ? 'Saved' : 'Save avatar'}</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Live Preview Canvas */}
        <div className="lg:col-span-5 rounded-2xl border border-[#E4E1DA] bg-[#F2F0EC] p-5 flex flex-col items-center">
          <LayeredAvatar avatar={draft} items={activeItems} pose={pose} size="lg" showCaption />

          <div className="mt-4 flex items-center gap-1 rounded-xl bg-[#E6E2DA] p-1">
            <button
              type="button"
              onClick={() => setPose('front')}
              className={`min-h-[36px] rounded-lg px-4 text-xs font-medium ${pose === 'front' ? 'bg-white text-[#171614]' : 'text-[#5C5852]'}`}
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => setPose('editorial')}
              className={`min-h-[36px] rounded-lg px-4 text-xs font-medium ${pose === 'editorial' ? 'bg-white text-[#171614]' : 'text-[#5C5852]'}`}
            >
              3/4 stance
            </button>
          </div>

          {recentOutfits.length > 0 && (
            <div className="mt-4 w-full">
              <label className="block text-xs text-[#5C5852] mb-1">Preview outfit</label>
              <select
                value={previewOutfitIdx}
                onChange={(e) => setPreviewOutfitIdx(Number(e.target.value))}
                className="min-h-[40px] w-full rounded-xl border border-[#D8D4CC] bg-white px-3 text-xs"
              >
                <option value={-1}>Base mannequin (no garments)</option>
                {recentOutfits.map((o, idx) => (
                  <option key={o.id} value={idx}>
                    {o.styleSummary} ({o.score}/100)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Customization Controls */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E4E1DA] bg-white p-5 space-y-5">
          <label className="block">
            <span className="text-xs font-medium text-[#5C5852]">Avatar name</span>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-3 text-sm"
            />
          </label>

          <div>
            <p className="text-xs font-medium text-[#5C5852] mb-2">Skin tone</p>
            <div className="flex flex-wrap gap-2.5">
              {SKIN_TONES.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  aria-label={`Skin tone ${tone}`}
                  onClick={() => setDraft({ ...draft, skinTone: tone })}
                  className={`h-9 w-9 rounded-full border-2 transition-transform ${
                    draft.skinTone === tone ? 'border-[#171614] scale-110' : 'border-black/10'
                  }`}
                  style={{ backgroundColor: tone }}
                />
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-[#5C5852] mb-2">Body frame</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['slim', 'balanced', 'athletic', 'broad', 'curvy'] as AvatarConfig['bodyFrame'][]).map((frame) => (
                  <button
                    key={frame}
                    type="button"
                    onClick={() => setDraft({ ...draft, bodyFrame: frame })}
                    className={`min-h-[38px] rounded-lg border text-xs capitalize ${
                      draft.bodyFrame === frame ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                    }`}
                  >
                    {frame}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#5C5852] mb-2">Height proportion</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['petite', 'average', 'tall'] as AvatarConfig['heightProportion'][]).map((hp) => (
                  <button
                    key={hp}
                    type="button"
                    onClick={() => setDraft({ ...draft, heightProportion: hp })}
                    className={`min-h-[38px] rounded-lg border text-xs capitalize ${
                      draft.heightProportion === hp ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                    }`}
                  >
                    {hp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#5C5852] mb-2">Hairstyle</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {HAIRSTYLES.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, hairstyle: h.id })}
                  className={`min-h-[38px] rounded-lg border text-xs px-2 ${
                    draft.hairstyle === h.id ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#5C5852] mb-2">Hair colour</p>
            <div className="flex flex-wrap gap-2.5">
              {HAIR_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={`Hair colour ${col}`}
                  onClick={() => setDraft({ ...draft, hairColor: col })}
                  className={`h-8 w-8 rounded-full border-2 transition-transform ${
                    draft.hairColor === col ? 'border-[#171614] scale-110' : 'border-black/10'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Face shape</span>
              <select
                value={draft.faceShape}
                onChange={(e) => setDraft({ ...draft, faceShape: e.target.value as AvatarConfig['faceShape'] })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-2.5 text-xs capitalize"
              >
                {['oval', 'round', 'square', 'heart'].map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Eye style</span>
              <select
                value={draft.eyeStyle}
                onChange={(e) => setDraft({ ...draft, eyeStyle: e.target.value as AvatarConfig['eyeStyle'] })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-2.5 text-xs capitalize"
              >
                {['almond', 'round', 'soft', 'defined'].map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Facial hair</span>
              <select
                value={draft.facialHair}
                onChange={(e) => setDraft({ ...draft, facialHair: e.target.value as AvatarConfig['facialHair'] })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-2.5 text-xs capitalize"
              >
                <option value="none">None</option>
                <option value="stubble">Stubble</option>
                <option value="trimmed_beard">Trimmed beard</option>
                <option value="mustache">Mustache</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Facial detail</span>
              <select
                value={draft.facialDetail}
                onChange={(e) => setDraft({ ...draft, facialDetail: e.target.value as AvatarConfig['facialDetail'] })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-2.5 text-xs"
              >
                <option value="none">None</option>
                <option value="freckles">Freckles</option>
                <option value="beauty_mark">Beauty mark</option>
                <option value="dimples">Dimples</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C5852]">Eyewear</span>
              <select
                value={draft.glasses}
                onChange={(e) => setDraft({ ...draft, glasses: e.target.value as AvatarConfig['glasses'] })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-2.5 text-xs"
              >
                <option value="none">None</option>
                <option value="round_wire">Round wire</option>
                <option value="tortoise">Tortoise frame</option>
                <option value="minimal_rect">Minimal rect</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm text-[#171614]">
            <input
              type="checkbox"
              checked={draft.earrings}
              onChange={(e) => setDraft({ ...draft, earrings: e.target.checked })}
              className="h-4 w-4 accent-[#171614]"
            />
            <span>Small stud earrings</span>
          </label>
        </div>
      </div>
    </div>
  );
};
