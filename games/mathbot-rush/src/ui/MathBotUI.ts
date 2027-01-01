import gsap from 'gsap';
import {
  animateNumberCountUp,
  injectGameUiKitStyles,
  renderConfirmModalHtml,
  renderFailShieldSvg,
  renderInstructionsModalHtml,
  renderStarSvg,
  renderTrophySvg,
  type GameInstructionSpec,
} from '@playgrid/game-sdk';
import { ALL_MATH_TOPICS } from '../math/MathGenerator.js';
import { MATH_LEVELS, MATH_WORLDS, ROBOT_SKINS, getLevelsByWorld } from '../config/levels.js';
import { NEXT_CHALLENGE_INTERVAL_SEC } from '../engine/MathRunnerSimulation.js';
import type {
  GameMode,
  HudSnapshot,
  MathSettings,
  MathTopic,
  PlayerProgressState,
  RobotSkinId,
  RunSummary,
} from '../types.js';

export type HubScreen = 'menu' | 'world_map' | 'level_select' | 'skins';

export interface MathBotUICallbacks {
  onStartLevel: (levelId: number, mode: GameMode) => void;
  onStartPractice: (topic: MathTopic | 'all') => void;
  onChooseAnswer: (lane: 0 | 1 | 2) => void;
  onShiftLane: (delta: -1 | 1) => void;
  onJump: () => void;
  onSlide: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenHub: () => void;
  onNavigateHub: (screen: HubScreen) => void;
  onSelectWorld: (worldId: number) => void;
  onSelectLevel: (levelId: number) => void;
  onSelectSkin: (skinId: RobotSkinId) => { ok: boolean; reason?: string };
  onUpdateSettings: (patch: Partial<MathSettings>) => void;
  onResetSettings: () => MathSettings;
  onToggleSfxMute: () => void;
  onToggleMusic: () => void;
}

const MATHBOT_INSTRUCTIONS: GameInstructionSpec = {
  gameTitle: 'MathBot Rush 3D',
  subtitle: 'Futuristic Mental Math Runner',
  objective:
    'Sprint through futuristic skyways, solve each equation in the static HUD, and dash through the matching 3D gateway portal.',
  controls: [
    { action: 'Select Portal 1 / 2 / 3', keys: ['1', '2', '3', 'Click'] },
    { action: 'Switch Lane', keys: ['A', 'D', '←', '→'] },
    { action: 'Confirm Current Lane', keys: ['Enter'] },
    { action: 'Jump Barrier', keys: ['Space', 'W'] },
    { action: 'Pause', keys: ['P', 'Esc'] },
  ],
  howToPlay: [
    'Read the fixed holographic question at the top-center while running.',
    'Choose the matching answer portal with keys 1/2/3, clicking the 3D gateway, or steering into its lane.',
    'Leap over orange energy barriers with Space and grab coins & crystals.',
  ],
  scoringRules: [
    'Correct portals earn 140+ PTS multiplied by your streak combo (up to x5).',
    'Bonus crystal gates award 200 PTS; Boss trials award 220 PTS & 35 XP.',
    'Stars (1–3) depend on target score and accuracy.',
  ],
  specialMechanics: [
    'Speed accelerates progressively as your combo climbs.',
    'Timers scale by tier: Beginner 8–10s, Intermediate 6–8s, Advanced 4–6s, Expert 3–5s.',
  ],
};

const HUD_STYLES = `
  @keyframes mbQuestionIn {
    0% { opacity: 0; transform: translateY(-8px) scale(0.96); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes mbPopIn {
    0% { opacity: 0; transform: translateY(6px) scale(0.94); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  .mb-q-anim { animation: mbQuestionIn 220ms cubic-bezier(0.22, 1, 0.36, 1); }
  .mb-pop-anim { animation: mbPopIn 200ms cubic-bezier(0.22, 1, 0.36, 1); }
  .mb-dock-btn {
    transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), background 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
    cursor: pointer;
  }
  .mb-dock-btn:hover:not(:disabled) {
    transform: translateY(-2px);
  }
  .mb-dock-btn:active:not(:disabled) {
    transform: translateY(2px);
  }
  .mb-copper-cta {
    background: linear-gradient(180deg, #8B4525 0%, #6E3218 65%, #51230F 100%) !important;
    border: 1px solid rgba(167, 90, 50, 0.72) !important;
    color: #F5F2EF !important;
    box-shadow: 0 4px 0 #321509, 0 12px 26px rgba(110, 50, 24, 0.45), inset 0 1px 0 rgba(245, 242, 239, 0.22) !important;
  }
  .mb-copper-cta:hover:not(:disabled) {
    background: linear-gradient(180deg, #A75A32 0%, #8B4525 65%, #6E3218 100%) !important;
    box-shadow: 0 5px 0 #321509, 0 16px 32px rgba(167, 90, 50, 0.48), inset 0 1px 0 rgba(245, 242, 239, 0.3) !important;
  }
  .mb-copper-cta:active:not(:disabled) {
    transform: translateY(2px) !important;
    box-shadow: 0 2px 0 #321509, 0 6px 14px rgba(110, 50, 24, 0.38) !important;
  }
  .mb-panel {
    background: rgba(20, 18, 16, 0.86);
    backdrop-filter: blur(12px);
    border: 1px solid #29221D;
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.48);
  }
  .mb-ui-root .pg-modal {
    background: linear-gradient(180deg, #141210 0%, #100F0D 100%) !important;
    border-color: rgba(167, 90, 50, 0.42) !important;
    color: #F5F2EF !important;
  }
  .mb-ui-root .pg-btn-primary {
    background: linear-gradient(180deg, #8B4525 0%, #6E3218 70%, #51230F 100%) !important;
    border-color: rgba(167, 90, 50, 0.68) !important;
    color: #F5F2EF !important;
    box-shadow: 0 4px 0 #321509, 0 10px 20px rgba(110, 50, 24, 0.4) !important;
  }
  .mb-ui-root .pg-btn-primary:hover:not(:disabled) {
    background: linear-gradient(180deg, #A75A32 0%, #8B4525 70%, #6E3218 100%) !important;
  }
  .mb-ui-root .pg-btn-secondary {
    background: #141210 !important;
    border-color: #29221D !important;
    color: #F5F2EF !important;
  }
  .mb-ui-root .pg-btn-secondary:hover:not(:disabled) {
    border-color: #A75A32 !important;
    background: #1B1714 !important;
  }
  .mb-ui-root .pg-stat-box {
    background: #100F0D !important;
    border-color: #29221D !important;
  }
  @media (max-width: 720px) {
    .mb-hud-pad { padding: 8px 10px !important; }
    .mb-left-chip { padding: 5px 9px !important; font-size: 11px !important; }
    .mb-top-row { grid-template-columns: auto 1fr auto !important; gap: 6px !important; }
    .mb-stat-pill { padding: 5px 8px !important; font-size: 11px !important; }
    .mb-q-card { padding: 8px 14px !important; min-width: 0 !important; width: 100% !important; }
    .mb-choice-btn { min-width: 88px !important; padding: 8px 12px !important; font-size: 15px !important; }
    .mb-menu-dock { padding: 10px !important; gap: 8px !important; }
    .mb-br-hud { right: 8px !important; bottom: 52px !important; padding: 7px 10px !important; min-width: 118px !important; }
    .mb-br-stack { right: 8px !important; bottom: 52px !important; max-width: 185px !important; }
    .mb-br-score { font-size: 16px !important; }
  }
  @keyframes mbTimerPulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.12); }
  }
  .mb-timer-pulse { animation: mbTimerPulse 0.55s ease-in-out infinite; }
`;

export class MathBotUI {
  private root: HTMLDivElement;
  private styleEl: HTMLStyleElement;
  private selectedPracticeTopic: MathTopic | 'all' = 'all';
  private showSettingsModal = false;
  private showInstructionsModal = false;
  private confirmAction: 'restart' | 'exit' | null = null;
  private cancelScoreAnim: (() => void) | null = null;
  private skinStatusMsg = '';

  // Cached DOM references for lightweight 60fps HUD updates
  private ringCircleEl: SVGCircleElement | null = null;
  private ringTextEl: HTMLElement | null = null;
  private qProgressEl: HTMLElement | null = null;
  private scoreEl: HTMLElement | null = null;
  private coinsEl: HTMLElement | null = null;
  private comboEl: HTMLElement | null = null;
  private brScoreEl: HTMLElement | null = null;
  private brSpeedEl: HTMLElement | null = null;
  private brCoinsEl: HTMLElement | null = null;
  private brComboEl: HTMLElement | null = null;
  private lastHudScore = 0;
  private modeTimerEl: HTMLElement | null = null;
  private bossPillEl: HTMLElement | null = null;
  private questionCardEl: HTMLElement | null = null;
  private questionTagEl: HTMLElement | null = null;
  private questionTextEl: HTMLElement | null = null;
  private questionBarEl: HTMLElement | null = null;
  private sfxBtnEl: HTMLButtonElement | null = null;
  private musicBtnEl: HTMLButtonElement | null = null;
  private explainCardEl: HTMLElement | null = null;
  private feedbackBadgeEl: HTMLElement | null = null;
  private rewardFloatEl: HTMLElement | null = null;
  private quickChoiceWrapEl: HTMLElement | null = null;
  private choiceBtns: HTMLButtonElement[] = [];
  private laneDots: HTMLElement[] = [];

  private lastQuestionKey = '';
  private lastPhase = '';
  private lastRewardId = -1;
  private lastNotifKey = '';

  constructor(private container: HTMLElement, private cb: MathBotUICallbacks) {
    injectGameUiKitStyles();
    this.styleEl = document.createElement('style');
    this.styleEl.textContent = HUD_STYLES;
    container.appendChild(this.styleEl);

    this.root = document.createElement('div');
    this.root.className = 'mb-ui-root';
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

  private clearHudRefs(): void {
    this.cancelScoreAnim?.();
    this.cancelScoreAnim = null;
    this.ringCircleEl = null;
    this.ringTextEl = null;
    this.qProgressEl = null;
    this.scoreEl = null;
    this.coinsEl = null;
    this.comboEl = null;
    this.modeTimerEl = null;
    this.bossPillEl = null;
    this.questionCardEl = null;
    this.questionTagEl = null;
    this.questionTextEl = null;
    this.questionBarEl = null;
    this.sfxBtnEl = null;
    this.musicBtnEl = null;
    this.explainCardEl = null;
    this.feedbackBadgeEl = null;
    this.rewardFloatEl = null;
    this.quickChoiceWrapEl = null;
    this.choiceBtns = [];
    this.laneDots = [];
    this.lastQuestionKey = '';
    this.lastPhase = '';
    this.lastRewardId = -1;
  }

  public renderHub(progress: PlayerProgressState, settings: MathSettings): void {
    this.renderHubView('menu', progress, settings, 1, progress.unlockedLevelId);
  }

  public renderHubView(
    screen: HubScreen,
    progress: PlayerProgressState,
    settings: MathSettings,
    selectedWorldId: number,
    selectedLevelId: number
  ): void {
    this.clearHudRefs();

    if (this.showSettingsModal) {
      this.root.style.pointerEvents = 'auto';
      this.renderSettingsOverlay(progress, settings, () => {
        this.showSettingsModal = false;
        this.renderHubView(screen, progress, settings, selectedWorldId, selectedLevelId);
      });
      return;
    }

    if (this.showInstructionsModal) {
      this.root.style.pointerEvents = 'auto';
      this.root.innerHTML = renderInstructionsModalHtml(MATHBOT_INSTRUCTIONS, {
        accentHex: '#6E3218',
        secondaryHex: '#A75A32',
        radiusPx: 20,
      });
      this.root.querySelector('[data-inst-close]')?.addEventListener('click', () => {
        this.showInstructionsModal = false;
        this.renderHubView(screen, progress, settings, selectedWorldId, selectedLevelId);
      });
      return;
    }

    // Leave pointerEvents = 'none' on outer wrapper so clicks & drags reach the 3D Babylon canvas!
    this.root.style.pointerEvents = 'none';

    if (screen === 'world_map') {
      this.renderWorldMapOverlay(progress, selectedWorldId);
      return;
    }
    if (screen === 'level_select') {
      this.renderLevelPathwayOverlay(progress, settings, selectedWorldId, selectedLevelId);
      return;
    }
    if (screen === 'skins') {
      this.renderSkinsOverlay(progress, settings);
      return;
    }
    this.renderMainMenuOverlay(progress, settings);
  }

  private topCurrencyHtml(progress: PlayerProgressState): string {
    return `
      <div style="display:flex;align-items:center;gap:8px;pointer-events:auto;">
        <span class="mb-panel" style="padding:6px 12px;border-radius:999px;border-color:rgba(167,90,50,0.42);font-size:12px;font-weight:900;color:#F5F2EF;">${progress.coins} C</span>
        <span class="mb-panel" style="padding:6px 12px;border-radius:999px;font-size:12px;font-weight:900;color:#A75A32;">${progress.xp} XP</span>
      </div>
    `;
  }

  private renderMainMenuOverlay(progress: PlayerProgressState, settings: MathSettings): void {
    const nextLvl = Math.min(MATH_LEVELS.length, Math.max(1, progress.unlockedLevelId));

    this.root.innerHTML = `
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:18px 22px;background:linear-gradient(180deg, rgba(8,9,11,0.52) 0%, rgba(8,9,11,0) 24%, rgba(8,9,11,0) 70%, rgba(8,9,11,0.72) 100%);">
        <!-- Minimal Header Bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div style="pointer-events:auto;display:flex;align-items:center;gap:10px;">
            <div style="width:10px;height:28px;border-radius:4px;background:linear-gradient(180deg,#A75A32,#6E3218);box-shadow:0 0 14px rgba(167,90,50,0.45);"></div>
            <div>
              <div style="font-size:20px;font-weight:900;letter-spacing:0.04em;color:#F5F2EF;text-shadow:0 2px 12px rgba(0,0,0,0.65);">MATHBOT RUSH 3D</div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:8px;pointer-events:auto;">
            ${this.topCurrencyHtml(progress)}
            <button type="button" data-act="help" class="mb-dock-btn mb-panel" title="How to Play" style="padding:7px 11px;border-radius:999px;color:#F5F2EF;font-size:12px;font-weight:800;">?</button>
            <button type="button" data-act="settings" class="mb-dock-btn mb-panel" style="padding:7px 13px;border-radius:999px;color:#F5F2EF;font-size:12px;font-weight:800;">Settings</button>
          </div>
        </div>

        <!-- Bottom Minimal Console Dock (leaves 3D MathBot hero stage wide open) -->
        <div class="mb-menu-dock" style="display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:none;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;pointer-events:auto;">
            <button type="button" data-act="play" class="mb-dock-btn mb-copper-cta" style="padding:13px 34px;border-radius:16px;font-size:16px;font-weight:900;letter-spacing:0.06em;">
              &#9654; PLAY LV.${nextLvl}
            </button>
            <button type="button" data-act="world-map" class="mb-dock-btn mb-panel" style="padding:13px 22px;border-radius:16px;border-color:rgba(167,90,50,0.38);color:#F5F2EF;font-size:14px;font-weight:900;letter-spacing:0.04em;">
              WORLD MAP
            </button>
            <button type="button" data-act="skins" class="mb-dock-btn mb-panel" style="padding:13px 20px;border-radius:16px;border-color:#29221D;color:#F5F2EF;font-size:14px;font-weight:900;letter-spacing:0.04em;">
              ROBOT SKINS
            </button>
          </div>

          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;pointer-events:auto;">
            <button type="button" data-mode="quick_math" class="mb-dock-btn mb-panel" style="padding:7px 14px;border-radius:999px;border-color:rgba(167,90,50,0.32);color:#F5F2EF;font-size:12px;font-weight:800;">Quick Math 60s</button>
            <button type="button" data-mode="time_attack" class="mb-dock-btn mb-panel" style="padding:7px 14px;border-radius:999px;border-color:rgba(167,90,50,0.32);color:#A49B93;font-size:12px;font-weight:800;">Time Attack</button>
            <div class="mb-panel" style="display:flex;align-items:center;gap:4px;padding:3px 4px 3px 8px;border-radius:999px;border-color:rgba(167,90,50,0.32);">
              <select data-topic-select="1" style="background:transparent;border:none;color:#F5F2EF;font-size:12px;font-weight:800;outline:none;cursor:pointer;">
                <option value="all" style="background:#141210;" ${this.selectedPracticeTopic === 'all' ? 'selected' : ''}>Practice: Mixed</option>
                ${ALL_MATH_TOPICS.map(
                  (t) => `<option value="${t.id}" style="background:#141210;" ${this.selectedPracticeTopic === t.id ? 'selected' : ''}>${t.label}</option>`
                ).join('')}
              </select>
              <button type="button" data-mode="practice" class="mb-dock-btn" style="padding:5px 12px;border-radius:999px;border:none;background:#6E3218;color:#F5F2EF;font-size:11px;font-weight:900;">Go</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('[data-act="play"]')?.addEventListener('click', () => {
      this.cb.onStartLevel(nextLvl, 'adventure');
    });
    this.root.querySelector('[data-act="world-map"]')?.addEventListener('click', () => {
      this.cb.onNavigateHub('world_map');
    });
    this.root.querySelector('[data-act="skins"]')?.addEventListener('click', () => {
      this.skinStatusMsg = '';
      this.cb.onNavigateHub('skins');
    });
    this.root.querySelector('[data-act="settings"]')?.addEventListener('click', () => {
      this.showSettingsModal = true;
      this.renderHubView('menu', progress, settings, 1, nextLvl);
    });
    this.root.querySelector('[data-act="help"]')?.addEventListener('click', () => {
      this.showInstructionsModal = true;
      this.renderHubView('menu', progress, settings, 1, nextLvl);
    });
    this.root.querySelector('[data-mode="quick_math"]')?.addEventListener('click', () => {
      this.cb.onStartLevel(Math.min(15, nextLvl), 'quick_math');
    });
    this.root.querySelector('[data-mode="time_attack"]')?.addEventListener('click', () => {
      this.cb.onStartLevel(Math.min(20, nextLvl), 'time_attack');
    });
    const topicSel = this.root.querySelector('[data-topic-select]') as HTMLSelectElement | null;
    topicSel?.addEventListener('change', () => {
      this.selectedPracticeTopic = (topicSel.value as MathTopic | 'all') || 'all';
    });
    this.root.querySelector('[data-mode="practice"]')?.addEventListener('click', () => {
      this.cb.onStartPractice(this.selectedPracticeTopic);
    });
  }

  private renderWorldMapOverlay(progress: PlayerProgressState, selectedWorldId: number): void {
    const world = MATH_WORLDS.find((w) => w.id === selectedWorldId) ?? MATH_WORLDS[0];
    const worldLevels = getLevelsByWorld(world.id);
    const firstLvlId = worldLevels[0]?.id ?? 1;
    const unlocked = firstLvlId <= progress.unlockedLevelId;
    const stars = worldLevels.reduce((sum, l) => sum + (progress.levels[l.id]?.stars ?? 0), 0);

    this.root.innerHTML = `
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:18px 22px;background:linear-gradient(180deg, rgba(8,9,11,0.5) 0%, rgba(8,9,11,0) 20%, rgba(8,9,11,0) 76%, rgba(8,9,11,0.74) 100%);">
        <!-- Minimal Top Bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <button type="button" data-back="1" class="mb-dock-btn mb-panel" style="pointer-events:auto;padding:8px 14px;border-radius:12px;color:#F5F2EF;font-size:13px;font-weight:800;">
            &larr; Menu
          </button>
          <div style="font-size:12px;font-weight:900;letter-spacing:0.18em;color:#A75A32;text-transform:uppercase;text-shadow:0 2px 10px rgba(0,0,0,0.7);">3D WORLD MAP</div>
          ${this.topCurrencyHtml(progress)}
        </div>

        <!-- Bottom Minimal World Focus Controls -->
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;">
          <div style="display:flex;align-items:center;gap:10px;pointer-events:auto;flex-wrap:wrap;justify-content:center;">
            <button type="button" data-wstep="-1" class="mb-dock-btn mb-panel" style="padding:11px 15px;border-radius:14px;color:#F5F2EF;font-size:15px;font-weight:900;">&#9664;</button>

            <div class="mb-panel" style="min-width:220px;padding:10px 18px;border-radius:16px;border-color:rgba(167,90,50,0.45);text-align:center;">
              <div style="display:flex;align-items:center;justify-content:center;gap:8px;">
                <span style="font-size:11px;font-weight:900;letter-spacing:0.14em;color:#A75A32;">W${world.id}</span>
                <span style="font-size:16px;font-weight:900;color:#F5F2EF;">${world.name}</span>
                <span style="font-size:12px;font-weight:900;color:#A75A32;">&#9733; ${stars}/15</span>
              </div>
            </div>

            <button type="button" data-wstep="1" class="mb-dock-btn mb-panel" style="padding:11px 15px;border-radius:14px;color:#F5F2EF;font-size:15px;font-weight:900;">&#9654;</button>

            <button type="button" data-enter-world="1" ${unlocked ? '' : 'disabled'} class="mb-dock-btn ${unlocked ? 'mb-copper-cta' : 'mb-panel'}" style="padding:12px 24px;border-radius:14px;color:${unlocked ? '#F5F2EF' : '#A49B93'};font-size:14px;font-weight:900;letter-spacing:0.04em;cursor:${
              unlocked ? 'pointer' : 'not-allowed'
            };">
              ${unlocked ? 'ENTER WORLD' : `LOCKED · LV ${firstLvlId}`}
            </button>
          </div>
          <div style="font-size:11px;font-weight:700;color:#A49B93;text-shadow:0 1px 6px rgba(0,0,0,0.8);">
            Click any 3D island to inspect &bull; &#9664; &#9654; switch worlds
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('[data-back]')?.addEventListener('click', () => this.cb.onNavigateHub('menu'));
    this.root.querySelectorAll('[data-wstep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number((btn as HTMLElement).dataset.wstep ?? 0);
        const nextId = ((selectedWorldId - 1 + delta + MATH_WORLDS.length) % MATH_WORLDS.length) + 1;
        this.cb.onSelectWorld(nextId);
      });
    });
    this.root.querySelector('[data-enter-world]')?.addEventListener('click', () => {
      if (unlocked) this.cb.onNavigateHub('level_select');
    });
  }

  private renderLevelPathwayOverlay(
    progress: PlayerProgressState,
    settings: MathSettings,
    selectedWorldId: number,
    selectedLevelId: number
  ): void {
    const world = MATH_WORLDS.find((w) => w.id === selectedWorldId) ?? MATH_WORLDS[0];
    const worldLevels = getLevelsByWorld(world.id);
    const lvlIdx = Math.max(0, worldLevels.findIndex((l) => l.id === selectedLevelId));
    const lvl = worldLevels[lvlIdx] ?? worldLevels[0];
    const unlocked = lvl.id <= progress.unlockedLevelId;
    const rec = progress.levels[lvl.id];
    const stars = rec?.stars ?? 0;
    const qSec = settings.answerTimerOverrideSec > 0 ? settings.answerTimerOverrideSec : lvl.questionTimeSec;
    const shortNum = String(lvlIdx + 1).padStart(2, '0');

    this.root.innerHTML = `
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:18px 22px;background:linear-gradient(180deg, rgba(8,9,11,0.5) 0%, rgba(8,9,11,0) 20%, rgba(8,9,11,0) 76%, rgba(8,9,11,0.74) 100%);">
        <!-- Minimal Top Bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <button type="button" data-back="1" class="mb-dock-btn mb-panel" style="pointer-events:auto;padding:8px 14px;border-radius:12px;color:#F5F2EF;font-size:13px;font-weight:800;">
            &larr; Worlds
          </button>
          <div style="font-size:13px;font-weight:900;letter-spacing:0.12em;color:#A75A32;text-transform:uppercase;text-shadow:0 2px 10px rgba(0,0,0,0.7);">W${world.id} &middot; ${world.name}</div>
          ${this.topCurrencyHtml(progress)}
        </div>

        <!-- Bottom Minimal Monument Selector Bar -->
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;">
          <div style="display:flex;align-items:center;gap:10px;pointer-events:auto;flex-wrap:wrap;justify-content:center;">
            <button type="button" data-lstep="-1" class="mb-dock-btn mb-panel" style="padding:11px 15px;border-radius:14px;color:#F5F2EF;font-size:15px;font-weight:900;">&#9664;</button>

            <div class="mb-panel" style="min-width:240px;padding:10px 18px;border-radius:16px;border-color:rgba(167,90,50,0.45);text-align:center;">
              <div style="display:flex;align-items:center;justify-content:center;gap:8px;">
                <span style="font-size:15px;font-weight:900;color:#F5F2EF;">${shortNum} &ndash; ${lvl.title}</span>
                <span style="font-size:13px;color:#A75A32;letter-spacing:1px;">${'&#9733;'.repeat(stars)}${'&#9734;'.repeat(3 - stars)}</span>
              </div>
              <div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-top:3px;font-size:11px;font-weight:800;color:#A49B93;">
                <span>${qSec}s Window</span>
                ${rec?.bestScore ? `<span>&bull; Best ${rec.bestScore}</span>` : ''}
                ${lvl.bossQuestions > 0 ? `<span style="color:#A75A32;">&bull; Boss Stage</span>` : ''}
              </div>
            </div>

            <button type="button" data-lstep="1" class="mb-dock-btn mb-panel" style="padding:11px 15px;border-radius:14px;color:#F5F2EF;font-size:15px;font-weight:900;">&#9654;</button>

            <button type="button" data-play-lvl="1" ${unlocked ? '' : 'disabled'} class="mb-dock-btn ${unlocked ? 'mb-copper-cta' : 'mb-panel'}" style="padding:12px 28px;border-radius:14px;color:${unlocked ? '#F5F2EF' : '#A49B93'};font-size:14px;font-weight:900;letter-spacing:0.06em;cursor:${
              unlocked ? 'pointer' : 'not-allowed'
            };">
              ${unlocked ? (rec?.completed ? 'REPLAY' : 'RUN STAGE') : 'LOCKED'}
            </button>
          </div>
          <div style="font-size:11px;font-weight:700;color:#A49B93;text-shadow:0 1px 6px rgba(0,0,0,0.8);">
            Click any 3D monument on the pathway to select
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('[data-back]')?.addEventListener('click', () => this.cb.onNavigateHub('world_map'));
    this.root.querySelectorAll('[data-lstep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number((btn as HTMLElement).dataset.lstep ?? 0);
        const nextIdx = (lvlIdx + delta + worldLevels.length) % worldLevels.length;
        this.cb.onSelectLevel(worldLevels[nextIdx].id);
      });
    });
    this.root.querySelector('[data-play-lvl]')?.addEventListener('click', () => {
      if (unlocked) this.cb.onStartLevel(lvl.id, 'adventure');
    });
  }

  private renderSkinsOverlay(progress: PlayerProgressState, settings: MathSettings): void {
    this.root.innerHTML = `
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:18px 22px;background:linear-gradient(180deg, rgba(8,9,11,0.5) 0%, rgba(8,9,11,0) 20%, rgba(8,9,11,0) 68%, rgba(8,9,11,0.8) 100%);">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <button type="button" data-close="1" class="mb-dock-btn mb-panel" style="pointer-events:auto;padding:8px 14px;border-radius:12px;color:#F5F2EF;font-size:13px;font-weight:800;">
            &larr; Menu
          </button>
          <div style="font-size:12px;font-weight:900;color:#A75A32;letter-spacing:0.16em;">ROBOT ARMORY</div>
          ${this.topCurrencyHtml(progress)}
        </div>

        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;">
          ${
            this.skinStatusMsg
              ? `<div style="pointer-events:auto;padding:6px 14px;border-radius:999px;background:rgba(110,50,24,0.34);border:1px solid #A75A32;color:#F5F2EF;font-size:12px;font-weight:800;">${this.skinStatusMsg}</div>`
              : ''
          }
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;pointer-events:auto;">
            ${ROBOT_SKINS.map((s) => {
              const unlocked = progress.unlockedSkins.includes(s.id);
              const selected = progress.selectedSkin === s.id;
              const c1 = `rgb(${s.primaryRgb.map((v) => Math.round(v * 255)).join(',')})`;
              const c2 = `rgb(${s.secondaryRgb.map((v) => Math.round(v * 255)).join(',')})`;
              return `
                <button type="button" data-skin="${s.id}" class="mb-dock-btn mb-panel" style="min-width:128px;padding:10px 14px;border-radius:14px;border:1.5px solid ${
                  selected ? '#A75A32' : '#29221D'
                };color:#F5F2EF;text-align:left;display:flex;align-items:center;gap:10px;">
                  <span style="width:24px;height:24px;border-radius:8px;flex-shrink:0;background:linear-gradient(135deg,${c1},${c2});border:2px solid ${s.visorHex};"></span>
                  <span>
                    <div style="font-size:12px;font-weight:900;">${s.name}</div>
                    <div style="font-size:10px;font-weight:800;color:${
                      selected ? '#A75A32' : unlocked ? '#F5F2EF' : '#A49B93'
                    };">${selected ? 'Equipped' : unlocked ? 'Equip' : `${s.costCoins} C`}</div>
                  </span>
                </button>
              `;
            }).join('')}
          </div>
          <div style="font-size:11px;font-weight:700;color:#A49B93;">Drag horizontally to inspect chassis 360&deg;</div>
        </div>
      </div>
    `;
    this.root.querySelector('[data-close]')?.addEventListener('click', () => {
      this.cb.onNavigateHub('menu');
    });
    this.root.querySelectorAll('[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.skin as RobotSkinId;
        const res = this.cb.onSelectSkin(id);
        this.skinStatusMsg = res.ok ? '' : res.reason ?? 'Cannot unlock skin';
        this.renderHubView('skins', progress, settings, 1, progress.unlockedLevelId);
      });
    });
  }

  private renderSettingsOverlay(progress: PlayerProgressState, settings: MathSettings, onClose: () => void): void {
    const timerOpts: Array<{ v: 0 | 3 | 5 | 6 | 7 | 8 | 10 | 12; label: string }> = [
      { v: 0, label: 'Auto by Level Tier (3s–10s)' },
      { v: 3, label: '3 Seconds (Expert)' },
      { v: 5, label: '5 Seconds (Advanced)' },
      { v: 6, label: '6 Seconds (Intermediate)' },
      { v: 7, label: '7 Seconds (Standard)' },
      { v: 8, label: '8 Seconds (Beginner)' },
      { v: 10, label: '10 Seconds (Relaxed)' },
      { v: 12, label: '12 Seconds (Extended)' },
    ];
    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="MathBot Rush Settings">
        <div class="pg-modal" style="max-width:460px;--pg-accent:#6E3218;--pg-accent-dark:#51230F;display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:10px;font-weight:800;letter-spacing:0.14em;color:#A75A32;text-transform:uppercase;">MathBot Rush 3D</div>
              <div style="font-size:19px;font-weight:900;color:#F5F2EF;">Timer, Audio &amp; Graphics</div>
            </div>
            <button data-close="1" class="pg-btn pg-btn-secondary" style="padding:6px 12px;font-size:12px;">Done</button>
          </div>
          <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:700;color:#A49B93;">
            <span>Answer Window Per Question</span>
            <select data-timer-opt="1" style="padding:9px 10px;border-radius:10px;border:1px solid #29221D;background:#100F0D;color:#F5F2EF;font-size:13px;font-weight:700;">
              ${timerOpts.map((o) => `<option value="${o.v}" ${settings.answerTimerOverrideSec === o.v ? 'selected' : ''}>${o.label}</option>`).join('')}
            </select>
          </label>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <span style="font-size:12px;font-weight:700;color:#A49B93;">Graphics Quality</span>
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
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;">
            <span>Sound Effects (SFX)</span>
            <input type="checkbox" data-set="sfxEnabled" ${settings.sfxEnabled ? 'checked' : ''} style="width:16px;height:16px;accent-color:#A75A32;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:#A49B93;">
            <span>SFX Volume (<span data-vol-label="sfxVolume">${Math.round(settings.sfxVolume * 100)}</span>%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume}" data-range="sfxVolume" style="accent-color:#A75A32;" />
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;">
            <span>Background Synth Music</span>
            <input type="checkbox" data-set="musicEnabled" ${settings.musicEnabled ? 'checked' : ''} style="width:16px;height:16px;accent-color:#A75A32;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:#A49B93;">
            <span>Music Volume (<span data-vol-label="musicVolume">${Math.round(settings.musicVolume * 100)}</span>%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${settings.musicVolume}" data-range="musicVolume" style="accent-color:#A75A32;" />
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;">
            <span>Show Solution Explanations</span>
            <input type="checkbox" data-set="showHintsInPractice" ${settings.showHintsInPractice ? 'checked' : ''} style="width:16px;height:16px;accent-color:#A75A32;" />
          </label>
          <div style="display:flex;justify-content:space-between;gap:10px;padding-top:4px;">
            <button type="button" data-reset-set="1" class="pg-btn pg-btn-ghost" style="font-size:12px;">Reset Settings</button>
            <button type="button" data-close="1" class="pg-btn pg-btn-primary" style="padding:9px 20px;">Save &amp; Close</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', onClose));
    this.root.querySelector('[data-timer-opt]')?.addEventListener('change', (e) => {
      const val = Number((e.target as HTMLSelectElement).value) as MathSettings['answerTimerOverrideSec'];
      this.cb.onUpdateSettings({ answerTimerOverrideSec: val });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-gfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.gfx as MathSettings['graphicsQuality'];
        this.cb.onUpdateSettings({ graphicsQuality: q });
        this.renderSettingsOverlay(progress, { ...settings, graphicsQuality: q }, onClose);
      });
    });
    this.root.querySelectorAll('[data-set]').forEach((el) => {
      el.addEventListener('change', () => {
        const key = (el as HTMLElement).dataset.set as keyof MathSettings;
        this.cb.onUpdateSettings({ [key]: (el as HTMLInputElement).checked });
      });
    });
    this.root.querySelectorAll('[data-range]').forEach((el) => {
      el.addEventListener('input', () => {
        const key = (el as HTMLElement).dataset.range as keyof MathSettings;
        const val = Number((el as HTMLInputElement).value);
        this.cb.onUpdateSettings({ [key]: val });
        const lbl = this.root.querySelector(`[data-vol-label="${key}"]`);
        if (lbl) lbl.textContent = String(Math.round(val * 100));
      });
    });
    this.root.querySelector('[data-reset-set]')?.addEventListener('click', () => {
      const reset = this.cb.onResetSettings();
      this.renderSettingsOverlay(progress, reset, onClose);
    });
  }

  public mountHud(snap: HudSnapshot): void {
    this.clearHudRefs();
    this.root.style.pointerEvents = 'none';
    const circ = 2 * Math.PI * 16;

    this.root.innerHTML = `
      <div class="mb-hud-pad" style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:12px 16px;">
        <!-- MINIMAL TOP GAMING HUD -->
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;">
          <div class="mb-top-row" style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;width:100%;">
            <!-- Compact Top-Left: Logo & Level -->
            <div class="mb-left-chip mb-panel" style="justify-self:start;display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;border-color:rgba(167,90,50,0.4);">
              <span style="font-size:11px;font-weight:900;color:#A75A32;letter-spacing:0.12em;">MATHBOT</span>
              <span style="width:1px;height:12px;background:#29221D;"></span>
              <span style="font-size:12px;font-weight:900;color:#F5F2EF;">LV ${snap.levelId}</span>
              <span data-hud="qprog" style="font-size:11px;font-weight:800;color:#A49B93;">${snap.questionIndex}/${snap.questionTotal}</span>
              <span data-hud="boss" style="display:none;padding:2px 6px;border-radius:999px;background:rgba(110,50,24,0.38);color:#F5F2EF;font-size:10px;font-weight:900;"></span>
            </div>

            <!-- Compact Top-Center: Circular Countdown + Score + Combo -->
            <div class="mb-panel" style="justify-self:center;display:flex;align-items:center;gap:10px;padding:4px 12px;border-radius:999px;border-color:rgba(167,90,50,0.35);">
              <div style="position:relative;width:38px;height:38px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                <svg width="38" height="38" viewBox="0 0 38 38" style="transform:rotate(-90deg);">
                  <circle cx="19" cy="19" r="16" stroke="#29221D" stroke-width="3.5" fill="none"/>
                  <circle data-hud="ring" cx="19" cy="19" r="16" stroke="#A75A32" stroke-width="3.5" stroke-linecap="round" fill="none" stroke-dasharray="${circ}" stroke-dashoffset="0" style="transition:stroke-dashoffset 0.1s linear,stroke 0.2s;"/>
                </svg>
                <span data-hud="ring-text" style="position:absolute;font-size:11px;font-weight:900;color:#F5F2EF;">${snap.questionTimeLimitSec}s</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:900;">
                <span data-hud="score" style="color:#F5F2EF;font-size:14px;">0</span>
                <span data-hud="combo" style="color:#A75A32;font-size:11px;">x1</span>
              </div>
              <div data-hud="mode-timer" style="display:${snap.modeTimerRemainingSec !== null ? 'block' : 'none'};padding:2px 7px;border-radius:999px;background:rgba(110,50,24,0.34);font-size:11px;font-weight:900;color:#F5F2EF;">
                ${snap.modeTimerRemainingSec ?? 60}s
              </div>
            </div>

            <!-- Compact Top-Right: Coins · Audio · Pause -->
            <div style="justify-self:end;display:flex;align-items:center;gap:6px;pointer-events:auto;">
              <div class="mb-stat-pill mb-panel" style="padding:6px 10px;border-radius:999px;border-color:rgba(167,90,50,0.42);font-size:12px;font-weight:900;color:#F5F2EF;">
                +<span data-hud="coins">0</span> C
              </div>
              <button data-hud-sfx="1" title="Toggle SFX" class="mb-panel" style="padding:6px 9px;border-radius:999px;color:#F5F2EF;font-size:11px;font-weight:800;cursor:pointer;">SFX</button>
              <button data-hud-music="1" title="Toggle BGM" class="mb-panel" style="padding:6px 9px;border-radius:999px;color:#A49B93;font-size:11px;font-weight:800;cursor:pointer;">BGM</button>
              <button data-hud-pause="1" title="Pause" class="mb-panel" style="padding:6px 12px;border-radius:999px;color:#F5F2EF;font-size:11px;font-weight:900;cursor:pointer;">II</button>
            </div>
          </div>

          <!-- FLOATING EQUATION HUD (Sleek chamfered glass strip, minimal footprint) -->
          <div data-hud="qcard" class="mb-q-card" style="min-width:min(320px,84vw);max-width:500px;padding:7px 28px 10px;background:linear-gradient(180deg, rgba(16,15,13,0.78) 0%, rgba(16,15,13,0.52) 100%);backdrop-filter:blur(10px);border-top:1px solid rgba(167,90,50,0.45);border-bottom:1px solid rgba(167,90,50,0.22);clip-path:polygon(14px 0, calc(100% - 14px) 0, 100% 100%, 0 100%);text-align:center;position:relative;overflow:hidden;box-shadow:0 12px 30px rgba(0,0,0,0.45);">
            <div data-hud="qtag" style="font-size:9px;font-weight:900;letter-spacing:0.24em;color:#A75A32;text-transform:uppercase;opacity:0.95;">NEXT GATE</div>
            <div data-hud="qtext" style="font-size:clamp(22px, 3.2vw, 34px);font-weight:900;letter-spacing:0.03em;color:#F5F2EF;line-height:1.15;margin-top:2px;text-shadow:0 2px 12px rgba(0,0,0,0.8);">Get Ready...</div>
            <div style="position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(41,34,29,0.85);">
              <div data-hud="qbar" style="height:100%;width:100%;background:linear-gradient(90deg, #6E3218, #E6A23C);transition:width 0.08s linear;"></div>
            </div>
          </div>
        </div>

        <!-- Center Countdown Only (never cover robot or track with event messages) -->
        <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;">
          <div data-hud="countdown" style="display:none;font-size:clamp(34px,5vw,52px);font-weight:900;letter-spacing:0.08em;color:#E6A23C;text-shadow:0 6px 24px rgba(0,0,0,0.85);"></div>
        </div>

        <!-- Minimal Bottom Controls -->
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:auto;">
          <div data-hud="choices" style="display:none;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;">
            ${[0, 1, 2]
              .map(
                (i) =>
                  `<button data-choice="${i}" class="mb-choice-btn mb-dock-btn mb-panel" style="min-width:112px;padding:9px 16px;border-radius:14px;border-color:rgba(167,90,50,0.45);color:#F5F2EF;font-size:16px;font-weight:900;">—</button>`
              )
              .join('')}
          </div>

          <div style="display:flex;align-items:center;gap:8px;">
            <button data-steer="-1" class="mb-dock-btn mb-panel" aria-label="Steer Left" style="padding:7px 13px;border-radius:999px;color:#F5F2EF;font-size:12px;font-weight:900;">&#9664;</button>
            <div class="mb-panel" style="display:flex;align-items:center;gap:4px;padding:4px 8px;border-radius:999px;">
              ${[0, 1, 2]
                .map(
                  (l) =>
                    `<span data-lane-dot="${l}" style="width:8px;height:8px;border-radius:999px;background:#29221D;"></span>`
                )
                .join('')}
            </div>
            <button data-jump="1" class="mb-dock-btn mb-copper-cta" aria-label="Jump" style="padding:7px 14px;border-radius:999px;font-size:11px;font-weight:900;">JUMP</button>
            <button data-slide="1" class="mb-dock-btn mb-panel" aria-label="Slide" style="padding:7px 13px;border-radius:999px;border-color:rgba(167,90,50,0.45);color:#F5F2EF;font-size:11px;font-weight:900;">SLIDE</button>
            <button data-steer="1" class="mb-dock-btn mb-panel" aria-label="Steer Right" style="padding:7px 13px;border-radius:999px;color:#F5F2EF;font-size:12px;font-weight:900;">&#9654;</button>
          </div>
        </div>

        <!-- PERMANENT BOTTOM-RIGHT TELEMETRY & NOTIFICATION STACK -->
        <div class="mb-br-stack" style="position:absolute;right:16px;bottom:14px;display:flex;flex-direction:column;align-items:flex-end;gap:6px;max-width:250px;pointer-events:none;">
          <div data-hud="feedback" class="mb-panel" style="display:none;padding:6px 12px;border-radius:10px;border-color:rgba(167,90,50,0.55);color:#F5F2EF;font-size:11px;font-weight:800;letter-spacing:0.03em;text-align:right;box-shadow:0 8px 20px rgba(0,0,0,0.5);"></div>
          <div data-hud="reward" class="mb-panel" style="display:none;padding:4px 10px;border-radius:999px;border-color:rgba(41,213,197,0.45);color:#29D5C5;font-size:11px;font-weight:900;text-align:right;"></div>
          <div data-hud="explain" class="mb-panel" style="display:none;padding:5px 10px;border-radius:10px;border-color:rgba(230,162,60,0.38);color:#A49B93;font-size:10px;font-weight:700;line-height:1.3;text-align:right;"></div>

          <div data-hud="br-panel" class="mb-br-hud mb-panel" style="min-width:162px;padding:10px 14px;border-radius:14px;border-color:rgba(167,90,50,0.48);box-shadow:0 12px 28px rgba(0,0,0,0.55),inset 0 1px 0 rgba(255,255,255,0.06);display:grid;grid-template-columns:1fr auto;gap:8px 14px;align-items:end;width:100%;">
            <div>
              <div style="font-size:9px;font-weight:900;letter-spacing:0.16em;color:#A49B93;text-transform:uppercase;">SCORE</div>
              <div data-hud="br-score" class="mb-br-score" style="font-size:21px;font-weight:900;line-height:1.1;color:#E6A23C;font-variant-numeric:tabular-nums;">0</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:9px;font-weight:900;letter-spacing:0.14em;color:#29D5C5;text-transform:uppercase;">SPEED</div>
              <div data-hud="br-speed" style="font-size:15px;font-weight:900;line-height:1.15;color:#29D5C5;font-variant-numeric:tabular-nums;">35 km/h</div>
            </div>
            <div style="display:flex;align-items:center;gap:5px;">
              <span style="width:7px;height:7px;border-radius:999px;background:#E6A23C;display:inline-block;"></span>
              <span style="font-size:10px;font-weight:800;color:#A49B93;">COINS</span>
              <span data-hud="br-coins" style="font-size:12px;font-weight:900;color:#E6A23C;font-variant-numeric:tabular-nums;">0</span>
            </div>
            <div style="text-align:right;">
              <span style="font-size:10px;font-weight:800;color:#A49B93;margin-right:4px;">COMBO</span>
              <span data-hud="br-combo" style="font-size:13px;font-weight:900;color:#A75A32;">x1</span>
            </div>
          </div>
        </div>
      </div>
    `;

    this.ringCircleEl = this.root.querySelector('[data-hud="ring"]');
    this.ringTextEl = this.root.querySelector('[data-hud="ring-text"]');
    this.qProgressEl = this.root.querySelector('[data-hud="qprog"]');
    this.bossPillEl = this.root.querySelector('[data-hud="boss"]');
    this.scoreEl = this.root.querySelector('[data-hud="score"]');
    this.coinsEl = this.root.querySelector('[data-hud="coins"]');
    this.comboEl = this.root.querySelector('[data-hud="combo"]');
    this.brScoreEl = this.root.querySelector('[data-hud="br-score"]');
    this.brSpeedEl = this.root.querySelector('[data-hud="br-speed"]');
    this.brCoinsEl = this.root.querySelector('[data-hud="br-coins"]');
    this.brComboEl = this.root.querySelector('[data-hud="br-combo"]');
    this.lastHudScore = snap.score;
    this.modeTimerEl = this.root.querySelector('[data-hud="mode-timer"]');
    this.questionCardEl = this.root.querySelector('[data-hud="qcard"]');
    this.questionTagEl = this.root.querySelector('[data-hud="qtag"]');
    this.questionTextEl = this.root.querySelector('[data-hud="qtext"]');
    this.questionBarEl = this.root.querySelector('[data-hud="qbar"]');
    this.sfxBtnEl = this.root.querySelector('[data-hud-sfx="1"]');
    this.musicBtnEl = this.root.querySelector('[data-hud-music="1"]');
    this.explainCardEl = this.root.querySelector('[data-hud="explain"]');
    this.feedbackBadgeEl = this.root.querySelector('[data-hud="feedback"]');
    this.rewardFloatEl = this.root.querySelector('[data-hud="reward"]');
    this.quickChoiceWrapEl = this.root.querySelector('[data-hud="choices"]');
    this.choiceBtns = Array.from(this.root.querySelectorAll('[data-choice]')) as HTMLButtonElement[];
    this.laneDots = Array.from(this.root.querySelectorAll('[data-lane-dot]')) as HTMLElement[];

    this.choiceBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => this.cb.onChooseAnswer(idx as 0 | 1 | 2));
    });
    this.root.querySelector('[data-steer="-1"]')?.addEventListener('click', () => this.cb.onShiftLane(-1));
    this.root.querySelector('[data-steer="1"]')?.addEventListener('click', () => this.cb.onShiftLane(1));
    this.root.querySelector('[data-jump="1"]')?.addEventListener('click', () => this.cb.onJump());
    this.root.querySelector('[data-slide="1"]')?.addEventListener('click', () => this.cb.onSlide());
    this.root.querySelector('[data-hud-pause="1"]')?.addEventListener('click', () => this.cb.onPause());
    this.sfxBtnEl?.addEventListener('click', () => this.cb.onToggleSfxMute());
    this.musicBtnEl?.addEventListener('click', () => this.cb.onToggleMusic());

    this.updateHud(snap);
  }

  public showCountdownBanner(): void {
    const el = this.root.querySelector('[data-hud="countdown"]') as HTMLElement | null;
    if (!el) return;
    const steps = ['3', '2', '1', 'RUN!'];
    let idx = 0;
    const runNext = () => {
      if (idx >= steps.length || !el.isConnected) {
        el.style.display = 'none';
        return;
      }
      el.textContent = steps[idx];
      el.style.color = idx === steps.length - 1 ? '#29D5C5' : '#E6A23C';
      el.style.display = 'block';
      gsap.fromTo(
        el,
        { scale: 1.45, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.2,
          ease: 'back.out(1.8)',
          onComplete: () => {
            gsap.to(el, {
              opacity: 0,
              scale: 0.85,
              delay: 0.16,
              duration: 0.14,
              onComplete: () => {
                idx += 1;
                runNext();
              },
            });
          },
        }
      );
    };
    runNext();
  }

  public updateHud(snap: HudSnapshot): void {
    if (!this.scoreEl) return;

    this.scoreEl.textContent = snap.score.toLocaleString();
    if (this.coinsEl) this.coinsEl.textContent = String(snap.coins);
    if (this.comboEl) {
      this.comboEl.textContent = snap.combo > 1 ? `x${snap.multiplier}` : 'x1';
    }
    if (this.brScoreEl) {
      this.brScoreEl.textContent = snap.score.toLocaleString();
      if (snap.score > this.lastHudScore) {
        gsap.fromTo(this.brScoreEl, { scale: 1.16, color: '#29D5C5' }, { scale: 1, color: '#F5F2EF', duration: 0.28, ease: 'power2.out' });
      }
      this.lastHudScore = snap.score;
    }
    if (this.brSpeedEl) {
      const kmh = Math.max(24, Math.round(snap.speedMps * 2.2));
      this.brSpeedEl.textContent = `${kmh} km/h`;
    }
    if (this.brCoinsEl) this.brCoinsEl.textContent = String(snap.coins);
    if (this.brComboEl) {
      this.brComboEl.textContent = snap.combo > 1 ? `x${snap.multiplier}` : 'x1';
      this.brComboEl.style.color = snap.multiplier >= 3 ? '#29D5C5' : '#A75A32';
    }
    if (this.qProgressEl) this.qProgressEl.textContent = `${snap.questionIndex}/${snap.questionTotal}`;

    if (this.bossPillEl) {
      if (snap.bossStep) {
        this.bossPillEl.style.display = 'inline-block';
        this.bossPillEl.textContent = `BOSS ${snap.bossStep.current}/${snap.bossStep.total}`;
      } else {
        this.bossPillEl.style.display = 'none';
      }
    }

    if (this.modeTimerEl && snap.modeTimerRemainingSec !== null) {
      this.modeTimerEl.textContent = `${Math.ceil(snap.modeTimerRemainingSec)}s`;
    }

    if (this.sfxBtnEl) {
      const muted = Boolean(snap.sfxMuted);
      this.sfxBtnEl.textContent = muted ? 'SFX OFF' : 'SFX ON';
      this.sfxBtnEl.style.color = muted ? '#A49B93' : '#A75A32';
      this.sfxBtnEl.style.borderColor = muted ? '#29221D' : 'rgba(167,90,50,0.55)';
    }
    if (this.musicBtnEl) {
      const on = Boolean(snap.musicEnabled) && !snap.sfxMuted;
      this.musicBtnEl.textContent = on ? 'BGM ON' : 'BGM OFF';
      this.musicBtnEl.style.color = on ? '#A75A32' : '#A49B93';
      this.musicBtnEl.style.borderColor = on ? 'rgba(167,90,50,0.55)' : '#29221D';
    }

    this.laneDots.forEach((dot, idx) => {
      const active = snap.activeLane === idx;
      dot.style.background = active ? '#A75A32' : '#29221D';
      dot.style.transform = active ? 'scale(1.25)' : 'scale(1)';
    });

    const circ = 2 * Math.PI * 16;
    let barFrac = 1;
    let barColor = '#A75A32';

    if (this.ringCircleEl && this.ringTextEl) {
      if (snap.mode === 'practice' && snap.phase === 'challenge') {
        this.ringTextEl.textContent = '∞';
        this.ringCircleEl.style.strokeDashoffset = '0';
        this.ringCircleEl.style.stroke = '#A75A32';
        barFrac = 1;
        barColor = '#A75A32';
      } else if (snap.phase === 'challenge') {
        const limit = Math.max(1, snap.questionTimeLimitSec);
        const rem = Math.max(0, snap.questionTimeRemainingSec);
        barFrac = Math.min(1, rem / limit);
        barColor = rem <= 2.2 ? '#E6A23C' : rem <= 4.0 ? '#A75A32' : '#29D5C5';
        this.ringCircleEl.style.strokeDashoffset = String(circ * (1 - barFrac));
        this.ringCircleEl.style.stroke = barColor;
        this.ringTextEl.textContent = `${Math.ceil(rem)}s`;
        this.ringTextEl.style.color = rem <= 2.2 ? '#E6A23C' : '#F5F2EF';
        if (rem <= 2.2) {
          this.ringTextEl.classList.add('mb-timer-pulse');
        } else {
          this.ringTextEl.classList.remove('mb-timer-pulse');
        }
      } else if (snap.phase === 'running') {
        this.ringTextEl.classList.remove('mb-timer-pulse');
        this.ringTextEl.style.color = '#F5F2EF';
        const rem = Math.max(0, snap.nextChallengeInSec);
        barFrac = Math.min(1, rem / NEXT_CHALLENGE_INTERVAL_SEC);
        barColor = '#8B4525';
        this.ringCircleEl.style.strokeDashoffset = String(circ * (1 - barFrac));
        this.ringCircleEl.style.stroke = '#8B4525';
        this.ringTextEl.textContent = `${Math.ceil(rem)}s`;
      } else {
        this.ringCircleEl.style.strokeDashoffset = '0';
        this.ringCircleEl.style.stroke = '#A75A32';
        this.ringTextEl.textContent = 'GO';
      }
    }

    if (this.questionBarEl) {
      this.questionBarEl.style.width = `${Math.round(barFrac * 100)}%`;
      this.questionBarEl.style.background = barColor;
    }

    const showChoices = (snap.phase === 'challenge' || snap.phase === 'portal_travel') && Boolean(snap.question);
    const key = snap.question?.id ?? 'none';
    if (snap.phase !== this.lastPhase || key !== this.lastQuestionKey) {
      const questionChanged = key !== this.lastQuestionKey && Boolean(snap.question);
      this.lastPhase = snap.phase;
      this.lastQuestionKey = key;

      if (this.questionTagEl && this.questionTextEl && this.questionCardEl) {
        if (snap.question && (snap.phase === 'challenge' || snap.phase === 'portal_travel')) {
          this.questionTagEl.textContent = snap.question.challengeType;
          this.questionTagEl.style.color = '#A75A32';
          this.questionCardEl.style.borderColor = snap.question.isBoss
            ? '#A75A32'
            : snap.question.isBonus
              ? '#8B4525'
              : 'rgba(167,90,50,0.45)';
          this.questionTextEl.textContent = snap.question.prompt;
          if (questionChanged) {
            this.questionCardEl.classList.remove('mb-q-anim');
            void this.questionCardEl.offsetWidth;
            this.questionCardEl.classList.add('mb-q-anim');
          }
        } else {
          this.questionTagEl.textContent = 'NEXT GATE';
          this.questionTagEl.style.color = '#A49B93';
          this.questionCardEl.style.borderColor = '#29221D';
          this.questionTextEl.textContent = 'Next Equation Ahead...';
        }
      }

      if (this.quickChoiceWrapEl) {
        this.quickChoiceWrapEl.style.display = showChoices ? 'flex' : 'none';
      }
      if (snap.question) {
        this.choiceBtns.forEach((btn, idx) => {
          btn.innerHTML = `<span style="font-size:10px;color:#A75A32;margin-right:6px;">${idx + 1}</span>${snap.question!.choices[idx]}`;
        });
      }
    }

    if (showChoices) {
      this.choiceBtns.forEach((btn, idx) => {
        const selected = snap.selectedPortal === idx;
        const highlighted = snap.hoveredPortal === idx || (snap.selectedPortal === null && snap.activeLane === idx);
        btn.style.borderColor = selected ? '#29D5C5' : highlighted ? '#E6A23C' : '#29221D';
        btn.style.background = selected
          ? 'rgba(41, 213, 197, 0.22)'
          : highlighted
            ? '#321509'
            : 'rgba(20,18,16,0.88)';
        btn.style.transform = highlighted || selected ? 'translateY(-2px)' : 'none';
      });
    }

    if (this.feedbackBadgeEl) {
      if (snap.feedbackBanner) {
        const nKey = `${snap.feedbackBanner.kind}:${snap.feedbackBanner.text}`;
        this.feedbackBadgeEl.style.display = 'block';
        const icon =
          snap.feedbackBanner.kind === 'good'
            ? '✓'
            : snap.feedbackBanner.kind === 'bonus'
              ? '⚡'
              : snap.feedbackBanner.kind === 'timeout'
                ? '⏱'
                : '✕';
        this.feedbackBadgeEl.textContent = `${icon} ${snap.feedbackBanner.text}`;
        this.feedbackBadgeEl.style.color = '#F5F2EF';
        this.feedbackBadgeEl.style.borderColor =
          snap.feedbackBanner.kind === 'good'
            ? 'rgba(41,213,197,0.65)'
            : snap.feedbackBanner.kind === 'timeout' || snap.feedbackBanner.kind === 'bad'
              ? 'rgba(230,162,60,0.68)'
              : 'rgba(167,90,50,0.68)';
        this.feedbackBadgeEl.style.background =
          snap.feedbackBanner.kind === 'bad' || snap.feedbackBanner.kind === 'timeout'
            ? 'rgba(50, 21, 9, 0.92)'
            : snap.feedbackBanner.kind === 'good'
              ? 'rgba(14, 34, 38, 0.92)'
              : 'rgba(20, 18, 16, 0.92)';
        if (nKey !== this.lastNotifKey) {
          this.lastNotifKey = nKey;
          gsap.fromTo(this.feedbackBadgeEl, { x: 16, opacity: 0 }, { x: 0, opacity: 1, duration: 0.22, ease: 'power2.out' });
        }
      } else {
        this.feedbackBadgeEl.style.display = 'none';
        this.lastNotifKey = '';
      }
    }

    if (this.explainCardEl) {
      if (snap.explanationText) {
        this.explainCardEl.style.display = 'block';
        this.explainCardEl.textContent = snap.explanationText;
      } else {
        this.explainCardEl.style.display = 'none';
      }
    }

    if (this.rewardFloatEl) {
      if (snap.rewardPopup) {
        if (snap.rewardPopup.id !== this.lastRewardId) {
          this.lastRewardId = snap.rewardPopup.id;
          gsap.fromTo(this.rewardFloatEl, { x: 14, opacity: 0 }, { x: 0, opacity: 1, duration: 0.2, ease: 'power2.out' });
        }
        this.rewardFloatEl.style.display = 'block';
        this.rewardFloatEl.textContent = snap.rewardPopup.text;
      } else {
        this.rewardFloatEl.style.display = 'none';
      }
    }
  }

  public renderPause(progress: PlayerProgressState, settings: MathSettings): void {
    this.clearHudRefs();
    this.root.style.pointerEvents = 'auto';
    if (this.showSettingsModal) {
      this.renderSettingsOverlay(progress, settings, () => {
        this.showSettingsModal = false;
        this.renderPause(progress, settings);
      });
      return;
    }
    if (this.showInstructionsModal) {
      this.root.innerHTML = renderInstructionsModalHtml(MATHBOT_INSTRUCTIONS, {
        accentHex: '#6E3218',
        secondaryHex: '#A75A32',
        radiusPx: 20,
      });
      this.root.querySelector('[data-inst-close]')?.addEventListener('click', () => {
        this.showInstructionsModal = false;
        this.renderPause(progress, settings);
      });
      return;
    }
    if (this.confirmAction) {
      const isRestart = this.confirmAction === 'restart';
      this.root.innerHTML = renderConfirmModalHtml({
        title: isRestart ? 'Restart Game?' : 'Exit to World Map?',
        message: 'Your current progress in this round will be lost.',
        confirmLabel: isRestart ? 'Restart' : 'Exit Game',
        danger: !isRestart,
        accentHex: '#6E3218',
      });
      this.root.querySelector('[data-confirm-cancel]')?.addEventListener('click', () => {
        this.confirmAction = null;
        this.renderPause(progress, settings);
      });
      this.root.querySelector('[data-confirm-ok]')?.addEventListener('click', () => {
        const act = this.confirmAction;
        this.confirmAction = null;
        if (act === 'restart') this.cb.onRestart();
        else this.cb.onOpenHub();
      });
      return;
    }

    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="Game Paused">
        <div class="pg-modal" style="max-width:380px;text-align:center;--pg-accent:#6E3218;--pg-accent-dark:#51230F;display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.16em;color:#A75A32;text-transform:uppercase;">MathBot Rush 3D</div>
          <h2 style="margin:0;font-size:24px;font-weight:900;color:#F5F2EF;">Game Paused</h2>
          <p style="margin:0 0 6px;font-size:12px;color:#A49B93;">Countdown &amp; runner physics are paused.</p>
          <button type="button" data-act="resume" class="pg-btn pg-btn-primary">Resume Game</button>
          <button type="button" data-act="restart" class="pg-btn pg-btn-secondary">Restart Game</button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" data-act="settings" class="pg-btn pg-btn-secondary" style="font-size:12px;">Settings</button>
            <button type="button" data-act="help" class="pg-btn pg-btn-secondary" style="font-size:12px;">How to Play</button>
          </div>
          <button type="button" data-act="hub" class="pg-btn pg-btn-danger" style="background:#321509;border-color:#6E3218;color:#F5F2EF;">Exit to Menu</button>
        </div>
      </div>
    `;
    const pauseModal = this.root.querySelector('.pg-modal');
    if (pauseModal) {
      gsap.fromTo(pauseModal, { opacity: 0, scale: 0.92, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.22, ease: 'power3.out' });
    }
    this.root.querySelector('[data-act="resume"]')?.addEventListener('click', () => this.cb.onResume());
    this.root.querySelector('[data-act="restart"]')?.addEventListener('click', () => {
      this.confirmAction = 'restart';
      this.renderPause(progress, settings);
    });
    this.root.querySelector('[data-act="settings"]')?.addEventListener('click', () => {
      this.showSettingsModal = true;
      this.renderPause(progress, settings);
    });
    this.root.querySelector('[data-act="help"]')?.addEventListener('click', () => {
      this.showInstructionsModal = true;
      this.renderPause(progress, settings);
    });
    this.root.querySelector('[data-act="hub"]')?.addEventListener('click', () => {
      this.confirmAction = 'exit';
      this.renderPause(progress, settings);
    });
  }

  public renderResults(summary: RunSummary): void {
    this.clearHudRefs();
    this.root.style.pointerEvents = 'auto';
    const hasNext = summary.mode === 'adventure' && summary.won && summary.level.id < MATH_LEVELS.length;
    const accent = '#A75A32';
    const starsHtml = [1, 2, 3]
      .map(
        (n, idx) =>
          `<span class="pg-star-reveal" style="animation-delay:${idx * 120}ms;">${renderStarSvg(
            summary.starsEarned >= n,
            34
          )}</span>`
      )
      .join('');

    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="Level Results">
        <div class="pg-modal ${summary.won ? '' : 'pg-fail-enter'}" style="max-width:500px;text-align:center;--pg-accent:#6E3218;--pg-accent-dark:#51230F;display:flex;flex-direction:column;gap:14px;">
          <div>
            <div class="${summary.won ? 'pg-trophy-float' : ''}" style="margin-bottom:4px;">
              ${summary.won ? renderTrophySvg(accent, 58) : renderFailShieldSvg(54)}
            </div>
            <div style="font-size:11px;font-weight:800;letter-spacing:0.16em;color:#A75A32;text-transform:uppercase;">
              ${summary.won ? `WORLD ${summary.world.id} &bull; STAGE CLEARED` : 'RUN COMPLETE'}
            </div>
            <h2 style="font-size:25px;font-weight:900;margin:3px 0 2px;color:#F5F2EF;">${summary.level.title}</h2>
            <p style="margin:0;font-size:12px;color:#A49B93;">
              ${summary.reason ?? (summary.won ? 'High-speed run completed!' : 'Hit the target score to advance.')}
            </p>
            ${
              summary.nextLevelUnlocked
                ? `<div style="display:inline-block;margin-top:6px;padding:4px 12px;border-radius:999px;background:rgba(110,50,24,0.28);border:1px solid #A75A32;color:#F5F2EF;font-size:11px;font-weight:800;">Level ${summary.nextLevelUnlocked} Unlocked!</div>`
                : ''
            }
          </div>

          ${summary.won ? `<div style="display:flex;justify-content:center;gap:10px;">${starsHtml}</div>` : ''}

          <div class="pg-stat-grid">
            <div class="pg-stat-box">
              <div class="pg-stat-label">Final Score</div>
              <div data-res-score="1" class="pg-stat-val" style="color:#A75A32;">0</div>
            </div>
            <div class="pg-stat-box">
              <div class="pg-stat-label">Accuracy</div>
              <div class="pg-stat-val" style="color:#F5F2EF;">${summary.accuracyPct}%</div>
            </div>
            <div class="pg-stat-box">
              <div class="pg-stat-label">Best Combo</div>
              <div class="pg-stat-val" style="color:#A75A32;">${summary.bestCombo}x</div>
            </div>
            <div class="pg-stat-box">
              <div class="pg-stat-label">Correct / Wrong</div>
              <div class="pg-stat-val" style="font-size:15px;">
                <span style="color:#F5F2EF;">${summary.correctCount}&#10003;</span>
                <span style="color:#A49B93;margin:0 3px;">/</span>
                <span style="color:#A75A32;">${summary.wrongCount + summary.unansweredCount}&#10005;</span>
              </div>
            </div>
            <div class="pg-stat-box">
              <div class="pg-stat-label">Time Taken</div>
              <div class="pg-stat-val" style="color:#F5F2EF;">${summary.elapsedSec}s</div>
            </div>
            <div class="pg-stat-box">
              <div class="pg-stat-label">Rewards</div>
              <div class="pg-stat-val" style="font-size:13px;color:#A75A32;">+${summary.coinsCollected + summary.bonusCoins}C &bull; +${summary.xpEarned}XP</div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding-top:2px;">
            ${
              hasNext
                ? `<button type="button" data-res="next" class="pg-btn pg-btn-primary" style="flex:1;min-width:150px;">Next Level &rarr;</button>`
                : ''
            }
            <button type="button" data-res="replay" class="pg-btn ${hasNext ? 'pg-btn-secondary' : 'pg-btn-primary'}" style="flex:1;min-width:120px;">Play Again</button>
            <button type="button" data-res="hub" class="pg-btn pg-btn-ghost" style="flex:1;min-width:120px;">World Map</button>
          </div>
        </div>
      </div>
    `;

    this.cancelScoreAnim = animateNumberCountUp(this.root.querySelector('[data-res-score]'), summary.score, 540);

    this.root.querySelector('[data-res="next"]')?.addEventListener('click', () => {
      this.cb.onStartLevel(summary.level.id + 1, 'adventure');
    });
    this.root.querySelector('[data-res="replay"]')?.addEventListener('click', () => this.cb.onRestart());
    this.root.querySelector('[data-res="hub"]')?.addEventListener('click', () => this.cb.onOpenHub());
  }

  public dispose(): void {
    this.clearHudRefs();
    this.styleEl.remove();
    this.root.remove();
  }
}
