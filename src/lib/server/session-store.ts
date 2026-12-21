import crypto from 'crypto';
import type {
  AnalyticsEvent,
  Cart,
  DataProviderMode,
  McpToolLog,
  SwapConfig,
} from '../types';
import { DEFAULT_SWAP_CONFIG } from '../config';

export interface OAuthSessionData {
  clientId?: string;
  clientSecret?: string;
  registrationToken?: string;
  authorizationEndpoint?: string;
  tokenEndpoint?: string;
  codeVerifier?: string;
  state?: string;
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: string | null;
  phoneMasked?: string;
  lastError?: string | null;
  initialized?: boolean;
}

export interface CachedMenuMeta {
  price: number;
  image?: string;
  isVeg?: boolean;
  name?: string;
}

export interface ServerSessionState {
  sessionId: string;
  providerMode: DataProviderMode;
  oauth: OAuthSessionData;
  mockCart: Cart;
  swapConfig: SwapConfig;
  toolLogs: McpToolLog[];
  analyticsEvents: AnalyticsEvent[];
  selectedAddressId: string;
  liveItemMeta?: Record<string, CachedMenuMeta>;
}

function emptyCart(provider: DataProviderMode = 'mock'): Cart {
  return {
    restaurantId: null,
    restaurantName: null,
    deliveryTimeMinutes: null,
    items: [],
    pricing: {
      item_total: 0,
      delivery_charge: 0,
      taxes_and_charges: 0,
      to_pay: 0,
    },
    provider,
    lastSyncedAt: new Date().toISOString(),
  };
}

// Persist across hot reloads in dev using globalThis
const globalStore = globalThis as typeof globalThis & {
  __smartSwapSessions?: Map<string, ServerSessionState>;
};

if (!globalStore.__smartSwapSessions) {
  globalStore.__smartSwapSessions = new Map<string, ServerSessionState>();
}

const sessions = globalStore.__smartSwapSessions;

export const SESSION_COOKIE_NAME = 'smartswap_sid';

export function getOrCreateSession(sessionId?: string): ServerSessionState {
  const sid = sessionId && sessionId.length >= 8 ? sessionId : 'default-local-session';
  let existing = sessions.get(sid);
  if (!existing) {
    existing = {
      sessionId: sid,
      providerMode: 'mock',
      oauth: {
        lastError: null,
        tokenExpiresAt: null,
      },
      mockCart: emptyCart('mock'),
      swapConfig: structuredClone(DEFAULT_SWAP_CONFIG),
      toolLogs: [],
      analyticsEvents: [],
      selectedAddressId: 'addr-nc-1',
    };
    sessions.set(sid, existing);
  }
  return existing;
}

export function generateSessionId(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function pushToolLog(
  session: ServerSessionState,
  log: Omit<McpToolLog, 'id' | 'timestamp'>
): McpToolLog {
  const entry: McpToolLog = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...log,
  };
  session.toolLogs.unshift(entry);
  if (session.toolLogs.length > 60) {
    session.toolLogs.length = 60;
  }
  return entry;
}

export function pushAnalyticsEvent(
  session: ServerSessionState,
  event: Omit<AnalyticsEvent, 'id' | 'timestamp'>
): AnalyticsEvent {
  const entry: AnalyticsEvent = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...event,
  };
  session.analyticsEvents.unshift(entry);
  if (session.analyticsEvents.length > 200) {
    session.analyticsEvents.length = 200;
  }
  return entry;
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function generateState(): string {
  return crypto.randomBytes(16).toString('hex');
}
