import { validateUploadFile } from '../engine/promptFallback';

const DB_NAME = 'atelier_image_store_v1';
const STORE_NAME = 'images';
const DB_VERSION = 1;

function openImageDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalImage(imageId: string, blob: Blob): Promise<string> {
  const db = await openImageDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, imageId);
    tx.oncomplete = () => resolve(`idb:${imageId}`);
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLocalImageBlob(imageRef: string): Promise<Blob | null> {
  if (!imageRef.startsWith('idb:')) return null;
  const key = imageRef.slice(4);
  try {
    const db = await openImageDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteLocalImage(imageRef?: string): Promise<void> {
  if (!imageRef || !imageRef.startsWith('idb:')) return;
  const key = imageRef.slice(4);
  try {
    const db = await openImageDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal local cache cleanup
  }
}

export async function clearAllLocalImages(): Promise<void> {
  try {
    const db = await openImageDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

/**
 * Compresses an uploaded image client-side so it fits comfortably on ordinary
 * mobile devices and stays well below AI request size caps.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 760,
  quality = 0.8
): Promise<{ blob: Blob; base64: string; mimeType: 'image/jpeg' | 'image/webp' }> {
  const check = validateUploadFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Unsupported image file.');
  }

  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable for image compression.');
  ctx.fillStyle = '#F2F0EC';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const mimeType: 'image/jpeg' | 'image/webp' = 'image/jpeg';
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image compression failed.'))),
      mimeType,
      quality
    );
  });

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode image.'));
    reader.readAsDataURL(blob);
  });

  return { blob, base64, mimeType };
}

/**
 * Storage capability descriptor communicated honestly to users:
 * Cloud image sync via Firebase Storage requires a Storage bucket enabled in the project.
 * Until then, uploaded garment photos are stored locally in IndexedDB on this device.
 */
export const IMAGE_STORAGE_MODE = {
  kind: 'indexeddb' as const,
  label: 'Local device storage (IndexedDB)',
  syncsAcrossDevices: false,
  note: 'Wardrobe photos are compressed and cached locally on this device so they load fast and never bloat database records. Metadata syncs across devices when signed in; uploaded photos remain local unless cloud storage is enabled.',
};
