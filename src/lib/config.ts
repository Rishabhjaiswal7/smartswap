import type { SwapConfig } from './types';

export const DEFAULT_SWAP_CONFIG: SwapConfig = {
  mode: 'mode_a',
  diet: 'any',
  goal: 'balanced',
  variant: 'treatment',
  showStreakChip: true,
  modeA: {
    maxPricePct: 0.1, // ±10% of original price
    maxEtaDeltaMin: 5, // up to +5 min
  },
  modeB: {
    maxPriceAbsInr: 20, // ±₹20
    maxEtaDeltaMin: 10, // ±10 min
    minRestaurantRating: 4.0,
  },
  thresholds: {
    minProteinGainG: 5, // >= +5 g protein
    minFibreGainG: 2, // >= +2 g fibre
    minSugarDropG: 5, // <= -5 g sugar
    minSatFatDropG: 3, // <= -3 g saturated fat
    minCalorieDropPct: 0.1, // >= 10% fewer calories (calorie_control goal)
    maxCalorieRiseGuardPct: 0.1, // calories cannot rise >10% unless objective is protein
  },
  weights: {
    nutritionGain: 0.45,
    priceFit: 0.25,
    etaFit: 0.15,
    relevance: 0.15,
  },
};

export const CATEGORY_INTENT_GROUPS: Record<string, string[]> = {
  burger: ['burger', 'wrap', 'roll'],
  wrap: ['wrap', 'roll', 'burger'],
  roll: ['roll', 'wrap', 'burger'],
  biryani: ['biryani', 'rice_bowl', 'curry_combo'],
  rice_bowl: ['rice_bowl', 'biryani', 'curry_combo'],
  paneer_dish: ['paneer_dish', 'curry_combo', 'roti_dal', 'rice_bowl'],
  curry_combo: ['curry_combo', 'paneer_dish', 'roti_dal', 'rice_bowl'],
  roti_dal: ['roti_dal', 'curry_combo', 'paneer_dish'],
  pizza: ['pizza', 'wrap'],
  snack: ['snack', 'roll', 'wrap'],
  beverage: ['beverage'],
};

export const SWIGGY_MCP_URL =
  process.env.SWIGGY_MCP_URL || 'https://mcp.swiggy.com/food';

export const SWIGGY_OAUTH_REDIRECT_URI =
  process.env.SWIGGY_OAUTH_REDIRECT_URI || 'http://localhost:3000/api/auth/callback';

export const BLOCKED_MCP_TOOLS = new Set(['place_food_order']);

export const NUTRITION_DISCLAIMER =
  'Nutrition values shown are informational estimates based on IFCT 2017 (NIN), USDA FoodData Central, and standard recipe assumptions — not restaurant-verified data or medical/dietary advice.';

export const PROTOTYPE_SAFETY_NOTICE =
  'Smart Swap Prototype · Checkout stops here and no real order is placed.';
