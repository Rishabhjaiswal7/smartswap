export type SwapMode = 'mode_a' | 'mode_b';
export type DietPreference = 'any' | 'veg' | 'non_veg';
export type UserGoal = 'balanced' | 'high_protein' | 'calorie_control';
export type DataProviderMode = 'mock' | 'swiggy_mcp';
export type ExperimentVariant = 'treatment' | 'control';

export type NutrientStatus = 'restaurant_verified' | 'estimated' | 'unavailable';

export interface NutrientValue {
  value: number | null;
  unit: string;
  status: NutrientStatus;
  source?: string;
}

export interface ServingBasis {
  size: string;
  grams: number;
}

export interface NutritionRecord {
  dishKey: string;
  displayName: string;
  aliases: string[];
  category:
    | 'burger'
    | 'wrap'
    | 'roll'
    | 'biryani'
    | 'rice_bowl'
    | 'paneer_dish'
    | 'curry_combo'
    | 'pizza'
    | 'roti_dal'
    | 'snack'
    | 'beverage';
  diet: 'veg' | 'non_veg' | 'egg';
  serving: ServingBasis;
  nutrients: {
    calories: NutrientValue;
    protein: NutrientValue;
    carbs: NutrientValue;
    fat: NutrientValue;
    saturatedFat: NutrientValue;
    sugar: NutrientValue;
    fibre: NutrientValue;
  };
}

export interface Loc {
  lat: number;
  lng: number;
  addressId?: string;
}

export interface Address {
  id: string;
  label: string;
  addressLine: string;
  area: string;
  city: string;
  lat: number;
  lng: number;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisines: string[];
  avgRating: number;
  ratingCount?: string;
  deliveryTimeMinutes: number;
  distanceKm: number;
  costForTwo: number;
  area: string;
  availabilityStatus: 'OPEN' | 'CLOSED' | 'UNAVAILABLE';
  veg: boolean;
  offerText?: string;
  image?: string;
  accentColor?: string;
  deliveryCharge?: number;
}

export interface MenuItemVariant {
  groupId: string;
  variantId: string;
  name: string;
  price: number;
}

export interface MenuItem {
  menu_item_id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  isVeg: boolean;
  inStock: boolean;
  isBestseller?: boolean;
  rating?: number;
  ratingCount?: number;
  restaurant_id: string;
  restaurant_name?: string;
  restaurant_rating?: number;
  deliveryTimeMinutes?: number;
  deliveryCharge?: number;
  availabilityStatus?: 'OPEN' | 'CLOSED' | 'UNAVAILABLE';
  image?: string;
  variants?: MenuItemVariant[];
  nutrition?: NutritionRecord | null;
}

export interface CartLine {
  menu_item_id: string;
  name: string;
  quantity: number;
  price: number;
  isVeg: boolean;
  restaurant_id: string;
  variant?: MenuItemVariant;
  description?: string;
  image?: string;
}

export interface CartPricing {
  item_total: number;
  delivery_charge: number;
  taxes_and_charges: number;
  to_pay: number;
}

export interface Cart {
  restaurantId: string | null;
  restaurantName: string | null;
  restaurantArea?: string;
  restaurantRating?: number;
  deliveryTimeMinutes: number | null;
  items: CartLine[];
  pricing: CartPricing;
  provider: DataProviderMode;
  lastSyncedAt: string;
}

export interface SwapConfig {
  mode: SwapMode;
  diet: DietPreference;
  goal: UserGoal;
  variant: ExperimentVariant;
  showStreakChip: boolean;
  modeA: {
    maxPricePct: number; // e.g., 0.10 = 10%
    maxEtaDeltaMin: number; // e.g., 5
  };
  modeB: {
    maxPriceAbsInr: number; // e.g., 20
    maxEtaDeltaMin: number; // e.g., 10
    minRestaurantRating: number; // e.g., 4.0
  };
  thresholds: {
    minProteinGainG: number; // 5g
    minFibreGainG: number; // 2g
    minSugarDropG: number; // 5g
    minSatFatDropG: number; // 3g
    minCalorieDropPct: number; // 0.10 = 10%
    maxCalorieRiseGuardPct: number; // 0.10 = 10%
  };
  weights: {
    nutritionGain: number; // 0.45
    priceFit: number; // 0.25
    etaFit: number; // 0.15
    relevance: number; // 0.15
  };
}

export interface NutrientDiff {
  key: keyof NutritionRecord['nutrients'];
  label: string;
  unit: string;
  originalValue: number | null;
  alternativeValue: number | null;
  delta: number | null;
  originalStatus: NutrientStatus;
  alternativeStatus: NutrientStatus;
  source?: string;
  direction: 'better' | 'worse' | 'neutral' | 'unavailable';
  isMeaningful: boolean;
}

export interface SwapHighlight {
  metric: string;
  text: string;
  delta: number;
  unit: string;
  kind: 'positive' | 'neutral' | 'tradeoff';
}

export interface SwapScoreBreakdown {
  total: number;
  nutritionGain: number;
  priceFit: number;
  etaFit: number;
  relevance: number;
}

export interface SwapCandidate {
  id: string;
  tier: 1 | 2;
  matchType?: 'similar' | 'different_same_qty';
  servingLabel?: string;
  originalItem: CartLine;
  originalNutrition: NutritionRecord;
  alternativeItem: MenuItem;
  alternativeNutrition: NutritionRecord;
  restaurant: Restaurant;
  isCrossRestaurant: boolean;
  priceDelta: number;
  priceDeltaPct: number;
  totalBillOriginal: number;
  totalBillAlternative: number;
  totalBillDelta: number;
  etaOriginal: number;
  etaAlternative: number;
  etaDelta: number;
  objectiveMet: string;
  explanation: string;
  highlights: SwapHighlight[];
  diffs: NutrientDiff[];
  score: SwapScoreBreakdown;
  streakPointsBonus: number;
}

export interface SwapFilterDiagnostic {
  itemName: string;
  restaurantName: string;
  passed: boolean;
  reasons: string[];
}

export interface ItemSwapResult {
  originalItem: CartLine;
  originalNutrition: NutritionRecord | null;
  status: 'recommended' | 'no_nutrition_data' | 'no_suitable_alternative';
  statusMessage: string;
  primary: SwapCandidate | null;
  moreOptions: SwapCandidate[];
  candidatesEvaluated: number;
  diagnostics: SwapFilterDiagnostic[];
}

export interface SwapRecommendationResponse {
  mode: SwapMode;
  goal: UserGoal;
  diet: DietPreference;
  provider: DataProviderMode;
  featured: ItemSwapResult | null;
  allItems: ItemSwapResult[];
  evaluatedAt: string;
}

export type AnalyticsEventType =
  | 'card_impression'
  | 'compare_open'
  | 'swap_confirm'
  | 'swap_cancel'
  | 'keep_original'
  | 'no_alternative';

export interface AnalyticsEvent {
  id: string;
  type: AnalyticsEventType;
  timestamp: string;
  mode: SwapMode;
  goal: UserGoal;
  originalItemName?: string;
  alternativeItemName?: string;
  priceDelta?: number;
  etaDelta?: number;
  isCrossRestaurant?: boolean;
  provider: DataProviderMode;
}

export interface McpToolLog {
  id: string;
  timestamp: string;
  tool: string;
  provider: DataProviderMode;
  durationMs: number;
  ok: boolean;
  summary: string;
  request?: unknown;
  responsePreview?: unknown;
  error?: string;
}

export interface McpToolInfo {
  name: string;
  description: string;
  blocked?: boolean;
  blockedReason?: string;
  inputSchema?: unknown;
}

export interface AuthStatus {
  provider: DataProviderMode;
  connected: boolean;
  mcpUrl: string;
  clientRegistered: boolean;
  tokenExpiresAt: string | null;
  lastError: string | null;
  phoneMasked?: string;
  fallbackActive: boolean;
}
