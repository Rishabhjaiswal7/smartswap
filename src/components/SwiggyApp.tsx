'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SWAP_CONFIG } from '@/lib/config';
import type {
  Address,
  AnalyticsEvent,
  AnalyticsEventType,
  AuthStatus,
  Cart,
  CartLine,
  McpToolInfo,
  McpToolLog,
  MenuItem,
  Restaurant,
  SwapCandidate,
  SwapConfig,
  SwapRecommendationResponse,
} from '@/lib/types';
import { SwiggyNavbar } from './SwiggyNavbar';
import { HomeView } from './HomeView';
import { RestaurantMenuView } from './RestaurantMenuView';
import { CartView } from './CartView';
import { ComparisonModal } from './ComparisonModal';
import { SwapConfirmModal } from './SwapConfirmModal';
import { McpLabDrawer, type DemoScenario } from './McpLabDrawer';

const EMPTY_CART: Cart = {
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
  provider: 'mock',
  lastSyncedAt: new Date().toISOString(),
};

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'burger-mode-a',
    title: '1. Burger Swap (Mode A)',
    badge: 'Same Restaurant',
    description:
      'Adds Crispy Paneer Burger (₹199). Suggests Grilled Paneer Tikka Burger (+8g protein, −85 kcal, +₹10, same ETA).',
    restaurantId: 'rest-burger-farm',
    itemId: 'bf-102',
    itemName: 'Crispy Paneer Burger',
    itemPrice: 199,
    isVeg: true,
    configPatch: { mode: 'mode_a', goal: 'balanced', diet: 'any', variant: 'treatment' },
  },
  {
    id: 'wrap-high-protein',
    title: '2. High-Protein Wrap',
    badge: 'Goal: Protein',
    description:
      'Adds Crispy Aloo Mayo Wrap (₹169). Swaps to Tandoori Soya Chaap Roll (+16g protein, saves ₹4!).',
    restaurantId: 'rest-wrap-factory',
    itemId: 'wf-201',
    itemName: 'Crispy Aloo Mayo Wrap',
    itemPrice: 169,
    isVeg: true,
    configPatch: { mode: 'mode_a', goal: 'high_protein', diet: 'veg', variant: 'treatment' },
  },
  {
    id: 'mode-b-cross-rest',
    title: '3. Cross-Restaurant (Mode B)',
    badge: 'Cart Replace Warning',
    description:
      'Flips to Mode B (±₹20, ±10m) on Crispy Aloo Mayo Wrap to show Tier 2 nearby picks & the restaurant-change warning.',
    restaurantId: 'rest-wrap-factory',
    itemId: 'wf-201',
    itemName: 'Crispy Aloo Mayo Wrap',
    itemPrice: 169,
    isVeg: true,
    configPatch: { mode: 'mode_b', goal: 'balanced', diet: 'any', variant: 'treatment' },
  },
  {
    id: 'no-nutrition-edge',
    title: '4. No Nutrition Data Case',
    badge: 'Edge Case',
    description:
      'Adds Chef\'s Mystery Peri Dip Box (unmatched dish). Smart Swap stays quiet & lets normal checkout continue.',
    restaurantId: 'rest-burger-farm',
    itemId: 'bf-112',
    itemName: "Chef's Mystery Peri Dip Box",
    itemPrice: 159,
    isVeg: true,
    configPatch: { mode: 'mode_a', goal: 'balanced', diet: 'any', variant: 'treatment' },
  },
];

export function SwiggyApp() {
  const [view, setView] = useState<'home' | 'restaurant' | 'cart'>('home');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [activeRestaurant, setActiveRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [previousCartSnapshot, setPreviousCartSnapshot] = useState<Cart | null>(null);
  const [lastSwapBanner, setLastSwapBanner] = useState<{
    replacedItem: string;
    newItem: string;
    isCrossRestaurant: boolean;
  } | null>(null);

  const [config, setConfig] = useState<SwapConfig>(DEFAULT_SWAP_CONFIG);
  const [recommendations, setRecommendations] =
    useState<SwapRecommendationResponse | null>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  // Modals
  const [comparingCandidate, setComparingCandidate] =
    useState<SwapCandidate | null>(null);
  const [confirmingCandidate, setConfirmingCandidate] =
    useState<SwapCandidate | null>(null);
  const [swappingBusy, setSwappingBusy] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);

  // Replace-cart prompt when manually adding from a different restaurant
  const [pendingReplaceItem, setPendingReplaceItem] = useState<MenuItem | null>(null);

  // Toast
  const [toast, setToast] = useState<string | null>(null);

  // Lab Drawer & MCP
  const [labOpen, setLabOpen] = useState(false);
  const [labTab, setLabTab] = useState<'controls' | 'mcp' | 'analytics'>('controls');
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [mcpTools, setMcpTools] = useState<McpToolInfo[]>([]);
  const [mcpToolsSource, setMcpToolsSource] = useState<'live_mcp' | 'documented_catalogue'>('documented_catalogue');
  const [toolLogs, setToolLogs] = useState<McpToolLog[]>([]);
  const [cartItemShape, setCartItemShape] = useState<Record<string, unknown> | null>(null);
  const [mcpBusy, setMcpBusy] = useState(false);
  const [mcpMessage, setMcpMessage] = useState<string | null>(null);

  // Analytics
  const [analyticsCounts, setAnalyticsCounts] = useState<Record<string, number>>({});
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEvent[]>([]);
  const [ctr, setCtr] = useState(0);
  const [swapRate, setSwapRate] = useState(0);

  const lastImpressionKey = useRef<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const logEvent = useCallback(
    async (
      type: AnalyticsEventType,
      extra?: {
        originalItemName?: string;
        alternativeItemName?: string;
        priceDelta?: number;
        etaDelta?: number;
        isCrossRestaurant?: boolean;
      }
    ) => {
      try {
        await fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type,
            mode: config.mode,
            goal: config.goal,
            ...extra,
          }),
        });
      } catch {
        // non-blocking
      }
    },
    [config.mode, config.goal]
  );

  const refreshMcp = useCallback(async () => {
    try {
      const [statusRes, toolsRes] = await Promise.all([
        fetch('/api/auth/status'),
        fetch('/api/mcp/tools'),
      ]);
      if (statusRes.ok) setAuthStatus(await statusRes.json());
      if (toolsRes.ok) {
        const data = await toolsRes.json();
        setMcpTools(data.tools ?? []);
        setMcpToolsSource(data.source ?? 'documented_catalogue');
        setToolLogs(data.logs ?? []);
        setCartItemShape(data.cartItemShape ?? null);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  const refreshAnalytics = useCallback(async () => {
    try {
      const res = await fetch('/api/events');
      if (res.ok) {
        const data = await res.json();
        setAnalyticsCounts(data.counts ?? {});
        setAnalyticsEvents(data.events ?? []);
        setCtr(data.ctr ?? 0);
        setSwapRate(data.swapRate ?? 0);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchRecommendations = useCallback(
    async (effectiveConfig: SwapConfig) => {
      setLoadingRecs(true);
      try {
        const params = new URLSearchParams({
          mode: effectiveConfig.mode,
          diet: effectiveConfig.diet,
          goal: effectiveConfig.goal,
        });
        const res = await fetch(`/api/swap/recommendations?${params.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as SwapRecommendationResponse;
          setRecommendations(data);
        }
      } finally {
        setLoadingRecs(false);
      }
    },
    []
  );

  // Initial load
  useEffect(() => {
    async function bootstrap() {
      const [addrRes, restRes, cartRes, cfgRes] = await Promise.all([
        fetch('/api/addresses'),
        fetch('/api/restaurants'),
        fetch('/api/cart'),
        fetch('/api/config'),
      ]);

      if (addrRes.ok) {
        const data = await addrRes.json();
        setAddresses(data.addresses ?? []);
        const picked =
          (data.addresses ?? []).find(
            (a: Address) => a.id === data.selectedAddressId
          ) ?? data.addresses?.[0] ?? null;
        setSelectedAddress(picked);
      }
      if (restRes.ok) {
        const data = await restRes.json();
        setRestaurants(data.restaurants ?? []);
      }
      if (cartRes.ok) {
        const data = await cartRes.json();
        if (data.cart) setCart(data.cart);
      }
      if (cfgRes.ok) {
        const data = await cfgRes.json();
        if (data.config) setConfig(data.config);
      }
      await Promise.all([refreshMcp(), refreshAnalytics()]);

      // Check URL callback status from OAuth redirect
      const params = new URLSearchParams(window.location.search);
      if (params.get('mcp_connected') === '1') {
        showToast('Connected to live Swiggy MCP server!');
        window.history.replaceState({}, '', '/');
      } else if (params.get('mcp_error')) {
        setMcpMessage(params.get('mcp_error'));
        setLabTab('mcp');
        setLabOpen(true);
        window.history.replaceState({}, '', '/');
      }
    }
    bootstrap();
  }, [refreshMcp, refreshAnalytics, showToast]);

  // Refresh recommendations whenever cart items or swap config change
  useEffect(() => {
    if (cart.items.length > 0) {
      fetchRecommendations(config);
    } else {
      setRecommendations(null);
    }
  }, [cart.items, cart.restaurantId, config.mode, config.diet, config.goal, fetchRecommendations]);

  // Log card_impression / no_alternative once per featured state
  useEffect(() => {
    if (view !== 'cart' || !recommendations?.featured || config.variant === 'control') {
      return;
    }
    const f = recommendations.featured;
    const key = `${f.status}:${f.originalItem.menu_item_id}:${f.primary?.id ?? 'none'}:${config.mode}:${config.goal}`;
    if (lastImpressionKey.current === key) return;
    lastImpressionKey.current = key;

    if (f.status === 'recommended' && f.primary) {
      logEvent('card_impression', {
        originalItemName: f.primary.originalItem.name,
        alternativeItemName: f.primary.alternativeItem.name,
        priceDelta: f.primary.priceDelta,
        etaDelta: f.primary.etaDelta,
        isCrossRestaurant: f.primary.isCrossRestaurant,
      });
    } else {
      logEvent('no_alternative', {
        originalItemName: f.originalItem.name,
      });
    }
  }, [view, recommendations, config.variant, config.mode, config.goal, logEvent]);

  const handleSelectAddress = async (addr: Address) => {
    setSelectedAddress(addr);
    await fetch('/api/addresses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addressId: addr.id }),
    });
    const restRes = await fetch(
      `/api/restaurants?lat=${addr.lat}&lng=${addr.lng}&addressId=${addr.id}`
    );
    if (restRes.ok) {
      const data = await restRes.json();
      setRestaurants(data.restaurants ?? []);
    }
    showToast(`Location updated to ${addr.area}`);
    refreshMcp();
  };

  const handleOpenRestaurant = async (rest: Restaurant) => {
    setActiveRestaurant(rest);
    setView('restaurant');
    setLoadingMenu(true);
    setMenuError(null);
    setMenuItems([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      const res = await fetch(`/api/menu?restaurantId=${encodeURIComponent(rest.id)}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMenuItems(data.items ?? []);
      } else {
        setMenuError(data.error || 'Failed to load restaurant menu from MCP.');
      }
    } catch {
      setMenuError('Network error while loading restaurant menu.');
    } finally {
      setLoadingMenu(false);
      refreshMcp();
    }
  };

  const handleSearchRemoteMenu = async (q: string) => {
    if (!activeRestaurant) return;
    setLoadingMenu(true);
    setMenuError(null);
    try {
      const res = await fetch(
        `/api/menu?restaurantId=${encodeURIComponent(activeRestaurant.id)}&q=${encodeURIComponent(q)}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMenuItems(data.items ?? []);
      } else {
        setMenuError(data.error || 'Search failed on live MCP.');
      }
    } catch {
      setMenuError('Network error while searching dishes.');
    } finally {
      setLoadingMenu(false);
      refreshMcp();
    }
  };

  const syncCart = async (restaurantId: string, items: CartLine[]) => {
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurantId, items }),
    });
    if (res.ok) {
      const data = await res.json();
      setCart(data.cart);
      setLastSwapBanner(null);
      refreshMcp();
    }
  };

  const handleAddItem = async (item: MenuItem) => {
    if (cart.restaurantId && cart.restaurantId !== item.restaurant_id && cart.items.length > 0) {
      setPendingReplaceItem(item);
      return;
    }
    const existing = cart.items.find((i) => i.menu_item_id === item.menu_item_id);
    const nextItems: CartLine[] = existing
      ? cart.items.map((i) =>
          i.menu_item_id === item.menu_item_id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        )
      : [
          ...cart.items,
          {
            menu_item_id: item.menu_item_id,
            name: item.name,
            quantity: 1,
            price: item.price,
            isVeg: item.isVeg,
            restaurant_id: item.restaurant_id,
            image: item.image,
            description: item.description,
          },
        ];

    await syncCart(item.restaurant_id, nextItems);
    showToast(`Added ${item.name} to cart`);
  };

  const handleConfirmReplaceCart = async () => {
    if (!pendingReplaceItem) return;
    const item = pendingReplaceItem;
    setPendingReplaceItem(null);
    await syncCart(item.restaurant_id, [
      {
        menu_item_id: item.menu_item_id,
        name: item.name,
        quantity: 1,
        price: item.price,
        isVeg: item.isVeg,
        restaurant_id: item.restaurant_id,
        image: item.image,
        description: item.description,
      },
    ]);
    showToast(`Started new cart with ${item.name}`);
  };

  const handleUpdateMenuQty = async (item: MenuItem, delta: number) => {
    const next = cart.items
      .map((i) =>
        i.menu_item_id === item.menu_item_id
          ? { ...i, quantity: i.quantity + delta }
          : i
      )
      .filter((i) => i.quantity > 0);

    if (next.length === 0) {
      await handleClearCart();
      return;
    }
    await syncCart(item.restaurant_id, next);
  };

  const handleUpdateCartQty = async (line: CartLine, delta: number) => {
    const next = cart.items
      .map((i) =>
        i.menu_item_id === line.menu_item_id
          ? { ...i, quantity: i.quantity + delta }
          : i
      )
      .filter((i) => i.quantity > 0);

    if (next.length === 0) {
      await handleClearCart();
      return;
    }
    await syncCart(line.restaurant_id, next);
  };

  const handleClearCart = async () => {
    const res = await fetch('/api/cart', { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      setCart(data.cart);
      setLastSwapBanner(null);
      setDismissedIds(new Set());
      setPreviousCartSnapshot(null);
      showToast('Cart cleared');
      refreshMcp();
    }
  };

  const handleUpdateConfig = async (patch: Partial<SwapConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    setDismissedIds(new Set());
    try {
      await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
    } finally {
      if (cart.items.length > 0) {
        fetchRecommendations(next);
      }
    }
  };

  const handleCompare = (candidate: SwapCandidate) => {
    setComparingCandidate(candidate);
    logEvent('compare_open', {
      originalItemName: candidate.originalItem.name,
      alternativeItemName: candidate.alternativeItem.name,
      priceDelta: candidate.priceDelta,
      etaDelta: candidate.etaDelta,
      isCrossRestaurant: candidate.isCrossRestaurant,
    });
    refreshAnalytics();
  };

  const handleSwapRequest = (candidate: SwapCandidate) => {
    setComparingCandidate(null);
    setSwapError(null);
    setConfirmingCandidate(candidate);
  };

  const handleExecuteSwap = async (candidate: SwapCandidate) => {
    setSwappingBusy(true);
    setSwapError(null);
    const snapshot = structuredClone(cart);

    try {
      const res = await fetch('/api/swap/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalItemId: candidate.originalItem.menu_item_id,
          originalItemName: candidate.originalItem.name,
          alternativeItemId: candidate.alternativeItem.menu_item_id,
          alternativeItemName: candidate.alternativeItem.name,
          alternativePrice: candidate.alternativeItem.price,
          alternativeIsVeg: candidate.alternativeItem.isVeg,
          alternativeImage: candidate.alternativeItem.image,
          alternativeRestaurantId: candidate.restaurant.id,
          mode: config.mode,
          goal: config.goal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSwapError(data.error || 'Swap failed. Original cart preserved.');
        return;
      }

      setPreviousCartSnapshot(snapshot);
      setCart(data.cart);
      setLastSwapBanner({
        replacedItem: data.replacedItem,
        newItem: data.newItem,
        isCrossRestaurant: data.isCrossRestaurant,
      });
      setConfirmingCandidate(null);
      setDismissedIds(new Set());
      showToast(`Swapped to ${data.newItem}!`);
      await Promise.all([refreshMcp(), refreshAnalytics()]);
    } catch {
      setSwapError('Network error while swapping. Your original item is safe.');
    } finally {
      setSwappingBusy(false);
    }
  };

  const handleUndoSwap = async () => {
    if (!previousCartSnapshot?.restaurantId) return;
    await syncCart(previousCartSnapshot.restaurantId, previousCartSnapshot.items);
    setPreviousCartSnapshot(null);
    setLastSwapBanner(null);
    showToast('Restored previous cart');
  };

  const handleCancelConfirm = () => {
    if (confirmingCandidate) {
      logEvent('swap_cancel', {
        originalItemName: confirmingCandidate.originalItem.name,
        alternativeItemName: confirmingCandidate.alternativeItem.name,
      });
      refreshAnalytics();
    }
    setConfirmingCandidate(null);
    setSwapError(null);
  };

  const handleKeepOriginal = (candidateOrResult: SwapCandidate | { primary: SwapCandidate | null }) => {
    const cand = 'originalItem' in candidateOrResult ? candidateOrResult : candidateOrResult.primary;
    if (!cand) return;
    setDismissedIds((prev) => new Set(prev).add(cand.id));
    setComparingCandidate(null);
    logEvent('keep_original', {
      originalItemName: cand.originalItem.name,
      alternativeItemName: cand.alternativeItem.name,
    });
    refreshAnalytics();
    showToast(`Keeping ${cand.originalItem.name}`);
  };

  const handleLoadScenario = async (scenario: DemoScenario) => {
    if (scenario.configPatch) {
      await handleUpdateConfig(scenario.configPatch);
    }
    setDismissedIds(new Set());
    await syncCart(scenario.restaurantId, [
      {
        menu_item_id: scenario.itemId,
        name: scenario.itemName,
        quantity: 1,
        price: scenario.itemPrice,
        isVeg: scenario.isVeg,
        restaurant_id: scenario.restaurantId,
      },
    ]);
    const rest = restaurants.find((r) => r.id === scenario.restaurantId);
    if (rest) setActiveRestaurant(rest);
    setLabOpen(false);
    setView('cart');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Loaded scenario: ${scenario.title}`);
  };

  const handleConnectMcp = async () => {
    setMcpBusy(true);
    setMcpMessage(null);
    try {
      const res = await fetch('/api/auth/connect', { method: 'POST' });
      const data = await res.json();
      if (data.ok && data.authorizeUrl) {
        window.location.href = data.authorizeUrl;
        return;
      }
      setMcpMessage(
        `${data.error || 'Could not reach Swiggy OAuth.'} ${data.hint || ''}`
      );
    } catch {
      setMcpMessage(
        'Swiggy OAuth endpoint unreachable from this environment. Continuing smoothly on Demo Pack (MockProvider).'
      );
    } finally {
      setMcpBusy(false);
    }
  };

  const handleSwitchProvider = async (
    provider: 'mock' | 'swiggy_mcp',
    disconnect = false
  ) => {
    setMcpBusy(true);
    try {
      await fetch('/api/auth/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, disconnect }),
      });
      const [addrRes, restRes, cartRes] = await Promise.all([
        fetch('/api/addresses'),
        fetch('/api/restaurants'),
        fetch('/api/cart'),
      ]);
      if (addrRes.ok) {
        const data = await addrRes.json();
        setAddresses(data.addresses ?? []);
        const picked =
          (data.addresses ?? []).find(
            (a: Address) => a.id === data.selectedAddressId
          ) ?? data.addresses?.[0] ?? null;
        setSelectedAddress(picked);
      }
      if (restRes.ok) {
        const data = await restRes.json();
        setRestaurants(data.restaurants ?? []);
      }
      if (cartRes.ok) {
        const data = await cartRes.json();
        if (data.cart) setCart(data.cart);
      }
      await refreshMcp();
      showToast(
        provider === 'mock' ? 'MCP OFF (Demo Pack)' : 'MCP ON (Live Swiggy)'
      );
    } finally {
      setMcpBusy(false);
    }
  };

  const handleToggleMcp = async () => {
    const isLive = authStatus?.provider === 'swiggy_mcp' && authStatus.connected;
    if (isLive) {
      await handleSwitchProvider('mock', false);
    } else if (authStatus?.connected) {
      await handleSwitchProvider('swiggy_mcp', false);
    } else {
      await handleConnectMcp();
    }
  };

  const openLab = (tab: 'controls' | 'mcp' | 'analytics' = 'controls') => {
    setLabTab(tab);
    setLabOpen(true);
    refreshMcp();
    refreshAnalytics();
  };

  const cartItemCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex flex-col">
      {!(view === 'cart' && cart.items.length > 0) && (
        <SwiggyNavbar
          view={view}
          onNavigate={(target) => {
            setView(target);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          addresses={addresses}
          selectedAddress={selectedAddress}
          onSelectAddress={handleSelectAddress}
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (view !== 'home') setView('home');
          }}
          cartItemCount={cartItemCount}
          authStatus={authStatus}
          mcpBusy={mcpBusy}
          onToggleMcp={handleToggleMcp}
        />
      )}

      <div className="flex-1">
        {view === 'home' && (
          <HomeView
            areaLabel={selectedAddress?.area || 'North Campus'}
            restaurants={restaurants}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            config={config}
            scenarios={DEMO_SCENARIOS}
            onOpenRestaurant={handleOpenRestaurant}
            onLoadScenario={handleLoadScenario}
            onOpenLab={openLab}
          />
        )}

        {view === 'restaurant' && activeRestaurant && (
          <RestaurantMenuView
            restaurant={activeRestaurant}
            items={menuItems}
            loading={loadingMenu}
            error={menuError}
            cart={cart}
            onBack={() => setView('home')}
            onAddItem={handleAddItem}
            onUpdateQty={handleUpdateMenuQty}
            onOpenCart={() => {
              setView('cart');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSearchRemote={handleSearchRemoteMenu}
            onOpenMcpLogs={() => openLab('mcp')}
          />
        )}

        {view === 'cart' && (
          <CartView
            cart={cart}
            selectedAddress={selectedAddress}
            recommendations={recommendations}
            loadingRecs={loadingRecs}
            config={config}
            dismissedIds={dismissedIds}
            lastSwapBanner={lastSwapBanner}
            onBackToMenu={() => {
              if (activeRestaurant) {
                setView('restaurant');
              } else if (cart.restaurantId) {
                const rest = restaurants.find((r) => r.id === cart.restaurantId);
                if (rest) handleOpenRestaurant(rest);
                else setView('home');
              } else {
                setView('home');
              }
            }}
            onGoHome={() => setView('home')}
            onUpdateQty={handleUpdateCartQty}
            onClearCart={handleClearCart}
            onCompare={handleCompare}
            onSwapRequest={handleSwapRequest}
            onKeepOriginal={handleKeepOriginal}
            onUpdateConfig={handleUpdateConfig}
            onOpenLab={openLab}
            onUndoSwap={handleUndoSwap}
            canUndoSwap={Boolean(previousCartSnapshot)}
          />
        )}
      </div>

      {/* Subtle footer attribution (hidden on cart so sticky bar stays clean) */}
      {!(view === 'cart' && cart.items.length > 0) && (
        <footer className="bg-white border-t border-[#E9E9EB] py-4 px-4 text-center text-[12px] text-[#686B78]">
          Smart Swap Prototype · Nutrition values are estimates · No real orders placed.
        </footer>
      )}

      {/* Screen 2 & 3 Modal: Nutrition Comparison */}
      <ComparisonModal
        candidate={comparingCandidate}
        onClose={() => setComparingCandidate(null)}
        onConfirmSwap={handleSwapRequest}
        onKeepOriginal={handleKeepOriginal}
      />

      {/* Screen 4 Modal: Explicit Swap Confirmation */}
      <SwapConfirmModal
        candidate={confirmingCandidate}
        currentRestaurantName={cart.restaurantName}
        isSubmitting={swappingBusy}
        error={swapError}
        onConfirm={handleExecuteSwap}
        onCancel={handleCancelConfirm}
      />

      {/* Standard Swiggy single-restaurant replace modal */}
      {pendingReplaceItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-[420px] w-full p-6 shadow-2xl border border-[#E9E9EB]">
            <h3 className="text-[18px] font-extrabold text-[#02060C]">
              Replace cart item?
            </h3>
            <p className="text-[13px] text-[#686B78] mt-2 leading-relaxed">
              Your cart contains dishes from <strong>{cart.restaurantName}</strong>. Do you want to discard the selection and add <strong>{pendingReplaceItem.name}</strong> from <strong>{pendingReplaceItem.restaurant_name}</strong>?
            </p>
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setPendingReplaceItem(null)}
                className="flex-1 py-2.5 rounded-xl border border-[#1BA672] text-[#1BA672] font-extrabold text-[13px]"
              >
                No
              </button>
              <button
                onClick={handleConfirmReplaceCart}
                className="flex-1 py-2.5 rounded-xl bg-[#1BA672] text-white font-extrabold text-[13px]"
              >
                Yes, Start Afresh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lab & MCP Inspector Slide-Over Drawer */}
      <McpLabDrawer
        open={labOpen}
        activeTab={labTab}
        onTabChange={setLabTab}
        onClose={() => setLabOpen(false)}
        config={config}
        onUpdateConfig={handleUpdateConfig}
        authStatus={authStatus}
        mcpTools={mcpTools}
        mcpToolsSource={mcpToolsSource}
        toolLogs={toolLogs}
        cartItemShape={cartItemShape}
        onRefreshMcp={refreshMcp}
        onConnectMcp={handleConnectMcp}
        onSwitchProvider={handleSwitchProvider}
        analyticsCounts={analyticsCounts}
        analyticsEvents={analyticsEvents}
        ctr={ctr}
        swapRate={swapRate}
        recommendations={recommendations}
        scenarios={DEMO_SCENARIOS}
        onLoadScenario={handleLoadScenario}
        mcpBusy={mcpBusy}
        mcpMessage={mcpMessage}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-5 py-2.5 rounded-full bg-[#02060C] text-white text-[13px] font-bold shadow-xl pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}
