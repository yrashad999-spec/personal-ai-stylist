import React from 'react';
import { t } from '../i18n/translations';
import { Language, Outfit, ScreenId, WardrobeItem } from '../types';
import { OutfitLookbookCard } from './OutfitLookbookCard';
import { Heart, Trash2 } from 'lucide-react';

interface FavoritesScreenProps {
  lang: Language;
  savedOutfits: Outfit[];
  itemMap: Map<string, WardrobeItem>;
  onNavigate: (s: ScreenId) => void;
  onRemoveOutfit: (id: string) => void;
  onOpenBuilderWith: (o: Outfit) => void;
  onAnalyzeWith: (o: Outfit) => void;
  onTryOnWith: (o: Outfit) => void;
}

export const FavoritesScreen: React.FC<FavoritesScreenProps> = ({
  lang,
  savedOutfits,
  itemMap,
  onNavigate,
  onRemoveOutfit,
  onOpenBuilderWith,
  onAnalyzeWith,
  onTryOnWith,
}) => {
  const tr = t(lang);
  const favs = savedOutfits.filter((o) => o.isFavorite);

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">{tr.navFavorites}</h1>
          <span className="subtle">
            {favs.length} {tr.favoritesCount}
          </span>
        </div>
      </div>

      {favs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <Heart size={30} style={{ color: 'var(--accent)', margin: '0 auto 10px' }} />
          <h3>
            {lang === 'ar' ? 'لا توجد إطلالات محفوظة بعد' : 'No saved outfits yet'}
          </h3>
          <p className="muted" style={{ marginTop: 6 }}>
            {lang === 'ar'
              ? 'احفظ أطقمك المفضلة من شاشة الإطلالات أو من مساحة تكوين الطقم.'
              : 'Bookmark your favorite ensembles from AI Outfits or the Builder.'}
          </p>
          <button
            className="btn btn-primary"
            style={{ marginTop: 14 }}
            onClick={() => onNavigate('outfits')}
          >
            {tr.navOutfits}
          </button>
        </div>
      ) : (
        <div className="outfit-grid">
          {favs.map((o) => (
            <div key={o.id} className="col" style={{ gap: 6 }}>
              <OutfitLookbookCard
                outfit={o}
                itemMap={itemMap}
                lang={lang}
                isFavorite
                onToggleFavorite={() => onRemoveOutfit(o.id)}
                onOpenBuilder={() => onOpenBuilderWith(o)}
                onAnalyze={() => onAnalyzeWith(o)}
                onTryOn={() => onTryOnWith(o)}
              />
              <button
                className="btn btn-ghost btn-sm"
                style={{ alignSelf: 'flex-end', color: 'var(--danger)' }}
                onClick={() => onRemoveOutfit(o.id)}
              >
                <Trash2 size={13} />
                {tr.delete}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
