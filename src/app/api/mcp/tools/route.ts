import { NextResponse } from 'next/server';
import {
  getDocumentedSwiggyTools,
  SwiggyMcpClient,
} from '@/lib/providers/swiggy-mcp-client';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';

export async function GET() {
  const { session } = await readSession();
  let tools = getDocumentedSwiggyTools();
  let source: 'live_mcp' | 'documented_catalogue' = 'documented_catalogue';
  let error: string | null = null;

  if (session.providerMode === 'swiggy_mcp' && session.oauth.accessToken) {
    try {
      const client = new SwiggyMcpClient(session);
      tools = await client.listTools();
      source = 'live_mcp';
    } catch (err) {
      error = err instanceof Error ? err.message : 'Failed to list MCP tools';
    }
  }

  const res = NextResponse.json({
    source,
    tools,
    error,
    logs: session.toolLogs,
    cartItemShape: {
      restaurantId: 'string (copied verbatim from search_restaurants)',
      cartItems: [{ menu_item_id: 'string (exact)', quantity: 'number' }],
      note: 'update_food_cart renders nothing — always call get_food_cart afterwards. Swaps across restaurants call flush_food_cart first.',
    },
  });
  return attachSessionCookie(res, session);
}
