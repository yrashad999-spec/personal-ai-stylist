import { CATEGORY_MAP } from '../data/categories';
import { CAPSULE_ESSENTIALS } from '../data/shoppingCatalog';
import { Season, ShoppingRecommendation, StyleSchoolId, WardrobeItem } from '../types';
import { deltaE } from './colorTheory';

/**
 * Ranks high-ROI missing menswear pieces based on how many NEW harmonious
 * outfits they unlock with the garments the user already owns.
 */
export function computeShoppingRecommendations(
  items: WardrobeItem[],
  season: Season,
  preferredStyles: StyleSchoolId[] = []
): ShoppingRecommendation[] {
  const recs: ShoppingRecommendation[] = [];

  for (const ess of CAPSULE_ESSENTIALS) {
    if (season !== 'all' && ess.season !== 'all' && ess.season !== season) continue;

    // Check if user already owns an equivalent piece in same category + similar color
    const alreadyOwned = items.some(
      (it) =>
        it.category === ess.category && deltaE(it.primaryColor.hex, ess.colorHex) < 26
    );
    if (alreadyOwned) continue;

    const essSlot = CATEGORY_MAP[ess.category].slot;
    const compatibleItems = items.filter((it) => {
      if (it.slot === essSlot) return false;
      if (season !== 'all' && it.season !== 'all' && it.season !== season) return false;
      const formalityOk = Math.abs(it.formality - ess.formality) <= 1.5;
      const colorOk =
        it.primaryColor.isNeutral ||
        deltaE(it.primaryColor.hex, ess.colorHex) < 38 ||
        ess.colorHex === '#FFFFFF' ||
        ess.colorHex === '#F6F2EA' ||
        ess.colorHex === '#EDE6D8';
      return formalityOk && colorOk;
    });

    const styleBonus = preferredStyles.some((s) => ess.styles.includes(s)) ? 1.5 : 1;
    const categoryMissing = !items.some((it) => it.category === ess.category);
    const unlockedEstimate =
      items.length === 0
        ? ess.category === 'shirts' || ess.category === 'trousers' || ess.category === 'shoes'
          ? 6
          : 4
        : Math.max(
            categoryMissing ? 3 : 1,
            Math.round(compatibleItems.length * (categoryMissing ? 1.15 : 0.65) * styleBonus)
          );

    const priority: ShoppingRecommendation['priority'] =
      categoryMissing && ['shirts', 'trousers', 'shoes', 'blazers'].includes(ess.category)
        ? 'essential'
        : unlockedEstimate >= 5
        ? 'high'
        : 'elevate';

    recs.push({
      id: ess.id,
      category: ess.category,
      titleAr: ess.titleAr,
      titleEn: ess.titleEn,
      colorHex: ess.colorHex,
      colorNameAr: ess.colorNameAr,
      colorNameEn: ess.colorNameEn,
      fabric: ess.fabric,
      formality: ess.formality,
      season: ess.season,
      styles: ess.styles,
      unlockedOutfits: unlockedEstimate,
      avgScoreBoost: categoryMissing ? 0.9 : 0.5,
      priority,
      reasonAr: ess.whyAr,
      reasonEn: ess.whyEn,
      pairsWithIds: compatibleItems.slice(0, 4).map((i) => i.id),
    });
  }

  recs.sort((a, b) => {
    const pRank = { essential: 3, high: 2, elevate: 1 };
    if (pRank[b.priority] !== pRank[a.priority]) return pRank[b.priority] - pRank[a.priority];
    return b.unlockedOutfits - a.unlockedOutfits;
  });

  return recs.slice(0, 8);
}
