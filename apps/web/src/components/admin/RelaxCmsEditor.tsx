'use client';

import {
  createDefaultHomepageRelaxConfig,
  type CategorySummary,
  type GameRegistryEntry,
  type HomepageRelaxAdminState,
  type HomepageRelaxConfig,
  type RelaxShortcutItem,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { HomepageRelaxUpdateSchema } from '@playgrid/validation';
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
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { NeedALittleBreak } from '@/components/NeedALittleBreak';
import { apiFetch } from '@/lib/api-client';

type RelaxTab = 'section' | 'scene' | 'shortcuts' | 'appearance' | 'history';
type UploadSlot =
  | 'desktopIllustration'
  | 'mobileIllustration'
  | 'controllerIllustration'
  | { shortcutIdx: number };

function stripMeta(cfg: HomepageRelaxConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function RelaxCmsEditor({
  token,
  catalogGames,
  catalogCategories,
}: {
  token: string;
  catalogGames: GameRegistryEntry[];
  catalogCategories: CategorySummary[];
}) {
  const queryClient = useQueryClient();

  const relaxQuery = useQuery({
    queryKey: ['admin-cms-relax'],
    queryFn: () =>
      apiFetch<HomepageRelaxAdminState>('/api/admin/cms/relax', { token }),
  });

  const [draft, setDraft] = useState<HomepageRelaxConfig>(() =>
    createDefaultHomepageRelaxConfig()
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<RelaxTab>('section');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [mediaTargetSlot, setMediaTargetSlot] = useState<UploadSlot | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (relaxQuery.data?.draft && !hydrated) {
      setDraft(relaxQuery.data.draft);
      setHydrated(true);
    }
  }, [relaxQuery.data, hydrated]);

  const publishedGames = useMemo(
    () => catalogGames.filter((g) => g.status === 'published'),
    [catalogGames]
  );

  const nonEmptyCategories = useMemo(
    () =>
      catalogCategories.filter((cat) =>
        publishedGames.some((g) => g.categories.includes(cat.slug))
      ),
    [catalogCategories, publishedGames]
  );

  const isDirtyVsDraft = useMemo(() => {
    if (!relaxQuery.data?.draft) return false;
    return (
      JSON.stringify(stripMeta(draft)) !==
      JSON.stringify(stripMeta(relaxQuery.data.draft))
    );
  }, [draft, relaxQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = relaxQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, relaxQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = HomepageRelaxUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first
        ? `${first.path.join('.')}: ${first.message}`
        : 'Invalid Need a Little Break configuration';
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
      const res = await apiFetch<{ relax: HomepageRelaxConfig }>(
        '/api/admin/cms/relax',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(stripMeta(draft)),
        }
      );
      setDraft(res.relax);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-relax'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Need a Little Break draft saved cleanly.',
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
      const state = await apiFetch<HomepageRelaxAdminState>(
        '/api/admin/cms/relax/publish',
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
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-relax'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Published! Homepage Need a Little Break section is now live.',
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
      const res = await apiFetch<{ draft: HomepageRelaxConfig }>(
        `/api/admin/cms/relax/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-relax'] });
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
    setDraft((d) => ({
      ...d,
      shortcuts: d.shortcuts.map((s, i) =>
        i === slot.shortcutIdx ? { ...s, illustration: url } : s
      ),
    }));
  };

  const handleUploadImage = async (slot: UploadSlot, file: File) => {
    setBusyAction(`upload-${typeof slot === 'string' ? slot : slot.shortcutIdx}`);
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
      applyAssetToSlot(slot, res.asset.url);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-relax'] });
      setStatusBanner({
        tone: 'ok',
        message: `Uploaded ${res.asset.filename} to media library.`,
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

  const addShortcut = () => {
    const defaultCat = nonEmptyCategories[0]?.slug ?? 'casual-games';
    const newItem: RelaxShortcutItem = {
      id: `relax-sc-${Date.now().toString(36)}`,
      enabled: true,
      kind: 'category',
      targetSlug: defaultCat,
      customTitle: '',
      customDescription: '',
      destination: `/category/${defaultCat}`,
      illustration: `/relax/cat-${defaultCat}.webp`,
    };
    setDraft((d) => ({ ...d, shortcuts: [...d.shortcuts, newItem].slice(0, 12) }));
  };

  const moveShortcut = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.shortcuts.length) return;
    setDraft((d) => {
      const next = [...d.shortcuts];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...d, shortcuts: next };
    });
  };

  const updateShortcut = (idx: number, patch: Partial<RelaxShortcutItem>) => {
    setDraft((d) => ({
      ...d,
      shortcuts: d.shortcuts.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const removeShortcut = (idx: number) => {
    setDraft((d) => ({
      ...d,
      shortcuts: d.shortcuts.filter((_, i) => i !== idx),
    }));
  };

  const mediaAssets = relaxQuery.data?.mediaLibrary ?? [];
  const revisions = relaxQuery.data?.revisions ?? [];

  if (relaxQuery.isLoading && !hydrated) {
    return (
      <SurfaceCard className="p-8 text-sm text-[#A49B93]">
        Loading Need a Little Break CMS workspace...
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
              Need a Little Break? CMS
            </h2>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="emerald">Live & Synced</Badge>
            )}
            {isDirtyVsDraft && <Badge variant="default">Unsaved Edits</Badge>}
          </div>
          <p className="text-xs text-[#A49B93]">
            Manage the cozy 3D gaming lounge scene, editorial heading highlight, CTA, and category/game shortcuts.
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
            ['section', 'Section & Copy'],
            ['scene', '3D Cozy Scene'],
            ['shortcuts', `Shortcuts (${draft.shortcuts.length})`],
            ['appearance', 'Appearance & Cards'],
            ['history', `Revisions (${revisions.length})`],
          ] as Array<[RelaxTab, string]>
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

      {/* TAB 1: SECTION & COPY */}
      {activeTab === 'section' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Section Copy & Layout Orientation
              </h3>
              <p className="text-xs text-[#A49B93]">
                Configure visibility, eyebrow, copper heading highlight, CTA, and two-column balance.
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
                  checked={draft.showCoffeeBadge}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, showCoffeeBadge: e.target.checked }))
                  }
                  className="accent-[#A75A32]"
                />
                Copper Mug Emblem
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showEasygoingShowcase}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      showEasygoingShowcase: e.target.checked,
                    }))
                  }
                  className="accent-[#A75A32]"
                />
                Show Easygoing Picks Strip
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
                Main Heading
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
                Copper Highlight Word(s)
              </label>
              <Input
                placeholder="e.g. Little Break?"
                value={draft.headingHighlight}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, headingHighlight: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                Primary CTA Label
              </label>
              <Input
                value={draft.ctaLabel}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, ctaLabel: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Primary CTA Destination
              </label>
              <Input
                value={draft.ctaHref}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, ctaHref: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Two-Column Layout
              </label>
              <select
                value={draft.layoutStyle}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    layoutStyle: e.target.value as HomepageRelaxConfig['layoutStyle'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="editorial-left">
                  Editorial Left (52%) / 3D Cozy Scene Right (48%)
                </option>
                <option value="editorial-right">
                  3D Cozy Scene Left (48%) / Editorial Right (52%)
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Section Background Surface
              </label>
              <select
                value={draft.backgroundStyle}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    backgroundStyle: e.target.value as HomepageRelaxConfig['backgroundStyle'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="obsidian">Obsidian (#08090B)</option>
                <option value="slate-dark">Charcoal Dark (#100F0D)</option>
                <option value="gradient-subtle">Subtle Studio Gradient</option>
              </select>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 2: 3D COZY SCENE */}
      {activeTab === 'scene' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Cozy 3D Gaming Lounge & Floating Controller
              </h3>
              <p className="text-xs text-[#A49B93]">
                Upload artwork, select from Media Library, and configure framing, sizing, and calm idle motion.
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
              Enable Gentle Idle Motion
            </label>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {(
              [
                ['desktopIllustration', 'Desktop 3D Lounge Scene'],
                ['mobileIllustration', 'Mobile 3D Lounge Scene'],
                ['controllerIllustration', 'Floating 3D Controller Layer'],
              ] as Array<['desktopIllustration' | 'mobileIllustration' | 'controllerIllustration', string]>
            ).map(([slot, label]) => (
              <div
                key={slot}
                className="rounded-xl bg-[#08090B] border border-[#29221D] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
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
                <div className="h-24 rounded-lg bg-[#141210] border border-[#29221D] flex items-center justify-center p-2 overflow-hidden">
                  <img
                    src={draft[slot]}
                    alt={label}
                    className="max-h-full w-auto object-contain"
                  />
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
                  <span>Upload Image</span>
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

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Scene Size Preset
              </label>
              <select
                value={draft.illustrationSize}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    illustrationSize: e.target.value as HomepageRelaxConfig['illustrationSize'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="large">Large Centerpiece (Recommended)</option>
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
                    animationIntensity: e.target.value as HomepageRelaxConfig['animationIntensity'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="minimal">Minimal (Static Reveal)</option>
                <option value="calm">Calm Cozy Breathing</option>
                <option value="lively">Lively Floating Motion</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Focal X ({draft.imagePositionX}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={draft.imagePositionX}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    imagePositionX: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#A75A32]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Focal Y ({draft.imagePositionY}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={draft.imagePositionY}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    imagePositionY: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#A75A32]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
              3D Scene Alt Text
            </label>
            <Input
              value={draft.altText}
              onChange={(e) =>
                setDraft((d) => ({ ...d, altText: e.target.value }))
              }
            />
          </div>
        </SurfaceCard>
      )}

      {/* TAB 3: CATEGORY & GAME SHORTCUTS */}
      {activeTab === 'shortcuts' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="font-bold text-[#F5F2EF] text-sm">
                Relaxing Category & Game Shortcuts
              </h3>
              <p className="text-xs text-[#A49B93]">
                Select real database categories or specific games, customize short descriptions, reorder, and set destinations. Real game counts compute dynamically.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={addShortcut}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Shortcut</span>
            </Button>
          </div>

          <div className="space-y-3">
            {draft.shortcuts.map((sc, idx) => (
              <div
                key={sc.id}
                className="rounded-xl bg-[#08090B] border border-[#29221D] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={sc.illustration}
                      alt="Shortcut icon"
                      className="w-10 h-10 object-contain shrink-0"
                    />
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sc.enabled}
                        onChange={(e) =>
                          updateShortcut(idx, { enabled: e.target.checked })
                        }
                        className="accent-[#A75A32]"
                      />
                      Enabled (#{idx + 1})
                    </label>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveShortcut(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-40 cursor-pointer"
                      aria-label="Move shortcut up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveShortcut(idx, 1)}
                      disabled={idx === draft.shortcuts.length - 1}
                      className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#F5F2EF] disabled:opacity-40 cursor-pointer"
                      aria-label="Move shortcut down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeShortcut(idx)}
                      className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#A75A32] cursor-pointer"
                      aria-label="Remove shortcut"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                      Shortcut Type
                    </label>
                    <select
                      value={sc.kind}
                      onChange={(e) => {
                        const kind = e.target.value as 'category' | 'game';
                        const slug =
                          kind === 'category'
                            ? nonEmptyCategories[0]?.slug ?? 'puzzle'
                            : publishedGames[0]?.slug ?? 'water-sort-puzzle-3d';
                        updateShortcut(idx, {
                          kind,
                          targetSlug: slug,
                          destination:
                            kind === 'category'
                              ? `/category/${slug}`
                              : `/games/${slug}`,
                        });
                      }}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#141210] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
                    >
                      <option value="category">Database Category</option>
                      <option value="game">Published Game</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                      Target {sc.kind === 'category' ? 'Category' : 'Game'}
                    </label>
                    <select
                      value={sc.targetSlug}
                      onChange={(e) => {
                        const slug = e.target.value;
                        updateShortcut(idx, {
                          targetSlug: slug,
                          destination:
                            sc.kind === 'category'
                              ? `/category/${slug}`
                              : `/games/${slug}`,
                        });
                      }}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#141210] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
                    >
                      {sc.kind === 'category'
                        ? nonEmptyCategories.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              {c.name} ({c.slug})
                            </option>
                          ))
                        : publishedGames.map((g) => (
                            <option key={g.slug} value={g.slug}>
                              {g.title}
                            </option>
                          ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                      Custom Title (Optional)
                    </label>
                    <Input
                      value={sc.customTitle}
                      placeholder="Leave empty for DB name"
                      onChange={(e) =>
                        updateShortcut(idx, { customTitle: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                      Destination Route
                    </label>
                    <Input
                      value={sc.destination}
                      onChange={(e) =>
                        updateShortcut(idx, { destination: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#A49B93] mb-1">
                      Custom Short Description (Optional)
                    </label>
                    <Input
                      value={sc.customDescription}
                      placeholder="Leave empty for DB description"
                      onChange={(e) =>
                        updateShortcut(idx, { customDescription: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-[#A49B93]">
                        3D Shortcut Artwork
                      </label>
                      <button
                        type="button"
                        onClick={() => setMediaTargetSlot({ shortcutIdx: idx })}
                        className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer"
                      >
                        Pick from Library
                      </button>
                    </div>
                    <Input
                      value={sc.illustration}
                      onChange={(e) =>
                        updateShortcut(idx, { illustration: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* TAB 4: APPEARANCE & CARD DIMENSIONS */}
      {activeTab === 'appearance' && (
        <SurfaceCard className="p-6 space-y-5">
          <div>
            <h3 className="font-bold text-[#F5F2EF] text-sm">
              Appearance, Card Sizing & Copper Accent Intensity
            </h3>
            <p className="text-xs text-[#A49B93]">
              Tune PlayGrid brand copper warmth, section spacing, and shortcut card dimensions.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Section Spacing
              </label>
              <select
                value={draft.sectionSpacing}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    sectionSpacing: e.target.value as HomepageRelaxConfig['sectionSpacing'],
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
                Card Size Preset
              </label>
              <select
                value={draft.cardSize}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    cardSize: e.target.value as HomepageRelaxConfig['cardSize'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="relaxed">Relaxed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">
                Card Grid Spacing
              </label>
              <select
                value={draft.cardSpacing}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    cardSpacing: e.target.value as HomepageRelaxConfig['cardSpacing'],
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
                Copper Accent Intensity
              </label>
              <select
                value={draft.copperAccentIntensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    copperAccentIntensity: e.target.value as HomepageRelaxConfig['copperAccentIntensity'],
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

      {/* TAB 5: REVISIONS */}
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
              No previous revisions yet. Publishing changes creates automatic restore points.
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
              '/relax/relax-lounge-desktop.webp',
              '/relax/relax-lounge-mobile.webp',
              '/relax/relax-controller.webp',
              '/relax/cat-puzzle.webp',
              '/relax/cat-casual-games.webp',
              '/relax/cat-arcade.webp',
              '/relax/cat-simulation.webp',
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
                    <img
                      src={url}
                      alt={url}
                      className="max-h-full w-auto object-contain"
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
              Live Cozy Section Preview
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
          <NeedALittleBreak
            games={publishedGames}
            allGames={publishedGames}
            categories={catalogCategories}
            config={draft}
            isPreview
            previewDevice={previewDevice}
          />
        </div>
      </SurfaceCard>
    </div>
  );
}
