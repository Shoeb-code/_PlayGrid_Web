'use client';

import type { HeroButtonConfig, HeroButtonIcon, HomepageHeroConfig } from '@playgrid/shared-types';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import Link from 'next/link';
import React, { useMemo, useRef } from 'react';

function HeroIconSvg({ icon }: { icon: HeroButtonIcon }) {
  switch (icon) {
    case 'play':
      return (
        <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <polygon points="4.5,2.5 15.5,9 4.5,15.5" fill="currentColor" />
          <polygon points="4.5,9 15.5,9 4.5,15.5" fill="#000000" fillOpacity="0.18" />
        </svg>
      );
    case 'gamepad':
      return (
        <svg width="18" height="18" viewBox="0 0 22 22" fill="none" aria-hidden="true" className="w-[18px] h-[18px] shrink-0">
          <rect x="2.5" y="6" width="17" height="10" rx="4" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.8" />
          <path d="M6.5 11H10.5M8.5 9V13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="14.5" cy="9.8" r="1.1" fill="currentColor" />
          <circle cx="16.5" cy="12" r="1.1" fill="currentColor" />
        </svg>
      );
    case 'compass':
      return (
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.8" />
          <polygon points="13.5,6.5 11.2,11.2 6.5,13.5 8.8,8.8" fill="currentColor" />
        </svg>
      );
    case 'sparkles':
      return (
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <path d="M10 2 L11.8 7.6 L17.5 9.5 L11.8 11.4 L10 17 L8.2 11.4 L2.5 9.5 L8.2 7.6 Z" fill="currentColor" />
        </svg>
      );
    case 'zap':
      return (
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <polygon points="11.2,2 4.5,11 9.5,11 8.5,18 15.5,9 10.5,9" fill="currentColor" />
        </svg>
      );
    case 'trophy':
      return (
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <path d="M5 3.5 H15 V8.5 C15 11.2 12.8 13.5 10 13.5 C7.2 13.5 5 11.2 5 8.5 Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.7" />
          <path d="M7.5 17 H12.5 M10 13.5 V17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}

function renderHighlightedLine(line: string, highlight: string, primaryColor: string): React.ReactNode {
  const cleanLine = line.trim();
  const cleanHighlight = highlight.trim();
  if (!cleanLine || !cleanHighlight) return cleanLine;

  const idx = cleanLine.toLowerCase().indexOf(cleanHighlight.toLowerCase());
  if (idx === -1) return cleanLine;

  const before = cleanLine.slice(0, idx);
  const match = cleanLine.slice(idx, idx + cleanHighlight.length);
  const after = cleanLine.slice(idx + cleanHighlight.length);

  return (
    <>
      {before}
      <span
        style={{
          color: primaryColor,
          textShadow: `0 6px 28px ${primaryColor}55, 0 2px 10px rgba(0,0,0,0.85)`,
        }}
      >
        {match}
      </span>
      {after}
    </>
  );
}

function resolveHeroCta(
  btn: HeroButtonConfig,
  variant: 'primary' | 'secondary',
  hero: HomepageHeroConfig,
  isPreview: boolean,
  isMobilePreview: boolean
) {
  const sizeCls =
    hero.buttonSize === 'xl'
      ? isMobilePreview
        ? 'h-12 px-6 text-sm'
        : 'h-14 px-8 text-base'
      : hero.buttonSize === 'md'
        ? 'h-11 px-5 text-xs sm:text-sm'
        : isMobilePreview
          ? 'h-11 px-5 text-xs'
          : 'h-[52px] px-7 text-sm';

  const isPrimary = variant === 'primary';
  const accent = hero.primaryColor || '#6E3218';
  const isDefaultCopper = accent.toUpperCase() === '#6E3218';

  let style: React.CSSProperties;
  if (isPrimary) {
    if (hero.buttonStyle === 'outline') {
      style = {
        background: 'rgba(16, 15, 13, 0.8)',
        border: `1.5px solid ${isDefaultCopper ? '#A75A32' : accent}`,
        color: '#F5F2EF',
        boxShadow: `0 10px 26px -8px ${accent}77`,
      };
    } else if (hero.buttonStyle === 'metallic') {
      style = {
        background: isDefaultCopper
          ? 'linear-gradient(180deg, #8B4525 0%, #6E3218 65%, #51230F 100%)'
          : `linear-gradient(180deg, ${accent} 0%, ${accent}CC 100%)`,
        border: `1px solid ${isDefaultCopper ? '#A75A32' : accent}`,
        color: '#F5F2EF',
        boxShadow: `0 12px 28px -8px ${accent}88, inset 0 1px 0 rgba(245,242,239,0.24)`,
      };
    } else {
      style = {
        background: isDefaultCopper
          ? 'linear-gradient(180deg, #A75A32 0%, #8B4525 28%, #6E3218 72%, #51230F 100%)'
          : `linear-gradient(180deg, ${accent} 0%, #51230F 100%)`,
        border: `1px solid ${isDefaultCopper ? '#A75A32' : 'rgba(245,242,239,0.22)'}`,
        color: '#F5F2EF',
        boxShadow: `0 5px 0 #321509, 0 16px 32px -6px ${accent}88, inset 0 1px 0 rgba(245,242,239,0.28)`,
      };
    }
  } else {
    if (hero.buttonStyle === 'outline') {
      style = {
        background: 'rgba(8, 9, 11, 0.65)',
        border: '1.5px solid #29221D',
        color: '#F5F2EF',
        boxShadow: '0 8px 22px -8px rgba(0,0,0,0.8)',
      };
    } else {
      style = {
        background: 'linear-gradient(180deg, #1D1916 0%, #141210 55%, #100F0D 100%)',
        border: '1px solid #29221D',
        color: '#F5F2EF',
        boxShadow:
          hero.buttonStyle === '3d-extruded'
            ? '0 5px 0 #08090B, 0 14px 28px -6px rgba(0,0,0,0.88), inset 0 1px 0 rgba(245,242,239,0.08)'
            : '0 10px 24px -8px rgba(0,0,0,0.82), inset 0 1px 0 rgba(245,242,239,0.06)',
      };
    }
  }

  const baseCls = `inline-flex items-center justify-center gap-2.5 rounded-lg font-black uppercase tracking-[0.09em] transition-all duration-150 will-change-transform select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] ${sizeCls} ${
    hero.buttonStyle === '3d-extruded'
      ? 'hover:-translate-y-[2px] active:translate-y-[3px]'
      : 'hover:-translate-y-[1px] active:translate-y-[1px]'
  }`;

  const content = (
    <>
      <HeroIconSvg icon={btn.icon} />
      <span>{btn.label}</span>
    </>
  );

  if (isPreview) {
    return (
      <span className={baseCls} style={style}>
        {content}
      </span>
    );
  }

  const handleHashClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const hashPart = btn.destination.startsWith('/#')
      ? btn.destination.slice(2)
      : btn.destination.startsWith('#')
        ? btn.destination.slice(1)
        : '';
    if (hashPart && typeof document !== 'undefined') {
      const target = document.getElementById(hashPart);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  if (btn.destinationType === 'external' || btn.openInNewTab) {
    return (
      <a
        href={btn.destination}
        target={btn.openInNewTab ? '_blank' : undefined}
        rel={btn.openInNewTab ? 'noopener noreferrer' : undefined}
        className={baseCls}
        style={style}
      >
        {content}
      </a>
    );
  }

  return (
    <Link href={btn.destination} onClick={handleHashClick} className={baseCls} style={style}>
      {content}
    </Link>
  );
}

export function HeroSection({
  hero,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  hero: HomepageHeroConfig;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const bgParallaxY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);

  const heightCls = useMemo(() => {
    if (isPreview) {
      return previewDevice === 'mobile' ? 'min-h-[540px]' : 'min-h-[440px]';
    }
    switch (hero.heroHeight) {
      case 'compact':
        return 'min-h-[68vh] sm:min-h-[72vh]';
      case 'standard':
        return 'min-h-[82vh] sm:min-h-[86vh]';
      case 'fullscreen':
        return 'min-h-[100svh]';
      case 'cinematic':
      default:
        return 'min-h-[88svh] sm:min-h-[94vh]';
    }
  }, [hero.heroHeight, isPreview, previewDevice]);

  const headingCls = useMemo(() => {
    if (isPreview && previewDevice === 'mobile') {
      return 'text-3xl leading-[1.04]';
    }
    switch (hero.headingSize) {
      case 'md':
        return isPreview ? 'text-3xl sm:text-4xl leading-[1.04]' : 'text-3xl sm:text-5xl lg:text-6xl leading-[1.03]';
      case 'lg':
        return isPreview ? 'text-4xl sm:text-5xl leading-[1.02]' : 'text-4xl sm:text-6xl lg:text-[4.15rem] leading-[1.01]';
      case 'xl':
      default:
        return isPreview ? 'text-4xl sm:text-5xl leading-[1.0]' : 'text-[2.5rem] sm:text-6xl lg:text-[4.75rem] leading-[0.98]';
    }
  }, [hero.headingSize, isPreview, previewDevice]);

  const alignCls =
    hero.contentAlignment === 'left'
      ? 'items-start text-left'
      : hero.contentAlignment === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';

  const verticalCls =
    hero.contentVerticalPosition === 'top'
      ? 'justify-start pt-28 sm:pt-32 pb-16'
      : hero.contentVerticalPosition === 'bottom'
        ? 'justify-end pt-28 pb-16 sm:pb-24'
        : 'justify-center pt-24 pb-16 sm:pb-20';

  if (!hero.isEnabled && !isPreview) {
    return null;
  }

  const desktopSrc = hero.desktopBackgroundImage?.trim() || '/hero/playgrid-hero-desktop.png';
  const mobileSrc = hero.mobileBackgroundImage?.trim() || desktopSrc;
  const activePreviewSrc = previewDevice === 'mobile' ? mobileSrc : desktopSrc;
  const accent = hero.primaryColor || '#6E3218';

  return (
    <section
      ref={sectionRef}
      aria-label="Featured Gaming Hero"
      className={`relative w-full overflow-hidden bg-[#08090B] flex flex-col ${
        isPreview ? '' : '-mt-[68px]'
      } ${heightCls}`}
    >
      {/* Background Media Layer */}
      <motion.div
        style={prefersReducedMotion || isPreview ? undefined : { y: bgParallaxY }}
        className="absolute inset-0 pointer-events-none select-none overflow-hidden"
      >
        <motion.div
          initial={prefersReducedMotion || isPreview ? false : { scale: hero.backgroundZoom + 0.04 }}
          animate={{ scale: hero.backgroundZoom }}
          transition={{ duration: 10, ease: 'easeOut' }}
          className="w-full h-full will-change-transform"
        >
          {isPreview ? (
            <img
              src={activePreviewSrc}
              alt="PlayGrid hero artwork preview"
              style={{
                objectPosition: `${hero.backgroundPositionX}% ${hero.backgroundPositionY}%`,
              }}
              className="w-full h-full object-cover"
            />
          ) : (
            <picture className="block w-full h-full">
              <source media="(max-width: 767px)" srcSet={mobileSrc} />
              <img
                src={desktopSrc}
                alt="PlayGrid AAA 3D gaming universe backdrop"
                fetchPriority="high"
                decoding="async"
                style={{
                  objectPosition: `${hero.backgroundPositionX}% ${hero.backgroundPositionY}%`,
                }}
                className="w-full h-full object-cover"
              />
            </picture>
          )}
        </motion.div>
      </motion.div>

      {/* Main Dark Cinematic Overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ backgroundColor: `rgba(8, 9, 11, ${hero.overlayOpacity})` }}
      />

      {/* Edge Vignette & Subtle Copper Ambient Lighting Rim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse at 50% 42%, transparent 28%, rgba(8, 9, 11, ${hero.vignetteIntensity}) 100%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 22%, ${accent}28 0%, transparent 56%)`,
        }}
      />

      {/* Smooth Bottom Fade Into Next Section */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-44 sm:h-56 pointer-events-none"
        style={{
          opacity: hero.bottomFadeOpacity,
          background:
            'linear-gradient(180deg, rgba(8, 9, 11, 0) 0%, rgba(8, 9, 11, 0.72) 60%, #08090B 100%)',
        }}
      />

      {/* Foreground Cinematic Content */}
      <div
        className={`relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex-1 flex flex-col ${alignCls} ${
          isPreview ? (previewDevice === 'mobile' ? 'justify-center py-12' : 'justify-center py-14') : verticalCls
        }`}
      >
        {hero.eyebrowText.trim() && (
          <motion.div
            initial={prefersReducedMotion || isPreview ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="inline-flex items-center gap-2.5 mb-4 sm:mb-5 px-3.5 py-1.5 rounded-md bg-[#100F0D]/85 border border-[#29221D]"
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
            />
            <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.24em] text-[#F5F2EF]">
              {hero.eyebrowText}
            </span>
          </motion.div>
        )}

        <motion.h1
          initial={prefersReducedMotion || isPreview ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          style={{ maxWidth: `${hero.headingMaxWidth}px` }}
          className={`font-black uppercase tracking-[-0.02em] text-[#F5F2EF] drop-shadow-[0_10px_28px_rgba(0,0,0,0.88)] ${headingCls}`}
        >
          <span className="block">
            {renderHighlightedLine(hero.headingLine1, hero.highlightedText, accent)}
          </span>
          {hero.headingLine2.trim() && (
            <span className="block mt-1">
              {renderHighlightedLine(hero.headingLine2, hero.highlightedText, accent)}
            </span>
          )}
        </motion.h1>

        {hero.description.trim() && (
          <motion.p
            initial={prefersReducedMotion || isPreview ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14, ease: 'easeOut' }}
            style={{ maxWidth: `${hero.descriptionMaxWidth}px` }}
            className="mt-4 sm:mt-5 text-sm sm:text-lg text-[#A49B93] font-medium leading-relaxed drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]"
          >
            {hero.description}
          </motion.p>
        )}

        {hero.supportingText.trim() && (
          <motion.p
            initial={prefersReducedMotion || isPreview ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, delay: 0.18 }}
            className="mt-2 text-xs font-bold uppercase tracking-[0.16em] text-[#A49B93]/90"
          >
            {hero.supportingText}
          </motion.p>
        )}

        {(hero.primaryButton.enabled || hero.secondaryButton.enabled) && (
          <motion.div
            initial={prefersReducedMotion || isPreview ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.22, ease: 'easeOut' }}
            style={{ gap: `${hero.buttonSpacing}px` }}
            className={`mt-7 sm:mt-9 flex flex-wrap items-center ${
              hero.contentAlignment === 'left'
                ? 'justify-start'
                : hero.contentAlignment === 'right'
                  ? 'justify-end'
                  : 'justify-center'
            } ${isPreview && previewDevice === 'mobile' ? 'flex-col w-full' : ''}`}
          >
            {hero.primaryButton.enabled &&
              resolveHeroCta(hero.primaryButton, 'primary', hero, isPreview, previewDevice === 'mobile')}
            {hero.secondaryButton.enabled &&
              resolveHeroCta(hero.secondaryButton, 'secondary', hero, isPreview, previewDevice === 'mobile')}
          </motion.div>
        )}
      </div>
    </section>
  );
}
