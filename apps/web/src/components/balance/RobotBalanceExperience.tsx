'use client';

import type { GameRegistryEntry } from '@playgrid/shared-types';
import {
  ArrowLeft,
  Cpu,
  Gamepad2,
  Heart,
  Keyboard,
  Layers,
  Play,
  Rotate3d,
  ShieldCheck,
  Star,
  User,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useRef, useState } from 'react';
import { GamePlayerClient } from '@/components/GamePlayerClient';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const RobotShowcaseViewer = dynamic(
  () => import('./RobotShowcaseViewer').then((m) => m.RobotShowcaseViewer),
  { ssr: false }
);

const WORLD_HIGHLIGHTS = [
  { num: '01', name: 'Training Grounds', levels: 'Levels 1–5', desc: 'Industrial chassis bay, narrow steel I-beams & moving bridges.' },
  { num: '02', name: 'Mechanical Factory', levels: 'Levels 6–10', desc: 'Interlocking giant cogs, tilting decks & spinning hazards.' },
  { num: '03', name: 'Sky Islands', levels: 'Levels 11–15', desc: 'High-altitude mesas, crosswind gusts & patrolling drones.' },
  { num: '04', name: 'Lava Fortress', levels: 'Levels 16–20', desc: 'Obsidian monoliths, pendulum hammers & collapsing basalt decks.' },
  { num: '05', name: 'Frozen Laboratory', levels: 'Levels 21–25', desc: 'Low-friction cryo ice bridges, spires & shattering spans.' },
  { num: '06', name: 'Gravity Dimension', levels: 'Levels 26–30', desc: 'Orbital balance rings, double rods & final calibration gauntlet.' },
];

export function RobotBalanceExperience({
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
  const [favorited, setFavorited] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);

  const handlePlayNow = () => {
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
      // Ignore transient failure
    } finally {
      setFavLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08090B] text-[#F5F2EF]">
      {/* SUB-HEADER NAV */}
      <div className="border-b border-[#29221D] bg-[#100F0D]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between text-xs">
          <Link
            href="/games"
            className="inline-flex items-center gap-2 font-semibold text-[#A49B93] hover:text-[#F5F2EF] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#A75A32]" />
            Back to Games
          </Link>
          <span className="font-extrabold tracking-[0.18em] text-[#A75A32] uppercase">
            ROBOT BALANCE 3D
          </span>
        </div>
      </div>

      {/* HERO WITH IN-ENGINE 3D ROBOT VIEWER */}
      <section className="relative border-b border-[#29221D] overflow-hidden bg-[radial-gradient(ellipse_at_68%_45%,rgba(110,50,24,0.22)_0%,rgba(16,15,13,0.4)_52%,#08090B_85%)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-5 space-y-5"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6E3218]/20 border border-[#A75A32]/40 text-[11px] font-extrabold tracking-[0.16em] text-[#A75A32] uppercase">
              3D GYRO PHYSICS &middot; 6 WORLDS &middot; 30 STAGES
            </div>

            <div className="space-y-2.5">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#F5F2EF] leading-[1.03]">
                ROBOT <span className="text-[#A75A32]">BALANCE</span> 3D
              </h1>
              <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
                {game.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-xs font-semibold text-[#F5F2EF] capitalize">
                <Cpu className="w-3.5 h-3.5 text-[#A75A32]" /> {game.primaryCategory}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-xs font-semibold text-[#F5F2EF] capitalize">
                <User className="w-3.5 h-3.5 text-[#A75A32]" /> {game.playerMode}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]">
                <Layers className="w-3.5 h-3.5 text-[#A75A32]" /> Progressive
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-xs font-semibold text-[#E5A93C]">
                <Star className="w-3.5 h-3.5 fill-[#E5A93C]" /> {game.rating.toFixed(1)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={handlePlayNow}
                className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32] text-[#F5F2EF] font-black text-sm uppercase tracking-wider shadow-[0_12px_28px_-8px_rgba(110,50,24,0.85)] active:translate-y-0.5 transition-all"
              >
                <Play className="w-4 h-4 fill-[#F5F2EF]" /> Play Now
              </button>
              <button
                type="button"
                onClick={handleToggleFavorite}
                disabled={favLoading}
                className={`inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border font-bold text-sm transition-colors ${
                  favorited
                    ? 'bg-[#6E3218]/25 border-[#A75A32] text-[#F5F2EF]'
                    : 'bg-[#141210] border-[#29221D] hover:border-[#6E3218] text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                <Heart className={`w-4 h-4 ${favorited ? 'fill-[#A75A32] text-[#A75A32]' : ''}`} />
                {favorited ? 'Favorited' : 'Favorite'}
              </button>
            </div>
          </motion.div>

          {/* LIVE INTERACTIVE BABYLON.JS ROBOT SHOWCASE */}
          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.06 }}
            className="lg:col-span-7"
          >
            <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#29221D] bg-[#100F0D] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.95)]">
              <RobotShowcaseViewer reducedMotion={prefersReducedMotion} />
              <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#08090B]/80 border border-[#29221D] text-[11px] font-semibold text-[#A49B93]">
                <Rotate3d className="w-3.5 h-3.5 text-[#A75A32]" />
                Drag to inspect 3D Robot Model
              </div>
              <div className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#08090B]/80 border border-[#29221D] text-[10px] font-mono text-[#A75A32] uppercase tracking-wider">
                Live Babylon.js PBR
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* LIVE BABYLON.JS GAME PLAYER */}
      <section ref={playerRef} className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="rounded-2xl border border-[#29221D] bg-[#141210] overflow-hidden shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
          <div className="px-5 py-3.5 border-b border-[#29221D] flex items-center justify-between bg-[#100F0D]">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#A75A32]" />
              <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#F5F2EF]">
                Robot Balance 3D &middot; 120 Hz Physics Simulation
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#A49B93]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#A75A32]" /> WebGL 2 / WebGPU
            </span>
          </div>

          {isPlaying ? (
            <div className="p-3 sm:p-5 bg-[#08090B]">
              <GamePlayerClient game={game} />
            </div>
          ) : (
            <div className="p-8 sm:p-12 flex flex-col items-center justify-center text-center gap-4 bg-[#100F0D]">
              <div className="w-14 h-14 rounded-xl bg-[#6E3218]/20 border border-[#A75A32]/40 flex items-center justify-center text-[#A75A32]">
                <Gamepad2 className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-black text-[#F5F2EF]">Ready for Gyro Calibration?</h2>
              <p className="text-sm text-[#A49B93] max-w-lg">{game.instructions}</p>
              <button
                type="button"
                onClick={handlePlayNow}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32] text-[#F5F2EF] font-black text-sm uppercase tracking-wider transition-all"
              >
                <Play className="w-4 h-4 fill-[#F5F2EF]" /> Launch Game Engine
              </button>
            </div>
          )}
        </div>
      </section>

      {/* CONTROLS & 6 WORLDS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl border border-[#29221D] bg-[#141210] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#A75A32] text-xs font-extrabold uppercase tracking-wider">
            <Keyboard className="w-4 h-4" /> Controls
          </div>
          <div className="space-y-2.5">
            {game.controls.map((c) => (
              <div
                key={c.action}
                className="flex items-center justify-between p-3 rounded-xl bg-[#100F0D] border border-[#29221D]"
              >
                <span className="text-xs font-bold text-[#F5F2EF]">{c.action}</span>
                <div className="flex gap-1">
                  {c.keys.map((k) => (
                    <kbd
                      key={k}
                      className="px-2 py-0.5 rounded bg-[#141210] border border-[#29221D] text-[11px] font-mono text-[#A75A32]"
                    >
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-[#29221D] bg-[#141210] p-6 space-y-4">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#A75A32]">
            6 Progressive Worlds &middot; 30 Stages
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {WORLD_HIGHLIGHTS.map((w) => (
              <div
                key={w.num}
                className="p-3.5 rounded-xl bg-[#100F0D] border border-[#29221D] space-y-1"
              >
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#A75A32]">
                  <span>WORLD {w.num}</span>
                  <span className="text-[#A49B93]">{w.levels}</span>
                </div>
                <div className="text-sm font-extrabold text-[#F5F2EF]">{w.name}</div>
                <p className="text-xs text-[#A49B93] leading-relaxed">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SIMILAR GAMES */}
      {similar.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-5">
          <h2 className="text-xl font-black text-[#F5F2EF]">More Games on PlayGrid</h2>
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
