import RAPIER from '@dimforge/rapier3d-compat';
import type { SimBarrier, SimCoin } from '../engine/MathRunnerSimulation.js';

export interface PhysicsContactResult {
  grounded: boolean;
  hitBarrierIndices: number[];
  collectedCoinIds: number[];
}

/**
 * Rapier3D physics world for MathBot Rush 3D.
 * Manages fixed-timestep rigid bodies, ground contact, obstacle colliders,
 * sliding capsule resizing, and collectible sensors synchronized with Babylon.js.
 */
export class MathRunnerPhysics {
  private world: RAPIER.World;
  private robotBody: RAPIER.RigidBody;
  private robotCollider: RAPIER.Collider;
  private groundCollider: RAPIER.Collider;
  private barrierColliders: Array<{ index: number; collider: RAPIER.Collider; body: RAPIER.RigidBody }> = [];
  private coinSensors: Array<{ id: number; collider: RAPIER.Collider; body: RAPIER.RigidBody }> = [];
  private isSlideShape = false;
  private disposed = false;

  private constructor(world: RAPIER.World) {
    this.world = world;
    this.world.timestep = 1 / 60;

    // Static ground slab along the entire racing track
    const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.25, 450));
    const groundDesc = RAPIER.ColliderDesc.cuboid(12, 0.25, 650)
      .setFriction(0.75)
      .setRestitution(0.05);
    this.groundCollider = world.createCollider(groundDesc, groundBody);

    // Kinematic position-based robot body for crisp lane/jump/slide control + Rapier intersection checks
    const robotDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.95, 0);
    this.robotBody = world.createRigidBody(robotDesc);
    const colDesc = RAPIER.ColliderDesc.capsule(0.55, 0.36)
      .setFriction(0.4)
      .setRestitution(0.05)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    this.robotCollider = world.createCollider(colDesc, this.robotBody);
  }

  public static async create(): Promise<MathRunnerPhysics | null> {
    try {
      await RAPIER.init();
      const world = new RAPIER.World({ x: 0, y: -32, z: 0 });
      return new MathRunnerPhysics(world);
    } catch {
      return null;
    }
  }

  public syncCourseObjects(barriers: readonly SimBarrier[], coins: readonly SimCoin[]): void {
    if (this.disposed) return;

    for (const b of this.barrierColliders) {
      this.world.removeRigidBody(b.body);
    }
    this.barrierColliders = [];

    for (const c of this.coinSensors) {
      this.world.removeRigidBody(c.body);
    }
    this.coinSensors = [];

    const laneX = [-3.8, 0, 3.8];
    for (let i = 0; i < barriers.length; i++) {
      const bar = barriers[i];
      const bx = laneX[bar.lane] ?? 0;
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(bx, 0.65, bar.z)
      );
      const col = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(1.15, 0.65, 0.35).setRestitution(0.25),
        body
      );
      this.barrierColliders.push({ index: i, collider: col, body });
    }

    for (const coin of coins) {
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(coin.x, coin.y, coin.z)
      );
      const col = this.world.createCollider(
        RAPIER.ColliderDesc.ball(coin.isCrystal ? 0.85 : 0.72).setSensor(true),
        body
      );
      this.coinSensors.push({ id: coin.id, collider: col, body });
    }
  }

  public step(x: number, y: number, z: number, sliding: boolean): PhysicsContactResult {
    if (this.disposed) {
      return { grounded: y <= 0.05, hitBarrierIndices: [], collectedCoinIds: [] };
    }

    if (sliding !== this.isSlideShape) {
      this.isSlideShape = sliding;
      this.world.removeCollider(this.robotCollider, false);
      const colDesc = sliding
        ? RAPIER.ColliderDesc.capsule(0.22, 0.34).setFriction(0.2)
        : RAPIER.ColliderDesc.capsule(0.55, 0.36).setFriction(0.4);
      this.robotCollider = this.world.createCollider(colDesc, this.robotBody);
    }

    const centerY = y + (sliding ? 0.56 : 0.92);
    this.robotBody.setNextKinematicTranslation({ x, y: centerY, z });
    this.world.step();

    const hitBarrierIndices: number[] = [];
    for (const b of this.barrierColliders) {
      if (this.world.intersectionPair(this.robotCollider, b.collider)) {
        hitBarrierIndices.push(b.index);
      }
    }

    const collectedCoinIds: number[] = [];
    for (const c of this.coinSensors) {
      if (this.world.intersectionPair(this.robotCollider, c.collider)) {
        collectedCoinIds.push(c.id);
      }
    }

    const grounded =
      y <= 0.05 || this.world.intersectionPair(this.robotCollider, this.groundCollider);

    return { grounded, hitBarrierIndices, collectedCoinIds };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.barrierColliders = [];
    this.coinSensors = [];
    this.world.free();
  }
}
