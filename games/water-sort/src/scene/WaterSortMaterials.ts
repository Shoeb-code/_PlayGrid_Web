import {
  Color3,
  Constants,
  DynamicTexture,
  FresnelParameters,
  Material,
  Mesh,
  MeshBuilder,
  PBRMaterial,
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
import type { LiquidColorId } from '../types.js';
import { buildAllLiquidShaders, type LiquidMaterialHandle } from './WaterSortLiquidShader.js';

export const BOTTLE_OUTER_R = 0.56;
export const BOTTLE_INNER_R = 0.495;
export const BOTTLE_NECK_R = 0.255;
export const BOTTLE_LIQUID_R = 0.482;
export const BOTTLE_UNIT_H = 0.53;
export const BOTTLE_LIQUID_BASE_Y = 0.29;
export const BOTTLE_POUR_PIVOT_Y = 2.88;
export const BOTTLE_RIM_Y = 3.62;

export const BOTTLE_OUTER_PROFILE: Vector3[] = [
  new Vector3(0.001, 0.014, 0),
  new Vector3(0.3, 0.018, 0),
  new Vector3(0.45, 0.056, 0),
  new Vector3(0.525, 0.14, 0),
  new Vector3(BOTTLE_OUTER_R, 0.28, 0),
  new Vector3(BOTTLE_OUTER_R, 2.28, 0),
  new Vector3(0.548, 2.42, 0),
  new Vector3(0.505, 2.55, 0),
  new Vector3(0.43, 2.68, 0),
  new Vector3(0.34, 2.8, 0),
  new Vector3(0.275, 2.9, 0),
  new Vector3(BOTTLE_NECK_R, 3.0, 0),
  new Vector3(BOTTLE_NECK_R, 3.44, 0),
  new Vector3(0.285, 3.52, 0),
  new Vector3(0.33, 3.58, 0),
  new Vector3(0.338, 3.625, 0),
  new Vector3(0.298, 3.645, 0),
  new Vector3(0.238, 3.615, 0),
];

export const BOTTLE_INNER_PROFILE: Vector3[] = [
  new Vector3(0.001, 0.215, 0),
  new Vector3(0.27, 0.228, 0),
  new Vector3(0.435, 0.275, 0),
  new Vector3(BOTTLE_INNER_R, 0.37, 0),
  new Vector3(BOTTLE_INNER_R, 2.28, 0),
  new Vector3(0.472, 2.44, 0),
  new Vector3(0.405, 2.61, 0),
  new Vector3(0.31, 2.77, 0),
  new Vector3(0.225, 2.94, 0),
  new Vector3(0.21, 3.48, 0),
];

export interface SharedBottleMaterials {
  glassOuterMat: PBRMaterial;
  glassFresnelMat: StandardMaterial;
  glassInnerMat: PBRMaterial;
  glassCrystalBaseMat: PBRMaterial;
  glassRimMat: PBRMaterial;
  goldBaseRingMat: PBRMaterial;
  liquidShaders: Map<LiquidColorId, LiquidMaterialHandle>;
  liquidHexLinear: Map<LiquidColorId, Color3>;
  disposableMats: Material[];
  disposableTex: Texture[];
}

/**
 * Generates a balanced dark-luxury studio HDR cubemap with sharp lateral specular ribbons
 * so curved borosilicate glass silhouettes catch natural highlights without milky haze.
 */
export function createCrystalLabCubeTexture(scene: Scene): RawCubeTexture | null {
  try {
    const size = 48;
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

          // Obsidian bar/cafe ambient + warm dark walnut bounce + golden pendant warmth
          let r = 14 + Math.max(0, dy) * 22 + Math.max(0, -dy) * 24;
          let g = 14 + Math.max(0, dy) * 18 + Math.max(0, -dy) * 16;
          let b = 18 + Math.max(0, dy) * 16 + Math.max(0, -dy) * 10;

          // Warm golden pendant & candle-lit lounge strip reflections for crystal bottle catchlights
          const leftStrip =
            Math.exp(-Math.pow(dx + 0.86, 2) / 0.008) *
            Math.exp(-Math.pow(dy - 0.14, 2) / 0.32) *
            225;
          const rightStrip =
            Math.exp(-Math.pow(dx - 0.86, 2) / 0.008) *
            Math.exp(-Math.pow(dy - 0.14, 2) / 0.32) *
            215;
          const frontSpecular =
            dz < -0.2
              ? Math.exp(-Math.pow(dx - 0.45, 2) / 0.007) *
                Math.exp(-Math.pow(dy - 0.28, 2) / 0.22) *
                165
              : 0;
          const overheadWarmPendant =
            dy > 0.55 ? Math.exp(-Math.pow(dy - 0.82, 2) / 0.032) * 165 : 0;

          r = Math.min(255, r + leftStrip * 1.0 + rightStrip * 0.96 + frontSpecular * 1.0 + overheadWarmPendant * 1.0);
          g = Math.min(255, g + leftStrip * 0.9 + rightStrip * 0.88 + frontSpecular * 0.92 + overheadWarmPendant * 0.82);
          b = Math.min(255, b + leftStrip * 0.78 + rightStrip * 0.76 + frontSpecular * 0.8 + overheadWarmPendant * 0.54);

          const idx = (y * size + x) * 4;
          buf[idx] = Math.round(r);
          buf[idx + 1] = Math.round(g);
          buf[idx + 2] = Math.round(b);
          buf[idx + 3] = 255;
        }
      }
      faces.push(buf);
    }

    const isWebGpu = Boolean((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU);
    return new RawCubeTexture(
      scene,
      faces,
      size,
      Constants.TEXTUREFORMAT_RGBA,
      Constants.TEXTURETYPE_UNSIGNED_BYTE,
      !isWebGpu,
      false,
      isWebGpu ? Constants.TEXTURE_BILINEAR_SAMPLINGMODE : Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
    );
  } catch {
    return null;
  }
}

/**
 * Generates dark espresso walnut & veined stone textures for the luxury circular platform.
 */
export function createWalnutStonePlatformTexture(
  scene: Scene,
  namePrefix: string
): { diffuse: DynamicTexture; bump: Texture | null } {
  const tex = new DynamicTexture(`${namePrefix}-wood-diff`, { width: 512, height: 512 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  if (typeof ctx.createRadialGradient === 'function') {
    const rad = ctx.createRadialGradient(256, 256, 18, 256, 256, 256);
    rad.addColorStop(0, '#442D1E');
    rad.addColorStop(0.55, '#2E1E14');
    rad.addColorStop(0.88, '#1E140E');
    rad.addColorStop(1, '#140D09');
    ctx.fillStyle = rad;
  } else {
    ctx.fillStyle = '#2E1E14';
  }
  ctx.fillRect(0, 0, 512, 512);

  if (typeof ctx.beginPath === 'function' && typeof ctx.stroke === 'function') {
    for (let i = 0; i < 180; i++) {
      const y0 = (i / 180) * 512;
      const tone = i % 3 === 0 ? 'rgba(18, 10, 6, 0.28)' : 'rgba(118, 82, 54, 0.1)';
      ctx.strokeStyle = tone;
      ctx.lineWidth = 1 + (i % 4) * 0.65;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= 512; x += 32) {
        const wave = Math.sin(x * 0.02 + i * 0.45) * 6 + Math.cos(x * 0.008 - i) * 3;
        ctx.lineTo(x, y0 + wave);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.06)';
    ctx.lineWidth = 1.4;
    for (const r of [96, 152, 206, 238]) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  tex.update();
  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;

  let bump: Texture | null = null;
  const hasGl = Boolean((scene.getEngine() as unknown as { _gl?: unknown })._gl);
  if (hasGl) {
    try {
      const pbrWood = generatePbrTextureSet('platform-brushed-alloy', 64);
      const raw = RawTexture.CreateRGBATexture(
        pbrWood.normalRgba,
        pbrWood.resolution,
        pbrWood.resolution,
        scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE
      );
      raw.wrapU = Texture.WRAP_ADDRESSMODE;
      raw.wrapV = Texture.WRAP_ADDRESSMODE;
      raw.gammaSpace = false;
      raw.level = 0.2;
      bump = raw;
    } catch {
      bump = null;
    }
  }

  return { diffuse: tex, bump };
}

/**
 * Generates a soft contact shadow / ambient occlusion disc texture to ground every glass bottle.
 */
export function createBottleContactAoTexture(scene: Scene, name: string): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 128, height: 128 }, scene, true);
  tex.hasAlpha = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 128, 128);
  if (typeof ctx.createRadialGradient === 'function') {
    const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  tex.update();
  return tex;
}

/**
 * Creates natural, clear optical borosilicate glass + razor-sharp Fresnel rim highlights
 * (no milky plastic frost) + GLSL jewel liquid shaders.
 */
export function createSharedBottleMaterials(
  scene: Scene,
  envCube: RawCubeTexture | null,
  hasGpu: boolean,
  prefix = 'ws'
): SharedBottleMaterials {
  const disposableMats: Material[] = [];
  const disposableTex: Texture[] = [];

  let glassMicroNormal: RawTexture | null = null;
  if (hasGpu) {
    try {
      const pbrGlass = generatePbrTextureSet('platform-brushed-alloy', 64);
      glassMicroNormal = RawTexture.CreateRGBATexture(
        pbrGlass.normalRgba,
        pbrGlass.resolution,
        pbrGlass.resolution,
        scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE
      );
      glassMicroNormal.wrapU = Texture.WRAP_ADDRESSMODE;
      glassMicroNormal.wrapV = Texture.WRAP_ADDRESSMODE;
      glassMicroNormal.gammaSpace = false;
      glassMicroNormal.level = 0.06;
      disposableTex.push(glassMicroNormal);
    } catch {
      glassMicroNormal = null;
    }
  }

  // Ultra-clear optical crystal glass outer shell (neutral cool tint, zero plastic/blue halo)
  const glassOuterMat = new PBRMaterial(`${prefix}-glass-outer`, scene);
  glassOuterMat.albedoColor = new Color3(0.84, 0.9, 0.94);
  glassOuterMat.metallic = 0.03;
  glassOuterMat.roughness = 0.008;
  glassOuterMat.alpha = 0.02;
  glassOuterMat.indexOfRefraction = 1.52;
  glassOuterMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glassOuterMat.separateCullingPass = true;
  glassOuterMat.backFaceCulling = true;
  glassOuterMat.clearCoat.isEnabled = true;
  glassOuterMat.clearCoat.intensity = 1.0;
  glassOuterMat.clearCoat.roughness = 0.006;
  glassOuterMat.environmentIntensity = 1.85;
  if (glassMicroNormal) glassOuterMat.bumpTexture = glassMicroNormal;
  glassOuterMat.emissiveColor = Color3.Black();
  disposableMats.push(glassOuterMat);

  // Razor-crisp neutral optical Fresnel edge highlight (zero excessive blue outline)
  const glassFresnelMat = new StandardMaterial(`${prefix}-glass-fresnel`, scene);
  glassFresnelMat.diffuseColor = Color3.Black();
  glassFresnelMat.specularColor = new Color3(0.96, 0.98, 1.0);
  glassFresnelMat.specularPower = 420;
  glassFresnelMat.emissiveColor = new Color3(0.16, 0.2, 0.24);
  glassFresnelMat.alpha = 0.13;
  glassFresnelMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glassFresnelMat.disableDepthWrite = true;
  glassFresnelMat.backFaceCulling = true;
  if (envCube) {
    glassFresnelMat.reflectionTexture = envCube;
    glassFresnelMat.reflectionFresnelParameters = new FresnelParameters();
    glassFresnelMat.reflectionFresnelParameters.isEnabled = true;
    glassFresnelMat.reflectionFresnelParameters.bias = 0.0;
    glassFresnelMat.reflectionFresnelParameters.power = 11.5;
    glassFresnelMat.reflectionFresnelParameters.leftColor = new Color3(0.86, 0.91, 0.96);
    glassFresnelMat.reflectionFresnelParameters.rightColor = Color3.Black();
  }
  glassFresnelMat.opacityFresnelParameters = new FresnelParameters();
  glassFresnelMat.opacityFresnelParameters.isEnabled = true;
  glassFresnelMat.opacityFresnelParameters.bias = 0.0;
  glassFresnelMat.opacityFresnelParameters.power = 13.5;
  glassFresnelMat.opacityFresnelParameters.leftColor = Color3.White();
  glassFresnelMat.opacityFresnelParameters.rightColor = Color3.Black();

  glassFresnelMat.emissiveFresnelParameters = new FresnelParameters();
  glassFresnelMat.emissiveFresnelParameters.isEnabled = true;
  glassFresnelMat.emissiveFresnelParameters.bias = 0.0;
  glassFresnelMat.emissiveFresnelParameters.power = 11.5;
  glassFresnelMat.emissiveFresnelParameters.leftColor = new Color3(0.76, 0.9, 1.0);
  glassFresnelMat.emissiveFresnelParameters.rightColor = Color3.Black();
  disposableMats.push(glassFresnelMat);

  // Ultra-faint inner glass wall thickness outline
  const glassInnerMat = new PBRMaterial(`${prefix}-glass-inner`, scene);
  glassInnerMat.albedoColor = new Color3(0.38, 0.5, 0.64);
  glassInnerMat.metallic = 0.04;
  glassInnerMat.roughness = 0.025;
  glassInnerMat.alpha = 0.016;
  glassInnerMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glassInnerMat.backFaceCulling = false;
  glassInnerMat.emissiveColor = Color3.Black();
  disposableMats.push(glassInnerMat);

  // Clear optical crystal foot dome lens
  const glassCrystalBaseMat = new PBRMaterial(`${prefix}-glass-base-lens`, scene);
  glassCrystalBaseMat.albedoColor = new Color3(0.45, 0.6, 0.78);
  glassCrystalBaseMat.metallic = 0.06;
  glassCrystalBaseMat.roughness = 0.015;
  glassCrystalBaseMat.alpha = 0.055;
  glassCrystalBaseMat.indexOfRefraction = 1.56;
  glassCrystalBaseMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glassCrystalBaseMat.clearCoat.isEnabled = true;
  glassCrystalBaseMat.clearCoat.intensity = 1.0;
  glassCrystalBaseMat.clearCoat.roughness = 0.012;
  glassCrystalBaseMat.emissiveColor = Color3.Black();
  disposableMats.push(glassCrystalBaseMat);

  // Polished clear crystal lip
  const glassRimMat = new PBRMaterial(`${prefix}-glass-rim`, scene);
  glassRimMat.albedoColor = new Color3(0.86, 0.92, 0.96);
  glassRimMat.metallic = 0.1;
  glassRimMat.roughness = 0.012;
  glassRimMat.alpha = 0.16;
  glassRimMat.indexOfRefraction = 1.54;
  glassRimMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glassRimMat.clearCoat.isEnabled = true;
  glassRimMat.clearCoat.intensity = 1.0;
  glassRimMat.clearCoat.roughness = 0.008;
  glassRimMat.emissiveColor = new Color3(0.015, 0.018, 0.022);
  disposableMats.push(glassRimMat);

  // Subtle brushed champagne-gold collar ring at base
  const goldBaseRingMat = new PBRMaterial(`${prefix}-gold-heel`, scene);
  goldBaseRingMat.albedoColor = Color3.FromHexString('#D4AF37').toLinearSpace();
  goldBaseRingMat.metallic = 0.92;
  goldBaseRingMat.roughness = 0.22;
  goldBaseRingMat.clearCoat.isEnabled = true;
  goldBaseRingMat.clearCoat.intensity = 0.5;
  goldBaseRingMat.clearCoat.roughness = 0.12;
  goldBaseRingMat.emissiveColor = new Color3(0.05, 0.035, 0.008);
  disposableMats.push(goldBaseRingMat);

  const liquidShaders = buildAllLiquidShaders(scene, hasGpu, BOTTLE_LIQUID_R, prefix);
  const liquidHexLinear = new Map<LiquidColorId, Color3>();
  for (const [id, handle] of liquidShaders.entries()) {
    liquidHexLinear.set(id, handle.linearHex);
  }

  return {
    glassOuterMat,
    glassFresnelMat,
    glassInnerMat,
    glassCrystalBaseMat,
    glassRimMat,
    goldBaseRingMat,
    liquidShaders,
    liquidHexLinear,
    disposableMats,
    disposableTex,
  };
}

export interface BuiltBottleMeshes {
  outerGlass: Mesh;
  fresnelShell: Mesh;
  innerGlass: Mesh;
  crystalFoot: Mesh;
  glassRim: Mesh;
  goldRing: Mesh;
}

export function buildBottleGlassGeometry(
  scene: Scene,
  parent: TransformNode,
  name: string,
  mats: SharedBottleMaterials,
  shadowGen: ShadowGenerator | null,
  tessellation = 40
): BuiltBottleMeshes {
  const outerGlass = MeshBuilder.CreateLathe(
    `${name}-outer`,
    { shape: BOTTLE_OUTER_PROFILE, tessellation, sideOrientation: Mesh.FRONTSIDE },
    scene
  );
  outerGlass.parent = parent;
  outerGlass.material = mats.glassOuterMat;
  outerGlass.alphaIndex = 2;
  outerGlass.isPickable = false;
  shadowGen?.addShadowCaster(outerGlass);

  const fresnelShell = MeshBuilder.CreateLathe(
    `${name}-fresnel`,
    { shape: BOTTLE_OUTER_PROFILE, tessellation, sideOrientation: Mesh.FRONTSIDE },
    scene
  );
  fresnelShell.parent = parent;
  fresnelShell.scaling.set(1.003, 1.001, 1.003);
  fresnelShell.material = mats.glassFresnelMat;
  fresnelShell.alphaIndex = 4;
  fresnelShell.isPickable = false;

  const innerGlass = MeshBuilder.CreateLathe(
    `${name}-inner`,
    { shape: BOTTLE_INNER_PROFILE, tessellation: Math.max(24, tessellation - 8), sideOrientation: Mesh.DOUBLESIDE },
    scene
  );
  innerGlass.parent = parent;
  innerGlass.material = mats.glassInnerMat;
  innerGlass.alphaIndex = 1;
  innerGlass.isPickable = false;

  const crystalFoot = MeshBuilder.CreateCylinder(
    `${name}-foot`,
    { diameterTop: 0.9, diameterBottom: 0.72, height: 0.14, tessellation: Math.max(24, tessellation - 8) },
    scene
  );
  crystalFoot.parent = parent;
  crystalFoot.position.y = 0.105;
  crystalFoot.material = mats.glassCrystalBaseMat;
  crystalFoot.alphaIndex = 1;
  crystalFoot.isPickable = false;

  const glassRim = MeshBuilder.CreateTorus(
    `${name}-rim`,
    { diameter: 0.59, thickness: 0.056, tessellation: Math.max(28, tessellation - 4) },
    scene
  );
  glassRim.parent = parent;
  glassRim.position.y = BOTTLE_RIM_Y - 0.008;
  glassRim.material = mats.glassRimMat;
  glassRim.alphaIndex = 3;
  glassRim.isPickable = false;

  const goldRing = MeshBuilder.CreateTorus(
    `${name}-gold-ring`,
    { diameter: 0.97, thickness: 0.044, tessellation: Math.max(28, tessellation - 4) },
    scene
  );
  goldRing.parent = parent;
  goldRing.position.y = 0.088;
  goldRing.scaling.y = 0.76;
  goldRing.material = mats.goldBaseRingMat;
  goldRing.isPickable = false;

  return { outerGlass, fresnelShell, innerGlass, crystalFoot, glassRim, goldRing };
}
