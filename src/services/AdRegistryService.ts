import { securityGuardService } from './SecurityGuardService';
import type {
  AdTargetType,
  BlockedAdRules,
  CreatorDirectoryUser,
  CreatorProfile,
  PlatformAdItem,
  PlatformProject,
  RegisteredAdTarget,
} from '../types/platform';
import type { AdFormatType } from '../types/scene';

const ALPHANUMERIC_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function randomAlphanumeric(length: number): string {
  const result: string[] = [];
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length * 2);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length && result.length < length; i++) {
      // Rejection sampling avoids modulo bias across 62 characters
      if (bytes[i] < 248) {
        result.push(ALPHANUMERIC_CHARSET[bytes[i] % ALPHANUMERIC_CHARSET.length]);
      }
    }
  }
  while (result.length < length) {
    result.push(ALPHANUMERIC_CHARSET[Math.floor(Math.random() * ALPHANUMERIC_CHARSET.length)]);
  }
  return result.join('');
}

export function generateUniqueAdId20(): string {
  return randomAlphanumeric(20);
}

export function generateUserAppId(): string {
  return `DCAPP_${randomAlphanumeric(10)}`;
}

export function generateProjectTargetId(): string {
  return `DCPJ_${randomAlphanumeric(10)}`;
}

export function isValidEmail(email: string): boolean {
  const clean = email.trim();
  if (!clean || clean.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function validateAdTargetUrl(rawUrl: string): {
  allowed: boolean;
  normalizedUrl: string;
  reason?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { allowed: false, normalizedUrl: '', reason: 'Enter a valid http:// or https:// URL.' };
  }
  const check = securityGuardService.validateExternalUrl(trimmed);
  if (!check.allowed) {
    return {
      allowed: false,
      normalizedUrl: '',
      reason: check.reason || 'URL must start with https:// or http:// and target a public host.',
    };
  }
  return { allowed: true, normalizedUrl: check.normalizedUrl || trimmed };
}

export function formatAdLabel(format?: AdFormatType): string {
  switch (format) {
    case 'banner':
      return 'Banner Ad';
    case 'popup':
      return 'Popup / 3D Popup';
    case 'popunder':
      return 'Popunder Ad';
    case 'reward':
      return 'Reward Ad';
    case 'purchase':
      return 'Purchase Ad';
    case 'social_bar':
      return 'Social Bar Ad';
    case 'native_banner':
      return 'Native Banner Ad';
    case 'button':
      return 'Button Ad';
    case 'other':
      return 'Other Ad';
    default:
      return 'Banner Ad';
  }
}

export function formatTargetTypeLabel(targetType?: AdTargetType): string {
  switch (targetType) {
    case 'website':
      return 'Website';
    case 'app':
      return 'App';
    case 'unity_app':
      return 'Unity App';
    case 'play_store_app':
      return 'Play Store App';
    default:
      return 'Dark Create Studio';
  }
}

export interface AutoCropFrameSpec {
  aspectClass: string;
  aspectRatioCss: string;
  maxHeightClass: string;
  formatHint: string;
}

export function getAutoCropContainerStyle(format?: AdFormatType): AutoCropFrameSpec {
  switch (format) {
    case 'banner':
    case 'native_banner':
      return {
        aspectClass: 'aspect-[32/9]',
        aspectRatioCss: '32 / 9',
        maxHeightClass: 'max-h-[160px]',
        formatHint: '32:9 Wide Strip Crop',
      };
    case 'social_bar':
      return {
        aspectClass: 'aspect-[21/9]',
        aspectRatioCss: '21 / 9',
        maxHeightClass: 'max-h-[130px]',
        formatHint: '21:9 Social Bar Crop',
      };
    case 'popup':
    case 'popunder':
      return {
        aspectClass: 'aspect-[4/3]',
        aspectRatioCss: '4 / 3',
        maxHeightClass: 'max-h-[260px]',
        formatHint: '4:3 Popup Frame Crop',
      };
    case 'reward':
    case 'purchase':
      return {
        aspectClass: 'aspect-video',
        aspectRatioCss: '16 / 9',
        maxHeightClass: 'max-h-[240px]',
        formatHint: '16:9 Showcase Crop',
      };
    case 'button':
      return {
        aspectClass: 'aspect-[16/5]',
        aspectRatioCss: '16 / 5',
        maxHeightClass: 'max-h-[110px]',
        formatHint: '16:5 CTA Strip Crop',
      };
    default:
      return {
        aspectClass: 'aspect-video',
        aspectRatioCss: '16 / 9',
        maxHeightClass: 'max-h-[220px]',
        formatHint: '16:9 Auto Crop',
      };
  }
}

export function normalizeAdChannelKey(format?: AdFormatType): string {
  switch (format) {
    case 'banner':
      return 'banner';
    case 'popunder':
      return 'popunder';
    case 'popup':
      return 'popup';
    case 'reward':
      return 'reward';
    case 'purchase':
      return 'purchase';
    case 'social_bar':
      return 'social_bar';
    case 'native_banner':
      return 'native_banner';
    case 'button':
      return 'button';
    default:
      return 'other';
  }
}

export function isAdChannelAllowed(
  format: AdFormatType | undefined,
  policy: Record<string, boolean>
): boolean {
  if (!policy || Object.keys(policy).length === 0) return true;
  const key = normalizeAdChannelKey(format);
  if (key in policy) {
    return policy[key] !== false;
  }
  return true;
}

export function isAdBlockedByAdmin(
  candidate: {
    adId20?: string;
    userAppId?: string;
    projectId?: string;
    creatorEmail?: string;
    blocked?: boolean;
  },
  blockedRules: BlockedAdRules
): boolean {
  if (candidate.blocked) return true;
  if (candidate.adId20 && blockedRules.adIds.includes(candidate.adId20)) return true;
  if (candidate.userAppId && blockedRules.appIds.includes(candidate.userAppId)) return true;
  if (candidate.projectId && blockedRules.projectIds.includes(candidate.projectId)) return true;
  if (candidate.creatorEmail) {
    const lowerEmail = candidate.creatorEmail.trim().toLowerCase();
    if (lowerEmail && blockedRules.emails.some((e) => e.toLowerCase() === lowerEmail)) {
      return true;
    }
  }
  return false;
}

export interface UnifiedAdminAdRecord {
  uid: string;
  source: 'platform' | 'scene_widget';
  platformAdId?: string;
  sceneProjectId?: string;
  sceneId?: string;
  widgetObjectId?: string;
  adId20: string;
  userAppId: string;
  projectId: string;
  projectName: string;
  adName: string;
  format: AdFormatType;
  targetType: AdTargetType | 'studio_project';
  creatorEmail: string;
  linkUrl: string;
  photoUrl?: string;
  videoUrl?: string;
  active: boolean;
  blocked: boolean;
  blockedReason?: string;
  createdAt: string;
}

export function collectUnifiedAdRecords(params: {
  platformAds: PlatformAdItem[];
  registeredAdTargets: RegisteredAdTarget[];
  projects: PlatformProject[];
  creatorProfile: CreatorProfile;
  creatorUsers: CreatorDirectoryUser[];
  blockedAdRules: BlockedAdRules;
}): UnifiedAdminAdRecord[] {
  const {
    platformAds,
    registeredAdTargets,
    projects,
    creatorProfile,
    creatorUsers,
    blockedAdRules,
  } = params;

  const fallbackEmail =
    creatorProfile.email?.trim() ||
    creatorUsers.find((u) => u.id === 'creator_primary')?.email?.trim() ||
    'unverified@darkcreate.local';
  const fallbackAppId = creatorProfile.userAppId || 'DCAPP_DEFAULT01';

  const targetByProjectId = new Map<string, RegisteredAdTarget>();
  for (const t of registeredAdTargets) {
    targetByProjectId.set(t.projectId, t);
  }

  const records: UnifiedAdminAdRecord[] = [];
  const seenAdIds = new Set<string>();

  for (const ad of platformAds) {
    const adId20 = ad.adId20 || ad.id.slice(0, 20).padEnd(20, '0');
    const regTarget = targetByProjectId.get(ad.projectId);
    const creatorEmail = (ad.creatorEmail || regTarget?.verificationEmail || fallbackEmail).trim();
    const userAppId = ad.userAppId || regTarget?.userAppId || fallbackAppId;
    const projectId = ad.projectId || 'home_featured';
    const blocked = isAdBlockedByAdmin(
      {
        adId20,
        userAppId,
        projectId,
        creatorEmail,
        blocked: ad.blocked,
      },
      blockedAdRules
    );

    seenAdIds.add(adId20);
    records.push({
      uid: `plat_${ad.id}`,
      source: 'platform',
      platformAdId: ad.id,
      adId20,
      userAppId,
      projectId,
      projectName: regTarget?.name || (projectId === 'home_featured' ? 'Home Sponsored Slot' : projectId),
      adName: ad.name,
      format: ad.format || 'banner',
      targetType: ad.targetType || regTarget?.targetType || 'website',
      creatorEmail,
      linkUrl: ad.linkUrl,
      photoUrl: ad.photoUrl,
      videoUrl: ad.videoUrl,
      active: ad.active,
      blocked,
      blockedReason: ad.blockedReason,
      createdAt: ad.createdAt,
    });
  }

  for (const proj of projects) {
    for (const scene of proj.projectData.scenes) {
      for (const obj of scene.objects) {
        if (obj.type !== 'ad_widget') continue;
        const cfg = obj.adConfig;
        const adId20 =
          cfg?.adId20 ||
          `DCW_${obj.id.replace(/[^a-zA-Z0-9]/g, '')}`.slice(0, 20).padEnd(20, 'X');
        if (seenAdIds.has(adId20)) continue;
        seenAdIds.add(adId20);

        const userAppId = cfg?.userAppId || fallbackAppId;
        const projectId = cfg?.projectId || proj.id;
        const creatorEmail = (cfg?.creatorEmail || fallbackEmail).trim();
        const blocked = isAdBlockedByAdmin(
          { adId20, userAppId, projectId, creatorEmail },
          blockedAdRules
        );

        records.push({
          uid: `w_${proj.id}_${scene.id}_${obj.id}`,
          source: 'scene_widget',
          sceneProjectId: proj.id,
          sceneId: scene.id,
          widgetObjectId: obj.id,
          adId20,
          userAppId,
          projectId,
          projectName: proj.appName || proj.gameName,
          adName: cfg?.adName || obj.name,
          format: cfg?.format || 'banner',
          targetType: cfg?.targetType || 'studio_project',
          creatorEmail,
          linkUrl: cfg?.linkUrl || 'https://darkcreate.studio',
          photoUrl: cfg?.mediaUrl,
          videoUrl: cfg?.videoUrl,
          active: obj.visible !== false,
          blocked,
          createdAt: proj.updatedAt,
        });
      }
    }
  }

  return records;
}
