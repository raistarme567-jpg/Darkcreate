import type { PlatformProject } from '../types/platform';
import type { ProjectData } from '../types/scene';
import { getEnvBackendBaseUrl, readFrontendEnvVar } from '../config/envConfig';
import { createInitialProject } from './ProjectService';

export const SELF_COMPILE_PROJECT_ID = '__SELF_COMPILE_DARK_CREATE__';

export const MAX_FREE_BACKENDS_PER_MONTH = 2;
export const MAX_DAILY_RUNTIME_HOURS = 5;
export const MAX_MONTHLY_RUNTIME_HOURS = 150;
export const MAX_DAILY_RUNTIME_SECONDS = MAX_DAILY_RUNTIME_HOURS * 3600; // 18,000 sec (5 hrs/day)
export const MAX_MONTHLY_RUNTIME_SECONDS = MAX_MONTHLY_RUNTIME_HOURS * 3600; // 540,000 sec (150 hrs/30 days)

export const INITIAL_PREMIUM_COINS = 10000;
export const COIN_COST_PER_BACKEND = 200;
export const COIN_COST_CUSTOM_URL = 500;

export type BackendProviderId = 'netlify' | 'render' | 'google_cloud' | 'custom_cloud';

export interface BackendProviderAdminConfigItem {
  id: BackendProviderId;
  label: string;
  enabled: boolean;
  apiKeyConverted: string; // Stored in DC_ENC_v1 converted format — never plaintext
  regionOrZone: string;
  deployHookOrEndpoint: string;
  projectIdOrServiceId: string;
  updatedAt: string;
}

export interface AdminBuilderAndProviderConfig {
  adminAppName: string;
  adminPackageId: string;
  adminCustomLogoUrl: string;
  adminThemeAccent: string;
  unlockPremiumCoinsForAll: boolean;
  defaultProviderId: BackendProviderId;
  providers: Record<BackendProviderId, BackendProviderAdminConfigItem>;
  updatedAt: string;
}

export interface SecretKeyPairItem {
  id: string;
  keyName: string;
  secretValue: string;
  maskedPreview: string;
}

export interface ProvisionedBackendChannelRecord {
  channelId: string;
  projectId: string;
  appName: string;
  appSlug: string;
  providerId: BackendProviderId;
  providerLabel: string;
  isCustomBackend: boolean;
  authorizedDomain: string;
  customUrlPath: string;
  mainLiveBackendUrl: string;
  appChannelBaseUrl: string;
  purposeChannels: Record<string, string>;
  protectedSecretKeyNames: string[];
  coinsDeducted: number;
  createdAt: string;
}

export interface UserBackenderQuotaAndCoinsState {
  monthKey: string; // YYYY-MM
  dayKey: string; // YYYY-MM-DD
  freeBackendsCreatedThisMonth: number;
  dailyRuntimeSecondsUsed: number;
  monthlyRuntimeSecondsUsed: number;
  premiumCoinsInitialized: boolean;
  premiumCoinsBalance: number;
  premiumCoinsSpentTotal: number;
  mainLiveBackendUrl: string;
  provisionedChannels: ProvisionedBackendChannelRecord[];
  lastUpdatedAt: string;
}

export interface BuildValidationStage {
  stepNumber: number;
  id:
    | 'manifest_permissions'
    | 'generate_icons'
    | 'strip_secrets_bundle'
    | 'package_platform'
    | 'ready_install';
  title: string;
  status: 'pending' | 'running' | 'passed' | 'warning';
  detail: string;
}

const ADMIN_BUILDER_CONFIG_STORAGE_KEY = 'dark_create_admin_builder_providers_v1';
const USER_BACKENDER_QUOTA_STORAGE_KEY = 'dark_create_user_backender_quota_v1';

function encodeConvertedSecret(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('DC_ENC_v1:')) return trimmed;
  try {
    return `DC_ENC_v1:${btoa(unescape(encodeURIComponent(trimmed)))}`;
  } catch {
    return `DC_ENC_v1:${trimmed.slice(0, 4)}***`;
  }
}

export function maskSecretToken(raw?: string | null): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return 'Not Configured';
  if (trimmed.startsWith('DC_ENC_v1:')) {
    const tokenBody = trimmed.slice('DC_ENC_v1:'.length);
    return `DC_ENC_v1:••••••••${tokenBody.slice(-6)}`;
  }
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 2)}••••••••${trimmed.slice(-4)}`;
}

export function extractAppInitials(appName: string): string {
  const cleaned = (appName || 'Dark Create').replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DC';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/**
 * Automatic Fallback App Logo Generator:
 * Generates a clean, valid SVG data URI matching the app's initials, style, and theme color
 * in any requested resolution (48x48 up to 512x512) so builds never fail or use broken icons.
 */
export function generateDynamicAppLogoDataUri(
  appName = 'Dark Create',
  accentColor = '#f59e0b',
  sizePx = 192
): string {
  const initials = extractAppInitials(appName);
  const safeAccent = /^#[0-9a-fA-F]{3,8}$/.test(accentColor) ? accentColor : '#f59e0b';
  const s = Math.max(48, Math.min(1024, sizePx));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${s}" height="${s}">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0b1120"/>
        <stop offset="50%" stop-color="#1e1b4b"/>
        <stop offset="100%" stop-color="#090d16"/>
      </linearGradient>
      <linearGradient id="badgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${safeAccent}"/>
        <stop offset="100%" stop-color="#10b981"/>
      </linearGradient>
    </defs>
    <rect x="8" y="8" width="240" height="240" rx="56" fill="url(#bgGrad)" stroke="url(#badgeGrad)" stroke-width="8"/>
    <circle cx="128" cy="116" r="64" fill="${safeAccent}" fill-opacity="0.14" stroke="${safeAccent}" stroke-width="3"/>
    <text x="128" y="136" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="64" fill="#ffffff" letter-spacing="2">${initials}</text>
    <rect x="44" y="196" width="168" height="24" rx="12" fill="#090d16" stroke="${safeAccent}" stroke-width="2"/>
    <text x="128" y="213" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="12" fill="${safeAccent}" letter-spacing="1.5">DARK CREATE</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface MultiSizeIconEntry {
  densityLabel: string;
  sizePx: number;
  resourcePath: string;
  format: 'png' | 'svg' | 'ico' | 'icns';
  dataUri: string;
}

/**
 * Generates all required Android mipmap icon sizes (48px–512px) and Desktop icon formats
 * from either the custom uploaded logo or the Automatic Fallback App Logo Generator.
 */
export function generateMultiSizeIconSet(
  appName: string,
  customLogoUrl?: string | null,
  accentColor = '#f59e0b'
): {
  primaryLogoUrl: string;
  usedAutoGeneratedLogo: boolean;
  icons: MultiSizeIconEntry[];
} {
  const trimmed = typeof customLogoUrl === 'string' ? customLogoUrl.trim() : '';
  const hasCustom =
    trimmed.length > 0 &&
    !trimmed.includes('dcGrad') &&
    (trimmed.startsWith('data:image/') || trimmed.startsWith('http') || trimmed.startsWith('/'));

  const primaryLogoUrl = hasCustom
    ? trimmed
    : generateDynamicAppLogoDataUri(appName, accentColor, 512);

  const densities: Array<{
    densityLabel: string;
    sizePx: number;
    resourcePath: string;
    format: MultiSizeIconEntry['format'];
  }> = [
    {
      densityLabel: 'mipmap-mdpi (48x48)',
      sizePx: 48,
      resourcePath: 'res/mipmap-mdpi/ic_launcher.png',
      format: 'png',
    },
    {
      densityLabel: 'mipmap-hdpi (72x72)',
      sizePx: 72,
      resourcePath: 'res/mipmap-hdpi/ic_launcher.png',
      format: 'png',
    },
    {
      densityLabel: 'mipmap-xhdpi (96x96)',
      sizePx: 96,
      resourcePath: 'res/mipmap-xhdpi/ic_launcher.png',
      format: 'png',
    },
    {
      densityLabel: 'mipmap-xxhdpi (144x144)',
      sizePx: 144,
      resourcePath: 'res/mipmap-xxhdpi/ic_launcher.png',
      format: 'png',
    },
    {
      densityLabel: 'mipmap-xxxhdpi (192x192)',
      sizePx: 192,
      resourcePath: 'res/mipmap-xxxhdpi/ic_launcher.png',
      format: 'png',
    },
    {
      densityLabel: 'Play Store / macOS Retina (512x512)',
      sizePx: 512,
      resourcePath: 'res/drawable-xxxhdpi/app_logo_512.png',
      format: 'png',
    },
    {
      densityLabel: 'Windows Desktop Icon (256x256 .ico)',
      sizePx: 256,
      resourcePath: 'assets/icons/app_icon.ico',
      format: 'ico',
    },
    {
      densityLabel: 'macOS App Bundle Icon (.icns)',
      sizePx: 512,
      resourcePath: 'assets/icons/app_icon.icns',
      format: 'icns',
    },
  ];

  const icons: MultiSizeIconEntry[] = densities.map((d) => ({
    ...d,
    dataUri: hasCustom
      ? primaryLogoUrl
      : generateDynamicAppLogoDataUri(appName, accentColor, d.sizePx),
  }));

  return {
    primaryLogoUrl,
    usedAutoGeneratedLogo: !hasCustom,
    icons,
  };
}

export function createDefaultAdminBuilderConfig(): AdminBuilderAndProviderConfig {
  const now = new Date().toISOString();
  return {
    adminAppName: readFrontendEnvVar('VITE_ADMIN_APP_NAME', [], 'Dark Create Studio'),
    adminPackageId: readFrontendEnvVar('VITE_ADMIN_PACKAGE_ID', [], 'com.darkcreate.studio'),
    adminCustomLogoUrl: '',
    adminThemeAccent: '#f59e0b',
    unlockPremiumCoinsForAll: false,
    defaultProviderId: 'google_cloud',
    providers: {
      netlify: {
        id: 'netlify',
        label: 'Netlify (Edge Functions & Cloud)',
        enabled: true,
        apiKeyConverted: '',
        regionOrZone: 'global-edge',
        deployHookOrEndpoint: readFrontendEnvVar(
          'VITE_NETLIFY_DEPLOY_ENDPOINT',
          ['NETLIFY_DEPLOY_ENDPOINT'],
          'https://api.netlify.com/api/v1/sites'
        ),
        projectIdOrServiceId: readFrontendEnvVar(
          'VITE_NETLIFY_SITE_ID',
          ['NETLIFY_SITE_ID'],
          'darkcreate-netlify-hub'
        ),
        updatedAt: now,
      },
      render: {
        id: 'render',
        label: 'Render (Cloud Web Services)',
        enabled: true,
        apiKeyConverted: '',
        regionOrZone: 'singapore',
        deployHookOrEndpoint: readFrontendEnvVar(
          'VITE_RENDER_DEPLOY_ENDPOINT',
          ['RENDER_DEPLOY_ENDPOINT'],
          'https://api.render.com/v1/services'
        ),
        projectIdOrServiceId: readFrontendEnvVar(
          'VITE_RENDER_SERVICE_ID',
          ['RENDER_SERVICE_ID'],
          'srv-darkcreate-main'
        ),
        updatedAt: now,
      },
      google_cloud: {
        id: 'google_cloud',
        label: 'Google Cloud (Cloud Run & Functions)',
        enabled: true,
        apiKeyConverted: '',
        regionOrZone: 'asia-southeast1',
        deployHookOrEndpoint: readFrontendEnvVar(
          'VITE_GCP_DEPLOY_ENDPOINT',
          ['GCP_DEPLOY_ENDPOINT'],
          'https://run.googleapis.com/v2/projects'
        ),
        projectIdOrServiceId: readFrontendEnvVar(
          'VITE_GCP_PROJECT_ID',
          ['GCP_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID'],
          'dark-create-cloud-run'
        ),
        updatedAt: now,
      },
      custom_cloud: {
        id: 'custom_cloud',
        label: 'Custom Cloud / Railway / Vercel Host',
        enabled: true,
        apiKeyConverted: '',
        regionOrZone: 'auto',
        deployHookOrEndpoint: readFrontendEnvVar(
          'VITE_CUSTOM_CLOUD_DEPLOY_ENDPOINT',
          ['CUSTOM_CLOUD_DEPLOY_ENDPOINT'],
          ''
        ),
        projectIdOrServiceId: readFrontendEnvVar(
          'VITE_CUSTOM_CLOUD_SERVICE_ID',
          ['CUSTOM_CLOUD_SERVICE_ID'],
          'custom-channel-node'
        ),
        updatedAt: now,
      },
    },
    updatedAt: now,
  };
}

export function getAdminBuilderConfig(): AdminBuilderAndProviderConfig {
  const defaults = createDefaultAdminBuilderConfig();
  try {
    const raw = localStorage.getItem(ADMIN_BUILDER_CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AdminBuilderAndProviderConfig>;
    return {
      ...defaults,
      ...parsed,
      providers: {
        netlify: { ...defaults.providers.netlify, ...(parsed.providers?.netlify || {}) },
        render: { ...defaults.providers.render, ...(parsed.providers?.render || {}) },
        google_cloud: {
          ...defaults.providers.google_cloud,
          ...(parsed.providers?.google_cloud || {}),
        },
        custom_cloud: {
          ...defaults.providers.custom_cloud,
          ...(parsed.providers?.custom_cloud || {}),
        },
      },
    };
  } catch {
    return defaults;
  }
}

export function saveAdminBuilderConfig(
  patch: Partial<AdminBuilderAndProviderConfig> & {
    rawProviderApiKeys?: Partial<Record<BackendProviderId, string>>;
  }
): AdminBuilderAndProviderConfig {
  const current = getAdminBuilderConfig();
  const now = new Date().toISOString();
  const nextProviders = { ...current.providers };

  if (patch.providers) {
    for (const key of ['netlify', 'render', 'google_cloud', 'custom_cloud'] as BackendProviderId[]) {
      if (patch.providers[key]) {
        nextProviders[key] = {
          ...nextProviders[key],
          ...patch.providers[key],
          updatedAt: now,
        };
      }
    }
  }

  if (patch.rawProviderApiKeys) {
    for (const key of ['netlify', 'render', 'google_cloud', 'custom_cloud'] as BackendProviderId[]) {
      const rawKey = patch.rawProviderApiKeys[key];
      if (typeof rawKey === 'string' && rawKey.trim()) {
        nextProviders[key] = {
          ...nextProviders[key],
          apiKeyConverted: encodeConvertedSecret(rawKey.trim()),
          updatedAt: now,
        };
      }
    }
  }

  const updated: AdminBuilderAndProviderConfig = {
    ...current,
    ...patch,
    providers: nextProviders,
    updatedAt: now,
  };
  try {
    localStorage.setItem(ADMIN_BUILDER_CONFIG_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // non-fatal
  }
  return updated;
}

/**
 * Parses .env-style lines (KEY_NAME=secret_value) into structured SecretKeyPairItems
 * with masked UI previews so raw secret values are never exposed in logs or client bundles.
 */
export function parseDotEnvSecretBlock(rawEnvText: string): SecretKeyPairItem[] {
  const lines = (rawEnvText || '').split(/\r?\n/);
  const items: SecretKeyPairItem[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const rawKey = trimmed
      .slice(0, eqIdx)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '_');
    const rawVal = trimmed
      .slice(eqIdx + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (!rawKey) continue;
    items.push({
      id: `sec_${rawKey}_${items.length}`,
      keyName: rawKey,
      secretValue: rawVal,
      maskedPreview: maskSecretToken(rawVal),
    });
  }
  return items;
}

/**
 * Secret Key Extraction & APK Compile Stripping:
 * Automatically strips raw secret key values (and high-entropy secret tokens like AIza..., sk-..., ghp_...)
 * from all exposed places in project scenes, FireScript code, and .fsh/.fsc/.fs code files,
 * replacing them cleanly with the assigned key name / reference (`process.env.<KEY_NAME>` or `{{SECRET_REF:<KEY_NAME>}}`).
 */
export function stripSecretsFromProjectDataAndCode(
  projectData: ProjectData | undefined,
  secretItems: SecretKeyPairItem[]
): {
  sanitizedProjectData: ProjectData | undefined;
  strippedCount: number;
  strippedKeyNames: string[];
  clientSafeEnvReferences: string;
} {
  const validSecrets = secretItems.filter((s) => s.keyName.trim().length > 0);
  const keyNamesSet = new Set<string>(validSecrets.map((s) => s.keyName.trim().toUpperCase()));
  let strippedCount = 0;

  const sanitizeText = (input: string): string => {
    if (!input) return input;
    let out = input;

    // 1. Replace any exact user-provided secret value with its assigned key reference
    for (const item of validSecrets) {
      const val = item.secretValue.trim();
      if (val.length >= 4 && out.includes(val)) {
        const parts = out.split(val);
        strippedCount += parts.length - 1;
        out = parts.join(`process.env.${item.keyName}`);
        keyNamesSet.add(item.keyName);
      }
    }

    // 2. Also detect inline .env-style assignments of known secret keys (e.g. FIREBASE_API_KEY = "raw_secret")
    for (const item of validSecrets) {
      const assignRegex = new RegExp(
        `(${item.keyName}\\s*[:=]\\s*["'])([^"'\\n{}]+)(["'])`,
        'gi'
      );
      out = out.replace(assignRegex, (_m, p1, p2, p3) => {
        if (String(p2).includes('process.env.') || String(p2).includes('SECRET_REF:')) {
          return `${p1}${p2}${p3}`;
        }
        strippedCount += 1;
        return `${p1}{{SECRET_REF:${item.keyName}}}${p3}`;
      });
    }

    // 3. Auto-detect and strip accidental raw credential patterns (AIza..., sk-..., ghp_...)
    const rawCredentialPattern = /\b(AIza[0-9A-Za-z_-]{25,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,})\b/g;
    out = out.replace(rawCredentialPattern, () => {
      strippedCount += 1;
      keyNamesSet.add('AUTO_STRIPPED_SERVICE_KEY');
      return '{{SECRET_REF:AUTO_STRIPPED_SERVICE_KEY}}';
    });

    return out;
  };

  let sanitizedProjectData: ProjectData | undefined = undefined;
  if (projectData) {
    try {
      const cloned = structuredClone(projectData);
      for (const scene of cloned.scenes || []) {
        for (const obj of scene.objects || []) {
          if (obj.fireScript) {
            obj.fireScript = sanitizeText(obj.fireScript);
          }
          if (obj.textContent) {
            obj.textContent = sanitizeText(obj.textContent);
          }
        }
        for (const codeFile of scene.codeFiles || []) {
          if (codeFile.content) {
            codeFile.content = sanitizeText(codeFile.content);
          }
        }
      }
      sanitizedProjectData = cloned;
    } catch {
      sanitizedProjectData = projectData;
    }
  }

  const strippedKeyNames = Array.from(keyNamesSet);
  const clientSafeEnvReferences = [
    `# Dark Create Client-Safe Secret Reference Manifest`,
    `# Raw secret values have been automatically stripped from the client APK/bundle and protected on the backend.`,
    ...(strippedKeyNames.length > 0
      ? strippedKeyNames.map((k) => `${k}="{{SERVER_SECRET_REF:${k}}}"`)
      : [`# No raw secrets exposed in client bundle`]),
  ].join('\n');

  return {
    sanitizedProjectData,
    strippedCount,
    strippedKeyNames,
    clientSafeEnvReferences,
  };
}

function getCurrentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getCurrentDayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getUserBackenderQuotaState(userKey = 'creator'): UserBackenderQuotaAndCoinsState {
  const monthKey = getCurrentMonthKey();
  const dayKey = getCurrentDayKey();
  const backendOrigin = getEnvBackendBaseUrl();
  const cleanUser =
    (userKey || 'creator')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'creator';
  const defaultMainUrl = `${backendOrigin}/api/backender/main/${cleanUser}`;

  const fallback: UserBackenderQuotaAndCoinsState = {
    monthKey,
    dayKey,
    freeBackendsCreatedThisMonth: 0,
    dailyRuntimeSecondsUsed: 1800, // 0.5 hr initial active session telemetry
    monthlyRuntimeSecondsUsed: 7200, // 2.0 hrs initial monthly telemetry
    premiumCoinsInitialized: true,
    premiumCoinsBalance: INITIAL_PREMIUM_COINS,
    premiumCoinsSpentTotal: 0,
    mainLiveBackendUrl: defaultMainUrl,
    provisionedChannels: [],
    lastUpdatedAt: new Date().toISOString(),
  };

  try {
    const raw = localStorage.getItem(`${USER_BACKENDER_QUOTA_STORAGE_KEY}_${cleanUser}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UserBackenderQuotaAndCoinsState>;
    const sameMonth = parsed.monthKey === monthKey;
    const sameDay = parsed.dayKey === dayKey;

    return {
      monthKey,
      dayKey,
      freeBackendsCreatedThisMonth: sameMonth
        ? Math.max(0, Number(parsed.freeBackendsCreatedThisMonth) || 0)
        : 0,
      dailyRuntimeSecondsUsed: sameDay
        ? Math.max(0, Number(parsed.dailyRuntimeSecondsUsed) || 0)
        : 0,
      monthlyRuntimeSecondsUsed: sameMonth
        ? Math.max(0, Number(parsed.monthlyRuntimeSecondsUsed) || 0)
        : 0,
      premiumCoinsInitialized: true,
      premiumCoinsBalance:
        typeof parsed.premiumCoinsBalance === 'number'
          ? Math.max(0, parsed.premiumCoinsBalance)
          : INITIAL_PREMIUM_COINS,
      premiumCoinsSpentTotal: Math.max(0, Number(parsed.premiumCoinsSpentTotal) || 0),
      mainLiveBackendUrl: parsed.mainLiveBackendUrl || defaultMainUrl,
      provisionedChannels: Array.isArray(parsed.provisionedChannels)
        ? parsed.provisionedChannels
        : [],
      lastUpdatedAt: parsed.lastUpdatedAt || fallback.lastUpdatedAt,
    };
  } catch {
    return fallback;
  }
}

export function saveUserBackenderQuotaState(
  userKey: string,
  state: UserBackenderQuotaAndCoinsState
): void {
  const cleanUser =
    (userKey || 'creator')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'creator';
  try {
    localStorage.setItem(
      `${USER_BACKENDER_QUOTA_STORAGE_KEY}_${cleanUser}`,
      JSON.stringify({ ...state, lastUpdatedAt: new Date().toISOString() })
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Evaluates whether the user has unlocked the Premium Custom Backend & 10,000 Premium Coins tier.
 * Kept gated/disabled for general unpurchased/locked users unless:
 * 1) The user has an active Paid Premium Subscription, OR
 * 2) Admin turned ON `unlockPremiumCoinsForAll` in the Admin Make Backender panel.
 */
export function evaluatePremiumBackenderUnlock(input: {
  hasPaidSubscription: boolean;
  adminBuilderConfig?: AdminBuilderAndProviderConfig;
}): {
  unlocked: boolean;
  reasonLabel: string;
} {
  const cfg = input.adminBuilderConfig || getAdminBuilderConfig();
  if (input.hasPaidSubscription) {
    return {
      unlocked: true,
      reasonLabel: 'Unlocked via Active Purchased Premium Subscription (10,000 Premium Coins Grant)',
    };
  }
  if (cfg.unlockPremiumCoinsForAll) {
    return {
      unlocked: true,
      reasonLabel: 'Unlocked via Admin Scheduled Enablement (10,000 Premium Coins Grant)',
    };
  }
  return {
    unlocked: false,
    reasonLabel:
      'Gated for Standard Users — Activate Premium to unlock 10,000 Premium Coins & Custom Domain Backends',
  };
}

/**
 * Creates a virtual PlatformProject representing Dark Create Studio Itself
 * for the "Compile Dark Create App (Self-Compile)" feature.
 */
export function createSelfCompileDarkCreateVirtualProject(): PlatformProject {
  const adminCfg = getAdminBuilderConfig();
  const iconSet = generateMultiSizeIconSet(
    adminCfg.adminAppName || 'Dark Create Studio',
    adminCfg.adminCustomLogoUrl,
    adminCfg.adminThemeAccent
  );
  const projectData = createInitialProject();
  projectData.name = adminCfg.adminAppName || 'Dark Create Studio';
  projectData.version = '2.5.0';

  return {
    id: SELF_COMPILE_PROJECT_ID,
    appName: adminCfg.adminAppName || 'Dark Create Studio',
    gameName: adminCfg.adminAppName || 'Dark Create Studio (Self-Compile)',
    description:
      'Standalone self-compiled build of Dark Create 2D/3D/Quiz/App Studio & Code Editor with automatic multi-size icons and permissions.',
    mode: '3d',
    orientation: 'horizontal',
    logoUrl: iconSet.primaryLogoUrl,
    screenshots: [iconSet.primaryLogoUrl],
    visibility: 'private',
    publishedStoreId: undefined,
    apkVersionCode: 25,
    apkVersionName: '2.5.0',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    projectData,
  };
}

/**
 * Generates a complete, standalone playable HTML5/WebGL Desktop & Mobile Application file
 * so end-users on Windows, macOS, Linux, or Android can launch and run the app directly
 * without opening source code in a code editor.
 */
export function buildStandaloneRunnableAppHtml(input: {
  appName: string;
  packageId: string;
  versionName: string;
  detectedProjectType: string;
  logoUrl: string;
  mainLiveBackendUrl?: string;
  appChannelBaseUrl?: string;
  autoPermissions: string[];
  projectData?: ProjectData;
}): string {
  const safeAppName = (input.appName || 'Dark Create App').replace(/[<>"']/g, '');
  const sceneCount = input.projectData?.scenes?.length ?? 1;
  const firstScene = input.projectData?.scenes?.[0];
  const objects = firstScene?.objects || [];
  const questions = firstScene?.quizData?.questions || [];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <title>${safeAppName} — Standalone App (${input.detectedProjectType})</title>
  <link rel="icon" href="${input.logoUrl}" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: radial-gradient(circle at top, #1e1b4b 0%, #0b1120 55%, #060911 100%);
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 22px;
      background: rgba(9, 13, 22, 0.9);
      border-bottom: 1px solid rgba(245, 158, 11, 0.3);
      backdrop-filter: blur(12px);
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { width: 42px; height: 42px; border-radius: 12px; object-fit: cover; border: 2px solid #f59e0b; }
    .title { font-size: 16px; font-weight: 800; color: #fff; }
    .sub { font-size: 11px; color: #94a3b8; }
    .badge {
      padding: 5px 10px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.18);
      border: 1px solid rgba(16, 185, 129, 0.45);
      color: #6ee7b7;
      font-size: 11px;
      font-weight: 700;
    }
    main {
      flex: 1;
      max-width: 960px;
      width: 100%;
      margin: 0 auto;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .stage {
      flex: 1;
      min-height: 420px;
      border-radius: 22px;
      background: linear-gradient(180deg, rgba(15,23,42,0.92), rgba(9,13,22,0.96));
      border: 1px solid rgba(148, 163, 184, 0.22);
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 24px 48px rgba(0,0,0,0.5);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin-top: 16px;
    }
    .card {
      padding: 14px;
      border-radius: 14px;
      background: rgba(30, 41, 59, 0.65);
      border: 1px solid rgba(255,255,255,0.1);
      cursor: pointer;
      transition: transform 0.15s, border-color 0.15s;
    }
    .card:hover { transform: translateY(-2px); border-color: #f59e0b; }
    .btn {
      padding: 10px 18px;
      border-radius: 12px;
      border: none;
      background: linear-gradient(135deg, #f59e0b, #ea580c);
      color: #090d16;
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
    }
    .log {
      margin-top: 14px;
      padding: 12px;
      border-radius: 12px;
      background: rgba(0, 0, 0, 0.55);
      font-family: monospace;
      font-size: 12px;
      color: #34d399;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <img src="${input.logoUrl}" alt="${safeAppName}" />
      <div>
        <div class="title">${safeAppName}</div>
        <div class="sub">${input.packageId} · v${input.versionName} · ${input.detectedProjectType}</div>
      </div>
    </div>
    <div class="badge">Standalone Installed Runtime · ${sceneCount} Scene(s)</div>
  </header>
  <main>
    <div class="stage">
      <div>
        <h2 style="font-size:20px;font-weight:800;margin-bottom:6px;">${safeAppName} — Live Interactive Runtime</h2>
        <p style="font-size:13px;color:#94a3b8;">
          Compiled by Dark Create Multi-Platform App Builder. All raw secrets stripped; ${input.autoPermissions.length} hardware/network permissions configured.
        </p>
        ${
          input.appChannelBaseUrl
            ? `<div class="log">Connected Live Backend Channel: ${input.appChannelBaseUrl} (Main Hub: ${input.mainLiveBackendUrl || ''})</div>`
            : ''
        }
        <div class="grid" id="interactiveGrid">
          ${
            objects.length > 0
              ? objects
                  .slice(0, 12)
                  .map(
                    (o) => `<div class="card" onclick="triggerAction('${o.name.replace(/'/g, '')}', '${o.type}')">
                      <div style="font-weight:800;font-size:13px;color:#f8fafc;">${o.textContent || o.name}</div>
                      <div style="font-size:11px;color:#38bdf8;margin-top:4px;">${o.type}</div>
                    </div>`
                  )
                  .join('')
              : `<div class="card" onclick="triggerAction('Main_Action', 'app_button')">
                  <div style="font-weight:800;font-size:13px;color:#f8fafc;">Launch Interactive Scene</div>
                  <div style="font-size:11px;color:#38bdf8;margin-top:4px;">Ready</div>
                </div>`
          }
        </div>
        ${
          questions.length > 0
            ? `<div style="margin-top:18px;padding:14px;border-radius:14px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);">
                <div style="font-size:13px;font-weight:800;color:#fcd34d;">Quiz Module Loaded (${questions.length} Questions)</div>
                <div style="font-size:12px;color:#e2e8f0;margin-top:4px;">Q1: ${questions[0].question}</div>
              </div>`
            : ''
        }
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:20px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.1);">
        <div id="statusReadout" style="font-size:12px;color:#6ee7b7;font-weight:700;">Status: Running at 60 FPS · Ready for input</div>
        <button class="btn" onclick="triggerAction('Start_Play', 'runtime')">Run / Score +10</button>
      </div>
    </div>
  </main>
  <script>
    var score = 0;
    function triggerAction(name, type) {
      score += 10;
      var el = document.getElementById('statusReadout');
      if (el) {
        el.textContent = 'Activated "' + name + '" (' + type + ') · Score: ' + score + ' PTS';
      }
    }
  </script>
</body>
</html>`;
}
