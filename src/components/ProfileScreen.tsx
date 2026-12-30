import React, { useEffect, useState } from 'react';
import { Check, Download, LogOut, RotateCcw, Trash2 } from 'lucide-react';
import { ALL_STYLES } from '../engine/taxonomy';
import { IMAGE_STORAGE_MODE } from '../services/imageStorage';
import type {
  FitType,
  GenerationResult,
  StyleId,
  UserPreferences,
  UserProfile,
  WeatherCondition,
} from '../types/fashion';
import { PWAInstallButton } from './PWAControls';

interface ProfileScreenProps {
  profile: UserProfile;
  preferences: UserPreferences;
  isDemo: boolean;
  lastResult: GenerationResult | null;
  onUpdatePreferences: (prefs: UserPreferences) => Promise<void> | void;
  onResetLearned: () => Promise<void> | void;
  onExportData: () => void;
  onDeleteAccount: () => Promise<void> | void;
  onSignOut: () => void;
  onOpenGoogleSignIn: () => void;
}

const FIT_OPTIONS: FitType[] = ['fitted', 'slim', 'regular', 'relaxed', 'tailored', 'oversized', 'flowing'];
const COLOR_OPTIONS = ['black', 'charcoal', 'white', 'cream', 'beige', 'camel', 'brown', 'navy', 'olive', 'burgundy', 'red'];

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  preferences,
  isDemo,
  lastResult,
  onUpdatePreferences,
  onResetLearned,
  onExportData,
  onDeleteAccount,
  onSignOut,
  onOpenGoogleSignIn,
}) => {
  const [draft, setDraft] = useState<UserPreferences>(preferences);
  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);
  const [savedFlag, setSavedFlag] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const showDiagnostics =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('diagnostics') === '1';

  const toggleStyle = (s: StyleId) =>
    setDraft((p) => ({
      ...p,
      preferredStyles: p.preferredStyles.includes(s)
        ? p.preferredStyles.filter((x) => x !== s)
        : [...p.preferredStyles, s],
    }));

  const toggleColor = (field: 'preferredColors' | 'avoidedColors', color: string) =>
    setDraft((p) => ({
      ...p,
      [field]: p[field].includes(color) ? p[field].filter((x) => x !== color) : [...p[field], color],
    }));

  const toggleFit = (f: FitType) =>
    setDraft((p) => ({
      ...p,
      fitPreferences: p.fitPreferences.includes(f)
        ? p.fitPreferences.filter((x) => x !== f)
        : [...p.fitPreferences, f],
    }));

  const save = async () => {
    await onUpdatePreferences(draft);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  const learnedEntries = [
    ...Object.entries(preferences.learnedWeights.styles).map(([k, v]) => ({ group: 'Style', label: k, value: v })),
    ...Object.entries(preferences.learnedWeights.palettes).map(([k, v]) => ({ group: 'Palette', label: k, value: v })),
    ...Object.entries(preferences.learnedWeights.fits).map(([k, v]) => ({ group: 'Fit', label: k, value: v })),
  ].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-semibold text-[#171614]">Profile &amp; preferences</h1>
          <p className="mt-1 text-sm text-[#5C5852]">
            {profile.displayName}{profile.email ? ` · ${profile.email}` : ''} · {isDemo ? 'Local sample mode' : 'Synced account'}
          </p>
        </div>
        <button
          type="button"
          onClick={save}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#171614] px-5 text-sm font-medium text-[#FAF9F7]"
        >
          {savedFlag && <Check className="h-4 w-4" />}
          <span>{savedFlag ? 'Saved' : 'Save preferences'}</span>
        </button>
      </div>

      {/* Style & Fit preferences */}
      <section className="rounded-2xl border border-[#E4E1DA] bg-white p-5 space-y-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#171614]">Style profile</h2>
          <p className="text-xs text-[#78736B] mt-0.5">Explicit preferences gently guide recommendations without overriding hard compatibility rules.</p>
        </div>

        <div>
          <p className="text-xs font-medium text-[#5C5852] mb-2">Preferred styles</p>
          <div className="flex flex-wrap gap-1.5">
            {ALL_STYLES.slice(0, 14).map((s) => {
              const active = draft.preferredStyles.includes(s.id);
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
          <p className="text-xs font-medium text-[#5C5852] mb-2">Preferred fits</p>
          <div className="flex flex-wrap gap-1.5">
            {FIT_OPTIONS.map((f) => {
              const active = draft.fitPreferences.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => toggleFit(f)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs capitalize ${
                    active ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-[#5C5852] mb-2">Preferred colours</p>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_OPTIONS.map((c) => {
                const active = draft.preferredColors.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleColor('preferredColors', c)}
                    className={`rounded-lg border px-2.5 py-1 text-xs capitalize ${
                      active ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#5C5852] mb-2">Avoided colours</p>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_OPTIONS.map((c) => {
                const active = draft.avoidedColors.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleColor('avoidedColors', c)}
                    className={`rounded-lg border px-2.5 py-1 text-xs capitalize ${
                      active ? 'border-[#8C342B] bg-[#8C342B] text-white' : 'border-[#E4E1DA] bg-white text-[#5C5852]'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-[#5C5852]">Default weather</span>
            <select
              value={draft.defaultWeather}
              onChange={(e) => setDraft({ ...draft, defaultWeather: e.target.value as WeatherCondition })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-3 text-sm capitalize"
            >
              {['hot', 'warm', 'mild', 'cool', 'cold', 'rainy', 'windy'].map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#5C5852]">Temperature unit</span>
            <select
              value={draft.temperatureUnit}
              onChange={(e) => setDraft({ ...draft, temperatureUnit: e.target.value as 'C' | 'F' })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-3 text-sm"
            >
              <option value="C">Celsius (°C)</option>
              <option value="F">Fahrenheit (°F)</option>
            </select>
          </label>
        </div>
      </section>

      {/* Learned style weights */}
      <section className="rounded-2xl border border-[#E4E1DA] bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#171614]">Learned preferences</h2>
            <p className="text-xs text-[#78736B] mt-0.5">
              Updated transparently from your likes, saves, skips, ratings, and worn logs. Bounded so one dislike never erases a style.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetLearned}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[#D8D4CC] px-3 text-xs font-medium text-[#171614] hover:bg-[#F2F0EC]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {learnedEntries.length === 0 ? (
          <p className="text-xs text-[#78736B]">No learned adjustments yet — swipe or save outfits to teach Atelier your taste.</p>
        ) : (
          <div className="divide-y divide-[#E4E1DA]">
            {learnedEntries.slice(0, 12).map((entry) => (
              <div key={`${entry.group}_${entry.label}`} className="flex items-center justify-between py-2 text-xs">
                <span className="capitalize text-[#171614]">
                  {entry.label.replace(/_/g, ' ')} <span className="text-[#78736B]">· {entry.group}</span>
                </span>
                <span className={`font-mono tabular-nums font-medium ${entry.value >= 0 ? 'text-[#3B5B45]' : 'text-[#8C342B]'}`}>
                  {entry.value > 0 ? `+${entry.value}` : entry.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Privacy, storage transparency & PWA */}
      <section className="rounded-2xl border border-[#E4E1DA] bg-white p-5 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#171614]">Storage, privacy &amp; app</h2>
        <div className="rounded-xl bg-[#F2F0EC] p-4 text-xs leading-relaxed text-[#5C5852]">
          <p className="font-medium text-[#171614]">{IMAGE_STORAGE_MODE.label}</p>
          <p className="mt-1">{IMAGE_STORAGE_MODE.note}</p>
        </div>

        <PWAInstallButton variant="full" />

        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onExportData}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8D4CC] bg-white text-sm font-medium text-[#171614] hover:bg-[#F2F0EC]"
          >
            <Download className="h-4 w-4" />
            <span>Export data (JSON)</span>
          </button>

          {isDemo ? (
            <button
              type="button"
              onClick={onOpenGoogleSignIn}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#171614] text-sm font-medium text-[#FAF9F7]"
            >
              <span>Sign in with Google</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8D4CC] bg-white text-sm font-medium text-[#171614] hover:bg-[#F2F0EC]"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          )}
        </div>

        <div className="pt-3 border-t border-[#E4E1DA]">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[42px] inline-flex items-center gap-1.5 text-xs font-medium text-[#8C342B] hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{isDemo ? 'Reset sample wardrobe data' : 'Delete account & wardrobe data'}</span>
            </button>
          ) : (
            <div className="rounded-xl border border-[#8C342B]/30 bg-[#8C342B]/5 p-4 space-y-3">
              <p className="text-xs text-[#8C342B]">
                This permanently removes your wardrobe records, saved outfits, avatar, preferences, and local cached photos.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[40px] flex-1 rounded-lg border border-[#D8D4CC] bg-white text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteAccount();
                    setConfirmDelete(false);
                  }}
                  className="min-h-[40px] flex-1 rounded-lg bg-[#8C342B] text-xs font-medium text-white"
                >
                  Confirm delete
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Development-only Diagnostics View (activated via ?diagnostics=1) */}
      {showDiagnostics && lastResult && (
        <section className="rounded-2xl border border-[#171614]/25 bg-white p-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold">Engine diagnostics</h2>
          <p className="text-xs font-mono text-[#5C5852]">
            Taxonomy v{lastResult.taxonomyVersion} · Evaluated {lastResult.totalEvaluated} · Hard-passed {lastResult.totalPassedHard} · Above {lastResult.minThreshold}: {lastResult.totalAboveThreshold}
          </p>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {lastResult.rejected.slice(0, 25).map((r, i) => (
              <div key={i} className="rounded-lg bg-[#F2F0EC] p-2.5 text-xs">
                <p className="font-medium text-[#171614]">
                  {r.itemNames.join(' + ')} <span className="font-mono text-[#78736B]">[{r.stage}{r.score ? ` · ${r.score}` : ''}]</span>
                </p>
                <p className="text-[#8C342B] mt-0.5">{r.reasons.map((x) => `${x.code}: ${x.message}`).join(' | ')}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
