/**
 * PlayGrid Physically Based Rendering (PBR) Texture Synthesis & Material Recipes
 *
 * Compatible with Babylon.js 7.x `PBRMaterial` (`metallicTexture` packed R=AO, G=Roughness, B=Metallic,
 * `bumpTexture` tangent-space normals, `clearCoat`, `subSurface.isScatteringEnabled`, and `RawCubeTexture` IBL).
 */

export type PbrSurfacePresetId =
  | 'automotive-clearcoat'
  | 'tire-rubber-tread'
  | 'brake-disc-steel'
  | 'asphalt-worn'
  | 'robot-armor-painted'
  | 'robot-joint-metal'
  | 'robot-rubber-grip'
  | 'snake-scale-organic'
  | 'platform-brushed-alloy';

export interface PbrMaterialRecipe {
  id: PbrSurfacePresetId;
  gameSlug: string;
  baseHex: string;
  edgeWearHex: string;
  grimeHex: string;
  metallic: number;
  roughness: number;
  roughnessVariance: number;
  normalStrength: number;
  edgeWearStrength: number;
  grimeStrength: number;
  clearCoat: {
    enabled: boolean;
    intensity: number;
    roughness: number;
  };
  subsurfaceScattering: {
    enabled: boolean;
    tintHex: string;
    translucencyIntensity: number;
    maxDepth: number;
  };
  babylonFlags: {
    useRoughnessFromMetallicTextureAlpha: false;
    useRoughnessFromMetallicTextureGreen: true;
    useMetallnessFromMetallicTextureBlue: true;
    useAmbientOcclusionFromMetallicTextureRed: true;
  };
}

export interface GeneratedPbrTextureSet {
  resolution: number;
  albedoRgba: Uint8Array;
  normalRgba: Uint8Array;
  /** Packed glTF/Babylon ORM map: R=AmbientOcclusion, G=Roughness, B=Metallic, A=255 */
  ormRgba: Uint8Array;
  edgeWearMask: Float32Array;
  grimeMask: Float32Array;
}

const SHARED_BABYLON_FLAGS = {
  useRoughnessFromMetallicTextureAlpha: false,
  useRoughnessFromMetallicTextureGreen: true,
  useMetallnessFromMetallicTextureBlue: true,
  useAmbientOcclusionFromMetallicTextureRed: true,
} as const;

export const GAME_PBR_RECIPES: Record<PbrSurfacePresetId, PbrMaterialRecipe> = {
  'automotive-clearcoat': {
    id: 'automotive-clearcoat',
    gameSlug: 'apex-circuit-3d',
    baseHex: '#8B4525',
    edgeWearHex: '#B8C0CC',
    grimeHex: '#231C18',
    metallic: 0.72,
    roughness: 0.16,
    roughnessVariance: 0.06,
    normalStrength: 0.32,
    edgeWearStrength: 0.16,
    grimeStrength: 0.08,
    clearCoat: { enabled: true, intensity: 0.94, roughness: 0.05 },
    subsurfaceScattering: { enabled: false, tintHex: '#000000', translucencyIntensity: 0, maxDepth: 0 },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
  'tire-rubber-tread': {
    id: 'tire-rubber-tread',
    gameSlug: 'apex-circuit-3d',
    baseHex: '#181A1F',
    edgeWearHex: '#2C3038',
    grimeHex: '#26211D',
    metallic: 0.0,
    roughness: 0.84,
    roughnessVariance: 0.1,
    normalStrength: 1.15,
    edgeWearStrength: 0.18,
    grimeStrength: 0.28,
    clearCoat: { enabled: false, intensity: 0, roughness: 0 },
    subsurfaceScattering: { enabled: false, tintHex: '#000000', translucencyIntensity: 0, maxDepth: 0 },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
  'brake-disc-steel': {
    id: 'brake-disc-steel',
    gameSlug: 'apex-circuit-3d',
    baseHex: '#8E97A4',
    edgeWearHex: '#CBD4E1',
    grimeHex: '#2D2724',
    metallic: 0.94,
    roughness: 0.32,
    roughnessVariance: 0.12,
    normalStrength: 0.85,
    edgeWearStrength: 0.22,
    grimeStrength: 0.18,
    clearCoat: { enabled: false, intensity: 0, roughness: 0 },
    subsurfaceScattering: { enabled: false, tintHex: '#000000', translucencyIntensity: 0, maxDepth: 0 },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
  'asphalt-worn': {
    id: 'asphalt-worn',
    gameSlug: 'apex-circuit-3d',
    baseHex: '#1D2026',
    edgeWearHex: '#333842',
    grimeHex: '#121316',
    metallic: 0.0,
    roughness: 0.68,
    roughnessVariance: 0.26,
    normalStrength: 0.9,
    edgeWearStrength: 0.14,
    grimeStrength: 0.34,
    clearCoat: { enabled: false, intensity: 0, roughness: 0 },
    subsurfaceScattering: { enabled: false, tintHex: '#000000', translucencyIntensity: 0, maxDepth: 0 },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
  'robot-armor-painted': {
    id: 'robot-armor-painted',
    gameSlug: 'stratos-runner-3d',
    baseHex: '#2889C8',
    edgeWearHex: '#B6C4D6',
    grimeHex: '#1B2029',
    metallic: 0.48,
    roughness: 0.24,
    roughnessVariance: 0.1,
    normalStrength: 0.68,
    edgeWearStrength: 0.24,
    grimeStrength: 0.14,
    clearCoat: { enabled: true, intensity: 0.72, roughness: 0.11 },
    subsurfaceScattering: { enabled: false, tintHex: '#000000', translucencyIntensity: 0, maxDepth: 0 },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
  'robot-joint-metal': {
    id: 'robot-joint-metal',
    gameSlug: 'robot-balance-3d',
    baseHex: '#29303B',
    edgeWearHex: '#94A3B8',
    grimeHex: '#121417',
    metallic: 0.9,
    roughness: 0.38,
    roughnessVariance: 0.14,
    normalStrength: 0.76,
    edgeWearStrength: 0.28,
    grimeStrength: 0.3,
    clearCoat: { enabled: false, intensity: 0, roughness: 0 },
    subsurfaceScattering: { enabled: false, tintHex: '#000000', translucencyIntensity: 0, maxDepth: 0 },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
  'robot-rubber-grip': {
    id: 'robot-rubber-grip',
    gameSlug: 'mathbot-rush-3d',
    baseHex: '#15181E',
    edgeWearHex: '#2A2F3A',
    grimeHex: '#0E1014',
    metallic: 0.0,
    roughness: 0.88,
    roughnessVariance: 0.08,
    normalStrength: 0.95,
    edgeWearStrength: 0.1,
    grimeStrength: 0.22,
    clearCoat: { enabled: false, intensity: 0, roughness: 0 },
    subsurfaceScattering: { enabled: false, tintHex: '#000000', translucencyIntensity: 0, maxDepth: 0 },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
  'snake-scale-organic': {
    id: 'snake-scale-organic',
    gameSlug: 'snake-evolution-3d',
    baseHex: '#20D99A',
    edgeWearHex: '#8FFFCB',
    grimeHex: '#087B60',
    metallic: 0.08,
    roughness: 0.28,
    roughnessVariance: 0.14,
    normalStrength: 1.05,
    edgeWearStrength: 0.2,
    grimeStrength: 0.24,
    clearCoat: { enabled: true, intensity: 0.45, roughness: 0.18 },
    subsurfaceScattering: {
      enabled: true,
      tintHex: '#8FFFCB',
      translucencyIntensity: 0.38,
      maxDepth: 0.42,
    },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
  'platform-brushed-alloy': {
    id: 'platform-brushed-alloy',
    gameSlug: 'robot-balance-3d',
    baseHex: '#1F2837',
    edgeWearHex: '#7A8699',
    grimeHex: '#11151D',
    metallic: 0.78,
    roughness: 0.42,
    roughnessVariance: 0.16,
    normalStrength: 0.82,
    edgeWearStrength: 0.26,
    grimeStrength: 0.24,
    clearCoat: { enabled: false, intensity: 0, roughness: 0 },
    subsurfaceScattering: { enabled: false, tintHex: '#000000', translucencyIntensity: 0, maxDepth: 0 },
    babylonFlags: SHARED_BABYLON_FLAGS,
  },
};

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.padEnd(6, '0').slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm2D(x: number, y: number): number {
  return (
    valueNoise2D(x, y) * 0.55 +
    valueNoise2D(x * 2.13, y * 2.13) * 0.3 +
    valueNoise2D(x * 4.41, y * 4.41) * 0.15
  );
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function sampleSurfaceHeight(id: PbrSurfacePresetId, u: number, v: number): number {
  switch (id) {
    case 'tire-rubber-tread': {
      const chevron = Math.abs(((u * 8 + Math.abs(v - 0.5) * 4) % 1) - 0.5) * 2;
      const rib = Math.abs(v - 0.5) < 0.08 ? 0.15 : 0;
      return clamp01(chevron * 0.8 + rib + fbm2D(u * 24, v * 24) * 0.18);
    }
    case 'brake-disc-steel': {
      const rings = Math.sin(u * Math.PI * 18) * 0.18 + 0.5;
      const slots = Math.abs(((u * 6 + v * 6) % 1) - 0.5) < 0.07 ? -0.35 : 0;
      return clamp01(rings + slots + fbm2D(u * 32, v * 8) * 0.12);
    }
    case 'snake-scale-organic': {
      const row = Math.floor(v * 10);
      const offsetU = u * 10 + (row % 2) * 0.5;
      const fu = (offsetU % 1) - 0.5;
      const fv = ((v * 10) % 1) - 0.5;
      const dist = Math.hypot(fu * 1.1, fv * 1.25);
      return clamp01(1 - dist * 1.35 + fbm2D(u * 20, v * 20) * 0.12);
    }
    case 'robot-armor-painted':
    case 'platform-brushed-alloy': {
      const seamX = Math.min(u % 0.5, 0.5 - (u % 0.5));
      const seamY = Math.min(v % 0.5, 0.5 - (v % 0.5));
      const seam = Math.min(seamX, seamY) < 0.018 ? -0.45 : 0;
      const brushed = fbm2D(u * 40, v * 6) * 0.2;
      return clamp01(0.62 + seam + brushed);
    }
    case 'robot-rubber-grip': {
      const dotU = ((u * 14) % 1) - 0.5;
      const dotV = ((v * 14) % 1) - 0.5;
      return clamp01(0.7 - Math.hypot(dotU, dotV) * 0.9 + fbm2D(u * 22, v * 22) * 0.15);
    }
    default:
      return clamp01(0.5 + (fbm2D(u * 16, v * 16) - 0.5) * 0.6);
  }
}

export function generatePbrTextureSet(
  presetId: PbrSurfacePresetId,
  resolution = 128
): GeneratedPbrTextureSet {
  const recipe = GAME_PBR_RECIPES[presetId];
  const size = Math.max(16, Math.min(512, resolution));
  const pixelCount = size * size;

  const heights = new Float32Array(pixelCount);
  const edgeWearMask = new Float32Array(pixelCount);
  const grimeMask = new Float32Array(pixelCount);
  const albedoRgba = new Uint8Array(pixelCount * 4);
  const normalRgba = new Uint8Array(pixelCount * 4);
  const ormRgba = new Uint8Array(pixelCount * 4);

  const baseRgb = parseHexRgb(recipe.baseHex);
  const wearRgb = parseHexRgb(recipe.edgeWearHex);
  const grimeRgb = parseHexRgb(recipe.grimeHex);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const h = sampleSurfaceHeight(presetId, u, v);
      heights[idx] = h;

      // Edge proximity + micro-noise drives edge wear
      const borderProx = Math.max(0, 1 - Math.min(u, 1 - u, v, 1 - v) * 9);
      const ridgeWear = h > 0.72 ? (h - 0.72) * 2.2 : 0;
      const scratch = fbm2D(u * 38, v * 12) > 0.72 ? 0.35 : 0;
      const wear = clamp01((borderProx * 0.7 + ridgeWear + scratch) * recipe.edgeWearStrength);
      edgeWearMask[idx] = wear;

      // Recessed height + low-frequency cloud noise drives grime
      const crevice = h < 0.42 ? (0.42 - h) * 2.1 : 0;
      const grimeNoise = fbm2D(u * 9 + 3.7, v * 9 + 1.4);
      const grime = clamp01((crevice * 0.75 + grimeNoise * 0.45) * recipe.grimeStrength);
      grimeMask[idx] = grime;

      const rMix = clamp01(baseRgb[0] * (1 - wear) + wearRgb[0] * wear);
      const gMix = clamp01(baseRgb[1] * (1 - wear) + wearRgb[1] * wear);
      const bMix = clamp01(baseRgb[2] * (1 - wear) + wearRgb[2] * wear);

      const p4 = idx * 4;
      albedoRgba[p4] = Math.round(rMix * (1 - grime) + grimeRgb[0] * grime);
      albedoRgba[p4 + 1] = Math.round(gMix * (1 - grime) + grimeRgb[1] * grime);
      albedoRgba[p4 + 2] = Math.round(bMix * (1 - grime) + grimeRgb[2] * grime);
      albedoRgba[p4 + 3] = 255;

      const ao = clamp01(0.45 + h * 0.55 - grime * 0.25);
      const microRough = (fbm2D(u * 26, v * 26) - 0.5) * recipe.roughnessVariance;
      const rough = clamp01(recipe.roughness + microRough + grime * 0.22 - wear * 0.08);
      const metal = clamp01(recipe.metallic + wear * 0.28 - grime * 0.18);

      ormRgba[p4] = Math.round(ao * 255);
      ormRgba[p4 + 1] = Math.round(rough * 255);
      ormRgba[p4 + 2] = Math.round(metal * 255);
      ormRgba[p4 + 3] = 255;
    }
  }

  // Sobel-style height gradient into normalized tangent-space normals
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * recipe.normalStrength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * recipe.normalStrength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(-dx, -dy, nz);
      const p4 = (y * size + x) * 4;
      normalRgba[p4] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      normalRgba[p4 + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      normalRgba[p4 + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      normalRgba[p4 + 3] = 255;
    }
  }

  return {
    resolution: size,
    albedoRgba,
    normalRgba,
    ormRgba,
    edgeWearMask,
    grimeMask,
  };
}

/**
 * Generates 6 RGBA studio IBL cubemap faces tuned to PlayGrid dark obsidian (#08090B)
 * with soft cool top key strip and warm burnt-copper (#6E3218 / #A75A32) rim illumination.
 */
export function createPlayGridStudioHdrCubeData(size = 32): Uint8Array[] {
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

        // PlayGrid Obsidian dark studio ambient (#08090B -> #141210)
        let r = 8 + Math.max(0, dy) * 10;
        let g = 9 + Math.max(0, dy) * 10;
        let b = 12 + Math.max(0, dy) * 14;

        // Soft cool key softbox upper-left
        const key = Math.exp(-Math.pow(dx + 0.45, 2) / 0.14) * Math.exp(-Math.pow(dy - 0.65, 2) / 0.12) * 185;
        // PlayGrid Copper rim strip right-rear (#6E3218 -> #A75A32)
        const copperRim = Math.exp(-Math.pow(dx - 0.82, 2) / 0.04) * Math.exp(-Math.pow(dy - 0.18, 2) / 0.25) * 175;

        r = Math.min(255, r + key * 0.92 + copperRim * 1.0);
        g = Math.min(255, g + key * 0.96 + copperRim * 0.54);
        b = Math.min(255, b + key * 1.0 + copperRim * 0.28);

        const p4 = (y * size + x) * 4;
        buf[p4] = Math.round(r);
        buf[p4 + 1] = Math.round(g);
        buf[p4 + 2] = Math.round(b);
        buf[p4 + 3] = 255;
      }
    }
    faces.push(buf);
  }
  return faces;
}
