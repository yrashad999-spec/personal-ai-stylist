import React from 'react';
import { STYLE_MAP } from '../data/styles';
import { LABELS, t } from '../i18n/translations';
import { Language, Outfit, WardrobeItem } from '../types';
import { Heart, Sliders, Sparkles, UserCheck } from 'lucide-react';

interface OutfitLookbookCardProps {
  outfit: Outfit;
  itemMap: Map<string, WardrobeItem>;
  lang: Language;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onOpenBuilder?: () => void;
  onTryOn?: () => void;
  onAnalyze?: () => void;
}

export const OutfitLookbookCard: React.FC<OutfitLookbookCardProps> = ({
  outfit,
  itemMap,
  lang,
  isFavorite,
  onToggleFavorite,
  onOpenBuilder,
  onTryOn,
  onAnalyze,
}) => {
  const tr = t(lang);
  const coreKeys = ['outerwear', 'top', 'bottom', 'shoes'] as const;
  const accKeys = ['watch', 'belt', 'bag', 'sunglasses', 'accessory'] as const;

  const coreItems = coreKeys
    .map((k) => (outfit.slots[k] ? itemMap.get(outfit.slots[k]!) : undefined))
    .filter((x): x is WardrobeItem => Boolean(x));

  const accItems = accKeys
    .map((k) => (outfit.slots[k] ? itemMap.get(outfit.slots[k]!) : undefined))
    .filter((x): x is WardrobeItem => Boolean(x));

  const styleMeta = STYLE_MAP[outfit.style];
  const occMeta = LABELS.occasion[outfit.occasion];
  const title = lang === 'ar' ? outfit.nameAr : outfit.nameEn;
  const why = lang === 'ar' ? outfit.evaluation.summaryAr : outfit.evaluation.summaryEn;

  return (
    <article className="lookbook-card fade-up">
      <div className="lookbook-canvas">
        <span className="lookbook-score-pill">
          {outfit.evaluation.totalScore.toFixed(1)} / 10
        </span>
        {coreItems.map((it) => (
          <div className="lookbook-slot" key={it.id} title={lang === 'ar' ? it.nameAr || it.name : it.nameEn || it.name}>
            <img src={it.useCutout ? it.cutoutImage : it.originalImage} alt={it.name} loading="lazy" />
          </div>
        ))}
      </div>

      {accItems.length > 0 && (
        <div className="lookbook-acc-strip">
          {accItems.map((it) => (
            <div className="lookbook-acc-thumb" key={it.id} title={lang === 'ar' ? it.nameAr || it.name : it.nameEn || it.name}>
              <img src={it.useCutout ? it.cutoutImage : it.originalImage} alt={it.name} loading="lazy" />
            </div>
          ))}
        </div>
      )}

      <div className="lookbook-body">
        <div className="row-between">
          <div>
            <h3 style={{ fontSize: '1rem' }}>{title}</h3>
            <div className="subtle" style={{ marginTop: 2 }}>
              {lang === 'ar' ? styleMeta.labelAr : styleMeta.labelEn} ·{' '}
              {lang === 'ar' ? occMeta.ar : occMeta.en}
            </div>
          </div>
          {onToggleFavorite && (
            <button
              className="icon-btn"
              onClick={onToggleFavorite}
              aria-label={tr.saveOutfit}
              style={isFavorite ? { color: 'var(--accent)', borderColor: 'var(--accent)' } : undefined}
            >
              <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        <div className="palette-bar">
          {(outfit.paletteHexes.length ? outfit.paletteHexes : ['#232426', '#EDE6D8', '#B68A5B']).map(
            (hex, idx) => (
              <span key={idx} style={{ background: hex }} title={hex} />
            )
          )}
        </div>

        <p className="muted" style={{ fontSize: '0.8rem', flex: 1 }}>
          {lang === 'ar' ? outfit.evaluation.harmonyLabelAr : outfit.evaluation.harmonyLabelEn} — {why}
        </p>

        <div className="row-wrap" style={{ marginTop: 4 }}>
          {onAnalyze && (
            <button className="btn btn-secondary btn-sm" onClick={onAnalyze}>
              <Sparkles size={13} />
              {tr.navAnalysis}
            </button>
          )}
          {onOpenBuilder && (
            <button className="btn btn-secondary btn-sm" onClick={onOpenBuilder}>
              <Sliders size={13} />
              {tr.edit}
            </button>
          )}
          {onTryOn && (
            <button className="btn btn-ghost btn-sm" onClick={onTryOn}>
              <UserCheck size={13} />
              {tr.navTryOn}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
