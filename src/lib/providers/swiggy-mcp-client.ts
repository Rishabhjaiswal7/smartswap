import {
  BLOCKED_MCP_TOOLS,
  SWIGGY_MCP_URL,
  SWIGGY_OAUTH_REDIRECT_URI,
} from '../config';
import type { McpToolInfo } from '../types';
import {
  generatePkcePair,
  generateState,
  pushToolLog,
  type ServerSessionState,
} from '../server/session-store';

export class McpClientError extends Error {
  constructor(
    message: string,
    public readonly code?: number,
    public readonly retryable = false
  ) {
    super(message);
    this.name = 'McpClientError';
  }
}

interface JsonRpcResponse<T = unknown> {
  jsonrpc: '2.0';
  id?: string | number | null;
  result?: T;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

interface McpToolCallResult {
  structuredContent?: Record<string, unknown>;
  content?: Array<{ type: string; text?: string }>;
  isError?: boolean;
}

const DEFAULT_OAUTH_BASE = new URL(SWIGGY_MCP_URL).origin;

export class SwiggyMcpClient {
  private requestCounter = 1;

  constructor(private session: ServerSessionState) {}

  get mcpUrl(): string {
    return SWIGGY_MCP_URL;
  }

  /**
   * Discovers OAuth endpoints from RFC 8414 / MCP metadata, falling back to
   * the Swiggy Builders Club paths documented in Section 6.1.
   */
  async discoverOAuthMetadata(): Promise<{
    authorizationEndpoint: string;
    tokenEndpoint: string;
    registrationEndpoint: string;
  }> {
    const fallback = {
      authorizationEndpoint: `${DEFAULT_OAUTH_BASE}/auth/authorize`,
      tokenEndpoint: `${DEFAULT_OAUTH_BASE}/auth/token`,
      registrationEndpoint: `${DEFAULT_OAUTH_BASE}/auth/register`,
    };

    try {
      const wellKnown = await fetch(
        `${DEFAULT_OAUTH_BASE}/.well-known/oauth-authorization-server`,
        { method: 'GET', cache: 'no-store' }
      );
      if (wellKnown.ok) {
        const meta = (await wellKnown.json()) as Record<string, string>;
        return {
          authorizationEndpoint:
            meta.authorization_endpoint || fallback.authorizationEndpoint,
          tokenEndpoint: meta.token_endpoint || fallback.tokenEndpoint,
          registrationEndpoint:
            meta.registration_endpoint || fallback.registrationEndpoint,
        };
      }
    } catch {
      // Fall back to documented Swiggy MCP paths
    }

    return fallback;
  }

  /**
   * OAuth 2.1 Dynamic Client Registration + PKCE authorize URL builder.
   */
  async createAuthorizationUrl(): Promise<{
    authorizeUrl: string;
    state: string;
  }> {
    const meta = await this.discoverOAuthMetadata();
    this.session.oauth.authorizationEndpoint = meta.authorizationEndpoint;
    this.session.oauth.tokenEndpoint = meta.tokenEndpoint;

    if (!this.session.oauth.clientId) {
      const registerRes = await fetch(meta.registrationEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: 'Smart Swap Prototype (FoodForThought 2.0)',
          redirect_uris: [SWIGGY_OAUTH_REDIRECT_URI],
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
          scope: 'mcp:tools',
        }),
      });

      if (!registerRes.ok) {
        const errBody = await registerRes.text();
        const msg = `OAuth Dynamic Client Registration failed (${registerRes.status}). ${errBody.slice(0, 180)}`;
        this.session.oauth.lastError = msg;
        throw new McpClientError(msg, registerRes.status);
      }

      const data = (await registerRes.json()) as {
        client_id?: string;
        client_secret?: string;
        registration_access_token?: string;
      };

      if (!data.client_id) {
        throw new McpClientError('Registration response missing client_id.');
      }

      this.session.oauth.clientId = data.client_id;
      this.session.oauth.clientSecret = data.client_secret;
      this.session.oauth.registrationToken = data.registration_access_token;
    }

    const { codeVerifier, codeChallenge } = generatePkcePair();
    const state = generateState();
    this.session.oauth.codeVerifier = codeVerifier;
    this.session.oauth.state = state;
    this.session.oauth.lastError = null;

    const url = new URL(meta.authorizationEndpoint);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', this.session.oauth.clientId);
    url.searchParams.set('redirect_uri', SWIGGY_OAUTH_REDIRECT_URI);
    url.searchParams.set('scope', 'mcp:tools');
    url.searchParams.set('state', state);
    url.searchParams.set('code_challenge', codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');

    return { authorizeUrl: url.toString(), state };
  }

  /**
   * Exchanges the authorization code + PKCE verifier for access & refresh tokens.
   */
  async exchangeCodeForToken(code: string, state: string): Promise<void> {
    if (!this.session.oauth.state || state !== this.session.oauth.state) {
      throw new McpClientError('OAuth state mismatch. Please restart sign-in.');
    }
    if (!this.session.oauth.clientId || !this.session.oauth.codeVerifier) {
      throw new McpClientError('OAuth session expired. Please restart sign-in.');
    }

    const tokenEndpoint =
      this.session.oauth.tokenEndpoint || `${DEFAULT_OAUTH_BASE}/auth/token`;

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: SWIGGY_OAUTH_REDIRECT_URI,
      client_id: this.session.oauth.clientId,
      code_verifier: this.session.oauth.codeVerifier,
    });

    if (this.session.oauth.clientSecret) {
      body.set('client_secret', this.session.oauth.clientSecret);
    }

    const res = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!res.ok) {
      const text = await res.text();
      const msg = `Token exchange failed (${res.status}): ${text.slice(0, 180)}`;
      this.session.oauth.lastError = msg;
      throw new McpClientError(msg, res.status);
    }

    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    this.session.oauth.accessToken = data.access_token;
    if (data.refresh_token) this.session.oauth.refreshToken = data.refresh_token;
    const expiresSec = data.expires_in ?? 5 * 24 * 3600;
    this.session.oauth.tokenExpiresAt = new Date(
      Date.now() + expiresSec * 1000
    ).toISOString();
    this.session.oauth.lastError = null;
    this.session.oauth.initialized = false;
    this.session.providerMode = 'swiggy_mcp';

    // Initialize MCP session immediately
    await this.initialize();
  }

  async refreshAccessToken(): Promise<boolean> {
    const refreshToken = this.session.oauth.refreshToken;
    const clientId = this.session.oauth.clientId;
    if (!refreshToken || !clientId) return false;

    const tokenEndpoint =
      this.session.oauth.tokenEndpoint || `${DEFAULT_OAUTH_BASE}/auth/token`;

    try {
      const body = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: clientId,
      });
      if (this.session.oauth.clientSecret) {
        body.set('client_secret', this.session.oauth.clientSecret);
      }
      const res = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (!res.ok) return false;
      const data = (await res.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in?: number;
      };
      this.session.oauth.accessToken = data.access_token;
      if (data.refresh_token) this.session.oauth.refreshToken = data.refresh_token;
      this.session.oauth.tokenExpiresAt = new Date(
        Date.now() + (data.expires_in ?? 5 * 24 * 3600) * 1000
      ).toISOString();
      this.session.oauth.lastError = null;
      return true;
    } catch {
      return false;
    }
  }

  private async rpc<T>(
    method: string,
    params?: Record<string, unknown>,
    isNotification = false,
    attempt = 0
  ): Promise<T> {
    const token = this.session.oauth.accessToken;
    if (!token) {
      throw new McpClientError('Not authenticated with Swiggy MCP.', -32001);
    }

    const payload = {
      jsonrpc: '2.0' as const,
      ...(isNotification ? {} : { id: this.requestCounter++ }),
      method,
      ...(params ? { params } : {}),
    };

    const res = await fetch(this.mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.status === 401 && attempt === 0) {
      const refreshed = await this.refreshAccessToken();
      if (refreshed) return this.rpc<T>(method, params, isNotification, 1);
      this.session.oauth.lastError = 'Token expired. Please reconnect Swiggy MCP.';
      throw new McpClientError('Token expired (-32001).', -32001);
    }

    if (res.status === 429 && attempt < 2) {
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delayMs));
      return this.rpc<T>(method, params, isNotification, attempt + 1);
    }

    if (isNotification) {
      return undefined as T;
    }

    const rawText = await res.text();
    const jsonText = rawText.trim().startsWith('data:')
      ? rawText
          .split('\n')
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.replace(/^data:\s*/, ''))
          .pop() || rawText
      : rawText;

    let parsed: JsonRpcResponse<T>;
    try {
      parsed = JSON.parse(jsonText) as JsonRpcResponse<T>;
    } catch {
      throw new McpClientError(
        `Unexpected MCP response (${res.status}): ${rawText.slice(0, 140)}`,
        res.status
      );
    }

    if (parsed.error) {
      const { code, message } = parsed.error;
      if (code === -32001 && attempt === 0) {
        const refreshed = await this.refreshAccessToken();
        if (refreshed) return this.rpc<T>(method, params, isNotification, 1);
      }
      if (code === -32000 && attempt < 2) {
        const delayMs = 700 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        return this.rpc<T>(method, params, isNotification, attempt + 1);
      }
      throw new McpClientError(message || `MCP error ${code}`, code, code === -32000);
    }

    return parsed.result as T;
  }

  async initialize(): Promise<void> {
    if (this.session.oauth.initialized) return;
    const start = Date.now();
    await this.rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'smart-swap-prototype', version: '1.0.0' },
    });
    await this.rpc('notifications/initialized', undefined, true);
    this.session.oauth.initialized = true;
    pushToolLog(this.session, {
      tool: 'initialize',
      provider: 'swiggy_mcp',
      durationMs: Date.now() - start,
      ok: true,
      summary: `Connected to ${this.mcpUrl} (stateless JSON-RPC 2.0)`,
    });
  }

  async listTools(): Promise<McpToolInfo[]> {
    const start = Date.now();
    await this.initialize();
    const res = await this.rpc<{ tools?: McpToolInfo[] }>('tools/list');
    const tools = (res.tools ?? []).map((t) => ({
      ...t,
      blocked: BLOCKED_MCP_TOOLS.has(t.name),
      blockedReason: BLOCKED_MCP_TOOLS.has(t.name)
        ? 'Disabled by Smart Swap safety policy — real orders cannot be cancelled.'
        : undefined,
    }));

    pushToolLog(this.session, {
      tool: 'tools/list',
      provider: 'swiggy_mcp',
      durationMs: Date.now() - start,
      ok: true,
      summary: `Discovered ${tools.length} live Swiggy MCP tools`,
      responsePreview: tools.map((t) => t.name),
    });

    return tools;
  }

  /**
   * Executes a single Swiggy MCP tool call, enforcing the hard block on place_food_order.
   * Reads structuredContent first, falling back to JSON envelope in content[0].text.
   */
  async callTool<T = unknown>(
    toolName: string,
    args: Record<string, unknown> = {}
  ): Promise<T> {
    if (BLOCKED_MCP_TOOLS.has(toolName)) {
      pushToolLog(this.session, {
        tool: toolName,
        provider: 'swiggy_mcp',
        durationMs: 0,
        ok: false,
        summary: 'Blocked by Smart Swap prototype safety policy',
        error: 'place_food_order is never allowed in the prototype.',
      });
      throw new McpClientError(
        `Tool "${toolName}" is blocked in Smart Swap prototype mode.`,
        -32003
      );
    }

    const start = Date.now();
    await this.initialize();

    try {
      const result = await this.rpc<McpToolCallResult>('tools/call', {
        name: toolName,
        arguments: args,
      });

      const extracted = this.extractPayload<T>(result);
      pushToolLog(this.session, {
        tool: toolName,
        provider: 'swiggy_mcp',
        durationMs: Date.now() - start,
        ok: true,
        summary: `MCP tool ${toolName} succeeded`,
        request: args,
        responsePreview: summarizeShape(extracted),
      });
      return extracted;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown MCP error';
      pushToolLog(this.session, {
        tool: toolName,
        provider: 'swiggy_mcp',
        durationMs: Date.now() - start,
        ok: false,
        summary: `MCP tool ${toolName} failed`,
        request: args,
        error: msg,
      });
      throw err;
    }
  }

  private extractPayload<T>(result: McpToolCallResult): T {
    if (result.structuredContent) {
      const sc = result.structuredContent as Record<string, unknown>;
      if (sc.success === false) {
        throw new McpClientError(String(sc.error || sc.message || 'MCP tool failed'));
      }
      return ('data' in sc ? sc.data : sc) as T;
    }

    const firstText = result.content?.find((c) => c.type === 'text')?.text;
    if (firstText) {
      try {
        const env = JSON.parse(firstText) as Record<string, unknown>;
        if (env.success === false) {
          throw new McpClientError(String(env.error || env.message || 'MCP tool failed'));
        }
        return ('data' in env ? env.data : env) as T;
      } catch (parseErr) {
        if (parseErr instanceof McpClientError) throw parseErr;
        return firstText as T;
      }
    }

    return {} as T;
  }
}

function summarizeShape(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (typeof val === 'string') return val.length > 260 ? `${val.slice(0, 260)}...` : val;
  if (typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return {
      count: val.length,
      sampleKeys:
        val[0] && typeof val[0] === 'object'
          ? Object.keys(val[0] as Record<string, unknown>).slice(0, 14)
          : undefined,
    };
  }
  const obj = val as Record<string, unknown>;
  const summary: Record<string, unknown> = {
    keys: Object.keys(obj).slice(0, 16),
  };
  for (const k of Object.keys(obj).slice(0, 10)) {
    const v = obj[k];
    if (Array.isArray(v)) {
      summary[k] = `Array(${v.length})${v[0] && typeof v[0] === 'object' ? ` keys:[${Object.keys(v[0] as Record<string, unknown>).slice(0, 8).join(',')}]` : ''}`;
    } else if (v && typeof v === 'object') {
      summary[k] = `Object keys:[${Object.keys(v as Record<string, unknown>).slice(0, 8).join(',')}]`;
    } else if (typeof v === 'string' && v.length > 80) {
      summary[k] = `${v.slice(0, 80)}...`;
    } else {
      summary[k] = v;
    }
  }
  return summary;
}

/**
 * Returns the documented Swiggy MCP Food tool catalogue (Section 6.2) for display
 * inside the MCP Inspector when running offline on Demo Pack.
 */
export function getDocumentedSwiggyTools(): McpToolInfo[] {
  return [
    {
      name: 'get_addresses',
      description: 'Fetch saved delivery addresses (addressId, lat, lng) for the signed-in user.',
    },
    {
      name: 'create_address',
      description: 'Create a delivery address for restaurant and menu searches.',
    },
    {
      name: 'search_restaurants',
      description: 'Search nearby restaurants with avgRating, deliveryTimeMinutes, distanceKm & availabilityStatus.',
    },
    {
      name: 'search_menu',
      description: 'Find dishes & prices; scope with restaurantIdOfAddedItem for Mode A or omit for Mode B.',
    },
    {
      name: 'get_restaurant_menu',
      description: 'Browse a restaurant menu by categories and dishes (paginated compact view).',
    },
    {
      name: 'update_food_cart',
      description: 'Add/set cartItems for one restaurantId. Single-restaurant cart rule applies.',
    },
    {
      name: 'get_food_cart',
      description: 'Read current cart lines & pricing (item_total, delivery_charge, taxes_and_charges, to_pay).',
    },
    {
      name: 'flush_food_cart',
      description: 'Clear cart cleanly (used before rebuild swaps if update_food_cart appends).',
    },
    {
      name: 'place_food_order',
      description: 'Places a live non-cancellable food order on Swiggy.',
      blocked: true,
      blockedReason: 'HARD-BLOCKED in Smart Swap prototype — real orders cannot be cancelled (FR-15).',
    },
  ];
}
