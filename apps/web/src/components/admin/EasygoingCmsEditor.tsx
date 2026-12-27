'use client';

import {
  createDefaultHomepageEasygoingConfig,
  getDefaultEasygoingArtwork,
  type EasygoingGameItemConfig,
  type GameRegistryEntry,
  type HomepageEasygoingAdminState,
  type HomepageEasygoingConfig,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { HomepageEasygoingUpdateSchema } from '@playgrid/validation';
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
  Star,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { EasygoingPicksShowcase } from '@/components/EasygoingPicksShowcase';
import { apiFetch } from '@/lib/api-client';

type EasygoingTab = 'section' | 'games' | 'appearance' | 'history';
type UploadSlot = {
  slug: string;
  field: 'desktopArtwork' | 'mobileArtwork';
};

function stripMeta(cfg: HomepageEasygoingConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function EasygoingCmsEditor({
  token,
  catalogGames,
}: {
  token: string;
  catalogGames: GameRegistryEntry[];
}) {
  const queryClient = useQueryClient();

  const easygoingQuery = useQuery({
    queryKey: ['admin-cms-easygoing'],
    queryFn: () =>
      apiFetch<HomepageEasygoingAdminState>('/api/admin/cms/easygoing', { token }),
  });

  const [draft, setDraft] = useState<HomepageEasygoingConfig>(() =>
    createDefaultHomepageEasygoingConfig(catalogGames)
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<EasygoingTab>('section');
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
    if (easygoingQuery.data?.draft && !hydrated) {
      setDraft(easygoingQuery.data.draft);
      setHydrated(true);
    }
  }, [easygoingQuery.data, hydrated]);

  const publishedGames = useMemo(
    () => catalogGames.filter((g) => g.status === 'published'),
    [catalogGames]
  );

  const availableGamesToAdd = useMemo(() => {
    const existing = new Set(draft.items.map((i) => i.gameSlug));
    return publishedGames.filter((g) => !existing.has(g.slug));
  }, [publishedGames, draft.items]);

  const isDirtyVsDraft = useMemo(() => {
    if (!easygoingQuery.data?.draft) return false;
    return (
      JSON.stringify(stripMeta(draft)) !==
      JSON.stringify(stripMeta(easygoingQuery.data.draft))
    );
  }, [draft, easygoingQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = easygoingQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, easygoingQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = HomepageEasygoingUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first
        ? `${first.path.join('.')}: ${first.message}`
        : 'Invalid Easygoing Picks configuration';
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
      const res = await apiFetch<{ easygoing: HomepageEasygoingConfig }>(
        '/api/admin/cms/easygoing',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(stripMeta(draft)),
        }
      );
      setDraft(res.easygoing);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-easygoing'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Easygoing Picks draft saved.',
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
      const state = await apiFetch<HomepageEasygoingAdminState>(
        '/api/admin/cms/easygoing/publish',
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
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-easygoing'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Published! Easygoing Picks showcase is now live on homepage.',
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
      const res = await apiFetch<{ draft: HomepageEasygoingConfig }>(
        `/api/admin/cms/easygoing/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-easygoing'] });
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

  const updateItem = (slug: string, patch: Partial<EasygoingGameItemConfig>) => {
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

  const handleAddGame = () => {
    const chosen =
      availableGamesToAdd.find((g) => g.slug === addGameSlug) ?? availableGamesToAdd[0];
    if (!chosen) return;
    const art = getDefaultEasygoingArtwork(chosen.slug);
    const nextItem: EasygoingGameItemConfig = {
      gameSlug: chosen.slug,
      enabled: true,
      customTitle: '',
      customDescription: '',
      badgeLabel: '',
      desktopArtwork: art.desktopArtwork,
      mobileArtwork: art.mobileArtwork,
      imagePositionX: 50,
      imagePositionY: 50,
      altText: `${chosen.title} — ${chosen.primaryCategory.replace(/-/g, ' ')} 3D gameplay showcase`,
    };
    setDraft((d) => ({ ...d, items: [...d.items, nextItem] }));
    setAddGameSlug('');
  };

  const handleRemoveItem = (slug: string) => {
    if (draft.items.length <= 1) {
      setStatusBanner({
        tone: 'err',
        message: 'At least one game item must remain in Easygoing Picks.',
      });
      return;
    }
    setDraft((d) => {
      const nextItems = d.items.filter((i) => i.gameSlug !== slug);
      const nextFeatured =
        d.featuredGameSlug === slug
          ? nextItems.find((i) => i.enabled)?.gameSlug ?? nextItems[0].gameSlug
          : d.featuredGameSlug;
      return { ...d, featuredGameSlug: nextFeatured, items: nextItems };
    });
  };

  const resetItemToDefault = (slug: string) => {
    const def = getDefaultEasygoingArtwork(slug);
    const game = publishedGames.find((g) => g.slug === slug);
    updateItem(slug, {
      desktopArtwork: def.desktopArtwork,
      mobileArtwork: def.mobileArtwork,
      imagePositionX: 50,
      imagePositionY: 50,
      altText: game
        ? `${game.title} — ${game.primaryCategory.replace(/-/g, ' ')} 3D gameplay showcase`
        : `${slug} 3D gameplay showcase`,
    });
    setStatusBanner({
      tone: 'ok',
      message: `Reset ${slug} to gameplay-accurate default 3D artwork.`,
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
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-easygoing'] });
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

  const mediaAssets = easygoingQuery.data?.mediaLibrary ?? [];
  const revisions = easygoingQuery.data?.revisions ?? [];
  const enabledCount = draft.items.filter((i) => i.enabled).length;

  if (easygoingQuery.isLoading && !hydrated) {
    return (
      <SurfaceCard className="p-8 text-sm text-[#A49B93]">
        Loading Easygoing Picks CMS workspace...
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
              Easygoing Picks for a Short Break CMS
            </h2>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="emerald">Live & Synced</Badge>
            )}
            {isDirtyVsDraft && <Badge variant="default">Unsaved Edits</Badge>}
          </div>
          <p className="text-xs text-[#A49B93]">
            Configure featured + 4 secondary games, replace desktop/mobile 3D artwork, tune card geometry &amp; copper intensity, and preview across breakpoints.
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
            ['section', 'Section Settings'],
            ['games', `Games & Thumbnails (${enabledCount} active / ${draft.items.length})`],
            ['appearance', 'Appearance & Cards'],
            ['history', `Revisions (${revisions.length})`],
          ] as Array<[EasygoingTab, string]>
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

      {/* TAB 1: SECTION SETTINGS */}
      {activeTab === 'section' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Section Copy, Destination &amp; Layout Mode
              </h3>
              <p className="text-xs text-[#A49B93]">
                Control section visibility, editorial typography copy, Explore All CTA, spacing, and featured-plus-2×2 layout.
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
              Section Visible on Homepage
            </label>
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
                Explore All Label
              </label>
              <Input
                value={draft.exploreAllLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, exploreAllLabel: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Explore All Destination
              </label>
              <Input
                value={draft.exploreAllHref}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, exploreAllHref: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Section Spacing
              </label>
              <select
                value={draft.sectionSpacing}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    sectionSpacing: e.target.value as HomepageEasygoingConfig['sectionSpacing'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="compact">Compact</option>
                <option value="editorial">Editorial (Recommended)</option>
                <option value="spacious">Spacious</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Layout Configuration
              </label>
              <select
                value={draft.layoutMode}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    layoutMode: e.target.value as HomepageEasygoingConfig['layoutMode'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="editorial-split">Featured Left (52%) + 2×2 Right</option>
                <option value="featured-top">Featured Top + 4-Col Secondary</option>
              </select>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 2: GAMES & THUMBNAILS */}
      {activeTab === 'games' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div className="space-y-1">
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Featured + Secondary Games &amp; 3D Thumbnail Management
              </h3>
              <p className="text-xs text-[#A49B93]">
                The first 5 enabled games render (1 Featured + 4 Secondary 2×2). Replace desktop/mobile thumbnails, tune positioning, reorder, or add games from the catalog.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={draft.featuredGameSlug}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, featuredGameSlug: e.target.value }))
                }
                className="h-9 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
                aria-label="Featured Game"
              >
                {draft.items
                  .filter((i) => i.enabled)
                  .map((i) => {
                    const g = publishedGames.find((entry) => entry.slug === i.gameSlug);
                    return (
                      <option key={i.gameSlug} value={i.gameSlug}>
                        Featured: {g?.title ?? i.gameSlug}
                      </option>
                    );
                  })}
              </select>

              {availableGamesToAdd.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={addGameSlug || availableGamesToAdd[0]?.slug || ''}
                    onChange={(e) => setAddGameSlug(e.target.value)}
                    className="h-9 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
                  >
                    {availableGamesToAdd.map((g) => (
                      <option key={g.slug} value={g.slug}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                  <Button variant="secondary" size="sm" onClick={handleAddGame}>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {draft.items.map((item, idx) => {
              const game = publishedGames.find((g) => g.slug === item.gameSlug);
              const isFeatured = draft.featuredGameSlug === item.gameSlug;
              return (
                <div
                  key={item.gameSlug}
                  className={`rounded-xl bg-[#08090B] border p-4 space-y-4 ${
                    isFeatured ? 'border-[#A75A32]' : 'border-[#29221D]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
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
                      {game && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#A49B93] bg-[#141210] border border-[#29221D] px-2 py-0.5 rounded">
                          {game.primaryCategory.replace(/-/g, ' ')} · {game.gameType.toUpperCase()}
                        </span>
                      )}
                      {isFeatured && <Badge variant="amber">Featured Game</Badge>}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isFeatured && item.enabled && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({ ...d, featuredGameSlug: item.gameSlug }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#321509] border border-[#6E3218] text-[11px] font-bold text-[#F5F2EF] hover:border-[#A75A32] cursor-pointer inline-flex items-center gap-1"
                        >
                          <Star className="w-3 h-3 text-[#A75A32]" />
                          Set Featured
                        </button>
                      )}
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
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.gameSlug)}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#A75A32] cursor-pointer"
                        aria-label="Remove game"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
                      <div className="aspect-video rounded-lg overflow-hidden bg-[#08090B] border border-[#29221D]">
                        <img
                          src={item.desktopArtwork}
                          alt={`${item.gameSlug} desktop preview`}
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
                          Mobile Artwork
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
                      <div className="aspect-video rounded-lg overflow-hidden bg-[#08090B] border border-[#29221D]">
                        <img
                          src={item.mobileArtwork}
                          alt={`${item.gameSlug} mobile preview`}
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

                    {/* Metadata, Positioning & Alt Text */}
                    <div className="rounded-lg bg-[#141210] border border-[#29221D] p-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-[#A49B93] mb-1">
                            Title Override
                          </label>
                          <Input
                            value={item.customTitle}
                            placeholder={game?.title ?? 'Default title'}
                            onChange={(e) =>
                              updateItem(item.gameSlug, { customTitle: e.target.value })
                            }
                            className="text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[#A49B93] mb-1">
                            Badge Label
                          </label>
                          <Input
                            value={item.badgeLabel}
                            placeholder="e.g. Quick Pick"
                            onChange={(e) =>
                              updateItem(item.gameSlug, { badgeLabel: e.target.value })
                            }
                            className="text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#A49B93] mb-1">
                          Alt Text
                        </label>
                        <Input
                          value={item.altText}
                          onChange={(e) =>
                            updateItem(item.gameSlug, { altText: e.target.value })
                          }
                          className="text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[10px] font-bold text-[#A49B93] mb-1">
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
                          <label className="block text-[10px] font-bold text-[#A49B93] mb-1">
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
                </div>
              );
            })}
          </div>
        </SurfaceCard>
      )}

      {/* TAB 3: APPEARANCE CONTROLS */}
      {activeTab === 'appearance' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Card Proportions, Copper Borders, Shadows &amp; Hover Controls
              </h3>
              <p className="text-xs text-[#A49B93]">
                Adjust featured/secondary dimensions, grid spacing, image aspect ratio, border &amp; shadow intensity, and hover transitions.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F2EF] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enableHoverAnimation}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, enableHoverAnimation: e.target.checked }))
                }
                className="accent-[#A75A32]"
              />
              Enable Card Hover Zoom &amp; Lift
            </label>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Featured Card Size
              </label>
              <select
                value={draft.featuredSize}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    featuredSize: e.target.value as HomepageEasygoingConfig['featuredSize'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="standard">Standard</option>
                <option value="large">Large</option>
                <option value="cinematic">Cinematic</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Secondary Card Size
              </label>
              <select
                value={draft.secondarySize}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    secondarySize: e.target.value as HomepageEasygoingConfig['secondarySize'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="tall">Tall</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Grid Spacing
              </label>
              <select
                value={draft.gridSpacing}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    gridSpacing: e.target.value as HomepageEasygoingConfig['gridSpacing'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="tight">Tight</option>
                <option value="balanced">Balanced</option>
                <option value="airy">Airy</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Image Aspect Ratio
              </label>
              <select
                value={draft.imageAspectRatio}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    imageAspectRatio: e.target.value as HomepageEasygoingConfig['imageAspectRatio'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="16/9">16:9 Widescreen</option>
                <option value="16/10">16:10 Editorial</option>
                <option value="4/3">4:3 Compact</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Border Intensity
              </label>
              <select
                value={draft.borderIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    borderIntensity: e.target.value as HomepageEasygoingConfig['borderIntensity'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="subtle">Subtle</option>
                <option value="balanced">Balanced</option>
                <option value="bold">Bold</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Shadow Intensity
              </label>
              <select
                value={draft.shadowIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    shadowIntensity: e.target.value as HomepageEasygoingConfig['shadowIntensity'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="subtle">Subtle</option>
                <option value="balanced">Balanced</option>
                <option value="deep">Deep</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Copper Accent Intensity
              </label>
              <select
                value={draft.copperAccentIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    copperAccentIntensity: e.target.value as HomepageEasygoingConfig['copperAccentIntensity'],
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
              getDefaultEasygoingArtwork(mediaTargetSlot.slug).desktopArtwork,
              getDefaultEasygoingArtwork(mediaTargetSlot.slug).mobileArtwork,
              `/thumbnails/${mediaTargetSlot.slug}.webp`,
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
                  <div className="aspect-video rounded-lg overflow-hidden bg-[#141210]">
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

      {/* LIVE DESKTOP / TABLET / MOBILE PREVIEW */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#A75A32]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#F5F2EF]">
              Live Easygoing Picks Preview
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
              onClick={() => setPreviewDevice('tablet')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                previewDevice === 'tablet'
                  ? 'bg-[#6E3218] text-[#F5F2EF]'
                  : 'text-[#A49B93] hover:text-[#F5F2EF]'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
              Tablet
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
          className={`mx-auto rounded-2xl border border-[#29221D] bg-[#08090B] p-4 sm:p-6 overflow-hidden transition-all ${
            previewDevice === 'mobile'
              ? 'max-w-[390px]'
              : previewDevice === 'tablet'
                ? 'max-w-[768px]'
                : 'w-full'
          }`}
        >
          <EasygoingPicksShowcase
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
