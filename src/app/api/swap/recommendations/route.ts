import { NextRequest, NextResponse } from 'next/server';
import { getFoodProvider } from '@/lib/providers/factory';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';
import { evaluateCartSwaps } from '@/lib/swap-engine';
import type { DietPreference, SwapMode, UserGoal } from '@/lib/types';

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
    const restaurants = await provider.searchRestaurants('', loc);

    const candidates =
      effectiveConfig.mode === 'mode_a'
        ? await provider.getMenu(cart.restaurantId)
        : await provider.searchMenu(
            '',
            loc,
            undefined,
            effectiveConfig.diet === 'veg' ? true : undefined
          );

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
