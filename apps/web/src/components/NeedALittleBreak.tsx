'use client';

import type {
  CategorySummary,
  GameRegistryEntry,
  HomepageEasygoingConfig,
  HomepageRelaxConfig,
  RelaxShortcutItem,
} from '@playgrid/shared-types';
import { createDefaultHomepageRelaxConfig } from '@playgrid/shared-types';
import { ArrowRight, Compass } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React, { useMemo } from 'react';
import { EasygoingPicksShowcase } from '@/components/EasygoingPicksShowcase';

const RELAX_EASE = [0.22, 1, 0.36, 1] as const;

function resolveSectionSpacing(spacing: HomepageRelaxConfig['sectionSpacing']): string {
  switch (spacing) {
    case 'compact':
      return 'py-14 sm:py-16';
    case 'spacious':
      return 'py-24 sm:py-32';
    case 'editorial':
    default:
      return 'py-20 sm:py-24 lg:py-28';
  }
}

function resolveBackground(bg: HomepageRelaxConfig['backgroundStyle']): string {
  switch (bg) {
    case 'slate-dark':
      return 'bg-[#100F0D]';
    case 'gradient-subtle':
      return 'bg-[linear-gradient(180deg,#08090B_0%,#100F0D_55%,#08090B_100%)]';
    case 'obsidian':
    default:
      return 'bg-[#08090B]';
  }
}

function resolveCardGap(gap: HomepageRelaxConfig['cardSpacing']): string {
  switch (gap) {
    case 'tight':
      return 'gap-2.5 sm:gap-3';
    case 'airy':
      return 'gap-4 sm:gap-5';
    case 'balanced':
    default:
      return 'gap-3 sm:gap-4';
  }
}

function resolveCardPad(size: HomepageRelaxConfig['cardSize']): string {
  switch (size) {
    case 'compact':
      return 'p-2.5 sm:p-3';
    case 'relaxed':
      return 'p-3.5 sm:p-4';
    case 'standard':
    default:
      return 'p-3 sm:p-3.5';
  }
}

function resolveIllustrationHeight(
  size: HomepageRelaxConfig['illustrationSize'],
  isMobilePreview: boolean
): string {
  if (isMobilePreview) return 'h-[310px]';
  switch (size) {
    case 'compact':
      return 'h-[310px] sm:h-[360px] lg:h-[420px]';
    case 'standard':
      return 'h-[330px] sm:h-[400px] lg:h-[465px]';
    case 'large':
    default:
      return 'h-[350px] sm:h-[430px] lg:h-[510px]';
  }
}

function renderHighlightedHeading(heading: string, highlight: string) {
  const token = highlight.trim();
  if (!token) return heading;
  const idx = heading.toLowerCase().indexOf(token.toLowerCase());
  if (idx === -1) return heading;
  const before = heading.slice(0, idx);
  const match = heading.slice(idx, idx + token.length);
  const after = heading.slice(idx + token.length);
  return (
    <>
      {before}
      <span className="text-[#A75A32]">{match}</span>
      {after}
    </>
  );
}

interface ResolvedShortcut {
  id: string;
  title: string;
  description: string;
  countLabel: string | null;
  destination: string;
  illustration: string;
}

export function NeedALittleBreak({
  games,
  allGames,
  categories,
  config,
  easygoingConfig,
  loading = false,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  games: GameRegistryEntry[];
  allGames?: GameRegistryEntry[];
  categories: CategorySummary[];
  config?: HomepageRelaxConfig | null;
  easygoingConfig?: HomepageEasygoingConfig | null;
  loading?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const cfg: HomepageRelaxConfig = useMemo(
    () => config ?? createDefaultHomepageRelaxConfig(),
    [config]
  );

  // Use complete published catalog when counting real category games
  const countSourceGames = useMemo(
    () => (allGames && allGames.length > 0 ? allGames : games),
    [allGames, games]
  );

  const resolvedShortcuts = useMemo<ResolvedShortcut[]>(() => {
    return cfg.shortcuts
      .filter((item: RelaxShortcutItem) => item.enabled)
      .map((item): ResolvedShortcut | null => {
        if (item.kind === 'game') {
          const g = countSourceGames.find((entry) => entry.slug === item.targetSlug);
          if (!g) return null;
          return {
            id: item.id,
            title: item.customTitle.trim() || g.title,
            description: item.customDescription.trim() || g.shortDescription,
            countLabel: g.gameType === '3d' ? '3D Game' : 'Play',
            destination: item.destination.trim() || `/games/${g.slug}`,
            illustration:
              item.illustration.trim() || `/relax/cat-${g.categories[0] ?? 'casual-games'}.webp`,
          };
        }

        const cat = categories.find((c) => c.slug === item.targetSlug);
        const matchingCount = countSourceGames.filter((g) =>
          g.categories.includes(item.targetSlug)
        ).length;
        // Strictly hide categories with zero real games
        if (matchingCount <= 0) return null;

        return {
          id: item.id,
          title: item.customTitle.trim() || cat?.name || item.targetSlug,
          description:
            item.customDescription.trim() ||
            cat?.description ||
            'Curated browser games ready to play.',
          countLabel: `${matchingCount}`,
          destination: item.destination.trim() || `/category/${item.targetSlug}`,
          illustration: item.illustration.trim() || `/relax/cat-${item.targetSlug}.webp`,
        };
      })
      .filter((entry): entry is ResolvedShortcut => Boolean(entry));
  }, [cfg.shortcuts, categories, countSourceGames]);

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const animEnabled =
    cfg.enableAnimations &&
    !prefersReducedMotion &&
    cfg.animationIntensity !== 'minimal' &&
    !isPreview;

  const isMobilePreview = isPreview && previewDevice === 'mobile';
  const spacingCls = isPreview ? 'py-8' : resolveSectionSpacing(cfg.sectionSpacing);
  const bgCls = resolveBackground(cfg.backgroundStyle);
  const gapCls = resolveCardGap(cfg.cardSpacing);
  const padCls = resolveCardPad(cfg.cardSize);
  const sceneHeightCls = resolveIllustrationHeight(cfg.illustrationSize, isMobilePreview);
  const reversed = cfg.layoutStyle === 'editorial-right';

  const cardHoverBorder =
    cfg.copperAccentIntensity === 'bold'
      ? 'border-[#6E3218]/75 hover:border-[#A75A32] hover:shadow-[0_20px_42px_-18px_rgba(110,50,24,0.45)]'
      : cfg.copperAccentIntensity === 'subtle'
        ? 'border-[#29221D] hover:border-[#6E3218]/70 hover:shadow-[0_14px_30px_-16px_rgba(0,0,0,0.85)]'
        : 'border-[#29221D] hover:border-[#A75A32]/75 hover:shadow-[0_18px_38px_-16px_rgba(0,0,0,0.9),0_8px_22px_-14px_rgba(110,50,24,0.34)]';

  const desktopSceneSrc =
    cfg.desktopIllustration.trim() || '/relax/relax-lounge-desktop.webp';
  const mobileSceneSrc =
    cfg.mobileIllustration.trim() ||
    desktopSceneSrc ||
    '/relax/relax-lounge-mobile.webp';
  const controllerSrc =
    cfg.controllerIllustration.trim() || '/relax/relax-controller.webp';

  const sceneDur = cfg.animationIntensity === 'lively' ? '4.8s' : '6.4s';
  const ctrlDur = cfg.animationIntensity === 'lively' ? '4.2s' : '5.6s';

  return (
    <section
      id="relax-and-play"
      aria-labelledby="need-a-break-heading"
      className={`${bgCls} border-b border-[#29221D] scroll-mt-20 ${spacingCls}`}
    >
      {/* Calm, low-keyframe idle breathing + hovering controller animations */}
      <style>{`
        @keyframes pgRelaxMascotBreath {
          0%, 100% { transform: translateY(0px) scaleY(1); }
          50% { transform: translateY(-3px) scaleY(1.008); }
        }
        @keyframes pgRelaxCtrlFloat {
          0%, 100% { transform: translateY(0px) rotate(-2deg); }
          50% { transform: translateY(-7px) rotate(1.6deg); }
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-16">
        {/* Two-Column Editorial Split: ~52% Left (Copy, CTA, Shortcuts) / ~48% Right (3D Lounge) */}
        <div
          className={`grid gap-8 lg:gap-12 items-center ${
            isMobilePreview
              ? 'grid-cols-1'
              : 'grid-cols-1 lg:grid-cols-[52fr_48fr]'
          }`}
        >
          {/* ===============================================================
              LEFT SIDE (~52%): Editorial Copy, Metallic Copper CTA & Shortcuts
             =============================================================== */}
          <div
            className={`space-y-6 sm:space-y-7 ${
              isMobilePreview
                ? 'order-1'
                : reversed
                  ? 'order-1 lg:order-2'
                  : 'order-1 lg:order-1'
            }`}
          >
            <motion.div
              initial={animEnabled ? { opacity: 0, y: 16 } : false}
              whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
              viewport={{ once: true, amount: 0.18 }}
              transition={{ duration: 0.52, ease: RELAX_EASE }}
              className="space-y-3.5"
            >
              {cfg.eyebrowText.trim() && (
                <div className="flex items-center gap-3">
                  <span className="w-7 h-[1.5px] bg-[#A75A32]" aria-hidden="true" />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#A75A32]">
                    {cfg.eyebrowText}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-3.5">
                <h2
                  id="need-a-break-heading"
                  className="text-3xl sm:text-4xl lg:text-[42px] font-black text-[#F5F2EF] tracking-tight leading-[1.06]"
                >
                  {renderHighlightedHeading(cfg.heading, cfg.headingHighlight)}
                </h2>

                {cfg.showCoffeeBadge && (
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-b from-[#1E1916] to-[#12100E] border border-[#29221D] shadow-[0_8px_18px_-8px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(167,90,50,0.3)] shrink-0"
                  >
                    <svg viewBox="0 0 36 36" className="w-5 h-5">
                      <path
                        d="M8 14 H23 V22.5 C23 26.6 19.6 30 15.5 30 C11.4 30 8 26.6 8 22.5 Z"
                        fill="#A75A32"
                      />
                      <path
                        d="M15.5 14 H23 V22.5 C23 26.6 19.6 30 15.5 30 Z"
                        fill="#6E3218"
                      />
                      <path
                        d="M23 16.5 H25.8 C27.6 16.5 28.5 17.8 28.5 19.5 C28.5 21.2 27.6 22.5 25.8 22.5 H23"
                        stroke="#F5F2EF"
                        strokeWidth="2.2"
                        fill="none"
                        strokeLinecap="round"
                      />
                      <path
                        d="M12.5 9.5 C12.5 7.5 14 6.8 14 5 M18 9.5 C18 7.5 19.5 6.8 19.5 5"
                        stroke="#A75A32"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                )}
              </div>

              {cfg.description.trim() && (
                <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed max-w-xl">
                  {cfg.description}
                </p>
              )}

              <div className="pt-1.5">
                {isPreview ? (
                  <span className="inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] border border-[#A75A32]/70 text-[#F5F2EF] text-sm font-black tracking-wide shadow-[0_5px_0_#321509,0_12px_24px_-6px_rgba(110,50,24,0.65)]">
                    <Compass className="w-4 h-4" />
                    <span>{cfg.ctaLabel}</span>
                  </span>
                ) : (
                  <Link
                    href={cfg.ctaHref || '/games?category=casual-games'}
                    className="inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/70 text-[#F5F2EF] text-sm font-black tracking-wide shadow-[0_5px_0_#321509,0_12px_26px_-6px_rgba(110,50,24,0.65)] hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-[0_2px_0_#321509] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                  >
                    <Compass className="w-4 h-4" />
                    <span>{cfg.ctaLabel}</span>
                  </Link>
                )}
              </div>
            </motion.div>

            {/* 4 Real Relaxing Category / Game Shortcuts (2x2 Grid on both Mobile & Desktop) */}
            {resolvedShortcuts.length > 0 && (
              <div
                className={`grid grid-cols-2 ${gapCls} ${
                  isMobilePreview ? 'grid-cols-2' : ''
                }`}
              >
                {resolvedShortcuts.map((item, idx) => {
                  const inner = (
                    <div
                      className={`group relative h-full flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-3.5 ${padCls} rounded-xl bg-[linear-gradient(180deg,#161311_0%,#110F0D_100%)] border ${cardHoverBorder} shadow-[0_10px_24px_-16px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(245,242,239,0.05)] hover:-translate-y-1 active:translate-y-0 transition-all duration-300`}
                    >
                      {/* Transparent 3D Category Artwork — No white box / background frame */}
                      <div className="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 flex items-center justify-center">
                        <img
                          src={item.illustration}
                          alt={`${item.title} 3D visual`}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.85)] group-hover:scale-110 transition-transform duration-300 select-none"
                        />
                      </div>

                      <div className="min-w-0 flex-1 w-full">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-extrabold text-xs sm:text-sm text-[#F5F2EF] group-hover:text-[#A75A32] truncate transition-colors">
                            {item.title}
                          </span>
                          {item.countLabel && (
                            <span className="text-[10px] font-bold text-[#F5F2EF] bg-[#321509]/85 border border-[#6E3218]/80 px-1.5 py-0.5 rounded-md tabular-nums shrink-0">
                              {item.countLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] sm:text-xs text-[#A49B93] line-clamp-1 mt-0.5">
                          {item.description}
                        </p>
                      </div>

                      <ArrowRight className="hidden sm:block w-4 h-4 text-[#A49B93] group-hover:text-[#A75A32] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </div>
                  );

                  return (
                    <motion.div
                      key={item.id}
                      initial={animEnabled ? { opacity: 0, y: 14 } : false}
                      whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{
                        duration: 0.42,
                        delay: animEnabled ? 0.06 * idx : 0,
                        ease: RELAX_EASE,
                      }}
                    >
                      {isPreview ? (
                        <div className="h-full cursor-default">{inner}</div>
                      ) : (
                        <Link
                          href={item.destination}
                          className="block h-full rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                        >
                          {inner}
                        </Link>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ===============================================================
              RIGHT SIDE (~48%): Large Cozy 3D Gaming Lounge Centerpiece
             =============================================================== */}
          <motion.div
            initial={animEnabled ? { opacity: 0, y: 20 } : false}
            whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, delay: 0.1, ease: RELAX_EASE }}
            className={
              isMobilePreview
                ? 'order-2'
                : reversed
                  ? 'order-2 lg:order-1'
                  : 'order-2 lg:order-2'
            }
          >
            <div
              className={`relative ${sceneHeightCls} rounded-2xl bg-[#0D0B0A] border border-[#29221D] overflow-hidden shadow-[0_26px_60px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(245,242,239,0.05)] flex items-center justify-center`}
            >
              {/* Warm studio copper halo blending softly into #08090B */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_46%_48%,rgba(167,90,50,0.18)_0%,rgba(16,15,13,0.45)_58%,#08090B_100%)]"
              />
              {/* Subtle top architectural copper hairline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#A75A32]/55 to-transparent"
              />

              {/* Floor contact vignette beneath dark platform */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 bottom-3 h-12 rounded-[100%] bg-black/85 blur-xl"
              />

              {/* Layer 1: 3D Cozy Gaming Lounge & Relaxing Mascot */}
              <div
                style={{
                  animation: animEnabled
                    ? `pgRelaxMascotBreath ${sceneDur} ease-in-out infinite`
                    : undefined,
                }}
                className="relative z-10 w-full h-full flex items-center justify-center p-3 sm:p-5 will-change-transform"
              >
                <picture className="w-full h-full flex items-center justify-center">
                  <source media="(max-width: 639px)" srcSet={mobileSceneSrc} />
                  <img
                    src={isMobilePreview ? mobileSceneSrc : desktopSceneSrc}
                    alt={cfg.altText}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={{
                      objectPosition: `${cfg.imagePositionX}% ${cfg.imagePositionY}%`,
                    }}
                    className="w-full h-full max-w-[560px] object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.9)] select-none"
                  />
                </picture>
              </div>

              {/* Layer 2: Calmly Hovering 3D Cozy Controller */}
              {controllerSrc && (
                <div
                  className="pointer-events-none absolute z-20 right-[12%] sm:right-[14%] bottom-[13%] sm:bottom-[14%] w-[26%] max-w-[140px]"
                >
                  <div
                    style={{
                      animation: animEnabled
                        ? `pgRelaxCtrlFloat ${ctrlDur} ease-in-out infinite`
                        : undefined,
                    }}
                    className="relative will-change-transform"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 w-[78%] h-3 rounded-[100%] bg-black/80 blur-sm"
                    />
                    <img
                      src={controllerSrc}
                      alt="Floating cozy 3D gaming controller"
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="relative w-full h-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.9)] select-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>

        {/* =================================================================
            SUBSECTION: Curated Relaxing Games Showcase
           ================================================================= */}
        {cfg.showEasygoingShowcase && (
          <EasygoingPicksShowcase
            games={countSourceGames}
            config={easygoingConfig}
            loading={loading}
          />
        )}
      </div>
    </section>
  );
}
