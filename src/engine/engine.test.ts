import test from 'node:test';
import assert from 'node:assert/strict';
import type { WardrobeItem } from '../types/fashion';
import { evaluateColorHarmony, hexToOklch, hueDistance } from './color';
import { evaluateHardFilters } from './compatibility';
import { SAMPLE_WARDROBE } from './demoWardrobe';
import { generateOutfits } from './engine';
import { applyFeedbackToWeights } from './learning';
import { normalizeItem } from './normalize';
import {
  parsePromptDeterministically,
  sanitizeAiConstraints,
  validateUploadFile,
} from './promptFallback';
import { evaluateFormality, evaluateSilhouette } from './scoring';

function makeItem(overrides: Partial<WardrobeItem> & { id: string; name: string; category: WardrobeItem['category'] }): WardrobeItem {
  return {
    ownerId: 'u1',
    primaryColor: 'Black',
    primaryHex: '#181818',
    formality: 3,
    fit: 'regular',
    favorite: false,
    available: true,
    wearCount: 0,
    ...overrides,
  };
}

test('Outfit construction: valid top + bottom + shoes passes hard filters', () => {
  const top = normalizeItem(makeItem({ id: 't1', name: 'White Shirt', category: 'shirts', primaryColor: 'White', primaryHex: '#F7F7F5', formality: 3 }));
  const bottom = normalizeItem(makeItem({ id: 'b1', name: 'Charcoal Trousers', category: 'trousers', primaryColor: 'Charcoal', primaryHex: '#3B3D40', formality: 4 }));
  const shoes = normalizeItem(makeItem({ id: 's1', name: 'Black Loafers', category: 'shoes', primaryColor: 'Black', primaryHex: '#181818', formality: 4 }));
  const res = evaluateHardFilters([top, bottom, shoes], { occasion: 'dinner', dressCode: 'smart_casual' });
  assert.equal(res.passed, true);
});

test('Outfit construction: dress + shoes passes; dress + trousers rejected', () => {
  const dress = normalizeItem(makeItem({ id: 'd1', name: 'Black Midi Dress', category: 'dresses', formality: 4 }));
  const trousers = normalizeItem(makeItem({ id: 'b1', name: 'Grey Trousers', category: 'trousers', formality: 4 }));
  const shoes = normalizeItem(makeItem({ id: 's1', name: 'Black Loafers', category: 'shoes', formality: 4 }));

  assert.equal(evaluateHardFilters([dress, shoes], { occasion: 'dinner' }).passed, true);
  const bad = evaluateHardFilters([dress, trousers, shoes], { occasion: 'dinner' });
  assert.equal(bad.passed, false);
  assert.ok(bad.reasons.some((r) => r.code === 'MUTUALLY_EXCLUSIVE_GARMENTS'));
});

test('Outfit construction: jumpsuit-based outfit works', () => {
  const js = normalizeItem(makeItem({ id: 'j1', name: 'Olive Jumpsuit', category: 'jumpsuits', primaryColor: 'Olive', primaryHex: '#6B7259', formality: 3 }));
  const shoes = normalizeItem(makeItem({ id: 's1', name: 'Minimal Sneakers', category: 'sneakers', primaryColor: 'Off-White', primaryHex: '#F2EFE9', formality: 2 }));
  const res = evaluateHardFilters([js, shoes], { occasion: 'smart_casual' });
  assert.equal(res.passed, true);
});

test('Outfit construction: missing essential garment and duplicates are rejected', () => {
  const top = normalizeItem(makeItem({ id: 't1', name: 'Top', category: 'tops', formality: 2 }));
  const shoes = normalizeItem(makeItem({ id: 's1', name: 'Sneakers', category: 'sneakers', formality: 2 }));
  const missing = evaluateHardFilters([top, shoes], { occasion: 'casual' });
  assert.equal(missing.passed, false);
  assert.ok(missing.reasons.some((r) => r.code === 'MISSING_ESSENTIAL'));

  const dup = evaluateHardFilters([top, top, shoes], { occasion: 'casual' });
  assert.equal(dup.passed, false);
  assert.ok(dup.reasons.some((r) => r.code === 'DUPLICATE_ITEM'));
});

test('Outfit construction: coordinated set stays paired in generation', () => {
  const setTop = makeItem({ id: 'st1', name: 'Linen Set Shirt', category: 'shirts', primaryColor: 'Sand', primaryHex: '#CFC0A8', formality: 2, setId: 'linen_set' });
  const setBot = makeItem({ id: 'sb1', name: 'Linen Set Trousers', category: 'trousers', primaryColor: 'Sand', primaryHex: '#CFC0A8', formality: 2, setId: 'linen_set' });
  const shoes = makeItem({ id: 's1', name: 'Tan Sandals', category: 'sandals', primaryColor: 'Tan', primaryHex: '#A9845E', formality: 1 });
  const result = generateOutfits([setTop, setBot, shoes], { occasion: 'vacation', weather: 'warm', minScore: 65 });
  assert.ok(result.outfits.some((o) => o.templateId === 'coordinated_set'));
});

test('Color harmony: OKLCH neutral, monochromatic, complementary, analogous, triadic, patterned pickup', () => {
  const oklchRed = hexToOklch('#B3352D');
  const oklchGreen = hexToOklch('#2C6B4E');
  assert.ok(hueDistance(oklchRed.h, oklchGreen.h) > 100);

  const cream = normalizeItem(makeItem({ id: '1', name: 'Cream Knit', category: 'knitwear', primaryColor: 'Cream', primaryHex: '#F4F0E6' }));
  const charcoal = normalizeItem(makeItem({ id: '2', name: 'Charcoal Trousers', category: 'trousers', primaryColor: 'Charcoal', primaryHex: '#3B3D40' }));
  const neutralEval = evaluateColorHarmony([cream, charcoal]);
  assert.ok(neutralEval.score >= 85);

  const navy1 = normalizeItem(makeItem({ id: '3', name: 'Navy Top', category: 'shirts', primaryColor: 'Navy', primaryHex: '#1E2A44' }));
  const navy2 = normalizeItem(makeItem({ id: '4', name: 'Dark Blue Pants', category: 'trousers', primaryColor: 'Midnight Blue', primaryHex: '#1A243B' }));
  const monoEval = evaluateColorHarmony([navy1, navy2]);
  assert.equal(monoEval.kind, 'monochromatic');

  const blue = normalizeItem(makeItem({ id: '5', name: 'Cobalt Shirt', category: 'shirts', primaryColor: 'Cobalt', primaryHex: '#2148A3' }));
  const rust = normalizeItem(makeItem({ id: '6', name: 'Rust Trousers', category: 'trousers', primaryColor: 'Rust', primaryHex: '#9C4D31' }));
  const compEval = evaluateColorHarmony([blue, rust]);
  assert.ok(compEval.score >= 70);

  const teal = normalizeItem(makeItem({ id: '7', name: 'Teal Top', category: 'tops', primaryColor: 'Teal', primaryHex: '#2D6A6A' }));
  const sky = normalizeItem(makeItem({ id: '8', name: 'Sky Bottom', category: 'trousers', primaryColor: 'Sky Blue', primaryHex: '#8FB5D9' }));
  const analogEval = evaluateColorHarmony([teal, sky]);
  assert.ok(analogEval.score >= 75);

  const neon = normalizeItem(makeItem({ id: '9', name: 'Neon Shirt', category: 't_shirts', primaryColor: 'Neon', primaryHex: '#A4FF00' }));
  const brightOrange = normalizeItem(makeItem({ id: '10', name: 'Orange Pants', category: 'trousers', primaryColor: 'Orange', primaryHex: '#FF6200' }));
  const brightMagenta = normalizeItem(makeItem({ id: '11', name: 'Magenta Shoes', category: 'sneakers', primaryColor: 'Pink', primaryHex: '#FF1493' }));
  const clashEval = evaluateColorHarmony([neon, brightOrange, brightMagenta]);
  assert.ok(clashEval.score < 55);

  const patterned = normalizeItem(makeItem({
    id: '12', name: 'Striped Shirt', category: 'shirts', primaryColor: 'Navy', primaryHex: '#1E2A44',
    secondaryColors: ['Sand'], secondaryHexes: ['#CFC0A8'], pattern: 'striped', patternScale: 'small',
  }));
  const sandPant = normalizeItem(makeItem({ id: '13', name: 'Sand Chinos', category: 'trousers', primaryColor: 'Sand', primaryHex: '#CFC0A8' }));
  const pickupEval = evaluateColorHarmony([patterned, sandPant]);
  assert.ok(pickupEval.detail.toLowerCase().includes('secondary tone'));
});

test('Silhouette: oversized top + streamlined bottom beats oversized + oversized', () => {
  const bigTop = normalizeItem(makeItem({ id: '1', name: 'Oversized Knit', category: 'knitwear', fit: 'oversized', volume: 'high' }));
  const slimBot = normalizeItem(makeItem({ id: '2', name: 'Slim Trousers', category: 'trousers', fit: 'slim', silhouette: 'streamlined', volume: 'low' }));
  const bigBot = normalizeItem(makeItem({ id: '3', name: 'Wide Trousers', category: 'trousers', fit: 'oversized', silhouette: 'wide_leg', volume: 'high' }));
  const shoe = normalizeItem(makeItem({ id: '4', name: 'Loafers', category: 'shoes', volume: 'low' }));

  const balanced = evaluateSilhouette([bigTop, slimBot, shoe]);
  const heavy = evaluateSilhouette([bigTop, bigBot, shoe]);
  assert.ok(balanced.score > heavy.score);
});

test('Layering bulk: bulky knit under slim jacket is rejected by hard filter', () => {
  const bigKnit = normalizeItem(makeItem({ id: '1', name: 'Chunky Knit', category: 'knitwear', fit: 'oversized', volume: 'high', formality: 3 }));
  const slimJacket = normalizeItem(makeItem({ id: '2', name: 'Slim Blazer', category: 'jackets', fit: 'slim', formality: 4 }));
  const bot = normalizeItem(makeItem({ id: '3', name: 'Trousers', category: 'trousers', formality: 4 }));
  const shoe = normalizeItem(makeItem({ id: '4', name: 'Loafers', category: 'shoes', formality: 4 }));
  const res = evaluateHardFilters([bigKnit, slimJacket, bot, shoe], { occasion: 'dinner' });
  assert.equal(res.passed, false);
  assert.ok(res.reasons.some((r) => r.code === 'LAYERING_BULK'));
});

test('Occasion & formality: intentional tailored + clean sneakers works for smart casual, rejected for formal', () => {
  const shirt = normalizeItem(makeItem({ id: '1', name: 'White Oxford', category: 'shirts', primaryColor: 'White', primaryHex: '#F7F7F5', formality: 3 }));
  const trousers = normalizeItem(makeItem({ id: '2', name: 'Charcoal Wool Trousers', category: 'trousers', primaryColor: 'Charcoal', primaryHex: '#3B3D40', formality: 4 }));
  const cleanSneaker = normalizeItem(makeItem({ id: '3', name: 'White Leather Sneakers', category: 'sneakers', primaryColor: 'White', primaryHex: '#F2EFE9', formality: 2 }));

  const smartOk = evaluateHardFilters([shirt, trousers, cleanSneaker], { occasion: 'smart_casual' });
  assert.equal(smartOk.passed, true);
  const smartForm = evaluateFormality([shirt, trousers, cleanSneaker], { occasion: 'smart_casual' });
  assert.ok(smartForm.score >= 70);

  const formalFail = evaluateHardFilters([shirt, trousers, cleanSneaker], { occasion: 'formal_event', dressCode: 'formal' });
  assert.equal(formalFail.passed, false);
  assert.ok(formalFail.reasons.some((r) => r.code === 'DRESS_CODE_MISMATCH'));
});

test('Sample wardrobe dinner date prompt excludes red sneakers and respects diversity', () => {
  const prompt = 'Give me five stylish smart-casual outfits for a dinner date. Neutral colours, avoid my red sneakers.';
  const parsed = parsePromptDeterministically(prompt, SAMPLE_WARDROBE);
  assert.equal(parsed.occasion, 'date_night');
  assert.ok(parsed.excludedItemIds?.includes('sample_red_sneakers'));

  const result = generateOutfits(SAMPLE_WARDROBE, {
    ...parsed,
    occasion: parsed.occasion ?? 'date_night',
    limit: 5,
  });
  assert.ok(result.outfits.length >= 3);
  for (const outfit of result.outfits) {
    assert.ok(!outfit.itemIds.includes('sample_red_sneakers'));
    assert.ok(outfit.score >= 72);
    assert.ok(outfit.explanation.length > 10);
  }
  // Core item combos must be distinct
  const coreKeys = new Set(
    result.outfits.map((o) =>
      o.items
        .filter((i) => i.slotRole !== 'accessory')
        .map((i) => i.id)
        .sort()
        .join('|')
    )
  );
  assert.equal(coreKeys.size, result.outfits.length);
});

test('No-good-outfit fallback triggers instead of inventing bad outfits', () => {
  const beachOnly = SAMPLE_WARDROBE.filter((i) => ['sample_ecru_shorts', 'sample_tan_sandals', 'sample_sand_linen_shirt'].includes(i.id));
  const result = generateOutfits(beachOnly, { occasion: 'formal_event', dressCode: 'formal' });
  assert.equal(result.outfits.length, 0);
  assert.ok(result.fallbackSuggestions.length >= 1);
});

test('AI constraint sanitizer drops fake IDs and prevents bypassing hard rules', () => {
  const sanitized = sanitizeAiConstraints(
    {
      occasion: 'dinner',
      dressCode: 'smart_casual',
      requiredItemIds: ['nonexistent_item_999', 'sample_black_loafers'],
      excludedColors: ['neon'],
      formalityRange: [99, -2],
    },
    SAMPLE_WARDROBE
  );
  assert.deepEqual(sanitized.requiredItemIds, ['sample_black_loafers']);
  assert.equal(sanitized.formalityRange?.[0], 5);
  assert.equal(sanitized.formalityRange?.[1], 5);
  assert.deepEqual(sanitizeAiConstraints(null, SAMPLE_WARDROBE, 'beach party light colours').occasion, 'beach');
});

test('Personalization learning updates weights predictably and stays bounded', () => {
  let w: {
    styles: Record<string, number>;
    palettes: Record<string, number>;
    fits: Record<string, number>;
    occasions: Record<string, number>;
  } = { styles: {}, palettes: {}, fits: {}, occasions: {} };
  for (let i = 0; i < 12; i++) {
    w = applyFeedbackToWeights(w, { action: 'save', styleTags: ['minimalist'], palette: ['neutral'], fits: ['tailored'] });
  }
  assert.equal(w.styles.minimalist, 8);
  const afterDislike = applyFeedbackToWeights(w, { action: 'dislike', styleTags: ['minimalist'] });
  assert.ok(afterDislike.styles.minimalist < 8 && afterDislike.styles.minimalist > 0);
});

test('File upload validation accepts valid images and rejects bad mime/oversize', () => {
  assert.equal(validateUploadFile({ type: 'image/jpeg', size: 1024 }).valid, true);
  assert.equal(validateUploadFile({ type: 'image/svg+xml', size: 500 }).valid, false);
  assert.equal(validateUploadFile({ type: 'image/png', size: 10 * 1024 * 1024 }).valid, false);
});
