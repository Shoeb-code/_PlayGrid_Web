import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  CORE_GAME_REGISTRY,
  PLATFORM_CATEGORIES,
  dedupeGamesByCanonicalKey,
  getCanonicalGameKey,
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
  type GameApexCircuitRevision,
  type GameRegistryEntry,
  type GameSessionRecord,
  type HomepageAdventuresAdminState,
  type HomepageAdventuresConfig,
  type HomepageAdventuresRevision,
  type HomepageCategoriesAdminState,
  type HomepageCategoriesConfig,
  type HomepageCategoriesRevision,
  type HomepageDiscoveryAdminState,
  type HomepageDiscoveryConfig,
  type HomepageDiscoveryRevision,
  type HomepageEasygoingAdminState,
  type HomepageEasygoingConfig,
  type HomepageEasygoingRevision,
  type HomepageHeroAdminState,
  type HomepageHeroConfig,
  type HomepageHeroRevision,
  type HomepagePlayFriendsAdminState,
  type HomepagePlayFriendsConfig,
  type HomepagePlayFriendsRevision,
  type HomepagePopularAdminState,
  type HomepagePopularConfig,
  type HomepagePopularRevision,
  type HomepageRecommendedAdminState,
  type HomepageRecommendedConfig,
  type HomepageRecommendedRevision,
  type HomepageRelaxAdminState,
  type HomepageRelaxConfig,
  type HomepageRelaxRevision,
  type LeaderboardEntry,
  type RoomSummary,
  type SiteFooterAdminState,
  type SiteFooterConfig,
  type SiteFooterRevision,
  type UploadedMediaAsset,
  type UserProfile,
} from '@playgrid/shared-types';
import { hashPassword } from './auth.js';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface StoredScore {
  id: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  gameId: string;
  gameSlug: string;
  gameTitle: string;
  score: number;
  verified: boolean;
  source: string;
  achievedAt: string;
}

export interface StoredStoreData {
  users: StoredUser[];
  games: GameRegistryEntry[];
  categories: CategorySummary[];
  sessions: GameSessionRecord[];
  scores: StoredScore[];
  favorites: Array<{ userId: string; gameId: string }>;
  achievements: AchievementItem[];
  userAchievements: Array<{ userId: string; achievementCode: string; unlockedAt: string }>;
  rooms: RoomSummary[];
  submissions: DeveloperSubmission[];
  homepageHero: {
    draft: HomepageHeroConfig;
    published: HomepageHeroConfig | null;
    revisions: HomepageHeroRevision[];
  };
  homepagePopular?: {
    draft: HomepagePopularConfig;
    published: HomepagePopularConfig | null;
    revisions: HomepagePopularRevision[];
  };
  homepageCategories?: {
    draft: HomepageCategoriesConfig;
    published: HomepageCategoriesConfig | null;
    revisions: HomepageCategoriesRevision[];
  };
  homepagePlayFriends?: {
    draft: HomepagePlayFriendsConfig;
    published: HomepagePlayFriendsConfig | null;
    revisions: HomepagePlayFriendsRevision[];
  };
  homepageRelax?: {
    draft: HomepageRelaxConfig;
    published: HomepageRelaxConfig | null;
    revisions: HomepageRelaxRevision[];
  };
  homepageRecommended?: {
    draft: HomepageRecommendedConfig;
    published: HomepageRecommendedConfig | null;
    revisions: HomepageRecommendedRevision[];
  };
  homepageDiscovery?: {
    draft: HomepageDiscoveryConfig;
    published: HomepageDiscoveryConfig | null;
    revisions: HomepageDiscoveryRevision[];
  };
  siteFooter?: {
    draft: SiteFooterConfig;
    published: SiteFooterConfig | null;
    revisions: SiteFooterRevision[];
  };
  homepageEasygoing?: {
    draft: HomepageEasygoingConfig;
    published: HomepageEasygoingConfig | null;
    revisions: HomepageEasygoingRevision[];
  };
  homepageAdventures?: {
    draft: HomepageAdventuresConfig;
    published: HomepageAdventuresConfig | null;
    revisions: HomepageAdventuresRevision[];
  };
  gameApexCircuit?: {
    draft: GameApexCircuitConfig;
    published: GameApexCircuitConfig | null;
    revisions: GameApexCircuitRevision[];
  };
  mediaAssets: UploadedMediaAsset[];
}

function createInitialStoreData(): StoredStoreData {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: 'user-admin-1',
        email: 'admin@playgrid.gg',
        username: 'playgrid_admin',
        displayName: 'Platform Admin',
        avatarUrl: null,
        role: 'admin',
        passwordHash: hashPassword('AdminPlayGrid2026!'),
        createdAt: now,
        stats: {
          gamesPlayed: 42,
          totalPlaytimeSeconds: 18400,
          multiplayerMatches: 12,
          multiplayerWins: 8,
          bestScore: 9820,
        },
      },
      {
        id: 'user-player-1',
        email: 'alex@playgrid.gg',
        username: 'apex_alex',
        displayName: 'Alex Mercer',
        avatarUrl: null,
        role: 'player',
        passwordHash: hashPassword('PlayerPlayGrid2026!'),
        createdAt: now,
        stats: {
          gamesPlayed: 18,
          totalPlaytimeSeconds: 7400,
          multiplayerMatches: 9,
          multiplayerWins: 5,
          bestScore: 9450,
        },
      },
      {
        id: 'user-player-2',
        email: 'kira@playgrid.gg',
        username: 'kira_volt',
        displayName: 'Kira Sato',
        avatarUrl: null,
        role: 'player',
        passwordHash: hashPassword('PlayerPlayGrid2026!'),
        createdAt: now,
        stats: {
          gamesPlayed: 27,
          totalPlaytimeSeconds: 11200,
          multiplayerMatches: 14,
          multiplayerWins: 9,
          bestScore: 11400,
        },
      },
    ],
    games: structuredClone(CORE_GAME_REGISTRY),
    categories: structuredClone(PLATFORM_CATEGORIES),
    sessions: [
      {
        id: 'sess-seed-1',
        userId: 'user-player-1',
        gameId: 'game-apex-circuit-3d',
        gameSlug: 'apex-circuit-3d',
        gameTitle: 'Apex Circuit 3D',
        gameThumbnail: '/thumbnails/apex-circuit-3d.webp',
        startedAt: new Date(Date.now() - 3600_000).toISOString(),
        endedAt: new Date(Date.now() - 3100_000).toISOString(),
        durationSeconds: 500,
        score: 9450,
      },
      {
        id: 'sess-seed-2',
        userId: 'user-player-1',
        gameId: 'game-strike-sector-arena',
        gameSlug: 'strike-sector-arena',
        gameTitle: 'Strike Sector Arena',
        gameThumbnail: '/thumbnails/strike-sector-arena.webp',
        startedAt: new Date(Date.now() - 7200_000).toISOString(),
        endedAt: new Date(Date.now() - 6800_000).toISOString(),
        durationSeconds: 400,
        score: 2400,
      },
    ],
    scores: [
      {
        id: 'score-1',
        userId: 'user-player-2',
        username: 'kira_volt',
        avatarUrl: null,
        gameId: 'game-stratos-runner-3d',
        gameSlug: 'stratos-runner-3d',
        gameTitle: 'Stratos Runner 3D',
        score: 11400,
        verified: true,
        source: 'session',
        achievedAt: new Date(Date.now() - 86400_000).toISOString(),
      },
      {
        id: 'score-2',
        userId: 'user-player-1',
        username: 'apex_alex',
        avatarUrl: null,
        gameId: 'game-apex-circuit-3d',
        gameSlug: 'apex-circuit-3d',
        gameTitle: 'Apex Circuit 3D',
        score: 9450,
        verified: true,
        source: 'session',
        achievedAt: new Date(Date.now() - 43200_000).toISOString(),
      },
      {
        id: 'score-3',
        userId: 'user-admin-1',
        username: 'playgrid_admin',
        avatarUrl: null,
        gameId: 'game-apex-circuit-3d',
        gameSlug: 'apex-circuit-3d',
        gameTitle: 'Apex Circuit 3D',
        score: 8820,
        verified: true,
        source: 'session',
        achievedAt: new Date(Date.now() - 172800_000).toISOString(),
      },
      {
        id: 'score-4',
        userId: 'user-player-2',
        username: 'kira_volt',
        avatarUrl: null,
        gameId: 'game-strike-sector-arena',
        gameSlug: 'strike-sector-arena',
        gameTitle: 'Strike Sector Arena',
        score: 3100,
        verified: true,
        source: 'colyseus',
        achievedAt: new Date(Date.now() - 21600_000).toISOString(),
      },
      {
        id: 'score-5',
        userId: 'user-player-1',
        username: 'apex_alex',
        avatarUrl: null,
        gameId: 'game-strike-sector-arena',
        gameSlug: 'strike-sector-arena',
        gameTitle: 'Strike Sector Arena',
        score: 2400,
        verified: true,
        source: 'colyseus',
        achievedAt: new Date(Date.now() - 10800_000).toISOString(),
      },
    ],
    favorites: [
      { userId: 'user-player-1', gameId: 'game-apex-circuit-3d' },
      { userId: 'user-player-1', gameId: 'game-strike-sector-arena' },
    ],
    achievements: [
      { id: 'ach-1', code: 'FIRST_LAUNCH', title: 'First Ignition', description: 'Play your first game on PlayGrid.', icon: 'Rocket', points: 10 },
      { id: 'ach-2', code: 'SPEED_DEMON', title: 'Apex Lap', description: 'Complete a race in Apex Circuit 3D.', icon: 'Gauge', points: 25 },
      { id: 'ach-3', code: 'RUNNER_1000', title: 'Stratos Sprinter', description: 'Score 1,000+ in Stratos Runner 3D.', icon: 'Zap', points: 25 },
      { id: 'ach-4', code: 'ARENA_CHAMP', title: 'Arena Victor', description: 'Win a match in Strike Sector Arena.', icon: 'Swords', points: 50 },
    ],
    userAchievements: [
      { userId: 'user-player-1', achievementCode: 'FIRST_LAUNCH', unlockedAt: now },
      { userId: 'user-player-1', achievementCode: 'SPEED_DEMON', unlockedAt: now },
    ],
    rooms: [],
    submissions: [
      {
        id: 'sub-1',
        developerName: 'Kinetix Indie Lab',
        developerEmail: 'hello@kinetixlab.dev',
        gameTitle: 'Solar Drift Velocity',
        gameSlug: 'solar-drift-velocity',
        engine: 'babylonjs',
        assetUrl: 'https://cdn.playgrid.gg/submissions/solar-drift/index.html',
        licenseType: 'Commercial Revenue Share 70/30',
        status: 'pending',
        notes: 'Submitted WebGL2 GLB bundle for QA review.',
        submittedAt: now,
      },
    ],
    homepageHero: {
      draft: createDefaultHomepageHeroConfig(now),
      published: createDefaultHomepageHeroConfig(now),
      revisions: [],
    },
    homepagePopular: {
      draft: createDefaultHomepagePopularConfig(CORE_GAME_REGISTRY, now),
      published: createDefaultHomepagePopularConfig(CORE_GAME_REGISTRY, now),
      revisions: [],
    },
    homepageCategories: {
      draft: createDefaultHomepageCategoriesConfig(PLATFORM_CATEGORIES, CORE_GAME_REGISTRY, now),
      published: createDefaultHomepageCategoriesConfig(PLATFORM_CATEGORIES, CORE_GAME_REGISTRY, now),
      revisions: [],
    },
    homepagePlayFriends: {
      draft: createDefaultHomepagePlayFriendsConfig(now),
      published: createDefaultHomepagePlayFriendsConfig(now),
      revisions: [],
    },
    homepageRelax: {
      draft: createDefaultHomepageRelaxConfig(now),
      published: createDefaultHomepageRelaxConfig(now),
      revisions: [],
    },
    homepageRecommended: {
      draft: createDefaultHomepageRecommendedConfig(CORE_GAME_REGISTRY, now),
      published: createDefaultHomepageRecommendedConfig(CORE_GAME_REGISTRY, now),
      revisions: [],
    },
    homepageDiscovery: {
      draft: createDefaultHomepageDiscoveryConfig(CORE_GAME_REGISTRY, now),
      published: createDefaultHomepageDiscoveryConfig(CORE_GAME_REGISTRY, now),
      revisions: [],
    },
    siteFooter: {
      draft: createDefaultSiteFooterConfig(now),
      published: createDefaultSiteFooterConfig(now),
      revisions: [],
    },
    mediaAssets: [
      {
        filename: 'playgrid-hero-desktop.png',
        url: '/hero/playgrid-hero-desktop.png',
        mimeType: 'image/png',
        sizeBytes: 0,
        uploadedAt: now,
      },
      {
        filename: 'playgrid-hero-mobile.png',
        url: '/hero/playgrid-hero-mobile.png',
        mimeType: 'image/png',
        sizeBytes: 0,
        uploadedAt: now,
      },
    ],
  };
}

export class LocalDataStore {
  private readonly filePath: string;
  private data: StoredStoreData;

  constructor(filePath: string) {
    this.filePath = resolve(filePath);
    if (existsSync(this.filePath)) {
      try {
        const raw = readFileSync(this.filePath, 'utf8');
        this.data = JSON.parse(raw) as StoredStoreData;
        this.migrateDuplicateGames();
        this.syncCoreRegistryGames();
        this.syncHomepageHeroDefaults();
      } catch {
        this.data = createInitialStoreData();
        this.persist();
      }
    } else {
      this.data = createInitialStoreData();
      this.persist();
    }
  }

  /**
   * Ensures new entries from CORE_GAME_REGISTRY are added cleanly when loading
   * an existing local store file without ever introducing bundle duplicates.
   */
  public syncCoreRegistryGames(): number {
    const existingIds = new Set(this.data.games.map((g) => g.id));
    const existingSlugs = new Set(this.data.games.map((g) => g.slug));
    const existingKeys = new Set(this.data.games.map((g) => getCanonicalGameKey(g)));
    let changed = 0;

    for (const coreGame of CORE_GAME_REGISTRY) {
      const key = getCanonicalGameKey(coreGame);
      const existingIdx = this.data.games.findIndex(
        (g) => g.id === coreGame.id || g.slug === coreGame.slug || getCanonicalGameKey(g) === key
      );
      if (existingIdx !== -1) {
        const cur = this.data.games[existingIdx];
        if (
          cur.thumbnail !== coreGame.thumbnail ||
          cur.assetLocation !== coreGame.assetLocation ||
          cur.categories.join(',') !== coreGame.categories.join(',') ||
          cur.status !== coreGame.status ||
          cur.title !== coreGame.title ||
          cur.shortDescription !== coreGame.shortDescription ||
          Boolean(cur.featured) !== Boolean(coreGame.featured) ||
          Boolean(cur.trending) !== Boolean(coreGame.trending)
        ) {
          this.data.games[existingIdx] = {
            ...structuredClone(coreGame),
            playCount: Math.max(cur.playCount, coreGame.playCount),
          };
          changed += 1;
        }
        continue;
      }
      if (existingIds.has(coreGame.id) || existingSlugs.has(coreGame.slug) || existingKeys.has(key)) {
        continue;
      }
      this.data.games.push(structuredClone(coreGame));
      existingIds.add(coreGame.id);
      existingSlugs.add(coreGame.slug);
      existingKeys.add(key);
      changed += 1;
    }
    if (changed > 0) {
      this.persist();
    }
    return changed;
  }

  /**
   * Idempotently merges duplicate game records sharing the same canonical runtime bundle
   * (e.g. legacy "neon-canyon-drift" / "game-drift-horizon-2" -> "apex-circuit-3d")
   * while migrating sessions, scores, favorites, and play counts safely.
   */
  public migrateDuplicateGames(): { removedCount: number; migratedSessions: number; migratedScores: number; migratedFavorites: number } {
    const groups = new Map<string, GameRegistryEntry[]>();
    for (const g of this.data.games) {
      const key = getCanonicalGameKey(g);
      const list = groups.get(key) ?? [];
      list.push(g);
      groups.set(key, list);
    }

    let removedCount = 0;
    let migratedSessions = 0;
    let migratedScores = 0;
    let migratedFavorites = 0;
    const dupToCanonical = new Map<string, GameRegistryEntry>();
    const keptGames: GameRegistryEntry[] = [];

    for (const list of groups.values()) {
      if (list.length === 1) {
        keptGames.push(list[0]);
        continue;
      }
      // Pick canonical record: featured > higher playCount > earlier createdAt
      const sorted = [...list].sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        if (a.playCount !== b.playCount) return b.playCount - a.playCount;
        return a.createdAt.localeCompare(b.createdAt);
      });
      const canonical = sorted[0];
      for (let i = 1; i < sorted.length; i++) {
        const dup = sorted[i];
        canonical.playCount += dup.playCount;
        dupToCanonical.set(dup.id, canonical);
        dupToCanonical.set(dup.slug, canonical);
        removedCount += 1;
      }
      keptGames.push(canonical);
    }

    if (removedCount === 0) {
      return { removedCount: 0, migratedSessions: 0, migratedScores: 0, migratedFavorites: 0 };
    }

    for (const sess of this.data.sessions) {
      const target = dupToCanonical.get(sess.gameId) ?? dupToCanonical.get(sess.gameSlug);
      if (target) {
        sess.gameId = target.id;
        sess.gameSlug = target.slug;
        sess.gameTitle = target.title;
        sess.gameThumbnail = target.thumbnail;
        migratedSessions += 1;
      }
    }

    for (const sc of this.data.scores) {
      const target = dupToCanonical.get(sc.gameId) ?? dupToCanonical.get(sc.gameSlug);
      if (target) {
        sc.gameId = target.id;
        sc.gameSlug = target.slug;
        sc.gameTitle = target.title;
        migratedScores += 1;
      }
    }

    const favSeen = new Set<string>();
    const nextFavs: Array<{ userId: string; gameId: string }> = [];
    for (const fav of this.data.favorites) {
      const target = dupToCanonical.get(fav.gameId);
      const finalGameId = target ? target.id : fav.gameId;
      if (target) migratedFavorites += 1;
      const key = `${fav.userId}:${finalGameId}`;
      if (!favSeen.has(key)) {
        favSeen.add(key);
        nextFavs.push({ userId: fav.userId, gameId: finalGameId });
      }
    }

    this.data.games = keptGames;
    this.data.favorites = nextFavs;
    this.persist();
    console.log(
      `[PlayGrid Store Migration] Removed ${removedCount} duplicate game(s); migrated ${migratedSessions} session(s), ${migratedScores} score(s), ${migratedFavorites} favorite(s).`
    );
    return { removedCount, migratedSessions, migratedScores, migratedFavorites };
  }

  private persist(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  public getUsers(): StoredUser[] {
    return this.data.users;
  }

  public findUserByEmail(email: string): StoredUser | undefined {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  public findUserById(id: string): StoredUser | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  public findUserByUsername(username: string): StoredUser | undefined {
    return this.data.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  }

  public createUser(user: Omit<StoredUser, 'id' | 'createdAt' | 'stats'>): StoredUser {
    const created: StoredUser = {
      ...user,
      id: `user-${randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      stats: {
        gamesPlayed: 0,
        totalPlaytimeSeconds: 0,
        multiplayerMatches: 0,
        multiplayerWins: 0,
        bestScore: 0,
      },
    };
    this.data.users.push(created);
    this.persist();
    return created;
  }

  public listGames(includeUnpublished = false): GameRegistryEntry[] {
    return includeUnpublished
      ? [...this.data.games]
      : dedupeGamesByCanonicalKey(this.data.games.filter((g) => g.status === 'published'));
  }

  public findGameBySlug(slug: string): GameRegistryEntry | undefined {
    return this.data.games.find((g) => g.slug === slug);
  }

  public findGameById(id: string): GameRegistryEntry | undefined {
    return this.data.games.find((g) => g.id === id);
  }

  public createGame(input: Omit<GameRegistryEntry, 'id' | 'createdAt' | 'playCount' | 'rating'>): GameRegistryEntry {
    const created: GameRegistryEntry = {
      ...input,
      id: `game-${randomUUID().slice(0, 8)}`,
      rating: 4.5,
      playCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.data.games.unshift(created);
    this.persist();
    return created;
  }

  public updateGame(id: string, patch: Partial<GameRegistryEntry>): GameRegistryEntry | null {
    const idx = this.data.games.findIndex((g) => g.id === id);
    if (idx === -1) return null;
    this.data.games[idx] = { ...this.data.games[idx], ...patch };
    this.persist();
    return this.data.games[idx];
  }

  public deleteGame(id: string): boolean {
    const before = this.data.games.length;
    this.data.games = this.data.games.filter((g) => g.id !== id);
    if (this.data.games.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  public listCategories(): CategorySummary[] {
    const counts = new Map<string, number>();
    for (const g of this.listGames(false)) {
      for (const c of g.categories) {
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
    }
    return this.data.categories.map((c) => ({
      ...c,
      gameCount: counts.get(c.slug) ?? 0,
    }));
  }

  public createCategory(input: Omit<CategorySummary, 'id'>): CategorySummary {
    const created: CategorySummary = {
      ...input,
      id: `cat-${randomUUID().slice(0, 8)}`,
    };
    this.data.categories.push(created);
    this.persist();
    return created;
  }

  public startSession(userId: string, game: GameRegistryEntry): GameSessionRecord {
    const session: GameSessionRecord = {
      id: `sess-${randomUUID().slice(0, 10)}`,
      userId,
      gameId: game.id,
      gameSlug: game.slug,
      gameTitle: game.title,
      gameThumbnail: game.thumbnail,
      startedAt: new Date().toISOString(),
      durationSeconds: 0,
    };
    this.data.sessions.unshift(session);
    game.playCount += 1;
    const user = this.findUserById(userId);
    if (user) {
      user.stats.gamesPlayed += 1;
    }
    this.unlockAchievement(userId, 'FIRST_LAUNCH');
    this.persist();
    return session;
  }

  public endSession(sessionId: string, durationSeconds: number, score?: number): GameSessionRecord | null {
    const session = this.data.sessions.find((s) => s.id === sessionId);
    if (!session) return null;
    session.endedAt = new Date().toISOString();
    session.durationSeconds = durationSeconds;
    if (typeof score === 'number') {
      session.score = score;
    }
    const user = this.findUserById(session.userId);
    if (user) {
      user.stats.totalPlaytimeSeconds += durationSeconds;
    }
    this.persist();
    return session;
  }

  public getUserSessions(userId: string, limit = 15): GameSessionRecord[] {
    return this.data.sessions.filter((s) => s.userId === userId).slice(0, limit);
  }

  public getUserFavorites(userId: string): GameRegistryEntry[] {
    const ids = new Set(this.data.favorites.filter((f) => f.userId === userId).map((f) => f.gameId));
    return this.data.games.filter((g) => ids.has(g.id) && g.status === 'published');
  }

  public addFavorite(userId: string, gameId: string): void {
    const exists = this.data.favorites.some((f) => f.userId === userId && f.gameId === gameId);
    if (!exists) {
      this.data.favorites.push({ userId, gameId });
      this.persist();
    }
  }

  public removeFavorite(userId: string, gameId: string): void {
    this.data.favorites = this.data.favorites.filter((f) => !(f.userId === userId && f.gameId === gameId));
    this.persist();
  }

  public getUserAchievements(userId: string): AchievementItem[] {
    const unlockedMap = new Map(
      this.data.userAchievements
        .filter((ua) => ua.userId === userId)
        .map((ua) => [ua.achievementCode, ua.unlockedAt])
    );
    return this.data.achievements.map((ach) => ({
      ...ach,
      unlockedAt: unlockedMap.get(ach.code),
    }));
  }

  public unlockAchievement(userId: string, code: string): void {
    const exists = this.data.userAchievements.some((ua) => ua.userId === userId && ua.achievementCode === code);
    if (!exists) {
      this.data.userAchievements.push({
        userId,
        achievementCode: code,
        unlockedAt: new Date().toISOString(),
      });
    }
  }

  public recordScore(params: {
    userId: string;
    game: GameRegistryEntry;
    score: number;
    verified: boolean;
    source: string;
  }): StoredScore {
    const user = this.findUserById(params.userId);
    const entry: StoredScore = {
      id: `score-${randomUUID().slice(0, 10)}`,
      userId: params.userId,
      username: user?.username ?? 'guest',
      avatarUrl: user?.avatarUrl ?? null,
      gameId: params.game.id,
      gameSlug: params.game.slug,
      gameTitle: params.game.title,
      score: params.score,
      verified: params.verified,
      source: params.source,
      achievedAt: new Date().toISOString(),
    };
    this.data.scores.push(entry);
    if (user && params.score > user.stats.bestScore) {
      user.stats.bestScore = params.score;
    }
    if (params.game.slug === 'stratos-runner-3d' && params.score >= 1000) {
      this.unlockAchievement(params.userId, 'RUNNER_1000');
    }
    if (params.game.slug === 'apex-circuit-3d' && params.score > 0) {
      this.unlockAchievement(params.userId, 'SPEED_DEMON');
    }
    this.persist();
    return entry;
  }

  public getLeaderboard(period: 'global' | 'weekly' | 'monthly', gameSlug?: string, limit = 25): LeaderboardEntry[] {
    const now = Date.now();
    const cutoff =
      period === 'weekly'
        ? now - 7 * 86400_000
        : period === 'monthly'
          ? now - 30 * 86400_000
          : 0;

    const filtered = this.data.scores.filter((s) => {
      if (gameSlug && s.gameSlug !== gameSlug) return false;
      if (cutoff > 0 && new Date(s.achievedAt).getTime() < cutoff) return false;
      return true;
    });

    const sorted = [...filtered].sort((a, b) => b.score - a.score).slice(0, limit);
    return sorted.map((s, idx) => ({
      rank: idx + 1,
      userId: s.userId,
      username: s.username,
      avatarUrl: s.avatarUrl,
      gameId: s.gameId,
      gameTitle: s.gameTitle,
      gameSlug: s.gameSlug,
      score: s.score,
      verified: s.verified,
      achievedAt: s.achievedAt,
    }));
  }

  public getUserBestScores(userId: string): LeaderboardEntry[] {
    const byGame = new Map<string, StoredScore>();
    for (const s of this.data.scores) {
      if (s.userId !== userId) continue;
      const prev = byGame.get(s.gameId);
      if (!prev || s.score > prev.score) {
        byGame.set(s.gameId, s);
      }
    }
    return Array.from(byGame.values())
      .sort((a, b) => b.score - a.score)
      .map((s, idx) => ({
        rank: idx + 1,
        userId: s.userId,
        username: s.username,
        avatarUrl: s.avatarUrl,
        gameId: s.gameId,
        gameTitle: s.gameTitle,
        gameSlug: s.gameSlug,
        score: s.score,
        verified: s.verified,
        achievedAt: s.achievedAt,
      }));
  }

  public upsertRoom(room: RoomSummary): RoomSummary {
    const idx = this.data.rooms.findIndex((r) => r.roomCode === room.roomCode);
    if (idx === -1) {
      this.data.rooms.unshift(room);
    } else {
      this.data.rooms[idx] = room;
    }
    this.data.rooms = this.data.rooms.slice(0, 50);
    this.persist();
    return room;
  }

  public findRoomByCode(roomCode: string): RoomSummary | undefined {
    return this.data.rooms.find((r) => r.roomCode.toUpperCase() === roomCode.toUpperCase());
  }

  public listSubmissions(): DeveloperSubmission[] {
    return this.data.submissions;
  }

  public createSubmission(sub: Omit<DeveloperSubmission, 'id' | 'status' | 'submittedAt'>): DeveloperSubmission {
    const created: DeveloperSubmission = {
      ...sub,
      id: `sub-${randomUUID().slice(0, 8)}`,
      status: 'pending',
      submittedAt: new Date().toISOString(),
    };
    this.data.submissions.unshift(created);
    this.persist();
    return created;
  }

  public updateSubmissionStatus(
    id: string,
    status: 'pending' | 'approved' | 'rejected',
    notes?: string
  ): DeveloperSubmission | null {
    const sub = this.data.submissions.find((s) => s.id === id);
    if (!sub) return null;
    sub.status = status;
    if (notes !== undefined) sub.notes = notes;
    this.persist();
    return sub;
  }

  public getAnalytics(): AdminAnalytics {
    const publishedGames = this.data.games.filter((g) => g.status === 'published');
    const activeRooms = this.data.rooms.filter((r) => r.status !== 'finished');
    const activePlayers = activeRooms.reduce((sum, r) => sum + r.playerCount, 0);
    const popularGames = [...this.data.games]
      .sort((a, b) => b.playCount - a.playCount)
      .slice(0, 5)
      .map((g) => ({
        id: g.id,
        title: g.title,
        slug: g.slug,
        playCount: g.playCount,
        rating: g.rating,
      }));

    return {
      totalUsers: this.data.users.length,
      totalGames: this.data.games.length,
      publishedGames: publishedGames.length,
      totalSessions: this.data.sessions.length,
      activePlayers,
      activeMultiplayerRooms: activeRooms.length,
      popularGames,
      recentRooms: this.data.rooms.slice(0, 10),
    };
  }

  public syncHomepageHeroDefaults(): void {
    const now = new Date().toISOString();
    let changed = false;
    if (!this.data.homepageHero) {
      this.data.homepageHero = {
        draft: createDefaultHomepageHeroConfig(now),
        published: createDefaultHomepageHeroConfig(now),
        revisions: [],
      };
      changed = true;
    } else {
      if (this.data.homepageHero.draft?.primaryColor?.toUpperCase() === '#2979FF') {
        this.data.homepageHero.draft.primaryColor = '#6E3218';
        changed = true;
      }
      if (this.data.homepageHero.published?.primaryColor?.toUpperCase() === '#2979FF') {
        this.data.homepageHero.published.primaryColor = '#6E3218';
        changed = true;
      }
    }
    if (!Array.isArray(this.data.mediaAssets)) {
      this.data.mediaAssets = [
        {
          filename: 'playgrid-hero-desktop.png',
          url: '/hero/playgrid-hero-desktop.png',
          mimeType: 'image/png',
          sizeBytes: 0,
          uploadedAt: now,
        },
        {
          filename: 'playgrid-hero-mobile.png',
          url: '/hero/playgrid-hero-mobile.png',
          mimeType: 'image/png',
          sizeBytes: 0,
          uploadedAt: now,
        },
      ];
      changed = true;
    }
    if (changed) {
      this.persist();
    }
  }

  public getPublishedHomepageHero(): HomepageHeroConfig | null {
    this.syncHomepageHeroDefaults();
    return this.data.homepageHero.published ? structuredClone(this.data.homepageHero.published) : null;
  }

  public getAdminHomepageHeroState(): HomepageHeroAdminState {
    this.syncHomepageHeroDefaults();
    return {
      draft: structuredClone(this.data.homepageHero.draft),
      published: this.data.homepageHero.published ? structuredClone(this.data.homepageHero.published) : null,
      revisions: structuredClone(this.data.homepageHero.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepageHeroDraft(
    patch: Omit<HomepageHeroConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepageHeroConfig {
    this.syncHomepageHeroDefaults();
    const cur = this.data.homepageHero.draft;
    const updated: HomepageHeroConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageHero.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepageHero(
    savedBy: string,
    draftOverride?: Omit<HomepageHeroConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepageHeroAdminState {
    this.syncHomepageHeroDefaults();
    if (draftOverride) {
      this.saveHomepageHeroDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepageHero.published) {
      this.data.homepageHero.revisions.unshift({
        id: `rev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepageHero.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published hero configuration',
      });
      this.data.homepageHero.revisions = this.data.homepageHero.revisions.slice(0, 15);
    }
    const published: HomepageHeroConfig = {
      ...structuredClone(this.data.homepageHero.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepageHero.draft = structuredClone(published);
    this.data.homepageHero.published = published;
    this.persist();
    return this.getAdminHomepageHeroState();
  }

  public restoreHomepageHeroRevision(revisionId: string): HomepageHeroConfig | null {
    this.syncHomepageHeroDefaults();
    const rev = this.data.homepageHero.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepageHeroConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageHero.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public listMediaAssets(): UploadedMediaAsset[] {
    this.syncHomepageHeroDefaults();
    return structuredClone(this.data.mediaAssets);
  }

  public addMediaAsset(asset: UploadedMediaAsset): void {
    this.syncHomepageHeroDefaults();
    this.data.mediaAssets.unshift(asset);
    this.persist();
  }

  public removeMediaAsset(filename: string): boolean {
    this.syncHomepageHeroDefaults();
    const before = this.data.mediaAssets.length;
    this.data.mediaAssets = this.data.mediaAssets.filter((m) => m.filename !== filename);
    if (this.data.mediaAssets.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  public syncHomepagePopularDefaults(): void {
    const now = new Date().toISOString();
    let changed = false;
    if (!this.data.homepagePopular) {
      const def = createDefaultHomepagePopularConfig(this.data.games, now);
      this.data.homepagePopular = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      changed = true;
    } else if (
      this.data.homepagePopular.draft.items.length === 0 &&
      this.data.games.length > 0
    ) {
      const def = createDefaultHomepagePopularConfig(this.data.games, now);
      this.data.homepagePopular.draft.items = def.items;
      if (this.data.homepagePopular.published && this.data.homepagePopular.published.items.length === 0) {
        this.data.homepagePopular.published.items = structuredClone(def.items);
      }
      changed = true;
    }
    if (changed) {
      this.persist();
    }
  }

  public getPublishedHomepagePopular(): HomepagePopularConfig | null {
    this.syncHomepagePopularDefaults();
    return this.data.homepagePopular?.published
      ? structuredClone(this.data.homepagePopular.published)
      : null;
  }

  public getAdminHomepagePopularState(): HomepagePopularAdminState {
    this.syncHomepageHeroDefaults();
    this.syncHomepagePopularDefaults();
    return {
      draft: structuredClone(this.data.homepagePopular!.draft),
      published: this.data.homepagePopular?.published
        ? structuredClone(this.data.homepagePopular.published)
        : null,
      revisions: structuredClone(this.data.homepagePopular!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepagePopularDraft(
    patch: Omit<HomepagePopularConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepagePopularConfig {
    this.syncHomepagePopularDefaults();
    const cur = this.data.homepagePopular!.draft;
    const updated: HomepagePopularConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepagePopular!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepagePopular(
    savedBy: string,
    draftOverride?: Omit<HomepagePopularConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepagePopularAdminState {
    this.syncHomepagePopularDefaults();
    if (draftOverride) {
      this.saveHomepagePopularDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepagePopular!.published) {
      this.data.homepagePopular!.revisions.unshift({
        id: `poprev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepagePopular!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Popular Right Now configuration',
      });
      this.data.homepagePopular!.revisions = this.data.homepagePopular!.revisions.slice(0, 15);
    }
    const published: HomepagePopularConfig = {
      ...structuredClone(this.data.homepagePopular!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepagePopular!.draft = structuredClone(published);
    this.data.homepagePopular!.published = published;
    this.persist();
    return this.getAdminHomepagePopularState();
  }

  public restoreHomepagePopularRevision(revisionId: string): HomepagePopularConfig | null {
    this.syncHomepagePopularDefaults();
    const rev = this.data.homepagePopular!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepagePopularConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepagePopular!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncHomepageCategoriesDefaults(): void {
    const now = new Date().toISOString();
    let changed = false;
    const def = createDefaultHomepageCategoriesConfig(
      this.listCategories(),
      this.data.games,
      now
    );
    if (!this.data.homepageCategories) {
      this.data.homepageCategories = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      changed = true;
    } else {
      const patchMissing = (cfg: HomepageCategoriesConfig | null | undefined) => {
        if (!cfg) return;
        const fields: Array<keyof HomepageCategoriesConfig> = [
          'wheelRadiusDesktop',
          'cardWidthDesktop',
          'cardHeightDesktop',
          'rotationSpeed',
          'autoRotate',
          'shadowIntensity',
          'perspectiveDepth',
        ];
        for (const f of fields) {
          if (cfg[f] === undefined) {
            (cfg as unknown as Record<string, unknown>)[f] = def[f];
            changed = true;
          }
        }
        if (cfg.autoRotate === true) {
          cfg.autoRotate = false;
          changed = true;
        }
        // Upgrade unmodified legacy default wheel geometry to wider cards + compact cylindrical radius
        if (
          (cfg.wheelRadiusDesktop === 520 || cfg.wheelRadiusDesktop === 760) &&
          cfg.cardWidthDesktop === 278
        ) {
          cfg.wheelRadiusDesktop = def.wheelRadiusDesktop;
          cfg.cardWidthDesktop = def.cardWidthDesktop;
          cfg.cardHeightDesktop = def.cardHeightDesktop;
          cfg.perspectiveDepth = def.perspectiveDepth;
          cfg.rotationSpeed = def.rotationSpeed;
          changed = true;
        }
        if (cfg.items.length === 0 && def.items.length > 0) {
          cfg.items = structuredClone(def.items);
          changed = true;
        }
      };
      patchMissing(this.data.homepageCategories.draft);
      patchMissing(this.data.homepageCategories.published);
    }
    if (changed) {
      this.persist();
    }
  }

  public getPublishedHomepageCategories(): HomepageCategoriesConfig | null {
    this.syncHomepageCategoriesDefaults();
    return this.data.homepageCategories?.published
      ? structuredClone(this.data.homepageCategories.published)
      : null;
  }

  public getAdminHomepageCategoriesState(): HomepageCategoriesAdminState {
    this.syncHomepageHeroDefaults();
    this.syncHomepageCategoriesDefaults();
    return {
      draft: structuredClone(this.data.homepageCategories!.draft),
      published: this.data.homepageCategories?.published
        ? structuredClone(this.data.homepageCategories.published)
        : null,
      revisions: structuredClone(this.data.homepageCategories!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepageCategoriesDraft(
    patch: Omit<HomepageCategoriesConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepageCategoriesConfig {
    this.syncHomepageCategoriesDefaults();
    const cur = this.data.homepageCategories!.draft;
    const updated: HomepageCategoriesConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageCategories!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepageCategories(
    savedBy: string,
    draftOverride?: Omit<HomepageCategoriesConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepageCategoriesAdminState {
    this.syncHomepageCategoriesDefaults();
    if (draftOverride) {
      this.saveHomepageCategoriesDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepageCategories!.published) {
      this.data.homepageCategories!.revisions.unshift({
        id: `catrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepageCategories!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Find Your Kind of Fun configuration',
      });
      this.data.homepageCategories!.revisions = this.data.homepageCategories!.revisions.slice(0, 15);
    }
    const published: HomepageCategoriesConfig = {
      ...structuredClone(this.data.homepageCategories!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepageCategories!.draft = structuredClone(published);
    this.data.homepageCategories!.published = published;
    this.persist();
    return this.getAdminHomepageCategoriesState();
  }

  public restoreHomepageCategoriesRevision(revisionId: string): HomepageCategoriesConfig | null {
    this.syncHomepageCategoriesDefaults();
    const rev = this.data.homepageCategories!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepageCategoriesConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageCategories!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncHomepagePlayFriendsDefaults(): void {
    const now = new Date().toISOString();
    if (!this.data.homepagePlayFriends) {
      const def = createDefaultHomepagePlayFriendsConfig(now);
      this.data.homepagePlayFriends = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      this.persist();
    }
  }

  public getPublishedHomepagePlayFriends(): HomepagePlayFriendsConfig | null {
    this.syncHomepagePlayFriendsDefaults();
    return this.data.homepagePlayFriends?.published
      ? structuredClone(this.data.homepagePlayFriends.published)
      : null;
  }

  public getAdminHomepagePlayFriendsState(): HomepagePlayFriendsAdminState {
    this.syncHomepageHeroDefaults();
    this.syncHomepagePlayFriendsDefaults();
    return {
      draft: structuredClone(this.data.homepagePlayFriends!.draft),
      published: this.data.homepagePlayFriends?.published
        ? structuredClone(this.data.homepagePlayFriends.published)
        : null,
      revisions: structuredClone(this.data.homepagePlayFriends!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepagePlayFriendsDraft(
    patch: Omit<HomepagePlayFriendsConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepagePlayFriendsConfig {
    this.syncHomepagePlayFriendsDefaults();
    const cur = this.data.homepagePlayFriends!.draft;
    const updated: HomepagePlayFriendsConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepagePlayFriends!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepagePlayFriends(
    savedBy: string,
    draftOverride?: Omit<HomepagePlayFriendsConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepagePlayFriendsAdminState {
    this.syncHomepagePlayFriendsDefaults();
    if (draftOverride) {
      this.saveHomepagePlayFriendsDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepagePlayFriends!.published) {
      this.data.homepagePlayFriends!.revisions.unshift({
        id: `pfrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepagePlayFriends!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Play With Friends configuration',
      });
      this.data.homepagePlayFriends!.revisions = this.data.homepagePlayFriends!.revisions.slice(0, 15);
    }
    const published: HomepagePlayFriendsConfig = {
      ...structuredClone(this.data.homepagePlayFriends!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepagePlayFriends!.draft = structuredClone(published);
    this.data.homepagePlayFriends!.published = published;
    this.persist();
    return this.getAdminHomepagePlayFriendsState();
  }

  public restoreHomepagePlayFriendsRevision(revisionId: string): HomepagePlayFriendsConfig | null {
    this.syncHomepagePlayFriendsDefaults();
    const rev = this.data.homepagePlayFriends!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepagePlayFriendsConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepagePlayFriends!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncHomepageRelaxDefaults(): void {
    const now = new Date().toISOString();
    if (!this.data.homepageRelax) {
      const def = createDefaultHomepageRelaxConfig(now);
      this.data.homepageRelax = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      this.persist();
    }
  }

  public getPublishedHomepageRelax(): HomepageRelaxConfig | null {
    this.syncHomepageRelaxDefaults();
    return this.data.homepageRelax?.published
      ? structuredClone(this.data.homepageRelax.published)
      : null;
  }

  public getAdminHomepageRelaxState(): HomepageRelaxAdminState {
    this.syncHomepageHeroDefaults();
    this.syncHomepageRelaxDefaults();
    return {
      draft: structuredClone(this.data.homepageRelax!.draft),
      published: this.data.homepageRelax?.published
        ? structuredClone(this.data.homepageRelax.published)
        : null,
      revisions: structuredClone(this.data.homepageRelax!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepageRelaxDraft(
    patch: Omit<HomepageRelaxConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepageRelaxConfig {
    this.syncHomepageRelaxDefaults();
    const cur = this.data.homepageRelax!.draft;
    const updated: HomepageRelaxConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageRelax!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepageRelax(
    savedBy: string,
    draftOverride?: Omit<HomepageRelaxConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepageRelaxAdminState {
    this.syncHomepageRelaxDefaults();
    if (draftOverride) {
      this.saveHomepageRelaxDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepageRelax!.published) {
      this.data.homepageRelax!.revisions.unshift({
        id: `relrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepageRelax!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Need a Little Break configuration',
      });
      this.data.homepageRelax!.revisions = this.data.homepageRelax!.revisions.slice(0, 15);
    }
    const published: HomepageRelaxConfig = {
      ...structuredClone(this.data.homepageRelax!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepageRelax!.draft = structuredClone(published);
    this.data.homepageRelax!.published = published;
    this.persist();
    return this.getAdminHomepageRelaxState();
  }

  public restoreHomepageRelaxRevision(revisionId: string): HomepageRelaxConfig | null {
    this.syncHomepageRelaxDefaults();
    const rev = this.data.homepageRelax!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepageRelaxConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageRelax!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncHomepageRecommendedDefaults(): void {
    const now = new Date().toISOString();
    if (!this.data.homepageRecommended) {
      const def = createDefaultHomepageRecommendedConfig(this.data.games, now);
      this.data.homepageRecommended = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      this.persist();
    }
  }

  public getPublishedHomepageRecommended(): HomepageRecommendedConfig | null {
    this.syncHomepageRecommendedDefaults();
    return this.data.homepageRecommended?.published
      ? structuredClone(this.data.homepageRecommended.published)
      : null;
  }

  public getAdminHomepageRecommendedState(): HomepageRecommendedAdminState {
    this.syncHomepageHeroDefaults();
    this.syncHomepageRecommendedDefaults();
    return {
      draft: structuredClone(this.data.homepageRecommended!.draft),
      published: this.data.homepageRecommended?.published
        ? structuredClone(this.data.homepageRecommended.published)
        : null,
      revisions: structuredClone(this.data.homepageRecommended!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepageRecommendedDraft(
    patch: Omit<HomepageRecommendedConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepageRecommendedConfig {
    this.syncHomepageRecommendedDefaults();
    const cur = this.data.homepageRecommended!.draft;
    const updated: HomepageRecommendedConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageRecommended!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepageRecommended(
    savedBy: string,
    draftOverride?: Omit<HomepageRecommendedConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepageRecommendedAdminState {
    this.syncHomepageRecommendedDefaults();
    if (draftOverride) {
      this.saveHomepageRecommendedDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepageRecommended!.published) {
      this.data.homepageRecommended!.revisions.unshift({
        id: `recrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepageRecommended!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Recommended Games configuration',
      });
      this.data.homepageRecommended!.revisions = this.data.homepageRecommended!.revisions.slice(0, 15);
    }
    const published: HomepageRecommendedConfig = {
      ...structuredClone(this.data.homepageRecommended!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepageRecommended!.draft = structuredClone(published);
    this.data.homepageRecommended!.published = published;
    this.persist();
    return this.getAdminHomepageRecommendedState();
  }

  public restoreHomepageRecommendedRevision(revisionId: string): HomepageRecommendedConfig | null {
    this.syncHomepageRecommendedDefaults();
    const rev = this.data.homepageRecommended!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepageRecommendedConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageRecommended!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncHomepageDiscoveryDefaults(): void {
    const now = new Date().toISOString();
    if (!this.data.homepageDiscovery) {
      const def = createDefaultHomepageDiscoveryConfig(this.data.games, now);
      this.data.homepageDiscovery = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      this.persist();
    }
  }

  public getPublishedHomepageDiscovery(): HomepageDiscoveryConfig | null {
    this.syncHomepageDiscoveryDefaults();
    return this.data.homepageDiscovery?.published
      ? structuredClone(this.data.homepageDiscovery.published)
      : null;
  }

  public getAdminHomepageDiscoveryState(): HomepageDiscoveryAdminState {
    this.syncHomepageHeroDefaults();
    this.syncHomepageDiscoveryDefaults();
    return {
      draft: structuredClone(this.data.homepageDiscovery!.draft),
      published: this.data.homepageDiscovery?.published
        ? structuredClone(this.data.homepageDiscovery.published)
        : null,
      revisions: structuredClone(this.data.homepageDiscovery!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepageDiscoveryDraft(
    patch: Omit<HomepageDiscoveryConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepageDiscoveryConfig {
    this.syncHomepageDiscoveryDefaults();
    const cur = this.data.homepageDiscovery!.draft;
    const updated: HomepageDiscoveryConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageDiscovery!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepageDiscovery(
    savedBy: string,
    draftOverride?: Omit<HomepageDiscoveryConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepageDiscoveryAdminState {
    this.syncHomepageDiscoveryDefaults();
    if (draftOverride) {
      this.saveHomepageDiscoveryDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepageDiscovery!.published) {
      this.data.homepageDiscovery!.revisions.unshift({
        id: `discrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepageDiscovery!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Discover Something New configuration',
      });
      this.data.homepageDiscovery!.revisions = this.data.homepageDiscovery!.revisions.slice(0, 15);
    }
    const published: HomepageDiscoveryConfig = {
      ...structuredClone(this.data.homepageDiscovery!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepageDiscovery!.draft = structuredClone(published);
    this.data.homepageDiscovery!.published = published;
    this.persist();
    return this.getAdminHomepageDiscoveryState();
  }

  public restoreHomepageDiscoveryRevision(revisionId: string): HomepageDiscoveryConfig | null {
    this.syncHomepageDiscoveryDefaults();
    const rev = this.data.homepageDiscovery!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepageDiscoveryConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageDiscovery!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncSiteFooterDefaults(): void {
    const now = new Date().toISOString();
    if (!this.data.siteFooter) {
      const def = createDefaultSiteFooterConfig(now);
      this.data.siteFooter = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      this.persist();
    }
  }

  public getPublishedSiteFooter(): SiteFooterConfig | null {
    this.syncSiteFooterDefaults();
    return this.data.siteFooter?.published
      ? structuredClone(this.data.siteFooter.published)
      : null;
  }

  public getAdminSiteFooterState(): SiteFooterAdminState {
    this.syncHomepageHeroDefaults();
    this.syncSiteFooterDefaults();
    return {
      draft: structuredClone(this.data.siteFooter!.draft),
      published: this.data.siteFooter?.published
        ? structuredClone(this.data.siteFooter.published)
        : null,
      revisions: structuredClone(this.data.siteFooter!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveSiteFooterDraft(
    patch: Omit<SiteFooterConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): SiteFooterConfig {
    this.syncSiteFooterDefaults();
    const cur = this.data.siteFooter!.draft;
    const updated: SiteFooterConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.siteFooter!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishSiteFooter(
    savedBy: string,
    draftOverride?: Omit<SiteFooterConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): SiteFooterAdminState {
    this.syncSiteFooterDefaults();
    if (draftOverride) {
      this.saveSiteFooterDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.siteFooter!.published) {
      this.data.siteFooter!.revisions.unshift({
        id: `footrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.siteFooter!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Footer configuration',
      });
      this.data.siteFooter!.revisions = this.data.siteFooter!.revisions.slice(0, 15);
    }
    const published: SiteFooterConfig = {
      ...structuredClone(this.data.siteFooter!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.siteFooter!.draft = structuredClone(published);
    this.data.siteFooter!.published = published;
    this.persist();
    return this.getAdminSiteFooterState();
  }

  public restoreSiteFooterRevision(revisionId: string): SiteFooterConfig | null {
    this.syncSiteFooterDefaults();
    const rev = this.data.siteFooter!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: SiteFooterConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.siteFooter!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncHomepageEasygoingDefaults(): void {
    const now = new Date().toISOString();
    if (!this.data.homepageEasygoing) {
      const def = createDefaultHomepageEasygoingConfig(this.data.games, now);
      this.data.homepageEasygoing = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      this.persist();
    }
  }

  public getPublishedHomepageEasygoing(): HomepageEasygoingConfig | null {
    this.syncHomepageEasygoingDefaults();
    return this.data.homepageEasygoing?.published
      ? structuredClone(this.data.homepageEasygoing.published)
      : null;
  }

  public getAdminHomepageEasygoingState(): HomepageEasygoingAdminState {
    this.syncHomepageHeroDefaults();
    this.syncHomepageEasygoingDefaults();
    return {
      draft: structuredClone(this.data.homepageEasygoing!.draft),
      published: this.data.homepageEasygoing?.published
        ? structuredClone(this.data.homepageEasygoing.published)
        : null,
      revisions: structuredClone(this.data.homepageEasygoing!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepageEasygoingDraft(
    patch: Omit<HomepageEasygoingConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepageEasygoingConfig {
    this.syncHomepageEasygoingDefaults();
    const cur = this.data.homepageEasygoing!.draft;
    const updated: HomepageEasygoingConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageEasygoing!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepageEasygoing(
    savedBy: string,
    draftOverride?: Omit<HomepageEasygoingConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepageEasygoingAdminState {
    this.syncHomepageEasygoingDefaults();
    if (draftOverride) {
      this.saveHomepageEasygoingDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepageEasygoing!.published) {
      this.data.homepageEasygoing!.revisions.unshift({
        id: `easyrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepageEasygoing!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Easygoing Picks configuration',
      });
      this.data.homepageEasygoing!.revisions = this.data.homepageEasygoing!.revisions.slice(0, 15);
    }
    const published: HomepageEasygoingConfig = {
      ...structuredClone(this.data.homepageEasygoing!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepageEasygoing!.draft = structuredClone(published);
    this.data.homepageEasygoing!.published = published;
    this.persist();
    return this.getAdminHomepageEasygoingState();
  }

  public restoreHomepageEasygoingRevision(revisionId: string): HomepageEasygoingConfig | null {
    this.syncHomepageEasygoingDefaults();
    const rev = this.data.homepageEasygoing!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepageEasygoingConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageEasygoing!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncHomepageAdventuresDefaults(): void {
    const now = new Date().toISOString();
    if (!this.data.homepageAdventures) {
      const def = createDefaultHomepageAdventuresConfig(this.data.games, now);
      this.data.homepageAdventures = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      this.persist();
    }
  }

  public getPublishedHomepageAdventures(): HomepageAdventuresConfig | null {
    this.syncHomepageAdventuresDefaults();
    return this.data.homepageAdventures?.published
      ? structuredClone(this.data.homepageAdventures.published)
      : null;
  }

  public getAdminHomepageAdventuresState(): HomepageAdventuresAdminState {
    this.syncHomepageHeroDefaults();
    this.syncHomepageAdventuresDefaults();
    return {
      draft: structuredClone(this.data.homepageAdventures!.draft),
      published: this.data.homepageAdventures?.published
        ? structuredClone(this.data.homepageAdventures.published)
        : null,
      revisions: structuredClone(this.data.homepageAdventures!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveHomepageAdventuresDraft(
    patch: Omit<HomepageAdventuresConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): HomepageAdventuresConfig {
    this.syncHomepageAdventuresDefaults();
    const cur = this.data.homepageAdventures!.draft;
    const updated: HomepageAdventuresConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageAdventures!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishHomepageAdventures(
    savedBy: string,
    draftOverride?: Omit<HomepageAdventuresConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): HomepageAdventuresAdminState {
    this.syncHomepageAdventuresDefaults();
    if (draftOverride) {
      this.saveHomepageAdventuresDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.homepageAdventures!.published) {
      this.data.homepageAdventures!.revisions.unshift({
        id: `advrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.homepageAdventures!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published 3D Adventures configuration',
      });
      this.data.homepageAdventures!.revisions = this.data.homepageAdventures!.revisions.slice(0, 15);
    }
    const published: HomepageAdventuresConfig = {
      ...structuredClone(this.data.homepageAdventures!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.homepageAdventures!.draft = structuredClone(published);
    this.data.homepageAdventures!.published = published;
    this.persist();
    return this.getAdminHomepageAdventuresState();
  }

  public restoreHomepageAdventuresRevision(revisionId: string): HomepageAdventuresConfig | null {
    this.syncHomepageAdventuresDefaults();
    const rev = this.data.homepageAdventures!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: HomepageAdventuresConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.homepageAdventures!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }

  public syncGameApexCircuitDefaults(): void {
    const now = new Date().toISOString();
    if (!this.data.gameApexCircuit) {
      const def = createDefaultGameApexCircuitConfig(now);
      this.data.gameApexCircuit = {
        draft: def,
        published: structuredClone(def),
        revisions: [],
      };
      this.persist();
    }
  }

  public getPublishedGameApexCircuit(): GameApexCircuitConfig | null {
    this.syncGameApexCircuitDefaults();
    return this.data.gameApexCircuit?.published
      ? structuredClone(this.data.gameApexCircuit.published)
      : null;
  }

  public getAdminGameApexCircuitState(): GameApexCircuitAdminState {
    this.syncHomepageHeroDefaults();
    this.syncGameApexCircuitDefaults();
    return {
      draft: structuredClone(this.data.gameApexCircuit!.draft),
      published: this.data.gameApexCircuit?.published
        ? structuredClone(this.data.gameApexCircuit.published)
        : null,
      revisions: structuredClone(this.data.gameApexCircuit!.revisions),
      mediaLibrary: structuredClone(this.data.mediaAssets),
    };
  }

  public saveGameApexCircuitDraft(
    patch: Omit<GameApexCircuitConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>
  ): GameApexCircuitConfig {
    this.syncGameApexCircuitDefaults();
    const cur = this.data.gameApexCircuit!.draft;
    const updated: GameApexCircuitConfig = {
      ...cur,
      ...structuredClone(patch),
      id: cur.id,
      createdAt: cur.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.data.gameApexCircuit!.draft = updated;
    this.persist();
    return structuredClone(updated);
  }

  public publishGameApexCircuit(
    savedBy: string,
    draftOverride?: Omit<GameApexCircuitConfig, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
    note?: string
  ): GameApexCircuitAdminState {
    this.syncGameApexCircuitDefaults();
    if (draftOverride) {
      this.saveGameApexCircuitDraft(draftOverride);
    }
    const now = new Date().toISOString();
    if (this.data.gameApexCircuit!.published) {
      this.data.gameApexCircuit!.revisions.unshift({
        id: `apexrev-${randomUUID().slice(0, 8)}`,
        config: structuredClone(this.data.gameApexCircuit!.published),
        savedAt: now,
        savedBy,
        note: note ?? 'Previous published Apex Circuit 3D configuration',
      });
      this.data.gameApexCircuit!.revisions = this.data.gameApexCircuit!.revisions.slice(0, 15);
    }
    const published: GameApexCircuitConfig = {
      ...structuredClone(this.data.gameApexCircuit!.draft),
      updatedAt: now,
      publishedAt: now,
    };
    this.data.gameApexCircuit!.draft = structuredClone(published);
    this.data.gameApexCircuit!.published = published;
    this.persist();
    return this.getAdminGameApexCircuitState();
  }

  public restoreGameApexCircuitRevision(revisionId: string): GameApexCircuitConfig | null {
    this.syncGameApexCircuitDefaults();
    const rev = this.data.gameApexCircuit!.revisions.find((r) => r.id === revisionId);
    if (!rev) return null;
    const restored: GameApexCircuitConfig = {
      ...structuredClone(rev.config),
      updatedAt: new Date().toISOString(),
    };
    this.data.gameApexCircuit!.draft = restored;
    this.persist();
    return structuredClone(restored);
  }
}
