import React, { useRef, useState } from 'react';
import { CATEGORIES, CATEGORY_MAP } from '../data/categories';
import { enhanceDraftWithGeminiVision, isAiVisionConnected } from '../engine/aiService';
import { AnalyzedDraft, analyzeImageOnDevice, hammingDistanceHex } from '../engine/imageAnalysis';
import { LABELS, t } from '../i18n/translations';
import {
  AppAISettings,
  CategoryId,
  GarmentFabric,
  GarmentPattern,
  ItemSeason,
  Language,
  WardrobeItem,
} from '../types';
import { AlertTriangle, Camera, Check, Loader2, Sparkles, Trash2, Upload } from 'lucide-react';

interface DraftQueueItem extends AnalyzedDraft {
  tempId: string;
  duplicateOf?: WardrobeItem;
  useCutout: boolean;
  error?: string;
}

interface AddClothesScreenProps {
  lang: Language;
  userId: string;
  existingItems: WardrobeItem[];
  aiSettings: AppAISettings;
  serverAiConfigured: boolean;
  onSaveBatch: (newItems: WardrobeItem[]) => Promise<void>;
  onDoneNavigate: () => void;
}

export const AddClothesScreen: React.FC<AddClothesScreenProps> = ({
  lang,
  userId,
  existingItems,
  aiSettings,
  serverAiConfigured,
  onSaveBatch,
  onDoneNavigate,
}) => {
  const tr = t(lang);
  const batchInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [queue, setQueue] = useState<DraftQueueItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [dragOver, setDragOver] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const aiConnected = isAiVisionConnected(aiSettings, serverAiConfigured);

  const processFiles = async (files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (arr.length === 0) {
      setErrorBanner(lang === 'ar' ? 'يُرجى اختيار صور صالحة (JPG / PNG / WebP).' : 'Please select valid image files.');
      return;
    }
    setErrorBanner(null);
    setProcessing(true);
    setProgress({ done: 0, total: arr.length });

    const seenHashes: { hash: string; item: WardrobeItem }[] = existingItems.map((i) => ({
      hash: i.dHash,
      item: i,
    }));

    const newDrafts: DraftQueueItem[] = [];
    for (let idx = 0; idx < arr.length; idx++) {
      const file = arr[idx];
      try {
        let draft = await analyzeImageOnDevice(file, aiSettings.autoRemoveBg);
        let duplicateOf: WardrobeItem | undefined;
        if (aiSettings.autoDetectDuplicates) {
          for (const prev of seenHashes) {
            if (hammingDistanceHex(draft.dHash, prev.hash) <= 8) {
              duplicateOf = prev.item;
              break;
            }
          }
        }
        if (aiConnected && aiSettings.enableHighQualityAnalysis && !duplicateOf) {
          try {
            draft = await enhanceDraftWithGeminiVision(draft, aiSettings, serverAiConfigured, lang);
          } catch {
            // Gracefully keep on-device analysis and remain transparent
          }
        }
        newDrafts.push({
          ...draft,
          tempId: `drf_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          duplicateOf,
          useCutout: aiSettings.autoRemoveBg,
        });
      } catch (e) {
        setErrorBanner(
          lang === 'ar'
            ? `تعذّر معالجة الصورة ${file.name}. جرّب صورة أخرى.`
            : `Failed to process ${file.name}. Please try another photo.`
        );
      }
      setProgress({ done: idx + 1, total: arr.length });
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
              ? 'ارفع صور ملابسك دفعة واحدة أو صوّرها بالكاميرا'
              : 'Batch-upload your garments or capture directly with camera'}
          </h3>
          <p className="muted" style={{ marginTop: 4 }}>
            {lang === 'ar'
              ? 'سيقوم التطبيق بإزالة الخلفية، واستخراج الألوان الأساسية والثانوية، وكشف المكرر تلقائيًا.'
              : 'Automatically removes backgrounds, extracts dominant colors, and flags duplicate photos.'}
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
        <div className="notice notice-accent row">
          <Loader2 size={18} className="spin" style={{ color: 'var(--accent)' }} />
          <span>
            {tr.processingImages} ({progress.done} / {progress.total})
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
                        aspectRatio: '4 / 3',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <img src={d.useCutout ? d.cutoutImage : d.originalImage} alt={d.nameEn} />
                      <span
                        className="garment-color-dot"
                        style={{ background: d.primaryColor.hex }}
                      />
                    </div>
                    <div className="row-between">
                      <div className="season-seg">
                        <button
                          className={d.useCutout ? 'active' : ''}
                          onClick={() => updateDraft(d.tempId, { useCutout: true })}
                        >
                          {tr.cutoutImg}
                        </button>
                        <button
                          className={!d.useCutout ? 'active' : ''}
                          onClick={() => updateDraft(d.tempId, { useCutout: false })}
                        >
                          {tr.originalImg}
                        </button>
                      </div>
                      <span className="badge">
                        {d.analysisSource === 'on-device' ? tr.onDeviceEngine : 'Gemini Vision'} ·{' '}
                        {Math.round(d.confidence * 100)}%
                      </span>
                    </div>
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
