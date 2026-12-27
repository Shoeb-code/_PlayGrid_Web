'use client';

import {
  createDefaultHomepagePlayFriendsConfig,
  type GameRegistryEntry,
  type HomepagePlayFriendsAdminState,
  type HomepagePlayFriendsConfig,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { HomepagePlayFriendsUpdateSchema } from '@playgrid/validation';
import { Badge, Button, Input, SurfaceCard } from '@playgrid/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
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
import { PlayWithFriends } from '@/components/PlayWithFriends';
import { apiFetch } from '@/lib/api-client';

type PfTab = 'section' | 'scene' | 'panels' | 'appearance' | 'history';
type UploadSlot =
  | 'characterAsset'
  | 'controllerAsset'
  | 'desktopIllustration'
  | 'mobileIllustration'
  | 'createIllustration'
  | 'joinIllustration';

function stripMeta(cfg: HomepagePlayFriendsConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function PlayFriendsCmsEditor({
  token,
  catalogGames,
}: {
  token: string;
  catalogGames: GameRegistryEntry[];
}) {
  const queryClient = useQueryClient();

  const pfQuery = useQuery({
    queryKey: ['admin-cms-play-friends'],
    queryFn: () =>
      apiFetch<HomepagePlayFriendsAdminState>('/api/admin/cms/play-friends', {
        token,
      }),
  });

  const [draft, setDraft] = useState<HomepagePlayFriendsConfig>(() =>
    createDefaultHomepagePlayFriendsConfig()
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<PfTab>('section');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [mediaTargetSlot, setMediaTargetSlot] = useState<UploadSlot | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (pfQuery.data?.draft && !hydrated) {
      setDraft(pfQuery.data.draft);
      setHydrated(true);
    }
  }, [pfQuery.data, hydrated]);

  const multiplayerGames = useMemo(
    () =>
      catalogGames.filter(
        (g) =>
          g.status === 'published' &&
          (g.playerMode === 'multiplayer' || g.playerMode === 'both')
      ),
    [catalogGames]
  );

  const isDirtyVsDraft = useMemo(() => {
    if (!pfQuery.data?.draft) return false;
    return (
      JSON.stringify(stripMeta(draft)) !==
      JSON.stringify(stripMeta(pfQuery.data.draft))
    );
  }, [draft, pfQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = pfQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, pfQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = HomepagePlayFriendsUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first
        ? `${first.path.join('.')}: ${first.message}`
        : 'Invalid Play With Friends configuration';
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
      const res = await apiFetch<{ playFriends: HomepagePlayFriendsConfig }>(
        '/api/admin/cms/play-friends',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(stripMeta(draft)),
        }
      );
      setDraft(res.playFriends);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-play-friends'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Play With Friends draft saved.',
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
      const res = await apiFetch<HomepagePlayFriendsAdminState>(
        '/api/admin/cms/play-friends/publish',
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
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-play-friends'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Play With Friends published live to homepage.',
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
      const res = await apiFetch<{ draft: HomepagePlayFriendsConfig }>(
        `/api/admin/cms/play-friends/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-play-friends'] });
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

  const applySlotUrl = (slot: UploadSlot, url: string) => {
    setDraft((prev) => {
      if (slot === 'createIllustration') {
        return { ...prev, createPanel: { ...prev.createPanel, illustration: url } };
      }
      if (slot === 'joinIllustration') {
        return { ...prev, joinPanel: { ...prev.joinPanel, illustration: url } };
      }
      return { ...prev, [slot]: url };
    });
  };

  const handleUploadImage = (file: File | undefined, slot: UploadSlot) => {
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
        message: 'Asset must be 8 MB or smaller.',
      });
      return;
    }
    setBusyAction(`upload-${slot}`);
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
        applySlotUrl(slot, res.asset.url);
        await queryClient.invalidateQueries({ queryKey: ['admin-cms-play-friends'] });
        setStatusBanner({
          tone: 'ok',
          message: `Uploaded "${file.name}".`,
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

  const mediaLibrary = pfQuery.data?.mediaLibrary ?? [];
  const revisions = pfQuery.data?.revisions ?? [];

  const renderAssetControl = (label: string, slot: UploadSlot, value: string, defaultUrl: string) => (
    <div className="p-4 rounded-xl bg-[#100F0D] border border-[#29221D] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#F5F2EF]">{label}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#6E3218] hover:bg-[#8B4525] border border-[#A75A32]/60 text-[11px] font-bold text-[#F5F2EF] cursor-pointer">
            <Upload className="w-3 h-3" />
            <span>Upload</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
              className="hidden"
              onChange={(e) => handleUploadImage(e.target.files?.[0], slot)}
            />
          </label>
          <button
            type="button"
            onClick={() => setMediaTargetSlot(mediaTargetSlot === slot ? null : slot)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#141210] border border-[#29221D] hover:border-[#6E3218] text-[11px] font-bold text-[#F5F2EF] cursor-pointer"
          >
            <ImageIcon className="w-3 h-3 text-[#A75A32]" />
            Library
          </button>
          {value !== defaultUrl && (
            <button
              type="button"
              onClick={() => applySlotUrl(slot, defaultUrl)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#141210] border border-[#29221D] hover:border-[#A75A32] text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="w-20 h-14 rounded-lg overflow-hidden bg-[#08090B] border border-[#29221D] shrink-0 flex items-center justify-center">
          <img
            src={value || defaultUrl}
            alt={label}
            className="w-full h-full object-contain"
          />
        </div>
        <Input
          value={value}
          placeholder={defaultUrl}
          onChange={(e) => applySlotUrl(slot, e.target.value)}
        />
      </div>

      {mediaTargetSlot === slot && (
        <div className="p-3 rounded-lg bg-[#08090B] border border-[#29221D] space-y-2">
          <div className="text-[11px] font-bold text-[#F5F2EF]">Select from Media Library</div>
          {mediaLibrary.length === 0 ? (
            <p className="text-xs text-[#A49B93]">No uploaded assets yet.</p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {mediaLibrary.map((asset) => (
                <button
                  key={asset.filename}
                  type="button"
                  onClick={() => {
                    applySlotUrl(slot, asset.url);
                    setMediaTargetSlot(null);
                  }}
                  className="aspect-[4/3] rounded-md overflow-hidden border border-[#29221D] hover:border-[#A75A32] cursor-pointer"
                >
                  <img src={asset.url} alt={asset.filename} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <SurfaceCard className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-black text-[#F5F2EF]">Play With Friends CMS</h2>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="accent">Live &amp; Synced</Badge>
            )}
            {isDirtyVsDraft && <Badge variant="default">Unsaved Edits</Badge>}
          </div>
          <p className="text-xs text-[#A49B93]">
            Configure 3D multiplayer characters, floating controller, Create/Join Room panels, and lobby appearance.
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

      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['section', 'Section & Copy'],
            ['scene', '3D Characters & Controller'],
            ['panels', 'Create & Join Panels'],
            ['appearance', 'Appearance & Surfaces'],
            ['history', `Revisions (${revisions.length})`],
          ] as Array<[PfTab, string]>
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

      {/* SECTION TAB */}
      {activeTab === 'section' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29221D]">
            <div>
              <h3 className="text-sm font-bold text-[#F5F2EF]">Lobby Section Configuration</h3>
              <p className="text-xs text-[#A49B93]">
                Control visibility, eyebrow/heading copy, trophy badge, and two-column lobby orientation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isEnabled}
                  onChange={(e) => setDraft((p) => ({ ...p, isEnabled: e.target.checked }))}
                  className="accent-[#6E3218] w-4 h-4"
                />
                Section Visible
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showTrophyIcon}
                  onChange={(e) => setDraft((p) => ({ ...p, showTrophyIcon: e.target.checked }))}
                  className="accent-[#6E3218] w-4 h-4"
                />
                Copper Trophy Emblem
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showGamesShowcase}
                  onChange={(e) => setDraft((p) => ({ ...p, showGamesShowcase: e.target.checked }))}
                  className="accent-[#6E3218] w-4 h-4"
                />
                Show Multiplayer Games Strip
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Eyebrow Text
              <Input
                value={draft.eyebrowText}
                maxLength={80}
                onChange={(e) => setDraft((p) => ({ ...p, eyebrowText: e.target.value }))}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Section Heading
              <Input
                value={draft.heading}
                maxLength={80}
                onChange={(e) => setDraft((p) => ({ ...p, heading: e.target.value }))}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Description
              <Input
                value={draft.description}
                maxLength={260}
                onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Two-Column Layout
              <select
                value={draft.layoutStyle}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    layoutStyle: e.target.value as HomepagePlayFriendsConfig['layoutStyle'],
                  }))
                }
                className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
              >
                <option value="split-lobby">3D Characters Left (48%) / Panels Right (52%)</option>
                <option value="reversed-lobby">Panels Left (52%) / 3D Characters Right (48%)</option>
              </select>
            </label>
          </div>
        </SurfaceCard>
      )}

      {/* 3D SCENE & CONTROLLER TAB */}
      {activeTab === 'scene' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {renderAssetControl(
              'Primary 3D Characters Asset',
              'characterAsset',
              draft.characterAsset,
              '/multiplayer/friends-characters-desktop.webp'
            )}
            {renderAssetControl(
              'Floating 3D Controller Asset',
              'controllerAsset',
              draft.controllerAsset,
              '/multiplayer/friends-controller.webp'
            )}
            {renderAssetControl(
              'Desktop Scene Illustration Override',
              'desktopIllustration',
              draft.desktopIllustration,
              '/multiplayer/friends-characters-desktop.webp'
            )}
            {renderAssetControl(
              'Mobile Scene Illustration Override',
              'mobileIllustration',
              draft.mobileIllustration,
              '/multiplayer/friends-characters-mobile.webp'
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2 border-t border-[#29221D]">
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Illustration Pos X: {draft.illustrationPositionX}%
              <input
                type="range"
                min={0}
                max={100}
                value={draft.illustrationPositionX}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, illustrationPositionX: Number(e.target.value) }))
                }
                className="w-full accent-[#6E3218]"
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Illustration Pos Y: {draft.illustrationPositionY}%
              <input
                type="range"
                min={0}
                max={100}
                value={draft.illustrationPositionY}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, illustrationPositionY: Number(e.target.value) }))
                }
                className="w-full accent-[#6E3218]"
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
              Animation Intensity
              <select
                value={draft.animationIntensity}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    animationIntensity: e.target
                      .value as HomepagePlayFriendsConfig['animationIntensity'],
                  }))
                }
                className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
              >
                <option value="minimal">Minimal (Static)</option>
                <option value="subtle">Subtle Breathing &amp; Float</option>
                <option value="dynamic">Dynamic Idle Motion</option>
              </select>
            </label>
            <div className="flex items-center pt-4">
              <label className="inline-flex items-center gap-2.5 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableAnimations}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, enableAnimations: e.target.checked }))
                  }
                  className="accent-[#6E3218] w-4 h-4"
                />
                Enable 3D Scene Animations
              </label>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* CREATE & JOIN PANELS TAB */}
      {activeTab === 'panels' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SurfaceCard className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#29221D] pb-3">
              <h3 className="text-sm font-bold text-[#F5F2EF]">Create Room Panel</h3>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.createPanel.visible}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      createPanel: { ...p.createPanel, visible: e.target.checked },
                    }))
                  }
                  className="accent-[#6E3218] w-4 h-4"
                />
                Visible
              </label>
            </div>

            <label className="block space-y-1 text-xs font-semibold text-[#A49B93]">
              Panel Heading
              <Input
                value={draft.createPanel.heading}
                maxLength={60}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    createPanel: { ...p.createPanel, heading: e.target.value },
                  }))
                }
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#A49B93]">
              Description
              <Input
                value={draft.createPanel.description}
                maxLength={180}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    createPanel: { ...p.createPanel, description: e.target.value },
                  }))
                }
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-[#A49B93]">
                Button Label
                <Input
                  value={draft.createPanel.buttonLabel}
                  maxLength={36}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      createPanel: { ...p.createPanel, buttonLabel: e.target.value },
                    }))
                  }
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#A49B93]">
                Game Selection Source
                <select
                  value={draft.createPanel.gameSource}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      createPanel: {
                        ...p.createPanel,
                        gameSource: e.target.value as 'multiplayer-catalog' | 'all-published',
                      },
                    }))
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
                >
                  <option value="multiplayer-catalog">Multiplayer Catalog</option>
                  <option value="all-published">All Published Games</option>
                </select>
              </label>
            </div>

            {renderAssetControl(
              'Create Panel 3D Illustration',
              'createIllustration',
              draft.createPanel.illustration,
              '/multiplayer/create-room-3d.webp'
            )}
          </SurfaceCard>

          <SurfaceCard className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#29221D] pb-3">
              <h3 className="text-sm font-bold text-[#F5F2EF]">Join Room Panel</h3>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.joinPanel.visible}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      joinPanel: { ...p.joinPanel, visible: e.target.checked },
                    }))
                  }
                  className="accent-[#6E3218] w-4 h-4"
                />
                Visible
              </label>
            </div>

            <label className="block space-y-1 text-xs font-semibold text-[#A49B93]">
              Panel Heading
              <Input
                value={draft.joinPanel.heading}
                maxLength={60}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    joinPanel: { ...p.joinPanel, heading: e.target.value },
                  }))
                }
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#A49B93]">
              Description
              <Input
                value={draft.joinPanel.description}
                maxLength={180}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    joinPanel: { ...p.joinPanel, description: e.target.value },
                  }))
                }
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-[#A49B93]">
                Room Code Placeholder
                <Input
                  value={draft.joinPanel.placeholder}
                  maxLength={28}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      joinPanel: { ...p.joinPanel, placeholder: e.target.value },
                    }))
                  }
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#A49B93]">
                Button Label
                <Input
                  value={draft.joinPanel.buttonLabel}
                  maxLength={36}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      joinPanel: { ...p.joinPanel, buttonLabel: e.target.value },
                    }))
                  }
                />
              </label>
            </div>

            {renderAssetControl(
              'Join Panel 3D Illustration',
              'joinIllustration',
              draft.joinPanel.illustration,
              '/multiplayer/join-room-3d.webp'
            )}
          </SurfaceCard>
        </div>
      )}

      {/* APPEARANCE TAB */}
      {activeTab === 'appearance' && (
        <SurfaceCard className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
            Section Spacing
            <select
              value={draft.sectionSpacing}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  sectionSpacing: e.target.value as HomepagePlayFriendsConfig['sectionSpacing'],
                }))
              }
              className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
            >
              <option value="compact">Compact</option>
              <option value="editorial">Editorial</option>
              <option value="spacious">Spacious</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
            Panel Spacing
            <select
              value={draft.panelSpacing}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  panelSpacing: e.target.value as HomepagePlayFriendsConfig['panelSpacing'],
                }))
              }
              className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
            >
              <option value="tight">Tight</option>
              <option value="balanced">Balanced</option>
              <option value="airy">Airy</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
            Background Style
            <select
              value={draft.backgroundStyle}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  backgroundStyle: e.target.value as HomepagePlayFriendsConfig['backgroundStyle'],
                }))
              }
              className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
            >
              <option value="obsidian">Obsidian (#08090B)</option>
              <option value="slate-dark">Charcoal Slate (#100F0D)</option>
              <option value="gradient-subtle">Studio Depth Gradient</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
            Card Surface
            <select
              value={draft.cardSurfaceStyle}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  cardSurfaceStyle: e.target
                    .value as HomepagePlayFriendsConfig['cardSurfaceStyle'],
                }))
              }
              className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
            >
              <option value="metallic-dark">Metallic Dark Hardware</option>
              <option value="obsidian-matte">Matte Obsidian</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-semibold text-[#A49B93]">
            Copper Accent Intensity
            <select
              value={draft.copperAccentIntensity}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  copperAccentIntensity: e.target
                    .value as HomepagePlayFriendsConfig['copperAccentIntensity'],
                }))
              }
              className="w-full h-11 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF]"
            >
              <option value="subtle">Subtle Trim</option>
              <option value="balanced">Balanced (#6E3218 / #A75A32)</option>
              <option value="bold">Bold Copper Highlights</option>
            </select>
          </label>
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
                Restore any prior published Play With Friends snapshot into draft.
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
                      {rev.config.heading} · {rev.config.layoutStyle}
                    </div>
                    <div className="text-[11px] text-[#A49B93]">
                      Saved by {rev.savedBy} · {new Date(rev.savedAt).toLocaleString()}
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

      {/* LIVE RESPONSIVE PREVIEW */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#29221D] pb-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#F5F2EF]">
            <Eye className="w-4 h-4 text-[#A75A32]" />
            <span>Live Multiplayer Lobby Preview</span>
          </div>
          <div className="inline-flex rounded-xl bg-[#08090B] p-1 border border-[#29221D]">
            {(
              [
                ['desktop', 'Desktop', Monitor],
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
            previewDevice === 'mobile' ? 'max-w-[390px]' : 'w-full'
          }`}
        >
          <PlayWithFriends
            multiplayerGames={multiplayerGames}
            allGames={catalogGames}
            config={draft}
            isPreview
            previewDevice={previewDevice}
          />
        </div>
      </SurfaceCard>
    </div>
  );
}
