import {
  injectGameUiKitStyles,
  renderConfirmModalHtml,
  renderFailShieldSvg,
  renderInstructionsModalHtml,
  renderStarSvg,
  renderTrophySvg,
  type GameInstructionSpec,
  type TouchInputState,
} from '@playgrid/game-sdk';
import {
  CAR_MODELS,
  CAR_SKINS,
  ENVIRONMENT_THEMES,
  RACE_LEVELS,
  computeVehicleStats,
} from '../levels/levelConfig.js';
import type { RaceCompletionSummary } from '../progression/ProgressionManager.js';
import type {
  CameraMode,
  CarModelId,
  GameModeId,
  PlayerProgressState,
  RaceLevel,
  TrackWaypoint,
  UpgradeState,
} from '../types.js';

export type UIScreenState = 'menu' | 'levels' | 'garage' | 'settings' | 'racing' | 'paused' | 'results';

export interface GraphicsSettingsState {
  quality: 'low' | 'medium' | 'high';
  shadowsEnabled: boolean;
  bloomEnabled: boolean;
}

export interface HudRenderData {
  levelName: string;
  mode: GameModeId;
  levelWaypoints?: TrackWaypoint[];
  playerWorld?: { x: number; z: number };
  opponentWorlds?: Array<{ x: number; z: number }>;
  countdownText?: string;
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  elapsedMs: number;
  bestLapMs?: number;
  speedKmh: number;
  gear: number;
  rpm: number;
  isDrifting: boolean;
  driftAngleDeg: number;
  totalDriftScore: number;
  checkpoint: number;
  totalCheckpoints: number;
  collisions: number;
  objectiveSummary: string;
  isOffTrack: boolean;
  surface?: string;
  integrity?: number;
  hazardWarning?: string;
  raceAlert?: string;
  cameraMode: CameraMode;
  muted: boolean;
}

export interface RacingUICallbacks {
  onStartRace(level: RaceLevel, mode: GameModeId): void;
  onContinueCareer(): void;
  onSelectScreen(screen: UIScreenState): void;
  onSelectCar(carId: CarModelId): void;
  onSelectSkin(skinId: string): void;
  onSetUpgrade(category: keyof UpgradeState, tier: number): void;
  onShowroomCameraPreset(preset: 'quarter' | 'side' | 'rear'): void;
  onCycleCamera(): void;
  onRecoverVehicle(): void;
  onTogglePause(): void;
  onToggleMuteQuick?(): void;
  onRestartRace(): void;
  onCancelAutoAdvance?(): void;
  onQuitToMenu(): void;
  onSetAudio(muted: boolean, master: number, engine: number, sfx: number): void;
  onGetAudioState?(): { muted: boolean; masterVolume: number; engineVolume: number; sfxVolume: number };
  onSetGraphics?(patch: GraphicsSettingsState): void;
  onGetGraphicsState?(): GraphicsSettingsState;
  onTouchInput(patch: Partial<TouchInputState>): void;
  onUserInteraction(): void;
}

const RACING_INSTRUCTIONS: GameInstructionSpec = {
  gameTitle: 'Apex Circuit 3D',
  subtitle: 'Championship 3D Circuit Racer',
  objective:
    'Race rival drivers across 5 championship circuits, pass every sequential checkpoint gate cleanly, and finish on the podium.',
  controls: [
    { action: 'Accelerate / Brake', keys: ['W / ↑', 'S / ↓'] },
    { action: 'Steer', keys: ['A / D', '← / →'] },
    { action: 'Handbrake Drift', keys: ['Space'] },
    { action: 'Cycle Camera', keys: ['C'] },
    { action: 'Recover to Track', keys: ['R'] },
    { action: 'Pause Race', keys: ['Esc'] },
  ],
  howToPlay: [
    'Stay on asphalt for maximum tire traction and aero downforce; gravel and grass slow you down.',
    'Tap or hold Space on corner entry to initiate controlled rear-wheel drifts and earn drift points.',
    'Pass through every sequential checkpoint gate to validate each lap and trigger sector timing.',
  ],
  scoringRules: [
    'Career finishes award up to 3 stars and XP based on placement, best lap time, and clean driving.',
    'XP unlocks faster GT/Hypercar classes, metallic paints, and T1–T3 engine/suspension/brake upgrades.',
  ],
  specialMechanics: [
    'Real-time chassis weight transfer, aerodynamic grip, chassis integrity, and 3 racing cameras.',
    'Interactive 3D Garage showroom with direct pointer-drag inspection.',
  ],
};

const STYLE_ID = 'apex-circuit-ui-styles-v4';
const TACH_ARC_LEN = 188.5; // SVG arc circumference ~ 270deg at r=40

function formatRaceTime(ms?: number): string {
  if (!ms || ms <= 0) return '--:--.--';
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function formatOrdinal(pos: number): string {
  if (pos === 1) return '1st';
  if (pos === 2) return '2nd';
  if (pos === 3) return '3rd';
  return `${pos}th`;
}

interface MiniMapProjection {
  pathD: string;
  toSvg: (wx: number, wz: number) => { x: number; y: number };
}

function buildTrackSvgProjection(waypoints: TrackWaypoint[], w = 130, h = 76, pad = 9): MiniMapProjection {
  if (waypoints.length === 0) {
    return { pathD: '', toSvg: () => ({ x: w / 2, y: h / 2 }) };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of waypoints) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  const scale = Math.min(innerW / spanX, innerH / spanZ);
  const offsetX = (w - spanX * scale) * 0.5;
  const offsetY = (h - spanZ * scale) * 0.5;

  const toSvg = (wx: number, wz: number) => ({
    x: offsetX + (wx - minX) * scale,
    y: h - (offsetY + (wz - minZ) * scale),
  });

  const pathD =
    waypoints
      .map((p, idx) => {
        const pt = toSvg(p.x, p.z);
        return `${idx === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  return { pathD, toSvg };
}

function injectStyles(): void {
  if (typeof document === 'undefined') return;
  const prev = document.getElementById(STYLE_ID);
  if (prev) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .apex-overlay { position: absolute; inset: 0; pointer-events: none; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; color: #F5F2EF; z-index: 10; display: flex; flex-direction: column; overflow: hidden; }
    .apex-pe-auto { pointer-events: auto; }
    .apex-panel { background: rgba(16, 15, 13, 0.88); backdrop-filter: blur(12px); border: 1px solid #29221D; border-radius: 16px; box-shadow: 0 24px 48px -18px rgba(0,0,0,0.92), inset 0 1px 0 rgba(255,255,255,0.04); }
    .apex-btn { pointer-events: auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 9px 14px; border-radius: 11px; font-weight: 800; font-size: 12.5px; letter-spacing: 0.04em; border: 1px solid #29221D; background: #141210; color: #F5F2EF; cursor: pointer; transition: all 0.16s ease; }
    .apex-btn:hover:not(:disabled) { border-color: #A75A32; background: #26160E; transform: translateY(-1px); }
    .apex-btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .apex-btn-primary { background: linear-gradient(180deg, #8B4525 0%, #6E3218 100%); border-color: #A75A32; color: #F5F2EF; box-shadow: 0 3px 0 #321509, 0 10px 22px -8px rgba(110,50,24,0.75); }
    .apex-btn-primary:hover:not(:disabled) { background: linear-gradient(180deg, #A75A32 0%, #8B4525 100%); border-color: #C87B51; }
    .apex-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 8px; background: rgba(110,50,24,0.22); border: 1px solid rgba(167,90,50,0.45); color: #E2B396; font-size: 10.5px; font-weight: 800; letter-spacing: 0.09em; text-transform: uppercase; }
    .apex-menu-wrap { display: flex; flex-direction: column; justify-content: space-between; height: 100%; padding: 18px; }
    .apex-menu-rail { width: 100%; max-width: 344px; padding: 20px; display: flex; flex-direction: column; gap: 10px; }
    .apex-grid-scroll { flex: 1; overflow-y: auto; padding: 18px; display: flex; flex-direction: column; gap: 14px; }
    .apex-levels-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(232px, 1fr)); gap: 12px; }
    .apex-level-card { padding: 14px; border-radius: 14px; background: #141210; border: 1px solid #29221D; display: flex; flex-direction: column; gap: 10px; transition: border-color 0.16s ease; }
    .apex-level-card.unlocked:hover { border-color: #A75A32; }
    .apex-hud-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 14px 18px; flex-wrap: wrap; }
    .apex-hud-box { background: rgba(16,15,13,0.82); border: 1px solid rgba(167,90,50,0.26); border-radius: 13px; padding: 8px 14px; backdrop-filter: blur(8px); box-shadow: 0 10px 24px -10px rgba(0,0,0,0.75); }
    .apex-hud-bottom { margin-top: auto; padding: 14px 18px; display: flex; flex-direction: column; gap: 10px; }
    .apex-tach-panel { position: relative; width: 148px; height: 122px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(16,15,13,0.86); border: 1px solid rgba(167,90,50,0.34); border-radius: 16px; backdrop-filter: blur(10px); box-shadow: 0 16px 32px -12px rgba(0,0,0,0.85); }
    .apex-touch-row { display: none; align-items: flex-end; justify-content: space-between; gap: 10px; }
    @media (max-width: 820px), (pointer: coarse) {
      .apex-touch-row { display: flex; }
      .apex-menu-rail { max-width: 100%; }
      .apex-tach-panel { width: 126px; height: 106px; }
    }
    .apex-touch-pad { pointer-events: auto; width: 52px; height: 50px; border-radius: 12px; background: rgba(16,15,13,0.88); border: 1px solid #29221D; color: #F5F2EF; font-weight: 800; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; user-select: none; touch-action: none; }
    .apex-touch-pad.gas { background: linear-gradient(180deg, #8B4525 0%, #6E3218 100%); border-color: #A75A32; width: 66px; }
  `;
  document.head.appendChild(style);
}

export class RacingUI {
  private root: HTMLDivElement;
  private screen: UIScreenState = 'menu';
  private callbacks: RacingUICallbacks;
  private pauseSubModal: null | 'settings' | 'instructions' | 'confirm_restart' | 'confirm_exit' = null;
  private mapProjection: MiniMapProjection | null = null;

  private hudPosEl: HTMLElement | null = null;
  private hudLapEl: HTMLElement | null = null;
  private hudTimeEl: HTMLElement | null = null;
  private hudBestEl: HTMLElement | null = null;
  private hudSpeedEl: HTMLElement | null = null;
  private hudGearEl: HTMLElement | null = null;
  private hudRpmArcEl: SVGPathElement | null = null;
  private hudDriftEl: HTMLElement | null = null;
  private hudObjectiveEl: HTMLElement | null = null;
  private hudCheckpointEl: HTMLElement | null = null;
  private hudCountdownEl: HTMLElement | null = null;
  private hudCamBtn: HTMLElement | null = null;
  private hudMuteBtn: HTMLElement | null = null;
  private hudWarningEl: HTMLElement | null = null;
  private hudAlertEl: HTMLElement | null = null;
  private hudIntegrityEl: HTMLElement | null = null;
  private hudMapPlayerEl: SVGCircleElement | null = null;
  private hudMapOppsEl: SVGGElement | null = null;
  private nextCountdownEl: HTMLElement | null = null;

  constructor(container: HTMLElement, callbacks: RacingUICallbacks) {
    injectStyles();
    injectGameUiKitStyles();
    this.callbacks = callbacks;
    if (getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }
    this.root = document.createElement('div');
    this.root.className = 'apex-overlay';
    container.appendChild(this.root);
  }

  public getScreen(): UIScreenState {
    return this.screen;
  }

  public renderMenu(progress: PlayerProgressState): void {
    this.screen = 'menu';
    this.clearHudRefs();
    const carSpec = CAR_MODELS.find((c) => c.id === progress.selectedCarId) ?? CAR_MODELS[0];

    this.root.innerHTML = `
      <div class="apex-menu-wrap">
        <div class="apex-panel apex-menu-rail apex-pe-auto">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="apex-pill">CHAMPIONSHIP 3D</span>
            <span style="font-size:11px;font-weight:800;color:#D8936C;">LVL ${progress.playerLevel} &middot; ${progress.xp} XP</span>
          </div>
          <div>
            <h2 style="margin:4px 0 2px;font-size:24px;font-weight:900;letter-spacing:-0.02em;color:#F5F2EF;">APEX <span style="color:#A75A32;">CIRCUIT 3D</span></h2>
            <p style="margin:0;font-size:12px;color:#A49B93;line-height:1.4;">Active Garage Car: <strong style="color:#F5F2EF;">${carSpec.name}</strong></p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
            <button type="button" data-action="continue" class="apex-btn apex-btn-primary">Continue Career</button>
            <button type="button" data-action="levels" class="apex-btn">Select Circuit (Stages 1–5)</button>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" data-action="quick" class="apex-btn">Quick Race</button>
              <button type="button" data-action="timetrial" class="apex-btn">Time Trial</button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" data-action="drift" class="apex-btn">Drift Challenge</button>
              <button type="button" data-action="garage" class="apex-btn">3D Garage</button>
            </div>
            <button type="button" data-action="settings" class="apex-btn">Audio, Graphics &amp; Controls</button>
          </div>
        </div>
      </div>
    `;

    this.bindClick('[data-action="continue"]', () => this.callbacks.onContinueCareer());
    this.bindClick('[data-action="levels"]', () => this.callbacks.onSelectScreen('levels'));
    this.bindClick('[data-action="quick"]', () => this.callbacks.onStartRace(RACE_LEVELS[0], 'quick_race'));
    this.bindClick('[data-action="timetrial"]', () => this.callbacks.onStartRace(RACE_LEVELS[0], 'time_trial'));
    this.bindClick('[data-action="drift"]', () => this.callbacks.onStartRace(RACE_LEVELS[2], 'drift'));
    this.bindClick('[data-action="garage"]', () => this.callbacks.onSelectScreen('garage'));
    this.bindClick('[data-action="settings"]', () => this.callbacks.onSelectScreen('settings'));
  }

  public renderLevelSelect(progress: PlayerProgressState, isUnlocked: (id: string) => boolean): void {
    this.screen = 'levels';
    this.clearHudRefs();

    const cardsHtml = RACE_LEVELS.map((lvl) => {
      const unlocked = isUnlocked(lvl.id);
      const rec = progress.levels[lvl.id];
      const stars = rec?.stars ?? 0;
      const envName = ENVIRONMENT_THEMES[lvl.environment].name;
      const proj = buildTrackSvgProjection(lvl.waypoints, 130, 76, 9);
      const starStr = [1, 2, 3]
        .map((n) => `<span style="color:${n <= stars ? '#C87B51' : '#29221D'};font-size:15px;">★</span>`)
        .join('');

      return `
        <div class="apex-level-card ${unlocked ? 'unlocked' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="apex-pill">STAGE 0${lvl.order} &middot; ${lvl.difficulty.toUpperCase()}</span>
            <div>${starStr}</div>
          </div>
          <svg viewBox="0 0 130 76" style="width:100%;height:72px;background:#08090B;border-radius:10px;border:1px solid #29221D;">
            <path d="${proj.pathD}" fill="none" stroke="${unlocked ? '#6E3218' : '#29221D'}" stroke-width="5" stroke-linejoin="round" />
            <path d="${proj.pathD}" fill="none" stroke="${unlocked ? '#D8936C' : '#574E47'}" stroke-width="1.6" stroke-linejoin="round" />
          </svg>
          <div>
            <div style="font-size:15px;font-weight:900;color:#F5F2EF;">${lvl.name}</div>
            <div style="font-size:11px;color:#C87B51;font-weight:700;margin-top:2px;">${envName} &middot; ${lvl.laps} Laps</div>
            <div style="font-size:11px;color:#A49B93;margin-top:4px;line-height:1.35;">${lvl.subtitle}</div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#A49B93;border-top:1px solid #29221D;padding-top:8px;">
            <span>Best: <strong style="color:#F5F2EF;">${formatRaceTime(rec?.bestTimeMs)}</strong></span>
            <span>Reward: <strong style="color:#C87B51;">+${lvl.rewards.xp} XP</strong></span>
          </div>
          ${
            unlocked
              ? `<button type="button" data-play-level="${lvl.id}" class="apex-btn apex-btn-primary" style="width:100%;">Start Stage</button>`
              : `<button type="button" disabled class="apex-btn" style="width:100%;">Locked &middot; Complete Stage 0${lvl.order - 1}</button>`
          }
        </div>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="apex-grid-scroll apex-pe-auto" style="background:rgba(8,9,11,0.92);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="apex-pill">CAREER CHAMPIONSHIP</span>
            <h2 style="margin:6px 0 0;font-size:22px;font-weight:900;color:#F5F2EF;">Select Circuit Stage</h2>
          </div>
          <button type="button" data-action="back" class="apex-btn">&larr; Back to Menu</button>
        </div>
        <div class="apex-levels-grid">${cardsHtml}</div>
      </div>
    `;

    this.bindClick('[data-action="back"]', () => this.callbacks.onSelectScreen('menu'));
    this.root.querySelectorAll<HTMLButtonElement>('[data-play-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUserInteraction();
        const lvl = RACE_LEVELS.find((l) => l.id === btn.dataset.playLevel);
        if (lvl) this.callbacks.onStartRace(lvl, lvl.order === 3 ? 'drift' : 'career');
      });
    });
  }

  public renderGarage(progress: PlayerProgressState, maxTier: number): void {
    this.screen = 'garage';
    this.clearHudRefs();
    const stats = computeVehicleStats(progress.upgrades, progress.selectedCarId);

    const carsHtml = CAR_MODELS.map((car) => {
      const unlocked = progress.unlockedCarIds.includes(car.id);
      const selected = progress.selectedCarId === car.id;
      return `
        <button type="button" data-car="${car.id}" ${unlocked ? '' : 'disabled'}
          class="apex-btn" style="justify-content:space-between;width:100%;padding:8px 12px;${
            selected ? 'border-color:#A75A32;background:rgba(110,50,24,0.34);' : ''
          }">
          <span style="text-align:left;">
            <span style="display:block;font-size:12px;font-weight:900;">${car.name}</span>
          </span>
          <span style="font-size:10px;color:${unlocked ? '#D8936C' : '#6A615A'};">
            ${selected ? 'DRIVING' : unlocked ? 'SELECT' : `${car.unlockXp} XP`}
          </span>
        </button>
      `;
    }).join('');

    const skinsHtml = CAR_SKINS.map((skin) => {
      const unlocked = progress.unlockedSkinIds.includes(skin.id);
      const selected = progress.selectedSkinId === skin.id;
      return `
        <button type="button" data-skin="${skin.id}" ${unlocked ? '' : 'disabled'}
          class="apex-btn" style="justify-content:space-between;width:100%;padding:7px 12px;${
            selected ? 'border-color:#A75A32;background:rgba(110,50,24,0.32);' : ''
          }">
          <span style="display:inline-flex;align-items:center;gap:8px;">
            <span style="width:15px;height:15px;border-radius:5px;background:${skin.bodyHex};border:1px solid ${skin.accentHex};"></span>
            <span style="font-size:12px;">${skin.name}</span>
          </span>
          <span style="font-size:10px;color:${unlocked ? '#D8936C' : '#6A615A'};">
            ${selected ? 'ACTIVE' : unlocked ? 'EQUIP' : `${skin.unlockXp} XP`}
          </span>
        </button>
      `;
    }).join('');

    const upgradeKeys: Array<{ key: keyof UpgradeState; label: string }> = [
      { key: 'engine', label: 'Twin-Turbo Engine' },
      { key: 'handling', label: 'Suspension & Grip' },
      { key: 'brakes', label: 'Ceramic Brakes' },
    ];

    const upgradesHtml = upgradeKeys
      .map((u) => {
        const curr = progress.upgrades[u.key];
        const tierBtns = [0, 1, 2, 3]
          .map((t) => {
            const avail = t <= maxTier;
            const active = t === curr;
            return `<button type="button" data-upg-key="${u.key}" data-upg-tier="${t}" ${
              avail ? '' : 'disabled'
            } class="apex-btn" style="padding:4px 8px;font-size:11px;${
              active ? 'background:#6E3218;border-color:#A75A32;' : ''
            }">T${t}</button>`;
          })
          .join('');
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:12px;font-weight:700;color:#F5F2EF;">${u.label}</span>
            <div style="display:flex;gap:4px;">${tierBtns}</div>
          </div>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="apex-menu-wrap" style="flex-direction:row;flex-wrap:wrap;align-items:stretch;justify-content:space-between;gap:14px;overflow-y:auto;">
        <div style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
          <div class="apex-panel apex-pe-auto" style="padding:10px 14px;display:inline-flex;align-items:center;gap:12px;">
            <button type="button" data-action="back" class="apex-btn">&larr; Menu</button>
            <span class="apex-pill">3D SHOWROOM &middot; DRAG CAR TO ROTATE</span>
          </div>
          <div class="apex-panel apex-pe-auto" style="padding:8px;display:inline-flex;gap:6px;align-self:flex-start;">
            <button type="button" data-cam="quarter" class="apex-btn">3/4 Hero</button>
            <button type="button" data-cam="side" class="apex-btn">Side Profile</button>
            <button type="button" data-cam="rear" class="apex-btn">Rear Wing</button>
          </div>
        </div>

        <div class="apex-panel apex-pe-auto" style="width:100%;max-width:345px;padding:16px;display:flex;flex-direction:column;gap:11px;max-height:100%;overflow-y:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h3 style="margin:0;font-size:18px;font-weight:900;color:#F5F2EF;">Vehicle Garage</h3>
            <span style="font-size:11px;color:#C87B51;font-weight:800;">Lvl ${progress.playerLevel} (Max T${maxTier})</span>
          </div>

          <div style="background:#08090B;border:1px solid #29221D;border-radius:12px;padding:9px;font-size:11px;display:grid;grid-template-columns:1fr 1fr;gap:5px;">
            <div>Top Speed: <strong style="color:#C87B51;">${Math.round(stats.maxForwardSpeed * 3.6)} KM/H</strong></div>
            <div>Accel: <strong style="color:#C87B51;">${stats.acceleration.toFixed(1)}</strong></div>
            <div>Braking: <strong style="color:#C87B51;">${stats.brakingForce.toFixed(1)}</strong></div>
            <div>Grip: <strong style="color:#C87B51;">${stats.tireGrip.toFixed(1)}</strong></div>
          </div>

          <div style="display:flex;flex-direction:column;gap:5px;">
            <span style="font-size:10px;font-weight:800;color:#A49B93;text-transform:uppercase;">Select Sports Car</span>
            ${carsHtml}
          </div>

          <div style="display:flex;flex-direction:column;gap:5px;">
            <span style="font-size:10px;font-weight:800;color:#A49B93;text-transform:uppercase;">Metallic Finish</span>
            ${skinsHtml}
          </div>

          <div style="display:flex;flex-direction:column;gap:7px;border-top:1px solid #29221D;padding-top:8px;">
            <span style="font-size:10px;font-weight:800;color:#A49B93;text-transform:uppercase;">Performance Tuning</span>
            ${upgradesHtml}
          </div>
        </div>
      </div>
    `;

    this.bindClick('[data-action="back"]', () => this.callbacks.onSelectScreen('menu'));
    this.root.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUserInteraction();
        this.callbacks.onShowroomCameraPreset(btn.dataset.cam as 'quarter' | 'side' | 'rear');
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-car]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUserInteraction();
        if (btn.dataset.car) this.callbacks.onSelectCar(btn.dataset.car as CarModelId);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUserInteraction();
        if (btn.dataset.skin) this.callbacks.onSelectSkin(btn.dataset.skin);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-upg-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUserInteraction();
        const k = btn.dataset.upgKey as keyof UpgradeState;
        const t = Number(btn.dataset.upgTier);
        this.callbacks.onSetUpgrade(k, t);
      });
    });
  }

  public renderSettings(
    audioState: { muted: boolean; masterVolume: number; engineVolume: number; sfxVolume: number },
    onCloseOverride?: () => void
  ): void {
    if (!onCloseOverride) this.screen = 'settings';
    this.clearHudRefs();
    const gfx = this.callbacks.onGetGraphicsState?.() ?? {
      quality: 'high' as const,
      shadowsEnabled: true,
      bloomEnabled: true,
    };

    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="Audio and Graphics Settings">
        <div class="pg-modal" style="max-width:480px;background:#100F0D;--pg-accent:#A75A32;--pg-accent-dark:#6E3218;border-color:rgba(167,90,50,0.45);display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:10px;font-weight:800;letter-spacing:0.14em;color:#C87B51;text-transform:uppercase;">Apex Circuit 3D</div>
              <h2 style="margin:2px 0 0;font-size:20px;font-weight:900;color:#F5F2EF;">Audio &amp; Graphics</h2>
            </div>
            <button type="button" data-action="back" class="apex-btn">Close</button>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;padding:12px;background:#141210;border:1px solid #29221D;border-radius:12px;">
            <div style="font-size:10px;font-weight:800;color:#C87B51;letter-spacing:0.1em;text-transform:uppercase;">Audio Mixer</div>
            <label style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;color:#F5F2EF;">
              <span>Mute All Audio</span>
              <input id="apex-set-mute" type="checkbox" ${audioState.muted ? 'checked' : ''} style="width:18px;height:18px;accent-color:#6E3218;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#A49B93;">
              <span>Master Volume (<span id="apex-lbl-master" style="color:#F5F2EF;">${Math.round(audioState.masterVolume * 100)}</span>%)</span>
              <input id="apex-set-master" type="range" min="0" max="100" value="${Math.round(audioState.masterVolume * 100)}" style="accent-color:#A75A32;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#A49B93;">
              <span>Engine Exhaust (<span id="apex-lbl-engine" style="color:#F5F2EF;">${Math.round(audioState.engineVolume * 100)}</span>%)</span>
              <input id="apex-set-engine" type="range" min="0" max="100" value="${Math.round(audioState.engineVolume * 100)}" style="accent-color:#A75A32;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#A49B93;">
              <span>Tires &amp; Surface SFX (<span id="apex-lbl-sfx" style="color:#F5F2EF;">${Math.round(audioState.sfxVolume * 100)}</span>%)</span>
              <input id="apex-set-sfx" type="range" min="0" max="100" value="${Math.round(audioState.sfxVolume * 100)}" style="accent-color:#A75A32;" />
            </label>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;padding:12px;background:#141210;border:1px solid #29221D;border-radius:12px;">
            <div style="font-size:10px;font-weight:800;color:#C87B51;letter-spacing:0.1em;text-transform:uppercase;">Rendering &amp; Post-Processing</div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:#F5F2EF;">
              <span>Render Quality</span>
              <div style="display:flex;gap:4px;">
                ${(['low', 'medium', 'high'] as const)
                  .map(
                    (q) =>
                      `<button type="button" data-gfx-q="${q}" class="apex-btn" style="padding:4px 10px;font-size:11px;text-transform:uppercase;${
                        gfx.quality === q ? 'background:#6E3218;border-color:#A75A32;' : ''
                      }">${q}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <label style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:#F5F2EF;">
              <span>Cascaded Dynamic Shadows</span>
              <input id="apex-set-shadows" type="checkbox" ${gfx.shadowsEnabled ? 'checked' : ''} style="width:17px;height:17px;accent-color:#6E3218;" />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:#F5F2EF;">
              <span>ACES Filmic Bloom &amp; FXAA</span>
              <input id="apex-set-bloom" type="checkbox" ${gfx.bloomEnabled ? 'checked' : ''} style="width:17px;height:17px;accent-color:#6E3218;" />
            </label>
          </div>

          <div style="display:flex;justify-content:space-between;gap:10px;padding-top:4px;">
            <button type="button" id="apex-reset-set" class="apex-btn">Reset Defaults</button>
            <button type="button" data-action="back" class="apex-btn apex-btn-primary">Done</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-action="back"]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onUserInteraction();
        if (onCloseOverride) onCloseOverride();
        else this.callbacks.onSelectScreen('menu');
      });
    });

    const syncAudio = () => {
      const m = (this.root.querySelector('#apex-set-mute') as HTMLInputElement)?.checked ?? false;
      const master = Number((this.root.querySelector('#apex-set-master') as HTMLInputElement)?.value ?? 75) / 100;
      const engine = Number((this.root.querySelector('#apex-set-engine') as HTMLInputElement)?.value ?? 65) / 100;
      const sfx = Number((this.root.querySelector('#apex-set-sfx') as HTMLInputElement)?.value ?? 85) / 100;
      const lm = this.root.querySelector('#apex-lbl-master');
      const le = this.root.querySelector('#apex-lbl-engine');
      const ls = this.root.querySelector('#apex-lbl-sfx');
      if (lm) lm.textContent = String(Math.round(master * 100));
      if (le) le.textContent = String(Math.round(engine * 100));
      if (ls) ls.textContent = String(Math.round(sfx * 100));
      this.callbacks.onSetAudio(m, master, engine, sfx);
    };
    ['#apex-set-mute', '#apex-set-master', '#apex-set-engine', '#apex-set-sfx'].forEach((sel) => {
      this.root.querySelector(sel)?.addEventListener('input', syncAudio);
      this.root.querySelector(sel)?.addEventListener('change', syncAudio);
    });

    let currGfx = { ...gfx };
    const pushGfx = () => {
      this.callbacks.onSetGraphics?.(currGfx);
    };
    this.root.querySelectorAll<HTMLButtonElement>('[data-gfx-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currGfx = { ...currGfx, quality: btn.dataset.gfxQ as GraphicsSettingsState['quality'] };
        pushGfx();
        const curAudio = this.callbacks.onGetAudioState?.() ?? audioState;
        this.renderSettings(curAudio, onCloseOverride);
      });
    });
    this.root.querySelector('#apex-set-shadows')?.addEventListener('change', (e) => {
      currGfx = { ...currGfx, shadowsEnabled: (e.target as HTMLInputElement).checked };
      pushGfx();
    });
    this.root.querySelector('#apex-set-bloom')?.addEventListener('change', (e) => {
      currGfx = { ...currGfx, bloomEnabled: (e.target as HTMLInputElement).checked };
      pushGfx();
    });

    this.root.querySelector('#apex-reset-set')?.addEventListener('click', () => {
      this.callbacks.onSetAudio(false, 0.75, 0.65, 0.85);
      this.callbacks.onSetGraphics?.({ quality: 'high', shadowsEnabled: true, bloomEnabled: true });
      this.renderSettings({ muted: false, masterVolume: 0.75, engineVolume: 0.65, sfxVolume: 0.85 }, onCloseOverride);
    });
  }

  public mountRaceHud(initial: HudRenderData): void {
    this.screen = 'racing';
    const wps = initial.levelWaypoints ?? [];
    this.mapProjection = wps.length > 0 ? buildTrackSvgProjection(wps, 128, 78, 10) : null;
    const mapPath = this.mapProjection?.pathD ?? '';

    this.root.innerHTML = `
      <div class="apex-hud-top">
        <div class="apex-hud-box" style="display:flex;gap:14px;align-items:center;">
          <div>
            <div style="font-size:9.5px;color:#C87B51;font-weight:800;letter-spacing:0.1em;">POS</div>
            <div id="hud-pos" style="font-size:18px;font-weight:900;color:#F5F2EF;">1st / ${initial.totalRacers}</div>
          </div>
          <div style="width:1px;height:26px;background:#29221D;"></div>
          <div>
            <div style="font-size:9.5px;color:#C87B51;font-weight:800;letter-spacing:0.1em;">LAP</div>
            <div id="hud-lap" style="font-size:18px;font-weight:900;color:#F5F2EF;">${initial.lap}/${initial.totalLaps}</div>
          </div>
          <div style="width:1px;height:26px;background:#29221D;"></div>
          <div>
            <div id="hud-time" style="font-size:15px;font-weight:800;font-variant-numeric:tabular-nums;color:#F5F2EF;">00:00.00</div>
            <div id="hud-best" style="font-size:10px;color:#A49B93;font-variant-numeric:tabular-nums;">BEST --:--.--</div>
          </div>
        </div>

        <div class="apex-pe-auto" style="display:flex;gap:6px;margin-left:auto;">
          <button id="hud-cam-btn" type="button" class="apex-btn" style="padding:7px 10px;font-size:11px;">CAM</button>
          <button id="hud-reset-btn" type="button" class="apex-btn" style="padding:7px 10px;font-size:11px;" title="Recover to track (R)">R</button>
          <button id="hud-mute-btn" type="button" class="apex-btn" style="padding:7px 10px;font-size:11px;">SFX</button>
          <button id="hud-pause-btn" type="button" class="apex-btn" style="padding:7px 10px;font-size:11px;">PAUSE</button>
        </div>
      </div>

      <div id="hud-countdown" style="margin:auto;font-size:62px;font-weight:900;color:#F5F2EF;text-shadow:0 6px 32px rgba(110,50,24,0.95);display:none;"></div>
      <div id="hud-alert" style="margin:8px auto 0;padding:6px 14px;border-radius:10px;background:rgba(16,15,13,0.9);border:1px solid #A75A32;font-size:12px;font-weight:900;letter-spacing:0.08em;color:#E2B396;display:none;"></div>

      <div class="apex-hud-bottom">
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <div id="hud-drift" class="apex-pill" style="display:none;background:linear-gradient(180deg,#8B4525,#6E3218);color:#F5F2EF;"></div>
              <div id="hud-warning" class="apex-pill" style="display:none;background:rgba(110,50,24,0.34);border-color:#C87B51;color:#FAD4BC;"></div>
            </div>
            <div style="display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap;">
              ${
                mapPath
                  ? `<div class="apex-hud-box" style="padding:6px;">
                      <svg viewBox="0 0 128 78" style="width:118px;height:72px;display:block;">
                        <path d="${mapPath}" fill="none" stroke="#29221D" stroke-width="5.5" stroke-linejoin="round" />
                        <path d="${mapPath}" fill="none" stroke="#7A523B" stroke-width="2" stroke-linejoin="round" />
                        <g id="hud-map-opps"></g>
                        <circle id="hud-map-player" cx="64" cy="39" r="3.6" fill="#E28452" stroke="#F5F2EF" stroke-width="1.2" />
                      </svg>
                    </div>`
                  : ''
              }
              <div class="apex-hud-box" style="display:inline-flex;align-items:center;gap:10px;font-size:11.5px;">
                <span id="hud-integrity" style="font-weight:800;color:#C87B51;">CHASSIS 100%</span>
                <span style="width:1px;height:14px;background:#29221D;"></span>
                <span id="hud-cp" style="font-weight:800;color:#E2B396;">CP 0/${initial.totalCheckpoints}</span>
                <span id="hud-obj" style="color:#A49B93;font-weight:700;max-width:210px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${initial.objectiveSummary}</span>
              </div>
            </div>
          </div>

          <!-- Curved SVG RPM Tachometer & Digital Speedometer -->
          <div class="apex-tach-panel">
            <svg viewBox="0 0 112 90" style="position:absolute;inset:6px;width:calc(100% - 12px);height:calc(100% - 12px);pointer-events:none;">
              <path d="M 22 76 A 40 40 0 1 1 90 76" fill="none" stroke="#29221D" stroke-width="6.5" stroke-linecap="round" />
              <path id="hud-rpm-arc" d="M 22 76 A 40 40 0 1 1 90 76" fill="none" stroke="#A75A32" stroke-width="6.5" stroke-linecap="round"
                stroke-dasharray="${TACH_ARC_LEN}" stroke-dashoffset="${TACH_ARC_LEN * 0.85}" />
            </svg>
            <div style="position:relative;text-align:center;margin-top:8px;">
              <div id="hud-speed" style="font-size:31px;font-weight:900;font-variant-numeric:tabular-nums;line-height:0.95;color:#F5F2EF;">0</div>
              <div style="font-size:9px;font-weight:800;letter-spacing:0.14em;color:#A49B93;margin-top:2px;">KM/H</div>
              <div id="hud-gear" style="margin:5px auto 0;display:inline-block;padding:2px 8px;border-radius:6px;background:#6E3218;border:1px solid #A75A32;font-size:10.5px;font-weight:900;color:#F5F2EF;">G1</div>
            </div>
          </div>
        </div>

        <div class="apex-touch-row">
          <div style="display:flex;gap:8px;">
            <button type="button" id="t-left" class="apex-touch-pad">&#9664;</button>
            <button type="button" id="t-right" class="apex-touch-pad">&#9654;</button>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" id="t-drift" class="apex-touch-pad">DRIFT</button>
            <button type="button" id="t-brake" class="apex-touch-pad">BRK</button>
            <button type="button" id="t-gas" class="apex-touch-pad gas">GAS</button>
          </div>
        </div>
      </div>
    `;

    this.hudPosEl = this.root.querySelector('#hud-pos');
    this.hudLapEl = this.root.querySelector('#hud-lap');
    this.hudTimeEl = this.root.querySelector('#hud-time');
    this.hudBestEl = this.root.querySelector('#hud-best');
    this.hudSpeedEl = this.root.querySelector('#hud-speed');
    this.hudGearEl = this.root.querySelector('#hud-gear');
    this.hudRpmArcEl = this.root.querySelector('#hud-rpm-arc');
    this.hudDriftEl = this.root.querySelector('#hud-drift');
    this.hudObjectiveEl = this.root.querySelector('#hud-obj');
    this.hudCheckpointEl = this.root.querySelector('#hud-cp');
    this.hudCountdownEl = this.root.querySelector('#hud-countdown');
    this.hudCamBtn = this.root.querySelector('#hud-cam-btn');
    this.hudMuteBtn = this.root.querySelector('#hud-mute-btn');
    this.hudWarningEl = this.root.querySelector('#hud-warning');
    this.hudAlertEl = this.root.querySelector('#hud-alert');
    this.hudIntegrityEl = this.root.querySelector('#hud-integrity');
    this.hudMapPlayerEl = this.root.querySelector('#hud-map-player');
    this.hudMapOppsEl = this.root.querySelector('#hud-map-opps');

    this.bindClick('#hud-cam-btn', () => this.callbacks.onCycleCamera());
    this.bindClick('#hud-reset-btn', () => this.callbacks.onRecoverVehicle());
    this.bindClick('#hud-pause-btn', () => this.callbacks.onTogglePause());
    this.bindClick('#hud-mute-btn', () => this.callbacks.onToggleMuteQuick?.());

    this.bindTouchHold('#t-left', { steer: -1 }, { steer: 0 });
    this.bindTouchHold('#t-right', { steer: 1 }, { steer: 0 });
    this.bindTouchHold('#t-gas', { throttle: 1 }, { throttle: 0 });
    this.bindTouchHold('#t-brake', { brake: 1 }, { brake: 0 });
    this.bindTouchHold('#t-drift', { dash: true }, { dash: false });
  }

  public updateHud(data: HudRenderData): void {
    if (this.screen !== 'racing') return;
    if (this.hudPosEl) {
      this.hudPosEl.textContent =
        data.mode === 'time_trial'
          ? 'TIME TRIAL'
          : `${formatOrdinal(data.position)} / ${data.totalRacers}`;
    }
    if (this.hudLapEl) this.hudLapEl.textContent = `${data.lap}/${data.totalLaps}`;
    if (this.hudTimeEl) this.hudTimeEl.textContent = formatRaceTime(data.elapsedMs);
    if (this.hudBestEl) this.hudBestEl.textContent = `BEST ${formatRaceTime(data.bestLapMs)}`;
    if (this.hudSpeedEl) this.hudSpeedEl.textContent = String(data.speedKmh);
    if (this.hudGearEl) this.hudGearEl.textContent = data.gear === 0 ? 'R' : `G${data.gear}`;
    if (this.hudRpmArcEl) {
      const frac = Math.max(0.08, Math.min(1, data.rpm / 7900));
      this.hudRpmArcEl.setAttribute('stroke-dashoffset', String((TACH_ARC_LEN * (1 - frac)).toFixed(1)));
      this.hudRpmArcEl.setAttribute('stroke', frac > 0.86 ? '#E06D3B' : '#A75A32');
    }

    if (this.mapProjection && data.playerWorld && this.hudMapPlayerEl) {
      const p = this.mapProjection.toSvg(data.playerWorld.x, data.playerWorld.z);
      this.hudMapPlayerEl.setAttribute('cx', p.x.toFixed(1));
      this.hudMapPlayerEl.setAttribute('cy', p.y.toFixed(1));
      if (this.hudMapOppsEl && data.opponentWorlds) {
        const oppDots = data.opponentWorlds
          .map((ow) => {
            const op = this.mapProjection!.toSvg(ow.x, ow.z);
            return `<circle cx="${op.x.toFixed(1)}" cy="${op.y.toFixed(1)}" r="2.4" fill="#A49B93" />`;
          })
          .join('');
        this.hudMapOppsEl.innerHTML = oppDots;
      }
    }

    if (this.hudDriftEl) {
      if (data.isDrifting || data.totalDriftScore > 0) {
        this.hudDriftEl.style.display = 'inline-flex';
        this.hudDriftEl.textContent = data.isDrifting
          ? `DRIFT ${data.driftAngleDeg}° · ${data.totalDriftScore.toLocaleString()} PTS`
          : `DRIFT SCORE ${data.totalDriftScore.toLocaleString()}`;
      } else {
        this.hudDriftEl.style.display = 'none';
      }
    }
    if (this.hudCheckpointEl) {
      this.hudCheckpointEl.textContent = `CP ${data.checkpoint}/${data.totalCheckpoints}`;
    }
    if (this.hudObjectiveEl) {
      this.hudObjectiveEl.textContent =
        data.surface === 'grass'
          ? 'GRASS VERGE — RETURN TO TRACK'
          : data.surface === 'shoulder'
            ? 'GRAVEL · ' + data.objectiveSummary
            : data.surface === 'curb'
              ? 'CURB · ' + data.objectiveSummary
              : data.surface === 'drift_pad'
                ? 'DRIFT PAD · ' + data.objectiveSummary
                : data.objectiveSummary;
    }
    if (this.hudIntegrityEl && data.integrity !== undefined) {
      this.hudIntegrityEl.textContent = `CHASSIS ${data.integrity}%`;
      this.hudIntegrityEl.style.color = data.integrity < 60 ? '#E88573' : '#C87B51';
    }
    if (this.hudWarningEl) {
      if (data.hazardWarning) {
        this.hudWarningEl.style.display = 'inline-flex';
        this.hudWarningEl.textContent = data.hazardWarning;
      } else {
        this.hudWarningEl.style.display = 'none';
      }
    }
    if (this.hudAlertEl) {
      if (data.raceAlert) {
        this.hudAlertEl.style.display = 'block';
        this.hudAlertEl.textContent = data.raceAlert;
      } else {
        this.hudAlertEl.style.display = 'none';
      }
    }
    if (this.hudCountdownEl) {
      if (data.countdownText) {
        this.hudCountdownEl.style.display = 'block';
        this.hudCountdownEl.textContent = data.countdownText;
      } else {
        this.hudCountdownEl.style.display = 'none';
      }
    }
    if (this.hudCamBtn) this.hudCamBtn.textContent = `CAM: ${data.cameraMode.toUpperCase()}`;
    if (this.hudMuteBtn) this.hudMuteBtn.textContent = data.muted ? 'MUTED' : 'SFX ON';
  }

  public renderPauseOverlay(level: RaceLevel): void {
    this.screen = 'paused';
    this.clearHudRefs();

    if (this.pauseSubModal === 'instructions') {
      this.root.innerHTML = renderInstructionsModalHtml(RACING_INSTRUCTIONS, {
        accentHex: '#A75A32',
        secondaryHex: '#6E3218',
        radiusPx: 18,
      });
      this.root.querySelector('[data-inst-close]')?.addEventListener('click', () => {
        this.pauseSubModal = null;
        this.renderPauseOverlay(level);
      });
      return;
    }

    if (this.pauseSubModal === 'settings') {
      const audio = this.callbacks.onGetAudioState?.() ?? {
        muted: false,
        masterVolume: 0.75,
        engineVolume: 0.65,
        sfxVolume: 0.85,
      };
      this.renderSettings(audio, () => {
        this.pauseSubModal = null;
        this.renderPauseOverlay(level);
      });
      return;
    }

    if (this.pauseSubModal === 'confirm_restart' || this.pauseSubModal === 'confirm_exit') {
      const isRestart = this.pauseSubModal === 'confirm_restart';
      this.root.innerHTML = renderConfirmModalHtml({
        title: isRestart ? 'Restart Stage?' : 'Exit to Main Menu?',
        message: 'Your current race position and lap progress will be lost.',
        confirmLabel: isRestart ? 'Restart' : 'Exit Race',
        danger: !isRestart,
        accentHex: '#A75A32',
      });
      this.root.querySelector('[data-confirm-cancel]')?.addEventListener('click', () => {
        this.pauseSubModal = null;
        this.renderPauseOverlay(level);
      });
      this.root.querySelector('[data-confirm-ok]')?.addEventListener('click', () => {
        const act = this.pauseSubModal;
        this.pauseSubModal = null;
        this.callbacks.onUserInteraction();
        if (act === 'confirm_restart') this.callbacks.onRestartRace();
        else this.callbacks.onQuitToMenu();
      });
      return;
    }

    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="Race Paused">
        <div class="pg-modal" style="max-width:360px;text-align:center;background:#100F0D;--pg-accent:#A75A32;--pg-accent-dark:#6E3218;border-color:rgba(167,90,50,0.45);display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.14em;color:#C87B51;text-transform:uppercase;">Race Paused &bull; Stage 0${level.order}</div>
          <h3 style="margin:0;font-size:23px;font-weight:900;color:#F5F2EF;">${level.name}</h3>
          <p style="margin:0 0 4px;font-size:12px;color:#A49B93;">Simulation clock &amp; rivals are paused.</p>
          <button type="button" data-action="resume" class="apex-btn apex-btn-primary">Resume Race</button>
          <button type="button" data-action="restart" class="apex-btn">Restart Stage</button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" data-action="settings" class="apex-btn" style="font-size:12px;">Audio &amp; Graphics</button>
            <button type="button" data-action="help" class="apex-btn" style="font-size:12px;">Controls &amp; Help</button>
          </div>
          <button type="button" data-action="quit" class="apex-btn" style="background:rgba(110,50,24,0.22);border-color:rgba(167,90,50,0.5);color:#E2B396;">Exit to Main Menu</button>
        </div>
      </div>
    `;
    this.bindClick('[data-action="resume"]', () => this.callbacks.onTogglePause());
    this.bindClick('[data-action="restart"]', () => {
      this.pauseSubModal = 'confirm_restart';
      this.renderPauseOverlay(level);
    });
    this.bindClick('[data-action="settings"]', () => {
      this.pauseSubModal = 'settings';
      this.renderPauseOverlay(level);
    });
    this.bindClick('[data-action="help"]', () => {
      this.pauseSubModal = 'instructions';
      this.renderPauseOverlay(level);
    });
    this.bindClick('[data-action="quit"]', () => {
      this.pauseSubModal = 'confirm_exit';
      this.renderPauseOverlay(level);
    });
  }

  public renderResults(
    level: RaceLevel,
    mode: GameModeId,
    elapsedMs: number,
    bestLapMs: number | undefined,
    driftScore: number,
    position: number,
    totalRacers: number,
    summary: RaceCompletionSummary,
    nextLevel?: RaceLevel,
    autoCountdownSec = 0
  ): void {
    this.screen = 'results';
    this.clearHudRefs();

    const isVictory = summary.won;
    const starsHtml = [1, 2, 3]
      .map(
        (n, idx) =>
          `<span class="pg-star-reveal" style="animation-delay:${idx * 120}ms;">${renderStarSvg(
            summary.starsEarned >= n,
            34,
            '#C87B51'
          )}</span>`
      )
      .join('');

    this.root.innerHTML = `
      <div class="pg-backdrop" role="dialog" aria-modal="true" aria-label="Race Results">
        <div class="pg-modal ${isVictory ? '' : 'pg-fail-enter'}" style="max-width:470px;text-align:center;background:#100F0D;--pg-accent:#A75A32;--pg-accent-dark:#6E3218;border-color:${isVictory ? 'rgba(167,90,50,0.5)' : 'rgba(180,68,54,0.55)'};display:flex;flex-direction:column;gap:14px;">
          <div>
            <div class="${isVictory ? 'pg-trophy-float' : ''}" style="margin-bottom:4px;">
              ${isVictory ? renderTrophySvg('#C87B51', 56) : renderFailShieldSvg(52)}
            </div>
            <div style="font-size:10px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:${isVictory ? '#C87B51' : '#E88573'};">
              ${isVictory ? `STAGE 0${level.order} COMPLETED` : 'RACE OBJECTIVE MISSED'}
            </div>
            <h2 style="margin:4px 0 2px;font-size:24px;font-weight:900;color:#F5F2EF;">${level.name}</h2>
            <p style="margin:0;font-size:12px;color:${isVictory ? '#D8936C' : '#E88573'};">
              ${
                isVictory
                  ? mode === 'time_trial'
                    ? 'Time Trial Recorded'
                    : `Finished ${formatOrdinal(position)} of ${totalRacers}`
                  : summary.failureReason ?? 'Objective not completed. Try again!'
              }
            </p>
          </div>

          ${isVictory ? `<div style="display:flex;justify-content:center;gap:10px;">${starsHtml}</div>` : ''}

          <div class="pg-stat-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
            <div class="pg-stat-box" style="background:#141210;border-color:#29221D;">
              <div class="pg-stat-label">Position</div>
              <div class="pg-stat-val">${mode === 'time_trial' ? 'SOLO' : formatOrdinal(position)}</div>
            </div>
            <div class="pg-stat-box" style="background:#141210;border-color:#29221D;">
              <div class="pg-stat-label">Race Time</div>
              <div class="pg-stat-val">${formatRaceTime(elapsedMs)}</div>
            </div>
            <div class="pg-stat-box" style="background:#141210;border-color:#29221D;">
              <div class="pg-stat-label">Best Lap</div>
              <div class="pg-stat-val" style="color:#C87B51;">${formatRaceTime(bestLapMs)}${summary.isNewBestTime ? ' ★' : ''}</div>
            </div>
            <div class="pg-stat-box" style="background:#141210;border-color:#29221D;">
              <div class="pg-stat-label">${isVictory ? 'XP Earned' : 'Drift Score'}</div>
              <div class="pg-stat-val" style="color:#D8936C;">${isVictory ? `+${summary.xpAwarded} XP` : driftScore.toLocaleString()}</div>
            </div>
          </div>

          ${
            isVictory && (summary.unlockedCarName || summary.unlockedSkinName || summary.unlockedAchievement)
              ? `<div style="background:rgba(110,50,24,0.18);border:1px solid rgba(167,90,50,0.4);border-radius:12px;padding:10px 12px;font-size:12px;display:flex;flex-direction:column;gap:4px;">
                  ${summary.unlockedCarName ? `<div>Unlocked Sports Car: <strong>${summary.unlockedCarName}</strong></div>` : ''}
                  ${summary.unlockedSkinName ? `<div>Unlocked Metallic Paint: <strong>${summary.unlockedSkinName}</strong></div>` : ''}
                  ${summary.unlockedAchievement ? `<div>Achievement: <strong>${summary.unlockedAchievement.title}</strong></div>` : ''}
                </div>`
              : ''
          }

          ${
            isVictory && nextLevel
              ? `<div style="background:#141210;border:1px solid #6E3218;border-radius:12px;padding:10px 12px;text-align:center;display:flex;flex-direction:column;gap:4px;">
                  <div style="font-size:11px;font-weight:800;color:#C87B51;letter-spacing:0.06em;">NEXT UP: LEVEL 0${nextLevel.order} &ndash; ${nextLevel.name.toUpperCase()}</div>
                  <div id="apex-next-countdown" style="font-size:15px;font-weight:900;color:#F5F2EF;">
                    Starting next level in ${autoCountdownSec}...
                  </div>
                </div>`
              : ''
          }

          <div style="display:flex;flex-direction:column;gap:8px;">
            ${
              isVictory && nextLevel
                ? `<button type="button" data-action="continue-now" class="apex-btn apex-btn-primary">Continue Now &rarr;</button>`
                : `<button type="button" data-action="retry" class="apex-btn apex-btn-primary">${isVictory ? 'Race Again' : 'Retry Stage'}</button>`
            }
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" data-action="levels" class="apex-btn">Level Select</button>
              <button type="button" data-action="menu" class="apex-btn">Main Menu</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.nextCountdownEl = this.root.querySelector('#apex-next-countdown');
    this.bindClick('[data-action="continue-now"]', () => {
      if (nextLevel) this.callbacks.onStartRace(nextLevel, nextLevel.order === 3 ? 'drift' : 'career');
    });
    this.bindClick('[data-action="retry"]', () => this.callbacks.onRestartRace());
    this.bindClick('[data-action="levels"]', () => {
      this.callbacks.onCancelAutoAdvance?.();
      this.callbacks.onSelectScreen('levels');
    });
    this.bindClick('[data-action="menu"]', () => {
      this.callbacks.onCancelAutoAdvance?.();
      this.callbacks.onQuitToMenu();
    });
  }

  public updateNextLevelCountdown(secondsRemaining: number): void {
    if (this.screen !== 'results' || !this.nextCountdownEl) return;
    this.nextCountdownEl.textContent =
      secondsRemaining > 0
        ? `Auto-starting next stage: ${secondsRemaining}`
        : 'GO! Loading Next Stage...';
  }

  private bindClick(selector: string, fn: () => void): void {
    const el = this.root.querySelector(selector);
    if (!el) return;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onUserInteraction();
      fn();
    });
  }

  private bindTouchHold(
    selector: string,
    downPatch: Partial<TouchInputState>,
    upPatch: Partial<TouchInputState>
  ): void {
    const el = this.root.querySelector(selector);
    if (!el) return;
    const onDown = (e: Event) => {
      e.preventDefault();
      this.callbacks.onUserInteraction();
      this.callbacks.onTouchInput(downPatch);
    };
    const onUp = (e: Event) => {
      e.preventDefault();
      this.callbacks.onTouchInput(upPatch);
    };
    el.addEventListener('touchstart', onDown, { passive: false });
    el.addEventListener('touchend', onUp, { passive: false });
    el.addEventListener('mousedown', onDown);
    el.addEventListener('mouseup', onUp);
    el.addEventListener('mouseleave', onUp);
  }

  private clearHudRefs(): void {
    this.hudPosEl = null;
    this.hudLapEl = null;
    this.hudTimeEl = null;
    this.hudBestEl = null;
    this.hudSpeedEl = null;
    this.hudGearEl = null;
    this.hudRpmArcEl = null;
    this.hudDriftEl = null;
    this.hudObjectiveEl = null;
    this.hudCheckpointEl = null;
    this.hudCountdownEl = null;
    this.hudCamBtn = null;
    this.hudMuteBtn = null;
    this.hudWarningEl = null;
    this.hudAlertEl = null;
    this.hudIntegrityEl = null;
    this.hudMapPlayerEl = null;
    this.hudMapOppsEl = null;
    this.nextCountdownEl = null;
  }

  public dispose(): void {
    this.clearHudRefs();
    this.root.remove();
  }
}
