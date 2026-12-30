import React, { useRef, useState } from 'react';
import { MENSWEAR_COLORS } from '../data/colors';
import { STYLE_SCHOOLS } from '../data/styles';
import { fileToDataUrl, resizeImageDataUrl } from '../engine/imageAnalysis';
import { LABELS, t } from '../i18n/translations';
import {
  BodyShape,
  Language,
  SkinTone,
  SkinUndertone,
  StyleSchoolId,
  UserProfile,
} from '../types';
import { Camera, Check, ShieldCheck, Trash2 } from 'lucide-react';

interface ProfileScreenProps {
  lang: Language;
  profile: UserProfile;
  onSaveProfile: (p: UserProfile) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ lang, profile, onSaveProfile }) => {
  const tr = t(lang);
  const avatarInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(profile.name);
  const [heightCm, setHeightCm] = useState(profile.measurements.heightCm?.toString() || '');
  const [weightKg, setWeightKg] = useState(profile.measurements.weightKg?.toString() || '');
  const [shoulderCm, setShoulderCm] = useState(profile.measurements.shoulderCm?.toString() || '');
  const [chestCm, setChestCm] = useState(profile.measurements.chestCm?.toString() || '');
  const [waistCm, setWaistCm] = useState(profile.measurements.waistCm?.toString() || '');
  const [inseamCm, setInseamCm] = useState(profile.measurements.inseamCm?.toString() || '');
  const [shirtSize, setShirtSize] = useState(profile.measurements.shirtSize || '');
  const [jacketSize, setJacketSize] = useState(profile.measurements.jacketSize || '');
  const [shoeSize, setShoeSize] = useState(profile.measurements.shoeSize || '');
  const [bodyShape, setBodyShape] = useState<BodyShape | ''>(profile.bodyShape || '');
  const [skinTone, setSkinTone] = useState<SkinTone | ''>(profile.skinTone || '');
  const [skinUndertone, setSkinUndertone] = useState<SkinUndertone | ''>(profile.skinUndertone || '');
  const [preferredStyles, setPreferredStyles] = useState<StyleSchoolId[]>(profile.preferredStyles);
  const [preferredColors, setPreferredColors] = useState<string[]>(profile.preferredColors);
  const [avatar, setAvatar] = useState<string | undefined>(profile.avatar);
  const [savedFlag, setSavedFlag] = useState(false);

  const handleAvatar = async (file?: File) => {
    if (!file) return;
    const raw = await fileToDataUrl(file);
    const { dataUrl } = await resizeImageDataUrl(raw, 640);
    setAvatar(dataUrl);
  };

  const toggleStyle = (s: StyleSchoolId) => {
    setPreferredStyles((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const toggleColor = (hex: string) => {
    setPreferredColors((prev) => (prev.includes(hex) ? prev.filter((x) => x !== hex) : [...prev, hex]));
  };

  const handleSave = () => {
    onSaveProfile({
      ...profile,
      name: name.trim() || profile.name,
      avatar,
      bodyShape: bodyShape || undefined,
      skinTone: skinTone || undefined,
      skinUndertone: skinUndertone || undefined,
      preferredStyles,
      preferredColors,
      measurements: {
        heightCm: heightCm ? Number(heightCm) : undefined,
        weightKg: weightKg ? Number(weightKg) : undefined,
        shoulderCm: shoulderCm ? Number(shoulderCm) : undefined,
        chestCm: chestCm ? Number(chestCm) : undefined,
        waistCm: waistCm ? Number(waistCm) : undefined,
        inseamCm: inseamCm ? Number(inseamCm) : undefined,
        shirtSize: shirtSize || undefined,
        jacketSize: jacketSize || undefined,
        shoeSize: shoeSize || undefined,
      },
      updatedAt: Date.now(),
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2200);
  };

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title display-serif">
            {lang === 'ar' ? 'الملف الشخصي والقياسات' : 'Personal Profile'}
          </h1>
          <span className="subtle">{tr.skipOptional}</span>
        </div>
        <button className="btn btn-primary" onClick={handleSave}>
          <Check size={16} />
          {savedFlag ? (lang === 'ar' ? 'تم الحفظ' : 'Saved') : tr.save}
        </button>
      </div>

      <div className="notice notice-ok">
        <ShieldCheck size={18} style={{ flexShrink: 0 }} />
        <span>{tr.privacyBadge}</span>
      </div>

      <div className="card col" style={{ gap: 16 }}>
        <div className="row" style={{ gap: 16 }}>
          <div
            style={{
              width: 78,
              height: 78,
              borderRadius: '50%',
              background: 'var(--surface-2)',
              border: '1px solid var(--border-strong)',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {avatar ? (
              <img src={avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <Camera size={22} style={{ color: 'var(--text-muted)' }} />
            )}
          </div>
          <div className="col" style={{ flex: 1, gap: 8 }}>
            <div className="field">
              <label className="field-label">{lang === 'ar' ? 'الاسم' : 'Display Name'}</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="row">
              <button className="btn btn-secondary btn-sm" onClick={() => avatarInput.current?.click()}>
                {lang === 'ar' ? 'صورة شخصية اختيارية' : 'Optional Photo'}
              </button>
              {avatar && (
                <button className="btn btn-ghost btn-sm" onClick={() => setAvatar(undefined)}>
                  <Trash2 size={13} />
                </button>
              )}
            </div>
            <input
              ref={avatarInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                void handleAvatar(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </div>

      <div className="card col" style={{ gap: 14 }}>
        <h3 style={{ fontSize: '0.98rem' }}>
          {lang === 'ar' ? 'القياسات وشكل الجسم (اختياري)' : 'Measurements & Body Shape (Optional)'}
        </h3>
        <div className="form-grid-3">
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'الطول (سم)' : 'Height (cm)'}</label>
            <input className="input" type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="178" />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'الوزن (كجم)' : 'Weight (kg)'}</label>
            <input className="input" type="number" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="76" />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'شكل الجسم' : 'Body Shape'}</label>
            <select className="select" value={bodyShape} onChange={(e) => setBodyShape(e.target.value as BodyShape | '')}>
              <option value="">—</option>
              {Object.entries(LABELS.bodyShape).map(([k, v]) => (
                <option key={k} value={k}>
                  {lang === 'ar' ? v.ar : v.en}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'الكتف (سم)' : 'Shoulder (cm)'}</label>
            <input className="input" type="number" value={shoulderCm} onChange={(e) => setShoulderCm(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'الصدر (سم)' : 'Chest (cm)'}</label>
            <input className="input" type="number" value={chestCm} onChange={(e) => setChestCm(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'الخصر (سم)' : 'Waist (cm)'}</label>
            <input className="input" type="number" value={waistCm} onChange={(e) => setWaistCm(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'مقاس القميص' : 'Shirt Size'}</label>
            <input className="input" value={shirtSize} onChange={(e) => setShirtSize(e.target.value)} placeholder="M / L / 40" />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'مقاس الجاكت' : 'Jacket Size'}</label>
            <input className="input" value={jacketSize} onChange={(e) => setJacketSize(e.target.value)} placeholder="48 / 50" />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'مقاس الحذاء' : 'Shoe Size'}</label>
            <input className="input" value={shoeSize} onChange={(e) => setShoeSize(e.target.value)} placeholder="42 / 43" />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'طول الساق الداخلي' : 'Inseam (cm)'}</label>
            <input className="input" type="number" value={inseamCm} onChange={(e) => setInseamCm(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card col" style={{ gap: 14 }}>
        <h3 style={{ fontSize: '0.98rem' }}>
          {lang === 'ar' ? 'لون البشرة والأندرتون (اختياري)' : 'Skin Tone & Undertone (Optional)'}
        </h3>
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'درجة البشرة' : 'Skin Tone'}</label>
            <select className="select" value={skinTone} onChange={(e) => setSkinTone(e.target.value as SkinTone | '')}>
              <option value="">—</option>
              {Object.entries(LABELS.skinTone).map(([k, v]) => (
                <option key={k} value={k}>
                  {lang === 'ar' ? v.ar : v.en}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'الأندرتون' : 'Undertone'}</label>
            <select className="select" value={skinUndertone} onChange={(e) => setSkinUndertone(e.target.value as SkinUndertone | '')}>
              <option value="">—</option>
              {Object.entries(LABELS.skinUndertone).map(([k, v]) => (
                <option key={k} value={k}>
                  {lang === 'ar' ? v.ar : v.en}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card col" style={{ gap: 14 }}>
        <h3 style={{ fontSize: '0.98rem' }}>
          {lang === 'ar' ? 'الستايل المفضل' : 'Preferred Style Schools'}
        </h3>
        <div className="row-wrap">
          {STYLE_SCHOOLS.map((st) => (
            <button
              key={st.id}
              type="button"
              className={`chip ${preferredStyles.includes(st.id) ? 'active' : ''}`}
              onClick={() => toggleStyle(st.id)}
            >
              {lang === 'ar' ? st.labelAr : st.labelEn}
            </button>
          ))}
        </div>
      </div>

      <div className="card col" style={{ gap: 14 }}>
        <h3 style={{ fontSize: '0.98rem' }}>
          {lang === 'ar' ? 'الألوان المفضلة' : 'Preferred Colors'}
        </h3>
        <div className="row-wrap" style={{ gap: 8 }}>
          {MENSWEAR_COLORS.slice(0, 28).map((c) => {
            const active = preferredColors.includes(c.hex);
            return (
              <button
                key={c.hex}
                type="button"
                title={lang === 'ar' ? c.nameAr : c.nameEn}
                onClick={() => toggleColor(c.hex)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  background: c.hex,
                  border: active ? '3px solid var(--accent)' : '1px solid rgba(128,128,128,0.35)',
                  transform: active ? 'scale(1.12)' : undefined,
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
