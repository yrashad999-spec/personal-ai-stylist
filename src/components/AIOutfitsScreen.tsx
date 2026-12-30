import React, { useMemo, useState } from 'react';
import { STYLE_SCHOOLS } from '../data/styles';
import { LABELS, t } from '../i18n/translations';
import { Language, OccasionId, Outfit, ScreenId, Season, StyleSchoolId, WardrobeItem } from '../types';
import { OutfitLookbookCard } from './OutfitLookbookCard';
import { Camera, Sparkles } from 'lucide-react';

interface AIOutfitsScreenProps {
  lang: Language;
  season: Season;
  items: WardrobeItem[];
  curatedOutfits: Outfit[];
  savedOutfits: Outfit[];
  itemMap: Map<string, WardrobeItem>;
  onNavigate: (s: ScreenId) => void;
  onToggleFavorite: (o: Outfit) => void;
  onOpenBuilderWith: (o: Outfit) => void;
  onAnalyzeWith: (o: Outfit) => void;
  onTryOnWith: (o: Outfit) => void;
}

export const AIOutfitsScreen: React.FC<AIOutfitsScreenProps> = ({
  lang,
  season,
  items,
  curatedOutfits,
  savedOutfits,
  itemMap,
  onNavigate,
  onToggleFavorite,
  onOpenBuilderWith,
  onAnalyzeWith,
  onTryOnWith,
}) => {
  const tr = t(lang);
  const [occFilter, setOccFilter] = useState<'all' | OccasionId>('all');
  const [styleFilter, setStyleFilter] = useState<'all' | StyleSchoolId>('all');

  const filtered = useMemo(() => {
    return curatedOutfits.filter((o) => {
      if (occFilter !== 'all' && o.occasion !== occFilter) return false;
      if (styleFilter !== 'all' && o.style !== styleFilter) return false;
      return true;
    });
  }, [curatedOutfits, occFilter, styleFilter]);

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">
            {lang === 'ar' ? 'إطلالات الذكاء الاصطناعي المنتقاة' : 'Curated AI Outfits'}
          </h1>
          <span className="subtle">
            {lang === 'ar'
              ? `الجودة قبل العدد — مرتبة من الأعلى تقييمًا (${filtered.length} طقم)`
              : `Quality over quantity — ranked highest first (${filtered.length} looks)`}
          </span>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('builder')}>
          {tr.navBuilder}
        </button>
      </div>

      {curatedOutfits.length > 0 && (
        <div className="col" style={{ gap: 10 }}>
          <div className="chip-row">
            <button
              className={`chip ${occFilter === 'all' ? 'active' : ''}`}
              onClick={() => setOccFilter('all')}
            >
              {tr.allOccasions}
            </button>
            {(Object.keys(LABELS.occasion) as OccasionId[]).map((occ) => (
              <button
                key={occ}
                className={`chip ${occFilter === occ ? 'active' : ''}`}
                onClick={() => setOccFilter(occ)}
              >
                {LABELS.occasion[occ][lang]}
              </button>
            ))}
          </div>

          <div className="chip-row">
            <button
              className={`chip ${styleFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStyleFilter('all')}
            >
              {tr.allStyles}
            </button>
            {STYLE_SCHOOLS.map((st) => (
              <button
                key={st.id}
                className={`chip ${styleFilter === st.id ? 'active' : ''}`}
                onClick={() => setStyleFilter(st.id)}
              >
                {lang === 'ar' ? st.labelAr : st.labelEn}
              </button>
            ))}
          </div>
        </div>
      )}

      {items.length < 3 ? (
        <section className="empty-editorial">
          <img src="./empty-wardrobe.jpg" alt="" className="empty-editorial-art" />
          <div className="empty-editorial-body">
            <Sparkles size={26} style={{ color: 'var(--accent)' }} />
            <h2 className="display-serif">{tr.emptyWardrobeTitle}</h2>
            <p className="muted">
              {lang === 'ar'
                ? 'أضف قطعة علوية + بنطلون + حذاء على الأقل ليقوم محرك الأناقة العالمي ببناء أطقمك الراقية.'
                : 'Add at least 1 top, 1 bottom, and 1 pair of shoes so the Global Fashion Engine can curate your looks.'}
            </p>
            <button className="btn btn-primary" onClick={() => onNavigate('add')}>
              <Camera size={16} />
              {tr.addPiece}
            </button>
          </div>
        </section>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 32 }}>
          <p className="muted">
            {lang === 'ar'
              ? `لم نجد إطلالات عالية التناسق بهذا الفلتر في موسم ${
                  season === 'winter' ? 'الشتاء' : season === 'summer' ? 'الصيف' : 'العام'
                }. جرّب تغيير الفلتر أو إضافة قطع أكثر.`
              : 'No high-scoring outfits match this filter yet. Try widening the filter or adding more pieces.'}
          </p>
          <button
            className="btn btn-secondary btn-sm"
            style={{ marginTop: 12 }}
            onClick={() => {
              setOccFilter('all');
              setStyleFilter('all');
            }}
          >
            {tr.reset}
          </button>
        </div>
      ) : (
        <div className="outfit-grid">
          {filtered.map((outfit) => {
            const fav = savedOutfits.some(
              (s) => s.isFavorite && JSON.stringify(s.slots) === JSON.stringify(outfit.slots)
            );
            return (
              <OutfitLookbookCard
                key={outfit.id}
                outfit={outfit}
                itemMap={itemMap}
                lang={lang}
                isFavorite={fav}
                onToggleFavorite={() => onToggleFavorite(outfit)}
                onOpenBuilder={() => onOpenBuilderWith(outfit)}
                onAnalyze={() => onAnalyzeWith(outfit)}
                onTryOn={() => onTryOnWith(outfit)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
