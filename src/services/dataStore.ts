import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_AVATAR, DEFAULT_PREFERENCES, SAMPLE_OWNER_ID, SAMPLE_WARDROBE } from '../engine/demoWardrobe';
import type {
  AvatarConfig,
  OutfitFeedback,
  OutfitHistoryEntry,
  SavedOutfit,
  UserPreferences,
  UserProfile,
  WardrobeItem,
} from '../types/fashion';
import { db, handleFirestoreError, OperationType } from './firebase';
import { clearAllLocalImages, deleteLocalImage } from './imageStorage';

const DEMO_STORAGE_KEY = 'atelier_demo_state_v1';

export interface AppDataSnapshot {
  profile: UserProfile;
  preferences: UserPreferences;
  avatar: AvatarConfig;
  wardrobe: WardrobeItem[];
  savedOutfits: SavedOutfit[];
  history: OutfitHistoryEntry[];
  feedback: OutfitFeedback[];
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function cleanForFirestore<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

// --- Isolated Sample Demo Persistence (never mixed with real Firebase user data) ---
export function loadDemoState(): AppDataSnapshot {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDataSnapshot;
      if (parsed && Array.isArray(parsed.wardrobe)) return parsed;
    }
  } catch {
    // Corrupted local cache falls back cleanly to initial sample state
  }
  const initial: AppDataSnapshot = {
    profile: {
      ownerId: SAMPLE_OWNER_ID,
      displayName: 'Guest Stylist',
      onboardingComplete: true,
      storageNoticeDismissed: false,
    },
    preferences: { ...DEFAULT_PREFERENCES },
    avatar: { ...DEFAULT_AVATAR },
    wardrobe: SAMPLE_WARDROBE.map((w) => ({ ...w })),
    savedOutfits: [],
    history: [],
    feedback: [],
  };
  saveDemoState(initial);
  return initial;
}

export function saveDemoState(state: AppDataSnapshot): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota full fallback
  }
}

export function clearDemoState(): void {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Non-fatal
  }
}

// --- Firestore Real User Persistence (strictly owner-isolated + bounded queries) ---
export async function loadUserSnapshotFromFirestore(
  uid: string,
  displayName: string,
  email?: string
): Promise<AppDataSnapshot> {
  const userDocRef = doc(db, 'users', uid);
  let profile: UserProfile;

  try {
    const snap = await getDoc(userDocRef);
    if (!snap.exists()) {
      profile = {
        ownerId: uid,
        displayName: displayName.slice(0, 80) || 'Member',
        email: email?.slice(0, 160),
        onboardingComplete: false,
        storageNoticeDismissed: false,
      };
      await setDoc(userDocRef, {
        ...cleanForFirestore(profile as unknown as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const d = snap.data();
      profile = {
        ownerId: uid,
        displayName: String(d.displayName ?? displayName),
        email: d.email ? String(d.email) : email,
        onboardingComplete: Boolean(d.onboardingComplete),
        storageNoticeDismissed: Boolean(d.storageNoticeDismissed),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  let preferences: UserPreferences = { ...DEFAULT_PREFERENCES, ownerId: uid };
  try {
    const prefRef = doc(db, 'users', uid, 'preferences', 'default');
    const snap = await getDoc(prefRef);
    if (snap.exists()) {
      const d = snap.data();
      preferences = {
        ownerId: uid,
        preferredStyles: Array.isArray(d.preferredStyles) ? d.preferredStyles : DEFAULT_PREFERENCES.preferredStyles,
        preferredColors: Array.isArray(d.preferredColors) ? d.preferredColors : DEFAULT_PREFERENCES.preferredColors,
        avoidedColors: Array.isArray(d.avoidedColors) ? d.avoidedColors : [],
        fitPreferences: Array.isArray(d.fitPreferences) ? d.fitPreferences : DEFAULT_PREFERENCES.fitPreferences,
        defaultWeather: d.defaultWeather ?? 'mild',
        temperatureUnit: d.temperatureUnit === 'F' ? 'F' : 'C',
        privacyLocalImagesOnly: d.privacyLocalImagesOnly !== false,
        learnedWeights: d.learnedWeights ?? { styles: {}, palettes: {}, fits: {}, occasions: {} },
      };
    } else {
      await setDoc(prefRef, {
        ownerId: uid,
        preferredStyles: preferences.preferredStyles,
        preferredColors: preferences.preferredColors,
        avoidedColors: preferences.avoidedColors,
        fitPreferences: preferences.fitPreferences,
        defaultWeather: preferences.defaultWeather,
        temperatureUnit: preferences.temperatureUnit,
        privacyLocalImagesOnly: preferences.privacyLocalImagesOnly,
        learnedWeights: preferences.learnedWeights,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/preferences/default`);
  }

  let avatar: AvatarConfig = { ...DEFAULT_AVATAR, ownerId: uid };
  try {
    const avRef = doc(db, 'users', uid, 'avatars', 'default');
    const snap = await getDoc(avRef);
    if (snap.exists()) {
      const d = snap.data();
      avatar = { ...DEFAULT_AVATAR, ...d, id: 'default', ownerId: uid } as AvatarConfig;
    } else {
      const payload = cleanForFirestore({
        ownerId: uid,
        name: avatar.name,
        skinTone: avatar.skinTone,
        faceShape: avatar.faceShape,
        hairstyle: avatar.hairstyle,
        hairColor: avatar.hairColor,
        eyeStyle: avatar.eyeStyle,
        facialHair: avatar.facialHair,
        facialDetail: avatar.facialDetail,
        bodyFrame: avatar.bodyFrame,
        heightProportion: avatar.heightProportion,
        glasses: avatar.glasses,
        earrings: avatar.earrings,
        updatedAt: serverTimestamp(),
      });
      await setDoc(avRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/avatars/default`);
  }

  const wardrobe: WardrobeItem[] = [];
  try {
    const q = query(collection(db, 'users', uid, 'wardrobe'), where('ownerId', '==', uid), limit(250));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      wardrobe.push({ ...d, id: docSnap.id, ownerId: uid } as WardrobeItem);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/wardrobe`);
  }

  const savedOutfits: SavedOutfit[] = [];
  try {
    const q = query(collection(db, 'users', uid, 'savedOutfits'), where('ownerId', '==', uid), limit(120));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      savedOutfits.push({ ...d, id: docSnap.id, ownerId: uid } as SavedOutfit);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/savedOutfits`);
  }

  const history: OutfitHistoryEntry[] = [];
  try {
    const q = query(collection(db, 'users', uid, 'outfitHistory'), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const wornAt = d.wornAt?.toDate ? d.wornAt.toDate().toISOString() : new Date().toISOString();
      history.push({ ...d, id: docSnap.id, ownerId: uid, wornAt } as OutfitHistoryEntry);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/outfitHistory`);
  }

  const feedback: OutfitFeedback[] = [];
  try {
    const q = query(collection(db, 'users', uid, 'feedback'), where('ownerId', '==', uid), limit(80));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const createdAt = d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString();
      feedback.push({ ...d, id: docSnap.id, ownerId: uid, createdAt } as OutfitFeedback);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/feedback`);
  }

  return { profile, preferences, avatar, wardrobe, savedOutfits, history, feedback };
}

export async function persistProfile(uid: string, patch: Partial<UserProfile>): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...cleanForFirestore(patch as unknown as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistPreferences(uid: string, prefs: UserPreferences): Promise<void> {
  const path = `users/${uid}/preferences/default`;
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'default'), {
      ownerId: uid,
      preferredStyles: prefs.preferredStyles.slice(0, 20),
      preferredColors: prefs.preferredColors.slice(0, 20),
      avoidedColors: prefs.avoidedColors.slice(0, 20),
      fitPreferences: prefs.fitPreferences.slice(0, 12),
      defaultWeather: prefs.defaultWeather,
      temperatureUnit: prefs.temperatureUnit,
      privacyLocalImagesOnly: prefs.privacyLocalImagesOnly,
      learnedWeights: prefs.learnedWeights,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistAvatar(uid: string, avatar: AvatarConfig): Promise<void> {
  const path = `users/${uid}/avatars/default`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'avatars', 'default'),
      cleanForFirestore({
        ownerId: uid,
        name: avatar.name.slice(0, 60),
        skinTone: avatar.skinTone,
        faceShape: avatar.faceShape,
        hairstyle: avatar.hairstyle,
        hairColor: avatar.hairColor,
        eyeStyle: avatar.eyeStyle,
        facialHair: avatar.facialHair,
        facialDetail: avatar.facialDetail,
        bodyFrame: avatar.bodyFrame,
        heightProportion: avatar.heightProportion,
        glasses: avatar.glasses,
        earrings: avatar.earrings,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function buildWardrobeWritePayload(uid: string, item: WardrobeItem) {
  return cleanForFirestore({
    ownerId: uid,
    name: item.name.slice(0, 100),
    category: item.category,
    subcategory: item.subcategory?.slice(0, 48),
    brand: item.brand?.slice(0, 60),
    notes: item.notes?.slice(0, 400),
    imageRef: item.imageRef && item.imageRef.length <= 300 ? item.imageRef : undefined,
    imageStorageKind: item.imageStorageKind ?? (item.imageRef?.startsWith('idb:') ? 'indexeddb' : item.imageRef ? 'asset' : 'none'),
    primaryColor: item.primaryColor.slice(0, 40),
    primaryHex: /^#[0-9a-fA-F]{6}$/.test(item.primaryHex) ? item.primaryHex.toUpperCase() : '#8A8B8E',
    secondaryColors: item.secondaryColors?.slice(0, 6),
    secondaryHexes: item.secondaryHexes?.slice(0, 6),
    formality: Math.max(1, Math.min(5, Math.round(item.formality))),
    styleTags: item.styleTags?.slice(0, 12),
    occasions: item.occasions?.slice(0, 18),
    fit: item.fit,
    silhouette: item.silhouette,
    volume: item.volume,
    length: item.length,
    waistRise: item.waistRise,
    sleeveLength: item.sleeveLength,
    neckline: item.neckline,
    fabric: item.fabric?.slice(0, 32),
    texture: item.texture?.slice(0, 32),
    pattern: item.pattern,
    patternScale: item.patternScale,
    seasons: item.seasons?.slice(0, 6),
    weather: item.weather?.slice(0, 8),
    favorite: Boolean(item.favorite),
    available: Boolean(item.available),
    wearCount: Math.max(0, Math.round(item.wearCount || 0)),
    lastWornAt: item.lastWornAt?.slice(0, 40),
    userTags: item.userTags?.slice(0, 12),
    rating: item.rating,
    setId: item.setId?.slice(0, 64),
  });
}

export async function createWardrobeItemDoc(uid: string, item: WardrobeItem): Promise<void> {
  const path = `users/${uid}/wardrobe/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'wardrobe', item.id), {
      ...buildWardrobeWritePayload(uid, item),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWardrobeItemDoc(uid: string, item: WardrobeItem): Promise<void> {
  const path = `users/${uid}/wardrobe/${item.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'wardrobe', item.id), {
      ...buildWardrobeWritePayload(uid, item),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWardrobeItemDoc(uid: string, item: WardrobeItem): Promise<void> {
  const path = `users/${uid}/wardrobe/${item.id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'wardrobe', item.id));
    await deleteLocalImage(item.imageRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSavedOutfitDoc(uid: string, outfit: SavedOutfit): Promise<void> {
  const path = `users/${uid}/savedOutfits/${outfit.id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'savedOutfits', outfit.id),
      cleanForFirestore({
        ownerId: uid,
        title: outfit.title.slice(0, 100),
        itemIds: outfit.itemIds.slice(0, 12),
        occasion: outfit.occasion,
        dressCode: outfit.dressCode,
        score: Math.round(Math.max(0, Math.min(100, outfit.score))),
        styleSummary: outfit.styleSummary?.slice(0, 240),
        explanation: outfit.explanation?.slice(0, 500),
        notes: outfit.notes?.slice(0, 400),
        rating: outfit.rating,
        wearCount: Math.max(0, Math.round(outfit.wearCount || 0)),
        lastWornAt: outfit.lastWornAt?.slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedOutfitMetaDoc(
  uid: string,
  outfitId: string,
  patch: { title?: string; notes?: string; rating?: number; wearCount?: number; lastWornAt?: string }
): Promise<void> {
  const path = `users/${uid}/savedOutfits/${outfitId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'savedOutfits', outfitId), {
      ...cleanForFirestore(patch as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedOutfitDoc(uid: string, outfitId: string): Promise<void> {
  const path = `users/${uid}/savedOutfits/${outfitId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedOutfits', outfitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordHistoryEntryDoc(uid: string, entry: OutfitHistoryEntry): Promise<void> {
  const path = `users/${uid}/outfitHistory/${entry.id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'outfitHistory', entry.id),
      cleanForFirestore({
        ownerId: uid,
        outfitId: entry.outfitId,
        title: entry.title.slice(0, 100),
        itemIds: entry.itemIds.slice(0, 12),
        occasion: entry.occasion,
        wornAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordFeedbackDoc(uid: string, fb: OutfitFeedback): Promise<void> {
  const path = `users/${uid}/feedback/${fb.id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'feedback', fb.id),
      cleanForFirestore({
        ownerId: uid,
        action: fb.action,
        itemIds: fb.itemIds?.slice(0, 12),
        styleTags: fb.styleTags?.slice(0, 12),
        palette: fb.palette?.slice(0, 10),
        fits: fb.fits?.slice(0, 8),
        occasion: fb.occasion,
        rating: fb.rating,
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllUserFirestoreData(uid: string): Promise<void> {
  const subcollections = [
    'preferences',
    'avatars',
    'wardrobe',
    'savedOutfits',
    'outfitHistory',
    'feedback',
    'generationSessions',
  ];
  try {
    const batch = writeBatch(db);
    for (const sub of subcollections) {
      const q = query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(250));
      const snap = await getDocs(q);
      snap.forEach((docSnap) => batch.delete(docSnap.ref));
    }
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
    await clearAllLocalImages();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
