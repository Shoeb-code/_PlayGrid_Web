'use client';

import {
  createDefaultHomepageAdventuresConfig,
  getDefaultAdventuresArtwork,
  type AdventuresGameItemConfig,
  type GameRegistryEntry,
  type HomepageAdventuresConfig,
} from '@playgrid/shared-types';
import { ArrowRight, ChevronLeft, ChevronRight, Compass, Play, Users } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

interface ResolvedAdventureEntry {
  game: GameRegistryEntry;
  cms: AdventuresGameItemConfig;
  categoryLabel: string;
  playerModeLabel: string;
  isMultiplayer: boolean;
  desktopArtwork: string;
  mobileArtwork: string;
  imagePositionX: number;
  imagePositionY: number;
  altText: string;
}

function formatPlayCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k plays`;
  }
  return `${count} plays`;
}

function resolveSectionSpacing(spacing: HomepageAdventuresConfig['sectionSpacing']): string {
  switch (spacing) {
    case 'compact':
      return 'py-10 sm:py-12';
    case 'spacious':
      return 'py-16 sm:py-22';
    case 'editorial':
    default:
      return 'py-14 sm:py-16';
  }
}

function resolveBackground(bg: HomepageAdventuresConfig['backgroundStyle']): string {
  switch (bg) {
    case 'slate-dark':
      return 'bg-[#100F0D]';
    case 'gradient-subtle':
      return 'bg-[linear-gradient(180deg,#08090B_0%,#100F0D_52%,#08090B_100%)]';
    case 'obsidian':
    default:
      return 'bg-[#08090B]';
  }
}

function resolveCardWidthClass(
  width: HomepageAdventuresConfig['cardWidth'],
  previewDevice: 'desktop' | 'tablet' | 'mobile',
  isPreview: boolean
): string {
  if (isPreview && previewDevice === 'mobile') {
    return 'w-[280px]';
  }
  switch (width) {
    case 'compact':
      return 'w-[248px] sm:w-[252px]';
    case 'wide':
      return 'w-[288px] sm:w-[304px]';
    case 'standard':
    default:
      return 'w-[266px] sm:w-[272px]';
  }
}

function resolveCardBodyPadding(height: HomepageAdventuresConfig['cardHeight']): string {
  switch (height) {
    case 'compact':
      return 'p-3.5 gap-2';
    case 'tall':
      return 'p-5 gap-3.5';
    case 'standard':
    default:
      return 'p-4 gap-3';
  }
}

function resolveAspectClass(ratio: HomepageAdventuresConfig['thumbnailAspectRatio']): string {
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

function resolveGapClass(spacing: HomepageAdventuresConfig['cardSpacing']): string {
  switch (spacing) {
    case 'tight':
      return 'gap-3.5';
    case 'airy':
      return 'gap-6';
    case 'balanced':
    default:
      return 'gap-4 sm:gap-5';
  }
}

function resolveRadiusClass(radius: HomepageAdventuresConfig['borderRadius']): string {
  switch (radius) {
    case 'md':
      return 'rounded-xl';
    case 'xl':
      return 'rounded-[1.75rem]';
    case 'lg':
    default:
      return 'rounded-2xl';
  }
}

function resolveShadowClass(
  shadow: HomepageAdventuresConfig['shadowIntensity'],
  hover: HomepageAdventuresConfig['hoverEffect'],
  featured: boolean
): string {
  const baseBorder = featured ? 'border-[#6E3218]' : 'border-[#29221D]';
  const baseShadow =
    shadow === 'deep'
      ? 'shadow-[0_22px_44px_-18px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(245,242,239,0.05)]'
      : shadow === 'subtle'
        ? 'shadow-[0_10px_22px_-14px_rgba(0,0,0,0.75)]'
        : 'shadow-[0_16px_34px_-16px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(245,242,239,0.04)]';

  const hoverClasses =
    hover === 'copper-glow'
      ? 'hover:border-[#A75A32] hover:shadow-[0_22px_44px_-16px_rgba(110,50,24,0.42),0_10px_22px_-10px_rgba(0,0,0,0.9)]'
      : hover === 'depth'
        ? 'hover:border-[#8B4525] hover:shadow-[0_26px_52px_-18px_rgba(0,0,0,0.96),0_8px_20px_-8px_rgba(110,50,24,0.34)]'
        : 'hover:border-[#6E3218] hover:shadow-[0_20px_38px_-16px_rgba(0,0,0,0.9)]';

  return `${baseBorder} ${baseShadow} ${hoverClasses}`;
}

export function AdventuresCarousel({
  games,
  config,
  loading = false,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  games: GameRegistryEntry[];
  config?: HomepageAdventuresConfig | null;
  loading?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const railRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    scrollStart: 0,
    moved: false,
  });
  const suppressClickRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const cfg: HomepageAdventuresConfig = useMemo(
    () => config ?? createDefaultHomepageAdventuresConfig(games),
    [config, games]
  );

  const resolvedItems = useMemo<ResolvedAdventureEntry[]>(() => {
    const published = games.filter((g) => g.status === 'published');
    const bySlug = new Map(published.map((g) => [g.slug, g]));

    const out: ResolvedAdventureEntry[] = [];
    for (const item of cfg.items) {
      if (!item.enabled) continue;
      const game = bySlug.get(item.gameSlug);
      if (!game) continue;
      const fallback = getDefaultAdventuresArtwork(game.slug);
      const isMp = game.playerMode === 'multiplayer' || game.playerMode === 'both';
      out.push({
        game,
        cms: item,
        categoryLabel:
          item.customCategoryLabel.trim() || game.primaryCategory.replace(/-/g, ' '),
        playerModeLabel:
          item.customPlayerModeLabel.trim() || (isMp ? 'Multiplayer' : 'Single Player'),
        isMultiplayer: isMp,
        desktopArtwork: item.desktopArtwork.trim() || fallback.desktopArtwork,
        mobileArtwork:
          item.mobileArtwork.trim() ||
          item.desktopArtwork.trim() ||
          fallback.mobileArtwork,
        imagePositionX: item.imagePositionX ?? 50,
        imagePositionY: item.imagePositionY ?? 50,
        altText: item.altText.trim() || `${game.title} — stylized 3D gameplay`,
      });
    }

    if (out.length > 0) return out;

    return published
      .filter((g) => g.gameType === '3d')
      .map((game, idx) => {
        const art = getDefaultAdventuresArtwork(game.slug);
        const isMp = game.playerMode === 'multiplayer' || game.playerMode === 'both';
        return {
          game,
          cms: {
            gameSlug: game.slug,
            enabled: true,
            featured: idx === 0,
            customCategoryLabel: '',
            customPlayerModeLabel: '',
            desktopArtwork: art.desktopArtwork,
            mobileArtwork: art.mobileArtwork,
            imagePositionX: 50,
            imagePositionY: 50,
            altText: `${game.title} — stylized 3D gameplay`,
          },
          categoryLabel: game.primaryCategory.replace(/-/g, ' '),
          playerModeLabel: isMp ? 'Multiplayer' : 'Single Player',
          isMultiplayer: isMp,
          desktopArtwork: art.desktopArtwork,
          mobileArtwork: art.mobileArtwork,
          imagePositionX: 50,
          imagePositionY: 50,
          altText: `${game.title} — stylized 3D gameplay`,
        };
      });
  }, [games, cfg.items]);

  const updateScrollButtons = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = railRef.current;
    if (!el) return;
    const onResize = () => updateScrollButtons();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [resolvedItems.length, updateScrollButtons, previewDevice]);

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const scrollByStep = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  // Mouse horizontal drag without interfering with vertical scroll or touch swipe
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = railRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      scrollStart: el.scrollLeft,
      moved: false,
    };
    suppressClickRef.current = false;

    const onMove = (moveEvent: MouseEvent) => {
      if (!dragStateRef.current.active || !railRef.current) return;
      const dx = moveEvent.clientX - dragStateRef.current.startX;
      if (Math.abs(dx) > 6 && !dragStateRef.current.moved) {
        dragStateRef.current.moved = true;
        setIsDragging(true);
      }
      if (dragStateRef.current.moved) {
        railRef.current.scrollLeft = dragStateRef.current.scrollStart - dx;
      }
    };

    const onUp = () => {
      if (dragStateRef.current.moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
      }
      dragStateRef.current.active = false;
      setIsDragging(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      updateScrollButtons();
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const resolveSrc = (entry: ResolvedAdventureEntry, mobile = false): string => {
    const key = `${entry.game.slug}:${mobile ? 'mob' : 'desk'}`;
    if (failedImages[key]) {
      return entry.game.thumbnail || `/thumbnails/${entry.game.slug}.webp`;
    }
    return mobile ? entry.mobileArtwork : entry.desktopArtwork;
  };

  const markFailed = (slug: string, mobile: boolean) => {
    const key = `${slug}:${mobile ? 'mob' : 'desk'}`;
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const animEnabled = cfg.enableAnimations && !prefersReducedMotion && !isPreview;
  const hoverAnim = cfg.enableAnimations && !prefersReducedMotion;
  const isMobilePreview = isPreview && previewDevice === 'mobile';

  const spacingCls = isPreview ? 'py-6' : resolveSectionSpacing(cfg.sectionSpacing);
  const bgCls = resolveBackground(cfg.backgroundStyle);
  const widthCls = resolveCardWidthClass(cfg.cardWidth, previewDevice, isPreview);
  const bodyPadCls = resolveCardBodyPadding(cfg.cardHeight);
  const aspectCls = resolveAspectClass(cfg.thumbnailAspectRatio);
  const gapCls = resolveGapClass(cfg.cardSpacing);
  const radiusCls = resolveRadiusClass(cfg.borderRadius);

  return (
    <section
      id="three-d-adventures"
      aria-labelledby="adventures-3d-heading"
      className={`${bgCls} ${spacingCls} overflow-x-hidden`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Editorial Section Header */}
        <motion.div
          initial={animEnabled ? { opacity: 0, y: 12 } : false}
          whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.42, ease: EDITORIAL_EASE }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              {/* Small Copper 3D Cube Accent */}
              <svg
                viewBox="0 0 36 36"
                className="w-7 h-7 shrink-0 drop-shadow-[0_4px_10px_rgba(110,50,24,0.45)]"
                aria-hidden="true"
              >
                <polygon points="18,4 31,11.5 18,19 5,11.5" fill="#A75A32" />
                <polygon points="5,11.5 18,19 18,32.5 5,25" fill="#6E3218" />
                <polygon points="31,11.5 18,19 18,32.5 31,25" fill="#51230F" />
                <polyline
                  points="5,11.5 18,19 31,11.5"
                  fill="none"
                  stroke="#F5F2EF"
                  strokeOpacity="0.35"
                  strokeWidth="1.2"
                />
              </svg>

              <h2
                id="adventures-3d-heading"
                className="text-2xl sm:text-3xl font-black text-[#F5F2EF] tracking-tight"
              >
                {cfg.heading}
              </h2>

              {cfg.viewAllHref &&
                (isPreview ? (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#F5F2EF] bg-[#141210] border border-[#29221D] px-3 py-1.5 rounded-xl">
                    <span>{cfg.viewAllLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#A75A32]" />
                  </span>
                ) : (
                  <Link
                    href={cfg.viewAllHref}
                    className="group inline-flex items-center gap-1 text-xs font-extrabold text-[#F5F2EF] hover:text-[#A75A32] bg-[#141210] hover:bg-[#321509]/70 border border-[#29221D] hover:border-[#6E3218] px-3 py-1.5 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                  >
                    <span>{cfg.viewAllLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                ))}
            </div>

            {cfg.description.trim() && (
              <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
                {cfg.description}
              </p>
            )}
          </div>

          {/* Carousel Controls on Right */}
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => scrollByStep(-1)}
              disabled={!canScrollLeft}
              aria-label={`Previous ${cfg.heading}`}
              className="w-10 h-10 rounded-xl bg-[#141210] border border-[#29221D] hover:border-[#A75A32] disabled:opacity-35 disabled:hover:border-[#29221D] flex items-center justify-center text-[#F5F2EF] hover:text-[#A75A32] shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByStep(1)}
              disabled={!canScrollRight}
              aria-label={`Next ${cfg.heading}`}
              className="w-10 h-10 rounded-xl bg-[#141210] border border-[#29221D] hover:border-[#A75A32] disabled:opacity-35 disabled:hover:border-[#29221D] flex items-center justify-center text-[#F5F2EF] hover:text-[#A75A32] shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>

        {/* Horizontal Carousel */}
        {loading ? (
          <div className="flex gap-5 overflow-hidden">
            {[0, 1, 2, 3].map((n) => (
              <div
                key={n}
                className="w-[286px] shrink-0 h-[270px] rounded-2xl bg-[#141210] border border-[#29221D] animate-pulse"
              />
            ))}
          </div>
        ) : resolvedItems.length === 0 ? (
          <div className="rounded-2xl bg-[#141210] border border-[#29221D] p-10 text-center space-y-2">
            <Compass className="w-8 h-8 text-[#A75A32] mx-auto" />
            <p className="font-bold text-[#F5F2EF]">No 3D Adventures are enabled yet</p>
          </div>
        ) : (
          <div
            ref={railRef}
            onScroll={updateScrollButtons}
            onMouseDown={handleMouseDown}
            onClickCapture={handleClickCapture}
            className={`flex ${gapCls} overflow-x-auto no-scrollbar pb-3 pt-1 select-none touch-pan-x ${
              isDragging
                ? 'cursor-grabbing'
                : 'cursor-grab snap-x snap-mandatory scroll-smooth'
            }`}
          >
            {resolvedItems.map((entry, idx) => {
              const cardShadowCls = resolveShadowClass(
                cfg.shadowIntensity,
                cfg.hoverEffect,
                entry.cms.featured
              );

              return (
                <motion.div
                  key={entry.game.id}
                  initial={animEnabled ? { opacity: 0, y: 14 } : false}
                  whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{
                    duration: 0.38,
                    delay: animEnabled ? Math.min(idx, 5) * 0.05 : 0,
                    ease: EDITORIAL_EASE,
                  }}
                  className={`${widthCls} shrink-0 snap-start`}
                >
                  <article
                    className={`group relative flex flex-col h-full ${radiusCls} bg-[#141210] border ${cardShadowCls} overflow-hidden transition-all duration-300 ${
                      hoverAnim ? 'hover:-translate-y-1' : ''
                    }`}
                  >
                    {/* Full-card link to Game Details */}
                    {!isPreview && (
                      <Link
                        href={`/games/${entry.game.slug}`}
                        aria-label={`Open ${entry.game.title}`}
                        draggable={false}
                        className={`absolute inset-0 z-10 ${radiusCls} focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] focus-visible:ring-inset`}
                      />
                    )}

                    {/* 16:9 Gameplay-Accurate 3D Thumbnail (~65% of card) */}
                    <div className={`relative ${aspectCls} overflow-hidden bg-[#08090B]`}>
                      <picture className="block w-full h-full">
                        <source
                          media="(max-width: 639px)"
                          srcSet={resolveSrc(entry, true)}
                        />
                        <img
                          src={resolveSrc(entry, isMobilePreview)}
                          alt={entry.altText}
                          loading={idx < 4 ? 'eager' : 'lazy'}
                          fetchPriority={idx < 2 ? 'high' : 'auto'}
                          decoding="async"
                          draggable={false}
                          onError={() =>
                            markFailed(entry.game.slug, isMobilePreview)
                          }
                          style={{
                            objectPosition: `${entry.imagePositionX}% ${entry.imagePositionY}%`,
                          }}
                          className={`w-full h-full object-cover transition-transform duration-500 will-change-transform ${
                            hoverAnim ? 'group-hover:scale-[1.05]' : ''
                          }`}
                        />
                      </picture>

                      {/* Subtle studio depth vignette + copper rim accent */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_18%,rgba(167,90,50,0.14)_0%,transparent_55%)] opacity-80 group-hover:opacity-100 transition-opacity duration-300"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#141210]/80 via-[#141210]/20 to-transparent"
                      />

                      {/* Copper Featured Indicator */}
                      {entry.cms.featured && (
                        <div className="pointer-events-none absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#08090B]/80 backdrop-blur-xs border border-[#A75A32]/70 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#A75A32]">
                          Featured
                        </div>
                      )}

                      {/* Direct Play CTA on hover/focus */}
                      {!isPreview && (
                        <Link
                          href={`/play/${entry.game.slug}`}
                          draggable={false}
                          className="absolute bottom-2.5 right-2.5 z-20 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/70 text-[#F5F2EF] text-xs font-extrabold shadow-[0_4px_0_#321509,0_10px_20px_-6px_rgba(0,0,0,0.85)] opacity-100 sm:opacity-0 sm:translate-y-1.5 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 sm:group-focus-within:opacity-100 sm:group-focus-within:translate-y-0 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                        >
                          <Play className="w-3 h-3 fill-[#F5F2EF]" />
                          <span>Play</span>
                        </Link>
                      )}
                    </div>

                    {/* Clean Card Metadata: Title, Category, Single/Multiplayer, Play Count */}
                    <div className={`flex-1 flex flex-col justify-between ${bodyPadCls}`}>
                      <div className="space-y-1 min-w-0">
                        <h3 className="font-black text-[15px] sm:text-base text-[#F5F2EF] group-hover:text-[#A75A32] transition-colors truncate tracking-tight">
                          {entry.game.title}
                        </h3>
                        <p className="text-xs font-semibold text-[#A49B93] capitalize truncate">
                          {entry.categoryLabel}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[#29221D] flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-bold text-[#F5F2EF] bg-[#100F0D] border border-[#29221D] px-2 py-0.5 rounded-md shrink-0">
                          {entry.isMultiplayer && (
                            <Users className="w-3 h-3 text-[#A75A32]" />
                          )}
                          {entry.playerModeLabel}
                        </span>

                        {entry.game.playCount > 0 && (
                          <span className="font-semibold text-[#A49B93] tabular-nums truncate">
                            {formatPlayCount(entry.game.playCount)}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
