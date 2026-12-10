import { create } from 'zustand';
import {
  generateProjectTargetId,
  generateUniqueAdId20,
  generateUserAppId,
  isValidEmail,
  type UnifiedAdminAdRecord,
  validateAdTargetUrl,
} from '../services/AdRegistryService';
import { DEFAULT_ANIMATIONS, GENERATED_2D_ASSETS } from '../services/AssetService';
import {
  convertConnectorBundle,
  readConvertedConnector,
} from '../services/ConnectorCodecService';
import {
  getOrInitConnectorFirebaseApp,
  resetConnectorFirebaseInstances,
  signOutConnectorFirebase,
} from '../services/FirebaseClientAuthService';
import {
  createFirebaseOtpSession,
  deleteFirebaseFile,
  deleteProjectFromFirebase,
  listFirebaseFiles,
  loadProjectsFromFirebase,
  loadUserWorkspaceFromFirebase,
  markFirebaseEmailVerified,
  resolveFirebaseOwnerId,
  saveAdminTelemetryToFirebase,
  saveProjectToFirebase,
  saveUserProfileToFirebase,
  saveUserReportToFirebase,
  saveUserWorkspaceToFirebase,
  saveWithdrawalRequestToFirebase,
  subscribeAdminTelemetryFirebase,
  subscribeReportsFirebase,
  subscribeUserWorkspaceFirebase,
  testFirebaseConnection,
  triggerFirebaseEmailVerificationIfSignedIn,
  updateReportStatusInFirebase,
  uploadFileToFirebase,
  type FirebaseConnectionCheckResult,
  type FirebaseStoredFileRecord,
  type FirebaseUserWorkspaceSnapshot,
} from '../services/FirebaseCloudService';
import { createInitialProject } from '../services/ProjectService';
import { flaiConnectorService } from '../services/FlaiConnectorService';
import { detectDefaultMobileDeviceLabel } from '../services/LockCryptoService';
import { securityGuardService } from '../services/SecurityGuardService';
import { buildProjectFromStarterTemplate } from '../services/StarterTemplates';
import {
  calculateReferralCommission,
  computeTotalPlatformEarningsUsd,
  getLocalDateKey,
  MIN_WITHDRAWAL_USD,
  REFERRAL_SIGNUP_BONUS_USD,
} from '../services/MonetizationService';
import {
  calculatePremiumDurationFromAmount,
  computeCustomFreeDuration,
  createDefaultAdminPremiumConfig,
  createDefaultFreePremiumWindow,
  createDefaultSectionLocks,
  MS_PER_DAY,
  normalizeAdminPremiumConfig,
  PREMIUM_SECTION_CATALOG,
} from '../services/PremiumService';
import {
  createDefaultSafetyMeta,
  createSeedStoreBannerAds,
  getTotalStoreAppLikes,
} from '../services/StoreSafetyAndRankingService';
import { saveLocalPhoneFolderBackupCopy } from '../services/LocalFolderBackupAndPermissionsService';
import type {
  AcquisitionSourceId,
  ActivePlayersTimePoint,
  AdminNormalNotificationItem,
  AdminPremiumConfig,
  AdminTelemetryState,
  AdPerformanceMetrics,
  AdminSupportConfig,
  AdTargetType,
  AdTrackingSource,
  AdViewerLogEntry,
  ApiConnectorState,
  AppSafetyAndDisclosureMeta,
  AppSubmissionItem,
  AuthProviderId,
  AuthSessionState,
  BlockedAdRules,
  CreatorDirectoryUser,
  CreatorProfile,
  DailyGameAppEarningEntry,
  DarkCreateColors,
  DeviceControlConfig,
  HelpChatMessage,
  LockConfig,
  ModerationNotification,
  PayoutInfoConfig,
  PlatformAdItem,
  PlatformProject,
  PremiumPaymentRequest,
  PremiumSectionKey,
  ProjectOrientation,
  PublishedAppComment,
  ReferralInvitedMember,
  ReferralState,
  RegisteredAdTarget,
  ScopedCapabilityKey,
  ScopedShareSession,
  StoreBannerAdItem,
  StoreGameItem,
  TwoFactorConfig,
  UserAiProviderConfig,
  UserPaidSubscription,
  UserReportItem,
  UserSessionTelemetry,
  WithdrawalRequest,
  YouTubeAccountConfig,
} from '../types/platform';
import type { AdFormatType, ProjectData, SceneType } from '../types/scene';

let cachedGuestViewerId: string | null = null;
function getBrowserGuestViewerId(): string {
  if (cachedGuestViewerId) return cachedGuestViewerId;
  try {
    const key = 'dark_create_guest_viewer_id_v1';
    const existing = localStorage.getItem(key);
    if (existing && existing.trim()) {
      cachedGuestViewerId = existing;
      return existing;
    }
    const created = `Guest_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    localStorage.setItem(key, created);
    cachedGuestViewerId = created;
    return created;
  } catch {
    cachedGuestViewerId = `Guest_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    return cachedGuestViewerId;
  }
}

const PLATFORM_STORAGE_KEY = 'dark_create_platform_v1';

const DEFAULT_BLOCKED_AD_RULES: BlockedAdRules = {
  adIds: [],
  appIds: [],
  projectIds: [],
  emails: [],
};

const DEFAULT_CREATOR_PROFILE: CreatorProfile = {
  name: 'Sign In Required',
  email: '',
  userAppId: 'DCAPP_PRIMARY01',
  bio: 'Indie 2D & 3D Game Creator',
  description: 'Sign in with your own account to build, script, and publish in Dark Create Studio.',
  avatarUrl: GENERATED_2D_ASSETS.heroSprite,
  profilePrivacy: 'public',
  authProvider: 'email',
  emailVerified: false,
};

function generateUserInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'DC';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

const DEFAULT_PAYOUT_INFO: PayoutInfoConfig = {
  method: 'phonepe',
  phonePeFullName: '',
  phonePeNumber: '',
  phonePeUpiId: '',
  phonePeNote: '',
  paypalHolderName: '',
  paypalEmail: '',
  saved: false,
};

function createDefaultReferralState(): ReferralState {
  return {
    inviteCode: generateUserInviteCode(),
    referredByCode: null,
    invitedCount: 0,
    bonusEarnedUsd: 0,
    commissionEarnedUsd: 0,
    invitedMembers: [],
  };
}

const DEFAULT_DOWNLOAD_SOURCES: Record<AcquisitionSourceId, number> = {
  google_browser: 0,
  play_store: 0,
  on_download: 0,
  invite: 0,
  unknown_download: 0,
  not_now_yet: 0,
};

function createDefaultAdminTelemetry(): AdminTelemetryState {
  return {
    usersByKey: {},
    downloadSources: { ...DEFAULT_DOWNLOAD_SOURCES },
    totalDownloads: 0,
    activePlayerSeries: [],
    lastUpdatedAt: null,
  };
}

function normalizeAdminTelemetry(raw?: Partial<AdminTelemetryState> | null): AdminTelemetryState {
  try {
    const base = createDefaultAdminTelemetry();
    if (!raw || typeof raw !== 'object') return base;
    const rawSources = (raw.downloadSources || {}) as Partial<Record<AcquisitionSourceId, number>>;
    const downloadSources: Record<AcquisitionSourceId, number> = {
      google_browser:
        typeof rawSources.google_browser === 'number' && Number.isFinite(rawSources.google_browser)
          ? Math.max(0, Math.floor(rawSources.google_browser))
          : 0,
      play_store:
        typeof rawSources.play_store === 'number' && Number.isFinite(rawSources.play_store)
          ? Math.max(0, Math.floor(rawSources.play_store))
          : 0,
      on_download:
        typeof rawSources.on_download === 'number' && Number.isFinite(rawSources.on_download)
          ? Math.max(0, Math.floor(rawSources.on_download))
          : 0,
      invite:
        typeof rawSources.invite === 'number' && Number.isFinite(rawSources.invite)
          ? Math.max(0, Math.floor(rawSources.invite))
          : 0,
      unknown_download:
        typeof rawSources.unknown_download === 'number' && Number.isFinite(rawSources.unknown_download)
          ? Math.max(0, Math.floor(rawSources.unknown_download))
          : 0,
      not_now_yet:
        typeof rawSources.not_now_yet === 'number' && Number.isFinite(rawSources.not_now_yet)
          ? Math.max(0, Math.floor(rawSources.not_now_yet))
          : 0,
    };

    const usersByKey: Record<string, UserSessionTelemetry> = {};
    if (raw.usersByKey && typeof raw.usersByKey === 'object' && !Array.isArray(raw.usersByKey)) {
      for (const [key, val] of Object.entries(raw.usersByKey)) {
        if (!val || typeof val !== 'object') continue;
        usersByKey[key] = {
          userKey: String(val.userKey || key),
          displayName: String(val.displayName || 'Player'),
          email: String(val.email || ''),
          loginCount:
            typeof val.loginCount === 'number' && Number.isFinite(val.loginCount)
              ? Math.max(0, Math.floor(val.loginCount))
              : 0,
          totalSeconds:
            typeof val.totalSeconds === 'number' && Number.isFinite(val.totalSeconds)
              ? Math.max(0, val.totalSeconds)
              : 0,
          appOrGameSeconds:
            val.appOrGameSeconds && typeof val.appOrGameSeconds === 'object'
              ? val.appOrGameSeconds
              : {},
          notificationsReceived:
            typeof val.notificationsReceived === 'number' &&
            Number.isFinite(val.notificationsReceived)
              ? Math.max(0, Math.floor(val.notificationsReceived))
              : 0,
          isOnline: Boolean(val.isOnline),
          lastHeartbeatAt: String(val.lastHeartbeatAt || new Date().toISOString()),
          firstSeenAt: String(val.firstSeenAt || new Date().toISOString()),
          lastSeenAt: String(val.lastSeenAt || new Date().toISOString()),
          source: (val.source || 'unknown_download') as AcquisitionSourceId,
          uninstalled: Boolean(val.uninstalled),
        };
      }
    }

    const activePlayerSeries: ActivePlayersTimePoint[] = Array.isArray(raw.activePlayerSeries)
      ? raw.activePlayerSeries
          .filter((pt) => pt && typeof pt.activePlayers === 'number' && Number.isFinite(pt.activePlayers))
          .slice(-40)
      : [];

    const totalDownloads =
      typeof raw.totalDownloads === 'number' && Number.isFinite(raw.totalDownloads)
        ? Math.max(0, Math.floor(raw.totalDownloads))
        : 0;

    return {
      usersByKey,
      downloadSources,
      totalDownloads,
      activePlayerSeries,
      lastUpdatedAt: typeof raw.lastUpdatedAt === 'string' ? raw.lastUpdatedAt : null,
    };
  } catch {
    return createDefaultAdminTelemetry();
  }
}

const ONLINE_HEARTBEAT_TTL_MS = 120_000;

function countLiveOnlinePlayers(
  usersByKey: Record<string, UserSessionTelemetry>,
  nowMs: number = Date.now()
): number {
  let count = 0;
  for (const u of Object.values(usersByKey)) {
    if (!u || u.uninstalled || !u.isOnline) continue;
    const lastMs = Date.parse(u.lastHeartbeatAt);
    if (Number.isFinite(lastMs) && nowMs - lastMs <= ONLINE_HEARTBEAT_TTL_MS) {
      count += 1;
    }
  }
  return count;
}

function appendActivePlayerSeriesPoint(
  series: ActivePlayersTimePoint[],
  activeCount: number,
  nowIso: string
): ActivePlayersTimePoint[] {
  const safeCount = Math.max(0, Math.floor(activeCount));
  const label = new Date(nowIso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const last = series[series.length - 1];
  if (last) {
    const lastMs = Date.parse(last.timestamp);
    const curMs = Date.parse(nowIso);
    if (
      Number.isFinite(lastMs) &&
      Number.isFinite(curMs) &&
      curMs - lastMs < 10_000 &&
      last.activePlayers === safeCount
    ) {
      return series;
    }
  }
  return [...series, { timestamp: nowIso, label, activePlayers: safeCount }].slice(-40);
}

function resolveCurrentTelemetryIdentity(state: {
  authSession: AuthSessionState;
  creatorProfile: CreatorProfile;
}): { userKey: string; displayName: string; email: string; isSignedIn: boolean } {
  const signedIn = Boolean(state.authSession?.signedIn);
  const cleanEmail = (state.authSession?.email || state.creatorProfile?.email || '')
    .trim()
    .toLowerCase();
  if (signedIn && cleanEmail) {
    return {
      userKey: cleanEmail,
      displayName: state.authSession.accountName || state.creatorProfile.name || cleanEmail,
      email: cleanEmail,
      isSignedIn: true,
    };
  }
  if (signedIn && state.creatorProfile?.userAppId) {
    return {
      userKey: state.creatorProfile.userAppId,
      displayName: state.authSession.accountName || state.creatorProfile.name || 'Creator',
      email: cleanEmail,
      isSignedIn: true,
    };
  }
  const guestId = getBrowserGuestViewerId();
  return {
    userKey: guestId,
    displayName: 'Guest Player',
    email: '',
    isSignedIn: false,
  };
}

function bumpUserNotificationMetric(
  telemetry: AdminTelemetryState,
  targetEmailOrKey?: string
): AdminTelemetryState {
  const clean = (targetEmailOrKey || '').trim().toLowerCase();
  if (!clean) return telemetry;
  const nowIso = new Date().toISOString();
  const existing = telemetry.usersByKey[clean];
  if (!existing) {
    return telemetry;
  }
  return {
    ...telemetry,
    usersByKey: {
      ...telemetry.usersByKey,
      [clean]: {
        ...existing,
        notificationsReceived: (existing.notificationsReceived || 0) + 1,
      },
    },
    lastUpdatedAt: nowIso,
  };
}

const DEFAULT_YOUTUBE_ACCOUNT: YouTubeAccountConfig = {
  connected: false,
  channelName: 'Creator Channel',
  channelHandle: '@creator',
  email: '',
  lastStreamTitle: '',
  lastStreamDescription: '',
  lastStreamThumbnail: '',
  lastStreamHashtags: '#DarkCreate #IndieGame #LivePlay',
  lastStreamLink: '',
};

export const DEFAULT_USER_AI_PROVIDER: UserAiProviderConfig = {
  enabled: true,
  providerMode: 'flai_gemini',
  agentName: 'Creator Studio Assistant',
  endpointUrl: '',
  modelRole: 'Assist with 2D/3D game logic, FireScript, quiz structures, and imported models inside my own profile.',
  scopeLock: 'own_profile_only',
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_DARK_CREATE_COLORS: DarkCreateColors = {
  profileColor: '#151A26',
  nameColor: '#F8FAFC',
  systemColor: '#D4AF37',
  appNameColor: '#F5C542',
};

export const DEFAULT_LOCK_CONFIG: LockConfig = {
  appLockEnabled: false,
  appPasswordHash: '',
  profileLockEnabled: false,
  profilePasswordHash: '',
  updatedAt: '',
};

export const DEFAULT_TWO_FACTOR_CONFIG: TwoFactorConfig = {
  primaryEmailVerified: false,
  recoveryEmail: '',
  recoveryEmailVerified: false,
  idVerificationStatus: 'unverified',
  idPhotos: [],
};

export const DEFAULT_DEVICE_CONTROL_CONFIG: DeviceControlConfig = {
  autoRotateDisplayName: false,
  ipAddress: 'Detecting...',
  mobileDeviceName: detectDefaultMobileDeviceLabel(),
};

export const DEFAULT_ADMIN_SUPPORT_CONFIG: AdminSupportConfig = {
  supportGmail: '',
  socials: {
    instagram: '',
    youtube: '',
    facebook: '',
    twitter: '',
    fism: '',
  },
};

export const DEFAULT_API_CONNECTOR: ApiConnectorState = {
  npmConverted: '',
  cdnConverted: '',
  configConverted: '',
  generalAuthDomainConverted: '',
  googleAuthDomainConverted: '',
  facebookAuthDomainConverted: '',
  twitterAuthDomainConverted: '',
  githubAuthDomainConverted: '',
  generalAuthUrlConverted: '',
  googleAuthUrlConverted: '',
  facebookAuthUrlConverted: '',
  twitterAuthUrlConverted: '',
  githubAuthUrlConverted: '',
  savedAt: null,
  formatVersion: 'DC_ENC_v1',
};

export const DEFAULT_AUTH_SESSION: AuthSessionState = {
  signedIn: false,
  provider: 'email',
  accountName: '',
  email: '',
  emailVerified: false,
  avatarUrl: undefined,
  signedInAt: '',
};

function createSeedCreatorUsers(): CreatorDirectoryUser[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'creator_primary',
      name: DEFAULT_CREATOR_PROFILE.name,
      email: DEFAULT_CREATOR_PROFILE.email,
      authProvider: 'email',
      credentialVerified: false,
      bio: DEFAULT_CREATOR_PROFILE.bio,
      avatarUrl: DEFAULT_CREATOR_PROFILE.avatarUrl,
      recoveryEmail: '',
      recoveryEmailVerified: false,
      idVerificationStatus: 'unverified',
      idPhotos: [],
      deviceName: detectDefaultMobileDeviceLabel(),
      ipAddress: '127.0.0.1',
      joinedAt: now,
      accountStatus: 'active',
      followerCount: 0,
      uploadedApps: [],
    },
  ];
}

function createSeedShowcaseHomeAds(): PlatformAdItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'dc_showcase_ad_1',
      adId20: 'DCSHOWCASEAPEX3DKIT1',
      name: 'Apex Island 3D Battle Royale Kit',
      description:
        'Featured Community Showcase · Open-world 3D survival arena with soft shadows, multi-blade wind grass & squad spawns.',
      linkUrl: 'https://darkcreate.studio/showcase/apex-3d',
      format: 'banner',
      targetType: 'app',
      projectId: 'home_featured_apex3d',
      userAppId: 'DCAPP_SHOWCASE_HOME',
      creatorEmail: 'showcase@darkcreate.studio',
      sourceRole: 'admin',
      mediaType: 'photo',
      photoUrl: GENERATED_2D_ASSETS.arenaBackdrop,
      active: true,
      createdAt: now,
    },
    {
      id: 'dc_showcase_ad_2',
      adId20: 'DCSHOWCASESHADOW2D02',
      name: 'Shadow Blade 2D Roguelike RPG',
      description:
        'Featured Community Showcase · Fast dash-and-parry 2D combat with parallax dungeon layers & mobile joystick HUD.',
      linkUrl: 'https://darkcreate.studio/showcase/shadow-blade-2d',
      format: 'native_banner',
      targetType: 'app',
      projectId: 'home_featured_shadow2d',
      userAppId: 'DCAPP_SHOWCASE_HOME',
      creatorEmail: 'showcase@darkcreate.studio',
      sourceRole: 'admin',
      mediaType: 'photo',
      photoUrl: GENERATED_2D_ASSETS.heroSprite,
      active: true,
      createdAt: now,
    },
    {
      id: 'dc_showcase_ad_3',
      adId20: 'DCSHOWCASEESPORTS003',
      name: 'Esports Tournament Bracket & Scrim Hub',
      description:
        'Featured Community Showcase · Live tournament brackets, squad check-ins & real-time point table utility app.',
      linkUrl: 'https://darkcreate.studio/showcase/esports-scrim-hub',
      format: 'popup',
      targetType: 'website',
      projectId: 'home_featured_esports',
      userAppId: 'DCAPP_SHOWCASE_HOME',
      creatorEmail: 'showcase@darkcreate.studio',
      sourceRole: 'admin',
      mediaType: 'photo',
      photoUrl: GENERATED_2D_ASSETS.guardSprite,
      active: true,
      createdAt: now,
    },
  ];
}

function ensureShowcaseHomeAds(items: PlatformAdItem[]): PlatformAdItem[] {
  const showcaseAds = createSeedShowcaseHomeAds();
  const userAds = items.filter((a) => a.userAppId !== 'DCAPP_SHOWCASE_HOME');
  const existingShowcase = items.filter((a) => a.userAppId === 'DCAPP_SHOWCASE_HOME');
  return [...userAds, ...(existingShowcase.length > 0 ? existingShowcase : showcaseAds)];
}

const DEFAULT_HELP_MESSAGES: HelpChatMessage[] = [
  {
    id: 'help_msg_welcome_1',
    sender: 'admin',
    authorName: 'Dark Create Support',
    text: 'Welcome to Dark Create Help Chat. Describe your issue or pin a key troubleshooting note to the top. Double-tap any pinned message to unpin it cleanly.',
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    pinned: true,
    checkedByAdmin: true,
  },
];

function makeProjectTemplate(
  mode: SceneType,
  gameName: string,
  orientation?: ProjectOrientation
): ProjectData {
  const base = createInitialProject();
  base.id = `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  base.name = gameName.replace(/\s+/g, '_') || 'Dark_Create_Project';
  const resolvedOrientation: ProjectOrientation =
    orientation ?? (mode === 'quiz_game' || mode === 'create_app' ? 'vertical' : 'horizontal');
  base.defaultOrientation = resolvedOrientation;
  const aspectRatio: '16:9' | '9:16' = resolvedOrientation === 'vertical' ? '9:16' : '16:9';
  const customAspect: [number, number] = resolvedOrientation === 'vertical' ? [9, 16] : [16, 9];

  if (mode === '2d') {
    const s2d = base.scenes.find((s) => s.type === '2d' && !s.isHudScene) ?? base.scenes[0];
    s2d.aspectRatio = aspectRatio;
    s2d.customAspect = customAspect;
    base.scenes = [s2d];
    base.activeSceneId = s2d.id;
  } else if (mode === 'quiz_game') {
    const cleanQuizScene = {
      id: `scene_quiz_${Date.now().toString(36)}`,
      name: 'Quiz_Home',
      type: 'quiz_game' as const,
      aspectRatio,
      customAspect,
      objects: [],
      quizData: { levels: ['Level 1'], activeLevel: 'Level 1', questions: [] },
      appSections: [],
      leaderboardEntries: [],
      cameraSettings: structuredClone(base.scenes[0].cameraSettings),
      lightingSettings: structuredClone(base.scenes[0].lightingSettings),
      background2D: {
        color: '#0B1120',
        gradientBottom: '#1E1B4B',
        gridVisible: false,
      },
    };
    base.scenes = [cleanQuizScene];
    base.activeSceneId = cleanQuizScene.id;
  } else if (mode === 'create_app') {
    const cleanAppScene = {
      id: `scene_app_${Date.now().toString(36)}`,
      name: 'Home_Page',
      type: 'create_app' as const,
      aspectRatio,
      customAspect,
      objects: [],
      appSections: [],
      cameraSettings: structuredClone(base.scenes[0].cameraSettings),
      lightingSettings: structuredClone(base.scenes[0].lightingSettings),
      background2D: {
        color: '#0F172A',
        gradientBottom: '#1E293B',
        gridVisible: false,
      },
    };
    base.scenes = [cleanAppScene];
    base.activeSceneId = cleanAppScene.id;
  } else if (mode === 'code_editor') {
    const cleanCodeScene = {
      id: `scene_code_${Date.now().toString(36)}`,
      name: 'Code_Workspace',
      type: 'code_editor' as const,
      aspectRatio,
      customAspect,
      objects: [],
      cameraSettings: structuredClone(base.scenes[0].cameraSettings),
      lightingSettings: structuredClone(base.scenes[0].lightingSettings),
      background2D: {
        color: '#0B1120',
        gradientBottom: '#111827',
        gridVisible: false,
      },
    };
    base.scenes = [cleanCodeScene];
    base.activeSceneId = cleanCodeScene.id;
  } else {
    const s3d = base.scenes.find((s) => s.type === '3d') ?? base.scenes[0];
    const hud2d = base.scenes.find((s) => s.isHudScene);
    s3d.aspectRatio = aspectRatio;
    s3d.customAspect = customAspect;
    if (hud2d) {
      hud2d.aspectRatio = aspectRatio;
      hud2d.customAspect = customAspect;
      base.scenes = [s3d, hud2d];
    } else {
      base.scenes = [s3d];
    }
    base.activeSceneId = s3d.id;
  }
  return base;
}

function createSeedProjectsAndStore(): {
  projects: PlatformProject[];
  storeCatalog: StoreGameItem[];
} {
  const now = new Date().toISOString();
  const arena3DProjectData = createInitialProject();
  arena3DProjectData.name = 'Cyber_Arena_3D';
  arena3DProjectData.defaultOrientation = 'horizontal';

  const arena2DData = makeProjectTemplate('2d', 'Neon_Striker_2D', 'horizontal');
  arena2DData.animations = structuredClone(DEFAULT_ANIMATIONS);

  const showcase3D: PlatformProject = {
    id: 'dc_proj_cyber_3d',
    appName: 'Cyber Arena 3D',
    gameName: 'Cyber Arena 3D',
    description:
      'Tactical 3D combat prototype with rigged characters, Loop_Camera follow, dual 2D joystick HUD scene, and FireScript patrols.',
    mode: '3d',
    orientation: 'horizontal',
    visibility: 'public',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
    screenshots: [GENERATED_2D_ASSETS.arenaBackdrop, GENERATED_2D_ASSETS.heroSprite],
    createdAt: now,
    updatedAt: now,
    publishedStoreId: 'store_cyber_3d',
    projectData: arena3DProjectData,
  };

  const showcase2D: PlatformProject = {
    id: 'dc_proj_neon_2d',
    appName: 'Neon Striker 2D',
    gameName: 'Neon Striker 2D',
    description:
      'Fast side-scrolling 2D arena game featuring custom sprites, jump physics, and FireScript collision triggers.',
    mode: '2d',
    orientation: 'horizontal',
    visibility: 'public',
    logoUrl: GENERATED_2D_ASSETS.guardSprite,
    screenshots: [GENERATED_2D_ASSETS.arenaBackdrop, GENERATED_2D_ASSETS.guardSprite],
    createdAt: now,
    updatedAt: now,
    publishedStoreId: 'store_neon_2d',
    projectData: arena2DData,
  };

  const apiLobbyData = makeProjectTemplate('3d', 'Cloud_Match_Lobby');
  const heroObj = apiLobbyData.scenes[0]?.objects.find((o) => o.name === 'Hero_Character');
  if (heroObj) {
    heroObj.fireScript = `On start :\n  url = "https://api.mygame.com/v1/profile"\n  api.get = "user_data"\n  return;\n\nOn api success :\n  Profile = back\n  Show on screen = "Welcome " + Profile.name ;\n\nOn api error :\n  Err = back\n  Alert = "Network Error: " + Err\n  Show on screen = Alert ;`;
  }

  const storeCatalog: StoreGameItem[] = [
    {
      id: 'store_cyber_3d',
      sourceProjectId: showcase3D.id,
      appName: 'Cyber Arena 3D',
      gameName: 'Cyber Arena 3D',
      author: 'Dark Create Originals',
      description: showcase3D.description,
      mode: '3d',
      orientation: 'horizontal',
      logoUrl: GENERATED_2D_ASSETS.heroSprite,
      screenshots: [
        GENERATED_2D_ASSETS.arenaBackdrop,
        GENERATED_2D_ASSETS.heroSprite,
        GENERATED_2D_ASSETS.guardSprite,
        GENERATED_2D_ASSETS.arenaBackdrop,
        GENERATED_2D_ASSETS.heroSprite,
      ],
      safetyMeta: createDefaultSafetyMeta(
        {
          ageRating: 'under_18',
          hasAds: true,
          hasInAppPurchases: false,
          sharesData: true,
          sharedDataDetails: 'Public Arena leaderboard score & match rank',
          collectsData: true,
          collectedDataDetails: 'Player match history, session FPS & control preferences',
        },
        arena3DProjectData,
        [GENERATED_2D_ASSETS.arenaBackdrop, GENERATED_2D_ASSETS.heroSprite],
        GENERATED_2D_ASSETS.heroSprite,
        '3d',
        'store_cyber_3d'
      ),
      downloads: 1240,
      adminDownloadsBoost: 0,
      likes: 1185,
      adminLikesBoost: 0,
      likedByUserKeys: [],
      views: 4860,
      comments: [
        {
          id: 'cmt_seed_1',
          author: 'AaravPlays',
          text: 'Smooth Loop_Camera tracking and responsive Run/Jump controls on mobile.',
          createdAt: now,
          likes: 42,
          likedByUserKeys: [],
        },
      ],
      version: '1.2.0',
      updatedAt: now,
      projectData: structuredClone(arena3DProjectData),
    },
    {
      id: 'store_neon_2d',
      sourceProjectId: showcase2D.id,
      appName: 'Neon Striker 2D',
      gameName: 'Neon Striker 2D',
      author: 'Dark Create Arcade',
      description: showcase2D.description,
      mode: '2d',
      orientation: 'horizontal',
      logoUrl: GENERATED_2D_ASSETS.guardSprite,
      screenshots: [
        GENERATED_2D_ASSETS.arenaBackdrop,
        GENERATED_2D_ASSETS.guardSprite,
        GENERATED_2D_ASSETS.heroSprite,
        GENERATED_2D_ASSETS.arenaBackdrop,
        GENERATED_2D_ASSETS.guardSprite,
      ],
      safetyMeta: createDefaultSafetyMeta(
        {
          ageRating: 'all_ages',
          hasAds: false,
          hasInAppPurchases: false,
          sharesData: false,
          sharedDataDetails: '',
          collectsData: true,
          collectedDataDetails: 'Local high-score & stage completion progress',
        },
        arena2DData,
        [GENERATED_2D_ASSETS.arenaBackdrop, GENERATED_2D_ASSETS.guardSprite],
        GENERATED_2D_ASSETS.guardSprite,
        '2d',
        'store_neon_2d'
      ),
      downloads: 890,
      adminDownloadsBoost: 0,
      likes: 640,
      adminLikesBoost: 0,
      likedByUserKeys: [],
      views: 3120,
      comments: [
        {
          id: 'cmt_seed_2',
          author: 'MayaDev',
          text: 'Clean 2D arena physics and crisp sprite readability.',
          createdAt: now,
          likes: 19,
          likedByUserKeys: [],
        },
      ],
      version: '1.0.4',
      updatedAt: now,
      projectData: structuredClone(arena2DData),
    },
    {
      id: 'store_cloud_lobby',
      appName: 'Cloud Match Starter',
      gameName: 'Cloud Match Starter',
      author: 'Dark Create Templates',
      description:
        'Ready-to-customize multiplayer lobby with FireScript api.get, api.send, and shift scene transition logic.',
      mode: '3d',
      orientation: 'horizontal',
      logoUrl: GENERATED_2D_ASSETS.arenaBackdrop,
      screenshots: [
        GENERATED_2D_ASSETS.arenaBackdrop,
        GENERATED_2D_ASSETS.heroSprite,
        GENERATED_2D_ASSETS.guardSprite,
        GENERATED_2D_ASSETS.arenaBackdrop,
        GENERATED_2D_ASSETS.heroSprite,
      ],
      safetyMeta: createDefaultSafetyMeta(
        {
          ageRating: 'all_ages',
          hasAds: false,
          hasInAppPurchases: true,
          sharesData: true,
          sharedDataDetails: 'Multiplayer lobby nickname & room code',
          collectsData: true,
          collectedDataDetails: 'Matchmaking latency & cloud profile ID',
        },
        apiLobbyData,
        [GENERATED_2D_ASSETS.arenaBackdrop, GENERATED_2D_ASSETS.heroSprite],
        GENERATED_2D_ASSETS.arenaBackdrop,
        '3d',
        'store_cloud_lobby'
      ),
      downloads: 645,
      adminDownloadsBoost: 0,
      likes: 412,
      adminLikesBoost: 0,
      likedByUserKeys: [],
      views: 2190,
      comments: [],
      version: '2.0.0',
      updatedAt: now,
      projectData: apiLobbyData,
    },
  ];

  return { projects: [showcase3D, showcase2D], storeCatalog };
}

interface PersistedPlatformShape {
  projects: PlatformProject[];
  storeCatalog: StoreGameItem[];
  storeBannerAds: StoreBannerAdItem[];
  activeProjectId: string | null;
  creatorProfile: CreatorProfile;
  youtubeAccount: YouTubeAccountConfig;
  scopedApiKeys: ScopedCapabilityKey[];
  userAiProvider: UserAiProviderConfig;
  scopedShareSession: ScopedShareSession | null;
  darkCreateColors: DarkCreateColors;
  helpMessages: HelpChatMessage[];
  lockConfig: LockConfig;
  twoFactorConfig: TwoFactorConfig;
  deviceControlConfig: DeviceControlConfig;
  approvalQueue: AppSubmissionItem[];
  adminSupportConfig: AdminSupportConfig;
  creatorUsers: CreatorDirectoryUser[];
  notifications: ModerationNotification[];
  apiConnector: ApiConnectorState;
  authSession: AuthSessionState;
  platformAds: PlatformAdItem[];
  registeredAdTargets: RegisteredAdTarget[];
  blockedAdRules: BlockedAdRules;
  followedCreatorIds: string[];
  adViewerLogs: AdViewerLogEntry[];
  adStatsById: Record<string, AdPerformanceMetrics>;
  dailyGameAppEarnings: Record<string, DailyGameAppEarningEntry>;
  payoutInfo: PayoutInfoConfig;
  referralState: ReferralState;
  withdrawalRequests: WithdrawalRequest[];
  walletDeductedUsd: number;
  adminNormalNotifications: AdminNormalNotificationItem[];
  pendingInviteCodeInput: string | null;
  lastSignedInEmail?: string;
  userReports: UserReportItem[];
  adminTelemetry: AdminTelemetryState;
  premiumConfig: AdminPremiumConfig;
  premiumPaymentRequests: PremiumPaymentRequest[];
  userPaidSubscriptions: Record<string, UserPaidSubscription>;
}

function normalizeStoreCatalog(items: StoreGameItem[]): StoreGameItem[] {
  return items.map((item) => ({
    ...item,
    downloads: typeof item.downloads === 'number' && Number.isFinite(item.downloads) ? Math.max(0, Math.floor(item.downloads)) : 0,
    adminDownloadsBoost:
      typeof item.adminDownloadsBoost === 'number' && Number.isFinite(item.adminDownloadsBoost)
        ? Math.max(0, Math.floor(item.adminDownloadsBoost))
        : 0,
    likes:
      typeof item.likes === 'number' && Number.isFinite(item.likes)
        ? Math.max(0, Math.floor(item.likes))
        : item.id === 'store_cyber_3d'
          ? 1185
          : Math.max(12, Math.round((item.downloads || 10) * 0.45)),
    adminLikesBoost:
      typeof item.adminLikesBoost === 'number' && Number.isFinite(item.adminLikesBoost)
        ? Math.max(0, Math.floor(item.adminLikesBoost))
        : 0,
    likedByUserKeys: Array.isArray(item.likedByUserKeys) ? item.likedByUserKeys : [],
    safetyMeta: createDefaultSafetyMeta(
      item.safetyMeta,
      item.projectData,
      item.screenshots,
      item.logoUrl,
      item.mode,
      item.id
    ),
    views: typeof item.views === 'number' ? item.views : Math.max(item.downloads * 3, 120),
    comments: Array.isArray(item.comments)
      ? item.comments.map((c) => ({
          ...c,
          likes: typeof c.likes === 'number' && Number.isFinite(c.likes) ? Math.max(0, Math.floor(c.likes)) : 0,
          likedByUserKeys: Array.isArray(c.likedByUserKeys) ? c.likedByUserKeys : [],
        }))
      : [],
  }));
}

function normalizeCreatorUsers(users: CreatorDirectoryUser[]): CreatorDirectoryUser[] {
  return users
    .filter((u) => u.id !== 'creator_maya_g' && u.email?.toLowerCase() !== 'mayadev.studio@gmail.com')
    .map((u) => ({
      ...u,
      userAppId: u.userAppId || generateUserAppId(),
      accountStatus: u.accountStatus ?? 'active',
      followerCount: typeof u.followerCount === 'number' ? u.followerCount : 0,
      uploadedApps: Array.isArray(u.uploadedApps) ? u.uploadedApps : [],
    }));
}

function normalizePlatformAds(
  items: PlatformAdItem[],
  fallbackAppId: string,
  fallbackEmail: string
): PlatformAdItem[] {
  return items.map((a) => ({
    ...a,
    adId20: a.adId20 && a.adId20.length === 20 ? a.adId20 : generateUniqueAdId20(),
    userAppId: a.userAppId || fallbackAppId,
    projectId: a.projectId || 'home_featured',
    creatorEmail: a.creatorEmail || fallbackEmail,
    sourceRole: a.sourceRole || 'user',
    format: a.format || 'banner',
  }));
}

function ensureProjectAdWidgetIds(
  projectData: ProjectData,
  projectId: string,
  userAppId: string,
  creatorEmail: string
): ProjectData {
  for (const sc of projectData.scenes) {
    for (const obj of sc.objects) {
      if (obj.type !== 'ad_widget' || !obj.adConfig) continue;
      if (!obj.adConfig.adId20 || obj.adConfig.adId20.length !== 20) {
        obj.adConfig.adId20 = generateUniqueAdId20();
      }
      if (!obj.adConfig.userAppId) {
        obj.adConfig.userAppId = userAppId;
      }
      if (!obj.adConfig.projectId) {
        obj.adConfig.projectId = projectId;
      }
      if (!obj.adConfig.creatorEmail && creatorEmail) {
        obj.adConfig.creatorEmail = creatorEmail;
      }
    }
  }
  return projectData;
}

function loadPlatformState(): PersistedPlatformShape {
  const seed = createSeedProjectsAndStore();
  const seedUsers = createSeedCreatorUsers();
  const defaults: PersistedPlatformShape = {
    projects: [],
    storeCatalog: seed.storeCatalog,
    storeBannerAds: createSeedStoreBannerAds(),
    activeProjectId: null,
    creatorProfile: { ...DEFAULT_CREATOR_PROFILE, accountStatus: 'active' },
    youtubeAccount: DEFAULT_YOUTUBE_ACCOUNT,
    scopedApiKeys: [],
    userAiProvider: DEFAULT_USER_AI_PROVIDER,
    scopedShareSession: null,
    darkCreateColors: DEFAULT_DARK_CREATE_COLORS,
    helpMessages: DEFAULT_HELP_MESSAGES,
    lockConfig: DEFAULT_LOCK_CONFIG,
    twoFactorConfig: DEFAULT_TWO_FACTOR_CONFIG,
    deviceControlConfig: DEFAULT_DEVICE_CONTROL_CONFIG,
    approvalQueue: [],
    adminSupportConfig: DEFAULT_ADMIN_SUPPORT_CONFIG,
    creatorUsers: seedUsers,
    notifications: [],
    apiConnector: DEFAULT_API_CONNECTOR,
    authSession: DEFAULT_AUTH_SESSION,
    platformAds: createSeedShowcaseHomeAds(),
    registeredAdTargets: [],
    blockedAdRules: { ...DEFAULT_BLOCKED_AD_RULES },
    followedCreatorIds: [],
    adViewerLogs: [],
    adStatsById: {},
    dailyGameAppEarnings: {},
    payoutInfo: { ...DEFAULT_PAYOUT_INFO },
    referralState: createDefaultReferralState(),
    withdrawalRequests: [],
    walletDeductedUsd: 0,
    adminNormalNotifications: [],
    pendingInviteCodeInput: null,
    lastSignedInEmail: '',
    userReports: [],
    adminTelemetry: createDefaultAdminTelemetry(),
    premiumConfig: createDefaultAdminPremiumConfig(),
    premiumPaymentRequests: [],
    userPaidSubscriptions: {},
  };

  try {
    const raw = localStorage.getItem(PLATFORM_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedPlatformShape>;

    const parsedAuthSession: AuthSessionState = {
      ...DEFAULT_AUTH_SESSION,
      ...(parsed.authSession || {}),
    };

    const projects =
      parsedAuthSession.signedIn && Array.isArray(parsed.projects) ? parsed.projects : [];
    const storeCatalog =
      Array.isArray(parsed.storeCatalog) && parsed.storeCatalog.length > 0
        ? normalizeStoreCatalog(parsed.storeCatalog)
        : seed.storeCatalog;
    const activeProjectId =
      projects.find((p) => p.id === parsed.activeProjectId)?.id ?? projects[0]?.id ?? null;

    // Preserve user custom colors if saved, while keeping Golden defaults for older untouched defaults
    const mergedColors = { ...DEFAULT_DARK_CREATE_COLORS, ...(parsed.darkCreateColors || {}) };
    if (
      parsed.darkCreateColors &&
      parsed.darkCreateColors.appNameColor === '#FFFFFF' &&
      parsed.darkCreateColors.systemColor === '#3B82F6'
    ) {
      mergedColors.appNameColor = DEFAULT_DARK_CREATE_COLORS.appNameColor;
      mergedColors.systemColor = DEFAULT_DARK_CREATE_COLORS.systemColor;
      mergedColors.profileColor = DEFAULT_DARK_CREATE_COLORS.profileColor;
    }

    const parsedCreatorProfile: CreatorProfile = parsedAuthSession.signedIn
      ? {
          ...DEFAULT_CREATOR_PROFILE,
          accountStatus: 'active',
          ...(parsed.creatorProfile || {}),
        }
      : {
          ...DEFAULT_CREATOR_PROFILE,
          accountStatus: 'active',
        };

    const storeBannerAds =
      Array.isArray(parsed.storeBannerAds) && parsed.storeBannerAds.length > 0
        ? parsed.storeBannerAds
        : createSeedStoreBannerAds();

    return {
      projects,
      storeCatalog,
      storeBannerAds,
      activeProjectId,
      creatorProfile: parsedCreatorProfile,
      youtubeAccount: { ...DEFAULT_YOUTUBE_ACCOUNT, ...(parsed.youtubeAccount || {}) },
      scopedApiKeys: Array.isArray(parsed.scopedApiKeys) ? parsed.scopedApiKeys : [],
      userAiProvider: { ...DEFAULT_USER_AI_PROVIDER, ...(parsed.userAiProvider || {}) },
      scopedShareSession: parsed.scopedShareSession ?? null,
      darkCreateColors: mergedColors,
      helpMessages:
        Array.isArray(parsed.helpMessages) && parsed.helpMessages.length > 0
          ? parsed.helpMessages
          : DEFAULT_HELP_MESSAGES,
      lockConfig: { ...DEFAULT_LOCK_CONFIG, ...(parsed.lockConfig || {}) },
      twoFactorConfig: {
        ...DEFAULT_TWO_FACTOR_CONFIG,
        ...(parsed.twoFactorConfig || {}),
        idPhotos: Array.isArray(parsed.twoFactorConfig?.idPhotos)
          ? parsed.twoFactorConfig.idPhotos
          : [],
      },
      deviceControlConfig: {
        ...DEFAULT_DEVICE_CONTROL_CONFIG,
        ...(parsed.deviceControlConfig || {}),
      },
      approvalQueue: Array.isArray(parsed.approvalQueue) ? parsed.approvalQueue : [],
      adminSupportConfig: {
        ...DEFAULT_ADMIN_SUPPORT_CONFIG,
        ...(parsed.adminSupportConfig || {}),
        socials: {
          ...DEFAULT_ADMIN_SUPPORT_CONFIG.socials,
          ...(parsed.adminSupportConfig?.socials || {}),
        },
      },
      creatorUsers:
        Array.isArray(parsed.creatorUsers) && parsed.creatorUsers.length > 0
          ? normalizeCreatorUsers(parsed.creatorUsers)
          : seedUsers,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      apiConnector: {
        ...DEFAULT_API_CONNECTOR,
        ...(parsed.apiConnector || {}),
      },
      authSession: parsedAuthSession,
      platformAds: ensureShowcaseHomeAds(
        Array.isArray(parsed.platformAds)
          ? normalizePlatformAds(
              parsed.platformAds,
              parsedCreatorProfile.userAppId || DEFAULT_CREATOR_PROFILE.userAppId || 'DCAPP_PRIMARY01',
              parsedCreatorProfile.email || ''
            )
          : []
      ),
      registeredAdTargets: Array.isArray(parsed.registeredAdTargets)
        ? parsed.registeredAdTargets
        : [],
      blockedAdRules: {
        adIds: Array.isArray(parsed.blockedAdRules?.adIds) ? parsed.blockedAdRules.adIds : [],
        appIds: Array.isArray(parsed.blockedAdRules?.appIds) ? parsed.blockedAdRules.appIds : [],
        projectIds: Array.isArray(parsed.blockedAdRules?.projectIds)
          ? parsed.blockedAdRules.projectIds
          : [],
        emails: Array.isArray(parsed.blockedAdRules?.emails) ? parsed.blockedAdRules.emails : [],
      },
      followedCreatorIds: Array.isArray(parsed.followedCreatorIds) ? parsed.followedCreatorIds : [],
      adViewerLogs: Array.isArray(parsed.adViewerLogs) ? parsed.adViewerLogs.slice(0, 250) : [],
      adStatsById:
        parsed.adStatsById && typeof parsed.adStatsById === 'object' && !Array.isArray(parsed.adStatsById)
          ? parsed.adStatsById
          : {},
      dailyGameAppEarnings:
        parsed.dailyGameAppEarnings &&
        typeof parsed.dailyGameAppEarnings === 'object' &&
        !Array.isArray(parsed.dailyGameAppEarnings)
          ? parsed.dailyGameAppEarnings
          : {},
      payoutInfo: {
        ...DEFAULT_PAYOUT_INFO,
        ...(parsed.payoutInfo || {}),
      },
      referralState:
        parsed.referralState && typeof parsed.referralState === 'object'
          ? {
              inviteCode:
                typeof parsed.referralState.inviteCode === 'string' &&
                parsed.referralState.inviteCode.trim()
                  ? parsed.referralState.inviteCode.trim().toUpperCase()
                  : generateUserInviteCode(),
              referredByCode: parsed.referralState.referredByCode ?? null,
              invitedCount:
                typeof parsed.referralState.invitedCount === 'number'
                  ? Math.max(0, parsed.referralState.invitedCount)
                  : 0,
              bonusEarnedUsd:
                typeof parsed.referralState.bonusEarnedUsd === 'number'
                  ? Math.max(0, parsed.referralState.bonusEarnedUsd)
                  : 0,
              commissionEarnedUsd:
                typeof parsed.referralState.commissionEarnedUsd === 'number'
                  ? Math.max(0, parsed.referralState.commissionEarnedUsd)
                  : 0,
              invitedMembers: Array.isArray(parsed.referralState.invitedMembers)
                ? parsed.referralState.invitedMembers.slice(0, 200)
                : [],
            }
          : createDefaultReferralState(),
      withdrawalRequests: Array.isArray(parsed.withdrawalRequests)
        ? parsed.withdrawalRequests.slice(0, 100)
        : [],
      walletDeductedUsd:
        typeof parsed.walletDeductedUsd === 'number' && Number.isFinite(parsed.walletDeductedUsd)
          ? Math.max(0, parsed.walletDeductedUsd)
          : 0,
      adminNormalNotifications: Array.isArray(parsed.adminNormalNotifications)
        ? parsed.adminNormalNotifications.slice(0, 100)
        : [],
      pendingInviteCodeInput:
        typeof parsed.pendingInviteCodeInput === 'string' ? parsed.pendingInviteCodeInput : null,
      lastSignedInEmail:
        typeof parsed.lastSignedInEmail === 'string' ? parsed.lastSignedInEmail : '',
      userReports: Array.isArray(parsed.userReports)
        ? parsed.userReports.filter((r) => r && r.id && r.reason).slice(0, 200)
        : [],
      adminTelemetry: normalizeAdminTelemetry(parsed.adminTelemetry),
      premiumConfig: normalizeAdminPremiumConfig(parsed.premiumConfig),
      premiumPaymentRequests: Array.isArray(parsed.premiumPaymentRequests)
        ? parsed.premiumPaymentRequests.slice(0, 200)
        : [],
      userPaidSubscriptions:
        parsed.userPaidSubscriptions &&
        typeof parsed.userPaidSubscriptions === 'object' &&
        !Array.isArray(parsed.userPaidSubscriptions)
          ? parsed.userPaidSubscriptions
          : {},
    };
  } catch {
    return defaults;
  }
}

const CLIENT_WRITE_ID = `dcw_${Math.random().toString(36).slice(2, 10)}`;
let workspaceSyncTimer: number | null = null;
let workspaceRealtimeUnsub: (() => void) | null = null;
let telemetrySyncTimer: number | null = null;
let adminTelemetryUnsub: (() => void) | null = null;
let adminReportsUnsub: (() => void) | null = null;

function broadcastRealtimeTelemetryUpdate(kind: 'telemetry' | 'reports') {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('dark_create_realtime_v1');
      ch.postMessage({ kind, clientWriteId: CLIENT_WRITE_ID, ts: Date.now() });
      ch.close();
    }
  } catch {
    // Safe fallback if BroadcastChannel is unavailable
  }
}

function scheduleAdminTelemetrySync(state: PersistedPlatformShape) {
  try {
    const decoded = readConvertedConnector(state.apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) return;

    if (telemetrySyncTimer !== null) {
      window.clearTimeout(telemetrySyncTimer);
    }
    telemetrySyncTimer = window.setTimeout(() => {
      telemetrySyncTimer = null;
      try {
        void saveAdminTelemetryToFirebase(cfg, state.adminTelemetry, CLIENT_WRITE_ID);
      } catch {
        // Safe non-fatal fallback
      }
    }, 600);
  } catch {
    // Safe fallback
  }
}

function scheduleFirebaseWorkspaceSync(state: PersistedPlatformShape) {
  try {
    if (!state.authSession?.signedIn) return;
    const decoded = readConvertedConnector(state.apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) return;

    if (workspaceSyncTimer !== null) {
      window.clearTimeout(workspaceSyncTimer);
    }
    workspaceSyncTimer = window.setTimeout(() => {
      workspaceSyncTimer = null;
      try {
        const ownerId = resolveFirebaseOwnerId(state.creatorProfile, state.authSession);
        const ownerEmail = (state.authSession.email || state.creatorProfile.email || '')
          .trim()
          .toLowerCase();
        const snapshot: FirebaseUserWorkspaceSnapshot = {
          ownerId,
          email: ownerEmail,
          creatorProfile: state.creatorProfile,
          projects: state.projects,
          platformAds: state.platformAds,
          registeredAdTargets: state.registeredAdTargets,
          adViewerLogs: state.adViewerLogs,
          adStatsById: state.adStatsById,
          dailyGameAppEarnings: state.dailyGameAppEarnings,
          payoutInfo: state.payoutInfo,
          referralState: state.referralState,
          withdrawalRequests: state.withdrawalRequests,
          walletDeductedUsd: state.walletDeductedUsd,
          notifications: state.notifications,
          updatedAt: new Date().toISOString(),
          clientWriteId: CLIENT_WRITE_ID,
        };
        void saveUserWorkspaceToFirebase(cfg, ownerId, snapshot);
      } catch {
        // Safe non-fatal fallback
      }
    }, 450);
  } catch {
    // Safe fallback
  }
}

const USER_WORKSPACE_STORAGE_PREFIX = 'dark_create_user_workspace_v1_';

interface LocalUserWorkspaceSnapshot {
  email: string;
  creatorProfile: CreatorProfile;
  projects: PlatformProject[];
  activeProjectId: string | null;
  platformAds: PlatformAdItem[];
  registeredAdTargets: RegisteredAdTarget[];
  adViewerLogs: AdViewerLogEntry[];
  adStatsById: Record<string, AdPerformanceMetrics>;
  dailyGameAppEarnings: Record<string, DailyGameAppEarningEntry>;
  payoutInfo: PayoutInfoConfig;
  referralState: ReferralState;
  withdrawalRequests: WithdrawalRequest[];
  walletDeductedUsd: number;
  scopedApiKeys: ScopedCapabilityKey[];
  followedCreatorIds: string[];
  twoFactorConfig: TwoFactorConfig;
}

function saveLocalUserWorkspaceSnapshot(state: PersistedPlatformShape): void {
  try {
    if (!state.authSession?.signedIn) return;
    const cleanEmail = (state.authSession.email || state.creatorProfile.email || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) return;
    const userOwnedAds = state.platformAds.filter(
      (a) => a.userAppId !== 'DCAPP_SHOWCASE_HOME'
    );
    const snapshot: LocalUserWorkspaceSnapshot = {
      email: cleanEmail,
      creatorProfile: state.creatorProfile,
      projects: state.projects,
      activeProjectId: state.activeProjectId,
      platformAds: userOwnedAds,
      registeredAdTargets: state.registeredAdTargets,
      adViewerLogs: state.adViewerLogs,
      adStatsById: state.adStatsById,
      dailyGameAppEarnings: state.dailyGameAppEarnings,
      payoutInfo: state.payoutInfo,
      referralState: state.referralState,
      withdrawalRequests: state.withdrawalRequests,
      walletDeductedUsd: state.walletDeductedUsd,
      scopedApiKeys: state.scopedApiKeys,
      followedCreatorIds: state.followedCreatorIds,
      twoFactorConfig: state.twoFactorConfig,
    };
    localStorage.setItem(
      `${USER_WORKSPACE_STORAGE_PREFIX}${cleanEmail}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota errors safely
  }
}

function loadLocalUserWorkspaceSnapshot(email: string): LocalUserWorkspaceSnapshot | null {
  try {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    const raw = localStorage.getItem(`${USER_WORKSPACE_STORAGE_PREFIX}${cleanEmail}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalUserWorkspaceSnapshot;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function persistPlatform(state: PersistedPlatformShape) {
  try {
    localStorage.setItem(PLATFORM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Fallback if uploaded video data URL exceeds localStorage quota
    try {
      const compactAds = state.platformAds.map((ad) => ({
        ...ad,
        videoUrl: ad.videoUrl && ad.videoUrl.length > 300000 ? undefined : ad.videoUrl,
      }));
      localStorage.setItem(
        PLATFORM_STORAGE_KEY,
        JSON.stringify({ ...state, platformAds: compactAds })
      );
    } catch (err) {
      console.warn('Could not persist Dark Create platform state:', err);
    }
  }
  saveLocalUserWorkspaceSnapshot(state);
  scheduleFirebaseWorkspaceSync(state);
}

function createCapabilityToken(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `dc_cap_${hex}`;
}

interface PlatformStoreState extends PersistedPlatformShape {
  setActiveProjectId: (id: string | null) => void;
  updateCreatorProfile: (patch: Partial<CreatorProfile>) => void;
  updateYouTubeAccount: (patch: Partial<YouTubeAccountConfig>) => void;
  setProjectVisibility: (id: string, visibility: 'private' | 'public') => void;
  createProject: (input: {
    appName: string;
    gameName: string;
    description: string;
    mode: SceneType;
    orientation?: ProjectOrientation;
    logoUrl: string;
    screenshots: string[];
    safetyMeta?: Partial<AppSafetyAndDisclosureMeta>;
  }) => PlatformProject;
  createProjectFromTemplate: (templateId: string) => PlatformProject | null;
  updateProjectMeta: (
    id: string,
    patch: Partial<
      Pick<
        PlatformProject,
        | 'appName'
        | 'gameName'
        | 'description'
        | 'mode'
        | 'orientation'
        | 'logoUrl'
        | 'screenshots'
        | 'safetyMeta'
        | 'visibility'
      >
    >
  ) => void;
  saveProjectScenes: (id: string, projectData: ProjectData) => void;
  deleteProject: (id: string) => void;
  publishProjectToStore: (id: string) => StoreGameItem | null;
  unpublishProjectFromStore: (id: string) => void;
  updatePublishedProject: (
    id: string
  ) => { storeItem: StoreGameItem; apkVersionCode: number; apkVersionName: string } | null;
  downloadStoreGameToProjects: (storeId: string) => PlatformProject | null;
  restoreProjectFromPhoneBackup: (project: PlatformProject) => PlatformProject;
  applyMorningAnalyticsSyncData: (payload: {
    dateKey: string;
    activeBuildJobsCount?: number;
    totalServerChunksSaved?: number;
    refreshedAt?: string;
  }) => void;

  // Store stats, likes, comments, Store Banner Ads & Admin Boost Control
  incrementStoreViews: (storeId: string) => void;
  incrementStoreDownloads: (storeIdOrSourceProjectId: string) => void;
  addStoreComment: (storeId: string, text: string, authorName?: string) => PublishedAppComment | null;
  toggleStoreAppLike: (
    storeId: string
  ) => { liked: boolean; realTimeLikes: number; totalLikes: number } | null;
  toggleStoreCommentLike: (
    storeId: string,
    commentId: string
  ) => { liked: boolean; likes: number } | null;
  setAdminStoreAppBoost: (
    storeId: string,
    patch: { adminLikesBoost?: number; adminDownloadsBoost?: number }
  ) => void;
  addStoreBannerAd: (input: {
    title: string;
    description: string;
    mediaType: 'photo' | 'video';
    mediaUrl: string;
    linkedAppId: string;
    linkedAppName: string;
    linkedAppLogoUrl: string;
  }) => StoreBannerAdItem;
  deleteStoreBannerAd: (adId: string) => void;

  // Scoped Capability Keys (starts at 0), User AI Provider, Share URL, Colors & Help Chat
  generateScopedApiKey: (label?: string) => ScopedCapabilityKey;
  markScopedApiKeyTested: (id: string) => void;
  revokeScopedApiKey: (id: string) => void;
  updateUserAiProvider: (patch: Partial<UserAiProviderConfig>) => void;
  generateScopedShareSession: (
    sharedItems: ScopedShareSession['sharedItems'],
    aiUsageSeconds: number
  ) => ScopedShareSession;
  updateDarkCreateColors: (patch: Partial<DarkCreateColors>) => void;
  resetDarkCreateColors: () => void;
  sendHelpMessage: (text: string, sender: 'creator' | 'admin') => HelpChatMessage | null;
  pinHelpMessage: (id: string) => void;
  unpinHelpMessage: (id: string) => void;
  markHelpMessageAdminChecked: (id: string) => void;

  // Locks, 2FA, Device Control, AI Pre-Check Approval Pipeline & Admin File Actions
  setLockConfig: (patch: Partial<LockConfig>) => void;
  clearLockTarget: (target: 'app' | 'profile' | 'both') => void;
  updateTwoFactorConfig: (patch: Partial<TwoFactorConfig>) => void;
  updateDeviceControlConfig: (patch: Partial<DeviceControlConfig>) => void;
  submitProjectForPublish: (
    id: string
  ) => Promise<{
    status: 'testing' | 'auto_declined';
    submission: AppSubmissionItem;
    reason: string;
  } | null>;
  acceptAppSubmission: (submissionId: string) => StoreGameItem | null;
  declineAppSubmission: (submissionId: string, reason?: string) => void;
  updateAdminSupportConfig: (patch: {
    supportGmail?: string;
    socials?: Partial<AdminSupportConfig['socials']>;
  }) => void;
  verifyUserIdInAdmin: (userId: string, status: 'verified' | 'unverified') => void;

  // App & Profile Moderation (Ban/Unban/Remove/Recover) + Notifications
  banApp: (projectId: string, reason: string) => void;
  unbanApp: (projectId: string, reason: string) => void;
  banUserProfile: (userId: string, reason: string) => void;
  unbanUserProfile: (userId: string, reason: string) => void;
  removeUserProfile: (userId: string, reason?: string) => void;
  recoverUserProfile: (userId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  // Admin File API Connector (Converted DC_ENC_v1 Storage) & Multi-Provider Auth Session
  firebaseRuntime: {
    initialized: boolean;
    connected: boolean;
    syncing: boolean;
    projectId: string | null;
    authDomain: string | null;
    authDomainSource: 'manual' | 'auto_config' | 'derived_project_id' | 'env' | 'none';
    storageReady: boolean;
    lastSyncedAt: string | null;
    lastMessage: string | null;
    lastError: string | null;
  };
  firebaseFiles: FirebaseStoredFileRecord[];
  activateFirebaseFromConnector: () => Promise<boolean>;
  testFirebaseConnectorConnection: () => Promise<FirebaseConnectionCheckResult | null>;
  syncProjectToFirebaseCloud: (projectId: string) => Promise<boolean>;
  syncAllProjectsToFirebaseCloud: () => Promise<{ synced: number; failed: number; error?: string }>;
  pullProjectsFromFirebaseCloud: () => Promise<{ loaded: number; error?: string }>;
  uploadFileToFirebaseCloud: (file: File) => Promise<FirebaseStoredFileRecord | null>;
  refreshFirebaseFilesCloud: () => Promise<FirebaseStoredFileRecord[]>;
  deleteFirebaseFileCloud: (record: FirebaseStoredFileRecord) => Promise<boolean>;
  saveApiConnector: (raw: {
    npm: string;
    cdn: string;
    config: string;
    generalAuthDomain?: string;
    googleAuthDomain?: string;
    facebookAuthDomain?: string;
    twitterAuthDomain?: string;
    githubAuthDomain?: string;
    generalAuthUrl?: string;
    googleAuthUrl?: string;
    facebookAuthUrl?: string;
    twitterAuthUrl?: string;
    githubAuthUrl?: string;
  }) => ApiConnectorState;
  clearApiConnector: () => void;
  completeProviderLogin: (payload: {
    provider: AuthProviderId;
    name: string;
    email: string;
    avatarUrl?: string;
  }) => void;
  signOutSession: () => void;

  // Home & In-App Sponsored Ads Manager + Create Ads ID + Admin Ads API
  ensureCreatorAppId: () => string;
  registerAdTarget: (input: {
    targetType: AdTargetType;
    name: string;
    linkUrl: string;
    verificationEmail: string;
  }) => { target: RegisteredAdTarget; userAppId: string } | { error: string };
  addPlatformAd: (input: {
    name: string;
    description: string;
    linkUrl: string;
    photoUrl?: string;
    videoUrl?: string;
    format?: AdFormatType;
    sourceRole?: 'user' | 'admin';
    targetType?: AdTargetType;
    projectId?: string;
    userAppId?: string;
    creatorEmail?: string;
  }) => PlatformAdItem;
  togglePlatformAdActive: (id: string) => void;
  deletePlatformAd: (id: string) => void;
  blockAdByScope: (
    scope: 'adId' | 'appId' | 'projectId' | 'email',
    value: string,
    reason?: string
  ) => void;
  unblockAdByScope: (scope: 'adId' | 'appId' | 'projectId' | 'email', value: string) => void;
  toggleBlockPlatformAd: (adId: string, block: boolean, reason?: string) => void;
  deleteUnifiedAd: (record: UnifiedAdminAdRecord) => void;
  toggleFollowCreator: (creatorUserId: string) => boolean;

  // 3-Part Analytics & Monetization Suite Tracking
  recordAdEvent: (input: {
    eventType: 'view' | 'impression' | 'watch' | 'click';
    adId20?: string;
    adName?: string;
    creatorEmail?: string;
    userAppId?: string;
    projectId?: string;
    format?: AdFormatType;
    targetType?: AdTargetType | 'studio_project';
    source: AdTrackingSource;
    watchDurationSec?: number;
    isAdsCode?: boolean;
  }) => void;
  recordAppDownloadEarning: (targetIdOrName?: string) => void;
  recordAppPlaySession: (durationSeconds: number, playerKey?: string) => void;

  // Referral System, Payout Information (PhonePe / PayPal), $100 Min Withdraw & Admin Dual Notifications
  ensureUserInviteCode: () => string;
  captureIncomingInviteCode: (rawPathOrCode: string) => string | null;
  redeemInviteCode: (rawCode: string, joinerName?: string, joinerEmail?: string) => {
    ok: boolean;
    message: string;
  };
  savePayoutInfo: (input: Omit<PayoutInfoConfig, 'saved' | 'updatedAt'>) => {
    ok: boolean;
    error?: string;
  };
  requestWithdrawal: (rawAmount: number) => {
    ok: boolean;
    error?: string;
    request?: WithdrawalRequest;
  };
  approveWithdrawalRequest: (requestId: string) => { ok: boolean; error?: string };
  declineWithdrawalRequest: (requestId: string) => { ok: boolean; error?: string };
  markAdminNormalNotificationRead: (id: string) => void;
  clearAdminNormalNotifications: () => void;

  // Real-time Firebase Workspace Sync & Email/Firebase OTP Notifications
  startFirebaseRealtimeSync: () => void;
  stopFirebaseRealtimeSync: () => void;
  issueEmailOtpNotification: (input: {
    email: string;
    otpCode: string;
    purpose: string;
    createdAt?: string;
    expiresAtMs?: number;
  }) => void;
  markEmailVerifiedState: (email: string, purpose?: string) => Promise<void>;

  // Real-Time Admin Telemetry, Acquisition Tracking & User Reports
  recordPlayerHeartbeat: (
    appName?: string,
    sourceHint?: AcquisitionSourceId,
    elapsedSeconds?: number
  ) => void;
  markCurrentPlayerOffline: () => void;
  recordAcquisitionDownload: (source: AcquisitionSourceId, detailLabel?: string) => void;
  recordAppUninstallSignal: () => void;
  submitUserReport: (input: {
    targetType: 'user' | 'app';
    targetName: string;
    targetId?: string;
    category: string;
    reason: string;
  }) => { ok: boolean; error?: string; report?: UserReportItem };
  updateReportStatus: (reportId: string, status: UserReportItem['status']) => void;
  syncTelemetryFromStorageSnapshot: () => void;
  startAdminRealtimeSync: () => void;
  stopAdminRealtimeSync: () => void;

  // Paid & Free Premium System, Per-Section Admin Toggles, Custom "On Free" Duration & Payment Queue
  togglePremiumSectionLock: (sectionKey: PremiumSectionKey, forceValue?: boolean) => void;
  setAllPremiumSectionLocks: (enabled: boolean) => void;
  updateAdminPremiumPaymentInfo: (patch: {
    adminUpiId?: string;
    adminQrImageUrl?: string;
  }) => { ok: boolean; error?: string };
  activateAdminOnFreeCustomDuration: (input: {
    days: number;
    months: number;
    years: number;
  }) => { ok: boolean; totalDays: number; label: string; error?: string };
  deactivateAdminFreePremium: () => void;
  resetDefaultTwoYearFreePremium: () => void;
  checkAndAutoLockExpiredPremium: () => void;
  submitPremiumPaymentRequest: (input: {
    amountPaid: number;
    userUpiId: string;
    transactionNote?: string;
  }) => { ok: boolean; request?: PremiumPaymentRequest; error?: string };
  acceptPremiumPaymentRequest: (requestId: string) => {
    ok: boolean;
    subscription?: UserPaidSubscription;
    error?: string;
  };
  declinePremiumPaymentRequest: (
    requestId: string,
    declineReason: string
  ) => { ok: boolean; error?: string };
}

const initial = loadPlatformState();

function extractPersistable(s: PlatformStoreState): PersistedPlatformShape {
  return {
    projects: s.projects,
    storeCatalog: s.storeCatalog,
    storeBannerAds: s.storeBannerAds,
    activeProjectId: s.activeProjectId,
    creatorProfile: s.creatorProfile,
    youtubeAccount: s.youtubeAccount,
    scopedApiKeys: s.scopedApiKeys,
    userAiProvider: s.userAiProvider,
    scopedShareSession: s.scopedShareSession,
    darkCreateColors: s.darkCreateColors,
    helpMessages: s.helpMessages,
    lockConfig: s.lockConfig,
    twoFactorConfig: s.twoFactorConfig,
    deviceControlConfig: s.deviceControlConfig,
    approvalQueue: s.approvalQueue,
    adminSupportConfig: s.adminSupportConfig,
    creatorUsers: s.creatorUsers,
    notifications: s.notifications,
    apiConnector: s.apiConnector,
    authSession: s.authSession,
    platformAds: s.platformAds,
    registeredAdTargets: s.registeredAdTargets,
    blockedAdRules: s.blockedAdRules,
    followedCreatorIds: s.followedCreatorIds,
    adViewerLogs: s.adViewerLogs,
    adStatsById: s.adStatsById,
    dailyGameAppEarnings: s.dailyGameAppEarnings,
    payoutInfo: s.payoutInfo,
    referralState: s.referralState,
    withdrawalRequests: s.withdrawalRequests,
    walletDeductedUsd: s.walletDeductedUsd,
    adminNormalNotifications: s.adminNormalNotifications,
    pendingInviteCodeInput: s.pendingInviteCodeInput,
    lastSignedInEmail: s.lastSignedInEmail,
    userReports: s.userReports,
    adminTelemetry: s.adminTelemetry,
    premiumConfig: s.premiumConfig,
    premiumPaymentRequests: s.premiumPaymentRequests,
    userPaidSubscriptions: s.userPaidSubscriptions,
  };
}

function applyOngoingReferralShare(
  state: PlatformStoreState,
  nextAdStatsById: Record<string, AdPerformanceMetrics>,
  nextDailyEarnings: Record<string, DailyGameAppEarningEntry>
): ReferralState | null {
  try {
    const members = state.referralState.invitedMembers;
    if (!members || members.length === 0) return null;

    const before = computeTotalPlatformEarningsUsd({
      adStatsById: state.adStatsById,
      dailyGameAppEarnings: state.dailyGameAppEarnings,
      platformAds: state.platformAds,
      registeredAdTargets: state.registeredAdTargets,
    });
    const after = computeTotalPlatformEarningsUsd({
      adStatsById: nextAdStatsById,
      dailyGameAppEarnings: nextDailyEarnings,
      platformAds: state.platformAds,
      registeredAdTargets: state.registeredAdTargets,
    });

    const delta = after.grossTotalUsd - before.grossTotalUsd;
    if (!Number.isFinite(delta) || delta <= 0) return null;

    const shareDelta = calculateReferralCommission(delta);
    if (!Number.isFinite(shareDelta) || shareDelta <= 0) return null;

    const activeEmail = (state.authSession.email || state.creatorProfile.email || '')
      .trim()
      .toLowerCase();
    const matchIdx = activeEmail
      ? members.findIndex((m) => m.email.toLowerCase() === activeEmail)
      : -1;
    const targetIdx = matchIdx >= 0 ? matchIdx : 0;

    const invitedMembers = members.map((m, idx) =>
      idx === targetIdx
        ? {
            ...m,
            memberEarningsUsd: Number((m.memberEarningsUsd + delta).toFixed(4)),
            commissionEarnedUsd: Number((m.commissionEarnedUsd + shareDelta).toFixed(6)),
          }
        : m
    );

    return {
      ...state.referralState,
      commissionEarnedUsd: Number((state.referralState.commissionEarnedUsd + shareDelta).toFixed(6)),
      invitedMembers,
    };
  } catch {
    return null;
  }
}

export const usePlatformStore = create<PlatformStoreState>((set, get) => ({
  ...initial,
  firebaseRuntime: {
    initialized: false,
    connected: false,
    syncing: false,
    projectId: null,
    authDomain: null,
    authDomainSource: 'none',
    storageReady: false,
    lastSyncedAt: null,
    lastMessage: null,
    lastError: null,
  },
  firebaseFiles: [],

  setActiveProjectId: (activeProjectId) => {
    set({ activeProjectId });
    persistPlatform({ ...extractPersistable(get()), activeProjectId });
  },

  updateCreatorProfile: (patch) => {
    const creatorProfile = { ...get().creatorProfile, ...patch };
    set({ creatorProfile });
    persistPlatform({ ...extractPersistable(get()), creatorProfile });
    const decoded = readConvertedConnector(get().apiConnector);
    if (decoded.firebaseConfig) {
      const ownerId = resolveFirebaseOwnerId(creatorProfile, get().authSession);
      void saveUserProfileToFirebase(
        decoded.firebaseConfig,
        creatorProfile,
        get().authSession,
        ownerId
      ).catch(() => {});
    }
  },

  updateYouTubeAccount: (patch) => {
    const youtubeAccount = { ...get().youtubeAccount, ...patch };
    set({ youtubeAccount });
    persistPlatform({ ...extractPersistable(get()), youtubeAccount });
  },

  setProjectVisibility: (id, visibility) => {
    const now = new Date().toISOString();
    const projects = get().projects.map((p) =>
      p.id === id ? { ...p, visibility, updatedAt: now } : p
    );
    set({ projects });
    persistPlatform({ ...extractPersistable(get()), projects });
  },

  createProject: (input) => {
    const now = new Date().toISOString();
    const resolvedOrientation: ProjectOrientation =
      input.orientation ??
      (input.mode === 'quiz_game' || input.mode === 'create_app' ? 'vertical' : 'horizontal');
    const projectData = makeProjectTemplate(input.mode, input.gameName, resolvedOrientation);
    const id = `dc_proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const cleanScreenshots = input.screenshots.slice(0, 10);
    const cleanLogo = input.logoUrl || GENERATED_2D_ASSETS.heroSprite;
    const safetyMeta = createDefaultSafetyMeta(
      input.safetyMeta,
      projectData,
      cleanScreenshots,
      cleanLogo,
      input.mode,
      id
    );
    const created: PlatformProject = {
      id,
      appName: input.appName.trim() || input.gameName.trim() || 'Untitled App',
      gameName: input.gameName.trim() || input.appName.trim() || 'Untitled Game',
      description: input.description.trim() || 'Built with Dark Create 2D + 3D Studio.',
      mode: input.mode,
      orientation: resolvedOrientation,
      visibility: 'private',
      logoUrl: cleanLogo,
      screenshots: cleanScreenshots,
      safetyMeta,
      createdAt: now,
      updatedAt: now,
      projectData,
    };

    const projects = [created, ...get().projects];
    set({ projects, activeProjectId: created.id });
    persistPlatform({ ...extractPersistable(get()), projects, activeProjectId: created.id });
    void get().syncProjectToFirebaseCloud(created.id);
    void saveLocalPhoneFolderBackupCopy(created);
    return created;
  },

  createProjectFromTemplate: (templateId) => {
    const { meta, projectData } = buildProjectFromStarterTemplate(templateId);
    const now = new Date().toISOString();
    const resolvedOrientation: ProjectOrientation =
      projectData.defaultOrientation ??
      (meta.mode === 'quiz_game' || meta.mode === 'create_app' ? 'vertical' : 'horizontal');
    projectData.defaultOrientation = resolvedOrientation;
    const id = `dc_proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const shots = [GENERATED_2D_ASSETS.arenaBackdrop, meta.logoUrl];
    const safetyMeta = createDefaultSafetyMeta(
      undefined,
      projectData,
      shots,
      meta.logoUrl,
      meta.mode,
      id
    );
    const created: PlatformProject = {
      id,
      appName: meta.title,
      gameName: meta.title,
      description: meta.subtitle,
      mode: meta.mode,
      orientation: resolvedOrientation,
      visibility: 'private',
      logoUrl: meta.logoUrl,
      screenshots: shots,
      safetyMeta,
      createdAt: now,
      updatedAt: now,
      projectData,
    };

    const projects = [created, ...get().projects];
    set({ projects, activeProjectId: created.id });
    persistPlatform({ ...extractPersistable(get()), projects, activeProjectId: created.id });
    void get().syncProjectToFirebaseCloud(created.id);
    void saveLocalPhoneFolderBackupCopy(created);
    return created;
  },

  updateProjectMeta: (id, patch) => {
    const now = new Date().toISOString();
    const projects = get().projects.map((p) => {
      if (p.id !== id) return p;
      const updatedName = patch.gameName ?? p.gameName;
      const nextOrientation = patch.orientation ?? p.orientation ?? p.projectData.defaultOrientation;
      const nextAspectRatio: '16:9' | '9:16' = nextOrientation === 'vertical' ? '9:16' : '16:9';
      const nextCustomAspect: [number, number] = nextOrientation === 'vertical' ? [9, 16] : [16, 9];
      const nextScreenshots = patch.screenshots ? patch.screenshots.slice(0, 10) : p.screenshots;
      const nextLogo = patch.logoUrl ?? p.logoUrl;
      const nextMode = patch.mode ?? p.mode;
      const nextSafetyMeta = createDefaultSafetyMeta(
        { ...(p.safetyMeta || {}), ...(patch.safetyMeta || {}) },
        p.projectData,
        nextScreenshots,
        nextLogo,
        nextMode,
        p.id
      );
      return {
        ...p,
        ...patch,
        orientation: nextOrientation,
        screenshots: nextScreenshots,
        safetyMeta: nextSafetyMeta,
        updatedAt: now,
        projectData: {
          ...p.projectData,
          defaultOrientation: nextOrientation,
          scenes: patch.orientation
            ? p.projectData.scenes.map((sc) => ({
                ...sc,
                aspectRatio: nextAspectRatio,
                customAspect: nextCustomAspect,
              }))
            : p.projectData.scenes,
          name: updatedName.replace(/\s+/g, '_') || p.projectData.name,
        },
      };
    });

    // If this project is already published in storeCatalog, also keep its Store listing metadata in sync
    const updatedProj = projects.find((p) => p.id === id);
    const storeCatalog =
      updatedProj && updatedProj.publishedStoreId
        ? get().storeCatalog.map((s) =>
            s.id === updatedProj.publishedStoreId || s.sourceProjectId === id
              ? {
                  ...s,
                  appName: updatedProj.appName,
                  gameName: updatedProj.gameName,
                  description: updatedProj.description,
                  mode: updatedProj.mode,
                  orientation: updatedProj.orientation,
                  logoUrl: updatedProj.logoUrl,
                  screenshots: updatedProj.screenshots,
                  safetyMeta: updatedProj.safetyMeta,
                  updatedAt: now,
                }
              : s
          )
        : get().storeCatalog;

    set({ projects, storeCatalog });
    persistPlatform({ ...extractPersistable(get()), projects, storeCatalog });
    void get().syncProjectToFirebaseCloud(id);
    if (updatedProj) {
      void saveLocalPhoneFolderBackupCopy(updatedProj);
    }
  },

  saveProjectScenes: (id, projectData) => {
    const now = new Date().toISOString();
    const userAppId = get().creatorProfile.userAppId || generateUserAppId();
    const creatorEmail = get().creatorProfile.email || get().authSession.email || '';
    const cloned = ensureProjectAdWidgetIds(
      structuredClone(projectData),
      id,
      userAppId,
      creatorEmail
    );
    const projects = get().projects.map((p) =>
      p.id === id
        ? {
            ...p,
            gameName: cloned.name.replace(/_/g, ' ') || p.gameName,
            updatedAt: now,
            projectData: cloned,
          }
        : p
    );
    set({ projects });
    persistPlatform({ ...extractPersistable(get()), projects });
    void get().syncProjectToFirebaseCloud(id);
    const savedProj = projects.find((p) => p.id === id);
    if (savedProj) {
      void saveLocalPhoneFolderBackupCopy(savedProj);
    }
  },

  deleteProject: (id) => {
    const projects = get().projects.filter((p) => p.id !== id);
    const activeProjectId =
      get().activeProjectId === id ? projects[0]?.id ?? null : get().activeProjectId;
    set({ projects, activeProjectId });
    persistPlatform({ ...extractPersistable(get()), projects, activeProjectId });
    const decoded = readConvertedConnector(get().apiConnector);
    if (decoded.firebaseConfig) {
      const ownerId = resolveFirebaseOwnerId(get().creatorProfile, get().authSession);
      void deleteProjectFromFirebase(decoded.firebaseConfig, id, ownerId).catch(() => {});
    }
  },

  publishProjectToStore: (id) => {
    const proj = get().projects.find((p) => p.id === id);
    if (!proj) return null;
    const now = new Date().toISOString();
    const existingStoreId = proj.publishedStoreId;
    const storeId = existingStoreId || `store_${proj.id}`;
    const prevStore = existingStoreId
      ? get().storeCatalog.find((s) => s.id === existingStoreId)
      : undefined;
    const { creatorProfile } = get();
    const safetyMeta = createDefaultSafetyMeta(
      proj.safetyMeta ?? prevStore?.safetyMeta,
      proj.projectData,
      proj.screenshots,
      proj.logoUrl,
      proj.mode,
      storeId
    );

    const entry: StoreGameItem = {
      id: storeId,
      sourceProjectId: proj.id,
      appName: proj.appName,
      gameName: proj.gameName,
      author: creatorProfile.name || 'Dark Create Creator',
      description: proj.description,
      mode: proj.mode,
      orientation: proj.orientation ?? proj.projectData.defaultOrientation ?? 'horizontal',
      logoUrl: proj.logoUrl,
      screenshots: proj.screenshots.slice(0, 10),
      safetyMeta,
      downloads: prevStore?.downloads ?? 1,
      adminDownloadsBoost: prevStore?.adminDownloadsBoost ?? 0,
      likes: prevStore?.likes ?? 0,
      adminLikesBoost: prevStore?.adminLikesBoost ?? 0,
      likedByUserKeys: prevStore?.likedByUserKeys ?? [],
      views: prevStore?.views ?? 1,
      comments: prevStore?.comments ?? [],
      version: proj.projectData.version || '1.0.0',
      updatedAt: now,
      projectData: structuredClone(proj.projectData),
    };

    const storeCatalog = existingStoreId
      ? get().storeCatalog.map((s) => (s.id === existingStoreId ? entry : s))
      : [entry, ...get().storeCatalog];

    const projects = get().projects.map((p) =>
      p.id === id
        ? {
            ...p,
            publishedStoreId: storeId,
            safetyMeta,
            visibility: 'public' as const,
            updatedAt: now,
          }
        : p
    );

    set({ projects, storeCatalog });
    persistPlatform({ ...extractPersistable(get()), projects, storeCatalog });
    return entry;
  },

  unpublishProjectFromStore: (id) => {
    const proj = get().projects.find((p) => p.id === id);
    if (!proj) return;
    const now = new Date().toISOString();
    const storeId = proj.publishedStoreId;
    const storeCatalog = storeId
      ? get().storeCatalog.filter((s) => s.id !== storeId)
      : get().storeCatalog;
    const projects = get().projects.map((p) =>
      p.id === id
        ? { ...p, publishedStoreId: undefined, visibility: 'private' as const, updatedAt: now }
        : p
    );
    set({ projects, storeCatalog });
    persistPlatform({ ...extractPersistable(get()), projects, storeCatalog });
  },

  updatePublishedProject: (id) => {
    const proj = get().projects.find((p) => p.id === id);
    if (!proj) return null;
    const now = new Date().toISOString();
    const prevCode = proj.apkVersionCode ?? 1;
    const nextCode = prevCode + 1;
    const baseVer = proj.apkVersionName || proj.projectData.version || '1.0.0';
    const parts = baseVer.split('.').map((n) => parseInt(n, 10) || 0);
    while (parts.length < 3) parts.push(0);
    const nextVersionName = `${parts[0]}.${parts[1]}.${parts[2] + 1}`;

    const storeId = proj.publishedStoreId || `store_${proj.id}`;
    const existingStore = get().storeCatalog.find((s) => s.id === storeId);
    const { creatorProfile } = get();

    const clonedProjectData = structuredClone(proj.projectData);
    clonedProjectData.version = nextVersionName;
    const safetyMeta = createDefaultSafetyMeta(
      proj.safetyMeta ?? existingStore?.safetyMeta,
      clonedProjectData,
      proj.screenshots,
      proj.logoUrl,
      proj.mode,
      storeId
    );

    const updatedStoreItem: StoreGameItem = {
      id: storeId,
      sourceProjectId: proj.id,
      appName: proj.appName,
      gameName: proj.gameName,
      author: creatorProfile.name || existingStore?.author || 'Dark Create Creator',
      description: proj.description,
      mode: proj.mode,
      orientation: proj.orientation ?? proj.projectData.defaultOrientation ?? 'horizontal',
      logoUrl: proj.logoUrl,
      screenshots: proj.screenshots.slice(0, 10),
      safetyMeta,
      downloads: existingStore?.downloads ?? 1,
      adminDownloadsBoost: existingStore?.adminDownloadsBoost ?? 0,
      likes: existingStore?.likes ?? 0,
      adminLikesBoost: existingStore?.adminLikesBoost ?? 0,
      likedByUserKeys: existingStore?.likedByUserKeys ?? [],
      views: existingStore?.views ?? 1,
      comments: existingStore?.comments ?? [],
      version: nextVersionName,
      versionCode: nextCode,
      updatedAt: now,
      projectData: structuredClone(clonedProjectData),
    };

    const storeCatalog = existingStore
      ? get().storeCatalog.map((s) => (s.id === storeId ? updatedStoreItem : s))
      : [updatedStoreItem, ...get().storeCatalog];

    const projects = get().projects.map((p) =>
      p.id === id
        ? {
            ...p,
            publishedStoreId: storeId,
            safetyMeta,
            visibility: 'public' as const,
            apkVersionCode: nextCode,
            apkVersionName: nextVersionName,
            updatedAt: now,
            projectData: clonedProjectData,
          }
        : p
    );

    set({ projects, storeCatalog });
    persistPlatform({ ...extractPersistable(get()), projects, storeCatalog });
    return {
      storeItem: updatedStoreItem,
      apkVersionCode: nextCode,
      apkVersionName: nextVersionName,
    };
  },

  downloadStoreGameToProjects: (storeId) => {
    const game = get().storeCatalog.find((s) => s.id === storeId);
    if (!game) return null;
    const now = new Date().toISOString();
    const clonedData = structuredClone(game.projectData);
    clonedData.id = `proj_${Date.now().toString(36)}`;

    const installed: PlatformProject = {
      id: `dc_proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      appName: game.appName,
      gameName: `${game.gameName}`,
      description: game.description,
      mode: game.mode,
      orientation: game.orientation ?? clonedData.defaultOrientation ?? 'horizontal',
      visibility: 'private',
      logoUrl: game.logoUrl,
      screenshots: [...game.screenshots].slice(0, 10),
      safetyMeta: game.safetyMeta,
      createdAt: now,
      updatedAt: now,
      projectData: clonedData,
    };

    const projects = [installed, ...get().projects];
    const storeCatalog = get().storeCatalog.map((s) =>
      s.id === storeId ? { ...s, downloads: s.downloads + 1 } : s
    );

    set({ projects, storeCatalog, activeProjectId: installed.id });
    persistPlatform({ ...extractPersistable(get()), projects, storeCatalog, activeProjectId: installed.id });
    void saveLocalPhoneFolderBackupCopy(installed);
    return installed;
  },

  restoreProjectFromPhoneBackup: (project) => {
    const now = new Date().toISOString();
    const restored: PlatformProject = {
      ...structuredClone(project),
      updatedAt: now,
    };
    const existingIdx = get().projects.findIndex((p) => p.id === restored.id);
    const projects =
      existingIdx >= 0
        ? get().projects.map((p, i) => (i === existingIdx ? restored : p))
        : [restored, ...get().projects];

    set({ projects, activeProjectId: restored.id });
    persistPlatform({ ...extractPersistable(get()), projects, activeProjectId: restored.id });
    void get().syncProjectToFirebaseCloud(restored.id);
    void saveLocalPhoneFolderBackupCopy(restored);
    return restored;
  },

  applyMorningAnalyticsSyncData: (payload) => {
    try {
      const state = get();
      const dateKey = payload.dateKey || getLocalDateKey();
      const nowIso = payload.refreshedAt || new Date().toISOString();
      const existingDaily = state.dailyGameAppEarnings[dateKey] || {
        dateKey,
        downloadsCount: 0,
        downloadRevenueUsd: 0,
        playSessionsCount: 0,
        totalPlayTimeSeconds: 0,
        playRevenueUsd: 0,
        adImpressionsCount: 0,
        adRevenueUsd: 0,
        activePlayersKeys: [],
      };
      const dailyGameAppEarnings: Record<string, DailyGameAppEarningEntry> = {
        ...state.dailyGameAppEarnings,
        [dateKey]: existingDaily,
      };
      const liveOnlineCount = Math.max(1, countLiveOnlinePlayers(state.adminTelemetry.usersByKey));
      const adminTelemetry: AdminTelemetryState = {
        ...state.adminTelemetry,
        activePlayerSeries: appendActivePlayerSeriesPoint(
          state.adminTelemetry.activePlayerSeries,
          liveOnlineCount,
          nowIso
        ),
        lastUpdatedAt: nowIso,
      };
      set({ dailyGameAppEarnings, adminTelemetry });
      persistPlatform({
        ...extractPersistable(get()),
        dailyGameAppEarnings,
        adminTelemetry,
      });
    } catch {
      // Safe non-fatal morning sync state merge
    }
  },

  incrementStoreViews: (storeId) => {
    const exists = get().storeCatalog.some((s) => s.id === storeId);
    if (!exists) return;
    const storeCatalog = get().storeCatalog.map((s) =>
      s.id === storeId ? { ...s, views: (s.views ?? 0) + 1 } : s
    );
    set({ storeCatalog });
    persistPlatform({ ...extractPersistable(get()), storeCatalog });
  },

  incrementStoreDownloads: (storeIdOrSourceProjectId) => {
    const targetId = (storeIdOrSourceProjectId || '').trim();
    if (!targetId) return;
    const matched = get().storeCatalog.some(
      (s) => s.id === targetId || s.sourceProjectId === targetId
    );
    if (!matched) return;
    const storeCatalog = get().storeCatalog.map((s) =>
      s.id === targetId || s.sourceProjectId === targetId
        ? { ...s, downloads: Math.max(0, s.downloads || 0) + 1 }
        : s
    );
    set({ storeCatalog });
    persistPlatform({ ...extractPersistable(get()), storeCatalog });
  },

  addStoreComment: (storeId, text, authorName) => {
    const cleanText = securityGuardService.sanitizeTextInput(text, 320).trim();
    if (!cleanText) return null;
    const target = get().storeCatalog.find((s) => s.id === storeId);
    if (!target) return null;

    const cleanAuthor =
      securityGuardService.sanitizeTextInput(
        authorName || get().creatorProfile.name || 'Creator',
        48
      ).trim() || 'Creator';

    const comment: PublishedAppComment = {
      id: `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      author: cleanAuthor,
      text: cleanText,
      createdAt: new Date().toISOString(),
      likes: 0,
      likedByUserKeys: [],
    };

    const storeCatalog = get().storeCatalog.map((s) =>
      s.id === storeId
        ? { ...s, comments: [comment, ...(s.comments ?? [])].slice(0, 50) }
        : s
    );
    set({ storeCatalog });
    persistPlatform({ ...extractPersistable(get()), storeCatalog });
    return comment;
  },

  toggleStoreAppLike: (storeId) => {
    try {
      const state = get();
      const target = state.storeCatalog.find((s) => s.id === storeId);
      if (!target) return null;
      const userKey =
        (
          state.authSession.email ||
          state.creatorProfile.email ||
          state.creatorProfile.userAppId ||
          getBrowserGuestViewerId()
        )
          .trim()
          .toLowerCase() || 'guest';

      const prevKeys = Array.isArray(target.likedByUserKeys) ? target.likedByUserKeys : [];
      const alreadyLiked = prevKeys.includes(userKey);
      const nextKeys = alreadyLiked
        ? prevKeys.filter((k) => k !== userKey)
        : [...prevKeys, userKey];
      const prevRealLikes = typeof target.likes === 'number' ? Math.max(0, target.likes) : 0;
      const nextRealLikes = alreadyLiked
        ? Math.max(0, prevRealLikes - 1)
        : prevRealLikes + 1;

      const updatedItem: StoreGameItem = {
        ...target,
        likes: nextRealLikes,
        likedByUserKeys: nextKeys,
      };
      const storeCatalog = state.storeCatalog.map((s) => (s.id === storeId ? updatedItem : s));
      set({ storeCatalog });
      persistPlatform({ ...extractPersistable(get()), storeCatalog });
      return {
        liked: !alreadyLiked,
        realTimeLikes: nextRealLikes,
        totalLikes: getTotalStoreAppLikes(updatedItem),
      };
    } catch {
      return null;
    }
  },

  toggleStoreCommentLike: (storeId, commentId) => {
    try {
      const state = get();
      const target = state.storeCatalog.find((s) => s.id === storeId);
      if (!target) return null;
      const userKey =
        (
          state.authSession.email ||
          state.creatorProfile.email ||
          state.creatorProfile.userAppId ||
          getBrowserGuestViewerId()
        )
          .trim()
          .toLowerCase() || 'guest';

      let result: { liked: boolean; likes: number } | null = null;
      const nextComments = (target.comments ?? []).map((c) => {
        if (c.id !== commentId) return c;
        const prevKeys = Array.isArray(c.likedByUserKeys) ? c.likedByUserKeys : [];
        const alreadyLiked = prevKeys.includes(userKey);
        const nextKeys = alreadyLiked
          ? prevKeys.filter((k) => k !== userKey)
          : [...prevKeys, userKey];
        const prevLikes = typeof c.likes === 'number' ? Math.max(0, c.likes) : 0;
        const nextLikes = alreadyLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1;
        result = { liked: !alreadyLiked, likes: nextLikes };
        return {
          ...c,
          likes: nextLikes,
          likedByUserKeys: nextKeys,
        };
      });

      if (!result) return null;
      const storeCatalog = state.storeCatalog.map((s) =>
        s.id === storeId ? { ...s, comments: nextComments } : s
      );
      set({ storeCatalog });
      persistPlatform({ ...extractPersistable(get()), storeCatalog });
      return result;
    } catch {
      return null;
    }
  },

  setAdminStoreAppBoost: (storeId, patch) => {
    try {
      const storeCatalog = get().storeCatalog.map((s) => {
        if (s.id !== storeId) return s;
        return {
          ...s,
          adminLikesBoost:
            patch.adminLikesBoost !== undefined && Number.isFinite(patch.adminLikesBoost)
              ? Math.max(0, Math.floor(patch.adminLikesBoost))
              : s.adminLikesBoost ?? 0,
          adminDownloadsBoost:
            patch.adminDownloadsBoost !== undefined && Number.isFinite(patch.adminDownloadsBoost)
              ? Math.max(0, Math.floor(patch.adminDownloadsBoost))
              : s.adminDownloadsBoost ?? 0,
        };
      });
      set({ storeCatalog });
      persistPlatform({ ...extractPersistable(get()), storeCatalog });
    } catch {
      // safe no-op
    }
  },

  addStoreBannerAd: (input) => {
    const cleanTitle =
      securityGuardService.sanitizeTextInput(input.title || 'Featured Release', 120).trim() ||
      'Featured Release';
    const cleanDesc =
      securityGuardService.sanitizeTextInput(
        input.description || 'Check out this featured release on Dark Create Store.',
        300
      ).trim() || 'Check out this featured release on Dark Create Store.';
    const ad: StoreBannerAdItem = {
      id: `store_ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      description: cleanDesc,
      mediaType: input.mediaType === 'video' ? 'video' : 'photo',
      mediaUrl: input.mediaUrl,
      linkedAppId: input.linkedAppId,
      linkedAppName: input.linkedAppName,
      linkedAppLogoUrl: input.linkedAppLogoUrl,
      active: true,
      createdAt: new Date().toISOString(),
    };
    const storeBannerAds = [ad, ...get().storeBannerAds].slice(0, 30);
    set({ storeBannerAds });
    persistPlatform({ ...extractPersistable(get()), storeBannerAds });
    return ad;
  },

  deleteStoreBannerAd: (adId) => {
    const storeBannerAds = get().storeBannerAds.filter((a) => a.id !== adId);
    set({ storeBannerAds });
    persistPlatform({ ...extractPersistable(get()), storeBannerAds });
  },

  generateScopedApiKey: (label) => {
    const cleanLabel =
      securityGuardService.sanitizeTextInput(label || '', 48).trim() ||
      `Capability Key #${get().scopedApiKeys.length + 1}`;
    const key: ScopedCapabilityKey = {
      id: `key_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      label: cleanLabel,
      token: createCapabilityToken(),
      scope: 'public_capabilities_readonly',
      createdAt: new Date().toISOString(),
    };
    const scopedApiKeys = [...get().scopedApiKeys, key];
    set({ scopedApiKeys });
    persistPlatform({ ...extractPersistable(get()), scopedApiKeys });
    return key;
  },

  markScopedApiKeyTested: (id) => {
    const scopedApiKeys = get().scopedApiKeys.map((k) =>
      k.id === id ? { ...k, lastTestedAt: new Date().toISOString() } : k
    );
    set({ scopedApiKeys });
    persistPlatform({ ...extractPersistable(get()), scopedApiKeys });
  },

  revokeScopedApiKey: (id) => {
    const scopedApiKeys = get().scopedApiKeys.filter((k) => k.id !== id);
    set({ scopedApiKeys });
    persistPlatform({ ...extractPersistable(get()), scopedApiKeys });
  },

  updateUserAiProvider: (patch) => {
    const userAiProvider: UserAiProviderConfig = {
      ...get().userAiProvider,
      ...patch,
      scopeLock: 'own_profile_only',
      updatedAt: new Date().toISOString(),
    };
    set({ userAiProvider });
    persistPlatform({ ...extractPersistable(get()), userAiProvider });
  },

  generateScopedShareSession: (sharedItems, aiUsageSeconds) => {
    const slug = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const session: ScopedShareSession = {
      id: `share_${slug}`,
      url: `https://darkcreate.netlify.app/s/${slug}`,
      sharedItems,
      aiUsageSeconds: Math.max(0, Math.round(aiUsageSeconds)),
      createdAt: new Date().toISOString(),
    };
    set({ scopedShareSession: session });
    persistPlatform({ ...extractPersistable(get()), scopedShareSession: session });
    return session;
  },

  updateDarkCreateColors: (patch) => {
    const darkCreateColors = { ...get().darkCreateColors, ...patch };
    set({ darkCreateColors });
    persistPlatform({ ...extractPersistable(get()), darkCreateColors });
  },

  resetDarkCreateColors: () => {
    set({ darkCreateColors: DEFAULT_DARK_CREATE_COLORS });
    persistPlatform({
      ...extractPersistable(get()),
      darkCreateColors: DEFAULT_DARK_CREATE_COLORS,
    });
  },

  sendHelpMessage: (text, sender) => {
    const cleanText = securityGuardService.sanitizeTextInput(text, 400).trim();
    if (!cleanText) return null;
    const msg: HelpChatMessage = {
      id: `help_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      sender,
      authorName:
        sender === 'admin'
          ? 'Dark Create Support'
          : get().creatorProfile.name || 'Creator',
      text: cleanText,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      pinned: false,
      checkedByAdmin: sender === 'admin',
    };
    const helpMessages = [...get().helpMessages, msg].slice(-80);
    set({ helpMessages });
    persistPlatform({ ...extractPersistable(get()), helpMessages });
    return msg;
  },

  pinHelpMessage: (id) => {
    const helpMessages = get().helpMessages.map((m) => ({
      ...m,
      pinned: m.id === id,
    }));
    set({ helpMessages });
    persistPlatform({ ...extractPersistable(get()), helpMessages });
  },

  unpinHelpMessage: (id) => {
    const helpMessages = get().helpMessages.map((m) =>
      m.id === id ? { ...m, pinned: false } : m
    );
    set({ helpMessages });
    persistPlatform({ ...extractPersistable(get()), helpMessages });
  },

  markHelpMessageAdminChecked: (id) => {
    const helpMessages = get().helpMessages.map((m) =>
      m.id === id ? { ...m, checkedByAdmin: true } : m
    );
    set({ helpMessages });
    persistPlatform({ ...extractPersistable(get()), helpMessages });
  },

  setLockConfig: (patch) => {
    const lockConfig: LockConfig = {
      ...get().lockConfig,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    set({ lockConfig });
    persistPlatform({ ...extractPersistable(get()), lockConfig });
  },

  clearLockTarget: (target) => {
    const cur = get().lockConfig;
    const lockConfig: LockConfig = {
      ...cur,
      ...(target === 'app' || target === 'both'
        ? { appLockEnabled: false, appPasswordHash: '' }
        : {}),
      ...(target === 'profile' || target === 'both'
        ? { profileLockEnabled: false, profilePasswordHash: '' }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    set({ lockConfig });
    persistPlatform({ ...extractPersistable(get()), lockConfig });
  },

  updateTwoFactorConfig: (patch) => {
    const twoFactorConfig: TwoFactorConfig = {
      ...get().twoFactorConfig,
      ...patch,
    };
    const creatorUsers = get().creatorUsers.map((u) =>
      u.id === 'creator_primary'
        ? {
            ...u,
            recoveryEmail: twoFactorConfig.recoveryEmail,
            recoveryEmailVerified: twoFactorConfig.recoveryEmailVerified,
            idVerificationStatus: twoFactorConfig.idVerificationStatus,
            idPhotos: twoFactorConfig.idPhotos,
          }
        : u
    );
    set({ twoFactorConfig, creatorUsers });
    persistPlatform({ ...extractPersistable(get()), twoFactorConfig, creatorUsers });
  },

  updateDeviceControlConfig: (patch) => {
    const deviceControlConfig: DeviceControlConfig = {
      ...get().deviceControlConfig,
      ...patch,
    };
    const creatorUsers = get().creatorUsers.map((u) =>
      u.id === 'creator_primary'
        ? {
            ...u,
            deviceName: deviceControlConfig.mobileDeviceName,
            ipAddress: deviceControlConfig.ipAddress,
          }
        : u
    );
    set({ deviceControlConfig, creatorUsers });
    persistPlatform({ ...extractPersistable(get()), deviceControlConfig, creatorUsers });
  },

  submitProjectForPublish: async (id) => {
    const proj = get().projects.find((p) => p.id === id);
    if (!proj) return null;

    const aiPreCheck = await flaiConnectorService.runAppPreCheckInspection(
      {
        appName: proj.appName,
        gameName: proj.gameName,
        description: proj.description,
      },
      proj.projectData
    );

    const now = new Date().toISOString();
    const pendingCount = get().approvalQueue.filter((q) => q.status === 'testing').length;
    const reviewEstimate: '24 Hours' | '3 Days' = pendingCount >= 3 ? '3 Days' : '24 Hours';
    const { creatorProfile } = get();

    const safetyMeta = createDefaultSafetyMeta(
      proj.safetyMeta,
      proj.projectData,
      proj.screenshots,
      proj.logoUrl,
      proj.mode,
      proj.id
    );

    const submission: AppSubmissionItem = {
      id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      projectId: proj.id,
      appName: proj.appName,
      gameName: proj.gameName,
      author: creatorProfile.name || 'Dark Create Creator',
      authorEmail: creatorProfile.email || '',
      description: proj.description,
      mode: proj.mode,
      orientation: proj.orientation ?? proj.projectData.defaultOrientation ?? 'horizontal',
      logoUrl: proj.logoUrl,
      screenshots: proj.screenshots.slice(0, 10),
      safetyMeta,
      status: aiPreCheck.passed ? 'testing' : 'auto_declined',
      reviewEstimate,
      aiPreCheck,
      submittedAt: now,
      declineReason: aiPreCheck.passed
        ? undefined
        : aiPreCheck.flaggedIssues[0] || aiPreCheck.summary,
      projectData: structuredClone(proj.projectData),
    };

    const existingWithoutProject = get().approvalQueue.filter(
      (item) => !(item.projectId === proj.id && item.status === 'testing')
    );
    const approvalQueue = [submission, ...existingWithoutProject].slice(0, 50);

    const projects = get().projects.map((p) =>
      p.id === id
        ? {
            ...p,
            safetyMeta,
            submissionStatus: aiPreCheck.passed ? ('testing' as const) : ('declined' as const),
            reviewEstimate,
            submittedAt: now,
            declineReason: submission.declineReason,
            visibility: 'private' as const,
            updatedAt: now,
          }
        : p
    );

    set({ approvalQueue, projects });
    persistPlatform({ ...extractPersistable(get()), approvalQueue, projects });

    return {
      status: aiPreCheck.passed ? 'testing' : 'auto_declined',
      submission,
      reason: aiPreCheck.passed
        ? `AI Pre-Check passed (${aiPreCheck.score}%). Submitted to Testing Queue — Approve in ${reviewEstimate}.`
        : submission.declineReason || 'Blocked by AI Security Pre-Check.',
    };
  },

  acceptAppSubmission: (submissionId) => {
    const sub = get().approvalQueue.find((q) => q.id === submissionId);
    if (!sub) return null;
    const now = new Date().toISOString();
    const proj = get().projects.find((p) => p.id === sub.projectId);
    const existingStoreId = proj?.publishedStoreId;
    const storeId = existingStoreId || `store_${sub.projectId}`;
    const prevStore = existingStoreId
      ? get().storeCatalog.find((s) => s.id === existingStoreId)
      : undefined;

    const safetyMeta = createDefaultSafetyMeta(
      sub.safetyMeta ?? proj?.safetyMeta ?? prevStore?.safetyMeta,
      sub.projectData,
      sub.screenshots,
      sub.logoUrl,
      sub.mode,
      storeId
    );

    const entry: StoreGameItem = {
      id: storeId,
      sourceProjectId: sub.projectId,
      appName: sub.appName,
      gameName: sub.gameName,
      author: sub.author || 'Dark Create Creator',
      description: sub.description,
      mode: sub.mode,
      orientation: sub.orientation ?? proj?.orientation ?? sub.projectData.defaultOrientation ?? 'horizontal',
      logoUrl: sub.logoUrl,
      screenshots: sub.screenshots.slice(0, 10),
      safetyMeta,
      downloads: prevStore?.downloads ?? 1,
      adminDownloadsBoost: prevStore?.adminDownloadsBoost ?? 0,
      likes: prevStore?.likes ?? 0,
      adminLikesBoost: prevStore?.adminLikesBoost ?? 0,
      likedByUserKeys: prevStore?.likedByUserKeys ?? [],
      views: prevStore?.views ?? 1,
      comments: prevStore?.comments ?? [],
      version: sub.projectData.version || '1.0.0',
      updatedAt: now,
      projectData: structuredClone(sub.projectData),
    };

    const storeCatalog = existingStoreId
      ? get().storeCatalog.map((s) => (s.id === existingStoreId ? entry : s))
      : [entry, ...get().storeCatalog];

    const projects = get().projects.map((p) =>
      p.id === sub.projectId
        ? {
            ...p,
            publishedStoreId: storeId,
            visibility: 'public' as const,
            submissionStatus: 'approved' as const,
            publishedAt: now,
            declineReason: undefined,
            updatedAt: now,
          }
        : p
    );

    const approvalQueue = get().approvalQueue.map((q) =>
      q.id === submissionId
        ? { ...q, status: 'approved' as const, reviewedAt: now, declineReason: undefined }
        : q
    );

    set({ storeCatalog, projects, approvalQueue });
    persistPlatform({ ...extractPersistable(get()), storeCatalog, projects, approvalQueue });
    return entry;
  },

  declineAppSubmission: (submissionId, reason = 'Declined during Admin App Testing review.') => {
    const sub = get().approvalQueue.find((q) => q.id === submissionId);
    if (!sub) return;
    const now = new Date().toISOString();

    const approvalQueue = get().approvalQueue.map((q) =>
      q.id === submissionId
        ? { ...q, status: 'declined' as const, reviewedAt: now, declineReason: reason }
        : q
    );

    const proj = get().projects.find((p) => p.id === sub.projectId);
    const storeIdToRemove = proj?.publishedStoreId;
    const storeCatalog = storeIdToRemove
      ? get().storeCatalog.filter((s) => s.id !== storeIdToRemove)
      : get().storeCatalog;

    const projects = get().projects.map((p) =>
      p.id === sub.projectId
        ? {
            ...p,
            publishedStoreId: undefined,
            visibility: 'private' as const,
            submissionStatus: 'declined' as const,
            declineReason: reason,
            updatedAt: now,
          }
        : p
    );

    set({ approvalQueue, projects, storeCatalog });
    persistPlatform({ ...extractPersistable(get()), approvalQueue, projects, storeCatalog });
  },

  updateAdminSupportConfig: (patch) => {
    const current = get().adminSupportConfig;
    const adminSupportConfig: AdminSupportConfig = {
      supportGmail:
        patch.supportGmail !== undefined ? patch.supportGmail.trim() : current.supportGmail,
      socials: {
        ...current.socials,
        ...(patch.socials || {}),
      },
      updatedAt: new Date().toISOString(),
    };
    set({ adminSupportConfig });
    persistPlatform({ ...extractPersistable(get()), adminSupportConfig });
  },

  verifyUserIdInAdmin: (userId, status) => {
    const creatorUsers = get().creatorUsers.map((u) =>
      u.id === userId ? { ...u, idVerificationStatus: status } : u
    );
    const twoFactorConfig =
      userId === 'creator_primary'
        ? { ...get().twoFactorConfig, idVerificationStatus: status }
        : get().twoFactorConfig;
    set({ creatorUsers, twoFactorConfig });
    persistPlatform({ ...extractPersistable(get()), creatorUsers, twoFactorConfig });
  },

  banApp: (projectId, reason) => {
    const cleanReason = securityGuardService.sanitizeTextInput(reason, 300).trim() || 'Policy violation reviewed by Admin.';
    const proj = get().projects.find((p) => p.id === projectId);
    if (!proj) return;
    const now = new Date().toISOString();

    const storeCatalog = get().storeCatalog.filter(
      (s) => s.sourceProjectId !== projectId && s.id !== proj.publishedStoreId
    );

    const projects = get().projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            isBanned: true,
            banReason: cleanReason,
            bannedAt: now,
            previousVisibilityBeforeBan: p.visibility ?? 'private',
            visibility: 'private' as const,
            updatedAt: now,
          }
        : p
    );

    const notification: ModerationNotification = {
      id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      recipientEmail: get().creatorProfile.email,
      targetType: 'app',
      targetId: proj.id,
      targetName: proj.appName || proj.gameName,
      action: 'banned',
      reason: cleanReason,
      createdAt: now,
      read: false,
    };

    const notifications = [notification, ...get().notifications].slice(0, 60);
    const adminTelemetry = bumpUserNotificationMetric(
      get().adminTelemetry,
      get().creatorProfile.email
    );
    set({ projects, storeCatalog, notifications, adminTelemetry });
    persistPlatform({
      ...extractPersistable(get()),
      projects,
      storeCatalog,
      notifications,
      adminTelemetry,
    });
  },

  unbanApp: (projectId, reason) => {
    const cleanReason = securityGuardService.sanitizeTextInput(reason, 300).trim() || 'App appeal verified and restored by Admin.';
    const proj = get().projects.find((p) => p.id === projectId);
    if (!proj) return;
    const now = new Date().toISOString();
    const shouldRestoreStore =
      proj.previousVisibilityBeforeBan === 'public' || Boolean(proj.publishedStoreId);

    const projects = get().projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            isBanned: false,
            banReason: undefined,
            unbanReason: cleanReason,
            unbannedAt: now,
            visibility: shouldRestoreStore ? ('public' as const) : (p.previousVisibilityBeforeBan ?? 'private'),
            updatedAt: now,
          }
        : p
    );

    let storeCatalog = get().storeCatalog;
    if (shouldRestoreStore) {
      const storeId = proj.publishedStoreId || `store_${proj.id}`;
      const alreadyInStore = storeCatalog.some((s) => s.id === storeId || s.sourceProjectId === proj.id);
      if (!alreadyInStore) {
        const restoredItem: StoreGameItem = {
          id: storeId,
          sourceProjectId: proj.id,
          appName: proj.appName,
          gameName: proj.gameName,
          author: get().creatorProfile.name || 'Dark Create Creator',
          description: proj.description,
          mode: proj.mode,
          logoUrl: proj.logoUrl,
          screenshots: proj.screenshots.slice(0, 10),
          downloads: 1,
          views: 1,
          comments: [],
          version: proj.apkVersionName || proj.projectData.version || '1.0.0',
          updatedAt: now,
          projectData: structuredClone(proj.projectData),
        };
        storeCatalog = [restoredItem, ...storeCatalog];
      }
    }

    const notification: ModerationNotification = {
      id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      recipientEmail: get().creatorProfile.email,
      targetType: 'app',
      targetId: proj.id,
      targetName: proj.appName || proj.gameName,
      action: 'unbanned',
      reason: cleanReason,
      createdAt: now,
      read: false,
    };

    const notifications = [notification, ...get().notifications].slice(0, 60);
    const adminTelemetry = bumpUserNotificationMetric(
      get().adminTelemetry,
      get().creatorProfile.email
    );
    set({ projects, storeCatalog, notifications, adminTelemetry });
    persistPlatform({
      ...extractPersistable(get()),
      projects,
      storeCatalog,
      notifications,
      adminTelemetry,
    });
  },

  banUserProfile: (userId, reason) => {
    const cleanReason = securityGuardService.sanitizeTextInput(reason, 300).trim() || 'Account moderation action by Admin.';
    const targetUser = get().creatorUsers.find((u) => u.id === userId);
    const now = new Date().toISOString();

    const creatorUsers = get().creatorUsers.map((u) =>
      u.id === userId ? { ...u, accountStatus: 'banned' as const, banReason: cleanReason } : u
    );

    const creatorProfile =
      userId === 'creator_primary'
        ? { ...get().creatorProfile, accountStatus: 'banned' as const, banReason: cleanReason }
        : get().creatorProfile;

    const notification: ModerationNotification = {
      id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      recipientEmail: targetUser?.email || get().creatorProfile.email,
      targetType: 'profile',
      targetId: userId,
      targetName: targetUser?.name || get().creatorProfile.name,
      action: 'banned',
      reason: cleanReason,
      createdAt: now,
      read: false,
    };

    const notifications = [notification, ...get().notifications].slice(0, 60);
    const adminTelemetry = bumpUserNotificationMetric(
      get().adminTelemetry,
      notification.recipientEmail
    );
    set({ creatorUsers, creatorProfile, notifications, adminTelemetry });
    persistPlatform({
      ...extractPersistable(get()),
      creatorUsers,
      creatorProfile,
      notifications,
      adminTelemetry,
    });
  },

  unbanUserProfile: (userId, reason) => {
    const cleanReason = securityGuardService.sanitizeTextInput(reason, 300).trim() || 'Profile restriction lifted by Admin.';
    const targetUser = get().creatorUsers.find((u) => u.id === userId);
    const now = new Date().toISOString();

    const creatorUsers = get().creatorUsers.map((u) =>
      u.id === userId ? { ...u, accountStatus: 'active' as const, banReason: undefined } : u
    );

    const creatorProfile =
      userId === 'creator_primary'
        ? { ...get().creatorProfile, accountStatus: 'active' as const, banReason: undefined }
        : get().creatorProfile;

    const notification: ModerationNotification = {
      id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      recipientEmail: targetUser?.email || get().creatorProfile.email,
      targetType: 'profile',
      targetId: userId,
      targetName: targetUser?.name || get().creatorProfile.name,
      action: 'unbanned',
      reason: cleanReason,
      createdAt: now,
      read: false,
    };

    const notifications = [notification, ...get().notifications].slice(0, 60);
    const adminTelemetry = bumpUserNotificationMetric(
      get().adminTelemetry,
      notification.recipientEmail
    );
    set({ creatorUsers, creatorProfile, notifications, adminTelemetry });
    persistPlatform({
      ...extractPersistable(get()),
      creatorUsers,
      creatorProfile,
      notifications,
      adminTelemetry,
    });
  },

  removeUserProfile: (userId, reason = 'Profile removed from public views and marked for recovery.') => {
    const cleanReason = securityGuardService.sanitizeTextInput(reason, 300).trim();
    const targetUser = get().creatorUsers.find((u) => u.id === userId);
    const now = new Date().toISOString();

    const creatorUsers = get().creatorUsers.map((u) =>
      u.id === userId
        ? { ...u, accountStatus: 'removed' as const, removedAt: now, banReason: cleanReason }
        : u
    );

    const creatorProfile =
      userId === 'creator_primary'
        ? {
            ...get().creatorProfile,
            accountStatus: 'removed' as const,
            removedAt: now,
            banReason: cleanReason,
          }
        : get().creatorProfile;

    const notification: ModerationNotification = {
      id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      recipientEmail: targetUser?.email || get().creatorProfile.email,
      targetType: 'profile',
      targetId: userId,
      targetName: targetUser?.name || get().creatorProfile.name,
      action: 'removed',
      reason: cleanReason,
      createdAt: now,
      read: false,
    };

    const notifications = [notification, ...get().notifications].slice(0, 60);
    set({ creatorUsers, creatorProfile, notifications });
    persistPlatform({ ...extractPersistable(get()), creatorUsers, creatorProfile, notifications });
  },

  recoverUserProfile: (userId) => {
    const targetUser = get().creatorUsers.find((u) => u.id === userId);
    const now = new Date().toISOString();

    const creatorUsers = get().creatorUsers.map((u) =>
      u.id === userId
        ? { ...u, accountStatus: 'active' as const, removedAt: undefined, banReason: undefined }
        : u
    );

    const creatorProfile =
      userId === 'creator_primary'
        ? {
            ...get().creatorProfile,
            accountStatus: 'active' as const,
            removedAt: undefined,
            banReason: undefined,
          }
        : get().creatorProfile;

    const notification: ModerationNotification = {
      id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      recipientEmail: targetUser?.email || get().creatorProfile.email,
      targetType: 'profile',
      targetId: userId,
      targetName: targetUser?.name || get().creatorProfile.name,
      action: 'recovered',
      reason: 'Profile successfully recovered and restored.',
      createdAt: now,
      read: false,
    };

    const notifications = [notification, ...get().notifications].slice(0, 60);
    set({ creatorUsers, creatorProfile, notifications });
    persistPlatform({ ...extractPersistable(get()), creatorUsers, creatorProfile, notifications });
  },

  markNotificationRead: (id) => {
    const notifications = get().notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    set({ notifications });
    persistPlatform({ ...extractPersistable(get()), notifications });
  },

  markAllNotificationsRead: () => {
    const notifications = get().notifications.map((n) => ({ ...n, read: true }));
    set({ notifications });
    persistPlatform({ ...extractPersistable(get()), notifications });
  },

  clearNotifications: () => {
    set({ notifications: [] });
    persistPlatform({ ...extractPersistable(get()), notifications: [] });
  },

  activateFirebaseFromConnector: async () => {
    const decoded = readConvertedConnector(get().apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) {
      set({
        firebaseRuntime: {
          initialized: false,
          connected: false,
          syncing: false,
          projectId: null,
          authDomain: decoded.effectiveAuthDomain || null,
          authDomainSource: decoded.authDomainSource,
          storageReady: false,
          lastSyncedAt: get().firebaseRuntime.lastSyncedAt,
          lastMessage: null,
          lastError: null,
        },
      });
      return false;
    }

    try {
      await getOrInitConnectorFirebaseApp(cfg);
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          initialized: true,
          connected: true,
          projectId: cfg.projectId || cfg.authDomain.split('.')[0] || 'firebase-app',
          authDomain: cfg.authDomain,
          authDomainSource: decoded.authDomainSource,
          storageReady: Boolean(cfg.storageBucket),
          lastError: null,
          lastMessage: `Firebase initialized (${cfg.authDomain}).`,
        },
      }));
      if (get().authSession.signedIn) {
        get().startFirebaseRealtimeSync();
      }
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Firebase initialization failed.';
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          initialized: false,
          connected: false,
          projectId: cfg.projectId || null,
          authDomain: cfg.authDomain,
          authDomainSource: decoded.authDomainSource,
          storageReady: Boolean(cfg.storageBucket),
          lastError: msg,
        },
      }));
      return false;
    }
  },

  testFirebaseConnectorConnection: async () => {
    const decoded = readConvertedConnector(get().apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) {
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          initialized: false,
          connected: false,
          lastError:
            'Firebase Web Config not found. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, and VITE_FIREBASE_PROJECT_ID in .env (or paste config in Admin File -> API कनेक्टर).',
        },
      }));
      return null;
    }
    set((state) => ({
      firebaseRuntime: { ...state.firebaseRuntime, syncing: true, lastError: null },
    }));
    try {
      const result = await testFirebaseConnection(cfg);
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          initialized: true,
          connected: result.connected,
          syncing: false,
          projectId: result.projectId,
          authDomain: result.authDomain,
          authDomainSource: decoded.authDomainSource,
          storageReady: result.storageReady,
          lastMessage: result.message,
          lastError: result.connected ? null : result.message,
        },
      }));
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Firebase connection check failed.';
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          syncing: false,
          connected: false,
          lastError: msg,
        },
      }));
      return null;
    }
  },

  syncProjectToFirebaseCloud: async (projectId) => {
    const decoded = readConvertedConnector(get().apiConnector);
    const cfg = decoded.firebaseConfig;
    const proj = get().projects.find((p) => p.id === projectId);
    if (!cfg || !proj) return false;

    set((state) => ({
      firebaseRuntime: { ...state.firebaseRuntime, syncing: true, lastError: null },
    }));
    try {
      const ownerId = resolveFirebaseOwnerId(get().creatorProfile, get().authSession);
      const ownerEmail = get().authSession.email || get().creatorProfile.email || '';
      await saveProjectToFirebase(cfg, proj, ownerId, ownerEmail);
      const now = new Date().toISOString();
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          initialized: true,
          connected: true,
          syncing: false,
          projectId: cfg.projectId || state.firebaseRuntime.projectId,
          authDomain: cfg.authDomain,
          authDomainSource: decoded.authDomainSource,
          storageReady: Boolean(cfg.storageBucket),
          lastSyncedAt: now,
          lastMessage: `Project "${proj.appName}" saved to Firebase.`,
          lastError: null,
        },
      }));
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save project to Firebase.';
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          syncing: false,
          lastError: msg,
        },
      }));
      return false;
    }
  },

  syncAllProjectsToFirebaseCloud: async () => {
    const decoded = readConvertedConnector(get().apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) {
      return {
        synced: 0,
        failed: get().projects.length,
        error:
          'Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, and VITE_FIREBASE_PROJECT_ID in .env (or configure Admin File -> API कनेक्टर) first.',
      };
    }

    set((state) => ({
      firebaseRuntime: { ...state.firebaseRuntime, syncing: true, lastError: null },
    }));

    const ownerId = resolveFirebaseOwnerId(get().creatorProfile, get().authSession);
    const ownerEmail = get().authSession.email || get().creatorProfile.email || '';
    let synced = 0;
    let failed = 0;
    let lastError: string | undefined;

    try {
      await saveUserProfileToFirebase(
        cfg,
        get().creatorProfile,
        get().authSession,
        ownerId
      );
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Profile sync error';
    }

    for (const proj of get().projects) {
      try {
        await saveProjectToFirebase(cfg, proj, ownerId, ownerEmail);
        synced += 1;
      } catch (err) {
        failed += 1;
        lastError = err instanceof Error ? err.message : 'Project sync error';
      }
    }

    const now = new Date().toISOString();
    set((state) => ({
      firebaseRuntime: {
        ...state.firebaseRuntime,
        initialized: true,
        connected: synced > 0 || !lastError,
        syncing: false,
        projectId: cfg.projectId || state.firebaseRuntime.projectId,
        authDomain: cfg.authDomain,
        authDomainSource: decoded.authDomainSource,
        storageReady: Boolean(cfg.storageBucket),
        lastSyncedAt: synced > 0 ? now : state.firebaseRuntime.lastSyncedAt,
        lastMessage:
          synced > 0
            ? `Synced ${synced} project${synced === 1 ? '' : 's'} to Firebase.`
            : null,
        lastError: failed > 0 ? lastError || 'Some items failed to sync.' : null,
      },
    }));

    return { synced, failed, error: lastError };
  },

  pullProjectsFromFirebaseCloud: async () => {
    const decoded = readConvertedConnector(get().apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) {
      return { loaded: 0, error: 'Firebase is not configured yet.' };
    }
    set((state) => ({
      firebaseRuntime: { ...state.firebaseRuntime, syncing: true, lastError: null },
    }));
    try {
      const ownerId = resolveFirebaseOwnerId(get().creatorProfile, get().authSession);
      const remoteProjects = await loadProjectsFromFirebase(cfg, ownerId);
      if (remoteProjects.length > 0) {
        const current = get().projects;
        const map = new Map<string, PlatformProject>();
        for (const p of current) map.set(p.id, p);
        for (const r of remoteProjects) {
          const existing = map.get(r.id);
          if (!existing || r.updatedAt >= existing.updatedAt) {
            map.set(r.id, r);
          }
        }
        const merged = Array.from(map.values()).sort((a, b) =>
          a.updatedAt < b.updatedAt ? 1 : -1
        );
        set({ projects: merged });
        persistPlatform({ ...extractPersistable(get()), projects: merged });
      }
      const now = new Date().toISOString();
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          initialized: true,
          connected: true,
          syncing: false,
          lastSyncedAt: now,
          lastMessage: `Loaded ${remoteProjects.length} project(s) from Firebase.`,
          lastError: null,
        },
      }));
      return { loaded: remoteProjects.length };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load projects from Firebase.';
      set((state) => ({
        firebaseRuntime: { ...state.firebaseRuntime, syncing: false, lastError: msg },
      }));
      return { loaded: 0, error: msg };
    }
  },

  uploadFileToFirebaseCloud: async (file) => {
    const decoded = readConvertedConnector(get().apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) {
      set((state) => ({
        firebaseRuntime: {
          ...state.firebaseRuntime,
          lastError:
            'Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, and VITE_FIREBASE_PROJECT_ID in .env (or configure Admin File -> API कनेक्टर) before uploading files.',
        },
      }));
      return null;
    }
    set((state) => ({
      firebaseRuntime: { ...state.firebaseRuntime, syncing: true, lastError: null },
    }));
    try {
      const ownerId = resolveFirebaseOwnerId(get().creatorProfile, get().authSession);
      const ownerEmail = get().authSession.email || get().creatorProfile.email || '';
      const record = await uploadFileToFirebase(cfg, file, ownerId, ownerEmail);
      const firebaseFiles = [record, ...get().firebaseFiles.filter((f) => f.id !== record.id)];
      set((state) => ({
        firebaseFiles,
        firebaseRuntime: {
          ...state.firebaseRuntime,
          initialized: true,
          connected: true,
          syncing: false,
          lastSyncedAt: new Date().toISOString(),
          lastMessage: `Saved "${record.name}" to Firebase.`,
          lastError: null,
        },
      }));
      return record;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Firebase file upload failed.';
      set((state) => ({
        firebaseRuntime: { ...state.firebaseRuntime, syncing: false, lastError: msg },
      }));
      return null;
    }
  },

  refreshFirebaseFilesCloud: async () => {
    const decoded = readConvertedConnector(get().apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) return [];
    try {
      const ownerId = resolveFirebaseOwnerId(get().creatorProfile, get().authSession);
      const files = await listFirebaseFiles(cfg, ownerId);
      set({ firebaseFiles: files });
      return files;
    } catch {
      return get().firebaseFiles;
    }
  },

  deleteFirebaseFileCloud: async (record) => {
    const decoded = readConvertedConnector(get().apiConnector);
    const cfg = decoded.firebaseConfig;
    if (!cfg) return false;
    try {
      await deleteFirebaseFile(cfg, record);
      set({
        firebaseFiles: get().firebaseFiles.filter((f) => f.id !== record.id),
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete file from Firebase.';
      set((state) => ({
        firebaseRuntime: { ...state.firebaseRuntime, lastError: msg },
      }));
      return false;
    }
  },

  saveApiConnector: (raw) => {
    const converted = convertConnectorBundle(raw);
    set({ apiConnector: converted });
    persistPlatform({ ...extractPersistable(get()), apiConnector: converted });
    void get().activateFirebaseFromConnector();
    return converted;
  },

  clearApiConnector: () => {
    void resetConnectorFirebaseInstances();
    set({
      apiConnector: DEFAULT_API_CONNECTOR,
      firebaseFiles: [],
      firebaseRuntime: {
        initialized: false,
        connected: false,
        syncing: false,
        projectId: null,
        authDomain: null,
        authDomainSource: 'none',
        storageReady: false,
        lastSyncedAt: null,
        lastMessage: null,
        lastError: null,
      },
    });
    persistPlatform({ ...extractPersistable(get()), apiConnector: DEFAULT_API_CONNECTOR });
  },

  completeProviderLogin: ({ provider, name, email, avatarUrl }) => {
    const cleanName = securityGuardService.sanitizeTextInput(name, 64).trim() || 'Verified Creator';
    const cleanEmail = email.trim().toLowerCase();
    const now = new Date().toISOString();
    const curState = get();
    const prevEmail = (curState.lastSignedInEmail || '').trim().toLowerCase();

    // Save previous signed-in user's workspace before switching accounts
    if (curState.authSession.signedIn && prevEmail && prevEmail !== cleanEmail) {
      saveLocalUserWorkspaceSnapshot(extractPersistable(curState));
    }

    const existingUserSnapshot = cleanEmail ? loadLocalUserWorkspaceSnapshot(cleanEmail) : null;
    const isSameCurrentUser = Boolean(cleanEmail && prevEmail === cleanEmail && curState.authSession.signedIn);
    const hasReturningWorkspace = Boolean(existingUserSnapshot) || isSameCurrentUser;
    const isBrandNewUser = !hasReturningWorkspace;

    const isEmailVerifiedProvider =
      provider === 'email_otp' ||
      provider === 'google' ||
      provider === 'facebook' ||
      provider === 'twitter' ||
      provider === 'github';

    const persistedAppId = existingUserSnapshot?.creatorProfile?.userAppId
      ? existingUserSnapshot.creatorProfile.userAppId
      : isSameCurrentUser && curState.creatorProfile.userAppId
      ? curState.creatorProfile.userAppId
      : generateUserAppId();

    const baseProfile = existingUserSnapshot?.creatorProfile
      ? existingUserSnapshot.creatorProfile
      : isSameCurrentUser
      ? curState.creatorProfile
      : DEFAULT_CREATOR_PROFILE;

    const creatorProfile: CreatorProfile = {
      ...baseProfile,
      name: cleanName,
      email: cleanEmail || baseProfile.email,
      userAppId: persistedAppId,
      authProvider: provider,
      emailVerified: isEmailVerifiedProvider ? true : Boolean(baseProfile.emailVerified),
      avatarUrl:
        avatarUrl ||
        (isBrandNewUser ? GENERATED_2D_ASSETS.heroSprite : baseProfile.avatarUrl),
      accountStatus: 'active',
    };

    const authSession: AuthSessionState = {
      signedIn: true,
      provider,
      accountName: creatorProfile.name,
      email: creatorProfile.email,
      emailVerified: creatorProfile.emailVerified,
      avatarUrl: creatorProfile.avatarUrl,
      signedInAt: now,
    };

    const twoFactorConfig: TwoFactorConfig = isBrandNewUser
      ? {
          ...DEFAULT_TWO_FACTOR_CONFIG,
          primaryEmailVerified: Boolean(creatorProfile.emailVerified),
        }
      : {
          ...(existingUserSnapshot?.twoFactorConfig || curState.twoFactorConfig),
          primaryEmailVerified:
            Boolean(creatorProfile.emailVerified) ||
            Boolean(
              (existingUserSnapshot?.twoFactorConfig || curState.twoFactorConfig)
                .primaryEmailVerified
            ),
        };

    const cleanedRealUsers = curState.creatorUsers.filter(
      (u) => u.id !== 'creator_maya_g' && u.email?.toLowerCase() !== 'mayadev.studio@gmail.com'
    );
    const existingUserRecordIdx = cleanedRealUsers.findIndex(
      (u) =>
        (cleanEmail && u.email.toLowerCase() === cleanEmail) ||
        (cleanedRealUsers.length === 1 && u.id === 'creator_primary' && !prevEmail)
    );

    let creatorUsers: CreatorDirectoryUser[];
    if (existingUserRecordIdx >= 0) {
      creatorUsers = cleanedRealUsers.map((u, idx) =>
        idx === existingUserRecordIdx
          ? {
              ...u,
              userAppId: persistedAppId,
              name: creatorProfile.name,
              email: creatorProfile.email,
              authProvider: provider,
              credentialVerified: Boolean(creatorProfile.emailVerified),
              followerCount: isBrandNewUser ? 0 : u.followerCount ?? 0,
              uploadedApps: isBrandNewUser ? [] : u.uploadedApps ?? [],
            }
          : u
      );
    } else {
      const newCreatorRecord: CreatorDirectoryUser = {
        id: `creator_${Date.now().toString(36)}`,
        userAppId: persistedAppId,
        name: creatorProfile.name,
        email: creatorProfile.email,
        authProvider: provider,
        credentialVerified: Boolean(creatorProfile.emailVerified),
        bio: creatorProfile.bio,
        avatarUrl: creatorProfile.avatarUrl,
        recoveryEmail: '',
        recoveryEmailVerified: false,
        idVerificationStatus: 'unverified',
        idPhotos: [],
        deviceName: detectDefaultMobileDeviceLabel(),
        ipAddress: '127.0.0.1',
        joinedAt: now,
        accountStatus: 'active',
        followerCount: 0,
        uploadedApps: [],
      };
      creatorUsers = [...cleanedRealUsers, newCreatorRecord];
    }

    const welcomeNotice: ModerationNotification = {
      id: `notif_welcome_${Date.now().toString(36)}`,
      recipientEmail: cleanEmail,
      targetType: 'profile',
      targetId: persistedAppId,
      targetName: creatorProfile.name,
      action: 'recovered',
      reason: `Welcome to Dark Create, ${creatorProfile.name}! Your account (${cleanEmail || provider}) is active and verified.`,
      createdAt: now,
      read: false,
    };

    // Update real-time Admin Telemetry while preserving global reports & metrics across user switches
    let nextAdminTelemetry = curState.adminTelemetry;
    try {
      const telemetryKey = cleanEmail || persistedAppId;
      const existingEntry = curState.adminTelemetry.usersByKey[telemetryKey];
      const welcomeSentNow = isBrandNewUser || curState.notifications.length === 0;
      const nextEntry: UserSessionTelemetry = {
        userKey: telemetryKey,
        displayName: creatorProfile.name,
        email: cleanEmail || '',
        loginCount: (existingEntry?.loginCount ?? 0) + 1,
        totalSeconds: existingEntry?.totalSeconds ?? 0,
        appOrGameSeconds: existingEntry?.appOrGameSeconds ?? {},
        notificationsReceived: (existingEntry?.notificationsReceived ?? 0) + (welcomeSentNow ? 1 : 0),
        isOnline: true,
        lastHeartbeatAt: now,
        firstSeenAt: existingEntry?.firstSeenAt || now,
        lastSeenAt: now,
        source: existingEntry?.source || 'unknown_download',
        uninstalled: false,
      };
      const nextUsersByKey = {
        ...curState.adminTelemetry.usersByKey,
        [telemetryKey]: nextEntry,
      };
      const onlineCount = countLiveOnlinePlayers(nextUsersByKey);
      nextAdminTelemetry = {
        ...curState.adminTelemetry,
        usersByKey: nextUsersByKey,
        activePlayerSeries: appendActivePlayerSeriesPoint(
          curState.adminTelemetry.activePlayerSeries,
          onlineCount,
          now
        ),
        lastUpdatedAt: now,
      };
    } catch {
      nextAdminTelemetry = curState.adminTelemetry;
    }

    if (isBrandNewUser) {
      // Strictly zero-initialize every personal user metric for a brand-new user while keeping Home showcase ads visible
      const scopedWelcomeNotifs = curState.notifications.filter(
        (n) =>
          n.targetType === 'welcome_otp' &&
          cleanEmail &&
          n.recipientEmail.toLowerCase() === cleanEmail
      );
      const nextReferral: ReferralState = createDefaultReferralState();

      set({
        projects: [],
        activeProjectId: null,
        platformAds: createSeedShowcaseHomeAds(),
        registeredAdTargets: [],
        adViewerLogs: [],
        adStatsById: {},
        dailyGameAppEarnings: {},
        payoutInfo: { ...DEFAULT_PAYOUT_INFO },
        referralState: nextReferral,
        withdrawalRequests: [],
        walletDeductedUsd: 0,
        scopedApiKeys: [],
        followedCreatorIds: [],
        notifications: [welcomeNotice, ...scopedWelcomeNotifs].slice(0, 60),
        creatorProfile,
        authSession,
        twoFactorConfig,
        creatorUsers,
        lastSignedInEmail: cleanEmail || prevEmail,
        adminTelemetry: nextAdminTelemetry,
      });
    } else if (existingUserSnapshot && !isSameCurrentUser) {
      // Returning user signing back in: restore their saved workspace snapshot + Home showcase ads
      const restoredProjects = Array.isArray(existingUserSnapshot.projects)
        ? existingUserSnapshot.projects
        : [];
      set({
        projects: restoredProjects,
        activeProjectId:
          restoredProjects.find((p) => p.id === existingUserSnapshot.activeProjectId)?.id ??
          restoredProjects[0]?.id ??
          null,
        platformAds: ensureShowcaseHomeAds(
          Array.isArray(existingUserSnapshot.platformAds)
            ? existingUserSnapshot.platformAds
            : []
        ),
        registeredAdTargets: Array.isArray(existingUserSnapshot.registeredAdTargets)
          ? existingUserSnapshot.registeredAdTargets
          : [],
        adViewerLogs: Array.isArray(existingUserSnapshot.adViewerLogs)
          ? existingUserSnapshot.adViewerLogs
          : [],
        adStatsById: existingUserSnapshot.adStatsById || {},
        dailyGameAppEarnings: existingUserSnapshot.dailyGameAppEarnings || {},
        payoutInfo: existingUserSnapshot.payoutInfo || { ...DEFAULT_PAYOUT_INFO },
        referralState: existingUserSnapshot.referralState || createDefaultReferralState(),
        withdrawalRequests: Array.isArray(existingUserSnapshot.withdrawalRequests)
          ? existingUserSnapshot.withdrawalRequests
          : [],
        walletDeductedUsd: existingUserSnapshot.walletDeductedUsd ?? 0,
        scopedApiKeys: Array.isArray(existingUserSnapshot.scopedApiKeys)
          ? existingUserSnapshot.scopedApiKeys
          : [],
        followedCreatorIds: Array.isArray(existingUserSnapshot.followedCreatorIds)
          ? existingUserSnapshot.followedCreatorIds
          : [],
        creatorProfile,
        authSession,
        twoFactorConfig,
        creatorUsers,
        lastSignedInEmail: cleanEmail || prevEmail,
        adminTelemetry: nextAdminTelemetry,
      });
    } else {
      const nextNotifs =
        curState.notifications.length === 0 ? [welcomeNotice] : curState.notifications;
      set({
        platformAds: ensureShowcaseHomeAds(curState.platformAds),
        creatorProfile,
        authSession,
        twoFactorConfig,
        creatorUsers,
        notifications: nextNotifs,
        lastSignedInEmail: cleanEmail || prevEmail,
        adminTelemetry: nextAdminTelemetry,
      });
    }

    const updatedPersistable = extractPersistable(get());
    persistPlatform(updatedPersistable);
    scheduleAdminTelemetrySync(updatedPersistable);
    broadcastRealtimeTelemetryUpdate('telemetry');

    // Automatically apply pending /invite/<CODE> reward if a new user signs in/registers via invite link
    const pendingCode = get().pendingInviteCodeInput;
    if (pendingCode && cleanEmail) {
      get().redeemInviteCode(pendingCode, creatorProfile.name, cleanEmail);
    }

    const decoded = readConvertedConnector(get().apiConnector);
    if (decoded.firebaseConfig) {
      const cfg = decoded.firebaseConfig;
      const ownerId = resolveFirebaseOwnerId(creatorProfile, authSession);
      void (async () => {
        try {
          const [remoteWorkspace, remoteProjects] = await Promise.all([
            loadUserWorkspaceFromFirebase(cfg, ownerId),
            loadProjectsFromFirebase(cfg, ownerId).catch(() => [] as PlatformProject[]),
          ]);
          if (remoteWorkspace) {
            const latest = get();
            if (!latest.authSession.signedIn) return;
            const mergedProjects =
              Array.isArray(remoteProjects) && remoteProjects.length > 0
                ? remoteProjects
                : Array.isArray(remoteWorkspace.projects)
                ? remoteWorkspace.projects
                : latest.projects;
            set({
              projects: mergedProjects,
              activeProjectId:
                mergedProjects.find((p) => p.id === latest.activeProjectId)?.id ??
                mergedProjects[0]?.id ??
                null,
              platformAds: Array.isArray(remoteWorkspace.platformAds)
                ? remoteWorkspace.platformAds
                : latest.platformAds,
              registeredAdTargets: Array.isArray(remoteWorkspace.registeredAdTargets)
                ? remoteWorkspace.registeredAdTargets
                : latest.registeredAdTargets,
              adViewerLogs: Array.isArray(remoteWorkspace.adViewerLogs)
                ? remoteWorkspace.adViewerLogs
                : latest.adViewerLogs,
              adStatsById: remoteWorkspace.adStatsById || latest.adStatsById,
              dailyGameAppEarnings:
                remoteWorkspace.dailyGameAppEarnings || latest.dailyGameAppEarnings,
              payoutInfo: remoteWorkspace.payoutInfo || latest.payoutInfo,
              referralState: remoteWorkspace.referralState || latest.referralState,
              withdrawalRequests: Array.isArray(remoteWorkspace.withdrawalRequests)
                ? remoteWorkspace.withdrawalRequests
                : latest.withdrawalRequests,
              walletDeductedUsd:
                typeof remoteWorkspace.walletDeductedUsd === 'number'
                  ? remoteWorkspace.walletDeductedUsd
                  : latest.walletDeductedUsd,
            });
            persistPlatform(extractPersistable(get()));
          } else {
            await saveUserProfileToFirebase(cfg, creatorProfile, authSession, ownerId);
            await saveUserWorkspaceToFirebase(cfg, ownerId, {
              ownerId,
              email: cleanEmail,
              creatorProfile,
              projects: get().projects,
              platformAds: get().platformAds,
              registeredAdTargets: get().registeredAdTargets,
              adViewerLogs: get().adViewerLogs,
              adStatsById: get().adStatsById,
              dailyGameAppEarnings: get().dailyGameAppEarnings,
              payoutInfo: get().payoutInfo,
              referralState: get().referralState,
              withdrawalRequests: get().withdrawalRequests,
              walletDeductedUsd: get().walletDeductedUsd,
              notifications: get().notifications,
              updatedAt: new Date().toISOString(),
              clientWriteId: CLIENT_WRITE_ID,
            });
          }
          await get().refreshFirebaseFilesCloud();
        } catch {
          // Keep local zeroed/hydrated workspace on transient cloud errors
        }
      })();
      get().startFirebaseRealtimeSync();
    }
  },

  signOutSession: () => {
    try {
      const cur = get();
      const identity = resolveCurrentTelemetryIdentity(cur);
      const existing = cur.adminTelemetry.usersByKey[identity.userKey];
      if (existing) {
        const now = new Date().toISOString();
        const nextUsersByKey = {
          ...cur.adminTelemetry.usersByKey,
          [identity.userKey]: {
            ...existing,
            isOnline: false,
            lastSeenAt: now,
          },
        };
        const onlineCount = countLiveOnlinePlayers(nextUsersByKey);
        const adminTelemetry: AdminTelemetryState = {
          ...cur.adminTelemetry,
          usersByKey: nextUsersByKey,
          activePlayerSeries: appendActivePlayerSeriesPoint(
            cur.adminTelemetry.activePlayerSeries,
            onlineCount,
            now
          ),
          lastUpdatedAt: now,
        };
        set({ adminTelemetry });
      }
    } catch {
      // Safe fallback
    }

    get().stopFirebaseRealtimeSync();
    void signOutConnectorFirebase();
    const authSession: AuthSessionState = {
      signedIn: false,
      provider: 'email',
      accountName: '',
      email: '',
      emailVerified: false,
      avatarUrl: undefined,
      signedInAt: '',
    };
    const creatorProfile: CreatorProfile = {
      ...get().creatorProfile,
      name: 'Sign In Required',
      email: '',
      authProvider: 'email',
      emailVerified: false,
      avatarUrl: GENERATED_2D_ASSETS.heroSprite,
    };
    set({ authSession, creatorProfile });
    const nextPersist = extractPersistable(get());
    persistPlatform(nextPersist);
    scheduleAdminTelemetrySync(nextPersist);
    broadcastRealtimeTelemetryUpdate('telemetry');
  },

  ensureCreatorAppId: () => {
    const cur = get().creatorProfile.userAppId;
    if (cur && cur.trim()) return cur;
    const nextId = generateUserAppId();
    const creatorProfile: CreatorProfile = { ...get().creatorProfile, userAppId: nextId };
    const creatorUsers = get().creatorUsers.map((u) =>
      u.id === 'creator_primary' ? { ...u, userAppId: nextId } : u
    );
    set({ creatorProfile, creatorUsers });
    persistPlatform({ ...extractPersistable(get()), creatorProfile, creatorUsers });
    return nextId;
  },

  registerAdTarget: ({ targetType, name, linkUrl, verificationEmail }) => {
    const cleanName = securityGuardService.sanitizeTextInput(name, 80).trim();
    if (!cleanName) {
      return { error: 'Enter your App or Website name.' };
    }
    let normalizedUrl = '';
    if (targetType === 'website') {
      const urlCheck = validateAdTargetUrl(linkUrl);
      if (!urlCheck.allowed) {
        return { error: urlCheck.reason || 'Enter a valid http:// or https:// website URL.' };
      }
      normalizedUrl = urlCheck.normalizedUrl;
    } else if (linkUrl.trim() && linkUrl.trim() !== 'https://') {
      const optionalCheck = validateAdTargetUrl(linkUrl);
      normalizedUrl = optionalCheck.allowed ? optionalCheck.normalizedUrl : '';
    }

    const cleanEmail = verificationEmail.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      return { error: 'Enter a valid verification/recovery email address.' };
    }

    const userAppId = get().ensureCreatorAppId();
    const target: RegisteredAdTarget = {
      id: `radt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      projectId: generateProjectTargetId(),
      userAppId,
      targetType,
      name: cleanName,
      linkUrl: normalizedUrl,
      verificationEmail: cleanEmail,
      createdAt: new Date().toISOString(),
    };

    const registeredAdTargets = [target, ...get().registeredAdTargets].slice(0, 60);
    set({ registeredAdTargets });
    persistPlatform({ ...extractPersistable(get()), registeredAdTargets });
    return { target, userAppId };
  },

  addPlatformAd: (input) => {
    const cleanName = securityGuardService.sanitizeTextInput(input.name, 64).trim() || 'Sponsored Ad';
    const cleanDesc =
      securityGuardService.sanitizeTextInput(input.description, 220).trim() ||
      'Featured release on Dark Create.';
    const urlCheck = validateAdTargetUrl(input.linkUrl || '');
    const safeLink = urlCheck.allowed ? urlCheck.normalizedUrl : 'https://darkcreate.studio';
    const hasPhoto = Boolean(input.photoUrl);
    const hasVideo = Boolean(input.videoUrl);
    const mediaType: PlatformAdItem['mediaType'] =
      hasPhoto && hasVideo ? 'both' : hasVideo ? 'video' : hasPhoto ? 'photo' : 'none';

    const sourceRole: 'user' | 'admin' = input.sourceRole === 'admin' ? 'admin' : 'user';
    const userAppId =
      input.userAppId || (sourceRole === 'admin' ? 'DCAPP_ADMIN01' : get().ensureCreatorAppId());
    const creatorEmail = (
      input.creatorEmail ||
      (sourceRole === 'admin'
        ? 'admin@darkcreate.studio'
        : get().creatorProfile.email || get().authSession.email || 'creator@darkcreate.studio')
    )
      .trim()
      .toLowerCase();
    const projectId =
      input.projectId ||
      (sourceRole === 'admin' ? 'admin_featured' : get().activeProjectId || 'home_featured');

    const item: PlatformAdItem = {
      id: `pad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      adId20: generateUniqueAdId20(),
      userAppId,
      projectId,
      creatorEmail,
      sourceRole,
      targetType: input.targetType || 'website',
      format: input.format || 'banner',
      name: cleanName,
      description: cleanDesc,
      linkUrl: safeLink,
      photoUrl: input.photoUrl,
      videoUrl: input.videoUrl,
      mediaType,
      active: true,
      createdAt: new Date().toISOString(),
    };
    const platformAds = [item, ...get().platformAds].slice(0, 60);
    set({ platformAds });
    persistPlatform({ ...extractPersistable(get()), platformAds });
    return item;
  },

  togglePlatformAdActive: (id) => {
    const platformAds = get().platformAds.map((a) =>
      a.id === id ? { ...a, active: !a.active } : a
    );
    set({ platformAds });
    persistPlatform({ ...extractPersistable(get()), platformAds });
  },

  deletePlatformAd: (id) => {
    const platformAds = get().platformAds.filter((a) => a.id !== id);
    set({ platformAds });
    persistPlatform({ ...extractPersistable(get()), platformAds });
  },

  blockAdByScope: (scope, value, reason) => {
    try {
      const clean = value.trim();
      if (!clean) return;
      const cur = get().blockedAdRules;
      const next: BlockedAdRules = {
        adIds: [...cur.adIds],
        appIds: [...cur.appIds],
        projectIds: [...cur.projectIds],
        emails: [...cur.emails],
      };
      if (scope === 'adId' && !next.adIds.includes(clean)) next.adIds.push(clean);
      if (scope === 'appId' && !next.appIds.includes(clean)) next.appIds.push(clean);
      if (scope === 'projectId' && !next.projectIds.includes(clean)) next.projectIds.push(clean);
      if (scope === 'email') {
        const lower = clean.toLowerCase();
        if (!next.emails.includes(lower)) next.emails.push(lower);
      }

      const now = new Date().toISOString();
      const platformAds = get().platformAds.map((a) => {
        if (
          (scope === 'adId' && a.adId20 === clean) ||
          (scope === 'appId' && a.userAppId === clean) ||
          (scope === 'projectId' && a.projectId === clean) ||
          (scope === 'email' && a.creatorEmail.toLowerCase() === clean.toLowerCase())
        ) {
          return {
            ...a,
            blocked: true,
            blockedReason: reason || a.blockedReason || 'Blocked via Admin Ads API Console.',
            blockedAt: now,
          };
        }
        return a;
      });

      set({ blockedAdRules: next, platformAds });
      persistPlatform({ ...extractPersistable(get()), blockedAdRules: next, platformAds });
    } catch (err) {
      console.error('blockAdByScope failed:', err);
    }
  },

  unblockAdByScope: (scope, value) => {
    try {
      const clean = value.trim();
      if (!clean) return;
      const cur = get().blockedAdRules;
      const next: BlockedAdRules = {
        adIds: scope === 'adId' ? cur.adIds.filter((x) => x !== clean) : [...cur.adIds],
        appIds: scope === 'appId' ? cur.appIds.filter((x) => x !== clean) : [...cur.appIds],
        projectIds:
          scope === 'projectId' ? cur.projectIds.filter((x) => x !== clean) : [...cur.projectIds],
        emails:
          scope === 'email'
            ? cur.emails.filter((x) => x.toLowerCase() !== clean.toLowerCase())
            : [...cur.emails],
      };

      const platformAds = get().platformAds.map((a) => {
        if (
          (scope === 'adId' && a.adId20 === clean) ||
          (scope === 'appId' && a.userAppId === clean) ||
          (scope === 'projectId' && a.projectId === clean) ||
          (scope === 'email' && a.creatorEmail.toLowerCase() === clean.toLowerCase())
        ) {
          return { ...a, blocked: false, blockedReason: undefined, blockedAt: undefined };
        }
        return a;
      });

      set({ blockedAdRules: next, platformAds });
      persistPlatform({ ...extractPersistable(get()), blockedAdRules: next, platformAds });
    } catch (err) {
      console.error('unblockAdByScope failed:', err);
    }
  },

  toggleBlockPlatformAd: (adId, block, reason) => {
    try {
      const now = new Date().toISOString();
      const target = get().platformAds.find((a) => a.id === adId);
      const cur = get().blockedAdRules;
      const adId20 = target?.adId20;
      const nextRules: BlockedAdRules = {
        ...cur,
        adIds:
          adId20 && block
            ? Array.from(new Set([...cur.adIds, adId20]))
            : adId20
            ? cur.adIds.filter((x) => x !== adId20)
            : cur.adIds,
      };
      const platformAds = get().platformAds.map((a) =>
        a.id === adId
          ? {
              ...a,
              blocked: block,
              blockedReason: block ? reason || 'Blocked by Admin' : undefined,
              blockedAt: block ? now : undefined,
            }
          : a
      );
      set({ platformAds, blockedAdRules: nextRules });
      persistPlatform({ ...extractPersistable(get()), platformAds, blockedAdRules: nextRules });
    } catch (err) {
      console.error('toggleBlockPlatformAd failed:', err);
    }
  },

  deleteUnifiedAd: (record) => {
    try {
      if (record.source === 'platform' && record.platformAdId) {
        const platformAds = get().platformAds.filter((a) => a.id !== record.platformAdId);
        set({ platformAds });
        persistPlatform({ ...extractPersistable(get()), platformAds });
      } else if (
        record.source === 'scene_widget' &&
        record.sceneProjectId &&
        record.sceneId &&
        record.widgetObjectId
      ) {
        const projects = get().projects.map((p) => {
          if (p.id !== record.sceneProjectId) return p;
          const nextScenes = p.projectData.scenes.map((sc) =>
            sc.id === record.sceneId
              ? { ...sc, objects: sc.objects.filter((o) => o.id !== record.widgetObjectId) }
              : sc
          );
          return {
            ...p,
            updatedAt: new Date().toISOString(),
            projectData: { ...p.projectData, scenes: nextScenes },
          };
        });
        set({ projects });
        persistPlatform({ ...extractPersistable(get()), projects });
      }
    } catch (err) {
      console.error('deleteUnifiedAd failed:', err);
    }
  },

  toggleFollowCreator: (creatorUserId) => {
    const curFollowed = get().followedCreatorIds;
    const isCurrentlyFollowing = curFollowed.includes(creatorUserId);
    const followedCreatorIds = isCurrentlyFollowing
      ? curFollowed.filter((id) => id !== creatorUserId)
      : [...curFollowed, creatorUserId];
    const creatorUsers = get().creatorUsers.map((u) => {
      if (u.id !== creatorUserId) return u;
      const baseCount = typeof u.followerCount === 'number' ? u.followerCount : 12;
      return {
        ...u,
        followerCount: isCurrentlyFollowing ? Math.max(0, baseCount - 1) : baseCount + 1,
      };
    });
    set({ followedCreatorIds, creatorUsers });
    persistPlatform({ ...extractPersistable(get()), followedCreatorIds, creatorUsers });
    return !isCurrentlyFollowing;
  },

  recordAdEvent: (input) => {
    try {
      const state = get();
      const nowIso = new Date().toISOString();
      const signedIn = Boolean(state.authSession?.signedIn);
      const guestId = getBrowserGuestViewerId();

      const viewerName = signedIn
        ? state.authSession.accountName || state.creatorProfile.name || 'Creator'
        : guestId;
      const viewerId = signedIn
        ? state.authSession.email || state.creatorProfile.email || state.creatorProfile.userAppId || guestId
        : guestId;
      const isGuest = !signedIn;

      const matchedAd = input.adId20
        ? state.platformAds.find((a) => a.adId20 === input.adId20)
        : undefined;

      const rawId = (input.adId20 || '').trim();
      const resolvedAdId20 =
        rawId ||
        matchedAd?.adId20 ||
        `DC_${(input.projectId || 'STUDIO').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)}_${(
          input.adName || 'AD'
        )
          .replace(/[^a-zA-Z0-9]/g, '')
          .slice(0, 8)}`.toUpperCase();

      const resolvedAdName =
        (input.adName || matchedAd?.name || 'Sponsored Placement').trim() || 'Sponsored Placement';
      const resolvedCreatorEmail = (
        input.creatorEmail ||
        matchedAd?.creatorEmail ||
        state.creatorProfile.email ||
        state.authSession.email ||
        'creator@darkcreate.studio'
      )
        .trim()
        .toLowerCase();
      const resolvedUserAppId =
        input.userAppId ||
        matchedAd?.userAppId ||
        state.creatorProfile.userAppId ||
        'DCAPP_PRIMARY01';
      const resolvedProjectId =
        input.projectId ||
        matchedAd?.projectId ||
        state.activeProjectId ||
        'home_featured';
      const resolvedIsAdsCode = Boolean(
        input.isAdsCode ||
          input.source === 'ads_code_embed' ||
          state.registeredAdTargets.some((t) => t.projectId === resolvedProjectId)
      );

      const safeWatchSec =
        typeof input.watchDurationSec === 'number' &&
        Number.isFinite(input.watchDurationSec) &&
        input.watchDurationSec > 0
          ? Number(input.watchDurationSec.toFixed(1))
          : 0;

      const prevStats = state.adStatsById[resolvedAdId20] || {
        adId20: resolvedAdId20,
        adName: resolvedAdName,
        creatorEmail: resolvedCreatorEmail,
        userAppId: resolvedUserAppId,
        projectId: resolvedProjectId,
        format: input.format || matchedAd?.format || 'banner',
        targetType: input.targetType || matchedAd?.targetType || 'studio_project',
        isAdsCode: resolvedIsAdsCode,
        views: 0,
        impressions: 0,
        watches: 0,
        totalWatchSeconds: 0,
        linkClicks: 0,
        lastViewedAt: nowIso,
      };

      const nextStats: AdPerformanceMetrics = {
        ...prevStats,
        adName: resolvedAdName,
        creatorEmail: resolvedCreatorEmail,
        userAppId: resolvedUserAppId,
        projectId: resolvedProjectId,
        format: input.format || prevStats.format,
        targetType: input.targetType || prevStats.targetType,
        isAdsCode: prevStats.isAdsCode || resolvedIsAdsCode,
        views:
          prevStats.views +
          (input.eventType === 'view' || (input.eventType === 'impression' && prevStats.views === 0)
            ? 1
            : input.eventType === 'impression'
            ? 1
            : 0),
        impressions: prevStats.impressions + (input.eventType === 'impression' ? 1 : 0),
        watches: prevStats.watches + (input.eventType === 'watch' ? 1 : 0),
        totalWatchSeconds: Number((prevStats.totalWatchSeconds + safeWatchSec).toFixed(1)),
        linkClicks: prevStats.linkClicks + (input.eventType === 'click' ? 1 : 0),
        lastViewedAt: nowIso,
      };

      const adStatsById = {
        ...state.adStatsById,
        [resolvedAdId20]: nextStats,
      };

      // Merge recent watch/click onto matching active viewer log within 90s to avoid noisy duplicates
      const existingIdx = state.adViewerLogs.findIndex((entry) => {
        if (
          entry.adId20 !== resolvedAdId20 ||
          entry.viewerId !== viewerId ||
          entry.source !== input.source
        ) {
          return false;
        }
        const ageMs = Date.now() - new Date(entry.timestamp).getTime();
        return Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= 90_000;
      });

      let adViewerLogs: AdViewerLogEntry[];
      if (
        existingIdx >= 0 &&
        (input.eventType === 'watch' || input.eventType === 'click')
      ) {
        adViewerLogs = state.adViewerLogs.map((entry, idx) =>
          idx === existingIdx
            ? {
                ...entry,
                watchDurationSec: Number((entry.watchDurationSec + safeWatchSec).toFixed(1)),
                clicked: entry.clicked || input.eventType === 'click',
                timestamp: entry.timestamp,
                isAdsCode: entry.isAdsCode || resolvedIsAdsCode,
              }
            : entry
        );
      } else {
        const logEntry: AdViewerLogEntry = {
          id: `avlog_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          adId20: resolvedAdId20,
          adName: resolvedAdName,
          creatorEmail: resolvedCreatorEmail,
          userAppId: resolvedUserAppId,
          projectId: resolvedProjectId,
          viewerName,
          viewerId,
          isGuest,
          timestamp: nowIso,
          watchDurationSec: safeWatchSec,
          clicked: input.eventType === 'click',
          source: input.source,
          isAdsCode: resolvedIsAdsCode,
        };
        adViewerLogs = [logEntry, ...state.adViewerLogs].slice(0, 250);
      }

      // If this event is an In-App Ad inside an app/game preview or widget, also roll into Date-Wise In-App Ads
      let dailyGameAppEarnings = state.dailyGameAppEarnings;
      if (
        (input.source === 'in_app_preview' || input.source === 'in_app_widget') &&
        (input.eventType === 'impression' || input.eventType === 'click')
      ) {
        const today = getLocalDateKey();
        const prevDay: DailyGameAppEarningEntry = dailyGameAppEarnings[today] || {
          date: today,
          downloaders: 0,
          activePlayers: [],
          activeUsersCount: 0,
          playSeconds: 0,
          inAppImpressions: 0,
          inAppClicks: 0,
          updatedAt: nowIso,
        };
        const nextDay: DailyGameAppEarningEntry = {
          ...prevDay,
          inAppImpressions:
            prevDay.inAppImpressions + (input.eventType === 'impression' ? 1 : 0),
          inAppClicks: prevDay.inAppClicks + (input.eventType === 'click' ? 1 : 0),
          updatedAt: nowIso,
        };
        dailyGameAppEarnings = { ...dailyGameAppEarnings, [today]: nextDay };
      }

      const updatedReferral = applyOngoingReferralShare(state, adStatsById, dailyGameAppEarnings);
      const referralState = updatedReferral ?? state.referralState;

      set({ adStatsById, adViewerLogs, dailyGameAppEarnings, referralState });
      persistPlatform({
        ...extractPersistable(get()),
        adStatsById,
        adViewerLogs,
        dailyGameAppEarnings,
        referralState,
      });
    } catch (err) {
      console.warn('recordAdEvent skipped safely:', err);
    }
  },

  recordAppDownloadEarning: (targetIdOrName) => {
    try {
      const state = get();
      if (
        targetIdOrName &&
        state.projects.some((p) => p.id === targetIdOrName && p.isBanned)
      ) {
        return;
      }
      const today = getLocalDateKey();
      const nowIso = new Date().toISOString();
      const prevDay: DailyGameAppEarningEntry = state.dailyGameAppEarnings[today] || {
        date: today,
        downloaders: 0,
        activePlayers: [],
        activeUsersCount: 0,
        playSeconds: 0,
        inAppImpressions: 0,
        inAppClicks: 0,
        updatedAt: nowIso,
      };
      const nextDay: DailyGameAppEarningEntry = {
        ...prevDay,
        downloaders: Math.max(0, prevDay.downloaders) + 1,
        updatedAt: nowIso,
      };

      const keys = Object.keys({ ...state.dailyGameAppEarnings, [today]: nextDay })
        .sort()
        .slice(-90);
      const dailyGameAppEarnings: Record<string, DailyGameAppEarningEntry> = {};
      for (const k of keys) {
        dailyGameAppEarnings[k] = k === today ? nextDay : state.dailyGameAppEarnings[k];
      }

      const updatedReferral = applyOngoingReferralShare(state, state.adStatsById, dailyGameAppEarnings);
      const referralState = updatedReferral ?? state.referralState;

      const adminTelemetry: AdminTelemetryState = {
        ...state.adminTelemetry,
        downloadSources: {
          ...state.adminTelemetry.downloadSources,
          on_download: (state.adminTelemetry.downloadSources.on_download || 0) + 1,
        },
        totalDownloads: (state.adminTelemetry.totalDownloads || 0) + 1,
        lastUpdatedAt: nowIso,
      };

      const storeCatalog = targetIdOrName
        ? state.storeCatalog.map((s) =>
            s.id === targetIdOrName ||
            s.sourceProjectId === targetIdOrName ||
            s.appName.toLowerCase() === targetIdOrName.toLowerCase()
              ? { ...s, downloads: Math.max(0, s.downloads || 0) + 1 }
              : s
          )
        : state.storeCatalog;

      set({ dailyGameAppEarnings, referralState, adminTelemetry, storeCatalog });
      const nextPersist = extractPersistable(get());
      persistPlatform(nextPersist);
      scheduleAdminTelemetrySync(nextPersist);
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch (err) {
      console.warn('recordAppDownloadEarning skipped safely:', err);
    }
  },

  recordAppPlaySession: (durationSeconds, playerKey) => {
    try {
      if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return;
      const state = get();
      const today = getLocalDateKey();
      const nowIso = new Date().toISOString();
      const resolvedPlayer = (
        playerKey ||
        (state.authSession.signedIn ? state.authSession.email : '') ||
        state.creatorProfile.email ||
        getBrowserGuestViewerId()
      )
        .trim()
        .toLowerCase();

      const prevDay: DailyGameAppEarningEntry = state.dailyGameAppEarnings[today] || {
        date: today,
        downloaders: 0,
        activePlayers: [],
        activeUsersCount: 0,
        playSeconds: 0,
        inAppImpressions: 0,
        inAppClicks: 0,
        updatedAt: nowIso,
      };

      const existingPlayers = Array.isArray(prevDay.activePlayers) ? prevDay.activePlayers : [];
      const nextPlayers =
        resolvedPlayer && !existingPlayers.includes(resolvedPlayer)
          ? [...existingPlayers, resolvedPlayer].slice(-5000)
          : existingPlayers;

      const nextDay: DailyGameAppEarningEntry = {
        ...prevDay,
        activePlayers: nextPlayers,
        activeUsersCount: nextPlayers.length,
        playSeconds: Number((Math.max(0, prevDay.playSeconds) + durationSeconds).toFixed(1)),
        updatedAt: nowIso,
      };

      const keys = Object.keys({ ...state.dailyGameAppEarnings, [today]: nextDay })
        .sort()
        .slice(-90);
      const dailyGameAppEarnings: Record<string, DailyGameAppEarningEntry> = {};
      for (const k of keys) {
        dailyGameAppEarnings[k] = k === today ? nextDay : state.dailyGameAppEarnings[k];
      }

      const updatedReferral = applyOngoingReferralShare(state, state.adStatsById, dailyGameAppEarnings);
      const referralState = updatedReferral ?? state.referralState;

      // Also track per-user & per-app play session hours in Admin Telemetry
      const identity = resolveCurrentTelemetryIdentity(state);
      const tKey = (playerKey ? playerKey.trim().toLowerCase() : '') || identity.userKey;
      const activeProject = state.projects.find((p) => p.id === state.activeProjectId);
      const appLabel = activeProject?.appName || activeProject?.gameName || 'Dark Create Play Mode';
      const existingUser = state.adminTelemetry.usersByKey[tKey];
      const nextAppSeconds = { ...(existingUser?.appOrGameSeconds || {}) };
      nextAppSeconds[appLabel] = Number(
        ((nextAppSeconds[appLabel] || 0) + durationSeconds).toFixed(1)
      );
      const nextUsersByKey: Record<string, UserSessionTelemetry> = {
        ...state.adminTelemetry.usersByKey,
        [tKey]: {
          userKey: tKey,
          displayName: existingUser?.displayName || identity.displayName,
          email: existingUser?.email || identity.email,
          loginCount: existingUser?.loginCount ?? (identity.isSignedIn ? 1 : 0),
          totalSeconds: Number(((existingUser?.totalSeconds || 0) + durationSeconds).toFixed(1)),
          appOrGameSeconds: nextAppSeconds,
          notificationsReceived: existingUser?.notificationsReceived ?? 0,
          isOnline: true,
          lastHeartbeatAt: nowIso,
          firstSeenAt: existingUser?.firstSeenAt || nowIso,
          lastSeenAt: nowIso,
          source: existingUser?.source || 'unknown_download',
          uninstalled: false,
        },
      };
      const onlineCount = countLiveOnlinePlayers(nextUsersByKey);
      const adminTelemetry: AdminTelemetryState = {
        ...state.adminTelemetry,
        usersByKey: nextUsersByKey,
        activePlayerSeries: appendActivePlayerSeriesPoint(
          state.adminTelemetry.activePlayerSeries,
          onlineCount,
          nowIso
        ),
        lastUpdatedAt: nowIso,
      };

      set({ dailyGameAppEarnings, referralState, adminTelemetry });
      const nextPersist = extractPersistable(get());
      persistPlatform(nextPersist);
      scheduleAdminTelemetrySync(nextPersist);
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch (err) {
      console.warn('recordAppPlaySession skipped safely:', err);
    }
  },

  ensureUserInviteCode: () => {
    try {
      const cur = get().referralState.inviteCode?.trim();
      if (cur) return cur;
      const nextCode = generateUserInviteCode();
      const referralState: ReferralState = {
        ...get().referralState,
        inviteCode: nextCode,
      };
      set({ referralState });
      persistPlatform({ ...extractPersistable(get()), referralState });
      return nextCode;
    } catch {
      return 'DCCREATOR';
    }
  },

  captureIncomingInviteCode: (rawPathOrCode) => {
    try {
      const raw = (rawPathOrCode || '').trim();
      if (!raw) return null;
      const pathMatch = raw.match(/\/invite\/([A-Za-z0-9_-]{4,32})/i);
      const extracted = (pathMatch ? pathMatch[1] : raw.replace(/[^A-Za-z0-9_-]/g, ''))
        .toUpperCase()
        .slice(0, 24);
      if (!extracted || extracted.length < 4) return null;
      set({ pendingInviteCodeInput: extracted });
      persistPlatform({ ...extractPersistable(get()), pendingInviteCodeInput: extracted });
      return extracted;
    } catch {
      return null;
    }
  },

  redeemInviteCode: (rawCode, joinerName, joinerEmail) => {
    try {
      const cleanCode = rawCode.trim().replace(/^\/+/, '').replace(/^invite\//i, '').toUpperCase();
      if (!cleanCode || cleanCode.length < 4) {
        return { ok: false, message: 'Please enter a valid invite code.' };
      }
      const state = get();
      const cleanEmail = (joinerEmail || state.authSession.email || state.creatorProfile.email || '')
        .trim()
        .toLowerCase();
      const cleanName =
        securityGuardService
          .sanitizeTextInput(
            joinerName || state.authSession.accountName || state.creatorProfile.name || 'Invited Creator',
            60
          )
          .trim() || 'Invited Creator';

      // Case 1: New user joining/registering via this creator's invite link -> credit $0.008 instant bonus
      if (cleanCode === state.referralState.inviteCode) {
        if (!cleanEmail) {
          return { ok: false, message: 'You cannot apply your own invite code without a new user email.' };
        }
        const alreadyCredited = state.referralState.invitedMembers.some(
          (m) => m.email.toLowerCase() === cleanEmail
        );
        if (alreadyCredited) {
          set({ pendingInviteCodeInput: null });
          persistPlatform({ ...extractPersistable(get()), pendingInviteCodeInput: null });
          return { ok: false, message: 'This invite code has already been credited for this account.' };
        }
        const newMember: ReferralInvitedMember = {
          id: `ref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: cleanName,
          email: cleanEmail,
          joinedAt: new Date().toISOString(),
          bonusCreditedUsd: REFERRAL_SIGNUP_BONUS_USD,
          memberEarningsUsd: 0,
          commissionEarnedUsd: 0,
        };
        const referralState: ReferralState = {
          ...state.referralState,
          invitedCount: state.referralState.invitedCount + 1,
          bonusEarnedUsd: Number(
            (state.referralState.bonusEarnedUsd + REFERRAL_SIGNUP_BONUS_USD).toFixed(4)
          ),
          invitedMembers: [newMember, ...state.referralState.invitedMembers].slice(0, 200),
        };
        const normalAlert: AdminNormalNotificationItem = {
          id: `anotif_${Date.now().toString(36)}`,
          title: 'New Referral Join Credited',
          message: `${cleanName} (${cleanEmail}) joined via invite code ${cleanCode}. Instant bonus $${REFERRAL_SIGNUP_BONUS_USD.toFixed(3)} credited.`,
          category: 'account',
          createdAt: new Date().toISOString(),
          read: false,
        };
        const adminNormalNotifications = [normalAlert, ...state.adminNormalNotifications].slice(0, 100);
        const nowIso = new Date().toISOString();
        const adminTelemetry: AdminTelemetryState = {
          ...state.adminTelemetry,
          downloadSources: {
            ...state.adminTelemetry.downloadSources,
            invite: (state.adminTelemetry.downloadSources.invite || 0) + 1,
          },
          totalDownloads: (state.adminTelemetry.totalDownloads || 0) + 1,
          lastUpdatedAt: nowIso,
        };
        set({
          referralState,
          pendingInviteCodeInput: null,
          adminNormalNotifications,
          adminTelemetry,
        });
        const nextPersist = extractPersistable(get());
        persistPlatform(nextPersist);
        scheduleAdminTelemetrySync(nextPersist);
        return {
          ok: true,
          message: `Invite applied! Credited $${REFERRAL_SIGNUP_BONUS_USD.toFixed(3)} referral bonus.`,
        };
      }

      // Case 2: Joining under another creator's invite code -> record referredByCode & bind ongoing 0.01% share
      if (state.referralState.referredByCode) {
        return {
          ok: false,
          message: `Your profile is already linked to invite code ${state.referralState.referredByCode}.`,
        };
      }
      const referralState: ReferralState = {
        ...state.referralState,
        referredByCode: cleanCode,
      };
      const normalAlert: AdminNormalNotificationItem = {
        id: `anotif_${Date.now().toString(36)}`,
        title: 'User Joined via Invite Link',
        message: `${cleanName}${cleanEmail ? ` (${cleanEmail})` : ''} registered with invite code ${cleanCode}. Inviter $0.008 bonus & 0.01% ongoing share linked.`,
        category: 'account',
        createdAt: new Date().toISOString(),
        read: false,
      };
      const adminNormalNotifications = [normalAlert, ...state.adminNormalNotifications].slice(0, 100);
      const nowIso = new Date().toISOString();
      const adminTelemetry: AdminTelemetryState = {
        ...state.adminTelemetry,
        downloadSources: {
          ...state.adminTelemetry.downloadSources,
          invite: (state.adminTelemetry.downloadSources.invite || 0) + 1,
        },
        totalDownloads: (state.adminTelemetry.totalDownloads || 0) + 1,
        lastUpdatedAt: nowIso,
      };
      set({
        referralState,
        pendingInviteCodeInput: null,
        adminNormalNotifications,
        adminTelemetry,
      });
      const nextPersist = extractPersistable(get());
      persistPlatform(nextPersist);
      scheduleAdminTelemetrySync(nextPersist);
      return {
        ok: true,
        message: `Joined using invite code ${cleanCode}. Inviter bonus ($0.008) & 0.01% share active.`,
      };
    } catch {
      return { ok: false, message: 'Could not process invite code.' };
    }
  },

  savePayoutInfo: (input) => {
    try {
      const method = input.method === 'paypal' ? 'paypal' : 'phonepe';
      const cleanPhoneName = securityGuardService
        .sanitizeTextInput(input.phonePeFullName || '', 80)
        .trim();
      const cleanPhoneNum = (input.phonePeNumber || '').replace(/[^\d+\-\s]/g, '').trim();
      const cleanUpi = securityGuardService.sanitizeTextInput(input.phonePeUpiId || '', 80).trim();
      const cleanNote = securityGuardService.sanitizeTextInput(input.phonePeNote || '', 120).trim();

      const cleanPaypalName = securityGuardService
        .sanitizeTextInput(input.paypalHolderName || '', 80)
        .trim();
      const cleanPaypalEmail = (input.paypalEmail || '').trim().toLowerCase();

      if (method === 'phonepe') {
        if (!cleanPhoneName) {
          return { ok: false, error: 'Please enter the Full Name for PhonePe payouts.' };
        }
        const digitsOnly = cleanPhoneNum.replace(/\D/g, '');
        if (digitsOnly.length < 10 || digitsOnly.length > 15) {
          return { ok: false, error: 'Please enter a valid PhonePe mobile number (10-15 digits).' };
        }
        if (!cleanUpi || !cleanUpi.includes('@') || cleanUpi.length < 5) {
          return { ok: false, error: 'Please enter a valid PhonePe UPI ID (for example, name@ybl).' };
        }
      } else {
        if (!cleanPaypalName) {
          return { ok: false, error: 'Please enter the PayPal Account Holder Name.' };
        }
        if (!isValidEmail(cleanPaypalEmail)) {
          return { ok: false, error: 'Please enter a valid PayPal Email address.' };
        }
      }

      const payoutInfo: PayoutInfoConfig = {
        method,
        phonePeFullName: cleanPhoneName,
        phonePeNumber: cleanPhoneNum,
        phonePeUpiId: cleanUpi,
        phonePeNote: cleanNote,
        paypalHolderName: cleanPaypalName,
        paypalEmail: cleanPaypalEmail,
        saved: true,
        updatedAt: new Date().toISOString(),
      };

      set({ payoutInfo });
      persistPlatform({ ...extractPersistable(get()), payoutInfo });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Failed to save payout details.' };
    }
  },

  requestWithdrawal: (rawAmount) => {
    try {
      const state = get();
      if (!state.payoutInfo.saved) {
        return {
          ok: false,
          error: 'Please save your PhonePe or PayPal payout information before withdrawing.',
        };
      }
      const amount = Number(rawAmount);
      if (!Number.isFinite(amount) || amount < MIN_WITHDRAWAL_USD) {
        return { ok: false, error: 'Minimum withdrawal amount is $100.' };
      }
      const roundedAmount = Number(amount.toFixed(2));
      const earnings = computeTotalPlatformEarningsUsd({
        adStatsById: state.adStatsById,
        dailyGameAppEarnings: state.dailyGameAppEarnings,
        platformAds: state.platformAds,
        registeredAdTargets: state.registeredAdTargets,
        referralState: state.referralState,
      });
      const availableBalance = Math.max(
        0,
        Number((earnings.grossTotalUsd - (state.walletDeductedUsd || 0)).toFixed(4))
      );

      if (roundedAmount > availableBalance + 0.0001) {
        return {
          ok: false,
          error: `Insufficient wallet balance. Available balance is $${availableBalance.toFixed(2)}.`,
        };
      }

      const method = state.payoutInfo.method;
      const isPhonePe = method === 'phonepe';
      const payoutCopyValue = isPhonePe
        ? state.payoutInfo.phonePeUpiId
        : state.payoutInfo.paypalEmail;
      const payoutDetailsSummary = isPhonePe
        ? `PhonePe · ${state.payoutInfo.phonePeFullName} · ${state.payoutInfo.phonePeNumber} · UPI: ${state.payoutInfo.phonePeUpiId}`
        : `PayPal · ${state.payoutInfo.paypalHolderName} · ${state.payoutInfo.paypalEmail}`;

      const req: WithdrawalRequest = {
        id: `wd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        userName: state.authSession.accountName || state.creatorProfile.name || 'Dark Create Creator',
        userEmail: state.authSession.email || state.creatorProfile.email || 'creator@darkcreate.studio',
        userAppId: state.creatorProfile.userAppId || 'DCAPP_PRIMARY01',
        amountUsd: roundedAmount,
        method,
        payoutDetailsSummary,
        payoutCopyValue,
        phonePeFullName: isPhonePe ? state.payoutInfo.phonePeFullName : undefined,
        phonePeNumber: isPhonePe ? state.payoutInfo.phonePeNumber : undefined,
        phonePeUpiId: isPhonePe ? state.payoutInfo.phonePeUpiId : undefined,
        paypalHolderName: !isPhonePe ? state.payoutInfo.paypalHolderName : undefined,
        paypalEmail: !isPhonePe ? state.payoutInfo.paypalEmail : undefined,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      const walletDeductedUsd = Number(((state.walletDeductedUsd || 0) + roundedAmount).toFixed(4));
      const withdrawalRequests = [req, ...state.withdrawalRequests].slice(0, 120);

      set({ walletDeductedUsd, withdrawalRequests });
      persistPlatform({ ...extractPersistable(get()), walletDeductedUsd, withdrawalRequests });

      const decoded = readConvertedConnector(state.apiConnector);
      if (decoded.firebaseConfig) {
        const ownerId = resolveFirebaseOwnerId(state.creatorProfile, state.authSession);
        void saveWithdrawalRequestToFirebase(decoded.firebaseConfig, req, ownerId);
      }
      return { ok: true, request: req };
    } catch {
      return { ok: false, error: 'Could not process withdrawal request.' };
    }
  },

  approveWithdrawalRequest: (requestId) => {
    try {
      const state = get();
      const target = state.withdrawalRequests.find((r) => r.id === requestId);
      if (!target || target.status !== 'pending') {
        return { ok: false, error: 'Only pending withdrawal requests can be approved.' };
      }
      const now = new Date().toISOString();
      const methodLabel = target.method === 'phonepe' ? 'PhonePe' : 'PayPal';
      const withdrawalRequests = state.withdrawalRequests.map((r) =>
        r.id === requestId ? { ...r, status: 'approved' as const, reviewedAt: now } : r
      );

      const userNotice: ModerationNotification = {
        id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        recipientEmail: target.userEmail,
        targetType: 'payout',
        targetId: target.id,
        targetName: `$${target.amountUsd.toFixed(2)} ${methodLabel} Withdrawal`,
        action: 'payout_approved',
        reason: `Your withdrawal request of $${target.amountUsd.toFixed(2)} via ${methodLabel} has been approved. Approved payouts reflect in your PhonePe/PayPal account within 24 hours.`,
        createdAt: now,
        read: false,
      };
      const notifications = [userNotice, ...state.notifications].slice(0, 60);
      const adminTelemetry = bumpUserNotificationMetric(state.adminTelemetry, target.userEmail);

      set({ withdrawalRequests, notifications, adminTelemetry });
      persistPlatform({
        ...extractPersistable(get()),
        withdrawalRequests,
        notifications,
        adminTelemetry,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Failed to approve withdrawal request.' };
    }
  },

  declineWithdrawalRequest: (requestId) => {
    try {
      const state = get();
      const target = state.withdrawalRequests.find((r) => r.id === requestId);
      if (!target || target.status !== 'pending') {
        return { ok: false, error: 'Only pending withdrawal requests can be declined.' };
      }
      const now = new Date().toISOString();
      const methodLabel = target.method === 'phonepe' ? 'PhonePe' : 'PayPal';
      const withdrawalRequests = state.withdrawalRequests.map((r) =>
        r.id === requestId ? { ...r, status: 'declined' as const, reviewedAt: now } : r
      );

      // Refund exact deducted amount back to wallet balance
      const walletDeductedUsd = Math.max(
        0,
        Number(((state.walletDeductedUsd || 0) - target.amountUsd).toFixed(4))
      );

      const userNotice: ModerationNotification = {
        id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        recipientEmail: target.userEmail,
        targetType: 'payout',
        targetId: target.id,
        targetName: `$${target.amountUsd.toFixed(2)} ${methodLabel} Withdrawal`,
        action: 'payout_declined',
        reason:
          'Your withdrawal request was not approved. Please try again. Your deducted balance has been returned to your wallet, and approved payouts reflect in your PhonePe/PayPal account within 24 hours.',
        createdAt: now,
        read: false,
      };
      const notifications = [userNotice, ...state.notifications].slice(0, 60);
      const adminTelemetry = bumpUserNotificationMetric(state.adminTelemetry, target.userEmail);

      set({ withdrawalRequests, walletDeductedUsd, notifications, adminTelemetry });
      persistPlatform({
        ...extractPersistable(get()),
        withdrawalRequests,
        walletDeductedUsd,
        notifications,
        adminTelemetry,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Failed to decline withdrawal request.' };
    }
  },

  markAdminNormalNotificationRead: (id) => {
    const adminNormalNotifications = get().adminNormalNotifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    set({ adminNormalNotifications });
    persistPlatform({ ...extractPersistable(get()), adminNormalNotifications });
  },

  clearAdminNormalNotifications: () => {
    set({ adminNormalNotifications: [] });
    persistPlatform({ ...extractPersistable(get()), adminNormalNotifications: [] });
  },

  startFirebaseRealtimeSync: () => {
    try {
      const state = get();
      if (!state.authSession.signedIn) return;
      const decoded = readConvertedConnector(state.apiConnector);
      const cfg = decoded.firebaseConfig;
      if (!cfg) return;

      if (workspaceRealtimeUnsub) {
        workspaceRealtimeUnsub();
        workspaceRealtimeUnsub = null;
      }

      const ownerId = resolveFirebaseOwnerId(state.creatorProfile, state.authSession);
      workspaceRealtimeUnsub = subscribeUserWorkspaceFirebase(cfg, ownerId, (remote) => {
        try {
          if (!remote || remote.clientWriteId === CLIENT_WRITE_ID) return;
          const cur = get();
          if (!cur.authSession.signedIn) return;
          const nextProjects = Array.isArray(remote.projects) ? remote.projects : cur.projects;
          set({
            projects: nextProjects,
            activeProjectId:
              nextProjects.find((p) => p.id === cur.activeProjectId)?.id ??
              nextProjects[0]?.id ??
              null,
            platformAds: Array.isArray(remote.platformAds) ? remote.platformAds : cur.platformAds,
            registeredAdTargets: Array.isArray(remote.registeredAdTargets)
              ? remote.registeredAdTargets
              : cur.registeredAdTargets,
            adViewerLogs: Array.isArray(remote.adViewerLogs)
              ? remote.adViewerLogs
              : cur.adViewerLogs,
            adStatsById: remote.adStatsById || cur.adStatsById,
            dailyGameAppEarnings: remote.dailyGameAppEarnings || cur.dailyGameAppEarnings,
            payoutInfo: remote.payoutInfo || cur.payoutInfo,
            referralState: remote.referralState || cur.referralState,
            withdrawalRequests: Array.isArray(remote.withdrawalRequests)
              ? remote.withdrawalRequests
              : cur.withdrawalRequests,
            walletDeductedUsd:
              typeof remote.walletDeductedUsd === 'number'
                ? remote.walletDeductedUsd
                : cur.walletDeductedUsd,
          });
        } catch {
          // Ignore malformed remote snapshot cleanly
        }
      });
    } catch {
      // Safe non-fatal fallback
    }
  },

  stopFirebaseRealtimeSync: () => {
    if (workspaceRealtimeUnsub) {
      try {
        workspaceRealtimeUnsub();
      } catch {
        // Ignore cleanup errors
      }
      workspaceRealtimeUnsub = null;
    }
    if (workspaceSyncTimer !== null) {
      window.clearTimeout(workspaceSyncTimer);
      workspaceSyncTimer = null;
    }
  },

  issueEmailOtpNotification: ({ email, otpCode, purpose, createdAt, expiresAtMs }) => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail) return;
      const nowIso = createdAt || new Date().toISOString();
      const expMs = typeof expiresAtMs === 'number' ? expiresAtMs : Date.now() + 10 * 60 * 1000;
      const welcomeOtpNotice: ModerationNotification = {
        id: `notif_otp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        recipientEmail: normalizedEmail,
        targetType: 'welcome_otp',
        targetId: purpose,
        targetName: 'Welcome · Email Verification OTP',
        action: 'welcome_otp',
        reason: `Welcome to Dark Create! Use your 6-digit verification code below to verify ${normalizedEmail}. This code expires in 10 minutes.`,
        otpCode,
        otpExpiresAt: new Date(expMs).toISOString(),
        createdAt: nowIso,
        read: false,
      };

      const filtered = get().notifications.filter(
        (n) =>
          !(
            n.targetType === 'welcome_otp' &&
            n.recipientEmail.toLowerCase() === normalizedEmail
          )
      );
      const notifications = [welcomeOtpNotice, ...filtered].slice(0, 60);
      const adminTelemetry = bumpUserNotificationMetric(get().adminTelemetry, normalizedEmail);
      set({ notifications, adminTelemetry });
      persistPlatform({ ...extractPersistable(get()), notifications, adminTelemetry });

      const decoded = readConvertedConnector(get().apiConnector);
      if (decoded.firebaseConfig) {
        void createFirebaseOtpSession(decoded.firebaseConfig, {
          email: normalizedEmail,
          otpCode,
          purpose,
          createdAt: nowIso,
          expiresAtMs: expMs,
        });
        void triggerFirebaseEmailVerificationIfSignedIn(decoded.firebaseConfig);
      }
    } catch {
      // Safe fallback
    }
  },

  markEmailVerifiedState: async (email, purpose = 'login_scene') => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail) return;
      const state = get();
      const creatorProfile: CreatorProfile = {
        ...state.creatorProfile,
        email: state.creatorProfile.email || normalizedEmail,
        emailVerified: true,
      };
      const authSession: AuthSessionState = {
        ...state.authSession,
        email: state.authSession.email || normalizedEmail,
        emailVerified: true,
      };
      const twoFactorConfig: TwoFactorConfig = {
        ...state.twoFactorConfig,
        primaryEmailVerified: true,
      };
      const notifications = state.notifications.map((n) =>
        n.targetType === 'welcome_otp' && n.recipientEmail.toLowerCase() === normalizedEmail
          ? { ...n, read: true, otpCode: undefined }
          : n
      );
      set({ creatorProfile, authSession, twoFactorConfig, notifications });
      persistPlatform(extractPersistable(get()));

      const decoded = readConvertedConnector(get().apiConnector);
      if (decoded.firebaseConfig) {
        const ownerId = resolveFirebaseOwnerId(creatorProfile, authSession);
        await markFirebaseEmailVerified(decoded.firebaseConfig, {
          ownerId,
          email: normalizedEmail,
          purpose,
        });
      }
    } catch {
      // Safe fallback
    }
  },

  recordPlayerHeartbeat: (appName, sourceHint, elapsedSeconds = 0) => {
    try {
      const state = get();
      const nowIso = new Date().toISOString();
      const identity = resolveCurrentTelemetryIdentity(state);
      const existing = state.adminTelemetry.usersByKey[identity.userKey];
      const safeElapsed =
        typeof elapsedSeconds === 'number' && Number.isFinite(elapsedSeconds) && elapsedSeconds > 0
          ? elapsedSeconds
          : 0;

      const appSeconds = { ...(existing?.appOrGameSeconds || {}) };
      if (safeElapsed > 0) {
        const resolvedApp =
          (appName || '').trim() ||
          state.projects.find((p) => p.id === state.activeProjectId)?.appName ||
          'Dark Create App';
        appSeconds[resolvedApp] = Number(((appSeconds[resolvedApp] || 0) + safeElapsed).toFixed(1));
      }

      const nextUser: UserSessionTelemetry = {
        userKey: identity.userKey,
        displayName: existing?.displayName && existing.displayName !== 'Guest Player'
          ? identity.isSignedIn
            ? identity.displayName
            : existing.displayName
          : identity.displayName,
        email: identity.email || existing?.email || '',
        loginCount: existing?.loginCount ?? (identity.isSignedIn ? 1 : 0),
        totalSeconds: Number(((existing?.totalSeconds || 0) + safeElapsed).toFixed(1)),
        appOrGameSeconds: appSeconds,
        notificationsReceived: existing?.notificationsReceived ?? 0,
        isOnline: true,
        lastHeartbeatAt: nowIso,
        firstSeenAt: existing?.firstSeenAt || nowIso,
        lastSeenAt: nowIso,
        source: existing?.source || sourceHint || 'unknown_download',
        uninstalled: false,
      };

      const nextUsersByKey: Record<string, UserSessionTelemetry> = {
        ...state.adminTelemetry.usersByKey,
        [identity.userKey]: nextUser,
      };
      const onlineCount = countLiveOnlinePlayers(nextUsersByKey);
      const adminTelemetry: AdminTelemetryState = {
        ...state.adminTelemetry,
        usersByKey: nextUsersByKey,
        activePlayerSeries: appendActivePlayerSeriesPoint(
          state.adminTelemetry.activePlayerSeries,
          onlineCount,
          nowIso
        ),
        lastUpdatedAt: nowIso,
      };

      set({ adminTelemetry });
      const nextPersist = extractPersistable(get());
      persistPlatform(nextPersist);
      scheduleAdminTelemetrySync(nextPersist);
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch {
      // Non-fatal telemetry guard
    }
  },

  markCurrentPlayerOffline: () => {
    try {
      const state = get();
      const identity = resolveCurrentTelemetryIdentity(state);
      const existing = state.adminTelemetry.usersByKey[identity.userKey];
      if (!existing || !existing.isOnline) return;
      const nowIso = new Date().toISOString();
      const nextUsersByKey: Record<string, UserSessionTelemetry> = {
        ...state.adminTelemetry.usersByKey,
        [identity.userKey]: {
          ...existing,
          isOnline: false,
          lastSeenAt: nowIso,
        },
      };
      const onlineCount = countLiveOnlinePlayers(nextUsersByKey);
      const adminTelemetry: AdminTelemetryState = {
        ...state.adminTelemetry,
        usersByKey: nextUsersByKey,
        activePlayerSeries: appendActivePlayerSeriesPoint(
          state.adminTelemetry.activePlayerSeries,
          onlineCount,
          nowIso
        ),
        lastUpdatedAt: nowIso,
      };
      set({ adminTelemetry });
      const nextPersist = extractPersistable(get());
      persistPlatform(nextPersist);
      scheduleAdminTelemetrySync(nextPersist);
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch {
      // Safe unload fallback
    }
  },

  recordAcquisitionDownload: (source, detailLabel) => {
    try {
      const state = get();
      const nowIso = new Date().toISOString();
      const identity = resolveCurrentTelemetryIdentity(state);
      const existing = state.adminTelemetry.usersByKey[identity.userKey];

      const nextUsersByKey: Record<string, UserSessionTelemetry> = {
        ...state.adminTelemetry.usersByKey,
        [identity.userKey]: {
          userKey: identity.userKey,
          displayName: existing?.displayName || identity.displayName || detailLabel || 'Player',
          email: existing?.email || identity.email || '',
          loginCount: existing?.loginCount ?? (identity.isSignedIn ? 1 : 0),
          totalSeconds: existing?.totalSeconds ?? 0,
          appOrGameSeconds: existing?.appOrGameSeconds ?? {},
          notificationsReceived: existing?.notificationsReceived ?? 0,
          isOnline: existing?.isOnline ?? true,
          lastHeartbeatAt: existing?.lastHeartbeatAt || nowIso,
          firstSeenAt: existing?.firstSeenAt || nowIso,
          lastSeenAt: nowIso,
          source: existing?.source || source,
          uninstalled: false,
        },
      };

      const adminTelemetry: AdminTelemetryState = {
        ...state.adminTelemetry,
        usersByKey: nextUsersByKey,
        downloadSources: {
          ...state.adminTelemetry.downloadSources,
          [source]: (state.adminTelemetry.downloadSources[source] || 0) + 1,
        },
        totalDownloads: (state.adminTelemetry.totalDownloads || 0) + 1,
        lastUpdatedAt: nowIso,
      };

      set({ adminTelemetry });
      const nextPersist = extractPersistable(get());
      persistPlatform(nextPersist);
      scheduleAdminTelemetrySync(nextPersist);
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch {
      // Non-fatal acquisition tracking guard
    }
  },

  recordAppUninstallSignal: () => {
    try {
      const state = get();
      const nowIso = new Date().toISOString();
      const identity = resolveCurrentTelemetryIdentity(state);
      const existing = state.adminTelemetry.usersByKey[identity.userKey];

      const nextUsersByKey: Record<string, UserSessionTelemetry> = {
        ...state.adminTelemetry.usersByKey,
        [identity.userKey]: {
          userKey: identity.userKey,
          displayName: existing?.displayName || identity.displayName,
          email: existing?.email || identity.email,
          loginCount: existing?.loginCount ?? 0,
          totalSeconds: existing?.totalSeconds ?? 0,
          appOrGameSeconds: existing?.appOrGameSeconds ?? {},
          notificationsReceived: existing?.notificationsReceived ?? 0,
          isOnline: false,
          lastHeartbeatAt: existing?.lastHeartbeatAt || nowIso,
          firstSeenAt: existing?.firstSeenAt || nowIso,
          lastSeenAt: nowIso,
          source: 'not_now_yet',
          uninstalled: true,
        },
      };

      const onlineCount = countLiveOnlinePlayers(nextUsersByKey);
      const adminTelemetry: AdminTelemetryState = {
        ...state.adminTelemetry,
        usersByKey: nextUsersByKey,
        downloadSources: {
          ...state.adminTelemetry.downloadSources,
          not_now_yet: (state.adminTelemetry.downloadSources.not_now_yet || 0) + 1,
        },
        activePlayerSeries: appendActivePlayerSeriesPoint(
          state.adminTelemetry.activePlayerSeries,
          onlineCount,
          nowIso
        ),
        lastUpdatedAt: nowIso,
      };

      set({ adminTelemetry });
      const nextPersist = extractPersistable(get());
      persistPlatform(nextPersist);
      scheduleAdminTelemetrySync(nextPersist);
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch {
      // Safe fallback
    }
  },

  submitUserReport: ({ targetType, targetName, targetId, category, reason }) => {
    try {
      const cleanTarget = securityGuardService.sanitizeTextInput(targetName || '', 90).trim();
      const cleanCategory =
        securityGuardService.sanitizeTextInput(category || '', 60).trim() || 'General';
      const cleanReason = securityGuardService.sanitizeTextInput(reason || '', 600).trim();

      if (!cleanTarget) {
        return {
          ok: false,
          error:
            targetType === 'user'
              ? 'Please select or enter the user you are reporting.'
              : 'Please select the app/game you are reporting.',
        };
      }
      if (!cleanReason || cleanReason.length < 5) {
        return { ok: false, error: 'Please describe the issue (at least 5 characters).' };
      }

      const state = get();
      const identity = resolveCurrentTelemetryIdentity(state);
      const nowIso = new Date().toISOString();

      const report: UserReportItem = {
        id: `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        targetType,
        targetName: cleanTarget,
        targetId: targetId ? securityGuardService.sanitizeTextInput(targetId, 80).trim() : undefined,
        reporterName: identity.displayName || 'User',
        reporterEmail: identity.email || '',
        reporterId: identity.userKey,
        category: cleanCategory,
        reason: cleanReason,
        createdAt: nowIso,
        status: 'open',
      };

      const adminAlert: AdminNormalNotificationItem = {
        id: `anotif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 4)}`,
        title: `New ${targetType === 'user' ? 'User' : 'App'} Report: ${cleanTarget}`,
        message: `${report.reporterName}${
          report.reporterEmail ? ` (${report.reporterEmail})` : ''
        } reported ${cleanTarget} [${cleanCategory}]: ${cleanReason.slice(0, 140)}`,
        category: 'report',
        createdAt: nowIso,
        read: false,
      };

      const userReports = [report, ...state.userReports].slice(0, 200);
      const adminNormalNotifications = [adminAlert, ...state.adminNormalNotifications].slice(0, 100);

      set({ userReports, adminNormalNotifications });
      const nextPersist = extractPersistable(get());
      persistPlatform(nextPersist);
      broadcastRealtimeTelemetryUpdate('reports');

      const decoded = readConvertedConnector(state.apiConnector);
      if (decoded.firebaseConfig) {
        void saveUserReportToFirebase(decoded.firebaseConfig, report);
      }

      return { ok: true, report };
    } catch {
      return { ok: false, error: 'Unable to submit report right now. Please try again.' };
    }
  },

  updateReportStatus: (reportId, status) => {
    try {
      const state = get();
      const userReports = state.userReports.map((r) =>
        r.id === reportId ? { ...r, status } : r
      );
      set({ userReports });
      persistPlatform(extractPersistable(get()));
      broadcastRealtimeTelemetryUpdate('reports');

      const decoded = readConvertedConnector(state.apiConnector);
      if (decoded.firebaseConfig) {
        void updateReportStatusInFirebase(decoded.firebaseConfig, reportId, status);
      }
    } catch {
      // Safe fallback
    }
  },

  syncTelemetryFromStorageSnapshot: () => {
    try {
      const fresh = loadPlatformState();
      set({
        adminTelemetry: fresh.adminTelemetry,
        userReports: fresh.userReports,
        adminNormalNotifications: fresh.adminNormalNotifications,
        premiumConfig: fresh.premiumConfig,
        premiumPaymentRequests: fresh.premiumPaymentRequests,
        userPaidSubscriptions: fresh.userPaidSubscriptions,
      });
    } catch {
      // Ignore malformed cross-tab snapshot cleanly
    }
  },

  startAdminRealtimeSync: () => {
    try {
      const state = get();
      const decoded = readConvertedConnector(state.apiConnector);
      const cfg = decoded.firebaseConfig;
      if (!cfg) return;

      if (adminTelemetryUnsub) {
        adminTelemetryUnsub();
        adminTelemetryUnsub = null;
      }
      if (adminReportsUnsub) {
        adminReportsUnsub();
        adminReportsUnsub = null;
      }

      adminTelemetryUnsub = subscribeAdminTelemetryFirebase(cfg, (remote) => {
        try {
          if (!remote || remote.clientWriteId === CLIENT_WRITE_ID) return;
          const normalized = normalizeAdminTelemetry(remote);
          set({ adminTelemetry: normalized });
        } catch {
          // Ignore malformed telemetry payload
        }
      });

      adminReportsUnsub = subscribeReportsFirebase(cfg, (remoteReports) => {
        try {
          if (!Array.isArray(remoteReports)) return;
          const localReports = get().userReports;
          const map = new Map<string, UserReportItem>();
          for (const r of localReports) map.set(r.id, r);
          for (const r of remoteReports) map.set(r.id, r);
          const merged = Array.from(map.values())
            .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
            .slice(0, 200);
          set({ userReports: merged });
        } catch {
          // Safe fallback
        }
      });
    } catch {
      // Safe fallback
    }
  },

  stopAdminRealtimeSync: () => {
    if (adminTelemetryUnsub) {
      try {
        adminTelemetryUnsub();
      } catch {
        // Ignore cleanup errors
      }
      adminTelemetryUnsub = null;
    }
    if (adminReportsUnsub) {
      try {
        adminReportsUnsub();
      } catch {
        // Ignore cleanup errors
      }
      adminReportsUnsub = null;
    }
    if (telemetrySyncTimer !== null) {
      window.clearTimeout(telemetrySyncTimer);
      telemetrySyncTimer = null;
    }
  },

  togglePremiumSectionLock: (sectionKey, forceValue) => {
    try {
      const state = get();
      const currentVal = Boolean(state.premiumConfig.sectionLocks?.[sectionKey]);
      const nextVal = typeof forceValue === 'boolean' ? forceValue : !currentVal;
      const premiumConfig: AdminPremiumConfig = {
        ...state.premiumConfig,
        sectionLocks: {
          ...state.premiumConfig.sectionLocks,
          [sectionKey]: nextVal,
        },
        updatedAt: new Date().toISOString(),
      };
      set({ premiumConfig });
      persistPlatform({ ...extractPersistable(get()), premiumConfig });
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch {
      // Safe guard
    }
  },

  setAllPremiumSectionLocks: (enabled) => {
    try {
      const state = get();
      const sectionLocks = createDefaultSectionLocks();
      for (const item of PREMIUM_SECTION_CATALOG) {
        sectionLocks[item.key] = Boolean(enabled);
      }
      const premiumConfig: AdminPremiumConfig = {
        ...state.premiumConfig,
        sectionLocks,
        updatedAt: new Date().toISOString(),
      };
      set({ premiumConfig });
      persistPlatform({ ...extractPersistable(get()), premiumConfig });
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch {
      // Safe guard
    }
  },

  updateAdminPremiumPaymentInfo: ({ adminUpiId, adminQrImageUrl }) => {
    try {
      const state = get();
      const nextUpi =
        adminUpiId !== undefined
          ? securityGuardService.sanitizeTextInput(adminUpiId, 120).trim()
          : state.premiumConfig.adminUpiId;

      if (adminUpiId !== undefined && (!nextUpi || !nextUpi.includes('@'))) {
        return {
          ok: false,
          error: 'Please enter a valid UPI ID (for example: yourname@ybl or merchant@okaxis).',
        };
      }

      const nextQr =
        adminQrImageUrl !== undefined ? adminQrImageUrl : state.premiumConfig.adminQrImageUrl;

      const premiumConfig: AdminPremiumConfig = {
        ...state.premiumConfig,
        adminUpiId: nextUpi,
        adminQrImageUrl: nextQr,
        updatedAt: new Date().toISOString(),
      };
      set({ premiumConfig });
      persistPlatform({ ...extractPersistable(get()), premiumConfig });
      broadcastRealtimeTelemetryUpdate('telemetry');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Failed to save Admin QR/UPI configuration.' };
    }
  },

  activateAdminOnFreeCustomDuration: ({ days, months, years }) => {
    try {
      const calc = computeCustomFreeDuration({ days, months, years });
      if (calc.totalDays <= 0 || calc.totalDurationMs <= 0) {
        return {
          ok: false,
          totalDays: 0,
          label: '0 Days',
          error: 'Enter at least 1 day, 1 month, or 1 year for On Free duration.',
        };
      }
      const nowMs = Date.now();
      const expiresAtMs = nowMs + calc.totalDurationMs;
      const state = get();
      const premiumConfig: AdminPremiumConfig = {
        ...state.premiumConfig,
        freeWindow: {
          enabled: true,
          mode: 'admin_custom',
          startAt: new Date(nowMs).toISOString(),
          expiresAt: new Date(expiresAtMs).toISOString(),
          startAtMs: nowMs,
          expiresAtMs,
          customDays: calc.days,
          customMonths: calc.months,
          customYears: calc.years,
          totalDays: calc.totalDays,
          autoLockedAt: undefined,
        },
        updatedAt: new Date(nowMs).toISOString(),
      };
      set({ premiumConfig });
      persistPlatform({ ...extractPersistable(get()), premiumConfig });
      broadcastRealtimeTelemetryUpdate('telemetry');
      return { ok: true, totalDays: calc.totalDays, label: calc.label };
    } catch {
      return {
        ok: false,
        totalDays: 0,
        label: '0 Days',
        error: 'Unable to activate custom On Free duration.',
      };
    }
  },

  deactivateAdminFreePremium: () => {
    try {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const state = get();
      const premiumConfig: AdminPremiumConfig = {
        ...state.premiumConfig,
        freeWindow: {
          ...state.premiumConfig.freeWindow,
          enabled: false,
          mode: 'manual_off',
          expiresAt: nowIso,
          expiresAtMs: nowMs,
          autoLockedAt: nowIso,
        },
        updatedAt: nowIso,
      };
      set({ premiumConfig });
      persistPlatform({ ...extractPersistable(get()), premiumConfig });
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch {
      // Safe guard
    }
  },

  resetDefaultTwoYearFreePremium: () => {
    try {
      const nowMs = Date.now();
      const state = get();
      const premiumConfig: AdminPremiumConfig = {
        ...state.premiumConfig,
        freeWindow: createDefaultFreePremiumWindow(nowMs),
        updatedAt: new Date(nowMs).toISOString(),
      };
      set({ premiumConfig });
      persistPlatform({ ...extractPersistable(get()), premiumConfig });
      broadcastRealtimeTelemetryUpdate('telemetry');
    } catch {
      // Safe guard
    }
  },

  checkAndAutoLockExpiredPremium: () => {
    try {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const state = get();
      let changed = false;

      let nextPremiumConfig = state.premiumConfig;
      const fw = state.premiumConfig.freeWindow;
      if (fw.enabled && nowMs >= fw.expiresAtMs) {
        nextPremiumConfig = {
          ...state.premiumConfig,
          freeWindow: {
            ...fw,
            enabled: false,
            mode: 'expired_locked',
            autoLockedAt: nowIso,
          },
          updatedAt: nowIso,
        };
        changed = true;
      }

      let nextSubscriptions = state.userPaidSubscriptions;
      for (const [key, sub] of Object.entries(state.userPaidSubscriptions)) {
        if (sub && sub.active && nowMs >= sub.expiresAtMs) {
          if (nextSubscriptions === state.userPaidSubscriptions) {
            nextSubscriptions = { ...state.userPaidSubscriptions };
          }
          nextSubscriptions[key] = {
            ...sub,
            active: false,
            autoLockedAt: nowIso,
          };
          changed = true;
        }
      }

      if (changed) {
        set({
          premiumConfig: nextPremiumConfig,
          userPaidSubscriptions: nextSubscriptions,
        });
        persistPlatform({
          ...extractPersistable(get()),
          premiumConfig: nextPremiumConfig,
          userPaidSubscriptions: nextSubscriptions,
        });
      }
    } catch {
      // Non-blocking expiry check fallback
    }
  },

  submitPremiumPaymentRequest: ({ amountPaid, userUpiId, transactionNote }) => {
    try {
      const cleanUpi = securityGuardService.sanitizeTextInput(userUpiId || '', 120).trim();
      if (!cleanUpi || !cleanUpi.includes('@')) {
        return {
          ok: false,
          error: 'Please enter your valid UPI ID (e.g. yourname@ybl or number@upi) so Admin can verify your payment.',
        };
      }

      const safeAmount = Math.round(Number(amountPaid) || 0);
      if (!Number.isFinite(safeAmount) || safeAmount < 100) {
        return {
          ok: false,
          error: 'Please select a plan or enter a valid payment amount (minimum 100; standard 1 Month is 1,000).',
        };
      }

      const calc = calculatePremiumDurationFromAmount(safeAmount);
      if (calc.totalDays <= 0) {
        return {
          ok: false,
          error: 'Unable to calculate duration for this amount. Please enter a valid amount.',
        };
      }

      const state = get();
      const identity = resolveCurrentTelemetryIdentity(state);
      const userEmail = (state.authSession.email || state.creatorProfile.email || identity.email || '')
        .trim()
        .toLowerCase();
      const userName =
        (state.authSession.accountName || state.creatorProfile.name || identity.displayName || 'Creator').trim();
      const userAppId = state.creatorProfile.userAppId || generateUserAppId();
      const userKey = userEmail || userAppId || identity.userKey;
      const nowIso = new Date().toISOString();

      const request: PremiumPaymentRequest = {
        id: `prm_req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        userKey,
        userName,
        userEmail,
        userAppId,
        userUpiId: cleanUpi,
        transactionNote: transactionNote
          ? securityGuardService.sanitizeTextInput(transactionNote, 180).trim()
          : undefined,
        amountPaid: calc.amount,
        calculatedMonths: calc.months,
        calculatedDays: calc.days,
        totalDays: calc.totalDays,
        totalDurationMs: calc.totalDurationMs,
        matchedPlanId: calc.matchedPlanId,
        discountPercent: calc.discountPercent,
        status: 'pending',
        createdAt: nowIso,
      };

      const premiumPaymentRequests = [request, ...state.premiumPaymentRequests].slice(0, 200);
      set({ premiumPaymentRequests });
      persistPlatform({ ...extractPersistable(get()), premiumPaymentRequests });
      broadcastRealtimeTelemetryUpdate('telemetry');

      return { ok: true, request };
    } catch {
      return {
        ok: false,
        error: 'Could not submit payment request right now. Please try again.',
      };
    }
  },

  acceptPremiumPaymentRequest: (requestId) => {
    try {
      const state = get();
      const req = state.premiumPaymentRequests.find((r) => r.id === requestId);
      if (!req) {
        return { ok: false, error: 'Payment request not found.' };
      }
      if (req.status === 'accepted') {
        return { ok: false, error: 'This payment request has already been accepted.' };
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      // If the user already has an active paid subscription, extend from its remaining time; otherwise start from now
      const existingSub = state.userPaidSubscriptions[req.userKey];
      const baseStartMs =
        existingSub && existingSub.active && existingSub.expiresAtMs > nowMs
          ? existingSub.expiresAtMs
          : nowMs;
      const durationMs =
        req.totalDurationMs > 0 ? req.totalDurationMs : Math.max(1, req.totalDays) * MS_PER_DAY;
      const expiresAtMs = baseStartMs + durationMs;
      const expiresAtIso = new Date(expiresAtMs).toISOString();

      const subscription: UserPaidSubscription = {
        userKey: req.userKey,
        userName: req.userName,
        userEmail: req.userEmail,
        active: true,
        amountPaid: req.amountPaid,
        months: req.calculatedMonths,
        days: req.calculatedDays,
        totalDays: req.totalDays,
        userUpiId: req.userUpiId,
        startAt: nowIso,
        expiresAt: expiresAtIso,
        startAtMs: nowMs,
        expiresAtMs,
        approvedRequestId: req.id,
        autoLockedAt: undefined,
      };

      const userPaidSubscriptions: Record<string, UserPaidSubscription> = {
        ...state.userPaidSubscriptions,
        [req.userKey]: subscription,
      };
      if (req.userEmail) {
        userPaidSubscriptions[req.userEmail.toLowerCase()] = subscription;
      }

      const premiumPaymentRequests = state.premiumPaymentRequests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'accepted' as const,
              reviewedAt: nowIso,
              declineReason: undefined,
              activatedStartAt: nowIso,
              activatedExpiresAt: expiresAtIso,
            }
          : r
      );

      const approvalNotification: ModerationNotification = {
        id: `notif_prm_ok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        recipientEmail: req.userEmail || state.creatorProfile.email,
        targetType: 'premium',
        targetId: req.id,
        targetName: `Premium Activated (${req.calculatedMonths}m ${req.calculatedDays}d)`,
        action: 'premium_approved',
        reason: `Your payment of ₹${req.amountPaid.toLocaleString()} (UPI: ${req.userUpiId}) was approved by Admin! Premium is active for ${req.calculatedMonths} month(s) and ${req.calculatedDays} day(s) (${req.totalDays} days total) until ${new Date(expiresAtMs).toLocaleDateString()}.`,
        createdAt: nowIso,
        read: false,
      };

      const notifications = [approvalNotification, ...state.notifications].slice(0, 60);
      const adminTelemetry = bumpUserNotificationMetric(
        state.adminTelemetry,
        approvalNotification.recipientEmail
      );

      set({
        premiumPaymentRequests,
        userPaidSubscriptions,
        notifications,
        adminTelemetry,
      });
      persistPlatform({
        ...extractPersistable(get()),
        premiumPaymentRequests,
        userPaidSubscriptions,
        notifications,
        adminTelemetry,
      });
      broadcastRealtimeTelemetryUpdate('telemetry');

      return { ok: true, subscription };
    } catch {
      return { ok: false, error: 'Failed to approve payment request.' };
    }
  },

  declinePremiumPaymentRequest: (requestId, declineReason) => {
    try {
      const state = get();
      const req = state.premiumPaymentRequests.find((r) => r.id === requestId);
      if (!req) {
        return { ok: false, error: 'Payment request not found.' };
      }

      const cleanReason =
        securityGuardService.sanitizeTextInput(declineReason || '', 400).trim() ||
        'Payment could not be verified on PhonePe / UPI statement. Please check your UPI ID and amount.';
      const nowIso = new Date().toISOString();

      const premiumPaymentRequests = state.premiumPaymentRequests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'declined' as const,
              reviewedAt: nowIso,
              declineReason: cleanReason,
            }
          : r
      );

      const declineNotification: ModerationNotification = {
        id: `notif_prm_dec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        recipientEmail: req.userEmail || state.creatorProfile.email,
        targetType: 'premium',
        targetId: req.id,
        targetName: `Premium Request Declined (₹${req.amountPaid.toLocaleString()})`,
        action: 'premium_declined',
        reason: cleanReason,
        createdAt: nowIso,
        read: false,
      };

      const notifications = [declineNotification, ...state.notifications].slice(0, 60);
      const adminTelemetry = bumpUserNotificationMetric(
        state.adminTelemetry,
        declineNotification.recipientEmail
      );

      set({
        premiumPaymentRequests,
        notifications,
        adminTelemetry,
      });
      persistPlatform({
        ...extractPersistable(get()),
        premiumPaymentRequests,
        notifications,
        adminTelemetry,
      });
      broadcastRealtimeTelemetryUpdate('telemetry');

      return { ok: true };
    } catch {
      return { ok: false, error: 'Failed to decline payment request.' };
    }
  },
}));

// Auto-activate Firebase on startup when .env variables or saved connector config are present
if (typeof window !== 'undefined') {
  try {
    const initialDecoded = readConvertedConnector(usePlatformStore.getState().apiConnector);
    if (initialDecoded.firebaseConfig) {
      void usePlatformStore.getState().activateFirebaseFromConnector();
    }
  } catch {
    // Safe fallback if Firebase env variables are not populated yet
  }
}




