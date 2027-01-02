import RAPIER from '@dimforge/rapier3d-compat';
import type { ObstacleKind } from '../types.js';

export interface ActiveObstacleBody {
  id: number;
  kind: ObstacleKind;
  x: number;
  z: number;
}

export interface ActivePickupBody {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface RunnerStepResult {
  grounded: boolean;
  groundY: number;
  hitObstacleIds: number[];
  collectedPickupIds: number[];
}

export interface PhysicsDebugSnapshot {
  initialized: boolean;
  playerPos: { x: number; y: number; z: number };
  capsuleHalfHeight: number;
  capsuleRadius: number;
  grounded: boolean;
  groundY: number;
  activeObstacles: number;
  activePickups: number;
  lastCollisionLog: string[];
}

/**
 * Real Rapier3D fixed-timestep physics world for Stratos Runner 3D.
 * Fixes Rapier Kinematic<->Fixed pair detection by explicitly setting
 * ActiveCollisionTypes.ALL and matching solid obstacle contactPair() vs sensor intersectionPair().
 */
export class RunnerPhysics {
  public static readonly GRAVITY = -38;
  public static readonly JUMP_VELOCITY = 14.8;
  public static readonly SLIDE_DROP_ACCEL = -58;

  private world: RAPIER.World;
  private runnerBody: RAPIER.RigidBody;
  private runnerCollider: RAPIER.Collider;
  private roadCollider: RAPIER.Collider;
  private obsMap = new Map<number, { body: RAPIER.RigidBody; collider: RAPIER.Collider; spec: { hx: number; hy: number; hz: number; cy: number } }>();
  private pickupMap = new Map<number, { body: RAPIER.RigidBody; collider: RAPIER.Collider; radius: number }>();
  private triggeredObs = new Set<number>();
  private triggeredPickups = new Set<number>();
  private accumulator = 0;
  private isSlideShape = false;
  private disposed = false;

  // Development diagnostics state
  private lastGrounded = true;
  private lastGroundY = 0;
  private lastPlayerPos = { x: 0, y: 0.9, z: 0 };
  private collisionLog: string[] = [];

  private constructor(world: RAPIER.World) {
    this.world = world;
    this.world.timestep = 1 / 60;

    // Continuous bridge/road collider at y = 0 (halfHeight 0.25 centered at -0.25)
    const roadBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.25, 80));
    const roadDesc = RAPIER.ColliderDesc.cuboid(5.2, 0.25, 220)
      .setFriction(0.85)
      .setRestitution(0.0)
      .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL);
    this.roadCollider = world.createCollider(roadDesc, roadBody);

    // Kinematic position-based runner capsule with ALL collision types enabled so Kinematic<->Fixed fires reliably
    const rBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.88, 0);
    this.runnerBody = world.createRigidBody(rBodyDesc);
    const rColDesc = RAPIER.ColliderDesc.capsule(0.54, 0.34)
      .setFriction(0.4)
      .setRestitution(0.0)
      .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    this.runnerCollider = world.createCollider(rColDesc, this.runnerBody);
  }

  public static async create(): Promise<RunnerPhysics | null> {
    try {
      await RAPIER.init();
      const world = new RAPIER.World({ x: 0, y: RunnerPhysics.GRAVITY, z: 0 });
      return new RunnerPhysics(world);
    } catch {
      return null;
    }
  }

  private setRunnerShape(sliding: boolean): void {
    if (this.isSlideShape === sliding || this.disposed) return;
    this.isSlideShape = sliding;
    this.world.removeCollider(this.runnerCollider, false);
    const colDesc = (sliding
      ? RAPIER.ColliderDesc.capsule(0.2, 0.28)
      : RAPIER.ColliderDesc.capsule(0.54, 0.34)
    )
      .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    this.runnerCollider = this.world.createCollider(colDesc, this.runnerBody);
  }

  public getObstacleColliderSpec(kind: ObstacleKind): { hx: number; hy: number; hz: number; cy: number } {
    switch (kind) {
      case 'low':
        return { hx: 1.15, hy: 0.44, hz: 0.42, cy: 0.44 };
      case 'bridge_gap':
        return { hx: 1.15, hy: 0.42, hz: 0.92, cy: 0.38 };
      case 'overhead':
        // High wooden arch beam clears crouched capsule (top ~ 0.96m) while blocking standing runner (top ~ 1.76m)
        return { hx: 1.25, hy: 0.52, hz: 0.38, cy: 2.02 };
      case 'gear':
        return { hx: 0.88, hy: 0.78, hz: 0.44, cy: 0.84 };
      case 'moving_gate':
        return { hx: 1.15, hy: 0.72, hz: 0.34, cy: 0.74 };
      case 'energy_barrier':
        return { hx: 1.15, hy: 1.15, hz: 0.34, cy: 1.15 };
      case 'crystal_cluster':
        return { hx: 1.05, hy: 1.12, hz: 0.52, cy: 1.12 };
      case 'tall':
      case 'boulder':
      default:
        return { hx: 1.08, hy: 1.15, hz: 0.58, cy: 1.15 };
    }
  }

  public step(
    dt: number,
    runnerX: number,
    runnerY: number,
    sliding: boolean,
    obstacles: readonly ActiveObstacleBody[],
    pickups: readonly ActivePickupBody[]
  ): RunnerStepResult {
    if (this.disposed) {
      return { grounded: runnerY <= 0.02, groundY: 0, hitObstacleIds: [], collectedPickupIds: [] };
    }

    this.setRunnerShape(sliding);
    const centerY = runnerY + (sliding ? 0.48 : 0.88);
    this.lastPlayerPos = { x: runnerX, y: centerY, z: 0 };
    // Synchronize Rapier runner body directly with Babylon frame position (zero 1-frame kinematic lag)
    this.runnerBody.setTranslation({ x: runnerX, y: centerY, z: 0 }, true);
    this.runnerBody.setNextKinematicTranslation({ x: runnerX, y: centerY, z: 0 });

    // Sync active obstacle colliders in nearby corridor
    const seenObs = new Set<number>();
    for (const o of obstacles) {
      if (o.z < -6 || o.z > 44) continue;
      seenObs.add(o.id);
      const spec = this.getObstacleColliderSpec(o.kind);
      const existing = this.obsMap.get(o.id);
      if (existing) {
        existing.body.setTranslation({ x: o.x, y: spec.cy, z: o.z }, true);
      } else {
        const body = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(o.x, spec.cy, o.z)
        );
        const collider = this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(spec.hx, spec.hy, spec.hz)
            .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
            .setRestitution(0.0),
          body
        );
        this.obsMap.set(o.id, { body, collider, spec });
      }
    }
    for (const [id, entry] of this.obsMap) {
      if (!seenObs.has(id)) {
        this.world.removeRigidBody(entry.body);
        this.obsMap.delete(id);
        this.triggeredObs.delete(id);
      }
    }

    // Sync collectible trigger sensors
    const seenPickups = new Set<number>();
    for (const p of pickups) {
      if (p.z < -4 || p.z > 20) continue;
      seenPickups.add(p.id);
      const existing = this.pickupMap.get(p.id);
      if (existing) {
        existing.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
      } else {
        const body = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z)
        );
        const collider = this.world.createCollider(
          RAPIER.ColliderDesc.ball(p.radius)
            .setSensor(true)
            .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL),
          body
        );
        this.pickupMap.set(p.id, { body, collider, radius: p.radius });
      }
    }
    for (const [id, entry] of this.pickupMap) {
      if (!seenPickups.has(id)) {
        this.world.removeRigidBody(entry.body);
        this.pickupMap.delete(id);
        this.triggeredPickups.delete(id);
      }
    }

    // Fixed 60 Hz simulation step
    this.accumulator = Math.min(0.1, this.accumulator + Math.max(0.001, dt));
    const fixedStep = 1 / 60;
    while (this.accumulator >= fixedStep) {
      this.world.step();
      this.accumulator -= fixedStep;
    }

    // Downward raycast specifically testing road deck stability
    const ray = new RAPIER.Ray({ x: runnerX, y: runnerY + 0.5, z: 0 }, { x: 0, y: -1, z: 0 });
    const rayHit = this.world.castRay(
      ray,
      0.65,
      true,
      undefined,
      undefined,
      this.runnerCollider,
      this.runnerBody,
      (col) => col.handle === this.roadCollider.handle
    );
    const groundY = rayHit ? Math.max(0, runnerY + 0.5 - rayHit.timeOfImpact) : 0;
    const grounded = Boolean(rayHit && runnerY <= groundY + 0.04);
    this.lastGroundY = groundY;
    this.lastGrounded = grounded;

    // Solid obstacle collision detection via Rapier contactPair (each obstacle fires strictly ONCE)
    const hitObstacleIds: number[] = [];
    for (const [id, entry] of this.obsMap) {
      if (this.triggeredObs.has(id)) continue;
      let collided = false;
      this.world.contactPair(this.runnerCollider, entry.collider, () => {
        collided = true;
      });
      if (collided) {
        this.triggeredObs.add(id);
        hitObstacleIds.push(id);
        this.pushLog(`OBS #${id} hit at z=${entry.body.translation().z.toFixed(2)}`);
      }
    }

    // Collectible sensor trigger detection via Rapier intersectionPair (fires strictly ONCE per coin)
    const collectedPickupIds: number[] = [];
    for (const [id, entry] of this.pickupMap) {
      if (this.triggeredPickups.has(id)) continue;
      if (this.world.intersectionPair(this.runnerCollider, entry.collider)) {
        this.triggeredPickups.add(id);
        collectedPickupIds.push(id);
        this.pushLog(`PICKUP #${id} collected`);
      }
    }

    return {
      grounded,
      groundY,
      hitObstacleIds,
      collectedPickupIds,
    };
  }

  private pushLog(entry: string): void {
    this.collisionLog.push(entry);
    if (this.collisionLog.length > 12) this.collisionLog.shift();
  }

  public getDebugSnapshot(): PhysicsDebugSnapshot {
    return {
      initialized: !this.disposed,
      playerPos: { ...this.lastPlayerPos },
      capsuleHalfHeight: this.isSlideShape ? 0.2 : 0.54,
      capsuleRadius: this.isSlideShape ? 0.28 : 0.34,
      grounded: this.lastGrounded,
      groundY: this.lastGroundY,
      activeObstacles: this.obsMap.size,
      activePickups: this.pickupMap.size,
      lastCollisionLog: [...this.collisionLog],
    };
  }

  public clearDynamicBodies(): void {
    if (this.disposed) return;
    for (const entry of this.obsMap.values()) this.world.removeRigidBody(entry.body);
    this.obsMap.clear();
    for (const entry of this.pickupMap.values()) this.world.removeRigidBody(entry.body);
    this.pickupMap.clear();
    this.triggeredObs.clear();
    this.triggeredPickups.clear();
    this.collisionLog = [];
  }

  public dispose(): void {
    if (this.disposed) return;
    this.clearDynamicBodies();
    this.disposed = true;
    this.world.free();
  }
}
