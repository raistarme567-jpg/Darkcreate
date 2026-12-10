import type { GameObject } from './object';
import type { AnimationClipData } from './animation';

export type SceneType = '3d' | '2d' | 'quiz_game' | 'create_app' | 'code_editor';
export type AspectRatioMode = '16:9' | '9:16' | '4:3' | 'custom';
export type ViewportOrientation = 'landscape' | 'portrait' | 'custom';
export type EditorViewMode = 'viewport' | 'animation' | 'node_graph';

export interface CodeEditorFile {
  id: string;
  name: string;
  extension: string;
  language: string;
  content: string;
  updatedAt: string;
}

export interface QuizQuestion {
  id: string;
  level: string;
  question: string;
  options: string[];
  correctIndex: number;
  points: number;
}

export interface QuizConfig {
  levels: string[];
  activeLevel: string;
  questions: QuizQuestion[];
}

export interface AppSectionItem {
  id: string;
  title: string;
  targetPageId: string;
  targetPageName: string;
  icon?: string;
}

export type AdFormatType =
  | 'banner'
  | 'popup'
  | 'popunder'
  | 'button'
  | 'reward'
  | 'purchase'
  | 'social_bar'
  | 'native_banner'
  | 'other';

export interface AdSetupConfig {
  adName: string;
  format: AdFormatType;
  setupMode: 'code' | 'admob' | 'in_app';
  adId20?: string;
  userAppId?: string;
  projectId?: string;
  targetType?: 'website' | 'app' | 'unity_app' | 'play_store_app';
  creatorEmail?: string;
  adCode?: string;
  appName?: string;
  admobAppId?: string;
  admobUnitId?: string;
  inAppAdId?: string;
  linkUrl?: string;
  mediaUrl?: string;
  videoUrl?: string;
  mediaType?: 'photo' | 'video' | 'both' | 'none';
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  score: number;
  level: string;
  updatedAt: string;
}

export type CameraPresetId = 'perspective' | 'cinematic' | 'top_down' | 'side_profile' | 'front';

export interface SceneCameraSettings {
  activeCameraId: string | null;
  orbitTarget: [number, number, number];
  orbitPosition: [number, number, number];
  fov: number;
  zoom2d: number;
  pan2d: [number, number];
  cameraPreset?: CameraPresetId;
}

export type SkyPresetId =
  | 'day'
  | 'night'
  | 'evening'
  | 'rainy'
  | 'studio_slate'
  | 'dusk_horizon'
  | 'cyber_night'
  | 'daylight';

export type WeatherPresetId = 'none' | 'rain' | 'autumn' | 'winter' | 'summer' | 'spring';
export type SeasonPresetId = 'none' | 'spring' | 'summer' | 'autumn' | 'winter';

export interface SceneLightingSettings {
  skyColor: string;
  fogColor: string;
  fogDensity: number;
  ambientIntensity: number;
  sunIntensity: number;
  sunColor: string;
  exposure: number;
  skyPreset: SkyPresetId;
  skyEnabled?: boolean;
  skyCustomImageUrl?: string;
  weatherEnabled?: boolean;
  weatherPreset?: WeatherPresetId;
  weatherSoundEnabled?: boolean;
  seasonPreset?: SeasonPresetId;
  cloudDensity?: number;
  windStrength?: number;
  autoWeather?: boolean;
  autoSky?: boolean;
  detectedCountry?: string;
  detectedCity?: string;
  detectedIp?: string;
  detectedWeatherLabel?: string;
  lastAutoDetectedAt?: string;
}

export interface SceneBackground2D {
  color: string;
  gradientBottom: string;
  imageUrl?: string;
  fitMode?: 'cover' | 'contain' | 'stretch';
  gridVisible: boolean;
  reflectionEnabled?: boolean;
}

export interface GameScene {
  id: string;
  name: string;
  type: SceneType;
  aspectRatio: AspectRatioMode;
  customAspect: [number, number];
  objects: GameObject[];
  hudOverlayIds?: string[];
  isHudScene?: boolean;
  linkedTarget3dId?: string;
  quizData?: QuizConfig;
  appSections?: AppSectionItem[];
  leaderboardEntries?: LeaderboardEntry[];
  codeFiles?: CodeEditorFile[];
  activeCodeFileId?: string;
  cameraSettings: SceneCameraSettings;
  lightingSettings: SceneLightingSettings;
  background2D: SceneBackground2D;
}

export interface RuntimeLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'event';
  source: string;
  message: string;
}

export interface ProjectData {
  id: string;
  name: string;
  version: string;
  saveVersion?: number;
  defaultOrientation?: 'horizontal' | 'vertical';
  activeSceneId: string;
  scenes: GameScene[];
  animations: AnimationClipData[];
  prefabs?: GameObject[];
  settings: {
    gridSnap: boolean;
    snapStep: number;
    showAxes: boolean;
    showGrid: boolean;
    audioEnabled: boolean;
    masterVolume?: number;
    editorTheme?: 'obsidian' | 'midnight' | 'contrast';
    codeAssistEnabled?: boolean;
    graphicsQuality?: 'low' | 'medium' | 'high';
    cullDistance?: number;
    lodEnabled?: boolean;
    chunkStreamingEnabled?: boolean;
    editionMode?: 'desktop_pro' | 'mobile_lite';
    thermalGuardEnabled?: boolean;
    resources3DEnabled?: boolean;
    unknownResourcePolicy?: 'quarantine' | 'warn';
  };
}
