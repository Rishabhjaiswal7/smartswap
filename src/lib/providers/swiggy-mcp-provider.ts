import { matchNutritionRecord } from '../nutrition';
import type {
  Address,
  Cart,
  CartLine,
  Loc,
  MenuItem,
  Restaurant,
} from '../types';
import type { FoodProvider } from './interface';
import { SwiggyMcpClient } from './swiggy-mcp-client';
import type { ServerSessionState } from '../server/session-store';

/**
 * Parses money values from Swiggy MCP responses.
 * Handles numbers in rupees (249), numbers in paise (24900), strings ("₹249"),
 * and nested objects ({ units, nanos } / { amount } / { value }).
 */
function parseMoneyInRupees(
  raw: unknown,
  opts?: { preferPaise?: boolean; fallback?: number }
): number {
  const fallback = opts?.fallback ?? 0;
  if (raw === null || raw === undefined || raw === '') return fallback;

  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if ('units' in obj) {
      return Math.round(Number(obj.units ?? 0) + Number(obj.nanos ?? 0) / 1e9);
    }
    if ('amount' in obj) return parseMoneyInRupees(obj.amount, opts);
    if ('value' in obj) return parseMoneyInRupees(obj.value, opts);
    if ('finalPrice' in obj) return parseMoneyInRupees(obj.finalPrice, { preferPaise: true, fallback });
    return fallback;
  }

  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[^\d.]/g, '');
    if (!cleaned) return fallback;
    const n = Number(cleaned);
    if (!Number.isFinite(n)) return fallback;
    if (opts?.preferPaise && n >= 2000 && Number.isInteger(n) && n % 100 === 0) {
      return Math.round(n / 100);
    }
    return Math.round(n);
  }

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw === 0) return 0;
    // Swiggy frequently returns INR prices in paise (e.g., 35000 = ₹350)
    if (opts?.preferPaise && raw >= 2000) return Math.round(raw / 100);
    if (raw >= 5000 && Number.isInteger(raw) && raw % 100 === 0) {
      return Math.round(raw / 100);
    }
    return Math.round(raw);
  }

  return fallback;
}

function parseCostForTwo(r: Record<string, unknown>): number {
  const candidates = [
    r.costForTwo,
    r.cost_for_two,
    r.costForTwoMessage,
    r.cost_for_two_message,
    r.priceForTwo,
    r.averageCostForTwo,
  ];
  for (const c of candidates) {
    if (c === undefined || c === null || c === '') continue;
    const parsed = parseMoneyInRupees(c, { fallback: 0 });
    if (parsed > 0) return parsed;
  }
  return 0;
}

function parsePositiveNumber(raw: unknown, fallback: number): number {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'string') {
    const m = raw.match(/[\d.]+/);
    if (m) {
      const n = Number(m[0]);
      if (Number.isFinite(n)) return n;
    }
    return fallback;
  }
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function isDemoAddressId(id?: string): boolean {
  return Boolean(id && /^addr-(nc|hk|ns)-\d+$/.test(id));
}

function looksLikeMenuItem(obj: Record<string, unknown>): boolean {
  const hasId = Boolean(
    obj.menu_item_id || obj.itemId || obj.item_id || obj.id || obj.dishId
  );
  const hasName = typeof obj.name === 'string' && obj.name.trim().length > 0;
  const hasMenuField =
    'price' in obj ||
    'finalPrice' in obj ||
    'defaultPrice' in obj ||
    'priceInRupees' in obj ||
    'isVeg' in obj ||
    'veg' in obj ||
    'inStock' in obj ||
    'itemAttribute' in obj;
  // Exclude category wrapper objects that contain child item arrays
  const isWrapper =
    Array.isArray(obj.items) ||
    Array.isArray(obj.dishes) ||
    Array.isArray(obj.itemCards) ||
    Array.isArray(obj.categories) ||
    Array.isArray(obj.subcategories);
  return hasId && hasName && hasMenuField && !isWrapper;
}

/**
 * Recursively extracts menu items from any Swiggy MCP menu response shape:
 * - flat arrays
 * - { categories: [{ title, items: [...], subcategories: [...] }] }
 * - { menu: [...] } / { itemCards: [{ card: { info: {...} } }] }
 * - { restaurantMenu: ... } / { cards: [...] }
 */
function extractMenuItemsDeep(
  node: unknown,
  currentCategory = 'Recommended',
  visited = new Set<object>()
): Array<{ raw: Record<string, unknown>; category: string }> {
  const out: Array<{ raw: Record<string, unknown>; category: string }> = [];
  if (!node || typeof node !== 'object') return out;
  if (visited.has(node as object)) return out;
  visited.add(node as object);

  if (Array.isArray(node)) {
    for (const el of node) {
      out.push(...extractMenuItemsDeep(el, currentCategory, visited));
    }
    return out;
  }

  const obj = node as Record<string, unknown>;

  // Swiggy card.info pattern
  if (obj.info && typeof obj.info === 'object' && looksLikeMenuItem(obj.info as Record<string, unknown>)) {
    const info = obj.info as Record<string, unknown>;
    out.push({
      raw: info,
      category: String(info.category ?? currentCategory),
    });
    return out;
  }

  if (looksLikeMenuItem(obj)) {
    out.push({
      raw: obj,
      category: String(obj.category ?? currentCategory),
    });
    return out;
  }

  // Update category label when descending into a category / section node
  const nextCategory =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : typeof obj.categoryName === 'string' && obj.categoryName.trim()
        ? obj.categoryName.trim()
        : typeof obj.name === 'string' &&
            obj.name.trim() &&
            (Array.isArray(obj.items) ||
              Array.isArray(obj.dishes) ||
              Array.isArray(obj.itemCards) ||
              Array.isArray(obj.subcategories))
          ? obj.name.trim()
          : currentCategory;

  const containerKeys = [
    'items',
    'menuItems',
    'menu_items',
    'dishes',
    'itemCards',
    'categories',
    'subcategories',
    'subCategories',
    'menu',
    'sections',
    'cards',
    'card',
    'groupedCard',
    'cardGroupMap',
    'REGULAR',
    'restaurantMenu',
    'results',
    'data',
  ];

  let descended = false;
  for (const key of containerKeys) {
    if (key in obj && obj[key] && typeof obj[key] === 'object') {
      descended = true;
      out.push(...extractMenuItemsDeep(obj[key], nextCategory, visited));
    }
  }

  // Fallback: walk unknown nested arrays/objects gently if nothing matched known keys
  if (!descended) {
    for (const [k, v] of Object.entries(obj)) {
      if (k === 'variants' || k === 'variantsV2' || k === 'addons' || k === 'valid_addons') continue;
      if (v && typeof v === 'object') {
        out.push(...extractMenuItemsDeep(v, nextCategory, visited));
      }
    }
  }

  return out;
}

function dedupeMenuItems(items: MenuItem[]): MenuItem[] {
  const seen = new Set<string>();
  const out: MenuItem[] = [];
  for (const item of items) {
    const key = item.menu_item_id || `${item.restaurant_id}:${item.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function extractRestaurantList(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw as Record<string, unknown>[];
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as Record<string, unknown>;
  for (const key of ['restaurants', 'results', 'items', 'data', 'list']) {
    if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
  }
  return [];
}

function extractAddressList(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw as Record<string, unknown>[];
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as Record<string, unknown>;
  for (const key of ['addresses', 'savedAddresses', 'results', 'items', 'data']) {
    if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
  }
  return [];
}

/**
 * Live Swiggy MCP Provider implementing FoodProvider over Streamable HTTP JSON-RPC 2.0.
 * Copies menu_item_id and restaurant_id verbatim as returned by Swiggy MCP (Section 6.3).
 * Never calls place_food_order.
 */
export class SwiggyMcpProvider implements FoodProvider {
  readonly mode = 'swiggy_mcp' as const;
  private client: SwiggyMcpClient;

  constructor(private session: ServerSessionState) {
    this.client = new SwiggyMcpClient(session);
  }

  private getSafeAddressId(explicit?: string): string | undefined {
    const candidate = explicit || this.session.selectedAddressId;
    if (!candidate || isDemoAddressId(candidate)) return undefined;
    return candidate;
  }

  private async ensureLiveAddressId(): Promise<string | undefined> {
    const existing = this.getSafeAddressId();
    if (existing) return existing;
    try {
      const addresses = await this.getAddresses();
      if (addresses[0]?.id) {
        this.session.selectedAddressId = addresses[0].id;
        return addresses[0].id;
      }
    } catch {
      // ignore
    }
    return undefined;
  }

  async getAddresses(): Promise<Address[]> {
    const raw = await this.client.callTool<unknown>('get_addresses', {});
    const list = extractAddressList(raw);

    const addresses = list.map((a, idx) => {
      const line = String(a.addressLine ?? a.address_line ?? a.address ?? a.formattedAddress ?? '');
      const area = String(
        a.area ?? a.locality ?? a.subLocality ?? a.annotation ?? a.label ?? line.split(',')[0] ?? 'Saved Address'
      );
      return {
        id: String(a.addressId ?? a.address_id ?? a.id ?? `addr-${idx}`),
        label: String(a.label ?? a.annotation ?? a.tag ?? a.name ?? `Saved Address ${idx + 1}`),
        addressLine: line,
        area,
        city: String(a.city ?? 'India'),
        lat: Number(a.latitude ?? a.lat ?? 28.6815),
        lng: Number(a.longitude ?? a.lng ?? 77.2065),
      };
    });

    // Replace stale Demo Pack addressId with the user's real Swiggy addressId
    if (
      addresses.length > 0 &&
      (isDemoAddressId(this.session.selectedAddressId) ||
        !addresses.some((a) => a.id === this.session.selectedAddressId))
    ) {
      this.session.selectedAddressId = addresses[0].id;
    }

    return addresses;
  }

  async searchRestaurants(q: string, loc: Loc): Promise<Restaurant[]> {
    const addressId = this.getSafeAddressId(loc.addressId) ?? (await this.ensureLiveAddressId());
    const args: Record<string, unknown> = { query: q || 'biryani' };
    if (addressId) {
      args.addressId = addressId;
    } else {
      args.latitude = loc.lat;
      args.longitude = loc.lng;
    }

    const raw = await this.client.callTool<unknown>('search_restaurants', args);
    const list = extractRestaurantList(raw);

    return list.map((r) => {
      const status = String(r.availabilityStatus ?? r.status ?? 'OPEN').toUpperCase();
      const sla = (r.sla as Record<string, unknown> | undefined) ?? undefined;
      const discount = (r.aggregatedDiscountInfoV3 as Record<string, unknown> | undefined) ?? undefined;
      const offerText =
        typeof r.offerText === 'string'
          ? r.offerText
          : discount
            ? [discount.header, discount.subHeader].filter(Boolean).join(' ')
            : undefined;
      const imageUrl =
        typeof r.image === 'string'
          ? r.image
          : typeof r.imageUrl === 'string'
            ? r.imageUrl
            : typeof r.image_url === 'string'
              ? r.image_url
              : '/images/curry-hero.jpg';

      return {
        id: String(r.id ?? r.restaurant_id ?? r.restaurantId ?? ''),
        name: String(r.name ?? 'Restaurant'),
        cuisines: Array.isArray(r.cuisines)
          ? (r.cuisines as string[])
          : String(r.cuisines ?? '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
        avgRating: parsePositiveNumber(r.avgRating ?? r.avg_rating ?? r.rating, 4.0),
        ratingCount:
          typeof r.totalRatingsString === 'string'
            ? r.totalRatingsString
            : typeof r.ratingCount === 'string'
              ? r.ratingCount
              : undefined,
        deliveryTimeMinutes: Math.round(
          parsePositiveNumber(
            r.deliveryTimeMinutes ?? r.delivery_time_minutes ?? r.deliveryTime ?? sla?.deliveryTime,
            30
          )
        ),
        distanceKm: Number(
          parsePositiveNumber(r.distanceKm ?? r.distance_km ?? r.distance ?? sla?.lastMileTravel, 2.0).toFixed(1)
        ),
        costForTwo: parseCostForTwo(r),
        area: String(r.areaName ?? r.area ?? r.locality ?? 'Nearby'),
        availabilityStatus:
          status === 'CLOSED'
            ? 'CLOSED'
            : status === 'UNAVAILABLE'
              ? 'UNAVAILABLE'
              : 'OPEN',
        veg: Boolean(r.veg ?? r.isVeg ?? false),
        offerText,
        deliveryCharge: parseMoneyInRupees(r.deliveryCharge ?? r.delivery_charge, { fallback: 29 }),
        image: imageUrl,
      };
    });
  }

  private cacheMenuMeta(items: Array<{ menu_item_id: string; name?: string; price: number; image?: string; isVeg?: boolean }>) {
    if (!this.session.liveItemMeta) {
      this.session.liveItemMeta = {};
    }
    for (const item of items) {
      if (item.menu_item_id && item.price > 0) {
        this.session.liveItemMeta[item.menu_item_id] = {
          price: item.price,
          image: item.image,
          isVeg: item.isVeg,
          name: item.name,
        };
      }
      if (item.name && item.price > 0) {
        this.session.liveItemMeta[`name:${item.name.toLowerCase().trim()}`] = {
          price: item.price,
          image: item.image,
          isVeg: item.isVeg,
          name: item.name,
        };
      }
    }
  }

  private lookupMenuMeta(id: string, name?: string) {
    const cache = this.session.liveItemMeta;
    if (!cache) return undefined;
    if (id && cache[id]) return cache[id];
    if (name && cache[`name:${name.toLowerCase().trim()}`]) {
      return cache[`name:${name.toLowerCase().trim()}`];
    }
    return undefined;
  }

  async searchMenu(
    q: string,
    loc: Loc,
    restaurantId?: string,
    veg?: boolean
  ): Promise<MenuItem[]> {
    const addressId = this.getSafeAddressId(loc.addressId) ?? (await this.ensureLiveAddressId());
    const args: Record<string, unknown> = { query: q || 'paneer' };
    if (addressId) {
      args.addressId = addressId;
    } else {
      args.latitude = loc.lat;
      args.longitude = loc.lng;
    }
    if (restaurantId) args.restaurantIdOfAddedItem = restaurantId;
    if (veg !== undefined) args.vegFilter = veg ? 1 : 0;

    const raw = await this.client.callTool<unknown>('search_menu', args);
    const extracted = extractMenuItemsDeep(raw);
    const items = dedupeMenuItems(
      extracted.map(({ raw: item, category }) =>
        this.mapMenuItem(item, restaurantId, category)
      )
    );
    this.cacheMenuMeta(items);
    return items;
  }

  async getMenu(restaurantId: string): Promise<MenuItem[]> {
    const addressId = await this.ensureLiveAddressId();
    const args: Record<string, unknown> = { restaurantId };
    if (addressId) args.addressId = addressId;

    let mapped: MenuItem[] = [];

    try {
      const raw = await this.client.callTool<unknown>('get_restaurant_menu', args);
      const extracted = extractMenuItemsDeep(raw);
      mapped = dedupeMenuItems(
        extracted.map(({ raw: item, category }) =>
          this.mapMenuItem(item, restaurantId, category)
        )
      );
    } catch {
      // Fall through to search_menu fallback below
    }

    // Fallback: if get_restaurant_menu returned 0 items (e.g. pagination/schema mismatch),
    // fetch dishes using search_menu scoped to this restaurantId
    if (mapped.length === 0) {
      const fallbackQueries = ['veg', 'chicken', 'paneer', 'biryani'];
      const collected: MenuItem[] = [];
      for (const q of fallbackQueries) {
        try {
          const items = await this.searchMenu(
            q,
            { lat: 28.6815, lng: 77.2065, addressId },
            restaurantId
          );
          collected.push(...items);
          if (collected.length >= 16) break;
        } catch {
          // try next query
        }
      }
      mapped = dedupeMenuItems(collected);
    }

    this.cacheMenuMeta(mapped);
    return mapped;
  }

  async setCart(restaurantId: string, items: CartLine[]): Promise<Cart> {
    this.cacheMenuMeta(items);
    const addressId = await this.ensureLiveAddressId();
    // Clean swap reliability: flush first when switching restaurants
    const current = await this.getCart().catch(() => null);
    if (current?.restaurantId && current.restaurantId !== restaurantId) {
      await this.flushCart();
    }

    const args: Record<string, unknown> = {
      restaurantId,
      cartItems: items.map((i) => ({
        menu_item_id: i.menu_item_id,
        quantity: i.quantity,
      })),
    };
    if (addressId) args.addressId = addressId;

    await this.client.callTool('update_food_cart', args);

    // Section 6.2: update_food_cart renders nothing — always call get_food_cart afterwards
    return this.getCart();
  }

  async getCart(): Promise<Cart> {
    const addressId = this.getSafeAddressId();
    const args: Record<string, unknown> = addressId ? { addressId } : {};

    const raw = (await this.client.callTool<Record<string, unknown>>(
      'get_food_cart',
      args
    )) as Record<string, unknown>;

    const container =
      raw && typeof raw.cart === 'object' && raw.cart !== null
        ? (raw.cart as Record<string, unknown>)
        : raw ?? {};

    const rawItems = Array.isArray(container.items)
      ? (container.items as Record<string, unknown>[])
      : Array.isArray(container.cartItems)
        ? (container.cartItems as Record<string, unknown>[])
        : Array.isArray(container.cart_items)
          ? (container.cart_items as Record<string, unknown>[])
          : [];

    const pricingObj =
      (container.pricing as Record<string, unknown>) ??
      (container.bill as Record<string, unknown>) ??
      (container.billDetails as Record<string, unknown>) ??
      container;

    const restaurantObj =
      container.restaurant && typeof container.restaurant === 'object'
        ? (container.restaurant as Record<string, unknown>)
        : undefined;

    const restId =
      container.restaurantId ??
      container.restaurant_id ??
      restaurantObj?.id ??
      restaurantObj?.restaurant_id ??
      null;

    const restName =
      container.restaurantName ??
      container.restaurant_name ??
      restaurantObj?.name ??
      null;

    const etaRaw =
      container.deliveryTimeMinutes ??
      container.delivery_time_minutes ??
      container.eta ??
      restaurantObj?.deliveryTimeMinutes;

    const mappedItems: CartLine[] = rawItems.map((i) => {
      const id = String(i.menu_item_id ?? i.itemId ?? i.item_id ?? i.id ?? '');
      const name = String(i.name ?? i.itemName ?? i.title ?? 'Menu Item');
      const qty = Math.max(1, Number(i.quantity ?? i.qty ?? 1));
      const cached = this.lookupMenuMeta(id, name);

      // Try all Swiggy MCP unit price keys first
      const rawUnitPrice =
        i.price ??
        i.finalPrice ??
        i.final_price ??
        i.itemPrice ??
        i.item_price ??
        i.basePrice ??
        i.base_price ??
        i.effectivePrice ??
        i.effective_price ??
        i.unitPrice ??
        i.unit_price ??
        i.priceInRupees ??
        i.price_in_rupees ??
        i.displayPrice ??
        i.defaultPrice;

      let unitPrice = parseMoneyInRupees(rawUnitPrice, {
        preferPaise:
          ('finalPrice' in i || 'defaultPrice' in i) &&
          !('priceInRupees' in i) &&
          !('price_in_rupees' in i),
        fallback: 0,
      });

      // Fallback: derive unit price from line total/subtotal if returned
      if (unitPrice <= 0) {
        const lineTotal = parseMoneyInRupees(
          i.total ?? i.totalPrice ?? i.total_price ?? i.subTotal ?? i.subtotal ?? i.lineTotal ?? i.item_total,
          { fallback: 0 }
        );
        if (lineTotal > 0) unitPrice = Math.round(lineTotal / qty);
      }

      // Final fallback: use the real menu price we cached during getMenu/searchMenu/setCart
      if (unitPrice <= 0 && cached?.price) {
        unitPrice = cached.price;
      }

      const itemAttr = i.itemAttribute as Record<string, unknown> | undefined;
      const isVeg =
        typeof i.isVeg === 'boolean'
          ? i.isVeg
          : typeof i.veg === 'boolean'
            ? i.veg
            : typeof itemAttr?.vegClassifier === 'string'
              ? itemAttr.vegClassifier.toUpperCase() === 'VEG'
              : cached?.isVeg ?? true;

      return {
        menu_item_id: id,
        name,
        quantity: qty,
        price: unitPrice,
        isVeg,
        restaurant_id: restId ? String(restId) : '',
        image:
          typeof i.image === 'string'
            ? i.image
            : typeof i.imageUrl === 'string'
              ? i.imageUrl
              : cached?.image,
      };
    });

    const computedItemTotal = mappedItems.reduce((sum, l) => sum + l.price * l.quantity, 0);
    const parsedItemTotal = parseMoneyInRupees(
      pricingObj.item_total ?? pricingObj.itemTotal ?? pricingObj.subTotal ?? pricingObj.subtotal,
      { fallback: 0 }
    );
    const itemTotal = parsedItemTotal > 0 ? parsedItemTotal : computedItemTotal;
    const deliveryCharge = parseMoneyInRupees(
      pricingObj.delivery_charge ?? pricingObj.deliveryCharge ?? pricingObj.deliveryFee ?? pricingObj.delivery_fee,
      { fallback: mappedItems.length > 0 ? 29 : 0 }
    );
    const taxesAndCharges = parseMoneyInRupees(
      pricingObj.taxes_and_charges ?? pricingObj.taxesAndCharges ?? pricingObj.taxes ?? pricingObj.tax ?? pricingObj.gst,
      { fallback: itemTotal > 0 ? Math.round(itemTotal * 0.05) : 0 }
    );
    const parsedToPay = parseMoneyInRupees(
      pricingObj.to_pay ?? pricingObj.toPay ?? pricingObj.total ?? pricingObj.finalAmount ?? pricingObj.grandTotal ?? pricingObj.amountToPay,
      { fallback: 0 }
    );
    const toPay = parsedToPay > 0 ? parsedToPay : itemTotal + deliveryCharge + taxesAndCharges;

    return {
      restaurantId: restId ? String(restId) : null,
      restaurantName: restName ? String(restName) : null,
      deliveryTimeMinutes: etaRaw ? Math.round(parsePositiveNumber(etaRaw, 30)) : null,
      items: mappedItems,
      pricing: {
        item_total: itemTotal,
        delivery_charge: deliveryCharge,
        taxes_and_charges: taxesAndCharges,
        to_pay: toPay,
      },
      provider: 'swiggy_mcp',
      lastSyncedAt: new Date().toISOString(),
    };
  }

  async flushCart(): Promise<void> {
    await this.client.callTool('flush_food_cart', {});
  }

  private mapMenuItem(
    m: Record<string, unknown>,
    fallbackRestId?: string,
    fallbackCategory?: string
  ): MenuItem {
    const name = String(m.name ?? m.title ?? 'Menu Item');
    const itemAttr = m.itemAttribute as Record<string, unknown> | undefined;
    const isVeg =
      typeof m.isVeg === 'boolean'
        ? m.isVeg
        : typeof m.isVeg === 'number'
          ? m.isVeg === 1
          : typeof m.veg === 'boolean'
            ? m.veg
            : typeof itemAttr?.vegClassifier === 'string'
              ? itemAttr.vegClassifier.toUpperCase() === 'VEG'
              : true;

    const ratings = m.ratings as Record<string, unknown> | undefined;
    const aggRating = ratings?.aggregatedRating as Record<string, unknown> | undefined;
    const ratingVal = m.rating ?? aggRating?.rating;

    const priceInRupees = parseMoneyInRupees(
      m.priceInRupees ?? m.displayPrice ?? m.finalPrice ?? m.defaultPrice ?? m.price,
      {
        preferPaise:
          !('priceInRupees' in m) &&
          !('displayPrice' in m) &&
          ('finalPrice' in m || 'defaultPrice' in m),
      }
    );

    const imageUrl =
      typeof m.image === 'string'
        ? m.image
        : typeof m.imageUrl === 'string'
          ? m.imageUrl
          : typeof m.image_url === 'string'
            ? m.image_url
            : undefined;

    return {
      menu_item_id: String(m.menu_item_id ?? m.itemId ?? m.item_id ?? m.id ?? ''),
      name,
      description: String(m.description ?? m.desc ?? ''),
      category: String(m.category ?? fallbackCategory ?? 'Menu'),
      price: priceInRupees,
      isVeg,
      inStock: m.inStock !== false && m.in_stock !== false && m.available !== false,
      isBestseller: Boolean(m.isBestseller ?? m.bestseller ?? false),
      rating: ratingVal ? parsePositiveNumber(ratingVal, 0) || undefined : undefined,
      restaurant_id: String(
        m.restaurant_id ?? m.restaurantId ?? fallbackRestId ?? ''
      ),
      restaurant_name:
        typeof m.restaurant_name === 'string'
          ? m.restaurant_name
          : typeof m.restaurantName === 'string'
            ? m.restaurantName
            : undefined,
      deliveryTimeMinutes: m.deliveryTimeMinutes
        ? Math.round(parsePositiveNumber(m.deliveryTimeMinutes, 30))
        : undefined,
      availabilityStatus: 'OPEN',
      image: imageUrl,
      nutrition: matchNutritionRecord(name),
    };
  }
}
