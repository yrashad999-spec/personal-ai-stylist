import React from 'react';
import { t } from '../i18n/translations';
import { Language, Outfit, ScreenId, Season, WardrobeItem } from '../types';
import { OutfitLookbookCard } from './OutfitLookbookCard';
import {
  Camera,
  Heart,
  Shirt,
  ShoppingBag,
  Sliders,
  Sparkles,
  UserCheck,
} from 'lucide-react';

interface HomeScreenProps {
  lang: Language;
  season: Season;
  userName: string;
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

export const HomeScreen: React.FC<HomeScreenProps> = ({
  lang,
  season,
  userName,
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
  const seasonLabel =
    season === 'winter' ? tr.seasonWinter : season === 'summer' ? tr.seasonSummer : tr.seasonAllFull;

  const pendingCount = items.filter((i) => i.needsConfirmation).length;

  return (
    <div className="col" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <span className="subtle">
            {lang === 'ar' ? `مرحبًا، ${userName}` : `Welcome, ${userName}`} · {seasonLabel}
          </span>
          <h1 className="page-title display-serif">
            {lang === 'ar' ? 'مرسم الأناقة الشخصي' : 'Your Styling Atelier'}
          </h1>
        </div>
        <button className="btn btn-primary" onClick={() => onNavigate('add')}>
          <Camera size={16} />
          {tr.addPiece}
        </button>
      </div>

      {pendingCount > 0 && (
        <div className="notice notice-warn row-between" style={{ flexWrap: 'wrap' }}>
          <span>
            {lang === 'ar'
              ? `لديك ${pendingCount} قطعة بانتظار تأكيد التصنيف لرفع دقة الإطلالات.`
              : `${pendingCount} garment(s) await category confirmation for sharper styling.`}
          </span>
          <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('wardrobe')}>
            {lang === 'ar' ? 'مراجعة الآن' : 'Review'}
          </button>
        </div>
      )}

      <div className="stats-strip">
        <button className="stat-tile" onClick={() => onNavigate('wardrobe')}>
          <span className="stat-val">{items.length}</span>
          <span className="stat-lbl">{tr.piecesCount}</span>
        </button>
        <button className="stat-tile" onClick={() => onNavigate('outfits')}>
          <span className="stat-val">{curatedOutfits.length}</span>
          <span className="stat-lbl">{tr.outfitsCount}</span>
        </button>
        <button className="stat-tile" onClick={() => onNavigate('favorites')}>
          <span className="stat-val">{savedOutfits.filter((o) => o.isFavorite).length}</span>
          <span className="stat-lbl">{tr.favoritesCount}</span>
        </button>
      </div>

      <div className="quick-grid">
        <button className="quick-tile" onClick={() => onNavigate('builder')}>
          <span className="quick-icon"><Sliders size={18} /></span>
          <strong style={{ fontSize: '0.88rem' }}>{tr.navBuilder}</strong>
          <span className="subtle">{lang === 'ar' ? 'إكمال، تحليل، تحسين' : 'Complete & optimize'}</span>
        </button>
        <button className="quick-tile" onClick={() => onNavigate('outfits')}>
          <span className="quick-icon"><Sparkles size={18} /></span>
          <strong style={{ fontSize: '0.88rem' }}>{tr.navOutfits}</strong>
          <span className="subtle">{lang === 'ar' ? 'أفضل أطقمك فقط' : 'Curated lookbooks'}</span>
        </button>
        <button className="quick-tile" onClick={() => onNavigate('tryon')}>
          <span className="quick-icon"><UserCheck size={18} /></span>
          <strong style={{ fontSize: '0.88rem' }}>{tr.navTryOn}</strong>
          <span className="subtle">{lang === 'ar' ? 'معاينة على صورتك' : 'Preview on your photo'}</span>
        </button>
        <button className="quick-tile" onClick={() => onNavigate('shopping')}>
          <span className="quick-icon"><ShoppingBag size={18} /></span>
          <strong style={{ fontSize: '0.88rem' }}>{tr.navShopping}</strong>
          <span className="subtle">{lang === 'ar' ? 'أهم قطعة ناقصة' : 'Highest-ROI gaps'}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <section className="empty-editorial fade-up">
          <img src="./empty-wardrobe.jpg" alt="" className="empty-editorial-art" />
          <div className="empty-editorial-body">
            <h2 className="display-serif" style={{ fontSize: '1.5rem' }}>{tr.emptyWardrobeTitle}</h2>
            <p className="muted">{tr.emptyWardrobeDesc}</p>
            <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 6 }}>
              <button className="btn btn-primary btn-lg" onClick={() => onNavigate('add')}>
                <Camera size={18} />
                {tr.startAdding}
              </button>
              <button className="btn btn-secondary" onClick={() => onNavigate('shopping')}>
                <ShoppingBag size={16} />
                {tr.navShopping}
              </button>
            </div>
          </div>
        </section>
      ) : curatedOutfits.length === 0 ? (
        <section className="card" style={{ textAlign: 'center', padding: 28 }}>
          <Shirt size={28} style={{ color: 'var(--accent)', margin: '0 auto 10px' }} />
          <h3>
            {lang === 'ar'
              ? 'أضف قطعة علوية + بنطلون + حذاء لتوليد أطقمك تلقائيًا'
              : 'Add at least 1 top, 1 bottom, and 1 pair of shoes to unlock curated outfits'}
          </h3>
          <button
            className="btn btn-primary"
            style={{ marginTop: 14 }}
            onClick={() => onNavigate('add')}
          >
            {tr.addPiece}
          </button>
        </section>
      ) : (
        <section className="col" style={{ gap: 14 }}>
          <div className="row-between">
            <h2 className="display-serif" style={{ fontSize: '1.4rem' }}>
              {lang === 'ar' ? 'أفضل اختيارات اليوم من دولابك' : 'Top Curated Looks From Your Closet'}
            </h2>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('outfits')}>
              {lang === 'ar' ? 'عرض الكل' : 'View All'}
            </button>
          </div>
          <div className="outfit-grid">
            {curatedOutfits.slice(0, 3).map((outfit) => {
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
        </section>
      )}
    </div>
  );
};
