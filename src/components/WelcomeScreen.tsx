import React from 'react';
import { t } from '../i18n/translations';
import { Language } from '../types';
import { ArrowLeft, ArrowRight, Globe, ShieldCheck } from 'lucide-react';

interface WelcomeScreenProps {
  lang: Language;
  onToggleLang: () => void;
  onStart: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ lang, onToggleLang, onStart }) => {
  const tr = t(lang);
  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="welcome-screen">
      <img src="./welcome-hero.jpg" alt="" className="welcome-bg" aria-hidden="true" />
      <div className="welcome-scrim" aria-hidden="true" />

      <header className="welcome-top">
        <div className="welcome-brand-mini">
          <img src="./icon-192.png" alt="Personal AI Stylist" />
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
            <strong style={{ fontSize: '0.9rem', letterSpacing: '0.02em' }}>{tr.brand}</strong>
            <span style={{ fontSize: '0.7rem', color: 'rgba(244,239,230,0.68)' }}>{tr.edition}</span>
          </div>
        </div>

        <button className="welcome-lang-pill" onClick={onToggleLang}>
          <Globe size={14} />
          {lang === 'ar' ? 'English' : 'العربية'}
        </button>
      </header>

      <main className="welcome-center fade-up">
        <h1 className="welcome-title display-serif">
          {lang === 'ar' ? 'خزانتك الرجالية الذكية' : 'Your Bespoke AI Wardrobe'}
        </h1>
        <p className="welcome-sub">{tr.tagline}</p>

        <button className="welcome-cta" onClick={onStart} id="welcome-start-btn">
          <span>
            {lang === 'ar' ? 'أضف دولابك' : 'Add Your Wardrobe'}
          </span>
          <Arrow size={20} />
        </button>
      </main>

      <footer className="welcome-footer">
        <span className="row" style={{ gap: 6 }}>
          <ShieldCheck size={14} />
          {tr.privacyBadge}
        </span>
      </footer>
    </div>
  );
};
