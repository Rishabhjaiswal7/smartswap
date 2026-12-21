import demoPack from '@/data/demo-pack.json';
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
import {
  pushToolLog,
  type ServerSessionState,
} from '../server/session-store';

const addresses = demoPack.addresses as Address[];
const restaurants = demoPack.restaurants as Restaurant[];
const rawMenuItems = demoPack.menuItems as MenuItem[];

function enrichMenuItem(item: MenuItem): MenuItem {
  const rest = restaurants.find((r) => r.id === item.restaurant_id);
  return {
    ...item,
    restaurant_name: rest?.name,
    restaurant_rating: rest?.avgRating,
    deliveryTimeMinutes: rest?.deliveryTimeMinutes,
    deliveryCharge: rest?.deliveryCharge ?? 29,
    availabilityStatus: rest?.availabilityStatus ?? 'OPEN',
    nutrition: matchNutritionRecord(item.name),
  };
}

export function getDemoRestaurants(): Restaurant[] {
  return restaurants;
}

export function getDemoRestaurantById(id: string): Restaurant | undefined {
  return restaurants.find((r) => r.id === id);
}

export function computeCartPricing(
  items: CartLine[],
  restaurant?: Restaurant
): Cart['pricing'] {
  if (items.length === 0) {
    return {
      item_total: 0,
      delivery_charge: 0,
      taxes_and_charges: 0,
      to_pay: 0,
    };
  }
  const itemTotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryCharge = restaurant?.deliveryCharge ?? 29;
  const taxesAndCharges = Math.round(itemTotal * 0.05 + 6); // 5% GST + ₹6 platform fee
  return {
    item_total: Math.round(itemTotal),
    delivery_charge: Math.round(deliveryCharge),
    taxes_and_charges: taxesAndCharges,
    to_pay: Math.round(itemTotal + deliveryCharge + taxesAndCharges),
  };
}

export class MockProvider implements FoodProvider {
  readonly mode = 'mock' as const;

  constructor(private session: ServerSessionState) {}

  async getAddresses(): Promise<Address[]> {
    const start = Date.now();
    pushToolLog(this.session, {
      tool: 'get_addresses',
      provider: 'mock',
      durationMs: Math.max(4, Date.now() - start),
      ok: true,
      summary: `Loaded ${addresses.length} Delhi NCR demo addresses`,
      responsePreview: { count: addresses.length, ids: addresses.map((a) => a.id) },
    });
    return addresses;
  }

  async searchRestaurants(q: string, loc: Loc): Promise<Restaurant[]> {
    const start = Date.now();
    const query = q.trim().toLowerCase();
    const matched = restaurants.filter((r) => {
      if (!query) return true;
      return (
        r.name.toLowerCase().includes(query) ||
        r.cuisines.some((c) => c.toLowerCase().includes(query)) ||
        r.area.toLowerCase().includes(query)
      );
    });

    pushToolLog(this.session, {
      tool: 'search_restaurants',
      provider: 'mock',
      durationMs: Math.max(6, Date.now() - start),
      ok: true,
      summary: `Found ${matched.length} restaurants for "${q || 'all'}"`,
      request: { query: q, lat: loc.lat, lng: loc.lng },
      responsePreview: {
        count: matched.length,
        open: matched.filter((r) => r.availabilityStatus === 'OPEN').length,
      },
    });
    return matched;
  }

  async searchMenu(
    q: string,
    loc: Loc,
    restaurantId?: string,
    veg?: boolean
  ): Promise<MenuItem[]> {
    const start = Date.now();
    const query = q.trim().toLowerCase();

    const matched = rawMenuItems
      .filter((item) => {
        if (restaurantId && item.restaurant_id !== restaurantId) return false;
        if (veg === true && !item.isVeg) return false;
        if (query) {
          const rest = restaurants.find((r) => r.id === item.restaurant_id);
          const haystack = `${item.name} ${item.description} ${item.category} ${rest?.name ?? ''}`.toLowerCase();
          return haystack.includes(query);
        }
        return true;
      })
      .map(enrichMenuItem);

    pushToolLog(this.session, {
      tool: 'search_menu',
      provider: 'mock',
      durationMs: Math.max(8, Date.now() - start),
      ok: true,
      summary: `${matched.length} menu items matched${restaurantId ? ` (scoped: ${restaurantId})` : ' (cross-restaurant)'}`,
      request: {
        query: q,
        restaurantIdOfAddedItem: restaurantId,
        vegFilter: veg === undefined ? undefined : veg ? 1 : 0,
        addressId: loc.addressId,
      },
      responsePreview: { count: matched.length },
    });
    return matched;
  }

  async getMenu(restaurantId: string): Promise<MenuItem[]> {
    const start = Date.now();
    const items = rawMenuItems
      .filter((item) => item.restaurant_id === restaurantId)
      .map(enrichMenuItem);
    const rest = getDemoRestaurantById(restaurantId);

    pushToolLog(this.session, {
      tool: 'get_restaurant_menu',
      provider: 'mock',
      durationMs: Math.max(6, Date.now() - start),
      ok: true,
      summary: `Fetched ${items.length} dishes from ${rest?.name ?? restaurantId}`,
      request: { restaurantId },
      responsePreview: { count: items.length, status: rest?.availabilityStatus },
    });
    return items;
  }

  async setCart(restaurantId: string, items: CartLine[]): Promise<Cart> {
    const start = Date.now();
    const rest = getDemoRestaurantById(restaurantId);
    const normalizedItems = items.filter((i) => i.quantity > 0).map((i) => {
      const liveItem = rawMenuItems.find((m) => m.menu_item_id === i.menu_item_id);
      return {
        ...i,
        price: liveItem ? liveItem.price : i.price,
        name: liveItem ? liveItem.name : i.name,
        isVeg: liveItem ? liveItem.isVeg : i.isVeg,
        image: liveItem?.image ?? i.image,
        description: liveItem?.description ?? i.description,
        restaurant_id: restaurantId,
      };
    });

    const updatedCart: Cart =
      normalizedItems.length === 0
        ? {
            restaurantId: null,
            restaurantName: null,
            deliveryTimeMinutes: null,
            items: [],
            pricing: computeCartPricing([]),
            provider: 'mock',
            lastSyncedAt: new Date().toISOString(),
          }
        : {
            restaurantId,
            restaurantName: rest?.name ?? 'Restaurant',
            restaurantArea: rest?.area,
            restaurantRating: rest?.avgRating,
            deliveryTimeMinutes: rest?.deliveryTimeMinutes ?? 28,
            items: normalizedItems,
            pricing: computeCartPricing(normalizedItems, rest),
            provider: 'mock',
            lastSyncedAt: new Date().toISOString(),
          };

    this.session.mockCart = updatedCart;

    pushToolLog(this.session, {
      tool: 'update_food_cart',
      provider: 'mock',
      durationMs: Math.max(10, Date.now() - start),
      ok: true,
      summary: `Updated cart (${normalizedItems.length} line item${normalizedItems.length === 1 ? '' : 's'} at ${updatedCart.restaurantName ?? 'empty'})`,
      request: {
        restaurantId,
        cartItems: normalizedItems.map((i) => ({
          menu_item_id: i.menu_item_id,
          quantity: i.quantity,
        })),
      },
      responsePreview: { ok: true, note: 'Follow with get_food_cart to read totals' },
    });

    // Per Section 6.2: update_food_cart renders nothing, always call get_food_cart afterwards.
    return this.getCart();
  }

  async getCart(): Promise<Cart> {
    const start = Date.now();
    const cart = this.session.mockCart;
    cart.lastSyncedAt = new Date().toISOString();
    pushToolLog(this.session, {
      tool: 'get_food_cart',
      provider: 'mock',
      durationMs: Math.max(5, Date.now() - start),
      ok: true,
      summary:
        cart.items.length > 0
          ? `Read cart: ₹${cart.pricing.to_pay} to pay · ${cart.deliveryTimeMinutes ?? 0} mins ETA`
          : 'Read cart: empty',
      responsePreview: {
        restaurantId: cart.restaurantId,
        itemCount: cart.items.reduce((s, i) => s + i.quantity, 0),
        pricing: cart.pricing,
      },
    });
    return structuredClone(cart);
  }

  async flushCart(): Promise<void> {
    const start = Date.now();
    this.session.mockCart = {
      restaurantId: null,
      restaurantName: null,
      deliveryTimeMinutes: null,
      items: [],
      pricing: computeCartPricing([]),
      provider: 'mock',
      lastSyncedAt: new Date().toISOString(),
    };
    pushToolLog(this.session, {
      tool: 'flush_food_cart',
      provider: 'mock',
      durationMs: Math.max(5, Date.now() - start),
      ok: true,
      summary: 'Cleared cart',
    });
  }
}
