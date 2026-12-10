export interface SampleProfileShowcaseItem {
  id: string;
  title: string;
  mode: '2d' | '3d' | 'app';
  genre: string;
  likes: number;
  downloads: number;
  summary: string;
}

export interface SampleCreatorProfile {
  id: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  bannerGradient: string;
  bio: string;
  specialty: string;
  location: string;
  baseFollowersCount: number;
  followersCount: number;
  totalLikesCount: number;
  totalBuildsCount: number;
  isFollowed: boolean;
  verifiedBadge: boolean;
  showcaseItems: SampleProfileShowcaseItem[];
}

const SAMPLE_FOLLOW_STORAGE_KEY = 'dc_sample_profiles_follow_v1';

export const SAMPLE_CREATOR_PROFILES: Omit<
  SampleCreatorProfile,
  'followersCount' | 'isFollowed'
>[] = [
  {
    id: 'sample_prof_novaforge',
    displayName: 'NovaForge 3D Studio',
    handle: '@novaforge3d',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=NovaForge3D',
    bannerGradient: 'from-indigo-600/35 via-blue-600/20 to-slate-900',
    bio: 'Building open-world 3D battle royale kits, dynamic PBR shaders, and smooth third-person character controllers on Dark Create.',
    specialty: '3D Action & PBR Environments',
    location: 'Bengaluru, IN',
    baseFollowersCount: 4820,
    totalLikesCount: 19400,
    totalBuildsCount: 14,
    verifiedBadge: true,
    showcaseItems: [
      {
        id: 'sc_nova_1',
        title: 'Apex Island 3D Survival Arena',
        mode: '3d',
        genre: 'Battle Royale 3D',
        likes: 8420,
        downloads: 14200,
        summary: 'Full 3D terrain with soft directional shadows, multi-blade wind grass, and squad spawn points.',
      },
      {
        id: 'sc_nova_2',
        title: 'Cyber Drift Overdrive 3D',
        mode: '3d',
        genre: 'Racing 3D',
        likes: 6150,
        downloads: 9800,
        summary: 'Arcade suspension physics, neon highway reflection lighting, and mobile tilt steering.',
      },
    ],
  },
  {
    id: 'sample_prof_aetherrealm',
    displayName: 'AetherRealm Interactive',
    handle: '@aetherrealm',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=AetherRealm',
    bannerGradient: 'from-emerald-600/35 via-teal-600/20 to-slate-900',
    bio: 'Crafting stylized 2D roguelike adventures, boss combat state machines, and FireScript combat templates.',
    specialty: '2D Roguelike & Pixel Combat',
    location: 'Mumbai, IN',
    baseFollowersCount: 3190,
    totalLikesCount: 12850,
    totalBuildsCount: 11,
    verifiedBadge: true,
    showcaseItems: [
      {
        id: 'sc_aether_1',
        title: 'Shadow Blade Chronicles 2D',
        mode: '2d',
        genre: 'Action Platformer',
        likes: 7310,
        downloads: 11400,
        summary: 'Fast-paced 2D dash-and-parry combat with parallax dungeon layers and custom joystick HUD.',
      },
      {
        id: 'sc_aether_2',
        title: 'Dungeon Relic Hunter',
        mode: '2d',
        genre: 'Roguelike RPG',
        likes: 5540,
        downloads: 8100,
        summary: 'Procedural tilemap rooms, loot chest drops, and automated enemy patrol AI.',
      },
    ],
  },
  {
    id: 'sample_prof_zenithapps',
    displayName: 'ZenithUI App Labs',
    handle: '@zenithuilabs',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=ZenithUILabs',
    bannerGradient: 'from-amber-500/35 via-orange-600/20 to-slate-900',
    bio: 'Creator of super-fast utility apps, tournament companion dashboards, and creator monetization tools.',
    specialty: 'Full-Stack Mobile Apps & UI',
    location: 'Delhi, IN',
    baseFollowersCount: 2740,
    totalLikesCount: 9630,
    totalBuildsCount: 9,
    verifiedBadge: true,
    showcaseItems: [
      {
        id: 'sc_zenith_1',
        title: 'Esports Scrim & Bracket Manager',
        mode: 'app',
        genre: 'Esports Utility App',
        likes: 5890,
        downloads: 10300,
        summary: 'Live tournament point tables, squad check-ins, and instant leaderboard cards.',
      },
      {
        id: 'sc_zenith_2',
        title: 'Creator Expense & Ad Revenue Tracker',
        mode: 'app',
        genre: 'Finance & Productivity',
        likes: 3740,
        downloads: 6450,
        summary: 'Clean dark-mode mobile app layout with interactive charts and exportable reports.',
      },
    ],
  },
  {
    id: 'sample_prof_voxelknight',
    displayName: 'VoxelKnight Studios',
    handle: '@voxelknight',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=VoxelKnight',
    bannerGradient: 'from-purple-600/35 via-fuchsia-600/20 to-slate-900',
    bio: 'Low-poly 3D worlds, modular castle defense kits, and custom C# / FireScript gameplay mechanics.',
    specialty: '3D Sandbox & Tower Defense',
    location: 'Hyderabad, IN',
    baseFollowersCount: 2150,
    totalLikesCount: 8120,
    totalBuildsCount: 8,
    verifiedBadge: false,
    showcaseItems: [
      {
        id: 'sc_voxel_1',
        title: 'Fortress Siege 3D Defense',
        mode: '3d',
        genre: '3D Strategy Defense',
        likes: 4920,
        downloads: 7850,
        summary: 'Wave-based 3D catapult and archer tower defense with realistic sunset lighting.',
      },
    ],
  },
  {
    id: 'sample_prof_cyberpulse',
    displayName: 'CyberPulse Interactive',
    handle: '@cyberpulse_dev',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=CyberPulseDev',
    bannerGradient: 'from-cyan-500/35 via-sky-600/20 to-slate-900',
    bio: 'Sci-fi 3D corridors, neon shooter templates, and cross-platform Android APK + WebGL builds.',
    specialty: '3D Sci-Fi Shooters',
    location: 'Pune, IN',
    baseFollowersCount: 3640,
    totalLikesCount: 15100,
    totalBuildsCount: 12,
    verifiedBadge: true,
    showcaseItems: [
      {
        id: 'sc_cyber_1',
        title: 'Starlight Station Zero 3D',
        mode: '3d',
        genre: 'Sci-Fi FPS / TPS',
        likes: 9120,
        downloads: 16400,
        summary: 'Atmospheric sci-fi lighting, zero-gravity jump pads, and touch-aim HUD controls.',
      },
    ],
  },
  {
    id: 'sample_prof_pixelcraft',
    displayName: 'PixelCraft Arcade',
    handle: '@pixelcraft_in',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=PixelCraftArcade',
    bannerGradient: 'from-rose-500/35 via-pink-600/20 to-slate-900',
    bio: 'Retro 2D endless runners, physics puzzle levels, and lightweight 60FPS Android arcade packages.',
    specialty: '2D Hyper-Casual & Arcade',
    location: 'Jaipur, IN',
    baseFollowersCount: 1890,
    totalLikesCount: 6480,
    totalBuildsCount: 7,
    verifiedBadge: false,
    showcaseItems: [
      {
        id: 'sc_pixel_1',
        title: 'Neon Grapple Runner 2D',
        mode: '2d',
        genre: 'Arcade Runner',
        likes: 4180,
        downloads: 7200,
        summary: 'One-tap swinging hook physics, combo score multiplier, and dynamic synth atmosphere.',
      },
    ],
  },
];

function readFollowedSampleMap(userKey: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(SAMPLE_FOLLOW_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, boolean>>;
    return parsed[userKey] || {};
  } catch (err) {
    console.warn('[SampleProfilesService] Failed to read sample follow map:', err);
    return {};
  }
}

function writeFollowedSampleMap(userKey: string, mapForUser: Record<string, boolean>): void {
  try {
    const raw = localStorage.getItem(SAMPLE_FOLLOW_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Record<string, boolean>>) : {};
    parsed[userKey] = mapForUser;
    localStorage.setItem(SAMPLE_FOLLOW_STORAGE_KEY, JSON.stringify(parsed));
  } catch (err) {
    console.warn('[SampleProfilesService] Failed to persist sample follow map:', err);
  }
}

/**
 * Returns the isolated sampleProfiles list for the Home screen.
 * Strictly separated from Admin's real registered user records (`creatorUsers`).
 */
export function getSampleProfilesWithFollowState(userKey = 'guest'): SampleCreatorProfile[] {
  try {
    const cleanKey = (userKey || 'guest').trim().toLowerCase() || 'guest';
    const followedMap = readFollowedSampleMap(cleanKey);
    return SAMPLE_CREATOR_PROFILES.map((item) => {
      const isFollowed = Boolean(followedMap[item.id]);
      return {
        ...item,
        isFollowed,
        followersCount: item.baseFollowersCount + (isFollowed ? 1 : 0),
      };
    });
  } catch (err) {
    console.warn('[SampleProfilesService] Fallback in getSampleProfilesWithFollowState:', err);
    return SAMPLE_CREATOR_PROFILES.map((item) => ({
      ...item,
      isFollowed: false,
      followersCount: item.baseFollowersCount,
    }));
  }
}

export function toggleFollowSampleProfile(
  profileId: string,
  userKey = 'guest'
): { profiles: SampleCreatorProfile[]; isFollowed: boolean; profile?: SampleCreatorProfile } {
  try {
    const cleanKey = (userKey || 'guest').trim().toLowerCase() || 'guest';
    const currentMap = readFollowedSampleMap(cleanKey);
    const nextState = !currentMap[profileId];
    const updatedMap = {
      ...currentMap,
      [profileId]: nextState,
    };
    writeFollowedSampleMap(cleanKey, updatedMap);
    const profiles = getSampleProfilesWithFollowState(cleanKey);
    const profile = profiles.find((p) => p.id === profileId);
    return {
      profiles,
      isFollowed: nextState,
      profile,
    };
  } catch (err) {
    console.warn('[SampleProfilesService] Error toggling sample profile follow:', err);
    const profiles = getSampleProfilesWithFollowState(userKey);
    return {
      profiles,
      isFollowed: false,
      profile: profiles.find((p) => p.id === profileId),
    };
  }
}
