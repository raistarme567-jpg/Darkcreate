import type {
  CameraPresetId,
  SceneLightingSettings,
  SeasonPresetId,
  SkyPresetId,
  WeatherPresetId,
} from '../types/scene';

export interface SkyPresetDefinition {
  id: SkyPresetId;
  label: string;
  description: string;
  skyColor: string;
  zenithColor: string;
  horizonColor: string;
  nadirColor: string;
  fogColor: string;
  fogDensity: number;
  sunIntensity: number;
  sunColor: string;
  ambientIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  rimColor: string;
  rimIntensity: number;
  exposure: number;
  showStars: boolean;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  cloudColor: string;
  cloudOpacity: number;
  groundTint: string;
  groundRoughness: number;
}

export const SKY_PRESETS: SkyPresetDefinition[] = [
  {
    id: 'day',
    label: 'Day',
    description: 'Atmospheric azure dome, warm sunlight & crisp horizon scatter',
    skyColor: '#4A8FE7',
    zenithColor: '#1E5BB8',
    horizonColor: '#B8DEFF',
    nadirColor: '#1B2D45',
    fogColor: '#90C4F9',
    fogDensity: 0.0075,
    sunIntensity: 2.6,
    sunColor: '#FFF8E7',
    ambientIntensity: 0.95,
    hemiSkyColor: '#9BD0FF',
    hemiGroundColor: '#2B3A2C',
    rimColor: '#BAE6FD',
    rimIntensity: 0.55,
    exposure: 1.18,
    showStars: false,
    sunElevationDeg: 46,
    sunAzimuthDeg: 32,
    cloudColor: '#FFFFFF',
    cloudOpacity: 0.45,
    groundTint: '#1E2A28',
    groundRoughness: 0.86,
  },
  {
    id: 'night',
    label: 'Night',
    description: 'Deep starlit indigo vault with crisp silver-blue moonlight',
    skyColor: '#070B14',
    zenithColor: '#02040B',
    horizonColor: '#12213C',
    nadirColor: '#05070E',
    fogColor: '#0B1324',
    fogDensity: 0.02,
    sunIntensity: 0.95,
    sunColor: '#93C5FD',
    ambientIntensity: 0.48,
    hemiSkyColor: '#3B5998',
    hemiGroundColor: '#0A0E17',
    rimColor: '#60A5FA',
    rimIntensity: 0.72,
    exposure: 0.96,
    showStars: true,
    sunElevationDeg: 38,
    sunAzimuthDeg: -36,
    cloudColor: '#1E293B',
    cloudOpacity: 0.28,
    groundTint: '#0D1320',
    groundRoughness: 0.82,
  },
  {
    id: 'evening',
    label: 'Evening',
    description: 'Golden-hour amber sunset fading into violet twilight zenith',
    skyColor: '#2E1B3E',
    zenithColor: '#1B143D',
    horizonColor: '#FB923C',
    nadirColor: '#1E1124',
    fogColor: '#6B334E',
    fogDensity: 0.013,
    sunIntensity: 2.0,
    sunColor: '#FDBA74',
    ambientIntensity: 0.72,
    hemiSkyColor: '#F472B6',
    hemiGroundColor: '#241822',
    rimColor: '#F97316',
    rimIntensity: 0.85,
    exposure: 1.08,
    showStars: false,
    sunElevationDeg: 14,
    sunAzimuthDeg: 28,
    cloudColor: '#FDBA74',
    cloudOpacity: 0.52,
    groundTint: '#1D1824',
    groundRoughness: 0.8,
  },
  {
    id: 'rainy',
    label: 'Rainy Sky',
    description: 'Storm-laden slate clouds with wet specular ground reflections',
    skyColor: '#26303D',
    zenithColor: '#18212C',
    horizonColor: '#4E5D6F',
    nadirColor: '#141B24',
    fogColor: '#2F3B4A',
    fogDensity: 0.026,
    sunIntensity: 1.15,
    sunColor: '#CBD5E1',
    ambientIntensity: 0.65,
    hemiSkyColor: '#64748B',
    hemiGroundColor: '#161E29',
    rimColor: '#7DD3FC',
    rimIntensity: 0.62,
    exposure: 0.96,
    showStars: false,
    sunElevationDeg: 28,
    sunAzimuthDeg: 18,
    cloudColor: '#64748B',
    cloudOpacity: 0.82,
    groundTint: '#151D26',
    groundRoughness: 0.42,
  },
  {
    id: 'studio_slate',
    label: 'Studio Slate',
    description: 'Balanced 3-point studio lighting with subtle horizon depth',
    skyColor: '#111622',
    zenithColor: '#0A0E17',
    horizonColor: '#232F47',
    nadirColor: '#0A0D14',
    fogColor: '#151C2B',
    fogDensity: 0.015,
    sunIntensity: 2.15,
    sunColor: '#FFF2DC',
    ambientIntensity: 0.78,
    hemiSkyColor: '#93C5FD',
    hemiGroundColor: '#1E293B',
    rimColor: '#6366F1',
    rimIntensity: 0.68,
    exposure: 1.1,
    showStars: false,
    sunElevationDeg: 42,
    sunAzimuthDeg: 38,
    cloudColor: '#475569',
    cloudOpacity: 0.22,
    groundTint: '#141A26',
    groundRoughness: 0.84,
  },
];

export interface WeatherPresetDefinition {
  id: WeatherPresetId;
  label: string;
  description: string;
  particleColor: string;
  secondaryColor: string;
  particleSize: number;
  fallSpeed: number;
  windDrift: number;
  fogBoost: number;
  cloudBoost: number;
  groundRoughnessShift: number;
}

export const WEATHER_PRESETS: WeatherPresetDefinition[] = [
  {
    id: 'rain',
    label: 'Rain',
    description: 'Slanted rainfall streaks, wet ground sheen & mist ambience',
    particleColor: '#A5D8FF',
    secondaryColor: '#E0F2FE',
    particleSize: 0.28,
    fallSpeed: 19,
    windDrift: 2.2,
    fogBoost: 0.014,
    cloudBoost: 0.35,
    groundRoughnessShift: -0.44,
  },
  {
    id: 'spring',
    label: 'Spring Breeze',
    description: 'Soft floating cherry blossoms with mild sunlit breeze',
    particleColor: '#F9A8D4',
    secondaryColor: '#FDE68A',
    particleSize: 0.24,
    fallSpeed: 1.7,
    windDrift: 2.0,
    fogBoost: 0.002,
    cloudBoost: 0.05,
    groundRoughnessShift: 0,
  },
  {
    id: 'autumn',
    label: 'Autumn',
    description: 'Spiraling amber & crimson leaves in a crisp breeze',
    particleColor: '#F59E0B',
    secondaryColor: '#EA580C',
    particleSize: 0.28,
    fallSpeed: 2.6,
    windDrift: 2.8,
    fogBoost: 0.004,
    cloudBoost: 0.1,
    groundRoughnessShift: 0.04,
  },
  {
    id: 'winter',
    label: 'Winter (Cold / Snow Day)',
    description: 'Soft snowflakes & drifting winter clouds in a cool frosty sky',
    particleColor: '#F8FAFC',
    secondaryColor: '#DBEAFE',
    particleSize: 0.26,
    fallSpeed: 2.3,
    windDrift: 1.5,
    fogBoost: 0.008,
    cloudBoost: 0.32,
    groundRoughnessShift: -0.1,
  },
  {
    id: 'summer',
    label: 'Summer (Warm Day)',
    description: 'Natural blue daylight sky with soft warm yellow sun glow & gentle clouds',
    particleColor: '#FEF08A',
    secondaryColor: '#FEF9C3',
    particleSize: 0.16,
    fallSpeed: 0.45,
    windDrift: 0.9,
    fogBoost: 0,
    cloudBoost: 0.12,
    groundRoughnessShift: 0.04,
  },
  {
    id: 'none',
    label: 'Clear (None)',
    description: 'Clear calm atmosphere with weather particles off',
    particleColor: '#FFFFFF',
    secondaryColor: '#FFFFFF',
    particleSize: 0.12,
    fallSpeed: 0,
    windDrift: 0,
    fogBoost: 0,
    cloudBoost: 0,
    groundRoughnessShift: 0,
  },
];

export interface SeasonPresetDefinition {
  id: SeasonPresetId;
  label: string;
  description: string;
  sunTint: string;
  horizonTint: string;
  fogTint: string;
  groundTint: string;
  foliageTint: string;
  windMultiplier: number;
  exposureAdjust: number;
  defaultWeather: WeatherPresetId;
}

export const SEASON_PRESETS: SeasonPresetDefinition[] = [
  {
    id: 'none',
    label: 'Neutral',
    description: 'Use base sky & weather preset colors without seasonal shift',
    sunTint: '#FFFFFF',
    horizonTint: '#FFFFFF',
    fogTint: '#FFFFFF',
    groundTint: '#141A26',
    foliageTint: '#16A34A',
    windMultiplier: 1.0,
    exposureAdjust: 0,
    defaultWeather: 'none',
  },
  {
    id: 'spring',
    label: 'Spring',
    description: 'Lush emerald terrain, fresh blossom breeze & mild warm sky',
    sunTint: '#FFFBEB',
    horizonTint: '#FCE7F3',
    fogTint: '#BAE6FD',
    groundTint: '#1B3429',
    foliageTint: '#22C55E',
    windMultiplier: 1.1,
    exposureAdjust: 0.06,
    defaultWeather: 'spring',
  },
  {
    id: 'summer',
    label: 'Summer',
    description: 'Natural warm daylight sky, soft yellow sun glow & lush green foliage',
    sunTint: '#FEF08A',
    horizonTint: '#BAE6FD',
    fogTint: '#BAE6FD',
    groundTint: '#1F3324',
    foliageTint: '#16A34A',
    windMultiplier: 0.95,
    exposureAdjust: 0.06,
    defaultWeather: 'summer',
  },
  {
    id: 'autumn',
    label: 'Autumn',
    description: 'Warm amber light, russet ground hues & brisk falling leaves',
    sunTint: '#FDBA74',
    horizonTint: '#FDBA74',
    fogTint: '#A8826C',
    groundTint: '#2E231A',
    foliageTint: '#D97706',
    windMultiplier: 1.35,
    exposureAdjust: 0.02,
    defaultWeather: 'autumn',
  },
  {
    id: 'winter',
    label: 'Winter',
    description: 'Crisp pale frost light, snowy terrain glaze & cool mist',
    sunTint: '#E0F2FE',
    horizonTint: '#E2E8F0',
    fogTint: '#94A3B8',
    groundTint: '#2C3A4C',
    foliageTint: '#94A3B8',
    windMultiplier: 1.25,
    exposureAdjust: 0.04,
    defaultWeather: 'winter',
  },
];

export interface CameraPresetDefinition {
  id: CameraPresetId;
  label: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const CAMERA_PRESETS: CameraPresetDefinition[] = [
  {
    id: 'perspective',
    label: '3/4 Orbit',
    description: 'Balanced studio perspective',
    position: [8.5, 6.2, 11.5],
    target: [0, 1.1, 0],
    fov: 50,
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    description: 'Low wide-angle hero framing',
    position: [5.8, 2.5, 8.8],
    target: [0, 1.4, 0],
    fov: 42,
  },
  {
    id: 'top_down',
    label: 'Aerial Top',
    description: 'High overhead tactical angle',
    position: [0.01, 18.5, 4.5],
    target: [0, 0.5, 0],
    fov: 48,
  },
  {
    id: 'side_profile',
    label: 'Side View',
    description: 'Clean lateral platformer camera',
    position: [14.5, 3.2, 0.01],
    target: [0, 1.2, 0],
    fov: 45,
  },
  {
    id: 'front',
    label: 'Front Hero',
    description: 'Straight-on character close view',
    position: [0, 2.4, 7.2],
    target: [0, 1.2, 0],
    fov: 46,
  },
];

export interface ResolvedAtmosphere {
  sky: SkyPresetDefinition;
  weather: WeatherPresetDefinition;
  season: SeasonPresetDefinition;
  zenithColor: string;
  horizonColor: string;
  nadirColor: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  ambientIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  rimColor: string;
  rimIntensity: number;
  exposure: number;
  cloudColor: string;
  cloudOpacity: number;
  groundTint: string;
  groundRoughness: number;
  showStars: boolean;
  isNight: boolean;
  isEvening: boolean;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  windStrength: number;
}

function mixHexColors(hexA: string, hexB: string, t: number): string {
  const clampT = Math.max(0, Math.min(1, t));
  const parse = (h: string): [number, number, number] => {
    const clean = h.replace('#', '');
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16) || 0,
        parseInt(clean[1] + clean[1], 16) || 0,
        parseInt(clean[2] + clean[2], 16) || 0,
      ];
    }
    const num = parseInt(clean.slice(0, 6), 16);
    if (Number.isNaN(num)) return [20, 26, 38];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const r = Math.round(r1 + (r2 - r1) * clampT);
  const g = Math.round(g1 + (g2 - g1) * clampT);
  const b = Math.round(b1 + (b2 - b1) * clampT);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function resolveSkyPreset(nameOrId: string): SkyPresetDefinition | null {
  const clean = nameOrId.trim().toLowerCase();
  const aliasMap: Record<string, SkyPresetId> = {
    day: 'day',
    daylight: 'day',
    night: 'night',
    cyber_night: 'night',
    midnight: 'night',
    evening: 'evening',
    sunset: 'evening',
    dusk_horizon: 'evening',
    dusk: 'evening',
    rainy: 'rainy',
    storm: 'rainy',
    overcast: 'rainy',
    studio: 'studio_slate',
    studio_slate: 'studio_slate',
  };
  const mappedId = aliasMap[clean];
  if (!mappedId) return null;
  return SKY_PRESETS.find((p) => p.id === mappedId) ?? null;
}

export function resolveWeatherPreset(nameOrId: string): WeatherPresetDefinition | null {
  const clean = nameOrId.trim().toLowerCase();
  const aliasMap: Record<string, WeatherPresetId> = {
    rain: 'rain',
    rainy: 'rain',
    spring: 'spring',
    blossom: 'spring',
    autumn: 'autumn',
    fall: 'autumn',
    leaves: 'autumn',
    winter: 'winter',
    snow: 'winter',
    summer: 'summer',
    sunny: 'summer',
    none: 'none',
    clear: 'none',
    off: 'none',
  };
  const mapped = aliasMap[clean];
  if (!mapped) return null;
  return WEATHER_PRESETS.find((w) => w.id === mapped) ?? null;
}

export function resolveSeasonPreset(nameOrId?: string): SeasonPresetDefinition {
  const clean = (nameOrId || 'none').trim().toLowerCase() as SeasonPresetId;
  return SEASON_PRESETS.find((s) => s.id === clean) ?? SEASON_PRESETS[0];
}

export function resolveEffectiveAtmosphere(
  lighting: SceneLightingSettings
): ResolvedAtmosphere {
  const sky = resolveSkyPreset(lighting.skyPreset || 'studio_slate') ?? SKY_PRESETS[4];
  const weatherId: WeatherPresetId =
    lighting.weatherEnabled && lighting.weatherPreset ? lighting.weatherPreset : 'none';
  const weather = resolveWeatherPreset(weatherId) ?? WEATHER_PRESETS[WEATHER_PRESETS.length - 1];
  const season = resolveSeasonPreset(lighting.seasonPreset);

  const hasSeason = season.id !== 'none';
  const isWarmDay =
    (weather.id === 'summer' || season.id === 'summer') &&
    sky.id !== 'night' &&
    sky.id !== 'evening';
  const isColdSnowDay =
    (weather.id === 'winter' || season.id === 'winter') &&
    sky.id !== 'night';

  let zenithColor = sky.zenithColor;
  let horizonColor = hasSeason
    ? mixHexColors(sky.horizonColor, season.horizonTint, 0.22)
    : sky.horizonColor;
  let fogColor = hasSeason
    ? mixHexColors(lighting.fogColor || sky.fogColor, season.fogTint, 0.2)
    : lighting.fogColor || sky.fogColor;
  let sunColor = hasSeason
    ? mixHexColors(lighting.sunColor || sky.sunColor, season.sunTint, 0.25)
    : lighting.sunColor || sky.sunColor;

  if (isWarmDay) {
    // Natural warm daylight sky (azure zenith + soft warm horizon + gentle yellow sun glow, never harsh dark-orange)
    zenithColor = '#1E5BB8';
    horizonColor = mixHexColors('#B8DEFF', '#FEF9C3', 0.22);
    fogColor = '#A5D8FF';
    sunColor = '#FEF08A';
  } else if (isColdSnowDay) {
    // Crisp cool winter snow-day sky with pale icy horizon
    zenithColor = '#2B547E';
    horizonColor = '#DBEAFE';
    fogColor = '#CBD5E1';
    sunColor = '#E0F2FE';
  }

  let groundTint = sky.groundTint;
  if (hasSeason) {
    groundTint = mixHexColors(groundTint, season.groundTint, 0.65);
  }
  if (isWarmDay) {
    groundTint = '#1E3226';
  } else if (weather.id === 'winter' || isColdSnowDay) {
    groundTint = mixHexColors(groundTint, '#64748B', 0.48);
  } else if (weather.id === 'rain') {
    groundTint = mixHexColors(groundTint, '#0F172A', 0.35);
  }

  const baseRoughness = sky.groundRoughness + weather.groundRoughnessShift;
  const groundRoughness = Math.max(0.24, Math.min(0.96, baseRoughness));

  const userCloud = lighting.cloudDensity;
  const baseCloudOpacity = isWarmDay
    ? Math.max(0.45, userCloud ?? sky.cloudOpacity)
    : isColdSnowDay
    ? Math.max(0.62, userCloud ?? sky.cloudOpacity)
    : userCloud ?? sky.cloudOpacity;
  const cloudOpacity = Math.max(
    0,
    Math.min(0.95, baseCloudOpacity + weather.cloudBoost)
  );
  const cloudColor =
    weather.id === 'rain'
      ? mixHexColors(sky.cloudColor, '#475569', 0.6)
      : isWarmDay
      ? '#FFFFFF'
      : isColdSnowDay
      ? '#F1F5F9'
      : sky.cloudColor;

  const isNight = sky.id === 'night';
  const isEvening = sky.id === 'evening';
  const fogDensity = Math.max(
    0.002,
    Math.min(0.06, isWarmDay ? 0.006 : lighting.fogDensity ?? sky.fogDensity)
  );

  return {
    sky,
    weather,
    season,
    zenithColor,
    horizonColor,
    nadirColor: sky.nadirColor,
    fogColor,
    fogDensity,
    sunColor,
    sunIntensity: lighting.sunIntensity ?? sky.sunIntensity,
    ambientIntensity: lighting.ambientIntensity ?? sky.ambientIntensity,
    hemiSkyColor: sky.hemiSkyColor,
    hemiGroundColor: hasSeason
      ? mixHexColors(sky.hemiGroundColor, season.groundTint, 0.5)
      : sky.hemiGroundColor,
    rimColor: sky.rimColor,
    rimIntensity: sky.rimIntensity,
    exposure: Math.max(0.5, Math.min(2.0, (lighting.exposure ?? sky.exposure) + season.exposureAdjust)),
    cloudColor,
    cloudOpacity,
    groundTint,
    groundRoughness,
    showStars: sky.showStars,
    isNight,
    isEvening,
    sunElevationDeg: sky.sunElevationDeg,
    sunAzimuthDeg: sky.sunAzimuthDeg,
    windStrength: (lighting.windStrength ?? 1.0) * season.windMultiplier,
  };
}

export function buildLightingPatchForSky(
  preset: SkyPresetDefinition
): Partial<SceneLightingSettings> {
  return {
    skyPreset: preset.id,
    skyEnabled: true,
    skyCustomImageUrl: undefined,
    skyColor: preset.skyColor,
    fogColor: preset.fogColor,
    fogDensity: preset.fogDensity,
    sunIntensity: preset.sunIntensity,
    sunColor: preset.sunColor,
    ambientIntensity: preset.ambientIntensity,
    exposure: preset.exposure,
    cloudDensity: preset.cloudOpacity,
  };
}

export function buildLightingPatchForSeason(
  season: SeasonPresetDefinition,
  currentLighting: SceneLightingSettings
): Partial<SceneLightingSettings> {
  const weather = resolveWeatherPreset(season.defaultWeather) ?? WEATHER_PRESETS[WEATHER_PRESETS.length - 1];
  const baseFog = currentLighting.fogDensity || 0.012;
  const shouldActivateDaySky =
    season.id !== 'none' &&
    (!currentLighting.skyPreset || currentLighting.skyPreset === 'studio_slate');
  return {
    ...(shouldActivateDaySky ? { skyPreset: 'day' as const, skyEnabled: true } : {}),
    seasonPreset: season.id,
    weatherPreset: weather.id,
    weatherEnabled: weather.id !== 'none',
    fogDensity:
      season.id === 'summer'
        ? 0.006
        : weather.id === 'none'
        ? 0.012
        : Math.max(0.009, baseFog * 0.6 + weather.fogBoost),
    windStrength: season.windMultiplier,
  };
}

export interface StudioLightingPresetDefinition {
  id: string;
  label: string;
  description: string;
  skyPreset: SkyPresetId;
  sunIntensity: number;
  sunColor: string;
  ambientIntensity: number;
  exposure: number;
  fogDensity: number;
  cloudDensity: number;
}

export const STUDIO_LIGHTING_PRESETS: StudioLightingPresetDefinition[] = [
  {
    id: 'studio_3point_pro',
    label: 'Studio 3-Point Pro',
    description: 'Crisp key light, balanced cool fill & clean soft contact shadows',
    skyPreset: 'studio_slate',
    sunIntensity: 2.35,
    sunColor: '#FFF4E0',
    ambientIntensity: 0.88,
    exposure: 1.15,
    fogDensity: 0.011,
    cloudDensity: 0.2,
  },
  {
    id: 'crisp_daylight_hd',
    label: 'Crisp Daylight HD',
    description: 'Vibrant outdoor sunlight for 3D grass, trees, vehicles & characters',
    skyPreset: 'day',
    sunIntensity: 2.75,
    sunColor: '#FFF8E7',
    ambientIntensity: 0.98,
    exposure: 1.22,
    fogDensity: 0.006,
    cloudDensity: 0.35,
  },
  {
    id: 'golden_sunset_cinematic',
    label: 'Golden Sunset Rim',
    description: 'Warm golden-hour directional sun with rich twilight rim contrast',
    skyPreset: 'evening',
    sunIntensity: 2.2,
    sunColor: '#FDBA74',
    ambientIntensity: 0.76,
    exposure: 1.12,
    fogDensity: 0.012,
    cloudDensity: 0.45,
  },
  {
    id: 'showroom_clean',
    label: 'Showroom Clean',
    description: 'High-clarity neutral lighting for inspecting 3D models & textures',
    skyPreset: 'studio_slate',
    sunIntensity: 2.5,
    sunColor: '#FFFFFF',
    ambientIntensity: 1.05,
    exposure: 1.24,
    fogDensity: 0.005,
    cloudDensity: 0.12,
  },
  {
    id: 'moonlit_cyber',
    label: 'Moonlit Cyber Night',
    description: 'Deep indigo night atmosphere with crisp silver-blue rim highlights',
    skyPreset: 'night',
    sunIntensity: 1.15,
    sunColor: '#93C5FD',
    ambientIntensity: 0.56,
    exposure: 1.02,
    fogDensity: 0.016,
    cloudDensity: 0.24,
  },
];

