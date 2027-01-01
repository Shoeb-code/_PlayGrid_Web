import {
  BaseTexture,
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  DynamicTexture,
  HDRCubeTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { MathLevelConfig, MathQuestion, MathWorldTheme } from '../types.js';
import { PORTAL_X } from '../engine/MathRunnerSimulation.js';

export const CHUNK_LEN = 36;
export const CHUNK_COUNT = 14;

export interface CoinItem {
  id: number;
  x: number;
  y: number;
  z: number;
  isCrystal: boolean;
  collected: boolean;
  mesh: Mesh;
}

export interface BarrierObstacle {
  z: number;
  lane: 0 | 1 | 2;
  hit: boolean;
  mesh: Mesh;
}

interface SceneryChunk {
  z: number;
  root: TransformNode;
  meshes: Mesh[];
}

interface AmbientMote {
  mesh: Mesh;
  offsetX: number;
  baseY: number;
  offsetZ: number;
  speed: number;
  phase: number;
}

interface BurstParticle {
  mesh: Mesh;
  vel: Vector3;
  life: number;
  maxLife: number;
  mat: StandardMaterial;
}

export interface LabelTransformInfo {
  name: string;
  rotY: number;
  scaleX: number;
  scaleY: number;
  uScale: number;
  vScale: number;
}

export class CourseManager {
  public readonly worldRoot: TransformNode;
  public readonly courseRoot: TransformNode;
  public readonly shadowGen: ShadowGenerator;

  public coins: CoinItem[] = [];
  public barriers: BarrierObstacle[] = [];

  private chunks: SceneryChunk[] = [];
  private skyDomeMesh: Mesh | null = null;
  private activeGateRoot: TransformNode | null = null;
  private portalMeshes: Mesh[] = [];
  private portalTextures: DynamicTexture[] = [];
  private portalMats: StandardMaterial[] = [];
  private portalRingMats: StandardMaterial[] = [];
  private portalRings: Mesh[] = [];
  private portalOuterRings: Mesh[] = [];
  private portalOrbs: Mesh[] = [];
  private activeAccentHex = '#A75A32';

  private bossCoreRoot: TransformNode | null = null;
  private bossRings: Mesh[] = [];
  private finishPortalMesh: Mesh | null = null;

  private animatedSpinners: Array<{ node: Mesh | TransformNode; rx: number; ry: number; rz: number }> = [];
  private floaters: Array<{ node: Mesh | TransformNode; baseY: number; amp: number; speed: number; phase: number }> = [];
  private ambientMotes: AmbientMote[] = [];
  private speedStreaks: Array<{ mesh: Mesh; x: number; y: number; z: number }> = [];
  private portalBackDiscs: Mesh[] = [];
  private activeLaneHighlight: 0 | 1 | 2 = 1;

  private hemiLight: HemisphericLight;
  private sunLight: DirectionalLight;
  private accentPointLight: PointLight;
  private disposableMeshes: Mesh[] = [];
  private disposableMats: Array<StandardMaterial | PBRMaterial> = [];
  private disposableTex: DynamicTexture[] = [];
  private disposableTextures: BaseTexture[] = [];
  private postPipeline: DefaultRenderingPipeline | null = null;
  private buildingFacadeMat: PBRMaterial | null = null;
  private particlePool: BurstParticle[] = [];

  constructor(private scene: Scene, shadowsEnabled = true) {
    this.worldRoot = new TransformNode('world-root', scene);
    this.courseRoot = new TransformNode('course-root', scene);
    this.courseRoot.parent = this.worldRoot;

    this.hemiLight = new HemisphericLight('mb-hemi', new Vector3(0.15, 1, 0.25), scene);
    this.hemiLight.intensity = 0.52;
    this.hemiLight.diffuse = new Color3(0.95, 0.88, 0.82);
    this.hemiLight.groundColor = new Color3(0.08, 0.05, 0.04);

    this.sunLight = new DirectionalLight('mb-sun', new Vector3(-0.35, -0.82, 0.45), scene);
    this.sunLight.position = new Vector3(18, 42, -16);
    this.sunLight.diffuse = new Color3(1.0, 0.96, 0.91);
    this.sunLight.intensity = 1.25;

    this.accentPointLight = new PointLight('mb-holo-glow', new Vector3(0, 6, 10), scene);
    this.accentPointLight.intensity = 1.05;
    this.accentPointLight.range = 42;

    this.shadowGen = new ShadowGenerator(shadowsEnabled ? 1024 : 512, this.sunLight);
    this.shadowGen.useBlurExponentialShadowMap = shadowsEnabled;
    this.shadowGen.blurKernel = 12;

    this.initParticlePool();
  }

  /**
   * Unified readable 3D label surface factory.
   * Always uses CreatePlane with rotation.y = 0, positive unit scaling, uScale = 1, vScale = 1,
   * and alpha transparency from the DynamicTexture so every text/number renders upright & unmirrored
   * when viewed from the gameplay camera (-Z looking +Z).
   */
  private createReadableTextPlane(
    name: string,
    parent: TransformNode,
    width: number,
    height: number,
    texWidth: number,
    texHeight: number
  ): { mesh: Mesh; tex: DynamicTexture; mat: StandardMaterial } {
    const tex = new DynamicTexture(`${name}-tex`, { width: texWidth, height: texHeight }, this.scene, true);
    tex.hasAlpha = true;
    tex.uScale = 1;
    tex.vScale = 1;

    const mat = new StandardMaterial(`${name}-mat`, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.disableLighting = true;
    mat.backFaceCulling = true;

    const mesh = MeshBuilder.CreatePlane(name, { width, height }, this.scene);
    mesh.parent = parent;
    mesh.rotation.set(0, 0, 0);
    mesh.scaling.set(1, 1, 1);
    mesh.material = mat;

    this.disposableTex.push(tex);
    this.disposableMats.push(mat);
    this.disposableMeshes.push(mesh);

    return { mesh, tex, mat };
  }

  public getTextPlanesDiagnostics(): LabelTransformInfo[] {
    const out: LabelTransformInfo[] = [];
    for (let i = 0; i < this.portalMeshes.length; i++) {
      const m = this.portalMeshes[i];
      const tex = this.portalTextures[i] ?? null;
      if (!m || !tex) continue;
      out.push({
        name: m.name,
        rotY: m.rotation.y,
        scaleX: m.scaling.x,
        scaleY: m.scaling.y,
        uScale: tex.uScale,
        vScale: tex.vScale,
      });
    }
    return out;
  }

  private initParticlePool(): void {
    for (let i = 0; i < 64; i++) {
      const mat = new StandardMaterial(`mb-part-mat-${i}`, this.scene);
      mat.emissiveColor = new Color3(0.15, 0.9, 1);
      mat.disableLighting = true;
      const mesh = MeshBuilder.CreatePolyhedron(`mb-part-${i}`, { type: 1, size: 0.2 }, this.scene);
      mesh.material = mat;
      mesh.isVisible = false;
      this.particlePool.push({
        mesh,
        vel: Vector3.Zero(),
        life: 0,
        maxLife: 0.7,
        mat,
      });
    }
  }

  public spawnBurst(pos: Vector3, color: Color3, count = 24): void {
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.life > 0) continue;
      p.mesh.position.copyFrom(pos);
      p.mesh.position.y += 1.2;
      p.vel.set(
        (Math.random() - 0.5) * 11.5,
        3.5 + Math.random() * 6.5,
        (Math.random() - 0.5) * 11.5
      );
      p.mat.emissiveColor.copyFrom(color);
      p.maxLife = 0.65 + Math.random() * 0.4;
      p.life = p.maxLife;
      p.mesh.isVisible = true;
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  public clearCourse(): void {
    this.chunks.forEach((ch) => ch.root.dispose());
    this.chunks = [];
    this.skyDomeMesh = null;
    this.coins = [];
    this.barriers = [];
    this.portalMeshes = [];
    this.portalTextures = [];
    this.portalMats = [];
    this.portalRingMats = [];
    this.portalRings = [];
    this.portalOuterRings = [];
    this.portalOrbs = [];
    this.portalBackDiscs = [];
    this.bossRings = [];
    this.animatedSpinners = [];
    this.floaters = [];
    this.ambientMotes = [];
    this.speedStreaks = [];

    if (this.activeGateRoot) {
      this.activeGateRoot.dispose();
      this.activeGateRoot = null;
    }
    if (this.bossCoreRoot) {
      this.bossCoreRoot.dispose();
      this.bossCoreRoot = null;
    }
    this.finishPortalMesh = null;

    this.disposableMeshes.forEach((m) => m.dispose());
    this.disposableMeshes = [];
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableMats = [];
    this.disposableTex.forEach((t) => t.dispose());
    this.disposableTex = [];
    this.disposableTextures.forEach((t) => {
      (this.scene as unknown as { _removePendingData?: (d: unknown) => void })._removePendingData?.(t);
      t.dispose();
    });
    this.disposableTextures = [];
    if (this.postPipeline) {
      this.postPipeline.dispose();
      this.postPipeline = null;
    }
    this.buildingFacadeMat = null;

    for (const p of this.particlePool) {
      p.life = 0;
      p.mesh.isVisible = false;
    }
  }

  private createTrackSurfaceTexture(accentHex: string, trackRgb: [number, number, number]): DynamicTexture {
    const tex = new DynamicTexture('mb-track-surface-tex', { width: 512, height: 512 }, this.scene, true);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    const r = Math.round(trackRgb[0] * 255);
    const g = Math.round(trackRgb[1] * 255);
    const b = Math.round(trackRgb[2] * 255);

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, 512, 512);

    // Longitudinal subtle tire-wear bands along the 3 running lanes
    for (const lx of [102, 256, 410]) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.fillRect(lx - 34, 0, 68, 512);
    }

    // Crisp dashed lane markings & subtle copper edge pinstripes
    ctx.fillStyle = 'rgba(174, 184, 194, 0.24)';
    for (let dy = 16; dy < 512; dy += 64) {
      ctx.fillRect(174, dy, 6, 36);
      ctx.fillRect(332, dy, 6, 36);
    }

    // Subtle aggregate grit variation for realistic asphalt depth
    for (let gIdx = 0; gIdx < 520; gIdx++) {
      const gx = (gIdx * 73) % 512;
      const gy = (gIdx * 139) % 512;
      ctx.fillStyle = gIdx % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(gx, gy, 3, 4);
    }

    // Brushed composite deck expansion joints
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < 512; y += 64) {
      ctx.fillRect(0, y, 512, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, y + 2, 512, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
    }

    // Metallic lane channel markings aligned to x = ±1.9m
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.42;
    for (const lx of [175, 337]) {
      for (let y = 12; y < 512; y += 64) {
        ctx.fillRect(lx - 3, y, 6, 34);
      }
    }

    // Crisp lane center chevrons
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.24;
    for (const cx of [90, 256, 422]) {
      for (let y = 64; y < 512; y += 128) {
        ctx.beginPath();
        ctx.moveTo(cx - 22, y + 16);
        ctx.lineTo(cx, y - 4);
        ctx.lineTo(cx + 22, y + 16);
        ctx.stroke();
      }
    }

    // Outer shoulder warning lines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.globalAlpha = 1;
    ctx.fillRect(14, 0, 4, 512);
    ctx.fillRect(494, 0, 4, 512);
    tex.update();
    tex.vScale = 3;
    this.disposableTex.push(tex);
    return tex;
  }

  private createSkyDome(world: MathWorldTheme): void {
    const tex = new DynamicTexture('mb-skydome-tex', { width: 64, height: 256 }, this.scene, false);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#050B16');
    grad.addColorStop(0.45, '#0B182C');
    grad.addColorStop(0.76, '#17253B');
    grad.addColorStop(1, '#09111E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
    void world;
    tex.update();
    this.disposableTex.push(tex);

    const mat = new StandardMaterial('mb-skydome-mat', this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    this.disposableMats.push(mat);

    const dome = MeshBuilder.CreateSphere('mb-skydome', { diameter: 420, segments: 16 }, this.scene);
    dome.material = mat;
    dome.isPickable = false;
    this.disposableMeshes.push(dome);
    this.skyDomeMesh = dome;
  }

  public buildWorld(world: MathWorldTheme, level: MathLevelConfig): { coins: CoinItem[]; barriers: BarrierObstacle[] } {
    this.clearCourse();
    this.activeAccentHex = world.accentHex;

    const hasGl = !this.scene.getEngine().name.toLowerCase().includes('null');
    if (hasGl && typeof window !== 'undefined') {
      if (!this.scene.environmentTexture) {
        const hdrTex = new HDRCubeTexture('/mathbot-rush/hdr/environment.hdr', this.scene, 128, false, true, false, true);
        this.scene.environmentTexture = hdrTex;
        this.scene.environmentIntensity = 0.95;
      }

      this.scene.imageProcessingConfiguration.toneMappingEnabled = true;
      this.scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
      this.scene.imageProcessingConfiguration.exposure = 1.02;
      this.scene.imageProcessingConfiguration.contrast = 1.12;

      const pipeline = new DefaultRenderingPipeline('mb-pbr-pipeline', true, this.scene, this.scene.cameras);
      pipeline.fxaaEnabled = true;
      pipeline.bloomEnabled = true;
      pipeline.bloomThreshold = 1.18;
      pipeline.bloomWeight = 0.08;
      pipeline.bloomKernel = 48;
      this.postPipeline = pipeline;
    }

    this.scene.clearColor = new Color4(0.035, 0.065, 0.12, 1);
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogColor = new Color3(0.045, 0.085, 0.145);
    this.scene.fogDensity = 0.0046;

    const accent = Color3.FromHexString(world.accentHex);
    const secondary = Color3.FromHexString(world.secondaryHex);
    this.accentPointLight.diffuse = accent;
    this.createSkyDome(world);

    const deckMat = new PBRMaterial('mb-deck-mat', this.scene);
    if (hasGl && typeof window !== 'undefined') {
      const diffTex = new Texture('/mathbot-rush/textures/asphalt/diff.jpg', this.scene);
      diffTex.uScale = 1.5;
      diffTex.vScale = 6;
      const norTex = new Texture('/mathbot-rush/textures/asphalt/nor.jpg', this.scene);
      norTex.uScale = 1.5;
      norTex.vScale = 6;
      const roughTex = new Texture('/mathbot-rush/textures/asphalt/rough.jpg', this.scene);
      roughTex.uScale = 1.5;
      roughTex.vScale = 6;
      this.disposableTextures.push(diffTex, norTex, roughTex);

      deckMat.albedoTexture = diffTex;
      deckMat.bumpTexture = norTex;
      deckMat.bumpTexture.level = 0.78;
      deckMat.metallicTexture = roughTex;
      deckMat.useRoughnessFromMetallicTextureGreen = true;
      deckMat.albedoColor = new Color3(0.032, 0.038, 0.052);
      deckMat.metallic = 0.25;
      deckMat.roughness = 0.42;
      deckMat.clearCoat.isEnabled = true;
      deckMat.clearCoat.intensity = 0.22;
      deckMat.clearCoat.roughness = 0.22;
    } else {
      const trackTex = this.createTrackSurfaceTexture(world.accentHex, world.trackColor);
      deckMat.albedoTexture = trackTex;
      deckMat.albedoColor = new Color3(0.95, 0.96, 1.0);
      deckMat.metallic = 0.34;
      deckMat.roughness = 0.38;
      deckMat.clearCoat.isEnabled = true;
      deckMat.clearCoat.intensity = 0.28;
      deckMat.clearCoat.roughness = 0.26;
    }
    this.disposableMats.push(deckMat);

    const trimMat = new PBRMaterial('mb-arch-mat', this.scene);
    trimMat.albedoColor = new Color3(
      Math.max(0.11, world.trackColor[0] * 0.72),
      Math.max(0.13, world.trackColor[1] * 0.75),
      Math.max(0.18, world.trackColor[2] * 0.88)
    );
    trimMat.metallic = 0.78;
    trimMat.roughness = 0.28;
    this.disposableMats.push(trimMat);

    // Architectural concrete/slate cladding for realistic non-glowing grounded structures
    const structureMat = new PBRMaterial('mb-struct-mat', this.scene);
    structureMat.albedoColor = new Color3(0.11, 0.13, 0.18);
    structureMat.metallic = 0.56;
    structureMat.roughness = 0.44;
    this.disposableMats.push(structureMat);

    this.buildingFacadeMat = this.createBuildingFacadeMaterial(world.accentHex);

    const railMat = new StandardMaterial('mb-rail-mat', this.scene);
    railMat.diffuseColor = new Color3(...world.railColor);
    railMat.emissiveColor = accent.scale(0.58);
    this.disposableMats.push(railMat);

    const secMat = new StandardMaterial('mb-sec-mat', this.scene);
    secMat.diffuseColor = secondary;
    secMat.emissiveColor = secondary.scale(0.45);
    this.disposableMats.push(secMat);

    const coinMat = new PBRMaterial('mb-coin-mat', this.scene);
    coinMat.albedoColor = new Color3(1, 0.84, 0.2);
    coinMat.emissiveColor = new Color3(0.45, 0.3, 0.02);
    coinMat.metallic = 0.94;
    const coinCol = Color3.FromHexString('#E6A23C').toLinearSpace();
    coinMat.albedoColor = coinCol;
    coinMat.emissiveColor = coinCol.scale(0.18);
    coinMat.metallic = 0.92;
    coinMat.roughness = 0.14;
    this.disposableMats.push(coinMat);

    const crystalCol = Color3.FromHexString('#29D5C5').toLinearSpace();
    const crystalMat = new PBRMaterial('mb-crystal-mat', this.scene);
    crystalMat.albedoColor = crystalCol;
    crystalMat.emissiveColor = crystalCol.scale(0.55);
    crystalMat.metallic = 0.3;
    crystalMat.roughness = 0.08;
    crystalMat.clearCoat.isEnabled = true;
    this.disposableMats.push(crystalMat);

    const barrierMat = new StandardMaterial('mb-barrier-mat', this.scene);
    const rubyCol = Color3.FromHexString('#D94848');
    barrierMat.diffuseColor = rubyCol;
    barrierMat.emissiveColor = rubyCol.scale(0.75);
    barrierMat.alpha = 0.88;
    this.disposableMats.push(barrierMat);

    // Build wide, open futuristic skyway chunks with expansive distant scenery (no claustrophobic corridors)
    let coinSeq = 0;
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const z = (i - 1) * CHUNK_LEN;
      const chunkRoot = new TransformNode(`mb-chunk-${i}`, this.scene);
      chunkRoot.parent = this.courseRoot;
      chunkRoot.position.set(0, 0, z);

      const meshes: Mesh[] = [];

      // Main 12m wide elevated skyway surface + underside structural keel & truss ribs
      const bridge = MeshBuilder.CreateBox(`mb-ck-br-${i}`, { width: 12.0, height: 0.65, depth: CHUNK_LEN + 0.3 }, this.scene);
      bridge.position.set(0, -0.325, 0);
      bridge.parent = chunkRoot;
      bridge.material = deckMat;
      bridge.receiveShadows = true;
      meshes.push(bridge);

      const keel = MeshBuilder.CreateBox(`mb-ck-keel-${i}`, { width: 6.8, height: 0.92, depth: CHUNK_LEN + 0.2 }, this.scene);
      keel.position.set(0, -1.06, 0);
      keel.parent = chunkRoot;
      keel.material = trimMat;
      meshes.push(keel);

      // Transverse under-deck bridge ribs for physical structural depth
      for (const rz of [-8, 8]) {
        const rib = MeshBuilder.CreateBox(`mb-ck-rib-${i}-${rz}`, { width: 12.4, height: 0.42, depth: 0.6 }, this.scene);
        rib.position.set(0, -0.82, rz);
        rib.parent = chunkRoot;
        rib.material = structureMat;
        meshes.push(rib);
      }

      // Low-profile metallic lane divider rails + embedded copper/amber LED lane studs (x = ±1.9m)
      for (const lx of [-1.9, 1.9]) {
        const laneRail = MeshBuilder.CreateBox(
          `mb-ck-lrail-${i}-${lx}`,
          { width: 0.1, height: 0.045, depth: CHUNK_LEN },
          this.scene
        );
        laneRail.position.set(lx, 0.022, 0);
        laneRail.parent = chunkRoot;
        laneRail.material = trimMat;
        laneRail.isPickable = false;
        meshes.push(laneRail);

        for (let sz = -15; sz <= 15; sz += 6) {
          const stud = MeshBuilder.CreateBox(
            `mb-ck-stud-${i}-${lx}-${sz}`,
            { width: 0.14, height: 0.055, depth: 0.44 },
            this.scene
          );
          stud.position.set(lx, 0.03, sz);
          stud.parent = chunkRoot;
          stud.material = Math.abs(sz) === 15 ? secMat : railMat;
          stud.isPickable = false;
          meshes.push(stud);
        }
      }

      // Transverse road expansion joints for surface depth
      for (const jz of [-12, 0, 12]) {
        const joint = MeshBuilder.CreateBox(
          `mb-ck-joint-${i}-${jz}`,
          { width: 11.4, height: 0.015, depth: 0.14 },
          this.scene
        );
        joint.position.set(0, 0.008, jz);
        joint.parent = chunkRoot;
        joint.material = trimMat;
        joint.isPickable = false;
        meshes.push(joint);
      }

      // Chamfered metallic road curbs + subtle recessed edge light strip
      for (const rx of [-6.08, 6.08]) {
        const curb = MeshBuilder.CreateBox(`mb-ck-curb-${i}-${rx}`, { width: 0.42, height: 0.22, depth: CHUNK_LEN + 0.2 }, this.scene);
        curb.position.set(rx, 0.08, 0);
        curb.parent = chunkRoot;
        curb.material = structureMat;
        curb.receiveShadows = true;
        meshes.push(curb);

        const edgeStrip = MeshBuilder.CreateBox(
          `mb-ck-edge-${i}-${rx}`,
          { width: 0.1, height: 0.05, depth: CHUNK_LEN },
          this.scene
        );
        edgeStrip.position.set(rx - Math.sign(rx) * 0.16, 0.2, 0);
        edgeStrip.parent = chunkRoot;
        edgeStrip.material = railMat;
        meshes.push(edgeStrip);

        // Elevated metallic guardrail beam + support posts
        const topRail = MeshBuilder.CreateBox(
          `mb-ck-guard-${i}-${rx}`,
          { width: 0.12, height: 0.12, depth: CHUNK_LEN },
          this.scene
        );
        topRail.position.set(rx, 0.72, 0);
        topRail.parent = chunkRoot;
        topRail.material = trimMat;
        meshes.push(topRail);

        for (const pz of [-12, 0, 12]) {
          const post = MeshBuilder.CreateBox(
            `mb-ck-gpost-${i}-${rx}-${pz}`,
            { width: 0.14, height: 0.56, depth: 0.18 },
            this.scene
          );
          post.position.set(rx, 0.42, pz);
          post.parent = chunkRoot;
          post.material = structureMat;
          meshes.push(post);
        }
      }

      this.populateChunkWorldProps(world, chunkRoot, i, meshes, structureMat, trimMat, railMat, secMat);
      meshes.forEach((m) => this.disposableMeshes.push(m));
      this.chunks.push({ z, root: chunkRoot, meshes });

      if (i >= 2 && i % 3 === 2) {
        const laneX = PORTAL_X[(i % 3) as 0 | 1 | 2];
        const spawnCrystal = i % 6 === 5;
        for (let c = 0; c < 3; c++) {
          coinSeq += 1;
          const cz = z - 3.2 + c * 3.2;
          const isCrystal = spawnCrystal && c === 2;
          const cMesh = isCrystal
            ? MeshBuilder.CreatePolyhedron(`mb-crys-${coinSeq}`, { type: 1, size: 0.32 }, this.scene)
            : MeshBuilder.CreateCylinder(`mb-coin-${coinSeq}`, { height: 0.08, diameter: 0.44, tessellation: 20 }, this.scene);
          if (!isCrystal) cMesh.rotation.x = Math.PI / 2;
          cMesh.position.set(laneX, 0.72, cz);
          cMesh.parent = this.courseRoot;
          cMesh.material = isCrystal ? crystalMat : coinMat;
          this.disposableMeshes.push(cMesh);
          this.coins.push({ id: coinSeq, x: laneX, y: 0.72, z: cz, isCrystal, collected: false, mesh: cMesh });
        }
      }

      if (level.hasBarriers && i >= 2 && i % 3 === 1) {
        const bLane = ((i + 1) % 3) as 0 | 1 | 2;
        const bx = PORTAL_X[bLane];
        const isOverhead = i % 6 === 4;
        const bMesh = MeshBuilder.CreateBox(
          `mb-bar-${i}`,
          isOverhead ? { width: 3.1, height: 0.65, depth: 0.45 } : { width: 2.75, height: 0.82, depth: 0.36 },
          this.scene
        );
        bMesh.position.set(bx, isOverhead ? 2.05 : 0.44, z + 6);
        bMesh.parent = this.courseRoot;
        bMesh.material = barrierMat;
        this.disposableMeshes.push(bMesh);
        this.barriers.push({ z: z + 6, lane: bLane, hit: false, mesh: bMesh });
      }
    }

    // Pooled ambient floating energy motes along the skyway vista
    for (let m = 0; m < 28; m++) {
      const mote = MeshBuilder.CreateSphere(`mb-mote-${m}`, { diameter: 0.22, segments: 6 }, this.scene);
      const side = m % 2 === 0 ? -1 : 1;
      const offsetX = side * (9 + (m % 7) * 3.2);
      const baseY = 2.5 + (m % 6) * 2.2;
      const offsetZ = m * 8.5;
      mote.position.set(offsetX, baseY, offsetZ);
      mote.parent = this.courseRoot;
      mote.material = m % 3 === 0 ? secMat : railMat;
      this.disposableMeshes.push(mote);
      this.ambientMotes.push({ mesh: mote, offsetX, baseY, offsetZ, speed: 1.2 + (m % 4) * 0.35, phase: m * 0.7 });
    }

    // Pooled high-speed side streaks for strong forward velocity sensation
    for (let s = 0; s < 18; s++) {
      const streak = MeshBuilder.CreateBox(`mb-streak-${s}`, { width: 0.06, height: 0.06, depth: 3.2 }, this.scene);
      const side = s % 2 === 0 ? -1 : 1;
      const sx = side * (7.2 + (s % 5) * 1.6);
      const sy = 0.7 + (s % 6) * 1.1;
      const sz = s * 11;
      streak.position.set(sx, sy, sz);
      streak.parent = this.courseRoot;
      streak.material = s % 3 === 0 ? secMat : railMat;
      streak.isPickable = false;
      this.disposableMeshes.push(streak);
      this.speedStreaks.push({ mesh: streak, x: sx, y: sy, z: sz });
    }

    this.buildHorizonLandmarks(world, accent, secondary, trimMat);
    this.buildReusableChallengeGate(accent, secondary, trimMat);
    if (level.bossQuestions > 0) {
      this.createBossDrone(accent, secondary);
    }

    const portalMat = new StandardMaterial('mb-finish-mat', this.scene);
    portalMat.diffuseColor = new Color3(0.15, 0.96, 0.65);
    portalMat.emissiveColor = new Color3(0.08, 0.82, 0.48);
    this.disposableMats.push(portalMat);

    const finishTorus = MeshBuilder.CreateTorus(
      'mb-finish-portal',
      { diameter: 10.6, thickness: 0.7, tessellation: 36 },
      this.scene
    );
    finishTorus.rotation.x = Math.PI / 2;
    finishTorus.position.set(0, 4.8, 9999);
    finishTorus.parent = this.courseRoot;
    finishTorus.material = portalMat;
    finishTorus.isVisible = false;
    this.disposableMeshes.push(finishTorus);
    this.finishPortalMesh = finishTorus;

    return { coins: this.coins, barriers: this.barriers };
  }

  private populateChunkWorldProps(
    world: MathWorldTheme,
    parent: TransformNode,
    index: number,
    meshes: Mesh[],
    structMat: PBRMaterial,
    baseMat: PBRMaterial,
    glowMat: StandardMaterial,
    secMat: StandardMaterial
  ): void {
    // 1. Under-deck industrial steel support piers & cross-trusses
    for (const side of [-1, 1]) {
      const pier = MeshBuilder.CreateBox(
        `mb-bridge-pier-${index}-${side}`,
        { width: 1.8, height: 18, depth: 2.2 },
        this.scene
      );
      pier.position.set(side * 5.2, -9.8, 0);
      pier.parent = parent;
      pier.material = structMat;
      pier.isPickable = false;
      meshes.push(pier);
    }
    const underTruss = MeshBuilder.CreateBox(
      `mb-bridge-truss-${index}`,
      { width: 13.4, height: 0.9, depth: 1.6 },
      this.scene
    );
    underTruss.position.set(0, -1.1, 0);
    underTruss.parent = parent;
    underTruss.material = baseMat;
    underTruss.isPickable = false;
    meshes.push(underTruss);

    // 2. Suspension Skybridge Pylons & Angled Steel Cables every 2 chunks
    if (index % 2 === 0) {
      for (const side of [-1, 1]) {
        const pylon = MeshBuilder.CreateBox(
          `mb-pylon-tower-${index}-${side}`,
          { width: 1.25, height: 28, depth: 1.65 },
          this.scene
        );
        pylon.position.set(side * 10.2, 6.5, 0);
        pylon.rotation.z = side * 0.12;
        pylon.parent = parent;
        pylon.material = baseMat;
        pylon.isPickable = false;
        meshes.push(pylon);

        const pylonCap = MeshBuilder.CreateBox(
          `mb-pylon-cap-${index}-${side}`,
          { width: 1.45, height: 0.7, depth: 1.85 },
          this.scene
        );
        pylonCap.position.set(side * 8.6, 20.4, 0);
        pylonCap.parent = parent;
        pylonCap.material = glowMat;
        pylonCap.isPickable = false;
        meshes.push(pylonCap);

        // Angled steel suspension cables fanning from pylon top to bridge deck edge
        for (const zOff of [-12, -5.5, 5.5, 12]) {
          const anchorTop = new Vector3(side * 8.7, 19.8, 0);
          const anchorDeck = new Vector3(side * 6.35, 0.25, zOff);
          const diff = anchorDeck.subtract(anchorTop);
          const len = diff.length();
          const cable = MeshBuilder.CreateCylinder(
            `mb-cable-${index}-${side}-${zOff}`,
            { height: len, diameter: 0.1, tessellation: 6 },
            this.scene
          );
          cable.position.copyFrom(anchorTop.add(diff.scale(0.5)));
          cable.lookAt(anchorDeck);
          cable.rotate(Vector3.Right(), Math.PI / 2);
          cable.parent = parent;
          cable.material = structMat;
          cable.isPickable = false;
          meshes.push(cable);
        }
      }

      // Upper suspension arch cross-beam
      const archBeam = MeshBuilder.CreateBox(
        `mb-arch-beam-${index}`,
        { width: 18.2, height: 1.05, depth: 1.4 },
        this.scene
      );
      archBeam.position.set(0, 19.8, 0);
      archBeam.parent = parent;
      archBeam.material = baseMat;
      archBeam.isPickable = false;
      meshes.push(archBeam);
    }

    // 3. Roadside futuristic copper-lit streetlamps
    for (const side of [-1, 1]) {
      const pole = MeshBuilder.CreateCylinder(
        `mb-lamp-pole-${index}-${side}`,
        { height: 4.8, diameterTop: 0.14, diameterBottom: 0.22, tessellation: 8 },
        this.scene
      );
      pole.position.set(side * 6.45, 2.4, 0);
      pole.parent = parent;
      pole.material = baseMat;
      pole.isPickable = false;
      meshes.push(pole);

      const arm = MeshBuilder.CreateBox(
        `mb-lamp-arm-${index}-${side}`,
        { width: 1.25, height: 0.14, depth: 0.18 },
        this.scene
      );
      arm.position.set(side * 5.9, 4.75, 0);
      arm.rotation.z = side * -0.18;
      arm.parent = parent;
      arm.material = structMat;
      arm.isPickable = false;
      meshes.push(arm);

      const emitter = MeshBuilder.CreateBox(
        `mb-lamp-glow-${index}-${side}`,
        { width: 0.62, height: 0.1, depth: 0.24 },
        this.scene
      );
      emitter.position.set(side * 5.45, 4.82, 0);
      emitter.parent = parent;
      emitter.material = index % 2 === 0 ? glowMat : secMat;
      emitter.isPickable = false;
      meshes.push(emitter);
    }

    // 4. Detailed multi-part futuristic architectural skyscrapers & industrial complexes (4 archetypes)
    const facadeMat = this.buildingFacadeMat ?? structMat;
    for (const side of [-1, 1]) {
      const archetype = (index + (side > 0 ? 2 : 0)) % 4;
      const dist = 33 + ((index * 7 + (side > 0 ? 11 : 5)) % 22);
      const height = 34 + ((index * 9 + (side > 0 ? 13 : 4)) % 36);
      const width = 9.5 + ((index * 3 + (side > 0 ? 2 : 5)) % 6);
      const baseFloorY = -28;
      const bx = side * dist;

      // Grounded podium base
      const podium = MeshBuilder.CreateBox(
        `mb-city-podium-${index}-${side}`,
        { width: width + 3.2, height: 10, depth: width + 2.8 },
        this.scene
      );
      podium.position.set(bx, baseFloorY + 5, 0);
      podium.parent = parent;
      podium.material = baseMat;
      podium.isPickable = false;
      meshes.push(podium);

      if (archetype === 0) {
        // Archetype 0: Stepped Glass & Exoskeleton Skyscraper with Spire
        const lowerShaft = MeshBuilder.CreateBox(
          `mb-city-shaft1-${index}-${side}`,
          { width, height: height * 0.62, depth: width * 0.9 },
          this.scene
        );
        lowerShaft.position.set(bx, baseFloorY + 10 + height * 0.31, 0);
        lowerShaft.parent = parent;
        lowerShaft.material = facadeMat;
        lowerShaft.isPickable = false;
        meshes.push(lowerShaft);

        const upperShaft = MeshBuilder.CreateBox(
          `mb-city-shaft2-${index}-${side}`,
          { width: width * 0.72, height: height * 0.42, depth: width * 0.68 },
          this.scene
        );
        upperShaft.position.set(bx - side * 0.8, baseFloorY + 10 + height * 0.78, 0);
        upperShaft.parent = parent;
        upperShaft.material = facadeMat;
        upperShaft.isPickable = false;
        meshes.push(upperShaft);

        // 4 External vertical titanium exoskeleton ribs
        for (const cx of [-1, 1]) {
          for (const cz of [-1, 1]) {
            const rib = MeshBuilder.CreateBox(
              `mb-city-rib-${index}-${side}-${cx}-${cz}`,
              { width: 0.75, height: height * 0.68, depth: 0.75 },
              this.scene
            );
            rib.position.set(bx + cx * (width * 0.52), baseFloorY + 10 + height * 0.34, cz * (width * 0.46));
            rib.parent = parent;
            rib.material = baseMat;
            rib.isPickable = false;
            meshes.push(rib);
          }
        }

        // 3D protruding horizontal floor-slab spandrels for real architectural depth
        const spandrelTemplate = MeshBuilder.CreateBox(
          `mb-city-spandrel-tpl-${index}-${side}`,
          { width: width + 0.7, height: 0.55, depth: width * 0.9 + 0.7 },
          this.scene
        );
        spandrelTemplate.position.set(bx, baseFloorY + 14, 0);
        spandrelTemplate.parent = parent;
        spandrelTemplate.material = baseMat;
        spandrelTemplate.isPickable = false;
        meshes.push(spandrelTemplate);
        for (let fy = 22; fy < height * 0.62; fy += 8) {
          const sp = spandrelTemplate.createInstance(`mb-city-sp-${index}-${side}-${fy}`);
          sp.position.set(bx, baseFloorY + 10 + fy, 0);
          sp.parent = parent;
          sp.isPickable = false;
        }

        // Rooftop communications spire & beacon
        const spire = MeshBuilder.CreateCylinder(
          `mb-city-spire-${index}-${side}`,
          { height: 11, diameterTop: 0.12, diameterBottom: 0.65, tessellation: 8 },
          this.scene
        );
        spire.position.set(bx - side * 0.8, baseFloorY + 10 + height + 4.5, 0);
        spire.parent = parent;
        spire.material = baseMat;
        spire.isPickable = false;
        meshes.push(spire);

        const beacon = MeshBuilder.CreateBox(
          `mb-city-beacon-${index}-${side}`,
          { width: 0.5, height: 0.5, depth: 0.5 },
          this.scene
        );
        beacon.position.set(bx - side * 0.8, baseFloorY + 10 + height + 10, 0);
        beacon.parent = parent;
        beacon.material = glowMat;
        beacon.isPickable = false;
        meshes.push(beacon);
      } else if (archetype === 1) {
        // Archetype 1: Cantilevered Brutalist Titanium Corporate Tower + HVAC Pods
        const core = MeshBuilder.CreateBox(
          `mb-city-core-${index}-${side}`,
          { width: width * 0.76, height, depth: width * 0.78 },
          this.scene
        );
        core.position.set(bx, baseFloorY + 10 + height * 0.5, 0);
        core.parent = parent;
        core.material = facadeMat;
        core.isPickable = false;
        meshes.push(core);

        // Cantilevered sky-lobby overhang
        const overhang = MeshBuilder.CreateBox(
          `mb-city-cant-${index}-${side}`,
          { width: width * 1.18, height: 5.5, depth: width * 0.96 },
          this.scene
        );
        overhang.position.set(bx - side * 1.2, baseFloorY + 10 + height * 0.68, 0);
        overhang.parent = parent;
        overhang.material = baseMat;
        overhang.isPickable = false;
        meshes.push(overhang);

        // Rooftop HVAC mechanical pods
        for (const px of [-1.8, 1.8]) {
          const hvac = MeshBuilder.CreateBox(
            `mb-city-hvac-${index}-${side}-${px}`,
            { width: 2.6, height: 2.4, depth: 3.2 },
            this.scene
          );
          hvac.position.set(bx + px, baseFloorY + 10 + height + 1.2, 0);
          hvac.parent = parent;
          hvac.material = structMat;
          hvac.isPickable = false;
          meshes.push(hvac);
        }
      } else if (archetype === 2) {
        // Archetype 2: Industrial Cylindrical Reactor / Refinery Stack with Pipes
        const reactor = MeshBuilder.CreateCylinder(
          `mb-city-react-${index}-${side}`,
          { height: height * 0.85, diameterTop: width * 0.7, diameterBottom: width * 0.96, tessellation: 14 },
          this.scene
        );
        reactor.position.set(bx, baseFloorY + 10 + height * 0.425, 0);
        reactor.parent = parent;
        reactor.material = structMat;
        reactor.isPickable = false;
        meshes.push(reactor);

        const collar = MeshBuilder.CreateCylinder(
          `mb-city-collar-${index}-${side}`,
          { height: 2.2, diameter: width * 0.86, tessellation: 14 },
          this.scene
        );
        collar.position.set(bx, baseFloorY + 10 + height * 0.64, 0);
        collar.parent = parent;
        collar.material = glowMat;
        collar.isPickable = false;
        meshes.push(collar);

        // External vertical exhaust pipes
        for (const pz of [-2.4, 2.4]) {
          const pipe = MeshBuilder.CreateCylinder(
            `mb-city-pipe-${index}-${side}-${pz}`,
            { height: height * 0.92, diameter: 1.15, tessellation: 10 },
            this.scene
          );
          pipe.position.set(bx - side * (width * 0.46), baseFloorY + 10 + height * 0.46, pz);
          pipe.parent = parent;
          pipe.material = baseMat;
          pipe.isPickable = false;
          meshes.push(pipe);
        }
      } else {
        // Archetype 3: Twin-Spire Comms & Observation Complex with Skybridge
        for (const tz of [-3.2, 3.2]) {
          const twin = MeshBuilder.CreateBox(
            `mb-city-twin-${index}-${side}-${tz}`,
            { width: width * 0.56, height: height * (tz > 0 ? 1.0 : 0.84), depth: 4.2 },
            this.scene
          );
          twin.position.set(bx, baseFloorY + 10 + (height * (tz > 0 ? 1.0 : 0.84)) * 0.5, tz);
          twin.parent = parent;
          twin.material = facadeMat;
          twin.isPickable = false;
          meshes.push(twin);
        }

        const skybridge = MeshBuilder.CreateBox(
          `mb-city-bridge-${index}-${side}`,
          { width: width * 0.42, height: 2.8, depth: 9.6 },
          this.scene
        );
        skybridge.position.set(bx, baseFloorY + 10 + height * 0.62, 0);
        skybridge.parent = parent;
        skybridge.material = baseMat;
        skybridge.isPickable = false;
        meshes.push(skybridge);

        const antenna = MeshBuilder.CreateCylinder(
          `mb-city-ant-${index}-${side}`,
          { height: 9.5, diameterTop: 0.1, diameterBottom: 0.4, tessellation: 8 },
          this.scene
        );
        antenna.position.set(bx, baseFloorY + 10 + height + 4.75, 3.2);
        antenna.parent = parent;
        antenna.material = secMat;
        antenna.isPickable = false;
        meshes.push(antenna);
      }
    }
    void world;
  }

  private createBuildingFacadeMaterial(accentHex: string): PBRMaterial {
    const tex = new DynamicTexture('mb-building-facade-tex', { width: 512, height: 512 }, this.scene, true);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

    // Dark titanium/graphite architectural cladding base
    ctx.fillStyle = '#151B26';
    ctx.fillRect(0, 0, 512, 512);

    // Structural panel grid mullions
    ctx.strokeStyle = '#0D1118';
    ctx.lineWidth = 4;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Individual illuminated windows (warm copper, amber, cool ice-blue, and dark unlit glass)
    const cols = 16;
    const rows = 16;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hash = (r * 37 + c * 17 + r * c * 7) % 19;
        if (hash < 8) {
          ctx.fillStyle = '#1C2636'; // unlit reflective glass
        } else if (hash < 13) {
          ctx.fillStyle = accentHex; // warm copper office light
        } else if (hash < 16) {
          ctx.fillStyle = '#E6A86E'; // warm amber interior
        } else {
          ctx.fillStyle = '#6FB4E8'; // cool tech bay
        }
        ctx.fillRect(c * cw + 5, r * rh + 6, cw - 10, rh - 12);
      }
    }
    tex.update();
    tex.uScale = 1.5;
    tex.vScale = 4;
    this.disposableTex.push(tex);

    const mat = new PBRMaterial('mb-building-facade-mat', this.scene);
    mat.albedoTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.55, 0.55, 0.62);
    mat.metallic = 0.72;
    mat.roughness = 0.24;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.45;
    mat.clearCoat.roughness = 0.12;
    this.disposableMats.push(mat);
    return mat;
  }

  private buildHorizonLandmarks(world: MathWorldTheme, accent: Color3, secondary: Color3, baseMat: PBRMaterial): void {
    const skylineMat = new StandardMaterial('mb-skyline-glow-mat', this.scene);
    skylineMat.diffuseColor = secondary;
    skylineMat.emissiveColor = secondary.scale(0.55);
    this.disposableMats.push(skylineMat);

    // Distant megastructure horizon towers at +Z
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const h = 42 + Math.abs(i) * 14;
      const mega = MeshBuilder.CreateBox(`mb-horizon-mega-${i}`, { width: 16, height: h, depth: 16 }, this.scene);
      mega.position.set(i * 34, -18 + h * 0.5, 220 + Math.abs(i) * 18);
      mega.parent = this.courseRoot;
      mega.material = baseMat;
      mega.isPickable = false;
      this.disposableMeshes.push(mega);

      const beacon = MeshBuilder.CreateBox(`mb-horizon-beacon-${i}`, { width: 16.4, height: 0.8, depth: 16.4 }, this.scene);
      beacon.position.set(i * 34, -18 + h - 2, 220 + Math.abs(i) * 18);
      beacon.parent = this.courseRoot;
      beacon.material = skylineMat;
      beacon.isPickable = false;
      this.disposableMeshes.push(beacon);
    }

    if (world.propStyle === 'station' || world.propStyle === 'dimension') {
      const planet = MeshBuilder.CreateSphere('mb-planet', { diameter: 26, segments: 20 }, this.scene);
      planet.position.set(-46, 34, 210);
      planet.parent = this.courseRoot;
      planet.material = baseMat;
      this.disposableMeshes.push(planet);

      const pRing = MeshBuilder.CreateTorus('mb-planet-ring', { diameter: 42, thickness: 1.4, tessellation: 36 }, this.scene);
      pRing.position.copyFrom(planet.position);
      pRing.rotation.set(1.2, 0.35, 0.2);
      pRing.parent = this.courseRoot;
      pRing.material = skylineMat;
      this.disposableMeshes.push(pRing);
    }
    void accent;
  }

  private buildReusableChallengeGate(accent: Color3, secondary: Color3, alloyMat: PBRMaterial): void {
    const root = new TransformNode('mb-active-gate', this.scene);
    root.parent = this.courseRoot;
    root.setEnabled(false);
    this.activeGateRoot = root;

    // Note: Mathematical question lives strictly in the static top-center HTML HUD overlay (never attached to moving 3D world).
    // Build 3 futuristic metallic circular energy portals aligned with lanes 0, 1, 2.
    const darkChassisMat = new PBRMaterial('mb-portal-chassis-mat', this.scene);
    darkChassisMat.albedoColor = new Color3(0.08, 0.1, 0.15);
    darkChassisMat.metallic = 0.85;
    darkChassisMat.roughness = 0.32;
    this.disposableMats.push(darkChassisMat);

    const mirrorDiscMat = new PBRMaterial('mb-portal-mirror-mat', this.scene);
    mirrorDiscMat.albedoColor = new Color3(0.03, 0.06, 0.14);
    mirrorDiscMat.metallic = 0.92;
    mirrorDiscMat.roughness = 0.1;
    mirrorDiscMat.clearCoat.isEnabled = true;
    mirrorDiscMat.clearCoat.intensity = 0.9;
    mirrorDiscMat.alpha = 0.88;
    this.disposableMats.push(mirrorDiscMat);

    // Overhead structural gantry beam linking the 3 heavy portal machines into a unified gateway
    const overheadBeam = MeshBuilder.CreateBox('mb-gate-overhead', { width: 10.6, height: 0.32, depth: 0.72 }, this.scene);
    overheadBeam.parent = root;
    overheadBeam.position.set(0, 4.38, 0);
    overheadBeam.material = darkChassisMat;
    this.disposableMeshes.push(overheadBeam);

    for (let lane = 0; lane < 3; lane++) {
      const lx = PORTAL_X[lane];

      // Heavy anchored mechanical plinth bolted to the track deck
      const ped = MeshBuilder.CreateBox(
        `mb-gped-${lane}`,
        { width: 3.35, height: 0.36, depth: 1.45 },
        this.scene
      );
      ped.parent = root;
      ped.position.set(lx, 0.18, 0);
      ped.material = darkChassisMat;
      ped.receiveShadows = true;
      this.disposableMeshes.push(ped);

      const trimStep = MeshBuilder.CreateBox(
        `mb-gstep-${lane}`,
        { width: 2.95, height: 0.14, depth: 1.15 },
        this.scene
      );
      trimStep.parent = root;
      trimStep.position.set(lx, 0.42, 0);
      trimStep.material = alloyMat;
      this.disposableMeshes.push(trimStep);

      // Angled hydraulic buttress legs & upper gantry clamps
      for (const side of [-1, 1]) {
        const post = MeshBuilder.CreateBox(`mb-gpost-${lane}-${side}`, { width: 0.24, height: 2.15, depth: 0.46 }, this.scene);
        post.parent = root;
        post.position.set(lx + side * 1.66, 1.28, 0);
        post.rotation.z = side * 0.14;
        post.material = darkChassisMat;
        this.disposableMeshes.push(post);

        const clamp = MeshBuilder.CreateBox(`mb-gclamp-${lane}-${side}`, { width: 0.32, height: 0.44, depth: 0.56 }, this.scene);
        clamp.parent = root;
        clamp.position.set(lx + side * 1.54, 2.25, 0);
        clamp.material = alloyMat;
        this.disposableMeshes.push(clamp);
      }

      const topMount = MeshBuilder.CreateBox(`mb-gtop-${lane}`, { width: 0.9, height: 0.42, depth: 0.78 }, this.scene);
      topMount.parent = root;
      topMount.position.set(lx, 4.18, 0);
      topMount.material = alloyMat;
      this.disposableMeshes.push(topMount);

      // Architectural 3D Energy Gate Frame (chamfered metallic columns + overhead lintel)
      const gateFrame = MeshBuilder.CreateBox(
        `mb-gouter-${lane}`,
        { width: 3.18, height: 0.38, depth: 0.72 },
        this.scene
      );
      gateFrame.parent = root;
      gateFrame.position.set(lx, 4.18, 0);
      gateFrame.material = alloyMat;
      this.portalOuterRings.push(gateFrame);
      this.disposableMeshes.push(gateFrame);

      for (const side of [-1, 1]) {
        const col = MeshBuilder.CreateBox(
          `mb-gcol-${lane}-${side}`,
          { width: 0.36, height: 3.9, depth: 0.62 },
          this.scene
        );
        col.parent = root;
        col.position.set(lx + side * 1.46, 2.25, 0);
        col.material = darkChassisMat;
        this.disposableMeshes.push(col);

        const bevel = MeshBuilder.CreateBox(
          `mb-gbev-${lane}-${side}`,
          { width: 0.16, height: 3.6, depth: 0.74 },
          this.scene
        );
        bevel.parent = root;
        bevel.position.set(lx + side * 1.32, 2.25, 0);
        bevel.material = alloyMat;
        this.disposableMeshes.push(bevel);
      }

      // Glowing Inner Energy Frame & Translucent Energy Curtain
      const rMat = new StandardMaterial(`mb-grmat-${lane}`, this.scene);
      rMat.diffuseColor = secondary;
      rMat.emissiveColor = accent.scale(0.92);
      this.portalRingMats.push(rMat);
      this.disposableMats.push(rMat);

      const innerFrame = MeshBuilder.CreateBox(
        `mb-gring-${lane}`,
        { width: 2.66, height: 0.16, depth: 0.24 },
        this.scene
      );
      innerFrame.parent = root;
      innerFrame.position.set(lx, 3.92, -0.05);
      innerFrame.material = rMat;
      this.portalRings.push(innerFrame);
      this.disposableMeshes.push(innerFrame);

      for (const side of [-1, 1]) {
        const sideStrip = MeshBuilder.CreateBox(
          `mb-gstrip-${lane}-${side}`,
          { width: 0.12, height: 3.45, depth: 0.22 },
          this.scene
        );
        sideStrip.parent = root;
        sideStrip.position.set(lx + side * 1.24, 2.22, -0.05);
        sideStrip.material = rMat;
        this.disposableMeshes.push(sideStrip);
      }

      // Translucent architectural energy curtain inside the gate
      const backCurtain = MeshBuilder.CreatePlane(
        `mb-pback-${lane}`,
        { width: 2.48, height: 3.48 },
        this.scene
      );
      backCurtain.parent = root;
      backCurtain.position.set(lx, 2.22, 0.08);
      backCurtain.material = mirrorDiscMat;
      backCurtain.isPickable = false;
      this.portalBackDiscs.push(backCurtain);
      this.disposableMeshes.push(backCurtain);

      // 2 corner energy emitter nodes
      for (const side of [-1, 1]) {
        const orb = MeshBuilder.CreateBox(`mb-porb-${lane}-${side}`, { width: 0.22, height: 0.22, depth: 0.26 }, this.scene);
        orb.parent = root;
        orb.position.set(lx + side * 1.38, 4.02, -0.2);
        orb.rotation.z = Math.PI / 4;
        orb.material = rMat;
        this.portalOrbs.push(orb);
        this.disposableMeshes.push(orb);
      }

      // Crisp Upright Answer Number Plane (CreatePlane, rotY = 0, unmirrored!)
      const pPlane = this.createReadableTextPlane(`mb-portal-label-${lane}`, root, 2.75, 2.75, 320, 320);
      pPlane.mesh.position.set(lx, 2.28, -0.04);
      pPlane.mesh.isPickable = true;
      pPlane.mesh.metadata = { portalLane: lane as 0 | 1 | 2 };
      this.portalMeshes.push(pPlane.mesh);
      this.portalTextures.push(pPlane.tex);
      this.portalMats.push(pPlane.mat);
    }
  }

  private createBossDrone(accent: Color3, secondary: Color3): void {
    const root = new TransformNode('mb-boss-drone', this.scene);
    root.parent = this.courseRoot;
    root.setEnabled(false);
    this.bossCoreRoot = root;

    const bossMat = new StandardMaterial('mb-boss-mat', this.scene);
    bossMat.diffuseColor = new Color3(0.96, 0.24, 0.48);
    bossMat.emissiveColor = new Color3(0.7, 0.14, 0.36);
    this.disposableMats.push(bossMat);

    const nuc = MeshBuilder.CreatePolyhedron('mb-boss-nuc', { type: 2, size: 1.65 }, this.scene);
    nuc.parent = root;
    nuc.material = bossMat;
    this.disposableMeshes.push(nuc);
    this.animatedSpinners.push({ node: nuc, rx: 0.4, ry: 0.9, rz: 0.2 });

    for (let i = 0; i < 3; i++) {
      const rMat = new StandardMaterial(`mb-bring-mat-${i}`, this.scene);
      rMat.emissiveColor = i % 2 === 0 ? accent : secondary;
      this.disposableMats.push(rMat);

      const ring = MeshBuilder.CreateTorus(
        `mb-bring-${i}`,
        { diameter: 4.1 + i * 1.25, thickness: 0.22, tessellation: 30 },
        this.scene
      );
      ring.parent = root;
      ring.rotation.set(i * 0.7, i * 0.5, 0);
      ring.material = rMat;
      this.disposableMeshes.push(ring);
      this.bossRings.push(ring);
    }
  }

  public applyMood(
    fogRgb: [number, number, number],
    sunDiffuse: [number, number, number],
    hemiDiffuse: [number, number, number],
    sunIntensity = 1.45,
    skyEmissiveTint?: [number, number, number],
    fogDensity = 0.0085
  ): void {
    this.scene.fogColor = new Color3(...fogRgb);
    this.scene.fogDensity = fogDensity;
    this.scene.clearColor = new Color4(fogRgb[0], fogRgb[1], fogRgb[2], 1);
    if (this.skyDomeMesh && this.skyDomeMesh.material instanceof StandardMaterial && skyEmissiveTint) {
      this.skyDomeMesh.material.emissiveColor = new Color3(...skyEmissiveTint);
      this.skyDomeMesh.material.diffuseColor = new Color3(...skyEmissiveTint);
    }
    this.sunLight.diffuse = new Color3(...sunDiffuse);
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.diffuse = new Color3(...hemiDiffuse);
  }

  public showChallengeGate(question: MathQuestion, gateWorldZ: number, hideLabels = false): void {
    if (!this.activeGateRoot) return;
    this.activeGateRoot.setEnabled(true);
    this.activeGateRoot.position.set(0, 0, gateWorldZ);

    const ringHex = question.isBoss
      ? Color3.FromHexString('#D94848')
      : question.isBonus
        ? Color3.FromHexString('#E6A23C')
        : Color3.FromHexString(this.activeAccentHex);

    for (let i = 0; i < 3; i++) {
      this.renderPortalChoiceTexture(this.portalTextures[i], question.choices[i], i, this.activeAccentHex, question.isBoss);
      this.portalMats[i].alpha = hideLabels ? 0 : 0.96;
      this.portalMeshes[i].isVisible = !hideLabels;
      this.portalRingMats[i].emissiveColor = ringHex.scale(hideLabels ? 1.25 : 0.95);
      this.portalMeshes[i].scaling.setAll(1);
      this.portalRings[i].scaling.setAll(1);
      this.portalOuterRings[i]?.scaling.setAll(1);
    }

    if (this.bossCoreRoot) {
      this.bossCoreRoot.setEnabled(Boolean(question.isBoss));
      this.bossCoreRoot.position.set(0, 9.6, gateWorldZ + 2.5);
    }
  }

  public updateGatePosition(gateWorldZ: number): void {
    if (this.activeGateRoot && this.activeGateRoot.isEnabled()) {
      this.activeGateRoot.position.z = gateWorldZ;
    }
    if (this.bossCoreRoot && this.bossCoreRoot.isEnabled()) {
      this.bossCoreRoot.position.z = gateWorldZ + 2.5;
    }
  }

  public hideChallengeGate(): void {
    this.activeGateRoot?.setEnabled(false);
    this.bossCoreRoot?.setEnabled(false);
  }

  public markGateOutcome(chosenLane: 0 | 1 | 2 | null, correctLane: 0 | 1 | 2, correct: boolean): void {
    const teal = Color3.FromHexString('#29D5C5');
    const ruby = Color3.FromHexString('#D94848');
    for (let i = 0; i < 3; i++) {
      if (i === correctLane) {
        this.portalRingMats[i].emissiveColor = teal;
        this.portalMeshes[i].scaling.setAll(1.16);
        this.portalOuterRings[i]?.scaling.setAll(1.12);
      } else if (chosenLane === i && !correct) {
        this.portalRingMats[i].emissiveColor = ruby;
        this.portalMats[i].alpha = 0.55;
      } else {
        this.portalMats[i].alpha = 0.32;
      }
    }
  }

  public setPortalHover(hoveredLane: 0 | 1 | 2 | null): void {
    for (let i = 0; i < 3; i++) {
      const s = hoveredLane === i ? 1.12 : this.activeLaneHighlight === i ? 1.04 : 1.0;
      if (this.portalMeshes[i]) this.portalMeshes[i].scaling.setAll(s);
      if (this.portalRings[i]) this.portalRings[i].scaling.setAll(s);
      if (this.portalOuterRings[i]) this.portalOuterRings[i].scaling.setAll(s);
      if (this.portalBackDiscs[i]) this.portalBackDiscs[i].scaling.setAll(s);
    }
  }

  public setActiveLane(lane: 0 | 1 | 2, hoveredLane: 0 | 1 | 2 | null): void {
    if (this.activeLaneHighlight === lane) return;
    this.activeLaneHighlight = lane;
    this.setPortalHover(hoveredLane);
  }

  public shatterBossRing(): void {
    const ring = this.bossRings.pop();
    if (ring) ring.isVisible = false;
  }

  public showFinishPortal(z: number): void {
    if (!this.finishPortalMesh) return;
    this.finishPortalMesh.isVisible = true;
    this.finishPortalMesh.position.z = z;
  }

  private renderPortalChoiceTexture(
    tex: DynamicTexture,
    val: string,
    laneIdx: number,
    accentHex: string,
    isBoss?: boolean
  ): void {
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 320, 320);

    const rim = isBoss ? '#A75A32' : accentHex;
    const grad = ctx.createRadialGradient(160, 160, 18, 160, 160, 150);
    grad.addColorStop(0, 'rgba(8, 9, 11, 0.98)');
    grad.addColorStop(0.58, 'rgba(20, 18, 16, 0.96)');
    grad.addColorStop(0.88, 'rgba(50, 21, 9, 0.94)');
    grad.addColorStop(1, rim);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(160, 160, 148, 0, Math.PI * 2);
    ctx.fill();

    // Inner copper ring highlight
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(160, 160, 122, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#A75A32';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`PORTAL [${laneIdx + 1}]`, 160, 68);

    ctx.fillStyle = '#F5F2EF';
    ctx.font = `900 ${val.length > 4 ? 62 : 90}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(val, 160, 174);
    tex.update();
  }

  public update(dt: number, elapsedSec: number, robotZ: number): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    if (this.skyDomeMesh) {
      this.skyDomeMesh.position.z = robotZ;
    }

    // Keep shadow frustum & dynamic accent lighting locked to MathBot's forward progress
    this.sunLight.position.set(18, 42, robotZ - 16);
    this.accentPointLight.position.set(0, 5.5, robotZ + 8);

    // Recycle scenic world chunks cleanly behind the camera far ahead past fog
    if (this.chunks.length > 0) {
      let maxZ = -Infinity;
      for (const ch of this.chunks) {
        if (ch.z > maxZ) maxZ = ch.z;
      }
      for (const ch of this.chunks) {
        if (ch.z < robotZ - CHUNK_LEN * 1.35) {
          maxZ += CHUNK_LEN;
          ch.z = maxZ;
          ch.root.position.z = maxZ;
        }
      }
    }

    // Recycle coins/crystals & barriers cleanly ahead of robotZ
    for (const c of this.coins) {
      if (c.z < robotZ - 16) {
        c.z += CHUNK_COUNT * CHUNK_LEN * 0.85;
        c.collected = false;
        c.mesh.isVisible = true;
        c.mesh.position.z = c.z;
      }
      if (!c.collected) {
        c.mesh.rotation.y += safeDt * 2.8;
        c.mesh.position.y = c.y + Math.sin(elapsedSec * 3.4 + c.id) * 0.14;
      }
    }

    for (const b of this.barriers) {
      if (b.z < robotZ - 16) {
        b.z += CHUNK_COUNT * CHUNK_LEN * 0.85;
        b.hit = false;
        b.mesh.position.z = b.z;
      }
    }

    for (const s of this.animatedSpinners) {
      s.node.rotation.x += s.rx * safeDt;
      s.node.rotation.y += s.ry * safeDt;
      s.node.rotation.z += s.rz * safeDt;
    }

    for (const f of this.floaters) {
      f.node.position.y = f.baseY + Math.sin(elapsedSec * f.speed + f.phase) * f.amp;
    }

    for (const m of this.ambientMotes) {
      let worldZ = m.offsetZ;
      while (worldZ < robotZ - 14) {
        worldZ += 220;
      }
      m.offsetZ = worldZ;
      m.mesh.position.set(m.offsetX, m.baseY + Math.sin(elapsedSec * m.speed + m.phase) * 0.65, worldZ);
    }

    for (const st of this.speedStreaks) {
      st.z -= safeDt * 18;
      while (st.z < robotZ - 12) {
        st.z += 198;
      }
      st.mesh.position.set(st.x, st.y, st.z);
    }

    if (this.bossCoreRoot && this.bossCoreRoot.isEnabled()) {
      this.bossCoreRoot.position.y = 9.6 + Math.sin(elapsedSec * 2.2) * 0.35;
      this.bossRings.forEach((r, idx) => {
        r.rotation.y += safeDt * (1.1 + idx * 0.4);
        r.rotation.x += safeDt * (idx % 2 === 0 ? 0.65 : -0.65);
      });
    }

    if (this.finishPortalMesh && this.finishPortalMesh.isVisible) {
      this.finishPortalMesh.rotation.y += safeDt * 1.1;
    }

    for (const p of this.particlePool) {
      if (p.life <= 0) continue;
      p.life -= safeDt;
      if (p.life <= 0) {
        p.mesh.isVisible = false;
        continue;
      }
      p.vel.y -= 13 * safeDt;
      p.mesh.position.addInPlace(p.vel.scale(safeDt));
      p.mesh.scaling.setAll(Math.max(0.1, p.life / p.maxLife));
    }
  }

  public dispose(): void {
    this.clearCourse();
    for (const p of this.particlePool) {
      p.mesh.dispose();
      p.mat.dispose();
    }
    this.particlePool = [];
    this.shadowGen.dispose();
    this.accentPointLight.dispose();
    this.hemiLight.dispose();
    this.sunLight.dispose();
    this.courseRoot.dispose();
    this.worldRoot.dispose();
  }
}
