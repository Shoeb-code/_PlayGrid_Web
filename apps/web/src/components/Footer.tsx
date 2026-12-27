'use client';

import {
  createDefaultSiteFooterConfig,
  type FooterNavLinkItem,
  type FooterSocialPlatform,
  type SiteFooterConfig,
} from '@playgrid/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  Compass,
  Github,
  Globe,
  MessageSquare,
  Share2,
  Tv,
  Users,
  Youtube,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { fetchPublishedFooterSafe } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const FOOTER_EASE = [0.22, 1, 0.36, 1] as const;

function FooterBrandEmblem3D({ customLogoUrl }: { customLogoUrl?: string }) {
  if (customLogoUrl?.trim()) {
    return (
      <div className="w-10 h-10 rounded-xl bg-[#141210] border border-[#29221D] p-1 flex items-center justify-center shadow-[0_4px_0_#08090B]">
        <img
          src={customLogoUrl}
          alt="PlayGrid Brand Mark"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }
  return (
    <div
      className="relative w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
      style={{
        background: 'linear-gradient(180deg, #1E1A16 0%, #141210 60%, #100F0D 100%)',
        border: '1px solid #29221D',
        boxShadow:
          '0 4px 0 #08090B, 0 8px 18px -4px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(245, 242, 239, 0.14)',
      }}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="w-6 h-6">
        <defs>
          <linearGradient id="pg-footer-emblem-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A75A32" />
            <stop offset="100%" stopColor="#6E3218" />
          </linearGradient>
          <linearGradient id="pg-footer-emblem-side" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#51230F" />
            <stop offset="100%" stopColor="#321509" />
          </linearGradient>
        </defs>
        <polygon points="12,3 20.5,7.8 12,12.6 3.5,7.8" fill="url(#pg-footer-emblem-top)" />
        <polygon points="3.5,7.8 12,12.6 12,21 3.5,16.2" fill="url(#pg-footer-emblem-side)" />
        <polygon points="20.5,7.8 12,12.6 12,21 20.5,16.2" fill="#181411" stroke="#29221D" strokeWidth="0.6" />
        <polygon points="14.5,13.6 18.2,11.6 18.2,15.6 14.5,17.6" fill="#A75A32" />
      </svg>
    </div>
  );
}

function renderSocialIcon(platform: FooterSocialPlatform) {
  switch (platform) {
    case 'discord':
      return <MessageSquare className="w-4 h-4" />;
    case 'youtube':
      return <Youtube className="w-4 h-4" />;
    case 'twitch':
      return <Tv className="w-4 h-4" />;
    case 'github':
      return <Github className="w-4 h-4" />;
    case 'x':
      return <Share2 className="w-4 h-4" />;
    case 'globe':
    default:
      return <Globe className="w-4 h-4" />;
  }
}

function renderHighlightedHeading(heading: string, highlight: string) {
  const token = highlight.trim();
  if (!token) return heading;
  const idx = heading.toLowerCase().indexOf(token.toLowerCase());
  if (idx === -1) return heading;
  return (
    <>
      {heading.slice(0, idx)}
      <span className="text-[#A75A32]">{heading.slice(idx, idx + token.length)}</span>
      {heading.slice(idx + token.length)}
    </>
  );
}

export function Footer({
  initialConfig,
  configOverride,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  initialConfig?: SiteFooterConfig | null;
  configOverride?: SiteFooterConfig | null;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { user } = useAuthStore();
  const footerRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(true);
  const [openMobileGroup, setOpenMobileGroup] = useState<string>('explore');

  const liveQuery = useQuery({
    queryKey: ['site-footer-cms'],
    queryFn: fetchPublishedFooterSafe,
    initialData: initialConfig ?? undefined,
    enabled: !isPreview,
    staleTime: 30_000,
  });

  const cfg: SiteFooterConfig = useMemo(
    () =>
      configOverride ??
      liveQuery.data ??
      initialConfig ??
      createDefaultSiteFooterConfig(),
    [configOverride, liveQuery.data, initialConfig]
  );

  // Pause idle CSS animations when footer is scrolled outside the viewport
  useEffect(() => {
    if (!footerRef.current || isPreview) return;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.04 }
    );
    obs.observe(footerRef.current);
    return () => obs.disconnect();
  }, [isPreview]);

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const animEnabled =
    cfg.enableAnimations &&
    !prefersReducedMotion &&
    cfg.animationIntensity !== 'minimal' &&
    inView &&
    !isPreview;

  const isMobilePreview = isPreview && previewDevice === 'mobile';
  const isTabletPreview = isPreview && previewDevice === 'tablet';

  const scrollToTop = () => {
    if (isPreview) return;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const displayYear =
    cfg.copyrightYearMode === 'custom' && cfg.customCopyrightYear.trim()
      ? cfg.customCopyrightYear.trim()
      : String(new Date().getFullYear());

  const visibleGroups = cfg.navGroups
    .map((group) => ({
      ...group,
      links: group.links.filter((link: FooterNavLinkItem) => {
        if (!link.enabled) return false;
        switch (link.visibilityRule) {
          case 'admin':
            return !isPreview && user?.role === 'admin';
          case 'authenticated':
            return Boolean(user);
          case 'guest':
            return !user;
          case 'always':
          default:
            return true;
        }
      }),
    }))
    .filter((group) => group.links.length > 0);

  const activeSocials = cfg.socialLinks.filter((s) => s.enabled && s.url.trim());
  const activeLegals = cfg.legalLinks.filter((l) => l.enabled && l.href.trim());

  const footerBgCls =
    cfg.footerBackground === 'charcoal'
      ? 'bg-[#100F0D]'
      : cfg.footerBackground === 'gradient-bronze'
        ? 'bg-[linear-gradient(180deg,#08090B_0%,#14100E_48%,#08090B_100%)]'
        : 'bg-[#08090B]';

  const sceneBgCls =
    cfg.sceneBackground === 'bronze-studio'
      ? 'bg-[radial-gradient(ellipse_at_54%_48%,rgba(167,90,50,0.22)_0%,rgba(20,16,14,0.6)_54%,transparent_80%)]'
      : cfg.sceneBackground === 'matte-dark'
        ? 'bg-[radial-gradient(ellipse_at_54%_48%,rgba(41,34,29,0.35)_0%,rgba(16,15,13,0.4)_58%,transparent_82%)]'
        : 'bg-[radial-gradient(ellipse_at_54%_48%,rgba(110,50,24,0.24)_0%,rgba(16,15,13,0.48)_56%,transparent_80%)]';

  const panelBorderCls =
    cfg.borderIntensity === 'bold'
      ? 'border-[#6E3218]/80'
      : cfg.borderIntensity === 'subtle'
        ? 'border-[#29221D]/70'
        : 'border-[#29221D]';

  const spacingCls =
    cfg.footerSpacing === 'compact'
      ? 'pt-10 pb-6 space-y-9'
      : cfg.footerSpacing === 'spacious'
        ? 'pt-16 pb-10 space-y-14'
        : 'pt-14 pb-8 space-y-12';

  const navSpaceCls =
    cfg.navSpacing === 'tight'
      ? 'space-y-1.5'
      : cfg.navSpacing === 'airy'
        ? 'space-y-3'
        : 'space-y-2.5';

  const sceneSizeCls =
    cfg.imageSize === 'compact'
      ? 'h-[260px] sm:h-[300px]'
      : cfg.imageSize === 'standard'
        ? 'h-[290px] sm:h-[340px]'
        : 'h-[310px] sm:h-[380px]';

  const mascotSrc = isMobilePreview
    ? cfg.mobileArtwork || cfg.mascotArtwork
    : cfg.mascotArtwork || cfg.desktopArtwork;

  const breathDur = cfg.animationIntensity === 'lively' ? '4.4s' : '6s';
  const floatDur = cfg.animationIntensity === 'lively' ? '3.8s' : '5.2s';

  return (
    <footer
      ref={footerRef}
      aria-label="Site Footer"
      className={`mt-20 ${footerBgCls} border-t ${panelBorderCls} shadow-[0_-22px_54px_-28px_rgba(0,0,0,0.95)]`}
    >
      <style>{`
        @keyframes pgFooterMascotBreath {
          0%, 100% { transform: translateY(0px) scaleY(1); }
          50% { transform: translateY(-4px) scaleY(1.01); }
        }
        @keyframes pgFooterCtrlFloat {
          0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
          50% { transform: translateY(-7px) rotate(1.5deg); }
        }
        @keyframes pgFooterAccFloat {
          0%, 100% { transform: translateY(0px) rotate(1deg); }
          50% { transform: translateY(-5px) rotate(-1.5deg); }
        }
      `}</style>

      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${spacingCls}`}>
        {/* =================================================================
            1. UPPER 3D FOOTER HERO: Brand CTA (Left) + Open 3D Mascot Scene (Right)
           ================================================================= */}
        <motion.div
          initial={
            cfg.enableAnimations && !prefersReducedMotion && !isPreview
              ? { opacity: 0, y: 18 }
              : false
          }
          whileInView={
            cfg.enableAnimations && !prefersReducedMotion && !isPreview
              ? { opacity: 1, y: 0 }
              : undefined
          }
          viewport={{ once: true, amount: 0.14 }}
          transition={{ duration: 0.5, ease: FOOTER_EASE }}
          className={`relative rounded-[1.75rem] bg-[linear-gradient(135deg,#151210_0%,#0F0D0C_52%,#0B0A09_100%)] border ${panelBorderCls} shadow-[0_28px_64px_-26px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(245,242,239,0.06)] overflow-hidden p-6 sm:p-8 lg:px-11 lg:py-9`}
        >
          {/* Subtle top copper metallic bevel hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#A75A32]/65 to-transparent"
          />

          <div
            className={`grid gap-8 lg:gap-10 items-center ${
              isMobilePreview || isTabletPreview
                ? 'grid-cols-1'
                : 'grid-cols-1 lg:grid-cols-12'
            }`}
          >
            {/* Left Side: Brand Cube Logo, Instant Play Badge, Editorial Heading & 3D CTAs */}
            <div className={`${isMobilePreview || isTabletPreview ? '' : 'lg:col-span-6'} space-y-5`}>
              <div className="flex flex-wrap items-center gap-3">
                <FooterBrandEmblem3D
                  customLogoUrl={
                    cfg.brandLogoMode === 'custom-image' ? cfg.customLogoUrl : undefined
                  }
                />
                <div className="flex items-baseline gap-0.5">
                  <span className="text-xl font-black tracking-tight text-[#F5F2EF]">
                    {cfg.brandName.slice(0, 4)}
                  </span>
                  <span className="text-xl font-black tracking-tight text-[#A75A32]">
                    {cfg.brandName.slice(4)}
                  </span>
                </div>
                {cfg.heroEyebrow.trim() && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#321509]/85 border border-[#6E3218] text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#F5F2EF]">
                    {cfg.heroEyebrow}
                  </span>
                )}
              </div>

              <div className="space-y-3 max-w-xl">
                <h2 className="text-2xl sm:text-3xl lg:text-[2.35rem] font-black text-[#F5F2EF] tracking-tight leading-[1.08]">
                  {renderHighlightedHeading(cfg.heroHeading, cfg.heroHeadingHighlight)}
                </h2>
                {cfg.heroDescription.trim() && (
                  <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
                    {cfg.heroDescription}
                  </p>
                )}
              </div>

              {(cfg.primaryCtaVisible || cfg.secondaryCtaVisible) && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {cfg.primaryCtaVisible && (
                    <Link
                      href={cfg.primaryCtaHref || '/games'}
                      onClick={isPreview ? (e) => e.preventDefault() : undefined}
                      className="w-full sm:w-auto h-11 px-5 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/70 text-[#F5F2EF] text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_4px_0_#321509,0_12px_24px_-6px_rgba(110,50,24,0.6),inset_0_1px_0_rgba(245,242,239,0.2)] hover:-translate-y-0.5 active:translate-y-[1px] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                    >
                      <Compass className="w-4 h-4" />
                      <span>{cfg.primaryCtaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}

                  {cfg.secondaryCtaVisible && (
                    <Link
                      href={cfg.secondaryCtaHref || '/#play-with-friends'}
                      onClick={isPreview ? (e) => e.preventDefault() : undefined}
                      className="w-full sm:w-auto h-11 px-5 rounded-xl bg-[#100F0D] hover:bg-[#191512] border border-[#29221D] hover:border-[#6E3218] text-[#F5F2EF] hover:text-[#A75A32] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_3px_0_#08090B] hover:-translate-y-0.5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                    >
                      <Users className="w-4 h-4 text-[#A75A32]" />
                      <span>{cfg.secondaryCtaLabel}</span>
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* Right Side: Open 3D Robot Mascot + Floating Controller + Gaming Accessories (No Boxed Card!) */}
            <div className={`${isMobilePreview || isTabletPreview ? '' : 'lg:col-span-6'} relative flex items-center justify-center`}>
              <div className={`relative w-full max-w-[490px] ${sceneSizeCls} flex items-end justify-center overflow-visible`}>
                {/* Warm Copper Rim Aura Blending Seamlessly into Dark Footer */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 rounded-[2rem] ${sceneBgCls}`}
                />

                {/* Ground Contact Shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-12 bottom-2 h-9 rounded-[100%] bg-black/85 blur-lg"
                />

                {/* Layer 1: Staggered-Depth Floating 3D Gaming Headset & D20 Token */}
                {cfg.accessoryArtwork.trim() && (
                  <div className="pointer-events-none absolute top-[6%] right-[4%] sm:right-[7%] z-10 w-[34%] max-w-[160px]">
                    <div
                      style={{
                        animation: animEnabled
                          ? `pgFooterAccFloat ${floatDur} ease-in-out infinite`
                          : undefined,
                      }}
                      className="will-change-transform"
                    >
                      <img
                        src={cfg.accessoryArtwork}
                        alt="Floating 3D copper gaming headphones"
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="w-full h-auto object-contain drop-shadow-[0_16px_24px_rgba(0,0,0,0.88)] select-none"
                      />
                    </div>
                  </div>
                )}

                {/* Layer 2: PlayGrid Official 3D Robot Mascot on Dark Obsidian & Copper Platform */}
                <div
                  style={{
                    animation: animEnabled
                      ? `pgFooterMascotBreath ${breathDur} ease-in-out infinite`
                      : undefined,
                  }}
                  className="relative z-20 w-full h-full flex items-end justify-center will-change-transform"
                >
                  <picture className="w-full h-full flex items-end justify-center">
                    <source media="(max-width: 639px)" srcSet={cfg.mobileArtwork} />
                    <img
                      src={mascotSrc}
                      alt="PlayGrid 3D robot mascot in brushed copper armor"
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      style={{
                        objectPosition: `${cfg.imagePositionX}% ${cfg.imagePositionY}%`,
                      }}
                      className="h-full w-auto max-w-full object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.92)] select-none"
                    />
                  </picture>
                </div>

                {/* Layer 3: Foreground Floating Stylized 3D Gaming Controller */}
                {cfg.controllerArtwork.trim() && (
                  <div className="pointer-events-none absolute bottom-[12%] left-[2%] sm:left-[5%] z-30 w-[38%] max-w-[185px]">
                    <div
                      style={{
                        animation: animEnabled
                          ? `pgFooterCtrlFloat ${floatDur} ease-in-out infinite`
                          : undefined,
                      }}
                      className="relative will-change-transform"
                    >
                      <div
                        aria-hidden="true"
                        className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 w-[76%] h-3 rounded-[100%] bg-black/80 blur-sm"
                      />
                      <img
                        src={cfg.controllerArtwork}
                        alt="Floating 3D PlayGrid gaming controller"
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="relative w-full h-auto object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.92)] select-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* =================================================================
            2. NAVIGATION COLUMNS & MULTIPLAYER FEATURE PANEL
           ================================================================= */}
        <div
          className={`grid gap-8 lg:gap-10 items-start ${
            isMobilePreview
              ? 'grid-cols-1'
              : isTabletPreview
                ? 'grid-cols-1'
                : 'grid-cols-1 lg:grid-cols-12'
          }`}
        >
          {/* Dimensional Navigation Groups */}
          <div
            className={`${
              isMobilePreview || isTabletPreview ? '' : cfg.multiplayerPanel.visible ? 'lg:col-span-8' : 'lg:col-span-12'
            } grid gap-4 sm:gap-6 ${
              isMobilePreview
                ? 'grid-cols-2'
                : isTabletPreview
                  ? 'grid-cols-2'
                  : 'grid-cols-2 md:grid-cols-4'
            }`}
          >
            {visibleGroups.map((group) => {
              const useAccordion =
                cfg.responsiveMode === 'auto-accordion' && !isMobilePreview;
              const isOpen = openMobileGroup === group.id;

              return (
                <div
                  key={group.id}
                  className={`border-b sm:border-b-0 border-[#29221D]/80 pb-3 sm:pb-0 ${
                    isMobilePreview ? '!border-b-0 pb-0' : ''
                  }`}
                >
                  {useAccordion && (
                    <button
                      type="button"
                      onClick={() => setOpenMobileGroup(isOpen ? '' : group.id)}
                      aria-expanded={isOpen}
                      className="sm:hidden w-full py-1.5 flex items-center justify-between text-left text-xs font-black uppercase tracking-[0.18em] text-[#F5F2EF] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#A75A32]" />
                        {group.title}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#A75A32] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  )}

                  <h3
                    className={`${
                      useAccordion ? 'hidden sm:flex' : 'flex'
                    } items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-[#F5F2EF] mb-4`}
                  >
                    <span className="w-2 h-2 rounded-sm bg-[#A75A32] rotate-45" aria-hidden="true" />
                    <span>{group.title}</span>
                  </h3>

                  <ul
                    className={`${navSpaceCls} text-sm ${
                      useAccordion
                        ? isOpen
                          ? 'block pt-1 pb-2 sm:py-0'
                          : 'hidden sm:block'
                        : 'block'
                    }`}
                  >
                    {group.links.map((item) => (
                      <li key={`${group.id}-${item.id}`}>
                        <Link
                          href={item.href}
                          onClick={isPreview ? (e) => e.preventDefault() : undefined}
                          className="group/link inline-flex items-center gap-1.5 py-0.5 text-[#A49B93] hover:text-[#F5F2EF] font-medium transition-colors focus:outline-none focus-visible:text-[#A75A32]"
                        >
                          <span className="group-hover/link:text-[#A75A32] transition-colors">
                            {item.label}
                          </span>
                          <ArrowRight className="w-3 h-3 text-[#A75A32] opacity-0 -translate-x-1 group-hover/link:opacity-100 group-hover/link:translate-x-0 transition-all" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Dimensional "Jump Into a Match" Multiplayer Feature Panel */}
          {cfg.multiplayerPanel.visible && (
            <div className={isMobilePreview || isTabletPreview ? '' : 'lg:col-span-4'}>
              <div
                className={`group/mp relative rounded-2xl bg-[linear-gradient(180deg,#161311_0%,#110F0D_100%)] border ${panelBorderCls} hover:border-[#6E3218] shadow-[0_20px_44px_-22px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(245,242,239,0.06)] hover:-translate-y-0.5 p-5 space-y-4 transition-all duration-300`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    {cfg.multiplayerPanel.eyebrow.trim() && (
                      <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#A75A32]">
                        <span className="w-2 h-2 rounded-full bg-[#A75A32]" aria-hidden="true" />
                        <span>{cfg.multiplayerPanel.eyebrow}</span>
                      </div>
                    )}
                    <h3 className="text-lg font-black text-[#F5F2EF] tracking-tight">
                      {cfg.multiplayerPanel.heading}
                    </h3>
                  </div>

                  {/* Sculpted 3D Copper Trophy Asset */}
                  <div className="w-12 h-12 rounded-xl bg-[#0B0A09] border border-[#29221D] p-1 flex items-center justify-center shrink-0 shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]">
                    <img
                      src={cfg.multiplayerPanel.trophyArtwork || '/footer/footer-trophy.webp'}
                      alt="3D Copper Championship Trophy"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-contain group-hover/mp:scale-110 transition-transform duration-300"
                    />
                  </div>
                </div>

                {cfg.multiplayerPanel.description.trim() && (
                  <p className="text-xs sm:text-sm text-[#A49B93] leading-relaxed">
                    {cfg.multiplayerPanel.description}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5">
                  <Link
                    href={cfg.multiplayerPanel.primaryButtonHref || '/games/strike-sector-arena'}
                    onClick={isPreview ? (e) => e.preventDefault() : undefined}
                    className="h-10 px-4 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/70 text-[#F5F2EF] text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_3px_0_#321509,0_10px_18px_-6px_rgba(110,50,24,0.55)] hover:-translate-y-0.5 transition-all"
                  >
                    <span>{cfg.multiplayerPanel.primaryButtonLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href={cfg.multiplayerPanel.secondaryButtonHref || '/leaderboards'}
                    onClick={isPreview ? (e) => e.preventDefault() : undefined}
                    className="h-10 px-4 rounded-xl bg-[#08090B] hover:bg-[#191512] border border-[#29221D] hover:border-[#6E3218] text-[#F5F2EF] hover:text-[#A75A32] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>{cfg.multiplayerPanel.secondaryButtonLabel}</span>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* =================================================================
            3. MINIMAL BOTTOM FOOTER BAR
           ================================================================= */}
        <div className="border-t border-[#29221D] pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#A49B93]">
          {/* Left: Dynamic Copyright & Optional Tagline */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3.5 text-center md:text-left">
            <span className="font-semibold text-[#F5F2EF]">
              © {displayYear} {cfg.copyrightText}
            </span>
            {cfg.tagline.trim() && (
              <>
                <span className="hidden sm:inline text-[#29221D]" aria-hidden="true">
                  •
                </span>
                <span className="text-[#A49B93] italic">{cfg.tagline}</span>
              </>
            )}
          </div>

          {/* Right: Legal Links, Configured Active Social Accounts & Back to Top */}
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-4 sm:gap-5">
            {activeLegals.length > 0 && (
              <nav aria-label="Legal Navigation" className="flex flex-wrap items-center gap-4">
                {activeLegals.map((leg) => (
                  <Link
                    key={leg.id}
                    href={leg.href}
                    onClick={isPreview ? (e) => e.preventDefault() : undefined}
                    className="text-[#A49B93] hover:text-[#A75A32] font-medium transition-colors"
                  >
                    {leg.label}
                  </Link>
                ))}
              </nav>
            )}

            {activeSocials.length > 0 && (
              <div className="flex items-center gap-2">
                {activeSocials.map((soc) => (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={soc.label}
                    title={soc.label}
                    className="w-8 h-8 rounded-lg bg-[#141210] border border-[#29221D] hover:border-[#A75A32] text-[#A49B93] hover:text-[#A75A32] flex items-center justify-center transition-colors"
                  >
                    {renderSocialIcon(soc.platform)}
                  </a>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141210] hover:bg-[#191512] border border-[#29221D] hover:border-[#6E3218] text-[#F5F2EF] hover:text-[#A75A32] font-bold hover:-translate-y-0.5 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
            >
              <span>Back to top</span>
              <ArrowUp className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
