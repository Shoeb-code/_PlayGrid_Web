import RAPIER from '@dimforge/rapier3d-compat';
import type {
  CollectibleGemSpec,
  MarbleObstacleSpec,
  MarblePowerupKind,
  MarblePowerupSpec,
  MarbleWorldTheme,
  SegmentKind,
  TrackSegmentSpec,
  TrackSurfaceMaterial,
} from '../types.js';

export const FIXED_DT = 1 / 120;
export const MARBLE_RADIUS = 0.68;
const GRAVITY = -24.0;

let rapierInitPromise: Promise<boolean> | null = null;
let rapierReady = false;

export interface SegmentRuntime {
  spec: TrackSegmentSpec;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  dx: number;
  dy: number;
  dz: number;
  discAngle: number;
  breakTriggered: boolean;
  breakTimer: number;
  broken: boolean;
  fallOffset: number;
  disappearState: 'solid' | 'warning' | 'gone';
}

export interface ObstacleRuntime {
  spec: MarbleObstacleSpec;
  x: number;
  y: number;
  z: number;
  angle: number;
  pendulumAngle: number;
  slideOffset: number;
  bobX: number;
  bobY: number;
  bobZ: number;
}

export interface GemRuntime {
  spec: CollectibleGemSpec;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface PowerupRuntime {
  spec: MarblePowerupSpec;
  collected: boolean;
}

export interface MarbleState {
  x: number;
  y: number;
  z: number;
  prevRenderX: number;
  prevRenderY: number;
  prevRenderZ: number;
  vx: number;
  vy: number;
  vz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;
  speed: number;
  grounded: boolean;
  surfaceKind: SegmentKind | null;
  surfaceMaterial: TrackSurfaceMaterial | null;
  surfaceNormal: { x: number; y: number; z: number };
  courseYawRad: number;
  checkpointIdx: number;
  checkpointX: number;
  checkpointY: number;
  checkpointZ: number;
  checkpointYaw: number;
  coyoteTimer: number;
  standingSegIdx: number;
  groundShadowY: number | null;
  speedBoostRemaining: number;
  magnetRemaining: number;
  hasShield: boolean;
  furthestSegIdx: number;
}

export interface PhysicsInput {
  moveX: number;
  moveZ: number;
  jumpRequested: boolean;
  cameraYawRad?: number;
}

export interface PhysicsStepEvents {
  landed: boolean;
  landingSpeed: number;
  jumped: boolean;
  bounced: boolean;
  boosted: boolean;
  collidedIntensity: number;
  collectedGems: number;
  collectedSecret: boolean;
  activatedPowerup: MarblePowerupKind | null;
  shieldAbsorbed: boolean;
  activatedCheckpoint: number | null;
  reachedFinish: boolean;
  fell: boolean;
  impactPos: { x: number; y: number; z: number } | null;
}

function mulQuat(
  ax: number,
  ay: number,
  az: number,
  aw: number,
  bx: number,
  by: number,
  bz: number,
  bw: number
): [number, number, number, number] {
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

function normQuat(x: number, y: number, z: number, w: number): [number, number, number, number] {
  const len = Math.hypot(x, y, z, w) || 1;
  return [x / len, y / len, z / len, w / len];
}

/**
 * Matches Babylon.js intrinsic Y-X-Z Euler rotation (`rotation.set(-pitchRad, yawRad, rollRad)`)
 */
function eulerToRapierQuat(yaw: number, pitch: number, roll: number): { x: number; y: number; z: number; w: number } {
  const hy = yaw * 0.5;
  const hx = -pitch * 0.5;
  const hz = roll * 0.5;

  const qY: [number, number, number, number] = [0, Math.sin(hy), 0, Math.cos(hy)];
  const qX: [number, number, number, number] = [Math.sin(hx), 0, 0, Math.cos(hx)];
  const qZ: [number, number, number, number] = [0, 0, Math.sin(hz), Math.cos(hz)];

  const qYX = mulQuat(...qY, ...qX);
  const [x, y, z, w] = normQuat(...mulQuat(...qYX, ...qZ));
  return { x, y, z, w };
}

function localToWorldVec(
  lx: number,
  ly: number,
  lz: number,
  yaw: number,
  pitch: number,
  roll: number
): [number, number, number] {
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const x1 = lx * cr - ly * sr;
  const y1 = lx * sr + ly * cr;
  const z1 = lz;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x2 = x1;
  const y2 = y1 * cp + z1 * sp;
  const z2 = -y1 * sp + z1 * cp;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return [x2 * cy + z2 * sy, y2, -x2 * sy + z2 * cy];
}

function getSurfaceProfile(
  spec: TrackSegmentSpec,
  worldStyle: MarbleWorldTheme['style']
): { mat: TrackSurfaceMaterial; accel: number; drag: number; friction: number } {
  const mat: TrackSurfaceMaterial =
    spec.surfaceMaterial ??
    (spec.isIce || worldStyle === 'arctic'
      ? 'ice'
      : worldStyle === 'neon'
        ? 'metal'
        : worldStyle === 'crystal'
          ? 'crystal'
          : worldStyle === 'lava' && spec.kind === 'boost_pad'
            ? 'lava'
            : 'stone');

  switch (mat) {
    case 'ice':
      return { mat, accel: 17.5, drag: 0.14, friction: 0.08 };
    case 'metal':
      return { mat, accel: 31.5, drag: 0.34, friction: 0.92 };
    case 'wood':
      return { mat, accel: 28.5, drag: 0.68, friction: 1.15 };
    case 'glass':
      return { mat, accel: 26.5, drag: 0.28, friction: 0.65 };
    case 'crystal':
      return { mat, accel: 25.5, drag: 0.32, friction: 0.72 };
    case 'lava':
      return { mat, accel: 32.0, drag: 0.42, friction: 0.88 };
    case 'stone':
    default:
      return { mat, accel: 29.0, drag: 0.56, friction: 1.0 };
  }
}

interface SegmentRapierRef {
  body: RAPIER.RigidBody;
  colliders: RAPIER.Collider[];
  baseQuat: { x: number; y: number; z: number; w: number };
}

interface ObstacleRapierRef {
  body: RAPIER.RigidBody;
  colliders: RAPIER.Collider[];
}

export class MarblePhysicsEngine {
  public segments: SegmentRuntime[] = [];
  public obstacles: ObstacleRuntime[] = [];
  public gems: GemRuntime[] = [];
  public powerups: PowerupRuntime[] = [];
  public state: MarbleState;

  private rapierWorld: RAPIER.World | null = null;
  private marbleBody: RAPIER.RigidBody | null = null;
  private marbleCollider: RAPIER.Collider | null = null;
  private segRapier = new Map<number, SegmentRapierRef>();
  private obsRapier = new Map<number, ObstacleRapierRef>();
  private colliderHandleToSegIdx = new Map<number, number>();
  private gemSensors = new Map<number, RAPIER.Collider>();
  private powerupSensors = new Map<number, RAPIER.Collider>();

  private lastSyncedPos = { x: 0, y: 0, z: 0 };
  private lastSyncedVel = { vx: 0, vy: 0, vz: 0 };
  private lastShieldMode = false;
  private shieldCooldown = 0;

  private simTime = 0;
  private hitFinish = false;

  public static async initRapier(): Promise<boolean> {
    if (rapierReady) return true;
    if (!rapierInitPromise) {
      rapierInitPromise = RAPIER.init()
        .then(() => {
          rapierReady = true;
          return true;
        })
        .catch(() => false);
    }
    return rapierInitPromise;
  }

  public static async create(
    segments: TrackSegmentSpec[],
    obstacles: MarbleObstacleSpec[],
    gems: CollectibleGemSpec[],
    fallFloorY: number,
    worldStyle: MarbleWorldTheme['style'] = 'sky',
    powerups: MarblePowerupSpec[] = []
  ): Promise<MarblePhysicsEngine> {
    await MarblePhysicsEngine.initRapier();
    return new MarblePhysicsEngine(segments, obstacles, gems, fallFloorY, worldStyle, powerups);
  }

  constructor(
    segments: TrackSegmentSpec[],
    obstacles: MarbleObstacleSpec[],
    gems: CollectibleGemSpec[],
    private fallFloorY: number,
    private worldStyle: MarbleWorldTheme['style'] = 'sky',
    powerups: MarblePowerupSpec[] = []
  ) {
    this.segments = segments.map((s) => ({
      spec: s,
      x: s.x,
      y: s.y,
      z: s.z,
      prevX: s.x,
      prevY: s.y,
      prevZ: s.z,
      dx: 0,
      dy: 0,
      dz: 0,
      discAngle: 0,
      breakTriggered: false,
      breakTimer: 0,
      broken: false,
      fallOffset: 0,
      disappearState: 'solid',
    }));

    this.obstacles = obstacles.map((o) => ({
      spec: o,
      x: o.x,
      y: o.y,
      z: o.z,
      angle: o.phase,
      pendulumAngle: 0,
      slideOffset: 0,
      bobX: o.x,
      bobY: o.y,
      bobZ: o.z,
    }));

    this.gems = gems.map((g) => ({ spec: g, x: g.x, y: g.y, z: g.z, collected: false }));
    this.powerups = powerups.map((p) => ({ spec: p, collected: false }));

    const s0 = segments[0];
    const startY = s0.y + s0.thickness * 0.5 + MARBLE_RADIUS + 0.01;
    this.state = {
      x: s0.x,
      y: startY,
      z: s0.z,
      prevRenderX: s0.x,
      prevRenderY: startY,
      prevRenderZ: s0.z,
      vx: 0,
      vy: 0,
      vz: 0,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
      angVelX: 0,
      angVelY: 0,
      angVelZ: 0,
      speed: 0,
      grounded: true,
      surfaceKind: s0.kind,
      surfaceMaterial: getSurfaceProfile(s0, worldStyle).mat,
      surfaceNormal: { x: 0, y: 1, z: 0 },
      courseYawRad: s0.yawRad,
      checkpointIdx: 0,
      checkpointX: s0.x,
      checkpointY: startY,
      checkpointZ: s0.z,
      checkpointYaw: s0.yawRad,
      coyoteTimer: 0,
      standingSegIdx: 0,
      groundShadowY: s0.y + s0.thickness * 0.5,
      speedBoostRemaining: 0,
      magnetRemaining: 0,
      hasShield: false,
      furthestSegIdx: 0,
    };

    if (rapierReady) {
      this.initRapierWorld();
    }
  }

  private initRapierWorld(): void {
    const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
    world.timestep = FIXED_DT;
    this.rapierWorld = world;

    const s0 = this.segments[0].spec;
    const initProf = getSurfaceProfile(s0, this.worldStyle);

    // Dynamic Marble RigidBody with real inertia, rolling friction, CCD, and air damping
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(this.state.x, this.state.y, this.state.z)
      .setLinearDamping(initProf.drag)
      .setAngularDamping(0.28)
      .setCcdEnabled(true);
    this.marbleBody = world.createRigidBody(bodyDesc);

    const colDesc = RAPIER.ColliderDesc.ball(MARBLE_RADIUS)
      .setDensity(1.4)
      .setFriction(initProf.friction)
      .setRestitution(0.2)
      .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    this.marbleCollider = world.createCollider(colDesc, this.marbleBody);

    // Static / Kinematic Track Segment Colliders matching 3D meshes 1:1
    for (let idx = 0; idx < this.segments.length; idx++) {
      const seg = this.segments[idx];
      const sp = seg.spec;
      const isKinematic = Boolean((sp.moveAmp && sp.moveFreq) || sp.isRotatingDisc);
      const q = eulerToRapierQuat(sp.yawRad, sp.pitchRad, sp.rollRad);
      const bDesc = (isKinematic ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.fixed())
        .setTranslation(seg.x, seg.y, seg.z)
        .setRotation(q);
      const rBody = world.createRigidBody(bDesc);
      const prof = getSurfaceProfile(sp, this.worldStyle);
      const cols: RAPIER.Collider[] = [];

      if (sp.isRotatingDisc) {
        const c = world.createCollider(
          RAPIER.ColliderDesc.cylinder(sp.thickness * 0.5, sp.width * 0.5)
            .setFriction(prof.friction)
            .setRestitution(0.08)
            .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL),
          rBody
        );
        cols.push(c);
        this.colliderHandleToSegIdx.set(c.handle, idx);
      } else if (sp.isHalfPipe) {
        const strips = 9;
        const halfW = sp.width * 0.5;
        for (let sIdx = 0; sIdx < strips; sIdx++) {
          const uMid = -1 + ((sIdx + 0.5) / strips) * 2;
          const xMid = uMid * halfW;
          const yMid = uMid * uMid * 1.5;
          const stripW = (sp.width / strips) * 1.15;
          const tilt = Math.atan((3.0 * uMid) / Math.max(0.5, halfW));
          const rq = eulerToRapierQuat(0, 0, tilt);
          const c = world.createCollider(
            RAPIER.ColliderDesc.cuboid(stripW * 0.5, sp.thickness * 0.5, sp.length * 0.5)
              .setTranslation(xMid, yMid, 0)
              .setRotation(rq)
              .setFriction(prof.friction)
              .setRestitution(0.08)
              .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL),
            rBody
          );
          cols.push(c);
          this.colliderHandleToSegIdx.set(c.handle, idx);
        }
      } else {
        const rest = sp.kind === 'bounce_pad' ? 1.15 : 0.08;
        const mainC = world.createCollider(
          RAPIER.ColliderDesc.cuboid(sp.width * 0.5, sp.thickness * 0.5, sp.length * 0.5)
            .setFriction(prof.friction)
            .setRestitution(rest)
            .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL),
          rBody
        );
        cols.push(mainC);
        this.colliderHandleToSegIdx.set(mainC.handle, idx);

        if (sp.isTunnel) {
          const wallH = 3.1;
          for (const side of [-1, 1]) {
            const wc = world.createCollider(
              RAPIER.ColliderDesc.cuboid(0.18, wallH * 0.5, sp.length * 0.5)
                .setTranslation(side * (sp.width * 0.5 - 0.18), sp.thickness * 0.5 + wallH * 0.5, 0)
                .setFriction(0.4)
                .setRestitution(0.25),
              rBody
            );
            cols.push(wc);
          }
          const roof = world.createCollider(
            RAPIER.ColliderDesc.cuboid(sp.width * 0.5, 0.14, sp.length * 0.5).setTranslation(
              0,
              sp.thickness * 0.5 + wallH,
              0
            ),
            rBody
          );
          cols.push(roof);
        }
      }

      this.segRapier.set(idx, { body: rBody, colliders: cols, baseQuat: q });
    }

    // Dynamic / Kinematic Obstacles
    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      const sp = ob.spec;
      if (sp.kind === 'magnet_node') continue;

      const rBody = world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(ob.x, ob.y, ob.z)
      );
      const cols: RAPIER.Collider[] = [];

      if (sp.kind === 'bouncer') {
        cols.push(
          world.createCollider(
            RAPIER.ColliderDesc.ball(sp.radius)
              .setRestitution(1.35)
              .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
              .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
            rBody
          )
        );
      } else if (sp.kind === 'moving_wall') {
        const rq = eulerToRapierQuat(sp.yawRad, 0, 0);
        rBody.setRotation(rq, true);
        cols.push(
          world.createCollider(
            RAPIER.ColliderDesc.cuboid(sp.length * 0.5, 1.25, sp.radius)
              .setRestitution(0.65)
              .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
              .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
            rBody
          )
        );
      } else if (sp.kind === 'spinning_wheel') {
        const rq = eulerToRapierQuat(sp.yawRad, 0, 0);
        rBody.setRotation(rq, true);
        for (let k = 0; k < 2; k++) {
          const sq = eulerToRapierQuat(0, 0, k === 0 ? 0 : Math.PI * 0.5);
          cols.push(
            world.createCollider(
              RAPIER.ColliderDesc.capsule(sp.length * 0.42, sp.radius)
                .setRotation(sq)
                .setRestitution(0.68)
                .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
                .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
              rBody
            )
          );
        }
      } else if (
        sp.kind === 'pendulum' ||
        sp.kind === 'sliding_block' ||
        sp.kind === 'rolling_boulder' ||
        sp.kind === 'falling_rock'
      ) {
        const col =
          sp.kind === 'sliding_block'
            ? RAPIER.ColliderDesc.cuboid(sp.radius * 1.15, sp.radius * 1.15, sp.radius * 1.15)
            : RAPIER.ColliderDesc.ball(sp.radius);
        cols.push(
          world.createCollider(
            col
              .setRestitution(0.7)
              .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
              .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
            rBody
          )
        );
      } else {
        // rotating_bar / spinning_hammer / rotating_gate
        const count = sp.kind === 'rotating_gate' ? 2 : 1;
        for (let b = 0; b < count; b++) {
          const sq = eulerToRapierQuat(b === 1 ? Math.PI * 0.5 : 0, 0, Math.PI * 0.5);
          cols.push(
            world.createCollider(
              RAPIER.ColliderDesc.capsule(Math.max(0.2, sp.length * 0.5 - sp.radius * 0.5), sp.radius)
                .setRotation(sq)
                .setRestitution(0.65)
                .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
                .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
              rBody
            )
          );
        }
      }

      this.obsRapier.set(i, { body: rBody, colliders: cols });
    }

    // Collectible Gem & Power-up Sensors
    for (let i = 0; i < this.gems.length; i++) {
      const g = this.gems[i];
      const gb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(g.x, g.y, g.z));
      const gc = world.createCollider(
        RAPIER.ColliderDesc.ball(0.72)
          .setSensor(true)
          .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL),
        gb
      );
      this.gemSensors.set(i, gc);
    }

    for (let i = 0; i < this.powerups.length; i++) {
      const p = this.powerups[i];
      const pb = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(p.spec.x, p.spec.y, p.spec.z)
      );
      const pc = world.createCollider(
        RAPIER.ColliderDesc.ball(0.8)
          .setSensor(true)
          .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL),
        pb
      );
      this.powerupSensors.set(i, pc);
    }

    this.lastSyncedPos = { x: this.state.x, y: this.state.y, z: this.state.z };
    this.lastSyncedVel = { vx: 0, vy: 0, vz: 0 };
  }

  public respawnAtCheckpoint(): void {
    const st = this.state;
    st.x = st.checkpointX;
    st.y = st.checkpointY;
    st.z = st.checkpointZ;
    st.prevRenderX = st.checkpointX;
    st.prevRenderY = st.checkpointY;
    st.prevRenderZ = st.checkpointZ;
    st.vx = 0;
    st.vy = 0;
    st.vz = 0;
    st.angVelX = 0;
    st.angVelY = 0;
    st.angVelZ = 0;
    st.speed = 0;
    st.grounded = false;
    st.courseYawRad = st.checkpointYaw;
    st.coyoteTimer = 0.08;
    st.speedBoostRemaining = 0;
    st.magnetRemaining = 0;
    this.shieldCooldown = 0;

    if (this.marbleBody) {
      this.marbleBody.setTranslation({ x: st.x, y: st.y, z: st.z }, true);
      this.marbleBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.marbleBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      seg.breakTriggered = false;
      seg.breakTimer = 0;
      seg.broken = false;
      seg.fallOffset = 0;
      seg.disappearState = 'solid';
      const sr = this.segRapier.get(i);
      if (sr) sr.colliders.forEach((c) => c.setEnabled(true));
    }

    this.lastSyncedPos = { x: st.x, y: st.y, z: st.z };
    this.lastSyncedVel = { vx: 0, vy: 0, vz: 0 };
  }

  public resetLevel(): void {
    const s0 = this.segments[0].spec;
    const startY = s0.y + s0.thickness * 0.5 + MARBLE_RADIUS + 0.01;
    this.simTime = 0;
    this.hitFinish = false;
    this.state.checkpointIdx = 0;
    this.state.furthestSegIdx = 0;
    this.state.checkpointX = s0.x;
    this.state.checkpointY = startY;
    this.state.checkpointZ = s0.z;
    this.state.checkpointYaw = s0.yawRad;
    this.state.hasShield = false;
    this.state.qx = 0;
    this.state.qy = 0;
    this.state.qz = 0;
    this.state.qw = 1;
    if (this.marbleBody) {
      this.marbleBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    }
    for (let i = 0; i < this.gems.length; i++) {
      const g = this.gems[i];
      g.collected = false;
      g.x = g.spec.x;
      g.y = g.spec.y;
      g.z = g.spec.z;
      this.gemSensors.get(i)?.setEnabled(true);
    }
    for (let i = 0; i < this.powerups.length; i++) {
      this.powerups[i].collected = false;
      this.powerupSensors.get(i)?.setEnabled(true);
    }
    this.respawnAtCheckpoint();
  }

  public stepFixed(dt: number, input: PhysicsInput): PhysicsStepEvents {
    const events: PhysicsStepEvents = {
      landed: false,
      landingSpeed: 0,
      jumped: false,
      bounced: false,
      boosted: false,
      collidedIntensity: 0,
      collectedGems: 0,
      collectedSecret: false,
      activatedPowerup: null,
      shieldAbsorbed: false,
      activatedCheckpoint: null,
      reachedFinish: false,
      fell: false,
      impactPos: null,
    };

    const st = this.state;
    st.prevRenderX = st.x;
    st.prevRenderY = st.y;
    st.prevRenderZ = st.z;

    if (!this.rapierWorld || !this.marbleBody || !this.marbleCollider) {
      return events;
    }

    // Sync back any external test-harness state overrides (position / velocity) into Rapier body
    if (
      st.x !== this.lastSyncedPos.x ||
      st.y !== this.lastSyncedPos.y ||
      st.z !== this.lastSyncedPos.z
    ) {
      this.marbleBody.setTranslation({ x: st.x, y: st.y, z: st.z }, true);
    }
    if (
      st.vx !== this.lastSyncedVel.vx ||
      st.vy !== this.lastSyncedVel.vy ||
      st.vz !== this.lastSyncedVel.vz
    ) {
      this.marbleBody.setLinvel({ x: st.vx, y: st.vy, z: st.vz }, true);
    }

    this.simTime += dt;
    const wasGrounded = st.grounded;
    const preVel = this.marbleBody.linvel();
    const preLandingVy = preVel.y;

    if (st.speedBoostRemaining > 0) st.speedBoostRemaining = Math.max(0, st.speedBoostRemaining - dt);
    if (st.magnetRemaining > 0) st.magnetRemaining = Math.max(0, st.magnetRemaining - dt);
    if (this.shieldCooldown > 0) this.shieldCooldown = Math.max(0, this.shieldCooldown - dt);

    // 1. Update kinematic moving bridges, elevators, rotating discs, breakables & disappearing slabs
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      seg.prevX = seg.x;
      seg.prevY = seg.y;
      seg.prevZ = seg.z;

      if (seg.spec.moveAmp && seg.spec.moveFreq) {
        const off = Math.sin(this.simTime * seg.spec.moveFreq + (seg.spec.movePhase ?? 0)) * seg.spec.moveAmp;
        if (seg.spec.moveAxis === 'x') seg.x = seg.spec.x + off;
        else if (seg.spec.moveAxis === 'y') seg.y = seg.spec.y + off;
        else seg.z = seg.spec.z + off;
      }

      if (seg.spec.isRotatingDisc) {
        seg.discAngle = (seg.discAngle + (seg.spec.discSpinSpeed ?? 1.2) * dt) % (Math.PI * 2);
      }

      if (seg.spec.isDisappearing) {
        const period = seg.spec.disappearPeriod ?? 4.6;
        const tNorm = ((this.simTime + (seg.spec.disappearPhase ?? 0)) % period) / period;
        seg.disappearState = tNorm < 0.52 ? 'solid' : tNorm < 0.68 ? 'warning' : 'gone';
      }

      if (seg.breakTriggered && !seg.broken) {
        seg.breakTimer += dt;
        if (seg.breakTimer >= 0.65) {
          seg.broken = true;
        }
      }
      if (seg.broken && seg.fallOffset > -20) {
        seg.fallOffset -= 14 * dt;
      }

      seg.dx = seg.x - seg.prevX;
      seg.dy = seg.y - seg.prevY;
      seg.dz = seg.z - seg.prevZ;

      const sr = this.segRapier.get(i);
      if (sr) {
        const active = !seg.broken && seg.disappearState !== 'gone';
        for (const c of sr.colliders) {
          if (c.isEnabled() !== active) c.setEnabled(active);
        }
        if (seg.spec.moveAmp && seg.spec.moveFreq) {
          sr.body.setNextKinematicTranslation({ x: seg.x, y: seg.y, z: seg.z });
        }
        if (seg.spec.isRotatingDisc) {
          sr.body.setNextKinematicRotation(eulerToRapierQuat(seg.discAngle, 0, 0));
        }
      }
    }

    // Carry marble cleanly on moving/rotating kinematic track pieces
    if (st.grounded && st.standingSegIdx >= 0) {
      const standing = this.segments[st.standingSegIdx];
      if (standing && !standing.broken && standing.disappearState !== 'gone') {
        if (standing.dx !== 0 || standing.dy !== 0 || standing.dz !== 0) {
          const curP = this.marbleBody.translation();
          this.marbleBody.setTranslation(
            { x: curP.x + standing.dx, y: curP.y + standing.dy, z: curP.z + standing.dz },
            true
          );
        }
        if (standing.spec.isRotatingDisc) {
          const w = standing.spec.discSpinSpeed ?? 1.2;
          const curP = this.marbleBody.translation();
          const rx = curP.x - standing.x;
          const rz = curP.z - standing.z;
          this.marbleBody.setTranslation(
            { x: curP.x - w * rz * dt, y: curP.y, z: curP.z + w * rx * dt },
            true
          );
        }
      }
    }

    // 2. Update Kinematic Obstacles & Sync Rapier Colliders
    const useShieldSensor = st.hasShield || this.shieldCooldown > 0;
    if (useShieldSensor !== this.lastShieldMode) {
      this.lastShieldMode = useShieldSensor;
      for (const or of this.obsRapier.values()) {
        for (const c of or.colliders) c.setSensor(useShieldSensor);
      }
    }

    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      const k = ob.spec.kind;
      const or = this.obsRapier.get(i);

      if (k === 'rotating_bar' || k === 'spinning_hammer' || k === 'spinning_wheel' || k === 'rotating_gate') {
        ob.angle = (ob.spec.phase + this.simTime * ob.spec.speed) % (Math.PI * 2);
        if (or) {
          if (k === 'spinning_wheel') {
            const rq = eulerToRapierQuat(ob.spec.yawRad, 0, ob.angle);
            or.body.setNextKinematicRotation(rq);
          } else {
            or.body.setNextKinematicRotation(eulerToRapierQuat(-ob.angle, 0, 0));
          }
        }
      } else if (k === 'pendulum') {
        ob.pendulumAngle = Math.sin(this.simTime * ob.spec.speed + ob.spec.phase) * 1.05;
        const rodLen = ob.spec.length;
        const rX = Math.cos(ob.spec.yawRad);
        const rZ = -Math.sin(ob.spec.yawRad);
        const lateral = Math.sin(ob.pendulumAngle) * rodLen;
        const drop = Math.cos(ob.pendulumAngle) * rodLen;
        ob.bobX = ob.spec.x + rX * lateral;
        ob.bobY = ob.spec.y - drop;
        ob.bobZ = ob.spec.z + rZ * lateral;
        or?.body.setNextKinematicTranslation({ x: ob.bobX, y: ob.bobY, z: ob.bobZ });
      } else if (k === 'sliding_block' || k === 'rolling_boulder' || k === 'moving_wall') {
        const amp = ob.spec.amp ?? 2.4;
        ob.slideOffset = Math.sin(this.simTime * ob.spec.speed + ob.spec.phase) * amp;
        const rX = Math.cos(ob.spec.yawRad);
        const rZ = -Math.sin(ob.spec.yawRad);
        ob.bobX = ob.spec.x + rX * ob.slideOffset;
        ob.bobY = ob.spec.y;
        ob.bobZ = ob.spec.z + rZ * ob.slideOffset;
        if (k === 'rolling_boulder') {
          ob.angle = (ob.slideOffset / Math.max(0.5, ob.spec.radius)) * 1.2;
        }
        or?.body.setNextKinematicTranslation({ x: ob.bobX, y: ob.bobY, z: ob.bobZ });
      } else if (k === 'falling_rock') {
        const cycle = ((this.simTime * ob.spec.speed + ob.spec.phase) % 3.2) / 3.2;
        const dropHeight = cycle < 0.65 ? (1 - cycle / 0.65) * 12 : 0;
        ob.bobX = ob.spec.x;
        ob.bobY = ob.spec.y + dropHeight;
        ob.bobZ = ob.spec.z;
        or?.body.setNextKinematicTranslation({ x: ob.bobX, y: ob.bobY, z: ob.bobZ });
      }
    }

    // 3. Camera-Relative Rolling Torque + Traction Drive on Dynamic Rapier RigidBody
    const camYaw = input.cameraYawRad ?? st.courseYawRad;
    const fwdX = Math.sin(camYaw);
    const fwdZ = Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    let driveX = fwdX * input.moveZ + rightX * input.moveX;
    let driveZ = fwdZ * input.moveZ + rightZ * input.moveX;
    const driveMag = Math.hypot(driveX, driveZ);
    if (driveMag > 1e-4) {
      const clampMag = Math.min(1, driveMag);
      driveX = (driveX / driveMag) * clampMag;
      driveZ = (driveZ / driveMag) * clampMag;
    }

    const activeSegSpec =
      st.standingSegIdx >= 0 ? this.segments[st.standingSegIdx]?.spec : this.segments[0].spec;
    const surfProfile = getSurfaceProfile(activeSegSpec, this.worldStyle);

    // Apply physical linear damping & friction matching current track surface (ice vs stone vs wood)
    this.marbleBody.setLinearDamping(st.grounded ? surfProfile.drag : 0.12);
    this.marbleCollider.setFriction(st.grounded ? surfProfile.friction : 0.25);

    const mass = this.marbleBody.mass();
    const boostMult = st.speedBoostRemaining > 0 ? 1.42 : 1.0;
    const accel = (st.grounded ? surfProfile.accel : 11.8) * boostMult;

    if (driveMag > 1e-4) {
      let ix = driveX;
      let iy = 0;
      let iz = driveZ;
      if (st.grounded) {
        const n = st.surfaceNormal;
        const dotN = driveX * n.x + driveZ * n.z;
        ix = driveX - dotN * n.x;
        iy = -dotN * n.y;
        iz = driveZ - dotN * n.z;
      }
      const len = Math.hypot(ix, iy, iz) || 1;
      const impScale = (accel * driveMag * dt * mass) / len;
      this.marbleBody.applyImpulse({ x: ix * impScale, y: iy * impScale, z: iz * impScale }, true);

      // Apply authentic rolling torque around tangent axis perpendicular to drive direction
      const torqueScale = accel * driveMag * dt * mass * MARBLE_RADIUS * 0.72;
      this.marbleBody.applyTorqueImpulse(
        { x: (iz / len) * torqueScale, y: 0, z: (-ix / len) * torqueScale },
        true
      );
    }

    // Magnet obstacle magnetic pull field
    const posNow = this.marbleBody.translation();
    for (const ob of this.obstacles) {
      if (ob.spec.kind !== 'magnet_node') continue;
      const dx = ob.x - posNow.x;
      const dz = ob.z - posNow.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.3 && dist < 7.5 && Math.abs(ob.y - posNow.y) < 3.5) {
        const pull = ((7.5 - dist) / 7.5) * 12.5 * dt * mass;
        this.marbleBody.applyImpulse({ x: (dx / dist) * pull, y: 0, z: (dz / dist) * pull }, true);
      }
    }

    // Jump impulse
    if (st.grounded) st.coyoteTimer = 0.1;
    else st.coyoteTimer = Math.max(0, st.coyoteTimer - dt);

    if (input.jumpRequested && (st.grounded || st.coyoteTimer > 0)) {
      const vNow = this.marbleBody.linvel();
      this.marbleBody.setLinvel({ x: vNow.x, y: 11.8, z: vNow.z }, true);
      st.grounded = false;
      st.coyoteTimer = 0;
      events.jumped = true;
    }

    // 4. Advance Rapier Fixed Physics Step
    this.rapierWorld.step();

    // 5. Read Simulated RigidBody Pose & Velocity + Detect Ground Contact & Track Events
    const rPos = this.marbleBody.translation();
    const rRot = this.marbleBody.rotation();
    let rVel = this.marbleBody.linvel();
    let rAng = this.marbleBody.angvel();

    // Stop micro-jitter when resting motionless on flat ground
    if (driveMag < 0.05 && Math.hypot(rVel.x, rVel.z) < 0.05 && Math.abs(rVel.y) < 0.12 && st.grounded && Math.abs(st.surfaceNormal.y) > 0.996) {
      rVel = { x: 0, y: 0, z: 0 };
      rAng = { x: 0, y: 0, z: 0 };
      this.marbleBody.setLinvel(rVel, true);
      this.marbleBody.setAngvel(rAng, true);
    }

    st.x = rPos.x;
    st.y = rPos.y;
    st.z = rPos.z;
    st.vx = rVel.x;
    st.vy = rVel.y;
    st.vz = rVel.z;
    st.qx = rRot.x;
    st.qy = rRot.y;
    st.qz = rRot.z;
    st.qw = rRot.w;
    st.angVelX = rAng.x;
    st.angVelY = rAng.y;
    st.angVelZ = rAng.z;
    st.speed = Math.hypot(rVel.x, rVel.y, rVel.z);

    // Downward Raycast against Track Colliders for ground contact, surface telemetry, shadow, checkpoints & pads
    const downRay = new RAPIER.Ray({ x: rPos.x, y: rPos.y, z: rPos.z }, { x: 0, y: -1, z: 0 });
    const rayHit = this.rapierWorld.castRayAndGetNormal(
      downRay,
      MARBLE_RADIUS + 4.5,
      true,
      undefined,
      undefined,
      this.marbleCollider
    );

    st.grounded = false;
    st.standingSegIdx = -1;
    st.surfaceKind = null;
    st.surfaceMaterial = null;
    st.groundShadowY = null;

    if (rayHit) {
      const segIdx = this.colliderHandleToSegIdx.get(rayHit.collider.handle);
      if (segIdx !== undefined) {
        const hitDist = rayHit.timeOfImpact;
        st.groundShadowY = rPos.y - hitDist + 0.03;

        if (hitDist <= MARBLE_RADIUS + 0.12 && rVel.y <= 3.5) {
          const seg = this.segments[segIdx];
          const sp = seg.spec;
          const prof = getSurfaceProfile(sp, this.worldStyle);

          st.surfaceNormal = { x: rayHit.normal.x, y: rayHit.normal.y, z: rayHit.normal.z };

          if (sp.kind === 'bounce_pad') {
            this.marbleBody.setLinvel({ x: rVel.x, y: Math.max(rVel.y, 14.8), z: rVel.z }, true);
            events.bounced = true;
          } else {
            st.grounded = true;
            st.standingSegIdx = segIdx;
            st.furthestSegIdx = Math.max(st.furthestSegIdx, segIdx);
            st.surfaceKind = sp.kind;
            st.surfaceMaterial = prof.mat;
            st.courseYawRad = sp.yawRad;

            if (!wasGrounded && preLandingVy < -4.2) {
              events.collidedIntensity = Math.max(events.collidedIntensity, Math.min(1, Math.abs(preLandingVy) / 15));
              events.impactPos = { x: rPos.x, y: rPos.y - MARBLE_RADIUS, z: rPos.z };
            }
            if (sp.isBreakable) seg.breakTriggered = true;
            if (prof.mat === 'lava' && sp.kind !== 'boost_pad' && !st.hasShield) {
              this.marbleBody.setLinvel({ x: rVel.x, y: Math.max(rVel.y, 7.2), z: rVel.z }, true);
              events.bounced = true;
            }
            if (sp.kind === 'boost_pad') {
              const [bx, by, bz] = localToWorldVec(0, 0, 1, sp.yawRad, sp.pitchRad, sp.rollRad);
              const speedFwd = rVel.x * bx + rVel.y * by + rVel.z * bz;
              if (speedFwd < 24) {
                const bImp = 42 * dt * mass;
                this.marbleBody.applyImpulse({ x: bx * bImp, y: by * bImp, z: bz * bImp }, true);
                events.boosted = true;
              }
            }
            if (sp.isCheckpoint && st.checkpointIdx < segIdx) {
              st.checkpointIdx = segIdx;
              st.checkpointX = seg.x;
              st.checkpointY = seg.y + sp.thickness * 0.5 + MARBLE_RADIUS + 0.08;
              st.checkpointZ = seg.z;
              st.checkpointYaw = sp.yawRad;
              events.activatedCheckpoint = segIdx;
            }
            if (sp.isFinish && !this.hitFinish) {
              this.hitFinish = true;
              events.reachedFinish = true;
            }
          }
        }
      }
    }

    if (st.grounded && !wasGrounded) {
      events.landed = true;
      events.landingSpeed = Math.abs(preLandingVy);
      events.impactPos = { x: rPos.x, y: rPos.y - MARBLE_RADIUS, z: rPos.z };
    }

    // 6. Inspect Rapier Obstacle Collisions / Shield Absorbs
    for (const [i, or] of this.obsRapier.entries()) {
      const ob = this.obstacles[i];
      let hit = false;
      for (const col of or.colliders) {
        if (useShieldSensor) {
          if (this.rapierWorld.intersectionPair(this.marbleCollider, col)) {
            hit = true;
            break;
          }
        } else {
          this.rapierWorld.contactPair(this.marbleCollider, col, () => {
            hit = true;
          });
          if (hit) break;
        }
      }

      if (hit) {
        if (st.hasShield) {
          st.hasShield = false;
          this.shieldCooldown = 0.6;
          events.shieldAbsorbed = true;
          events.collidedIntensity = 0.35;
          events.impactPos = { x: st.x, y: st.y, z: st.z };
        } else if (this.shieldCooldown <= 0) {
          if (ob.spec.kind === 'bouncer') {
            events.bounced = true;
          }
          events.collidedIntensity = Math.max(events.collidedIntensity, 0.85);
          events.impactPos = { x: st.x, y: st.y, z: st.z };
        }
      }
    }

    // 7. Collectible Gem Pickups & Magnet Attraction
    for (let i = 0; i < this.gems.length; i++) {
      const g = this.gems[i];
      if (g.collected) continue;
      const dx = st.x - g.x;
      const dy = st.y - g.y;
      const dz = st.z - g.z;
      const d = Math.hypot(dx, dy, dz);
      const gc = this.gemSensors.get(i);

      if (st.magnetRemaining > 0 && d > 0.1 && d < 9.5) {
        const pullStep = Math.min(d, (16.5 - d * 0.8) * dt);
        g.x += (dx / d) * pullStep;
        g.y += (dy / d) * pullStep;
        g.z += (dz / d) * pullStep;
        gc?.parent()?.setTranslation({ x: g.x, y: g.y, z: g.z }, true);
      }

      if ((gc && this.rapierWorld.intersectionPair(this.marbleCollider, gc)) || d < MARBLE_RADIUS + 0.72) {
        g.collected = true;
        gc?.setEnabled(false);
        events.collectedGems += g.spec.value;
        if (g.spec.isSecret) events.collectedSecret = true;
      }
    }

    // 8. Power-Up Orbs (Speed Boost, Magnet, Shield) via Rapier Sensors
    for (let i = 0; i < this.powerups.length; i++) {
      const p = this.powerups[i];
      if (p.collected) continue;
      const pc = this.powerupSensors.get(i);
      const dist = Math.hypot(st.x - p.spec.x, st.y - p.spec.y, st.z - p.spec.z);
      if ((pc && this.rapierWorld.intersectionPair(this.marbleCollider, pc)) || dist < MARBLE_RADIUS + 0.8) {
        p.collected = true;
        pc?.setEnabled(false);
        events.activatedPowerup = p.spec.kind;
        if (p.spec.kind === 'speed') {
          st.speedBoostRemaining = 6.5;
        } else if (p.spec.kind === 'magnet') {
          st.magnetRemaining = 9.0;
        } else if (p.spec.kind === 'shield') {
          st.hasShield = true;
        }
      }
    }

    // Sync final simulated values back for external inspection & next step delta detection
    const fPos = this.marbleBody.translation();
    const fVel = this.marbleBody.linvel();
    st.x = fPos.x;
    st.y = fPos.y;
    st.z = fPos.z;
    st.vx = fVel.x;
    st.vy = fVel.y;
    st.vz = fVel.z;
    this.lastSyncedPos = { x: st.x, y: st.y, z: st.z };
    this.lastSyncedVel = { vx: st.vx, vy: st.vy, vz: st.vz };

    if (st.y < this.fallFloorY) {
      events.fell = true;
    }

    return events;
  }

  public getProgressPct(): number {
    if (this.segments.length <= 1) return 100;
    return Math.max(0, Math.min(100, Math.round((this.state.furthestSegIdx / (this.segments.length - 1)) * 100)));
  }

  public getDistanceRemaining(): number {
    const fin = this.segments[this.segments.length - 1];
    if (!fin) return 0;
    return Math.max(0, Math.round(Math.hypot(fin.x - this.state.x, fin.z - this.state.z)));
  }

  public getDistanceCovered(): number {
    const fin = this.segments[this.segments.length - 1];
    if (!fin) return 0;
    const total = Math.max(1, Math.hypot(fin.x - this.segments[0].spec.x, fin.z - this.segments[0].spec.z));
    const rem = this.getDistanceRemaining();
    return Math.max(0, Math.round(total - rem));
  }

  public dispose(): void {
    this.segRapier.clear();
    this.obsRapier.clear();
    this.colliderHandleToSegIdx.clear();
    this.gemSensors.clear();
    this.powerupSensors.clear();
    if (this.rapierWorld) {
      this.rapierWorld.free();
      this.rapierWorld = null;
    }
    this.marbleBody = null;
    this.marbleCollider = null;
  }
}
