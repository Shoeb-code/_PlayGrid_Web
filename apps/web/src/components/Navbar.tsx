'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameSearch } from '@/components/GameSearch';
import { useAuthStore } from '@/store/useAuthStore';

type NavId = 'home' | 'explore' | 'categories' | 'leaderboard';

interface NavItem {
  id: NavId;
  label: string;
  href: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', href: '/' },
  { id: 'explore', label: 'Explore', href: '/games' },
  { id: 'categories', label: 'Categories', href: '/#categories' },
  { id: 'leaderboard', label: 'Leaderboard', href: '/leaderboards' },
];

/** Sculpted 3D hardware PlayGrid emblem in machined obsidian & Burnt Copper (#6E3218) */
function BrandEmblem3D() {
  return (
    <div
      className="relative w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 group-active:translate-y-0.5"
      style={{
        background: 'linear-gradient(180deg, #1E1A16 0%, #141210 60%, #100F0D 100%)',
        border: '1px solid #29221D',
        boxShadow:
          '0 4px 0 #08090B, 0 8px 18px -4px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(245, 242, 239, 0.14)',
      }}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="w-6 h-6">
        <defs>
          <linearGradient id="pg-emblem-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A75A32" />
            <stop offset="100%" stopColor="#6E3218" />
          </linearGradient>
          <linearGradient id="pg-emblem-side" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#51230F" />
            <stop offset="100%" stopColor="#321509" />
          </linearGradient>
        </defs>
        {/* Top isometric plate */}
        <polygon points="12,3 20.5,7.8 12,12.6 3.5,7.8" fill="url(#pg-emblem-top)" />
        {/* Left extruded side */}
        <polygon points="3.5,7.8 12,12.6 12,21 3.5,16.2" fill="url(#pg-emblem-side)" />
        {/* Right dark bronze side */}
        <polygon points="20.5,7.8 12,12.6 12,21 20.5,16.2" fill="#181411" stroke="#29221D" strokeWidth="0.6" />
        {/* Tactile control core */}
        <polygon points="14.5,13.6 18.2,11.6 18.2,15.6 14.5,17.6" fill="#A75A32" />
      </svg>
    </div>
  );
}

/** 3D hardware-styled navigation icons keeping one strict dark charcoal + Burnt Copper (#6E3218) palette */
function NavIcon3D({ id, active }: { id: NavId; active: boolean }) {
  const face = active ? '#A75A32' : '#A49B93';
  const bevel = active ? '#6E3218' : '#3C332C';
  const hi = active ? '#F5F2EF' : '#C9C0B8';

  switch (id) {
    case 'home':
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <polygon points="10,2.2 18,8.5 10,11.4 2,8.5" fill={hi} />
          <polygon points="3.8,9 10,11.2 10,17.8 3.8,15.6" fill={face} />
          <polygon points="16.2,9 10,11.2 10,17.8 16.2,15.6" fill={bevel} />
        </svg>
      );
    case 'explore':
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <polygon points="10,2.2 17.5,6.2 10,10.2 2.5,6.2" fill={hi} />
          <polygon points="2.5,10 10,14 17.5,10 17.5,13.8 10,17.8 2.5,13.8" fill={bevel} />
          <polygon points="2.5,6.2 10,10.2 10,14 2.5,10" fill={face} />
        </svg>
      );
    case 'categories':
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <rect x="2.5" y="2.5" width="6.2" height="6.2" rx="1.2" fill={hi} />
          <rect x="2.5" y="7.5" width="6.2" height="1.8" rx="0.6" fill={bevel} />
          <rect x="11.3" y="2.5" width="6.2" height="6.2" rx="1.2" fill={face} />
          <rect x="2.5" y="11.3" width="6.2" height="6.2" rx="1.2" fill={face} />
          <rect x="11.3" y="11.3" width="6.2" height="6.2" rx="1.2" fill={hi} />
        </svg>
      );
    case 'leaderboard':
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
          <rect x="7.5" y="3" width="5" height="14" rx="1" fill={hi} />
          <rect x="2.5" y="8" width="4" height="9" rx="1" fill={face} />
          <rect x="13.5" y="10.5" width="4" height="6.5" rx="1" fill={bevel} />
        </svg>
      );
  }
}

function SearchIcon3D({ active = false }: { active?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
      <circle
        cx="8.8"
        cy="8.8"
        r="5.2"
        fill="#08090B"
        stroke={active ? '#A75A32' : '#A49B93'}
        strokeWidth="2.1"
      />
      <circle cx="7.4" cy="7.3" r="1.4" fill="#F5F2EF" fillOpacity="0.45" />
      <path d="M12.9 12.9 L17.2 17.2" stroke={active ? '#A75A32' : '#F5F2EF'} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function ProfileIcon3D({ active = false }: { active?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
      <circle cx="10" cy="6.6" r="3.4" fill={active ? '#A75A32' : '#F5F2EF'} />
      <path
        d="M3.6 17 C3.6 13.4 6.4 11.4 10 11.4 C13.6 11.4 16.4 13.4 16.4 17 Z"
        fill={active ? '#6E3218' : '#A49B93'}
      />
    </svg>
  );
}

function PlayIcon3D() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="w-3.5 h-3.5 shrink-0">
      <polygon points="4,2 14,8 4,14" fill="#F5F2EF" />
      <polygon points="4,8 14,8 4,14" fill="#321509" fillOpacity="0.35" />
    </svg>
  );
}

function HamburgerIcon3D({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-[18px] h-[18px]">
        <path d="M5 5 L15 15 M15 5 L5 15" stroke="#F5F2EF" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-[18px] h-[18px]">
      <rect x="3" y="4.2" width="14" height="2.4" rx="1" fill="#F5F2EF" />
      <rect x="3" y="8.8" width="14" height="2.4" rx="1" fill="#A75A32" />
      <rect x="3" y="13.4" width="14" height="2.4" rx="1" fill="#A49B93" />
    </svg>
  );
}

export function Navbar() {
  const pathname = usePathname() || '/';
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { user, logout } = useAuthStore();

  const [scrolled, setScrolled] = useState(false);
  const [activeHash, setActiveHash] = useState('');
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const searchPanelRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Play Now launches the game currently being viewed (/games/[slug]) or flagship 3D runner
  const playNowHref = useMemo(() => {
    const match = pathname.match(/^\/games\/([^/]+)$/);
    if (match?.[1]) return `/play/${match[1]}`;
    return '/play/stratos-runner-3d';
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash || '');
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchPanelRef.current && !searchPanelRef.current.contains(target)) {
        setDesktopSearchOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopSearchOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
        setMobileSearchOpen(false);
      }
      const tag = (e.target as HTMLElement | null)?.tagName || '';
      if (
        (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) &&
        !['INPUT', 'TEXTAREA', 'SELECT', 'CANVAS'].includes(tag)
      ) {
        if (window.innerWidth >= 1024) {
          e.preventDefault();
          setDesktopSearchOpen(true);
          setProfileOpen(false);
        }
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setProfileOpen(false);
    setDesktopSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const isNavActive = (item: NavItem): boolean => {
    if (item.id === 'home') {
      return pathname === '/' && activeHash !== '#categories';
    }
    if (item.id === 'explore') {
      return pathname.startsWith('/games') || pathname.startsWith('/play');
    }
    if (item.id === 'categories') {
      return (pathname === '/' && activeHash === '#categories') || pathname.startsWith('/category/');
    }
    if (item.id === 'leaderboard') {
      return pathname.startsWith('/leaderboards');
    }
    return false;
  };

  const handleNavClick = (item: NavItem) => {
    if (item.href === '/#categories') setActiveHash('#categories');
    else if (item.href === '/') setActiveHash('');
    setMobileMenuOpen(false);
  };

  const userInitial = (user?.displayName || user?.username || 'P').charAt(0).toUpperCase();

  const isHomepageTop = pathname === '/' && !scrolled;

  return (
    <header
      className="sticky top-0 z-40 w-full select-none transition-all duration-300"
      style={
        isHomepageTop
          ? {
              background: 'linear-gradient(180deg, rgba(8, 9, 11, 0.80) 0%, rgba(16, 15, 13, 0.46) 100%)',
              borderBottom: '1px solid rgba(41, 34, 29, 0.55)',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 8px 24px -12px rgba(0, 0, 0, 0.5)',
            }
          : {
              background: 'linear-gradient(180deg, #191613 0%, #141210 58%, #100F0D 100%)',
              borderBottom: '1px solid #29221D',
              boxShadow: scrolled
                ? '0 18px 38px -12px rgba(0, 0, 0, 0.9), inset 0 1px 0 rgba(245, 242, 239, 0.08)'
                : '0 10px 26px -12px rgba(0, 0, 0, 0.75), inset 0 1px 0 rgba(245, 242, 239, 0.05)',
            }
      }
    >
      {/* Top precision copper metallic highlight edge */}
      <div
        aria-hidden="true"
        className="h-[1px] w-full"
        style={{ background: 'linear-gradient(90deg, #29221D 0%, #A75A32 50%, #29221D 100%)', opacity: 0.75 }}
      />

      <div
        className={`max-w-7xl mx-auto px-3 sm:px-5 lg:px-8 flex items-center justify-between gap-2 lg:gap-4 transition-[height] duration-200 ${
          scrolled ? 'h-[60px]' : 'h-[68px]'
        }`}
      >
        {/* LEFT: 3D PlayGrid Logo & Brand Name */}
        <Link
          href="/"
          onClick={() => setActiveHash('')}
          className="flex items-center gap-2.5 group shrink-0 rounded-lg pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
        >
          <BrandEmblem3D />
          <div className="flex items-baseline tracking-tight">
            <span className="text-[18px] sm:text-[19px] font-black text-[#F5F2EF]">PLAY</span>
            <span className="text-[18px] sm:text-[19px] font-black text-[#A75A32]">GRID</span>
          </div>
        </Link>

        {/* CENTER: Hardware-Docked Desktop & Tablet Landscape Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-1 xl:gap-1.5 px-1.5 py-1 rounded-xl bg-[#08090B] border border-[#29221D] shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)]"
        >
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item);
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => handleNavClick(item)}
                className={`relative flex items-center gap-2 px-3 xl:px-4 py-2 rounded-lg text-[13px] font-bold tracking-wide transition-all duration-150 will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] ${
                  active
                    ? 'text-[#F5F2EF]'
                    : 'text-[#A49B93] hover:text-[#F5F2EF] hover:-translate-y-[1px] hover:bg-[#191613] active:translate-y-0'
                }`}
                style={
                  active
                    ? {
                        background: 'linear-gradient(180deg, #1E1916 0%, #141210 100%)',
                        border: '1px solid #29221D',
                        boxShadow:
                          '0 3px 8px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(245, 242, 239, 0.09)',
                      }
                    : { border: '1px solid transparent' }
                }
              >
                <NavIcon3D id={item.id} active={active} />
                <span>{item.label}</span>
                {active && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : 'pg-nav-active-bar'}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute left-3 right-3 -bottom-[1px] h-[2px] rounded-full bg-[#A75A32]"
                    style={{ boxShadow: '0 0 8px rgba(167, 90, 50, 0.7)' }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* RIGHT: Search · User Profile · Raised 3D Play Now Button (Desktop) */}
        <div className="hidden lg:flex items-center gap-2 xl:gap-2.5 shrink-0">
          {/* Expandable Search Key */}
          <div ref={searchPanelRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setDesktopSearchOpen((o) => !o);
                setProfileOpen(false);
              }}
              aria-expanded={desktopSearchOpen}
              aria-label="Search games"
              className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-[#29221D] bg-[#08090B] hover:bg-[#191512] hover:border-[#6E3218] hover:-translate-y-[1px] active:translate-y-[1px] text-[#A49B93] hover:text-[#F5F2EF] text-xs font-bold transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
              style={{
                boxShadow: desktopSearchOpen
                  ? 'inset 0 2px 4px rgba(0,0,0,0.7), 0 0 0 1px #6E3218'
                  : '0 3px 0 #050506, inset 0 1px 0 rgba(245,242,239,0.06)',
              }}
            >
              <SearchIcon3D active={desktopSearchOpen} />
              <span className="hidden xl:inline text-[#F5F2EF]">Search</span>
              <kbd className="hidden xl:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#A49B93] bg-[#141210] border border-[#29221D] rounded">
                /
              </kbd>
            </button>

            <AnimatePresence>
              {desktopSearchOpen && (
                <motion.div
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="absolute right-0 top-full mt-2.5 w-[360px] xl:w-[400px] p-2.5 rounded-xl bg-[#141210] border border-[#29221D] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.9)] z-50"
                >
                  <GameSearch
                    autoFocus
                    variant="nav"
                    placeholder="Search games or genres..."
                    onNavigate={() => setDesktopSearchOpen(false)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile / Auth Hardware Menu */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((o) => !o);
                setDesktopSearchOpen(false);
              }}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-label={user ? `Account menu (${user.username})` : 'Sign in or register'}
              className="inline-flex items-center gap-2 h-10 px-2.5 xl:px-3 rounded-lg border border-[#29221D] bg-[#141210] hover:bg-[#1B1714] hover:border-[#6E3218] hover:-translate-y-[1px] active:translate-y-[1px] text-[#F5F2EF] transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
              style={{
                boxShadow: '0 3px 0 #08090B, inset 0 1px 0 rgba(245, 242, 239, 0.08)',
              }}
            >
              {user ? (
                <>
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.username}
                      className="w-6 h-6 rounded-md object-cover border border-[#A75A32]/60"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-md bg-[#6E3218] text-[#F5F2EF] font-black text-xs flex items-center justify-center shadow-[0_2px_0_#321509]">
                      {userInitial}
                    </span>
                  )}
                  <span className="hidden xl:inline text-xs font-bold text-[#F5F2EF] max-w-[96px] truncate">
                    {user.username}
                  </span>
                </>
              ) : (
                <>
                  <ProfileIcon3D active={profileOpen} />
                  <span className="hidden xl:inline text-xs font-bold text-[#F5F2EF]">Sign In</span>
                </>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#A49B93] transition-transform duration-150 ${
                  profileOpen ? 'rotate-180 text-[#A75A32]' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  role="menu"
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 top-full mt-2.5 w-56 rounded-xl bg-[#141210] border border-[#29221D] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.9)] overflow-hidden z-50 p-1.5"
                >
                  {user ? (
                    <>
                      <div className="px-3 py-2 border-b border-[#29221D] mb-1">
                        <p className="text-sm font-extrabold text-[#F5F2EF] truncate">
                          {user.displayName || user.username}
                        </p>
                        <p className="text-xs text-[#A49B93] truncate">{user.email}</p>
                      </div>

                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-[#F5F2EF] hover:bg-[#1D1814] hover:text-[#A75A32] transition-colors"
                      >
                        <ProfileIcon3D active />
                        My Profile
                      </Link>

                      <Link
                        href="/leaderboards"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-[#F5F2EF] hover:bg-[#1D1814] hover:text-[#A75A32] transition-colors"
                      >
                        <NavIcon3D id="leaderboard" active />
                        Leaderboard
                      </Link>

                      {user.role === 'admin' && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-[#F5F2EF] bg-[#08090B] border border-[#29221D] hover:border-[#6E3218] mt-1 transition-colors"
                        >
                          <ShieldCheck className="w-4 h-4 text-[#A75A32]" />
                          Admin Console
                        </Link>
                      )}

                      <div className="border-t border-[#29221D] mt-1 pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileOpen(false);
                            void logout();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-[#A49B93] hover:bg-[#1D1814] hover:text-[#F5F2EF] transition-colors cursor-pointer text-left"
                        >
                          <LogOut className="w-4 h-4" />
                          Logout
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-1 p-1">
                      <Link
                        href="/login"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-bold text-[#F5F2EF] bg-[#08090B] border border-[#29221D] hover:border-[#6E3218] transition-colors"
                      >
                        <span>Sign In</span>
                        <ProfileIcon3D active />
                      </Link>
                      <Link
                        href="/register"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center justify-center px-3 py-2.5 rounded-lg text-xs font-extrabold text-[#F5F2EF] bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/50 shadow-[0_2px_0_#321509] transition-colors"
                      >
                        Create Account
                      </Link>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Physical Raised 3D Burnt Copper Play Now Keycap */}
          <Link
            href={playNowHref}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 xl:px-5 rounded-lg text-[#F5F2EF] text-xs xl:text-[13px] font-black uppercase tracking-wider transition-all duration-100 hover:-translate-y-[1px] active:translate-y-[3px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141210]"
            style={{
              background: 'linear-gradient(180deg, #A75A32 0%, #8B4525 32%, #6E3218 72%, #51230F 100%)',
              border: '1px solid #A75A32',
              boxShadow:
                '0 4px 0 #321509, 0 10px 22px -4px rgba(110, 50, 24, 0.48), inset 0 1px 0 rgba(245, 242, 239, 0.28)',
            }}
            onMouseDown={(e) => {
              e.currentTarget.style.boxShadow =
                '0 1px 0 #321509, 0 4px 10px -2px rgba(110, 50, 24, 0.38), inset 0 1px 0 rgba(245, 242, 239, 0.2)';
            }}
            onMouseUp={(e) => {
              e.currentTarget.style.boxShadow =
                '0 4px 0 #321509, 0 10px 22px -4px rgba(110, 50, 24, 0.48), inset 0 1px 0 rgba(245, 242, 239, 0.28)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow =
                '0 4px 0 #321509, 0 10px 22px -4px rgba(110, 50, 24, 0.48), inset 0 1px 0 rgba(245, 242, 239, 0.28)';
            }}
          >
            <PlayIcon3D />
            <span>Play Now</span>
          </Link>
        </div>

        {/* MOBILE & TABLET PORTRAIT RIGHT CONTROLS */}
        <div className="flex lg:hidden items-center gap-2 shrink-0">
          <Link
            href={playNowHref}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-[#F5F2EF] text-xs font-black uppercase tracking-wider active:translate-y-[2px] transition-all"
            style={{
              background: 'linear-gradient(180deg, #A75A32 0%, #8B4525 32%, #6E3218 72%, #51230F 100%)',
              border: '1px solid #A75A32',
              boxShadow: '0 3px 0 #321509, inset 0 1px 0 rgba(245, 242, 239, 0.26)',
            }}
          >
            <PlayIcon3D />
            <span>Play Now</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((s) => !s);
              setMobileMenuOpen(false);
            }}
            aria-expanded={mobileSearchOpen}
            aria-label="Toggle search"
            className="w-10 h-10 rounded-lg border border-[#29221D] bg-[#08090B] hover:border-[#6E3218] flex items-center justify-center transition-all active:translate-y-[1px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
            style={{
              boxShadow: '0 3px 0 #050506, inset 0 1px 0 rgba(245,242,239,0.06)',
            }}
          >
            <SearchIcon3D active={mobileSearchOpen} />
          </button>

          <Link
            href={user ? '/profile' : '/login'}
            aria-label={user ? `Profile (${user.username})` : 'Sign In'}
            className="w-10 h-10 rounded-lg border border-[#29221D] bg-[#141210] hover:border-[#6E3218] flex items-center justify-center transition-all active:translate-y-[1px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
            style={{
              boxShadow: '0 3px 0 #08090B, inset 0 1px 0 rgba(245,242,239,0.08)',
            }}
          >
            {user ? (
              <span className="w-6 h-6 rounded-md bg-[#6E3218] text-[#F5F2EF] text-xs font-black flex items-center justify-center">
                {userInitial}
              </span>
            ) : (
              <ProfileIcon3D />
            )}
          </Link>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((o) => !o);
              setMobileSearchOpen(false);
            }}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle Navigation Menu"
            className="w-10 h-10 rounded-lg border flex items-center justify-center transition-all active:translate-y-[1px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
            style={
              mobileMenuOpen
                ? {
                    background: '#6E3218',
                    borderColor: '#A75A32',
                    boxShadow: '0 3px 0 #321509, inset 0 1px 0 rgba(245,242,239,0.24)',
                  }
                : {
                    background: '#141210',
                    borderColor: '#29221D',
                    boxShadow: '0 3px 0 #08090B, inset 0 1px 0 rgba(245,242,239,0.08)',
                  }
            }
          >
            <HamburgerIcon3D open={mobileMenuOpen} />
          </button>
        </div>
      </div>

      {/* Mobile Search Slide-Down Tray */}
      <AnimatePresence>
        {mobileSearchOpen && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="lg:hidden border-t border-[#29221D] bg-[#141210] shadow-[0_18px_36px_rgba(0,0,0,0.85)] overflow-visible"
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-5 py-3">
              <GameSearch
                autoFocus
                variant="nav"
                placeholder="Search games or genres..."
                onNavigate={() => setMobileSearchOpen(false)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Smooth Animated Slide-Out Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-[#08090B]/80 lg:hidden"
            />
            <motion.aside
              aria-label="Mobile Navigation Drawer"
              initial={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="fixed top-0 right-0 bottom-0 z-50 w-[min(86vw,340px)] bg-[#141210] border-l border-[#29221D] shadow-[-20px_0_50px_rgba(0,0,0,0.9)] flex flex-col justify-between lg:hidden overflow-y-auto"
            >
              <div className="p-4 space-y-5">
                {/* Drawer Header */}
                <div className="flex items-center justify-between pb-3 border-b border-[#29221D]">
                  <Link
                    href="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5"
                  >
                    <BrandEmblem3D />
                    <span className="text-base font-black tracking-tight text-[#F5F2EF]">
                      PLAY<span className="text-[#A75A32]">GRID</span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close Menu"
                    className="w-9 h-9 rounded-lg border border-[#29221D] bg-[#08090B] flex items-center justify-center text-[#F5F2EF] cursor-pointer"
                  >
                    <HamburgerIcon3D open />
                  </button>
                </div>

                {/* Drawer Play Now Keycap */}
                <Link
                  href={playNowHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full h-11 rounded-lg flex items-center justify-center gap-2 text-[#F5F2EF] text-sm font-black uppercase tracking-wider active:translate-y-[2px] transition-all"
                  style={{
                    background: 'linear-gradient(180deg, #A75A32 0%, #8B4525 32%, #6E3218 72%, #51230F 100%)',
                    border: '1px solid #A75A32',
                    boxShadow: '0 4px 0 #321509, inset 0 1px 0 rgba(245,242,239,0.28)',
                  }}
                >
                  <PlayIcon3D />
                  <span>Play Now</span>
                </Link>

                {/* Drawer Navigation Links */}
                <nav aria-label="Mobile Navigation" className="flex flex-col gap-1.5">
                  {NAV_ITEMS.map((item) => {
                    const active = isNavActive(item);
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => handleNavClick(item)}
                        className={`relative flex items-center justify-between px-3.5 py-3 rounded-lg text-sm font-bold transition-colors ${
                          active
                            ? 'bg-[#08090B] text-[#F5F2EF] border border-[#29221D]'
                            : 'text-[#A49B93] hover:bg-[#191613] hover:text-[#F5F2EF] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <NavIcon3D id={item.id} active={active} />
                          <span>{item.label}</span>
                        </span>
                        {active && (
                          <span
                            className="w-1.5 h-5 rounded-full bg-[#A75A32]"
                            style={{ boxShadow: '0 0 8px rgba(167, 90, 50, 0.7)' }}
                            aria-hidden="true"
                          />
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>

              {/* Drawer Footer Auth Block */}
              <div className="p-4 border-t border-[#29221D] bg-[#08090B]/60">
                {user ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-[#141210] border border-[#29221D]">
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.username}
                          className="w-8 h-8 rounded-md object-cover border border-[#A75A32]/60"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-md bg-[#6E3218] text-[#F5F2EF] font-black text-sm flex items-center justify-center">
                          {userInitial}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#F5F2EF] truncate">
                          {user.displayName || user.username}
                        </p>
                        <p className="text-xs text-[#A49B93] truncate">{user.email}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href="/profile"
                        onClick={() => setMobileMenuOpen(false)}
                        className="h-10 rounded-lg bg-[#141210] border border-[#29221D] text-[#F5F2EF] text-xs font-bold flex items-center justify-center gap-2 hover:border-[#6E3218]"
                      >
                        <ProfileIcon3D active />
                        Profile
                      </Link>
                      {user.role === 'admin' ? (
                        <Link
                          href="/admin"
                          onClick={() => setMobileMenuOpen(false)}
                          className="h-10 rounded-lg bg-[#6E3218] text-[#F5F2EF] text-xs font-bold flex items-center justify-center gap-1.5 border border-[#A75A32]/40"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          Admin
                        </Link>
                      ) : (
                        <Link
                          href="/leaderboards"
                          onClick={() => setMobileMenuOpen(false)}
                          className="h-10 rounded-lg bg-[#141210] border border-[#29221D] text-[#F5F2EF] text-xs font-bold flex items-center justify-center gap-1.5 hover:border-[#6E3218]"
                        >
                          <NavIcon3D id="leaderboard" active />
                          Ranks
                        </Link>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        void logout();
                        setMobileMenuOpen(false);
                      }}
                      className="w-full h-10 rounded-lg border border-[#29221D] bg-[#141210] text-[#A49B93] hover:text-[#F5F2EF] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Logout
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="h-10 rounded-lg border border-[#29221D] bg-[#141210] text-[#F5F2EF] text-xs font-bold flex items-center justify-center hover:border-[#6E3218]"
                    >
                      Login
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="h-10 rounded-lg bg-[#6E3218] text-[#F5F2EF] text-xs font-extrabold flex items-center justify-center border border-[#A75A32]/40 shadow-[0_3px_0_#321509]"
                    >
                      Register
                    </Link>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
