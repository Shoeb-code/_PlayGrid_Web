import {
  Color3,
  Constants,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  RawTexture,
  Scene,
  ShadowGenerator,
  SpotLight,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import { generatePbrTextureSet, type PbrSurfacePresetId } from '@playgrid/game-sdk';
import type { CarModelId, CarSkin } from '../types.js';

function createPbrMaps(
  scene: Scene,
  preset: PbrSurfacePresetId,
  resolution: number,
  uScale: number,
  vScale: number,
  pool: RawTexture[]
) {
  const set = generatePbrTextureSet(preset, resolution);
  const wrap = (buf: Uint8Array, isLinear: boolean) => {
    const tex = RawTexture.CreateRGBATexture(
      buf,
      set.resolution,
      set.resolution,
      scene,
      true,
      false,
      Texture.TRILINEAR_SAMPLINGMODE
    );
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;
    tex.uScale = uScale;
    tex.vScale = vScale;
    if (isLinear) {
      tex.gammaSpace = false;
    }
    pool.push(tex);
    return tex;
  };
  return {
    albedo: wrap(set.albedoRgba, false),
    normal: wrap(set.normalRgba, true),
    orm: wrap(set.ormRgba, true),
  };
}

function applyOrmFlags(mat: PBRMaterial) {
  mat.useRoughnessFromMetallicTextureAlpha = false;
  mat.useRoughnessFromMetallicTextureGreen = true;
  mat.useMetallnessFromMetallicTextureBlue = true;
  mat.useAmbientOcclusionFromMetallicTextureRed = true;
  mat.usePhysicalLightFalloff = false;
}

function createContactShadowTexture(scene: Scene, name: string): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 256, height: 512 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 256, 512);
  ctx.save();
  ctx.translate(128, 256);
  ctx.scale(1, 2.05);
  const grad = ctx.createRadialGradient(0, 0, 14, 0, 0, 118);
  grad.addColorStop(0, 'rgba(0,0,0,0.88)');
  grad.addColorStop(0.62, 'rgba(0,0,0,0.56)');
  grad.addColorStop(0.88, 'rgba(0,0,0,0.16)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  tex.hasAlpha = true;
  tex.update();
  return tex;
}

function createSoftSmokeTexture(scene: Scene, name: string): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 128, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(235, 232, 228, 0.82)');
  grad.addColorStop(0.5, 'rgba(210, 206, 200, 0.36)');
  grad.addColorStop(1, 'rgba(180, 176, 172, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  tex.hasAlpha = true;
  tex.update();
  return tex;
}

export interface BuiltVehicleMesh {
  root: TransformNode;
  chassisPivot: TransformNode;
  wheelSpins: TransformNode[];
  frontSteerPivots: TransformNode[];
  paintMaterial: PBRMaterial;
  accentMaterial: PBRMaterial;
  tailLightMaterial: StandardMaterial;
  headLightSpots: SpotLight[];
  setSkin(skin: CarSkin): void;
  setLights(headlightsOn: boolean, braking: boolean): void;
  dispose(): void;
}

interface BodyStation {
  z: number;
  yBot: number;
  yShoulder: number;
  yTop: number;
  wBot: number;
  wMid: number;
  wTop: number;
}

function createCrossSectionPath(st: BodyStation): Vector3[] {
  // Smooth 15-point rounded automotive cross-section for beveled beltlines & tucked sills
  return [
    new Vector3(0, st.yBot, st.z),
    new Vector3(st.wBot * 0.56, st.yBot, st.z),
    new Vector3(st.wBot * 0.86, st.yBot + (st.yShoulder - st.yBot) * 0.14, st.z),
    new Vector3(st.wMid, st.yBot + (st.yShoulder - st.yBot) * 0.52, st.z),
    new Vector3(st.wMid * 0.99, st.yShoulder * 0.88 + st.yBot * 0.12, st.z),
    new Vector3(st.wMid * 0.91, st.yShoulder, st.z),
    new Vector3(st.wTop * 0.98, st.yTop * 0.92 + st.yShoulder * 0.08, st.z),
    new Vector3(st.wTop * 0.62, st.yTop + 0.02, st.z),
    new Vector3(0, st.yTop + 0.032, st.z),
    new Vector3(-st.wTop * 0.62, st.yTop + 0.02, st.z),
    new Vector3(-st.wTop * 0.98, st.yTop * 0.92 + st.yShoulder * 0.08, st.z),
    new Vector3(-st.wMid * 0.91, st.yShoulder, st.z),
    new Vector3(-st.wMid * 0.99, st.yShoulder * 0.88 + st.yBot * 0.12, st.z),
    new Vector3(-st.wMid, st.yBot + (st.yShoulder - st.yBot) * 0.52, st.z),
    new Vector3(-st.wBot * 0.86, st.yBot + (st.yShoulder - st.yBot) * 0.14, st.z),
    new Vector3(-st.wBot * 0.56, st.yBot, st.z),
    new Vector3(0, st.yBot, st.z),
  ];
}

function subdivideStations(stations: BodyStation[]): BodyStation[] {
  if (stations.length < 3) return stations;
  const out: BodyStation[] = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    out.push(a);
    out.push({
      z: (a.z + b.z) * 0.5,
      yBot: (a.yBot + b.yBot) * 0.5,
      yShoulder: (a.yShoulder + b.yShoulder) * 0.5,
      yTop: (a.yTop + b.yTop) * 0.5,
      wBot: (a.wBot + b.wBot) * 0.5,
      wMid: (a.wMid + b.wMid) * 0.5,
      wTop: (a.wTop + b.wTop) * 0.5,
    });
  }
  out.push(stations[stations.length - 1]);
  return out;
}

function buildLoftedMesh(
  name: string,
  stations: BodyStation[],
  scene: Scene,
  material: PBRMaterial
): Mesh {
  const paths = subdivideStations(stations).map(createCrossSectionPath);
  const mesh = MeshBuilder.CreateRibbon(
    name,
    { pathArray: paths, closeArray: false, closePath: false, sideOrientation: Mesh.DOUBLESIDE },
    scene
  );
  const positions = mesh.getVerticesData('position');
  const indices = mesh.getIndices();
  if (positions && indices) {
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    mesh.setVerticesData('normal', normals);
  }
  mesh.material = material;
  return mesh;
}

function getCarBodyStations(modelId: CarModelId): {
  body: BodyStation[];
  canopy: BodyStation[];
  wingStyle: 'coupe' | 'hyper' | 'gt';
} {
  if (modelId === 'supercar') {
    return {
      wingStyle: 'hyper',
      body: [
        { z: 2.38, yBot: 0.14, yShoulder: 0.24, yTop: 0.26, wBot: 0.62, wMid: 0.78, wTop: 0.56 },
        { z: 2.15, yBot: 0.14, yShoulder: 0.36, yTop: 0.41, wBot: 0.88, wMid: 0.98, wTop: 0.78 },
        { z: 1.5, yBot: 0.14, yShoulder: 0.56, yTop: 0.62, wBot: 0.96, wMid: 1.06, wTop: 0.82 },
        { z: 0.75, yBot: 0.15, yShoulder: 0.54, yTop: 0.61, wBot: 0.92, wMid: 1.0, wTop: 0.78 },
        { z: -0.1, yBot: 0.15, yShoulder: 0.56, yTop: 0.62, wBot: 0.94, wMid: 1.02, wTop: 0.8 },
        { z: -0.95, yBot: 0.15, yShoulder: 0.68, yTop: 0.73, wBot: 0.98, wMid: 1.1, wTop: 0.84 },
        { z: -1.75, yBot: 0.18, yShoulder: 0.66, yTop: 0.72, wBot: 0.95, wMid: 1.06, wTop: 0.82 },
        { z: -2.28, yBot: 0.26, yShoulder: 0.58, yTop: 0.64, wBot: 0.84, wMid: 0.94, wTop: 0.72 },
      ],
      canopy: [
        { z: 0.95, yBot: 0.56, yShoulder: 0.64, yTop: 0.66, wBot: 0.68, wMid: 0.66, wTop: 0.54 },
        { z: 0.2, yBot: 0.58, yShoulder: 0.92, yTop: 1.01, wBot: 0.72, wMid: 0.68, wTop: 0.54 },
        { z: -0.6, yBot: 0.62, yShoulder: 0.9, yTop: 0.98, wBot: 0.7, wMid: 0.64, wTop: 0.5 },
        { z: -1.45, yBot: 0.66, yShoulder: 0.72, yTop: 0.75, wBot: 0.62, wMid: 0.56, wTop: 0.42 },
      ],
    };
  }

  if (modelId === 'track-racer') {
    return {
      wingStyle: 'gt',
      body: [
        { z: 2.36, yBot: 0.12, yShoulder: 0.28, yTop: 0.32, wBot: 0.86, wMid: 0.98, wTop: 0.76 },
        { z: 2.05, yBot: 0.12, yShoulder: 0.44, yTop: 0.5, wBot: 0.98, wMid: 1.08, wTop: 0.88 },
        { z: 1.38, yBot: 0.13, yShoulder: 0.62, yTop: 0.68, wBot: 1.02, wMid: 1.12, wTop: 0.9 },
        { z: 0.62, yBot: 0.14, yShoulder: 0.58, yTop: 0.66, wBot: 0.98, wMid: 1.06, wTop: 0.86 },
        { z: -0.22, yBot: 0.14, yShoulder: 0.6, yTop: 0.67, wBot: 0.98, wMid: 1.07, wTop: 0.86 },
        { z: -1.15, yBot: 0.15, yShoulder: 0.69, yTop: 0.75, wBot: 1.02, wMid: 1.13, wTop: 0.9 },
        { z: -1.85, yBot: 0.18, yShoulder: 0.68, yTop: 0.74, wBot: 0.98, wMid: 1.08, wTop: 0.86 },
        { z: -2.26, yBot: 0.24, yShoulder: 0.62, yTop: 0.67, wBot: 0.9, wMid: 0.98, wTop: 0.8 },
      ],
      canopy: [
        { z: 0.82, yBot: 0.62, yShoulder: 0.7, yTop: 0.72, wBot: 0.72, wMid: 0.68, wTop: 0.56 },
        { z: 0.12, yBot: 0.64, yShoulder: 0.98, yTop: 1.08, wBot: 0.75, wMid: 0.7, wTop: 0.58 },
        { z: -0.75, yBot: 0.65, yShoulder: 0.96, yTop: 1.05, wBot: 0.72, wMid: 0.66, wTop: 0.52 },
        { z: -1.52, yBot: 0.68, yShoulder: 0.75, yTop: 0.78, wBot: 0.64, wMid: 0.58, wTop: 0.45 },
      ],
    };
  }

  return {
    wingStyle: 'coupe',
    body: [
      { z: 2.3, yBot: 0.15, yShoulder: 0.3, yTop: 0.34, wBot: 0.78, wMid: 0.9, wTop: 0.68 },
      { z: 1.98, yBot: 0.15, yShoulder: 0.45, yTop: 0.52, wBot: 0.9, wMid: 1.0, wTop: 0.82 },
      { z: 1.32, yBot: 0.16, yShoulder: 0.62, yTop: 0.68, wBot: 0.94, wMid: 1.02, wTop: 0.84 },
      { z: 0.55, yBot: 0.16, yShoulder: 0.6, yTop: 0.66, wBot: 0.92, wMid: 0.99, wTop: 0.8 },
      { z: -0.3, yBot: 0.16, yShoulder: 0.61, yTop: 0.67, wBot: 0.93, wMid: 1.01, wTop: 0.82 },
      { z: -1.18, yBot: 0.17, yShoulder: 0.68, yTop: 0.74, wBot: 0.95, wMid: 1.04, wTop: 0.85 },
      { z: -1.85, yBot: 0.2, yShoulder: 0.66, yTop: 0.72, wBot: 0.9, wMid: 0.98, wTop: 0.8 },
      { z: -2.2, yBot: 0.26, yShoulder: 0.58, yTop: 0.64, wBot: 0.82, wMid: 0.9, wTop: 0.74 },
    ],
    canopy: [
      { z: 0.78, yBot: 0.62, yShoulder: 0.72, yTop: 0.74, wBot: 0.7, wMid: 0.68, wTop: 0.56 },
      { z: 0.05, yBot: 0.64, yShoulder: 1.0, yTop: 1.1, wBot: 0.74, wMid: 0.7, wTop: 0.58 },
      { z: -0.78, yBot: 0.65, yShoulder: 0.98, yTop: 1.06, wBot: 0.7, wMid: 0.66, wTop: 0.54 },
      { z: -1.48, yBot: 0.68, yShoulder: 0.76, yTop: 0.78, wBot: 0.62, wMid: 0.58, wTop: 0.46 },
    ],
  };
}

export function createSportsCarMesh(
  scene: Scene,
  namePrefix: string,
  skin: CarSkin,
  shadowGen: ShadowGenerator | null,
  enableHeadlightSpots: boolean,
  modelId: CarModelId = 'street-racer'
): BuiltVehicleMesh {
  const root = new TransformNode(`${namePrefix}-root`, scene);
  const chassisPivot = new TransformNode(`${namePrefix}-chassisPivot`, scene);
  chassisPivot.parent = root;

  const pbrTexPool: RawTexture[] = [];
  const paintMaps = createPbrMaps(scene, 'automotive-clearcoat', 128, 3, 3, pbrTexPool);
  const carbonMaps = createPbrMaps(scene, 'platform-brushed-alloy', 64, 5, 5, pbrTexPool);
  const tireMaps = createPbrMaps(scene, 'tire-rubber-tread', 64, 4, 1, pbrTexPool);
  const rotorMaps = createPbrMaps(scene, 'brake-disc-steel', 64, 1, 1, pbrTexPool);

  // Multilayer automotive metallic clearcoat paint
  const paintMat = new PBRMaterial(`${namePrefix}-paint`, scene);
  paintMat.albedoColor = Color3.FromHexString(skin.bodyHex);
  paintMat.metallic = skin.metalness;
  paintMat.roughness = skin.roughness;
  paintMat.metallicF0Factor = 0.86;
  paintMat.bumpTexture = paintMaps.normal;
  if (paintMat.bumpTexture) paintMat.bumpTexture.level = 0.16;
  paintMat.clearCoat.isEnabled = true;
  paintMat.clearCoat.intensity = 0.88;
  paintMat.clearCoat.roughness = 0.055;
  paintMat.clearCoat.indexOfRefraction = 1.52;
  paintMat.usePhysicalLightFalloff = false;

  const accentMat = new PBRMaterial(`${namePrefix}-accent`, scene);
  accentMat.albedoColor = Color3.FromHexString(skin.accentHex);
  accentMat.metallic = 0.82;
  accentMat.roughness = 0.18;
  accentMat.clearCoat.isEnabled = true;
  accentMat.clearCoat.intensity = 0.78;
  accentMat.usePhysicalLightFalloff = false;

  const carbonMat = new PBRMaterial(`${namePrefix}-carbon`, scene);
  carbonMat.albedoTexture = carbonMaps.albedo;
  carbonMat.albedoColor = new Color3(0.16, 0.17, 0.2);
  carbonMat.bumpTexture = carbonMaps.normal;
  if (carbonMat.bumpTexture) carbonMat.bumpTexture.level = 0.42;
  carbonMat.metallicTexture = carbonMaps.orm;
  carbonMat.metallic = 1.0;
  carbonMat.roughness = 1.0;
  carbonMat.clearCoat.isEnabled = true;
  carbonMat.clearCoat.intensity = 0.5;
  carbonMat.clearCoat.roughness = 0.12;
  applyOrmFlags(carbonMat);

  const glassMat = new PBRMaterial(`${namePrefix}-glass`, scene);
  glassMat.albedoColor = new Color3(0.02, 0.03, 0.05);
  glassMat.metallic = 0.18;
  glassMat.roughness = 0.035;
  glassMat.alpha = 0.88;
  glassMat.clearCoat.isEnabled = true;
  glassMat.clearCoat.intensity = 1.0;
  glassMat.clearCoat.roughness = 0.02;
  glassMat.usePhysicalLightFalloff = false;

  const tireMat = new PBRMaterial(`${namePrefix}-tire`, scene);
  tireMat.albedoTexture = tireMaps.albedo;
  tireMat.albedoColor = new Color3(0.28, 0.29, 0.32);
  tireMat.bumpTexture = tireMaps.normal;
  if (tireMat.bumpTexture) tireMat.bumpTexture.level = 0.9;
  tireMat.metallicTexture = tireMaps.orm;
  tireMat.metallic = 1.0;
  tireMat.roughness = 1.0;
  applyOrmFlags(tireMat);

  const alloyMat = new PBRMaterial(`${namePrefix}-alloy`, scene);
  alloyMat.albedoColor = new Color3(0.78, 0.82, 0.86);
  alloyMat.metallic = 0.9;
  alloyMat.roughness = 0.2;
  alloyMat.clearCoat.isEnabled = true;
  alloyMat.clearCoat.intensity = 0.4;
  alloyMat.usePhysicalLightFalloff = false;

  const exhaustInnerMat = new PBRMaterial(`${namePrefix}-exhInner`, scene);
  exhaustInnerMat.albedoColor = new Color3(0.04, 0.04, 0.045);
  exhaustInnerMat.metallic = 0.3;
  exhaustInnerMat.roughness = 0.8;

  const rotorMat = new PBRMaterial(`${namePrefix}-rotor`, scene);
  rotorMat.albedoTexture = rotorMaps.albedo;
  rotorMat.bumpTexture = rotorMaps.normal;
  if (rotorMat.bumpTexture) rotorMat.bumpTexture.level = 0.72;
  rotorMat.metallicTexture = rotorMaps.orm;
  rotorMat.metallic = 1.0;
  rotorMat.roughness = 1.0;
  applyOrmFlags(rotorMat);

  void Constants;

  const headlightMat = new StandardMaterial(`${namePrefix}-headlightMat`, scene);
  headlightMat.diffuseColor = new Color3(1.0, 0.95, 0.86);
  headlightMat.emissiveColor = new Color3(0.95, 0.86, 0.72);

  const tailLightMat = new StandardMaterial(`${namePrefix}-taillightMat`, scene);
  tailLightMat.diffuseColor = new Color3(0.82, 0.08, 0.08);
  tailLightMat.emissiveColor = new Color3(0.48, 0.04, 0.04);

  const dynTextures: DynamicTexture[] = [];
  const contactShadowTex = createContactShadowTexture(scene, `${namePrefix}-contactShadowTex`);
  dynTextures.push(contactShadowTex);
  const contactShadowMat = new StandardMaterial(`${namePrefix}-contactShadowMat`, scene);
  contactShadowMat.diffuseTexture = contactShadowTex;
  contactShadowMat.opacityTexture = contactShadowTex;
  contactShadowMat.diffuseColor = Color3.Black();
  contactShadowMat.specularColor = Color3.Black();
  contactShadowMat.disableLighting = true;

  // Grounded ambient occlusion / contact shadow pad beneath the car
  const shadowPad = MeshBuilder.CreateGround(
    `${namePrefix}-contactShadow`,
    { width: 2.75, height: 5.25 },
    scene
  );
  shadowPad.parent = root;
  shadowPad.position.set(0, 0.024, 0.02);
  shadowPad.material = contactShadowMat;
  shadowPad.isPickable = false;

  const spec = getCarBodyStations(modelId);
  const shadowCasters: Mesh[] = [];

  // 1. Sculpted Curvy Automotive Fuselage + Curved Tinted Glass Canopy
  const fuselage = buildLoftedMesh(`${namePrefix}-fuselage`, spec.body, scene, paintMat);
  fuselage.parent = chassisPivot;
  shadowCasters.push(fuselage);

  const canopy = buildLoftedMesh(`${namePrefix}-canopy`, spec.canopy, scene, glassMat);
  canopy.parent = chassisPivot;
  shadowCasters.push(canopy);

  // Structural Roof Spine + Contoured A-Pillars
  const roofSpine = MeshBuilder.CreateBox(
    `${namePrefix}-roofSpine`,
    { width: 0.94, height: 0.036, depth: 0.86 },
    scene
  );
  roofSpine.parent = chassisPivot;
  roofSpine.position.set(0, modelId === 'supercar' ? 0.98 : 1.06, -0.26);
  roofSpine.material = paintMat;

  for (const px of [-1, 1]) {
    const aPillar = MeshBuilder.CreateBox(
      `${namePrefix}-apillar-${px}`,
      { width: 0.048, height: 0.045, depth: 0.9 },
      scene
    );
    aPillar.parent = chassisPivot;
    aPillar.position.set(px * 0.59, modelId === 'supercar' ? 0.81 : 0.87, 0.52);
    aPillar.rotation.x = 0.42;
    aPillar.rotation.z = px * -0.14;
    aPillar.material = carbonMat;
  }

  // Hood Aero Vents & Twin Radiator Grille Mesh
  const hoodScoop = MeshBuilder.CreateBox(
    `${namePrefix}-hoodScoop`,
    { width: modelId === 'supercar' ? 0.56 : 0.66, height: 0.03, depth: 0.8 },
    scene
  );
  hoodScoop.parent = chassisPivot;
  hoodScoop.position.set(0, modelId === 'supercar' ? 0.585 : 0.645, 1.38);
  hoodScoop.rotation.x = 0.19;
  hoodScoop.material = carbonMat;

  const frontGrille = MeshBuilder.CreateBox(
    `${namePrefix}-grille`,
    { width: 1.24, height: 0.15, depth: 0.09 },
    scene
  );
  frontGrille.parent = chassisPivot;
  frontGrille.position.set(0, 0.24, 2.26);
  frontGrille.material = carbonMat;

  const grilleBar = MeshBuilder.CreateBox(
    `${namePrefix}-grilleBar`,
    { width: 1.16, height: 0.025, depth: 0.1 },
    scene
  );
  grilleBar.parent = chassisPivot;
  grilleBar.position.set(0, 0.25, 2.27);
  grilleBar.material = accentMat;

  // Front Carbon Aero Splitter + Side Endplate Winglets
  const splitterWidth = modelId === 'track-racer' ? 2.02 : 1.84;
  const frontLip = MeshBuilder.CreateBox(
    `${namePrefix}-splitter`,
    { width: splitterWidth, height: 0.036, depth: 0.34 },
    scene
  );
  frontLip.parent = chassisPivot;
  frontLip.position.set(0, 0.135, 2.2);
  frontLip.material = carbonMat;

  for (const sx of [-1, 1]) {
    const endplate = MeshBuilder.CreateBox(
      `${namePrefix}-splitterWing-${sx}`,
      { width: 0.035, height: 0.12, depth: 0.32 },
      scene
    );
    endplate.parent = chassisPivot;
    endplate.position.set(sx * (splitterWidth * 0.5), 0.18, 2.18);
    endplate.material = accentMat;
  }

  // Multi-Strake Rear Carbon Diffuser + Recessed Diffuser Fins (tucked inside rear bumper width)
  const rearDiffuser = MeshBuilder.CreateBox(
    `${namePrefix}-diffuser`,
    { width: 1.32, height: 0.11, depth: 0.14 },
    scene
  );
  rearDiffuser.parent = chassisPivot;
  rearDiffuser.position.set(0, 0.24, -2.09);
  rearDiffuser.material = carbonMat;

  for (const fx of [-0.46, -0.16, 0.16, 0.46]) {
    const strake = MeshBuilder.CreateBox(
      `${namePrefix}-strake-${fx}`,
      { width: 0.024, height: 0.12, depth: 0.17 },
      scene
    );
    strake.parent = chassisPivot;
    strake.position.set(fx, 0.23, -2.11);
    strake.material = carbonMat;
  }

  // Flush Sculpted Carbon Wheel-Well Fender Trim (tucked cleanly inside shoulder line)
  const archHalf = modelId === 'track-racer' ? 0.94 : 0.87;
  for (const [axIdx, ax] of [
    [-archHalf, 1.4, true],
    [archHalf, 1.4, true],
    [-archHalf - 0.01, -1.35, false],
    [archHalf + 0.01, -1.35, false],
  ].entries()) {
    const arch = MeshBuilder.CreateCylinder(
      `${namePrefix}-arch-${axIdx}`,
      { diameter: ax[2] ? 0.69 : 0.72, height: 0.075, tessellation: 20, arc: 0.42 },
      scene
    );
    arch.parent = chassisPivot;
    arch.position.set(ax[0] as number, ax[2] ? 0.305 : 0.33, ax[1] as number);
    arch.rotation.z = Math.PI / 2;
    arch.rotation.x = Math.PI * 0.29;
    arch.material = carbonMat;
  }

  // Side Skirts, Aero Intake Scoops, Wing Mirrors & Quad Exhaust Tips
  for (const side of [-1, 1]) {
    const blade = MeshBuilder.CreateBox(
      `${namePrefix}-skirt-${side}`,
      { width: 0.045, height: 0.045, depth: 1.92 },
      scene
    );
    blade.parent = chassisPivot;
    blade.position.set(side * (modelId === 'track-racer' ? 1.0 : 0.91), 0.155, 0.02);
    blade.material = carbonMat;

    const sideVent = MeshBuilder.CreateBox(
      `${namePrefix}-sideVent-${side}`,
      { width: 0.05, height: 0.22, depth: 0.36 },
      scene
    );
    sideVent.parent = chassisPivot;
    sideVent.position.set(side * (modelId === 'track-racer' ? 1.05 : 0.98), 0.45, -0.58);
    sideVent.material = carbonMat;

    const mirrorArm = MeshBuilder.CreateBox(
      `${namePrefix}-mirror-${side}`,
      { width: 0.2, height: 0.085, depth: 0.15 },
      scene
    );
    mirrorArm.parent = chassisPivot;
    mirrorArm.position.set(side * 0.92, 0.74, 0.6);
    mirrorArm.rotation.y = side * -0.18;
    mirrorArm.material = carbonMat;

    // Twin paired exhaust pipes per side (recessed flush with diffuser)
    for (const exOff of [0.34, 0.49]) {
      const exhaust = MeshBuilder.CreateCylinder(
        `${namePrefix}-exhaust-${side}-${exOff}`,
        { diameter: 0.095, height: 0.16, tessellation: 14 },
        scene
      );
      exhaust.rotation.x = Math.PI / 2;
      exhaust.parent = chassisPivot;
      exhaust.position.set(side * exOff, 0.22, -2.21);
      exhaust.material = alloyMat;

      const bore = MeshBuilder.CreateCylinder(
        `${namePrefix}-exhBore-${side}-${exOff}`,
        { diameter: 0.072, height: 0.025, tessellation: 12 },
        scene
      );
      bore.rotation.x = Math.PI / 2;
      bore.parent = chassisPivot;
      bore.position.set(side * exOff, 0.22, -2.295);
      bore.material = exhaustInnerMat;
    }
  }

  // Model-Distinct Rear Wing / Ducktail Architecture
  if (spec.wingStyle === 'gt') {
    const gtWing = MeshBuilder.CreateBox(
      `${namePrefix}-gtWing`,
      { width: 2.12, height: 0.06, depth: 0.42 },
      scene
    );
    gtWing.parent = chassisPivot;
    gtWing.position.set(0, 1.08, -2.02);
    gtWing.rotation.x = 0.12;
    gtWing.material = carbonMat;
    shadowCasters.push(gtWing);

    const wingEdge = MeshBuilder.CreateBox(
      `${namePrefix}-gtWingEdge`,
      { width: 2.1, height: 0.03, depth: 0.08 },
      scene
    );
    wingEdge.parent = chassisPivot;
    wingEdge.position.set(0, 1.12, -2.18);
    wingEdge.material = accentMat;

    for (const sx of [-0.52, 0.52]) {
      const pylon = MeshBuilder.CreateBox(
        `${namePrefix}-pylon-${sx}`,
        { width: 0.06, height: 0.36, depth: 0.18 },
        scene
      );
      pylon.parent = chassisPivot;
      pylon.position.set(sx, 0.88, -1.96);
      pylon.material = carbonMat;
    }
  } else if (spec.wingStyle === 'hyper') {
    const activeWing = MeshBuilder.CreateBox(
      `${namePrefix}-hyperWing`,
      { width: 1.9, height: 0.05, depth: 0.34 },
      scene
    );
    activeWing.parent = chassisPivot;
    activeWing.position.set(0, 0.88, -2.06);
    activeWing.rotation.x = 0.14;
    activeWing.material = paintMat;
    for (const sx of [-0.46, 0.46]) {
      const stay = MeshBuilder.CreateBox(
        `${namePrefix}-stay-${sx}`,
        { width: 0.06, height: 0.2, depth: 0.14 },
        scene
      );
      stay.parent = chassisPivot;
      stay.position.set(sx, 0.77, -2.02);
      stay.material = carbonMat;
    }
  } else {
    const lip = MeshBuilder.CreateBox(
      `${namePrefix}-lipSpoiler`,
      { width: 1.68, height: 0.08, depth: 0.22 },
      scene
    );
    lip.parent = chassisPivot;
    lip.position.set(0, 0.73, -2.05);
    lip.rotation.x = 0.22;
    lip.material = carbonMat;
  }

  // Recessed Multi-Element Headlight DRL Blades & Continuous Rear LED Lightbar
  for (const hx of [-0.58, 0.58]) {
    const hl = MeshBuilder.CreateBox(
      `${namePrefix}-hl-${hx}`,
      { width: 0.36, height: 0.05, depth: 0.09 },
      scene
    );
    hl.parent = chassisPivot;
    hl.position.set(hx, 0.39, 2.16);
    hl.rotation.y = hx > 0 ? -0.28 : 0.28;
    hl.rotation.x = 0.22;
    hl.material = headlightMat;
  }

  const tailBar = MeshBuilder.CreateBox(
    `${namePrefix}-tailbar`,
    { width: 1.5, height: 0.056, depth: 0.065 },
    scene
  );
  tailBar.parent = chassisPivot;
  tailBar.position.set(0, 0.55, -2.18);
  tailBar.material = tailLightMat;

  const centerRainLight = MeshBuilder.CreateBox(
    `${namePrefix}-rainLight`,
    { width: 0.11, height: 0.065, depth: 0.04 },
    scene
  );
  centerRainLight.parent = chassisPivot;
  centerRainLight.position.set(0, 0.21, -2.22);
  centerRainLight.material = tailLightMat;

  const headLightSpots: SpotLight[] = [];
  if (enableHeadlightSpots) {
    for (const hx of [-0.62, 0.62]) {
      const spot = new SpotLight(
        `${namePrefix}-spot-${hx}`,
        new Vector3(hx, 0.52, 2.3),
        new Vector3(0, -0.14, 1),
        0.82,
        6.5,
        scene
      );
      spot.parent = root;
      spot.intensity = 0;
      spot.range = 80;
      spot.diffuse = new Color3(1.0, 0.94, 0.82);
      headLightSpots.push(spot);
    }
  }

  // 4 High-Detail 7-Spoke Racing Alloy Wheels, Tires, Rotors & Multi-Piston Calipers
  const wheelSpins: TransformNode[] = [];
  const frontSteerPivots: TransformNode[] = [];
  const tireWidth = modelId === 'track-racer' ? 0.38 : 0.33;
  const trackHalf = modelId === 'track-racer' ? 0.98 : 0.92;
  const wheelCoords: Array<{ x: number; y: number; z: number; isFront: boolean }> = [
    { x: -trackHalf, y: 0.34, z: 1.4, isFront: true },
    { x: trackHalf, y: 0.34, z: 1.4, isFront: true },
    { x: -trackHalf - 0.02, y: 0.34, z: -1.35, isFront: false },
    { x: trackHalf + 0.02, y: 0.34, z: -1.35, isFront: false },
  ];

  wheelCoords.forEach((wc, idx) => {
    const steerPivot = new TransformNode(`${namePrefix}-steer-${idx}`, scene);
    steerPivot.parent = root;
    steerPivot.position.set(wc.x, wc.y, wc.z);
    if (wc.isFront) frontSteerPivots.push(steerPivot);

    const spinNode = new TransformNode(`${namePrefix}-spin-${idx}`, scene);
    spinNode.parent = steerPivot;
    wheelSpins.push(spinNode);

    const tire = MeshBuilder.CreateCylinder(
      `${namePrefix}-tire-${idx}`,
      { diameter: 0.68, height: tireWidth, tessellation: 32 },
      scene
    );
    tire.rotation.z = Math.PI / 2;
    tire.parent = spinNode;
    tire.material = tireMat;
    shadowCasters.push(tire);

    const rotor = MeshBuilder.CreateCylinder(
      `${namePrefix}-rotor-${idx}`,
      { diameter: 0.45, height: tireWidth * 0.72, tessellation: 20 },
      scene
    );
    rotor.rotation.z = Math.PI / 2;
    rotor.parent = spinNode;
    rotor.material = rotorMat;

    const outerSign = wc.x < 0 ? -1 : 1;
    const caliper = MeshBuilder.CreateBox(
      `${namePrefix}-caliper-${idx}`,
      { width: tireWidth * 0.36, height: 0.16, depth: 0.13 },
      scene
    );
    caliper.parent = steerPivot;
    caliper.position.set(outerSign * (tireWidth * 0.16), 0.06, -0.14);
    caliper.material = accentMat;

    const rimRing = MeshBuilder.CreateTorus(
      `${namePrefix}-rimRing-${idx}`,
      { diameter: 0.47, thickness: 0.044, tessellation: 24 },
      scene
    );
    rimRing.rotation.z = Math.PI / 2;
    rimRing.position.x = outerSign * (tireWidth * 0.48);
    rimRing.parent = spinNode;
    rimRing.material = alloyMat;

    for (let s = 0; s < 7; s++) {
      const spoke = MeshBuilder.CreateBox(
        `${namePrefix}-spoke-${idx}-${s}`,
        { width: 0.024, height: 0.45, depth: 0.028 },
        scene
      );
      spoke.parent = spinNode;
      spoke.position.x = outerSign * (tireWidth * 0.48);
      spoke.rotation.x = (s / 7) * Math.PI;
      spoke.material = alloyMat;
    }

    const centerLock = MeshBuilder.CreateCylinder(
      `${namePrefix}-centerLock-${idx}`,
      { diameter: 0.12, height: tireWidth + 0.04, tessellation: 14 },
      scene
    );
    centerLock.rotation.z = Math.PI / 2;
    centerLock.parent = spinNode;
    centerLock.material = accentMat;
  });

  if (shadowGen) {
    for (const m of shadowCasters) {
      shadowGen.addShadowCaster(m);
    }
  }

  return {
    root,
    chassisPivot,
    wheelSpins,
    frontSteerPivots,
    paintMaterial: paintMat,
    accentMaterial: accentMat,
    tailLightMaterial: tailLightMat,
    headLightSpots,
    setSkin(nextSkin: CarSkin) {
      paintMat.albedoColor = Color3.FromHexString(nextSkin.bodyHex);
      paintMat.metallic = nextSkin.metalness;
      paintMat.roughness = nextSkin.roughness;
      accentMat.albedoColor = Color3.FromHexString(nextSkin.accentHex);
    },
    setLights(headlightsOn: boolean, braking: boolean) {
      headlightMat.emissiveColor = headlightsOn
        ? new Color3(1.0, 0.94, 0.84)
        : new Color3(0.75, 0.68, 0.56);
      for (const s of headLightSpots) {
        s.intensity = headlightsOn ? 3.2 : 0;
      }
      tailLightMat.emissiveColor = braking
        ? new Color3(1.0, 0.1, 0.08)
        : new Color3(0.45, 0.04, 0.04);
    },
    dispose() {
      for (const tex of pbrTexPool) tex.dispose();
      for (const dt of dynTextures) dt.dispose();
      root.dispose(false, true);
    },
  };
}

export class DriftEffectsPool {
  private puffs: Array<{ mesh: Mesh; age: number; maxAge: number; vx: number; vy: number; vz: number }> = [];
  private skids: Array<{ mesh: Mesh; active: boolean }> = [];
  private nextPuff = 0;
  private nextSkid = 0;
  private emitAccumulator = 0;
  private puffTex: DynamicTexture;
  private puffMat: StandardMaterial;
  private skidMat: StandardMaterial;

  constructor(scene: Scene, particleDensity = 1) {
    this.puffTex = createSoftSmokeTexture(scene, 'driftSmokeTex');
    this.puffMat = new StandardMaterial('driftSmokeMat', scene);
    this.puffMat.diffuseTexture = this.puffTex;
    this.puffMat.opacityTexture = this.puffTex;
    this.puffMat.emissiveColor = new Color3(0.32, 0.28, 0.24);
    this.puffMat.alpha = 0.52;
    this.puffMat.specularColor = Color3.Black();

    this.skidMat = new StandardMaterial('skidMarkMat', scene);
    this.skidMat.diffuseColor = new Color3(0.02, 0.02, 0.025);
    this.skidMat.alpha = 0.58;
    this.skidMat.specularColor = Color3.Black();

    const puffCount = Math.max(8, Math.round(24 * particleDensity));
    for (let i = 0; i < puffCount; i++) {
      const m = MeshBuilder.CreatePlane(`smoke-${i}`, { size: 0.95 }, scene);
      m.billboardMode = Mesh.BILLBOARDMODE_ALL;
      m.material = this.puffMat;
      m.isVisible = false;
      m.isPickable = false;
      this.puffs.push({ mesh: m, age: 1, maxAge: 1, vx: 0, vy: 0, vz: 0 });
    }

    const skidCount = Math.max(14, Math.round(48 * particleDensity));
    for (let i = 0; i < skidCount; i++) {
      const s = MeshBuilder.CreateBox(`skid-${i}`, { width: 0.26, height: 0.015, depth: 1.5 }, scene);
      s.material = this.skidMat;
      s.isVisible = false;
      s.isPickable = false;
      this.skids.push({ mesh: s, active: false });
    }
  }

  public update(
    dt: number,
    carX: number,
    carY: number,
    carZ: number,
    heading: number,
    isDrifting: boolean
  ): void {
    for (const p of this.puffs) {
      if (p.age < p.maxAge) {
        p.age += dt;
        if (p.age >= p.maxAge) {
          p.mesh.isVisible = false;
        } else {
          const progress = p.age / p.maxAge;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.scaling.setAll(0.75 + progress * 1.9);
        }
      }
    }

    if (!isDrifting) return;
    this.emitAccumulator += dt;
    if (this.emitAccumulator < 0.04) return;
    this.emitAccumulator = 0;

    const rearX = -Math.sin(heading) * 1.35;
    const rearZ = -Math.cos(heading) * 1.35;
    const rx = Math.cos(heading) * 0.92;
    const rz = -Math.sin(heading) * 0.92;

    for (const side of [-1, 1]) {
      const wx = carX + rearX + side * rx;
      const wz = carZ + rearZ + side * rz;

      const puff = this.puffs[this.nextPuff % this.puffs.length];
      this.nextPuff += 1;
      puff.mesh.position.set(wx, carY + 0.18, wz);
      puff.mesh.scaling.setAll(0.75);
      puff.mesh.isVisible = true;
      puff.age = 0;
      puff.maxAge = 0.54;
      puff.vx = (Math.random() - 0.5) * 0.8;
      puff.vy = 1.15 + Math.random() * 0.55;
      puff.vz = (Math.random() - 0.5) * 0.8;

      const skid = this.skids[this.nextSkid % this.skids.length];
      this.nextSkid += 1;
      skid.mesh.position.set(wx, carY + 0.048, wz);
      skid.mesh.rotation.y = heading;
      skid.mesh.isVisible = true;
      skid.active = true;
    }
  }

  public emitImpactBurst(x: number, y: number, z: number, count = 4): void {
    for (let i = 0; i < count; i++) {
      const puff = this.puffs[this.nextPuff % this.puffs.length];
      this.nextPuff += 1;
      puff.mesh.position.set(
        x + (Math.random() - 0.5) * 1.1,
        y + 0.45,
        z + (Math.random() - 0.5) * 1.1
      );
      puff.mesh.scaling.setAll(0.85);
      puff.mesh.isVisible = true;
      puff.age = 0;
      puff.maxAge = 0.45;
      puff.vx = (Math.random() - 0.5) * 5.2;
      puff.vy = 2.0 + Math.random() * 1.6;
      puff.vz = (Math.random() - 0.5) * 5.2;
    }
  }

  public clear(): void {
    for (const p of this.puffs) {
      p.age = p.maxAge;
      p.mesh.isVisible = false;
    }
    for (const s of this.skids) {
      s.active = false;
      s.mesh.isVisible = false;
    }
  }

  public dispose(): void {
    for (const p of this.puffs) p.mesh.dispose();
    for (const s of this.skids) s.mesh.dispose();
    this.puffTex.dispose();
    this.puffMat.dispose();
    this.skidMat.dispose();
  }
}
