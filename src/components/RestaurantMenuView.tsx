'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Minus,
  Plus,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import type { Cart, MenuItem, Restaurant } from '@/lib/types';
import { VegBadge } from './VegBadge';

interface RestaurantMenuViewProps {
  restaurant: Restaurant;
  items: MenuItem[];
  loading: boolean;
  error?: string | null;
  cart: Cart;
  onBack: () => void;
  onAddItem: (item: MenuItem) => void;
  onUpdateQty: (item: MenuItem, delta: number) => void;
  onOpenCart: () => void;
  onSearchRemote?: (q: string) => void;
  onOpenMcpLogs?: () => void;
}

export function RestaurantMenuView({
  restaurant,
  items,
  loading,
  error,
  cart,
  onBack,
  onAddItem,
  onUpdateQty,
  onOpenCart,
  onSearchRemote,
  onOpenMcpLogs,
}: RestaurantMenuViewProps) {
  const [vegOnly, setVegOnly] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');

  const isClosed = restaurant.availabilityStatus !== 'OPEN';

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    if (cart.restaurantId === restaurant.id) {
      for (const line of cart.items) {
        map.set(line.menu_item_id, line.quantity);
      }
    }
    return map;
  }, [cart, restaurant.id]);

  const grouped = useMemo(() => {
    const filtered = items.filter((i) => {
      if (vegOnly && !i.isVeg) return false;
      if (menuQuery.trim()) {
        const q = menuQuery.toLowerCase();
        return (
          i.name.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const groups = new Map<string, MenuItem[]>();
    for (const item of filtered) {
      const cat = item.category || 'Recommended';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat)!.push(item);
    }
    return Array.from(groups.entries());
  }, [items, vegOnly, menuQuery]);

  const cartItemCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <main className="max-w-[840px] mx-auto px-4 sm:px-6 pb-28 pt-5">
      {/* Breadcrumb */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#686B78] hover:text-[#FC8019] mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Home / Delhi NCR /{' '}
        <span className="text-[#02060C]">{restaurant.name}</span>
      </button>

      {/* Authentic Swiggy Restaurant Header Card */}
      <div className="bg-white rounded-3xl border border-[#E9E9EB] shadow-card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#02060C] tracking-tight">
              {restaurant.name}
            </h1>
            <div className="flex items-center gap-2 mt-1.5 text-[14px] font-bold text-[#02060C] flex-wrap">
              <span className="inline-flex items-center gap-1">
                <span className="w-5 h-5 rounded-full bg-[#219653] text-white inline-flex items-center justify-center">
                  <Star className="w-3 h-3 fill-white" />
                </span>
                {restaurant.avgRating.toFixed(1)}
                {restaurant.ratingCount && (
                  <span className="text-[#686B78] font-semibold">
                    ({restaurant.ratingCount} ratings)
                  </span>
                )}
              </span>
              {restaurant.costForTwo > 0 && (
                <>
                  <span>•</span>
                  <span>₹{restaurant.costForTwo} for two</span>
                </>
              )}
            </div>
            <p className="text-[13px] font-semibold text-[#FC8019] underline mt-1">
              {restaurant.cuisines.join(', ')}
            </p>
            <div className="mt-3 flex items-center gap-4 text-[13px] text-[#3D4152]">
              <span>
                <strong>Outlet:</strong> {restaurant.area}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[#02060C]">
                <Clock className="w-3.5 h-3.5 text-[#686B78]" />{' '}
                {restaurant.deliveryTimeMinutes} mins
              </span>
            </div>
          </div>

          <img
            src={restaurant.image || '/images/curry-hero.jpg'}
            alt={restaurant.name}
            className={`w-24 h-24 rounded-2xl object-cover border border-[#E9E9EB] shrink-0 hidden sm:block ${
              isClosed ? 'grayscale' : ''
            }`}
          />
        </div>

        {isClosed && (
          <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-center gap-2 text-[12px] font-bold text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            This restaurant is currently CLOSED and excluded from Smart Swap recommendations.
          </div>
        )}
      </div>

      {/* Menu Search + Veg Toggle */}
      <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 bg-[#ECEEF1] rounded-xl px-4 py-2.5">
          <Search className="w-4 h-4 text-[#686B78]" />
          <input
            type="text"
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && onSearchRemote && menuQuery.trim()) {
                onSearchRemote(menuQuery.trim());
              }
            }}
            placeholder="Search for dishes... (Press Enter to query live MCP)"
            className="w-full bg-transparent text-[14px] text-[#02060C] placeholder-[#686B78] focus:outline-none"
          />
        </div>
        <button
          onClick={() => setVegOnly((v) => !v)}
          className={`px-4 py-2.5 rounded-xl border text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-colors ${
            vegOnly
              ? 'bg-[#E9F7F1] border-[#0F8A65] text-[#0F8A65]'
              : 'bg-white border-[#D4D5D9] text-[#3D4152]'
          }`}
        >
          <VegBadge isVeg={true} /> Veg Only
        </button>
      </div>

      {/* Menu Categories & Dishes */}
      {loading ? (
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white animate-pulse" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-white border border-[#E9E9EB] shadow-card p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF2E7] text-[#FC8019] mx-auto flex items-center justify-center mb-3">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="text-[17px] font-extrabold text-[#02060C]">
            {error ? 'Could not load dishes from Swiggy MCP' : 'No dishes found for this restaurant'}
          </h3>
          <p className="text-[13px] text-[#686B78] max-w-[460px] mx-auto mt-1.5 leading-relaxed">
            {error
              ? error
              : 'Live Swiggy MCP returned no menu items for this outlet/filter. Try searching a dish directly via search_menu or inspect the MCP Tool Call Log to see the exact response shape.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2.5 flex-wrap">
            {onSearchRemote && (
              <button
                onClick={() => onSearchRemote(menuQuery.trim() || 'biryani')}
                className="px-4 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-[13px] font-extrabold"
              >
                Search &ldquo;{menuQuery.trim() || 'biryani'}&rdquo; on Live MCP
              </button>
            )}
            {onOpenMcpLogs && (
              <button
                onClick={onOpenMcpLogs}
                className="px-4 py-2 rounded-xl border border-[#D4D5D9] bg-white hover:bg-[#F4F5F7] text-[#02060C] text-[13px] font-bold"
              >
                Inspect MCP Call Log
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {grouped.map(([category, catItems]) => (
            <section
              key={category}
              className="bg-white rounded-3xl border border-[#E9E9EB] shadow-card overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#E9E9EB] flex items-center justify-between">
                <h2 className="text-[18px] font-extrabold text-[#02060C]">
                  {category} ({catItems.length})
                </h2>
              </div>

              <div className="divide-y divide-[#E9E9EB]">
                {catItems.map((item) => {
                  const qty = cartQtyMap.get(item.menu_item_id) ?? 0;
                  const proteinVal = item.nutrition?.nutrients.protein.value;
                  const calVal = item.nutrition?.nutrients.calories.value;

                  return (
                    <div
                      key={item.menu_item_id}
                      className="p-5 flex items-start justify-between gap-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <VegBadge isVeg={item.isVeg} size="md" />
                          {item.isBestseller && (
                            <span className="text-[11px] font-extrabold text-[#FC8019] flex items-center gap-0.5">
                              ★ Bestseller
                            </span>
                          )}
                        </div>
                        <h3 className="text-[16px] font-extrabold text-[#02060C] mt-1">
                          {item.name}
                        </h3>
                        <div className="text-[14px] font-bold text-[#02060C] mt-0.5">
                          ₹{item.price}
                        </div>

                        <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
                          {item.rating && (
                            <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#158258]">
                              <Star className="w-3 h-3 fill-[#158258]" />
                              {item.rating}
                              {item.ratingCount ? ` (${item.ratingCount})` : ''}
                            </span>
                          )}
                          {proteinVal !== null && proteinVal !== undefined && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E9F7F1] text-[#158258]"
                              title="Estimated from IFCT 2017 / USDA — not restaurant-verified"
                            >
                              <Sparkles className="w-2.5 h-2.5" /> ~{proteinVal}g protein · {calVal} kcal (Est.)
                            </span>
                          )}
                          {!item.nutrition && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[#686B78]">
                              Nutrition data unavailable
                            </span>
                          )}
                        </div>

                        <p className="text-[13px] text-[#686B78] mt-2 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      {/* Right Dish Photo + Swiggy ADD button */}
                      <div className="relative shrink-0 w-[124px]">
                        <div className="w-[124px] h-[112px] rounded-2xl overflow-hidden bg-[#F4F5F7] border border-[#E9E9EB]">
                          <img
                            src={item.image || restaurant.image || '/images/curry-hero.jpg'}
                            alt={item.name}
                            className={`w-full h-full object-cover ${
                              isClosed || !item.inStock ? 'grayscale opacity-60' : ''
                            }`}
                          />
                        </div>

                        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2">
                          {isClosed || !item.inStock ? (
                            <span className="px-3 py-1.5 rounded-lg bg-[#ECEEF1] text-[#686B78] border border-[#D4D5D9] text-[11px] font-extrabold uppercase whitespace-nowrap">
                              {isClosed ? 'Closed' : 'Sold out'}
                            </span>
                          ) : qty === 0 ? (
                            <button
                              onClick={() => onAddItem(item)}
                              className="px-7 py-1.5 rounded-lg bg-white hover:bg-[#F4F5F7] text-[#1BA672] border border-[#D4D5D9] shadow-md text-[13px] font-extrabold uppercase tracking-wide transition-all"
                            >
                              Add
                            </button>
                          ) : (
                            <div className="inline-flex items-center rounded-lg bg-white border border-[#1BA672] shadow-md overflow-hidden">
                              <button
                                onClick={() => onUpdateQty(item, -1)}
                                className="px-2.5 py-1.5 text-[#1BA672] hover:bg-[#E9F7F1]"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-[13px] font-extrabold text-[#1BA672]">
                                {qty}
                              </span>
                              <button
                                onClick={() => onUpdateQty(item, 1)}
                                className="px-2.5 py-1.5 text-[#1BA672] hover:bg-[#E9F7F1]"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Sticky Swiggy View Cart Bar */}
      {cartItemCount > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-32px)] max-w-[790px]">
          <button
            onClick={onOpenCart}
            className="w-full px-5 py-3.5 rounded-2xl bg-[#1BA672] hover:bg-[#158258] text-white shadow-2xl flex items-center justify-between transition-all"
          >
            <div className="text-left">
              <div className="text-[14px] font-extrabold">
                {cartItemCount} item{cartItemCount === 1 ? '' : 's'} added · ₹{cart.pricing.item_total}
              </div>
              <div className="text-[11px] text-white/90 font-medium">
                Tap to view Smart Swap nutrition comparison in cart
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[14px] font-extrabold uppercase tracking-wide">
              View Cart <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}
    </main>
  );
}
