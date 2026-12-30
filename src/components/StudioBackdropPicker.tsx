import React from 'react';
import { STUDIO_BACKDROPS } from '../data/studio';
import { Language, StudioBackdrop } from '../types';

interface StudioBackdropPickerProps {
  value: StudioBackdrop;
  lang: Language;
  onChange: (next: StudioBackdrop) => void;
  includeOriginal?: boolean;
}

export const StudioBackdropPicker: React.FC<StudioBackdropPickerProps> = ({
  value,
  lang,
  onChange,
  includeOriginal = false,
}) => {
  const options = includeOriginal
    ? STUDIO_BACKDROPS
    : STUDIO_BACKDROPS.filter((b) => b.id !== 'original');

  return (
    <div
      className="studio-picker"
      role="group"
      aria-label={lang === 'ar' ? 'خلفية الاستوديو' : 'Studio Backdrop'}
    >
      {options.map((b) => (
        <button
          key={b.id}
          type="button"
          className={`studio-swatch-btn ${value === b.id ? 'active' : ''}`}
          onClick={() => onChange(b.id)}
          title={lang === 'ar' ? b.labelAr : b.labelEn}
        >
          <span
            className="studio-dot"
            style={{
              background: b.id === 'original' ? 'linear-gradient(135deg,#2a2723,#6b6358)' : b.hex,
            }}
          />
          <span>{lang === 'ar' ? b.labelAr : b.labelEn}</span>
        </button>
      ))}
    </div>
  );
};
