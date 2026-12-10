import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { securityGuardService } from '../services/SecurityGuardService';
import type { GameObject } from '../types/object';

let sharedContactTexture: THREE.CanvasTexture | null = null;
let sharedPanelBumpTexture: THREE.CanvasTexture | null = null;
let sharedGrassBladeTexture: THREE.CanvasTexture | null = null;
let sharedContactShadowGeo: THREE.PlaneGeometry | null = null;
let sharedSmokePuffGeo: THREE.IcosahedronGeometry | null = null;
let sharedSnowMat: THREE.MeshStandardMaterial | null = null;

function getGrassBladeGradientTexture(): THREE.CanvasTexture {
  if (sharedGrassBladeTexture) return sharedGrassBladeTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, '#5a8f65');
  grad.addColorStop(0.35, '#8fd18b');
  grad.addColorStop(0.78, '#c6f6b8');
  grad.addColorStop(1, '#ecfccb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  sharedGrassBladeTexture = new THREE.CanvasTexture(canvas);
  sharedGrassBladeTexture.colorSpace = THREE.SRGBColorSpace;
  sharedGrassBladeTexture.userData.__sharedResource = true;
  return sharedGrassBladeTexture;
}

function getSharedSnowMaterial(): THREE.MeshStandardMaterial {
  if (sharedSnowMat) return sharedSnowMat;
  sharedSnowMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
    metalness: 0.05,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.08,
  });
  sharedSnowMat.userData.__sharedResource = true;
  return sharedSnowMat;
}

function addSnowCap(
  parent: THREE.Object3D,
  width: number,
  depth: number,
  yPos: number,
  shape: 'box' | 'cone' | 'sphere' = 'box',
  height = 0.14
): THREE.Mesh {
  let geo: THREE.BufferGeometry;
  if (shape === 'cone') {
    geo = new THREE.ConeGeometry(width, height, 9);
  } else if (shape === 'sphere') {
    geo = new THREE.SphereGeometry(width, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  } else {
    geo = new THREE.BoxGeometry(width, height, depth);
  }
  const mesh = new THREE.Mesh(geo, getSharedSnowMaterial());
  mesh.position.y = yPos;
  mesh.visible = false;
  mesh.userData.isSnowCap = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedContactTexture) return sharedContactTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  sharedContactTexture = new THREE.CanvasTexture(canvas);
  sharedContactTexture.userData.__sharedResource = true;
  return sharedContactTexture;
}

function getProceduralPanelTexture(): THREE.CanvasTexture {
  if (sharedPanelBumpTexture) return sharedPanelBumpTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#555555';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.strokeStyle = '#a0a0a0';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 208, 208);
  ctx.beginPath();
  ctx.moveTo(12, 128);
  ctx.lineTo(244, 128);
  ctx.stroke();
  sharedPanelBumpTexture = new THREE.CanvasTexture(canvas);
  sharedPanelBumpTexture.userData.__sharedResource = true;
  return sharedPanelBumpTexture;
}

function getSharedContactShadowGeo(): THREE.PlaneGeometry {
  if (sharedContactShadowGeo) return sharedContactShadowGeo;
  sharedContactShadowGeo = new THREE.PlaneGeometry(2, 2);
  sharedContactShadowGeo.rotateX(-Math.PI / 2);
  sharedContactShadowGeo.userData.__sharedResource = true;
  return sharedContactShadowGeo;
}

function getSharedSmokePuffGeo(): THREE.IcosahedronGeometry {
  if (sharedSmokePuffGeo) return sharedSmokePuffGeo;
  sharedSmokePuffGeo = new THREE.IcosahedronGeometry(0.42, 1);
  sharedSmokePuffGeo.userData.__sharedResource = true;
  return sharedSmokePuffGeo;
}

function addContactShadow(group: THREE.Group, radius = 0.85) {
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const shadow = new THREE.Mesh(getSharedContactShadowGeo(), shadowMat);
  shadow.scale.set(radius, 1, radius);
  shadow.position.y = 0.015;
  shadow.name = 'contact_shadow';
  group.add(shadow);
}

function buildHeroRig(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const primaryColor = new THREE.Color(obj.material.color || '#3B82F6');
  const armorMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: Math.max(0.2, obj.material.roughness),
    metalness: Math.min(0.95, obj.material.metalness + 0.15),
    bumpMap: getProceduralPanelTexture(),
    bumpScale: 0.015,
  });
  const darkJointMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.25,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.emissive || '#06B6D4'),
    emissive: new THREE.Color(obj.material.emissive || '#06B6D4'),
    emissiveIntensity: Math.max(0.8, obj.material.emissiveIntensity * 2),
    roughness: 0.15,
    metalness: 0.85,
  });

  const torso = new THREE.Group();
  torso.name = 'bone_torso';
  torso.position.set(0, 0.95, 0);
  root.add(torso);

  const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.36), armorMat);
  chestMesh.position.set(0, 0.34, 0);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.34), darkJointMat);
  beltMesh.position.set(0, 0.02, 0);
  beltMesh.castShadow = true;
  torso.add(beltMesh);

  const packMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.2), darkJointMat);
  packMesh.position.set(0, 0.38, -0.26);
  packMesh.castShadow = true;
  torso.add(packMesh);

  const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16), visorMat);
  coreMesh.rotation.x = Math.PI / 2;
  coreMesh.position.set(0, 0.38, 0.19);
  coreMesh.userData.isDetail = true;
  torso.add(coreMesh);

  const head = new THREE.Group();
  head.name = 'bone_head';
  head.position.set(0, 0.72, 0);
  torso.add(head);

  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.42), armorMat);
  helmet.position.set(0, 0.22, 0);
  helmet.castShadow = true;
  head.add(helmet);
  addSnowCap(head, 0.42, 0.44, 0.43, 'box', 0.08);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), visorMat);
  visor.position.set(0, 0.23, 0.2);
  visor.userData.isDetail = true;
  head.add(visor);

  const leftArm = new THREE.Group();
  leftArm.name = 'bone_leftArm';
  leftArm.position.set(-0.42, 0.62, 0);
  torso.add(leftArm);

  const lPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.26), armorMat);
  lPauldron.position.set(0, -0.05, 0);
  lPauldron.castShadow = true;
  lPauldron.userData.isDetail = true;
  leftArm.add(lPauldron);

  const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.52, 12), darkJointMat);
  lForearm.position.set(0, -0.36, 0);
  lForearm.castShadow = true;
  leftArm.add(lForearm);

  const rightArm = new THREE.Group();
  rightArm.name = 'bone_rightArm';
  rightArm.position.set(0.42, 0.62, 0);
  torso.add(rightArm);

  const rPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.26), armorMat);
  rPauldron.position.set(0, -0.05, 0);
  rPauldron.castShadow = true;
  rightArm.add(rPauldron);

  const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.52, 12), darkJointMat);
  rForearm.position.set(0, -0.36, 0);
  rForearm.castShadow = true;
  rightArm.add(rForearm);

  const leftLeg = new THREE.Group();
  leftLeg.name = 'bone_leftLeg';
  leftLeg.position.set(-0.18, 0.9, 0);
  root.add(leftLeg);

  const lThigh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 0.22), darkJointMat);
  lThigh.position.set(0, -0.24, 0);
  lThigh.castShadow = true;
  leftLeg.add(lThigh);

  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.28), armorMat);
  lBoot.position.set(0, -0.68, 0.03);
  lBoot.castShadow = true;
  leftLeg.add(lBoot);

  const rightLeg = new THREE.Group();
  rightLeg.name = 'bone_rightLeg';
  rightLeg.position.set(0.18, 0.9, 0);
  root.add(rightLeg);

  const rThigh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 0.22), darkJointMat);
  rThigh.position.set(0, -0.24, 0);
  rThigh.castShadow = true;
  rightLeg.add(rThigh);

  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.28), armorMat);
  rBoot.position.set(0, -0.68, 0.03);
  rBoot.castShadow = true;
  rightLeg.add(rBoot);

  addContactShadow(root, 0.75);
  return root;
}

function buildCyberGuardRig(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#64748B'),
    roughness: 0.34,
    metalness: 0.78,
    bumpMap: getProceduralPanelTexture(),
    bumpScale: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.68,
    metalness: 0.35,
  });
  const opticMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    metalness: 0.9,
  });

  const torso = new THREE.Group();
  torso.name = 'bone_torso';
  torso.position.set(0, 0.95, 0);
  root.add(torso);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.76, 0.56), hullMat);
  chassis.position.set(0, 0.38, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  torso.add(chassis);

  const shoulderBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 0.46), trimMat);
  shoulderBar.position.set(0, 0.68, 0);
  shoulderBar.castShadow = true;
  torso.add(shoulderBar);
  addSnowCap(torso, 1.08, 0.48, 0.79, 'box', 0.07);

  const sensorCore = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), opticMat);
  sensorCore.position.set(0, 0.42, 0.28);
  sensorCore.userData.isDetail = true;
  torso.add(sensorCore);

  const head = new THREE.Group();
  head.name = 'bone_head';
  head.position.set(0, 0.8, 0);
  torso.add(head);

  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.34, 16), hullMat);
  dome.position.set(0, 0.17, 0);
  dome.castShadow = true;
  head.add(dome);

  const cyclopsEye = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16), opticMat);
  cyclopsEye.rotation.x = Math.PI / 2;
  cyclopsEye.position.set(0, 0.19, 0.22);
  cyclopsEye.userData.isDetail = true;
  head.add(cyclopsEye);

  const leftArm = new THREE.Group();
  leftArm.name = 'bone_leftArm';
  leftArm.position.set(-0.58, 0.62, 0);
  torso.add(leftArm);

  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.24), trimMat);
  lArmMesh.position.set(0, -0.3, 0);
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.name = 'bone_rightArm';
  rightArm.position.set(0.58, 0.62, 0);
  torso.add(rightArm);

  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.64, 0.24), hullMat);
  rArmMesh.position.set(0, -0.28, 0);
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  const blaster = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.48, 12), trimMat);
  blaster.rotation.x = Math.PI / 2;
  blaster.position.set(0, -0.52, 0.22);
  rightArm.add(blaster);

  const leftLeg = new THREE.Group();
  leftLeg.name = 'bone_leftLeg';
  leftLeg.position.set(-0.24, 0.9, 0);
  root.add(leftLeg);

  const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.88, 0.34), trimMat);
  lLegMesh.position.set(0, -0.45, 0);
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.name = 'bone_rightLeg';
  rightLeg.position.set(0.24, 0.9, 0);
  root.add(rightLeg);

  const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.88, 0.34), trimMat);
  rLegMesh.position.set(0, -0.45, 0);
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);

  addContactShadow(root, 0.95);
  return root;
}

function buildCompositeCrate(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const useFlat = (obj.material.smoothingAngle ?? 30) < 20;
  const baseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#94A3B8'),
    roughness: obj.material.roughness,
    metalness: obj.material.metalness,
    opacity: obj.material.opacity,
    transparent: obj.material.opacity < 1,
    flatShading: useFlat,
    bumpMap: getProceduralPanelTexture(),
    bumpScale: 0.025,
  });
  const texUrl = obj.material.textureUrl || obj.spriteUrl;
  if (texUrl && securityGuardService.validateImageSource(texUrl).allowed) {
    new THREE.TextureLoader().load(texUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      baseMat.map = tex;
      baseMat.needsUpdate = true;
    });
  }
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: Math.min(0.9, obj.material.roughness + 0.3),
    metalness: 0.75,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), baseMat);
  body.position.y = 0.55;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 1.18), trimMat);
  cap.position.y = 1.06;
  cap.castShadow = true;
  root.add(cap);

  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 1.18), trimMat);
  basePlinth.position.y = 0.07;
  basePlinth.castShadow = true;
  root.add(basePlinth);

  addSnowCap(root, 1.2, 1.2, 1.16, 'box', 0.1);
  addContactShadow(root, 0.85);
  return root;
}

function buildCargoBox3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const plankMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#F59E0B'),
    roughness: Math.max(0.4, obj.material.roughness ?? 0.65),
    metalness: Math.min(0.6, obj.material.metalness ?? 0.2),
    bumpMap: getProceduralPanelTexture(),
    bumpScale: 0.03,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.78,
    metalness: 0.25,
  });

  const core = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.24, 1.24), plankMat);
  core.position.y = 0.62;
  core.castShadow = true;
  core.receiveShadow = true;
  root.add(core);

  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 1.32), frameMat);
  topFrame.position.y = 1.2;
  topFrame.castShadow = true;
  root.add(topFrame);

  const botFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 1.32), frameMat);
  botFrame.position.y = 0.06;
  botFrame.castShadow = true;
  root.add(botFrame);

  const crossStrapA = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.14), frameMat);
  crossStrapA.position.set(0, 0.62, 0.6);
  crossStrapA.rotation.z = Math.PI / 4;
  root.add(crossStrapA);

  const crossStrapB = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.14), frameMat);
  crossStrapB.position.set(0, 0.62, -0.6);
  crossStrapB.rotation.z = -Math.PI / 4;
  root.add(crossStrapB);

  addSnowCap(root, 1.34, 1.34, 1.29, 'box', 0.1);
  addContactShadow(root, 0.95);
  return root;
}

function buildRoadSegment3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#334155'),
    roughness: 0.88,
    metalness: 0.1,
    bumpMap: getProceduralPanelTexture(),
    bumpScale: 0.015,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.75,
    metalness: 0.15,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 6.0), asphaltMat);
  deck.position.y = 0.07;
  deck.receiveShadow = true;
  deck.castShadow = true;
  root.add(deck);

  const leftCurb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 6.0), curbMat);
  leftCurb.position.set(-1.92, 0.11, 0);
  leftCurb.receiveShadow = true;
  leftCurb.castShadow = true;
  root.add(leftCurb);

  const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 6.0), curbMat);
  rightCurb.position.set(1.92, 0.11, 0);
  rightCurb.receiveShadow = true;
  rightCurb.castShadow = true;
  root.add(rightCurb);

  for (let z = -2.2; z <= 2.2; z += 1.45) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.72), stripeMat);
    dash.position.set(0, 0.15, z);
    root.add(dash);
  }

  addSnowCap(root, 3.8, 5.9, 0.16, 'box', 0.05);
  return root;
}

function buildJumpPad3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.85,
  });
  const glowColor = new THREE.Color(obj.material.emissive || obj.material.color || '#10B981');
  const padMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.7,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.12, 0.16, 20), baseMat);
  plinth.position.y = 0.08;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.18, 16), baseMat);
  coil.position.y = 0.22;
  root.add(coil);

  const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.1, 20), padMat);
  topDisc.position.y = 0.34;
  topDisc.castShadow = true;
  root.add(topDisc);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 10, 24), baseMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.39;
  root.add(ring);

  addContactShadow(root, 1.15);
  return root;
}

function buildLeafBush3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const rootsHex = obj.natureConfig?.rootsColor || '#3E2714';
  const trunkHex = obj.natureConfig?.trunkColor || '#5C3A21';
  const leavesHex =
    obj.natureConfig?.leavesColor ||
    obj.natureConfig?.tintColor ||
    obj.material.color ||
    '#22C55E';

  const rootsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(rootsHex),
    roughness: 0.9,
    metalness: 0.04,
  });
  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(trunkHex),
    roughness: 0.85,
    metalness: 0.05,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(leavesHex),
    roughness: 0.72,
    metalness: 0.05,
  });

  const rootMound = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 0.18, 10), rootsMat);
  rootMound.position.y = 0.09;
  rootMound.castShadow = true;
  root.add(rootMound);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.55, 8), stemMat);
  stem.position.y = 0.32;
  stem.castShadow = true;
  root.add(stem);

  const crown = new THREE.Group();
  crown.userData.isWindCrown = true;
  crown.position.y = 0.55;

  const puffOffsets: Array<[number, number, number, number]> = [
    [0, 0.25, 0, 0.58],
    [-0.38, 0.12, 0.22, 0.44],
    [0.4, 0.14, -0.18, 0.46],
    [0.15, 0.1, 0.38, 0.42],
    [-0.22, 0.15, -0.35, 0.43],
  ];
  for (const [px, py, pz, r] of puffOffsets) {
    const lobe = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    lobe.position.set(px, py, pz);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    crown.add(lobe);
  }
  addSnowCap(crown, 0.62, 0.62, 0.65, 'sphere', 0.22);
  root.add(crown);

  addContactShadow(root, 0.95);
  return root;
}

function buildHouse3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#F59E0B'),
    roughness: 0.76,
    metalness: 0.08,
    bumpMap: getProceduralPanelTexture(),
    bumpScale: 0.02,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.68,
    metalness: 0.15,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.85,
    metalness: 0.1,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.75,
    metalness: 0.1,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.8,
  });

  // Foundation plinth
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 2.8), stoneMat);
  foundation.position.y = 0.12;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  root.add(foundation);

  // Main House Walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.85, 2.5), wallMat);
  walls.position.y = 1.16;
  walls.castShadow = true;
  walls.receiveShadow = true;
  root.add(walls);

  // Pitched Roof (4-sided pyramid cone rotated 45 deg)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.25, 4), roofMat);
  roof.position.y = 2.7;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  roof.receiveShadow = true;
  root.add(roof);

  // Roof Snow Layer (scales up in winter)
  const roofSnow = addSnowCap(root, 2.58, 2.58, 2.76, 'cone', 1.22);
  roofSnow.rotation.y = Math.PI / 4;

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.42), stoneMat);
  chimney.position.set(0.85, 2.82, -0.45);
  chimney.castShadow = true;
  root.add(chimney);

  // Front Door + Porch Step
  const porch = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.55), stoneMat);
  porch.position.set(0, 0.08, 1.48);
  root.add(porch);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.18, 0.08), doorMat);
  door.position.set(0, 0.82, 1.26);
  root.add(door);

  // Glowing Front & Side Windows
  const winLeft = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.08), windowMat);
  winLeft.position.set(-0.92, 1.25, 1.26);
  root.add(winLeft);

  const winRight = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.08), windowMat);
  winRight.position.set(0.92, 1.25, 1.26);
  root.add(winRight);

  const winSideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.72), windowMat);
  winSideL.position.set(-1.56, 1.25, 0);
  root.add(winSideL);

  const winSideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.72), windowMat);
  winSideR.position.set(1.56, 1.25, 0);
  root.add(winSideR);

  addContactShadow(root, 2.1);
  return root;
}

function buildCar3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#EF4444'),
    roughness: 0.22,
    metalness: 0.78,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.92,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.88,
    metalness: 0.15,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.9,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 1.8,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.5,
  });

  // Lower Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.46, 3.3), bodyMat);
  chassis.position.y = 0.45;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  root.add(chassis);

  // Front Hood Slope
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.18, 0.95), bodyMat);
  hood.position.set(0, 0.64, 1.05);
  hood.rotation.x = 0.12;
  hood.castShadow = true;
  root.add(hood);

  // Glass Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.46, 1.55), cabinMat);
  cabin.position.set(0, 0.86, -0.12);
  cabin.castShadow = true;
  root.add(cabin);
  addSnowCap(root, 1.32, 1.5, 1.12, 'box', 0.08);

  // Rear Spoiler
  const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 0.28), bodyMat);
  spoilerWing.position.set(0, 0.84, -1.48);
  spoilerWing.castShadow = true;
  root.add(spoilerWing);

  // 4 Wheels with Alloy Rims
  const wheelCoords: Array<[number, number]> = [
    [-0.78, 1.02],
    [0.78, 1.02],
    [-0.78, -1.04],
    [0.78, -1.04],
  ];
  for (const [wx, wz] of wheelCoords) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.32, wz);
    tire.castShadow = true;
    root.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.32, wz);
    root.add(rim);
  }

  // Headlights & Taillights
  const hlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headlightMat);
  hlLeft.position.set(-0.5, 0.5, 1.65);
  root.add(hlLeft);

  const hlRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headlightMat);
  hlRight.position.set(0.5, 0.5, 1.65);
  root.add(hlRight);

  const tlBar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 0.08), taillightMat);
  tlBar.position.set(0, 0.52, -1.65);
  root.add(tlBar);

  addContactShadow(root, 1.65);
  return root;
}

function buildBike3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const fairingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#06B6D4'),
    roughness: 0.22,
    metalness: 0.78,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.8,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.88,
    metalness: 0.15,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 1.8,
  });

  // Front & Rear Tires
  const frontTire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 12, 24), tireMat);
  frontTire.rotation.y = Math.PI / 2;
  frontTire.position.set(0, 0.38, 0.78);
  frontTire.castShadow = true;
  root.add(frontTire);

  const rearTire = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.12, 12, 24), tireMat);
  rearTire.rotation.y = Math.PI / 2;
  rearTire.position.set(0, 0.39, -0.76);
  rearTire.castShadow = true;
  root.add(rearTire);

  // Main Engine & Tank Fairing
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.76), frameMat);
  engineBlock.position.set(0, 0.55, -0.05);
  engineBlock.castShadow = true;
  root.add(engineBlock);

  const fuelTank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.68), fairingMat);
  fuelTank.position.set(0, 0.86, 0.12);
  fuelTank.rotation.x = -0.18;
  fuelTank.castShadow = true;
  root.add(fuelTank);

  // Rider Seat & Tail
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.56), frameMat);
  seat.position.set(0, 0.84, -0.45);
  seat.rotation.x = 0.14;
  root.add(seat);

  // Front Forks & Handlebars
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.78, 10), frameMat);
  fork.position.set(0, 0.68, 0.62);
  fork.rotation.x = -0.35;
  root.add(fork);

  const handlebars = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 10), frameMat);
  handlebars.rotation.z = Math.PI / 2;
  handlebars.position.set(0, 1.02, 0.48);
  root.add(handlebars);

  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), headlightMat);
  headlight.position.set(0, 0.88, 0.74);
  root.add(headlight);

  addSnowCap(root, 0.36, 0.8, 1.04, 'box', 0.06);
  addContactShadow(root, 1.05);
  return root;
}

function buildCompositeSphere(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const segs = Math.max(8, Math.min(48, obj.material.segments || 24));
  const useFlat = (obj.material.smoothingAngle ?? 30) < 20;
  const coreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#38BDF8'),
    roughness: obj.material.roughness,
    metalness: obj.material.metalness,
    emissive: new THREE.Color(obj.material.emissive || '#0EA5E9'),
    emissiveIntensity: obj.material.emissiveIntensity,
    flatShading: useFlat,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
    metalness: 0.9,
  });

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.55, segs, segs), coreMat);
  sphere.position.y = 0.65;
  sphere.castShadow = true;
  root.add(sphere);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.055, 12, 32), ringMat);
  ring.rotation.x = Math.PI / 2.6;
  ring.position.y = 0.65;
  ring.castShadow = true;
  ring.userData.isDetail = true;
  root.add(ring);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 0.16, 16), ringMat);
  ped.position.y = 0.08;
  root.add(ped);

  addSnowCap(root, 0.52, 0.52, 0.95, 'sphere', 0.18);
  addContactShadow(root, 0.78);
  return root;
}

function buildEnvironmentPylon(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#475569'),
    roughness: 0.5,
    metalness: 0.65,
    bumpMap: getProceduralPanelTexture(),
    bumpScale: 0.02,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.emissive || '#6366F1'),
    emissive: new THREE.Color(obj.material.emissive || '#6366F1'),
    emissiveIntensity: Math.max(0.8, obj.material.emissiveIntensity * 2),
    roughness: 0.2,
    metalness: 0.5,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 0.3, 6), stoneMat);
  base.position.y = 0.15;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.62, 2.2, 6), stoneMat);
  spire.position.y = 1.4;
  spire.castShadow = true;
  root.add(spire);

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat);
  beacon.position.y = 2.85;
  beacon.userData.isDetail = true;
  root.add(beacon);

  addContactShadow(root, 1.15);
  return root;
}

function buildCameraGizmoMesh(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color || '#6366F1'),
    roughness: 0.35,
    metalness: 0.65,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.6,
    roughness: 0.15,
    metalness: 0.9,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.72), bodyMat);
  root.add(body);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.32, 16), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = -0.45;
  root.add(lens);

  return root;
}

function buildTextBannerMesh(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = obj.material.color || '#3B82F6';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(obj.textContent || obj.name || 'TEXT', 256, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.4,
    metalness: 0.2,
  });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.12), mat);
  sign.position.y = 0.7;
  sign.castShadow = true;
  root.add(sign);
  return root;
}

function buildMirrorFrame(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
    metalness: 0.85,
  });
  const mirrorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.mirrorConfig?.tint || '#CBD5E1'),
    roughness: Math.max(0.02, 1 - (obj.mirrorConfig?.reflectivity ?? 0.9)),
    metalness: 0.98,
    envMapIntensity: 1.6,
  });

  const backing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.14), frameMat);
  backing.position.y = 1.15;
  backing.castShadow = true;
  backing.receiveShadow = true;
  root.add(backing);

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 1.96), mirrorMat);
  glass.position.set(0, 1.15, 0.08);
  glass.name = 'mirror_surface';
  glass.userData.isMirrorSurface = true;
  root.add(glass);

  addContactShadow(root, 1.45);
  return root;
}

function buildSmokeEmitterBox(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const boxGeo = new THREE.BoxGeometry(2, 2, 2);
  const edges = new THREE.EdgesGeometry(boxGeo);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.65,
  });
  const wire = new THREE.LineSegments(edges, lineMat);
  wire.position.y = 1;
  wire.userData.isGizmo = true;
  root.add(wire);

  const hitGeo = new THREE.BoxGeometry(1.95, 1.95, 1.95);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitBox = new THREE.Mesh(hitGeo, hitMat);
  hitBox.position.y = 1;
  hitBox.userData.isGizmo = true;
  root.add(hitBox);

  const cloud = new THREE.Group();
  cloud.name = 'smoke_cloud';
  cloud.userData.isSmokeCloud = true;
  const vol = Math.max(0.25, obj.scale.x * obj.scale.y * obj.scale.z);
  const density = Math.max(0.3, obj.smokeConfig?.density ?? 1.2);
  const puffCount = Math.min(28, Math.max(8, Math.round(10 * density + Math.min(10, vol * 2))));
  const gasColor = new THREE.Color(obj.smokeConfig?.color || '#CBD5E1');
  const puffGeo = getSharedSmokePuffGeo();

  for (let i = 0; i < puffCount; i++) {
    const puffMat = new THREE.MeshStandardMaterial({
      color: gasColor,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: Math.min(0.75, 0.22 + density * 0.16),
      depthWrite: false,
    });
    const puff = new THREE.Mesh(puffGeo, puffMat);
    const seed = i / puffCount;
    puff.position.set(
      Math.cos(i * 2.3) * 0.65,
      0.2 + seed * 1.7,
      Math.sin(i * 1.9) * 0.65
    );
    puff.userData.phase = seed;
    puff.userData.radialX = Math.cos(i * 2.3) * 0.55;
    puff.userData.radialZ = Math.sin(i * 1.9) * 0.55;
    cloud.add(puff);
  }
  root.add(cloud);
  return root;
}

function buildTree3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const rootsHex = obj.natureConfig?.rootsColor || '#3E2714';
  const trunkHex = obj.natureConfig?.trunkColor || '#5C3A21';
  const leavesHex =
    obj.natureConfig?.leavesColor ||
    obj.natureConfig?.tintColor ||
    obj.material.color ||
    '#16A34A';

  const rootsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(rootsHex),
    roughness: 0.92,
    metalness: 0.04,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(trunkHex),
    roughness: 0.88,
    metalness: 0.05,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(leavesHex),
    roughness: 0.72,
    metalness: 0.05,
  });

  // 1) Roots / Base (जड़) - flared buttresses at the base of the tree
  const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 0.34, 8), rootsMat);
  rootBase.position.y = 0.17;
  rootBase.castShadow = true;
  rootBase.receiveShadow = true;
  root.add(rootBase);

  for (let r = 0; r < 4; r++) {
    const angle = (r * Math.PI) / 2 + 0.35;
    const spur = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.52), rootsMat);
    spur.position.set(Math.cos(angle) * 0.34, 0.08, Math.sin(angle) * 0.34);
    spur.rotation.y = -angle;
    spur.castShadow = true;
    root.add(spur);
  }

  // 2) Trunk (तना) - main bark cylinder & side branch limbs
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.3, 1.85, 10), trunkMat);
  trunk.position.y = 1.02;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  root.add(trunk);

  const limbLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.72, 8), trunkMat);
  limbLeft.position.set(-0.28, 1.48, 0.1);
  limbLeft.rotation.z = 0.65;
  limbLeft.castShadow = true;
  root.add(limbLeft);

  const limbRight = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.68, 8), trunkMat);
  limbRight.position.set(0.26, 1.62, -0.12);
  limbRight.rotation.z = -0.62;
  limbRight.castShadow = true;
  root.add(limbRight);

  // 3) Leaves / Foliage Canopy (पत्ता) + Seasonal Snow Caps
  const crownGroup = new THREE.Group();
  crownGroup.position.y = 1.78;
  crownGroup.userData.isWindCrown = true;
  crownGroup.userData.isTreeFoliage = true;

  const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.38, 10), leafMat);
  tier1.position.y = 0.45;
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  crownGroup.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.94, 1.18, 10), leafMat);
  tier2.position.y = 1.16;
  tier2.castShadow = true;
  crownGroup.add(tier2);

  const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.92, 10), leafMat);
  tier3.position.y = 1.8;
  tier3.castShadow = true;
  crownGroup.add(tier3);

  // Winter Snow Caps on tree crown
  addSnowCap(crownGroup, 0.96, 0.96, 1.24, 'cone', 0.95);
  addSnowCap(crownGroup, 0.66, 0.66, 1.86, 'cone', 0.82);

  root.add(crownGroup);
  addContactShadow(root, 1.25);
  return root;
}

function buildGrassPatch3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const count = Math.max(24, Math.min(180, Math.round((obj.natureConfig?.density ?? 48) * 1.35)));
  const baseColor = new THREE.Color(
    obj.natureConfig?.leavesColor ||
      obj.natureConfig?.tintColor ||
      obj.material.color ||
      '#22C55E'
  );
  const soilColor = new THREE.Color(obj.natureConfig?.rootsColor || '#273824');

  // Organic moss/soil ground mound so grass sits naturally grounded on terrain
  const moundMat = new THREE.MeshStandardMaterial({
    color: soilColor,
    roughness: 0.92,
    metalness: 0.04,
  });
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.045, 24), moundMat);
  mound.position.y = 0.022;
  mound.receiveShadow = true;
  root.add(mound);

  // Smooth tapered 7-segment grass blade geometry with root-to-tip gradient shading
  const bladeGeo = new THREE.ConeGeometry(0.052, 0.62, 7, 2);
  bladeGeo.translate(0, 0.31, 0);
  const posAttr = bladeGeo.attributes.position;
  for (let v = 0; v < posAttr.count; v++) {
    const vy = posAttr.getY(v);
    // Gentle organic tip bend
    const bend = Math.pow(Math.max(0, vy / 0.62), 1.8) * 0.085;
    posAttr.setX(v, posAttr.getX(v) + bend);
  }
  posAttr.needsUpdate = true;
  bladeGeo.computeVertexNormals();

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: getGrassBladeGradientTexture(),
    roughness: 0.68,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const instanced = new THREE.InstancedMesh(bladeGeo, grassMat, count);
  instanced.castShadow = true;
  instanced.receiveShadow = true;
  instanced.userData.isWindGrass = true;

  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const angle = i * 2.3999632;
    const radius = Math.sqrt(i / count) * 1.44;
    const px = Math.cos(angle) * radius;
    const pz = Math.sin(angle) * radius;
    dummy.position.set(px, 0.02, pz);
    dummy.rotation.set(
      ((i % 5) - 2) * 0.065,
      angle + (i % 3) * 0.45,
      ((i % 3) - 1) * 0.065
    );
    const widthScale = 0.82 + ((i * 19) % 8) * 0.05;
    const heightScale = 0.72 + ((i * 37) % 11) * 0.065;
    dummy.scale.set(widthScale, heightScale, widthScale);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);

    tempColor
      .copy(baseColor)
      .offsetHSL(((i % 7) - 3) * 0.012, 0.04, ((i % 5) - 2) * 0.028);
    instanced.setColorAt(i, tempColor);
  }
  instanced.instanceMatrix.needsUpdate = true;
  if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  instanced.computeBoundingSphere();
  root.add(instanced);

  addSnowCap(root, 1.48, 1.48, 0.08, 'sphere', 0.14);
  addContactShadow(root, 1.58);
  return root;
}

function buildCapsule3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  const baseColor = new THREE.Color(obj.material.color || '#38BDF8');
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: Math.max(0.18, obj.material.roughness ?? 0.35),
    metalness: Math.min(0.9, obj.material.metalness ?? 0.25),
    emissive: new THREE.Color(obj.material.emissive || '#000000'),
    emissiveIntensity: obj.material.emissiveIntensity ?? 0,
    opacity: obj.material.opacity ?? 1,
    transparent: (obj.material.opacity ?? 1) < 0.99,
  });

  // True rounded oval/pill CapsuleGeometry (radius 0.48, cylinder length 0.96 -> total height 1.92)
  const capsuleGeo = new THREE.CapsuleGeometry(0.48, 0.96, 16, 32);
  const capsuleMesh = new THREE.Mesh(capsuleGeo, mat);
  capsuleMesh.position.y = 0.96;
  capsuleMesh.castShadow = true;
  capsuleMesh.receiveShadow = true;
  root.add(capsuleMesh);

  addSnowCap(root, 0.46, 0.46, 1.88, 'sphere', 0.14);
  addContactShadow(root, 0.72);
  return root;
}

function buildInvisibleBlock3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  root.userData.isInvisibleBlock = true;

  const boxGeo = new THREE.BoxGeometry(2, 2, 2);
  const ghostMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(obj.material.color || '#22D3EE'),
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const ghostMesh = new THREE.Mesh(boxGeo, ghostMat);
  ghostMesh.position.y = 1.0;
  ghostMesh.userData.isGizmo = true;
  ghostMesh.userData.isInvisibleBlock = true;
  root.add(ghostMesh);

  const edgeGeo = new THREE.EdgesGeometry(boxGeo);
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.85,
  });
  const wireframe = new THREE.LineSegments(edgeGeo, edgeMat);
  wireframe.position.y = 1.0;
  wireframe.userData.isGizmo = true;
  wireframe.userData.isInvisibleBlock = true;
  root.add(wireframe);

  return root;
}

function buildCloud3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  root.userData.isAnimatedCloud = true;

  const cloudColor = new THREE.Color(obj.material.color || '#F8FAFC');
  const cloudMat = new THREE.MeshStandardMaterial({
    color: cloudColor,
    roughness: 0.92,
    metalness: 0.02,
    emissive: cloudColor,
    emissiveIntensity: 0.12,
    transparent: true,
    opacity: Math.min(0.96, obj.material.opacity ?? 0.92),
  });

  const puffs: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }> = [
    { x: 0, y: 0.45, z: 0, rx: 1.35, ry: 0.85, rz: 1.05 },
    { x: -0.95, y: 0.32, z: 0.12, rx: 0.95, ry: 0.68, rz: 0.85 },
    { x: 0.98, y: 0.34, z: -0.08, rx: 1.02, ry: 0.72, rz: 0.88 },
    { x: -0.45, y: 0.62, z: -0.25, rx: 0.88, ry: 0.74, rz: 0.82 },
    { x: 0.48, y: 0.58, z: 0.24, rx: 0.92, ry: 0.7, rz: 0.84 },
    { x: -1.55, y: 0.22, z: 0, rx: 0.68, ry: 0.52, rz: 0.64 },
    { x: 1.6, y: 0.24, z: 0.06, rx: 0.72, ry: 0.54, rz: 0.66 },
  ];

  const puffGeo = new THREE.SphereGeometry(1, 18, 14);
  puffs.forEach((p, idx) => {
    const mesh = new THREE.Mesh(puffGeo, cloudMat);
    mesh.position.set(p.x, p.y, p.z);
    mesh.scale.set(p.rx, p.ry, p.rz);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.userData.isCloudPuff = true;
    mesh.userData.puffIndex = idx;
    mesh.userData.baseY = p.y;
    mesh.userData.baseScaleY = p.ry;
    root.add(mesh);
  });

  return root;
}

function buildFireAsteroid3D(obj: GameObject): THREE.Group {
  const root = new THREE.Group();
  root.userData.isFireAsteroid = true;

  // 1. Cratered Volcanic Rock Core with glowing molten magma emission
  const coreGeo = new THREE.DodecahedronGeometry(0.92, 1);
  const posAttr = coreGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const jitter = 0.86 + 0.24 * Math.sin(vx * 4.1 + vy * 3.7 + vz * 5.3);
    posAttr.setXYZ(i, vx * jitter, vy * jitter, vz * jitter);
  }
  coreGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#27120B'),
    roughness: 0.78,
    metalness: 0.18,
    emissive: new THREE.Color(obj.material.color || '#FF4500'),
    emissiveIntensity: 1.65,
  });
  const rockCore = new THREE.Mesh(coreGeo, rockMat);
  rockCore.position.y = 0.95;
  rockCore.castShadow = true;
  rockCore.receiveShadow = true;
  rockCore.name = 'asteroid_core';
  root.add(rockCore);

  // 2. Molten Lava Vein Cage (bright yellow-orange magma fissures)
  const lavaVeinMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    wireframe: true,
    transparent: true,
    opacity: 0.85,
  });
  const lavaVeins = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), lavaVeinMat);
  lavaVeins.position.y = 0.95;
  lavaVeins.name = 'asteroid_veins';
  root.add(lavaVeins);

  // 3. Outer Heat / Plasma Flame Corona
  const coronaMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const corona = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 2), coronaMat);
  corona.position.y = 0.95;
  corona.name = 'asteroid_corona';
  root.add(corona);

  // 4. Trailing / Orbiting Flame & Ember Puffs
  const flameGroup = new THREE.Group();
  flameGroup.name = 'asteroid_flames';
  flameGroup.position.y = 0.95;
  for (let i = 0; i < 8; i++) {
    const fMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xff5500 : 0xfacc15,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(getSharedSmokePuffGeo(), fMat);
    const angle = (i / 8) * Math.PI * 2;
    puff.position.set(Math.cos(angle) * 0.65, 0.35 + (i % 3) * 0.35, Math.sin(angle) * 0.65);
    puff.scale.setScalar(0.55);
    puff.userData.isAsteroidFlame = true;
    puff.userData.flameIndex = i;
    flameGroup.add(puff);
  }
  root.add(flameGroup);

  // 5. Impact Blast Ring (expands dramatically when asteroid hits ground/blocks)
  const blastGeo = new THREE.RingGeometry(0.3, 1.25, 28);
  blastGeo.rotateX(-Math.PI / 2);
  const blastMat = new THREE.MeshBasicMaterial({
    color: 0xff6b00,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const blastRing = new THREE.Mesh(blastGeo, blastMat);
  blastRing.position.y = 0.06;
  blastRing.visible = false;
  blastRing.name = 'asteroid_blast_ring';
  root.add(blastRing);

  return root;
}

/**
 * Safely applies a user-selected texture (if present on `obj.material.textureUrl` or `obj.spriteUrl`)
 * to procedural 3D meshes while preserving original UV coordinates and SRGB color space.
 */
function applyPreservedTextureIfPresent(group: THREE.Group, obj: GameObject): void {
  try {
    if (obj.type === 'media_3d' || obj.type === 'text_3d') return;
    const texUrl = obj.material?.textureUrl || obj.spriteUrl;
    if (!texUrl || !texUrl.trim()) return;
    if (!securityGuardService.validateImageSource(texUrl).allowed) return;

    const loader = new THREE.TextureLoader();
    loader.load(
      texUrl,
      (tex) => {
        try {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.needsUpdate = true;
          group.traverse((child) => {
            if (
              child instanceof THREE.Mesh &&
              child.name !== 'contact_shadow' &&
              !child.userData?.isSnowCap &&
              !child.userData?.isGizmo &&
              child.material instanceof THREE.MeshStandardMaterial
            ) {
              child.material.map = tex;
              child.material.needsUpdate = true;
            }
          });
        } catch {
          // Keep existing material intact on error
        }
      },
      undefined,
      () => {
        // Keep existing procedural material intact if texture fails to load
      }
    );
  } catch {
    // Safe texture guard
  }
}

/**
 * Safely loads an imported 3D model (`.glb`, `.gltf`, `.obj`) from `obj.natureConfig?.customModelDataUrl`
 * into `group`, preserving original mesh geometry, UV mapping (`geometry.attributes.uv`),
 * vertex colors, material colors, and embedded textures (`SRGBColorSpace`).
 * Wrapped in try/catch so corrupted or invalid files never crash the 3D viewport.
 */
function attachSafeImported3DModelIfPresent(group: THREE.Group, obj: GameObject): void {
  try {
    const modelDataUrl = obj.natureConfig?.customModelDataUrl;
    if (!modelDataUrl || typeof modelDataUrl !== 'string' || !modelDataUrl.trim()) {
      return;
    }

    const fileName = (obj.natureConfig?.customModelFileName || '').toLowerCase();
    const format =
      obj.natureConfig?.customModelFormat ||
      (fileName.endsWith('.obj')
        ? 'obj'
        : fileName.endsWith('.gltf')
        ? 'gltf'
        : 'glb');

    const finalizeImportedScene = (loadedRoot: THREE.Object3D) => {
      try {
        let hasValidMesh = false;
        loadedRoot.traverse((child) => {
          if (child instanceof THREE.Mesh && child.geometry) {
            hasValidMesh = true;
            child.castShadow = true;
            child.receiveShadow = true;
            if (!child.geometry.attributes.normal) {
              child.geometry.computeVertexNormals();
            }
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              if (!m) continue;
              const std = m as THREE.MeshStandardMaterial;
              if (std.map) {
                std.map.colorSpace = THREE.SRGBColorSpace;
                std.map.needsUpdate = true;
              }
              if (std.emissiveMap) {
                std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
                std.emissiveMap.needsUpdate = true;
              }
              if (child.geometry.attributes.color) {
                std.vertexColors = true;
              }
              std.needsUpdate = true;
            }
          }
        });

        if (!hasValidMesh) return;

        // Normalize extreme bounding boxes uniformly without distorting aspect ratio or UVs
        const bbox = new THREE.Box3().setFromObject(loadedRoot);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        bbox.getSize(size);
        bbox.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0 && (maxDim < 0.15 || maxDim > 18)) {
          const uniformScale = 2.2 / maxDim;
          loadedRoot.scale.multiplyScalar(uniformScale);
          bbox.setFromObject(loadedRoot);
          bbox.getCenter(center);
        }
        // Center X/Z and rest bottom neatly at Y = 0
        loadedRoot.position.x -= center.x;
        loadedRoot.position.z -= center.z;
        loadedRoot.position.y -= bbox.min.y;

        // Replace procedural fallback children while keeping contact_shadow
        const toRemove: THREE.Object3D[] = [];
        for (const ch of group.children) {
          if (ch.name !== 'contact_shadow') {
            toRemove.push(ch);
          }
        }
        for (const ch of toRemove) {
          group.remove(ch);
        }
        group.add(loadedRoot);

        // Apply optional custom override texture ONLY if explicitly set by user on material.textureUrl
        if (obj.material?.textureUrl) {
          applyPreservedTextureIfPresent(group, obj);
        }
      } catch {
        // Keep fallback procedural mesh if normalization fails
      }
    };

    if (format === 'obj') {
      const objLoader = new OBJLoader();
      objLoader.load(
        modelDataUrl,
        (loadedObj) => {
          loadedObj.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.material = new THREE.MeshStandardMaterial({
                color: new THREE.Color(obj.material?.color || '#CBD5E1'),
                roughness: obj.material?.roughness ?? 0.45,
                metalness: obj.material?.metalness ?? 0.2,
              });
            }
          });
          finalizeImportedScene(loadedObj);
        },
        undefined,
        () => {
          // Safe fallback: keep procedural model if OBJ fails to parse
        }
      );
    } else {
      const gltfLoader = new GLTFLoader();
      gltfLoader.load(
        modelDataUrl,
        (gltf) => {
          if (gltf && gltf.scene) {
            finalizeImportedScene(gltf.scene);
          }
        },
        undefined,
        () => {
          // Safe fallback: keep procedural model if GLB/GLTF fails to parse
        }
      );
    }
  } catch {
    // Safe fallback on any loader error
  }
}

export function buildProceduralObject3D(obj: GameObject): THREE.Group {
  let group: THREE.Group;

  switch (obj.type) {
    case 'character_3d':
      group = buildHeroRig(obj);
      break;
    case 'enemy_3d':
      group = buildCyberGuardRig(obj);
      break;
    case 'box_3d':
      group = buildCargoBox3D(obj);
      break;
    case 'road_3d':
      group = buildRoadSegment3D(obj);
      break;
    case 'jump_pad_3d':
      group = buildJumpPad3D(obj);
      break;
    case 'leaf_3d':
      group = buildLeafBush3D(obj);
      break;
    case 'house_3d':
      group = buildHouse3D(obj);
      break;
    case 'car_3d':
      group = buildCar3D(obj);
      break;
    case 'bike_3d':
      group = buildBike3D(obj);
      break;
    case 'sphere':
      group = buildCompositeSphere(obj);
      break;
    case 'plane': {
      group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.material.color || '#475569'),
        roughness: obj.material.roughness,
        metalness: obj.material.metalness,
        bumpMap: getProceduralPanelTexture(),
        bumpScale: 0.03,
        side: THREE.DoubleSide,
      });
      const plane = new THREE.Mesh(new THREE.BoxGeometry(4, 0.14, 4), mat);
      plane.position.y = 0.07;
      plane.receiveShadow = true;
      plane.castShadow = true;
      group.add(plane);
      addSnowCap(group, 3.95, 3.95, 0.16, 'box', 0.05);
      break;
    }
    case 'environment_3d':
      group = buildEnvironmentPylon(obj);
      break;
    case 'camera_main':
    case 'camera_3d':
    case 'camera_loop':
      group = buildCameraGizmoMesh(obj);
      group.userData.isGizmo = true;
      break;
    case 'light_directional':
    case 'light_point':
    case 'light_spot':
    case 'light_ambient':
    case 'light_hemi': {
      group = new THREE.Group();
      group.userData.isGizmo = true;
      const bulbColor = new THREE.Color(obj.lightConfig?.color || '#FDE68A');
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 16),
        new THREE.MeshStandardMaterial({
          color: bulbColor,
          emissive: bulbColor,
          emissiveIntensity: 2.2,
        })
      );
      bulb.userData.isGizmo = true;
      group.add(bulb);
      if (obj.type === 'light_spot' || obj.type === 'light_directional') {
        // Aim cone along forward-downward vector (0, -0.6, -0.8) so Y rotation sweeps 360 degrees cleanly
        const beamGroup = new THREE.Group();
        beamGroup.userData.isGizmo = true;
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 1.15, 16, 1, true),
          new THREE.MeshBasicMaterial({
            color: bulbColor,
            wireframe: true,
            transparent: true,
            opacity: 0.85,
          })
        );
        // Align cone tip at origin and open toward (0, -0.6, -0.8)
        cone.position.set(0, -0.36, -0.48);
        cone.rotation.x = -Math.atan2(0.8, 0.6);
        cone.userData.isGizmo = true;
        beamGroup.add(cone);

        // Direction ray line so user clearly sees where light & shadow point when rotating
        const rayPts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1.5, -2.0)];
        const rayGeo = new THREE.BufferGeometry().setFromPoints(rayPts);
        const rayLine = new THREE.Line(
          rayGeo,
          new THREE.LineBasicMaterial({ color: bulbColor })
        );
        rayLine.userData.isGizmo = true;
        beamGroup.add(rayLine);
        group.add(beamGroup);
      }
      break;
    }
    case 'mirror_3d':
      group = buildMirrorFrame(obj);
      break;
    case 'smoke_box':
      group = buildSmokeEmitterBox(obj);
      break;
    case 'tree_3d':
      group = buildTree3D(obj);
      break;
    case 'grass_3d':
      group = buildGrassPatch3D(obj);
      break;
    case 'capsule_3d':
      group = buildCapsule3D(obj);
      break;
    case 'invisible_block_3d':
      group = buildInvisibleBlock3D(obj);
      break;
    case 'cloud_3d':
      group = buildCloud3D(obj);
      break;
    case 'fire_asteroid_3d':
      group = buildFireAsteroid3D(obj);
      break;
    case 'text_3d':
      group = buildTextBannerMesh(obj);
      break;
    case 'media_3d': {
      group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.material.color || '#FFFFFF'),
        roughness: obj.material.roughness ?? 0.4,
        metalness: obj.material.metalness ?? 0.1,
        opacity: obj.material.opacity ?? 1,
        transparent: true,
        alphaTest: 0.04,
        side: THREE.DoubleSide,
      });
      const imgUrl = obj.spriteUrl || obj.material.textureUrl;
      if (imgUrl && securityGuardService.validateImageSource(imgUrl).allowed) {
        const loader = new THREE.TextureLoader();
        loader.load(imgUrl, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          mat.map = tex;
          mat.needsUpdate = true;
        });
      }
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.08), mat);
      panel.position.y = 0.85;
      panel.castShadow = true;
      group.add(panel);
      break;
    }
    default: {
      const lowerName = (obj.name || '').toLowerCase();
      const lowerNode = (obj.nodeClass || '').toLowerCase();
      if (lowerName.includes('capsule') || lowerNode.includes('capsule')) {
        group = buildCapsule3D(obj);
      } else if (lowerName.includes('invisible') || lowerNode.includes('invisible')) {
        group = buildInvisibleBlock3D(obj);
      } else if (lowerName.includes('cloud') || lowerNode.includes('cloud')) {
        group = buildCloud3D(obj);
      } else if (lowerName.includes('asteroid') || lowerName.includes('meteor')) {
        group = buildFireAsteroid3D(obj);
      } else {
        group = buildCompositeCrate(obj);
      }
      break;
    }
  }

  // Preserve custom textures and safely load imported 3D models (.glb/.gltf/.obj)
  applyPreservedTextureIfPresent(group, obj);
  attachSafeImported3DModelIfPresent(group, obj);

  group.name = obj.name;
  group.userData.objectId = obj.id;
  group.userData.objectType = obj.type;
  group.traverse((child) => {
    child.userData.objectId = obj.id;
    child.userData.objectType = obj.type;
  });
  group.visible = obj.visible;
  group.position.set(obj.position.x, obj.position.y, obj.position.z);
  group.rotation.set(
    THREE.MathUtils.degToRad(obj.rotation.x),
    THREE.MathUtils.degToRad(obj.rotation.y),
    THREE.MathUtils.degToRad(obj.rotation.z)
  );
  group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);

  return group;
}
