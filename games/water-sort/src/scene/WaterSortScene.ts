import {
  Color3,
  Color4,
  Constants,
  DefaultRenderingPipeline,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  Material,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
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
import { TUBE_CAPACITY } from '../engine/WaterSortPuzzle.js';
import { LIQUID_COLORS, type LiquidColorId, type TubeState } from '../types.js';

const OUTER_R = 0.56;
const INNER_R = 0.485;
const LIQUID_R = 0.458;
const UNIT_H = 0.55;
const LIQUID_BASE_Y = 0.27;
const POUR_PIVOT_Y = 2.88;
const TUBE_RIM_Y = 3.58;
const STREAM_SEGMENTS = 20;

interface TubeVisualRig {
  index: number;
  root: TransformNode;
  tiltPivot: TransformNode;
  meshAnchor: TransformNode;
  homePos: Vector3;
  coasterRing: Mesh;
  coasterMat: PBRMaterial;
  riserMesh: Mesh | null;
  hitMesh: Mesh;
  capMesh: Mesh;
  layers: Mesh[];
  meniscus: Mesh;
  currentLift: number;
  settleTimer: number;
  celebratePhase: number;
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

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

/**
 * Generates a balanced dark architectural laboratory HDR-style cubemap with crisp
 * vertical studio softboxes for curved glass reflections and zero harsh floor glare.
 */
export function createCrystalLabCubeTexture(scene: Scene): RawCubeTexture | null {
  try {
    const size = 32;
    const faces: Uint8Array[] = [];
    for (let f = 0; f < 6; f++) {
      const buf = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) {
        const ny = 1 - (2 * (y + 0.5)) / size;
        for (let x = 0; x < size; x++) {
          const nx = (2 * (x + 0.5)) / size - 1;
          let dx = 0;
          let dy = 0;
          let dz = 0;
          if (f === 0) { dx = 1; dy = ny; dz = -nx; }
          else if (f === 1) { dx = -1; dy = ny; dz = nx; }
          else if (f === 2) { dx = nx; dy = 1; dz = -ny; }
          else if (f === 3) { dx = nx; dy = -1; dz = ny; }
          else if (f === 4) { dx = nx; dy = ny; dz = 1; }
          else { dx = -nx; dy = ny; dz = -1; }

          const len = Math.hypot(dx, dy, dz) || 1;
          dx /= len;
          dy /= len;
          dz /= len;

          // Warm charcoal-slate studio ambient
          let r = 18 + Math.max(0, dy) * 24;
          let g = 20 + Math.max(0, dy) * 26;
          let b = 28 + Math.max(0, dy) * 34;

          // Crisp twin lateral softbox strips highlight borosilicate curvature
          const leftSoftbox =
            Math.exp(-Math.pow(dx + 0.85, 2) / 0.016) *
            Math.exp(-Math.pow(dy - 0.16, 2) / 0.3) *
            245;
          const rightSoftbox =
            Math.exp(-Math.pow(dx - 0.85, 2) / 0.016) *
            Math.exp(-Math.pow(dy - 0.16, 2) / 0.3) *
            230;
          // Warm copper-white upper rim accent catches rolled glass lip
          const rimStrip =
            dz > 0.3 && dy > 0.42
              ? Math.exp(-Math.pow(dy - 0.66, 2) / 0.02) * 165
              : 0;

          r = Math.min(255, r + leftSoftbox * 0.96 + rightSoftbox * 0.92 + rimStrip);
          g = Math.min(255, g + leftSoftbox * 0.94 + rightSoftbox * 0.96 + rimStrip * 0.86);
          b = Math.min(255, b + leftSoftbox * 0.92 + rightSoftbox + rimStrip * 0.72);

          const idx = (y * size + x) * 4;
          buf[idx] = Math.round(r);
          buf[idx + 1] = Math.round(g);
          buf[idx + 2] = Math.round(b);
          buf[idx + 3] = 255;
        }
      }
      faces.push(buf);
    }

    const isWebGpu = Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);
    return new RawCubeTexture(
      scene,
      faces,
      size,
      Constants.TEXTUREFORMAT_RGBA,
      Constants.TEXTURETYPE_UNSIGNED_BYTE,
      !isWebGpu,
      false,
      isWebGpu ? Constants.TEXTURE_BILINEAR_SAMPLINGMODE : Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
    );
  } catch {
    return null;
  }
}

export class WaterSortScene {
  private hemiLight: HemisphericLight;
  private keyLight: DirectionalLight;
  private rimLight: DirectionalLight;
  private copperAtmoLight: PointLight;
  private shadowGen: ShadowGenerator | null = null;
  private postPipeline: DefaultRenderingPipeline | null = null;
  private envCube: RawCubeTexture | null = null;
  private isWebGPU = false;

  private studioRoot: TransformNode;
  private rackRoot: TransformNode;
  private fxRoot: TransformNode;

  private glassOuterMat: PBRMaterial;
  private glassInnerMat: PBRMaterial;
  private glassCrystalRimMat: PBRMaterial;
  private standBaseMat: PBRMaterial;
  private liquidMats = new Map<LiquidColorId, PBRMaterial>();
  private liquidHexLinear = new Map<LiquidColorId, Color3>();

  private pourStreamMesh: Mesh;
  private pourStreamMat: PBRMaterial;
  private splashRingMesh: Mesh;
  private splashRingMat: StandardMaterial;

  private tubes: TubeVisualRig[] = [];
  private activePour: PourAnimation | null = null;
  private selectedIdx: number | null = null;
  private hoveredIdx: number | null = null;
  private hintPair: { from: number; to: number } | null = null;
  private invalidShake: { idx: number; timer: number } | null = null;
  private celebratingTimer = 0;

  private camPos = new Vector3(0, 4.4, -13.6);
  private camLook = new Vector3(0, 1.72, 0);
  private targetCamPos = new Vector3(0, 4.4, -13.6);
  private targetCamLook = new Vector3(0, 1.72, 0);
  private targetFov = 0.58;

  private sparks: SparkParticle[] = [];
  private motes: AmbientMote[] = [];
  private sparkCursor = 0;
  private disposableMeshes: Mesh[] = [];
  private disposableMats: Array<PBRMaterial | StandardMaterial> = [];
  private disposableTex: Texture[] = [];
  private disposed = false;

  constructor(private scene: Scene, shadowsEnabled = true) {
    this.studioRoot = new TransformNode('ws-studio-root', scene);
    this.rackRoot = new TransformNode('ws-rack-root', scene);
    this.fxRoot = new TransformNode('ws-fx-root', scene);

    this.isWebGPU = Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);
    const hasGpu =
      Boolean((scene.getEngine() as unknown as { _gl?: unknown })._gl) || this.isWebGPU;

    this.scene.clearColor = new Color4(0.035, 0.036, 0.044, 1);
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogColor = new Color3(0.035, 0.036, 0.044);
    this.scene.fogDensity = 0.012;

    if (scene.imageProcessingConfiguration) {
      scene.imageProcessingConfiguration.toneMappingEnabled = true;
      scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
      scene.imageProcessingConfiguration.exposure = 1.06;
      scene.imageProcessingConfiguration.contrast = 1.1;
    }

    if (hasGpu) {
      this.envCube = createCrystalLabCubeTexture(scene);
      if (this.envCube) {
        scene.environmentTexture = this.envCube;
        scene.environmentIntensity = 1.1;
      }
    }

    // Balanced gallery lighting (clean glass rim reflections without washed-out floor specular)
    this.hemiLight = new HemisphericLight('ws-hemi', new Vector3(0, 1, -0.1), scene);
    this.hemiLight.intensity = 0.52;
    this.hemiLight.diffuse = new Color3(0.88, 0.91, 0.98);
    this.hemiLight.groundColor = new Color3(0.14, 0.09, 0.07);

    this.keyLight = new DirectionalLight('ws-key', new Vector3(-0.38, -0.78, 0.48), scene);
    this.keyLight.position = new Vector3(10, 17, -10);
    this.keyLight.diffuse = new Color3(1.0, 0.97, 0.92);
    this.keyLight.intensity = 1.32;

    this.rimLight = new DirectionalLight('ws-rim', new Vector3(0.35, -0.28, -0.9), scene);
    this.rimLight.position = new Vector3(-8, 9, 14);
    this.rimLight.diffuse = new Color3(0.68, 0.84, 1.0);
    this.rimLight.specular = new Color3(0.28, 0.34, 0.42);
    this.rimLight.intensity = 0.85;

    // Warm copper architectural backlight focused subtly on lab tray perimeter
    this.copperAtmoLight = new PointLight('ws-atmo-copper', new Vector3(0, 3.8, 10.5), scene);
    this.copperAtmoLight.diffuse = new Color3(0.85, 0.48, 0.28);
    this.copperAtmoLight.intensity = 1.35;
    this.copperAtmoLight.range = 24;

    if (hasGpu) {
      this.shadowGen = new ShadowGenerator(shadowsEnabled ? 1024 : 512, this.keyLight);
      this.shadowGen.useBlurExponentialShadowMap = shadowsEnabled;
      this.shadowGen.blurKernel = 12;
      this.shadowGen.forceBackFacesOnly = true;
    }

    // Subtle brushed glass imperfection normal texture
    let glassMicroNormal: RawTexture | null = null;
    if (hasGpu) {
      const pbrGlass = generatePbrTextureSet('platform-brushed-alloy', 64);
      glassMicroNormal = RawTexture.CreateRGBATexture(
        pbrGlass.normalRgba,
        pbrGlass.resolution,
        pbrGlass.resolution,
        scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE
      );
      glassMicroNormal.wrapU = Texture.WRAP_ADDRESSMODE;
      glassMicroNormal.wrapV = Texture.WRAP_ADDRESSMODE;
      glassMicroNormal.gammaSpace = false;
      glassMicroNormal.level = 0.14;
      this.disposableTex.push(glassMicroNormal);
    }

    // Real optical borosilicate glass outer shell (crystal-clear center, crisp edge & lip specular)
    this.glassOuterMat = new PBRMaterial('ws-glass-outer', scene);
    this.glassOuterMat.albedoColor = new Color3(0.46, 0.56, 0.68);
    this.glassOuterMat.metallic = 0.14;
    this.glassOuterMat.roughness = 0.018;
    this.glassOuterMat.alpha = 0.095;
    this.glassOuterMat.indexOfRefraction = 1.54;
    this.glassOuterMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    this.glassOuterMat.separateCullingPass = true;
    this.glassOuterMat.backFaceCulling = true;
    this.glassOuterMat.clearCoat.isEnabled = true;
    this.glassOuterMat.clearCoat.intensity = 1.0;
    this.glassOuterMat.clearCoat.roughness = 0.015;
    if (glassMicroNormal) this.glassOuterMat.bumpTexture = glassMicroNormal;
    this.glassOuterMat.emissiveColor = Color3.Black();
    this.disposableMats.push(this.glassOuterMat);

    // Subtle inner thickness glass wall
    this.glassInnerMat = new PBRMaterial('ws-glass-inner', scene);
    this.glassInnerMat.albedoColor = new Color3(0.3, 0.4, 0.52);
    this.glassInnerMat.metallic = 0.04;
    this.glassInnerMat.roughness = 0.04;
    this.glassInnerMat.alpha = 0.03;
    this.glassInnerMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    this.glassInnerMat.backFaceCulling = false;
    this.glassInnerMat.emissiveColor = Color3.Black();
    this.disposableMats.push(this.glassInnerMat);

    // Polished crystal lip & rounded heavy glass base
    this.glassCrystalRimMat = new PBRMaterial('ws-glass-rim', scene);
    this.glassCrystalRimMat.albedoColor = new Color3(0.74, 0.84, 0.94);
    this.glassCrystalRimMat.metallic = 0.16;
    this.glassCrystalRimMat.roughness = 0.02;
    this.glassCrystalRimMat.alpha = 0.34;
    this.glassCrystalRimMat.indexOfRefraction = 1.56;
    this.glassCrystalRimMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    this.glassCrystalRimMat.clearCoat.isEnabled = true;
    this.glassCrystalRimMat.clearCoat.intensity = 1.0;
    this.glassCrystalRimMat.clearCoat.roughness = 0.015;
    this.glassCrystalRimMat.emissiveColor = Color3.Black();
    this.disposableMats.push(this.glassCrystalRimMat);

    this.standBaseMat = new PBRMaterial('ws-stand-mat', scene);
    this.standBaseMat.albedoColor = Color3.FromHexString('#141210').toLinearSpace();
    this.standBaseMat.metallic = 0.18;
    this.standBaseMat.roughness = 0.78;
    this.disposableMats.push(this.standBaseMat);

    // 12 Jewel-Saturated Translucent PBR Liquid Materials (rich serum saturation inside clear glass)
    for (const c of LIQUID_COLORS) {
      const linearCol = Color3.FromHexString(c.hex).toLinearSpace();
      this.liquidHexLinear.set(c.id, linearCol);

      const m = new PBRMaterial(`ws-liq-${c.id}`, scene);
      m.albedoColor = linearCol.scale(1.06);
      m.emissiveColor = linearCol.scale(0.32);
      m.metallic = 0.04;
      m.roughness = 0.085;
      m.alpha = 0.975;
      m.transparencyMode = Material.MATERIAL_ALPHABLEND;
      m.clearCoat.isEnabled = true;
      m.clearCoat.intensity = 0.96;
      m.clearCoat.roughness = 0.03;
      this.liquidMats.set(c.id, m);
      this.disposableMats.push(m);
    }

    this.pourStreamMat = new PBRMaterial('ws-stream-mat', scene);
    this.pourStreamMat.metallic = 0.02;
    this.pourStreamMat.roughness = 0.05;
    this.pourStreamMat.alpha = 0.94;
    this.pourStreamMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    this.pourStreamMat.clearCoat.isEnabled = true;
    this.pourStreamMat.clearCoat.intensity = 1.0;
    this.pourStreamMat.clearCoat.roughness = 0.025;
    this.disposableMats.push(this.pourStreamMat);

    const initPath = this.computeStreamCurve(new Vector3(0, 3, 0), new Vector3(1, 1, 0), 0);
    this.pourStreamMesh = MeshBuilder.CreateTube(
      'ws-pour-stream',
      {
        path: initPath,
        radius: 0.062,
        tessellation: 14,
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
    this.splashRingMat.alpha = 0.65;
    this.disposableMats.push(this.splashRingMat);

    this.splashRingMesh = MeshBuilder.CreateTorus(
      'ws-splash-ring',
      { diameter: 0.5, thickness: 0.036, tessellation: 24 },
      scene
    );
    this.splashRingMesh.material = this.splashRingMat;
    this.splashRingMesh.isVisible = false;
    this.splashRingMesh.isPickable = false;
    this.splashRingMesh.parent = this.fxRoot;
    this.disposableMeshes.push(this.splashRingMesh);

    this.buildObsidianCopperLab();
    this.initSparks();
    this.initAmbientMotes();
    this.applyPostProcessing('high');
  }

  private applyPostProcessing(quality: 'low' | 'medium' | 'high'): void {
    this.postPipeline?.dispose();
    this.postPipeline = null;
    const hasGl = Boolean((this.scene.getEngine() as unknown as { _gl?: unknown })._gl);
    if (!hasGl || this.isWebGPU || quality === 'low' || !this.scene.activeCamera) {
      return;
    }
    try {
      const pipe = new DefaultRenderingPipeline('wsPostPipeline', false, this.scene, [this.scene.activeCamera]);
      pipe.fxaaEnabled = true;
      pipe.samples = quality === 'high' ? 4 : 1;
      pipe.bloomEnabled = true;
      pipe.bloomThreshold = 1.18;
      pipe.bloomWeight = 0.07;
      pipe.bloomKernel = 24;
      pipe.bloomScale = 0.5;
      this.postPipeline = pipe;
    } catch {
      this.postPipeline = null;
    }
  }

  private computeStreamCurve(start: Vector3, end: Vector3, progress: number): Vector3[] {
    const pts: Vector3[] = [];
    const midX = start.x + (end.x - start.x) * 0.44;
    const ctrlY = Math.max(start.y, end.y) + 0.14 - progress * 0.06;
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

  private buildObsidianCopperLab(): void {
    // Deep warm-obsidian laboratory sky dome
    const bgTex = new DynamicTexture('ws-studio-bg-tex', { width: 64, height: 256 }, this.scene, false);
    const ctx = bgTex.getContext() as unknown as CanvasRenderingContext2D;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#07080C');
    grad.addColorStop(0.5, '#121319');
    grad.addColorStop(0.84, '#181412');
    grad.addColorStop(1, '#08090B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
    bgTex.update();
    this.disposableTex.push(bgTex);

    const bgMat = new StandardMaterial('ws-studio-bg-mat', this.scene);
    bgMat.diffuseTexture = bgTex;
    bgMat.emissiveTexture = bgTex;
    bgMat.disableLighting = true;
    bgMat.fogEnabled = false;
    bgMat.backFaceCulling = false;
    this.disposableMats.push(bgMat);

    const dome = MeshBuilder.CreateSphere('ws-studio-dome', { diameter: 112, segments: 20 }, this.scene);
    dome.material = bgMat;
    dome.isPickable = false;
    dome.parent = this.studioRoot;
    this.disposableMeshes.push(dome);

    // Matte dark graphite floor (high roughness eliminates harsh white floor hotspots)
    const floorMat = new PBRMaterial('ws-obsidian-floor-mat', this.scene);
    floorMat.albedoColor = Color3.FromHexString('#111217').toLinearSpace();
    floorMat.metallic = 0.14;
    floorMat.roughness = 0.72;
    this.disposableMats.push(floorMat);

    const floor = MeshBuilder.CreateDisc('ws-horizon-floor', { radius: 72, tessellation: 56 }, this.scene);
    floor.rotation.x = Math.PI / 2;
    floor.position.y = -0.34;
    floor.material = floorMat;
    floor.receiveShadows = true;
    floor.isPickable = false;
    floor.parent = this.studioRoot;
    this.disposableMeshes.push(floor);

    // Matte slate laboratory deck with brushed copper perimeter bezel (no harsh glare)
    const trayMat = new PBRMaterial('ws-tray-mat', this.scene);
    trayMat.albedoColor = Color3.FromHexString('#121110').toLinearSpace();
    trayMat.metallic = 0.08;
    trayMat.roughness = 0.88;
    this.disposableMats.push(trayMat);

    const tray = MeshBuilder.CreateCylinder(
      'ws-lab-tray',
      { height: 0.26, diameterTop: 21.8, diameterBottom: 23.0, tessellation: 60 },
      this.scene
    );
    tray.position.set(0, -0.17, 0.2);
    tray.material = trayMat;
    tray.receiveShadows = true;
    tray.isPickable = false;
    tray.parent = this.studioRoot;
    this.disposableMeshes.push(tray);

    const copperTrimMat = new PBRMaterial('ws-tray-trim-mat', this.scene);
    copperTrimMat.albedoColor = Color3.FromHexString('#A75A32').toLinearSpace();
    copperTrimMat.metallic = 0.85;
    copperTrimMat.roughness = 0.28;
    this.disposableMats.push(copperTrimMat);

    const trayTrim = MeshBuilder.CreateTorus(
      'ws-tray-trim',
      { diameter: 21.88, thickness: 0.055, tessellation: 64 },
      this.scene
    );
    trayTrim.position.set(0, -0.042, 0.2);
    trayTrim.scaling.y = 0.52;
    trayTrim.material = copperTrimMat;
    trayTrim.isPickable = false;
    trayTrim.parent = this.studioRoot;
    this.disposableMeshes.push(trayTrim);

    // Subtle dark architectural laboratory bay ribs in distant background (never occluding tubes)
    const archMat = new PBRMaterial('ws-lab-arch-mat', this.scene);
    archMat.albedoColor = Color3.FromHexString('#14151B').toLinearSpace();
    archMat.metallic = 0.48;
    archMat.roughness = 0.52;
    this.disposableMats.push(archMat);

    const ribCount = 9;
    for (let i = 0; i < ribCount; i++) {
      const ang = -0.88 + (i / (ribCount - 1)) * 1.76;
      const dist = 21.5;
      const rx = Math.sin(ang) * dist;
      const rz = Math.cos(ang) * dist + 2.0;

      const rib = MeshBuilder.CreateBox(
        `ws-lab-rib-${i}`,
        { width: 1.25, height: 16, depth: 0.75 },
        this.scene
      );
      rib.position.set(rx, 6.8, rz);
      rib.rotation.y = ang;
      rib.material = archMat;
      rib.isPickable = false;
      rib.parent = this.studioRoot;
      this.disposableMeshes.push(rib);
    }

    // Subtle rear copper architectural band along upper lab alcove
    const rearArc = MeshBuilder.CreateTorus(
      'ws-lab-rear-arc',
      { diameter: 38, thickness: 0.14, tessellation: 48 },
      this.scene
    );
    rearArc.position.set(0, 6.2, 5.5);
    rearArc.rotation.x = Math.PI / 2;
    rearArc.material = copperTrimMat;
    rearArc.isPickable = false;
    rearArc.parent = this.studioRoot;
    this.disposableMeshes.push(rearArc);
  }

  private initSparks(): void {
    const sparkMat = new StandardMaterial('ws-spark-mat', this.scene);
    sparkMat.diffuseColor = new Color3(0.95, 0.76, 0.44);
    sparkMat.emissiveColor = new Color3(0.75, 0.48, 0.22);
    this.disposableMats.push(sparkMat);

    for (let i = 0; i < 32; i++) {
      const m = MeshBuilder.CreatePolyhedron(`ws-spark-${i}`, { type: 1, size: 0.075 }, this.scene);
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
    moteMat.diffuseColor = new Color3(0.85, 0.6, 0.4);
    moteMat.emissiveColor = new Color3(0.55, 0.34, 0.18);
    moteMat.alpha = 0.34;
    this.disposableMats.push(moteMat);

    for (let i = 0; i < 14; i++) {
      const m = MeshBuilder.CreateSphere(`ws-mote-${i}`, { diameter: 0.05, segments: 6 }, this.scene);
      const bx = ((i % 7) - 3) * 3.1;
      const by = 1.2 + (i % 5) * 1.1;
      const bz = 8.2 + (i % 4) * 2.1;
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
        speed: 0.36 + (i % 3) * 0.1,
      });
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

  private clearTubes(): void {
    this.activePour = null;
    this.pourStreamMesh.isVisible = false;
    this.splashRingMesh.isVisible = false;
    for (const rig of this.tubes) {
      this.shadowGen?.removeShadowCaster(rig.root.getChildMeshes()[0] ?? rig.hitMesh);
      rig.coasterRing.dispose();
      rig.coasterMat.dispose();
      rig.riserMesh?.dispose();
      rig.root.dispose(false, true);
    }
    this.tubes = [];
  }

  public buildPuzzleTubes(tubesState: readonly TubeState[], aspectRatio: number, snapCamera = true): void {
    this.clearTubes();
    this.selectedIdx = null;
    this.hoveredIdx = null;
    this.hintPair = null;
    this.invalidShake = null;
    this.celebratingTimer = 0;

    const count = tubesState.length;
    const isPortrait = aspectRatio < 0.92;
    const maxPerRow = isPortrait ? 5 : 7;
    const rows = count > maxPerRow ? 2 : 1;
    const topRowCount = rows === 2 ? Math.ceil(count / 2) : count;
    const bottomRowCount = rows === 2 ? count - topRowCount : 0;

    const maxCols = Math.max(topRowCount, bottomRowCount);
    const xSpacing = isPortrait ? (maxCols >= 6 ? 1.44 : 1.54) : 1.72;
    const zSpacing = 2.45;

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

    const xSpacing = isPortrait ? (cols >= 6 ? 1.44 : 1.54) : 1.72;
    const spanWidth = Math.max(4.4, (cols - 1) * xSpacing + 2.8);
    const rackHeight = computedRows === 2 ? 4.35 : 3.72;

    const fov = isPortrait ? 0.7 : 0.58;
    const halfTanY = Math.tan(fov * 0.5);
    const halfTanX = halfTanY * safeAspect;

    const vertOccupancy = isStartShowcase ? 0.48 : computedRows === 2 ? 0.54 : 0.51;
    const horizOccupancy = isPortrait ? 0.85 : 0.8;

    const distV = rackHeight / (2 * vertOccupancy * halfTanY);
    const distH = spanWidth / (2 * horizOccupancy * halfTanX);
    const dist = Math.max(11.6, distV, distH) + (isStartShowcase ? 0.8 : 0);

    const lookY = isStartShowcase ? 1.65 : computedRows === 2 ? 1.9 : 1.74;
    const camY = lookY + dist * (computedRows === 2 ? 0.23 : 0.19);

    this.targetFov = fov;
    this.targetCamPos.set(0, camY, -dist);
    this.targetCamLook.set(0, lookY, 0);

    if (snapImmediate) {
      this.camPos.copyFrom(this.targetCamPos);
      this.camLook.copyFrom(this.targetCamLook);
    }
  }

  private createTubeRig(index: number, homePos: Vector3): TubeVisualRig {
    const root = new TransformNode(`ws-tube-root-${index}`, this.scene);
    root.parent = this.rackRoot;
    root.position.copyFrom(homePos);

    const coasterMat = new PBRMaterial(`ws-coaster-mat-${index}`, this.scene);
    coasterMat.albedoColor = Color3.FromHexString('#6E3218').toLinearSpace();
    coasterMat.metallic = 0.82;
    coasterMat.roughness = 0.28;
    coasterMat.emissiveColor = new Color3(0.08, 0.032, 0.012);

    const coasterRing = MeshBuilder.CreateTorus(
      `ws-coaster-ring-${index}`,
      { diameter: 1.24, thickness: 0.065, tessellation: 32 },
      this.scene
    );
    coasterRing.parent = this.rackRoot;
    coasterRing.position.set(homePos.x, homePos.y - 0.03, homePos.z);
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
    tiltPivot.position.set(0, POUR_PIVOT_Y, 0);

    const meshAnchor = new TransformNode(`ws-tube-body-${index}`, this.scene);
    meshAnchor.parent = tiltPivot;
    meshAnchor.position.set(0, -POUR_PIVOT_Y, 0);

    // Sculpted borosilicate test-tube / flask lathe silhouette with rounded base & rolled lip
    const outerProfile = [
      new Vector3(0.001, 0.02, 0),
      new Vector3(0.26, 0.015, 0),
      new Vector3(0.44, 0.055, 0),
      new Vector3(0.54, 0.16, 0),
      new Vector3(OUTER_R, 0.32, 0),
      new Vector3(OUTER_R, 2.52, 0),
      new Vector3(0.54, 2.68, 0),
      new Vector3(0.47, 2.84, 0),
      new Vector3(0.41, 2.98, 0),
      new Vector3(0.39, 3.08, 0),
      new Vector3(0.39, 3.44, 0),
      new Vector3(0.445, 3.51, 0),
      new Vector3(0.455, 3.57, 0),
      new Vector3(0.41, 3.61, 0),
      new Vector3(0.35, 3.58, 0),
    ];
    const outerGlass = MeshBuilder.CreateLathe(
      `ws-glass-outer-${index}`,
      { shape: outerProfile, tessellation: 42, sideOrientation: Mesh.FRONTSIDE },
      this.scene
    );
    outerGlass.parent = meshAnchor;
    outerGlass.material = this.glassOuterMat;
    outerGlass.alphaIndex = 2;
    outerGlass.isPickable = false;
    this.shadowGen?.addShadowCaster(outerGlass);

    const innerProfile = [
      new Vector3(0.001, 0.24, 0),
      new Vector3(0.33, 0.25, 0),
      new Vector3(0.455, 0.3, 0),
      new Vector3(INNER_R, 0.39, 0),
      new Vector3(INNER_R, 2.5, 0),
      new Vector3(0.45, 2.7, 0),
      new Vector3(0.37, 2.9, 0),
      new Vector3(0.33, 3.08, 0),
      new Vector3(0.33, 3.48, 0),
    ];
    const innerGlass = MeshBuilder.CreateLathe(
      `ws-glass-inner-${index}`,
      { shape: innerProfile, tessellation: 32, sideOrientation: Mesh.DOUBLESIDE },
      this.scene
    );
    innerGlass.parent = meshAnchor;
    innerGlass.material = this.glassInnerMat;
    innerGlass.alphaIndex = 1;
    innerGlass.isPickable = false;

    const glassRim = MeshBuilder.CreateTorus(
      `ws-glass-rim-${index}`,
      { diameter: 0.82, thickness: 0.075, tessellation: 36 },
      this.scene
    );
    glassRim.parent = meshAnchor;
    glassRim.position.y = TUBE_RIM_Y;
    glassRim.material = this.glassCrystalRimMat;
    glassRim.alphaIndex = 3;
    glassRim.isPickable = false;

    // 4 Flush cylindrical liquid slots (only slot 0 rounds cleanly into glass bottom; upper boundaries stay flat -> zero plastic puck grooves!)
    const layers: Mesh[] = [];
    for (let slot = 0; slot < TUBE_CAPACITY; slot++) {
      const half = UNIT_H * 0.5;
      const isBottomSlot = slot === 0;
      const segProfile = isBottomSlot
        ? [
            new Vector3(0.001, -half - 0.015, 0),
            new Vector3(0.34, -half + 0.01, 0),
            new Vector3(LIQUID_R - 0.018, -half + 0.065, 0),
            new Vector3(LIQUID_R, -half + 0.13, 0),
            new Vector3(LIQUID_R, half + 0.002, 0),
            new Vector3(0.001, half + 0.002, 0),
          ]
        : [
            new Vector3(0.001, -half - 0.002, 0),
            new Vector3(LIQUID_R, -half - 0.002, 0),
            new Vector3(LIQUID_R, half + 0.002, 0),
            new Vector3(0.001, half + 0.002, 0),
          ];

      const layer = MeshBuilder.CreateLathe(
        `ws-liq-mesh-${index}-${slot}`,
        { shape: segProfile, tessellation: 32, sideOrientation: Mesh.FRONTSIDE },
        this.scene
      );
      layer.parent = meshAnchor;
      layer.position.y = LIQUID_BASE_Y + slot * UNIT_H + UNIT_H * 0.5;
      layer.isVisible = false;
      layer.isPickable = false;
      layers.push(layer);
    }

    const meniscus = MeshBuilder.CreateSphere(
      `ws-liq-meniscus-${index}`,
      { diameter: (LIQUID_R - 0.006) * 2, segments: 24, slice: 0.5 },
      this.scene
    );
    meniscus.parent = meshAnchor;
    meniscus.scaling.y = 0.14;
    meniscus.isVisible = false;
    meniscus.isPickable = false;

    const capMat = new PBRMaterial(`ws-cap-mat-${index}`, this.scene);
    capMat.albedoColor = Color3.FromHexString('#D4AF37').toLinearSpace();
    capMat.metallic = 0.9;
    capMat.roughness = 0.18;
    capMat.clearCoat.isEnabled = true;
    this.disposableMats.push(capMat);

    const capMesh = MeshBuilder.CreateCylinder(
      `ws-cap-${index}`,
      { height: 0.34, diameterTop: 0.56, diameterBottom: 0.7, tessellation: 24 },
      this.scene
    );
    capMesh.parent = meshAnchor;
    capMesh.position.y = TUBE_RIM_Y + 0.15;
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
      riserMesh,
      hitMesh,
      capMesh,
      layers,
      meniscus,
      currentLift: 0,
      settleTimer: 0,
      celebratePhase: 0,
    };
  }

  public getTubeCount(): number {
    return this.tubes.length;
  }

  public syncAllTubes(tubesState: readonly TubeState[]): void {
    for (let i = 0; i < this.tubes.length && i < tubesState.length; i++) {
      this.applyTubeLiquids(this.tubes[i], tubesState[i]);
    }
  }

  /**
   * Renders contiguous same-color runs as seamless merged liquid columns (avoiding per-unit puck seams)
   * while cleanly supporting partial fractional filling/draining and tilt-compensated meniscus angle.
   */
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
        mesh.material = this.liquidMats.get(col)!;
        mesh.isVisible = true;
        mesh.scaling.y = totalUnitsInRun;
        mesh.position.y = LIQUID_BASE_Y + baseSlot * UNIT_H + UNIT_H * totalUnitsInRun * 0.5;
        s = end;
      }

      const topSlot = count - 1;
      const topFrac =
        overrideTopFill && overrideTopFill.slot === topSlot
          ? Math.max(0.02, overrideTopFill.frac)
          : 1;
      rig.meniscus.material = this.liquidMats.get(colors[topSlot])!;
      rig.meniscus.position.y = LIQUID_BASE_Y + topSlot * UNIT_H + UNIT_H * topFrac;
      rig.meniscus.position.x = 0;
      rig.meniscus.rotation.z = -gravityTiltRad * 0.22;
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
    this.selectedIdx = selectedIdx;
    this.hoveredIdx = hoveredIdx;
    this.hintPair = hintPair;
  }

  public triggerInvalidShake(tubeIdx: number): void {
    this.invalidShake = { idx: tubeIdx, timer: 0.34 };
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
    this.activePour = {
      ...params,
      elapsed: 0,
      duration: 0.88 + params.amount * 0.08,
      side,
    };
  }

  private spawnSparksAt(pos: Vector3, colorHex: string, count = 12): void {
    const mat = this.sparks[0]?.mesh.material as StandardMaterial | undefined;
    if (mat) {
      const c = Color3.FromHexString(colorHex);
      mat.diffuseColor = c;
      mat.emissiveColor = c.scale(0.8);
    }

    for (let i = 0; i < count; i++) {
      const p = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.sparks.length;
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      p.mesh.position.set(pos.x + Math.cos(angle) * 0.3, pos.y + 3.5, pos.z + Math.sin(angle) * 0.3);
      p.mesh.scaling.setAll(1);
      p.mesh.isVisible = true;
      p.vx = Math.cos(angle) * (1.2 + Math.random() * 1.4);
      p.vy = 1.4 + Math.random() * 1.8;
      p.vz = Math.sin(angle) * (1.2 + Math.random() * 1.4);
      p.age = 0;
      p.maxAge = 0.48 + Math.random() * 0.2;
    }
  }

  public celebrateVictory(): void {
    this.celebratingTimer = 2.4;
    for (let i = 0; i < this.tubes.length; i++) {
      const rig = this.tubes[i];
      rig.celebratePhase = i * 0.35;
      if (rig.capMesh.isVisible) {
        this.spawnSparksAt(rig.homePos, '#D4AF37', 8);
      }
    }
  }

  public update(dt: number, elapsedSec: number, _aspectRatio: number, isStartShowcase: boolean): void {
    if (this.disposed) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    for (const mote of this.motes) {
      mote.mesh.position.y = mote.baseY + Math.sin(elapsedSec * mote.speed + mote.phase) * 0.28;
      mote.mesh.position.x = mote.baseX + Math.cos(elapsedSec * 0.32 + mote.phase) * 0.18;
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
      sp.mesh.rotation.y += safeDt * 4.5;
      sp.mesh.scaling.setAll(Math.max(0.05, 1 - sp.age / sp.maxAge));
    }

    if (this.invalidShake) {
      this.invalidShake.timer = Math.max(0, this.invalidShake.timer - safeDt);
      if (this.invalidShake.timer === 0) this.invalidShake = null;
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

      const srcRig = this.tubes[p.fromIdx];
      const destRig = this.tubes[p.toIdx];

      const tiltMax = p.side * 1.12;
      const pourSpotX = destRig.homePos.x + p.side * 0.96;
      const pourSpotY = destRig.homePos.y + 1.12;
      const pourSpotZ = destRig.homePos.z;

      if (frac < 0.24) {
        const k = easeInOutQuad(frac / 0.24);
        const arcLift = Math.sin(k * Math.PI) * 0.42;
        srcRig.root.position.set(
          srcRig.homePos.x + (pourSpotX - srcRig.homePos.x) * k,
          srcRig.homePos.y + srcRig.currentLift * (1 - k) + (pourSpotY - srcRig.homePos.y) * k + arcLift,
          srcRig.homePos.z + (pourSpotZ - srcRig.homePos.z) * k
        );
        const curTilt = tiltMax * k;
        srcRig.tiltPivot.rotation.z = curTilt;
        this.applyTubeLiquids(srcRig, p.srcOldTubes, undefined, curTilt);
        this.pourStreamMesh.isVisible = false;
        this.splashRingMesh.isVisible = false;
      } else if (frac < 0.78) {
        const pourFrac = easeInOutQuad((frac - 0.24) / 0.54);
        srcRig.root.position.set(pourSpotX, pourSpotY, pourSpotZ);
        const curTilt = tiltMax * (0.93 + 0.1 * pourFrac);
        srcRig.tiltPivot.rotation.z = curTilt;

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
          new Vector3(-p.side * 0.34, TUBE_RIM_Y - POUR_PIVOT_Y, 0),
          srcRig.tiltPivot.getWorldMatrix()
        );
        const destSurfaceY = destRig.homePos.y + LIQUID_BASE_Y + destFloat * UNIT_H;
        const streamTarget = new Vector3(destRig.homePos.x, destSurfaceY, destRig.homePos.z);

        const linearCol = this.liquidHexLinear.get(p.color) ?? new Color3(0.1, 0.5, 0.8);
        this.pourStreamMat.albedoColor = linearCol;
        this.pourStreamMat.emissiveColor = linearCol.scale(0.18);

        const streamEnvelope = Math.sin(Math.min(1, pourFrac) * Math.PI);
        const thickness = 0.028 + streamEnvelope * 0.044;
        const curvePath = this.computeStreamCurve(lipWorld, streamTarget, pourFrac);
        MeshBuilder.CreateTube(
          'ws-pour-stream',
          {
            path: curvePath,
            radius: thickness,
            tessellation: 14,
            updatable: true,
            instance: this.pourStreamMesh,
          },
          this.scene
        );
        this.pourStreamMesh.isVisible = true;

        this.splashRingMat.diffuseColor = linearCol;
        this.splashRingMat.emissiveColor = linearCol.scale(0.45);
        this.splashRingMesh.position.set(destRig.homePos.x, destSurfaceY + 0.015, destRig.homePos.z);
        const rippleScale = 0.4 + ((pourFrac * 3.2) % 1) * 0.56;
        this.splashRingMesh.scaling.set(rippleScale, 0.3, rippleScale);
        this.splashRingMesh.isVisible = true;
      } else {
        const k = easeInOutQuad((frac - 0.78) / 0.22);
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
        destRig.settleTimer = 0.55;
        this.applyTubeLiquids(srcRig, p.srcNewTubes);
        this.applyTubeLiquids(destRig, p.destNewTubes);
        this.pourStreamMesh.isVisible = false;
        this.splashRingMesh.isVisible = false;
        if (p.completedDest) {
          const col = LIQUID_COLORS.find((c) => c.id === p.color);
          this.spawnSparksAt(destRig.homePos, col?.hex ?? '#D4AF37', 12);
        }
        const cb = p.onComplete;
        this.activePour = null;
        cb();
      }
    }

    for (const rig of this.tubes) {
      if (rig.settleTimer > 0) {
        rig.settleTimer = Math.max(0, rig.settleTimer - safeDt);
      }

      if (rig.index !== pourHandledSrc) {
        const isSel = !isStartShowcase && this.selectedIdx === rig.index;
        const isHov = !isStartShowcase && !isSel && this.hoveredIdx === rig.index;
        const celebrateHop =
          this.celebratingTimer > 0 && rig.capMesh.isVisible
            ? Math.max(0, Math.sin(elapsedSec * 6.4 - rig.celebratePhase)) * 0.2
            : 0;
        const targetLift = isSel
          ? 0.58
          : isHov
            ? 0.12
            : isStartShowcase
              ? Math.sin(elapsedSec * 1.3 + rig.index * 0.7) * 0.1
              : celebrateHop;

        rig.currentLift += (targetLift - rig.currentLift) * Math.min(1, safeDt * 13);

        const shakeX =
          this.invalidShake && this.invalidShake.idx === rig.index
            ? Math.sin(this.invalidShake.timer * 44) * 0.1 * (this.invalidShake.timer / 0.34)
            : 0;
        rig.root.position.set(rig.homePos.x + shakeX, rig.homePos.y + rig.currentLift, rig.homePos.z);
        rig.tiltPivot.rotation.z += (0 - rig.tiltPivot.rotation.z) * Math.min(1, safeDt * 13);

        if (rig.meniscus.isVisible) {
          const settleAmp = rig.settleTimer > 0 ? (rig.settleTimer / 0.55) * 0.08 : 0;
          const wave = Math.sin(elapsedSec * (rig.settleTimer > 0 ? 12.5 : 2.1) + rig.index) * (0.012 + settleAmp);
          rig.meniscus.scaling.y = 0.14 + wave;
          rig.meniscus.rotation.z = wave * 0.4;
        }
      }

      if (rig.index !== pourHandledDest) {
        const isSel = this.selectedIdx === rig.index;
        const isHov = this.hoveredIdx === rig.index;
        const isHintFrom = this.hintPair?.from === rig.index;
        const isHintTo = this.hintPair?.to === rig.index;
        const isComplete = rig.capMesh.isVisible;

        if (isHintFrom) {
          const p = 0.65 + Math.sin(elapsedSec * 6) * 0.25;
          rig.coasterMat.albedoColor = Color3.FromHexString('#D97706').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.45 * p, 0.26 * p, 0.06 * p);
        } else if (isHintTo) {
          const p = 0.65 + Math.sin(elapsedSec * 6 + 1.4) * 0.25;
          rig.coasterMat.albedoColor = Color3.FromHexString('#008B62').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.05 * p, 0.42 * p, 0.28 * p);
        } else if (isSel) {
          rig.coasterMat.albedoColor = Color3.FromHexString('#C4774A').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.38, 0.18, 0.08);
        } else if (isComplete) {
          rig.coasterMat.albedoColor = Color3.FromHexString('#D4AF37').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.2, 0.15, 0.04);
        } else if (isHov) {
          rig.coasterMat.albedoColor = Color3.FromHexString('#A75A32').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.2, 0.1, 0.05);
        } else {
          rig.coasterMat.albedoColor = Color3.FromHexString('#6E3218').toLinearSpace();
          rig.coasterMat.emissiveColor = new Color3(0.08, 0.032, 0.012);
        }
      }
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
    this.postPipeline?.dispose();
    this.postPipeline = null;
    this.clearTubes();
    this.shadowGen?.dispose();
    this.shadowGen = null;
    this.disposableMeshes.forEach((m) => m.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTex.forEach((t) => t.dispose());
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
