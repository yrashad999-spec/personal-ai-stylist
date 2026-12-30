import React, { useMemo, useState } from 'react';
import { CATEGORIES } from '../data/categories';
import { t } from '../i18n/translations';
import { AppAISettings, CategoryId, Language, ScreenId, Season, StudioBackdrop, WardrobeItem } from '../types';
import { GarmentCard } from './GarmentCard';
import { ItemEditModal } from './ItemEditModal';
import { StudioBackdropPicker } from './StudioBackdropPicker';
import { Camera, Search } from 'lucide-react';

interface WardrobeScreenProps {
  lang: Language;
  season: Season;
  items: WardrobeItem[];
  aiSettings: AppAISettings;
  serverAiConfigured: boolean;
  onUpdateAiSettings: (s: AppAISettings) => void;
  onNavigate: (s: ScreenId) => void;
  onUpdateItem: (item: WardrobeItem) => void;
  onDeleteItem: (itemId: string) => void;
}

export const WardrobeScreen: React.FC<WardrobeScreenProps> = ({
  lang,
  season,
  items,
  aiSettings,
  serverAiConfigured,
  onUpdateAiSettings,
  onNavigate,
  onUpdateItem,
  onDeleteItem,
}) => {
  const tr = t(lang);
  const [selectedCat, setSelectedCat] = useState<'all' | 'pending' | CategoryId>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<WardrobeItem | null>(null);
  const showCutout = aiSettings.studioBackdrop !== 'original';

  const pendingCount = useMemo(() => items.filter((i) => i.needsConfirmation).length, [items]);

  const catCounts = useMemo(() => {
    const map = new Map<CategoryId, number>();
    for (const i of items) {
      map.set(i.category, (map.get(i.category) || 0) + 1);
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (season !== 'all' && it.season !== 'all' && it.season !== season) return false;
      if (selectedCat === 'pending' && !it.needsConfirmation) return false;
      if (selectedCat !== 'all' && selectedCat !== 'pending' && it.category !== selectedCat) return false;
      if (q) {
        const hay = `${it.name} ${it.nameAr || ''} ${it.nameEn || ''} ${it.primaryColor.nameAr} ${it.primaryColor.nameEn} ${it.fabric} ${it.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, season, selectedCat, query]);

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">{tr.navWardrobe}</h1>
          <span className="subtle">
            {filtered.length} / {items.length} {tr.piecesCount}
          </span>
        </div>
        <div className="row-wrap">
          <StudioBackdropPicker
            value={aiSettings.studioBackdrop || 'white'}
            lang={lang}
            includeOriginal
            onChange={(studioBackdrop: StudioBackdrop) =>
              onUpdateAiSettings({ ...aiSettings, studioBackdrop })
            }
          />
          <button className="btn btn-primary btn-sm" onClick={() => onNavigate('add')}>
            <Camera size={14} />
            {tr.addPiece}
          </button>
        </div>
      </div>

      {items.length > 0 && (
        <>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                top: '50%',
                transform: 'translateY(-50%)',
                insetInlineStart: 13,
                color: 'var(--text-muted)',
              }}
            />
            <input
              className="input"
              style={{ paddingInlineStart: 38 }}
              placeholder={tr.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="chip-row">
            <button
              className={`chip ${selectedCat === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCat('all')}
            >
              {tr.allCategories} ({items.length})
            </button>
            {pendingCount > 0 && (
              <button
                className={`chip ${selectedCat === 'pending' ? 'active' : ''}`}
                onClick={() => setSelectedCat('pending')}
              >
                {tr.needsConfirmBadge} ({pendingCount})
              </button>
            )}
            {CATEGORIES.map((c) => {
              const count = catCounts.get(c.id) || 0;
              return (
                <button
                  key={c.id}
                  className={`chip ${selectedCat === c.id ? 'active' : ''}`}
                  onClick={() => setSelectedCat(c.id)}
                  style={count === 0 ? { opacity: 0.55 } : undefined}
                >
                  {lang === 'ar' ? c.labelAr : c.labelEn}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>
        </>
      )}

      {items.length === 0 ? (
        <section className="empty-editorial">
          <img src="./empty-wardrobe.jpg" alt="" className="empty-editorial-art" />
          <div className="empty-editorial-body">
            <h2 className="display-serif">{tr.emptyWardrobeTitle}</h2>
            <p className="muted">{tr.emptyWardrobeDesc}</p>
            <button className="btn btn-primary" onClick={() => onNavigate('add')}>
              <Camera size={16} />
              {tr.startAdding}
            </button>
          </div>
        </section>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 32 }}>
          <p className="muted">
            {lang === 'ar' ? 'لا توجد قطع مطابقة للفلتر الحالي.' : 'No pieces match the current filter.'}
          </p>
        </div>
      ) : (
        <div className="garment-grid">
          {filtered.map((item) => (
            <GarmentCard
              key={item.id}
              item={item}
              lang={lang}
              showCutout={showCutout}
              onClick={() => setEditing(item)}
            />
          ))}
        </div>
      )}

      {editing && (
        <ItemEditModal
          item={editing}
          lang={lang}
          aiSettings={aiSettings}
          serverAiConfigured={serverAiConfigured}
          onClose={() => setEditing(null)}
          onSave={onUpdateItem}
          onDelete={onDeleteItem}
        />
      )}
    </div>
  );
};
