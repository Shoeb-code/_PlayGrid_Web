import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  Engine,
  FreeCamera,
  HemisphericLight,
  ImageProcessingConfiguration,
  Material,
  Mesh,
  MeshBuilder,
  PBRMaterial,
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

export interface HeroViewerOptions {
  onReady?: () => void;
  onError?: (err: unknown) => void;
}

export interface HeroViewerHandle {
  dispose: () => void;
}

export interface MiniLevelRenderOptions {
  hover?: number;
  selected?: boolean;
  yawOffset?: number;
}

export interface MiniLevelsRendererHandle {
  renderLevelToCanvas: (
    target: HTMLCanvasElement,
    tubes: TubeState[],
    options?: MiniLevelRenderOptions
  ) => boolean;
  onReady: (cb: () => void) => void;
  dispose: () => void;
}

function createDiscMeniscus(name: string, radius: number, rings: number, segments: number, scene: Scene): Mesh {
  const positions: number[] = [0, 0, 0];
  const normals: number[] = [0, 1, 0];
  const uvs: number[] = [0.5, 0.5];
  const indices: number[] = [];
  for (let r = 1; r <= rings; r++) {
    const rad = (radius * r) / rings;
    for (let s = 0; s < segments; s++) {
      const ang = (s / segments) * Math.PI * 2;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      positions.push(x, 0, z);
      normals.push(0, 1, 0);
      uvs.push(0.5 + x / (radius * 2), 0.5 + z / (radius * 2));
    }
  }
  for (let s = 0; s < segments; s++) {
    indices.push(0, 1 + ((s + 1) % segments), 1 + s);
  }
  for (let r = 1; r < rings; r++) {
    const rowStart = 1 + (r - 1) * segments;
    const nextStart = 1 + r * segments;
    for (let s = 0; s < segments; s++) {
      const sn = (s + 1) % segments;
      indices.push(rowStart + s, rowStart + sn, nextStart + sn);
      indices.push(rowStart + s, nextStart + sn, nextStart + s);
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

function buildShowcaseLiquidSlots(
  scene: Scene,
  parent: TransformNode,
  name: string,
  mats: SharedBottleMaterials,
  tube: TubeState
): { meniscus: Mesh | null } {
  let slot = 0;
  let topColor: LiquidColorId | null = null;
  while (slot < tube.length) {
    const color = tube[slot];
    let runLen = 1;
    while (slot + runLen < tube.length && tube[slot + runLen] === color) {
      runLen += 1;
    }
    const handle = mats.liquidShaders.get(color);
    if (handle) {
      const h = runLen * BOTTLE_UNIT_H;
      if (slot === 0) {
        const seg = MeshBuilder.CreateLathe(
          `${name}-run-${slot}`,
          {
            shape: [
              new Vector3(0.001, BOTTLE_LIQUID_BASE_Y - 0.06, 0),
              new Vector3(0.32, BOTTLE_LIQUID_BASE_Y - 0.045, 0),
              new Vector3(BOTTLE_LIQUID_R - 0.025, BOTTLE_LIQUID_BASE_Y + 0.005, 0),
              new Vector3(BOTTLE_LIQUID_R, BOTTLE_LIQUID_BASE_Y + 0.06, 0),
              new Vector3(BOTTLE_LIQUID_R, BOTTLE_LIQUID_BASE_Y + h, 0),
              new Vector3(0.001, BOTTLE_LIQUID_BASE_Y + h, 0),
            ],
            tessellation: 28,
            sideOrientation: Mesh.FRONTSIDE,
          },
          scene
        );
        seg.material = handle.bodyMat;
        seg.parent = parent;
        seg.isPickable = false;
      } else {
        const seg = MeshBuilder.CreateCylinder(
          `${name}-run-${slot}`,
          { diameter: BOTTLE_LIQUID_R * 2, height: h + 0.004, tessellation: 28 },
          scene
        );
        seg.position.y = BOTTLE_LIQUID_BASE_Y + (slot + runLen * 0.5) * BOTTLE_UNIT_H;
        seg.material = handle.bodyMat;
        seg.parent = parent;
        seg.isPickable = false;
      }
      topColor = color;
    }
    slot += runLen;
  }

  let meniscus: Mesh | null = null;
  if (topColor) {
    const mHandle = mats.liquidShaders.get(topColor);
    if (mHandle) {
      meniscus = createDiscMeniscus(`${name}-meniscus`, BOTTLE_LIQUID_R - 0.004, 6, 26, scene);
      meniscus.position.y = BOTTLE_LIQUID_BASE_Y + tube.length * BOTTLE_UNIT_H + 0.001;
      meniscus.material = mHandle.meniscusMat;
      meniscus.parent = parent;
      meniscus.isPickable = false;
    }
  }
  return { meniscus };
}

function addLuxuryStudioWall(scene: Scene, name: string, disposables: Material[]): void {
  const wallMat = new PBRMaterial(`${name}-wall-mat`, scene);
  wallMat.albedoColor = Color3.FromHexString('#101114').toLinearSpace();
  wallMat.metallic = 0.04;
  wallMat.roughness = 0.94;
  wallMat.emissiveColor = new Color3(0.012, 0.012, 0.016);
  disposables.push(wallMat);

  const wall = MeshBuilder.CreateCylinder(
    `${name}-wall`,
    { diameter: 76, height: 36, tessellation: 42, sideOrientation: Mesh.BACKSIDE },
    scene
  );
  wall.position.set(0, 12, 2);
  wall.material = wallMat;
  wall.isPickable = false;
}

/**
 * Hero live Babylon.js 3D showcase matching the crystal glass + GLSL liquid + dark luxury walnut studio.
 */
export function mountWaterSortHeroViewer(
  canvas: HTMLCanvasElement,
  options?: HeroViewerOptions
): HeroViewerHandle {
  let disposed = false;
  let engine: Engine | null = null;
  let scene: Scene | null = null;
  let envCube: RawCubeTexture | null = null;
  let pipeline: DefaultRenderingPipeline | null = null;
  let resizeObserver: ResizeObserver | null = null;

  try {
    engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    engine.setHardwareScalingLevel(Math.min(1.5, 1 / Math.min(window.devicePixelRatio || 1, 2)));

    scene = new Scene(engine);
    scene.clearColor = new Color4(0.063, 0.067, 0.078, 1.0);
    scene.imageProcessingConfiguration.toneMappingEnabled = true;
    scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure = 1.06;
    scene.imageProcessingConfiguration.contrast = 1.14;

    envCube = createCrystalLabCubeTexture(scene);
    if (envCube) {
      scene.environmentTexture = envCube;
      scene.environmentIntensity = 1.24;
    }

    const camera = new FreeCamera('ws-hero-cam', new Vector3(0, 3.8, -13.0), scene);
    camera.fov = 0.56;
    camera.minZ = 0.1;
    camera.maxZ = 120;
    camera.setTarget(new Vector3(0, 1.88, 0));

    const hemi = new HemisphericLight('ws-hero-hemi', new Vector3(0, 1, -0.15), scene);
    hemi.intensity = 0.48;
    hemi.diffuse = new Color3(0.95, 0.88, 0.78);
    hemi.groundColor = new Color3(0.14, 0.09, 0.06);

    const key = new DirectionalLight('ws-hero-key', new Vector3(-0.36, -0.74, 0.52), scene);
    key.position = new Vector3(9, 16, -9);
    key.diffuse = new Color3(1.0, 0.91, 0.78);
    key.intensity = 1.34;

    const rim = new DirectionalLight('ws-hero-rim', new Vector3(0.32, -0.25, -0.9), scene);
    rim.position = new Vector3(-7, 8, 12);
    rim.diffuse = new Color3(0.62, 0.74, 0.94);
    rim.specular = new Color3(0.32, 0.36, 0.46);
    rim.intensity = 0.74;

    const warmLight = new PointLight('ws-hero-warm', new Vector3(0, 3.6, 6.2), scene);
    warmLight.diffuse = Color3.FromHexString('#C5A15B');
    warmLight.intensity = 1.55;
    warmLight.range = 20;

    const shadowGen = new ShadowGenerator(1024, key);
    shadowGen.useBlurExponentialShadowMap = true;
    shadowGen.blurKernel = 14;
    shadowGen.forceBackFacesOnly = true;

    const mats = createSharedBottleMaterials(scene, envCube, true, 'ws-hero');
    addLuxuryStudioWall(scene, 'ws-hero', mats.disposableMats);

    const stageRoot = new TransformNode('ws-hero-stage', scene);
    const orbitPivot = new TransformNode('ws-hero-orbit', scene);
    orbitPivot.parent = stageRoot;

    const woodTex = createWalnutStonePlatformTexture(scene, 'ws-hero');
    mats.disposableTex.push(woodTex.diffuse);
    if (woodTex.bump) mats.disposableTex.push(woodTex.bump);

    const platterMat = new PBRMaterial('ws-hero-platter-mat', scene);
    platterMat.albedoTexture = woodTex.diffuse;
    platterMat.metallic = 0.04;
    platterMat.roughness = 0.72;
    if (woodTex.bump) platterMat.bumpTexture = woodTex.bump;
    mats.disposableMats.push(platterMat);

    const goldMat = new PBRMaterial('ws-hero-gold-mat', scene);
    goldMat.albedoColor = Color3.FromHexString('#D4AF37').toLinearSpace();
    goldMat.metallic = 0.9;
    goldMat.roughness = 0.24;
    goldMat.emissiveColor = new Color3(0.05, 0.036, 0.01);
    mats.disposableMats.push(goldMat);

    const aoTex = createBottleContactAoTexture(scene, 'ws-hero-ao');
    mats.disposableTex.push(aoTex);
    const aoMat = new StandardMaterial('ws-hero-ao-mat', scene);
    aoMat.diffuseColor = Color3.Black();
    aoMat.emissiveColor = Color3.Black();
    aoMat.opacityTexture = aoTex;
    aoMat.alpha = 0.92;
    aoMat.disableLighting = true;
    mats.disposableMats.push(aoMat);

    const platter = MeshBuilder.CreateCylinder(
      'ws-hero-platter',
      { diameterTop: 11.4, diameterBottom: 11.9, height: 0.3, tessellation: 56 },
      scene
    );
    platter.position.y = -0.15;
    platter.material = platterMat;
    platter.receiveShadows = true;
    platter.parent = orbitPivot;

    const platterRim = MeshBuilder.CreateTorus(
      'ws-hero-platter-rim',
      { diameter: 11.48, thickness: 0.09, tessellation: 64 },
      scene
    );
    platterRim.position.y = -0.015;
    platterRim.scaling.y = 0.56;
    platterRim.material = goldMat;
    platterRim.parent = orbitPivot;

    const uprightConfigs: Array<{ x: number; z: number; tube: TubeState }> = [
      { x: -3.55, z: 0.55, tube: ['emerald', 'emerald', 'teal', 'teal'] },
      { x: -1.85, z: -0.25, tube: ['azure', 'azure', 'magenta'] },
      { x: 0.54, z: -0.45, tube: ['crimson', 'crimson', 'crimson'] },
      { x: 2.28, z: -0.12, tube: ['amber', 'amber', 'magenta', 'magenta'] },
      { x: 3.85, z: 0.68, tube: [] },
    ];

    const vesselRigs = uprightConfigs.map((cfg, idx) => {
      const aoDisc = MeshBuilder.CreatePlane(`ws-hero-ao-${idx}`, { size: 1.5 }, scene!);
      aoDisc.rotation.x = Math.PI / 2;
      aoDisc.position.set(cfg.x, 0.002, cfg.z);
      aoDisc.material = aoMat;
      aoDisc.parent = orbitPivot;

      const coaster = MeshBuilder.CreateTorus(
        `ws-hero-coaster-${idx}`,
        { diameter: 1.24, thickness: 0.05, tessellation: 32 },
        scene!
      );
      coaster.position.set(cfg.x, 0.008, cfg.z);
      coaster.scaling.y = 0.55;
      coaster.material = goldMat;
      coaster.parent = orbitPivot;

      const root = new TransformNode(`ws-hero-bottle-${idx}`, scene!);
      root.parent = orbitPivot;
      root.position.set(cfg.x, 0, cfg.z);
      buildBottleGlassGeometry(scene!, root, `ws-hero-g-${idx}`, mats, shadowGen, 36);
      const liq = buildShowcaseLiquidSlots(scene!, root, `ws-hero-l-${idx}`, mats, cfg.tube);
      return { root, meniscus: liq.meniscus };
    });

    const pourPivot = new TransformNode('ws-hero-pour-pivot', scene);
    pourPivot.parent = orbitPivot;
    pourPivot.position.set(-0.4, 3.68, -0.45);
    pourPivot.rotation.z = -1.04;

    const pourAnchor = new TransformNode('ws-hero-pour-anchor', scene);
    pourAnchor.parent = pourPivot;
    pourAnchor.position.set(0, -BOTTLE_POUR_PIVOT_Y, 0);
    buildBottleGlassGeometry(scene, pourAnchor, 'ws-hero-pour-g', mats, shadowGen, 36);
    const pourLiq = buildShowcaseLiquidSlots(scene, pourAnchor, 'ws-hero-pour-l', mats, [
      'amber',
      'amber',
      'crimson',
      'crimson',
    ]);
    if (pourLiq.meniscus) {
      pourLiq.meniscus.rotation.z = 0.2;
      pourLiq.meniscus.scaling.x = 0.96;
    }

    const rubyCol = mats.liquidHexLinear.get('crimson') ?? new Color3(0.82, 0.08, 0.22);
    const streamMat = new PBRMaterial('ws-hero-stream-mat', scene);
    streamMat.albedoColor = rubyCol;
    streamMat.emissiveColor = rubyCol.scale(0.24);
    streamMat.metallic = 0.04;
    streamMat.roughness = 0.025;
    streamMat.alpha = 0.95;
    streamMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    streamMat.clearCoat.isEnabled = true;
    streamMat.clearCoat.intensity = 1.0;
    streamMat.clearCoat.roughness = 0.012;
    mats.disposableMats.push(streamMat);

    const buildStreamPoints = (t: number): Vector3[] => {
      pourPivot.computeWorldMatrix(true);
      const lipLocal = new Vector3(0.28, BOTTLE_RIM_Y - BOTTLE_POUR_PIVOT_Y, 0);
      const invOrbit = orbitPivot.getWorldMatrix().clone().invert();
      const startWorld = Vector3.TransformCoordinates(lipLocal, pourPivot.getWorldMatrix());
      const start = Vector3.TransformCoordinates(startWorld, invOrbit);
      const end = new Vector3(0.54, BOTTLE_LIQUID_BASE_Y + 3 * BOTTLE_UNIT_H, -0.45);
      const ctrl = new Vector3((start.x + end.x) * 0.5, start.y - 0.14, -0.45);
      const pts: Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const omt = 1 - u;
        const p = start
          .scale(omt * omt)
          .add(ctrl.scale(2 * omt * u))
          .add(end.scale(u * u));
        p.x += Math.sin(u * Math.PI * 3.5 - t * 9) * 0.012 * Math.sin(u * Math.PI);
        pts.push(p);
      }
      return pts;
    };

    const streamMesh = MeshBuilder.CreateTube(
      'ws-hero-stream',
      {
        path: buildStreamPoints(0),
        radius: 0.045,
        tessellation: 14,
        cap: Mesh.CAP_ALL,
        updatable: true,
      },
      scene
    );
    streamMesh.material = streamMat;
    streamMesh.parent = orbitPivot;

    const rippleMat = new StandardMaterial('ws-hero-ripple-mat', scene);
    rippleMat.diffuseColor = rubyCol;
    rippleMat.emissiveColor = rubyCol.scale(0.8);
    rippleMat.alpha = 0.7;
    mats.disposableMats.push(rippleMat);

    const rippleRing = MeshBuilder.CreateTorus(
      'ws-hero-ripple',
      { diameter: 0.46, thickness: 0.03, tessellation: 24 },
      scene
    );
    rippleRing.material = rippleMat;
    rippleRing.position.set(0.54, BOTTLE_LIQUID_BASE_Y + 3 * BOTTLE_UNIT_H + 0.015, -0.45);
    rippleRing.parent = orbitPivot;

    try {
      pipeline = new DefaultRenderingPipeline('wsHeroPost', false, scene, [camera]);
      pipeline.fxaaEnabled = true;
      pipeline.samples = 4;
      pipeline.bloomEnabled = true;
      pipeline.bloomThreshold = 1.22;
      pipeline.bloomWeight = 0.07;
      pipeline.bloomKernel = 20;
    } catch {
      pipeline = null;
    }

    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let dragYaw = 0;
    let dragPitch = 0;
    let targetDragYaw = 0;
    let targetDragPitch = 0;

    const onPointerDown = (ev: PointerEvent) => {
      isDragging = true;
      lastX = ev.clientX;
      lastY = ev.clientY;
      canvas.setPointerCapture?.(ev.pointerId);
    };
    const onPointerMove = (ev: PointerEvent) => {
      if (!isDragging) return;
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      targetDragYaw = Math.max(-0.65, Math.min(0.65, targetDragYaw + dx * 0.0055));
      targetDragPitch = Math.max(-0.22, Math.min(0.28, targetDragPitch + dy * 0.004));
    };
    const onPointerUp = (ev: PointerEvent) => {
      isDragging = false;
      canvas.releasePointerCapture?.(ev.pointerId);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const doResize = () => {
      if (!disposed && engine) {
        engine.resize();
      }
    };
    resizeObserver = new ResizeObserver(doResize);
    resizeObserver.observe(canvas);
    doResize();

    let elapsed = 0;
    let lastTime = performance.now();
    let readySent = false;

    engine.runRenderLoop(() => {
      if (disposed || !scene || !engine) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (!isDragging) {
        targetDragYaw *= Math.max(0, 1 - dt * 1.4);
        targetDragPitch *= Math.max(0, 1 - dt * 1.4);
      }
      dragYaw += (targetDragYaw - dragYaw) * Math.min(1, dt * 8);
      dragPitch += (targetDragPitch - dragPitch) * Math.min(1, dt * 8);

      orbitPivot.rotation.y = Math.sin(elapsed * 0.35) * 0.08 + dragYaw;
      camera.position.set(0, 3.85 + dragPitch * 2.2, -11.2);
      camera.setTarget(new Vector3(0, 1.92, 0));

      pourPivot.rotation.z = -1.04 + Math.sin(elapsed * 1.8) * 0.022;
      pourPivot.position.y = 3.68 + Math.sin(elapsed * 1.8) * 0.035;

      MeshBuilder.CreateTube(
        'ws-hero-stream',
        {
          path: buildStreamPoints(elapsed),
          radius: 0.044 + Math.sin(elapsed * 6.5) * 0.004,
          tessellation: 14,
          cap: Mesh.CAP_ALL,
          instance: streamMesh,
        },
        scene
      );

      const pulse = (elapsed * 1.9) % 1;
      const rScale = 0.52 + pulse * 1.25;
      rippleRing.scaling.set(rScale, 1, rScale);
      rippleMat.alpha = (1 - pulse) * 0.7;

      const receiverMeniscus = vesselRigs[2]?.meniscus;
      if (receiverMeniscus) {
        receiverMeniscus.position.y = BOTTLE_LIQUID_BASE_Y + 3 * BOTTLE_UNIT_H + 0.002;
      }

      for (const h of mats.liquidShaders.values()) {
        h.setWaveState(elapsed, 0.014, 0);
      }

      scene.render();
      if (!readySent) {
        readySent = true;
        options?.onReady?.();
      }
    });

    return {
      dispose: () => {
        if (disposed) return;
        disposed = true;
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        resizeObserver?.disconnect();
        pipeline?.dispose();
        mats.disposableMats.forEach((m) => m.dispose());
        mats.disposableTex.forEach((t) => t.dispose());
        for (const h of mats.liquidShaders.values()) {
          h.dispose();
        }
        envCube?.dispose();
        scene?.dispose();
        engine?.stopRenderLoop();
        engine?.dispose();
      },
    };
  } catch (err) {
    options?.onError?.(err);
    return {
      dispose: () => {
        disposed = true;
      },
    };
  }
}

export function createWaterSortMiniLevelsRenderer(): MiniLevelsRendererHandle {
  let disposed = false;
  const offscreen = document.createElement('canvas');
  offscreen.width = 460;
  offscreen.height = 290;

  let engine: Engine | null = null;
  let scene: Scene | null = null;
  let camera: FreeCamera | null = null;
  let warmLight: PointLight | null = null;
  let keyLight: DirectionalLight | null = null;
  let mats: SharedBottleMaterials | null = null;
  let envCube: RawCubeTexture | null = null;
  let rackRoot: TransformNode | null = null;

  interface MiniBottleRig {
    root: TransformNode;
    slots: Mesh[];
    meniscus: Mesh;
  }
  let miniPool: MiniBottleRig[] = [];

  const ensureReady = (): boolean => {
    if (disposed) return false;
    if (engine && scene && camera && mats && rackRoot) return true;

    try {
      engine = new Engine(offscreen, true, {
        preserveDrawingBuffer: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      scene = new Scene(engine);
      scene.clearColor = new Color4(0.042, 0.052, 0.08, 1.0);
      scene.imageProcessingConfiguration.toneMappingEnabled = true;
      scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
      scene.imageProcessingConfiguration.exposure = 1.04;
      scene.imageProcessingConfiguration.contrast = 1.12;

      envCube = createCrystalLabCubeTexture(scene);
      if (envCube) {
        scene.environmentTexture = envCube;
        scene.environmentIntensity = 1.28;
      }

      camera = new FreeCamera('ws-mini-cam', new Vector3(0, 3.8, -12.2), scene);
      camera.fov = 0.56;
      camera.minZ = 0.1;
      camera.maxZ = 100;

      const hemi = new HemisphericLight('ws-mini-hemi', new Vector3(0, 1, -0.1), scene);
      hemi.intensity = 0.62;
      hemi.diffuse = new Color3(0.9, 0.94, 1.0);
      hemi.groundColor = new Color3(0.2, 0.14, 0.1);

      keyLight = new DirectionalLight('ws-mini-key', new Vector3(-0.35, -0.75, 0.52), scene);
      keyLight.position = new Vector3(8, 14, -8);
      keyLight.diffuse = new Color3(1.0, 0.95, 0.88);
      keyLight.intensity = 1.38;

      warmLight = new PointLight('ws-mini-warm', new Vector3(0, 3.4, 5), scene);
      warmLight.diffuse = new Color3(0.95, 0.64, 0.34);
      warmLight.intensity = 1.35;
      warmLight.range = 18;

      mats = createSharedBottleMaterials(scene, envCube, true, 'ws-mini');
      addLuxuryStudioWall(scene, 'ws-mini', mats.disposableMats);

      const woodTex = createWalnutStonePlatformTexture(scene, 'ws-mini');
      mats.disposableTex.push(woodTex.diffuse);
      if (woodTex.bump) mats.disposableTex.push(woodTex.bump);

      const deckMat = new PBRMaterial('ws-mini-deck', scene);
      deckMat.albedoTexture = woodTex.diffuse;
      deckMat.metallic = 0.04;
      deckMat.roughness = 0.74;
      if (woodTex.bump) deckMat.bumpTexture = woodTex.bump;
      mats.disposableMats.push(deckMat);

      const deck = MeshBuilder.CreateCylinder(
        'ws-mini-deck-disc',
        { diameter: 17, height: 0.28, tessellation: 48 },
        scene
      );
      deck.position.set(0, -0.15, 0);
      deck.material = deckMat;

      rackRoot = new TransformNode('ws-mini-rack', scene);

      miniPool = [];
      for (let i = 0; i < 12; i++) {
        const root = new TransformNode(`mini-pool-${i}`, scene);
        root.parent = rackRoot;
        buildBottleGlassGeometry(scene, root, `mini-g-${i}`, mats, null, 28);

        const slots: Mesh[] = [];
        for (let s = 0; s < 4; s++) {
          let seg: Mesh;
          if (s === 0) {
            seg = MeshBuilder.CreateLathe(
              `mini-slot-${i}-0`,
              {
                shape: [
                  new Vector3(0.001, BOTTLE_LIQUID_BASE_Y - 0.06, 0),
                  new Vector3(0.32, BOTTLE_LIQUID_BASE_Y - 0.045, 0),
                  new Vector3(BOTTLE_LIQUID_R - 0.025, BOTTLE_LIQUID_BASE_Y + 0.005, 0),
                  new Vector3(BOTTLE_LIQUID_R, BOTTLE_LIQUID_BASE_Y + 0.06, 0),
                  new Vector3(BOTTLE_LIQUID_R, BOTTLE_LIQUID_BASE_Y + BOTTLE_UNIT_H + 0.002, 0),
                  new Vector3(0.001, BOTTLE_LIQUID_BASE_Y + BOTTLE_UNIT_H + 0.002, 0),
                ],
                tessellation: 22,
                sideOrientation: Mesh.FRONTSIDE,
              },
              scene
            );
          } else {
            seg = MeshBuilder.CreateCylinder(
              `mini-slot-${i}-${s}`,
              { diameter: BOTTLE_LIQUID_R * 2, height: BOTTLE_UNIT_H + 0.004, tessellation: 22 },
              scene
            );
            seg.position.y = BOTTLE_LIQUID_BASE_Y + (s + 0.5) * BOTTLE_UNIT_H;
          }
          seg.parent = root;
          const h = mats.liquidShaders.get(LIQUID_COLORS[(i + s) % LIQUID_COLORS.length].id);
          if (h) seg.material = h.bodyMat;
          slots.push(seg);
        }

        const meniscus = createDiscMeniscus(`mini-meniscus-${i}`, BOTTLE_LIQUID_R - 0.004, 5, 22, scene);
        meniscus.parent = root;
        const em = mats.liquidShaders.get('emerald');
        if (em) meniscus.material = em.meniscusMat;

        miniPool.push({ root, slots, meniscus });
      }

      camera.position.set(0, 3.6, -12.5);
      camera.setTarget(new Vector3(0, 1.75, 0));
      scene.render();
      return true;
    } catch {
      return false;
    }
  };

  const renderLevelToCanvas = (
    target: HTMLCanvasElement,
    tubes: TubeState[],
    options?: MiniLevelRenderOptions
  ): boolean => {
    if (!ensureReady() || !scene || !camera || !mats || !rackRoot || !warmLight || !keyLight) {
      return false;
    }

    const total = Math.min(miniPool.length, tubes.length);
    const rows = total <= 6 ? 1 : 2;
    const row1Count = rows === 1 ? total : Math.ceil(total / 2);
    const row2Count = total - row1Count;
    const spacingX = total <= 5 ? 1.56 : total <= 8 ? 1.44 : 1.36;

    const hover = options?.hover ?? 0;
    const selected = Boolean(options?.selected);
    const yawOffset = options?.yawOffset ?? 0;

    for (let idx = 0; idx < miniPool.length; idx++) {
      const rig = miniPool[idx];
      if (idx >= total) {
        rig.root.setEnabled(false);
        continue;
      }
      rig.root.setEnabled(true);
      const tube = tubes[idx];
      const inRow2 = rows === 2 && idx >= row1Count;
      const countInRow = inRow2 ? row2Count : row1Count;
      const col = inRow2 ? idx - row1Count : idx;
      const x = (col - (countInRow - 1) / 2) * spacingX;
      const z = rows === 1 ? 0 : inRow2 ? 1.25 : -1.15;
      rig.root.position.set(x, inRow2 ? 0.34 : 0, z);

      for (let s = 0; s < 4; s++) {
        const seg = rig.slots[s];
        if (s < tube.length) {
          seg.isVisible = true;
          const h = mats.liquidShaders.get(tube[s]);
          if (h) seg.material = h.bodyMat;
        } else {
          seg.isVisible = false;
        }
      }

      if (tube.length > 0) {
        const topColor = tube[tube.length - 1];
        rig.meniscus.isVisible = true;
        rig.meniscus.position.y = BOTTLE_LIQUID_BASE_Y + tube.length * BOTTLE_UNIT_H + 0.001;
        const h = mats.liquidShaders.get(topColor);
        if (h) rig.meniscus.material = h.meniscusMat;
      } else {
        rig.meniscus.isVisible = false;
      }
    }

    const maxCols = Math.max(row1Count, row2Count);
    const dist = 6.2 + maxCols * 1.15 + (rows === 2 ? 1.6 : 0) - hover * 0.45;
    rackRoot.rotation.y = yawOffset + hover * 0.22;
    rackRoot.position.y = hover * 0.14;

    warmLight.intensity = 1.3 + hover * 0.8 + (selected ? 0.5 : 0);
    keyLight.intensity = 1.38 + hover * 0.3;

    camera.position.set(0, rows === 2 ? 3.9 : 3.2, -dist);
    camera.setTarget(new Vector3(0, rows === 2 ? 1.85 : 1.68, 0));

    for (const h of mats.liquidShaders.values()) {
      h.setWaveState(0.4, 0.005, 0);
    }

    scene.render();

    const ctx2d = target.getContext('2d');
    if (!ctx2d) return false;
    ctx2d.clearRect(0, 0, target.width, target.height);
    ctx2d.drawImage(offscreen, 0, 0, target.width, target.height);
    return true;
  };

  return {
    renderLevelToCanvas,
    onReady: (cb: () => void) => {
      if (ensureReady() && scene) {
        scene.executeWhenReady(cb);
      }
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      mats?.disposableMats.forEach((m) => m.dispose());
      mats?.disposableTex.forEach((t) => t.dispose());
      if (mats) {
        for (const h of mats.liquidShaders.values()) {
          h.dispose();
        }
      }
      envCube?.dispose();
      scene?.dispose();
      engine?.dispose();
    },
  };
}
