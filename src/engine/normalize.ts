import type {
  DominantColor,
  GarmentLength,
  NormalizedItem,
  OccasionId,
  SeasonType,
  SilhouetteType,
  StyleId,
  VolumeType,
  WardrobeItem,
  WeatherCondition,
} from '../types/fashion';
import { buildDominantColor } from './color';
import { CATEGORY_META } from './taxonomy';

function inferVolumeFromFit(item: WardrobeItem): VolumeType {
  if (item.volume) return item.volume;
  if (item.fit === 'oversized' || item.silhouette === 'wide_leg' || item.silhouette === 'boxy') return 'high';
  if (item.fit === 'slim' || item.fit === 'fitted' || item.silhouette === 'streamlined') return 'low';
  return 'medium';
}

function inferSilhouette(item: WardrobeItem): SilhouetteType {
  if (item.silhouette) return item.silhouette;
  if (item.fit === 'oversized') return 'boxy';
  if (item.fit === 'slim' || item.fit === 'fitted') return 'streamlined';
  if (item.fit === 'tailored') return 'structured';
  if (item.fit === 'flowing') return 'draped';
  if (item.category === 'skirts' || item.category === 'dresses') return 'a_line';
  return 'straight';
}

function inferLength(item: WardrobeItem): GarmentLength {
  if (item.length) return item.length;
  if (item.category === 'shorts') return 'short';
  if (item.category === 'coats') return 'long';
  if (item.category === 'dresses') return 'midi';
  return 'regular';
}

function inferWarmth(item: WardrobeItem): number {
  let warmth = CATEGORY_META[item.category].defaultWarmth;
  const fabric = (item.fabric ?? '').toLowerCase();
  const name = item.name.toLowerCase();
  if (fabric.includes('linen') || fabric.includes('silk') || name.includes('linen')) warmth = Math.max(0, warmth - 1);
  if (fabric.includes('wool') || fabric.includes('cashmere') || fabric.includes('fleece') || fabric.includes('down')) {
    warmth = Math.min(5, warmth + 1);
  }
  if (item.sleeveLength === 'sleeveless' || item.sleeveLength === 'short') {
    warmth = Math.max(0, warmth - 1);
  }
  return warmth;
}

function inferOccasions(item: WardrobeItem): OccasionId[] {
  if (item.occasions && item.occasions.length > 0) return item.occasions;
  const f = item.formality;
  if (item.category === 'sandals' || item.category === 'shorts') return ['casual', 'beach', 'vacation', 'everyday'];
  if (f <= 1) return ['casual', 'beach', 'gym', 'everyday'];
  if (f === 2) return ['casual', 'everyday', 'school', 'travel', 'smart_casual'];
  if (f === 3) return ['smart_casual', 'dinner', 'date_night', 'work', 'everyday', 'party'];
  if (f === 4) return ['work', 'dinner', 'date_night', 'church', 'wedding', 'smart_casual'];
  return ['formal_event', 'wedding', 'dinner', 'church'];
}

function inferStyles(item: WardrobeItem): StyleId[] {
  if (item.styleTags && item.styleTags.length > 0) return item.styleTags;
  const f = item.formality;
  if (item.category === 'sneakers') return ['casual', 'minimalist', 'streetwear'];
  if (f >= 4) return ['classic', 'elegant', 'smart_casual'];
  if (f === 3) return ['smart_casual', 'minimalist', 'classic'];
  return ['casual', 'relaxed'];
}

function inferSeasons(item: WardrobeItem, warmth: number): SeasonType[] {
  if (item.seasons && item.seasons.length > 0) return item.seasons;
  if (warmth === 0) return ['summer', 'spring'];
  if (warmth >= 4) return ['autumn', 'winter'];
  if (warmth === 3) return ['spring', 'autumn', 'winter'];
  return ['all_season'];
}

function inferWeather(item: WardrobeItem, warmth: number): WeatherCondition[] {
  if (item.weather && item.weather.length > 0) return item.weather;
  if (warmth === 0) return ['hot', 'warm', 'sunny', 'humid'];
  if (warmth === 1) return ['warm', 'mild', 'sunny'];
  if (warmth === 2) return ['mild', 'warm', 'cool'];
  if (warmth === 3) return ['cool', 'mild', 'windy'];
  return ['cold', 'cool', 'windy', 'rainy'];
}

export function normalizeItem(item: WardrobeItem): NormalizedItem {
  const meta = CATEGORY_META[item.category] ?? CATEGORY_META.other;
  const primaryProfile = buildDominantColor(item.primaryColor, item.primaryHex, 75);
  const dominantColors: DominantColor[] = [primaryProfile];

  const secondaries = item.secondaryColors ?? [];
  const secondaryHexes = item.secondaryHexes ?? [];
  if (secondaries.length > 0) {
    const share = Math.round(25 / secondaries.length);
    secondaries.forEach((col, idx) => {
      dominantColors.push(buildDominantColor(col, secondaryHexes[idx], share));
    });
    primaryProfile.percentage = 100 - share * secondaries.length;
  } else {
    primaryProfile.percentage = 100;
  }

  const warmthLevel = inferWarmth(item);
  const nameLower = item.name.toLowerCase();
  const isCleanSneaker =
    item.category === 'sneakers' &&
    !nameLower.includes('running') &&
    !nameLower.includes('trail') &&
    !nameLower.includes('gym') &&
    (primaryProfile.isNeutral || nameLower.includes('minimal') || nameLower.includes('leather') || item.formality >= 2);

  const isDressShoe =
    item.category === 'shoes' ||
    (item.category === 'boots' && item.formality >= 3) ||
    nameLower.includes('loafer') ||
    nameLower.includes('oxford') ||
    nameLower.includes('derby') ||
    nameLower.includes('heel') ||
    nameLower.includes('pump');

  const shoeChunkiness: VolumeType | undefined =
    meta.slotRole === 'shoes'
      ? item.volume ??
        (nameLower.includes('chunky') || item.category === 'boots'
          ? 'high'
          : nameLower.includes('loafer') || item.category === 'sandals'
          ? 'low'
          : 'medium')
      : undefined;

  return {
    ...item,
    slotRole: meta.slotRole,
    primaryProfile,
    dominantColors,
    normalizedStyles: inferStyles(item),
    normalizedOccasions: inferOccasions(item),
    normalizedSilhouette: inferSilhouette(item),
    normalizedVolume: inferVolumeFromFit(item),
    normalizedLength: inferLength(item),
    normalizedPattern: item.pattern ?? 'solid',
    normalizedPatternScale: item.patternScale ?? (item.pattern && item.pattern !== 'solid' ? 'medium' : 'none'),
    normalizedFabric: (item.fabric ?? 'cotton').toLowerCase(),
    normalizedTexture: (item.texture ?? 'smooth').toLowerCase(),
    normalizedSeasons: inferSeasons(item, warmthLevel),
    normalizedWeather: inferWeather(item, warmthLevel),
    warmthLevel,
    shoeChunkiness,
    isCleanSneaker,
    isDressShoe,
  };
}
