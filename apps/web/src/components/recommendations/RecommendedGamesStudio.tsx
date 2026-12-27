'use client';

import {
  createDefaultHomepageRecommendedConfig,
  getDefaultRecommendedArtwork,
  type GameRegistryEntry,
  type GameSessionRecord,
  type HomepageRecommendedConfig,
  type RecommendedGameItemConfig,
} from '@playgrid/shared-types';
import { ArrowRight, Compass, Play, Sparkles, Users } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React, { useEffect, useMemo, useState } from 'react';
import { buildRecommendations, type RecommendedGameEntry } from './recommendation-logic';

const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

interface ResolvedRecommendation extends RecommendedGameEntry {
  desktopArtwork: string;
  mobileArtwork: string;
  imagePositionX: number;
  imagePositionY: number;
}

export function RecommendedGamesStudio({
  games,
  favorites = [],
  recentSessions = [],
  excludeSlugs = [],
  config,
  loading = false,
  error = false,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  games: GameRegistryEntry[];
  favorites?: GameRegistryEntry[];
  recentSessions?: GameSessionRecord[];
  excludeSlugs?: string[];
  config?: HomepageRecommendedConfig | null;
  loading?: boolean;
  error?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const cfg: HomepageRecommendedConfig = useMemo(
    () => config ?? createDefaultHomepageRecommendedConfig(games),
    [config, games]
  );

  const itemBySlug = useMemo(() => {
    const map = new Map<string, RecommendedGameItemConfig>();
    for (const item of cfg.items) {
      map.set(item.gameSlug, item);
    }
    return map;
  }, [cfg.items]);

  const recommendations = useMemo<ResolvedRecommendation[]>(() => {
    const published = games.filter((g) => g.status === 'published');
    const resolveArt = (entry: RecommendedGameEntry): ResolvedRecommendation => {
      const cmsItem = itemBySlug.get(entry.game.slug);
      const fallback = getDefaultRecommendedArtwork(entry.game.slug);
      return {
        ...entry,
        label: cmsItem?.customLabel?.trim() || entry.label,
        desktopArtwork: cmsItem?.desktopArtwork?.trim() || fallback.desktopArtwork,
        mobileArtwork:
          cmsItem?.mobileArtwork?.trim() ||
          cmsItem?.desktopArtwork?.trim() ||
          fallback.mobileArtwork,
        imagePositionX: cmsItem?.imagePositionX ?? 50,
        imagePositionY: cmsItem?.imagePositionY ?? 50,
      };
    };

    const hasUserSignals = favorites.length > 0 || recentSessions.length > 0;

    if (cfg.selectionMode === 'curated' && !hasUserSignals) {
      const curated = cfg.items
        .filter((item) => item.enabled)
        .map((item) => {
          const game = published.find((g) => g.slug === item.gameSlug);
          if (!game) return null;
          return resolveArt({
            game,
            label:
              item.customLabel.trim() ||
              (game.featured ? 'Featured Pick' : 'Curated Pick'),
            isPersonalized: false,
          });
        })
        .filter((x): x is ResolvedRecommendation => Boolean(x))
        .slice(0, 4);

      if (curated.length > 0) return curated;
    }

    const dynamic = buildRecommendations({
      games: published,
      favorites,
      recentSessions,
      excludeSlugs,
      limit: 4,
    }).map(resolveArt);

    if (
      cfg.featuredMode === 'pinned' &&
      cfg.pinnedFeaturedSlug &&
      !dynamic.some((r) => r.game.slug === cfg.pinnedFeaturedSlug)
    ) {
      const pinnedGame = published.find((g) => g.slug === cfg.pinnedFeaturedSlug);
      if (pinnedGame) {
        const pinnedEntry = resolveArt({
          game: pinnedGame,
          label: 'Featured Pick',
          isPersonalized: false,
        });
        return [pinnedEntry, ...dynamic.slice(0, 3)];
      }
    }

    if (cfg.featuredMode === 'pinned' && cfg.pinnedFeaturedSlug) {
      const idx = dynamic.findIndex((r) => r.game.slug === cfg.pinnedFeaturedSlug);
      if (idx > 0) {
        const [pinned] = dynamic.splice(idx, 1);
        dynamic.unshift(pinned);
      }
    }

    return dynamic;
  }, [
    games,
    favorites,
    recentSessions,
    excludeSlugs,
    cfg.selectionMode,
    cfg.items,
    cfg.featuredMode,
    cfg.pinnedFeaturedSlug,
    itemBySlug,
  ]);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (recommendations.length === 0) return;
    if (
      cfg.featuredMode === 'pinned' &&
      cfg.pinnedFeaturedSlug &&
      recommendations.some((r) => r.game.slug === cfg.pinnedFeaturedSlug) &&
      !selectedSlug
    ) {
      setSelectedSlug(cfg.pinnedFeaturedSlug);
      return;
    }
    if (!selectedSlug || !recommendations.some((r) => r.game.slug === selectedSlug)) {
      setSelectedSlug(recommendations[0].game.slug);
    }
  }, [recommendations, selectedSlug, cfg.featuredMode, cfg.pinnedFeaturedSlug]);

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const activeEntry =
    recommendations.find((r) => r.game.slug === selectedSlug) ?? recommendations[0];

  const animEnabled = cfg.enableAnimations && !prefersReducedMotion && !isPreview;
  const isMobilePreview = isPreview && previewDevice === 'mobile';

  const frameBorderCls =
    cfg.copperAccentIntensity === 'bold'
      ? 'border-[#6E3218] hover:border-[#A75A32]'
      : cfg.copperAccentIntensity === 'subtle'
        ? 'border-[#29221D] hover:border-[#6E3218]/75'
        : 'border-[#29221D] hover:border-[#A75A32]/75';

  return (
    <motion.section
      id="recommended-games"
      aria-labelledby="recommended-games-heading"
      initial={animEnabled ? { opacity: 0, y: 18 } : false}
      whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, ease: STAGE_EASE }}
      className={`${isPreview ? 'py-8' : 'py-16 sm:py-20'} bg-[#08090B] border-b border-[#29221D]`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            {cfg.eyebrowText.trim() && (
              <div className="inline-flex items-center px-3 py-1 rounded-lg bg-[#141210] border border-[#6E3218] text-[11px] font-extrabold uppercase tracking-widest text-[#A75A32]">
                {cfg.eyebrowText}
              </div>
            )}

            <div className="flex items-center gap-3">
              <h2
                id="recommended-games-heading"
                className="text-3xl sm:text-4xl font-black text-[#F5F2EF] tracking-tight"
              >
                {cfg.heading}
              </h2>
              {/* Dimensional Copper 3D Star Crystal Accent */}
              <svg viewBox="0 0 48 48" className="w-9 h-9 shrink-0" aria-hidden="true">
                <polygon
                  points="24,5 29.5,17.5 43,19.2 33,28.5 35.6,42 24,35.4 12.4,42 15,28.5 5,19.2 18.5,17.5"
                  fill="#A75A32"
                />
                <polygon
                  points="24,5 29.5,17.5 43,19.2 33,28.5 35.6,42 24,35.4"
                  fill="#6E3218"
                />
                <circle cx="24" cy="24" r="4.5" fill="#F5F2EF" />
              </svg>
            </div>

            {cfg.description.trim() && (
              <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
                {cfg.description}
              </p>
            )}
          </div>

          {!isPreview && (
            <Link
              href={cfg.seeAllHref || '/games'}
              className="group inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#141210] hover:bg-[#321509]/70 border border-[#29221D] hover:border-[#6E3218] text-sm font-extrabold text-[#F5F2EF] hover:text-[#A75A32] shadow-xs transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
            >
              <span>{cfg.seeAllLabel}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          )}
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
                MAIN SPLIT EDITORIAL COMPOSITION: Left Details (40%) | Right Stylized 3D Stage (60%)
               ================================================================= */}
            <div
              className={`grid gap-8 lg:gap-12 items-center ${
                isMobilePreview
                  ? 'grid-cols-1'
                  : 'grid-cols-1 lg:grid-cols-[0.8fr_1.2fr]'
              }`}
            >
              {/* Left Column: Recommendation Details */}
              <div className={`${isMobilePreview ? 'order-2' : 'order-2 lg:order-1'} min-w-0`}>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeEntry.game.id}
                    initial={animEnabled ? { opacity: 0, y: 10 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={animEnabled ? { opacity: 0, y: -8 } : undefined}
                    transition={{ duration: 0.22, ease: STAGE_EASE }}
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

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      {isPreview ? (
                        <span className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-[#6E3218] border border-[#A75A32]/60 text-[#F5F2EF] text-sm font-extrabold shadow-[0_5px_0_#321509]">
                          <Play className="w-4 h-4 fill-[#F5F2EF]" />
                          Play Now
                        </span>
                      ) : (
                        <>
                          <Link
                            href={`/play/${activeEntry.game.slug}`}
                            className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/65 text-[#F5F2EF] text-sm font-extrabold shadow-[0_5px_0_#321509,0_14px_26px_-8px_rgba(110,50,24,0.55)] hover:-translate-y-0.5 active:translate-y-[1px] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                          >
                            <Play className="w-4 h-4 fill-[#F5F2EF]" />
                            Play Now
                          </Link>

                          <Link
                            href={`/games/${activeEntry.game.slug}`}
                            className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-[#141210] hover:bg-[#1D1814] border border-[#29221D] hover:border-[#6E3218] text-[#F5F2EF] hover:text-[#A75A32] text-sm font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                          >
                            <span>More Details</span>
                            <ArrowRight className="w-4 h-4" />
                          </Link>
                        </>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right Column (~60%): Stylized 3D Game Cover Showcase Frame */}
              <div className={`${isMobilePreview ? 'order-1' : 'order-1 lg:order-2'} relative`}>
                {/* Grounded ambient copper shadow beneath frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-4 inset-x-10 h-10 rounded-[100%] bg-[#6E3218]/24 blur-xl"
                />

                <div
                  className={`group relative rounded-[1.75rem] p-2 sm:p-2.5 bg-[linear-gradient(180deg,#181513_0%,#110F0D_100%)] border ${frameBorderCls} shadow-[0_28px_58px_-24px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(245,242,239,0.07)] transition-colors duration-300`}
                >
                  <Link
                    href={`/games/${activeEntry.game.slug}`}
                    aria-label={`Open ${activeEntry.game.title}`}
                    onClick={isPreview ? (e) => e.preventDefault() : undefined}
                    className="block relative aspect-[16/10] rounded-[1.25rem] overflow-hidden bg-[#08090B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeEntry.game.id}
                        initial={
                          animEnabled ? { opacity: 0, scale: 1.025 } : { opacity: 1 }
                        }
                        animate={{ opacity: 1, scale: 1 }}
                        exit={animEnabled ? { opacity: 0 } : undefined}
                        transition={{ duration: 0.28, ease: STAGE_EASE }}
                        className="w-full h-full"
                      >
                        <picture className="w-full h-full block">
                          <source
                            media="(max-width: 639px)"
                            srcSet={activeEntry.mobileArtwork}
                          />
                          <img
                            src={
                              isMobilePreview
                                ? activeEntry.mobileArtwork
                                : activeEntry.desktopArtwork
                            }
                            alt={`${activeEntry.game.title} stylized 3D game cover`}
                            decoding="async"
                            style={{
                              objectPosition: `${activeEntry.imagePositionX}% ${activeEntry.imagePositionY}%`,
                            }}
                            className={`w-full h-full object-cover transition-transform duration-500 will-change-transform ${
                              cfg.enableHoverZoom ? 'group-hover:scale-[1.035]' : ''
                            }`}
                          />
                        </picture>
                      </motion.div>
                    </AnimatePresence>

                    {/* Minimal bottom gradient solely behind corner badge so full 3D artwork stays crisp */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
                    />

                    {/* Minimal Game Title Overlay Pill */}
                    <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141210]/92 border border-[#6E3218]/80 shadow-md text-[11px] font-extrabold text-[#F5F2EF]">
                      <span>{activeEntry.game.title}</span>
                      <span className="text-[#A49B93]">·</span>
                      <span className="uppercase text-[#A75A32]">
                        {activeEntry.game.gameType}
                      </span>
                    </div>
                  </Link>
                </div>
              </div>
            </div>

            {/* =================================================================
                SECONDARY RECOMMENDATION RAIL: Stylized 3D Selector Thumbnails
               ================================================================= */}
            <div className="rounded-2xl bg-[#100F0D] border border-[#29221D] p-2 sm:p-2.5">
              <div
                className={`flex sm:grid ${
                  isMobilePreview
                    ? 'sm:grid-cols-2'
                    : 'sm:grid-cols-2 lg:grid-cols-4 sm:divide-x sm:divide-[#29221D]'
                } gap-2 sm:gap-0 overflow-x-auto sm:overflow-visible no-scrollbar snap-x snap-mandatory`}
              >
                {recommendations.map((item) => {
                  const isSelected = item.game.slug === activeEntry.game.slug;
                  return (
                    <div
                      key={item.game.id}
                      className={`group/thumb relative w-[275px] shrink-0 snap-start sm:w-auto sm:shrink px-3 py-2.5 rounded-xl transition-all duration-200 flex items-center gap-3 ${
                        isSelected
                          ? 'bg-[#141210] shadow-[0_8px_20px_-8px_rgba(0,0,0,0.9)] ring-1 ring-[#A75A32]/75'
                          : 'hover:bg-[#141210]/75 hover:-translate-y-0.5'
                      }`}
                    >
                      {/* Burnt Copper Active Edge Indicator */}
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="absolute left-1.5 top-2.5 bottom-2.5 w-[3px] rounded-full bg-[#A75A32]"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedSlug(item.game.slug)}
                        aria-pressed={isSelected}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left pl-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] rounded-lg"
                      >
                        <div
                          className={`w-16 h-11 rounded-lg overflow-hidden bg-[#08090B] border shrink-0 transition-colors ${
                            isSelected
                              ? 'border-[#A75A32]'
                              : 'border-[#29221D] group-hover/thumb:border-[#6E3218]'
                          }`}
                        >
                          <img
                            src={item.desktopArtwork}
                            alt={`${item.game.title} 3D thumbnail`}
                            loading="lazy"
                            decoding="async"
                            style={{
                              objectPosition: `${item.imagePositionX}% ${item.imagePositionY}%`,
                            }}
                            className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-300"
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

                      {!isPreview && (
                        <Link
                          href={`/play/${item.game.slug}`}
                          aria-label={`Play ${item.game.title}`}
                          title={`Play ${item.game.title}`}
                          className="w-9 h-9 rounded-xl bg-[#141210] hover:bg-[#6E3218] text-[#A75A32] hover:text-[#F5F2EF] border border-[#29221D] hover:border-[#A75A32] flex items-center justify-center shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.section>
  );
}
