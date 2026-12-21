'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Loader2,
  Store,
  X,
} from 'lucide-react';
import type { SwapCandidate } from '@/lib/types';
import { VegBadge } from './VegBadge';

interface SwapConfirmModalProps {
  candidate: SwapCandidate | null;
  currentRestaurantName: string | null;
  isSubmitting: boolean;
  error: string | null;
  onConfirm: (candidate: SwapCandidate) => void;
  onCancel: () => void;
}

export function SwapConfirmModal({
  candidate,
  currentRestaurantName,
  isSubmitting,
  error,
  onConfirm,
  onCancel,
}: SwapConfirmModalProps) {
  if (!candidate) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-swap-title"
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-[490px] overflow-hidden border border-[#E9E9EB]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E9E9EB] flex items-center justify-between">
          <div>
            <h2
              id="confirm-swap-title"
              className="text-[17px] font-extrabold text-[#02060C]"
            >
              Confirm Smart Swap
            </h2>
            <p className="text-[12px] text-[#686B78]">
              Nothing changes in your cart until you confirm
            </p>
          </div>
          <button
            onClick={onCancel}
            disabled={isSubmitting}
            className="w-8 h-8 rounded-full hover:bg-[#ECEEF1] flex items-center justify-center text-[#3D4152]"
            aria-label="Cancel swap"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Mode B cross-restaurant warning (FR-14) */}
          {candidate.isCrossRestaurant && (
            <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-3.5 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-[12px] text-amber-950 leading-relaxed">
                <div className="font-extrabold text-[13px] mb-0.5">
                  Replace cart with a new restaurant?
                </div>
                Swiggy Food carts hold items from <strong>one restaurant only</strong>. Confirming will flush your cart from{' '}
                <strong>{currentRestaurantName || 'your current restaurant'}</strong> and create a new cart from{' '}
                <strong>{candidate.restaurant.name}</strong>.
              </div>
            </div>
          )}

          {/* Visual Original -> Replacement */}
          <div className="rounded-2xl border border-[#E9E9EB] bg-[#FAFAFB] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 min-w-0">
                <span className="mt-1">
                  <VegBadge isVeg={candidate.originalItem.isVeg} />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#686B78]">
                    Remove
                  </div>
                  <div className="text-[13px] font-bold text-[#686B78] line-through">
                    {candidate.originalItem.name}
                  </div>
                </div>
              </div>
              <span className="text-[13px] font-bold text-[#686B78] shrink-0">
                ₹{candidate.originalItem.price}
              </span>
            </div>

            <div className="flex items-center justify-center">
              <span className="w-7 h-7 rounded-full bg-[#E9F7F1] text-[#158258] flex items-center justify-center">
                <ArrowRight className="w-4 h-4 rotate-90" />
              </span>
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 min-w-0">
                <span className="mt-1">
                  <VegBadge isVeg={candidate.alternativeItem.isVeg} />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#158258]">
                    Add Replacement
                  </div>
                  <div className="text-[14px] font-extrabold text-[#02060C]">
                    {candidate.alternativeItem.name}
                  </div>
                  <div className="text-[11px] text-[#686B78] flex items-center gap-1 mt-0.5">
                    <Store className="w-3 h-3" /> {candidate.restaurant.name}
                  </div>
                </div>
              </div>
              <span className="text-[14px] font-extrabold text-[#02060C] shrink-0">
                ₹{candidate.alternativeItem.price}
              </span>
            </div>
          </div>

          {/* Key deltas */}
          <div className="grid grid-cols-2 gap-2.5 text-[12px]">
            <div className="rounded-xl border border-[#E9E9EB] p-3">
              <div className="text-[11px] text-[#686B78] font-medium">
                Item Price Change
              </div>
              <div
                className={`text-[15px] font-extrabold mt-0.5 ${
                  candidate.priceDelta <= 0 ? 'text-[#158258]' : 'text-[#02060C]'
                }`}
              >
                {candidate.priceDelta === 0
                  ? 'Same price (₹0)'
                  : candidate.priceDelta > 0
                    ? `+₹${candidate.priceDelta}`
                    : `Save ₹${Math.abs(candidate.priceDelta)}`}
              </div>
            </div>
            <div className="rounded-xl border border-[#E9E9EB] p-3">
              <div className="text-[11px] text-[#686B78] font-medium flex items-center gap-1">
                <Clock className="w-3 h-3" /> Delivery ETA Change
              </div>
              <div className="text-[15px] font-extrabold text-[#02060C] mt-0.5">
                {candidate.etaOriginal} → {candidate.etaAlternative} min{' '}
                <span className="text-[12px] font-bold text-[#686B78]">
                  ({candidate.etaDelta === 0 ? '±0m' : candidate.etaDelta > 0 ? `+${candidate.etaDelta}m` : `${candidate.etaDelta}m`})
                </span>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[12px] text-red-700 font-medium">
              {error}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-5 py-4 border-t border-[#E9E9EB] bg-[#FAFAFB] flex items-center gap-3">
          <button
            onClick={onCancel}
            disabled={isSubmitting}
            className="flex-1 py-2.5 px-4 rounded-xl border border-[#D4D5D9] bg-white text-[13px] font-bold text-[#3D4152] hover:bg-[#F4F5F7] transition-colors disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(candidate)}
            disabled={isSubmitting}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#1BA672] hover:bg-[#158258] text-white text-[13px] font-extrabold transition-colors shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Swapping...
              </>
            ) : (
              'Confirm Swap'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
