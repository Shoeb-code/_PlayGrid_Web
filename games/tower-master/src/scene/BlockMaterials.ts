import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { generatePbrTextureSet } from '@playgrid/game-sdk';

export interface BlockMaterialRecipe {
  id: string;
  label: string;
  hex: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  emissiveHex?: string;
}

export const BLOCK_RECIPES: BlockMaterialRecipe[] = [
  { id: 'sapphire', label: 'Satin Sapphire', hex: '#2563EB', roughness: 0.24, metalness: 0.42, clearcoat: 0.52, clearcoatRoughness: 0.14 },
  { id: 'gold', label: 'Brushed Gold', hex: '#E09F3E', roughness: 0.26, metalness: 0.84, clearcoat: 0.18, clearcoatRoughness: 0.18 },
  { id: 'emerald', label: 'Emerald Alloy', hex: '#10B981', roughness: 0.23, metalness: 0.48, clearcoat: 0.48, clearcoatRoughness: 0.15 },
  { id: 'ruby', label: 'Ruby Lacquer', hex: '#DC2626', roughness: 0.19, metalness: 0.28, clearcoat: 0.82, clearcoatRoughness: 0.08 },
  { id: 'silver', label: 'Polished Silver', hex: '#CBD5E1', roughness: 0.2, metalness: 0.88, clearcoat: 0.12, clearcoatRoughness: 0.12 },
  { id: 'violet', label: 'Amethyst Violet', hex: '#7C3AED', roughness: 0.25, metalness: 0.46, clearcoat: 0.54, clearcoatRoughness: 0.14 },
  { id: 'turquoise', label: 'Turquoise Ceramic', hex: '#14B8A6', roughness: 0.24, metalness: 0.3, clearcoat: 0.65, clearcoatRoughness: 0.11 },
  { id: 'amber', label: 'Warm Amber', hex: '#D97706', roughness: 0.28, metalness: 0.62, clearcoat: 0.28, clearcoatRoughness: 0.16 },
  { id: 'pearl', label: 'Pearl Ivory', hex: '#EDE8DF', roughness: 0.3, metalness: 0.1, clearcoat: 0.72, clearcoatRoughness: 0.1 },
  { id: 'graphite', label: 'Machined Graphite', hex: '#334155', roughness: 0.46, metalness: 0.58, clearcoat: 0.08, clearcoatRoughness: 0.28 },
];

// Curated per-level color progression sequences so adjacent blocks complement cleanly
const LEVEL_SEQUENCES: number[][] = [
  // Level 1 (Foundation): Warm Gold, Sapphire, Pearl Ivory, Copper-Amber, Silver
  [1, 0, 8, 7, 4, 2, 0, 1],
  // Level 2 (Balance): Sapphire, Silver, Turquoise, Pearl Ivory, Graphite
  [0, 4, 6, 8, 9, 0, 4, 6],
  // Level 3 (Precision): Emerald, Brushed Gold, Graphite, Turquoise, Silver
  [2, 1, 9, 6, 4, 2, 1, 8],
  // Level 4 (Heights): Violet, Silver, Ruby, Amber, Pearl Ivory
  [5, 4, 3, 7, 8, 5, 0, 1],
  // Level 5+ (Extreme): Full prism architectural showcase
  [3, 1, 0, 2, 5, 6, 4, 9, 7, 8],
];

export function getBlockRecipe(colorIndex: number, level = 1): BlockMaterialRecipe {
  const seq = LEVEL_SEQUENCES[Math.min(LEVEL_SEQUENCES.length - 1, Math.max(0, level - 1))];
  const recipeIdx = seq[((colorIndex % seq.length) + seq.length) % seq.length];
  return BLOCK_RECIPES[recipeIdx];
}

export interface WorldEnvironmentPreset {
  levelRangeLabel: string;
  id: string;
  title: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  platformColor: string;
  rimColor: string;
  pillarColor: string;
  showClouds: boolean;
}

export const LEVEL_WORLD_PRESETS: WorldEnvironmentPreset[] = [
  {
    id: 'studio-arena',
    levelRangeLabel: 'LEVEL 01',
    title: 'Studio Arena',
    skyTop: '#0B0D11',
    skyBottom: '#1F1814',
    fogColor: '#151210',
    fogDensity: 0.0085,
    sunColor: '#FFF0DC',
    sunIntensity: 1.95,
    hemiSky: '#D8E3F2',
    hemiGround: '#3E271D',
    hemiIntensity: 0.92,
    platformColor: '#1A1C21',
    rimColor: '#A75A32',
    pillarColor: '#23262D',
    showClouds: false,
  },
  {
    id: 'sky-heights',
    levelRangeLabel: 'LEVEL 02',
    title: 'Sky Heights',
    skyTop: '#163A66',
    skyBottom: '#B7D4EC',
    fogColor: '#9AC0DF',
    fogDensity: 0.0055,
    sunColor: '#FFF9EC',
    sunIntensity: 2.05,
    hemiSky: '#E6F2FF',
    hemiGround: '#394D63',
    hemiIntensity: 0.96,
    platformColor: '#1F2A3A',
    rimColor: '#D99A6A',
    pillarColor: '#364A66',
    showClouds: true,
  },
  {
    id: 'modern-architecture',
    levelRangeLabel: 'LEVEL 03',
    title: 'Modern Citadel',
    skyTop: '#111622',
    skyBottom: '#2B364A',
    fogColor: '#1F2736',
    fogDensity: 0.0068,
    sunColor: '#FFEAD2',
    sunIntensity: 1.95,
    hemiSky: '#CAD9EC',
    hemiGround: '#322922',
    hemiIntensity: 0.9,
    platformColor: '#1C222B',
    rimColor: '#C4774A',
    pillarColor: '#2C3748',
    showClouds: false,
  },
  {
    id: 'sunset-arena',
    levelRangeLabel: 'LEVEL 04',
    title: 'Sunset Arena',
    skyTop: '#1E183A',
    skyBottom: '#D87D4E',
    fogColor: '#8B4D3E',
    fogDensity: 0.006,
    sunColor: '#FFC98B',
    sunIntensity: 2.15,
    hemiSky: '#FFD8B0',
    hemiGround: '#3B2219',
    hemiIntensity: 0.9,
    platformColor: '#1E191A',
    rimColor: '#E09F3E',
    pillarColor: '#33282D',
    showClouds: true,
  },
  {
    id: 'twilight-extreme',
    levelRangeLabel: 'LEVEL 05',
    title: 'Twilight Summit',
    skyTop: '#080D20',
    skyBottom: '#274372',
    fogColor: '#192949',
    fogDensity: 0.006,
    sunColor: '#EBF3FF',
    sunIntensity: 2.0,
    hemiSky: '#BFD6FF',
    hemiGround: '#2C1E1B',
    hemiIntensity: 0.92,
    platformColor: '#141A29',
    rimColor: '#A75A32',
    pillarColor: '#222F4B',
    showClouds: true,
  },
];

export function getWorldPresetForLevel(level: number): WorldEnvironmentPreset {
  const idx = Math.min(LEVEL_WORLD_PRESETS.length - 1, Math.max(0, level - 1));
  return LEVEL_WORLD_PRESETS[idx];
}

export interface SharedBlockMaps {
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose(): void;
}

export function createSharedBlockMaps(): SharedBlockMaps {
  const pbr = generatePbrTextureSet('platform-brushed-alloy', 64);
  const normalMap = new THREE.DataTexture(pbr.normalRgba, pbr.resolution, pbr.resolution, THREE.RGBAFormat);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.needsUpdate = true;

  // Unpack Green roughness channel from ORM into grayscale RGBA roughnessMap
  const roughBytes = new Uint8Array(pbr.resolution * pbr.resolution * 4);
  for (let i = 0; i < pbr.resolution * pbr.resolution; i++) {
    const g = pbr.ormRgba[i * 4 + 1];
    // Keep high median (180..245) so base roughness property stays faithfully scaled
    const v = Math.min(255, Math.max(170, Math.round(170 + (g / 255) * 85)));
    roughBytes[i * 4] = v;
    roughBytes[i * 4 + 1] = v;
    roughBytes[i * 4 + 2] = v;
    roughBytes[i * 4 + 3] = 255;
  }
  const roughnessMap = new THREE.DataTexture(roughBytes, pbr.resolution, pbr.resolution, THREE.RGBAFormat);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.needsUpdate = true;

  return {
    normalMap,
    roughnessMap,
    dispose() {
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createStudioEnvironmentTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#1A2130');

  const topPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF4E4').multiplyScalar(2.4), side: THREE.DoubleSide })
  );
  topPanel.position.set(0, 9, 0);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  const keyPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD9B5').multiplyScalar(2.2), side: THREE.DoubleSide })
  );
  keyPanel.position.set(8, 4, 7);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  const coolFill = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#9CC8FF').multiplyScalar(1.5), side: THREE.DoubleSide })
  );
  coolFill.position.set(-9, 3, -6);
  coolFill.lookAt(0, 0, 0);
  envScene.add(coolFill);

  const copperRim = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#C4774A').multiplyScalar(1.8), side: THREE.DoubleSide })
  );
  copperRim.position.set(0, -4, 9);
  copperRim.lookAt(0, 0, 0);
  envScene.add(copperRim);

  const rt = pmrem.fromScene(envScene, 0.04);
  envScene.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

export function createBeveledBlockGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const safeW = Math.max(0.05, w);
  const safeH = Math.max(0.08, h);
  const safeD = Math.max(0.05, d);
  const bevel = Math.min(0.055, safeW * 0.22, safeD * 0.22, safeH * 0.24);
  return new RoundedBoxGeometry(safeW, safeH, safeD, 3, bevel);
}

export function createBlockPbrMaterial(
  recipe: BlockMaterialRecipe,
  maps: SharedBlockMaps,
  options: { isPerfect?: boolean; isBonus?: boolean } = {}
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(recipe.hex),
    roughness: options.isPerfect ? Math.max(0.14, recipe.roughness - 0.04) : recipe.roughness,
    metalness: recipe.metalness,
    clearcoat: recipe.clearcoat,
    clearcoatRoughness: recipe.clearcoatRoughness,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: maps.roughnessMap,
    envMapIntensity: 1.15,
  });
  if (options.isBonus) {
    mat.emissive = new THREE.Color('#C4774A');
    mat.emissiveIntensity = 0.22;
  }
  return mat;
}
