import gsap from 'gsap';
import {
  injectGameUiKitStyles,
  renderConfirmModalHtml,
  renderInstructionsModalHtml,
  renderStarSvg,
  renderTrophySvg,
  type GameInstructionSpec,
} from '@playgrid/game-sdk';
import { TOTAL_LEVELS, getLevelDifficultySpec } from '../engine/WaterSortPuzzle.js';
import type {
  VictorySummary,
  WaterDifficulty,
  WaterSortHudState,
  WaterSortProgressState,
  WaterSortSettings,
} from '../types.js';

export interface WaterSortUICallbacks {
  onPlayLevel: (level: number) => void;
  onStartTutorial: () => void;
  onSkipTutorial: () => void;
  onUndo: () => void;
  onRestart: () => void;
  onHint: () => void;
  onAddExtraTube: () => void;
  onPause: () => void;
  onResume: () => void;
  onOpenMenu: () => void;
  onToggleMute: () => void;
  onUpdateSettings: (patch: Partial<WaterSortSettings>) => void;
}

const WATER_SORT_INSTRUCTIONS: GameInstructionSpec = {
  gameTitle: 'Water Sort Puzzle 3D',
  subtitle: 'Optical Glass Elixir Laboratory',
  objective: 'Sort coloured liquids across the glass bottles until each non-empty bottle holds 4 matching units.',
  controls: [
    { action: 'Select / Pour Bottle', keys: ['Click', 'Tap'] },
    { action: 'Undo Move', keys: ['Z', 'U'] },
    { action: 'Hint', keys: ['H'] },
    { action: 'Restart Level', keys: ['R'] },
    { action: 'Pause', keys: ['Esc'] },
  ],
  howToPlay: [
    'Tap a bottle to lift it, then tap a destination bottle to pour.',
    'Liquids pour only into an empty bottle or onto the same colour with free capacity.',
    'Use Undo, Hint, or +1 Bottle whenever you want to rethink a sequence.',
  ],
  scoringRules: [
    'Earn 1 to 3 Stars by solving near the Par move count.',
    'Completed levels grant Gold Coins to unlock extra sorting bottles.',
  ],
  specialMechanics: [
    '120 solver-verified puzzles across Easy, Medium, Hard, and Expert tiers.',
    'Matching contiguous top layers pour together in one fluid stream.',
  ],
};

const DIFF_META: Record<WaterDifficulty, { label: string; color: string }> = {
  easy: { label: 'Easy', color: '#E9C46A' },
  medium: { label: 'Medium', color: '#D4AF37' },
  hard: { label: 'Hard', color: '#C4774A' },
  expert: { label: 'Expert', color: '#F3D08A' },
};

function iconDifficulty(diff: WaterDifficulty): string {
  const bars = diff === 'easy' ? 1 : diff === 'medium' ? 2 : diff === 'hard' ? 3 : 4;
  const color = DIFF_META[diff].color;
  return `<svg viewBox="0 0 18 16" width="14" height="13" aria-hidden="true" style="flex-shrink:0;">
    ${[0, 1, 2, 3]
      .map((i) => {
        const active = i < bars;
        const h = 3.5 + i * 2.8;
        const y = 14.5 - h;
        return `<rect x="${1 + i * 4.2}" y="${y}" width="2.8" height="${h}" rx="1.2" fill="${
          active ? color : 'rgba(148,163,184,0.22)'
        }" />`;
      })
      .join('')}
  </svg>`;
}

function iconTubeProgress(): string {
  return `<svg viewBox="0 0 16 20" width="13" height="16" aria-hidden="true" style="flex-shrink:0;">
    <path d="M5.5 2 H10.5 V6 L12.5 8.8 V15.5 C12.5 17.2 11.2 18.4 9.5 18.4 H6.5 C4.8 18.4 3.5 17.2 3.5 15.5 V8.8 L5.5 6 Z" fill="none" stroke="#CBD5E1" stroke-width="1.35"/>
    <rect x="4.8" y="10.2" width="6.4" height="6.8" rx="2.4" fill="#D4AF37"/>
    <path d="M4.2 2 H11.8" stroke="#F3D08A" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`;
}

function iconGoldCoin(): string {
  return `<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" style="flex-shrink:0;">
    <circle cx="10" cy="10" r="8.2" fill="url(#wsCoinGrad)" stroke="#FDE68A" stroke-width="1.25"/>
    <circle cx="10" cy="10" r="5.5" fill="none" stroke="#854D0E" stroke-opacity="0.45" stroke-width="1"/>
    <polygon points="10,6.2 12.6,10 10,13.8 7.4,10" fill="#FEF08A" fill-opacity="0.9"/>
    <defs>
      <linearGradient id="wsCoinGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FDE047"/>
        <stop offset="55%" stop-color="#D4AF37"/>
        <stop offset="100%" stop-color="#92600A"/>
      </linearGradient>
    </defs>
  </svg>`;
}

function iconUndo(): string {
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M8.5 7.5 L4 11.5 L8.5 15.5" fill="none" stroke="#F8FAFC" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4.8 11.5 H14.5 C17.8 11.5 20 13.7 20 16.5 C20 18 19.2 19 18 19.5" fill="none" stroke="#F8FAFC" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

function iconRestart(): string {
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M19.2 12 A7.2 7.2 0 1 1 17 6.8" fill="none" stroke="#F8FAFC" stroke-width="2" stroke-linecap="round"/>
    <polygon points="19.5,3.8 19.8,8.6 15,8.1" fill="#F8FAFC"/>
  </svg>`;
}

function iconHint(): string {
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M12 3.8 C8.7 3.8 6.4 6.2 6.4 9.2 C6.4 11.3 7.5 12.9 8.8 14.1 C9.4 14.7 9.7 15.4 9.8 16.3 H14.2 C14.3 15.4 14.6 14.7 15.2 14.1 C16.5 12.9 17.6 11.3 17.6 9.2 C17.6 6.2 15.3 3.8 12 3.8 Z" fill="none" stroke="#FCD34D" stroke-width="1.9" stroke-linejoin="round"/>
    <path d="M9.8 19 H14.2" stroke="#D4AF37" stroke-width="1.9" stroke-linecap="round"/>
  </svg>`;
}

function iconExtraTube(): string {
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M7.5 3.8 H12.5 V7.2 L14.5 9.8 V17 C14.5 18.7 13.1 20 11.5 20 H8.5 C6.9 20 5.5 18.7 5.5 17 V9.8 L7.5 7.2 Z" fill="none" stroke="#F3D08A" stroke-width="1.8"/>
    <path d="M6.2 3.8 H13.8" stroke="#FDE68A" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M18.2 13 V18.6 M15.4 15.8 H21" stroke="#F8FAFC" stroke-width="1.9" stroke-linecap="round"/>
  </svg>`;
}

function iconPlay(): string {
  return `<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
    <polygon points="5.5,3.5 16.5,10 5.5,16.5" fill="#17120B"/>
  </svg>`;
}

function iconGrid(): string {
  return `<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
    <rect x="2.5" y="2.5" width="6" height="6" rx="1.5" fill="#94A3B8"/>
    <rect x="11.5" y="2.5" width="6" height="6" rx="1.5" fill="#94A3B8"/>
    <rect x="2.5" y="11.5" width="6" height="6" rx="1.5" fill="#94A3B8"/>
    <rect x="11.5" y="11.5" width="6" height="6" rx="1.5" fill="#D4AF37"/>
  </svg>`;
}

const STYLES = `
  @keyframes wsPop {
    0% { opacity: 0; transform: translateY(5px) scale(0.96); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes wsBreathe {
    0%, 100% { box-shadow: 0 5px 0 #5C471E, 0 12px 26px rgba(197, 161, 91, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.5); transform: translateY(0); }
    50% { box-shadow: 0 6px 0 #5C471E, 0 16px 34px rgba(197, 161, 91, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.65); transform: translateY(-1px); }
  }
  @keyframes wsFloatMote {
    0% { transform: translateY(12px) scale(0.7); opacity: 0; }
    35% { opacity: 0.75; }
    100% { transform: translateY(-38px) scale(1.1); opacity: 0; }
  }
  .ws-pop { animation: wsPop 160ms cubic-bezier(0.22, 1, 0.36, 1); }
  .ws-breathe { animation: wsBreathe 2.8s ease-in-out infinite; }
  .ws-glass-hud {
    background: linear-gradient(180deg, rgba(16, 17, 20, 0.84) 0%, rgba(11, 12, 15, 0.90) 100%);
    backdrop-filter: blur(14px);
    border: 1px solid rgba(197, 161, 91, 0.32);
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 240, 206, 0.08);
  }
  .ws-3d-btn {
    position: relative;
    transition: transform 130ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 130ms ease, border-color 130ms ease, opacity 130ms ease, background 130ms ease;
    cursor: pointer;
    box-shadow: 0 5px 0 #090A0D, 0 9px 16px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 240, 206, 0.12);
  }
  .ws-3d-btn:hover:not(:disabled) {
    transform: translateY(-2px);
    border-color: rgba(197, 161, 91, 0.72) !important;
    box-shadow: 0 7px 0 #090A0D, 0 14px 22px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 240, 206, 0.22);
  }
  .ws-3d-btn:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 2px 0 #090A0D, 0 4px 10px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 240, 206, 0.12);
  }
  .ws-3d-btn:disabled {
    opacity: 0.36;
    cursor: not-allowed;
    box-shadow: 0 2px 0 #090A0D;
    transform: translateY(2px);
  }
  .ws-gold-cta {
    background: linear-gradient(180deg, #E2C382 0%, #C5A15B 60%, #997938 100%);
    color: #14110C;
    border: 1px solid rgba(246, 224, 174, 0.72);
    box-shadow: 0 5px 0 #5C471E, 0 14px 26px rgba(197, 161, 91, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.5);
  }
  .ws-gold-cta:hover:not(:disabled) {
    background: linear-gradient(180deg, #ECD198 0%, #D2AE68 60%, #A98641 100%) !important;
    box-shadow: 0 7px 0 #5C471E, 0 18px 30px rgba(197, 161, 91, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.65) !important;
  }
  .ws-ui-root .pg-modal {
    background: linear-gradient(180deg, #16171C 0%, #101114 100%) !important;
    border-color: rgba(197, 161, 91, 0.42) !important;
    box-shadow: 0 28px 64px rgba(0, 0, 0, 0.72) !important;
  }
  .ws-ui-root .pg-btn-secondary {
    background: linear-gradient(180deg, #22232A 0%, #15161B 100%) !important;
    border-color: rgba(197, 161, 91, 0.38) !important;
    color: #F8FAFC !important;
  }
  .ws-ui-root .pg-btn-secondary:hover:not(:disabled) {
    background: linear-gradient(180deg, #2B2D36 0%, #1C1D24 100%) !important;
    border-color: rgba(226, 195, 130, 0.6) !important;
  }
  .ws-ui-root .pg-btn-ghost {
    border-color: rgba(148, 163, 184, 0.24) !important;
    color: #CBD5E1 !important;
  }
  .ws-ui-root .pg-stat-box {
    background: rgba(20, 21, 26, 0.9) !important;
    border-color: rgba(197, 161, 91, 0.3) !important;
  }
  @media (max-width: 640px) {
    .ws-pad { padding: 10px 10px !important; }
    .ws-3d-btn { padding: 8px 10px !important; min-width: 60px !important; }
    .ws-lv-grid { grid-template-columns: repeat(4, 1fr) !important; }
  }
`;

export class WaterSortUI {
  private root: HTMLDivElement;
  private styleEl: HTMLStyleElement;
  private levelFilter: 'all' | WaterDifficulty = 'all';
  private levelPage = 0;
  private showLevelSelect = false;
  private showSettings = false;
  private showInstructions = false;
  private confirmRestart = false;

  private movesEl: HTMLElement | null = null;
  private undoBtnEl: HTMLButtonElement | null = null;
  private undoBadgeEl: HTMLElement | null = null;
  private restartBtnEl: HTMLButtonElement | null = null;
  private hintBtnEl: HTMLButtonElement | null = null;
  private extraBtnEl: HTMLButtonElement | null = null;
  private extraCostEl: HTMLElement | null = null;
  private toastEl: HTMLElement | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private progressEl: HTMLElement | null = null;
  private crystalsEl: HTMLElement | null = null;
  private lastMovesValue = -1;
  private lastCoinsValue = -1;
  private coinTweenState = { value: 0 };

  constructor(private container: HTMLElement, private cb: WaterSortUICallbacks) {
    injectGameUiKitStyles();
    this.styleEl = document.createElement('style');
    this.styleEl.textContent = STYLES;
    container.appendChild(this.styleEl);

    this.root = document.createElement('div');
    this.root.className = 'ws-ui-root';
    this.root.style.position = 'absolute';
    this.root.style.inset = '0';
    this.root.style.zIndex = '20';
    this.root.style.overflow = 'hidden';
    this.root.style.pointerEvents = 'none';
    this.root.style.fontFamily = 'Inter, system-ui, -apple-system, sans-serif';
    this.root.style.color = '#F8FAFC';
    this.root.style.userSelect = 'none';
    container.appendChild(this.root);
  }

  private clearRefs(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = null;
    if (this.movesEl) gsap.killTweensOf(this.movesEl);
    gsap.killTweensOf(this.coinTweenState);
    this.movesEl = null;
    this.undoBtnEl = null;
    this.undoBadgeEl = null;
    this.restartBtnEl = null;
    this.hintBtnEl = null;
    this.extraBtnEl = null;
    this.extraCostEl = null;
    this.toastEl = null;
    this.progressEl = null;
    this.crystalsEl = null;
    this.lastMovesValue = -1;
    this.lastCoinsValue = -1;
  }

  public showToast(msg: string, tone: 'info' | 'warn' | 'good' = 'info'): void {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.style.display = 'inline-block';
    this.toastEl.style.color =
      tone === 'warn' ? '#FDA4AF' : tone === 'good' ? '#86EFAC' : '#F3D08A';
    this.toastEl.style.borderColor =
      tone === 'warn'
        ? 'rgba(251, 113, 133, 0.45)'
        : 'rgba(212, 175, 55, 0.42)';
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      if (this.toastEl) this.toastEl.style.display = 'none';
    }, 1800);
  }

  public renderLoadingScreen(onComplete: () => void): void {
    this.clearRefs();
    this.root.style.pointerEvents = 'auto';

    const motesHtml = Array.from({ length: 14 }, (_, i) => {
      const left = 10 + ((i * 7) % 80);
      const top = 22 + ((i * 13) % 58);
      const delay = (i * 0.22).toFixed(2);
      const size = 3 + (i % 3) * 2;
      return `<span style="position:absolute;left:${left}%;top:${top}%;width:${size}px;height:${size}px;border-radius:999px;background:#E2C382;box-shadow:0 0 8px rgba(197,161,91,0.65);animation:wsFloatMote ${2.4 + (i % 3) * 0.5}s ease-in-out ${delay}s infinite;"></span>`;
    }).join('');

    this.root.innerHTML = `
      <div data-ws-loader="1" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 34%, rgba(197,161,91,0.14) 0%, #101114 62%, #090A0C 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;overflow:hidden;">
        ${motesHtml}
        <div style="position:relative;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;max-width:340px;width:100%;">
          <div style="width:68px;height:86px;border-radius:18px;background:rgba(197,161,91,0.08);border:1px solid rgba(197,161,91,0.34);display:flex;align-items:center;justify-content:center;box-shadow:0 16px 36px rgba(0,0,0,0.45);">
            <svg viewBox="0 0 44 64" width="38" height="54" aria-hidden="true">
              <path d="M16 4 H28 V14 L34 21 V52 C34 56.5 30.5 60 26 60 H18 C13.5 60 10 56.5 10 52 V21 L16 14 Z" fill="rgba(16,42,86,0.38)" stroke="#C5A15B" stroke-width="2.2"/>
              <path d="M12.5 38 H31.5 V51 C31.5 54.4 28.8 57.2 25.4 57.2 H18.6 C15.2 57.2 12.5 54.4 12.5 51 Z" fill="#07543E"/>
              <path d="M12.5 29 H31.5 V38 H12.5 Z" fill="#701E38"/>
              <path d="M14 4 H30" stroke="#E2C382" stroke-width="2.6" stroke-linecap="round"/>
            </svg>
          </div>
          <div style="font-size:10px;font-weight:800;letter-spacing:0.22em;color:#C5A15B;text-transform:uppercase;">Midnight Lounge Edition</div>
          <h1 style="margin:0;font-size:24px;font-weight:900;letter-spacing:0.06em;color:#F8FAFC;">WATER SORT PUZZLE 3D</h1>
          <div style="width:100%;height:5px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;border:1px solid rgba(197,161,91,0.22);">
            <div data-ws-load-bar="1" style="width:0%;height:100%;border-radius:999px;background:linear-gradient(90deg, #997938, #E2C382);"></div>
          </div>
          <div data-ws-load-txt="1" style="font-size:11px;font-weight:700;color:#94A3B8;letter-spacing:0.08em;">PREPARING CRYSTAL GLASSWARE...</div>
        </div>
      </div>
    `;

    const loaderEl = this.root.querySelector('[data-ws-loader="1"]') as HTMLElement | null;
    const barEl = this.root.querySelector('[data-ws-load-bar="1"]') as HTMLElement | null;
    const state = { pct: 0 };
    gsap.to(state, {
      pct: 100,
      duration: 0.85,
      ease: 'power2.out',
      onUpdate: () => {
        if (barEl) barEl.style.width = `${Math.round(state.pct)}%`;
      },
      onComplete: () => {
        if (loaderEl) {
          gsap.to(loaderEl, {
            opacity: 0,
            duration: 0.28,
            ease: 'power2.inOut',
            onComplete,
          });
        } else {
          onComplete();
        }
      },
    });
  }

  public renderStartMenu(progress: WaterSortProgressState, settings: WaterSortSettings): void {
    this.clearRefs();

    if (this.showSettings) {
      this.root.style.pointerEvents = 'auto';
      this.renderSettingsModal(settings, () => {
        this.showSettings = false;
        this.renderStartMenu(progress, settings);
      });
      return;
    }

    if (this.showInstructions) {
      this.root.style.pointerEvents = 'auto';
      this.root.innerHTML = renderInstructionsModalHtml(WATER_SORT_INSTRUCTIONS, {
        accentHex: '#C5A15B',
        secondaryHex: '#8B5A2B',
        radiusPx: 20,
      });
      const actionsRow = this.root.querySelector('.pg-modal > div:last-child');
      if (actionsRow) {
        const tutBtn = document.createElement('button');
        tutBtn.type = 'button';
        tutBtn.className = 'pg-btn pg-btn-secondary';
        tutBtn.textContent = 'Interactive Tutorial';
        tutBtn.addEventListener('click', () => {
          this.showInstructions = false;
          this.cb.onStartTutorial();
        });
        actionsRow.prepend(tutBtn);
      }
      this.root.querySelector('[data-inst-close]')?.addEventListener('click', () => {
        this.showInstructions = false;
        this.renderStartMenu(progress, settings);
      });
      return;
    }

    if (this.showLevelSelect) {
      this.root.style.pointerEvents = 'auto';
      this.renderLevelSelectModal(progress, settings);
      return;
    }

    this.root.style.pointerEvents = 'none';
    const nextLv = Math.min(TOTAL_LEVELS, Math.max(1, progress.unlockedLevel));
    const totalStars = Object.values(progress.levels).reduce((acc, r) => acc + (r?.stars ?? 0), 0);

    this.root.innerHTML = `
      <div class="ws-pad" style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:16px 20px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div class="ws-glass-hud" style="display:inline-flex;align-items:center;gap:14px;padding:7px 16px;border-radius:999px;">
            <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:#CBD5E1;text-transform:uppercase;">Level ${nextLv} / ${TOTAL_LEVELS}</span>
            <span style="width:1px;height:12px;background:rgba(197,161,91,0.28);"></span>
            <span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:800;color:#FDE68A;">
              ${renderStarSvg(true, 13)} ${totalStars}
            </span>
            <span style="width:1px;height:12px;background:rgba(197,161,91,0.28);"></span>
            <span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:800;color:#E2C382;">
              ${iconGoldCoin()} ${progress.crystals}
            </span>
          </div>

          <div style="pointer-events:auto;display:inline-flex;align-items:center;gap:8px;">
            <button type="button" data-act="sound" title="Toggle Sound" class="ws-glass-hud" style="cursor:pointer;padding:7px 12px;border-radius:999px;font-size:11px;font-weight:800;color:${settings.sfxEnabled ? '#E2C382' : '#94A3B8'};">${settings.sfxEnabled ? 'Sound On' : 'Muted'}</button>
            <button type="button" data-act="help" class="ws-glass-hud" style="cursor:pointer;padding:7px 12px;border-radius:999px;font-size:11px;font-weight:800;color:#F8FAFC;">How to Play</button>
            <button type="button" data-act="settings" class="ws-glass-hud" style="cursor:pointer;padding:7px 12px;border-radius:999px;font-size:11px;font-weight:800;color:#F8FAFC;">Settings</button>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;">
          <div style="display:flex;flex-direction:column;align-items:center;gap:4px;text-shadow:0 4px 18px rgba(0,0,0,0.75);">
            <span style="font-size:10px;font-weight:800;letter-spacing:0.22em;color:#C5A15B;text-transform:uppercase;">Midnight Lounge</span>
            <h2 style="margin:0;font-size:clamp(22px, 3vw, 30px);font-weight:900;letter-spacing:0.04em;color:#F8FAFC;">WATER SORT PUZZLE 3D</h2>
          </div>

          <div style="pointer-events:auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;padding-bottom:6px;">
            <button type="button" data-act="play" class="ws-3d-btn ws-gold-cta ws-breathe" style="display:inline-flex;align-items:center;gap:9px;padding:12px 32px;border-radius:14px;font-size:15px;font-weight:900;letter-spacing:0.03em;">
              ${iconPlay()} PLAY
            </button>
            <button type="button" data-act="levels" class="ws-3d-btn" style="display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:14px;border:1px solid rgba(197,161,91,0.34);background:linear-gradient(180deg, #22232A 0%, #141519 100%);color:#F8FAFC;font-size:14px;font-weight:800;">
              ${iconGrid()} Levels
            </button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('[data-act="play"]')?.addEventListener('click', () => this.cb.onPlayLevel(nextLv));
    this.root.querySelector('[data-act="levels"]')?.addEventListener('click', () => {
      this.showLevelSelect = true;
      this.levelPage = Math.floor((nextLv - 1) / 20);
      this.renderStartMenu(progress, settings);
    });
    this.root.querySelector('[data-act="sound"]')?.addEventListener('click', () => {
      this.cb.onToggleMute();
      this.renderStartMenu(progress, { ...settings, sfxEnabled: !settings.sfxEnabled });
    });
    this.root.querySelector('[data-act="help"]')?.addEventListener('click', () => {
      this.showInstructions = true;
      this.renderStartMenu(progress, settings);
    });
    this.root.querySelector('[data-act="settings"]')?.addEventListener('click', () => {
      this.showSettings = true;
      this.renderStartMenu(progress, settings);
    });
  }

  private renderLevelSelectModal(progress: WaterSortProgressState, settings: WaterSortSettings): void {
    const allIds = Array.from({ length: TOTAL_LEVELS }, (_, i) => i + 1).filter((lv) => {
      if (this.levelFilter === 'all') return true;
      return getLevelDifficultySpec(lv).difficulty === this.levelFilter;
    });

    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(allIds.length / pageSize));
    const safePage = Math.max(0, Math.min(totalPages - 1, this.levelPage));
    this.levelPage = safePage;
    const slice = allIds.slice(safePage * pageSize, (safePage + 1) * pageSize);

    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="Select Level">
        <div class="pg-modal" style="max-width:560px;--pg-accent:#D4AF37;--pg-accent-dark:#AA8022;display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <span style="font-size:18px;font-weight:900;color:#F8FAFC;">Select Level</span>
            <button type="button" data-close="1" class="pg-btn pg-btn-secondary" style="padding:6px 14px;font-size:12px;">Back</button>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${(['all', 'easy', 'medium', 'hard', 'expert'] as const)
              .map(
                (f) =>
                  `<button type="button" data-filter="${f}" style="cursor:pointer;padding:5px 12px;border-radius:999px;border:1px solid ${
                    this.levelFilter === f ? 'rgba(212,175,55,0.68)' : 'rgba(148,163,184,0.22)'
                  };background:${
                    this.levelFilter === f ? 'rgba(212,175,55,0.18)' : 'rgba(22,29,46,0.85)'
                  };color:${this.levelFilter === f ? '#FDE68A' : '#94A3B8'};font-size:11px;font-weight:800;text-transform:uppercase;">${f}</button>`
              )
              .join('')}
          </div>

          <div class="ws-lv-grid" style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;">
            ${slice
              .map((lv) => {
                const unlocked = lv <= progress.unlockedLevel;
                const rec = progress.levels[lv];
                const stars = rec?.stars ?? 0;
                const diff = getLevelDifficultySpec(lv).difficulty;
                const accent = DIFF_META[diff].color;
                return `
                  <button ${unlocked ? '' : 'disabled'} data-lv="${lv}" class="ws-3d-btn" style="padding:9px 6px;border-radius:12px;border:1px solid ${
                    unlocked ? `${accent}55` : 'rgba(148,163,184,0.14)'
                  };background:${unlocked ? 'linear-gradient(180deg, #1E2538 0%, #121724 100%)' : 'rgba(12,16,26,0.6)'};color:${
                    unlocked ? '#F8FAFC' : '#64748B'
                  };display:flex;flex-direction:column;align-items:center;gap:4px;">
                    <span style="font-size:15px;font-weight:900;">${lv}</span>
                    <span style="display:inline-flex;gap:2px;align-items:center;">${
                      unlocked
                        ? [1, 2, 3].map((n) => renderStarSvg(stars >= n, 11)).join('')
                        : `<span style="font-size:9px;font-weight:700;color:#64748B;">LOCKED</span>`
                    }</span>
                  </button>
                `;
              })
              .join('')}
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;">
            <button type="button" data-page="-1" ${safePage === 0 ? 'disabled' : ''} class="pg-btn pg-btn-secondary" style="padding:6px 14px;font-size:12px;">Prev</button>
            <span style="font-size:12px;font-weight:800;color:#94A3B8;">${safePage + 1} / ${totalPages}</span>
            <button type="button" data-page="1" ${safePage >= totalPages - 1 ? 'disabled' : ''} class="pg-btn pg-btn-secondary" style="padding:6px 14px;font-size:12px;">Next</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('[data-close]')?.addEventListener('click', () => {
      this.showLevelSelect = false;
      this.renderStartMenu(progress, settings);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.levelFilter = btn.dataset.filter as 'all' | WaterDifficulty;
        this.levelPage = 0;
        this.renderLevelSelectModal(progress, settings);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.levelPage += Number(btn.dataset.page ?? 0);
        this.renderLevelSelectModal(progress, settings);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-lv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lv = Number(btn.dataset.lv ?? 1);
        this.showLevelSelect = false;
        this.cb.onPlayLevel(lv);
      });
    });
  }

  private renderSettingsModal(settings: WaterSortSettings, onClose: () => void): void {
    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="Settings">
        <div class="pg-modal" style="max-width:380px;--pg-accent:#D4AF37;--pg-accent-dark:#AA8022;display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:18px;font-weight:900;color:#F8FAFC;">Settings</span>
            <button type="button" data-close="1" class="pg-btn pg-btn-secondary" style="padding:6px 12px;font-size:12px;">Done</button>
          </div>

          <label style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;color:#F8FAFC;">
            <span>Sound Effects</span>
            <input type="checkbox" data-sfx="1" ${settings.sfxEnabled ? 'checked' : ''} style="width:16px;height:16px;accent-color:#D4AF37;" />
          </label>

          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:#CBD5E1;">
            <span>Volume (<span data-vol-txt="1">${Math.round(settings.sfxVolume * 100)}</span>%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume}" data-vol="1" style="accent-color:#D4AF37;" />
          </label>

          <div style="display:flex;flex-direction:column;gap:6px;">
            <span style="font-size:12px;font-weight:700;color:#CBD5E1;">Visual Quality</span>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
              ${(['low', 'medium', 'high'] as const)
                .map(
                  (q) =>
                    `<button type="button" data-gfx="${q}" class="pg-btn ${
                      settings.graphicsQuality === q ? 'pg-btn-primary' : 'pg-btn-secondary'
                    }" style="padding:7px;font-size:11px;text-transform:uppercase;">${q}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('[data-close]')?.addEventListener('click', onClose);
    this.root.querySelector('[data-sfx]')?.addEventListener('change', (e) => {
      this.cb.onUpdateSettings({ sfxEnabled: (e.target as HTMLInputElement).checked });
    });
    this.root.querySelector('[data-vol]')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.cb.onUpdateSettings({ sfxVolume: val });
      const lbl = this.root.querySelector('[data-vol-txt]');
      if (lbl) lbl.textContent = String(Math.round(val * 100));
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-gfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.gfx as WaterSortSettings['graphicsQuality'];
        this.cb.onUpdateSettings({ graphicsQuality: q });
        this.renderSettingsModal({ ...settings, graphicsQuality: q }, onClose);
      });
    });
  }

  /**
   * Dark glass Top HUD panel with gold accents + sculpted 3D bottom action controls.
   */
  public mountGameplayHud(snap: WaterSortHudState, _muted: boolean): void {
    this.clearRefs();
    this.root.style.pointerEvents = 'none';
    const dm = DIFF_META[snap.difficulty];

    this.root.innerHTML = `
      <div class="ws-pad" style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:12px 16px;">
        <!-- Dark Glass Top Navigation Pill -->
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;">
          <div class="ws-glass-hud" style="display:inline-flex;align-items:center;gap:15px;padding:7px 18px;border-radius:999px;">
            <span title="${dm.label}" style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#F8FAFC;letter-spacing:0.01em;">
              ${iconDifficulty(snap.difficulty)}
              <span>Level ${snap.level}</span>
            </span>
            <span style="width:1px;height:13px;background:rgba(212,175,55,0.28);"></span>
            <span style="font-size:12px;font-weight:700;color:#94A3B8;">
              Moves <strong data-ws="moves" style="color:#F8FAFC;font-weight:900;margin-left:2px;">${snap.moves}</strong>
            </span>
            <span style="width:1px;height:13px;background:rgba(212,175,55,0.28);"></span>
            <span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;color:#94A3B8;">
              ${iconTubeProgress()}
              <strong data-ws="prog" style="color:#F8FAFC;font-weight:900;">${snap.completedTubes}/${snap.totalColorTubes}</strong>
            </span>
            <span style="width:1px;height:13px;background:rgba(212,175,55,0.28);"></span>
            <span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:900;color:#F3D08A;">
              ${iconGoldCoin()}
              <span data-ws="crystals">${snap.crystals}</span>
            </span>
          </div>

          <div data-ws="toast" class="ws-pop ws-glass-hud" style="display:none;padding:5px 14px;border-radius:999px;font-size:12px;font-weight:700;"></div>
          <div data-ws="tutorial" class="ws-glass-hud ws-pop" style="display:none;pointer-events:auto;align-items:center;gap:12px;padding:7px 15px;border-radius:999px;"></div>
        </div>

        <!-- Stage 3 Level Intro Banner -->
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;">
          <div data-ws="level-intro" class="ws-glass-hud" style="display:none;padding:8px 22px;border-radius:14px;text-align:center;"></div>
        </div>

        <!-- 3D Beveled Action Control Dock: Undo · Restart · Hint · +1 Bottle -->
        <div style="display:flex;justify-content:center;pointer-events:auto;padding-bottom:6px;">
          <div class="ws-glass-hud" style="display:inline-flex;align-items:center;gap:8px;padding:7px 9px 10px;border-radius:18px;">
            <button type="button" data-ws-undo="1" class="ws-3d-btn" style="min-width:70px;padding:8px 12px;border-radius:12px;border:1px solid rgba(148,163,184,0.24);background:linear-gradient(180deg, #242D42 0%, #141A28 100%);color:#F8FAFC;display:flex;flex-direction:column;align-items:center;gap:2px;">
              ${iconUndo()}
              <span style="font-size:10px;font-weight:800;letter-spacing:0.03em;">Undo</span>
              <span data-ws="undo-cnt" style="position:absolute;top:4px;right:6px;font-size:9px;font-weight:900;color:#D4AF37;">${snap.undoCount}</span>
            </button>

            <button type="button" data-ws-restart="1" class="ws-3d-btn" style="min-width:70px;padding:8px 12px;border-radius:12px;border:1px solid rgba(148,163,184,0.24);background:linear-gradient(180deg, #242D42 0%, #141A28 100%);color:#F8FAFC;display:flex;flex-direction:column;align-items:center;gap:2px;">
              ${iconRestart()}
              <span style="font-size:10px;font-weight:800;letter-spacing:0.03em;">Restart</span>
            </button>

            <button type="button" data-ws-hint="1" class="ws-3d-btn" style="min-width:70px;padding:8px 12px;border-radius:12px;border:1px solid rgba(212,175,55,0.38);background:linear-gradient(180deg, #332B19 0%, #1C170D 100%);color:#FDE68A;display:flex;flex-direction:column;align-items:center;gap:2px;">
              ${iconHint()}
              <span style="font-size:10px;font-weight:800;letter-spacing:0.03em;">Hint</span>
            </button>

            <button type="button" data-ws-extra="1" class="ws-3d-btn" style="min-width:78px;padding:8px 12px;border-radius:12px;border:1px solid rgba(212,175,55,0.44);background:linear-gradient(180deg, #3A2C16 0%, #22190B 100%);color:#F3D08A;display:flex;flex-direction:column;align-items:center;gap:2px;">
              ${iconExtraTube()}
              <span style="font-size:10px;font-weight:800;letter-spacing:0.03em;">+1 Bottle</span>
              <span data-ws="extra-cost" style="position:absolute;top:4px;right:6px;font-size:9px;font-weight:900;color:#FDE68A;">${snap.extraTubeCost}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    this.movesEl = this.root.querySelector('[data-ws="moves"]');
    this.progressEl = this.root.querySelector('[data-ws="prog"]');
    this.crystalsEl = this.root.querySelector('[data-ws="crystals"]');
    this.toastEl = this.root.querySelector('[data-ws="toast"]');
    this.undoBtnEl = this.root.querySelector('[data-ws-undo="1"]');
    this.undoBadgeEl = this.root.querySelector('[data-ws="undo-cnt"]');
    this.restartBtnEl = this.root.querySelector('[data-ws-restart="1"]');
    this.hintBtnEl = this.root.querySelector('[data-ws-hint="1"]');
    this.extraBtnEl = this.root.querySelector('[data-ws-extra="1"]');
    this.extraCostEl = this.root.querySelector('[data-ws="extra-cost"]');

    this.undoBtnEl?.addEventListener('click', () => this.cb.onUndo());
    this.restartBtnEl?.addEventListener('click', () => this.cb.onRestart());
    this.hintBtnEl?.addEventListener('click', () => this.cb.onHint());
    this.extraBtnEl?.addEventListener('click', () => this.cb.onAddExtraTube());

    this.updateGameplayHud(snap, _muted);
  }

  public showLevelIntro(level: number, difficultyLabel: string): void {
    const el = this.root.querySelector('[data-ws="level-intro"]') as HTMLElement | null;
    if (!el) return;
    el.innerHTML = `<div style="font-size:10px;font-weight:800;letter-spacing:0.16em;color:#C5A15B;text-transform:uppercase;">${difficultyLabel}</div><div style="font-size:18px;font-weight:900;color:#F8FAFC;">Level ${level}</div>`;
    el.style.display = 'block';
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0, y: 10, scale: 0.94 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.35,
        ease: 'power2.out',
        onComplete: () => {
          gsap.to(el, {
            opacity: 0,
            y: -8,
            delay: 0.65,
            duration: 0.32,
            ease: 'power2.in',
            onComplete: () => {
              el.style.display = 'none';
            },
          });
        },
      }
    );
  }

  public setTutorialPrompt(step: { label: string; tone?: 'gold' | 'good' } | null): void {
    const el = this.root.querySelector('[data-ws="tutorial"]') as HTMLElement | null;
    if (!el) return;
    if (!step) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    const col = step.tone === 'good' ? '#86EFAC' : '#E2C382';
    el.style.display = 'inline-flex';
    el.innerHTML = `
      <span style="font-size:12px;font-weight:800;color:${col};">${step.label}</span>
      <button type="button" data-ws-skip-tut="1" style="cursor:pointer;padding:4px 10px;border-radius:999px;border:1px solid rgba(197,161,91,0.34);background:rgba(255,255,255,0.06);color:#CBD5E1;font-size:10px;font-weight:800;">Skip Tutorial</button>
    `;
    el.querySelector('[data-ws-skip-tut="1"]')?.addEventListener('click', () => this.cb.onSkipTutorial());
  }

  public updateGameplayHud(snap: WaterSortHudState, _muted: boolean): void {
    if (!this.movesEl) return;
    if (this.lastMovesValue !== snap.moves) {
      this.movesEl.textContent = String(snap.moves);
      if (this.lastMovesValue >= 0) {
        gsap.fromTo(
          this.movesEl,
          { scale: 1.35, color: '#FDE047' },
          { scale: 1, color: '#F8FAFC', duration: 0.28, ease: 'back.out(2)' }
        );
      }
      this.lastMovesValue = snap.moves;
    }
    if (this.progressEl) this.progressEl.textContent = `${snap.completedTubes}/${snap.totalColorTubes}`;
    if (this.crystalsEl) {
      if (this.lastCoinsValue < 0) {
        this.coinTweenState.value = snap.crystals;
        this.crystalsEl.textContent = String(snap.crystals);
      } else if (this.lastCoinsValue !== snap.crystals) {
        const el = this.crystalsEl;
        gsap.to(this.coinTweenState, {
          value: snap.crystals,
          duration: 0.35,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = String(Math.round(this.coinTweenState.value));
          },
        });
      }
      this.lastCoinsValue = snap.crystals;
    }
    if (this.undoBadgeEl) {
      this.undoBadgeEl.textContent = String(snap.undoCount);
      this.undoBadgeEl.style.display = snap.undoCount > 0 ? 'inline' : 'none';
    }
    if (this.undoBtnEl) {
      this.undoBtnEl.disabled = snap.isAnimating || snap.undoCount === 0;
    }
    if (this.restartBtnEl) {
      this.restartBtnEl.disabled = snap.isAnimating;
    }
    if (this.hintBtnEl) {
      this.hintBtnEl.disabled = snap.isAnimating;
    }
    if (this.extraCostEl) {
      this.extraCostEl.textContent = snap.canAddExtraTube ? String(snap.extraTubeCost) : '—';
    }
    if (this.extraBtnEl) {
      this.extraBtnEl.disabled = snap.isAnimating || !snap.canAddExtraTube || snap.crystals < snap.extraTubeCost;
    }
  }

  public renderPause(level: number, settings: WaterSortSettings): void {
    this.clearRefs();
    this.root.style.pointerEvents = 'auto';

    if (this.showSettings) {
      this.renderSettingsModal(settings, () => {
        this.showSettings = false;
        this.renderPause(level, settings);
      });
      return;
    }

    if (this.showInstructions) {
      this.root.innerHTML = renderInstructionsModalHtml(WATER_SORT_INSTRUCTIONS, {
        accentHex: '#D4AF37',
        secondaryHex: '#AA8022',
        radiusPx: 20,
      });
      this.root.querySelector('[data-inst-close]')?.addEventListener('click', () => {
        this.showInstructions = false;
        this.renderPause(level, settings);
      });
      return;
    }

    if (this.confirmRestart) {
      this.root.innerHTML = renderConfirmModalHtml({
        title: 'Restart Level?',
        message: 'Current moves in this puzzle will reset cleanly.',
        confirmLabel: 'Restart',
        accentHex: '#D4AF37',
      });
      this.root.querySelector('[data-confirm-cancel]')?.addEventListener('click', () => {
        this.confirmRestart = false;
        this.renderPause(level, settings);
      });
      this.root.querySelector('[data-confirm-ok]')?.addEventListener('click', () => {
        this.confirmRestart = false;
        this.cb.onRestart();
      });
      return;
    }

    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="Game Paused">
        <div class="pg-modal" style="max-width:340px;text-align:center;--pg-accent:#D4AF37;--pg-accent-dark:#AA8022;display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;color:#D4AF37;text-transform:uppercase;">Level ${level}</div>
          <h2 style="margin:0;font-size:22px;font-weight:900;color:#F8FAFC;">Paused</h2>
          <button type="button" data-p="resume" class="pg-btn ws-gold-cta">Resume</button>
          <button type="button" data-p="restart" class="pg-btn pg-btn-secondary">Restart Level</button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" data-p="settings" class="pg-btn pg-btn-secondary" style="font-size:12px;">Settings</button>
            <button type="button" data-p="help" class="pg-btn pg-btn-secondary" style="font-size:12px;">How to Play</button>
          </div>
          <button type="button" data-p="lobby" class="pg-btn pg-btn-ghost">Main Menu</button>
        </div>
      </div>
    `;

    this.root.querySelector('[data-p="resume"]')?.addEventListener('click', () => this.cb.onResume());
    this.root.querySelector('[data-p="restart"]')?.addEventListener('click', () => {
      this.confirmRestart = true;
      this.renderPause(level, settings);
    });
    this.root.querySelector('[data-p="settings"]')?.addEventListener('click', () => {
      this.showSettings = true;
      this.renderPause(level, settings);
    });
    this.root.querySelector('[data-p="help"]')?.addEventListener('click', () => {
      this.showInstructions = true;
      this.renderPause(level, settings);
    });
    this.root.querySelector('[data-p="lobby"]')?.addEventListener('click', () => this.cb.onOpenMenu());
  }

  public renderVictory(summary: VictorySummary, progress: WaterSortProgressState, settings: WaterSortSettings): void {
    this.clearRefs();
    this.root.style.pointerEvents = 'auto';
    const hasNext = summary.level < TOTAL_LEVELS;
    const starsHtml = [1, 2, 3]
      .map(
        (n, idx) =>
          `<span class="pg-star-reveal" style="animation-delay:${idx * 120}ms;">${renderStarSvg(
            summary.starsEarned >= n,
            32
          )}</span>`
      )
      .join('');

    this.root.innerHTML = `
      <div class="pg-backdrop" style="background:rgba(8,11,20,0.6);backdrop-filter:blur(6px);" role="dialog" aria-modal="true" aria-label="Level Cleared">
        <div class="pg-modal" style="max-width:390px;text-align:center;--pg-accent:#D4AF37;--pg-accent-dark:#AA8022;display:flex;flex-direction:column;gap:14px;">
          <div>
            <div class="pg-trophy-float">${renderTrophySvg('#D4AF37', 48)}</div>
            <div style="font-size:11px;font-weight:800;letter-spacing:0.14em;color:#F3D08A;text-transform:uppercase;">Level ${summary.level} Complete</div>
            <h2 style="margin:3px 0;font-size:23px;font-weight:900;color:#F8FAFC;">Sorted</h2>
          </div>

          <div style="display:flex;justify-content:center;gap:10px;">${starsHtml}</div>

          <div class="pg-stat-grid" style="grid-template-columns:repeat(3,1fr);">
            <div class="pg-stat-box">
              <div class="pg-stat-label">Moves</div>
              <div class="pg-stat-val" style="color:#F8FAFC;">${summary.moves}</div>
            </div>
            <div class="pg-stat-box">
              <div class="pg-stat-label">Par</div>
              <div class="pg-stat-val" style="color:#94A3B8;">${summary.parMoves}</div>
            </div>
            <div class="pg-stat-box">
              <div class="pg-stat-label">Gold Coins</div>
              <div class="pg-stat-val" style="color:#FDE68A;">+${summary.crystalsEarned}</div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${
              hasNext
                ? `<button type="button" data-v="next" class="pg-btn ws-gold-cta" style="flex:1;min-width:130px;">Next Level</button>`
                : ''
            }
            <button type="button" data-v="replay" class="pg-btn ${hasNext ? 'pg-btn-secondary' : 'ws-gold-cta'}" style="flex:1;">Replay</button>
            <button type="button" data-v="levels" class="pg-btn pg-btn-ghost" style="flex:1;">Levels</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('[data-v="next"]')?.addEventListener('click', () => {
      this.cb.onPlayLevel(summary.level + 1);
    });
    this.root.querySelector('[data-v="replay"]')?.addEventListener('click', () => {
      this.cb.onPlayLevel(summary.level);
    });
    this.root.querySelector('[data-v="levels"]')?.addEventListener('click', () => {
      this.showLevelSelect = true;
      this.levelPage = Math.floor((summary.level - 1) / 20);
      this.renderStartMenu(progress, settings);
    });
  }

  public dispose(): void {
    this.clearRefs();
    this.styleEl.remove();
    this.root.remove();
  }
}
