'use client';

import type {
  GameRegistryEntry,
  HomepagePopularConfig,
  PopularRightNowGameItem,
} from '@playgrid/shared-types';
import { createDefaultHomepagePopularConfig } from '@playgrid/shared-types';
import { ArrowRight, Play } from 'lucide-react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';

export interface ResolvedPopularCard {
  game: GameRegistryEntry;
  cmsItem?: PopularRightNowGameItem;
  isFeatured: boolean;
  badgeLabel: string;
  desktopImage: string;
  mobileImage: string;
  focalX: number;
  focalY: number;
  altText: string;
}

const SWISS_EASE = [0.22, 1, 0.36, 1] as const;

function resolveSpacingClasses(preset: HomepagePopularConfig['spacingPreset']): string {
  switch (preset) {
    case 'compact':
      return 'py-14 sm:py-16';
    case 'spacious':
      return 'py-24 sm:py-32 lg:py-36';
    case 'editorial':
    default:
      return 'py-20 sm:py-24 lg:py-28';
  }
}

function getSecondaryGridClass(
  idx: number,
  totalSecondary: number,
  layoutPreset: HomepagePopularConfig['layoutPreset']
): string {
  if (layoutPreset === 'cinematic-split') {
    if (totalSecondary === 1) return 'lg:col-span-12';
    if (totalSecondary === 2) return idx === 0 ? 'lg:col-span-7' : 'lg:col-span-5';
    return idx % 3 === 0 ? 'lg:col-span-5' : idx % 3 === 1 ? 'lg:col-span-7' : 'lg:col-span-12';
  }

  if (layoutPreset === 'gallery-asymmetric') {
    if (idx === 0 || idx === 1) return 'lg:col-span-5';
    return idx % 2 === 0 ? 'lg:col-span-7' : 'lg:col-span-5';
  }

  // swiss-editorial default: first secondary sits beside col-span-8 Featured
  if (idx === 0) return 'lg:col-span-4';
  if (totalSecondary === 2 && idx === 1) return 'lg:col-span-12';
  if (totalSecondary === 3) return idx === 1 ? 'lg:col-span-5' : 'lg:col-span-7';
  const rowPos = (idx - 1) % 3;
  if (rowPos === 0) return 'lg:col-span-5';
  if (rowPos === 1) return 'lg:col-span-4';
  return 'lg:col-span-3';
}

function getAspectClass(
  isFeatured: boolean,
  idx: number,
  cfg: HomepagePopularConfig
): string {
  if (isFeatured) {
    if (cfg.layoutPreset === 'cinematic-split') {
      return cfg.featuredSize === 'xl'
        ? 'aspect-[16/10] sm:aspect-[21/9]'
        : 'aspect-[16/10] sm:aspect-[16/8]';
    }
    return cfg.featuredSize === 'xl'
      ? 'aspect-[16/10] lg:aspect-[16/9]'
      : 'aspect-[16/10]';
  }

  if (cfg.layoutPreset === 'swiss-editorial' && idx === 0) {
    return 'aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[380px]';
  }

  switch (cfg.secondaryAspect) {
    case '16/9':
      return 'aspect-[16/9]';
    case '4/3':
      return 'aspect-[4/3]';
    case '16/10':
    default:
      return idx % 2 === 1 ? 'aspect-[16/10]' : 'aspect-[16/11]';
  }
}

function EditorialGameCard({
  entry,
  gridClass,
  aspectClass,
  revealOrder,
  cfg,
  isTouch,
  prefersReducedMotion,
  isPreview,
  previewDevice,
  featuredParallaxY,
}: {
  entry: ResolvedPopularCard;
  gridClass: string;
  aspectClass: string;
  revealOrder: number;
  cfg: HomepagePopularConfig;
  isTouch: boolean;
  prefersReducedMotion: boolean;
  isPreview: boolean;
  previewDevice: 'desktop' | 'mobile';
  featuredParallaxY?: ReturnType<typeof useTransform<number, string>>;
}) {
  const { game, isFeatured, badgeLabel, desktopImage, mobileImage, focalX, focalY, altText } = entry;
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const allowTilt =
    !prefersReducedMotion &&
    !isTouch &&
    cfg.hoverEffect === 'depth-tilt';

  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-2.5, 2.5]), {
    stiffness: 180,
    damping: 24,
  });
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [2.5, -2.5]), {
    stiffness: 180,
    damping: 24,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!allowTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const animateEnabled = !prefersReducedMotion && !isPreview && cfg.animationIntensity !== 'minimal';
  const fallOffset = cfg.animationIntensity === 'dynamic' ? -38 : -28;
  const staggerDelay = isFeatured ? 0.08 : 0.14 + revealOrder * 0.09;
  const metaDelay = staggerDelay + 0.16;

  const activeSrc =
    isPreview && previewDevice === 'mobile'
      ? mobileImage || desktopImage
      : desktopImage;

  const hoverRise = prefersReducedMotion || isTouch ? undefined : { y: -8 };

  const cardHighlightBorder =
    cfg.hoverEffect === 'copper-glow'
      ? 'hover:border-[#A75A32] hover:shadow-[0_28px_60px_-20px_rgba(110,50,24,0.52),0_0_0_1px_rgba(167,90,50,0.45)]'
      : 'hover:border-[#6E3218] hover:shadow-[0_28px_56px_-22px_rgba(0,0,0,0.92),0_12px_28px_-14px_rgba(110,50,24,0.38)]';

  return (
    <div
      style={allowTilt ? { perspective: 1100 } : undefined}
      className={isPreview && previewDevice === 'mobile' ? 'col-span-1' : gridClass}
    >
      <motion.article
        initial={
          animateEnabled
            ? { opacity: 0, y: fallOffset }
            : false
        }
        whileInView={
          animateEnabled
            ? { opacity: 1, y: 0 }
            : undefined
        }
        viewport={{ once: true, amount: 0.14 }}
        transition={{
          duration: 0.58,
          delay: staggerDelay,
          ease: SWISS_EASE,
        }}
        whileHover={hoverRise}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={allowTilt ? { rotateX, rotateY, transformStyle: 'preserve-3d' } : undefined}
        className={`group relative h-full flex flex-col justify-end overflow-hidden rounded-xl bg-[#141210] border border-[#29221D] shadow-[0_18px_42px_-20px_rgba(0,0,0,0.85)] transition-[border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${aspectClass} ${cardHighlightBorder}`}
      >
        {/* Full-Card Details Route Link */}
        <Link
          href={isPreview ? '#' : `/games/${game.slug}`}
          onClick={isPreview ? (e) => e.preventDefault() : undefined}
          aria-label={`Open ${game.title}`}
          className="absolute inset-0 z-10 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        />

        {/* Clipped Cinematic 3D Artwork Reveal */}
        <motion.div
          initial={
            animateEnabled
              ? { clipPath: 'inset(0 0 18% 0)' }
              : false
          }
          whileInView={
            animateEnabled
              ? { clipPath: 'inset(0 0 0% 0)' }
              : undefined
          }
          viewport={{ once: true, amount: 0.14 }}
          transition={{
            duration: 0.68,
            delay: staggerDelay,
            ease: SWISS_EASE,
          }}
          className="absolute inset-0 overflow-hidden bg-[#100F0D]"
        >
          <motion.div
            style={
              isFeatured && cfg.enableParallax && !prefersReducedMotion && !isPreview && !isTouch
                ? { y: featuredParallaxY }
                : undefined
            }
            className="w-full h-full will-change-transform"
          >
            {isPreview ? (
              <img
                src={activeSrc}
                alt={altText}
                style={{ objectPosition: `${focalX}% ${focalY}%` }}
                className="w-full h-full object-cover scale-[1.02] group-hover:scale-[1.06] transition-transform duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              />
            ) : (
              <picture className="block w-full h-full">
                {mobileImage && mobileImage !== desktopImage && (
                  <source media="(max-width: 639px)" srcSet={mobileImage} />
                )}
                <GameThumbnailImage
                  src={desktopImage}
                  slug={game.slug}
                  title={game.title}
                  primaryCategory={game.primaryCategory}
                  gameType={game.gameType}
                  alt={altText}
                  loading={isFeatured ? 'eager' : 'lazy'}
                  style={{ objectPosition: `${focalX}% ${focalY}%` }}
                  className="w-full h-full object-cover scale-[1.03] group-hover:scale-[1.06] transition-transform duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                />
              </picture>
            )}
          </motion.div>

          {/* Controlled Editorial Scrim for Crisp Typography Readability */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B] via-[#08090B]/45 to-transparent opacity-90 group-hover:opacity-95 transition-opacity duration-500"
          />

          {/* Subtle Copper Rim Highlight Edge on Hover */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#A75A32]/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          />
        </motion.div>

        {/* Minimal Delayed-Fade Editorial Metadata */}
        <motion.div
          initial={animateEnabled ? { opacity: 0, y: 10 } : false}
          whileInView={animateEnabled ? { opacity: 1, y: 0 } : undefined}
          viewport={{ once: true, amount: 0.14 }}
          transition={{ duration: 0.45, delay: metaDelay, ease: SWISS_EASE }}
          className={`relative z-10 pointer-events-none flex items-end justify-between gap-4 ${
            isFeatured ? 'p-6 sm:p-8 lg:p-10' : 'p-5 sm:p-6'
          }`}
        >
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              {badgeLabel && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#321509]/90 border border-[#6E3218] text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#F5F2EF]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A75A32]" aria-hidden="true" />
                  {badgeLabel}
                </span>
              )}
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A49B93]">
                {game.primaryCategory.replace('-', ' ')}
              </span>
            </div>

            <h3
              className={`font-black tracking-[-0.02em] text-[#F5F2EF] group-hover:text-[#F5F2EF] leading-tight truncate ${
                isFeatured
                  ? 'text-2xl sm:text-3xl lg:text-4xl'
                  : 'text-lg sm:text-xl'
              }`}
            >
              {game.title}
            </h3>
          </div>

          {/* Direct Play Interaction on Hover (always visible on touch devices) */}
          <Link
            href={isPreview ? '#' : `/play/${game.slug}`}
            onClick={isPreview ? (e) => e.preventDefault() : undefined}
            aria-label={`Play ${game.title}`}
            className={`relative z-20 pointer-events-auto inline-flex items-center gap-2 shrink-0 rounded-lg bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/65 text-[#F5F2EF] font-black uppercase tracking-[0.08em] shadow-[0_4px_0_#321509,0_12px_24px_-6px_rgba(0,0,0,0.85)] transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] ${
              isFeatured ? 'h-11 px-5 text-xs' : 'h-9 px-3.5 text-[11px]'
            } ${
              isTouch || isFeatured
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
            <span>Play Now</span>
          </Link>
        </motion.div>
      </motion.article>
    </div>
  );
}

export function PopularRightNow({
  games,
  allGames,
  config,
  loading = false,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  games: GameRegistryEntry[];
  allGames?: GameRegistryEntry[];
  config?: HomepagePopularConfig | null;
  loading?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch(window.matchMedia('(pointer: coarse)').matches);
  }, []);

  const cfg: HomepagePopularConfig = useMemo(
    () => config ?? createDefaultHomepagePopularConfig(allGames ?? games),
    [config, allGames, games]
  );

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const featuredParallaxY = useTransform(scrollYProgress, [0, 1], ['-4%', '4%']);

  const catalogPool = allGames && allGames.length > 0 ? allGames : games;

  // Dynamically resolve CMS items against live published catalog; fallback gracefully
  const resolvedEntries = useMemo<ResolvedPopularCard[]>(() => {
    const byId = new Map(catalogPool.map((g) => [g.id, g]));
    const bySlug = new Map(catalogPool.map((g) => [g.slug, g]));

    const fromCms: ResolvedPopularCard[] = [];
    for (const item of cfg.items) {
      if (!item.enabled) continue;
      const g = byId.get(item.gameId) ?? bySlug.get(item.gameSlug);
      if (!g || g.status !== 'published') continue;
      fromCms.push({
        game: g,
        cmsItem: item,
        isFeatured: item.isFeatured,
        badgeLabel: item.badgeLabel,
        desktopImage: item.customThumbnailDesktop.trim() || g.bannerImage || g.thumbnail,
        mobileImage: item.customThumbnailMobile.trim() || item.customThumbnailDesktop.trim() || g.thumbnail,
        focalX: item.focalX,
        focalY: item.focalY,
        altText: item.altText.trim() || `${g.title} — ${g.primaryCategory.replace('-', ' ')} key art`,
      });
    }

    if (fromCms.length > 0) {
      // Ensure exactly one featured entry leads the editorial grid
      let featuredIdx = fromCms.findIndex((e) => e.isFeatured);
      if (featuredIdx === -1) featuredIdx = 0;
      const [featuredEntry] = fromCms.splice(featuredIdx, 1);
      return [{ ...featuredEntry, isFeatured: true }, ...fromCms.map((e) => ({ ...e, isFeatured: false }))];
    }

    const dynamicFallback = [...(games.length > 0 ? games : catalogPool)]
      .filter((g) => g.status === 'published')
      .sort((a, b) => {
        const sA = (a.trending ? 100000 : 0) + (a.featured ? 50000 : 0) + a.playCount;
        const sB = (b.trending ? 100000 : 0) + (b.featured ? 50000 : 0) + b.playCount;
        return sB - sA;
      })
      .slice(0, 5);

    return dynamicFallback.map((g, idx) => ({
      game: g,
      isFeatured: idx === 0,
      badgeLabel: idx === 0 ? 'FEATURED' : g.trending ? 'TRENDING' : '',
      desktopImage: g.bannerImage || g.thumbnail,
      mobileImage: g.thumbnail,
      focalX: 50,
      focalY: 45,
      altText: `${g.title} — ${g.primaryCategory.replace('-', ' ')} key art`,
    }));
  }, [cfg.items, catalogPool, games]);

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const featuredEntry = resolvedEntries[0];
  const secondaryEntries = resolvedEntries.slice(1);
  const animateHeader = !prefersReducedMotion && !isPreview && cfg.animationIntensity !== 'minimal';
  const spacingCls = isPreview
    ? 'py-8'
    : resolveSpacingClasses(cfg.spacingPreset);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="popular-right-now-heading"
      className={`bg-[#08090B] border-b border-[#29221D] ${spacingCls}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-14">
        {/* Swiss International Typographic Editorial Header */}
        <motion.div
          initial={animateHeader ? { opacity: 0, y: 22 } : false}
          whileInView={animateHeader ? { opacity: 1, y: 0 } : undefined}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.52, ease: SWISS_EASE }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#29221D] pb-7 sm:pb-9"
        >
          <div className="space-y-3 max-w-2xl">
            {cfg.eyebrowText.trim() && (
              <div className="flex items-center gap-3">
                <span className="w-7 h-[1.5px] bg-[#A75A32]" aria-hidden="true" />
                <span className="text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#A75A32]">
                  {cfg.eyebrowText}
                </span>
              </div>
            )}

            <h2
              id="popular-right-now-heading"
              className={`font-black text-[#F5F2EF] tracking-[-0.03em] leading-[0.98] ${
                isPreview && previewDevice === 'mobile'
                  ? 'text-3xl'
                  : 'text-4xl sm:text-5xl lg:text-[3.75rem]'
              }`}
            >
              {cfg.heading}
            </h2>

            {cfg.supportingText.trim() && (
              <p className="text-sm sm:text-base text-[#A49B93] max-w-xl leading-relaxed">
                {cfg.supportingText}
              </p>
            )}
          </div>

          <Link
            href={isPreview ? '#' : cfg.viewAllHref}
            onClick={isPreview ? (e) => e.preventDefault() : undefined}
            className="group inline-flex items-center gap-2.5 self-start md:self-auto pb-1.5 border-b border-[#6E3218] hover:border-[#A75A32] text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] text-[#F5F2EF] hover:text-[#A75A32] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
          >
            <span>{cfg.viewAllLabel}</span>
            <ArrowRight className="w-4 h-4 text-[#A75A32] transition-transform duration-300 group-hover:translate-x-1.5" />
          </Link>
        </motion.div>

        {/* Asymmetrical Swiss Editorial Grid */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            <div className="lg:col-span-8 aspect-[16/9] rounded-xl bg-[#141210] border border-[#29221D] animate-pulse" />
            <div className="lg:col-span-4 aspect-[4/3] lg:aspect-auto rounded-xl bg-[#141210] border border-[#29221D] animate-pulse" />
          </div>
        ) : !featuredEntry ? (
          <div className="rounded-xl bg-[#100F0D] border border-[#29221D] p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-[#A49B93]">
              No trending games are published right now.
            </p>
            <Link
              href="/games"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#A75A32] hover:underline"
            >
              Browse full catalog <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div
            className={`grid gap-6 lg:gap-8 ${
              isPreview && previewDevice === 'mobile'
                ? 'grid-cols-1'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-12'
            }`}
          >
            {/* Dynamic Featured Game Canvas */}
            <EditorialGameCard
              entry={featuredEntry}
              gridClass={
                cfg.layoutPreset === 'cinematic-split'
                  ? 'sm:col-span-2 lg:col-span-12'
                  : cfg.layoutPreset === 'gallery-asymmetric'
                    ? 'sm:col-span-2 lg:col-span-7'
                    : secondaryEntries.length === 0
                      ? 'sm:col-span-2 lg:col-span-12'
                      : 'sm:col-span-2 lg:col-span-8'
              }
              aspectClass={getAspectClass(true, 0, cfg)}
              revealOrder={0}
              cfg={cfg}
              isTouch={isTouch}
              prefersReducedMotion={prefersReducedMotion}
              isPreview={isPreview}
              previewDevice={previewDevice}
              featuredParallaxY={featuredParallaxY}
            />

            {/* Staggered Secondary Editorial Cards */}
            {secondaryEntries.map((entry, idx) => (
              <EditorialGameCard
                key={entry.game.id}
                entry={entry}
                gridClass={getSecondaryGridClass(idx, secondaryEntries.length, cfg.layoutPreset)}
                aspectClass={getAspectClass(false, idx, cfg)}
                revealOrder={idx + 1}
                cfg={cfg}
                isTouch={isTouch}
                prefersReducedMotion={prefersReducedMotion}
                isPreview={isPreview}
                previewDevice={previewDevice}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
