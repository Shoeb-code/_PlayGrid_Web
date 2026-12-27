import React from 'react';
import { HomeClient } from '@/components/HomeClient';
import {
  fetchCategoriesSafe,
  fetchGamesSafe,
  fetchLeaderboardSafe,
  fetchPublishedCategoriesSafe,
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
  const [popular, categoriesConfig] = await Promise.all([
    fetchPublishedPopularSafe(gamesRes.items),
    fetchPublishedCategoriesSafe(categories, gamesRes.items),
  ]);

  return (
    <HomeClient
      games={gamesRes.items}
      categories={categories}
      leaderboard={leaderboard}
      hero={hero}
      popular={popular}
      categoriesConfig={categoriesConfig}
    />
  );
}
