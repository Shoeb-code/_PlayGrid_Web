'use client';

import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import React from 'react';
import type { DiscoveryPortalEntry } from './discovery-logic';

export function DiscoveryControls({
  entries,
  selectedIndex,
  onSelectIndex,
  onResetAngle,
  compact = false,
}: {
  entries: DiscoveryPortalEntry[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onResetAngle?: () => void;
  compact?: boolean;
}) {
  if (entries.length === 0) return null;

  const stepPrev = () => {
    onSelectIndex((selectedIndex - 1 + entries.length) % entries.length);
  };

  const stepNext = () => {
    onSelectIndex((selectedIndex + 1) % entries.length);
  };

  return (
    <div
      role="group"
      aria-label="Portal selection controls"
      className={`flex items-center gap-2 ${
        compact ? 'flex-wrap justify-center' : 'flex-wrap justify-end'
      }`}
    >
      <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#141210]/95 backdrop-blur-md border border-[#29221D] shadow-[0_10px_24px_-12px_rgba(0,0,0,0.8)]">
        <button
          type="button"
          onClick={stepPrev}
          aria-label="Previous portal"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-[#A49B93] hover:text-[#F5F2EF] hover:bg-[#191512] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1 px-0.5">
          {entries.map((entry, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={entry.game.id}
                type="button"
                onClick={() => onSelectIndex(idx)}
                aria-label={`Select ${entry.game.title} portal`}
                aria-pressed={active}
                className={`h-8 px-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] ${
                  active
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50 shadow-[0_2px_0_#321509]'
                    : 'text-[#A49B93] hover:text-[#F5F2EF] hover:bg-[#191512]'
                }`}
              >
                <span className="sm:hidden">{idx + 1}</span>
                <span className="hidden sm:inline capitalize">
                  {entry.game.primaryCategory.replace('-', ' ')}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={stepNext}
          aria-label="Next portal"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-[#A49B93] hover:text-[#F5F2EF] hover:bg-[#191512] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {onResetAngle && (
        <button
          type="button"
          onClick={onResetAngle}
          aria-label="Reset island camera angle"
          title="Reset island angle"
          className="w-10 h-10 rounded-2xl bg-[#141210]/95 backdrop-blur-md border border-[#29221D] hover:border-[#6E3218] text-[#A49B93] hover:text-[#F5F2EF] shadow-sm flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
