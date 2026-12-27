import React from 'react';
import { HomeClient } from '@/components/HomeClient';
import {
  fetchCategoriesSafe,
  fetchGamesSafe,
  fetchLeaderboardSafe,
  fetchPublishedAdventuresSafe,
  fetchPublishedCategoriesSafe,
  fetchPublishedDiscoverySafe,
  fetchPublishedEasygoingSafe,
  fetchPublishedHeroSafe,
  fetchPublishedPlayFriendsSafe,
  fetchPublishedPopularSafe,
  fetchPublishedRecommendedSafe,
  fetchPublishedRelaxSafe,
} from '@/lib/api-client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [gamesRes, categories, leaderboard, hero] = await Promise.all([
    fetchGamesSafe('limit=40'),
    fetchCategoriesSafe(),
    fetchLeaderboardSafe('global', undefined, 10),
    fetchPublishedHeroSafe(),
  ]);
  const [popular, categoriesConfig, playFriends, relax, easygoing, adventures, recommended, discovery] = await Promise.all([
    fetchPublishedPopularSafe(gamesRes.items),
    fetchPublishedCategoriesSafe(categories, gamesRes.items),
    fetchPublishedPlayFriendsSafe(),
    fetchPublishedRelaxSafe(),
    fetchPublishedEasygoingSafe(gamesRes.items),
    fetchPublishedAdventuresSafe(gamesRes.items),
    fetchPublishedRecommendedSafe(gamesRes.items),
    fetchPublishedDiscoverySafe(gamesRes.items),
  ]);

  return (
    <HomeClient
      games={gamesRes.items}
      categories={categories}
      leaderboard={leaderboard}
      hero={hero}
      popular={popular}
      categoriesConfig={categoriesConfig}
      playFriends={playFriends}
      relax={relax}
      easygoing={easygoing}
      adventures={adventures}
      recommended={recommended}
      discovery={discovery}
    />
  );
}
