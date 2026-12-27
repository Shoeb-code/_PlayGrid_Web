'use client';

import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUp, ChevronDown, Compass, Gamepad2, Trophy, Users } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';
import { PlayfulMascot } from '@/components/three/PlayfulMascot';

interface FooterLinkGroup {
  id: string;
  title: string;
  links: { label: string; href: string }[];
}

const FOOTER_GROUPS: FooterLinkGroup[] = [
  {
    id: 'explore',
    title: 'Explore',
    links: [
      { label: 'All Games', href: '/games' },
      { label: 'Popular Games', href: '/games?sort=popular' },
      { label: 'New Games', href: '/games?sort=recent' },
      { label: 'Categories', href: '/#categories' },
      { label: 'Relax & Play', href: '/#relax-and-play' },
    ],
  },
  {
    id: 'multiplayer',
    title: 'Multiplayer',
    links: [
      { label: 'Multiplayer Games', href: '/category/multiplayer' },
      { label: 'Play With Friends', href: '/games/strike-sector-arena' },
      { label: 'Create / Join Room', href: '/games/strike-sector-arena' },
      { label: 'Leaderboards', href: '/leaderboards' },
    ],
  },
  {
    id: 'genres',
    title: 'Categories',
    links: [
      { label: '3D Games', href: '/category/3d-games' },
      { label: 'Racing', href: '/category/racing' },
      { label: 'Puzzle', href: '/category/puzzle' },
      { label: 'Arcade', href: '/category/arcade' },
    ],
  },
  {
    id: 'account',
    title: 'Account',
    links: [
      { label: 'Player Profile', href: '/profile' },
      { label: 'Login', href: '/login' },
      { label: 'Register', href: '/register' },
      { label: 'Admin Console', href: '/admin' },
    ],
  },
];

function FooterBrandEmblem() {
  return (
    <div className="w-9 h-9 rounded-xl bg-[#6E3218] border border-[#A75A32]/50 flex items-center justify-center shadow-[0_4px_0_#321509,0_8px_16px_-6px_rgba(110,50,24,0.6),inset_0_1px_0_rgba(245,242,239,0.22)]">
      <Gamepad2 className="w-4.5 h-4.5 text-[#F5F2EF]" />
    </div>
  );
}

export function Footer() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [openMobileGroup, setOpenMobileGroup] = useState<string>('explore');

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const currentYear = new Date().getFullYear();

  return (
    <footer
      aria-label="Site Footer"
      className="mt-20 bg-[#100F0D] border-t border-[#29221D] shadow-[0_-16px_44px_-24px_rgba(0,0,0,0.8)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 space-y-12">
        {/* Upper 3D Footer Hero Showcase */}
        <motion.div
          initial={prefersReducedMotion ? undefined : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="relative rounded-[2rem] bg-[#141210] border border-[#29221D] shadow-[0_24px_56px_-26px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(245,242,239,0.04)] overflow-hidden p-6 sm:p-8 lg:p-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-center gap-3">
                <FooterBrandEmblem />
                <div className="flex items-baseline gap-0.5">
                  <span className="text-xl font-black tracking-tight text-[#F5F2EF]">Play</span>
                  <span className="text-xl font-black tracking-tight text-[#A75A32]">Grid</span>
                </div>
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-[#321509]/80 border border-[#6E3218] text-[10px] font-extrabold uppercase tracking-widest text-[#F5F2EF]">
                  Instant Play
                </span>
              </div>

              <div className="space-y-2.5 max-w-xl">
                <h2 className="text-2xl sm:text-3xl lg:text-[2.15rem] font-black text-[#F5F2EF] tracking-tight leading-tight">
                  A Little Fun.{' '}
                  <span className="text-[#A75A32]">A Better Break.</span>
                </h2>
                <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed">
                  Discover exciting games, explore new adventures, and enjoy a little fun whenever you need it.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/games"
                  className="w-full sm:w-auto h-11 px-5 rounded-xl bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/50 text-[#F5F2EF] text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_4px_0_#321509,0_10px_22px_-8px_rgba(110,50,24,0.55),inset_0_1px_0_rgba(245,242,239,0.22)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141210]"
                >
                  <Compass className="w-4 h-4" />
                  Explore All Games
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/category/multiplayer"
                  className="w-full sm:w-auto h-11 px-5 rounded-xl bg-[#100F0D] hover:bg-[#191512] border border-[#29221D] hover:border-[#6E3218] text-[#F5F2EF] hover:text-[#A75A32] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_3px_0_#08090B] hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                >
                  <Users className="w-4 h-4 text-[#A75A32]" />
                  Play Multiplayer
                </Link>
              </div>
            </div>

            {/* 3D Mascot Pedestal */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[320px] rounded-[1.75rem] bg-[#100F0D] border border-[#29221D] shadow-[0_22px_44px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(245,242,239,0.04)] p-4 flex flex-col items-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 bottom-7 h-8 rounded-[100%] bg-[#6E3218]/25 blur-md"
                />
                <PlayfulMascot
                  variant="blue"
                  animation="wave"
                  size="lg"
                  className="mx-auto"
                />
                <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#141210] border border-[#6E3218]/60 text-[11px] font-bold text-[#F5F2EF]">
                  Zero downloads · Ready in seconds
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Main Navigation Columns + Community Action Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Multi-Column Links (Collapsible on Mobile, Always Open on sm+) */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6">
            {FOOTER_GROUPS.map((group) => {
              const isOpen = openMobileGroup === group.id;
              return (
                <div
                  key={group.id}
                  className="border-b sm:border-b-0 border-[#29221D] pb-3 sm:pb-0"
                >
                  {/* Mobile Accordion Header */}
                  <button
                    type="button"
                    onClick={() => setOpenMobileGroup(isOpen ? '' : group.id)}
                    aria-expanded={isOpen}
                    className="sm:hidden w-full py-2 flex items-center justify-between text-left text-xs font-black uppercase tracking-widest text-[#F5F2EF] cursor-pointer"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#A75A32] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* Tablet/Desktop Column Heading */}
                  <h3 className="hidden sm:block text-xs font-black uppercase tracking-widest text-[#F5F2EF] mb-3.5">
                    {group.title}
                  </h3>

                  <ul
                    className={`space-y-2.5 text-sm ${
                      isOpen ? 'block pt-1 pb-2 sm:py-0' : 'hidden sm:block'
                    }`}
                  >
                    {group.links.map((item) => (
                      <li key={`${group.id}-${item.label}`}>
                        <Link
                          href={item.href}
                          className="inline-flex items-center py-0.5 text-[#A49B93] hover:text-[#A75A32] font-medium transition-all duration-200 hover:translate-x-0.5 focus:outline-none focus-visible:text-[#A75A32] focus-visible:underline"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Real Community & Room Discovery Card */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl bg-[#141210] border border-[#29221D] shadow-[0_14px_30px_-18px_rgba(0,0,0,0.8)] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest text-[#A75A32]">
                    Better Together
                  </span>
                  <h3 className="text-base font-black text-[#F5F2EF] tracking-tight">
                    Jump Into a Match
                  </h3>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#100F0D] border border-[#29221D] shadow-sm flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-[#A75A32]" />
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#A49B93] leading-relaxed">
                Start a private Colyseus room with friends or see how your scores stack up on global rankings.
              </p>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-2">
                <Link
                  href="/games/strike-sector-arena"
                  className="h-10 px-4 rounded-xl bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/50 text-[#F5F2EF] text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_3px_0_#321509,0_8px_16px_-4px_rgba(110,50,24,0.45)] hover:-translate-y-0.5 transition-all"
                >
                  Open Multiplayer Room
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/leaderboards"
                  className="h-10 px-4 rounded-xl bg-[#100F0D] hover:bg-[#191512] border border-[#29221D] hover:border-[#6E3218] text-[#F5F2EF] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  View Global Leaderboards
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="border-t border-[#29221D] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A49B93]">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-left">
            <span className="font-semibold text-[#F5F2EF]">
              © {currentYear} PlayGrid. All rights reserved.
            </span>
            <span className="hidden sm:inline text-[#29221D]" aria-hidden="true">
              •
            </span>
            <span>Babylon.js 3D · Phaser 3 · Colyseus Multiplayer</span>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Back to top"
            className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#141210] hover:bg-[#191512] border border-[#29221D] hover:border-[#6E3218] text-[#F5F2EF] hover:text-[#A75A32] font-bold shadow-xs hover:-translate-y-0.5 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
