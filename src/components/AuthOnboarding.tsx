import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { ALL_STYLES } from '../engine/taxonomy';
import type { AvatarConfig, FitType, StyleId, UserPreferences } from '../types/fashion';
import { LayeredAvatar } from './LayeredAvatar';
import { SAMPLE_WARDROBE } from '../engine/demoWardrobe';

const FIT_OPTIONS: { id: FitType; label: string }[] = [
  { id: 'fitted', label: 'Fitted' },
  { id: 'slim', label: 'Slim' },
  { id: 'regular', label: 'Regular' },
  { id: 'relaxed', label: 'Relaxed' },
  { id: 'tailored', label: 'Tailored' },
  { id: 'oversized', label: 'Oversized' },
  { id: 'flowing', label: 'Flowing' },
];

const SKIN_TONES = ['#F3D9C6', '#E4BE9F', '#C89B7B', '#A87451', '#815236', '#563623'];

interface AuthScreenProps {
  onGoogleSignIn: () => Promise<void>;
  onStartDemo: () => void;
  authError?: string | null;
  loading?: boolean;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onGoogleSignIn,
  onStartDemo,
  authError,
  loading,
}) => {
  const previewOutfit = SAMPLE_WARDROBE.filter((i) =>
    ['sample_cream_knit', 'sample_charcoal_trousers', 'sample_navy_blazer', 'sample_black_loafers'].includes(i.id)
  );
  const previewAvatar: AvatarConfig = {
    id: 'preview',
    ownerId: 'preview',
    name: 'Atelier preview',
    skinTone: '#C89B7B',
    faceShape: 'oval',
    hairstyle: 'side_part',
    hairColor: '#241D19',
    eyeStyle: 'almond',
    facialHair: 'none',
    facialDetail: 'none',
    bodyFrame: 'balanced',
    heightProportion: 'average',
    glasses: 'none',
    earrings: false,
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#171614] flex flex-col lg:grid lg:grid-cols-2">
      {/* Editorial Visual Panel */}
      <div className="relative flex flex-col items-center justify-center bg-[#F2F0EC] px-6 py-10 lg:py-16 border-b lg:border-b-0 lg:border-r border-[#E4E1DA]">
        <div className="text-center mb-2">
          <p className="text-xs tracking-wide text-[#78736B]">Personal wardrobe &amp; outfit engine</p>
        </div>
        <LayeredAvatar avatar={previewAvatar} items={previewOutfit} pose="editorial" size="lg" showCaption />
        <div className="mt-5 grid grid-cols-3 gap-3 w-full max-w-xs">
          <img
            src="/src/assets/images/garment_cream_knit_1798592637274.jpg"
            alt="Ivory merino knit"
            referrerPolicy="no-referrer"
            className="aspect-square w-full rounded-lg object-cover border border-[#E4E1DA]"
          />
          <img
            src="/src/assets/images/garment_charcoal_trousers_1798592636711.jpg"
            alt="Charcoal pleated trousers"
            referrerPolicy="no-referrer"
            className="aspect-square w-full rounded-lg object-cover border border-[#E4E1DA]"
          />
          <img
            src="/src/assets/images/garment_black_loafers_1798592638355.jpg"
            alt="Black leather loafers"
            referrerPolicy="no-referrer"
            className="aspect-square w-full rounded-lg object-cover border border-[#E4E1DA]"
          />
        </div>
      </div>

      {/* Sign-in Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 lg:px-16">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-5xl font-semibold tracking-tight text-[#171614]">Atelier</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#5C5852]">
            Catalog the garments you own, build a personal avatar, and generate compatible outfits scored for colour, silhouette, formality, and weather.
          </p>

          <div className="mt-8 space-y-3">
            <button
              type="button"
              disabled={loading}
              onClick={onGoogleSignIn}
              className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl bg-[#171614] px-5 py-3 text-sm font-medium text-[#FAF9F7] hover:bg-[#2E2B27] disabled:opacity-60 transition-colors"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z" />
              </svg>
              <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
            </button>

            <button
              type="button"
              onClick={onStartDemo}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#D8D4CC] bg-white px-5 py-3 text-sm font-medium text-[#171614] hover:bg-[#F2F0EC] transition-colors"
            >
              <span>Try sample wardrobe</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {authError && (
            <p role="alert" className="mt-4 rounded-xl border border-[#8C342B]/25 bg-[#8C342B]/5 p-3 text-xs text-[#8C342B]">
              {authError}
            </p>
          )}

          <p className="mt-6 text-xs leading-relaxed text-[#78736B]">
            Sample mode runs locally in an isolated wardrobe so demo clothes never mix with your personal Firebase account.
          </p>
        </div>
      </div>
    </div>
  );
};

interface OnboardingWizardProps {
  preferences: UserPreferences;
  avatar: AvatarConfig;
  onComplete: (prefs: UserPreferences, avatar: AvatarConfig, goToAddItem: boolean) => void;
  onSkip: () => void;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  preferences,
  avatar,
  onComplete,
  onSkip,
}) => {
  const [step, setStep] = useState(0);
  const [styles, setStyles] = useState<StyleId[]>(preferences.preferredStyles);
  const [fits, setFits] = useState<FitType[]>(preferences.fitPreferences);
  const [draftAvatar, setDraftAvatar] = useState<AvatarConfig>(avatar);

  const toggleStyle = (id: StyleId) =>
    setStyles((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  const toggleFit = (id: FitType) =>
    setFits((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));

  const finish = (goToAddItem: boolean) => {
    onComplete(
      { ...preferences, preferredStyles: styles, fitPreferences: fits },
      draftAvatar,
      goToAddItem
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] px-5 py-8 flex flex-col items-center">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-between">
          <span className="text-xs text-[#78736B] tabular-nums">Step {step + 1} of 3</span>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[40px] px-2 text-xs font-medium text-[#5C5852] hover:text-[#171614]"
          >
            Skip for now
          </button>
        </div>

        <div className="mt-2 h-1 w-full rounded-full bg-[#E4E1DA] overflow-hidden">
          <div
            className="h-full bg-[#171614] transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${(step + 1) / 3})` }}
          />
        </div>

        {step === 0 && (
          <div className="mt-8">
            <h1 className="font-display text-4xl font-semibold">Choose your aesthetic direction</h1>
            <p className="mt-2 text-sm text-[#5C5852]">Select the styles you reach for most often. You can refine these anytime in Profile.</p>
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ALL_STYLES.slice(0, 12).map((s) => {
                const active = styles.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleStyle(s.id)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-sm transition-colors flex items-center justify-between ${
                      active
                        ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]'
                        : 'border-[#E4E1DA] bg-white text-[#171614] hover:bg-[#F2F0EC]'
                    }`}
                  >
                    <span className="truncate">{s.label}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="mt-8 min-h-[48px] w-full rounded-xl bg-[#171614] text-sm font-medium text-[#FAF9F7]"
            >
              Continue
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="mt-8">
            <h1 className="font-display text-4xl font-semibold">Preferred fits &amp; silhouettes</h1>
            <p className="mt-2 text-sm text-[#5C5852]">The matching engine uses this to balance garment proportions around your taste.</p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {FIT_OPTIONS.map((f) => {
                const active = fits.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggleFit(f.id)}
                    className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm flex items-center justify-between transition-colors ${
                      active
                        ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]'
                        : 'border-[#E4E1DA] bg-white text-[#171614] hover:bg-[#F2F0EC]'
                    }`}
                  >
                    <span>{f.label}</span>
                    {active && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
            <div className="mt-8 flex gap-3">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="min-h-[48px] flex-1 rounded-xl border border-[#D8D4CC] bg-white text-sm font-medium"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[48px] flex-[2] rounded-xl bg-[#171614] text-sm font-medium text-[#FAF9F7]"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-8">
            <h1 className="font-display text-4xl font-semibold">Create your avatar</h1>
            <p className="mt-2 text-sm text-[#5C5852]">Quickly set your base tone and silhouette. Full customization is available in My Avatar.</p>
            <div className="mt-4 flex justify-center rounded-2xl bg-[#F2F0EC] py-4 border border-[#E4E1DA]">
              <LayeredAvatar avatar={draftAvatar} size="md" showCaption />
            </div>
            <div className="mt-5">
              <p className="text-xs font-medium text-[#5C5852] mb-2">Skin tone</p>
              <div className="flex items-center gap-3 flex-wrap">
                {SKIN_TONES.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    aria-label={`Select skin tone ${tone}`}
                    onClick={() => setDraftAvatar((p) => ({ ...p, skinTone: tone }))}
                    className={`h-10 w-10 rounded-full border-2 transition-transform ${
                      draftAvatar.skinTone === tone ? 'border-[#171614] scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: tone }}
                  />
                ))}
              </div>
            </div>
            <div className="mt-5">
              <p className="text-xs font-medium text-[#5C5852] mb-2">Body frame</p>
              <div className="grid grid-cols-3 gap-2">
                {(['slim', 'balanced', 'athletic', 'broad', 'curvy'] as AvatarConfig['bodyFrame'][]).map((frame) => (
                  <button
                    key={frame}
                    type="button"
                    onClick={() => setDraftAvatar((p) => ({ ...p, bodyFrame: frame }))}
                    className={`min-h-[40px] rounded-lg border text-xs capitalize ${
                      draftAvatar.bodyFrame === frame
                        ? 'border-[#171614] bg-[#171614] text-[#FAF9F7]'
                        : 'border-[#E4E1DA] bg-white text-[#171614]'
                    }`}
                  >
                    {frame}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-8 space-y-2.5">
              <button
                type="button"
                onClick={() => finish(true)}
                className="min-h-[48px] w-full rounded-xl bg-[#171614] text-sm font-medium text-[#FAF9F7]"
              >
                Save &amp; add first clothing item
              </button>
              <button
                type="button"
                onClick={() => finish(false)}
                className="min-h-[44px] w-full rounded-xl border border-[#D8D4CC] bg-white text-sm font-medium text-[#171614]"
              >
                Go straight to Discover
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
