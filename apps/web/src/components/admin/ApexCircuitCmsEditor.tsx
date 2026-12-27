'use client';

import {
  createDefaultGameApexCircuitConfig,
  type ApexCircuitFeatureItemConfig,
  type ApexCircuitGalleryItemConfig,
  type ApexCircuitSpecItemConfig,
  type GameApexCircuitAdminState,
  type GameApexCircuitConfig,
  type GameRegistryEntry,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { GameApexCircuitUpdateSchema } from '@playgrid/validation';
import { Badge, Button, Input, SurfaceCard } from '@playgrid/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  History,
  Image as ImageIcon,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { ApexCircuitExperience } from '@/components/racing/ApexCircuitExperience';
import { apiFetch } from '@/lib/api-client';

type ApexCmsTab = 'hero' | 'artwork' | 'info' | 'gallery' | 'appearance' | 'history';
type UploadTarget =
  | { kind: 'hero'; field: 'desktopBackground' | 'mobileBackground' | 'carArtwork' }
  | { kind: 'gallery'; id: string }
  | { kind: 'feature'; id: string };

function stripMeta(cfg: GameApexCircuitConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function ApexCircuitCmsEditor({
  token,
  apexGame,
  allGames,
}: {
  token: string;
  apexGame?: GameRegistryEntry;
  allGames: GameRegistryEntry[];
}) {
  const queryClient = useQueryClient();

  const apexQuery = useQuery({
    queryKey: ['admin-cms-apex-circuit'],
    queryFn: () =>
      apiFetch<GameApexCircuitAdminState>('/api/admin/cms/games/apex-circuit-3d', {
        token,
      }),
  });

  const [draft, setDraft] = useState<GameApexCircuitConfig>(() =>
    createDefaultGameApexCircuitConfig()
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ApexCmsTab>('hero');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [mediaTarget, setMediaTarget] = useState<UploadTarget | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (apexQuery.data?.draft && !hydrated) {
      setDraft(apexQuery.data.draft);
      setHydrated(true);
    }
  }, [apexQuery.data, hydrated]);

  const fallbackGame: GameRegistryEntry = useMemo(
    () =>
      apexGame ??
      allGames.find((g) => g.slug === 'apex-circuit-3d') ?? {
        id: 'game-apex-circuit-3d',
        title: 'Apex Circuit 3D',
        slug: 'apex-circuit-3d',
        shortDescription: 'High-speed 3D circuit racer.',
        description: '3D circuit racing built on Babylon.js.',
        instructions: 'WASD to drive, Space to drift.',
        thumbnail: '/adventures/apex-circuit-3d.webp',
        bannerImage: '/adventures/apex-circuit-3d.webp',
        engine: 'babylonjs',
        gameType: '3d',
        playerMode: 'singleplayer',
        launchConfig: { allowFullscreen: true },
        assetLocation: 'internal://games/racing-3d',
        controls: [{ action: 'Accelerate', keys: ['W', 'ArrowUp'] }],
        categories: ['racing', '3d-games'],
        primaryCategory: 'racing',
        supportedDevices: ['desktop', 'mobile', 'tablet'],
        version: '1.2.0',
        status: 'published',
        featured: true,
        trending: true,
        rating: 4.9,
        playCount: 14820,
        createdAt: new Date().toISOString(),
      },
    [apexGame, allGames]
  );

  const relatedPreview = useMemo(
    () => allGames.filter((g) => g.slug !== 'apex-circuit-3d').slice(0, 4),
    [allGames]
  );

  const isDirtyVsDraft = useMemo(() => {
    if (!apexQuery.data?.draft) return false;
    return (
      JSON.stringify(stripMeta(draft)) !==
      JSON.stringify(stripMeta(apexQuery.data.draft))
    );
  }, [draft, apexQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = apexQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, apexQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = GameApexCircuitUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first
        ? `${first.path.join('.')}: ${first.message}`
        : 'Invalid Apex Circuit CMS configuration';
    }
    return null;
  };

  const handleSaveDraft = async () => {
    const err = validateSchema();
    if (err) {
      setStatusBanner({ tone: 'err', message: err });
      return;
    }
    setBusyAction('save');
    setStatusBanner(null);
    try {
      const res = await apiFetch<{ apexCircuit: GameApexCircuitConfig }>(
        '/api/admin/cms/games/apex-circuit-3d',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(stripMeta(draft)),
        }
      );
      setDraft(res.apexCircuit);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-apex-circuit'] });
      setStatusBanner({ tone: 'ok', message: 'Apex Circuit 3D draft saved.' });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Failed to save draft',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublish = async () => {
    const err = validateSchema();
    if (err) {
      setStatusBanner({ tone: 'err', message: err });
      return;
    }
    setBusyAction('publish');
    setStatusBanner(null);
    try {
      const state = await apiFetch<GameApexCircuitAdminState>(
        '/api/admin/cms/games/apex-circuit-3d/publish',
        {
          method: 'POST',
          token,
          body: JSON.stringify({
            config: stripMeta(draft),
            note: publishNote.trim() || undefined,
          }),
        }
      );
      setDraft(state.draft);
      setPublishNote('');
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-apex-circuit'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Published! /games/apex-circuit-3d is now updated live.',
      });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Failed to publish',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestore = async (revisionId: string) => {
    setBusyAction(`restore-${revisionId}`);
    setStatusBanner(null);
    try {
      const res = await apiFetch<{ draft: GameApexCircuitConfig }>(
        `/api/admin/cms/games/apex-circuit-3d/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-apex-circuit'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Revision restored to draft. Publish Live to apply.',
      });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Restore failed',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const applyMediaUrl = (target: UploadTarget, url: string) => {
    if (target.kind === 'hero') {
      setDraft((d) => ({ ...d, [target.field]: url }));
    } else if (target.kind === 'gallery') {
      setDraft((d) => ({
        ...d,
        gallery: d.gallery.map((g) => (g.id === target.id ? { ...g, image: url } : g)),
      }));
    } else {
      setDraft((d) => ({
        ...d,
        features: d.features.map((f) => (f.id === target.id ? { ...f, image: url } : f)),
      }));
    }
  };

  const handleUploadImage = async (target: UploadTarget, file: File) => {
    setBusyAction('upload');
    setStatusBanner(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          const idx = result.indexOf(',');
          resolve(idx >= 0 ? result.slice(idx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });

      const res = await apiFetch<{ asset: UploadedMediaAsset }>(
        '/api/admin/uploads/hero-image',
        {
          method: 'POST',
          token,
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type,
            base64Data,
          }),
        }
      );
      applyMediaUrl(target, res.asset.url);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-apex-circuit'] });
      setStatusBanner({ tone: 'ok', message: `Uploaded ${res.asset.filename}.` });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Upload failed',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const moveGalleryItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.gallery.length) return;
    setDraft((d) => {
      const next = [...d.gallery];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...d, gallery: next };
    });
  };

  const addGalleryShot = () => {
    const id = `gal-${Date.now()}`;
    const item: ApexCircuitGalleryItemConfig = {
      id,
      enabled: true,
      title: 'New Circuit Capture',
      caption: 'Captured Babylon.js racing showcase.',
      image: '/apex-circuit/gallery-1-green-valley.webp',
    };
    setDraft((d) => ({ ...d, gallery: [...d.gallery, item] }));
  };

  const addSpecification = () => {
    setDraft((d) => ({
      ...d,
      specifications: [
        ...d.specifications,
        { id: `spec-${Date.now()}`, label: 'Spec', value: 'Value' },
      ],
    }));
  };

  const updateFeature = (id: string, patch: Partial<ApexCircuitFeatureItemConfig>) => {
    setDraft((d) => ({
      ...d,
      features: d.features.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  };

  const updateSpec = (id: string, patch: Partial<ApexCircuitSpecItemConfig>) => {
    setDraft((d) => ({
      ...d,
      specifications: d.specifications.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const mediaAssets = apexQuery.data?.mediaLibrary ?? [];
  const revisions = apexQuery.data?.revisions ?? [];

  if (apexQuery.isLoading && !hydrated) {
    return (
      <SurfaceCard className="p-8 text-sm text-[#A49B93]">
        Loading Apex Circuit 3D Game Page CMS workspace...
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <SurfaceCard className="p-5 flex flex-wrap items-center justify-between gap-4 border-[#6E3218]/60">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-[#F5F2EF]">
              Games → Apex Circuit 3D CMS
            </h2>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="emerald">Live &amp; Synced</Badge>
            )}
            {isDirtyVsDraft && <Badge variant="default">Unsaved Edits</Badge>}
          </div>
          <p className="text-xs text-[#A49B93]">
            Control hero copy, PBR car &amp; circuit backgrounds, positioning, lighting mood, features, specifications, controls, and gameplay gallery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Input
            placeholder="Publish note (optional)"
            value={publishNote}
            onChange={(e) => setPublishNote(e.target.value)}
            className="w-48 !py-1.5 text-xs hidden sm:block"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleSaveDraft()}
            disabled={busyAction !== null}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{busyAction === 'save' ? 'Saving...' : 'Save Draft'}</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handlePublish()}
            disabled={busyAction !== null}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{busyAction === 'publish' ? 'Publishing...' : 'Publish Live'}</span>
          </Button>
        </div>
      </SurfaceCard>

      {statusBanner && (
        <div
          role="status"
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-semibold ${
            statusBanner.tone === 'ok'
              ? 'bg-[#141210] border-[#6E3218] text-[#F5F2EF]'
              : 'bg-[#321509]/50 border-[#A75A32] text-[#F5F2EF]'
          }`}
        >
          {statusBanner.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#A75A32] shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[#A75A32] shrink-0" />
          )}
          <span>{statusBanner.message}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['hero', 'Hero Content & CTAs'],
            ['artwork', 'Hero Artwork & Lighting'],
            ['info', 'Game Info, Specs & Controls'],
            ['gallery', `Gameplay Gallery (${draft.gallery.filter((g) => g.enabled).length})`],
            ['appearance', 'Appearance & Layout'],
            ['history', `Revisions (${revisions.length})`],
          ] as Array<[ApexCmsTab, string]>
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border transition-all ${
              activeTab === tabId
                ? 'bg-[#6E3218] text-[#F5F2EF] border-[#A75A32]/70'
                : 'bg-[#141210] text-[#A49B93] border-[#29221D] hover:text-[#F5F2EF]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: HERO CONTENT */}
      {activeTab === 'hero' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Eyebrow</label>
              <Input
                value={draft.eyebrowText}
                onChange={(e) => setDraft((d) => ({ ...d, eyebrowText: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Main Title</label>
              <Input
                value={draft.mainTitle}
                onChange={(e) => setDraft((d) => ({ ...d, mainTitle: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Highlighted Token</label>
              <Input
                value={draft.highlightedTitle}
                onChange={(e) => setDraft((d) => ({ ...d, highlightedTitle: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Supporting Headline</label>
              <Input
                value={draft.supportingHeadline}
                onChange={(e) => setDraft((d) => ({ ...d, supportingHeadline: e.target.value }))}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Hero Description</label>
              <Input
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#29221D]">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Primary CTA Label</label>
              <Input
                value={draft.primaryCtaLabel}
                onChange={(e) => setDraft((d) => ({ ...d, primaryCtaLabel: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Primary CTA Behaviour</label>
              <select
                value={draft.primaryCtaAction}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    primaryCtaAction: e.target.value as GameApexCircuitConfig['primaryCtaAction'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="inline-player">Launch Inline Gameplay Stage</option>
                <option value="play-route">Navigate to Play Route</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Secondary CTA Label</label>
              <Input
                value={draft.secondaryCtaLabel}
                onChange={(e) => setDraft((d) => ({ ...d, secondaryCtaLabel: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Secondary Destination</label>
              <Input
                value={draft.secondaryCtaHref}
                onChange={(e) => setDraft((d) => ({ ...d, secondaryCtaHref: e.target.value }))}
              />
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 2: HERO ARTWORK & LIGHTING */}
      {activeTab === 'artwork' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="grid md:grid-cols-3 gap-4">
            {(
              [
                ['desktopBackground', 'Desktop Circuit Background'],
                ['mobileBackground', 'Mobile Circuit Background'],
                ['carArtwork', '3/4-Front PBR Car Artwork'],
              ] as const
            ).map(([field, label]) => (
              <div
                key={field}
                className="rounded-xl bg-[#08090B] border border-[#29221D] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F5F2EF]">{label}</span>
                  <button
                    type="button"
                    onClick={() => setMediaTarget({ kind: 'hero', field })}
                    className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <ImageIcon className="w-3 h-3" />
                    Library
                  </button>
                </div>
                <div className="aspect-video rounded-lg overflow-hidden bg-[#141210] border border-[#29221D]">
                  <img
                    src={draft[field]}
                    alt={label}
                    className="w-full h-full object-contain"
                  />
                </div>
                <Input
                  value={draft[field]}
                  onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
                  className="text-xs"
                />
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#A75A32]" />
                  <span>Upload Image</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImage({ kind: 'hero', field }, f);
                    }}
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2 border-t border-[#29221D]">
            <div>
              <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                Car Position X ({draft.carPositionX}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={draft.carPositionX}
                onChange={(e) => setDraft((d) => ({ ...d, carPositionX: Number(e.target.value) }))}
                className="w-full accent-[#A75A32]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                Car Position Y ({draft.carPositionY}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={draft.carPositionY}
                onChange={(e) => setDraft((d) => ({ ...d, carPositionY: Number(e.target.value) }))}
                className="w-full accent-[#A75A32]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                Hero Bg X ({draft.heroPositionX}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={draft.heroPositionX}
                onChange={(e) => setDraft((d) => ({ ...d, heroPositionX: Number(e.target.value) }))}
                className="w-full accent-[#A75A32]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                Hero Bg Y ({draft.heroPositionY}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={draft.heroPositionY}
                onChange={(e) => setDraft((d) => ({ ...d, heroPositionY: Number(e.target.value) }))}
                className="w-full accent-[#A75A32]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                Lighting Mood
              </label>
              <select
                value={draft.lightingMood}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    lightingMood: e.target.value as GameApexCircuitConfig['lightingMood'],
                  }))
                }
                className="w-full h-9 px-2.5 rounded-lg bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="copper-twilight">Copper Twilight</option>
                <option value="floodlit-obsidian">Floodlit Obsidian</option>
                <option value="sunset-bronze">Sunset Bronze</option>
              </select>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 3: GAME INFO, SPECS & CONTROLS */}
      {activeTab === 'info' && (
        <SurfaceCard className="p-6 space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Category Badge</label>
              <Input
                value={draft.categoryLabel}
                onChange={(e) => setDraft((d) => ({ ...d, categoryLabel: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Player Mode Badge</label>
              <Input
                value={draft.playerModeLabel}
                onChange={(e) => setDraft((d) => ({ ...d, playerModeLabel: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Controls Pill</label>
              <Input
                value={draft.controlsSummary}
                onChange={(e) => setDraft((d) => ({ ...d, controlsSummary: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">About Section Heading</label>
              <Input
                value={draft.aboutTitle}
                onChange={(e) => setDraft((d) => ({ ...d, aboutTitle: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">About Description</label>
              <Input
                value={draft.aboutDescription}
                onChange={(e) => setDraft((d) => ({ ...d, aboutDescription: e.target.value }))}
              />
            </div>
          </div>

          {/* Specifications */}
          <div className="space-y-3 pt-2 border-t border-[#29221D]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#A75A32]">
                Specifications
              </span>
              <Button variant="secondary" size="sm" onClick={addSpecification}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Spec</span>
              </Button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {draft.specifications.map((spec) => (
                <div
                  key={spec.id}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-[#08090B] border border-[#29221D]"
                >
                  <Input
                    value={spec.label}
                    onChange={(e) => updateSpec(spec.id, { label: e.target.value })}
                    className="w-36 text-xs"
                  />
                  <Input
                    value={spec.value}
                    onChange={(e) => updateSpec(spec.id, { value: e.target.value })}
                    className="flex-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        specifications: d.specifications.filter((s) => s.id !== spec.id),
                      }))
                    }
                    className="p-1.5 text-[#A49B93] hover:text-[#A75A32] cursor-pointer"
                    aria-label="Remove spec"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Features */}
          <div className="space-y-3 pt-2 border-t border-[#29221D]">
            <span className="block text-xs font-extrabold uppercase tracking-wider text-[#A75A32]">
              Game Feature Cards
            </span>
            <div className="grid md:grid-cols-2 gap-3">
              {draft.features.map((feat) => (
                <div
                  key={feat.id}
                  className="p-3.5 rounded-xl bg-[#08090B] border border-[#29221D] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={feat.enabled}
                        onChange={(e) => updateFeature(feat.id, { enabled: e.target.checked })}
                        className="accent-[#A75A32]"
                      />
                      <span>{feat.title}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setMediaTarget({ kind: 'feature', id: feat.id })}
                      className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer"
                    >
                      Change Image
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={feat.eyebrow}
                      onChange={(e) => updateFeature(feat.id, { eyebrow: e.target.value })}
                      className="text-xs"
                    />
                    <Input
                      value={feat.title}
                      onChange={(e) => updateFeature(feat.id, { title: e.target.value })}
                      className="text-xs"
                    />
                  </div>
                  <Input
                    value={feat.description}
                    onChange={(e) => updateFeature(feat.id, { description: e.target.value })}
                    className="text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 4: GAMEPLAY GALLERY */}
      {activeTab === 'gallery' && (
        <SurfaceCard className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                In-Engine Gameplay Gallery
              </h3>
              <p className="text-xs text-[#A49B93]">
                Upload screenshots, reorder gallery cards, edit captions, or toggle individual captures.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={addGalleryShot}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Screenshot</span>
            </Button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {draft.gallery.map((shot, idx) => (
              <div
                key={shot.id}
                className="rounded-xl bg-[#08090B] border border-[#29221D] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#F5F2EF] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shot.enabled}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          gallery: d.gallery.map((g) =>
                            g.id === shot.id ? { ...g, enabled: e.target.checked } : g
                          ),
                        }))
                      }
                      className="accent-[#A75A32]"
                    />
                    <span>#{idx + 1} · {shot.title}</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveGalleryItem(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveGalleryItem(idx, 1)}
                      disabled={idx === draft.gallery.length - 1}
                      className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          gallery: d.gallery.filter((g) => g.id !== shot.id),
                        }))
                      }
                      className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#A75A32] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="aspect-video rounded-lg overflow-hidden bg-[#141210] border border-[#29221D]">
                  <img src={shot.image} alt={shot.title} className="w-full h-full object-cover" />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={shot.title}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        gallery: d.gallery.map((g) =>
                          g.id === shot.id ? { ...g, title: e.target.value } : g
                        ),
                      }))
                    }
                    className="text-xs"
                  />
                  <Input
                    value={shot.caption}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        gallery: d.gallery.map((g) =>
                          g.id === shot.id ? { ...g, caption: e.target.value } : g
                        ),
                      }))
                    }
                    className="text-xs"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#A75A32]" />
                    <span>Upload Screenshot</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadImage({ kind: 'gallery', id: shot.id }, f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setMediaTarget({ kind: 'gallery', id: shot.id })}
                    className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer"
                  >
                    Select From Library
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* TAB 5: APPEARANCE */}
      {activeTab === 'appearance' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Hero Dimensions, Overlay Contrast &amp; Motion Controls
              </h3>
              <p className="text-xs text-[#A49B93]">
                Configure hero height, copy position, vignette intensity, copper border intensity, idle animations, and interactive 3D drag-inspect mode.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#F5F2EF]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableAnimations}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, enableAnimations: e.target.checked }))
                  }
                  className="accent-[#A75A32]"
                />
                Idle Car Suspension Breath
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableInteractive3DInspect}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, enableInteractive3DInspect: e.target.checked }))
                  }
                  className="accent-[#A75A32]"
                />
                Allow 3D Drag Inspect Mode
              </label>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Hero Height</label>
              <select
                value={draft.heroHeight}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    heroHeight: e.target.value as GameApexCircuitConfig['heroHeight'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="compact">Compact</option>
                <option value="cinematic">Cinematic (Recommended)</option>
                <option value="immersive">Immersive</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Text Position</label>
              <select
                value={draft.textPosition}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    textPosition: e.target.value as GameApexCircuitConfig['textPosition'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="left">Centered Left</option>
                <option value="bottom-left">Bottom Left</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Background Overlay</label>
              <select
                value={draft.backgroundOverlay}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    backgroundOverlay: e.target.value as GameApexCircuitConfig['backgroundOverlay'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="subtle">Subtle</option>
                <option value="balanced">Balanced</option>
                <option value="dramatic">Dramatic Contrast</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Copper Intensity</label>
              <select
                value={draft.copperAccentIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    copperAccentIntensity: e.target.value as GameApexCircuitConfig['copperAccentIntensity'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="subtle">Subtle</option>
                <option value="balanced">Balanced</option>
                <option value="bold">Bold Copper Rim</option>
              </select>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 6: REVISIONS */}
      {activeTab === 'history' && (
        <SurfaceCard className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#A75A32]" />
            <h3 className="font-bold text-[#F5F2EF] text-sm">Published Revision History</h3>
          </div>
          {revisions.length === 0 ? (
            <p className="text-xs text-[#A49B93]">No previous revisions yet.</p>
          ) : (
            <div className="space-y-2.5">
              {revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#08090B] border border-[#29221D]"
                >
                  <div>
                    <div className="text-xs font-bold text-[#F5F2EF]">
                      {rev.config.mainTitle} <span className="text-[#A75A32]">({rev.savedBy})</span>
                    </div>
                    <div className="text-[11px] text-[#A49B93]">
                      {new Date(rev.savedAt).toLocaleString()}
                      {rev.note ? ` — ${rev.note}` : ''}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleRestore(rev.id)}
                    disabled={busyAction !== null}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore to Draft</span>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      )}

      {/* MEDIA LIBRARY MODAL */}
      {mediaTarget !== null && (
        <SurfaceCard className="p-5 space-y-3 border-[#A75A32]/60">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#A75A32]">
              Select Artwork From Media Library
            </span>
            <button
              type="button"
              onClick={() => setMediaTarget(null)}
              className="text-xs font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {[
              '/apex-circuit/hero-car.webp',
              '/apex-circuit/hero-bg.webp',
              '/apex-circuit/hero-bg-mobile.webp',
              '/apex-circuit/gallery-1-green-valley.webp',
              '/apex-circuit/gallery-2-sunset-coastal.webp',
              '/apex-circuit/gallery-3-night-arena.webp',
              '/apex-circuit/gallery-4-car-closeup.webp',
              '/adventures/apex-circuit-3d.webp',
              ...mediaAssets.map((a) => a.url),
            ]
              .filter((v, i, arr) => arr.indexOf(v) === i)
              .map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => {
                    applyMediaUrl(mediaTarget, url);
                    setMediaTarget(null);
                  }}
                  className="p-2 rounded-xl bg-[#08090B] border border-[#29221D] hover:border-[#A75A32] cursor-pointer space-y-1.5 text-left"
                >
                  <div className="aspect-video rounded-lg overflow-hidden bg-[#141210]">
                    <img src={url} alt={url} className="w-full h-full object-cover" />
                  </div>
                  <div className="text-[10px] text-[#A49B93] truncate">{url}</div>
                </button>
              ))}
          </div>
        </SurfaceCard>
      )}

      {/* LIVE DESKTOP / TABLET / MOBILE PREVIEW */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#A75A32]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#F5F2EF]">
              Live Apex Circuit 3D Page Preview
            </span>
          </div>
          <div className="inline-flex rounded-xl bg-[#08090B] p-1 border border-[#29221D]">
            {(
              [
                ['desktop', Monitor, 'Desktop'],
                ['tablet', Tablet, 'Tablet'],
                ['mobile', Smartphone, 'Mobile'],
              ] as const
            ).map(([dev, IconComp, lbl]) => (
              <button
                key={dev}
                type="button"
                onClick={() => setPreviewDevice(dev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  previewDevice === dev
                    ? 'bg-[#6E3218] text-[#F5F2EF]'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                <IconComp className="w-3.5 h-3.5" />
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`mx-auto rounded-2xl border border-[#29221D] bg-[#08090B] overflow-hidden transition-all ${
            previewDevice === 'mobile'
              ? 'max-w-[390px]'
              : previewDevice === 'tablet'
                ? 'max-w-[768px]'
                : 'w-full'
          }`}
        >
          <ApexCircuitExperience
            game={fallbackGame}
            similar={relatedPreview}
            config={draft}
            isPreview
            previewDevice={previewDevice}
          />
        </div>
      </SurfaceCard>
    </div>
  );
}
