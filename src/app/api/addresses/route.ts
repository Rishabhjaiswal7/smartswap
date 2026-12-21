import { NextRequest, NextResponse } from 'next/server';
import { getFoodProvider } from '@/lib/providers/factory';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';

export async function GET() {
  const { session } = await readSession();
  const provider = getFoodProvider(session);
  try {
    const addresses = await provider.getAddresses();
    const res = NextResponse.json({
      addresses,
      selectedAddressId: session.selectedAddressId,
      provider: provider.mode,
    });
    return attachSessionCookie(res, session);
  } catch (err) {
    const res = NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load addresses' },
      { status: 500 }
    );
    return attachSessionCookie(res, session);
  }
}

export async function POST(req: NextRequest) {
  const { session } = await readSession();
  const body = (await req.json().catch(() => ({}))) as { addressId?: string };
  if (body.addressId) {
    session.selectedAddressId = body.addressId;
  }
  const res = NextResponse.json({
    ok: true,
    selectedAddressId: session.selectedAddressId,
  });
  return attachSessionCookie(res, session);
}
