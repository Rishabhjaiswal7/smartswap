import { NextRequest, NextResponse } from 'next/server';
import { getFoodProvider } from '@/lib/providers/factory';
import { getDemoRestaurantById } from '@/lib/providers/mock-provider';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';

export async function GET(req: NextRequest) {
  const { session } = await readSession();
  const provider = getFoodProvider(session);
  const restaurantId = req.nextUrl.searchParams.get('restaurantId') ?? '';
  const q = req.nextUrl.searchParams.get('q') ?? '';
  const vegParam = req.nextUrl.searchParams.get('veg');
  const veg = vegParam === 'true' ? true : undefined;

  try {
    if (restaurantId && !q) {
      const items = await provider.getMenu(restaurantId);
      const restaurant =
        provider.mode === 'mock' ? getDemoRestaurantById(restaurantId) ?? null : null;
      const res = NextResponse.json({
        restaurant,
        items: veg ? items.filter((i) => i.isVeg) : items,
        provider: provider.mode,
      });
      return attachSessionCookie(res, session);
    }

    const items = await provider.searchMenu(
      q,
      { lat: 28.6815, lng: 77.2065, addressId: session.selectedAddressId },
      restaurantId || undefined,
      veg
    );
    const res = NextResponse.json({ items, provider: provider.mode });
    return attachSessionCookie(res, session);
  } catch (err) {
    const res = NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load menu' },
      { status: 500 }
    );
    return attachSessionCookie(res, session);
  }
}
