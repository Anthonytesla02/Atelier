import type {
  GenerationRequest,
  NormalizedItem,
  RejectionReason,
} from '../types/fashion';
import { resolveColorNameToFamily } from './color';
import { DRESS_CODE_RANGE, OCCASION_SPECS } from './taxonomy';

export interface HardFilterResult {
  passed: boolean;
  reasons: RejectionReason[];
}

export function evaluateHardFilters(
  items: NormalizedItem[],
  request: GenerationRequest
): HardFilterResult {
  const reasons: RejectionReason[] = [];

  if (items.length === 0) {
    return {
      passed: false,
      reasons: [{ code: 'EMPTY_OUTFIT', message: 'No garments in outfit candidate.', severity: 'hard' }],
    };
  }

  // 1. Duplicate items check
  const seenIds = new Set<string>();
  for (const item of items) {
    if (seenIds.has(item.id)) {
      reasons.push({
        code: 'DUPLICATE_ITEM',
        message: `"${item.name}" appears more than once in the outfit.`,
        severity: 'hard',
      });
    }
    seenIds.add(item.id);
  }

  // 2. Availability check
  for (const item of items) {
    if (!item.available) {
      reasons.push({
        code: 'ITEM_UNAVAILABLE',
        message: `"${item.name}" is marked unavailable.`,
        severity: 'hard',
      });
    }
  }

  // 3. Excluded items check
  const excludedSet = new Set(request.excludedItemIds ?? []);
  for (const item of items) {
    if (excludedSet.has(item.id)) {
      reasons.push({
        code: 'EXCLUDED_ITEM',
        message: `"${item.name}" was explicitly excluded.`,
        severity: 'hard',
      });
    }
  }

  // 4. Required pinned items check
  for (const reqId of request.requiredItemIds ?? []) {
    if (!seenIds.has(reqId)) {
      reasons.push({
        code: 'MISSING_REQUIRED_ITEM',
        message: `Required pinned item is missing from this combination.`,
        severity: 'hard',
      });
    }
  }

  // 5. Essential categories & mutual exclusivity
  const tops = items.filter((i) => i.slotRole === 'top');
  const bottoms = items.filter((i) => i.slotRole === 'bottom');
  const onePieces = items.filter((i) => i.slotRole === 'one_piece');
  const outerwear = items.filter((i) => i.slotRole === 'outerwear');
  const shoes = items.filter((i) => i.slotRole === 'shoes');

  if (onePieces.length > 0 && bottoms.length > 0) {
    reasons.push({
      code: 'MUTUALLY_EXCLUSIVE_GARMENTS',
      message: `Cannot combine a one-piece (${onePieces[0].name}) with separate bottoms (${bottoms[0].name}).`,
      severity: 'hard',
    });
  }

  if (onePieces.length > 0 && tops.length > 0) {
    reasons.push({
      code: 'MUTUALLY_EXCLUSIVE_GARMENTS',
      message: `Cannot combine a one-piece (${onePieces[0].name}) with a separate base top (${tops[0].name}).`,
      severity: 'hard',
    });
  }

  if (onePieces.length > 1) {
    reasons.push({
      code: 'DUPLICATE_SLOT',
      message: 'Multiple one-piece garments selected.',
      severity: 'hard',
    });
  }

  if (tops.length > 1 || bottoms.length > 1 || shoes.length > 1 || outerwear.length > 1) {
    reasons.push({
      code: 'DUPLICATE_SLOT',
      message: 'Multiple garments assigned to the same core slot.',
      severity: 'hard',
    });
  }

  const hasValidCore = (onePieces.length === 1 && shoes.length === 1) || (tops.length === 1 && bottoms.length === 1 && shoes.length === 1);
  if (!hasValidCore) {
    const missing: string[] = [];
    if (onePieces.length === 0) {
      if (tops.length === 0) missing.push('top');
      if (bottoms.length === 0) missing.push('bottom');
    }
    if (shoes.length === 0) missing.push('shoes');
    reasons.push({
      code: 'MISSING_ESSENTIAL',
      message: `Missing essential garment category: ${missing.join(', ')}.`,
      severity: 'hard',
    });
  }

  // 6. Excluded colors check (respects explicit user restrictions)
  if (request.excludedColors && request.excludedColors.length > 0) {
    const excludedFamilies = new Set(
      request.excludedColors
        .map((c) => resolveColorNameToFamily(c))
        .filter((x): x is NonNullable<typeof x> => x !== null)
    );
    const excludeNeon = request.excludedColors.some((c) => c.toLowerCase().includes('neon') || c.toLowerCase().includes('flashy'));

    for (const item of items) {
      if (excludeNeon && item.primaryProfile.oklch.c > 0.21) {
        reasons.push({
          code: 'EXCLUDED_COLOR',
          message: `"${item.name}" is too bright/neon for your colour preference.`,
          severity: 'hard',
        });
      } else if (excludedFamilies.has(item.primaryProfile.family)) {
        reasons.push({
          code: 'EXCLUDED_COLOR',
          message: `"${item.name}" matches excluded colour family (${item.primaryProfile.family}).`,
          severity: 'hard',
        });
      }
    }
  }

  // 7. Dress code & occasion hard incompatibility
  const occSpec = OCCASION_SPECS[request.occasion];
  const dressCode = request.dressCode ?? occSpec.defaultDressCode;
  const [minForm, maxForm] = request.formalityRange ?? DRESS_CODE_RANGE[dressCode];

  const hasFormalEvent = ['formal_event', 'wedding'].includes(request.occasion) || dressCode === 'formal';
  const hasGym = request.occasion === 'gym' || dressCode === 'activewear';
  const hasBeach = request.occasion === 'beach';

  for (const item of items) {
    if (item.slotRole === 'accessory') continue;

    // Formal/wedding cannot have shorts, flip-flops/sandals, or sporty sneakers
    if (hasFormalEvent) {
      if (item.category === 'shorts') {
        reasons.push({
          code: 'DRESS_CODE_MISMATCH',
          message: `Shorts ("${item.name}") are not appropriate for ${occSpec.label.toLowerCase()}.`,
          severity: 'hard',
        });
      }
      if (item.category === 'sandals' && item.formality <= 1) {
        reasons.push({
          code: 'DRESS_CODE_MISMATCH',
          message: `Casual sandals ("${item.name}") conflict with ${occSpec.label.toLowerCase()} dress code.`,
          severity: 'hard',
        });
      }
      if (item.category === 'sneakers' && !occSpec.allowCleanSneakers) {
        reasons.push({
          code: 'DRESS_CODE_MISMATCH',
          message: `Sneakers ("${item.name}") are not suitable for ${occSpec.label.toLowerCase()}.`,
          severity: 'hard',
        });
      }
      if (item.formality <= 1) {
        reasons.push({
          code: 'DRESS_CODE_MISMATCH',
          message: `"${item.name}" is too casual (formality 1/5) for ${occSpec.label.toLowerCase()}.`,
          severity: 'hard',
        });
      }
    }

    // Strict "not too formal" cap when user requested <= 3 maxForm
    if (maxForm <= 2 && item.formality >= 5) {
      reasons.push({
        code: 'TOO_FORMAL',
        message: `"${item.name}" is too formal for the requested dress code.`,
        severity: 'hard',
      });
    }

    // Smart-casual / business allow deliberate clean sneakers, but reject gym gear (formality 1 outerwear/tops/shorts)
    if (['work', 'dinner', 'date_night', 'church'].includes(request.occasion)) {
      if (item.category === 'shorts' && request.occasion !== 'date_night') {
        reasons.push({
          code: 'DRESS_CODE_MISMATCH',
          message: `Shorts ("${item.name}") conflict with ${occSpec.label.toLowerCase()}.`,
          severity: 'hard',
        });
      }
      if (item.category === 'sneakers' && !item.isCleanSneaker && request.occasion !== 'party') {
        reasons.push({
          code: 'DRESS_CODE_MISMATCH',
          message: `Athletic/bold sneakers ("${item.name}") clash with ${occSpec.label.toLowerCase()}.`,
          severity: 'hard',
        });
      }
    }

    // Formal/business reject overly casual flip-flops or very casual tees unless clean minimalist
    if (minForm >= 4 && item.formality <= 2) {
      const intentionalSmartContrast =
        item.isCleanSneaker &&
        ['smart_casual', 'business_casual'].includes(dressCode) &&
        !hasFormalEvent;
      if (!intentionalSmartContrast) {
        reasons.push({
          code: 'DRESS_CODE_MISMATCH',
          message: `"${item.name}" (formality ${item.formality}/5) is below the required dress code.`,
          severity: 'hard',
        });
      }
    }

    if (hasGym && item.formality >= 4) {
      reasons.push({
        code: 'DRESS_CODE_MISMATCH',
        message: `Formal piece ("${item.name}") is impractical for the gym.`,
        severity: 'hard',
      });
    }

    if (hasBeach && (item.category === 'coats' || item.formality >= 4)) {
      reasons.push({
        code: 'DRESS_CODE_MISMATCH',
        message: `"${item.name}" is too heavy or formal for the beach.`,
        severity: 'hard',
      });
    }
  }

  // 8. Explicit weather & temperature violations
  const isHot = request.weather === 'hot' || (typeof request.temperatureC === 'number' && request.temperatureC >= 28);
  const isCold = request.weather === 'cold' || (typeof request.temperatureC === 'number' && request.temperatureC <= 10);

  if (isHot) {
    for (const item of items) {
      if (item.category === 'coats' || item.warmthLevel >= 4) {
        reasons.push({
          code: 'WEATHER_MISMATCH',
          message: `"${item.name}" is too warm for hot weather.`,
          severity: 'hard',
        });
      }
    }
  }

  if (isCold) {
    const hasWarmLayer = outerwear.length > 0 || items.some((i) => i.warmthLevel >= 3);
    const hasShorts = items.some((i) => i.category === 'shorts');
    const hasSandals = items.some((i) => i.category === 'sandals');
    if (hasShorts) {
      reasons.push({
        code: 'WEATHER_MISMATCH',
        message: 'Shorts are impractical in cold weather.',
        severity: 'hard',
      });
    }
    if (hasSandals) {
      reasons.push({
        code: 'WEATHER_MISMATCH',
        message: 'Open sandals are impractical in cold weather.',
        severity: 'hard',
      });
    }
    if (!hasWarmLayer) {
      reasons.push({
        code: 'WEATHER_MISMATCH',
        message: 'Cold weather requires a warm knit or outerwear layer.',
        severity: 'hard',
      });
    }
  }

  // 9. Impractical layering bulk
  const top = tops[0];
  const outer = outerwear[0];
  if (top && outer) {
    if (top.warmthLevel >= 4 && outer.warmthLevel >= 4 && !isCold) {
      reasons.push({
        code: 'LAYERING_IMPRACTICAL',
        message: `Combining "${top.name}" with "${outer.name}" creates excessive warmth and bulk.`,
        severity: 'hard',
      });
    }
    // Bulky knit under very slim jacket
    if (top.normalizedVolume === 'high' && outer.fit === 'slim') {
      reasons.push({
        code: 'LAYERING_BULK',
        message: `High-volume "${top.name}" cannot layer comfortably under slim "${outer.name}".`,
        severity: 'hard',
      });
    }
  }

  // 10. Shoes-only contextual check for dress + boots? Always allowed if formality aligns.
  return {
    passed: reasons.length === 0,
    reasons,
  };
}
