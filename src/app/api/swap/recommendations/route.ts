import { NextRequest, NextResponse } from 'next/server';
import { getFoodProvider } from '@/lib/providers/factory';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';
import { evaluateCartSwaps } from '@/lib/swap-engine';
import type { DietPreference, MenuItem, Restaurant, SwapMode, UserGoal } from '@/lib/types';

function pickSearchKeyword(itemName: string): string {
  const lower = itemName.toLowerCase();
  for (const kw of [
    'biryani',
    'burger',
    'wrap',
    'roll',
    'pizza',
    'momo',
    'fries',
    'paneer',
    'chicken',
    'dal',
    'chole',
    'rajma',
    'rice',
    'coffee',
    'lassi',
  ]) {
    if (lower.includes(kw)) return kw;
  }
  const firstWord = lower.replace(/[^a-z\s]/g, '').trim().split(/\s+/)[0];
  return firstWord && firstWord.length >= 3 ? firstWord : 'paneer';
}

export async function GET(req: NextRequest) {
  const { session } = await readSession();
  const provider = getFoodProvider(session);

  const modeParam = req.nextUrl.searchParams.get('mode') as SwapMode | null;
  const dietParam = req.nextUrl.searchParams.get('diet') as DietPreference | null;
  const goalParam = req.nextUrl.searchParams.get('goal') as UserGoal | null;

  const effectiveConfig = {
    ...session.swapConfig,
    mode: modeParam ?? session.swapConfig.mode,
    diet: dietParam ?? session.swapConfig.diet,
    goal: goalParam ?? session.swapConfig.goal,
  };

  try {
    const cart = await provider.getCart();
    if (!cart.items.length || !cart.restaurantId) {
      const res = NextResponse.json({
        mode: effectiveConfig.mode,
        goal: effectiveConfig.goal,
        diet: effectiveConfig.diet,
        provider: provider.mode,
        featured: null,
        allItems: [],
        evaluatedAt: new Date().toISOString(),
      });
      return attachSessionCookie(res, session);
    }

    const loc = { lat: 28.6815, lng: 77.2065, addressId: session.selectedAddressId };
    const keyword =
      provider.mode === 'mock'
        ? ''
        : pickSearchKeyword(cart.items[0].name);

    const restaurants: Restaurant[] = await provider
      .searchRestaurants(keyword, loc)
      .catch(() => []);

    let candidates: MenuItem[] = [];
    if (effectiveConfig.mode === 'mode_a') {
      candidates = await provider.getMenu(cart.restaurantId);
    } else {
      // Mode B: fetch both dish-matched nearby options AND same-restaurant options
      // so Mode B always evaluates both same & cross-restaurant candidates cleanly.
      const [nearby, sameRest] = await Promise.all([
        provider
          .searchMenu(
            keyword,
            loc,
            undefined,
            effectiveConfig.diet === 'veg' ? true : undefined
          )
          .catch(() => [] as MenuItem[]),
        provider.getMenu(cart.restaurantId).catch(() => [] as MenuItem[]),
      ]);
      const seen = new Set<string>();
      for (const item of [...nearby, ...sameRest]) {
        const k = `${item.restaurant_id}:${item.menu_item_id || item.name}`;
        if (seen.has(k)) continue;
        seen.add(k);
        candidates.push(item);
      }
    }

    const result = evaluateCartSwaps(cart, restaurants, candidates, effectiveConfig);
    const res = NextResponse.json(result);
    return attachSessionCookie(res, session);
  } catch (err) {
    const res = NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to compute swaps' },
      { status: 500 }
    );
    return attachSessionCookie(res, session);
  }
}
