'use client';

import type {
  CategorySummary,
  GameDimension,
  GameEngine,
  GameRegistryEntry,
  GameStatus,
  PlayerMode,
} from '@playgrid/shared-types';
import { Badge, Button, Dialog, Input, SurfaceCard } from '@playgrid/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle,
  Edit3,
  Gamepad2,
  LayoutTemplate,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';
import { AdventuresCmsEditor } from '@/components/admin/AdventuresCmsEditor';
import { ApexCircuitCmsEditor } from '@/components/admin/ApexCircuitCmsEditor';
import { CategoryExplorerCmsEditor } from '@/components/admin/CategoryExplorerCmsEditor';
import { DiscoveryCmsEditor } from '@/components/admin/DiscoveryCmsEditor';
import { EasygoingCmsEditor } from '@/components/admin/EasygoingCmsEditor';
import { FooterCmsEditor } from '@/components/admin/FooterCmsEditor';
import { HeroCmsEditor } from '@/components/admin/HeroCmsEditor';
import { PlayFriendsCmsEditor } from '@/components/admin/PlayFriendsCmsEditor';
import { PopularCmsEditor } from '@/components/admin/PopularCmsEditor';
import { RecommendedCmsEditor } from '@/components/admin/RecommendedCmsEditor';
import { RelaxCmsEditor } from '@/components/admin/RelaxCmsEditor';
import {
  apiFetch,
  type AdminAnalyticsPayload,
  type AdminSubmissionsPayload,
} from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

export default function AdminDashboardPage() {
  const { user, token, initialized } = useAuthStore();
  const queryClient = useQueryClient();

  const [adminSection, setAdminSection] = useState<'operations' | 'website'>('operations');
  const [cmsPageSection, setCmsPageSection] = useState<'hero' | 'popular' | 'categories' | 'play-friends' | 'relax' | 'easygoing' | 'adventures' | 'recommended' | 'discovery' | 'footer' | 'game-apex-circuit'>('popular');
  const [showGameModal, setShowGameModal] = useState(false);
  const [editingGame, setEditingGame] = useState<GameRegistryEntry | null>(null);
  const [formError, setFormError] = useState('');
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Game form fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [thumbnail, setThumbnail] = useState('/thumbnails/hexgrid-vault.webp');
  const [engine, setEngine] = useState<GameEngine>('html5');
  const [gameType, setGameType] = useState<GameDimension>('2d');
  const [playerMode, setPlayerMode] = useState<PlayerMode>('singleplayer');
  const [primaryCategory, setPrimaryCategory] = useState('arcade');
  const [assetLocation, setAssetLocation] = useState('/external-games/hexgrid-vault/index.html');
  const [iframeUrl, setIframeUrl] = useState('/external-games/hexgrid-vault/index.html');
  const [status, setStatus] = useState<GameStatus>('published');

  const isAdmin = Boolean(user && user.role === 'admin' && token);

  const analyticsQuery = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => apiFetch<AdminAnalyticsPayload>('/api/admin/analytics', { token }),
    enabled: isAdmin,
  });

  const gamesQuery = useQuery({
    queryKey: ['admin-games'],
    queryFn: () => apiFetch<{ items: GameRegistryEntry[] }>('/api/games?includeUnpublished=true&limit=60', { token }),
    enabled: isAdmin,
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiFetch<{ categories: CategorySummary[] }>('/api/categories'),
    enabled: isAdmin,
  });

  const submissionsQuery = useQuery({
    queryKey: ['admin-submissions'],
    queryFn: () => apiFetch<AdminSubmissionsPayload>('/api/admin/submissions', { token }),
    enabled: isAdmin,
  });

  const openCreateModal = () => {
    setEditingGame(null);
    setTitle('');
    setSlug('');
    setShortDescription('');
    setDescription('');
    setInstructions('Use mouse or keyboard controls to play.');
    setThumbnail('/thumbnails/hexgrid-vault.webp');
    setEngine('html5');
    setGameType('2d');
    setPlayerMode('singleplayer');
    setPrimaryCategory('arcade');
    setAssetLocation('/external-games/hexgrid-vault/index.html');
    setIframeUrl('/external-games/hexgrid-vault/index.html');
    setStatus('published');
    setFormError('');
    setShowGameModal(true);
  };

  const openEditModal = (g: GameRegistryEntry) => {
    setEditingGame(g);
    setTitle(g.title);
    setSlug(g.slug);
    setShortDescription(g.shortDescription);
    setDescription(g.description);
    setInstructions(g.instructions);
    setThumbnail(g.thumbnail);
    setEngine(g.engine);
    setGameType(g.gameType);
    setPlayerMode(g.playerMode);
    setPrimaryCategory(g.primaryCategory);
    setAssetLocation(g.assetLocation);
    setIframeUrl(g.launchConfig.iframeUrl ?? '');
    setStatus(g.status);
    setFormError('');
    setShowGameModal(true);
  };

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const payload = {
      title,
      slug,
      shortDescription,
      description,
      instructions,
      thumbnail,
      engine,
      gameType,
      playerMode,
      assetLocation,
      iframeUrl: engine === 'html5' ? iframeUrl : undefined,
      categories: [primaryCategory],
      primaryCategory,
      controls: [{ action: 'Primary Action', keys: ['Space', 'Click'] }],
      supportedDevices: ['desktop', 'mobile'] as ('desktop' | 'mobile')[],
      status,
    };

    try {
      if (editingGame) {
        await apiFetch(`/api/admin/games/${editingGame.id}`, {
          method: 'PATCH',
          token,
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/admin/games', {
          method: 'POST',
          token,
          body: JSON.stringify(payload),
        });
      }
      setShowGameModal(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-games'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save game');
    }
  };

  const handleTogglePublish = async (g: GameRegistryEntry) => {
    const next = g.status === 'published' ? 'draft' : 'published';
    await apiFetch(`/api/admin/games/${g.id}/publish`, {
      method: 'POST',
      token,
      body: JSON.stringify({ status: next }),
    });
    await queryClient.invalidateQueries({ queryKey: ['admin-games'] });
    await queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
  };

  const handleDeleteGame = async (g: GameRegistryEntry) => {
    await apiFetch(`/api/admin/games/${g.id}`, {
      method: 'DELETE',
      token,
    });
    await queryClient.invalidateQueries({ queryKey: ['admin-games'] });
    await queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result ?? '');
      const base64Data = result.split(',')[1] ?? '';
      try {
        const res = await apiFetch<{ url: string }>('/api/admin/uploads/thumbnail', {
          method: 'POST',
          token,
          body: JSON.stringify({
            filename: file.name.replace(/[^a-zA-Z0-9._-]/g, '_'),
            mimeType: file.type,
            base64Data,
          }),
        });
        setThumbnail(res.url);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Upload failed');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/categories', {
      method: 'POST',
      token,
      body: JSON.stringify({ name: catName, slug: catSlug, description: catDesc }),
    });
    setCatName('');
    setCatSlug('');
    setCatDesc('');
    await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
  };

  const handleSubmissionAction = async (id: string, nextStatus: 'approved' | 'rejected') => {
    await apiFetch(`/api/admin/submissions/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ status: nextStatus }),
    });
    await queryClient.invalidateQueries({ queryKey: ['admin-submissions'] });
  };

  if (!initialized) {
    return <div className="max-w-7xl mx-auto px-6 py-16 text-center text-slate-400">Verifying admin authorization...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <SurfaceCard className="p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-[#A75A32] mx-auto" />
          <h1 className="text-xl font-bold text-[#F5F2EF]">Administrator Access Required</h1>
          <p className="text-sm text-[#A49B93]">
            This console is protected by server-side role authorization. Sign in with an admin account to manage the platform.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/login?redirect=/admin">
              <Button>Sign In as Admin</Button>
            </Link>
            <Link href="/">
              <Button variant="secondary">Return Home</Button>
            </Link>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  const analytics = analyticsQuery.data?.analytics;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge variant="accent">Server-Side Protected Admin Console</Badge>
          <h1 className="text-3xl font-black text-[#F5F2EF] mt-2">
            {adminSection === 'website' ? 'Website Management' : 'Platform Operations'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#100F0D] p-1 border border-[#29221D]">
            <button
              type="button"
              onClick={() => setAdminSection('operations')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                adminSection === 'operations'
                  ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50 shadow-[0_2px_0_#321509]'
                  : 'text-[#A49B93] hover:text-[#F5F2EF]'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              Platform Operations
            </button>
            <button
              type="button"
              onClick={() => setAdminSection('website')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                adminSection === 'website'
                  ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50 shadow-[0_2px_0_#321509]'
                  : 'text-[#A49B93] hover:text-[#F5F2EF]'
              }`}
            >
              <LayoutTemplate className="w-4 h-4" />
              Website Management
            </button>
          </div>
          {adminSection === 'operations' && (
            <Button onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              Add New Game
            </Button>
          )}
        </div>
      </div>

      {adminSection === 'website' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#141210] border border-[#29221D]">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#A49B93]">
              Website Management → Homepage Sections
            </div>
            <div className="inline-flex rounded-xl bg-[#08090B] p-1 border border-[#29221D]">
              <button
                type="button"
                onClick={() => setCmsPageSection('hero')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'hero'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Hero Section
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('popular')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'popular'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Popular Right Now
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('categories')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'categories'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Find Your Kind of Fun
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('play-friends')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'play-friends'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Play With Friends
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('relax')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'relax'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Need a Little Break?
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('easygoing')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'easygoing'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Easygoing Picks
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('adventures')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'adventures'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                3D Adventures
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('recommended')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'recommended'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Recommended Games
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('discovery')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'discovery'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Discover Something New
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('footer')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'footer'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Footer Management
              </button>
              <button
                type="button"
                onClick={() => setCmsPageSection('game-apex-circuit')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  cmsPageSection === 'game-apex-circuit'
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                Games: Apex Circuit 3D
              </button>
            </div>
          </div>

          {cmsPageSection === 'hero' ? (
            <HeroCmsEditor token={token!} />
          ) : cmsPageSection === 'popular' ? (
            <PopularCmsEditor token={token!} catalogGames={gamesQuery.data?.items ?? []} />
          ) : cmsPageSection === 'categories' ? (
            <CategoryExplorerCmsEditor
              token={token!}
              catalogCategories={categoriesQuery.data?.categories ?? []}
              catalogGames={gamesQuery.data?.items ?? []}
            />
          ) : cmsPageSection === 'play-friends' ? (
            <PlayFriendsCmsEditor token={token!} catalogGames={gamesQuery.data?.items ?? []} />
          ) : cmsPageSection === 'relax' ? (
            <RelaxCmsEditor
              token={token!}
              catalogGames={gamesQuery.data?.items ?? []}
              catalogCategories={categoriesQuery.data?.categories ?? []}
            />
          ) : cmsPageSection === 'easygoing' ? (
            <EasygoingCmsEditor token={token!} catalogGames={gamesQuery.data?.items ?? []} />
          ) : cmsPageSection === 'adventures' ? (
            <AdventuresCmsEditor token={token!} catalogGames={gamesQuery.data?.items ?? []} />
          ) : cmsPageSection === 'recommended' ? (
            <RecommendedCmsEditor token={token!} catalogGames={gamesQuery.data?.items ?? []} />
          ) : cmsPageSection === 'discovery' ? (
            <DiscoveryCmsEditor token={token!} catalogGames={gamesQuery.data?.items ?? []} />
          ) : cmsPageSection === 'game-apex-circuit' ? (
            <ApexCircuitCmsEditor
              token={token!}
              allGames={gamesQuery.data?.items ?? []}
              apexGame={(gamesQuery.data?.items ?? []).find((g) => g.slug === 'apex-circuit-3d')}
            />
          ) : (
            <FooterCmsEditor token={token!} />
          )}
        </div>
      ) : (
        <>

      {/* Analytics KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SurfaceCard className="p-5 space-y-1">
          <div className="text-xs text-[#A49B93] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#A75A32]" /> Registered Users
          </div>
          <div className="text-2xl font-extrabold text-[#F5F2EF]">{analytics?.totalUsers ?? '—'}</div>
        </SurfaceCard>
        <SurfaceCard className="p-5 space-y-1">
          <div className="text-xs text-[#A49B93] flex items-center gap-1.5">
            <Gamepad2 className="w-4 h-4 text-[#A75A32]" /> Published / Total Games
          </div>
          <div className="text-2xl font-extrabold text-[#F5F2EF]">
            {analytics ? `${analytics.publishedGames} / ${analytics.totalGames}` : '—'}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-5 space-y-1">
          <div className="text-xs text-[#A49B93] flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-[#A75A32]" /> Total Sessions
          </div>
          <div className="text-2xl font-extrabold text-[#F5F2EF]">{analytics?.totalSessions ?? '—'}</div>
        </SurfaceCard>
        <SurfaceCard className="p-5 space-y-1">
          <div className="text-xs text-[#A49B93] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#A75A32]" /> Active Players / Rooms
          </div>
          <div className="text-2xl font-extrabold text-[#F5F2EF]">
            {analytics ? `${analytics.activePlayers} / ${analytics.activeMultiplayerRooms}` : '—'}
          </div>
        </SurfaceCard>
      </div>

      {/* Game Catalog Management */}
      <SurfaceCard className="p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#F5F2EF]">Game Catalog Management</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-[#A49B93] border-b border-[#29221D]">
              <tr>
                <th className="py-2.5 pr-4">Title</th>
                <th className="py-2.5 pr-4">Engine</th>
                <th className="py-2.5 pr-4">Mode</th>
                <th className="py-2.5 pr-4">Plays</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#29221D]/70">
              {(gamesQuery.data?.items ?? []).map((g) => (
                <tr key={g.id} className="hover:bg-[#100F0D]">
                  <td className="py-3 pr-4 font-semibold text-[#F5F2EF]">{g.title}</td>
                  <td className="py-3 pr-4 text-[#A49B93] uppercase text-xs">{g.engine} · {g.gameType}</td>
                  <td className="py-3 pr-4 text-[#A49B93] capitalize">{g.playerMode}</td>
                  <td className="py-3 pr-4 font-mono text-[#F5F2EF]">{g.playCount.toLocaleString()}</td>
                  <td className="py-3 pr-4">
                    <Badge variant={g.status === 'published' ? 'accent' : 'amber'}>{g.status}</Badge>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="secondary" size="sm" onClick={() => void handleTogglePublish(g)}>
                        {g.status === 'published' ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openEditModal(g)} title="Edit game">
                        <Edit3 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => void handleDeleteGame(g)} title="Delete game">
                        <Trash2 className="w-4 h-4 text-[#A75A32]" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {/* Categories & Developer Submissions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard className="p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#F5F2EF]">Manage Categories</h2>
          <div className="flex flex-wrap gap-2">
            {(categoriesQuery.data?.categories ?? []).map((c) => (
              <Badge key={c.id} variant="default">
                {c.name} ({c.gameCount ?? 0})
              </Badge>
            ))}
          </div>
          <form onSubmit={handleCreateCategory} className="space-y-3 pt-3 border-t border-[#29221D]">
            <div className="grid grid-cols-2 gap-2">
              <Input
                required
                placeholder="Category Name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
              <Input
                required
                placeholder="slug-name"
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
              />
            </div>
            <Input
              required
              placeholder="Short category description"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
            />
            <Button type="submit" variant="secondary" size="sm">
              Add Category
            </Button>
          </form>
        </SurfaceCard>

        <SurfaceCard className="p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#F5F2EF]">Developer Submissions</h2>
          <div className="space-y-3">
            {(submissionsQuery.data?.submissions ?? []).map((sub) => (
              <div
                key={sub.id}
                className="p-3.5 rounded-xl bg-[#100F0D] border border-[#29221D] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#F5F2EF] text-sm truncate">{sub.gameTitle}</div>
                  <div className="text-xs text-[#A49B93] truncate">
                    {sub.developerName} · {sub.engine.toUpperCase()} · {sub.licenseType}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant={
                      sub.status === 'approved' ? 'accent' : sub.status === 'rejected' ? 'rose' : 'amber'
                    }
                  >
                    {sub.status}
                  </Badge>
                  {sub.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSubmissionAction(sub.id, 'approved')}
                        title="Approve"
                        className="text-[#A75A32] hover:text-[#F5F2EF] cursor-pointer"
                      >
                        <CheckCircle className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSubmissionAction(sub.id, 'rejected')}
                        title="Reject"
                        className="text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>
      </>
      )}

      {/* Add / Edit Game Modal */}
      <Dialog
        open={showGameModal}
        onClose={() => setShowGameModal(false)}
        title={editingGame ? `Edit ${editingGame.title}` : 'Add New Game'}
      >
        <form onSubmit={handleSaveGame} className="space-y-3 text-sm max-h-[70vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-2 gap-3">
            <Input required placeholder="Game Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Input
              required
              disabled={Boolean(editingGame)}
              placeholder="game-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
          </div>
          <Input
            required
            placeholder="Short summary (10-180 chars)"
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
          />
          <textarea
            required
            rows={3}
            placeholder="Full game description (min 20 chars)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF] placeholder:text-[#A49B93] focus:outline-none focus:border-[#A75A32]"
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={engine}
              onChange={(e) => setEngine(e.target.value as GameEngine)}
              className="h-10 px-2 rounded-xl bg-[#08090B] border border-[#29221D] text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
            >
              <option value="babylonjs">Babylon.js</option>
              <option value="threejs">Three.js</option>
              <option value="phaser3">Phaser 3</option>
              <option value="html5">HTML5</option>
              <option value="unity-webgl">Unity WebGL</option>
            </select>
            <select
              value={gameType}
              onChange={(e) => setGameType(e.target.value as GameDimension)}
              className="h-10 px-2 rounded-xl bg-[#08090B] border border-[#29221D] text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
            >
              <option value="2d">2D</option>
              <option value="3d">3D</option>
            </select>
            <select
              value={playerMode}
              onChange={(e) => setPlayerMode(e.target.value as PlayerMode)}
              className="h-10 px-2 rounded-xl bg-[#08090B] border border-[#29221D] text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
            >
              <option value="singleplayer">Single-Player</option>
              <option value="multiplayer">Multiplayer</option>
              <option value="both">Both</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input
              required
              placeholder="Primary category slug"
              value={primaryCategory}
              onChange={(e) => setPrimaryCategory(e.target.value)}
            />
            <Input
              required
              placeholder="Asset location"
              value={assetLocation}
              onChange={(e) => setAssetLocation(e.target.value)}
            />
          </div>
          {engine === 'html5' && (
            <Input
              placeholder="Allowlisted HTML5 iframe URL"
              value={iframeUrl}
              onChange={(e) => setIframeUrl(e.target.value)}
            />
          )}
          <div className="flex items-center gap-2">
            <Input
              required
              placeholder="Thumbnail URL"
              value={thumbnail}
              onChange={(e) => setThumbnail(e.target.value)}
            />
            <label className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-[#321509] border border-[#6E3218] hover:bg-[#51230F] text-xs font-semibold text-[#F5F2EF] cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              Upload
              <input type="file" accept="image/*" className="hidden" onChange={handleThumbnailUpload} />
            </label>
          </div>
          {formError && <p className="text-xs text-[#A75A32]">{formError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowGameModal(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingGame ? 'Save Changes' : 'Create Game'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
