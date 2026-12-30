import React from 'react';
import { CATEGORY_MAP } from '../data/categories';
import { t } from '../i18n/translations';
import { Language, WardrobeItem } from '../types';
import { AlertCircle, Heart } from 'lucide-react';

interface GarmentCardProps {
  item: WardrobeItem;
  lang: Language;
  showCutout?: boolean;
  onClick?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
}

export const GarmentCard: React.FC<GarmentCardProps> = ({
  item,
  lang,
  showCutout = true,
  onClick,
  draggable,
  onDragStart,
}) => {
  const tr = t(lang);
  const cat = CATEGORY_MAP[item.category];
  const hasCutout = Boolean(item.cutoutImage);
  const imgSrc = showCutout && hasCutout ? item.cutoutImage : item.originalImage;
  const title = lang === 'ar' ? item.nameAr || item.name : item.nameEn || item.name;
  const isOriginal = !(showCutout && hasCutout);

  return (
    <div
      className="garment-card fade-up"
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onClick?.();
      }}
    >
      <div className={`garment-media ${isOriginal ? 'no-pad' : ''}`}>
        <img
          src={imgSrc}
          alt={title}
          loading="lazy"
          className={isOriginal ? 'cover' : ''}
          style={item.aiStudioEnhanced && !isOriginal ? { filter: 'none' } : undefined}
        />
        {item.needsConfirmation && (
          <span className="badge badge-warn garment-tag-top">
            <AlertCircle size={12} />
            {tr.needsConfirmBadge}
          </span>
        )}
        {!item.needsConfirmation && item.favorite && (
          <span className="badge badge-accent garment-tag-top" style={{ padding: '5px' }}>
            <Heart size={11} fill="currentColor" />
          </span>
        )}
        <span
          className="garment-color-dot"
          style={{ background: item.primaryColor.hex }}
          title={lang === 'ar' ? item.primaryColor.nameAr : item.primaryColor.nameEn}
        />
      </div>
      <div className="garment-meta">
        <div className="garment-title">{title}</div>
        <div className="row-between">
          <span className="subtle">{lang === 'ar' ? cat.labelAr : cat.labelEn}</span>
          <span className="subtle">
            {item.season === 'winter'
              ? tr.seasonWinter
              : item.season === 'summer'
              ? tr.seasonSummer
              : tr.seasonAll}
          </span>
        </div>
      </div>
    </div>
  );
};
