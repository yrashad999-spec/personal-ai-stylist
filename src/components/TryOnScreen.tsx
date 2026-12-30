import React, { useRef, useState } from 'react';
import { generateVirtualTryOn, isAiVisionConnected } from '../engine/aiService';
import { fileToDataUrl, resizeImageDataUrl } from '../engine/imageAnalysis';
import { t } from '../i18n/translations';
import {
  AppAISettings,
  Language,
  OccasionId,
  OutfitSlotsMap,
  ScreenId,
  Season,
  StyleSchoolId,
  UserProfile,
  WardrobeItem,
} from '../types';
import { AlertTriangle, Camera, Loader2, Settings, Sparkles, UserCheck } from 'lucide-react';

interface TryOnScreenProps {
  lang: Language;
  season: Season;
  profile: UserProfile;
  itemMap: Map<string, WardrobeItem>;
  slots: OutfitSlotsMap;
  occasion: OccasionId;
  styleSchool: StyleSchoolId;
  aiSettings: AppAISettings;
  serverAiConfigured: boolean;
  onUpdateProfile: (p: UserProfile) => void;
  onNavigate: (s: ScreenId) => void;
}

export const TryOnScreen: React.FC<TryOnScreenProps> = ({
  lang,
  season,
  profile,
  itemMap,
  slots,
  occasion,
  styleSchool,
  aiSettings,
  serverAiConfigured,
  onUpdateProfile,
  onNavigate,
}) => {
  const tr = t(lang);
  const photoRef = useRef<HTMLInputElement>(null);
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [aiResultUrl, setAiResultUrl] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const aiConnected = isAiVisionConnected(aiSettings, serverAiConfigured);
  const activePhoto = profile.tryOnPhotos[selectedPhotoIdx] || profile.tryOnPhotos[0] || profile.avatar;
  const outfitItems = Object.values(slots)
    .map((id) => (id ? itemMap.get(id) : undefined))
    .filter((x): x is WardrobeItem => Boolean(x));

  const handleAddPhoto = async (file?: File) => {
    if (!file) return;
    const raw = await fileToDataUrl(file);
    const { dataUrl } = await resizeImageDataUrl(raw, 960);
    onUpdateProfile({
      ...profile,
      tryOnPhotos: [dataUrl, ...profile.tryOnPhotos].slice(0, 6),
    });
    setSelectedPhotoIdx(0);
    setAiResultUrl(null);
  };

  const handleGenerate = async () => {
    if (!activePhoto || outfitItems.length === 0) return;
    setError(null);
    setLoading(true);
    try {
      const res = await generateVirtualTryOn(
        activePhoto,
        outfitItems,
        { style: styleSchool, occasion, season },
        aiSettings,
        serverAiConfigured
      );
      setAiResultUrl(res.imageDataUrl);
      setAiNote(res.note);
    } catch (e: any) {
      setError(
        e?.message === 'NO_API_KEY'
          ? lang === 'ar'
            ? 'للتوليد الفعلي بالذكاء الاصطناعي يجب إضافة مفتاح Gemini API في الإعدادات. أدناه معاينة تنسيق جانبية حقيقية لملابسك بجانب صورتك.'
            : 'Real AI image rendering requires a Gemini API key in Settings. Below is a side-by-side styling preview with your real garments.'
          : e?.message || 'Try-On failed'
      );
    }
    setLoading(false);
  };

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">
            {lang === 'ar' ? 'التجربة الافتراضية' : 'Virtual Try-On'}
          </h1>
          <span className="subtle">
            {lang === 'ar'
              ? 'تبقى صورك الشخصية خاصة تمامًا على هاتفك'
              : 'Your personal photos stay strictly private on your device'}
          </span>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => photoRef.current?.click()}>
          <Camera size={14} />
          {lang === 'ar' ? 'إضافة صورة شخصية' : 'Add Personal Photo'}
        </button>
        <input
          ref={photoRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void handleAddPhoto(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>

      <div className="notice notice-warn">
        <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>{tr.tryOnDisclaimer}</span>
      </div>

      {!aiConnected && (
        <div className="notice notice-accent row-between" style={{ flexWrap: 'wrap' }}>
          <span>
            {lang === 'ar'
              ? 'توليد صورة واقعية لك بالملابس يتطلب ربط خدمة توليد الصور (Gemini API Key). حاليًا يمكنك معاينة لوحة التنسيق بجانب صورتك.'
              : 'Photorealistic AI garment-on-person rendering requires an external Gemini API key. Until then, view a real side-by-side lookbook preview.'}
          </span>
          <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('settings')}>
            <Settings size={13} />
            {tr.navSettings}
          </button>
        </div>
      )}

      {profile.tryOnPhotos.length > 1 && (
        <div className="row-wrap">
          {profile.tryOnPhotos.map((p, i) => (
            <button
              key={i}
              onClick={() => {
                setSelectedPhotoIdx(i);
                setAiResultUrl(null);
              }}
              style={{
                width: 58,
                height: 72,
                borderRadius: 10,
                overflow: 'hidden',
                border: selectedPhotoIdx === i ? '2px solid var(--accent)' : '1px solid var(--border)',
              }}
            >
              <img src={p} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </button>
          ))}
        </div>
      )}

      <div className="tryon-stage">
        {!activePhoto ? (
          <div className="col" style={{ alignItems: 'center', textAlign: 'center', maxWidth: 380 }}>
            <UserCheck size={34} style={{ color: 'var(--accent)' }} />
            <h3>
              {lang === 'ar'
                ? 'أضف صورتك الشخصية الاختيارية لتجربة الطقم'
                : 'Add an optional personal photo to preview your outfit'}
            </h3>
            <p className="muted">
              {lang === 'ar'
                ? 'يمكنك تخطي هذه الخطوة واستخدام باقي التطبيق بشكل طبيعي.'
                : 'You can skip this feature and use the entire app normally.'}
            </p>
            <button className="btn btn-primary" onClick={() => photoRef.current?.click()}>
              <Camera size={16} />
              {lang === 'ar' ? 'اختر صورة' : 'Upload Photo'}
            </button>
          </div>
        ) : aiResultUrl ? (
          <div className="col" style={{ alignItems: 'center', width: '100%' }}>
            <span className="badge badge-ok">
              {lang === 'ar' ? 'تصوّر تقريبي بالذكاء الاصطناعي' : 'AI Virtual Try-On Render'}
            </span>
            <img src={aiResultUrl} alt="Virtual Try-On" className="tryon-person-img" style={{ maxHeight: 520, objectFit: 'contain' }} />
            {aiNote && <p className="subtle">{aiNote}</p>}
            <button className="btn btn-secondary btn-sm" onClick={() => setAiResultUrl(null)}>
              {lang === 'ar' ? 'العودة للمعاينة' : 'Back to Preview'}
            </button>
          </div>
        ) : (
          <div className="tryon-preview-composite">
            <img src={activePhoto} alt="User portrait" className="tryon-person-img" />
            <div className="col" style={{ gap: 10 }}>
              <span className="badge" style={{ alignSelf: 'flex-start' }}>
                {lang === 'ar' ? 'معاينة تنسيق جانبية (ليست صورة مولّدة)' : 'Side-by-side styling preview (not AI render)'}
              </span>
              {outfitItems.length === 0 ? (
                <p className="muted">
                  {lang === 'ar' ? 'اختر طقمًا من شاشة التكوين أو الإطلالات.' : 'Select an outfit from Builder or AI Outfits.'}
                </p>
              ) : (
                <div className="garment-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                  {outfitItems.map((it) => (
                    <div
                      key={it.id}
                      style={{
                        background: 'var(--surface)',
                        borderRadius: 10,
                        padding: 8,
                        border: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: 98,
                      }}
                    >
                      <img
                        src={it.useCutout ? it.cutoutImage : it.originalImage}
                        alt={it.name}
                        style={{ maxHeight: '100%', objectFit: 'contain' }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {error && <div className="notice notice-warn">{error}</div>}

      {activePhoto && outfitItems.length > 0 && (
        <div className="row-wrap">
          <button className="btn btn-primary" onClick={handleGenerate} disabled={loading}>
            {loading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
            {lang === 'ar' ? 'توليد التجربة الافتراضية بالذكاء الاصطناعي' : 'Generate AI Virtual Try-On'}
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigate('builder')}>
            {lang === 'ar' ? 'تعديل الطقم' : 'Adjust Outfit'}
          </button>
        </div>
      )}
    </div>
  );
};
