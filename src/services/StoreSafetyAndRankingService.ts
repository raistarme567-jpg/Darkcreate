import type {
  AppAgeRating,
  AppSafetyAndDisclosureMeta,
  StoreBannerAdItem,
  StoreGameItem,
} from '../types/platform';
import type { ProjectData, SceneType } from '../types/scene';
import { GENERATED_2D_ASSETS } from './AssetService';

export function formatBytesToMbOrGb(bytes: number): string {
  const safeBytes = Math.max(1024 * 1024, Number.isFinite(bytes) ? bytes : 14 * 1024 * 1024);
  const mb = safeBytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${mb.toFixed(1)} MB`;
}

export interface ProjectFileSizeInput {
  projectData?: ProjectData;
  screenshots?: string[];
  logoUrl?: string;
  mode?: SceneType;
  modeHint?: SceneType;
}

export function calculateProjectFileSize(
  projectDataOrOptions?: ProjectData | ProjectFileSizeInput,
  screenshots: string[] = [],
  logoUrl = '',
  modeHint?: SceneType
): { fileSizeBytes: number; fileSizeLabel: string } {
  try {
    let projectData: ProjectData | undefined;
    let resolvedScreenshots = screenshots;
    let resolvedLogoUrl = logoUrl;
    let resolvedModeHint = modeHint;

    if (
      projectDataOrOptions &&
      typeof projectDataOrOptions === 'object' &&
      !('scenes' in projectDataOrOptions)
    ) {
      const opts = projectDataOrOptions as ProjectFileSizeInput;
      projectData = opts.projectData;
      resolvedScreenshots = opts.screenshots || [];
      resolvedLogoUrl = opts.logoUrl || '';
      resolvedModeHint = opts.mode || opts.modeHint;
    } else {
      projectData = projectDataOrOptions as ProjectData | undefined;
    }

    const mode = resolvedModeHint || projectData?.scenes?.[0]?.type || '3d';
    // Base runtime footprint by engine mode (3D WebGL engine vs 2D vs Quiz/App)
    const baseEngineBytes =
      mode === '3d'
        ? 28.4 * 1024 * 1024
        : mode === '2d'
          ? 16.8 * 1024 * 1024
          : mode === 'quiz_game'
            ? 12.2 * 1024 * 1024
            : 14.5 * 1024 * 1024;

    let serializedPayloadBytes = 0;
    if (projectData) {
      try {
        const jsonLen = JSON.stringify(projectData).length;
        serializedPayloadBytes += jsonLen * 18; // compiled asset & texture expansion factor
      } catch {
        serializedPayloadBytes += 2 * 1024 * 1024;
      }
    }

    const mediaBytes =
      resolvedScreenshots.reduce((acc, s) => acc + (s ? s.length * 4 : 0), 0) +
      (resolvedLogoUrl ? resolvedLogoUrl.length * 4 : 0) +
      resolvedScreenshots.length * 420 * 1024;

    const totalBytes = Math.round(baseEngineBytes + serializedPayloadBytes + mediaBytes);
    return {
      fileSizeBytes: totalBytes,
      fileSizeLabel: formatBytesToMbOrGb(totalBytes),
    };
  } catch {
    return {
      fileSizeBytes: 18 * 1024 * 1024,
      fileSizeLabel: '18.0 MB',
    };
  }
}

export function generateDarkCreateCertificateNumber(seed: string): string {
  let hash = 2166136261;
  const str = seed || 'dark_create_app';
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = Math.abs(hash % 900000) + 100000;
  return `DC-CERT-2026-${num}`;
}

export type CreateDefaultSafetyMetaInput = Partial<AppSafetyAndDisclosureMeta> & {
  projectData?: ProjectData;
  screenshots?: string[];
  logoUrl?: string;
  mode?: SceneType;
  projectId?: string;
};

export function createDefaultSafetyMeta(
  partial?: CreateDefaultSafetyMetaInput,
  projectData?: ProjectData,
  screenshots: string[] = [],
  logoUrl = '',
  modeHint?: SceneType,
  seedId = 'app'
): AppSafetyAndDisclosureMeta {
  const resolvedProjectData = projectData || partial?.projectData;
  const resolvedScreenshots = screenshots.length > 0 ? screenshots : partial?.screenshots || [];
  const resolvedLogoUrl = logoUrl || partial?.logoUrl || '';
  const resolvedMode = modeHint || partial?.mode;
  const resolvedSeed = partial?.projectId || seedId || 'app';

  const sizeCalc = calculateProjectFileSize(
    resolvedProjectData,
    resolvedScreenshots,
    resolvedLogoUrl,
    resolvedMode
  );
  const hasAdObject = Boolean(
    resolvedProjectData?.scenes?.some((sc) => sc.objects?.some((o) => o.type === 'ad_widget'))
  );

  const certId =
    partial?.certificateNumber ||
    partial?.certificateId ||
    generateDarkCreateCertificateNumber(resolvedSeed);

  return {
    ageRating: partial?.ageRating || 'all_ages',
    hasAds: partial?.hasAds !== undefined ? Boolean(partial.hasAds) : hasAdObject,
    hasInAppPurchases:
      partial?.hasInAppPurchases !== undefined ? Boolean(partial.hasInAppPurchases) : false,
    sharesData: partial?.sharesData !== undefined ? Boolean(partial.sharesData) : false,
    sharedDataDetails:
      partial?.sharesData && partial?.sharedDataDetails?.trim()
        ? partial.sharedDataDetails.trim()
        : partial?.sharesData
          ? 'Public leaderboard score & player display name'
          : '',
    collectsData: partial?.collectsData !== undefined ? Boolean(partial.collectsData) : false,
    collectedDataDetails:
      partial?.collectsData && partial?.collectedDataDetails?.trim()
        ? partial.collectedDataDetails.trim()
        : partial?.collectsData
          ? 'Gameplay progress, score history & basic crash diagnostics'
          : '',
    fileSizeBytes: partial?.fileSizeBytes || sizeCalc.fileSizeBytes,
    fileSizeLabel: partial?.fileSizeLabel || sizeCalc.fileSizeLabel,
    certificateId: certId,
    certificateNumber: certId,
    certificateIssuedAt: partial?.certificateIssuedAt || new Date().toISOString(),
    certificateTermsAccepted:
      partial?.certificateTermsAccepted !== undefined ? partial.certificateTermsAccepted : true,
  };
}

export function formatAgeRatingLabel(rating?: AppAgeRating): string {
  if (rating === '18_plus') return '18+ (Adults Only)';
  if (rating === 'under_18') return 'Under 18 (Teen / Youth)';
  return 'All Ages (Everyone)';
}

export function formatAgeRatingBadgeShort(rating?: AppAgeRating): string {
  if (rating === '18_plus') return '18+';
  if (rating === 'under_18') return 'Under 18';
  return 'All Ages';
}

/**
 * Total Shown Likes = Admin Boost/Offset + Real-Time Likes
 * When no manual boost/offset is set (0), returns true real-time likes.
 */
export function getTotalStoreAppLikes(game: Pick<StoreGameItem, 'likes' | 'adminLikesBoost'>): number {
  const realTime = typeof game.likes === 'number' && Number.isFinite(game.likes) ? Math.max(0, Math.floor(game.likes)) : 0;
  const adminBoost =
    typeof game.adminLikesBoost === 'number' && Number.isFinite(game.adminLikesBoost)
      ? Math.max(0, Math.floor(game.adminLikesBoost))
      : 0;
  return adminBoost + realTime;
}

/**
 * Total Shown Downloads = Admin Boost/Offset + Real-Time Downloads
 * When no manual boost/offset is set (0), returns true real-time downloads.
 */
export function getTotalStoreAppDownloads(
  game: Pick<StoreGameItem, 'downloads' | 'adminDownloadsBoost'>
): number {
  const realTime =
    typeof game.downloads === 'number' && Number.isFinite(game.downloads)
      ? Math.max(0, Math.floor(game.downloads))
      : 0;
  const adminBoost =
    typeof game.adminDownloadsBoost === 'number' && Number.isFinite(game.adminDownloadsBoost)
      ? Math.max(0, Math.floor(game.adminDownloadsBoost))
      : 0;
  return adminBoost + realTime;
}

/**
 * Ranks apps for the top "Popular / Recommended Apps" shelf in the Store:
 * - Prioritizes apps that reach 1,000+ likes (totalLikes >= 1000) first
 * - Ranks within tiers by strong downloads + likes + engagement
 */
export function rankPopularAndRecommendedStoreApps(apps: StoreGameItem[]): StoreGameItem[] {
  return [...apps].sort((a, b) => {
    const aLikes = getTotalStoreAppLikes(a);
    const bLikes = getTotalStoreAppLikes(b);
    const aReached1000 = aLikes >= 1000 ? 1 : 0;
    const bReached1000 = bLikes >= 1000 ? 1 : 0;
    if (aReached1000 !== bReached1000) {
      return bReached1000 - aReached1000;
    }
    const aDownloads = getTotalStoreAppDownloads(a);
    const bDownloads = getTotalStoreAppDownloads(b);
    const aScore = aLikes * 4 + aDownloads * 2 + (a.views ?? 0) * 0.2;
    const bScore = bLikes * 4 + bDownloads * 2 + (b.views ?? 0) * 0.2;
    return bScore - aScore;
  });
}

export function createSeedStoreBannerAds(): StoreBannerAdItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'store_ad_seed_cyber3d',
      title: 'Cyber Arena 3D — 1,000+ Likes Featured Release',
      description:
        'Experience tactical 3D arena combat with smooth Loop_Camera follow, dual joystick HUD, and verified Dark Create Certificate.',
      mediaType: 'photo',
      mediaUrl: GENERATED_2D_ASSETS.arenaBackdrop,
      linkedAppId: 'store_cyber_3d',
      linkedAppName: 'Cyber Arena 3D',
      linkedAppLogoUrl: GENERATED_2D_ASSETS.heroSprite,
      attachedStoreGameId: 'store_cyber_3d',
      attachedProjectId: 'proj_seed_3d',
      attachedAppName: 'Cyber Arena 3D',
      attachedAppLogoUrl: GENERATED_2D_ASSETS.heroSprite,
      attachedAppAuthor: 'Dark Create Studio',
      active: true,
      createdAt: now,
    },
    {
      id: 'store_ad_seed_neon2d',
      title: 'Neon Striker 2D — High-Speed Arcade Action',
      description:
        'Fast side-scrolling 2D platformer with crisp sprites, responsive jump physics, and instant playable APK download.',
      mediaType: 'photo',
      mediaUrl: GENERATED_2D_ASSETS.guardSprite,
      linkedAppId: 'store_neon_2d',
      linkedAppName: 'Neon Striker 2D',
      linkedAppLogoUrl: GENERATED_2D_ASSETS.guardSprite,
      attachedStoreGameId: 'store_neon_2d',
      attachedProjectId: 'proj_seed_2d',
      attachedAppName: 'Neon Striker 2D',
      attachedAppLogoUrl: GENERATED_2D_ASSETS.guardSprite,
      attachedAppAuthor: 'Dark Create Studio',
      active: true,
      createdAt: now,
    },
  ];
}
