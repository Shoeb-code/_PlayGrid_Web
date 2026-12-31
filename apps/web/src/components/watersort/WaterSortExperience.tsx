'use client';

import type { GameRegistryEntry } from '@playgrid/shared-types';
import {
  Droplets,
  FlaskConical,
  Heart,
  Keyboard,
  Play,
  Sparkles,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useRef, useState } from 'react';
import { GamePlayerClient } from '@/components/GamePlayerClient';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';
import {
  WaterSortHeroViewer,
  WaterSortLevelSelector3D,
} from './WaterSortShowcaseWidgets';

export function WaterSortExperience({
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
  const [autoStartLevel, setAutoStartLevel] = useState(false);
  const [launchCount, setLaunchCount] = useState(0);
  const [favorited, setFavorited] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);

  const launchLevel = (level: number, autoStart: boolean) => {
    setSelectedLevel(level);
    setAutoStartLevel(autoStart);
    setLaunchCount((c) => c + 1);
    setIsPlaying(true);
    setTimeout(() => {
      playerRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }, 60);
  };

  const handlePlayNow = () => {
    launchLevel(selectedLevel, false);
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
      {/* HERO: Live 3D Pouring Laboratory + Swiss Editorial Panel */}
      <section className="relative border-b border-[#29221D] bg-[radial-gradient(ellipse_at_top_left,rgba(110,50,24,0.16),transparent_58%)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7"
          >
            <WaterSortHeroViewer />
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.06 }}
            className="lg:col-span-5 flex flex-col gap-5"
          >
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#C4774A]">
                <FlaskConical className="w-3.5 h-3.5" />
                3D Liquid Puzzle
              </div>

              <h1 className="mt-2.5 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#F5F2EF] leading-[1.06]">
                Water Sort Puzzle 3D
              </h1>

              <p className="mt-2 text-base font-semibold text-[#D99A6A]">
                Sort the colors. Master the flow.
              </p>

              <p className="mt-3 text-sm leading-relaxed text-[#A49B93]">
                Pour translucent jewel fluids between optical borosilicate vessels until every bottle settles cleanly into a single pure tone.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#D6CFC9]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#29221D] bg-[#11100F] px-3 py-1.5">
                <Droplets className="w-3.5 h-3.5 text-[#C4774A]" />
                120 Solver-Verified Stages
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#29221D] bg-[#11100F] px-3 py-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D99A6A]" />
                4 Difficulty Tiers
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handlePlayNow}
                className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-[#A75A32] to-[#6E3218] hover:from-[#B8693E] hover:to-[#7C391C] active:translate-y-0.5 text-[#FFF7F0] font-black text-sm tracking-wide px-7 py-3.5 border border-[#D99A6A]/35 shadow-[0_14px_30px_-8px_rgba(110,50,24,0.75),inset_0_1px_0_rgba(255,232,212,0.28)] transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {isPlaying ? 'Resume 3D Lab' : selectedLevel > 1 ? `Play Level ${selectedLevel}` : 'Play Now'}
              </button>

              <button
                type="button"
                onClick={handleToggleFavorite}
                disabled={favLoading}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3.5 text-sm font-bold transition-colors cursor-pointer ${
                  favorited
                    ? 'border-[#C4774A] bg-[#6E3218]/30 text-[#FFF7F0]'
                    : 'border-[#29221D] bg-[#11100F] text-[#D6CFC9] hover:border-[#8B4729] hover:bg-[#171411]'
                }`}
              >
                <Heart className={`w-4 h-4 ${favorited ? 'fill-[#C4774A] text-[#C4774A]' : ''}`} />
                {favorited ? 'Saved' : 'Save'}
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* INTERACTIVE 3D LEVEL SELECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12 border-b border-[#29221D]/70">
        <WaterSortLevelSelector3D
          selectedLevel={selectedLevel}
          onSelectLevel={(lv) => setSelectedLevel(lv)}
          onPlayLevel={(lv) => launchLevel(lv, true)}
        />
      </section>

      {/* LIVE 3D GAMEPLAY CANVAS */}
      {isPlaying && (
        <section ref={playerRef} className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-6">
          <div className="rounded-3xl border border-[#A75A32]/40 bg-[#08090B] overflow-hidden shadow-[0_32px_90px_-24px_rgba(110,50,24,0.42)]">
            <GamePlayerClient
              key={`ws-${launchCount}-${selectedLevel}-${autoStartLevel}`}
              game={game}
              initialWaterSortLevel={selectedLevel}
              autoStartWaterSort={autoStartLevel}
              onExit={() => setIsPlaying(false)}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#29221D] bg-[#11100F] px-4 py-2.5 text-xs text-[#A49B93]">
            <span className="inline-flex items-center gap-2">
              <Keyboard className="w-3.5 h-3.5 text-[#C4774A]" />
              Tap any bottle to select, tap destination to pour &nbsp;·&nbsp;{' '}
              <strong className="text-[#F5F2EF]">Z / U</strong> Undo &nbsp;·&nbsp;{' '}
              <strong className="text-[#F5F2EF]">H</strong> Hint &nbsp;·&nbsp;{' '}
              <strong className="text-[#F5F2EF]">R</strong> Restart &nbsp;·&nbsp;{' '}
              <strong className="text-[#F5F2EF]">Esc</strong> Pause
            </span>
          </div>
        </section>
      )}

      {/* MORE GAMES */}
      {similar.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-16 space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C4774A]">
                Continue Exploring
              </p>
              <h2 className="mt-1 text-xl sm:text-2xl font-black text-[#F5F2EF]">
                More Games on PlayGrid
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {similar.slice(0, 4).map((item) => (
              <Link
                key={item.id}
                href={`/games/${item.slug}`}
                className="group rounded-2xl border border-[#29221D] bg-[#11100F] overflow-hidden hover:border-[#A75A32]/65 transition-all hover:-translate-y-0.5"
              >
                <div className="aspect-[16/10] bg-[#08090B] overflow-hidden border-b border-[#29221D]">
                  <GameThumbnailImage
                    src={item.thumbnail}
                    slug={item.slug}
                    title={item.title}
                    primaryCategory={item.primaryCategory}
                    gameType={item.gameType}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-3.5">
                  <div className="text-sm font-extrabold text-[#F5F2EF] truncate">{item.title}</div>
                  <div className="text-[11px] text-[#A49B93] capitalize mt-0.5">{item.primaryCategory}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
