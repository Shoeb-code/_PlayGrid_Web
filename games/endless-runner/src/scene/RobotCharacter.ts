import {
  AbstractMesh,
  Animation,
  AnimationGroup,
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Quaternion,
  Scene,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import '@babylonjs/core/Animations/animatable';
import '@babylonjs/loaders/glTF';
import type { RobotAnimState, RobotSkinSpec } from '../types.js';

/**
 * Realistic Human 3D Athlete Runner (/stratos-runner/models/runner.glb)
 * driven by Mixamo-compatible skeletal AnimationGroups (idle, run, walk, sneak_pose, agree, sad_pose)
 * retargeted onto the character's skeleton with smooth speed synchronization and natural posture.
 */
export class RobotCharacter {
  public readonly root: TransformNode;
  private modelPivot: TransformNode;
  private loadedMeshes: AbstractMesh[] = [];
  private boneNodes = new Map<string, TransformNode>();
  private animGroups = new Map<string, AnimationGroup>();
  private activeGroup: AnimationGroup | null = null;
  private blendFromGroup: AnimationGroup | null = null;
  private blendElapsed = 1;
  private readonly blendDuration = 0.14;
  private modelLoaded = false;
  private readyPromise: Promise<void> = Promise.resolve();

  private shieldSphere: Mesh;
  private boostRing: Mesh;
  private contactShadow: Mesh;
  private shieldMat: StandardMaterial;
  private boostMat: StandardMaterial;
  private shadowMat: StandardMaterial;

  private animTime = 0;
  private landSquash = 0;
  private currentSkin: RobotSkinSpec;
  private state: RobotAnimState = 'idle';
  private disposed = false;

  constructor(private scene: Scene, skin: RobotSkinSpec, private shadowGen?: ShadowGenerator | null) {
    this.currentSkin = skin;
    this.root = new TransformNode('humanRunnerRoot', scene);

    this.modelPivot = new TransformNode('humanRunnerPivot', scene);
    this.modelPivot.parent = this.root;
    this.modelPivot.scaling.setAll(1.16);
    // 0 faces +Z downrange away from chase camera along the trail
    this.modelPivot.rotation.y = 0;

    this.shadowMat = new StandardMaterial('runnerShadowMat', scene);
    this.shadowMat.diffuseColor = new Color3(0.02, 0.04, 0.02);
    this.shadowMat.emissiveColor = Color3.Black();
    this.shadowMat.alpha = 0.42;
    this.shadowMat.disableLighting = true;

    this.contactShadow = MeshBuilder.CreateDisc('runnerContactShadow', { radius: 0.62, tessellation: 22 }, scene);
    this.contactShadow.parent = this.root;
    this.contactShadow.rotation.x = Math.PI / 2;
    this.contactShadow.position.set(0, 0.02, 0);
    this.contactShadow.material = this.shadowMat;
    this.contactShadow.isPickable = false;

    this.shieldMat = new StandardMaterial('runnerShieldMat', scene);
    this.shieldMat.diffuseColor = new Color3(0.22, 0.78, 0.96);
    this.shieldMat.emissiveColor = new Color3(0.12, 0.45, 0.65);
    this.shieldMat.alpha = 0.22;
    this.shieldMat.wireframe = true;

    this.shieldSphere = MeshBuilder.CreateSphere('runnerShieldSphere', { diameter: 2.35, segments: 14 }, scene);
    this.shieldSphere.parent = this.root;
    this.shieldSphere.position.set(0, 1.05, 0);
    this.shieldSphere.material = this.shieldMat;
    this.shieldSphere.isVisible = false;
    this.shieldSphere.isPickable = false;

    this.boostMat = new StandardMaterial('runnerBoostMat', scene);
    this.boostMat.diffuseColor = new Color3(1.0, 0.84, 0.35);
    this.boostMat.emissiveColor = new Color3(0.9, 0.68, 0.2);
    this.boostMat.alpha = 0.75;

    this.boostRing = MeshBuilder.CreateTorus('runnerBoostRing', { diameter: 1.45, thickness: 0.07, tessellation: 24 }, scene);
    this.boostRing.parent = this.root;
    this.boostRing.position.set(0, 0.14, 0);
    this.boostRing.material = this.boostMat;
    this.boostRing.isVisible = false;
    this.boostRing.isPickable = false;

    const hasGl =
      Boolean((scene.getEngine() as unknown as { _gl?: unknown })._gl) ||
      Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);

    if (hasGl && typeof window !== 'undefined') {
      this.readyPromise = this.loadHumanCharacter();
    }
  }

  public whenModelReady(): Promise<void> {
    return this.readyPromise;
  }

  private async loadHumanCharacter(): Promise<void> {
    try {
      const [charRes, animContainer] = await Promise.all([
        SceneLoader.ImportMeshAsync('', '/stratos-runner/models/', 'runner.glb', this.scene),
        SceneLoader.LoadAssetContainerAsync('/stratos-runner/models/', 'runner_anims.glb', this.scene),
      ]);

      if (this.disposed) {
        charRes.meshes.forEach((m) => m.dispose());
        charRes.animationGroups.forEach((g) => g.dispose());
        animContainer.dispose();
        return;
      }

      this.loadedMeshes = charRes.meshes;
      for (const m of charRes.meshes) {
        if (!m.parent) {
          m.parent = this.modelPivot;
        }
        m.isPickable = false;
        if (m.material instanceof PBRMaterial) {
          m.material.roughness = Math.max(0.45, m.material.roughness ?? 0.55);
          m.material.metallic = Math.min(0.18, m.material.metallic ?? 0.08);
        }
        if (this.shadowGen && m.getTotalVertices() > 0) {
          this.shadowGen.addShadowCaster(m);
        }
      }

      for (const ag of charRes.animationGroups) {
        ag.stop();
        ag.dispose();
      }

      for (const tn of charRes.transformNodes) {
        this.boneNodes.set(tn.name, tn);
      }

      // Build source node map so we can compute exact bind-pose world rotations for both skeletons
      const srcBoneNodes = new Map<string, TransformNode>();
      for (const tn of animContainer.transformNodes) {
        srcBoneNodes.set(tn.name, tn);
      }
      const gltfRoots = new Set<unknown>();
      if (charRes.meshes[0]) gltfRoots.add(charRes.meshes[0]);
      if (animContainer.meshes[0]) gltfRoots.add(animContainer.meshes[0]);

      const getCharacterSpaceRestQuat = (node: TransformNode | null | undefined): Quaternion => {
        if (!node) return Quaternion.Identity();
        const chain: TransformNode[] = [];
        let cur: unknown = node;
        while (cur && cur instanceof TransformNode && !gltfRoots.has(cur) && cur !== this.modelPivot) {
          chain.push(cur);
          cur = cur.parent;
        }
        let acc = Quaternion.Identity();
        for (let i = chain.length - 1; i >= 0; i--) {
          const r = chain[i].rotationQuaternion ?? Quaternion.FromEulerVector(chain[i].rotation);
          acc = acc.multiply(r);
        }
        return acc;
      };

      // Retarget Mixamo skeletal animations from runner_anims.glb onto Michelle's mixamorig:* bones
      // using bind-pose conjugation: q_dst = inv(W_dst(parent)) * (W_src(parent) * q_src * inv(W_src(bone))) * W_dst(bone)
      for (const srcGroup of animContainer.animationGroups) {
        const key = srcGroup.name.toLowerCase();
        const retargeted = new AnimationGroup(key, this.scene);
        for (const ta of srcGroup.targetedAnimations) {
          const targetName = (ta.target as { name?: string })?.name;
          if (!targetName) continue;
          const destBone = this.boneNodes.get(targetName);
          if (!destBone) continue;

          if (ta.animation.targetProperty !== 'rotationQuaternion') continue;

          const srcBone = srcBoneNodes.get(targetName);
          const dstParentWorldInv = Quaternion.Inverse(
            getCharacterSpaceRestQuat(destBone.parent instanceof TransformNode ? destBone.parent : null)
          );
          const dstBoneWorld = getCharacterSpaceRestQuat(destBone);
          const srcParentWorld = getCharacterSpaceRestQuat(
            srcBone?.parent instanceof TransformNode ? srcBone.parent : null
          );
          const srcBoneWorldInv = Quaternion.Inverse(getCharacterSpaceRestQuat(srcBone));

          const clonedAnim = ta.animation.clone();
          clonedAnim.name = `${key}-${targetName}`;
          const keys = clonedAnim.getKeys().map((k) => {
            const qSrc = k.value as Quaternion;
            const worldDelta = srcParentWorld.multiply(qSrc).multiply(srcBoneWorldInv);
            return {
              frame: k.frame,
              value: dstParentWorldInv.multiply(worldDelta).multiply(dstBoneWorld),
            };
          });
          clonedAnim.setKeys(keys);
          retargeted.addTargetedAnimation(clonedAnim, destBone);
        }
        retargeted.normalize(srcGroup.from, srcGroup.to);
        this.animGroups.set(key, retargeted);
      }

      animContainer.dispose();

      // Build expressive skeletal pose/transition clips (jump, fall, land, slide, sprint) from validated Xbot curves
      const buildDerivedClip = (
        clipName: string,
        srcName: string,
        frameFraction: number,
        overrides?: (boneName: string, baseQ: Quaternion) => Quaternion
      ): void => {
        const src = this.animGroups.get(srcName) ?? this.animGroups.get('run');
        if (!src) return;
        const derived = new AnimationGroup(clipName, this.scene);
        const span = Math.max(0.01, src.to - src.from);
        const sampleFrame = src.from + span * frameFraction;
        for (const ta of src.targetedAnimations) {
          const keys = ta.animation.getKeys();
          if (keys.length === 0) continue;
          let best = keys[0];
          let minDiff = Infinity;
          for (const k of keys) {
            const d = Math.abs(k.frame - sampleFrame);
            if (d < minDiff) {
              minDiff = d;
              best = k;
            }
          }
          const q = (best.value as Quaternion).clone();
          const finalQ = overrides ? overrides((ta.target as { name?: string })?.name ?? '', q) : q;
          const anim = new Animation(
            `${clipName}-${(ta.target as { name?: string })?.name ?? 'b'}`,
            'rotationQuaternion',
            30,
            Animation.ANIMATIONTYPE_QUATERNION,
            Animation.ANIMATIONLOOPMODE_CYCLE
          );
          anim.setKeys([
            { frame: 0, value: finalQ.clone() },
            { frame: 15, value: finalQ.clone() },
          ]);
          derived.addTargetedAnimation(anim, ta.target);
        }
        derived.normalize(0, 15);
        this.animGroups.set(clipName, derived);
      };

      const idleGroup = this.animGroups.get('idle');
      const idleMap = new Map<string, Quaternion>();
      if (idleGroup) {
        for (const ta of idleGroup.targetedAnimations) {
          const bn = (ta.target as { name?: string })?.name;
          const k0 = ta.animation.getKeys()[0];
          if (bn && k0) idleMap.set(bn, (k0.value as Quaternion).clone());
        }
      }

      // Airborne leap (peak stride frame of Mixamo run with slight leg curl)
      buildDerivedClip('jump', 'run', 0.14);
      // Descent prep (smooth blend halfway toward grounded idle stance)
      buildDerivedClip('fall', 'run', 0.36, (bn, q) => {
        const iq = idleMap.get(bn);
        return iq ? Quaternion.Slerp(q, iq, 0.42) : q;
      });
      // Landing cushion knee compression
      buildDerivedClip('land', 'sneak_pose', 0.5, (bn, q) => {
        const rq = idleMap.get(bn);
        return rq ? Quaternion.Slerp(q, rq, 0.32) : q;
      });
      // Dedicated low athletic crouch slide
      buildDerivedClip('slide', 'sneak_pose', 0.5);

      this.modelLoaded = true;
      this.applySkin(this.currentSkin);
      this.playSkeletalState(this.state);
    } catch {
      // Fail gracefully if WebGL/network unavailable
    }
  }

  private pickAnimForState(st: RobotAnimState): { name: string; loop: boolean; speed: number } {
    if (st === 'run') return { name: 'run', loop: true, speed: 0.84 };
    if (st === 'sprint') return { name: 'run', loop: true, speed: 1.05 };
    if (st === 'jump') return { name: 'jump', loop: true, speed: 1.0 };
    if (st === 'fall') return { name: 'fall', loop: true, speed: 1.0 };
    if (st === 'land') return { name: 'land', loop: false, speed: 1.0 };
    if (st === 'slide') return { name: 'slide', loop: true, speed: 1.0 };
    if (st === 'celebrate') return { name: 'agree', loop: true, speed: 1.05 };
    if (st === 'crash') return { name: 'sad_pose', loop: true, speed: 1.0 };
    return { name: 'idle', loop: true, speed: 1.0 };
  }

  private playSkeletalState(st: RobotAnimState): void {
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

    if (this.blendFromGroup && this.blendFromGroup !== next && this.blendFromGroup !== this.activeGroup) {
      this.blendFromGroup.stop();
    }

    if (this.activeGroup && this.activeGroup !== next) {
      this.blendFromGroup = this.activeGroup;
      this.blendElapsed = 0;
      next.weight = 0;
    } else {
      this.blendFromGroup = null;
      this.blendElapsed = this.blendDuration;
      next.weight = 1;
    }

    next.reset();
    next.start(spec.loop, spec.speed, next.from, next.to, false);
    this.activeGroup = next;
  }

  public freezePose(animName: string, frame: number): void {
    const ag = this.animGroups.get(animName.toLowerCase()) ?? this.animGroups.get('run') ?? null;
    if (!ag) return;
    for (const g of this.animGroups.values()) {
      if (g !== ag) g.stop();
    }
    ag.reset();
    ag.start(true, 1.0, ag.from, ag.to, false);
    ag.goToFrame(frame);
    ag.pause();
    this.activeGroup = ag;
  }

  public applySkin(skin: RobotSkinSpec): void {
    this.currentSkin = skin;
    const acc = Color3.FromHexString(skin.accentHex);
    this.boostMat.diffuseColor = acc;
    this.boostMat.emissiveColor = acc.scale(0.8);
    // Keep Michelle's natural human appearance (face, clothes, shoes) intact while tinting trail ring
    for (const m of this.loadedMeshes) {
      if (m.material instanceof PBRMaterial) {
        m.material.albedoColor = Color3.Lerp(Color3.White(), Color3.FromHexString(skin.armorHex), 0.16);
      }
    }
  }

  public triggerLandSquash(): void {
    this.landSquash = 0.22;
  }

  public setPowerUpVisuals(hasShield: boolean, hasBoost: boolean): void {
    this.shieldSphere.isVisible = hasShield;
    this.boostRing.isVisible = hasBoost;
  }

  public setPowerUpAura(hasShield: boolean, hasBoost: boolean): void {
    this.setPowerUpVisuals(hasShield, hasBoost);
  }

  public updateAnimation(dt: number, state: RobotAnimState, speed: number): void {
    this.update(dt, state, speed, this.root.position.x, this.root.position.y, 0);
  }

  public getAnimDebugInfo(): {
    modelLoaded: boolean;
    animationGroupCount: number;
    runningGroupPlaying: boolean;
    runningGroupCurrentFrame: number;
    state: string;
  } {
    const run = this.animGroups.get('run');
    const a = run?.animatables?.[0] ?? this.activeGroup?.animatables?.[0];
    return {
      modelLoaded: this.modelLoaded,
      animationGroupCount: this.animGroups.size,
      runningGroupPlaying: Boolean(run?.isPlaying),
      runningGroupCurrentFrame: a ? Number(a.masterFrame.toFixed(3)) : -1,
      state: this.state,
    };
  }

  public update(
    dt: number,
    state: RobotAnimState,
    speed: number,
    xPos: number,
    yPos: number,
    lateralVel: number
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.animTime += safeDt;

    if (this.state !== state) {
      this.state = state;
      this.playSkeletalState(state);
    }

    // Smooth cross-fade weight blending between outgoing and incoming skeletal clips
    if (this.blendFromGroup && this.activeGroup && this.blendElapsed < this.blendDuration) {
      this.blendElapsed = Math.min(this.blendDuration, this.blendElapsed + safeDt);
      const t = this.blendElapsed / this.blendDuration;
      this.blendFromGroup.weight = Math.max(0, 1 - t);
      this.activeGroup.weight = Math.min(1, t);
      if (t >= 1) {
        this.blendFromGroup.stop();
        this.blendFromGroup.weight = 1;
        this.blendFromGroup = null;
      }
    } else if (this.activeGroup) {
      this.activeGroup.weight = 1;
    }

    if (this.landSquash > 0) {
      this.landSquash = Math.max(0, this.landSquash - safeDt * 1.4);
    }

    this.root.position.set(xPos, yPos, 0);

    const shadowScale = Math.max(0.35, 1 - yPos * 0.18);
    this.contactShadow.position.y = -yPos + 0.025;
    this.contactShadow.scaling.setAll(shadowScale);
    this.shadowMat.alpha = Math.max(0.12, 0.42 * shadowScale);

    const squashY = this.landSquash > 0 ? -Math.sin((this.landSquash / 0.22) * Math.PI) * 0.12 : 0;
    const isRunning = state === 'run' || state === 'sprint';
    const cadenceRate = (this.activeGroup?.speedRatio ?? 0.9) * 8.2;
    const runBob = isRunning ? Math.abs(Math.sin(this.animTime * cadenceRate)) * 0.055 : 0;
    const hipSwayX = isRunning ? Math.sin(this.animTime * cadenceRate * 0.5) * 0.032 : 0;
    const slideY = state === 'slide' ? -0.34 : -0.04;
    this.modelPivot.position.set(hipSwayX, slideY + squashY + runBob, 0);

    // Gentle athletic lean into lane turns, natural pelvic sway, and forward momentum
    const bankRoll = Math.max(-0.18, Math.min(0.18, -lateralVel * 0.015));
    const strideRoll = isRunning ? Math.sin(this.animTime * cadenceRate * 0.5) * 0.032 : 0;
    const strideYaw = isRunning ? Math.cos(this.animTime * cadenceRate * 0.5) * 0.038 : 0;
    const forwardPitch =
      state === 'slide'
        ? -0.38
        : state === 'jump'
          ? -0.08
          : state === 'fall'
            ? 0.06
            : isRunning
              ? Math.min(0.085, 0.03 + (speed - 20) * 0.0018)
              : 0;
    if (!this.root.rotationQuaternion) {
      this.root.rotationQuaternion = Quaternion.Identity();
    }
    const targetRot = Quaternion.FromEulerAngles(forwardPitch, strideYaw, bankRoll + strideRoll);
    Quaternion.SlerpToRef(this.root.rotationQuaternion, targetRot, Math.min(1, safeDt * 12), this.root.rotationQuaternion);

    if (this.activeGroup && (state === 'run' || state === 'sprint')) {
      // Natural human stride cadence (0.78..1.08 ratio keeps 0.70s clip realistic and un-rushed)
      const baseCadence = 0.78 + Math.max(0, speed - 20) * 0.011;
      this.activeGroup.speedRatio = Math.min(state === 'sprint' ? 1.12 : 1.02, Math.max(0.76, baseCadence));
    }

    if (this.shieldSphere.isVisible) {
      this.shieldSphere.rotation.y += safeDt * 1.4;
      this.shieldSphere.rotation.x += safeDt * 0.6;
    }
    if (this.boostRing.isVisible) {
      this.boostRing.rotation.y += safeDt * 4.5;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const g of this.animGroups.values()) {
      g.stop();
      g.dispose();
    }
    this.animGroups.clear();
    this.boneNodes.clear();
    this.loadedMeshes.forEach((m) => m.dispose());
    this.loadedMeshes = [];
    this.contactShadow.dispose();
    this.shieldSphere.dispose();
    this.boostRing.dispose();
    this.shieldMat.dispose();
    this.boostMat.dispose();
    this.shadowMat.dispose();
    this.modelPivot.dispose();
    this.root.dispose();
  }
}
