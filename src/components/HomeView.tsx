'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import type { Restaurant, SwapConfig } from '@/lib/types';
import type { DemoScenario } from './McpLabDrawer';

interface HomeViewProps {
  areaLabel: string;
  restaurants: Restaurant[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  config: SwapConfig;
  scenarios: DemoScenario[];
  onOpenRestaurant: (restaurant: Restaurant) => void;
  onLoadScenario: (scenario: DemoScenario) => void;
  onOpenLab: (tab?: 'controls' | 'mcp' | 'analytics') => void;
}

const CATEGORIES = [
  { label: 'Burgers', query: 'burger', image: '/images/burger-hero.jpg' },
  { label: 'Rolls & Wraps', query: 'wrap', image: '/images/wrap-hero.jpg' },
  { label: 'Biryani', query: 'biryani', image: '/images/biryani-hero.jpg' },
  { label: 'North Indian', query: 'north indian', image: '/images/curry-hero.jpg' },
  { label: 'Pizzas', query: 'pizza', image: '/images/pizza-hero.jpg' },
  { label: 'Rice Bowls', query: 'bowl', image: '/images/bowl-hero.jpg' },
];

export function HomeView({
  areaLabel,
  restaurants,
  searchQuery,
  onSearchChange,
  config,
  scenarios,
  onOpenRestaurant,
  onLoadScenario,
  onOpenLab,
}: HomeViewProps) {
  const [filterFast, setFilterFast] = useState(false);
  const [filterTopRated, setFilterTopRated] = useState(false);
  const [filterBudget, setFilterBudget] = useState(false);

  const filtered = useMemo(() => {
    return restaurants.filter((r) => {
      if (filterFast && r.deliveryTimeMinutes > 28) return false;
      if (filterTopRated && r.avgRating < 4.3) return false;
      if (filterBudget && r.costForTwo > 360) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          r.name.toLowerCase().includes(q) ||
          r.cuisines.some((c) => c.toLowerCase().includes(q)) ||
          r.area.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [restaurants, filterFast, filterTopRated, filterBudget, searchQuery]);

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 pb-16">
      {/* Slim Swiggy-native Smart Swap Hero Banner */}
      <div className="mt-5 rounded-3xl bg-gradient-to-r from-[#02060C] via-[#1C2331] to-[#133A2C] text-white p-5 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-card overflow-hidden relative">
        <div className="max-w-[600px] relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1BA672]/25 border border-[#1BA672]/50 text-[#6EE7B7] text-[11px] font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> FoodForThought 2.0 · Swiggy MCP Prototype
          </div>
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-tight mt-2.5 leading-tight">
            Same budget. Same time.{' '}
            <span className="text-[#FC8019]">Better plate.</span>
          </h1>
          <p className="text-[13px] sm:text-[14px] text-white/80 mt-2 leading-relaxed">
            Compare nutrition, price, and delivery time right in your cart — swap only if you want.
          </p>
          <div className="mt-4 flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => onLoadScenario(scenarios[0])}
              className="px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-[13px] font-extrabold transition-colors inline-flex items-center gap-1.5 shadow-sm"
            >
              Try Burger Swap Demo <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Search */}
      <div className="lg:hidden mt-4 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E9E9EB]">
        <Search className="w-4 h-4 text-[#686B78]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search restaurants, cuisines or areas..."
          className="w-full text-[14px] focus:outline-none"
        />
      </div>

      {/* "What's on your mind?" Category Carousel (authentic Swiggy section) */}
      <section className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[#02060C] tracking-tight">
            What&apos;s on your mind?
          </h2>
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="text-[12px] font-bold text-[#FC8019] hover:underline"
            >
              Clear filter
            </button>
          )}
        </div>

        <div className="flex gap-5 overflow-x-auto no-scrollbar pb-2">
          {CATEGORIES.map((cat) => {
            const active =
              searchQuery.toLowerCase() === cat.query.toLowerCase();
            return (
              <button
                key={cat.label}
                onClick={() =>
                  onSearchChange(active ? '' : cat.query)
                }
                className="flex flex-col items-center gap-2 shrink-0 group focus:outline-none"
              >
                <div
                  className={`w-[96px] h-[96px] sm:w-[112px] sm:h-[112px] rounded-full overflow-hidden border-[3px] transition-all shadow-sm ${
                    active
                      ? 'border-[#FC8019] scale-105'
                      : 'border-white group-hover:scale-105'
                  }`}
                >
                  <img
                    src={cat.image}
                    alt={cat.label}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span
                  className={`text-[13px] font-bold ${
                    active ? 'text-[#FC8019]' : 'text-[#3D4152]'
                  }`}
                >
                  {cat.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <hr className="my-7 border-[#E9E9EB]" />

      {/* Top Restaurant Chains Grid (authentic Swiggy section) */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[#02060C] tracking-tight">
            Restaurants with online food delivery in {areaLabel}
          </h2>
          <span className="text-[12px] font-semibold text-[#686B78]">
            Showing {filtered.length} of {restaurants.length} restaurants
          </span>
        </div>

        {/* Swiggy Filter Chips */}
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-4">
          {[
            { label: 'Fast Delivery (≤28m)', active: filterFast, toggle: () => setFilterFast((v) => !v) },
            { label: 'Ratings 4.3+', active: filterTopRated, toggle: () => setFilterTopRated((v) => !v) },
            { label: 'Budget ≤ ₹360 for two', active: filterBudget, toggle: () => setFilterBudget((v) => !v) },
          ].map((chip) => (
            <button
              key={chip.label}
              onClick={chip.toggle}
              className={`px-3.5 py-2 rounded-full text-[12px] font-bold border whitespace-nowrap transition-all ${
                chip.active
                  ? 'bg-[#02060C] text-white border-[#02060C]'
                  : 'bg-white text-[#3D4152] border-[#D4D5D9] hover:border-[#02060C]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Restaurant Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((rest) => {
            const isClosed = rest.availabilityStatus !== 'OPEN';
            return (
              <button
                key={rest.id}
                onClick={() => onOpenRestaurant(rest)}
                className="text-left group focus:outline-none transition-transform duration-200 hover:scale-[0.985]"
              >
                {/* Photo container with Swiggy dark gradient & bold offer text */}
                <div className="relative h-[184px] w-full rounded-2xl overflow-hidden shadow-card group-hover:shadow-card-hover transition-shadow bg-[#E9E9EB]">
                  <img
                    src={rest.image || '/images/curry-hero.jpg'}
                    alt={rest.name}
                    className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                      isClosed ? 'grayscale opacity-70' : ''
                    }`}
                  />
                  <div className="absolute inset-0 swiggy-gradient-overlay" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between">
                    <span className="text-white text-[17px] font-black tracking-tight uppercase drop-shadow">
                      {isClosed ? 'CLOSED' : rest.offerText || 'ORDER NOW'}
                    </span>
                    {!isClosed && (
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1BA672] text-white shadow-sm">
                        Smart Swap
                      </span>
                    )}
                  </div>
                </div>

                {/* Details */}
                <div className="pt-2.5 px-1">
                  <h3 className="text-[17px] font-extrabold text-[#02060C] truncate">
                    {rest.name}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[14px] font-bold text-[#02060C]">
                    <span
                      className={`w-[18px] h-[18px] rounded-full inline-flex items-center justify-center text-white ${
                        isClosed ? 'bg-[#686B78]' : 'bg-[#219653]'
                      }`}
                    >
                      <Star className="w-3 h-3 fill-white" />
                    </span>
                    <span>{rest.avgRating.toFixed(1)}</span>
                    <span className="text-[#02060C]">•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#686B78]" />
                      {rest.deliveryTimeMinutes} mins
                    </span>
                  </div>
                  <p className="text-[13px] text-[#686B78] truncate mt-0.5">
                    {rest.cuisines.join(', ')}
                  </p>
                  <p className="text-[12px] text-[#686B78] flex items-center justify-between mt-0.5">
                    <span>{rest.area} · {rest.distanceKm} km</span>
                    {rest.costForTwo > 0 && (
                      <span className="font-semibold text-[#3D4152]">
                        ₹{rest.costForTwo} for two
                      </span>
                    )}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
