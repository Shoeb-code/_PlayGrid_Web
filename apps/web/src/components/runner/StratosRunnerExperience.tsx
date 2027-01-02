'use client';

import type { GameRegistryEntry } from '@playgrid/shared-types';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Heart,
  Keyboard,
  Layers,
  Mountain,
  Play,
  Shield,
  Smartphone,
  Sun,
  Trees,
  Waves,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { GamePlayerClient } from '@/components/GamePlayerClient';
import { GameThumbnailImage } from '@/components/GameThumbnailImage';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const NATURAL_WORLDS = [
  {
    id: 1,
    slug: 'green-forest',
    name: 'Green Forest',
    levels: 'Trails 1 – 5',
    badge: 'WOODLAND VALLEY',
    description: 'Sunlit oak canopies, wooden trail bridges over clear forest creeks, mossy logs, and soft dirt paths.',
    image: '/images/games/stratos-runner-3d/worlds/world-01-green-forest.webp',
    accent: '#65A843',
  },
  {
    id: 2,
    slug: 'river-crossing',
    name: 'River Crossing',
    levels: 'Trails 6 – 10',
    badge: 'RAPIDS & WATERFALLS',
    description: 'Fast timber boardwalks spanning rushing alpine rivers flanked by cascading cliff waterfalls.',
    image: '/images/games/stratos-runner-3d/worlds/world-02-river-crossing.webp',
    accent: '#39BDEB',
  },
  {
    id: 3,
    slug: 'mountain-trail',
    name: 'Mountain Trail',
    levels: 'Trails 11 – 15',
    badge: 'ALPINE PEAKS',
    description: 'Rugged highland stone ridges, snow-crowned peaks, evergreen pines, and gusting ridge passes.',
    image: '/images/games/stratos-runner-3d/worlds/world-03-mountain-trail.webp',
    accent: '#A3D977',
  },
  {
    id: 4,
    slug: 'autumn-forest',
    name: 'Autumn Forest',
    levels: 'Trails 16 – 20',
    badge: 'GOLDEN HARVEST',
    description: 'Warm amber foliage, crisp harvest sunlight streaming through towering maples, and timber gates.',
    image: '/images/games/stratos-runner-3d/worlds/world-04-autumn-forest.webp',
    accent: '#FFD580',
  },
  {
    id: 5,
    slug: 'tropical-paradise',
    name: 'Tropical Paradise',
    levels: 'Trails 21 – 25',
    badge: 'EMERALD LAGOON',
    description: 'Swaying coastal palms, turquoise lagoon bridges, sandstone cliffs, and ocean breeze sprints.',
    image: '/images/games/stratos-runner-3d/worlds/world-05-tropical-paradise.webp',
    accent: '#39BDEB',
  },
  {
    id: 6,
    slug: 'sky-valley',
    name: 'Sky Valley',
    levels: 'Trails 26 – 30',
    badge: 'HIGHLAND HORIZON',
    description: 'Sun-drenched mountain summit walkways winding above golden clouds toward The Last Horizon.',
    image: '/images/games/stratos-runner-3d/worlds/world-06-sky-valley.webp',
    accent: '#FFD580',
  },
];

const WILDERNESS_ELEMENTS = [
  {
    tag: 'JUMP HAZARD',
    title: 'Fallen Logs & Rocks',
    detail: 'Moss-covered fallen tree trunks and trail boulders block single lanes. Leap cleanly over them mid-stride.',
    accent: '#A3D977',
  },
  {
    tag: 'SLIDE HAZARD',
    title: 'Wooden Canopy Arches',
    detail: 'Timber trail portals draped in dense greenery span the path overhead. Drop into a slide or switch lanes.',
    accent: '#FFD580',
  },
  {
    tag: 'MOVING HAZARD',
    title: 'Rolling Trail Wheels',
    detail: 'Spinning timber and stone wheels sweep down steeper valley grades with clear telegraphing across 3 lanes.',
    accent: '#39BDEB',
  },
  {
    tag: 'TRAIL PICKUPS',
    title: 'Sun Coins & Nature Gems',
    detail: 'Collect shimmering trail coins in safe lines and grab Shield or Wind Sprint crystals to conquer harder stages.',
    accent: '#65A843',
  },
];

function Keycap({ label, wide = false }: { label: string; wide?: boolean }) {
  return (
    <kbd
      className={`inline-flex items-center justify-center rounded-xl border border-[#2C4A3B] bg-[#14231E] text-[#F4FBF6] font-mono text-xs font-bold shadow-[0_5px_0_#0A1310,0_10px_20px_-6px_rgba(34,139,69,0.32),inset_0_1px_0_rgba(163,217,119,0.22)] ${
        wide ? 'px-5 h-10 min-w-[96px]' : 'w-10 h-10'
      }`}
    >
      {label}
    </kbd>
  );
}

export function StratosRunnerExperience({
  game,
  similar,
}: {
  game: GameRegistryEntry;
  similar: GameRegistryEntry[];
}) {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const prefersReducedMotion = useReducedMotion();

  const [isPlaying, setIsPlaying] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const [promoShot, setPromoShot] = useState<'hero' | 1 | 2 | 3 | 4 | 5 | 6 | null>(null);
  const [promoReady, setPromoReady] = useState(false);
  const promoCanvasRef = useRef<HTMLCanvasElement>(null);
  const playerSectionRef = useRef<HTMLDivElement>(null);
  const controlsSectionRef = useRef<HTMLDivElement>(null);
  const worldsSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('promoShot');
    if (!raw) return;
    if (raw === 'hero') {
      setPromoShot('hero');
      return;
    }
    const num = Number(raw);
    if (num >= 1 && num <= 6) {
      setPromoShot(num as 1 | 2 | 3 | 4 | 5 | 6);
    }
  }, []);

  useEffect(() => {
    if (!promoShot || !promoCanvasRef.current) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    setPromoReady(false);

    import('@playgrid/game-endless-runner').then(async (mod) => {
      if (cancelled || !promoCanvasRef.current) return;
      dispose = await mod.renderStratosPromoShot(promoCanvasRef.current, promoShot);
      if (!cancelled) setPromoReady(true);
    });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [promoShot]);

  if (promoShot) {
    return (
      <div className="fixed inset-0 z-[9999] bg-[#0B1412] overflow-hidden">
        <canvas
          ref={promoCanvasRef}
          data-promo-ready={promoReady ? 'true' : 'false'}
          className="w-full h-full block"
        />
      </div>
    );
  }

  const handlePlayNow = () => {
    setIsPlaying(true);
    setTimeout(() => {
      playerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleScrollToWorlds = () => {
    worldsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      setFavorited(!favorited);
    } catch {
      // Ignore transient failure
    } finally {
      setFavLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1412] text-[#F4FBF6]">
      {/* 1. SCENIC 3D NATURE RUNNER HERO */}
      <section className="relative overflow-hidden border-b border-[#1D322A] bg-gradient-to-b from-[#0E1E19] via-[#0B1412] to-[#0B1412]">
        <div
          className="pointer-events-none absolute -top-40 right-0 w-[620px] h-[620px] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #65A843 0%, transparent 70%)' }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:py-16 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={prefersReducedMotion ? undefined : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-5 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#228B45]/20 border border-[#65A843]/40 text-[11px] font-black tracking-[0.16em] text-[#A3D977] uppercase">
                <Trees className="w-3.5 h-3.5" />
                3D NATURE ENDLESS RUNNER
              </div>

              <div className="space-y-3">
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.02]">
                  STRATOS <span className="text-[#65A843]">RUNNER</span>
                </h1>
                <p className="text-base sm:text-lg text-[#C7D9CE] leading-relaxed max-w-md">
                  Sprint across wooden river bridges, alpine mountain paths, sunlit canopies, and scenic highland valleys.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#C7D9CE]">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101B18] border border-[#1D322A]">
                  <Mountain className="w-3.5 h-3.5 text-[#65A843]" />
                  6 Scenic Worlds
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101B18] border border-[#1D322A]">
                  <Compass className="w-3.5 h-3.5 text-[#FFD580]" />
                  30 Handcrafted Trails
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101B18] border border-[#1D322A]">
                  <Keyboard className="w-3.5 h-3.5 text-[#39BDEB]" />
                  Keyboard &amp; Touch
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handlePlayNow}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#228B45] hover:bg-[#1B7237] text-white font-black text-sm tracking-wider shadow-[0_14px_30px_-10px_rgba(34,139,69,0.75)] transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  PLAY NOW
                </button>
                <button
                  type="button"
                  onClick={handleScrollToWorlds}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#101B18] hover:bg-[#172823] border border-[#294439] text-[#F4FBF6] font-bold text-sm transition-colors cursor-pointer"
                >
                  EXPLORE 6 WORLDS
                </button>
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  disabled={favLoading}
                  aria-label="Favorite Stratos Runner"
                  className={`inline-flex items-center justify-center w-11 h-11 rounded-xl border transition-colors cursor-pointer ${
                    favorited
                      ? 'bg-[#228B45]/25 border-[#65A843] text-[#A3D977]'
                      : 'bg-[#101B18] border-[#294439] text-[#C7D9CE] hover:border-[#65A843]/70'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="lg:col-span-7"
            >
              <div className="relative rounded-2xl overflow-hidden border border-[#65A843]/35 bg-[#101B18] shadow-[0_28px_60px_-24px_rgba(16,42,27,0.85)]">
                <img
                  src="/images/games/stratos-runner-3d/hero-thumbnail.webp"
                  alt="Stratos Runner athlete sprinting across a sunlit forest trail and river bridge"
                  className="w-full h-auto block aspect-[16/9] object-cover"
                />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#0B1412]/80 border border-[#2C4A3B] backdrop-blur-md text-[11px] font-bold">
                  <span className="text-[#A3D977] uppercase tracking-wider">Real-Time 3D WebGL · PBR Daylight</span>
                  <span className="text-[#FFD580]">6 Natural Biomes · 30 Trail Levels</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. EMBEDDED LIVE GAME PLAYER STAGE */}
      {isPlaying && (
        <section ref={playerSectionRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-4">
          <div className="rounded-2xl overflow-hidden border border-[#65A843]/45 bg-[#08100E] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)]">
            <GamePlayerClient
              game={game}
              theme="dark-racing"
              onExit={() => setIsPlaying(false)}
            />
          </div>
        </section>
      )}

      {/* 3. SIX SCENIC NATURAL WORLDS SHOWCASE */}
      <section
        ref={worldsSectionRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-7"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] font-black tracking-[0.16em] text-[#65A843] uppercase">
              WORLD EXPEDITION
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Six Natural Worlds to Run
            </h2>
          </div>
          <p className="text-sm text-[#9FB5A8] max-w-sm">
            Every world features live directional sunlight, layered forests, flowing rivers, bridges, waterfalls, and escalating trail challenges.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {NATURAL_WORLDS.map((w) => (
            <div
              key={w.slug}
              className="group rounded-2xl overflow-hidden bg-[#101B18] border border-[#1D322A] hover:border-[#65A843]/60 transition-all duration-200 hover:-translate-y-1 flex flex-col"
            >
              <div className="aspect-[16/9] overflow-hidden bg-[#0B1412] border-b border-[#1D322A] relative">
                <img
                  src={w.image}
                  alt={`${w.name} 3D scenic environment`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span
                  className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#0B1412]/80 backdrop-blur-sm border border-[#2C4A3B] text-[10px] font-black tracking-wider uppercase"
                  style={{ color: w.accent }}
                >
                  WORLD 0{w.id} · {w.badge}
                </span>
              </div>
              <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold text-[#F4FBF6]">{w.name}</h3>
                    <span className="text-[11px] font-bold text-[#FFD580]">{w.levels}</span>
                  </div>
                  <p className="text-sm text-[#9FB5A8] leading-relaxed">{w.description}</p>
                </div>
                <button
                  type="button"
                  onClick={handlePlayNow}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#162721] hover:bg-[#228B45] border border-[#294439] hover:border-[#65A843] text-xs font-extrabold tracking-wider uppercase text-[#F4FBF6] transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Run {w.name}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. WILDERNESS OBSTACLES & TRAIL FEATURES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#1D322A]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <span className="text-[11px] font-black tracking-[0.16em] text-[#65A843] uppercase">
              NATURAL HAZARDS &amp; GEAR
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Fluid Movement Through the Wild
            </h2>
            <p className="text-sm text-[#9FB5A8] leading-relaxed">
              Read fallen logs, trail rocks, canopy arches, and rolling wheels ahead while collecting Sun Coins to unlock all six runner trail outfits.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#101B18] border border-[#1D322A] flex items-center gap-2.5">
                <Sun className="w-4 h-4 text-[#FFD580] shrink-0" />
                <span className="font-bold text-[#E6F2EA]">Daylight HDR Sky</span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#101B18] border border-[#1D322A] flex items-center gap-2.5">
                <Waves className="w-4 h-4 text-[#39BDEB] shrink-0" />
                <span className="font-bold text-[#E6F2EA]">Rivers &amp; Waterfalls</span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#101B18] border border-[#1D322A] flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-[#65A843] shrink-0" />
                <span className="font-bold text-[#E6F2EA]">3-Lane Trail Depth</span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#101B18] border border-[#1D322A] flex items-center gap-2.5">
                <Shield className="w-4 h-4 text-[#A3D977] shrink-0" />
                <span className="font-bold text-[#E6F2EA]">Shield &amp; Wind Gems</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {WILDERNESS_ELEMENTS.map((item) => (
              <div
                key={item.title}
                className="p-5 rounded-2xl bg-[#101B18] border border-[#1D322A] space-y-2"
              >
                <span
                  className="text-[10px] font-black tracking-[0.14em] uppercase"
                  style={{ color: item.accent }}
                >
                  {item.tag}
                </span>
                <h3 className="text-base font-extrabold text-[#F4FBF6]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#9FB5A8] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. CONTROLS & HOW TO PLAY */}
      <section
        id="how-to-play"
        ref={controlsSectionRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#1D322A] space-y-7"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] font-black tracking-[0.16em] text-[#65A843] uppercase">
              HOW TO PLAY
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">Controls</h2>
          </div>
          <div className="inline-flex items-center gap-2 text-xs text-[#9FB5A8]">
            <Smartphone className="w-4 h-4 text-[#39BDEB]" />
            <span>Supports touch swipe Left / Right / Up / Down on mobile</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-6 rounded-2xl bg-[#101B18] border border-[#1D322A] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-[#F4FBF6]">Switch Trail Lane</h3>
              <span className="flex items-center gap-1 text-[#65A843]">
                <ArrowLeft className="w-4 h-4" />
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Keycap label="A" />
              <Keycap label="D" />
              <span className="text-xs text-[#7D9487] font-bold">or</span>
              <Keycap label="←" />
              <Keycap label="→" />
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#101B18] border border-[#1D322A] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-[#F4FBF6]">Jump Logs &amp; Gaps</h3>
              <ArrowUp className="w-4 h-4 text-[#FFD580]" />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Keycap label="W" />
              <Keycap label="↑" />
              <Keycap label="SPACE" wide />
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#101B18] border border-[#1D322A] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-[#F4FBF6]">Slide Canopy Arches</h3>
              <ArrowDown className="w-4 h-4 text-[#39BDEB]" />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Keycap label="S" />
              <Keycap label="↓" />
            </div>
          </div>
        </div>
      </section>

      {/* 6. SIMILAR GAMES */}
      {similar.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 border-t border-[#1D322A] space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-black tracking-[0.16em] text-[#65A843] uppercase">
                KEEP EXPLORING
              </span>
              <h2 className="text-2xl font-black tracking-tight mt-1">Similar Games</h2>
            </div>
            <Link
              href="/games"
              className="text-xs font-bold text-[#A3D977] hover:text-white transition-colors"
            >
              View All Games →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {similar.map((item) => (
              <Link
                key={item.id}
                href={`/games/${item.slug}`}
                className="group rounded-2xl overflow-hidden bg-[#101B18] border border-[#1D322A] hover:border-[#65A843]/60 transition-all hover:-translate-y-1 flex flex-col"
              >
                <div className="aspect-video overflow-hidden bg-[#08100E]">
                  <GameThumbnailImage
                    src={item.thumbnail}
                    slug={item.slug}
                    title={item.title}
                    primaryCategory={item.primaryCategory}
                    gameType={item.gameType}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-[10px] font-black tracking-wider uppercase text-[#65A843]">
                    {item.primaryCategory} · {item.gameType.toUpperCase()}
                  </div>
                  <div className="text-sm font-extrabold text-[#F4FBF6] group-hover:text-[#A3D977] transition-colors">
                    {item.title}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
