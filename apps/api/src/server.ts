import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import {
  findDuplicateGame,
  getSimilarGames,
} from '@playgrid/game-registry';
import type { GameRegistryEntry, UserProfile } from '@playgrid/shared-types';
import {
  CreateCategorySchema,
  CreateGameSchema,
  CreateRoomSchema,
  DeveloperSubmissionSchema,
  EndSessionSchema,
  ForgotPasswordSchema,
  GameApexCircuitUpdateSchema,
  GameQuerySchema,
  HomepageAdventuresUpdateSchema,
  HomepageCategoriesUpdateSchema,
  HomepageDiscoveryUpdateSchema,
  HomepageEasygoingUpdateSchema,
  HomepageHeroUpdateSchema,
  HomepagePlayFriendsUpdateSchema,
  HomepagePopularUpdateSchema,
  HomepageRecommendedUpdateSchema,
  HomepageRelaxUpdateSchema,
  JoinRoomCodeSchema,
  LeaderboardQuerySchema,
  LoginSchema,
  RegisterSchema,
  SiteFooterUpdateSchema,
  StartSessionSchema,
  SubmitScoreSchema,
  UpdateGameSchema,
  UpdateSubmissionStatusSchema,
  isAllowedGameUrl,
  validateUploadMetadata,
} from '@playgrid/validation';
import { createClient } from '@supabase/supabase-js';
import Fastify from 'fastify';
import { loadEnv, type ApiEnv } from './config/env.js';
import { createAuthMiddleware, hashPassword, signToken, verifyPassword } from './lib/auth.js';
import { LocalDataStore, type StoredUser } from './lib/store.js';

function toPublicUser(u: StoredUser): UserProfile {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    role: u.role,
    createdAt: u.createdAt,
    stats: u.stats,
  };
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export async function buildApiServer(customEnv?: Partial<ApiEnv>) {
  const env = { ...loadEnv(), ...customEnv };
  const store = new LocalDataStore(env.localDbPath);
  const auth = createAuthMiddleware(env);
  const supabase =
    !env.localDevMode && env.supabaseUrl && env.supabaseAnonKey
      ? createClient(env.supabaseUrl, env.supabaseAnonKey)
      : null;

  const app = Fastify({
    logger: process.env.NODE_ENV !== 'test',
    bodyLimit: 10 * 1024 * 1024,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(cors, {
    origin: env.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  const uploadsDir = resolve(dirname(resolve(env.localDbPath)), 'uploads');

  await app.register(cookie);

  await app.register(rateLimit, {
    max: 150,
    timeWindow: '1 minute',
  });

  // Health
  app.get('/health', async () => ({
    status: 'ok',
    service: 'playgrid-api',
    mode: env.localDevMode ? 'local-dev' : 'postgres-supabase',
    timestamp: new Date().toISOString(),
  }));

  // ===========================================================================
  // AUTH ROUTES
  // ===========================================================================
  app.post('/api/auth/register', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid registration payload', details: parsed.error.flatten() });
    }
    const { email, password, username, displayName } = parsed.data;

    if (store.findUserByEmail(email)) {
      return reply.status(409).send({ error: 'Email is already registered' });
    }
    if (store.findUserByUsername(username)) {
      return reply.status(409).send({ error: 'Username is already taken' });
    }

    if (supabase) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username, displayName: displayName ?? username, role: 'player' } },
      });
      if (error) {
        return reply.status(400).send({ error: error.message });
      }
    }

    const user = store.createUser({
      email,
      username,
      displayName: displayName ?? username,
      avatarUrl: null,
      role: 'player',
      passwordHash: hashPassword(password),
    });

    const token = signToken(
      { sub: user.id, email: user.email, username: user.username, role: user.role },
      env.jwtSecret
    );

    reply.setCookie('playgrid_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
    });

    return reply.status(201).send({ user: toPublicUser(user), token });
  });

  app.post('/api/auth/login', { config: { rateLimit: { max: 25, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid login payload', details: parsed.error.flatten() });
    }
    const { email, password } = parsed.data;

    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user || !data.session) {
        return reply.status(401).send({ error: 'Invalid email or password' });
      }
      const existing = store.findUserByEmail(email);
      const token = data.session.access_token;
      reply.setCookie('playgrid_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 7,
      });
      return {
        user: existing ? toPublicUser(existing) : {
          id: data.user.id,
          email,
          username: (data.user.user_metadata?.username as string) ?? email.split('@')[0],
          displayName: (data.user.user_metadata?.displayName as string) ?? email.split('@')[0],
          avatarUrl: null,
          role: 'player',
          createdAt: data.user.created_at,
          stats: { gamesPlayed: 0, totalPlaytimeSeconds: 0, multiplayerMatches: 0, multiplayerWins: 0, bestScore: 0 },
        },
        token,
      };
    }

    const user = store.findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return reply.status(401).send({ error: 'Invalid email or password' });
    }

    const token = signToken(
      { sub: user.id, email: user.email, username: user.username, role: user.role },
      env.jwtSecret
    );

    reply.setCookie('playgrid_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
    });

    return { user: toPublicUser(user), token };
  });

  app.post('/api/auth/logout', async (_req, reply) => {
    reply.clearCookie('playgrid_token', { path: '/' });
    return { ok: true };
  });

  app.post('/api/auth/forgot-password', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = ForgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Valid email is required' });
    }
    if (supabase) {
      await supabase.auth.resetPasswordForEmail(parsed.data.email);
    }
    return {
      ok: true,
      message: 'If an account exists for that email, password reset instructions have been issued.',
    };
  });

  app.get('/api/auth/me', { preHandler: auth.requireAuth }, async (req, reply) => {
    const user = store.findUserById(req.authUser!.sub);
    if (!user) {
      return reply.status(404).send({ error: 'User profile not found' });
    }
    return { user: toPublicUser(user) };
  });

  // ===========================================================================
  // GAMES & CATEGORIES CATALOG ROUTES
  // ===========================================================================
  app.get('/api/games', { preHandler: auth.optionalAuth }, async (req, reply) => {
    const parsed = GameQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid query parameters', details: parsed.error.flatten() });
    }

    const q = parsed.data;
    const canViewUnpublished = q.includeUnpublished && req.authUser?.role === 'admin';
    let list = store.listGames(canViewUnpublished);

    if (q.search) {
      const needle = q.search.toLowerCase();
      list = list.filter(
        (g) =>
          g.title.toLowerCase().includes(needle) ||
          g.shortDescription.toLowerCase().includes(needle) ||
          g.categories.some((c) => c.toLowerCase().includes(needle))
      );
    }

    if (q.category && q.category !== 'all') {
      list = list.filter((g) => g.categories.includes(q.category!));
    }

    if (q.playerMode && q.playerMode !== 'all') {
      list = list.filter((g) => g.playerMode === q.playerMode || g.playerMode === 'both');
    }

    if (q.gameType && q.gameType !== 'all') {
      list = list.filter((g) => g.gameType === q.gameType);
    }

    if (q.sort === 'recent') {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (q.sort === 'rating') {
      list.sort((a, b) => b.rating - a.rating);
    } else {
      list.sort((a, b) => b.playCount - a.playCount);
    }

    const total = list.length;
    const start = (q.page - 1) * q.limit;
    const items = list.slice(start, start + q.limit);

    return {
      items,
      total,
      page: q.page,
      limit: q.limit,
      totalPages: Math.max(1, Math.ceil(total / q.limit)),
    };
  });

  app.get('/api/games/:slug', { preHandler: auth.optionalAuth }, async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const game = store.findGameBySlug(slug);
    if (!game || (game.status !== 'published' && req.authUser?.role !== 'admin')) {
      return reply.status(404).send({ error: 'Game not found' });
    }
    const similar = getSimilarGames(store.listGames(false), game, 4);
    return { game, similar };
  });

  app.get('/api/categories', async () => {
    return { categories: store.listCategories() };
  });

  app.get('/api/categories/:slug', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const category = store.listCategories().find((c) => c.slug === slug);
    if (!category) {
      return reply.status(404).send({ error: 'Category not found' });
    }
    const games = store.listGames(false).filter((g) => g.categories.includes(slug));
    return { category, games };
  });

  // ===========================================================================
  // PROFILE, FAVORITES & SESSIONS
  // ===========================================================================
  app.get('/api/profile', { preHandler: auth.requireAuth }, async (req, reply) => {
    const user = store.findUserById(req.authUser!.sub);
    if (!user) return reply.status(404).send({ error: 'User not found' });

    return {
      user: toPublicUser(user),
      favorites: store.getUserFavorites(user.id),
      achievements: store.getUserAchievements(user.id),
      recentSessions: store.getUserSessions(user.id, 12),
      bestScores: store.getUserBestScores(user.id),
    };
  });

  app.post('/api/favorites/:gameId', { preHandler: auth.requireAuth }, async (req, reply) => {
    const { gameId } = req.params as { gameId: string };
    const game = store.findGameById(gameId);
    if (!game) return reply.status(404).send({ error: 'Game not found' });
    store.addFavorite(req.authUser!.sub, game.id);
    return { ok: true };
  });

  app.delete('/api/favorites/:gameId', { preHandler: auth.requireAuth }, async (req) => {
    const { gameId } = req.params as { gameId: string };
    store.removeFavorite(req.authUser!.sub, gameId);
    return { ok: true };
  });

  app.post('/api/sessions/start', { preHandler: auth.optionalAuth }, async (req, reply) => {
    const parsed = StartSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid session request' });
    }
    const game = store.findGameBySlug(parsed.data.gameSlug);
    if (!game || game.status !== 'published') {
      return reply.status(404).send({ error: 'Game not found' });
    }
    const userId = req.authUser?.sub ?? 'guest';
    const session = store.startSession(userId, game);
    return reply.status(201).send({ session });
  });

  app.post('/api/sessions/end', { preHandler: auth.optionalAuth }, async (req, reply) => {
    const parsed = EndSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid session end payload' });
    }
    const updated = store.endSession(parsed.data.sessionId, parsed.data.durationSeconds, parsed.data.score);
    if (!updated) {
      return reply.status(404).send({ error: 'Session not found' });
    }
    return { session: updated };
  });

  // ===========================================================================
  // SCORES & LEADERBOARDS
  // ===========================================================================
  app.get('/api/leaderboards', async (req, reply) => {
    const parsed = LeaderboardQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid leaderboard query' });
    }
    const { period, gameSlug, limit } = parsed.data;
    return {
      period,
      gameSlug: gameSlug ?? null,
      entries: store.getLeaderboard(period, gameSlug, limit),
    };
  });

  app.post('/api/scores', { preHandler: auth.requireAuth, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = SubmitScoreSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid score payload', details: parsed.error.flatten() });
    }
    const game = store.findGameBySlug(parsed.data.gameSlug);
    if (!game) return reply.status(404).send({ error: 'Game not found' });

    // Only mark verified if submitted via internal multiplayer server secret or tied to a real started session
    const internalSecret = req.headers['x-internal-service-secret'];
    const isInternal = typeof internalSecret === 'string' && internalSecret === env.internalServiceSecret;
    const hasSession = parsed.data.sessionId
      ? store.getUserSessions(req.authUser!.sub, 50).some((s) => s.id === parsed.data.sessionId)
      : false;

    if (game.playerMode === 'multiplayer' && !isInternal) {
      return reply.status(403).send({ error: 'Multiplayer scores must be verified by the game server' });
    }

    const entry = store.recordScore({
      userId: req.authUser!.sub,
      game,
      score: parsed.data.score,
      verified: isInternal || hasSession,
      source: isInternal ? 'colyseus' : 'session',
    });

    return reply.status(201).send({ entry });
  });

  // ===========================================================================
  // MULTIPLAYER ROOM REGISTRY & INTERNAL PERSISTENCE
  // ===========================================================================
  app.post('/api/rooms', { preHandler: auth.optionalAuth }, async (req, reply) => {
    const parsed = CreateRoomSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid room creation payload' });
    }
    const game = store.findGameBySlug(parsed.data.gameSlug);
    if (!game) return reply.status(404).send({ error: 'Game not found' });

    const roomCode = generateRoomCode();
    const room = store.upsertRoom({
      roomId: `room-${roomCode.toLowerCase()}`,
      roomCode,
      gameSlug: game.slug,
      hostUsername: req.authUser?.username ?? 'GuestHost',
      isPrivate: parsed.data.isPrivate,
      status: 'waiting',
      playerCount: 0,
      maxPlayers: parsed.data.maxPlayers ?? game.multiplayerConfig?.maxPlayers ?? 8,
      createdAt: new Date().toISOString(),
    });
    return reply.status(201).send({ room });
  });

  app.get('/api/rooms/:roomCode', async (req, reply) => {
    const parsed = JoinRoomCodeSchema.safeParse(req.params);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Room code must be 6 alphanumeric characters' });
    }
    const room = store.findRoomByCode(parsed.data.roomCode);
    if (!room) {
      return reply.status(404).send({ error: 'Room not found' });
    }
    return { room };
  });

  app.post('/api/rooms/internal-result', async (req, reply) => {
    const secret = req.headers['x-internal-service-secret'];
    if (secret !== env.internalServiceSecret) {
      return reply.status(403).send({ error: 'Forbidden internal endpoint' });
    }
    const body = req.body as {
      roomId: string;
      roomCode: string;
      gameSlug: string;
      isPrivate: boolean;
      status: 'waiting' | 'in_progress' | 'finished';
      playerCount: number;
      maxPlayers: number;
      hostUsername: string;
      results?: Array<{ username: string; score: number; won: boolean }>;
    };
    const room = store.upsertRoom({
      roomId: body.roomId,
      roomCode: body.roomCode,
      gameSlug: body.gameSlug,
      hostUsername: body.hostUsername,
      isPrivate: body.isPrivate,
      status: body.status,
      playerCount: body.playerCount,
      maxPlayers: body.maxPlayers,
      createdAt: new Date().toISOString(),
    });

    const game = store.findGameBySlug(body.gameSlug);
    if (game && body.status === 'finished' && Array.isArray(body.results)) {
      for (const r of body.results) {
        const user = store.findUserByUsername(r.username);
        if (user) {
          user.stats.multiplayerMatches += 1;
          if (r.won) {
            user.stats.multiplayerWins += 1;
            store.unlockAchievement(user.id, 'ARENA_CHAMP');
          }
          store.recordScore({
            userId: user.id,
            game,
            score: r.score,
            verified: true,
            source: 'colyseus',
          });
        }
      }
    }
    return { ok: true, room };
  });

  // ===========================================================================
  // DEVELOPER SUBMISSIONS
  // ===========================================================================
  app.post('/api/developers/submissions', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = DeveloperSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid submission payload', details: parsed.error.flatten() });
    }
    const created = store.createSubmission(parsed.data);
    return reply.status(201).send({ submission: created });
  });

  // ===========================================================================
  // ADMIN ROUTES (Protected by Server-Side Admin Role Check)
  // ===========================================================================
  app.get('/api/admin/analytics', { preHandler: auth.requireAdmin }, async () => {
    return { analytics: store.getAnalytics() };
  });

  app.post('/api/admin/games', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = CreateGameSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid game payload', details: parsed.error.flatten() });
    }
    const data = parsed.data;
    const dupCheck = findDuplicateGame(store.listGames(true), {
      slug: data.slug,
      engine: data.engine,
      assetLocation: data.assetLocation,
      launchConfig: { iframeUrl: data.iframeUrl },
    });
    if (dupCheck) {
      return reply.status(409).send({
        error:
          dupCheck.reason === 'slug'
            ? 'Game slug already exists'
            : `Duplicate game bundle detected: already registered as "${dupCheck.existing.title}" (${dupCheck.existing.slug})`,
        canonicalGameSlug: dupCheck.existing.slug,
      });
    }
    if (data.engine === 'html5' && data.iframeUrl && !isAllowedGameUrl(data.iframeUrl, env.allowedGameOrigins)) {
      return reply.status(400).send({ error: 'External game URL is not on the domain allowlist' });
    }

    const created = store.createGame({
      title: data.title,
      slug: data.slug,
      shortDescription: data.shortDescription,
      description: data.description,
      instructions: data.instructions,
      thumbnail: data.thumbnail,
      bannerImage: data.bannerImage ?? data.thumbnail,
      engine: data.engine,
      gameType: data.gameType,
      playerMode: data.playerMode,
      launchConfig: {
        iframeUrl: data.iframeUrl,
        allowFullscreen: true,
        supportsWebGPU: data.engine === 'babylonjs',
        recommendedBackend: 'webgl2',
      },
      assetLocation: data.assetLocation,
      controls: data.controls,
      categories: data.categories,
      primaryCategory: data.primaryCategory,
      supportedDevices: data.supportedDevices,
      version: data.version,
      status: data.status,
      featured: data.featured,
      trending: data.trending,
    });

    return reply.status(201).send({ game: created });
  });

  app.patch('/api/admin/games/:id', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = UpdateGameSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid game update payload', details: parsed.error.flatten() });
    }
    const data = parsed.data;
    if (data.iframeUrl && !isAllowedGameUrl(data.iframeUrl, env.allowedGameOrigins)) {
      return reply.status(400).send({ error: 'External game URL is not on the domain allowlist' });
    }
    const existing = store.findGameById(id);
    if (!existing) return reply.status(404).send({ error: 'Game not found' });

    const patch: Partial<GameRegistryEntry> = {
      ...data,
      launchConfig: data.iframeUrl
        ? { ...existing.launchConfig, iframeUrl: data.iframeUrl }
        : existing.launchConfig,
    };

    const updated = store.updateGame(id, patch);
    return { game: updated };
  });

  app.post('/api/admin/games/:id/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { status } = (req.body as { status?: 'published' | 'draft' }) ?? {};
    const nextStatus = status === 'draft' ? 'draft' : 'published';
    const updated = store.updateGame(id, { status: nextStatus });
    if (!updated) return reply.status(404).send({ error: 'Game not found' });
    return { game: updated };
  });

  app.delete('/api/admin/games/:id', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const deleted = store.deleteGame(id);
    if (!deleted) return reply.status(404).send({ error: 'Game not found' });
    return { ok: true };
  });

  app.post('/api/admin/categories', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = CreateCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid category payload', details: parsed.error.flatten() });
    }
    if (store.listCategories().some((c) => c.slug === parsed.data.slug)) {
      return reply.status(409).send({ error: 'Category slug already exists' });
    }
    const created = store.createCategory(parsed.data);
    return reply.status(201).send({ category: created });
  });

  app.post('/api/admin/uploads/thumbnail', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const body = req.body as { filename?: string; mimeType?: string; base64Data?: string } | undefined;
    if (!body?.filename || !body?.mimeType || !body?.base64Data) {
      return reply.status(400).send({ error: 'filename, mimeType, and base64Data are required' });
    }
    const rawBuffer = Buffer.from(body.base64Data, 'base64');
    const validation = validateUploadMetadata(body.filename, body.mimeType, rawBuffer.byteLength);
    if (!validation.valid) {
      return reply.status(400).send({ error: validation.error });
    }

    if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });
    const safeName = `${Date.now()}-${body.filename}`;
    writeFileSync(resolve(uploadsDir, safeName), rawBuffer);

    return reply.status(201).send({
      url: `/uploads/${safeName}`,
      sizeBytes: rawBuffer.byteLength,
      storage: env.localDevMode ? 'local-dev' : 'r2-ready',
    });
  });

  // ===========================================================================
  // HOMEPAGE HERO CMS & MEDIA LIBRARY ROUTES
  // ===========================================================================
  app.get('/api/cms/hero', async () => {
    return { hero: store.getPublishedHomepageHero() };
  });

  app.get('/api/admin/cms/hero', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepageHeroState();
  });

  app.put('/api/admin/cms/hero', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepageHeroUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid hero configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepageHeroDraft(parsed.data);
    return { hero: saved };
  });

  app.post('/api/admin/cms/hero/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepageHeroUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepageHeroUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid hero configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepageHero(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/hero/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepageHeroRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Hero revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // HOMEPAGE POPULAR RIGHT NOW CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/popular', async () => {
    return { popular: store.getPublishedHomepagePopular() };
  });

  app.get('/api/admin/cms/popular', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepagePopularState();
  });

  app.put('/api/admin/cms/popular', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepagePopularUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid popular configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepagePopularDraft(parsed.data);
    return { popular: saved };
  });

  app.post('/api/admin/cms/popular/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepagePopularUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepagePopularUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid popular configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepagePopular(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/popular/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepagePopularRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Popular Right Now revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // HOMEPAGE FIND YOUR KIND OF FUN (CATEGORIES EXPLORER) CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/categories', async () => {
    return { categoriesConfig: store.getPublishedHomepageCategories() };
  });

  app.get('/api/admin/cms/categories', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepageCategoriesState();
  });

  app.put('/api/admin/cms/categories', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepageCategoriesUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid categories configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepageCategoriesDraft(parsed.data);
    return { categoriesConfig: saved };
  });

  app.post('/api/admin/cms/categories/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepageCategoriesUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepageCategoriesUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid categories configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepageCategories(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/categories/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepageCategoriesRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Categories revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // HOMEPAGE PLAY WITH FRIENDS CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/play-friends', async () => {
    return { playFriends: store.getPublishedHomepagePlayFriends() };
  });

  app.get('/api/admin/cms/play-friends', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepagePlayFriendsState();
  });

  app.put('/api/admin/cms/play-friends', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepagePlayFriendsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid Play With Friends configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepagePlayFriendsDraft(parsed.data);
    return { playFriends: saved };
  });

  app.post('/api/admin/cms/play-friends/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepagePlayFriendsUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepagePlayFriendsUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid Play With Friends configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepagePlayFriends(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/play-friends/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepagePlayFriendsRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Play With Friends revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // HOMEPAGE NEED A LITTLE BREAK (RELAX & PLAY) CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/relax', async () => {
    return { relax: store.getPublishedHomepageRelax() };
  });

  app.get('/api/admin/cms/relax', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepageRelaxState();
  });

  app.put('/api/admin/cms/relax', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepageRelaxUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid Need a Little Break configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepageRelaxDraft(parsed.data);
    return { relax: saved };
  });

  app.post('/api/admin/cms/relax/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepageRelaxUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepageRelaxUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid Need a Little Break configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepageRelax(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/relax/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepageRelaxRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Need a Little Break revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // HOMEPAGE RECOMMENDED GAMES CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/recommended', async () => {
    return { recommended: store.getPublishedHomepageRecommended() };
  });

  app.get('/api/admin/cms/recommended', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepageRecommendedState();
  });

  app.put('/api/admin/cms/recommended', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepageRecommendedUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid Recommended Games configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepageRecommendedDraft(parsed.data);
    return { recommended: saved };
  });

  app.post('/api/admin/cms/recommended/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepageRecommendedUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepageRecommendedUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid Recommended Games configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepageRecommended(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/recommended/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepageRecommendedRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Recommended Games revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // HOMEPAGE DISCOVER SOMETHING NEW CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/discovery', async () => {
    return { discovery: store.getPublishedHomepageDiscovery() };
  });

  app.get('/api/admin/cms/discovery', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepageDiscoveryState();
  });

  app.put('/api/admin/cms/discovery', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepageDiscoveryUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid Discovery configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepageDiscoveryDraft(parsed.data);
    return { discovery: saved };
  });

  app.post('/api/admin/cms/discovery/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepageDiscoveryUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepageDiscoveryUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid Discovery configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepageDiscovery(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/discovery/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepageDiscoveryRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Discovery revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // SITE FOOTER MANAGEMENT CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/footer', async () => {
    return { footer: store.getPublishedSiteFooter() };
  });

  app.get('/api/admin/cms/footer', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminSiteFooterState();
  });

  app.put('/api/admin/cms/footer', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = SiteFooterUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid footer configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveSiteFooterDraft(parsed.data);
    return { footer: saved };
  });

  app.post('/api/admin/cms/footer/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof SiteFooterUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = SiteFooterUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid footer configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishSiteFooter(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/footer/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreSiteFooterRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Footer revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // HOMEPAGE EASYGOING PICKS CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/easygoing', async () => {
    return { easygoing: store.getPublishedHomepageEasygoing() };
  });

  app.get('/api/admin/cms/easygoing', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepageEasygoingState();
  });

  app.put('/api/admin/cms/easygoing', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepageEasygoingUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid Easygoing Picks configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepageEasygoingDraft(parsed.data);
    return { easygoing: saved };
  });

  app.post('/api/admin/cms/easygoing/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepageEasygoingUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepageEasygoingUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid Easygoing Picks configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepageEasygoing(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/easygoing/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepageEasygoingRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Easygoing Picks revision not found' });
    }
    return { draft: restored };
  });

  // ===========================================================================
  // HOMEPAGE 3D ADVENTURES CMS ROUTES
  // ===========================================================================
  app.get('/api/cms/adventures', async () => {
    return { adventures: store.getPublishedHomepageAdventures() };
  });

  app.get('/api/admin/cms/adventures', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminHomepageAdventuresState();
  });

  app.put('/api/admin/cms/adventures', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = HomepageAdventuresUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid 3D Adventures configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveHomepageAdventuresDraft(parsed.data);
    return { adventures: saved };
  });

  app.post('/api/admin/cms/adventures/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof HomepageAdventuresUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = HomepageAdventuresUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid 3D Adventures configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishHomepageAdventures(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/adventures/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreHomepageAdventuresRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: '3D Adventures revision not found' });
    }
    return { draft: restored };
  });

  app.get('/api/admin/uploads', { preHandler: auth.requireAdmin }, async () => {
    return { assets: store.listMediaAssets() };
  });

  app.post('/api/admin/uploads/hero-image', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const body = req.body as { filename?: string; mimeType?: string; base64Data?: string } | undefined;
    if (!body?.filename || !body?.mimeType || !body?.base64Data) {
      return reply.status(400).send({ error: 'filename, mimeType, and base64Data are required' });
    }
    const cleanFilename = basename(body.filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const rawBuffer = Buffer.from(body.base64Data, 'base64');
    const validation = validateUploadMetadata(cleanFilename, body.mimeType, rawBuffer.byteLength);
    if (!validation.valid) {
      return reply.status(400).send({ error: validation.error });
    }

    // Verify magic header matches declared image MIME type to reject disguised payloads
    const isPng = rawBuffer.length >= 8 && rawBuffer[0] === 0x89 && rawBuffer[1] === 0x50 && rawBuffer[2] === 0x4e && rawBuffer[3] === 0x47;
    const isJpeg = rawBuffer.length >= 3 && rawBuffer[0] === 0xff && rawBuffer[1] === 0xd8 && rawBuffer[2] === 0xff;
    const isWebp = rawBuffer.length >= 12 && rawBuffer.toString('ascii', 0, 4) === 'RIFF' && rawBuffer.toString('ascii', 8, 12) === 'WEBP';
    const isAvif = rawBuffer.length >= 12 && rawBuffer.toString('ascii', 4, 8) === 'ftyp';
    const isSvg = body.mimeType === 'image/svg+xml' && rawBuffer.toString('utf8', 0, Math.min(rawBuffer.length, 512)).includes('<svg');
    const sigOk =
      (body.mimeType === 'image/png' && isPng) ||
      (body.mimeType === 'image/jpeg' && isJpeg) ||
      (body.mimeType === 'image/webp' && isWebp) ||
      (body.mimeType === 'image/avif' && isAvif) ||
      isSvg;

    if (!sigOk) {
      return reply.status(400).send({ error: 'Image file content does not match declared MIME format.' });
    }

    if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });
    const safeName = `${Date.now()}-${cleanFilename}`;
    writeFileSync(resolve(uploadsDir, safeName), rawBuffer);

    const asset = {
      filename: safeName,
      url: `/uploads/${safeName}`,
      mimeType: body.mimeType,
      sizeBytes: rawBuffer.byteLength,
      uploadedAt: new Date().toISOString(),
    };
    store.addMediaAsset(asset);
    return reply.status(201).send({ asset, storage: env.localDevMode ? 'local-dev' : 'r2-ready' });
  });

  app.delete('/api/admin/uploads/:filename', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { filename } = req.params as { filename: string };
    const clean = basename(filename);
    if (!clean || clean !== filename || clean.includes('..')) {
      return reply.status(400).send({ error: 'Invalid filename' });
    }
    const targetPath = resolve(uploadsDir, clean);
    if (existsSync(targetPath)) {
      unlinkSync(targetPath);
    }
    const removed = store.removeMediaAsset(clean);
    if (!removed) {
      return reply.status(404).send({ error: 'Media asset not found' });
    }
    return { ok: true };
  });

  app.get('/uploads/:filename', async (req, reply) => {
    const { filename } = req.params as { filename: string };
    const clean = basename(filename);
    if (!clean || clean !== filename || clean.includes('..')) {
      return reply.status(400).send({ error: 'Invalid filename' });
    }
    const targetPath = resolve(uploadsDir, clean);
    if (!existsSync(targetPath)) {
      return reply.status(404).send({ error: 'Upload not found' });
    }
    const lower = clean.toLowerCase();
    const mime = lower.endsWith('.png')
      ? 'image/png'
      : lower.endsWith('.webp')
        ? 'image/webp'
        : lower.endsWith('.avif')
          ? 'image/avif'
          : lower.endsWith('.svg')
            ? 'image/svg+xml'
            : 'image/jpeg';
    reply.header('Content-Type', mime);
    reply.header('Cache-Control', 'public, max-age=31536000, immutable');
    return reply.send(readFileSync(targetPath));
  });

  app.get('/api/admin/submissions', { preHandler: auth.requireAdmin }, async () => {
    return { submissions: store.listSubmissions() };
  });

  app.patch('/api/admin/submissions/:id', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = UpdateSubmissionStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid submission status update' });
    }
    const updated = store.updateSubmissionStatus(id, parsed.data.status, parsed.data.notes);
    if (!updated) return reply.status(404).send({ error: 'Submission not found' });
    return { submission: updated };
  });

  // ===========================================================================
  // GAME PAGE CMS: APEX CIRCUIT 3D ROUTES
  // ===========================================================================
  app.get('/api/cms/games/apex-circuit-3d', async () => {
    return { apexCircuit: store.getPublishedGameApexCircuit() };
  });

  app.get('/api/admin/cms/games/apex-circuit-3d', { preHandler: auth.requireAdmin }, async () => {
    return store.getAdminGameApexCircuitState();
  });

  app.put('/api/admin/cms/games/apex-circuit-3d', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const parsed = GameApexCircuitUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid Apex Circuit CMS configuration', details: parsed.error.flatten() });
    }
    const saved = store.saveGameApexCircuitDraft(parsed.data);
    return { apexCircuit: saved };
  });

  app.post('/api/admin/cms/games/apex-circuit-3d/publish', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const rawBody = (req.body as { config?: unknown; note?: string } | undefined) ?? {};
    let override: ReturnType<typeof GameApexCircuitUpdateSchema.parse> | undefined;
    if (rawBody.config !== undefined) {
      const parsed = GameApexCircuitUpdateSchema.safeParse(rawBody.config);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid Apex Circuit CMS configuration', details: parsed.error.flatten() });
      }
      override = parsed.data;
    }
    const state = store.publishGameApexCircuit(
      req.authUser?.username ?? 'admin',
      override,
      typeof rawBody.note === 'string' ? rawBody.note.slice(0, 140) : undefined
    );
    return state;
  });

  app.post('/api/admin/cms/games/apex-circuit-3d/restore/:revisionId', { preHandler: auth.requireAdmin }, async (req, reply) => {
    const { revisionId } = req.params as { revisionId: string };
    const restored = store.restoreGameApexCircuitRevision(revisionId);
    if (!restored) {
      return reply.status(404).send({ error: 'Apex Circuit revision not found' });
    }
    return { draft: restored };
  });

  return app;
}
