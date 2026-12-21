import { NextRequest, NextResponse } from 'next/server';
import { SwiggyMcpClient } from '@/lib/providers/swiggy-mcp-client';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';

function getPublicOrigin(req: NextRequest): string {
  const configured = process.env.FRONTEND_URL?.replace(/\/+$/, '');
  if (configured) return configured;

  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto') || 'https';
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(req.url).origin;
}

export async function GET(req: NextRequest) {
  const { session } = await readSession();
  const origin = getPublicOrigin(req);
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const error = req.nextUrl.searchParams.get('error');

  if (error) {
    session.oauth.lastError = `OAuth error: ${error}`;
    return NextResponse.redirect(
      new URL(`/?mcp_error=${encodeURIComponent(error)}`, origin)
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(
      new URL('/?mcp_error=missing_code_or_state', origin)
    );
  }

  try {
    const client = new SwiggyMcpClient(session);
    await client.exchangeCodeForToken(code, state);
    const res = NextResponse.redirect(new URL('/?mcp_connected=1', origin));
    return attachSessionCookie(res, session);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'OAuth exchange failed';
    session.oauth.lastError = msg;
    const res = NextResponse.redirect(
      new URL(`/?mcp_error=${encodeURIComponent(msg)}`, origin)
    );
    return attachSessionCookie(res, session);
  }
}
