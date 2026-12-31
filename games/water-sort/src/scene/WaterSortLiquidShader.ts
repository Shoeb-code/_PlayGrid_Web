import {
  Color3,
  Effect,
  Material,
  PBRMaterial,
  Scene,
  ShaderMaterial,
  Vector3,
} from '@babylonjs/core';
import { LIQUID_COLORS, type LiquidColorId } from '../types.js';

const VERT_NAME = 'wsLiquidVertexShader';
const FRAG_NAME = 'wsLiquidFragmentShader';

let shadersRegistered = false;

export function registerWaterSortLiquidShaders(): void {
  if (shadersRegistered) return;
  shadersRegistered = true;

  Effect.ShadersStore[VERT_NAME] = `
    precision highp float;

    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;

    uniform mat4 worldViewProjection;
    uniform mat4 world;
    uniform float uTime;
    uniform float uSloshAmp;
    uniform float uTiltRad;
    uniform float uIsMeniscus;
    uniform float uMaxR;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec2 vUv;
    varying float vTopFactor;
    varying float vRadialNorm;

    void main(void) {
      vec3 pos = position;
      vec3 nrm = normal;

      float radial = length(pos.xz) / max(0.001, uMaxR);
      float topCap = max(uIsMeniscus, smoothstep(0.35, 0.85, nrm.y));

      if (topCap > 0.01) {
        // Subtle organic capillary meniscus climb near glass wall + slight center dip + animated surface ripple
        float rNorm = clamp(radial, 0.0, 1.0);
        float meniscusCurve = pow(rNorm, 2.4) * 0.032 - (1.0 - rNorm) * 0.008;
        float wave1 = sin(pos.x * 7.2 + uTime * 3.6) * cos(pos.z * 6.4 - uTime * 2.9);
        float wave2 = sin((pos.x + pos.z) * 10.5 - uTime * 5.2) * 0.45;
        float slosh = (wave1 + wave2) * uSloshAmp * (0.35 + 0.65 * clamp(radial, 0.0, 1.0));
        float tiltOffset = -pos.x * sin(uTiltRad) * 0.14;
        pos.y += (meniscusCurve + slosh + tiltOffset) * topCap;
      }

      vec4 wp = world * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(world) * nrm);
      vUv = uv;
      vTopFactor = topCap;
      vRadialNorm = clamp(radial, 0.0, 1.0);

      gl_Position = worldViewProjection * vec4(pos, 1.0);
    }
  `;

  Effect.ShadersStore[FRAG_NAME] = `
    precision highp float;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec2 vUv;
    varying float vTopFactor;
    varying float vRadialNorm;

    uniform vec3 cameraPosition;
    uniform float uTime;
    uniform vec3 uBaseColor;
    uniform vec3 uDeepColor;
    uniform vec3 uRimColor;
    uniform float uAlpha;
    uniform float uIsMeniscus;

    void main(void) {
      vec3 N = normalize(vWorldNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(cameraPosition - vWorldPos);

      float ndotv = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, 2.8);

      // Beer-Lambert internal depth absorption: deep rich core, saturated translucent edge
      float depthFactor = mix(0.68, 0.05, fresnel);
      vec3 bodyCol = mix(uBaseColor, uDeepColor, depthFactor);

      // Subtle animated internal liquid caustic shimmer
      float caustic = sin(vWorldPos.y * 5.4 - uTime * 1.9 + vWorldPos.x * 3.1) * 0.025
                    + cos(vWorldPos.z * 4.8 + uTime * 1.4) * 0.015;
      bodyCol += uBaseColor * max(0.0, caustic);

      // Dual studio light specular response (controlled warm key + subtle cool rim)
      vec3 keyDir = normalize(vec3(0.42, 0.82, -0.52));
      vec3 rimDir = normalize(vec3(-0.45, 0.35, 0.85));
      float diff = max(dot(N, keyDir), 0.0) * 0.36 + 0.64;
      vec3 Hkey = normalize(keyDir + V);
      vec3 Hrim = normalize(rimDir + V);
      float specKey = pow(max(dot(N, Hkey), 0.0), 112.0) * 0.32;
      float specRim = pow(max(dot(N, Hrim), 0.0), 56.0) * 0.16;

      vec3 lit = bodyCol * diff;
      // Edge subsurface light transmission & crisp meniscus without pastel washout
      lit += uRimColor * fresnel * 0.24;
      float meniscusGlow = smoothstep(0.65, 1.0, vRadialNorm) * max(vTopFactor, uIsMeniscus);
      lit += uRimColor * meniscusGlow * 0.16;
      lit += vec3(1.0, 0.94, 0.84) * specKey + vec3(0.74, 0.86, 1.0) * specRim;

      // Preserve genuine dark jewel saturation without artificial brightness boost
      lit = clamp(lit, 0.0, 1.0);

      float alpha = clamp(mix(uAlpha * 0.92, min(0.99, uAlpha + 0.03), depthFactor), 0.86, 0.99);
      gl_FragColor = vec4(lit, alpha);
    }
  `;
}

export interface LiquidMaterialHandle {
  bodyMat: Material;
  meniscusMat: Material;
  linearHex: Color3;
  setWaveState: (timeSec: number, sloshAmp: number, tiltRad: number) => void;
  dispose: () => void;
}

export function createLiquidShaderPair(
  scene: Scene,
  colorId: LiquidColorId,
  hex: string,
  hasGl: boolean,
  maxRadius: number,
  prefix = 'ws'
): LiquidMaterialHandle {
  const srgb = Color3.FromHexString(hex);
  const linearCol = srgb.toLinearSpace();

  if (!hasGl) {
    const fallback = new PBRMaterial(`${prefix}-liq-fb-${colorId}`, scene);
    fallback.albedoColor = linearCol;
    fallback.emissiveColor = linearCol.scale(0.05);
    fallback.metallic = 0.04;
    fallback.roughness = 0.05;
    fallback.alpha = 0.94;
    fallback.transparencyMode = Material.MATERIAL_ALPHABLEND;
    return {
      bodyMat: fallback,
      meniscusMat: fallback,
      linearHex: linearCol,
      setWaveState: () => undefined,
      dispose: () => fallback.dispose(),
    };
  }

  registerWaterSortLiquidShaders();

  const baseColor = new Color3(srgb.r * 0.94, srgb.g * 0.94, srgb.b * 0.94);
  const deepColor = new Color3(srgb.r * 0.44, srgb.g * 0.44, srgb.b * 0.44);
  const rimColor = new Color3(
    Math.min(1, srgb.r * 1.28 + 0.02),
    Math.min(1, srgb.g * 1.28 + 0.02),
    Math.min(1, srgb.b * 1.28 + 0.02)
  );

  const makeMat = (suffix: string, isMeniscus: number): ShaderMaterial => {
    const sm = new ShaderMaterial(
      `${prefix}-glsl-${colorId}-${suffix}`,
      scene,
      { vertex: 'wsLiquid', fragment: 'wsLiquid' },
      {
        attributes: ['position', 'normal', 'uv'],
        uniforms: [
          'worldViewProjection',
          'world',
          'cameraPosition',
          'uTime',
          'uSloshAmp',
          'uTiltRad',
          'uIsMeniscus',
          'uMaxR',
          'uBaseColor',
          'uDeepColor',
          'uRimColor',
          'uAlpha',
        ],
        needAlphaBlending: true,
      }
    );
    sm.setColor3('uBaseColor', baseColor);
    sm.setColor3('uDeepColor', deepColor);
    sm.setColor3('uRimColor', rimColor);
    sm.setFloat('uAlpha', 0.94);
    sm.setFloat('uTime', 0);
    sm.setFloat('uSloshAmp', 0.005);
    sm.setFloat('uTiltRad', 0);
    sm.setFloat('uIsMeniscus', isMeniscus);
    sm.setFloat('uMaxR', maxRadius);
    sm.setVector3('cameraPosition', scene.activeCamera?.position ?? new Vector3(0, 4, -12));
    sm.backFaceCulling = isMeniscus > 0.5 ? false : true;
    return sm;
  };

  const bodyMat = makeMat('body', 0);
  const meniscusMat = makeMat('men', 1);

  return {
    bodyMat,
    meniscusMat,
    linearHex: linearCol,
    setWaveState: (timeSec: number, sloshAmp: number, tiltRad: number) => {
      const camPos = scene.activeCamera?.position;
      bodyMat.setFloat('uTime', timeSec);
      bodyMat.setFloat('uSloshAmp', sloshAmp);
      bodyMat.setFloat('uTiltRad', tiltRad);
      meniscusMat.setFloat('uTime', timeSec);
      meniscusMat.setFloat('uSloshAmp', sloshAmp);
      meniscusMat.setFloat('uTiltRad', tiltRad);
      if (camPos) {
        bodyMat.setVector3('cameraPosition', camPos);
        meniscusMat.setVector3('cameraPosition', camPos);
      }
    },
    dispose: () => {
      bodyMat.dispose();
      meniscusMat.dispose();
    },
  };
}

export function buildAllLiquidShaders(
  scene: Scene,
  hasGl: boolean,
  maxRadius: number,
  prefix = 'ws'
): Map<LiquidColorId, LiquidMaterialHandle> {
  const map = new Map<LiquidColorId, LiquidMaterialHandle>();
  for (const c of LIQUID_COLORS) {
    map.set(c.id, createLiquidShaderPair(scene, c.id, c.hex, hasGl, maxRadius, prefix));
  }
  return map;
}
