'use client';

import type { GameRegistryEntry, HomepagePlayFriendsConfig } from '@playgrid/shared-types';
import { createDefaultHomepagePlayFriendsConfig } from '@playgrid/shared-types';
import {
  Check,
  ChevronDown,
  Copy,
  Link2,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';
import { COLYSEUS_URL, apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

interface CreatedRoomInfo {
  roomId: string;
  roomCode: string;
  gameSlug: string;
  clients: number;
  maxClients: number;
  phase: string;
  players: string[];
}

const LOBBY_EASE = [0.22, 1, 0.36, 1] as const;

function getColyseusHttpBase(): string {
  return COLYSEUS_URL.replace(/^ws(s?):/, 'http$1:');
}

function resolveSectionSpacing(spacing: HomepagePlayFriendsConfig['sectionSpacing']): string {
  switch (spacing) {
    case 'compact':
      return 'py-14 sm:py-16';
    case 'spacious':
      return 'py-24 sm:py-32';
    case 'editorial':
    default:
      return 'py-20 sm:py-24 lg:py-28';
  }
}

function resolvePanelGap(gap: HomepagePlayFriendsConfig['panelSpacing']): string {
  switch (gap) {
    case 'tight':
      return 'gap-3.5';
    case 'airy':
      return 'gap-6';
    case 'balanced':
    default:
      return 'gap-4 sm:gap-5';
  }
}

function resolveBackground(bg: HomepagePlayFriendsConfig['backgroundStyle']): string {
  switch (bg) {
    case 'slate-dark':
      return 'bg-[#100F0D]';
    case 'gradient-subtle':
      return 'bg-[linear-gradient(180deg,#08090B_0%,#100F0D_55%,#08090B_100%)]';
    case 'obsidian':
    default:
      return 'bg-[#08090B]';
  }
}

export function PlayWithFriends({
  multiplayerGames,
  allGames,
  config,
  loading = false,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  multiplayerGames: GameRegistryEntry[];
  allGames?: GameRegistryEntry[];
  config?: HomepagePlayFriendsConfig | null;
  loading?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'mobile';
}) {
  const router = useRouter();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { user, token } = useAuthStore();

  const cfg: HomepagePlayFriendsConfig = useMemo(
    () => config ?? createDefaultHomepagePlayFriendsConfig(),
    [config]
  );

  // Derive game dropdown options strictly from existing published game data
  const selectableGames = useMemo(() => {
    const pool =
      cfg.createPanel.gameSource === 'all-published' && allGames && allGames.length > 0
        ? allGames.filter((g) => g.status === 'published')
        : multiplayerGames;
    return pool.length > 0 ? pool : multiplayerGames;
  }, [cfg.createPanel.gameSource, allGames, multiplayerGames]);

  // Create Room state (preserving full Colyseus + backend integration)
  const [selectedSlug, setSelectedSlug] = useState<string>(
    selectableGames[0]?.slug ?? 'strike-sector-arena'
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdRoom, setCreatedRoom] = useState<CreatedRoomInfo | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [refreshingRoom, setRefreshingRoom] = useState(false);

  // Join Room state
  const [joinCode, setJoinCode] = useState('');
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [joinError, setJoinError] = useState('');

  useEffect(() => {
    const firstSlug = selectableGames[0]?.slug;
    if (firstSlug && !selectableGames.some((g) => g.slug === selectedSlug)) {
      setSelectedSlug(firstSlug);
    }
  }, [selectableGames, selectedSlug]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [dropdownOpen]);

  const refreshCreatedRoom = useCallback(async (roomCode: string) => {
    setRefreshingRoom(true);
    try {
      const res = await fetch(
        `${getColyseusHttpBase()}/rooms/lookup/${encodeURIComponent(roomCode)}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          roomId: string;
          roomCode: string;
          clients: number;
          maxClients: number;
          phase?: string;
          players?: string[];
        };
        setCreatedRoom((prev) =>
          prev
            ? {
                ...prev,
                clients: data.clients,
                maxClients: data.maxClients,
                phase: data.phase ?? prev.phase,
                players: data.players ?? prev.players,
              }
            : null
        );
      }
    } catch {
      // Ignore transient poll errors
    } finally {
      setRefreshingRoom(false);
    }
  }, []);

  useEffect(() => {
    if (!createdRoom || isPreview) return;
    const interval = setInterval(() => {
      void refreshCreatedRoom(createdRoom.roomCode);
    }, 3500);
    return () => clearInterval(interval);
  }, [createdRoom, isPreview, refreshCreatedRoom]);

  const handleCreateRoom = async () => {
    if (isPreview || !selectedSlug) return;
    setCreatingRoom(true);
    setCreateError('');
    try {
      const res = await fetch(`${getColyseusHttpBase()}/rooms/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isPrivate: true,
          username: user?.username,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        roomId?: string;
        roomCode?: string;
        clients?: number;
        maxClients?: number;
        phase?: string;
        players?: string[];
        error?: string;
      };
      if (!res.ok || !json.roomId || !json.roomCode) {
        throw new Error(json.error ?? 'Failed to create multiplayer room');
      }

      void apiFetch('/api/rooms', {
        method: 'POST',
        token,
        body: JSON.stringify({
          gameSlug: selectedSlug,
          isPrivate: true,
          maxPlayers: json.maxClients ?? 8,
        }),
      }).catch(() => undefined);

      setCreatedRoom({
        roomId: json.roomId,
        roomCode: json.roomCode,
        gameSlug: selectedSlug,
        clients: json.clients ?? 0,
        maxClients: json.maxClients ?? 8,
        phase: json.phase ?? 'waiting',
        players: json.players ?? [],
      });
    } catch (err) {
      setCreateError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the Colyseus multiplayer server.'
      );
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleCopyCode = () => {
    if (!createdRoom) return;
    void navigator.clipboard.writeText(createdRoom.roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopyInvite = () => {
    if (!createdRoom || typeof window === 'undefined') return;
    const url = `${window.location.origin}/play/${createdRoom.gameSlug}?mode=private_join&roomCode=${createdRoom.roomCode}`;
    void navigator.clipboard.writeText(url);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreview) return;
    const clean = joinCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) {
      setJoinError('Enter a valid 6-character room code (example: K7M4P2).');
      return;
    }

    setJoiningRoom(true);
    setJoinError('');
    try {
      const res = await fetch(
        `${getColyseusHttpBase()}/rooms/lookup/${encodeURIComponent(clean)}`
      );
      const data = (await res.json().catch(() => ({}))) as {
        roomId?: string;
        clients?: number;
        maxClients?: number;
        error?: string;
      };

      if (!res.ok || !data.roomId) {
        throw new Error(
          data.error ?? `Room "${clean}" was not found or has ended.`
        );
      }

      if (
        typeof data.clients === 'number' &&
        typeof data.maxClients === 'number' &&
        data.clients >= data.maxClients
      ) {
        throw new Error(
          `Room "${clean}" is currently full (${data.clients}/${data.maxClients} players).`
        );
      }

      const targetSlug = multiplayerGames[0]?.slug ?? 'strike-sector-arena';
      router.push(`/play/${targetSlug}?mode=private_join&roomCode=${clean}`);
    } catch (err) {
      setJoinError(
        err instanceof Error
          ? err.message
          : 'Unable to reach multiplayer server to verify room code.'
      );
    } finally {
      setJoiningRoom(false);
    }
  };

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const animEnabled =
    cfg.enableAnimations &&
    !prefersReducedMotion &&
    cfg.animationIntensity !== 'minimal' &&
    !isPreview;

  const isMobilePreview = isPreview && previewDevice === 'mobile';
  const spacingCls = isPreview ? 'py-8' : resolveSectionSpacing(cfg.sectionSpacing);
  const bgCls = resolveBackground(cfg.backgroundStyle);
  const gapCls = resolvePanelGap(cfg.panelSpacing);
  const reversed = cfg.layoutStyle === 'reversed-lobby';

  const panelSurfaceStyle =
    cfg.cardSurfaceStyle === 'obsidian-matte'
      ? 'bg-[#100F0D]'
      : 'bg-[linear-gradient(180deg,#171412_0%,#12100E_100%)]';

  const panelAccentHover =
    cfg.copperAccentIntensity === 'bold'
      ? 'border-[#6E3218]/80 hover:border-[#A75A32] hover:shadow-[0_24px_52px_-20px_rgba(110,50,24,0.45),0_12px_28px_-14px_rgba(0,0,0,0.9)]'
      : cfg.copperAccentIntensity === 'subtle'
        ? 'border-[#29221D] hover:border-[#6E3218]/75 hover:shadow-[0_20px_42px_-20px_rgba(0,0,0,0.9)]'
        : 'border-[#29221D] hover:border-[#A75A32]/75 hover:shadow-[0_24px_48px_-20px_rgba(0,0,0,0.94),0_10px_26px_-14px_rgba(110,50,24,0.34)]';

  const desktopCharsSrc =
    cfg.desktopIllustration.trim() ||
    cfg.characterAsset.trim() ||
    '/multiplayer/friends-characters-desktop.webp';
  const mobileCharsSrc =
    cfg.mobileIllustration.trim() ||
    desktopCharsSrc ||
    '/multiplayer/friends-characters-mobile.webp';
  const controllerSrc =
    cfg.controllerAsset.trim() || '/multiplayer/friends-controller.webp';

  const selectedGameObj =
    selectableGames.find((g) => g.slug === selectedSlug) ?? selectableGames[0];

  return (
    <section
      id="play-with-friends"
      aria-labelledby="play-with-friends-heading"
      className={`${bgCls} border-b border-[#29221D] scroll-mt-20 ${spacingCls}`}
    >
      {/* Subtle controlled idle breathing & floating controller keyframes */}
      <style>{`
        @keyframes pgBotsBreath {
          0%, 100% { transform: translateY(0px) scaleY(1); }
          50% { transform: translateY(-4px) scaleY(1.012); }
        }
        @keyframes pgControllerFloat {
          0%, 100% { transform: translateY(0px) rotate(-1deg); }
          50% { transform: translateY(-8px) rotate(1.2deg); }
        }
        @keyframes pgEyeBlink {
          0%, 92%, 100% { opacity: 0; }
          95% { opacity: 0.92; }
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-16">
        {/* Main Two-Column Lobby Showcase: ~48% 3D Scene (Left) / ~52% Lobby Controls (Right) */}
        <div
          className={`grid gap-8 lg:gap-12 items-center ${
            isMobilePreview
              ? 'grid-cols-1'
              : 'grid-cols-1 lg:grid-cols-[48fr_52fr]'
          }`}
        >
          {/* ===============================================================
              LEFT SIDE (48%): 3D Gaming Robots + Floating 3D Controller
             =============================================================== */}
          <motion.div
            initial={animEnabled ? { opacity: 0, y: 24 } : false}
            whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.58, ease: LOBBY_EASE }}
            className={
              isMobilePreview
                ? 'order-1'
                : reversed
                  ? 'order-1 lg:order-2'
                  : 'order-1 lg:order-1'
            }
          >
            <div className="relative h-[340px] sm:h-[420px] lg:h-[500px] rounded-2xl bg-[#100F0D] border border-[#29221D] overflow-hidden shadow-[0_26px_60px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(245,242,239,0.06)] flex items-end justify-center">
              {/* Atmospheric Obsidian Studio Halo & Ground Vignette */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgba(167,90,50,0.16)_0%,rgba(16,15,13,0.4)_56%,#08090B_100%)]"
              />
              {/* Subtle top architectural copper hairline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#A75A32]/65 to-transparent"
              />

              {/* Floor Contact Shadow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 bottom-4 h-12 rounded-[100%] bg-black/80 blur-lg"
              />

              {/* Layer 1: Dual Stylized 3D Gaming Robots on Obsidian & Copper Platform */}
              <div
                style={{
                  animation: animEnabled
                    ? `pgBotsBreath ${cfg.animationIntensity === 'dynamic' ? '4.2s' : '5.6s'} ease-in-out infinite`
                    : undefined,
                }}
                className="relative z-10 w-full h-full flex items-center justify-center p-4 sm:p-6 will-change-transform"
              >
                <picture className="w-full h-full flex items-center justify-center">
                  <source media="(max-width: 639px)" srcSet={mobileCharsSrc} />
                  <img
                    src={isMobilePreview ? mobileCharsSrc : desktopCharsSrc}
                    alt="Two stylized 3D gaming robots in multiplayer lobby"
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={{
                      objectPosition: `${cfg.illustrationPositionX}% ${cfg.illustrationPositionY}%`,
                    }}
                    className="w-full h-full max-w-[520px] object-contain drop-shadow-[0_22px_36px_rgba(0,0,0,0.85)] select-none"
                  />
                </picture>
              </div>

              {/* Layer 2: Centerpiece Floating 3D Gaming Controller with Falling Entrance */}
              <motion.div
                initial={animEnabled ? { opacity: 0, y: -38, scale: 0.92 } : false}
                whileInView={animEnabled ? { opacity: 1, y: 0, scale: 1 } : undefined}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.7, delay: 0.18, ease: LOBBY_EASE }}
                className="pointer-events-none absolute z-20 left-1/2 -translate-x-1/2 bottom-[22%] sm:bottom-[23%] w-[44%] max-w-[235px]"
              >
                <div
                  style={{
                    animation: animEnabled
                      ? `pgControllerFloat ${cfg.animationIntensity === 'dynamic' ? '3.8s' : '5s'} ease-in-out infinite`
                      : undefined,
                  }}
                  className="relative will-change-transform"
                >
                  {/* Soft contact shadow cast onto lobby platform beneath controller */}
                  <div
                    aria-hidden="true"
                    className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-[74%] h-4 rounded-[100%] bg-black/75 blur-md"
                  />
                  <img
                    src={controllerSrc}
                    alt="Floating 3D multiplayer gaming controller"
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="relative w-full h-auto object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.88)] select-none"
                  />
                </div>
              </motion.div>
            </div>
          </motion.div>

          {/* ===============================================================
              RIGHT SIDE (52%): Lobby Header + Physical Create & Join Panels
             =============================================================== */}
          <div
            className={`space-y-6 sm:space-y-7 ${
              isMobilePreview
                ? 'order-2'
                : reversed
                  ? 'order-2 lg:order-1'
                  : 'order-2 lg:order-2'
            }`}
          >
            {/* Editorial Multiplayer Header */}
            <motion.div
              initial={animEnabled ? { opacity: 0, y: 16 } : false}
              whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: LOBBY_EASE }}
              className="space-y-3"
            >
              {cfg.eyebrowText.trim() && (
                <div className="flex items-center gap-3">
                  <span className="w-7 h-[1.5px] bg-[#A75A32]" aria-hidden="true" />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#A75A32]">
                    {cfg.eyebrowText}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-3.5">
                <h2
                  id="play-with-friends-heading"
                  className={`font-black text-[#F5F2EF] tracking-[-0.03em] leading-[1.02] ${
                    isMobilePreview
                      ? 'text-3xl'
                      : 'text-3xl sm:text-4xl lg:text-[2.75rem]'
                  }`}
                >
                  {cfg.heading}
                </h2>

                {/* Sculpted 3D Metallic Copper Gaming Trophy */}
                {cfg.showTrophyIcon && (
                  <div
                    aria-hidden="true"
                    className="w-10 h-10 rounded-xl bg-[#141210] border border-[#6E3218]/65 shadow-[0_6px_16px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(245,242,239,0.1)] flex items-center justify-center shrink-0"
                  >
                    <svg viewBox="0 0 48 48" className="w-6 h-6">
                      <defs>
                        <linearGradient id="pg-trophy-cup" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#DE8B58" />
                          <stop offset="55%" stopColor="#A75A32" />
                          <stop offset="100%" stopColor="#51230F" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M14 10 H34 V20 C34 26.5 29.5 31 24 31 C18.5 31 14 26.5 14 20 Z"
                        fill="url(#pg-trophy-cup)"
                      />
                      <path
                        d="M14 14 H9 C9 20 11 23 14 23"
                        stroke="#A75A32"
                        strokeWidth="3"
                        fill="none"
                        strokeLinecap="round"
                      />
                      <path
                        d="M34 14 H39 C39 20 37 23 34 23"
                        stroke="#A75A32"
                        strokeWidth="3"
                        fill="none"
                        strokeLinecap="round"
                      />
                      <rect x="21" y="31" width="6" height="6.5" fill="#6E3218" />
                      <rect x="15" y="37" width="18" height="4" rx="2" fill="#A75A32" />
                    </svg>
                  </div>
                )}
              </div>

              {cfg.description.trim() && (
                <p className="text-sm sm:text-base text-[#A49B93] leading-relaxed max-w-xl">
                  {cfg.description}
                </p>
              )}
            </motion.div>

            {/* Two Evenly Sized Physical Gaming Action Panels */}
            <div
              className={`grid items-stretch ${
                isMobilePreview
                  ? 'grid-cols-1'
                  : cfg.createPanel.visible && cfg.joinPanel.visible
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1'
              } ${gapCls}`}
            >
              {/* PANEL A: CREATE A ROOM */}
              {cfg.createPanel.visible && (
                <motion.div
                  initial={animEnabled ? { opacity: 0, y: 18 } : false}
                  whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: 0.08, ease: LOBBY_EASE }}
                  whileHover={animEnabled ? { y: -4 } : undefined}
                  className={`relative rounded-xl border p-5 flex flex-col justify-between gap-4 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(245,242,239,0.06)] transition-[border-color,box-shadow] duration-300 ${panelSurfaceStyle} ${panelAccentHover}`}
                >
                  <div className="space-y-3.5">
                    {/* 3D Game Lobby Illustration */}
                    <div className="relative rounded-lg overflow-hidden border border-[#29221D] bg-[#0C0B0A] aspect-[16/7]">
                      <img
                        src={cfg.createPanel.illustration || '/multiplayer/create-room-3d.webp'}
                        alt="3D multiplayer lobby portal illustration"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg font-black tracking-tight text-[#F5F2EF]">
                        {cfg.createPanel.heading}
                      </h3>
                      <p className="text-xs text-[#A49B93] leading-relaxed">
                        {cfg.createPanel.description}
                      </p>
                    </div>

                    {/* Styled Metallic Game Selector Dropdown */}
                    {selectableGames.length > 0 && (
                      <div className="relative" ref={dropdownRef}>
                        <label
                          htmlFor="mp-game-select"
                          className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#A49B93] mb-1.5"
                        >
                          Select Game
                        </label>

                        <button
                          id="mp-game-select"
                          type="button"
                          aria-haspopup="listbox"
                          aria-expanded={dropdownOpen}
                          onClick={() => setDropdownOpen((o) => !o)}
                          className={`w-full h-10 px-3 rounded-lg bg-[#08090B] border text-xs font-bold text-[#F5F2EF] flex items-center justify-between gap-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] ${
                            dropdownOpen
                              ? 'border-[#A75A32]'
                              : 'border-[#29221D] hover:border-[#6E3218]'
                          }`}
                        >
                          <span className="truncate">
                            {selectedGameObj?.title ?? 'Choose multiplayer game'}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#A75A32] shrink-0 transition-transform duration-200 ${
                              dropdownOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        <AnimatePresence>
                          {dropdownOpen && (
                            <motion.ul
                              role="listbox"
                              aria-label="Select multiplayer game"
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.16, ease: LOBBY_EASE }}
                              className="absolute left-0 right-0 mt-1.5 z-40 max-h-48 overflow-y-auto rounded-lg bg-[#100F0D] border border-[#6E3218] shadow-[0_18px_36px_rgba(0,0,0,0.92)] p-1 space-y-0.5"
                            >
                              {selectableGames.map((g) => {
                                const isSel = g.slug === selectedSlug;
                                return (
                                  <li key={g.id} role="option" aria-selected={isSel}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedSlug(g.slug);
                                        setCreatedRoom(null);
                                        setDropdownOpen(false);
                                      }}
                                      className={`w-full px-2.5 py-2 rounded-md text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                        isSel
                                          ? 'bg-[#6E3218] text-[#F5F2EF]'
                                          : 'text-[#A49B93] hover:bg-[#1A1613] hover:text-[#F5F2EF]'
                                      }`}
                                    >
                                      <span className="truncate">{g.title}</span>
                                      {isSel && <Check className="w-3.5 h-3.5 text-[#F5F2EF] shrink-0" />}
                                    </button>
                                  </li>
                                );
                              })}
                            </motion.ul>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>

                  {!createdRoom ? (
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleCreateRoom()}
                        disabled={creatingRoom || selectableGames.length === 0}
                        className="w-full h-11 rounded-lg bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/70 text-[#F5F2EF] text-xs font-black uppercase tracking-[0.12em] shadow-[0_4px_0_#321509,0_10px_22px_-6px_rgba(110,50,24,0.65)] hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-[0_1px_0_#321509] inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                      >
                        {creatingRoom ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Creating...</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4" />
                            <span>{cfg.createPanel.buttonLabel}</span>
                          </>
                        )}
                      </button>
                      {createError && (
                        <p role="alert" className="text-xs font-medium text-[#A75A32]">
                          {createError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg bg-[#08090B] border border-[#6E3218] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#A49B93]">
                          Room Code
                        </span>
                        <button
                          type="button"
                          onClick={() => void refreshCreatedRoom(createdRoom.roomCode)}
                          className="text-[#A49B93] hover:text-[#A75A32] cursor-pointer"
                          title="Refresh room status"
                          aria-label="Refresh room status"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${refreshingRoom ? 'animate-spin' : ''}`} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-mono font-black tracking-[0.22em] text-[#A75A32]">
                          {createdRoom.roomCode}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={handleCopyCode}
                            className="p-1.5 rounded-md bg-[#141210] border border-[#29221D] text-[#F5F2EF] hover:border-[#6E3218] cursor-pointer"
                            title="Copy room code"
                            aria-label="Copy room code"
                          >
                            {copiedCode ? (
                              <Check className="w-3.5 h-3.5 text-[#A75A32]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyInvite}
                            className="p-1.5 rounded-md bg-[#141210] border border-[#29221D] text-[#F5F2EF] hover:border-[#6E3218] cursor-pointer"
                            title="Copy invite link"
                            aria-label="Copy invite link"
                          >
                            {copiedInvite ? (
                              <Check className="w-3.5 h-3.5 text-[#A75A32]" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#A49B93] font-medium">
                        <span className="capitalize">Status: {createdRoom.phase}</span>
                        <span>
                          {createdRoom.clients}/{createdRoom.maxClients} joined
                        </span>
                      </div>

                      <Link
                        href={`/play/${createdRoom.gameSlug}?mode=private_join&roomCode=${createdRoom.roomCode}`}
                        className="w-full h-9 rounded-lg bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/50 text-[#F5F2EF] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
                        Enter Room &amp; Play
                      </Link>
                    </div>
                  )}
                </motion.div>
              )}

              {/* PANEL B: JOIN A ROOM */}
              {cfg.joinPanel.visible && (
                <motion.div
                  initial={animEnabled ? { opacity: 0, y: 18 } : false}
                  whileInView={animEnabled ? { opacity: 1, y: 0 } : undefined}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: 0.16, ease: LOBBY_EASE }}
                  whileHover={animEnabled ? { y: -4 } : undefined}
                  className={`relative rounded-xl border p-5 flex flex-col justify-between gap-4 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(245,242,239,0.06)] transition-[border-color,box-shadow] duration-300 ${panelSurfaceStyle} ${panelAccentHover}`}
                >
                  <div className="space-y-3.5">
                    {/* 3D Connected Player Link Illustration */}
                    <div className="relative rounded-lg overflow-hidden border border-[#29221D] bg-[#0C0B0A] aspect-[16/7]">
                      <img
                        src={cfg.joinPanel.illustration || '/multiplayer/join-room-3d.webp'}
                        alt="3D multiplayer invitation link illustration"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg font-black tracking-tight text-[#F5F2EF]">
                        {cfg.joinPanel.heading}
                      </h3>
                      <p className="text-xs text-[#A49B93] leading-relaxed">
                        {cfg.joinPanel.description}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleJoinRoom} className="space-y-3">
                    <div>
                      <label
                        htmlFor="mp-join-room-code"
                        className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#A49B93] mb-1.5"
                      >
                        6-Character Code
                      </label>
                      <input
                        id="mp-join-room-code"
                        type="text"
                        value={joinCode}
                        onChange={(e) => {
                          setJoinCode(e.target.value.toUpperCase());
                          if (joinError) setJoinError('');
                        }}
                        placeholder={cfg.joinPanel.placeholder || 'E.G. K7M4P2'}
                        maxLength={6}
                        className="w-full h-10 px-3 rounded-lg bg-[#08090B] border border-[#29221D] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)] text-sm font-mono font-black uppercase tracking-[0.26em] text-[#F5F2EF] placeholder:text-[#A49B93]/55 placeholder:font-sans placeholder:tracking-normal placeholder:font-semibold focus:outline-none focus:border-[#A75A32] focus:ring-2 focus:ring-[#6E3218]/45 transition-colors"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={joiningRoom}
                      className="w-full h-11 rounded-lg bg-gradient-to-b from-[#1E1A17] to-[#12100E] hover:from-[#26201B] hover:to-[#161310] text-[#F5F2EF] border border-[#29221D] hover:border-[#6E3218] text-xs font-black uppercase tracking-[0.12em] shadow-[0_4px_0_#08090B,0_10px_22px_-8px_rgba(0,0,0,0.85)] hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-[0_1px_0_#08090B] inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                    >
                      {joiningRoom ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#A75A32]" />
                          <span>Connecting...</span>
                        </>
                      ) : (
                        <>
                          <Users className="w-4 h-4 text-[#A75A32]" />
                          <span>{cfg.joinPanel.buttonLabel}</span>
                        </>
                      )}
                    </button>

                    {joinError && (
                      <p role="alert" className="text-xs font-medium text-[#A75A32]">
                        {joinError}
                      </p>
                    )}
                  </form>
                </motion.div>
              )}
            </div>
          </div>
        </div>

        {/* =================================================================
            SUBSECTION: Find Games to Play Together (Preserved Multiplayer Catalog)
           ================================================================= */}
        {cfg.showGamesShowcase && (
          <div className="space-y-5 pt-6 border-t border-[#29221D]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-[#F5F2EF] tracking-tight">
                  Find Games to Play Together
                </h3>
                <p className="text-sm text-[#A49B93] mt-0.5">
                  Real-time online arenas with private friend rooms and quick matchmaking.
                </p>
              </div>
              <Link
                href={isPreview ? '#' : '/category/multiplayer'}
                onClick={isPreview ? (e) => e.preventDefault() : undefined}
                className="text-sm font-bold text-[#A75A32] hover:text-[#F5F2EF] self-start sm:self-auto"
              >
                Explore Multiplayer →
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-64 rounded-xl bg-[#141210] border border-[#29221D] animate-pulse"
                  />
                ))}
              </div>
            ) : multiplayerGames.length === 0 ? (
              <div className="rounded-xl bg-[#141210] border border-[#29221D] p-8 text-center text-sm text-[#A49B93]">
                No multiplayer titles are published right now. Check back soon or{' '}
                <Link href="/games" className="text-[#A75A32] font-bold underline">
                  browse single-player games
                </Link>
                .
              </div>
            ) : (
              <div className="flex gap-5 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory">
                {multiplayerGames.map((game) => (
                  <article
                    key={game.id}
                    className="w-[86%] sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-40px)/3)] shrink-0 snap-start rounded-xl bg-[#141210] border border-[#29221D] hover:border-[#6E3218] shadow-[0_12px_30px_-16px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col justify-between transition-all"
                  >
                    <Link
                      href={isPreview ? '#' : `/games/${game.slug}`}
                      onClick={isPreview ? (e) => e.preventDefault() : undefined}
                      className="block group"
                    >
                      <div className="relative aspect-[16/10] bg-[#08090B] overflow-hidden">
                        <GameThumbnailImage
                          src={game.thumbnail}
                          slug={game.slug}
                          title={game.title}
                          primaryCategory={game.primaryCategory}
                          gameType={game.gameType}
                          alt={game.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    </Link>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <Link
                          href={isPreview ? '#' : `/games/${game.slug}`}
                          onClick={isPreview ? (e) => e.preventDefault() : undefined}
                        >
                          <h4 className="font-extrabold text-lg text-[#F5F2EF] hover:text-[#A75A32] transition-colors">
                            {game.title}
                          </h4>
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2.5 py-0.5 rounded-md bg-[#321509]/70 border border-[#6E3218] font-bold text-[#F5F2EF]">
                            {game.playerMode === 'both'
                              ? 'Solo & Online Multiplayer'
                              : 'Online Multiplayer'}
                          </span>
                          {game.multiplayerConfig?.maxPlayers && (
                            <span className="text-[#A49B93] font-semibold">
                              Up to {game.multiplayerConfig.maxPlayers} players
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <Link
                          href={isPreview ? '#' : `/play/${game.slug}?mode=matchmaking`}
                          onClick={isPreview ? (e) => e.preventDefault() : undefined}
                          className="flex-1 h-10 rounded-lg bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/50 text-[#F5F2EF] text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-[0_3px_0_#321509] transition-colors"
                        >
                          <Play className="w-3.5 h-3.5 fill-[#F5F2EF]" />
                          Play Together
                        </Link>
                        <Link
                          href={isPreview ? '#' : `/games/${game.slug}`}
                          onClick={isPreview ? (e) => e.preventDefault() : undefined}
                          className="h-10 px-3.5 rounded-lg bg-[#100F0D] hover:bg-[#191512] border border-[#29221D] hover:border-[#6E3218] text-xs font-bold text-[#F5F2EF] inline-flex items-center justify-center transition-colors"
                        >
                          Lobby
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
