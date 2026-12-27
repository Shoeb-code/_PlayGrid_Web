'use client';

import {
  createDefaultHomepagePopularConfig,
  type GameRegistryEntry,
  type HomepagePopularAdminState,
  type HomepagePopularConfig,
  type PopularRightNowGameItem,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { HomepagePopularUpdateSchema } from '@playgrid/validation';
import { Badge, Button, Input, SurfaceCard } from '@playgrid/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  GripVertical,
  History,
  Image as ImageIcon,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { PopularRightNow } from '@/components/PopularRightNow';
import { apiFetch } from '@/lib/api-client';

type PopularTab = 'section' | 'games' | 'appearance' | 'history';

function stripMeta(cfg: HomepagePopularConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function PopularCmsEditor({
  token,
  catalogGames,
}: {
  token: string;
  catalogGames: GameRegistryEntry[];
}) {
  const queryClient = useQueryClient();

  const popularQuery = useQuery({
    queryKey: ['admin-cms-popular'],
    queryFn: () => apiFetch<HomepagePopularAdminState>('/api/admin/cms/popular', { token }),
  });

  const [draft, setDraft] = useState<HomepagePopularConfig>(() =>
    createDefaultHomepagePopularConfig(catalogGames)
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<PopularTab>('section');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [selectedItemIdx, setSelectedItemIdx] = useState<number>(0);
  const [mediaTargetSlot, setMediaTargetSlot] = useState<'desktop' | 'mobile' | null>(null);
  const [addGameId, setAddGameId] = useState<string>('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ tone: 'ok' | 'err'; message: string } | null>(null);

  useEffect(() => {
    if (popularQuery.data?.draft && !hydrated) {
      setDraft(popularQuery.data.draft);
      setHydrated(true);
    }
  }, [popularQuery.data, hydrated]);

  const gameLookup = useMemo(() => {
    const map = new Map<string, GameRegistryEntry>();
    for (const g of catalogGames) {
      map.set(g.id, g);
      map.set(g.slug, g);
    }
    return map;
  }, [catalogGames]);

  const availableGamesToAdd = useMemo(() => {
    const usedIds = new Set(draft.items.map((i) => i.gameId));
    return catalogGames.filter((g) => g.status === 'published' && !usedIds.has(g.id));
  }, [catalogGames, draft.items]);

  const validationWarnings = useMemo(() => {
    const issues: string[] = [];
    if (draft.items.length === 0) {
      issues.push('At least one game should be added to Popular Right Now.');
    }
    for (const item of draft.items) {
      const g = gameLookup.get(item.gameId) ?? gameLookup.get(item.gameSlug);
      if (!g) {
        issues.push(`Game "${item.gameSlug}" no longer exists in catalog.`);
        continue;
      }
      if (g.status !== 'published') {
        issues.push(`"${g.title}" is currently ${g.status} and will not appear publicly.`);
      }
      const thumb = item.customThumbnailDesktop.trim() || g.thumbnail;
      if (!thumb) {
        issues.push(`"${g.title}" is missing a desktop thumbnail.`);
      }
    }
    return issues;
  }, [draft.items, gameLookup]);

  const isDirtyVsDraft = useMemo(() => {
    if (!popularQuery.data?.draft) return false;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(popularQuery.data.draft));
  }, [draft, popularQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = popularQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, popularQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = HomepagePopularUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first ? `${first.path.join('.')}: ${first.message}` : 'Invalid Popular Right Now configuration';
    }
    const invalidRef = draft.items.find(
      (i) => i.enabled && !gameLookup.has(i.gameId) && !gameLookup.has(i.gameSlug)
    );
    if (invalidRef) {
      return `Invalid enabled game reference: ${invalidRef.gameSlug}`;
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
      const res = await apiFetch<{ popular: HomepagePopularConfig }>('/api/admin/cms/popular', {
        method: 'PUT',
        token,
        body: JSON.stringify(stripMeta(draft)),
      });
      setDraft(res.popular);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-popular'] });
      setStatusBanner({ tone: 'ok', message: 'Popular Right Now draft saved.' });
    } catch (e) {
      setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Save failed' });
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
      const res = await apiFetch<HomepagePopularAdminState>('/api/admin/cms/popular/publish', {
        method: 'POST',
        token,
        body: JSON.stringify({
          config: stripMeta(draft),
          note: publishNote.trim() || undefined,
        }),
      });
      setDraft(res.draft);
      setPublishNote('');
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-popular'] });
      setStatusBanner({ tone: 'ok', message: 'Popular Right Now published live to homepage.' });
    } catch (e) {
      setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Publish failed' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreRevision = async (revisionId: string) => {
    setStatusBanner(null);
    try {
      const res = await apiFetch<{ draft: HomepagePopularConfig }>(
        `/api/admin/cms/popular/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-popular'] });
      setStatusBanner({ tone: 'ok', message: 'Revision restored to draft. Preview and click Publish Live.' });
    } catch (e) {
      setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Restore failed' });
    }
  };

  const handleAddGame = () => {
    const chosen = availableGamesToAdd.find((g) => g.id === addGameId) ?? availableGamesToAdd[0];
    if (!chosen) return;
    const nextItem: PopularRightNowGameItem = {
      gameId: chosen.id,
      gameSlug: chosen.slug,
      enabled: true,
      isFeatured: draft.items.length === 0,
      badgeLabel: chosen.trending ? 'TRENDING' : '',
      customThumbnailDesktop: '',
      customThumbnailMobile: '',
      focalX: 50,
      focalY: 45,
      altText: `${chosen.title} — ${chosen.primaryCategory.replace('-', ' ')} key art`,
    };
    setDraft((prev) => ({ ...prev, items: [...prev.items, nextItem] }));
    setSelectedItemIdx(draft.items.length);
    setAddGameId('');
  };

  const handleRemoveItem = (idx: number) => {
    setDraft((prev) => {
      const next = prev.items.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some((i) => i.isFeatured)) {
        next[0] = { ...next[0], isFeatured: true };
      }
      return { ...prev, items: next };
    });
    setSelectedItemIdx((prev) => Math.max(0, Math.min(prev, draft.items.length - 2)));
  };

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= draft.items.length || fromIdx === toIdx) return;
    setDraft((prev) => {
      const next = [...prev.items];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, items: next };
    });
    setSelectedItemIdx(toIdx);
  };

  const setFeaturedItem = (idx: number) => {
    setDraft((prev) => {
      const chosen = prev.items[idx];
      if (!chosen) return prev;
      const remaining = prev.items.filter((_, i) => i !== idx).map((item) => ({
        ...item,
        isFeatured: false,
      }));
      const promoted: PopularRightNowGameItem = {
        ...chosen,
        isFeatured: true,
        enabled: true,
        badgeLabel: chosen.badgeLabel || 'FEATURED',
      };
      return { ...prev, items: [promoted, ...remaining] };
    });
    setSelectedItemIdx(0);
  };

  const updateItem = (idx: number, patch: Partial<PopularRightNowGameItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const handleUploadThumbnail = (file: File | undefined, idx: number, slot: 'desktop' | 'mobile') => {
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
      setStatusBanner({ tone: 'err', message: 'Unsupported image format. Use PNG, JPEG, WebP, AVIF, or SVG.' });
      return;
    }
    if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
      setStatusBanner({ tone: 'err', message: 'Thumbnail must be 8 MB or smaller.' });
      return;
    }
    setBusyAction(`upload-${slot}-${idx}`);
    setStatusBanner(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = String(reader.result ?? '');
        const base64Data = result.split(',')[1] ?? '';
        const res = await apiFetch<{ asset: UploadedMediaAsset }>('/api/admin/uploads/hero-image', {
          method: 'POST',
          token,
          body: JSON.stringify({
            filename: file.name.replace(/[^a-zA-Z0-9._-]/g, '_'),
            mimeType: file.type,
            base64Data,
          }),
        });
        updateItem(
          idx,
          slot === 'desktop'
            ? { customThumbnailDesktop: res.asset.url }
            : { customThumbnailMobile: res.asset.url }
        );
        await queryClient.invalidateQueries({ queryKey: ['admin-cms-popular'] });
        setStatusBanner({ tone: 'ok', message: `Uploaded ${file.name} for ${slot} thumbnail.` });
      } catch (e) {
        setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Upload failed' });
      } finally {
        setBusyAction(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const mediaLibrary = popularQuery.data?.mediaLibrary ?? [];
  const revisions = popularQuery.data?.revisions ?? [];
  const selectedItem = draft.items[selectedItemIdx] ?? draft.items[0];
  const selectedGameMeta = selectedItem
    ? gameLookup.get(selectedItem.gameId) ?? gameLookup.get(selectedItem.gameSlug)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header Bar & Publish Controls */}
      <SurfaceCard className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-[#A49B93]">
            Website Management → Homepage → Popular Right Now
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-black text-[#F5F2EF]">Popular Right Now CMS</h2>
            <Badge variant={draft.isEnabled ? 'accent' : 'rose'}>
              {draft.isEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="default">Live &amp; Synced</Badge>
            )}
          </div>
          {popularQuery.data?.published?.publishedAt && (
            <p className="text-xs text-[#A49B93]">
              Last published: {new Date(popularQuery.data.published.publishedAt).toLocaleString()}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDirtyVsDraft && popularQuery.data?.draft && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDraft(popularQuery.data!.draft);
                setStatusBanner(null);
              }}
            >
              <RotateCcw className="w-4 h-4" />
              Discard Edits
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={busyAction !== null}
            onClick={() => void handleSaveDraft()}
          >
            <Save className="w-4 h-4" />
            {busyAction === 'save' ? 'Saving...' : 'Save Draft'}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={busyAction !== null}
            onClick={() => void handlePublish()}
          >
            <Send className="w-4 h-4" />
            {busyAction === 'publish' ? 'Publishing...' : 'Publish Live'}
          </Button>
        </div>
      </SurfaceCard>

      {statusBanner && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-sm font-semibold flex items-center gap-2 ${
            statusBanner.tone === 'ok'
              ? 'bg-[#321509]/80 border-[#6E3218] text-[#F5F2EF]'
              : 'bg-[#1F1410] border-[#51230F] text-[#E6D5C9]'
          }`}
        >
          {statusBanner.tone === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0 text-[#A75A32]" />}
          <span>{statusBanner.message}</span>
        </div>
      )}

      {validationWarnings.length > 0 && (
        <div className="px-4 py-3 rounded-xl border border-[#8B4525] bg-[#321509]/50 text-xs text-[#F5F2EF] space-y-1">
          <div className="font-extrabold uppercase tracking-wider text-[#A75A32] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> Validation Warnings
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[#A49B93]">
            {validationWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Split Workspace: Configuration & Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <SurfaceCard className="xl:col-span-5 p-5 space-y-5">
          <div className="flex flex-wrap gap-1.5 border-b border-[#29221D] pb-3">
            {(
              [
                ['section', 'Section'],
                ['games', `Games (${draft.items.length})`],
                ['appearance', 'Appearance'],
                ['history', `History (${revisions.length})`],
              ] as Array<[PopularTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === key
                    ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]/50 shadow-[0_2px_0_#321509]'
                    : 'bg-[#100F0D] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] hover:border-[#6E3218]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 1. SECTION CONTROLS */}
          {activeTab === 'section' && (
            <div className="space-y-3.5 text-sm">
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#100F0D] border border-[#29221D] cursor-pointer">
                <div>
                  <div className="font-bold text-[#F5F2EF]">Enable Section</div>
                  <div className="text-xs text-[#A49B93]">Display Popular Right Now on homepage</div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.isEnabled}
                  onChange={(e) => setDraft({ ...draft, isEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#6E3218]"
                />
              </label>

              <div>
                <label className="block text-xs font-bold text-[#A49B93] mb-1">Eyebrow Label</label>
                <Input
                  value={draft.eyebrowText}
                  onChange={(e) => setDraft({ ...draft, eyebrowText: e.target.value })}
                  placeholder="DISCOVER YOUR NEXT GAME"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#A49B93] mb-1">Section Heading *</label>
                <Input
                  value={draft.heading}
                  onChange={(e) => setDraft({ ...draft, heading: e.target.value })}
                  placeholder="Popular Right Now."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#A49B93] mb-1">Supporting Description</label>
                <textarea
                  rows={2}
                  value={draft.supportingText}
                  onChange={(e) => setDraft({ ...draft, supportingText: e.target.value })}
                  className="w-full rounded-xl bg-[#08090B] border border-[#29221D] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#A49B93] mb-1">View All Label</label>
                  <Input
                    value={draft.viewAllLabel}
                    onChange={(e) => setDraft({ ...draft, viewAllLabel: e.target.value })}
                    placeholder="View All Games"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#A49B93] mb-1">View All Destination</label>
                  <Input
                    value={draft.viewAllHref}
                    onChange={(e) => setDraft({ ...draft, viewAllHref: e.target.value })}
                    placeholder="/games?sort=popular"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2. GAME MANAGEMENT & THUMBNAIL STUDIO */}
          {activeTab === 'games' && (
            <div className="space-y-4 text-sm">
              {/* Add Game Row */}
              <div className="flex items-center gap-2">
                <select
                  value={addGameId}
                  onChange={(e) => setAddGameId(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                >
                  <option value="">
                    {availableGamesToAdd.length > 0
                      ? 'Select a catalog game to add...'
                      : 'All published games are added'}
                  </option>
                  {availableGamesToAdd.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.primaryCategory})
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  disabled={availableGamesToAdd.length === 0}
                  onClick={handleAddGame}
                >
                  <Plus className="w-4 h-4" />
                  Add
                </Button>
              </div>

              {/* Drag-and-Drop Reorderable Game Cards */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {draft.items.map((item, idx) => {
                  const g = gameLookup.get(item.gameId) ?? gameLookup.get(item.gameSlug);
                  const active = idx === selectedItemIdx;
                  return (
                    <div
                      key={`${item.gameId}-${idx}`}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null && dragIndex !== idx) {
                          moveItem(dragIndex, idx);
                        }
                        setDragIndex(null);
                      }}
                      onClick={() => setSelectedItemIdx(idx)}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#191411] border-[#A75A32]'
                          : 'bg-[#100F0D] border-[#29221D] hover:border-[#6E3218]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-4 h-4 text-[#A49B93] shrink-0 cursor-grab" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-[#F5F2EF] truncate">
                              {g?.title ?? item.gameSlug}
                            </span>
                            {item.isFeatured && (
                              <span className="px-1.5 py-0.5 rounded bg-[#6E3218] text-[9px] font-black uppercase text-[#F5F2EF]">
                                Featured
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#A49B93]">
                            Position #{idx + 1} {item.enabled ? '' : '· Hidden'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setFeaturedItem(idx)}
                          title="Set as Featured Game (moves first)"
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            item.isFeatured
                              ? 'bg-[#6E3218] border-[#A75A32] text-[#F5F2EF]'
                              : 'bg-[#08090B] border-[#29221D] text-[#A49B93] hover:text-[#A75A32]'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, idx - 1)}
                          disabled={idx === 0}
                          title="Move up"
                          className="p-1.5 rounded-lg bg-[#08090B] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, idx + 1)}
                          disabled={idx === draft.items.length - 1}
                          title="Move down"
                          className="p-1.5 rounded-lg bg-[#08090B] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          title="Remove from section"
                          className="p-1.5 rounded-lg bg-[#08090B] border border-[#29221D] text-[#A49B93] hover:text-[#A75A32] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Selected Card & Thumbnail Inspector */}
              {selectedItem && (
                <div className="p-3.5 rounded-xl bg-[#100F0D] border border-[#29221D] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-[#F5F2EF]">
                      Editing: {selectedGameMeta?.title ?? selectedItem.gameSlug}
                    </span>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[#A49B93] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedItem.enabled}
                        onChange={(e) => updateItem(selectedItemIdx, { enabled: e.target.checked })}
                        className="accent-[#6E3218]"
                      />
                      Enabled
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-[#A49B93] mb-1">Badge Label</label>
                      <Input
                        value={selectedItem.badgeLabel}
                        onChange={(e) => updateItem(selectedItemIdx, { badgeLabel: e.target.value })}
                        placeholder="TRENDING"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#A49B93] mb-1">Image Alt Text</label>
                      <Input
                        value={selectedItem.altText}
                        onChange={(e) => updateItem(selectedItemIdx, { altText: e.target.value })}
                        placeholder="3D key art description"
                      />
                    </div>
                  </div>

                  {/* Desktop & Mobile Custom Thumbnail Override */}
                  {(
                    [
                      ['desktop', 'Desktop Thumbnail', selectedItem.customThumbnailDesktop],
                      ['mobile', 'Mobile Thumbnail', selectedItem.customThumbnailMobile],
                    ] as const
                  ).map(([slot, label, val]) => {
                    const effective = val || (slot === 'desktop' ? selectedGameMeta?.thumbnail : selectedItem.customThumbnailDesktop || selectedGameMeta?.thumbnail) || '';
                    return (
                      <div key={slot} className="space-y-2 pt-2 border-t border-[#29221D]">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#A49B93]">{label}</span>
                          {val && (
                            <button
                              type="button"
                              onClick={() =>
                                updateItem(
                                  selectedItemIdx,
                                  slot === 'desktop'
                                    ? { customThumbnailDesktop: '' }
                                    : { customThumbnailMobile: '' }
                                )
                              }
                              className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer"
                            >
                              Reset to Default
                            </button>
                          )}
                        </div>
                        {effective && (
                          <div className="h-20 rounded-lg overflow-hidden bg-[#08090B] border border-[#29221D]">
                            <img
                              src={effective}
                              alt={selectedItem.altText || label}
                              style={{ objectPosition: `${selectedItem.focalX}% ${selectedItem.focalY}%` }}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#6E3218] border border-[#A75A32]/50 text-[#F5F2EF] text-xs font-bold cursor-pointer hover:bg-[#8B4525]">
                            <Upload className="w-3 h-3" />
                            {busyAction === `upload-${slot}-${selectedItemIdx}` ? 'Uploading...' : 'Upload'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                              className="hidden"
                              onChange={(e) => handleUploadThumbnail(e.target.files?.[0], selectedItemIdx, slot)}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setMediaTargetSlot(mediaTargetSlot === slot ? null : slot)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141210] border border-[#29221D] text-[#F5F2EF] text-xs font-bold hover:border-[#6E3218] cursor-pointer"
                          >
                            <ImageIcon className="w-3 h-3 text-[#A75A32]" />
                            Media Library
                          </button>
                        </div>

                        {mediaTargetSlot === slot && (
                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            {mediaLibrary.map((asset) => (
                              <button
                                key={asset.filename}
                                type="button"
                                onClick={() => {
                                  updateItem(
                                    selectedItemIdx,
                                    slot === 'desktop'
                                      ? { customThumbnailDesktop: asset.url }
                                      : { customThumbnailMobile: asset.url }
                                  );
                                  setMediaTargetSlot(null);
                                }}
                                className="h-14 rounded-lg overflow-hidden border border-[#29221D] hover:border-[#A75A32] bg-[#08090B] cursor-pointer"
                              >
                                <img src={asset.url} alt={asset.filename} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <label className="text-xs font-bold text-[#A49B93]">
                      Focal X ({selectedItem.focalX}%)
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selectedItem.focalX}
                        onChange={(e) => updateItem(selectedItemIdx, { focalX: Number(e.target.value) })}
                        className="w-full accent-[#6E3218]"
                      />
                    </label>
                    <label className="text-xs font-bold text-[#A49B93]">
                      Focal Y ({selectedItem.focalY}%)
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selectedItem.focalY}
                        onChange={(e) => updateItem(selectedItemIdx, { focalY: Number(e.target.value) })}
                        className="w-full accent-[#6E3218]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. APPEARANCE & MOTION CONTROLS */}
          {activeTab === 'appearance' && (
            <div className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-bold text-[#A49B93]">
                  Layout Preset
                  <select
                    value={draft.layoutPreset}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        layoutPreset: e.target.value as HomepagePopularConfig['layoutPreset'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="swiss-editorial">Swiss Editorial (8/4 Split)</option>
                    <option value="cinematic-split">Cinematic Split (12-Col Hero)</option>
                    <option value="gallery-asymmetric">Gallery Asymmetric (7/5)</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Section Spacing
                  <select
                    value={draft.spacingPreset}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        spacingPreset: e.target.value as HomepagePopularConfig['spacingPreset'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="compact">Compact</option>
                    <option value="editorial">Editorial (Balanced)</option>
                    <option value="spacious">Spacious (Swiss Gallery)</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Featured Card Size
                  <select
                    value={draft.featuredSize}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        featuredSize: e.target.value as HomepagePopularConfig['featuredSize'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="lg">Large (16:10)</option>
                    <option value="xl">Extra Large (16:9 / 21:9)</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Secondary Aspect Ratio
                  <select
                    value={draft.secondaryAspect}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        secondaryAspect: e.target.value as HomepagePopularConfig['secondaryAspect'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="16/10">16:10 Editorial</option>
                    <option value="16/9">16:9 Widescreen</option>
                    <option value="4/3">4:3 Archive</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Animation Intensity
                  <select
                    value={draft.animationIntensity}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        animationIntensity: e.target.value as HomepagePopularConfig['animationIntensity'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="minimal">Minimal (Static Reveal)</option>
                    <option value="cinematic">Cinematic Falling Reveal</option>
                    <option value="dynamic">Dynamic Editorial Cascade</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Hover Effect
                  <select
                    value={draft.hoverEffect}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        hoverEffect: e.target.value as HomepagePopularConfig['hoverEffect'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="depth-tilt">3D Depth Tilt + Rise</option>
                    <option value="copper-glow">Copper Edge Accent</option>
                    <option value="subtle-lift">Subtle Vertical Lift</option>
                  </select>
                </label>
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl bg-[#100F0D] border border-[#29221D] cursor-pointer">
                <div>
                  <div className="font-bold text-[#F5F2EF]">Featured Artwork Parallax</div>
                  <div className="text-xs text-[#A49B93]">Subtle scroll depth shift on featured card</div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.enableParallax}
                  onChange={(e) => setDraft({ ...draft, enableParallax: e.target.checked })}
                  className="w-4 h-4 accent-[#6E3218]"
                />
              </label>
            </div>
          )}

          {/* 4. REVISION HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#A49B93] mb-1">
                  Publish Note (Optional)
                </label>
                <Input
                  value={publishNote}
                  onChange={(e) => setPublishNote(e.target.value)}
                  placeholder="e.g. Updated featured game & Swiss gallery layout"
                />
              </div>

              <div className="space-y-2 pt-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#A49B93] flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#A75A32]" /> Previously Published Versions
                </div>
                {revisions.length === 0 ? (
                  <p className="text-xs text-[#A49B93] py-4">
                    No previous revisions yet. Publishing updates creates automatic restore points here.
                  </p>
                ) : (
                  revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3 rounded-xl bg-[#100F0D] border border-[#29221D] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-[#F5F2EF] truncate">
                          {rev.config.heading} ({rev.config.items.length} games)
                        </div>
                        <div className="text-[11px] text-[#A49B93] truncate">
                          {new Date(rev.savedAt).toLocaleString()} · by {rev.savedBy}
                          {rev.note ? ` · ${rev.note}` : ''}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleRestoreRevision(rev.id)}
                      >
                        Restore
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </SurfaceCard>

        {/* Right: Live Desktop / Mobile Preview */}
        <SurfaceCard className="xl:col-span-7 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#F5F2EF]">
              <Eye className="w-4 h-4 text-[#A75A32]" />
              Live Preview ({previewDevice === 'desktop' ? 'Desktop' : 'Mobile'})
            </div>
            <div className="inline-flex rounded-xl bg-[#100F0D] p-1 border border-[#29221D]">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  previewDevice === 'desktop'
                    ? 'bg-[#6E3218] text-[#F5F2EF] shadow-sm'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  previewDevice === 'mobile'
                    ? 'bg-[#6E3218] text-[#F5F2EF] shadow-sm'
                    : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Mobile
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#08090B] border border-[#29221D] p-2 sm:p-3 flex justify-center overflow-hidden">
            <div
              className={`rounded-xl overflow-hidden border border-[#29221D] transition-all duration-300 ${
                previewDevice === 'mobile' ? 'w-[375px] max-w-full' : 'w-full'
              }`}
            >
              {!draft.isEnabled && (
                <div className="bg-[#321509] border-b border-[#6E3218] px-3 py-1.5 text-[11px] font-bold text-[#F5F2EF] text-center">
                  Section Disabled — Visitors will skip Popular Right Now once published.
                </div>
              )}
              <PopularRightNow
                games={catalogGames}
                allGames={catalogGames}
                config={draft}
                isPreview
                previewDevice={previewDevice}
              />
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
