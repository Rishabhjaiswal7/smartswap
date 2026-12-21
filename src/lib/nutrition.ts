import nutritionData from '@/data/nutrition.json';
import type { NutritionRecord } from './types';

const records = nutritionData as NutritionRecord[];

const FILLER_WORDS = new Set([
  'regular',
  'medium',
  'large',
  'small',
  'mini',
  'full',
  'half',
  'serving',
  'serves',
  'pcs',
  'pc',
  'piece',
  'pieces',
  'pack',
  'plate',
  'bowl',
  'single',
  'double',
  'special',
  'spl',
  'royal',
  'signature',
  'chef',
  'chefs',
  'style',
  'fresh',
  'hot',
  'classic',
  'original',
  'authentic',
  'famous',
  'best',
  'tasty',
  'delicious',
  'yummy',
  'super',
  'mega',
  'jumbo',
  'loaded',
  'extra',
  'spicy',
  'mild',
  'hyderabadi',
  'lucknowi',
  'mughlai',
  'delhi',
  'punjabi',
  'amritsari',
  'kolkata',
  'mumbai',
  'awadhi',
  'nawabi',
  'desi',
  'homestyle',
  'home',
  'handi',
  'matka',
  'clay',
  'boneless',
  'with',
  'and',
  'in',
  'of',
  'the',
  'raita',
  'salan',
  'chutney',
  'sauce',
  'dip',
]);

const DISH_TYPE_GROUPS: Array<{ words: string[]; categories: Set<string> }> = [
  { words: ['biryani', 'biriyani'], categories: new Set(['biryani']) },
  { words: ['burger', 'burgers'], categories: new Set(['burger']) },
  { words: ['wrap', 'wraps', 'roll', 'rolls', 'kathi', 'frankie'], categories: new Set(['wrap', 'roll']) },
  { words: ['pizza', 'pizzas'], categories: new Set(['pizza']) },
  { words: ['momo', 'momos', 'dumpling', 'dumplings'], categories: new Set(['snack']) },
  { words: ['fries', 'fry'], categories: new Set(['snack']) },
  { words: ['coffee', 'latte', 'mocha', 'cappuccino', 'espresso'], categories: new Set(['beverage']) },
  { words: ['lassi', 'chaas', 'buttermilk'], categories: new Set(['beverage']) },
  { words: ['pulao', 'pulav', 'rice', 'chawal', 'khichdi'], categories: new Set(['rice_bowl', 'biryani']) },
  { words: ['dal', 'daal'], categories: new Set(['curry_combo', 'roti_dal']) },
  { words: ['bhature', 'kulcha', 'chole', 'chana'], categories: new Set(['curry_combo', 'roti_dal', 'rice_bowl']) },
  { words: ['rajma'], categories: new Set(['rice_bowl', 'curry_combo']) },
  { words: ['paneer', 'kadai', 'kadhai', 'shahi', 'palak', 'makhani'], categories: new Set(['paneer_dish', 'curry_combo', 'biryani', 'rice_bowl', 'wrap', 'roll', 'burger', 'pizza', 'snack']) },
  { words: ['paratha', 'roti', 'naan'], categories: new Set(['roti_dal', 'curry_combo', 'paneer_dish']) },
  { words: ['corn'], categories: new Set(['snack']) },
];

const NON_VEG_MARKERS = ['chicken', 'mutton', 'lamb', 'beef', 'pork', 'fish', 'prawn', 'prawns', 'keema', 'gosht', 'murgh', 'meat'];
const EGG_MARKERS = ['egg', 'eggs', 'anda', 'omelette'];

function normalizeName(input: string): string {
  return input
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function coreTokens(input: string): string[] {
  return normalizeName(input)
    .split(' ')
    .filter((t) => t.length >= 2 && !FILLER_WORDS.has(t));
}

function detectDietFromName(tokens: string[]): 'non_veg' | 'egg' | 'veg' | 'unknown' {
  const set = new Set(tokens);
  if (NON_VEG_MARKERS.some((w) => set.has(w))) return 'non_veg';
  if (EGG_MARKERS.some((w) => set.has(w))) return 'egg';
  if (
    ['veg', 'veggie', 'vegetarian', 'paneer', 'aloo', 'soya', 'mushroom', 'gobi', 'dal', 'rajma', 'chole', 'palak', 'falafel', 'margherita'].some(
      (w) => set.has(w)
    )
  ) {
    return 'veg';
  }
  return 'unknown';
}

function detectAllowedCategories(tokens: string[]): Set<string> | null {
  const set = new Set(tokens);
  // Check most specific dish nouns first (before generic ingredients like paneer)
  for (const group of DISH_TYPE_GROUPS) {
    if (group.words.some((w) => set.has(w))) {
      return group.categories;
    }
  }
  return null;
}

export function getAllNutritionRecords(): NutritionRecord[] {
  return records;
}

/**
 * Matches a menu item name against our curated nutrition store by:
 * 1) Exact normalized name / alias match
 * 2) High-confidence Jaccard overlap
 * 3) Diet-safe, dish-type-locked core ingredient match (for live Swiggy names like
 *    "Special Paneer Hyderabadi Biryani" or "Classic Boneless Chicken Biryani")
 * Strictly returns null when no confident match exists (never fabricates data).
 */
export function matchNutritionRecord(dishName: string): NutritionRecord | null {
  const normalizedTarget = normalizeName(dishName);
  if (!normalizedTarget) return null;

  // 1. Exact normalized match against displayName, dishKey, or aliases
  for (const record of records) {
    if (normalizeName(record.displayName) === normalizedTarget) return record;
    if (normalizeName(record.dishKey.replace(/-/g, ' ')) === normalizedTarget) return record;
    for (const alias of record.aliases) {
      if (normalizeName(alias) === normalizedTarget) return record;
    }
  }

  const targetCore = coreTokens(dishName);
  if (targetCore.length === 0) return null;
  const targetCoreSet = new Set(targetCore);

  // Exclude intentionally unmapped / mystery demo items
  if (targetCoreSet.has('mystery') || targetCoreSet.has('box') && targetCoreSet.has('dip')) {
    return null;
  }

  // 2. High-confidence Jaccard match on core tokens
  let bestRecord: NutritionRecord | null = null;
  let bestJaccard = 0;

  for (const record of records) {
    const candidates = [record.displayName, ...record.aliases];
    for (const cand of candidates) {
      const candCore = coreTokens(cand);
      if (candCore.length === 0) continue;
      let intersection = 0;
      for (const tok of candCore) {
        if (targetCoreSet.has(tok)) intersection++;
      }
      const union = new Set([...targetCore, ...candCore]).size;
      const jaccard = intersection / union;
      if (jaccard > bestJaccard) {
        bestJaccard = jaccard;
        bestRecord = record;
      }
    }
  }

  if (bestJaccard >= 0.72 && bestRecord) return bestRecord;

  // 3. Diet-safe, dish-type-locked core ingredient match for real Swiggy dish names
  const inferredDiet = detectDietFromName(normalizeName(dishName).split(' '));
  const allowedCategories = detectAllowedCategories(targetCore);
  if (!allowedCategories) return null;

  let bestFuzzy: NutritionRecord | null = null;
  let bestFuzzyScore = 0;

  for (const record of records) {
    // Hard diet lock
    if (inferredDiet === 'non_veg' && record.diet !== 'non_veg') continue;
    if (inferredDiet === 'veg' && record.diet !== 'veg') continue;
    if (inferredDiet === 'egg' && record.diet !== 'egg') continue;

    // Hard dish-type category lock
    if (!allowedCategories.has(record.category)) continue;

    // Avoid opposite cooking-method mismatches (e.g. steamed vs fried)
    const recName = `${record.displayName} ${record.dishKey}`.toLowerCase();
    if (targetCoreSet.has('steamed') && recName.includes('fried') && !recName.includes('steamed')) {
      continue;
    }
    if (targetCoreSet.has('fried') && recName.includes('steamed') && !recName.includes('fried')) {
      continue;
    }

    // Score overlap against record's display name + aliases
    const candidates = [record.displayName, ...record.aliases];
    for (const cand of candidates) {
      const candCore = coreTokens(cand);
      if (candCore.length === 0) continue;

      let shared = 0;
      for (const tok of candCore) {
        if (targetCoreSet.has(tok)) shared++;
      }
      if (shared === 0) continue;

      const candRecall = shared / candCore.length;
      const targetRecall = shared / targetCore.length;

      // Require strong dish match: e.g. ["paneer", "biryani"] matches ["paneer", "tikka", "biryani"]
      // ("shared >= 2" OR single-word exact core hit like "fries" / "margherita")
      const strongEnough =
        (shared >= 2 && (candRecall >= 0.5 || targetRecall >= 0.5)) ||
        (candCore.length === 1 && shared === 1 && targetCore.length <= 2);

      if (!strongEnough) continue;

      const score = 0.6 * targetRecall + 0.4 * candRecall;
      if (score > bestFuzzyScore) {
        bestFuzzyScore = score;
        bestFuzzy = record;
      }
    }
  }

  return bestFuzzyScore >= 0.45 ? bestFuzzy : null;
}

export function hasUsableNutrition(record: NutritionRecord | null | undefined): boolean {
  if (!record) return false;
  const hasCalories = record.nutrients.calories.value !== null && record.nutrients.calories.status !== 'unavailable';
  const hasProtein = record.nutrients.protein.value !== null && record.nutrients.protein.status !== 'unavailable';
  return hasCalories && hasProtein;
}

export function formatNutrientDisplay(
  value: number | null,
  unit: string,
  status: string
): string {
  if (value === null || status === 'unavailable') return 'Not available';
  return `${Number.isInteger(value) ? value : value.toFixed(1)} ${unit}`;
}
