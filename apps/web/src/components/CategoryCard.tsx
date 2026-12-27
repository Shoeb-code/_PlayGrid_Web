'use client';

import type {
  CategoryExplorerAnimationIntensity,
  CategoryExplorerItem,
  CategoryExplorerShadowIntensity,
  CategorySummary,
} from '@playgrid/shared-types';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

const KNOWN_ARTWORK_SLUGS = new Set([
  'racing',
  'action',
  'adventure',
  'shooting',
  'sports',
  'simulation',
  'puzzle',
  'arcade',
  'multiplayer',
  '3d-games',
  'casual-games',
]);

export function getDefaultCategoryIllustration(slug: string): string {
  return KNOWN_ARTWORK_SLUGS.has(slug)
    ? `/categories/${slug}.webp`
    : '/categories/3d-games.webp';
}

export interface ResolvedCategoryCard {
  category: CategorySummary;
  cmsItem?: CategoryExplorerItem;
  displayName: string;
  displayDescription: string;
  destination: string;
  illustrationSrc: string;
  imagePositionX: number;
  imagePositionY: number;
  imageScale: number;
  altText: string;
  gameCount: number;
}

function CardFaceContent({
  entry,
  isActive,
  isPreview,
  compact,
  onSelectInactive,
}: {
  entry: ResolvedCategoryCard;
  isActive: boolean;
  isPreview: boolean;
  compact: boolean;
  onSelectInactive?: () => void;
}) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isPreview) {
      e.preventDefault();
      return;
    }
    if (!isActive && onSelectInactive && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      onSelectInactive();
    }
  };

  return (
    <Link
      href={isPreview ? '#' : entry.destination}
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      onClick={handleClick}
      aria-label={
        isActive
          ? `Explore ${entry.displayName} games (${entry.gameCount} ${entry.gameCount === 1 ? 'game' : 'games'})`
          : `Rotate wheel to focus ${entry.displayName}`
      }
      style={{ WebkitUserDrag: 'none' } as React.CSSProperties}
      className={`group flex flex-col justify-between w-full h-full rounded-2xl overflow-hidden bg-[#141210] select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] transition-colors duration-300 ${
        isActive
          ? 'border border-[#A75A32]/85 hover:border-[#A75A32]'
          : 'border border-[#29221D] hover:border-[#6E3218]/80'
      }`}
    >
      {/* Stylized 3D Illustration Pedestal Stage */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-[#100F0D] flex items-center justify-center">
        {/* Crisp top panel edge highlight */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[1px] z-10 bg-gradient-to-r from-transparent via-[#A75A32]/80 to-transparent transition-opacity duration-300 ${
            isActive ? 'opacity-90' : 'opacity-20 group-hover:opacity-45'
          }`}
        />

        {/* Restrained studio overhead light gradient */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_32%,rgba(245,242,239,0.06)_0%,rgba(20,18,16,0)_70%)] transition-opacity duration-300 ${
            isActive ? 'opacity-100' : 'opacity-40 group-hover:opacity-65'
          }`}
        />

        {/* 3D Stylized Illustration (completely stationary on hover to keep physical stability) */}
        <div className="relative w-full h-full flex items-center justify-center">
          <img
            src={entry.illustrationSrc}
            alt={entry.altText}
            loading="lazy"
            decoding="async"
            draggable={false}
            style={{
              objectPosition: `${entry.imagePositionX}% ${entry.imagePositionY}%`,
              transform: entry.imageScale !== 1 ? `scale(${entry.imageScale})` : undefined,
            }}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Soft studio floor transition */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-[#141210] to-transparent"
        />
      </div>

      {/* Clean Minimal Editorial Card Footer */}
      <div
        className={`relative shrink-0 bg-[#141210] border-t border-[#29221D]/90 flex flex-col justify-between ${
          compact ? 'px-3.5 py-2.5 gap-1' : 'px-4 sm:px-5 py-3.5 sm:py-4 gap-1.5'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.15em] text-[#A49B93] tabular-nums">
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full transition-colors duration-300 ${
                isActive ? 'bg-[#A75A32]' : 'bg-[#6E3218]/65 group-hover:bg-[#A75A32]/85'
              }`}
            />
            {entry.gameCount} {entry.gameCount === 1 ? 'Game' : 'Games'}
          </span>

          <ArrowRight
            aria-hidden="true"
            className={`w-3.5 h-3.5 transition-colors duration-300 shrink-0 ${
              isActive
                ? 'text-[#A75A32]'
                : 'text-[#A49B93] group-hover:text-[#A75A32]'
            }`}
          />
        </div>

        <h3
          className={`font-black tracking-[-0.02em] leading-tight truncate transition-colors duration-300 ${
            compact ? 'text-[15px]' : 'text-lg sm:text-xl'
          } ${isActive ? 'text-[#F5F2EF]' : 'text-[#F5F2EF]/85 group-hover:text-[#F5F2EF]'}`}
        >
          {entry.displayName}
        </h3>
      </div>
    </Link>
  );
}

export function WheelCategoryCard({
  entry,
  width,
  height,
  isActive,
  shadowIntensity,
  isPreview,
  compact,
  onSelectInactive,
  cardFrameRef,
  veilRef,
}: {
  entry: ResolvedCategoryCard;
  width: number;
  height: number;
  isActive: boolean;
  enableHoverAnimation?: boolean;
  animationIntensity?: CategoryExplorerAnimationIntensity;
  shadowIntensity: CategoryExplorerShadowIntensity;
  isPreview: boolean;
  compact: boolean;
  onSelectInactive: () => void;
  cardFrameRef?: (el: HTMLDivElement | null) => void;
  veilRef?: (el: HTMLDivElement | null) => void;
}) {
  // Depth-based ambient & contact shadows (zero jump or movement on hover)
  const shadowCls = isActive
    ? shadowIntensity === 'dramatic'
      ? 'shadow-[0_36px_74px_-16px_rgba(0,0,0,0.98),0_18px_36px_-14px_rgba(0,0,0,0.88),0_0_0_1px_rgba(110,50,24,0.45)]'
      : shadowIntensity === 'subtle'
        ? 'shadow-[0_22px_44px_-18px_rgba(0,0,0,0.86),0_6px_18px_-10px_rgba(0,0,0,0.75)]'
        : 'shadow-[0_30px_62px_-16px_rgba(0,0,0,0.95),0_14px_30px_-14px_rgba(0,0,0,0.84),0_0_0_1px_rgba(110,50,24,0.32)]'
    : shadowIntensity === 'dramatic'
      ? 'shadow-[0_18px_36px_-16px_rgba(0,0,0,0.85)]'
      : 'shadow-[0_12px_24px_-16px_rgba(0,0,0,0.72)]';

  return (
    <div
      ref={cardFrameRef}
      style={{
        width,
        height,
        transformStyle: 'preserve-3d',
      }}
      className="relative will-change-transform"
    >
      <div
        style={{ transformStyle: 'preserve-3d' }}
        className={`relative w-full h-full rounded-2xl transition-shadow duration-300 ${shadowCls}`}
      >
        {/* Front Face */}
        <div
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(0deg) translateZ(1px)',
          }}
          className="absolute inset-0 rounded-2xl"
        >
          <CardFaceContent
            entry={entry}
            isActive={isActive}
            isPreview={isPreview}
            compact={compact}
            onSelectInactive={onSelectInactive}
          />
          <div
            ref={veilRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl bg-[#08090B] transition-opacity duration-200"
            style={{ opacity: isActive ? 0 : 0.34 }}
          />
        </div>

        {/* Rear Face (180deg upright, never mirrored/inverted) */}
        <div
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg) translateZ(1px)',
          }}
          className="absolute inset-0 rounded-2xl"
        >
          <CardFaceContent
            entry={entry}
            isActive={false}
            isPreview={isPreview}
            compact={compact}
            onSelectInactive={onSelectInactive}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl bg-[#08090B] opacity-45"
          />
        </div>

        {/* Physical Contact Shadow beneath Panel */}
        <div
          aria-hidden="true"
          style={{ transform: 'rotateX(90deg) translateZ(-22px)' }}
          className={`pointer-events-none absolute left-5 right-5 -bottom-6 h-9 rounded-[100%] blur-md transition-opacity duration-300 ${
            isActive ? 'bg-black/90 opacity-100' : 'bg-black/45 opacity-60'
          }`}
        />
      </div>
    </div>
  );
}
