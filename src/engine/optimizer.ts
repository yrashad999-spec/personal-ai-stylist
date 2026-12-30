import { CATEGORY_MAP } from '../data/categories';
import { OccasionId, OptimizationResult, OptimizationSwap, Outfit, OutfitSlot, OutfitSlotsMap, Season, StyleSchoolId, UserProfile, WardrobeItem } from '../types';
import { evaluateOutfit } from './scorer';

/**
 * AI Complete: preserves EVERY piece the user already chose and returns
 * the top 3 best complete outfits from the user's real wardrobe.
 */
export function aiCompleteOutfit(
  lockedSlots: OutfitSlotsMap,
  items: WardrobeItem[],
  userId: string,
  options: {
    season?: Season;
    occasion?: OccasionId;
    style?: StyleSchoolId;
    profile?: UserProfile | null;
  } = {}
): Outfit[] {
  const { season = 'all', occasion = 'casual', style = 'smart_casual', profile } = options;
  const itemMap = new Map(items.map((i) => [i.id, i]));
  const pool = items.filter((i) => season === 'all' || i.season === 'all' || i.season === season);

  const pickList = (slot: OutfitSlot): (string | undefined)[] => {
    if (lockedSlots[slot] && itemMap.has(lockedSlots[slot]!)) {
      return [lockedSlots[slot]];
    }
    const candidates = pool.filter((i) => i.slot === slot);
    if (candidates.length === 0) return [undefined];
    return candidates.slice(0, 7).map((c) => c.id);
  };

  const outers = lockedSlots.outerwear ? [lockedSlots.outerwear] : [undefined, ...pool.filter((i) => i.slot === 'outerwear').slice(0, 4).map((i) => i.id)];
  const tops = pickList('top');
  const bottoms = pickList('bottom');
  const shoes = pickList('shoes');
  const watches = pool.filter((i) => i.slot === 'watch');
  const belts = pool.filter((i) => i.slot === 'belt');
  const sunglasses = pool.filter((i) => i.slot === 'sunglasses');
  const bags = pool.filter((i) => i.slot === 'bag');
  const accessories = pool.filter((i) => i.slot === 'accessory');

  const results: Outfit[] = [];

  for (const o of outers) {
    for (const t of tops) {
      for (const b of bottoms) {
        for (const s of shoes) {
          const slots: OutfitSlotsMap = { ...lockedSlots };
          if (o) slots.outerwear = o;
          if (t) slots.top = t;
          if (b) slots.bottom = b;
          if (s) slots.shoes = s;

          // Best optional accents
          const addBest = (slot: OutfitSlot, list: WardrobeItem[]) => {
            if (slots[slot] || list.length === 0) return;
            let bestId: string | undefined;
            let bestScore = evaluateOutfit(slots, itemMap, { season, occasion, style, profile }).totalScore;
            for (const cand of list.slice(0, 4)) {
              const test = { ...slots, [slot]: cand.id };
              const sc = evaluateOutfit(test, itemMap, { season, occasion, style, profile }).totalScore;
              if (sc >= bestScore) {
                bestScore = sc;
                bestId = cand.id;
              }
            }
            if (bestId) slots[slot] = bestId;
          };

          addBest('belt', belts);
          addBest('watch', watches);
          if (season === 'summer' || season === 'all') addBest('sunglasses', sunglasses);
          addBest('bag', bags);
          addBest('accessory', accessories);

          const evaluation = evaluateOutfit(slots, itemMap, { season, occasion, style, profile });
          const hexes = Object.values(slots)
            .map((id) => (id ? itemMap.get(id)?.primaryColor.hex : undefined))
            .filter(Boolean) as string[];

          results.push({
            id: `comp_${Date.now()}_${results.length}`,
            userId,
            nameAr: `تنسيق مُكمّل #${results.length + 1}`,
            nameEn: `AI Completed Look #${results.length + 1}`,
            slots,
            season,
            occasion,
            style,
            paletteHexes: Array.from(new Set(hexes)).slice(0, 4),
            evaluation,
            isFavorite: false,
            source: 'ai_completed',
            createdAt: Date.now(),
          });
        }
      }
    }
  }

  results.sort((a, b) => b.evaluation.totalScore - a.evaluation.totalScore);

  // Deduplicate top 3 so user gets meaningfully distinct options
  const top3: Outfit[] = [];
  for (const r of results) {
    if (top3.length >= 3) break;
    const dup = top3.some((e) => {
      const same = (['outerwear', 'top', 'bottom', 'shoes'] as OutfitSlot[]).filter(
        (k) => e.slots[k] === r.slots[k] && r.slots[k]
      ).length;
      return same >= 4;
    });
    if (!dup) {
      top3.push({
        ...r,
        nameAr: `اقتراح #${top3.length + 1} (${r.evaluation.totalScore}/10)`,
        nameEn: `Option #${top3.length + 1} (${r.evaluation.totalScore}/10)`,
      });
    }
  }
  return top3;
}

/**
 * AI Optimize: iteratively swaps/adds pieces from the user's actual wardrobe
 * toward 10/10, reporting honest deltas and explaining if 10/10 isn't reachable.
 */
export function aiOptimizeOutfit(
  initialSlots: OutfitSlotsMap,
  items: WardrobeItem[],
  options: {
    season?: Season;
    occasion?: OccasionId;
    style?: StyleSchoolId;
    profile?: UserProfile | null;
  } = {}
): OptimizationResult {
  const { season = 'all', occasion = 'casual', style = 'smart_casual', profile } = options;
  const itemMap = new Map(items.map((i) => [i.id, i]));
  const pool = items.filter((i) => season === 'all' || i.season === 'all' || i.season === season);

  const beforeEval = evaluateOutfit(initialSlots, itemMap, { season, occasion, style, profile });
  let currentSlots: OutfitSlotsMap = { ...initialSlots };
  let currentEval = beforeEval;
  const swaps: OptimizationSwap[] = [];

  const candidateSlots: OutfitSlot[] = [
    'top',
    'bottom',
    'shoes',
    'outerwear',
    'belt',
    'watch',
    'sunglasses',
    'bag',
    'accessory',
  ];

  // Greedy coordinate ascent up to 4 targeted swaps
  for (let round = 0; round < 4; round++) {
    if (currentEval.totalScore >= 9.95) break;
    let bestSwap: OptimizationSwap | null = null;
    let bestEval = currentEval;

    for (const slot of candidateSlots) {
      const candidates = pool.filter((i) => i.slot === slot && i.id !== currentSlots[slot]);
      for (const cand of candidates) {
        const trial: OutfitSlotsMap = { ...currentSlots, [slot]: cand.id };
        const trialEval = evaluateOutfit(trial, itemMap, { season, occasion, style, profile });
        const delta = Number((trialEval.totalScore - currentEval.totalScore).toFixed(1));
        if (delta > 0.09 && (!bestSwap || trialEval.totalScore > bestEval.totalScore)) {
          const prevItem = currentSlots[slot] ? itemMap.get(currentSlots[slot]!) : undefined;
          bestEval = trialEval;
          bestSwap = {
            slot,
            fromItemId: prevItem?.id,
            toItemId: cand.id,
            scoreDelta: delta,
            reasonAr: prevItem
              ? `استبدال ${CATEGORY_MAP[prevItem.category].labelAr} (${prevItem.primaryColor.nameAr}) بـ ${cand.nameAr || cand.name} لتحسين تناسق الألوان أو الرسمية.`
              : `إضافة ${cand.nameAr || cand.name} لاستكمال التوازن البصري للإطلالة.`,
            reasonEn: prevItem
              ? `Swap ${prevItem.primaryColor.nameEn} ${CATEGORY_MAP[prevItem.category].labelEn} for ${cand.nameEn || cand.name} to improve harmony & balance.`
              : `Add ${cand.nameEn || cand.name} to complete visual cohesion.`,
          };
        }
      }
    }

    if (!bestSwap) break;
    currentSlots = { ...currentSlots, [bestSwap.slot]: bestSwap.toItemId };
    currentEval = bestEval;
    swaps.push(bestSwap);
  }

  const reachedPerfect = currentEval.totalScore >= 9.8;
  let explanationAr = '';
  let explanationEn = '';

  if (swaps.length === 0) {
    if (reachedPerfect) {
      explanationAr = 'إطلالتك بالفعل في أعلى مستوى متاح داخل دولابك بتناسق استثنائي.';
      explanationEn = 'Your outfit already represents the peak synergy inside your wardrobe.';
    } else {
      explanationAr = `هذه أفضل نتيجة متاحة حاليًا من قطع دولابك (${currentEval.totalScore}/10). للوصول إلى 10/10، راجع مستشار التسوق لمعرفة القطعة الناقصة الأعلى تأثيرًا.`;
      explanationEn = `This is the honest maximum achievable with your current items (${currentEval.totalScore}/10). Check the Shopping Advisor for the highest-impact addition.`;
    }
  } else {
    explanationAr = reachedPerfect
      ? `تم رفع الإطلالة من ${beforeEval.totalScore}/10 إلى ${currentEval.totalScore}/10 عبر ${swaps.length} تعديلات ذكية.`
      : `تم تحسين الإطلالة بصدق من ${beforeEval.totalScore}/10 إلى ${currentEval.totalScore}/10 (أفضل نتيجة ممكنة باستخدام قطع دولابك الحالية).`;
    explanationEn = reachedPerfect
      ? `Elevated from ${beforeEval.totalScore}/10 to ${currentEval.totalScore}/10 across ${swaps.length} targeted refinements.`
      : `Honestly improved from ${beforeEval.totalScore}/10 to ${currentEval.totalScore}/10 (best achievable with your current wardrobe).`;
  }

  return {
    beforeSlots: initialSlots,
    afterSlots: currentSlots,
    beforeEval,
    afterEval: currentEval,
    swaps,
    reachedPerfect,
    explanationAr,
    explanationEn,
  };
}
