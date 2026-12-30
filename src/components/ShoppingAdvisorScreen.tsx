import React, { useMemo } from 'react';
import { CATEGORY_MAP } from '../data/categories';
import { STYLE_MAP } from '../data/styles';
import { computeShoppingRecommendations } from '../engine/shoppingAdvisor';
import { LABELS, t } from '../i18n/translations';
import { Language, Season, UserProfile, WardrobeItem } from '../types';
import { ShoppingBag, Sparkles } from 'lucide-react';

interface ShoppingAdvisorScreenProps {
  lang: Language;
  season: Season;
  items: WardrobeItem[];
  profile: UserProfile;
  itemMap: Map<string, WardrobeItem>;
}

export const ShoppingAdvisorScreen: React.FC<ShoppingAdvisorScreenProps> = ({
  lang,
  season,
  items,
  profile,
  itemMap,
}) => {
  const tr = t(lang);
  const recs = useMemo(
    () => computeShoppingRecommendations(items, season, profile.preferredStyles),
    [items, season, profile.preferredStyles]
  );

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">
            {lang === 'ar' ? 'مستشار التسوق الذكي' : 'Smart Shopping Advisor'}
          </h1>
          <span className="subtle">
            {lang === 'ar'
              ? 'الأولوية فقط للقطع الناقصة التي تفتح أكبر عدد من الإطلالات مع ملابسك الحالية'
              : 'Prioritized solely by missing essentials that unlock the most outfits with pieces you own'}
          </span>
        </div>
      </div>

      {recs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <Sparkles size={28} style={{ color: 'var(--ok)', margin: '0 auto 10px' }} />
          <h3>
            {lang === 'ar'
              ? 'دولابك متكامل بدرجة استثنائية لهذا الموسم!'
              : 'Your wardrobe covers every core essential for this season!'}
          </h3>
        </div>
      ) : (
        <div className="outfit-grid">
          {recs.map((r) => {
            const cat = CATEGORY_MAP[r.category];
            const prioLabel =
              r.priority === 'essential'
                ? lang === 'ar'
                  ? 'أولوية قصوى'
                  : 'Essential'
                : r.priority === 'high'
                ? lang === 'ar'
                  ? 'أثر عالٍ'
                  : 'High ROI'
                : lang === 'ar'
                ? 'ارتقاء'
                : 'Elevate';
            return (
              <article key={r.id} className="card col fade-up" style={{ gap: 12 }}>
                <div className="row-between">
                  <span className={`badge ${r.priority === 'essential' ? 'badge-accent' : 'badge-ok'}`}>
                    {prioLabel}
                  </span>
                  <span className="subtle">
                    +{r.unlockedOutfits} {lang === 'ar' ? 'إطلالة جديدة' : 'new looks'}
                  </span>
                </div>

                <div className="row" style={{ gap: 12, alignItems: 'center' }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      background: r.colorHex,
                      border: '1px solid var(--border-strong)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <ShoppingBag
                      size={20}
                      style={{
                        color: r.colorHex.toLowerCase() === '#ffffff' || r.colorHex.toLowerCase() === '#f6f2ea' || r.colorHex.toLowerCase() === '#ede6d8' ? '#232426' : '#f4efe6',
                      }}
                    />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '0.98rem' }}>{lang === 'ar' ? r.titleAr : r.titleEn}</h3>
                    <span className="subtle">
                      {lang === 'ar' ? cat.labelAr : cat.labelEn} ·{' '}
                      {LABELS.fabric[r.fabric]?.[lang]} ·{' '}
                      {lang === 'ar' ? r.colorNameAr : r.colorNameEn}
                    </span>
                  </div>
                </div>

                <p className="muted" style={{ fontSize: '0.82rem', flex: 1 }}>
                  {lang === 'ar' ? r.reasonAr : r.reasonEn}
                </p>

                <div className="row-wrap">
                  {r.styles.slice(0, 3).map((s) => (
                    <span key={s} className="badge">
                      {lang === 'ar' ? STYLE_MAP[s].labelAr : STYLE_MAP[s].labelEn}
                    </span>
                  ))}
                </div>

                {r.pairsWithIds.length > 0 && (
                  <div className="col" style={{ gap: 6, marginTop: 4 }}>
                    <span className="subtle">
                      {lang === 'ar' ? 'يتناغم فورًا مع قطعك الحالية:' : 'Pairs immediately with your pieces:'}
                    </span>
                    <div className="row-wrap">
                      {r.pairsWithIds.map((id) => {
                        const it = itemMap.get(id);
                        if (!it) return null;
                        return (
                          <img
                            key={id}
                            src={it.useCutout ? it.cutoutImage : it.originalImage}
                            alt={it.name}
                            title={it.name}
                            style={{
                              width: 44,
                              height: 48,
                              objectFit: 'contain',
                              background: 'var(--garment-stage)',
                              borderRadius: 8,
                              padding: 3,
                              border: '1px solid var(--border)',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
