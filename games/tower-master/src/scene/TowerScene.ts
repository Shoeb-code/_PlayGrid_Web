import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { GraphicsSettings } from '@playgrid/game-sdk';
import { BLOCK_HEIGHT, INITIAL_BLOCK_SIZE, TowerSimulation } from '../engine/TowerSimulation.js';
import type {
  FallingDebrisState,
  TowerBlockState,
  TowerPlacementResult,
} from '../types.js';
import {
  createBeveledBlockGeometry,
  createBlockPbrMaterial,
  createSharedBlockMaps,
  createStudioEnvironmentTexture,
  getBlockRecipe,
  getWorldPresetForLevel,
  type SharedBlockMaps,
} from './BlockMaterials.js';

interface PlacedMeshRecord {
  id: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
  settleTimer: number;
}

interface DebrisMeshRecord {
  id: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

interface CloudCluster {
  group: THREE.Group;
  baseY: number;
  speed: number;
  driftRange: number;
  baseX: number;
  phase: number;
}

export class TowerScene {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver | null = null;

  private studioEnv: THREE.Texture;
  private blockMaps: SharedBlockMaps;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private skyDome: THREE.Mesh;
  private skyUniforms: {
    uTopColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
  };

  private towerGroup = new THREE.Group();
  private debrisGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private envGroup = new THREE.Group();

  private platformMat!: THREE.MeshStandardMaterial;
  private trimMat!: THREE.MeshStandardMaterial;
  private pillarMat!: THREE.MeshStandardMaterial;
  private cloudGroup = new THREE.Group();

  private placedMeshes = new Map<number, PlacedMeshRecord>();
  private debrisMeshes = new Map<number, DebrisMeshRecord>();
  private activeMesh: THREE.Mesh | null = null;
  private activeMeshId = -1;
  private activeMat: THREE.MeshPhysicalMaterial;

  private previewGroup = new THREE.Group();
  private previewTopBlock: THREE.Mesh | null = null;
  private clouds: CloudCluster[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private sparkPool: SparkParticle[] = [];
  private sparkCursor = 0;

  private camPos = new THREE.Vector3(7.6, 5.8, 7.6);
  private camLook = new THREE.Vector3(0, 1.4, 0);
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private showcaseAngle = 0.68;
  private appliedEnvId = '';
  private currentLevel = 1;

  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposed = false;

  constructor(private container: HTMLElement, private graphics: GraphicsSettings) {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2', { antialias: true }) ||
      probeCanvas.getContext('webgl', { antialias: true });
    if (!gl) {
      throw new Error('WebGL is unavailable on this browser or GPU driver.');
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.studioEnv = createStudioEnvironmentTexture(this.renderer);
    this.scene.environment = this.studioEnv;
    this.blockMaps = createSharedBlockMaps();

    const preset = getWorldPresetForLevel(1);
    this.scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 260);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(preset.skyTop) },
      uBottomColor: { value: new THREE.Color(preset.skyBottom) },
    };
    const skyGeo = this.trackGeo(new THREE.SphereGeometry(180, 24, 16));
    const skyMat = this.trackMat(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vLocalPos;
          void main() {
            vLocalPos = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uBottomColor;
          varying vec3 vLocalPos;
          void main() {
            float h = clamp(vLocalPos.y * 0.65 + 0.35, 0.0, 1.0);
            gl_FragColor = vec4(mix(uBottomColor, uTopColor, pow(h, 0.85)), 1.0);
          }
        `,
      })
    );
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(preset.sunColor, preset.sunIntensity);
    this.sunLight.position.set(11, 20, 9);
    this.sunLight.shadow.mapSize.set(
      graphics.quality === 'high' ? 1024 : 512,
      graphics.quality === 'high' ? 1024 : 512
    );
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 56;
    const d = 10;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight('#9AC2FF', 0.48);
    this.fillLight.position.set(-10, 6, -8);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#C4774A', 0.55);
    this.rimLight.position.set(4, 3, -12);
    this.scene.add(this.rimLight);

    this.activeMat = this.trackMat(
      createBlockPbrMaterial(getBlockRecipe(1, 1), this.blockMaps)
    );

    this.scene.add(this.envGroup);
    this.envGroup.add(this.cloudGroup);
    this.scene.add(this.towerGroup);
    this.scene.add(this.debrisGroup);
    this.scene.add(this.fxGroup);
    this.scene.add(this.previewGroup);

    this.buildCourtyardEnvironment();
    this.buildStartShowcaseTower(1);
    this.initSparkPool();
    this.applyGraphics(graphics);
    this.applyLevelEnvironment(1);
    this.resize();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(container);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildCourtyardEnvironment(): void {
    const preset = getWorldPresetForLevel(1);
    this.platformMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: preset.platformColor,
        roughness: 0.52,
        metalness: 0.34,
        normalMap: this.blockMaps.normalMap,
        normalScale: new THREE.Vector2(0.18, 0.18),
      })
    );
    this.trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: preset.rimColor,
        roughness: 0.26,
        metalness: 0.78,
      })
    );
    this.pillarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: preset.pillarColor,
        roughness: 0.56,
        metalness: 0.24,
      })
    );
    const cloudMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F1F5F9',
        roughness: 0.92,
        metalness: 0.02,
        transparent: true,
        opacity: 0.85,
      })
    );

    // Broad geometric arena plinth
    const deck = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(12.2, 14.5, 1.3, 40)),
      this.platformMat
    );
    deck.position.y = -1.65;
    deck.receiveShadow = true;
    this.envGroup.add(deck);

    // Subtle metallic copper outer ring accent around circular arena
    const arenaRim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(12.1, 0.09, 10, 64)),
      this.trimMat
    );
    arenaRim.rotation.x = Math.PI / 2;
    arenaRim.position.y = -1.0;
    this.envGroup.add(arenaRim);

    // Architectural stepped pedestal directly under Floor 0
    const upperPlinth = new THREE.Mesh(
      this.trackGeo(createBeveledBlockGeometry(4.2, 0.5, 4.2)),
      this.platformMat
    );
    upperPlinth.position.y = -0.25;
    upperPlinth.receiveShadow = true;
    this.envGroup.add(upperPlinth);

    const trimRing = new THREE.Mesh(
      this.trackGeo(createBeveledBlockGeometry(4.46, 0.11, 4.46)),
      this.trimMat
    );
    trimRing.position.y = -0.52;
    this.envGroup.add(trimRing);

    const lowerPlinth = new THREE.Mesh(
      this.trackGeo(createBeveledBlockGeometry(5.6, 0.72, 5.6)),
      this.platformMat
    );
    lowerPlinth.position.y = -0.88;
    lowerPlinth.receiveShadow = true;
    this.envGroup.add(lowerPlinth);

    // 4 architectural corner terrace bollards
    for (const sx of [-3.8, 3.8]) {
      for (const sz of [-3.8, 3.8]) {
        const bollard = new THREE.Mesh(
          this.trackGeo(createBeveledBlockGeometry(0.32, 0.65, 0.32)),
          this.pillarMat
        );
        bollard.position.set(sx, -0.68, sz);
        bollard.castShadow = true;
        bollard.receiveShadow = true;
        this.envGroup.add(bollard);
      }
    }

    // Minimalist surrounding architectural skyline monoliths
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + 0.22;
      const dist = 25 + (i % 3) * 7.5;
      const height = 10 + ((i * 5) % 16);
      const width = 2.4 + (i % 3) * 1.1;
      const pillar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width, height, width)),
        this.pillarMat
      );
      pillar.position.set(Math.cos(angle) * dist, -12 + height * 0.5, Math.sin(angle) * dist);
      this.envGroup.add(pillar);
    }

    // Floating milestone altitude halo rings
    for (let band = 1; band <= 6; band++) {
      const ringY = band * 12;
      const ringGeo = this.trackGeo(new THREE.TorusGeometry(10.2 + (band % 2) * 2.0, 0.06, 8, 56));
      const ring = new THREE.Mesh(ringGeo, this.trimMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ringY;
      this.envGroup.add(ring);
    }

    // Stylized drifting 3D cloud clusters (toggled cleanly per world preset)
    const puffGeo = this.trackGeo(new THREE.IcosahedronGeometry(1, 1));
    for (let c = 0; c < 12; c++) {
      const group = new THREE.Group();
      const angle = c * 1.7;
      const radius = 15 + (c % 4) * 5;
      const baseX = Math.cos(angle) * radius;
      const baseZ = Math.sin(angle) * radius;
      const baseY = 5.5 + c * 4.5;

      const puffSpecs = [
        [0, 0, 0, 1.3],
        [-1.0, -0.18, 0.2, 0.92],
        [1.05, -0.14, -0.15, 0.96],
        [0.15, 0.42, 0.1, 0.85],
      ];
      for (const [px, py, pz, ps] of puffSpecs) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(px, py, pz);
        puff.scale.set(ps * 1.25, ps * 0.65, ps * 0.95);
        group.add(puff);
      }

      group.position.set(baseX, baseY, baseZ);
      group.rotation.y = angle + 0.5;
      this.cloudGroup.add(group);
      this.clouds.push({
        group,
        baseX,
        baseY,
        speed: 0.2 + (c % 4) * 0.08,
        driftRange: 3.4 + (c % 3) * 1.1,
        baseX0: baseX,
        phase: c * 0.9,
      } as CloudCluster);
    }
  }

  public applyLevelEnvironment(level: number): void {
    const preset = getWorldPresetForLevel(level);
    if (this.appliedEnvId === preset.id) return;
    this.appliedEnvId = preset.id;
    this.currentLevel = level;

    this.skyUniforms.uTopColor.value.set(preset.skyTop);
    this.skyUniforms.uBottomColor.value.set(preset.skyBottom);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(preset.fogColor);
      this.scene.fog.density = preset.fogDensity;
    }
    this.sunLight.color.set(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.hemiLight.color.set(preset.hemiSky);
    this.hemiLight.groundColor.set(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.platformMat.color.set(preset.platformColor);
    this.trimMat.color.set(preset.rimColor);
    this.pillarMat.color.set(preset.pillarColor);
    this.cloudGroup.visible = preset.showClouds;
  }

  public buildStartShowcaseTower(level = 1): void {
    this.currentLevel = level;
    this.previewGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    this.previewGroup.clear();
    this.previewTopBlock = null;

    const floors = 7;
    for (let i = 0; i <= floors; i++) {
      const shrink = i * 0.1;
      const size = Math.max(1.75, INITIAL_BLOCK_SIZE - shrink);
      const geo = createBeveledBlockGeometry(size, BLOCK_HEIGHT, size);
      const mat = createBlockPbrMaterial(getBlockRecipe(i, level), this.blockMaps, {
        isPerfect: i % 3 === 0,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const isFloatTop = i === floors;
      mesh.position.set(
        i % 2 === 1 ? 0.05 : 0,
        i * BLOCK_HEIGHT + BLOCK_HEIGHT * 0.5 + (isFloatTop ? 0.28 : 0),
        i % 2 === 0 && i > 0 ? -0.04 : 0
      );
      mesh.castShadow = this.renderer.shadowMap.enabled;
      mesh.receiveShadow = true;
      this.previewGroup.add(mesh);
      if (isFloatTop) this.previewTopBlock = mesh;
    }
  }

  private initSparkPool(): void {
    const geo = this.trackGeo(new THREE.BoxGeometry(0.13, 0.13, 0.13));
    const mat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#FDE68A' }));
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.sparkPool.push({ mesh, vx: 0, vy: 0, vz: 0, age: 0, maxAge: 0 });
    }
  }

  private setupPostProcessing(enabled: boolean, quality: GraphicsSettings['quality']): void {
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    if (!enabled || quality === 'low') return;

    try {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const composer = new EffectComposer(this.renderer);
      composer.setSize(w, h);
      composer.addPass(new RenderPass(this.scene, this.camera));

      const bloom = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        quality === 'high' ? 0.16 : 0.1,
        0.34,
        1.06
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  public applyGraphics(settings: GraphicsSettings): void {
    this.graphics = settings;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const maxDpr = settings.quality === 'low' ? 1.0 : settings.quality === 'medium' ? 1.5 : 2.0;
    this.renderer.setPixelRatio(Math.min(dpr, maxDpr));
    this.renderer.shadowMap.enabled = settings.shadowsEnabled && settings.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.sunLight) {
      this.sunLight.castShadow = this.renderer.shadowMap.enabled;
    }
    this.setupPostProcessing(settings.quality !== 'low', settings.quality);
  }

  public resize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.fov = this.camera.aspect < 0.85 ? 54 : this.camera.aspect < 1.15 ? 49 : 44;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
  }

  public clearRunVisuals(): void {
    for (const rec of this.placedMeshes.values()) {
      this.towerGroup.remove(rec.mesh);
      rec.mesh.geometry.dispose();
      rec.mat.dispose();
    }
    this.placedMeshes.clear();

    for (const rec of this.debrisMeshes.values()) {
      this.debrisGroup.remove(rec.mesh);
      rec.mesh.geometry.dispose();
      rec.mat.dispose();
    }
    this.debrisMeshes.clear();

    if (this.activeMesh) {
      this.towerGroup.remove(this.activeMesh);
      this.activeMesh.geometry.dispose();
      this.activeMesh = null;
      this.activeMeshId = -1;
    }

    for (const sw of this.shockwaves) {
      this.fxGroup.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      sw.mat.dispose();
    }
    this.shockwaves = [];

    for (const sp of this.sparkPool) {
      sp.mesh.visible = false;
      sp.maxAge = 0;
    }
  }

  public syncBlocks(sim: TowerSimulation): void {
    const showPreview = sim.status === 'start';
    this.previewGroup.visible = showPreview;
    this.towerGroup.visible = !showPreview;

    if (showPreview) {
      if (this.currentLevel !== sim.level) {
        this.applyLevelEnvironment(sim.level);
        this.buildStartShowcaseTower(sim.level);
      }
      return;
    }

    // Apply initial stage environment (locked per run startLevel for visual coherence)
    if (this.currentLevel !== sim.startLevel) {
      this.applyLevelEnvironment(sim.startLevel);
    }

    for (const b of sim.blocks) {
      if (!this.placedMeshes.has(b.id)) {
        const { mesh, mat } = this.createBlockMesh(b);
        this.towerGroup.add(mesh);
        this.placedMeshes.set(b.id, {
          id: b.id,
          mesh,
          mat,
          settleTimer: b.floor === 0 ? 0 : 0.16,
        });
      }
    }

    // Remove blocks that collapsed into debris
    const liveIds = new Set(sim.blocks.map((b) => b.id));
    for (const [id, rec] of this.placedMeshes.entries()) {
      if (!liveIds.has(id)) {
        this.towerGroup.remove(rec.mesh);
        rec.mesh.geometry.dispose();
        rec.mat.dispose();
        this.placedMeshes.delete(id);
      }
    }

    const ab = sim.activeBlock;
    if (!ab) {
      if (this.activeMesh) {
        this.towerGroup.remove(this.activeMesh);
        this.activeMesh.geometry.dispose();
        this.activeMesh = null;
        this.activeMeshId = -1;
      }
    } else {
      if (!this.activeMesh || this.activeMeshId !== ab.id) {
        if (this.activeMesh) {
          this.towerGroup.remove(this.activeMesh);
          this.activeMesh.geometry.dispose();
        }
        const geo = createBeveledBlockGeometry(ab.w, ab.h, ab.d);
        const recipe = getBlockRecipe(ab.colorIndex, sim.level);
        this.activeMat.color.set(recipe.hex);
        this.activeMat.roughness = recipe.roughness;
        this.activeMat.metalness = recipe.metalness;
        this.activeMat.clearcoat = recipe.clearcoat;
        this.activeMat.clearcoatRoughness = recipe.clearcoatRoughness;
        this.activeMat.emissive.set(ab.isBonusFloor ? '#C4774A' : '#000000');
        this.activeMat.emissiveIntensity = ab.isBonusFloor ? 0.25 : 0;
        this.activeMesh = new THREE.Mesh(geo, this.activeMat);
        this.activeMesh.castShadow = this.renderer.shadowMap.enabled;
        this.activeMesh.receiveShadow = true;
        this.towerGroup.add(this.activeMesh);
        this.activeMeshId = ab.id;
      }
      this.activeMesh.position.set(ab.x, ab.y, ab.z);
    }

    const liveDebrisIds = new Set<number>();
    for (const d of sim.debris) {
      liveDebrisIds.add(d.id);
      let rec = this.debrisMeshes.get(d.id);
      if (!rec) {
        rec = this.createDebrisMesh(d, sim.level);
        this.debrisGroup.add(rec.mesh);
        this.debrisMeshes.set(d.id, rec);
      }
      rec.mesh.position.set(d.x, d.y, d.z);
      rec.mesh.rotation.set(d.rx, d.ry, d.rz);
      const fadeStart = d.maxAge * 0.55;
      if (d.age > fadeStart) {
        rec.mat.transparent = true;
        rec.mat.opacity = Math.max(0, 1 - (d.age - fadeStart) / (d.maxAge - fadeStart));
      }
    }

    for (const [id, rec] of this.debrisMeshes.entries()) {
      if (!liveDebrisIds.has(id)) {
        this.debrisGroup.remove(rec.mesh);
        rec.mesh.geometry.dispose();
        rec.mat.dispose();
        this.debrisMeshes.delete(id);
      }
    }
  }

  private createBlockMesh(b: TowerBlockState): { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial } {
    const geo = createBeveledBlockGeometry(b.w, b.h, b.d);
    const mat = createBlockPbrMaterial(getBlockRecipe(b.colorIndex, this.currentLevel), this.blockMaps, {
      isPerfect: b.isPerfect,
      isBonus: b.isBonusFloor,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = this.renderer.shadowMap.enabled;
    mesh.receiveShadow = true;
    return { mesh, mat };
  }

  private createDebrisMesh(d: FallingDebrisState, level: number): DebrisMeshRecord {
    const geo = createBeveledBlockGeometry(d.w, d.h, d.d);
    const mat = createBlockPbrMaterial(getBlockRecipe(d.colorIndex, level), this.blockMaps);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(d.x, d.y, d.z);
    mesh.castShadow = this.renderer.shadowMap.enabled;
    return { id: d.id, mesh, mat };
  }

  public triggerPlacementFx(result: TowerPlacementResult): void {
    if (result.grade === 'miss') {
      this.shakeTimer = 0.28;
      this.shakeIntensity = 0.16;
      return;
    }

    if (result.placedBlock && result.grade === 'perfect') {
      const b = result.placedBlock;
      this.spawnShockwave(b.x, b.y - b.h * 0.44, b.z, Math.max(b.w, b.d), result.combo >= 3 ? '#FDE047' : '#F5F2EF');
      this.spawnSparks(b.x, b.y, b.z, Math.max(b.w, b.d), Math.min(20, 8 + result.combo * 2));
      this.shakeTimer = 0.12;
      this.shakeIntensity = Math.min(0.08, 0.032 + result.combo * 0.008);
    } else if (result.grade === 'close' || result.grade === 'normal') {
      this.shakeTimer = 0.08;
      this.shakeIntensity = 0.022;
    }

    if (result.levelUpTo !== null && result.placedBlock) {
      const b = result.placedBlock;
      this.spawnShockwave(b.x, b.y, b.z, INITIAL_BLOCK_SIZE * 1.4, '#D99A6A', 0.65);
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    z: number,
    size: number,
    colorHex: string,
    duration = 0.46
  ): void {
    const half = size * 0.52;
    const ringGeo = new THREE.RingGeometry(half, half + 0.16, 4);
    ringGeo.rotateZ(Math.PI / 4);
    ringGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.position.set(x, y, z);
    this.fxGroup.add(mesh);
    this.shockwaves.push({ mesh, mat, age: 0, duration, maxScale: 1.75 });
  }

  private spawnSparks(x: number, y: number, z: number, spread: number, count: number): void {
    const scaled = Math.max(4, Math.round(count * this.graphics.particleDensity));
    for (let i = 0; i < scaled; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.sparkPool.length;

      const angle = (i / scaled) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const edgeDist = spread * 0.46;
      p.mesh.position.set(x + Math.cos(angle) * edgeDist, y, z + Math.sin(angle) * edgeDist);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      p.vx = Math.cos(angle) * (1.8 + Math.random() * 2.2);
      p.vy = 1.6 + Math.random() * 2.8;
      p.vz = Math.sin(angle) * (1.8 + Math.random() * 2.2);
      p.age = 0;
      p.maxAge = 0.42 + Math.random() * 0.22;
    }
  }

  public updateVisuals(dt: number, elapsedSec: number, sim: TowerSimulation): void {
    if (this.disposed) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    this.syncBlocks(sim);

    if (sim.status === 'start' && this.previewTopBlock) {
      this.previewTopBlock.position.y =
        7 * BLOCK_HEIGHT + BLOCK_HEIGHT * 0.5 + 0.28 + Math.sin(elapsedSec * 2.1) * 0.08;
    }

    if (sim.status !== 'paused') {
      for (const rec of this.placedMeshes.values()) {
        if (rec.settleTimer > 0) {
          rec.settleTimer = Math.max(0, rec.settleTimer - safeDt);
          const p = 1 - rec.settleTimer / 0.16;
          const squash = 1 - Math.sin(p * Math.PI) * 0.12;
          rec.mesh.scale.set(1 + (1 - squash) * 0.25, squash, 1 + (1 - squash) * 0.25);
        } else if (rec.mesh.scale.y !== 1) {
          rec.mesh.scale.set(1, 1, 1);
        }
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.age += safeDt;
        const frac = Math.min(1, sw.age / sw.duration);
        const s = 1 + (sw.maxScale - 1) * (1 - Math.pow(1 - frac, 3));
        sw.mesh.scale.set(s, 1, s);
        sw.mat.opacity = 0.92 * (1 - frac);
        if (sw.age >= sw.duration) {
          this.fxGroup.remove(sw.mesh);
          sw.mesh.geometry.dispose();
          sw.mat.dispose();
          this.shockwaves.splice(i, 1);
        }
      }

      for (const sp of this.sparkPool) {
        if (!sp.mesh.visible) continue;
        sp.age += safeDt;
        if (sp.age >= sp.maxAge) {
          sp.mesh.visible = false;
          continue;
        }
        sp.vy -= 11 * safeDt;
        sp.mesh.position.x += sp.vx * safeDt;
        sp.mesh.position.y += sp.vy * safeDt;
        sp.mesh.position.z += sp.vz * safeDt;
        sp.mesh.scale.setScalar(Math.max(0.05, 1 - sp.age / sp.maxAge));
      }
    }

    const topBlock = sim.blocks[sim.blocks.length - 1];
    const focusY = sim.status === 'start' ? 2.1 : topBlock ? topBlock.y : 0.4;
    const focusX = sim.status === 'start' ? 0 : topBlock ? topBlock.x * 0.65 : 0;
    const focusZ = sim.status === 'start' ? 0 : topBlock ? topBlock.z * 0.65 : 0;

    if (sim.status !== 'paused' && this.cloudGroup.visible) {
      for (const cl of this.clouds) {
        cl.group.position.x = cl.baseX + Math.sin(elapsedSec * cl.speed + cl.phase) * cl.driftRange;
        if (cl.group.position.y < focusY - 22) {
          cl.group.position.y += 58;
        } else if (cl.group.position.y > focusY + 42) {
          cl.group.position.y -= 58;
        }
      }
    }

    this.skyDome.position.copy(this.camera.position);

    this.sunLight.position.set(focusX + 11, focusY + 18, focusZ + 9);
    this.sunLight.target.position.set(focusX, focusY, focusZ);
    this.sunLight.target.updateMatrixWorld();

    const portraitExtra = this.camera.aspect < 0.9 ? 2.2 : 0;
    let desiredPos: THREE.Vector3;
    let desiredLook: THREE.Vector3;

    if (sim.status === 'start') {
      this.showcaseAngle += safeDt * 0.24;
      const dist = 7.4 + portraitExtra;
      desiredPos = new THREE.Vector3(Math.cos(this.showcaseAngle) * dist, 4.4, Math.sin(this.showcaseAngle) * dist);
      desiredLook = new THREE.Vector3(0, 2.0, 0);
    } else if (sim.status === 'gameover') {
      const pullDist = Math.min(18, 8.8 + sim.floor * 0.22 + portraitExtra);
      desiredPos = new THREE.Vector3(focusX + pullDist * 0.72, Math.max(4.5, focusY + 3.4), focusZ + pullDist * 0.72);
      desiredLook = new THREE.Vector3(focusX, Math.max(1.2, focusY * 0.58), focusZ);
    } else {
      const dist = 7.5 + portraitExtra;
      desiredPos = new THREE.Vector3(focusX + dist * 0.72, focusY + 4.35, focusZ + dist * 0.72);
      desiredLook = new THREE.Vector3(focusX, focusY - 0.3, focusZ);
    }

    const camLerp = 1 - Math.exp(-5.6 * safeDt);
    this.camPos.lerp(desiredPos, camLerp);
    this.camLook.lerp(desiredLook, camLerp);

    if (this.shakeTimer > 0 && sim.status !== 'paused') {
      this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
      const mag = this.shakeIntensity * (this.shakeTimer / 0.28);
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * mag * 2,
        this.camPos.y + (Math.random() - 0.5) * mag * 1.4,
        this.camPos.z
      );
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.clearRunVisuals();

    this.previewGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });

    this.composer?.dispose();
    this.composer = null;
    this.studioEnv.dispose();
    this.blockMaps.dispose();
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableGeos = [];
    this.disposableMats = [];

    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
