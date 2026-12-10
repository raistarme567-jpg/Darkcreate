import React, { useEffect, useRef } from 'react';
import { runtimeManager } from '../../engine/RuntimeManager';
import { resolveEffectiveAtmosphere } from '../../services/EnvironmentPresets';
import { securityGuardService } from '../../services/SecurityGuardService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { ObjectType } from '../../types/object';

const STRICT_3D_TYPES = new Set<ObjectType>([
  'cube',
  'sphere',
  'plane',
  'character_3d',
  'enemy_3d',
  'environment_3d',
  'model_3d',
  'text_3d',
  'media_3d',
  'camera_main',
  'camera_3d',
  'camera_loop',
  'light_directional',
  'light_point',
  'light_spot',
  'light_ambient',
  'light_hemi',
  'mirror_3d',
  'smoke_box',
  'tree_3d',
  'grass_3d',
  'leaf_3d',
  'box_3d',
  'road_3d',
  'jump_pad_3d',
  'house_3d',
  'car_3d',
  'bike_3d',
  'capsule_3d',
  'invisible_block_3d',
  'cloud_3d',
  'fire_asteroid_3d',
]);

function isStrict2DCanvasObject(type: ObjectType): boolean {
  if (STRICT_3D_TYPES.has(type)) return false;
  if (type.startsWith('app_') || type === 'ad_widget' || type === 'leaderboard_widget') return false;
  return type !== 'background_2d' && type !== 'audio_sfx';
}

const PARTICLE_COUNT_2D = 110;
const STAR_COUNT_2D = 48;

interface CloudBand {
  xFrac: number;
  yFrac: number;
  width: number;
  height: number;
  speed: number;
}

const STATIC_CLOUDS_2D: CloudBand[] = [
  { xFrac: 0.14, yFrac: 0.16, width: 150, height: 34, speed: 9 },
  { xFrac: 0.48, yFrac: 0.11, width: 190, height: 40, speed: 6 },
  { xFrac: 0.79, yFrac: 0.21, width: 135, height: 30, speed: 12 },
  { xFrac: 0.31, yFrac: 0.26, width: 120, height: 26, speed: 7.5 },
];

const Viewport2DBase: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const bgLongPressRef = useRef<number | null>(null);
  const camStateRef = useRef<{ x: number; y: number; zoom: number; targetZoom: number }>({
    x: 0,
    y: 0,
    zoom: 1,
    targetZoom: 1,
  });
  const cachedGradRef = useRef<{
    key: string;
    grad: CanvasGradient;
  } | null>(null);
  const particlesRef = useRef<Float32Array | null>(null);
  const starsRef = useRef<Float32Array | null>(null);
  const dragStateRef = useRef<{
    objectId: string;
    startMouseX: number;
    startMouseY: number;
    origX: number;
    origY: number;
    currentX: number;
    currentY: number;
    moved: boolean;
  } | null>(null);
  const resizeStateRef = useRef<{
    objectId: string;
    handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
    startWorldX: number;
    startWorldY: number;
    origScaleX: number;
    origScaleY: number;
    currentScaleX: number;
    currentScaleY: number;
  } | null>(null);
  const [liveHudReadout, setLiveHudReadout] = React.useState<{
    id: string;
    name: string;
    x: number;
    y: number;
    deg: number;
  } | null>(null);

  const requestDrawRef = useRef<() => void>(() => {});

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const selectedObjectId = useSceneStore((s) => s.selectedObjectId);
  const showGrid = useSceneStore((s) => s.project.settings.showGrid);
  const graphicsQuality = useSceneStore((s) => s.project.settings.graphicsQuality ?? 'high');
  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const stagedPointerDragId = useRuntimeStore((s) => s.stagedPointerDragId);
  const setStagedPointerDragId = useRuntimeStore((s) => s.setStagedPointerDragId);
  const cameraPresetTarget = useRuntimeStore((s) => s.cameraPresetTarget);
  const cameraPresetNonce = useRuntimeStore((s) => s.cameraPresetNonce);

  // Initialize lightweight deterministic particle & star pools once
  if (!particlesRef.current) {
    const buf = new Float32Array(PARTICLE_COUNT_2D * 4);
    for (let i = 0; i < PARTICLE_COUNT_2D; i++) {
      buf[i * 4] = ((i * 73) % 1000) / 1000; // normalized x
      buf[i * 4 + 1] = ((i * 197) % 1000) / 1000; // normalized y
      buf[i * 4 + 2] = 0.7 + (i % 5) * 0.14; // speed multiplier
      buf[i * 4 + 3] = (i * 0.63) % (Math.PI * 2); // phase
    }
    particlesRef.current = buf;
  }
  if (!starsRef.current) {
    const sbuf = new Float32Array(STAR_COUNT_2D * 3);
    for (let i = 0; i < STAR_COUNT_2D; i++) {
      sbuf[i * 3] = ((i * 131 + 17) % 997) / 997;
      sbuf[i * 3 + 1] = (((i * 251 + 43) % 991) / 991) * 0.56;
      sbuf[i * 3 + 2] = 0.9 + (i % 3) * 0.55;
    }
    starsRef.current = sbuf;
  }

  useEffect(() => {
    if (cameraPresetNonce === 0 || !cameraPresetTarget) return;
    camStateRef.current.targetZoom =
      cameraPresetTarget === 'cinematic' || cameraPresetTarget === 'front'
        ? 1.18
        : cameraPresetTarget === 'top_down' || cameraPresetTarget === 'side_profile'
        ? 0.85
        : 1.0;
    requestDrawRef.current();
  }, [cameraPresetNonce, cameraPresetTarget]);

  // Preload sprite images
  useEffect(() => {
    for (const obj of activeScene.objects) {
      const url = obj.spriteUrl || obj.material.textureUrl;
      if (url && !imageCacheRef.current.has(url)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => requestDrawRef.current();
        img.src = url;
        imageCacheRef.current.set(url, img);
      }
    }
    if (
      activeScene.background2D.imageUrl &&
      !imageCacheRef.current.has(activeScene.background2D.imageUrl)
    ) {
      const bgImg = new Image();
      bgImg.crossOrigin = 'anonymous';
      bgImg.onload = () => requestDrawRef.current();
      bgImg.src = activeScene.background2D.imageUrl;
      imageCacheRef.current.set(activeScene.background2D.imageUrl, bgImg);
    }
  }, [activeScene]);

  useEffect(() => {
    let raf = 0;
    let isDisposed = false;
    let lastClock = performance.now();

    const draw = (nowMs?: number) => {
      if (isDisposed) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const parent = canvas.parentElement;
      if (parent) {
        if (canvas.width !== parent.clientWidth || canvas.height !== parent.clientHeight) {
          canvas.width = parent.clientWidth || 800;
          canvas.height = parent.clientHeight || 500;
          cachedGradRef.current = null;
        }
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const now = nowMs ?? performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastClock) / 1000));
      lastClock = now;
      const tSec = now * 0.001;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      const rtState = useRuntimeStore.getState();
      const atmo = resolveEffectiveAtmosphere(activeScene.lightingSettings);
      const useSkyAtmo =
        Boolean(activeScene.lightingSettings.skyEnabled) ||
        activeScene.lightingSettings.skyPreset !== 'studio_slate' ||
        atmo.weather.id !== 'none' ||
        atmo.season.id !== 'none';

      // Smooth 2D Camera Follow + Zoom Damping
      const cam = camStateRef.current;
      const followTargetZoom = isPlaying ? Math.max(0.6, rtState.cameraZoom) : cam.targetZoom;
      cam.zoom += (followTargetZoom - cam.zoom) * (1 - Math.exp(-7 * dt));

      if (isPlaying) {
        const hero =
          activeScene.objects.find((o) => o.id === rtState.cameraFollowTargetId) ||
          activeScene.objects.find((o) => o.type === 'character_2d');
        const heroLive = hero ? runtimeManager.getLiveState(hero.id) : undefined;
        if (heroLive) {
          const damp = 1 - Math.exp(-6.5 * dt);
          cam.x += (heroLive.position.x * 0.45 - cam.x) * damp;
          cam.y += (heroLive.position.y * 0.25 - cam.y) * damp;
        }
      } else {
        const damp = 1 - Math.exp(-8 * dt);
        cam.x += (0 - cam.x) * damp;
        cam.y += (0 - cam.y) * damp;
      }

      // 1. Cached Atmospheric Sky Gradient
      const topStop = useSkyAtmo ? atmo.zenithColor : activeScene.background2D.color || '#0D1320';
      const midStop = useSkyAtmo ? atmo.horizonColor : activeScene.background2D.gradientBottom || '#1B253A';
      const bottomStop = useSkyAtmo ? atmo.groundTint : activeScene.background2D.gradientBottom || '#1B253A';
      const gradKey = `${w}:${h}:${topStop}:${midStop}:${bottomStop}`;
      if (!cachedGradRef.current || cachedGradRef.current.key !== gradKey) {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, topStop);
        grad.addColorStop(0.72, midStop);
        grad.addColorStop(1, bottomStop);
        cachedGradRef.current = { key: gradKey, grad };
      }
      ctx.fillStyle = cachedGradRef.current.grad;
      ctx.fillRect(0, 0, w, h);

      // 2. Celestial Stars, Sun/Moon & Soft Drifting Clouds (when atmospheric sky is active or night/evening)
      if (useSkyAtmo) {
        if (atmo.showStars && starsRef.current) {
          const sbuf = starsRef.current;
          ctx.fillStyle = '#E2E8F0';
          for (let i = 0; i < STAR_COUNT_2D; i++) {
            const sx = sbuf[i * 3] * w;
            const sy = sbuf[i * 3 + 1] * h;
            const r = sbuf[i * 3 + 2];
            ctx.globalAlpha = 0.45 + 0.45 * Math.sin(tSec * 1.4 + i);
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        // Celestial Sun or Moon disc
        const celX = w * (atmo.isNight ? 0.22 : 0.78) - cam.x * 0.08;
        const celY = h * (atmo.isEvening ? 0.56 : 0.2);
        const celColor = atmo.isNight ? '#E2E8F0' : atmo.isEvening ? '#FB923C' : '#FEF08A';
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = celColor;
        ctx.beginPath();
        ctx.arc(celX, celY, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(celX, celY, atmo.isNight ? 18 : 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Warm summer/morning atmospheric light shafts
        if (!atmo.isNight && (atmo.weather.id === 'summer' || atmo.sky.id === 'day' || atmo.sky.id === 'evening')) {
          ctx.save();
          ctx.globalAlpha = atmo.weather.id === 'summer' ? 0.08 : 0.045;
          ctx.fillStyle = atmo.sunColor;
          for (let r = 0; r < 3; r++) {
            const beamOffset = (r - 1) * 90;
            ctx.beginPath();
            ctx.moveTo(celX, celY);
            ctx.lineTo(celX - 240 + beamOffset, h);
            ctx.lineTo(celX - 110 + beamOffset, h);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Soft volumetric-style drifting clouds
        if (atmo.cloudOpacity > 0.06) {
          ctx.save();
          ctx.fillStyle = atmo.cloudColor;
          ctx.globalAlpha = Math.min(0.55, atmo.cloudOpacity * 0.52);
          for (let c = 0; c < STATIC_CLOUDS_2D.length; c++) {
            const cl = STATIC_CLOUDS_2D[c];
            const driftX = (cl.xFrac * w + tSec * cl.speed * atmo.windStrength) % (w + cl.width * 2);
            const drawX = driftX - cl.width;
            const drawY = cl.yFrac * h;
            ctx.beginPath();
            ctx.ellipse(drawX, drawY, cl.width * 0.5, cl.height * 0.5, 0, 0, Math.PI * 2);
            ctx.ellipse(drawX - cl.width * 0.22, drawY + 5, cl.width * 0.34, cl.height * 0.42, 0, 0, Math.PI * 2);
            ctx.ellipse(drawX + cl.width * 0.24, drawY + 6, cl.width * 0.32, cl.height * 0.38, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 3. Custom Background Image (supports Fit / Fill / Stretch + Endless Loop parallax)
      const bgObj = activeScene.objects.find(
        (o) => o.type === 'background_2d' && o.visible && !o.stagedOnly
      );
      const bgUrl = bgObj?.spriteUrl || activeScene.background2D.imageUrl;
      const fitMode = activeScene.background2D.fitMode || 'cover';

      if (bgUrl) {
        const img = imageCacheRef.current.get(bgUrl);
        if (img && img.complete && img.naturalWidth > 0) {
          let dw = w;
          let dh = h;
          if (fitMode === 'cover') {
            const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
            dw = img.naturalWidth * scale;
            dh = img.naturalHeight * scale;
          } else if (fitMode === 'contain') {
            const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
            dw = img.naturalWidth * scale;
            dh = img.naturalHeight * scale;
          }

          ctx.globalAlpha = bgObj?.material.opacity ?? 0.88;

          if (bgObj?.endlessLoop) {
            const hero = activeScene.objects.find((o) => o.type === 'character_2d');
            const heroLive = isPlaying && hero ? runtimeManager.getLiveState(hero.id) : undefined;
            const playerOffset = heroLive ? heroLive.position.x * 0.65 : 0;
            const autoScroll = isPlaying ? (bgObj.loopScrollSpeed ?? 60) * tSec : 0;
            const tileW = Math.max(240, dw);
            const rawShift = (playerOffset + autoScroll) % tileW;
            const startX = -((rawShift + tileW) % tileW);
            for (let tx = startX; tx < w + tileW; tx += tileW) {
              ctx.drawImage(img, tx, (h - dh) / 2, tileW, dh);
            }
          } else {
            ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
          }

          ctx.globalAlpha = 1;
        }
      } else if (useSkyAtmo) {
        // Seasonal ground horizon strip when no custom photo covers screen
        const horizonY = h * 0.74;
        ctx.fillStyle = atmo.groundTint;
        ctx.fillRect(0, horizonY, w, h - horizonY);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(0, horizonY, w, 2);
      }

      // Apply 2D Camera Transform for world grid + entities
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // 4. 2D Grid in world space
      if (showGrid && activeScene.background2D.gridVisible) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        ctx.lineWidth = 1 / cam.zoom;
        const step = 48;
        const viewHalfW = cx / cam.zoom + Math.abs(cam.x) + step;
        const viewHalfH = cy / cam.zoom + Math.abs(cam.y) + step;
        const minX = Math.floor((cam.x - viewHalfW) / step) * step;
        const maxX = Math.ceil((cam.x + viewHalfW) / step) * step;
        const minY = Math.floor((cam.y - viewHalfH) / step) * step;
        const maxY = Math.ceil((cam.y + viewHalfH) / step) * step;

        ctx.beginPath();
        for (let gx = minX; gx <= maxX; gx += step) {
          ctx.moveTo(gx, minY);
          ctx.lineTo(gx, maxY);
        }
        for (let gy = minY; gy <= maxY; gy += step) {
          ctx.moveTo(minX, gy);
          ctx.lineTo(maxX, gy);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
        ctx.beginPath();
        ctx.moveTo(0, minY);
        ctx.lineTo(0, maxY);
        ctx.moveTo(minX, 0);
        ctx.lineTo(maxX, 0);
        ctx.stroke();
      }

      // 5. Render 2D objects sorted by zIndex
      const renderSource = isPlaying
        ? runtimeManager.getRenderableObjects(activeScene.objects)
        : activeScene.objects;
      const objects2D = renderSource
        .filter(
          (o) =>
            o.visible &&
            !o.stagedOnly &&
            !o.hudLayout &&
            isStrict2DCanvasObject(o.type)
        )
        .sort((a, b) => a.zIndex - b.zIndex);

      for (const obj of objects2D) {
        const live = isPlaying ? runtimeManager.getLiveState(obj.id) : undefined;
        const activeDrag =
          !isPlaying && dragStateRef.current?.objectId === obj.id ? dragStateRef.current : null;
        let posX = live
          ? live.position.x
          : activeDrag
          ? activeDrag.currentX
          : obj.position.x;
        let posY = live
          ? live.position.y
          : activeDrag
          ? activeDrag.currentY
          : obj.position.y;
        const rot = live ? live.rotation : obj.rotation;

        // Continuous cloud drift in editor & play mode when no drag is active
        if (obj.type === 'cloud_2d' && !activeDrag) {
          const phase = (obj.id.charCodeAt(obj.id.length - 1) || 0) * 0.7;
          posX += Math.sin(tSec * 0.65 + phase) * 26;
          posY += Math.cos(tSec * 0.9 + phase) * 5;
        }

        let worldX = posX;
        if (obj.endlessLoop && isPlaying) {
          const wrapSpan = w + 160;
          worldX = ((((posX + cx + 80) % wrapSpan) + wrapSpan) % wrapSpan) - cx - 80;
        }

        const activeResize =
          !isPlaying && resizeStateRef.current?.objectId === obj.id
            ? resizeStateRef.current
            : null;
        const effScaleX = activeResize ? activeResize.currentScaleX : obj.scale.x;
        const effScaleY = activeResize ? activeResize.currentScaleY : obj.scale.y;
        const sizeW = 96 * effScaleX;
        const sizeH = 96 * effScaleY;

        // Lightweight double-ellipse contact shadow (zero per-frame gradient allocations)
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
        ctx.beginPath();
        ctx.ellipse(worldX + 4, posY + sizeH * 0.48, sizeW * 0.52, Math.max(8, sizeH * 0.16), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.beginPath();
        ctx.ellipse(worldX + 4, posY + sizeH * 0.48, sizeW * 0.3, Math.max(5, sizeH * 0.09), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Optional 2D surface mirror reflection
        if (activeScene.background2D.reflectionEnabled) {
          const reflUrl = obj.spriteUrl || obj.material.textureUrl;
          const reflImg = reflUrl ? imageCacheRef.current.get(reflUrl) : undefined;
          ctx.save();
          ctx.translate(worldX, posY + sizeH * 0.96);
          ctx.scale(1, -0.55);
          ctx.globalAlpha = 0.22 * obj.material.opacity;
          if (reflImg && reflImg.complete && reflImg.naturalWidth > 0) {
            ctx.drawImage(reflImg, -sizeW / 2, -sizeH / 2, sizeW, sizeH);
          } else {
            ctx.fillStyle = obj.material.color || '#3B82F6';
            if (obj.type === 'sphere_2d') {
              ctx.beginPath();
              ctx.arc(0, 0, Math.min(sizeW, sizeH) / 2, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillRect(-sizeW / 2, -sizeH / 2, sizeW, sizeH);
            }
          }
          ctx.restore();
        }

        ctx.save();
        ctx.translate(worldX, posY);
        ctx.rotate(((rot.z || 0) * Math.PI) / 180);
        ctx.globalAlpha = obj.material.opacity;

        const imgUrl = obj.spriteUrl || obj.material.textureUrl;
        const img = imgUrl ? imageCacheRef.current.get(imgUrl) : undefined;
        const isProceduralShape2D =
          obj.type === 'cube_2d' ||
          obj.type === 'box_2d' ||
          obj.type === 'sphere_2d' ||
          obj.type === 'road_2d' ||
          obj.type === 'jump_pad_2d' ||
          obj.type === 'cloud_2d';
        if (img && img.complete && img.naturalWidth > 0 && !isProceduralShape2D) {
          if (Math.cos((rot.y * Math.PI) / 180) < 0 && obj.type === 'enemy_2d') {
            ctx.scale(-1, 1);
          }
          ctx.drawImage(img, -sizeW / 2, -sizeH / 2, sizeW, sizeH);
        } else if (obj.type === 'cloud_2d') {
          const cw = sizeW * 1.25;
          const ch = sizeH * 0.62;
          ctx.fillStyle = obj.material.color || '#F8FAFC';
          ctx.beginPath();
          ctx.ellipse(0, 4, cw * 0.44, ch * 0.36, 0, 0, Math.PI * 2);
          ctx.ellipse(-cw * 0.24, 2, cw * 0.28, ch * 0.34, 0, 0, Math.PI * 2);
          ctx.ellipse(cw * 0.24, 3, cw * 0.26, ch * 0.32, 0, 0, Math.PI * 2);
          ctx.ellipse(-cw * 0.08, -ch * 0.16, cw * 0.3, ch * 0.38, 0, 0, Math.PI * 2);
          ctx.ellipse(cw * 0.12, -ch * 0.12, cw * 0.24, ch * 0.32, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (obj.type === 'sphere_2d') {
          const rad = Math.min(sizeW, sizeH) / 2;
          const sGrad = ctx.createRadialGradient(-rad * 0.3, -rad * 0.3, rad * 0.12, 0, 0, rad);
          sGrad.addColorStop(0, '#FFFFFF');
          sGrad.addColorStop(0.28, obj.material.color || '#22D3EE');
          sGrad.addColorStop(1, '#0F172A');
          ctx.fillStyle = sGrad;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (obj.type === 'box_2d') {
          ctx.fillStyle = obj.material.color || '#F59E0B';
          ctx.fillRect(-sizeW / 2, -sizeH / 2, sizeW, sizeH);
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 4;
          ctx.strokeRect(-sizeW / 2 + 2, -sizeH / 2 + 2, sizeW - 4, sizeH - 4);
          ctx.beginPath();
          ctx.moveTo(-sizeW / 2 + 4, -sizeH / 2 + 4);
          ctx.lineTo(sizeW / 2 - 4, sizeH / 2 - 4);
          ctx.moveTo(sizeW / 2 - 4, -sizeH / 2 + 4);
          ctx.lineTo(-sizeW / 2 + 4, sizeH / 2 - 4);
          ctx.stroke();
        } else if (obj.type === 'road_2d') {
          ctx.fillStyle = obj.material.color || '#334155';
          ctx.fillRect(-sizeW / 2, -sizeH / 2, sizeW, sizeH);
          ctx.fillStyle = '#64748B';
          ctx.fillRect(-sizeW / 2, -sizeH / 2, sizeW, Math.max(4, sizeH * 0.14));
          ctx.fillRect(-sizeW / 2, sizeH / 2 - Math.max(4, sizeH * 0.14), sizeW, Math.max(4, sizeH * 0.14));
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = Math.max(2, sizeH * 0.08);
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(-sizeW / 2 + 6, 0);
          ctx.lineTo(sizeW / 2 - 6, 0);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (obj.type === 'jump_pad_2d') {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(-sizeW / 2, 0, sizeW, sizeH / 2);
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-sizeW * 0.3, sizeH * 0.35);
          ctx.lineTo(sizeW * 0.3, -sizeH * 0.05);
          ctx.moveTo(sizeW * 0.3, sizeH * 0.35);
          ctx.lineTo(-sizeW * 0.3, -sizeH * 0.05);
          ctx.stroke();
          ctx.fillStyle = obj.material.color || '#10B981';
          ctx.fillRect(-sizeW * 0.46, -sizeH * 0.32, sizeW * 0.92, sizeH * 0.3);
          ctx.strokeStyle = '#6EE7B7';
          ctx.lineWidth = 2;
          ctx.strokeRect(-sizeW * 0.46, -sizeH * 0.32, sizeW * 0.92, sizeH * 0.3);
        } else {
          ctx.fillStyle = obj.material.color || '#3B82F6';
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 2;
          ctx.fillRect(-sizeW / 2, -sizeH / 2, sizeW, sizeH);
          ctx.strokeRect(-sizeW / 2, -sizeH / 2, sizeW, sizeH);
        }

        ctx.restore();

        if (!isPlaying && selectedObjectId === obj.id) {
          ctx.save();
          const boxX = worldX - sizeW / 2 - 4;
          const boxY = posY - sizeH / 2 - 4;
          const boxW = sizeW + 8;
          const boxH = sizeH + 8;

          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 2 / cam.zoom;
          ctx.setLineDash([5, 3]);
          ctx.strokeRect(boxX, boxY, boxW, boxH);
          ctx.setLineDash([]);

          // 8 Interactive Corner & Edge Resize Grips
          const handleSize = Math.max(8, 10 / cam.zoom);
          const halfGrip = handleSize / 2;
          const grips: Array<{ x: number; y: number }> = [
            { x: boxX, y: boxY }, // nw
            { x: boxX + boxW / 2, y: boxY }, // n
            { x: boxX + boxW, y: boxY }, // ne
            { x: boxX + boxW, y: boxY + boxH / 2 }, // e
            { x: boxX + boxW, y: boxY + boxH }, // se
            { x: boxX + boxW / 2, y: boxY + boxH }, // s
            { x: boxX, y: boxY + boxH }, // sw
            { x: boxX, y: boxY + boxH / 2 }, // w
          ];

          for (const g of grips) {
            ctx.fillStyle = '#F59E0B';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.5 / cam.zoom;
            ctx.fillRect(g.x - halfGrip, g.y - halfGrip, handleSize, handleSize);
            ctx.strokeRect(g.x - halfGrip, g.y - halfGrip, handleSize, handleSize);
          }

          // Live X/Y/Degree & scale readout pill while selected, moving, or resizing
          const degVal = Math.round(rot.z || rot.y || 0);
          const dimText = `${obj.name} · X: ${Math.round(posX)} · Y: ${Math.round(posY)} · ${degVal}° · ${Math.round(sizeW)}×${Math.round(sizeH)}px`;
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          const textW = ctx.measureText(dimText).width + 14;
          ctx.fillRect(worldX - textW / 2, boxY + boxH + 6, textW, 19);
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
          ctx.lineWidth = 1 / cam.zoom;
          ctx.strokeRect(worldX - textW / 2, boxY + boxH + 6, textW, 19);
          ctx.fillStyle = '#FDE68A';
          ctx.textAlign = 'center';
          ctx.fillText(dimText, worldX, boxY + boxH + 19);
          ctx.restore();
        }

        if (!isPlaying || obj.type === 'character_2d' || obj.type === 'enemy_2d') {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(obj.name, worldX, posY - sizeH / 2 - 10);
        }
      }

      ctx.restore(); // exit 2D camera transform

      // 6. Lightweight Pooled 2D Weather Overlay (Rain / Spring Blossoms / Autumn Leaves / Winter Snow / Summer Motes)
      const weatherId = atmo.weather.id;
      if (weatherId !== 'none' && particlesRef.current) {
        const pBuf = particlesRef.current;
        const count =
          graphicsQuality === 'low' ? 45 : graphicsQuality === 'medium' ? 75 : PARTICLE_COUNT_2D;
        const speedMult =
          weatherId === 'rain'
            ? 1.55
            : weatherId === 'autumn'
            ? 0.22
            : weatherId === 'winter'
            ? 0.18
            : weatherId === 'spring'
            ? 0.16
            : 0.04;

        ctx.save();
        if (weatherId === 'rain') {
          ctx.strokeStyle = atmo.weather.particleColor;
          ctx.lineWidth = 1.35;
          ctx.globalAlpha = 0.62;
          ctx.beginPath();
          for (let i = 0; i < count; i++) {
            const idx = i * 4;
            pBuf[idx + 1] = (pBuf[idx + 1] + speedMult * pBuf[idx + 2] * dt) % 1.05;
            pBuf[idx] = (pBuf[idx] + 0.16 * atmo.windStrength * dt) % 1.0;
            const px = pBuf[idx] * w;
            const py = pBuf[idx + 1] * h;
            ctx.moveTo(px, py);
            ctx.lineTo(px + 4 * atmo.windStrength, py + 18);
          }
          ctx.stroke();
        } else {
          for (let i = 0; i < count; i++) {
            const idx = i * 4;
            const spd = pBuf[idx + 2];
            const phase = pBuf[idx + 3];
            if (weatherId === 'summer') {
              pBuf[idx] = (pBuf[idx] + Math.cos(tSec + phase) * 0.025 * dt + 1) % 1;
              pBuf[idx + 1] = (pBuf[idx + 1] + Math.sin(tSec * 0.8 + phase) * 0.02 * dt + 1) % 1;
            } else {
              pBuf[idx + 1] = (pBuf[idx + 1] + speedMult * spd * dt) % 1.04;
              pBuf[idx] =
                (pBuf[idx] + Math.sin(tSec * 1.4 + phase) * 0.045 * atmo.windStrength * dt + 1) %
                1.0;
            }
            const px = pBuf[idx] * w;
            const py = pBuf[idx + 1] * h;
            ctx.fillStyle =
              i % 3 === 0 ? atmo.weather.secondaryColor : atmo.weather.particleColor;
            ctx.globalAlpha = weatherId === 'summer' ? 0.55 : 0.8;

            if (weatherId === 'autumn' || weatherId === 'spring') {
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(tSec * 1.8 + phase);
              ctx.beginPath();
              ctx.ellipse(0, 0, 5.2, 2.7, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            } else {
              ctx.beginPath();
              ctx.arc(px, py, weatherId === 'winter' ? 2.6 : 2.1, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.restore();
      }

      // 7. Subtle Atmospheric Mood Wash (Night / Evening / Rainy Lighting)
      if (useSkyAtmo && (atmo.isNight || atmo.isEvening || weatherId === 'rain')) {
        ctx.save();
        ctx.fillStyle = atmo.isNight
          ? 'rgba(7, 15, 36, 0.18)'
          : atmo.isEvening
          ? 'rgba(249, 115, 22, 0.09)'
          : 'rgba(30, 41, 59, 0.14)';
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      const hasAnimated2DObjects = activeScene.objects.some(
        (o) => o.visible && !o.stagedOnly && (o.type === 'cloud_2d' || Boolean(o.animationId))
      );

      const shouldAnimate =
        isPlaying ||
        useSkyAtmo ||
        weatherId !== 'none' ||
        hasAnimated2DObjects ||
        Math.abs(cam.zoom - cam.targetZoom) > 0.005;

      if (shouldAnimate) {
        scheduleDraw();
      }
    };

    const scheduleDraw = () => {
      if (isDisposed || raf !== 0) return;
      raf = requestAnimationFrame((ts) => {
        raf = 0;
        if (!isDisposed) draw(ts);
      });
    };

    requestDrawRef.current = scheduleDraw;

    let resizeObserver: ResizeObserver | null = null;
    const parentEl = canvasRef.current?.parentElement;
    if (parentEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scheduleDraw();
      });
      resizeObserver.observe(parentEl);
    }

    draw();
    return () => {
      isDisposed = true;
      cancelAnimationFrame(raf);
      raf = 0;
      resizeObserver?.disconnect();
      requestDrawRef.current = () => {};
    };
  }, [activeScene, selectedObjectId, showGrid, graphicsQuality, isPlaying]);

  const handleBackgroundFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const check = securityGuardService.validateImageSource(url);
      if (!check.allowed) {
        useRuntimeStore.getState().recordQuarantinedItem({
          source: `2D Background Upload · ${file.name}`,
          category: 'resource',
          reason: check.reason || 'Blocked unsafe background photo.',
        });
        useRuntimeStore
          .getState()
          .showToast(check.reason || 'Blocked unsafe background image.');
        return;
      }
      const sceneStore = useSceneStore.getState();
      const bgObj = sceneStore
        .getActiveScene()
        .objects.find((o) => o.type === 'background_2d');
      if (bgObj) {
        sceneStore.updateObject(bgObj.id, { spriteUrl: url, stagedOnly: false, visible: true });
      }
      sceneStore.updateSceneBackground2D({ imageUrl: url });
      useRuntimeStore.getState().showToast(`2D Background photo updated (${file.name}).`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const [colorChangerPopup, setColorChangerPopup] = React.useState<{
    objectId: string;
    objectName: string;
    color: string;
    x: number;
    y: number;
  } | null>(null);
  const objLongPressRef = useRef<number | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cam = camStateRef.current;
      const safeZoom = Number.isFinite(cam.zoom) && cam.zoom > 0.05 ? cam.zoom : 1;
      const mx = (e.clientX - rect.left - rect.width / 2) / safeZoom + (cam.x || 0);
      const my = (e.clientY - rect.top - rect.height / 2) / safeZoom + (cam.y || 0);

      if (colorChangerPopup) {
        setColorChangerPopup(null);
      }

      const renderSource = isPlaying
        ? runtimeManager.getRenderableObjects(activeScene.objects)
        : activeScene.objects;
      const candidates = [...renderSource]
        .filter(
          (o) =>
            o.visible &&
            !o.stagedOnly &&
            !o.hudLayout &&
            isStrict2DCanvasObject(o.type)
        )
        .sort((a, b) => b.zIndex - a.zIndex);

      // First check if pointer clicked one of the 8 resize handles on the currently selected 2D object
      if (!isPlaying && selectedObjectId) {
        const selObj = candidates.find((o) => o.id === selectedObjectId);
        if (selObj) {
          const sPosX = Number.isFinite(selObj.position?.x) ? selObj.position.x : 0;
          const sPosY = Number.isFinite(selObj.position?.y) ? selObj.position.y : 0;
          const sScaleX = Number.isFinite(selObj.scale?.x) ? selObj.scale.x : 1;
          const sScaleY = Number.isFinite(selObj.scale?.y) ? selObj.scale.y : 1;
          const sW = 96 * sScaleX;
          const sH = 96 * sScaleY;
          const boxX = sPosX - sW / 2 - 4;
          const boxY = sPosY - sH / 2 - 4;
          const boxW = sW + 8;
          const boxH = sH + 8;
          const hitRadius = Math.max(12, 15 / safeZoom);

          const handlePoints: Array<{
            id: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
            x: number;
            y: number;
          }> = [
            { id: 'nw', x: boxX, y: boxY },
            { id: 'n', x: boxX + boxW / 2, y: boxY },
            { id: 'ne', x: boxX + boxW, y: boxY },
            { id: 'e', x: boxX + boxW, y: boxY + boxH / 2 },
            { id: 'se', x: boxX + boxW, y: boxY + boxH },
            { id: 's', x: boxX + boxW / 2, y: boxY + boxH },
            { id: 'sw', x: boxX, y: boxY + boxH },
            { id: 'w', x: boxX, y: boxY + boxH / 2 },
          ];

          for (const hp of handlePoints) {
            if (Math.hypot(mx - hp.x, my - hp.y) <= hitRadius) {
              resizeStateRef.current = {
                objectId: selObj.id,
                handle: hp.id,
                startWorldX: mx,
                startWorldY: my,
                origScaleX: sScaleX,
                origScaleY: sScaleY,
                currentScaleX: sScaleX,
                currentScaleY: sScaleY,
              };
              try {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              } catch {
                // ignore pointer capture errors
              }
              return;
            }
          }
        }
      }

      for (const obj of candidates) {
        const live = isPlaying ? runtimeManager.getLiveState(obj.id) : undefined;
        const pos = live ? live.position : obj.position;
        const posX = Number.isFinite(pos?.x) ? pos.x : 0;
        const posY = Number.isFinite(pos?.y) ? pos.y : 0;
        const halfW = Math.max(24, 48 * (Number.isFinite(obj.scale?.x) ? obj.scale.x : 1));
        const halfH = Math.max(24, 48 * (Number.isFinite(obj.scale?.y) ? obj.scale.y : 1));
        if (mx >= posX - halfW && mx <= posX + halfW && my >= posY - halfH && my <= posY + halfH) {
          if (isPlaying) {
            runtimeManager.dispatchClickEvent(obj.id);
            const openFileMatch =
              obj.openFileName ||
              obj.fireScript?.match(/(?:file|onOpen)\s*=\s*["']?([^"'\n;]+)["']?/i)?.[1]?.trim();
            if (openFileMatch) {
              const st = useSceneStore.getState();
              const targetPage = st.project.scenes.find(
                (sc) => sc.name.toLowerCase() === openFileMatch.toLowerCase()
              );
              if (targetPage) {
                st.setActiveScene(targetPage.id);
                useRuntimeStore.getState().showToast(`Opened file/page "${targetPage.name}"`);
              } else {
                useRuntimeStore.getState().showToast(`Opened file "${openFileMatch}"`);
              }
            }
          } else {
            useSceneStore.getState().selectObject(obj.id);
            setLiveHudReadout({
              id: obj.id,
              name: obj.name,
              x: Math.round(posX),
              y: Math.round(posY),
              deg: Math.round(obj.rotation?.z || obj.rotation?.y || 0),
            });
            dragStateRef.current = {
              objectId: obj.id,
              startMouseX: e.clientX - rect.left,
              startMouseY: e.clientY - rect.top,
              origX: posX,
              origY: posY,
              currentX: posX,
              currentY: posY,
              moved: false,
            };
            try {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            } catch {
              // ignore pointer capture errors on synthetic touch events
            }
            if (objLongPressRef.current) clearTimeout(objLongPressRef.current);
            const popupX = Math.max(20, Math.min(rect.width - 210, e.clientX - rect.left));
            const popupY = Math.max(20, Math.min(rect.height - 140, e.clientY - rect.top));
            objLongPressRef.current = window.setTimeout(() => {
              if (!dragStateRef.current?.moved) {
                setColorChangerPopup({
                  objectId: obj.id,
                  objectName: obj.name,
                  color: obj.material?.color || '#3B82F6',
                  x: popupX,
                  y: popupY,
                });
              }
            }, 480);
          }
          return;
        }
      }

      if (!isPlaying) {
        const bgObj = activeScene.objects.find((o) => o.type === 'background_2d' && !o.stagedOnly);
        if (bgObj) {
          bgLongPressRef.current = window.setTimeout(() => {
            useSceneStore.getState().selectObject(bgObj.id);
            bgFileInputRef.current?.click();
          }, 450);
        }
      }
    } catch {
      dragStateRef.current = null;
      resizeStateRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      if (bgLongPressRef.current) {
        clearTimeout(bgLongPressRef.current);
        bgLongPressRef.current = null;
      }
      const canvas = canvasRef.current;
      if (!canvas || isPlaying) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const zoom =
        Number.isFinite(camStateRef.current.zoom) && camStateRef.current.zoom > 0.05
          ? camStateRef.current.zoom
          : 1;

      // Active Resize Handle Dragging
      const resize = resizeStateRef.current;
      if (resize) {
        const cam = camStateRef.current;
        const mx = (e.clientX - rect.left - rect.width / 2) / zoom + (cam.x || 0);
        const my = (e.clientY - rect.top - rect.height / 2) / zoom + (cam.y || 0);
        const worldDx = mx - resize.startWorldX;
        const worldDy = my - resize.startWorldY;

        let nextScaleX = resize.origScaleX;
        let nextScaleY = resize.origScaleY;

        if (resize.handle.includes('e')) {
          nextScaleX = resize.origScaleX + (worldDx * 2) / 96;
        } else if (resize.handle.includes('w')) {
          nextScaleX = resize.origScaleX - (worldDx * 2) / 96;
        }

        if (resize.handle.includes('s')) {
          nextScaleY = resize.origScaleY + (worldDy * 2) / 96;
        } else if (resize.handle.includes('n')) {
          nextScaleY = resize.origScaleY - (worldDy * 2) / 96;
        }

        resize.currentScaleX = Number(Math.max(0.2, Math.min(12, nextScaleX)).toFixed(2));
        resize.currentScaleY = Number(Math.max(0.2, Math.min(12, nextScaleY)).toFixed(2));

        useSceneStore.getState().updateObjectTransform(
          resize.objectId,
          {
            scale: {
              x: resize.currentScaleX,
              y: resize.currentScaleY,
              z: 1,
            },
          },
          false
        );
        requestDrawRef.current();
        return;
      }

      const drag = dragStateRef.current;
      if (!drag) return;
      const dx = (e.clientX - rect.left - drag.startMouseX) / zoom;
      const dy = (e.clientY - rect.top - drag.startMouseY) / zoom;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;

      if (objLongPressRef.current) {
        clearTimeout(objLongPressRef.current);
        objLongPressRef.current = null;
      }

      const maxBoundX = Math.max(600, rect.width * 1.5);
      const maxBoundY = Math.max(500, rect.height * 1.5);
      drag.currentX = Math.max(-maxBoundX, Math.min(maxBoundX, Math.round(drag.origX + dx)));
      drag.currentY = Math.max(-maxBoundY, Math.min(maxBoundY, Math.round(drag.origY + dy)));
      drag.moved = true;
      const draggedObj = activeScene.objects.find((o) => o.id === drag.objectId);
      if (draggedObj) {
        setLiveHudReadout({
          id: draggedObj.id,
          name: draggedObj.name,
          x: Math.round(drag.currentX),
          y: Math.round(drag.currentY),
          deg: Math.round(draggedObj.rotation?.z || draggedObj.rotation?.y || 0),
        });
      }
      requestDrawRef.current();
    } catch {
      // keep drag non-crashing
    }
  };

  const handlePointerUp = () => {
    try {
      if (bgLongPressRef.current) {
        clearTimeout(bgLongPressRef.current);
        bgLongPressRef.current = null;
      }
      if (objLongPressRef.current) {
        clearTimeout(objLongPressRef.current);
        objLongPressRef.current = null;
      }
      const resize = resizeStateRef.current;
      resizeStateRef.current = null;
      if (resize && !isPlaying) {
        useSceneStore.getState().updateObjectTransform(
          resize.objectId,
          {
            scale: {
              x: resize.currentScaleX,
              y: resize.currentScaleY,
              z: 1,
            },
          },
          true
        );
        requestDrawRef.current();
      }

      const drag = dragStateRef.current;
      dragStateRef.current = null;
      if (drag && drag.moved && !isPlaying) {
        useSceneStore.getState().updateObjectTransform(
          drag.objectId,
          {
            position: {
              x: Number.isFinite(drag.currentX) ? drag.currentX : drag.origX,
              y: Number.isFinite(drag.currentY) ? drag.currentY : drag.origY,
              z: 0,
            },
          },
          true
        );
      } else if (drag) {
        requestDrawRef.current();
      }
    } catch {
      dragStateRef.current = null;
      resizeStateRef.current = null;
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLCanvasElement>) => {
    if (e.dataTransfer.types.includes('application/firescript-hud-id')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    }
  };

  const place2DDroppedObject = (objId: string, clientX: number, clientY: number) => {
    try {
      const canvas = canvasRef.current;
      if (!objId || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return;
      }

      const cam = camStateRef.current;
      const safeZoom = Number.isFinite(cam.zoom) && cam.zoom > 0.05 ? cam.zoom : 1;
      const x = Math.round((clientX - rect.left - rect.width / 2) / safeZoom + (cam.x || 0));
      const y = Math.round((clientY - rect.top - rect.height / 2) / safeZoom + (cam.y || 0));

      const sceneStore = useSceneStore.getState();
      const droppedObj = sceneStore.getActiveScene().objects.find((o) => o.id === objId);
      if (!droppedObj) return;

      if (droppedObj.type === 'background_2d') {
        sceneStore.updateObject(objId, { stagedOnly: false, visible: true });
        if (droppedObj.spriteUrl) {
          sceneStore.updateSceneBackground2D({ imageUrl: droppedObj.spriteUrl });
        }
        sceneStore.selectObject(objId);
        useRuntimeStore
          .getState()
          .showToast('2D Background placed · Long-press Background to select photo');
      } else if (!droppedObj.hudLayout) {
        sceneStore.updateObject(objId, {
          stagedOnly: false,
          visible: true,
          position: {
            x: Number.isFinite(x) ? x : 0,
            y: Number.isFinite(y) ? y : 0,
            z: 0,
          },
        });
        sceneStore.selectObject(objId);
        useRuntimeStore.getState().showToast(`Placed "${droppedObj.name}" on 2D canvas.`);
      }
    } catch {
      // ignore invalid drop coordinates
    }
  };

  useEffect(() => {
    if (!stagedPointerDragId) return;
    const handleWinUp = (ev: PointerEvent) => {
      const currentDragId = useRuntimeStore.getState().stagedPointerDragId;
      if (!currentDragId) return;
      place2DDroppedObject(currentDragId, ev.clientX, ev.clientY);
      setStagedPointerDragId(null);
    };
    window.addEventListener('pointerup', handleWinUp);
    return () => window.removeEventListener('pointerup', handleWinUp);
  }, [stagedPointerDragId]);

  const handleDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    const objId = e.dataTransfer.getData('application/firescript-hud-id');
    if (!objId) return;
    e.preventDefault();
    place2DDroppedObject(objId, e.clientX, e.clientY);
  };

  return (
    <>
      <input
        ref={bgFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleBackgroundFileSelect}
      />
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="absolute inset-0 w-full h-full cursor-crosshair select-none touch-none"
      />
      {colorChangerPopup && !isPlaying && (
        <div
          style={{ left: colorChangerPopup.x, top: colorChangerPopup.y }}
          className="absolute z-40 bg-[#0F172A]/95 border border-indigo-500/50 rounded-2xl p-3 shadow-2xl w-52 space-y-2 text-xs text-white"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-indigo-300 truncate">
              Color: {colorChangerPopup.objectName}
            </span>
            <button
              type="button"
              onClick={() => setColorChangerPopup(null)}
              className="text-slate-400 hover:text-white text-[11px] font-bold px-1.5"
            >
              ✕
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={colorChangerPopup.color}
              onChange={(ev) => {
                const nextColor = ev.target.value;
                setColorChangerPopup({ ...colorChangerPopup, color: nextColor });
                useSceneStore
                  .getState()
                  .updateObjectMaterial(colorChangerPopup.objectId, { color: nextColor });
                requestDrawRef.current();
              }}
              className="w-8 h-8 rounded-lg border border-white/20 cursor-pointer bg-transparent"
            />
            <div className="flex flex-wrap gap-1">
              {['#EF4444', '#F59E0B', '#10B981', '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899'].map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setColorChangerPopup({ ...colorChangerPopup, color: preset });
                      useSceneStore
                        .getState()
                        .updateObjectMaterial(colorChangerPopup.objectId, { color: preset });
                      requestDrawRef.current();
                    }}
                    style={{ backgroundColor: preset }}
                    className="w-4 h-4 rounded-full border border-white/30"
                  />
                )
              )}
            </div>
          </div>
        </div>
      )}
      {!isPlaying && selectedObjectId && (() => {
        const selObj = activeScene.objects.find((o) => o.id === selectedObjectId);
        if (!selObj) return null;
        const liveX =
          liveHudReadout?.id === selObj.id
            ? liveHudReadout.x
            : Math.round(selObj.position?.x || 0);
        const liveY =
          liveHudReadout?.id === selObj.id
            ? liveHudReadout.y
            : Math.round(selObj.position?.y || 0);
        const liveDeg =
          liveHudReadout?.id === selObj.id
            ? liveHudReadout.deg
            : Math.round(selObj.rotation?.z || selObj.rotation?.y || 0);
        return (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0F172A]/95 border border-amber-500/50 shadow-2xl text-xs text-white pointer-events-auto">
            <span className="font-bold text-amber-300 truncate max-w-[130px]">{selObj.name}</span>
            <span className="text-slate-300 font-mono-code">
              X: <strong className="text-cyan-300">{liveX}</strong> · Y:{' '}
              <strong className="text-cyan-300">{liveY}</strong> · Angle:{' '}
              <strong className="text-amber-300">{liveDeg}°</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                try {
                  const nextDeg = ((liveDeg - 15) % 360);
                  useSceneStore.getState().updateObjectTransform(
                    selObj.id,
                    { rotation: { ...selObj.rotation, z: nextDeg } },
                    true
                  );
                  setLiveHudReadout({
                    id: selObj.id,
                    name: selObj.name,
                    x: liveX,
                    y: liveY,
                    deg: nextDeg,
                  });
                  requestDrawRef.current();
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
                  const nextDeg = ((liveDeg + 15) % 360);
                  useSceneStore.getState().updateObjectTransform(
                    selObj.id,
                    { rotation: { ...selObj.rotation, z: nextDeg } },
                    true
                  );
                  setLiveHudReadout({
                    id: selObj.id,
                    name: selObj.name,
                    x: liveX,
                    y: liveY,
                    deg: nextDeg,
                  });
                  requestDrawRef.current();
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
                  const removedName = selObj.name;
                  useSceneStore.getState().deleteObject(selObj.id);
                  setLiveHudReadout(null);
                  useRuntimeStore.getState().showToast(`Deleted "${removedName}" from scene.`);
                  requestDrawRef.current();
                } catch {
                  // ignore
                }
              }}
              className="px-2 py-0.5 rounded bg-rose-600/90 hover:bg-rose-500 text-white text-[10px] font-bold border border-rose-400/50"
              title="Delete selected object"
            >
              Delete
            </button>
          </div>
        );
      })()}
    </>
  );
};

export const Viewport2D = React.memo(Viewport2DBase);

