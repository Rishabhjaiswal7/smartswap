'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  BadgePercent,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  MoreVertical,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  PenLine,
  Home,
  ShieldAlert,
} from 'lucide-react';
import { PROTOTYPE_SAFETY_NOTICE } from '@/lib/config';
import type {
  Address,
  Cart,
  CartLine,
  DietPreference,
  ItemSwapResult,
  SwapCandidate,
  SwapConfig,
  SwapRecommendationResponse,
  UserGoal,
} from '@/lib/types';
import { SmartSwapCard } from './SmartSwapCard';
import { VegBadge } from './VegBadge';

interface CartViewProps {
  cart: Cart;
  selectedAddress: Address | null;
  recommendations: SwapRecommendationResponse | null;
  loadingRecs: boolean;
  config: SwapConfig;
  dismissedIds: Set<string>;
  lastSwapBanner: {
    replacedItem: string;
    newItem: string;
    isCrossRestaurant: boolean;
  } | null;
  onBackToMenu: () => void;
  onGoHome: () => void;
  onUpdateQty: (line: CartLine, delta: number) => void;
  onClearCart: () => void;
  onCompare: (candidate: SwapCandidate) => void;
  onSwapRequest: (candidate: SwapCandidate) => void;
  onKeepOriginal: (result: ItemSwapResult) => void;
  onUpdateConfig: (patch: Partial<SwapConfig>) => void;
  onOpenLab: (tab: 'controls' | 'mcp' | 'analytics') => void;
  onUndoSwap: () => void;
  canUndoSwap: boolean;
}

export function CartView({
  cart,
  selectedAddress,
  recommendations,
  loadingRecs,
  config,
  dismissedIds,
  lastSwapBanner,
  onBackToMenu,
  onGoHome,
  onUpdateQty,
  onClearCart,
  onCompare,
  onSwapRequest,
  onKeepOriginal,
  onUpdateConfig,
  onOpenLab,
  onUndoSwap,
  canUndoSwap,
}: CartViewProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showBillDetails, setShowBillDetails] = useState(false);
  const [showSwapControls, setShowSwapControls] = useState(false);
  const [cutleryNeeded, setCutleryNeeded] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [cookingNote, setCookingNote] = useState('');
  const [showCouponMsg, setShowCouponMsg] = useState(false);
  const [showCheckoutNotice, setShowCheckoutNotice] = useState(false);

  if (cart.items.length === 0) {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-6 py-20 flex flex-col items-center text-center">
        <div className="w-24 h-24 rounded-full bg-[#FFF2E7] flex items-center justify-center mb-5">
          <ShoppingBag className="w-11 h-11 text-[#FC8019]" />
        </div>
        <h2 className="text-[22px] font-extrabold text-[#02060C]">
          Your cart is empty
        </h2>
        <p className="text-[14px] text-[#686B78] max-w-[380px] mt-1.5">
          Add any dish from a restaurant to see Smart Swap right inside your cart.
        </p>
        <button
          onClick={onGoHome}
          className="mt-6 px-7 py-3 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-[14px] font-extrabold uppercase tracking-wide shadow-sm transition-colors"
        >
          See Restaurants Near You
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0F2F7] pb-28 flex flex-col">
      {/* Authentic Swiggy Minimal Cart Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E9E9EB]">
        <div className="max-w-[680px] mx-auto px-4 h-[64px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackToMenu}
              className="p-1.5 -ml-1.5 rounded-full hover:bg-[#F4F5F7] text-[#02060C] shrink-0"
              aria-label="Back to restaurant"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[15px] font-bold text-[#02060C] leading-tight truncate">
                {cart.restaurantName}
              </div>
              <div className="flex items-center gap-1 text-[13px] text-[#3D4152] truncate mt-0.5">
                <Home className="w-3.5 h-3.5 text-[#02060C] shrink-0" />
                <span className="font-bold text-[#02060C] shrink-0">
                  {selectedAddress?.label || 'Home'}
                </span>
                <span className="text-[#686B78] truncate">
                  | {selectedAddress?.addressLine || 'Kamla Nagar, New Delhi'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#686B78] shrink-0" />
              </div>
            </div>
          </div>

          {/* Right overflow menu (MCP Inspector, Rules, Clear Cart) */}
          <div className="relative shrink-0">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="p-2 rounded-full hover:bg-[#F4F5F7] text-[#02060C]"
              aria-label="Cart options"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-[230px] bg-white rounded-2xl shadow-xl border border-[#E9E9EB] p-1.5 z-50 text-[13px]">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setShowSwapControls((s) => !s);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#F4F5F7] flex items-center gap-2 font-semibold text-[#02060C]"
                >
                  <SlidersHorizontal className="w-4 h-4 text-[#1BA672]" />
                  Swap Rules (Same / Nearby)
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenLab('mcp');
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#F4F5F7] flex items-center gap-2 font-semibold text-[#02060C]"
                >
                  <Sparkles className="w-4 h-4 text-[#FC8019]" />
                  MCP Inspector & Metrics
                </button>
                <div className="my-1 border-t border-[#F1F2F6]" />
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onClearCart();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-red-50 flex items-center gap-2 font-semibold text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                  Clear Cart
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Centered Single Column */}
      <main className="max-w-[680px] w-full mx-auto px-4 pt-3 space-y-3.5 flex-1">
        {/* Authentic Swiggy Mint Savings / ETA Banner */}
        <div className="rounded-xl bg-[#E7F8F0] border border-[#B8EAD4] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-[#158258]">
          <span className="truncate">
            {lastSwapBanner ? (
              <>
                Swapped to <strong>{lastSwapBanner.newItem}</strong>
                {lastSwapBanner.isCrossRestaurant ? ' · new restaurant' : ''}
              </>
            ) : (
              <>
                Delivery in <strong>{cart.deliveryTimeMinutes ?? 28} mins</strong>
                {cart.provider === 'swiggy_mcp' && (
                  <span className="text-[#158258]/75 font-medium">
                    {' '}
                    · Live Swiggy MCP
                  </span>
                )}
              </>
            )}
          </span>
          {lastSwapBanner && canUndoSwap && (
            <button
              onClick={onUndoSwap}
              className="inline-flex items-center gap-1 text-[12px] font-bold text-[#158258] bg-white px-2.5 py-1 rounded-lg border border-[#B8EAD4] shrink-0"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
          )}
        </div>

        {/* CARD 1: Cart Items + Swiggy Action Pills */}
        <section className="bg-white rounded-2xl shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-4 py-4">
          <div className="space-y-4">
            {cart.items.map((line) => (
              <div
                key={line.menu_item_id}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span className="mt-1 shrink-0">
                    <VegBadge isVeg={line.isVeg} size="md" />
                  </span>
                  <div className="text-[15px] font-semibold text-[#02060C] leading-snug truncate">
                    {line.name}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="inline-flex items-center border border-[#D4D5D9] rounded-lg bg-white overflow-hidden">
                    <button
                      onClick={() => onUpdateQty(line, -1)}
                      className="px-2.5 py-1 text-[#686B78] hover:text-[#1BA672] hover:bg-[#F4F5F7]"
                      aria-label={`Decrease quantity of ${line.name}`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2.5 text-[14px] font-bold text-[#1BA672]">
                      {line.quantity}
                    </span>
                    <button
                      onClick={() => onUpdateQty(line, 1)}
                      className="px-2.5 py-1 text-[#1BA672] hover:bg-[#F4F5F7]"
                      aria-label={`Increase quantity of ${line.name}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="w-16 text-right text-[16px] font-bold text-[#02060C]">
                    ₹{line.price * line.quantity}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Real Swiggy Pill Row: + Add Items | Cooking requests | Cutlery Needed */}
          <div className="mt-4 pt-3 border-t border-[#F1F2F6] flex items-center gap-2.5 overflow-x-auto no-scrollbar">
            <button
              onClick={onBackToMenu}
              className="px-3.5 py-2 rounded-xl border border-[#D4D5D9] bg-white hover:bg-[#F4F5F7] text-[13px] font-medium text-[#3D4152] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-[#686B78]" /> Add Items
            </button>
            <button
              onClick={() => setShowNoteInput((s) => !s)}
              className={`px-3.5 py-2 rounded-xl border text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
                cookingNote || showNoteInput
                  ? 'border-[#02060C] bg-[#F4F5F7] text-[#02060C]'
                  : 'border-[#D4D5D9] bg-white hover:bg-[#F4F5F7] text-[#3D4152]'
              }`}
            >
              <PenLine className="w-3.5 h-3.5 text-[#686B78]" />
              {cookingNote ? 'Note added' : 'Cooking requests'}
            </button>
            <button
              onClick={() => setCutleryNeeded((c) => !c)}
              className={`px-3.5 py-2 rounded-xl border text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
                cutleryNeeded
                  ? 'border-[#1BA672] bg-[#E9F7F1] text-[#158258]'
                  : 'border-[#D4D5D9] bg-white hover:bg-[#F4F5F7] text-[#3D4152]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded border flex items-center justify-center ${
                  cutleryNeeded
                    ? 'bg-[#1BA672] border-[#1BA672] text-white'
                    : 'border-[#C5C7CE] bg-white'
                }`}
              >
                {cutleryNeeded && <Check className="w-3 h-3" />}
              </span>
              Cutlery Needed
            </button>
          </div>

          {showNoteInput && (
            <div className="mt-3">
              <input
                type="text"
                value={cookingNote}
                onChange={(e) => setCookingNote(e.target.value)}
                placeholder="Write instructions for the restaurant..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D5D9] text-[13px] text-[#02060C] focus:outline-none focus:border-[#1BA672]"
              />
            </div>
          )}
        </section>

        {/* CARD 2: COMPLETE YOUR MEAL — OUR SMART SWAP FEATURE */}
        {config.variant === 'treatment' && (
          <section className="bg-white rounded-2xl shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-4 py-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[#686B78]">
                Complete your meal
              </span>
              <div className="flex items-center gap-2">
                {loadingRecs && (
                  <span className="inline-flex items-center gap-1 text-[12px] text-[#1BA672] font-semibold">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  </span>
                )}
                <button
                  onClick={() => setShowSwapControls((s) => !s)}
                  className="text-[12px] font-semibold text-[#686B78] hover:text-[#02060C] inline-flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {config.mode === 'mode_a' ? 'Same rest.' : 'Nearby'}
                  {showSwapControls ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Compact collapsible Swap Controls */}
            {showSwapControls && (
              <div className="mb-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E9E9EB] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-[#686B78] block mb-1">
                    Restaurant
                  </label>
                  <div className="grid grid-cols-2 rounded-lg bg-[#ECEEF1] p-0.5">
                    <button
                      onClick={() => onUpdateConfig({ mode: 'mode_a' })}
                      className={`py-1.5 text-[12px] font-bold rounded-md ${
                        config.mode === 'mode_a'
                          ? 'bg-white text-[#02060C] shadow-sm'
                          : 'text-[#686B78]'
                      }`}
                    >
                      Same
                    </button>
                    <button
                      onClick={() => onUpdateConfig({ mode: 'mode_b' })}
                      className={`py-1.5 text-[12px] font-bold rounded-md ${
                        config.mode === 'mode_b'
                          ? 'bg-white text-[#02060C] shadow-sm'
                          : 'text-[#686B78]'
                      }`}
                    >
                      Nearby
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#686B78] block mb-1">
                    Goal
                  </label>
                  <select
                    value={config.goal}
                    onChange={(e) =>
                      onUpdateConfig({ goal: e.target.value as UserGoal })
                    }
                    className="w-full py-1.5 px-2.5 rounded-lg bg-white border border-[#D4D5D9] text-[12px] font-semibold text-[#02060C]"
                  >
                    <option value="balanced">Balanced</option>
                    <option value="high_protein">High protein</option>
                    <option value="calorie_control">Calorie control</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#686B78] block mb-1">
                    Diet
                  </label>
                  <select
                    value={config.diet}
                    onChange={(e) =>
                      onUpdateConfig({ diet: e.target.value as DietPreference })
                    }
                    className="w-full py-1.5 px-2.5 rounded-lg bg-white border border-[#D4D5D9] text-[12px] font-semibold text-[#02060C]"
                  >
                    <option value="any">Match item</option>
                    <option value="veg">Veg only</option>
                    <option value="non_veg">Non-veg</option>
                  </select>
                </div>
              </div>
            )}

            {loadingRecs && !recommendations ? (
              <div className="h-[150px] rounded-xl bg-[#F4F5F7] animate-pulse" />
            ) : (
              <SmartSwapCard
                result={recommendations?.featured ?? null}
                mode={config.mode}
                showStreakChip={config.showStreakChip}
                isControlVariant={false}
                dismissedIds={dismissedIds}
                onCompare={onCompare}
                onSwapRequest={onSwapRequest}
                onKeepOriginal={onKeepOriginal}
                onSwitchToModeB={() => onUpdateConfig({ mode: 'mode_b' })}
              />
            )}
          </section>
        )}

        {/* CARD 3: SAVINGS CORNER — Apply Coupon */}
        <section className="bg-white rounded-2xl shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-4 py-3.5">
          <div className="text-[12px] font-bold uppercase tracking-wider text-[#686B78] mb-2.5">
            Savings Corner
          </div>
          <button
            onClick={() => setShowCouponMsg((v) => !v)}
            className="w-full flex items-center justify-between py-1 text-left"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#FC8019] text-white flex items-center justify-center">
                <BadgePercent className="w-4 h-4" />
              </div>
              <span className="text-[14px] font-semibold text-[#02060C]">
                Apply Coupon
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-[#686B78]" />
          </button>
          {showCouponMsg && (
            <p className="mt-2 text-[12px] text-[#686B78] bg-[#F8FAFC] rounded-lg px-3 py-2">
              Coupons are optional for this Smart Swap prototype demo.
            </p>
          )}
        </section>

        {/* CARD 4: Bill Details (expandable via "View Detailed Bill" too) */}
        <section
          id="detailed-bill"
          className="bg-white rounded-2xl shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-4 py-3.5"
        >
          <button
            onClick={() => setShowBillDetails((s) => !s)}
            className="w-full flex items-center justify-between text-left"
          >
            <span className="text-[13px] font-bold uppercase tracking-wider text-[#686B78]">
              Bill Details
            </span>
            <span className="text-[13px] font-bold text-[#02060C] inline-flex items-center gap-1">
              ₹{cart.pricing.to_pay}
              {showBillDetails ? (
                <ChevronUp className="w-4 h-4 text-[#686B78]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#686B78]" />
              )}
            </span>
          </button>

          {showBillDetails && (
            <div className="mt-3 pt-3 border-t border-[#F1F2F6] space-y-2 text-[14px]">
              <div className="flex justify-between text-[#686B78]">
                <span>Item Total</span>
                <span className="font-medium text-[#02060C]">
                  ₹{cart.pricing.item_total}
                </span>
              </div>
              <div className="flex justify-between text-[#686B78]">
                <span className="inline-flex items-center gap-1">
                  Delivery Fee · <Clock className="w-3.5 h-3.5" /> {cart.deliveryTimeMinutes ?? 28} mins
                </span>
                <span className="font-medium text-[#02060C]">
                  ₹{cart.pricing.delivery_charge}
                </span>
              </div>
              <div className="flex justify-between text-[#686B78]">
                <span>GST & Restaurant Charges</span>
                <span className="font-medium text-[#02060C]">
                  ₹{cart.pricing.taxes_and_charges}
                </span>
              </div>
              <div className="pt-2.5 mt-1 border-t border-[#E9E9EB] flex justify-between text-[15px] font-bold text-[#02060C]">
                <span>To Pay</span>
                <span>₹{cart.pricing.to_pay}</span>
              </div>
            </div>
          )}
        </section>

        {/* Quiet Prototype Safety Footer */}
        <p className="text-[12px] text-[#686B78] text-center pt-1 pb-2">
          Prototype only — no real order is placed.
        </p>
      </main>

      {/* Authentic Swiggy Sticky Bottom Checkout Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E9E9EB] shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="max-w-[680px] mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="shrink-0">
            <div className="text-[20px] font-extrabold text-[#02060C] leading-none">
              ₹{cart.pricing.to_pay}
            </div>
            <button
              onClick={() => {
                setShowBillDetails(true);
                document
                  .getElementById('detailed-bill')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="text-[12px] font-bold text-[#1BA672] hover:underline mt-1"
            >
              View Detailed Bill
            </button>
          </div>

          <button
            onClick={() => setShowCheckoutNotice(true)}
            className="flex-1 max-w-[340px] py-3.5 px-6 rounded-xl bg-[#1BA672] hover:bg-[#158258] text-white text-[16px] font-bold transition-colors shadow-sm"
          >
            Proceed to Pay
          </button>
        </div>
      </div>

      {/* Prototype Checkout Stop Modal (never calls place_food_order) */}
      {showCheckoutNotice && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-[420px] w-full p-5 shadow-2xl border border-[#E9E9EB]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-[#02060C]">
                  Prototype stops before payment
                </h3>
                <p className="text-[13px] text-[#686B78] mt-1 leading-relaxed">
                  {PROTOTYPE_SAFETY_NOTICE}
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowCheckoutNotice(false)}
                className="px-5 py-2 rounded-lg bg-[#02060C] text-white text-[13px] font-bold"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
