import React, { useState } from 'react';
import { CATEGORIES, CATEGORY_MAP } from '../data/categories';
import { MENSWEAR_COLORS } from '../data/colors';
import { STYLE_SCHOOLS } from '../data/styles';
import { LABELS, t } from '../i18n/translations';
import { mapHexToGarmentColor } from '../engine/colorTheory';
import {
  CategoryId,
  GarmentCut,
  GarmentFabric,
  GarmentPattern,
  ItemSeason,
  Language,
  StyleSchoolId,
  WardrobeItem,
} from '../types';
import { Check, Trash2, X } from 'lucide-react';

interface ItemEditModalProps {
  item: WardrobeItem;
  lang: Language;
  onClose: () => void;
  onSave: (updated: WardrobeItem) => void;
  onDelete: (itemId: string) => void;
}

export const ItemEditModal: React.FC<ItemEditModalProps> = ({
  item,
  lang,
  onClose,
  onSave,
  onDelete,
}) => {
  const tr = t(lang);
  const [name, setName] = useState(lang === 'ar' ? item.nameAr || item.name : item.nameEn || item.name);
  const [category, setCategory] = useState<CategoryId>(item.category);
  const [useCutout, setUseCutout] = useState(item.useCutout);
  const [colorHex, setColorHex] = useState(item.primaryColor.hex);
  const [cut, setCut] = useState<GarmentCut>(item.cut);
  const [pattern, setPattern] = useState<GarmentPattern>(item.pattern);
  const [fabric, setFabric] = useState<GarmentFabric>(item.fabric);
  const [formality, setFormality] = useState(item.formality);
  const [season, setSeason] = useState<ItemSeason>(item.season);
  const [styles, setStyles] = useState<StyleSchoolId[]>(item.styles);
  const [notes, setNotes] = useState(item.notes || '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggleStyle = (s: StyleSchoolId) => {
    setStyles((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const handleSave = () => {
    const slot = CATEGORY_MAP[category].slot;
    const primaryColor = mapHexToGarmentColor(colorHex);
    onSave({
      ...item,
      name: name.trim() || item.name,
      nameAr: lang === 'ar' ? name.trim() || item.nameAr : item.nameAr,
      nameEn: lang === 'en' ? name.trim() || item.nameEn : item.nameEn,
      category,
      slot,
      useCutout,
      primaryColor,
      cut,
      pattern,
      fabric,
      formality,
      season,
      styles,
      notes,
      needsConfirmation: false,
      updatedAt: Date.now(),
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{tr.edit}</h3>
          <button className="icon-btn" onClick={onClose} aria-label={tr.close}>
            <X size={18} />
          </button>
        </div>

        <div className="col">
          <div
            className="garment-media"
            style={{ aspectRatio: '16 / 10', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}
          >
            <img src={useCutout ? item.cutoutImage : item.originalImage} alt={name} />
          </div>

          <div className="row-between">
            <div className="season-seg">
              <button className={useCutout ? 'active' : ''} onClick={() => setUseCutout(true)}>
                {tr.cutoutImg}
              </button>
              <button className={!useCutout ? 'active' : ''} onClick={() => setUseCutout(false)}>
                {tr.originalImg}
              </button>
            </div>
            <span className="badge">
              {item.analysisSource === 'on-device' ? tr.onDeviceEngine : 'Gemini Vision'}
            </span>
          </div>

          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'اسم القطعة' : 'Piece Name'}</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">{lang === 'ar' ? 'التصنيف' : 'Category'}</label>
              <select
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar' ? c.labelAr : c.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label">{tr.seasonLabel}</label>
              <select
                className="select"
                value={season}
                onChange={(e) => setSeason(e.target.value as ItemSeason)}
              >
                <option value="winter">{tr.seasonWinter}</option>
                <option value="summer">{tr.seasonSummer}</option>
                <option value="all">{tr.seasonAllFull}</option>
              </select>
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label className="field-label">{tr.cutLabel}</label>
              <select className="select" value={cut} onChange={(e) => setCut(e.target.value as GarmentCut)}>
                {Object.entries(LABELS.cut).map(([k, v]) => (
                  <option key={k} value={k}>
                    {lang === 'ar' ? v.ar : v.en}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label">{tr.patternLabel}</label>
              <select
                className="select"
                value={pattern}
                onChange={(e) => setPattern(e.target.value as GarmentPattern)}
              >
                {Object.entries(LABELS.pattern).map(([k, v]) => (
                  <option key={k} value={k}>
                    {lang === 'ar' ? v.ar : v.en}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label">{tr.fabricLabel}</label>
              <select
                className="select"
                value={fabric}
                onChange={(e) => setFabric(e.target.value as GarmentFabric)}
              >
                {Object.entries(LABELS.fabric).map(([k, v]) => (
                  <option key={k} value={k}>
                    {lang === 'ar' ? v.ar : v.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <div className="row-between">
              <label className="field-label">{tr.formalityLabel}</label>
              <span className="badge badge-accent">{formality} / 5</span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={formality}
              onChange={(e) => setFormality(Number(e.target.value))}
              style={{ accentColor: 'var(--accent)' }}
            />
          </div>

          <div className="field">
            <div className="row-between">
              <label className="field-label">{tr.primaryColor}</label>
              <input
                type="color"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                style={{ width: 32, height: 24, border: 'none', background: 'none', cursor: 'pointer' }}
              />
            </div>
            <div className="row-wrap" style={{ gap: 6 }}>
              {MENSWEAR_COLORS.slice(0, 24).map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColorHex(c.hex)}
                  title={lang === 'ar' ? c.nameAr : c.nameEn}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: c.hex,
                    border: colorHex.toUpperCase() === c.hex ? '2px solid var(--accent)' : '1px solid rgba(128,128,128,0.35)',
                    transform: colorHex.toUpperCase() === c.hex ? 'scale(1.15)' : undefined,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'مدارس الأناقة' : 'Style Schools'}</label>
            <div className="row-wrap">
              {STYLE_SCHOOLS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className={`chip ${styles.includes(st.id) ? 'active' : ''}`}
                  onClick={() => toggleStyle(st.id)}
                >
                  {lang === 'ar' ? st.labelAr : st.labelEn}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field-label">{lang === 'ar' ? 'ملاحظات' : 'Notes'}</label>
            <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="divider" />
          <div className="row-between">
            {!confirmDelete ? (
              <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} />
                {tr.delete}
              </button>
            ) : (
              <div className="row">
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    onDelete(item.id);
                    onClose();
                  }}
                >
                  {lang === 'ar' ? 'تأكيد الحذف' : 'Confirm Delete'}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>
                  {tr.cancel}
                </button>
              </div>
            )}
            <div className="row">
              <button className="btn btn-secondary" onClick={onClose}>
                {tr.cancel}
              </button>
              <button className="btn btn-primary" onClick={handleSave}>
                <Check size={16} />
                {tr.save}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
