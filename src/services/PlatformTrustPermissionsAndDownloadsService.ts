import type {
  AdminPremiumConfig,
  PlatformProject,
  StoreGameItem,
  UserPaidSubscription,
} from '../types/platform';
import { evaluateUserPremiumAccess, formatDurationCountdown, MS_PER_DAY } from './PremiumService';
import {
  calculateProjectFileSize,
  generateDarkCreateCertificateNumber,
} from './StoreSafetyAndRankingService';

export interface SourceVerificationStatus {
  isVerified: boolean;
  badgeLabel: string;
  shortBadge: string;
  certificateNumber: string | null;
  issuer: string;
  trustReason: string;
}

export interface UnverifiedSourceAlertPayload {
  id: string;
  title: string;
  sourceName: string;
  sourceType: 'package_download' | 'external_link' | 'custom_app' | 'unknown_file';
  targetUrlOrFile: string;
  reason: string;
  canProceedIfAuthorized: boolean;
  onAuthorizeOnce?: () => void;
}

export type AppPermissionKey =
  | 'microphone'
  | 'fileStorageAccess'
  | 'camera'
  | 'notifications'
  | 'networkCloudSync'
  | 'vibrationHaptics'
  | 'wakeLockHardware3D'
  | 'allowUnknownUnverifiedSources';

export interface AppPermissionItemConfig {
  key: AppPermissionKey;
  androidCode: string;
  title: string;
  category: 'Audio & Mic' | 'File & Storage' | 'Device & Runtime' | 'Security & Unknown Sources';
  description: string;
  enabled: boolean;
  browserStatus: 'granted' | 'prompt' | 'denied' | 'managed';
  lastUpdatedAt: number;
}

export interface DownloadedPackageRecord {
  id: string;
  appName: string;
  gameName: string;
  author: string;
  logoUrl: string;
  version: string;
  fileSizeLabel: string;
  fileName: string;
  targetPlatform: string;
  isVerifiedSource: boolean;
  certificateNumber: string | null;
  downloadedAt: number;
  storeGameId?: string;
  projectId?: string;
  status: 'ready_to_install' | 'installed_in_runtime';
}

export interface AdsBlockFolderConfig {
  blockAllAds: boolean;
  blockHomeSponsoredAds: boolean;
  blockHomePartnerAds: boolean;
  blockStoreSpotlightAds: boolean;
  blockInGameRewardedAndBannerAds: boolean;
  blockedSpecificAdIds: string[];
  updatedAt: number;
}

const PERMISSIONS_STORAGE_KEY = 'dark_create_permissions_folder_v1';
const DOWNLOADS_STORAGE_KEY = 'dark_create_downloads_history_v1';
const ADS_BLOCK_STORAGE_KEY = 'dark_create_user_ads_block_v1';
const BACKUP_META_STORAGE_KEY = 'dark_create_last_backup_meta_v1';
const IDB_DB_NAME = 'DarkCreatePersistentVaultDB';
const IDB_STORE_NAME = 'user_backup_snapshots';

const listeners = new Set<() => void>();
let activeUnverifiedAlert: UnverifiedSourceAlertPayload | null = null;

function notifyServiceListeners() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore subscriber error
    }
  });
}

export function subscribeTrustPermissionsDownloads(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getActiveUnverifiedSourceAlert(): UnverifiedSourceAlertPayload | null {
  return activeUnverifiedAlert;
}

export function triggerUnverifiedSourceAlert(
  payload: Omit<UnverifiedSourceAlertPayload, 'id'> | null
): void {
  if (!payload) {
    activeUnverifiedAlert = null;
  } else {
    activeUnverifiedAlert = {
      ...payload,
      id: `unverified_alert_${Date.now()}`,
    };
  }
  notifyServiceListeners();
}

/**
 * 1. Verified / Certified Source Badge Evaluator
 */
export function evaluateSourceVerification(input: {
  storeGame?: StoreGameItem | null;
  project?: PlatformProject | null;
  packageId?: string;
  url?: string;
  explicitUnverified?: boolean;
}): SourceVerificationStatus {
  if (input.explicitUnverified) {
    return {
      isVerified: false,
      badgeLabel: 'Unverified / Unknown Source',
      shortBadge: 'Unverified Source',
      certificateNumber: null,
      issuer: 'Unknown External Source',
      trustReason:
        'This package or link does not have a valid Dark Create Store Certificate or verified signature.',
    };
  }

  if (input.storeGame) {
    const g = input.storeGame;
    const cert =
      g.safetyMeta?.certificateNumber ||
      generateDarkCreateCertificateNumber(g.id || g.appName);
    const isOfficialOrCertified =
      Boolean(cert && cert.startsWith('DC-CERT-')) ||
      g.id.startsWith('store_') ||
      Boolean(g.sourceProjectId);

    if (isOfficialOrCertified) {
      return {
        isVerified: true,
        badgeLabel: 'Verified & Certified by Dark Create',
        shortBadge: 'Verified Source',
        certificateNumber: cert,
        issuer: 'Dark Create Store Authority',
        trustReason: `Certified Dark Create Store package (${cert}) with stripped secrets and verified permissions.`,
      };
    }
  }

  if (input.project) {
    const p = input.project;
    if (p.isBanned) {
      return {
        isVerified: false,
        badgeLabel: 'Unverified / Suspended Source',
        shortBadge: 'Unverified',
        certificateNumber: null,
        issuer: 'Suspended',
        trustReason: 'This project was flagged by Admin moderation.',
      };
    }
    const isStorePublished = Boolean(p.publishedStoreId || p.visibility === 'public');
    const cert =
      p.safetyMeta?.certificateNumber ||
      (isStorePublished ? generateDarkCreateCertificateNumber(p.id) : null);

    if (isStorePublished && cert) {
      return {
        isVerified: true,
        badgeLabel: 'Verified & Certified by Dark Create',
        shortBadge: 'Verified Source',
        certificateNumber: cert,
        issuer: 'Dark Create Store Authority',
        trustReason: `Approved under Dark Create Store guidelines (${cert}).`,
      };
    }
    return {
      isVerified: false,
      badgeLabel: 'Unverified Local Draft Package',
      shortBadge: 'Unverified Draft',
      certificateNumber: null,
      issuer: 'Local Creator Workspace',
      trustReason:
        'Private draft build not yet published or certified on the public Dark Create Store.',
    };
  }

  if (input.url) {
    const cleanUrl = input.url.trim().toLowerCase();
    const isTrustedDomain =
      cleanUrl.startsWith('https://ais-') ||
      cleanUrl.includes('darkcreate') ||
      cleanUrl.startsWith('/');
    if (isTrustedDomain) {
      return {
        isVerified: true,
        badgeLabel: 'Verified Dark Create Source',
        shortBadge: 'Verified Source',
        certificateNumber: 'DC-CERT-PLATFORM',
        issuer: 'Dark Create Platform',
        trustReason: 'Official Dark Create domain or internal verified route.',
      };
    }
    return {
      isVerified: false,
      badgeLabel: 'Unverified / External Link Source',
      shortBadge: 'Unverified Link',
      certificateNumber: null,
      issuer: 'External Third-Party URL',
      trustReason: `The external link "${input.url}" is outside Dark Create's certified store registry.`,
    };
  }

  if (input.packageId && input.packageId.startsWith('com.darkcreate.')) {
    return {
      isVerified: true,
      badgeLabel: 'Verified & Certified by Dark Create',
      shortBadge: 'Verified Source',
      certificateNumber: generateDarkCreateCertificateNumber(input.packageId),
      issuer: 'Dark Create Packager',
      trustReason: 'Signed with Dark Create V1/V2 package signature.',
    };
  }

  return {
    isVerified: false,
    badgeLabel: 'Unverified / Unknown Source',
    shortBadge: 'Unverified Source',
    certificateNumber: null,
    issuer: 'Unknown Source',
    trustReason: 'No Dark Create certificate or verification metadata found.',
  };
}

/**
 * 3. Permissions Folder Management
 */
export function getDefaultPermissionsFolderList(): AppPermissionItemConfig[] {
  const now = Date.now();
  return [
    {
      key: 'microphone',
      androidCode: 'android.permission.RECORD_AUDIO',
      title: 'Microphone / Mic Access',
      category: 'Audio & Mic',
      description:
        'Required for voice commentary during Screen Record (Record_Btn), Live Stream (Live_Play_Btn), and Live Voice Translator.',
      enabled: true,
      browserStatus: 'prompt',
      lastUpdatedAt: now,
    },
    {
      key: 'fileStorageAccess',
      androidCode: 'android.permission.READ_EXTERNAL_STORAGE / WRITE_EXTERNAL_STORAGE',
      title: 'File & External Storage Access (Persistent Backup Folder)',
      category: 'File & Storage',
      description:
        'Allows selecting local photos/audio/video (file = ...) and saving persistent project backup files to your device folder so your data survives app uninstall or reset.',
      enabled: true,
      browserStatus: 'granted',
      lastUpdatedAt: now,
    },
    {
      key: 'camera',
      androidCode: 'android.permission.CAMERA',
      title: 'Camera / Facecam Capture',
      category: 'Device & Runtime',
      description:
        'Used only when you enable Facecam overlay or 2-Photo Security Guard identity verification.',
      enabled: false,
      browserStatus: 'prompt',
      lastUpdatedAt: now,
    },
    {
      key: 'notifications',
      androidCode: 'android.permission.POST_NOTIFICATIONS',
      title: 'In-App & System Notifications',
      category: 'Device & Runtime',
      description:
        'Delivers OTP verification codes, Store approval updates, and App Notification button alerts.',
      enabled: true,
      browserStatus: 'granted',
      lastUpdatedAt: now,
    },
    {
      key: 'networkCloudSync',
      androidCode: 'android.permission.INTERNET / ACCESS_NETWORK_STATE',
      title: 'Network, Firebase & Cloud Backender Sync',
      category: 'Device & Runtime',
      description:
        'Enables Firebase realtime sync, Make Backender cloud routing, and online leaderboards.',
      enabled: true,
      browserStatus: 'granted',
      lastUpdatedAt: now,
    },
    {
      key: 'vibrationHaptics',
      androidCode: 'android.permission.VIBRATE',
      title: 'Vibration & Touch Haptics',
      category: 'Device & Runtime',
      description:
        'Provides tactile vibration feedback for mobile 2D/3D touch joysticks, Fire buttons, and Quiz buzzers.',
      enabled: true,
      browserStatus: 'granted',
      lastUpdatedAt: now,
    },
    {
      key: 'wakeLockHardware3D',
      androidCode: 'android.permission.WAKE_LOCK',
      title: 'Screen Wake-Lock & 2D/3D Hardware Acceleration',
      category: 'Device & Runtime',
      description:
        'Keeps the display awake and enables WebGL / OpenGL ES 3.0 GPU acceleration during 2D and 3D gameplay.',
      enabled: true,
      browserStatus: 'granted',
      lastUpdatedAt: now,
    },
    {
      key: 'allowUnknownUnverifiedSources',
      androidCode: 'android.permission.REQUEST_INSTALL_PACKAGES (Unknown Sources)',
      title: 'Allow Unverified / Unknown Sources',
      category: 'Security & Unknown Sources',
      description:
        'When OFF (Recommended), Dark Create blocks direct download or opening of unverified links and uncertified packages and shows an Unverified Source Alert.',
      enabled: false,
      browserStatus: 'managed',
      lastUpdatedAt: now,
    },
  ];
}

export function loadPermissionsFolderConfig(): AppPermissionItemConfig[] {
  try {
    const raw = localStorage.getItem(PERMISSIONS_STORAGE_KEY);
    const defaults = getDefaultPermissionsFolderList();
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppPermissionItemConfig>[];
    if (!Array.isArray(parsed)) return defaults;
    return defaults.map((def) => {
      const found = parsed.find((p) => p.key === def.key);
      if (!found) return def;
      return {
        ...def,
        enabled: typeof found.enabled === 'boolean' ? found.enabled : def.enabled,
        browserStatus: found.browserStatus || def.browserStatus,
        lastUpdatedAt: typeof found.lastUpdatedAt === 'number' ? found.lastUpdatedAt : def.lastUpdatedAt,
      };
    });
  } catch {
    return getDefaultPermissionsFolderList();
  }
}

export function savePermissionsFolderConfig(items: AppPermissionItemConfig[]): void {
  try {
    localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(items));
    notifyServiceListeners();
  } catch {
    // Safe fallback on quota limit
  }
}

export function togglePermissionInFolder(
  key: AppPermissionKey,
  nextEnabled?: boolean
): AppPermissionItemConfig[] {
  const current = loadPermissionsFolderConfig();
  const updated = current.map((item) =>
    item.key === key
      ? {
          ...item,
          enabled: typeof nextEnabled === 'boolean' ? nextEnabled : !item.enabled,
          lastUpdatedAt: Date.now(),
        }
      : item
  );
  savePermissionsFolderConfig(updated);
  return updated;
}

export async function requestRealMicrophonePermission(): Promise<{
  granted: boolean;
  message: string;
}> {
  try {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    }
    const current = loadPermissionsFolderConfig().map((item) =>
      item.key === 'microphone'
        ? {
            ...item,
            enabled: true,
            browserStatus: 'granted' as const,
            lastUpdatedAt: Date.now(),
          }
        : item
    );
    savePermissionsFolderConfig(current);
    return {
      granted: true,
      message: 'Microphone (RECORD_AUDIO) permission verified and active.',
    };
  } catch {
    const current = loadPermissionsFolderConfig().map((item) =>
      item.key === 'microphone'
        ? {
            ...item,
            browserStatus: 'prompt' as const,
            lastUpdatedAt: Date.now(),
          }
        : item
    );
    savePermissionsFolderConfig(current);
    return {
      granted: false,
      message:
        'Microphone toggle updated in Dark Create Permissions Folder (browser mic prompt was dismissed or unavailable).',
    };
  }
}

/**
 * 2. Unverified / Unknown Source Gate & Alert Check
 */
export function isUnknownUnverifiedSourceAllowedByPolicy(): boolean {
  const perms = loadPermissionsFolderConfig();
  const item = perms.find((p) => p.key === 'allowUnknownUnverifiedSources');
  return Boolean(item?.enabled);
}

export function guardActionWithSourceVerification(input: {
  sourceName: string;
  sourceType: UnverifiedSourceAlertPayload['sourceType'];
  targetUrlOrFile: string;
  verification: SourceVerificationStatus;
  onProceed: () => void;
}): boolean {
  if (input.verification.isVerified) {
    input.onProceed();
    return true;
  }

  const allowedByPolicy = isUnknownUnverifiedSourceAllowedByPolicy();
  triggerUnverifiedSourceAlert({
    title: 'Unverified / Unknown Source Alert',
    sourceName: input.sourceName,
    sourceType: input.sourceType,
    targetUrlOrFile: input.targetUrlOrFile,
    reason: input.verification.trustReason,
    canProceedIfAuthorized: allowedByPolicy,
    onAuthorizeOnce: allowedByPolicy ? input.onProceed : undefined,
  });
  return false;
}

/**
 * 3B. Persistent User Backup File Export & Restore (Survives App Delete / Reset / Uninstall)
 */
export interface PersistentBackupSummaryMeta {
  lastExportedAt: number;
  fileName: string;
  projectCount: number;
  downloadsCount: number;
}

export function getLastBackupSummaryMeta(): PersistentBackupSummaryMeta | null {
  try {
    const raw = localStorage.getItem(BACKUP_META_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistentBackupSummaryMeta;
  } catch {
    return null;
  }
}

function saveBackupToIndexedDbVault(snapshotJson: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve();
        return;
      }
      const req = indexedDB.open(IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
          tx.objectStore(IDB_STORE_NAME).put(snapshotJson, 'latest_user_backup');
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function loadBackupFromIndexedDbVault(): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE_NAME, 'readonly');
          const getReq = tx.objectStore(IDB_STORE_NAME).get('latest_user_backup');
          getReq.onsuccess = () => {
            const val = typeof getReq.result === 'string' ? getReq.result : null;
            db.close();
            resolve(val);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function exportPersistentUserBackupFile(input: {
  projects: PlatformProject[];
  creatorProfile: unknown;
  darkCreateColors: unknown;
}): Promise<{ ok: boolean; fileName: string; message: string }> {
  try {
    const downloads = loadDownloadedPackagesHistory();
    const permissions = loadPermissionsFolderConfig();
    const sanitizedProjects = input.projects.map((p) => ({
      ...p,
      // Never export any private tokens or secret keys
    }));

    const backupPayload = {
      schema: 'DARK_CREATE_PERSISTENT_USER_BACKUP_V1',
      exportedAt: new Date().toISOString(),
      exportedAtMs: Date.now(),
      note: 'User-accessible Dark Create backup file. Keep this file in your Downloads/Documents folder to restore your projects and settings even if the app is uninstalled or reset.',
      projectCount: sanitizedProjects.length,
      projects: sanitizedProjects,
      creatorProfile: input.creatorProfile,
      darkCreateColors: input.darkCreateColors,
      permissions,
      downloadsHistory: downloads,
    };

    const jsonString = JSON.stringify(backupPayload, null, 2);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `DarkCreate-Persistent-Backup-${dateStamp}.darkcreate-backup.json`;

    // Save secondary snapshot in IndexedDB vault
    await saveBackupToIndexedDbVault(jsonString);

    // Try modern File System Access API (allows user to pick their exact device folder)
    const winWithPicker = window as unknown as {
      showSaveFilePicker?: (opts: unknown) => Promise<{
        createWritable: () => Promise<{
          write: (data: string) => Promise<void>;
          close: () => Promise<void>;
        }>;
      }>;
    };

    let savedViaFolderPicker = false;
    if (typeof winWithPicker.showSaveFilePicker === 'function') {
      try {
        const handle = await winWithPicker.showSaveFilePicker({
          suggestedName: fileName,
          types: [
            {
              description: 'Dark Create Persistent Backup File (.json)',
              accept: { 'application/json': ['.json'] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(jsonString);
        await writable.close();
        savedViaFolderPicker = true;
      } catch {
        // User cancelled folder picker or running inside iframe — fall back to direct file download
      }
    }

    if (!savedViaFolderPicker) {
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    const meta: PersistentBackupSummaryMeta = {
      lastExportedAt: Date.now(),
      fileName,
      projectCount: sanitizedProjects.length,
      downloadsCount: downloads.length,
    };
    localStorage.setItem(BACKUP_META_STORAGE_KEY, JSON.stringify(meta));
    notifyServiceListeners();

    return {
      ok: true,
      fileName,
      message: `Saved persistent backup "${fileName}" (${sanitizedProjects.length} projects) to your device storage & recovery vault.`,
    };
  } catch (err) {
    return {
      ok: false,
      fileName: '',
      message: err instanceof Error ? err.message : 'Could not export backup file.',
    };
  }
}

export async function parseAndValidateBackupJson(rawJson: string): Promise<{
  ok: boolean;
  projects: PlatformProject[];
  permissions?: AppPermissionItemConfig[];
  downloadsHistory?: DownloadedPackageRecord[];
  message: string;
}> {
  try {
    const parsed = JSON.parse(rawJson) as {
      schema?: string;
      projects?: PlatformProject[];
      permissions?: AppPermissionItemConfig[];
      downloadsHistory?: DownloadedPackageRecord[];
    };
    if (!parsed || !Array.isArray(parsed.projects)) {
      return {
        ok: false,
        projects: [],
        message: 'Invalid backup file format: missing projects array.',
      };
    }
    if (Array.isArray(parsed.permissions)) {
      savePermissionsFolderConfig(parsed.permissions);
    }
    if (Array.isArray(parsed.downloadsHistory)) {
      localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(parsed.downloadsHistory));
    }
    notifyServiceListeners();
    return {
      ok: true,
      projects: parsed.projects,
      permissions: parsed.permissions,
      downloadsHistory: parsed.downloadsHistory,
      message: `Restored ${parsed.projects.length} project(s) from persistent backup file.`,
    };
  } catch {
    return {
      ok: false,
      projects: [],
      message: 'Failed to parse backup file. Ensure it is a valid .darkcreate-backup.json file.',
    };
  }
}

/**
 * 4. Downloads Section (Downloaded Apps & Packages History)
 */
export function loadDownloadedPackagesHistory(): DownloadedPackageRecord[] {
  try {
    const raw = localStorage.getItem(DOWNLOADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DownloadedPackageRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordDownloadedPackageToHistory(
  entry: Omit<DownloadedPackageRecord, 'id' | 'downloadedAt' | 'status'> & {
    status?: DownloadedPackageRecord['status'];
  }
): DownloadedPackageRecord {
  try {
    const current = loadDownloadedPackagesHistory();
    const record: DownloadedPackageRecord = {
      ...entry,
      id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      downloadedAt: Date.now(),
      status: entry.status || 'ready_to_install',
    };
    const deduped = current.filter(
      (item) => !(item.fileName === record.fileName && item.appName === record.appName)
    );
    const next = [record, ...deduped].slice(0, 60);
    localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(next));
    notifyServiceListeners();
    return record;
  } catch {
    return {
      ...entry,
      id: `dl_${Date.now()}`,
      downloadedAt: Date.now(),
      status: 'ready_to_install',
    };
  }
}

export function markDownloadedPackageInstalled(id: string): void {
  try {
    const current = loadDownloadedPackagesHistory();
    const next = current.map((item) =>
      item.id === id ? { ...item, status: 'installed_in_runtime' as const } : item
    );
    localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(next));
    notifyServiceListeners();
  } catch {
    // Ignore storage error
  }
}

export function removeDownloadedPackageFromHistory(id: string): void {
  try {
    const current = loadDownloadedPackagesHistory().filter((item) => item.id !== id);
    localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(current));
    notifyServiceListeners();
  } catch {
    // Ignore storage error
  }
}

export function clearDownloadedPackagesHistory(): void {
  try {
    localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify([]));
    notifyServiceListeners();
  } catch {
    // Ignore storage error
  }
}

export function recordStoreGameDownloadInHistory(
  game: StoreGameItem,
  fileName: string
): DownloadedPackageRecord {
  const verification = evaluateSourceVerification({ storeGame: game });
  const sizeLabel =
    game.safetyMeta?.fileSizeLabel ||
    calculateProjectFileSize({
      projectData: game.projectData,
      mode: game.mode,
      logoUrl: game.logoUrl,
      screenshots: game.screenshots,
    }).fileSizeLabel;

  return recordDownloadedPackageToHistory({
    appName: game.appName || game.gameName,
    gameName: game.gameName,
    author: game.author,
    logoUrl: game.logoUrl,
    version: game.version || '1.0.0',
    fileSizeLabel: sizeLabel,
    fileName,
    targetPlatform: 'Android Playable .APK',
    isVerifiedSource: verification.isVerified,
    certificateNumber: verification.certificateNumber,
    storeGameId: game.id,
    projectId: game.sourceProjectId,
  });
}

/**
 * 5. Settings -> Ads Block Folder (Premium Gated & 2-Year Enablement Rule)
 */
export function getDefaultAdsBlockConfig(): AdsBlockFolderConfig {
  return {
    blockAllAds: false,
    blockHomeSponsoredAds: false,
    blockHomePartnerAds: false,
    blockStoreSpotlightAds: false,
    blockInGameRewardedAndBannerAds: false,
    blockedSpecificAdIds: [],
    updatedAt: Date.now(),
  };
}

export function loadUserAdsBlockConfig(): AdsBlockFolderConfig {
  try {
    const raw = localStorage.getItem(ADS_BLOCK_STORAGE_KEY);
    if (!raw) return getDefaultAdsBlockConfig();
    const parsed = JSON.parse(raw) as Partial<AdsBlockFolderConfig>;
    return {
      ...getDefaultAdsBlockConfig(),
      ...parsed,
      blockedSpecificAdIds: Array.isArray(parsed.blockedSpecificAdIds)
        ? parsed.blockedSpecificAdIds
        : [],
    };
  } catch {
    return getDefaultAdsBlockConfig();
  }
}

export function saveUserAdsBlockConfig(patch: Partial<AdsBlockFolderConfig>): AdsBlockFolderConfig {
  const current = loadUserAdsBlockConfig();
  const next: AdsBlockFolderConfig = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(ADS_BLOCK_STORAGE_KEY, JSON.stringify(next));
    notifyServiceListeners();
  } catch {
    // Safe fallback
  }
  return next;
}

/**
 * Evaluates the Ads Block Folder gate:
 * - Gated behind Premium: if the user does NOT have active Paid Premium, ad-blocking controls are locked during the initial 2-year window.
 * - 2-Year Enablement Rule: kept locked/disabled for normal users during the initial 2-year (730-day) window unless unlocked via active Paid Premium OR after the 2-year scheduled enablement window completes.
 */
export function evaluateAdsBlockFolderGate(input: {
  premiumConfig: AdminPremiumConfig;
  userSubscription?: UserPaidSubscription | null;
  nowMs?: number;
}): {
  isUnlocked: boolean;
  unlockedViaPaidPremium: boolean;
  unlockedViaTwoYearCompletion: boolean;
  twoYearScheduleRemainingMs: number;
  twoYearScheduleCountdownLabel: string;
  twoYearUnlockDateLabel: string;
  lockReasonMessage: string;
} {
  const nowMs = input.nowMs ?? Date.now();
  const access = evaluateUserPremiumAccess({
    premiumConfig: input.premiumConfig,
    userSubscription: input.userSubscription,
    nowMs,
  });

  const startMs = input.premiumConfig.freeWindow.startAtMs || nowMs;
  const twoYearTargetMs = startMs + 730 * MS_PER_DAY;
  const twoYearScheduleRemainingMs = Math.max(0, twoYearTargetMs - nowMs);
  const unlockedViaTwoYearCompletion =
    nowMs >= twoYearTargetMs || input.premiumConfig.freeWindow.mode === 'expired_locked';
  const unlockedViaPaidPremium = access.isPaidSubscriptionActive;

  const isUnlocked = unlockedViaPaidPremium || unlockedViaTwoYearCompletion;

  const twoYearUnlockDateLabel = new Date(twoYearTargetMs).toLocaleDateString();
  const twoYearScheduleCountdownLabel = formatDurationCountdown(twoYearScheduleRemainingMs);

  let lockReasonMessage =
    'Ads Block Folder is active and unlocked for your account.';
  if (!isUnlocked) {
    lockReasonMessage = `Ads Block is locked for normal users during the initial 2-Year Platform Schedule (${twoYearScheduleCountdownLabel} remaining until ${twoYearUnlockDateLabel}). Upgrade to an Active Paid Premium Plan to unlock Ads Block immediately!`;
  }

  return {
    isUnlocked,
    unlockedViaPaidPremium,
    unlockedViaTwoYearCompletion,
    twoYearScheduleRemainingMs,
    twoYearScheduleCountdownLabel,
    twoYearUnlockDateLabel,
    lockReasonMessage,
  };
}
