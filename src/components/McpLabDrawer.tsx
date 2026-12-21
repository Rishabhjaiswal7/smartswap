'use client';

import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AnalyticsEvent,
  AuthStatus,
  McpToolInfo,
  McpToolLog,
  SwapConfig,
  SwapRecommendationResponse,
} from '@/lib/types';

export interface DemoScenario {
  id: string;
  title: string;
  badge: string;
  description: string;
  restaurantId: string;
  itemId: string;
  itemName: string;
  itemPrice: number;
  isVeg: boolean;
  configPatch?: Partial<SwapConfig>;
}

interface McpLabDrawerProps {
  open: boolean;
  activeTab: 'controls' | 'mcp' | 'analytics';
  onTabChange: (tab: 'controls' | 'mcp' | 'analytics') => void;
  onClose: () => void;
  config: SwapConfig;
  onUpdateConfig: (patch: Partial<SwapConfig>) => void;
  authStatus: AuthStatus | null;
  mcpTools: McpToolInfo[];
  mcpToolsSource: 'live_mcp' | 'documented_catalogue';
  toolLogs: McpToolLog[];
  cartItemShape: Record<string, unknown> | null;
  onRefreshMcp: () => void;
  onConnectMcp: () => Promise<void>;
  onSwitchProvider: (provider: 'mock' | 'swiggy_mcp', disconnect?: boolean) => Promise<void>;
  analyticsCounts: Record<string, number>;
  analyticsEvents: AnalyticsEvent[];
  ctr: number;
  swapRate: number;
  recommendations: SwapRecommendationResponse | null;
  scenarios: DemoScenario[];
  onLoadScenario: (scenario: DemoScenario) => void;
  mcpBusy: boolean;
  mcpMessage: string | null;
}

export function McpLabDrawer({
  open,
  activeTab,
  onTabChange,
  onClose,
  config,
  onUpdateConfig,
  authStatus,
  mcpTools,
  mcpToolsSource,
  toolLogs,
  cartItemShape,
  onRefreshMcp,
  onConnectMcp,
  onSwitchProvider,
  analyticsCounts,
  analyticsEvents,
  ctr,
  swapRate,
  recommendations,
  scenarios,
  onLoadScenario,
  mcpBusy,
  mcpMessage,
}: McpLabDrawerProps) {
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  if (!open) return null;

  const isLive = authStatus?.provider === 'swiggy_mcp' && authStatus.connected;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex justify-end">
      <div className="w-full max-w-[460px] bg-white h-full shadow-2xl flex flex-col border-l border-[#E9E9EB]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E9E9EB] flex items-center justify-between bg-[#02060C] text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FC8019] flex items-center justify-center">
              <FlaskConical className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-[15px] font-extrabold">
                Smart Swap & MCP Lab
              </h2>
              <p className="text-[11px] text-white/70">
                Swiggy Builders Club · FoodForThought 2.0
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white"
            aria-label="Close lab panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-[#E9E9EB] bg-[#F8FAFC] px-2 pt-2 gap-1">
          {[
            { id: 'controls', label: 'Controls & Demo', icon: Sparkles },
            { id: 'mcp', label: 'Swiggy MCP', icon: Server },
            { id: 'analytics', label: 'Metrics', icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id as 'controls' | 'mcp' | 'analytics')}
                className={`py-2 px-2 text-[12px] font-bold rounded-t-xl flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  active
                    ? 'bg-white text-[#FC8019] border-[#FC8019]'
                    : 'text-[#686B78] border-transparent hover:text-[#02060C]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* TAB 1: CONTROLS & SCENARIOS */}
          {activeTab === 'controls' && (
            <>
              <div>
                <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-[#686B78] mb-2.5">
                  One-Click Demo Scenarios (2-Min Video Walkthrough)
                </h3>
                <div className="space-y-2">
                  {scenarios.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => onLoadScenario(s)}
                      className="w-full text-left rounded-2xl border border-[#E9E9EB] hover:border-[#1BA672] bg-white hover:bg-[#F2FBF7] p-3 transition-all group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-extrabold text-[#02060C] group-hover:text-[#158258]">
                          {s.title}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF2E7] text-[#C85A00]">
                          {s.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#686B78] mt-1">
                        {s.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E9E9EB] pt-4 space-y-3">
                <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-[#686B78]">
                  Engine Configuration (Section 10.3)
                </h3>
                <div className="rounded-2xl border border-[#E9E9EB] p-3.5 space-y-3 bg-[#FAFAFB] text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#02060C]">Campus Streak Chip (mock)</span>
                    <button
                      onClick={() =>
                        onUpdateConfig({ showStreakChip: !config.showStreakChip })
                      }
                      className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                        config.showStreakChip
                          ? 'bg-[#FC8019] text-white'
                          : 'bg-[#ECEEF1] text-[#686B78]'
                      }`}
                    >
                      {config.showStreakChip ? 'Shown' : 'Hidden'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#02060C]">A/B Experiment Group</span>
                    <button
                      onClick={() =>
                        onUpdateConfig({
                          variant:
                            config.variant === 'treatment' ? 'control' : 'treatment',
                        })
                      }
                      className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                        config.variant === 'treatment'
                          ? 'bg-[#1BA672] text-white'
                          : 'bg-[#02060C] text-white'
                      }`}
                    >
                      {config.variant === 'treatment' ? 'Treatment' : 'Control'}
                    </button>
                  </div>
                  <div className="pt-2 border-t border-[#E9E9EB] text-[11px] text-[#686B78] space-y-1">
                    <div>
                      <strong>Mode A:</strong> Same restaurant · Price ±{Math.round(config.modeA.maxPricePct * 100)}% · ETA +{config.modeA.maxEtaDeltaMin}m
                    </div>
                    <div>
                      <strong>Mode B:</strong> Nearby · Price ±₹{config.modeB.maxPriceAbsInr} · ETA ±{config.modeB.maxEtaDeltaMin}m · Rating ≥ {config.modeB.minRestaurantRating}
                    </div>
                    <div>
                      <strong>Weights:</strong> 0.45 nutrition · 0.25 price · 0.15 ETA · 0.15 relevance
                    </div>
                  </div>
                </div>
              </div>

              {/* Candidate Filter Diagnostics */}
              {recommendations?.featured && (
                <div className="border-t border-[#E9E9EB] pt-4">
                  <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-[#686B78] mb-2">
                    Filter Diagnostics ({recommendations.featured.candidatesEvaluated} evaluated)
                  </h3>
                  <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
                    {recommendations.featured.diagnostics.map((d, i) => (
                      <div
                        key={`${d.itemName}-${i}`}
                        className={`rounded-xl border px-3 py-2 text-[11px] ${
                          d.passed
                            ? 'bg-[#F2FBF7] border-[#1BA672]/30 text-[#158258]'
                            : 'bg-[#FAFAFB] border-[#E9E9EB] text-[#686B78]'
                        }`}
                      >
                        <div className="font-bold text-[#02060C] flex items-center justify-between gap-2">
                          <span className="truncate">{d.itemName}</span>
                          <span className="shrink-0 font-extrabold">
                            {d.passed ? 'PASS' : 'FILTERED'}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px]">
                          {d.restaurantName} — {d.reasons.join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB 2: SWIGGY MCP INSPECTOR */}
          {activeTab === 'mcp' && (
            <>
              {/* Connection Status Box */}
              <div
                className={`rounded-2xl border-2 p-4 ${
                  isLive
                    ? 'border-[#1BA672] bg-[#F2FBF7]'
                    : 'border-[#FC8019]/50 bg-[#FFF8F2]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[12px] font-extrabold uppercase tracking-wider text-[#02060C] flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isLive ? 'bg-[#1BA672]' : 'bg-[#FC8019]'
                        }`}
                      />
                      {isLive
                        ? 'Connected: Swiggy Live MCP'
                        : 'Fallback Active: MockProvider Demo Pack'}
                    </div>
                    <div className="text-[11px] text-[#686B78] mt-1 font-mono break-all">
                      {authStatus?.mcpUrl || 'https://mcp.swiggy.com/food'}
                    </div>
                  </div>
                  <button
                    onClick={onRefreshMcp}
                    className="p-1.5 rounded-lg bg-white border border-[#E9E9EB] hover:bg-[#F4F5F7]"
                    title="Refresh tools/list and logs"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#3D4152]" />
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  {!isLive ? (
                    <button
                      onClick={onConnectMcp}
                      disabled={mcpBusy}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-[12px] font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-70"
                    >
                      {mcpBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                      Connect Swiggy MCP (OAuth 2.1 + PKCE)
                    </button>
                  ) : (
                    <button
                      onClick={() => onSwitchProvider('mock', true)}
                      disabled={mcpBusy}
                      className="flex-1 py-2 px-3 rounded-xl bg-white border border-[#D4D5D9] text-[#02060C] text-[12px] font-bold"
                    >
                      Disconnect & Use Demo Pack
                    </button>
                  )}
                </div>

                {(mcpMessage || authStatus?.lastError) && (
                  <p className="mt-2.5 text-[11px] text-[#9A3412] bg-white/80 rounded-xl p-2 border border-amber-200">
                    {mcpMessage || authStatus?.lastError}
                  </p>
                )}

                <p className="mt-2.5 text-[10px] text-[#686B78] flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#1BA672] shrink-0" />
                  OAuth tokens are held server-side only (HTTP-only session cookie).
                </p>
              </div>

              {/* tools/list Output */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-[#686B78]">
                    tools/list ({mcpToolsSource === 'live_mcp' ? 'Live Server' : 'Spec Catalogue'})
                  </h3>
                  <span className="text-[10px] font-bold text-[#158258] bg-[#E9F7F1] px-2 py-0.5 rounded-full">
                    {mcpTools.length} tools
                  </span>
                </div>
                <div className="space-y-1.5">
                  {mcpTools.map((t) => (
                    <div
                      key={t.name}
                      className={`rounded-xl border p-2.5 text-[11px] ${
                        t.blocked
                          ? 'bg-red-50 border-red-200'
                          : 'bg-white border-[#E9E9EB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <code
                          className={`font-bold ${
                            t.blocked ? 'text-red-700' : 'text-[#02060C]'
                          }`}
                        >
                          {t.name}
                        </code>
                        {t.blocked ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-red-600 text-white">
                            <Lock className="w-2.5 h-2.5" /> BLOCKED
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold uppercase text-[#158258] bg-[#E9F7F1] px-1.5 py-0.5 rounded">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[#686B78] mt-1 leading-snug">
                        {t.blocked ? t.blockedReason : t.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* update_food_cart Item Shape */}
              {cartItemShape && (
                <div className="rounded-2xl bg-[#0F172A] text-[#E2E8F0] p-3.5 text-[11px]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#38BDF8] mb-1.5">
                    update_food_cart Contract (Section 6.4)
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-[10px] leading-relaxed">
                    {JSON.stringify(cartItemShape, null, 2)}
                  </pre>
                </div>
              )}

              {/* Live Call Log */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-[#686B78] flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" /> MCP Tool Call Log
                  </h3>
                  <span className="text-[10px] text-[#686B78]">
                    {toolLogs.length} calls
                  </span>
                </div>
                {toolLogs.length === 0 ? (
                  <p className="text-[12px] text-[#686B78] italic">
                    Browse restaurants or add an item to see tool calls here.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                    {toolLogs.map((log) => {
                      const expanded = expandedLogId === log.id;
                      return (
                        <div
                          key={log.id}
                          className="rounded-xl border border-[#E9E9EB] bg-[#FAFAFB] text-[11px] overflow-hidden"
                        >
                          <button
                            onClick={() =>
                              setExpandedLogId(expanded ? null : log.id)
                            }
                            className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#F1F2F6]"
                          >
                            <div className="min-w-0">
                              <code className="font-bold text-[#02060C]">
                                {log.tool}
                              </code>
                              <div className="text-[10px] text-[#686B78] truncate">
                                {log.summary}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span
                                className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                  log.ok
                                    ? 'bg-[#E9F7F1] text-[#158258]'
                                    : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {log.durationMs}ms
                              </span>
                            </div>
                          </button>
                          {expanded && (
                            <div className="px-3 pb-2.5 pt-1 border-t border-[#E9E9EB] bg-white font-mono text-[10px] text-[#3D4152] space-y-1">
                              {log.request !== undefined && (
                                <div>
                                  <strong>req:</strong> {JSON.stringify(log.request)}
                                </div>
                              )}
                              {log.responsePreview !== undefined && (
                                <div>
                                  <strong>res:</strong> {JSON.stringify(log.responsePreview)}
                                </div>
                              )}
                              {log.error && (
                                <div className="text-red-600">
                                  <strong>err:</strong> {log.error}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <a
                href="https://mcp.swiggy.com/builders"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FC8019] hover:underline"
              >
                Swiggy Builders Club MCP Docs <ExternalLink className="w-3 h-3" />
              </a>
            </>
          )}

          {/* TAB 3: PILOT ANALYTICS */}
          {activeTab === 'analytics' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#F2FBF7] border border-[#1BA672]/30 p-3.5">
                  <div className="text-[11px] font-bold text-[#158258]">
                    Compare CTR
                  </div>
                  <div className="text-[24px] font-extrabold text-[#02060C]">
                    {ctr}%
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FFF2E7] border border-[#FC8019]/30 p-3.5">
                  <div className="text-[11px] font-bold text-[#C85A00]">
                    Swap Accept Rate
                  </div>
                  <div className="text-[24px] font-extrabold text-[#02060C]">
                    {swapRate}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[12px]">
                {[
                  ['card_impression', 'Impressions'],
                  ['compare_open', 'Compare Opens'],
                  ['swap_confirm', 'Swaps Confirmed'],
                  ['swap_cancel', 'Swaps Cancelled'],
                  ['keep_original', 'Keep Original'],
                  ['no_alternative', 'No Alternative'],
                ].map(([key, label]) => (
                  <div
                    key={key}
                    className="rounded-xl border border-[#E9E9EB] bg-[#FAFAFB] px-3 py-2 flex items-center justify-between"
                  >
                    <span className="text-[#686B78] font-medium">{label}</span>
                    <span className="font-extrabold text-[#02060C]">
                      {analyticsCounts[key] ?? 0}
                    </span>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-[#686B78] mb-2">
                  Recent Event Log (Section 15)
                </h3>
                {analyticsEvents.length === 0 ? (
                  <p className="text-[12px] text-[#686B78] italic">
                    Interact with Smart Swap in the cart to log live events here.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                    {analyticsEvents.map((e) => (
                      <div
                        key={e.id}
                        className="rounded-xl border border-[#E9E9EB] bg-white px-3 py-2 text-[11px]"
                      >
                        <div className="flex items-center justify-between">
                          <code className="font-bold text-[#158258] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> {e.type}
                          </code>
                          <span className="text-[10px] text-[#686B78]">
                            {e.mode} · {e.goal}
                          </span>
                        </div>
                        {(e.originalItemName || e.alternativeItemName) && (
                          <div className="text-[#3D4152] mt-0.5 truncate">
                            {e.originalItemName}
                            {e.alternativeItemName ? ` → ${e.alternativeItemName}` : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
