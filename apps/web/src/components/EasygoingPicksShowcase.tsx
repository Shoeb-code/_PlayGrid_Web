'use client';

import {
  createDefaultHomepageEasygoingConfig,
  getDefaultEasygoingArtwork,
  type EasygoingGameItemConfig,
  type GameRegistryEntry,
  type HomepageEasygoingConfig,
} from '@playgrid/shared-types';
import { ArrowRight, Compass, Play } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React, { useEffect, useMemo, useState } from 'react';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

interface ResolvedEasygoingEntry {
  game: GameRegistryEntry;
  cms: EasygoingGameItemConfig;
  title: string;
  description: string;
  badgeLabel: string;
  desktopArtwork: string;
  mobileArtwork: string;
  imagePositionX: number;
  imagePositionY: number;
  altText: string;
}

function resolveSectionSpacing(spacing: HomepageEasygoingConfig['sectionSpacing']): string {
  switch (spacing) {
    case 'compact':
      return 'pt-8 pb-2';
    case 'spacious':
      return 'pt-14 pb-6';
    case 'editorial':
    default:
      return 'pt-10 sm:pt-12 pb-2';
  }
}

function resolveGridGap(spacing: HomepageEasygoingConfig['gridSpacing']): {
  outer: string;
  inner: string;
} {
  switch (spacing) {
    case 'tight':
      return { outer: 'gap-4', inner: 'gap-3' };
    case 'airy':
      return { outer: 'gap-7 lg:gap-8', inner: 'gap-5' };
    case 'balanced':
    default:
      return { outer: 'gap-5 lg:gap-6', inner: 'gap-4' };
  }
}

function resolveAspectClass(ratio: HomepageEasygoingConfig['imageAspectRatio']): string {
  switch (ratio) {
    case '16/10':
      return 'aspect-[16/10]';
    case '4/3':
      return 'aspect-[4/3]';
    case '16/9':
    default:
      return 'aspect-video';
  }
}

function resolveFeaturedPadding(size: HomepageEasygoingConfig['featuredSize']): string {
  switch (size) {
    case 'standard':
      return 'p-4 sm:p-5';
    case 'cinematic':
      return 'p-6 sm:p-7';
    case 'large':
    default:
      return 'p-5 sm:p-6';
  }
}

function resolveSecondaryPadding(size: HomepageEasygoingConfig['secondarySize']): string {
  switch (size) {
    case 'compact':
      return 'p-3';
    case 'tall':
      return 'p-4 sm:p-4.5';
    case 'standard':
    default:
      return 'p-3.5 sm:p-4';
  }
}

function resolveCardChrome(
  borderIntensity: HomepageEasygoingConfig['borderIntensity'],
  shadowIntensity: HomepageEasygoingConfig['shadowIntensity'],
  copperIntensity: HomepageEasygoingConfig['copperAccentIntensity'],
  isActive = false
): string {
  const borderBase = isActive
    ? 'border-[#A75A32]'
    : borderIntensity === 'bold'
      ? 'border-[#3A2E26]'
      : borderIntensity === 'subtle'
        ? 'border-[#231D19]'
        : 'border-[#29221D]';

  const borderHover =
    copperIntensity === 'bold'
      ? 'hover:border-[#A75A32]'
      : copperIntensity === 'subtle'
        ? 'hover:border-[#6E3218]/75'
        : 'hover:border-[#8B4525]';

  const shadowBase =
    shadowIntensity === 'deep'
      ? 'shadow-[0_24px_48px_-18px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(245,242,239,0.05)]'
      : shadowIntensity === 'subtle'
        ? 'shadow-[0_10px_24px_-14px_rgba(0,0,0,0.75)]'
        : 'shadow-[0_18px_38px_-18px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(245,242,239,0.04)]';

  const shadowHover =
    copperIntensity === 'bold'
      ? 'hover:shadow-[0_26px_50px_-16px_rgba(110,50,24,0.42),0_12px_24px_-10px_rgba(0,0,0,0.9)]'
      : copperIntensity === 'subtle'
        ? 'hover:shadow-[0_20px_40px_-18px_rgba(0,0,0,0.9)]'
        : 'hover:shadow-[0_24px_46px_-18px_rgba(110,50,24,0.32),0_10px_24px_-10px_rgba(0,0,0,0.85)]';

  return `${borderBase} ${borderHover} ${shadowBase} ${shadowHover}`;
}

export function EasygoingPicksShowcase({
  games,
  config,
  loading = false,
  error = false,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  games: GameRegistryEntry[];
  config?: HomepageEasygoingConfig | null;
  loading?: boolean;
  error?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const cfg: HomepageEasygoingConfig = useMemo(
    () => config ?? createDefaultHomepageEasygoingConfig(games),
    [config, games]
  );

  const curatedEntries = useMemo<ResolvedEasygoingEntry[]>(() => {
    const published = games.filter((g) => g.status === 'published');
    const bySlug = new Map(published.map((g) => [g.slug, g]));

    const resolved: ResolvedEasygoingEntry[] = [];
    for (const item of cfg.items) {
      if (!item.enabled) continue;
      const game = bySlug.get(item.gameSlug);
      if (!game) continue;
      const fallback = getDefaultEasygoingArtwork(game.slug);
      resolved.push({
        game,
        cms: item,
        title: item.customTitle.trim() || game.title,
        description: item.customDescription.trim() || game.shortDescription,
        badgeLabel: item.badgeLabel.trim(),
        desktopArtwork: item.desktopArtwork.trim() || fallback.desktopArtwork,
        mobileArtwork:
          item.mobileArtwork.trim() ||
          item.desktopArtwork.trim() ||
          fallback.mobileArtwork,
        imagePositionX: item.imagePositionX ?? 50,
        imagePositionY: item.imagePositionY ?? 50,
        altText:
          item.altText.trim() ||
          `${game.title} — ${game.primaryCategory.replace(/-/g, ' ')} 3D gameplay`,
      });
    }

    if (resolved.length > 0) {
      return resolved.slice(0, 5);
    }

    // Fallback when catalog matches nothing from CMS items
    const fallbackOrder = [
      'mathbot-rush-3d',
      'snake-evolution-3d',
      'tower-master-3d',
      'water-sort-3d',
      'marble-rush-3d',
    ];
    const fallbackGames = [
      ...fallbackOrder
        .map((s) => bySlug.get(s))
        .filter((g): g is GameRegistryEntry => Boolean(g)),
      ...published.filter((g) => !fallbackOrder.includes(g.slug)),
    ].slice(0, 5);

    return fallbackGames.map((g, idx) => {
      const art = getDefaultEasygoingArtwork(g.slug);
      return {
        game: g,
        cms: {
          gameSlug: g.slug,
          enabled: true,
          customTitle: '',
          customDescription: '',
          badgeLabel: idx === 0 ? 'Quick Pick' : '',
          desktopArtwork: art.desktopArtwork,
          mobileArtwork: art.mobileArtwork,
          imagePositionX: 50,
          imagePositionY: 50,
          altText: `${g.title} — 3D gameplay showcase`,
        },
        title: g.title,
        description: g.shortDescription,
        badgeLabel: idx === 0 ? 'Quick Pick' : '',
        desktopArtwork: art.desktopArtwork,
        mobileArtwork: art.mobileArtwork,
        imagePositionX: 50,
        imagePositionY: 50,
        altText: `${g.title} — 3D gameplay showcase`,
      };
    });
  }, [games, cfg.items]);

  const [selectedFeaturedSlug, setSelectedFeaturedSlug] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (curatedEntries.length === 0) return;
    if (
      cfg.featuredGameSlug &&
      curatedEntries.some((e) => e.game.slug === cfg.featuredGameSlug)
    ) {
      setSelectedFeaturedSlug(cfg.featuredGameSlug);
    } else {
      setSelectedFeaturedSlug(curatedEntries[0].game.slug);
    }
  }, [cfg.featuredGameSlug, curatedEntries]);

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const featuredEntry =
    curatedEntries.find((e) => e.game.slug === selectedFeaturedSlug) ??
    curatedEntries[0];

  // Keep the 4 remaining games in deterministic order so all 5 stay visible & accessible
  const secondaryEntries = featuredEntry
    ? curatedEntries.filter((e) => e.game.slug !== featuredEntry.game.slug).slice(0, 4)
    : [];

  const animEnabled = !prefersReducedMotion && !isPreview;
  const hoverEnabled = cfg.enableHoverAnimation && !prefersReducedMotion;
  const isMobilePreview = isPreview && previewDevice === 'mobile';
  const isTabletPreview = isPreview && previewDevice === 'tablet';

  const spacingCls = isPreview ? 'pt-4 pb-2' : resolveSectionSpacing(cfg.sectionSpacing);
  const gaps = resolveGridGap(cfg.gridSpacing);
  const aspectCls = resolveAspectClass(cfg.imageAspectRatio);
  const featuredPad = resolveFeaturedPadding(cfg.featuredSize);
  const secondaryPad = resolveSecondaryPadding(cfg.secondarySize);
  const featuredChrome = resolveCardChrome(
    cfg.borderIntensity,
    cfg.shadowIntensity,
    cfg.copperAccentIntensity,
    false
  );
  const secondaryChrome = resolveCardChrome(
    cfg.borderIntensity,
    cfg.shadowIntensity,
    cfg.copperAccentIntensity,
    false
  );

  const resolveSrc = (entry: ResolvedEasygoingEntry, forceMobile = false): string => {
    const key = `${entry.game.slug}:${forceMobile ? 'mob' : 'desk'}`;
    if (failedImages[key]) {
      return entry.game.thumbnail || `/thumbnails/${entry.game.slug}.webp`;
    }
    return forceMobile ? entry.mobileArtwork : entry.desktopArtwork;
  };

  const markImageFailed = (slug: string, isMob: boolean) => {
    const key = `${slug}:${isMob ? 'mob' : 'desk'}`;
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const gridLayoutClass = isMobilePreview
    ? 'grid-cols-1'
    : isTabletPreview
      ? 'grid-cols-1'
      : cfg.layoutMode === 'featured-top'
        ? 'grid-cols-1'
        : 'grid-cols-1 lg:grid-cols-[52fr_48fr]';

  const secondaryGridClass = isMobilePreview
    ? 'grid-cols-2'
    : cfg.layoutMode === 'featured-top' && !isTabletPreview
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-1 min-[420px]:grid-cols-2';

  return (
    <div
      id="easygoing-picks"
      className={`space-y-8 border-t border-[#29221D] ${spacingCls}`}
    >
      {/* Editorial Section Header */}
      <motion.div
        initial={animEnabled ? { opacity: 0, y: 14 } : false}
        whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="space-y-2.5 max-w-2xl">
          {cfg.eyebrowText.trim() && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#141210] border border-[#6E3218] text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A75A32]">
              {cfg.eyebrowText}
            </div>
          )}

          <div className="flex items-center gap-3">
            <h3 className="text-2xl sm:text-3xl lg:text-[34px] font-black text-[#F5F2EF] tracking-tight leading-tight">
              {cfg.heading}
            </h3>
            {/* Copper 3D Stopwatch Token */}
            <svg
              viewBox="0 0 44 44"
              className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 drop-shadow-[0_6px_12px_rgba(110,50,24,0.45)]"
              aria-hidden="true"
            >
              <rect x="17" y="4" width="10" height="4" rx="2" fill="#51230F" />
              <circle cx="22" cy="24.5" r="15" fill="#51230F" />
              <circle cx="22" cy="22" r="15" fill="#A75A32" />
              <circle cx="22" cy="22" r="11.2" fill="#141210" />
              <circle cx="22" cy="22" r="2" fill="#A75A32" />
              <path
                d="M22 22 L22 14.5 M22 22 L27.5 24.5"
                stroke="#F5F2EF"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {cfg.description.trim() && (
            <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
              {cfg.description}
            </p>
          )}
        </div>

        {isPreview ? (
          <span className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#141210] border border-[#29221D] text-sm font-extrabold text-[#F5F2EF]">
            <span>{cfg.exploreAllLabel}</span>
            <ArrowRight className="w-4 h-4 text-[#A75A32]" />
          </span>
        ) : (
          <Link
            href={cfg.exploreAllHref || '/games'}
            className="group inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#141210] hover:bg-[#321509]/70 border border-[#29221D] hover:border-[#6E3218] text-sm font-extrabold text-[#F5F2EF] hover:text-[#A75A32] shadow-xs transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
          >
            <span>{cfg.exploreAllLabel}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        )}
      </motion.div>

      {/* Body */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[52fr_48fr] gap-6">
          <div className="h-[420px] rounded-2xl bg-[#141210] border border-[#29221D] animate-pulse" />
          <div className="grid grid-cols-2 gap-4">
            <div className="h-48 rounded-2xl bg-[#141210] border border-[#29221D] animate-pulse" />
            <div className="h-48 rounded-2xl bg-[#141210] border border-[#29221D] animate-pulse" />
            <div className="h-48 rounded-2xl bg-[#141210] border border-[#29221D] animate-pulse" />
            <div className="h-48 rounded-2xl bg-[#141210] border border-[#29221D] animate-pulse" />
          </div>
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[#141210] border border-[#29221D] p-8 text-center space-y-2">
          <p className="font-bold text-[#F5F2EF]">Unable to load quick-play picks right now</p>
          <Link
            href="/games"
            className="inline-flex items-center gap-1 text-sm font-bold text-[#A75A32] hover:underline"
          >
            Browse full game catalog
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : !featuredEntry ? (
        <div className="rounded-2xl bg-[#141210] border border-[#29221D] p-10 text-center space-y-3">
          <Compass className="w-8 h-8 text-[#A75A32] mx-auto" />
          <p className="font-bold text-[#F5F2EF]">No quick-break games are published yet</p>
          <Link
            href="/games"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50 text-sm font-bold"
          >
            Browse All Games
          </Link>
        </div>
      ) : (
        <div className={`grid ${gridLayoutClass} ${gaps.outer} items-stretch`}>
          {/* =================================================================
              FEATURED GAME CARD (~52% Desktop Left Column)
             ================================================================= */}
          <motion.div
            initial={animEnabled ? { opacity: 0, y: 18 } : false}
            whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
            className="min-w-0 flex"
          >
            <article
              className={`group relative w-full rounded-2xl bg-[#141210] border ${featuredChrome} overflow-hidden flex flex-col justify-between transition-all duration-300 ${
                hoverEnabled ? 'hover:-translate-y-1' : ''
              }`}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={featuredEntry.game.slug}
                  initial={prefersReducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                  className="flex flex-col flex-1 justify-between"
                >
                  {/* Large 16:9 Artwork Frame (occupies ~65% of featured card) */}
                  <div className="p-2.5 sm:p-3 pb-0">
                    <div
                      className={`relative w-full ${aspectCls} rounded-xl overflow-hidden bg-[#08090B] border border-[#29221D]`}
                    >
                      <picture className="block w-full h-full">
                        <source
                          media="(max-width: 639px)"
                          srcSet={resolveSrc(featuredEntry, true)}
                        />
                        <img
                          src={resolveSrc(
                            featuredEntry,
                            isMobilePreview
                          )}
                          alt={featuredEntry.altText}
                          loading="eager"
                          fetchPriority="high"
                          decoding="async"
                          onError={() =>
                            markImageFailed(featuredEntry.game.slug, isMobilePreview)
                          }
                          style={{
                            objectPosition: `${featuredEntry.imagePositionX}% ${featuredEntry.imagePositionY}%`,
                          }}
                          className={`w-full h-full object-cover transition-transform duration-500 will-change-transform ${
                            hoverEnabled ? 'group-hover:scale-[1.035]' : ''
                          }`}
                        />
                      </picture>

                      {/* Minimal bottom vignette for clean transition into metadata */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#141210]/70 via-[#141210]/15 to-transparent"
                      />

                      {featuredEntry.badgeLabel && (
                        <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#08090B]/80 backdrop-blur-xs border border-[#6E3218]/80 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#A75A32]">
                          {featuredEntry.badgeLabel}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Featured Metadata & Actions */}
                  <div className={`${featuredPad} flex flex-col justify-between gap-4 flex-1`}>
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A75A32] capitalize">
                          {featuredEntry.game.primaryCategory.replace(/-/g, ' ')}
                        </span>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#A49B93] bg-[#100F0D] border border-[#29221D] px-2.5 py-0.5 rounded-md">
                          {featuredEntry.game.gameType.toUpperCase()} Instant Play
                        </span>
                      </div>

                      <h4 className="text-xl sm:text-2xl font-black text-[#F5F2EF] tracking-tight leading-snug">
                        {featuredEntry.title}
                      </h4>

                      <p className="text-xs sm:text-sm text-[#A49B93] line-clamp-2 leading-relaxed">
                        {featuredEntry.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#29221D] flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3">
                      {isPreview ? (
                        <>
                          <span className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] border border-[#A75A32]/70 text-[#F5F2EF] text-sm font-black shadow-[0_4px_0_#321509]">
                            <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
                            <span>Play Now</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#A49B93]">
                            <span>Details</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#A75A32]" />
                          </span>
                        </>
                      ) : (
                        <>
                          <Link
                            href={`/play/${featuredEntry.game.slug}`}
                            className="inline-flex items-center justify-center gap-2 w-full min-[420px]:w-auto h-11 px-5 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/70 text-[#F5F2EF] text-sm font-black tracking-wide shadow-[0_4px_0_#321509,0_12px_22px_-8px_rgba(110,50,24,0.65)] active:translate-y-[2px] active:shadow-[0_2px_0_#321509] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                          >
                            <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
                            <span>Play Now</span>
                          </Link>

                          <Link
                            href={`/games/${featuredEntry.game.slug}`}
                            className="group/details inline-flex items-center justify-center min-[420px]:justify-start gap-1.5 text-xs font-extrabold text-[#A49B93] hover:text-[#F5F2EF] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] rounded-lg px-2 py-1"
                          >
                            <span>Details</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#A75A32] transition-transform duration-200 group-hover/details:translate-x-1" />
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </article>
          </motion.div>

          {/* =================================================================
              SECONDARY 2x2 GAME CARDS (~48% Desktop Right Column)
             ================================================================= */}
          <div className={`grid ${secondaryGridClass} ${gaps.inner} min-w-0`}>
            {secondaryEntries.map((entry, idx) => (
              <motion.article
                key={entry.game.slug}
                initial={animEnabled ? { opacity: 0, y: 16 } : false}
                whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.42,
                  delay: animEnabled ? 0.06 * (idx + 1) : 0,
                  ease: EDITORIAL_EASE,
                }}
                onClick={() => setSelectedFeaturedSlug(entry.game.slug)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedFeaturedSlug(entry.game.slug);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`Select ${entry.title} as featured game`}
                className={`group relative rounded-2xl bg-[#141210] border ${secondaryChrome} overflow-hidden flex flex-col justify-between cursor-pointer transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] ${
                  hoverEnabled ? 'hover:-translate-y-1' : ''
                }`}
              >
                {/* Artwork Area (~65% of card height) */}
                <div className="p-2 pb-0">
                  <div
                    className={`relative w-full ${aspectCls} rounded-xl overflow-hidden bg-[#08090B] border border-[#29221D]`}
                  >
                    <picture className="block w-full h-full">
                      <source
                        media="(max-width: 639px)"
                        srcSet={resolveSrc(entry, true)}
                      />
                      <img
                        src={resolveSrc(entry, isMobilePreview)}
                        alt={entry.altText}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          markImageFailed(entry.game.slug, isMobilePreview)
                        }
                        style={{
                          objectPosition: `${entry.imagePositionX}% ${entry.imagePositionY}%`,
                        }}
                        className={`w-full h-full object-cover transition-transform duration-500 will-change-transform ${
                          hoverEnabled ? 'group-hover:scale-[1.05]' : ''
                        }`}
                      />
                    </picture>

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#141210]/65 to-transparent"
                    />
                  </div>
                </div>

                {/* Compact Card Footer: Category, Title, Instant Play & Details */}
                <div className={`${secondaryPad} flex flex-col justify-between gap-2.5 flex-1 min-w-0`}>
                  <div className="space-y-1 min-w-0">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#A75A32] truncate">
                      {entry.game.primaryCategory.replace(/-/g, ' ')}
                    </span>
                    <h4 className="text-sm sm:text-[15px] font-black text-[#F5F2EF] group-hover:text-[#A75A32] transition-colors tracking-tight truncate">
                      {entry.title}
                    </h4>
                  </div>

                  <div className="pt-2 border-t border-[#29221D] flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#A49B93] truncate">
                      {entry.game.gameType.toUpperCase()} Instant Play
                    </span>
                    {isPreview ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#A75A32] shrink-0">
                        <span>Details</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    ) : (
                      <Link
                        href={`/games/${entry.game.slug}`}
                        onClick={(e) => e.stopPropagation()}
                        className="relative z-20 inline-flex items-center gap-1 font-bold text-[#A75A32] hover:text-[#F5F2EF] transition-colors shrink-0 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-1" />
                      </Link>
                    )}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
