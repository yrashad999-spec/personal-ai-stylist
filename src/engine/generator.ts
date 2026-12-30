import { GLOBAL_PALETTES } from '../data/palettes';
import { STYLE_MAP } from '../data/styles';
import { OccasionId, Outfit, OutfitSlotsMap, Season, StyleSchoolId, UserProfile, WardrobeItem } from '../types';
import { colorGroup, deltaE } from './colorTheory';
import { evaluateOutfit } from './scorer';

function inferStyle(items: WardrobeItem[], preferred: StyleSchoolId[] = []): StyleSchoolId {
  const counts = new Map<StyleSchoolId, number>();
  for (const it of items) {
    for (const st of it.styles) {
      counts.set(st, (counts.get(st) || 0) + (preferred.includes(st) ? 1.6 : 1));
    }
  }
  let best: StyleSchoolId = preferred[0] || 'smart_casual';
  let bestVal = -1;
  for (const [st, v] of counts.entries()) {
    if (v > bestVal) {
      bestVal = v;
      best = st;
    }
  }
  return best;
}

function inferOccasion(items: WardrobeItem[]): OccasionId {
  const avgF = items.reduce((a, b) => a + b.formality, 0) / Math.max(1, items.length);
  const hasShorts = items.some((i) => i.category === 'shorts');
  const hasHoodie = items.some((i) => i.category === 'hoodies' || i.category === 'sweatshirts');
  const hasCoatOrBlazer = items.some((i) => i.category === 'blazers' || i.category === 'coats');
  if (avgF >= 4.2) return 'formal';
  if (hasCoatOrBlazer && avgF >= 3.3) return 'work';
  if (avgF >= 3.2) return 'evening';
  if (hasShorts) return 'weekend';
  if (hasHoodie) return 'casual';
  return 'casual';
}

function slotsSignature(slots: OutfitSlotsMap): string {
  return [slots.outerwear || '', slots.top || '', slots.bottom || '', slots.shoes || ''].join('|');
}

function overlapCount(a: OutfitSlotsMap, b: OutfitSlotsMap): number {
  const ka: (keyof OutfitSlotsMap)[] = ['outerwear', 'top', 'bottom', 'shoes'];
  return ka.filter((k) => a[k] && b[k] && a[k] === b[k]).length;
}

function bestMatchingAccessory(
  candidates: WardrobeItem[],
  baseItems: WardrobeItem[],
  shoes?: WardrobeItem
): WardrobeItem | undefined {
  if (candidates.length === 0) return undefined;
  let best: WardrobeItem | undefined;
  let bestScore = -1;
  for (const c of candidates) {
    let sc = 5;
    if (shoes && c.slot === 'belt') {
      const sG = colorGroup(shoes.primaryColor.hex);
      const bG = colorGroup(c.primaryColor.hex);
      if (sG === bG || deltaE(shoes.primaryColor.hex, c.primaryColor.hex) < 28) sc += 4;
      else if ((sG === 'black' && bG === 'brown') || (sG === 'brown' && bG === 'black')) sc -= 4;
    }
    const avgF = baseItems.reduce((a, b) => a + b.formality, 0) / Math.max(1, baseItems.length);
    sc -= Math.abs(c.formality - avgF);
    if (c.primaryColor.isNeutral) sc += 0.8;
    if (sc > bestScore) {
      bestScore = sc;
      best = c;
    }
  }
  return bestScore >= 3.2 ? best : undefined;
}

/**
 * Generates a curated magazine-grade selection of outfits from the user's REAL wardrobe.
 * Strictly avoids dumping Cartesian combinations — emphasizes quality, diversity, and editorial cohesion.
 */
export function generateCuratedOutfits(
  items: WardrobeItem[],
  userId: string,
  season: Season,
  profile?: UserProfile | null,
  maxCount = 12
): Outfit[] {
  if (items.length < 3) return [];

  const seasonalPool = items.filter(
    (it) => season === 'all' || it.season === 'all' || it.season === season
  );
  const tops = seasonalPool.filter((i) => i.slot === 'top');
  const bottoms = seasonalPool.filter((i) => i.slot === 'bottom');
  const shoesList = seasonalPool.filter((i) => i.slot === 'shoes');
  const outers = seasonalPool.filter((i) => i.slot === 'outerwear');
  const watches = seasonalPool.filter((i) => i.slot === 'watch');
  const belts = seasonalPool.filter((i) => i.slot === 'belt');
  const bags = seasonalPool.filter((i) => i.slot === 'bag');
  const sunglasses = seasonalPool.filter((i) => i.slot === 'sunglasses');
  const accessories = seasonalPool.filter((i) => i.slot === 'accessory');

  if (tops.length === 0 || bottoms.length === 0 || shoesList.length === 0) {
    return [];
  }

  const itemMap = new Map(items.map((i) => [i.id, i]));
  const rawCandidates: Outfit[] = [];

  // Limit candidate traversal cleanly for mobile speed even on large wardrobes
  const tSlice = tops.slice(0, 14);
  const bSlice = bottoms.slice(0, 10);
  const sSlice = shoesList.slice(0, 8);
  const oOptions: (WardrobeItem | undefined)[] = [undefined, ...outers.slice(0, 6)];

  for (const top of tSlice) {
    for (const bot of bSlice) {
      // Quick pre-filter: avoid absurd formality jump
      if (Math.abs(top.formality - bot.formality) >= 3) continue;
      for (const shoe of sSlice) {
        if (Math.abs(bot.formality - shoe.formality) >= 3) continue;
        for (const outer of oOptions) {
          if (outer && season === 'summer' && outer.season === 'winter') continue;
          if (outer && Math.abs(outer.formality - top.formality) >= 3) continue;

          const baseItems = [outer, top, bot, shoe].filter(Boolean) as WardrobeItem[];
          const slots: OutfitSlotsMap = {
            top: top.id,
            bottom: bot.id,
            shoes: shoe.id,
          };
          if (outer) slots.outerwear = outer.id;

          const watch = bestMatchingAccessory(watches, baseItems, shoe);
          if (watch) slots.watch = watch.id;
          const belt = bot.category === 'trousers' || bot.category === 'jeans'
            ? bestMatchingAccessory(belts, baseItems, shoe)
            : undefined;
          if (belt) slots.belt = belt.id;
          if (season === 'summer' || season === 'all') {
            const sun = bestMatchingAccessory(sunglasses, baseItems, shoe);
            if (sun) slots.sunglasses = sun.id;
          }
          const avgF = baseItems.reduce((a, b) => a + b.formality, 0) / baseItems.length;
          if (avgF >= 3) {
            const bag = bestMatchingAccessory(bags, baseItems, shoe);
            if (bag) slots.bag = bag.id;
          }
          const acc = bestMatchingAccessory(accessories, baseItems, shoe);
          if (acc && baseItems.length <= 4) slots.accessory = acc.id;

          const allUsed = Object.values(slots)
            .map((id) => (id ? itemMap.get(id) : undefined))
            .filter(Boolean) as WardrobeItem[];

          const style = inferStyle(allUsed, profile?.preferredStyles);
          const occasion = inferOccasion(allUsed);
          const evaluation = evaluateOutfit(slots, itemMap, { season, occasion, style, profile });

          // Quality gate: discard mediocre / incoherent outfits!
          if (evaluation.totalScore < 7.2) continue;

          const pal = GLOBAL_PALETTES.find((p) => p.nameEn === evaluation.paletteMatch);
          const styleMeta = STYLE_MAP[style];

          rawCandidates.push({
            id: `ai_${slotsSignature(slots)}`,
            userId,
            nameAr: pal ? `${pal.nameAr}` : `${styleMeta.labelAr}`,
            nameEn: pal ? `${pal.nameEn}` : `${styleMeta.labelEn} Look`,
            slots,
            season,
            occasion,
            style,
            paletteNameAr: pal?.nameAr,
            paletteNameEn: pal?.nameEn,
            paletteHexes: Array.from(
              new Set(allUsed.slice(0, 4).map((x) => x.primaryColor.hex))
            ),
            evaluation,
            isFavorite: false,
            source: 'ai_curated',
            createdAt: Date.now(),
          });
        }
      }
    }
  }

  // Sort strictly highest-scoring first
  rawCandidates.sort((a, b) => b.evaluation.totalScore - a.evaluation.totalScore);

  // Diversity guard: avoid near-identical outfits repeating the same core trio
  const curated: Outfit[] = [];
  const usedCounts = new Map<string, number>();

  for (const cand of rawCandidates) {
    if (curated.length >= maxCount) break;
    const tooSimilar = curated.some((existing) => overlapCount(existing.slots, cand.slots) >= 3);
    if (tooSimilar) continue;
    // Soft cap so one hero shirt doesn't dominate every single suggestion
    const topId = cand.slots.top || '';
    if ((usedCounts.get(topId) || 0) >= 3 && tSlice.length >= 4) continue;

    curated.push(cand);
    usedCounts.set(topId, (usedCounts.get(topId) || 0) + 1);
  }

  return curated;
}
