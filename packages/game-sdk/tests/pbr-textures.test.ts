import { describe, expect, it } from 'vitest';
import {
  GAME_PBR_RECIPES,
  createPlayGridStudioHdrCubeData,
  generatePbrTextureSet,
  type PbrSurfacePresetId,
} from '../src/pbr-textures.js';

describe('PlayGrid PBR Texture Synthesis & Material Recipes', () => {
  it('defines distinct metallic, dielectric, clearcoat, and SSS properties per surface', () => {
    expect(GAME_PBR_RECIPES['automotive-clearcoat'].clearCoat.enabled).toBe(true);
    expect(GAME_PBR_RECIPES['tire-rubber-tread'].metallic).toBe(0);
    expect(GAME_PBR_RECIPES['tire-rubber-tread'].roughness).toBeGreaterThan(0.75);
    expect(GAME_PBR_RECIPES['brake-disc-steel'].metallic).toBeGreaterThan(0.9);
    expect(GAME_PBR_RECIPES['snake-scale-organic'].subsurfaceScattering.enabled).toBe(true);
    expect(GAME_PBR_RECIPES['robot-armor-painted'].subsurfaceScattering.enabled).toBe(false);
  });

  it('generates normalized tangent-space normal maps and channel-packed ORM textures', () => {
    const presets: PbrSurfacePresetId[] = [
      'automotive-clearcoat',
      'tire-rubber-tread',
      'robot-armor-painted',
      'snake-scale-organic',
      'platform-brushed-alloy',
    ];

    for (const preset of presets) {
      const set = generatePbrTextureSet(preset, 32);
      expect(set.albedoRgba.length).toBe(32 * 32 * 4);
      expect(set.normalRgba.length).toBe(32 * 32 * 4);
      expect(set.ormRgba.length).toBe(32 * 32 * 4);

      // Verify tangent-space normals point outward (Z > 127) and stay normalized
      let maxWear = 0;
      let maxGrime = 0;
      for (let i = 0; i < 32 * 32; i++) {
        const p4 = i * 4;
        const nx = (set.normalRgba[p4] / 255) * 2 - 1;
        const ny = (set.normalRgba[p4 + 1] / 255) * 2 - 1;
        const nz = (set.normalRgba[p4 + 2] / 255) * 2 - 1;
        const len = Math.hypot(nx, ny, nz);
        expect(nz).toBeGreaterThan(0.2);
        expect(len).toBeGreaterThan(0.95);
        expect(len).toBeLessThan(1.05);
        if (set.edgeWearMask[i] > maxWear) maxWear = set.edgeWearMask[i];
        if (set.grimeMask[i] > maxGrime) maxGrime = set.grimeMask[i];
      }
      expect(maxWear).toBeGreaterThan(0.05);
      expect(maxGrime).toBeGreaterThan(0.02);
    }
  });

  it('synthesizes 6 IBL cubemap faces calibrated for PlayGrid obsidian & copper rim lighting', () => {
    const faces = createPlayGridStudioHdrCubeData(16);
    expect(faces).toHaveLength(6);
    for (const face of faces) {
      expect(face.length).toBe(16 * 16 * 4);
    }
  });
});
