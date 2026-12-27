'use client';

import type { GameRegistryEntry } from '@playgrid/shared-types';
import { Clock, Play, Users } from 'lucide-react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';

export type ShowcaseCardLayout = 'featured' | 'supporting' | 'horizontal';

export function GameShowcaseCard({
  game,
  layout = 'supporting',
  revealDelay = 0,
}: {
  game: GameRegistryEntry;
  layout?: ShowcaseCardLayout;
  revealDelay?: number;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const cardRef = useRef<HTMLDivElement>(null);
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch(window.matchMedia('(pointer: coarse)').matches);
  }, []);

  const isFeatured = layout === 'featured';
  const isHorizontal = layout === 'horizontal';
  const isMultiplayer = game.playerMode === 'multiplayer' || game.playerMode === 'both';

  // Use real match duration only when explicitly defined in game metadata
  const matchMinutes =
    typeof game.multiplayerConfig?.matchDurationSeconds === 'number' &&
    game.multiplayerConfig.matchDurationSeconds > 0
      ? Math.max(1, Math.round(game.multiplayerConfig.matchDurationSeconds / 60))
      : undefined;

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-4, 4]), {
    stiffness: 230,
    damping: 22,
  });
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [4, -4]), {
    stiffness: 230,
    damping: 22,
  });
  const imgX = useSpring(useTransform(pointerX, [-0.5, 0.5], [6, -6]), {
    stiffness: 210,
    damping: 24,
  });
  const imgY = useSpring(useTransform(pointerY, [-0.5, 0.5], [5, -5]), {
    stiffness: 210,
    damping: 24,
  });

  // Subtle vertical scroll parallax on featured artwork
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start end', 'end start'],
  });
  const featuredScrollY = useTransform(scrollYProgress, [0, 1], [-8, 8]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || isTouch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const tiltEnabled = !prefersReducedMotion && !isTouch;

  return (
    <div
      ref={cardRef}
      style={tiltEnabled ? { perspective: 1100 } : undefined}
      className="h-full"
    >
      <motion.article
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.35, delay: revealDelay, ease: 'easeOut' }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          tiltEnabled
            ? { rotateX, rotateY, transformStyle: 'preserve-3d' }
            : undefined
        }
        whileHover={prefersReducedMotion ? undefined : { y: -6 }}
        className={`group relative h-full rounded-[1.75rem] bg-[#141210] border border-[#29221D] hover:border-[#6E3218] shadow-[0_16px_36px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(245,242,239,0.04)] hover:shadow-[0_26px_52px_-18px_rgba(110,50,24,0.45),0_8px_18px_-6px_rgba(0,0,0,0.75)] transition-[border-color,box-shadow] duration-300 overflow-hidden flex ${
          isHorizontal ? 'flex-col sm:flex-row' : 'flex-col justify-between'
        }`}
      >
        {/* Full-card accessible link to Game Details */}
        <Link
          href={`/games/${game.slug}`}
          aria-label={`Open ${game.title} details`}
          className="absolute inset-0 z-10 rounded-[1.75rem] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] focus-visible:ring-inset"
        />

        {/* Immersive 3D Artwork Window */}
        <div
          className={`relative overflow-hidden bg-[#08090B] shrink-0 ${
            isFeatured
              ? 'aspect-[16/10] lg:aspect-auto lg:flex-1 lg:min-h-[275px]'
              : isHorizontal
                ? 'aspect-[16/10] sm:aspect-auto sm:w-52 lg:w-56'
                : 'aspect-[16/10]'
          }`}
        >
          <GameThumbnailImage
            src={game.thumbnail}
            slug={game.slug}
            title={game.title}
            primaryCategory={game.primaryCategory}
            gameType={game.gameType}
            alt={game.title}
            loading="lazy"
            motionStyle={
              tiltEnabled
                ? {
                    x: imgX,
                    y: isFeatured ? featuredScrollY : imgY,
                  }
                : undefined
            }
            className="w-full h-full object-cover scale-[1.04] group-hover:scale-[1.09] transition-transform duration-300 will-change-transform"
          />

          {/* Subtle Studio Specular Reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#6E3218]/[0.08] via-transparent to-[#F5F2EF]/[0.07] opacity-70 group-hover:opacity-100 transition-opacity duration-300"
          />

          {/* Bottom Scrim for Play Now Readability */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#08090B]/85 via-[#08090B]/30 to-transparent transition-opacity duration-200 ${
              isFeatured || isTouch
                ? 'opacity-80'
                : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
            }`}
          />

          {/* Direct Play Now CTA (for featured & supporting vertical layouts) */}
          {!isHorizontal && (
            <Link
              href={`/play/${game.slug}`}
              className={`absolute bottom-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 rounded-xl bg-[#6E3218] hover:bg-[#8B4525] text-[#F5F2EF] border border-[#A75A32]/60 font-extrabold shadow-[0_4px_0_#321509,0_12px_22px_-6px_rgba(0,0,0,0.75)] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] ${
                isFeatured ? 'px-4 py-2.5 text-sm' : 'px-3.5 py-2 text-xs'
              } ${
                isFeatured || isTouch
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
              Play Now
            </Link>
          )}
        </div>

        {/* Clean Prioritized Metadata: Title -> Category -> Optional Real Duration/Description -> Play */}
        <div
          className={`flex flex-col justify-between gap-3 bg-[#141210] ${
            isFeatured
              ? 'p-5 sm:p-6'
              : isHorizontal
                ? 'p-4 sm:p-5 flex-1'
                : 'p-4 flex-1'
          }`}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#A75A32] capitalize">
                {game.primaryCategory.replace('-', ' ')}
              </span>

              {matchMinutes ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5F2EF] bg-[#100F0D] border border-[#29221D] px-2 py-0.5 rounded-lg shrink-0">
                  <Clock className="w-3 h-3 text-[#A75A32]" />
                  {matchMinutes} min match
                </span>
              ) : isMultiplayer ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5F2EF] bg-[#100F0D] border border-[#29221D] px-2 py-0.5 rounded-lg shrink-0">
                  <Users className="w-3 h-3 text-[#A75A32]" />
                  Multiplayer
                </span>
              ) : null}
            </div>

            <h4
              className={`font-black text-[#F5F2EF] group-hover:text-[#A75A32] transition-colors tracking-tight ${
                isFeatured ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg truncate'
              }`}
            >
              {game.title}
            </h4>

            {(isFeatured || isHorizontal) && (
              <p className="text-xs sm:text-sm text-[#A49B93] line-clamp-2 leading-relaxed">
                {game.shortDescription}
              </p>
            )}
          </div>

          {isHorizontal ? (
            <div className="pt-1 flex items-center justify-between gap-3">
              <Link
                href={`/play/${game.slug}`}
                className="relative z-20 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/60 text-[#F5F2EF] text-xs font-extrabold shadow-[0_4px_0_#321509,0_10px_18px_-6px_rgba(0,0,0,0.75)] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
              >
                <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
                Play Now
              </Link>
              <span className="text-xs font-semibold text-[#A49B93] group-hover:text-[#A75A32] transition-colors">
                Details →
              </span>
            </div>
          ) : (
            <div className="pt-2 border-t border-[#29221D] flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#A49B93]">
                {game.gameType.toUpperCase()} Instant Play
              </span>
              <span className="font-bold text-[#A75A32] group-hover:text-[#F5F2EF] transition-colors">
                Details →
              </span>
            </div>
          )}
        </div>
      </motion.article>
    </div>
  );
}
