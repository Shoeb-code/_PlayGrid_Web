'use client';

import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import React from 'react';
import type { ResolvedDiscoveryPortal } from './PortalInformationPanel';

export function DiscoveryControls({
  portals,
  selectedIndex,
  onStepPrev,
  onStepNext,
  onSelectIndex,
  onResetAngle,
}: {
  portals: ResolvedDiscoveryPortal[];
  selectedIndex: number;
  onStepPrev: () => void;
  onStepNext: () => void;
  onSelectIndex: (index: number) => void;
  onResetAngle?: () => void;
}) {
  if (portals.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Portal navigation controls"
      className="flex flex-wrap items-center justify-center lg:justify-between gap-3"
    >
      <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl bg-[#141210] border border-[#29221D] shadow-[0_12px_26px_-14px_rgba(0,0,0,0.85)]">
        <button
          type="button"
          onClick={onStepPrev}
          aria-label="Previous portal"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#A49B93] hover:text-[#F5F2EF] hover:bg-[#1E1916] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1 px-0.5 overflow-x-auto no-scrollbar max-w-[240px] sm:max-w-none">
          {portals.map((p, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={p.game.id}
                type="button"
                onClick={() => onSelectIndex(idx)}
                aria-label={`Select ${p.title} portal`}
                aria-pressed={active}
                className={`h-8 px-2.5 sm:px-3 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] ${
                  active
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/65 shadow-[0_2px_0_#321509]'
                    : 'text-[#A49B93] hover:text-[#F5F2EF] hover:bg-[#1E1916]'
                }`}
              >
                <span className="sm:hidden">{idx + 1}</span>
                <span className="hidden sm:inline">{p.title}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onStepNext}
          aria-label="Next portal"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#A49B93] hover:text-[#F5F2EF] hover:bg-[#1E1916] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {onResetAngle && (
        <button
          type="button"
          onClick={onResetAngle}
          aria-label="Reset island orientation"
          title="Reset island orientation"
          className="h-10 px-3.5 rounded-xl bg-[#141210] border border-[#29221D] hover:border-[#6E3218] text-xs font-bold text-[#A49B93] hover:text-[#F5F2EF] inline-flex items-center gap-1.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#A75A32]" />
          <span className="hidden sm:inline">Center View</span>
        </button>
      )}
    </div>
  );
}
