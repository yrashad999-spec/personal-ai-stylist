import React, { useRef, useState } from 'react';
import { CATEGORIES, CATEGORY_MAP } from '../data/categories';
import { STUDIO_BACKDROP_MAP } from '../data/studio';
import {
  enhanceDraftWithGeminiVision,
  generateStudioProductPhoto,
  isAiVisionConnected,
} from '../engine/aiService';
import {
  AnalyzedDraft,
  analyzeImageOnDevice,
  extractColorsFromCutoutDataUrl,
  hammingDistanceHex,
  recomputeStudioCutout,
} from '../engine/imageAnalysis';
import { runNeuralBackgroundRemoval } from '../engine/neuralCutout';
import { LABELS, t } from '../i18n/translations';
import {
  AppAISettings,
  CategoryId,
  GarmentFabric,
  GarmentPattern,
  ItemSeason,
  Language,
  StudioBackdrop,
  WardrobeItem,
} from '../types';
import { StudioBackdropPicker } from './StudioBackdropPicker';
import { AlertTriangle, Camera, Check, Loader2, Sparkles, Trash2, Upload } from 'lucide-react';

interface DraftQueueItem extends AnalyzedDraft {
  tempId: string;
  duplicateOf?: WardrobeItem;
  useCutout: boolean;
  studioBusy?: boolean;
  studioNotice?: string;
  error?: string;
}

interface AddClothesScreenProps {
  lang: Language;
  userId: string;
  existingItems: WardrobeItem[];
  aiSettings: AppAISettings;
  serverAiConfigured: boolean;
  onUpdateAiSettings: (s: AppAISettings) => void;
  onSaveBatch: (newItems: WardrobeItem[]) => Promise<void>;
  onDoneNavigate: () => void;
}

export const AddClothesScreen: React.FC<AddClothesScreenProps> = ({
  lang,
  userId,
  existingItems,
  aiSettings,
  serverAiConfigured,
  onUpdateAiSettings,
  onSaveBatch,
  onDoneNavigate,
}) => {
  const tr = t(lang);
  const batchInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [queue, setQueue] = useState<DraftQueueItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, label: '' });
  const [dragOver, setDragOver] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const aiConnected = isAiVisionConnected(aiSettings, serverAiConfigured);
  const activeBackdrop: StudioBackdrop =
    aiSettings.studioBackdrop === 'original' ? 'white' : aiSettings.studioBackdrop || 'white';

  const processFiles = async (files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (arr.length === 0) {
      setErrorBanner(lang === 'ar' ? 'يُرجى اختيار صور صالحة (JPG / PNG / WebP).' : 'Please select valid image files.');
      return;
    }
    setErrorBanner(null);
    setProcessing(true);
    setProgress({ done: 0, total: arr.length, label: '' });

    const seenHashes: { hash: string; item: WardrobeItem }[] = existingItems.map((i) => ({
      hash: i.dHash,
      item: i,
    }));

    const newDrafts: DraftQueueItem[] = [];
    for (let idx = 0; idx < arr.length; idx++) {
      const file = arr[idx];
      try {
        // Fast initial analysis (hash + dimensions + fallback cutout)
        let draft = await analyzeImageOnDevice(file, false, 52);
        let duplicateOf: WardrobeItem | undefined;
        if (aiSettings.autoDetectDuplicates) {
          for (const prev of seenHashes) {
            if (hammingDistanceHex(draft.dHash, prev.hash) <= 8) {
              duplicateOf = prev.item;
              break;
            }
          }
        }

        // REAL deep-learning garment segmentation directly on the phone!
        if (aiSettings.autoRemoveBg && !duplicateOf) {
          try {
            const neural = await runNeuralBackgroundRemoval(draft.originalImage, (p) => {
              setProgress({
                done: idx,
                total: arr.length,
                label:
                  p.stage === 'downloading_model'
                    ? lang === 'ar'
                      ? `تحميل نموذج العزل الذكي (مرة واحدة فقط)... ${p.percent}%`
                      : `Downloading AI cutout model (one-time)... ${p.percent}%`
                    : lang === 'ar'
                    ? `عزل القطعة من الخلفية... ${p.percent}%`
                    : `Isolating garment... ${p.percent}%`,
              });
            });
            const colors = await extractColorsFromCutoutDataUrl(neural.cutoutImage);
            const meta = CATEGORY_MAP[draft.category];
            draft = {
              ...draft,
              cutoutImage: neural.cutoutImage,
              primaryColor: colors.primary,
              secondaryColors: colors.secondary,
              nameAr: `${colors.primary.nameAr} — ${meta.labelAr}`,
              nameEn: `${colors.primary.nameEn} ${meta.labelEn}`,
              aspectRatio: neural.bboxAspect,
              bgRemovedOk: true,
              neuralCutoutDone: true,
            };
          } catch {
            // If completely offline before first model download, fall back transparently to on-device isolator
            const fb = await analyzeImageOnDevice(file, true, 52);
            draft = {
              ...draft,
              cutoutImage: fb.cutoutImage,
              primaryColor: fb.primaryColor,
              secondaryColors: fb.secondaryColors,
              bgRemovedOk: fb.bgRemovedOk,
              neuralCutoutDone: false,
            };
          }
        }

        if (aiConnected && aiSettings.enableHighQualityAnalysis && !duplicateOf) {
          try {
            draft = await enhanceDraftWithGeminiVision(draft, aiSettings, serverAiConfigured, lang);
          } catch {
            // Gracefully keep on-device analysis
          }
        }
        if (aiConnected && aiSettings.autoAiStudio && !duplicateOf) {
          try {
            const studioImg = await generateStudioProductPhoto(
              draft.originalImage,
              activeBackdrop,
              aiSettings,
              serverAiConfigured
            );
            draft = { ...draft, cutoutImage: studioImg, bgRemovedOk: true, aiStudioEnhanced: true };
          } catch {
            // Keep neural cutout cleanly
          }
        }
        newDrafts.push({
          ...draft,
          tempId: `drf_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          duplicateOf,
          useCutout: aiSettings.autoRemoveBg,
        });
      } catch {
        setErrorBanner(
          lang === 'ar'
            ? `تعذّر معالجة الصورة ${file.name}. جرّب صورة أخرى.`
            : `Failed to process ${file.name}. Please try another photo.`
        );
      }
      setProgress({ done: idx + 1, total: arr.length, label: '' });
    }

    setQueue((prev) => [...newDrafts, ...prev]);
    setProcessing(false);
  };

  const updateDraft = (tempId: string, patch: Partial<DraftQueueItem>) => {
    setQueue((prev) => prev.map((q) => (q.tempId === tempId ? { ...q, ...patch } : q)));
  };

  const removeDraft = (tempId: string) => {
    setQueue((prev) => prev.filter((q) => q.tempId !== tempId));
  };

  const handleTuneDraftCutout = async (d: DraftQueueItem, sens: number) => {
    updateDraft(d.tempId, { cutoutSensitivity: sens, aiStudioEnhanced: false, useCutout: true });
    const res = await recomputeStudioCutout(d.originalImage, sens);
    updateDraft(d.tempId, {
      cutoutImage: res.cutoutImage,
      bgRemovedOk: res.bgRemovedOk,
      studioNotice: undefined,
    });
  };

  const handleAiStudioDraft = async (d: DraftQueueItem) => {
    updateDraft(d.tempId, { studioBusy: true, studioNotice: undefined });
    try {
      const studioImg = await generateStudioProductPhoto(
        d.originalImage,
        activeBackdrop,
        aiSettings,
        serverAiConfigured
      );
      updateDraft(d.tempId, {
        cutoutImage: studioImg,
        useCutout: true,
        bgRemovedOk: true,
        aiStudioEnhanced: true,
        studioBusy: false,
        studioNotice:
          lang === 'ar'
            ? 'تم إعادة تصوير القطعة كصورة استوديو احترافية!'
            : 'Re-photographed on clean studio backdrop!',
      });
    } catch (e: any) {
      updateDraft(d.tempId, {
        studioBusy: false,
        studioNotice:
          e?.message === 'NO_API_KEY'
            ? lang === 'ar'
              ? 'للتصوير الاحترافي التلقائي بالذكاء الاصطناعي (إزالة أي سرير أو يد أو كرمشة تمامًا)، أضف مفتاح Gemini API في الإعدادات. ويمكنك الآن تعديل مؤشر قوة العزل بالأسفل.'
              : 'For AI studio re-photography (removing hands, beds, creases), add a Gemini API key in Settings. Or adjust the cutout strength slider below.'
            : e?.message || 'Studio AI error',
      });
    }
  };

  const toWardrobeItem = (d: DraftQueueItem): WardrobeItem => {
    const meta = CATEGORY_MAP[d.category];
    return {
      id: `itm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId,
      name: lang === 'ar' ? d.nameAr : d.nameEn,
      nameAr: d.nameAr,
      nameEn: d.nameEn,
      category: d.category,
      slot: meta.slot,
      originalImage: d.originalImage,
      cutoutImage: d.cutoutImage,
      useCutout: d.useCutout,
      studioBackdrop: activeBackdrop,
      cutoutSensitivity: d.cutoutSensitivity,
      aiStudioEnhanced: d.aiStudioEnhanced,
      neuralCutoutDone: d.neuralCutoutDone,
      primaryColor: d.primaryColor,
      secondaryColors: d.secondaryColors,
      cut: d.cut,
      pattern: d.pattern,
      fabric: d.fabric,
      formality: d.formality,
      season: d.season,
      styles: d.styles.length ? d.styles : meta.preferredStyles.slice(0, 3),
      dHash: d.dHash,
      confidence: d.confidence,
      needsConfirmation: false,
      analysisSource: d.analysisSource,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  };

  const saveOne = async (d: DraftQueueItem) => {
    await onSaveBatch([toWardrobeItem(d)]);
    removeDraft(d.tempId);
  };

  const saveAll = async () => {
    const nonDup = queue.filter((q) => !q.duplicateOf);
    const list = nonDup.length > 0 ? nonDup : queue;
    if (list.length === 0) return;
    await onSaveBatch(list.map(toWardrobeItem));
    setQueue((prev) => prev.filter((q) => !list.some((x) => x.tempId === q.tempId)));
    if (list.length === queue.length) {
      onDoneNavigate();
    }
  };

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">
            {lang === 'ar' ? 'إضافة ملابس إلى دولابك' : 'Add Clothes to Your Wardrobe'}
          </h1>
          <span className="subtle">
            {aiConnected
              ? tr.geminiConnected
              : lang === 'ar'
              ? 'يعمل بالتحليل الذكي المحلي على الجهاز (إزالة خلفية + ألوان + كشف المكرر)'
              : 'Using on-device vision (background cutout + color extraction + duplicate detection)'}
          </span>
        </div>
        <span className={`badge ${aiConnected ? 'badge-ok' : 'badge-accent'}`}>
          <Sparkles size={12} />
          {aiConnected ? tr.geminiConnected : tr.onDeviceEngine}
        </span>
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <span className="field-label" style={{ fontSize: '0.84rem' }}>
          {lang === 'ar' ? 'اختر لون خلفية الاستوديو للقطع المعزولة:' : 'Studio backdrop for isolated garments:'}
        </span>
        <StudioBackdropPicker
          value={activeBackdrop}
          lang={lang}
          onChange={(studioBackdrop) => onUpdateAiSettings({ ...aiSettings, studioBackdrop })}
        />
      </div>

      <div
        className={`dropzone ${dragOver ? 'drag-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files) void processFiles(e.dataTransfer.files);
        }}
      >
        <Upload size={34} style={{ color: 'var(--accent)' }} />
        <div>
          <h3 style={{ fontSize: '1.08rem' }}>
            {lang === 'ar'
              ? 'ارفع صور ملابسك — سنعزلها لك على خلفية بيضاء أو بيج احترافية'
              : 'Upload your garments — isolated cleanly on seamless white or beige'}
          </h3>
          <p className="muted" style={{ marginTop: 4 }}>
            {lang === 'ar'
              ? 'يعزل التطبيق القطعة مع ظل استوديو ناعم، ويستخرج الألوان الأساسية، ويكشف المكرر تلقائيًا.'
              : 'Isolates each garment with soft studio shadow, extracts dominant colors, and flags duplicates.'}
          </p>
        </div>

        <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 6 }}>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => batchInputRef.current?.click()}
            disabled={processing}
          >
            <Upload size={18} />
            {tr.uploadBatch}
          </button>
          <button
            className="btn btn-secondary btn-lg"
            onClick={() => cameraInputRef.current?.click()}
            disabled={processing}
          >
            <Camera size={18} />
            {tr.takePhoto}
          </button>
        </div>

        <input
          ref={batchInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) void processFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            if (e.target.files) void processFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {processing && (
        <div className="notice notice-accent col" style={{ gap: 6 }}>
          <div className="row">
            <Loader2 size={18} className="spin" style={{ color: 'var(--accent)' }} />
            <strong>
              {progress.label || tr.processingImages} ({progress.done} / {progress.total})
            </strong>
          </div>
          <span className="subtle">
            {lang === 'ar'
              ? 'يعمل نموذج العزل الذكي داخل هاتفك فقط — لا تُرفع أي صورة لأي سيرفر.'
              : 'The AI cutout model runs strictly on your device — zero photos leave your phone.'}
          </span>
        </div>
      )}

      {errorBanner && <div className="notice notice-warn">{errorBanner}</div>}

      {queue.length > 0 && (
        <section className="col" style={{ gap: 14 }}>
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ fontSize: '1.15rem' }}>
                {tr.confirmPendingTitle} ({queue.length})
              </h2>
              <p className="subtle">{tr.confirmPendingDesc}</p>
            </div>
            <button className="btn btn-primary" onClick={saveAll}>
              <Check size={16} />
              {tr.confirmAll}
            </button>
          </div>

          <div className="col" style={{ gap: 12 }}>
            {queue.map((d) => (
              <div key={d.tempId} className="card col fade-up" style={{ gap: 12 }}>
                {d.duplicateOf && (
                  <div className="notice notice-warn row-between" style={{ flexWrap: 'wrap' }}>
                    <span className="row" style={{ gap: 6 }}>
                      <AlertTriangle size={15} />
                      {tr.duplicateWarning}: <strong>{d.duplicateOf.name}</strong>
                    </span>
                    <button className="btn btn-danger btn-sm" onClick={() => removeDraft(d.tempId)}>
                      {tr.skipDuplicate}
                    </button>
                  </div>
                )}

                <div className="form-grid-2" style={{ alignItems: 'center' }}>
                  <div className="col" style={{ gap: 8 }}>
                    <div
                      className="garment-media"
                      style={{
                        aspectRatio: '4 / 4',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--studio-border)',
                        background: d.useCutout && !d.aiStudioEnhanced ? STUDIO_BACKDROP_MAP[activeBackdrop].hex : undefined,
                      }}
                    >
                      <img
                        src={d.useCutout ? d.cutoutImage : d.originalImage}
                        alt={d.nameEn}
                        style={d.aiStudioEnhanced ? { filter: 'none' } : undefined}
                      />
                      <span
                        className="garment-color-dot"
                        style={{ background: d.primaryColor.hex }}
                      />
                    </div>
                    <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                      <div className="season-seg">
                        <button
                          className={d.useCutout ? 'active' : ''}
                          onClick={() => updateDraft(d.tempId, { useCutout: true })}
                        >
                          {lang === 'ar' ? 'استوديو معزول' : 'Studio'}
                        </button>
                        <button
                          className={!d.useCutout ? 'active' : ''}
                          onClick={() => updateDraft(d.tempId, { useCutout: false })}
                        >
                          {tr.originalImg}
                        </button>
                      </div>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => void handleAiStudioDraft(d)}
                        disabled={d.studioBusy}
                      >
                        {d.studioBusy ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}
                        {lang === 'ar' ? 'تصوير استوديو AI' : 'AI Studio'}
                      </button>
                    </div>

                    {d.useCutout && !d.aiStudioEnhanced && !d.neuralCutoutDone && (
                      <div className="field">
                        <div className="row-between">
                          <label className="subtle">
                            {lang === 'ar' ? 'قوة عزل الخلفية' : 'Cutout Strength'}
                          </label>
                          <span className="subtle">{d.cutoutSensitivity}%</span>
                        </div>
                        <input
                          type="range"
                          min={15}
                          max={90}
                          value={d.cutoutSensitivity}
                          onChange={(e) => void handleTuneDraftCutout(d, Number(e.target.value))}
                          style={{ accentColor: 'var(--accent)' }}
                        />
                      </div>
                    )}

                    {d.studioNotice && <div className="notice notice-accent">{d.studioNotice}</div>}
                    <span className="subtle">
                      {d.aiStudioEnhanced
                        ? lang === 'ar'
                          ? 'صورة استوديو معاد تصويرها بالذكاء الاصطناعي'
                          : 'AI Studio re-photographed'
                        : d.neuralCutoutDone
                        ? lang === 'ar'
                          ? 'تم العزل الذكي بالـ AI ووضع القطعة على استوديو نقي بنجاح'
                          : 'Isolated cleanly on studio backdrop with AI'
                        : d.bgRemovedOk
                        ? lang === 'ar'
                          ? 'تم عزل الخلفية محليًا على الاستوديو'
                          : 'Isolated on studio backdrop'
                        : lang === 'ar'
                        ? 'الخلفية مزدحمة — حرّك مؤشر قوة العزل أو جرّب تصوير استوديو AI'
                        : 'Busy background — tune cutout slider or try AI Studio'}
                    </span>
                  </div>

                  <div className="col" style={{ gap: 10 }}>
                    <div className="field">
                      <label className="field-label">{lang === 'ar' ? 'التصنيف (يُرجى التأكيد)' : 'Category (confirm)'}</label>
                      <select
                        className="select"
                        value={d.category}
                        onChange={(e) => {
                          const cat = e.target.value as CategoryId;
                          const meta = CATEGORY_MAP[cat];
                          updateDraft(d.tempId, {
                            category: cat,
                            season: meta.defaultSeason,
                            formality: meta.defaultFormality,
                            fabric: meta.defaultFabric,
                            nameAr: `${d.primaryColor.nameAr} — ${meta.labelAr}`,
                            nameEn: `${d.primaryColor.nameEn} ${meta.labelEn}`,
                          });
                        }}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {lang === 'ar' ? c.labelAr : c.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-grid-2">
                      <div className="field">
                        <label className="field-label">{tr.seasonLabel}</label>
                        <select
                          className="select"
                          value={d.season}
                          onChange={(e) => updateDraft(d.tempId, { season: e.target.value as ItemSeason })}
                        >
                          <option value="winter">{tr.seasonWinter}</option>
                          <option value="summer">{tr.seasonSummer}</option>
                          <option value="all">{tr.seasonAllFull}</option>
                        </select>
                      </div>
                      <div className="field">
                        <label className="field-label">{tr.fabricLabel}</label>
                        <select
                          className="select"
                          value={d.fabric}
                          onChange={(e) => updateDraft(d.tempId, { fabric: e.target.value as GarmentFabric })}
                        >
                          {Object.entries(LABELS.fabric).map(([k, v]) => (
                            <option key={k} value={k}>
                              {lang === 'ar' ? v.ar : v.en}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="row-between">
                      <div className="row" style={{ gap: 6 }}>
                        <span className="swatch swatch-lg" style={{ background: d.primaryColor.hex }} />
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                            {lang === 'ar' ? d.primaryColor.nameAr : d.primaryColor.nameEn}
                          </div>
                          <div className="subtle">
                            {LABELS.pattern[d.pattern as GarmentPattern]?.[lang]} · {tr.formalityLabel}: {d.formality}/5
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="row-between" style={{ marginTop: 4 }}>
                      <button className="btn btn-danger btn-sm" onClick={() => removeDraft(d.tempId)}>
                        <Trash2 size={14} />
                        {tr.delete}
                      </button>
                      <button className="btn btn-primary btn-sm" onClick={() => saveOne(d)}>
                        <Check size={14} />
                        {d.duplicateOf ? tr.keepAnyway : tr.confirmAndSave}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
