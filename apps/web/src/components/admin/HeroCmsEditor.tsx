'use client';

import {
  createDefaultHomepageHeroConfig,
  type HeroButtonConfig,
  type HeroButtonIcon,
  type HomepageHeroAdminState,
  type HomepageHeroConfig,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { HomepageHeroUpdateSchema, isValidHeroDestination } from '@playgrid/validation';
import { Badge, Button, Input, SurfaceCard } from '@playgrid/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Eye,
  History,
  Image as ImageIcon,
  Monitor,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { HeroSection } from '@/components/hero/HeroSection';
import { apiFetch } from '@/lib/api-client';

const INTERNAL_ROUTE_PRESETS = [
  { label: 'Explore Games (/games)', value: '/games' },
  { label: 'Scroll to Homepage Games (/#explore-games)', value: '/#explore-games' },
  { label: 'Categories Section (/#categories)', value: '/#categories' },
  { label: '3D Games Category (/category/3d-games)', value: '/category/3d-games' },
  { label: 'Multiplayer Category (/category/multiplayer)', value: '/category/multiplayer' },
  { label: 'Leaderboard (/leaderboards)', value: '/leaderboards' },
  { label: 'Launch Stratos Runner 3D (/play/stratos-runner-3d)', value: '/play/stratos-runner-3d' },
];

const BUTTON_ICONS: Array<{ label: string; value: HeroButtonIcon }> = [
  { label: 'Play Triangle', value: 'play' },
  { label: 'Game Controller', value: 'gamepad' },
  { label: 'Compass', value: 'compass' },
  { label: 'Sparkles', value: 'sparkles' },
  { label: 'Lightning Bolt', value: 'zap' },
  { label: 'Trophy', value: 'trophy' },
];

type EditorTab = 'content' | 'background' | 'appearance' | 'buttons' | 'history';

function stripMetaFields(cfg: HomepageHeroConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function HeroCmsEditor({ token }: { token: string }) {
  const queryClient = useQueryClient();

  const heroQuery = useQuery({
    queryKey: ['admin-cms-hero'],
    queryFn: () => apiFetch<HomepageHeroAdminState>('/api/admin/cms/hero', { token }),
  });

  const [draft, setDraft] = useState<HomepageHeroConfig>(() => createDefaultHomepageHeroConfig());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<EditorTab>('content');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [mediaTarget, setMediaTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<'save' | 'publish' | 'upload-desktop' | 'upload-mobile' | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ tone: 'ok' | 'err'; message: string } | null>(null);

  useEffect(() => {
    if (heroQuery.data?.draft && !hydrated) {
      setDraft(heroQuery.data.draft);
      setHydrated(true);
    }
  }, [heroQuery.data, hydrated]);

  const isDirtyVsDraft = useMemo(() => {
    if (!heroQuery.data?.draft) return false;
    return JSON.stringify(stripMetaFields(draft)) !== JSON.stringify(stripMetaFields(heroQuery.data.draft));
  }, [draft, heroQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = heroQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMetaFields(draft)) !== JSON.stringify(stripMetaFields(pub));
  }, [draft, heroQuery.data]);

  const validateCurrentDraft = (): string | null => {
    const res = HomepageHeroUpdateSchema.safeParse(stripMetaFields(draft));
    if (!res.success) {
      const firstIssue = res.error.issues[0];
      return firstIssue ? `${firstIssue.path.join('.')}: ${firstIssue.message}` : 'Invalid hero configuration';
    }
    return null;
  };

  const handleSaveDraft = async () => {
    const err = validateCurrentDraft();
    if (err) {
      setStatusBanner({ tone: 'err', message: err });
      return;
    }
    setBusyAction('save');
    setStatusBanner(null);
    try {
      const res = await apiFetch<{ hero: HomepageHeroConfig }>('/api/admin/cms/hero', {
        method: 'PUT',
        token,
        body: JSON.stringify(stripMetaFields(draft)),
      });
      setDraft(res.hero);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-hero'] });
      setStatusBanner({ tone: 'ok', message: 'Draft saved. Changes remain private until published.' });
    } catch (e) {
      setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Failed to save draft' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublish = async () => {
    const err = validateCurrentDraft();
    if (err) {
      setStatusBanner({ tone: 'err', message: err });
      return;
    }
    setBusyAction('publish');
    setStatusBanner(null);
    try {
      const res = await apiFetch<HomepageHeroAdminState>('/api/admin/cms/hero/publish', {
        method: 'POST',
        token,
        body: JSON.stringify({
          config: stripMetaFields(draft),
          note: publishNote.trim() || undefined,
        }),
      });
      setDraft(res.draft);
      setPublishNote('');
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-hero'] });
      setStatusBanner({ tone: 'ok', message: 'Hero section published live to homepage.' });
    } catch (e) {
      setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Failed to publish hero' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreRevision = async (revisionId: string) => {
    setStatusBanner(null);
    try {
      const res = await apiFetch<{ draft: HomepageHeroConfig }>(`/api/admin/cms/hero/restore/${revisionId}`, {
        method: 'POST',
        token,
      });
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-hero'] });
      setStatusBanner({ tone: 'ok', message: 'Revision restored to draft. Preview and click Publish to go live.' });
    } catch (e) {
      setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Failed to restore revision' });
    }
  };

  const handleImageUpload = async (file: File | undefined, slot: 'desktop' | 'mobile') => {
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
      setStatusBanner({ tone: 'err', message: 'Unsupported image format. Use PNG, JPEG, WebP, AVIF, or SVG.' });
      return;
    }
    if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
      setStatusBanner({ tone: 'err', message: 'Image must be 8 MB or smaller.' });
      return;
    }

    setBusyAction(slot === 'desktop' ? 'upload-desktop' : 'upload-mobile');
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
        setDraft((prev) => ({
          ...prev,
          ...(slot === 'desktop'
            ? { desktopBackgroundImage: res.asset.url }
            : { mobileBackgroundImage: res.asset.url }),
        }));
        await queryClient.invalidateQueries({ queryKey: ['admin-cms-hero'] });
        setStatusBanner({ tone: 'ok', message: `Uploaded ${file.name} for ${slot} background.` });
      } catch (e) {
        setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Image upload failed' });
      } finally {
        setBusyAction(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteAsset = async (asset: UploadedMediaAsset) => {
    if (asset.url.startsWith('/hero/')) {
      setStatusBanner({ tone: 'err', message: 'Built-in default PlayGrid hero artwork cannot be deleted.' });
      return;
    }
    try {
      await apiFetch(`/api/admin/uploads/${encodeURIComponent(asset.filename)}`, {
        method: 'DELETE',
        token,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-hero'] });
      setStatusBanner({ tone: 'ok', message: `Removed ${asset.filename} from media library.` });
    } catch (e) {
      setStatusBanner({ tone: 'err', message: e instanceof Error ? e.message : 'Failed to remove asset' });
    }
  };

  const updateBtn = (which: 'primaryButton' | 'secondaryButton', patch: Partial<HeroButtonConfig>) => {
    setDraft((prev) => ({
      ...prev,
      [which]: { ...prev[which], ...patch },
    }));
  };

  const mediaLibrary = heroQuery.data?.mediaLibrary ?? [];
  const revisions = heroQuery.data?.revisions ?? [];

  return (
    <div className="space-y-6">
      {/* Header Bar & Draft / Publish Status */}
      <SurfaceCard className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-[#A49B93]">
            Website Management → Homepage → Hero Section
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-black text-[#F5F2EF]">Homepage Hero CMS</h2>
            <Badge variant={draft.isEnabled ? 'accent' : 'rose'}>
              {draft.isEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="default">Live &amp; Synced</Badge>
            )}
          </div>
          {heroQuery.data?.published?.publishedAt && (
            <p className="text-xs text-[#A49B93]">
              Last published: {new Date(heroQuery.data.published.publishedAt).toLocaleString()}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDirtyVsDraft && heroQuery.data?.draft && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDraft(heroQuery.data!.draft);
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

      {/* Main Split Workspace: Controls + Live WYSIWYG Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration Tabs */}
        <SurfaceCard className="xl:col-span-5 p-5 space-y-5">
          <div className="flex flex-wrap gap-1.5 border-b border-[#29221D] pb-3">
            {(
              [
                ['content', 'Content'],
                ['background', 'Background'],
                ['appearance', 'Appearance'],
                ['buttons', 'Buttons'],
                ['history', `History (${revisions.length})`],
              ] as Array<[EditorTab, string]>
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

          {/* A. CONTENT TAB */}
          {activeTab === 'content' && (
            <div className="space-y-3.5 text-sm">
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#100F0D] border border-[#29221D] cursor-pointer">
                <div>
                  <div className="font-bold text-[#F5F2EF]">Enable Hero Section</div>
                  <div className="text-xs text-[#A49B93]">Show the AAA cinematic hero at the top of homepage</div>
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
                  placeholder="THE ULTIMATE GAMING DESTINATION"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#A49B93] mb-1">Heading Line 1 *</label>
                  <Input
                    value={draft.headingLine1}
                    onChange={(e) => setDraft({ ...draft, headingLine1: e.target.value })}
                    placeholder="LEVEL UP YOUR"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#A49B93] mb-1">Heading Line 2</label>
                  <Input
                    value={draft.headingLine2}
                    onChange={(e) => setDraft({ ...draft, headingLine2: e.target.value })}
                    placeholder="GAMING EXPERIENCE"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#A49B93] mb-1">
                  Highlighted Words (matched inside heading)
                </label>
                <Input
                  value={draft.highlightedText}
                  onChange={(e) => setDraft({ ...draft, highlightedText: e.target.value })}
                  placeholder="GAMING EXPERIENCE"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#A49B93] mb-1">Hero Description</label>
                <textarea
                  rows={3}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  className="w-full rounded-xl bg-[#08090B] border border-[#29221D] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#A49B93] mb-1">Supporting Text (Optional)</label>
                <Input
                  value={draft.supportingText}
                  onChange={(e) => setDraft({ ...draft, supportingText: e.target.value })}
                  placeholder="Instant play • No downloads • 2D & 3D Worlds"
                />
              </div>
            </div>
          )}

          {/* B. BACKGROUND TAB */}
          {activeTab === 'background' && (
            <div className="space-y-4 text-sm">
              {(
                [
                  ['desktop', 'Desktop Background Image', draft.desktopBackgroundImage],
                  ['mobile', 'Mobile Background Image', draft.mobileBackgroundImage],
                ] as const
              ).map(([slot, label, val]) => (
                <div key={slot} className="p-3.5 rounded-xl bg-[#100F0D] border border-[#29221D] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-[#F5F2EF] uppercase tracking-wider">{label}</span>
                    {val && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            ...(slot === 'desktop'
                              ? { desktopBackgroundImage: '' }
                              : { mobileBackgroundImage: '' }),
                          }))
                        }
                        className="text-xs font-bold text-[#A75A32] hover:text-[#F5F2EF] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {val && (
                    <div className="h-24 rounded-lg overflow-hidden bg-[#08090B] border border-[#29221D]">
                      <img src={val} alt={label} className="w-full h-full object-cover" />
                    </div>
                  )}

                  <Input
                    value={val}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        ...(slot === 'desktop'
                          ? { desktopBackgroundImage: e.target.value }
                          : { mobileBackgroundImage: e.target.value }),
                      }))
                    }
                    placeholder="/hero/playgrid-hero-desktop.png"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6E3218] border border-[#A75A32]/50 text-[#F5F2EF] text-xs font-bold cursor-pointer hover:bg-[#8B4525]">
                      <Upload className="w-3.5 h-3.5" />
                      {busyAction === `upload-${slot}` ? 'Uploading...' : 'Upload Image'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                        className="hidden"
                        onChange={(e) => void handleImageUpload(e.target.files?.[0], slot)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setMediaTarget(mediaTarget === slot ? null : slot)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#F5F2EF] text-xs font-bold hover:border-[#6E3218] cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#A75A32]" />
                      Media Library
                    </button>
                  </div>

                  {mediaTarget === slot && (
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#29221D]">
                      {mediaLibrary.map((asset) => (
                        <div
                          key={asset.filename}
                          className="group relative rounded-lg overflow-hidden border border-[#29221D] bg-[#08090B]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setDraft((prev) => ({
                                ...prev,
                                ...(slot === 'desktop'
                                  ? { desktopBackgroundImage: asset.url }
                                  : { mobileBackgroundImage: asset.url }),
                              }));
                              setMediaTarget(null);
                            }}
                            className="block w-full h-16 cursor-pointer"
                            title={`Use ${asset.filename}`}
                          >
                            <img src={asset.url} alt={asset.filename} className="w-full h-full object-cover" />
                          </button>
                          {!asset.url.startsWith('/hero/') && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteAsset(asset)}
                              aria-label={`Delete ${asset.filename}`}
                              className="absolute top-1 right-1 p-1 rounded bg-black/75 text-[#A75A32] hover:text-[#F5F2EF] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Focal Point & Overlay Sliders */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="text-xs font-bold text-[#A49B93]">
                  Focal X ({draft.backgroundPositionX}%)
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={draft.backgroundPositionX}
                    onChange={(e) => setDraft({ ...draft, backgroundPositionX: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
                <label className="text-xs font-bold text-[#A49B93]">
                  Focal Y ({draft.backgroundPositionY}%)
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={draft.backgroundPositionY}
                    onChange={(e) => setDraft({ ...draft, backgroundPositionY: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
                <label className="text-xs font-bold text-[#A49B93]">
                  Overlay ({Math.round(draft.overlayOpacity * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={0.85}
                    step={0.05}
                    value={draft.overlayOpacity}
                    onChange={(e) => setDraft({ ...draft, overlayOpacity: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
                <label className="text-xs font-bold text-[#A49B93]">
                  Vignette ({Math.round(draft.vignetteIntensity * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={draft.vignetteIntensity}
                    onChange={(e) => setDraft({ ...draft, vignetteIntensity: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
                <label className="text-xs font-bold text-[#A49B93]">
                  Bottom Fade ({Math.round(draft.bottomFadeOpacity * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={draft.bottomFadeOpacity}
                    onChange={(e) => setDraft({ ...draft, bottomFadeOpacity: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
                <label className="text-xs font-bold text-[#A49B93]">
                  Zoom ({draft.backgroundZoom.toFixed(2)}x)
                  <input
                    type="range"
                    min={1}
                    max={1.25}
                    step={0.01}
                    value={draft.backgroundZoom}
                    onChange={(e) => setDraft({ ...draft, backgroundZoom: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* C. APPEARANCE TAB */}
          {activeTab === 'appearance' && (
            <div className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-bold text-[#A49B93]">
                  Hero Height
                  <select
                    value={draft.heroHeight}
                    onChange={(e) =>
                      setDraft({ ...draft, heroHeight: e.target.value as HomepageHeroConfig['heroHeight'] })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="compact">Compact (72vh)</option>
                    <option value="standard">Standard (86vh)</option>
                    <option value="cinematic">Cinematic (94vh)</option>
                    <option value="fullscreen">Full Screen (100vh)</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Heading Scale
                  <select
                    value={draft.headingSize}
                    onChange={(e) =>
                      setDraft({ ...draft, headingSize: e.target.value as HomepageHeroConfig['headingSize'] })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="md">Medium</option>
                    <option value="lg">Large</option>
                    <option value="xl">Extra Large (AAA)</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Alignment
                  <select
                    value={draft.contentAlignment}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        contentAlignment: e.target.value as HomepageHeroConfig['contentAlignment'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Vertical Position
                  <select
                    value={draft.contentVerticalPosition}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        contentVerticalPosition: e.target.value as HomepageHeroConfig['contentVerticalPosition'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="top">Upper Third</option>
                    <option value="center">Centered</option>
                    <option value="bottom">Lower Third</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Button Style
                  <select
                    value={draft.buttonStyle}
                    onChange={(e) =>
                      setDraft({ ...draft, buttonStyle: e.target.value as HomepageHeroConfig['buttonStyle'] })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="3d-extruded">3D Extruded Hardware</option>
                    <option value="metallic">Sleek Metallic</option>
                    <option value="outline">Bordered Tactical</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[#A49B93]">
                  Button Size
                  <select
                    value={draft.buttonSize}
                    onChange={(e) =>
                      setDraft({ ...draft, buttonSize: e.target.value as HomepageHeroConfig['buttonSize'] })
                    }
                    className="mt-1 w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                  >
                    <option value="md">Medium</option>
                    <option value="lg">Large</option>
                    <option value="xl">Extra Large</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="text-xs font-bold text-[#A49B93]">
                  Heading Max Width ({draft.headingMaxWidth}px)
                  <input
                    type="range"
                    min={480}
                    max={1200}
                    step={20}
                    value={draft.headingMaxWidth}
                    onChange={(e) => setDraft({ ...draft, headingMaxWidth: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
                <label className="text-xs font-bold text-[#A49B93]">
                  Description Width ({draft.descriptionMaxWidth}px)
                  <input
                    type="range"
                    min={360}
                    max={960}
                    step={20}
                    value={draft.descriptionMaxWidth}
                    onChange={(e) => setDraft({ ...draft, descriptionMaxWidth: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
                <label className="text-xs font-bold text-[#A49B93]">
                  Button Spacing ({draft.buttonSpacing}px)
                  <input
                    type="range"
                    min={8}
                    max={36}
                    step={2}
                    value={draft.buttonSpacing}
                    onChange={(e) => setDraft({ ...draft, buttonSpacing: Number(e.target.value) })}
                    className="w-full accent-[#6E3218]"
                  />
                </label>
                <div className="text-xs font-bold text-[#A49B93]">
                  Primary Accent Color
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={draft.primaryColor}
                      onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value.toUpperCase() })}
                      className="w-9 h-8 rounded border border-[#29221D] bg-[#08090B] cursor-pointer"
                    />
                    <span className="font-mono text-xs text-[#F5F2EF]">{draft.primaryColor}</span>
                    {draft.primaryColor.toUpperCase() !== '#6E3218' && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, primaryColor: '#6E3218' })}
                        className="text-[11px] text-[#A75A32] font-bold hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* D. BUTTONS TAB */}
          {activeTab === 'buttons' && (
            <div className="space-y-4 text-sm">
              {(
                [
                  ['primaryButton', 'Primary CTA Button', draft.primaryButton],
                  ['secondaryButton', 'Secondary CTA Button', draft.secondaryButton],
                ] as const
              ).map(([key, title, btn]) => {
                const destValid = !btn.enabled || isValidHeroDestination(btn.destination, btn.destinationType);
                return (
                  <div key={key} className="p-3.5 rounded-xl bg-[#100F0D] border border-[#29221D] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#F5F2EF]">{title}</span>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#A49B93] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={btn.enabled}
                          onChange={(e) => updateBtn(key, { enabled: e.target.checked })}
                          className="accent-[#6E3218]"
                        />
                        Enabled
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-[#A49B93] mb-1">Label</label>
                        <Input
                          value={btn.label}
                          onChange={(e) => updateBtn(key, { label: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#A49B93] mb-1">Icon</label>
                        <select
                          value={btn.icon}
                          onChange={(e) => updateBtn(key, { icon: e.target.value as HeroButtonIcon })}
                          className="w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                        >
                          {BUTTON_ICONS.map((ic) => (
                            <option key={ic.value} value={ic.value}>
                              {ic.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-[#A49B93] mb-1">Link Type</label>
                        <select
                          value={btn.destinationType}
                          onChange={(e) =>
                            updateBtn(key, {
                              destinationType: e.target.value as 'internal' | 'external',
                              destination: e.target.value === 'internal' ? '/games' : 'https://playgrid.gg',
                            })
                          }
                          className="w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                        >
                          <option value="internal">Internal Route</option>
                          <option value="external">External URL</option>
                        </select>
                      </div>

                      {btn.destinationType === 'internal' && (
                        <div>
                          <label className="block text-xs font-bold text-[#A49B93] mb-1">Quick Route Preset</label>
                          <select
                            value={
                              INTERNAL_ROUTE_PRESETS.some((p) => p.value === btn.destination)
                                ? btn.destination
                                : ''
                            }
                            onChange={(e) => {
                              if (e.target.value) updateBtn(key, { destination: e.target.value });
                            }}
                            className="w-full rounded-xl border border-[#29221D] bg-[#08090B] px-3 py-2 text-sm text-[#F5F2EF] focus:outline-none focus:border-[#A75A32]"
                          >
                            <option value="">Custom path...</option>
                            {INTERNAL_ROUTE_PRESETS.map((p) => (
                              <option key={p.value} value={p.value}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#A49B93] mb-1">Destination URL / Path</label>
                      <Input
                        value={btn.destination}
                        onChange={(e) => updateBtn(key, { destination: e.target.value })}
                        placeholder={btn.destinationType === 'internal' ? '/games' : 'https://...'}
                      />
                      {!destValid && (
                        <p className="text-[11px] font-semibold text-[#A75A32] mt-1">
                          {btn.destinationType === 'internal'
                            ? 'Must start with / or #.'
                            : 'Must be a valid https:// URL.'}
                        </p>
                      )}
                    </div>

                    <label className="flex items-center gap-2 text-xs font-bold text-[#A49B93] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={btn.openInNewTab}
                        onChange={(e) => updateBtn(key, { openInNewTab: e.target.checked })}
                        className="accent-[#6E3218]"
                      />
                      Open in new browser tab
                    </label>
                  </div>
                );
              })}
            </div>
          )}

          {/* E. REVISION HISTORY TAB */}
          {activeTab === 'history' && (
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#A49B93] mb-1">
                  Publish Note (Optional)
                </label>
                <Input
                  value={publishNote}
                  onChange={(e) => setPublishNote(e.target.value)}
                  placeholder="e.g. Copper Edition championship artwork update"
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
                          {rev.config.headingLine1} {rev.config.headingLine2}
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

        {/* Right: Live WYSIWYG Hero Preview */}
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
                  previewDevice === 'desktop' ? 'bg-[#6E3218] text-[#F5F2EF] shadow-sm' : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  previewDevice === 'mobile' ? 'bg-[#6E3218] text-[#F5F2EF] shadow-sm' : 'text-[#A49B93] hover:text-[#F5F2EF]'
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
                previewDevice === 'mobile' ? 'w-[360px] max-w-full' : 'w-full'
              }`}
            >
              {!draft.isEnabled && (
                <div className="bg-[#321509] border-b border-[#6E3218] px-3 py-1.5 text-[11px] font-bold text-[#F5F2EF] text-center">
                  Hero Section Disabled — Public visitors will skip straight to games once published.
                </div>
              )}
              <HeroSection hero={draft} isPreview previewDevice={previewDevice} />
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
