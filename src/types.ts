export type Language = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';
export type StudioBackdrop = 'white' | 'beige' | 'ivory' | 'original';
export type Season = 'winter' | 'summer' | 'all';
export type ItemSeason = 'winter' | 'summer' | 'all';

export type ScreenId =
  | 'welcome'
  | 'home'
  | 'wardrobe'
  | 'add'
  | 'outfits'
  | 'builder'
  | 'analysis'
  | 'tryon'
  | 'favorites'
  | 'shopping'
  | 'profile'
  | 'settings';

export type CategoryId =
  | 'tshirts_polos'
  | 'shirts'
  | 'sweatshirts'
  | 'hoodies'
  | 'knitwear'
  | 'jackets'
  | 'blazers'
  | 'coats'
  | 'trousers'
  | 'jeans'
  | 'shorts'
  | 'shoes'
  | 'watches'
  | 'belts'
  | 'bags'
  | 'sunglasses'
  | 'accessories';

export type OutfitSlot =
  | 'outerwear'
  | 'top'
  | 'bottom'
  | 'shoes'
  | 'watch'
  | 'belt'
  | 'bag'
  | 'sunglasses'
  | 'accessory';

export type StyleSchoolId =
  | 'old_money'
  | 'quiet_luxury'
  | 'smart_casual'
  | 'business_casual'
  | 'classic_menswear'
  | 'italian_style'
  | 'minimalist'
  | 'streetwear'
  | 'formal'
  | 'casual'
  | 'scandinavian'
  | 'european';

export type OccasionId =
  | 'casual'
  | 'work'
  | 'evening'
  | 'formal'
  | 'travel'
  | 'weekend';

export type GarmentCut = 'slim' | 'regular' | 'relaxed' | 'tailored' | 'oversized' | 'cropped';
export type GarmentPattern =
  | 'solid'
  | 'striped'
  | 'checked'
  | 'plaid'
  | 'herringbone'
  | 'knit'
  | 'printed'
  | 'textured'
  | 'logo';
export type GarmentFabric =
  | 'cotton'
  | 'linen'
  | 'wool'
  | 'cashmere'
  | 'denim'
  | 'leather'
  | 'suede'
  | 'silk'
  | 'polyester'
  | 'fleece'
  | 'metal'
  | 'unknown';

export type BodyShape =
  | 'slim'
  | 'athletic'
  | 'regular'
  | 'broad'
  | 'tall'
  | 'compact'
  | 'trapezoid'
  | 'round';

export type SkinTone = 'fair' | 'light' | 'olive' | 'medium' | 'tan' | 'deep';
export type SkinUndertone = 'cool' | 'neutral' | 'warm';

export type ColorTemperature = 'warm' | 'cool' | 'neutral';

export interface GarmentColor {
  hex: string;
  nameAr: string;
  nameEn: string;
  temperature: ColorTemperature;
  isNeutral: boolean;
  saturation: number; // 0..1
  lightness: number;  // 0..1
}

export interface WardrobeItem {
  id: string;
  userId: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  category: CategoryId;
  slot: OutfitSlot;
  originalImage: string;   // data URL (resized cleanly)
  cutoutImage: string;     // background-removed PNG/WebP data URL
  useCutout: boolean;
  studioBackdrop?: StudioBackdrop;
  cutoutSensitivity?: number;
  aiStudioEnhanced?: boolean;
  neuralCutoutDone?: boolean;
  primaryColor: GarmentColor;
  secondaryColors: GarmentColor[];
  cut: GarmentCut;
  pattern: GarmentPattern;
  fabric: GarmentFabric;
  formality: number;       // 1..5
  season: ItemSeason;
  styles: StyleSchoolId[];
  notes?: string;
  favorite?: boolean;
  brand?: string;
  dHash: string;           // 64-bit hex perceptual hash for duplicate detection
  confidence: number;      // 0..1
  needsConfirmation: boolean;
  analysisSource: 'on-device' | 'gemini-client' | 'gemini-server' | 'manual';
  createdAt: number;
  updatedAt: number;
}

export interface UserMeasurements {
  heightCm?: number;
  weightKg?: number;
  shoulderCm?: number;
  chestCm?: number;
  waistCm?: number;
  inseamCm?: number;
  shirtSize?: string;
  jacketSize?: string;
  shoeSize?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  pin?: string;            // Optional 4-digit privacy PIN on shared devices
  avatar?: string;         // Optional personal portrait (strictly on-device)
  tryOnPhotos: string[];   // Optional personal full/half-body photos for Try-On
  measurements: UserMeasurements;
  bodyShape?: BodyShape;
  skinTone?: SkinTone;
  skinUndertone?: SkinUndertone;
  preferredStyles: StyleSchoolId[];
  preferredColors: string[]; // hex strings
  language: Language;
  theme: ThemeMode;
  season: Season;
  onboardingCompleted: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CriteriaScore {
  id: 'color' | 'balance' | 'cutFabric' | 'accessories' | 'seasonOccasion' | 'personal';
  labelAr: string;
  labelEn: string;
  baseWeight: number;      // 30, 20, 15, 15, 10, 10
  effectiveWeight: number; // redistributed to sum 100 when personal omitted
  score: number;           // 0..10
  active: boolean;
  noteAr: string;
  noteEn: string;
}

export interface OutfitEvaluation {
  totalScore: number;      // 0..10 (rounded to 1 decimal)
  criteria: CriteriaScore[];
  harmonyType: 'monochromatic' | 'tonal' | 'analogous' | 'complementary' | 'neutral_anchored' | 'triadic' | 'clashing';
  harmonyLabelAr: string;
  harmonyLabelEn: string;
  ratio603010: { dominant: string; secondary: string; accent: string };
  paletteMatch?: string;
  personalWeightRedistributed: boolean;
  strengthsAr: string[];
  strengthsEn: string[];
  weaknessesAr: string[];
  weaknessesEn: string[];
  summaryAr: string;
  summaryEn: string;
  missingCoreSlots: OutfitSlot[];
}

export type OutfitSlotsMap = Partial<Record<OutfitSlot, string>>; // slot -> WardrobeItem.id

export interface Outfit {
  id: string;
  userId: string;
  nameAr: string;
  nameEn: string;
  slots: OutfitSlotsMap;
  season: Season;
  occasion: OccasionId;
  style: StyleSchoolId;
  paletteNameAr?: string;
  paletteNameEn?: string;
  paletteHexes: string[];
  evaluation: OutfitEvaluation;
  isFavorite: boolean;
  source: 'ai_curated' | 'manual' | 'ai_completed' | 'ai_optimized';
  notes?: string;
  createdAt: number;
}

export interface OptimizationSwap {
  slot: OutfitSlot;
  fromItemId?: string;
  toItemId: string;
  reasonAr: string;
  reasonEn: string;
  scoreDelta: number;
}

export interface OptimizationResult {
  beforeSlots: OutfitSlotsMap;
  afterSlots: OutfitSlotsMap;
  beforeEval: OutfitEvaluation;
  afterEval: OutfitEvaluation;
  swaps: OptimizationSwap[];
  reachedPerfect: boolean;
  explanationAr: string;
  explanationEn: string;
}

export interface ShoppingRecommendation {
  id: string;
  category: CategoryId;
  titleAr: string;
  titleEn: string;
  colorHex: string;
  colorNameAr: string;
  colorNameEn: string;
  fabric: GarmentFabric;
  formality: number;
  season: ItemSeason;
  styles: StyleSchoolId[];
  unlockedOutfits: number;
  avgScoreBoost: number;
  priority: 'essential' | 'high' | 'elevate';
  reasonAr: string;
  reasonEn: string;
  pairsWithIds: string[];
}

export interface AppAISettings {
  geminiApiKey: string;       // Strictly optional, stored locally on user's device only
  useServerProxy: boolean;
  autoRemoveBg: boolean;
  autoDetectDuplicates: boolean;
  enableHighQualityAnalysis: boolean;
  studioBackdrop: StudioBackdrop;
  studioShadow: boolean;
  autoAiStudio: boolean;
}
