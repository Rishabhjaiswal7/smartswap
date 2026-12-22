import { CATEGORY_INTENT_GROUPS } from './config';
import { hasUsableNutrition, matchNutritionRecord } from './nutrition';
import type {
  Cart,
  CartLine,
  DietPreference,
  ItemSwapResult,
  MenuItem,
  NutrientDiff,
  NutritionRecord,
  Restaurant,
  SwapCandidate,
  SwapConfig,
  SwapFilterDiagnostic,
  SwapHighlight,
  SwapRecommendationResponse,
  UserGoal,
} from './types';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function isDietCompatible(
  originalItem: CartLine,
  originalNut: NutritionRecord,
  candidateItem: MenuItem,
  candidateNut: NutritionRecord,
  dietPref: DietPreference
): boolean {
  // User explicitly asked for veg only (hard constraint)
  if (dietPref === 'veg' && (!candidateItem.isVeg || candidateNut.diet !== 'veg')) {
    return false;
  }
  // If user selected 'any' ("Match item"), veg stays veg (never surprise a veg order with non-veg)
  if (
    dietPref === 'any' &&
    (originalItem.isVeg || originalNut.diet === 'veg') &&
    (!candidateItem.isVeg || candidateNut.diet !== 'veg')
  ) {
    return false;
  }
  // When user explicitly selects 'non_veg', allow non-veg/egg alternatives too
  return true;
}

function isCategoryRelevant(
  originalCategory: string,
  candidateCategory: string
): boolean {
  if (originalCategory === candidateCategory) return true;
  const allowed = CATEGORY_INTENT_GROUPS[originalCategory] ?? [];
  return allowed.includes(candidateCategory);
}

/**
 * Checks if two dishes have a comparable serving quantity (e.g., both ~200-230g
 * single wraps/burgers, or both ~340-360g full bowls/combos). Prevents pairing a
 * beverage with a meal or a small snack with a full biryani.
 */
function hasSameServingQuantity(
  orig: NutritionRecord,
  cand: NutritionRecord
): boolean {
  // Keep beverages paired only with beverages
  if ((orig.category === 'beverage') !== (cand.category === 'beverage')) {
    return false;
  }

  const g1 = orig.serving.grams;
  const g2 = cand.serving.grams;
  if (g1 > 0 && g2 > 0) {
    const ratio = Math.min(g1, g2) / Math.max(g1, g2);
    if (ratio >= 0.72) return true;
  }

  // Fallback: match leading serving unit word (e.g. "1 bowl" vs "1 bowl")
  const normUnit = (s: string) =>
    s
      .toLowerCase()
      .replace(/\(.*?\)/g, '')
      .trim();
  const u1 = normUnit(orig.serving.size);
  const u2 = normUnit(cand.serving.size);
  return Boolean(u1 && u2 && u1 === u2);
}

function computeDiffs(
  original: NutritionRecord,
  alternative: NutritionRecord,
  config: SwapConfig
): NutrientDiff[] {
  const specs: Array<{
    key: keyof NutritionRecord['nutrients'];
    label: string;
    betterWhen: 'higher' | 'lower' | 'neutral';
    meaningfulThreshold: number;
    isPercent?: boolean;
  }> = [
    {
      key: 'calories',
      label: 'Calories',
      betterWhen: 'lower',
      meaningfulThreshold: config.thresholds.minCalorieDropPct,
      isPercent: true,
    },
    {
      key: 'protein',
      label: 'Protein',
      betterWhen: 'higher',
      meaningfulThreshold: config.thresholds.minProteinGainG,
    },
    {
      key: 'carbs',
      label: 'Carbohydrates',
      betterWhen: 'neutral',
      meaningfulThreshold: 10,
    },
    {
      key: 'fat',
      label: 'Total Fat',
      betterWhen: 'lower',
      meaningfulThreshold: 5,
    },
    {
      key: 'saturatedFat',
      label: 'Saturated Fat',
      betterWhen: 'lower',
      meaningfulThreshold: config.thresholds.minSatFatDropG,
    },
    {
      key: 'sugar',
      label: 'Sugar',
      betterWhen: 'lower',
      meaningfulThreshold: config.thresholds.minSugarDropG,
    },
    {
      key: 'fibre',
      label: 'Fibre',
      betterWhen: 'higher',
      meaningfulThreshold: config.thresholds.minFibreGainG,
    },
  ];

  return specs.map((spec) => {
    const o = original.nutrients[spec.key];
    const a = alternative.nutrients[spec.key];
    const missing =
      o.value === null ||
      a.value === null ||
      o.status === 'unavailable' ||
      a.status === 'unavailable';

    if (missing) {
      return {
        key: spec.key,
        label: spec.label,
        unit: o.unit || a.unit,
        originalValue: o.value,
        alternativeValue: a.value,
        delta: null,
        originalStatus: o.status,
        alternativeStatus: a.status,
        source: a.source || o.source,
        direction: 'unavailable',
        isMeaningful: false,
      };
    }

    const delta = round1((a.value as number) - (o.value as number));
    const absChange = spec.isPercent && (o.value as number) > 0
      ? Math.abs(delta) / (o.value as number)
      : Math.abs(delta);
    const isMeaningful = absChange >= spec.meaningfulThreshold && delta !== 0;

    let direction: NutrientDiff['direction'] = 'neutral';
    if (isMeaningful) {
      if (spec.betterWhen === 'higher') {
        direction = delta > 0 ? 'better' : 'worse';
      } else if (spec.betterWhen === 'lower') {
        direction = delta < 0 ? 'better' : 'worse';
      }
    }

    return {
      key: spec.key,
      label: spec.label,
      unit: o.unit,
      originalValue: o.value,
      alternativeValue: a.value,
      delta,
      originalStatus: o.status,
      alternativeStatus: a.status,
      source: a.source || o.source,
      direction,
      isMeaningful,
    };
  });
}

interface ImprovementCheck {
  passed: boolean;
  objectiveMet: string;
  gainScore: number;
  reasonIfFailed?: string;
}

function evaluateNutritionImprovement(
  diffs: NutrientDiff[],
  original: NutritionRecord,
  alternative: NutritionRecord,
  goal: UserGoal,
  config: SwapConfig
): ImprovementCheck {
  const byKey = new Map(diffs.map((d) => [d.key, d]));
  const proteinDelta = byKey.get('protein')?.delta ?? 0;
  const fibreDelta = byKey.get('fibre')?.delta ?? 0;
  const sugarDelta = byKey.get('sugar')?.delta ?? 0;
  const satFatDelta = byKey.get('saturatedFat')?.delta ?? 0;

  const origCal = original.nutrients.calories.value ?? 0;
  const altCal = alternative.nutrients.calories.value ?? 0;
  const calDeltaPct = origCal > 0 ? (altCal - origCal) / origCal : 0;

  const proteinMet = proteinDelta >= config.thresholds.minProteinGainG;
  const fibreMet = fibreDelta >= config.thresholds.minFibreGainG;
  const sugarMet = sugarDelta <= -config.thresholds.minSugarDropG;
  const satFatMet = satFatDelta <= -config.thresholds.minSatFatDropG;
  const calDropMet =
    goal === 'calorie_control' && calDeltaPct <= -config.thresholds.minCalorieDropPct;

  // Calorie guard: calories must not rise >10% unless objective is protein
  const objectiveIsProtein = proteinMet && (goal === 'high_protein' || goal === 'balanced');
  if (!objectiveIsProtein && calDeltaPct > config.thresholds.maxCalorieRiseGuardPct) {
    return {
      passed: false,
      objectiveMet: '',
      gainScore: 0,
      reasonIfFailed: `Calories rise by ${Math.round(calDeltaPct * 100)}% (>10% guard)`,
    };
  }

  // Goal-specific priority check
  if (goal === 'high_protein' && !proteinMet) {
    return {
      passed: false,
      objectiveMet: '',
      gainScore: 0,
      reasonIfFailed: `Protein gain ${proteinDelta >= 0 ? '+' : ''}${proteinDelta}g is below +${config.thresholds.minProteinGainG}g threshold`,
    };
  }

  if (goal === 'calorie_control' && !calDropMet) {
    return {
      passed: false,
      objectiveMet: '',
      gainScore: 0,
      reasonIfFailed: `Calorie change ${Math.round(calDeltaPct * 100)}% does not meet −10% calorie-control goal`,
    };
  }

  if (!proteinMet && !fibreMet && !sugarMet && !satFatMet && !calDropMet) {
    return {
      passed: false,
      objectiveMet: '',
      gainScore: 0,
      reasonIfFailed: 'No meaningful nutrition improvement over original',
    };
  }

  // Determine headline objective
  let objectiveMet = 'Balanced Upgrade';
  if (goal === 'high_protein' && proteinMet) objectiveMet = 'Higher Protein';
  else if (goal === 'calorie_control' && calDropMet) objectiveMet = 'Lower Calories';
  else if (proteinMet) objectiveMet = 'Higher Protein';
  else if (sugarMet) objectiveMet = 'Lower Sugar';
  else if (satFatMet) objectiveMet = 'Lower Saturated Fat';
  else if (fibreMet) objectiveMet = 'Higher Fibre';

  // Compute normalized nutrition_gain (0 to 1)
  const proteinNorm = clamp01(proteinDelta / 18);
  const fibreNorm = clamp01(fibreDelta / 6);
  const sugarNorm = clamp01(-sugarDelta / 20);
  const satFatNorm = clamp01(-satFatDelta / 10);
  const calNorm = clamp01(-calDeltaPct / 0.35);

  let gainScore = 0;
  if (goal === 'high_protein') {
    gainScore = 0.6 * proteinNorm + 0.15 * fibreNorm + 0.15 * satFatNorm + 0.1 * calNorm;
  } else if (goal === 'calorie_control') {
    gainScore = 0.5 * calNorm + 0.2 * proteinNorm + 0.15 * satFatNorm + 0.15 * sugarNorm;
  } else {
    gainScore = 0.35 * proteinNorm + 0.2 * satFatNorm + 0.15 * fibreNorm + 0.15 * sugarNorm + 0.15 * calNorm;
  }

  return {
    passed: true,
    objectiveMet,
    gainScore: clamp01(gainScore),
  };
}

/**
 * Generates an explanation sentence strictly from computed numeric differences.
 * Never uses unsupported words like "healthy", "diet-friendly", or "guilt-free".
 */
function buildExplanation(
  diffs: NutrientDiff[],
  priceDelta: number,
  etaDelta: number,
  isCrossRestaurant: boolean
): string {
  const byKey = new Map(diffs.map((d) => [d.key, d]));
  const nutParts: string[] = [];

  const protein = byKey.get('protein');
  if (protein?.delta !== null && protein?.delta !== undefined && protein.delta >= 5) {
    nutParts.push(`${protein.delta} g more protein`);
  }
  const sugar = byKey.get('sugar');
  if (sugar?.delta !== null && sugar?.delta !== undefined && sugar.delta <= -5) {
    nutParts.push(`${Math.abs(sugar.delta)} g less sugar`);
  }
  const satFat = byKey.get('saturatedFat');
  if (satFat?.delta !== null && satFat?.delta !== undefined && satFat.delta <= -3) {
    nutParts.push(`${Math.abs(satFat.delta)} g less saturated fat`);
  }
  const fibre = byKey.get('fibre');
  if (fibre?.delta !== null && fibre?.delta !== undefined && fibre.delta >= 2) {
    nutParts.push(`${fibre.delta} g more fibre`);
  }
  const cals = byKey.get('calories');
  if (cals?.delta !== null && cals?.delta !== undefined && cals.delta <= -45) {
    nutParts.push(`${Math.abs(Math.round(cals.delta))} fewer kcal`);
  }

  const primaryNut = nutParts.slice(0, 2).join(' and ') || 'measurable nutrient improvements';

  let pricePhrase = 'at the same price';
  if (priceDelta > 0) pricePhrase = `for ₹${priceDelta} more`;
  else if (priceDelta < 0) pricePhrase = `saving ₹${Math.abs(priceDelta)}`;

  let etaPhrase = 'with the same delivery time';
  if (etaDelta > 0) etaPhrase = `with delivery about ${etaDelta} min longer`;
  else if (etaDelta < 0) etaPhrase = `with delivery about ${Math.abs(etaDelta)} min faster`;

  const restSuffix = isCrossRestaurant ? ' from a nearby restaurant.' : '.';
  return `This option has ${primaryNut} ${pricePhrase}, ${etaPhrase}${restSuffix}`;
}

function buildHighlights(diffs: NutrientDiff[]): SwapHighlight[] {
  const highlights: SwapHighlight[] = [];
  for (const d of diffs) {
    if (d.delta === null || !d.isMeaningful) continue;
    if (d.key === 'protein' && d.delta >= 5) {
      highlights.push({
        metric: 'Protein',
        text: `+${d.delta}g protein`,
        delta: d.delta,
        unit: 'g',
        kind: 'positive',
      });
    } else if (d.key === 'calories' && d.delta <= -35) {
      highlights.push({
        metric: 'Calories',
        text: `${Math.round(d.delta)} kcal`,
        delta: d.delta,
        unit: 'kcal',
        kind: 'positive',
      });
    } else if (d.key === 'saturatedFat' && d.delta <= -3) {
      highlights.push({
        metric: 'Sat. Fat',
        text: `${d.delta}g sat fat`,
        delta: d.delta,
        unit: 'g',
        kind: 'positive',
      });
    } else if (d.key === 'sugar' && d.delta <= -5) {
      highlights.push({
        metric: 'Sugar',
        text: `${d.delta}g sugar`,
        delta: d.delta,
        unit: 'g',
        kind: 'positive',
      });
    } else if (d.key === 'fibre' && d.delta >= 2) {
      highlights.push({
        metric: 'Fibre',
        text: `+${d.delta}g fibre`,
        delta: d.delta,
        unit: 'g',
        kind: 'positive',
      });
    }
  }
  return highlights.slice(0, 3);
}

export function evaluateCartSwaps(
  cart: Cart,
  allRestaurants: Restaurant[],
  allMenuItems: MenuItem[],
  config: SwapConfig
): SwapRecommendationResponse {
  const restaurantMap = new Map(allRestaurants.map((r) => [r.id, r]));
  const currentRest = cart.restaurantId ? restaurantMap.get(cart.restaurantId) : undefined;

  const allItems: ItemSwapResult[] = [];

  for (const cartLine of cart.items) {
    const origNut = matchNutritionRecord(cartLine.name);
    if (!hasUsableNutrition(origNut) || !origNut) {
      allItems.push({
        originalItem: cartLine,
        originalNutrition: null,
        status: 'no_nutrition_data',
        statusMessage: `No nutrition data matched for "${cartLine.name}". Normal checkout continues unaffected.`,
        primary: null,
        moreOptions: [],
        candidatesEvaluated: 0,
        diagnostics: [],
      });
      continue;
    }

    const origEta = currentRest?.deliveryTimeMinutes ?? cart.deliveryTimeMinutes ?? 28;
    const origDeliveryCharge = currentRest?.deliveryCharge ?? cart.pricing.delivery_charge ?? 29;
    const origBill = cartLine.price * cartLine.quantity + origDeliveryCharge;

    const candidates: SwapCandidate[] = [];
    const diagnostics: SwapFilterDiagnostic[] = [];

    for (const candidate of allMenuItems) {
      if (candidate.menu_item_id === cartLine.menu_item_id) continue;
      if (candidate.name.toLowerCase() === cartLine.name.toLowerCase() && candidate.restaurant_id === cartLine.restaurant_id) {
        continue;
      }

      const isCrossRestaurant = candidate.restaurant_id !== cartLine.restaurant_id;

      // Mode A strictly excludes cross-restaurant options
      if (config.mode === 'mode_a' && isCrossRestaurant) {
        continue;
      }

      // On live MCP, search_menu may return items whose restaurant wasn't in search_restaurants.
      // Synthesize a minimal Restaurant object from candidate metadata when available.
      let candRest = restaurantMap.get(candidate.restaurant_id);
      if (!candRest && candidate.restaurant_id && (candidate.availabilityStatus ?? 'OPEN') === 'OPEN') {
        candRest = {
          id: candidate.restaurant_id,
          name: candidate.restaurant_name || (isCrossRestaurant ? 'Nearby Restaurant' : cart.restaurantName || 'Restaurant'),
          cuisines: [candidate.category || 'Food'],
          avgRating: candidate.restaurant_rating ?? 4.2,
          deliveryTimeMinutes: candidate.deliveryTimeMinutes ?? origEta,
          distanceKm: 2.0,
          costForTwo: 0,
          area: cart.restaurantArea || 'Nearby',
          availabilityStatus: 'OPEN',
          veg: candidate.isVeg,
          deliveryCharge: candidate.deliveryCharge ?? origDeliveryCharge,
          image: candidate.image,
        };
      }

      const reasons: string[] = [];

      // 1. Availability check
      if (!candidate.inStock) reasons.push('Out of stock');
      if (!candRest || candRest.availabilityStatus !== 'OPEN') {
        reasons.push(`Restaurant ${candRest?.availabilityStatus ?? 'UNAVAILABLE'}`);
      }

      // 2. Nutrition data check
      const candNut = candidate.nutrition ?? matchNutritionRecord(candidate.name);
      if (!hasUsableNutrition(candNut) || !candNut) {
        reasons.push('Missing usable nutrition data');
      }

      // 3. Food match check
      // Mode A: strictly same category / meal intent
      // Mode B: allow BOTH similar dishes AND different dishes with same serving quantity & similar price
      let matchType: 'similar' | 'different_same_qty' = 'similar';
      if (candNut) {
        const similar = isCategoryRelevant(origNut.category, candNut.category);
        if (config.mode === 'mode_a') {
          if (!similar) {
            reasons.push(`Category mismatch (${candNut.category} vs ${origNut.category})`);
          }
        } else {
          if (similar) {
            matchType = 'similar';
          } else if (hasSameServingQuantity(origNut, candNut)) {
            matchType = 'different_same_qty';
          } else {
            reasons.push(
              `Different dish & serving qty mismatch (${candNut.serving.grams}g vs ${origNut.serving.grams}g)`
            );
          }
        }
      }

      // 4. Hard diet compatibility
      if (candNut && !isDietCompatible(cartLine, origNut, candidate, candNut, config.diet)) {
        reasons.push('Diet compatibility conflict');
      }

      // 5. Price & ETA tolerances (skip strict price diff if live MCP item has price 0)
      const hasBothPrices = cartLine.price > 0 && candidate.price > 0;
      const priceDelta = hasBothPrices ? Math.round(candidate.price - cartLine.price) : 0;
      const priceDeltaPct = hasBothPrices ? Math.abs(priceDelta) / cartLine.price : 0;
      const candEta = candRest?.deliveryTimeMinutes ?? candidate.deliveryTimeMinutes ?? origEta;
      const etaDelta = candEta - origEta;
      const candDeliveryCharge = candRest?.deliveryCharge ?? origDeliveryCharge;
      const altBill = candidate.price * cartLine.quantity + candDeliveryCharge;
      const totalBillDelta = hasBothPrices ? Math.round(altBill - origBill) : 0;

      if (config.mode === 'mode_a') {
        if (hasBothPrices && priceDeltaPct > config.modeA.maxPricePct + 0.001) {
          reasons.push(`Price delta ${(priceDeltaPct * 100).toFixed(0)}% exceeds ±${Math.round(config.modeA.maxPricePct * 100)}%`);
        }
        if (etaDelta > config.modeA.maxEtaDeltaMin) {
          reasons.push(`ETA +${etaDelta} min exceeds +${config.modeA.maxEtaDeltaMin} min`);
        }
      } else {
        if (hasBothPrices && Math.abs(priceDelta) > config.modeB.maxPriceAbsInr) {
          reasons.push(`Price delta ₹${Math.abs(priceDelta)} exceeds ±₹${config.modeB.maxPriceAbsInr}`);
        }
        if (Math.abs(etaDelta) > config.modeB.maxEtaDeltaMin) {
          reasons.push(`ETA change ${etaDelta} min exceeds ±${config.modeB.maxEtaDeltaMin} min`);
        }
        if (candRest && candRest.avgRating < config.modeB.minRestaurantRating) {
          reasons.push(`Restaurant rating ${candRest.avgRating} below ${config.modeB.minRestaurantRating}`);
        }
        if (hasBothPrices && isCrossRestaurant && Math.abs(totalBillDelta) > config.modeB.maxPriceAbsInr + 10) {
          reasons.push(`Total bill delta incl. delivery (₹${totalBillDelta}) exceeds Mode B limit`);
        }
      }

      // 6. Nutrition improvement & calorie guard
      let diffs: NutrientDiff[] = [];
      let imp: ImprovementCheck | null = null;
      if (candNut && reasons.length === 0) {
        diffs = computeDiffs(origNut, candNut, config);
        imp = evaluateNutritionImprovement(diffs, origNut, candNut, config.goal, config);
        if (!imp.passed) {
          reasons.push(imp.reasonIfFailed || 'Insufficient nutrition gain');
        }
      }

      if (reasons.length > 0 || !candNut || !candRest || !imp) {
        if (isCategoryRelevant(origNut.category, candNut?.category ?? '')) {
          diagnostics.push({
            itemName: candidate.name,
            restaurantName: candRest?.name ?? 'Unknown',
            passed: false,
            reasons,
          });
        }
        continue;
      }

      // 7. Scoring
      // Mode A: Section 10.4 weights (0.45 nutrition, 0.25 price, 0.15 ETA, 0.15 relevance)
      // Mode B: Delivery Time FIRST -> Veg (hard filter above) -> Food / similar price & same quantity
      const priceMax =
        config.mode === 'mode_a'
          ? Math.max(1, cartLine.price * config.modeA.maxPricePct)
          : config.modeB.maxPriceAbsInr;
      const priceFit =
        priceDelta <= 0 ? 1 : clamp01(1 - priceDelta / (priceMax * 1.15));

      const etaMax =
        config.mode === 'mode_a'
          ? config.modeA.maxEtaDeltaMin
          : config.modeB.maxEtaDeltaMin;
      const etaFit =
        config.mode === 'mode_b'
          ? // Strongly reward faster or closer-ETA restaurants in Mode B
            clamp01(1 - (candEta - (origEta - etaMax)) / Math.max(1, etaMax * 2))
          : etaDelta <= 0
            ? 1
            : clamp01(1 - etaDelta / Math.max(1, etaMax + 2));

      const sameCategoryScore =
        origNut.category === candNut.category
          ? 0.55
          : matchType === 'similar'
            ? 0.42
            : 0.3;
      const ratingScore = clamp01((candRest.avgRating - 3.5) / 1.5) * 0.3;
      const bestsellerScore = candidate.isBestseller ? 0.15 : 0.05;
      const vegBonus =
        (cartLine.isVeg || config.diet === 'veg') && candRest.veg ? 0.08 : 0;
      const relevance = clamp01(sameCategoryScore + ratingScore + bestsellerScore + vegBonus);

      const total =
        config.mode === 'mode_b'
          ? 0.4 * etaFit +
            0.25 * imp.gainScore +
            0.2 * priceFit +
            0.15 * relevance
          : config.weights.nutritionGain * imp.gainScore +
            config.weights.priceFit * priceFit +
            config.weights.etaFit * etaFit +
            config.weights.relevance * relevance;

      diagnostics.push({
        itemName: candidate.name,
        restaurantName: candRest.name,
        passed: true,
        reasons: [
          `Passed (${matchType === 'similar' ? 'similar' : 'different · same qty'}, ETA ${candEta}m) · score ${total.toFixed(2)}`,
        ],
      });

      candidates.push({
        id: `${cartLine.menu_item_id}__to__${candidate.menu_item_id}`,
        tier: 2,
        matchType,
        servingLabel: `${candNut.serving.size} (${candNut.serving.grams}g)`,
        originalItem: cartLine,
        originalNutrition: origNut,
        alternativeItem: {
          ...candidate,
          restaurant_name: candRest.name,
          restaurant_rating: candRest.avgRating,
          deliveryTimeMinutes: candEta,
          deliveryCharge: candDeliveryCharge,
        },
        alternativeNutrition: candNut,
        restaurant: candRest,
        isCrossRestaurant,
        priceDelta,
        priceDeltaPct: round1(priceDeltaPct * 100),
        totalBillOriginal: Math.round(origBill),
        totalBillAlternative: Math.round(altBill),
        totalBillDelta,
        etaOriginal: origEta,
        etaAlternative: candEta,
        etaDelta,
        objectiveMet: imp.objectiveMet,
        explanation: buildExplanation(diffs, priceDelta, etaDelta, isCrossRestaurant),
        highlights: buildHighlights(diffs),
        diffs,
        score: {
          total: round1(total * 100) / 100,
          nutritionGain: round1(imp.gainScore * 100) / 100,
          priceFit: round1(priceFit * 100) / 100,
          etaFit: round1(etaFit * 100) / 100,
          relevance: round1(relevance * 100) / 100,
        },
        streakPointsBonus: isCrossRestaurant ? 15 : 10,
      });
    }

    // Sort order:
    // - Mode A: highest composite score first
    // - Mode B: Delivery Time FIRST (fastest ETA), then Veg purity (pure-veg tie-break for veg orders),
    //           then composite food/nutrition/price score
    if (config.mode === 'mode_b') {
      const wantsVeg = cartLine.isVeg || config.diet === 'veg';
      candidates.sort((a, b) => {
        if (a.etaAlternative !== b.etaAlternative) {
          return a.etaAlternative - b.etaAlternative;
        }
        if (wantsVeg && a.restaurant.veg !== b.restaurant.veg) {
          return a.restaurant.veg ? -1 : 1;
        }
        return b.score.total - a.score.total;
      });
    } else {
      candidates.sort((a, b) => b.score.total - a.score.total);
    }

    const deduped: SwapCandidate[] = [];
    const seenKeys = new Set<string>();
    for (const c of candidates) {
      const k = `${c.alternativeNutrition.dishKey}_${c.isCrossRestaurant ? c.restaurant.id : 'same'}`;
      if (seenKeys.has(k)) continue;
      seenKeys.add(k);
      deduped.push(c);
    }

    if (deduped.length === 0) {
      allItems.push({
        originalItem: cartLine,
        originalNutrition: origNut,
        status: 'no_suitable_alternative',
        statusMessage: `No ${config.mode === 'mode_a' ? 'same-restaurant' : 'nearby'} swap met your ${config.goal.replace('_', ' ')} & price/ETA rules for "${cartLine.name}".`,
        primary: null,
        moreOptions: [],
        candidatesEvaluated: diagnostics.length,
        diagnostics: diagnostics.slice(0, 8),
      });
      continue;
    }

    const primary: SwapCandidate = { ...deduped[0], tier: 1 };
    let moreOptions: SwapCandidate[];
    if (config.mode === 'mode_b') {
      // Ensure Tier 2 highlights a balanced mix of BOTH similar & different-dish (same qty) picks
      const rest = deduped.slice(1);
      const similarRest = rest.filter((c) => c.matchType === 'similar');
      const diffRest = rest.filter((c) => c.matchType === 'different_same_qty');
      const mixed: SwapCandidate[] = [];
      for (let i = 0; i < Math.max(similarRest.length, diffRest.length); i++) {
        if (primary.matchType === 'similar') {
          if (diffRest[i]) mixed.push(diffRest[i]);
          if (similarRest[i]) mixed.push(similarRest[i]);
        } else {
          if (similarRest[i]) mixed.push(similarRest[i]);
          if (diffRest[i]) mixed.push(diffRest[i]);
        }
      }
      moreOptions = mixed.slice(0, 4).map((c) => ({ ...c, tier: 2 }));
    } else {
      moreOptions = deduped.slice(1, 3).map((c) => ({ ...c, tier: 2 }));
    }

    allItems.push({
      originalItem: cartLine,
      originalNutrition: origNut,
      status: 'recommended',
      statusMessage: `${deduped.length} eligible swap${deduped.length === 1 ? '' : 's'} found.`,
      primary,
      moreOptions,
      candidatesEvaluated: diagnostics.length,
      diagnostics: diagnostics.slice(0, 10),
    });
  }

  // Show one card at a time, prioritized by highest score recommended item
  const recommended = allItems
    .filter((i) => i.status === 'recommended' && i.primary)
    .sort((a, b) => (b.primary!.score.total) - (a.primary!.score.total));

  const featured = recommended[0] ?? allItems[0] ?? null;

  return {
    mode: config.mode,
    goal: config.goal,
    diet: config.diet,
    provider: cart.provider,
    featured,
    allItems,
    evaluatedAt: new Date().toISOString(),
  };
}
