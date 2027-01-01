'use client';

import type { GameRegistryEntry } from '@playgrid/shared-types';
import { ChevronLeft, ChevronRight, Heart, Play, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { GamePlayerClient } from '@/components/GamePlayerClient';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const WORLDS = [
  { num: '01', name: 'Copper Foundry', range: 'LV 1–5', image: '/images/games/mathbot-rush-3d/worlds/world-01-copper-foundry.webp' },
  { num: '02', name: 'Obsidian Rails', range: 'LV 6–10', image: '/images/games/mathbot-rush-3d/worlds/world-02-obsidian-rails.webp' },
  { num: '03', name: 'Forge Matrix', range: 'LV 11–15', image: '/images/games/mathbot-rush-3d/worlds/world-03-forge-matrix.webp' },
  { num: '04', name: 'Bronze Citadel', range: 'LV 16–20', image: '/images/games/mathbot-rush-3d/worlds/world-04-bronze-citadel.webp' },
  { num: '05', name: 'Orbital Crucible', range: 'LV 21–25', image: '/images/games/mathbot-rush-3d/worlds/world-05-orbital-crucible.webp' },
  { num: '06', name: 'Apex Sanctum', range: 'LV 26–30', image: '/images/games/mathbot-rush-3d/worlds/world-06-apex-sanctum.webp' },
];

const MODES = [
  { id: 'adventure', title: 'Adventure', tag: '30 Stages · 6 Worlds' },
  { id: 'quick_math', title: 'Quick Math', tag: '60s Arcade Sprint' },
  { id: 'time_attack', title: 'Time Attack', tag: '+3s Combo Rush' },
  { id: 'practice', title: 'Practice', tag: '11 Topics · Untimed' },
] as const;

type ModeId = (typeof MODES)[number]['id'];

/** Custom sculpted 3D metallic-copper SVG icons. */
function Icon3D({
  kind,
  size = 36,
}: {
  kind: 'adventure' | 'quick_math' | 'time_attack' | 'practice' | 'worlds' | 'stages' | 'topics' | 'modes' | 'star' | 'robot';
  size?: number;
}) {
  if (kind === 'adventure') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id="mbC1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E0A57C" />
            <stop offset="55%" stopColor="#A75A32" />
            <stop offset="100%" stopColor="#51230F" />
          </linearGradient>
        </defs>
        <path d="M12 37 V14 C12 9 17 6 24 6 C31 6 36 9 36 14 V37" fill="none" stroke="url(#mbC1)" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M17 37 V17 C17 13.5 20 11.5 24 11.5 C28 11.5 31 13.5 31 17 V37" fill="rgba(167,90,50,0.2)" stroke="#A75A32" strokeWidth="1.5" />
        <rect x="8" y="36" width="32" height="5" rx="2.5" fill="url(#mbC1)" />
      </svg>
    );
  }
  if (kind === 'quick_math') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id="mbC2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E0A57C" />
            <stop offset="60%" stopColor="#8B4525" />
            <stop offset="100%" stopColor="#321509" />
          </linearGradient>
        </defs>
        <polygon points="27,5 12,26 23,26 20,43 36,21 25,21" fill="url(#mbC2)" stroke="#E0A57C" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'time_attack') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id="mbC3" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E0A57C" />
            <stop offset="100%" stopColor="#51230F" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="26" r="15" fill="#141210" stroke="url(#mbC3)" strokeWidth="4" />
        <rect x="20" y="6" width="8" height="4" rx="1.5" fill="#A75A32" />
        <path d="M24 18 V26 L30 30" fill="none" stroke="#F5F2EF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'practice') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id="mbC4" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E0A57C" />
            <stop offset="100%" stopColor="#51230F" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="16" fill="#141210" stroke="url(#mbC4)" strokeWidth="3.5" />
        <circle cx="24" cy="24" r="9" fill="none" stroke="#A75A32" strokeWidth="2.5" />
        <circle cx="24" cy="24" r="4" fill="#E0A57C" />
      </svg>
    );
  }
  if (kind === 'robot') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
        <line x1="24" y1="5" x2="24" y2="12" stroke="#A75A32" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="24" cy="5" r="2.5" fill="#E0A57C" />
        <rect x="11" y="12" width="26" height="19" rx="6" fill="#1A1613" stroke="#A75A32" strokeWidth="2.2" />
        <rect x="15" y="17" width="18" height="7" rx="3" fill="#08090B" />
        <circle cx="20" cy="20.5" r="2" fill="#E0A57C" />
        <circle cx="28" cy="20.5" r="2" fill="#E0A57C" />
        <rect x="14" y="33" width="20" height="9" rx="4" fill="#6E3218" stroke="#A75A32" strokeWidth="1.5" />
      </svg>
    );
  }
  if (kind === 'worlds') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="#321509" stroke="#A75A32" strokeWidth="1.8" />
        <ellipse cx="12" cy="12" rx="9" ry="3.5" fill="none" stroke="#D69468" strokeWidth="1.4" />
        <line x1="12" y1="3" x2="12" y2="21" stroke="#A75A32" strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === 'stages') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <polygon points="12,3 21,8 12,13 3,8" fill="#A75A32" />
        <polygon points="3,12 12,17 21,12 21,15 12,20 3,15" fill="#6E3218" />
      </svg>
    );
  }
  if (kind === 'topics') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" fill="#A75A32" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" fill="#6E3218" stroke="#A75A32" strokeWidth="1" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" fill="#6E3218" stroke="#A75A32" strokeWidth="1" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" fill="#D69468" />
      </svg>
    );
  }
  if (kind === 'modes') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <rect x="3" y="6" width="18" height="12" rx="5" fill="#321509" stroke="#A75A32" strokeWidth="1.6" />
        <path d="M8 10 V14 M6 12 H10" stroke="#F5F2EF" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="15.5" cy="11" r="1.2" fill="#D69468" />
        <circle cx="17.5" cy="13" r="1.2" fill="#A75A32" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <polygon
        points="12,2.5 14.9,8.5 21.5,9.4 16.7,14 17.9,20.5 12,17.4 6.1,20.5 7.3,14 2.5,9.4 9.1,8.5"
        fill="#A75A32"
        stroke="#D69468"
        strokeWidth="1"
      />
    </svg>
  );
}

export function MathBotRushExperience({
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
  const [selectedMode, setSelectedMode] = useState<ModeId>('adventure');
  const [selectedWorldIdx, setSelectedWorldIdx] = useState(0);
  const [favorited, setFavorited] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const [promoShot, setPromoShot] = useState<string | null>(null);
  const [promoReady, setPromoReady] = useState(false);

  const promoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldStripRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const shot = new URLSearchParams(window.location.search).get('promoShot');
    if (shot) setPromoShot(shot);
  }, []);

  useEffect(() => {
    if (!promoShot || !promoCanvasRef.current) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      const mod = await import('@playgrid/game-mathbot-rush');
      const arg = promoShot === 'hero' ? 'hero' : (Number(promoShot) as 1 | 2 | 3 | 4 | 5 | 6);
      const dispose = await mod.renderPromoThumbnail(promoCanvasRef.current!, arg);
      if (cancelled) dispose();
      else {
        cleanup = dispose;
        setPromoReady(true);
      }
    })();
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [promoShot]);

  if (promoShot) {
    return (
      <div className="fixed inset-0 z-[9999] bg-[#08090B] flex items-center justify-center">
        <canvas
          ref={promoCanvasRef}
          width={promoShot === 'hero' ? 1920 : 1200}
          height={promoShot === 'hero' ? 1080 : 675}
          data-promo-ready={promoReady ? '1' : '0'}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const handlePlayNow = () => {
    setIsPlaying(true);
    setTimeout(() => {
      playerRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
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

  const scrollWorlds = (dir: -1 | 1) => {
    const next = Math.max(0, Math.min(WORLDS.length - 1, selectedWorldIdx + dir));
    setSelectedWorldIdx(next);
    if (worldStripRef.current) {
      worldStripRef.current.scrollBy({ left: dir * 310, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#08090B] text-[#F5F2EF]">
      {/* 1. HERO: STATIC 3D THUMBNAIL + COMPACT INTRODUCTION */}
      <section className="relative border-b border-[#29221D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-11 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7"
          >
            <div className="group relative aspect-video rounded-3xl overflow-hidden border border-[#29221D] hover:border-[#A75A32]/65 bg-[#100F0D] shadow-[0_28px_72px_-18px_rgba(110,50,24,0.58)] transition-colors duration-300">
              <GameThumbnailImage
                src="/images/games/mathbot-rush-3d/hero-thumbnail.webp"
                slug={game.slug}
                title={game.title}
                primaryCategory={game.primaryCategory}
                gameType={game.gameType}
                alt={game.title}
                loading="eager"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B]/55 via-transparent to-transparent" />
            </div>
          </motion.div>

          {/* Right-Side Hero Content */}
          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.06 }}
            className="lg:col-span-5 rounded-3xl border border-[#29221D] bg-gradient-to-b from-[#171411] to-[#141210] p-6 sm:p-7 space-y-5 shadow-[0_24px_56px_-20px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#6E3218]/25 border border-[#A75A32]/40 text-[10px] font-extrabold tracking-[0.14em] text-[#A75A32] uppercase">
                Beginner &rarr; Expert
              </span>
              <span className="text-[11px] font-semibold italic text-[#A49B93]">Think fast. Run faster.</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F5F2EF] leading-none">
                MATHBOT RUSH 3D
              </h1>
              <p className="text-sm text-[#A49B93] leading-relaxed">
                Race through futuristic worlds, solve challenging mathematical puzzles, collect rewards, and unlock new
                arenas. Every correct answer takes you further.
              </p>
            </div>

            {/* Compact 3D-Icon Statistics */}
            <div className="grid grid-cols-5 gap-2">
              {[
                { icon: 'stages' as const, val: '30', lbl: 'Stages' },
                { icon: 'worlds' as const, val: '6', lbl: 'Worlds' },
                { icon: 'topics' as const, val: '11', lbl: 'Topics' },
                { icon: 'modes' as const, val: '4', lbl: 'Modes' },
                { icon: 'star' as const, val: game.rating.toFixed(1), lbl: 'Rating' },
              ].map((s) => (
                <div
                  key={s.lbl}
                  className="rounded-xl bg-[#100F0D] border border-[#29221D] py-2.5 px-1.5 flex flex-col items-center gap-1 text-center shadow-[inset_0_1px_0_rgba(245,242,239,0.04)]"
                >
                  <Icon3D kind={s.icon} size={17} />
                  <span className="text-xs font-black text-[#F5F2EF] leading-none mt-0.5">{s.val}</span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#A49B93]">{s.lbl}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handlePlayNow}
                className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-gradient-to-b from-[#8B4525] via-[#6E3218] to-[#51230F] hover:from-[#A75A32] hover:to-[#6E3218] active:translate-y-0.5 text-[#F5F2EF] font-black text-sm uppercase tracking-widest border border-[#A75A32]/65 shadow-[0_5px_0_#321509,0_16px_32px_-8px_rgba(110,50,24,0.7)] transition-all"
              >
                <Play className="w-4 h-4 fill-[#F5F2EF]" /> Play Now
              </button>

              <button
                type="button"
                onClick={handleToggleFavorite}
                disabled={favLoading}
                aria-label="Favorite"
                className={`h-[54px] px-4 rounded-xl border inline-flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-wider transition-all shadow-[0_4px_0_#0A0908] active:translate-y-0.5 ${
                  favorited
                    ? 'bg-[#6E3218]/35 border-[#A75A32] text-[#A75A32]'
                    : 'bg-[#100F0D] border-[#29221D] hover:border-[#A75A32]/60 text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                <Heart className={`w-4 h-4 ${favorited ? 'fill-[#A75A32]' : ''}`} />
                <span className="hidden sm:inline">{favorited ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. PREMIUM 3D GAME LAUNCH STAGE */}
      <section ref={playerRef} className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-4">
        <div className="rounded-3xl border border-[#A75A32]/35 bg-[#141210] overflow-hidden shadow-[0_24px_64px_-22px_rgba(110,50,24,0.45)]">
          <div className="px-5 py-3 border-b border-[#29221D] flex items-center justify-between bg-[#100F0D]">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#A75A32]" />
              <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F5F2EF]">
                MathBot Rush 3D &middot; Babylon.js Engine
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#A75A32] uppercase">
              <ShieldCheck className="w-3.5 h-3.5" /> WebGL 2 Ready
            </span>
          </div>

          {isPlaying ? (
            <div className="p-2 sm:p-4 bg-[#08090B]">
              <GamePlayerClient game={game} />
            </div>
          ) : (
            <div className="relative overflow-hidden py-9 px-6 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-6 bg-[radial-gradient(circle_at_22%_50%,rgba(167,90,50,0.22),#100F0D_62%,#08090B_100%)]">
              {/* Subtle ambient copper particles */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <span className="absolute left-[18%] top-[24%] w-1.5 h-1.5 rounded-full bg-[#A75A32]/60 animate-pulse" />
                <span className="absolute left-[42%] top-[72%] w-1 h-1 rounded-full bg-[#D69468]/50 animate-pulse" />
                <span className="absolute left-[68%] top-[28%] w-1.5 h-1.5 rounded-full bg-[#A75A32]/45 animate-pulse" />
              </div>

              <div className="relative flex items-center gap-5">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-[#1D1814] to-[#0D0B0A] border border-[#A75A32]/50 flex items-center justify-center shadow-[0_6px_0_#08090B,0_16px_30px_rgba(110,50,24,0.45)]">
                  <Icon3D kind="robot" size={40} />
                </div>
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold tracking-[0.18em] text-[#A75A32] uppercase">
                    Arena Standing By
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-[#F5F2EF]">Launch MathBot Rush 3D</div>
                  <div className="text-xs text-[#A49B93]">Selected: {WORLDS[selectedWorldIdx]?.name}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handlePlayNow}
                className="relative inline-flex items-center gap-2.5 px-8 py-4 rounded-xl bg-gradient-to-b from-[#8B4525] via-[#6E3218] to-[#51230F] hover:from-[#A75A32] hover:to-[#6E3218] active:translate-y-0.5 text-[#F5F2EF] font-black text-sm uppercase tracking-widest border border-[#A75A32]/65 shadow-[0_5px_0_#321509,0_18px_34px_-8px_rgba(110,50,24,0.7)] transition-all"
              >
                <Play className="w-4 h-4 fill-[#F5F2EF]" /> Play Now
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 3. REDESIGNED 3D GAME MODE CARDS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MODES.map((m) => {
            const active = selectedMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedMode(m.id);
                  handlePlayNow();
                }}
                onMouseEnter={() => setSelectedMode(m.id)}
                className={`group relative rounded-2xl border p-4 sm:p-5 flex items-center gap-4 text-left transition-all duration-200 hover:-translate-y-1 bg-gradient-to-b from-[#1B1714] via-[#141210] to-[#0D0B0A] ${
                  active
                    ? 'border-[#A75A32] shadow-[0_6px_0_#321509,0_20px_38px_-14px_rgba(110,50,24,0.62)]'
                    : 'border-[#29221D] hover:border-[#A75A32]/70 shadow-[0_5px_0_#0A0908,0_14px_28px_-12px_rgba(0,0,0,0.85)]'
                }`}
              >
                <div
                  className={`w-14 h-14 rounded-2xl bg-[#08090B] border flex items-center justify-center shrink-0 shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] transition-colors ${
                    active ? 'border-[#A75A32]/70' : 'border-[#29221D] group-hover:border-[#A75A32]/50'
                  }`}
                >
                  <Icon3D kind={m.id} size={34} />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-black text-[#F5F2EF] truncate">{m.title}</div>
                  <div className="text-[11px] font-bold text-[#A49B93] mt-0.5 truncate">{m.tag}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. SIX WORLDS – HORIZONTAL 3D CAROUSEL */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Icon3D kind="worlds" size={20} />
            <h2 className="text-lg font-black tracking-tight text-[#F5F2EF] uppercase">6 Worlds</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollWorlds(-1)}
              aria-label="Previous World"
              className="w-9 h-9 rounded-xl bg-[#141210] border border-[#29221D] hover:border-[#A75A32] shadow-[0_3px_0_#08090B] flex items-center justify-center text-[#F5F2EF] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollWorlds(1)}
              aria-label="Next World"
              className="w-9 h-9 rounded-xl bg-[#141210] border border-[#29221D] hover:border-[#A75A32] shadow-[0_3px_0_#08090B] flex items-center justify-center text-[#F5F2EF] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div ref={worldStripRef} className="flex gap-4 overflow-x-auto no-scrollbar pb-3 snap-x snap-mandatory">
          {WORLDS.map((w, idx) => {
            const active = selectedWorldIdx === idx;
            return (
              <button
                key={w.num}
                type="button"
                onClick={() => {
                  setSelectedWorldIdx(idx);
                  handlePlayNow();
                }}
                onMouseEnter={() => setSelectedWorldIdx(idx)}
                className={`group snap-start shrink-0 w-[280px] sm:w-[320px] rounded-2xl overflow-hidden border text-left transition-all duration-300 hover:-translate-y-1 bg-gradient-to-b from-[#1A1613] to-[#110F0D] ${
                  active
                    ? 'border-[#A75A32] shadow-[0_6px_0_#321509,0_20px_40px_-14px_rgba(110,50,24,0.7)]'
                    : 'border-[#29221D] hover:border-[#A75A32]/75 shadow-[0_5px_0_#08090B,0_14px_26px_-12px_rgba(0,0,0,0.8)]'
                }`}
              >
                <div className="relative aspect-video bg-[#08090B] overflow-hidden">
                  <img
                    src={w.image}
                    alt={w.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B]/70 via-transparent to-transparent" />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#08090B]/85 border border-[#29221D] text-[10px] font-mono font-bold text-[#A75A32]">
                    {w.num}
                  </span>
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#08090B]/85 border border-[#29221D] text-[10px] font-bold text-[#A49B93]">
                    {w.range}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-sm font-black text-[#F5F2EF]">{w.name}</span>
                  <span className="text-[11px] font-extrabold text-[#A75A32] group-hover:translate-x-0.5 transition-transform">
                    PLAY &rarr;
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. 3D METALLIC KEYCAP CONTROLS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-2 pb-12">
        <div className="rounded-2xl border border-[#29221D] bg-gradient-to-b from-[#171411] to-[#110F0D] px-5 py-4 flex flex-wrap items-center justify-center sm:justify-between gap-4 shadow-[0_6px_0_#0A0908,0_14px_28px_-12px_rgba(0,0,0,0.8)]">
          <div className="hidden sm:flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <kbd className="min-w-8 h-8 px-2.5 rounded-lg bg-gradient-to-b from-[#201B17] to-[#12100E] border border-[#29221D] border-b-[#A75A32]/75 shadow-[0_4px_0_#321509,inset_0_1px_0_rgba(245,242,239,0.1)] text-xs font-black text-[#F5F2EF] flex items-center justify-center">
                A
              </kbd>
              <kbd className="min-w-8 h-8 px-2.5 rounded-lg bg-gradient-to-b from-[#201B17] to-[#12100E] border border-[#29221D] border-b-[#A75A32]/75 shadow-[0_4px_0_#321509,inset_0_1px_0_rgba(245,242,239,0.1)] text-xs font-black text-[#F5F2EF] flex items-center justify-center">
                D
              </kbd>
              <span className="text-xs font-bold text-[#A49B93] ml-1">Move</span>
            </div>

            <div className="flex items-center gap-2">
              <kbd className="h-8 px-3.5 rounded-lg bg-gradient-to-b from-[#201B17] to-[#12100E] border border-[#29221D] border-b-[#A75A32]/75 shadow-[0_4px_0_#321509,inset_0_1px_0_rgba(245,242,239,0.1)] text-[11px] font-black text-[#F5F2EF] flex items-center justify-center">
                SPACE
              </kbd>
              <kbd className="min-w-8 h-8 px-2.5 rounded-lg bg-gradient-to-b from-[#201B17] to-[#12100E] border border-[#29221D] border-b-[#A75A32]/75 shadow-[0_4px_0_#321509,inset_0_1px_0_rgba(245,242,239,0.1)] text-xs font-black text-[#F5F2EF] flex items-center justify-center">
                W
              </kbd>
              <span className="text-xs font-bold text-[#A49B93] ml-1">Jump</span>
            </div>

            <div className="flex items-center gap-2">
              <kbd className="min-w-8 h-8 px-2.5 rounded-lg bg-gradient-to-b from-[#201B17] to-[#12100E] border border-[#29221D] border-b-[#A75A32]/75 shadow-[0_4px_0_#321509,inset_0_1px_0_rgba(245,242,239,0.1)] text-xs font-black text-[#F5F2EF] flex items-center justify-center">
                P
              </kbd>
              <kbd className="h-8 px-2.5 rounded-lg bg-gradient-to-b from-[#201B17] to-[#12100E] border border-[#29221D] border-b-[#A75A32]/75 shadow-[0_4px_0_#321509,inset_0_1px_0_rgba(245,242,239,0.1)] text-[11px] font-black text-[#F5F2EF] flex items-center justify-center">
                ESC
              </kbd>
              <span className="text-xs font-bold text-[#A49B93] ml-1">Pause</span>
            </div>
          </div>

          {/* Mobile Touch Controls */}
          <div className="flex sm:hidden items-center justify-center gap-5 w-full">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F5F2EF]">
              <span className="px-2.5 py-1 rounded-lg bg-[#100F0D] border border-[#A75A32]/50 shadow-[0_3px_0_#321509] text-[#A75A32]">
                &#9664; &#9654;
              </span>
              <span className="text-[#A49B93]">Swipe</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F5F2EF]">
              <span className="px-2.5 py-1 rounded-lg bg-[#100F0D] border border-[#A75A32]/50 shadow-[0_3px_0_#321509] text-[#A75A32]">
                &#9650;
              </span>
              <span className="text-[#A49B93]">Jump</span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            {['1', '2', '3'].map((k) => (
              <kbd
                key={k}
                className="w-7 h-7 rounded-lg bg-gradient-to-b from-[#6E3218]/40 to-[#321509]/70 border border-[#A75A32]/60 shadow-[0_3px_0_#321509] text-xs font-black text-[#F5F2EF] flex items-center justify-center"
              >
                {k}
              </kbd>
            ))}
            <span className="text-xs font-bold text-[#A49B93] ml-1">Portal</span>
          </div>
        </div>
      </section>

      {/* SIMILAR GAMES */}
      {similar.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14 space-y-4">
          <h2 className="text-base font-black uppercase tracking-wider text-[#A49B93]">More Games</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {similar.slice(0, 4).map((item) => (
              <Link
                key={item.id}
                href={`/games/${item.slug}`}
                className="rounded-2xl border border-[#29221D] bg-[#141210] overflow-hidden hover:border-[#A75A32] transition-colors"
              >
                <div className="aspect-[16/10] bg-[#100F0D] overflow-hidden">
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
                <div className="p-3">
                  <div className="text-sm font-extrabold text-[#F5F2EF] truncate">{item.title}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
