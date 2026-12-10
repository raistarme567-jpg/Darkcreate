import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import {
  applyAnimationClipToGroup,
  applyBlendedAnimationClipToGroup,
  resetRigPose,
} from '../../engine/AnimationPlayer';
import { buildProceduralObject3D } from '../../engine/ProceduralModels';
import { runtimeManager } from '../../engine/RuntimeManager';
import { audioService } from '../../services/AudioService';
import {
  CAMERA_PRESETS,
  buildLightingPatchForSky,
  resolveEffectiveAtmosphere,
  resolveSkyPreset,
  resolveWeatherPreset,
} from '../../services/EnvironmentPresets';
import { securityGuardService } from '../../services/SecurityGuardService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { GameObject } from '../../types/object';
import type { WeatherPresetId } from '../../types/scene';

const _targetPos = new THREE.Vector3();
const _prevFollowPos = new THREE.Vector3();
const _velOffset = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _worldPos = new THREE.Vector3();
const _dirVec = new THREE.Vector3();
const _planeNormal = new THREE.Vector3(0, 1, 0);
const LOOP_SEGMENT_OFFSETS = [-2, -1, 1, 2] as const;

const SKY_DOME_VERTEX = `
  varying vec3 vLocalDir;
  void main() {
    vLocalDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_DOME_FRAGMENT = `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uNadirColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uCloudColor;
  uniform float uCloudOpacity;
  uniform float uTime;
  uniform float uWindSpeed;
  uniform float uIsNight;
  varying vec3 vLocalDir;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  void main() {
    vec3 dir = normalize(vLocalDir);
    float up = clamp(dir.y, 0.0, 1.0);
    float down = clamp(-dir.y, 0.0, 1.0);

    float horizonBlend = pow(1.0 - up, 2.3);
    vec3 sky = mix(uZenithColor, uHorizonColor, horizonBlend);
    sky = mix(sky, uNadirColor, smoothstep(0.0, 0.35, down));

    // Mie solar / lunar atmospheric glow
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float mieGlow = pow(sunDot, mix(6.0, 14.0, uIsNight)) * mix(0.45, 0.22, uIsNight);
    float halo = pow(sunDot, 48.0) * mix(0.55, 0.25, uIsNight);
    sky += uSunColor * (mieGlow + halo);

    // Lightweight dual-octave procedural sky clouds above horizon
    float aboveHorizon = smoothstep(0.02, 0.42, dir.y);
    vec2 cloudUv = dir.xz / (max(dir.y, 0.08) + 0.35);
    vec2 drift = vec2(uTime * 0.018 * uWindSpeed, uTime * 0.007 * uWindSpeed);
    float n1 = valueNoise(cloudUv * 1.45 + drift);
    float n2 = valueNoise(cloudUv * 3.1 - drift * 0.65);
    float cloudMask = smoothstep(0.46, 0.84, n1 * 0.68 + n2 * 0.32) * aboveHorizon * uCloudOpacity;
    sky = mix(sky, uCloudColor, clamp(cloudMask, 0.0, 0.92));

    gl_FragColor = vec4(sky, 1.0);
  }
`;

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createGlowTexture(innerHex: string, midHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.35, midHex);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMoonSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 128, 128);
  const craters = [
    [34, 42, 14],
    [84, 32, 10],
    [68, 76, 16],
    [28, 88, 9],
    [98, 86, 11],
    [52, 24, 7],
  ];
  for (const [cx, cy, r] of craters) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGroundMicroTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E6E9EF';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle deterministic organic grain for realistic scale perception
  for (let i = 0; i < 640; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const r = 1 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWeatherParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disableRaycasting(obj: THREE.Object3D): void {
  obj.traverse((ch) => {
    ch.raycast = () => {};
  });
}

function disposeMaterialAndTextures(mat: THREE.Material): void {
  if (mat.userData?.__sharedResource) return;
  const record = mat as unknown as Record<string, unknown>;
  const texKeys = ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap'];
  for (let i = 0; i < texKeys.length; i++) {
    const candidate = record[texKeys[i]];
    if (candidate instanceof THREE.Texture && !candidate.userData?.__sharedResource) {
      candidate.dispose();
    }
  }
  mat.dispose();
}

function disposeObjectHierarchy(root: THREE.Object3D): void {
  root.traverse((ch) => {
    if (ch instanceof THREE.Mesh || ch instanceof THREE.Line || ch instanceof THREE.Points) {
      if (ch.geometry && !ch.geometry.userData?.__sharedResource) {
        ch.geometry.dispose();
      }
      if (Array.isArray(ch.material)) {
        for (let i = 0; i < ch.material.length; i++) {
          disposeMaterialAndTextures(ch.material[i]);
        }
      } else if (ch.material) {
        disposeMaterialAndTextures(ch.material);
      }
    }
  });
}

function buildSelectionOverlay(
  targetGroup: THREE.Group,
  mode: 'object' | 'face' | 'edge' | 'vertex'
): THREE.Group {
  const overlay = new THREE.Group();
  overlay.name = '__selection_overlay';

  if (mode === 'object') {
    const box = new THREE.BoxHelper(targetGroup, 0xf59e0b);
    box.name = '__selection_box_helper';
    disableRaycasting(box);
    overlay.add(box);
    return overlay;
  }

  targetGroup.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || child.name === 'contact_shadow') return;
    child.updateWorldMatrix(true, false);

    if (mode === 'edge' || mode === 'face') {
      const edges = new THREE.EdgesGeometry(child.geometry, mode === 'face' ? 1 : 24);
      const lineMat = new THREE.LineBasicMaterial({
        color: mode === 'face' ? 0xf59e0b : 0x3b82f6,
        transparent: true,
        opacity: 0.9,
      });
      const lines = new THREE.LineSegments(edges, lineMat);
      lines.position.copy(child.position);
      lines.rotation.copy(child.rotation);
      lines.scale.copy(child.scale).multiplyScalar(1.006);
      if (child.parent && child.parent !== targetGroup) {
        child.parent.localToWorld(lines.position.copy(child.position));
        targetGroup.worldToLocal(lines.position);
      }
      overlay.add(lines);
    } else if (mode === 'vertex') {
      const ptsMat = new THREE.PointsMaterial({
        color: 0xf97316,
        size: 0.08,
        sizeAttenuation: true,
      });
      const pts = new THREE.Points(child.geometry, ptsMat);
      pts.position.copy(child.position);
      pts.rotation.copy(child.rotation);
      pts.scale.copy(child.scale);
      if (child.parent && child.parent !== targetGroup) {
        child.parent.localToWorld(pts.position.copy(child.position));
        targetGroup.worldToLocal(pts.position);
      }
      overlay.add(pts);
    }
  });

  disableRaycasting(overlay);
  return overlay;
}

function buildRigOverlay(targetGroup: THREE.Group): THREE.Group {
  const rigOverlay = new THREE.Group();
  rigOverlay.name = '__rig_overlay';
  const jointGeo = new THREE.SphereGeometry(0.08, 12, 12);
  const jointMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    depthTest: false,
  });

  const boneNames = [
    'bone_torso',
    'bone_head',
    'bone_leftArm',
    'bone_rightArm',
    'bone_leftLeg',
    'bone_rightLeg',
  ];

  for (const bName of boneNames) {
    const bone = targetGroup.getObjectByName(bName);
    if (!bone) continue;
    const sphere = new THREE.Mesh(jointGeo, jointMat);
    const wp = new THREE.Vector3();
    bone.getWorldPosition(wp);
    targetGroup.worldToLocal(wp);
    sphere.position.copy(wp);
    sphere.renderOrder = 999;
    rigOverlay.add(sphere);
  }
  disableRaycasting(rigOverlay);
  return rigOverlay;
}

function getStructuralSignature(obj: GameObject, graphicsQuality: string): string {
  const volBucket = obj.type === 'smoke_box'
    ? `${obj.scale.x.toFixed(1)}_${obj.scale.y.toFixed(1)}_${obj.scale.z.toFixed(1)}`
    : '1';
  return JSON.stringify([
    obj.type,
    obj.name,
    obj.visible,
    obj.material,
    obj.spriteUrl ?? '',
    obj.textContent ?? '',
    obj.lightConfig ?? null,
    obj.smokeConfig ?? null,
    obj.natureConfig ?? null,
    obj.mirrorConfig ?? null,
    Boolean(obj.endlessLoop),
    volBucket,
    graphicsQuality,
  ]);
}

function isExcludedFrom3D(o: GameObject): boolean {
  return (
    Boolean(o.hudLayout) ||
    o.type === 'audio_sfx' ||
    o.type.endsWith('_2d') ||
    o.type.startsWith('app_') ||
    o.type === 'ad_widget' ||
    o.type === 'leaderboard_widget' ||
    o.type === 'imported_image' ||
    o.type === 'imported_file' ||
    o.type === 'logic_node'
  );
}

export const Viewport3D: React.FC = React.memo(() => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const isDraggingGizmoRef = useRef(false);

  const meshMapRef = useRef<Map<string, THREE.Group>>(new Map());
  const objectSigMapRef = useRef<Map<string, string>>(new Map());
  const loopMeshMapRef = useRef<Map<string, THREE.Group[]>>(new Map());
  const sceneLightMapRef = useRef<Map<string, THREE.Light | { light: THREE.Light; target?: THREE.Object3D }>>(new Map());
  const reflectorMapRef = useRef<Map<string, Reflector>>(new Map());

  const isSoftwareGlRef = useRef<boolean>(false);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const axesRef = useRef<THREE.AxesHelper | null>(null);
  const sunRef = useRef<THREE.DirectionalLight | null>(null);
  const rimRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const groundMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const skyDomeRef = useRef<THREE.Mesh | null>(null);
  const skyMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const sunOffsetRef = useRef<THREE.Vector3>(new THREE.Vector3(14, 22, -18));
  const windStrengthRef = useRef<number>(1.0);
  const hasAnimatedObjectsRef = useRef<boolean>(false);
  const orbitSettleUntilRef = useRef<number>(0);
  const camTransitionRef = useRef<{
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
    targetFov: number;
  } | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const hasPrevFollowRef = useRef<boolean>(false);
  const isUserOrbitingRef = useRef<boolean>(false);
  const lastFollowedDistRef = useRef<number>(8);
  const selectionHelperRef = useRef<THREE.Object3D | null>(null);
  const selectionBoxHelperRef = useRef<THREE.BoxHelper | null>(null);
  const starPointsRef = useRef<THREE.Points | null>(null);
  const celestialSunRef = useRef<THREE.Group | null>(null);
  const celestialMoonRef = useRef<THREE.Group | null>(null);
  const skyTextureRef = useRef<{ url: string; tex: THREE.Texture } | null>(null);
  const weatherPointsRef = useRef<THREE.Points | null>(null);
  const weatherModeRef = useRef<WeatherPresetId>('none');
  const weatherMetaRef = useRef<{ speeds: Float32Array; phases: Float32Array } | null>(null);
  const metaMapRef = useRef<Map<string, GameObject>>(new Map());
  const snowBlanketRef = useRef<THREE.Mesh | null>(null);
  const rainPuddleRef = useRef<THREE.Mesh | null>(null);
  const snowLevelRef = useRef<number>(0);
  const rainLevelRef = useRef<number>(0);
  const [liveHudReadout, setLiveHudReadout] = React.useState<{
    id: string;
    name: string;
    x: number;
    y: number;
    z: number;
    deg: number;
  } | null>(null);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const animations = useSceneStore((s) => s.project.animations);
  const showGrid = useSceneStore((s) => s.project.settings.showGrid);
  const showAxes = useSceneStore((s) => s.project.settings.showAxes);
  const graphicsQuality = useSceneStore((s) => s.project.settings.graphicsQuality ?? 'high');
  const cullDistanceSetting = useSceneStore((s) => s.project.settings.cullDistance);
  const lodEnabled = useSceneStore((s) => s.project.settings.lodEnabled ?? true);
  const chunkStreamingEnabled = useSceneStore(
    (s) => s.project.settings.chunkStreamingEnabled ?? true
  );
  const resources3DEnabled = useSceneStore(
    (s) => s.project.settings.resources3DEnabled ?? true
  );
  const updateEngineSettings = useSceneStore((s) => s.updateEngineSettings);
  const selectedObjectId = useSceneStore((s) => s.selectedObjectId);

  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const runtimeObjectVersion = useRuntimeStore((s) => s.runtimeObjectVersion);
  const activeTool3D = useRuntimeStore((s) => s.activeTool3D);
  const selectionMode3D = useRuntimeStore((s) => s.selectionMode3D);
  const editorView = useRuntimeStore((s) => s.editorView);
  const animationTargetId = useRuntimeStore((s) => s.animationTargetId);
  const activeAnimationClipId = useRuntimeStore((s) => s.activeAnimationClipId);
  const animationTime = useRuntimeStore((s) => s.animationTime);
  const cameraPresetTarget = useRuntimeStore((s) => s.cameraPresetTarget);
  const cameraPresetNonce = useRuntimeStore((s) => s.cameraPresetNonce);

  // Initialize Three.js WebGL context once in stable ref container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    isSoftwareGlRef.current = isSoftwareGl;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    const maxDprInit = typeof window !== 'undefined' && window.innerWidth < 768 ? 1.15 : 1.5;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDprInit));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#111622');
    scene.fog = new THREE.FogExp2('#111622', 0.018);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      50,
      (container.clientWidth || 800) / (container.clientHeight || 500),
      0.1,
      450
    );
    camera.position.set(8.5, 6.2, 11.5);
    cameraRef.current = camera;

    // Procedural Atmospheric Sky Dome (single lightweight shader call)
    const skyDomeGeo = new THREE.SphereGeometry(220, 24, 16);
    const skyDomeMat = new THREE.ShaderMaterial({
      vertexShader: SKY_DOME_VERTEX,
      fragmentShader: SKY_DOME_FRAGMENT,
      uniforms: {
        uZenithColor: { value: new THREE.Color('#0A0E17') },
        uHorizonColor: { value: new THREE.Color('#232F47') },
        uNadirColor: { value: new THREE.Color('#0A0D14') },
        uSunDir: { value: new THREE.Vector3(0.45, 0.65, -0.55).normalize() },
        uSunColor: { value: new THREE.Color('#FFF2DC') },
        uCloudColor: { value: new THREE.Color('#475569') },
        uCloudOpacity: { value: 0.25 },
        uTime: { value: 0 },
        uWindSpeed: { value: 1.0 },
        uIsNight: { value: 0.0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
    skyDome.name = '__sky_dome';
    skyDome.renderOrder = -10;
    disableRaycasting(skyDome);
    scene.add(skyDome);
    skyDomeRef.current = skyDome;
    skyMatRef.current = skyDomeMat;

    // Bounded 28x28 Arena Ground Platform (Static Body visual slab matching |x| <= 14, |z| <= 14 physics arena)
    const groundTex = createGroundMicroTexture();
    groundTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const groundGeo = new THREE.BoxGeometry(28, 0.36, 28);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x141a26,
      map: groundTex,
      roughness: 0.86,
      metalness: 0.1,
    });
    groundMatRef.current = groundMat;
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.185;
    ground.receiveShadow = true;
    ground.name = '__ground';
    const arenaEdgeGeo = new THREE.EdgesGeometry(groundGeo);
    const arenaEdgeMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.38,
    });
    const arenaEdgeLines = new THREE.LineSegments(arenaEdgeGeo, arenaEdgeMat);
    disableRaycasting(arenaEdgeLines);
    ground.add(arenaEdgeLines);
    scene.add(ground);

    // Winter Ground Snow Accumulation Blanket (bounded to 28x28 arena platform)
    const snowGroundGeo = new THREE.PlaneGeometry(27.6, 27.6);
    snowGroundGeo.rotateX(-Math.PI / 2);
    const snowGroundMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.84,
      metalness: 0.05,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const snowBlanket = new THREE.Mesh(snowGroundGeo, snowGroundMat);
    snowBlanket.position.y = 0.003;
    snowBlanket.receiveShadow = true;
    snowBlanket.visible = false;
    snowBlanket.name = '__winter_snow_layer';
    disableRaycasting(snowBlanket);
    scene.add(snowBlanket);
    snowBlanketRef.current = snowBlanket;

    // Rain Ground Water Puddle Layer (bounded inside arena platform)
    const puddleGeo = new THREE.CircleGeometry(11.5, 48);
    puddleGeo.rotateX(-Math.PI / 2);
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.08,
      metalness: 0.88,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const rainPuddle = new THREE.Mesh(puddleGeo, puddleMat);
    rainPuddle.position.y = 0.004;
    rainPuddle.receiveShadow = true;
    rainPuddle.visible = false;
    rainPuddle.name = '__rain_puddles';
    disableRaycasting(rainPuddle);
    scene.add(rainPuddle);
    rainPuddleRef.current = rainPuddle;

    const grid = new THREE.GridHelper(28, 28, 0x3b82f6, 0x242c3d);
    grid.position.y = 0.005;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.42;
    disableRaycasting(grid);
    scene.add(grid);
    gridRef.current = grid;

    const axes = new THREE.AxesHelper(3.5);
    axes.position.y = 0.02;
    disableRaycasting(axes);
    scene.add(axes);
    axesRef.current = axes;

    // Studio 3-point + Hemisphere lighting rig with realistic soft shadows
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    scene.add(hemi);
    hemiRef.current = hemi;

    const sun = new THREE.DirectionalLight(0xfff4e0, 2.25);
    sun.position.set(14, 22, -18);
    sun.castShadow = !isSoftwareGl;
    const shadowMapRes = isSoftwareGl ? 512 : 1024;
    sun.shadow.mapSize.set(shadowMapRes, shadowMapRes);
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 22;
    sun.shadow.camera.bottom = -22;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 80;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.018;
    sun.shadow.radius = 2.4;
    scene.add(sun);
    scene.add(sun.target);
    sunRef.current = sun;

    const rimLight = new THREE.DirectionalLight(0x6366f1, 0.72);
    rimLight.position.set(-12, 8, -14);
    scene.add(rimLight);
    rimRef.current = rimLight;

    const softFillLight = new THREE.DirectionalLight(0xbae6fd, 0.38);
    softFillLight.position.set(-10, 11, 14);
    scene.add(softFillLight);

    // Visible Celestial Sun (Day / Evening / Summer)
    const sunGroup = new THREE.Group();
    sunGroup.name = '__sky_sun';
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false })
    );
    sunDisc.name = '__sky_sun_core';
    sunGroup.add(sunDisc);
    const sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(254, 240, 138, 0.92)', 'rgba(251, 191, 36, 0.36)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    sunHalo.scale.set(28, 28, 1);
    sunHalo.name = '__sky_sun_halo';
    sunGroup.add(sunHalo);
    sunGroup.position.set(34, 48, -58);
    sunGroup.visible = false;
    disableRaycasting(sunGroup);
    scene.add(sunGroup);
    celestialSunRef.current = sunGroup;

    // Visible Celestial Moon (Night)
    const moonGroup = new THREE.Group();
    moonGroup.name = '__sky_moon';
    const moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 24, 24),
      new THREE.MeshBasicMaterial({
        map: createMoonSurfaceTexture(),
        color: 0xf1f5f9,
        fog: false,
      })
    );
    moonGroup.add(moonDisc);
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(226, 232, 240, 0.72)', 'rgba(147, 197, 253, 0.25)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    moonHalo.scale.set(20, 20, 1);
    moonGroup.add(moonHalo);
    moonGroup.position.set(-32, 42, -56);
    moonGroup.visible = false;
    disableRaycasting(moonGroup);
    scene.add(moonGroup);
    celestialMoonRef.current = moonGroup;

    // Night Starfield dome
    const starCount = 460;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 95 + Math.random() * 40;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.7,
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.visible = false;
    stars.name = '__sky_stars';
    disableRaycasting(stars);
    scene.add(stars);
    starPointsRef.current = stars;

    // Weather Particle System (capped at 360 particles, deterministic pre-allocated motion meta)
    const particleCount = 360;
    const wPositions = new Float32Array(particleCount * 3);
    const wSpeeds = new Float32Array(particleCount);
    const wPhases = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      wPositions[i * 3] = (Math.random() - 0.5) * 34;
      wPositions[i * 3 + 1] = Math.random() * 20;
      wPositions[i * 3 + 2] = (Math.random() - 0.5) * 34;
      wSpeeds[i] = 0.8 + (i % 7) * 0.08;
      wPhases[i] = (i * 0.37) % (Math.PI * 2);
    }
    weatherMetaRef.current = { speeds: wSpeeds, phases: wPhases };
    const weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute('position', new THREE.BufferAttribute(wPositions, 3));
    const weatherTex = createWeatherParticleTexture();
    const weatherMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.22,
      map: weatherTex,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
      opacity: 0.82,
    });
    const weatherPts = new THREE.Points(weatherGeo, weatherMat);
    weatherPts.visible = false;
    weatherPts.frustumCulled = false;
    weatherPts.name = '__weather_particles';
    disableRaycasting(weatherPts);
    scene.add(weatherPts);
    weatherPointsRef.current = weatherPts;

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = !isSoftwareGl;
    orbit.dampingFactor = 0.085;
    orbit.rotateSpeed = 0.88;
    orbit.panSpeed = 0.88;
    orbit.zoomSpeed = 0.95;
    orbit.minDistance = 1.2;
    orbit.maxDistance = 95;
    orbit.minPolarAngle = 0.08;
    orbit.maxPolarAngle = Math.PI * 0.84;
    orbit.screenSpacePanning = true;
    orbit.target.set(0, 1.1, 0);
    orbitRef.current = orbit;

    orbit.addEventListener('start', () => {
      isUserOrbitingRef.current = true;
      camTransitionRef.current = null;
      orbitSettleUntilRef.current = performance.now() + 900;
      requestRenderRef.current();
    });
    orbit.addEventListener('change', () => {
      orbitSettleUntilRef.current = performance.now() + 700;
      requestRenderRef.current();
    });
    orbit.addEventListener('end', () => {
      isUserOrbitingRef.current = false;
      orbitSettleUntilRef.current = performance.now() + 750;
      requestRenderRef.current();
    });

    const commitTransformFromGizmo = (attached: THREE.Object3D) => {
      const objId = attached.userData.objectId as string | undefined;
      if (!objId) return;
      const snap = useSceneStore.getState().project.settings.gridSnap;
      const step = useSceneStore.getState().project.settings.snapStep || 0.5;

      const px = snap ? Math.round(attached.position.x / step) * step : attached.position.x;
      const py = snap ? Math.round(attached.position.y / step) * step : attached.position.y;
      const pz = snap ? Math.round(attached.position.z / step) * step : attached.position.z;

      useSceneStore.getState().updateObjectTransform(
        objId,
        {
          position: { x: Number(px.toFixed(2)), y: Number(py.toFixed(2)), z: Number(pz.toFixed(2)) },
          rotation: {
            x: Number(THREE.MathUtils.radToDeg(attached.rotation.x).toFixed(1)),
            y: Number(THREE.MathUtils.radToDeg(attached.rotation.y).toFixed(1)),
            z: Number(THREE.MathUtils.radToDeg(attached.rotation.z).toFixed(1)),
          },
          scale: {
            x: Number(attached.scale.x.toFixed(2)),
            y: Number(attached.scale.y.toFixed(2)),
            z: Number(attached.scale.z.toFixed(2)),
          },
        },
        true
      );
    };

    const transform = new TransformControls(camera, renderer.domElement);
    transform.setSize(0.95);
    transform.addEventListener('dragging-changed', (event) => {
      const isNowDragging = Boolean(event.value);
      isDraggingGizmoRef.current = isNowDragging;
      orbit.enabled = !isNowDragging;
      if (!isNowDragging && transform.object) {
        // Commit once on pointer release -> eliminates 60fps store rebuild lag
        commitTransformFromGizmo(transform.object);
      }
    });
    transform.addEventListener('objectChange', () => {
      const attached = transform.object;
      if (!attached || !attached.userData.objectId) return;
      const snap = useSceneStore.getState().project.settings.gridSnap;
      const step = useSceneStore.getState().project.settings.snapStep || 0.5;
      if (snap) {
        attached.position.set(
          Math.round(attached.position.x / step) * step,
          Math.round(attached.position.y / step) * step,
          Math.round(attached.position.z / step) * step
        );
      }

      // Live-update Three.js dynamic light position & direction without touching Zustand
      const lightEntry = sceneLightMapRef.current.get(attached.userData.objectId as string);
      if (lightEntry) {
        if (lightEntry instanceof THREE.Light) {
          lightEntry.position.copy(attached.position);
        } else {
          lightEntry.light.position.copy(attached.position);
          if (lightEntry.target) {
            _dirVec.set(0, -6, -8).applyEuler(attached.rotation);
            lightEntry.target.position.copy(attached.position).add(_dirVec);
            lightEntry.target.updateMatrixWorld();
          }
        }
      }

      const objMeta = metaMapRef.current.get(attached.userData.objectId as string);
      setLiveHudReadout({
        id: String(attached.userData.objectId),
        name: objMeta?.name || attached.name || 'Object',
        x: Number(attached.position.x.toFixed(2)),
        y: Number(attached.position.y.toFixed(2)),
        z: Number(attached.position.z.toFixed(2)),
        deg: Number(THREE.MathUtils.radToDeg(attached.rotation.y).toFixed(1)),
      });

      if (selectionBoxHelperRef.current) {
        selectionBoxHelperRef.current.update();
      }
      requestRenderRef.current();
    });
    scene.add(transform.getHelper());
    transformRef.current = transform;

    // Click Raycasting + rAF-Batched Smooth XZ Ground-Plane Drag on Selected 3D Object
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const dragHitPoint = new THREE.Vector3();
    let downX = 0;
    let downY = 0;
    let suppressNextClickSelect = false;
    let directDrag: {
      group: THREE.Group;
      offsetX: number;
      offsetZ: number;
      targetX: number;
      targetZ: number;
      pendingClientX: number;
      pendingClientY: number;
      hasPendingPointer: boolean;
      settling: boolean;
      moved: boolean;
    } | null = null;

    const updateNormalizedPointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const syncDraggedLightAndBox = (group: THREE.Group) => {
      const objId = group.userData.objectId as string | undefined;
      if (objId) {
        const lightEntry = sceneLightMapRef.current.get(objId);
        if (lightEntry) {
          if (lightEntry instanceof THREE.Light) {
            lightEntry.position.copy(group.position);
          } else {
            lightEntry.light.position.copy(group.position);
            if (lightEntry.target) {
              _dirVec.set(0, -6, -8).applyEuler(group.rotation);
              lightEntry.target.position.copy(group.position).add(_dirVec);
              lightEntry.target.updateMatrixWorld();
            }
          }
        }
        const objMeta = metaMapRef.current.get(objId);
        setLiveHudReadout({
          id: objId,
          name: objMeta?.name || group.name || 'Object',
          x: Number(group.position.x.toFixed(2)),
          y: Number(group.position.y.toFixed(2)),
          z: Number(group.position.z.toFixed(2)),
          deg: Number(THREE.MathUtils.radToDeg(group.rotation.y).toFixed(1)),
        });
      }
      if (selectionBoxHelperRef.current) {
        selectionBoxHelperRef.current.update();
      }
    };

    const onPointerDownCapture = (e: PointerEvent) => {
      try {
        downX = e.clientX;
        downY = e.clientY;
        suppressNextClickSelect = false;

        const rt = useRuntimeStore.getState();
        if (
          rt.isPlaying ||
          rt.activeTool3D !== 'move' ||
          transform.dragging ||
          transform.axis
        ) {
          return;
        }

        updateNormalizedPointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);

        const selId = useSceneStore.getState().selectedObjectId;
        let hitGroup: THREE.Group | null = null;

        // First check currently selected group if visible
        if (selId) {
          const selGrp = meshMapRef.current.get(selId);
          if (selGrp && selGrp.visible) {
            const selHits = raycaster.intersectObject(selGrp, true);
            if (selHits.length > 0) {
              hitGroup = selGrp;
            }
          }
        }

        // If not hitting the already-selected group, raycast all visible 3D objects so ANY 3D object can be clicked and dragged immediately
        if (!hitGroup) {
          const candidates = Array.from(meshMapRef.current.values()).filter((g) => g.visible);
          const allHits = raycaster.intersectObjects(candidates, true);
          if (allHits.length > 0) {
            let cur: THREE.Object3D | null = allHits[0].object;
            while (cur && !cur.userData.objectId) {
              cur = cur.parent;
            }
            if (cur?.userData.objectId) {
              const hitId = String(cur.userData.objectId);
              const candidateGrp = meshMapRef.current.get(hitId);
              if (candidateGrp && candidateGrp.visible) {
                hitGroup = candidateGrp;
                useSceneStore.getState().selectObject(hitId);
              }
            }
          }
        }

        if (hitGroup) {
          dragPlane.set(_planeNormal, -hitGroup.position.y);
          if (raycaster.ray.intersectPlane(dragPlane, dragHitPoint)) {
            directDrag = {
              group: hitGroup,
              offsetX: hitGroup.position.x - dragHitPoint.x,
              offsetZ: hitGroup.position.z - dragHitPoint.z,
              targetX: hitGroup.position.x,
              targetZ: hitGroup.position.z,
              pendingClientX: e.clientX,
              pendingClientY: e.clientY,
              hasPendingPointer: false,
              settling: false,
              moved: false,
            };
            const hitObjId = String(hitGroup.userData.objectId || '');
            const hitMeta = metaMapRef.current.get(hitObjId);
            setLiveHudReadout({
              id: hitObjId,
              name: hitMeta?.name || hitGroup.name || 'Object',
              x: Number(hitGroup.position.x.toFixed(2)),
              y: Number(hitGroup.position.y.toFixed(2)),
              z: Number(hitGroup.position.z.toFixed(2)),
              deg: Number(THREE.MathUtils.radToDeg(hitGroup.rotation.y).toFixed(1)),
            });
            isDraggingGizmoRef.current = true;
            orbit.enabled = false;
            requestRenderRef.current();
            e.stopPropagation();
          }
        }
      } catch {
        directDrag = null;
        isDraggingGizmoRef.current = false;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!directDrag) return;
      if (!directDrag.moved && Math.hypot(e.clientX - downX, e.clientY - downY) < 4) return;
      directDrag.moved = true;
      suppressNextClickSelect = true;
      directDrag.pendingClientX = e.clientX;
      directDrag.pendingClientY = e.clientY;
      directDrag.hasPendingPointer = true;
      directDrag.settling = true;
      requestRenderRef.current();
    };

    const finishDirectDrag = () => {
      if (!directDrag) return false;
      const finished = directDrag;
      directDrag = null;
      isDraggingGizmoRef.current = false;
      orbit.enabled = true;
      if (finished.moved) {
        if (finished.hasPendingPointer) {
          updateNormalizedPointer(finished.pendingClientX, finished.pendingClientY);
          raycaster.setFromCamera(pointer, camera);
          if (raycaster.ray.intersectPlane(dragPlane, dragHitPoint)) {
            const snap = useSceneStore.getState().project.settings.gridSnap;
            const step = useSceneStore.getState().project.settings.snapStep || 0.5;
            let nextX = dragHitPoint.x + finished.offsetX;
            let nextZ = dragHitPoint.z + finished.offsetZ;
            if (snap) {
              nextX = Math.round(nextX / step) * step;
              nextZ = Math.round(nextZ / step) * step;
            }
            finished.targetX = nextX;
            finished.targetZ = nextZ;
          }
        }
        finished.group.position.x = finished.targetX;
        finished.group.position.z = finished.targetZ;
        syncDraggedLightAndBox(finished.group);
        commitTransformFromGizmo(finished.group);
        requestRenderRef.current();
        return true;
      }
      return false;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dragged = finishDirectDrag();
      if (dragged || suppressNextClickSelect || transform.dragging || isDraggingGizmoRef.current) {
        suppressNextClickSelect = false;
        return;
      }
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;

      updateNormalizedPointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const candidates = Array.from(meshMapRef.current.values());
      const hits = raycaster.intersectObjects(candidates, true);
      if (hits.length > 0) {
        let cur: THREE.Object3D | null = hits[0].object;
        while (cur && !cur.userData.objectId) {
          cur = cur.parent;
        }
        if (cur?.userData.objectId) {
          const hitId = cur.userData.objectId as string;
          if (useRuntimeStore.getState().isPlaying) {
            runtimeManager.dispatchClickEvent(hitId);
          } else {
            useSceneStore.getState().selectObject(hitId);
          }
        }
      }
    };

    const onPointerCancel = () => {
      finishDirectDrag();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDownCapture, { capture: true });
    renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerup', onPointerUp, { passive: true });
    renderer.domElement.addEventListener('pointercancel', onPointerCancel, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(100, container.clientWidth);
      const h = Math.max(100, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (selectionBoxHelperRef.current) {
        selectionBoxHelperRef.current.update();
      }
      requestRenderRef.current();
    });
    resizeObserver.observe(container);

    // Smart Adaptive Render Loop (zero wasted 60fps idle frames + software WebGL pacing)
    let frameId = 0;
    let loopActive = false;
    let disposed = false;
    let lastClock = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const scheduleNextFrame = () => {
      if (disposed || loopActive) return;
      loopActive = true;
      if (isSoftwareGl) {
        afterDraw(() => {
          loopActive = false;
          tick();
        });
      } else {
        frameId = requestAnimationFrame(() => {
          loopActive = false;
          tick();
        });
      }
    };

    requestRenderRef.current = () => {
      if (!disposed) scheduleNextFrame();
    };

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastClock) / 1000));
      lastClock = now;
      const tSec = now * 0.001;

      const rtState = useRuntimeStore.getState();
      const proj = useSceneStore.getState().project;

      try {
        if (rtState.isPlaying) {
          for (const [id, group] of meshMapRef.current.entries()) {
            const live = runtimeManager.getLiveState(id);
            if (!live) continue;

            group.position.set(live.position.x, live.position.y, live.position.z);
            group.rotation.set(
              THREE.MathUtils.degToRad(live.rotation.x),
              THREE.MathUtils.degToRad(live.rotation.y),
              THREE.MathUtils.degToRad(live.rotation.z)
            );

            const distToCam = camera.position.distanceTo(group.position);
            const skipFarAnim = (proj.settings.lodEnabled ?? true) && distToCam > 45;
            if (!skipFarAnim) {
              const clip = proj.animations.find(
                (a) => a.name.toLowerCase() === live.activeAnim.toLowerCase()
              );
              if (clip) {
                applyBlendedAnimationClipToGroup(group, clip, live.animTime, dt, 11, live.rotation);
              }
            }
          }

          const followId = rtState.cameraFollowTargetId;
          const followGroup = followId ? meshMapRef.current.get(followId) : null;
          if (followGroup) {
            _targetPos.copy(followGroup.position);
            _lookAtPos.set(_targetPos.x, _targetPos.y + 1.2, _targetPos.z);

            if (!hasPrevFollowRef.current) {
              hasPrevFollowRef.current = true;
              _prevFollowPos.copy(_targetPos);
              lastFollowedDistRef.current = Math.max(1.8, rtState.cameraDistance || 8);
            }

            // Smooth delta-follow: move orbit.target toward the character and translate camera.position
            // by the exact same delta so user OrbitControls rotation (up/down/360° look) never fights or shakes!
            const smoothness = 6.8;
            const dampFactor = 1 - Math.exp(-smoothness * dt);
            const prevTargetX = orbit.target.x;
            const prevTargetY = orbit.target.y;
            const prevTargetZ = orbit.target.z;

            orbit.target.lerp(_lookAtPos, dampFactor);

            const deltaX = orbit.target.x - prevTargetX;
            const deltaY = orbit.target.y - prevTargetY;
            const deltaZ = orbit.target.z - prevTargetZ;

            camera.position.x += deltaX;
            camera.position.y += deltaY;
            camera.position.z += deltaZ;

            // If script changed cameraDistance and user is not actively dragging, smoothly adjust radial distance along current view ray
            const desiredDist = Math.max(1.8, rtState.cameraDistance || 8);
            if (!isUserOrbitingRef.current && Math.abs(desiredDist - lastFollowedDistRef.current) > 0.05) {
              _velOffset.subVectors(camera.position, orbit.target);
              const curLen = _velOffset.length();
              if (curLen > 0.001) {
                const nextLen = THREE.MathUtils.lerp(curLen, desiredDist, dampFactor);
                _velOffset.multiplyScalar(nextLen / curLen);
                camera.position.copy(orbit.target).add(_velOffset);
                if (Math.abs(nextLen - desiredDist) < 0.06) {
                  lastFollowedDistRef.current = desiredDist;
                }
              }
            } else if (isUserOrbitingRef.current) {
              lastFollowedDistRef.current = camera.position.distanceTo(orbit.target);
            }

            _prevFollowPos.copy(_targetPos);
          } else {
            hasPrevFollowRef.current = false;
          }

          const targetFov = THREE.MathUtils.clamp(50 / Math.max(0.5, rtState.cameraZoom), 22, 82);
          if (Math.abs(camera.fov - targetFov) > 0.06) {
            camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7.5, dt);
            camera.updateProjectionMatrix();
          }
        } else {
          hasPrevFollowRef.current = false;
          const camTransition = camTransitionRef.current;
          if (camTransition) {
            const damp = 1 - Math.exp(-7.5 * dt);
            camera.position.lerp(camTransition.targetPos, damp);
            orbit.target.lerp(camTransition.targetLook, damp);
            camera.fov = THREE.MathUtils.damp(camera.fov, camTransition.targetFov, 7.5, dt);
            camera.updateProjectionMatrix();
            if (
              camera.position.distanceTo(camTransition.targetPos) < 0.03 &&
              orbit.target.distanceTo(camTransition.targetLook) < 0.02 &&
              Math.abs(camera.fov - camTransition.targetFov) < 0.1
            ) {
              camera.position.copy(camTransition.targetPos);
              orbit.target.copy(camTransition.targetLook);
              camera.fov = camTransition.targetFov;
              camera.updateProjectionMatrix();
              camTransitionRef.current = null;
            }
          } else if (Math.abs(camera.fov - 50) > 0.1) {
            camera.fov = THREE.MathUtils.damp(camera.fov, 50, 8, dt);
            camera.updateProjectionMatrix();
          }
        }
      } catch {
        // Safe camera & runtime transform guard
      }

      // Follow Anchor Position for Sky Dome, Shadows, Endless Loop & Weather
      const curScene = proj.scenes.find((s) => s.id === proj.activeSceneId) ?? proj.scenes[0];
      const followGroupForLoop = rtState.cameraFollowTargetId
        ? meshMapRef.current.get(rtState.cameraFollowTargetId)
        : null;
      const anchorPos = followGroupForLoop ? followGroupForLoop.position : orbit.target;

      if (skyDomeRef.current && skyMatRef.current) {
        skyDomeRef.current.position.copy(camera.position);
        skyMatRef.current.uniforms.uTime.value = tSec;
      }

      if (sunRef.current) {
        sunRef.current.position.copy(anchorPos).add(sunOffsetRef.current);
        sunRef.current.target.position.copy(anchorPos);
      }

      // Weather particles + Dynamic Winter Snow Accumulation & Rain Water Puddle Absorption
      const activeWeather = weatherModeRef.current;
      const wPoints = weatherPointsRef.current;
      const wMeta = weatherMetaRef.current;
      try {
        if (wPoints && wPoints.visible && activeWeather !== 'none' && wMeta) {
          const qWeather = proj.settings.graphicsQuality ?? 'high';
          const activeCount = isSoftwareGl
            ? 120
            : qWeather === 'low'
            ? 160
            : qWeather === 'medium'
            ? 260
            : 360;
          wPoints.geometry.setDrawRange(0, activeCount);
          const preset = resolveWeatherPreset(activeWeather);
          const posAttr = wPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const fallSpeed = preset?.fallSpeed ?? 2.5;
          const drift = (preset?.windDrift ?? 1.0) * windStrengthRef.current;
          const limit = activeCount * 3;
          const span = 34;
          const halfSpan = 17;
          for (let i = 0, p = 0; i < limit; i += 3, p++) {
            const spd = wMeta.speeds[p];
            const ph = wMeta.phases[p];
            if (activeWeather === 'summer') {
              arr[i + 1] += Math.sin(tSec * 1.1 + ph) * 0.42 * dt;
              arr[i] += Math.cos(tSec * 0.65 + ph) * drift * dt;
              arr[i + 2] += Math.sin(tSec * 0.5 + ph) * drift * 0.5 * dt;
              if (arr[i + 1] > 16) arr[i + 1] = 0.6;
              if (arr[i + 1] < 0.2) arr[i + 1] = 15;
            } else if (activeWeather === 'rain') {
              arr[i + 1] -= fallSpeed * spd * dt;
              arr[i] += drift * 0.85 * dt;
              if (arr[i + 1] < 0) {
                arr[i + 1] = 19 + (p % 3) * 0.65;
                arr[i] = anchorPos.x + (((p * 1.73) % 1) - 0.5) * span;
                arr[i + 2] = anchorPos.z + (((p * 3.17) % 1) - 0.5) * span;
              }
            } else {
              arr[i + 1] -= fallSpeed * spd * dt;
              arr[i] += Math.sin(tSec * 1.45 + ph) * drift * dt;
              arr[i + 2] += Math.cos(tSec * 1.15 + ph) * drift * 0.65 * dt;
              if (arr[i + 1] < 0) {
                arr[i + 1] = 19 + (p % 3) * 0.65;
              }
            }
            const dx = arr[i] - anchorPos.x;
            if (dx > halfSpan) arr[i] -= span;
            else if (dx < -halfSpan) arr[i] += span;
            const dz = arr[i + 2] - anchorPos.z;
            if (dz > halfSpan) arr[i + 2] -= span;
            else if (dz < -halfSpan) arr[i + 2] += span;
          }
          posAttr.needsUpdate = true;
        }

        // Gradual Winter Snow Accumulation (grows during 'winter', melts otherwise)
        const targetSnow = activeWeather === 'winter' ? 1 : 0;
        if (Math.abs(snowLevelRef.current - targetSnow) > 0.002) {
          const rate = targetSnow > snowLevelRef.current ? 0.18 : 0.28;
          snowLevelRef.current = THREE.MathUtils.clamp(
            snowLevelRef.current + (targetSnow > snowLevelRef.current ? rate : -rate) * dt,
            0,
            1
          );
          if (snowBlanketRef.current) {
            const sLvl = snowLevelRef.current;
            snowBlanketRef.current.visible = sLvl > 0.01;
            const sMat = snowBlanketRef.current.material as THREE.MeshStandardMaterial;
            sMat.opacity = sLvl * 0.86;
          }
        }

        // Gradual Rain Water Pooling & Ground Absorption (pools during 'rain', absorbs into ground over time)
        const targetRain = activeWeather === 'rain' ? 1 : 0;
        if (Math.abs(rainLevelRef.current - targetRain) > 0.002) {
          const rate = targetRain > rainLevelRef.current ? 0.22 : 0.15;
          rainLevelRef.current = THREE.MathUtils.clamp(
            rainLevelRef.current + (targetRain > rainLevelRef.current ? rate : -rate) * dt,
            0,
            1
          );
          if (rainPuddleRef.current) {
            const rLvl = rainLevelRef.current;
            rainPuddleRef.current.visible = rLvl > 0.01;
            rainPuddleRef.current.position.x = anchorPos.x * 0.25;
            rainPuddleRef.current.position.z = anchorPos.z * 0.25;
            const rScale = 0.45 + rLvl * 0.55;
            rainPuddleRef.current.scale.set(rScale, 1, rScale);
            const pMat = rainPuddleRef.current.material as THREE.MeshStandardMaterial;
            pMat.opacity = rLvl * 0.46;
          }
          if (groundMatRef.current) {
            groundMatRef.current.roughness = Math.max(0.18, 0.84 - rainLevelRef.current * 0.58);
          }
        }
      } catch {
        // Safe weather guard
      }

      if (starPointsRef.current && starPointsRef.current.visible) {
        starPointsRef.current.position.copy(camera.position);
        starPointsRef.current.rotation.y += 0.006 * dt;
      }

      // Endless Loop Segment Cycling
      for (const obj of curScene?.objects || []) {
        if (!obj.endlessLoop) continue;
        const primaryGroup = meshMapRef.current.get(obj.id);
        const clones = loopMeshMapRef.current.get(obj.id);
        if (!primaryGroup || !clones) continue;

        const axis = obj.loopAxis ?? 'z';
        const spacing = Math.max(
          2,
          obj.loopSegmentLength ??
            (obj.type === 'plane'
              ? 4 * Math.max(0.5, axis === 'x' ? obj.scale.x : obj.scale.z)
              : 6 * Math.max(obj.scale.x, obj.scale.z))
        );
        const scrollSpeed = rtState.isPlaying ? obj.loopScrollSpeed ?? 0 : 0;
        const treadmillOffset =
          scrollSpeed !== 0 ? (((tSec * scrollSpeed) % spacing) + spacing) % spacing : 0;
        const baseCoord = axis === 'x' ? obj.position.x : obj.position.z;
        const focusCoord = axis === 'x' ? anchorPos.x : anchorPos.z;
        const centerSnap = Math.round((focusCoord - baseCoord) / spacing) * spacing;

        const mainCoord = baseCoord + centerSnap - treadmillOffset;
        if (axis === 'x') {
          primaryGroup.position.x = mainCoord;
        } else {
          primaryGroup.position.z = mainCoord;
        }

        clones.forEach((cloneGrp, idx) => {
          const segOffset = LOOP_SEGMENT_OFFSETS[idx];
          const segCoord = mainCoord + segOffset * spacing;
          cloneGrp.position.copy(primaryGroup.position);
          if (axis === 'x') {
            cloneGrp.position.x = segCoord;
          } else {
            cloneGrp.position.z = segCoord;
          }
          cloneGrp.rotation.copy(primaryGroup.rotation);
          cloneGrp.scale.copy(primaryGroup.scale);
        });
      }

      // Frustum, LOD & Distance Culling (uses cached metaMapRef built on scene sync)
      camera.updateMatrixWorld();
      _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreenMatrix);
      const qMode = proj.settings.graphicsQuality ?? 'high';
      const maxCullDist =
        proj.settings.cullDistance ?? (qMode === 'low' ? 42 : qMode === 'medium' ? 88 : 180);
      const useLod = proj.settings.lodEnabled ?? true;
      const useChunkStream = proj.settings.chunkStreamingEnabled ?? true;
      const chunkSize = 24;
      const focusChunkX = Math.floor(anchorPos.x / chunkSize);
      const focusChunkZ = Math.floor(anchorPos.z / chunkSize);
      const activeChunkRadius = qMode === 'low' ? 1 : qMode === 'medium' ? 2 : 3;

      const selectedIdNow = useSceneStore.getState().selectedObjectId;
      const metaMap = metaMapRef.current;

      for (const [id, group] of meshMapRef.current.entries()) {
        const meta = metaMap.get(id);
        if (meta && !meta.visible) {
          group.visible = false;
          continue;
        }
        if (rtState.isPlaying && meta?.type.startsWith('camera')) {
          group.visible = false;
          continue;
        }
        if (meta?.type.startsWith('light_') || meta?.type === 'smoke_box') {
          const gizmoNodes = group.userData.__gizmoNodes as THREE.Object3D[] | undefined;
          if (gizmoNodes && group.userData.__lastGizmoPlaying !== rtState.isPlaying) {
            group.userData.__lastGizmoPlaying = rtState.isPlaying;
            for (let g = 0; g < gizmoNodes.length; g++) {
              gizmoNodes[g].visible = !rtState.isPlaying;
            }
          }
        }

        if (meta?.type === 'smoke_box') {
          const cloud =
            (group.userData.__smokeCloud as THREE.Object3D | undefined) ||
            group.getObjectByName('smoke_cloud');
          if (cloud) {
            group.userData.__smokeCloud = cloud;
            const speed = meta.smokeConfig?.speed ?? 1.0;
            const vol = Math.max(0.3, meta.scale.x * meta.scale.y * meta.scale.z);
            const sizeScale = Math.min(2.6, 0.65 + Math.cbrt(vol) * 0.45);
            const maxOpacity = Math.min(0.75, 0.25 + (meta.smokeConfig?.density ?? 1.2) * 0.22);
            for (let c = 0; c < cloud.children.length; c++) {
              const puff = cloud.children[c] as THREE.Mesh;
              const phase = Number(puff.userData.phase || 0);
              const cycle = (((tSec * 0.35 * speed + phase) % 1) + 1) % 1;
              puff.position.y = 0.25 + cycle * 1.75;
              puff.position.x = Number(puff.userData.radialX || 0) * (0.6 + cycle * 0.9);
              puff.position.z = Number(puff.userData.radialZ || 0) * (0.6 + cycle * 0.9);
              const puffScale = sizeScale * (0.5 + cycle * 0.9);
              puff.scale.setScalar(puffScale);
              const mat = puff.material as THREE.MeshStandardMaterial;
              mat.opacity = Math.sin(cycle * Math.PI) * maxOpacity;
            }
          }
        }

        if (
          (meta?.type === 'tree_3d' || meta?.type === 'grass_3d' || meta?.type === 'leaf_3d') &&
          meta.natureConfig?.windSway !== false
        ) {
          const isAutumn = activeWeather === 'autumn';
          const windSpeed =
            (meta.natureConfig?.windSpeed ?? 1.1) *
            windStrengthRef.current *
            (isAutumn ? 1.45 : 1.0);
          const sway =
            Math.sin(tSec * 1.8 * windSpeed + group.position.x * 0.7) *
            (isAutumn ? 0.095 : 0.055);
          const pitch = Math.cos(tSec * 1.3 * windSpeed) * (isAutumn ? 0.06 : 0.035);
          const windCrowns = group.userData.__windCrowns as THREE.Object3D[] | undefined;
          if (windCrowns) {
            for (let wc = 0; wc < windCrowns.length; wc++) {
              windCrowns[wc].rotation.z = sway;
              windCrowns[wc].rotation.x = pitch;
              // In Autumn, subtly thin/shed foliage canopy scale & flutter
              if (isAutumn) {
                const shedScale = 0.88 + Math.sin(tSec * 2.4 + wc) * 0.04;
                windCrowns[wc].scale.set(shedScale, 0.92, shedScale);
              } else if (windCrowns[wc].scale.x !== 1) {
                windCrowns[wc].scale.set(1, 1, 1);
              }
            }
          }
          const windGrass = group.userData.__windGrass as THREE.Object3D[] | undefined;
          if (windGrass) {
            for (let wg = 0; wg < windGrass.length; wg++) {
              windGrass[wg].rotation.z = sway * 1.6;
            }
          }
        }

        // Update Winter Snow Caps on 3D trees, houses, characters, vehicles & blocks
        const snowCaps = group.userData.__snowCaps as THREE.Mesh[] | undefined;
        if (snowCaps && snowCaps.length > 0) {
          const sLvl = snowLevelRef.current;
          const showCap = sLvl > 0.02;
          for (let sc = 0; sc < snowCaps.length; sc++) {
            const cap = snowCaps[sc];
            cap.visible = showCap;
            if (showCap) {
              cap.scale.set(0.65 + sLvl * 0.38, Math.max(0.1, sLvl), 0.65 + sLvl * 0.38);
            }
          }
        }

        // Invisible Block: visible cyan wireframe in editor, 100% invisible collider in Play Mode
        if (meta?.type === 'invisible_block_3d') {
          if (rtState.isPlaying) {
            group.visible = false;
            continue;
          }
        }

        // Volumetric 3D Cloud continuous drift & custom animation support
        if (meta?.type === 'cloud_3d') {
          for (let c = 0; c < group.children.length; c++) {
            const ch = group.children[c];
            if (ch.userData.isCloudPuff) {
              const phase = Number(ch.userData.phase || 0);
              const baseY = Number(ch.userData.baseY || 0.5);
              ch.position.y = baseY + Math.sin(tSec * 1.15 + phase) * 0.08;
            }
          }
          const isBeingDragged =
            (isDraggingGizmoRef.current && transform.object === group) ||
            directDrag?.group === group;
          if (!isBeingDragged) {
            if (meta.animationId) {
              const clip = proj.animations.find((a) => a.id === meta.animationId);
              if (clip) {
                applyAnimationClipToGroup(group, clip, tSec, meta.rotation);
                group.position.x += meta.position.x;
                group.position.y += meta.position.y;
                group.position.z += meta.position.z;
              }
            } else {
              const cloudPhase = (id.charCodeAt(id.length - 1) || 0) * 0.6;
              group.position.x = meta.position.x + Math.sin(tSec * 0.45 + cloudPhase) * 1.6;
              group.position.y = meta.position.y + Math.cos(tSec * 0.7 + cloudPhase) * 0.14;
            }
          }
        }

        // Burning Fire / Lava Asteroid continuous magma spin, flame puffs, custom anim or sky-to-ground impact blast
        if (meta?.type === 'fire_asteroid_3d') {
          const core = group.getObjectByName('asteroid_core');
          const veins = group.getObjectByName('asteroid_veins');
          const corona = group.getObjectByName('asteroid_corona') as THREE.Mesh | undefined;
          const blastRing = group.getObjectByName('asteroid_blast_ring') as THREE.Mesh | undefined;
          if (core) {
            core.rotation.x = tSec * 1.4;
            core.rotation.y = tSec * 1.9;
          }
          if (veins) {
            veins.rotation.x = -tSec * 1.1;
            veins.rotation.z = tSec * 1.6;
          }
          if (corona) {
            const pulse = 1.0 + Math.sin(tSec * 6.5) * 0.12;
            corona.scale.setScalar(pulse);
          }
          for (let c = 0; c < group.children.length; c++) {
            const ch = group.children[c];
            if (ch.userData.isFlamePuff) {
              const phase = Number(ch.userData.phase || 0);
              const orbitAng = Number(ch.userData.orbitAngle || 0) + tSec * 3.2;
              const rad = 0.72 + Math.sin(tSec * 4.0 + phase) * 0.16;
              ch.position.x = Math.cos(orbitAng) * rad;
              ch.position.z = Math.sin(orbitAng) * rad;
              ch.position.y = 0.9 + ((tSec * 1.8 + phase) % 1) * 1.1;
            }
          }

          const isBeingDragged =
            (isDraggingGizmoRef.current && transform.object === group) ||
            directDrag?.group === group;

          if (!isBeingDragged && !rtState.isPlaying) {
            if (meta.animationId) {
              const clip = proj.animations.find((a) => a.id === meta.animationId);
              if (clip) {
                applyAnimationClipToGroup(group, clip, tSec, meta.rotation);
                group.position.x += meta.position.x;
                group.position.y += meta.position.y;
                group.position.z += meta.position.z;
              }
              if (blastRing) blastRing.visible = false;
            } else {
              // Default continuous sky-to-ground meteor fall preview cycle
              const startY = Math.max(4.5, meta.position.y || 7.5);
              const cycleSec = 2.8;
              const phaseT = (tSec % cycleSec) / cycleSec;
              if (phaseT < 0.72) {
                const fallFrac = phaseT / 0.72;
                group.position.y = startY * (1 - fallFrac * fallFrac);
                if (blastRing) blastRing.visible = false;
              } else {
                const blastFrac = (phaseT - 0.72) / 0.28;
                group.position.y = 0.05;
                if (blastRing) {
                  blastRing.visible = true;
                  const ringScale = 0.6 + blastFrac * 3.2;
                  blastRing.scale.set(ringScale, ringScale, 1);
                  const bMat = blastRing.material as THREE.MeshBasicMaterial;
                  bMat.opacity = Math.max(0, (1 - blastFrac) * 0.95);
                }
              }
            }
          } else if (rtState.isPlaying && blastRing) {
            const nearGround = group.position.y <= 0.65 && !meta.animationId;
            blastRing.visible = nearGround;
            if (nearGround) {
              const pulseRing = 1.2 + ((tSec * 4.5) % 2.4);
              blastRing.scale.set(pulseRing, pulseRing, 1);
              const bMat = blastRing.material as THREE.MeshBasicMaterial;
              bMat.opacity = Math.max(0.15, 1 - (pulseRing - 1.2) / 2.4);
            }
          }
        }

        group.getWorldPosition(_worldPos);

        const isWorldFixed =
          Boolean(meta?.endlessLoop) ||
          Boolean(meta?.type.startsWith('light')) ||
          Boolean(meta?.type.startsWith('camera')) ||
          id === selectedIdNow;
        if (useChunkStream && !isWorldFixed) {
          const objCx = Math.floor(_worldPos.x / chunkSize);
          const objCz = Math.floor(_worldPos.z / chunkSize);
          if (
            Math.abs(objCx - focusChunkX) > activeChunkRadius ||
            Math.abs(objCz - focusChunkZ) > activeChunkRadius
          ) {
            group.visible = false;
            continue;
          }
        }

        const dist = camera.position.distanceTo(_worldPos);
        const withinDist = dist <= maxCullDist;
        const inView = dist < 16 || _frustum.containsPoint(_worldPos);
        const visibleNow = Boolean(
          withinDist && (inView || meta?.endlessLoop || id === selectedIdNow)
        );
        group.visible = visibleNow;

        if (visibleNow && useLod) {
          const isMidOrFar = dist > 26;
          const hideDetails = dist > 34;
          const allowCastShadow = !isMidOrFar && !isSoftwareGl && qMode !== 'low';

          if (group.userData.__lodMidOrFar !== isMidOrFar) {
            group.userData.__lodMidOrFar = isMidOrFar;
            const contactShadows = group.userData.__contactShadows as THREE.Mesh[] | undefined;
            if (contactShadows) {
              for (let cs = 0; cs < contactShadows.length; cs++) {
                contactShadows[cs].visible = !isMidOrFar;
              }
            }
          }

          if (group.userData.__lodHideDetails !== hideDetails) {
            group.userData.__lodHideDetails = hideDetails;
            const detailNodes = group.userData.__detailNodes as THREE.Mesh[] | undefined;
            if (detailNodes) {
              for (let dn = 0; dn < detailNodes.length; dn++) {
                detailNodes[dn].visible = !hideDetails;
              }
            }
          }

          if (group.userData.__lodCastShadow !== allowCastShadow) {
            group.userData.__lodCastShadow = allowCastShadow;
            const shadowMeshes = group.userData.__shadowMeshes as THREE.Mesh[] | undefined;
            if (shadowMeshes) {
              for (let sm = 0; sm < shadowMeshes.length; sm++) {
                shadowMeshes[sm].castShadow = allowCastShadow;
              }
            }
          }
        }
      }

      // Frame-batched raycast & weightless damped 3D object dragging
      if (directDrag && directDrag.moved) {
        if (directDrag.hasPendingPointer) {
          directDrag.hasPendingPointer = false;
          updateNormalizedPointer(directDrag.pendingClientX, directDrag.pendingClientY);
          raycaster.setFromCamera(pointer, camera);
          if (raycaster.ray.intersectPlane(dragPlane, dragHitPoint)) {
            const snap = proj.settings.gridSnap;
            const step = proj.settings.snapStep || 0.5;
            let nextX = dragHitPoint.x + directDrag.offsetX;
            let nextZ = dragHitPoint.z + directDrag.offsetZ;
            if (snap) {
              nextX = Math.round(nextX / step) * step;
              nextZ = Math.round(nextZ / step) * step;
            }
            directDrag.targetX = nextX;
            directDrag.targetZ = nextZ;
          }
        }
        const dampAlpha = isSoftwareGl ? 1 : 1 - Math.exp(-34 * dt);
        const curX = directDrag.group.position.x;
        const curZ = directDrag.group.position.z;
        const diffX = directDrag.targetX - curX;
        const diffZ = directDrag.targetZ - curZ;
        if (Math.abs(diffX) < 0.0015 && Math.abs(diffZ) < 0.0015) {
          directDrag.group.position.x = directDrag.targetX;
          directDrag.group.position.z = directDrag.targetZ;
          directDrag.settling = false;
        } else {
          directDrag.group.position.x = curX + diffX * dampAlpha;
          directDrag.group.position.z = curZ + diffZ * dampAlpha;
          directDrag.settling = true;
        }
        syncDraggedLightAndBox(directDrag.group);
      }

      if (selectionBoxHelperRef.current && !rtState.isPlaying) {
        selectionBoxHelperRef.current.update();
      }

      orbit.update();
      renderer.render(scene, camera);

      const keepRunning =
        rtState.isPlaying ||
        rtState.animationPlaying ||
        weatherModeRef.current !== 'none' ||
        hasAnimatedObjectsRef.current ||
        Boolean(skyDomeRef.current?.visible) ||
        isDraggingGizmoRef.current ||
        Boolean(directDrag?.settling) ||
        camTransitionRef.current !== null ||
        now < orbitSettleUntilRef.current;

      if (keepRunning) {
        scheduleNextFrame();
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDownCapture, { capture: true });
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      for (const [, grp] of meshMapRef.current.entries()) {
        scene.remove(grp);
        disposeObjectHierarchy(grp);
      }
      meshMapRef.current.clear();
      objectSigMapRef.current.clear();
      for (const [, clones] of loopMeshMapRef.current.entries()) {
        clones.forEach((c) => {
          scene.remove(c);
          disposeObjectHierarchy(c);
        });
      }
      loopMeshMapRef.current.clear();
      if (skyTextureRef.current) {
        skyTextureRef.current.tex.dispose();
        skyTextureRef.current = null;
      }
      envRT.dispose();
      skyDomeGeo.dispose();
      skyDomeMat.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      groundTex.dispose();
      weatherGeo.dispose();
      weatherMat.dispose();
      weatherTex.dispose();
      starGeo.dispose();
      starMat.dispose();
      orbit.dispose();
      transform.dispose();
      reflectorMapRef.current.forEach((r) => r.dispose());
      reflectorMapRef.current.clear();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // 1) Sync Lighting, Atmospheric Sky Dome, Seasons, Celestial Meshes, Stars, Weather, Grid, Axes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (gridRef.current) gridRef.current.visible = showGrid;
    if (axesRef.current) axesRef.current.visible = showAxes;

    const lighting = activeScene.lightingSettings;
    const atmo = resolveEffectiveAtmosphere(lighting);
    windStrengthRef.current = atmo.windStrength;

    // Custom Uploaded Sky Photo vs Procedural Atmospheric Sky Dome
    const customSkyUrl = lighting.skyCustomImageUrl;
    const hasCustomSky = Boolean(
      customSkyUrl && securityGuardService.validateImageSource(customSkyUrl).allowed
    );

    if (hasCustomSky && customSkyUrl) {
      if (skyDomeRef.current) skyDomeRef.current.visible = false;
      if (skyTextureRef.current?.url === customSkyUrl) {
        scene.background = skyTextureRef.current.tex;
      } else {
        const loader = new THREE.TextureLoader();
        loader.load(customSkyUrl, (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          tex.colorSpace = THREE.SRGBColorSpace;
          if (skyTextureRef.current && skyTextureRef.current.url !== customSkyUrl) {
            skyTextureRef.current.tex.dispose();
          }
          skyTextureRef.current = { url: customSkyUrl, tex };
          if (sceneRef.current) {
            sceneRef.current.background = tex;
            requestRenderRef.current();
          }
        });
      }
    } else {
      if (skyTextureRef.current) {
        skyTextureRef.current.tex.dispose();
        skyTextureRef.current = null;
      }
      scene.background = new THREE.Color(atmo.horizonColor);
      if (skyDomeRef.current && skyMatRef.current) {
        skyDomeRef.current.visible = true;
        const u = skyMatRef.current.uniforms;
        u.uZenithColor.value.set(atmo.zenithColor);
        u.uHorizonColor.value.set(atmo.horizonColor);
        u.uNadirColor.value.set(atmo.nadirColor);
        u.uSunColor.value.set(atmo.sunColor);
        u.uCloudColor.value.set(atmo.cloudColor);
        u.uCloudOpacity.value = isSoftwareGlRef.current ? atmo.cloudOpacity * 0.7 : atmo.cloudOpacity;
        u.uWindSpeed.value = atmo.windStrength;
        u.uIsNight.value = atmo.isNight ? 1.0 : 0.0;
      }
    }

    // Update Celestial Sun/Moon angle & synchronized directional shadow light
    const elevRad = THREE.MathUtils.degToRad(atmo.sunElevationDeg);
    const azimRad = THREE.MathUtils.degToRad(atmo.sunAzimuthDeg);
    const dirX = Math.cos(elevRad) * Math.sin(azimRad);
    const dirY = Math.sin(elevRad);
    const dirZ = -Math.cos(elevRad) * Math.cos(azimRad);

    sunOffsetRef.current.set(dirX * 32, Math.max(8, dirY * 32), dirZ * 32);
    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uSunDir.value.set(dirX, dirY, dirZ).normalize();
    }

    scene.fog = new THREE.FogExp2(atmo.fogColor, atmo.fogDensity);
    if (sunRef.current) {
      sunRef.current.intensity = atmo.sunIntensity;
      sunRef.current.color.set(atmo.sunColor);
    }
    if (hemiRef.current) {
      hemiRef.current.color.set(atmo.hemiSkyColor);
      hemiRef.current.groundColor.set(atmo.hemiGroundColor);
      hemiRef.current.intensity = atmo.ambientIntensity;
    }
    if (rimRef.current) {
      rimRef.current.color.set(atmo.rimColor);
      rimRef.current.intensity = atmo.rimIntensity;
    }
    if (groundMatRef.current) {
      groundMatRef.current.color.set(atmo.groundTint);
      groundMatRef.current.roughness = atmo.groundRoughness;
    }
    if (rendererRef.current) {
      rendererRef.current.toneMappingExposure = atmo.exposure;
      const maxDprNow = typeof window !== 'undefined' && window.innerWidth < 768 ? 1.15 : 1.5;
      const targetPR = isSoftwareGlRef.current
        ? 1
        : graphicsQuality === 'low'
        ? 0.75
        : graphicsQuality === 'medium'
        ? 1
        : Math.min(window.devicePixelRatio || 1, maxDprNow);
      rendererRef.current.setPixelRatio(targetPR);
      rendererRef.current.shadowMap.enabled =
        !isSoftwareGlRef.current && graphicsQuality !== 'low';
    }

    if (celestialSunRef.current) {
      const showSun = !hasCustomSky && !atmo.isNight;
      celestialSunRef.current.visible = showSun;
      if (showSun) {
        celestialSunRef.current.position.set(dirX * 82, Math.max(12, dirY * 82), dirZ * 82);
        const sunCore = celestialSunRef.current.getObjectByName('__sky_sun_core') as
          | THREE.Mesh
          | undefined;
        if (sunCore) {
          (sunCore.material as THREE.MeshBasicMaterial).color.set(
            atmo.isEvening ? '#FB923C' : atmo.sunColor
          );
        }
      }
    }

    if (celestialMoonRef.current) {
      const showMoon = !hasCustomSky && atmo.isNight;
      celestialMoonRef.current.visible = showMoon;
      if (showMoon) {
        celestialMoonRef.current.position.set(dirX * 76, Math.max(22, dirY * 76), dirZ * 76);
      }
    }

    if (starPointsRef.current) {
      starPointsRef.current.visible = Boolean(!hasCustomSky && atmo.showStars);
    }

    if (weatherPointsRef.current) {
      const weatherId = atmo.weather.id;
      weatherModeRef.current = weatherId;
      const wDef = resolveWeatherPreset(weatherId);
      const maxParticles = isSoftwareGlRef.current
        ? 120
        : graphicsQuality === 'low'
        ? 160
        : graphicsQuality === 'medium'
        ? 260
        : 360;
      weatherPointsRef.current.geometry.setDrawRange(0, maxParticles);
      if (weatherId !== 'none' && wDef) {
        weatherPointsRef.current.visible = true;
        const mat = weatherPointsRef.current.material as THREE.PointsMaterial;
        mat.color.set(wDef.particleColor);
        mat.size = wDef.particleSize;
        mat.needsUpdate = true;
      } else {
        weatherPointsRef.current.visible = false;
      }
    }
    requestRenderRef.current();
  }, [activeScene.lightingSettings, showGrid, showAxes, graphicsQuality]);

  // 2) Structural-Diffing Sync of 3D Objects, Dynamic Lights, Mirrors & Endless Loops (Zero Drag Lag)
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (!resources3DEnabled) {
      transformRef.current?.detach();
      for (const [, group] of meshMapRef.current.entries()) {
        scene.remove(group);
        disposeObjectHierarchy(group);
      }
      meshMapRef.current.clear();
      objectSigMapRef.current.clear();
      for (const [, clones] of loopMeshMapRef.current.entries()) {
        clones.forEach((c) => {
          scene.remove(c);
          disposeObjectHierarchy(c);
        });
      }
      loopMeshMapRef.current.clear();
      for (const [, lightEntry] of sceneLightMapRef.current.entries()) {
        if (lightEntry instanceof THREE.Light) scene.remove(lightEntry);
        else {
          scene.remove(lightEntry.light);
          if (lightEntry.target) scene.remove(lightEntry.target);
        }
      }
      sceneLightMapRef.current.clear();
      reflectorMapRef.current.forEach((r) => {
        r.parent?.remove(r);
        r.dispose();
      });
      reflectorMapRef.current.clear();
      if (weatherPointsRef.current) weatherPointsRef.current.visible = false;
      return;
    }

    const renderObjects = isPlaying
      ? runtimeManager.getRenderableObjects(activeScene.objects)
      : activeScene.objects;

    const active3DObjects = renderObjects.filter((o) => !isExcludedFrom3D(o));
    const currentIds = new Set(active3DObjects.map((o) => o.id));

    // Remove deleted / switched-out objects cleanly
    for (const [id, group] of meshMapRef.current.entries()) {
      if (!currentIds.has(id)) {
        if (transformRef.current?.object === group) {
          transformRef.current.detach();
        }
        scene.remove(group);
        disposeObjectHierarchy(group);
        meshMapRef.current.delete(id);
        objectSigMapRef.current.delete(id);

        const lightEntry = sceneLightMapRef.current.get(id);
        if (lightEntry) {
          if (lightEntry instanceof THREE.Light) {
            scene.remove(lightEntry);
          } else {
            scene.remove(lightEntry.light);
            if (lightEntry.target) scene.remove(lightEntry.target);
          }
          sceneLightMapRef.current.delete(id);
        }

        const oldRefl = reflectorMapRef.current.get(id);
        if (oldRefl) {
          oldRefl.parent?.remove(oldRefl);
          oldRefl.dispose();
          reflectorMapRef.current.delete(id);
        }
      }
    }

    // Remove stale loop clones
    for (const [id, clones] of loopMeshMapRef.current.entries()) {
      const owner = active3DObjects.find((o) => o.id === id);
      if (!currentIds.has(id) || !owner?.endlessLoop || !owner.visible) {
        clones.forEach((c) => {
          scene.remove(c);
          disposeObjectHierarchy(c);
        });
        loopMeshMapRef.current.delete(id);
      }
    }

    for (const obj of active3DObjects) {
      const nextSig = getStructuralSignature(obj, graphicsQuality);
      const prevSig = objectSigMapRef.current.get(obj.id);
      const existing = meshMapRef.current.get(obj.id);

      if (existing && prevSig === nextSig) {
        // Fast transform-only sync (does NOT destroy meshes, mirrors, lights, or detach gizmo!)
        if (!isDraggingGizmoRef.current || transformRef.current?.object !== existing) {
          existing.position.set(obj.position.x, obj.position.y, obj.position.z);
          existing.rotation.set(
            THREE.MathUtils.degToRad(obj.rotation.x),
            THREE.MathUtils.degToRad(obj.rotation.y),
            THREE.MathUtils.degToRad(obj.rotation.z)
          );
          existing.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
        }

        const lightEntry = sceneLightMapRef.current.get(obj.id);
        if (lightEntry) {
          const lc = obj.lightConfig;
          if (lightEntry instanceof THREE.Light) {
            lightEntry.position.set(obj.position.x, obj.position.y, obj.position.z);
            if (lc) {
              lightEntry.color.set(lc.color);
              lightEntry.intensity = obj.type === 'light_point' ? lc.intensity * 3.5 : lc.intensity;
            }
          } else {
            lightEntry.light.position.set(obj.position.x, obj.position.y, obj.position.z);
            if (lc) {
              lightEntry.light.color.set(lc.color);
              lightEntry.light.intensity =
                obj.type === 'light_spot' ? lc.intensity * 4.5 : lc.intensity * 1.4;
            }
            if (lightEntry.target) {
              _dirVec.set(0, -6, -8).applyEuler(existing.rotation);
              lightEntry.target.position.copy(lightEntry.light.position).add(_dirVec);
              lightEntry.target.updateMatrixWorld();
            }
          }
        }
        continue;
      }

      // Full rebuild only for new objects or structural/material changes
      const wasAttached = Boolean(existing && transformRef.current?.object === existing);
      if (existing) {
        if (wasAttached) transformRef.current?.detach();
        scene.remove(existing);
        disposeObjectHierarchy(existing);
      }

      const oldLight = sceneLightMapRef.current.get(obj.id);
      if (oldLight) {
        if (oldLight instanceof THREE.Light) scene.remove(oldLight);
        else {
          scene.remove(oldLight.light);
          if (oldLight.target) scene.remove(oldLight.target);
        }
        sceneLightMapRef.current.delete(obj.id);
      }

      const oldRefl = reflectorMapRef.current.get(obj.id);
      if (oldRefl) {
        oldRefl.parent?.remove(oldRefl);
        oldRefl.dispose();
        reflectorMapRef.current.delete(obj.id);
      }

      const next = buildProceduralObject3D(obj);
      // Cache child node references once at build time to eliminate per-frame traverse() overhead
      const gizmoNodes: THREE.Object3D[] = [];
      const windCrowns: THREE.Object3D[] = [];
      const windGrass: THREE.Object3D[] = [];
      const contactShadows: THREE.Mesh[] = [];
      const detailNodes: THREE.Mesh[] = [];
      const shadowMeshes: THREE.Mesh[] = [];
      const snowCaps: THREE.Mesh[] = [];
      next.traverse((ch) => {
        if (ch.userData.isGizmo) gizmoNodes.push(ch);
        if (ch.userData.isWindCrown) windCrowns.push(ch);
        if (ch.userData.isWindGrass) windGrass.push(ch);
        if (ch instanceof THREE.Mesh) {
          if (ch.userData.isSnowCap) {
            snowCaps.push(ch);
          } else if (ch.name === 'contact_shadow') {
            contactShadows.push(ch);
          } else if (ch.userData.isDetail) {
            detailNodes.push(ch);
          } else if (
            !ch.userData.isGizmo &&
            !ch.userData.isSmokeCloud &&
            !ch.parent?.userData.isSmokeCloud
          ) {
            shadowMeshes.push(ch);
          }
        }
      });
      next.userData.__gizmoNodes = gizmoNodes;
      next.userData.__windCrowns = windCrowns;
      next.userData.__windGrass = windGrass;
      next.userData.__contactShadows = contactShadows;
      next.userData.__detailNodes = detailNodes;
      next.userData.__shadowMeshes = shadowMeshes;
      next.userData.__snowCaps = snowCaps;

      if (isPlaying && obj.type.startsWith('camera')) {
        next.visible = false;
      }

      if (
        obj.type === 'mirror_3d' &&
        obj.visible &&
        !isSoftwareGlRef.current &&
        graphicsQuality !== 'low'
      ) {
        const placeholder = next.getObjectByName('mirror_surface');
        if (placeholder) {
          const mirrorGeo = new THREE.PlaneGeometry(2.96, 1.96);
          const refl = new Reflector(mirrorGeo, {
            clipBias: 0.003,
            textureWidth: graphicsQuality === 'high' ? 512 : 256,
            textureHeight: graphicsQuality === 'high' ? 512 : 256,
            color: new THREE.Color(obj.mirrorConfig?.tint || '#CBD5E1').getHex(),
          });
          refl.position.copy(placeholder.position);
          next.remove(placeholder);
          next.add(refl);
          reflectorMapRef.current.set(obj.id, refl);
        }
      }

      scene.add(next);
      meshMapRef.current.set(obj.id, next);
      objectSigMapRef.current.set(obj.id, nextSig);

      if (wasAttached && !isPlaying && transformRef.current) {
        transformRef.current.attach(next);
      }

      if (obj.visible && obj.lightConfig) {
        const lc = obj.lightConfig;
        const allowShadow = Boolean(
          lc.castShadow !== false && !isSoftwareGlRef.current && graphicsQuality !== 'low'
        );
        if (obj.type === 'light_directional') {
          const dl = new THREE.DirectionalLight(lc.color, lc.intensity * 1.4);
          dl.position.set(obj.position.x, obj.position.y, obj.position.z);
          dl.castShadow = allowShadow;
          dl.shadow.mapSize.set(1024, 1024);
          dl.shadow.camera.left = -20;
          dl.shadow.camera.right = 20;
          dl.shadow.camera.top = 20;
          dl.shadow.camera.bottom = -20;
          dl.shadow.camera.near = 0.5;
          dl.shadow.camera.far = 75;
          dl.shadow.bias = -0.0004;
          dl.shadow.normalBias = 0.02;
          const targetObj = new THREE.Object3D();
          const dir = new THREE.Vector3(0, -6, -8).applyEuler(next.rotation);
          targetObj.position.copy(dl.position).add(dir);
          scene.add(targetObj);
          targetObj.updateMatrixWorld();
          dl.target = targetObj;
          scene.add(dl);
          sceneLightMapRef.current.set(obj.id, { light: dl, target: targetObj });
        } else if (obj.type === 'light_point') {
          const pl = new THREE.PointLight(lc.color, lc.intensity * 3.5, lc.distance ?? 24, 1.4);
          pl.position.set(obj.position.x, obj.position.y, obj.position.z);
          pl.castShadow = allowShadow;
          pl.shadow.mapSize.set(512, 512);
          pl.shadow.bias = -0.0008;
          scene.add(pl);
          sceneLightMapRef.current.set(obj.id, pl);
        } else if (obj.type === 'light_spot') {
          const sl = new THREE.SpotLight(
            lc.color,
            lc.intensity * 4.5,
            lc.distance ?? 28,
            THREE.MathUtils.degToRad(lc.angle ?? 38),
            0.32,
            1.2
          );
          sl.position.set(obj.position.x, obj.position.y, obj.position.z);
          sl.castShadow = allowShadow;
          sl.shadow.mapSize.set(1024, 1024);
          sl.shadow.bias = -0.0004;
          const targetObj = new THREE.Object3D();
          const dir = new THREE.Vector3(0, -6, -8).applyEuler(next.rotation);
          targetObj.position.copy(sl.position).add(dir);
          scene.add(targetObj);
          targetObj.updateMatrixWorld();
          sl.target = targetObj;
          scene.add(sl);
          sceneLightMapRef.current.set(obj.id, { light: sl, target: targetObj });
        } else if (obj.type === 'light_ambient') {
          const al = new THREE.AmbientLight(lc.color, lc.intensity);
          scene.add(al);
          sceneLightMapRef.current.set(obj.id, al);
        } else if (obj.type === 'light_hemi') {
          const hl = new THREE.HemisphereLight(lc.color, '#1e293b', lc.intensity);
          scene.add(hl);
          sceneLightMapRef.current.set(obj.id, hl);
        }
      }

      const prevClones = loopMeshMapRef.current.get(obj.id);
      if (prevClones) {
        prevClones.forEach((c) => {
          scene.remove(c);
          disposeObjectHierarchy(c);
        });
        loopMeshMapRef.current.delete(obj.id);
      }
      if (obj.endlessLoop && obj.visible) {
        const clones: THREE.Group[] = [];
        for (const offsetIdx of LOOP_SEGMENT_OFFSETS) {
          const cloneGrp = buildProceduralObject3D(obj);
          cloneGrp.name = `${obj.name}_LoopSeg_${offsetIdx}`;
          delete cloneGrp.userData.objectId;
          scene.add(cloneGrp);
          clones.push(cloneGrp);
        }
        loopMeshMapRef.current.set(obj.id, clones);
      }
    }

    // Cache metaMap & animation activity flag outside hot render loop
    const nextMetaMap = metaMapRef.current;
    nextMetaMap.clear();
    let hasAnim = false;
    for (let i = 0; i < activeScene.objects.length; i++) {
      const o = activeScene.objects[i];
      nextMetaMap.set(o.id, o);
      if (
        o.visible &&
        (o.type === 'smoke_box' ||
          o.type === 'cloud_3d' ||
          o.type === 'fire_asteroid_3d' ||
          Boolean(o.animationId) ||
          ((o.type === 'tree_3d' || o.type === 'grass_3d' || o.type === 'leaf_3d') &&
            o.natureConfig?.windSway !== false))
      ) {
        hasAnim = true;
      }
    }
    hasAnimatedObjectsRef.current = hasAnim;
    requestRenderRef.current();
  }, [
    activeScene.objects,
    isPlaying,
    runtimeObjectVersion,
    graphicsQuality,
    resources3DEnabled,
  ]);

  // 3) Sync TransformControls, World-Space BoxHelper Selection Overlay & Rigging
  useEffect(() => {
    const scene = sceneRef.current;
    const transform = transformRef.current;
    if (!scene || !transform) return;

    if (selectionHelperRef.current) {
      selectionHelperRef.current.parent?.remove(selectionHelperRef.current);
      selectionHelperRef.current = null;
    }
    if (selectionBoxHelperRef.current) {
      scene.remove(selectionBoxHelperRef.current);
      selectionBoxHelperRef.current.dispose();
      selectionBoxHelperRef.current = null;
    }

    if (isPlaying || !selectedObjectId) {
      transform.detach();
      return;
    }

    const targetGroup = meshMapRef.current.get(selectedObjectId);
    const obj = activeScene.objects.find((o) => o.id === selectedObjectId);
    if (!targetGroup || !obj || obj.hudLayout || isExcludedFrom3D(obj)) {
      transform.detach();
      return;
    }

    transform.setMode(
      activeTool3D === 'move'
        ? 'translate'
        : activeTool3D === 'rotate'
        ? 'rotate'
        : 'scale'
    );
    transform.attach(targetGroup);

    if (selectionMode3D === 'object') {
      const box = new THREE.BoxHelper(targetGroup, 0xf59e0b);
      disableRaycasting(box);
      scene.add(box);
      selectionBoxHelperRef.current = box;

      if (obj.showRigging || editorView === 'animation') {
        const rig = buildRigOverlay(targetGroup);
        targetGroup.add(rig);
        selectionHelperRef.current = rig;
      }
    } else {
      const overlay = buildSelectionOverlay(targetGroup, selectionMode3D);
      if (obj.showRigging || editorView === 'animation') {
        overlay.add(buildRigOverlay(targetGroup));
      }
      targetGroup.add(overlay);
      selectionHelperRef.current = overlay;
    }
    requestRenderRef.current();
  }, [selectedObjectId, activeTool3D, selectionMode3D, isPlaying, activeScene.objects, editorView]);

  // Sync Animation Studio scrubber preview when not in Play Mode
  useEffect(() => {
    if (isPlaying || editorView !== 'animation' || !animationTargetId) return;
    const group = meshMapRef.current.get(animationTargetId);
    const obj = activeScene.objects.find((o) => o.id === animationTargetId);
    if (!group || !obj) return;

    resetRigPose(group);
    const clip = animations.find((a) => a.id === activeAnimationClipId);
    if (clip) {
      applyAnimationClipToGroup(group, clip, animationTime, obj.rotation);
    }
    requestRenderRef.current();
  }, [
    isPlaying,
    editorView,
    animationTargetId,
    activeAnimationClipId,
    animationTime,
    animations,
    activeScene.objects,
  ]);

  // Smooth Camera Preset Transition Trigger (3/4 Orbit, Cinematic, Top Down, Side View, Front)
  useEffect(() => {
    if (cameraPresetNonce === 0 || !cameraPresetTarget) return;
    const preset = CAMERA_PRESETS.find((p) => p.id === cameraPresetTarget);
    if (!preset) return;
    const selObj = selectedObjectId ? meshMapRef.current.get(selectedObjectId) : null;
    const focusOffset = selObj ? selObj.position : new THREE.Vector3(0, 0, 0);
    camTransitionRef.current = {
      targetPos: new THREE.Vector3(
        focusOffset.x + preset.position[0],
        Math.max(0.5, preset.position[1]),
        focusOffset.z + preset.position[2]
      ),
      targetLook: new THREE.Vector3(
        focusOffset.x + preset.target[0],
        preset.target[1],
        focusOffset.z + preset.target[2]
      ),
      targetFov: preset.fov,
    };
    requestRenderRef.current();
  }, [cameraPresetNonce, cameraPresetTarget]);

  const handleEnvDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('application/firescript-3d-env')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleEnvDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const kind = e.dataTransfer.getData('application/firescript-3d-env');
    if (!kind || isPlaying) return;
    e.preventDefault();

    const sceneStore = useSceneStore.getState();
    const lighting = sceneStore.getActiveScene().lightingSettings;
    if (kind === 'sky') {
      const targetPreset =
        lighting.skyPreset === 'studio_slate'
          ? resolveSkyPreset('day')!
          : resolveSkyPreset(lighting.skyPreset) || resolveSkyPreset('day')!;
      sceneStore.updateSceneLighting(buildLightingPatchForSky(targetPreset));
      useRuntimeStore.getState().showToast(`3D Sky "${targetPreset.label}" enabled · Long-press Sky to change preset`);
    } else if (kind === 'weather') {
      const targetWeatherId =
        lighting.weatherPreset && lighting.weatherPreset !== 'none'
          ? lighting.weatherPreset
          : 'rain';
      const wDef = resolveWeatherPreset(targetWeatherId)!;
      sceneStore.updateSceneLighting({
        weatherEnabled: true,
        weatherPreset: wDef.id,
        fogDensity: Math.max(lighting.fogDensity || 0.014, 0.014 + wDef.fogBoost),
      });
      if (lighting.weatherSoundEnabled !== false) {
        audioService.startWeatherAmbience(wDef.id);
      }
      useRuntimeStore.getState().showToast(`Weather "${wDef.label}" activated · Long-press Weather to customize`);
    }
  };

  return (
    <div
      ref={mountRef}
      onDragOver={handleEnvDragOver}
      onDrop={handleEnvDrop}
      className="absolute inset-0 w-full h-full select-none"
    >
      {!resources3DEnabled && (
        <div className="absolute inset-0 z-20 bg-[#0B0D12]/90 flex flex-col items-center justify-center p-6 text-center space-y-3">
          <div className="text-sm font-semibold text-white">3D Resources Paused (Performance Mode)</div>
          <p className="text-xs text-slate-400 max-w-sm">
            3D meshes, lights, mirrors, and particle resources are cleared from active memory to eliminate lag on low-end devices.
          </p>
          <button
            type="button"
            onClick={() => updateEngineSettings({ resources3DEnabled: true })}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
          >
            Enable 3D Resources
          </button>
        </div>
      )}
      {!isPlaying && selectedObjectId && (() => {
        const selObj = activeScene.objects.find((o) => o.id === selectedObjectId);
        if (!selObj || isExcludedFrom3D(selObj)) return null;
        const liveX =
          liveHudReadout?.id === selObj.id
            ? liveHudReadout.x
            : Number((selObj.position?.x || 0).toFixed(2));
        const liveY =
          liveHudReadout?.id === selObj.id
            ? liveHudReadout.y
            : Number((selObj.position?.y || 0).toFixed(2));
        const liveZ =
          liveHudReadout?.id === selObj.id
            ? liveHudReadout.z
            : Number((selObj.position?.z || 0).toFixed(2));
        const liveDeg =
          liveHudReadout?.id === selObj.id
            ? liveHudReadout.deg
            : Number((selObj.rotation?.y || 0).toFixed(1));
        return (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0F172A]/95 border border-amber-500/50 shadow-2xl text-xs text-white pointer-events-auto">
            <span className="font-bold text-amber-300 truncate max-w-[130px]">{selObj.name}</span>
            <span className="text-slate-300 font-mono-code">
              X: <strong className="text-cyan-300">{liveX}</strong> · Y:{' '}
              <strong className="text-cyan-300">{liveY}</strong> · Z:{' '}
              <strong className="text-cyan-300">{liveZ}</strong> · Angle:{' '}
              <strong className="text-amber-300">{liveDeg}°</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                try {
                  const nextDeg = Number((((selObj.rotation?.y || 0) - 15) % 360).toFixed(1));
                  useSceneStore.getState().updateObjectTransform(
                    selObj.id,
                    { rotation: { ...selObj.rotation, y: nextDeg } },
                    true
                  );
                  setLiveHudReadout({
                    id: selObj.id,
                    name: selObj.name,
                    x: liveX,
                    y: liveY,
                    z: liveZ,
                    deg: nextDeg,
                  });
                  requestRenderRef.current();
                } catch {
                  // ignore
                }
              }}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold border border-slate-600"
              title="Rotate -15 degrees"
            >
              -15°
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  const nextDeg = Number((((selObj.rotation?.y || 0) + 15) % 360).toFixed(1));
                  useSceneStore.getState().updateObjectTransform(
                    selObj.id,
                    { rotation: { ...selObj.rotation, y: nextDeg } },
                    true
                  );
                  setLiveHudReadout({
                    id: selObj.id,
                    name: selObj.name,
                    x: liveX,
                    y: liveY,
                    z: liveZ,
                    deg: nextDeg,
                  });
                  requestRenderRef.current();
                } catch {
                  // ignore
                }
              }}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold border border-slate-600"
              title="Rotate +15 degrees"
            >
              +15°
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  const deletedName = selObj.name;
                  useSceneStore.getState().deleteObject(selObj.id);
                  setLiveHudReadout(null);
                  useRuntimeStore.getState().showToast(`Deleted "${deletedName}" from 3D scene.`);
                  requestRenderRef.current();
                } catch {
                  // ignore
                }
              }}
              className="px-2 py-0.5 rounded bg-rose-600/90 hover:bg-rose-500 text-white text-[10px] font-bold border border-rose-400/50"
              title="Delete selected 3D object"
            >
              Delete
            </button>
          </div>
        );
      })()}
    </div>
  );
});

