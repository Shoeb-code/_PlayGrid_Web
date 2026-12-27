import * as THREE from 'three';
import {
  createBeveledBlockGeometry,
  createBlockPbrMaterial,
  createSharedBlockMaps,
  createStudioEnvironmentTexture,
  getBlockRecipe,
  getWorldPresetForLevel,
} from './BlockMaterials.js';

export interface TowerHeroViewerOptions {
  reducedMotion?: boolean;
  onDragStateChange?: (dragging: boolean) => void;
}

/**
 * Renders the cinematic Three.js Hero Tower showcase using real beveled PBR blocks,
 * floating upper blocks, studio IBL reflections, and drag-to-orbit inspection.
 */
export function mountTowerHeroViewer(
  canvas: HTMLCanvasElement,
  options: TowerHeroViewerOptions = {}
): () => void {
  const { reducedMotion = false, onDragStateChange } = options;
  let disposed = false;
  let rafId = 0;

  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const studioEnv = createStudioEnvironmentTexture(renderer);
    scene.environment = studioEnv;
    const maps = createSharedBlockMaps();

    const cam = new THREE.PerspectiveCamera(40, 1.45, 0.2, 100);

    const hemi = new THREE.HemisphereLight('#E6EEFA', '#3D2419', 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFF1DC', 2.0);
    key.position.set(6, 11, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0006;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#C4774A', 1.15);
    rim.position.set(-7, 5, -5);
    scene.add(rim);

    // Pedestal disc
    const baseMat = new THREE.MeshStandardMaterial({ color: '#171411', roughness: 0.45, metalness: 0.45 });
    const copperMat = new THREE.MeshStandardMaterial({ color: '#A75A32', roughness: 0.26, metalness: 0.85 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.35, 48), baseMat);
    disc.position.y = -0.22;
    disc.receiveShadow = true;
    scene.add(disc);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.48, 0.055, 10, 64), copperMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.04;
    scene.add(ring);

    const towerGroup = new THREE.Group();
    scene.add(towerGroup);

    const floatingMeshes: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
    const disposables: Array<{ dispose(): void }> = [baseMat, copperMat, disc.geometry, ring.geometry];

    const h = 0.42;
    for (let i = 0; i < 9; i++) {
      const size = Math.max(1.45, 2.75 - i * 0.14);
      const geo = createBeveledBlockGeometry(size, h, size);
      const mat = createBlockPbrMaterial(getBlockRecipe(i, 5), maps, { isPerfect: i % 2 === 0 });
      const mesh = new THREE.Mesh(geo, mat);
      const isFloating = i >= 7;
      const baseY = i * h + h * 0.5 + (isFloating ? (i - 6) * 0.28 : 0);
      mesh.position.set(i % 2 === 0 ? 0.03 : -0.02, baseY, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      towerGroup.add(mesh);
      disposables.push(geo, mat);
      if (isFloating) {
        floatingMeshes.push({ mesh, baseY, phase: i * 1.1 });
      }
    }

    const syncSize = () => {
      const w = Math.max(1, canvas.clientWidth);
      const ch = Math.max(1, canvas.clientHeight);
      renderer.setSize(w, ch, false);
      cam.aspect = w / ch;
      cam.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);

    let yaw = 0.72;
    let pitch = 0.34;
    let dragging = false;
    let lx = 0;
    let ly = 0;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
      onDragStateChange?.(true);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lx) * 0.008;
      pitch = Math.max(0.15, Math.min(0.85, pitch + (e.clientY - ly) * 0.006));
      lx = e.clientX;
      ly = e.clientY;
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      onDragStateChange?.(false);
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let last = performance.now();
    let clock = 0;
    const loop = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      clock += dt;

      if (!reducedMotion) {
        if (!dragging) yaw += dt * 0.24;
        for (const f of floatingMeshes) {
          f.mesh.position.y = f.baseY + Math.sin(clock * 1.9 + f.phase) * 0.1;
          f.mesh.rotation.y = Math.sin(clock * 0.9 + f.phase) * 0.04;
        }
      }

      const dist = 7.1;
      cam.position.set(
        Math.cos(yaw) * Math.cos(pitch) * dist,
        2.1 + Math.sin(pitch) * dist * 0.65,
        Math.sin(yaw) * Math.cos(pitch) * dist
      );
      cam.lookAt(0, 2.0, 0);
      renderer.render(scene, cam);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      disposables.forEach((d) => d.dispose());
      studioEnv.dispose();
      maps.dispose();
      renderer.dispose();
    };
  } catch {
    return () => {
      disposed = true;
    };
  }
}

/**
 * Live 3D animated Gameplay Preview showing an active block gliding over
 * a colorful beveled tower atop the circular stacking platform.
 */
export function mountTowerGameplayPreview(canvas: HTMLCanvasElement, reducedMotion = false): () => void {
  let disposed = false;
  let rafId = 0;

  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E1015');
    scene.fog = new THREE.FogExp2('#0E1015', 0.02);
    const studioEnv = createStudioEnvironmentTexture(renderer);
    scene.environment = studioEnv;
    const maps = createSharedBlockMaps();

    const cam = new THREE.PerspectiveCamera(42, 1.6, 0.2, 100);
    cam.position.set(5.6, 5.2, 5.6);
    cam.lookAt(0, 1.8, 0);

    scene.add(new THREE.HemisphereLight('#DCE8F7', '#3D2419', 0.92));
    const sun = new THREE.DirectionalLight('#FFF3E2', 1.95);
    sun.position.set(7, 14, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const platMat = new THREE.MeshStandardMaterial({ color: '#1A1C21', roughness: 0.48, metalness: 0.36 });
    const copperMat = new THREE.MeshStandardMaterial({ color: '#A75A32', roughness: 0.26, metalness: 0.85 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.4, 40), platMat);
    disc.position.y = -0.2;
    disc.receiveShadow = true;
    scene.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(4.36, 0.06, 8, 48), copperMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.02;
    scene.add(rim);

    const disposables: Array<{ dispose(): void }> = [platMat, copperMat, disc.geometry, rim.geometry];
    const h = 0.42;
    for (let i = 0; i < 6; i++) {
      const geo = createBeveledBlockGeometry(2.55 - i * 0.08, h, 2.55 - i * 0.08);
      const mat = createBlockPbrMaterial(getBlockRecipe(i, 1), maps, { isPerfect: true });
      const b = new THREE.Mesh(geo, mat);
      b.position.y = i * h + h * 0.5;
      b.castShadow = true;
      b.receiveShadow = true;
      scene.add(b);
      disposables.push(geo, mat);
    }

    const activeGeo = createBeveledBlockGeometry(2.15, h, 2.15);
    const activeMat = createBlockPbrMaterial(getBlockRecipe(6, 1), maps, { isBonus: true });
    const activeBlock = new THREE.Mesh(activeGeo, activeMat);
    activeBlock.position.set(0, 6 * h + h * 0.5, 0);
    activeBlock.castShadow = true;
    scene.add(activeBlock);
    disposables.push(activeGeo, activeMat);

    const syncSize = () => {
      const w = Math.max(1, canvas.clientWidth);
      const ch = Math.max(1, canvas.clientHeight);
      renderer.setSize(w, ch, false);
      cam.aspect = w / ch;
      cam.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);

    let last = performance.now();
    let clock = 0;
    const loop = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      clock += dt;
      if (!reducedMotion) {
        activeBlock.position.x = Math.sin(clock * 1.9) * 2.1;
        cam.position.x = Math.cos(0.75 + Math.sin(clock * 0.35) * 0.14) * 7.8;
        cam.position.z = Math.sin(0.75 + Math.sin(clock * 0.35) * 0.14) * 7.8;
        cam.lookAt(0, 1.8, 0);
      }
      renderer.render(scene, cam);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      disposables.forEach((d) => d.dispose());
      studioEnv.dispose();
      maps.dispose();
      renderer.dispose();
    };
  } catch {
    return () => {
      disposed = true;
    };
  }
}

export interface MiniLevelCardInput {
  level: number;
  canvas: HTMLCanvasElement;
  hovered: boolean;
  selected: boolean;
  locked: boolean;
}

/**
 * Shared single-WebGLRenderer controller that renders crisp Three.js miniature 3D
 * towers across all 5 Level Selection cards without creating multiple WebGL contexts.
 */
export function createMiniLevelTowersRenderer(): {
  renderCards(cards: MiniLevelCardInput[], elapsedSec: number): void;
  dispose(): void;
} {
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let cam: THREE.PerspectiveCamera | null = null;
  let studioEnv: THREE.Texture | null = null;
  let maps: ReturnType<typeof createSharedBlockMaps> | null = null;
  let keyLight: THREE.DirectionalLight | null = null;
  let rimLight: THREE.DirectionalLight | null = null;
  const towers = new Map<number, THREE.Group>();
  const disposables: Array<{ dispose(): void }> = [];

  const ensureInit = () => {
    if (renderer) return true;
    try {
      const w = 320;
      const h = 220;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setSize(w, h, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      scene = new THREE.Scene();
      studioEnv = createStudioEnvironmentTexture(renderer);
      scene.environment = studioEnv;
      maps = createSharedBlockMaps();

      cam = new THREE.PerspectiveCamera(38, w / h, 0.2, 60);
      scene.add(new THREE.HemisphereLight('#E4EEF9', '#3E251A', 0.95));

      keyLight = new THREE.DirectionalLight('#FFF3E2', 1.85);
      keyLight.position.set(5, 9, 5);
      scene.add(keyLight);

      rimLight = new THREE.DirectionalLight('#C4774A', 1.15);
      rimLight.position.set(-5, 3, -5);
      scene.add(rimLight);

      const discMat = new THREE.MeshStandardMaterial({ color: '#171411', roughness: 0.45, metalness: 0.5 });
      const ringMat = new THREE.MeshStandardMaterial({ color: '#A75A32', roughness: 0.25, metalness: 0.85 });
      disposables.push(discMat, ringMat);

      for (let lvl = 1; lvl <= 5; lvl++) {
        const g = new THREE.Group();
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.24, 32), discMat);
        disc.position.y = -0.14;
        g.add(disc);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.045, 8, 40), ringMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = -0.02;
        g.add(rim);
        disposables.push(disc.geometry, rim.geometry);

        const count = 4 + lvl;
        const bh = 0.36;
        for (let b = 0; b < count; b++) {
          const shrink = b * (0.06 + lvl * 0.02);
          const sz = Math.max(0.82, 2.15 - shrink);
          const geo = createBeveledBlockGeometry(sz, bh, sz);
          const mat = createBlockPbrMaterial(getBlockRecipe(b, lvl), maps, { isPerfect: b % 2 === 0 });
          const mesh = new THREE.Mesh(geo, mat);
          const staggerX = lvl >= 4 && b % 2 === 1 ? 0.09 : 0;
          const staggerZ = lvl >= 3 && b % 2 === 0 && b > 0 ? -0.08 : 0;
          mesh.position.set(staggerX, b * bh + bh * 0.5, staggerZ);
          g.add(mesh);
          disposables.push(geo, mat);
        }

        const preset = getWorldPresetForLevel(lvl);
        g.userData.rimColor = preset.rimColor;
        g.visible = false;
        scene.add(g);
        towers.set(lvl, g);
      }
      return true;
    } catch {
      return false;
    }
  };

  return {
    renderCards(cards, elapsedSec) {
      if (!ensureInit() || !renderer || !scene || !cam || !keyLight || !rimLight) return;

      for (const card of cards) {
        const g = towers.get(card.level);
        if (!g) continue;

        for (const [lvl, grp] of towers.entries()) grp.visible = lvl === card.level;

        const elevate = card.hovered ? 0.16 : card.selected ? 0.12 : 0;
        const scale = card.selected ? 1.07 : card.hovered ? 1.03 : 1.0;
        g.position.y = elevate;
        g.scale.setScalar(scale);
        g.rotation.y = 0.65 + (card.hovered ? elapsedSec * 0.85 : card.selected ? elapsedSec * 0.45 : card.level * 0.35);

        keyLight.intensity = card.locked ? 0.85 : card.hovered || card.selected ? 2.25 : 1.85;
        rimLight.intensity = card.selected ? 1.55 : card.hovered ? 1.35 : 0.95;

        const dist = 4.6 + card.level * 0.42;
        cam.position.set(dist * 0.72, 1.8 + card.level * 0.35, dist * 0.72);
        cam.lookAt(0, 0.7 + card.level * 0.24, 0);

        renderer.render(scene, cam);
        const ctx = card.canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, card.canvas.width, card.canvas.height);
          ctx.drawImage(renderer.domElement, 0, 0, card.canvas.width, card.canvas.height);
        }
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      studioEnv?.dispose();
      maps?.dispose();
      renderer?.dispose();
      towers.clear();
      renderer = null;
      scene = null;
    },
  };
}
