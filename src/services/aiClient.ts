import {
  parsePromptDeterministically,
  sanitizeAiConstraints,
} from '../engine/promptFallback';
import type {
  GarmentCategory,
  GarmentClassificationResult,
  GenerationRequest,
  OutfitCandidate,
  WardrobeItem,
} from '../types/fashion';
import { CATEGORY_META } from '../engine/taxonomy';

function summarizeWardrobe(wardrobe: WardrobeItem[]) {
  return wardrobe.slice(0, 80).map((w) => ({
    id: w.id,
    name: w.name,
    category: w.category,
    primaryColor: w.primaryColor,
  }));
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function interpretOutfitPrompt(
  prompt: string,
  wardrobe: WardrobeItem[]
): Promise<{ constraints: Partial<GenerationRequest>; source: 'gemini' | 'local_rules'; note?: string }> {
  const localParsed = parsePromptDeterministically(prompt, wardrobe);
  try {
    const res = await fetchWithTimeout(
      '/api/ai/interpret-prompt',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, wardrobe: summarizeWardrobe(wardrobe) }),
      },
      4500
    );
    if (!res.ok) {
      return {
        constraints: localParsed,
        source: 'local_rules',
        note: 'Used built-in rule parser while AI interpreter is unavailable.',
      };
    }
    const data = (await res.json()) as { constraints?: unknown };
    const sanitized = sanitizeAiConstraints(data.constraints, wardrobe, prompt);
    // Merge deterministic item/color detections as safety net when AI omits them
    return {
      constraints: {
        ...localParsed,
        ...sanitized,
        excludedItemIds: Array.from(
          new Set([...(localParsed.excludedItemIds ?? []), ...(sanitized.excludedItemIds ?? [])])
        ),
        requiredItemIds: Array.from(
          new Set([...(localParsed.requiredItemIds ?? []), ...(sanitized.requiredItemIds ?? [])])
        ),
        excludedColors: Array.from(
          new Set([...(localParsed.excludedColors ?? []), ...(sanitized.excludedColors ?? [])])
        ),
      },
      source: 'gemini',
    };
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === 'AbortError';
    return {
      constraints: localParsed,
      source: 'local_rules',
      note: timedOut
        ? 'AI interpreter took too long — used built-in rule parser for instant results.'
        : 'Used built-in rule parser for instant results.',
    };
  }
}

export async function refineOutfitRequest(
  refinement: string,
  currentRequest: GenerationRequest,
  wardrobe: WardrobeItem[]
): Promise<{ constraints: Partial<GenerationRequest>; source: 'gemini' | 'local_rules' }> {
  const localDelta = parsePromptDeterministically(refinement, wardrobe);
  try {
    const res = await fetchWithTimeout(
      '/api/ai/refine-prompt',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refinement,
          currentRequest,
          wardrobe: summarizeWardrobe(wardrobe),
        }),
      },
      4500
    );
    if (!res.ok) return { constraints: { ...currentRequest, ...localDelta }, source: 'local_rules' };
    const data = (await res.json()) as { constraints?: unknown };
    const sanitized = sanitizeAiConstraints(data.constraints, wardrobe, refinement);
    return { constraints: { ...currentRequest, ...localDelta, ...sanitized }, source: 'gemini' };
  } catch {
    return { constraints: { ...currentRequest, ...localDelta }, source: 'local_rules' };
  }
}

export async function classifyGarmentPhoto(
  base64Data: string,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
): Promise<GarmentClassificationResult> {
  const fallback: GarmentClassificationResult = {
    name: '',
    category: 'tops',
    subcategory: '',
    primaryColor: 'Grey',
    primaryHex: '#8A8B8E',
    secondaryColors: [],
    pattern: 'solid',
    fabric: 'unknown',
    texture: 'unknown',
    fit: 'regular',
    formality: 3,
    styleTags: ['minimalist', 'casual'],
    occasions: ['everyday', 'casual'],
    confidence: { overall: 0, category: 0, color: 0, fabric: 0 },
    source: 'manual_fallback',
    note: 'Image analysis unavailable. Please review and enter garment details manually.',
  };

  try {
    const res = await fetchWithTimeout(
      '/api/ai/classify-garment',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64Data, mimeType }),
      },
      12000
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as { classification?: Record<string, unknown> };
    const c = data.classification;
    if (!c) return fallback;

    const categoryRaw = typeof c.category === 'string' && c.category in CATEGORY_META
      ? (c.category as GarmentCategory)
      : 'other';

    const confObj = (c.confidence ?? {}) as Record<string, unknown>;
    const overall = typeof confObj.overall === 'number' ? Math.max(0, Math.min(1, confObj.overall)) : 0.5;
    const categoryConf = typeof confObj.category === 'number' ? Math.max(0, Math.min(1, confObj.category)) : 0.5;
    const colorConf = typeof confObj.color === 'number' ? Math.max(0, Math.min(1, confObj.color)) : 0.5;
    const fabricConf = typeof confObj.fabric === 'number' ? Math.max(0, Math.min(1, confObj.fabric)) : 0.3;

    const formalityNum = typeof c.formality === 'number' ? Math.max(1, Math.min(5, Math.round(c.formality))) : 3;

    return {
      name: typeof c.name === 'string' ? c.name.slice(0, 80) : '',
      category: categoryRaw,
      subcategory: typeof c.subcategory === 'string' ? c.subcategory.slice(0, 48) : '',
      primaryColor: typeof c.primaryColor === 'string' ? c.primaryColor.slice(0, 32) : 'Grey',
      primaryHex: typeof c.primaryHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.primaryHex) ? c.primaryHex.toUpperCase() : '#8A8B8E',
      secondaryColors: Array.isArray(c.secondaryColors) ? c.secondaryColors.filter((s): s is string => typeof s === 'string').slice(0, 3) : [],
      pattern: (typeof c.pattern === 'string' ? c.pattern : 'solid') as GarmentClassificationResult['pattern'],
      fabric: fabricConf >= 0.45 && typeof c.fabric === 'string' ? c.fabric : 'unknown',
      texture: fabricConf >= 0.45 && typeof c.texture === 'string' ? c.texture : 'unknown',
      fit: (typeof c.fit === 'string' ? c.fit : 'regular') as GarmentClassificationResult['fit'],
      formality: formalityNum as 1 | 2 | 3 | 4 | 5,
      styleTags: Array.isArray(c.styleTags) ? c.styleTags.filter((s): s is string => typeof s === 'string').slice(0, 6) as GarmentClassificationResult['styleTags'] : [],
      occasions: Array.isArray(c.occasions) ? c.occasions.filter((s): s is string => typeof s === 'string').slice(0, 8) as GarmentClassificationResult['occasions'] : [],
      confidence: { overall, category: categoryConf, color: colorConf, fabric: fabricConf },
      source: 'gemini',
      note: overall < 0.65 ? 'Low confidence — please double-check these suggested attributes before saving.' : undefined,
    };
  } catch {
    return fallback;
  }
}

export async function enhanceOutfitExplanation(outfit: OutfitCandidate): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(
      '/api/ai/explain-outfit',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          occasion: outfit.occasion,
          styleSummary: outfit.styleSummary,
          score: outfit.score,
          harmonyKind: outfit.harmonyKind,
          items: outfit.items.map((i) => ({
            name: i.name,
            category: i.category,
            primaryColor: i.primaryColor,
            formality: i.formality,
            fit: i.fit,
            fabric: i.fabric,
          })),
          breakdown: outfit.breakdown,
        }),
      },
      6000
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { explanation?: string };
    return data.explanation ?? null;
  } catch {
    return null;
  }
}
