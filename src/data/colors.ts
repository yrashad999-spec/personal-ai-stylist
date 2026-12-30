import { ColorTemperature } from '../types';

export interface NamedColor {
  hex: string;
  nameAr: string;
  nameEn: string;
  temperature: ColorTemperature;
  isNeutral: boolean;
}

export const MENSWEAR_COLORS: NamedColor[] = [
  { hex: '#0F0F10', nameAr: 'أسود حالك', nameEn: 'Obsidian Black', temperature: 'neutral', isNeutral: true },
  { hex: '#232426', nameAr: 'فحمي داكن', nameEn: 'Deep Charcoal', temperature: 'cool', isNeutral: true },
  { hex: '#3D3E42', nameAr: 'رمادي أردوازي', nameEn: 'Slate Charcoal', temperature: 'cool', isNeutral: true },
  { hex: '#686A6E', nameAr: 'رمادي متوسط', nameEn: 'Flannel Grey', temperature: 'cool', isNeutral: true },
  { hex: '#9A9B9F', nameAr: 'رمادي فاتح', nameEn: 'Ash Grey', temperature: 'cool', isNeutral: true },
  { hex: '#C8C8C6', nameAr: 'رمادي ثلجي', nameEn: 'Silver Stone', temperature: 'cool', isNeutral: true },
  { hex: '#FFFFFF', nameAr: 'أبيض ناصع', nameEn: 'Crisp White', temperature: 'neutral', isNeutral: true },
  { hex: '#F6F2EA', nameAr: 'عاجي دافئ', nameEn: 'Warm Ivory', temperature: 'warm', isNeutral: true },
  { hex: '#EDE6D8', nameAr: 'أوف وايت إيكرو', nameEn: 'Ecru', temperature: 'warm', isNeutral: true },
  { hex: '#DDD1BD', nameAr: 'رملي فاتح', nameEn: 'Alabaster Sand', temperature: 'warm', isNeutral: true },
  { hex: '#C9B89C', nameAr: 'بيج كلاسيكي', nameEn: 'Classic Beige', temperature: 'warm', isNeutral: true },
  { hex: '#B49F84', nameAr: 'تاوب دافئ', nameEn: 'Warm Taupe', temperature: 'warm', isNeutral: true },
  { hex: '#8F7E6A', nameAr: 'رمادي بيج (غريج)', nameEn: 'Greige', temperature: 'neutral', isNeutral: true },
  { hex: '#B68A5B', nameAr: 'كاميل فاخر', nameEn: 'Luxury Camel', temperature: 'warm', isNeutral: true },
  { hex: '#9C6B3F', nameAr: 'كونياك', nameEn: 'Cognac', temperature: 'warm', isNeutral: false },
  { hex: '#7A4E2D', nameAr: 'بني تبغي', nameEn: 'Tobacco Brown', temperature: 'warm', isNeutral: true },
  { hex: '#5A3A24', nameAr: 'شوكولاتة داكن', nameEn: 'Dark Chocolate', temperature: 'warm', isNeutral: true },
  { hex: '#3B281E', nameAr: 'إسبريسو', nameEn: 'Espresso', temperature: 'warm', isNeutral: true },
  { hex: '#142038', nameAr: 'كحلي ليلي', nameEn: 'Midnight Navy', temperature: 'cool', isNeutral: true },
  { hex: '#1E3050', nameAr: 'كحلي كلاسيكي', nameEn: 'Classic Navy', temperature: 'cool', isNeutral: true },
  { hex: '#2F486D', nameAr: 'أزرق إيطالي', nameEn: 'Italian Blue', temperature: 'cool', isNeutral: false },
  { hex: '#4B6B8A', nameAr: 'أزرق دنيم', nameEn: 'Denim Blue', temperature: 'cool', isNeutral: false },
  { hex: '#7C9BB5', nameAr: 'أزرق سماوي هادئ', nameEn: 'Powder Blue', temperature: 'cool', isNeutral: false },
  { hex: '#AFC7DC', nameAr: 'أزرق جليدي', nameEn: 'Ice Blue', temperature: 'cool', isNeutral: false },
  { hex: '#1F3A32', nameAr: 'أخضر غابات', nameEn: 'Forest Green', temperature: 'cool', isNeutral: false },
  { hex: '#314C3D', nameAr: 'أخضر بريطاني', nameEn: 'British Racing Green', temperature: 'cool', isNeutral: false },
  { hex: '#566246', nameAr: 'زيتوني كلاسيكي', nameEn: 'Classic Olive', temperature: 'warm', isNeutral: true },
  { hex: '#7D8468', nameAr: 'أخضر مريمي (سيج)', nameEn: 'Muted Sage', temperature: 'warm', isNeutral: false },
  { hex: '#A5AE94', nameAr: 'سيج فاتح', nameEn: 'Soft Sage', temperature: 'warm', isNeutral: false },
  { hex: '#4E1F24', nameAr: 'عنابي عميق', nameEn: 'Deep Oxblood', temperature: 'warm', isNeutral: false },
  { hex: '#6F2630', nameAr: 'برغندي', nameEn: 'Burgundy', temperature: 'warm', isNeutral: false },
  { hex: '#9E4735', nameAr: 'تيراكوتا', nameEn: 'Terracotta', temperature: 'warm', isNeutral: false },
  { hex: '#C66B47', nameAr: 'صدئ دافئ', nameEn: 'Rust Clay', temperature: 'warm', isNeutral: false },
  { hex: '#C8A158', nameAr: 'ذهبي معتّق', nameEn: 'Antique Gold', temperature: 'warm', isNeutral: false },
  { hex: '#B48F3F', nameAr: 'خردلي هادئ', nameEn: 'Muted Mustard', temperature: 'warm', isNeutral: false },
  { hex: '#C7A9A1', nameAr: 'وردي مغبر', nameEn: 'Dusty Rose', temperature: 'warm', isNeutral: false },
  { hex: '#284C54', nameAr: 'بترولي عميق', nameEn: 'Deep Petrol', temperature: 'cool', isNeutral: false },
  { hex: '#486F78', nameAr: 'تيل هادئ', nameEn: 'Slate Teal', temperature: 'cool', isNeutral: false },
  { hex: '#3B2F4A', nameAr: 'برقوقي داكن', nameEn: 'Muted Plum', temperature: 'cool', isNeutral: false },
  { hex: '#D3D7DC', nameAr: 'أبيض معدني', nameEn: 'Mineral White', temperature: 'cool', isNeutral: true },
  { hex: '#8C7A5B', nameAr: 'كاكي معتّق', nameEn: 'Heritage Khaki', temperature: 'warm', isNeutral: true },
  { hex: '#6E6359', nameAr: 'رمادي صخري دافئ', nameEn: 'Warm Stone', temperature: 'warm', isNeutral: true },
  { hex: '#1C2833', nameAr: 'حبر داكن', nameEn: 'Ink Slate', temperature: 'cool', isNeutral: true },
  { hex: '#E3D5C2', nameAr: 'شوفان ناعم', nameEn: 'Soft Oat', temperature: 'warm', isNeutral: true },
];
