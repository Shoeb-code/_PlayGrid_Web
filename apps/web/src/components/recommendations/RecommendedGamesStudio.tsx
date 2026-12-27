'use client';

import type { GameRegistryEntry, GameSessionRecord } from '@playgrid/shared-types';
import { ArrowRight, Compass, Play, Sparkles, Users } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import Link from 'next/link';
import React, { useEffect, useMemo, useState } from 'react';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';
import { buildRecommendations } from './recommendation-logic';

export function RecommendedGamesStudio({
  games,
  favorites = [],
  recentSessions = [],
  excludeSlugs = [],
  loading = false,
  error = false,
}: {
  games: GameRegistryEntry[];
  favorites?: GameRegistryEntry[];
  recentSessions?: GameSessionRecord[];
  excludeSlugs?: string[];
  loading?: boolean;
  error?: boolean;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch(window.matchMedia('(pointer: coarse)').matches);
  }, []);

  const recommendations = useMemo(
    () =>
      buildRecommendations({
        games,
        favorites,
        recentSessions,
        excludeSlugs,
        limit: 4,
      }),
    [games, favorites, recentSessions, excludeSlugs]
  );

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (
      recommendations.length > 0 &&
      (!selectedSlug || !recommendations.some((r) => r.game.slug === selectedSlug))
    ) {
      setSelectedSlug(recommendations[0].game.slug);
    }
  }, [recommendations, selectedSlug]);

  const activeEntry =
    recommendations.find((r) => r.game.slug === selectedSlug) ?? recommendations[0];

  // Pointer 3D perspective & inner artwork parallax on the 60% stage
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const stageRotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-4, 4]), {
    stiffness: 210,
    damping: 22,
  });
  const stageRotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [3.5, -3.5]), {
    stiffness: 210,
    damping: 22,
  });
  const artShiftX = useSpring(useTransform(pointerX, [-0.5, 0.5], [10, -10]), {
    stiffness: 190,
    damping: 24,
  });
  const artShiftY = useSpring(useTransform(pointerY, [-0.5, 0.5], [8, -8]), {
    stiffness: 190,
    damping: 24,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || isTouch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const tiltEnabled = !prefersReducedMotion && !isTouch;

  return (
    <section
      id="recommended-games"
      aria-labelledby="recommended-games-heading"
      className="py-16 sm:py-20 bg-[#08090B] border-b border-[#29221D]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center px-3 py-1 rounded-lg bg-[#141210] border border-[#6E3218] text-[11px] font-extrabold uppercase tracking-widest text-[#A75A32]">
              PICKED FOR YOUR NEXT PLAY
            </div>

            <div className="flex items-center gap-3">
              <h2
                id="recommended-games-heading"
                className="text-3xl sm:text-4xl font-black text-[#F5F2EF] tracking-tight"
              >
                Recommended Games
              </h2>
              {/* Dimensional Copper 3D Star Crystal Accent */}
              <svg viewBox="0 0 48 48" className="w-9 h-9 shrink-0" aria-hidden="true">
                <polygon points="24,5 29.5,17.5 43,19.2 33,28.5 35.6,42 24,35.4 12.4,42 15,28.5 5,19.2 18.5,17.5" fill="#A75A32" />
                <polygon points="24,5 29.5,17.5 43,19.2 33,28.5 35.6,42 24,35.4" fill="#6E3218" />
                <circle cx="24" cy="24" r="4.5" fill="#F5F2EF" />
              </svg>
            </div>

            <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
              A few games we think you&apos;ll love. Find your next favorite adventure.
            </p>
          </div>

          <Link
            href="/games"
            className="group inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#141210] hover:bg-[#321509]/70 border border-[#29221D] hover:border-[#6E3218] text-sm font-extrabold text-[#F5F2EF] hover:text-[#A75A32] shadow-xs transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
          >
            <span>See All</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>

        {/* Loading, Error & Empty States */}
        {loading ? (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-8 items-center">
              <div className="h-64 rounded-3xl bg-[#141210] border border-[#29221D] animate-pulse" />
              <div className="h-[360px] rounded-[2rem] bg-[#141210] border border-[#29221D] animate-pulse" />
            </div>
            <div className="h-24 rounded-2xl bg-[#141210] border border-[#29221D] animate-pulse" />
          </div>
        ) : error ? (
          <div className="rounded-[1.75rem] bg-[#141210] border border-[#29221D] p-10 text-center space-y-2">
            <p className="font-bold text-[#F5F2EF]">Unable to load recommendations right now</p>
            <Link href="/games" className="text-sm font-bold text-[#A75A32] hover:underline">
              Explore all games →
            </Link>
          </div>
        ) : !activeEntry ? (
          <div className="rounded-[1.75rem] bg-[#141210] border border-[#29221D] p-10 text-center space-y-3">
            <Compass className="w-8 h-8 text-[#A75A32] mx-auto" />
            <p className="font-bold text-[#F5F2EF]">No eligible recommendations found yet</p>
            <Link
              href="/games"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6E3218] border border-[#A75A32]/50 text-[#F5F2EF] text-sm font-bold"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {/* =================================================================
                MAIN SPLIT EDITORIAL COMPOSITION: Left Details (40%) | Right 3D Stage (60%)
               ================================================================= */}
            <div className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-8 lg:gap-12 items-center">
              {/* Left Column: Recommendation Details (Second on Mobile) */}
              <div className="order-2 lg:order-1 min-w-0">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeEntry.game.id}
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-5"
                  >
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#321509]/80 border border-[#6E3218] text-xs font-extrabold text-[#F5F2EF]">
                      <Sparkles className="w-3.5 h-3.5 text-[#A75A32]" />
                      <span>
                        {activeEntry.isPersonalized ? 'Recommended for you · ' : ''}
                        {activeEntry.label}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-2xl sm:text-3xl lg:text-[2.25rem] font-black text-[#F5F2EF] tracking-tight leading-tight">
                        {activeEntry.game.title}
                      </h3>
                      <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed max-w-lg">
                        {activeEntry.game.shortDescription}
                      </p>
                    </div>

                    {/* Real Supported Category & Mode */}
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
                      <span className="px-3 py-1.5 rounded-xl bg-[#141210] border border-[#29221D] text-[#F5F2EF] capitalize">
                        {activeEntry.game.primaryCategory.replace('-', ' ')}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#321509]/70 border border-[#6E3218] text-[#F5F2EF]">
                        {(activeEntry.game.playerMode === 'multiplayer' ||
                          activeEntry.game.playerMode === 'both') && (
                          <Users className="w-3.5 h-3.5 text-[#A75A32]" />
                        )}
                        {activeEntry.game.playerMode === 'multiplayer'
                          ? 'Multiplayer'
                          : activeEntry.game.playerMode === 'both'
                            ? 'Solo & Multiplayer'
                            : 'Single Player'}
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-[#141210] border border-[#29221D] text-[#A49B93] uppercase">
                        {activeEntry.game.gameType} · {activeEntry.game.engine}
                      </span>
                    </div>

                    {/* Primary & Secondary Actions */}
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <motion.div
                        whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                        whileTap={prefersReducedMotion ? undefined : { y: 1 }}
                      >
                        <Link
                          href={`/play/${activeEntry.game.slug}`}
                          className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/60 text-[#F5F2EF] text-sm font-extrabold shadow-[0_5px_0_#321509,0_14px_26px_-8px_rgba(110,50,24,0.55)] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090B]"
                        >
                          <Play className="w-4 h-4 fill-[#F5F2EF]" />
                          Play Now
                        </Link>
                      </motion.div>

                      <Link
                        href={`/games/${activeEntry.game.slug}`}
                        className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-[#141210] hover:bg-[#1D1814] border border-[#29221D] hover:border-[#6E3218] text-[#F5F2EF] hover:text-[#A75A32] text-sm font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                      >
                        <span>More Details</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right Column (~60%): Cinematic Interactive 3D Stage Frame (First on Mobile) */}
              <div
                onPointerMove={handlePointerMove}
                onPointerLeave={handlePointerLeave}
                style={tiltEnabled ? { perspective: 1200 } : undefined}
                className="order-1 lg:order-2 relative"
              >
                {/* Ambient Contact Shadow Pedestal */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-4 inset-x-10 h-10 rounded-[100%] bg-[#6E3218]/25 blur-xl"
                />

                <motion.div
                  style={
                    tiltEnabled
                      ? {
                          rotateX: stageRotateX,
                          rotateY: stageRotateY,
                          transformStyle: 'preserve-3d',
                        }
                      : undefined
                  }
                  className="group relative rounded-[2rem] p-2.5 sm:p-3 bg-[#141210] border border-[#29221D] shadow-[0_28px_60px_-24px_rgba(0,0,0,0.88),0_8px_20px_-8px_rgba(110,50,24,0.3)]"
                >
                  <Link
                    href={`/games/${activeEntry.game.slug}`}
                    aria-label={`Open ${activeEntry.game.title}`}
                    className="block relative aspect-[16/10] sm:aspect-[16/9.8] rounded-[1.45rem] overflow-hidden bg-[#08090B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeEntry.game.id}
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 1.04 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
                        transition={{ duration: 0.28, ease: 'easeOut' }}
                        className="w-full h-full"
                      >
                        <GameThumbnailImage
                          src={activeEntry.game.bannerImage || activeEntry.game.thumbnail}
                          slug={activeEntry.game.slug}
                          title={activeEntry.game.title}
                          primaryCategory={activeEntry.game.primaryCategory}
                          gameType={activeEntry.game.gameType}
                          alt={`${activeEntry.game.title} 3D game showcase`}
                          loading="lazy"
                          motionStyle={tiltEnabled ? { x: artShiftX, y: artShiftY } : undefined}
                          className="w-full h-full object-cover scale-[1.05] group-hover:scale-[1.09] transition-transform duration-500 will-change-transform"
                        />
                      </motion.div>
                    </AnimatePresence>

                    {/* Copper Directional Lighting Sheen */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#6E3218]/20 via-transparent to-[#F5F2EF]/[0.06] opacity-75 group-hover:opacity-100 transition-opacity duration-300"
                    />

                    {/* Subtle Spatial Engine Tag Inside Frame */}
                    <div className="pointer-events-none absolute bottom-3.5 left-3.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#141210]/92 backdrop-blur-sm border border-[#6E3218] shadow-sm text-[11px] font-extrabold text-[#F5F2EF]">
                      <span>{activeEntry.game.title}</span>
                      <span className="text-[#A49B93]">·</span>
                      <span className="uppercase text-[#A75A32]">{activeEntry.game.gameType}</span>
                    </div>
                  </Link>
                </motion.div>
              </div>
            </div>

            {/* =================================================================
                SECONDARY RECOMMENDATION RAIL: Editorial Selectable Rows
               ================================================================= */}
            <div className="rounded-2xl bg-[#100F0D] border border-[#29221D] p-2 sm:p-2.5">
              <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-0 sm:divide-x sm:divide-[#29221D] overflow-x-auto sm:overflow-visible no-scrollbar snap-x snap-mandatory">
                {recommendations.map((item) => {
                  const isSelected = item.game.slug === activeEntry.game.slug;
                  return (
                    <div
                      key={item.game.id}
                      className={`relative w-[275px] shrink-0 snap-start sm:w-auto sm:shrink px-3 py-2.5 rounded-xl transition-colors duration-200 flex items-center gap-3 ${
                        isSelected
                          ? 'bg-[#141210] shadow-[0_6px_18px_-8px_rgba(0,0,0,0.85)] ring-1 ring-[#6E3218]'
                          : 'hover:bg-[#141210]/70'
                      }`}
                    >
                      {/* Active Left Indicator Accent */}
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="absolute left-1.5 top-3 bottom-3 w-[3px] rounded-full bg-[#A75A32]"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedSlug(item.game.slug)}
                        aria-pressed={isSelected}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left pl-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] rounded-lg"
                      >
                        <div className="w-14 h-12 rounded-xl overflow-hidden bg-[#08090B] border border-[#29221D] shrink-0">
                          <GameThumbnailImage
                            src={item.game.thumbnail}
                            slug={item.game.slug}
                            title={item.game.title}
                            primaryCategory={item.game.primaryCategory}
                            gameType={item.game.gameType}
                            alt={item.game.title}
                            loading="lazy"
                            compact
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#A75A32] capitalize truncate">
                            {item.game.primaryCategory.replace('-', ' ')}
                          </div>
                          <div
                            className={`text-sm font-extrabold truncate transition-colors ${
                              isSelected ? 'text-[#A75A32]' : 'text-[#F5F2EF]'
                            }`}
                          >
                            {item.game.title}
                          </div>
                          <p className="text-xs text-[#A49B93] truncate">
                            {item.game.shortDescription}
                          </p>
                        </div>
                      </button>

                      <Link
                        href={`/play/${item.game.slug}`}
                        aria-label={`Play ${item.game.title}`}
                        title={`Play ${item.game.title}`}
                        className="w-9 h-9 rounded-xl bg-[#141210] hover:bg-[#6E3218] text-[#A75A32] hover:text-[#F5F2EF] border border-[#29221D] hover:border-[#A75A32] flex items-center justify-center shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
