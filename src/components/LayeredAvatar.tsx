import React, { useId } from 'react';
import type { AvatarConfig, NormalizedItem, WardrobeItem } from '../types/fashion';
import { normalizeItem } from '../engine/normalize';

interface LayeredAvatarProps {
  avatar: AvatarConfig;
  items?: (WardrobeItem | NormalizedItem)[];
  pose?: 'front' | 'editorial';
  size?: 'sm' | 'md' | 'lg';
  showCaption?: boolean;
  className?: string;
}

function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  if (Number.isNaN(n)) return hex;
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function getFrameMetrics(frame: AvatarConfig['bodyFrame']) {
  switch (frame) {
    case 'slim':
      return { shoulder: 32, chest: 25, waist: 20, hip: 26, thigh: 11.5, calf: 8.5, arm: 7.5 };
    case 'athletic':
      return { shoulder: 39, chest: 31, waist: 23, hip: 28, thigh: 13.5, calf: 9.5, arm: 9.5 };
    case 'broad':
      return { shoulder: 42, chest: 35, waist: 31, hip: 33, thigh: 14.5, calf: 10, arm: 10 };
    case 'curvy':
      return { shoulder: 34, chest: 29, waist: 22, hip: 35, thigh: 14.5, calf: 9.5, arm: 8.5 };
    case 'balanced':
    default:
      return { shoulder: 36, chest: 29, waist: 25, hip: 30, thigh: 13, calf: 9, arm: 8.5 };
  }
}

export const LayeredAvatar: React.FC<LayeredAvatarProps> = ({
  avatar,
  items = [],
  pose = 'front',
  size = 'lg',
  showCaption = true,
  className = '',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const normalized = items.map((it) => ('slotRole' in it ? it : normalizeItem(it)));

  const top = normalized.find((i) => i.slotRole === 'top');
  const bottom = normalized.find((i) => i.slotRole === 'bottom');
  const onePiece = normalized.find((i) => i.slotRole === 'one_piece');
  const outerwear = normalized.find((i) => i.slotRole === 'outerwear');
  const shoes = normalized.find((i) => i.slotRole === 'shoes');
  const watch = normalized.find((i) => i.category === 'watches');
  const bag = normalized.find((i) => i.category === 'bags');
  const belt = normalized.find((i) => i.category === 'belts');

  const m = getFrameMetrics(avatar.bodyFrame);
  const scaleY = avatar.heightProportion === 'petite' ? 0.94 : avatar.heightProportion === 'tall' ? 1.05 : 1;
  const cx = 120;
  const skin = avatar.skinTone;
  const skinShade = shadeHex(skin, -20);
  const hair = avatar.hairColor;
  const hairLight = shadeHex(hair, 24);
  const strokeInk = '#2B2824';

  const getPatternFill = (item: NormalizedItem | undefined, fallbackId: string): string => {
    if (!item) return '#E8E4DC';
    if (item.normalizedPattern === 'solid' || item.normalizedPattern === 'textured') return item.primaryHex;
    return `url(#${uid}_${fallbackId})`;
  };

  const renderPatternDef = (item: NormalizedItem | undefined, patId: string) => {
    if (!item || item.normalizedPattern === 'solid' || item.normalizedPattern === 'textured') return null;
    const sec = item.dominantColors[1]?.hex ?? shadeHex(item.primaryHex, 65);
    if (item.normalizedPattern === 'striped') {
      return (
        <pattern key={patId} id={`${uid}_${patId}`} width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill={item.primaryHex} />
          <line x1="0" y1="0" x2="0" y2="10" stroke={sec} strokeWidth="2.4" />
        </pattern>
      );
    }
    if (item.normalizedPattern === 'checked') {
      return (
        <pattern key={patId} id={`${uid}_${patId}`} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill={item.primaryHex} />
          <path d="M0 6h12M6 0v12" stroke={sec} strokeWidth="1.2" opacity="0.65" />
        </pattern>
      );
    }
    return (
      <pattern key={patId} id={`${uid}_${patId}`} width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill={item.primaryHex} />
        <circle cx="4" cy="4" r="2" fill={sec} opacity="0.7" />
        <circle cx="11" cy="10" r="1.5" fill={sec} opacity="0.55" />
      </pattern>
    );
  };

  const sizeClass =
    size === 'sm' ? 'h-40 w-auto' : size === 'md' ? 'h-64 w-auto' : 'h-[360px] w-auto';

  const headRy = avatar.faceShape === 'round' ? 21 : avatar.faceShape === 'square' ? 22 : 24;
  const headRx = avatar.faceShape === 'round' ? 20 : avatar.faceShape === 'square' ? 19.5 : 18.5;
  const legSpread = pose === 'editorial' ? 4 : 0;

  return (
    <div className={`flex flex-col items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 240 420"
        className={`${sizeClass} max-w-full select-none`}
        role="img"
        aria-label={`${avatar.name} style preview${items.length ? ` wearing ${items.map((i) => i.name).join(', ')}` : ''}`}
      >
        <defs>
          {renderPatternDef(top, 'top')}
          {renderPatternDef(bottom, 'bot')}
          {renderPatternDef(onePiece, 'one')}
          {renderPatternDef(outerwear, 'out')}
          <radialGradient id={`${uid}_shadow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#171614" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#171614" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ground contact shadow */}
        <ellipse cx={cx} cy={392} rx={52} ry={9} fill={`url(#${uid}_shadow)`} />

        <g transform={`translate(${cx}, 390) scale(1, ${scaleY}) translate(${-cx}, -390)`}>
          {/* Layer 1: Back hair for long/afro/braids */}
          {(avatar.hairstyle === 'long_wave' || avatar.hairstyle === 'braids' || avatar.hairstyle === 'bob') && (
            <path
              d={
                avatar.hairstyle === 'bob'
                  ? `M ${cx - 24} 58 C ${cx - 28} 82, ${cx - 26} 98, ${cx - 20} 102 L ${cx + 20} 102 C ${cx + 26} 98, ${cx + 28} 82, ${cx + 24} 58 Z`
                  : `M ${cx - 24} 56 C ${cx - 32} 90, ${cx - 30} 135, ${cx - 22} 145 L ${cx + 22} 145 C ${cx + 30} 135, ${cx + 32} 90, ${cx + 24} 56 Z`
              }
              fill={hair}
            />
          )}
          {avatar.hairstyle === 'afro' && (
            <ellipse cx={cx} cy={52} rx={31} ry={29} fill={hair} />
          )}
          {avatar.hairstyle === 'bun' && (
            <circle cx={cx} cy={27} r={11} fill={hair} />
          )}

          {/* Layer 2: Base body & legs */}
          <g fill={skin} stroke={strokeInk} strokeWidth="0.7" strokeOpacity="0.28">
            {/* Neck */}
            <rect x={cx - 7.5} y={84} width={15} height={24} rx={6} />
            {/* Arms */}
            <path
              d={`M ${cx - m.shoulder + 5} 112 L ${cx - m.shoulder - 7 - (pose === 'editorial' ? 3 : 0)} 214 Q ${cx - m.shoulder - 6 - (pose === 'editorial' ? 3 : 0)} 225 ${cx - m.shoulder + (pose === 'editorial' ? -3 : 0)} 225 Q ${cx - m.shoulder + 6 - (pose === 'editorial' ? 3 : 0)} 225 ${cx - m.shoulder + 7 - (pose === 'editorial' ? 3 : 0)} 214 L ${cx - m.chest + 6} 138 Z`}
            />
            <path
              d={`M ${cx + m.shoulder - 5} 112 L ${cx + m.shoulder + 7 + (pose === 'editorial' ? 4 : 0)} 214 Q ${cx + m.shoulder + 6 + (pose === 'editorial' ? 4 : 0)} 225 ${cx + m.shoulder + (pose === 'editorial' ? 4 : 0)} 225 Q ${cx + m.shoulder - 6 + (pose === 'editorial' ? 4 : 0)} 225 ${cx + m.shoulder - 7 + (pose === 'editorial' ? 4 : 0)} 214 L ${cx + m.chest - 6} 138 Z`}
            />
            {/* Torso base */}
            <path
              d={`M ${cx - m.shoulder} 113 Q ${cx} 102 ${cx + m.shoulder} 113 L ${cx + m.chest} 162 L ${cx + m.waist} 202 L ${cx + m.hip} 234 L ${cx - m.hip} 234 L ${cx - m.waist} 202 L ${cx - m.chest} 162 Z`}
            />
            {/* Legs */}
            <path
              d={`M ${cx - m.hip + 3} 230 L ${cx - 14 - legSpread} 374 L ${cx - 2 - legSpread} 374 L ${cx - 1.5} 262 L ${cx + 1.5} 262 L ${cx + 2 + legSpread} 374 L ${cx + 14 + legSpread} 374 L ${cx + m.hip - 3} 230 Z`}
            />
            {/* Hands */}
            <ellipse cx={cx - m.shoulder - (pose === 'editorial' ? 3 : 0)} cy={227} rx={5.2} ry={7} />
            <ellipse cx={cx + m.shoulder + (pose === 'editorial' ? 4 : 0)} cy={227} rx={5.2} ry={7} />
          </g>

          {/* Subtle torso shadow under chin */}
          <ellipse cx={cx} cy={90} rx={8} ry={3.5} fill={skinShade} opacity="0.55" />

          {/* Layer 3: Shoes */}
          {shoes && (
            <g stroke={strokeInk} strokeWidth="0.9" strokeOpacity="0.45">
              {/* Left Shoe */}
              {shoes.category === 'sandals' ? (
                <g>
                  <path
                    d={`M ${cx - 24 - legSpread} 381 Q ${cx - 13 - legSpread} 386 ${cx - 2 - legSpread} 381 L ${cx - 2 - legSpread} 377 L ${cx - 23 - legSpread} 377 Z`}
                    fill={shoes.primaryHex}
                  />
                  <path d={`M ${cx - 20 - legSpread} 376 L ${cx - 5 - legSpread} 374`} stroke={shoes.primaryHex} strokeWidth="3.2" strokeLinecap="round" />
                </g>
              ) : shoes.category === 'boots' ? (
                <path
                  d={`M ${cx - 21 - legSpread} 348 L ${cx - 5 - legSpread} 348 L ${cx - 3 - legSpread} 383 Q ${cx - 15 - legSpread} 388 ${cx - 28 - legSpread} 382 Q ${cx - 29 - legSpread} 374 ${cx - 21 - legSpread} 370 Z`}
                  fill={shoes.primaryHex}
                />
              ) : shoes.category === 'sneakers' ? (
                <g>
                  <path
                    d={`M ${cx - 22 - legSpread} 368 L ${cx - 4 - legSpread} 368 L ${cx - 2 - legSpread} 382 L ${cx - 29 - legSpread} 382 Q ${cx - 30 - legSpread} 374 ${cx - 22 - legSpread} 368 Z`}
                    fill={shoes.primaryHex}
                  />
                  <rect x={cx - 30 - legSpread} y={380} width={28} height={5} rx={2} fill="#F2F0EC" stroke={strokeInk} strokeWidth="0.5" />
                </g>
              ) : (
                <path
                  d={`M ${cx - 20 - legSpread} 371 L ${cx - 4 - legSpread} 371 L ${cx - 2 - legSpread} 384 Q ${cx - 16 - legSpread} 387 ${cx - 28 - legSpread} 382 Q ${cx - 28 - legSpread} 375 ${cx - 20 - legSpread} 371 Z`}
                  fill={shoes.primaryHex}
                />
              )}

              {/* Right Shoe */}
              {shoes.category === 'sandals' ? (
                <g>
                  <path
                    d={`M ${cx + 2 + legSpread} 381 Q ${cx + 13 + legSpread} 386 ${cx + 24 + legSpread} 381 L ${cx + 23 + legSpread} 377 L ${cx + 2 + legSpread} 377 Z`}
                    fill={shoes.primaryHex}
                  />
                  <path d={`M ${cx + 5 + legSpread} 374 L ${cx + 20 + legSpread} 376`} stroke={shoes.primaryHex} strokeWidth="3.2" strokeLinecap="round" />
                </g>
              ) : shoes.category === 'boots' ? (
                <path
                  d={`M ${cx + 5 + legSpread} 348 L ${cx + 21 + legSpread} 348 L ${cx + 21 + legSpread} 370 Q ${cx + 29 + legSpread} 374 ${cx + 28 + legSpread} 382 Q ${cx + 15 + legSpread} 388 ${cx + 3 + legSpread} 383 Z`}
                  fill={shoes.primaryHex}
                />
              ) : shoes.category === 'sneakers' ? (
                <g>
                  <path
                    d={`M ${cx + 4 + legSpread} 368 L ${cx + 22 + legSpread} 368 Q ${cx + 30 + legSpread} 374 ${cx + 29 + legSpread} 382 L ${cx + 2 + legSpread} 382 Z`}
                    fill={shoes.primaryHex}
                  />
                  <rect x={cx + 2 + legSpread} y={380} width={28} height={5} rx={2} fill="#F2F0EC" stroke={strokeInk} strokeWidth="0.5" />
                </g>
              ) : (
                <path
                  d={`M ${cx + 4 + legSpread} 371 L ${cx + 20 + legSpread} 371 Q ${cx + 28 + legSpread} 375 ${cx + 28 + legSpread} 382 Q ${cx + 16 + legSpread} 387 ${cx + 2 + legSpread} 384 Z`}
                  fill={shoes.primaryHex}
                />
              )}
            </g>
          )}

          {/* Layer 4: Bottom garments */}
          {!onePiece && bottom && (
            <g stroke={strokeInk} strokeWidth="0.9" strokeOpacity="0.38">
              {bottom.category === 'shorts' ? (
                <path
                  d={`M ${cx - m.waist - 1} 198 L ${cx + m.waist + 1} 198 L ${cx + m.hip + 4} 274 L ${cx + 5} 274 L ${cx} 236 L ${cx - 5} 274 L ${cx - m.hip - 4} 274 Z`}
                  fill={getPatternFill(bottom, 'bot')}
                />
              ) : bottom.category === 'skirts' ? (
                <path
                  d={`M ${cx - m.waist - 1} 198 L ${cx + m.waist + 1} 198 L ${cx + m.hip + 14} ${bottom.normalizedLength === 'cropped' || bottom.normalizedLength === 'short' ? 275 : 326} L ${cx - m.hip - 14} ${bottom.normalizedLength === 'cropped' || bottom.normalizedLength === 'short' ? 275 : 326} Z`}
                  fill={getPatternFill(bottom, 'bot')}
                />
              ) : (
                <g>
                  <path
                    d={
                      bottom.normalizedSilhouette === 'wide_leg'
                        ? `M ${cx - m.waist - 1} 196 L ${cx + m.waist + 1} 196 L ${cx + m.hip + 7} 369 L ${cx + 2.5 + legSpread * 0.5} 369 L ${cx} 258 L ${cx - 2.5 - legSpread * 0.5} 369 L ${cx - m.hip - 7} 369 Z`
                        : `M ${cx - m.waist - 1} 196 L ${cx + m.waist + 1} 196 L ${cx + m.hip + 2} 254 L ${cx + 20 + legSpread * 0.6} 368 L ${cx + 2 + legSpread * 0.5} 368 L ${cx} 258 L ${cx - 2 - legSpread * 0.5} 368 L ${cx - 20 - legSpread * 0.6} 368 L ${cx - m.hip - 2} 254 Z`
                    }
                    fill={getPatternFill(bottom, 'bot')}
                  />
                  {/* Center rise & crease lines */}
                  <line x1={cx} y1={202} x2={cx} y2={257} stroke="#000" strokeOpacity="0.2" strokeWidth="0.9" />
                  <line x1={cx - 12} y1={208} x2={cx - 11 - legSpread * 0.5} y2={364} stroke="#000" strokeOpacity="0.14" strokeWidth="0.85" />
                  <line x1={cx + 12} y1={208} x2={cx + 11 + legSpread * 0.5} y2={364} stroke="#000" strokeOpacity="0.14" strokeWidth="0.85" />
                </g>
              )}
              {/* Waistband */}
              <rect x={cx - m.waist - 1} y={195} width={(m.waist + 1) * 2} height={7} fill={shadeHex(bottom.primaryHex, -12)} />
            </g>
          )}

          {/* Optional belt */}
          {!onePiece && belt && bottom && (
            <g>
              <rect x={cx - m.waist - 2} y={195.5} width={(m.waist + 2) * 2} height={5.5} rx={1} fill={belt.primaryHex} />
              <rect x={cx - 4} y={195} width={8} height={6.5} rx={1} fill="none" stroke="#C8B48A" strokeWidth="1.2" />
            </g>
          )}

          {/* Layer 5: Tops */}
          {!onePiece && top && (
            <g stroke={strokeInk} strokeWidth="0.9" strokeOpacity="0.35">
              {/* Sleeves overlapping seamlessly into shoulder seam */}
              {top.sleeveLength !== 'sleeveless' && (
                <>
                  <path
                    d={
                      top.sleeveLength === 'short'
                        ? `M ${cx - m.shoulder + 4} 109 L ${cx - m.shoulder - 11} 148 L ${cx - m.shoulder + 3} 152 L ${cx - m.chest + 8} 132 Z`
                        : `M ${cx - m.shoulder + 5} 109 L ${cx - m.shoulder - 10 - (pose === 'editorial' ? 3 : 0)} 211 L ${cx - m.shoulder + 5 - (pose === 'editorial' ? 3 : 0)} 212 L ${cx - m.chest + 12} 138 Z`
                    }
                    fill={getPatternFill(top, 'top')}
                  />
                  <path
                    d={
                      top.sleeveLength === 'short'
                        ? `M ${cx + m.shoulder - 4} 109 L ${cx + m.shoulder + 11} 148 L ${cx + m.shoulder - 3} 152 L ${cx + m.chest - 8} 132 Z`
                        : `M ${cx + m.shoulder - 5} 109 L ${cx + m.shoulder + 10 + (pose === 'editorial' ? 4 : 0)} 211 L ${cx + m.shoulder - 5 + (pose === 'editorial' ? 4 : 0)} 212 L ${cx + m.chest - 12} 138 Z`
                    }
                    fill={getPatternFill(top, 'top')}
                  />
                </>
              )}
              {/* Main body */}
              <path
                d={`M ${cx - m.shoulder} 110 Q ${cx - 12} 101 ${cx} 106 Q ${cx + 12} 101 ${cx + m.shoulder} 110 L ${cx + m.chest + (top.fit === 'oversized' ? 7 : 3)} 164 L ${cx + m.waist + (top.fit === 'oversized' ? 8 : 3)} ${top.normalizedLength === 'cropped' ? 184 : 204} L ${cx - m.waist - (top.fit === 'oversized' ? 8 : 3)} ${top.normalizedLength === 'cropped' ? 184 : 204} L ${cx - m.chest - (top.fit === 'oversized' ? 7 : 3)} 164 Z`}
                fill={getPatternFill(top, 'top')}
              />
              {/* Collar detail */}
              {top.category === 'shirts' ? (
                <path
                  d={`M ${cx - 11} 104 L ${cx} 118 L ${cx + 11} 104 M ${cx} 118 L ${cx} 198`}
                  fill="none"
                  stroke={shadeHex(top.primaryHex, -35)}
                  strokeWidth="1.2"
                />
              ) : (
                <path
                  d={`M ${cx - 10} 105 Q ${cx} 114 ${cx + 10} 105`}
                  fill="none"
                  stroke={shadeHex(top.primaryHex, -32)}
                  strokeWidth="2.2"
                />
              )}
            </g>
          )}

          {/* Layer 6: One-piece dress or jumpsuit */}
          {onePiece && (
            <g stroke={strokeInk} strokeWidth="0.9" strokeOpacity="0.35">
              {onePiece.category === 'dresses' ? (
                <path
                  d={`M ${cx - 21} 108 Q ${cx} 122 ${cx + 21} 108 L ${cx + m.chest} 162 L ${cx + m.waist + 2} 198 L ${cx + m.hip + 18} ${onePiece.normalizedLength === 'maxi' ? 356 : 318} L ${cx - m.hip - 18} ${onePiece.normalizedLength === 'maxi' ? 356 : 318} L ${cx - m.waist - 2} 198 L ${cx - m.chest} 162 Z`}
                  fill={getPatternFill(onePiece, 'one')}
                />
              ) : (
                <path
                  d={`M ${cx - m.shoulder} 109 Q ${cx} 116 ${cx + m.shoulder} 109 L ${cx + m.chest} 164 L ${cx + m.waist + 2} 198 L ${cx + m.hip + 6} 368 L ${cx + 4 + legSpread} 368 L ${cx} 240 L ${cx - 4 - legSpread} 368 L ${cx - m.hip - 6} 368 L ${cx - m.waist - 2} 198 L ${cx - m.chest} 164 Z`}
                  fill={getPatternFill(onePiece, 'one')}
                />
              )}
              <line x1={cx - m.waist} y1={198} x2={cx + m.waist} y2={198} stroke={shadeHex(onePiece.primaryHex, 28)} strokeWidth="1" strokeOpacity="0.5" />
            </g>
          )}

          {/* Layer 7: Outerwear (open tailored jacket/coat/overshirt) */}
          {outerwear && (
            <g stroke={strokeInk} strokeWidth="0.95" strokeOpacity="0.42">
              {/* Outer sleeves connected smoothly to shoulder line */}
              <path
                d={`M ${cx - m.shoulder + 2} 108 L ${cx - m.shoulder - 14 - (pose === 'editorial' ? 3 : 0)} 212 L ${cx - m.shoulder + 2 - (pose === 'editorial' ? 3 : 0)} 213 L ${cx - m.chest + 8} 138 Z`}
                fill={getPatternFill(outerwear, 'out')}
              />
              <path
                d={`M ${cx + m.shoulder - 2} 108 L ${cx + m.shoulder + 14 + (pose === 'editorial' ? 4 : 0)} 212 L ${cx + m.shoulder - 2 + (pose === 'editorial' ? 4 : 0)} 213 L ${cx + m.chest - 8} 138 Z`}
                fill={getPatternFill(outerwear, 'out')}
              />
              {/* Left open panel */}
              <path
                d={`M ${cx - m.shoulder - 2} 109 L ${cx - 10} 103 L ${cx - 8} 146 L ${cx - 11} ${outerwear.category === 'coats' ? 308 : 230} L ${cx - m.hip - (outerwear.category === 'coats' ? 9 : 4)} ${outerwear.category === 'coats' ? 308 : 230} L ${cx - m.chest - 4} 166 Z`}
                fill={getPatternFill(outerwear, 'out')}
              />
              {/* Right open panel */}
              <path
                d={`M ${cx + m.shoulder + 2} 109 L ${cx + 10} 103 L ${cx + 8} 146 L ${cx + 11} ${outerwear.category === 'coats' ? 308 : 230} L ${cx + m.hip + (outerwear.category === 'coats' ? 9 : 4)} ${outerwear.category === 'coats' ? 308 : 230} L ${cx + m.chest + 4} 166 Z`}
                fill={getPatternFill(outerwear, 'out')}
              />
              {/* Lapels */}
              <path d={`M ${cx - 12} 104 L ${cx - 21} 130 L ${cx - 9} 146`} fill="none" stroke={shadeHex(outerwear.primaryHex, 30)} strokeWidth="1.2" />
              <path d={`M ${cx + 12} 104 L ${cx + 21} 130 L ${cx + 9} 146`} fill="none" stroke={shadeHex(outerwear.primaryHex, 30)} strokeWidth="1.2" />
            </g>
          )}

          {/* Layer 8: Accessories */}
          {watch && (
            <rect
              x={cx + m.shoulder + 2 + (pose === 'editorial' ? 5 : 0)}
              y={208}
              width={9}
              height={4.5}
              rx={1.5}
              fill={watch.primaryHex}
              stroke={strokeInk}
              strokeWidth="0.7"
            />
          )}
          {bag && (
            <g>
              <path
                d={`M ${cx + m.hip + 8} 214 Q ${cx + m.hip + 18} 198 ${cx + m.hip + 26} 214`}
                fill="none"
                stroke={bag.primaryHex}
                strokeWidth="2.4"
              />
              <rect
                x={cx + m.hip + 3}
                y={214}
                width={28}
                height={24}
                rx={3}
                fill={bag.primaryHex}
                stroke={strokeInk}
                strokeWidth="0.8"
              />
            </g>
          )}

          {/* Head */}
          <g>
            {/* Ears */}
            <ellipse cx={cx - headRx + 1} cy={62} rx={3.8} ry={6} fill={skinShade} />
            <ellipse cx={cx + headRx - 1} cy={62} rx={3.8} ry={6} fill={skinShade} />
            {avatar.earrings && (
              <>
                <circle cx={cx - headRx} cy={69} r={2.2} fill="#C8B48A" />
                <circle cx={cx + headRx} cy={69} r={2.2} fill="#C8B48A" />
              </>
            )}

            {/* Face contour */}
            <ellipse cx={cx} cy={61} rx={headRx} ry={headRy} fill={skin} stroke={strokeInk} strokeWidth="0.8" strokeOpacity="0.32" />

            {/* Eyebrows */}
            <path d={`M ${cx - 11} 54 Q ${cx - 7} 52 ${cx - 3.5} 54`} fill="none" stroke={shadeHex(hair, -10)} strokeWidth="1.6" strokeLinecap="round" />
            <path d={`M ${cx + 3.5} 54 Q ${cx + 7} 52 ${cx + 11} 54`} fill="none" stroke={shadeHex(hair, -10)} strokeWidth="1.6" strokeLinecap="round" />

            {/* Eyes */}
            <ellipse
              cx={cx - 7}
              cy={59}
              rx={avatar.eyeStyle === 'round' ? 2.4 : 2.6}
              ry={avatar.eyeStyle === 'round' ? 2.3 : avatar.eyeStyle === 'soft' ? 1.5 : 1.8}
              fill="#221E1B"
            />
            <ellipse
              cx={cx + 7}
              cy={59}
              rx={avatar.eyeStyle === 'round' ? 2.4 : 2.6}
              ry={avatar.eyeStyle === 'round' ? 2.3 : avatar.eyeStyle === 'soft' ? 1.5 : 1.8}
              fill="#221E1B"
            />

            {/* Nose & gentle smile */}
            <path d={`M ${cx} 61 L ${cx - 1} 66.5 L ${cx + 1.5} 67`} fill="none" stroke={skinShade} strokeWidth="1.2" strokeLinecap="round" />
            <path d={`M ${cx - 5.5} 72.5 Q ${cx} 75.5 ${cx + 5.5} 72.5`} fill="none" stroke={shadeHex(skin, -45)} strokeWidth="1.4" strokeLinecap="round" />

            {/* Facial details */}
            {avatar.facialDetail === 'freckles' && (
              <g fill={shadeHex(skin, -35)} opacity="0.65">
                <circle cx={cx - 9} cy={65} r={0.8} /><circle cx={cx - 6} cy={66} r={0.7} />
                <circle cx={cx + 6} cy={66} r={0.7} /><circle cx={cx + 9} cy={65} r={0.8} />
              </g>
            )}
            {avatar.facialDetail === 'beauty_mark' && (
              <circle cx={cx + 7.5} cy={70} r={1} fill="#3A281F" />
            )}

            {/* Facial hair */}
            {avatar.facialHair === 'stubble' && (
              <path d={`M ${cx - 12} 71 Q ${cx} 86 ${cx + 12} 71`} fill={hair} opacity="0.22" />
            )}
            {avatar.facialHair === 'trimmed_beard' && (
              <path d={`M ${cx - 14.5} 66 Q ${cx - 15} 84 ${cx} 86 Q ${cx + 15} 84 ${cx + 14.5} 66 Q ${cx + 9} 78 ${cx} 77 Q ${cx - 9} 78 ${cx - 14.5} 66 Z`} fill={hair} opacity="0.88" />
            )}
            {avatar.facialHair === 'mustache' && (
              <path d={`M ${cx - 7} 70 Q ${cx} 68 ${cx + 7} 70 Q ${cx} 72 ${cx - 7} 70 Z`} fill={hair} />
            )}

            {/* Glasses */}
            {avatar.glasses !== 'none' && (
              <g fill="none" stroke={avatar.glasses === 'tortoise' ? '#63422A' : '#2C2A27'} strokeWidth="1.2">
                {avatar.glasses === 'round_wire' ? (
                  <>
                    <circle cx={cx - 7.5} cy={59} r={5} />
                    <circle cx={cx + 7.5} cy={59} r={5} />
                    <line x1={cx - 2.5} y1={59} x2={cx + 2.5} y2={59} />
                  </>
                ) : (
                  <>
                    <rect x={cx - 13} y={55} width={11} height={8} rx={1.5} />
                    <rect x={cx + 2} y={55} width={11} height={8} rx={1.5} />
                    <line x1={cx - 2} y1={59} x2={cx + 2} y2={59} />
                  </>
                )}
              </g>
            )}

            {/* Front Hair */}
            {avatar.hairstyle === 'buzz' && (
              <path d={`M ${cx - 18.5} 52 Q ${cx} 32 ${cx + 18.5} 52 Q ${cx} 44 ${cx - 18.5} 52 Z`} fill={hair} opacity="0.82" />
            )}
            {avatar.hairstyle === 'short_crop' && (
              <path d={`M ${cx - 19.5} 56 Q ${cx - 20} 32 ${cx} 33 Q ${cx + 20} 32 ${cx + 19.5} 56 Q ${cx + 12} 43 ${cx} 44 Q ${cx - 12} 43 ${cx - 19.5} 56 Z`} fill={hair} />
            )}
            {avatar.hairstyle === 'side_part' && (
              <path d={`M ${cx - 20} 58 Q ${cx - 22} 31 ${cx + 2} 32 Q ${cx + 22} 32 ${cx + 20} 58 Q ${cx + 12} 42 ${cx - 4} 47 Q ${cx - 14} 43 ${cx - 20} 58 Z`} fill={hair} />
            )}
            {avatar.hairstyle === 'slick_back' && (
              <path d={`M ${cx - 19} 56 Q ${cx - 21} 33 ${cx} 32 Q ${cx + 21} 33 ${cx + 19} 56 Q ${cx} 39 ${cx - 19} 56 Z`} fill={hair} />
            )}
            {(avatar.hairstyle === 'curly' || avatar.hairstyle === 'afro') && (
              <g fill={hair}>
                <circle cx={cx - 14} cy={41} r={8.5} />
                <circle cx={cx - 4} cy={36} r={9} />
                <circle cx={cx + 8} cy={37} r={8.5} />
                <circle cx={cx + 16} cy={44} r={7} />
                <circle cx={cx - 18} cy={48} r={6} />
              </g>
            )}
            {(avatar.hairstyle === 'bob' || avatar.hairstyle === 'long_wave' || avatar.hairstyle === 'bun' || avatar.hairstyle === 'braids') && (
              <path d={`M ${cx - 21} 59 Q ${cx - 21} 32 ${cx} 33 Q ${cx + 21} 32 ${cx + 21} 59 Q ${cx + 11} 42 ${cx} 45 Q ${cx - 11} 42 ${cx - 21} 59 Z`} fill={hair} />
            )}
            {/* Subtle hair highlight */}
            <path d={`M ${cx - 9} 38 Q ${cx} 34 ${cx + 9} 39`} fill="none" stroke={hairLight} strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
          </g>
        </g>
      </svg>
      {showCaption && (
        <span className="mt-1 text-[11px] text-[#78736B] tracking-wide">
          Style preview · illustrative proportions
        </span>
      )}
    </div>
  );
};
