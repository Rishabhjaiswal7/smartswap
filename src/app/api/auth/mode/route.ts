import { NextRequest, NextResponse } from 'next/server';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';
import type { DataProviderMode } from '@/lib/types';

export async function POST(req: NextRequest) {
  const { session } = await readSession();
  const body = (await req.json().catch(() => ({}))) as {
    provider?: DataProviderMode;
    disconnect?: boolean;
  };

  if (body.disconnect) {
    session.oauth.accessToken = undefined;
    session.oauth.refreshToken = undefined;
    session.oauth.tokenExpiresAt = null;
    session.oauth.initialized = false;
    session.oauth.lastError = null;
    session.providerMode = 'mock';
  } else if (body.provider === 'swiggy_mcp' || body.provider === 'mock') {
    session.providerMode = body.provider;
  }

  const res = NextResponse.json({
    ok: true,
    provider: session.providerMode,
    connected: Boolean(session.oauth.accessToken),
  });
  return attachSessionCookie(res, session);
}
