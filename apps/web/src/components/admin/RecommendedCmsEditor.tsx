'use client';

import {
  createDefaultHomepageRecommendedConfig,
  getDefaultRecommendedArtwork,
  type GameRegistryEntry,
  type HomepageRecommendedAdminState,
  type HomepageRecommendedConfig,
  type RecommendedGameItemConfig,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { HomepageRecommendedUpdateSchema } from '@playgrid/validation';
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
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { RecommendedGamesStudio } from '@/components/recommendations/RecommendedGamesStudio';
import { apiFetch } from '@/lib/api-client';

type RecTab = 'section' | 'games' | 'history';
type UploadSlot = {
  slug: string;
  field: 'desktopArtwork' | 'mobileArtwork';
};

function stripMeta(cfg: HomepageRecommendedConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function RecommendedCmsEditor({
  token,
  catalogGames,
}: {
  token: string;
  catalogGames: GameRegistryEntry[];
}) {
  const queryClient = useQueryClient();

  const recQuery = useQuery({
    queryKey: ['admin-cms-recommended'],
    queryFn: () =>
      apiFetch<HomepageRecommendedAdminState>('/api/admin/cms/recommended', {
        token,
      }),
  });

  const [draft, setDraft] = useState<HomepageRecommendedConfig>(() =>
    createDefaultHomepageRecommendedConfig(catalogGames)
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<RecTab>('section');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [mediaTargetSlot, setMediaTargetSlot] = useState<UploadSlot | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (recQuery.data?.draft && !hydrated) {
      setDraft(recQuery.data.draft);
      setHydrated(true);
    }
  }, [recQuery.data, hydrated]);

  const publishedGames = useMemo(
    () => catalogGames.filter((g) => g.status === 'published'),
    [catalogGames]
  );

  const isDirtyVsDraft = useMemo(() => {
    if (!recQuery.data?.draft) return false;
    return (
      JSON.stringify(stripMeta(draft)) !==
      JSON.stringify(stripMeta(recQuery.data.draft))
    );
  }, [draft, recQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = recQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, recQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = HomepageRecommendedUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first
        ? `${first.path.join('.')}: ${first.message}`
        : 'Invalid Recommended Games configuration';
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
      const res = await apiFetch<{ recommended: HomepageRecommendedConfig }>(
        '/api/admin/cms/recommended',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(stripMeta(draft)),
        }
      );
      setDraft(res.recommended);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-recommended'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Recommended Games draft saved.',
      });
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
      const state = await apiFetch<HomepageRecommendedAdminState>(
        '/api/admin/cms/recommended/publish',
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
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-recommended'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Published! Recommended Games thumbnails are now live on homepage.',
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
      const res = await apiFetch<{ draft: HomepageRecommendedConfig }>(
        `/api/admin/cms/recommended/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-recommended'] });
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

  const updateItem = (slug: string, patch: Partial<RecommendedGameItemConfig>) => {
    setDraft((d) => ({
      ...d,
      items: d.items.map((item) =>
        item.gameSlug === slug ? { ...item, ...patch } : item
      ),
    }));
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.items.length) return;
    setDraft((d) => {
      const next = [...d.items];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...d, items: next };
    });
  };

  const resetItemToDefault = (slug: string) => {
    const def = getDefaultRecommendedArtwork(slug);
    updateItem(slug, {
      desktopArtwork: def.desktopArtwork,
      mobileArtwork: def.mobileArtwork,
      imagePositionX: 50,
      imagePositionY: 50,
    });
    setStatusBanner({
      tone: 'ok',
      message: `Reset ${slug} to default stylized 3D cover.`,
    });
  };

  const handleUploadImage = async (slot: UploadSlot, file: File) => {
    setBusyAction(`upload-${slot.slug}-${slot.field}`);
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
      updateItem(slot.slug, { [slot.field]: res.asset.url });
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-recommended'] });
      setStatusBanner({
        tone: 'ok',
        message: `Uploaded ${res.asset.filename} for ${slot.slug}.`,
      });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Image upload failed',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const mediaAssets = recQuery.data?.mediaLibrary ?? [];
  const revisions = recQuery.data?.revisions ?? [];

  if (recQuery.isLoading && !hydrated) {
    return (
      <SurfaceCard className="p-8 text-sm text-[#A49B93]">
        Loading Recommended Games CMS workspace...
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <SurfaceCard className="p-5 flex flex-wrap items-center justify-between gap-4 border-[#6E3218]/60">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-[#F5F2EF]">
              Recommended Games CMS
            </h2>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="emerald">Live & Synced</Badge>
            )}
            {isDirtyVsDraft && <Badge variant="default">Unsaved Edits</Badge>}
          </div>
          <p className="text-xs text-[#A49B93]">
            Replace featured and bottom stylized 3D game covers, set mobile/desktop framing, pin featured picks, and reorder cards.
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

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['section', 'Section & Featured'],
            ['games', `Game Covers (${draft.items.length})`],
            ['history', `Revisions (${revisions.length})`],
          ] as Array<[RecTab, string]>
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

      {/* TAB 1: SECTION & FEATURED */}
      {activeTab === 'section' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Section Copy & Featured Selection Behaviour
              </h3>
              <p className="text-xs text-[#A49B93]">
                Control visibility, dynamic vs curated ordering, pinned featured pick, and hover animations.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#F5F2EF]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isEnabled}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, isEnabled: e.target.checked }))
                  }
                  className="accent-[#A75A32]"
                />
                Section Visible
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableHoverZoom}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, enableHoverZoom: e.target.checked }))
                  }
                  className="accent-[#A75A32]"
                />
                Cover Hover Zoom
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableAnimations}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, enableAnimations: e.target.checked }))
                  }
                  className="accent-[#A75A32]"
                />
                Smooth Transitions
              </label>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Eyebrow Text
              </label>
              <Input
                value={draft.eyebrowText}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, eyebrowText: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Heading
              </label>
              <Input
                value={draft.heading}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, heading: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Description
              </label>
              <Input
                value={draft.description}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, description: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Recommendation Ordering Mode
              </label>
              <select
                value={draft.selectionMode}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    selectionMode: e.target.value as HomepageRecommendedConfig['selectionMode'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="dynamic">Dynamic Ranked (Uses Play Signals)</option>
                <option value="curated">Curated CMS Bottom Game Order</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Featured Highlight Mode
              </label>
              <select
                value={draft.featuredMode}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    featuredMode: e.target.value as HomepageRecommendedConfig['featuredMode'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="dynamic">Auto (Top Match First)</option>
                <option value="pinned">Pinned Featured Game</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Pinned Featured Game
              </label>
              <select
                value={draft.pinnedFeaturedSlug}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, pinnedFeaturedSlug: e.target.value }))
                }
                disabled={draft.featuredMode !== 'pinned'}
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF] disabled:opacity-45"
              >
                {publishedGames.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Copper Border Emphasis
              </label>
              <select
                value={draft.copperAccentIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    copperAccentIntensity: e.target.value as HomepageRecommendedConfig['copperAccentIntensity'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="subtle">Subtle (#6E3218)</option>
                <option value="balanced">Balanced</option>
                <option value="bold">Bold Copper Rim</option>
              </select>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 2: GAME COVERS & THUMBNAILS */}
      {activeTab === 'games' && (
        <SurfaceCard className="p-6 space-y-4">
          <div className="pb-3 border-b border-[#29221D]">
            <h3 className="font-bold text-[#F5F2EF] text-sm">
              Stylized 3D Covers, Mobile Crops & Bottom Order
            </h3>
            <p className="text-xs text-[#A49B93]">
              Replace any game&apos;s featured/bottom artwork, pick from the Media Library, adjust focal positioning, reorder, or reset to its default stylized 3D cover.
            </p>
          </div>

          <div className="space-y-4">
            {draft.items.map((item, idx) => {
              const game = publishedGames.find((g) => g.slug === item.gameSlug);
              return (
                <div
                  key={item.gameSlug}
                  className="rounded-xl bg-[#08090B] border border-[#29221D] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#F5F2EF] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) =>
                            updateItem(item.gameSlug, { enabled: e.target.checked })
                          }
                          className="accent-[#A75A32]"
                        />
                        <span>
                          #{idx + 1} · {game?.title ?? item.gameSlug}
                        </span>
                      </label>
                      {draft.pinnedFeaturedSlug === item.gameSlug &&
                        draft.featuredMode === 'pinned' && (
                          <Badge variant="amber">Pinned Featured</Badge>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => resetItemToDefault(item.gameSlug)}
                        className="px-2.5 py-1 rounded-lg bg-[#141210] border border-[#29221D] text-[11px] font-bold text-[#A49B93] hover:text-[#A75A32] cursor-pointer inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset Default
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-40 cursor-pointer"
                        aria-label="Move game up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === draft.items.length - 1}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-40 cursor-pointer"
                        aria-label="Move game down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Desktop Artwork */}
                    <div className="rounded-lg bg-[#141210] border border-[#29221D] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#F5F2EF]">
                          Desktop 3D Artwork
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMediaTargetSlot({ slug: item.gameSlug, field: 'desktopArtwork' })
                          }
                          className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <ImageIcon className="w-3 h-3" />
                          Library
                        </button>
                      </div>
                      <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#08090B] border border-[#29221D]">
                        <img
                          src={item.desktopArtwork}
                          alt={`${item.gameSlug} desktop`}
                          style={{
                            objectPosition: `${item.imagePositionX}% ${item.imagePositionY}%`,
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <Input
                        value={item.desktopArtwork}
                        onChange={(e) =>
                          updateItem(item.gameSlug, { desktopArtwork: e.target.value })
                        }
                        className="text-xs"
                      />
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#A75A32]" />
                        <span>Upload Desktop Image</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleUploadImage({ slug: item.gameSlug, field: 'desktopArtwork' }, f);
                          }}
                        />
                      </label>
                    </div>

                    {/* Mobile Artwork */}
                    <div className="rounded-lg bg-[#141210] border border-[#29221D] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#F5F2EF]">
                          Mobile Crop Artwork
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMediaTargetSlot({ slug: item.gameSlug, field: 'mobileArtwork' })
                          }
                          className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <ImageIcon className="w-3 h-3" />
                          Library
                        </button>
                      </div>
                      <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#08090B] border border-[#29221D]">
                        <img
                          src={item.mobileArtwork}
                          alt={`${item.gameSlug} mobile`}
                          style={{
                            objectPosition: `${item.imagePositionX}% ${item.imagePositionY}%`,
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <Input
                        value={item.mobileArtwork}
                        onChange={(e) =>
                          updateItem(item.gameSlug, { mobileArtwork: e.target.value })
                        }
                        className="text-xs"
                      />
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#A75A32]" />
                        <span>Upload Mobile Image</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleUploadImage({ slug: item.gameSlug, field: 'mobileArtwork' }, f);
                          }}
                        />
                      </label>
                    </div>

                    {/* Positioning & Custom Label */}
                    <div className="rounded-lg bg-[#141210] border border-[#29221D] p-3 space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                          Badge Label Override (Optional)
                        </label>
                        <Input
                          value={item.customLabel}
                          placeholder="e.g. Featured Pick"
                          onChange={(e) =>
                            updateItem(item.gameSlug, { customLabel: e.target.value })
                          }
                          className="text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                          Focal X ({item.imagePositionX}%)
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={item.imagePositionX}
                          onChange={(e) =>
                            updateItem(item.gameSlug, { imagePositionX: Number(e.target.value) })
                          }
                          className="w-full accent-[#A75A32]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                          Focal Y ({item.imagePositionY}%)
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={item.imagePositionY}
                          onChange={(e) =>
                            updateItem(item.gameSlug, { imagePositionY: Number(e.target.value) })
                          }
                          className="w-full accent-[#A75A32]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceCard>
      )}

      {/* TAB 3: REVISIONS */}
      {activeTab === 'history' && (
        <SurfaceCard className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#A75A32]" />
            <h3 className="font-bold text-[#F5F2EF] text-sm">
              Published Revision History
            </h3>
          </div>
          {revisions.length === 0 ? (
            <p className="text-xs text-[#A49B93]">
              No previous revisions yet. Publishing changes creates restore points.
            </p>
          ) : (
            <div className="space-y-2.5">
              {revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#08090B] border border-[#29221D]"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#F5F2EF]">
                      {rev.config.heading}{' '}
                      <span className="text-[#A75A32]">({rev.savedBy})</span>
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

      {/* MEDIA LIBRARY PICKER */}
      {mediaTargetSlot !== null && (
        <SurfaceCard className="p-5 space-y-3 border-[#A75A32]/60">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#A75A32]">
              Select Artwork From Media Library ({mediaTargetSlot.slug})
            </span>
            <button
              type="button"
              onClick={() => setMediaTargetSlot(null)}
              className="text-xs font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {[
              `/recommended/${mediaTargetSlot.slug}.webp`,
              `/recommended/${mediaTargetSlot.slug}-mobile.webp`,
              ...mediaAssets.map((a) => a.url),
            ]
              .filter((v, i, arr) => arr.indexOf(v) === i)
              .map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => {
                    updateItem(mediaTargetSlot.slug, {
                      [mediaTargetSlot.field]: url,
                    });
                    setMediaTargetSlot(null);
                  }}
                  className="p-2 rounded-xl bg-[#08090B] border border-[#29221D] hover:border-[#A75A32] cursor-pointer space-y-1.5 text-left"
                >
                  <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#141210]">
                    <img
                      src={url}
                      alt={url}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-[10px] text-[#A49B93] truncate">{url}</div>
                </button>
              ))}
          </div>
        </SurfaceCard>
      )}

      {/* LIVE DESKTOP / MOBILE PREVIEW */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#A75A32]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#F5F2EF]">
              Live Recommended Games Preview
            </span>
          </div>
          <div className="inline-flex rounded-xl bg-[#08090B] p-1 border border-[#29221D]">
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                previewDevice === 'desktop'
                  ? 'bg-[#6E3218] text-[#F5F2EF]'
                  : 'text-[#A49B93] hover:text-[#F5F2EF]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                previewDevice === 'mobile'
                  ? 'bg-[#6E3218] text-[#F5F2EF]'
                  : 'text-[#A49B93] hover:text-[#F5F2EF]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Mobile
            </button>
          </div>
        </div>

        <div
          className={`mx-auto rounded-2xl border border-[#29221D] overflow-hidden transition-all ${
            previewDevice === 'mobile' ? 'max-w-[400px]' : 'w-full'
          }`}
        >
          <RecommendedGamesStudio
            games={publishedGames}
            config={draft}
            isPreview
            previewDevice={previewDevice}
          />
        </div>
      </SurfaceCard>
    </div>
  );
}
