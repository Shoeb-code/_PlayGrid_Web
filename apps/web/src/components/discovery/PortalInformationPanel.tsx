'use client';

import type { DiscoveryPortalItemConfig, GameRegistryEntry } from '@playgrid/shared-types';
import { ArrowRight, Play, Sparkles, Users } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React from 'react';

export interface ResolvedDiscoveryPortal {
  game: GameRegistryEntry;
  portalCfg: DiscoveryPortalItemConfig;
  title: string;
  description: string;
  categoryLabel: string;
  badgeText: string | null;
  ctaLabel: string;
  detailsHref: string;
  artworkDesktop: string;
  artworkMobile: string;
}

export function PortalInformationPanel({
  portal,
  portalNumber,
  totalPortals,
  isPreview = false,
}: {
  portal: ResolvedDiscoveryPortal;
  portalNumber: number;
  totalPortals: number;
  isPreview?: boolean;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { game } = portal;
  const isMultiplayer = game.playerMode === 'multiplayer' || game.playerMode === 'both';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={game.id}
        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="w-full rounded-2xl bg-[linear-gradient(180deg,#161311_0%,#110F0D_100%)] border border-[#29221D] shadow-[0_20px_44px_-22px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(245,242,239,0.06)] overflow-hidden"
      >
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5 items-stretch sm:items-center">
          {/* Stylized 3D Game Thumbnail */}
          <Link
            href={portal.detailsHref}
            onClick={isPreview ? (e) => e.preventDefault() : undefined}
            className="relative w-full sm:w-44 aspect-[16/10] rounded-xl overflow-hidden bg-[#08090B] border border-[#29221D] hover:border-[#6E3218] shrink-0 group transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
          >
            <picture className="w-full h-full block">
              <source media="(max-width: 639px)" srcSet={portal.artworkMobile} />
              <img
                src={portal.artworkDesktop}
                alt={`${portal.title} 3D game portal artwork`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </picture>
          </Link>

          {/* Compact Preview Copy & Launch Controls */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                {portal.badgeText && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#321509]/90 border border-[#6E3218] text-[10px] font-extrabold uppercase tracking-wider text-[#F5F2EF]">
                    <Sparkles className="w-3 h-3 text-[#A75A32]" />
                    {portal.badgeText}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-md bg-[#08090B] border border-[#29221D] text-[10px] font-bold uppercase tracking-wider text-[#A49B93]">
                  {portal.categoryLabel}
                </span>
                {isMultiplayer && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#141210] border border-[#29221D] text-[10px] font-bold text-[#A49B93]">
                    <Users className="w-3 h-3 text-[#A75A32]" />
                    Online
                  </span>
                )}
              </div>

              <span className="text-[11px] font-bold text-[#A49B93] tabular-nums">
                Portal {portalNumber} / {totalPortals}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-lg sm:text-xl font-black text-[#F5F2EF] truncate tracking-tight">
                {portal.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#A49B93] line-clamp-2 leading-relaxed">
                {portal.description}
              </p>
            </div>
          </div>

          {/* Primary Play Now & More Details Actions */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2.5 shrink-0 pt-1 sm:pt-0">
            {isPreview ? (
              <span className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] border border-[#A75A32]/70 text-[#F5F2EF] text-xs font-black uppercase tracking-wider shadow-[0_3px_0_#321509]">
                <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
                {portal.ctaLabel}
              </span>
            ) : (
              <>
                <Link
                  href={`/play/${game.slug}`}
                  className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/70 text-[#F5F2EF] text-xs font-black uppercase tracking-wider shadow-[0_3px_0_#321509,0_10px_20px_-6px_rgba(110,50,24,0.55)] hover:-translate-y-0.5 active:translate-y-[1px] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                >
                  <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
                  <span>{portal.ctaLabel}</span>
                </Link>
                <Link
                  href={portal.detailsHref}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#A49B93] hover:text-[#A75A32] px-2.5 py-1 rounded-lg hover:bg-[#100F0D] transition-colors"
                >
                  <span>More Details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
