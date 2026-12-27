import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApiServer } from '../src/server';

describe('PlayGrid Fastify API Integration', () => {
  let tempDir: string;
  let app: Awaited<ReturnType<typeof buildApiServer>>;
  let playerToken = '';
  let adminToken = '';

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'playgrid-api-test-'));
    app = await buildApiServer({
      localDevMode: true,
      localDbPath: join(tempDir, 'store.json'),
      jwtSecret: 'test-jwt-secret-key-32-characters-long',
      internalServiceSecret: 'test-internal-secret',
    });
  });

  afterAll(async () => {
    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('responds healthy on GET /health', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
  });

  it('registers a player, logs in, and rejects unauthenticated profile requests', async () => {
    const unauth = await app.inject({ method: 'GET', url: '/api/profile' });
    expect(unauth.statusCode).toBe(401);

    const reg = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'newpilot@playgrid.gg',
        username: 'new_pilot',
        password: 'StrongPassword123',
      },
    });
    expect(reg.statusCode).toBe(201);
    playerToken = reg.json().token;
    expect(playerToken).toBeTruthy();

    const profileRes = await app.inject({
      method: 'GET',
      url: '/api/profile',
      headers: { authorization: `Bearer ${playerToken}` },
    });
    expect(profileRes.statusCode).toBe(200);
    expect(profileRes.json().user.username).toBe('new_pilot');
  });

  it('filters games by 3D/multiplayer and tracks verified sessions & scores', async () => {
    const games3d = await app.inject({ method: 'GET', url: '/api/games?gameType=3d' });
    expect(games3d.statusCode).toBe(200);
    expect(games3d.json().items.every((g: { gameType: string }) => g.gameType === '3d')).toBe(true);

    // Reject forged client multiplayer score without internal secret
    const forgedMp = await app.inject({
      method: 'POST',
      url: '/api/scores',
      headers: { authorization: `Bearer ${playerToken}` },
      payload: { gameSlug: 'strike-sector-arena', score: 999999 },
    });
    expect(forgedMp.statusCode).toBe(403);

    // Start & end valid singleplayer session
    const start = await app.inject({
      method: 'POST',
      url: '/api/sessions/start',
      headers: { authorization: `Bearer ${playerToken}` },
      payload: { gameSlug: 'apex-circuit-3d' },
    });
    expect(start.statusCode).toBe(201);
    const sessionId = start.json().session.id;

    const scoreRes = await app.inject({
      method: 'POST',
      url: '/api/scores',
      headers: { authorization: `Bearer ${playerToken}` },
      payload: { gameSlug: 'apex-circuit-3d', score: 5400, sessionId },
    });
    expect(scoreRes.statusCode).toBe(201);
    expect(scoreRes.json().entry.verified).toBe(true);
  });

  it('enforces admin role on /api/admin/* and supports game CRUD', async () => {
    const forbidden = await app.inject({
      method: 'GET',
      url: '/api/admin/analytics',
      headers: { authorization: `Bearer ${playerToken}` },
    });
    expect(forbidden.statusCode).toBe(403);

    const adminLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'admin@playgrid.gg', password: 'AdminPlayGrid2026!' },
    });
    expect(adminLogin.statusCode).toBe(200);
    adminToken = adminLogin.json().token;

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/admin/games',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        title: 'Admin Test Game',
        slug: 'admin-test-game',
        shortDescription: 'A verified test game created by admin.',
        description: 'Full description for the admin test game with enough characters.',
        instructions: 'Click to score.',
        thumbnail: '/thumbnails/hexgrid-vault.svg',
        engine: 'html5',
        gameType: '2d',
        playerMode: 'singleplayer',
        assetLocation: '/external-games/admin-test-game/index.html',
        iframeUrl: '/external-games/admin-test-game/index.html',
        categories: ['arcade'],
        primaryCategory: 'arcade',
        controls: [{ action: 'Click', keys: ['Mouse'] }],
        supportedDevices: ['desktop'],
        status: 'published',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const createdId = createRes.json().game.id;

    // Reject duplicate game bundle registered under another slug
    const dupBundleRes = await app.inject({
      method: 'POST',
      url: '/api/admin/games',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        title: 'Neon Canyon Duplicate',
        slug: 'neon-canyon-duplicate',
        shortDescription: 'Duplicate racing bundle attempt.',
        description: 'Must be rejected because internal://games/racing-3d is already registered.',
        instructions: 'Stay on the asphalt and steer cleanly around turns.',
        thumbnail: '/thumbnails/apex-circuit-3d.svg',
        engine: 'babylonjs',
        gameType: '3d',
        playerMode: 'singleplayer',
        assetLocation: 'internal://games/racing-3d',
        categories: ['racing', '3d-games'],
        primaryCategory: 'racing',
        controls: [{ action: 'Steer', keys: ['A', 'D'] }],
        supportedDevices: ['desktop'],
      },
    });
    expect(dupBundleRes.statusCode).toBe(409);

    // Reject untrusted external domain URL
    const badExternal = await app.inject({
      method: 'POST',
      url: '/api/admin/games',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        title: 'Bad External Game',
        slug: 'bad-external-game',
        shortDescription: 'Untrusted origin test game.',
        description: 'Should be rejected because domain is not on allowlist.',
        instructions: 'N/A',
        thumbnail: '/thumbnails/hexgrid-vault.svg',
        engine: 'html5',
        gameType: '2d',
        playerMode: 'singleplayer',
        assetLocation: 'https://untrusted.evil.test/game.html',
        iframeUrl: 'https://untrusted.evil.test/game.html',
        categories: ['arcade'],
        primaryCategory: 'arcade',
        controls: [{ action: 'Click', keys: ['Mouse'] }],
        supportedDevices: ['desktop'],
      },
    });
    expect(badExternal.statusCode).toBe(400);

    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/admin/games/${createdId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(delRes.statusCode).toBe(200);
  });

  it('manages Homepage Hero CMS draft/publish workflow, revisions, media uploads, and RBAC', async () => {
    // Public endpoint returns published hero without exposing draft or revisions
    const pubInitial = await app.inject({ method: 'GET', url: '/api/cms/hero' });
    expect(pubInitial.statusCode).toBe(200);
    const pubBody = pubInitial.json();
    expect(pubBody.hero.isEnabled).toBe(true);
    expect(pubBody.draft).toBeUndefined();
    expect(pubBody.revisions).toBeUndefined();

    // Non-admin user blocked from all CMS & media endpoints
    expect((await app.inject({ method: 'GET', url: '/api/admin/cms/hero', headers: { authorization: `Bearer ${playerToken}` } })).statusCode).toBe(403);
    expect((await app.inject({ method: 'PUT', url: '/api/admin/cms/hero', headers: { authorization: `Bearer ${playerToken}` }, payload: {} })).statusCode).toBe(403);
    expect((await app.inject({ method: 'POST', url: '/api/admin/uploads/hero-image', headers: { authorization: `Bearer ${playerToken}` }, payload: {} })).statusCode).toBe(403);

    const adminStateRes = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/hero',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminStateRes.statusCode).toBe(200);
    const baseDraft = adminStateRes.json().draft;

    // Save draft only -> public endpoint must remain unchanged
    const draftPayload = {
      ...baseDraft,
      headingLine1: 'ENTER THE ARENA',
      headingLine2: 'DOMINATE EVERY WORLD',
      highlightedText: 'DOMINATE EVERY WORLD',
    };
    const saveDraftRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/hero',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: draftPayload,
    });
    expect(saveDraftRes.statusCode).toBe(200);
    expect(saveDraftRes.json().hero.headingLine1).toBe('ENTER THE ARENA');

    const pubAfterDraft = await app.inject({ method: 'GET', url: '/api/cms/hero' });
    expect(pubAfterDraft.json().hero.headingLine1).toBe('LEVEL UP YOUR');

    // Publish -> public endpoint updates and creates a revision
    const pubNow = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/hero/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Launch campaign' },
    });
    expect(pubNow.statusCode).toBe(200);
    expect(pubNow.json().revisions.length).toBeGreaterThanOrEqual(1);
    const revId = pubNow.json().revisions[0].id;

    const pubAfterPublish = await app.inject({ method: 'GET', url: '/api/cms/hero' });
    expect(pubAfterPublish.json().hero.headingLine1).toBe('ENTER THE ARENA');

    // Disable hero -> public reflects disabled state
    const disableRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/hero/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { config: { ...draftPayload, isEnabled: false } },
    });
    expect(disableRes.statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/api/cms/hero' })).json().hero.isEnabled).toBe(false);

    // Restore previous revision back into draft
    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/hero/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.headingLine1).toBe('LEVEL UP YOUR');

    // Reject invalid CTA URL & disguised non-image upload
    const badUrlRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/hero',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        ...draftPayload,
        primaryButton: { ...draftPayload.primaryButton, destinationType: 'external', destination: 'javascript:alert(1)' },
      },
    });
    expect(badUrlRes.statusCode).toBe(400);

    const badUpload = await app.inject({
      method: 'POST',
      url: '/api/admin/uploads/hero-image',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        filename: 'fake.png',
        mimeType: 'image/png',
        base64Data: Buffer.from('not-a-real-png-payload').toString('base64'),
      },
    });
    expect(badUpload.statusCode).toBe(400);

    // Valid SVG hero upload + fetch + delete
    const validUpload = await app.inject({
      method: 'POST',
      url: '/api/admin/uploads/hero-image',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        filename: 'custom-hero.svg',
        mimeType: 'image/svg+xml',
        base64Data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>').toString('base64'),
      },
    });
    expect(validUpload.statusCode).toBe(201);
    const asset = validUpload.json().asset;
    const fetchedImg = await app.inject({ method: 'GET', url: asset.url });
    expect(fetchedImg.statusCode).toBe(200);
    expect(fetchedImg.headers['content-type']).toContain('image/svg+xml');

    const delAsset = await app.inject({
      method: 'DELETE',
      url: `/api/admin/uploads/${asset.filename}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(delAsset.statusCode).toBe(200);
  });

  it('manages Popular Right Now CMS draft, featured selection, publish workflow, and revisions', async () => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/cms/popular' });
    expect(pubRes.statusCode).toBe(200);
    const initialPopular = pubRes.json().popular;
    expect(initialPopular.heading).toBe('Popular Right Now.');
    expect(initialPopular.eyebrowText).toBe('DISCOVER YOUR NEXT GAME');
    expect(initialPopular.items.length).toBeGreaterThan(0);

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/popular',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);
    const draft = adminState.json().draft;
    const { id: _i, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = draft;

    const updatedPayload = {
      ...editable,
      eyebrowText: 'EDITORIAL SPOTLIGHT',
      heading: 'Trending Arena.',
      layoutPreset: 'cinematic-split',
      items: editable.items.map((item: { gameSlug: string; isFeatured: boolean }, idx: number) => ({
        ...item,
        isFeatured: idx === editable.items.length - 1,
      })),
    };

    const saveDraftRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/popular',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(saveDraftRes.statusCode).toBe(200);
    expect(saveDraftRes.json().popular.heading).toBe('Trending Arena.');

    // Public view remains unchanged until published
    expect((await app.inject({ method: 'GET', url: '/api/cms/popular' })).json().popular.heading).toBe(
      'Popular Right Now.'
    );

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/popular/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Swiss editorial publish test' },
    });
    expect(publishRes.statusCode).toBe(200);
    expect(publishRes.json().revisions.length).toBeGreaterThanOrEqual(1);
    const revId = publishRes.json().revisions[0].id;

    expect((await app.inject({ method: 'GET', url: '/api/cms/popular' })).json().popular.heading).toBe(
      'Trending Arena.'
    );

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/popular/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heading).toBe('Popular Right Now.');

    // Reject invalid View All destination URL
    const badViewAll = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/popular',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ...updatedPayload, viewAllHref: 'https://evil.example.com' },
    });
    expect(badViewAll.statusCode).toBe(400);
  });

  it('manages Find Your Kind of Fun (Categories Explorer) CMS draft, ordering, publish workflow, and revisions', async () => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/cms/categories' });
    expect(pubRes.statusCode).toBe(200);
    const initialCats = pubRes.json().categoriesConfig;
    expect(initialCats.eyebrowText).toBe('EXPLORE YOUR PLAYSTYLE');
    expect(initialCats.heading).toBe('Find Your Kind of Fun.');
    expect(initialCats.items.length).toBeGreaterThanOrEqual(6);

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/categories',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);
    const draft = adminState.json().draft;
    const { id: _i, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = draft;

    const reversed = [...editable.items].reverse();
    const updatedPayload = {
      ...editable,
      eyebrowText: 'GENRE INDEX',
      heading: 'Explore Worlds.',
      wheelRadiusDesktop: 580,
      rotationSpeed: 14,
      autoRotate: false,
      shadowIntensity: 'dramatic',
      items: reversed.map((item: { customName: string }, idx: number) => ({
        ...item,
        customName: idx === 0 ? 'Top Playstyle' : item.customName,
      })),
    };

    const saveDraftRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/categories',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(saveDraftRes.statusCode).toBe(200);
    expect(saveDraftRes.json().categoriesConfig.heading).toBe('Explore Worlds.');

    // Public view remains unchanged until published
    expect((await app.inject({ method: 'GET', url: '/api/cms/categories' })).json().categoriesConfig.heading).toBe(
      'Find Your Kind of Fun.'
    );

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/categories/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Categories explorer publish test' },
    });
    expect(publishRes.statusCode).toBe(200);
    expect(publishRes.json().revisions.length).toBeGreaterThanOrEqual(1);
    const revId = publishRes.json().revisions[0].id;

    expect((await app.inject({ method: 'GET', url: '/api/cms/categories' })).json().categoriesConfig.heading).toBe(
      'Explore Worlds.'
    );

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/categories/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heading).toBe('Find Your Kind of Fun.');

    // Reject external redirect on category destination
    const badDest = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/categories',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        ...updatedPayload,
        items: updatedPayload.items.map((item: Record<string, unknown>, idx: number) =>
          idx === 0 ? { ...item, destination: 'https://evil.example.com' } : item
        ),
      },
    });
    expect(badDest.statusCode).toBe(400);
  });
});
