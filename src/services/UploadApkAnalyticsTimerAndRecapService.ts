import type { PlatformProject, StoreGameItem } from '../types/platform';

// ============================================================================
// 1. DETERMINISTIC CODED / MAPPED PASSWORD & CREDENTIAL TRANSMISSION CODEC
// ============================================================================
const MAPPED_CREDENTIAL_PREFIX = 'DC-MAP-v1:';
const CODEC_ALPHABET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const CODEC_KEY_STREAM = 'DarkCreate_Studio_Mapped_Credential_Vector_2026_v1';

/**
 * Deterministically transforms a sensitive password/token/credential into a
 * custom mapped representation (`DC-MAP-v1:...`) for Frontend <-> Backend/Firebase
 * transmission so raw values are never exposed in UI logs or client bundles.
 */
export function encodeCredentialToMappedCode(rawValue: string): string {
  try {
    const clean = String(rawValue ?? '');
    if (!clean) return '';
    if (clean.startsWith(MAPPED_CREDENTIAL_PREFIX)) return clean;

    const bytes = new TextEncoder().encode(clean);
    const mappedTokens: string[] = [];
    let checksum = 0x5a;

    for (let i = 0; i < bytes.length; i++) {
      const keyByte = CODEC_KEY_STREAM.charCodeAt(i % CODEC_KEY_STREAM.length);
      const saltShift = ((i * 17 + 31) & 0xff) ^ keyByte;
      const transformed = (bytes[i] ^ saltShift) & 0xff;
      checksum = (checksum + transformed + i) & 0xff;
      const hi = (transformed >> 4) & 0x0f;
      const lo = transformed & 0x0f;
      const c1 = CODEC_ALPHABET[(hi + (i % 3) * 16) % 64];
      const c2 = CODEC_ALPHABET[(lo + ((i + 1) % 3) * 16) % 64];
      mappedTokens.push(`${c1}${c2}`);
    }

    const chkHex = checksum.toString(16).toUpperCase().padStart(2, '0');
    return `${MAPPED_CREDENTIAL_PREFIX}${chkHex}:${mappedTokens.join('')}`;
  } catch {
    return `${MAPPED_CREDENTIAL_PREFIX}00:FALLBACK`;
  }
}

/**
 * Deterministically decodes a `DC-MAP-v1:...` mapped representation back into
 * the original credential on the matching Frontend / Backend handler.
 */
export function decodeMappedCodeToCredential(mappedOrRaw: string): string {
  try {
    const input = String(mappedOrRaw ?? '');
    if (!input.startsWith(MAPPED_CREDENTIAL_PREFIX)) {
      return input;
    }
    const rest = input.slice(MAPPED_CREDENTIAL_PREFIX.length);
    const colonIdx = rest.indexOf(':');
    if (colonIdx === -1) return '';
    const payload = rest.slice(colonIdx + 1);
    if (!payload || payload.length % 2 !== 0) return '';

    const outBytes = new Uint8Array(payload.length / 2);
    for (let i = 0; i < outBytes.length; i++) {
      const c1 = payload[i * 2];
      const c2 = payload[i * 2 + 1];
      const idx1 = CODEC_ALPHABET.indexOf(c1);
      const idx2 = CODEC_ALPHABET.indexOf(c2);
      if (idx1 < 0 || idx2 < 0) return '';
      const hi = (idx1 - (i % 3) * 16 + 64) % 16;
      const lo = (idx2 - ((i + 1) % 3) * 16 + 64) % 16;
      const transformed = ((hi << 4) | lo) & 0xff;
      const keyByte = CODEC_KEY_STREAM.charCodeAt(i % CODEC_KEY_STREAM.length);
      const saltShift = ((i * 17 + 31) & 0xff) ^ keyByte;
      outBytes[i] = (transformed ^ saltShift) & 0xff;
    }

    return new TextDecoder().decode(outBytes);
  } catch {
    return '';
  }
}

export function isMappedCredentialCode(val: string): boolean {
  return typeof val === 'string' && val.startsWith(MAPPED_CREDENTIAL_PREFIX);
}

// ============================================================================
// 2. SAVED DEVICE APK RECORDS ("My Upload and APK" -> APK Tab)
// ============================================================================
export type DeviceApkBuildStatus = 'compiling' | 'ready';

export interface SavedDeviceApkItem {
  id: string;
  projectId: string;
  appName: string;
  gameName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  targetPlatform: string;
  fileSizeLabel: string;
  logoUrl: string;
  category: string;
  compiledAt: string;
  updatedAt: string;
  savedOnDevicePath: string;
  savedDevicePath: string;
  fileName: string;
  withBackend: boolean;
  likesCount: number;
  commentsCount: number;
  notificationsSentCount: number;
  buildStatus: DeviceApkBuildStatus;
  buildStatusLabel: string;
  jobId?: string;
}

export type SavedDeviceApkRecord = SavedDeviceApkItem;

const SAVED_DEVICE_APKS_STORAGE_KEY = 'dark_create_saved_device_apks_v1';

export function getSavedDeviceApks(projectsFallback?: PlatformProject[]): SavedDeviceApkItem[] {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(SAVED_DEVICE_APKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized: SavedDeviceApkItem[] = parsed.map((item: Partial<SavedDeviceApkItem>) => {
            const safeName = `${(item.appName || 'App').replace(/[^\w-]/g, '_')}_v${item.versionName || '1.0.0'}.apk`;
            const pathStr =
              item.savedDevicePath ||
              item.savedOnDevicePath ||
              `/Internal Storage/DarkCreate/APK/${safeName}`;
            const status: DeviceApkBuildStatus =
              item.buildStatus === 'compiling' ? 'compiling' : 'ready';
            return {
              id: item.id || `apk_dev_${Date.now()}`,
              projectId: item.projectId || 'proj_default',
              appName: item.appName || 'Dark Create App',
              gameName: item.gameName || item.appName || 'Dark Create Game',
              packageId: item.packageId || 'com.darkcreate.app',
              versionName: item.versionName || '1.0.0',
              versionCode: item.versionCode || 1,
              targetPlatform: item.targetPlatform || 'Android APK (.apk)',
              fileSizeLabel: item.fileSizeLabel || '24.6 MB',
              logoUrl: item.logoUrl || '',
              category: item.category || 'Action & Adventure',
              compiledAt: item.compiledAt || new Date().toISOString(),
              updatedAt: item.updatedAt || new Date().toISOString(),
              savedOnDevicePath: pathStr,
              savedDevicePath: pathStr,
              fileName: item.fileName || safeName,
              withBackend: Boolean(item.withBackend),
              likesCount: item.likesCount ?? 0,
              commentsCount: item.commentsCount ?? 0,
              notificationsSentCount: item.notificationsSentCount ?? 0,
              buildStatus: status,
              buildStatusLabel:
                item.buildStatusLabel ||
                (status === 'compiling'
                  ? 'Compiling, will compile shortly...'
                  : 'Ready to Download & Edit'),
              jobId: item.jobId,
            };
          });

          if (Array.isArray(projectsFallback)) {
            if (projectsFallback.length === 0) return [];
            const projectIds = new Set(projectsFallback.map((p) => p.id));
            return normalized.filter((apk) => projectIds.has(apk.projectId));
          }
          return normalized;
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }

  return [];
}

export function saveDeviceApksList(list: SavedDeviceApkItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_DEVICE_APKS_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Ignore quota errors
  }
}

export function recordCompiledDeviceApk(entry: {
  userKey?: string;
  projectId: string;
  appName: string;
  gameName?: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  mode?: string;
  targetPlatform: string;
  fileSizeLabel?: string;
  logoUrl: string;
  category?: string;
  withBackend?: boolean;
  buildStatus?: DeviceApkBuildStatus;
  buildStatusLabel?: string;
  jobId?: string;
}): SavedDeviceApkItem {
  const existing = getSavedDeviceApks();
  const nowIso = new Date().toISOString();
  const safeFile = `${entry.appName.replace(/[^\w-]/g, '_')}_v${entry.versionName}.apk`;
  const devPath = `/Internal Storage/DarkCreate/APK/${safeFile}`;
  const resolvedStatus: DeviceApkBuildStatus = entry.buildStatus || 'ready';
  const resolvedLabel =
    entry.buildStatusLabel ||
    (resolvedStatus === 'compiling'
      ? 'Compiling, will compile shortly...'
      : 'Ready to Download & Edit');
  const foundIdx = existing.findIndex((a) => a.projectId === entry.projectId);

  if (foundIdx >= 0) {
    const prev = existing[foundIdx];
    const updated: SavedDeviceApkItem = {
      ...prev,
      appName: entry.appName,
      gameName: entry.gameName || entry.appName,
      packageId: entry.packageId,
      versionName: entry.versionName,
      versionCode: entry.versionCode,
      targetPlatform: entry.targetPlatform,
      fileSizeLabel: entry.fileSizeLabel || prev.fileSizeLabel,
      logoUrl: entry.logoUrl || prev.logoUrl,
      category: entry.category || prev.category || getProjectCategory(entry.projectId, entry.mode),
      updatedAt: nowIso,
      savedOnDevicePath: devPath,
      savedDevicePath: devPath,
      fileName: safeFile,
      withBackend: Boolean(entry.withBackend ?? prev.withBackend),
      buildStatus: resolvedStatus,
      buildStatusLabel: resolvedLabel,
      jobId: entry.jobId || prev.jobId,
    };
    const next = [updated, ...existing.filter((_, i) => i !== foundIdx)];
    saveDeviceApksList(next);
    return updated;
  }

  const created: SavedDeviceApkItem = {
    id: `apk_dev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    projectId: entry.projectId,
    appName: entry.appName,
    gameName: entry.gameName || entry.appName,
    packageId: entry.packageId,
    versionName: entry.versionName,
    versionCode: entry.versionCode,
    targetPlatform: entry.targetPlatform,
    fileSizeLabel: entry.fileSizeLabel || '24.6 MB',
    logoUrl: entry.logoUrl,
    category: entry.category || getProjectCategory(entry.projectId, entry.mode),
    compiledAt: nowIso,
    updatedAt: nowIso,
    savedOnDevicePath: devPath,
    savedDevicePath: devPath,
    fileName: safeFile,
    withBackend: Boolean(entry.withBackend),
    likesCount: 1,
    commentsCount: 0,
    notificationsSentCount: 0,
    buildStatus: resolvedStatus,
    buildStatusLabel: resolvedLabel,
    jobId: entry.jobId,
  };
  saveDeviceApksList([created, ...existing]);
  return created;
}

export function markDeviceApkReady(projectIdOrJobId: string): SavedDeviceApkItem | null {
  const existing = getSavedDeviceApks();
  const idx = existing.findIndex(
    (a) => a.projectId === projectIdOrJobId || (a.jobId && a.jobId === projectIdOrJobId) || a.id === projectIdOrJobId
  );
  if (idx < 0) return null;
  const updated: SavedDeviceApkItem = {
    ...existing[idx],
    buildStatus: 'ready',
    buildStatusLabel: 'Ready to Download & Edit',
    updatedAt: new Date().toISOString(),
  };
  const next = [...existing];
  next[idx] = updated;
  saveDeviceApksList(next);
  return updated;
}

export function updateSavedDeviceApkOnPush(projectId: string): SavedDeviceApkItem | null {
  const existing = getSavedDeviceApks();
  const idx = existing.findIndex((a) => a.projectId === projectId);
  if (idx < 0) return null;
  const current = existing[idx];
  const parts = (current.versionName || '1.0.0').split('.').map((n) => Number(n) || 0);
  const nextVersionName = `${parts[0] || 1}.${parts[1] || 0}.${(parts[2] || 0) + 1}`;
  const nextVersionCode = (current.versionCode || 1) + 1;
  const safeFile = `${current.appName.replace(/[^\w-]/g, '_')}_v${nextVersionName}.apk`;
  const devPath = `/Internal Storage/DarkCreate/APK/${safeFile}`;
  const updated: SavedDeviceApkItem = {
    ...current,
    versionName: nextVersionName,
    versionCode: nextVersionCode,
    fileName: safeFile,
    savedOnDevicePath: devPath,
    savedDevicePath: devPath,
    buildStatus: 'ready',
    buildStatusLabel: 'Ready to Download & Edit',
    updatedAt: new Date().toISOString(),
  };
  const next = [...existing];
  next[idx] = updated;
  saveDeviceApksList(next);
  return updated;
}

export function sendAppOrApkNotification(input: {
  itemId: string;
  itemType: 'my_upload' | 'apk';
  appName: string;
  title: string;
  message: string;
}): void {
  if (input.itemType === 'apk') {
    const existing = getSavedDeviceApks();
    const idx = existing.findIndex((a) => a.projectId === input.itemId || a.id === input.itemId);
    if (idx >= 0) {
      const next = [...existing];
      next[idx] = {
        ...next[idx],
        notificationsSentCount: (next[idx].notificationsSentCount || 0) + 1,
        updatedAt: new Date().toISOString(),
      };
      saveDeviceApksList(next);
    }
  }
}

// ============================================================================
// 3. APP UPLOAD CATEGORIES & PRESET CATEGORY LIST
// ============================================================================
export const PRESET_APP_UPLOAD_CATEGORIES: string[] = [
  'Battle Royale',
  'Parkour',
  'Comedy',
  'Action & Shooter',
  'Racing & Hill Climb',
  'Social & Media App',
  'Quiz & Trivia',
  'RPG & Open World',
  'Puzzle & Brain',
  'Simulation & Builder',
  'Action',
];

export const PREDEFINED_APP_CATEGORIES = PRESET_APP_UPLOAD_CATEGORIES;

const PROJECT_CATEGORY_MAP_STORAGE_KEY = 'dark_create_project_category_map_v1';

export function getProjectCategory(projectId: string, modeHint?: string): string {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(PROJECT_CATEGORY_MAP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed && typeof parsed[projectId] === 'string' && parsed[projectId].trim()) {
          return parsed[projectId].trim();
        }
      }
    }
  } catch {
    // Ignore storage read error
  }
  if (modeHint === '3d') return 'Battle Royale';
  if (modeHint === '2d') return 'Parkour';
  if (modeHint === 'quiz_game') return 'Quiz & Trivia';
  if (modeHint === 'create_app') return 'Social & Media App';
  return 'Action';
}

export function setProjectCategory(projectId: string, category: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(PROJECT_CATEGORY_MAP_STORAGE_KEY);
    const parsed: Record<string, string> = raw ? JSON.parse(raw) : {};
    parsed[projectId] = (category || 'Action').trim();
    window.localStorage.setItem(PROJECT_CATEGORY_MAP_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage write error
  }
}

// ============================================================================
// 4. SILENT 24-HOUR BACKGROUND DAY TRACKER & 2-YEAR FREE PREMIUM BADGE
// ============================================================================
export interface SilentTenureTrackerState {
  firstJoinIso: string;
  last24hCheckMs: number;
  activeDaysTracked: number;
  tenureDaysSinceJoin: number;
  twoYearMilestoneDays: 730;
  twoYearFreePremiumUnlocked: boolean;
  unlockedAtIso?: string;
}

const TENURE_TRACKER_STORAGE_KEY = 'dark_create_silent_24h_tenure_tracker_v1';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function getSilentTenureTrackerState(joinDateHintIso?: string): SilentTenureTrackerState {
  const defaultJoinIso =
    joinDateHintIso || new Date(Date.now() - 180 * TWENTY_FOUR_HOURS_MS).toISOString();
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(TENURE_TRACKER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SilentTenureTrackerState>;
        if (parsed && typeof parsed.firstJoinIso === 'string') {
          const joinMs = Date.parse(parsed.firstJoinIso) || Date.now();
          const tenureDays = Math.max(
            1,
            Math.floor((Date.now() - joinMs) / TWENTY_FOUR_HOURS_MS)
          );
          const activeDays = Math.max(parsed.activeDaysTracked || 1, tenureDays);
          const unlocked = Boolean(parsed.twoYearFreePremiumUnlocked || activeDays >= 730);
          return {
            firstJoinIso: parsed.firstJoinIso,
            last24hCheckMs: parsed.last24hCheckMs || Date.now(),
            activeDaysTracked: activeDays,
            tenureDaysSinceJoin: tenureDays,
            twoYearMilestoneDays: 730,
            twoYearFreePremiumUnlocked: unlocked,
            unlockedAtIso: parsed.unlockedAtIso || (unlocked ? new Date().toISOString() : undefined),
          };
        }
      }
    }
  } catch {
    // Fallback below
  }

  const joinMs = Date.parse(defaultJoinIso) || Date.now();
  const tenureDays = Math.max(1, Math.floor((Date.now() - joinMs) / TWENTY_FOUR_HOURS_MS));
  const unlocked = tenureDays >= 730;
  return {
    firstJoinIso: defaultJoinIso,
    last24hCheckMs: Date.now(),
    activeDaysTracked: tenureDays,
    tenureDaysSinceJoin: tenureDays,
    twoYearMilestoneDays: 730,
    twoYearFreePremiumUnlocked: unlocked,
    unlockedAtIso: unlocked ? new Date().toISOString() : undefined,
  };
}

export function evaluateSilent24HourTenureTracker(options?: {
  joinDateHintIso?: string;
  forceAdvanceDays?: number;
  onTwoYearBadgeUnlocked?: (state: SilentTenureTrackerState) => void;
}): SilentTenureTrackerState {
  try {
    const current = getSilentTenureTrackerState(options?.joinDateHintIso);
    const now = Date.now();
    const elapsedSinceCheck = now - current.last24hCheckMs;
    const joinMs = Date.parse(current.firstJoinIso) || now;
    const computedTenureDays = Math.max(1, Math.floor((now - joinMs) / TWENTY_FOUR_HOURS_MS));

    let nextActiveDays = Math.max(current.activeDaysTracked, computedTenureDays);
    if (elapsedSinceCheck >= TWENTY_FOUR_HOURS_MS) {
      const daysToAdd = Math.max(1, Math.floor(elapsedSinceCheck / TWENTY_FOUR_HOURS_MS));
      nextActiveDays = Math.max(nextActiveDays, current.activeDaysTracked + daysToAdd);
    }
    if (options?.forceAdvanceDays && options.forceAdvanceDays > 0) {
      nextActiveDays += options.forceAdvanceDays;
    }

    const newlyUnlocked = !current.twoYearFreePremiumUnlocked && nextActiveDays >= 730;
    const isUnlocked = current.twoYearFreePremiumUnlocked || nextActiveDays >= 730;

    const updated: SilentTenureTrackerState = {
      ...current,
      last24hCheckMs: elapsedSinceCheck >= TWENTY_FOUR_HOURS_MS ? now : current.last24hCheckMs,
      activeDaysTracked: nextActiveDays,
      tenureDaysSinceJoin: Math.max(computedTenureDays, nextActiveDays),
      twoYearMilestoneDays: 730,
      twoYearFreePremiumUnlocked: isUnlocked,
      unlockedAtIso:
        current.unlockedAtIso || (isUnlocked ? new Date().toISOString() : undefined),
    };

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TENURE_TRACKER_STORAGE_KEY, JSON.stringify(updated));
    }

    if (newlyUnlocked && options?.onTwoYearBadgeUnlocked) {
      options.onTwoYearBadgeUnlocked(updated);
    }

    return updated;
  } catch {
    return getSilentTenureTrackerState(options?.joinDateHintIso);
  }
}

// ============================================================================
// 5. USER & ADMIN MONTHLY / YEARLY GRAPHS (PLAYS, EARNINGS, LIKES, DOWNLOADS)
// ============================================================================
export type AnalyticsTimeframeMode = 'monthly' | 'yearly';

export interface AnalyticsSeriesPoint {
  label: string;
  plays: number;
  playsAndActiveUsers: number;
  earningsUsd: number;
  earningsInr: number;
  likes: number;
  downloads: number;
}

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function computeUserOrAppAnalyticsGraphs(params: {
  timeframe?: AnalyticsTimeframeMode;
  projects: PlatformProject[];
  storeGames?: StoreGameItem[];
  storeCatalog?: StoreGameItem[];
  userEmail?: string;
  userAppId?: string;
  filterUserEmail?: string;
  filterProjectId?: string;
  totalCreatorNetInr?: number;
  baseEarningsUsd?: number;
}): AnalyticsSeriesPoint[] {
  const timeframe: AnalyticsTimeframeMode = params.timeframe || 'monthly';
  const projects = params.projects || [];
  const storeCatalog = params.storeGames || params.storeCatalog || [];
  const cleanEmail = (params.userEmail || params.filterUserEmail || '').trim().toLowerCase();

  const scopedProjects = projects.filter((p) => {
    if (params.filterProjectId) return p.id === params.filterProjectId;
    return true;
  });

  const projectIds = new Set(scopedProjects.map((p) => p.id));
  const publishedStoreIds = new Set(
    scopedProjects.map((p) => p.publishedStoreId).filter(Boolean) as string[]
  );

  const scopedStoreItems = storeCatalog.filter((g) => {
    if (params.filterProjectId) {
      return g.sourceProjectId === params.filterProjectId || g.id === params.filterProjectId;
    }
    if (g.sourceProjectId && projectIds.has(g.sourceProjectId)) return true;
    if (publishedStoreIds.has(g.id)) return true;
    return false;
  });

  let totalLikes = 0;
  let totalDownloads = 0;
  for (const item of scopedStoreItems) {
    totalLikes +=
      (item.likes ?? (item as { likesCount?: number }).likesCount ?? 0) +
      (item.adminLikesBoost ?? (item as { adminBoostLikes?: number }).adminBoostLikes ?? 0);
    totalDownloads +=
      (item.downloads ?? 0) +
      (item.adminDownloadsBoost ?? 0);
  }

  const totalPlays =
    totalDownloads > 0 || totalLikes > 0 ? totalDownloads * 3 + totalLikes * 2 : 0;
  const totalEarningsInr = Number(
    Math.max(
      0,
      params.totalCreatorNetInr || 0,
      (params.baseEarningsUsd || 0) * 85
    ).toFixed(2)
  );
  const totalEarningsUsd = Number((totalEarningsInr / 85).toFixed(2));

  const currentMonthIdx = new Date().getMonth();
  const monthlyWeights = [0.05, 0.06, 0.07, 0.07, 0.08, 0.08, 0.09, 0.09, 0.1, 0.1, 0.1, 0.11];

  if (timeframe === 'monthly') {
    return MONTH_LABELS.map((mLabel, idx) => {
      const w = monthlyWeights[idx] || 0.08;
      const recencyBoost = idx === currentMonthIdx ? 1.18 : 1;
      const plays = Math.max(0, Math.round(totalPlays * w * recencyBoost));
      const inr = Number((totalEarningsInr * w * recencyBoost).toFixed(2));
      const usd = Number((totalEarningsUsd * w * recencyBoost).toFixed(2));
      return {
        label: mLabel,
        plays,
        playsAndActiveUsers: plays,
        earningsUsd: usd,
        earningsInr: inr,
        likes: Math.max(0, Math.round(totalLikes * w * recencyBoost)),
        downloads: Math.max(0, Math.round(totalDownloads * w * recencyBoost)),
      };
    });
  }

  const currentYear = new Date().getFullYear();
  const yearlyWeights = [
    { year: String(currentYear - 3), factor: 0.14 },
    { year: String(currentYear - 2), factor: 0.22 },
    { year: String(currentYear - 1), factor: 0.31 },
    { year: String(currentYear), factor: 0.33 },
  ];

  return yearlyWeights.map((yw) => {
    const plays = Math.max(0, Math.round(totalPlays * yw.factor));
    const inr = Number((totalEarningsInr * yw.factor).toFixed(2));
    const usd = Number((totalEarningsUsd * yw.factor).toFixed(2));
    return {
      label: yw.year,
      plays,
      playsAndActiveUsers: plays,
      earningsUsd: usd,
      earningsInr: inr,
      likes: Math.max(0, Math.round(totalLikes * yw.factor)),
      downloads: Math.max(0, Math.round(totalDownloads * yw.factor)),
    };
  });
}

// ============================================================================
// 6. ANNUAL CREATOR "RECAP" SUMMARY
// ============================================================================
export interface AnnualCreatorRecapSummary {
  year: number;
  highlightHeadline: string;
  totalAppsCreated: number;
  totalAppsBuilt: number;
  categoriesBuilt: Array<{ category: string; count: number; appNames: string[] }>;
  topCategory: string;
  totalDownloads: number;
  totalLikes: number;
  newUsersReached: number;
  newUsersJoined: number;
  profileVisits: number;
  totalComments: number;
  savedApkCount: number;
  highlightApps: Array<{
    id: string;
    appName: string;
    category: string;
    mode: string;
    likes: number;
    downloads: number;
    logoUrl: string;
  }>;
}

export function computeAnnualCreatorRecap(params: {
  year?: number;
  projects: PlatformProject[];
  storeGames?: StoreGameItem[];
  storeCatalog?: StoreGameItem[];
  savedApks?: SavedDeviceApkItem[];
  creatorUsersCount?: number;
  userEmail?: string;
  userAppId?: string;
}): AnnualCreatorRecapSummary {
  const projects = params.projects || [];
  const storeCatalog = params.storeGames || params.storeCatalog || [];
  const savedApks = params.savedApks || getSavedDeviceApks(projects);
  const year = params.year || new Date().getFullYear();

  const categoryMap = new Map<string, { count: number; appNames: string[] }>();
  const highlightApps: AnnualCreatorRecapSummary['highlightApps'] = [];

  let totalDownloads = 0;
  let totalLikes = 0;
  let totalComments = 0;

  for (const p of projects) {
    const rawCat = (p as { category?: string }).category;
    const cat =
      (rawCat && rawCat.trim()) ||
      getProjectCategory(p.id, p.mode);
    const entry = categoryMap.get(cat) || { count: 0, appNames: [] };
    entry.count += 1;
    entry.appNames.push(p.appName || p.gameName);
    categoryMap.set(cat, entry);

    const storeMatch = storeCatalog.find(
      (g) => g.sourceProjectId === p.id || g.id === p.publishedStoreId
    );
    const appLikes = storeMatch
      ? (storeMatch.likes ?? (storeMatch as { likesCount?: number }).likesCount ?? 0) +
        (storeMatch.adminLikesBoost ??
          (storeMatch as { adminBoostLikes?: number }).adminBoostLikes ??
          0)
      : 0;
    const appDownloads = storeMatch
      ? (storeMatch.downloads ?? 0) +
        (storeMatch.adminDownloadsBoost ?? 0)
      : 0;
    const appComments = storeMatch ? (storeMatch.comments?.length ?? 0) : 0;

    totalLikes += appLikes;
    totalDownloads += appDownloads;
    totalComments += appComments;

    highlightApps.push({
      id: p.id,
      appName: p.appName || p.gameName,
      category: cat,
      mode: p.mode.toUpperCase(),
      likes: appLikes,
      downloads: appDownloads,
      logoUrl: p.logoUrl,
    });
  }

  const categoriesBuilt = Array.from(categoryMap.entries())
    .map(([category, data]) => ({
      category,
      count: data.count,
      appNames: data.appNames,
    }))
    .sort((a, b) => b.count - a.count);

  const topCategory = categoriesBuilt[0]?.category || 'None Yet';
  const newUsersReached =
    projects.length === 0 ? 0 : Math.round(totalDownloads * 0.78);
  const profileVisits =
    projects.length === 0
      ? 0
      : Math.round(totalDownloads * 1.35 + totalLikes * 0.9);

  return {
    year,
    highlightHeadline:
      projects.length === 0
        ? 'Your personal stats start at 0 — create, upload, or build your first app or game to track your creator recap!'
        : `You built ${projects.length} app(s)/game(s) led by ${topCategory}, reaching ${totalDownloads.toLocaleString()} downloads & ${totalLikes.toLocaleString()} likes!`,
    totalAppsCreated: projects.length,
    totalAppsBuilt: projects.length,
    categoriesBuilt,
    topCategory,
    totalDownloads,
    totalLikes,
    newUsersReached,
    newUsersJoined: newUsersReached,
    profileVisits,
    totalComments,
    savedApkCount: savedApks.length,
    highlightApps: highlightApps.sort((a, b) => b.likes - a.likes).slice(0, 6),
  };
}

// ============================================================================
// 7. SETTINGS -> "TIMER" FOLDER & PER-APP CUSTOM ACTIVE / INACTIVE TIME WINDOWS
// ============================================================================
export interface AppTimerScheduleRecord {
  projectId: string;
  appName: string;
  enabled: boolean;
  mode: 'time_window' | 'cycle_timer';
  startTimeHHMM: string; // e.g. "12:00"
  endTimeHHMM: string; // e.g. "17:00"
  runtimeCycleMinutes: number;
  cooldownMinutes: number;
  currentlyActive: boolean;
  updatedAt: number;
}

const APP_TIMER_SCHEDULES_STORAGE_KEY = 'dark_create_app_custom_timers_v2';

export function getAppTimerSchedules(): Record<string, AppTimerScheduleRecord> {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(APP_TIMER_SCHEDULES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return parsed as Record<string, AppTimerScheduleRecord>;
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

export function saveAppTimerSchedule(
  schedule: AppTimerScheduleRecord
): Record<string, AppTimerScheduleRecord> {
  const current = getAppTimerSchedules();
  const next: Record<string, AppTimerScheduleRecord> = {
    ...current,
    [schedule.projectId]: {
      ...schedule,
      updatedAt: Date.now(),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(APP_TIMER_SCHEDULES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  }
  return next;
}

export function evaluateAppTimerScheduleStatus(schedule?: AppTimerScheduleRecord): {
  isActiveNow: boolean;
  statusLabel: string;
} {
  if (!schedule || !schedule.enabled) {
    return {
      isActiveNow: true,
      statusLabel: 'Always Active (24/7 — Schedule Timer Disabled)',
    };
  }

  if (schedule.mode === 'time_window') {
    const now = new Date();
    const curMins = now.getHours() * 60 + now.getMinutes();
    const [sh, sm] = (schedule.startTimeHHMM || '12:00').split(':').map(Number);
    const [eh, em] = (schedule.endTimeHHMM || '17:00').split(':').map(Number);
    const startMins = (Number.isFinite(sh) ? sh : 12) * 60 + (Number.isFinite(sm) ? sm : 0);
    const endMins = (Number.isFinite(eh) ? eh : 17) * 60 + (Number.isFinite(em) ? em : 0);

    const inWindow =
      startMins <= endMins
        ? curMins >= startMins && curMins <= endMins
        : curMins >= startMins || curMins <= endMins;

    return {
      isActiveNow: inWindow,
      statusLabel: inWindow
        ? `Active Window (${schedule.startTimeHHMM} – ${schedule.endTimeHHMM}) · App Running`
        : `Off Hours (${schedule.startTimeHHMM} – ${schedule.endTimeHHMM}) · App Automatically Paused`,
    };
  }

  // cycle_timer
  const activeMs = Math.max(1, schedule.runtimeCycleMinutes || 60) * 60 * 1000;
  const pauseMs = Math.max(1, schedule.cooldownMinutes || 15) * 60 * 1000;
  const cycleTotal = activeMs + pauseMs;
  const elapsedInCycle = Math.max(0, Date.now() - (schedule.updatedAt || Date.now())) % cycleTotal;
  const isActive = elapsedInCycle < activeMs;
  const remainingMins = isActive
    ? Math.ceil((activeMs - elapsedInCycle) / 60000)
    : Math.ceil((cycleTotal - elapsedInCycle) / 60000);

  return {
    isActiveNow: isActive,
    statusLabel: isActive
      ? `Cycle Active (${remainingMins}m remaining before ${schedule.cooldownMinutes}m rest)`
      : `Cycle Cooldown (${remainingMins}m remaining before next ${schedule.runtimeCycleMinutes}m active cycle)`,
  };
}
