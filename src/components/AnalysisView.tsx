import React, { useMemo, useState } from 'react';
import { fetchGeminiStylistCritique, isAiVisionConnected } from '../engine/aiService';
import { aiOptimizeOutfit } from '../engine/optimizer';
import { evaluateOutfit } from '../engine/scorer';
import { t } from '../i18n/translations';
import {
  AppAISettings,
  Language,
  OccasionId,
  OptimizationResult,
  OutfitSlotsMap,
  Season,
  StyleSchoolId,
  UserProfile,
  WardrobeItem,
} from '../types';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, Sparkles, TrendingUp } from 'lucide-react';

interface AnalysisViewProps {
  lang: Language;
  season: Season;
  profile: UserProfile;
  items: WardrobeItem[];
  itemMap: Map<string, WardrobeItem>;
  slots: OutfitSlotsMap;
  occasion: OccasionId;
  styleSchool: StyleSchoolId;
  optimization: OptimizationResult | null;
  setOptimization: (r: OptimizationResult | null) => void;
  onApplySlots: (s: OutfitSlotsMap) => void;
  aiSettings: AppAISettings;
  serverAiConfigured: boolean;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  lang,
  season,
  profile,
  items,
  itemMap,
  slots,
  occasion,
  styleSchool,
  optimization,
  setOptimization,
  onApplySlots,
  aiSettings,
  serverAiConfigured,
}) => {
  const tr = t(lang);
  const [geminiCritique, setGeminiCritique] = useState<string | null>(null);
  const [critiqueLoading, setCritiqueLoading] = useState(false);
  const [critiqueError, setCritiqueError] = useState<string | null>(null);

  const evaluation = useMemo(
    () => evaluateOutfit(slots, itemMap, { season, occasion, style: styleSchool, profile }),
    [slots, itemMap, season, occasion, styleSchool, profile]
  );

  const usedItems = useMemo(
    () =>
      Object.values(slots)
        .map((id) => (id ? itemMap.get(id) : undefined))
        .filter((x): x is WardrobeItem => Boolean(x)),
    [slots, itemMap]
  );

  const aiConnected = isAiVisionConnected(aiSettings, serverAiConfigured);

  const handleOptimize = () => {
    const res = aiOptimizeOutfit(slots, items, {
      season,
      occasion,
      style: styleSchool,
      profile,
    });
    setOptimization(res);
  };

  const handleAskGemini = async () => {
    setCritiqueError(null);
    setCritiqueLoading(true);
    try {
      const txt = await fetchGeminiStylistCritique(
        usedItems,
        evaluation.totalScore,
        lang,
        aiSettings,
        serverAiConfigured
      );
      setGeminiCritique(txt);
    } catch (e: any) {
      setCritiqueError(
        e?.message === 'NO_API_KEY'
          ? lang === 'ar'
            ? 'أضف مفتاح Gemini API في الإعدادات للحصول على نقد أسلوبي معمق.'
            : 'Add a Gemini API key in Settings for extended AI stylist critique.'
          : e?.message || 'API error'
      );
    }
    setCritiqueLoading(false);
  };

  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="col" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">
            {lang === 'ar' ? 'تحليل وتحسين الإطلالة' : 'Outfit Analysis & Optimization'}
          </h1>
          <span className="subtle">
            {lang === 'ar'
              ? 'تقييم دقيق وفق 6 معايير عالمية موزونة بدقة'
              : 'Precision scoring across 6 weighted global menswear criteria'}
          </span>
        </div>
        {usedItems.length > 0 && (
          <button className="btn btn-primary" onClick={handleOptimize}>
            <TrendingUp size={16} />
            {tr.aiOptimize}
          </button>
        )}
      </div>

      {usedItems.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <Sparkles size={28} style={{ color: 'var(--accent)', margin: '0 auto 10px' }} />
          <p className="muted">
            {lang === 'ar'
              ? 'اختر طقمًا من شاشة "تكوين طقم" أو "الإطلالات" لتحليله وتحسينه.'
              : 'Select an outfit from Outfit Builder or AI Outfits to analyze and optimize it.'}
          </p>
        </div>
      ) : (
        <>
          <div className="card col" style={{ gap: 16 }}>
            <div className="row" style={{ gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="score-ring">
                <strong>{evaluation.totalScore.toFixed(1)}</strong>
                <span className="subtle">/ 10</span>
              </div>
              <div className="col" style={{ flex: 1, minWidth: 220, gap: 6 }}>
                <span className="badge badge-accent" style={{ alignSelf: 'flex-start' }}>
                  {lang === 'ar' ? evaluation.harmonyLabelAr : evaluation.harmonyLabelEn}
                </span>
                <h2 style={{ fontSize: '1.1rem' }}>
                  {lang === 'ar' ? evaluation.summaryAr : evaluation.summaryEn}
                </h2>
                <div className="row" style={{ gap: 6, marginTop: 4 }}>
                  <span className="subtle">60-30-10:</span>
                  <span className="swatch swatch-lg" style={{ background: evaluation.ratio603010.dominant }} />
                  <span className="swatch" style={{ background: evaluation.ratio603010.secondary, width: 20, height: 20 }} />
                  <span className="swatch" style={{ background: evaluation.ratio603010.accent, width: 14, height: 14 }} />
                </div>
              </div>
            </div>

            {evaluation.personalWeightRedistributed && (
              <div className="notice notice-accent">{tr.redistributedNote}</div>
            )}

            <div className="col" style={{ gap: 12 }}>
              {evaluation.criteria.map((c) => (
                <div key={c.id} style={{ opacity: c.active ? 1 : 0.48 }}>
                  <div className="row-between">
                    <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                      {lang === 'ar' ? c.labelAr : c.labelEn}{' '}
                      <span className="subtle">({c.effectiveWeight}%)</span>
                    </span>
                    <strong style={{ fontSize: '0.86rem', color: 'var(--accent)' }}>
                      {c.active ? `${c.score.toFixed(1)} / 10` : '—'}
                    </strong>
                  </div>
                  <div className="criteria-bar-track">
                    <div
                      className="criteria-bar-fill"
                      style={{ width: `${c.active ? c.score * 10 : 0}%` }}
                    />
                  </div>
                  <span className="subtle">{lang === 'ar' ? c.noteAr : c.noteEn}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="compare-grid">
            <div className="card col" style={{ gap: 10 }}>
              <h3 className="row" style={{ color: 'var(--ok)', fontSize: '0.96rem' }}>
                <CheckCircle2 size={17} />
                {tr.strengths}
              </h3>
              {(lang === 'ar' ? evaluation.strengthsAr : evaluation.strengthsEn).length === 0 ? (
                <span className="subtle">—</span>
              ) : (
                (lang === 'ar' ? evaluation.strengthsAr : evaluation.strengthsEn).map((s, i) => (
                  <p key={i} className="muted" style={{ fontSize: '0.84rem' }}>• {s}</p>
                ))
              )}
            </div>
            <div className="card col" style={{ gap: 10 }}>
              <h3 className="row" style={{ color: 'var(--warn)', fontSize: '0.96rem' }}>
                <AlertCircle size={17} />
                {tr.weaknesses}
              </h3>
              {(lang === 'ar' ? evaluation.weaknessesAr : evaluation.weaknessesEn).length === 0 ? (
                <span className="subtle">
                  {lang === 'ar' ? 'لا توجد نقاط ضعف بارزة.' : 'No significant weaknesses detected.'}
                </span>
              ) : (
                (lang === 'ar' ? evaluation.weaknessesAr : evaluation.weaknessesEn).map((w, i) => (
                  <p key={i} className="muted" style={{ fontSize: '0.84rem' }}>• {w}</p>
                ))
              )}
            </div>
          </div>

          {optimization && (
            <section className="card col fade-up" style={{ gap: 14, borderColor: 'var(--accent)' }}>
              <div className="row-between" style={{ flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ fontSize: '1.1rem' }}>
                    {lang === 'ar' ? 'توصيات تحسين الإطلالة (قبل / بعد)' : 'Optimization Results (Before / After)'}
                  </h2>
                  <p className="muted" style={{ marginTop: 4 }}>
                    {lang === 'ar' ? optimization.explanationAr : optimization.explanationEn}
                  </p>
                </div>
                <div className="row">
                  <span className="badge">{optimization.beforeEval.totalScore.toFixed(1)}</span>
                  <Arrow size={15} />
                  <span className="badge badge-ok">{optimization.afterEval.totalScore.toFixed(1)} / 10</span>
                </div>
              </div>

              <div className="compare-grid">
                <div className="col" style={{ gap: 8 }}>
                  <span className="field-label">{tr.before} ({optimization.beforeEval.totalScore.toFixed(1)})</span>
                  <div className="row-wrap">
                    {Object.values(optimization.beforeSlots).map((id) => {
                      const it = id ? itemMap.get(id) : undefined;
                      if (!it) return null;
                      return (
                        <img
                          key={id}
                          src={it.useCutout ? it.cutoutImage : it.originalImage}
                          alt={it.name}
                          style={{
                            width: 68,
                            height: 78,
                            objectFit: 'contain',
                            background: 'var(--garment-stage)',
                            borderRadius: 10,
                            padding: 4,
                            border: '1px solid var(--border)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
                <div className="col" style={{ gap: 8 }}>
                  <span className="field-label" style={{ color: 'var(--ok)' }}>
                    {tr.after} ({optimization.afterEval.totalScore.toFixed(1)})
                  </span>
                  <div className="row-wrap">
                    {Object.values(optimization.afterSlots).map((id) => {
                      const it = id ? itemMap.get(id) : undefined;
                      if (!it) return null;
                      return (
                        <img
                          key={id}
                          src={it.useCutout ? it.cutoutImage : it.originalImage}
                          alt={it.name}
                          style={{
                            width: 68,
                            height: 78,
                            objectFit: 'contain',
                            background: 'var(--garment-stage)',
                            borderRadius: 10,
                            padding: 4,
                            border: '1px solid var(--ok)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {optimization.swaps.length > 0 && (
                <div className="col" style={{ gap: 8 }}>
                  {optimization.swaps.map((sw, idx) => {
                    const toIt = itemMap.get(sw.toItemId);
                    return (
                      <div key={idx} className="notice row-between" style={{ flexWrap: 'wrap' }}>
                        <span className="row" style={{ gap: 10 }}>
                          {toIt && (
                            <img
                              src={toIt.useCutout ? toIt.cutoutImage : toIt.originalImage}
                              alt={toIt.name}
                              style={{ width: 38, height: 38, objectFit: 'contain', borderRadius: 6 }}
                            />
                          )}
                          <span>{lang === 'ar' ? sw.reasonAr : sw.reasonEn}</span>
                        </span>
                        <span className="badge badge-ok">+{sw.scoreDelta.toFixed(1)}</span>
                      </div>
                    );
                  })}
                  <button
                    className="btn btn-primary"
                    onClick={() => onApplySlots(optimization.afterSlots)}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    {lang === 'ar' ? 'تطبيق الطقم المحسّن' : 'Apply Optimized Look'}
                  </button>
                </div>
              )}
            </section>
          )}

          {aiConnected && (
            <section className="card col" style={{ gap: 10 }}>
              <div className="row-between">
                <h3 style={{ fontSize: '0.96rem' }}>
                  {lang === 'ar' ? 'رأي الستايلست المتقدم (Gemini AI)' : 'Extended Stylist Critique (Gemini AI)'}
                </h3>
                <button className="btn btn-secondary btn-sm" onClick={handleAskGemini} disabled={critiqueLoading}>
                  {critiqueLoading ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                  {lang === 'ar' ? 'اطلب نقدًا معمّقًا' : 'Get Critique'}
                </button>
              </div>
              {critiqueError && <div className="notice notice-warn">{critiqueError}</div>}
              {geminiCritique && (
                <p className="muted" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                  {geminiCritique}
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
