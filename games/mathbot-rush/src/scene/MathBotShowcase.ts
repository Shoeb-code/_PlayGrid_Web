import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  Engine,
  FreeCamera,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  ParticleSystem,
  PointLight,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { MATH_LEVELS, MATH_WORLDS } from '../config/levels.js';
import { PORTAL_X } from '../engine/MathRunnerSimulation.js';
import { CourseManager } from './CourseManager.js';
import { RobotCharacter } from './RobotCharacter.js';

export interface MathBotHeroViewerHandle {
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

export interface MathBotHeroViewerOptions {
  onReady?: () => void;
  onError?: (err: unknown) => void;
}

/**
 * Real-time Babylon.js 3D hero showcase:
 * Continuously running Burnt Copper MathBot racing down a metallic copper-lit track
 * toward 3D mathematical answer portals with floating coins, particles, and gentle cinematic camera motion.
 */
export function mountMathBotHeroViewer(
  canvas: HTMLCanvasElement,
  options?: MathBotHeroViewerOptions
): MathBotHeroViewerHandle {
  let disposed = false;
  let paused = false;
  let engine: Engine | null = null;
  let scene: Scene | null = null;
  let courseMgr: CourseManager | null = null;
  let robot: RobotCharacter | null = null;
  let dustPs: ParticleSystem | null = null;
  let dustTex: DynamicTexture | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let intersectionObserver: IntersectionObserver | null = null;

  try {
    engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    engine.setHardwareScalingLevel(Math.min(1.5, 1 / Math.min(window.devicePixelRatio || 1, 2)));

    scene = new Scene(engine);
    scene.clearColor = new Color4(0.031, 0.035, 0.043, 1.0); // #08090B

    const camera = new FreeCamera('mb-hero-cam', new Vector3(1.6, 3.6, -7.2), scene);
    camera.fov = 0.62;
    camera.minZ = 0.2;
    camera.maxZ = 160;

    courseMgr = new CourseManager(scene, true);
    const world = MATH_WORLDS[0];
    courseMgr.buildWorld(world, MATH_LEVELS[0]);
    courseMgr.showChallengeGate(
      {
        id: 'hero-gate',
        key: 'hero-14-9',
        topic: 'addition',
        difficulty: 1 as const,
        difficultyLabel: 'Beginner',
        prompt: '14 + 9 = ?',
        answer: '23',
        choices: ['19', '23', '27'],
        correctIndex: 1,
        explanation: '14 + 9 = 23',
        challengeType: 'SOLVE THE EQUATION',
      },
      26
    );
    courseMgr.setActiveLane(1, null);

    robot = new RobotCharacter(scene, courseMgr.shadowGen);
    robot.setAnimationState('running');

    // Warm copper particle embers drifting past the arena
    try {
      dustTex = new DynamicTexture('mb-hero-dust-tex', { width: 32, height: 32 }, scene, false);
      const ctx = dustTex.getContext() as unknown as CanvasRenderingContext2D;
      if (typeof ctx.createRadialGradient === 'function') {
        const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        g.addColorStop(0, 'rgba(245, 210, 175, 1)');
        g.addColorStop(0.45, 'rgba(167, 90, 50, 0.5)');
        g.addColorStop(1, 'rgba(110, 50, 24, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 32, 32);
      }
      dustTex.update();

      dustPs = new ParticleSystem('mb-hero-embers', 42, scene);
      dustPs.particleTexture = dustTex;
      dustPs.emitter = new Vector3(0, 2.2, 12);
      dustPs.minEmitBox = new Vector3(-7.5, -1.2, -6);
      dustPs.maxEmitBox = new Vector3(7.5, 4.0, 14);
      dustPs.color1 = new Color4(0.65, 0.35, 0.2, 0.55);
      dustPs.color2 = new Color4(0.88, 0.58, 0.36, 0.35);
      dustPs.colorDead = new Color4(0.43, 0.2, 0.09, 0);
      dustPs.minSize = 0.06;
      dustPs.maxSize = 0.16;
      dustPs.minLifeTime = 2.0;
      dustPs.maxLifeTime = 4.2;
      dustPs.emitRate = 10;
      dustPs.direction1 = new Vector3(-0.15, 0.15, -2.5);
      dustPs.direction2 = new Vector3(0.15, 0.4, -1.2);
      dustPs.minEmitPower = 0.4;
      dustPs.maxEmitPower = 0.9;
      dustPs.start();
    } catch {
      dustPs = null;
    }

    let isDragging = false;
    let lastX = 0;
    let targetYaw = 0.22;
    let currentYaw = 0.22;

    const onPointerDown = (ev: PointerEvent) => {
      isDragging = true;
      lastX = ev.clientX;
      canvas.setPointerCapture?.(ev.pointerId);
    };
    const onPointerMove = (ev: PointerEvent) => {
      if (!isDragging) return;
      const dx = ev.clientX - lastX;
      lastX = ev.clientX;
      targetYaw = Math.max(-0.58, Math.min(0.58, targetYaw + dx * 0.005));
    };
    const onPointerUp = (ev: PointerEvent) => {
      isDragging = false;
      canvas.releasePointerCapture?.(ev.pointerId);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const doResize = () => {
      if (!disposed && engine) engine.resize();
    };
    resizeObserver = new ResizeObserver(doResize);
    resizeObserver.observe(canvas);

    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries[0]?.isIntersecting ?? true;
          paused = !visible;
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(canvas);
    }

    let robotZ = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    let readySent = false;

    engine.runRenderLoop(() => {
      if (disposed || !scene || !engine || !courseMgr || !robot) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (paused) return;

      elapsed += dt;
      const speed = 13.5;
      robotZ += speed * dt;

      // Smoothly weave gently across lanes while showcasing portals ahead
      const laneSway = Math.sin(elapsed * 0.55) * 0.65;
      const lateralVel = Math.cos(elapsed * 0.55) * 0.65 * 0.55;
      robot.updateVisual(dt, new Vector3(laneSway, 0, robotZ), lateralVel, speed, true, 0);

      // Keep 3D answer portals cruising smoothly ahead of the robot
      courseMgr.updateGatePosition(robotZ + 24);
      courseMgr.update(dt, elapsed, robotZ);
      if (dustPs) {
        (dustPs.emitter as Vector3).z = robotZ + 12;
      }

      if (!isDragging) {
        targetYaw = Math.sin(elapsed * 0.28) * 0.28;
      }
      currentYaw += (targetYaw - currentYaw) * Math.min(1, dt * 4.5);

      const camDist = 7.4;
      const camX = laneSway * 0.5 + Math.sin(currentYaw) * camDist;
      const camZ = robotZ - Math.cos(currentYaw) * camDist;
      const camY = 3.35 + Math.sin(elapsed * 0.4) * 0.22;
      camera.position.set(camX, camY, camZ);
      camera.setTarget(new Vector3(laneSway * 0.4, 1.75, robotZ + 9.5));

      scene.render();
      if (!readySent) {
        readySent = true;
        options?.onReady?.();
      }
    });

    return {
      setPaused: (p: boolean) => {
        paused = p;
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        dustPs?.dispose();
        dustTex?.dispose();
        robot?.dispose();
        courseMgr?.dispose();
        scene?.dispose();
        engine?.stopRenderLoop();
        engine?.dispose();
      },
    };
  } catch (err) {
    options?.onError?.(err);
    return {
      setPaused: () => undefined,
      dispose: () => {
        disposed = true;
      },
    };
  }
}

/**
 * Renders 6 distinct 3D architectural world preview thumbnails on an offscreen Babylon.js canvas,
 * then disposes its WebGL context immediately to keep runtime memory low.
 */
export async function renderMathBotWorldThumbnails(): Promise<string[]> {
  const results: string[] = [];
  if (typeof document === 'undefined') return results;

  const offscreen = document.createElement('canvas');
  offscreen.width = 480;
  offscreen.height = 300;

  let engine: Engine | null = null;
  let scene: Scene | null = null;

  try {
    engine = new Engine(offscreen, true, { preserveDrawingBuffer: true, antialias: true });
    scene = new Scene(engine);
    scene.fogMode = Scene.FOGMODE_LINEAR;
    scene.fogColor = Color3.FromHexString('#120C09');
    scene.fogStart = 9.0;
    scene.fogEnd = 26.0;

    const camera = new FreeCamera('mb-wthumb-cam', new Vector3(0.4, 3.3, -8.4), scene);
    camera.fov = 0.58;
    camera.setTarget(new Vector3(0, 1.5, 3.2));

    const hemi = new HemisphericLight('mb-wt-hemi', new Vector3(0, 1, -0.2), scene);
    hemi.intensity = 0.85;
    hemi.diffuse = new Color3(0.96, 0.88, 0.82);
    hemi.groundColor = new Color3(0.14, 0.08, 0.05);

    const key = new DirectionalLight('mb-wt-key', new Vector3(-0.35, -0.8, 0.5), scene);
    key.position = new Vector3(8, 14, -8);
    key.diffuse = new Color3(1.0, 0.84, 0.68);
    key.intensity = 1.6;

    const rim = new PointLight('mb-wt-rim', new Vector3(0, 4.8, 6.5), scene);
    rim.diffuse = Color3.FromHexString('#A75A32');
    rim.intensity = 3.2;
    rim.range = 24;

    const shadowGen = new ShadowGenerator(512, key);
    shadowGen.useBlurExponentialShadowMap = true;
    shadowGen.blurKernel = 10;

    const darkSteel = new PBRMaterial('mb-wt-steel', scene);
    darkSteel.albedoColor = Color3.FromHexString('#1C1815').toLinearSpace();
    darkSteel.metallic = 0.86;
    darkSteel.roughness = 0.28;

    const obsidianFloor = new PBRMaterial('mb-wt-floor', scene);
    obsidianFloor.albedoColor = Color3.FromHexString('#141210').toLinearSpace();
    obsidianFloor.metallic = 0.72;
    obsidianFloor.roughness = 0.24;

    const laneMat = new StandardMaterial('mb-wt-lane', scene);
    laneMat.diffuseColor = Color3.FromHexString('#29221D');
    laneMat.emissiveColor = new Color3(0.14, 0.08, 0.05);

    const copperGlow = new StandardMaterial('mb-wt-copper', scene);
    copperGlow.diffuseColor = Color3.FromHexString('#A75A32');
    copperGlow.emissiveColor = Color3.FromHexString('#A75A32').scale(0.95);

    const moltenMat = new StandardMaterial('mb-wt-molten', scene);
    moltenMat.diffuseColor = Color3.FromHexString('#D47A42');
    moltenMat.emissiveColor = new Color3(0.85, 0.38, 0.14);

    const copperDark = new PBRMaterial('mb-wt-copper-pbr', scene);
    copperDark.albedoColor = Color3.FromHexString('#8B4525').toLinearSpace();
    copperDark.metallic = 0.88;
    copperDark.roughness = 0.22;

    for (let wIdx = 0; wIdx < MATH_WORLDS.length; wIdx++) {
      const world = MATH_WORLDS[wIdx];
      scene.clearColor = new Color4(0.05, 0.04, 0.036, 1);

      const group = new TransformNode(`mb-wt-grp-${wIdx}`, scene);
      const created: Mesh[] = [];

      // Lower ambient floor + main metallic track + lane dividers + copper rails
      const subFloor = MeshBuilder.CreateBox(`wt-sub-${wIdx}`, { width: 28, height: 0.2, depth: 28 }, scene);
      subFloor.position.set(0, -0.75, 5);
      subFloor.material = darkSteel;
      subFloor.parent = group;
      created.push(subFloor);

      const deck = MeshBuilder.CreateBox(`wt-deck-${wIdx}`, { width: 6.8, height: 0.3, depth: 22 }, scene);
      deck.position.set(0, -0.15, 4);
      deck.material = obsidianFloor;
      deck.receiveShadows = true;
      deck.parent = group;
      created.push(deck);

      for (const lx of [-1.15, 1.15]) {
        const div = MeshBuilder.CreateBox(`wt-div-${wIdx}-${lx}`, { width: 0.06, height: 0.04, depth: 22 }, scene);
        div.position.set(lx, 0.02, 4);
        div.material = laneMat;
        div.parent = group;
        created.push(div);
      }

      for (const rx of [-3.4, 3.4]) {
        const rail = MeshBuilder.CreateBox(`wt-rail-${wIdx}-${rx}`, { width: 0.16, height: 0.2, depth: 22 }, scene);
        rail.position.set(rx, 0.08, 4);
        rail.material = copperGlow;
        rail.parent = group;
        created.push(rail);
      }

      if (world.propStyle === 'academy') {
        // Copper Foundry: molten copper side troughs, industrial furnace stacks & 3 portal arches
        for (const sx of [-4.7, 4.7]) {
          const trough = MeshBuilder.CreateBox(`wt-trough-${sx}`, { width: 1.5, height: 0.15, depth: 20 }, scene);
          trough.position.set(sx, -0.55, 4);
          trough.material = moltenMat;
          trough.parent = group;
          created.push(trough);
        }
        for (let i = 0; i < 4; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const stack = MeshBuilder.CreateCylinder(`wt-stack-${i}`, { height: 5.5, diameter: 1.25, tessellation: 14 }, scene);
          stack.position.set(side * 5.2, 2.2, 1.5 + i * 2.4);
          stack.material = darkSteel;
          stack.parent = group;
          created.push(stack);
          const band = MeshBuilder.CreateCylinder(`wt-sband-${i}`, { height: 0.28, diameter: 1.32, tessellation: 14 }, scene);
          band.position.set(side * 5.2, 3.4, 1.5 + i * 2.4);
          band.material = copperGlow;
          band.parent = group;
          created.push(band);
        }
        const gantry = MeshBuilder.CreateBox('wt-gantry', { width: 11.2, height: 0.35, depth: 0.6 }, scene);
        gantry.position.set(0, 4.2, 6.2);
        gantry.material = copperDark;
        gantry.parent = group;
        created.push(gantry);
        for (const px of PORTAL_X) {
          const ring = MeshBuilder.CreateTorus(`wt-arch-${px}`, { diameter: 1.95, thickness: 0.16, tessellation: 24 }, scene);
          ring.position.set(px, 1.45, 3.8);
          ring.material = copperGlow;
          ring.parent = group;
          created.push(ring);
        }
      } else if (world.propStyle === 'city') {
        // Obsidian Rails: stepped skyline towers with copper window bands & overhead rail bridge
        const heights = [4.8, 6.8, 4.2, 6.0, 5.4, 7.2];
        for (let i = 0; i < heights.length; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const bx = side * (4.6 + (i % 2) * 1.1);
          const bz = 1.2 + Math.floor(i / 2) * 3.0;
          const b = MeshBuilder.CreateBox(`wt-bld-${i}`, { width: 1.7, height: heights[i], depth: 1.7 }, scene);
          b.position.set(bx, heights[i] * 0.5 - 0.7, bz);
          b.material = darkSteel;
          b.parent = group;
          created.push(b);
          for (let w = 0; w < 2; w++) {
            const strip = MeshBuilder.CreateBox(`wt-win-${i}-${w}`, { width: 1.76, height: 0.14, depth: 1.76 }, scene);
            strip.position.set(bx, 1.4 + w * 1.5, bz);
            strip.material = copperGlow;
            strip.parent = group;
            created.push(strip);
          }
        }
        const bridge = MeshBuilder.CreateBox('wt-city-bridge', { width: 11, height: 0.45, depth: 0.9 }, scene);
        bridge.position.set(0, 3.8, 5.5);
        bridge.material = darkSteel;
        bridge.parent = group;
        created.push(bridge);
      } else if (world.propStyle === 'crystal') {
        // Forge Matrix: glowing matrix prism crystals & energy conduits
        for (let i = 0; i < 7; i++) {
          const cr = MeshBuilder.CreatePolyhedron(`wt-cr-${i}`, { type: 1, size: i === 3 ? 1.25 : 0.78 }, scene);
          const x = (i - 3) * 1.65;
          const y = 1.3 + (i % 2) * 0.65;
          const z = 2.8 + Math.abs(i - 3) * 0.95;
          cr.position.set(x, y, z);
          cr.scaling.set(0.68, 1.75, 0.68);
          cr.material = i % 2 === 0 ? copperDark : moltenMat;
          cr.parent = group;
          created.push(cr);
        }
        const frame = MeshBuilder.CreateTorus('wt-matrix-frame', { diameter: 5.4, thickness: 0.14, tessellation: 6 }, scene);
        frame.position.set(0, 2.2, 5.5);
        frame.material = copperGlow;
        frame.parent = group;
        created.push(frame);
      } else if (world.propStyle === 'jungle') {
        // Bronze Citadel: monumental stepped bronze columns, archway & glowing braziers
        for (let i = 0; i < 6; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const x = side * 4.2;
          const z = 1.0 + Math.floor(i / 2) * 2.8;
          const col = MeshBuilder.CreateCylinder(`wt-mon-${i}`, { height: 4.8, diameterTop: 0.55, diameterBottom: 0.85, tessellation: 10 }, scene);
          col.position.set(x, 1.8, z);
          col.material = copperDark;
          col.parent = group;
          created.push(col);

          const brazier = MeshBuilder.CreateSphere(`wt-brz-${i}`, { diameter: 0.65, segments: 10 }, scene);
          brazier.position.set(x, 4.35, z);
          brazier.material = moltenMat;
          brazier.parent = group;
          created.push(brazier);
        }
        const lintel = MeshBuilder.CreateBox('wt-citadel-lintel', { width: 9.2, height: 0.65, depth: 0.9 }, scene);
        lintel.position.set(0, 4.4, 3.8);
        lintel.material = darkSteel;
        lintel.parent = group;
        created.push(lintel);
      } else if (world.propStyle === 'station') {
        // Orbital Crucible: concentric tilted orbital rings & central reactor sphere
        const core = MeshBuilder.CreateSphere('wt-orb-core', { diameter: 1.8, segments: 16 }, scene);
        core.position.set(0, 2.3, 5.2);
        core.material = moltenMat;
        core.parent = group;
        created.push(core);
        for (let i = 0; i < 3; i++) {
          const ring = MeshBuilder.CreateTorus(`wt-orb-${i}`, { diameter: 5.6 - i * 1.1, thickness: 0.16, tessellation: 28 }, scene);
          ring.position.set(0, 2.3, 3.0 + i * 1.8);
          ring.rotation.z = i * 0.42;
          ring.rotation.x = i * 0.18;
          ring.material = i === 1 ? copperGlow : copperDark;
          ring.parent = group;
          created.push(ring);
        }
      } else {
        // Apex Sanctum: twin boss spires, 3 concentric boss sanctum rings & diamond core
        for (const sx of [-4.1, 4.1]) {
          const spire = MeshBuilder.CreateCylinder(`wt-spire-${sx}`, { height: 6.4, diameterTop: 0.2, diameterBottom: 1.2, tessellation: 6 }, scene);
          spire.position.set(sx, 2.5, 4.4);
          spire.material = darkSteel;
          spire.parent = group;
          created.push(spire);
        }
        const pyr = MeshBuilder.CreatePolyhedron('wt-apex-core', { type: 1, size: 1.35 }, scene);
        pyr.position.set(0, 2.2, 4.8);
        pyr.material = moltenMat;
        pyr.parent = group;
        created.push(pyr);

        for (let r = 0; r < 2; r++) {
          const ring = MeshBuilder.CreateTorus(`wt-apex-ring-${r}`, { diameter: 4.8 - r * 1.3, thickness: 0.16, tessellation: 32 }, scene);
          ring.position.set(0, 2.2, 4.8);
          ring.rotation.x = 0.45 + r * 0.4;
          ring.material = r === 0 ? copperDark : copperGlow;
          ring.parent = group;
          created.push(ring);
        }
      }

      await scene.whenReadyAsync();
      scene.render();
      scene.render();
      results.push(offscreen.toDataURL('image/png'));
      created.forEach((m) => m.dispose());
      group.dispose();
    }

    darkSteel.dispose();
    obsidianFloor.dispose();
    laneMat.dispose();
    copperGlow.dispose();
    moltenMat.dispose();
    copperDark.dispose();
    shadowGen.dispose();
  } catch {
    // Fallback gracefully to empty array if WebGL unavailable
  } finally {
    scene?.dispose();
    engine?.dispose();
  }

  return results;
}

/**
 * Renders a high-resolution static promotional shot using the ACTUAL Babylon.js game engine,
 * RobotCharacter (`robot.glb`), CourseManager (skybridge, wet PBR asphalt, skyscrapers, portals, coins, boss core).
 */
export async function renderPromoThumbnail(
  canvas: HTMLCanvasElement,
  shot: 'hero' | 1 | 2 | 3 | 4 | 5 | 6
): Promise<() => void> {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, antialias: true });
  engine.setHardwareScalingLevel(0.75);
  const scene = new Scene(engine);
  const camera = new FreeCamera('mb-promo-cam', new Vector3(-2.3, 1.8, 7.6), scene);
  camera.minZ = 0.2;
  camera.maxZ = 340;

  const courseMgr = new CourseManager(scene, true);
  const robot = new RobotCharacter(scene, courseMgr.shadowGen);

  const worldIdx = shot === 'hero' ? 0 : shot - 1;
  const world = MATH_WORLDS[worldIdx] ?? MATH_WORLDS[0];
  const level = MATH_LEVELS.find((l) => l.worldId === world.id) ?? MATH_LEVELS[0];
  const bossLevel = shot === 6 ? MATH_LEVELS[29] ?? level : level;

  courseMgr.buildWorld(world, bossLevel);

  const sampleQuestion = {
    id: 'promo-q',
    key: 'promo-q',
    topic: 'addition' as const,
    difficulty: 1 as const,
    difficultyLabel: 'Beginner' as const,
    prompt: '12 + 16 = ?',
    answer: '28',
    choices: ['18', '28', '38'] as [string, string, string],
    correctIndex: 1 as 0 | 1 | 2,
    explanation: '',
    challengeType: 'Gate',
    isBonus: shot === 3 || shot === 5,
    isBoss: shot === 6,
  };

  // Distinct camera compositions & moods using real game assets
  let robotPos = new Vector3(-0.35, 0, 12);
  let robotYaw = 0;
  let poseAnim = 'run';
  let poseFrame = 12;
  let gateZ = 34;

  if (shot === 'hero') {
    courseMgr.applyMood([0.06, 0.11, 0.21], [1.0, 0.88, 0.74], [0.68, 0.82, 1.0], 1.65, [0.4, 0.65, 1.0], 0.0072);
    camera.position.set(2.35, 1.85, 7.6);
    camera.setTarget(new Vector3(-0.35, 1.95, 29));
    camera.fov = 0.78;
    robotPos = new Vector3(-0.55, 0, 12.6);
    poseAnim = 'run';
    poseFrame = 14;
    gateZ = 34;
  } else if (shot === 1) {
    // World 01: Copper Foundry — warm amber-copper foundry illumination
    courseMgr.applyMood([0.24, 0.1, 0.04], [1.0, 0.72, 0.42], [0.95, 0.56, 0.32], 1.75, [1.0, 0.48, 0.22], 0.0095);
    camera.position.set(2.55, 1.75, 8.0);
    camera.setTarget(new Vector3(-0.2, 2.0, 28));
    camera.fov = 0.8;
    robotPos = new Vector3(0.35, 0, 12.5);
    poseAnim = 'run';
    poseFrame = 28;
    gateZ = 34;
  } else if (shot === 2) {
    // World 02: Obsidian Rails — cool twilight cobalt-blue & steel skyway
    courseMgr.applyMood([0.04, 0.095, 0.22], [0.76, 0.88, 1.0], [0.55, 0.76, 1.0], 1.55, [0.28, 0.58, 1.0], 0.0085);
    camera.position.set(4.5, 4.9, 3.6);
    camera.setTarget(new Vector3(-0.4, 1.7, 30));
    camera.fov = 0.84;
    robotPos = new Vector3(0, 0, 13.0);
    poseAnim = 'run';
    poseFrame = 8;
    gateZ = 38;
  } else if (shot === 3) {
    // World 03: Forge Matrix — vibrant electric teal & copper leap over barrier
    courseMgr.applyMood([0.03, 0.16, 0.19], [0.85, 0.98, 1.0], [0.35, 0.92, 0.95], 1.6, [0.18, 0.85, 0.88], 0.0088);
    camera.position.set(-3.1, 1.35, 9.2);
    camera.setTarget(new Vector3(0.4, 2.25, 29));
    camera.fov = 0.82;
    robotPos = new Vector3(-0.25, 0.95, 13.5);
    poseAnim = 'run';
    poseFrame = 22;
    gateZ = 34;
  } else if (shot === 4) {
    // World 04: Bronze Citadel — monumental warm bronze & golden haze
    courseMgr.applyMood([0.2, 0.13, 0.05], [1.0, 0.82, 0.48], [0.92, 0.68, 0.36], 1.7, [0.95, 0.62, 0.24], 0.009);
    camera.position.set(0.0, 2.45, 5.2);
    camera.setTarget(new Vector3(0, 2.75, 32));
    camera.fov = 0.78;
    robotPos = new Vector3(0, 0, 11.8);
    poseAnim = 'run';
    poseFrame = 18;
    gateZ = 35;
  } else if (shot === 5) {
    // World 05: Orbital Crucible — deep violet-indigo orbital space + ringed planet
    courseMgr.applyMood([0.07, 0.055, 0.19], [0.82, 0.88, 1.0], [0.62, 0.56, 0.98], 1.55, [0.46, 0.38, 0.95], 0.0068);
    camera.position.set(3.2, 1.85, 6.8);
    camera.setTarget(new Vector3(-4.5, 4.8, 44));
    camera.fov = 0.88;
    robotPos = new Vector3(0.5, 0, 12.2);
    robotYaw = -0.12;
    poseAnim = 'run';
    poseFrame = 32;
    gateZ = 36;
  } else {
    // World 06: Apex Sanctum — crimson-gold final boss sanctum with floating Boss Core
    courseMgr.applyMood([0.19, 0.04, 0.09], [1.0, 0.75, 0.58], [0.92, 0.38, 0.52], 1.72, [0.9, 0.24, 0.42], 0.0085);
    camera.position.set(-2.35, 2.15, 7.2);
    camera.setTarget(new Vector3(0, 3.65, 36));
    camera.fov = 0.86;
    robotPos = new Vector3(-0.3, 0, 12.4);
    poseAnim = 'run';
    poseFrame = 12;
    gateZ = 35;
  }

  courseMgr.showChallengeGate(sampleQuestion, gateZ, true);
  await robot.whenModelReady();
  robot.updateVisual(0.016, robotPos, 0, 18, robotPos.y === 0, 0, undefined, robotYaw);
  robot.freezePose(poseAnim, poseFrame);
  courseMgr.update(0.016, 1.4, robotPos.z);

  await scene.whenReadyAsync();
  // Warm up 12 frames so HDRI prefilter, shadows, and skeletal pose settle cleanly
  for (let f = 0; f < 12; f++) {
    await new Promise((r) => setTimeout(r, 40));
    scene.render();
  }

  return () => {
    robot.dispose();
    courseMgr.dispose();
    scene.dispose();
    engine.dispose();
  };
}
