import type { AnimationClipData } from '../types/animation';
import type { Custom3DModelCategory, GameObject, ObjectType } from '../types/object';
import type { ProjectData, SeasonPresetId, SkyPresetId, WeatherPresetId } from '../types/scene';

export interface AssetCatalogItem {
  id: string;
  name: string;
  category: 'CONTROLS' | 'CAMERAS' | '3D ASSETS' | '2D ASSETS';
  sceneScope: '3d' | '2d' | 'shared';
  type: ObjectType;
  description: string;
  previewColor: string;
  previewImageUrl?: string;
  author?: string;
  authorName?: string;
  authorEmail?: string;
  isFree?: boolean;
  modelCategory?: Custom3DModelCategory;
  customModelCategory?: Custom3DModelCategory;
  customModelFileName?: string;
  customObjectTemplate?: GameObject;
  sourceObject?: GameObject;
  isCommunity?: boolean;
}

export type CommunityStoreAssetItem = AssetCatalogItem;

export interface CommunityPublishedTemplate {
  id: string;
  title: string;
  subtitle: string;
  description?: string;
  category: string;
  mode: '3d' | '2d' | 'quiz_game' | 'create_app' | 'code_editor';
  orientation?: 'horizontal' | 'vertical';
  accentColor?: string;
  author: string;
  authorName?: string;
  authorEmail?: string;
  logoUrl: string;
  publishedAt: string;
  isForSale?: boolean;
  coinPrice?: number;
  purchasedByEmails?: string[];
  projectData: ProjectData;
  projectSnapshot?: ProjectData;
}

export type CommunityTemplateItem = CommunityPublishedTemplate;

export interface AdminEnvironmentLogEntry {
  id: string;
  timestamp: string;
  email: string;
  userEmail: string;
  userName: string;
  ipAddress: string;
  ip: string;
  country: string;
  city: string;
  skyPreset: SkyPresetId;
  weatherPreset: WeatherPresetId;
  seasonPreset: SeasonPresetId;
  weatherLabel: string;
  source: 'auto_detect' | 'manual_override' | 'session_sync';
}

const COMMUNITY_ASSETS_KEY = 'dc_community_store_assets_v1';
const COMMUNITY_TEMPLATES_KEY = 'dc_community_templates_v1';
const ADMIN_ENV_LOGS_KEY = 'dc_admin_env_logs_v1';

export function getCommunityStoreAssets(): AssetCatalogItem[] {
  try {
    const raw = localStorage.getItem(COMMUNITY_ASSETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function publishCommunityStoreAsset(item: Omit<AssetCatalogItem, 'id' | 'isCommunity'>): AssetCatalogItem {
  const created: AssetCatalogItem = {
    ...item,
    author: item.author || item.authorName || 'Creator',
    authorName: item.authorName || item.author || 'Creator',
    modelCategory: item.modelCategory || item.customModelCategory,
    customModelCategory: item.customModelCategory || item.modelCategory,
    customObjectTemplate: item.customObjectTemplate || item.sourceObject,
    sourceObject: item.sourceObject || item.customObjectTemplate,
    id: `comm_asset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    isCommunity: true,
  };
  try {
    const existing = getCommunityStoreAssets();
    const next = [created, ...existing].slice(0, 120);
    localStorage.setItem(COMMUNITY_ASSETS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return created;
}

export function deleteCommunityStoreAsset(assetId: string): void {
  try {
    const existing = getCommunityStoreAssets().filter((a) => a.id !== assetId);
    localStorage.setItem(COMMUNITY_ASSETS_KEY, JSON.stringify(existing));
  } catch {
    // ignore
  }
}

export function getCommunityTemplates(): CommunityPublishedTemplate[] {
  try {
    const raw = localStorage.getItem(COMMUNITY_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((t: CommunityPublishedTemplate) => ({
      ...t,
      isForSale: Boolean(t.isForSale && (t.coinPrice ?? 0) > 0),
      coinPrice: t.isForSale && (t.coinPrice ?? 0) > 0 ? Math.max(1, Math.round(Number(t.coinPrice))) : 0,
      purchasedByEmails: Array.isArray(t.purchasedByEmails) ? t.purchasedByEmails : [],
    }));
  } catch {
    return [];
  }
}

export function publishCommunityTemplate(tpl: {
  title: string;
  subtitle?: string;
  description?: string;
  category?: string;
  mode: '3d' | '2d' | 'quiz_game' | 'create_app' | 'code_editor';
  orientation?: 'horizontal' | 'vertical';
  accentColor?: string;
  author?: string;
  authorName?: string;
  authorEmail?: string;
  logoUrl?: string;
  isForSale?: boolean;
  coinPrice?: number;
  projectData?: ProjectData;
  projectSnapshot?: ProjectData;
}): CommunityPublishedTemplate {
  const resolvedProject = (tpl.projectData || tpl.projectSnapshot)!;
  const resolvedSubtitle =
    tpl.subtitle || tpl.description || 'Community Starter Template published on Dark Create.';
  const resolvedAuthor = tpl.authorName || tpl.author || 'Dark Creator';
  const normalizedPrice =
    tpl.isForSale && Number(tpl.coinPrice) > 0
      ? Math.max(1, Math.round(Number(tpl.coinPrice)))
      : 0;
  const isForSale = Boolean(tpl.isForSale && normalizedPrice > 0);
  const authorEmailVal = (tpl.authorEmail || 'creator@darkcreate.io').trim().toLowerCase();

  const created: CommunityPublishedTemplate = {
    id: `comm_tpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: tpl.title,
    subtitle: resolvedSubtitle,
    description: tpl.description || resolvedSubtitle,
    category: tpl.category || `${tpl.mode.toUpperCase()} Template`,
    mode: tpl.mode,
    orientation: tpl.orientation || resolvedProject?.defaultOrientation || 'horizontal',
    accentColor: tpl.accentColor || (isForSale ? '#F59E0B' : '#3B82F6'),
    author: resolvedAuthor,
    authorName: resolvedAuthor,
    authorEmail: authorEmailVal,
    logoUrl: tpl.logoUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
    publishedAt: new Date().toISOString(),
    isForSale,
    coinPrice: normalizedPrice,
    purchasedByEmails: authorEmailVal ? [authorEmailVal] : [],
    projectData: resolvedProject,
    projectSnapshot: resolvedProject,
  };
  try {
    const existing = getCommunityTemplates();
    const next = [created, ...existing].slice(0, 80);
    localStorage.setItem(COMMUNITY_TEMPLATES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return created;
}

export function markCommunityTemplatePurchased(templateId: string, buyerEmail: string): void {
  try {
    const cleanEmail = (buyerEmail || '').trim().toLowerCase();
    if (!cleanEmail) return;
    const existing = getCommunityTemplates();
    const next = existing.map((tpl) => {
      if (tpl.id !== templateId) return tpl;
      const list = new Set([...(tpl.purchasedByEmails || []), cleanEmail]);
      return {
        ...tpl,
        purchasedByEmails: Array.from(list),
      };
    });
    localStorage.setItem(COMMUNITY_TEMPLATES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function deleteCommunityTemplate(templateId: string): void {
  try {
    const existing = getCommunityTemplates().filter((t) => t.id !== templateId);
    localStorage.setItem(COMMUNITY_TEMPLATES_KEY, JSON.stringify(existing));
  } catch {
    // ignore
  }
}

export function getAdminEnvironmentLogs(): AdminEnvironmentLogEntry[] {
  try {
    const raw = localStorage.getItem(ADMIN_ENV_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordAdminEnvironmentLog(entry: {
  email?: string;
  userEmail?: string;
  userName?: string;
  ipAddress?: string;
  ip?: string;
  country: string;
  city: string;
  skyPreset: SkyPresetId;
  weatherPreset: WeatherPresetId;
  seasonPreset: SeasonPresetId;
  weatherLabel?: string;
  source: 'auto_detect' | 'manual_override' | 'session_sync';
}): AdminEnvironmentLogEntry {
  const emailVal = entry.email || entry.userEmail || 'loversfreefire12244@gmail.com';
  const ipVal = entry.ipAddress || entry.ip || '103.21.244.18';
  const labelVal =
    entry.weatherLabel ||
    `${entry.city}, ${entry.country} · Sky: ${entry.skyPreset.toUpperCase()} · Weather: ${entry.weatherPreset.toUpperCase()}`;
  const created: AdminEnvironmentLogEntry = {
    id: `env_log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    email: emailVal,
    userEmail: emailVal,
    userName: entry.userName || 'Creator',
    ipAddress: ipVal,
    ip: ipVal,
    country: entry.country,
    city: entry.city,
    skyPreset: entry.skyPreset,
    weatherPreset: entry.weatherPreset,
    seasonPreset: entry.seasonPreset,
    weatherLabel: labelVal,
    source: entry.source,
  };
  try {
    const existing = getAdminEnvironmentLogs();
    const next = [created, ...existing].slice(0, 150);
    localStorage.setItem(ADMIN_ENV_LOGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return created;
}

export async function detectAutoWeatherAndSky(
  userMetaOrEmail?:
    | string
    | {
        email?: string;
        userName?: string;
        fallbackIp?: string;
      }
): Promise<{
  skyPreset: SkyPresetId;
  weatherPreset: WeatherPresetId;
  seasonPreset: SeasonPresetId;
  country: string;
  city: string;
  ipAddress: string;
  ip: string;
  summaryLabel: string;
  weatherLabel: string;
}> {
  const userMeta =
    typeof userMetaOrEmail === 'string'
      ? { email: userMetaOrEmail }
      : userMetaOrEmail || {};
  const now = new Date();
  const hour = now.getHours();
  const month = now.getMonth(); // 0-11

  let skyPreset: SkyPresetId =
    hour >= 6 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'evening' : 'night';
  let seasonPreset: SeasonPresetId =
    month >= 2 && month <= 4
      ? 'spring'
      : month >= 5 && month <= 7
      ? 'summer'
      : month >= 8 && month <= 10
      ? 'autumn'
      : 'winter';
  let weatherPreset: WeatherPresetId =
    seasonPreset === 'winter'
      ? 'winter'
      : seasonPreset === 'autumn'
      ? 'autumn'
      : seasonPreset === 'spring'
      ? 'spring'
      : 'summer';

  let country = Intl.DateTimeFormat().resolvedOptions().timeZone || 'India (Asia/Kolkata)';
  let city = 'Local Studio Node';
  let ipAddress = userMeta.fallbackIp || '103.21.244.18';

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2400);
    const res = await fetch('https://ipapi.co/json/', { signal: controller.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data.country_name) country = String(data.country_name);
      if (data.city) city = String(data.city);
      if (data.ip) ipAddress = String(data.ip);
      const lat = Number(data.latitude);
      const lon = Number(data.longitude);
      if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
        const wCtrl = new AbortController();
        const wTimer = window.setTimeout(() => wCtrl.abort(), 2200);
        const wRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`,
          { signal: wCtrl.signal }
        );
        window.clearTimeout(wTimer);
        if (wRes.ok) {
          const wData = await wRes.json();
          const code = Number(wData?.current_weather?.weathercode ?? 0);
          const isDay = Number(wData?.current_weather?.is_day ?? 1);
          if (isDay === 0) skyPreset = 'night';
          if (code >= 51 && code <= 67) {
            weatherPreset = 'rain';
            skyPreset = 'rainy';
          } else if (code >= 71 && code <= 86) {
            weatherPreset = 'winter';
            seasonPreset = 'winter';
          } else if (code >= 80 && code <= 99) {
            weatherPreset = 'rain';
            skyPreset = 'rainy';
          }
        }
      }
    }
  } catch {
    // Graceful offline / privacy fallback using local clock & timezone
  }

  const summaryLabel = `${city}, ${country} · Sky: ${skyPreset.toUpperCase()} · Weather: ${weatherPreset.toUpperCase()}`;

  recordAdminEnvironmentLog({
    email: userMeta.email || 'loversfreefire12244@gmail.com',
    userName: userMeta.userName || 'Creator',
    ipAddress,
    country,
    city,
    skyPreset,
    weatherPreset,
    seasonPreset,
    weatherLabel: summaryLabel,
    source: 'auto_detect',
  });

  return {
    skyPreset,
    weatherPreset,
    seasonPreset,
    country,
    city,
    ipAddress,
    ip: ipAddress,
    summaryLabel,
    weatherLabel: summaryLabel,
  };
}

export const GENERATED_2D_ASSETS = {
  heroSprite: '/src/assets/images/sprite_hero_2d_1796337440198.jpg',
  guardSprite: '/src/assets/images/sprite_guard_2d_1796337441302.jpg',
  arenaBackdrop: '/src/assets/images/bg_arena_2d_1796337442906.jpg',
};

export const ASSET_STORE_CATALOG: AssetCatalogItem[] = [
  // CONTROLS (shared)
  {
    id: 'cat_joystick',
    name: 'Main_Joystick',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'joystick',
    description: 'Analog circular touch joystick with normalized X/Y axis & dead-zone.',
    previewColor: '#3B82F6',
  },
  {
    id: 'cat_run_btn',
    name: 'Run_Btn',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'button_run',
    description: 'Sprint toggle/hold action button with press & release events.',
    previewColor: '#10B981',
  },
  {
    id: 'cat_jump_btn',
    name: 'Jump_Btn',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'button_jump',
    description: 'Vertical impulse action button with jump height FireScript.',
    previewColor: '#F59E0B',
  },
  {
    id: 'cat_scope_btn',
    name: 'Scope_Btn',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'button_scope',
    description: 'Tactical Scope toggle button (tap to open 2.65x scope reticle, tap again to close).',
    previewColor: '#8B5CF6',
  },
  {
    id: 'cat_fire_btn',
    name: 'Fire_Btn',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'button_fire',
    description: 'Dual-mode Fire / Shoot button supporting Click Auto-Fire toggle & Hold-to-Fire guns.',
    previewColor: '#EF4444',
  },
  {
    id: 'cat_skill_btn',
    name: 'Skill_Btn',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'button_skill',
    description: 'Character Skill button (Cyber Nova Surge: speed boost, spin attack & plasma burst).',
    previewColor: '#06B6D4',
  },
  {
    id: 'cat_custom_btn',
    name: 'Custom_Btn',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'button_custom',
    description: 'Configurable HUD button supporting custom PNG icons & AI scripts.',
    previewColor: '#EC4899',
  },
  {
    id: 'cat_fps_counter',
    name: 'FPS_Monitor',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'fps_counter',
    description: 'Live FPS & frame-time (ms) telemetry widget that calculates real-time frame rate in Play Mode.',
    previewColor: '#10B981',
  },
  {
    id: 'cat_logic_node',
    name: 'Logic_Node',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'logic_node',
    description: 'Lightweight Godot-style empty node container for FireScript logic, timers, API calls, or groups.',
    previewColor: '#6366F1',
  },
  {
    id: 'cat_record_btn',
    name: 'Record_Btn',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'button_record',
    description: 'In-game screen recording button with round quick control for Mic On/Off & Facecam On/Off.',
    previewColor: '#EF4444',
  },
  {
    id: 'cat_live_btn',
    name: 'Live_Play_Btn',
    category: 'CONTROLS',
    sceneScope: 'shared',
    type: 'button_live',
    description: 'Live Play / Streaming button with No API / Quick API / Custom API support (YouTube, Instagram, Facebook).',
    previewColor: '#F43F5E',
  },
  // CAMERAS (3D only)
  {
    id: 'cat_cam_main',
    name: 'Main_Camera',
    category: 'CAMERAS',
    sceneScope: '3d',
    type: 'camera_main',
    description: 'Primary scene viewport camera with FOV & clipping controls.',
    previewColor: '#06B6D4',
  },
  {
    id: 'cat_cam_3d',
    name: '3D_Camera',
    category: 'CAMERAS',
    sceneScope: '3d',
    type: 'camera_3d',
    description: 'Free perspective 3D camera rig for cinematic angles.',
    previewColor: '#3B82F6',
  },
  {
    id: 'cat_cam_loop',
    name: 'Loop_Camera',
    category: 'CAMERAS',
    sceneScope: '3d',
    type: 'camera_loop',
    description: 'Smooth third-person target follow, orbit & zoom tracking camera.',
    previewColor: '#6366F1',
  },
  // 3D ASSETS (True 3D Models & Primitives)
  {
    id: 'cat_cube',
    name: 'Cube',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'cube',
    description: 'Beveled 3D metallic cube primitive with PBR surface & snow accumulation support.',
    previewColor: '#64748B',
    modelCategory: 'block',
  },
  {
    id: 'cat_box_3d',
    name: 'Box_3D',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'box_3d',
    description: 'Reinforced 3D cargo crate / wooden & steel storage box with corner strapping.',
    previewColor: '#D97706',
    modelCategory: 'block',
  },
  {
    id: 'cat_sphere',
    name: 'Sphere',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'sphere',
    description: 'Segmented 3D energy core sphere with specular orbital rim ring.',
    previewColor: '#38BDF8',
    modelCategory: 'block',
  },
  {
    id: 'cat_capsule_3d',
    name: 'Capsule_3D',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'capsule_3d',
    description: 'True rounded 3D Oval Capsule character/collider node with hemispherical domes, collision physics & Camera Attach support.',
    previewColor: '#06B6D4',
    modelCategory: 'person',
  },
  {
    id: 'cat_invisible_block_3d',
    name: 'Invisible_Block',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'invisible_block_3d',
    description: 'Invisible 3D Collision Wall / Boundary Block (cyan wireframe in editor, 100% invisible solid barrier in Play Mode).',
    previewColor: '#22D3EE',
    modelCategory: 'block',
  },
  {
    id: 'cat_cloud_3d',
    name: 'Cloud_3D',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'cloud_3d',
    description: 'Volumetric 3D Animated Sky Cloud with drifting soft puffs, shadow casting & custom animation support.',
    previewColor: '#E2E8F0',
    modelCategory: 'road_prop',
  },
  {
    id: 'cat_fire_asteroid_3d',
    name: 'Fire_Asteroid',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'fire_asteroid_3d',
    description: 'Burning Molten Lava / Fire Asteroid with glowing magma veins, flame corona & sky-to-ground impact blast / block-break physics.',
    previewColor: '#F97316',
    modelCategory: 'block',
  },
  {
    id: 'cat_chain_curtain_3d',
    name: 'Chain_Curtain',
    category: '3D ASSETS',
    sceneScope: 'shared',
    type: 'chain_curtain',
    description: 'Interactive Chain + Pleated Curtain physics prop with sway, drop, bend & fold open animations.',
    previewColor: '#A855F7',
    modelCategory: 'road_prop',
  },
  {
    id: 'cat_road_3d',
    name: 'Road_3D',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'road_3d',
    description: 'Realistic 3D asphalt highway road segment with curbstones & dashed lane markings (Endless Loop ready).',
    previewColor: '#334155',
    modelCategory: 'road_prop',
  },
  {
    id: 'cat_jump_pad_3d',
    name: 'Jump_Pad_3D',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'jump_pad_3d',
    description: 'Interactive 3D glowing launch & bounce pad that propels characters upward.',
    previewColor: '#F59E0B',
    modelCategory: 'road_prop',
  },
  {
    id: 'cat_plane',
    name: 'Plane',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'plane',
    description: 'Modular 3D reinforced deck floor platform.',
    previewColor: '#475569',
    modelCategory: 'block',
  },
  {
    id: 'cat_tree_3d',
    name: '3D_Tree',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'tree_3d',
    description: 'Realistic 3D Tree / Plant (गाछ/ट्री) with customizable Leaves (पत्ता), Trunk (तना), and Roots (जड़) colors + Autumn leaf shedding.',
    previewColor: '#16A34A',
    modelCategory: 'tree_plant',
  },
  {
    id: 'cat_grass_3d',
    name: '3D_Grass_Patch',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'grass_3d',
    description: 'Instanced 3D meadow grass tufts (घास) with adjustable blade density & wind sway.',
    previewColor: '#22C55E',
    modelCategory: 'tree_plant',
  },
  {
    id: 'cat_leaf_3d',
    name: '3D_Leaf_Bush',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'leaf_3d',
    description: 'Realistic 3D foliage bush & leaf cluster (पत्ता) with customizable leaf/stem colors & seasonal tints.',
    previewColor: '#10B981',
    modelCategory: 'tree_plant',
  },
  {
    id: 'cat_house_3d',
    name: '3D_House',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'house_3d',
    description: 'Realistic 3D architectural house (घर) with pitched roof, glowing windows, wooden door, porch & chimney.',
    previewColor: '#EA580C',
    modelCategory: 'house',
  },
  {
    id: 'cat_car_3d',
    name: '3D_Car',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'car_3d',
    description: 'Realistic 3D sports car (कार) with aerodynamic body, glass cabin, 4 wheels, spoiler & glowing headlights.',
    previewColor: '#2563EB',
    modelCategory: 'vehicle',
  },
  {
    id: 'cat_bike_3d',
    name: '3D_Bike',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'bike_3d',
    description: 'Realistic 3D street motorcycle / bike (बाइक) with dual wheels, forks, handlebars, seat & headlight.',
    previewColor: '#E11D48',
    modelCategory: 'vehicle',
  },
  {
    id: 'cat_char_3d',
    name: 'Hero_Character',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'character_3d',
    description: 'Articulated 11-part 3D character rig ready for animation & input.',
    previewColor: '#2563EB',
    modelCategory: 'person',
  },
  {
    id: 'cat_enemy_3d',
    name: 'Cyber_Guard',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'enemy_3d',
    description: 'Patrolling 3D security unit with built-in AI & hit detection.',
    previewColor: '#EF4444',
    modelCategory: 'person',
  },
  {
    id: 'cat_env_3d',
    name: 'Environment',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'environment_3d',
    description: 'Multi-part architectural pylon and tactical cover barrier.',
    previewColor: '#4F46E5',
    modelCategory: 'road_prop',
  },
  {
    id: 'cat_light_dir',
    name: 'Directional_Light',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'light_directional',
    description: 'Sun/Directional 3D light casting crisp real-time opposite-direction shadows.',
    previewColor: '#FBBF24',
  },
  {
    id: 'cat_light_point',
    name: 'Point_Light',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'light_point',
    description: '360° glowing 3D point bulb light illuminating nearby PBR objects.',
    previewColor: '#F59E0B',
  },
  {
    id: 'cat_light_spot',
    name: 'Spot_Light',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'light_spot',
    description: 'Focused cone 3D spotlight with adjustable beam angle & shadow projection.',
    previewColor: '#FDE047',
  },
  {
    id: 'cat_mirror_3d',
    name: 'Mirror_Surface',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'mirror_3d',
    description: 'Real-time reflective 3D mirror panel reflecting sky, lights & characters.',
    previewColor: '#38BDF8',
  },
  {
    id: 'cat_smoke_box',
    name: 'Smoke_Emitter_Box',
    category: '3D ASSETS',
    sceneScope: '3d',
    type: 'smoke_box',
    description: 'Invisible wireframe box emitting volumetric 3D smoke/gas scaling with box size.',
    previewColor: '#94A3B8',
  },
  // 2D ASSETS (Strict 2D Scene Scope — Sprite stays in 2D, plus 2D shapes for Cube, Box, Sphere, Road, Jump, Cloud)
  {
    id: 'cat_sprite_2d',
    name: 'Sprite_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'sprite_2d',
    description: 'Crisp 2D character or prop sprite with Background Eraser support.',
    previewColor: '#3B82F6',
    previewImageUrl: GENERATED_2D_ASSETS.heroSprite,
  },
  {
    id: 'cat_cloud_2d',
    name: 'Cloud_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'cloud_2d',
    description: 'Smoothly drifting 2D volumetric sky cloud with multi-puff shading & custom animation support.',
    previewColor: '#E2E8F0',
  },
  {
    id: 'cat_cube_2d',
    name: 'Cube_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'cube_2d',
    description: 'Flat 2D vector square block with soft directional drop shadow.',
    previewColor: '#60A5FA',
  },
  {
    id: 'cat_box_2d',
    name: 'Box_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'box_2d',
    description: '2D reinforced crate / wooden & metal box block for 2D platformers.',
    previewColor: '#F59E0B',
  },
  {
    id: 'cat_sphere_2d',
    name: 'Sphere_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'sphere_2d',
    description: 'Shaded 2D vector orb/circle with gradient highlight and shadow.',
    previewColor: '#22D3EE',
  },
  {
    id: 'cat_capsule_2d',
    name: 'Capsule_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'capsule_2d',
    description: '2D Capsule character/player body with top-aligned Capsule Collision & Camera Attach support.',
    previewColor: '#06B6D4',
  },
  {
    id: 'cat_road_2d',
    name: 'Road_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'road_2d',
    description: '2D asphalt track / road platform segment with dashed lane markings.',
    previewColor: '#475569',
  },
  {
    id: 'cat_jump_pad_2d',
    name: 'Jump_Pad_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'jump_pad_2d',
    description: '2D spring launch pad / trampoline block for vertical bounce gameplay.',
    previewColor: '#10B981',
  },
  {
    id: 'cat_bg_2d',
    name: 'Background_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'background_2d',
    description: 'Full-canvas orbital platform backdrop for 2D scenes.',
    previewColor: '#1E293B',
    previewImageUrl: GENERATED_2D_ASSETS.arenaBackdrop,
  },
  {
    id: 'cat_image_2d',
    name: 'Image_2D',
    category: '2D ASSETS',
    sceneScope: '2d',
    type: 'imported_image',
    description: '2D photo/image sprite with built-in Background Remover & Open File.',
    previewColor: '#14B8A6',
    previewImageUrl: GENERATED_2D_ASSETS.guardSprite,
  },
  {
    id: 'cat_hud_el',
    name: 'HUD_Element',
    category: '2D ASSETS',
    sceneScope: 'shared',
    type: 'hud_element',
    description: 'Overlay badge/reticle widget pinned relative to viewport.',
    previewColor: '#A855F7',
  },
];

export const DEFAULT_ANIMATIONS: AnimationClipData[] = [
  {
    id: 'anim_idle',
    name: 'Idle',
    duration: 2.0,
    fps: 30,
    loop: true,
    source: 'preset',
    tracks: [
      {
        id: 'tr_idle_torso',
        bone: 'torso',
        property: 'position',
        keyframes: [
          { id: 'kf1', time: 0, value: [0, 0, 0] },
          { id: 'kf2', time: 1.0, value: [0, 0.04, 0] },
          { id: 'kf3', time: 2.0, value: [0, 0, 0] },
        ],
      },
      {
        id: 'tr_idle_larm',
        bone: 'leftArm',
        property: 'rotation',
        keyframes: [
          { id: 'kf4', time: 0, value: [4, 0, 6] },
          { id: 'kf5', time: 1.0, value: [-4, 0, 8] },
          { id: 'kf6', time: 2.0, value: [4, 0, 6] },
        ],
      },
      {
        id: 'tr_idle_rarm',
        bone: 'rightArm',
        property: 'rotation',
        keyframes: [
          { id: 'kf7', time: 0, value: [-4, 0, -6] },
          { id: 'kf8', time: 1.0, value: [4, 0, -8] },
          { id: 'kf9', time: 2.0, value: [-4, 0, -6] },
        ],
      },
    ],
  },
  {
    id: 'anim_walk',
    name: 'Walk',
    duration: 1.0,
    fps: 30,
    loop: true,
    source: 'preset',
    tracks: [
      {
        id: 'tr_walk_lleg',
        bone: 'leftLeg',
        property: 'rotation',
        keyframes: [
          { id: 'w1', time: 0, value: [32, 0, 0] },
          { id: 'w2', time: 0.5, value: [-32, 0, 0] },
          { id: 'w3', time: 1.0, value: [32, 0, 0] },
        ],
      },
      {
        id: 'tr_walk_rleg',
        bone: 'rightLeg',
        property: 'rotation',
        keyframes: [
          { id: 'w4', time: 0, value: [-32, 0, 0] },
          { id: 'w5', time: 0.5, value: [32, 0, 0] },
          { id: 'w6', time: 1.0, value: [-32, 0, 0] },
        ],
      },
      {
        id: 'tr_walk_larm',
        bone: 'leftArm',
        property: 'rotation',
        keyframes: [
          { id: 'w7', time: 0, value: [-26, 0, 5] },
          { id: 'w8', time: 0.5, value: [26, 0, 5] },
          { id: 'w9', time: 1.0, value: [-26, 0, 5] },
        ],
      },
      {
        id: 'tr_walk_rarm',
        bone: 'rightArm',
        property: 'rotation',
        keyframes: [
          { id: 'w10', time: 0, value: [26, 0, -5] },
          { id: 'w11', time: 0.5, value: [-26, 0, -5] },
          { id: 'w12', time: 1.0, value: [26, 0, -5] },
        ],
      },
    ],
  },
  {
    id: 'anim_sprint',
    name: 'Sprint',
    duration: 0.6,
    fps: 30,
    loop: true,
    source: 'preset',
    tracks: [
      {
        id: 'tr_spr_torso',
        bone: 'torso',
        property: 'rotation',
        keyframes: [
          { id: 's1', time: 0, value: [16, 0, 0] },
          { id: 's2', time: 0.3, value: [20, 0, 0] },
          { id: 's3', time: 0.6, value: [16, 0, 0] },
        ],
      },
      {
        id: 'tr_spr_lleg',
        bone: 'leftLeg',
        property: 'rotation',
        keyframes: [
          { id: 's4', time: 0, value: [55, 0, 0] },
          { id: 's5', time: 0.3, value: [-52, 0, 0] },
          { id: 's6', time: 0.6, value: [55, 0, 0] },
        ],
      },
      {
        id: 'tr_spr_rleg',
        bone: 'rightLeg',
        property: 'rotation',
        keyframes: [
          { id: 's7', time: 0, value: [-52, 0, 0] },
          { id: 's8', time: 0.3, value: [55, 0, 0] },
          { id: 's9', time: 0.6, value: [-52, 0, 0] },
        ],
      },
      {
        id: 'tr_spr_larm',
        bone: 'leftArm',
        property: 'rotation',
        keyframes: [
          { id: 's10', time: 0, value: [-50, 0, 6] },
          { id: 's11', time: 0.3, value: [48, 0, 6] },
          { id: 's12', time: 0.6, value: [-50, 0, 6] },
        ],
      },
      {
        id: 'tr_spr_rarm',
        bone: 'rightArm',
        property: 'rotation',
        keyframes: [
          { id: 's13', time: 0, value: [48, 0, -6] },
          { id: 's14', time: 0.3, value: [-50, 0, -6] },
          { id: 's15', time: 0.6, value: [48, 0, -6] },
        ],
      },
    ],
  },
  {
    id: 'anim_jump',
    name: 'Jump',
    duration: 0.9,
    fps: 30,
    loop: false,
    source: 'preset',
    tracks: [
      {
        id: 'tr_jmp_larm',
        bone: 'leftArm',
        property: 'rotation',
        keyframes: [
          { id: 'j1', time: 0, value: [0, 0, 10] },
          { id: 'j2', time: 0.35, value: [-135, 0, 22] },
          { id: 'j3', time: 0.9, value: [0, 0, 8] },
        ],
      },
      {
        id: 'tr_jmp_rarm',
        bone: 'rightArm',
        property: 'rotation',
        keyframes: [
          { id: 'j4', time: 0, value: [0, 0, -10] },
          { id: 'j5', time: 0.35, value: [-135, 0, -22] },
          { id: 'j6', time: 0.9, value: [0, 0, -8] },
        ],
      },
      {
        id: 'tr_jmp_lleg',
        bone: 'leftLeg',
        property: 'rotation',
        keyframes: [
          { id: 'j7', time: 0, value: [0, 0, 0] },
          { id: 'j8', time: 0.35, value: [42, 0, 0] },
          { id: 'j9', time: 0.9, value: [0, 0, 0] },
        ],
      },
      {
        id: 'tr_jmp_rleg',
        bone: 'rightLeg',
        property: 'rotation',
        keyframes: [
          { id: 'j10', time: 0, value: [0, 0, 0] },
          { id: 'j11', time: 0.35, value: [-28, 0, 0] },
          { id: 'j12', time: 0.9, value: [0, 0, 0] },
        ],
      },
    ],
  },
  {
    id: 'anim_alert',
    name: 'Alert',
    duration: 1.2,
    fps: 30,
    loop: true,
    source: 'preset',
    tracks: [
      {
        id: 'tr_al_head',
        bone: 'head',
        property: 'rotation',
        keyframes: [
          { id: 'a1', time: 0, value: [0, -35, 0] },
          { id: 'a2', time: 0.6, value: [0, 35, 0] },
          { id: 'a3', time: 1.2, value: [0, -35, 0] },
        ],
      },
      {
        id: 'tr_al_rarm',
        bone: 'rightArm',
        property: 'rotation',
        keyframes: [
          { id: 'a4', time: 0, value: [-75, 0, -12] },
          { id: 'a5', time: 0.6, value: [-95, 0, -12] },
          { id: 'a6', time: 1.2, value: [-75, 0, -12] },
        ],
      },
    ],
  },
  {
    id: 'anim_spin',
    name: 'Spin_Attack',
    duration: 0.8,
    fps: 30,
    loop: false,
    source: 'preset',
    tracks: [
      {
        id: 'tr_sp_root',
        bone: 'root',
        property: 'rotation',
        keyframes: [
          { id: 'sp1', time: 0, value: [0, 0, 0] },
          { id: 'sp2', time: 0.8, value: [0, 360, 0] },
        ],
      },
      {
        id: 'tr_sp_rarm',
        bone: 'rightArm',
        property: 'rotation',
        keyframes: [
          { id: 'sp3', time: 0, value: [0, 0, -85] },
          { id: 'sp4', time: 0.8, value: [0, 0, -10] },
        ],
      },
    ],
  },
  {
    id: 'anim_cloud_drift',
    name: 'Cloud_Sky_Drift',
    duration: 4.0,
    fps: 30,
    loop: true,
    source: 'preset',
    tracks: [
      {
        id: 'tr_cld_pos',
        bone: 'root',
        property: 'position',
        keyframes: [
          { id: 'cd1', time: 0, value: [-2.4, 0, 0] },
          { id: 'cd2', time: 2.0, value: [2.4, 0.25, 0.3] },
          { id: 'cd3', time: 4.0, value: [-2.4, 0, 0] },
        ],
      },
    ],
  },
  {
    id: 'anim_asteroid_orbit',
    name: 'Asteroid_Flame_Orbit',
    duration: 3.0,
    fps: 30,
    loop: true,
    source: 'preset',
    tracks: [
      {
        id: 'tr_ast_pos',
        bone: 'root',
        property: 'position',
        keyframes: [
          { id: 'ao1', time: 0, value: [0, 0, 0] },
          { id: 'ao2', time: 1.5, value: [2.2, -1.2, 1.5] },
          { id: 'ao3', time: 3.0, value: [0, 0, 0] },
        ],
      },
      {
        id: 'tr_ast_rot',
        bone: 'root',
        property: 'rotation',
        keyframes: [
          { id: 'ar1', time: 0, value: [0, 0, 0] },
          { id: 'ar2', time: 3.0, value: [360, 360, 180] },
        ],
      },
    ],
  },
];

export function generateDefaultScriptForType(type: ObjectType, name: string): string {
  switch (type) {
    case 'joystick':
      return `on joystick move:\n  move direction = joystick.axis\n  move speed = speed\n;`;
    case 'button_run':
      return `on button press "${name}":\n  speed = 12p\n  move forward = 9p\n  play anim = "Sprint"\n;\n\non button release "${name}":\n  speed = 5p\n  play anim = "Idle"\n;`;
    case 'button_jump':
      return `on button press "${name}":\n  jump height = 4p\n  play anim = "Jump"\n  play audio = "Jump_SFX"\n;`;
    case 'button_scope':
      return `on button press "${name}":\n  camera zoom = 2.65x\n  play audio = "Scope_SFX"\n;\n\non button release "${name}":\n  camera zoom = 1x\n;`;
    case 'button_fire':
      return `on button press "${name}":\n  spawn = "Energy_Bolt"\n  play audio = "Scope_SFX"\n;\n\non button release "${name}":\n  play anim = "Idle"\n;`;
    case 'button_skill':
    case 'button_custom':
      return `on button press "${name}":\n  speed = 15p\n  jump height = 3.5p\n  play anim = "Spin_Attack"\n  spawn = "Energy_Bolt"\n;`;
    case 'button_record':
      return `on button press "${name}":\n  record screen = "toggle"\n;`;
    case 'button_live':
      return `on button press "${name}":\n  live stream = "youtube"\n;`;
    case 'camera_loop':
      return `on start:\n  camera = ${name}\n  camera follow = Hero_Character\n  camera distance = 8p\n;`;
    case 'character_3d':
    case 'character_2d':
    case 'capsule_3d':
    case 'capsule_2d':
      return `on start:\n  speed = 6p\n  move forward = 9p\n;\n\non joystick move:\n  move direction = joystick.axis\n  move speed = speed\n;\n\non button press "Run_Btn":\n  speed = 12p\n  move forward = 9p\n  play anim = "Sprint"\n;\n\non button release "Run_Btn":\n  speed = 5p\n  play anim = "Idle"\n;\n\non button press "Jump_Btn":\n  jump height = 4p\n  play anim = "Jump"\n  play audio = "Jump_SFX"\n;\n\non button press "Scope_Btn":\n  camera zoom = 2.65x\n  play audio = "Scope_SFX"\n;\n\non button release "Scope_Btn":\n  camera zoom = 1x\n;\n\non button press "Fire_Btn":\n  spawn = "Energy_Bolt"\n  play audio = "Scope_SFX"\n;\n\non button release "Fire_Btn":\n  play anim = "Idle"\n;\n\non button press "Skill_Btn":\n  speed = 15p\n  jump height = 3.5p\n  play anim = "Spin_Attack"\n  spawn = "Energy_Bolt"\n;`;
    case 'invisible_block_3d':
      return `on start:\n  # Invisible 3D Collision Wall / Boundary\n  collider = "solid"\n  visible_in_play = false\n;`;
    case 'cloud_3d':
    case 'cloud_2d':
      return `on start:\n  # Floating Sky Cloud (continuous drift + custom animation support)\n  drift speed = 1.4p\n  loop = forever\n;`;
    case 'fire_asteroid_3d':
      return `on start:\n  # Burning Fire / Lava Asteroid\n  # Plays custom attached animation if assigned, or falls from sky & blasts blocks on ground impact\n  fall speed = 8.5p\n  blast radius = 3.5p\n;`;
    case 'chain_curtain':
      return `on start:\n  Show on screen = "${name} Chain Curtain Ready"\n;\n\non click:\n  Show on screen = "Chain Curtain Toggled"\n;`;
    case 'enemy_3d':
    case 'enemy_2d':
      return `on start:\n  move forward = 9p\n  wait = 1s\n  turn right = 180d\n  loop = forever\n;\n\non hit "Hero_Character":\n  stop\n  play anim = "Alert"\n;`;
    case 'fps_counter':
      return `on start:\n  Show on screen = "FPS Monitor Active"\n;`;
    case 'logic_node':
      return `on start:\n  # Lightweight Logic Node\n  Score = 0\n  return;\n\nShow on screen:\n  Score = back\n;`;
    case 'app_button':
      return `On click :\n  Show on screen = "${name} Pressed"\n;`;
    case 'app_text':
      return `On start :\n  Show on screen = "${name}"\n;`;
    case 'app_image':
      return `On click :\n  photo = open\n  Show on screen = "${name} tapped"\n;`;
    case 'app_video_player':
      return `On start :\n  video player = "${name}"\n  video status = "ready"\n;\n\nOn click :\n  play video = "${name}"\n;`;
    case 'app_music_player':
      return `On start :\n  music player = "${name}"\n  play audio = "${name}"\n;\n\nOn click :\n  toggle music = "${name}"\n;`;
    case 'app_navbar':
      return `On start :\n  navbar = "${name}"\n  position = "top-flow"\n;\n\nOn click :\n  shift page = "Main"\n;`;
    case 'app_down_navbar':
      return `On start :\n  down navbar = "${name}"\n  position = "bottom"\n;\n\nOn click :\n  shift page = "Main"\n;`;
    case 'app_scrolling_page':
      return `On start :\n  scrolling page = "${name}"\n  scroll mode = "vertical"\n;`;
    case 'app_upload_audio':
      return `On click :\n  audio = open\n  Show on screen = "Open Multi-Audio Picker (audio = open)"\n;`;
    case 'app_upload_video':
      return `On click :\n  video = open\n  Show on screen = "Open Multi-Video Picker (video = open)"\n;`;
    case 'app_upload_photo':
      return `On click :\n  photo = open\n  Show on screen = "Open Multi-Photo Picker (photo = open)"\n;`;
    case 'app_notification_btn':
      return `On click :\n  Show on screen = "🔔 Notification: New update available!"\n;`;
    case 'app_exit_btn':
      return `On click :\n  Show on screen = "Exiting current screen..."\n;`;
    case 'app_fullscreen_btn':
      return `On click :\n  Show on screen = "Fullscreen / Zoom Target Expanded"\n;`;
    default:
      return `on start:\n  speed = 4p\n;`;
  }
}

export function createGameObjectFromAsset(
  type: ObjectType,
  name: string,
  indexOffset = 0,
  customImageUrl?: string,
  options?: { stagedOnly?: boolean }
): GameObject {
  const id = `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const isAppWidget =
    type === 'app_button' ||
    type === 'app_section' ||
    type === 'app_text' ||
    type === 'app_image' ||
    type === 'app_nav_menu' ||
    type === 'app_video_player' ||
    type === 'app_music_player' ||
    type === 'app_upload_audio' ||
    type === 'app_upload_video' ||
    type === 'app_upload_photo' ||
    type === 'app_notification_btn' ||
    type === 'app_exit_btn' ||
    type === 'app_fullscreen_btn' ||
    type === 'app_navbar' ||
    type === 'app_down_navbar' ||
    type === 'app_scrolling_page';
  const isHud =
    isAppWidget ||
    type === 'joystick' ||
    type === 'button_run' ||
    type === 'button_jump' ||
    type === 'button_scope' ||
    type === 'button_fire' ||
    type === 'button_skill' ||
    type === 'button_custom' ||
    type === 'button_record' ||
    type === 'button_live' ||
    type === 'hud_element' ||
    type === 'fps_counter';
  const stagedOnly = options?.stagedOnly ?? false;

  const defaultColor =
    type === 'character_3d' || type === 'car_3d'
      ? '#2563EB'
      : type === 'enemy_3d' ||
        type === 'button_fire' ||
        type === 'button_record' ||
        type === 'button_live' ||
        type === 'bike_3d' ||
        type === 'app_exit_btn'
      ? '#EF4444'
      : type === 'button_skill' ||
        type === 'sphere' ||
        type === 'capsule_3d' ||
        type === 'capsule_2d' ||
        type === 'invisible_block_3d' ||
        type === 'app_upload_video'
      ? '#06B6D4'
      : type === 'fire_asteroid_3d'
      ? '#F97316'
      : type === 'cloud_3d' || type === 'cloud_2d'
      ? '#F8FAFC'
      : type === 'button_scope' || type === 'app_upload_audio' || type === 'app_fullscreen_btn'
      ? '#8B5CF6'
      : type === 'button_run' || type === 'app_upload_photo'
      ? '#10B981'
      : type === 'button_jump' || type === 'app_notification_btn'
      ? '#F59E0B'
      : type === 'environment_3d'
      ? '#4F46E5'
      : type === 'box_3d' || type === 'box_2d'
      ? '#D97706'
      : type === 'road_3d' || type === 'road_2d'
      ? '#334155'
      : type === 'jump_pad_3d' || type === 'jump_pad_2d'
      ? '#F59E0B'
      : type === 'house_3d'
      ? '#EA580C'
      : type === 'tree_3d' || type === 'leaf_3d'
      ? '#16A34A'
      : type === 'grass_3d'
      ? '#22C55E'
      : '#CBD5E1';

  const defaultY =
    type === 'app_navbar'
      ? 16
      : type === 'app_down_navbar'
      ? 91
      : type === 'app_scrolling_page'
      ? 53
      : type === 'app_video_player'
      ? 36
      : type === 'app_music_player'
      ? 68
      : Math.max(30, 76 - (indexOffset % 4) * 14);

  const defaultSizePx =
    type === 'app_navbar' || type === 'app_down_navbar'
      ? 340
      : type === 'app_scrolling_page'
      ? 320
      : type === 'app_video_player'
      ? 280
      : type === 'app_music_player'
      ? 270
      : type === 'app_button' ||
        type === 'app_text' ||
        type === 'app_image' ||
        type === 'app_upload_audio' ||
        type === 'app_upload_video' ||
        type === 'app_upload_photo' ||
        type === 'app_notification_btn' ||
        type === 'app_exit_btn' ||
        type === 'app_fullscreen_btn'
      ? 180
      : type === 'joystick'
      ? 104
      : type === 'fps_counter'
      ? 110
      : type === 'button_fire'
      ? 68
      : 60;

  const hudDefaults = isHud
    ? {
        portrait: {
          placed: !stagedOnly,
          xPct:
            isAppWidget
              ? 50
              : type === 'joystick'
              ? 20
              : type === 'fps_counter' || type === 'button_record' || type === 'button_live'
              ? 18
              : type === 'button_fire'
              ? 74
              : type === 'button_skill'
              ? 74
              : 86,
          yPct:
            isAppWidget
              ? defaultY
              : type === 'joystick'
              ? 78
              : type === 'fps_counter'
              ? 12
              : type === 'button_record'
              ? 24
              : type === 'button_live'
              ? 36
              : type === 'button_fire'
              ? 74
              : type === 'button_skill'
              ? 58
              : Math.max(40, 78 - indexOffset * 13),
          sizePx: defaultSizePx,
          opacity: 0.98,
          rotation: 0,
        },
        landscape: {
          placed: !stagedOnly,
          xPct:
            isAppWidget
              ? 50
              : type === 'joystick'
              ? 14
              : type === 'fps_counter' || type === 'button_record' || type === 'button_live'
              ? 14
              : type === 'button_fire'
              ? 77
              : type === 'button_skill'
              ? 77
              : 88,
          yPct:
            isAppWidget
              ? defaultY
              : type === 'joystick'
              ? 74
              : type === 'fps_counter'
              ? 12
              : type === 'button_record'
              ? 24
              : type === 'button_live'
              ? 36
              : type === 'button_fire'
              ? 72
              : type === 'button_skill'
              ? 54
              : Math.max(30, 76 - indexOffset * 16),
          sizePx:
            isAppWidget
              ? defaultSizePx + 30
              : type === 'joystick'
              ? 112
              : type === 'fps_counter'
              ? 116
              : type === 'button_fire'
              ? 70
              : 62,
          opacity: 0.98,
          rotation: 0,
        },
        deadZone: 0.12,
        label:
          type === 'button_run'
            ? 'RUN'
            : type === 'button_jump'
            ? 'JUMP'
            : type === 'button_scope'
            ? 'SCOPE'
            : type === 'button_fire'
            ? 'FIRE'
            : type === 'button_skill'
            ? 'SKILL'
            : type === 'button_record'
            ? 'REC'
            : type === 'button_live'
            ? 'LIVE'
            : type === 'fps_counter'
            ? 'FPS'
            : type === 'button_custom'
            ? name.slice(0, 6).toUpperCase()
            : name,
        textureUrl: customImageUrl,
      }
    : undefined;

  return {
    id,
    name,
    type,
    position: {
      x:
        type === 'invisible_block_3d'
          ? indexOffset % 4 === 2
            ? -13.6
            : indexOffset % 4 === 3
            ? 13.6
            : 0
          : type === 'enemy_3d'
          ? 5
          : type === 'camera_loop'
          ? 0
          : type === 'cloud_2d'
          ? -120 + (indexOffset % 4) * 90
          : (indexOffset % 4) * 1.8 - 1.8,
      y:
        type === 'camera_loop' || type === 'camera_main' || type === 'camera_3d'
          ? 4
          : type === 'light_directional'
          ? 10
          : type === 'cloud_3d'
          ? 6.5
          : type === 'fire_asteroid_3d'
          ? 7.5
          : type === 'cloud_2d'
          ? 140
          : 0,
      z:
        type === 'invisible_block_3d'
          ? indexOffset % 4 === 0
            ? -13.6
            : indexOffset % 4 === 1
            ? 13.6
            : 0
          : type === 'camera_loop'
          ? 8
          : type === 'enemy_3d'
          ? -4
          : type === 'cloud_3d'
          ? -3
          : 0,
    },
    rotation: { x: 0, y: 0, z: 0 },
    scale:
      type === 'invisible_block_3d'
        ? indexOffset % 4 < 2
          ? { x: 13.8, y: 1.6, z: 0.35 }
          : { x: 0.35, y: 1.6, z: 13.8 }
        : { x: 1, y: 1, z: 1 },
    material: {
      color:
        type === 'app_button'
          ? '#2563EB'
          : type === 'app_navbar' || type === 'app_down_navbar'
          ? '#0F172A'
          : type === 'app_scrolling_page'
          ? '#111827'
          : type === 'app_video_player'
          ? '#090D16'
          : type === 'app_music_player'
          ? '#131B2E'
          : defaultColor,
      roughness: type === 'cloud_3d' ? 0.92 : 0.42,
      metalness: type === 'enemy_3d' || type === 'cube' ? 0.55 : type === 'cloud_3d' ? 0.02 : 0.25,
      opacity: type === 'invisible_block_3d' ? 0.35 : 1,
      emissive:
        type === 'sphere'
          ? '#0EA5E9'
          : type === 'fire_asteroid_3d'
          ? '#FF4500'
          : '#000000',
      emissiveIntensity:
        type === 'sphere'
          ? 0.45
          : type === 'fire_asteroid_3d'
          ? 1.35
          : 0,
      textureUrl: customImageUrl,
      smoothingAngle: 30,
      segments: 16,
      pivotMode: 'bottom',
    },
    fireScript: generateDefaultScriptForType(type, name),
    attachedTo: null,
    animationId:
      type === 'button_run'
        ? 'anim_sprint'
        : type === 'button_jump'
        ? 'anim_jump'
        : null,
    visible: true,
    zIndex:
      type === 'background_2d'
        ? 0
        : type === 'cloud_2d'
        ? 3
        : type === 'app_scrolling_page'
        ? 18
        : type === 'app_navbar' || type === 'app_down_navbar'
        ? 30
        : isHud
        ? 24
        : 5,
    spriteUrl:
      customImageUrl ||
      (type === 'character_2d' || type === 'sprite_2d'
        ? GENERATED_2D_ASSETS.heroSprite
        : type === 'enemy_2d'
        ? GENERATED_2D_ASSETS.guardSprite
        : type === 'background_2d'
        ? GENERATED_2D_ASSETS.arenaBackdrop
        : undefined),
    textContent:
      type === 'text_3d'
        ? 'FIRESCRIPT'
        : type === 'app_button'
        ? 'Tap Action'
        : type === 'app_text'
        ? 'Custom Heading'
        : type === 'app_video_player'
        ? 'HD Video Stream Player'
        : type === 'app_music_player'
        ? 'Dark Create Synth Track'
        : type === 'app_upload_audio'
        ? 'Upload Audio'
        : type === 'app_upload_video'
        ? 'Upload Video'
        : type === 'app_upload_photo'
        ? 'Upload Photo'
        : type === 'app_notification_btn'
        ? 'Notifications'
        : type === 'app_exit_btn'
        ? 'Exit Screen'
        : type === 'app_fullscreen_btn'
        ? 'Fullscreen Zoom'
        : type === 'app_navbar'
        ? 'App Navbar'
        : type === 'app_down_navbar'
        ? 'Bottom Navigation'
        : type === 'app_scrolling_page'
        ? 'Middle Scrolling Feed'
        : undefined,
    textColor: '#F8FAFC',
    mediaConfig:
      type === 'app_video_player'
        ? {
            mediaType: 'video',
            title: 'HD Video Stream Player',
            subtitle: 'Interactive HTML5 Video & Procedural Stream',
            sourceUrl: '',
            autoplay: false,
            loop: true,
            muted: false,
            volume: 0.85,
            heightPx: 165,
          }
        : type === 'app_music_player'
        ? {
            mediaType: 'music',
            title: 'Dark Create Synth Track',
            subtitle: 'Built-in Audio Synth / Custom MP3 Track',
            sourceUrl: '',
            autoplay: false,
            loop: true,
            muted: false,
            volume: 0.85,
            heightPx: 88,
          }
        : undefined,
    navItems:
      type === 'app_navbar'
        ? [
            { id: 'nav_1', label: 'Home', targetPageName: 'Main' },
            { id: 'nav_2', label: 'Explore', targetPageName: '' },
            { id: 'nav_3', label: 'Rewards', targetPageName: 'Leaderboard' },
          ]
        : type === 'app_down_navbar'
        ? [
            { id: 'dnav_1', label: 'Home', targetPageName: 'Main' },
            { id: 'dnav_2', label: 'Media', targetPageName: '' },
            { id: 'dnav_3', label: 'Quiz', targetPageName: '' },
            { id: 'dnav_4', label: 'Profile', targetPageName: '' },
          ]
        : undefined,
    scrollPageConfig:
      type === 'app_scrolling_page'
        ? {
            heightPx: 220,
            headerTitle: 'Middle Scrolling Page',
            showScrollbar: true,
            items: [
              {
                id: 'sp_item_1',
                kind: 'card',
                title: 'Featured Story Card',
                subtitle: 'Scroll up & down smoothly inside this container.',
                accentColor: '#3B82F6',
              },
              {
                id: 'sp_item_2',
                kind: 'button',
                title: 'Quick Action Button',
                subtitle: 'Tap to trigger action or shift page',
                accentColor: '#10B981',
              },
              {
                id: 'sp_item_3',
                kind: 'card',
                title: 'Community Highlights',
                subtitle: 'Add more cards, buttons, photos, or players inside!',
                accentColor: '#F59E0B',
              },
            ],
          }
        : undefined,
    cameraConfig:
      type === 'camera_main' || type === 'camera_3d' || type === 'camera_loop'
        ? {
            fov: 55,
            distance: 8,
            height: 3.6,
            zoom: 1,
            followTargetId: null,
            smoothness: 6,
          }
        : undefined,
    lightConfig:
      type === 'light_directional' ||
      type === 'light_point' ||
      type === 'light_spot' ||
      type === 'light_ambient' ||
      type === 'light_hemi'
        ? {
            color: '#FFF4E6',
            intensity: type === 'light_ambient' ? 0.8 : 2.6,
            castShadow: type !== 'light_ambient' && type !== 'light_hemi',
            distance: type === 'light_point' || type === 'light_spot' ? 24 : undefined,
            angle: type === 'light_spot' ? 38 : undefined,
          }
        : undefined,
    smokeConfig:
      type === 'smoke_box'
        ? {
            density: 1.2,
            color: '#CBD5E1',
            speed: 1.0,
          }
        : undefined,
    natureConfig:
      type === 'tree_3d' || type === 'grass_3d' || type === 'leaf_3d'
        ? {
            density: type === 'grass_3d' ? 36 : type === 'leaf_3d' ? 16 : 1,
            windSway: true,
            windSpeed: 1.1,
            tintColor: type === 'tree_3d' ? '#16A34A' : type === 'leaf_3d' ? '#10B981' : '#22C55E',
            leavesColor: type === 'tree_3d' ? '#16A34A' : '#10B981',
            trunkColor: '#5C3A21',
            rootsColor: '#3E2714',
            variant: 'broadleaf',
            customModelCategory: 'tree_plant',
          }
        : undefined,
    mirrorConfig:
      type === 'mirror_3d'
        ? {
            reflectivity: 0.9,
            tint: '#CBD5E1',
          }
        : undefined,
    hudLayout: hudDefaults,
    streamingConfig:
      type === 'button_live'
        ? { apiMode: 'none', platform: 'youtube' }
        : undefined,
    collider:
      type === 'capsule_3d'
        ? { shape: 'capsule', isTrigger: false, width: 1.0, height: 2.0, depth: 1.0 }
        : type === 'capsule_2d'
        ? { shape: 'capsule', isTrigger: false, width: 58, height: 108, depth: 1 }
        : type === 'invisible_block_3d'
        ? { shape: 'box', isTrigger: false, width: 1.6, height: 1.6, depth: 1.6 }
        : type === 'fire_asteroid_3d'
        ? { shape: 'sphere', isTrigger: false, width: 1.6, height: 1.6, depth: 1.6 }
        : undefined,
    physicsSolidity: type === 'chain_curtain' ? 'soft' : 'hard',
    useGravity:
      type === 'character_3d' ||
      type === 'enemy_3d' ||
      type === 'capsule_3d' ||
      type === 'capsule_2d'
        ? true
        : undefined,
    chainCurtainConfig:
      type === 'chain_curtain'
        ? {
            chainLinks: 10,
            curtainColor: '#7C3AED',
            chainColor: '#94A3B8',
            foldCount: 7,
            stiffness: 0.78,
            gravity: 9.8,
            windSway: 1.25,
            openGatherRatio: 0.15,
            isDropping: false,
            motionPreset: 'sway',
            animationSpeed: 1.2,
            damping: 0.92,
            linkLength: 0.24,
            curtainHeight: 2.6,
          }
        : undefined,
    stagedOnly,
    showRigging: false,
  };
}
