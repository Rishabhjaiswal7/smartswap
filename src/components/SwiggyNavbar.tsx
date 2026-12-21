'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  MapPin,
  Search,
  ShoppingBag,
} from 'lucide-react';
import type { Address, AuthStatus } from '@/lib/types';

interface SwiggyNavbarProps {
  view: 'home' | 'restaurant' | 'cart';
  onNavigate: (view: 'home' | 'cart') => void;
  addresses: Address[];
  selectedAddress: Address | null;
  onSelectAddress: (addr: Address) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cartItemCount: number;
  authStatus: AuthStatus | null;
  mcpBusy?: boolean;
  onToggleMcp: () => void;
}

export function SwiggyNavbar({
  view,
  onNavigate,
  addresses,
  selectedAddress,
  onSelectAddress,
  searchQuery,
  onSearchChange,
  cartItemCount,
  authStatus,
  mcpBusy = false,
  onToggleMcp,
}: SwiggyNavbarProps) {
  const [addrOpen, setAddrOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setAddrOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isLiveMcp =
    authStatus?.provider === 'swiggy_mcp' && authStatus.connected;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#E9E9EB] shadow-nav">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-[76px] flex items-center justify-between gap-3">
        {/* Left: Swiggy-themed mark + location selector */}
        <div className="flex items-center gap-4 sm:gap-7 min-w-0">
          <button
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 shrink-0 group focus:outline-none"
            aria-label="Go to home"
          >
            {/* Swiggy-inspired stylized location pin SVG mark */}
            <div className="w-10 h-10 rounded-xl bg-[#FC8019] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <svg
                width="22"
                height="24"
                viewBox="0 0 24 28"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M12 1C6.2 1 1.5 5.6 1.5 11.3C1.5 17.6 10.6 25.8 11.4 26.5C11.75 26.8 12.25 26.8 12.6 26.5C13.4 25.8 22.5 17.6 22.5 11.3C22.5 5.6 17.8 1 12 1Z"
                  fill="white"
                />
                <path
                  d="M8.5 11.5C8.5 9.5 10.1 7.9 12 7.9C13.9 7.9 15.5 9.5 15.5 11.5C15.5 13 14.2 14.1 12 14.1H10.5V16.8"
                  stroke="#FC8019"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="flex flex-col items-start justify-center gap-0.5">
              <span className="text-[19px] font-extrabold tracking-tight text-[#02060C] leading-[1.15]">
                Swiggy
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#1BA672] leading-none">
                Smart Swap
              </span>
            </div>
          </button>

          {/* Address Picker */}
          <div className="relative min-w-0 hidden md:block" ref={dropdownRef}>
            <button
              onClick={() => setAddrOpen((o) => !o)}
              className="flex items-center gap-2 text-left py-1.5 px-2 rounded-lg hover:bg-[#F4F5F7] transition-colors max-w-[290px]"
            >
              <MapPin className="w-4 h-4 text-[#FC8019] shrink-0" />
              <div className="flex items-baseline gap-1.5 truncate">
                <span className="text-[14px] font-bold text-[#02060C] border-b-2 border-[#02060C] pb-0.5 leading-tight shrink-0">
                  {selectedAddress?.area || 'North Campus'}
                </span>
                <span className="text-[13px] text-[#686B78] truncate">
                  {selectedAddress?.addressLine || 'Kamla Nagar, New Delhi'}
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#FC8019] shrink-0 transition-transform ${
                  addrOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {addrOpen && (
              <div className="absolute left-0 mt-2 w-[320px] bg-white rounded-2xl shadow-2xl border border-[#E9E9EB] p-2 z-50">
                <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#686B78] flex items-center justify-between">
                  <span>Delivery Location (MCP)</span>
                  <span className="text-[#1BA672]">Delhi NCR</span>
                </div>
                {addresses.map((addr) => {
                  const active = addr.id === selectedAddress?.id;
                  return (
                    <button
                      key={addr.id}
                      onClick={() => {
                        onSelectAddress(addr);
                        setAddrOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-2.5 transition-colors ${
                        active
                          ? 'bg-[#FFF2E7] border border-[#FC8019]/30'
                          : 'hover:bg-[#F4F5F7] border border-transparent'
                      }`}
                    >
                      <MapPin
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          active ? 'text-[#FC8019]' : 'text-[#686B78]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#02060C] flex items-center gap-2">
                          {addr.label}
                          {active && (
                            <span className="text-[10px] font-semibold text-[#FC8019]">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="text-[12px] text-[#686B78] truncate">
                          {addr.addressLine}, {addr.city}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Center/Right Navigation */}
        <div className="flex items-center gap-2 sm:gap-5">
          {/* Search Input (Home view quick search) */}
          {view === 'home' && (
            <div
              className={`hidden lg:flex items-center gap-2 px-3.5 py-2 rounded-xl border transition-all w-[260px] ${
                searchFocused
                  ? 'border-[#FC8019] bg-white shadow-sm'
                  : 'border-[#E9E9EB] bg-[#F4F5F7]'
              }`}
            >
              <Search className="w-4 h-4 text-[#686B78] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                placeholder="Search restaurants or dishes..."
                className="w-full bg-transparent text-[13px] text-[#02060C] placeholder-[#686B78] focus:outline-none"
              />
            </div>
          )}

          {/* Simple MCP ON / OFF toggle button */}
          <button
            onClick={onToggleMcp}
            disabled={mcpBusy}
            role="switch"
            aria-checked={isLiveMcp}
            title={isLiveMcp ? 'Turn MCP off (use Demo Pack)' : 'Turn MCP on (connect Swiggy MCP)'}
            className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border border-[#E2E4E8] bg-white hover:bg-[#F4F5F7] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <span className="text-[13px] font-bold text-[#02060C]">
              MCP {isLiveMcp ? 'ON' : 'OFF'}
            </span>
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                isLiveMcp ? 'bg-[#1BA672]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  isLiveMcp ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
          </button>

          {/* Cart Button */}
          <button
            onClick={() => onNavigate('cart')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[14px] font-bold transition-all ${
              view === 'cart'
                ? 'bg-[#FC8019] text-white shadow-sm'
                : 'text-[#02060C] hover:bg-[#FFF2E7] hover:text-[#FC8019]'
            }`}
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5" />
              {cartItemCount > 0 && (
                <span
                  className={`absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-extrabold flex items-center justify-center ${
                    view === 'cart'
                      ? 'bg-white text-[#FC8019]'
                      : 'bg-[#1BA672] text-white'
                  }`}
                >
                  {cartItemCount}
                </span>
              )}
            </div>
            <span className="hidden sm:inline">Cart</span>
          </button>
        </div>
      </div>
    </header>
  );
}
