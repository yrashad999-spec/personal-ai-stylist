import { StudioBackdrop } from '../types';

export interface StudioBackdropMeta {
  id: StudioBackdrop;
  hex: string;
  labelAr: string;
  labelEn: string;
  promptColor: string;
}

export const STUDIO_BACKDROPS: StudioBackdropMeta[] = [
  {
    id: 'white',
    hex: '#FFFFFF',
    labelAr: 'أبيض استوديو',
    labelEn: 'Pure White',
    promptColor: 'pure solid seamless white (#FFFFFF)',
  },
  {
    id: 'beige',
    hex: '#EDE5D8',
    labelAr: 'بيج استوديو',
    labelEn: 'Warm Beige',
    promptColor: 'pure solid seamless warm luxury beige (#EDE5D8)',
  },
  {
    id: 'ivory',
    hex: '#F6F2EA',
    labelAr: 'عاجي ناعم',
    labelEn: 'Soft Ivory',
    promptColor: 'pure solid seamless soft ivory (#F6F2EA)',
  },
  {
    id: 'original',
    hex: '#1F1D1A',
    labelAr: 'الأصلية',
    labelEn: 'Original',
    promptColor: '',
  },
];

export const STUDIO_BACKDROP_MAP: Record<StudioBackdrop, StudioBackdropMeta> = Object.fromEntries(
  STUDIO_BACKDROPS.map((b) => [b.id, b])
) as Record<StudioBackdrop, StudioBackdropMeta>;
