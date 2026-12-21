'use client';

import React from 'react';
import { AlertCircle, Clock, X } from 'lucide-react';
import { formatNutrientDisplay } from '@/lib/nutrition';
import type { SwapCandidate } from '@/lib/types';
import { VegBadge } from './VegBadge';

interface ComparisonModalProps {
  candidate: SwapCandidate | null;
  onClose: () => void;
  onConfirmSwap: (candidate: SwapCandidate) => void;
  onKeepOriginal: (candidate: SwapCandidate) => void;
}

export function ComparisonModal({
  candidate,
  onClose,
  onConfirmSwap,
  onKeepOriginal,
}: ComparisonModalProps) {
  if (!candidate) return null;

  const {
    originalItem,
    originalNutrition,
    alternativeItem,
    alternativeNutrition,
    restaurant,
    priceDelta,
    etaOriginal,
    etaAlternative,
    etaDelta,
    diffs,
    isCrossRestaurant,
  } = candidate;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comparison-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[600px] max-h-[90vh] overflow-hidden flex flex-col border border-[#E9E9EB]">
        {/* Clean Minimal Header */}
        <div className="px-5 py-3.5 border-b border-[#F1F2F6] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h2
              id="comparison-title"
              className="text-[17px] font-bold text-[#02060C]"
            >
              Compare
            </h2>
            <span className="text-[12px] font-medium text-[#686B78] px-2 py-0.5 rounded bg-[#F4F5F7]">
              Estimated
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#F4F5F7] flex items-center justify-center text-[#3D4152]"
            aria-label="Close comparison"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 space-y-4">
          {/* Side-by-side Summary */}
          <div className="grid grid-cols-2 gap-3">
            {/* Current */}
            <div className="rounded-xl border border-[#E9E9EB] bg-[#FAFAFB] p-3.5">
              <div className="text-[12px] font-medium text-[#686B78]">
                Current
              </div>
              <div className="flex items-start gap-2 mt-1.5">
                <span className="mt-1 shrink-0">
                  <VegBadge isVeg={originalItem.isVeg} />
                </span>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[#02060C] leading-snug">
                    {originalItem.name}
                  </div>
                  <div className="text-[12px] text-[#686B78] mt-1">
                    {originalNutrition.serving.size} · {originalNutrition.serving.grams}g
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#ECEEF1] text-[13px]">
                <span className="text-[15px] font-bold text-[#02060C]">
                  ₹{originalItem.price}
                </span>
                <span className="inline-flex items-center gap-1 text-[#686B78]">
                  <Clock className="w-3.5 h-3.5" /> {etaOriginal} min
                </span>
              </div>
            </div>

            {/* Alternative */}
            <div className="rounded-xl border border-[#1BA672] bg-[#F5FBF8] p-3.5">
              <div className="text-[12px] font-semibold text-[#158258]">
                Smart Swap
              </div>
              <div className="flex items-start gap-2 mt-1.5">
                <span className="mt-1 shrink-0">
                  <VegBadge isVeg={alternativeItem.isVeg} />
                </span>
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-[#02060C] leading-snug">
                    {alternativeItem.name}
                  </div>
                  <div className="text-[12px] text-[#686B78] mt-1 truncate">
                    {isCrossRestaurant ? `${restaurant.name} · ` : ''}
                    {alternativeNutrition.serving.size} · {alternativeNutrition.serving.grams}g
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#D6EFE3] text-[13px]">
                <span className="text-[15px] font-bold text-[#02060C]">
                  ₹{alternativeItem.price}
                  {priceDelta < 0 && (
                    <span className="ml-1.5 text-[12px] font-semibold text-[#158258]">
                      Save ₹{Math.abs(priceDelta)}
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1 text-[#3D4152]">
                  <Clock className="w-3.5 h-3.5" /> {etaAlternative} min
                  {etaDelta !== 0 && ` (${etaDelta > 0 ? `+${etaDelta}` : etaDelta}m)`}
                </span>
              </div>
            </div>
          </div>

          {/* Mode B cross-restaurant notice */}
          {isCrossRestaurant && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[13px] text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Switching restaurant replaces your current cart. Total incl. delivery: ₹{candidate.totalBillOriginal} → <strong>₹{candidate.totalBillAlternative}</strong>.
              </span>
            </div>
          )}

          {/* Clean Nutrition Table */}
          <div className="overflow-hidden rounded-xl border border-[#E9E9EB]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F4F5F7] text-[12px] font-semibold text-[#686B78]">
                  <th className="py-2.5 px-3.5">Nutrient</th>
                  <th className="py-2.5 px-3 text-right">Current</th>
                  <th className="py-2.5 px-3 text-right">Swap</th>
                  <th className="py-2.5 px-3.5 text-right">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F6] text-[14px]">
                {diffs.map((row) => {
                  const isMissing = row.direction === 'unavailable';
                  const isBetter = row.direction === 'better';
                  const isWorse = row.direction === 'worse';

                  return (
                    <tr
                      key={row.key}
                      className={isBetter ? 'bg-[#F5FBF8]' : 'bg-white'}
                    >
                      <td className="py-2.5 px-3.5 font-medium text-[#02060C]">
                        {row.label}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#686B78]">
                        {formatNutrientDisplay(
                          row.originalValue,
                          row.unit,
                          row.originalStatus
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#02060C]">
                        {formatNutrientDisplay(
                          row.alternativeValue,
                          row.unit,
                          row.alternativeStatus
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        {isMissing ? (
                          <span className="text-[12px] text-[#93959F]">
                            N/A
                          </span>
                        ) : row.delta === 0 ? (
                          <span className="text-[13px] text-[#93959F]">—</span>
                        ) : (
                          <span
                            className={`text-[13px] font-semibold ${
                              isBetter
                                ? 'text-[#158258]'
                                : isWorse
                                  ? 'text-red-600'
                                  : 'text-[#686B78]'
                            }`}
                          >
                            {row.delta !== null && row.delta > 0 ? '↑ +' : '↓ '}
                            {row.delta} {row.unit}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-[12px] text-[#686B78] text-center">
            Informational estimates from IFCT 2017 (NIN) & USDA FoodData Central.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#F1F2F6] bg-white flex items-center gap-3">
          <button
            onClick={() => onKeepOriginal(candidate)}
            className="flex-1 py-2.5 px-4 rounded-xl border border-[#D4D5D9] text-[14px] font-semibold text-[#3D4152] hover:bg-[#F4F5F7] transition-colors"
          >
            Keep Original
          </button>
          <button
            onClick={() => onConfirmSwap(candidate)}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#1BA672] hover:bg-[#158258] text-white text-[14px] font-bold transition-colors"
          >
            Swap
          </button>
        </div>
      </div>
    </div>
  );
}
