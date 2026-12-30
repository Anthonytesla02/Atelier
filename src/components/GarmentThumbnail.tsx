import React, { useEffect, useId, useState } from 'react';
import { loadLocalImageBlob } from '../services/imageStorage';
import type { WardrobeItem } from '../types/fashion';

interface GarmentThumbnailProps {
  item: Pick<WardrobeItem, 'name' | 'category' | 'primaryHex' | 'secondaryHexes' | 'pattern' | 'imageRef' | 'silhouette'>;
  className?: string;
}

export const GarmentThumbnail: React.FC<GarmentThumbnailProps> = ({
  item,
  className = 'h-full w-full',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    if (!item.imageRef?.startsWith('idb:')) {
      setBlobUrl(null);
      return;
    }
    let active = true;
    let url: string | null = null;
    loadLocalImageBlob(item.imageRef).then((blob) => {
      if (!active || !blob) return;
      url = URL.createObjectURL(blob);
      setBlobUrl(url);
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [item.imageRef]);

  const resolvedSrc = item.imageRef?.startsWith('idb:') ? blobUrl : item.imageRef;

  if (resolvedSrc && !imgFailed) {
    return (
      <img
        src={resolvedSrc}
        alt={item.name}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`${className} object-cover bg-[#F2F0EC]`}
      />
    );
  }

  // Crisp studio-style flat-lay SVG fallback (no broken image frames)
  const hex = item.primaryHex || '#8A8B8E';
  const sec = item.secondaryHexes?.[0] || '#EAE7E1';
  const isLight = (() => {
    const c = hex.replace('#', '');
    const n = parseInt(c, 16);
    if (Number.isNaN(n)) return false;
    const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    return lum > 205;
  })();
  const stroke = isLight ? '#B8B3AA' : 'rgba(23,22,20,0.22)';
  const fill = item.pattern === 'striped' ? `url(#${uid}_stripe)` : hex;

  return (
    <div
      className={`${className} flex items-center justify-center bg-gradient-to-b from-[#EDEAE3] to-[#E2DDD4] p-2.5`}
      aria-label={item.name}
    >
      <svg viewBox="0 0 120 120" className="h-[88%] w-[88%] drop-shadow-[0_10px_14px_rgba(23,22,20,0.14)]" role="img" aria-hidden="true">
        {item.pattern === 'striped' && (
          <defs>
            <pattern id={`${uid}_stripe`} width="10" height="10" patternUnits="userSpaceOnUse">
              <rect width="10" height="10" fill={hex} />
              <line x1="0" y1="0" x2="0" y2="10" stroke={sec} strokeWidth="2.5" />
            </pattern>
          </defs>
        )}
        {(item.category === 'shirts' || item.category === 'tops' || item.category === 'knitwear') && (
          <g>
            <path d="M36 22 L14 42 L26 56 L36 46 L36 98 L84 98 L84 46 L94 56 L106 42 L84 22 L70 18 Q60 30 50 18 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
            {item.category === 'shirts' && (
              <path d="M50 18 L60 34 L70 18 M60 34 L60 98" fill="none" stroke={stroke} strokeWidth="1.3" />
            )}
          </g>
        )}
        {item.category === 't_shirts' && (
          <path d="M34 24 L16 40 L26 54 L36 46 L36 96 L84 96 L84 46 L94 54 L104 40 L86 24 L72 20 Q60 31 48 20 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        )}
        {(item.category === 'jackets' || item.category === 'coats') && (
          <g>
            <path d="M34 18 L12 46 L24 88 L36 86 L36 48 L36 102 L58 102 L58 46 L62 46 L62 102 L84 102 L84 48 L84 86 L96 88 L108 46 L86 18 L70 16 L60 44 L50 16 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          </g>
        )}
        {(item.category === 'trousers' || item.category === 'jeans') && (
          <path d="M36 16 L84 16 L90 104 L65 104 L60 46 L55 104 L30 104 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        )}
        {item.category === 'shorts' && (
          <path d="M32 28 L88 28 L94 82 L66 82 L60 54 L54 82 L26 82 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        )}
        {item.category === 'skirts' && (
          <path d="M40 20 L80 20 L98 98 L22 98 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        )}
        {item.category === 'dresses' && (
          <path d="M44 16 L50 32 L70 32 L76 16 L80 42 L74 52 L94 104 L26 104 L46 52 L40 42 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        )}
        {item.category === 'jumpsuits' && (
          <path d="M42 16 L78 16 L76 52 L88 104 L64 104 L60 66 L56 104 L32 104 L44 52 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        )}
        {(item.category === 'shoes' || item.category === 'sneakers' || item.category === 'boots' || item.category === 'sandals') && (
          <g>
            {item.category === 'boots' ? (
              <path d="M34 26 L62 26 L62 66 Q88 70 96 86 L96 94 L28 94 L28 72 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
            ) : item.category === 'sandals' ? (
              <g>
                <rect x="20" y="66" width="80" height="12" rx="6" fill={fill} stroke={stroke} strokeWidth="1.5" />
                <path d="M34 66 Q50 42 74 66" fill="none" stroke={fill} strokeWidth="8" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <path d="M22 52 L48 44 L66 64 Q88 66 98 78 L98 86 L20 86 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
                {item.category === 'sneakers' && <rect x="19" y="80" width="80" height="8" rx="3" fill="#FAF9F7" stroke={stroke} strokeWidth="1" />}
              </g>
            )}
          </g>
        )}
        {item.category === 'watches' && (
          <g>
            <rect x="52" y="14" width="16" height="92" rx="3" fill="#4A4742" opacity="0.25" />
            <circle cx="60" cy="60" r="24" fill={fill} stroke={stroke} strokeWidth="2.5" />
            <circle cx="60" cy="60" r="18" fill="#FAF9F7" />
            <path d="M60 49 L60 60 L68 65" fill="none" stroke="#171614" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {item.category === 'bags' && (
          <g>
            <path d="M44 44 C44 22, 76 22, 76 44" fill="none" stroke={fill} strokeWidth="5" strokeLinecap="round" />
            <rect x="24" y="42" width="72" height="56" rx="8" fill={fill} stroke={stroke} strokeWidth="1.5" />
          </g>
        )}
        {(item.category === 'belts' || item.category === 'jewellery' || item.category === 'accessories' || item.category === 'other') && (
          <g>
            <rect x="18" y="48" width="84" height="20" rx="6" fill={fill} stroke={stroke} strokeWidth="1.5" />
            <rect x="52" y="44" width="16" height="28" rx="3" fill="none" stroke="#B6A586" strokeWidth="3" />
          </g>
        )}
      </svg>
    </div>
  );
};
