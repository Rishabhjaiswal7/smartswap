import { NextRequest, NextResponse } from 'next/server';
import { getFoodProvider } from '@/lib/providers/factory';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';

export async function GET(req: NextRequest) {
  const { session } = await readSession();
  const provider = getFoodProvider(session);
  const q = req.nextUrl.searchParams.get('q') ?? '';
  const lat = Number(req.nextUrl.searchParams.get('lat') ?? 28.6815);
  const lng = Number(req.nextUrl.searchParams.get('lng') ?? 77.2065);
  const addressId = req.nextUrl.searchParams.get('addressId') ?? session.selectedAddressId;

  try {
    const restaurants = await provider.searchRestaurants(q, { lat, lng, addressId });
    const res = NextResponse.json({
      restaurants,
      provider: provider.mode,
    });
    return attachSessionCookie(res, session);
  } catch (err) {
    const res = NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to search restaurants' },
      { status: 500 }
    );
    return attachSessionCookie(res, session);
  }
}
