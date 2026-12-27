import {
  ArcRotateCamera,
  Color3,
  Color4,
  Constants,
  DirectionalLight,
  Engine,
  HemisphericLight,
  ImageProcessingConfiguration,
  MeshBuilder,
  PBRMaterial,
  RawCubeTexture,
  RawTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  Vector3,
} from '@babylonjs/core';
import { generatePbrTextureSet } from '@playgrid/game-sdk';
import { RobotController } from './RobotController.js';
import type { BalanceTelemetry, RobotPhysicsState } from '../types.js';

export interface RobotShowcaseOptions {
  reducedMotion?: boolean;
  onDragStateChange?: (dragging: boolean) => void;
}

function createStudioCube(scene: Scene, size = 32): RawCubeTexture {
  const mkFace = (top: [number, number, number], bot: [number, number, number]) => {
    const buf = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const v = y / (size - 1);
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        buf[i] = Math.round(top[0] * (1 - v) + bot[0] * v);
        buf[i + 1] = Math.round(top[1] * (1 - v) + bot[1] * v);
        buf[i + 2] = Math.round(top[2] * (1 - v) + bot[2] * v);
        buf[i + 3] = 255;
      }
    }
    return buf;
  };
  const px = mkFace([78, 92, 118], [168, 116, 78]);
  const py = mkFace([110, 128, 158], [110, 128, 158]);
  const ny = mkFace([36, 30, 26], [36, 30, 26]);
  return new RawCubeTexture(
    scene,
    [px, px, py, ny, px, px],
    size,
    Constants.TEXTUREFORMAT_RGBA,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
    true,
    false,
    Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
  );
}

/**
 * Mounts a live interactive Babylon.js 3D showcase of the Robot Balance 3D character
 * balancing atop an industrial girder beam under studio copper lighting.
 */
export function mountRobotShowcaseViewer(
  canvas: HTMLCanvasElement,
  options: RobotShowcaseOptions = {}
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
      scene.imageProcessingConfiguration.exposure = 1.08;
      scene.imageProcessingConfiguration.contrast = 1.08;
    }

    scene.environmentTexture = createStudioCube(scene, 32);
    scene.environmentIntensity = 1.15;

    const hemi = new HemisphericLight('rbShowHemi', new Vector3(0.2, 1, 0.3), scene);
    hemi.intensity = 0.95;
    hemi.diffuse = new Color3(0.95, 0.96, 1.0);
    hemi.groundColor = new Color3(0.24, 0.14, 0.08);

    const key = new DirectionalLight('rbShowKey', new Vector3(-0.55, -0.82, 0.45), scene);
    key.position = new Vector3(5, 8, -5);
    key.intensity = 1.7;
    key.diffuse = new Color3(1.0, 0.93, 0.86);

    const rim = new DirectionalLight('rbShowRim', new Vector3(0.65, -0.35, -0.65), scene);
    rim.intensity = 0.95;
    rim.diffuse = new Color3(0.98, 0.62, 0.38);

    const sg = new ShadowGenerator(1024, key);
    sg.useBlurExponentialShadowMap = true;
    sg.blurKernel = 8;

    // Industrial steel balancing beam plinth beneath the robot
    const beamPbr = generatePbrTextureSet('platform-brushed-alloy', 64);
    const beamNorm = RawTexture.CreateRGBATexture(beamPbr.normalRgba, 64, 64, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    beamNorm.gammaSpace = false;
    const beamOrm = RawTexture.CreateRGBATexture(beamPbr.ormRgba, 64, 64, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    beamOrm.gammaSpace = false;

    const beamMat = new PBRMaterial('rbShowBeamMat', scene);
    beamMat.albedoColor = new Color3(0.22, 0.24, 0.28);
    beamMat.metallic = 0.82;
    beamMat.roughness = 0.32;
    beamMat.bumpTexture = beamNorm;
    beamMat.metallicTexture = beamOrm;
    beamMat.useRoughnessFromMetallicTextureAlpha = false;
    beamMat.useRoughnessFromMetallicTextureGreen = true;
    beamMat.useMetallnessFromMetallicTextureBlue = true;
    beamMat.useAmbientOcclusionFromMetallicTextureRed = true;

    const stripMat = new StandardMaterial('rbShowCopperLine', scene);
    stripMat.diffuseColor = new Color3(0.75, 0.38, 0.2);
    stripMat.emissiveColor = new Color3(0.45, 0.2, 0.08);

    const beamTop = MeshBuilder.CreateBox('rbShowBeamTop', { width: 1.05, height: 0.24, depth: 5.4 }, scene);
    beamTop.position.set(0, -0.12, 0);
    beamTop.material = beamMat;
    beamTop.receiveShadows = true;

    const beamWeb = MeshBuilder.CreateBox('rbShowBeamWeb', { width: 0.42, height: 0.56, depth: 5.2 }, scene);
    beamWeb.position.set(0, -0.5, 0);
    beamWeb.material = beamMat;

    const centerRail = MeshBuilder.CreateBox('rbShowBeamRail', { width: 0.07, height: 0.03, depth: 5.36 }, scene);
    centerRail.position.set(0, 0.012, 0);
    centerRail.material = stripMat;

    const robot = new RobotController(scene, sg);

    const cam = new ArcRotateCamera('rbShowCam', -1.12, 1.24, 3.65, new Vector3(0, 0.92, 0), scene);
    cam.minZ = 0.1;
    cam.lowerRadiusLimit = 2.6;
    cam.upperRadiusLimit = 5.4;
    cam.lowerBetaLimit = 0.65;
    cam.upperBetaLimit = 1.72;

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      onDragStateChange?.(true);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      cam.alpha -= dx * 0.0085;
      cam.beta = Math.max(0.65, Math.min(1.72, cam.beta - dy * 0.006));
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      onDragStateChange?.(false);
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => engine?.resize();
    window.addEventListener('resize', onResize);

    let elapsed = 0;
    const basePhys: RobotPhysicsState = {
      x: 0,
      y: 0.005,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      mass: 1,
      rollAngle: 0,
      rollVelocity: 0,
      pitchAngle: 0,
      pitchVelocity: 0,
      facingYaw: 0.25,
      surfaceSlopePitch: 0,
      grounded: true,
      leftFootContact: true,
      rightFootContact: true,
      physicalState: 'GROUNDED_STABLE',
      standingPlatformId: 'show-beam',
      surfaceFriction: 0.9,
      coyoteTimer: 0,
    };
    const baseTelemetry: BalanceTelemetry = {
      stabilityPct: 92,
      status: 'stable',
      rollAngle: 0,
      balanceError: 0,
      appliedTorque: 0,
      centerOfMassOffset: 0,
      tippingOver: false,
    };

    engine.runRenderLoop(() => {
      if (disposed || !scene || !engine) return;
      const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
      elapsed += dt;
      if (!reducedMotion) {
        const sway = Math.sin(elapsed * 1.15) * 0.14;
        basePhys.rollAngle = sway;
        baseTelemetry.rollAngle = sway;
        baseTelemetry.stabilityPct = Math.round(96 - Math.abs(sway) * 40);
        if (!dragging) cam.alpha += dt * 0.14;
      }
      robot.updateVisual(dt, basePhys, baseTelemetry, Math.abs(basePhys.rollAngle) > 0.12 ? 'lean_right' : 'idle');
      scene.render();
    });

    return () => {
      disposed = true;
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      robot.dispose();
      scene?.dispose();
      engine?.stopRenderLoop();
      engine?.dispose();
    };
  } catch {
    return () => {
      disposed = true;
      scene?.dispose();
      engine?.dispose();
    };
  }
}
