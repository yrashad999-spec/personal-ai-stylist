import React, { useMemo, useState } from 'react';
import { CATEGORIES, CATEGORY_MAP } from '../data/categories';
import { extractColorsFromCutoutDataUrl } from '../engine/imageAnalysis';
import { runNeuralBackgroundRemoval } from '../engine/neuralCutout';
import { t } from '../i18n/translations';
import { AppAISettings, CategoryId, Language, ScreenId, Season, StudioBackdrop, WardrobeItem } from '../types';
import { GarmentCard } from './GarmentCard';
import { ItemEditModal } from './ItemEditModal';
import { StudioBackdropPicker } from './StudioBackdropPicker';
import { Camera, Loader2, Search, Sparkles } from 'lucide-react';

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
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchMsg, setBatchMsg] = useState<string | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const showCutout = aiSettings.studioBackdrop !== 'original';

  const pendingCount = useMemo(() => items.filter((i) => i.needsConfirmation).length, [items]);
  const legacyItems = useMemo(
    () => items.filter((i) => !i.neuralCutoutDone && !i.aiStudioEnhanced),
    [items]
  );

  const handleReIsolateAll = async () => {
    const targets = legacyItems.length > 0 ? legacyItems : items;
    if (targets.length === 0) return;
    setBatchBusy(true);
    setBatchError(null);
    // Switch backdrop to white automatically if currently on 'original' so user sees the clean studio immediately
    if (aiSettings.studioBackdrop === 'original') {
      onUpdateAiSettings({ ...aiSettings, studioBackdrop: 'white' });
    }
    try {
      for (let i = 0; i < targets.length; i++) {
        const it = targets[i];
        setBatchMsg(
          lang === 'ar'
            ? `جاري عزل (${i + 1} / ${targets.length}): ${it.nameAr || it.name}...`
            : `Isolating (${i + 1} / ${targets.length}): ${it.nameEn || it.name}...`
        );
        const neural = await runNeuralBackgroundRemoval(it.originalImage, (p) => {
          setBatchMsg(
            p.stage === 'downloading_model'
              ? lang === 'ar'
                ? `تحميل نموذج العزل الذكي (مرة واحدة)... ${p.percent}%`
                : `Downloading AI model (one-time)... ${p.percent}%`
              : lang === 'ar'
              ? `عزل (${i + 1} / ${targets.length})... ${p.percent}%`
              : `Isolating (${i + 1} / ${targets.length})... ${p.percent}%`
          );
        });
        const colors = await extractColorsFromCutoutDataUrl(neural.cutoutImage);
        const meta = CATEGORY_MAP[it.category];
        onUpdateItem({
          ...it,
          cutoutImage: neural.cutoutImage,
          useCutout: true,
          neuralCutoutDone: true,
          primaryColor: colors.primary,
          secondaryColors: colors.secondary,
          nameAr: it.nameAr?.includes('—') ? `${colors.primary.nameAr} — ${meta.labelAr}` : it.nameAr,
          nameEn: it.nameEn?.includes(meta.labelEn) ? `${colors.primary.nameEn} ${meta.labelEn}` : it.nameEn,
          updatedAt: Date.now(),
        });
      }
      setBatchMsg(
        lang === 'ar'
          ? 'تم عزل جميع الصور وتحويلها لصور استوديو احترافية!'
          : 'All garments isolated onto your clean studio backdrop!'
      );
      setTimeout(() => setBatchMsg(null), 3500);
    } catch {
      setBatchError(
        lang === 'ar'
          ? 'تعذّر تحميل نموذج العزل الذكي الآن — تأكد من اتصال الإنترنت لأول مرة فقط ثم أعد المحاولة.'
          : 'Could not load the AI cutout model — check internet connectivity for first-time download and retry.'
      );
    }
    setBatchBusy(false);
  };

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

      {items.length > 0 && (legacyItems.length > 0 || batchBusy || batchMsg || batchError) && (
        <div className={`notice ${batchError ? 'notice-warn' : 'notice-accent'} col`} style={{ gap: 10 }}>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <span className="row" style={{ gap: 8 }}>
              {batchBusy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} style={{ color: 'var(--accent)' }} />}
              <span>
                {batchError ||
                  batchMsg ||
                  (lang === 'ar'
                    ? `لديك ${legacyItems.length} قطعة محفوظة بصورتها القديمة — اضغط لعزل الخلفية فعليًا بالذكاء الاصطناعي ووضعها على استوديو أبيض/بيج نقي (مجانًا بدون API Key).`
                    : `${legacyItems.length} existing piece(s) still use legacy photos — tap to isolate them cleanly on a seamless white/beige studio backdrop.`)}
              </span>
            </span>
            {legacyItems.length > 0 && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => void handleReIsolateAll()}
                disabled={batchBusy}
              >
                {batchBusy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                {lang === 'ar' ? 'عزل جميع الصور بالـ AI الآن' : 'AI Isolate All Now'}
              </button>
            )}
          </div>
        </div>
      )}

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
