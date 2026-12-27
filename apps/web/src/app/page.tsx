import React from 'react';
import { HomeClient } from '@/components/HomeClient';
import {
  fetchCategoriesSafe,
  fetchGamesSafe,
  fetchLeaderboardSafe,
  fetchPublishedHeroSafe,
  fetchPublishedPopularSafe,
} from '@/lib/api-client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [gamesRes, categories, leaderboard, hero] = await Promise.all([
    fetchGamesSafe('limit=40'),
    fetchCategoriesSafe(),
    fetchLeaderboardSafe('global', undefined, 10),
    fetchPublishedHeroSafe(),
  ]);
  const popular = await fetchPublishedPopularSafe(gamesRes.items);

  return (
    <HomeClient
      games={gamesRes.items}
      categories={categories}
      leaderboard={leaderboard}
      hero={hero}
      popular={popular}
    />
  );
}
