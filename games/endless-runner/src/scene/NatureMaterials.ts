import {
  Color3,
  DynamicTexture,
  Effect,
  Material,
  PBRMaterial,
  Scene,
  ShaderMaterial,
  Texture,
  Vector3,
} from '@babylonjs/core';
import type { WorldDefinition } from '../types.js';

export type WoodTone = 'oak' | 'honey' | 'walnut' | 'gold';
export type FoliageSpecies = 'oak' | 'pine' | 'autumn' | 'palm' | 'shrub';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Unified 1024x1024 beveled horizontal wooden plank deck texture pair (Diffuse + Normal).
 * Renders warm, continuous honey-oak planks with subtle 6% natural hue variance,
 * carved plank seams, wood grain, and iron edge nails — zero zebra stripes or white slabs.
 */
export function createUnifiedBridgeDeckTextures(scene: Scene): {
  diff: DynamicTexture;
  nor: DynamicTexture;
} {
  const diff = new DynamicTexture('bridgeDeckDiff', { width: 1024, height: 1024 }, scene, true);
  diff.gammaSpace = true;
  diff.wrapU = Texture.WRAP_ADDRESSMODE;
  diff.wrapV = Texture.WRAP_ADDRESSMODE;
  const nor = new DynamicTexture('bridgeDeckNor', { width: 1024, height: 1024 }, scene, true);
  nor.gammaSpace = false;
  nor.wrapU = Texture.WRAP_ADDRESSMODE;
  nor.wrapV = Texture.WRAP_ADDRESSMODE;

  const dCtx = diff.getContext() as unknown as CanvasRenderingContext2D;
  const nCtx = nor.getContext() as unknown as CanvasRenderingContext2D;

  // Neutral normal background (0.5, 0.5, 1.0 -> #8080FF)
  nCtx.fillStyle = '#8080FF';
  nCtx.fillRect(0, 0, 1024, 1024);

  const rand = seededRand(907);
  const PLANK_ROWS = 14;
  const rowH = 1024 / PLANK_ROWS;

  // Harmonious warm Honey-Oak palette (all within natural medium brown — no white or black!)
  const boardTones = ['#B5743E', '#AC6B36', '#BD7C44', '#A66633', '#B97841', '#AE6D38'];

  for (let r = 0; r < PLANK_ROWS; r++) {
    const y0 = r * rowH;
    // Two staggered vertical board splits across each horizontal bridge plank
    const s1 = 220 + ((r * 211) % 240);
    const s2 = 590 + ((r * 173 + 90) % 230);
    const segments: Array<[number, number]> = [
      [0, s1],
      [s1, s2],
      [s2, 1024],
    ];

    for (let si = 0; si < segments.length; si++) {
      const [sx0, sx1] = segments[si];
      const sw = sx1 - sx0;
      const tone = boardTones[(r * 3 + si * 2 + Math.floor(rand() * 2)) % boardTones.length];
      dCtx.fillStyle = tone;
      dCtx.fillRect(sx0, y0, sw, rowH);
    }

    // Subtle lengthwise painterly wood grain
    for (let g = 0; g < 14; g++) {
      const gy = y0 + 7 + (g / 14) * (rowH - 14);
      dCtx.strokeStyle = g % 3 === 0 ? '#CE8E55' : '#8A4F23';
      dCtx.globalAlpha = g % 3 === 0 ? 0.2 : 0.24;
      dCtx.lineWidth = 2.2 + rand() * 3.0;
      dCtx.beginPath();
      dCtx.moveTo(0, gy);
      const wave = (rand() - 0.5) * 9;
      dCtx.bezierCurveTo(340, gy + wave, 680, gy - wave, 1024, gy + (rand() - 0.5) * 5);
      dCtx.stroke();
    }

    // Subtle wood knot
    dCtx.globalAlpha = 0.2;
    dCtx.strokeStyle = '#75411B';
    dCtx.lineWidth = 2;
    const kx = 140 + rand() * 740;
    const ky = y0 + rowH * (0.35 + rand() * 0.3);
    dCtx.beginPath();
    dCtx.ellipse(kx, ky, 13, 4.5, 0.05, 0, Math.PI * 2);
    dCtx.stroke();
    dCtx.globalAlpha = 1;

    // Beveled plank top highlight + dark wood seam groove (both Diffuse & Normal!)
    const bevel = dCtx.createLinearGradient(0, y0, 0, y0 + rowH);
    bevel.addColorStop(0.0, '#4A260E');
    bevel.addColorStop(0.05, '#D89A5F');
    bevel.addColorStop(0.15, 'rgba(0,0,0,0)');
    bevel.addColorStop(0.87, 'rgba(0,0,0,0)');
    bevel.addColorStop(0.955, '#5C3114');
    bevel.addColorStop(1.0, '#43210B');
    dCtx.fillStyle = bevel;
    dCtx.fillRect(0, y0, 1024, rowH);

    // Normal map bevel slope along Y
    nCtx.fillStyle = '#80D8FF';
    nCtx.fillRect(0, y0 + 2, 1024, 5);
    nCtx.fillStyle = '#8028FF';
    nCtx.fillRect(0, y0 + rowH - 7, 1024, 5);
    nCtx.fillStyle = '#8080FF';
    nCtx.fillRect(0, y0, 1024, 2);

    // Vertical board join grooves & forged iron edge nails
    for (const splitX of [s1, s2]) {
      dCtx.fillStyle = '#4B2810';
      dCtx.fillRect(splitX - 1, y0, 3, rowH);
      nCtx.fillStyle = '#3880FF';
      nCtx.fillRect(splitX - 2, y0, 2, rowH);
      nCtx.fillStyle = '#C880FF';
      nCtx.fillRect(splitX + 1, y0, 2, rowH);
    }

    for (const nx of [36, s1 - 14, s1 + 14, s2 - 14, s2 + 14, 988]) {
      for (const ny of [y0 + rowH * 0.28, y0 + rowH * 0.72]) {
        dCtx.fillStyle = '#38302A';
        dCtx.beginPath();
        dCtx.arc(nx, ny, 4.0, 0, Math.PI * 2);
        dCtx.fill();
      }
    }
  }

  // Subtle natural lane sheen + soft curb edge shading (zero painted stripes or white lines)
  for (const laneCenterFrac of [0.19, 0.5, 0.81]) {
    const cx = laneCenterFrac * 1024;
    const wg = dCtx.createLinearGradient(cx - 52, 0, cx + 52, 0);
    wg.addColorStop(0, 'rgba(255, 224, 170, 0)');
    wg.addColorStop(0.5, 'rgba(255, 226, 178, 0.09)');
    wg.addColorStop(1, 'rgba(255, 224, 170, 0)');
    dCtx.fillStyle = wg;
    dCtx.fillRect(cx - 52, 0, 104, 1024);
  }
  const leftShade = dCtx.createLinearGradient(0, 0, 48, 0);
  leftShade.addColorStop(0, 'rgba(60, 28, 10, 0.24)');
  leftShade.addColorStop(1, 'rgba(60, 28, 10, 0)');
  dCtx.fillStyle = leftShade;
  dCtx.fillRect(0, 0, 48, 1024);

  const rightShade = dCtx.createLinearGradient(976, 0, 1024, 0);
  rightShade.addColorStop(0, 'rgba(60, 28, 10, 0)');
  rightShade.addColorStop(1, 'rgba(60, 28, 10, 0.24)');
  dCtx.fillStyle = rightShade;
  dCtx.fillRect(976, 0, 48, 1024);

  diff.update();
  nor.update();
  return { diff, nor };
}

/**
 * Hand-painted stylized wood grain texture for railings, beams, and posts.
 */
export function createStylizedWoodTexture(scene: Scene, tone: WoodTone): DynamicTexture {
  const tex = new DynamicTexture(`stylizedWood-${tone}`, { width: 512, height: 256 }, scene, true);
  tex.gammaSpace = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const palette: Record<WoodTone, { base: string; grain: string; highlight: string }> = {
    oak: { base: '#A86736', grain: '#7E4921', highlight: '#C27E48' },
    honey: { base: '#BA783E', grain: '#8F5524', highlight: '#D29054' },
    walnut: { base: '#7B4A27', grain: '#542F16', highlight: '#945E36' },
    gold: { base: '#C48341', grain: '#945C24', highlight: '#DA9B58' },
  };
  const p = palette[tone];

  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, 512, 256);

  const rand = seededRand(tone.charCodeAt(0) * 131);
  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * 256;
    ctx.strokeStyle = i % 3 === 0 ? p.highlight : p.grain;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 3 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const wave = (rand() - 0.5) * 16;
    ctx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  tex.update();
  return tex;
}

/**
 * Hand-painted warm brown tree bark texture with organic vertical ridges (zero white/chalky trunks).
 */
export function createStylizedBarkTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('stylizedBarkTex', { width: 256, height: 512 }, scene, true);
  tex.gammaSpace = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#6B3E1E';
  ctx.fillRect(0, 0, 256, 512);

  const rand = seededRand(409);
  for (let i = 0; i < 48; i++) {
    const x = rand() * 256;
    const w = 4 + rand() * 8;
    ctx.fillStyle = i % 3 === 0 ? '#85522E' : i % 2 === 0 ? '#4A2811' : '#5C3419';
    ctx.globalAlpha = 0.58;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 14, 256, x + (rand() - 0.5) * 8, 512);
    ctx.lineTo(x + w, 512);
    ctx.quadraticCurveTo(x + w + (rand() - 0.5) * 14, 256, x + w, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  tex.update();
  return tex;
}

export function createStylizedFoliageTexture(
  scene: Scene,
  species: FoliageSpecies,
  world: WorldDefinition
): DynamicTexture {
  const tex = new DynamicTexture(`stylizedFoliage-${species}-${world.slug}`, { width: 512, height: 512 }, scene, true);
  tex.gammaSpace = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const isAutumn = species === 'autumn' || (species === 'shrub' && world.slug === 'autumn-forest');
  const palettes: Record<FoliageSpecies, string[]> = {
    oak: ['#185E2F', '#237B3D', '#329848', '#52B748', '#75CE4C'],
    pine: ['#134D2C', '#1D683D', '#2B834B', '#42A056'],
    autumn: ['#9B2E10', '#C94B14', '#EB7114', '#F6A00D', '#FBC12A'],
    palm: ['#1A6632', '#28863D', '#47A846', '#72C94F'],
    shrub: isAutumn
      ? ['#943410', '#C65414', '#E87E16', '#F8AA24']
      : ['#1A6430', '#28853D', '#49AA45', '#74CA4D'],
  };
  const colors = palettes[species];

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, colors[colors.length - 1]);
  grad.addColorStop(0.55, colors[1]);
  grad.addColorStop(1, colors[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(species.charCodeAt(0) * 173 + world.id * 41);
  for (let i = 0; i < 380; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const col = colors[Math.min(colors.length - 1, Math.floor((1 - y / 512) * 1.4 + rand() * (colors.length - 1)))];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 + rand() * 16, 10 + rand() * 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalAlpha = 1;
  tex.update();
  return tex;
}

export function createStylizedGrassTexture(scene: Scene, world: WorldDefinition): DynamicTexture {
  const tex = new DynamicTexture(`stylizedGrass-${world.slug}`, { width: 512, height: 512 }, scene, true);
  tex.gammaSpace = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const isAutumn = world.slug === 'autumn-forest';
  const isMountain = world.slug === 'mountain-trail';
  const bg = isAutumn ? '#9E7328' : isMountain ? '#3C7E48' : '#439E3E';
  const tufts = isAutumn
    ? ['#875E1D', '#B58531', '#CA973C', '#785219']
    : isMountain
      ? ['#2F683A', '#498F4F', '#5CA55A', '#275931']
      : ['#308235', '#4DB046', '#67C44D', '#286E2C'];

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(world.id * 271);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = tufts[Math.floor(rand() * tufts.length)];
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, rand() * 512, 8 + rand() * 14, 5 + rand() * 9, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.65;
  ctx.lineCap = 'round';
  for (let b = 0; b < 240; b++) {
    const bx = rand() * 512;
    const by = rand() * 512;
    ctx.strokeStyle = tufts[b % tufts.length];
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx - 3, by - 8, bx - 6, by - 13);
    ctx.moveTo(bx + 3, by);
    ctx.quadraticCurveTo(bx + 5, by - 9, bx + 8, by - 14);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  tex.update();
  return tex;
}

export function createStylizedRockTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('stylizedRockTex', { width: 512, height: 512 }, scene, true);
  tex.gammaSpace = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#5F757A';
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(811);
  const shades = ['#4B6066', '#71878A', '#839798', '#44575D'];
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = shades[i % shades.length];
    ctx.globalAlpha = 0.44;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, rand() * 512, 16 + rand() * 34, 10 + rand() * 20, rand() * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  tex.update();
  return tex;
}

export function createStylizedSkyTexture(scene: Scene, world: WorldDefinition): DynamicTexture {
  const tex = new DynamicTexture(`stylizedSky-${world.slug}`, { width: 256, height: 256 }, scene, true);
  tex.gammaSpace = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const g = ctx.createLinearGradient(0, 0, 0, 256);

  if (world.slug === 'autumn-forest' || world.slug === 'sky-valley') {
    g.addColorStop(0, '#3687D6');
    g.addColorStop(0.36, '#6EB9EC');
    g.addColorStop(0.54, '#FAD09E');
    g.addColorStop(1, '#FCE3BE');
  } else if (world.slug === 'mountain-trail') {
    g.addColorStop(0, '#2A7FD9');
    g.addColorStop(0.38, '#69BCF2');
    g.addColorStop(0.56, '#C4E7FB');
    g.addColorStop(1, '#DCF1FD');
  } else {
    g.addColorStop(0, '#1B82E6');
    g.addColorStop(0.36, '#56BDF7');
    g.addColorStop(0.55, '#B2E6FE');
    g.addColorStop(1, '#D3F2FF');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  tex.update();
  return tex;
}

export function createCoinEmbossedBumpTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('coinEmbossedBump', { width: 256, height: 256 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#F5F5F5';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? 58 : 22;
    const x = 128 + Math.cos(angle) * rad;
    const y = 128 + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  tex.update();
  return tex;
}

/**
 * Creates stylized turquoise/blue river water material:
 * custom animated GLSL ShaderMaterial on WebGL2 and PBR animated bump fallback on WebGPU.
 */
export function createStylizedWaterMaterial(
  scene: Scene,
  world: WorldDefinition,
  disposables: Array<Texture | DynamicTexture>
): { material: Material; shader: ShaderMaterial | null; scrollTex: Texture | null } {
  const isTrop = world.slug === 'tropical-paradise';
  if (scene.getEngine().isWebGPU) {
    const mat = new PBRMaterial(`stylizedWaterWebGpu-${world.slug}`, scene);
    mat.albedoColor = isTrop ? Color3.FromHexString('#1BC6D6') : Color3.FromHexString('#148EC4');
    mat.emissiveColor = mat.albedoColor.scale(0.18);
    mat.metallic = 0.08;
    mat.roughness = 0.14;
    const bump = new Texture('/stratos-runner/textures/waterbump.png', scene);
    bump.uScale = 12;
    bump.vScale = 22;
    disposables.push(bump);
    mat.bumpTexture = bump;
    mat.bumpTexture.level = 0.4;
    return { material: mat, shader: null, scrollTex: bump };
  }

  if (!Effect.ShadersStore['stylizedWaterVertexShader']) {
    Effect.ShadersStore['stylizedWaterVertexShader'] = `
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 worldViewProjection;
      uniform mat4 world;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vWave;

      void main(void) {
        vec4 wp = world * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.45 + wp.z * 0.25 + uTime * 2.2) * 0.08;
        float w2 = cos(wp.x * 0.28 - wp.z * 0.38 + uTime * 1.6) * 0.06;
        wp.y += w1 + w2;
        vWave = (w1 + w2);
        vWorldPos = wp.xyz;
        vUv = uv;
        gl_Position = worldViewProjection * vec4(position.x, position.y + w1 + w2, position.z, 1.0);
      }
    `;
  }

  if (!Effect.ShadersStore['stylizedWaterFragmentShader']) {
    Effect.ShadersStore['stylizedWaterFragmentShader'] = `
      precision highp float;
      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vWave;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float voronoiFoam(vec2 uv) {
        vec2 g = floor(uv);
        vec2 f = fract(uv);
        float minD = 1.0;
        for (int y = -1; y <= 1; y++) {
          for (int x = -1; x <= 1; x++) {
            vec2 off = vec2(float(x), float(y));
            float h = hash21(g + off);
            vec2 pt = off + 0.5 + 0.35 * sin(uTime * 1.1 + 6.2831 * vec2(h, fract(h * 17.3)));
            float d = length(pt - f);
            minD = min(minD, d);
          }
        }
        return minD;
      }

      void main(void) {
        vec2 flowA = vWorldPos.xz * 0.17 + vec2(0.0, -uTime * 0.55);
        vec2 flowB = vWorldPos.xz * 0.11 + vec2(uTime * 0.12, -uTime * 0.35);
        float cellA = voronoiFoam(flowA);
        float cellB = voronoiFoam(flowB);
        float foamBand = smoothstep(0.56, 0.72, cellA * 0.65 + cellB * 0.45);

        float bankProx = smoothstep(10.0, 26.0, abs(vWorldPos.x));
        vec3 baseCol = mix(uDeepColor, uShallowColor, 0.38 + bankProx * 0.54 + vWave * 2.2);

        vec3 viewDir = normalize(uCameraPos - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);
        vec3 col = mix(baseCol, vec3(0.7, 0.94, 1.0), fresnel * 0.36);

        float edgeFoam = smoothstep(14.5, 19.5, abs(vWorldPos.x)) * 0.42;
        col = mix(col, vec3(0.88, 0.98, 1.0), clamp(foamBand * 0.56 + edgeFoam * foamBand, 0.0, 0.75));

        float dist = length(uCameraPos - vWorldPos);
        float fogFactor = clamp(exp(-pow(dist * uFogDensity, 2.0)), 0.0, 1.0);
        col = mix(uFogColor, col, fogFactor);

        gl_FragColor = vec4(col, 0.92);
      }
    `;
  }

  const shader = new ShaderMaterial(
    `stylizedWater-${world.slug}`,
    scene,
    { vertex: 'stylizedWater', fragment: 'stylizedWater' },
    {
      attributes: ['position', 'uv'],
      uniforms: ['worldViewProjection', 'world', 'uTime', 'uCameraPos', 'uDeepColor', 'uShallowColor', 'uFogColor', 'uFogDensity'],
      needAlphaBlending: true,
    }
  );

  shader.setColor3('uDeepColor', isTrop ? Color3.FromHexString('#0779A3') : Color3.FromHexString('#0A649A'));
  shader.setColor3('uShallowColor', isTrop ? Color3.FromHexString('#2CD9DB') : Color3.FromHexString('#1FBAE0'));
  shader.setColor3('uFogColor', new Color3(...world.fogColor));
  shader.setFloat('uFogDensity', 0.002);
  shader.setFloat('uTime', 0);
  shader.setVector3('uCameraPos', scene.activeCamera?.position ?? new Vector3(0, 3, -7));

  return { material: shader, shader, scrollTex: null };
}
