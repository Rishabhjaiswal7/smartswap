import type { FoodProvider } from './interface';
import { MockProvider } from './mock-provider';
import { SwiggyMcpProvider } from './swiggy-mcp-provider';
import type { ServerSessionState } from '../server/session-store';

/**
 * Returns SwiggyMcpProvider when user chose live MCP mode and holds a valid access token;
 * otherwise cleanly falls back to MockProvider (Section 7.4).
 */
export function getFoodProvider(session: ServerSessionState): FoodProvider {
  if (session.providerMode === 'swiggy_mcp' && session.oauth.accessToken) {
    return new SwiggyMcpProvider(session);
  }
  return new MockProvider(session);
}
