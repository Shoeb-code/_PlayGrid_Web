import gsap from 'gsap';
import { ROBOT_SKINS, RUNNER_LEVELS, RUNNER_WORLDS, getLevelsByWorld } from '../config/levels.js';
import type {
  LevelDifficulty,
  PowerUpKind,
  RobotSkinId,
  RunEvaluationResult,
  RunnerLevel,
  RunnerProgressState,
  WorldDefinition,
} from '../types.js';

export type RunnerScreen = 'map' | 'skins' | 'racing' | 'paused' | 'results';
export type GarageCameraPreset = 'quarter' | 'side' | 'rear';

export interface RunnerHudState {
  level: RunnerLevel;
  world: WorldDefinition;
  score: number;
  distance: number;
  speed?: number;
  coins: number;
  bestScore: number;
  missionLabel: string;
  missionPct: number;
  objectivePct: number;
  activePowerUp?: { kind: PowerUpKind; label: string; pct: number };
  hasShield: boolean;
  doubleCoins: boolean;
  muted: boolean;
  toast?: string;
}

export interface RunnerUICallbacks {
  onSelectWorld(worldId: number): void;
  onSelectLevel(levelId: number): void;
  onPlayLevel(level: RunnerLevel): void;
  onOpenGarage(): void;
  onBackToMap(): void;
  onSelectOrBuySkin(skinId: RobotSkinId): void;
  onGarageCameraPreset(preset: GarageCameraPreset): void;
  onTogglePause(): void;
  onRestart(): void;
  onNextLevel(level: RunnerLevel): void;
  onCancelAutoAdvance(): void;
  onToggleMute(): void;
  onSetVolume?(vol: number): void;
  onGetAudioState?(): { muted: boolean; volume: number };
  onTouchLane(delta: -1 | 1): void;
  onTouchJump(): void;
  onTouchSlide(): void;
  onUserInteract(): void;
}

const STYLE_ID = 'stratos-adventure-atelier-ui-v4';

function injectStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .sr-overlay {
      position: absolute; inset: 0; pointer-events: none; z-index: 15;
      font-family: "Inter", "Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif;
      color: #F6F8F7; display: flex; flex-direction: column; overflow: hidden;
      user-select: none; -webkit-user-select: none;
    }
    .sr-pe { pointer-events: auto; }
    .sr-glass {
      background: linear-gradient(160deg, rgba(23, 77, 53, 0.34) 0%, rgba(17, 26, 25, 0.94) 44%, rgba(18, 60, 67, 0.86) 100%);
      border: 1px solid rgba(232, 180, 79, 0.24);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 22px 48px -16px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }

    /* Premium Dark-Forest Adventure Modal Shell */
    .sr-backdrop {
      position: absolute; inset: 0; pointer-events: auto; z-index: 40;
      display: flex; align-items: center; justify-content: center; padding: 14px;
      background:
        radial-gradient(ellipse 70% 50% at 50% 18%, rgba(24, 168, 117, 0.16), transparent 72%),
        rgba(10, 16, 15, 0.82);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      overflow-y: auto;
    }
    .sr-backdrop--fail {
      background:
        radial-gradient(ellipse 65% 45% at 50% 20%, rgba(128, 80, 46, 0.22), transparent 70%),
        rgba(12, 14, 15, 0.84);
    }
    .sr-atelier-modal {
      position: relative; width: 100%; border-radius: 22px; overflow: hidden;
      background:
        linear-gradient(168deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0) 34%),
        linear-gradient(165deg, rgba(23, 77, 53, 0.44) 0%, #111A19 40%, #123C43 100%);
      border: 1px solid rgba(232, 180, 79, 0.34);
      box-shadow:
        0 30px 72px -18px rgba(0, 0, 0, 0.9),
        0 0 0 1px rgba(17, 26, 25, 0.85),
        inset 0 1px 0 rgba(232, 180, 79, 0.32),
        inset 0 -1px 0 rgba(24, 168, 117, 0.16);
      max-height: calc(100% - 8px);
      overflow-y: auto;
      scrollbar-width: thin;
      scrollbar-color: rgba(119, 125, 131, 0.35) transparent;
    }
    .sr-atelier-modal--fail {
      background:
        linear-gradient(168deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0) 34%),
        linear-gradient(165deg, rgba(128, 80, 46, 0.28) 0%, #111A19 42%, #132226 100%);
      border-color: rgba(232, 180, 79, 0.26);
    }
    .sr-atelier-top-sheen {
      position: absolute; top: 0; left: 12%; right: 12%; height: 2px; pointer-events: none;
      background: linear-gradient(90deg, transparent, rgba(232, 180, 79, 0.82), rgba(24, 168, 117, 0.72), transparent);
    }

    /* Sculpted Buttons */
    .sr-btn {
      pointer-events: auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 10px 18px; border-radius: 12px; border: 1px solid rgba(119, 125, 131, 0.32);
      font-weight: 800; font-size: 13px; letter-spacing: 0.05em; text-transform: uppercase;
      cursor: pointer; transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), filter 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
    }
    .sr-btn:hover:not(:disabled) { transform: translateY(-1.5px); filter: brightness(1.07); }
    .sr-btn:active:not(:disabled) { transform: translateY(1px); filter: brightness(0.97); }
    .sr-btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .sr-btn-primary {
      background: linear-gradient(180deg, #18A875 0%, #174D35 100%);
      color: #FFFFFF; border-color: rgba(232, 180, 79, 0.55);
      box-shadow: 0 8px 22px -6px rgba(24, 168, 117, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.24);
    }
    .sr-btn-victory {
      background: linear-gradient(115deg, #18A875 0%, #174D35 45%, #E8B44F 132%);
      color: #FFFFFF; border-color: rgba(232, 180, 79, 0.78);
      box-shadow: 0 10px 26px -6px rgba(24, 168, 117, 0.55), 0 4px 12px -4px rgba(232, 180, 79, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.34);
    }
    .sr-btn-amber {
      background: linear-gradient(180deg, #E8B44F 0%, #80502E 100%);
      color: #111A19; border-color: rgba(246, 224, 174, 0.72);
      box-shadow: 0 8px 22px -6px rgba(232, 180, 79, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.38);
    }
    .sr-btn-teal {
      background: rgba(18, 60, 67, 0.78); color: #E8F1EE;
      border-color: rgba(72, 185, 232, 0.28);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }
    .sr-btn-teal:hover:not(:disabled) { border-color: rgba(72, 185, 232, 0.65); background: rgba(18, 60, 67, 0.96); }
    .sr-btn-slate {
      background: rgba(17, 26, 25, 0.88); color: #DDE8E5;
      border-color: rgba(119, 125, 131, 0.34);
    }
    .sr-btn-slate:hover:not(:disabled) { border-color: rgba(232, 180, 79, 0.55); }
    .sr-btn-ghost-link {
      background: transparent; color: #9DB2AE; border-color: transparent;
      padding: 8px 12px; font-size: 12px; letter-spacing: 0.08em;
    }
    .sr-btn-ghost-link:hover:not(:disabled) { color: #E8B44F; filter: none; }
    .sr-btn-danger {
      background: rgba(128, 80, 46, 0.26); color: #F2CFA0;
      border-color: rgba(232, 180, 79, 0.36);
    }
    .sr-btn-danger:hover:not(:disabled) { background: rgba(128, 80, 46, 0.45); border-color: #E8B44F; }
    .sr-btn-icon {
      padding: 7px 10px; min-width: 36px; border-radius: 10px;
      background: rgba(17, 26, 25, 0.9); color: #E8F1EE;
      border: 1px solid rgba(24, 168, 117, 0.32); font-size: 12px;
    }
    .sr-scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(119,125,131,0.3) transparent; }
    .sr-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
    .sr-scroll::-webkit-scrollbar-thumb { background: rgba(119,125,131,0.3); border-radius: 99px; }

    /* Integrated Atelier Score Ledger (zero repetitive boxed card grid) */
    .sr-score-ledger {
      border-radius: 16px;
      background: rgba(17, 26, 25, 0.78);
      border: 1px solid rgba(232, 180, 79, 0.2);
      box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.48), 0 1px 0 rgba(255, 255, 255, 0.04);
      overflow: hidden;
    }
    .sr-ledger-top {
      display: grid; grid-template-columns: 1.25fr 1fr; gap: 12px; align-items: center;
      padding: 14px 16px;
    }
    .sr-ledger-sub {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
      border-top: 1px solid rgba(119, 125, 131, 0.2);
      background: rgba(18, 60, 67, 0.24);
    }
    .sr-ledger-cell {
      padding: 10px 12px; text-align: center;
      border-right: 1px solid rgba(119, 125, 131, 0.16);
    }
    .sr-ledger-cell:last-child { border-right: none; }

    .sr-obj-strip {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;
    }
    .sr-obj-pill {
      display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 12px;
      background: rgba(18, 60, 67, 0.42); border: 1px solid rgba(24, 168, 117, 0.26);
      text-align: left;
    }
    .sr-obj-pill.is-pending {
      background: rgba(17, 26, 25, 0.65); border-color: rgba(119, 125, 131, 0.2); opacity: 0.78;
    }

    .sr-topbar {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
      padding: 10px 14px; background: linear-gradient(180deg, rgba(17,26,25,0.84) 0%, rgba(17,26,25,0.34) 72%, transparent 100%);
    }
    .sr-stat-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: 10px;
      background: rgba(17, 26, 25, 0.9); border: 1px solid rgba(24, 168, 117, 0.28);
      font-size: 12px; font-weight: 700; color: #F6F8F7;
    }
    .sr-world-card {
      text-align: left; padding: 10px 12px; border-radius: 12px; cursor: pointer;
      background: rgba(17, 26, 25, 0.82); border: 1px solid rgba(24, 168, 117, 0.2);
      transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
    }
    .sr-world-card:hover:not(:disabled) { background: rgba(23, 77, 53, 0.42); transform: translateY(-1px); }
    .sr-world-card.is-active { background: rgba(23, 77, 53, 0.9); box-shadow: 0 0 0 1px #E8B44F, 0 10px 24px -10px rgba(24,168,117,0.45); border-color: #E8B44F; }
    .sr-world-card.is-locked { opacity: 0.5; cursor: not-allowed; }
    .sr-lvl-node {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
      padding: 10px 6px; border-radius: 12px; cursor: pointer; min-width: 68px;
      background: rgba(17, 26, 25, 0.88); border: 1px solid rgba(24, 168, 117, 0.22);
      transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
    }
    .sr-lvl-node:hover:not(:disabled) { transform: translateY(-2px); border-color: #E8B44F; }
    .sr-lvl-node.is-selected { border-color: #E8B44F; background: rgba(23, 77, 53, 0.94); box-shadow: 0 0 0 1px #E8B44F, 0 10px 24px -10px rgba(232,180,79,0.35); }
    .sr-lvl-node.is-done { border-color: rgba(24, 168, 117, 0.65); }
    .sr-lvl-node.is-locked { opacity: 0.44; cursor: not-allowed; }
    .sr-skin-card {
      text-align: left; width: 100%; padding: 10px 12px; border-radius: 12px;
      background: rgba(17, 26, 25, 0.88); border: 1px solid rgba(24, 168, 117, 0.22);
      cursor: pointer; transition: border-color 0.14s ease, background 0.14s ease;
    }
    .sr-skin-card.is-selected { border-color: #E8B44F; background: rgba(23, 77, 53, 0.62); }
    .sr-skin-card:hover:not(.is-locked) { border-color: rgba(232, 180, 79, 0.6); }
    .sr-skin-card.is-locked { opacity: 0.66; cursor: not-allowed; }
    .sr-badge {
      display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px;
      font-size: 10px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
    }
    .sr-touch-btn {
      pointer-events: auto; width: 48px; height: 48px; border-radius: 14px;
      background: rgba(17, 26, 25, 0.86); border: 1px solid rgba(24, 168, 117, 0.36);
      color: #F6F8F7; font-weight: 800; font-size: 13px; cursor: pointer;
      backdrop-filter: blur(8px);
      display: inline-flex; align-items: center; justify-content: center;
    }
    .sr-touch-btn:active { background: rgba(24, 168, 117, 0.65); border-color: #E8B44F; }

    /* Achievement / Level-Unlocked Toast Banner */
    .sr-toast {
      position: absolute; bottom: 84px; right: 16px; z-index: 35;
      padding: 9px 14px; border-radius: 12px; font-size: 11px; font-weight: 800;
      letter-spacing: 0.06em; text-transform: uppercase;
      background: linear-gradient(135deg, rgba(17,26,25,0.96), rgba(18,60,67,0.94));
      color: #E8B44F; border: 1px solid rgba(232, 180, 79, 0.5);
      backdrop-filter: blur(10px);
      box-shadow: 0 14px 30px -10px rgba(0, 0, 0, 0.78);
      pointer-events: none;
      display: inline-flex; align-items: center; gap: 8px;
    }
    .sr-coin-float {
      position: absolute; top: 54px; right: 98px; z-index: 29;
      font-size: 12px; font-weight: 900; color: #E8B44F;
      text-shadow: 0 2px 6px rgba(0,0,0,0.85);
      pointer-events: none;
    }
    @media (max-width: 640px) {
      .sr-touch-btn { width: 42px; height: 42px; font-size: 11px; }
      .sr-topbar { padding: 8px 10px; gap: 6px; }
      .sr-hud-world-col { display: none; }
      .sr-ledger-top { grid-template-columns: 1fr; text-align: center; }
      .sr-obj-strip { grid-template-columns: 1fr; }
    }
    @media (max-width: 760px) {
      .sr-map-grid { grid-template-columns: 1fr !important; }
      .sr-garage-drawer { width: min(92vw, 340px) !important; }
    }
  `;
  document.head.appendChild(s);
}

function difficultyMeta(diff: LevelDifficulty): { label: string; bg: string; color: string } {
  switch (diff) {
    case 'beginner':
      return { label: 'Beginner', bg: 'rgba(24,168,117,0.2)', color: '#18A875' };
    case 'easy':
      return { label: 'Easy', bg: 'rgba(72,185,232,0.2)', color: '#48B9E8' };
    case 'normal':
      return { label: 'Normal', bg: 'rgba(232,180,79,0.2)', color: '#E8B44F' };
    case 'hard':
      return { label: 'Hard', bg: 'rgba(128,80,46,0.38)', color: '#E8B44F' };
    case 'very-hard':
      return { label: 'Very Hard', bg: 'rgba(152,117,232,0.24)', color: '#9875E8' };
    case 'extreme':
      return { label: 'Extreme', bg: 'rgba(152,117,232,0.32)', color: '#E8B44F' };
  }
}

function starSvg(filled: boolean, size = 14): string {
  const fill = filled ? '#E8B44F' : 'rgba(119, 125, 131, 0.22)';
  const stroke = filled ? '#F7DDA0' : 'rgba(119, 125, 131, 0.45)';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.4l2.92 6.02 6.62.92-4.82 4.62 1.18 6.54L12 17.34 6.1 20.5l1.18-6.54-4.82-4.62 6.62-.92z"/></svg>`;
}

function lockSvg(size = 14): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
}

function trophy3DSvg(): string {
  return `<svg width="78" height="78" viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="srAura" cx="50%" cy="42%" r="50%">
        <stop offset="0%" stop-color="#E8B44F" stop-opacity="0.34"/>
        <stop offset="65%" stop-color="#18A875" stop-opacity="0.12"/>
        <stop offset="100%" stop-color="#111A19" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="srGoldCup" x1="22" y1="12" x2="58" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FCE4A6"/>
        <stop offset="45%" stop-color="#E8B44F"/>
        <stop offset="100%" stop-color="#80502E"/>
      </linearGradient>
      <linearGradient id="srPlinth" x1="22" y1="58" x2="58" y2="70" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#174D35"/>
        <stop offset="100%" stop-color="#111A19"/>
      </linearGradient>
    </defs>
    <circle cx="40" cy="36" r="36" fill="url(#srAura)"/>
    <!-- Sculpted Bronze Handles -->
    <path d="M24 20h-8c0 12 4.5 17 10 17" stroke="#E8B44F" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M56 20h8c0 12-4.5 17-10 17" stroke="#E8B44F" stroke-width="3.2" stroke-linecap="round"/>
    <!-- Cup Silhouette with Rim Highlight -->
    <path d="M24 14h32v18c0 9.4-7.16 17-16 17s-16-7.6-16-17V14z" fill="url(#srGoldCup)" stroke="#FCE4A6" stroke-width="1.4"/>
    <ellipse cx="40" cy="14" rx="16" ry="3.2" fill="#FCE4A6" fill-opacity="0.42" stroke="#E8B44F" stroke-width="1.2"/>
    <!-- Emerald Jewel Crest Inlay -->
    <polygon points="40,22 46,30 40,38 34,30" fill="#18A875" stroke="#F6F8F7" stroke-opacity="0.7" stroke-width="1.1"/>
    <polygon points="40,24 43,30 40,35 37,30" fill="#48B9E8" fill-opacity="0.45"/>
    <!-- Stem & Tiered Atelier Base -->
    <rect x="35.5" y="49" width="9" height="9" rx="1.5" fill="#80502E" stroke="#E8B44F" stroke-width="1"/>
    <rect x="26" y="57" width="28" height="5" rx="2" fill="#80502E" stroke="#E8B44F" stroke-width="1.1"/>
    <rect x="21" y="62" width="38" height="8" rx="3" fill="url(#srPlinth)" stroke="#E8B44F" stroke-opacity="0.75" stroke-width="1.2"/>
  </svg>`;
}

function failCrestSvg(): string {
  return `<svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="srShieldFail" x1="16" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
        <stop stop-color="#80502E"/>
        <stop offset="1" stop-color="#111A19"/>
      </linearGradient>
    </defs>
    <path d="M32 7L52 15v15c0 12.8-8.6 22.8-20 27-11.4-4.2-20-14.2-20-27V15L32 7z" fill="url(#srShieldFail)" stroke="#E8B44F" stroke-width="1.8"/>
    <path d="M24 24l16 16M40 24L24 40" stroke="#E8B44F" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`;
}

function iconCoinSvg(size = 15): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#E8B44F" stroke="#80502E" stroke-width="1.8"/><polygon points="12,6.5 15.8,12 12,17.5 8.2,12" fill="#FFF3C4" fill-opacity="0.7"/></svg>`;
}

function iconXpSvg(size = 15): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6L12 2z" fill="#18A875" stroke="#A7F3D0" stroke-width="1.2"/></svg>`;
}

function iconCompassSvg(size = 16): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.4,13.4 8.5,15.5 10.6,10.6" fill="currentColor" fill-opacity="0.3"/></svg>`;
}

function iconGemSvg(size = 16): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><polygon points="6,4 18,4 22,9.5 12,20 2,9.5" fill="currentColor" fill-opacity="0.22"/><path d="M2 9.5h20M12 4l-3 5.5 3 10.5 3-10.5L12 4z"/></svg>`;
}

function iconHurdleSvg(size = 16): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V8h16v11M4 12h16M8 8V5M16 8V5"/></svg>`;
}

function iconCrystalCrownSvg(size = 18): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><polygon points="12,3 17,11 12,21 7,11" fill="#9875E8" stroke="#F6F8F7" stroke-opacity="0.7" stroke-width="1.3"/><polygon points="12,3 17,11 12,13" fill="#48B9E8" fill-opacity="0.35"/></svg>`;
}

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export class RunnerUI {
  private root: HTMLDivElement;
  private cb: RunnerUICallbacks;
  private toastTimer: number | null = null;
  private countTween: gsap.core.Tween | null = null;
  private confettiRafId: number | null = null;
  private pauseSubModal: null | 'settings' | 'instructions' | 'confirm_restart' | 'confirm_exit' = null;
  private lastPauseCtx: { level?: RunnerLevel; world?: WorldDefinition; distance?: number } = {};
  private hudRefs: {
    score?: HTMLElement | null;
    distance?: HTMLElement | null;
    coins?: HTMLElement | null;
    best?: HTMLElement | null;
    missionLabel?: HTMLElement | null;
    missionBar?: HTMLElement | null;
    objLabel?: HTMLElement | null;
    objBar?: HTMLElement | null;
    puWrap?: HTMLElement | null;
    puLabel?: HTMLElement | null;
    puBar?: HTMLElement | null;
    shieldBadge?: HTMLElement | null;
    doubleBadge?: HTMLElement | null;
    muteBtn?: HTMLElement | null;
  } = {};

  constructor(parent: HTMLElement, callbacks: RunnerUICallbacks) {
    injectStyles();
    this.cb = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'sr-overlay';
    parent.appendChild(this.root);
  }

  private clearAnimTimers(): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    if (this.countTween) {
      this.countTween.kill();
      this.countTween = null;
    }
    if (this.confettiRafId !== null) {
      cancelAnimationFrame(this.confettiRafId);
      this.confettiRafId = null;
    }
  }

  private clearHudRefs(): void {
    this.hudRefs = {};
  }

  public renderWorldAndLevelSelect(
    progress: RunnerProgressState,
    selectedWorld: WorldDefinition,
    selectedLevel: RunnerLevel,
    isWorldUnlocked: (worldId: number) => boolean,
    isLevelUnlocked: (levelId: number) => boolean,
    muted: boolean
  ): void {
    this.clearAnimTimers();
    this.clearHudRefs();

    const totalStars = Object.values(progress.levels).reduce((sum, l) => sum + (l.stars ?? 0), 0);
    const maxStars = RUNNER_LEVELS.length * 3;
    const completedTotal = Object.values(progress.levels).filter((l) => l.completed).length;
    const worldLevels = getLevelsByWorld(selectedWorld.id);
    const lvlRec = progress.levels[selectedLevel.id];
    const diff = difficultyMeta(selectedLevel.difficulty);
    const canLaunch = isLevelUnlocked(selectedLevel.id);

    const worldsHtml = RUNNER_WORLDS.map((w) => {
      const unlocked = isWorldUnlocked(w.id);
      const wLevels = getLevelsByWorld(w.id);
      const wStars = wLevels.reduce((s, l) => s + (progress.levels[l.id]?.stars ?? 0), 0);
      const wDone = wLevels.filter((l) => progress.levels[l.id]?.completed).length;
      const active = w.id === selectedWorld.id;
      return `
        <button type="button" data-world-id="${w.id}"
          class="sr-world-card sr-pe ${active ? 'is-active' : ''} ${!unlocked ? 'is-locked' : ''}"
          style="--accent:${w.accentHex};" ${!unlocked ? 'disabled' : ''}>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:10px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${unlocked ? w.accentHex : '#64748B'};">
              World ${w.id}
            </span>
            <span style="font-size:11px;font-weight:700;color:${unlocked ? '#CBD5E1' : '#64748B'};display:inline-flex;align-items:center;gap:4px;">
              ${unlocked ? `${wDone}/5` : lockSvg(12)}
            </span>
          </div>
          <div style="font-size:14px;font-weight:800;color:#F8FAFC;margin-top:2px;">${escapeHtml(w.name)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;">
            <span style="font-size:10px;color:#94A3B8;">${escapeHtml(w.difficultyLabel)}</span>
            <span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:800;color:#FACC15;">
              ${starSvg(wStars > 0, 11)} ${wStars}/15
            </span>
          </div>
        </button>
      `;
    }).join('');

    const levelsHtml = worldLevels
      .map((l) => {
        const unlocked = isLevelUnlocked(l.id);
        const rec = progress.levels[l.id];
        const selected = l.id === selectedLevel.id;
        const stars = rec?.stars ?? 0;
        return `
          <button type="button" data-level-id="${l.id}"
            class="sr-lvl-node sr-pe ${selected ? 'is-selected' : ''} ${rec?.completed ? 'is-done' : ''} ${!unlocked ? 'is-locked' : ''}"
            style="--accent:${selectedWorld.accentHex};" ${!unlocked ? 'disabled' : ''}>
            <span style="font-size:10px;font-weight:800;letter-spacing:0.08em;color:${selected ? selectedWorld.accentHex : '#94A3B8'};">
              LVL ${l.id}
            </span>
            <span style="font-size:13px;font-weight:900;color:#F8FAFC;">
              ${unlocked ? l.orderInWorld : lockSvg(14)}
            </span>
            <span style="display:inline-flex;gap:1px;">
              ${starSvg(stars >= 1, 11)}${starSvg(stars >= 2, 11)}${starSvg(stars >= 3, 11)}
            </span>
          </button>
        `;
      })
      .join('');

    const missionsHtml = selectedLevel.missions
      .map((m) => {
        const done = lvlRec?.completedMissionIds?.includes(m.id) ?? false;
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-radius:8px;background:${done ? 'rgba(16,185,129,0.12)' : 'rgba(15,23,42,0.58)'};border:1px solid ${done ? 'rgba(16,185,129,0.4)' : 'rgba(148,163,184,0.14)'};">
            <span style="font-size:12px;color:${done ? '#A7F3D0' : '#E2E8F0'};font-weight:600;">${escapeHtml(m.label)}</span>
            <span style="font-size:10px;font-weight:800;letter-spacing:0.08em;color:${done ? '#34D399' : '#64748B'};">${done ? 'DONE' : 'ACTIVE'}</span>
          </div>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="sr-topbar">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="width:10px;height:10px;border-radius:99px;background:${selectedWorld.accentHex};box-shadow:0 0 12px ${selectedWorld.accentHex};"></div>
          <div>
            <div style="font-size:14px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;">Stratos Runner 3D</div>
            <div style="font-size:10px;font-weight:700;color:#94A3B8;letter-spacing:0.08em;text-transform:uppercase;">30-Trail Nature Expedition</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="sr-stat-pill">LV ${progress.playerLevel} <span style="color:#65A843;">${progress.xp} XP</span></span>
          <span class="sr-stat-pill" style="color:#FFD580;">${starSvg(true, 13)} ${totalStars}/${maxStars}</span>
          <span class="sr-stat-pill" style="color:#FFD580;">${progress.walletCoins} COINS</span>
          <span class="sr-stat-pill" style="color:#94A3B8;">${completedTotal}/30 CLEARED</span>
          <button type="button" id="sr-open-garage" class="sr-btn sr-btn-slate" style="padding:7px 13px;font-size:11px;">Runner Outfits</button>
          <button type="button" id="sr-mute-btn" class="sr-btn sr-btn-icon" aria-label="Toggle Sound">${muted ? 'MUTE' : 'SFX'}</button>
        </div>
      </div>

      <div class="sr-scroll" style="flex:1;display:flex;align-items:flex-end;padding:12px 16px 16px;">
        <div class="sr-map-grid sr-pe" style="width:100%;max-width:1180px;margin:0 auto;display:grid;grid-template-columns:1.08fr 1fr;gap:14px;align-items:end;">
          <!-- Left: 6 Worlds Selector -->
          <div class="sr-glass" style="border-radius:16px;padding:14px;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
              <span style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#94A3B8;">Select World (6 Biomes)</span>
              <span style="font-size:11px;font-weight:700;color:${selectedWorld.accentHex};">${escapeHtml(selectedWorld.themeLabel)}</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:8px;">
              ${worldsHtml}
            </div>
          </div>

          <!-- Right: 5 Levels & Mission Briefing -->
          <div class="sr-glass" style="border-radius:16px;padding:16px;border-color:${selectedWorld.accentHex}44;">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px;">
              <div>
                <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:${selectedWorld.accentHex};">
                  World ${selectedWorld.id} &middot; ${escapeHtml(selectedWorld.name)} &middot; Level ${selectedLevel.id}/30
                </div>
                <div style="font-size:21px;font-weight:900;letter-spacing:-0.01em;margin-top:2px;">${escapeHtml(selectedLevel.name)}</div>
              </div>
              <span class="sr-badge" style="background:${diff.bg};color:${diff.color};">${diff.label}</span>
            </div>

            <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-bottom:12px;">
              ${levelsHtml}
            </div>

            <div style="font-size:12px;color:#CBD5E1;line-height:1.45;margin-bottom:10px;">${escapeHtml(selectedLevel.summary)}</div>

            <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:12px;">
              ${missionsHtml}
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:10px;border-top:1px solid rgba(148,163,184,0.16);">
              <div style="display:flex;gap:14px;font-size:11px;color:#94A3B8;font-weight:700;">
                <span>BEST <strong style="color:#F8FAFC;">${(lvlRec?.bestScore ?? 0).toLocaleString()}</strong></span>
                <span>TARGET <strong style="color:${selectedWorld.accentHex};">${selectedLevel.targetDistance}m</strong></span>
                <span>REWARD <strong style="color:#FCD34D;">+${selectedLevel.rewards.bonusCoins}c</strong></span>
              </div>
              <button type="button" id="sr-launch-btn" class="sr-btn sr-btn-primary"
                style="background:linear-gradient(180deg, ${selectedWorld.accentHex}, #14532D);border-color:${selectedWorld.accentHex};"
                ${!canLaunch ? 'disabled' : ''}>
                ${canLaunch ? `Run Trail ${selectedLevel.id}` : 'Locked'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#sr-open-garage')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onOpenGarage();
    });
    this.root.querySelector('#sr-mute-btn')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onToggleMute();
    });
    this.root.querySelector('#sr-launch-btn')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      if (canLaunch) this.cb.onPlayLevel(selectedLevel);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-world-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.worldId);
        this.cb.onUserInteract();
        this.cb.onSelectWorld(id);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-level-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.levelId);
        this.cb.onUserInteract();
        this.cb.onSelectLevel(id);
      });
    });
  }

  public renderGarage(
    progress: RunnerProgressState,
    canUnlockSkin: (skinId: RobotSkinId) => { canBuy: boolean; reason?: string }
  ): void {
    this.clearAnimTimers();
    this.clearHudRefs();

    const cardsHtml = ROBOT_SKINS.map((sk) => {
      const unlocked = progress.unlockedSkinIds.includes(sk.id);
      const selected = progress.selectedSkinId === sk.id;
      const check = canUnlockSkin(sk.id);
      const disabled = !unlocked && !check.canBuy;
      const statusText = selected
        ? 'EQUIPPED'
        : unlocked
          ? 'EQUIP'
          : check.canBuy
            ? `BUY ${sk.costCoins}c`
            : check.reason ?? 'LOCKED';

      return `
        <button type="button" data-skin-id="${sk.id}"
          class="sr-skin-card sr-pe ${selected ? 'is-selected' : ''} ${disabled ? 'is-locked' : ''}"
          ${disabled ? 'disabled' : ''}>
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,${sk.armorHex} 0%,${sk.bodyHex} 100%);border:2px solid ${sk.accentHex};flex-shrink:0;box-shadow:0 0 12px ${sk.accentHex}44;"></div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span style="font-size:13px;font-weight:800;color:#F8FAFC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sk.name)}</span>
                <span style="font-size:10px;font-weight:800;letter-spacing:0.06em;color:${selected ? '#65A843' : unlocked ? '#A3D977' : check.canBuy ? '#FFD580' : '#94A3B8'};flex-shrink:0;">
                  ${escapeHtml(statusText)}
                </span>
              </div>
              <div style="font-size:11px;color:#94A3B8;margin-top:2px;line-height:1.3;">${escapeHtml(sk.tagline)}</div>
              ${!unlocked ? `<div style="font-size:10px;font-weight:700;color:${check.canBuy ? '#FDE047' : '#F87171'};margin-top:4px;">Requirement: ${escapeHtml(sk.unlockRequirementLabel)}</div>` : ''}
            </div>
          </div>
        </button>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="sr-topbar">
        <button type="button" id="sr-garage-back" class="sr-btn sr-btn-slate" style="padding:8px 14px;font-size:11px;">&larr; Back to Levels</button>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="sr-stat-pill" style="color:#FCD34D;">${progress.walletCoins} COINS</span>
          <span class="sr-stat-pill">HIGHEST LVL ${progress.highestUnlockedLevel}</span>
        </div>
      </div>

      <div style="flex:1;display:flex;justify-content:space-between;align-items:flex-end;padding:12px 16px 16px;gap:12px;">
        <!-- Bottom-left drag hint & camera angle presets -->
        <div class="sr-glass sr-pe" style="border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#94A3B8;">Drag Robot to Rotate &middot; Camera</div>
          <div style="display:flex;gap:6px;">
            <button type="button" data-cam-preset="quarter" class="sr-btn sr-btn-slate" style="padding:6px 10px;font-size:10px;">3/4 Hero</button>
            <button type="button" data-cam-preset="side" class="sr-btn sr-btn-slate" style="padding:6px 10px;font-size:10px;">Side</button>
            <button type="button" data-cam-preset="rear" class="sr-btn sr-btn-slate" style="padding:6px 10px;font-size:10px;">Rear</button>
          </div>
        </div>

        <!-- Right side drawer with 6 Robot Skins -->
        <div class="sr-glass sr-garage-drawer sr-scroll sr-pe" style="width:356px;max-height:calc(100% - 12px);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:8px;">
          <div style="padding-bottom:6px;border-bottom:1px solid rgba(148,163,184,0.16);">
            <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#A3D977;">Runner Locker</div>
            <div style="font-size:18px;font-weight:900;">Athlete Trail Outfits</div>
          </div>
          ${cardsHtml}
        </div>
      </div>
    `;

    this.root.querySelector('#sr-garage-back')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onBackToMap();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.camPreset as GarageCameraPreset;
        this.cb.onUserInteract();
        this.cb.onGarageCameraPreset(preset);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-skin-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const skinId = btn.dataset.skinId as RobotSkinId;
        this.cb.onUserInteract();
        this.cb.onSelectOrBuySkin(skinId);
      });
    });
  }

  public mountHud(initial: RunnerHudState): void {
    this.clearAnimTimers();
    this.root.innerHTML = `
      <div class="sr-topbar" style="padding:12px 16px;">
        <div class="sr-glass" style="border-radius:12px;padding:8px 14px;display:flex;align-items:center;gap:14px;border-color:${initial.world.accentHex}44;">
          <div>
            <div style="font-size:9px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:${initial.world.accentHex};">
              W${initial.world.id} &middot; LVL ${initial.level.id} ${escapeHtml(initial.level.name)}
            </div>
            <div id="sr-hud-score" style="font-size:22px;font-weight:900;line-height:1.1;font-variant-numeric:tabular-nums;">${initial.score.toLocaleString()}</div>
          </div>
          <div class="sr-hud-world-col" style="width:1px;height:28px;background:rgba(163,217,119,0.2);"></div>
          <div class="sr-hud-world-col">
            <div style="font-size:9px;font-weight:800;letter-spacing:0.1em;color:#A3D977;text-transform:uppercase;">World</div>
            <div style="font-size:13px;font-weight:800;color:#F8FAFC;white-space:nowrap;">${escapeHtml(initial.world.name)}</div>
          </div>
          <div style="width:1px;height:28px;background:rgba(163,217,119,0.2);"></div>
          <div>
            <div style="font-size:9px;font-weight:800;letter-spacing:0.1em;color:#39BDEB;text-transform:uppercase;">Speed</div>
            <div id="sr-hud-best" style="font-size:14px;font-weight:800;color:#39BDEB;font-variant-numeric:tabular-nums;">${Math.round((initial.speed ?? 23) * 1.4)} km/h</div>
          </div>
        </div>

        <div style="display:flex;align-items:center;gap:8px;">
          <span id="sr-hud-shield" class="sr-badge" style="display:none;background:rgba(8,126,186,0.28);color:#39BDEB;border:1px solid #39BDEB;">SHIELD</span>
          <span id="sr-hud-double" class="sr-badge" style="display:none;background:rgba(16,185,129,0.25);color:#6EE7B7;border:1px solid #34D399;">2X COINS</span>
          <div class="sr-stat-pill" style="color:#FCD34D;padding:8px 12px;">
            <span id="sr-hud-coins" style="font-variant-numeric:tabular-nums;">${initial.coins}</span> ${escapeHtml(initial.world.coinLabel.toUpperCase())}
          </div>
          <button type="button" id="sr-hud-mute" class="sr-btn sr-btn-icon">${initial.muted ? 'MUTE' : 'SFX'}</button>
          <button type="button" id="sr-hud-pause" class="sr-btn sr-btn-icon">II</button>
        </div>
      </div>

      <div id="sr-hud-pu-wrap" style="display:none;margin:0 auto;width:220px;" class="sr-glass">
        <div style="padding:5px 10px;">
          <div id="sr-hud-pu-label" style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;text-align:center;color:#FDE047;margin-bottom:3px;"></div>
          <div style="height:4px;border-radius:99px;background:rgba(148,163,184,0.22);overflow:hidden;">
            <div id="sr-hud-pu-bar" style="height:100%;width:100%;background:#FACC15;"></div>
          </div>
        </div>
      </div>

      <div style="flex:1;"></div>

      <!-- Bottom Telemetry & Mobile Controls -->
      <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding:12px 16px 16px;">
        <div style="display:flex;gap:8px;">
          <button type="button" id="sr-t-left" class="sr-touch-btn" aria-label="Move Left">&larr;</button>
          <button type="button" id="sr-t-right" class="sr-touch-btn" aria-label="Move Right">&rarr;</button>
        </div>

        <div class="sr-glass" style="flex:1;max-width:460px;border-radius:12px;padding:9px 14px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:800;">
            <span id="sr-hud-obj-label" style="color:${initial.world.accentHex};letter-spacing:0.06em;text-transform:uppercase;">TARGET 0 / ${initial.level.targetDistance}m</span>
            <span id="sr-hud-distance" style="color:#F8FAFC;font-variant-numeric:tabular-nums;">0m</span>
          </div>
          <div style="height:6px;border-radius:99px;background:rgba(148,163,184,0.2);overflow:hidden;">
            <div id="sr-hud-obj-bar" style="height:100%;width:0%;background:${initial.world.accentHex};transition:width 0.12s linear;"></div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:10px;color:#94A3B8;font-weight:700;">
            <span id="sr-hud-mission-label">${escapeHtml(initial.missionLabel)}</span>
            <div style="width:90px;height:4px;border-radius:99px;background:rgba(148,163,184,0.2);overflow:hidden;">
              <div id="sr-hud-mission-bar" style="height:100%;width:0%;background:#10B981;"></div>
            </div>
          </div>
        </div>

        <div style="display:flex;gap:8px;">
          <button type="button" id="sr-t-slide" class="sr-touch-btn" aria-label="Slide">SLD</button>
          <button type="button" id="sr-t-jump" class="sr-touch-btn" aria-label="Jump">JMP</button>
        </div>
      </div>
    `;

    this.hudRefs = {
      score: this.root.querySelector<HTMLElement>('#sr-hud-score'),
      distance: this.root.querySelector<HTMLElement>('#sr-hud-distance'),
      coins: this.root.querySelector<HTMLElement>('#sr-hud-coins'),
      best: this.root.querySelector<HTMLElement>('#sr-hud-best'),
      missionLabel: this.root.querySelector<HTMLElement>('#sr-hud-mission-label'),
      missionBar: this.root.querySelector<HTMLElement>('#sr-hud-mission-bar'),
      objLabel: this.root.querySelector<HTMLElement>('#sr-hud-obj-label'),
      objBar: this.root.querySelector<HTMLElement>('#sr-hud-obj-bar'),
      puWrap: this.root.querySelector<HTMLElement>('#sr-hud-pu-wrap'),
      puLabel: this.root.querySelector<HTMLElement>('#sr-hud-pu-label'),
      puBar: this.root.querySelector<HTMLElement>('#sr-hud-pu-bar'),
      shieldBadge: this.root.querySelector<HTMLElement>('#sr-hud-shield'),
      doubleBadge: this.root.querySelector<HTMLElement>('#sr-hud-double'),
      muteBtn: this.root.querySelector<HTMLElement>('#sr-hud-mute'),
    };

    this.root.querySelector('#sr-hud-pause')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onTogglePause();
    });
    this.root.querySelector('#sr-hud-mute')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onToggleMute();
    });
    this.root.querySelector('#sr-t-left')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.cb.onUserInteract();
      this.cb.onTouchLane(-1);
    });
    this.root.querySelector('#sr-t-right')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.cb.onUserInteract();
      this.cb.onTouchLane(1);
    });
    this.root.querySelector('#sr-t-jump')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.cb.onUserInteract();
      this.cb.onTouchJump();
    });
    this.root.querySelector('#sr-t-slide')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.cb.onUserInteract();
      this.cb.onTouchSlide();
    });

    this.updateHud(initial);
  }

  public updateHud(data: RunnerHudState): void {
    const r = this.hudRefs;
    if (r.score) r.score.textContent = data.score.toLocaleString();
    if (r.distance) r.distance.textContent = `${Math.floor(data.distance)}m`;
    if (r.coins) r.coins.textContent = String(data.coins);
    if (r.best) r.best.textContent = `${Math.round((data.speed ?? 23) * 1.4)} km/h`;
    if (r.missionLabel) r.missionLabel.textContent = data.missionLabel;
    if (r.missionBar) r.missionBar.style.width = `${Math.max(0, Math.min(100, data.missionPct * 100))}%`;
    if (r.objLabel) {
      r.objLabel.textContent =
        data.distance >= data.level.targetDistance
          ? 'TARGET REACHED — KEEP GOING!'
          : `TARGET ${Math.floor(data.distance)} / ${data.level.targetDistance}m`;
    }
    if (r.objBar) r.objBar.style.width = `${Math.max(0, Math.min(100, data.objectivePct * 100))}%`;
    if (r.shieldBadge) r.shieldBadge.style.display = data.hasShield ? 'inline-flex' : 'none';
    if (r.doubleBadge) r.doubleBadge.style.display = data.doubleCoins ? 'inline-flex' : 'none';
    if (r.muteBtn) r.muteBtn.textContent = data.muted ? 'MUTE' : 'SFX';

    if (r.puWrap && r.puLabel && r.puBar) {
      if (data.activePowerUp) {
        r.puWrap.style.display = 'block';
        r.puLabel.textContent = data.activePowerUp.label;
        r.puBar.style.width = `${Math.max(0, Math.min(100, data.activePowerUp.pct * 100))}%`;
      } else {
        r.puWrap.style.display = 'none';
      }
    }
  }

  public flashCoinGain(amount: number): void {
    const tag = document.createElement('span');
    tag.className = 'sr-coin-float';
    tag.textContent = `+${amount} COIN`;
    this.root.appendChild(tag);
    gsap.fromTo(
      tag,
      { opacity: 0, y: 6, scale: 0.8 },
      {
        opacity: 1,
        y: -16,
        scale: 1.08,
        duration: 0.55,
        ease: 'power2.out',
        onComplete: () => tag.remove(),
      }
    );
    if (this.hudRefs.coins) {
      gsap.fromTo(this.hudRefs.coins, { scale: 1.25 }, { scale: 1, duration: 0.22, ease: 'back.out(2)' });
    }
  }

  public showToast(msg: string): void {
    const old = this.root.querySelector('.sr-toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'sr-toast';
    el.innerHTML = `${iconCrystalCrownSvg(15)}<span>${escapeHtml(msg)}</span>`;
    this.root.appendChild(el);
    gsap.fromTo(el, { opacity: 0, x: 18, scale: 0.96 }, { opacity: 1, x: 0, scale: 1, duration: 0.24, ease: 'power2.out' });
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      gsap.to(el, { opacity: 0, y: -6, duration: 0.22, onComplete: () => el.remove() });
      this.toastTimer = null;
    }, 2100);
  }

  public renderPause(
    muted: boolean,
    ctx?: { level?: RunnerLevel; world?: WorldDefinition; distance?: number }
  ): void {
    this.clearHudRefs();
    if (ctx) this.lastPauseCtx = ctx;
    const audio = this.cb.onGetAudioState?.() ?? { muted, volume: 0.75 };
    const activeCtx = this.lastPauseCtx;

    if (this.pauseSubModal === 'instructions') {
      this.root.innerHTML = `
        <div class="sr-backdrop" role="dialog" aria-modal="true" aria-label="Trail Field Guide">
          <div class="sr-atelier-modal" style="max-width:520px;padding:22px 24px;">
            <div class="sr-atelier-top-sheen"></div>
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px;">
              <div>
                <div style="font-size:10px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#18A875;">Trail Field Guide</div>
                <h2 style="margin:3px 0 0;font-size:21px;font-weight:900;color:#F6F8F7;">How To Conquer Stratos Trails</h2>
              </div>
              <button type="button" id="sr-inst-close" class="sr-btn sr-btn-slate" style="padding:7px 13px;font-size:11px;">Back</button>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;">
              <div style="padding:12px 14px;border-radius:14px;background:rgba(17,26,25,0.72);border:1px solid rgba(232,180,79,0.2);">
                <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#E8B44F;margin-bottom:8px;">Controls</div>
                <div style="display:flex;flex-direction:column;gap:7px;font-size:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;"><span>Switch Lane</span><span style="font-family:monospace;color:#48B9E8;font-weight:800;">A / D · ← / →</span></div>
                  <div style="display:flex;justify-content:space-between;align-items:center;"><span>Jump Hazard</span><span style="font-family:monospace;color:#18A875;font-weight:800;">W / ↑ / Space</span></div>
                  <div style="display:flex;justify-content:space-between;align-items:center;"><span>Slide Under</span><span style="font-family:monospace;color:#E8B44F;font-weight:800;">S / ↓</span></div>
                  <div style="display:flex;justify-content:space-between;align-items:center;"><span>Pause</span><span style="font-family:monospace;color:#9FB5B0;font-weight:800;">P / Esc</span></div>
                </div>
              </div>
              <div style="padding:12px 14px;border-radius:14px;background:rgba(18,60,67,0.4);border:1px solid rgba(72,185,232,0.22);">
                <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#48B9E8;margin-bottom:8px;">Trail Obstacles</div>
                <ul style="margin:0;padding-left:15px;font-size:11.5px;line-height:1.5;color:#D8E4E0;">
                  <li><strong style="color:#E8B44F;">Jump</strong> over mossy fallen logs, river boulders, wheels &amp; bridge gaps.</li>
                  <li><strong style="color:#18A875;">Slide</strong> cleanly beneath carved wooden barriers &amp; arches.</li>
                  <li><strong style="color:#9875E8;">Dodge</strong> glowing energy gates, crystal spires &amp; ancient trunks.</li>
                </ul>
              </div>
            </div>

            <div style="padding:11px 14px;border-radius:14px;background:rgba(23,77,53,0.28);border:1px solid rgba(24,168,117,0.28);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
              <span style="font-size:11.5px;color:#D8E4E0;">Collect <strong style="color:#48B9E8;">Shield</strong>, <strong style="color:#E8B44F;">Sprint Orb</strong>, <strong style="color:#18A875;">Magnet</strong> &amp; <strong style="color:#9875E8;">2x Gems</strong> along safe lanes.</span>
            </div>

            <button type="button" id="sr-inst-resume" class="sr-btn sr-btn-primary" style="width:100%;">Return to Pause Menu</button>
          </div>
        </div>
      `;
      const card = this.root.querySelector('.sr-atelier-modal');
      if (card) gsap.fromTo(card, { opacity: 0, y: 12, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: 'power3.out' });
      const back = () => {
        this.pauseSubModal = null;
        this.renderPause(audio.muted);
      };
      this.root.querySelector('#sr-inst-close')?.addEventListener('click', back);
      this.root.querySelector('#sr-inst-resume')?.addEventListener('click', back);
      return;
    }

    if (this.pauseSubModal === 'confirm_restart' || this.pauseSubModal === 'confirm_exit') {
      const isRestart = this.pauseSubModal === 'confirm_restart';
      this.root.innerHTML = `
        <div class="sr-backdrop" role="dialog" aria-modal="true" aria-label="${isRestart ? 'Restart Trail?' : 'Exit to Trail Map?'}">
          <div class="sr-atelier-modal" style="max-width:390px;padding:24px;text-align:center;">
            <div class="sr-atelier-top-sheen"></div>
            <div style="width:48px;height:48px;margin:0 auto 10px;border-radius:14px;background:rgba(128,80,46,0.28);border:1px solid rgba(232,180,79,0.45);display:flex;align-items:center;justify-content:center;color:#E8B44F;">
              ${iconCompassSvg(22)}
            </div>
            <h2 style="margin:0 0 6px;font-size:21px;font-weight:900;color:#F6F8F7;">${isRestart ? 'Restart This Trail?' : 'Return to Trail Map?'}</h2>
            <p style="margin:0 0 18px;font-size:12.5px;line-height:1.5;color:#9FB5B0;">Your current run distance and unbanked trail coins in this attempt will reset.</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <button type="button" id="sr-c-cancel" class="sr-btn sr-btn-slate">Cancel</button>
              <button type="button" id="sr-c-ok" class="sr-btn ${isRestart ? 'sr-btn-amber' : 'sr-btn-danger'}">${isRestart ? 'Restart Trail' : 'Exit Trail'}</button>
            </div>
          </div>
        </div>
      `;
      const card = this.root.querySelector('.sr-atelier-modal');
      if (card) gsap.fromTo(card, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'power3.out' });
      this.root.querySelector('#sr-c-cancel')?.addEventListener('click', () => {
        this.pauseSubModal = null;
        this.renderPause(audio.muted);
      });
      this.root.querySelector('#sr-c-ok')?.addEventListener('click', () => {
        const act = this.pauseSubModal;
        this.pauseSubModal = null;
        this.cb.onUserInteract();
        if (act === 'confirm_restart') this.cb.onRestart();
        else this.cb.onBackToMap();
      });
      return;
    }

    if (this.pauseSubModal === 'settings') {
      this.root.innerHTML = `
        <div class="sr-backdrop" role="dialog" aria-modal="true" aria-label="Trail Sound Settings">
          <div class="sr-atelier-modal" style="max-width:420px;padding:22px 24px;display:flex;flex-direction:column;gap:14px;">
            <div class="sr-atelier-top-sheen"></div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div style="font-size:10px;font-weight:800;letter-spacing:0.14em;color:#48B9E8;text-transform:uppercase;">Atelier Audio</div>
                <div style="font-size:20px;font-weight:900;color:#F6F8F7;">Sound &amp; Effects</div>
              </div>
              <button type="button" id="sr-s-back" class="sr-btn sr-btn-slate" style="padding:7px 13px;font-size:11px;">Back</button>
            </div>

            <div style="padding:14px;border-radius:14px;background:rgba(17,26,25,0.78);border:1px solid rgba(72,185,232,0.22);display:flex;flex-direction:column;gap:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;">
                <span>Sound Effects &amp; Ambience</span>
                <button type="button" id="sr-s-mute" class="sr-btn ${audio.muted ? 'sr-btn-slate' : 'sr-btn-primary'}" style="padding:6px 14px;font-size:11px;">${audio.muted ? 'Muted' : 'Active'}</button>
              </div>
              <div>
                <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#9FB5B0;margin-bottom:7px;">
                  <span>Master Volume</span>
                  <span id="sr-vol-lbl" style="color:#E8B44F;font-variant-numeric:tabular-nums;">${Math.round(audio.volume * 100)}%</span>
                </div>
                <input id="sr-vol-range" type="range" min="0" max="100" value="${Math.round(audio.volume * 100)}" style="width:100%;accent-color:#18A875;cursor:pointer;" />
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
              <button type="button" id="sr-s-reset" class="sr-btn sr-btn-ghost-link">Reset Default</button>
              <button type="button" id="sr-s-done" class="sr-btn sr-btn-primary">Done</button>
            </div>
          </div>
        </div>
      `;
      const card = this.root.querySelector('.sr-atelier-modal');
      if (card) gsap.fromTo(card, { opacity: 0, scale: 0.95, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.22, ease: 'power3.out' });
      const closeSettings = () => {
        this.pauseSubModal = null;
        this.renderPause(this.cb.onGetAudioState?.().muted ?? audio.muted);
      };
      this.root.querySelector('#sr-s-back')?.addEventListener('click', closeSettings);
      this.root.querySelector('#sr-s-done')?.addEventListener('click', closeSettings);
      this.root.querySelector('#sr-s-mute')?.addEventListener('click', () => {
        this.cb.onUserInteract();
        this.cb.onToggleMute();
        this.renderPause(this.cb.onGetAudioState?.().muted ?? !audio.muted);
      });
      this.root.querySelector<HTMLInputElement>('#sr-vol-range')?.addEventListener('input', (e) => {
        const val = Number((e.target as HTMLInputElement).value);
        const lbl = this.root.querySelector('#sr-vol-lbl');
        if (lbl) lbl.textContent = `${val}%`;
        this.cb.onSetVolume?.(val / 100);
      });
      this.root.querySelector('#sr-s-reset')?.addEventListener('click', () => {
        if (this.cb.onGetAudioState?.().muted) this.cb.onToggleMute();
        this.cb.onSetVolume?.(0.75);
        this.renderPause(false);
      });
      return;
    }

    const trailSub = activeCtx.world && activeCtx.level
      ? `World ${activeCtx.world.id} · ${escapeHtml(activeCtx.level.name)} · ${Math.floor(activeCtx.distance ?? 0)}m`
      : 'Trail Run & Power-Up Timers Paused';

    this.root.innerHTML = `
      <div class="sr-backdrop" role="dialog" aria-modal="true" aria-label="Trail Paused">
        <div class="sr-atelier-modal" style="max-width:390px;padding:24px;text-align:center;display:flex;flex-direction:column;gap:10px;">
          <div class="sr-atelier-top-sheen"></div>
          <div style="font-size:10px;font-weight:800;letter-spacing:0.16em;color:#18A875;text-transform:uppercase;">Stratos Runner 3D</div>
          <h2 style="margin:0;font-size:25px;font-weight:900;letter-spacing:-0.02em;color:#F6F8F7;">Trail Paused</h2>
          <p style="margin:0 0 6px;font-size:12px;color:#9FB5B0;">${trailSub}</p>
          <button type="button" id="sr-p-resume" class="sr-btn sr-btn-primary">Resume Run</button>
          <button type="button" id="sr-p-restart" class="sr-btn sr-btn-amber">Restart Trail</button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" id="sr-p-settings" class="sr-btn sr-btn-teal" style="font-size:12px;">Settings</button>
            <button type="button" id="sr-p-help" class="sr-btn sr-btn-teal" style="font-size:12px;">How To Play</button>
          </div>
          <button type="button" id="sr-p-map" class="sr-btn sr-btn-ghost-link" style="margin-top:2px;">Back to Levels</button>
        </div>
      </div>
    `;
    const pm = this.root.querySelector('.sr-atelier-modal');
    if (pm) gsap.fromTo(pm, { opacity: 0, scale: 0.94, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.24, ease: 'power3.out' });
    this.root.querySelector('#sr-p-resume')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onTogglePause();
    });
    this.root.querySelector('#sr-p-restart')?.addEventListener('click', () => {
      this.pauseSubModal = 'confirm_restart';
      this.renderPause(audio.muted);
    });
    this.root.querySelector('#sr-p-settings')?.addEventListener('click', () => {
      this.pauseSubModal = 'settings';
      this.renderPause(audio.muted);
    });
    this.root.querySelector('#sr-p-help')?.addEventListener('click', () => {
      this.pauseSubModal = 'instructions';
      this.renderPause(audio.muted);
    });
    this.root.querySelector('#sr-p-map')?.addEventListener('click', () => {
      this.pauseSubModal = 'confirm_exit';
      this.renderPause(audio.muted);
    });
  }

  public renderResultPopup(
    level: RunnerLevel,
    world: WorldDefinition,
    score: number,
    distance: number,
    coins: number,
    evalRes: RunEvaluationResult,
    crashReason?: string,
    nextCountdownSec?: number,
    obstaclesCrossed = 0
  ): void {
    this.clearAnimTimers();
    this.clearHudRefs();

    const victory = evalRes.completedTarget;
    const nextLvl = evalRes.unlockedNextLevel;
    const bestShown = Math.max(score, evalRes.previousBestScore);
    const distPct = Math.max(0, Math.min(100, Math.round((distance / Math.max(1, level.targetDistance)) * 100)));

    if (!victory) {
      this.root.innerHTML = `
        <div class="sr-backdrop sr-backdrop--fail" role="dialog" aria-modal="true" aria-label="Trail Run Ended">
          <div class="sr-atelier-modal sr-atelier-modal--fail" style="max-width:460px;padding:24px;text-align:center;">
            <div class="sr-atelier-top-sheen" style="background:linear-gradient(90deg, transparent, rgba(232,180,79,0.72), rgba(128,80,46,0.6), transparent);"></div>
            <div id="sr-res-emblem" style="display:flex;justify-content:center;margin-bottom:6px;">${failCrestSvg()}</div>
            <div style="font-size:10px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#E8B44F;">
              World ${world.id} &middot; ${escapeHtml(world.name)} &middot; Trail ${level.id}
            </div>
            <h2 style="font-size:25px;font-weight:900;letter-spacing:-0.02em;margin:4px 0 4px;color:#F6F8F7;">
              ${escapeHtml(level.name)} Halted
            </h2>
            <p style="font-size:12.5px;color:#D6C4B0;margin:0 0 14px;">
              ${escapeHtml(crashReason ?? 'Keep your stride steady through the valley. Ready for another run?')}
            </p>

            <!-- Trail Distance Progress -->
            <div style="padding:10px 14px;border-radius:12px;background:rgba(17,26,25,0.75);border:1px solid rgba(119,125,131,0.22);margin-bottom:12px;">
              <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:#9FB5B0;margin-bottom:6px;">
                <span>TRAIL DISTANCE PROGRESS</span>
                <span style="color:#48B9E8;font-variant-numeric:tabular-nums;">${Math.floor(distance)}m / ${level.targetDistance}m (${distPct}%)</span>
              </div>
              <div style="height:6px;border-radius:999px;background:rgba(119,125,131,0.22);overflow:hidden;">
                <div style="height:100%;width:${distPct}%;background:linear-gradient(90deg, #48B9E8, #E8B44F);"></div>
              </div>
            </div>

            <!-- Integrated Ledger -->
            <div class="sr-score-ledger" style="margin-bottom:16px;">
              <div class="sr-ledger-top" style="grid-template-columns:1fr 1fr;">
                <div style="text-align:left;">
                  <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;color:#9FB5B0;">FINAL SCORE</div>
                  <div id="sr-res-score" style="font-size:30px;font-weight:900;color:#F6F8F7;font-variant-numeric:tabular-nums;">0</div>
                </div>
                <div style="text-align:right;">
                  <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;color:#9FB5B0;">BEST SCORE</div>
                  <div style="font-size:20px;font-weight:800;color:#E8B44F;font-variant-numeric:tabular-nums;">${bestShown.toLocaleString()}</div>
                </div>
              </div>
              <div class="sr-ledger-sub">
                <div class="sr-ledger-cell">
                  <div style="font-size:9.5px;font-weight:800;color:#9FB5B0;letter-spacing:0.08em;">COINS</div>
                  <div style="font-size:14px;font-weight:800;color:#E8B44F;display:inline-flex;align-items:center;gap:4px;margin-top:2px;">${iconCoinSvg(14)} +${evalRes.coinsEarnedTotal}</div>
                </div>
                <div class="sr-ledger-cell">
                  <div style="font-size:9.5px;font-weight:800;color:#9FB5B0;letter-spacing:0.08em;">XP EARNED</div>
                  <div style="font-size:14px;font-weight:800;color:#18A875;display:inline-flex;align-items:center;gap:4px;margin-top:2px;">${iconXpSvg(14)} +${evalRes.xpAwarded}</div>
                </div>
                <div class="sr-ledger-cell">
                  <div style="font-size:9.5px;font-weight:800;color:#9FB5B0;letter-spacing:0.08em;">CROSSED</div>
                  <div style="font-size:14px;font-weight:800;color:#48B9E8;margin-top:2px;">${obstaclesCrossed}</div>
                </div>
              </div>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="button" id="sr-res-replay" class="sr-btn sr-btn-amber" style="flex:1;min-width:160px;">Retry Trail</button>
              <button type="button" id="sr-res-map" class="sr-btn sr-btn-slate">Back to Levels</button>
            </div>
          </div>
        </div>
      `;
    } else {
      // PREMIUM TRAIL COMPLETE POPUP REDESIGN
      const starOffsets = [
        { n: 1, size: 36, dy: 4 },
        { n: 2, size: 46, dy: -6 },
        { n: 3, size: 36, dy: 4 },
      ];
      const starsHtml = starOffsets
        .map(
          ({ n, size, dy }) => `
          <span class="sr-v-star" style="display:inline-flex;transform:translateY(${dy}px);filter:${
            evalRes.starsEarned >= n ? 'drop-shadow(0 4px 12px rgba(232,180,79,0.55))' : 'none'
          };">
            ${starSvg(evalRes.starsEarned >= n, size)}
          </span>`
        )
        .join('');

      const nextWorldObj = nextLvl ? RUNNER_WORLDS.find((w) => w.id === nextLvl.worldId) ?? world : world;
      const nextImg = nextLvl
        ? `/images/games/stratos-runner-3d/worlds/world-0${nextWorldObj.id}-${nextWorldObj.slug}.webp`
        : '';

      const unlockBannerHtml =
        evalRes.didUnlockNextLevel && nextLvl
          ? `<div style="margin-bottom:10px;padding:7px 12px;border-radius:10px;background:rgba(24,168,117,0.16);border:1px solid rgba(24,168,117,0.42);display:inline-flex;align-items:center;gap:7px;font-size:11px;font-weight:800;letter-spacing:0.08em;color:#18A875;text-transform:uppercase;">
               ${iconCompassSvg(14)} Trail Unlocked: Level ${nextLvl.id} · ${escapeHtml(nextLvl.name)}
             </div>`
          : '';

      const achHtml = evalRes.unlockedAchievement
        ? `<div style="margin-top:10px;padding:9px 12px;border-radius:12px;background:linear-gradient(120deg, rgba(152,117,232,0.18), rgba(232,180,79,0.14));border:1px solid rgba(152,117,232,0.48);display:flex;align-items:center;justify-content:center;gap:8px;font-size:11.5px;font-weight:800;color:#F6F8F7;">
             ${iconCrystalCrownSvg(16)} <span><span style="color:#9875E8;">ACHIEVEMENT UNLOCKED:</span> ${escapeHtml(evalRes.unlockedAchievement.title)}</span>
           </div>`
        : '';

      const coinsGoal = level.missions.find((m) => m.type === 'coins')?.target ?? 10;

      this.root.innerHTML = `
        <div class="sr-backdrop" role="dialog" aria-modal="true" aria-label="Trail Completed">
          <canvas id="sr-confetti-canvas" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;"></canvas>
          <div id="sr-victory-card" class="sr-atelier-modal" style="max-width:520px;padding:22px 24px 20px;text-align:center;">
            <div class="sr-atelier-top-sheen"></div>

            <!-- Top Section: 3D Trophy, Title & Animated Stars -->
            <div id="sr-v-trophy" style="display:flex;justify-content:center;margin-bottom:2px;">${trophy3DSvg()}</div>
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#18A875;">
              World ${world.id} &middot; ${escapeHtml(world.name)} &middot; Trail ${level.id}
            </div>
            <h2 style="font-size:27px;font-weight:900;letter-spacing:-0.02em;margin:3px 0 10px;color:#F6F8F7;">
              TRAIL COMPLETED
            </h2>
            <div style="display:flex;justify-content:center;align-items:center;gap:14px;margin-bottom:14px;">
              ${starsHtml}
            </div>

            ${unlockBannerHtml}

            <!-- Integrated Score & Rewards Ledger -->
            <div class="sr-score-ledger" style="margin-bottom:12px;">
              <div class="sr-ledger-top">
                <div style="text-align:left;">
                  <div style="display:flex;align-items:center;gap:8px;font-size:10px;font-weight:800;letter-spacing:0.12em;color:#9FB5B0;">
                    <span>FINAL SCORE</span>
                    ${evalRes.isNewRecord ? `<span class="sr-badge" style="background:rgba(232,180,79,0.22);color:#E8B44F;border:1px solid rgba(232,180,79,0.5);">NEW BEST</span>` : ''}
                  </div>
                  <div id="sr-res-score" style="font-size:34px;font-weight:900;line-height:1.08;color:#F6F8F7;font-variant-numeric:tabular-nums;">0</div>
                </div>
                <div style="display:flex;flex-direction:column;gap:4px;text-align:right;">
                  <div>
                    <span style="font-size:10px;font-weight:700;letter-spacing:0.08em;color:#9FB5B0;">BEST </span>
                    <span style="font-size:15px;font-weight:900;color:#E8B44F;font-variant-numeric:tabular-nums;">${bestShown.toLocaleString()}</span>
                  </div>
                  <div>
                    <span style="font-size:10px;font-weight:700;letter-spacing:0.08em;color:#9FB5B0;">DISTANCE </span>
                    <span style="font-size:14px;font-weight:800;color:#48B9E8;font-variant-numeric:tabular-nums;">${Math.floor(distance)}m / ${level.targetDistance}m</span>
                  </div>
                </div>
              </div>
              <div class="sr-ledger-sub">
                <div class="sr-ledger-cell">
                  <div style="font-size:9.5px;font-weight:800;letter-spacing:0.1em;color:#9FB5B0;">COINS EARNED</div>
                  <div style="font-size:15px;font-weight:900;color:#E8B44F;display:inline-flex;align-items:center;gap:5px;margin-top:2px;">
                    ${iconCoinSvg(15)} +${evalRes.coinsEarnedTotal}
                  </div>
                </div>
                <div class="sr-ledger-cell">
                  <div style="font-size:9.5px;font-weight:800;letter-spacing:0.1em;color:#9FB5B0;">XP EARNED</div>
                  <div style="font-size:15px;font-weight:900;color:#18A875;display:inline-flex;align-items:center;gap:5px;margin-top:2px;">
                    ${iconXpSvg(15)} +${evalRes.xpAwarded}
                  </div>
                </div>
                <div class="sr-ledger-cell">
                  <div style="font-size:9.5px;font-weight:800;letter-spacing:0.1em;color:#9FB5B0;">TRAIL RATE</div>
                  <div style="font-size:15px;font-weight:900;color:#F6F8F7;margin-top:2px;">${evalRes.starsEarned}/3 Stars</div>
                </div>
              </div>
            </div>

            <!-- Achievement Objectives Section -->
            <div class="sr-obj-strip">
              <div class="sr-obj-pill">
                <span style="color:#18A875;flex-shrink:0;">${iconCompassSvg(16)}</span>
                <div style="min-width:0;">
                  <div style="font-size:9.5px;font-weight:800;letter-spacing:0.06em;color:#9FB5B0;text-transform:uppercase;">Distance</div>
                  <div style="font-size:12px;font-weight:800;color:#F6F8F7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${Math.floor(distance)}m Reached</div>
                </div>
              </div>
              <div class="sr-obj-pill ${coins >= coinsGoal ? '' : 'is-pending'}">
                <span style="color:${coins >= coinsGoal ? '#E8B44F' : '#777D83'};flex-shrink:0;">${iconGemSvg(16)}</span>
                <div style="min-width:0;">
                  <div style="font-size:9.5px;font-weight:800;letter-spacing:0.06em;color:#9FB5B0;text-transform:uppercase;">Gems</div>
                  <div style="font-size:12px;font-weight:800;color:#F6F8F7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${coins}/${coinsGoal} Collected</div>
                </div>
              </div>
              <div class="sr-obj-pill ${obstaclesCrossed > 0 ? '' : 'is-pending'}">
                <span style="color:#48B9E8;flex-shrink:0;">${iconHurdleSvg(16)}</span>
                <div style="min-width:0;">
                  <div style="font-size:9.5px;font-weight:800;letter-spacing:0.06em;color:#9FB5B0;text-transform:uppercase;">Obstacles</div>
                  <div style="font-size:12px;font-weight:800;color:#F6F8F7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${obstaclesCrossed} Crossed</div>
                </div>
              </div>
            </div>

            ${achHtml}

            <!-- Next Trail Preview Section -->
            ${
              nextLvl
                ? `<div style="margin-top:12px;padding:9px 12px;border-radius:14px;background:rgba(17,26,25,0.82);border:1px solid rgba(24,168,117,0.28);display:flex;align-items:center;justify-content:space-between;gap:12px;text-align:left;">
                     <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                       <img src="${nextImg}" alt="${escapeHtml(nextWorldObj.name)}" style="width:64px;height:42px;object-fit:cover;border-radius:9px;border:1px solid rgba(232,180,79,0.45);flex-shrink:0;" />
                       <div style="min-width:0;">
                         <div style="font-size:9.5px;font-weight:800;letter-spacing:0.12em;color:#E8B44F;text-transform:uppercase;">Next Trail &middot; Level ${nextLvl.id}</div>
                         <div style="font-size:14px;font-weight:900;color:#F6F8F7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(nextLvl.name)}</div>
                         <div style="font-size:10.5px;color:#9FB5B0;">${escapeHtml(nextWorldObj.name)} &middot; Target ${nextLvl.targetDistance}m</div>
                       </div>
                     </div>
                     ${
                       nextCountdownSec
                         ? `<span id="sr-next-countdown" style="padding:4px 9px;border-radius:999px;background:rgba(24,168,117,0.18);border:1px solid rgba(24,168,117,0.45);color:#18A875;font-size:12px;font-weight:900;font-variant-numeric:tabular-nums;flex-shrink:0;">${nextCountdownSec}s</span>`
                         : ''
                     }
                   </div>`
                : ''
            }

            <!-- Action Buttons -->
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:16px;">
              ${
                nextLvl
                  ? `<button type="button" id="sr-res-next" class="sr-btn sr-btn-victory" style="flex:1.4;min-width:165px;">Next Trail &rarr;</button>`
                  : ''
              }
              <button type="button" id="sr-res-replay" class="sr-btn sr-btn-teal" style="flex:1;min-width:110px;">Replay</button>
            </div>
            <div style="margin-top:4px;">
              <button type="button" id="sr-res-map" class="sr-btn sr-btn-ghost-link">Back to Levels</button>
            </div>
          </div>
        </div>
      `;
    }

    // Restrained GSAP Choreography
    const modalEl = this.root.querySelector<HTMLElement>('.sr-atelier-modal');
    if (modalEl) {
      gsap.fromTo(modalEl, { opacity: 0, y: 18, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power3.out' });
    }
    if (victory) {
      const trophyEl = this.root.querySelector<HTMLElement>('#sr-v-trophy');
      if (trophyEl) {
        gsap.fromTo(trophyEl, { opacity: 0, y: -10, scale: 0.78 }, { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'back.out(1.4)', delay: 0.08 });
      }
      const stars = this.root.querySelectorAll('.sr-v-star');
      if (stars.length > 0) {
        gsap.fromTo(
          stars,
          { opacity: 0, scale: 0.45 },
          { opacity: 1, scale: 1, duration: 0.36, stagger: 0.14, delay: 0.16, ease: 'back.out(1.6)' }
        );
      }
      this.startConfetti(world.accentHex);
    }

    const scoreEl = this.root.querySelector('#sr-res-score');
    if (scoreEl) {
      const counter = { val: 0 };
      this.countTween = gsap.to(counter, {
        val: score,
        duration: 0.72,
        delay: 0.12,
        ease: 'power2.out',
        onUpdate: () => {
          scoreEl.textContent = Math.round(counter.val).toLocaleString();
        },
      });
    }

    this.root.querySelector('#sr-res-next')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onCancelAutoAdvance();
      if (!nextLvl) return;
      const card = this.root.querySelector('#sr-victory-card');
      if (card) {
        gsap.to(card, {
          opacity: 0,
          scale: 0.97,
          y: -8,
          duration: 0.18,
          ease: 'power2.in',
          onComplete: () => this.cb.onNextLevel(nextLvl),
        });
      } else {
        this.cb.onNextLevel(nextLvl);
      }
    });
    this.root.querySelector('#sr-res-replay')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onCancelAutoAdvance();
      this.cb.onRestart();
    });
    this.root.querySelector('#sr-res-map')?.addEventListener('click', () => {
      this.cb.onUserInteract();
      this.cb.onCancelAutoAdvance();
      this.cb.onBackToMap();
    });
  }

  public updateNextCountdown(sec: number): void {
    const el = this.root.querySelector('#sr-next-countdown');
    if (el) el.textContent = sec > 0 ? `${sec}s` : '';
  }

  private startConfetti(accentHex: string): void {
    const canvas = this.root.querySelector<HTMLCanvasElement>('#sr-confetti-canvas');
    if (!canvas) return;
    canvas.width = canvas.clientWidth || 800;
    canvas.height = canvas.clientHeight || 500;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = [accentHex, '#E8B44F', '#18A875', '#48B9E8', '#9875E8'];
    const parts = Array.from({ length: 42 }, () => ({
      x: Math.random() * canvas.width,
      y: -15 - Math.random() * canvas.height * 0.4,
      vx: (Math.random() - 0.5) * 1.9,
      vy: 1.9 + Math.random() * 2.5,
      s: 4 + Math.random() * 4.5,
      r: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.16,
      c: palette[Math.floor(Math.random() * palette.length)],
    }));

    const start = performance.now();
    const step = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s * 0.5, -p.s * 0.28, p.s, p.s * 0.56);
        ctx.restore();
      }
      if (now - start < 2900) {
        this.confettiRafId = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    this.confettiRafId = requestAnimationFrame(step);
  }

  public dispose(): void {
    this.clearAnimTimers();
    this.root.remove();
  }
}
