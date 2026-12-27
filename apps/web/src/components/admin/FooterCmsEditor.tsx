'use client';

import {
  createDefaultSiteFooterConfig,
  type FooterNavGroupConfig,
  type FooterNavLinkItem,
  type FooterSocialAccountConfig,
  type SiteFooterAdminState,
  type SiteFooterConfig,
  type UploadedMediaAsset,
} from '@playgrid/shared-types';
import { SiteFooterUpdateSchema } from '@playgrid/validation';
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
import { Footer } from '@/components/Footer';
import { apiFetch } from '@/lib/api-client';

type FooterTab =
  | 'general'
  | 'hero'
  | 'scene'
  | 'navigation'
  | 'multiplayer'
  | 'social'
  | 'appearance'
  | 'history';

type UploadSlot =
  | 'mascotArtwork'
  | 'controllerArtwork'
  | 'accessoryArtwork'
  | 'mobileArtwork'
  | 'trophyArtwork';

function stripMeta(cfg: SiteFooterConfig) {
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...editable } = cfg;
  return editable;
}

export function FooterCmsEditor({ token }: { token: string }) {
  const queryClient = useQueryClient();

  const footerQuery = useQuery({
    queryKey: ['admin-cms-footer'],
    queryFn: () =>
      apiFetch<SiteFooterAdminState>('/api/admin/cms/footer', { token }),
  });

  const [draft, setDraft] = useState<SiteFooterConfig>(() =>
    createDefaultSiteFooterConfig()
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<FooterTab>('hero');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [mediaTargetSlot, setMediaTargetSlot] = useState<UploadSlot | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (footerQuery.data?.draft && !hydrated) {
      setDraft(footerQuery.data.draft);
      setHydrated(true);
    }
  }, [footerQuery.data, hydrated]);

  const isDirtyVsDraft = useMemo(() => {
    if (!footerQuery.data?.draft) return false;
    return (
      JSON.stringify(stripMeta(draft)) !==
      JSON.stringify(stripMeta(footerQuery.data.draft))
    );
  }, [draft, footerQuery.data]);

  const hasUnpublishedChanges = useMemo(() => {
    const pub = footerQuery.data?.published;
    if (!pub) return true;
    return JSON.stringify(stripMeta(draft)) !== JSON.stringify(stripMeta(pub));
  }, [draft, footerQuery.data]);

  const validateSchema = (): string | null => {
    const parsed = SiteFooterUpdateSchema.safeParse(stripMeta(draft));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return first
        ? `${first.path.join('.')}: ${first.message}`
        : 'Invalid Footer configuration';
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
      const res = await apiFetch<{ footer: SiteFooterConfig }>(
        '/api/admin/cms/footer',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(stripMeta(draft)),
        }
      );
      setDraft(res.footer);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-footer'] });
      setStatusBanner({ tone: 'ok', message: 'Footer draft saved cleanly.' });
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
      const state = await apiFetch<SiteFooterAdminState>(
        '/api/admin/cms/footer/publish',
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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-cms-footer'] }),
        queryClient.invalidateQueries({ queryKey: ['site-footer-cms'] }),
      ]);
      setStatusBanner({
        tone: 'ok',
        message: 'Published! Site-wide PlayGrid footer is now live.',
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
      const res = await apiFetch<{ draft: SiteFooterConfig }>(
        `/api/admin/cms/footer/restore/${revisionId}`,
        { method: 'POST', token }
      );
      setDraft(res.draft);
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-footer'] });
      setStatusBanner({
        tone: 'ok',
        message: 'Restored revision into draft. Click Publish Live to apply.',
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
    if (slot === 'trophyArtwork') {
      setDraft((d) => ({
        ...d,
        multiplayerPanel: { ...d.multiplayerPanel, trophyArtwork: url },
      }));
      return;
    }
    setDraft((d) => ({ ...d, [slot]: url }));
  };

  const getSlotValue = (slot: UploadSlot) =>
    slot === 'trophyArtwork' ? draft.multiplayerPanel.trophyArtwork : draft[slot];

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
      await queryClient.invalidateQueries({ queryKey: ['admin-cms-footer'] });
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

  const addNavGroup = () => {
    const newGroup: FooterNavGroupConfig = {
      id: `grp-${Date.now().toString(36)}`,
      title: 'Community',
      links: [
        {
          id: `lnk-${Date.now().toString(36)}`,
          label: 'Leaderboards',
          href: '/leaderboards',
          enabled: true,
          visibilityRule: 'always',
        },
      ],
    };
    setDraft((d) => ({ ...d, navGroups: [...d.navGroups, newGroup].slice(0, 6) }));
  };

  const updateGroup = (gIdx: number, patch: Partial<FooterNavGroupConfig>) => {
    setDraft((d) => ({
      ...d,
      navGroups: d.navGroups.map((g, i) => (i === gIdx ? { ...g, ...patch } : g)),
    }));
  };

  const addLinkToGroup = (gIdx: number) => {
    const newLink: FooterNavLinkItem = {
      id: `lnk-${Date.now().toString(36)}`,
      label: 'New Link',
      href: '/games',
      enabled: true,
      visibilityRule: 'always',
    };
    setDraft((d) => ({
      ...d,
      navGroups: d.navGroups.map((g, i) =>
        i === gIdx ? { ...g, links: [...g.links, newLink].slice(0, 12) } : g
      ),
    }));
  };

  const updateLink = (gIdx: number, lIdx: number, patch: Partial<FooterNavLinkItem>) => {
    setDraft((d) => ({
      ...d,
      navGroups: d.navGroups.map((g, gi) =>
        gi === gIdx
          ? {
              ...g,
              links: g.links.map((l, li) => (li === lIdx ? { ...l, ...patch } : l)),
            }
          : g
      ),
    }));
  };

  const moveLink = (gIdx: number, lIdx: number, dir: -1 | 1) => {
    setDraft((d) => ({
      ...d,
      navGroups: d.navGroups.map((g, gi) => {
        if (gi !== gIdx) return g;
        const target = lIdx + dir;
        if (target < 0 || target >= g.links.length) return g;
        const next = [...g.links];
        const [moved] = next.splice(lIdx, 1);
        next.splice(target, 0, moved);
        return { ...g, links: next };
      }),
    }));
  };

  const removeLink = (gIdx: number, lIdx: number) => {
    setDraft((d) => ({
      ...d,
      navGroups: d.navGroups.map((g, gi) =>
        gi === gIdx ? { ...g, links: g.links.filter((_, li) => li !== lIdx) } : g
      ),
    }));
  };

  const addSocialAccount = () => {
    const next: FooterSocialAccountConfig = {
      id: `soc-${Date.now().toString(36)}`,
      platform: 'discord',
      label: 'Discord Community',
      url: 'https://discord.com',
      enabled: true,
    };
    setDraft((d) => ({ ...d, socialLinks: [...d.socialLinks, next].slice(0, 8) }));
  };

  const mediaAssets = footerQuery.data?.mediaLibrary ?? [];
  const revisions = footerQuery.data?.revisions ?? [];

  if (footerQuery.isLoading && !hydrated) {
    return (
      <SurfaceCard className="p-8 text-sm text-[#A49B93]">
        Loading Footer Management CMS workspace...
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
              Footer Management CMS
            </h2>
            {hasUnpublishedChanges ? (
              <Badge variant="amber">Unpublished Draft Changes</Badge>
            ) : (
              <Badge variant="emerald">Live & Synced</Badge>
            )}
            {isDirtyVsDraft && <Badge variant="default">Unsaved Edits</Badge>}
          </div>
          <p className="text-xs text-[#A49B93]">
            Manage PlayGrid&apos;s 3D mascot showcase, dimensional navigation links & role visibility, multiplayer panel, social accounts, and copyright bar.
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
            ['hero', 'Hero & CTAs'],
            ['scene', '3D Mascot Scene'],
            ['navigation', `Navigation (${draft.navGroups.length})`],
            ['multiplayer', 'Multiplayer Panel'],
            ['social', 'Legal & Social'],
            ['general', 'General Brand'],
            ['appearance', 'Appearance'],
            ['history', `Revisions (${revisions.length})`],
          ] as Array<[FooterTab, string]>
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer border transition-all ${
              activeTab === tabId
                ? 'bg-[#6E3218] text-[#F5F2EF] border-[#A75A32]/70'
                : 'bg-[#141210] text-[#A49B93] border-[#29221D] hover:text-[#F5F2EF]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* HERO TAB */}
      {activeTab === 'hero' && (
        <SurfaceCard className="p-6 space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Eyebrow Badge</label>
              <Input value={draft.heroEyebrow} onChange={(e) => setDraft((d) => ({ ...d, heroEyebrow: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Hero Heading</label>
              <Input value={draft.heroHeading} onChange={(e) => setDraft((d) => ({ ...d, heroHeading: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Copper Highlight Words</label>
              <Input value={draft.heroHeadingHighlight} onChange={(e) => setDraft((d) => ({ ...d, heroHeadingHighlight: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Hero Description</label>
            <Input value={draft.heroDescription} onChange={(e) => setDraft((d) => ({ ...d, heroDescription: e.target.value }))} />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-[#08090B] border border-[#29221D] space-y-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF]">
                <input type="checkbox" checked={draft.primaryCtaVisible} onChange={(e) => setDraft((d) => ({ ...d, primaryCtaVisible: e.target.checked }))} className="accent-[#A75A32]" />
                Show Primary CTA
              </label>
              <Input value={draft.primaryCtaLabel} onChange={(e) => setDraft((d) => ({ ...d, primaryCtaLabel: e.target.value }))} placeholder="Label" className="text-xs" />
              <Input value={draft.primaryCtaHref} onChange={(e) => setDraft((d) => ({ ...d, primaryCtaHref: e.target.value }))} placeholder="/games" className="text-xs" />
            </div>
            <div className="p-3.5 rounded-xl bg-[#08090B] border border-[#29221D] space-y-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF]">
                <input type="checkbox" checked={draft.secondaryCtaVisible} onChange={(e) => setDraft((d) => ({ ...d, secondaryCtaVisible: e.target.checked }))} className="accent-[#A75A32]" />
                Show Secondary CTA
              </label>
              <Input value={draft.secondaryCtaLabel} onChange={(e) => setDraft((d) => ({ ...d, secondaryCtaLabel: e.target.value }))} placeholder="Label" className="text-xs" />
              <Input value={draft.secondaryCtaHref} onChange={(e) => setDraft((d) => ({ ...d, secondaryCtaHref: e.target.value }))} placeholder="/#play-with-friends" className="text-xs" />
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* 3D MASCOT SCENE TAB */}
      {activeTab === 'scene' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-[#F5F2EF]">3D Mascot, Controller & Accessories</h3>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
              <input type="checkbox" checked={draft.enableAnimations} onChange={(e) => setDraft((d) => ({ ...d, enableAnimations: e.target.checked }))} className="accent-[#A75A32]" />
              Enable Idle Motion
            </label>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(
              [
                ['mascotArtwork', 'Mascot 3D Artwork'],
                ['controllerArtwork', 'Floating Controller'],
                ['accessoryArtwork', 'Floating Accessories'],
                ['mobileArtwork', 'Mobile Mascot Crop'],
              ] as Array<[UploadSlot, string]>
            ).map(([slot, label]) => (
              <div key={slot} className="rounded-xl bg-[#08090B] border border-[#29221D] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#F5F2EF]">{label}</span>
                  <button type="button" onClick={() => setMediaTargetSlot(mediaTargetSlot === slot ? null : slot)} className="text-[11px] font-bold text-[#A75A32] hover:underline cursor-pointer inline-flex items-center gap-1">
                    <ImageIcon className="w-3 h-3" /> Library
                  </button>
                </div>
                <div className="h-20 rounded-lg bg-[#141210] border border-[#29221D] flex items-center justify-center p-1.5">
                  <img src={getSlotValue(slot)} alt={label} className="max-h-full w-auto object-contain" />
                </div>
                <Input value={getSlotValue(slot)} onChange={(e) => applyAssetToSlot(slot, e.target.value)} className="text-xs" />
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer">
                  <Upload className="w-3 h-3 text-[#A75A32]" />
                  <span>Upload</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleUploadImage(slot, f); }} />
                </label>
              </div>
            ))}
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Scene Size</label>
              <select value={draft.imageSize} onChange={(e) => setDraft((d) => ({ ...d, imageSize: e.target.value as SiteFooterConfig['imageSize'] }))} className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]">
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="large">Large Showcase</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Animation Intensity</label>
              <select value={draft.animationIntensity} onChange={(e) => setDraft((d) => ({ ...d, animationIntensity: e.target.value as SiteFooterConfig['animationIntensity'] }))} className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]">
                <option value="minimal">Minimal</option>
                <option value="calm">Calm Breathing</option>
                <option value="lively">Lively Float</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Scene Lighting Aura</label>
              <select value={draft.sceneBackground} onChange={(e) => setDraft((d) => ({ ...d, sceneBackground: e.target.value as SiteFooterConfig['sceneBackground'] }))} className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]">
                <option value="obsidian-glow">Obsidian Glow</option>
                <option value="bronze-studio">Bronze Studio Rim</option>
                <option value="matte-dark">Matte Dark</option>
              </select>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* NAVIGATION TAB */}
      {activeTab === 'navigation' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F5F2EF]">Footer Navigation Groups & Security Visibility</h3>
            <Button variant="secondary" size="sm" onClick={addNavGroup}>
              <Plus className="w-3.5 h-3.5" /> Add Group
            </Button>
          </div>
          <div className="space-y-4">
            {draft.navGroups.map((g, gIdx) => (
              <div key={g.id} className="rounded-xl bg-[#08090B] border border-[#29221D] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <Input value={g.title} onChange={(e) => updateGroup(gIdx, { title: e.target.value })} className="max-w-xs text-xs font-bold" />
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => addLinkToGroup(gIdx)}>
                      <Plus className="w-3 h-3" /> Add Link
                    </Button>
                    {draft.navGroups.length > 1 && (
                      <button type="button" onClick={() => setDraft((d) => ({ ...d, navGroups: d.navGroups.filter((_, i) => i !== gIdx) }))} className="p-1.5 rounded-lg bg-[#141210] border border-[#29221D] text-[#A49B93] hover:text-[#A75A32] cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  {g.links.map((lnk, lIdx) => (
                    <div key={lnk.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <label className="sm:col-span-1 inline-flex items-center gap-1 text-[11px] text-[#A49B93] cursor-pointer">
                        <input type="checkbox" checked={lnk.enabled} onChange={(e) => updateLink(gIdx, lIdx, { enabled: e.target.checked })} className="accent-[#A75A32]" />
                        On
                      </label>
                      <Input value={lnk.label} onChange={(e) => updateLink(gIdx, lIdx, { label: e.target.value })} className="sm:col-span-3 text-xs" />
                      <Input value={lnk.href} onChange={(e) => updateLink(gIdx, lIdx, { href: e.target.value })} className="sm:col-span-4 text-xs" />
                      <select value={lnk.visibilityRule} onChange={(e) => updateLink(gIdx, lIdx, { visibilityRule: e.target.value as FooterNavLinkItem['visibilityRule'] })} className="sm:col-span-2 h-9 px-2 rounded-lg bg-[#141210] border border-[#29221D] text-[11px] text-[#F5F2EF]">
                        <option value="always">Always</option>
                        <option value="authenticated">Logged In</option>
                        <option value="guest">Guests Only</option>
                        <option value="admin">Admins Only</option>
                      </select>
                      <div className="sm:col-span-2 flex items-center justify-end gap-1">
                        <button type="button" onClick={() => moveLink(gIdx, lIdx, -1)} className="p-1 rounded bg-[#141210] text-[#A49B93] cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                        <button type="button" onClick={() => moveLink(gIdx, lIdx, 1)} className="p-1 rounded bg-[#141210] text-[#A49B93] cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                        <button type="button" onClick={() => removeLink(gIdx, lIdx)} className="p-1 rounded bg-[#141210] text-[#A49B93] hover:text-[#A75A32] cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* MULTIPLAYER FEATURE PANEL TAB */}
      {activeTab === 'multiplayer' && (
        <SurfaceCard className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F5F2EF]">Jump Into a Match Feature Panel</h3>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
              <input type="checkbox" checked={draft.multiplayerPanel.visible} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, visible: e.target.checked } }))} className="accent-[#A75A32]" />
              Panel Visible
            </label>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Input value={draft.multiplayerPanel.eyebrow} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, eyebrow: e.target.value } }))} placeholder="Eyebrow" />
            <Input value={draft.multiplayerPanel.heading} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, heading: e.target.value } }))} placeholder="Heading" />
            <Input value={draft.multiplayerPanel.trophyArtwork} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, trophyArtwork: e.target.value } }))} placeholder="Trophy URL" />
          </div>
          <Input value={draft.multiplayerPanel.description} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, description: e.target.value } }))} placeholder="Description" />
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Input value={draft.multiplayerPanel.primaryButtonLabel} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, primaryButtonLabel: e.target.value } }))} className="text-xs" />
              <Input value={draft.multiplayerPanel.primaryButtonHref} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, primaryButtonHref: e.target.value } }))} className="text-xs" />
            </div>
            <div className="space-y-2">
              <Input value={draft.multiplayerPanel.secondaryButtonLabel} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, secondaryButtonLabel: e.target.value } }))} className="text-xs" />
              <Input value={draft.multiplayerPanel.secondaryButtonHref} onChange={(e) => setDraft((d) => ({ ...d, multiplayerPanel: { ...d.multiplayerPanel, secondaryButtonHref: e.target.value } }))} className="text-xs" />
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* LEGAL & SOCIAL TAB */}
      {activeTab === 'social' && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#F5F2EF]">Legal Bottom Links</h3>
            {draft.legalLinks.map((leg, i) => (
              <div key={leg.id} className="grid grid-cols-12 gap-2 items-center">
                <label className="col-span-2 inline-flex items-center gap-1.5 text-xs text-[#F5F2EF]">
                  <input type="checkbox" checked={leg.enabled} onChange={(e) => setDraft((d) => ({ ...d, legalLinks: d.legalLinks.map((x, idx) => idx === i ? { ...x, enabled: e.target.checked } : x) }))} className="accent-[#A75A32]" /> On
                </label>
                <Input value={leg.label} onChange={(e) => setDraft((d) => ({ ...d, legalLinks: d.legalLinks.map((x, idx) => idx === i ? { ...x, label: e.target.value } : x) }))} className="col-span-4 text-xs" />
                <Input value={leg.href} onChange={(e) => setDraft((d) => ({ ...d, legalLinks: d.legalLinks.map((x, idx) => idx === i ? { ...x, href: e.target.value } : x) }))} className="col-span-6 text-xs" />
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#29221D] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#F5F2EF]">Configured Social Media Accounts</h3>
                <p className="text-xs text-[#A49B93]">Only enabled social accounts appear in the bottom bar.</p>
              </div>
              <Button variant="secondary" size="sm" onClick={addSocialAccount}>
                <Plus className="w-3.5 h-3.5" /> Add Social Account
              </Button>
            </div>
            {draft.socialLinks.map((soc, i) => (
              <div key={soc.id} className="grid grid-cols-12 gap-2 items-center">
                <label className="col-span-1 inline-flex items-center gap-1 text-xs text-[#F5F2EF]">
                  <input type="checkbox" checked={soc.enabled} onChange={(e) => setDraft((d) => ({ ...d, socialLinks: d.socialLinks.map((x, idx) => idx === i ? { ...x, enabled: e.target.checked } : x) }))} className="accent-[#A75A32]" />
                </label>
                <select value={soc.platform} onChange={(e) => setDraft((d) => ({ ...d, socialLinks: d.socialLinks.map((x, idx) => idx === i ? { ...x, platform: e.target.value as FooterSocialAccountConfig['platform'] } : x) }))} className="col-span-2 h-9 px-2 rounded-lg bg-[#08090B] border border-[#29221D] text-xs text-[#F5F2EF]">
                  <option value="discord">Discord</option>
                  <option value="youtube">YouTube</option>
                  <option value="twitch">Twitch</option>
                  <option value="github">GitHub</option>
                  <option value="x">X</option>
                  <option value="globe">Website</option>
                </select>
                <Input value={soc.label} onChange={(e) => setDraft((d) => ({ ...d, socialLinks: d.socialLinks.map((x, idx) => idx === i ? { ...x, label: e.target.value } : x) }))} className="col-span-3 text-xs" />
                <Input value={soc.url} onChange={(e) => setDraft((d) => ({ ...d, socialLinks: d.socialLinks.map((x, idx) => idx === i ? { ...x, url: e.target.value } : x) }))} className="col-span-5 text-xs" />
                <button type="button" onClick={() => setDraft((d) => ({ ...d, socialLinks: d.socialLinks.filter((_, idx) => idx !== i) }))} className="col-span-1 p-1.5 rounded bg-[#08090B] text-[#A49B93] hover:text-[#A75A32] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* GENERAL TAB */}
      {activeTab === 'general' && (
        <SurfaceCard className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-[#F5F2EF]">General Footer Brand & Copyright</h3>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F5F2EF] cursor-pointer">
              <input type="checkbox" checked={draft.isEnabled} onChange={(e) => setDraft((d) => ({ ...d, isEnabled: e.target.checked }))} className="accent-[#A75A32]" />
              Footer Enabled
            </label>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Input value={draft.brandName} onChange={(e) => setDraft((d) => ({ ...d, brandName: e.target.value }))} placeholder="Brand Name" />
            <Input value={draft.tagline} onChange={(e) => setDraft((d) => ({ ...d, tagline: e.target.value }))} placeholder="Tagline" />
            <Input value={draft.copyrightText} onChange={(e) => setDraft((d) => ({ ...d, copyrightText: e.target.value }))} placeholder="Copyright text" />
            <select value={draft.copyrightYearMode} onChange={(e) => setDraft((d) => ({ ...d, copyrightYearMode: e.target.value as 'auto' | 'custom' }))} className="h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs font-semibold text-[#F5F2EF]">
              <option value="auto">Dynamic Current Year</option>
              <option value="custom">Custom Year</option>
            </select>
          </div>
        </SurfaceCard>
      )}

      {/* APPEARANCE TAB */}
      {activeTab === 'appearance' && (
        <SurfaceCard className="p-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Footer Background</label>
            <select value={draft.footerBackground} onChange={(e) => setDraft((d) => ({ ...d, footerBackground: e.target.value as SiteFooterConfig['footerBackground'] }))} className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs text-[#F5F2EF]">
              <option value="obsidian">Obsidian (#08090B)</option>
              <option value="charcoal">Charcoal (#100F0D)</option>
              <option value="gradient-bronze">Dark Bronze Studio</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Footer Spacing</label>
            <select value={draft.footerSpacing} onChange={(e) => setDraft((d) => ({ ...d, footerSpacing: e.target.value as SiteFooterConfig['footerSpacing'] }))} className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs text-[#F5F2EF]">
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="spacious">Spacious</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Nav Link Spacing</label>
            <select value={draft.navSpacing} onChange={(e) => setDraft((d) => ({ ...d, navSpacing: e.target.value as SiteFooterConfig['navSpacing'] }))} className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs text-[#F5F2EF]">
              <option value="tight">Tight</option>
              <option value="balanced">Balanced</option>
              <option value="airy">Airy</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#A49B93] mb-1.5">Border Intensity</label>
            <select value={draft.borderIntensity} onChange={(e) => setDraft((d) => ({ ...d, borderIntensity: e.target.value as SiteFooterConfig['borderIntensity'] }))} className="w-full h-10 px-3 rounded-xl bg-[#08090B] border border-[#29221D] text-xs text-[#F5F2EF]">
              <option value="subtle">Subtle</option>
              <option value="balanced">Balanced</option>
              <option value="bold">Copper Rim</option>
            </select>
          </div>
        </SurfaceCard>
      )}

      {/* REVISIONS TAB */}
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
                <div key={rev.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#08090B] border border-[#29221D]">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#F5F2EF]">
                      {rev.config.heroHeading} <span className="text-[#A75A32]">({rev.savedBy})</span>
                    </div>
                    <div className="text-[11px] text-[#A49B93]">
                      {new Date(rev.savedAt).toLocaleString()}
                      {rev.note ? ` — ${rev.note}` : ''}
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => void handleRestore(rev.id)} disabled={busyAction !== null}>
                    <RotateCcw className="w-3.5 h-3.5" /> Restore to Draft
                  </Button>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      )}

      {/* MEDIA LIBRARY */}
      {mediaTargetSlot !== null && (
        <SurfaceCard className="p-5 space-y-3 border-[#A75A32]/60">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#A75A32]">Media Library Picker</span>
            <button type="button" onClick={() => setMediaTargetSlot(null)} className="text-xs font-bold text-[#A49B93] hover:text-[#F5F2EF] cursor-pointer">Close</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              '/footer/footer-mascot-desktop.webp',
              '/footer/footer-mascot-mobile.webp',
              '/footer/footer-controller.webp',
              '/footer/footer-accessories.webp',
              '/footer/footer-trophy.webp',
              ...mediaAssets.map((a) => a.url),
            ]
              .filter((v, i, a) => a.indexOf(v) === i)
              .map((url) => (
                <button key={url} type="button" onClick={() => { applyAssetToSlot(mediaTargetSlot, url); setMediaTargetSlot(null); }} className="p-2 rounded-xl bg-[#08090B] border border-[#29221D] hover:border-[#A75A32] cursor-pointer text-left space-y-1">
                  <div className="h-14 flex items-center justify-center"><img src={url} alt={url} className="max-h-full w-auto object-contain" /></div>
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
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#F5F2EF]">Live Footer Preview</span>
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
                  previewDevice === mode ? 'bg-[#6E3218] text-[#F5F2EF]' : 'text-[#A49B93] hover:text-[#F5F2EF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={`mx-auto rounded-2xl border border-[#29221D] overflow-hidden ${previewDevice === 'mobile' ? 'max-w-[390px]' : previewDevice === 'tablet' ? 'max-w-[780px]' : 'w-full'}`}>
          <Footer configOverride={draft} isPreview previewDevice={previewDevice} />
        </div>
      </SurfaceCard>
    </div>
  );
}
