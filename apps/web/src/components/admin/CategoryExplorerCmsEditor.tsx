'use client';

import {
  createDefaultHomepageCategoriesConfig,
  type CategoryExplorerItem,
  type CategorySummary,
  type GameRegistryEntry,
  type HomepageCategoriesAdminState,
  type HomepageCategoriesConfig,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { HomepageCategoriesUpdateSchema } from '@playgrid/validation';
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
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { getDefaultCategoryIllustration } from '@/components/CategoryCard';
import { FindYourKindOfFun } from '@/components/FindYourKindOfFun';
import { apiFetch } from '@/lib/api-client';

type CatCmsTab = 'section' | 'categories' | 'appearance' | 'history';
type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

function stripMeta(cfg: HomepageCategoriesConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function CategoryExplorerCmsEditor({
  token,
  catalogCategories,
  catalogGames,
}: {
  token: string;
  catalogCategories: CategorySummary[];
  catalogGames: GameRegistryEntry[];
}) {
  const queryClient = useQueryClient();

  const catsCmsQuery = useQuery({
    queryKey: ['admin-cms-categories'],
    queryFn: () =>
      apiFetch<HomepageCategoriesAdminState>('/api/admin/cms/categories', { token }),
  });

  const [draft, setDraft] = useState<HomepageCategoriesConfig>(() =>
    createDefaultHomepageCategoriesConfig(catalogCategories, catalogGames)
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<CatCmsTab>('section');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [addSlug, setAddSlug] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (catsCmsQuery.data?.draft && !hydrated) {
      setDraft(catsCmsQuery.data.draft);
      setHydrated(true);
    }
  }, [catsCmsQuery.data, hydrated]);

  const catLookup = useMemo(() => {
    const map = new Map<string, CategorySummary>();
    for (const c of catalogCategories) map.set(c.slug, c);
    return map;
  }, [catalogCategories]);

  const dynamicCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of catalogGames) {
      if (g.status !== 'published') continue;
      for (const slug of g.categories) {
        map.set(slug, (map.get(slug) ?? 0) + 1);
      }
    }
    return map;
  }, [catalogGames]);

  const availableCategoriesToAdd = useMemo(() => {
    const used = new Set(draft.items.map((i) => i.categorySlug));
    return catalogCategories.filter((c) => !used.has(c.slug));
  }, [catalogCategories, draft.items]);

  const validationWarnings = useMemo(() => {
    const issues: string[] = [];
    if (draft.items.filter((i) => i.enabled).length === 0) {
      issues.push('At least one category must be enabled for public display.');
    }
    for (const item of draft.items) {
      const cat = catLookup.get(item.categorySlug);
      if (!cat) {
        issues.push(`Category "${item.categorySlug}" was not found in database.`);
        continue;
      }
      const count = dynamicCounts.get(cat.slug) ?? cat.gameCount ?? 0;
      if (item.enabled && count === 0) {
        issues.push(
          `"${cat.name}" currently has 0 published games and is hidden publicly.`
        );
      }
    }
    return issues;
  }, [draft.items, catLookup, dynamicCounts]);

  const isDirtyVsDraft = useMemo(() => {
    if (!catsCmsQuery.data?.draft) return false;
    return (
      JSON.stringify(stripMeta(draft)) !==
      JSON.stringify(stripMeta(catsCmsQuery.data.draft))
    );
  }, [draft, catsCmsQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = catsCmsQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, catsCmsQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = HomepageCategoriesUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first
        ? `${first.path.join('.')}: ${first.message}`
        : 'Invalid Find Your Kind of Fun configuration';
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
      const res = await apiFetch<{ categoriesConfig: HomepageCategoriesConfig }>(
        '/api/admin/cms/categories',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(stripMeta(draft)),
        }
      );
      setDraft(res.categoriesConfig);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-categories'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Find Your Kind of Fun draft saved.',
      });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Save failed',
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
      const res = await apiFetch<HomepageCategoriesAdminState>(
        '/api/admin/cms/categories/publish',
        {
          method: 'POST',
          token,
          body: JSON.stringify({
            config: stripMeta(draft),
            note: publishNote.trim() || undefined,
          }),
        }
      );
      setDraft(res.draft);
      setPublishNote('');
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-categories'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Find Your Kind of Fun published live to homepage.',
      });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Publish failed',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreRevision = async (revisionId: string) => {
    setStatusBanner(null);
    try {
      const res = await apiFetch<{ draft: HomepageCategoriesConfig }>(
        `/api/admin/cms/categories/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-categories'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Revision restored to draft. Preview and click Publish Live.',
      });
    } catch (e) {
      setStatusBanner({
        tone: 'err',
        message: e instanceof Error ? e.message : 'Restore failed',
      });
    }
  };

  const handleAddCategory = () => {
    const chosen =
      availableCategoriesToAdd.find((c) => c.slug === addSlug) ??
      availableCategoriesToAdd[0];
    if (!chosen) return;
    const nextItem: CategoryExplorerItem = {
      categorySlug: chosen.slug,
      enabled: true,
      featuredSlot: false,
      customName: '',
      customDescription: '',
      destination: `/category/${chosen.slug}`,
      customIllustration: '',
      imagePositionX: 50,
      imagePositionY: 50,
      imageScale: 1,
      altText: `${chosen.name} stylized 3D game category illustration`,
    };
    setDraft((prev) => ({ ...prev, items: [...prev.items, nextItem] }));
    setSelectedIdx(draft.items.length);
    setAddSlug('');
  };

  const handleRemoveItem = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
    setSelectedIdx((prev) => Math.max(0, Math.min(prev, draft.items.length - 2)));
  };

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= draft.items.length || fromIdx === toIdx) return;
    setDraft((prev) => {
      const next = [...prev.items];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, items: next };
    });
    setSelectedIdx(toIdx);
  };

  const updateItem = (idx: number, patch: Partial<CategoryExplorerItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const handleUploadIllustration = (file: File | undefined, idx: number) => {
    if (!file) return;
    const allowed = [
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/avif',
      'image/svg+xml',
    ];
    if (!allowed.includes(file.type)) {
      setStatusBanner({
        tone: 'err',
        message: 'Unsupported format. Use PNG, JPEG, WebP, AVIF, or SVG.',
      });
      return;
    }
    if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
      setStatusBanner({
        tone: 'err',
        message: 'Illustration must be 8 MB or smaller.',
      });
      return;
    }
    setBusyAction(`upload-cat-${idx}`);
    setStatusBanner(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = String(reader.result ?? '');
        const base64Data = result.split(',')[1] ?? '';
        const res = await apiFetch<{ asset: UploadedMediaAsset }>(
          '/api/admin/uploads/hero-image',
          {
            method: 'POST',
            token,
            body: JSON.stringify({
              filename: file.name.replace(/[^a-zA-Z0-9._-]/g, '_'),
              mimeType: file.type,
              base64Data,
            }),
          }
        );
        updateItem(idx, { customIllustration: res.asset.url });
        await queryClient.invalidateQueries({ queryKey: ['admin-cms-categories'] });
        setStatusBanner({
          tone: 'ok',
          message: `Uploaded custom 3D illustration "${file.name}".`,
        });
      } catch (e) {
        setStatusBanner({
          tone: 'err',
          message: e instanceof Error ? e.message : 'Upload failed',
        });
      } finally {
        setBusyAction(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const mediaLibrary = catsCmsQuery.data?.mediaLibrary ?? [];
  const revisions = catsCmsQuery.data?.revisions ?? [];
  const selectedItem = draft.items[selectedIdx] ?? draft.items[0];
  const selectedCatMeta = selectedItem
    ? catLookup.get(selectedItem.categorySlug)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <SurfaceCard className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-black text-[#F5F2EF]">
              Find Your Kind of Fun CMS
            </h2>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="accent">Live &amp; Synced</Badge>
            )}
            {isDirtyVsDraft && <Badge variant="default">Unsaved Edits</Badge>}
          </div>
          <p className="text-xs text-[#A49B93]">
            Manage stylized 3D category illustrations, editorial grid ordering, falling reveals, and responsive previews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={busyAction !== null}
            onClick={() => void handleSaveDraft()}
          >
            <Save className="w-4 h-4" />
            {busyAction === 'save' ? 'Saving...' : 'Save Draft'}
          </Button>
          <Button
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
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-semibold ${
            statusBanner.tone === 'ok'
              ? 'bg-[#6E3218]/20 border-[#A75A32]/60 text-[#F5F2EF]'
              : 'bg-[#321509] border-[#A75A32] text-[#F5F2EF]'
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

      {validationWarnings.length > 0 && (
        <div className="px-4 py-3 rounded-xl bg-[#141210] border border-[#6E3218]/60 space-y-1">
          {validationWarnings.map((w) => (
            <div
              key={w}
              className="flex items-center gap-2 text-xs text-[#A75A32]"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['section', 'Section Settings'],
            ['categories', `Categories & 3D Art (${draft.items.length})`],
            ['appearance', '3D Wheel & Motion'],
            ['history', `Revisions (${revisions.length})`],
          ] as Array<[CatCmsTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              activeTab === id
                ? 'bg-[#6E3218] border-[#A75A32]/70 text-[#F5F2EF] shadow-[0_2px_0_#321509]'
                : 'bg-[#141210] border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] hover:border-[#6E3218]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* SECTION SETTINGS TAB */}
      {activeTab === 'section' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="text-sm font-bold text-[#F5F2EF]">
                Section Visibility &amp; Editorial Copy
              </h3>
              <p className="text-xs text-[#A49B93]">
                Control section headings, View All link, spacing, and background.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 text-xs font-bold text-[#F5F2EF] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.isEnabled}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, isEnabled: e.target.checked }))
                }
                className="accent-[#6E3218] w-4 h-4"
              />
              Show Section on Homepage
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Eyebrow Text
              <Input
                value={draft.eyebrowText}
                maxLength={80}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, eyebrowText: e.target.value }))
                }
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Section Heading
              <Input
                value={draft.heading}
                maxLength={80}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, heading: e.target.value }))
                }
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-xs font-semibold text-[#A49B93]">
            Section Description
            <Input
              value={draft.description}
              maxLength={240}
              onChange={(e) =>
                setDraft((p) => ({ ...p, description: e.target.value }))
              }
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              View All Categories Label
              <Input
                value={draft.viewAllLabel}
                maxLength={48}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, viewAllLabel: e.target.value }))
                }
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              View All Destination Route (internal /path)
              <Input
                value={draft.viewAllHref}
                maxLength={400}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, viewAllHref: e.target.value }))
                }
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Section Vertical Spacing
              <select
                value={draft.sectionSpacing}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    sectionSpacing: e.target
                      .value as HomepageCategoriesConfig['sectionSpacing'],
                  }))
                }
                className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
              >
                <option value="compact">Compact</option>
                <option value="editorial">Editorial (Recommended)</option>
                <option value="spacious">Spacious Swiss</option>
              </select>
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Section Background Surface
              <select
                value={draft.backgroundStyle}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    backgroundStyle: e.target
                      .value as HomepageCategoriesConfig['backgroundStyle'],
                  }))
                }
                className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
              >
                <option value="obsidian">Obsidian (#08090B)</option>
                <option value="slate-dark">Charcoal Slate (#100F0D)</option>
                <option value="gradient-subtle">Subtle Studio Gradient</option>
              </select>
            </label>
          </div>
        </SurfaceCard>
      )}

      {/* CATEGORIES & 3D ILLUSTRATIONS TAB */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Drag-and-Drop Category Order */}
          <SurfaceCard className="lg:col-span-5 p-5 space-y-4">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#F5F2EF]">
                Ordered Categories ({draft.items.length})
              </h3>
              <p className="text-xs text-[#A49B93]">
                Drag cards to reorder or toggle visibility. Live game counts update dynamically from the catalog.
              </p>

              <div className="flex items-center gap-2 pt-1">
                <select
                  value={addSlug}
                  onChange={(e) => setAddSlug(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs text-[#F5F2EF]"
                >
                  <option value="">
                    {availableCategoriesToAdd.length > 0
                      ? 'Add database category...'
                      : 'All database categories added'}
                  </option>
                  {availableCategoriesToAdd.map((c) => {
                    const cnt = dynamicCounts.get(c.slug) ?? c.gameCount ?? 0;
                    return (
                      <option key={c.slug} value={c.slug}>
                        {c.name} ({cnt} games)
                      </option>
                    );
                  })}
                </select>
                <Button
                  size="sm"
                  disabled={availableCategoriesToAdd.length === 0}
                  onClick={handleAddCategory}
                >
                  <Plus className="w-4 h-4" />
                  Add
                </Button>
              </div>
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {draft.items.map((item, idx) => {
                const cat = catLookup.get(item.categorySlug);
                const liveCount =
                  dynamicCounts.get(item.categorySlug) ?? cat?.gameCount ?? 0;
                const activeThumb =
                  item.customIllustration.trim() ||
                  getDefaultCategoryIllustration(item.categorySlug);
                const isSelected = idx === selectedIdx;
                return (
                  <div
                    key={item.categorySlug}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) moveItem(dragIndex, idx);
                      setDragIndex(null);
                    }}
                    onClick={() => setSelectedIdx(idx)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#6E3218]/20 border-[#A75A32]'
                        : 'bg-[#100F0D] border-[#29221D] hover:border-[#6E3218]'
                    }`}
                  >
                    <GripVertical className="w-4 h-4 text-[#A49B93] shrink-0 cursor-grab" />
                    <img
                      src={activeThumb}
                      alt={item.altText || item.categorySlug}
                      className="w-12 h-9 rounded-lg object-cover border border-[#29221D] shrink-0 bg-[#08090B]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-[#F5F2EF] truncate">
                          {item.customName.trim() || cat?.name || item.categorySlug}
                        </span>
                        {!item.enabled && <Badge variant="default">Hidden</Badge>}
                      </div>
                      <div className="text-[11px] text-[#A49B93] tabular-nums">
                        {liveCount} {liveCount === 1 ? 'game' : 'games'} · /category/{item.categorySlug}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label="Move category up"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, idx - 1)}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move category down"
                        disabled={idx === draft.items.length - 1}
                        onClick={() => moveItem(idx, idx + 1)}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove category"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#A75A32] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>

          {/* Right Column: Selected Category Copy & 3D Illustration Inspector */}
          <SurfaceCard className="lg:col-span-7 p-6 space-y-5">
            {selectedItem ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#29221D]">
                  <div>
                    <h3 className="text-sm font-bold text-[#F5F2EF]">
                      Editing:{' '}
                      {selectedItem.customName.trim() ||
                        selectedCatMeta?.name ||
                        selectedItem.categorySlug}
                    </h3>
                    <p className="text-xs text-[#A49B93]">
                      Customize copy, route destination, and stylized 3D illustration framing.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedItem.enabled}
                        onChange={(e) =>
                          updateItem(selectedIdx, { enabled: e.target.checked })
                        }
                        className="accent-[#6E3218] w-4 h-4"
                      />
                      Enabled
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
                    Display Name Override (blank = DB default)
                    <Input
                      value={selectedItem.customName}
                      placeholder={selectedCatMeta?.name ?? ''}
                      maxLength={48}
                      onChange={(e) =>
                        updateItem(selectedIdx, { customName: e.target.value })
                      }
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
                    Destination URL (internal /path)
                    <Input
                      value={selectedItem.destination}
                      maxLength={400}
                      onChange={(e) =>
                        updateItem(selectedIdx, { destination: e.target.value })
                      }
                    />
                  </label>
                </div>

                <label className="block space-y-1.5 text-xs font-semibold text-[#A49B93]">
                  Short Description Override (blank = DB default)
                  <Input
                    value={selectedItem.customDescription}
                    placeholder={selectedCatMeta?.description ?? ''}
                    maxLength={180}
                    onChange={(e) =>
                      updateItem(selectedIdx, {
                        customDescription: e.target.value,
                      })
                    }
                  />
                </label>

                {/* 3D Illustration Preview & Upload Controls */}
                <div className="rounded-2xl bg-[#100F0D] border border-[#29221D] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F5F2EF]">
                      3D Category Illustration
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/60 text-[11px] font-bold text-[#F5F2EF] cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload 3D Art</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadIllustration(
                              e.target.files?.[0],
                              selectedIdx
                            )
                          }
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowMediaPicker((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141210] border border-[#29221D] hover:border-[#6E3218] text-[11px] font-bold text-[#F5F2EF] cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#A75A32]" />
                        Media Library
                      </button>
                      {selectedItem.customIllustration && (
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(selectedIdx, {
                              customIllustration: '',
                              imagePositionX: 50,
                              imagePositionY: 50,
                              imageScale: 1,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141210] border border-[#29221D] hover:border-[#A75A32] text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset Default
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-5 aspect-[4/3] rounded-xl overflow-hidden bg-[#08090B] border border-[#29221D]">
                      <img
                        src={
                          selectedItem.customIllustration.trim() ||
                          getDefaultCategoryIllustration(selectedItem.categorySlug)
                        }
                        alt={selectedItem.altText || selectedItem.categorySlug}
                        style={{
                          objectPosition: `${selectedItem.imagePositionX}% ${selectedItem.imagePositionY}%`,
                          transform:
                            selectedItem.imageScale !== 1
                              ? `scale(${selectedItem.imageScale})`
                              : undefined,
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="sm:col-span-7 space-y-3">
                      <label className="block space-y-1 text-xs font-semibold text-[#A49B93]">
                        Image Path / URL
                        <Input
                          value={selectedItem.customIllustration}
                          placeholder={getDefaultCategoryIllustration(
                            selectedItem.categorySlug
                          )}
                          onChange={(e) =>
                            updateItem(selectedIdx, {
                              customIllustration: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="block space-y-1 text-xs font-semibold text-[#A49B93]">
                        Illustration Alt Text
                        <Input
                          value={selectedItem.altText}
                          maxLength={200}
                          onChange={(e) =>
                            updateItem(selectedIdx, { altText: e.target.value })
                          }
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                    <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
                      Position X: {selectedItem.imagePositionX}%
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selectedItem.imagePositionX}
                        onChange={(e) =>
                          updateItem(selectedIdx, {
                            imagePositionX: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#6E3218]"
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
                      Position Y: {selectedItem.imagePositionY}%
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selectedItem.imagePositionY}
                        onChange={(e) =>
                          updateItem(selectedIdx, {
                            imagePositionY: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#6E3218]"
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
                      Image Scale: {selectedItem.imageScale.toFixed(2)}x
                      <input
                        type="range"
                        min={0.75}
                        max={1.35}
                        step={0.05}
                        value={selectedItem.imageScale}
                        onChange={(e) =>
                          updateItem(selectedIdx, {
                            imageScale: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#6E3218]"
                      />
                    </label>
                  </div>
                </div>

                {showMediaPicker && (
                  <div className="p-4 rounded-xl bg-[#08090B] border border-[#29221D] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#F5F2EF]">
                        Select Uploaded Media Asset
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowMediaPicker(false)}
                        className="text-xs text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    {mediaLibrary.length === 0 ? (
                      <p className="text-xs text-[#A49B93]">
                        No uploaded assets in media library yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                        {mediaLibrary.map((asset) => (
                          <button
                            key={asset.filename}
                            type="button"
                            onClick={() => {
                              updateItem(selectedIdx, {
                                customIllustration: asset.url,
                              });
                              setShowMediaPicker(false);
                            }}
                            className="aspect-[4/3] rounded-lg overflow-hidden border border-[#29221D] hover:border-[#A75A32] cursor-pointer"
                          >
                            <img
                              src={asset.url}
                              alt={asset.filename}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-[#A49B93]">
                Select or add a category to edit its 3D illustration and settings.
              </p>
            )}
          </SurfaceCard>
        </div>
      )}

      {/* 3D WHEEL & MOTION TAB */}
      {activeTab === 'appearance' && (
        <SurfaceCard className="p-6 space-y-6">
          <div className="space-y-1 border-b border-[#29221D] pb-4">
            <h3 className="text-sm font-bold text-[#F5F2EF]">
              360° Cylindrical 3D Wheel Architecture
            </h3>
            <p className="text-xs text-[#A49B93]">
              Tune drum radius, card dimensions, perspective depth, rotation speed, and studio shadow strength.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Wheel Radius: {draft.wheelRadiusDesktop ?? 598}px
              <input
                type="range"
                min={340}
                max={1100}
                step={8}
                value={draft.wheelRadiusDesktop ?? 598}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    wheelRadiusDesktop: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#6E3218]"
              />
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Card Width: {draft.cardWidthDesktop ?? 316}px
              <input
                type="range"
                min={220}
                max={400}
                step={4}
                value={draft.cardWidthDesktop ?? 316}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    cardWidthDesktop: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#6E3218]"
              />
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Card Height: {draft.cardHeightDesktop ?? 392}px
              <input
                type="range"
                min={280}
                max={480}
                step={4}
                value={draft.cardHeightDesktop ?? 392}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    cardHeightDesktop: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#6E3218]"
              />
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Perspective Depth: {draft.perspectiveDepth ?? 1180}px
              <input
                type="range"
                min={750}
                max={2400}
                step={50}
                value={draft.perspectiveDepth ?? 1180}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    perspectiveDepth: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#6E3218]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Rotation Speed: {(draft.rotationSpeed ?? 9).toFixed(0)}° / sec
              <input
                type="range"
                min={2}
                max={40}
                step={1}
                value={draft.rotationSpeed ?? 9}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    rotationSpeed: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#6E3218] mt-3"
              />
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Shadow Intensity
              <select
                value={draft.shadowIntensity ?? 'balanced'}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    shadowIntensity: e.target
                      .value as HomepageCategoriesConfig['shadowIntensity'],
                  }))
                }
                className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
              >
                <option value="subtle">Subtle Depth</option>
                <option value="balanced">Balanced Studio Shadows</option>
                <option value="dramatic">Dramatic Floor &amp; Rim Depth</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Animation Intensity
              <select
                value={draft.animationIntensity}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    animationIntensity: e.target
                      .value as HomepageCategoriesConfig['animationIntensity'],
                  }))
                }
                className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
              >
                <option value="minimal">Minimal (Manual Snap Only)</option>
                <option value="cinematic">Cinematic 3D Wheel</option>
                <option value="dynamic">Dynamic High-Energy Wheel</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="inline-flex items-center gap-2.5 text-xs font-bold text-[#F5F2EF] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.autoRotate ?? true}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    autoRotate: e.target.checked,
                  }))
                }
                className="accent-[#6E3218] w-4 h-4"
              />
              Enable 360° Auto-Rotation
            </label>
            <label className="inline-flex items-center gap-2.5 text-xs font-bold text-[#F5F2EF] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enableHoverAnimation}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    enableHoverAnimation: e.target.checked,
                  }))
                }
                className="accent-[#6E3218] w-4 h-4"
              />
              Enable Active Card Hover Lift
            </label>
          </div>
        </SurfaceCard>
      )}

      {/* REVISIONS TAB */}
      {activeTab === 'history' && (
        <SurfaceCard className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#F5F2EF] flex items-center gap-2">
                <History className="w-4 h-4 text-[#A75A32]" />
                Published Revision History
              </h3>
              <p className="text-xs text-[#A49B93]">
                Restore any prior published Find Your Kind of Fun snapshot into draft.
              </p>
            </div>
            <Input
              value={publishNote}
              onChange={(e) => setPublishNote(e.target.value)}
              placeholder="Optional note for next publish..."
              className="sm:max-w-xs"
            />
          </div>

          {revisions.length === 0 ? (
            <p className="text-xs text-[#A49B93]">
              No revisions yet. Publish changes to create snapshots automatically.
            </p>
          ) : (
            <div className="space-y-2.5">
              {revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#100F0D] border border-[#29221D]"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#F5F2EF]">
                      {rev.config.heading} · {rev.config.layoutPreset} (
                      {rev.config.items.filter((i) => i.enabled).length} active)
                    </div>
                    <div className="text-[11px] text-[#A49B93]">
                      Saved by {rev.savedBy} ·{' '}
                      {new Date(rev.savedAt).toLocaleString()}
                      {rev.note ? ` — ${rev.note}` : ''}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleRestoreRevision(rev.id)}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore Draft
                  </Button>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      )}

      {/* LIVE RESPONSIVE PREVIEW PANEL */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#29221D] pb-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#F5F2EF]">
            <Eye className="w-4 h-4 text-[#A75A32]" />
            <span>Live Swiss Category Explorer Preview</span>
          </div>
          <div className="inline-flex rounded-xl bg-[#08090B] p-1 border border-[#29221D]">
            {(
              [
                ['desktop', 'Desktop', Monitor],
                ['tablet', 'Tablet', Tablet],
                ['mobile', 'Mobile', Smartphone],
              ] as const
            ).map(([device, label, Icon]) => (
              <button
                key={device}
                type="button"
                onClick={() => setPreviewDevice(device)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  previewDevice === device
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
          className={`mx-auto rounded-2xl overflow-hidden border border-[#29221D] bg-[#08090B] transition-all duration-300 ${
            previewDevice === 'mobile'
              ? 'max-w-[390px]'
              : previewDevice === 'tablet'
                ? 'max-w-[768px]'
                : 'w-full'
          }`}
        >
          <FindYourKindOfFun
            categories={catalogCategories}
            games={catalogGames}
            config={draft}
            isPreview
            previewDevice={previewDevice}
          />
        </div>
      </SurfaceCard>
    </div>
  );
}
