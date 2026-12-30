/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Plus,
  Shirt,
  Sparkles,
  User,
  UserCircle2,
} from 'lucide-react';
import { deleteUser, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AddEditItemModal } from './components/AddEditItemModal';
import { AuthScreen, OnboardingWizard } from './components/AuthOnboarding';
import { AvatarScreen } from './components/AvatarScreen';
import { ClosetScreen } from './components/ClosetScreen';
import { DiscoverScreen } from './components/DiscoverScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GenerateScreen } from './components/GenerateScreen';
import { OutfitDetailModal } from './components/OutfitDetailModal';
import { ProfileScreen } from './components/ProfileScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { generateOutfits } from './engine/engine';
import { applyFeedbackToWeights, extractFeedbackTagsFromOutfit } from './engine/learning';
import { DEFAULT_MIN_SCORE_THRESHOLD } from './engine/taxonomy';
import { interpretOutfitPrompt, refineOutfitRequest } from './services/aiClient';
import {
  type AppDataSnapshot,
  clearDemoState,
  createSavedOutfitDoc,
  createWardrobeItemDoc,
  deleteAllUserFirestoreData,
  deleteSavedOutfitDoc,
  deleteWardrobeItemDoc,
  loadDemoState,
  loadUserSnapshotFromFirestore,
  makeSafeId,
  persistAvatar,
  persistPreferences,
  persistProfile,
  recordFeedbackDoc,
  recordHistoryEntryDoc,
  saveDemoState,
  updateSavedOutfitMetaDoc,
  updateWardrobeItemDoc,
} from './services/dataStore';
import { auth, googleProvider, testConnection } from './services/firebase';
import { deleteLocalImage } from './services/imageStorage';
import type {
  AvatarConfig,
  FallbackSuggestion,
  GenerationRequest,
  GenerationResult,
  OccasionId,
  OutfitCandidate,
  OutfitFeedback,
  OutfitHistoryEntry,
  SavedOutfit,
  UserPreferences,
  WardrobeItem,
} from './types/fashion';

type TabId = 'discover' | 'generate' | 'closet' | 'avatar' | 'profile';

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'generate', label: 'Generate', icon: Sparkles },
  { id: 'closet', label: 'My Closet', icon: Shirt },
  { id: 'avatar', label: 'My Avatar', icon: UserCircle2 },
  { id: 'profile', label: 'Profile', icon: User },
];

function canonicalOutfitKey(itemIds: string[]): string {
  return `outfit_${[...itemIds].sort().join('_')}`;
}

function buildDefaultRequest(prefs: UserPreferences): GenerationRequest {
  return {
    occasion: 'smart_casual',
    styleTags: prefs.preferredStyles.length > 0 ? prefs.preferredStyles.slice(0, 3) : undefined,
    excludedColors: prefs.avoidedColors.length > 0 ? [...prefs.avoidedColors] : undefined,
    fitPreferences: prefs.fitPreferences.length > 0 ? [...prefs.fitPreferences] : undefined,
    weather: prefs.defaultWeather ?? 'mild',
    useOnlyCloset: true,
    includeMissingSuggestions: true,
    limit: 5,
    minScore: DEFAULT_MIN_SCORE_THRESHOLD,
    requiredItemIds: [],
    excludedItemIds: [],
  };
}

function AtelierApp() {
  const autoStartDemo =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mode, setMode] = useState<'none' | 'demo' | 'firebase'>(autoStartDemo ? 'demo' : 'none');
  const [snapshot, setSnapshot] = useState<AppDataSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('discover');
  const [closetTab, setClosetTab] = useState<'clothes' | 'saved' | 'history'>('clothes');

  const [activeRequest, setActiveRequest] = useState<GenerationRequest>({
    occasion: 'smart_casual',
    weather: 'mild',
    useOnlyCloset: true,
    includeMissingSuggestions: true,
    limit: 5,
    minScore: DEFAULT_MIN_SCORE_THRESHOLD,
    requiredItemIds: [],
    excludedItemIds: [],
  });
  const [genResult, setGenResult] = useState<GenerationResult | null>(null);
  const [generating, setGenerating] = useState(false);
  const [interpretationNote, setInterpretationNote] = useState<string | null>(null);

  const [inspectedOutfit, setInspectedOutfit] = useState<OutfitCandidate | null>(null);
  const [itemModalState, setItemModalState] = useState<{ open: boolean; item: WardrobeItem | null }>({
    open: false,
    item: null,
  });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  const commitSnapshot = useCallback(
    (updater: (prev: AppDataSnapshot) => AppDataSnapshot, persistToDemo = true) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (mode === 'demo' && persistToDemo) {
          saveDemoState(next);
        }
        return next;
      });
    },
    [mode]
  );

  // Run deterministic initial recommendations whenever a session first loads
  const runInitialLocalGeneration = useCallback((snap: AppDataSnapshot) => {
    if (snap.wardrobe.length < 2) {
      setGenResult(null);
      return;
    }
    const req = buildDefaultRequest(snap.preferences);
    setActiveRequest(req);
    const result = generateOutfits(snap.wardrobe, req, snap.preferences.learnedWeights);
    setGenResult(result);
  }, []);

  const enterDemoMode = useCallback(() => {
    setAuthError(null);
    const demoSnap = loadDemoState();
    setMode('demo');
    setSnapshot(demoSnap);
    setActiveTab('discover');
    runInitialLocalGeneration(demoSnap);
  }, [runInitialLocalGeneration]);

  // Boot connection check & auth listener
  useEffect(() => {
    testConnection().catch(() => undefined);

    if (autoStartDemo) {
      const demoSnap = loadDemoState();
      setSnapshot(demoSnap);
      runInitialLocalGeneration(demoSnap);
      setAuthReady(true);
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          setAuthError(null);
          const remoteSnap = await loadUserSnapshotFromFirestore(
            user.uid,
            user.displayName ?? 'Member',
            user.email ?? undefined
          );
          setMode('firebase');
          setSnapshot(remoteSnap);
          runInitialLocalGeneration(remoteSnap);
        } catch (err) {
          console.error('Failed to load user workspace:', err);
          setAuthError('Unable to load your cloud wardrobe. Please check connection and try again.');
          setMode('none');
          setSnapshot(null);
        }
      } else if (!autoStartDemo) {
        setMode((prev) => (prev === 'demo' ? 'demo' : 'none'));
        if (mode !== 'demo') {
          setSnapshot((prev) => (prev?.profile.ownerId === 'sample_demo_user' ? prev : null));
        }
      }
      setAuthReady(true);
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const savedOutfitKeys = useMemo(() => {
    if (!snapshot) return new Set<string>();
    return new Set(snapshot.savedOutfits.map((o) => canonicalOutfitKey(o.itemIds)));
  }, [snapshot]);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setActiveTab('discover');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or blocked.';
      setAuthError(msg.includes('popup-closed') ? 'Sign-in window closed before completing.' : 'Google sign-in could not complete. Try again or explore the sample wardrobe.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // Non-fatal
    }
    setMode('none');
    setSnapshot(null);
    setGenResult(null);
    setActiveTab('discover');
    setInterpretationNote(null);
  }, []);

  const executeGeneration = useCallback(
    async (
      req: GenerationRequest,
      useAiPrompt: boolean,
      wardrobeOverride?: WardrobeItem[],
      prefsOverride?: UserPreferences
    ) => {
      if (!snapshot) return;
      const wardrobe = wardrobeOverride ?? snapshot.wardrobe;
      const prefs = prefsOverride ?? snapshot.preferences;

      setGenerating(true);
      setInterpretationNote(null);
      try {
        let mergedReq: GenerationRequest = { ...req };

        if (useAiPrompt && req.prompt && req.prompt.trim().length > 0) {
          const parsed = await interpretOutfitPrompt(req.prompt, wardrobe);
          const c = parsed.constraints;
          mergedReq = {
            ...req,
            ...c,
            prompt: req.prompt.trim(),
            occasion: c.occasion ?? req.occasion,
            dressCode: c.dressCode ?? req.dressCode,
            styleTags: c.styleTags && c.styleTags.length > 0 ? c.styleTags : req.styleTags,
            preferredPalette:
              c.preferredPalette && c.preferredPalette.length > 0
                ? c.preferredPalette
                : req.preferredPalette,
            excludedColors: Array.from(
              new Set([...(req.excludedColors ?? []), ...(c.excludedColors ?? [])])
            ),
            requiredItemIds: Array.from(
              new Set([...(req.requiredItemIds ?? []), ...(c.requiredItemIds ?? [])])
            ),
            excludedItemIds: Array.from(
              new Set([...(req.excludedItemIds ?? []), ...(c.excludedItemIds ?? [])])
            ),
            weather: c.weather !== undefined ? c.weather : req.weather,
            limit: req.limit ?? 5,
            minScore: req.minScore ?? DEFAULT_MIN_SCORE_THRESHOLD,
          };
          if (parsed.source === 'gemini') {
            setInterpretationNote('Prompt interpreted into structured rules — scored locally by the compatibility engine.');
          } else if (parsed.note) {
            setInterpretationNote(parsed.note);
          }
        }

        // Track recently worn items so engine naturally rotates fresh looks
        const recentIds = Array.from(
          new Set(snapshot.history.slice(0, 3).flatMap((h) => h.itemIds))
        );
        mergedReq.avoidRecentItemIds = recentIds;

        setActiveRequest(mergedReq);
        const result = generateOutfits(wardrobe, mergedReq, prefs.learnedWeights);
        setGenResult(result);
      } finally {
        setGenerating(false);
      }
    },
    [snapshot]
  );

  const handleRunRefine = useCallback(
    async (text: string) => {
      if (!snapshot) return;
      setGenerating(true);
      try {
        const refined = await refineOutfitRequest(text, activeRequest, snapshot.wardrobe);
        const nextReq: GenerationRequest = {
          ...activeRequest,
          ...refined.constraints,
          prompt: text,
          minScore: activeRequest.minScore ?? DEFAULT_MIN_SCORE_THRESHOLD,
          limit: activeRequest.limit ?? 5,
        };
        setActiveRequest(nextReq);
        const res = generateOutfits(snapshot.wardrobe, nextReq, snapshot.preferences.learnedWeights);
        setGenResult(res);
        setInterpretationNote(
          refined.source === 'gemini'
            ? `Refined with "${text}" — re-scored locally.`
            : `Applied "${text}" using built-in rule parser.`
        );
        setActiveTab('generate');
      } finally {
        setGenerating(false);
      }
    },
    [snapshot, activeRequest]
  );

  const handleQuickOccasion = useCallback(
    async (occasion: OccasionId) => {
      if (!snapshot) return;
      const req: GenerationRequest = {
        ...buildDefaultRequest(snapshot.preferences),
        occasion,
        prompt: undefined,
      };
      setActiveTab('generate');
      await executeGeneration(req, false);
    },
    [snapshot, executeGeneration]
  );

  const handleQuickPrompt = useCallback(
    async (prompt: string) => {
      if (!snapshot) return;
      const req: GenerationRequest = {
        ...buildDefaultRequest(snapshot.preferences),
        prompt,
      };
      setActiveTab('generate');
      await executeGeneration(req, true);
    },
    [snapshot, executeGeneration]
  );

  const handleRelaxConstraint = useCallback(
    async (action: NonNullable<FallbackSuggestion['relaxAction']>) => {
      if (!snapshot) return;
      const next: GenerationRequest = { ...activeRequest };
      if (action === 'relax_color') {
        next.preferredPalette = undefined;
        next.excludedColors = undefined;
      } else if (action === 'relax_weather') {
        next.weather = null;
      } else if (action === 'relax_dress_code') {
        next.dressCode = undefined;
        next.formalityRange = undefined;
      } else if (action === 'relax_exclusions') {
        next.excludedItemIds = [];
      } else if (action === 'lower_threshold') {
        next.minScore = 62;
      }
      await executeGeneration(next, false);
    },
    [snapshot, activeRequest, executeGeneration]
  );

  const recordFeedback = useCallback(
    async (
      action: OutfitFeedback['action'],
      outfit: OutfitCandidate,
      rating?: 1 | 2 | 3 | 4 | 5
    ) => {
      if (!snapshot) return;
      const tags = extractFeedbackTagsFromOutfit(outfit);
      const fb: OutfitFeedback = {
        id: makeSafeId('fb'),
        ownerId: snapshot.profile.ownerId,
        action,
        ...tags,
        rating,
        createdAt: new Date().toISOString(),
      };
      const updatedWeights = applyFeedbackToWeights(snapshot.preferences.learnedWeights, fb);
      const nextPrefs: UserPreferences = {
        ...snapshot.preferences,
        learnedWeights: updatedWeights,
      };

      commitSnapshot((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, learnedWeights: updatedWeights },
        feedback: [fb, ...prev.feedback].slice(0, 80),
      }));

      if (mode === 'firebase') {
        await Promise.all([
          recordFeedbackDoc(snapshot.profile.ownerId, fb),
          persistPreferences(snapshot.profile.ownerId, nextPrefs),
        ]);
      }
    },
    [snapshot, mode, commitSnapshot]
  );

  const handleSaveOutfit = useCallback(
    async (outfit: OutfitCandidate) => {
      if (!snapshot) return;
      const key = canonicalOutfitKey(outfit.itemIds);
      if (savedOutfitKeys.has(key)) {
        showToast('Look is already in Saved looks.');
        return;
      }
      const saved: SavedOutfit = {
        id: makeSafeId('look'),
        ownerId: snapshot.profile.ownerId,
        title: outfit.styleSummary,
        itemIds: [...outfit.itemIds],
        occasion: outfit.occasion,
        dressCode: outfit.dressCode,
        score: outfit.score,
        styleSummary: outfit.styleSummary,
        explanation: outfit.explanation,
        wearCount: 0,
        createdAt: new Date().toISOString(),
      };

      commitSnapshot((prev) => ({
        ...prev,
        savedOutfits: [saved, ...prev.savedOutfits],
      }));
      showToast('Saved to your lookbook.');

      if (mode === 'firebase') {
        await createSavedOutfitDoc(snapshot.profile.ownerId, saved);
      }
      await recordFeedback('save', outfit);
    },
    [snapshot, savedOutfitKeys, mode, commitSnapshot, showToast, recordFeedback]
  );

  const handleSkipOutfit = useCallback(
    async (outfit: OutfitCandidate) => {
      await recordFeedback('skip', outfit);
    },
    [recordFeedback]
  );

  const handleRateOutfit = useCallback(
    async (outfit: OutfitCandidate, rating: 1 | 2 | 3 | 4 | 5) => {
      await recordFeedback('rate', outfit, rating);
      showToast(`Rated ${rating}/5 — taste profile updated.`);
    },
    [recordFeedback, showToast]
  );

  const handleMarkOutfitWorn = useCallback(
    async (outfit: OutfitCandidate) => {
      if (!snapshot) return;
      const now = new Date().toISOString();
      const entry: OutfitHistoryEntry = {
        id: makeSafeId('hist'),
        ownerId: snapshot.profile.ownerId,
        outfitId: outfit.id,
        title: outfit.styleSummary,
        itemIds: [...outfit.itemIds],
        occasion: outfit.occasion,
        wornAt: now,
      };
      const itemIdSet = new Set(outfit.itemIds);
      const changedItems: WardrobeItem[] = [];

      commitSnapshot((prev) => {
        const nextWardrobe = prev.wardrobe.map((w) => {
          if (!itemIdSet.has(w.id)) return w;
          const updated = { ...w, wearCount: w.wearCount + 1, lastWornAt: now };
          changedItems.push(updated);
          return updated;
        });
        return {
          ...prev,
          wardrobe: nextWardrobe,
          history: [entry, ...prev.history].slice(0, 60),
        };
      });

      showToast('Logged as worn in history.');
      if (mode === 'firebase') {
        await Promise.all([
          recordHistoryEntryDoc(snapshot.profile.ownerId, entry),
          ...changedItems.map((it) => updateWardrobeItemDoc(snapshot.profile.ownerId, it)),
        ]);
      }
      await recordFeedback('worn', outfit);
    },
    [snapshot, mode, commitSnapshot, showToast, recordFeedback]
  );

  const handleMarkSavedWorn = useCallback(
    async (saved: SavedOutfit) => {
      if (!snapshot) return;
      const now = new Date().toISOString();
      const entry: OutfitHistoryEntry = {
        id: makeSafeId('hist'),
        ownerId: snapshot.profile.ownerId,
        outfitId: saved.id,
        title: saved.title,
        itemIds: [...saved.itemIds],
        occasion: saved.occasion,
        wornAt: now,
      };
      const itemIdSet = new Set(saved.itemIds);
      const changedItems: WardrobeItem[] = [];
      const nextWearCount = saved.wearCount + 1;

      commitSnapshot((prev) => ({
        ...prev,
        wardrobe: prev.wardrobe.map((w) => {
          if (!itemIdSet.has(w.id)) return w;
          const updated = { ...w, wearCount: w.wearCount + 1, lastWornAt: now };
          changedItems.push(updated);
          return updated;
        }),
        savedOutfits: prev.savedOutfits.map((s) =>
          s.id === saved.id ? { ...s, wearCount: nextWearCount, lastWornAt: now } : s
        ),
        history: [entry, ...prev.history].slice(0, 60),
      }));

      showToast('Marked as worn.');
      if (mode === 'firebase') {
        await Promise.all([
          recordHistoryEntryDoc(snapshot.profile.ownerId, entry),
          updateSavedOutfitMetaDoc(snapshot.profile.ownerId, saved.id, {
            wearCount: nextWearCount,
            lastWornAt: now,
          }),
          ...changedItems.map((it) => updateWardrobeItemDoc(snapshot.profile.ownerId, it)),
        ]);
      }
    },
    [snapshot, mode, commitSnapshot, showToast]
  );

  const handleTogglePin = useCallback(
    async (itemId: string) => {
      if (!snapshot) return;
      const current = activeRequest.requiredItemIds ?? [];
      const nextPinned = current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId];
      const nextExcluded = (activeRequest.excludedItemIds ?? []).filter((id) => id !== itemId);
      const nextReq = { ...activeRequest, requiredItemIds: nextPinned, excludedItemIds: nextExcluded };
      await executeGeneration(nextReq, false);
      showToast(current.includes(itemId) ? 'Removed pin.' : 'Pinned item — refreshed looks.');
    },
    [snapshot, activeRequest, executeGeneration, showToast]
  );

  const handleExcludeItem = useCallback(
    async (itemId: string) => {
      if (!snapshot) return;
      const current = activeRequest.excludedItemIds ?? [];
      const nextExcluded = current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId];
      const nextPinned = (activeRequest.requiredItemIds ?? []).filter((id) => id !== itemId);
      const nextReq = { ...activeRequest, excludedItemIds: nextExcluded, requiredItemIds: nextPinned };
      await executeGeneration(nextReq, false);
      showToast(current.includes(itemId) ? 'Re-included item.' : 'Excluded item — refreshed looks.');
    },
    [snapshot, activeRequest, executeGeneration, showToast]
  );

  const handleSaveItem = useCallback(
    async (item: WardrobeItem, isEdit: boolean) => {
      if (!snapshot) return;
      const nextWardrobe = isEdit
        ? snapshot.wardrobe.map((w) => (w.id === item.id ? item : w))
        : [item, ...snapshot.wardrobe];

      commitSnapshot((prev) => ({
        ...prev,
        wardrobe: nextWardrobe,
      }));
      showToast(isEdit ? 'Updated garment.' : 'Added to your closet.');

      if (mode === 'firebase') {
        if (isEdit) {
          await updateWardrobeItemDoc(snapshot.profile.ownerId, item);
        } else {
          await createWardrobeItemDoc(snapshot.profile.ownerId, item);
        }
      }

      if (nextWardrobe.length >= 2) {
        const res = generateOutfits(nextWardrobe, activeRequest, snapshot.preferences.learnedWeights);
        setGenResult(res);
      }
    },
    [snapshot, mode, commitSnapshot, activeRequest, showToast]
  );

  const handleDeleteItem = useCallback(
    async (item: WardrobeItem) => {
      if (!snapshot) return;
      const nextWardrobe = snapshot.wardrobe.filter((w) => w.id !== item.id);
      commitSnapshot((prev) => ({
        ...prev,
        wardrobe: nextWardrobe,
      }));
      showToast('Removed garment from closet.');

      if (mode === 'firebase') {
        await deleteWardrobeItemDoc(snapshot.profile.ownerId, item);
      } else {
        await deleteLocalImage(item.imageRef);
      }

      if (nextWardrobe.length >= 2) {
        setGenResult(generateOutfits(nextWardrobe, activeRequest, snapshot.preferences.learnedWeights));
      } else {
        setGenResult(null);
      }
    },
    [snapshot, mode, commitSnapshot, activeRequest, showToast]
  );

  const handleToggleFavorite = useCallback(
    async (item: WardrobeItem) => {
      if (!snapshot) return;
      const updated = { ...item, favorite: !item.favorite };
      commitSnapshot((prev) => ({
        ...prev,
        wardrobe: prev.wardrobe.map((w) => (w.id === item.id ? updated : w)),
      }));
      if (mode === 'firebase') {
        await updateWardrobeItemDoc(snapshot.profile.ownerId, updated);
      }
    },
    [snapshot, mode, commitSnapshot]
  );

  const handleToggleAvailable = useCallback(
    async (item: WardrobeItem) => {
      if (!snapshot) return;
      const updated = { ...item, available: !item.available };
      const nextWardrobe = snapshot.wardrobe.map((w) => (w.id === item.id ? updated : w));
      commitSnapshot((prev) => ({ ...prev, wardrobe: nextWardrobe }));
      showToast(updated.available ? 'Marked available.' : 'Excluded from outfits until available.');
      if (mode === 'firebase') {
        await updateWardrobeItemDoc(snapshot.profile.ownerId, updated);
      }
      if (nextWardrobe.length >= 2) {
        setGenResult(generateOutfits(nextWardrobe, activeRequest, snapshot.preferences.learnedWeights));
      }
    },
    [snapshot, mode, commitSnapshot, activeRequest, showToast]
  );

  const handleMarkItemWorn = useCallback(
    async (item: WardrobeItem) => {
      if (!snapshot) return;
      const updated = { ...item, wearCount: item.wearCount + 1, lastWornAt: new Date().toISOString() };
      commitSnapshot((prev) => ({
        ...prev,
        wardrobe: prev.wardrobe.map((w) => (w.id === item.id ? updated : w)),
      }));
      showToast(`Logged wear for ${item.name}.`);
      if (mode === 'firebase') {
        await updateWardrobeItemDoc(snapshot.profile.ownerId, updated);
      }
    },
    [snapshot, mode, commitSnapshot, showToast]
  );

  const handleUpdateSavedNotes = useCallback(
    async (outfitId: string, notes: string) => {
      if (!snapshot) return;
      commitSnapshot((prev) => ({
        ...prev,
        savedOutfits: prev.savedOutfits.map((s) => (s.id === outfitId ? { ...s, notes } : s)),
      }));
      if (mode === 'firebase') {
        await updateSavedOutfitMetaDoc(snapshot.profile.ownerId, outfitId, { notes });
      }
    },
    [snapshot, mode, commitSnapshot]
  );

  const handleDeleteSavedOutfit = useCallback(
    async (outfitId: string) => {
      if (!snapshot) return;
      commitSnapshot((prev) => ({
        ...prev,
        savedOutfits: prev.savedOutfits.filter((s) => s.id !== outfitId),
      }));
      showToast('Removed saved look.');
      if (mode === 'firebase') {
        await deleteSavedOutfitDoc(snapshot.profile.ownerId, outfitId);
      }
    },
    [snapshot, mode, commitSnapshot, showToast]
  );

  const handleSaveAvatar = useCallback(
    async (next: AvatarConfig) => {
      if (!snapshot) return;
      commitSnapshot((prev) => ({ ...prev, avatar: next }));
      showToast('Avatar updated.');
      if (mode === 'firebase') {
        await persistAvatar(snapshot.profile.ownerId, next);
      }
    },
    [snapshot, mode, commitSnapshot, showToast]
  );

  const handleUpdatePreferences = useCallback(
    async (next: UserPreferences) => {
      if (!snapshot) return;
      commitSnapshot((prev) => ({ ...prev, preferences: next }));
      showToast('Preferences saved.');
      if (mode === 'firebase') {
        await persistPreferences(snapshot.profile.ownerId, next);
      }
      if (snapshot.wardrobe.length >= 2) {
        const res = generateOutfits(snapshot.wardrobe, activeRequest, next.learnedWeights);
        setGenResult(res);
      }
    },
    [snapshot, mode, commitSnapshot, activeRequest, showToast]
  );

  const handleResetLearned = useCallback(async () => {
    if (!snapshot) return;
    const cleared: UserPreferences = {
      ...snapshot.preferences,
      learnedWeights: { styles: {}, palettes: {}, fits: {}, occasions: {} },
    };
    commitSnapshot((prev) => ({ ...prev, preferences: cleared }));
    showToast('Learned preferences reset.');
    if (mode === 'firebase') {
      await persistPreferences(snapshot.profile.ownerId, cleared);
    }
  }, [snapshot, mode, commitSnapshot, showToast]);

  const handleExportData = useCallback(() => {
    if (!snapshot) return;
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      mode,
      ...snapshot,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atelier-wardrobe-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported wardrobe data as JSON.');
  }, [snapshot, mode, showToast]);

  const handleDeleteAccount = useCallback(async () => {
    if (!snapshot) return;
    if (mode === 'demo') {
      clearDemoState();
      const fresh = loadDemoState();
      setSnapshot(fresh);
      runInitialLocalGeneration(fresh);
      showToast('Sample wardrobe reset to defaults.');
      return;
    }
    const uid = snapshot.profile.ownerId;
    try {
      await deleteAllUserFirestoreData(uid);
      if (auth.currentUser) {
        try {
          await deleteUser(auth.currentUser);
        } catch {
          await signOut(auth);
        }
      }
      setMode('none');
      setSnapshot(null);
      setGenResult(null);
      showToast('Account data deleted.');
    } catch {
      showToast('Could not finish deleting all data. Please re-authenticate and retry.');
    }
  }, [snapshot, mode, runInitialLocalGeneration, showToast]);

  const handleCompleteOnboarding = useCallback(
    async (prefs: UserPreferences, avatar: AvatarConfig, goToAddItem: boolean) => {
      if (!snapshot) return;
      const nextProfile = { ...snapshot.profile, onboardingComplete: true };
      commitSnapshot((prev) => ({
        ...prev,
        profile: nextProfile,
        preferences: prefs,
        avatar,
      }));
      if (mode === 'firebase') {
        await Promise.all([
          persistProfile(snapshot.profile.ownerId, { onboardingComplete: true }),
          persistPreferences(snapshot.profile.ownerId, prefs),
          persistAvatar(snapshot.profile.ownerId, avatar),
        ]);
      }
      if (goToAddItem) {
        setActiveTab('closet');
        setItemModalState({ open: true, item: null });
      }
    },
    [snapshot, mode, commitSnapshot]
  );

  const handleSkipOnboarding = useCallback(async () => {
    if (!snapshot) return;
    commitSnapshot((prev) => ({
      ...prev,
      profile: { ...prev.profile, onboardingComplete: true },
    }));
    if (mode === 'firebase') {
      await persistProfile(snapshot.profile.ownerId, { onboardingComplete: true });
    }
  }, [snapshot, mode, commitSnapshot]);

  // Loading gate while auth state initializes
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F7] text-[#171614]">
        <div className="text-center">
          <h1 className="font-display text-4xl font-semibold tracking-tight">Atelier</h1>
          <p className="mt-2 text-xs text-[#78736B]">Preparing your wardrobe...</p>
        </div>
      </div>
    );
  }

  // Signed-out / landing screen
  if (mode === 'none' || !snapshot) {
    return (
      <AuthScreen
        onGoogleSignIn={handleGoogleSignIn}
        onStartDemo={enterDemoMode}
        authError={authError}
        loading={authLoading}
      />
    );
  }

  // New real user onboarding wizard (skippable)
  if (mode === 'firebase' && !snapshot.profile.onboardingComplete) {
    return (
      <OnboardingWizard
        preferences={snapshot.preferences}
        avatar={snapshot.avatar}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
      />
    );
  }

  const isDemo = mode === 'demo';
  const recentGenerated = genResult?.outfits ?? [];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FAF9F7] text-[#171614] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#E4E1DA] lg:bg-white lg:sticky lg:top-0 lg:h-screen lg:px-5 lg:py-6">
        <div>
          <div className="px-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#171614]">Atelier</h1>
            <p className="mt-0.5 text-[11px] text-[#78736B]">
              {isDemo ? 'Isolated sample wardrobe' : 'Synced personal wardrobe'}
            </p>
          </div>

          <nav aria-label="Primary navigation" className="mt-7 space-y-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#171614] text-[#FAF9F7]'
                      : 'text-[#5C5852] hover:bg-[#F2F0EC] hover:text-[#171614]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setItemModalState({ open: true, item: null })}
            className="mt-6 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D8D4CC] bg-[#FAF9F7] px-4 text-sm font-medium text-[#171614] hover:bg-[#F2F0EC] transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add garment</span>
          </button>
        </div>

        <div className="space-y-3">
          <PWAInstallButton variant="full" />
          <div className="border-t border-[#E4E1DA] pt-3 px-1">
            <p className="text-xs font-medium text-[#171614] truncate">{snapshot.profile.displayName}</p>
            <p className="text-[11px] text-[#78736B] tabular-nums">
              {snapshot.wardrobe.length} pieces · {snapshot.savedOutfits.length} saved
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Sticky Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E4E1DA] bg-[#FAF9F7]/95 px-4 backdrop-blur-sm lg:hidden">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-display text-2xl font-semibold tracking-tight text-[#171614]">Atelier</span>
          {isDemo && <span className="text-[10px] text-[#78736B] truncate">Sample</span>}
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={() => setItemModalState({ open: true, item: null })}
            aria-label="Add garment"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#171614] text-[#FAF9F7]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 py-5 sm:px-6 lg:px-10 lg:py-8 pb-24 lg:pb-10">
        <div className="mx-auto max-w-6xl">
          {activeTab === 'discover' && (
            <DiscoverScreen
              profile={snapshot.profile}
              isDemo={isDemo}
              avatar={snapshot.avatar}
              wardrobe={snapshot.wardrobe}
              recentGenerated={recentGenerated}
              savedOutfits={snapshot.savedOutfits}
              onQuickOccasion={handleQuickOccasion}
              onQuickPrompt={handleQuickPrompt}
              onOpenAddItem={() => setItemModalState({ open: true, item: null })}
              onSelectOutfit={(outfit) => setInspectedOutfit(outfit)}
              onOpenSavedLooks={() => {
                setClosetTab('saved');
                setActiveTab('closet');
              }}
              onOpenAvatar={() => setActiveTab('avatar')}
            />
          )}

          {activeTab === 'generate' && (
            <GenerateScreen
              avatar={snapshot.avatar}
              wardrobe={snapshot.wardrobe}
              result={genResult}
              activeRequest={activeRequest}
              generating={generating}
              interpretationNote={interpretationNote}
              savedOutfitKeys={savedOutfitKeys}
              onRunGenerate={executeGeneration}
              onRunRefine={handleRunRefine}
              onSaveOutfit={handleSaveOutfit}
              onSkipOutfit={handleSkipOutfit}
              onInspectOutfit={(outfit) => setInspectedOutfit(outfit)}
              onTogglePin={handleTogglePin}
              onExcludeItem={handleExcludeItem}
              onRelaxConstraint={handleRelaxConstraint}
              onOpenAddItem={() => setItemModalState({ open: true, item: null })}
            />
          )}

          {activeTab === 'closet' && (
            <ClosetScreen
              avatar={snapshot.avatar}
              wardrobe={snapshot.wardrobe}
              savedOutfits={snapshot.savedOutfits}
              history={snapshot.history}
              initialTab={closetTab}
              onAddItem={() => setItemModalState({ open: true, item: null })}
              onEditItem={(item) => setItemModalState({ open: true, item })}
              onDeleteItem={handleDeleteItem}
              onToggleFavorite={handleToggleFavorite}
              onToggleAvailable={handleToggleAvailable}
              onMarkItemWorn={handleMarkItemWorn}
              onDeleteSavedOutfit={handleDeleteSavedOutfit}
              onUpdateSavedNotes={handleUpdateSavedNotes}
              onMarkSavedWorn={handleMarkSavedWorn}
            />
          )}

          {activeTab === 'avatar' && (
            <AvatarScreen
              avatar={snapshot.avatar}
              recentOutfits={recentGenerated}
              wardrobe={snapshot.wardrobe}
              onSaveAvatar={handleSaveAvatar}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileScreen
              profile={snapshot.profile}
              preferences={snapshot.preferences}
              isDemo={isDemo}
              lastResult={genResult}
              onUpdatePreferences={handleUpdatePreferences}
              onResetLearned={handleResetLearned}
              onExportData={handleExportData}
              onDeleteAccount={handleDeleteAccount}
              onSignOut={handleSignOut}
              onOpenGoogleSignIn={handleGoogleSignIn}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation (5 core tabs, >=44px tap targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E4E1DA] bg-[#FAF9F7]/95 backdrop-blur-sm pb-safe lg:hidden"
      >
        <div className="grid h-[58px] grid-cols-5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            const shortLabel = label.replace('My ', '');
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                  active ? 'text-[#171614]' : 'text-[#78736B]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} aria-hidden="true" />
                <span className="truncate max-w-[64px]">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {inspectedOutfit && (
        <OutfitDetailModal
          outfit={inspectedOutfit}
          avatar={snapshot.avatar}
          pinnedIds={activeRequest.requiredItemIds ?? []}
          isSaved={savedOutfitKeys.has(canonicalOutfitKey(inspectedOutfit.itemIds))}
          onClose={() => setInspectedOutfit(null)}
          onSave={() => handleSaveOutfit(inspectedOutfit)}
          onMarkWorn={() => handleMarkOutfitWorn(inspectedOutfit)}
          onTogglePin={handleTogglePin}
          onExcludeItem={handleExcludeItem}
          onQuickRefine={handleRunRefine}
          onRate={(stars) => handleRateOutfit(inspectedOutfit, stars)}
          allWardrobe={snapshot.wardrobe}
        />
      )}

      {itemModalState.open && (
        <AddEditItemModal
          ownerId={snapshot.profile.ownerId}
          initialItem={itemModalState.item}
          onSave={handleSaveItem}
          onClose={() => setItemModalState({ open: false, item: null })}
        />
      )}

      {/* Offline Status & Transient Toast */}
      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#171614] px-4 py-2.5 text-xs font-medium text-[#FAF9F7] shadow-lg lg:bottom-6 whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AtelierApp />
    </ErrorBoundary>
  );
}
