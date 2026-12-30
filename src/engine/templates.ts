import type { GenerationRequest, NormalizedItem, SlotRole } from '../types/fashion';

export interface OutfitTemplate {
  id: string;
  label: string;
  requiredRoles: SlotRole[];
  optionalRoles: SlotRole[];
  includeOuterwear: 'never' | 'optional' | 'preferred' | 'required';
  includeAccessory: boolean;
  supportsSetOnly?: boolean;
}

export const OUTFIT_TEMPLATES: OutfitTemplate[] = [
  {
    id: 'separates_core',
    label: 'Separates',
    requiredRoles: ['top', 'bottom', 'shoes'],
    optionalRoles: [],
    includeOuterwear: 'never',
    includeAccessory: false,
  },
  {
    id: 'separates_outerwear',
    label: 'Layered separates',
    requiredRoles: ['top', 'bottom', 'outerwear', 'shoes'],
    optionalRoles: [],
    includeOuterwear: 'required',
    includeAccessory: false,
  },
  {
    id: 'separates_styled',
    label: 'Styled separates',
    requiredRoles: ['top', 'bottom', 'shoes'],
    optionalRoles: ['outerwear', 'accessory'],
    includeOuterwear: 'optional',
    includeAccessory: true,
  },
  {
    id: 'one_piece_core',
    label: 'One-piece',
    requiredRoles: ['one_piece', 'shoes'],
    optionalRoles: [],
    includeOuterwear: 'never',
    includeAccessory: false,
  },
  {
    id: 'one_piece_outerwear',
    label: 'Layered one-piece',
    requiredRoles: ['one_piece', 'outerwear', 'shoes'],
    optionalRoles: [],
    includeOuterwear: 'required',
    includeAccessory: false,
  },
  {
    id: 'one_piece_styled',
    label: 'Styled one-piece',
    requiredRoles: ['one_piece', 'shoes'],
    optionalRoles: ['outerwear', 'accessory'],
    includeOuterwear: 'optional',
    includeAccessory: true,
  },
  {
    id: 'coordinated_set',
    label: 'Coordinated set',
    requiredRoles: ['top', 'bottom', 'shoes'],
    optionalRoles: ['outerwear', 'accessory'],
    includeOuterwear: 'optional',
    includeAccessory: true,
    supportsSetOnly: true,
  },
];

function isOuterwearEncouraged(req: GenerationRequest): boolean {
  if (req.weather && ['cold', 'cool', 'rainy', 'windy'].includes(req.weather)) return true;
  if (typeof req.temperatureC === 'number' && req.temperatureC <= 18) return true;
  return false;
}

function isOuterwearTooHot(req: GenerationRequest): boolean {
  if (req.weather === 'hot') return true;
  if (typeof req.temperatureC === 'number' && req.temperatureC >= 28) return true;
  if (req.occasion === 'beach' || req.occasion === 'gym') return true;
  return false;
}

export interface RawCandidate {
  templateId: string;
  items: NormalizedItem[];
}

export function buildCandidateCombinations(
  pool: NormalizedItem[],
  request: GenerationRequest,
  maxRawCandidates = 1800
): RawCandidate[] {
  const tops = pool.filter((i) => i.slotRole === 'top' && i.available);
  const bottoms = pool.filter((i) => i.slotRole === 'bottom' && i.available);
  const onePieces = pool.filter((i) => i.slotRole === 'one_piece' && i.available);
  const outerwear = pool.filter((i) => i.slotRole === 'outerwear' && i.available);
  const shoes = pool.filter((i) => i.slotRole === 'shoes' && i.available);
  const accessories = pool.filter((i) => i.slotRole === 'accessory' && i.available);

  const requiredSet = new Set(request.requiredItemIds ?? []);
  const excludedSet = new Set(request.excludedItemIds ?? []);

  const keep = (item: NormalizedItem) => !excludedSet.has(item.id);
  const fTops = tops.filter(keep);
  const fBottoms = bottoms.filter(keep);
  const fOne = onePieces.filter(keep);
  const fOuter = outerwear.filter(keep);
  const fShoes = shoes.filter(keep);
  const fAcc = accessories.filter(keep);

  // Cap per role for fast mobile execution while prioritizing required/favorites
  const prioritize = (arr: NormalizedItem[], max: number) =>
    [...arr]
      .sort((a, b) => {
        const ar = requiredSet.has(a.id) ? 1 : 0;
        const br = requiredSet.has(b.id) ? 1 : 0;
        if (ar !== br) return br - ar;
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return a.wearCount - b.wearCount;
      })
      .slice(0, max);

  const pTops = prioritize(fTops, 14);
  const pBottoms = prioritize(fBottoms, 12);
  const pOne = prioritize(fOne, 8);
  const pOuter = prioritize(fOuter, 8);
  const pShoes = prioritize(fShoes, 10);
  const pAcc = prioritize(fAcc, 6);

  const wantOuter = isOuterwearEncouraged(request);
  const skipOuter = isOuterwearTooHot(request);
  const candidates: RawCandidate[] = [];
  const seenKey = new Set<string>();

  const pushCandidate = (templateId: string, items: NormalizedItem[]) => {
    if (candidates.length >= maxRawCandidates) return;
    // Check required items quickly
    for (const rid of requiredSet) {
      if (!items.some((x) => x.id === rid)) return;
    }
    const key = [...items.map((x) => x.id)].sort().join('|');
    if (seenKey.has(key)) return;
    seenKey.add(key);
    candidates.push({ templateId, items });
  };

  // Coordinated sets first (keep intended pairing)
  const sets = new Map<string, NormalizedItem[]>();
  for (const item of pool) {
    if (item.setId && item.available && !excludedSet.has(item.id)) {
      const list = sets.get(item.setId) ?? [];
      list.push(item);
      sets.set(item.setId, list);
    }
  }
  for (const [, setItems] of sets) {
    const hasTop = setItems.some((i) => i.slotRole === 'top');
    const hasBottom = setItems.some((i) => i.slotRole === 'bottom');
    if (hasTop && hasBottom) {
      for (const s of pShoes) {
        pushCandidate('coordinated_set', [...setItems, s]);
        if (!skipOuter && pOuter.length > 0 && wantOuter) {
          pushCandidate('coordinated_set', [...setItems, pOuter[0], s]);
        }
      }
    }
  }

  // Standard separates (Top + Bottom + Shoes)
  for (const t of pTops) {
    for (const b of pBottoms) {
      // Skip mismatching coordinated set halves if explicitly tied to another set
      if (t.setId && b.setId && t.setId !== b.setId) continue;
      for (const s of pShoes) {
        if (!wantOuter || skipOuter || pOuter.length === 0) {
          pushCandidate('separates_core', [t, b, s]);
        } else {
          // Include base too in case outerwear doesn't match
          pushCandidate('separates_core', [t, b, s]);
        }

        if (!skipOuter) {
          for (const o of pOuter) {
            pushCandidate('separates_outerwear', [t, b, o, s]);
            if (pAcc.length > 0 && candidates.length < maxRawCandidates * 0.85) {
              // Add up to 1 accessory variant deterministically
              const acc = pAcc[(pTops.indexOf(t) + pBottoms.indexOf(b)) % pAcc.length];
              pushCandidate('separates_styled', [t, b, o, s, acc]);
            }
          }
        }

        if (pAcc.length > 0 && candidates.length < maxRawCandidates * 0.9) {
          const acc = pAcc[(pTops.indexOf(t) + pShoes.indexOf(s)) % pAcc.length];
          pushCandidate('separates_styled', [t, b, s, acc]);
        }
      }
    }
  }

  // One-piece outfits (Dress/Jumpsuit + Shoes)
  for (const one of pOne) {
    for (const s of pShoes) {
      pushCandidate('one_piece_core', [one, s]);
      if (!skipOuter) {
        for (const o of pOuter) {
          pushCandidate('one_piece_outerwear', [one, o, s]);
        }
      }
      if (pAcc.length > 0) {
        for (const acc of pAcc.slice(0, 2)) {
          pushCandidate('one_piece_styled', [one, s, acc]);
        }
      }
    }
  }

  return candidates;
}
