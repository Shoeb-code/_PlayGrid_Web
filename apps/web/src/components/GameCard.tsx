'use client';

import type { GameRegistryEntry } from '@playgrid/shared-types';
import { Play, Users } from 'lucide-react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';

function formatPlayCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k plays`;
  }
  return `${count} plays`;
}

export function GameCard({
  game,
  compact = false,
  variant = 'default',
}: {
  game: GameRegistryEntry;
  compact?: boolean;
  variant?: 'default' | 'showcase';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch(window.matchMedia('(pointer: coarse)').matches);
  }, []);

  const isMultiplayer = game.playerMode === 'multiplayer' || game.playerMode === 'both';
  const isShowcase = variant === 'showcase';

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-4.5, 4.5]), {
    stiffness: 240,
    damping: 22,
  });
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [4.5, -4.5]), {
    stiffness: 240,
    damping: 22,
  });
  const imgX = useSpring(useTransform(pointerX, [-0.5, 0.5], [5, -5]), {
    stiffness: 220,
    damping: 24,
  });
  const imgY = useSpring(useTransform(pointerY, [-0.5, 0.5], [4, -4]), {
    stiffness: 220,
    damping: 24,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || isTouch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(nx);
    pointerY.set(ny);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div
      style={prefersReducedMotion || isTouch ? undefined : { perspective: 950 }}
      className={
        isShowcase
          ? 'w-full h-full'
          : compact
            ? 'w-[245px] sm:w-[265px] shrink-0'
            : 'w-full'
      }
    >
      <motion.article
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          prefersReducedMotion || isTouch
            ? undefined
            : { rotateX, rotateY, transformStyle: 'preserve-3d' }
        }
        whileHover={prefersReducedMotion ? undefined : { y: -6 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        className="group relative flex flex-col h-full rounded-[1.5rem] bg-[#141210] border border-[#29221D] hover:border-[#6E3218] shadow-[0_16px_36px_-16px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(245,242,239,0.04)] hover:shadow-[0_24px_46px_-16px_rgba(110,50,24,0.45),0_6px_14px_rgba(0,0,0,0.65)] transition-shadow duration-300 overflow-hidden"
      >
        {/* Full-card accessible link to Game Details */}
        <Link
          href={`/games/${game.slug}`}
          aria-label={`Open ${game.title} details`}
          className="absolute inset-0 z-10 rounded-[1.5rem] focus:outline-none focus:ring-2 focus:ring-[#A75A32] focus:ring-inset"
        />

        {/* Artwork Window */}
        <div
          className={`relative overflow-hidden bg-[#08090B] ${
            isShowcase ? 'aspect-[16/10]' : 'aspect-video'
          }`}
        >
          <GameThumbnailImage
            src={game.thumbnail}
            slug={game.slug}
            title={game.title}
            primaryCategory={game.primaryCategory}
            gameType={game.gameType}
            alt={game.title}
            motionStyle={
              prefersReducedMotion || isTouch
                ? undefined
                : { x: imgX, y: imgY }
            }
            className="w-full h-full object-cover scale-[1.03] group-hover:scale-[1.08] transition-transform duration-300 will-change-transform"
            loading="lazy"
          />

          {/* Subtle surface reflection sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-[#A75A32]/[0.05] to-[#F5F2EF]/[0.06] opacity-60 group-hover:opacity-100 transition-opacity duration-300"
          />

          {/* Bottom soft contrast vignette for Play Now readability */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#08090B]/85 via-[#08090B]/30 to-transparent opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200"
          />

          {/* Direct Play Now action (visible always on touch devices, and on hover/focus on desktop) */}
          <Link
            href={`/play/${game.slug}`}
            className={`absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6E3218] hover:bg-[#8B4525] text-[#F5F2EF] border border-[#A75A32]/60 text-xs font-bold shadow-[0_4px_0_#321509,0_10px_20px_-4px_rgba(0,0,0,0.75)] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#A75A32] ${
              isTouch
                ? 'opacity-100'
                : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
            Play Now
          </Link>
        </div>

        {/* Clean Uncluttered Card Metadata */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-2.5">
          <div className="space-y-1">
            <h3 className="font-extrabold text-base text-[#F5F2EF] truncate group-hover:text-[#A75A32] transition-colors">
              {game.title}
            </h3>
            <p className="text-xs font-semibold text-[#A49B93] capitalize">
              {game.primaryCategory.replace('-', ' ')}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#29221D] text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-[#F5F2EF] bg-[#100F0D] border border-[#29221D] px-2.5 py-0.5 rounded-lg">
              {isMultiplayer && <Users className="w-3 h-3 text-[#A75A32]" />}
              {isMultiplayer ? 'Multiplayer' : 'Single Player'}
            </span>

            {game.playCount > 0 && (
              <span className="font-semibold text-[#A49B93] tabular-nums">
                {formatPlayCount(game.playCount)}
              </span>
            )}
          </div>
        </div>
      </motion.article>
    </div>
  );
}
