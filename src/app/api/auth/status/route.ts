import { NextResponse } from 'next/server';
import { SWIGGY_MCP_URL } from '@/lib/config';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';

export async function GET() {
  const { session } = await readSession();
  const res = NextResponse.json({
    provider: session.providerMode,
    connected: Boolean(session.oauth.accessToken),
    mcpUrl: SWIGGY_MCP_URL,
    clientRegistered: Boolean(session.oauth.clientId),
    tokenExpiresAt: session.oauth.tokenExpiresAt ?? null,
    lastError: session.oauth.lastError ?? null,
    fallbackActive:
      session.providerMode === 'mock' || !session.oauth.accessToken,
  });
  return attachSessionCookie(res, session);
}
