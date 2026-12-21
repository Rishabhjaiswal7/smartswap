import { NextRequest, NextResponse } from 'next/server';
import { getFoodProvider } from '@/lib/providers/factory';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';
import type { CartLine } from '@/lib/types';

export async function GET() {
  const { session } = await readSession();
  const provider = getFoodProvider(session);
  try {
    const cart = await provider.getCart();
    const res = NextResponse.json({ cart, provider: provider.mode });
    return attachSessionCookie(res, session);
  } catch (err) {
    const res = NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to read cart' },
      { status: 500 }
    );
    return attachSessionCookie(res, session);
  }
}

export async function POST(req: NextRequest) {
  const { session } = await readSession();
  const provider = getFoodProvider(session);
  const body = (await req.json().catch(() => ({}))) as {
    restaurantId?: string;
    items?: CartLine[];
  };

  try {
    if (!body.restaurantId || !Array.isArray(body.items) || body.items.length === 0) {
      await provider.flushCart();
      const cart = await provider.getCart();
      const res = NextResponse.json({ cart, provider: provider.mode });
      return attachSessionCookie(res, session);
    }

    const cart = await provider.setCart(body.restaurantId, body.items);
    const res = NextResponse.json({ cart, provider: provider.mode });
    return attachSessionCookie(res, session);
  } catch (err) {
    const res = NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update cart' },
      { status: 500 }
    );
    return attachSessionCookie(res, session);
  }
}

export async function DELETE() {
  const { session } = await readSession();
  const provider = getFoodProvider(session);
  try {
    await provider.flushCart();
    const cart = await provider.getCart();
    const res = NextResponse.json({ cart, provider: provider.mode });
    return attachSessionCookie(res, session);
  } catch (err) {
    const res = NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to flush cart' },
      { status: 500 }
    );
    return attachSessionCookie(res, session);
  }
}
