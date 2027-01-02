import gsap from 'gsap';
import { MARBLE_LEVELS, getLevelsByWorld } from '../config/levels.js';
import { MARBLE_SKINS } from '../config/skins.js';
import { MARBLE_WORLDS } from '../config/worlds.js';
import type {
  MarbleHudData,
  MarbleProgressState,
  MarbleRunResult,
  MarbleSettings,
  MarbleSkinId,
  MarbleWorldStyle,
} from '../types.js';

export interface MarbleUICallbacks {
  onPreviewLevel: (levelId: number) => void;
  onStartLevel: (levelId: number) => void;
  onPause: () => void;
  onResume: () => void;
  onRestartCheckpoint: () => void;
  onRestartLevel: () => void;
  onResetCamera: () => void;
  onOpenWorldMap: () => void;
  onSelectSkin: (skinId: MarbleSkinId) => { ok: boolean; reason?: string };
  onUpdateSettings: (patch: Partial<MarbleSettings>) => void;
  onResetSettings: () => MarbleSettings;
  onTouchControl: (moveX: number, moveZ: number, jump: boolean) => void;
}

const STYLE_ID = 'marble-rush-aaa-ui-v4';

function injectMarbleStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .mr-overlay {
      position: absolute; inset: 0; z-index: 20; pointer-events: none;
      font-family: "Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif;
      color: #F8FAFC; user-select: none; -webkit-user-select: none; overflow: hidden;
    }
    .mr-pe { pointer-events: auto; }
    .mr-pill-glass {
      background: linear-gradient(155deg, rgba(14, 28, 52, 0.88), rgba(7, 13, 28, 0.92));
      border: 1px solid rgba(56, 189, 248, 0.3);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 14px 36px -12px rgba(2, 6, 23, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.12);
    }
    .mr-modal-backdrop {
      position: absolute; inset: 0; z-index: 40; pointer-events: auto;
      display: flex; align-items: center; justify-content: center; padding: 14px;
      background:
        radial-gradient(ellipse 75% 50% at 50% 22%, rgba(56, 189, 248, 0.2), transparent 72%),
        rgba(4, 9, 22, 0.78);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      overflow-y: auto;
    }
    .mr-modal-card {
      position: relative; width: 100%; border-radius: 26px; overflow: hidden;
      background:
        linear-gradient(160deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 34%),
        linear-gradient(165deg, rgba(14, 34, 62, 0.94) 0%, rgba(7, 14, 30, 0.97) 100%);
      border: 1px solid rgba(56, 189, 248, 0.42);
      box-shadow:
        0 28px 64px -16px rgba(2, 6, 23, 0.88),
        inset 0 1px 0 rgba(255, 255, 255, 0.24);
      max-height: calc(100% - 8px);
      overflow-y: auto;
    }
    .mr-modal-top-shine {
      position: absolute; top: 0; left: 10%; right: 10%; height: 2px; pointer-events: none;
      background: linear-gradient(90deg, transparent, #38BDF8, #FACC15, transparent);
    }
    .mr-btn {
      pointer-events: auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      border-radius: 16px; border: 1px solid rgba(148, 163, 184, 0.28);
      font-weight: 900; font-size: 13px; letter-spacing: 0.05em; text-transform: uppercase;
      cursor: pointer; padding: 11px 18px;
      transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), filter 0.14s ease, box-shadow 0.14s ease;
    }
    .mr-btn:hover:not(:disabled) { transform: translateY(-2px); filter: brightness(1.08); }
    .mr-btn:active:not(:disabled) { transform: translateY(1px); }
    .mr-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .mr-btn-play {
      background: linear-gradient(180deg, #38BDF8 0%, #0284C7 100%);
      color: #031525; border-color: rgba(186, 230, 253, 0.82);
      box-shadow: 0 5px 0 #075985, 0 14px 26px -6px rgba(56, 189, 248, 0.55), inset 0 1px 0 rgba(255,255,255,0.55);
    }
    .mr-btn-emerald {
      background: linear-gradient(180deg, #34D399 0%, #059669 100%);
      color: #032219; border-color: rgba(167, 243, 208, 0.82);
      box-shadow: 0 5px 0 #065F46, 0 14px 26px -6px rgba(16, 185, 129, 0.5), inset 0 1px 0 rgba(255,255,255,0.52);
    }
    .mr-btn-orange {
      background: linear-gradient(180deg, #FB923C 0%, #EA580C 100%);
      color: #FFF7ED; border-color: rgba(254, 215, 170, 0.72);
      box-shadow: 0 5px 0 #9A3412, 0 12px 24px -6px rgba(249, 115, 22, 0.5), inset 0 1px 0 rgba(255,255,255,0.35);
    }
    .mr-btn-slate {
      background: rgba(15, 29, 54, 0.88); color: #E2E8F0;
      border-color: rgba(56, 189, 248, 0.28);
      box-shadow: 0 4px 0 rgba(4, 9, 20, 0.75);
    }
    .mr-btn-ghost {
      background: transparent; color: #94A3B8; border-color: transparent;
      box-shadow: none; font-size: 12px; padding: 8px 12px;
    }
    .mr-btn-ghost:hover:not(:disabled) { color: #38BDF8; filter: none; }

    /* Integrated Telemetry Ledger */
    .mr-ledger {
      border-radius: 18px; background: rgba(5, 11, 24, 0.72);
      border: 1px solid rgba(56, 189, 248, 0.22);
      box-shadow: inset 0 2px 10px rgba(0,0,0,0.45);
      overflow: hidden;
    }
    .mr-ledger-head {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 12px 16px;
    }
    .mr-ledger-foot {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
      border-top: 1px solid rgba(148, 163, 184, 0.16);
      background: rgba(15, 34, 62, 0.35);
    }
    .mr-ledger-cell {
      padding: 9px 10px; text-align: center;
      border-right: 1px solid rgba(148, 163, 184, 0.14);
    }
    .mr-ledger-cell:last-child { border-right: none; }

    /* Minimalistic 3D Control Buttons */
    .mr-ctrl-3d {
      pointer-events: auto; display: inline-flex; align-items: center; justify-content: center;
      min-width: 52px; height: 50px; padding: 0 14px; border-radius: 16px;
      background: linear-gradient(180deg, rgba(24, 48, 84, 0.92), rgba(10, 22, 42, 0.96));
      border: 1px solid rgba(56, 189, 248, 0.45);
      color: #F8FAFC; font-weight: 900; font-size: 12px; letter-spacing: 0.06em;
      box-shadow: 0 5px 0 rgba(3, 12, 28, 0.92), 0 10px 20px -6px rgba(2, 6, 23, 0.72), inset 0 1px 0 rgba(255,255,255,0.22);
      cursor: pointer; touch-action: none;
    }
    .mr-ctrl-3d:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(3, 12, 28, 0.92); }
    .mr-ctrl-3d--accent {
      background: linear-gradient(180deg, #06B6D4 0%, #0284C7 100%);
      color: #031525; border-color: rgba(186, 230, 253, 0.85);
      box-shadow: 0 5px 0 #075985, 0 10px 20px -6px rgba(6, 182, 212, 0.52);
    }
    .mr-ctrl-3d--jump {
      background: linear-gradient(180deg, #FACC15 0%, #F97316 100%);
      color: #1C1003; border-color: rgba(254, 240, 138, 0.88);
      box-shadow: 0 5px 0 #9A3412, 0 10px 20px -6px rgba(249, 115, 22, 0.52);
    }

    @media (max-width: 640px) {
      .mr-ctrl-3d { min-width: 44px; height: 44px; padding: 0 10px; font-size: 11px; border-radius: 13px; }
      .mr-hud-hide-sm { display: none !important; }
      .mr-worlds-grid { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 5px !important; }
      .mr-map-wrap { padding: 10px !important; overflow-y: auto !important; }
      .mr-map-dock { padding: 9px 10px !important; gap: 7px !important; border-radius: 18px !important; }
      .mr-pick-svg svg { width: 46px !important; height: 24px !important; }
      .mr-play-btn { width: 100% !important; min-width: 0 !important; padding: 11px 14px !important; }
    }
  `;
  document.head.appendChild(s);
}

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderWorldEmblem(style: MarbleWorldStyle, accent: string, size = 28): string {
  switch (style) {
    case 'sky':
      return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none"><path d="M8 21L18 14L28 21L18 28L8 21Z" fill="#10B981"/><path d="M10 22L18 28L26 22L18 33L10 22Z" fill="#38BDF8"/><circle cx="18" cy="11" r="5" fill="#FACC15"/></svg>`;
    case 'neon':
      return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none"><rect x="7" y="10" width="6" height="20" rx="1.5" fill="#1E293B" stroke="${accent}" stroke-width="1.6"/><rect x="15" y="5" width="7" height="25" rx="1.5" fill="#0F172A" stroke="${accent}" stroke-width="1.8"/><rect x="24" y="13" width="5" height="17" rx="1.5" fill="#1E293B" stroke="#FB7185" stroke-width="1.6"/></svg>`;
    case 'lava':
      return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none"><path d="M5 29L14 11L20 18L25 13L31 29H5Z" fill="#451A14" stroke="#F97316" stroke-width="1.7"/><path d="M14 18L18 29L22 21" stroke="#FACC15" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'crystal':
      return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none"><polygon points="18,4 28,15 18,32 8,15" fill="#8B5CF6" fill-opacity="0.9" stroke="#E9D5FF" stroke-width="1.5"/><polygon points="18,4 24,15 18,32" fill="#38BDF8" fill-opacity="0.35"/></svg>`;
    case 'jungle':
      return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none"><polygon points="6,29 18,8 30,29" fill="#10B981" stroke="#FACC15" stroke-width="1.6"/><rect x="14" y="19" width="8" height="10" fill="#065F46"/><circle cx="18" cy="9" r="3" fill="#F97316"/></svg>`;
    case 'arctic':
      return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none"><polygon points="4,29 13,10 19,20 25,8 32,29" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.6"/></svg>`;
  }
}

function renderMiniCoursePreview(levelId: number, accent: string): string {
  const pathVariant = levelId % 3;
  const d =
    pathVariant === 0
      ? 'M8 32 C18 32, 22 14, 34 14 C46 14, 52 28, 66 12'
      : pathVariant === 1
        ? 'M8 28 L26 22 L42 28 L66 12'
        : 'M8 14 C22 14, 24 30, 38 28 C52 26, 54 12, 66 16';
  return `<svg width="74" height="40" viewBox="0 0 74 42" fill="none" aria-hidden="true">
    <rect width="74" height="42" rx="9" fill="#061224"/>
    <path d="${d}" stroke="rgba(148,163,184,0.28)" stroke-width="8" stroke-linecap="round"/>
    <path d="${d}" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="11" cy="${pathVariant === 2 ? 14 : 30}" r="3.5" fill="#FACC15"/>
    <circle cx="65" cy="${pathVariant === 2 ? 16 : 12}" r="4" fill="#10B981"/>
  </svg>`;
}

function starSvg(filled: boolean, size = 34): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? '#FACC15' : 'rgba(148,163,184,0.22)'}" stroke="${filled ? '#FEF08A' : 'rgba(148,163,184,0.45)'}" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.2 1.2-6.5-4.8-4.6 6.6-.9z"/></svg>`;
}

function trophy3DSvg(accent: string): string {
  return `<svg width="72" height="72" viewBox="0 0 76 76" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="mrTrAura" cx="50%" cy="42%" r="50%">
        <stop offset="0%" stop-color="#FACC15" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#040916" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="mrTrCup" x1="20" y1="12" x2="56" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FEF08A"/>
        <stop offset="48%" stop-color="#FACC15"/>
        <stop offset="100%" stop-color="#F97316"/>
      </linearGradient>
    </defs>
    <circle cx="38" cy="34" r="34" fill="url(#mrTrAura)"/>
    <path d="M22 18h-7c0 11 4.5 16 9 16M54 18h7c0 11-4.5 16-9 16" stroke="#FACC15" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M22 12h32v18c0 9-7.16 16.5-16 16.5S22 39 22 30V12z" fill="url(#mrTrCup)" stroke="#FEF9C3" stroke-width="1.5"/>
    <polygon points="38,20 44,28 38,36 32,28" fill="${accent}" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1.1"/>
    <rect x="33.5" y="46.5" width="9" height="9" rx="1.5" fill="#EA580C"/>
    <rect x="22" y="55" width="32" height="8" rx="3" fill="#0F172A" stroke="#38BDF8" stroke-width="1.4"/>
  </svg>`;
}

function failCrestSvg(): string {
  return `<svg width="60" height="60" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <circle cx="32" cy="32" r="26" fill="rgba(249,115,22,0.16)" stroke="#FB923C" stroke-width="2.2"/>
    <path d="M23 23l18 18M41 23L23 41" stroke="#FACC15" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`;
}

export class MarbleUI {
  private root: HTMLDivElement;
  private selectedWorldId = 1;
  private selectedLevelId = 1;
  private showSkinsModal = false;
  private showSettingsModal = false;
  private showInstructionsModal = false;
  private confirmAction: 'restart' | 'exit' | null = null;
  private skinErrorMsg = '';

  private hudScoreEl: HTMLElement | null = null;
  private hudRankEl: HTMLElement | null = null;
  private hudGemsEl: HTMLElement | null = null;
  private hudSpeedEl: HTMLElement | null = null;
  private hudSpeedBarEl: HTMLElement | null = null;
  private hudCpEl: HTMLElement | null = null;
  private hudProgBarEl: HTMLElement | null = null;
  private hudProgTxtEl: HTMLElement | null = null;
  private hudPowersEl: HTMLElement | null = null;
  private hudToastEl: HTMLElement | null = null;
  private toastTimeout: ReturnType<typeof setTimeout> | null = null;
  private countTween: gsap.core.Tween | null = null;

  constructor(private container: HTMLElement, private cb: MarbleUICallbacks) {
    injectMarbleStyles();
    this.root = document.createElement('div');
    this.root.className = 'mr-overlay';
    container.appendChild(this.root);
  }

  private clearHudRefs(): void {
    this.hudScoreEl = null;
    this.hudRankEl = null;
    this.hudGemsEl = null;
    this.hudSpeedEl = null;
    this.hudSpeedBarEl = null;
    this.hudCpEl = null;
    this.hudProgBarEl = null;
    this.hudProgTxtEl = null;
    this.hudPowersEl = null;
    this.hudToastEl = null;
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
    if (this.countTween) {
      this.countTween.kill();
      this.countTween = null;
    }
  }

  public showToast(text: string, accentHex = '#38BDF8'): void {
    if (!this.hudToastEl) return;
    this.hudToastEl.textContent = text;
    this.hudToastEl.style.borderColor = `${accentHex}99`;
    this.hudToastEl.style.color = accentHex;
    this.hudToastEl.style.display = 'inline-block';
    gsap.fromTo(this.hudToastEl, { opacity: 0, y: 10, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out' });
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      if (this.hudToastEl) this.hudToastEl.style.display = 'none';
    }, 1500);
  }

  public renderWorldMap(
    progress: MarbleProgressState,
    settings: MarbleSettings,
    worldUnlockedFn: (wId: number) => boolean
  ): void {
    this.clearHudRefs();

    if (this.showSkinsModal) {
      this.root.style.pointerEvents = 'auto';
      this.renderSkinsModal(progress, settings, worldUnlockedFn);
      return;
    }
    if (this.showSettingsModal) {
      this.root.style.pointerEvents = 'auto';
      this.renderSettingsModal(progress, settings, () => {
        this.showSettingsModal = false;
        this.renderWorldMap(progress, settings, worldUnlockedFn);
      });
      return;
    }
    if (this.showInstructionsModal) {
      this.root.style.pointerEvents = 'auto';
      this.renderHowToModal(() => {
        this.showInstructionsModal = false;
        this.renderWorldMap(progress, settings, worldUnlockedFn);
      });
      return;
    }

    this.root.style.pointerEvents = 'none';
    const activeWorld = MARBLE_WORLDS.find((w) => w.id === this.selectedWorldId) ?? MARBLE_WORLDS[0];
    const worldLevels = getLevelsByWorld(activeWorld.id);
    if (!worldLevels.some((l) => l.id === this.selectedLevelId)) {
      const unlockedInWorld = worldLevels.filter((l) => l.id <= progress.unlockedLevelId);
      this.selectedLevelId = (unlockedInWorld[unlockedInWorld.length - 1] ?? worldLevels[0]).id;
    }
    const activeLevel = worldLevels.find((l) => l.id === this.selectedLevelId) ?? worldLevels[0];
    const activeSkin = MARBLE_SKINS.find((s) => s.id === progress.selectedSkin) ?? MARBLE_SKINS[0];
    const canPlaySelected = activeLevel.id <= progress.unlockedLevelId;

    this.root.innerHTML = `
      <div class="mr-map-wrap" style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:14px 16px;pointer-events:none;">
        <!-- Floating Top Ribbon -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div class="mr-pill-glass mr-pe" style="display:flex;align-items:center;gap:10px;padding:7px 13px;border-radius:16px;border-color:${activeWorld.accentHex}66;">
            ${renderWorldEmblem(activeWorld.style, activeWorld.accentHex, 26)}
            <div>
              <div style="font-size:15px;font-weight:900;letter-spacing:-0.01em;">MARBLE RUSH <span style="color:${activeWorld.accentHex};">3D</span></div>
              <div style="font-size:11px;font-weight:800;color:#CBD5E1;">${escapeHtml(activeWorld.name)} &bull; <span style="color:${activeWorld.accentHex};">${escapeHtml(activeWorld.difficultyLabel)}</span></div>
            </div>
          </div>

          <div class="mr-pe" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="mr-pill-glass" style="padding:6px 11px;border-radius:999px;font-size:12px;font-weight:900;color:#FACC15;">&#9670; ${progress.gems}</span>
            <span class="mr-pill-glass" style="padding:6px 11px;border-radius:999px;font-size:12px;font-weight:900;color:#38BDF8;">XP ${progress.xp}</span>
            <button type="button" data-act="skins" class="mr-pill-glass" style="display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border-radius:999px;border-color:${activeSkin.accentHex}66;color:#F8FAFC;font-size:12px;font-weight:900;cursor:pointer;">
              <span style="width:14px;height:14px;border-radius:99px;background:radial-gradient(circle at 30% 30%, ${activeSkin.accentHex}, ${activeSkin.baseHex});display:inline-block;box-shadow:0 0 8px ${activeSkin.accentHex};"></span>
              ${escapeHtml(activeSkin.name)}
            </button>
            <button type="button" data-act="help" class="mr-pill-glass" style="padding:6px 11px;border-radius:999px;color:#E2E8F0;font-size:12px;font-weight:900;cursor:pointer;">?</button>
            <button type="button" data-act="settings" class="mr-pill-glass" style="padding:6px 11px;border-radius:999px;color:#E2E8F0;font-size:12px;font-weight:900;cursor:pointer;">Settings</button>
          </div>
        </div>

        <!-- Bottom World & Mini-Course Dock over live 3D environment -->
        <div class="mr-pill-glass mr-pe mr-map-dock" style="width:min(860px,100%);margin:0 auto;border-radius:24px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;border-color:${activeWorld.accentHex}55;">
          <div class="mr-worlds-grid" style="display:grid;grid-template-columns:repeat(6,1fr);gap:7px;">
            ${MARBLE_WORLDS.map((w) => {
              const unlocked = worldUnlockedFn(w.id);
              const sel = w.id === activeWorld.id;
              return `
                <button type="button" data-world="${w.id}" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:7px 4px;border-radius:14px;border:1px solid ${
                  sel ? w.accentHex : 'rgba(148,163,184,0.18)'
                };background:${sel ? 'rgba(20,44,82,0.92)' : 'rgba(10,20,40,0.72)'};opacity:${
                  unlocked ? '1' : '0.52'
                };cursor:pointer;transition:transform 0.14s ease;">
                  ${renderWorldEmblem(w.style, w.accentHex, 24)}
                  <span style="font-size:11px;font-weight:900;color:#F8FAFC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">${escapeHtml(w.name)}</span>
                </button>
              `;
            }).join('')}
          </div>

          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;flex:1;min-width:220px;">
              ${worldLevels
                .map((lvl) => {
                  const unlocked = lvl.id <= progress.unlockedLevelId;
                  const rec = progress.levels[lvl.id];
                  const stars = rec?.stars ?? 0;
                  const sel = lvl.id === activeLevel.id;
                  return `
                    <button type="button" class="mr-pick-svg" ${unlocked ? '' : 'disabled'} data-pick="${lvl.id}" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px;border-radius:14px;border:1px solid ${
                      sel ? activeWorld.accentHex : unlocked ? 'rgba(148,163,184,0.22)' : 'rgba(100,116,139,0.16)'
                    };background:${sel ? '#13294B' : '#091428'};opacity:${
                      unlocked ? '1' : '0.44'
                    };cursor:${unlocked ? 'pointer' : 'not-allowed'};">
                      ${renderMiniCoursePreview(lvl.id, activeWorld.accentHex)}
                      <div style="display:flex;align-items:center;gap:4px;font-size:11px;font-weight:900;color:#FFF;">
                        <span>${String(lvl.id).padStart(2, '0')}</span>
                        <span style="font-size:10px;color:#FACC15;">${unlocked ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : 'LOCK'}</span>
                      </div>
                    </button>
                  `;
                })
                .join('')}
            </div>

            <button type="button" ${canPlaySelected ? '' : 'disabled'} data-play="${activeLevel.id}" class="mr-btn mr-btn-play mr-play-btn" style="min-width:156px;padding:15px 22px;">
              &#9654; PLAY LV.${activeLevel.id}
            </button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-world]').forEach((b) => {
      b.addEventListener('click', () => {
        this.selectedWorldId = Number((b as HTMLElement).dataset.world ?? 1);
        const wLvls = getLevelsByWorld(this.selectedWorldId);
        this.selectedLevelId = wLvls[0].id;
        this.cb.onPreviewLevel(this.selectedLevelId);
        this.renderWorldMap(progress, settings, worldUnlockedFn);
      });
    });
    this.root.querySelectorAll('[data-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        const lid = Number((b as HTMLElement).dataset.pick ?? 1);
        this.selectedLevelId = lid;
        this.cb.onPreviewLevel(lid);
        this.renderWorldMap(progress, settings, worldUnlockedFn);
      });
    });
    this.root.querySelector('[data-play]')?.addEventListener('click', () => {
      this.cb.onStartLevel(activeLevel.id);
    });
    this.root.querySelector('[data-act="skins"]')?.addEventListener('click', () => {
      this.showSkinsModal = true;
      this.skinErrorMsg = '';
      this.renderWorldMap(progress, settings, worldUnlockedFn);
    });
    this.root.querySelector('[data-act="help"]')?.addEventListener('click', () => {
      this.showInstructionsModal = true;
      this.renderWorldMap(progress, settings, worldUnlockedFn);
    });
    this.root.querySelector('[data-act="settings"]')?.addEventListener('click', () => {
      this.showSettingsModal = true;
      this.renderWorldMap(progress, settings, worldUnlockedFn);
    });
  }

  private renderSkinsModal(
    progress: MarbleProgressState,
    settings: MarbleSettings,
    worldUnlockedFn: (wId: number) => boolean
  ): void {
    this.root.innerHTML = `
      <div class="mr-modal-backdrop" role="dialog" aria-modal="true" aria-label="Marble Armory">
        <div class="mr-modal-card" style="max-width:840px;padding:22px 24px;display:flex;flex-direction:column;gap:14px;">
          <div class="mr-modal-top-shine"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:10px;font-weight:900;letter-spacing:0.14em;color:#38BDF8;text-transform:uppercase;">Marble Locker</div>
              <div style="font-size:21px;font-weight:900;">Select PBR Marble Skin</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="padding:6px 13px;border-radius:999px;background:rgba(56,189,248,0.18);color:#7DD3FC;font-size:12px;font-weight:900;">&#9670; ${progress.gems}</span>
              <button type="button" data-close="1" class="mr-btn mr-btn-slate" style="padding:8px 14px;font-size:12px;">Done</button>
            </div>
          </div>
          ${this.skinErrorMsg ? `<div style="padding:9px 13px;border-radius:12px;background:rgba(249,115,22,0.18);color:#FDBA74;font-size:12px;font-weight:800;">${escapeHtml(this.skinErrorMsg)}</div>` : ''}
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:10px;">
            ${MARBLE_SKINS.map((s) => {
              const unlocked = progress.unlockedSkins.includes(s.id);
              const selected = progress.selectedSkin === s.id;
              return `
                <div style="padding:12px;border-radius:18px;border:1px solid ${
                  selected ? s.accentHex : 'rgba(56,189,248,0.2)'
                };background:rgba(10,20,40,0.85);display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;">
                  <div style="width:52px;height:52px;border-radius:999px;background:radial-gradient(circle at 30% 28%, #FFFFFF 0%, ${s.accentHex} 24%, ${s.baseHex} 76%);box-shadow:0 0 20px ${s.accentHex}55, inset -4px -6px 10px rgba(0,0,0,0.45);"></div>
                  <div style="font-size:13px;font-weight:900;">${escapeHtml(s.name)}</div>
                  <button type="button" data-skin="${s.id}" style="width:100%;padding:7px 8px;border-radius:999px;border:none;background:${
                    selected ? '#10B981' : unlocked ? s.accentHex : '#FACC15'
                  };color:#04101D;font-size:11px;font-weight:900;cursor:pointer;">${selected ? 'EQUIPPED' : unlocked ? 'EQUIP' : `${s.costGems} GEMS`}</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
    const card = this.root.querySelector('.mr-modal-card');
    if (card) gsap.fromTo(card, { opacity: 0, scale: 0.94, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.25, ease: 'power3.out' });
    this.root.querySelector('[data-close]')?.addEventListener('click', () => {
      this.showSkinsModal = false;
      this.renderWorldMap(progress, settings, worldUnlockedFn);
    });
    this.root.querySelectorAll('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = this.cb.onSelectSkin((b as HTMLElement).dataset.skin as MarbleSkinId);
        this.skinErrorMsg = res.ok ? '' : res.reason ?? 'Locked';
        this.renderSkinsModal(progress, settings, worldUnlockedFn);
      });
    });
  }

  private renderSettingsModal(progress: MarbleProgressState, settings: MarbleSettings, onClose: () => void): void {
    this.root.innerHTML = `
      <div class="mr-modal-backdrop" role="dialog" aria-modal="true" aria-label="Marble Rush Settings">
        <div class="mr-modal-card" style="max-width:430px;padding:22px 24px;display:flex;flex-direction:column;gap:14px;">
          <div class="mr-modal-top-shine"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:10px;font-weight:900;letter-spacing:0.14em;color:#38BDF8;text-transform:uppercase;">Preferences</div>
              <div style="font-size:20px;font-weight:900;">Race Settings</div>
            </div>
            <button type="button" data-close="1" class="mr-btn mr-btn-slate" style="padding:7px 14px;font-size:12px;">Done</button>
          </div>

          <div class="mr-ledger" style="padding:14px;display:flex;flex-direction:column;gap:12px;">
            <label style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:800;">
              <span>Camera Sensitivity</span>
              <select data-cam="1" style="padding:6px 12px;border-radius:10px;background:#0F1E38;color:#FFF;border:1px solid rgba(56,189,248,0.4);">
                <option value="low" ${settings.cameraSensitivity === 'low' ? 'selected' : ''}>Low</option>
                <option value="medium" ${settings.cameraSensitivity === 'medium' ? 'selected' : ''}>Medium</option>
                <option value="high" ${settings.cameraSensitivity === 'high' ? 'selected' : ''}>High</option>
              </select>
            </label>

            <div>
              <div style="font-size:12px;font-weight:800;color:#CBD5E1;margin-bottom:6px;">Graphics Quality</div>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
                ${(['low', 'medium', 'high'] as const)
                  .map(
                    (q) =>
                      `<button type="button" data-gfx="${q}" class="mr-btn ${
                        settings.graphicsQuality === q ? 'mr-btn-play' : 'mr-btn-slate'
                      }" style="padding:7px;font-size:11px;">${q}</button>`
                  )
                  .join('')}
              </div>
            </div>

            <label style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:800;">
              <span>Sound Effects</span>
              <input type="checkbox" data-sfx="1" ${settings.sfxEnabled ? 'checked' : ''} style="width:17px;height:17px;accent-color:#10B981;" />
            </label>

            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:800;color:#CBD5E1;">
              <div style="display:flex;justify-content:space-between;">
                <span>Master Volume</span>
                <span style="color:#FACC15;"><span data-vol-lbl="1">${Math.round(settings.sfxVolume * 100)}</span>%</span>
              </div>
              <input type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume}" data-vol="1" style="accent-color:#38BDF8;" />
            </label>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <button type="button" data-reset-set="1" class="mr-btn mr-btn-ghost">Reset Default</button>
            <button type="button" data-close="1" class="mr-btn mr-btn-play">Save</button>
          </div>
        </div>
      </div>
    `;
    const card = this.root.querySelector('.mr-modal-card');
    if (card) gsap.fromTo(card, { opacity: 0, scale: 0.94, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.24, ease: 'power3.out' });
    this.root.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', onClose));
    this.root.querySelector('[data-cam]')?.addEventListener('change', (e) => {
      this.cb.onUpdateSettings({
        cameraSensitivity: (e.target as HTMLSelectElement).value as MarbleSettings['cameraSensitivity'],
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-gfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.gfx as MarbleSettings['graphicsQuality'];
        this.cb.onUpdateSettings({ graphicsQuality: q });
        this.renderSettingsModal(progress, { ...settings, graphicsQuality: q }, onClose);
      });
    });
    this.root.querySelector('[data-sfx]')?.addEventListener('change', (e) => {
      this.cb.onUpdateSettings({ sfxEnabled: (e.target as HTMLInputElement).checked });
    });
    this.root.querySelector('[data-vol]')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.cb.onUpdateSettings({ sfxVolume: val });
      const lbl = this.root.querySelector('[data-vol-lbl]');
      if (lbl) lbl.textContent = String(Math.round(val * 100));
    });
    this.root.querySelector('[data-reset-set]')?.addEventListener('click', () => {
      const reset = this.cb.onResetSettings();
      this.renderSettingsModal(progress, reset, onClose);
    });
  }

  private renderHowToModal(onClose: () => void): void {
    this.root.innerHTML = `
      <div class="mr-modal-backdrop" role="dialog" aria-modal="true" aria-label="Marble Rush Controls">
        <div class="mr-modal-card" style="max-width:500px;padding:22px 24px;display:flex;flex-direction:column;gap:14px;">
          <div class="mr-modal-top-shine"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:10px;font-weight:900;letter-spacing:0.14em;color:#38BDF8;text-transform:uppercase;">Race Guide</div>
              <div style="font-size:21px;font-weight:900;">How To Play</div>
            </div>
            <button type="button" data-close="1" class="mr-btn mr-btn-slate" style="padding:7px 14px;font-size:12px;">Back</button>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="mr-ledger" style="padding:12px;display:flex;flex-direction:column;gap:7px;font-size:12px;">
              <div style="font-size:10px;font-weight:900;color:#FACC15;letter-spacing:0.1em;">CONTROLS</div>
              <div style="display:flex;justify-content:space-between;"><span>Accelerate / Brake</span><span style="font-family:monospace;color:#38BDF8;font-weight:800;">W / S · ↑ / ↓</span></div>
              <div style="display:flex;justify-content:space-between;"><span>Steer Left / Right</span><span style="font-family:monospace;color:#34D399;font-weight:800;">A / D · ← / →</span></div>
              <div style="display:flex;justify-content:space-between;"><span>Jump</span><span style="font-family:monospace;color:#FB923C;font-weight:800;">Space</span></div>
              <div style="display:flex;justify-content:space-between;"><span>Respawn / Pause</span><span style="font-family:monospace;color:#CBD5E1;font-weight:800;">R / Esc</span></div>
            </div>
            <div class="mr-ledger" style="padding:12px;display:flex;flex-direction:column;gap:7px;font-size:11.5px;color:#CBD5E1;">
              <div style="font-size:10px;font-weight:900;color:#38BDF8;letter-spacing:0.1em;">PHYSICS &amp; TRACK</div>
              <div>Real <strong style="color:#FFF;">Rapier 3D</strong> gravity, rolling torque, friction &amp; restitution across glass, wood, metal, stone &amp; ice tracks.</div>
              <div>Collect <strong style="color:#FACC15;">Coins</strong>, <strong style="color:#38BDF8;">Boosts</strong>, <strong style="color:#C084FC;">Magnets</strong> &amp; <strong style="color:#34D399;">Shields</strong>!</div>
            </div>
          </div>

          <button type="button" data-close="1" class="mr-btn mr-btn-play" style="width:100%;">Got It</button>
        </div>
      </div>
    `;
    const card = this.root.querySelector('.mr-modal-card');
    if (card) gsap.fromTo(card, { opacity: 0, scale: 0.94, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.24, ease: 'power3.out' });
    this.root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', onClose));
  }

  public mountHud(data: MarbleHudData, isTouch: boolean): void {
    this.clearHudRefs();
    this.root.style.pointerEvents = 'none';

    this.root.innerHTML = `
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:12px 14px;">
        <!-- Top HUD: Brand, World/Level, Race Position, Score, Coins & Pause -->
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div class="mr-pill-glass" style="display:flex;align-items:center;gap:12px;padding:7px 14px;border-radius:16px;border-color:${data.worldAccent}66;">
            <div>
              <div style="font-size:9px;font-weight:900;letter-spacing:0.12em;color:${data.worldAccent};text-transform:uppercase;">
                MARBLE RUSH 3D &bull; ${escapeHtml(data.worldName)} LV.${data.levelId}
              </div>
              <div style="display:flex;align-items:baseline;gap:10px;margin-top:1px;">
                <span data-h="score" style="font-size:20px;font-weight:900;font-variant-numeric:tabular-nums;">${data.score.toLocaleString()}</span>
                <span data-h="gems" style="font-size:13px;font-weight:900;color:#FACC15;">&#9670; ${data.gemsCollected}/${data.totalGems}</span>
              </div>
            </div>
            <div style="width:1px;height:28px;background:rgba(148,163,184,0.22);"></div>
            <div style="text-align:center;">
              <div style="font-size:9px;font-weight:800;color:#94A3B8;letter-spacing:0.1em;">POS</div>
              <div data-h="rank" style="font-size:15px;font-weight:900;color:#34D399;">${data.paceRank}</div>
            </div>
          </div>

          <!-- Center Gameplay Telemetry: Speedometer + Course Progress + Checkpoints + Power-ups -->
          <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
            <div class="mr-pill-glass" style="display:flex;align-items:center;gap:12px;padding:7px 14px;border-radius:16px;">
              <div style="min-width:64px;">
                <div style="font-size:9px;font-weight:800;color:#94A3B8;">SPEED</div>
                <div data-h="speed" style="font-size:13px;font-weight:900;color:#38BDF8;font-variant-numeric:tabular-nums;">${data.speedKmh} km/h</div>
                <div style="height:3px;width:60px;border-radius:99px;background:rgba(255,255,255,0.14);margin-top:2px;overflow:hidden;">
                  <div data-h="speed-bar" style="height:100%;width:0%;background:linear-gradient(90deg,#38BDF8,#FACC15);"></div>
                </div>
              </div>
              <div style="width:1px;height:26px;background:rgba(148,163,184,0.2);"></div>
              <div>
                <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:900;margin-bottom:3px;gap:10px;">
                  <span style="color:${data.worldAccent};">COURSE</span>
                  <span data-h="prog-txt" style="color:#F8FAFC;">${data.progressPct}%</span>
                </div>
                <div style="width:108px;height:7px;border-radius:99px;background:rgba(255,255,255,0.14);overflow:hidden;">
                  <div data-h="prog-bar" style="height:100%;width:${data.progressPct}%;background:linear-gradient(90deg,${data.worldAccent},#34D399);transition:width 120ms;"></div>
                </div>
              </div>
              <div class="mr-hud-hide-sm" style="width:1px;height:26px;background:rgba(148,163,184,0.2);"></div>
              <div class="mr-hud-hide-sm" style="text-align:center;">
                <div style="font-size:9px;font-weight:800;color:#94A3B8;">CP</div>
                <div data-h="cp" style="font-size:13px;font-weight:900;color:#FACC15;">${data.checkpointIdx}/${data.totalCheckpoints}</div>
              </div>
            </div>
            <div data-h="powers" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;"></div>
          </div>

          <div class="mr-pe">
            <button type="button" data-h-pause="1" aria-label="Pause" class="mr-ctrl-3d" style="height:40px;min-width:86px;border-radius:13px;">II PAUSE</button>
          </div>
        </div>

        <!-- Dynamic Toast -->
        <div style="align-self:center;">
          <div data-h="toast" style="display:none;padding:7px 18px;border-radius:999px;background:rgba(6,14,32,0.92);border:1px solid rgba(56,189,248,0.65);font-size:12px;font-weight:900;letter-spacing:0.06em;box-shadow:0 10px 24px rgba(0,0,0,0.6);"></div>
        </div>

        <!-- Bottom Minimalistic 3D Controls -->
        ${
          isTouch
            ? `
          <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding-bottom:4px;">
            <div style="display:flex;gap:8px;">
              <button type="button" data-mb="left" class="mr-ctrl-3d" aria-label="Steer Left">&larr;</button>
              <button type="button" data-mb="right" class="mr-ctrl-3d" aria-label="Steer Right">&rarr;</button>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <button type="button" data-mb="brake" class="mr-ctrl-3d" aria-label="Brake">BRK</button>
              <button type="button" data-mb="accel" class="mr-ctrl-3d mr-ctrl-3d--accent" aria-label="Accelerate">GAS</button>
              <button type="button" data-mb="jump" class="mr-ctrl-3d mr-ctrl-3d--jump" aria-label="Jump">JMP</button>
            </div>
          </div>`
            : `
          <div style="display:flex;justify-content:space-between;align-items:center;pointer-events:none;opacity:0.88;">
            <div class="mr-pill-glass" style="padding:5px 12px;border-radius:12px;font-size:10.5px;font-weight:800;color:#CBD5E1;">
              <span style="color:#38BDF8;">WASD / ARROWS</span> Steer &bull; <span style="color:#FACC15;">SPACE</span> Jump &bull; <span style="color:#34D399;">R</span> Respawn
            </div>
            <button type="button" data-h-camreset="1" class="mr-ctrl-3d" style="height:34px;min-width:auto;padding:0 12px;font-size:10px;border-radius:11px;">C &middot; Reset Cam</button>
          </div>`
        }
      </div>
    `;

    this.hudScoreEl = this.root.querySelector('[data-h="score"]');
    this.hudRankEl = this.root.querySelector('[data-h="rank"]');
    this.hudGemsEl = this.root.querySelector('[data-h="gems"]');
    this.hudSpeedEl = this.root.querySelector('[data-h="speed"]');
    this.hudSpeedBarEl = this.root.querySelector('[data-h="speed-bar"]');
    this.hudCpEl = this.root.querySelector('[data-h="cp"]');
    this.hudProgBarEl = this.root.querySelector('[data-h="prog-bar"]');
    this.hudProgTxtEl = this.root.querySelector('[data-h="prog-txt"]');
    this.hudPowersEl = this.root.querySelector('[data-h="powers"]');
    this.hudToastEl = this.root.querySelector('[data-h="toast"]');

    this.root.querySelector('[data-h-pause]')?.addEventListener('click', () => this.cb.onPause());
    this.root.querySelector('[data-h-camreset]')?.addEventListener('click', () => this.cb.onResetCamera());

    if (isTouch) {
      this.bindMobileControls();
    }
    this.updateHud(data);
  }

  private bindMobileControls(): void {
    let mx = 0;
    let mz = 0;
    const emit = (jump = false) => this.cb.onTouchControl(mx, mz, jump);

    const bindHold = (sel: string, onDown: () => void, onUp: () => void) => {
      const btn = this.root.querySelector(sel);
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        onDown();
        emit(false);
      });
      const release = () => {
        onUp();
        emit(false);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    };

    bindHold('[data-mb="left"]', () => { mx = -1; }, () => { if (mx < 0) mx = 0; });
    bindHold('[data-mb="right"]', () => { mx = 1; }, () => { if (mx > 0) mx = 0; });
    bindHold('[data-mb="accel"]', () => { mz = 1; }, () => { if (mz > 0) mz = 0; });
    bindHold('[data-mb="brake"]', () => { mz = -1; }, () => { if (mz < 0) mz = 0; });
    this.root.querySelector('[data-mb="jump"]')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      emit(true);
    });
  }

  public updateHud(data: MarbleHudData): void {
    if (this.hudScoreEl) this.hudScoreEl.textContent = data.score.toLocaleString();
    if (this.hudRankEl) {
      this.hudRankEl.textContent = data.paceRank;
      this.hudRankEl.style.color = data.paceRank === '1ST' ? '#34D399' : data.paceRank === '2ND' ? '#FACC15' : '#FB923C';
    }
    if (this.hudGemsEl) this.hudGemsEl.textContent = `◆ ${data.gemsCollected}/${data.totalGems}`;
    if (this.hudSpeedEl) this.hudSpeedEl.textContent = `${data.speedKmh} km/h`;
    if (this.hudSpeedBarEl) this.hudSpeedBarEl.style.width = `${Math.min(100, Math.round((data.speedKmh / 100) * 100))}%`;
    if (this.hudCpEl) this.hudCpEl.textContent = `${data.checkpointIdx}/${data.totalCheckpoints}`;
    if (this.hudProgBarEl) this.hudProgBarEl.style.width = `${data.progressPct}%`;
    if (this.hudProgTxtEl) this.hudProgTxtEl.textContent = `${data.progressPct}%`;

    if (this.hudPowersEl) {
      const pills: string[] = [];
      if (data.speedBoostSec > 0) {
        pills.push(`<span style="padding:3px 10px;border-radius:999px;background:rgba(7,14,30,0.9);border:1px solid #38BDF8;color:#38BDF8;font-size:11px;font-weight:900;">BOOST ${Math.ceil(data.speedBoostSec)}s</span>`);
      }
      if (data.magnetSec > 0) {
        pills.push(`<span style="padding:3px 10px;border-radius:999px;background:rgba(7,14,30,0.9);border:1px solid #C084FC;color:#C084FC;font-size:11px;font-weight:900;">MAGNET ${Math.ceil(data.magnetSec)}s</span>`);
      }
      if (data.hasShield) {
        pills.push(`<span style="padding:3px 10px;border-radius:999px;background:rgba(7,14,30,0.9);border:1px solid #34D399;color:#34D399;font-size:11px;font-weight:900;">SHIELD</span>`);
      }
      this.hudPowersEl.innerHTML = pills.join('');
    }
  }

  public renderPause(progress: MarbleProgressState, settings: MarbleSettings): void {
    this.clearHudRefs();
    this.root.style.pointerEvents = 'auto';
    if (this.showSettingsModal) {
      this.renderSettingsModal(progress, settings, () => {
        this.showSettingsModal = false;
        this.renderPause(progress, settings);
      });
      return;
    }
    if (this.showInstructionsModal) {
      this.renderHowToModal(() => {
        this.showInstructionsModal = false;
        this.renderPause(progress, settings);
      });
      return;
    }
    if (this.confirmAction) {
      const isRestart = this.confirmAction === 'restart';
      this.root.innerHTML = `
        <div class="mr-modal-backdrop" role="dialog" aria-modal="true" aria-label="${isRestart ? 'Restart Course?' : 'Exit to Worlds?'}">
          <div class="mr-modal-card" style="max-width:380px;padding:24px;text-align:center;">
            <div class="mr-modal-top-shine"></div>
            <h2 style="margin:0 0 6px;font-size:21px;font-weight:900;">${isRestart ? 'Restart Course?' : 'Exit to World Select?'}</h2>
            <p style="margin:0 0 18px;font-size:12.5px;color:#CBD5E1;">Current run time and unbanked gems on this course will reset.</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <button type="button" data-confirm-cancel="1" class="mr-btn mr-btn-slate">Cancel</button>
              <button type="button" data-confirm-ok="1" class="mr-btn mr-btn-orange">${isRestart ? 'Restart' : 'Exit'}</button>
            </div>
          </div>
        </div>
      `;
      const card = this.root.querySelector('.mr-modal-card');
      if (card) gsap.fromTo(card, { opacity: 0, scale: 0.93 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'power3.out' });
      this.root.querySelector('[data-confirm-cancel]')?.addEventListener('click', () => {
        this.confirmAction = null;
        this.renderPause(progress, settings);
      });
      this.root.querySelector('[data-confirm-ok]')?.addEventListener('click', () => {
        const act = this.confirmAction;
        this.confirmAction = null;
        if (act === 'restart') this.cb.onRestartLevel();
        else this.cb.onOpenWorldMap();
      });
      return;
    }

    this.root.innerHTML = `
      <div class="mr-modal-backdrop" role="dialog" aria-modal="true" aria-label="Game Paused">
        <div class="mr-modal-card" style="max-width:370px;padding:24px;text-align:center;display:flex;flex-direction:column;gap:10px;">
          <div class="mr-modal-top-shine"></div>
          <div style="font-size:10px;font-weight:900;letter-spacing:0.16em;color:#38BDF8;text-transform:uppercase;">Marble Rush 3D</div>
          <h2 style="margin:0 0 6px;font-size:25px;font-weight:900;">PAUSED</h2>
          <button type="button" data-p="resume" class="mr-btn mr-btn-play">Resume</button>
          <button type="button" data-p="cp" class="mr-btn mr-btn-emerald">Respawn Checkpoint</button>
          <button type="button" data-p="restart" class="mr-btn mr-btn-slate">Restart Level</button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" data-p="settings" class="mr-btn mr-btn-slate" style="font-size:12px;">Settings</button>
            <button type="button" data-p="help" class="mr-btn mr-btn-slate" style="font-size:12px;">Controls</button>
          </div>
          <button type="button" data-p="map" class="mr-btn mr-btn-ghost">Exit to Worlds</button>
        </div>
      </div>
    `;
    const card = this.root.querySelector('.mr-modal-card');
    if (card) gsap.fromTo(card, { opacity: 0, scale: 0.93, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.24, ease: 'power3.out' });
    this.root.querySelector('[data-p="resume"]')?.addEventListener('click', () => this.cb.onResume());
    this.root.querySelector('[data-p="cp"]')?.addEventListener('click', () => this.cb.onRestartCheckpoint());
    this.root.querySelector('[data-p="restart"]')?.addEventListener('click', () => {
      this.confirmAction = 'restart';
      this.renderPause(progress, settings);
    });
    this.root.querySelector('[data-p="settings"]')?.addEventListener('click', () => {
      this.showSettingsModal = true;
      this.renderPause(progress, settings);
    });
    this.root.querySelector('[data-p="help"]')?.addEventListener('click', () => {
      this.showInstructionsModal = true;
      this.renderPause(progress, settings);
    });
    this.root.querySelector('[data-p="map"]')?.addEventListener('click', () => {
      this.confirmAction = 'exit';
      this.renderPause(progress, settings);
    });
  }

  public renderFallRetry(
    hasCheckpoint: boolean,
    meta?: { score?: number; distanceCoveredM?: number; totalCourseLength?: number; worldAccent?: string }
  ): void {
    this.clearHudRefs();
    this.root.style.pointerEvents = 'auto';
    const dist = meta?.distanceCoveredM ?? 0;
    const total = meta?.totalCourseLength ?? 500;
    const score = meta?.score ?? 0;

    this.root.innerHTML = `
      <div class="mr-modal-backdrop" role="dialog" aria-modal="true" aria-label="Course Over">
        <div class="mr-modal-card" style="max-width:390px;padding:24px;text-align:center;display:flex;flex-direction:column;gap:12px;border-color:rgba(249,115,22,0.5);">
          <div class="mr-modal-top-shine" style="background:linear-gradient(90deg,transparent,#FB923C,#FACC15,transparent);"></div>
          <div style="display:flex;justify-content:center;">${failCrestSvg()}</div>
          <h2 style="margin:0;font-size:24px;font-weight:900;">OFF TRACK!</h2>

          <div class="mr-ledger">
            <div class="mr-ledger-foot" style="grid-template-columns:1fr 1fr;border-top:none;">
              <div class="mr-ledger-cell">
                <div style="font-size:10px;font-weight:800;color:#94A3B8;">FINAL DISTANCE</div>
                <div style="font-size:18px;font-weight:900;color:#38BDF8;margin-top:2px;">${dist}m <span style="font-size:12px;color:#64748B;">/ ${total}m</span></div>
              </div>
              <div class="mr-ledger-cell">
                <div style="font-size:10px;font-weight:800;color:#94A3B8;">SCORE</div>
                <div style="font-size:18px;font-weight:900;color:#FACC15;margin-top:2px;">${score.toLocaleString()}</div>
              </div>
            </div>
          </div>

          <button type="button" data-f="cp" class="mr-btn mr-btn-play">${
            hasCheckpoint ? 'Retry From Checkpoint' : 'Retry Course'
          }</button>
          <button type="button" data-f="lvl" class="mr-btn mr-btn-slate">Restart Level</button>
          <button type="button" data-f="map" class="mr-btn mr-btn-ghost">Back to Levels</button>
        </div>
      </div>
    `;
    const card = this.root.querySelector('.mr-modal-card');
    if (card) gsap.fromTo(card, { opacity: 0, scale: 0.92, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.25, ease: 'power3.out' });
    this.root.querySelector('[data-f="cp"]')?.addEventListener('click', () => this.cb.onRestartCheckpoint());
    this.root.querySelector('[data-f="lvl"]')?.addEventListener('click', () => this.cb.onRestartLevel());
    this.root.querySelector('[data-f="map"]')?.addEventListener('click', () => this.cb.onOpenWorldMap());
  }

  public renderVictory(result: MarbleRunResult): void {
    this.clearHudRefs();
    this.root.style.pointerEvents = 'auto';
    const hasNext = result.level.id < MARBLE_LEVELS.length;
    const accent = result.world.accentHex;
    const starsHtml = [1, 2, 3]
      .map(
        (n) =>
          `<span class="mr-v-star" style="display:inline-flex;transform:translateY(${n === 2 ? -5 : 3}px);filter:${
            result.starsEarned >= n ? 'drop-shadow(0 4px 12px rgba(250,204,21,0.55))' : 'none'
          };">${starSvg(result.starsEarned >= n, n === 2 ? 42 : 34)}</span>`
      )
      .join('');

    this.root.innerHTML = `
      <div class="mr-modal-backdrop" role="dialog" aria-modal="true" aria-label="Course Complete">
        <div class="mr-modal-card" style="max-width:460px;padding:24px;text-align:center;border-color:${accent}88;display:flex;flex-direction:column;gap:14px;">
          <div class="mr-modal-top-shine"></div>
          <div>
            <div id="mr-v-trophy" style="display:flex;justify-content:center;margin-bottom:2px;">${trophy3DSvg(accent)}</div>
            <div style="font-size:11px;font-weight:900;letter-spacing:0.16em;color:${accent};text-transform:uppercase;">${escapeHtml(result.world.name)} &bull; LV ${result.level.id}</div>
            <h2 style="font-size:26px;font-weight:900;margin:3px 0 2px;color:#FFFFFF;">${escapeHtml(result.level.title)}</h2>
          </div>

          <div style="display:flex;justify-content:center;align-items:center;gap:12px;">${starsHtml}</div>

          <!-- Integrated Ledger -->
          <div class="mr-ledger">
            <div class="mr-ledger-head">
              <div style="text-align:left;">
                <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;color:#94A3B8;">FINAL SCORE</div>
                <div id="mr-v-score" style="font-size:32px;font-weight:900;color:#FFFFFF;font-variant-numeric:tabular-nums;">0</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:10px;font-weight:800;color:#94A3B8;">TIME / BEST TIME</div>
                <div style="font-size:16px;font-weight:900;color:#FACC15;">${result.elapsedSec.toFixed(1)}s <span style="font-size:12px;color:#34D399;">(Best ${result.bestTimeSec.toFixed(1)}s)</span></div>
              </div>
            </div>
            <div class="mr-ledger-foot">
              <div class="mr-ledger-cell">
                <div style="font-size:9.5px;font-weight:800;color:#94A3B8;">COINS / GEMS</div>
                <div style="font-size:15px;font-weight:900;color:#38BDF8;margin-top:2px;">${result.gemsCollected}/${result.totalGems}</div>
              </div>
              <div class="mr-ledger-cell">
                <div style="font-size:9.5px;font-weight:800;color:#94A3B8;">STARS EARNED</div>
                <div style="font-size:15px;font-weight:900;color:#FACC15;margin-top:2px;">${result.starsEarned}/3 Stars</div>
              </div>
              <div class="mr-ledger-cell">
                <div style="font-size:9.5px;font-weight:800;color:#94A3B8;">XP EARNED</div>
                <div style="font-size:15px;font-weight:900;color:#34D399;margin-top:2px;">+${result.xpEarned}</div>
              </div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:9px;padding-top:2px;">
            ${
              hasNext
                ? `<button type="button" data-v="next" class="mr-btn mr-btn-emerald" style="flex:1.4;min-width:150px;">Next Level (${result.level.id + 1}) &rarr;</button>`
                : ''
            }
            <button type="button" data-v="replay" class="mr-btn ${hasNext ? 'mr-btn-slate' : 'mr-btn-play'}" style="flex:1;min-width:110px;">Replay</button>
          </div>
          <button type="button" data-v="map" class="mr-btn mr-btn-ghost" style="margin-top:-4px;">Back to Levels</button>
        </div>
      </div>
    `;

    const card = this.root.querySelector('.mr-modal-card');
    if (card) gsap.fromTo(card, { opacity: 0, scale: 0.93, y: 16 }, { opacity: 1, scale: 1, y: 0, duration: 0.34, ease: 'power3.out' });
    const trophy = this.root.querySelector('#mr-v-trophy');
    if (trophy) gsap.fromTo(trophy, { opacity: 0, scale: 0.72, y: -8 }, { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: 'back.out(1.4)', delay: 0.08 });
    const stars = this.root.querySelectorAll('.mr-v-star');
    if (stars.length > 0) gsap.fromTo(stars, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.36, stagger: 0.14, delay: 0.16, ease: 'back.out(1.6)' });

    const scoreEl = this.root.querySelector('#mr-v-score');
    if (scoreEl) {
      const counter = { val: 0 };
      this.countTween = gsap.to(counter, {
        val: result.score,
        duration: 0.7,
        delay: 0.12,
        ease: 'power2.out',
        onUpdate: () => {
          scoreEl.textContent = Math.round(counter.val).toLocaleString();
        },
      });
    }

    this.root.querySelector('[data-v="next"]')?.addEventListener('click', () => this.cb.onStartLevel(result.level.id + 1));
    this.root.querySelector('[data-v="replay"]')?.addEventListener('click', () => this.cb.onRestartLevel());
    this.root.querySelector('[data-v="map"]')?.addEventListener('click', () => this.cb.onOpenWorldMap());
  }

  public dispose(): void {
    this.clearHudRefs();
    this.root.remove();
  }
}
