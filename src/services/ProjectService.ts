import { DEFAULT_ANIMATIONS, GENERATED_2D_ASSETS } from './AssetService';
import { securityGuardService } from './SecurityGuardService';
import type { GameObject } from '../types/object';
import type { GameScene, ProjectData } from '../types/scene';

const STORAGE_KEY = 'dark_create_project_v1';
const LEGACY_STORAGE_KEY = 'firescript_studio_project_v1';
export const BACKUP_STORAGE_KEY = 'dark_create_backup_v1';
export const CURRENT_SAVE_VERSION = 2;

export function createInitialProject(): ProjectData {
  const hero3D: GameObject = {
    id: 'char_hero',
    name: 'Hero_Character',
    type: 'character_3d',
    position: { x: 0, y: 0, z: 2.5 },
    rotation: { x: 0, y: 180, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#3B82F6',
      roughness: 0.35,
      metalness: 0.45,
      opacity: 1,
      emissive: '#06B6D4',
      emissiveIntensity: 0.35,
      smoothingAngle: 30,
      segments: 16,
      pivotMode: 'bottom',
    },
    fireScript: `On start :\n  speed = 6p\n  Show on screen = "Ready · FIRE shoots · SCOPE zooms · RUN sprints · SKILL nova"\n;\n\nOn joystick move :\n  move direction = joystick.axis\n  move speed = speed\n;\n\nOn button press "Fire_Btn" :\n  spawn = "Energy_Bolt"\n  play anim = "Attack"\n;\n\nOn button release "Fire_Btn" :\n  play anim = "Idle"\n;\n\nOn button press "Run_Btn" :\n  speed = 12p\n  play anim = "Sprint"\n;\n\nOn button release "Run_Btn" :\n  speed = 5p\n  play anim = "Idle"\n;\n\nOn button press "Jump_Btn" :\n  jump height = 4p\n  play anim = "Jump"\n;\n\nOn button press "Scope_Btn" :\n  camera zoom = 2.65x\n;\n\nOn button release "Scope_Btn" :\n  camera zoom = 1x\n;\n\nOn button press "Skill_Btn" :\n  speed = 15p\n  jump height = 4.5p\n  play anim = "Spin_Attack"\n  spawn = "Energy_Bolt"\n;`,
    attachedTo: null,
    animationId: 'anim_idle',
    visible: true,
    zIndex: 10,
    showRigging: false,
  };

  const guard3D: GameObject = {
    id: 'enemy_guard',
    name: 'Cyber_Guard',
    type: 'enemy_3d',
    position: { x: 0, y: 0, z: -5.5 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#64748B',
      roughness: 0.32,
      metalness: 0.78,
      opacity: 1,
      emissive: '#EF4444',
      emissiveIntensity: 0.55,
      smoothingAngle: 30,
      segments: 16,
      pivotMode: 'bottom',
    },
    fireScript: `On start :\n  move forward = 9p\n  wait = 1s\n  turn right = 180d\n  loop = forever\n;\n\nOn hit "Hero_Character" :\n  stop\n  play anim = "Alert"\n;\n\nOn hit "Energy_Bolt" :\n  play audio = "Alert"\n  destroy = self\n;`,
    attachedTo: null,
    animationId: 'anim_walk',
    visible: true,
    zIndex: 9,
    showRigging: false,
  };

  const cubeProp: GameObject = {
    id: 'prop_cube',
    name: 'Cube',
    type: 'cube',
    position: { x: -3.5, y: 0, z: -1.5 },
    rotation: { x: 0, y: 24, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#94A3B8',
      roughness: 0.45,
      metalness: 0.6,
      opacity: 1,
      emissive: '#000000',
      emissiveIntensity: 0,
      smoothingAngle: 30,
      segments: 8,
      pivotMode: 'bottom',
    },
    fireScript: `on start:\n  speed = 2p\n;`,
    attachedTo: null,
    animationId: null,
    visible: true,
    zIndex: 5,
  };

  const envPylon: GameObject = {
    id: 'env_beacon',
    name: 'Relay_Pylon',
    type: 'environment_3d',
    position: { x: 4.5, y: 0, z: -2.5 },
    rotation: { x: 0, y: -18, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#475569',
      roughness: 0.38,
      metalness: 0.7,
      opacity: 1,
      emissive: '#6366F1',
      emissiveIntensity: 0.45,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'bottom',
    },
    fireScript: `on start:\n  speed = 1p\n;`,
    attachedTo: null,
    animationId: null,
    visible: true,
    zIndex: 5,
  };

  const loopCam: GameObject = {
    id: 'cam_loop',
    name: 'Loop_Camera',
    type: 'camera_loop',
    position: { x: 0, y: 4.2, z: 10 },
    rotation: { x: -16, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#6366F1',
      roughness: 0.4,
      metalness: 0.5,
      opacity: 1,
      emissive: '#6366F1',
      emissiveIntensity: 0.3,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: `on start:\n  camera = Loop_Camera\n  camera follow = Hero_Character\n  camera distance = 8p\n;`,
    attachedTo: 'char_hero',
    animationId: null,
    visible: true,
    zIndex: 4,
    cameraConfig: {
      fov: 55,
      distance: 8,
      height: 3.6,
      zoom: 1,
      followTargetId: 'char_hero',
      smoothness: 6,
    },
  };

  const mainCam: GameObject = {
    id: 'cam_main',
    name: 'Main_Camera',
    type: 'camera_main',
    position: { x: 7, y: 6, z: 9 },
    rotation: { x: -24, y: 36, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#06B6D4',
      roughness: 0.4,
      metalness: 0.5,
      opacity: 1,
      emissive: '#06B6D4',
      emissiveIntensity: 0.25,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: `on start:\n  camera = Main_Camera\n;`,
    attachedTo: null,
    animationId: null,
    visible: true,
    zIndex: 4,
    cameraConfig: {
      fov: 50,
      distance: 10,
      height: 5,
      zoom: 1,
      followTargetId: null,
      smoothness: 6,
    },
  };

  const sunLight: GameObject = {
    id: 'light_sun',
    name: 'Key_Sun_Light',
    type: 'light_directional',
    position: { x: 8, y: 14, z: 8 },
    rotation: { x: -45, y: 35, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#FDE68A',
      roughness: 0.5,
      metalness: 0.2,
      opacity: 1,
      emissive: '#F59E0B',
      emissiveIntensity: 0.6,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: '',
    attachedTo: null,
    animationId: null,
    visible: true,
    zIndex: 3,
    lightConfig: {
      color: '#FFF2DC',
      intensity: 2.1,
      castShadow: true,
    },
  };

  const joy1: GameObject = {
    id: 'joy_1',
    name: 'Main_Joystick',
    type: 'joystick',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#3B82F6',
      roughness: 0.5,
      metalness: 0.2,
      opacity: 0.9,
      emissive: '#3B82F6',
      emissiveIntensity: 0.2,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: `on joystick move:\n  move direction = joystick.axis\n  move speed = speed\n;`,
    attachedTo: 'char_hero',
    animationId: 'anim_walk',
    visible: true,
    zIndex: 30,
    hudLayout: {
      portrait: { placed: true, xPct: 22, yPct: 78, sizePx: 108, opacity: 0.92, rotation: 0 },
      landscape: { placed: true, xPct: 14, yPct: 74, sizePx: 112, opacity: 0.92, rotation: 0 },
      deadZone: 0.12,
    },
  };

  const runBtn: GameObject = {
    id: 'btn_run',
    name: 'Run_Btn',
    type: 'button_run',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#10B981',
      roughness: 0.5,
      metalness: 0.2,
      opacity: 0.92,
      emissive: '#10B981',
      emissiveIntensity: 0.2,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: `On button press "Run_Btn" :\n  speed = 12p\n  play anim = "Sprint"\n  Show on screen = "Continuous Run ON (12p) · Tap RUN to stop"\n;\n\nOn button release "Run_Btn" :\n  speed = 5p\n  play anim = "Idle"\n  Show on screen = "Run Stopped"\n;`,
    attachedTo: 'char_hero',
    animationId: 'anim_sprint',
    visible: true,
    zIndex: 31,
    hudLayout: {
      portrait: { placed: true, xPct: 80, yPct: 76, sizePx: 62, opacity: 0.92, rotation: 0 },
      landscape: { placed: true, xPct: 88, yPct: 74, sizePx: 64, opacity: 0.92, rotation: 0 },
      deadZone: 0,
      label: 'RUN',
    },
  };

  const jumpBtn: GameObject = {
    id: 'btn_jump',
    name: 'Jump_Btn',
    type: 'button_jump',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#F59E0B',
      roughness: 0.5,
      metalness: 0.2,
      opacity: 0.92,
      emissive: '#F59E0B',
      emissiveIntensity: 0.2,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: `On button press "Jump_Btn" :\n  jump height = 4p\n  play anim = "Jump"\n;`,
    attachedTo: 'char_hero',
    animationId: 'anim_jump',
    visible: true,
    zIndex: 32,
    hudLayout: {
      portrait: { placed: true, xPct: 80, yPct: 62, sizePx: 62, opacity: 0.92, rotation: 0 },
      landscape: { placed: true, xPct: 80, yPct: 80, sizePx: 64, opacity: 0.92, rotation: 0 },
      deadZone: 0,
      label: 'JUMP',
    },
  };

  const scopeBtn: GameObject = {
    id: 'btn_scope',
    name: 'Scope_Btn',
    type: 'button_scope',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#8B5CF6',
      roughness: 0.5,
      metalness: 0.2,
      opacity: 0.92,
      emissive: '#8B5CF6',
      emissiveIntensity: 0.2,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: `On button press "Scope_Btn" :\n  camera zoom = 2.65x\n  Show on screen = "Scope OPEN (2.65x) · Tap SCOPE again to close"\n;\n\nOn button release "Scope_Btn" :\n  camera zoom = 1x\n  Show on screen = "Scope CLOSED (1x)"\n;`,
    attachedTo: 'cam_loop',
    animationId: null,
    visible: true,
    zIndex: 33,
    hudLayout: {
      portrait: { placed: true, xPct: 64, yPct: 76, sizePx: 56, opacity: 0.92, rotation: 0 },
      landscape: { placed: true, xPct: 88, yPct: 54, sizePx: 58, opacity: 0.92, rotation: 0 },
      deadZone: 0,
      label: 'SCOPE',
    },
  };

  const fireBtn: GameObject = {
    id: 'btn_fire',
    name: 'Fire_Btn',
    type: 'button_fire',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#F43F5E',
      roughness: 0.5,
      metalness: 0.2,
      opacity: 0.95,
      emissive: '#F43F5E',
      emissiveIntensity: 0.25,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: `On button press "Fire_Btn" :\n  spawn = "Energy_Bolt"\n  play anim = "Attack"\n  Show on screen = "Weapon Firing (Tap to Toggle / Hold to Fire)"\n;\n\nOn button release "Fire_Btn" :\n  play anim = "Idle"\n  Show on screen = "Weapon Stopped"\n;`,
    attachedTo: 'char_hero',
    animationId: null,
    visible: true,
    zIndex: 34,
    hudLayout: {
      portrait: { placed: true, xPct: 64, yPct: 62, sizePx: 64, opacity: 0.95, rotation: 0 },
      landscape: { placed: true, xPct: 78, yPct: 64, sizePx: 66, opacity: 0.95, rotation: 0 },
      deadZone: 0,
      label: 'FIRE',
    },
  };

  const skillBtn: GameObject = {
    id: 'btn_skill',
    name: 'Skill_Btn',
    type: 'button_skill',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: {
      color: '#06B6D4',
      roughness: 0.5,
      metalness: 0.2,
      opacity: 0.92,
      emissive: '#06B6D4',
      emissiveIntensity: 0.25,
      smoothingAngle: 30,
      segments: 12,
      pivotMode: 'center',
    },
    fireScript: `On button press "Skill_Btn" :\n  speed = 15p\n  jump height = 4.5p\n  play anim = "Spin_Attack"\n  spawn = "Energy_Bolt"\n  Show on screen = "SKILL: Cyber Nova Surge Activated!"\n;`,
    attachedTo: 'char_hero',
    animationId: null,
    visible: true,
    zIndex: 35,
    hudLayout: {
      portrait: { placed: true, xPct: 80, yPct: 48, sizePx: 56, opacity: 0.92, rotation: 0 },
      landscape: { placed: true, xPct: 70, yPct: 78, sizePx: 58, opacity: 0.92, rotation: 0 },
      deadZone: 0,
      label: 'SKILL',
    },
  };

  const linkedJoy1: GameObject = {
    ...joy1,
    linked3dSceneId: 'scene_main_3d',
    linkMode: 'on_screen',
  };
  const linkedRunBtn: GameObject = {
    ...runBtn,
    linked3dSceneId: 'scene_main_3d',
    linkMode: 'on_screen',
  };
  const linkedJumpBtn: GameObject = {
    ...jumpBtn,
    linked3dSceneId: 'scene_main_3d',
    linkMode: 'on_screen',
  };
  const linkedScopeBtn: GameObject = {
    ...scopeBtn,
    linked3dSceneId: 'scene_main_3d',
    linkMode: 'on_screen',
  };
  const linkedFireBtn: GameObject = {
    ...fireBtn,
    linked3dSceneId: 'scene_main_3d',
    linkMode: 'on_screen',
  };
  const linkedSkillBtn: GameObject = {
    ...skillBtn,
    linked3dSceneId: 'scene_main_3d',
    linkMode: 'on_screen',
  };

  const sideWallWest: GameObject = {
    id: 'wall_side_west',
    name: 'West_Side_Boundary_Wall',
    type: 'invisible_block_3d',
    position: { x: -13.6, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 0.35, y: 1.6, z: 13.8 },
    material: {
      color: '#06B6D4',
      roughness: 0.4,
      metalness: 0.2,
      opacity: 0.28,
      emissive: '#000000',
      emissiveIntensity: 0,
      smoothingAngle: 30,
      segments: 8,
      pivotMode: 'bottom',
    },
    fireScript: `on start:\n  # Static Body Perimeter Side Boundary Wall\n  collider = "solid"\n  visible_in_play = false\n;`,
    attachedTo: null,
    animationId: null,
    visible: true,
    zIndex: 2,
    physicsSolidity: 'hard',
  };

  const sideWallEast: GameObject = {
    id: 'wall_side_east',
    name: 'East_Side_Boundary_Wall',
    type: 'invisible_block_3d',
    position: { x: 13.6, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 0.35, y: 1.6, z: 13.8 },
    material: {
      color: '#06B6D4',
      roughness: 0.4,
      metalness: 0.2,
      opacity: 0.28,
      emissive: '#000000',
      emissiveIntensity: 0,
      smoothingAngle: 30,
      segments: 8,
      pivotMode: 'bottom',
    },
    fireScript: `on start:\n  # Static Body Perimeter Side Boundary Wall\n  collider = "solid"\n  visible_in_play = false\n;`,
    attachedTo: null,
    animationId: null,
    visible: true,
    zIndex: 2,
    physicsSolidity: 'hard',
  };

  const sideWallNorth: GameObject = {
    id: 'wall_side_north',
    name: 'North_Side_Boundary_Wall',
    type: 'invisible_block_3d',
    position: { x: 0, y: 0, z: -13.6 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 13.8, y: 1.6, z: 0.35 },
    material: {
      color: '#06B6D4',
      roughness: 0.4,
      metalness: 0.2,
      opacity: 0.28,
      emissive: '#000000',
      emissiveIntensity: 0,
      smoothingAngle: 30,
      segments: 8,
      pivotMode: 'bottom',
    },
    fireScript: `on start:\n  # Static Body Perimeter Side Boundary Wall\n  collider = "solid"\n  visible_in_play = false\n;`,
    attachedTo: null,
    animationId: null,
    visible: true,
    zIndex: 2,
    physicsSolidity: 'hard',
  };

  const scene3D: GameScene = {
    id: 'scene_main_3d',
    name: 'Main_3D_Scene',
    type: '3d',
    aspectRatio: '16:9',
    customAspect: [16, 9],
    objects: [
      hero3D,
      guard3D,
      cubeProp,
      envPylon,
      sideWallWest,
      sideWallEast,
      sideWallNorth,
      loopCam,
      mainCam,
      sunLight,
    ],
    hudOverlayIds: [
      linkedJoy1.id,
      linkedRunBtn.id,
      linkedJumpBtn.id,
      linkedScopeBtn.id,
      linkedFireBtn.id,
      linkedSkillBtn.id,
    ],
    cameraSettings: {
      activeCameraId: 'cam_loop',
      orbitTarget: [0, 1.2, 0],
      orbitPosition: [8.5, 6.2, 11.5],
      fov: 50,
      zoom2d: 1,
      pan2d: [0, 0],
    },
    lightingSettings: {
      skyColor: '#111622',
      fogColor: '#111622',
      fogDensity: 0.018,
      ambientIntensity: 0.75,
      sunIntensity: 2.1,
      sunColor: '#FFF2DC',
      exposure: 1.1,
      skyPreset: 'studio_slate',
    },
    background2D: {
      color: '#0F172A',
      gradientBottom: '#1E293B',
      gridVisible: true,
    },
  };

  const sceneHud2D: GameScene = {
    id: 'scene_hud_2d',
    name: '2D_Joystick_Scene',
    type: '2d',
    isHudScene: true,
    linkedTarget3dId: 'scene_main_3d',
    aspectRatio: '16:9',
    customAspect: [16, 9],
    objects: [
      linkedJoy1,
      linkedRunBtn,
      linkedJumpBtn,
      linkedScopeBtn,
      linkedFireBtn,
      linkedSkillBtn,
    ],
    cameraSettings: {
      activeCameraId: null,
      orbitTarget: [0, 0, 0],
      orbitPosition: [0, 0, 10],
      fov: 50,
      zoom2d: 1,
      pan2d: [0, 0],
    },
    lightingSettings: {
      skyColor: '#0F172A',
      fogColor: '#0F172A',
      fogDensity: 0.01,
      ambientIntensity: 0.8,
      sunIntensity: 1.4,
      sunColor: '#FFFFFF',
      exposure: 1.0,
      skyPreset: 'studio_slate',
    },
    background2D: {
      color: '#0D1320',
      gradientBottom: '#162033',
      gridVisible: true,
    },
  };

  const scene2D: GameScene = {
    id: 'scene_arena_2d',
    name: 'Arena_2D_Scene',
    type: '2d',
    aspectRatio: '16:9',
    customAspect: [16, 9],
    objects: [
      {
        id: 'bg_2d_orbital',
        name: 'Orbital_Backdrop',
        type: 'background_2d',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: '#1E293B',
          roughness: 0.5,
          metalness: 0,
          opacity: 1,
          emissive: '#000000',
          emissiveIntensity: 0,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        fireScript: '',
        attachedTo: null,
        animationId: null,
        visible: true,
        zIndex: 0,
        spriteUrl: GENERATED_2D_ASSETS.arenaBackdrop,
      },
      {
        id: 'hero_2d',
        name: 'Hero_Character',
        type: 'character_2d',
        position: { x: -160, y: 40, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: '#3B82F6',
          roughness: 0.5,
          metalness: 0,
          opacity: 1,
          emissive: '#000000',
          emissiveIntensity: 0,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        fireScript: `on start:\n  speed = 6p\n;\n\non joystick move:\n  move direction = joystick.axis\n  move speed = speed\n;\n\non button press "Run_Btn_2D":\n  speed = 12p\n  play anim = "Sprint"\n;\n\non button release "Run_Btn_2D":\n  speed = 6p\n  play anim = "Walk"\n;\n\non button press "Jump_Btn_2D":\n  jump height = 4p\n  play anim = "Jump"\n;`,
        attachedTo: null,
        animationId: 'anim_idle',
        visible: true,
        zIndex: 10,
        spriteUrl: GENERATED_2D_ASSETS.heroSprite,
      },
      {
        id: 'guard_2d',
        name: 'Cyber_Guard',
        type: 'enemy_2d',
        position: { x: 180, y: 40, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: '#EF4444',
          roughness: 0.5,
          metalness: 0,
          opacity: 1,
          emissive: '#000000',
          emissiveIntensity: 0,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        fireScript: `on start:\n  move forward = 9p\n  wait = 1s\n  turn right = 180d\n  loop = forever\n;\n\non hit "Hero_Character":\n  stop\n  play anim = "Alert"\n;`,
        attachedTo: null,
        animationId: 'anim_walk',
        visible: true,
        zIndex: 9,
        spriteUrl: GENERATED_2D_ASSETS.guardSprite,
      },
      {
        id: 'joy_2d',
        name: 'Main_Joystick_2D',
        type: 'joystick',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: '#3B82F6',
          roughness: 0.5,
          metalness: 0,
          opacity: 0.9,
          emissive: '#3B82F6',
          emissiveIntensity: 0.2,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        fireScript: `on joystick move:\n  move direction = joystick.axis\n  move speed = speed\n;`,
        attachedTo: 'hero_2d',
        animationId: null,
        visible: true,
        zIndex: 30,
        hudLayout: {
          portrait: { placed: true, xPct: 22, yPct: 78, sizePx: 104, opacity: 0.92, rotation: 0 },
          landscape: { placed: true, xPct: 14, yPct: 74, sizePx: 112, opacity: 0.92, rotation: 0 },
          deadZone: 0.12,
        },
      },
      {
        id: 'run_2d',
        name: 'Run_Btn_2D',
        type: 'button_run',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: '#10B981',
          roughness: 0.5,
          metalness: 0,
          opacity: 0.92,
          emissive: '#10B981',
          emissiveIntensity: 0.2,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        fireScript: `on button press "Run_Btn_2D":\n  speed = 12p\n  play anim = "Sprint"\n;\n\non button release "Run_Btn_2D":\n  speed = 6p\n  play anim = "Walk"\n;`,
        attachedTo: 'hero_2d',
        animationId: 'anim_sprint',
        visible: true,
        zIndex: 31,
        hudLayout: {
          portrait: { placed: true, xPct: 80, yPct: 76, sizePx: 60, opacity: 0.92, rotation: 0 },
          landscape: { placed: true, xPct: 88, yPct: 74, sizePx: 62, opacity: 0.92, rotation: 0 },
          deadZone: 0,
          label: 'RUN',
        },
      },
      {
        id: 'jump_2d',
        name: 'Jump_Btn_2D',
        type: 'button_jump',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: '#F59E0B',
          roughness: 0.5,
          metalness: 0,
          opacity: 0.92,
          emissive: '#F59E0B',
          emissiveIntensity: 0.2,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        fireScript: `on button press "Jump_Btn_2D":\n  jump height = 4p\n  play anim = "Jump"\n;`,
        attachedTo: 'hero_2d',
        animationId: 'anim_jump',
        visible: true,
        zIndex: 32,
        hudLayout: {
          portrait: { placed: true, xPct: 80, yPct: 62, sizePx: 60, opacity: 0.92, rotation: 0 },
          landscape: { placed: true, xPct: 80, yPct: 80, sizePx: 62, opacity: 0.92, rotation: 0 },
          deadZone: 0,
          label: 'JUMP',
        },
      },
    ],
    cameraSettings: {
      activeCameraId: null,
      orbitTarget: [0, 0, 0],
      orbitPosition: [0, 0, 10],
      fov: 50,
      zoom2d: 1,
      pan2d: [0, 0],
    },
    lightingSettings: {
      skyColor: '#0F172A',
      fogColor: '#0F172A',
      fogDensity: 0.01,
      ambientIntensity: 0.8,
      sunIntensity: 1.4,
      sunColor: '#FFFFFF',
      exposure: 1.0,
      skyPreset: 'cyber_night',
    },
    background2D: {
      color: '#0D1320',
      gradientBottom: '#1B253A',
      imageUrl: GENERATED_2D_ASSETS.arenaBackdrop,
      gridVisible: true,
    },
  };

  return {
    id: 'proj_firescript_demo',
    name: 'Cyber_Arena_Project',
    version: '1.0.0',
    saveVersion: CURRENT_SAVE_VERSION,
    activeSceneId: scene3D.id,
    scenes: [scene3D, sceneHud2D, scene2D],
    animations: structuredClone(DEFAULT_ANIMATIONS),
    prefabs: [],
    settings: {
      gridSnap: false,
      snapStep: 0.5,
      showAxes: true,
      showGrid: true,
      audioEnabled: true,
      masterVolume: 0.85,
      editorTheme: 'obsidian',
      codeAssistEnabled: true,
      resources3DEnabled: true,
      unknownResourcePolicy: 'quarantine',
    },
  };
}

export function sanitizeAndRecoverProject(raw: unknown): ProjectData {
  const fallback = createInitialProject();
  if (!raw || typeof raw !== 'object') {
    return { ...fallback, saveVersion: CURRENT_SAVE_VERSION };
  }

  const safeCheck = securityGuardService.assertSafePayload(raw);
  const obj = (safeCheck.cleaned && typeof safeCheck.cleaned === 'object'
    ? safeCheck.cleaned
    : raw) as Record<string, unknown>;
  const rawScenes = Array.isArray(obj.scenes) ? obj.scenes : [];

  const recoveredScenes: GameScene[] = rawScenes
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx) => {
      const baseScene = fallback.scenes[idx % fallback.scenes.length] ?? fallback.scenes[0];
      const rawObjs = Array.isArray(s.objects) ? s.objects : [];
      const recoveredObjects: GameObject[] = rawObjs
        .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
        .map((o, oIdx) => {
          const mat = (o.material && typeof o.material === 'object' ? o.material : {}) as Record<string, unknown>;
          const pos = (o.position && typeof o.position === 'object' ? o.position : {}) as Record<string, unknown>;
          const rot = (o.rotation && typeof o.rotation === 'object' ? o.rotation : {}) as Record<string, unknown>;
          const scl = (o.scale && typeof o.scale === 'object' ? o.scale : {}) as Record<string, unknown>;
          const objType = (typeof o.type === 'string' ? o.type : 'cube') as GameObject['type'];
          let rx = typeof pos.x === 'number' && Number.isFinite(pos.x) ? pos.x : 0;
          const ry = typeof pos.y === 'number' && Number.isFinite(pos.y) ? pos.y : 0;
          let rz = typeof pos.z === 'number' && Number.isFinite(pos.z) ? pos.z : 0;
          let sx = typeof scl.x === 'number' && Number.isFinite(scl.x) ? scl.x : 1;
          const sy = typeof scl.y === 'number' && Number.isFinite(scl.y) ? scl.y : 1;
          let sz = typeof scl.z === 'number' && Number.isFinite(scl.z) ? scl.z : 1;

          // Prevent stray invisible_block_3d from blocking the middle of the ground floor where the character walks:
          // snap any mid-floor invisible_block_3d to the nearest perimeter side boundary wall
          if (objType === 'invisible_block_3d' && Math.abs(rx) < 9.5 && Math.abs(rz) < 9.5) {
            if (Math.abs(rx) >= Math.abs(rz)) {
              rx = rx < 0 ? -13.6 : 13.6;
              rz = 0;
              if (sx <= 1.6 && sz <= 1.6) {
                sx = 0.35;
                sz = 13.8;
              }
            } else {
              rz = rz <= 0 ? -13.6 : 13.6;
              rx = 0;
              if (sx <= 1.6 && sz <= 1.6) {
                sx = 13.8;
                sz = 0.35;
              }
            }
          }

          return {
            ...(o as unknown as GameObject),
            id: typeof o.id === 'string' && o.id ? o.id : `obj_rec_${idx}_${oIdx}`,
            name: typeof o.name === 'string' && o.name ? o.name : `Object_${oIdx + 1}`,
            type: objType,
            position: {
              x: rx,
              y: ry,
              z: rz,
            },
            rotation: {
              x: typeof rot.x === 'number' && Number.isFinite(rot.x) ? rot.x : 0,
              y: typeof rot.y === 'number' && Number.isFinite(rot.y) ? rot.y : 0,
              z: typeof rot.z === 'number' && Number.isFinite(rot.z) ? rot.z : 0,
            },
            scale: {
              x: sx,
              y: sy,
              z: sz,
            },
            material: {
              color: typeof mat.color === 'string' ? mat.color : '#94A3B8',
              roughness: typeof mat.roughness === 'number' ? mat.roughness : 0.45,
              metalness: typeof mat.metalness === 'number' ? mat.metalness : 0.35,
              opacity: typeof mat.opacity === 'number' ? mat.opacity : 1,
              emissive: typeof mat.emissive === 'string' ? mat.emissive : '#000000',
              emissiveIntensity: typeof mat.emissiveIntensity === 'number' ? mat.emissiveIntensity : 0,
              smoothingAngle: typeof mat.smoothingAngle === 'number' ? mat.smoothingAngle : 30,
              segments: typeof mat.segments === 'number' ? mat.segments : 12,
              pivotMode: mat.pivotMode === 'center' ? 'center' : 'bottom',
            },
            fireScript: typeof o.fireScript === 'string' ? o.fireScript : '',
            attachedTo: typeof o.attachedTo === 'string' ? o.attachedTo : null,
            animationId: typeof o.animationId === 'string' ? o.animationId : null,
            visible: typeof o.visible === 'boolean' ? o.visible : true,
            zIndex: typeof o.zIndex === 'number' ? o.zIndex : oIdx + 1,
          };
        });

      const cam = (s.cameraSettings && typeof s.cameraSettings === 'object' ? s.cameraSettings : {}) as Record<string, unknown>;
      const light = (s.lightingSettings && typeof s.lightingSettings === 'object' ? s.lightingSettings : {}) as Record<string, unknown>;
      const bg2d = (s.background2D && typeof s.background2D === 'object' ? s.background2D : {}) as Record<string, unknown>;

      const recoveredType: GameScene['type'] =
        s.type === '2d' ||
        s.type === 'quiz_game' ||
        s.type === 'create_app' ||
        s.type === 'code_editor' ||
        s.type === '3d'
          ? s.type
          : '3d';

      return {
        id: typeof s.id === 'string' && s.id ? s.id : `scene_rec_${idx}`,
        name: typeof s.name === 'string' && s.name ? s.name : baseScene.name,
        type: recoveredType,
        isHudScene: Boolean(s.isHudScene),
        linkedTarget3dId:
          typeof s.linkedTarget3dId === 'string' ? s.linkedTarget3dId : undefined,
        aspectRatio:
          s.aspectRatio === '9:16' || s.aspectRatio === '4:3' || s.aspectRatio === 'custom'
            ? s.aspectRatio
            : '16:9',
        customAspect:
          Array.isArray(s.customAspect) && s.customAspect.length === 2
            ? [Number(s.customAspect[0]) || 16, Number(s.customAspect[1]) || 9]
            : [16, 9],
        objects: recoveredObjects,
        hudOverlayIds: Array.isArray(s.hudOverlayIds) ? (s.hudOverlayIds as string[]) : undefined,
        quizData:
          s.quizData && typeof s.quizData === 'object'
            ? (s.quizData as GameScene['quizData'])
            : recoveredType === 'quiz_game'
              ? { levels: ['Level 1'], activeLevel: 'Level 1', questions: [] }
              : undefined,
        appSections: Array.isArray(s.appSections)
          ? (s.appSections as GameScene['appSections'])
          : recoveredType === 'quiz_game' || recoveredType === 'create_app'
            ? []
            : undefined,
        leaderboardEntries: Array.isArray(s.leaderboardEntries)
          ? (s.leaderboardEntries as GameScene['leaderboardEntries'])
          : undefined,
        codeFiles: Array.isArray(s.codeFiles)
          ? (s.codeFiles as GameScene['codeFiles'])
          : undefined,
        activeCodeFileId:
          typeof s.activeCodeFileId === 'string' ? s.activeCodeFileId : undefined,
        cameraSettings: {
          ...baseScene.cameraSettings,
          ...(cam as Partial<GameScene['cameraSettings']>),
        },
        lightingSettings: {
          ...baseScene.lightingSettings,
          ...(light as Partial<GameScene['lightingSettings']>),
          skyCustomImageUrl:
            typeof light.skyCustomImageUrl === 'string' &&
            securityGuardService.validateImageSource(light.skyCustomImageUrl).allowed
              ? light.skyCustomImageUrl
              : undefined,
        },
        background2D: {
          ...baseScene.background2D,
          ...(bg2d as Partial<GameScene['background2D']>),
          imageUrl:
            typeof bg2d.imageUrl === 'string' &&
            securityGuardService.validateImageSource(bg2d.imageUrl).allowed
              ? bg2d.imageUrl
              : baseScene.background2D.imageUrl,
        },
      };
    });

  const finalScenes = recoveredScenes.length > 0 ? recoveredScenes : fallback.scenes;
  const activeSceneId =
    typeof obj.activeSceneId === 'string' && finalScenes.some((s) => s.id === obj.activeSceneId)
      ? obj.activeSceneId
      : finalScenes[0].id;

  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Partial<ProjectData['settings']>)
      : {};

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : fallback.id,
    name: typeof obj.name === 'string' && obj.name ? obj.name : fallback.name,
    version: typeof obj.version === 'string' && obj.version ? obj.version : '1.0.0',
    saveVersion: CURRENT_SAVE_VERSION,
    activeSceneId,
    scenes: finalScenes,
    animations:
      Array.isArray(obj.animations) && obj.animations.length > 0
        ? (obj.animations as ProjectData['animations'])
        : structuredClone(DEFAULT_ANIMATIONS),
    prefabs: Array.isArray(obj.prefabs) ? (obj.prefabs as GameObject[]) : [],
    settings: {
      ...fallback.settings,
      lodEnabled: true,
      chunkStreamingEnabled: true,
      graphicsQuality: 'medium',
      cullDistance: 45,
      editionMode: 'desktop_pro',
      thermalGuardEnabled: true,
      resources3DEnabled: true,
      unknownResourcePolicy: 'quarantine',
      ...rawSettings,
    },
  };
}

export function saveProjectToLocal(project: ProjectData): void {
  try {
    const versioned: ProjectData = {
      ...project,
      saveVersion: CURRENT_SAVE_VERSION,
    };
    const serialized = JSON.stringify(versioned);
    localStorage.setItem(STORAGE_KEY, serialized);
    localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
  } catch (err) {
    console.warn('Could not save project to localStorage:', err);
  }
}

export function loadProjectFromLocal(): ProjectData | null {
  const candidates = [
    () => localStorage.getItem(STORAGE_KEY),
    () => localStorage.getItem(LEGACY_STORAGE_KEY),
    () => localStorage.getItem(BACKUP_STORAGE_KEY),
  ];

  for (const getter of candidates) {
    try {
      const raw = getter();
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return sanitizeAndRecoverProject(parsed);
      }
    } catch {
      // Try next fallback storage key (auto-recovery from backup)
    }
  }
  return null;
}

export function exportProjectJson(project: ProjectData): string {
  return JSON.stringify({ ...project, saveVersion: CURRENT_SAVE_VERSION }, null, 2);
}

export function parseImportedProjectJson(jsonStr: string): ProjectData {
  const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.scenes)) {
    throw new Error('Invalid Dark Create project JSON format.');
  }
  const safeRes = securityGuardService.assertSafePayload(parsed);
  return sanitizeAndRecoverProject(safeRes.cleaned);
}
