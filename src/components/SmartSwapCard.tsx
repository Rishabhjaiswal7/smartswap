'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
} from 'lucide-react';
import type { ItemSwapResult, SwapCandidate, SwapMode } from '@/lib/types';
import { VegBadge } from './VegBadge';

interface SmartSwapCardProps {
  result: ItemSwapResult | null;
  mode: SwapMode;
  showStreakChip: boolean;
  isControlVariant: boolean;
  dismissedIds: Set<string>;
  onCompare: (candidate: SwapCandidate) => void;
  onSwapRequest: (candidate: SwapCandidate) => void;
  onKeepOriginal: (result: ItemSwapResult) => void;
  onSwitchToModeB: () => void;
}

function formatHighlight(delta: number, text: string): string {
  const arrow = delta > 0 ? '↑ ' : delta < 0 ? '↓ ' : '';
  return `${arrow}${text}`;
}

export function SmartSwapCard({
  result,
  mode,
  showStreakChip,
  isControlVariant,
  dismissedIds,
  onCompare,
  onSwapRequest,
  onKeepOriginal,
  onSwitchToModeB,
}: SmartSwapCardProps) {
  const [showMore, setShowMore] = useState(mode === 'mode_b');

  useEffect(() => {
    setShowMore(mode === 'mode_b');
  }, [mode]);

  if (isControlVariant) return null;
  if (!result) return null;

  if (result.status !== 'recommended' || !result.primary) {
    return (
      <div className="rounded-xl border border-[#E9E9EB] bg-white px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-bold text-[#3D4152]">
            Smart Swap
          </span>
          <span className="text-[10px] font-semibold text-[#93959F]">
            {result.status === 'no_nutrition_data' ? 'No data' : 'No swap'}
          </span>
        </div>
        <p className="text-[12px] text-[#686B78] mt-1 leading-snug">
          {result.statusMessage}
        </p>
        {mode === 'mode_a' && result.status === 'no_suitable_alternative' && (
          <button
            onClick={onSwitchToModeB}
            className="mt-2 text-[12px] font-semibold text-[#FC8019] hover:underline inline-flex items-center gap-1"
          >
            Check nearby restaurants <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  }

  const primary = result.primary;
  if (dismissedIds.has(primary.id)) {
    return (
      <div className="rounded-xl border border-[#E9E9EB] bg-[#FAFAFB] px-3.5 py-2.5 flex items-center gap-2 text-[12px] text-[#686B78]">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#1BA672] shrink-0" />
        <span>
          Keeping <span className="font-semibold text-[#02060C]">{primary.originalItem.name}</span>
        </span>
      </div>
    );
  }

  const priceDeltaText =
    primary.priceDelta === 0
      ? 'Same price'
      : primary.priceDelta > 0
        ? `+₹${primary.priceDelta}`
        : `Save ₹${Math.abs(primary.priceDelta)}`;

  const etaDeltaText =
    primary.etaDelta === 0
      ? 'Same ETA'
      : primary.etaDelta > 0
        ? `+${primary.etaDelta} min`
        : `${Math.abs(primary.etaDelta)} min faster`;

  return (
    <div className="rounded-xl border border-[#E2E4E8] bg-white overflow-hidden">
      {/* Minimal single-line header */}
      <div className="px-4 py-2.5 border-b border-[#F1F2F6] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[14px] font-bold text-[#02060C]">
            Smart Swap
          </span>
          <span className="text-[13px] text-[#686B78] truncate">
            {primary.objectiveMet}
          </span>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {showStreakChip && (
            <span
              className="text-[12px] font-semibold text-[#FC8019]"
              title="Campus Streak reward points"
            >
              +{primary.streakPointsBonus} Streak pts
            </span>
          )}
          <span
            className="text-[12px] font-medium text-[#686B78] px-2 py-0.5 rounded bg-[#F4F5F7]"
            title="Nutrition values are estimated from IFCT 2017 & USDA data, not restaurant-verified."
          >
            Est. Nutrition
          </span>
        </div>
      </div>

      {/* Main content */}
      <div className="p-4">
        <p className="text-[13px] text-[#686B78] mb-3 truncate">
          Instead of <span className="font-semibold text-[#3D4152]">{primary.originalItem.name}</span>
        </p>

        <div className="flex items-start gap-3.5">
          {primary.alternativeItem.image && (
            <img
              src={primary.alternativeItem.image}
              alt={primary.alternativeItem.name}
              className="w-16 h-16 rounded-lg object-cover shrink-0 border border-[#F1F2F6]"
            />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <span className="mt-1 shrink-0">
                  <VegBadge isVeg={primary.alternativeItem.isVeg} size="sm" />
                </span>
                <div className="min-w-0">
                  <h4 className="text-[15px] font-bold text-[#02060C] leading-snug">
                    {primary.alternativeItem.name}
                  </h4>
                  <div className="flex items-center gap-1.5 text-[12px] text-[#686B78] mt-1 flex-wrap">
                    <span className="truncate">{primary.restaurant.name}</span>
                    {primary.isCrossRestaurant && (
                      <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                        New
                      </span>
                    )}
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5" /> {primary.etaAlternative} min
                      {primary.etaDelta !== 0 && ` (${etaDeltaText})`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[17px] font-extrabold text-[#02060C]">
                  ₹{primary.alternativeItem.price}
                </div>
                {primary.priceDelta < 0 && (
                  <div className="text-[12px] font-semibold text-[#1BA672]">
                    {priceDeltaText}
                  </div>
                )}
              </div>
            </div>

            {/* Clean inline nutrition deltas with accurate arrows */}
            <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
              {primary.highlights.map((h) => (
                <span
                  key={h.metric}
                  className="text-[12px] font-semibold px-2.5 py-0.5 rounded-md bg-[#F0FAF5] text-[#158258]"
                >
                  {formatHighlight(h.delta, h.text)}
                </span>
              ))}
              {mode === 'mode_b' && primary.matchType === 'different_same_qty' && (
                <span className="text-[12px] font-medium px-2 py-0.5 rounded-md bg-[#F4F5F7] text-[#3D4152]">
                  Same qty
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Clean compact actions */}
        <div className="mt-4 flex items-center gap-2.5">
          <button
            onClick={() => onSwapRequest(primary)}
            className="flex-1 py-2.5 px-4 rounded-lg bg-[#1BA672] hover:bg-[#158258] text-white text-[14px] font-bold transition-colors"
          >
            Swap
          </button>
          <button
            onClick={() => onCompare(primary)}
            className="flex-1 py-2.5 px-4 rounded-lg bg-white hover:bg-[#F4F5F7] text-[#3D4152] border border-[#D4D5D9] text-[14px] font-semibold transition-colors"
          >
            Compare
          </button>
          <button
            onClick={() => onKeepOriginal(result)}
            className="py-2.5 px-3 rounded-lg text-[#686B78] hover:text-[#02060C] hover:bg-[#F4F5F7] text-[13px] font-medium transition-colors"
          >
            Keep
          </button>
        </div>

        {/* Clean expandable options list */}
        {result.moreOptions.length > 0 && (
          <div className="mt-3.5 pt-3 border-t border-[#F1F2F6]">
            <button
              onClick={() => setShowMore((s) => !s)}
              className="w-full flex items-center justify-between text-[13px] font-semibold text-[#3D4152] hover:text-[#02060C]"
            >
              <span>More options ({result.moreOptions.length})</span>
              {showMore ? (
                <ChevronUp className="w-4 h-4 text-[#686B78]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#686B78]" />
              )}
            </button>

            {showMore && (
              <div className="mt-2.5 space-y-2.5">
                {result.moreOptions.map((opt) => (
                  <div
                    key={opt.id}
                    className="rounded-lg border border-[#ECEEF1] bg-[#FAFAFB] p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <VegBadge isVeg={opt.alternativeItem.isVeg} size="sm" />
                        <span className="text-[13px] font-semibold text-[#02060C] truncate">
                          {opt.alternativeItem.name}
                        </span>
                      </div>
                      <div className="text-[12px] text-[#686B78] mt-0.5 truncate">
                        {opt.restaurant.name} · ₹{opt.alternativeItem.price} · {opt.etaAlternative} min
                      </div>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {opt.highlights.slice(0, 2).map((h) => (
                          <span
                            key={h.metric}
                            className="text-[12px] font-semibold text-[#158258]"
                          >
                            {formatHighlight(h.delta, h.text)}
                          </span>
                        ))}
                        {mode === 'mode_b' && opt.matchType === 'different_same_qty' && (
                          <span className="text-[12px] text-[#686B78]">· Same qty</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => onCompare(opt)}
                        className="px-2.5 py-1.5 rounded-md border border-[#D4D5D9] bg-white text-[12px] font-semibold text-[#3D4152] hover:bg-[#F4F5F7]"
                      >
                        Compare
                      </button>
                      <button
                        onClick={() => onSwapRequest(opt)}
                        className="px-3 py-1.5 rounded-md bg-[#1BA672] text-white text-[12px] font-bold hover:bg-[#158258]"
                      >
                        Swap
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
