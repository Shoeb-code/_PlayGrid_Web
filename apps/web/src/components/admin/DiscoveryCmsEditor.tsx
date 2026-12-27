'use client';

import {
  createDefaultHomepageDiscoveryConfig,
  type DiscoveryPortalItemConfig,
  type GameRegistryEntry,
  type HomepageDiscoveryAdminState,
  type HomepageDiscoveryConfig,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { HomepageDiscoveryUpdateSchema } from '@playgrid/validation';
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
import { DiscoveryUniverse } from '@/components/discovery/DiscoveryUniverse';
import { apiFetch } from '@/lib/api-client';

type DiscTab = 'section' | 'portals' | 'environment' | 'history';
type UploadSlot =
  | 'desktopPlatformAsset'
  | 'mobilePlatformAsset'
  | { portalSlug: string; field: 'portalArtwork' | 'mobilePortalArtwork' };

function stripMeta(cfg: HomepageDiscoveryConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function DiscoveryCmsEditor({
  token,
  catalogGames,
}: {
  token: string;
  catalogGames: GameRegistryEntry[];
}) {
  const queryClient = useQueryClient();

  const discQuery = useQuery({
    queryKey: ['admin-cms-discovery'],
    queryFn: () =>
      apiFetch<HomepageDiscoveryAdminState>('/api/admin/cms/discovery', { token }),
  });

  const [draft, setDraft] = useState<HomepageDiscoveryConfig>(() =>
    createDefaultHomepageDiscoveryConfig(catalogGames)
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<DiscTab>('section');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [mediaTargetSlot, setMediaTargetSlot] = useState<UploadSlot | null>(null);
  const [addGameSlug, setAddGameSlug] = useState('');
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (discQuery.data?.draft && !hydrated) {
      setDraft(discQuery.data.draft);
      setHydrated(true);
    }
  }, [discQuery.data, hydrated]);

  const publishedGames = useMemo(
    () => catalogGames.filter((g) => g.status === 'published'),
    [catalogGames]
  );

  const availableToAdd = useMemo(
    () => publishedGames.filter((g) => !draft.portals.some((p) => p.gameSlug === g.slug)),
    [publishedGames, draft.portals]
  );

  useEffect(() => {
    if (availableToAdd.length > 0 && !availableToAdd.some((g) => g.slug === addGameSlug)) {
      setAddGameSlug(availableToAdd[0].slug);
    }
  }, [availableToAdd, addGameSlug]);

  const isDirtyVsDraft = useMemo(() => {
    if (!discQuery.data?.draft) return false;
    return (
      JSON.stringify(stripMeta(draft)) !==
      JSON.stringify(stripMeta(discQuery.data.draft))
    );
  }, [draft, discQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = discQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, discQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = HomepageDiscoveryUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first
        ? `${first.path.join('.')}: ${first.message}`
        : 'Invalid Discovery configuration';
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
      const res = await apiFetch<{ discovery: HomepageDiscoveryConfig }>(
        '/api/admin/cms/discovery',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(stripMeta(draft)),
        }
      );
      setDraft(res.discovery);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-discovery'] });
      setStatusBanner({ tone: 'ok', message: 'Discovery draft saved cleanly.' });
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
      const state = await apiFetch<HomepageDiscoveryAdminState>(
        '/api/admin/cms/discovery/publish',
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
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-discovery'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Published! Discover Something New 3D universe is now live.',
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
      const res = await apiFetch<{ draft: HomepageDiscoveryConfig }>(
        `/api/admin/cms/discovery/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-discovery'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Restored revision into draft. Click Publish Live to go live.',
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

  const applyAssetToSlot = (slot: UploadSlot, url: string) => {
    if (typeof slot === 'string') {
      setDraft((d) => ({ ...d, [slot]: url }));
      return;
    }
    updatePortal(slot.portalSlug, { [slot.field]: url });
  };

  const handleUploadImage = async (slot: UploadSlot, file: File) => {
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
        reader.onerror = () => reject(new Error('Failed to read file.'));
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
      applyAssetToSlot(slot, res.asset.url);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-discovery'] });
      setStatusBanner({ tone: 'ok', message: `Uploaded ${res.asset.filename}.` });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Image upload failed',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const updatePortal = (slug: string, patch: Partial<DiscoveryPortalItemConfig>) => {
    setDraft((d) => ({
      ...d,
      portals: d.portals.map((p) => (p.gameSlug === slug ? { ...p, ...patch } : p)),
    }));
  };

  const movePortal = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.portals.length) return;
    setDraft((d) => {
      const next = [...d.portals];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...d, portals: next };
    });
  };

  const addPortal = () => {
    if (!addGameSlug) return;
    const newItem: DiscoveryPortalItemConfig = {
      gameSlug: addGameSlug,
      enabled: true,
      surpriseEligible: true,
      isRecentlyAdded: true,
      customBadge: '',
      customTitle: '',
      customDescription: '',
      customCategory: '',
      ctaLabel: 'Play Now',
      detailsHref: `/games/${addGameSlug}`,
      portalArtwork: `/recommended/${addGameSlug}.webp`,
      mobilePortalArtwork: `/recommended/${addGameSlug}-mobile.webp`,
    };
    setDraft((d) => ({ ...d, portals: [...d.portals, newItem].slice(0, 20) }));
  };

  const removePortal = (slug: string) => {
    if (draft.portals.length <= 1) return;
    setDraft((d) => ({
      ...d,
      portals: d.portals.filter((p) => p.gameSlug !== slug),
    }));
  };

  const mediaAssets = discQuery.data?.mediaLibrary ?? [];
  const revisions = discQuery.data?.revisions ?? [];

  if (discQuery.isLoading && !hydrated) {
    return (
      <SurfaceCard className="p-8 text-sm text-[#A49B93]">
        Loading Discover Something New CMS workspace...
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
              Discover Something New CMS
            </h2>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="emerald">Live & Synced</Badge>
            )}
            {isDirtyVsDraft && <Badge variant="default">Unsaved Edits</Badge>}
          </div>
          <p className="text-xs text-[#A49B93]">
            Configure dark bronze floating island environment, portal games & artwork, Surprise Me pool, and live Desktop/Tablet/Mobile preview.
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
            ['section', 'Section & Actions'],
            ['portals', `Game Portals (${draft.portals.length})`],
            ['environment', '3D Island & Lighting'],
            ['history', `Revisions (${revisions.length})`],
          ] as Array<[DiscTab, string]>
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

      {/* TAB 1: SECTION & ACTIONS */}
      {activeTab === 'section' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Section Copy & Header Controls
              </h3>
              <p className="text-xs text-[#A49B93]">
                Control visibility, eyebrow, heading, Surprise Me label, All Games label, and default featured portal.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F2EF] cursor-pointer">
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
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Eyebrow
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
                Default Featured Portal
              </label>
              <select
                value={draft.defaultFeaturedSlug}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, defaultFeaturedSlug: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                {draft.portals.map((p) => (
                  <option key={p.gameSlug} value={p.gameSlug}>
                    {p.gameSlug}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2 lg:col-span-1">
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
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Surprise Me Label
              </label>
              <Input
                value={draft.surpriseMeLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, surpriseMeLabel: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                All Games Label
              </label>
              <Input
                value={draft.allGamesLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, allGamesLabel: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                All Games Destination
              </label>
              <Input
                value={draft.allGamesHref}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, allGamesHref: e.target.value }))
                }
              />
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 2: PORTALS & GAME PREVIEWS */}
      {activeTab === 'portals' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Portals, Order, Surprise Me & Preview Overrides
              </h3>
              <p className="text-xs text-[#A49B93]">
                Enable/disable portals, reorder, upload desktop/mobile 3D art, configure preview overrides, and mark Recently Added.
              </p>
            </div>
            {availableToAdd.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  value={addGameSlug}
                  onChange={(e) => setAddGameSlug(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
                >
                  {availableToAdd.map((g) => (
                    <option key={g.slug} value={g.slug}>
                      {g.title}
                    </option>
                  ))}
                </select>
                <Button variant="secondary" size="sm" onClick={addPortal}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Portal</span>
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-4">
            {draft.portals.map((p, idx) => {
              const game = publishedGames.find((g) => g.slug === p.gameSlug);
              return (
                <div
                  key={p.gameSlug}
                  className="rounded-xl bg-[#08090B] border border-[#29221D] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[#F5F2EF]">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={p.enabled}
                          onChange={(e) =>
                            updatePortal(p.gameSlug, { enabled: e.target.checked })
                          }
                          className="accent-[#A75A32]"
                        />
                        <span>#{idx + 1} · {game?.title ?? p.gameSlug}</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[#A49B93] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={p.surpriseEligible}
                          onChange={(e) =>
                            updatePortal(p.gameSlug, { surpriseEligible: e.target.checked })
                          }
                          className="accent-[#A75A32]"
                        />
                        Surprise Me Eligible
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[#A49B93] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={p.isRecentlyAdded}
                          onChange={(e) =>
                            updatePortal(p.gameSlug, { isRecentlyAdded: e.target.checked })
                          }
                          className="accent-[#A75A32]"
                        />
                        Recently Added
                      </label>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => movePortal(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-40 cursor-pointer"
                        aria-label="Move portal up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePortal(idx, 1)}
                        disabled={idx === draft.portals.length - 1}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-40 cursor-pointer"
                        aria-label="Move portal down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePortal(p.gameSlug)}
                        disabled={draft.portals.length <= 1}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#A75A32] disabled:opacity-40 cursor-pointer"
                        aria-label="Remove portal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                        Preview Title Override
                      </label>
                      <Input
                        placeholder={game?.title ?? p.gameSlug}
                        value={p.customTitle}
                        onChange={(e) =>
                          updatePortal(p.gameSlug, { customTitle: e.target.value })
                        }
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                        Badge Override
                      </label>
                      <Input
                        placeholder="Auto / Recently Added"
                        value={p.customBadge}
                        onChange={(e) =>
                          updatePortal(p.gameSlug, { customBadge: e.target.value })
                        }
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                        CTA Label
                      </label>
                      <Input
                        value={p.ctaLabel}
                        onChange={(e) =>
                          updatePortal(p.gameSlug, { ctaLabel: e.target.value })
                        }
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                        Details Destination
                      </label>
                      <Input
                        value={p.detailsHref}
                        onChange={(e) =>
                          updatePortal(p.gameSlug, { detailsHref: e.target.value })
                        }
                        className="text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                        Description Override
                      </label>
                      <Input
                        placeholder={game?.shortDescription ?? ''}
                        value={p.customDescription}
                        onChange={(e) =>
                          updatePortal(p.gameSlug, { customDescription: e.target.value })
                        }
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#A49B93]">
                          Desktop Portal Artwork
                        </label>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setMediaTargetSlot({
                                portalSlug: p.gameSlug,
                                field: 'portalArtwork',
                              })
                            }
                            className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer"
                          >
                            Library
                          </button>
                          <label className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer">
                            <Upload className="w-3 h-3 text-[#A75A32]" />
                            <span>Upload</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  void handleUploadImage(
                                    { portalSlug: p.gameSlug, field: 'portalArtwork' },
                                    f
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      <Input
                        value={p.portalArtwork}
                        onChange={(e) =>
                          updatePortal(p.gameSlug, { portalArtwork: e.target.value })
                        }
                        className="text-xs"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceCard>
      )}

      {/* TAB 3: 3D ISLAND & LIGHTING */}
      {activeTab === 'environment' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Floating Island Environment, Lighting & Portal Ring Sizing
              </h3>
              <p className="text-xs text-[#A49B93]">
                Customize dark island assets, platform height/position, portal spacing, ambient lighting, and shadow intensity.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F2EF] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enableAnimations}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, enableAnimations: e.target.checked }))
                }
                className="accent-[#A75A32]"
              />
              Enable Idle Portal Float
            </label>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {(
              [
                ['desktopPlatformAsset', 'Desktop Floating Island Asset'],
                ['mobilePlatformAsset', 'Mobile Floating Island Asset'],
              ] as Array<['desktopPlatformAsset' | 'mobilePlatformAsset', string]>
            ).map(([slot, label]) => (
              <div
                key={slot}
                className="rounded-xl bg-[#08090B] border border-[#29221D] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F5F2EF]">{label}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setMediaTargetSlot(mediaTargetSlot === slot ? null : slot)
                    }
                    className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <ImageIcon className="w-3 h-3" />
                    Library
                  </button>
                </div>
                <div className="h-24 rounded-lg bg-[#141210] border border-[#29221D] flex items-center justify-center p-2">
                  <img src={draft[slot]} alt={label} className="max-h-full w-auto object-contain" />
                </div>
                <Input
                  value={draft[slot]}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, [slot]: e.target.value }))
                  }
                  className="text-xs"
                />
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#A75A32]" />
                  <span>Upload Island Artwork</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImage(slot, f);
                    }}
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Platform Size
              </label>
              <select
                value={draft.platformSize}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    platformSize: e.target.value as HomepageDiscoveryConfig['platformSize'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="expansive">Expansive</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Portal Ring Size
              </label>
              <select
                value={draft.portalSize}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    portalSize: e.target.value as HomepageDiscoveryConfig['portalSize'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="sm">Small</option>
                <option value="md">Medium</option>
                <option value="lg">Large</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Portal Spacing
              </label>
              <select
                value={draft.portalSpacing}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    portalSpacing: e.target.value as HomepageDiscoveryConfig['portalSpacing'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="compact">Compact</option>
                <option value="balanced">Balanced</option>
                <option value="airy">Airy</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Platform Vertical Offset ({draft.platformPositionY}px)
              </label>
              <input
                type="range"
                min={-40}
                max={40}
                value={draft.platformPositionY}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    platformPositionY: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#A75A32]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Copper Lighting Intensity
              </label>
              <select
                value={draft.lightingIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    lightingIntensity: e.target.value as HomepageDiscoveryConfig['lightingIntensity'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="subtle">Subtle</option>
                <option value="balanced">Balanced</option>
                <option value="dramatic">Dramatic Copper Glow</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Island Contact Shadow
              </label>
              <select
                value={draft.shadowIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    shadowIntensity: e.target.value as HomepageDiscoveryConfig['shadowIntensity'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="subtle">Subtle</option>
                <option value="balanced">Balanced</option>
                <option value="deep">Deep Abyss Shadow</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Animation Intensity
              </label>
              <select
                value={draft.animationIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    animationIntensity: e.target.value as HomepageDiscoveryConfig['animationIntensity'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="minimal">Minimal</option>
                <option value="calm">Calm</option>
                <option value="lively">Lively</option>
              </select>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 4: REVISIONS */}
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
              No previous revisions yet. Publishing creates restore points.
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
              Select Asset From Media Library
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
              '/discovery/discovery-island-desktop.webp',
              '/discovery/discovery-island-mobile.webp',
              '/recommended/snake-evolution-3d.webp',
              '/recommended/water-sort-3d.webp',
              '/recommended/tower-master-3d.webp',
              '/recommended/marble-rush-3d.webp',
              '/recommended/mathbot-rush-3d.webp',
              '/recommended/apex-circuit-3d.webp',
              '/recommended/robot-balance-3d.webp',
              ...mediaAssets.map((a) => a.url),
            ]
              .filter((v, i, arr) => arr.indexOf(v) === i)
              .map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => {
                    applyAssetToSlot(mediaTargetSlot, url);
                    setMediaTargetSlot(null);
                  }}
                  className="p-2 rounded-xl bg-[#08090B] border border-[#29221D] hover:border-[#A75A32] cursor-pointer space-y-1.5 text-left"
                >
                  <div className="h-14 flex items-center justify-center">
                    <img src={url} alt={url} className="max-h-full w-auto object-contain" />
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
              Live 3D Discovery Universe Preview
            </span>
          </div>
          <div className="inline-flex rounded-xl bg-[#08090B] p-1 border border-[#29221D]">
            {(
              [
                ['desktop', 'Desktop', Monitor],
                ['tablet', 'Tablet', Tablet],
                ['mobile', 'Mobile', Smartphone],
              ] as Array<['desktop' | 'tablet' | 'mobile', string, React.ElementType]>
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreviewDevice(mode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  previewDevice === mode
                    ? 'bg-[#6E3218] text-[#F5F2EF]'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`mx-auto rounded-2xl border border-[#29221D] overflow-hidden transition-all ${
            previewDevice === 'mobile'
              ? 'max-w-[390px]'
              : previewDevice === 'tablet'
                ? 'max-w-[780px]'
                : 'w-full'
          }`}
        >
          <DiscoveryUniverse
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
