import { MENSWEAR_COLORS } from '../data/colors';
import { GarmentColor, SkinTone, SkinUndertone } from '../types';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

export interface Lab {
  L: number;
  a: number;
  b: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : l > 0.5 ? d / (2 - max - min) : d / (max + min);

  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return { h: h * 360, s, l };
}

export function rgbToLab({ r, g, b }: RGB): Lab {
  const pivot = (v: number) => {
    const n = v / 255;
    return n > 0.04045 ? Math.pow((n + 0.055) / 1.055, 2.4) : n / 12.92;
  };
  const rn = pivot(r);
  const gn = pivot(g);
  const bn = pivot(b);

  const x = (rn * 0.4124564 + gn * 0.3575761 + bn * 0.1804375) / 0.95047;
  const y = rn * 0.2126729 + gn * 0.7151522 + bn * 0.072175;
  const z = (rn * 0.0193339 + gn * 0.119192 + bn * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function deltaE(hexA: string, hexB: string): number {
  const a = rgbToLab(hexToRgb(hexA));
  const b = rgbToLab(hexToRgb(hexB));
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}

export function hueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

export function mapHexToGarmentColor(hex: string): GarmentColor {
  const safeHex = /^#[0-9a-f]{6}$/i.test(hex) ? hex.toUpperCase() : '#232426';
  let best = MENSWEAR_COLORS[0];
  let bestDist = Infinity;
  for (const c of MENSWEAR_COLORS) {
    const d = deltaE(safeHex, c.hex);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  const hsl = rgbToHsl(hexToRgb(safeHex));
  const isNeutral = best.isNeutral || hsl.s < 0.16 || hsl.l < 0.14 || hsl.l > 0.88;
  return {
    hex: safeHex,
    nameAr: best.nameAr,
    nameEn: best.nameEn,
    temperature: best.temperature,
    isNeutral,
    saturation: Number(hsl.s.toFixed(2)),
    lightness: Number(hsl.l.toFixed(2)),
  };
}

export function colorGroup(hex: string): 'black' | 'brown' | 'grey' | 'navy' | 'white' | 'other' {
  const d = (target: string) => deltaE(hex, target);
  if (d('#0F0F10') < 16) return 'black';
  if (d('#FFFFFF') < 14 || d('#F6F2EA') < 14) return 'white';
  if (d('#5A3A24') < 28 || d('#3B281E') < 24 || d('#9C6B3F') < 26 || d('#B68A5B') < 24) return 'brown';
  if (d('#1E3050') < 24 || d('#142038') < 22) return 'navy';
  const hsl = rgbToHsl(hexToRgb(hex));
  if (hsl.s < 0.14) return 'grey';
  return 'other';
}

export interface HarmonyAnalysis {
  score: number; // 0..10
  type: 'monochromatic' | 'tonal' | 'analogous' | 'complementary' | 'neutral_anchored' | 'triadic' | 'clashing';
  labelAr: string;
  labelEn: string;
  noteAr: string;
  noteEn: string;
  ratio603010: { dominant: string; secondary: string; accent: string };
}

export function evaluateColorHarmony(colors: GarmentColor[]): HarmonyAnalysis {
  if (colors.length === 0) {
    return {
      score: 5,
      type: 'neutral_anchored',
      labelAr: 'محايد متوازن',
      labelEn: 'Neutral Balanced',
      noteAr: 'أضف قطعًا لتقييم نظرية الألوان.',
      noteEn: 'Add pieces to evaluate color harmony.',
      ratio603010: { dominant: '#232426', secondary: '#EDE6D8', accent: '#B68A5B' },
    };
  }

  const dominant = colors[0].hex;
  const secondary = colors[1]?.hex || dominant;
  const accent = colors[2]?.hex || colors[colors.length - 1]?.hex || secondary;

  const hsls = colors.map((c) => rgbToHsl(hexToRgb(c.hex)));
  const chromatic = colors.filter((c) => !c.isNeutral);
  const neutralCount = colors.length - chromatic.length;

  const temps = new Set(colors.filter((c) => c.temperature !== 'neutral').map((c) => c.temperature));
  const mixedTemps = temps.has('warm') && temps.has('cool');

  const highSatCount = colors.filter((c) => c.saturation > 0.58 && c.lightness > 0.16 && c.lightness < 0.85).length;

  // Check lightness spread (contrast)
  const ls = hsls.map((x) => x.l);
  const lSpread = Math.max(...ls) - Math.min(...ls);

  // Check classic black + navy / black + dark brown subtle tension
  const groups = colors.map((c) => colorGroup(c.hex));
  const hasBlack = groups.includes('black');
  const hasDeepBrown = colors.some((c) => deltaE(c.hex, '#3B281E') < 22 || deltaE(c.hex, '#5A3A24') < 18);

  // Pairwise hue distance among chromatic colors
  let score = 8.4;
  let type: HarmonyAnalysis['type'] = 'neutral_anchored';
  let labelAr = 'قاعدة محايدة متوازنة';
  let labelEn = 'Neutral-Anchored Harmony';
  let noteAr = 'الألوان المحايدة تصنع إطارًا هادئًا يبرز القطعة الأساسية برقي.';
  let noteEn = 'Refined neutrals frame the outfit cleanly without visual noise.';

  if (chromatic.length === 0) {
    // Pure neutral / tonal / monochrome
    if (lSpread >= 0.25) {
      type = 'monochromatic';
      score = 9.4;
      labelAr = 'تنسيق أحادي اللون (Monochromatic)';
      labelEn = 'Monochromatic Harmony';
      noteAr = 'تباين راقٍ بين الدرجات المحايدة يخلق حضورًا معماريًا فاخرًا.';
      noteEn = 'Crisp neutral value contrast delivers understated architectural elegance.';
    } else if (lSpread >= 0.08) {
      type = 'tonal';
      score = 9.6;
      labelAr = 'تدرج لوني واحد (Tonal Dressing)';
      labelEn = 'Tonal Dressing';
      noteAr = 'فخامة هادئة مثالية تمنح انسيابية وطولًا بصريًا متجانسًا.';
      noteEn = 'Quiet luxury tonal progression creating cohesive visual flow.';
    } else {
      type = 'monochromatic';
      score = 8.5;
      labelAr = 'أحادي متقارب جدًا';
      labelEn = 'Tight Monochrome';
      noteAr = 'تنسيق هادئ، لكن إضافة فرق طفيف في الخامة أو الدرجة سيرفع العمق البصري.';
      noteEn = 'Cohesive, though adding slight tonal or texture contrast elevates depth.';
    }
  } else if (chromatic.length === 1) {
    type = 'neutral_anchored';
    score = highSatCount > 0 ? 8.9 : 9.4;
    labelAr = 'قاعدة 60-30-10 محايدة + لمسة لونية';
    labelEn = '60-30-10 Neutral + Accent';
    noteAr = `توزيع مثالي: محايدات متزنة مع لمسة ${chromatic[0].nameAr} مدروسة.`;
    noteEn = `Disciplined balance: calm neutrals lifted by a refined ${chromatic[0].nameEn} accent.`;
  } else {
    const chromHsls = chromatic.map((c) => rgbToHsl(hexToRgb(c.hex)));
    const dists: number[] = [];
    for (let i = 0; i < chromHsls.length; i++) {
      for (let j = i + 1; j < chromHsls.length; j++) {
        dists.push(hueDistance(chromHsls[i].h, chromHsls[j].h));
      }
    }
    const maxDist = Math.max(...dists);
    const minDist = Math.min(...dists);

    if (maxDist <= 28) {
      type = 'tonal';
      score = 9.3;
      labelAr = 'تناغم درجات اللون الواحد (Tonal)';
      labelEn = 'Tonal Color Harmony';
      noteAr = 'تدرج مدروس داخل نفس العائلة اللونية يبدو كإطلالة تحريرية فاخرة.';
      noteEn = 'Refined gradient inside one hue family yielding editorial polish.';
    } else if (maxDist <= 65) {
      type = 'analogous';
      score = 8.8;
      labelAr = 'ألوان متجاورة على عجلة الألوان (Analogous)';
      labelEn = 'Analogous Wheel Harmony';
      noteAr = 'انتقال سلس بين ألوان متجاورة يضمن انسجامًا طبيعيًا ومريحًا للعين.';
      noteEn = 'Smooth hue transition between neighbors on the color wheel.';
    } else if (minDist >= 145 && maxDist <= 185 && chromatic.length <= 2) {
      type = 'complementary';
      score = highSatCount >= 2 ? 7.6 : 8.9;
      labelAr = 'ألوان متكاملة (Complementary)';
      labelEn = 'Complementary Contrast';
      noteAr =
        highSatCount >= 2
          ? 'تضاد لوني قوي؛ يُفضّل تهدئة تشبع أحد اللونين لمزيد من الرقي.'
          : 'توازن جذاب بين درجتين متقابلتين على عجلة الألوان بدرجة تشبع هادئة.';
      noteEn =
        highSatCount >= 2
          ? 'Strong opposing hues; softening one shade creates calmer luxury.'
          : 'Balanced opposing color-wheel pairing kept understated by muted saturation.';
    } else if (chromatic.length >= 3 && highSatCount >= 2) {
      type = 'clashing';
      score = 5.4;
      labelAr = 'تشتت لوني مرتفع';
      labelEn = 'Visual Color Clash';
      noteAr = 'عدد الألوان المشبعة مرتفع نسبيًا؛ استبدال قطعة بلون محايد سيعيد الأناقة فورًا.';
      noteEn = 'Too many competing hues; anchoring one slot in a neutral restores cohesion.';
    } else if (neutralCount >= 1) {
      type = 'triadic';
      score = 7.9;
      labelAr = 'توازن ثلاثي مدعوم بمحايد';
      labelEn = 'Neutral-Softened Triad';
      noteAr = 'المحايد يهدّئ المسافة اللونية، وتقليل التباين بين الدرجات يزيد الانسجام.';
      noteEn = 'Neutrals soften the palette spread; lowering saturation refines it further.';
    } else {
      type = 'clashing';
      score = 6.1;
      labelAr = 'توازن لوني غير مستقر';
      labelEn = 'Unbalanced Palette';
      noteAr = 'ينقص الإطلالة لون محايد يجمع القطع معًا حسب قاعدة 60-30-10.';
      noteEn = 'Needs a neutral anchor piece to organize the 60-30-10 ratio.';
    }
  }

  // Nuanced adjustments
  if (mixedTemps && chromatic.length >= 2 && type !== 'complementary') {
    score -= 0.45;
  }
  if (highSatCount >= 2) {
    score -= 0.9;
  }
  if (highSatCount >= 3) {
    score -= 1.2;
  }
  if (hasBlack && hasDeepBrown) {
    score -= 0.55;
    noteAr += ' (يوجد تجاور بين الأسود والبني الداكن؛ تأكد من وضوح التباين في الخامة.)';
    noteEn += ' (Black sits close to dark brown; texture separation is essential.)';
  }
  if (lSpread >= 0.3 && lSpread <= 0.78) {
    score += 0.35; // Ideal menswear value contrast
  }

  return {
    score: Math.max(2, Math.min(10, Number(score.toFixed(1)))),
    type,
    labelAr,
    labelEn,
    noteAr,
    noteEn,
    ratio603010: { dominant, secondary, accent },
  };
}

export function evaluateSkinToneCompatibility(
  colors: GarmentColor[],
  skinTone?: SkinTone,
  undertone?: SkinUndertone
): { score: number; noteAr: string; noteEn: string } | null {
  if (!skinTone && !undertone) return null;
  let score = 8.4;
  const notePartsAr: string[] = [];
  const notePartsEn: string[] = [];

  if (undertone) {
    const warmMatch = colors.filter((c) => c.temperature === 'warm' || c.temperature === 'neutral').length;
    const coolMatch = colors.filter((c) => c.temperature === 'cool' || c.temperature === 'neutral').length;
    const ratio =
      undertone === 'warm'
        ? warmMatch / Math.max(1, colors.length)
        : undertone === 'cool'
        ? coolMatch / Math.max(1, colors.length)
        : 0.9;

    score += (ratio - 0.5) * 2.2;
    if (ratio >= 0.7) {
      notePartsAr.push(
        undertone === 'warm'
          ? 'تتناغم درجات الألوان الدافئة والمحايدة مع بشرتك الدافئة.'
          : undertone === 'cool'
          ? 'تعزز الدرجات الباردة والمحايدة صفاء بشرتك الباردة.'
          : 'بشرتك المحايدة تمنحك مرونة استثنائية مع هذه الباليتة.'
      );
      notePartsEn.push(
        undertone === 'warm'
          ? 'Warm & neutral tones harmonize effortlessly with your warm undertone.'
          : undertone === 'cool'
          ? 'Cool & neutral tones brighten your cool undertone.'
          : 'Your neutral undertone wears this balanced palette cleanly.'
      );
    } else {
      notePartsAr.push('يمكن تعزيز إشراقة الوجه بتقريب لون علوي أكثر توافقًا مع أندرتون بشرتك.');
      notePartsEn.push('Swapping the top closer to your undertone will brighten your complexion.');
    }
  }

  if (skinTone && colors.length >= 2) {
    const ls = colors.map((c) => c.lightness);
    const contrast = Math.max(...ls) - Math.min(...ls);
    const isHighContrastPerson = skinTone === 'fair' || skinTone === 'deep';
    if (isHighContrastPerson && contrast >= 0.35) {
      score += 0.5;
    } else if (!isHighContrastPerson && contrast >= 0.18 && contrast <= 0.65) {
      score += 0.4;
    }
  }

  return {
    score: Math.max(5.5, Math.min(10, Number(score.toFixed(1)))),
    noteAr: notePartsAr.join(' ') || 'تناسق جيد مع لون البشرة.',
    noteEn: notePartsEn.join(' ') || 'Good complexion harmony.',
  };
}
