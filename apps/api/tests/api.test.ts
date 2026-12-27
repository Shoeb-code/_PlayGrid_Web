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

  it('manages Play With Friends CMS draft, publish workflow, revisions, and panel validation', async () => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/cms/play-friends' });
    expect(pubRes.statusCode).toBe(200);
    const initialPf = pubRes.json().playFriends;
    expect(initialPf.eyebrowText).toBe('BETTER TOGETHER');
    expect(initialPf.heading).toBe('Play With Friends.');
    expect(initialPf.createPanel.heading).toBe('Create a Room');
    expect(initialPf.joinPanel.heading).toBe('Join a Room');

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/play-friends',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);
    const draft = adminState.json().draft;
    const { id: _i, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = draft;

    const updatedPayload = {
      ...editable,
      eyebrowText: 'ONLINE SQUAD LOBBY',
      heading: 'Squad Up Live.',
      createPanel: {
        ...editable.createPanel,
        buttonLabel: 'Launch Lobby',
      },
    };

    const saveRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/play-friends',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.json().playFriends.heading).toBe('Squad Up Live.');

    // Public stays unchanged until published
    expect((await app.inject({ method: 'GET', url: '/api/cms/play-friends' })).json().playFriends.heading).toBe(
      'Play With Friends.'
    );

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/play-friends/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Play With Friends CMS publish test' },
    });
    expect(publishRes.statusCode).toBe(200);
    const revId = publishRes.json().revisions[0].id;

    expect((await app.inject({ method: 'GET', url: '/api/cms/play-friends' })).json().playFriends.heading).toBe(
      'Squad Up Live.'
    );

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/play-friends/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heading).toBe('Play With Friends.');

    // Reject invalid illustration path
    const badImgRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/play-friends',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ...updatedPayload, controllerAsset: 'javascript:alert(1)' },
    });
    expect(badImgRes.statusCode).toBe(400);
  });

  it('manages Need a Little Break CMS draft, publish workflow, revisions, and shortcut validation', async () => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/cms/relax' });
    expect(pubRes.statusCode).toBe(200);
    const initialRelax = pubRes.json().relax;
    expect(initialRelax.eyebrowText).toBe('YOUR MOMENT TO UNWIND');
    expect(initialRelax.heading).toBe('Need a Little Break?');
    expect(initialRelax.ctaLabel).toBe('Explore Relaxing Games');
    expect(initialRelax.shortcuts.length).toBe(4);

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/relax',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);
    const draft = adminState.json().draft;
    const { id: _i, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = draft;

    const updatedPayload = {
      ...editable,
      eyebrowText: 'COZY SESSION MODE',
      heading: 'Take a Quiet Pause.',
      ctaLabel: 'Browse Cozy Picks',
    };

    const saveRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/relax',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.json().relax.heading).toBe('Take a Quiet Pause.');

    // Public stays unchanged until published
    expect((await app.inject({ method: 'GET', url: '/api/cms/relax' })).json().relax.heading).toBe(
      'Need a Little Break?'
    );

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/relax/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Need a Little Break publish test' },
    });
    expect(publishRes.statusCode).toBe(200);
    const revId = publishRes.json().revisions[0].id;

    expect((await app.inject({ method: 'GET', url: '/api/cms/relax' })).json().relax.heading).toBe(
      'Take a Quiet Pause.'
    );

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/relax/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heading).toBe('Need a Little Break?');

    // Reject external redirect on shortcut destination
    const badDestRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/relax',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        ...updatedPayload,
        shortcuts: updatedPayload.shortcuts.map((s: Record<string, unknown>, idx: number) =>
          idx === 0 ? { ...s, destination: 'https://evil.example.com' } : s
        ),
      },
    });
    expect(badDestRes.statusCode).toBe(400);
  });

  it('manages Recommended Games CMS draft, publish workflow, revisions, and artwork validation', async () => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/cms/recommended' });
    expect(pubRes.statusCode).toBe(200);
    const initialRec = pubRes.json().recommended;
    expect(initialRec.heading).toBe('Recommended Games');
    expect(initialRec.items[0].desktopArtwork).toBe('/recommended/apex-circuit-3d.webp');

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/recommended',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);
    const draft = adminState.json().draft;
    const { id: _i, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = draft;

    const updatedPayload = {
      ...editable,
      heading: 'Staff Picks 3D',
      featuredMode: 'pinned',
      pinnedFeaturedSlug: 'robot-balance-3d',
    };

    const saveRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/recommended',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.json().recommended.heading).toBe('Staff Picks 3D');

    expect((await app.inject({ method: 'GET', url: '/api/cms/recommended' })).json().recommended.heading).toBe(
      'Recommended Games'
    );

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/recommended/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Recommended CMS publish test' },
    });
    expect(publishRes.statusCode).toBe(200);
    const revId = publishRes.json().revisions[0].id;

    expect((await app.inject({ method: 'GET', url: '/api/cms/recommended' })).json().recommended.heading).toBe(
      'Staff Picks 3D'
    );

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/recommended/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heading).toBe('Recommended Games');

    const badArtRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/recommended',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        ...updatedPayload,
        items: updatedPayload.items.map((item: Record<string, unknown>, idx: number) =>
          idx === 0 ? { ...item, desktopArtwork: 'javascript:alert(1)' } : item
        ),
      },
    });
    expect(badArtRes.statusCode).toBe(400);
  });

  it('manages Discover Something New CMS draft, publish workflow, revisions, and portal validation', async () => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/cms/discovery' });
    expect(pubRes.statusCode).toBe(200);
    const initialDisc = pubRes.json().discovery;
    expect(initialDisc.eyebrowText).toBe('FRESH EXPERIENCES AWAIT');
    expect(initialDisc.heading).toBe('Discover Something New.');
    expect(initialDisc.surpriseMeLabel).toBe('Surprise Me');
    expect(initialDisc.portals.length).toBeGreaterThanOrEqual(5);

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/discovery',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);
    const draft = adminState.json().draft;
    const { id: _i, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = draft;

    const updatedPayload = {
      ...editable,
      eyebrowText: 'EXPLORE NEW WORLDS',
      heading: 'Portal Universe.',
      surpriseMeLabel: 'Random Portal',
    };

    const saveRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/discovery',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.json().discovery.heading).toBe('Portal Universe.');

    expect((await app.inject({ method: 'GET', url: '/api/cms/discovery' })).json().discovery.heading).toBe(
      'Discover Something New.'
    );

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/discovery/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Discovery CMS publish test' },
    });
    expect(publishRes.statusCode).toBe(200);
    const revId = publishRes.json().revisions[0].id;

    expect((await app.inject({ method: 'GET', url: '/api/cms/discovery' })).json().discovery.heading).toBe(
      'Portal Universe.'
    );

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/discovery/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heading).toBe('Discover Something New.');

    const badPortalDest = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/discovery',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        ...updatedPayload,
        portals: updatedPayload.portals.map((p: Record<string, unknown>, idx: number) =>
          idx === 0 ? { ...p, detailsHref: 'https://evil.example.com' } : p
        ),
      },
    });
    expect(badPortalDest.statusCode).toBe(400);
  });

  it('manages Site Footer CMS draft, publish workflow, revisions, and link validation', async () => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/cms/footer' });
    expect(pubRes.statusCode).toBe(200);
    const initialFooter = pubRes.json().footer;
    expect(initialFooter.heroEyebrow).toBe('INSTANT PLAY');
    expect(initialFooter.heroHeading).toBe('Ready for your next game?');
    expect(initialFooter.tagline).toBe('Made for the love of play.');
    expect(initialFooter.navGroups.length).toBe(4);

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/footer',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);
    const draft = adminState.json().draft;
    const { id: _i, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = draft;

    const updatedPayload = {
      ...editable,
      heroHeading: 'Launch Your Next World.',
      tagline: 'Crafted for instant browser play.',
    };

    const saveRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/footer',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.json().footer.heroHeading).toBe('Launch Your Next World.');

    expect((await app.inject({ method: 'GET', url: '/api/cms/footer' })).json().footer.heroHeading).toBe(
      'Ready for your next game?'
    );

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/footer/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Footer CMS publish test' },
    });
    expect(publishRes.statusCode).toBe(200);
    const revId = publishRes.json().revisions[0].id;

    expect((await app.inject({ method: 'GET', url: '/api/cms/footer' })).json().footer.heroHeading).toBe(
      'Launch Your Next World.'
    );

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/footer/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heroHeading).toBe('Ready for your next game?');

    const badHref = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/footer',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ...updatedPayload, primaryCtaHref: 'https://evil.example.com' },
    });
    expect(badHref.statusCode).toBe(400);
  });

  it('supports Easygoing Picks CMS draft, publish, thumbnail override, and revision restore', async () => {
    const pub = await app.inject({ method: 'GET', url: '/api/cms/easygoing' });
    expect(pub.statusCode).toBe(200);
    const initial = pub.json().easygoing;
    expect(initial.heading).toBe('Easygoing Picks for a Short Break');
    expect(initial.items.slice(0, 5).map((i: { gameSlug: string }) => i.gameSlug)).toEqual([
      'mathbot-rush-3d',
      'snake-evolution-3d',
      'tower-master-3d',
      'water-sort-3d',
      'marble-rush-3d',
    ]);

    const unauth = await app.inject({ method: 'GET', url: '/api/admin/cms/easygoing' });
    expect(unauth.statusCode).toBe(401);

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/easygoing',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);

    const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = adminState.json().draft;
    const updatedPayload = {
      ...editable,
      heading: 'Curated Quick Breaks',
      featuredGameSlug: 'water-sort-3d',
      items: editable.items.map((item: { gameSlug: string; desktopArtwork: string }) =>
        item.gameSlug === 'water-sort-3d'
          ? { ...item, desktopArtwork: '/thumbnails/water-sort-3d.webp' }
          : item
      ),
    };

    const draftRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/easygoing',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(draftRes.statusCode).toBe(200);
    expect(draftRes.json().easygoing.featuredGameSlug).toBe('water-sort-3d');

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/easygoing/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Swap featured game to Water Sort' },
    });
    expect(publishRes.statusCode).toBe(200);
    const revId = publishRes.json().revisions[0].id;

    const liveAfter = await app.inject({ method: 'GET', url: '/api/cms/easygoing' });
    expect(liveAfter.json().easygoing.heading).toBe('Curated Quick Breaks');
    expect(liveAfter.json().easygoing.featuredGameSlug).toBe('water-sort-3d');

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/easygoing/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heading).toBe('Easygoing Picks for a Short Break');

    const badHref = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/easygoing',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ...updatedPayload, exploreAllHref: 'https://evil.example.com' },
    });
    expect(badHref.statusCode).toBe(400);
  });

  it('supports 3D Adventures CMS draft, publish, thumbnail replacement, and revision restore', async () => {
    const pub = await app.inject({ method: 'GET', url: '/api/cms/adventures' });
    expect(pub.statusCode).toBe(200);
    const initial = pub.json().adventures;
    expect(initial.heading).toBe('3D Adventures');
    expect(initial.items.slice(0, 5).map((i: { gameSlug: string }) => i.gameSlug)).toEqual([
      'apex-circuit-3d',
      'stratos-runner-3d',
      'robot-balance-3d',
      'mathbot-rush-3d',
      'snake-evolution-3d',
    ]);

    const unauth = await app.inject({ method: 'GET', url: '/api/admin/cms/adventures' });
    expect(unauth.statusCode).toBe(401);

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/adventures',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);

    const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = adminState.json().draft;
    const updatedPayload = {
      ...editable,
      heading: '3D Worlds Showcase',
      cardWidth: 'wide',
      items: editable.items.map((item: { gameSlug: string; desktopArtwork: string }) =>
        item.gameSlug === 'apex-circuit-3d'
          ? { ...item, desktopArtwork: '/thumbnails/apex-circuit-3d.webp' }
          : item
      ),
    };

    const draftRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/adventures',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(draftRes.statusCode).toBe(200);
    expect(draftRes.json().adventures.cardWidth).toBe('wide');

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/adventures/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Test 3D Adventures CMS publish' },
    });
    expect(publishRes.statusCode).toBe(200);
    const revId = publishRes.json().revisions[0].id;

    const liveAfter = await app.inject({ method: 'GET', url: '/api/cms/adventures' });
    expect(liveAfter.json().adventures.heading).toBe('3D Worlds Showcase');
    expect(liveAfter.json().adventures.items[0].desktopArtwork).toBe('/thumbnails/apex-circuit-3d.webp');

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/adventures/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.heading).toBe('3D Adventures');

    const badHref = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/adventures',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ...updatedPayload, viewAllHref: 'https://evil.example.com' },
    });
    expect(badHref.statusCode).toBe(400);
  });

  it('supports Apex Circuit 3D game page CMS draft, publish, gallery/artwork update, and revision restore', async () => {
    const pub = await app.inject({ method: 'GET', url: '/api/cms/games/apex-circuit-3d' });
    expect(pub.statusCode).toBe(200);
    expect(pub.json().apexCircuit.mainTitle).toBe('APEX CIRCUIT');

    const unauth = await app.inject({ method: 'GET', url: '/api/admin/cms/games/apex-circuit-3d' });
    expect(unauth.statusCode).toBe(401);

    const adminState = await app.inject({
      method: 'GET',
      url: '/api/admin/cms/games/apex-circuit-3d',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminState.statusCode).toBe(200);

    const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = adminState.json().draft;
    const updatedPayload = {
      ...editable,
      supportingHeadline: 'MASTER EVERY APEX.',
      carArtwork: '/adventures/apex-circuit-3d.webp',
    };

    const draftRes = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/games/apex-circuit-3d',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: updatedPayload,
    });
    expect(draftRes.statusCode).toBe(200);
    expect(draftRes.json().apexCircuit.supportingHeadline).toBe('MASTER EVERY APEX.');

    const publishRes = await app.inject({
      method: 'POST',
      url: '/api/admin/cms/games/apex-circuit-3d/publish',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { note: 'Update Apex headline' },
    });
    expect(publishRes.statusCode).toBe(200);
    const revId = publishRes.json().revisions[0].id;

    const liveAfter = await app.inject({ method: 'GET', url: '/api/cms/games/apex-circuit-3d' });
    expect(liveAfter.json().apexCircuit.supportingHeadline).toBe('MASTER EVERY APEX.');

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/admin/cms/games/apex-circuit-3d/restore/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().draft.supportingHeadline).toBe('OWN EVERY TURN.');

    const badHref = await app.inject({
      method: 'PUT',
      url: '/api/admin/cms/games/apex-circuit-3d',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ...updatedPayload, primaryCtaHref: 'https://evil.example.com' },
    });
    expect(badHref.statusCode).toBe(400);
  });
});
