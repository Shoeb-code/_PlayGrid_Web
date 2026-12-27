'use client';

import type { GameRegistryEntry } from '@playgrid/shared-types';
import { ArrowRight, Compass } from 'lucide-react';
import Link from 'next/link';
import React, { useMemo } from 'react';
import { GameShowcaseCard } from '@/components/GameShowcaseCard';

export function EasygoingPicksShowcase({
  games,
  loading = false,
  error = false,
}: {
  games: GameRegistryEntry[];
  loading?: boolean;
  error?: boolean;
}) {
  const curatedGames = useMemo(() => {
    const scorePriority = (game: GameRegistryEntry) => {
      const hasRelaxCategory =
        game.categories.includes('puzzle') || game.categories.includes('casual-games');
      return (hasRelaxCategory ? 10 : 0) + game.rating;
    };
    return [...games].sort((a, b) => scorePriority(b) - scorePriority(a)).slice(0, 5);
  }, [games]);

  const featuredGame = curatedGames[0];
  const supportingGames = curatedGames.slice(1);

  return (
    <div className="space-y-8 pt-8 border-t border-[#29221D]">
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center px-3 py-1 rounded-lg bg-[#141210] border border-[#6E3218] text-[11px] font-extrabold uppercase tracking-widest text-[#A75A32]">
            QUICK PLAY COLLECTION
          </div>

          <div className="flex items-center gap-3">
            <h3 className="text-2xl sm:text-3xl font-black text-[#F5F2EF] tracking-tight">
              Easygoing Picks for a Short Break
            </h3>
            {/* Minimal Copper 3D Stopwatch Token */}
            <svg viewBox="0 0 44 44" className="w-9 h-9 shrink-0 hidden sm:block" aria-hidden="true">
              <rect x="17" y="4" width="10" height="4" rx="2" fill="#51230F" />
              <circle cx="22" cy="24" r="15" fill="#6E3218" />
              <circle cx="22" cy="22" r="15" fill="#A75A32" />
              <circle cx="22" cy="22" r="11.5" fill="#141210" />
              <circle cx="22" cy="22" r="2" fill="#A75A32" />
              <path d="M22 22 L22 14.5 M22 22 L27.5 24.5" stroke="#F5F2EF" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>

          <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
            Short on time? Discover fun little games that fit perfectly into your day.
          </p>
        </div>

        <Link
          href="/games"
          className="group inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#141210] hover:bg-[#321509]/70 border border-[#29221D] hover:border-[#6E3218] text-sm font-extrabold text-[#F5F2EF] hover:text-[#A75A32] shadow-xs transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        >
          <span>Explore All</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </div>

      {/* Curated Showcase Body */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6">
          <div className="h-[380px] rounded-[1.75rem] bg-[#141210] border border-[#29221D] animate-pulse" />
          <div className="grid grid-cols-2 gap-5">
            <div className="h-44 rounded-[1.75rem] bg-[#141210] border border-[#29221D] animate-pulse" />
            <div className="h-44 rounded-[1.75rem] bg-[#141210] border border-[#29221D] animate-pulse" />
            <div className="col-span-2 h-44 rounded-[1.75rem] bg-[#141210] border border-[#29221D] animate-pulse" />
          </div>
        </div>
      ) : error ? (
        <div className="rounded-[1.75rem] bg-[#141210] border border-[#29221D] p-8 text-center space-y-2">
          <p className="font-bold text-[#F5F2EF]">Unable to load quick-play picks right now</p>
          <Link href="/games" className="inline-flex items-center gap-1 text-sm font-bold text-[#A75A32] hover:underline">
            Browse full game catalog
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : !featuredGame ? (
        <div className="rounded-[1.75rem] bg-[#141210] border border-[#29221D] p-10 text-center space-y-3">
          <Compass className="w-8 h-8 text-[#A75A32] mx-auto" />
          <p className="font-bold text-[#F5F2EF]">No quick-break games are published yet</p>
          <Link
            href="/games"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50 text-sm font-bold"
          >
            Browse All Games
          </Link>
        </div>
      ) : supportingGames.length === 0 ? (
        <div className="max-w-2xl">
          <GameShowcaseCard game={featuredGame} layout="featured" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5 sm:gap-6 items-stretch">
          {/* Featured Game (~53.5% width on desktop) */}
          <div className="min-w-0">
            <GameShowcaseCard game={featuredGame} layout="featured" />
          </div>

          {/* Supporting Collection: Swipeable horizontally on mobile, Asymmetric 2-col on tablet/desktop */}
          <div className="flex sm:grid sm:grid-cols-2 gap-4 sm:gap-5 overflow-x-auto sm:overflow-visible no-scrollbar snap-x snap-mandatory pb-2 sm:pb-0">
            {supportingGames.map((game, idx) => {
              const spanFullRow = idx === 2 && supportingGames.length === 3;
              return (
                <div
                  key={game.id}
                  className={`w-[82%] shrink-0 snap-start sm:w-auto sm:shrink min-w-0 ${
                    spanFullRow ? 'sm:col-span-2' : ''
                  }`}
                >
                  <GameShowcaseCard
                    game={game}
                    layout={spanFullRow ? 'horizontal' : 'supporting'}
                    revealDelay={0.05 * (idx + 1)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
