import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Quaternion,
  RawTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
} from '@babylonjs/core';
import { generatePbrTextureSet } from '@playgrid/game-sdk';
import type { BalanceTelemetry, RobotBalanceAnimState, RobotPhysicsState } from '../types.js';

function damp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return target;
  const t = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * t;
}

function makePbrTex(
  scene: Scene,
  data: Uint8Array,
  resolution: number,
  isColor: boolean
): RawTexture {
  const tex = RawTexture.CreateRGBATexture(
    data,
    resolution,
    resolution,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE
  );
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.gammaSpace = isColor;
  return tex;
}

interface JointPoseTargets {
  waistY: number;
  spinePitch: number;
  spineYaw: number;
  spineRoll: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  lArmX: number;
  lArmZ: number;
  rArmX: number;
  rArmZ: number;
  lForeX: number;
  rForeX: number;
  lWristZ: number;
  rWristZ: number;
  lHipX: number;
  lHipZ: number;
  rHipX: number;
  rHipZ: number;
  lKneeX: number;
  rKneeX: number;
  lAnkleX: number;
  rAnkleX: number;
  lAnkleZ: number;
  rAnkleZ: number;
}

export class RobotController {
  public readonly root: TransformNode;
  private tiltPivot: TransformNode;
  private waistPivot: TransformNode;
  private bodyPivot: TransformNode;
  private neckPivot: TransformNode;
  private headPivot: TransformNode;
  private gyroWheel: TransformNode;
  private leftArmPivot: TransformNode;
  private rightArmPivot: TransformNode;
  private leftForearmPivot: TransformNode;
  private rightForearmPivot: TransformNode;
  private leftHandPivot: TransformNode;
  private rightHandPivot: TransformNode;
  private leftLegPivot: TransformNode;
  private rightLegPivot: TransformNode;
  private leftKneePivot: TransformNode;
  private rightKneePivot: TransformNode;
  private leftAnklePivot: TransformNode;
  private rightAnklePivot: TransformNode;
  private contactShadow: Mesh;

  private eyeMat: StandardMaterial;
  private coreMat: StandardMaterial;
  private eyeNodes: Mesh[] = [];
  private createdTextures: Texture[] = [];
  private animTime = 0;
  private idleScanTime = 0;
  private landSquash = 0;
  private recoverBlend = 0;
  private prevState: RobotBalanceAnimState = 'idle';
  private targetQuat = Quaternion.Identity();

  private pose: JointPoseTargets = {
    waistY: 0.88,
    spinePitch: 0,
    spineYaw: 0,
    spineRoll: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    lArmX: 0.08,
    lArmZ: -0.2,
    rArmX: 0.08,
    rArmZ: 0.2,
    lForeX: -0.26,
    rForeX: -0.26,
    lWristZ: 0,
    rWristZ: 0,
    lHipX: 0,
    lHipZ: 0,
    rHipX: 0,
    rHipZ: 0,
    lKneeX: 0,
    rKneeX: 0,
    lAnkleX: 0,
    rAnkleX: 0,
    lAnkleZ: 0,
    rAnkleZ: 0,
  };

  constructor(scene: Scene, shadowGen?: ShadowGenerator) {
    this.root = new TransformNode('balanceBotRoot', scene);
    this.root.rotationQuaternion = Quaternion.Identity();

    // Soft grounded contact shadow disc beneath robot feet
    this.contactShadow = MeshBuilder.CreateDisc('rbContactShadow', { radius: 0.48, tessellation: 20 }, scene);
    this.contactShadow.parent = this.root;
    this.contactShadow.rotation.x = Math.PI / 2;
    this.contactShadow.position.y = 0.014;
    const shadowMat = new StandardMaterial('rbContactShadowMat', scene);
    shadowMat.diffuseColor = Color3.Black();
    shadowMat.specularColor = Color3.Black();
    shadowMat.alpha = 0.46;
    this.contactShadow.material = shadowMat;
    this.contactShadow.isPickable = false;

    this.tiltPivot = new TransformNode('balanceBotTiltPivot', scene);
    this.tiltPivot.parent = this.root;

    this.waistPivot = new TransformNode('balanceBotWaistPivot', scene);
    this.waistPivot.parent = this.tiltPivot;
    this.waistPivot.position.set(0, 0.88, 0);

    this.bodyPivot = new TransformNode('balanceBotBodyPivot', scene);
    this.bodyPivot.parent = this.waistPivot;

    // Synthesize real PBR texture sets (albedo, normal, ORM = AO/Roughness/Metallic)
    const armorPbr = generatePbrTextureSet('robot-armor-painted', 64);
    const alloyPbr = generatePbrTextureSet('platform-brushed-alloy', 64);
    const jointPbr = generatePbrTextureSet('robot-joint-metal', 64);
    const rubberPbr = generatePbrTextureSet('robot-rubber-grip', 64);

    const isGlScene = Boolean((scene.getEngine() as unknown as { _gl?: unknown })._gl) ||
      Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);

    const bindPbrMaps = (
      mat: PBRMaterial,
      set: ReturnType<typeof generatePbrTextureSet>,
      useAlbedoTex = true
    ) => {
      if (!isGlScene) return;
      if (useAlbedoTex) {
        const alb = makePbrTex(scene, set.albedoRgba, set.resolution, true);
        mat.albedoTexture = alb;
        this.createdTextures.push(alb);
      }
      const norm = makePbrTex(scene, set.normalRgba, set.resolution, false);
      const orm = makePbrTex(scene, set.ormRgba, set.resolution, false);
      mat.bumpTexture = norm;
      if (mat.bumpTexture) mat.bumpTexture.level = 0.45;
      mat.metallicTexture = orm;
      mat.useRoughnessFromMetallicTextureAlpha = false;
      mat.useRoughnessFromMetallicTextureGreen = true;
      mat.useMetallnessFromMetallicTextureBlue = true;
      mat.useAmbientOcclusionFromMetallicTextureRed = true;
      this.createdTextures.push(norm, orm);
    };

    // 1. Brushed Titanium Armor (primary hull shell with subtle clearcoat & micro-grain)
    const titaniumMat = new PBRMaterial('rbTitaniumMat', scene);
    titaniumMat.albedoColor = new Color3(0.76, 0.78, 0.81);
    titaniumMat.metallic = 0.84;
    titaniumMat.roughness = 0.28;
    titaniumMat.clearCoat.isEnabled = true;
    titaniumMat.clearCoat.intensity = 0.55;
    titaniumMat.clearCoat.roughness = 0.1;
    bindPbrMaps(titaniumMat, alloyPbr, false);

    // 2. Anodized PlayGrid Copper Armor (distinct signature shoulder, pack & trim plates)
    const copperArmorMat = new PBRMaterial('rbCopperArmorMat', scene);
    copperArmorMat.albedoColor = new Color3(0.68, 0.34, 0.18);
    copperArmorMat.metallic = 0.78;
    copperArmorMat.roughness = 0.22;
    copperArmorMat.clearCoat.isEnabled = true;
    copperArmorMat.clearCoat.intensity = 0.82;
    copperArmorMat.clearCoat.roughness = 0.08;
    bindPbrMaps(copperArmorMat, armorPbr, false);

    // 3. Matte Dark Carbon Polymer (chassis subframe, thighs, boots)
    const carbonMat = new PBRMaterial('rbCarbonMat', scene);
    carbonMat.albedoColor = new Color3(0.14, 0.15, 0.17);
    carbonMat.metallic = 0.28;
    carbonMat.roughness = 0.54;
    bindPbrMaps(carbonMat, armorPbr, false);

    // 4. Machined Gunmetal Actuator Joints & Hydraulic Pistons
    const jointMat = new PBRMaterial('rbJointMat', scene);
    jointMat.albedoColor = new Color3(0.32, 0.34, 0.38);
    jointMat.metallic = 0.92;
    jointMat.roughness = 0.26;
    bindPbrMaps(jointMat, jointPbr, false);

    // 5. Vulcanized Non-Slip Rubber (boot soles, joint bellows, grip pads)
    const rubberMat = new PBRMaterial('rbRubberMat', scene);
    rubberMat.albedoColor = new Color3(0.1, 0.1, 0.11);
    rubberMat.metallic = 0.04;
    rubberMat.roughness = 0.88;
    bindPbrMaps(rubberMat, rubberPbr, false);

    // 6. Smoked Optical Visor Glass
    const visorMat = new PBRMaterial('rbVisorMat', scene);
    visorMat.albedoColor = new Color3(0.03, 0.04, 0.06);
    visorMat.metallic = 0.22;
    visorMat.roughness = 0.06;
    visorMat.clearCoat.isEnabled = true;
    visorMat.clearCoat.intensity = 0.95;

    // Controlled emissives ONLY for optical sensors & small chest gyro indicator
    this.eyeMat = new StandardMaterial('rbEyeMat', scene);
    this.eyeMat.diffuseColor = new Color3(0.95, 0.68, 0.36);
    this.eyeMat.emissiveColor = new Color3(0.88, 0.56, 0.26);

    this.coreMat = new StandardMaterial('rbCoreMat', scene);
    this.coreMat.diffuseColor = new Color3(0.96, 0.62, 0.28);
    this.coreMat.emissiveColor = new Color3(0.78, 0.44, 0.18);

    const regShadow = (m: Mesh) => {
      shadowGen?.addShadowCaster(m, false);
    };

    // === PELVIS & ABDOMINAL SPINE ASSEMBLY ===
    const pelvis = MeshBuilder.CreateBox('rbPelvis', { width: 0.48, height: 0.15, depth: 0.34 }, scene);
    pelvis.parent = this.waistPivot;
    pelvis.position.y = -0.08;
    pelvis.material = carbonMat;
    regShadow(pelvis);

    const pelvisGuard = MeshBuilder.CreateBox('rbPelvisGuard', { width: 0.3, height: 0.13, depth: 0.37 }, scene);
    pelvisGuard.parent = this.waistPivot;
    pelvisGuard.position.set(0, -0.08, 0.02);
    pelvisGuard.material = titaniumMat;

    const spineColumn = MeshBuilder.CreateCylinder('rbSpineCol', { diameter: 0.24, height: 0.22, tessellation: 14 }, scene);
    spineColumn.parent = this.waistPivot;
    spineColumn.position.y = 0.06;
    spineColumn.material = rubberMat;

    // Dual exposed abdominal hydraulic dampers
    for (const sx of [-0.14, 0.14]) {
      const cylLower = MeshBuilder.CreateCylinder(`rbAbdCyl-${sx}`, { diameter: 0.065, height: 0.18, tessellation: 10 }, scene);
      cylLower.parent = this.waistPivot;
      cylLower.position.set(sx, 0.06, 0.12);
      cylLower.material = jointMat;

      const piston = MeshBuilder.CreateCylinder(`rbAbdPis-${sx}`, { diameter: 0.036, height: 0.22, tessellation: 10 }, scene);
      piston.parent = this.bodyPivot;
      piston.position.set(sx, 0.12, 0.12);
      piston.material = titaniumMat;
    }

    // === SCULPTED MECHANICAL TORSO & GYRO CORE ===
    const torsoCore = MeshBuilder.CreateCylinder('rbTorsoCore', { diameterTop: 0.62, diameterBottom: 0.42, height: 0.48, tessellation: 16 }, scene);
    torsoCore.parent = this.bodyPivot;
    torsoCore.position.y = 0.32;
    torsoCore.scaling.set(1.12, 1.0, 0.78);
    torsoCore.material = carbonMat;
    regShadow(torsoCore);

    // Layered beveled chest armor plates (left/right split seam + upper sternum)
    for (const side of [-1, 1]) {
      const chestSide = MeshBuilder.CreateBox(`rbChestWing-${side}`, { width: 0.26, height: 0.34, depth: 0.35 }, scene);
      chestSide.parent = this.bodyPivot;
      chestSide.position.set(side * 0.155, 0.36, 0.04);
      chestSide.rotation.z = side * -0.06;
      chestSide.material = titaniumMat;
      regShadow(chestSide);

      const clavicle = MeshBuilder.CreateBox(`rbClavicle-${side}`, { width: 0.22, height: 0.09, depth: 0.32 }, scene);
      clavicle.parent = this.bodyPivot;
      clavicle.position.set(side * 0.22, 0.52, 0.02);
      clavicle.rotation.z = side * 0.14;
      clavicle.material = copperArmorMat;

      // Shoulder hex bolts
      const bolt = MeshBuilder.CreateCylinder(`rbChestBolt-${side}`, { diameter: 0.05, height: 0.035, tessellation: 6 }, scene);
      bolt.rotation.x = Math.PI / 2;
      bolt.parent = this.bodyPivot;
      bolt.position.set(side * 0.24, 0.47, 0.215);
      bolt.material = jointMat;
    }

    // Recessed Gyro Flywheel Core in chest
    const coreRing = MeshBuilder.CreateTorus('rbCoreHousing', { diameter: 0.23, thickness: 0.042, tessellation: 20 }, scene);
    coreRing.parent = this.bodyPivot;
    coreRing.position.set(0, 0.35, 0.215);
    coreRing.rotation.x = Math.PI / 2;
    coreRing.material = jointMat;

    this.gyroWheel = new TransformNode('rbGyroWheel', scene);
    this.gyroWheel.parent = this.bodyPivot;
    this.gyroWheel.position.set(0, 0.35, 0.22);

    const gyroSpokeA = MeshBuilder.CreateBox('rbGyroSpokeA', { width: 0.15, height: 0.028, depth: 0.03 }, scene);
    gyroSpokeA.parent = this.gyroWheel;
    gyroSpokeA.material = copperArmorMat;

    const gyroSpokeB = MeshBuilder.CreateBox('rbGyroSpokeB', { width: 0.028, height: 0.15, depth: 0.03 }, scene);
    gyroSpokeB.parent = this.gyroWheel;
    gyroSpokeB.material = copperArmorMat;

    const coreLens = MeshBuilder.CreateCylinder('rbCoreLens', { diameter: 0.075, height: 0.035, tessellation: 14 }, scene);
    coreLens.parent = this.gyroWheel;
    coreLens.rotation.x = Math.PI / 2;
    coreLens.material = this.coreMat;

    // Compact Mechanical Gyro Backpack + Dual Thruster Vents
    const packMain = MeshBuilder.CreateBox('rbPackMain', { width: 0.4, height: 0.38, depth: 0.18 }, scene);
    packMain.parent = this.bodyPivot;
    packMain.position.set(0, 0.36, -0.23);
    packMain.material = copperArmorMat;
    regShadow(packMain);

    const packSpine = MeshBuilder.CreateBox('rbPackSpine', { width: 0.16, height: 0.42, depth: 0.21 }, scene);
    packSpine.parent = this.bodyPivot;
    packSpine.position.set(0, 0.35, -0.24);
    packSpine.material = carbonMat;

    for (const vx of [-0.12, 0.12]) {
      const vent = MeshBuilder.CreateCylinder(`rbVent-${vx}`, { diameterTop: 0.075, diameterBottom: 0.1, height: 0.1, tessellation: 12 }, scene);
      vent.parent = packMain;
      vent.position.set(vx, -0.17, -0.05);
      vent.rotation.x = 0.24;
      vent.material = jointMat;
    }

    // === ARTICULATED NECK & FRIENDLY MECHANICAL HEAD ===
    this.neckPivot = new TransformNode('rbNeckPivot', scene);
    this.neckPivot.parent = this.bodyPivot;
    this.neckPivot.position.set(0, 0.58, 0.01);

    const neckCollar = MeshBuilder.CreateCylinder('rbNeckCollar', { diameterTop: 0.22, diameterBottom: 0.28, height: 0.09, tessellation: 14 }, scene);
    neckCollar.parent = this.neckPivot;
    neckCollar.position.y = 0.02;
    neckCollar.material = rubberMat;

    const neckShaft = MeshBuilder.CreateCylinder('rbNeckShaft', { diameter: 0.13, height: 0.18, tessellation: 12 }, scene);
    neckShaft.parent = this.neckPivot;
    neckShaft.position.y = 0.08;
    neckShaft.material = jointMat;

    this.headPivot = new TransformNode('rbHeadPivot', scene);
    this.headPivot.parent = this.neckPivot;
    this.headPivot.position.set(0, 0.26, 0.02);

    const headCowl = MeshBuilder.CreateSphere('rbHeadShell', { diameter: 0.58, segments: 20 }, scene);
    headCowl.parent = this.headPivot;
    headCowl.scaling.set(1.14, 0.88, 1.02);
    headCowl.material = titaniumMat;
    regShadow(headCowl);

    const headCrest = MeshBuilder.CreateBox('rbHeadCrest', { width: 0.15, height: 0.085, depth: 0.44 }, scene);
    headCrest.parent = this.headPivot;
    headCrest.position.set(0, 0.24, -0.02);
    headCrest.material = copperArmorMat;

    const browHood = MeshBuilder.CreateBox('rbBrowHood', { width: 0.46, height: 0.06, depth: 0.16 }, scene);
    browHood.parent = this.headPivot;
    browHood.position.set(0, 0.11, 0.22);
    browHood.rotation.x = 0.12;
    browHood.material = titaniumMat;

    // Recessed Dark Glass Optical Faceplate
    const faceplate = MeshBuilder.CreateSphere('rbFaceplate', { diameter: 0.5, segments: 18 }, scene);
    faceplate.parent = this.headPivot;
    faceplate.position.set(0, -0.015, 0.11);
    faceplate.scaling.set(1.04, 0.65, 0.72);
    faceplate.material = visorMat;

    // Side Audio Sensor Pods & Dual Stabilizer Antennae
    for (const side of [-1, 1]) {
      const earPod = MeshBuilder.CreateCylinder(`rbEarPod-${side}`, { diameter: 0.18, height: 0.09, tessellation: 14 }, scene);
      earPod.rotation.z = Math.PI / 2;
      earPod.parent = this.headPivot;
      earPod.position.set(side * 0.34, 0.0, 0);
      earPod.material = copperArmorMat;

      const earHub = MeshBuilder.CreateCylinder(`rbEarHub-${side}`, { diameter: 0.1, height: 0.11, tessellation: 10 }, scene);
      earHub.rotation.z = Math.PI / 2;
      earHub.parent = this.headPivot;
      earHub.position.set(side * 0.34, 0.0, 0);
      earHub.material = jointMat;

      const ant = MeshBuilder.CreateCylinder(`rbAnt-${side}`, { diameter: 0.022, height: 0.18, tessellation: 8 }, scene);
      ant.parent = this.headPivot;
      ant.position.set(side * 0.22, 0.24, -0.06);
      ant.rotation.z = side * -0.18;
      ant.material = jointMat;

      const antTip = MeshBuilder.CreateSphere(`rbAntTip-${side}`, { diameter: 0.048, segments: 8 }, scene);
      antTip.parent = ant;
      antTip.position.y = 0.095;
      antTip.material = this.coreMat;
    }

    // Expressive Optical Camera Eyes (machined bezel + illuminated iris)
    this.eyeNodes = [];
    for (const side of [-1, 1]) {
      const lensRing = MeshBuilder.CreateTorus(`rbEyeRim-${side}`, { diameter: 0.125, thickness: 0.02, tessellation: 16 }, scene);
      lensRing.rotation.x = Math.PI / 2;
      lensRing.parent = this.headPivot;
      lensRing.position.set(side * 0.115, 0.0, 0.275);
      lensRing.material = jointMat;

      const eyeIris = MeshBuilder.CreateCylinder(`rbEye-${side}`, { diameter: 0.095, height: 0.025, tessellation: 16 }, scene);
      eyeIris.rotation.x = Math.PI / 2;
      eyeIris.parent = this.headPivot;
      eyeIris.position.set(side * 0.115, 0.0, 0.282);
      eyeIris.material = this.eyeMat;
      this.eyeNodes.push(eyeIris);
    }

    // === ARTICULATED ARMS (Shoulder -> Upper Strut -> Elbow -> Forearm -> Wrist -> Mechanical Hand) ===
    const buildArm = (side: -1 | 1) => {
      const shoulderP = new TransformNode(`rbShoulderP-${side}`, scene);
      shoulderP.parent = this.bodyPivot;
      shoulderP.position.set(side * 0.42, 0.46, 0);

      const shoulderJoint = MeshBuilder.CreateSphere(`rbShJoint-${side}`, { diameter: 0.16, segments: 12 }, scene);
      shoulderJoint.parent = shoulderP;
      shoulderJoint.material = jointMat;

      const pauldron = MeshBuilder.CreateBox(`rbPauldron-${side}`, { width: 0.2, height: 0.16, depth: 0.22 }, scene);
      pauldron.parent = shoulderP;
      pauldron.position.set(side * 0.03, 0.04, 0);
      pauldron.rotation.z = side * -0.22;
      pauldron.material = copperArmorMat;
      regShadow(pauldron);

      const upperStrut = MeshBuilder.CreateCylinder(`rbUpperArm-${side}`, { diameter: 0.105, height: 0.27, tessellation: 12 }, scene);
      upperStrut.parent = shoulderP;
      upperStrut.position.y = -0.15;
      upperStrut.material = carbonMat;
      regShadow(upperStrut);

      const upperPiston = MeshBuilder.CreateCylinder(`rbArmPiston-${side}`, { diameter: 0.038, height: 0.22, tessellation: 8 }, scene);
      upperPiston.parent = shoulderP;
      upperPiston.position.set(side * 0.06, -0.15, -0.02);
      upperPiston.material = jointMat;

      const forearmP = new TransformNode(`rbForearmP-${side}`, scene);
      forearmP.parent = shoulderP;
      forearmP.position.set(0, -0.3, 0);

      const elbowDrum = MeshBuilder.CreateCylinder(`rbElbow-${side}`, { diameter: 0.13, height: 0.12, tessellation: 12 }, scene);
      elbowDrum.rotation.z = Math.PI / 2;
      elbowDrum.parent = forearmP;
      elbowDrum.material = jointMat;

      const forearm = MeshBuilder.CreateBox(`rbForearm-${side}`, { width: 0.125, height: 0.24, depth: 0.135 }, scene);
      forearm.parent = forearmP;
      forearm.position.set(0, -0.14, 0.015);
      forearm.material = titaniumMat;
      regShadow(forearm);

      const wristCuff = MeshBuilder.CreateCylinder(`rbWristCuff-${side}`, { diameter: 0.115, height: 0.045, tessellation: 12 }, scene);
      wristCuff.parent = forearmP;
      wristCuff.position.set(0, -0.26, 0.015);
      wristCuff.material = rubberMat;

      const handP = new TransformNode(`rbHandP-${side}`, scene);
      handP.parent = forearmP;
      handP.position.set(0, -0.3, 0.02);

      const palm = MeshBuilder.CreateBox(`rbPalm-${side}`, { width: 0.11, height: 0.095, depth: 0.12 }, scene);
      palm.parent = handP;
      palm.material = jointMat;

      // Articulated finger guard & opposing thumb
      const fingers = MeshBuilder.CreateBox(`rbFingers-${side}`, { width: 0.095, height: 0.085, depth: 0.06 }, scene);
      fingers.parent = handP;
      fingers.position.set(0, -0.075, 0.015);
      fingers.rotation.x = 0.22;
      fingers.material = carbonMat;

      const thumb = MeshBuilder.CreateBox(`rbThumb-${side}`, { width: 0.036, height: 0.07, depth: 0.042 }, scene);
      thumb.parent = handP;
      thumb.position.set(-side * 0.06, -0.03, 0.04);
      thumb.rotation.z = side * 0.25;
      thumb.material = copperArmorMat;

      return { shoulderP, forearmP, handP };
    };

    // === ARTICULATED LEGS (Hip -> Thigh -> Knee -> Shin -> Ankle Pivot -> Non-Slip Industrial Boot) ===
    const buildLeg = (side: -1 | 1) => {
      const hipP = new TransformNode(`rbHipP-${side}`, scene);
      hipP.parent = this.waistPivot;
      hipP.position.set(side * 0.17, -0.14, 0);

      const hipBall = MeshBuilder.CreateSphere(`rbHipBall-${side}`, { diameter: 0.155, segments: 12 }, scene);
      hipBall.parent = hipP;
      hipBall.material = jointMat;

      const thighArmor = MeshBuilder.CreateBox(`rbThigh-${side}`, { width: 0.165, height: 0.27, depth: 0.18 }, scene);
      thighArmor.parent = hipP;
      thighArmor.position.y = -0.16;
      thighArmor.material = carbonMat;
      regShadow(thighArmor);

      const thighPlate = MeshBuilder.CreateBox(`rbThighPlate-${side}`, { width: 0.175, height: 0.18, depth: 0.12 }, scene);
      thighPlate.parent = hipP;
      thighPlate.position.set(0, -0.16, 0.05);
      thighPlate.material = titaniumMat;

      const kneeP = new TransformNode(`rbKneeP-${side}`, scene);
      kneeP.parent = hipP;
      kneeP.position.set(0, -0.32, 0);

      const kneeDrum = MeshBuilder.CreateCylinder(`rbKneeDrum-${side}`, { diameter: 0.15, height: 0.15, tessellation: 14 }, scene);
      kneeDrum.rotation.z = Math.PI / 2;
      kneeDrum.parent = kneeP;
      kneeDrum.material = jointMat;

      const kneeCap = MeshBuilder.CreateBox(`rbKneeCap-${side}`, { width: 0.13, height: 0.1, depth: 0.08 }, scene);
      kneeCap.parent = kneeP;
      kneeCap.position.set(0, 0.01, 0.08);
      kneeCap.material = copperArmorMat;

      const shin = MeshBuilder.CreateBox(`rbShin-${side}`, { width: 0.155, height: 0.25, depth: 0.175 }, scene);
      shin.parent = kneeP;
      shin.position.set(0, -0.16, 0);
      shin.material = titaniumMat;
      regShadow(shin);

      const ankleP = new TransformNode(`rbAnkleP-${side}`, scene);
      ankleP.parent = kneeP;
      ankleP.position.set(0, -0.31, 0);

      const ankleJoint = MeshBuilder.CreateCylinder(`rbAnkleJoint-${side}`, { diameter: 0.11, height: 0.13, tessellation: 12 }, scene);
      ankleJoint.rotation.z = Math.PI / 2;
      ankleJoint.parent = ankleP;
      ankleJoint.material = jointMat;

      // Grounded multi-part mechanical boot + non-slip rubber sole (sits flush at y = -0.11 in ankle space -> -0.88 from waist)
      const bootUpper = MeshBuilder.CreateBox(`rbBoot-${side}`, { width: 0.21, height: 0.085, depth: 0.31 }, scene);
      bootUpper.parent = ankleP;
      bootUpper.position.set(0, -0.05, 0.055);
      bootUpper.material = carbonMat;
      regShadow(bootUpper);

      const toeBridge = MeshBuilder.CreateBox(`rbToeCap-${side}`, { width: 0.195, height: 0.05, depth: 0.11 }, scene);
      toeBridge.parent = ankleP;
      toeBridge.position.set(0, -0.068, 0.175);
      toeBridge.material = copperArmorMat;

      const sole = MeshBuilder.CreateBox(`rbSole-${side}`, { width: 0.22, height: 0.035, depth: 0.35 }, scene);
      sole.parent = ankleP;
      sole.position.set(0, -0.095, 0.065);
      sole.material = rubberMat;

      return { hipP, kneeP, ankleP };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    this.leftArmPivot = leftArm.shoulderP;
    this.leftForearmPivot = leftArm.forearmP;
    this.leftHandPivot = leftArm.handP;
    this.rightArmPivot = rightArm.shoulderP;
    this.rightForearmPivot = rightArm.forearmP;
    this.rightHandPivot = rightArm.handP;

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    this.leftLegPivot = leftLeg.hipP;
    this.leftKneePivot = leftLeg.kneeP;
    this.leftAnklePivot = leftLeg.ankleP;
    this.rightLegPivot = rightLeg.hipP;
    this.rightKneePivot = rightLeg.kneeP;
    this.rightAnklePivot = rightLeg.ankleP;
  }

  public triggerLand(): void {
    this.landSquash = 1;
  }

  public resolveAnimState(
    phys: RobotPhysicsState,
    telemetry: BalanceTelemetry,
    outcome: 'playing' | 'victory' | 'falling'
  ): RobotBalanceAnimState {
    if (outcome === 'victory') return 'celebrate';
    if (outcome === 'falling' || phys.physicalState === 'FALLING') return 'fall';
    if (phys.physicalState === 'AIRBORNE') return phys.vy > 7.5 ? 'jump_prep' : 'jump';
    if (phys.physicalState === 'LANDED' || this.landSquash > 0.35) return 'land';
    if (phys.physicalState === 'RECOVERING') return 'recover';
    if (phys.physicalState === 'GROUNDED_UNSTABLE' && telemetry.status === 'critical') {
      return 'arm_balance';
    }
    if (phys.surfaceFriction < 0.25 && Math.hypot(phys.vx, phys.vz) > 1.7) return 'slip';
    if (telemetry.rollAngle < -0.18) return 'lean_left';
    if (telemetry.rollAngle > 0.18) return 'lean_right';

    const spd = Math.hypot(phys.vx, phys.vz);
    if (spd > 6.2) return 'run';
    if (spd > 0.4) return 'walk';
    return 'idle';
  }

  public updateVisual(
    dt: number,
    phys: RobotPhysicsState,
    telemetry: BalanceTelemetry,
    animState: RobotBalanceAnimState
  ): void {
    this.root.position.set(phys.x, phys.y, phys.z);
    Quaternion.RotationYawPitchRollToRef(phys.facingYaw, 0, 0, this.targetQuat);
    if (this.root.rotationQuaternion && dt > 0) {
      Quaternion.SlerpToRef(
        this.root.rotationQuaternion,
        this.targetQuat,
        Math.min(1, dt * 12),
        this.root.rotationQuaternion
      );
    } else {
      this.root.rotationQuaternion = this.targetQuat.clone();
    }
    this.tiltPivot.rotation.set(phys.pitchAngle * 0.45, 0, -phys.rollAngle);

    if (this.landSquash > 0) this.landSquash = Math.max(0, this.landSquash - dt * 5.2);
    if (animState === 'recover' && this.prevState !== 'recover') this.recoverBlend = 0.65;
    if (this.recoverBlend > 0) this.recoverBlend = Math.max(0, this.recoverBlend - dt * 1.8);
    this.prevState = animState;

    // Spin chest gyro flywheel faster under load / imbalance
    this.gyroWheel.rotation.z += dt * (2.8 + Math.abs(phys.rollAngle) * 14);

    const sq = 1 - this.landSquash * 0.14;
    const st = 1 + this.landSquash * 0.1;
    this.waistPivot.scaling.set(st, sq, st);

    // Contact shadow scales cleanly with height
    this.contactShadow.isVisible = phys.grounded || phys.vy > -6;
    const shadowScale = phys.grounded ? 1.0 : Math.max(0.45, 1 - Math.max(0, phys.y) * 0.08);
    this.contactShadow.scaling.setAll(shadowScale);

    // Controlled optical sensor expression (no full-body glow)
    if (telemetry.status === 'critical' || animState === 'fall') {
      this.eyeMat.emissiveColor = new Color3(1.0, 0.24, 0.22);
      this.coreMat.emissiveColor = new Color3(1.0, 0.28, 0.18);
      this.eyeNodes.forEach((e) => e.scaling.set(1.12, 1, 0.62));
    } else if (telemetry.status === 'warning') {
      this.eyeMat.emissiveColor = new Color3(1.0, 0.72, 0.2);
      this.coreMat.emissiveColor = new Color3(0.95, 0.6, 0.16);
      this.eyeNodes.forEach((e) => e.scaling.set(1.04, 1, 0.85));
    } else {
      this.eyeMat.emissiveColor = new Color3(0.88, 0.56, 0.26);
      this.coreMat.emissiveColor = new Color3(0.78, 0.44, 0.18);
      this.eyeNodes.forEach((e) => e.scaling.set(1, 1, 1));
    }

    const spd = Math.hypot(phys.vx, phys.vz);
    const armComp = phys.rollAngle * 1.45;
    const slopeComp = -phys.surfaceSlopePitch * 0.75;
    const ankleTiltComp = phys.rollAngle * 0.72;

    // Compute target joint angles for the current animation state, then blend smoothly
    const target: JointPoseTargets = {
      waistY: 0.88,
      spinePitch: 0,
      spineYaw: 0,
      spineRoll: 0,
      headYaw: 0,
      headPitch: 0,
      headRoll: -phys.rollAngle * 0.42,
      lArmX: 0.08,
      lArmZ: -0.22 - armComp,
      rArmX: 0.08,
      rArmZ: 0.22 - armComp,
      lForeX: -0.26,
      rForeX: -0.26,
      lWristZ: 0,
      rWristZ: 0,
      lHipX: 0,
      lHipZ: 0,
      rHipX: 0,
      rHipZ: 0,
      lKneeX: 0,
      rKneeX: 0,
      lAnkleX: slopeComp,
      rAnkleX: slopeComp,
      lAnkleZ: ankleTiltComp,
      rAnkleZ: ankleTiltComp,
    };

    let blendRate = 14;

    if (animState === 'celebrate') {
      this.animTime += dt * 6.5;
      blendRate = 12;
      target.waistY = 0.88 + Math.abs(Math.sin(this.animTime)) * 0.3;
      target.lArmX = -2.35 + Math.sin(this.animTime * 2) * 0.28;
      target.rArmX = -2.35 - Math.sin(this.animTime * 2) * 0.28;
      target.lArmZ = -0.35;
      target.rArmZ = 0.35;
      target.lForeX = -0.35;
      target.rForeX = -0.35;
      target.lHipX = Math.sin(this.animTime) * 0.2;
      target.rHipX = -Math.sin(this.animTime) * 0.2;
      target.lKneeX = 0.14;
      target.rKneeX = 0.14;
    } else if (animState === 'fall') {
      this.animTime += dt * 11;
      blendRate = 16;
      target.spinePitch = -0.18;
      target.lArmX = -2.0;
      target.rArmX = -2.0;
      target.lArmZ = -0.88 + Math.sin(this.animTime) * 0.36;
      target.rArmZ = 0.88 - Math.sin(this.animTime) * 0.36;
      target.lForeX = -0.45;
      target.rForeX = -0.45;
      target.lHipX = Math.sin(this.animTime * 0.85) * 0.45;
      target.rHipX = -Math.sin(this.animTime * 0.85) * 0.45;
      target.lKneeX = 0.35;
      target.rKneeX = 0.35;
    } else if (animState === 'arm_balance' || animState === 'recover') {
      this.animTime += dt * (animState === 'arm_balance' ? 9.5 : 5.5);
      blendRate = 14;
      const flail = Math.sin(this.animTime) * (animState === 'arm_balance' ? 0.34 : 0.16);
      target.waistY = 0.83;
      target.spinePitch = 0.08;
      target.spineYaw = -phys.rollAngle * 0.28;
      target.lArmX = -0.32;
      target.rArmX = -0.32;
      target.lArmZ = -1.12 - armComp + flail;
      target.rArmZ = 1.12 - armComp - flail;
      target.lForeX = -0.42;
      target.rForeX = -0.42;
      target.lWristZ = -0.25;
      target.rWristZ = 0.25;
      target.lHipX = -0.18;
      target.rHipX = -0.18;
      target.lHipZ = -0.12;
      target.rHipZ = 0.12;
      target.lKneeX = 0.34;
      target.rKneeX = 0.34;
      target.lAnkleX = -0.16 + slopeComp;
      target.rAnkleX = -0.16 + slopeComp;
    } else if (animState === 'jump' || animState === 'jump_prep') {
      blendRate = 18;
      target.spinePitch = animState === 'jump_prep' ? 0.14 : -0.05;
      target.lArmX = -1.12;
      target.rArmX = -1.12;
      target.lArmZ = -0.36 - armComp;
      target.rArmZ = 0.36 - armComp;
      target.lForeX = -0.46;
      target.rForeX = -0.46;
      target.lHipX = -0.58;
      target.rHipX = 0.28;
      target.lKneeX = 0.62;
      target.rKneeX = 0.28;
      target.lAnkleX = 0.24;
      target.rAnkleX = 0.2;
    } else if (animState === 'land') {
      blendRate = 22;
      target.waistY = 0.78;
      target.spinePitch = 0.18;
      target.lArmX = 0.22;
      target.rArmX = 0.22;
      target.lArmZ = -0.48 - armComp;
      target.rArmZ = 0.48 - armComp;
      target.lForeX = -0.55;
      target.rForeX = -0.55;
      target.lHipX = -0.32;
      target.rHipX = -0.32;
      target.lKneeX = 0.6;
      target.rKneeX = 0.6;
      target.lAnkleX = -0.28 + slopeComp;
      target.rAnkleX = -0.28 + slopeComp;
    } else if (animState === 'walk' || animState === 'run' || animState === 'slip') {
      const freq = animState === 'slip' ? Math.max(8, spd * 2.5) : Math.max(5.2, spd * 1.65);
      this.animTime += dt * freq;
      blendRate = 16;
      const isRun = animState === 'run';
      const amp = animState === 'slip' ? 0.56 : isRun ? 0.72 : 0.48;
      const stride = Math.sin(this.animTime) * amp;
      const lift = Math.abs(Math.sin(this.animTime));

      target.waistY = 0.87 + lift * (isRun ? 0.065 : 0.04);
      target.spinePitch = isRun ? 0.14 : 0.04;
      target.spineYaw = stride * 0.14;
      target.headPitch = isRun ? -0.08 : 0;

      target.lHipX = stride;
      target.rHipX = -stride;
      target.lKneeX = Math.max(0.05, -stride * 0.75 + (stride < 0 ? 0.22 : 0));
      target.rKneeX = Math.max(0.05, stride * 0.75 + (stride > 0 ? 0.22 : 0));
      target.lAnkleX = -target.lHipX * 0.35 - target.lKneeX * 0.4 + slopeComp;
      target.rAnkleX = -target.rHipX * 0.35 - target.rKneeX * 0.4 + slopeComp;

      const armSwing = stride * (isRun ? 0.75 : 0.55);
      const balanceFlare = Math.min(0.65, Math.abs(phys.rollAngle) * 1.4);
      target.lArmX = -armSwing;
      target.rArmX = armSwing;
      target.lArmZ = -0.24 - balanceFlare - armComp * 0.6;
      target.rArmZ = 0.24 + balanceFlare - armComp * 0.6;
      target.lForeX = isRun ? -0.78 + Math.max(0, -armSwing * 0.3) : -0.38;
      target.rForeX = isRun ? -0.78 + Math.max(0, armSwing * 0.3) : -0.38;
    } else {
      // Idle / Lean Left / Lean Right: subtle mechanical breathing, head look & counterbalance stance
      this.idleScanTime += dt * 2.1;
      blendRate = 10;
      const leaning = Math.abs(phys.rollAngle) > 0.14;
      target.waistY = 0.88 + Math.sin(this.idleScanTime) * 0.018 - (leaning ? 0.03 : 0);
      target.headYaw = Math.sin(this.idleScanTime * 0.45) * 0.11;
      target.headPitch = Math.cos(this.idleScanTime * 0.7) * 0.035;
      target.spineYaw = -phys.rollAngle * 0.22;
      target.lArmZ = -0.2 - armComp - (leaning ? 0.32 : 0);
      target.rArmZ = 0.2 - armComp + (leaning ? 0.32 : 0);
      target.lForeX = leaning ? -0.38 : -0.24;
      target.rForeX = leaning ? -0.38 : -0.24;
      target.lHipZ = leaning ? -0.08 : 0;
      target.rHipZ = leaning ? 0.08 : 0;
      target.lKneeX = leaning ? 0.18 : 0.05;
      target.rKneeX = leaning ? 0.18 : 0.05;
    }

    // Damped joint interpolation
    const p = this.pose;
    p.waistY = damp(p.waistY, target.waistY, blendRate, dt);
    p.spinePitch = damp(p.spinePitch, target.spinePitch, blendRate, dt);
    p.spineYaw = damp(p.spineYaw, target.spineYaw, blendRate, dt);
    p.spineRoll = damp(p.spineRoll, target.spineRoll, blendRate, dt);
    p.headYaw = damp(p.headYaw, target.headYaw, blendRate * 0.8, dt);
    p.headPitch = damp(p.headPitch, target.headPitch, blendRate * 0.8, dt);
    p.headRoll = damp(p.headRoll, target.headRoll, blendRate, dt);
    p.lArmX = damp(p.lArmX, target.lArmX, blendRate, dt);
    p.lArmZ = damp(p.lArmZ, target.lArmZ, blendRate, dt);
    p.rArmX = damp(p.rArmX, target.rArmX, blendRate, dt);
    p.rArmZ = damp(p.rArmZ, target.rArmZ, blendRate, dt);
    p.lForeX = damp(p.lForeX, target.lForeX, blendRate, dt);
    p.rForeX = damp(p.rForeX, target.rForeX, blendRate, dt);
    p.lWristZ = damp(p.lWristZ, target.lWristZ, blendRate, dt);
    p.rWristZ = damp(p.rWristZ, target.rWristZ, blendRate, dt);
    p.lHipX = damp(p.lHipX, target.lHipX, blendRate, dt);
    p.lHipZ = damp(p.lHipZ, target.lHipZ, blendRate, dt);
    p.rHipX = damp(p.rHipX, target.rHipX, blendRate, dt);
    p.rHipZ = damp(p.rHipZ, target.rHipZ, blendRate, dt);
    p.lKneeX = damp(p.lKneeX, target.lKneeX, blendRate, dt);
    p.rKneeX = damp(p.rKneeX, target.rKneeX, blendRate, dt);
    p.lAnkleX = damp(p.lAnkleX, target.lAnkleX, blendRate, dt);
    p.rAnkleX = damp(p.rAnkleX, target.rAnkleX, blendRate, dt);
    p.lAnkleZ = damp(p.lAnkleZ, target.lAnkleZ, blendRate, dt);
    p.rAnkleZ = damp(p.rAnkleZ, target.rAnkleZ, blendRate, dt);

    this.waistPivot.position.y = p.waistY;
    this.bodyPivot.rotation.set(p.spinePitch, p.spineYaw, p.spineRoll);
    this.headPivot.rotation.set(p.headPitch, p.headYaw, p.headRoll);
    this.leftArmPivot.rotation.set(p.lArmX, 0, p.lArmZ);
    this.rightArmPivot.rotation.set(p.rArmX, 0, p.rArmZ);
    this.leftForearmPivot.rotation.x = p.lForeX;
    this.rightForearmPivot.rotation.x = p.rForeX;
    this.leftHandPivot.rotation.z = p.lWristZ;
    this.rightHandPivot.rotation.z = p.rWristZ;
    this.leftLegPivot.rotation.set(p.lHipX, 0, p.lHipZ);
    this.rightLegPivot.rotation.set(p.rHipX, 0, p.rHipZ);
    this.leftKneePivot.rotation.x = p.lKneeX;
    this.rightKneePivot.rotation.x = p.rKneeX;
    this.leftAnklePivot.rotation.set(p.lAnkleX, 0, p.lAnkleZ);
    this.rightAnklePivot.rotation.set(p.rAnkleX, 0, p.rAnkleZ);
  }

  public dispose(): void {
    for (const tex of this.createdTextures) tex.dispose();
    this.createdTextures = [];
    this.root.dispose(false, true);
  }
}
