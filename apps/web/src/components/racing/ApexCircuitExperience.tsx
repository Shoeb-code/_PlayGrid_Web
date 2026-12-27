'use client';

import {
  createDefaultGameApexCircuitConfig,
  type GameApexCircuitConfig,
  type GameRegistryEntry,
} from '@playgrid/shared-types';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  Gauge,
  Heart,
  Image as ImageIcon,
  Keyboard,
  Play,
  Rotate3d,
  Sliders,
  Smartphone,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GamePlayerClient } from '@/components/GamePlayerClient';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const ApexCircuitCarViewer = dynamic(
  () => import('./ApexCircuitCarViewer').then((m) => m.ApexCircuitCarViewer),
  { ssr: false }
);

const COPPER_EASE = [0.22, 1, 0.36, 1] as const;

function formatKeyLabel(key: string): string {
  if (key === 'ArrowUp') return '↑';
  if (key === 'ArrowDown') return '↓';
  if (key === 'ArrowLeft') return '←';
  if (key === 'ArrowRight') return '→';
  if (key === 'Space') return 'SPACE';
  return key.toUpperCase();
}

function resolveHeroHeightClass(
  height: GameApexCircuitConfig['heroHeight'],
  isMobilePreview: boolean
): string {
  if (isMobilePreview) return 'min-h-[540px]';
  switch (height) {
    case 'compact':
      return 'min-h-[520px] sm:min-h-[560px] lg:min-h-[600px]';
    case 'immersive':
      return 'min-h-[620px] sm:min-h-[680px] lg:min-h-[820px]';
    case 'cinematic':
    default:
      return 'min-h-[580px] sm:min-h-[640px] lg:min-h-[700px]';
  }
}

function resolveOverlayGradient(intensity: GameApexCircuitConfig['backgroundOverlay']): string {
  switch (intensity) {
    case 'subtle':
      return 'bg-gradient-to-r from-[#08090B]/92 via-[#08090B]/48 to-transparent';
    case 'dramatic':
      return 'bg-gradient-to-r from-[#08090B] via-[#08090B]/82 to-[#08090B]/18';
    case 'balanced':
    default:
      return 'bg-gradient-to-r from-[#08090B]/96 via-[#08090B]/64 to-transparent';
  }
}

function resolveLightingGlow(mood: GameApexCircuitConfig['lightingMood']): string {
  switch (mood) {
    case 'floodlit-obsidian':
      return 'bg-[radial-gradient(ellipse_at_72%_44%,rgba(167,90,50,0.18)_0%,rgba(20,18,16,0.25)_52%,transparent_80%)]';
    case 'sunset-bronze':
      return 'bg-[radial-gradient(ellipse_at_70%_42%,rgba(139,69,37,0.34)_0%,rgba(81,35,15,0.18)_55%,transparent_82%)]';
    case 'copper-twilight':
    default:
      return 'bg-[radial-gradient(ellipse_at_70%_46%,rgba(167,90,50,0.26)_0%,rgba(110,50,24,0.12)_52%,transparent_80%)]';
  }
}

function renderTitleWithHighlight(title: string, highlight: string) {
  const token = highlight.trim();
  if (!token) return title;
  const idx = title.toLowerCase().indexOf(token.toLowerCase());
  if (idx === -1) return title;
  return (
    <>
      {title.slice(0, idx)}
      <span className="text-[#A75A32]">{title.slice(idx, idx + token.length)}</span>
      {title.slice(idx + token.length)}
    </>
  );
}

export function ApexCircuitExperience({
  game,
  similar,
  config,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  game: GameRegistryEntry;
  similar: GameRegistryEntry[];
  config?: GameApexCircuitConfig | null;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
}) {
  const router = useRouter();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { user, token } = useAuthStore();

  const cfg: GameApexCircuitConfig = useMemo(
    () => config ?? createDefaultGameApexCircuitConfig(),
    [config]
  );

  const heroRef = useRef<HTMLElement>(null);
  const playerSectionRef = useRef<HTMLElement>(null);
  const [heroInView, setHeroInView] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [inspect3D, setInspect3D] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{
    title: string;
    caption: string;
    image: string;
  } | null>(null);
  const [favorited, setFavorited] = useState(false);
  const [favLoading, setFavLoading] = useState(false);

  // Pause idle hero animations automatically when hero scrolls offscreen
  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        setHeroInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.08 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const isMobilePreview = isPreview && previewDevice === 'mobile';
  const isTabletPreview = isPreview && previewDevice === 'tablet';
  const animEnabled =
    cfg.enableAnimations && !prefersReducedMotion && heroInView && !isPreview;

  const launchInlinePlayer = () => {
    if (isPreview) return;
    if (cfg.primaryCtaAction === 'play-route') {
      router.push(cfg.primaryCtaHref || `/play/${game.slug}`);
      return;
    }
    setPlaying(true);
    setTimeout(() => {
      playerSectionRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }, 60);
  };

  const handleToggleFavorite = async () => {
    if (isPreview) return;
    if (!user || !token) {
      router.push(`/login?redirect=/games/${game.slug}`);
      return;
    }
    setFavLoading(true);
    try {
      await apiFetch(`/api/favorites/${game.id}`, {
        method: favorited ? 'DELETE' : 'POST',
        token,
      });
      setFavorited(!favorited);
    } catch {
      // Non-fatal
    } finally {
      setFavLoading(false);
    }
  };

  const relatedGames = useMemo(
    () =>
      [...similar].sort((a, b) => {
        const aRace = a.categories.includes('racing') || a.gameType === '3d' ? 1 : 0;
        const bRace = b.categories.includes('racing') || b.gameType === '3d' ? 1 : 0;
        return bRace - aRace;
      }),
    [similar]
  );

  const copperBorderAccent =
    cfg.copperAccentIntensity === 'bold'
      ? 'border-[#A75A32]'
      : cfg.copperAccentIntensity === 'subtle'
        ? 'border-[#29221D] hover:border-[#6E3218]'
        : 'border-[#29221D] hover:border-[#A75A32]/80';

  const heroHeightCls = resolveHeroHeightClass(cfg.heroHeight, isMobilePreview);
  const overlayCls = resolveOverlayGradient(cfg.backgroundOverlay);
  const lightingGlowCls = resolveLightingGlow(cfg.lightingMood);
  const desktopBg = cfg.desktopBackground.trim() || '/apex-circuit/hero-bg.webp';
  const mobileBg = cfg.mobileBackground.trim() || desktopBg || '/apex-circuit/hero-bg-mobile.webp';
  const carImg = cfg.carArtwork.trim() || '/apex-circuit/hero-car.webp';

  const enabledFeatures = cfg.features.filter((f) => f.enabled);
  const enabledGallery = cfg.gallery.filter((g) => g.enabled);

  return (
    <div className="min-h-screen bg-[#08090B] text-[#F5F2EF] overflow-x-clip -mb-20 pb-14">
      <style>{`
        @keyframes pgApexIdleSuspend {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3px); }
        }
        @keyframes pgApexHeadlightPulse {
          0%, 100% { opacity: 0.55; }
          50% { opacity: 0.85; }
        }
      `}</style>

      {/* =====================================================================
          STICKY COPPER RACING SUB-NAVIGATION BAR
         ===================================================================== */}
      <div className="sticky top-14 z-30 bg-[#08090B]/92 backdrop-blur-md border-b border-[#29221D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {isPreview ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A49B93]">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Games</span>
              </span>
            ) : (
              <Link
                href="/games"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A49B93] hover:text-[#A75A32] transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Games</span>
              </Link>
            )}
            <span className="h-4 w-px bg-[#29221D] hidden sm:block" aria-hidden="true" />
            <span className="hidden sm:inline text-xs font-black tracking-[0.2em] uppercase text-[#F5F2EF] truncate">
              {cfg.mainTitle}
            </span>
          </div>

          {!isMobilePreview && (
            <nav
              aria-label="Apex Circuit sections"
              className="hidden md:flex items-center gap-6 text-xs font-bold text-[#A49B93]"
            >
              <a href="#game-info" className="hover:text-[#A75A32] transition-colors">
                Overview
              </a>
              <a href="#gallery" className="hover:text-[#A75A32] transition-colors">
                Gallery
              </a>
              <a href="#controls" className="hover:text-[#A75A32] transition-colors">
                Controls
              </a>
              {relatedGames.length > 0 && (
                <a href="#more-games" className="hover:text-[#A75A32] transition-colors">
                  More Games
                </a>
              )}
            </nav>
          )}

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleToggleFavorite()}
              disabled={favLoading}
              aria-label="Favorite Apex Circuit 3D"
              className="w-8 h-8 rounded-lg bg-[#141210] border border-[#29221D] hover:border-[#A75A32] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  favorited ? 'fill-[#A75A32] text-[#A75A32]' : 'text-[#A49B93]'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={launchInlinePlayer}
              className="h-8 px-3.5 rounded-lg bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/70 text-[#F5F2EF] text-xs font-black tracking-wider inline-flex items-center gap-1.5 shadow-[0_3px_0_#321509,0_8px_18px_-4px_rgba(110,50,24,0.55)] transition-all cursor-pointer"
            >
              <Play className="w-3 h-3 fill-[#F5F2EF]" />
              <span>{cfg.primaryCtaLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          CINEMATIC 3D RACING HERO SECTION
         ===================================================================== */}
      <section
        ref={heroRef}
        className={`relative ${heroHeightCls} flex ${
          cfg.textPosition === 'bottom-left' ? 'items-end pb-8' : 'items-center'
        } border-b border-[#29221D] overflow-hidden bg-[#08090B]`}
      >
        {/* Circuit Environment PBR Backdrop */}
        <div className="absolute inset-0 pointer-events-none">
          <picture className="block w-full h-full">
            <source media="(max-width: 639px)" srcSet={mobileBg} />
            <img
              src={isMobilePreview ? mobileBg : desktopBg}
              alt="Apex Circuit 3D asphalt track environment"
              loading="eager"
              fetchPriority="high"
              style={{
                objectPosition: `${cfg.heroPositionX}% ${cfg.heroPositionY}%`,
              }}
              className="w-full h-full object-cover opacity-90"
            />
          </picture>
        </div>

        {/* Copper Rim & Atmospheric Lighting Layer (Keeps car brightly separated!) */}
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${lightingGlowCls}`} />
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${overlayCls}`} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#08090B] via-[#08090B]/55 to-transparent"
        />

        {/* Hero Foreground Content Grid: Left Copy (42%) | Right 3/4-Front PBR Car (58%) */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16 w-full">
          <div
            className={`grid gap-8 lg:gap-6 items-center ${
              isMobilePreview
                ? 'grid-cols-1'
                : isTabletPreview
                  ? 'grid-cols-1'
                  : 'grid-cols-1 lg:grid-cols-[43fr_57fr]'
            }`}
          >
            {/* LEFT SIDE: Typography & Copper Actions (Never overlaps car) */}
            <motion.div
              initial={prefersReducedMotion || isPreview ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: COPPER_EASE }}
              className="space-y-5 sm:space-y-6 min-w-0"
            >
              {cfg.eyebrowText.trim() && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#141210]/90 border border-[#6E3218] text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#A75A32]">
                  <Gauge className="w-3.5 h-3.5" />
                  <span>{cfg.eyebrowText}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <h1 className="text-4xl sm:text-5xl lg:text-[4rem] font-black tracking-tight text-[#F5F2EF] leading-[0.96]">
                  {renderTitleWithHighlight(cfg.mainTitle, cfg.highlightedTitle)}
                </h1>
                {cfg.supportingHeadline.trim() && (
                  <div className="text-sm sm:text-base font-black uppercase tracking-[0.22em] text-[#A75A32]">
                    {cfg.supportingHeadline}
                  </div>
                )}
                {cfg.description.trim() && (
                  <p className="text-base sm:text-lg text-[#A49B93] font-medium leading-relaxed max-w-md pt-1">
                    {cfg.description}
                  </p>
                )}
              </div>

              {/* Clean Game Metadata Strip */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-3 py-1.5 rounded-lg bg-[#141210]/95 border border-[#29221D] text-[#F5F2EF]">
                  {cfg.categoryLabel}
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-[#141210]/95 border border-[#6E3218]/80 text-[#A75A32]">
                  {cfg.playerModeLabel}
                </span>
                {cfg.controlsSummary.trim() && (
                  <span className="px-3 py-1.5 rounded-lg bg-[#141210]/95 border border-[#29221D] text-[#A49B93]">
                    {cfg.controlsSummary}
                  </span>
                )}
              </div>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={launchInlinePlayer}
                  className="w-full sm:w-auto h-12 px-7 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/75 text-[#F5F2EF] text-sm font-black tracking-wider inline-flex items-center justify-center gap-2.5 shadow-[0_5px_0_#321509,0_16px_32px_-8px_rgba(110,50,24,0.7)] active:translate-y-[2px] active:shadow-[0_2px_0_#321509] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                >
                  <Play className="w-4 h-4 fill-[#F5F2EF]" />
                  <span>{cfg.primaryCtaLabel}</span>
                </button>

                <a
                  href={cfg.secondaryCtaHref || '#game-info'}
                  className="w-full sm:w-auto h-12 px-6 rounded-xl bg-[#141210]/90 hover:bg-[#321509]/70 border border-[#29221D] hover:border-[#A75A32] text-[#F5F2EF] text-sm font-extrabold tracking-wider inline-flex items-center justify-center gap-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                >
                  <span>{cfg.secondaryCtaLabel}</span>
                  <ArrowRight className="w-4 h-4 text-[#A75A32]" />
                </a>
              </div>
            </motion.div>

            {/* RIGHT SIDE (~57% Visual Presence): Prominent 3/4-Front PBR Sports Car */}
            <div className="relative min-w-0 flex flex-col items-center justify-center">
              <div
                className={`relative w-full ${
                  isMobilePreview ? 'h-[240px]' : 'h-[280px] sm:h-[360px] lg:h-[440px]'
                } flex items-center justify-center`}
              >
                {/* Warm Copper Floor & Headlight Illumination Pool */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 bottom-5 h-16 rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(167,90,50,0.34)_0%,rgba(0,0,0,0.85)_58%,transparent_82%)] blur-xl"
                />

                {inspect3D && cfg.enableInteractive3DInspect && !isMobilePreview && !isPreview ? (
                  <div className="w-full h-full rounded-2xl border border-[#29221D] bg-[#08090B]/55 overflow-hidden shadow-[0_24px_50px_-20px_rgba(0,0,0,0.9)]">
                    <ApexCircuitCarViewer reducedMotion={prefersReducedMotion} />
                  </div>
                ) : (
                  <div
                    style={{
                      animation: animEnabled
                        ? 'pgApexIdleSuspend 4.8s ease-in-out infinite'
                        : undefined,
                    }}
                    className="relative w-full h-full flex items-center justify-center will-change-transform"
                  >
                    {/* Subtle Headlight Ground Spill Pulse */}
                    <div
                      aria-hidden="true"
                      style={{
                        animation: animEnabled
                          ? 'pgApexHeadlightPulse 3.6s ease-in-out infinite'
                          : undefined,
                      }}
                      className="pointer-events-none absolute right-[12%] bottom-[16%] w-[36%] h-[22%] rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(245,242,239,0.22)_0%,rgba(167,90,50,0.14)_50%,transparent_80%)] blur-lg"
                    />
                    <img
                      src={carImg}
                      alt="Apex Circuit 3D burnt-copper PBR sports car three-quarter front view"
                      loading="eager"
                      fetchPriority="high"
                      draggable={false}
                      style={{
                        objectPosition: `${cfg.carPositionX}% ${cfg.carPositionY}%`,
                      }}
                      className="relative z-10 w-full h-full max-w-[780px] object-contain drop-shadow-[0_26px_44px_rgba(0,0,0,0.92)] select-none"
                    />
                  </div>
                )}
              </div>

              {/* Explicit Drag-to-Orbit 3D Inspect Toggle (Desktop/Tablet only, zero cursor-follow) */}
              {cfg.enableInteractive3DInspect && !isMobilePreview && !isPreview && (
                <div className="mt-2 flex justify-end w-full pr-2">
                  <button
                    type="button"
                    onClick={() => setInspect3D((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                      inspect3D
                        ? 'bg-[#6E3218] border-[#A75A32] text-[#F5F2EF]'
                        : 'bg-[#141210]/90 border-[#29221D] hover:border-[#A75A32] text-[#A49B93] hover:text-[#F5F2EF]'
                    }`}
                  >
                    <Rotate3d className="w-3.5 h-3.5 text-[#A75A32]" />
                    <span>{inspect3D ? 'Exit 3D Drag Inspect' : 'Inspect 3D Car (Drag)'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          INLINE GAMEPLAY VIEWPORT (LAZY-INITIALIZED ON PLAY NOW)
         ===================================================================== */}
      {playing && !isPreview && (
        <section
          id="race-stage"
          ref={playerSectionRef}
          aria-label="Apex Circuit 3D Gameplay Viewport"
          className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-6"
        >
          <div className="rounded-2xl p-3 sm:p-5 bg-[#141210] border border-[#6E3218] shadow-[0_32px_72px_-20px_rgba(110,50,24,0.35)] space-y-4">
            <div className="flex items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#A75A32]">
                <span className="w-2 h-2 rounded-full bg-[#A75A32] animate-pulse" />
                <span>Live Track Session · Babylon.js Runtime</span>
              </div>
              <button
                type="button"
                onClick={() => setPlaying(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#100F0D] border border-[#29221D] hover:border-[#A75A32] text-xs font-bold text-[#A49B93] hover:text-[#F5F2EF] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Close Viewport
              </button>
            </div>

            <GamePlayerClient
              game={game}
              theme="dark-racing"
              onExit={() => setPlaying(false)}
            />
          </div>
        </section>
      )}

      {/* =====================================================================
          GAME INFORMATION, VERIFIED FEATURES & SPECIFICATIONS (#game-info)
         ===================================================================== */}
      <section
        id="game-info"
        className="py-14 sm:py-20 bg-[#100F0D] border-b border-[#29221D] scroll-mt-24"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div
            className={`grid gap-8 items-start ${
              isMobilePreview ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
            }`}
          >
            {/* Left: About the Game */}
            <div className={isMobilePreview ? 'space-y-4' : 'lg:col-span-7 space-y-4'}>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#141210] border border-[#6E3218] text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A75A32]">
                <Sliders className="w-3.5 h-3.5" />
                <span>ABOUT THE GAME</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#F5F2EF] tracking-tight">
                {cfg.aboutTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
                {cfg.aboutDescription}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                {['3 Car Classes', '5 Grand Prix Circuits', '10 Checkpoints / Lap'].map(
                  (fact) => (
                    <div
                      key={fact}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#141210] border border-[#29221D] text-xs font-bold text-[#F5F2EF]"
                    >
                      <Check className="w-3.5 h-3.5 text-[#A75A32] shrink-0" />
                      <span>{fact}</span>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Right: Game Specifications Panel */}
            <div
              className={`${
                isMobilePreview ? '' : 'lg:col-span-5'
              } rounded-2xl bg-[#141210] border border-[#29221D] p-5 sm:p-6 space-y-4 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)]`}
            >
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#A75A32]">
                <Box className="w-4 h-4" />
                <span>Game Specifications</span>
              </div>
              <dl className="divide-y divide-[#29221D]">
                {cfg.specifications.map((spec) => (
                  <div
                    key={spec.id}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-4 text-xs sm:text-sm"
                  >
                    <dt className="font-semibold text-[#A49B93]">{spec.label}</dt>
                    <dd className="font-bold text-[#F5F2EF] text-right">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* 4 Verified Feature Showcase Cards */}
          {enabledFeatures.length > 0 && (
            <div
              className={`grid gap-5 ${
                isMobilePreview
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {enabledFeatures.map((item) => (
                <article
                  key={item.id}
                  className={`group rounded-2xl bg-[#141210] border ${copperBorderAccent} overflow-hidden shadow-[0_16px_34px_-18px_rgba(0,0,0,0.9)] transition-all duration-300 flex flex-col`}
                >
                  <div className="relative aspect-video overflow-hidden bg-[#08090B]">
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#141210]/75 to-transparent"
                    />
                  </div>
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-2">
                    <div className="space-y-1.5">
                      <span className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#A75A32]">
                        {item.eyebrow}
                      </span>
                      <h3 className="text-base sm:text-lg font-black text-[#F5F2EF] leading-snug tracking-tight">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#A49B93] leading-relaxed line-clamp-3">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          GAMEPLAY PREVIEW / REAL IN-ENGINE MEDIA GALLERY (#gallery)
         ===================================================================== */}
      {enabledGallery.length > 0 && (
        <section
          id="gallery"
          className="py-14 sm:py-20 bg-[#08090B] border-b border-[#29221D] scroll-mt-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-7">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A75A32]">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>IN-ENGINE GAMEPLAY MEDIA</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#F5F2EF] tracking-tight">
                  Gameplay &amp; Circuit Preview
                </h2>
              </div>
              <span className="text-xs font-semibold text-[#A49B93]">
                Captured directly from the Babylon.js racing engine
              </span>
            </div>

            <div
              className={`grid gap-5 ${
                isMobilePreview
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {enabledGallery.map((shot) => (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => !isPreview && setLightboxImage(shot)}
                  className={`group text-left rounded-2xl bg-[#141210] border ${copperBorderAccent} overflow-hidden shadow-[0_18px_38px_-18px_rgba(0,0,0,0.9)] transition-all duration-300 cursor-pointer`}
                >
                  <div className="relative aspect-video overflow-hidden bg-[#08090B]">
                    <img
                      src={shot.image}
                      alt={shot.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <div className="text-sm font-black text-[#F5F2EF] group-hover:text-[#A75A32] transition-colors">
                      {shot.title}
                    </div>
                    <p className="text-xs text-[#A49B93] line-clamp-1">{shot.caption}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full rounded-2xl bg-[#141210] border border-[#6E3218] overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#29221D]">
              <div>
                <h3 className="text-sm font-black text-[#F5F2EF]">{lightboxImage.title}</h3>
                <p className="text-xs text-[#A49B93]">{lightboxImage.caption}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1.5 rounded-lg bg-[#100F0D] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video bg-[#08090B]">
              <img
                src={lightboxImage.image}
                alt={lightboxImage.title}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          COCKPIT CONTROLS SECTION (#controls)
         ===================================================================== */}
      <section
        id="controls"
        className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 scroll-mt-24"
      >
        <div
          className={`grid gap-8 items-stretch ${
            isMobilePreview ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
          }`}
        >
          <div
            className={`${
              isMobilePreview ? '' : 'lg:col-span-7'
            } rounded-2xl bg-[#141210] border border-[#29221D] p-6 sm:p-8 space-y-6`}
          >
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A75A32]">
                <Keyboard className="w-3.5 h-3.5" />
                <span>KEYBOARD MAPPING</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#F5F2EF] tracking-tight">
                Cockpit Controls
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {cfg.controls.map((ctrl) => (
                <div
                  key={ctrl.action}
                  className="rounded-xl bg-[#08090B] border border-[#29221D] p-4 flex flex-col justify-between gap-3"
                >
                  <span className="text-sm font-bold text-[#F5F2EF]">{ctrl.action}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {ctrl.keys.map((keyLabel) => (
                      <kbd
                        key={keyLabel}
                        className="min-w-[40px] h-10 px-3 inline-flex items-center justify-center rounded-lg bg-[linear-gradient(180deg,#1F1B18_0%,#141210_100%)] border border-[#6E3218]/75 text-xs font-mono font-extrabold text-[#F5F2EF] shadow-[0_4px_0_#321509,inset_0_1px_0_rgba(167,90,50,0.35)] active:translate-y-[2px] active:shadow-[0_2px_0_#321509] transition-all select-none"
                      >
                        {formatKeyLabel(keyLabel)}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mobile Touch Cockpit Schematic */}
          <div
            className={`${
              isMobilePreview ? '' : 'lg:col-span-5'
            } rounded-2xl bg-[#141210] border border-[#29221D] p-6 sm:p-8 flex flex-col justify-between gap-6`}
          >
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A75A32]">
                <Smartphone className="w-3.5 h-3.5" />
                <span>TOUCH COCKPIT</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-[#F5F2EF] tracking-tight">
                Mobile &amp; Tablet Ready
              </h3>
              <p className="text-xs sm:text-sm text-[#A49B93] leading-relaxed">
                On touch devices, dedicated steering pads and pedal buttons appear automatically over the live canvas.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="rounded-xl bg-[#08090B] border border-[#29221D] p-4 space-y-4"
            >
              <div className="flex items-center justify-between text-[10px] font-mono text-[#A49B93]">
                <span>TOUCH HUD OVERLAY</span>
                <span className="text-[#A75A32]">AUTO-DETECTED</span>
              </div>
              <div className="flex items-end justify-between gap-4 pt-3">
                <div className="flex gap-2">
                  <span className="w-12 h-12 rounded-xl bg-[#141210] border border-[#29221D] text-[#F5F2EF] font-bold flex items-center justify-center shadow-[0_4px_0_#000000]">
                    ◀
                  </span>
                  <span className="w-12 h-12 rounded-xl bg-[#141210] border border-[#29221D] text-[#F5F2EF] font-bold flex items-center justify-center shadow-[0_4px_0_#000000]">
                    ▶
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="w-14 h-12 rounded-xl bg-[#141210] border border-[#29221D] text-[#A49B93] text-[10px] font-extrabold flex items-center justify-center shadow-[0_4px_0_#000000]">
                    BRAKE
                  </span>
                  <span className="w-14 h-12 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] border border-[#A75A32]/75 text-[#F5F2EF] text-[10px] font-extrabold flex items-center justify-center shadow-[0_4px_0_#321509]">
                    GAS
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          MORE GAMES TO EXPLORE (#more-games)
         ===================================================================== */}
      {relatedGames.length > 0 && (
        <section
          id="more-games"
          className="border-t border-[#29221D] bg-[#100F0D] py-14 sm:py-20 scroll-mt-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A75A32]">
                  NEXT ON THE GRID
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#F5F2EF] tracking-tight">
                  More Games to Explore
                </h2>
              </div>
              {!isPreview && (
                <Link
                  href="/games"
                  className="text-xs font-extrabold text-[#A75A32] hover:text-[#F5F2EF] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>All Games</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            <div
              className={`grid gap-5 ${
                isMobilePreview
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {relatedGames.map((item) => {
                const cardInner = (
                  <>
                    <div className="relative aspect-[16/10] bg-[#08090B] overflow-hidden">
                      <GameThumbnailImage
                        src={item.thumbnail}
                        slug={item.slug}
                        title={item.title}
                        primaryCategory={item.primaryCategory}
                        gameType={item.gameType}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-4 space-y-1.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#A75A32] capitalize">
                        {item.primaryCategory.replace('-', ' ')} · {item.gameType.toUpperCase()}
                      </div>
                      <h3 className="font-extrabold text-base text-[#F5F2EF] group-hover:text-[#A75A32] truncate transition-colors">
                        {item.title}
                      </h3>
                    </div>
                  </>
                );

                return isPreview ? (
                  <div
                    key={item.id}
                    className="group rounded-2xl bg-[#141210] border border-[#29221D] overflow-hidden flex flex-col justify-between"
                  >
                    {cardInner}
                  </div>
                ) : (
                  <Link
                    key={item.id}
                    href={`/games/${item.slug}`}
                    className="group rounded-2xl bg-[#141210] border border-[#29221D] hover:border-[#A75A32] overflow-hidden shadow-[0_18px_36px_-20px_rgba(0,0,0,0.9)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                  >
                    {cardInner}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
