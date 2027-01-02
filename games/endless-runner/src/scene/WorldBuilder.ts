import {
  Color3,
  Color4,
  Curve3,
  DirectionalLight,
  DynamicTexture,
  HDRCubeTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  Material,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  SceneLoader,
  ShaderMaterial,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import type { ObstacleKind, PowerUpKind, WorldDefinition } from '../types.js';
import {
  createCoinEmbossedBumpTexture,
  createStylizedBarkTexture,
  createStylizedFoliageTexture,
  createStylizedGrassTexture,
  createStylizedRockTexture,
  createStylizedSkyTexture,
  createStylizedWaterMaterial,
  createStylizedWoodTexture,
  createUnifiedBridgeDeckTextures,
} from './NatureMaterials.js';

export interface BuiltWorldEnv {
  root: TransformNode;
  trackStrips: TransformNode[];
  sceneryNodes: Array<{
    node: TransformNode;
    z: number;
    span: number;
    speedMult: number;
    spinNode?: TransformNode;
    windPhase?: number;
  }>;
  shadowGen: ShadowGenerator | null;
  waterShader: ShaderMaterial | null;
  waterScrollTex: Texture | null;
  waterfallTex: Texture | null;
  windNodes: Array<{ node: TransformNode; phase: number; amp: number }>;
  obstacleMat: PBRMaterial;
  frameMat: PBRMaterial;
  hazardMat: StandardMaterial;
  overheadMat: PBRMaterial;
  coinMat: PBRMaterial;
  powerUpMats: Record<PowerUpKind, PBRMaterial>;
  buildObstacleMesh(kind: ObstacleKind, laneX: number, zPos: number): TransformNode;
  buildCoinMesh(laneX: number, zPos: number): TransformNode;
  buildPowerUpMesh(kind: PowerUpKind, laneX: number, zPos: number): TransformNode;
  dispose(): void;
}

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  let v = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    v += amp * smoothNoise2D(x * freq, z * freq);
    freq *= 2.0;
    amp *= 0.45;
  }
  return v;
}

function createStylizedMountainRange(
  name: string,
  width: number,
  depth: number,
  maxHeight: number,
  seedOffset: number,
  snowThreshold: number,
  isAutumn: boolean,
  scene: Scene,
  material: Material
): Mesh {
  const mesh = MeshBuilder.CreateGround(
    name,
    { width, height: depth, subdivisionsX: 40, subdivisionsY: 16, updatable: true },
    scene
  );
  const pos = mesh.getVerticesData('position');
  if (pos) {
    const colors: number[] = [];
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i];
      const z = pos[i + 2];
      const nx = (x / width + 0.5) * 3.4 + seedOffset;
      const nz = (z / depth + 0.5) * 1.9 + seedOffset * 0.7;

      const edgeX = Math.sin(Math.min(Math.PI, Math.max(0, (x / width + 0.5) * Math.PI)));
      const edgeZ = Math.sin(Math.min(Math.PI, Math.max(0, (z / depth + 0.5) * Math.PI)));
      const hill = fbm(nx, nz);
      const swell = 0.5 + 0.5 * Math.sin(nx * 2.2 + 0.6) * Math.cos(nz * 1.8);
      const h = Math.max(0, (hill * 0.68 + swell * 0.42) * maxHeight * Math.pow(edgeX * edgeZ, 0.7));
      pos[i + 1] = h - 3.0;

      const normH = Math.min(1, h / Math.max(1, maxHeight * 0.8));
      if (normH > snowThreshold) {
        const t = Math.min(1, (normH - snowThreshold) / (1 - snowThreshold));
        colors.push(0.68 + t * 0.3, 0.78 + t * 0.2, 0.86 + t * 0.12, 1);
      } else if (normH > 0.34) {
        const t = (normH - 0.34) / Math.max(0.05, snowThreshold - 0.34);
        colors.push(0.32 + t * 0.26, 0.52 + t * 0.18, 0.55 + t * 0.24, 1);
      } else if (isAutumn) {
        colors.push(0.5 + normH * 0.2, 0.42 + normH * 0.1, 0.18 + normH * 0.15, 1);
      } else {
        colors.push(0.2 + normH * 0.22, 0.56 + normH * 0.12, 0.26 + normH * 0.18, 1);
      }
    }
    mesh.updateVerticesData('position', pos);
    mesh.setVerticesData('color', colors);
    const normals: number[] = [];
    VertexData.ComputeNormals(pos, mesh.getIndices(), normals);
    mesh.updateVerticesData('normal', normals);
  }
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}

function createStylizedHillBank(
  name: string,
  width: number,
  depth: number,
  hasRiver: boolean,
  side: -1 | 1,
  scene: Scene,
  material: Material
): Mesh {
  const mesh = MeshBuilder.CreateGround(
    name,
    { width, height: depth, subdivisionsX: 14, subdivisionsY: 24, updatable: true },
    scene
  );
  const pos = mesh.getVerticesData('position');
  if (pos) {
    for (let i = 0; i < pos.length; i += 3) {
      const lx = pos[i];
      const lz = pos[i + 2];
      const distFromTrackEdge = side > 0 ? lx + width * 0.5 : width * 0.5 - lx;
      const tNorm = Math.min(1, Math.max(0, distFromTrackEdge / width));
      const zAngle = ((lz + depth * 0.5) / depth) * Math.PI * 2;
      const rolling =
        Math.sin(zAngle * 2 + lx * 0.12) * 1.25 +
        Math.cos(zAngle * 3 - lx * 0.18) * 0.65;

      let h = -0.25 + tNorm * 4.4 + rolling * (0.35 + tNorm * 0.85);
      if (hasRiver) {
        h = -2.9 + Math.pow(tNorm, 0.72) * 6.8 + rolling * tNorm * 0.85;
      }
      pos[i + 1] = h;
    }
    mesh.updateVerticesData('position', pos);
    const normals: number[] = [];
    VertexData.ComputeNormals(pos, mesh.getIndices(), normals);
    mesh.updateVerticesData('normal', normals);
  }
  mesh.material = material;
  mesh.receiveShadows = true;
  mesh.isPickable = false;
  return mesh;
}

function createRoundedStylizedRock(
  name: string,
  radius: number,
  seed: number,
  scene: Scene,
  material: Material
): Mesh {
  const rock = MeshBuilder.CreateSphere(name, { diameter: radius * 2, segments: 12, updatable: true }, scene);
  const pos = rock.getVerticesData('position');
  if (pos) {
    for (let i = 0; i < pos.length; i += 3) {
      const vx = pos[i];
      const vy = pos[i + 1];
      const vz = pos[i + 2];
      const n = 0.84 + 0.24 * fbm(vx * 1.1 + seed, vz * 1.1 - vy * 0.7);
      pos[i] = vx * n * 1.18;
      pos[i + 1] = Math.max(-radius * 0.48, vy * n * 0.78);
      pos[i + 2] = vz * n;
    }
    rock.updateVerticesData('position', pos);
    const normals: number[] = [];
    VertexData.ComputeNormals(pos, rock.getIndices(), normals);
    rock.updateVerticesData('normal', normals);
  }
  rock.material = material;
  return rock;
}

/**
 * Custom sculpted scalloped 3D stylized leaf bough mesh (NOT a sphere, cone, or flat card).
 * Forms a 10-lobed undulating ruffled foliage canopy dome with draped outer leaf scallops
 * and baked bottom-dark / top-sunlit vertex color ambient occlusion.
 */
function createScallopedLeafBough(
  name: string,
  radius: number,
  height: number,
  lobes: number,
  seed: number,
  isAutumn: boolean,
  scene: Scene,
  material: Material
): Mesh {
  const rings = 10;
  const cols = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const v = r / rings; // 0 = bottom tucked rim, 1 = sunny apex
    const phi = v * Math.PI * 0.75; // tucked overhang skirt below equator
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const theta = u * Math.PI * 2;
      const scallop =
        1.0 +
        0.22 * Math.pow(Math.abs(Math.sin(theta * lobes * 0.5 + seed)), 0.7) * Math.sin(v * Math.PI) +
        0.08 * Math.cos(theta * 3 + seed * 1.7);
      const radial = Math.sin(phi + 0.42) * radius * scallop;
      const y = (1 - Math.cos(phi + 0.12)) * height * 0.78 - height * 0.25 + 0.14 * Math.sin(theta * lobes + seed) * (1 - v);
      const x = Math.cos(theta) * radial;
      const z = Math.sin(theta) * radial;

      positions.push(x, y, z);
      uvs.push(u * 2, v);

      // Baked underside AO & sun-warmed top canopy gradient
      const shade = 0.52 + 0.48 * Math.pow(v, 0.75);
      if (isAutumn) {
        colors.push(shade * 1.05, shade * 0.82, shade * 0.58, 1);
      } else {
        colors.push(shade * 0.84, shade * 1.04, shade * 0.82, 1);
      }
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      indices.push(a, b, a + 1);
      indices.push(b, b + 1, a + 1);
    }
  }

  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.uvs = uvs;
  vd.colors = colors;
  vd.indices = indices;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  vd.normals = normals;
  vd.applyToMesh(mesh);
  mesh.material = material;
  return mesh;
}

/**
 * Builds rich stylized cartoon 3D tree archetypes with curved fluted brown bark trunks,
 * flared buttress roots, structural branches, and multi-tiered sculpted scalloped boughs.
 */
function buildStylizedTreePrototype(
  name: string,
  species: 'oak' | 'pine' | 'autumn' | 'palm',
  seed: number,
  scene: Scene,
  root: TransformNode,
  barkMat: Material,
  leafMainMat: Material,
  leafHighlightMat: Material
): TransformNode {
  const tree = new TransformNode(name, scene);
  tree.parent = root;
  tree.setEnabled(false);
  const isAutumn = species === 'autumn';

  const s = (n: number) => {
    const v = Math.sin(seed * 91.7 + n * 17.3) * 43758.54;
    return v - Math.floor(v);
  };

  if (species === 'palm') {
    const height = 8.4 + s(1) * 2.2;
    const leanX = (s(2) - 0.5) * 1.6;
    const curve = Curve3.CreateQuadraticBezier(
      new Vector3(0, 0, 0),
      new Vector3(leanX * 0.42, height * 0.5, 0.35),
      new Vector3(leanX, height, 0.12),
      12
    );
    const trunk = MeshBuilder.CreateTube(
      `${name}-trunk`,
      {
        path: curve.getPoints(),
        radiusFunction: (_i, dist) => Math.max(0.18, 0.42 * (1 - dist * 0.055)),
        tessellation: 12,
      },
      scene
    );
    trunk.parent = tree;
    trunk.material = barkMat;

    const top = curve.getPoints()[curve.getPoints().length - 1];
    // Wide sculpted drooping palm leaf ribbons (layered lush umbrella)
    for (let f = 0; f < 9; f++) {
      const ang = (f / 9) * Math.PI * 2 + s(f + 4) * 0.25;
      const len = 3.5 + (f % 2) * 0.55;
      const blade = MeshBuilder.CreateRibbon(
        `${name}-palmLeaf-${f}`,
        {
          pathArray: Array.from({ length: 7 }, (_, step) => {
            const t = step / 6;
            const r = t * len;
            const archY = Math.sin(t * Math.PI * 0.85) * 1.15 - t * t * 1.35;
            const halfW = 0.62 * Math.sin(Math.min(Math.PI, t * Math.PI * 0.92 + 0.18));
            const dx = Math.cos(ang);
            const dz = Math.sin(ang);
            const px = -dz;
            const pz = dx;
            const cx = top.x + dx * r;
            const cy = top.y + archY;
            const cz = top.z + dz * r;
            return [
              new Vector3(cx - px * halfW, cy - 0.18, cz - pz * halfW),
              new Vector3(cx, cy + 0.08, cz),
              new Vector3(cx + px * halfW, cy - 0.18, cz + pz * halfW),
            ];
          }),
          sideOrientation: Mesh.DOUBLESIDE,
        },
        scene
      );
      blade.parent = tree;
      blade.material = f % 2 === 0 ? leafMainMat : leafHighlightMat;
    }
    return tree;
  }

  if (species === 'pine') {
    const height = 10.2 + s(1) * 3.2;
    const trunk = MeshBuilder.CreateTube(
      `${name}-trunk`,
      {
        path: [
          new Vector3(0, 0, 0),
          new Vector3((s(2) - 0.5) * 0.26, height * 0.45, (s(3) - 0.5) * 0.2),
          new Vector3((s(4) - 0.5) * 0.3, height * 0.85, 0),
        ],
        radiusFunction: (_i, dist) => (dist < 0.8 ? 0.58 - dist * 0.16 : Math.max(0.14, 0.42 - dist * 0.032)),
        tessellation: 12,
      },
      scene
    );
    trunk.parent = tree;
    trunk.material = barkMat;

    // 5 scalloped tiered evergreen pine skirts
    for (let tier = 0; tier < 5; tier++) {
      const y = 2.7 + tier * ((height - 2.4) / 4.4);
      const r = 2.75 - tier * 0.42;
      const tierMesh = createScallopedLeafBough(
        `${name}-ptier-${tier}`,
        r,
        2.1 - tier * 0.18,
        7 - (tier > 2 ? 2 : 0),
        seed + tier * 2.3,
        false,
        scene,
        tier >= 3 ? leafHighlightMat : leafMainMat
      );
      tierMesh.parent = tree;
      tierMesh.position.set(0, y, 0);
    }
    return tree;
  }

  // Stylized Storybook Broadleaf / Maple Tree:
  // Curved brown bark trunk with root flare + 4 branches + overlapping scalloped bough tiers
  const trunkHeight = 4.6 + s(1) * 1.4;
  const leanX = (s(2) - 0.5) * 0.72;
  const leanZ = (s(3) - 0.5) * 0.6;
  const trunk = MeshBuilder.CreateTube(
    `${name}-trunk`,
    {
      path: [
        new Vector3(0, 0, 0),
        new Vector3(leanX * 0.45, trunkHeight * 0.52, leanZ * 0.45),
        new Vector3(leanX, trunkHeight, leanZ),
      ],
      radiusFunction: (_i, dist) => (dist < 0.8 ? 0.64 - dist * 0.18 : Math.max(0.24, 0.46 - dist * 0.04)),
      tessellation: 12,
    },
    scene
  );
  trunk.parent = tree;
  trunk.material = barkMat;

  const branchBoughs: Array<{ pos: Vector3; r: number; h: number; lobes: number; highlight: boolean }> = [
    { pos: new Vector3(leanX, trunkHeight + 2.0, leanZ), r: 2.55, h: 2.25, lobes: 7, highlight: true },
    { pos: new Vector3(leanX, trunkHeight + 0.9, leanZ), r: 2.85, h: 2.0, lobes: 8, highlight: false },
  ];

  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI * 2 + s(b + 5) * 0.55;
    const reach = 1.7 + s(b + 9) * 0.65;
    const tip = new Vector3(
      leanX + Math.cos(ang) * reach,
      trunkHeight + 0.75 + s(b + 14) * 1.0,
      leanZ + Math.sin(ang) * reach
    );
    const branch = MeshBuilder.CreateTube(
      `${name}-br-${b}`,
      {
        path: [new Vector3(leanX * 0.78, trunkHeight * 0.74, leanZ * 0.78), tip],
        radiusFunction: (_i, d) => Math.max(0.08, 0.2 - d * 0.04),
        tessellation: 8,
      },
      scene
    );
    branch.parent = tree;
    branch.material = barkMat;

    branchBoughs.push({
      pos: tip.add(new Vector3(0, 0.55, 0)),
      r: 1.75 + s(b + 20) * 0.45,
      h: 1.55,
      lobes: 6,
      highlight: b % 2 === 0,
    });
  }

  branchBoughs.forEach((sp, idx) => {
    const bough = createScallopedLeafBough(
      `${name}-bough-${idx}`,
      sp.r,
      sp.h,
      sp.lobes,
      seed + idx * 2.1,
      isAutumn,
      scene,
      sp.highlight ? leafHighlightMat : leafMainMat
    );
    bough.parent = tree;
    bough.position.copyFrom(sp.pos);
  });

  return tree;
}

function buildFluffyCloud(name: string, seed: number, scene: Scene, mat: Material): TransformNode {
  const cl = new TransformNode(name, scene);
  const specs = [
    [0, 0, 0, 5.2],
    [-4.4, -0.6, 0.4, 3.8],
    [4.6, -0.5, -0.3, 4.0],
    [-2.0, 1.3, -0.6, 3.9],
    [2.3, 1.1, 0.5, 3.6],
  ];
  specs.forEach(([x, y, z, r], i) => {
    const puff = MeshBuilder.CreateSphere(`${name}-p-${i}`, { diameter: r * 2, segments: 12 }, scene);
    puff.parent = cl;
    puff.position.set(x, y + Math.sin(seed + i) * 0.25, z);
    puff.scaling.set(1.3, 0.68, 0.9);
    puff.material = mat;
    puff.isPickable = false;
  });
  return cl;
}

export function buildFuturisticWorld(scene: Scene, world: WorldDefinition): BuiltWorldEnv {
  const hasGl = !scene.getEngine().name.toLowerCase().includes('null');

  scene.clearColor = new Color4(world.skyHorizon[0], world.skyHorizon[1], world.skyHorizon[2], 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor =
    world.slug === 'autumn-forest'
      ? new Color3(0.95, 0.8, 0.62)
      : world.slug === 'sky-valley'
        ? new Color3(0.92, 0.78, 0.66)
        : new Color3(0.68, 0.88, 0.98);
  scene.fogDensity = world.slug === 'mountain-trail' ? 0.002 : 0.0016;

  const disposableTex: Array<Texture | DynamicTexture> = [];
  const disposableMats: Material[] = [];

  if (hasGl && typeof window !== 'undefined') {
    if (!scene.environmentTexture) {
      const hdrTex = new HDRCubeTexture('/stratos-runner/hdr/sky.hdr', scene, 128, false, true, false, true);
      scene.environmentTexture = hdrTex;
      scene.environmentIntensity = 0.56;
    }
    scene.imageProcessingConfiguration.toneMappingEnabled = true;
    scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure = 1.0;
    scene.imageProcessingConfiguration.contrast = 1.07;
  }

  const root = new TransformNode(`worldRoot-${world.slug}`, scene);

  // 1. Bright Cheerful Adventure Sky
  const skyTex = createStylizedSkyTexture(scene, world);
  disposableTex.push(skyTex);
  const skyDome = MeshBuilder.CreateSphere(
    'stylizedSkyDome',
    { diameter: 560, segments: 24, sideOrientation: Mesh.BACKSIDE },
    scene
  );
  skyDome.parent = root;
  skyDome.isPickable = false;
  const skyMat = new StandardMaterial('stylizedSkyMat', scene);
  skyMat.emissiveTexture = skyTex;
  skyMat.diffuseColor = Color3.Black();
  skyMat.specularColor = Color3.Black();
  skyMat.disableLighting = true;
  skyMat.fogEnabled = false;
  skyDome.material = skyMat;
  disposableMats.push(skyMat);

  // 2. Soft Luminous Fluffy Stylized 3D Clouds
  const cloudMat = new StandardMaterial('fluffyCloudMat', scene);
  cloudMat.diffuseColor =
    world.slug === 'autumn-forest' || world.slug === 'sky-valley'
      ? new Color3(1.0, 0.92, 0.82)
      : new Color3(1.0, 1.0, 1.0);
  cloudMat.emissiveColor =
    world.slug === 'autumn-forest' || world.slug === 'sky-valley'
      ? new Color3(0.84, 0.7, 0.56)
      : new Color3(0.82, 0.9, 0.97);
  cloudMat.specularColor = Color3.Black();
  cloudMat.fogEnabled = false;
  disposableMats.push(cloudMat);

  for (let c = 0; c < 12; c++) {
    const cloud = buildFluffyCloud(`fluffyCloud-${c}`, c * 1.7, scene, cloudMat);
    cloud.parent = root;
    cloud.position.set(((c % 4) - 1.5) * 52 + (c % 2) * 14, 24 + (c % 3) * 6, 48 + Math.floor(c / 4) * 56);
    cloud.scaling.setAll(1.1 + (c % 3) * 0.25);
  }

  // 3. Natural Adventure Sunlight & Soft Contact Shadows
  const isWarm = world.slug === 'autumn-forest' || world.slug === 'sky-valley';
  const hemi = new HemisphericLight('worldHemi', new Vector3(0.1, 1, 0.2), scene);
  hemi.intensity = 0.68;
  hemi.diffuse = isWarm ? new Color3(1.0, 0.92, 0.8) : new Color3(0.92, 0.97, 1.0);
  hemi.groundColor = new Color3(0.28, 0.44, 0.24);

  const sun = new DirectionalLight('worldSun', new Vector3(-0.36, -0.82, 0.42), scene);
  sun.position = new Vector3(24, 48, -18);
  sun.intensity = isWarm ? 1.48 : 1.42;
  sun.diffuse = isWarm ? new Color3(1.0, 0.86, 0.64) : new Color3(1.0, 0.97, 0.9);
  sun.shadowMinZ = 2;
  sun.shadowMaxZ = 140;

  let shadowGen: ShadowGenerator | null = null;
  if (hasGl) {
    shadowGen = new ShadowGenerator(2048, sun);
    shadowGen.useBlurExponentialShadowMap = true;
    shadowGen.blurKernel = 8;
    shadowGen.bias = 0.0005;
    shadowGen.normalBias = 0.01;
    shadowGen.darkness = 0.28;
  }

  // 4. Unified Honey-Oak Bridge Deck Texture + Consistent Stylized PBR Materials
  const deckPair = createUnifiedBridgeDeckTextures(scene);
  deckPair.diff.uScale = 1;
  deckPair.diff.vScale = 2.5;
  deckPair.nor.uScale = 1;
  deckPair.nor.vScale = 2.5;
  disposableTex.push(deckPair.diff, deckPair.nor);

  const bridgeDeckMat = new PBRMaterial('unifiedBridgeDeckMat', scene);
  bridgeDeckMat.albedoTexture = deckPair.diff;
  bridgeDeckMat.bumpTexture = deckPair.nor;
  bridgeDeckMat.bumpTexture.level = 0.85;
  bridgeDeckMat.albedoColor = Color3.White();
  bridgeDeckMat.metallic = 0.0;
  bridgeDeckMat.roughness = 0.82;
  bridgeDeckMat.environmentIntensity = 0.34;

  const oakWoodTex = createStylizedWoodTexture(scene, 'oak');
  const walnutWoodTex = createStylizedWoodTexture(scene, 'walnut');
  const goldWoodTex = createStylizedWoodTexture(scene, 'gold');
  const barkTex = createStylizedBarkTexture(scene);
  const grassTex = createStylizedGrassTexture(scene, world);
  const rockTex = createStylizedRockTexture(scene);
  disposableTex.push(oakWoodTex, walnutWoodTex, goldWoodTex, barkTex, grassTex, rockTex);

  const makeWoodMat = (name: string, tex: Texture, rough: number): PBRMaterial => {
    const m = new PBRMaterial(name, scene);
    m.albedoTexture = tex;
    m.albedoColor = Color3.White();
    m.metallic = 0.0;
    m.roughness = rough;
    m.environmentIntensity = 0.32;
    return m;
  };

  const woodOakMat = makeWoodMat('woodOakPbr', oakWoodTex, 0.8);
  const woodWalnutMat = makeWoodMat('woodWalnutPbr', walnutWoodTex, 0.84);
  const woodGoldMat = makeWoodMat('woodGoldPbr', goldWoodTex, 0.76);

  const barkMat = new PBRMaterial('stylizedBarkMat', scene);
  barkMat.albedoTexture = barkTex;
  barkMat.albedoColor = Color3.White();
  barkMat.metallic = 0.0;
  barkMat.roughness = 0.94;
  barkMat.environmentIntensity = 0.24;

  const terrainMat = new PBRMaterial('stylizedGrassHillsMat', scene);
  terrainMat.albedoTexture = grassTex;
  grassTex.uScale = 5;
  grassTex.vScale = 2;
  terrainMat.albedoColor = Color3.White();
  terrainMat.metallic = 0.0;
  terrainMat.roughness = 0.9;
  terrainMat.environmentIntensity = 0.28;

  const mountainMat = new PBRMaterial('stylizedMountainMat', scene);
  mountainMat.albedoTexture = rockTex;
  rockTex.uScale = 4;
  rockTex.vScale = 2;
  mountainMat.albedoColor = Color3.White();
  mountainMat.metallic = 0.0;
  mountainMat.roughness = 0.88;
  mountainMat.environmentIntensity = 0.34;

  const boulderMat = new PBRMaterial('stylizedBoulderMat', scene);
  boulderMat.albedoTexture = rockTex;
  boulderMat.albedoColor = Color3.FromHexString('#95B4AA');
  boulderMat.metallic = 0.0;
  boulderMat.roughness = 0.84;
  boulderMat.environmentIntensity = 0.34;

  const primarySpecies =
    world.slug === 'mountain-trail' || world.slug === 'sky-valley'
      ? 'pine'
      : world.slug === 'autumn-forest'
        ? 'autumn'
        : world.slug === 'tropical-paradise'
          ? 'palm'
          : 'oak';

  const leafMainTex = createStylizedFoliageTexture(scene, primarySpecies, world);
  const leafHighlightTex = createStylizedFoliageTexture(
    scene,
    primarySpecies === 'pine' ? 'pine' : world.slug === 'autumn-forest' ? 'autumn' : 'shrub',
    world
  );
  const shrubTex = createStylizedFoliageTexture(scene, 'shrub', world);
  disposableTex.push(leafMainTex, leafHighlightTex, shrubTex);

  const leafMainMat = new PBRMaterial('leafMainMat', scene);
  leafMainMat.albedoTexture = leafMainTex;
  leafMainMat.albedoColor = Color3.White();
  leafMainMat.metallic = 0.0;
  leafMainMat.roughness = 0.86;
  leafMainMat.environmentIntensity = 0.34;
  leafMainMat.backFaceCulling = false;

  const leafHighlightMat = new PBRMaterial('leafHighlightMat', scene);
  leafHighlightMat.albedoTexture = leafHighlightTex;
  leafHighlightMat.albedoColor =
    world.slug === 'autumn-forest' ? new Color3(1.0, 0.94, 0.8) : new Color3(1.05, 1.08, 0.92);
  leafHighlightMat.metallic = 0.0;
  leafHighlightMat.roughness = 0.82;
  leafHighlightMat.environmentIntensity = 0.36;
  leafHighlightMat.backFaceCulling = false;

  const shrubMat = new PBRMaterial('stylizedShrubMat', scene);
  shrubMat.albedoTexture = shrubTex;
  shrubMat.albedoColor = Color3.White();
  shrubMat.metallic = 0.0;
  shrubMat.roughness = 0.86;
  shrubMat.environmentIntensity = 0.3;

  const ironMat = new PBRMaterial('ironConnectorMat', scene);
  ironMat.albedoColor = Color3.FromHexString('#343D46');
  ironMat.metallic = 0.84;
  ironMat.roughness = 0.34;

  // Distinct Obstacle PBR Materials (Nature-inspired Color System)
  const heartwoodMat = new PBRMaterial('obsHeartwoodMat', scene);
  heartwoodMat.albedoColor = Color3.FromHexString('#D8A25E');
  heartwoodMat.metallic = 0.0;
  heartwoodMat.roughness = 0.74;

  const mossPatchMat = new PBRMaterial('obsMossMat', scene);
  mossPatchMat.albedoColor = Color3.FromHexString('#174D35');
  mossPatchMat.emissiveColor = Color3.FromHexString('#18A875').scale(0.18);
  mossPatchMat.metallic = 0.0;
  mossPatchMat.roughness = 0.88;

  const riverSlateMat = new PBRMaterial('obsRiverSlateMat', scene);
  riverSlateMat.albedoTexture = rockTex;
  riverSlateMat.albedoColor = Color3.FromHexString('#777D83');
  riverSlateMat.metallic = 0.0;
  riverSlateMat.roughness = 0.78;
  riverSlateMat.environmentIntensity = 0.38;

  const warmStoneMat = new PBRMaterial('obsWarmStoneMat', scene);
  warmStoneMat.albedoTexture = rockTex;
  warmStoneMat.albedoColor = Color3.FromHexString('#A9835C');
  warmStoneMat.metallic = 0.0;
  warmStoneMat.roughness = 0.84;
  warmStoneMat.environmentIntensity = 0.36;

  const mossRockMat = new PBRMaterial('obsMossRockMat', scene);
  mossRockMat.albedoTexture = rockTex;
  mossRockMat.albedoColor = Color3.FromHexString('#4F6F58');
  mossRockMat.metallic = 0.0;
  mossRockMat.roughness = 0.86;
  mossRockMat.environmentIntensity = 0.34;

  const bronzeTrimMat = new PBRMaterial('obsBronzeTrimMat', scene);
  bronzeTrimMat.albedoColor = Color3.FromHexString('#E8B44F');
  bronzeTrimMat.emissiveColor = Color3.FromHexString('#80502E').scale(0.16);
  bronzeTrimMat.metallic = 0.86;
  bronzeTrimMat.roughness = 0.26;

  const charcoalMetalMat = new PBRMaterial('obsCharcoalMetalMat', scene);
  charcoalMetalMat.albedoColor = Color3.FromHexString('#111A19');
  charcoalMetalMat.metallic = 0.76;
  charcoalMetalMat.roughness = 0.36;

  const energyCoreMat = new PBRMaterial('obsEnergyCoreMat', scene);
  energyCoreMat.albedoColor = Color3.FromHexString('#48B9E8');
  energyCoreMat.emissiveColor = Color3.FromHexString('#18A875').scale(0.7).add(Color3.FromHexString('#48B9E8').scale(0.55));
  energyCoreMat.metallic = 0.15;
  energyCoreMat.roughness = 0.16;

  const energyFieldMat = new StandardMaterial('obsEnergyFieldMat', scene);
  energyFieldMat.diffuseColor = Color3.FromHexString('#48B9E8');
  energyFieldMat.emissiveColor = Color3.FromHexString('#18A875').scale(0.45).add(Color3.FromHexString('#48B9E8').scale(0.65));
  energyFieldMat.alpha = 0.42;
  energyFieldMat.backFaceCulling = false;

  const makeCrystalMat = (name: string, hex: string): PBRMaterial => {
    const cm = new PBRMaterial(name, scene);
    const c = Color3.FromHexString(hex);
    cm.albedoColor = c;
    cm.emissiveColor = c.scale(0.42);
    cm.metallic = 0.18;
    cm.roughness = 0.12;
    cm.environmentIntensity = 0.72;
    return cm;
  };
  const crystalEmeraldMat = makeCrystalMat('obsCrystalEmerald', '#18A875');
  const crystalAmberMat = makeCrystalMat('obsCrystalAmber', '#E8B44F');
  const crystalVioletMat = makeCrystalMat('obsCrystalViolet', '#9875E8');

  const chasmDepthMat = new StandardMaterial('obsChasmDepthMat', scene);
  chasmDepthMat.diffuseColor = Color3.FromHexString('#123C43');
  chasmDepthMat.emissiveColor = Color3.FromHexString('#111A19').scale(0.7);
  chasmDepthMat.specularColor = Color3.FromHexString('#48B9E8').scale(0.25);

  const lanternGlowMat = new StandardMaterial('bridgeLanternGlowMat', scene);
  lanternGlowMat.diffuseColor = Color3.FromHexString('#FFE494');
  lanternGlowMat.emissiveColor = Color3.FromHexString('#FFB838');

  const hazardMat = new StandardMaterial('hazardMat', scene);
  hazardMat.diffuseColor = new Color3(0.95, 0.72, 0.25);
  hazardMat.emissiveColor = new Color3(0.28, 0.16, 0.04);

  const coinMat = new PBRMaterial('coinGoldPbrMat', scene);
  coinMat.albedoColor = Color3.FromHexString('#FFD43B');
  coinMat.emissiveColor = Color3.FromHexString('#8A5A00').scale(0.42);
  coinMat.metallic = 0.94;
  coinMat.roughness = 0.18;
  if (hasGl && typeof window !== 'undefined') {
    const coinBump = createCoinEmbossedBumpTexture(scene);
    disposableTex.push(coinBump);
    coinMat.bumpTexture = coinBump;
    coinMat.bumpTexture.level = 0.9;
  }

  const powerUpMats: Record<PowerUpKind, PBRMaterial> = {
    magnet: new PBRMaterial('puMagMat', scene),
    shield: new PBRMaterial('puShieldMat', scene),
    boost: new PBRMaterial('puBoostMat', scene),
    double_coins: new PBRMaterial('puDblMat', scene),
  };
  powerUpMats.magnet.albedoColor = Color3.FromHexString('#10B981');
  powerUpMats.magnet.emissiveColor = Color3.FromHexString('#059669').scale(0.75);
  powerUpMats.magnet.metallic = 0.25;
  powerUpMats.magnet.roughness = 0.16;

  powerUpMats.shield.albedoColor = Color3.FromHexString('#38BDF8');
  powerUpMats.shield.emissiveColor = Color3.FromHexString('#0284C7').scale(0.8);
  powerUpMats.shield.metallic = 0.2;
  powerUpMats.shield.roughness = 0.12;
  powerUpMats.shield.alpha = 0.9;

  powerUpMats.boost.albedoColor = Color3.FromHexString('#F59E0B');
  powerUpMats.boost.emissiveColor = Color3.FromHexString('#D97706').scale(0.75);
  powerUpMats.boost.metallic = 0.78;
  powerUpMats.boost.roughness = 0.16;

  powerUpMats.double_coins.albedoColor = Color3.FromHexString('#34D399');
  powerUpMats.double_coins.emissiveColor = Color3.FromHexString('#10B981').scale(0.72);
  powerUpMats.double_coins.metallic = 0.3;
  powerUpMats.double_coins.roughness = 0.14;

  const valleyMistMat = new PBRMaterial('valleyMistMat', scene);
  valleyMistMat.albedoColor = Color3.FromHexString('#7496BD');
  valleyMistMat.metallic = 0.0;
  valleyMistMat.roughness = 0.95;

  const waterfallTex =
    hasGl && typeof window !== 'undefined'
      ? new Texture('/stratos-runner/textures/waterbump.png', scene)
      : null;
  if (waterfallTex) {
    waterfallTex.uScale = 2;
    waterfallTex.vScale = 4;
    disposableTex.push(waterfallTex);
  }
  const waterfallMat = new StandardMaterial('stylizedWaterfallMat', scene);
  waterfallMat.diffuseColor = Color3.FromHexString('#5EE6F5');
  waterfallMat.emissiveColor = Color3.FromHexString('#249FD1');
  waterfallMat.alpha = 0.84;

  const foamMat = new StandardMaterial('stylizedFoamMat', scene);
  foamMat.diffuseColor = Color3.FromHexString('#E8FBFF');
  foamMat.emissiveColor = Color3.FromHexString('#A8EBFA').scale(0.5);

  disposableMats.push(
    bridgeDeckMat,
    woodOakMat,
    woodWalnutMat,
    woodGoldMat,
    barkMat,
    terrainMat,
    mountainMat,
    boulderMat,
    leafMainMat,
    leafHighlightMat,
    shrubMat,
    ironMat,
    heartwoodMat,
    mossPatchMat,
    riverSlateMat,
    warmStoneMat,
    mossRockMat,
    bronzeTrimMat,
    charcoalMetalMat,
    energyCoreMat,
    energyFieldMat,
    crystalEmeraldMat,
    crystalAmberMat,
    crystalVioletMat,
    chasmDepthMat,
    lanternGlowMat,
    hazardMat,
    coinMat,
    valleyMistMat,
    waterfallMat,
    foamMat,
    ...Object.values(powerUpMats)
  );

  // 5. Stylized Water Shader (WebGL2 GLSL + WebGPU PBR fallback)
  const hasRiver = world.slug !== 'sky-valley';
  const hasCloudSea = world.slug === 'sky-valley';

  let waterShader: ShaderMaterial | null = null;
  let waterScrollTex: Texture | null = null;
  if (hasRiver) {
    const waterMesh = MeshBuilder.CreateGround(
      'stylizedRiverWater',
      { width: 180, height: 340, subdivisions: 28 },
      scene
    );
    waterMesh.position.set(0, -2.2, 95);
    waterMesh.parent = root;
    waterMesh.isPickable = false;

    if (hasGl && typeof window !== 'undefined') {
      const wRes = createStylizedWaterMaterial(scene, world, disposableTex);
      waterMesh.material = wRes.material;
      waterShader = wRes.shader;
      waterScrollTex = wRes.scrollTex;
      disposableMats.push(wRes.material);
    } else {
      waterMesh.material = boulderMat;
    }
  } else if (hasCloudSea) {
    const gorgeFloor = MeshBuilder.CreateGround('skyValleyGorgeMist', { width: 320, height: 360 }, scene);
    gorgeFloor.position.set(0, -14.0, 95);
    gorgeFloor.parent = root;
    gorgeFloor.material = valleyMistMat;
    gorgeFloor.isPickable = false;
  }

  // 6. Rounded Stylized Mountain Ranges framing the valley
  const isAutumn = world.slug === 'autumn-forest';
  const snowLevel = world.slug === 'mountain-trail' || world.slug === 'sky-valley' ? 0.56 : 0.78;
  const horizonMtn = createStylizedMountainRange(
    'horizonMtnRange',
    360,
    130,
    world.slug === 'mountain-trail' || world.slug === 'sky-valley' ? 74 : 56,
    world.id * 2.1,
    snowLevel,
    isAutumn,
    scene,
    mountainMat
  );
  horizonMtn.position.set(0, -3.5, 195);
  horizonMtn.parent = root;

  for (const s of [-1, 1] as const) {
    const sideMtn = createStylizedMountainRange(
      `sideMtnRange-${s}`,
      140,
      260,
      world.slug === 'mountain-trail' ? 54 : 40,
      world.id * 3.7 + s * 5.2,
      snowLevel + 0.08,
      isAutumn,
      scene,
      mountainMat
    );
    sideMtn.position.set(s * 94, -3.5, 90);
    sideMtn.parent = root;
  }

  // 7. Continuous Unified Wooden Bridge (ZERO alternating black/white slabs, ZERO white road lines!)
  const STRIP_LEN = 22;
  const STRIP_COUNT = 10;
  const trackStrips: TransformNode[] = [];

  for (let i = 0; i < STRIP_COUNT; i++) {
    const strip = new TransformNode(`trackStrip-${i}`, scene);
    strip.parent = root;
    strip.position.set(0, 0, (i - 1) * STRIP_LEN);

    // ONE seamless continuous solid Honey-Oak wooden plank deck (CreateGround guarantees curb-to-curb X=U, Z=V planks)
    const deckTop = MeshBuilder.CreateGround(
      `bridgeDeck-${i}`,
      { width: 10.4, height: STRIP_LEN + 0.04, subdivisions: 2 },
      scene
    );
    deckTop.parent = strip;
    deckTop.position.set(0, 0.0, 0);
    deckTop.material = bridgeDeckMat;
    deckTop.receiveShadows = true;
    deckTop.isPickable = false;

    const deckBase = MeshBuilder.CreateBox(
      `bridgeDeckUnder-${i}`,
      { width: 10.4, height: 0.32, depth: STRIP_LEN + 0.04 },
      scene
    );
    deckBase.parent = strip;
    deckBase.position.set(0, -0.17, 0);
    deckBase.material = woodWalnutMat;
    deckBase.isPickable = false;

    // Longitudinal heavy walnut structural support girders beneath deck
    for (const bx of [-4.2, -1.6, 1.6, 4.2]) {
      const beam = MeshBuilder.CreateBox(
        `gBeam-${i}-${bx}`,
        { width: 0.44, height: 0.52, depth: STRIP_LEN + 0.04 },
        scene
      );
      beam.parent = strip;
      beam.position.set(bx, -0.56, 0);
      beam.material = woodWalnutMat;
      beam.isPickable = false;
    }

    // Cross support beams underneath every 5.5m
    for (const cz of [-5.5, 5.5]) {
      const cross = MeshBuilder.CreateBox(
        `xBeam-${i}-${cz}`,
        { width: 10.8, height: 0.36, depth: 0.46 },
        scene
      );
      cross.parent = strip;
      cross.position.set(0, -0.48, cz);
      cross.material = woodWalnutMat;
      cross.isPickable = false;
    }

    // Carved wooden curbs, edge plank cleats, iron bolts, railings & glowing lanterns
    for (const side of [-1, 1]) {
      const curb = MeshBuilder.CreateBox(
        `wCurb-${i}-${side}`,
        { width: 0.46, height: 0.24, depth: STRIP_LEN + 0.04 },
        scene
      );
      curb.parent = strip;
      curb.position.set(side * 5.26, 0.1, 0);
      curb.material = woodWalnutMat;
      curb.receiveShadows = true;
      curb.isPickable = false;

      const topRail = MeshBuilder.CreateBox(
        `tRail-${i}-${side}`,
        { width: 0.24, height: 0.18, depth: STRIP_LEN + 0.04 },
        scene
      );
      topRail.parent = strip;
      topRail.position.set(side * 5.4, 1.02, 0);
      topRail.material = woodOakMat;
      topRail.isPickable = false;

      const midRail = MeshBuilder.CreateBox(
        `mRail-${i}-${side}`,
        { width: 0.16, height: 0.14, depth: STRIP_LEN + 0.04 },
        scene
      );
      midRail.parent = strip;
      midRail.position.set(side * 5.4, 0.54, 0);
      midRail.material = woodOakMat;
      midRail.isPickable = false;

      for (const pz of [-5.5, 5.5]) {
        const post = MeshBuilder.CreateBox(
          `rPost-${i}-${side}-${pz}`,
          { width: 0.3, height: 1.32, depth: 0.3 },
          scene
        );
        post.parent = strip;
        post.position.set(side * 5.4, 0.58, pz);
        post.material = woodWalnutMat;
        post.isPickable = false;

        const cap = MeshBuilder.CreateBox(
          `rCap-${i}-${side}-${pz}`,
          { width: 0.38, height: 0.1, depth: 0.38 },
          scene
        );
        cap.parent = strip;
        cap.position.set(side * 5.4, 1.28, pz);
        cap.material = woodGoldMat;
        cap.isPickable = false;

        const bolt = MeshBuilder.CreateCylinder(
          `pBolt-${i}-${side}-${pz}`,
          { height: 0.08, diameter: 0.14, tessellation: 10 },
          scene
        );
        bolt.parent = strip;
        bolt.position.set(side * 5.26, 0.24, pz);
        bolt.material = ironMat;
        bolt.isPickable = false;

        if (pz > 0) {
          const lanternBody = MeshBuilder.CreateCylinder(
            `lantern-${i}-${side}`,
            { height: 0.34, diameterTop: 0.26, diameterBottom: 0.2, tessellation: 8 },
            scene
          );
          lanternBody.parent = strip;
          lanternBody.position.set(side * 5.15, 1.12, pz);
          lanternBody.material = lanternGlowMat;
          lanternBody.isPickable = false;

          const lanternRoof = MeshBuilder.CreateCylinder(
            `lRoof-${i}-${side}`,
            { height: 0.14, diameterTop: 0.04, diameterBottom: 0.34, tessellation: 8 },
            scene
          );
          lanternRoof.parent = strip;
          lanternRoof.position.set(side * 5.15, 1.34, pz);
          lanternRoof.material = ironMat;
          lanternRoof.isPickable = false;
        }

        if (hasRiver) {
          const piling = MeshBuilder.CreateCylinder(
            `rPile-${i}-${side}-${pz}`,
            { height: 4.8, diameter: 0.44, tessellation: 12 },
            scene
          );
          piling.parent = strip;
          piling.position.set(side * 5.05, -2.4, pz);
          piling.material = woodWalnutMat;
          piling.isPickable = false;
        }
      }
    }

    trackStrips.push(strip);
  }

  // 8. Sculpted Stylized 3D Tree Prototypes (Zero Sphere/Cone Blobs!) + GLB Ferns, Flowers & Parrots
  const treeProtos: TransformNode[] = [
    buildStylizedTreePrototype('protoTree-A', primarySpecies, world.id * 11 + 1, scene, root, barkMat, leafMainMat, leafHighlightMat),
    buildStylizedTreePrototype('protoTree-B', primarySpecies, world.id * 17 + 2, scene, root, barkMat, leafHighlightMat, leafMainMat),
    buildStylizedTreePrototype('protoTree-C', primarySpecies, world.id * 29 + 3, scene, root, barkMat, leafMainMat, leafHighlightMat),
    buildStylizedTreePrototype('protoTree-D', world.slug === 'autumn-forest' ? 'pine' : primarySpecies, world.id * 37 + 4, scene, root, barkMat, leafHighlightMat, leafMainMat),
    buildStylizedTreePrototype('protoTree-E', primarySpecies === 'oak' ? 'pine' : primarySpecies, world.id * 43 + 5, scene, root, barkMat, leafMainMat, leafHighlightMat),
  ];

  const rockProto = createRoundedStylizedRock('protoBoulder', 1.15, world.id * 5.3, scene, boulderMat);
  rockProto.isVisible = false;
  rockProto.parent = root;

  const bushProto = createScallopedLeafBough('protoBush', 1.05, 0.95, 6, 14.2, isAutumn, scene, shrubMat);
  bushProto.isVisible = false;
  bushProto.parent = root;

  const sceneryNodes: BuiltWorldEnv['sceneryNodes'] = [];
  const windNodes: BuiltWorldEnv['windNodes'] = [];
  const SCENERY_COUNT = 20;
  const SCENERY_SPAN = 220;
  const chunkLen = SCENERY_SPAN / SCENERY_COUNT;
  const fernAnchorSpots: Array<{ parent: TransformNode; pos: Vector3; scale: number; rotY: number }> = [];
  const flowerAnchorSpots: Array<{ parent: TransformNode; pos: Vector3; scale: number; rotY: number }> = [];
  const parrotAnchorSpots: Array<{ parent: TransformNode; pos: Vector3; rotY: number }> = [];

  for (let i = 0; i < SCENERY_COUNT; i++) {
    const chunk = new TransformNode(`natChunk-${i}`, scene);
    chunk.parent = root;
    const z = -22 + i * chunkLen;
    chunk.position.set(0, 0, z);
    let spinNode: TransformNode | undefined;

    if (!hasCloudSea) {
      for (const side of [-1, 1] as const) {
        const bank = createStylizedHillBank(
          `terrBank-${i}-${side}`,
          68,
          chunkLen + 0.35,
          hasRiver,
          side,
          scene,
          terrainMat
        );
        bank.parent = chunk;
        bank.position.set(side * (hasRiver ? 46 : 40.2), 0, 0);
      }
    }

    for (const side of [-1, 1] as const) {
      const bankOffsetX = hasRiver ? 17.8 : 16.5;
      for (let t = 0; t < 2; t++) {
        const dist = bankOffsetX + t * 7.6 + ((i * 7 + t * 5 + (side > 0 ? 3 : 0)) % 8);
        const zOff = ((i * 3 + t * 4) % 7) - 3;
        const proto = treeProtos[(i * 3 + t + (side > 0 ? 1 : 0)) % treeProtos.length];
        const treeInst = proto.clone(`tree-${i}-${side}-${t}`, chunk, false) as TransformNode;
        treeInst.setEnabled(true);
        const baseY = hasCloudSea ? -2.4 : hasRiver ? -0.3 : -0.15;
        treeInst.position.set(side * dist, baseY + t * 0.78, zOff);
        const sc = 0.84 + ((i * 5 + t * 3) % 6) * 0.12;
        treeInst.scaling.set(sc, sc * (0.94 + (t % 2) * 0.18), sc);
        treeInst.rotation.y = ((i * 47 + t * 73) % 360) * (Math.PI / 180);

        if (hasCloudSea && t === 0) {
          const cliffBase = rockProto.createInstance(`skyIsle-${i}-${side}`);
          cliffBase.parent = chunk;
          cliffBase.position.set(side * dist, -3.5, zOff);
          cliffBase.scaling.set(3.2, 1.9, 3.0);
        }
        windNodes.push({ node: treeInst, phase: i * 0.8 + t * 1.9 + side, amp: 0.022 });
      }

      if (!hasCloudSea) {
        for (let g = 0; g < 3; g++) {
          const bushX = side * ((hasRiver ? 15.0 : 12.8) + ((i + g * 3) % 5) * 1.4);
          const bushZ = (g - 1) * 3.4;
          const bushY = hasRiver ? -1.05 : 0.35;
          if (g === 0) {
            fernAnchorSpots.push({
              parent: chunk,
              pos: new Vector3(bushX, bushY - 0.1, bushZ),
              scale: 1.55 + (i % 3) * 0.35,
              rotY: (i * 0.9 + side) % 6.28,
            });
          } else {
            const b = bushProto.createInstance(`sBush-${i}-${side}-${g}`);
            b.parent = chunk;
            b.position.set(bushX, bushY, bushZ);
            b.scaling.set(1.1 + (g % 2) * 0.35, 0.85, 1.1);
            b.isPickable = false;
            windNodes.push({ node: b, phase: i * 1.1 + g, amp: 0.035 });

            flowerAnchorSpots.push({
              parent: chunk,
              pos: new Vector3(bushX - side * 0.75, bushY + 0.05, bushZ + 0.45),
              scale: 1.1 + (g % 2) * 0.3,
              rotY: (i + g) * 1.1,
            });
          }
        }

        if (i % 2 === (side > 0 ? 0 : 1)) {
          const rk = rockProto.createInstance(`shoreRock-${i}-${side}`);
          rk.parent = chunk;
          rk.position.set(side * (hasRiver ? 13.8 : 9.2), hasRiver ? -1.95 : 0.15, ((i * 5) % 6) - 3);
          rk.scaling.set(1.15 + (i % 3) * 0.35, 0.78 + (i % 2) * 0.26, 1.05 + (i % 3) * 0.25);
          rk.rotation.set(i * 0.12, i * 0.9, 0);
        }
      }

      if (hasRiver && i % 6 === 2 && side === 1) {
        const cliff = rockProto.createInstance(`wfCliff-${i}`);
        cliff.parent = chunk;
        cliff.position.set(22.5, 1.2, 0);
        cliff.scaling.set(4.2, 6.2, 3.6);

        const fall = MeshBuilder.CreatePlane(
          `waterfall-${i}`,
          { width: 3.4, height: 11.5, sideOrientation: Mesh.DOUBLESIDE },
          scene
        );
        fall.parent = chunk;
        fall.position.set(19.0, 1.8, 0);
        fall.rotation.y = Math.PI / 2;
        fall.material = waterfallMat;
        fall.isPickable = false;

        const foam = MeshBuilder.CreateDisc(`wfFoam-${i}`, { radius: 3.1, tessellation: 18 }, scene);
        foam.parent = chunk;
        foam.rotation.x = Math.PI / 2;
        foam.position.set(18.8, -2.14, 0);
        foam.material = foamMat;
        foam.isPickable = false;
      }
    }

    if (i % 5 === 1) {
      parrotAnchorSpots.push({
        parent: chunk,
        pos: new Vector3(((i % 3) - 1) * 10, 13.5 + (i % 3) * 2.2, 4),
        rotY: i % 2 === 0 ? 0.3 : -0.3,
      });
    }

    sceneryNodes.push({ node: chunk, z, span: SCENERY_SPAN, speedMult: 1, spinNode });
  }

  // Instance real CC0/MIT 3D GLTF nature assets: fern_02, flower.glb, and flying parrot.glb
  if (hasGl && typeof window !== 'undefined') {
    if (!hasCloudSea && fernAnchorSpots.length > 0) {
      SceneLoader.LoadAssetContainerAsync('/stratos-runner/models/fern_02/', 'fern_02_1k.gltf', scene)
        .then((container) => {
          if (!root || root.isDisposed()) {
            container.dispose();
            return;
          }
          container.addAllToScene();
          const masterMeshes = container.meshes.filter((m) => m.getTotalVertices() > 0);
          masterMeshes.forEach((m) => {
            m.isVisible = false;
            m.isPickable = false;
          });
          for (let idx = 0; idx < fernAnchorSpots.length; idx++) {
            const spot = fernAnchorSpots[idx];
            if (spot.parent.isDisposed()) continue;
            const node = new TransformNode(`fern3d-${idx}`, scene);
            node.parent = spot.parent;
            node.position.copyFrom(spot.pos);
            node.rotation.y = spot.rotY;
            node.scaling.setAll(spot.scale);
            masterMeshes.forEach((mm, mi) => {
              if (mm instanceof Mesh) {
                const inst = mm.createInstance(`fern3d-${idx}-${mi}`);
                inst.parent = node;
                inst.isPickable = false;
              }
            });
          }
        })
        .catch(() => {});

      SceneLoader.LoadAssetContainerAsync('/stratos-runner/models/', 'flower.glb', scene)
        .then((container) => {
          if (!root || root.isDisposed()) {
            container.dispose();
            return;
          }
          container.addAllToScene();
          const masterMeshes = container.meshes.filter((m) => m.getTotalVertices() > 0);
          masterMeshes.forEach((m) => {
            m.isVisible = false;
            m.isPickable = false;
          });
          for (let idx = 0; idx < flowerAnchorSpots.length; idx++) {
            const spot = flowerAnchorSpots[idx];
            if (spot.parent.isDisposed()) continue;
            const node = new TransformNode(`flower3d-${idx}`, scene);
            node.parent = spot.parent;
            node.position.copyFrom(spot.pos);
            node.rotation.y = spot.rotY;
            node.scaling.setAll(spot.scale * 1.45);
            masterMeshes.forEach((mm, mi) => {
              if (mm instanceof Mesh) {
                const inst = mm.createInstance(`flower3d-${idx}-${mi}`);
                inst.parent = node;
                inst.isPickable = false;
              }
            });
          }
        })
        .catch(() => {});
    }

    if (parrotAnchorSpots.length > 0) {
      SceneLoader.LoadAssetContainerAsync('/stratos-runner/models/', 'parrot.glb', scene)
        .then((container) => {
          if (!root || root.isDisposed()) {
            container.dispose();
            return;
          }
          for (let idx = 0; idx < parrotAnchorSpots.length; idx++) {
            const spot = parrotAnchorSpots[idx];
            if (spot.parent.isDisposed()) continue;
            const inst = container.instantiateModelsToScene((n) => `parrot-${idx}-${n}`);
            const pRoot = new TransformNode(`parrotNode-${idx}`, scene);
            pRoot.parent = spot.parent;
            pRoot.position.copyFrom(spot.pos);
            pRoot.rotation.y = spot.rotY;
            pRoot.scaling.setAll(0.025);
            inst.rootNodes.forEach((rn) => {
              rn.parent = pRoot;
            });
            inst.animationGroups.forEach((ag) => ag.start(true, 1.15));
          }
        })
        .catch(() => {});
    }
  }

  // 9. Distinctive Stylized PBR Bridge Obstacles (8 rich variations, zero white/flat boxes)
  let obsSpawnCounter = 0;
  function buildObstacleMesh(kind: ObstacleKind, laneX: number, zPos: number): TransformNode {
    const obsRoot = new TransformNode(`obs-${kind}`, scene);
    obsRoot.position.set(laneX, 0, zPos);
    const variantIdx = obsSpawnCounter++;

    if (kind === 'low') {
      // 1. Fallen Tree: textured bark trunk + light honey cut end caps + moss pads + broken limb
      const log = MeshBuilder.CreateCylinder('obsLog', { height: 2.68, diameter: 0.94, tessellation: 16 }, scene);
      log.parent = obsRoot;
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.47, 0);
      log.material = barkMat;
      shadowGen?.addShadowCaster(log);

      for (const endSide of [-1, 1] as const) {
        const cap = MeshBuilder.CreateCylinder(
          `obsLogCap-${endSide}`,
          { height: 0.06, diameter: 0.78, tessellation: 14 },
          scene
        );
        cap.parent = obsRoot;
        cap.rotation.z = Math.PI / 2;
        cap.position.set(endSide * 1.34, 0.47, 0);
        cap.material = heartwoodMat;

        const moss = MeshBuilder.CreateSphere(
          `obsLogMoss-${endSide}`,
          { diameterX: 0.72, diameterY: 0.24, diameterZ: 0.56, segments: 8 },
          scene
        );
        moss.parent = obsRoot;
        moss.position.set(endSide * 0.48, 0.9, endSide * 0.06);
        moss.material = mossPatchMat;
      }

      const stub = MeshBuilder.CreateCylinder('obsLogStub', { height: 0.58, diameter: 0.28, tessellation: 10 }, scene);
      stub.parent = obsRoot;
      stub.position.set(0.56, 0.92, 0.16);
      stub.rotation.z = -0.52;
      stub.material = barkMat;

      const stubCap = MeshBuilder.CreateCylinder('obsStubCap', { height: 0.04, diameter: 0.24, tessellation: 10 }, scene);
      stubCap.parent = obsRoot;
      stubCap.position.set(0.7, 1.16, 0.16);
      stubCap.rotation.z = -0.52;
      stubCap.material = heartwoodMat;
    } else if (kind === 'boulder') {
      // 2. River Rocks: grey slate, moss green & warm sandstone layered clusters
      const rockPalettes = [riverSlateMat, warmStoneMat, mossRockMat];
      const mainMat = rockPalettes[variantIdx % rockPalettes.length];
      const subMat = rockPalettes[(variantIdx + 1) % rockPalettes.length];

      const rock = createRoundedStylizedRock(`obsRiverRock-${variantIdx}`, 1.02, variantIdx * 3.1 + 1.4, scene, mainMat);
      rock.parent = obsRoot;
      rock.position.set(0, 0.86, 0);
      rock.scaling.set(1.08, 0.96, 0.95);
      rock.rotation.set(0.12, variantIdx * 0.85, 0.08);
      shadowGen?.addShadowCaster(rock);

      const mossCrest = MeshBuilder.CreateSphere(
        `obsRockMoss-${variantIdx}`,
        { diameterX: 1.1, diameterY: 0.36, diameterZ: 0.86, segments: 8 },
        scene
      );
      mossCrest.parent = obsRoot;
      mossCrest.position.set(0.1, 1.48, -0.05);
      mossCrest.material = mossPatchMat;

      for (const side of [-1, 1] as const) {
        const chip = createRoundedStylizedRock(`obsSideStone-${variantIdx}-${side}`, 0.44, variantIdx + side * 2, scene, subMat);
        chip.parent = obsRoot;
        chip.position.set(side * 0.86, 0.32, side * 0.28);
        chip.scaling.set(1.0, 0.8, 1.1);
      }
    } else if (kind === 'tall') {
      // 6. Ancient Upright Tree Trunk: flared bark roots, grooved timber trunk, moss & green leaf crown
      const trunk = MeshBuilder.CreateCylinder(
        `obsTallTrunk-${variantIdx}`,
        { height: 2.32, diameterTop: 1.12, diameterBottom: 1.56, tessellation: 14 },
        scene
      );
      trunk.parent = obsRoot;
      trunk.position.set(0, 1.16, 0);
      trunk.material = barkMat;
      shadowGen?.addShadowCaster(trunk);

      const topCut = MeshBuilder.CreateCylinder(
        `obsTallCut-${variantIdx}`,
        { height: 0.06, diameter: 1.04, tessellation: 14 },
        scene
      );
      topCut.parent = obsRoot;
      topCut.position.set(0, 2.33, 0);
      topCut.material = heartwoodMat;

      for (let r = 0; r < 4; r++) {
        const ang = (r / 4) * Math.PI * 2 + 0.35;
        const rootSpur = MeshBuilder.CreateBox(`obsRootSpur-${r}`, { width: 0.38, height: 0.44, depth: 0.65 }, scene);
        rootSpur.parent = obsRoot;
        rootSpur.position.set(Math.sin(ang) * 0.72, 0.2, Math.cos(ang) * 0.72);
        rootSpur.rotation.y = ang;
        rootSpur.rotation.x = 0.25;
        rootSpur.material = barkMat;
      }

      const branchCrown = bushProto.createInstance(`obsTrunkCrown-${variantIdx}`);
      branchCrown.parent = obsRoot;
      branchCrown.position.set(0.32, 1.98, 0.1);
      branchCrown.scaling.set(0.92, 0.68, 0.86);
    } else if (kind === 'overhead') {
      // 3. Carved Wooden Overhead Barrier: walnut posts, bronze brackets, warm gold trim & emerald canopy
      for (const side of [-1, 1] as const) {
        const post = MeshBuilder.CreateBox(`ohPost-${side}`, { width: 0.34, height: 2.9, depth: 0.34 }, scene);
        post.parent = obsRoot;
        post.position.set(side * 1.28, 1.45, 0);
        post.material = woodWalnutMat;
        shadowGen?.addShadowCaster(post);

        const collar = MeshBuilder.CreateBox(`ohCollar-${side}`, { width: 0.4, height: 0.16, depth: 0.4 }, scene);
        collar.parent = obsRoot;
        collar.position.set(side * 1.28, 0.25, 0);
        collar.material = bronzeTrimMat;
      }
      const beam = MeshBuilder.CreateBox('ohBeam', { width: 3.12, height: 0.56, depth: 0.42 }, scene);
      beam.parent = obsRoot;
      beam.position.set(0, 2.32, 0);
      beam.material = woodOakMat;
      shadowGen?.addShadowCaster(beam);

      const trim = MeshBuilder.CreateBox('ohGoldTrim', { width: 2.96, height: 0.12, depth: 0.46 }, scene);
      trim.parent = obsRoot;
      trim.position.set(0, 2.08, 0);
      trim.material = bronzeTrimMat;

      const foliage = bushProto.createInstance('ohLeafCrown');
      foliage.parent = obsRoot;
      foliage.position.set(0, 2.7, 0);
      foliage.scaling.set(1.55, 0.55, 0.72);
    } else if (kind === 'energy_barrier') {
      // 4. Energy Barrier: charcoal pylons + glowing turquoise/electric-blue force beams
      for (const side of [-1, 1] as const) {
        const pylon = MeshBuilder.CreateBox(`enPylon-${side}`, { width: 0.36, height: 2.25, depth: 0.42 }, scene);
        pylon.parent = obsRoot;
        pylon.position.set(side * 1.18, 1.12, 0);
        pylon.material = charcoalMetalMat;
        shadowGen?.addShadowCaster(pylon);

        const cap = MeshBuilder.CreateCylinder(`enCap-${side}`, { height: 0.24, diameter: 0.42, tessellation: 12 }, scene);
        cap.parent = obsRoot;
        cap.position.set(side * 1.18, 2.32, 0);
        cap.material = bronzeTrimMat;

        const beacon = MeshBuilder.CreateSphere(`enBeacon-${side}`, { diameter: 0.28, segments: 10 }, scene);
        beacon.parent = obsRoot;
        beacon.position.set(side * 1.18, 2.52, 0);
        beacon.material = energyCoreMat;
      }

      for (const beamY of [0.68, 1.32, 1.92]) {
        const bar = MeshBuilder.CreateCylinder(`enBeam-${beamY}`, { height: 2.22, diameter: 0.15, tessellation: 12 }, scene);
        bar.parent = obsRoot;
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, beamY, 0);
        bar.material = energyCoreMat;
      }

      const field = MeshBuilder.CreatePlane('enForceField', { width: 2.15, height: 1.55, sideOrientation: Mesh.DOUBLESIDE }, scene);
      field.parent = obsRoot;
      field.position.set(0, 1.3, 0);
      field.material = energyFieldMat;
      field.isPickable = false;
    } else if (kind === 'crystal_cluster') {
      // 5. Crystalline Obstacle: stone pedestal + emerald, amber & crystal violet geometric spires
      const baseRock = createRoundedStylizedRock('cryPedestal', 0.96, variantIdx * 2.7 + 0.9, scene, riverSlateMat);
      baseRock.parent = obsRoot;
      baseRock.position.set(0, 0.34, 0);
      baseRock.scaling.set(1.22, 0.48, 0.94);

      const shardSpecs: Array<{ x: number; y: number; z: number; h: number; d: number; rz: number; rx: number; mat: PBRMaterial }> = [
        { x: 0, y: 1.28, z: 0, h: 2.05, d: 0.68, rz: 0.06, rx: -0.05, mat: crystalVioletMat },
        { x: -0.58, y: 0.95, z: 0.14, h: 1.52, d: 0.52, rz: 0.32, rx: 0.12, mat: crystalEmeraldMat },
        { x: 0.56, y: 0.98, z: -0.1, h: 1.48, d: 0.5, rz: -0.28, rx: -0.12, mat: crystalAmberMat },
      ];
      for (let si = 0; si < shardSpecs.length; si++) {
        const sp = shardSpecs[si];
        const crystal = MeshBuilder.CreateCylinder(
          `obsCrystal-${si}`,
          { height: sp.h, diameterTop: 0.04, diameterBottom: sp.d, tessellation: 6 },
          scene
        );
        crystal.parent = obsRoot;
        crystal.position.set(sp.x, sp.y, sp.z);
        crystal.rotation.set(sp.rx, si * 0.7, sp.rz);
        crystal.material = sp.mat;
        shadowGen?.addShadowCaster(crystal);
      }
    } else if (kind === 'bridge_gap') {
      // 8. Bridge Gap: dark deep recessed abyss + teal river shimmer + splintered walnut edge planks + gold marker posts
      const abyss = MeshBuilder.CreateBox('gapAbyss', { width: 2.52, height: 0.16, depth: 2.25 }, scene);
      abyss.parent = obsRoot;
      abyss.position.set(0, -0.02, 0);
      abyss.material = chasmDepthMat;
      abyss.isPickable = false;

      const rimFrame = MeshBuilder.CreateBox('gapRimBack', { width: 2.58, height: 0.1, depth: 0.24 }, scene);
      rimFrame.parent = obsRoot;
      rimFrame.position.set(0, 0.04, 1.12);
      rimFrame.material = woodWalnutMat;

      const rimFront = MeshBuilder.CreateBox('gapRimFront', { width: 2.58, height: 0.1, depth: 0.24 }, scene);
      rimFront.parent = obsRoot;
      rimFront.position.set(0, 0.04, -1.12);
      rimFront.material = woodWalnutMat;

      for (const px of [-0.95, 0, 0.95]) {
        const crossGirder = MeshBuilder.CreateBox(`gapGirder-${px}`, { width: 0.22, height: 0.09, depth: 2.2 }, scene);
        crossGirder.parent = obsRoot;
        crossGirder.position.set(px, -0.01, 0);
        crossGirder.material = charcoalMetalMat;
      }

      for (const mx of [-1.24, 1.24]) {
        const marker = MeshBuilder.CreateCylinder(`gapPost-${mx}`, { height: 0.56, diameter: 0.16, tessellation: 8 }, scene);
        marker.parent = obsRoot;
        marker.position.set(mx, 0.28, -1.08);
        marker.material = bronzeTrimMat;
      }
    } else if (kind === 'moving_gate') {
      // 7A. Colorful Mechanical Wooden/Metal Moving Barricade
      const frame = MeshBuilder.CreateBox('obsMovChassis', { width: 2.42, height: 1.46, depth: 0.44 }, scene);
      frame.parent = obsRoot;
      frame.position.set(0, 0.76, 0);
      frame.material = charcoalMetalMat;
      shadowGen?.addShadowCaster(frame);

      const panel = MeshBuilder.CreateBox('obsMovWood', { width: 2.18, height: 1.2, depth: 0.5 }, scene);
      panel.parent = obsRoot;
      panel.position.set(0, 0.76, 0);
      panel.material = woodOakMat;

      for (const stripeY of [0.46, 1.04]) {
        const goldBar = MeshBuilder.CreateBox(`obsMovGold-${stripeY}`, { width: 2.24, height: 0.16, depth: 0.54 }, scene);
        goldBar.parent = obsRoot;
        goldBar.position.set(0, stripeY, 0);
        goldBar.material = bronzeTrimMat;
      }

      const topBeacon = MeshBuilder.CreateCylinder('obsMovBeacon', { height: 0.22, diameter: 0.28, tessellation: 10 }, scene);
      topBeacon.parent = obsRoot;
      topBeacon.position.set(0, 1.56, 0);
      topBeacon.material = energyCoreMat;
    } else {
      // 7B. Colorful Rolling Mechanical Timber & Bronze Wheel ('gear')
      const tire = MeshBuilder.CreateTorus('obsWheelTire', { diameter: 1.68, thickness: 0.26, tessellation: 24 }, scene);
      tire.parent = obsRoot;
      tire.rotation.z = Math.PI / 2;
      tire.position.set(0, 0.9, 0);
      tire.material = woodWalnutMat;
      shadowGen?.addShadowCaster(tire);

      const bronzeRim = MeshBuilder.CreateTorus('obsWheelBronzeRim', { diameter: 1.42, thickness: 0.11, tessellation: 24 }, scene);
      bronzeRim.parent = obsRoot;
      bronzeRim.rotation.z = Math.PI / 2;
      bronzeRim.position.set(0, 0.9, 0);
      bronzeRim.material = bronzeTrimMat;

      for (let sp = 0; sp < 4; sp++) {
        const spoke = MeshBuilder.CreateBox(`obsWheelSpoke-${sp}`, { width: 0.16, height: 1.46, depth: 0.14 }, scene);
        spoke.parent = obsRoot;
        spoke.position.set(0, 0.9, 0);
        spoke.rotation.x = (sp / 4) * Math.PI;
        spoke.material = woodGoldMat;
      }

      const hub = MeshBuilder.CreateCylinder('obsWheelHub', { height: 0.44, diameter: 0.48, tessellation: 14 }, scene);
      hub.parent = obsRoot;
      hub.rotation.z = Math.PI / 2;
      hub.position.set(0, 0.9, 0);
      hub.material = charcoalMetalMat;
    }
    return obsRoot;
  }

  function buildCoinMesh(laneX: number, zPos: number): TransformNode {
    const coinRoot = new TransformNode('natCoinRoot', scene);
    coinRoot.position.set(laneX, 0.96, zPos);
    coinRoot.parent = root;

    const face = MeshBuilder.CreateCylinder('natCoinFace', { height: 0.14, diameter: 0.7, tessellation: 28 }, scene);
    face.parent = coinRoot;
    face.rotation.x = Math.PI / 2;
    face.material = coinMat;
    face.isPickable = false;
    shadowGen?.addShadowCaster(face);

    const rim = MeshBuilder.CreateTorus('natCoinRim', { diameter: 0.7, thickness: 0.11, tessellation: 28 }, scene);
    rim.parent = coinRoot;
    rim.rotation.x = Math.PI / 2;
    rim.material = coinMat;
    rim.isPickable = false;

    return coinRoot;
  }

  function buildPowerUpMesh(kind: PowerUpKind, laneX: number, zPos: number): TransformNode {
    const puRoot = new TransformNode(`pu-${kind}`, scene);
    puRoot.position.set(laneX, 1.18, zPos);
    puRoot.parent = root;

    if (kind === 'boost') {
      const orb = MeshBuilder.CreateSphere('puGoldenOrb', { diameter: 0.68, segments: 18 }, scene);
      orb.parent = puRoot;
      orb.material = powerUpMats.boost;
      const halo = MeshBuilder.CreateTorus('puOrbHalo', { diameter: 1.08, thickness: 0.06, tessellation: 24 }, scene);
      halo.parent = puRoot;
      halo.rotation.x = Math.PI / 3;
      halo.material = coinMat;
    } else if (kind === 'shield') {
      const crystal = MeshBuilder.CreatePolyhedron('puBlueCrystal', { type: 1, size: 0.46 }, scene);
      crystal.parent = puRoot;
      crystal.scaling.set(0.75, 1.45, 0.75);
      crystal.material = powerUpMats.shield;
    } else {
      const gem = MeshBuilder.CreatePolyhedron(`puNatureGem-${kind}`, { type: 0, size: 0.48 }, scene);
      gem.parent = puRoot;
      gem.scaling.set(0.92, 1.25, 0.92);
      gem.material = powerUpMats[kind];
    }

    return puRoot;
  }

  function dispose(): void {
    disposableTex.forEach((t) => t.dispose());
    shadowGen?.dispose();
    root.dispose(false, true);
    disposableMats.forEach((m) => m.dispose());
    hemi.dispose();
    sun.dispose();
  }

  return {
    root,
    trackStrips,
    sceneryNodes,
    shadowGen,
    waterShader,
    waterScrollTex,
    waterfallTex,
    windNodes,
    obstacleMat: boulderMat,
    frameMat: woodWalnutMat,
    hazardMat,
    overheadMat: barkMat,
    coinMat,
    powerUpMats,
    buildObstacleMesh,
    buildCoinMesh,
    buildPowerUpMesh,
    dispose,
  };
}
