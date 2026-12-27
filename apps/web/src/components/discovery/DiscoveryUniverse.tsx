'use client';

import {
  createDefaultHomepageDiscoveryConfig,
  type GameRegistryEntry,
  type HomepageDiscoveryConfig,
} from '@playgrid/shared-types';
import { ArrowRight, Compass, MoveHorizontal } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DiscoveryControls } from './DiscoveryControls';
import {
  PortalInformationPanel,
  type ResolvedDiscoveryPortal,
} from './PortalInformationPanel';
import { SurpriseMeButton } from './SurpriseMeButton';

const DISCOVERY_EASE = [0.22, 1, 0.36, 1] as const;

function normalizeDeg(deg: number): number {
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

function resolveStageBackground(style: HomepageDiscoveryConfig['desktopBackground']): string {
  switch (style) {
    case 'obsidian':
      return 'bg-[#08090B]';
    case 'deep-bronze':
      return 'bg-[radial-gradient(ellipse_at_50%_42%,rgba(110,50,24,0.22)_0%,#100F0D_56%,#08090B_100%)]';
    case 'charcoal-glow':
    default:
      return 'bg-[radial-gradient(ellipse_at_50%_44%,rgba(167,90,50,0.16)_0%,#110F0D_56%,#08090B_100%)]';
  }
}

export function DiscoveryUniverse({
  games,
  playedSlugs = [],
  config,
  loading = false,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  games: GameRegistryEntry[];
  playedSlugs?: string[];
  config?: HomepageDiscoveryConfig | null;
  loading?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const cfg: HomepageDiscoveryConfig = useMemo(
    () => config ?? createDefaultHomepageDiscoveryConfig(games),
    [config, games]
  );

  const playedSet = useMemo(() => new Set(playedSlugs), [playedSlugs]);

  // Resolve enabled portals against live database games
  const portals = useMemo<ResolvedDiscoveryPortal[]>(() => {
    const published = games.filter((g) => g.status === 'published');
    return cfg.portals
      .filter((p) => p.enabled)
      .map((portalCfg): ResolvedDiscoveryPortal | null => {
        const game = published.find((g) => g.slug === portalCfg.gameSlug);
        if (!game) return null;
        const badgeText = portalCfg.customBadge.trim()
          ? portalCfg.customBadge.trim()
          : portalCfg.isRecentlyAdded
            ? 'Recently Added'
            : playedSet.size > 0 && !playedSet.has(game.slug)
              ? 'Undiscovered for You'
              : game.gameType === '3d'
                ? '3D World'
                : 'Fresh Pick';
        return {
          game,
          portalCfg,
          title: portalCfg.customTitle.trim() || game.title,
          description: portalCfg.customDescription.trim() || game.shortDescription,
          categoryLabel:
            portalCfg.customCategory.trim() ||
            game.primaryCategory.replace('-', ' '),
          badgeText,
          ctaLabel: portalCfg.ctaLabel.trim() || 'Play Now',
          detailsHref: portalCfg.detailsHref.trim() || `/games/${game.slug}`,
          artworkDesktop:
            portalCfg.portalArtwork.trim() || `/recommended/${game.slug}.webp`,
          artworkMobile:
            portalCfg.mobilePortalArtwork.trim() ||
            portalCfg.portalArtwork.trim() ||
            `/recommended/${game.slug}-mobile.webp`,
        };
      })
      .filter((entry): entry is ResolvedDiscoveryPortal => Boolean(entry));
  }, [cfg.portals, games, playedSet]);

  const count = portals.length;
  const stepAngle = count > 0 ? 360 / count : 72;

  const initialIdx = useMemo(() => {
    if (count === 0) return 0;
    const found = portals.findIndex((p) => p.game.slug === cfg.defaultFeaturedSlug);
    return found >= 0 ? found : 0;
  }, [portals, count, cfg.defaultFeaturedSlug]);

  const [inView, setInView] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState<number>(initialIdx);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // Shared horizontal rotation angle (controlled ONLY by explicit user interaction)
  const rotationRef = useRef(-initialIdx * stepAngle);
  const targetRotationRef = useRef(-initialIdx * stepAngle);
  const [rotationDeg, setRotationDeg] = useState(-initialIdx * stepAngle);

  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startRot: 0,
    lastX: 0,
    velocityDeg: 0,
    moved: false,
  });
  const wheelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isPreview) {
      setViewportMode(previewDevice);
      return;
    }
    const check = () => {
      const w = window.innerWidth;
      if (w < 640) setViewportMode('mobile');
      else if (w < 1024) setViewportMode('tablet');
      else setViewportMode('desktop');
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [isPreview, previewDevice]);

  // Pause subtle floating animations when section scrolls outside viewport
  useEffect(() => {
    if (!sectionRef.current || isPreview) return;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 }
    );
    obs.observe(sectionRef.current);
    return () => obs.disconnect();
  }, [isPreview]);

  // Sync valid index on portal count changes
  useEffect(() => {
    if (count > 0 && selectedIndex >= count) {
      setSelectedIndex(0);
      rotationRef.current = 0;
      targetRotationRef.current = 0;
      setRotationDeg(0);
    }
  }, [count, selectedIndex]);

  // Smooth spring animation toward targetRotationRef (stops immediately once settled)
  const rafRef = useRef<number | null>(null);
  const startAnimLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const tick = () => {
      if (dragRef.current.active) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      const diff = targetRotationRef.current - rotationRef.current;
      if (Math.abs(diff) < 0.06) {
        rotationRef.current = targetRotationRef.current;
        setRotationDeg(rotationRef.current);
        rafRef.current = null;
        return;
      }
      rotationRef.current += diff * 0.14;
      setRotationDeg(rotationRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const rotateToIndex = useCallback(
    (nextIndex: number) => {
      if (count <= 0) return;
      const safeIdx = ((nextIndex % count) + count) % count;
      setSelectedIndex(safeIdx);

      // Compute shortest rotational delta so wheel spins naturally without rewinding 360deg
      const desiredMod = -safeIdx * stepAngle;
      const curMod = rotationRef.current;
      const delta = normalizeDeg(desiredMod - curMod);
      targetRotationRef.current = curMod + delta;
      startAnimLoop();
    },
    [count, stepAngle, startAnimLoop]
  );

  const snapNearest = useCallback(() => {
    if (count <= 0) return;
    const rawIdx = Math.round(-targetRotationRef.current / stepAngle);
    const wrappedIdx = ((rawIdx % count) + count) % count;
    setSelectedIndex(wrappedIdx);
    targetRotationRef.current = -rawIdx * stepAngle;
    startAnimLoop();
  }, [count, stepAngle, startAnimLoop]);

  // Explicit Pointer Drag / Touch Swipe (NEVER fires on passive cursor move!)
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Ignore drag start if user clicked directly on a portal button link/card? Allow pointer capture only once moved > 6px
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startRot: rotationRef.current,
      lastX: e.clientX,
      velocityDeg: 0,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved) {
      // Allow vertical scrolling if vertical swipe dominates on touch
      if (Math.abs(dy) > Math.abs(dx) + 8) {
        d.active = false;
        return;
      }
      if (Math.abs(dx) > 6) {
        d.moved = true;
      } else {
        return;
      }
    }
    const stepDelta = e.clientX - d.lastX;
    d.velocityDeg = stepDelta * 0.28;
    d.lastX = e.clientX;
    const nextAngle = d.startRot + dx * 0.26;
    rotationRef.current = nextAngle;
    targetRotationRef.current = nextAngle;
    setRotationDeg(nextAngle);
  };

  const finishDrag = () => {
    const d = dragRef.current;
    if (!d.active) return;
    const wasMoved = d.moved;
    d.active = false;
    if (wasMoved) {
      targetRotationRef.current =
        rotationRef.current + Math.max(-28, Math.min(28, d.velocityDeg * 4));
      snapNearest();
    }
  };

  // Horizontal trackpad wheel gesture handler (preserves normal vertical page scroll)
  useEffect(() => {
    const el = stageRef.current;
    if (!el || count <= 1) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.35 && Math.abs(e.deltaX) > 4) {
        e.preventDefault();
        const nextAngle = targetRotationRef.current - e.deltaX * 0.18;
        rotationRef.current = nextAngle;
        targetRotationRef.current = nextAngle;
        setRotationDeg(nextAngle);
        if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
        wheelTimerRef.current = setTimeout(() => {
          snapNearest();
        }, 120);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
    };
  }, [count, snapNearest]);

  const handleSurpriseMe = () => {
    if (count <= 0) return;
    const eligibleIndices = portals
      .map((p, idx) => (p.portalCfg.surpriseEligible ? idx : -1))
      .filter((i) => i >= 0);
    const pool = eligibleIndices.length > 0 ? eligibleIndices : portals.map((_, i) => i);
    const alternatives =
      pool.length > 1 ? pool.filter((idx) => idx !== selectedIndex) : pool;
    const chosen = alternatives[Math.floor(Math.random() * alternatives.length)];
    rotateToIndex(chosen);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      rotateToIndex(selectedIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      rotateToIndex(selectedIndex + 1);
    }
  };

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const activePortal = portals[selectedIndex] ?? portals[0];
  const animEnabled =
    cfg.enableAnimations &&
    !prefersReducedMotion &&
    cfg.animationIntensity !== 'minimal' &&
    inView &&
    !isPreview;

  const isMob = viewportMode === 'mobile';
  const isTab = viewportMode === 'tablet';

  // Responsive cylindrical radius & portal dimensions
  const spacingMult =
    cfg.portalSpacing === 'compact' ? 0.88 : cfg.portalSpacing === 'airy' ? 1.14 : 1;
  const baseRadius = isMob ? 132 : isTab ? 215 : 275;
  const radiusPx = Math.round(baseRadius * spacingMult);

  const portalWidthPx = isMob
    ? 122
    : cfg.portalSize === 'sm'
      ? 144
      : cfg.portalSize === 'lg'
        ? 190
        : isTab
          ? 158
          : 172;
  const portalHeightPx = Math.round(portalWidthPx * 1.06);

  const platformScaleClass =
    cfg.platformSize === 'compact'
      ? 'max-w-[560px]'
      : cfg.platformSize === 'expansive'
        ? 'max-w-[820px]'
        : 'max-w-[700px]';

  const bgClass = resolveStageBackground(
    isMob ? cfg.mobileBackground : cfg.desktopBackground
  );

  const ambientLightOpacity =
    cfg.lightingIntensity === 'subtle'
      ? 'opacity-45'
      : cfg.lightingIntensity === 'dramatic'
        ? 'opacity-95'
        : 'opacity-70';

  return (
    <motion.section
      ref={sectionRef}
      id="discover-something-new"
      initial={
        cfg.enableAnimations && !prefersReducedMotion && !isPreview
          ? { opacity: 0, y: 18 }
          : false
      }
      whileInView={
        cfg.enableAnimations && !prefersReducedMotion && !isPreview
          ? { opacity: 1, y: 0 }
          : undefined
      }
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.48, ease: DISCOVERY_EASE }}
      aria-labelledby="discover-something-new-heading"
      className="py-16 sm:py-24 bg-[#08090B] border-y border-[#29221D] scroll-mt-20"
    >
      <style>{`
        @keyframes pgPortalFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10">
        {/* =================================================================
            HEADER: Swiss Editorial Title & Surprise Me / All Games Actions
           ================================================================= */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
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
                id="discover-something-new-heading"
                className="text-3xl sm:text-4xl lg:text-[42px] font-black text-[#F5F2EF] tracking-tight leading-[1.06]"
              >
                {cfg.heading}
              </h2>
              {/* Dimensional Copper & Bronze Compass Emblem */}
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-b from-[#1E1916] to-[#12100E] border border-[#6E3218]/75 shadow-[0_8px_18px_-8px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(167,90,50,0.3)] shrink-0"
              >
                <svg viewBox="0 0 40 40" className="w-6 h-6">
                  <circle cx="20" cy="20" r="14" fill="#100F0D" stroke="#6E3218" strokeWidth="2.2" />
                  <polygon points="20,8 25.5,20 20,32 14.5,20" fill="#A75A32" />
                  <polygon points="20,8 25.5,20 20,32" fill="#51230F" />
                  <circle cx="20" cy="20" r="3" fill="#F5F2EF" />
                </svg>
              </span>
            </div>

            {cfg.description.trim() && (
              <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
                {cfg.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <SurpriseMeButton
              label={cfg.surpriseMeLabel}
              disabled={loading || portals.length < 2}
              onClick={handleSurpriseMe}
            />
            {isPreview ? (
              <span className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#141210] border border-[#29221D] text-sm font-bold text-[#F5F2EF]">
                <span>{cfg.allGamesLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </span>
            ) : (
              <Link
                href={cfg.allGamesHref || '/games'}
                className="group inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#141210] hover:bg-[#1E1916] border border-[#29221D] hover:border-[#6E3218] text-sm font-bold text-[#F5F2EF] hover:text-[#A75A32] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
              >
                <span>{cfg.allGamesLabel}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            )}
          </div>
        </div>

        {/* =================================================================
            INTERACTIVE 3D DISCOVERY ISLAND + NON-OBSTRUCTIVE PREVIEW PANEL
           ================================================================= */}
        {loading ? (
          <div className="h-[460px] rounded-[1.75rem] bg-[#141210] border border-[#29221D] animate-pulse" />
        ) : portals.length === 0 || !activePortal ? (
          <div className="rounded-[1.75rem] bg-[#141210] border border-[#29221D] p-10 text-center space-y-3">
            <Compass className="w-8 h-8 text-[#A75A32] mx-auto" />
            <p className="font-bold text-[#F5F2EF]">New portals are preparing to launch</p>
            <Link
              href="/games"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50 text-sm font-bold"
            >
              Explore Full Catalog
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Stable Dark 3D Universe Stage (ZERO cursor-follow movement) */}
            <div
              ref={stageRef}
              tabIndex={0}
              onKeyDown={handleKeyDown}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              onPointerLeave={finishDrag}
              aria-label="Interactive 3D game discovery universe. Drag horizontally, swipe, or click a portal."
              className={`relative select-none touch-pan-y overflow-hidden rounded-[1.75rem] border border-[#29221D] ${bgClass} shadow-[0_32px_68px_-28px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(245,242,239,0.05)] ${
                isMob ? 'h-[360px]' : isTab ? 'h-[420px]' : 'h-[470px]'
              } cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]`}
            >
              {/* Top-left subtle interaction hint */}
              <div className="pointer-events-none absolute top-4 left-4 z-30 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#141210]/90 border border-[#29221D] text-[11px] font-bold text-[#A49B93]">
                <MoveHorizontal className="w-3.5 h-3.5 text-[#A75A32]" />
                <span className="hidden sm:inline">Drag or click a copper portal to explore</span>
                <span className="sm:hidden">Swipe or tap a portal</span>
              </div>

              {/* Atmospheric copper horizon light (intensity controlled via CMS) */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-[24%] mx-auto w-[72%] h-[42%] rounded-[100%] bg-[#6E3218]/22 blur-3xl ${ambientLightOpacity}`}
              />

              {/* Grounded Dark Basalt & Bronze Floating 3D Island Asset */}
              <div
                style={{
                  transform: `translateY(${cfg.platformPositionY}px)`,
                }}
                className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center items-end z-10"
              >
                <div className={`relative w-full ${platformScaleClass} px-4`}>
                  {/* Soft deep contact shadow beneath floating island */}
                  <div
                    aria-hidden="true"
                    className={`mx-auto w-[76%] h-7 -mb-3 rounded-[100%] bg-black blur-xl ${
                      cfg.shadowIntensity === 'deep'
                        ? 'opacity-95'
                        : cfg.shadowIntensity === 'subtle'
                          ? 'opacity-55'
                          : 'opacity-80'
                    }`}
                  />
                  <picture>
                    <source
                      media="(max-width: 639px)"
                      srcSet={cfg.mobilePlatformAsset || '/discovery/discovery-island-mobile.webp'}
                    />
                    <img
                      src={
                        isMob
                          ? cfg.mobilePlatformAsset || '/discovery/discovery-island-mobile.webp'
                          : cfg.desktopPlatformAsset || '/discovery/discovery-island-desktop.webp'
                      }
                      alt="Dark graphite and bronze floating 3D gaming universe platform"
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="w-full h-auto max-h-[250px] sm:max-h-[300px] lg:max-h-[330px] object-contain mx-auto drop-shadow-[0_26px_42px_rgba(0,0,0,0.92)]"
                    />
                  </picture>
                </div>
              </div>

              {/* Cylindrical CSS 3D Rotating Ring of Copper Game Portals (elevated cleanly above island surface) */}
              <div
                style={{
                  perspective: isMob ? '900px' : '1250px',
                }}
                className="relative w-full h-full flex items-center justify-center z-20 -translate-y-10 sm:-translate-y-14"
              >
                <div
                  style={{
                    transformStyle: 'preserve-3d',
                    width: `${portalWidthPx}px`,
                    height: `${portalHeightPx}px`,
                  }}
                  className="relative"
                >
                  {portals.map((portal, idx) => {
                    const theta = idx * stepAngle + rotationDeg;
                    const rad = (theta * Math.PI) / 180;
                    const depthCos = Math.cos(rad); // +1 front center, -1 back
                    const isSelected = idx === selectedIndex;

                    // Front-facing scale & prominence + rear subtlety
                    const scaleFactor =
                      (isSelected ? 1.07 : 0.84 + Math.max(0, depthCos) * 0.16) *
                      (0.76 + (depthCos + 1) * 0.12);
                    const opacity = Math.max(0.28, 0.36 + (depthCos + 1) * 0.32);
                    const zIndex = Math.round((depthCos + 1) * 50) + (isSelected ? 15 : 0);
                    const forwardBoost = isSelected ? 28 : 0;

                    return (
                      <button
                        key={portal.game.id}
                        type="button"
                        aria-label={`Select ${portal.title} portal`}
                        aria-pressed={isSelected}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dragRef.current.moved) return;
                          rotateToIndex(idx);
                        }}
                        style={{
                          transform: `rotateY(${theta}deg) translateZ(${radiusPx + forwardBoost}px) rotateY(${-theta}deg) scale(${scaleFactor})`,
                          opacity: isSelected ? 1 : opacity,
                          zIndex,
                        }}
                        className="group absolute inset-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] rounded-2xl transition-opacity duration-200"
                      >
                        <div
                          style={{
                            animation: animEnabled
                              ? `pgPortalFloat ${cfg.animationIntensity === 'lively' ? '4.2s' : '6s'} ease-in-out ${idx * 0.45}s infinite`
                              : undefined,
                          }}
                          className="relative w-full h-full flex flex-col items-center justify-center transition-transform duration-300 group-hover:-translate-y-1.5"
                        >
                          {/* Circular Sculpted Bronze/Copper 3D Portal Ring */}
                          <div
                            className={`relative w-full aspect-square rounded-full p-1.5 transition-all duration-300 ${
                              isSelected
                                ? 'bg-gradient-to-b from-[#A75A32] via-[#8B4525] to-[#51230F] shadow-[0_24px_44px_-12px_rgba(0,0,0,0.95),0_0_28px_-2px_rgba(167,90,50,0.52)] ring-2 ring-[#A75A32]/65'
                                : 'bg-gradient-to-b from-[#6E3218] via-[#51230F] to-[#29221D] group-hover:from-[#A75A32] shadow-[0_16px_32px_-14px_rgba(0,0,0,0.9)]'
                            }`}
                          >
                            <div className="w-full h-full rounded-full overflow-hidden bg-[#08090B] ring-1 ring-[#08090B]">
                              <img
                                src={isMob ? portal.artworkMobile : portal.artworkDesktop}
                                alt={portal.title}
                                loading="lazy"
                                decoding="async"
                                draggable={false}
                                className={`w-full h-full object-cover transition-transform duration-300 ${
                                  isSelected
                                    ? 'scale-105 opacity-100'
                                    : 'opacity-82 group-hover:opacity-100 group-hover:scale-105'
                                }`}
                              />
                            </div>
                          </div>

                          {/* Compact Sculpted Portal Nameplate Pedestal Rim */}
                          <div
                            className={`-mt-3 relative z-10 px-3 py-1 rounded-full border max-w-[96%] transition-colors ${
                              isSelected
                                ? 'bg-[#141210] border-[#A75A32] text-[#F5F2EF] shadow-[0_6px_14px_rgba(0,0,0,0.9)]'
                                : 'bg-[#100F0D]/95 border-[#6E3218]/75 text-[#A49B93] group-hover:text-[#F5F2EF] group-hover:border-[#A75A32]'
                            }`}
                          >
                            <div className="text-[10px] sm:text-[11px] font-black truncate tracking-tight">
                              {portal.title}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Navigation Waypoint Controls */}
            <DiscoveryControls
              portals={portals}
              selectedIndex={selectedIndex}
              onStepPrev={() => rotateToIndex(selectedIndex - 1)}
              onStepNext={() => rotateToIndex(selectedIndex + 1)}
              onSelectIndex={(idx) => rotateToIndex(idx)}
              onResetAngle={() => rotateToIndex(initialIdx)}
            />

            {/* Clean Non-Obstructive Game Preview Panel Below the 3D Island */}
            <PortalInformationPanel
              portal={activePortal}
              portalNumber={selectedIndex + 1}
              totalPortals={portals.length}
              isPreview={isPreview}
            />
          </div>
        )}
      </div>
    </motion.section>
  );
}
