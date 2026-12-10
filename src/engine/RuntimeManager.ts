import {
  compileFireScript,
  FireScriptEventDispatcher,
  FireScriptInterpreter,
  FireScriptReturnRegistry,
  fireScriptSpeechService,
} from '../firescript';
import type { ScriptExecutionContext } from '../firescript';
import type { FireScriptRuntimeVal } from '../firescript/ReturnRegistry';
import { isAdBlockedByAdmin, isAdChannelAllowed } from '../services/AdRegistryService';
import { audioService } from '../services/AudioService';
import { resolveApiUrl } from '../services/BackendHandshakeAndTimerService';
import {
  buildLightingPatchForSky,
  resolveSkyPreset,
  resolveWeatherPreset,
} from '../services/EnvironmentPresets';
import { triggerScriptMultiMediaPicker } from '../services/ScriptMediaOpenPickerService';
import { securityGuardService } from '../services/SecurityGuardService';
import { useInputStore } from '../store/inputStore';
import { usePlatformStore } from '../store/platformStore';
import { useRuntimeStore } from '../store/runtimeStore';
import { useSceneStore } from '../store/sceneStore';
import type {
  InGamePanelName,
  LiveLoopWatchEntry,
  LiveVariableWatchEntry,
} from '../types/firescript';
import type {
  ColliderConfig,
  GameObject,
  ObjectLayer,
  PhysicsSolidityMode,
  Vec3,
} from '../types/object';
import type { GameScene, SceneLightingSettings, SceneType } from '../types/scene';
import { inputManager } from './InputManager';

export interface LiveObjectState {
  id: string;
  name: string;
  tag?: string;
  layer?: ObjectLayer;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  speed: number;
  velocityY: number;
  wasAirborne: boolean;
  isGrounded: boolean;
  useGravity: boolean;
  physicsSolidity: PhysicsSolidityMode;
  collider: ColliderConfig;
  lastJumpAt: number;
  activeAnim: string;
  animTime: number;
  isStopped: boolean;
  pendingMoveDist: number;
  pendingMoveDir: { x: number; z: number };
  interpreter: FireScriptInterpreter;
  ctx: ScriptExecutionContext;
}

const ALLOWED_PANELS: Record<string, InGamePanelName> = {
  inventory: 'Inventory',
  settings: 'Settings',
  'game menu': 'Game Menu',
};

const BUILTIN_ANIM_STATES = new Set(['idle', 'walk', 'sprint', 'jump', 'attack', 'alert']);

function resolveDefaultCollider(obj: GameObject, is2D: boolean): ColliderConfig {
  if (
    obj.type.startsWith('camera') ||
    obj.type.startsWith('light') ||
    obj.type.startsWith('app_') ||
    obj.type === 'background_2d' ||
    obj.type === 'audio_sfx' ||
    obj.type === 'cloud_3d' ||
    obj.type === 'cloud_2d' ||
    obj.type === 'smoke_box' ||
    obj.type === 'grass_3d' ||
    obj.type === 'leaf_3d' ||
    obj.type === 'text_3d' ||
    obj.type === 'chain_curtain' ||
    obj.type === 'logic_node' ||
    obj.type === 'ad_widget' ||
    obj.type === 'leaderboard_widget' ||
    obj.type === 'fps_counter' ||
    obj.type === 'imported_image' ||
    obj.type === 'imported_file' ||
    (!is2D && obj.type.endsWith('_2d')) ||
    (is2D && (obj.type.endsWith('_3d') || obj.type === 'cube' || obj.type === 'sphere' || obj.type === 'plane')) ||
    obj.hudLayout
  ) {
    return { shape: 'none', width: 0, height: 0, depth: 0 };
  }
  if (obj.type === 'invisible_block_3d') {
    // Never allow stray invisible blocks inside the middle walkable floor (|x| < 9.5 && |z| < 9.5);
    // invisible_block_3d acts strictly as perimeter/side boundary walls
    if (Math.abs(obj.position.x) < 9.5 && Math.abs(obj.position.z) < 9.5) {
      return { shape: 'none', width: 0, height: 0, depth: 0 };
    }
    return {
      shape: 'box',
      isTrigger: Boolean(obj.collider?.isTrigger),
      width: Math.max(0.5, 2.0 * obj.scale.x),
      height: Math.max(0.8, 2.0 * obj.scale.y),
      depth: Math.max(0.5, 2.0 * obj.scale.z),
    };
  }
  if (obj.collider) {
    if (obj.collider.shape === 'none') return obj.collider;
    return {
      ...obj.collider,
      width: Math.max(0.2, obj.collider.width * (obj.scale.x || 1)),
      height: Math.max(0.1, obj.collider.height * (obj.scale.y || 1)),
      depth: Math.max(0.2, obj.collider.depth * (obj.scale.z || 1)),
    };
  }
  if (obj.type === 'capsule_3d') {
    return {
      shape: 'capsule',
      width: Math.max(0.55, 1.0 * obj.scale.x),
      height: Math.max(0.8, 2.0 * obj.scale.y),
      depth: Math.max(0.55, 1.0 * obj.scale.z),
    };
  }
  if (obj.type === 'capsule_2d') {
    return {
      shape: 'capsule',
      width: Math.max(24, 58 * obj.scale.x),
      height: Math.max(40, 108 * obj.scale.y),
      depth: 1,
    };
  }
  if (obj.type === 'mirror_3d') {
    return {
      shape: 'box',
      width: Math.max(0.6, 2.8 * obj.scale.x),
      height: Math.max(0.8, 2.4 * obj.scale.y),
      depth: Math.max(0.4, 0.6 * obj.scale.z),
    };
  }
  if (obj.type === 'house_3d') {
    return {
      shape: 'box',
      width: Math.max(1.2, 3.4 * obj.scale.x),
      height: Math.max(1.2, 2.8 * obj.scale.y),
      depth: Math.max(1.2, 3.4 * obj.scale.z),
    };
  }
  if (obj.type === 'box_3d' || obj.type === 'cube') {
    return {
      shape: 'box',
      width: Math.max(0.5, 1.32 * obj.scale.x),
      height: Math.max(0.5, 1.28 * obj.scale.y),
      depth: Math.max(0.5, 1.32 * obj.scale.z),
    };
  }
  if (obj.type === 'jump_pad_3d') {
    return {
      shape: 'box',
      width: Math.max(0.8, 1.8 * obj.scale.x),
      height: Math.max(0.15, 0.28 * obj.scale.y),
      depth: Math.max(0.8, 1.8 * obj.scale.z),
    };
  }
  if (obj.type === 'fire_asteroid_3d') {
    return {
      shape: 'sphere',
      width: Math.max(0.8, 1.5 * obj.scale.x),
      height: Math.max(0.8, 1.5 * obj.scale.y),
      depth: Math.max(0.8, 1.5 * obj.scale.z),
    };
  }
  if (obj.type === 'sphere') {
    return {
      shape: 'sphere',
      width: Math.max(0.4, obj.scale.x),
      height: Math.max(0.4, obj.scale.y),
      depth: Math.max(0.4, obj.scale.z),
    };
  }
  if (obj.type === 'plane' || obj.type === 'road_3d') {
    return {
      shape: 'box',
      width: Math.max(1.0, 4.0 * obj.scale.x),
      height: Math.max(0.08, 0.14 * obj.scale.y),
      depth: Math.max(1.0, (obj.type === 'road_3d' ? 6.0 : 4.0) * obj.scale.z),
    };
  }
  if (is2D) {
    return {
      shape: 'circle2d',
      width: 78 * obj.scale.x,
      height: 78 * obj.scale.y,
      depth: 1,
    };
  }
  return {
    shape: 'box',
    width: Math.max(0.5, 1.1 * obj.scale.x),
    height: Math.max(0.5, 1.8 * obj.scale.y),
    depth: Math.max(0.5, 1.1 * obj.scale.z),
  };
}

function checkCollidersOverlap(
  a: LiveObjectState,
  b: LiveObjectState,
  is2D: boolean
): boolean {
  if (a.collider.shape === 'none' || b.collider.shape === 'none') return false;

  if (is2D || a.collider.shape === 'circle2d' || b.collider.shape === 'circle2d') {
    const rA = Math.max(12, a.collider.width * 0.5);
    const rB = Math.max(12, b.collider.width * 0.5);
    const dist = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
    return dist <= rA + rB;
  }

  if (a.collider.shape === 'sphere' || b.collider.shape === 'sphere') {
    const rA = Math.max(a.collider.width, a.collider.depth) * 0.55;
    const rB = Math.max(b.collider.width, b.collider.depth) * 0.55;
    const dist = Math.hypot(
      a.position.x - b.position.x,
      a.position.y - b.position.y,
      a.position.z - b.position.z
    );
    return dist <= rA + rB;
  }

  // 3D AABB overlap (models have bottom pivot at position.y, center on X/Z)
  const aMinX = a.position.x - a.collider.width * 0.5;
  const aMaxX = a.position.x + a.collider.width * 0.5;
  const aMinY = a.position.y;
  const aMaxY = a.position.y + a.collider.height;
  const aMinZ = a.position.z - a.collider.depth * 0.5;
  const aMaxZ = a.position.z + a.collider.depth * 0.5;

  const bMinX = b.position.x - b.collider.width * 0.5;
  const bMaxX = b.position.x + b.collider.width * 0.5;
  const bMinY = b.position.y;
  const bMaxY = b.position.y + b.collider.height;
  const bMinZ = b.position.z - b.collider.depth * 0.5;
  const bMaxZ = b.position.z + b.collider.depth * 0.5;

  return (
    aMinX <= bMaxX &&
    aMaxX >= bMinX &&
    aMinY <= bMaxY &&
    aMaxY >= bMinY &&
    aMinZ <= bMaxZ &&
    aMaxZ >= bMinZ
  );
}

class GameRuntimeManager {
  private isRunning = false;
  private playSessionToken = 0;
  private sceneType: SceneType = '3d';
  private liveStates = new Map<string, LiveObjectState>();
  private runtimeObjectsById = new Map<string, GameObject>();
  private spawnedObjects = new Map<string, GameObject>();
  private destroyedIds = new Set<string>();
  private dispatcher = new FireScriptEventDispatcher();
  private returnRegistry = new FireScriptReturnRegistry();
  private rafId = 0;
  private lastTime = 0;
  private debugSyncAccum = 0;
  private playSessionFlushAccum = 0;
  private fpsAccum = 0;
  private fpsFrameCount = 0;
  private fireCooldownAccum = 0;
  private shotHitScore = 0;
  private savedLightingSnapshot: { sceneId: string; settings: SceneLightingSettings } | null = null;
  private savedEndlessLoops = new Map<string, boolean>();
  private savedGraphicsQuality: 'low' | 'medium' | 'high' | undefined = undefined;

  getLiveState(objectId: string): LiveObjectState | undefined {
    return this.liveStates.get(objectId);
  }

  getAllLiveStates(): Map<string, LiveObjectState> {
    return this.liveStates;
  }

  private getLinked2DControlsForScene(scene: GameScene): GameObject[] {
    const projectScenes = useSceneStore.getState().project.scenes;
    const overlayIdSet = new Set(scene.hudOverlayIds || []);
    const linked: GameObject[] = [];
    for (const s of projectScenes) {
      if (s.id === scene.id) continue;
      for (const obj of s.objects) {
        if (
          obj.linked3dSceneId === scene.id &&
          (obj.linkMode === 'connect' || obj.linkMode === 'on_screen')
        ) {
          linked.push(obj);
        } else if (overlayIdSet.has(obj.id)) {
          linked.push(obj);
        }
      }
    }
    return linked;
  }

  getRenderableObjects(editorObjects: GameObject[]): GameObject[] {
    if (!this.isRunning) return editorObjects;
    const base = editorObjects.filter((o) => !this.destroyedIds.has(o.id));
    const spawned = Array.from(this.spawnedObjects.values()).filter(
      (o) => !this.destroyedIds.has(o.id)
    );
    return [...base, ...spawned];
  }

  private registerLiveObject(obj: GameObject): LiveObjectState {
    const runtimeStore = useRuntimeStore.getState();
    const is2D = this.sceneType === '2d';
    const compiled = compileFireScript(obj.fireScript || '');
    runtimeStore.setObjectDiagnostics(obj.id, compiled.diagnostics);

    if (compiled.diagnostics.some((d) => d.severity === 'error')) {
      const firstErr = compiled.diagnostics.find((d) => d.severity === 'error');
      runtimeStore.addLog('error', obj.name, `Line ${firstErr?.line}: ${firstErr?.message}`);
      runtimeStore.addConsoleEntry({
        tag: 'ERROR',
        source: obj.name,
        message: `Line ${firstErr?.line}: ${firstErr?.message}`,
        line: firstErr?.line,
      });
    }

    const interpreter = new FireScriptInterpreter(compiled.ast);
    const defaultGravity =
      obj.useGravity !== undefined
        ? obj.useGravity
        : obj.type === 'character_3d' ||
          obj.type === 'enemy_3d' ||
          obj.type === 'capsule_3d' ||
          obj.type === 'capsule_2d';

    const resolvedCollider = resolveDefaultCollider(obj, is2D);
    const resolvedSolidity: PhysicsSolidityMode =
      obj.physicsSolidity ??
      (resolvedCollider.isTrigger ||
      obj.type === 'chain_curtain' ||
      obj.type === 'smoke_box' ||
      obj.type === 'grass_3d' ||
      obj.type === 'leaf_3d'
        ? 'soft'
        : 'hard');

    const state: LiveObjectState = {
      id: obj.id,
      name: obj.name,
      tag: obj.tag,
      layer: obj.layer,
      position: { ...obj.position },
      rotation: { ...obj.rotation },
      scale: { ...obj.scale },
      speed: 5,
      velocityY: 0,
      wasAirborne: false,
      isGrounded: true,
      useGravity: defaultGravity,
      physicsSolidity: resolvedSolidity,
      collider: resolvedCollider,
      lastJumpAt: 0,
      activeAnim: 'Idle',
      animTime: 0,
      isStopped: false,
      pendingMoveDist: 0,
      pendingMoveDir: { x: 0, z: 1 },
      interpreter,
      ctx: null as unknown as ScriptExecutionContext,
    };

    state.ctx = this.buildContextForObject(state, obj);
    this.runtimeObjectsById.set(obj.id, obj);
    this.liveStates.set(obj.id, state);
    return state;
  }

  private initializeSceneRuntime(scene: GameScene) {
    const runtimeStore = useRuntimeStore.getState();

    for (const st of this.liveStates.values()) {
      st.interpreter.haltAllCoroutines();
    }

    this.sceneType = scene.type;
    this.liveStates.clear();
    this.runtimeObjectsById.clear();
    this.spawnedObjects.clear();
    this.destroyedIds.clear();
    this.dispatcher.clear();
    this.debugSyncAccum = 0;
    this.fpsAccum = 0;
    this.fpsFrameCount = 0;
    this.fireCooldownAccum = 0;
    this.shotHitScore = 0;
    useInputStore.getState().resetAllInputs();
    fireScriptSpeechService.stopAll();
    runtimeStore.clearScreenDisplays();
    runtimeStore.resetCameraRuntime();
    runtimeStore.setLiveDebugSnapshot([], []);
    runtimeStore.setLiveFpsMetrics(60, 16.7);

    for (const obj of scene.objects) {
      this.registerLiveObject(obj);
    }

    const linkedControls = this.getLinked2DControlsForScene(scene);
    for (const ctrl of linkedControls) {
      if (!this.liveStates.has(ctrl.id)) {
        this.registerLiveObject(ctrl);
      }
    }

    for (const st of this.liveStates.values()) {
      st.interpreter.triggerStart(st.ctx);
    }
    this.publishDebugSnapshot();
  }

  private publishDebugSnapshot() {
    const vars: LiveVariableWatchEntry[] = [];
    const loops: LiveLoopWatchEntry[] = [];

    for (const st of this.liveStates.values()) {
      const snap = st.interpreter.getDebugSnapshot(st.name);
      vars.push(...snap.variables);
      loops.push(...snap.loops);
    }

    for (const ret of this.returnRegistry.getAll()) {
      vars.push({
        key: ret.originalKey,
        value: typeof ret.value === 'object' ? JSON.stringify(ret.value) : String(ret.value),
        source: ret.sourceObject,
        scope: 'returned',
      });
    }

    useRuntimeStore.getState().setLiveDebugSnapshot(vars, loops);
  }

  startPlayMode() {
    if (this.isRunning) return;
    const sceneStore = useSceneStore.getState();
    const runtimeStore = useRuntimeStore.getState();
    let scene = sceneStore.getActiveScene();
    if (scene.isHudScene && scene.linkedTarget3dId) {
      const linkedTarget = sceneStore.project.scenes.find(
        (s) => s.id === scene.linkedTarget3dId
      );
      if (linkedTarget) {
        sceneStore.setActiveScene(linkedTarget.id);
        scene = linkedTarget;
      }
    }

    this.playSessionToken++;
    this.playSessionFlushAccum = 0;
    this.returnRegistry.clear();
    runtimeStore.resetAdPlaybackPolicy();
    this.savedLightingSnapshot = {
      sceneId: scene.id,
      settings: structuredClone(scene.lightingSettings),
    };
    this.savedEndlessLoops.clear();
    for (const o of scene.objects) {
      this.savedEndlessLoops.set(o.id, Boolean(o.endlessLoop));
    }
    this.savedGraphicsQuality = sceneStore.project.settings.graphicsQuality;
    audioService.setEnabled(sceneStore.project.settings.audioEnabled);
    audioService.setMasterVolume(sceneStore.project.settings.masterVolume ?? 0.85);
    if (
      scene.type === '3d' &&
      scene.lightingSettings.weatherEnabled &&
      scene.lightingSettings.weatherPreset &&
      scene.lightingSettings.weatherPreset !== 'none' &&
      scene.lightingSettings.weatherSoundEnabled !== false
    ) {
      audioService.startWeatherAmbience(scene.lightingSettings.weatherPreset);
    }

    this.initializeSceneRuntime(scene);

    inputManager.start({
      onJump: () => this.dispatchButtonEvent('Jump_Btn', true),
      onRun: (active) => this.dispatchButtonEvent('Run_Btn', active),
    });

    this.isRunning = true;
    this.lastTime = performance.now();
    runtimeStore.setPlaying(true);
    runtimeStore.addLog(
      'info',
      'Runtime',
      `Live Play started on ${scene.name} (${scene.type.toUpperCase()}).`
    );

    const tick = (now: number) => {
      if (!this.isRunning) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.stepSimulation(dt);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopPlayMode() {
    if (!this.isRunning) return;
    this.isRunning = false;
    this.playSessionToken++;
    cancelAnimationFrame(this.rafId);
    inputManager.stop();
    for (const st of this.liveStates.values()) {
      st.interpreter.haltAllCoroutines();
    }
    this.dispatcher.clear();
    this.liveStates.clear();
    this.runtimeObjectsById.clear();
    this.spawnedObjects.clear();
    this.destroyedIds.clear();
    this.returnRegistry.clear();
    fireScriptSpeechService.stopAll();
    audioService.stopWeatherAmbience();

    if (this.savedLightingSnapshot) {
      const { sceneId, settings } = this.savedLightingSnapshot;
      const sceneStore = useSceneStore.getState();
      if (sceneStore.getActiveScene().id === sceneId) {
        sceneStore.updateSceneLighting(settings);
      }
      this.savedLightingSnapshot = null;
    }

    if (this.savedEndlessLoops.size > 0) {
      const sceneStore = useSceneStore.getState();
      for (const [id, prevVal] of this.savedEndlessLoops.entries()) {
        const curObj = sceneStore.getActiveScene().objects.find((o) => o.id === id);
        if (curObj && Boolean(curObj.endlessLoop) !== prevVal) {
          sceneStore.updateObject(id, { endlessLoop: prevVal }, false);
        }
      }
      this.savedEndlessLoops.clear();
    }

    if (this.savedGraphicsQuality !== undefined) {
      useSceneStore
        .getState()
        .updateEngineSettings({ graphicsQuality: this.savedGraphicsQuality });
      this.savedGraphicsQuality = undefined;
    }

    if (this.playSessionFlushAccum >= 0.5) {
      usePlatformStore.getState().recordAppPlaySession(this.playSessionFlushAccum);
      this.playSessionFlushAccum = 0;
    }

    const runtimeStore = useRuntimeStore.getState();
    runtimeStore.setPlaying(false);
    runtimeStore.setActiveAdPreview(null);
    runtimeStore.resetAdPlaybackPolicy();
    runtimeStore.setRecordingState(false, 0);
    runtimeStore.setStreamingState(false, null, '');
    runtimeStore.clearScreenDisplays();
    runtimeStore.resetCameraRuntime();
    runtimeStore.setLiveDebugSnapshot([], []);
    runtimeStore.bumpRuntimeObjectVersion();
    runtimeStore.addLog('info', 'Runtime', 'Play mode stopped. Editor state preserved.');
  }

  dispatchClickEvent(objectId: string) {
    if (!this.isRunning) return;
    const target = this.liveStates.get(objectId);
    if (!target) return;
    this.dispatcher.enqueue({
      type: 'click',
      targetObjectId: objectId,
      argument: target.name,
    });
  }

  dispatchMessageEvent(msgName: string) {
    if (!this.isRunning) return;
    this.dispatcher.enqueue({
      type: 'message',
      argument: msgName,
    });
  }

  grantAdReward(adName: string) {
    if (!this.isRunning) return;
    this.returnRegistry.publishValue('Status', 'Reward Granted', 'AdSystem');
    this.returnRegistry.publishValue('RewardAd', adName, 'AdSystem');
    const rt = useRuntimeStore.getState();
    rt.setActiveAdPreview(null);
    rt.addConsoleEntry({
      tag: 'AD',
      source: 'AdSystem',
      message: `Reward granted for "${adName}" -> Status = back`,
    });
    this.dispatcher.enqueue({
      type: 'ad_reward',
      argument: adName,
    });
    for (const liveSt of this.liveStates.values()) {
      liveSt.interpreter.refreshReactiveDisplays(liveSt.ctx);
    }
  }

  private findPrimaryHeroState(attachedTargetId?: string | null): LiveObjectState | undefined {
    if (attachedTargetId && this.liveStates.has(attachedTargetId)) {
      return this.liveStates.get(attachedTargetId);
    }
    // Check if any joystick has an explicit attachedTo target in the current scene or linked HUD
    for (const obj of this.runtimeObjectsById.values()) {
      if (obj.type === 'joystick' && obj.attachedTo && this.liveStates.has(obj.attachedTo)) {
        return this.liveStates.get(obj.attachedTo);
      }
    }
    // Prefer character_3d / character_2d first so adding a capsule_3d doesn't hijack character controls
    for (const st of this.liveStates.values()) {
      const obj = this.runtimeObjectsById.get(st.id);
      if (
        obj?.type === 'character_3d' ||
        obj?.type === 'character_2d' ||
        st.tag === 'Player' ||
        st.name.toLowerCase().includes('hero')
      ) {
        return st;
      }
    }
    for (const st of this.liveStates.values()) {
      const obj = this.runtimeObjectsById.get(st.id);
      if (
        obj?.type === 'capsule_3d' ||
        obj?.type === 'capsule_2d' ||
        st.name.toLowerCase().includes('capsule')
      ) {
        return st;
      }
    }
    return undefined;
  }

  fireProjectileFromHero(
    angleOffsetDeg = 0,
    attachedTargetId?: string | null
  ): LiveObjectState | null {
    if (!this.isRunning) return null;
    const hero = this.findPrimaryHeroState(attachedTargetId);
    if (!hero) return null;

    const is2D = this.sceneType === '2d';
    let aimYawDeg = hero.rotation.y + angleOffsetDeg;

    // When Scope is open or an enemy is nearby, gently assist aim towards closest enemy
    if (!is2D && angleOffsetDeg === 0) {
      let bestDist = 26;
      for (const other of this.liveStates.values()) {
        if (other.id === hero.id) continue;
        const otherObj = this.runtimeObjectsById.get(other.id);
        const isEnemy =
          otherObj?.type === 'enemy_3d' ||
          other.tag === 'Enemy' ||
          other.name.toLowerCase().includes('guard') ||
          other.name.toLowerCase().includes('drone') ||
          other.name.toLowerCase().includes('enemy');
        if (!isEnemy) continue;
        const dx = other.position.x - hero.position.x;
        const dz = other.position.z - hero.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < bestDist && dist > 0.4) {
          bestDist = dist;
          aimYawDeg = (Math.atan2(dx, dz) * 180) / Math.PI;
          hero.rotation.y = aimYawDeg;
        }
      }
    }

    // Keep active projectile pool capped at 10 to prevent any GC or 3D mesh lag during rapid fire
    const existingProjectiles: string[] = [];
    for (const [spId, spObj] of this.spawnedObjects.entries()) {
      if (spObj.tag === 'Projectile' || spObj.name.startsWith('Energy_Bolt')) {
        existingProjectiles.push(spId);
      }
    }
    while (existingProjectiles.length >= 10) {
      const oldestId = existingProjectiles.shift();
      if (oldestId) {
        const oldSt = this.liveStates.get(oldestId);
        oldSt?.interpreter.haltAllCoroutines();
        this.destroyedIds.add(oldestId);
        this.liveStates.delete(oldestId);
        this.spawnedObjects.delete(oldestId);
      }
    }

    const yawRad = (aimYawDeg * Math.PI) / 180;
    const forwardX = Math.sin(yawRad);
    const forwardZ = Math.cos(yawRad);

    const scene = useSceneStore.getState().getActiveScene();
    const existingTemplate = scene.objects.find(
      (o) => o.name.toLowerCase() === 'energy_bolt' || o.tag === 'Projectile'
    );

    const boltTemplate: GameObject = existingTemplate
      ? structuredClone(existingTemplate)
      : {
          id: 'tpl_energy_bolt',
          name: 'Energy_Bolt',
          type: is2D ? 'sphere_2d' : 'sphere',
          tag: 'Projectile',
          layer: is2D ? '2D' : '3D',
          position: { x: 0, y: 1, z: 0 },
          rotation: { x: 0, y: aimYawDeg, z: 0 },
          scale: is2D ? { x: 0.34, y: 0.34, z: 1 } : { x: 0.32, y: 0.32, z: 0.32 },
          material: {
            color: '#22D3EE',
            roughness: 0.15,
            metalness: 0.85,
            opacity: 1,
            emissive: '#06B6D4',
            emissiveIntensity: 1.35,
            smoothingAngle: 30,
            segments: 14,
            pivotMode: 'center',
          },
          collider: is2D
            ? { shape: 'circle2d', isTrigger: true, width: 26, height: 26, depth: 1 }
            : { shape: 'sphere', isTrigger: true, width: 0.55, height: 0.55, depth: 0.55 },
          useGravity: false,
          fireScript: `on start:\n  speed = 24p\n  move forward = 32p\n;\n\non hit "Cyber_Guard":\n  destroy = "self"\n;\n\non hit "Target_Drone":\n  destroy = "self"\n;`,
          attachedTo: null,
          animationId: null,
          visible: true,
          zIndex: 14,
        };

    boltTemplate.rotation = { x: 0, y: aimYawDeg, z: 0 };
    boltTemplate.tag = 'Projectile';
    boltTemplate.useGravity = false;

    const spawnPos: Vec3 = is2D
      ? {
          x: Number((hero.position.x + 52).toFixed(1)),
          y: Number(hero.position.y.toFixed(1)),
          z: 0,
        }
      : {
          x: Number((hero.position.x + forwardX * 1.15).toFixed(2)),
          y: Number(Math.max(0.85, hero.position.y + 0.95).toFixed(2)),
          z: Number((hero.position.z + forwardZ * 1.15).toFixed(2)),
        };

    const created = this.spawnRuntimeClone(boltTemplate, spawnPos, aimYawDeg);
    created.speed = 24;
    created.ctx.speed = 24;
    created.pendingMoveDir = is2D ? { x: 1, z: 0 } : { x: forwardX, z: forwardZ };
    created.pendingMoveDist = is2D ? 560 : 30;
    audioService.playEffect('scope');
    return created;
  }

  triggerCharacterSkill(sourceButtonId?: string) {
    if (!this.isRunning) return;
    const inputStore = useInputStore.getState();
    const nowMs = Date.now();
    inputStore.setSkillActiveUntil(nowMs + 4500);

    const scene = useSceneStore.getState().getActiveScene();
    const btnObj = sourceButtonId
      ? scene.objects.find((o) => o.id === sourceButtonId)
      : undefined;
    const hero = this.findPrimaryHeroState(btnObj?.attachedTo);

    if (hero) {
      hero.isStopped = false;
      hero.speed = 15;
      hero.ctx.speed = 15;
      hero.activeAnim = 'Spin_Attack';
      hero.animTime = 0;
      hero.ctx.jumpByHeight(3.4);
      hero.ctx.moveForwardBy(5.5);

      // Fire 3-bolt Nova Surge burst
      this.fireProjectileFromHero(-16, hero.id);
      this.fireProjectileFromHero(0, hero.id);
      this.fireProjectileFromHero(16, hero.id);

      useRuntimeStore
        .getState()
        .setScreenDisplay('Skill', '⚡ CYBER NOVA SURGE (SPEED + SHIELD + BLAST)', hero.name, true);
      useRuntimeStore.getState().addConsoleEntry({
        tag: 'ANIM',
        source: hero.name,
        message: 'Activated Character Skill: Cyber Nova Surge (15p Speed + 3x Plasma Burst)',
      });
    }
    audioService.playEffect('jump');
  }

  dispatchButtonEvent(buttonName: string, pressed: boolean, sourceObjectId?: string) {
    if (!this.isRunning) return;
    const inputStore = useInputStore.getState();
    inputStore.setButtonState(buttonName, pressed);

    const scene = useSceneStore.getState().getActiveScene();
    const renderables = [
      ...this.getRenderableObjects(scene.objects),
      ...this.getLinked2DControlsForScene(scene),
    ];
    const btnObj = renderables.find(
      (o) => (sourceObjectId && o.id === sourceObjectId) || o.name === buttonName
    );
    const lowerName = buttonName.toLowerCase();
    const heroState = this.findPrimaryHeroState(btnObj?.attachedTo);

    // 1. Scope Button (Scope_Btn / button_scope)
    if (btnObj?.type === 'button_scope' || lowerName.includes('scope')) {
      audioService.playEffect('scope');
      useRuntimeStore.getState().setCameraRuntime({
        cameraZoom: pressed ? 2.65 : 1,
      });
    }

    // 2. Run Button (Run_Btn / button_run)
    if (btnObj?.type === 'button_run' || lowerName === 'run_btn') {
      if (heroState) {
        heroState.isStopped = false;
        heroState.speed = pressed ? 12 : 5;
        heroState.ctx.speed = pressed ? 12 : 5;
        heroState.activeAnim = pressed ? 'Sprint' : 'Idle';
        if (!pressed) {
          heroState.pendingMoveDist = 0;
        }
      }
    }

    // 3. Jump Button (Jump_Btn / button_jump)
    if (pressed && (btnObj?.type === 'button_jump' || lowerName.includes('jump'))) {
      audioService.playEffect('jump');
      if (heroState) {
        heroState.ctx.jumpByHeight(4.2);
        heroState.activeAnim = 'Jump';
        heroState.animTime = 0;
      }
    }

    // 4. Fire Button (Fire_Btn / button_fire)
    if (pressed && (btnObj?.type === 'button_fire' || lowerName.includes('fire') || lowerName.includes('shoot'))) {
      this.fireCooldownAccum = 0;
      this.fireProjectileFromHero(0, btnObj?.attachedTo);
    }

    // 5. Character Skill Button (Skill_Btn / button_skill / Custom_Btn)
    if (
      pressed &&
      (btnObj?.type === 'button_skill' ||
        btnObj?.type === 'button_custom' ||
        lowerName.includes('skill') ||
        lowerName === 'custom_btn')
    ) {
      this.triggerCharacterSkill(btnObj?.id);
    }

    if (pressed && btnObj && btnObj.animationId && btnObj.attachedTo) {
      const animClip = useSceneStore
        .getState()
        .project.animations.find((a) => a.id === btnObj.animationId);
      const targetState = this.liveStates.get(btnObj.attachedTo);
      if (animClip && targetState) {
        targetState.activeAnim = animClip.name;
        targetState.animTime = 0;
        useRuntimeStore
          .getState()
          .addLog(
            'event',
            btnObj.name,
            `Playing assigned animation "${animClip.name}" on ${targetState.name}`
          );
      }
    }

    this.dispatcher.enqueue({
      type: pressed ? 'button_press' : 'button_release',
      argument: buttonName,
      targetObjectId: btnObj?.attachedTo || heroState?.id || btnObj?.id,
    });

    if (btnObj) {
      this.dispatcher.enqueue({
        type: pressed ? 'press' : 'release',
        argument: btnObj.name,
        targetObjectId: btnObj.id,
      });
      if (btnObj.attachedTo) {
        this.dispatcher.enqueue({
          type: pressed ? 'press' : 'release',
          argument: btnObj.name,
          targetObjectId: btnObj.attachedTo,
        });
      }
    }
  }

  private spawnRuntimeClone(
    template: GameObject,
    nearPos?: Vec3,
    overrideYawDeg?: number
  ): LiveObjectState {
    const clone: GameObject = {
      ...structuredClone(template),
      id: `rt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${template.name}_${this.spawnedObjects.size + 1}`,
      position: nearPos
        ? { ...nearPos }
        : {
            x: Number((template.position.x + (Math.random() - 0.5) * 1.4).toFixed(2)),
            y: template.position.y,
            z: Number((template.position.z + (Math.random() - 0.5) * 1.4).toFixed(2)),
          },
      rotation:
        overrideYawDeg !== undefined
          ? { ...template.rotation, y: overrideYawDeg }
          : { ...template.rotation },
      visible: true,
    };
    this.spawnedObjects.set(clone.id, clone);
    const live = this.registerLiveObject(clone);
    live.interpreter.triggerStart(live.ctx);
    useRuntimeStore.getState().bumpRuntimeObjectVersion();
    return live;
  }

  private buildContextForObject(state: LiveObjectState, obj: GameObject): ScriptExecutionContext {
    const is2D = this.sceneType === '2d';
    const scaleFactor = is2D ? 28 : 1;

    return {
      objectId: obj.id,
      objectName: obj.name,
      activeAnim: state.activeAnim,
      isStopped: false,
      speed: state.speed,
      returnRegistry: this.returnRegistry,

      moveForwardBy: (dist) => {
        if (state.isStopped) return;
        const yawRad = (state.rotation.y * Math.PI) / 180;
        const sign = dist < 0 ? -1 : 1;
        state.pendingMoveDir = {
          x: Math.sin(yawRad) * sign,
          z: Math.cos(yawRad) * sign,
        };
        state.pendingMoveDist = Math.abs(dist) * (is2D ? 18 : 1);
        if (state.activeAnim === 'Idle') {
          state.activeAnim = 'Walk';
        }
      },

      moveBackwardBy: (dist) => {
        if (state.isStopped) return;
        const yawRad = (state.rotation.y * Math.PI) / 180;
        const sign = dist < 0 ? 1 : -1;
        state.pendingMoveDir = {
          x: Math.sin(yawRad) * sign,
          z: Math.cos(yawRad) * sign,
        };
        state.pendingMoveDist = Math.abs(dist) * (is2D ? 18 : 1);
      },

      moveLeftBy: (dist) => {
        if (state.isStopped) return;
        state.position.x -= dist * 0.2 * scaleFactor;
      },

      moveRightBy: (dist) => {
        if (state.isStopped) return;
        state.position.x += dist * 0.2 * scaleFactor;
      },

      moveByAxis: (axisX, axisY, speed) => {
        if (state.isStopped) return;
        const mag = Math.hypot(axisX, axisY);
        if (mag < 0.04) return;
        if (is2D) {
          state.position.x += axisX * speed * 26;
          state.position.y -= axisY * speed * 26;
        } else {
          state.position.x += axisX * speed;
          state.position.z -= axisY * speed;
          state.rotation.y = (Math.atan2(axisX, -axisY) * 180) / Math.PI;
        }
        if (state.activeAnim === 'Idle') {
          state.activeAnim = state.speed > 8 ? 'Sprint' : 'Walk';
        }
      },

      turnByDegrees: (deg) => {
        state.rotation.y = (state.rotation.y + deg) % 360;
      },

      rotateTowards: (targetName) => {
        for (const other of this.liveStates.values()) {
          if (other.name === targetName) {
            const dx = other.position.x - state.position.x;
            const dz = other.position.z - state.position.z;
            state.rotation.y = (Math.atan2(dx, dz) * 180) / Math.PI;
            break;
          }
        }
      },

      jumpByHeight: (height) => {
        const now = performance.now();
        if (now - state.lastJumpAt < 180) return;
        if (is2D) {
          if (state.isGrounded || state.position.y >= 38) {
            state.velocityY = -Math.sqrt(2 * 980 * Math.max(1, height * 28));
            state.wasAirborne = true;
            state.isGrounded = false;
            state.lastJumpAt = now;
            audioService.playEffect('jump');
          }
        } else if (state.isGrounded || state.position.y <= 0.05) {
          state.velocityY = Math.sqrt(2 * 18 * Math.max(1, height));
          state.wasAirborne = true;
          state.isGrounded = false;
          state.lastJumpAt = now;
          audioService.playEffect('jump');
        }
      },

      playAnimation: (animName) => {
        const clean = animName.trim();
        const lower = clean.toLowerCase();
        const animations = useSceneStore.getState().project.animations;
        const foundClip = animations.find((a) => a.name.toLowerCase() === lower);

        if (!foundClip && !BUILTIN_ANIM_STATES.has(lower)) {
          useRuntimeStore.getState().addConsoleEntry({
            tag: 'ERROR',
            source: state.name,
            message: `Animation "${clean}" not found. Create or import it in Animation Studio.`,
          });
          return;
        }

        state.activeAnim = foundClip ? foundClip.name : clean;
        state.animTime = 0;
        if (lower === 'alert') {
          audioService.playEffect('alert');
        }
        useRuntimeStore.getState().addConsoleEntry({
          tag: 'ANIM',
          source: state.name,
          message: `Playing animation "${state.activeAnim}"`,
        });
      },

      playAudio: (audioName) => {
        const scene = useSceneStore.getState().getActiveScene();
        const renderables = this.getRenderableObjects(scene.objects);
        return audioService.playNamedAudio(audioName, renderables);
      },

      setTag: (tagName) => {
        state.tag = tagName;
        const runtimeObj = this.runtimeObjectsById.get(state.id);
        if (runtimeObj) runtimeObj.tag = tagName;
      },

      setLayer: (layerName) => {
        const normalized = layerName as ObjectLayer;
        state.layer = normalized;
        const runtimeObj = this.runtimeObjectsById.get(state.id);
        if (runtimeObj) runtimeObj.layer = normalized;
      },

      spawnObject: (targetName) => {
        const lower = targetName.toLowerCase();
        if (
          lower === 'energy_bolt' ||
          lower === 'bullet' ||
          lower === 'plasma_bolt' ||
          lower === 'laser_bolt'
        ) {
          const bolt = this.fireProjectileFromHero(0, state.id);
          return {
            ok: Boolean(bolt),
            message: bolt ? `Fired "${bolt.name}".` : `Fired "${targetName}".`,
          };
        }
        const proj = useSceneStore.getState().project;
        const scene = useSceneStore.getState().getActiveScene();
        const prefab = (proj.prefabs || []).find(
          (p) => p.name.toLowerCase() === lower || p.name.toLowerCase() === `${lower}_prefab`
        );
        const sceneTemplate = scene.objects.find((o) => o.name.toLowerCase() === lower);
        const template = prefab || sceneTemplate;
        if (!template) {
          const fallbackBolt = this.fireProjectileFromHero(0, state.id);
          return {
            ok: Boolean(fallbackBolt),
            message: `Spawned dynamic projectile for "${targetName}".`,
          };
        }
        const yawRad = (state.rotation.y * Math.PI) / 180;
        const created = this.spawnRuntimeClone(
          template,
          {
            x: Number((state.position.x + (is2D ? 48 : Math.sin(yawRad) * 1.4)).toFixed(2)),
            y: state.position.y,
            z: Number((state.position.z + (is2D ? 0 : Math.cos(yawRad) * 1.4)).toFixed(2)),
          },
          state.rotation.y
        );
        return {
          ok: true,
          message: `Spawned "${created.name}" from "${template.name}".`,
        };
      },

      cloneObject: (targetName) => {
        const lower = targetName.toLowerCase();
        const template =
          lower === 'self'
            ? this.runtimeObjectsById.get(state.id)
            : Array.from(this.runtimeObjectsById.values()).find(
                (o) => o.name.toLowerCase() === lower
              );
        if (!template) {
          return { ok: false, message: `Clone failed: "${targetName}" not found.` };
        }
        const created = this.spawnRuntimeClone(template, {
          x: Number((state.position.x + (is2D ? 42 : 1.2)).toFixed(2)),
          y: state.position.y,
          z: Number((state.position.z + (is2D ? 0 : 1.2)).toFixed(2)),
        });
        return { ok: true, message: `Cloned "${created.name}".` };
      },

      destroyObject: (targetName) => {
        const lower = targetName.toLowerCase();
        const toDestroy: LiveObjectState[] = [];
        if (lower === 'self') {
          toDestroy.push(state);
        } else {
          for (const candidate of this.liveStates.values()) {
            if (
              candidate.name.toLowerCase() === lower ||
              (candidate.tag && candidate.tag.toLowerCase() === lower)
            ) {
              toDestroy.push(candidate);
            }
          }
        }
        if (toDestroy.length === 0) {
          return { ok: false, message: `Destroy skipped: "${targetName}" not found.` };
        }
        for (const victim of toDestroy) {
          victim.interpreter.haltAllCoroutines();
          this.destroyedIds.add(victim.id);
          this.liveStates.delete(victim.id);
          this.spawnedObjects.delete(victim.id);
        }
        useRuntimeStore.getState().bumpRuntimeObjectVersion();
        return {
          ok: true,
          message: `Destroyed ${toDestroy.map((v) => v.name).join(', ')}.`,
        };
      },

      stopMovement: () => {
        state.isStopped = true;
        state.pendingMoveDist = 0;
        state.speed = 0;
      },

      setSkyPreset: (skyName) => {
        const preset = resolveSkyPreset(skyName);
        if (!preset) {
          return {
            ok: false,
            message: `Unknown sky "${skyName}". Supported: Day, Night, Evening, Rainy, Studio.`,
          };
        }
        useSceneStore.getState().updateSceneLighting(buildLightingPatchForSky(preset));
        return { ok: true, message: `Sky changed to "${preset.label}".` };
      },

      setWeatherPreset: (weatherName) => {
        const weather = resolveWeatherPreset(weatherName);
        if (!weather) {
          return {
            ok: false,
            message: `Unknown weather "${weatherName}". Supported: Rain, Autumn, Winter, Summer, None.`,
          };
        }
        const sceneStore = useSceneStore.getState();
        const lighting = sceneStore.getActiveScene().lightingSettings;
        sceneStore.updateSceneLighting({
          weatherPreset: weather.id,
          weatherEnabled: weather.id !== 'none',
          fogDensity: Math.max(lighting.fogDensity || 0.014, 0.014 + weather.fogBoost),
          exposure: weather.id === 'summer' ? 1.24 : lighting.exposure,
        });
        if (lighting.weatherSoundEnabled !== false) {
          audioService.startWeatherAmbience(weather.id);
        } else {
          audioService.stopWeatherAmbience();
        }
        return { ok: true, message: `Weather changed to "${weather.label}".` };
      },

      setEndlessLoop: (targetName, enabled) => {
        const sceneStore = useSceneStore.getState();
        const scene = sceneStore.getActiveScene();
        const clean = targetName.trim().toLowerCase();
        const targetObj =
          clean === 'self' || !clean
            ? obj
            : scene.objects.find((o) => o.name.toLowerCase() === clean) ||
              scene.objects.find((o) => o.type === 'plane' || o.type === 'background_2d');
        if (!targetObj) {
          return {
            ok: false,
            message: `Loop target "${targetName}" not found in active scene.`,
          };
        }
        sceneStore.updateObject(targetObj.id, { endlessLoop: enabled }, false);
        return {
          ok: true,
          message: enabled
            ? `Endless Loop enabled on "${targetObj.name}".`
            : `Unlooped "${targetObj.name}" back to single-instance mode.`,
        };
      },

      setGraphicsQuality: (quality) => {
        const q = quality.trim().toLowerCase();
        if (q !== 'low' && q !== 'medium' && q !== 'high') {
          return {
            ok: false,
            message: `Unknown graphics quality "${quality}". Use "Low", "Medium", or "High".`,
          };
        }
        useSceneStore.getState().updateEngineSettings({ graphicsQuality: q });
        return { ok: true, message: `Graphics quality set to ${q.toUpperCase()}.` };
      },

      setRecordAction: (action) => {
        const a = action.trim().toLowerCase();
        const rt = useRuntimeStore.getState();
        if (a === 'stop' || a === 'off' || a === 'false') {
          rt.setRecordingState(false);
          return { ok: true, message: 'Screen recording stopped.' };
        }
        if (a === 'toggle') {
          const next = !rt.isRecording;
          rt.setRecordingState(next, next ? 0 : rt.recordingSeconds);
          return {
            ok: true,
            message: next ? 'Screen recording started.' : 'Screen recording stopped.',
          };
        }
        rt.setRecordingState(true, 0);
        return { ok: true, message: 'Screen recording started.' };
      },

      setMic: (enabled) => {
        useRuntimeStore.getState().setMicEnabled(enabled);
        return { ok: true, message: `Microphone turned ${enabled ? 'ON' : 'OFF'}.` };
      },

      setFacecam: (enabled) => {
        useRuntimeStore.getState().setFacecamEnabled(enabled);
        return { ok: true, message: `Facecam preview turned ${enabled ? 'ON' : 'OFF'}.` };
      },

      setLiveStream: (mode) => {
        const m = mode.trim().toLowerCase();
        const rt = useRuntimeStore.getState();
        if (m === 'stop' || m === 'off' || m === 'false') {
          rt.setStreamingState(false, null, '');
          return { ok: true, message: 'Live stream ended.' };
        }
        if (m === 'youtube' || m === 'instagram' || m === 'facebook') {
          if (obj.id) {
            rt.setLiveStreamModalObjId(obj.id);
          }
          return { ok: true, message: `Opened ${m.toUpperCase()} Live Stream setup.` };
        }
        if (m === 'setup' || m === 'open') {
          rt.setLiveStreamModalObjId(obj.id);
          return { ok: true, message: 'Opened Live Stream configuration modal.' };
        }
        return {
          ok: true,
          message: `Live stream signal "${mode}" processed.`,
        };
      },

      setLodEnabled: (enabled) => {
        useSceneStore.getState().updateEngineSettings({ lodEnabled: enabled });
        return { ok: true, message: `LOD optimization ${enabled ? 'ENABLED' : 'DISABLED'}.` };
      },

      setChunkStreamingEnabled: (enabled) => {
        useSceneStore.getState().updateEngineSettings({ chunkStreamingEnabled: enabled });
        return {
          ok: true,
          message: `Chunk streaming ${enabled ? 'ENABLED' : 'DISABLED'}.`,
        };
      },

      setActiveCamera: (camName) => {
        useRuntimeStore.getState().setCameraRuntime({ activeCameraName: camName });
      },

      setCameraFollow: (targetName) => {
        for (const candidate of this.liveStates.values()) {
          if (candidate.name === targetName) {
            useRuntimeStore.getState().setCameraRuntime({ cameraFollowTargetId: candidate.id });
            break;
          }
        }
      },

      setCameraDistance: (dist) => {
        useRuntimeStore.getState().setCameraRuntime({ cameraDistance: Math.max(2, dist) });
      },

      setCameraHeight: (height) => {
        useRuntimeStore.getState().setCameraRuntime({ cameraHeight: Math.max(0.5, height) });
      },

      setCameraZoom: (zoom) => {
        useRuntimeStore
          .getState()
          .setCameraRuntime({ cameraZoom: Math.max(0.5, Math.min(4, zoom)) });
      },

      getJoystickAxis: () => {
        return useInputStore.getState().normalizedAxes;
      },

      setScreenDisplay: (key, value, visible = true) => {
        useRuntimeStore.getState().setScreenDisplay(key, value, obj.name, visible);
      },

      hideScreenDisplay: (key) => {
        useRuntimeStore.getState().hideScreenDisplay(key);
      },

      sendMessage: (msgName) => {
        this.dispatchMessageEvent(msgName);
      },

      openPanelOrScene: (targetName) => {
        const lower = targetName.trim().toLowerCase();
        const mappedPanel = ALLOWED_PANELS[lower];
        if (mappedPanel) {
          useRuntimeStore.getState().setActiveInGamePanel(mappedPanel);
          return { opened: true, message: `Opened UI panel "${mappedPanel}".` };
        }
        const scenes = useSceneStore.getState().project.scenes;
        const foundScene = scenes.find((s) => s.name.toLowerCase() === lower);
        if (foundScene) {
          return this.shiftSceneInternal(foundScene);
        }
        return {
          opened: false,
          message: `Panel or scene "${targetName}" not recognized. Allowed: Inventory, Settings, Game Menu, or an existing Scene name.`,
        };
      },

      openMultiMediaPicker: (mediaKind) => {
        triggerScriptMultiMediaPicker(mediaKind, obj.id, (commaSeparatedNames) => {
          this.returnRegistry.publishValue(mediaKind, commaSeparatedNames, obj.name);
        });
      },

      shiftScene: (sceneName) => {
        const lower = sceneName.trim().toLowerCase();
        const scenes = useSceneStore.getState().project.scenes;
        const foundScene = scenes.find((s) => s.name.toLowerCase() === lower);
        if (!foundScene) {
          return {
            shifted: false,
            message: `Scene or page "${sceneName}" not found in current project.`,
          };
        }
        const res = this.shiftSceneInternal(foundScene);
        return { shifted: res.opened, message: res.message };
      },

      setAdChannelPolicy: (channel, allowed) => {
        useRuntimeStore.getState().setAdPlaybackPolicy(channel, allowed);
      },

      triggerAd: (adName, isReward) => {
        const clean = adName.trim();
        const lower = clean.toLowerCase();
        const project = useSceneStore.getState().project;
        const platformState = usePlatformStore.getState();
        const rtState = useRuntimeStore.getState();

        let matchedObj: GameObject | undefined;
        for (const sc of project.scenes) {
          matchedObj = sc.objects.find(
            (o) =>
              o.type === 'ad_widget' &&
              (o.name.toLowerCase() === lower || o.adConfig?.adName.toLowerCase() === lower)
          );
          if (matchedObj) break;
        }
        const validPoolAds = platformState.platformAds.filter(
          (a) => a.active && !isAdBlockedByAdmin(a, platformState.blockedAdRules)
        );
        const globalEightPool = [
          ...validPoolAds.filter((a) => a.sourceRole !== 'admin').slice(0, 6),
          ...validPoolAds.filter((a) => a.sourceRole === 'admin').slice(0, 2),
        ].slice(0, 8);
        const poolPick =
          globalEightPool.length > 0
            ? globalEightPool[Math.floor(Date.now() / 10000) % globalEightPool.length]
            : undefined;

        const matchedPlatformAd =
          validPoolAds.find(
            (a) => a.name.toLowerCase() === lower || a.adId20.toLowerCase() === lower
          ) ??
          (!matchedObj ? poolPick : undefined);

        const widgetHasOwnMedia = Boolean(
          matchedObj?.adConfig?.mediaUrl ||
            matchedObj?.adConfig?.videoUrl ||
            matchedObj?.adConfig?.inAppAdId
        );

        const resolvedAd: import('../types/scene').AdSetupConfig = matchedObj?.adConfig
          ? matchedObj.adConfig.setupMode === 'in_app' && !widgetHasOwnMedia && poolPick
            ? {
                ...matchedObj.adConfig,
                format: isReward ? 'reward' : matchedObj.adConfig.format || poolPick.format || 'banner',
                inAppAdId: poolPick.id,
                adId20: poolPick.adId20,
                userAppId: poolPick.userAppId,
                projectId: poolPick.projectId,
                creatorEmail: poolPick.creatorEmail,
                linkUrl: poolPick.linkUrl,
                mediaUrl: poolPick.photoUrl,
                videoUrl: poolPick.videoUrl,
                mediaType: poolPick.mediaType,
              }
            : {
                ...matchedObj.adConfig,
                format: isReward ? 'reward' : matchedObj.adConfig.format,
              }
          : matchedPlatformAd
          ? {
              adName: matchedPlatformAd.name,
              format: isReward ? 'reward' : matchedPlatformAd.format || 'banner',
              setupMode: 'in_app',
              inAppAdId: matchedPlatformAd.id,
              adId20: matchedPlatformAd.adId20,
              userAppId: matchedPlatformAd.userAppId,
              projectId: matchedPlatformAd.projectId,
              creatorEmail: matchedPlatformAd.creatorEmail,
              linkUrl: matchedPlatformAd.linkUrl,
              mediaUrl: matchedPlatformAd.photoUrl,
              videoUrl: matchedPlatformAd.videoUrl,
              mediaType: matchedPlatformAd.mediaType,
            }
          : {
              adName: clean,
              format: isReward ? 'reward' : 'popup',
              setupMode: 'admob',
              appName: project.name.replace(/_/g, ' '),
              userAppId: platformState.creatorProfile.userAppId,
              projectId: platformState.activeProjectId || project.id,
              creatorEmail: platformState.creatorProfile.email,
              admobAppId: 'ca-app-pub-3940256099942544~3347511713',
              admobUnitId: isReward
                ? 'ca-app-pub-3940256099942544/5224354917'
                : 'ca-app-pub-3940256099942544/1033173712',
            };

        const blockedByAdmin = isAdBlockedByAdmin(
          {
            adId20: resolvedAd.adId20,
            userAppId: resolvedAd.userAppId || platformState.creatorProfile.userAppId,
            projectId: resolvedAd.projectId || platformState.activeProjectId || project.id,
            creatorEmail: resolvedAd.creatorEmail || platformState.creatorProfile.email,
            blocked: matchedPlatformAd?.blocked,
          },
          platformState.blockedAdRules
        );

        if (blockedByAdmin) {
          return {
            triggered: false,
            message: `Ad "${resolvedAd.adName}" blocked by Admin Ads API policy.`,
          };
        }

        if (!isAdChannelAllowed(resolvedAd.format, rtState.adPlaybackPolicy)) {
          return {
            triggered: false,
            message: `Ad "${resolvedAd.adName}" (${resolvedAd.format}) disabled by On PlayAds script.`,
          };
        }

        rtState.setActiveAdPreview(resolvedAd);
        return {
          triggered: true,
          message: `Triggered ${resolvedAd.format.toUpperCase()} Ad "${resolvedAd.adName}" (${resolvedAd.setupMode === 'admob' ? 'AdMob' : resolvedAd.setupMode === 'in_app' ? 'In-App Auto-Crop' : 'Custom Code'}).`,
        };
      },

      executeApiRequest: (method, url, payloadOrKey) => {
        const token = this.playSessionToken;
        const rt = useRuntimeStore.getState();

        const urlCheck = securityGuardService.validateExternalUrl(url);
        if (!urlCheck.allowed) {
          const errMsg = urlCheck.reason || `Blocked untrusted URL "${url}".`;
          rt.recordQuarantinedItem({
            objectId: obj.id,
            source: `${obj.name} · API Request`,
            category: 'url',
            reason: errMsg,
          });
          this.returnRegistry.publishApiError(errMsg, obj.name);
          rt.addConsoleEntry({
            tag: 'ERROR',
            source: obj.name,
            message: errMsg,
          });
          this.dispatcher.enqueue({
            type: 'api_error',
            targetObjectId: obj.id,
          });
          return;
        }

        const keyHint = typeof payloadOrKey === 'string' ? payloadOrKey : undefined;

        fetch(resolveApiUrl('/api/firescript/http'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            method,
            url: urlCheck.normalizedUrl || url.trim(),
            payload: typeof payloadOrKey === 'object' ? payloadOrKey : undefined,
            key: keyHint,
          }),
        })
          .then(async (resp) => {
            if (!this.isRunning || token !== this.playSessionToken) return;
            const body = await resp.json().catch(() => ({}));
            if (!resp.ok || body.error) {
              const errMsg = body.error || `HTTP ${resp.status}`;
              this.returnRegistry.publishApiError(errMsg, obj.name);
              useRuntimeStore.getState().addConsoleEntry({
                tag: 'ERROR',
                source: obj.name,
                message: `API Error: ${errMsg}`,
              });
              this.dispatcher.enqueue({
                type: 'api_error',
                targetObjectId: obj.id,
              });
              return;
            }
            const data = (body.data ?? {}) as FireScriptRuntimeVal;
            this.returnRegistry.publishApiSuccess(data, obj.name, keyHint);
            useRuntimeStore.getState().addConsoleEntry({
              tag: 'API',
              source: obj.name,
              message: `${method} success (${resp.status}) -> back ready`,
            });
            this.dispatcher.enqueue({
              type: 'api_success',
              targetObjectId: obj.id,
            });
          })
          .catch((err) => {
            if (!this.isRunning || token !== this.playSessionToken) return;
            const errMsg = err instanceof Error ? err.message : 'Network error';
            this.returnRegistry.publishApiError(errMsg, obj.name);
            useRuntimeStore.getState().addConsoleEntry({
              tag: 'ERROR',
              source: obj.name,
              message: `API Request failed: ${errMsg}`,
            });
            this.dispatcher.enqueue({
              type: 'api_error',
              targetObjectId: obj.id,
            });
          });
      },

      onReturnPublished: () => {
        for (const liveSt of this.liveStates.values()) {
          liveSt.interpreter.refreshReactiveDisplays(liveSt.ctx);
        }
      },

      consoleLog: (tag, message, blockEvent, line) => {
        const rt = useRuntimeStore.getState();
        rt.addConsoleEntry({
          tag,
          source: obj.name,
          blockEvent,
          message,
          line,
        });
        if (tag === 'ERROR') {
          rt.addLog('error', obj.name, message);
        } else if (tag === 'WARN') {
          rt.addLog('warn', obj.name, message);
        } else if (
          tag === 'MSG' ||
          tag === 'RETURN' ||
          tag === 'SCREEN' ||
          tag === 'API' ||
          tag === 'SCENE' ||
          tag === 'AUDIO' ||
          tag === 'ANIM' ||
          tag === 'SPAWN'
        ) {
          rt.addLog('event', obj.name, `[${tag}] ${message}`);
        }
      },
    };
  }

  private shiftSceneInternal(foundScene: GameScene): { opened: boolean; message: string } {
    this.playSessionToken++;
    useSceneStore.getState().setActiveScene(foundScene.id);
    this.initializeSceneRuntime(foundScene);
    useRuntimeStore
      .getState()
      .addLog('event', 'Scene', `Shifted active runtime scene to "${foundScene.name}".`);
    return {
      opened: true,
      message: `Shifted to scene "${foundScene.name}" (old scene loops halted).`,
    };
  }

  private computeSupportY3D(st: LiveObjectState, allStates: LiveObjectState[]): number {
    if (st.physicsSolidity === 'soft') {
      return 0;
    }

    // The bounded 28x28 3D arena ground slab (|x| <= 14, |z| <= 14) acts as a Static Body floor at y = 0.
    // Outside the bounded arena floor (|x| > 14 or |z| > 14), there is no default ground (-30 void) unless
    // a static ground block/platform (plane, road_3d, box_3d, cube, etc.) is underneath the object.
    const insideBoundedArenaGround =
      Math.abs(st.position.x) <= 14 && Math.abs(st.position.z) <= 14;

    let supportY = insideBoundedArenaGround ? 0 : -30;

    for (const other of allStates) {
      if (
        other.id === st.id ||
        other.collider.shape === 'none' ||
        other.collider.isTrigger ||
        other.physicsSolidity === 'soft'
      ) {
        continue;
      }
      const otherObj = this.runtimeObjectsById.get(other.id);
      if (
        otherObj?.type === 'fire_asteroid_3d' ||
        otherObj?.type === 'invisible_block_3d' ||
        otherObj?.type === 'character_3d' ||
        otherObj?.type === 'enemy_3d' ||
        otherObj?.type === 'capsule_3d'
      ) {
        continue;
      }

      const dx = Math.abs(st.position.x - other.position.x);
      const dz = Math.abs(st.position.z - other.position.z);
      const halfW = (st.collider.width + other.collider.width) * 0.48;
      const halfD = (st.collider.depth + other.collider.depth) * 0.48;
      if (dx <= halfW && dz <= halfD) {
        const isFlatFloor = otherObj?.type === 'plane' || otherObj?.type === 'road_3d';
        const topY = isFlatFloor
          ? other.position.y + (other.collider.height || 0.14)
          : other.position.y + other.collider.height;
        if (st.position.y >= topY - 0.65 && topY > supportY) {
          supportY = topY;
        }
      }
    }
    return supportY;
  }

  private computeSupportY2D(st: LiveObjectState, allStates: LiveObjectState[]): number {
    let supportY = 40; // Default 2D ground Y
    if (st.physicsSolidity === 'soft') {
      return supportY;
    }
    for (const other of allStates) {
      if (
        other.id === st.id ||
        other.collider.shape === 'none' ||
        other.collider.isTrigger ||
        other.physicsSolidity === 'soft'
      ) {
        continue;
      }
      const dx = Math.abs(st.position.x - other.position.x);
      const halfW = (st.collider.width + other.collider.width) * 0.46;
      if (dx <= halfW) {
        const topEdgeY = other.position.y - (other.collider.height + st.collider.height) * 0.45;
        if (st.position.y <= topEdgeY + 24 && topEdgeY < supportY) {
          supportY = topEdgeY;
        }
      }
    }
    return supportY;
  }

  private stepSimulation(dt: number) {
    const input = useInputStore.getState();
    const scene = useSceneStore.getState().getActiveScene();
    const renderables = this.getRenderableObjects(scene.objects);
    const linkedControls = this.getLinked2DControlsForScene(scene);
    const events = this.dispatcher.drain();
    const is2D = this.sceneType === '2d';

    const joystickAttachedTargets = new Set<string>();
    for (const obj of [...renderables, ...linkedControls]) {
      if (obj.type === 'joystick' && obj.attachedTo && this.liveStates.has(obj.attachedTo)) {
        joystickAttachedTargets.add(obj.attachedTo);
      }
    }

    const primaryHero = this.findPrimaryHeroState();
    // Only fall back to primaryHero when NO joystick is explicitly attached to a target object
    if (joystickAttachedTargets.size === 0 && primaryHero) {
      joystickAttachedTargets.add(primaryHero.id);
    }

    // Continuous Auto-Fire (Tap-Toggle Mode) & Hold-to-Fire Mode
    if (input.autoFireActive || input.holdFireActive) {
      this.fireCooldownAccum += dt;
      const fireInterval = input.holdFireActive ? 0.21 : 0.26;
      if (this.fireCooldownAccum >= fireInterval) {
        this.fireCooldownAccum = 0;
        this.fireProjectileFromHero(0, primaryHero?.id);
      }
    } else {
      this.fireCooldownAccum = 0;
    }

    // Clear Skill HUD badge when skill duration expires
    if (input.skillActiveUntil > 0 && Date.now() > input.skillActiveUntil) {
      input.setSkillActiveUntil(0);
      if (primaryHero && !input.autoRunActive) {
        primaryHero.speed = 5;
        primaryHero.ctx.speed = 5;
      }
      useRuntimeStore.getState().hideScreenDisplay('Skill');
    }

    const activeStates = Array.from(this.liveStates.values());

    for (const st of activeStates) {
      st.animTime += dt;

      const stObj = this.runtimeObjectsById.get(st.id);
      const isHero = joystickAttachedTargets.has(st.id) || primaryHero?.id === st.id;
      const isJoystickBound = joystickAttachedTargets.has(st.id);
      const axisMag = Math.hypot(input.normalizedAxes.x, input.normalizedAxes.y);

      if (axisMag > 0.05) {
        if (isJoystickBound && input.autoRunActive) {
          st.speed = Math.max(12, st.speed);
          st.ctx.speed = Math.max(12, st.ctx.speed);
        }
        // Only trigger joystick_move on the bound target (or joystick node itself) so Capsule & Character never move together
        if (isJoystickBound || stObj?.type === 'joystick') {
          st.interpreter.triggerEvent('joystick_move', undefined, st.ctx, dt);
        }
        if (isJoystickBound && !st.isStopped) {
          if (!st.interpreter.hasEvent('joystick_move')) {
            st.ctx.moveByAxis(
              input.normalizedAxes.x,
              input.normalizedAxes.y,
              st.ctx.speed * dt
            );
          }
          if (input.autoRunActive && st.activeAnim !== 'Jump') {
            st.activeAnim = 'Sprint';
          }
        }
      } else if (isJoystickBound && input.autoRunActive && !st.isStopped) {
        // Continuous Auto-Run when Run_Btn is toggled ON even without holding joystick
        const runSpeed = Math.max(12, st.ctx.speed);
        st.speed = runSpeed;
        st.ctx.speed = runSpeed;
        if (is2D) {
          st.position.x += runSpeed * 22 * dt;
        } else {
          const yawRad = (st.rotation.y * Math.PI) / 180;
          st.position.x += Math.sin(yawRad) * runSpeed * dt;
          st.position.z += Math.cos(yawRad) * runSpeed * dt;
        }
        if (st.activeAnim !== 'Jump' && st.activeAnim !== 'Spin_Attack') {
          st.activeAnim = 'Sprint';
        }
      } else if (st.activeAnim === 'Walk' || st.activeAnim === 'Sprint') {
        if (st.pendingMoveDist <= 0.01 && !st.isStopped) {
          st.activeAnim = 'Idle';
        }
      }

      const isControllableActor =
        stObj?.type === 'character_3d' ||
        stObj?.type === 'character_2d' ||
        stObj?.type === 'capsule_3d' ||
        stObj?.type === 'capsule_2d';

      for (const ev of events) {
        if (ev.type === 'button_press' || ev.type === 'button_release') {
          if (!isControllableActor || !ev.targetObjectId || ev.targetObjectId === st.id || isJoystickBound) {
            st.interpreter.triggerEvent(ev.type, ev.argument, st.ctx, dt);
          }
        } else if (ev.type === 'press' || ev.type === 'release') {
          if (!ev.targetObjectId || ev.targetObjectId === st.id) {
            st.interpreter.triggerEvent(ev.type, ev.argument, st.ctx, dt);
          }
        } else if (ev.type === 'click') {
          if (ev.targetObjectId === st.id) {
            st.interpreter.triggerEvent('click', ev.argument, st.ctx, dt);
          } else {
            for (const block of st.interpreter.getAST().blocks) {
              if (block.event === 'click' && block.argument && block.argument === ev.argument) {
                st.interpreter.triggerEvent('click', ev.argument, st.ctx, dt);
                break;
              }
            }
          }
        } else if (ev.type === 'message') {
          st.interpreter.triggerEvent('message', ev.argument, st.ctx, dt, {
            Message: ev.argument || '',
          });
        } else if (ev.type === 'api_success' || ev.type === 'api_error') {
          if (!ev.targetObjectId || ev.targetObjectId === st.id) {
            st.interpreter.triggerEvent(ev.type, ev.argument, st.ctx, dt);
          }
        } else if (ev.type === 'ad_reward') {
          st.interpreter.triggerEvent('ad_reward', ev.argument, st.ctx, dt, {
            RewardAd: ev.argument || '',
            Status: 'Reward Granted',
          });
        }
      }

      st.interpreter.triggerEvent('update', undefined, st.ctx, dt);
      st.interpreter.stepCoroutines(dt, st.ctx);

      // Default sky-to-ground fall & impact blast for Fire Asteroid (fire_asteroid_3d) when no custom animation clip is assigned
      if (!is2D && stObj?.type === 'fire_asteroid_3d' && !stObj.animationId) {
        st.rotation.y = (st.rotation.y + 115 * dt) % 360;
        st.rotation.x = (st.rotation.x + 68 * dt) % 360;
        st.position.y -= 7.2 * dt;
        const asteroidSupportY = Math.max(0, this.computeSupportY3D(st, activeStates));
        if (st.position.y <= asteroidSupportY + 0.15) {
          audioService.playEffect('alert');
          // Blast nearby destructible blocks / cubes outward and upward on impact
          for (const other of activeStates) {
            if (other.id === st.id) continue;
            const oObj = this.runtimeObjectsById.get(other.id);
            if (oObj?.type === 'box_3d' || oObj?.type === 'cube' || oObj?.type === 'enemy_3d') {
              const bdx = other.position.x - st.position.x;
              const bdz = other.position.z - st.position.z;
              const bdist = Math.hypot(bdx, bdz);
              if (bdist < 3.8) {
                const pushStrength = Math.max(1.2, (3.8 - bdist) * 1.1);
                const bnx = bdist > 0.01 ? bdx / bdist : 0.7;
                const bnz = bdist > 0.01 ? bdz / bdist : 0.7;
                other.position.x += bnx * pushStrength;
                other.position.z += bnz * pushStrength;
                other.velocityY = Math.max(other.velocityY, 5.5);
                other.wasAirborne = true;
              }
            }
          }
          // Respawn meteor at sky altitude for continuous cycle
          st.position.y = Math.max(9.5, (stObj.position.y || 6) + 4.5);
        }
      }

      if (st.pendingMoveDist > 0.01 && !st.isStopped) {
        const moveRate = (is2D ? 110 : Math.max(2.5, st.ctx.speed)) * dt;
        const step = Math.min(st.pendingMoveDist, moveRate);
        if (is2D) {
          st.position.x += st.pendingMoveDir.x * step;
        } else {
          st.position.x += st.pendingMoveDir.x * step;
          st.position.z += st.pendingMoveDir.z * step;
        }
        st.pendingMoveDist -= step;
      }

      // Auto-cleanup spent projectiles once they finish traveling
      if (
        (st.tag === 'Projectile' || st.name.startsWith('Energy_Bolt')) &&
        st.pendingMoveDist <= 0.05
      ) {
        st.interpreter.haltAllCoroutines();
        this.destroyedIds.add(st.id);
        this.liveStates.delete(st.id);
        this.spawnedObjects.delete(st.id);
        useRuntimeStore.getState().bumpRuntimeObjectVersion();
        continue;
      }

      // Gravity + Ground Check + Static Body platform landing (Hard vs Soft) + falling when no static support underneath
      try {
        const isStaticGroundOrWall =
          stObj?.type === 'plane' ||
          stObj?.type === 'road_3d' ||
          stObj?.type === 'invisible_block_3d' ||
          stObj?.type === 'mirror_3d' ||
          stObj?.type === 'house_3d' ||
          stObj?.type === 'environment_3d' ||
          stObj?.type === 'tree_3d' ||
          stObj?.type === 'jump_pad_3d';

        if (!is2D && stObj?.type !== 'fire_asteroid_3d' && !isStaticGroundOrWall) {
          const supportY = this.computeSupportY3D(st, activeStates);
          const hasGravityOrUnsupported =
            st.useGravity ||
            supportY < 0 ||
            st.wasAirborne ||
            st.velocityY !== 0 ||
            st.position.y > supportY + 0.02;

          if (hasGravityOrUnsupported && (st.position.y > supportY || st.velocityY > 0)) {
            st.position.y += st.velocityY * dt;
            st.velocityY -= 18 * dt;
            st.isGrounded = false;
            if (st.position.y < -18) {
              // Fell off the bounded ground edge into the void: respawn cleanly back onto the arena floor
              const origPos = stObj?.position || { x: 0, y: 2, z: 0 };
              st.position.x = Math.max(-12, Math.min(12, origPos.x));
              st.position.y = Math.max(1.5, origPos.y);
              st.position.z = Math.max(-12, Math.min(12, origPos.z));
              st.velocityY = 0;
              st.isGrounded = false;
            } else if (st.position.y <= supportY) {
              st.position.y = supportY;
              st.velocityY = 0;
              st.isGrounded = true;
              if (st.activeAnim === 'Jump') {
                st.activeAnim =
                  isHero && input.autoRunActive
                    ? 'Sprint'
                    : axisMag > 0.05 && isJoystickBound
                    ? 'Walk'
                    : 'Idle';
              }
              if (st.wasAirborne) {
                st.wasAirborne = false;
                st.interpreter.triggerEvent('land', undefined, st.ctx, dt);
              }
            }
          } else {
            st.isGrounded = st.position.y <= supportY + 0.04;
          }
        } else if (is2D) {
          const supportY2D = this.computeSupportY2D(st, activeStates);
          if ((st.useGravity || st.wasAirborne) && (st.position.y < supportY2D || st.velocityY < 0)) {
            st.position.y += st.velocityY * dt;
            st.velocityY += 980 * dt;
            st.isGrounded = false;
            if (st.position.y >= supportY2D) {
              st.position.y = supportY2D;
              st.velocityY = 0;
              st.isGrounded = true;
              if (st.wasAirborne) {
                st.wasAirborne = false;
                st.interpreter.triggerEvent('land', undefined, st.ctx, dt);
              }
            }
          } else {
            st.isGrounded = st.position.y >= supportY2D - 2;
          }
        }
      } catch {
        // Safe physics step guard
      }
    }

    // Real Collider intersection -> Hard (solid collision blocking/landing) vs Soft (pass-through) + `On hit`
    const arr = Array.from(this.liveStates.values());
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i];
        const b = arr[j];
        if (!this.liveStates.has(a.id) || !this.liveStates.has(b.id)) continue;
        if (checkCollidersOverlap(a, b, is2D)) {
          const aIsProj = a.tag === 'Projectile' || a.name.startsWith('Energy_Bolt');
          const bIsProj = b.tag === 'Projectile' || b.name.startsWith('Energy_Bolt');
          const aObj = this.runtimeObjectsById.get(a.id);
          const bObj = this.runtimeObjectsById.get(b.id);
          const aIsEnemy =
            aObj?.type === 'enemy_3d' ||
            aObj?.type === 'enemy_2d' ||
            a.tag === 'Enemy' ||
            a.name.toLowerCase().includes('guard') ||
            a.name.toLowerCase().includes('drone');
          const bIsEnemy =
            bObj?.type === 'enemy_3d' ||
            bObj?.type === 'enemy_2d' ||
            b.tag === 'Enemy' ||
            b.name.toLowerCase().includes('guard') ||
            b.name.toLowerCase().includes('drone');

          if ((aIsProj && bIsEnemy) || (bIsProj && aIsEnemy)) {
            const projSt = aIsProj ? a : b;
            const enemySt = aIsEnemy ? a : b;
            enemySt.activeAnim = 'Alert';
            enemySt.animTime = 0;
            audioService.playEffect('alert');
            this.shotHitScore += 25;
            useRuntimeStore
              .getState()
              .setScreenDisplay('Score', `${this.shotHitScore} PTS (HIT!)`, enemySt.name, true);
            projSt.interpreter.haltAllCoroutines();
            this.destroyedIds.add(projSt.id);
            this.liveStates.delete(projSt.id);
            this.spawnedObjects.delete(projSt.id);
            useRuntimeStore.getState().bumpRuntimeObjectVersion();
            continue;
          }

          // Hard vs Soft solid resolution: if BOTH objects are Hard (and neither is a trigger), resolve solid separation
          const bothHard =
            a.physicsSolidity !== 'soft' &&
            b.physicsSolidity !== 'soft' &&
            !a.collider.isTrigger &&
            !b.collider.isTrigger &&
            !aIsProj &&
            !bIsProj;

          const aIsStatic =
            !aObj ||
            aObj.type === 'invisible_block_3d' ||
            aObj.type === 'mirror_3d' ||
            aObj.type === 'house_3d' ||
            aObj.type === 'box_3d' ||
            aObj.type === 'cube' ||
            aObj.type === 'environment_3d' ||
            aObj.type === 'tree_3d' ||
            aObj.type === 'plane' ||
            aObj.type === 'road_3d' ||
            aObj.type === 'jump_pad_3d';
          const bIsStatic =
            !bObj ||
            bObj.type === 'invisible_block_3d' ||
            bObj.type === 'mirror_3d' ||
            bObj.type === 'house_3d' ||
            bObj.type === 'box_3d' ||
            bObj.type === 'cube' ||
            bObj.type === 'environment_3d' ||
            bObj.type === 'tree_3d' ||
            bObj.type === 'plane' ||
            bObj.type === 'road_3d' ||
            bObj.type === 'jump_pad_3d';

          if (bothHard) {
            if (is2D) {
              const dx = a.position.x - b.position.x;
              const minSepX = (a.collider.width + b.collider.width) * 0.45;
              if (Math.abs(dx) < minSepX && Math.abs(a.position.y - b.position.y) < 36) {
                const totalPush = minSepX - Math.abs(dx);
                const dir = dx >= 0 ? 1 : -1;
                if (aIsStatic && !bIsStatic) {
                  b.position.x -= dir * totalPush;
                } else if (bIsStatic && !aIsStatic) {
                  a.position.x += dir * totalPush;
                } else if (!aIsStatic && !bIsStatic) {
                  a.position.x += dir * totalPush * 0.5;
                  b.position.x -= dir * totalPush * 0.5;
                }
              }
            } else {
              const aIsFlatFloor = aObj?.type === 'plane' || aObj?.type === 'road_3d';
              const bIsFlatFloor = bObj?.type === 'plane' || bObj?.type === 'road_3d';
              const aTop = aIsFlatFloor ? a.position.y : a.position.y + a.collider.height;
              const bTop = bIsFlatFloor ? b.position.y : b.position.y + b.collider.height;

              // If one object is landing on top of the other in 3D, keep it resting on top
              if (!aIsStatic && a.position.y >= bTop - 0.55 && a.velocityY <= 0) {
                a.position.y = bTop;
                a.velocityY = 0;
                a.isGrounded = true;
              } else if (!bIsStatic && b.position.y >= aTop - 0.55 && b.velocityY <= 0) {
                b.position.y = aTop;
                b.velocityY = 0;
                b.isGrounded = true;
              } else if (!aIsFlatFloor && !bIsFlatFloor) {
                // Horizontal AABB solid wall/block push-out in 3D (keeps mirrors, invisible blocks, walls, cubes fixed)
                const dx = a.position.x - b.position.x;
                const dz = a.position.z - b.position.z;
                const overlapX = (a.collider.width + b.collider.width) * 0.5 - Math.abs(dx);
                const overlapZ = (a.collider.depth + b.collider.depth) * 0.5 - Math.abs(dz);
                if (overlapX > 0 && overlapZ > 0) {
                  const pushAlongX = overlapX < overlapZ;
                  const dirX = dx >= 0 ? 1 : -1;
                  const dirZ = dz >= 0 ? 1 : -1;
                  if (aIsStatic && !bIsStatic) {
                    if (pushAlongX) {
                      b.position.x -= dirX * overlapX;
                    } else {
                      b.position.z -= dirZ * overlapZ;
                    }
                  } else if (bIsStatic && !aIsStatic) {
                    if (pushAlongX) {
                      a.position.x += dirX * overlapX;
                    } else {
                      a.position.z += dirZ * overlapZ;
                    }
                  } else if (!aIsStatic && !bIsStatic) {
                    if (pushAlongX) {
                      a.position.x += dirX * overlapX * 0.5;
                      b.position.x -= dirX * overlapX * 0.5;
                    } else {
                      a.position.z += dirZ * overlapZ * 0.5;
                      b.position.z -= dirZ * overlapZ * 0.5;
                    }
                  }
                }
              }
            }
          }

          a.interpreter.triggerEvent(
            'hit',
            b.name,
            a.ctx,
            dt,
            { HitTarget: b.name, HitTag: b.tag || '' },
            b.tag ? [b.tag] : undefined
          );
          b.interpreter.triggerEvent(
            'hit',
            a.name,
            b.ctx,
            dt,
            { HitTarget: a.name, HitTag: a.tag || '' },
            a.tag ? [a.tag] : undefined
          );
        }
      }
    }

    this.fpsAccum += dt;
    this.fpsFrameCount++;
    if (this.fpsAccum >= 0.5) {
      const fps = Math.max(1, Math.round(this.fpsFrameCount / this.fpsAccum));
      const frameMs = Number((1000 / fps).toFixed(1));
      const rt = useRuntimeStore.getState();
      if (Math.abs(rt.liveFps - fps) >= 1) {
        rt.setLiveFpsMetrics(fps, frameMs);
      }
      this.fpsAccum = 0;
      this.fpsFrameCount = 0;
    }

    this.debugSyncAccum += dt;
    if (this.debugSyncAccum >= 0.4) {
      this.debugSyncAccum = 0;
      if (useRuntimeStore.getState().fireScriptConsoleOpen) {
        this.publishDebugSnapshot();
      }
    }

    this.playSessionFlushAccum += dt;
    if (this.playSessionFlushAccum >= 15) {
      const elapsed = this.playSessionFlushAccum;
      this.playSessionFlushAccum = 0;
      usePlatformStore.getState().recordAppPlaySession(elapsed);
    }
  }
}

export const runtimeManager = new GameRuntimeManager();
