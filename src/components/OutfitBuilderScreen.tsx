import React, { useMemo, useState } from 'react';
import { OUTFIT_SLOTS } from '../data/categories';
import { STYLE_SCHOOLS } from '../data/styles';
import { aiCompleteOutfit, aiOptimizeOutfit } from '../engine/optimizer';
import { evaluateOutfit } from '../engine/scorer';
import { LABELS, t } from '../i18n/translations';
import {
  Language,
  OccasionId,
  OptimizationResult,
  Outfit,
  OutfitSlot,
  OutfitSlotsMap,
  Season,
  StyleSchoolId,
  UserProfile,
  WardrobeItem,
} from '../types';
import { GarmentCard } from './GarmentCard';
import { Heart, RotateCcw, Sparkles, TrendingUp, Wand2, X } from 'lucide-react';

interface OutfitBuilderScreenProps {
  lang: Language;
  season: Season;
  userId: string;
  profile: UserProfile;
  items: WardrobeItem[];
  itemMap: Map<string, WardrobeItem>;
  slots: OutfitSlotsMap;
  setSlots: (s: OutfitSlotsMap) => void;
  occasion: OccasionId;
  setOccasion: (o: OccasionId) => void;
  styleSchool: StyleSchoolId;
  setStyleSchool: (s: StyleSchoolId) => void;
  onSaveOutfit: (outfit: Outfit) => void;
  onGoAnalysis: () => void;
  onSetOptimization: (res: OptimizationResult | null) => void;
}

export const OutfitBuilderScreen: React.FC<OutfitBuilderScreenProps> = ({
  lang,
  season,
  userId,
  profile,
  items,
  itemMap,
  slots,
  setSlots,
  occasion,
  setOccasion,
  styleSchool,
  setStyleSchool,
  onSaveOutfit,
  onGoAnalysis,
  onSetOptimization,
}) => {
  const tr = t(lang);
  const [activeSlot, setActiveSlot] = useState<OutfitSlot>('top');
  const [dragOverSlot, setDragOverSlot] = useState<OutfitSlot | null>(null);
  const [completions, setCompletions] = useState<Outfit[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const currentEval = useMemo(
    () => evaluateOutfit(slots, itemMap, { season, occasion, style: styleSchool, profile }),
    [slots, itemMap, season, occasion, styleSchool, profile]
  );

  const slotCandidates = useMemo(() => {
    return items.filter((i) => i.slot === activeSlot);
  }, [items, activeSlot]);

  const handleAssign = (slot: OutfitSlot, itemId: string) => {
    setSlots({ ...slots, [slot]: itemId });
    setCompletions([]);
    setMsg(null);
  };

  const handleClearSlot = (slot: OutfitSlot, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = { ...slots };
    delete next[slot];
    setSlots(next);
    setCompletions([]);
  };

  const handleComplete = () => {
    const selectedCount = Object.values(slots).filter(Boolean).length;
    if (selectedCount === 0) {
      setMsg(
        lang === 'ar'
          ? 'اختر قطعة واحدة على الأقل ثم اضغط أكمل إطلالتي.'
          : 'Select at least one garment first, then tap AI Complete.'
      );
      return;
    }
    const res = aiCompleteOutfit(slots, items, userId, {
      season,
      occasion,
      style: styleSchool,
      profile,
    });
    if (res.length === 0) {
      setMsg(
        lang === 'ar'
          ? 'لا توجد قطع كافية في دولابك لإكمال الإطلالة.'
          : 'Not enough pieces in your wardrobe to complete this look.'
      );
      return;
    }
    setCompletions(res);
    setMsg(null);
  };

  const handleOptimize = () => {
    if (Object.values(slots).filter(Boolean).length === 0) {
      setMsg(lang === 'ar' ? 'كوّن طقمًا أولًا قبل طلب التحسين.' : 'Build an outfit first before optimizing.');
      return;
    }
    const opt = aiOptimizeOutfit(slots, items, {
      season,
      occasion,
      style: styleSchool,
      profile,
    });
    onSetOptimization(opt);
    onGoAnalysis();
  };

  const handleSave = () => {
    const used = Object.values(slots)
      .map((id) => (id ? itemMap.get(id) : undefined))
      .filter(Boolean) as WardrobeItem[];
    if (used.length === 0) return;
    onSaveOutfit({
      id: `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      nameAr: `${LABELS.occasion[occasion].ar} — ${STYLE_SCHOOLS.find((s) => s.id === styleSchool)?.labelAr || ''}`,
      nameEn: `${LABELS.occasion[occasion].en} — ${STYLE_SCHOOLS.find((s) => s.id === styleSchool)?.labelEn || ''}`,
      slots: { ...slots },
      season,
      occasion,
      style: styleSchool,
      paletteHexes: Array.from(new Set(used.slice(0, 4).map((x) => x.primaryColor.hex))),
      evaluation: currentEval,
      isFavorite: true,
      source: 'manual',
      createdAt: Date.now(),
    });
    setMsg(tr.savedToFav);
  };

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">
            {lang === 'ar' ? 'مساحة تكوين الطقم' : 'Outfit Builder Studio'}
          </h1>
          <span className="subtle">
            {lang === 'ar'
              ? 'اضغط على أي خانة أو اسحب وأفلت قطعة من دولابك'
              : 'Tap any slot or drag & drop garments directly from your wardrobe'}
          </span>
        </div>
        <div className="row">
          <span className="badge badge-accent" style={{ fontSize: '0.88rem', padding: '7px 14px' }}>
            {currentEval.totalScore.toFixed(1)} / 10
          </span>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSlots({});
              setCompletions([]);
            }}
          >
            <RotateCcw size={14} />
            {tr.clearSlots}
          </button>
        </div>
      </div>

      <div className="form-grid-2">
        <div className="field">
          <label className="field-label">{lang === 'ar' ? 'المناسبة' : 'Occasion'}</label>
          <select
            className="select"
            value={occasion}
            onChange={(e) => setOccasion(e.target.value as OccasionId)}
          >
            {Object.entries(LABELS.occasion).map(([k, v]) => (
              <option key={k} value={k}>
                {lang === 'ar' ? v.ar : v.en}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label">{lang === 'ar' ? 'مدرسة الأناقة' : 'Style School'}</label>
          <select
            className="select"
            value={styleSchool}
            onChange={(e) => setStyleSchool(e.target.value as StyleSchoolId)}
          >
            {STYLE_SCHOOLS.map((st) => (
              <option key={st.id} value={st.id}>
                {lang === 'ar' ? st.labelAr : st.labelEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="builder-layout">
        <div className="col" style={{ gap: 14 }}>
          <div className="builder-slots">
            {OUTFIT_SLOTS.map((slotDef) => {
              const item = slots[slotDef.id] ? itemMap.get(slots[slotDef.id]!) : undefined;
              return (
                <div
                  key={slotDef.id}
                  className={`slot-card ${item ? 'filled' : ''} ${
                    activeSlot === slotDef.id ? 'selected' : ''
                  } ${dragOverSlot === slotDef.id ? 'drop-target' : ''}`}
                  onClick={() => setActiveSlot(slotDef.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverSlot(slotDef.id);
                  }}
                  onDragLeave={() => setDragOverSlot(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverSlot(null);
                    const id = e.dataTransfer.getData('text/plain');
                    const dragged = itemMap.get(id);
                    if (dragged) {
                      handleAssign(dragged.slot, dragged.id);
                      setActiveSlot(dragged.slot);
                    }
                  }}
                >
                  {item && (
                    <button
                      className="slot-remove"
                      onClick={(e) => handleClearSlot(slotDef.id, e)}
                      aria-label={tr.delete}
                    >
                      <X size={13} />
                    </button>
                  )}
                  <span className="subtle" style={{ fontWeight: 600 }}>
                    {lang === 'ar' ? slotDef.labelAr : slotDef.labelEn}
                    {slotDef.required ? ' *' : ''}
                  </span>
                  {item ? (
                    <img
                      src={item.useCutout ? item.cutoutImage : item.originalImage}
                      alt={item.name}
                    />
                  ) : (
                    <div
                      style={{
                        height: 82,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--text-muted)',
                        fontSize: '0.74rem',
                      }}
                    >
                      + {lang === 'ar' ? 'اختر قطعة' : 'Select'}
                    </div>
                  )}
                  <span
                    className="subtle"
                    style={{
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      fontSize: '0.7rem',
                    }}
                  >
                    {item ? (lang === 'ar' ? item.nameAr || item.name : item.nameEn || item.name) : ''}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="row-wrap">
            <button className="btn btn-primary" onClick={handleComplete}>
              <Wand2 size={16} />
              {tr.aiComplete}
            </button>
            <button className="btn btn-secondary" onClick={onGoAnalysis}>
              <Sparkles size={16} />
              {tr.aiAnalysis}
            </button>
            <button className="btn btn-secondary" onClick={handleOptimize}>
              <TrendingUp size={16} />
              {tr.aiOptimize}
            </button>
            <button
              className="btn btn-ghost"
              onClick={handleSave}
              disabled={Object.values(slots).filter(Boolean).length === 0}
            >
              <Heart size={16} />
              {tr.saveOutfit}
            </button>
          </div>

          {msg && <div className="notice notice-accent">{msg}</div>}

          {completions.length > 0 && (
            <div className="card col" style={{ gap: 12 }}>
              <h3 style={{ fontSize: '0.96rem' }}>
                {lang === 'ar'
                  ? 'أفضل 3 تنسيقات لإكمال إطلالتك مع الحفاظ على اختياراتك:'
                  : 'Top 3 ways to complete your chosen pieces:'}
              </h3>
              <div className="form-grid-3">
                {completions.map((c) => (
                  <button
                    key={c.id}
                    className="card card-interactive col"
                    style={{ padding: 10, gap: 8, textAlign: 'start' }}
                    onClick={() => {
                      setSlots(c.slots);
                      setCompletions([]);
                    }}
                  >
                    <div className="row-between">
                      <span className="badge badge-accent">
                        {c.evaluation.totalScore.toFixed(1)}/10
                      </span>
                      <span className="subtle">{lang === 'ar' ? 'تطبيق' : 'Apply'}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {Object.values(c.slots).map((id) => {
                        const it = id ? itemMap.get(id) : undefined;
                        if (!it) return null;
                        return (
                          <img
                            key={id}
                            src={it.useCutout ? it.cutoutImage : it.originalImage}
                            alt={it.name}
                            style={{ width: 42, height: 42, objectFit: 'contain', background: 'var(--garment-stage)', borderRadius: 6, padding: 2 }}
                          />
                        );
                      })}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="card col" style={{ gap: 12 }}>
          <div className="row-between">
            <h3 style={{ fontSize: '0.96rem' }}>
              {lang === 'ar'
                ? OUTFIT_SLOTS.find((s) => s.id === activeSlot)?.labelAr
                : OUTFIT_SLOTS.find((s) => s.id === activeSlot)?.labelEn}
            </h3>
            <span className="subtle">{slotCandidates.length} {tr.piecesCount}</span>
          </div>
          {slotCandidates.length === 0 ? (
            <p className="muted" style={{ padding: '20px 0', textAlign: 'center' }}>
              {lang === 'ar'
                ? 'لا توجد قطع في هذا القسم داخل دولابك حتى الآن.'
                : 'No pieces in this slot yet.'}
            </p>
          ) : (
            <div className="garment-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
              {slotCandidates.map((it) => (
                <GarmentCard
                  key={it.id}
                  item={it}
                  lang={lang}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', it.id);
                  }}
                  onClick={() => handleAssign(it.slot, it.id)}
                />
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
