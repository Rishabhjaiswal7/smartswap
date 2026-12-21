import type { Address, Cart, CartLine, Loc, MenuItem, Restaurant } from '../types';

/**
 * Abstract food data provider matching Section 7.2 of Smart Swap spec.
 * Both SwiggyMcpProvider (real MCP server) and MockProvider (offline demo pack)
 * implement this interface so the UI and swap engine never break if MCP is unavailable.
 *
 * SAFETY: place_food_order is intentionally excluded from this interface.
 */
export interface FoodProvider {
  readonly mode: 'mock' | 'swiggy_mcp';
  getAddresses(): Promise<Address[]>;
  searchRestaurants(q: string, loc: Loc): Promise<Restaurant[]>;
  searchMenu(
    q: string,
    loc: Loc,
    restaurantId?: string,
    veg?: boolean
  ): Promise<MenuItem[]>;
  getMenu(restaurantId: string): Promise<MenuItem[]>;
  setCart(restaurantId: string, items: CartLine[]): Promise<Cart>;
  getCart(): Promise<Cart>;
  flushCart(): Promise<void>;
}
