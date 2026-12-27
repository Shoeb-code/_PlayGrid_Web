import {
  Color3,
  Color4,
  Constants,
  DirectionalLight,
  Engine,
  FreeCamera,
  HemisphericLight,
  ImageProcessingConfiguration,
  MeshBuilder,
  PBRMaterial,
  RawCubeTexture,
  Scene,
  ShadowGenerator,
  Vector3,
} from '@babylonjs/core';
import { createPlayGridStudioHdrCubeData } from '@playgrid/game-sdk';
import { createSportsCarMesh } from './VehicleRenderer.js';
import type { CarSkin } from '../types.js';

const HERO_COPPER_SKIN: CarSkin = {
  id: 'copper-gt',
  name: 'PlayGrid Copper GT',
  bodyHex: '#9C4B24',
  accentHex: '#C97B4B',
  roughness: 0.16,
  metalness: 0.78,
  unlockXp: 0,
};

export interface ShowcaseViewerOptions {
  reducedMotion?: boolean;
  onDragStateChange?: (dragging: boolean) => void;
}

/**
 * Mounts an isolated interactive 3D Babylon.js showcase viewer for the Apex Circuit supercar.
 * Camera rotation happens strictly via explicit pointer drag (no hover parallax).
 */
export function mountApexShowcaseViewer(
  canvas: HTMLCanvasElement,
  options: ShowcaseViewerOptions = {}
): () => void {
  const { reducedMotion = false, onDragStateChange } = options;
  let disposed = false;
  let engine: Engine | null = null;
  let scene: Scene | null = null;

  try {
    engine = new Engine(canvas, true, {
      alpha: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    scene = new Scene(engine);
    scene.clearColor = new Color4(0, 0, 0, 0);

    if (scene.imageProcessingConfiguration) {
      scene.imageProcessingConfiguration.toneMappingEnabled = true;
      scene.imageProcessingConfiguration.toneMappingType =
        ImageProcessingConfiguration.TONEMAPPING_ACES;
      scene.imageProcessingConfiguration.exposure = 1.15;
      scene.imageProcessingConfiguration.contrast = 1.12;
    }

    const faces = createPlayGridStudioHdrCubeData(32);
    const cubeTex = new RawCubeTexture(
      scene,
      faces,
      32,
      Constants.TEXTUREFORMAT_RGBA,
      Constants.TEXTURETYPE_UNSIGNED_INT,
      false,
      false,
      Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
    );
    scene.environmentTexture = cubeTex;
    scene.environmentIntensity = 1.4;

    const hemi = new HemisphericLight('inspectHemi', new Vector3(0.2, 1, 0.3), scene);
    hemi.intensity = 1.1;
    hemi.diffuse = new Color3(0.95, 0.96, 1);
    hemi.groundColor = new Color3(0.18, 0.11, 0.08);

    const key = new DirectionalLight('inspectKey', new Vector3(-0.55, -0.75, -0.45), scene);
    key.position = new Vector3(7, 11, 8);
    key.intensity = 2.3;
    key.diffuse = new Color3(1.0, 0.96, 0.92);

    const rim = new DirectionalLight('inspectRim', new Vector3(0.65, -0.35, 0.65), scene);
    rim.position = new Vector3(-8, 5, -6);
    rim.intensity = 2.0;
    rim.diffuse = new Color3(1.0, 0.58, 0.32);

    const shadowGen = new ShadowGenerator(512, key);
    shadowGen.useBlurExponentialShadowMap = true;
    shadowGen.blurKernel = 10;

    const pedestal = MeshBuilder.CreateCylinder(
      'inspectDeck',
      { diameter: 6.4, height: 0.14, tessellation: 40 },
      scene
    );
    pedestal.position.y = -0.07;
    const deckMat = new PBRMaterial('inspectDeckMat', scene);
    deckMat.albedoColor = new Color3(0.06, 0.06, 0.075);
    deckMat.metallic = 0.35;
    deckMat.roughness = 0.52;
    pedestal.material = deckMat;
    pedestal.receiveShadows = true;

    const car = createSportsCarMesh(
      scene,
      'inspectCar',
      HERO_COPPER_SKIN,
      shadowGen,
      false,
      'supercar'
    );
    car.root.position.set(0, 0.02, 0);
    car.setLights(true, false);
    for (const fp of car.frontSteerPivots) fp.rotation.y = 0.22;

    let orbitYaw = 0.72;
    let orbitPitch = 0.24;
    const radius = 5.65;
    const cam = new FreeCamera('inspectCam', new Vector3(3.6, 1.5, 4.3), scene);
    cam.fov = 0.62;
    scene.activeCamera = cam;

    const updateCam = () => {
      cam.position.set(
        Math.sin(orbitYaw) * Math.cos(orbitPitch) * radius,
        0.35 + Math.sin(orbitPitch) * radius,
        Math.cos(orbitYaw) * Math.cos(orbitPitch) * radius
      );
      cam.setTarget(new Vector3(0, 0.56, 0));
    };
    updateCam();

    let dragActive = false;
    let lastX = 0;
    let lastY = 0;
    let elapsed = 0;

    const onDown = (e: PointerEvent) => {
      dragActive = true;
      lastX = e.clientX;
      lastY = e.clientY;
      onDragStateChange?.(true);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragActive) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      orbitYaw -= dx * 0.008;
      orbitPitch = Math.max(0.08, Math.min(0.62, orbitPitch + dy * 0.004));
      updateCam();
    };
    const onUp = () => {
      if (dragActive) {
        dragActive = false;
        onDragStateChange?.(false);
      }
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const resizeObs = new ResizeObserver(() => engine?.resize());
    resizeObs.observe(canvas);

    engine.runRenderLoop(() => {
      if (disposed || !scene || !engine) return;
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
      elapsed += dt;
      if (!reducedMotion) {
        car.chassisPivot.position.y = Math.sin(elapsed * 2.1) * 0.012;
      }
      scene.render();
    });

    return () => {
      disposed = true;
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      resizeObs.disconnect();
      car.dispose();
      cubeTex.dispose();
      scene?.dispose();
      engine?.dispose();
    };
  } catch {
    return () => undefined;
  }
}
