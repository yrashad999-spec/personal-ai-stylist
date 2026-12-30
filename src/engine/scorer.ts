import { CATEGORY_MAP } from '../data/categories';
import { GLOBAL_PALETTES } from '../data/palettes';
import { STYLE_MAP } from '../data/styles';
import {
  CriteriaScore,
  OccasionId,
  OutfitEvaluation,
  OutfitSlot,
  OutfitSlotsMap,
  Season,
  StyleSchoolId,
  UserProfile,
  WardrobeItem,
} from '../types';
import { colorGroup, deltaE, evaluateColorHarmony, evaluateSkinToneCompatibility } from './colorTheory';

export function hasOptionalPersonalData(profile?: UserProfile | null): boolean {
  if (!profile) return false;
  return Boolean(
    profile.bodyShape ||
      profile.skinTone ||
      profile.skinUndertone ||
      profile.measurements?.heightCm ||
      profile.measurements?.weightKg ||
      profile.preferredStyles.length > 0 ||
      profile.preferredColors.length > 0
  );
}

const OCCASION_FORMALITY: Record<OccasionId, [number, number]> = {
  casual: [1, 2.5],
  weekend: [1, 2.8],
  travel: [1.5, 3],
  work: [3, 4.5],
  evening: [2.8, 4.5],
  formal: [4, 5],
};

export function evaluateOutfit(
  slots: OutfitSlotsMap,
  itemMap: Map<string, WardrobeItem>,
  options: {
    season?: Season;
    occasion?: OccasionId;
    style?: StyleSchoolId;
    profile?: UserProfile | null;
  } = {}
): OutfitEvaluation {
  const { season = 'all', occasion = 'casual', style = 'smart_casual', profile } = options;
  const items = Object.values(slots)
    .map((id) => (id ? itemMap.get(id) : undefined))
    .filter((x): x is WardrobeItem => Boolean(x));

  const missingCoreSlots: OutfitSlot[] = [];
  if (!slots.top || !itemMap.has(slots.top)) missingCoreSlots.push('top');
  if (!slots.bottom || !itemMap.has(slots.bottom)) missingCoreSlots.push('bottom');
  if (!slots.shoes || !itemMap.has(slots.shoes)) missingCoreSlots.push('shoes');

  const strengthsAr: string[] = [];
  const strengthsEn: string[] = [];
  const weaknessesAr: string[] = [];
  const weaknessesEn: string[] = [];

  if (items.length === 0) {
    return {
      totalScore: 0,
      criteria: [],
      harmonyType: 'neutral_anchored',
      harmonyLabelAr: '—',
      harmonyLabelEn: '—',
      ratio603010: { dominant: '#232426', secondary: '#EDE6D8', accent: '#B68A5B' },
      personalWeightRedistributed: !hasOptionalPersonalData(profile),
      strengthsAr: [],
      strengthsEn: [],
      weaknessesAr: ['اختر قطعة واحدة على الأقل لبدء التحليل.'],
      weaknessesEn: ['Select at least one garment to begin analysis.'],
      summaryAr: 'الإطلالة فارغة حاليًا.',
      summaryEn: 'The outfit is currently empty.',
      missingCoreSlots,
    };
  }

  // 1) Color Harmony (30%)
  const colorOrder: WardrobeItem[] = [];
  if (slots.outerwear && itemMap.has(slots.outerwear)) colorOrder.push(itemMap.get(slots.outerwear)!);
  if (slots.top && itemMap.has(slots.top)) colorOrder.push(itemMap.get(slots.top)!);
  if (slots.bottom && itemMap.has(slots.bottom)) colorOrder.push(itemMap.get(slots.bottom)!);
  if (slots.shoes && itemMap.has(slots.shoes)) colorOrder.push(itemMap.get(slots.shoes)!);
  for (const it of items) {
    if (!colorOrder.some((c) => c.id === it.id)) colorOrder.push(it);
  }
  const colorRes = evaluateColorHarmony(colorOrder.map((i) => i.primaryColor));
  let colorScore = colorRes.score;

  // Match global curated palette bonus
  let matchedPaletteName: string | undefined;
  let bestPalScore = 0;
  for (const pal of GLOBAL_PALETTES) {
    if (season !== 'all' && pal.season !== 'all' && pal.season !== season) continue;
    const hits = colorOrder.slice(0, 4).filter((it) =>
      pal.hexes.some((h) => deltaE(it.primaryColor.hex, h) < 26)
    ).length;
    const ratio = hits / Math.max(1, Math.min(4, colorOrder.length));
    if (ratio > bestPalScore) {
      bestPalScore = ratio;
      matchedPaletteName = pal.nameEn;
    }
  }
  if (bestPalScore >= 0.75) {
    colorScore = Math.min(10, colorScore + 0.35);
    strengthsAr.push(colorRes.noteAr);
    strengthsEn.push(colorRes.noteEn);
  } else if (colorScore >= 8.4) {
    strengthsAr.push(colorRes.noteAr);
    strengthsEn.push(colorRes.noteEn);
  } else {
    weaknessesAr.push(colorRes.noteAr);
    weaknessesEn.push(colorRes.noteEn);
  }

  // 2) Elegance & Visual Balance (20%)
  const styleMeta = STYLE_MAP[style];
  const formalities = items.map((i) => i.formality);
  const fSpread = formalities.length > 1 ? Math.max(...formalities) - Math.min(...formalities) : 0;
  let balanceScore = 9.0;

  if (missingCoreSlots.length > 0) {
    balanceScore -= missingCoreSlots.length * 1.6;
    weaknessesAr.push(`الإطلالة غير مكتملة: ينقصها ${missingCoreSlots.length} قطعة أساسية.`);
    weaknessesEn.push(`Incomplete look: missing ${missingCoreSlots.length} core piece(s).`);
  }
  if (fSpread <= 1) {
    balanceScore += 0.7;
    strengthsAr.push('انسجام مثالي في درجة الرسمية بين جميع القطع.');
    strengthsEn.push('Cohesive formality level across every garment.');
  } else if (fSpread === 2) {
    balanceScore -= 0.45;
  } else if (fSpread >= 3) {
    balanceScore -= 3.4;
    weaknessesAr.push('فجوة واضحة في درجة الرسمية (مثل دمج قطعة رياضية جدًا مع قطعة رسمية).');
    weaknessesEn.push('Formality clash between very casual and formal pieces.');
  }
  if (slots.outerwear && slots.top && slots.bottom && slots.shoes) {
    balanceScore += 0.3;
    strengthsAr.push('وجود طبقة خارجية (Layering) يرفع العمق البصري والأناقة.');
    strengthsEn.push('Thoughtful outerwear layering adds structural depth.');
  }
  // Pattern balance
  const loudPatterns = items.filter((i) =>
    ['striped', 'checked', 'plaid', 'printed', 'logo'].includes(i.pattern)
  );
  if (loudPatterns.length >= 2) {
    balanceScore -= 1.8;
    weaknessesAr.push('تكدس أكثر من نقشة بارزة يُضعف هدوء الإطلالة؛ اكتفِ بنقشة واحدة.');
    weaknessesEn.push('Multiple loud patterns compete; keep one statement pattern.');
  } else if (loudPatterns.length === 1 && !styleMeta.allowPrintedPatterns && (loudPatterns[0].pattern === 'printed' || loudPatterns[0].pattern === 'logo')) {
    balanceScore -= 1.8;
    weaknessesAr.push(`النقشة المطبوعة أو الشعار البارز لا يخدم طابع ${styleMeta.labelAr}.`);
    weaknessesEn.push(`Printed graphic/logo clashes with the ${styleMeta.labelEn} aesthetic.`);
  }
  balanceScore = Math.max(2, Math.min(10, Number(balanceScore.toFixed(1))));

  // 3) Cuts & Fabrics Harmony (15%)
  let cutFabricScore = 8.8;
  const topItem = slots.top ? itemMap.get(slots.top) : undefined;
  const botItem = slots.bottom ? itemMap.get(slots.bottom) : undefined;
  const outItem = slots.outerwear ? itemMap.get(slots.outerwear) : undefined;

  if (topItem && botItem) {
    const slimVsOver =
      (topItem.cut === 'slim' && botItem.cut === 'oversized') ||
      (topItem.cut === 'oversized' && botItem.cut === 'slim');
    if (slimVsOver && style !== 'streetwear') {
      cutFabricScore -= 1.8;
      weaknessesAr.push('عدم توازن واضح بين ضيق القطعة العلوية واتساع السفلية أو العكس.');
      weaknessesEn.push('Silhouette imbalance between slim and oversized proportions.');
    } else if (topItem.cut === 'tailored' || botItem.cut === 'tailored' || topItem.cut === botItem.cut) {
      cutFabricScore += 0.6;
      strengthsAr.push('تناسب متقن بين قصّات القطع العلوية والسفلية.');
      strengthsEn.push('Balanced silhouettes across top and bottom garments.');
    }
  }
  // Fabric seasonality mix (e.g. linen + wool fleece clash)
  const fabrics = new Set(items.map((i) => i.fabric));
  if (fabrics.has('linen') && (fabrics.has('fleece') || fabrics.has('cashmere'))) {
    cutFabricScore -= 2.2;
    weaknessesAr.push('تضارب موسمي في الخامات بين الكتان الصيفي والخامات الشتوية الثقيلة.');
    weaknessesEn.push('Seasonal fabric clash between summery linen and heavy winter weave.');
  }
  if (fabrics.size >= 2 && items.every((i) => styleMeta.preferredFabrics.includes(i.fabric) || i.fabric === 'unknown' || i.fabric === 'metal')) {
    cutFabricScore += 0.5;
    strengthsAr.push('تنوع راقٍ في ملمس الخامات يليق بمستوى الماركات الفاخرة.');
    strengthsEn.push('Rich tactile fabric variety reminiscent of luxury tailoring.');
  }
  if (outItem && topItem && outItem.category === 'blazers' && (topItem.category === 'hoodies' || topItem.category === 'sweatshirts') && style !== 'streetwear') {
    cutFabricScore -= 2.6;
    weaknessesAr.push('ارتداء هودي أو سويت شيرت ثقيل تحت بليزر رسمي يكسر أناقة القصة.');
    weaknessesEn.push('Layering a heavy hoodie/sweatshirt beneath a tailored blazer breaks silhouette polish.');
  }
  if (outItem && topItem && outItem.category === 'blazers' && topItem.cut === 'oversized') {
    cutFabricScore -= 1.2;
  }
  cutFabricScore = Math.max(2, Math.min(10, Number(cutFabricScore.toFixed(1))));

  // 4) Shoes, Watch, Belt & Accessories (15%)
  let accScore = 8.2;
  const shoes = slots.shoes ? itemMap.get(slots.shoes) : undefined;
  const belt = slots.belt ? itemMap.get(slots.belt) : undefined;
  const watch = slots.watch ? itemMap.get(slots.watch) : undefined;
  const bag = slots.bag ? itemMap.get(slots.bag) : undefined;
  const sun = slots.sunglasses ? itemMap.get(slots.sunglasses) : undefined;

  if (!shoes) {
    accScore = 4.0;
  } else {
    if (botItem && Math.abs(shoes.formality - botItem.formality) >= 2) {
      accScore -= 2.2;
      weaknessesAr.push('درجة رسمية الحذاء بعيدة عن البنطلون؛ استبداله سيرفع التماسك فورًا.');
      weaknessesEn.push('Footwear formality mismatches the trousers.');
    } else {
      accScore += 0.6;
    }

    if (belt) {
      const sG = colorGroup(shoes.primaryColor.hex);
      const bG = colorGroup(belt.primaryColor.hex);
      if (shoes.fabric === 'leather' || shoes.fabric === 'suede') {
        if (sG === bG || deltaE(shoes.primaryColor.hex, belt.primaryColor.hex) < 28) {
          accScore += 1.0;
          strengthsAr.push('تطابق كلاسيكي راقٍ بين لون الحذاء والحزام.');
          strengthsEn.push('Classic sartorial match between shoe and belt tones.');
        } else if ((sG === 'black' && bG === 'brown') || (sG === 'brown' && bG === 'black')) {
          accScore -= 2.6;
          weaknessesAr.push('يفضّل توحيد لون الحزام مع الحذاء الجلدي (تجنب الأسود مع البني).');
          weaknessesEn.push('Match leather belt tone to shoes (avoid black belt with brown shoes).');
        }
      }
    }
    if (watch) {
      accScore += 0.45;
    }
    if (bag) {
      accScore += 0.35;
    }
    if (sun && (season === 'summer' || season === 'all')) {
      accScore += 0.35;
    }
    if (shoes.formality >= 4 && !belt && botItem?.category === 'trousers') {
      accScore -= 0.4;
    }
  }
  accScore = Math.max(2, Math.min(10, Number(accScore.toFixed(1))));

  // 5) Season & Occasion Fit (10%)
  let seasonOccScore = 9.0;
  if (season !== 'all') {
    const mismatch = items.filter((i) => i.season !== 'all' && i.season !== season);
    if (mismatch.length > 0) {
      seasonOccScore -= mismatch.length * 2.6;
      weaknessesAr.push(
        `توجد ${mismatch.length} قطعة غير مناسبة تمامًا لموسم ${season === 'winter' ? 'الشتاء' : 'الصيف'}.`
      );
      weaknessesEn.push(
        `${mismatch.length} piece(s) are not ideal for ${season === 'winter' ? 'winter' : 'summer'}.`
      );
    } else {
      seasonOccScore += 0.7;
    }
  }
  const [occMin, occMax] = OCCASION_FORMALITY[occasion];
  const avgFormality = formalities.reduce((a, b) => a + b, 0) / formalities.length;
  if (avgFormality >= occMin - 0.35 && avgFormality <= occMax + 0.35) {
    seasonOccScore += 0.3;
  } else {
    seasonOccScore -= 2.2;
    weaknessesAr.push('مستوى رسمية الإطلالة يبتعد عن طبيعة المناسبة المختارة.');
    weaknessesEn.push('Overall formality deviates from the selected occasion.');
  }
  seasonOccScore = Math.max(2, Math.min(10, Number(seasonOccScore.toFixed(1))));

  // 6) Personal Fit (10%) — dynamically redistributed when omitted!
  const hasPersonal = hasOptionalPersonalData(profile);
  let personalScore = 9.0;
  let personalNoteAr = 'لم تُدخل بيانات الجسم أو البشرة الاختيارية؛ تم إعادة توزيع الوزن دون أي خصم.';
  let personalNoteEn = 'Optional profile details omitted; weight redistributed with zero penalty.';

  if (hasPersonal && profile) {
    const pParts: number[] = [];
    const notesAr: string[] = [];
    const notesEn: string[] = [];

    const skinRes = evaluateSkinToneCompatibility(
      colorOrder.map((i) => i.primaryColor),
      profile.skinTone,
      profile.skinUndertone
    );
    if (skinRes) {
      pParts.push(skinRes.score);
      notesAr.push(skinRes.noteAr);
      notesEn.push(skinRes.noteEn);
    }

    if (profile.preferredStyles.length > 0) {
      const styleHit = profile.preferredStyles.includes(style);
      pParts.push(styleHit ? 9.7 : 7.8);
      if (styleHit) {
        notesAr.push('يطابق الستايل المفضل في ملفك الشخصي.');
        notesEn.push('Aligns with your preferred personal style.');
      }
    }

    if (profile.preferredColors.length > 0) {
      const colorHit = items.some((i) =>
        profile.preferredColors.some((hex) => deltaE(i.primaryColor.hex, hex) < 22)
      );
      pParts.push(colorHit ? 9.5 : 8.0);
    }

    if (profile.bodyShape && topItem && botItem) {
      let bScore = 8.8;
      if (profile.bodyShape === 'broad' && topItem.pattern === 'solid') bScore = 9.5;
      if (profile.bodyShape === 'compact' && colorRes.type === 'tonal') bScore = 9.8;
      if (profile.bodyShape === 'slim' && (slots.outerwear || topItem.pattern === 'knit' || topItem.fabric === 'wool')) bScore = 9.6;
      if (profile.bodyShape === 'round' && topItem.primaryColor.lightness < 0.45) bScore = 9.6;
      pParts.push(bScore);
      notesAr.push('توازن القصة يتناسب مع شكل جسمك.');
      notesEn.push('Silhouette proportions flatter your body shape.');
    }

    if (pParts.length > 0) {
      personalScore = Number((pParts.reduce((a, b) => a + b, 0) / pParts.length).toFixed(1));
      personalNoteAr = notesAr.join(' ') || 'ملاءمة شخصية عالية.';
      personalNoteEn = notesEn.join(' ') || 'Strong personal alignment.';
    }
  }

  const baseCriteria: CriteriaScore[] = [
    {
      id: 'color',
      labelAr: 'تناسق الألوان',
      labelEn: 'Color Harmony',
      baseWeight: 30,
      effectiveWeight: hasPersonal ? 30 : Number(((30 / 90) * 100).toFixed(1)),
      score: Number(colorScore.toFixed(1)),
      active: true,
      noteAr: colorRes.noteAr,
      noteEn: colorRes.noteEn,
    },
    {
      id: 'balance',
      labelAr: 'الأناقة والتوازن البصري',
      labelEn: 'Elegance & Visual Balance',
      baseWeight: 20,
      effectiveWeight: hasPersonal ? 20 : Number(((20 / 90) * 100).toFixed(1)),
      score: balanceScore,
      active: true,
      noteAr: fSpread <= 1 ? 'تناغم ممتاز في درجة الرسمية.' : 'راجع توازن الرسمية والنقشات.',
      noteEn: fSpread <= 1 ? 'Seamless formality cohesion.' : 'Watch formality and pattern tension.',
    },
    {
      id: 'cutFabric',
      labelAr: 'تناسق القصات والخامات',
      labelEn: 'Cuts & Fabrics',
      baseWeight: 15,
      effectiveWeight: hasPersonal ? 15 : Number(((15 / 90) * 100).toFixed(1)),
      score: cutFabricScore,
      active: true,
      noteAr: 'مبني على تناسب الخامات والقصات مع الستايل.',
      noteEn: 'Based on texture interplay and silhouette fit.',
    },
    {
      id: 'accessories',
      labelAr: 'الأحذية والإكسسوارات',
      labelEn: 'Shoes & Accessories',
      baseWeight: 15,
      effectiveWeight: hasPersonal ? 15 : Number(((15 / 90) * 100).toFixed(1)),
      score: accScore,
      active: true,
      noteAr: shoes ? 'تم تقييم تناسق الحذاء والساعة والحزام.' : 'إضافة الحذاء ضرورية لإتمام التقييم.',
      noteEn: shoes ? 'Evaluated footwear, watch, and belt cohesion.' : 'Footwear is needed to complete the look.',
    },
    {
      id: 'seasonOccasion',
      labelAr: 'ملاءمة الموسم والمناسبة',
      labelEn: 'Season & Occasion',
      baseWeight: 10,
      effectiveWeight: hasPersonal ? 10 : Number(((10 / 90) * 100).toFixed(1)),
      score: seasonOccScore,
      active: true,
      noteAr: season === 'all' ? 'تقييم مناسب لجميع المواسم.' : `تقييم مخصص لموسم ${season === 'winter' ? 'الشتاء' : 'الصيف'}.`,
      noteEn: season === 'all' ? 'Scored for year-round wear.' : `Calibrated for ${season} conditions.`,
    },
    {
      id: 'personal',
      labelAr: 'ملاءمة الإطلالة لك',
      labelEn: 'Personal Fit',
      baseWeight: 10,
      effectiveWeight: hasPersonal ? 10 : 0,
      score: personalScore,
      active: hasPersonal,
      noteAr: personalNoteAr,
      noteEn: personalNoteEn,
    },
  ];

  const totalWeighted =
    baseCriteria.reduce((acc, c) => acc + c.score * c.effectiveWeight, 0) / 100;
  const totalScore = Math.max(1, Math.min(10, Number(totalWeighted.toFixed(1))));

  const summaryAr =
    totalScore >= 9
      ? 'إطلالة استثنائية بمستوى ستايلست عالمي — جاهزة للتنفيذ فورًا.'
      : totalScore >= 7.8
      ? 'إطلالة أنيقة ومتماسكة جدًا مع مساحة بسيطة للارتقاء إلى الكمال.'
      : totalScore >= 6.5
      ? 'إطلالة مقبولة ولكنها تحتاج تعديلًا واحدًا أو اثنين لرفع التناغم.'
      : 'الإطلالة تعاني من تعارضات واضحة في الألوان أو الخامات أو الرسمية.';

  const summaryEn =
    totalScore >= 9
      ? 'Exceptional editorial-grade look — effortlessly cohesive.'
      : totalScore >= 7.8
      ? 'Polished, sharp ensemble with minor room to reach perfection.'
      : totalScore >= 6.5
      ? 'Solid base that benefits from one or two targeted swaps.'
      : 'Noticeable friction in color, texture, or formality balance.';

  return {
    totalScore,
    criteria: baseCriteria,
    harmonyType: colorRes.type,
    harmonyLabelAr: colorRes.labelAr,
    harmonyLabelEn: colorRes.labelEn,
    ratio603010: colorRes.ratio603010,
    paletteMatch: matchedPaletteName,
    personalWeightRedistributed: !hasPersonal,
    strengthsAr: Array.from(new Set(strengthsAr)).slice(0, 4),
    strengthsEn: Array.from(new Set(strengthsEn)).slice(0, 4),
    weaknessesAr: Array.from(new Set(weaknessesAr)).slice(0, 4),
    weaknessesEn: Array.from(new Set(weaknessesEn)).slice(0, 4),
    summaryAr,
    summaryEn,
    missingCoreSlots,
  };
}
