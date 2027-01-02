import {
  Color4,
  DynamicTexture,
  ParticleSystem,
  Scene,
  Vector3,
} from '@babylonjs/core';

function createSoftParticleTex(scene: Scene, name: string, colorRgb: string): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 64, height: 64 }, scene, false);
  tex.hasAlpha = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, `rgba(${colorRgb}, 0.95)`);
  g.addColorStop(0.5, `rgba(${colorRgb}, 0.45)`);
  g.addColorStop(1, `rgba(${colorRgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();
  tex.update();
  return tex;
}

/**
 * Pooled GPU/CPU particle manager for footprints, takeoff/landing dust,
 * golden coin collection bursts, obstacle impact debris, and drifting forest leaves.
 */
export class RunnerParticleEffects {
  private dustTex: DynamicTexture;
  private goldTex: DynamicTexture;
  private dustSystem: ParticleSystem;
  private sparkleSystem: ParticleSystem;
  private leavesSystem: ParticleSystem;
  private stepTimer = 0;

  constructor(private scene: Scene, hasGl: boolean) {
    this.dustTex = createSoftParticleTex(scene, 'srDustTex', '214, 198, 172');
    this.goldTex = createSoftParticleTex(scene, 'srGoldSparkTex', '255, 224, 118');

    this.dustSystem = new ParticleSystem('runnerDustPS', 110, scene);
    this.dustSystem.particleTexture = this.dustTex;
    this.dustSystem.minSize = 0.14;
    this.dustSystem.maxSize = 0.36;
    this.dustSystem.minLifeTime = 0.28;
    this.dustSystem.maxLifeTime = 0.55;
    this.dustSystem.emitRate = 0;
    this.dustSystem.gravity = new Vector3(0, -2.5, -6);
    this.dustSystem.direction1 = new Vector3(-0.7, 0.6, -2.4);
    this.dustSystem.direction2 = new Vector3(0.7, 1.3, -1.2);
    this.dustSystem.minEmitPower = 1.2;
    this.dustSystem.maxEmitPower = 2.6;
    this.dustSystem.color1 = new Color4(0.84, 0.78, 0.68, 0.55);
    this.dustSystem.color2 = new Color4(0.68, 0.62, 0.52, 0.35);
    this.dustSystem.colorDead = new Color4(0.55, 0.5, 0.44, 0);

    this.sparkleSystem = new ParticleSystem('coinSparklePS', 120, scene);
    this.sparkleSystem.particleTexture = this.goldTex;
    this.sparkleSystem.minSize = 0.12;
    this.sparkleSystem.maxSize = 0.3;
    this.sparkleSystem.minLifeTime = 0.28;
    this.sparkleSystem.maxLifeTime = 0.52;
    this.sparkleSystem.emitRate = 0;
    this.sparkleSystem.gravity = new Vector3(0, -4.5, 0);
    this.sparkleSystem.direction1 = new Vector3(-2.4, 1.6, -1.5);
    this.sparkleSystem.direction2 = new Vector3(2.4, 3.6, 1.5);
    this.sparkleSystem.minEmitPower = 2.0;
    this.sparkleSystem.maxEmitPower = 4.2;
    this.sparkleSystem.color1 = new Color4(1.0, 0.88, 0.32, 0.95);
    this.sparkleSystem.color2 = new Color4(0.45, 0.88, 1.0, 0.85);
    this.sparkleSystem.colorDead = new Color4(1.0, 0.84, 0.3, 0);

    // Subtle floating sunlit leaves / atmospheric forest motes
    this.leavesSystem = new ParticleSystem('ambientLeavesPS', 55, scene);
    this.leavesSystem.particleTexture = this.goldTex;
    this.leavesSystem.emitter = new Vector3(0, 6.5, 16);
    this.leavesSystem.minEmitBox = new Vector3(-12, 0, -8);
    this.leavesSystem.maxEmitBox = new Vector3(12, 3.5, 22);
    this.leavesSystem.minSize = 0.08;
    this.leavesSystem.maxSize = 0.18;
    this.leavesSystem.minLifeTime = 2.8;
    this.leavesSystem.maxLifeTime = 4.6;
    this.leavesSystem.emitRate = hasGl ? 10 : 0;
    this.leavesSystem.gravity = new Vector3(0.45, -0.95, -2.5);
    this.leavesSystem.direction1 = new Vector3(-0.6, -0.4, -1.5);
    this.leavesSystem.direction2 = new Vector3(0.8, 0.2, -0.4);
    this.leavesSystem.color1 = new Color4(0.68, 0.88, 0.42, 0.55);
    this.leavesSystem.color2 = new Color4(1.0, 0.86, 0.48, 0.45);
    this.leavesSystem.colorDead = new Color4(0.55, 0.72, 0.35, 0);

    if (hasGl) {
      this.dustSystem.start();
      this.sparkleSystem.start();
      this.leavesSystem.start();
    }
  }

  public updateFootsteps(dt: number, grounded: boolean, speed: number, runnerX: number): void {
    if (!grounded) return;
    this.stepTimer += dt * (speed / 22);
    if (this.stepTimer >= 0.26) {
      this.stepTimer = 0;
      this.dustSystem.emitter = new Vector3(runnerX, 0.08, -0.2);
      this.dustSystem.manualEmitCount = 4;
    }
  }

  public emitJumpTakeoff(x: number): void {
    this.dustSystem.emitter = new Vector3(x, 0.1, 0);
    this.dustSystem.manualEmitCount = 14;
  }

  public emitLanding(x: number): void {
    this.dustSystem.emitter = new Vector3(x, 0.12, 0);
    this.dustSystem.manualEmitCount = 18;
  }

  public emitCollectBurst(x: number, y: number, z: number, rare = false): void {
    this.sparkleSystem.emitter = new Vector3(x, y, z);
    this.sparkleSystem.manualEmitCount = rare ? 28 : 16;
  }

  public emitImpactBurst(x: number, y: number): void {
    this.dustSystem.emitter = new Vector3(x, y + 0.7, 0.3);
    this.dustSystem.manualEmitCount = 26;
  }

  public dispose(): void {
    this.dustSystem.dispose();
    this.sparkleSystem.dispose();
    this.leavesSystem.dispose();
    this.dustTex.dispose();
    this.goldTex.dispose();
  }
}
