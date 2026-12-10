import type { AdSetupConfig } from './scene';

export type ObjectType =
  | 'character_3d'
  | 'enemy_3d'
  | 'model_3d'
  | 'cube'
  | 'box_3d'
  | 'sphere'
  | 'plane'
  | 'road_3d'
  | 'jump_pad_3d'
  | 'environment_3d'
  | 'text_3d'
  | 'media_3d'
  | 'character_2d'
  | 'enemy_2d'
  | 'sprite_2d'
  | 'cube_2d'
  | 'box_2d'
  | 'sphere_2d'
  | 'road_2d'
  | 'jump_pad_2d'
  | 'background_2d'
  | 'hud_element'
  | 'camera_main'
  | 'camera_3d'
  | 'camera_loop'
  | 'light_directional'
  | 'light_point'
  | 'light_spot'
  | 'light_ambient'
  | 'light_hemi'
  | 'mirror_3d'
  | 'smoke_box'
  | 'tree_3d'
  | 'grass_3d'
  | 'leaf_3d'
  | 'house_3d'
  | 'car_3d'
  | 'bike_3d'
  | 'joystick'
  | 'button_run'
  | 'button_jump'
  | 'button_scope'
  | 'button_fire'
  | 'button_skill'
  | 'button_custom'
  | 'button_record'
  | 'button_live'
  | 'imported_image'
  | 'imported_file'
  | 'audio_sfx'
  | 'fps_counter'
  | 'logic_node'
  | 'ad_widget'
  | 'app_button'
  | 'app_section'
  | 'app_text'
  | 'app_image'
  | 'app_nav_menu'
  | 'app_video_player'
  | 'app_music_player'
  | 'app_navbar'
  | 'app_down_navbar'
  | 'app_scrolling_page'
  | 'app_upload_audio'
  | 'app_upload_video'
  | 'app_upload_photo'
  | 'app_notification_btn'
  | 'app_exit_btn'
  | 'app_fullscreen_btn'
  | 'leaderboard_widget'
  | 'chain_curtain'
  | 'capsule_3d'
  | 'capsule_2d'
  | 'invisible_block_3d'
  | 'cloud_3d'
  | 'cloud_2d'
  | 'fire_asteroid_3d';

export type PhysicsSolidityMode = 'hard' | 'soft';

export interface ChainCurtainConfig {
  chainLinks: number;
  curtainColor: string;
  chainColor: string;
  foldCount: number;
  stiffness: number;
  gravity: number;
  windSway: number;
  openGatherRatio: number; // 0 = fully closed curtain, 1 = gathered open
  isDropping: boolean;
  motionPreset: 'sway' | 'drop' | 'fold_open' | 'bend';
  animationSpeed?: number;
  damping?: number;
  linkLength?: number;
  curtainHeight?: number;
}

export interface UploadedMediaItem {
  id: string;
  name: string;
  url: string;
  mediaType: 'video' | 'audio' | 'photo';
  createdAt: string;
}

export interface AppMediaPlayerConfig {
  mediaType: 'video' | 'music' | 'photo';
  sourceUrl?: string;
  fileName?: string;
  title?: string;
  subtitle?: string;
  autoplay?: boolean;
  loop?: boolean;
  muted?: boolean;
  volume?: number;
  heightPx?: number;
  uploadedItems?: UploadedMediaItem[];
}

export interface AppNavBarItem {
  id: string;
  label: string;
  targetPageName?: string;
  badgeText?: string;
}

export interface AppScrollingPageItem {
  id: string;
  kind: 'card' | 'button' | 'text' | 'image' | 'video' | 'music';
  title: string;
  subtitle?: string;
  mediaUrl?: string;
  targetPageName?: string;
  accentColor?: string;
}

export interface AppScrollingPageConfig {
  heightPx: number;
  headerTitle: string;
  showScrollbar?: boolean;
  items: AppScrollingPageItem[];
}

export interface StreamingApiConfig {
  apiMode: 'none' | 'quick' | 'custom';
  platform: 'youtube' | 'instagram' | 'facebook';
  apiKey?: string;
  endpointUrl?: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface MaterialConfig {
  color: string;
  roughness: number;
  metalness: number;
  opacity: number;
  emissive: string;
  emissiveIntensity: number;
  textureUrl?: string;
  smoothingAngle: number;
  segments: number;
  pivotMode: 'bottom' | 'center';
}

export interface HudOrientationLayout {
  placed: boolean;
  xPct: number; // 0-100 relative to viewport width
  yPct: number; // 0-100 relative to viewport height
  sizePx: number;
  opacity: number;
  rotation: number;
}

export interface HudLayoutConfig {
  portrait: HudOrientationLayout;
  landscape: HudOrientationLayout;
  deadZone: number;
  label?: string;
  textureUrl?: string;
}

export interface CameraConfig {
  fov: number;
  distance: number;
  height: number;
  zoom: number;
  followTargetId: string | null;
  smoothness: number;
}

export interface LightConfig {
  color: string;
  intensity: number;
  castShadow: boolean;
  distance?: number;
  angle?: number;
}

export interface SmokeConfig {
  density: number;
  color: string;
  speed: number;
}

export type Custom3DModelCategory =
  | 'tree_plant'
  | 'house'
  | 'person'
  | 'vehicle'
  | 'road_prop'
  | 'block';

export interface NatureConfig {
  density: number;
  windSway: boolean;
  windSpeed: number;
  tintColor: string;
  leavesColor?: string;
  trunkColor?: string;
  rootsColor?: string;
  variant?: 'pine' | 'broadleaf' | 'palm';
  customModelCategory?: Custom3DModelCategory;
  customModelFileName?: string;
  customModelDataUrl?: string;
  customModelFormat?: 'glb' | 'gltf' | 'obj' | 'json';
  preserveOriginalTextures?: boolean;
}

export interface MirrorConfig {
  reflectivity: number;
  tint: string;
}

export type ObjectLayer = 'Default' | '3D' | '2D' | 'UI' | 'Environment';
export type ColliderShape = 'none' | 'box' | 'sphere' | 'capsule' | 'circle2d';

export interface ColliderConfig {
  shape: ColliderShape;
  isTrigger?: boolean;
  width: number;
  height: number;
  depth: number;
}

export type EngineNodeDomain =
  | '3d'
  | '2d'
  | 'ui_control'
  | 'viewport_window'
  | 'canvas_utility';

export interface EngineNodeConfig {
  nodeClass: string;
  parentClass: string;
  domain: EngineNodeDomain;
  categoryPath: string[];
  description: string;
  // UI / Range / Button / Dialog state
  value?: number;
  minValue?: number;
  maxValue?: number;
  step?: number;
  checked?: boolean;
  orientation?: 'horizontal' | 'vertical';
  placeholderText?: string;
  dialogTitle?: string;
  dialogText?: string;
  optionsList?: string[];
  // Timer / HTTP / Multiplayer / Animation / IK / Physics / XR state
  waitTimeSec?: number;
  oneShot?: boolean;
  autostart?: boolean;
  endpointUrl?: string;
  ikChainLength?: number;
  ikIterations?: number;
  targetBoneName?: string;
  csgOperation?: 'union' | 'intersection' | 'subtraction';
  particleAmount?: number;
  navigationRadius?: number;
  xrHandSide?: 'left' | 'right';
}

export interface GameObject {
  id: string;
  name: string;
  type: ObjectType;
  position: Vec3;
  rotation: Vec3; // degrees
  scale: Vec3;
  material: MaterialConfig;
  fireScript: string;
  attachedTo: string | null;
  animationId: string | null;
  visible: boolean;
  groupId?: string | null;
  zIndex: number;
  tag?: string;
  layer?: ObjectLayer;
  collider?: ColliderConfig;
  physicsSolidity?: PhysicsSolidityMode;
  chainCurtainConfig?: ChainCurtainConfig;
  useGravity?: boolean;
  isGrounded?: boolean;
  prefabId?: string;
  stagedOnly?: boolean;
  linked3dSceneId?: string | null;
  linkMode?: 'none' | 'connect' | 'on_screen';
  spriteUrl?: string;
  textContent?: string;
  audioType?: 'jump' | 'step' | 'alert' | 'scope' | 'custom';
  audioPreset?: string;
  audioDataUrl?: string;
  cameraConfig?: CameraConfig;
  lightConfig?: LightConfig;
  smokeConfig?: SmokeConfig;
  natureConfig?: NatureConfig;
  mirrorConfig?: MirrorConfig;
  hudLayout?: HudLayoutConfig;
  streamingConfig?: StreamingApiConfig;
  showRigging?: boolean;
  endlessLoop?: boolean;
  loopAxis?: 'x' | 'z';
  loopSegmentLength?: number;
  loopScrollSpeed?: number;
  textColor?: string;
  targetPageName?: string;
  openFileName?: string;
  connectedTargetId?: string | null;
  connectedTargetName?: string | null;
  uploadedItems?: UploadedMediaItem[];
  selectedMediaFileNames?: string;
  adConfig?: AdSetupConfig;
  mediaConfig?: AppMediaPlayerConfig;
  navItems?: AppNavBarItem[];
  scrollPageConfig?: AppScrollingPageConfig;
  parentContainerId?: string | null;
  nodeClass?: string;
  nodeDomain?: EngineNodeDomain;
  nodeParentClass?: string;
  nodeConfig?: EngineNodeConfig;
}

