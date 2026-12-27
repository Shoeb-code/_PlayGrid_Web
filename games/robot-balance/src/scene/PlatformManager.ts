import {
  Color3,
  Color4,
  Constants,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  RawCubeTexture,
  RawTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { generatePbrTextureSet } from '@playgrid/game-sdk';
import type { ActiveCrystal } from '../managers/CollectibleManager.js';
import type {
  CreatureRuntime,
  ObstacleRuntime,
  PlatformRuntime,
} from '../physics/PhysicsManager.js';
import type { BalanceLevelDefinition, BalanceWorldDefinition } from '../types.js';

function createEnvCube(scene: Scene, world: BalanceWorldDefinition): RawCubeTexture {
  const size = 32;
  const makeFace = (top: [number, number, number], bot: [number, number, number]) => {
    const buf = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const v = y / (size - 1);
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        buf[i] = Math.round(Math.min(255, (top[0] * (1 - v) + bot[0] * v) * 255));
        buf[i + 1] = Math.round(Math.min(255, (top[1] * (1 - v) + bot[1] * v) * 255));
        buf[i + 2] = Math.round(Math.min(255, (top[2] * (1 - v) + bot[2] * v) * 255));
        buf[i + 3] = 255;
      }
    }
    return buf;
  };

  const skyBoost: [number, number, number] = [
    Math.min(1, world.skyTop[0] * 1.45 + 0.14),
    Math.min(1, world.skyTop[1] * 1.45 + 0.16),
    Math.min(1, world.skyTop[2] * 1.45 + 0.2),
  ];
  const horBoost: [number, number, number] = [
    Math.min(1, world.skyHorizon[0] * 1.3 + 0.22),
    Math.min(1, world.skyHorizon[1] * 1.3 + 0.22),
    Math.min(1, world.skyHorizon[2] * 1.3 + 0.22),
  ];
  const groundBounce: [number, number, number] = [0.22, 0.2, 0.18];

  const side = makeFace(skyBoost, horBoost);
  const top = makeFace(skyBoost, skyBoost);
  const bot = makeFace(groundBounce, groundBounce);
  const isWebGpu = Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);

  return new RawCubeTexture(
    scene,
    [side, side, top, bot, side, side],
    size,
    Constants.TEXTUREFORMAT_RGBA,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
    !isWebGpu,
    false,
    isWebGpu ? Constants.TEXTURE_BILINEAR_SAMPLINGMODE : Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
  );
}

function createSkyDomeTex(scene: Scene, world: BalanceWorldDefinition): DynamicTexture {
  const tex = new DynamicTexture(`rbSky-${world.slug}`, { width: 512, height: 256 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  const tc = `rgb(${Math.round(world.skyTop[0] * 255)},${Math.round(world.skyTop[1] * 255)},${Math.round(world.skyTop[2] * 255)})`;
  const hc = `rgb(${Math.round(world.skyHorizon[0] * 255)},${Math.round(world.skyHorizon[1] * 255)},${Math.round(world.skyHorizon[2] * 255)})`;
  g.addColorStop(0, tc);
  g.addColorStop(0.58, hc);
  g.addColorStop(1, hc);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Atmospheric cloud bands or subtle stars depending on world altitude
  if (world.slug === 'sky-islands' || world.slug === 'frozen-laboratory') {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.ellipse((i * 73) % 512, 118 + (i % 5) * 14, 42 + (i % 3) * 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world.slug === 'gravity-dimension') {
    ctx.fillStyle = 'rgba(245,235,255,0.48)';
    for (let i = 0; i < 95; i++) {
      ctx.fillRect((i * 89) % 512, (i * 37) % 130, i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1);
    }
  }
  tex.update();
  return tex;
}

function createIndustrialDeckTex(
  scene: Scene,
  baseRgb: [number, number, number],
  trimRgb: [number, number, number],
  slug: string
): DynamicTexture {
  const tex = new DynamicTexture(`rbDeckTex-${slug}`, { width: 256, height: 256 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const r = Math.round(Math.min(255, baseRgb[0] * 255 + 24));
  const g = Math.round(Math.min(255, baseRgb[1] * 255 + 24));
  const b = Math.round(Math.min(255, baseRgb[2] * 255 + 26));

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed metal surface grain & diamond grip center walkway
  ctx.fillStyle = 'rgba(18, 20, 24, 0.34)';
  ctx.fillRect(42, 0, 172, 256);

  // Micro tread ribbing across center grip mat
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let y = 0; y < 256; y += 12) {
    ctx.fillRect(48, y, 160, 4);
  }

  // Structural panel seams + corner rivets
  ctx.strokeStyle = 'rgba(8, 10, 12, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Safety trim stripes along left/right edges
  const tr = Math.round(trimRgb[0] * 255);
  const tg = Math.round(trimRgb[1] * 255);
  const tb = Math.round(trimRgb[2] * 255);
  ctx.fillStyle = `rgba(${tr},${tg},${tb},0.55)`;
  ctx.fillRect(10, 0, 6, 256);
  ctx.fillRect(240, 0, 6, 256);

  // Corner bolt heads
  ctx.fillStyle = 'rgba(220, 224, 230, 0.45)';
  for (const bx of [22, 234]) {
    for (const by of [20, 114, 142, 236]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

function createFloorTex(scene: Scene, world: BalanceWorldDefinition): DynamicTexture {
  const tex = new DynamicTexture(`rbWorldFloorTex-${world.slug}`, { width: 512, height: 512 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  if (world.slug === 'lava-fortress') {
    ctx.fillStyle = '#1E0D0A';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 64 + 18);
      ctx.lineTo(240, i * 64 + 44);
      ctx.lineTo(512, i * 64 + 12);
      ctx.stroke();
    }
  } else if (world.slug === 'sky-islands') {
    ctx.fillStyle = '#183452';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(215, 234, 252, 0.16)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.ellipse((i * 113) % 512, (i * 89) % 512, 85, 34, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world.slug === 'frozen-laboratory') {
    ctx.fillStyle = '#0D2134';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(148, 220, 245, 0.16)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 56, 0);
      ctx.lineTo(((i * 56) + 120) % 512, 512);
      ctx.stroke();
    }
  } else {
    // Industrial brushed concrete & steel bay floor
    ctx.fillStyle = '#111419';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 3;
    for (let g = 0; g <= 512; g += 128) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
    }
  }

  tex.update();
  return tex;
}

export class PlatformManager {
  public readonly shadowGen?: ShadowGenerator;
  public readonly worldRoot: TransformNode;
  public readonly levelRoot: TransformNode;
  private hemiLight?: HemisphericLight;
  private sunLight?: DirectionalLight;
  private envTex?: RawCubeTexture;
  private skyTex?: DynamicTexture;
  private floorTex?: DynamicTexture;
  private createdTextures: Texture[] = [];
  private platformMeshes = new Map<string, TransformNode>();
  private obstacleMeshes = new Map<
    string,
    { root: TransformNode; arm1: TransformNode; arm2?: TransformNode; swingPivot?: TransformNode }
  >();
  private creatureMeshes = new Map<
    string,
    { root: TransformNode; body: TransformNode; rotorOrLegs?: TransformNode[] }
  >();
  private checkpointRings = new Map<string, StandardMaterial>();
  private crystalMeshes = new Map<string, Mesh>();
  private scenerySpinNodes: TransformNode[] = [];
  private particleNodes: Array<{ mesh: Mesh; baseY: number; phase: number }> = [];

  constructor(
    scene: Scene,
    world: BalanceWorldDefinition,
    level: BalanceLevelDefinition,
    platforms: PlatformRuntime[],
    crystals: ActiveCrystal[],
    shadowsEnabled = true,
    obstacles: ObstacleRuntime[] = [],
    creatures: CreatureRuntime[] = []
  ) {
    this.worldRoot = new TransformNode(`balanceWorldRoot-${world.slug}`, scene);
    this.levelRoot = new TransformNode(`balanceLevelRoot-${world.slug}`, scene);

    scene.clearColor = new Color4(world.skyHorizon[0], world.skyHorizon[1], world.skyHorizon[2], 1);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogColor = new Color3(...world.fogColor);
    scene.fogDensity = world.slug === 'lava-fortress' ? 0.0054 : 0.0042;

    const hasGpu =
      Boolean((scene.getEngine() as unknown as { _gl?: unknown })._gl) ||
      Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);

    if (hasGpu) {
      this.envTex = createEnvCube(scene, world);
      scene.environmentTexture = this.envTex;
      scene.environmentIntensity = 1.05;

      if (scene.imageProcessingConfiguration) {
        scene.imageProcessingConfiguration.toneMappingEnabled = true;
        scene.imageProcessingConfiguration.toneMappingType =
          ImageProcessingConfiguration.TONEMAPPING_ACES;
        scene.imageProcessingConfiguration.exposure = 1.04;
        scene.imageProcessingConfiguration.contrast = 1.06;
      }
    }

    // Compute course bounding box so sky dome, floor & architectural landmarks wrap all turns cleanly
    let minX = 0;
    let maxX = 0;
    let minZ = 0;
    let maxZ = 0;
    for (const p of platforms) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    const midX = (minX + maxX) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;
    const worldSpan = Math.max(420, maxX - minX + 300, maxZ - minZ + 300);

    if (hasGpu) {
      this.skyTex = createSkyDomeTex(scene, world);
      const skyDome = MeshBuilder.CreateSphere(
        'rbSkyDome',
        { diameter: worldSpan * 2.1, segments: 18, sideOrientation: Mesh.BACKSIDE },
        scene
      );
      skyDome.parent = this.worldRoot;
      skyDome.position.set(midX, 0, midZ);
      const skyMat = new StandardMaterial('rbSkyMat', scene);
      skyMat.emissiveTexture = this.skyTex;
      skyMat.diffuseColor = Color3.Black();
      skyMat.specularColor = Color3.Black();
      skyMat.disableLighting = true;
      skyMat.fogEnabled = false;
      skyDome.material = skyMat;
      skyDome.isPickable = false;
    }

    const hemi = new HemisphericLight('rbHemi', new Vector3(0, 1, 0), scene);
    hemi.intensity = 0.78;
    hemi.diffuse = new Color3(0.92, 0.95, 1.0);
    hemi.groundColor = new Color3(0.24, 0.2, 0.18);
    this.hemiLight = hemi;

    const sun = new DirectionalLight('rbSun', new Vector3(-0.46, -0.82, 0.34), scene);
    sun.position = new Vector3(midX + 30, 52, midZ - 26);
    sun.intensity = 1.48;
    sun.diffuse = new Color3(1.0, 0.96, 0.9);
    sun.shadowMinZ = 4;
    sun.shadowMaxZ = 180;
    this.sunLight = sun;

    if (hasGpu) {
      this.shadowGen = new ShadowGenerator(shadowsEnabled ? 1024 : 512, sun);
      this.shadowGen.useBlurExponentialShadowMap = shadowsEnabled;
      this.shadowGen.blurKernel = shadowsEnabled ? 6 : 2;
      this.shadowGen.forceBackFacesOnly = true;
    }

    // Shared Procedural PBR Alloy Normal/ORM Maps
    const alloyPbr = generatePbrTextureSet('platform-brushed-alloy', 64);
    let alloyNorm: RawTexture | null = null;
    let alloyOrm: RawTexture | null = null;
    let deckTex: DynamicTexture | null = null;
    if (hasGpu) {
      alloyNorm = RawTexture.CreateRGBATexture(alloyPbr.normalRgba, 64, 64, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
      alloyNorm.wrapU = Texture.WRAP_ADDRESSMODE;
      alloyNorm.wrapV = Texture.WRAP_ADDRESSMODE;
      alloyNorm.gammaSpace = false;

      alloyOrm = RawTexture.CreateRGBATexture(alloyPbr.ormRgba, 64, 64, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
      alloyOrm.wrapU = Texture.WRAP_ADDRESSMODE;
      alloyOrm.wrapV = Texture.WRAP_ADDRESSMODE;
      alloyOrm.gammaSpace = false;

      deckTex = createIndustrialDeckTex(scene, world.platformBaseColor, world.platformTrimColor, world.slug);
      this.createdTextures.push(alloyNorm, alloyOrm, deckTex);
    }

    // Architectural PBR Materials
    const deckMat = new PBRMaterial('rbDeckMat', scene);
    deckMat.albedoColor = new Color3(0.95, 0.96, 0.98);
    if (deckTex) deckMat.albedoTexture = deckTex;
    else deckMat.albedoColor = new Color3(...world.platformBaseColor);
    deckMat.metallic = 0.42;
    deckMat.roughness = 0.44;
    if (alloyNorm) {
      deckMat.bumpTexture = alloyNorm;
      deckMat.bumpTexture.level = 0.35;
    }
    if (alloyOrm) {
      deckMat.metallicTexture = alloyOrm;
      deckMat.useRoughnessFromMetallicTextureAlpha = false;
      deckMat.useRoughnessFromMetallicTextureGreen = true;
      deckMat.useMetallnessFromMetallicTextureBlue = false;
      deckMat.useAmbientOcclusionFromMetallicTextureRed = true;
    }

    const pillarMat = new PBRMaterial('rbPillarMat', scene);
    pillarMat.albedoColor = new Color3(0.14, 0.16, 0.19);
    pillarMat.metallic = 0.72;
    pillarMat.roughness = 0.42;
    if (alloyNorm) pillarMat.bumpTexture = alloyNorm;

    const beamSteelMat = new PBRMaterial('rbBeamSteelMat', scene);
    beamSteelMat.albedoColor = new Color3(0.28, 0.31, 0.35);
    beamSteelMat.metallic = 0.82;
    beamSteelMat.roughness = 0.3;
    if (alloyNorm) beamSteelMat.bumpTexture = alloyNorm;

    const trimMat = new PBRMaterial('rbTrimMat', scene);
    trimMat.albedoColor = new Color3(...world.platformTrimColor);
    trimMat.emissiveColor = new Color3(
      world.platformTrimColor[0] * 0.28,
      world.platformTrimColor[1] * 0.28,
      world.platformTrimColor[2] * 0.28
    );
    trimMat.metallic = 0.65;
    trimMat.roughness = 0.26;

    const iceMat = new PBRMaterial('rbIceMat', scene);
    iceMat.albedoColor = new Color3(0.56, 0.86, 0.98);
    iceMat.metallic = 0.12;
    iceMat.roughness = 0.08;
    iceMat.clearCoat.isEnabled = true;
    iceMat.clearCoat.intensity = 0.9;
    iceMat.alpha = 0.9;

    const springMat = new PBRMaterial('rbSpringMat', scene);
    springMat.albedoColor = new Color3(0.16, 0.86, 0.48);
    springMat.emissiveColor = new Color3(0.08, 0.38, 0.2);
    springMat.metallic = 0.55;
    springMat.roughness = 0.25;

    const collapseMat = new PBRMaterial('rbCollapseMat', scene);
    collapseMat.albedoColor = new Color3(0.62, 0.26, 0.14);
    collapseMat.metallic = 0.45;
    collapseMat.roughness = 0.48;
    if (alloyNorm) collapseMat.bumpTexture = alloyNorm;

    const finishMat = new PBRMaterial('rbFinishMat', scene);
    finishMat.albedoColor = new Color3(0.18, 0.88, 0.58);
    finishMat.emissiveColor = new Color3(0.08, 0.48, 0.3);
    finishMat.metallic = 0.7;
    finishMat.roughness = 0.22;

    const stoneEnvMat = new PBRMaterial('rbEnvRockMat', scene);
    stoneEnvMat.albedoColor =
      world.slug === 'lava-fortress'
        ? new Color3(0.15, 0.1, 0.09)
        : world.slug === 'frozen-laboratory'
          ? new Color3(0.52, 0.76, 0.9)
          : new Color3(0.24, 0.29, 0.26);
    stoneEnvMat.metallic = world.slug === 'frozen-laboratory' ? 0.18 : 0.06;
    stoneEnvMat.roughness = world.slug === 'frozen-laboratory' ? 0.18 : 0.86;

    // Stationary World Ground Deck below the entire 3D course
    if (hasGpu) {
      this.floorTex = createFloorTex(scene, world);
      this.floorTex.uScale = Math.round(worldSpan / 22);
      this.floorTex.vScale = Math.round(worldSpan / 22);

      const baseFloor = MeshBuilder.CreateGround('rbWorldFloor', { width: worldSpan, height: worldSpan }, scene);
      baseFloor.parent = this.worldRoot;
      baseFloor.position.set(midX, level.fallLimitY - 2.0, midZ);
      const floorMat = new PBRMaterial('rbWorldFloorMat', scene);
      floorMat.albedoTexture = this.floorTex;
      floorMat.roughness = 0.88;
      floorMat.metallic = 0.08;
      if (world.slug === 'lava-fortress') {
        floorMat.emissiveTexture = this.floorTex;
        floorMat.emissiveColor = new Color3(0.32, 0.14, 0.06);
      }
      baseFloor.material = floorMat;
      baseFloor.isPickable = false;
    }

    // Distant Perimeter Architectural Ring (skyline silhouettes / structural bays / mountain peaks)
    for (let ring = 0; ring < 14; ring++) {
      const ang = (ring / 14) * Math.PI * 2;
      const dist = worldSpan * 0.38;
      const bx = midX + Math.cos(ang) * dist;
      const bz = midZ + Math.sin(ang) * dist;
      const h = 38 + (ring % 4) * 16;

      if (world.slug === 'sky-islands' || world.slug === 'lava-fortress' || world.slug === 'frozen-laboratory') {
        const peak = MeshBuilder.CreateCylinder(
          `rbPeak-${ring}`,
          { diameterTop: 4, diameterBottom: 34 + (ring % 3) * 10, height: h, tessellation: 6 },
          scene
        );
        peak.parent = this.worldRoot;
        peak.position.set(bx, level.fallLimitY + h * 0.35 - 4, bz);
        peak.rotation.y = ang;
        peak.material = stoneEnvMat;
        peak.freezeWorldMatrix();
      } else {
        const silo = MeshBuilder.CreateBox(
          `rbSkyline-${ring}`,
          { width: 16 + (ring % 3) * 6, height: h, depth: 16 + ((ring + 1) % 3) * 6 },
          scene
        );
        silo.parent = this.worldRoot;
        silo.position.set(bx, level.fallLimitY + h * 0.35 - 4, bz);
        silo.rotation.y = ang;
        silo.material = pillarMat;
        silo.freezeWorldMatrix();
      }
    }

    // World-Specific Flanking 3D Architecture along the track waypoints
    for (let i = 0; i < platforms.length; i += 2) {
      const p = platforms[i];
      const side = i % 4 === 0 ? -1 : 1;
      const lateralDist = p.spec.size.x * 0.5 + 12.5 + (i % 3) * 3.0;
      const rightX = Math.cos(p.yawRad);
      const rightZ = -Math.sin(p.yawRad);
      const deco = new TransformNode(`rbEnv-${i}`, scene);
      deco.parent = this.worldRoot;
      deco.position.set(p.x + side * rightX * lateralDist, p.y - 3 + (i % 3) * 1.2, p.z + side * rightZ * lateralDist);
      deco.rotation.y = p.yawRad;

      if (world.slug === 'training-grounds' || world.slug === 'mechanical-factory') {
        // Industrial Twin Structural Column + Cross-Beam Cantilever
        const col = MeshBuilder.CreateBox(`rbCol-${i}`, { width: 2.2, height: 26 + (i % 3) * 4, depth: 2.4 }, scene);
        col.parent = deco;
        col.position.y = -5;
        col.material = pillarMat;

        const brace = MeshBuilder.CreateBox(`rbBrace-${i}`, { width: 5.2, height: 0.7, depth: 1.4 }, scene);
        brace.parent = deco;
        brace.position.set(-side * 1.8, 5.2, 0);
        brace.material = beamSteelMat;

        const beaconBand = MeshBuilder.CreateBox(`rbBand-${i}`, { width: 2.32, height: 0.32, depth: 2.52 }, scene);
        beaconBand.parent = deco;
        beaconBand.position.y = 4.2;
        beaconBand.material = trimMat;

        if (world.slug === 'mechanical-factory' && i % 4 === 0) {
          const cogPivot = new TransformNode(`rbCogP-${i}`, scene);
          cogPivot.parent = deco;
          cogPivot.position.set(-side * 2.2, 2.5, 0);
          const cog = MeshBuilder.CreateCylinder(`rbCog-${i}`, { diameter: 5.4, height: 0.75, tessellation: 10 }, scene);
          cog.rotation.z = Math.PI / 2;
          cog.parent = cogPivot;
          cog.material = beamSteelMat;
          this.scenerySpinNodes.push(cogPivot);
        }
      } else if (world.slug === 'sky-islands') {
        // Floating Rocky Island Pillar + Stylized Cloud Cap
        const rockIsland = MeshBuilder.CreateCylinder(`rbMesa-${i}`, { diameterTop: 6.8, diameterBottom: 2.0, height: 14, tessellation: 7 }, scene);
        rockIsland.parent = deco;
        rockIsland.position.y = -5.5;
        rockIsland.material = stoneEnvMat;

        const cap = MeshBuilder.CreateCylinder(`rbMesaCap-${i}`, { diameter: 7.4, height: 1.1, tessellation: 7 }, scene);
        cap.parent = deco;
        cap.position.y = 1.6;
        cap.material = deckMat;
      } else if (world.slug === 'lava-fortress') {
        // Obsidian Basalt Monolith + Copper Magma Band
        const mono = MeshBuilder.CreateCylinder(`rbLavaMon-${i}`, { diameterTop: 2.4, diameterBottom: 4.8, height: 28, tessellation: 6 }, scene);
        mono.parent = deco;
        mono.position.y = -5;
        mono.material = stoneEnvMat;

        const vent = MeshBuilder.CreateTorus(`rbLavaVent-${i}`, { diameter: 3.4, thickness: 0.35, tessellation: 12 }, scene);
        vent.parent = deco;
        vent.position.y = 2.5;
        vent.material = trimMat;
      } else if (world.slug === 'frozen-laboratory') {
        // Faceted Cryo Crystal Spire
        const spire = MeshBuilder.CreateCylinder(`rbCryoSpire-${i}`, { diameterTop: 0.4, diameterBottom: 4.2, height: 18 + (i % 3) * 4, tessellation: 5 }, scene);
        spire.parent = deco;
        spire.position.y = 0;
        spire.material = iceMat;
      } else {
        // Gravity Dimension Orbital Pylon + Slow-Spinning Gyro Ring
        const pylon = MeshBuilder.CreateBox(`rbOrbPyl-${i}`, { width: 1.8, height: 26, depth: 1.8 }, scene);
        pylon.parent = deco;
        pylon.position.y = -4;
        pylon.material = pillarMat;

        const ringPivot = new TransformNode(`rbEnvRingP-${i}`, scene);
        ringPivot.parent = deco;
        ringPivot.position.set(-side * 1.4, 4.2, 0);
        const gear = MeshBuilder.CreateTorus(`rbEnvRing-${i}`, { diameter: 5.0, thickness: 0.28, tessellation: 18 }, scene);
        gear.parent = ringPivot;
        gear.material = trimMat;
        this.scenerySpinNodes.push(ringPivot);
      }

      // Subtle atmospheric dust motes
      const pt = MeshBuilder.CreatePolyhedron(`rbDust-${i}`, { type: 1, size: 0.12 }, scene);
      pt.parent = this.worldRoot;
      const baseY = p.y + 1.9 + (i % 3) * 0.65;
      pt.position.set(p.x - side * rightX * 4.8, baseY, p.z - side * rightZ * 4.8);
      pt.material = trimMat;
      this.particleNodes.push({ mesh: pt, baseY, phase: i * 0.7 });
    }

    // === BUILD ARCHITECTURAL 3D PLATFORMS ===
    for (const p of platforms) {
      const node = new TransformNode(`plat-${p.spec.id}`, scene);
      node.parent = this.levelRoot;
      node.position.set(p.x, p.y, p.z);

      const { x: w, y: h, z: l } = p.spec.size;

      if (p.spec.kind === 'beam') {
        const topFlange = MeshBuilder.CreateBox(`beamTop-${p.spec.id}`, { width: w, height: h * 0.4, depth: l }, scene);
        topFlange.parent = node;
        topFlange.position.y = h * 0.29;
        topFlange.material = beamSteelMat;
        topFlange.receiveShadows = true;

        const web = MeshBuilder.CreateBox(`beamWeb-${p.spec.id}`, { width: w * 0.42, height: h * 0.66, depth: l * 0.98 }, scene);
        web.parent = node;
        web.position.y = -h * 0.18;
        web.material = pillarMat;

        const botFlange = MeshBuilder.CreateBox(`beamBot-${p.spec.id}`, { width: w * 0.9, height: h * 0.26, depth: l }, scene);
        botFlange.parent = node;
        botFlange.position.y = -h * 0.55;
        botFlange.material = pillarMat;

        const guide = MeshBuilder.CreateBox(`beamGuide-${p.spec.id}`, { width: 0.09, height: 0.03, depth: l * 0.96 }, scene);
        guide.parent = node;
        guide.position.y = h * 0.5 + 0.008;
        guide.material = trimMat;
      } else if (p.spec.kind === 'rotating') {
        const disc = MeshBuilder.CreateCylinder(`rotDisc-${p.spec.id}`, { diameter: w, height: h, tessellation: 24 }, scene);
        disc.parent = node;
        disc.material = deckMat;
        disc.receiveShadows = true;

        const rim = MeshBuilder.CreateTorus(`rotRim-${p.spec.id}`, { diameter: w * 0.95, thickness: 0.1, tessellation: 24 }, scene);
        rim.parent = node;
        rim.position.y = h * 0.46;
        rim.material = trimMat;

        for (let t = 0; t < 8; t++) {
          const ang = (t / 8) * Math.PI * 2;
          const tooth = MeshBuilder.CreateBox(`tooth-${p.spec.id}-${t}`, { width: 0.46, height: h * 0.68, depth: 0.42 }, scene);
          tooth.parent = node;
          tooth.position.set(Math.cos(ang) * (w * 0.5), 0, Math.sin(ang) * (w * 0.5));
          tooth.rotation.y = -ang;
          tooth.material = beamSteelMat;
        }
      } else {
        const deck = MeshBuilder.CreateBox(`deck-${p.spec.id}`, { width: w, height: h, depth: l }, scene);
        deck.parent = node;
        deck.material =
          p.spec.kind === 'ice'
            ? iceMat
            : p.spec.kind === 'collapsing'
              ? collapseMat
              : deckMat;
        deck.receiveShadows = true;

        // Edge safety rail curbs (low perimeter lip for clear silhouette readability)
        for (const sx of [-w * 0.49, w * 0.49]) {
          const railLip = MeshBuilder.CreateBox(`lip-${p.spec.id}-${sx}`, { width: 0.09, height: 0.09, depth: l }, scene);
          railLip.parent = node;
          railLip.position.set(sx, h * 0.5 + 0.02, 0);
          railLip.material = p.spec.isFinish ? finishMat : p.spec.kind === 'spring' ? springMat : trimMat;
        }

        const lowerChassis = MeshBuilder.CreateBox(`lower-${p.spec.id}`, { width: w * 0.92, height: h * 0.45, depth: l * 0.92 }, scene);
        lowerChassis.parent = node;
        lowerChassis.position.y = -h * 0.44;
        lowerChassis.material = pillarMat;

        if (
          p.spec.kind === 'stable' ||
          p.spec.kind === 'tilting' ||
          p.spec.kind === 'spring' ||
          p.spec.kind === 'ice'
        ) {
          const collar = MeshBuilder.CreateBox(`col-${p.spec.id}`, { width: w * 0.72, height: 0.42, depth: l * 0.72 }, scene);
          collar.parent = node;
          collar.position.y = -h * 0.5 - 0.21;
          collar.material = beamSteelMat;

          const shaft = MeshBuilder.CreateCylinder(
            `shaft-${p.spec.id}`,
            { diameterTop: Math.min(w, l) * 0.52, diameterBottom: Math.min(w, l) * 0.4, height: 15, tessellation: 10 },
            scene
          );
          shaft.parent = node;
          shaft.position.y = -h * 0.5 - 7.7;
          shaft.material = pillarMat;
        }

        if (p.spec.kind === 'moving' || p.spec.kind === 'floating') {
          const pod = MeshBuilder.CreateCylinder(
            `thruster-${p.spec.id}`,
            { diameterTop: Math.min(w, l) * 0.48, diameterBottom: 0.28, height: 0.46, tessellation: 12 },
            scene
          );
          pod.parent = node;
          pod.position.y = -h * 0.5 - 0.23;
          pod.material = trimMat;
        }

        if (p.spec.kind === 'swinging') {
          for (const sx of [-w * 0.46, w * 0.46]) {
            for (const sz of [-l * 0.4, l * 0.4]) {
              const cable = MeshBuilder.CreateCylinder(`cable-${p.spec.id}-${sx}-${sz}`, { diameter: 0.06, height: 5.5, tessellation: 6 }, scene);
              cable.parent = node;
              cable.position.set(sx, 2.75, sz);
              cable.material = beamSteelMat;
            }
          }
        }

        if (p.spec.kind === 'tilting') {
          const axle = MeshBuilder.CreateCylinder(`axle-${p.spec.id}`, { diameter: 0.34, height: l * 1.06, tessellation: 12 }, scene);
          axle.rotation.x = Math.PI / 2;
          axle.parent = node;
          axle.position.y = -h * 0.5 - 0.14;
          axle.material = trimMat;
        }

        if (p.spec.kind === 'spring') {
          const pad = MeshBuilder.CreateCylinder(
            `springPad-${p.spec.id}`,
            { diameter: Math.min(w, l) * 0.72, height: 0.24, tessellation: 16 },
            scene
          );
          pad.parent = node;
          pad.position.y = h * 0.5 + 0.12;
          pad.material = springMat;
        }
      }

      if (p.spec.isCheckpoint) {
        const cpMat = new StandardMaterial(`cpMat-${p.spec.id}`, scene);
        cpMat.diffuseColor = new Color3(0.55, 0.58, 0.64);
        cpMat.emissiveColor = new Color3(0.24, 0.22, 0.18);
        const beacon = MeshBuilder.CreateTorus(`cpRing-${p.spec.id}`, { diameter: 2.0, thickness: 0.11, tessellation: 20 }, scene);
        beacon.parent = node;
        beacon.position.y = h * 0.5 + 0.06;
        beacon.rotation.x = Math.PI / 2;
        beacon.material = cpMat;
        this.checkpointRings.set(p.spec.id, cpMat);
      }

      if (p.spec.isFinish) {
        for (const sx of [-w * 0.42, w * 0.42]) {
          const pylon = MeshBuilder.CreateBox(`finPylon-${p.spec.id}-${sx}`, { width: 0.34, height: 3.6, depth: 0.34 }, scene);
          pylon.parent = node;
          pylon.position.set(sx, h * 0.5 + 1.8, 0);
          pylon.material = beamSteelMat;
        }
        const header = MeshBuilder.CreateBox('finishHeader', { width: w * 0.92, height: 0.42, depth: 0.4 }, scene);
        header.parent = node;
        header.position.y = h * 0.5 + 3.65;
        header.material = finishMat;
      }

      this.platformMeshes.set(p.spec.id, node);
    }

    // Collectible Energy Crystals
    const crystalMat = new PBRMaterial('rbCrystalMat', scene);
    crystalMat.albedoColor = new Color3(0.98, 0.68, 0.32);
    crystalMat.emissiveColor = new Color3(0.62, 0.36, 0.12);
    crystalMat.metallic = 0.55;
    crystalMat.roughness = 0.12;

    for (const c of crystals) {
      const m = MeshBuilder.CreatePolyhedron(`crys-${c.spec.id}`, { type: 1, size: 0.42 }, scene);
      m.parent = this.levelRoot;
      m.position.set(c.spec.position.x, c.spec.position.y, c.spec.position.z);
      m.material = crystalMat;
      this.crystalMeshes.set(c.spec.id, m);
    }

    // Hazard Materials & 3D Mechanical Obstacles
    const dangerMat = new PBRMaterial('rbDangerMat', scene);
    dangerMat.albedoColor = new Color3(0.88, 0.24, 0.18);
    dangerMat.emissiveColor = new Color3(0.42, 0.08, 0.05);
    dangerMat.metallic = 0.42;
    dangerMat.roughness = 0.28;

    const metalHazMat = new PBRMaterial('rbMetalHazMat', scene);
    metalHazMat.albedoColor = new Color3(0.32, 0.35, 0.4);
    metalHazMat.metallic = 0.9;
    metalHazMat.roughness = 0.24;

    for (const o of obstacles) {
      const sp = o.spec;
      const root = new TransformNode(`hzRoot-${sp.id}`, scene);
      root.parent = this.levelRoot;
      root.position.set(o.x, o.y, o.z);
      const arm1 = new TransformNode(`hzArm1-${sp.id}`, scene);
      arm1.parent = root;

      if (sp.kind === 'spinning_rod' || sp.kind === 'double_rods') {
        const post = MeshBuilder.CreateCylinder(`hzPost-${sp.id}`, { diameter: 0.42, height: sp.height + 0.75, tessellation: 12 }, scene);
        post.parent = root;
        post.position.y = (sp.height + 0.75) * 0.5;
        post.material = metalHazMat;

        const rod = MeshBuilder.CreateCylinder(`hzRod1-${sp.id}`, { diameter: 0.26, height: sp.radius * 2, tessellation: 12 }, scene);
        rod.rotation.z = Math.PI / 2;
        rod.parent = arm1;
        arm1.position.y = sp.height;
        rod.material = dangerMat;

        let arm2: TransformNode | undefined;
        if (sp.kind === 'double_rods') {
          arm2 = new TransformNode(`hzArm2-${sp.id}`, scene);
          arm2.parent = root;
          arm2.position.y = sp.height + 0.52;
          const rod2 = MeshBuilder.CreateCylinder(`hzRod2-${sp.id}`, { diameter: 0.24, height: sp.radius * 1.8, tessellation: 12 }, scene);
          rod2.rotation.z = Math.PI / 2;
          rod2.parent = arm2;
          rod2.material = trimMat;
        }
        this.obstacleMeshes.set(sp.id, { root, arm1, arm2 });
      } else if (sp.kind === 'spinning_hammer') {
        const hub = MeshBuilder.CreateCylinder(`hmHub-${sp.id}`, { diameter: 0.55, height: 1.2, tessellation: 12 }, scene);
        hub.parent = root;
        hub.position.y = 0.6;
        hub.material = metalHazMat;

        arm1.position.y = sp.height;
        const shaft = MeshBuilder.CreateBox(`hmShaft-${sp.id}`, { width: sp.radius, height: 0.18, depth: 0.18 }, scene);
        shaft.parent = arm1;
        shaft.position.x = sp.radius * 0.5;
        shaft.material = metalHazMat;

        const head = MeshBuilder.CreateBox(`hmHead-${sp.id}`, { width: 0.55, height: 0.65, depth: 0.72 }, scene);
        head.parent = arm1;
        head.position.x = sp.radius;
        head.material = dangerMat;
        this.obstacleMeshes.set(sp.id, { root, arm1 });
      } else if (sp.kind === 'pendulum') {
        const crossbar = MeshBuilder.CreateBox(`penFrame-${sp.id}`, { width: sp.radius * 2.2, height: 0.24, depth: 0.24 }, scene);
        crossbar.parent = root;
        crossbar.position.y = sp.height + 0.8;
        crossbar.material = metalHazMat;
        crossbar.rotation.y = ((sp.yawDeg ?? 0) * Math.PI) / 180;

        const swingPivot = new TransformNode(`penSw-${sp.id}`, scene);
        swingPivot.parent = crossbar;
        const cable = MeshBuilder.CreateCylinder(`penCab-${sp.id}`, { diameter: 0.09, height: sp.radius * 0.85, tessellation: 8 }, scene);
        cable.parent = swingPivot;
        cable.position.y = -sp.radius * 0.42;
        cable.material = metalHazMat;

        const ball = MeshBuilder.CreateSphere(`penBall-${sp.id}`, { diameter: 0.92, segments: 14 }, scene);
        ball.parent = swingPivot;
        ball.position.y = -sp.radius * 0.85;
        ball.material = dangerMat;
        this.obstacleMeshes.set(sp.id, { root, arm1, swingPivot });
      } else {
        const wall = MeshBuilder.CreateBox(`barWall-${sp.id}`, { width: 0.55, height: sp.height, depth: 1.2 }, scene);
        wall.parent = arm1;
        wall.position.y = sp.height * 0.5;
        wall.material = sp.kind === 'laser_gate' ? dangerMat : metalHazMat;
        root.rotation.y = ((sp.yawDeg ?? 0) * Math.PI) / 180;
        this.obstacleMeshes.set(sp.id, { root, arm1 });
      }
    }

    // 3D Stylized Animated Creatures
    const stoneMat = new PBRMaterial('rbStoneMat', scene);
    stoneMat.albedoColor = new Color3(0.32, 0.24, 0.22);
    stoneMat.metallic = 0.25;
    stoneMat.roughness = 0.72;

    const blobMat = new PBRMaterial('rbBlobMat', scene);
    blobMat.albedoColor = new Color3(0.18, 0.85, 0.58);
    blobMat.emissiveColor = new Color3(0.06, 0.3, 0.18);
    blobMat.metallic = 0.18;
    blobMat.roughness = 0.18;

    for (const c of creatures) {
      const sp = c.spec;
      const root = new TransformNode(`crRoot-${sp.id}`, scene);
      root.parent = this.levelRoot;
      const body = new TransformNode(`crBody-${sp.id}`, scene);
      body.parent = root;
      const parts: TransformNode[] = [];

      if (sp.kind === 'rock_beast') {
        const boulder = MeshBuilder.CreateIcoSphere(`crRock-${sp.id}`, { radius: 0.58, subdivisions: 1, flat: true }, scene);
        boulder.parent = body;
        boulder.position.y = 0.58;
        boulder.material = stoneMat;
        const eye = MeshBuilder.CreateBox(`crRockEye-${sp.id}`, { width: 0.48, height: 0.14, depth: 0.2 }, scene);
        eye.parent = body;
        eye.position.set(0, 0.66, 0.46);
        eye.material = dangerMat;
      } else if (sp.kind === 'mech_spider') {
        const dome = MeshBuilder.CreateSphere(`crSpider-${sp.id}`, { diameter: 0.68, segments: 12 }, scene);
        dome.parent = body;
        dome.position.y = 0.45;
        dome.scaling.set(1.2, 0.75, 1.35);
        dome.material = metalHazMat;
        const visor = MeshBuilder.CreateBox(`crSpVis-${sp.id}`, { width: 0.4, height: 0.14, depth: 0.18 }, scene);
        visor.parent = body;
        visor.position.set(0, 0.5, 0.38);
        visor.material = dangerMat;
        for (let l = 0; l < 6; l++) {
          const legP = new TransformNode(`crLegP-${sp.id}-${l}`, scene);
          legP.parent = body;
          const side = l < 3 ? -1 : 1;
          const row = (l % 3) - 1;
          legP.position.set(side * 0.3, 0.4, row * 0.26);
          const leg = MeshBuilder.CreateBox(`crLeg-${l}`, { width: 0.48, height: 0.1, depth: 0.1 }, scene);
          leg.parent = legP;
          leg.position.set(side * 0.22, -0.14, 0);
          leg.rotation.z = side * -0.45;
          leg.material = dangerMat;
          parts.push(legP);
        }
      } else if (sp.kind === 'flying_drone') {
        const pod = MeshBuilder.CreateSphere(`crDrone-${sp.id}`, { diameter: 0.65, segments: 12 }, scene);
        pod.parent = body;
        pod.position.y = 0.3;
        pod.scaling.set(1.3, 0.7, 1.1);
        pod.material = metalHazMat;
        const eye = MeshBuilder.CreateSphere(`crDrEye-${sp.id}`, { diameter: 0.24, segments: 8 }, scene);
        eye.parent = body;
        eye.position.set(0, 0.3, 0.34);
        eye.material = dangerMat;
        for (const sx of [-0.52, 0.52]) {
          const rot = new TransformNode(`crRot-${sp.id}-${sx}`, scene);
          rot.parent = body;
          rot.position.set(sx, 0.52, 0);
          const blade = MeshBuilder.CreateBox(`blade-${sx}`, { width: 0.56, height: 0.04, depth: 0.1 }, scene);
          blade.parent = rot;
          blade.material = trimMat;
          parts.push(rot);
        }
      } else if (sp.kind === 'jumping_blob') {
        const sl = MeshBuilder.CreateSphere(`crBlob-${sp.id}`, { diameter: 0.85, segments: 14 }, scene);
        sl.parent = body;
        sl.position.y = 0.42;
        sl.material = blobMat;
      } else {
        const torso = MeshBuilder.CreateBox(`crGuard-${sp.id}`, { width: 0.72, height: 0.92, depth: 0.54 }, scene);
        torso.parent = body;
        torso.position.y = 0.68;
        torso.material = metalHazMat;
        const visor = MeshBuilder.CreateBox(`crGdVis-${sp.id}`, { width: 0.52, height: 0.16, depth: 0.14 }, scene);
        visor.parent = body;
        visor.position.set(0, 0.92, 0.25);
        visor.material = dangerMat;
      }

      this.creatureMeshes.set(sp.id, { root, body, rotorOrLegs: parts });
    }

    void level;
  }

  public activateCheckpointVisual(platformId: string): void {
    const mat = this.checkpointRings.get(platformId);
    if (!mat) return;
    mat.diffuseColor = new Color3(0.2, 0.95, 0.6);
    mat.emissiveColor = new Color3(0.12, 0.65, 0.36);
  }

  public sync(
    dt: number,
    elapsed: number,
    platforms: PlatformRuntime[],
    crystals: ActiveCrystal[],
    obstacles: ObstacleRuntime[] = [],
    creatures: CreatureRuntime[] = []
  ): void {
    for (const p of platforms) {
      const node = this.platformMeshes.get(p.spec.id);
      if (!node) continue;

      const shakeX =
        p.spec.kind === 'collapsing' && p.collapseTriggered && !p.collapsed
          ? Math.sin(elapsed * 44) * 0.06
          : 0;
      node.position.set(p.x + shakeX, p.y - p.collapseFallOffset, p.z);
      node.rotation.set(p.pitchRad, p.yawRad, -p.rollRad);
      node.setEnabled(p.collapseFallOffset < 14);
    }

    for (const o of obstacles) {
      const entry = this.obstacleMeshes.get(o.spec.id);
      if (!entry) continue;
      entry.root.position.set(o.x, o.y, o.z);
      entry.arm1.rotation.y = -o.angle;
      if (entry.arm2) entry.arm2.rotation.y = -o.angle2;
      if (entry.swingPivot) entry.swingPivot.rotation.z = o.pendulumAngle;
    }

    for (const c of creatures) {
      const entry = this.creatureMeshes.get(c.spec.id);
      if (!entry) continue;
      const warnShake = c.isWarning ? Math.sin(elapsed * 40) * 0.05 : 0;
      entry.root.position.set(c.x + warnShake, c.y, c.z);
      entry.root.rotation.y = c.facingYaw;
      if (c.spec.kind === 'rock_beast') {
        entry.body.rotation.x = c.rollAngle;
      } else if (c.spec.kind === 'jumping_blob') {
        entry.body.scaling.set(1 + (1 - c.squashY) * 0.4, c.squashY, 1 + (1 - c.squashY) * 0.4);
      } else if (entry.rotorOrLegs) {
        if (c.spec.kind === 'flying_drone') {
          entry.rotorOrLegs.forEach((r) => {
            r.rotation.y += dt * 16;
          });
        } else if (c.spec.kind === 'mech_spider') {
          entry.rotorOrLegs.forEach((leg, i) => {
            leg.rotation.y = Math.sin(elapsed * 11 + i * 1.4) * 0.35;
          });
        }
      }
    }

    for (const c of crystals) {
      const m = this.crystalMeshes.get(c.spec.id);
      if (!m) continue;
      if (c.collected) {
        m.isVisible = false;
      } else {
        m.isVisible = true;
        m.rotation.y += dt * 3.0;
        m.position.y = c.spec.position.y + Math.sin(elapsed * 3.4 + c.spec.position.z) * 0.14;
      }
    }

    for (const deco of this.scenerySpinNodes) {
      deco.rotation.z += dt * 0.42;
    }
    for (const pt of this.particleNodes) {
      pt.mesh.position.y = pt.baseY + Math.sin(elapsed * 1.3 + pt.phase) * 0.36;
      pt.mesh.rotation.y += dt * 1.1;
    }
  }

  public dispose(): void {
    this.platformMeshes.clear();
    this.obstacleMeshes.clear();
    this.creatureMeshes.clear();
    this.checkpointRings.clear();
    this.crystalMeshes.clear();
    this.scenerySpinNodes = [];
    this.particleNodes = [];
    this.shadowGen?.dispose();
    this.sunLight?.dispose();
    this.hemiLight?.dispose();
    this.sunLight = undefined;
    this.hemiLight = undefined;
    this.envTex?.dispose();
    this.skyTex?.dispose();
    this.floorTex?.dispose();
    for (const tex of this.createdTextures) tex.dispose();
    this.createdTextures = [];
    this.levelRoot.dispose(false, true);
    this.worldRoot.dispose(false, true);
  }
}
