'use client';

import type { GameRegistryEntry } from '@playgrid/shared-types';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import React, { useRef } from 'react';
import { GameCard } from './GameCard';

export function GameRail({
  title,
  subtitle,
  href,
  games,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  games: GameRegistryEntry[];
}) {
  const railRef = useRef<HTMLDivElement>(null);

  if (games.length === 0) return null;

  const scrollByAmount = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 560, behavior: 'smooth' });
  };

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex items-center gap-3">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#F5F2EF] tracking-tight">{title}</h2>
            {href && (
              <Link
                href={href}
                className="text-xs font-bold text-[#F5F2EF] hover:text-[#A75A32] bg-[#141210] hover:bg-[#1A1512] border border-[#29221D] hover:border-[#6E3218] px-3 py-1 rounded-xl transition-colors"
              >
                View all →
              </Link>
            )}
          </div>
          {subtitle && <p className="text-sm text-[#A49B93]">{subtitle}</p>}
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label={`Scroll ${title} left`}
            className="w-9 h-9 rounded-xl bg-[#141210] border border-[#29221D] flex items-center justify-center text-[#A49B93] hover:text-[#F5F2EF] hover:border-[#6E3218] shadow-sm cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label={`Scroll ${title} right`}
            className="w-9 h-9 rounded-xl bg-[#141210] border border-[#29221D] flex items-center justify-center text-[#A49B93] hover:text-[#F5F2EF] hover:border-[#6E3218] shadow-sm cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={railRef}
        className="flex gap-4 overflow-x-auto no-scrollbar pb-2 scroll-smooth"
      >
        {games.map((game) => (
          <GameCard key={game.id} game={game} compact />
        ))}
      </div>
    </section>
  );
}
