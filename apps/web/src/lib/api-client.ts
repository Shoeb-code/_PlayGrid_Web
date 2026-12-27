import {
  CORE_GAME_REGISTRY,
  PLATFORM_CATEGORIES,
  dedupeGamesByCanonicalKey,
  getCanonicalGameKey,
  getSimilarGames,
} from '@playgrid/game-registry';
import {
  createDefaultGameApexCircuitConfig,
  createDefaultHomepageAdventuresConfig,
  createDefaultHomepageCategoriesConfig,
  createDefaultHomepageDiscoveryConfig,
  createDefaultHomepageEasygoingConfig,
  createDefaultHomepageHeroConfig,
  createDefaultHomepagePlayFriendsConfig,
  createDefaultHomepagePopularConfig,
  createDefaultHomepageRecommendedConfig,
  createDefaultHomepageRelaxConfig,
  createDefaultSiteFooterConfig,
  type AchievementItem,
  type AdminAnalytics,
  type CategorySummary,
  type DeveloperSubmission,
  type GameApexCircuitAdminState,
  type GameApexCircuitConfig,
  type GameRegistryEntry,
  type GameSessionRecord,
  type HomepageAdventuresAdminState,
  type HomepageAdventuresConfig,
  type HomepageCategoriesAdminState,
  type HomepageCategoriesConfig,
  type HomepageDiscoveryAdminState,
  type HomepageDiscoveryConfig,
  type HomepageEasygoingAdminState,
  type HomepageEasygoingConfig,
  type HomepageHeroAdminState,
  type HomepageHeroConfig,
  type HomepagePlayFriendsAdminState,
  type HomepagePlayFriendsConfig,
  type HomepagePopularAdminState,
  type HomepagePopularConfig,
  type HomepageRecommendedAdminState,
  type HomepageRecommendedConfig,
  type HomepageRelaxAdminState,
  type HomepageRelaxConfig,
  type LeaderboardEntry,
  type RoomSummary,
  type SiteFooterAdminState,
  type SiteFooterConfig,
  type UploadedMediaAsset,
  type UserProfile,
} from '@playgrid/shared-types';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export const COLYSEUS_URL =
  process.env.NEXT_PUBLIC_COLYSEUS_URL ?? 'ws://localhost:2567';

export class ApiError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has('Content-Type') && rest.body) {
    mergedHeaders.set('Content-Type', 'application/json');
  }
  if (token) {
    mergedHeaders.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: mergedHeaders,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      (data as { error?: string }).error ?? `Request failed (${res.status})`,
      res.status
    );
  }
  return data as T;
}

function filterAndSortGames(
  baseItems: GameRegistryEntry[],
  query = ''
): {
  items: GameRegistryEntry[];
  total: number;
  page: number;
  totalPages: number;
} {
  const params = new URLSearchParams(query);
  const search = params.get('search')?.trim().toLowerCase() ?? '';
  const category = params.get('category') ?? 'all';
  const playerMode = params.get('playerMode') ?? 'all';
  const gameType = params.get('gameType') ?? 'all';
  const sort = params.get('sort') ?? 'popular';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const limit = Math.max(1, Number(params.get('limit') ?? 40) || 40);

  let list = dedupeGamesByCanonicalKey([
    ...baseItems,
    ...CORE_GAME_REGISTRY.filter((g) => g.status === 'published'),
  ]).filter((g) => g.status === 'published');

  if (search) {
    list = list.filter(
      (g) =>
        g.title.toLowerCase().includes(search) ||
        g.shortDescription.toLowerCase().includes(search) ||
        g.categories.some((c) => c.toLowerCase().includes(search))
    );
  }
  if (category && category !== 'all') {
    list = list.filter((g) => g.categories.includes(category));
  }
  if (playerMode && playerMode !== 'all') {
    list = list.filter((g) => g.playerMode === playerMode || g.playerMode === 'both');
  }
  if (gameType && gameType !== 'all') {
    list = list.filter((g) => g.gameType === gameType);
  }

  if (sort === 'recent') {
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (sort === 'rating') {
    list.sort((a, b) => b.rating - a.rating);
  } else {
    list.sort((a, b) => b.playCount - a.playCount);
  }

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  return {
    items: list.slice(start, start + limit),
    total,
    page,
    totalPages,
  };
}

export async function fetchGamesSafe(query = ''): Promise<{
  items: GameRegistryEntry[];
  total: number;
  page: number;
  totalPages: number;
}> {
  try {
    const res = await apiFetch<{
      items: GameRegistryEntry[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/api/games${query ? `?${query}` : ''}`, { cache: 'no-store' });

    const merged = filterAndSortGames(res.items, query);
    // When page 1 returns fewer items than merged (e.g. stale remote store), return merged catalog cleanly
    if (merged.total > res.total || res.items.some((i) => !getCanonicalGameKey(i))) {
      return merged;
    }
    return res;
  } catch {
    return filterAndSortGames([], query);
  }
}

export async function fetchCategoriesSafe(): Promise<CategorySummary[]> {
  try {
    const res = await apiFetch<{ categories: CategorySummary[] }>('/api/categories', { cache: 'no-store' });
    return res.categories;
  } catch {
    return PLATFORM_CATEGORIES;
  }
}

export async function fetchGameBySlugSafe(slug: string): Promise<{
  game: GameRegistryEntry;
  similar: GameRegistryEntry[];
} | null> {
  try {
    const res = await apiFetch<{ game: GameRegistryEntry; similar: GameRegistryEntry[] }>(
      `/api/games/${encodeURIComponent(slug)}`,
      { cache: 'no-store' }
    );
    const pool = dedupeGamesByCanonicalKey([res.game, ...res.similar, ...CORE_GAME_REGISTRY]);
    return {
      game: res.game,
      similar: getSimilarGames(pool, res.game, 4),
    };
  } catch {
    const found = CORE_GAME_REGISTRY.find((g) => g.slug === slug);
    if (!found) return null;
    return {
      game: found,
      similar: getSimilarGames(CORE_GAME_REGISTRY, found, 4),
    };
  }
}

export async function fetchLeaderboardSafe(
  period: 'global' | 'weekly' | 'monthly' = 'global',
  gameSlug?: string,
  limit = 20
): Promise<LeaderboardEntry[]> {
  try {
    const params = new URLSearchParams({ period, limit: String(limit) });
    if (gameSlug) params.set('gameSlug', gameSlug);
    const res = await apiFetch<{ entries: LeaderboardEntry[] }>(`/api/leaderboards?${params.toString()}`, {
      cache: 'no-store',
    });
    return res.entries;
  } catch {
    return [];
  }
}

export async function fetchPublishedHeroSafe(): Promise<HomepageHeroConfig> {
  try {
    const res = await apiFetch<{ hero: HomepageHeroConfig | null }>('/api/cms/hero', {
      cache: 'no-store',
    });
    if (res.hero) return res.hero;
    return createDefaultHomepageHeroConfig();
  } catch {
    return createDefaultHomepageHeroConfig();
  }
}

export async function fetchPublishedPopularSafe(
  fallbackGames: GameRegistryEntry[] = CORE_GAME_REGISTRY
): Promise<HomepagePopularConfig> {
  try {
    const res = await apiFetch<{ popular: HomepagePopularConfig | null }>('/api/cms/popular', {
      cache: 'no-store',
    });
    if (res.popular) return res.popular;
    return createDefaultHomepagePopularConfig(fallbackGames);
  } catch {
    return createDefaultHomepagePopularConfig(fallbackGames);
  }
}

export async function fetchPublishedCategoriesSafe(
  fallbackCategories: CategorySummary[] = PLATFORM_CATEGORIES,
  fallbackGames: GameRegistryEntry[] = CORE_GAME_REGISTRY
): Promise<HomepageCategoriesConfig> {
  try {
    const res = await apiFetch<{ categoriesConfig: HomepageCategoriesConfig | null }>(
      '/api/cms/categories',
      { cache: 'no-store' }
    );
    if (res.categoriesConfig) return res.categoriesConfig;
    return createDefaultHomepageCategoriesConfig(fallbackCategories, fallbackGames);
  } catch {
    return createDefaultHomepageCategoriesConfig(fallbackCategories, fallbackGames);
  }
}

export async function fetchPublishedPlayFriendsSafe(): Promise<HomepagePlayFriendsConfig> {
  try {
    const res = await apiFetch<{ playFriends: HomepagePlayFriendsConfig | null }>(
      '/api/cms/play-friends',
      { cache: 'no-store' }
    );
    if (res.playFriends) return res.playFriends;
    return createDefaultHomepagePlayFriendsConfig();
  } catch {
    return createDefaultHomepagePlayFriendsConfig();
  }
}

export async function fetchPublishedRelaxSafe(): Promise<HomepageRelaxConfig> {
  try {
    const res = await apiFetch<{ relax: HomepageRelaxConfig | null }>(
      '/api/cms/relax',
      { cache: 'no-store' }
    );
    if (res.relax) return res.relax;
    return createDefaultHomepageRelaxConfig();
  } catch {
    return createDefaultHomepageRelaxConfig();
  }
}

export async function fetchPublishedRecommendedSafe(
  fallbackGames: GameRegistryEntry[] = CORE_GAME_REGISTRY
): Promise<HomepageRecommendedConfig> {
  try {
    const res = await apiFetch<{ recommended: HomepageRecommendedConfig | null }>(
      '/api/cms/recommended',
      { cache: 'no-store' }
    );
    if (res.recommended) return res.recommended;
    return createDefaultHomepageRecommendedConfig(fallbackGames);
  } catch {
    return createDefaultHomepageRecommendedConfig(fallbackGames);
  }
}

export async function fetchPublishedDiscoverySafe(
  fallbackGames: GameRegistryEntry[] = CORE_GAME_REGISTRY
): Promise<HomepageDiscoveryConfig> {
  try {
    const res = await apiFetch<{ discovery: HomepageDiscoveryConfig | null }>(
      '/api/cms/discovery',
      { cache: 'no-store' }
    );
    if (res.discovery) return res.discovery;
    return createDefaultHomepageDiscoveryConfig(fallbackGames);
  } catch {
    return createDefaultHomepageDiscoveryConfig(fallbackGames);
  }
}

export async function fetchPublishedFooterSafe(): Promise<SiteFooterConfig> {
  try {
    const res = await apiFetch<{ footer: SiteFooterConfig | null }>('/api/cms/footer', {
      cache: 'no-store',
    });
    if (res.footer) return res.footer;
    return createDefaultSiteFooterConfig();
  } catch {
    return createDefaultSiteFooterConfig();
  }
}

export async function fetchPublishedEasygoingSafe(
  fallbackGames: GameRegistryEntry[] = CORE_GAME_REGISTRY
): Promise<HomepageEasygoingConfig> {
  try {
    const res = await apiFetch<{ easygoing: HomepageEasygoingConfig | null }>('/api/cms/easygoing', {
      cache: 'no-store',
    });
    if (res.easygoing) return res.easygoing;
    return createDefaultHomepageEasygoingConfig(fallbackGames);
  } catch {
    return createDefaultHomepageEasygoingConfig(fallbackGames);
  }
}

export async function fetchPublishedAdventuresSafe(
  fallbackGames: GameRegistryEntry[] = CORE_GAME_REGISTRY
): Promise<HomepageAdventuresConfig> {
  try {
    const res = await apiFetch<{ adventures: HomepageAdventuresConfig | null }>('/api/cms/adventures', {
      cache: 'no-store',
    });
    if (res.adventures) return res.adventures;
    return createDefaultHomepageAdventuresConfig(fallbackGames);
  } catch {
    return createDefaultHomepageAdventuresConfig(fallbackGames);
  }
}

export async function fetchPublishedApexCircuitSafe(): Promise<GameApexCircuitConfig> {
  try {
    const res = await apiFetch<{ apexCircuit: GameApexCircuitConfig | null }>(
      '/api/cms/games/apex-circuit-3d',
      { cache: 'no-store' }
    );
    if (res.apexCircuit) return res.apexCircuit;
    return createDefaultGameApexCircuitConfig();
  } catch {
    return createDefaultGameApexCircuitConfig();
  }
}

export type ProfilePayload = {
  user: UserProfile;
  favorites: GameRegistryEntry[];
  achievements: AchievementItem[];
  recentSessions: GameSessionRecord[];
  bestScores: LeaderboardEntry[];
};

export type AdminAnalyticsPayload = { analytics: AdminAnalytics };
export type AdminSubmissionsPayload = { submissions: DeveloperSubmission[] };
export type RoomPayload = { room: RoomSummary };
export type {
  GameApexCircuitAdminState,
  GameApexCircuitConfig,
  HomepageAdventuresAdminState,
  HomepageAdventuresConfig,
  HomepageCategoriesAdminState,
  HomepageCategoriesConfig,
  HomepageDiscoveryAdminState,
  HomepageDiscoveryConfig,
  HomepageEasygoingAdminState,
  HomepageEasygoingConfig,
  HomepageHeroAdminState,
  HomepageHeroConfig,
  HomepagePlayFriendsAdminState,
  HomepagePlayFriendsConfig,
  HomepagePopularAdminState,
  HomepagePopularConfig,
  HomepageRecommendedAdminState,
  HomepageRecommendedConfig,
  HomepageRelaxAdminState,
  HomepageRelaxConfig,
  SiteFooterAdminState,
  SiteFooterConfig,
  UploadedMediaAsset,
};
