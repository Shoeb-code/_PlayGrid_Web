import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  Material,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  ParticleSystem,
  PointLight,
  RawCubeTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import gsap from 'gsap';
import { TUBE_CAPACITY } from '../engine/WaterSortPuzzle.js';
import { LIQUID_COLORS, type LiquidColorId, type TubeState } from '../types.js';
import {
  BOTTLE_LIQUID_BASE_Y,
  BOTTLE_LIQUID_R,
  BOTTLE_POUR_PIVOT_Y,
  BOTTLE_RIM_Y,
  BOTTLE_UNIT_H,
  buildBottleGlassGeometry,
  createBottleContactAoTexture,
  createCrystalLabCubeTexture,
  createSharedBottleMaterials,
  createWalnutStonePlatformTexture,
  type SharedBottleMaterials,
} from './WaterSortMaterials.js';

export { createCrystalLabCubeTexture };

const STREAM_SEGMENTS = 22;

interface TubeVisualRig {
  index: number;
  root: TransformNode;
  tiltPivot: TransformNode;
  meshAnchor: TransformNode;
  homePos: Vector3;
  coasterRing: Mesh;
  coasterMat: PBRMaterial;
  aoShadowDisc: Mesh;
  riserMesh: Mesh | null;
  hitMesh: Mesh;
  capMesh: Mesh;
  layers: Mesh[];
  meniscus: Mesh;
  currentLift: number;
  settleTimer: number;
  celebratePhase: number;
  shakeOffsetX: number;
  sloshBoost: number;
}

interface PourAnimation {
  fromIdx: number;
  toIdx: number;
  srcOldTubes: LiquidColorId[];
  srcNewTubes: LiquidColorId[];
  destOldTubes: LiquidColorId[];
  destNewTubes: LiquidColorId[];
  color: LiquidColorId;
  amount: number;
  completedDest: boolean;
  elapsed: number;
  duration: number;
  side: -1 | 1;
  state: {
    liftT: number;
    pourT: number;
    returnT: number;
    streamAlpha: number;
    dropletTick: number;
  };
  timeline: gsap.core.Timeline;
  onComplete: () => void;
}

interface SparkParticle {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

interface AmbientMote {
  mesh: Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

function easeOutCubic(t: number): number {
  const k = 1 - Math.max(0, Math.min(1, t));
  return 1 - k * k * k;
}

/**
 * Builds a concentric subdivided circular disc mesh so the GLSL vertex shader
 * renders smooth radial capillary meniscus curvature and ripples.
 */
function createSubdividedMeniscusMesh(name: string, radius: number, rings: number, segments: number, scene: Scene): Mesh {
  const positions: number[] = [0, 0, 0];
  const normals: number[] = [0, 1, 0];
  const uvs: number[] = [0.5, 0.5];
  const indices: number[] = [];

  for (let r = 1; r <= rings; r++) {
    const frac = r / rings;
    const rad = radius * frac;
    for (let s = 0; s < segments; s++) {
      const ang = (s / segments) * Math.PI * 2;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      positions.push(x, 0, z);
      normals.push(0, 1, 0);
      uvs.push(0.5 + (x / (radius * 2)), 0.5 + (z / (radius * 2)));
    }
  }

  for (let s = 0; s < segments; s++) {
    const next = (s + 1) % segments;
    indices.push(0, 1 + next, 1 + s);
  }

  for (let r = 1; r < rings; r++) {
    const rowStart = 1 + (r - 1) * segments;
    const nextStart = 1 + r * segments;
    for (let s = 0; s < segments; s++) {
      const sn = (s + 1) % segments;
      const a = rowStart + s;
      const b = rowStart + sn;
      const c = nextStart + s;
      const d = nextStart + sn;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.normals = normals;
  vd.uvs = uvs;
  vd.indices = indices;
  vd.applyToMesh(mesh);
  return mesh;
}

export class WaterSortScene {
  private hemiLight: HemisphericLight;
  private keyLight: DirectionalLight;
  private rimLight: DirectionalLight;
  private warmBackLight: PointLight;
  private shadowGen: ShadowGenerator | null = null;
  private postPipeline: DefaultRenderingPipeline | null = null;
  private lastPostQuality: 'low' | 'medium' | 'high' | null = null;
  private envCube: RawCubeTexture | null = null;
  private isWebGPU = false;
  private hasGl = false;

  private studioRoot: TransformNode;
  private rackRoot: TransformNode;
  private fxRoot: TransformNode;

  private bottleMats: SharedBottleMaterials;
  private standBaseMat: PBRMaterial;
  private aoShadowMat: StandardMaterial;

  private pourStreamMesh: Mesh;
  private pourStreamMat: PBRMaterial;
  private splashRingMesh: Mesh;
  private splashRingMat: StandardMaterial;

  private tubes: TubeVisualRig[] = [];
  private activePour: PourAnimation | null = null;
  private selectedIdx: number | null = null;
  private hoveredIdx: number | null = null;
  private hintPair: { from: number; to: number } | null = null;
  private celebratingTimer = 0;
  private activeGsapTweens: gsap.core.Tween[] = [];

  private camPos = new Vector3(0, 4.4, -13.6);
  private camLook = new Vector3(0, 1.72, 0);
  private targetCamPos = new Vector3(0, 4.4, -13.6);
  private targetCamLook = new Vector3(0, 1.72, 0);
  private targetFov = 0.58;

  private sparks: SparkParticle[] = [];
  private motes: AmbientMote[] = [];
  private sparkCursor = 0;

  private disposableMats: Material[] = [];
  private disposableMeshes: Mesh[] = [];
  private disposableTex: Texture[] = [];
  private dustParticles: ParticleSystem | null = null;
  private disposed = false;

  constructor(private scene: Scene, shadowsEnabled = true) {
    this.isWebGPU = Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);
    this.hasGl = Boolean((scene.getEngine() as unknown as { _gl?: unknown })._gl) || this.isWebGPU;

    this.studioRoot = new TransformNode('ws-studio-root', scene);
    this.rackRoot = new TransformNode('ws-rack-root', scene);
    this.fxRoot = new TransformNode('ws-fx-root', scene);

    scene.clearColor = new Color4(0.063, 0.067, 0.078, 1.0); // #101114 Obsidian night lounge
    scene.fogMode = Scene.FOGMODE_LINEAR;
    scene.fogColor = Color3.FromHexString('#101114');
    scene.fogStart = 23.0;
    scene.fogEnd = 48.0;
    scene.imageProcessingConfiguration.toneMappingEnabled = true;
    scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure = 1.06;
    scene.imageProcessingConfiguration.contrast = 1.14;

    if (this.hasGl) {
      this.envCube = createCrystalLabCubeTexture(scene);
      if (this.envCube) {
        scene.environmentTexture = this.envCube;
        scene.environmentIntensity = 1.24;
      }
    }

    // Moody nighttime bar/cafe lighting: warm golden overhead + soft cool rim
    this.hemiLight = new HemisphericLight('ws-hemi', new Vector3(0, 1, -0.1), scene);
    this.hemiLight.intensity = 0.44;
    this.hemiLight.diffuse = new Color3(0.95, 0.88, 0.78);
    this.hemiLight.groundColor = new Color3(0.14, 0.09, 0.06);

    this.keyLight = new DirectionalLight('ws-key', new Vector3(-0.36, -0.76, 0.5), scene);
    this.keyLight.position = new Vector3(10, 17, -10);
    this.keyLight.diffuse = new Color3(1.0, 0.91, 0.78);
    this.keyLight.intensity = 1.32;

    this.rimLight = new DirectionalLight('ws-rim', new Vector3(0.35, -0.25, -0.9), scene);
    this.rimLight.position = new Vector3(-8, 9, 14);
    this.rimLight.diffuse = new Color3(0.62, 0.74, 0.94);
    this.rimLight.specular = new Color3(0.32, 0.36, 0.46);
    this.rimLight.intensity = 0.72;

    this.warmBackLight = new PointLight('ws-atmo-warm', new Vector3(0, 4.0, 11.5), scene);
    this.warmBackLight.diffuse = Color3.FromHexString('#C5A15B');
    this.warmBackLight.intensity = 1.55;
    this.warmBackLight.range = 24;

    if (this.hasGl) {
      this.shadowGen = new ShadowGenerator(shadowsEnabled ? 1024 : 512, this.keyLight);
      this.shadowGen.useBlurExponentialShadowMap = shadowsEnabled;
      this.shadowGen.blurKernel = 14;
      this.shadowGen.forceBackFacesOnly = true;
    }

    this.bottleMats = createSharedBottleMaterials(scene, this.envCube, this.hasGl, 'ws');

    this.standBaseMat = new PBRMaterial('ws-stand-mat', scene);
    this.standBaseMat.albedoColor = Color3.FromHexString('#241810').toLinearSpace();
    this.standBaseMat.metallic = 0.1;
    this.standBaseMat.roughness = 0.68;
    this.disposableMats.push(this.standBaseMat);

    const aoTex = createBottleContactAoTexture(scene, 'ws-ao-tex');
    this.disposableTex.push(aoTex);
    this.aoShadowMat = new StandardMaterial('ws-ao-mat', scene);
    this.aoShadowMat.diffuseColor = Color3.Black();
    this.aoShadowMat.emissiveColor = Color3.Black();
    this.aoShadowMat.opacityTexture = aoTex;
    this.aoShadowMat.alpha = 0.92;
    this.aoShadowMat.disableLighting = true;
    this.disposableMats.push(this.aoShadowMat);

    this.pourStreamMat = new PBRMaterial('ws-stream-mat', scene);
    this.pourStreamMat.metallic = 0.04;
    this.pourStreamMat.roughness = 0.025;
    this.pourStreamMat.alpha = 0.95;
    this.pourStreamMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    this.pourStreamMat.clearCoat.isEnabled = true;
    this.pourStreamMat.clearCoat.intensity = 1.0;
    this.pourStreamMat.clearCoat.roughness = 0.012;
    this.disposableMats.push(this.pourStreamMat);

    const initPath = this.computeStreamCurve(new Vector3(0, 3, 0), new Vector3(1, 1, 0), 0);
    this.pourStreamMesh = MeshBuilder.CreateTube(
      'ws-pour-stream',
      {
        path: initPath,
        radius: 0.046,
        tessellation: 16,
        cap: Mesh.CAP_ALL,
        updatable: true,
      },
      scene
    );
    this.pourStreamMesh.material = this.pourStreamMat;
    this.pourStreamMesh.isVisible = false;
    this.pourStreamMesh.isPickable = false;
    this.pourStreamMesh.parent = this.fxRoot;
    this.disposableMeshes.push(this.pourStreamMesh);

    this.splashRingMat = new StandardMaterial('ws-splash-ring-mat', scene);
    this.splashRingMat.alpha = 0.72;
    this.disposableMats.push(this.splashRingMat);

    this.splashRingMesh = MeshBuilder.CreateTorus(
      'ws-splash-ring',
      { diameter: 0.46, thickness: 0.032, tessellation: 24 },
      scene
    );
    this.splashRingMesh.material = this.splashRingMat;
    this.splashRingMesh.isVisible = false;
    this.splashRingMesh.isPickable = false;
    this.splashRingMesh.parent = this.fxRoot;
    this.disposableMeshes.push(this.splashRingMesh);

    this.buildLuxuryStudio();
    this.initSparks();
    this.initAmbientMotes();
    this.applyPostProcessing('high');
  }

  private applyPostProcessing(quality: 'low' | 'medium' | 'high'): void {
    if (this.lastPostQuality === quality && this.postPipeline) return;
    this.postPipeline?.dispose();
    this.postPipeline = null;
    this.lastPostQuality = quality;
    const hasGl = Boolean((this.scene.getEngine() as unknown as { _gl?: unknown })._gl);
    if (!hasGl || this.isWebGPU || quality === 'low' || !this.scene.activeCamera) {
      return;
    }
    try {
      const pipe = new DefaultRenderingPipeline('wsPostPipeline', false, this.scene, [this.scene.activeCamera]);
      pipe.fxaaEnabled = true;
      pipe.samples = quality === 'high' ? 4 : 1;
      pipe.bloomEnabled = true;
      pipe.bloomThreshold = 1.22;
      pipe.bloomWeight = 0.07;
      pipe.bloomKernel = 20;
      pipe.bloomScale = 0.5;
      this.postPipeline = pipe;
    } catch {
      this.postPipeline = null;
    }
  }

  private computeStreamCurve(start: Vector3, end: Vector3, progress: number): Vector3[] {
    const pts: Vector3[] = [];
    const midX = start.x + (end.x - start.x) * 0.42;
    const ctrlY = Math.max(start.y, end.y) + 0.08 - progress * 0.04;
    const ctrl = new Vector3(midX, ctrlY, (start.z + end.z) * 0.5);
    for (let i = 0; i <= STREAM_SEGMENTS; i++) {
      const t = i / STREAM_SEGMENTS;
      const omt = 1 - t;
      pts.push(
        new Vector3(
          omt * omt * start.x + 2 * omt * t * ctrl.x + t * t * end.x,
          omt * omt * start.y + 2 * omt * t * ctrl.y + t * t * end.y,
          omt * omt * start.z + 2 * omt * t * ctrl.z + t * t * end.z
        )
      );
    }
    return pts;
  }

  /**
   * Dark luxury bar / nighttime cafe interior:
   * - Obsidian charcoal walls & walnut wainscoting
   * - Polished dark walnut & marble bar tabletop with warm #C5A15B gold bevel trim
   * - Warm dim pendant lights overhead
   * - Softly receded back-bar shelves with silhouette glass bottles
   */
  private buildLuxuryStudio(): void {
    const wallMat = new PBRMaterial('ws-luxury-wall-mat', this.scene);
    wallMat.albedoColor = Color3.FromHexString('#101114').toLinearSpace();
    wallMat.metallic = 0.04;
    wallMat.roughness = 0.94;
    wallMat.emissiveColor = new Color3(0.012, 0.012, 0.016);
    this.disposableMats.push(wallMat);

    const wall = MeshBuilder.CreateCylinder(
      'ws-luxury-wall',
      { diameter: 82, height: 40, tessellation: 48, sideOrientation: Mesh.BACKSIDE },
      this.scene
    );
    wall.position.set(0, 14, 2);
    wall.material = wallMat;
    wall.isPickable = false;
    wall.parent = this.studioRoot;
    this.disposableMeshes.push(wall);

    const floorMat = new PBRMaterial('ws-luxury-floor-mat', this.scene);
    floorMat.albedoColor = Color3.FromHexString('#0B0C0E').toLinearSpace();
    floorMat.metallic = 0.05;
    floorMat.roughness = 0.9;
    this.disposableMats.push(floorMat);

    const floor = MeshBuilder.CreateDisc('ws-luxury-floor', { radius: 74, tessellation: 56 }, this.scene);
    floor.rotation.x = Math.PI / 2;
    floor.position.y = -0.58;
    floor.material = floorMat;
    floor.receiveShadows = true;
    floor.isPickable = false;
    floor.parent = this.studioRoot;
    this.disposableMeshes.push(floor);

    const stoneApronMat = new PBRMaterial('ws-stone-apron-mat', this.scene);
    stoneApronMat.albedoColor = Color3.FromHexString('#141519').toLinearSpace();
    stoneApronMat.metallic = 0.14;
    stoneApronMat.roughness = 0.56;
    this.disposableMats.push(stoneApronMat);

    const stoneBase = MeshBuilder.CreateCylinder(
      'ws-pedestal-base',
      { height: 0.3, diameterTop: 25.0, diameterBottom: 26.2, tessellation: 64 },
      this.scene
    );
    stoneBase.position.set(0, -0.43, 0.25);
    stoneBase.material = stoneApronMat;
    stoneBase.receiveShadows = true;
    stoneBase.isPickable = false;
    stoneBase.parent = this.studioRoot;
    this.disposableMeshes.push(stoneBase);

    const woodTextures = createWalnutStonePlatformTexture(this.scene, 'ws-stage');
    this.disposableTex.push(woodTextures.diffuse);
    if (woodTextures.bump) this.disposableTex.push(woodTextures.bump);

    const tableMat = new PBRMaterial('ws-wood-table-mat', this.scene);
    tableMat.albedoTexture = woodTextures.diffuse;
    tableMat.metallic = 0.05;
    tableMat.roughness = 0.56;
    tableMat.clearCoat.isEnabled = true;
    tableMat.clearCoat.intensity = 0.22;
    tableMat.clearCoat.roughness = 0.42;
    if (woodTextures.bump) tableMat.bumpTexture = woodTextures.bump;
    this.disposableMats.push(tableMat);

    const table = MeshBuilder.CreateCylinder(
      'ws-wood-table',
      { height: 0.28, diameterTop: 23.2, diameterBottom: 23.8, tessellation: 64 },
      this.scene
    );
    table.position.set(0, -0.15, 0.25);
    table.material = tableMat;
    table.receiveShadows = true;
    table.isPickable = false;
    table.parent = this.studioRoot;
    this.disposableMeshes.push(table);

    const goldBezelMat = new PBRMaterial('ws-gold-bezel-mat', this.scene);
    goldBezelMat.albedoColor = Color3.FromHexString('#C5A15B').toLinearSpace();
    goldBezelMat.metallic = 0.9;
    goldBezelMat.roughness = 0.26;
    goldBezelMat.emissiveColor = new Color3(0.04, 0.03, 0.01);
    this.disposableMats.push(goldBezelMat);

    const tableTrim = MeshBuilder.CreateTorus(
      'ws-table-gold-trim',
      { diameter: 23.34, thickness: 0.09, tessellation: 72 },
      this.scene
    );
    tableTrim.position.set(0, -0.02, 0.25);
    tableTrim.scaling.y = 0.56;
    tableTrim.material = goldBezelMat;
    tableTrim.isPickable = false;
    tableTrim.parent = this.studioRoot;
    this.disposableMeshes.push(tableTrim);

    // Dark walnut back-bar paneling & fluted vertical slats
    const walnutBarMat = new PBRMaterial('ws-bar-walnut-mat', this.scene);
    walnutBarMat.albedoColor = Color3.FromHexString('#1E130D').toLinearSpace();
    walnutBarMat.metallic = 0.06;
    walnutBarMat.roughness = 0.72;
    this.disposableMats.push(walnutBarMat);

    const backPanel = MeshBuilder.CreateBox(
      'ws-bar-back-panel',
      { width: 32, height: 15, depth: 0.5 },
      this.scene
    );
    backPanel.position.set(0, 6.4, 15.6);
    backPanel.material = walnutBarMat;
    backPanel.isPickable = false;
    backPanel.parent = this.studioRoot;
    this.disposableMeshes.push(backPanel);

    // Warm amber frosted-glass backlit bar panels framed by dark walnut pilasters
    const backlitGlassMat = new StandardMaterial('ws-bar-backlit-mat', this.scene);
    backlitGlassMat.diffuseColor = Color3.FromHexString('#3E2610');
    backlitGlassMat.emissiveColor = new Color3(0.18, 0.105, 0.036);
    backlitGlassMat.disableLighting = true;
    this.disposableMats.push(backlitGlassMat);

    const backlitPanel = MeshBuilder.CreateBox(
      'ws-bar-backlit-panel',
      { width: 24.4, height: 7.4, depth: 0.15 },
      this.scene
    );
    backlitPanel.position.set(0, 4.9, 15.22);
    backlitPanel.material = backlitGlassMat;
    backlitPanel.isPickable = false;
    backlitPanel.parent = this.studioRoot;
    this.disposableMeshes.push(backlitPanel);

    // Walnut architectural pilasters framing the backlit bar bays
    for (const px of [-12.2, -4.1, 4.1, 12.2]) {
      const pilaster = MeshBuilder.CreateBox(
        `ws-bar-pilaster-${px}`,
        { width: 0.55, height: 11.5, depth: 0.55 },
        this.scene
      );
      pilaster.position.set(px, 5.2, 15.05);
      pilaster.material = walnutBarMat;
      pilaster.isPickable = false;
      pilaster.parent = this.studioRoot;
      this.disposableMeshes.push(pilaster);
    }

    // Subtle warm #C5A15B under-shelf bar glow strip
    const shelfGlowMat = new StandardMaterial('ws-bar-shelf-glow', this.scene);
    shelfGlowMat.diffuseColor = Color3.FromHexString('#C5A15B');
    shelfGlowMat.emissiveColor = new Color3(0.86, 0.64, 0.28);
    shelfGlowMat.disableLighting = true;
    this.disposableMats.push(shelfGlowMat);

    // Soft warm amber back-bar wall wash so shelves & silhouette bottles read cinematically
    const barWallWash = new PointLight('ws-bar-wall-wash', new Vector3(0, 4.5, 13.4), this.scene);
    barWallWash.diffuse = Color3.FromHexString('#C5A15B');
    barWallWash.intensity = 2.8;
    barWallWash.range = 22;
    barWallWash.parent = this.studioRoot;

    const shelfHeights = [2.6, 5.1];
    for (let s = 0; s < shelfHeights.length; s++) {
      const sy = shelfHeights[s];
      const shelf = MeshBuilder.CreateBox(
        `ws-bar-shelf-${s}`,
        { width: 25, height: 0.2, depth: 1.25 },
        this.scene
      );
      shelf.position.set(0, sy, 14.5);
      shelf.material = walnutBarMat;
      shelf.isPickable = false;
      shelf.parent = this.studioRoot;
      this.disposableMeshes.push(shelf);

      const ledStrip = MeshBuilder.CreateBox(
        `ws-bar-shelf-led-${s}`,
        { width: 24.4, height: 0.05, depth: 0.1 },
        this.scene
      );
      ledStrip.position.set(0, sy - 0.11, 14.9);
      ledStrip.material = shelfGlowMat;
      ledStrip.isPickable = false;
      ledStrip.parent = this.studioRoot;
      this.disposableMeshes.push(ledStrip);
    }

    // Softly receded background silhouette bar bottles & brass caps (fog-softened for nighttime depth)
    const silhouettePalette = ['#07543E', '#701E38', '#98601C', '#142D63', '#54245F', '#075B60'];
    const silhouetteMats = silhouettePalette.map((hex, idx) => {
      const c = Color3.FromHexString(hex).toLinearSpace();
      const m = new PBRMaterial(`ws-bg-bottle-mat-${idx}`, this.scene);
      m.albedoColor = c;
      m.emissiveColor = c.scale(0.24);
      m.metallic = 0.08;
      m.roughness = 0.3;
      m.alpha = 0.64;
      m.transparencyMode = Material.MATERIAL_ALPHABLEND;
      this.disposableMats.push(m);
      return m;
    });

    const bgXs = [-10.8, -9.2, -7.6, -6.1, -4.9, -2.9, -1.5, -0.1, 1.3, 2.8, 4.9, 6.4, 7.9, 9.5, 10.9];
    for (let s = 0; s < shelfHeights.length; s++) {
      const baseY = shelfHeights[s] + 0.1;
      for (let b = 0; b < bgXs.length; b++) {
        if ((s + b) % 4 === 2) continue; // organic lounge spacing
        const h = 1.42 + ((b * 7 + s * 3) % 4) * 0.22;
        const r = 0.24 + ((b + s) % 2) * 0.05;
        const body = MeshBuilder.CreateCylinder(
          `ws-bg-bottle-${s}-${b}`,
          { height: h, diameterTop: r * 1.65, diameterBottom: r * 2, tessellation: 14 },
          this.scene
        );
        body.position.set(bgXs[b] + (s === 1 ? 0.38 : 0), baseY + h * 0.5, 14.35 + (b % 2) * 0.22);
        body.material = silhouetteMats[(b + s * 2) % silhouetteMats.length];
        body.isPickable = false;
        body.parent = this.studioRoot;
        this.disposableMeshes.push(body);

        const neck = MeshBuilder.CreateCylinder(
          `ws-bg-neck-${s}-${b}`,
          { height: 0.42, diameterTop: r * 0.7, diameterBottom: r * 0.95, tessellation: 12 },
          this.scene
        );
        neck.position.set(body.position.x, baseY + h + 0.21, body.position.z);
        neck.material = body.material;
        neck.isPickable = false;
        neck.parent = this.studioRoot;
        this.disposableMeshes.push(neck);

        const cap = MeshBuilder.CreateCylinder(
          `ws-bg-cap-${s}-${b}`,
          { height: 0.14, diameter: r * 0.78, tessellation: 10 },
          this.scene
        );
        cap.position.set(body.position.x, baseY + h + 0.44, body.position.z);
        cap.material = goldBezelMat;
        cap.isPickable = false;
        cap.parent = this.studioRoot;
        this.disposableMeshes.push(cap);
      }
    }

    // Background lounge booths & candlelit side tables for genuine room depth
    const leatherMat = new PBRMaterial('ws-lounge-leather-mat', this.scene);
    leatherMat.albedoColor = Color3.FromHexString('#1B1310').toLinearSpace();
    leatherMat.metallic = 0.04;
    leatherMat.roughness = 0.52;
    this.disposableMats.push(leatherMat);

    const candleGlowMat = new StandardMaterial('ws-candle-glow-mat', this.scene);
    candleGlowMat.diffuseColor = Color3.FromHexString('#F4B95A');
    candleGlowMat.emissiveColor = new Color3(1.0, 0.72, 0.3);
    candleGlowMat.disableLighting = true;
    this.disposableMats.push(candleGlowMat);

    for (const side of [-1, 1]) {
      const bx = side * 11.4;
      const sideTable = MeshBuilder.CreateCylinder(
        `ws-side-table-${side}`,
        { height: 0.16, diameter: 2.3, tessellation: 28 },
        this.scene
      );
      sideTable.position.set(bx - side * 0.9, 0.55, 8.9);
      sideTable.material = walnutBarMat;
      sideTable.isPickable = false;
      sideTable.parent = this.studioRoot;
      this.disposableMeshes.push(sideTable);

      const tablePedestal = MeshBuilder.CreateCylinder(
        `ws-side-pedestal-${side}`,
        { height: 1.15, diameterTop: 0.22, diameterBottom: 0.65, tessellation: 16 },
        this.scene
      );
      tablePedestal.position.set(bx - side * 0.9, -0.05, 8.9);
      tablePedestal.material = walnutBarMat;
      tablePedestal.isPickable = false;
      tablePedestal.parent = this.studioRoot;
      this.disposableMeshes.push(tablePedestal);

      const candleHolder = MeshBuilder.CreateCylinder(
        `ws-side-candle-holder-${side}`,
        { height: 0.34, diameter: 0.32, tessellation: 16 },
        this.scene
      );
      candleHolder.position.set(bx - side * 0.9, 0.8, 8.9);
      candleHolder.material = goldBezelMat;
      candleHolder.isPickable = false;
      candleHolder.parent = this.studioRoot;
      this.disposableMeshes.push(candleHolder);

      const candle = MeshBuilder.CreateSphere(
        `ws-side-candle-${side}`,
        { diameter: 0.22, segments: 10 },
        this.scene
      );
      candle.position.set(bx - side * 0.9, 0.98, 8.9);
      candle.material = candleGlowMat;
      candle.isPickable = false;
      candle.parent = this.studioRoot;
      this.disposableMeshes.push(candle);
    }

    // 3 Warm dim overhead pendant lights suspended above the lounge bar
    const shadeMat = new PBRMaterial('ws-pendant-shade-mat', this.scene);
    shadeMat.albedoColor = Color3.FromHexString('#1B1612').toLinearSpace();
    shadeMat.metallic = 0.78;
    shadeMat.roughness = 0.34;
    this.disposableMats.push(shadeMat);

    const bulbMat = new StandardMaterial('ws-pendant-bulb-mat', this.scene);
    bulbMat.diffuseColor = Color3.FromHexString('#F4C87A');
    bulbMat.emissiveColor = new Color3(1.0, 0.74, 0.35);
    bulbMat.disableLighting = true;
    this.disposableMats.push(bulbMat);

    const pendantXs = [-5.8, 0, 5.8];
    for (let p = 0; p < pendantXs.length; p++) {
      const px = pendantXs[p];
      const py = p === 1 ? 7.35 : 7.05;
      const pz = 6.8;

      const cord = MeshBuilder.CreateCylinder(
        `ws-pendant-cord-${p}`,
        { height: 6.5, diameter: 0.045, tessellation: 8 },
        this.scene
      );
      cord.position.set(px, py + 3.25, pz);
      cord.material = shadeMat;
      cord.isPickable = false;
      cord.parent = this.studioRoot;
      this.disposableMeshes.push(cord);

      const dome = MeshBuilder.CreateCylinder(
        `ws-pendant-dome-${p}`,
        { height: 0.56, diameterTop: 0.28, diameterBottom: 1.38, tessellation: 24 },
        this.scene
      );
      dome.position.set(px, py, pz);
      dome.material = shadeMat;
      dome.isPickable = false;
      dome.parent = this.studioRoot;
      this.disposableMeshes.push(dome);

      const rim = MeshBuilder.CreateTorus(
        `ws-pendant-rim-${p}`,
        { diameter: 1.38, thickness: 0.045, tessellation: 28 },
        this.scene
      );
      rim.position.set(px, py - 0.28, pz);
      rim.material = goldBezelMat;
      rim.isPickable = false;
      rim.parent = this.studioRoot;
      this.disposableMeshes.push(rim);

      const bulb = MeshBuilder.CreateSphere(
        `ws-pendant-bulb-${p}`,
        { diameter: 0.28, segments: 12 },
        this.scene
      );
      bulb.position.set(px, py - 0.24, pz);
      bulb.material = bulbMat;
      bulb.isPickable = false;
      bulb.parent = this.studioRoot;
      this.disposableMeshes.push(bulb);

      const pendantLight = new PointLight(`ws-pendant-pool-${p}`, new Vector3(px, py - 0.65, pz), this.scene);
      pendantLight.diffuse = Color3.FromHexString('#F4C472');
      pendantLight.intensity = 0.85;
      pendantLight.range = 13;
      pendantLight.parent = this.studioRoot;
    }
  }

  private initSparks(): void {
    const sparkMat = new StandardMaterial('ws-spark-mat', this.scene);
    sparkMat.diffuseColor = new Color3(0.98, 0.82, 0.48);
    sparkMat.emissiveColor = new Color3(0.85, 0.58, 0.22);
    this.disposableMats.push(sparkMat);

    for (let i = 0; i < 36; i++) {
      const m = MeshBuilder.CreateSphere(`ws-spark-${i}`, { diameter: 0.09, segments: 8 }, this.scene);
      m.material = sparkMat;
      m.isVisible = false;
      m.isPickable = false;
      m.parent = this.fxRoot;
      this.disposableMeshes.push(m);
      this.sparks.push({ mesh: m, vx: 0, vy: 0, vz: 0, age: 0, maxAge: 0 });
    }
  }

  private initAmbientMotes(): void {
    const moteMat = new StandardMaterial('ws-mote-mat', this.scene);
    moteMat.diffuseColor = new Color3(0.98, 0.84, 0.56);
    moteMat.emissiveColor = new Color3(0.65, 0.48, 0.24);
    moteMat.alpha = 0.28;
    this.disposableMats.push(moteMat);

    for (let i = 0; i < 12; i++) {
      const m = MeshBuilder.CreateSphere(`ws-mote-${i}`, { diameter: 0.045, segments: 6 }, this.scene);
      const bx = ((i % 6) - 2.5) * 3.2;
      const by = 1.4 + (i % 4) * 1.1;
      const bz = 8.4 + (i % 3) * 2.2;
      m.position.set(bx, by, bz);
      m.material = moteMat;
      m.isPickable = false;
      m.parent = this.studioRoot;
      this.disposableMeshes.push(m);
      this.motes.push({
        mesh: m,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        phase: i * 1.1,
        speed: 0.34 + (i % 3) * 0.1,
      });
    }

    if (this.hasGl && !this.isWebGPU) {
      try {
        const pTex = new DynamicTexture('ws-dust-tex', { width: 32, height: 32 }, this.scene, false);
        const ctx = pTex.getContext() as unknown as CanvasRenderingContext2D;
        if (typeof ctx.createRadialGradient === 'function') {
          const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
          g.addColorStop(0, 'rgba(255, 232, 178, 1)');
          g.addColorStop(0.45, 'rgba(197, 161, 91, 0.45)');
          g.addColorStop(1, 'rgba(197, 161, 91, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 32, 32);
        }
        pTex.update();
        this.disposableTex.push(pTex);

        const ps = new ParticleSystem('ws-lounge-particles', 48, this.scene);
        ps.particleTexture = pTex;
        ps.emitter = new Vector3(0, 3.2, 5.5);
        ps.minEmitBox = new Vector3(-7.5, -1.5, -2.5);
        ps.maxEmitBox = new Vector3(7.5, 2.5, 4.5);
        ps.color1 = new Color4(0.95, 0.8, 0.48, 0.34);
        ps.color2 = new Color4(0.77, 0.63, 0.36, 0.2);
        ps.colorDead = new Color4(0.77, 0.63, 0.36, 0);
        ps.minSize = 0.04;
        ps.maxSize = 0.11;
        ps.minLifeTime = 4.5;
        ps.maxLifeTime = 8.0;
        ps.emitRate = 7;
        ps.direction1 = new Vector3(-0.08, 0.06, -0.05);
        ps.direction2 = new Vector3(0.08, 0.16, 0.05);
        ps.minEmitPower = 0.08;
        ps.maxEmitPower = 0.2;
        ps.start();
        this.dustParticles = ps;
      } catch {
        this.dustParticles = null;
      }
    }
  }

  public setGraphicsQuality(quality: 'low' | 'medium' | 'high', shadowsEnabled: boolean): void {
    const useShadows = shadowsEnabled && quality !== 'low';
    this.keyLight.shadowEnabled = useShadows;
    if (this.shadowGen) {
      this.shadowGen.useBlurExponentialShadowMap = quality === 'high' && useShadows;
    }
    this.applyPostProcessing(quality);
  }

  private killActiveTweens(): void {
    this.activePour?.timeline.kill();
    for (const tw of this.activeGsapTweens) {
      tw.kill();
    }
    this.activeGsapTweens = [];
    for (const rig of this.tubes) {
      gsap.killTweensOf(rig);
    }
  }

  private clearTubes(): void {
    this.killActiveTweens();
    this.activePour = null;
    this.pourStreamMesh.isVisible = false;
    this.splashRingMesh.isVisible = false;
    for (const rig of this.tubes) {
      this.shadowGen?.removeShadowCaster(rig.root.getChildMeshes()[0] ?? rig.hitMesh);
      rig.coasterRing.dispose();
      rig.coasterMat.dispose();
      rig.aoShadowDisc.dispose();
      rig.riserMesh?.dispose();
      rig.root.dispose(false, false);
    }
    this.tubes = [];
  }

  public buildPuzzleTubes(tubesState: readonly TubeState[], aspectRatio: number, snapCamera = true): void {
    this.clearTubes();
    this.selectedIdx = null;
    this.hoveredIdx = null;
    this.hintPair = null;
    this.celebratingTimer = 0;

    const count = tubesState.length;
    const isPortrait = aspectRatio < 0.92;
    const maxPerRow = isPortrait ? 5 : 7;
    const rows = count > maxPerRow ? 2 : 1;
    const topRowCount = rows === 2 ? Math.ceil(count / 2) : count;
    const bottomRowCount = rows === 2 ? count - topRowCount : 0;

    const maxCols = Math.max(topRowCount, bottomRowCount);
    const xSpacing = isPortrait ? (maxCols >= 6 ? 1.5 : 1.62) : 1.82;
    const zSpacing = 2.55;

    for (let i = 0; i < count; i++) {
      let row = 0;
      let col = i;
      let colsInRow = topRowCount;
      if (rows === 2 && i >= bottomRowCount) {
        row = 1;
        col = i - bottomRowCount;
        colsInRow = topRowCount;
      } else if (rows === 2) {
        colsInRow = bottomRowCount;
      }

      const x = (col - (colsInRow - 1) * 0.5) * xSpacing;
      const z = rows === 2 ? (row === 0 ? -zSpacing * 0.5 : zSpacing * 0.5) : 0;
      const y = rows === 2 && row === 1 ? 0.54 : 0;

      const rig = this.createTubeRig(i, new Vector3(x, y, z));
      this.tubes.push(rig);
      this.applyTubeLiquids(rig, tubesState[i]);
    }

    this.updateCameraFraming(count, rows, maxCols, aspectRatio, false, snapCamera);
  }

  public updateCameraFraming(
    tubeCount: number,
    rows?: number,
    maxCols?: number,
    aspectRatio = 1.6,
    isStartShowcase = false,
    snapImmediate = false
  ): void {
    const safeAspect = Math.max(0.45, aspectRatio || 1.6);
    const isPortrait = safeAspect < 0.92;
    const computedRows = rows ?? (tubeCount > (isPortrait ? 5 : 7) ? 2 : 1);
    const cols = maxCols ?? (computedRows === 2 ? Math.ceil(tubeCount / 2) : tubeCount);

    const xSpacing = isPortrait ? (cols >= 6 ? 1.5 : 1.62) : 1.82;
    const spanWidth = Math.max(4.8, (cols - 1) * xSpacing + 3.0);
    const rackHeight = computedRows === 2 ? 4.4 : 3.75;

    const fov = isPortrait ? 0.74 : 0.63;
    const halfTanY = Math.tan(fov * 0.5);
    const halfTanX = halfTanY * safeAspect;

    const vertOccupancy = isStartShowcase ? 0.39 : computedRows === 2 ? 0.43 : 0.39;
    const horizOccupancy = isPortrait ? 0.76 : 0.7;

    const distV = rackHeight / (2 * vertOccupancy * halfTanY);
    const distH = spanWidth / (2 * horizOccupancy * halfTanX);
    const dist = Math.max(14.5, distV, distH) + (isStartShowcase ? 0.9 : 0);

    const lookY = isStartShowcase ? 1.72 : computedRows === 2 ? 1.98 : 1.8;
    const camY = lookY + dist * (computedRows === 2 ? 0.22 : 0.18);

    this.targetFov = fov;
    this.targetCamPos.set(0, camY, -dist);
    this.targetCamLook.set(0, lookY, 0);

    if (snapImmediate) {
      this.camPos.copyFrom(this.targetCamPos);
      this.camLook.copyFrom(this.targetCamLook);
    }
  }

  /**
   * Cinematic camera glide & staggered bottle entrance when transitioning from Main Menu into gameplay.
   */
  public playStartRevealAnimation(): void {
    this.camPos.set(this.targetCamPos.x, this.targetCamPos.y + 2.3, this.targetCamPos.z - 4.5);
    this.camLook.set(0, this.targetCamLook.y + 0.75, 1.5);
    for (let i = 0; i < this.tubes.length; i++) {
      const rig = this.tubes[i];
      rig.root.scaling.setAll(0.76);
      rig.root.position.y = rig.homePos.y + 0.65;
      const delay = i * 0.045;
      this.activeGsapTweens.push(
        gsap.to(rig.root.scaling, {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.52,
          delay,
          ease: 'back.out(1.4)',
        }),
        gsap.to(rig.root.position, {
          y: rig.homePos.y,
          duration: 0.55,
          delay,
          ease: 'power3.out',
        })
      );
    }
  }

  private createTubeRig(index: number, homePos: Vector3): TubeVisualRig {
    const root = new TransformNode(`ws-tube-root-${index}`, this.scene);
    root.parent = this.rackRoot;
    root.position.copyFrom(homePos);

    // Soft ambient occlusion contact shadow grounding every glass bottle onto wood/riser
    const aoShadowDisc = MeshBuilder.CreatePlane(
      `ws-ao-disc-${index}`,
      { size: 1.55 },
      this.scene
    );
    aoShadowDisc.parent = this.rackRoot;
    aoShadowDisc.rotation.x = Math.PI / 2;
    aoShadowDisc.position.set(homePos.x, homePos.y - 0.004, homePos.z);
    aoShadowDisc.material = this.aoShadowMat;
    aoShadowDisc.isPickable = false;

    const coasterMat = new PBRMaterial(`ws-coaster-mat-${index}`, this.scene);
    coasterMat.albedoColor = Color3.FromHexString('#7A5F2E').toLinearSpace();
    coasterMat.metallic = 0.86;
    coasterMat.roughness = 0.26;
    coasterMat.emissiveColor = new Color3(0.04, 0.028, 0.006);

    const coasterRing = MeshBuilder.CreateTorus(
      `ws-coaster-ring-${index}`,
      { diameter: 1.24, thickness: 0.056, tessellation: 32 },
      this.scene
    );
    coasterRing.parent = this.rackRoot;
    coasterRing.position.set(homePos.x, homePos.y - 0.002, homePos.z);
    coasterRing.scaling.y = 0.55;
    coasterRing.material = coasterMat;
    coasterRing.isPickable = false;

    let riserMesh: Mesh | null = null;
    if (homePos.y > 0.1) {
      riserMesh = MeshBuilder.CreateCylinder(
        `ws-riser-${index}`,
        { height: homePos.y, diameter: 1.38, tessellation: 28 },
        this.scene
      );
      riserMesh.parent = this.rackRoot;
      riserMesh.position.set(homePos.x, homePos.y * 0.5 - 0.04, homePos.z);
      riserMesh.material = this.standBaseMat;
      riserMesh.isPickable = false;
      riserMesh.receiveShadows = true;
    }

    const tiltPivot = new TransformNode(`ws-tube-tilt-${index}`, this.scene);
    tiltPivot.parent = root;
    tiltPivot.position.set(0, BOTTLE_POUR_PIVOT_Y, 0);

    const meshAnchor = new TransformNode(`ws-tube-body-${index}`, this.scene);
    meshAnchor.parent = tiltPivot;
    meshAnchor.position.set(0, -BOTTLE_POUR_PIVOT_Y, 0);

    buildBottleGlassGeometry(this.scene, meshAnchor, `ws-bottle-${index}`, this.bottleMats, this.shadowGen, 40);

    const layers: Mesh[] = [];
    for (let slot = 0; slot < TUBE_CAPACITY; slot++) {
      const half = BOTTLE_UNIT_H * 0.5;
      const isBottomSlot = slot === 0;
      const segProfile = isBottomSlot
        ? [
            new Vector3(0.001, -half - 0.015, 0),
            new Vector3(0.32, -half + 0.006, 0),
            new Vector3(BOTTLE_LIQUID_R - 0.025, -half + 0.055, 0),
            new Vector3(BOTTLE_LIQUID_R, -half + 0.11, 0),
            new Vector3(BOTTLE_LIQUID_R, half + 0.002, 0),
            new Vector3(0.001, half + 0.002, 0),
          ]
        : [
            new Vector3(0.001, -half - 0.002, 0),
            new Vector3(BOTTLE_LIQUID_R - 0.018, -half - 0.001, 0),
            new Vector3(BOTTLE_LIQUID_R, -half + 0.018, 0),
            new Vector3(BOTTLE_LIQUID_R, half - 0.018, 0),
            new Vector3(BOTTLE_LIQUID_R - 0.018, half + 0.002, 0),
            new Vector3(0.001, half + 0.002, 0),
          ];

      const layer = MeshBuilder.CreateLathe(
        `ws-liq-mesh-${index}-${slot}`,
        { shape: segProfile, tessellation: 32, sideOrientation: Mesh.FRONTSIDE },
        this.scene
      );
      layer.parent = meshAnchor;
      layer.position.y = BOTTLE_LIQUID_BASE_Y + slot * BOTTLE_UNIT_H + BOTTLE_UNIT_H * 0.5;
      layer.isVisible = false;
      layer.isPickable = false;
      layers.push(layer);
    }

    // Subdivided meniscus cap driven by custom GLSL wave + capillary curvature vertex shader
    const meniscus = createSubdividedMeniscusMesh(
      `ws-liq-meniscus-${index}`,
      BOTTLE_LIQUID_R - 0.004,
      6,
      28,
      this.scene
    );
    meniscus.parent = meshAnchor;
    meniscus.isVisible = false;
    meniscus.isPickable = false;

    const capMat = new PBRMaterial(`ws-cap-mat-${index}`, this.scene);
    capMat.albedoColor = Color3.FromHexString('#D4AF37').toLinearSpace();
    capMat.metallic = 0.92;
    capMat.roughness = 0.18;
    capMat.clearCoat.isEnabled = true;
    this.disposableMats.push(capMat);

    const capMesh = MeshBuilder.CreateCylinder(
      `ws-cap-${index}`,
      { height: 0.3, diameterTop: 0.44, diameterBottom: 0.52, tessellation: 24 },
      this.scene
    );
    capMesh.parent = meshAnchor;
    capMesh.position.y = BOTTLE_RIM_Y + 0.12;
    capMesh.material = capMat;
    capMesh.isVisible = false;
    capMesh.isPickable = false;

    const hitMesh = MeshBuilder.CreateCylinder(
      `ws-hit-${index}`,
      { height: 4.0, diameter: 1.44, tessellation: 12 },
      this.scene
    );
    hitMesh.parent = meshAnchor;
    hitMesh.position.y = 1.9;
    hitMesh.visibility = 0;
    hitMesh.isPickable = true;
    hitMesh.metadata = { tubeIndex: index };

    return {
      index,
      root,
      tiltPivot,
      meshAnchor,
      homePos: homePos.clone(),
      coasterRing,
      coasterMat,
      aoShadowDisc,
      riserMesh,
      hitMesh,
      capMesh,
      layers,
      meniscus,
      currentLift: 0,
      settleTimer: 0,
      celebratePhase: 0,
      shakeOffsetX: 0,
      sloshBoost: 0,
    };
  }

  public getTubeCount(): number {
    return this.tubes.length;
  }

  private applyTubeLiquids(
    rig: TubeVisualRig,
    colors: readonly LiquidColorId[],
    overrideTopFill?: { slot: number; frac: number },
    gravityTiltRad = 0
  ): void {
    const count = colors.length;
    for (let s = 0; s < TUBE_CAPACITY; s++) {
      rig.layers[s].isVisible = false;
      rig.layers[s].scaling.y = 1;
    }

    if (count > 0) {
      let s = 0;
      while (s < count) {
        const col = colors[s];
        let end = s + 1;
        while (end < count && colors[end] === col) end += 1;

        const baseSlot = s;
        const topSlotOfRun = end - 1;
        const topFrac =
          overrideTopFill && overrideTopFill.slot === topSlotOfRun
            ? Math.max(0.02, overrideTopFill.frac)
            : 1.0;

        const totalUnitsInRun = end - baseSlot - 1 + topFrac;
        const mesh = rig.layers[baseSlot];
        const shaderHandle = this.bottleMats.liquidShaders.get(col);
        if (shaderHandle) {
          mesh.material = shaderHandle.bodyMat;
        }
        mesh.isVisible = true;
        mesh.scaling.y = totalUnitsInRun;
        mesh.position.y = BOTTLE_LIQUID_BASE_Y + baseSlot * BOTTLE_UNIT_H + BOTTLE_UNIT_H * totalUnitsInRun * 0.5;
        s = end;
      }

      const topSlot = count - 1;
      const topFrac =
        overrideTopFill && overrideTopFill.slot === topSlot
          ? Math.max(0.02, overrideTopFill.frac)
          : 1;
      const topHandle = this.bottleMats.liquidShaders.get(colors[topSlot]);
      if (topHandle) {
        rig.meniscus.material = topHandle.meniscusMat;
      }
      rig.meniscus.position.y = BOTTLE_LIQUID_BASE_Y + topSlot * BOTTLE_UNIT_H + BOTTLE_UNIT_H * topFrac + 0.001;
      rig.meniscus.position.x = 0;
      rig.meniscus.rotation.z = -gravityTiltRad * 0.2;
      rig.meniscus.scaling.x = 0.96;
      rig.meniscus.isVisible = true;
    } else {
      rig.meniscus.isVisible = false;
      rig.meniscus.position.x = 0;
      rig.meniscus.scaling.x = 1;
    }

    const isComplete =
      count === TUBE_CAPACITY &&
      colors[0] === colors[1] &&
      colors[1] === colors[2] &&
      colors[2] === colors[3];
    rig.capMesh.isVisible = isComplete && (!this.activePour || this.activePour.toIdx !== rig.index);
  }

  public setInteractionState(
    selectedIdx: number | null,
    hoveredIdx: number | null,
    hintPair: { from: number; to: number } | null
  ): void {
    const prevSel = this.selectedIdx;
    this.selectedIdx = selectedIdx;
    this.hoveredIdx = hoveredIdx;
    this.hintPair = hintPair;

    if (prevSel !== selectedIdx) {
      if (prevSel !== null && this.tubes[prevSel]) {
        const rig = this.tubes[prevSel];
        gsap.killTweensOf(rig, 'currentLift');
        const tw = gsap.to(rig, {
          currentLift: 0,
          duration: 0.24,
          ease: 'power2.out',
        });
        this.activeGsapTweens.push(tw);
      }
      if (selectedIdx !== null && this.tubes[selectedIdx]) {
        const rig = this.tubes[selectedIdx];
        gsap.killTweensOf(rig, 'currentLift,sloshBoost');
        const tw1 = gsap.to(rig, {
          currentLift: 0.58,
          duration: 0.3,
          ease: 'back.out(1.7)',
        });
        const tw2 = gsap.fromTo(
          rig,
          { sloshBoost: 0.016 },
          { sloshBoost: 0, duration: 0.45, ease: 'power2.out' }
        );
        this.activeGsapTweens.push(tw1, tw2);
      }
    }
  }

  public triggerInvalidShake(tubeIdx: number): void {
    const rig = this.tubes[tubeIdx];
    if (!rig) return;
    gsap.killTweensOf(rig, 'shakeOffsetX,sloshBoost');
    const tl = gsap.timeline();
    tl.to(rig, { shakeOffsetX: 0.12, duration: 0.055, ease: 'sine.inOut' })
      .to(rig, { shakeOffsetX: -0.11, duration: 0.06, ease: 'sine.inOut' })
      .to(rig, { shakeOffsetX: 0.08, duration: 0.055, ease: 'sine.inOut' })
      .to(rig, { shakeOffsetX: -0.05, duration: 0.055, ease: 'sine.inOut' })
      .to(rig, { shakeOffsetX: 0, duration: 0.06, ease: 'power2.out' });
    const sl = gsap.fromTo(rig, { sloshBoost: 0.022 }, { sloshBoost: 0, duration: 0.45, ease: 'power2.out' });
    this.activeGsapTweens.push(sl);
  }

  public syncTubesImmediate(tubesState: readonly TubeState[]): void {
    for (let i = 0; i < Math.min(tubesState.length, this.tubes.length); i++) {
      this.applyTubeLiquids(this.tubes[i], tubesState[i]);
    }
  }

  public syncAllTubes(tubesState: readonly TubeState[]): void {
    this.syncTubesImmediate(tubesState);
  }

  public triggerPourAnimation(params: {
    fromIdx: number;
    toIdx: number;
    srcOldTubes: LiquidColorId[];
    srcNewTubes: LiquidColorId[];
    destOldTubes: LiquidColorId[];
    destNewTubes: LiquidColorId[];
    color: LiquidColorId;
    amount: number;
    completedDest: boolean;
    onComplete: () => void;
  }): void {
    const src = this.tubes[params.fromIdx];
    const dest = this.tubes[params.toIdx];
    if (!src || !dest) {
      params.onComplete();
      return;
    }

    const side: -1 | 1 = src.homePos.x <= dest.homePos.x ? -1 : 1;
    const duration = 0.92 + params.amount * 0.08;
    const state = {
      liftT: 0,
      pourT: 0,
      returnT: 0,
      streamAlpha: 0,
      dropletTick: 0,
    };

    // Paused GSAP timeline driven cleanly by frame dt -> synchronized with game pause & unit tests
    const tl = gsap.timeline({ paused: true });
    tl.to(state, { liftT: 1, duration: 0.24, ease: 'power2.inOut' }, 0)
      .to(state, { pourT: 1, duration: 0.54, ease: 'power1.inOut' }, 0.24)
      .to(state, { streamAlpha: 1, duration: 0.08, ease: 'power2.out' }, 0.24)
      .to(state, { streamAlpha: 0, duration: 0.08, ease: 'power2.in' }, 0.70)
      .to(state, { returnT: 1, duration: 0.22, ease: 'power2.out' }, 0.78);

    this.activePour = {
      ...params,
      elapsed: 0,
      duration,
      side,
      state,
      timeline: tl,
    };
  }

  private spawnSparksAt(pos: Vector3, colorHex: string, count = 12, startY = 3.5): void {
    const mat = this.sparks[0]?.mesh.material as StandardMaterial | undefined;
    if (mat) {
      const c = Color3.FromHexString(colorHex);
      mat.diffuseColor = c;
      mat.emissiveColor = c.scale(0.85);
    }

    for (let i = 0; i < count; i++) {
      const p = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.sparks.length;
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      p.mesh.position.set(pos.x + Math.cos(angle) * 0.22, pos.y + startY, pos.z + Math.sin(angle) * 0.22);
      p.mesh.scaling.setAll(0.75);
      p.mesh.isVisible = true;
      p.vx = Math.cos(angle) * (0.9 + Math.random() * 1.2);
      p.vy = 1.2 + Math.random() * 1.6;
      p.vz = Math.sin(angle) * (0.9 + Math.random() * 1.2);
      p.age = 0;
      p.maxAge = 0.42 + Math.random() * 0.2;
    }
  }

  public celebrateVictory(): void {
    this.celebratingTimer = 2.4;
    for (let i = 0; i < this.tubes.length; i++) {
      const rig = this.tubes[i];
      rig.celebratePhase = i * 0.35;
      if (rig.capMesh.isVisible) {
        this.spawnSparksAt(rig.homePos, '#D4AF37', 8, 3.5);
      }
      const hop = gsap.timeline({ delay: i * 0.06 });
      hop.to(rig, { currentLift: 0.28, sloshBoost: 0.018, duration: 0.22, ease: 'power2.out' })
        .to(rig, { currentLift: 0, sloshBoost: 0, duration: 0.34, ease: 'bounce.out' });
    }
  }

  public update(dt: number, elapsedSec: number, _aspectRatio: number, isStartShowcase: boolean): void {
    if (this.disposed) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    let maxSlosh = 0.0045;
    let activeTilt = 0;

    for (const mote of this.motes) {
      mote.mesh.position.y = mote.baseY + Math.sin(elapsedSec * mote.speed + mote.phase) * 0.26;
      mote.mesh.position.x = mote.baseX + Math.cos(elapsedSec * 0.32 + mote.phase) * 0.16;
    }

    for (const sp of this.sparks) {
      if (!sp.mesh.isVisible) continue;
      sp.age += safeDt;
      if (sp.age >= sp.maxAge) {
        sp.mesh.isVisible = false;
        continue;
      }
      sp.vy -= 9.0 * safeDt;
      sp.mesh.position.x += sp.vx * safeDt;
      sp.mesh.position.y += sp.vy * safeDt;
      sp.mesh.position.z += sp.vz * safeDt;
      sp.mesh.scaling.setAll(Math.max(0.04, (1 - sp.age / sp.maxAge) * 0.8));
    }

    if (this.celebratingTimer > 0) {
      this.celebratingTimer = Math.max(0, this.celebratingTimer - safeDt);
    }

    let pourHandledSrc = -1;
    let pourHandledDest = -1;

    if (this.activePour) {
      const p = this.activePour;
      pourHandledSrc = p.fromIdx;
      pourHandledDest = p.toIdx;
      p.elapsed += safeDt;
      const frac = Math.min(1, p.elapsed / p.duration);
      p.timeline.progress(frac);

      const srcRig = this.tubes[p.fromIdx];
      const destRig = this.tubes[p.toIdx];

      const tiltMax = p.side * 1.12;
      const pourSpotX = destRig.homePos.x + p.side * 0.92;
      const pourSpotY = destRig.homePos.y + 1.16;
      const pourSpotZ = destRig.homePos.z;

      if (frac < 0.24) {
        const k = p.state.liftT;
        const arcLift = Math.sin(k * Math.PI) * 0.42;
        srcRig.root.position.set(
          srcRig.homePos.x + (pourSpotX - srcRig.homePos.x) * k,
          srcRig.homePos.y + srcRig.currentLift * (1 - k) + (pourSpotY - srcRig.homePos.y) * k + arcLift,
          srcRig.homePos.z + (pourSpotZ - srcRig.homePos.z) * k
        );
        const curTilt = tiltMax * k;
        srcRig.tiltPivot.rotation.z = curTilt;
        activeTilt = curTilt;
        this.applyTubeLiquids(srcRig, p.srcOldTubes, undefined, curTilt);
        this.pourStreamMesh.isVisible = false;
        this.splashRingMesh.isVisible = false;
      } else if (frac < 0.78) {
        const pourFrac = p.state.pourT;
        srcRig.root.position.set(pourSpotX, pourSpotY, pourSpotZ);
        const curTilt = tiltMax * (0.93 + 0.1 * pourFrac);
        srcRig.tiltPivot.rotation.z = curTilt;
        activeTilt = curTilt;
        maxSlosh = 0.022;

        const remainingFloat = p.srcOldTubes.length - p.amount * pourFrac;
        const visibleCount = Math.max(p.srcNewTubes.length, Math.ceil(remainingFloat));
        const topSlot = visibleCount - 1;
        const topFrac = topSlot >= 0 ? Math.max(0.02, remainingFloat - topSlot) : 0;
        this.applyTubeLiquids(
          srcRig,
          p.srcOldTubes.slice(0, visibleCount),
          topSlot >= 0 ? { slot: topSlot, frac: Math.min(1, topFrac) } : undefined,
          curTilt
        );

        const destFloat = p.destOldTubes.length + p.amount * pourFrac;
        const destVisCount = Math.min(TUBE_CAPACITY, Math.ceil(destFloat));
        const destTopSlot = destVisCount - 1;
        const destTopFrac = destTopSlot >= 0 ? Math.max(0.04, destFloat - destTopSlot) : 0;
        this.applyTubeLiquids(
          destRig,
          p.destNewTubes.slice(0, destVisCount),
          destTopSlot >= 0 ? { slot: destTopSlot, frac: Math.min(1, destTopFrac) } : undefined,
          0
        );

        srcRig.tiltPivot.computeWorldMatrix(true);
        const lipWorld = Vector3.TransformCoordinates(
          new Vector3(-p.side * 0.28, BOTTLE_RIM_Y - BOTTLE_POUR_PIVOT_Y, 0),
          srcRig.tiltPivot.getWorldMatrix()
        );
        const destSurfaceY = destRig.homePos.y + BOTTLE_LIQUID_BASE_Y + destFloat * BOTTLE_UNIT_H;
        const streamTarget = new Vector3(destRig.homePos.x, destSurfaceY, destRig.homePos.z);

        const linearCol = this.bottleMats.liquidHexLinear.get(p.color) ?? new Color3(0.1, 0.5, 0.8);
        this.pourStreamMat.albedoColor = linearCol;
        this.pourStreamMat.emissiveColor = linearCol.scale(0.08);

        const thickness = 0.018 + p.state.streamAlpha * 0.036;
        const curvePath = this.computeStreamCurve(lipWorld, streamTarget, pourFrac);
        MeshBuilder.CreateTube(
          'ws-pour-stream',
          {
            path: curvePath,
            radius: thickness,
            tessellation: 16,
            updatable: true,
            instance: this.pourStreamMesh,
          },
          this.scene
        );
        this.pourStreamMesh.isVisible = true;

        this.splashRingMat.diffuseColor = linearCol;
        this.splashRingMat.emissiveColor = linearCol.scale(0.5);
        this.splashRingMesh.position.set(destRig.homePos.x, destSurfaceY + 0.012, destRig.homePos.z);
        const rippleScale = 0.4 + ((pourFrac * 3.4) % 1) * 0.58;
        this.splashRingMesh.scaling.set(rippleScale, 0.3, rippleScale);
        this.splashRingMesh.isVisible = true;

        p.state.dropletTick += safeDt;
        if (p.state.dropletTick > 0.14) {
          p.state.dropletTick = 0;
          const colDef = LIQUID_COLORS.find((c) => c.id === p.color);
          this.spawnSparksAt(
            destRig.homePos,
            colDef?.hex ?? '#F3D08A',
            3,
            BOTTLE_LIQUID_BASE_Y + destFloat * BOTTLE_UNIT_H
          );
        }
      } else {
        const k = p.state.returnT;
        this.pourStreamMesh.isVisible = false;
        this.splashRingMesh.isVisible = false;
        this.applyTubeLiquids(srcRig, p.srcNewTubes, undefined, tiltMax * (1 - k));
        this.applyTubeLiquids(destRig, p.destNewTubes, undefined, 0);
        srcRig.root.position.set(
          pourSpotX + (srcRig.homePos.x - pourSpotX) * k,
          pourSpotY + (srcRig.homePos.y - pourSpotY) * k,
          pourSpotZ + (srcRig.homePos.z - pourSpotZ) * k
        );
        srcRig.tiltPivot.rotation.z = tiltMax * (1 - k);
      }

      if (frac >= 1) {
        srcRig.root.position.copyFrom(srcRig.homePos);
        srcRig.tiltPivot.rotation.z = 0;
        srcRig.currentLift = 0;
        destRig.settleTimer = 0.65;
        this.applyTubeLiquids(srcRig, p.srcNewTubes);
        this.applyTubeLiquids(destRig, p.destNewTubes);
        this.pourStreamMesh.isVisible = false;
        this.splashRingMesh.isVisible = false;
        if (p.completedDest) {
          const col = LIQUID_COLORS.find((c) => c.id === p.color);
          this.spawnSparksAt(destRig.homePos, col?.hex ?? '#D4AF37', 14, 3.5);
        }
        const cb = p.onComplete;
        this.activePour = null;
        cb();
      }
    }

    for (const rig of this.tubes) {
      if (rig.settleTimer > 0) {
        rig.settleTimer = Math.max(0, rig.settleTimer - safeDt);
        maxSlosh = Math.max(maxSlosh, (rig.settleTimer / 0.65) * 0.024);
      }
      if (rig.sloshBoost > 0) {
        maxSlosh = Math.max(maxSlosh, rig.sloshBoost);
      }

      if (rig.index !== pourHandledSrc) {
        const isSel = !isStartShowcase && this.selectedIdx === rig.index;
        const isHov = !isStartShowcase && !isSel && this.hoveredIdx === rig.index;
        const hoverLift = isHov ? 0.1 : 0;
        const showcaseLift = isStartShowcase ? Math.sin(elapsedSec * 1.3 + rig.index * 0.7) * 0.09 : 0;
        const liftY = isSel ? rig.currentLift : Math.max(rig.currentLift, hoverLift) + showcaseLift;

        rig.root.position.set(rig.homePos.x + rig.shakeOffsetX, rig.homePos.y + liftY, rig.homePos.z);
        rig.tiltPivot.rotation.z += (0 - rig.tiltPivot.rotation.z) * Math.min(1, safeDt * 13);
        // Scale AO shadow gently softer when lifted
        const aoScale = Math.max(0.7, 1 - liftY * 0.35);
        rig.aoShadowDisc.scaling.set(aoScale, aoScale, 1);
      }

      if (rig.index !== pourHandledDest) {
        const isSel = this.selectedIdx === rig.index;
        const isHov = this.hoveredIdx === rig.index;
        const isHintFrom = this.hintPair?.from === rig.index;
        const isHintTo = this.hintPair?.to === rig.index;
        const isComplete = rig.capMesh.isVisible;

        if (isHintFrom) {
          const pulse = 0.65 + Math.sin(elapsedSec * 6) * 0.25;
          rig.coasterMat.albedoColor = Color3.FromHexString('#F59E0B').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.55 * pulse, 0.34 * pulse, 0.06 * pulse);
        } else if (isHintTo) {
          const pulse = 0.65 + Math.sin(elapsedSec * 6 + 1.4) * 0.25;
          rig.coasterMat.albedoColor = Color3.FromHexString('#10B981').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.06 * pulse, 0.52 * pulse, 0.34 * pulse);
        } else if (isSel) {
          const pulse = 0.78 + Math.sin(elapsedSec * 5.2) * 0.22;
          rig.coasterMat.albedoColor = Color3.FromHexString('#FFD166').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.56 * pulse, 0.4 * pulse, 0.1 * pulse);
        } else if (isComplete) {
          rig.coasterMat.albedoColor = Color3.FromHexString('#F3D08A').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.28, 0.21, 0.06);
        } else if (isHov) {
          rig.coasterMat.albedoColor = Color3.FromHexString('#E2B74F').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.22, 0.16, 0.04);
        } else {
          rig.coasterMat.albedoColor = Color3.FromHexString('#7A5F2E').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.04, 0.028, 0.006);
        }
      }
    }

    // Drive GLSL liquid shader uniforms across all active colors
    for (const handle of this.bottleMats.liquidShaders.values()) {
      handle.setWaveState(elapsedSec, maxSlosh, activeTilt);
    }

    const cam = this.scene.activeCamera;
    if (cam) {
      const blend = easeOutCubic(Math.min(1, safeDt * 6.5));
      if (isStartShowcase) {
        const orbitX = Math.sin(elapsedSec * 0.22) * 0.75;
        Vector3.LerpToRef(
          this.camPos,
          new Vector3(orbitX, this.targetCamPos.y, this.targetCamPos.z),
          blend,
          this.camPos
        );
      } else {
        Vector3.LerpToRef(this.camPos, this.targetCamPos, blend, this.camPos);
      }
      Vector3.LerpToRef(this.camLook, this.targetCamLook, blend, this.camLook);
      cam.position.copyFrom(this.camPos);
      if ('setTarget' in cam && typeof (cam as { setTarget: (v: Vector3) => void }).setTarget === 'function') {
        (cam as { setTarget: (v: Vector3) => void }).setTarget(this.camLook);
      }
      cam.fov += (this.targetFov - cam.fov) * Math.min(1, safeDt * 8);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.killActiveTweens();
    this.dustParticles?.dispose();
    this.dustParticles = null;
    this.postPipeline?.dispose();
    this.postPipeline = null;
    this.clearTubes();
    this.shadowGen?.dispose();
    this.shadowGen = null;
    this.disposableMeshes.forEach((m) => m.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTex.forEach((t) => t.dispose());
    this.bottleMats.disposableMats.forEach((m) => m.dispose());
    this.bottleMats.disposableTex.forEach((t) => t.dispose());
    for (const h of this.bottleMats.liquidShaders.values()) {
      h.dispose();
    }
    this.envCube?.dispose();
    this.envCube = null;
    this.disposableMeshes = [];
    this.disposableMats = [];
    this.disposableTex = [];
    this.studioRoot.dispose();
    this.rackRoot.dispose();
    this.fxRoot.dispose();
  }
}
