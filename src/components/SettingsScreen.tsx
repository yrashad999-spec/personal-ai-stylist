import React, { useRef, useState } from 'react';
import { t } from '../i18n/translations';
import { AppAISettings, Language, ThemeMode, UserProfile } from '../types';
import {
  Download,
  Globe,
  KeyRound,
  Moon,
  Plus,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';

interface SettingsScreenProps {
  lang: Language;
  theme: ThemeMode;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  aiSettings: AppAISettings;
  serverAiConfigured: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onSwitchProfile: (id: string) => void;
  onCreateProfile: (name: string, pin?: string) => void;
  onDeleteProfile: (id: string) => void;
  onUpdateAiSettings: (s: AppAISettings) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  lang,
  theme,
  profiles,
  activeProfile,
  aiSettings,
  serverAiConfigured,
  onToggleLang,
  onToggleTheme,
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
  onUpdateAiSettings,
  onExportBackup,
  onImportBackup,
}) => {
  const tr = t(lang);
  const importRef = useRef<HTMLInputElement>(null);
  const [newUserName, setNewUserName] = useState('');
  const [newUserPin, setNewUserPin] = useState('');
  const [apiKeyDraft, setApiKeyDraft] = useState(aiSettings.geminiApiKey);
  const [confirmDel, setConfirmDel] = useState(false);

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="page-header">
        <h1 className="page-title display-serif">{tr.navSettings}</h1>
      </div>

      {/* Appearance & Language */}
      <section className="card col" style={{ gap: 14 }}>
        <h3 style={{ fontSize: '0.98rem' }}>{lang === 'ar' ? 'اللغة والمظهر' : 'Language & Appearance'}</h3>
        <div className="row-wrap">
          <button className="btn btn-secondary" onClick={onToggleLang}>
            <Globe size={16} />
            {lang === 'ar' ? 'Switch to English (LTR)' : 'التبديل للعربية (RTL)'}
          </button>
          <button className="btn btn-secondary" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {theme === 'dark' ? tr.lightMode : tr.darkMode}
          </button>
        </div>
      </section>

      {/* Install on phone guide */}
      <section className="card col" style={{ gap: 12 }}>
        <div className="row" style={{ gap: 8 }}>
          <Smartphone size={18} style={{ color: 'var(--accent)' }} />
          <h3 style={{ fontSize: '0.98rem' }}>{tr.installTitle}</h3>
        </div>
        <div className="form-grid-2">
          <div className="notice col" style={{ gap: 4 }}>
            <strong style={{ color: 'var(--text)' }}>Android (Chrome)</strong>
            <span>
              {lang === 'ar'
                ? 'افتح التطبيق في Chrome ثم اضغط قائمة (⋮) واختر "إضافة إلى الشاشة الرئيسية / Install App". يعمل مثل تطبيق أصلي بملء الشاشة وبدون إنترنت.'
                : 'Open in Chrome → tap menu (⋮) → "Install app" / "Add to Home screen". Runs fullscreen offline like a native app.'}
            </span>
          </div>
          <div className="notice col" style={{ gap: 4 }}>
            <strong style={{ color: 'var(--text)' }}>iPhone / iPad (Safari)</strong>
            <span>
              {lang === 'ar'
                ? 'افتح التطبيق في Safari ثم اضغط زر المشاركة (↑) واختر "إضافة إلى الشاشة الرئيسية".'
                : 'Open in Safari → tap Share (↑) → "Add to Home Screen".'}
            </span>
          </div>
        </div>
      </section>

      {/* Multi-User Profiles */}
      <section className="card col" style={{ gap: 14 }}>
        <div className="row" style={{ gap: 8 }}>
          <Users size={18} style={{ color: 'var(--accent)' }} />
          <h3 style={{ fontSize: '0.98rem' }}>
            {lang === 'ar' ? 'الحسابات المستقلة على الجهاز' : 'Separate Profiles on This Device'}
          </h3>
        </div>
        <div className="col" style={{ gap: 8 }}>
          {profiles.map((p) => {
            const active = p.id === activeProfile.id;
            return (
              <div
                key={p.id}
                className="row-between"
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.88rem' }}>{p.name}</strong>
                  {p.pin && <span className="subtle"> · PIN</span>}
                </div>
                {active ? (
                  <span className="badge badge-accent">{lang === 'ar' ? 'نشط' : 'Active'}</span>
                ) : (
                  <button className="btn btn-secondary btn-sm" onClick={() => onSwitchProfile(p.id)}>
                    {lang === 'ar' ? 'دخول' : 'Switch'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="form-grid-3" style={{ alignItems: 'end' }}>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'اسم مستخدم جديد' : 'New User Name'}</label>
            <input
              className="input"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder={lang === 'ar' ? 'مثلًا: دولاب أحمد' : 'e.g., Alex Wardrobe'}
            />
          </div>
          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'رمز قفل اختياري (4 أرقام)' : 'Optional 4-digit PIN'}</label>
            <input
              className="input"
              maxLength={4}
              value={newUserPin}
              onChange={(e) => setNewUserPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
            />
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!newUserName.trim()) return;
              onCreateProfile(newUserName.trim(), newUserPin || undefined);
              setNewUserName('');
              setNewUserPin('');
            }}
          >
            <UserPlus size={15} />
            {lang === 'ar' ? 'إنشاء دولاب مستقل' : 'Add Profile'}
          </button>
        </div>
      </section>

      {/* AI Vision & Try-On Optional Key */}
      <section className="card col" style={{ gap: 14 }}>
        <div className="row" style={{ gap: 8 }}>
          <KeyRound size={18} style={{ color: 'var(--accent)' }} />
          <h3 style={{ fontSize: '0.98rem' }}>
            {lang === 'ar' ? 'محرك الذكاء الاصطناعي والخدمات الخارجية' : 'AI Vision & External API (Optional)'}
          </h3>
        </div>
        <p className="muted" style={{ fontSize: '0.82rem' }}>
          {lang === 'ar'
            ? 'يعمل التطبيق بالكامل بدون أي مفتاح API (إزالة خلفية، استخراج ألوان، كشف المكرر، محرك الأناقة وتكوين الأطقم). وعند إضافة مفتاح Gemini API اختياري خاص بك (يبقى محفوظًا محليًا على هاتفك فقط)، تُفعَّل ميزات التصنيف الدقيق بالرؤية والتجربة الافتراضية المولّدة.'
            : 'The entire app works offline with zero API key (background removal, color extraction, duplicate check, styling engine). Adding your own optional Gemini API key (stored strictly on this device) enables Gemini Vision tagging, extended critique, and AI Virtual Try-On rendering.'}
        </p>

        {serverAiConfigured && (
          <label className="row" style={{ cursor: 'pointer', fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={aiSettings.useServerProxy}
              onChange={(e) => onUpdateAiSettings({ ...aiSettings, useServerProxy: e.target.checked })}
            />
            {lang === 'ar' ? 'استخدام خادم الوكيل المحمي (Server AI Proxy)' : 'Use protected server AI proxy'}
          </label>
        )}

        <div className="row-wrap">
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label className="field-label">Gemini API Key ({lang === 'ar' ? 'اختياري' : 'optional'})</label>
            <input
              className="input"
              type="password"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder="AIza..."
            />
          </div>
          <button
            className="btn btn-primary"
            style={{ marginTop: 18 }}
            onClick={() => onUpdateAiSettings({ ...aiSettings, geminiApiKey: apiKeyDraft.trim() })}
          >
            {tr.save}
          </button>
        </div>

        <div className="col" style={{ gap: 10 }}>
          <div className="field">
            <label className="field-label">
              {lang === 'ar' ? 'خلفية الاستوديو الافتراضية لعرض القطع' : 'Default Studio Backdrop for Garments'}
            </label>
            <div className="studio-picker">
              {[
                { id: 'white', hex: '#FFFFFF', ar: 'أبيض استوديو نقي', en: 'Pure White' },
                { id: 'beige', hex: '#EDE5D8', ar: 'بيج استوديو دافئ', en: 'Warm Beige' },
                { id: 'ivory', hex: '#F6F2EA', ar: 'عاجي ناعم', en: 'Soft Ivory' },
                { id: 'original', hex: '#1F1D1A', ar: 'الأصلية', en: 'Original' },
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`studio-swatch-btn ${(aiSettings.studioBackdrop || 'white') === b.id ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateAiSettings({
                      ...aiSettings,
                      studioBackdrop: b.id as AppAISettings['studioBackdrop'],
                    })
                  }
                >
                  <span className="studio-dot" style={{ background: b.hex }} />
                  <span>{lang === 'ar' ? b.ar : b.en}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="row" style={{ cursor: 'pointer', fontSize: '0.84rem' }}>
            <input
              type="checkbox"
              checked={aiSettings.autoRemoveBg}
              onChange={(e) => onUpdateAiSettings({ ...aiSettings, autoRemoveBg: e.target.checked })}
            />
            {lang === 'ar' ? 'إزالة خلفية الصور وعزل القطعة تلقائيًا عند الرفع' : 'Automatically isolate garment on upload'}
          </label>
          <label className="row" style={{ cursor: 'pointer', fontSize: '0.84rem' }}>
            <input
              type="checkbox"
              checked={aiSettings.studioShadow !== false}
              onChange={(e) => onUpdateAiSettings({ ...aiSettings, studioShadow: e.target.checked })}
            />
            {lang === 'ar' ? 'إضافة ظل استوديو ناعم يجعل القطعة تبدو طائرة باحترافية' : 'Add soft studio shadow for floating product look'}
          </label>
          <label className="row" style={{ cursor: 'pointer', fontSize: '0.84rem' }}>
            <input
              type="checkbox"
              checked={Boolean(aiSettings.autoAiStudio)}
              onChange={(e) => onUpdateAiSettings({ ...aiSettings, autoAiStudio: e.target.checked })}
            />
            {lang === 'ar'
              ? 'إعادة تصوير القطعة باستوديو Gemini تلقائيًا عند الرفع (يتطلب مفتاح API)'
              : 'Auto re-photograph garments with Gemini Studio on upload (requires API key)'}
          </label>
          <label className="row" style={{ cursor: 'pointer', fontSize: '0.84rem' }}>
            <input
              type="checkbox"
              checked={aiSettings.autoDetectDuplicates}
              onChange={(e) =>
                onUpdateAiSettings({ ...aiSettings, autoDetectDuplicates: e.target.checked })
              }
            />
            {lang === 'ar' ? 'كشف الصور المكررة تلقائيًا' : 'Automatically detect duplicate photos'}
          </label>
        </div>
      </section>

      {/* Backup & Delete Account */}
      <section className="card col" style={{ gap: 14 }}>
        <h3 style={{ fontSize: '0.98rem' }}>
          {lang === 'ar' ? 'البيانات والنسخ الاحتياطي والخصوصية' : 'Data, Backup & Account Privacy'}
        </h3>
        <div className="row-wrap">
          <button className="btn btn-secondary" onClick={onExportBackup}>
            <Download size={16} />
            {tr.exportData}
          </button>
          <button className="btn btn-secondary" onClick={() => importRef.current?.click()}>
            <Upload size={16} />
            {tr.importData}
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportBackup(f);
              e.target.value = '';
            }}
          />
        </div>
        <div className="divider" />
        {!confirmDel ? (
          <button
            className="btn btn-danger btn-sm"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => setConfirmDel(true)}
          >
            <Trash2 size={15} />
            {tr.deleteAccount}
          </button>
        ) : (
          <div className="row-wrap">
            <button
              className="btn btn-danger btn-sm"
              onClick={() => {
                onDeleteProfile(activeProfile.id);
                setConfirmDel(false);
              }}
            >
              {lang === 'ar' ? 'نعم، احذف كل بيانات هذا الحساب نهائيًا' : 'Yes, permanently delete this profile'}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDel(false)}>
              {tr.cancel}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
