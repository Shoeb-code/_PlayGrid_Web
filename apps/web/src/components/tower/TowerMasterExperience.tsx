'use client';

import { loadPersistedStats } from '@playgrid/game-tower-master';
import type { GameRegistryEntry } from '@playgrid/shared-types';
import {
  ArrowLeft,
  Flame,
  Heart,
  Keyboard,
  Layers,
  Play,
  Rotate3d,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { GamePlayerClient } from '@/components/GamePlayerClient';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const TowerHeroViewer = dynamic(
  () => import('./TowerShowcaseWidgets').then((m) => m.TowerHeroViewer),
  { ssr: false }
);
const TowerGameplayPreview = dynamic(
  () => import('./TowerShowcaseWidgets').then((m) => m.TowerGameplayPreview),
  { ssr: false }
);
const TowerLevelSelector3D = dynamic(
  () => import('./TowerShowcaseWidgets').then((m) => m.TowerLevelSelector3D),
  { ssr: false }
);

export function TowerMasterExperience({
  game,
  similar,
}: {
  game: GameRegistryEntry;
  similar: GameRegistryEntry[];
}) {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const prefersReducedMotion = useReducedMotion() ?? false;

  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [highestLevel, setHighestLevel] = useState(1);
  const [autoStart, setAutoStart] = useState(false);
  const [launchSeq, setLaunchSeq] = useState(0);
  const [favorited, setFavorited] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stats = loadPersistedStats();
    setHighestLevel(Math.max(1, stats.highestLevel));
  }, [isPlaying]);

  const launchGame = (level = selectedLevel, immediatePlay = true) => {
    setSelectedLevel(level);
    setAutoStart(immediatePlay);
    setLaunchSeq((n) => n + 1);
    setIsPlaying(true);
    setTimeout(() => {
      playerRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }, 60);
  };

  const handleToggleFavorite = async () => {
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
      setFavorited((f) => !f);
    } catch {
      // Ignore transient error
    } finally {
      setFavLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08090B] text-[#F5F2EF]">
      {/* SUB-NAV BAR */}
      <div className="border-b border-[#29221D] bg-[#11100F]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between text-xs">
          <Link
            href="/games"
            className="inline-flex items-center gap-2 font-semibold text-[#A49B94] hover:text-[#F5F2EF] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#A75A32]" />
            Back to Games
          </Link>
          <span className="font-extrabold tracking-[0.18em] text-[#D99A6A] uppercase">
            TOWER MASTER 3D
          </span>
        </div>
      </div>

      {/* HERO SECTION: CINEMATIC 3D TOWER + MINIMAL EDITORIAL DETAILS */}
      <section className="relative border-b border-[#29221D] overflow-hidden bg-[radial-gradient(ellipse_at_30%_45%,rgba(110,50,24,0.2)_0%,rgba(17,16,15,0.45)_54%,#08090B_88%)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left: Interactive 3D Hero Tower */}
          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-7"
          >
            <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#29221D] bg-[#11100F] shadow-[0_32px_80px_-24px_rgba(0,0,0,0.95)]">
              <TowerHeroViewer reducedMotion={prefersReducedMotion} />
              <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#08090B]/80 border border-[#29221D] text-[11px] font-semibold text-[#A49B94]">
                <Rotate3d className="w-3.5 h-3.5 text-[#C4774A]" />
                Drag to inspect 3D Tower
              </div>
              <div className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#08090B]/80 border border-[#29221D] text-[10px] font-mono text-[#D99A6A] uppercase tracking-wider">
                Three.js PBR Studio
              </div>
            </div>
          </motion.div>

          {/* Right: Minimal Title, Subtitle, Feature Pills & Copper CTAs */}
          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.06 }}
            className="lg:col-span-5 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#421E12]/60 border border-[#A75A32]/45 text-[11px] font-extrabold tracking-[0.16em] text-[#D99A6A] uppercase">
              3D PRECISION STACKER
            </div>

            <div className="space-y-3">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#F5F2EF] leading-[1.03]">
                TOWER <span className="text-[#C4774A]">MASTER</span> 3D
              </h1>
              <p className="text-base sm:text-lg font-medium text-[#A49B94] leading-snug">
                Build higher. Balance smarter. Master every block.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171411] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]">
                <Layers className="w-3.5 h-3.5 text-[#C4774A]" /> Real Overlap Slicing
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171411] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]">
                <Flame className="w-3.5 h-3.5 text-[#C4774A]" /> Combo Width Recovery
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171411] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]">
                <Sparkles className="w-3.5 h-3.5 text-[#C4774A]" /> Beveled PBR Blocks
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={() => launchGame(selectedLevel, true)}
                className="flex-1 inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-b from-[#A75A32] to-[#6E3218] hover:from-[#C4774A] hover:to-[#8B4525] border border-[#D99A6A]/45 text-[#F5F2EF] font-black text-sm uppercase tracking-wider shadow-[0_14px_32px_-10px_rgba(110,50,24,0.85)] active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-[#F5F2EF]" />
                Play Now
              </button>

              <button
                type="button"
                onClick={() => void handleToggleFavorite()}
                disabled={favLoading}
                className={`inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border font-bold text-sm transition-colors cursor-pointer ${
                  favorited
                    ? 'bg-[#421E12]/60 border-[#A75A32] text-[#F5F2EF]'
                    : 'bg-[#171411] border-[#29221D] text-[#A49B94] hover:border-[#A75A32] hover:text-[#F5F2EF]'
                }`}
              >
                <Heart className={`w-4 h-4 ${favorited ? 'fill-[#C4774A] text-[#C4774A]' : ''}`} />
                {favorited ? 'Saved' : 'Save'}
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* INTERACTIVE 3D LEVEL SELECTION SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A75A32]">
              SELECT ALTITUDE STAGE
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#F5F2EF] mt-1">
              3D Architectural Levels
            </h2>
          </div>
          <span className="text-xs font-mono text-[#A49B94]">
            Unlocked up to Level {highestLevel}
          </span>
        </div>

        <TowerLevelSelector3D
          selectedLevel={selectedLevel}
          highestUnlockedLevel={highestLevel}
          onSelectLevel={(lvl) => setSelectedLevel(lvl)}
          onPlayLevel={(lvl) => launchGame(lvl, true)}
        />
      </section>

      {/* DEDICATED GAMEPLAY PREVIEW / LIVE ENGINE VIEWPORT */}
      <section ref={playerRef} className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        <div className="rounded-2xl border border-[#29221D] bg-[#171411] overflow-hidden shadow-[0_28px_70px_-24px_rgba(0,0,0,0.92)]">
          <div className="px-5 py-3.5 border-b border-[#29221D] flex items-center justify-between bg-[#11100F]">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#A75A32]" />
              <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#F5F2EF]">
                {isPlaying
                  ? `Tower Master 3D · Live Session (Level ${selectedLevel})`
                  : 'Gameplay Preview · Beveled Stacking Engine'}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#A49B94]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#A75A32]" /> WebGL PBR &middot; 60 FPS
            </span>
          </div>

          {isPlaying ? (
            <div className="p-3 sm:p-5 bg-[#08090B]">
              <GamePlayerClient
                key={launchSeq}
                game={game}
                initialTowerLevel={selectedLevel}
                autoStartTower={autoStart}
              />
            </div>
          ) : (
            <div className="relative aspect-[16/9] sm:aspect-[21/9] bg-[#0E1015] overflow-hidden">
              <TowerGameplayPreview reducedMotion={prefersReducedMotion} />

              <div className="pointer-events-none absolute top-4 left-4 inline-flex items-center gap-2 rounded-lg bg-[#08090B]/80 border border-[#29221D] px-3 py-1.5 text-[11px] font-mono text-[#F5F2EF]">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                HEIGHT: 6F &middot; ACTIVE BLOCK ALIGNING
              </div>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#08090B]/95 via-[#08090B]/55 to-transparent flex items-end justify-between p-5">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#D99A6A]">
                    Level 0{Math.min(5, selectedLevel)} Ready
                  </div>
                  <div className="text-sm font-bold text-[#F5F2EF]">
                    Click Play to take control of the moving block
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => launchGame(selectedLevel, true)}
                  className="pointer-events-auto inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-[#A75A32] to-[#6E3218] hover:from-[#C4774A] hover:to-[#8B4525] border border-[#D99A6A]/45 px-6 py-3 text-xs font-black uppercase tracking-wider text-[#F5F2EF] shadow-xl cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" /> Play Level {selectedLevel}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* MINIMAL CONTROLS STRIP */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        <div className="rounded-2xl border border-[#29221D] bg-[#11100F] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#D99A6A]">
            <Keyboard className="w-4 h-4 text-[#A75A32]" /> Controls
          </div>
          <div className="flex flex-wrap gap-3">
            {game.controls.map((c) => (
              <div
                key={c.action}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#171411] border border-[#29221D]"
              >
                <span className="text-xs font-semibold text-[#F5F2EF]">{c.action}</span>
                <div className="flex gap-1">
                  {c.keys.map((k) => (
                    <kbd
                      key={k}
                      className="px-2 py-0.5 rounded bg-[#08090B] border border-[#29221D] text-[10px] font-mono text-[#D99A6A]"
                    >
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SIMILAR GAMES */}
      {similar.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-5">
          <h2 className="text-xl font-black text-[#F5F2EF]">More Games on PlayGrid</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {similar.slice(0, 4).map((item) => (
              <Link
                key={item.id}
                href={`/games/${item.slug}`}
                className="rounded-2xl border border-[#29221D] bg-[#171411] overflow-hidden hover:border-[#A75A32] transition-colors"
              >
                <div className="aspect-[16/10] bg-[#11100F] overflow-hidden">
                  <GameThumbnailImage
                    src={item.thumbnail}
                    slug={item.slug}
                    title={item.title}
                    primaryCategory={item.primaryCategory}
                    gameType={item.gameType}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3.5">
                  <div className="text-sm font-extrabold text-[#F5F2EF] truncate">{item.title}</div>
                  <div className="text-[11px] text-[#A49B94] capitalize mt-0.5">{item.primaryCategory}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
