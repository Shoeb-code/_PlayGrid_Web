'use client';

import type {
  CategorySummary,
  GameRegistryEntry,
  HomepageAdventuresConfig,
  HomepageCategoriesConfig,
  HomepageDiscoveryConfig,
  HomepageEasygoingConfig,
  HomepageHeroConfig,
  HomepagePlayFriendsConfig,
  HomepagePopularConfig,
  HomepageRecommendedConfig,
  HomepageRelaxConfig,
  LeaderboardEntry,
} from '@playgrid/shared-types';
import { Button, SurfaceCard } from '@playgrid/ui';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, Trophy } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React from 'react';
import { AdventuresCarousel } from '@/components/AdventuresCarousel';
import { FindYourKindOfFun } from '@/components/FindYourKindOfFun';
import { GameRail } from '@/components/GameRail';
import { HeroSection } from '@/components/hero/HeroSection';
import { NeedALittleBreak } from '@/components/NeedALittleBreak';
import { PlayWithFriends } from '@/components/PlayWithFriends';
import { PopularRightNow } from '@/components/PopularRightNow';
import { DiscoveryUniverse } from '@/components/discovery/DiscoveryUniverse';
import { RecommendedGamesStudio } from '@/components/recommendations/RecommendedGamesStudio';
import { apiFetch, type ProfilePayload } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

export function HomeClient({
  games,
  categories,
  leaderboard,
  hero,
  popular,
  categoriesConfig,
  playFriends,
  relax,
  easygoing,
  adventures,
  recommended,
  discovery,
}: {
  games: GameRegistryEntry[];
  categories: CategorySummary[];
  leaderboard: LeaderboardEntry[];
  hero: HomepageHeroConfig;
  popular: HomepagePopularConfig;
  categoriesConfig: HomepageCategoriesConfig;
  playFriends: HomepagePlayFriendsConfig;
  relax: HomepageRelaxConfig;
  easygoing: HomepageEasygoingConfig;
  adventures: HomepageAdventuresConfig;
  recommended: HomepageRecommendedConfig;
  discovery: HomepageDiscoveryConfig;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { user, token } = useAuthStore();
  void prefersReducedMotion;

  const profileQuery = useQuery({
    queryKey: ['home-recent', user?.id],
    queryFn: () => apiFetch<ProfilePayload>('/api/profile', { token }),
    enabled: Boolean(user && token),
  });

  const recentlyPlayedGames: GameRegistryEntry[] = (profileQuery.data?.recentSessions ?? [])
    .map((s) => games.find((g) => g.slug === s.gameSlug))
    .filter((g): g is GameRegistryEntry => Boolean(g))
    .filter((g, i, arr) => arr.findIndex((x) => x.slug === g.slug) === i);

  const trending = games.filter((g) => g.trending);
  const popularRightNow = [...(trending.length > 0 ? trending : games)]
    .sort((a, b) => b.playCount - a.playCount)
    .slice(0, 8);
  const multiplayerGames = games.filter((g) => g.playerMode === 'multiplayer' || g.playerMode === 'both');
  const relaxGames = games.filter(
    (g) =>
      g.categories.includes('puzzle') ||
      g.categories.includes('casual-games') ||
      g.categories.includes('arcade')
  );
  const recentlyAdded = [...games].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const quickPlayTarget = games.find((g) => g.slug === 'stratos-runner-3d') ?? games[0];
  const playedSlugs = recentlyPlayedGames.map((g) => g.slug);
  const userFavorites = profileQuery.data?.favorites ?? [];
  const userRecentSessions = profileQuery.data?.recentSessions ?? [];
  const spotlightExcludeSlugs = [
    quickPlayTarget?.slug,
    popularRightNow[0]?.slug,
  ].filter((s): s is string => Boolean(s));

  return (
    <div className="pb-10 overflow-x-hidden">
      {/* =====================================================================
          1. HERO SECTION — CMS-Managed AAA Cinematic Gaming Showcase
         ===================================================================== */}
      <HeroSection hero={hero} />

      {/* =====================================================================
          2. TRENDING GAMES — Popular Right Now (Swiss Editorial Showcase)
         ===================================================================== */}
      <div id="explore-games">
        <PopularRightNow games={popularRightNow} allGames={games} config={popular} />
      </div>

      {/* =====================================================================
          3. EXPLORE CATEGORIES — Find Your Kind of Fun
         ===================================================================== */}
      <FindYourKindOfFun categories={categories} games={games} config={categoriesConfig} />

      {/* =====================================================================
          4. MULTIPLAYER SECTION — Play With Friends
         ===================================================================== */}
      <PlayWithFriends
        multiplayerGames={multiplayerGames}
        allGames={games}
        config={playFriends}
      />

      {/* =====================================================================
          5. RELAX & PLAY SECTION — Need a Little Break?
         ===================================================================== */}
      <NeedALittleBreak
        games={relaxGames}
        allGames={games}
        categories={categories}
        config={relax}
        easygoingConfig={easygoing}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 space-y-20">
        {/* Recently Played for Logged-in Users */}
        {user && recentlyPlayedGames.length > 0 && (
          <GameRail
            title="Jump Back In"
            subtitle="Pick up right where you left off."
            href="/profile"
            games={recentlyPlayedGames}
          />
        )}

        {/* ===================================================================
            6. NEW & DISCOVERED GAMES — Horizontal Carousels
           =================================================================== */}
        <div className="space-y-14">
          <GameRail
            title="New Games & Recently Added"
            subtitle="Fresh releases ready to play in your browser."
            href="/games?sort=recent"
            games={recentlyAdded}
          />
        </div>
      </div>

      {/* ===================================================================
          6A. 3D ADVENTURES — Stylized 3D Game Gallery Carousel (CMS-Managed)
         =================================================================== */}
      <div className="mt-8">
        <AdventuresCarousel games={games} config={adventures} />
      </div>

      {/* ===================================================================
          6B. RECOMMENDED GAMES — Editorial 3D Recommendation Studio
         =================================================================== */}
      <div className="mt-6">
        <RecommendedGamesStudio
          games={games}
          favorites={userFavorites}
          recentSessions={userRecentSessions}
          excludeSlugs={spotlightExcludeSlugs}
          config={recommended}
        />
      </div>

      {/* ===================================================================
          6C. DISCOVER SOMETHING NEW — Interactive 3D Discovery Universe
         =================================================================== */}
      <div>
        <DiscoveryUniverse games={games} playedSlugs={playedSlugs} config={discovery} />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 space-y-20">
        {/* ===================================================================
            7. FRIENDLY LEADERBOARD PREVIEW
           =================================================================== */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <SurfaceCard className="lg:col-span-8 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-[#A75A32]" />
                <h2 className="text-lg font-extrabold text-[#F5F2EF]">Community High Scores</h2>
              </div>
              <Link
                href="/leaderboards"
                className="text-xs font-bold text-[#A75A32] hover:text-[#F5F2EF] transition-colors"
              >
                Full rankings →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-[#A49B93] border-b border-[#29221D]">
                  <tr>
                    <th className="py-2.5 pr-4">Rank</th>
                    <th className="py-2.5 pr-4">Player</th>
                    <th className="py-2.5 pr-4">Game</th>
                    <th className="py-2.5 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#29221D]/70">
                  {leaderboard.slice(0, 5).map((entry) => (
                    <tr
                      key={`${entry.rank}-${entry.userId}-${entry.gameId}`}
                      className="hover:bg-[#100F0D]"
                    >
                      <td className="py-3 pr-4 font-extrabold text-[#A75A32]">#{entry.rank}</td>
                      <td className="py-3 pr-4 text-[#F5F2EF] font-semibold flex items-center gap-2">
                        {entry.username}
                        {entry.verified && (
                          <span title="Server-verified score">
                            <ShieldCheck className="w-4 h-4 text-[#A75A32]" />
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[#A49B93]">
                        <Link href={`/games/${entry.gameSlug}`} className="hover:text-[#F5F2EF] font-medium">
                          {entry.gameTitle}
                        </Link>
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-[#F5F2EF]">
                        {entry.score.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {leaderboard.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-[#A49B93]">
                        Play any game to set the first score on the board!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-4 p-6 space-y-4 bg-gradient-to-br from-[#141210] to-[#100F0D]">
            <h3 className="text-xl font-extrabold text-[#F5F2EF]">
              Save Your Progress &amp; Compete
            </h3>
            <p className="text-sm text-[#A49B93] leading-relaxed">
              Create a free account to save favorite games, unlock playful achievements, and keep track of your personal bests.
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <Link href={user ? '/profile' : '/register'}>
                <Button className="w-full">{user ? 'Open My Profile' : 'Create Free Account'}</Button>
              </Link>
              <Link href="/games">
                <Button variant="secondary" className="w-full">
                  Browse All Games
                </Button>
              </Link>
            </div>
          </SurfaceCard>
        </section>
      </div>
    </div>
  );
}
