import { NextResponse } from 'next/server';
import { SwiggyMcpClient } from '@/lib/providers/swiggy-mcp-client';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';

export async function POST() {
  const { session } = await readSession();
  const client = new SwiggyMcpClient(session);

  try {
    const { authorizeUrl } = await client.createAuthorizationUrl();
    const res = NextResponse.json({ ok: true, authorizeUrl });
    return attachSessionCookie(res, session);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to start Swiggy MCP OAuth flow.';
    const res = NextResponse.json(
      {
        ok: false,
        error: message,
        hint: 'Third-party Swiggy MCP OAuth access may require allowlisting at mcp.swiggy.com/builders. You can continue seamlessly on the Demo Pack (MockProvider).',
      },
      { status: 502 }
    );
    return attachSessionCookie(res, session);
  }
}
