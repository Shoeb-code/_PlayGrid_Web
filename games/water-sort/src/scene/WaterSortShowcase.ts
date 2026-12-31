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
  RawTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { generatePbrTextureSet } from '@playgrid/game-sdk';
import { LIQUID_COLORS, type LiquidColorId, type TubeState } from '../types.js';
import { createCrystalLabCubeTexture } from './WaterSortScene.js';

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

interface LiquidMaterialPalette {
  glassOuter: PBRMaterial;
  glassInner: PBRMaterial;
  glassRim: PBRMaterial;
  liquids: Map<LiquidColorId, PBRMaterial>;
  linearColors: Map<LiquidColorId, Color3>;
  disposables: Material[];
  textures: Texture[];
}

function buildLabPalette(scene: Scene, withMicroNormal: boolean): LiquidMaterialPalette {
  const disposables: Material[] = [];
  const textures: Texture[] = [];

  let microNormal: RawTexture | null = null;
  if (withMicroNormal) {
    try {
      const pbrGlass = generatePbrTextureSet('platform-brushed-alloy', 64);
      microNormal = RawTexture.CreateRGBATexture(
        pbrGlass.normalRgba,
        pbrGlass.resolution,
        pbrGlass.resolution,
        scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE
      );
      microNormal.wrapU = Texture.WRAP_ADDRESSMODE;
      microNormal.wrapV = Texture.WRAP_ADDRESSMODE;
      microNormal.gammaSpace = false;
      microNormal.level = 0.14;
      textures.push(microNormal);
    } catch {
      microNormal = null;
    }
  }

  const glassOuter = new PBRMaterial('ws-show-glass-outer', scene);
  glassOuter.albedoColor = new Color3(0.46, 0.56, 0.68);
  glassOuter.metallic = 0.14;
  glassOuter.roughness = 0.018;
  glassOuter.alpha = 0.095;
  glassOuter.indexOfRefraction = 1.54;
  glassOuter.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glassOuter.separateCullingPass = true;
  glassOuter.backFaceCulling = true;
  glassOuter.clearCoat.isEnabled = true;
  glassOuter.clearCoat.intensity = 1.0;
  glassOuter.clearCoat.roughness = 0.015;
  if (microNormal) glassOuter.bumpTexture = microNormal;
  glassOuter.emissiveColor = Color3.Black();
  disposables.push(glassOuter);

  const glassInner = new PBRMaterial('ws-show-glass-inner', scene);
  glassInner.albedoColor = new Color3(0.3, 0.4, 0.52);
  glassInner.metallic = 0.04;
  glassInner.roughness = 0.04;
  glassInner.alpha = 0.03;
  glassInner.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glassInner.backFaceCulling = false;
  glassInner.emissiveColor = Color3.Black();
  disposables.push(glassInner);

  const glassRim = new PBRMaterial('ws-show-glass-rim', scene);
  glassRim.albedoColor = new Color3(0.74, 0.84, 0.94);
  glassRim.metallic = 0.16;
  glassRim.roughness = 0.02;
  glassRim.alpha = 0.34;
  glassRim.indexOfRefraction = 1.56;
  glassRim.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glassRim.clearCoat.isEnabled = true;
  glassRim.clearCoat.intensity = 1.0;
  glassRim.clearCoat.roughness = 0.015;
  glassRim.emissiveColor = Color3.Black();
  disposables.push(glassRim);

  const liquids = new Map<LiquidColorId, PBRMaterial>();
  const linearColors = new Map<LiquidColorId, Color3>();

  for (const c of LIQUID_COLORS) {
    const lin = Color3.FromHexString(c.hex).toLinearSpace();
    linearColors.set(c.id, lin);
    const mat = new PBRMaterial(`ws-show-liq-${c.id}`, scene);
    mat.albedoColor = lin.scale(1.06);
    mat.emissiveColor = lin.scale(0.32);
    mat.metallic = 0.04;
    mat.roughness = 0.085;
    mat.alpha = 0.975;
    mat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.96;
    mat.clearCoat.roughness = 0.03;
    liquids.set(c.id, mat);
    disposables.push(mat);
  }

  return { glassOuter, glassInner, glassRim, liquids, linearColors, disposables, textures };
}

function buildShowcaseBottle(
  scene: Scene,
  parent: TransformNode,
  name: string,
  palette: LiquidMaterialPalette,
  shadowGen: ShadowGenerator | null,
  tube: TubeState
): { root: TransformNode; meniscus: Mesh | null } {
  const OUTER_R = 0.54;
  const INNER_R = 0.47;
  const LIQ_R = 0.446;
  const UNIT_H = 0.54;
  const BASE_Y = 0.26;
  const RIM_Y = 3.48;

  const root = new TransformNode(name, scene);
  root.parent = parent;

  // Hollow borosilicate outer profile
  const outerProfile: Vector3[] = [
    new Vector3(0.001, 0.02, 0),
    new Vector3(0.24, 0.028, 0),
    new Vector3(0.41, 0.075, 0),
    new Vector3(0.51, 0.175, 0),
    new Vector3(OUTER_R, 0.3, 0),
    new Vector3(OUTER_R, 2.74, 0),
    new Vector3(OUTER_R - 0.055, 2.94, 0),
    new Vector3(OUTER_R - 0.07, 3.32, 0),
    new Vector3(OUTER_R + 0.032, RIM_Y, 0),
    new Vector3(OUTER_R + 0.068, RIM_Y + 0.028, 0),
  ];
  const outerShell = MeshBuilder.CreateLathe(
    `${name}-outer`,
    { shape: outerProfile, tessellation: 28, sideOrientation: Mesh.DOUBLESIDE },
    scene
  );
  outerShell.material = palette.glassOuter;
  outerShell.parent = root;
  outerShell.isPickable = false;
  if (shadowGen) shadowGen.addShadowCaster(outerShell, false);

  const innerProfile: Vector3[] = [
    new Vector3(0.001, 0.145, 0),
    new Vector3(0.28, 0.155, 0),
    new Vector3(0.43, 0.215, 0),
    new Vector3(INNER_R, 0.31, 0),
    new Vector3(INNER_R, 2.73, 0),
    new Vector3(INNER_R - 0.05, 2.93, 0),
    new Vector3(INNER_R - 0.052, RIM_Y - 0.03, 0),
  ];
  const innerShell = MeshBuilder.CreateLathe(
    `${name}-inner`,
    { shape: innerProfile, tessellation: 24, sideOrientation: Mesh.DOUBLESIDE },
    scene
  );
  innerShell.material = palette.glassInner;
  innerShell.parent = root;
  innerShell.isPickable = false;

  const lip = MeshBuilder.CreateTorus(
    `${name}-lip`,
    { diameter: (OUTER_R + 0.048) * 2, thickness: 0.056, tessellation: 28 },
    scene
  );
  lip.position.y = RIM_Y + 0.015;
  lip.material = palette.glassRim;
  lip.parent = root;
  lip.isPickable = false;

  // Group contiguous same-color layers into seamless fluid columns
  let slot = 0;
  let topColor: LiquidColorId | null = null;
  while (slot < tube.length) {
    const color = tube[slot];
    let runLen = 1;
    while (slot + runLen < tube.length && tube[slot + runLen] === color) {
      runLen += 1;
    }
    const mat = palette.liquids.get(color);
    if (mat) {
      const h = runLen * UNIT_H;
      if (slot === 0) {
        const seg = MeshBuilder.CreateLathe(
          `${name}-run-${slot}`,
          {
            shape: [
              new Vector3(0.001, BASE_Y - 0.08, 0),
              new Vector3(LIQ_R * 0.7, BASE_Y - 0.072, 0),
              new Vector3(LIQ_R * 0.96, BASE_Y - 0.015, 0),
              new Vector3(LIQ_R, BASE_Y + 0.05, 0),
              new Vector3(LIQ_R, BASE_Y + h, 0),
              new Vector3(0.001, BASE_Y + h, 0),
            ],
            tessellation: 24,
            sideOrientation: Mesh.DOUBLESIDE,
          },
          scene
        );
        seg.material = mat;
        seg.parent = root;
        seg.isPickable = false;
      } else {
        const seg = MeshBuilder.CreateCylinder(
          `${name}-run-${slot}`,
          { diameter: LIQ_R * 2, height: h + 0.004, tessellation: 24 },
          scene
        );
        seg.position.y = BASE_Y + (slot + runLen * 0.5) * UNIT_H;
        seg.material = mat;
        seg.parent = root;
        seg.isPickable = false;
      }
      topColor = color;
    }
    slot += runLen;
  }

  let meniscus: Mesh | null = null;
  if (topColor) {
    const mMat = palette.liquids.get(topColor);
    if (mMat) {
      meniscus = MeshBuilder.CreateDisc(
        `${name}-meniscus`,
        { radius: LIQ_R * 0.985, tessellation: 24 },
        scene
      );
      meniscus.rotation.x = Math.PI / 2;
      meniscus.position.y = BASE_Y + tube.length * UNIT_H + 0.003;
      meniscus.material = mMat;
      meniscus.parent = root;
      meniscus.isPickable = false;
    }
  }

  return { root, meniscus };
}

/**
 * Hero live Babylon.js 3D laboratory viewer with 6 borosilicate glass vessels
 * and a continuous arched jewel-liquid pour stream + pointer drag inspection.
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
    scene.clearColor = new Color4(0.031, 0.035, 0.043, 1.0);
    scene.imageProcessingConfiguration.toneMappingEnabled = true;
    scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure = 1.06;
    scene.imageProcessingConfiguration.contrast = 1.12;

    envCube = createCrystalLabCubeTexture(scene);
    if (envCube) {
      scene.environmentTexture = envCube;
      scene.environmentIntensity = 1.18;
    }

    const camera = new FreeCamera('ws-hero-cam', new Vector3(0, 3.85, -10.8), scene);
    camera.fov = 0.52;
    camera.minZ = 0.1;
    camera.maxZ = 60;
    camera.setTarget(new Vector3(0, 1.95, 0));

    const hemi = new HemisphericLight('ws-hero-hemi', new Vector3(0, 1, -0.15), scene);
    hemi.intensity = 0.56;
    hemi.diffuse = new Color3(0.9, 0.93, 1.0);
    hemi.groundColor = new Color3(0.16, 0.1, 0.07);

    const key = new DirectionalLight('ws-hero-key', new Vector3(-0.36, -0.74, 0.52), scene);
    key.position = new Vector3(9, 16, -9);
    key.diffuse = new Color3(1.0, 0.96, 0.91);
    key.intensity = 1.42;

    const rim = new DirectionalLight('ws-hero-rim', new Vector3(0.32, -0.25, -0.9), scene);
    rim.position = new Vector3(-7, 8, 12);
    rim.diffuse = new Color3(0.7, 0.86, 1.0);
    rim.specular = new Color3(0.28, 0.34, 0.44);
    rim.intensity = 0.88;

    const copperLight = new PointLight('ws-hero-copper', new Vector3(0, 3.2, 6.2), scene);
    copperLight.diffuse = new Color3(0.88, 0.49, 0.28);
    copperLight.intensity = 1.65;
    copperLight.range = 18;

    const shadowGen = new ShadowGenerator(1024, key);
    shadowGen.useBlurExponentialShadowMap = true;
    shadowGen.blurKernel = 12;
    shadowGen.forceBackFacesOnly = true;

    const palette = buildLabPalette(scene, true);

    // Matte dark obsidian laboratory platter + brushed copper rim bezel (zero white glare)
    const stageRoot = new TransformNode('ws-hero-stage', scene);
    const orbitPivot = new TransformNode('ws-hero-orbit', scene);
    orbitPivot.parent = stageRoot;

    const platterMat = new PBRMaterial('ws-hero-platter-mat', scene);
    platterMat.albedoColor = Color3.FromHexString('#11100F').toLinearSpace();
    platterMat.metallic = 0.08;
    platterMat.roughness = 0.86;
    palette.disposables.push(platterMat);

    const copperMat = new PBRMaterial('ws-hero-copper-mat', scene);
    copperMat.albedoColor = Color3.FromHexString('#A75A32').toLinearSpace();
    copperMat.metallic = 0.88;
    copperMat.roughness = 0.28;
    palette.disposables.push(copperMat);

    const platter = MeshBuilder.CreateCylinder(
      'ws-hero-platter',
      { diameter: 11.4, height: 0.26, tessellation: 56 },
      scene
    );
    platter.position.y = -0.14;
    platter.material = platterMat;
    platter.receiveShadows = true;
    platter.parent = orbitPivot;

    const platterRim = MeshBuilder.CreateTorus(
      'ws-hero-platter-rim',
      { diameter: 11.44, thickness: 0.085, tessellation: 64 },
      scene
    );
    platterRim.position.y = -0.02;
    platterRim.material = copperMat;
    platterRim.parent = orbitPivot;

    // 5 upright showcase vessels + 1 elevated tilted pouring vessel
    const uprightConfigs: Array<{ x: number; z: number; tube: TubeState }> = [
      { x: -3.55, z: 0.55, tube: ['emerald', 'emerald', 'teal', 'teal'] },
      { x: -1.85, z: -0.25, tube: ['azure', 'azure', 'violet'] },
      { x: 0.52, z: -0.45, tube: ['crimson', 'crimson', 'crimson'] },
      { x: 2.25, z: -0.12, tube: ['amber', 'amber', 'magenta', 'magenta'] },
      { x: 3.85, z: 0.68, tube: ['teal', 'emerald', 'azure'] },
    ];

    const vesselRigs = uprightConfigs.map((cfg, idx) => {
      const coaster = MeshBuilder.CreateTorus(
        `ws-hero-coaster-${idx}`,
        { diameter: 1.24, thickness: 0.045, tessellation: 32 },
        scene!
      );
      coaster.position.set(cfg.x, 0.005, cfg.z);
      coaster.material = copperMat;
      coaster.parent = orbitPivot;

      const built = buildShowcaseBottle(
        scene!,
        orbitPivot,
        `ws-hero-bottle-${idx}`,
        palette,
        shadowGen,
        cfg.tube
      );
      built.root.position.set(cfg.x, 0, cfg.z);
      return built;
    });

    // Elevated pouring crystal bottle pouring continuously into bottle #2 (index 2 at x = 0.52, z = -0.45)
    const pourPivot = new TransformNode('ws-hero-pour-pivot', scene);
    pourPivot.parent = orbitPivot;
    pourPivot.position.set(-0.62, 3.72, -0.45);
    pourPivot.rotation.z = -0.84;

    const pourVessel = buildShowcaseBottle(
      scene,
      pourPivot,
      'ws-hero-pour-src',
      palette,
      shadowGen,
      ['amber', 'amber', 'crimson', 'crimson']
    );
    pourVessel.root.position.set(0, -2.55, 0);
    if (pourVessel.meniscus) {
      pourVessel.meniscus.rotation.z = 0.72;
    }

    // Smooth curved Ruby pouring stream mesh connecting lip to receiver
    const rubyCol = palette.linearColors.get('crimson') ?? new Color3(0.82, 0.08, 0.22);
    const streamMat = new PBRMaterial('ws-hero-stream-mat', scene);
    streamMat.albedoColor = rubyCol;
    streamMat.emissiveColor = rubyCol.scale(0.28);
    streamMat.metallic = 0.02;
    streamMat.roughness = 0.05;
    streamMat.alpha = 0.94;
    streamMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    streamMat.clearCoat.isEnabled = true;
    streamMat.clearCoat.intensity = 1.0;
    streamMat.clearCoat.roughness = 0.02;
    palette.disposables.push(streamMat);

    const buildStreamPoints = (t: number): Vector3[] => {
      const start = new Vector3(-0.08, 4.16, -0.45);
      const end = new Vector3(0.52, 1.88, -0.45);
      const ctrl = new Vector3(0.32, 3.94, -0.45);
      const pts: Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const omt = 1 - u;
        const p = start
          .scale(omt * omt)
          .add(ctrl.scale(2 * omt * u))
          .add(end.scale(u * u));
        p.x += Math.sin(u * Math.PI * 3.5 - t * 9) * 0.016 * Math.sin(u * Math.PI);
        pts.push(p);
      }
      return pts;
    };

    const streamMesh = MeshBuilder.CreateTube(
      'ws-hero-stream',
      {
        path: buildStreamPoints(0),
        radius: 0.058,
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
    rippleMat.emissiveColor = rubyCol.scale(0.85);
    rippleMat.alpha = 0.65;
    palette.disposables.push(rippleMat);

    const rippleRing = MeshBuilder.CreateTorus(
      'ws-hero-ripple',
      { diameter: 0.44, thickness: 0.036, tessellation: 24 },
      scene
    );
    rippleRing.material = rippleMat;
    rippleRing.position.set(0.52, 1.9, -0.45);
    rippleRing.parent = orbitPivot;

    try {
      pipeline = new DefaultRenderingPipeline('wsHeroPost', false, scene, [camera]);
      pipeline.fxaaEnabled = true;
      pipeline.samples = 4;
      pipeline.bloomEnabled = true;
      pipeline.bloomThreshold = 1.14;
      pipeline.bloomWeight = 0.08;
      pipeline.bloomKernel = 24;
    } catch {
      pipeline = null;
    }

    // Explicit pointer-drag horizontal/vertical inspect ONLY (no hover wobble)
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
      camera.position.set(0, 3.85 + dragPitch * 2.2, -10.8);
      camera.setTarget(new Vector3(0, 1.92, 0));

      // Gentle pour breathing + stream pulse + receiving ripple
      pourPivot.rotation.z = -0.84 + Math.sin(elapsed * 1.8) * 0.024;
      pourPivot.position.y = 3.72 + Math.sin(elapsed * 1.8) * 0.04;

      MeshBuilder.CreateTube(
        'ws-hero-stream',
        {
          path: buildStreamPoints(elapsed),
          radius: 0.056 + Math.sin(elapsed * 6.5) * 0.005,
          tessellation: 14,
          cap: Mesh.CAP_ALL,
          instance: streamMesh,
        },
        scene
      );

      const pulse = (elapsed * 1.9) % 1;
      const rScale = 0.52 + pulse * 1.25;
      rippleRing.scaling.set(rScale, 1, rScale);
      rippleMat.alpha = (1 - pulse) * 0.72;

      const receiverMeniscus = vesselRigs[2]?.meniscus;
      if (receiverMeniscus) {
        receiverMeniscus.position.y = 1.883 + Math.sin(elapsed * 6.2) * 0.012;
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
        palette.disposables.forEach((m) => m.dispose());
        palette.textures.forEach((t) => t.dispose());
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

/**
 * Shared single-Engine offscreen Babylon.js renderer for landing-page 3D Level Selection cards.
 * Keeps total active WebGL contexts minimal (only 1 context serves all level cards).
 */
export function createWaterSortMiniLevelsRenderer(): MiniLevelsRendererHandle {
  let disposed = false;
  const offscreen = document.createElement('canvas');
  offscreen.width = 460;
  offscreen.height = 290;

  let engine: Engine | null = null;
  let scene: Scene | null = null;
  let camera: FreeCamera | null = null;
  let copperLight: PointLight | null = null;
  let keyLight: DirectionalLight | null = null;
  let palette: LiquidMaterialPalette | null = null;
  let envCube: RawCubeTexture | null = null;
  let rackRoot: TransformNode | null = null;

  interface MiniBottleRig {
    root: TransformNode;
    slots: Mesh[];
    meniscus: Mesh;
  }
  let miniPool: MiniBottleRig[] = [];
  const MINI_LIQ_BASE_Y = 0.26;
  const MINI_UNIT_H = 0.54;

  const ensureReady = (): boolean => {
    if (disposed) return false;
    if (engine && scene && camera && palette && rackRoot) return true;

    try {
      engine = new Engine(offscreen, true, {
        preserveDrawingBuffer: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      scene = new Scene(engine);
      scene.clearColor = new Color4(0.043, 0.04, 0.038, 1.0);
      scene.imageProcessingConfiguration.toneMappingEnabled = true;
      scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
      scene.imageProcessingConfiguration.exposure = 1.08;
      scene.imageProcessingConfiguration.contrast = 1.12;

      envCube = createCrystalLabCubeTexture(scene);
      if (envCube) {
        scene.environmentTexture = envCube;
        scene.environmentIntensity = 1.15;
      }

      camera = new FreeCamera('ws-mini-cam', new Vector3(0, 3.8, -11.5), scene);
      camera.fov = 0.56;
      camera.minZ = 0.1;
      camera.maxZ = 50;

      const hemi = new HemisphericLight('ws-mini-hemi', new Vector3(0, 1, -0.1), scene);
      hemi.intensity = 0.62;
      hemi.diffuse = new Color3(0.92, 0.94, 1.0);
      hemi.groundColor = new Color3(0.18, 0.11, 0.08);

      keyLight = new DirectionalLight('ws-mini-key', new Vector3(-0.35, -0.75, 0.52), scene);
      keyLight.position = new Vector3(8, 14, -8);
      keyLight.diffuse = new Color3(1.0, 0.96, 0.9);
      keyLight.intensity = 1.45;

      copperLight = new PointLight('ws-mini-copper', new Vector3(0, 3.2, 5), scene);
      copperLight.diffuse = new Color3(0.92, 0.54, 0.3);
      copperLight.intensity = 1.35;
      copperLight.range = 18;

      palette = buildLabPalette(scene, false);

      const deckMat = new PBRMaterial('ws-mini-deck', scene);
      deckMat.albedoColor = Color3.FromHexString('#11100F').toLinearSpace();
      deckMat.metallic = 0.08;
      deckMat.roughness = 0.86;
      palette.disposables.push(deckMat);

      const deck = MeshBuilder.CreateBox('ws-mini-deck-box', { width: 16, height: 0.28, depth: 8 }, scene);
      deck.position.set(0, -0.15, 0);
      deck.material = deckMat;

      rackRoot = new TransformNode('ws-mini-rack', scene);

      const OUTER_R = 0.54;
      const INNER_R = 0.47;
      const LIQ_R = 0.446;
      const RIM_Y = 3.48;

      const outerProfile: Vector3[] = [
        new Vector3(0.001, 0.02, 0),
        new Vector3(0.24, 0.028, 0),
        new Vector3(0.41, 0.075, 0),
        new Vector3(0.51, 0.175, 0),
        new Vector3(OUTER_R, 0.3, 0),
        new Vector3(OUTER_R, 2.74, 0),
        new Vector3(OUTER_R - 0.055, 2.94, 0),
        new Vector3(OUTER_R - 0.07, 3.32, 0),
        new Vector3(OUTER_R + 0.032, RIM_Y, 0),
        new Vector3(OUTER_R + 0.068, RIM_Y + 0.028, 0),
      ];
      const innerProfile: Vector3[] = [
        new Vector3(0.001, 0.145, 0),
        new Vector3(0.28, 0.155, 0),
        new Vector3(0.43, 0.215, 0),
        new Vector3(INNER_R, 0.31, 0),
        new Vector3(INNER_R, 2.73, 0),
        new Vector3(INNER_R - 0.05, 2.93, 0),
        new Vector3(INNER_R - 0.052, RIM_Y - 0.03, 0),
      ];

      miniPool = [];
      for (let i = 0; i < 12; i++) {
        const root = new TransformNode(`mini-pool-${i}`, scene);
        root.parent = rackRoot;

        const outerShell = MeshBuilder.CreateLathe(
          `mini-outer-${i}`,
          { shape: outerProfile, tessellation: 24, sideOrientation: Mesh.DOUBLESIDE },
          scene
        );
        outerShell.material = palette.glassOuter;
        outerShell.parent = root;
        outerShell.alphaIndex = 2;

        const innerShell = MeshBuilder.CreateLathe(
          `mini-inner-${i}`,
          { shape: innerProfile, tessellation: 20, sideOrientation: Mesh.DOUBLESIDE },
          scene
        );
        innerShell.material = palette.glassInner;
        innerShell.parent = root;
        innerShell.alphaIndex = 1;

        const lip = MeshBuilder.CreateTorus(
          `mini-lip-${i}`,
          { diameter: (OUTER_R + 0.048) * 2, thickness: 0.056, tessellation: 24 },
          scene
        );
        lip.position.y = RIM_Y + 0.015;
        lip.material = palette.glassRim;
        lip.parent = root;
        lip.alphaIndex = 3;

        const slots: Mesh[] = [];
        for (let s = 0; s < 4; s++) {
          let seg: Mesh;
          if (s === 0) {
            seg = MeshBuilder.CreateLathe(
              `mini-slot-${i}-0`,
              {
                shape: [
                  new Vector3(0.001, MINI_LIQ_BASE_Y - 0.08, 0),
                  new Vector3(LIQ_R * 0.7, MINI_LIQ_BASE_Y - 0.072, 0),
                  new Vector3(LIQ_R * 0.96, MINI_LIQ_BASE_Y - 0.015, 0),
                  new Vector3(LIQ_R, MINI_LIQ_BASE_Y + 0.05, 0),
                  new Vector3(LIQ_R, MINI_LIQ_BASE_Y + MINI_UNIT_H + 0.002, 0),
                  new Vector3(0.001, MINI_LIQ_BASE_Y + MINI_UNIT_H + 0.002, 0),
                ],
                tessellation: 22,
                sideOrientation: Mesh.DOUBLESIDE,
              },
              scene
            );
          } else {
            seg = MeshBuilder.CreateCylinder(
              `mini-slot-${i}-${s}`,
              { diameter: LIQ_R * 2, height: MINI_UNIT_H + 0.004, tessellation: 22 },
              scene
            );
            seg.position.y = MINI_LIQ_BASE_Y + (s + 0.5) * MINI_UNIT_H;
          }
          seg.parent = root;
          seg.material = palette.liquids.get(LIQUID_COLORS[(i + s) % LIQUID_COLORS.length].id) ?? null;
          slots.push(seg);
        }

        const meniscus = MeshBuilder.CreateDisc(
          `mini-meniscus-${i}`,
          { radius: LIQ_R * 0.985, tessellation: 22 },
          scene
        );
        meniscus.rotation.x = Math.PI / 2;
        meniscus.parent = root;
        meniscus.material = palette.liquids.get('emerald') ?? null;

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
    if (!ensureReady() || !scene || !camera || !palette || !rackRoot || !copperLight || !keyLight) {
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
          seg.material = palette.liquids.get(tube[s]) ?? null;
        } else {
          seg.isVisible = false;
        }
      }

      if (tube.length > 0) {
        const topColor = tube[tube.length - 1];
        rig.meniscus.isVisible = true;
        rig.meniscus.position.y = MINI_LIQ_BASE_Y + tube.length * MINI_UNIT_H + 0.003;
        rig.meniscus.material = palette.liquids.get(topColor) ?? null;
      } else {
        rig.meniscus.isVisible = false;
      }
    }

    const maxCols = Math.max(row1Count, row2Count);
    const dist = 6.2 + maxCols * 1.15 + (rows === 2 ? 1.6 : 0) - hover * 0.45;
    rackRoot.rotation.y = yawOffset + hover * 0.22;
    rackRoot.position.y = hover * 0.14;

    copperLight.intensity = 1.2 + hover * 0.9 + (selected ? 0.6 : 0);
    keyLight.intensity = 1.4 + hover * 0.35;

    camera.position.set(0, rows === 2 ? 3.9 : 3.2, -dist);
    camera.setTarget(new Vector3(0, rows === 2 ? 1.85 : 1.68, 0));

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
      palette?.disposables.forEach((m) => m.dispose());
      palette?.textures.forEach((t) => t.dispose());
      envCube?.dispose();
      scene?.dispose();
      engine?.dispose();
    },
  };
}
