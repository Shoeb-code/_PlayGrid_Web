import {
  AbstractMesh,
  AnimationGroup,
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Quaternion,
  Scene,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { ROBOT_SKINS } from '../config/levels.js';
import type { RobotAnimationState, RobotSkinSpec } from '../types.js';

function damp(current: number, target: number, lambda: number, dt: number): number {
  const t = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * t;
}

/**
 * Skeletal GLB humanoid sci-fi android (/mathbot-rush/models/robot/robot.glb).
 * Replaces all primitive box/cylinder geometry with a real articulated skeletal rig,
 * PBR metallic armor/joint materials, and skeletal AnimationGroup blending.
 */
export class RobotCharacter {
  public readonly root: TransformNode;
  private modelPivot: TransformNode;
  private loadedMeshes: AbstractMesh[] = [];
  private animGroups = new Map<string, AnimationGroup>();
  private activeGroup: AnimationGroup | null = null;
  private boneNodes = new Map<string, TransformNode>();
  private attachMeshes: Mesh[] = [];

  private armorMat: PBRMaterial;
  private jointMat: PBRMaterial;
  private accentMat: PBRMaterial;
  private auraLight: PointLight;
  private shadowMat: StandardMaterial;
  private contactShadow: Mesh;

  private animTime = 0;
  private footstepAccum = 0;
  private lastFootstepHalf = 0;
  private collectPulseTimer = 0;
  private state: RobotAnimationState = 'idle';
  private stateTimer = 0;
  private currentSkin: RobotSkinSpec = ROBOT_SKINS[0];
  private disposed = false;

  constructor(private scene: Scene, private shadowGen?: ShadowGenerator | null) {
    this.root = new TransformNode('mathbot-root', scene);
    this.modelPivot = new TransformNode('mathbot-glb-pivot', scene);
    this.modelPivot.parent = this.root;
    this.modelPivot.scaling.setAll(1.42);
    // Xbot faces +Z in glTF; in Babylon left-handed space after GLTF loader root -Z flip, 0 faces +Z down the track
    this.modelPivot.rotation.y = 0;

    // Graphite black & titanium armor plating (#252A32)
    this.armorMat = new PBRMaterial('mb-glb-armor', scene);
    this.armorMat.albedoColor = Color3.FromHexString('#252A32').toLinearSpace();
    this.armorMat.metallic = 0.86;
    this.armorMat.roughness = 0.24;
    this.armorMat.clearCoat.isEnabled = true;
    this.armorMat.clearCoat.intensity = 0.72;
    this.armorMat.clearCoat.roughness = 0.14;

    // Burnt copper mechanical joints & pistons (#A75A32)
    this.jointMat = new PBRMaterial('mb-glb-joint', scene);
    this.jointMat.albedoColor = Color3.FromHexString('#A75A32').toLinearSpace();
    this.jointMat.metallic = 0.9;
    this.jointMat.roughness = 0.22;

    // Restrained glowing teal/copper energy elements
    this.accentMat = new PBRMaterial('mb-glb-accent', scene);
    this.accentMat.albedoColor = Color3.FromHexString('#29D5C5').toLinearSpace();
    this.accentMat.emissiveColor = Color3.FromHexString('#29D5C5').scale(0.55);
    this.accentMat.metallic = 0.4;
    this.accentMat.roughness = 0.16;

    this.shadowMat = new StandardMaterial('mb-contact-shadow-mat', scene);
    this.shadowMat.diffuseColor = new Color3(0.01, 0.01, 0.02);
    this.shadowMat.emissiveColor = Color3.Black();
    this.shadowMat.alpha = 0.52;
    this.shadowMat.disableLighting = true;

    this.contactShadow = MeshBuilder.CreateDisc('mb-contact-shadow', { radius: 0.78, tessellation: 24 }, scene);
    this.contactShadow.parent = this.root;
    this.contactShadow.rotation.x = Math.PI / 2;
    this.contactShadow.position.set(0, 0.025, 0);
    this.contactShadow.material = this.shadowMat;

    this.auraLight = new PointLight('mb-aura', new Vector3(0, 1.5, -0.6), scene);
    this.auraLight.parent = this.root;
    this.auraLight.intensity = 0.75;
    this.auraLight.range = 8;

    const hasGl = Boolean((scene.getEngine() as unknown as { _gl?: unknown })._gl) ||
      Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);

    if (hasGl && typeof window !== 'undefined') {
      void this.loadSkeletalGlb();
    }
    this.applySkin(this.currentSkin);
  }

  private async loadSkeletalGlb(): Promise<void> {
    try {
      const res = await SceneLoader.ImportMeshAsync('', '/mathbot-rush/models/robot/', 'robot.glb', this.scene);
      if (this.disposed) {
        res.meshes.forEach((m) => m.dispose());
        res.animationGroups.forEach((ag) => ag.dispose());
        return;
      }

      this.loadedMeshes = res.meshes;
      for (const m of res.meshes) {
        if (!m.parent) {
          m.parent = this.modelPivot;
        }
        m.isPickable = false;
        const nameLower = m.name.toLowerCase();
        const matLower = m.material?.name?.toLowerCase() ?? '';
        if (matLower.includes('joint') || nameLower.includes('joint')) {
          m.material = this.jointMat;
        } else if (m.getTotalVertices() > 0) {
          m.material = this.armorMat;
        }
        if (this.shadowGen && m.getTotalVertices() > 0) {
          this.shadowGen.addShadowCaster(m);
        }
      }

      for (const ag of res.animationGroups) {
        ag.stop();
        ag.reset();
        this.animGroups.set(ag.name.toLowerCase(), ag);
      }

      for (const tn of res.transformNodes) {
        this.boneNodes.set(tn.name, tn);
      }
      this.attachMechanicalDetails();

      this.playSkeletalState(this.state);
    } catch {
      // Keep pivot clean if asset fails to load
    }
  }

  private attachMechanicalDetails(): void {
    const head = this.boneNodes.get('mixamorig:Head');
    if (head) {
      const visor = MeshBuilder.CreateBox('mb-mech-visor', { width: 0.14, height: 0.038, depth: 0.1 }, this.scene);
      visor.parent = head;
      visor.position.set(0, 0.075, 0.085);
      visor.material = this.accentMat;
      visor.isPickable = false;
      this.attachMeshes.push(visor);
    }

    const chest = this.boneNodes.get('mixamorig:Spine2');
    if (chest) {
      const chestPlate = MeshBuilder.CreateBox('mb-mech-chest', { width: 0.24, height: 0.16, depth: 0.14 }, this.scene);
      chestPlate.parent = chest;
      chestPlate.position.set(0, 0.06, 0.045);
      chestPlate.material = this.armorMat;
      chestPlate.isPickable = false;
      this.attachMeshes.push(chestPlate);

      const core = MeshBuilder.CreateCylinder('mb-mech-core', { height: 0.04, diameter: 0.075, tessellation: 16 }, this.scene);
      core.parent = chest;
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 0.06, 0.115);
      core.material = this.accentMat;
      core.isPickable = false;
      this.attachMeshes.push(core);

      for (const side of [-1, 1]) {
        const thruster = MeshBuilder.CreateCylinder(`mb-mech-thruster-${side}`, { height: 0.16, diameterTop: 0.045, diameterBottom: 0.065, tessellation: 10 }, this.scene);
        thruster.parent = chest;
        thruster.rotation.x = -0.35;
        thruster.position.set(side * 0.085, 0.07, -0.11);
        thruster.material = this.jointMat;
        thruster.isPickable = false;
        this.attachMeshes.push(thruster);
      }
    }

    for (const sideName of ['Left', 'Right']) {
      const shoulder = this.boneNodes.get(`mixamorig:${sideName}Shoulder`);
      if (shoulder) {
        const pauldron = MeshBuilder.CreateBox(`mb-mech-pauldron-${sideName}`, { width: 0.13, height: 0.08, depth: 0.14 }, this.scene);
        pauldron.parent = shoulder;
        pauldron.position.set(sideName === 'Left' ? 0.08 : -0.08, 0.03, 0);
        pauldron.material = this.jointMat;
        pauldron.isPickable = false;
        this.attachMeshes.push(pauldron);
      }
    }
  }

  private pickAnimForState(st: RobotAnimationState): { name: string; loop: boolean; speed: number } {
    if (st === 'running' || st === 'lane_change' || st === 'collecting' || st === 'thinking') {
      return { name: 'run', loop: true, speed: 1.65 };
    }
    if (st === 'sprinting' || st === 'correct') {
      return { name: 'run', loop: true, speed: 2.15 };
    }
    if (st === 'walking') {
      return { name: 'walk', loop: true, speed: 1.2 };
    }
    if (st === 'sliding') {
      return { name: 'sneak_pose', loop: true, speed: 1.0 };
    }
    if (st === 'jumping' || st === 'landing') {
      return { name: 'run', loop: true, speed: 0.42 };
    }
    if (st === 'celebrating' || st === 'winning') {
      return { name: 'agree', loop: true, speed: 1.2 };
    }
    if (st === 'wrong' || st === 'losing') {
      return { name: 'sad_pose', loop: true, speed: 1.0 };
    }
    return { name: 'idle', loop: true, speed: 1.0 };
  }

  private playSkeletalState(st: RobotAnimationState): void {
    if (this.animGroups.size === 0) return;
    const spec = this.pickAnimForState(st);
    const next =
      this.animGroups.get(spec.name) ??
      this.animGroups.get('run') ??
      this.animGroups.get('idle') ??
      Array.from(this.animGroups.values())[0] ??
      null;
    if (!next) return;

    if (this.activeGroup === next && next.isPlaying) {
      next.speedRatio = spec.speed;
      return;
    }

    if (this.activeGroup && this.activeGroup !== next) {
      this.activeGroup.stop();
    }
    next.reset();
    next.start(spec.loop, spec.speed, next.from, next.to, false);
    this.activeGroup = next;
  }

  public applySkin(skin: RobotSkinSpec): void {
    this.currentSkin = skin;
    const [pr, pg, pb] = skin.primaryRgb;
    const [sr, sg, sb] = skin.secondaryRgb;
    const [ar, ag, ab] = skin.accentRgb;

    // Blend skin primary with Graphite/Titanium metallic armor while keeping copper/accent joints
    this.armorMat.albedoColor = new Color3(
      0.14 + sr * 0.6,
      0.15 + sg * 0.6,
      0.18 + sb * 0.6
    ).toLinearSpace();
    this.jointMat.albedoColor = new Color3(pr, pg, pb).toLinearSpace();
    const accent = new Color3(ar, ag, ab);
    this.accentMat.albedoColor = accent.toLinearSpace();
    this.accentMat.emissiveColor = accent.scale(0.55);
    this.auraLight.diffuse = accent;
  }

  public triggerCollectPulse(): void {
    this.collectPulseTimer = 0.28;
  }

  public setAnimationState(next: RobotAnimationState, duration = 0.6): void {
    if (this.state === next) return;
    this.state = next;
    this.stateTimer = duration;
    this.playSkeletalState(next);
  }

  public getAnimationState(): RobotAnimationState {
    return this.state;
  }

  public updateVisual(
    dt: number,
    worldPos: Vector3,
    lateralVel: number,
    forwardSpeed: number,
    grounded: boolean,
    vy: number,
    onFootstep?: () => void,
    yawRad = 0
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.animTime += safeDt;

    if (this.stateTimer > 0) {
      this.stateTimer = Math.max(0, this.stateTimer - safeDt);
      if (this.stateTimer === 0 && (this.state === 'correct' || this.state === 'wrong' || this.state === 'landing' || this.state === 'sliding')) {
        this.setAnimationState('running');
      }
    }

    if (!grounded && this.state !== 'sliding' && this.state !== 'jumping') {
      this.setAnimationState('jumping', 0.5);
    } else if (grounded && this.state === 'jumping') {
      this.setAnimationState('landing', 0.14);
    } else if (grounded && forwardSpeed >= 24 && (this.state === 'idle' || this.state === 'running')) {
      this.setAnimationState('sprinting');
    } else if (grounded && forwardSpeed > 1 && forwardSpeed < 24 && (this.state === 'idle' || this.state === 'sprinting')) {
      this.setAnimationState('running');
    }

    this.root.position.copyFrom(worldPos);
    const heightScale = Math.max(0.32, 1 - worldPos.y * 0.18);
    this.contactShadow.position.y = -worldPos.y + 0.025;
    this.contactShadow.scaling.setAll(heightScale);
    this.shadowMat.alpha = Math.max(0.14, 0.52 * heightScale);

    if (this.collectPulseTimer > 0) {
      this.collectPulseTimer = Math.max(0, this.collectPulseTimer - safeDt);
      const pulse = 1 + Math.sin((this.collectPulseTimer / 0.28) * Math.PI) * 0.07;
      this.modelPivot.scaling.setAll(1.42 * pulse);
      this.auraLight.intensity = 1.3;
    } else {
      this.modelPivot.scaling.setAll(1.42);
      this.auraLight.intensity = this.state === 'correct' || this.state === 'celebrating' ? 1.15 : 0.75;
    }

    // Smooth sliding crouch offset
    const targetPivotY = this.state === 'sliding' ? -0.36 : 0;
    this.modelPivot.position.y = damp(this.modelPivot.position.y, targetPivotY, 16, safeDt);

    const bankRoll = Math.max(-0.26, Math.min(0.26, -lateralVel * 0.026));
    const speedPitch =
      this.state === 'sliding'
        ? -0.52
        : this.state === 'running' || this.state === 'sprinting' || this.state === 'correct'
          ? Math.min(0.16, 0.08 + forwardSpeed * 0.003)
          : 0;

    if (!this.root.rotationQuaternion) {
      this.root.rotationQuaternion = Quaternion.Identity();
    }
    const targetRot = Quaternion.FromEulerAngles(speedPitch, yawRad, bankRoll);
    Quaternion.SlerpToRef(this.root.rotationQuaternion, targetRot, Math.min(1, safeDt * 12), this.root.rotationQuaternion);

    if (forwardSpeed > 0.4) {
      const cadenceHz = Math.min(2.2, Math.max(1.38, 1.38 + (forwardSpeed - 14) * 0.05));
      this.footstepAccum = (this.footstepAccum + Math.PI * 2 * cadenceHz * safeDt) % (Math.PI * 2);
      const halfIdx = this.footstepAccum < Math.PI ? 0 : 1;
      if (grounded && forwardSpeed > 2.5 && halfIdx !== this.lastFootstepHalf) {
        this.lastFootstepHalf = halfIdx;
        onFootstep?.();
      }
    }

    if (this.activeGroup && (this.state === 'running' || this.state === 'sprinting')) {
      this.activeGroup.speedRatio = Math.min(2.65, Math.max(1.45, forwardSpeed / 9.2));
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const ag of this.animGroups.values()) {
      ag.stop();
      ag.dispose();
    }
    this.animGroups.clear();
    this.boneNodes.clear();
    this.attachMeshes.forEach((m) => m.dispose());
    this.attachMeshes = [];
    this.loadedMeshes.forEach((m) => m.dispose());
    this.loadedMeshes = [];
    this.contactShadow.dispose();
    this.armorMat.dispose();
    this.jointMat.dispose();
    this.accentMat.dispose();
    this.shadowMat.dispose();
    this.auraLight.dispose();
    this.modelPivot.dispose();
    this.root.dispose();
  }
}
