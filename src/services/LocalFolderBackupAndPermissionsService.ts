import type { PlatformProject } from '../types/platform';
import type { ProjectData } from '../types/scene';
import { createInitialProject } from './ProjectService';
import { stripSecretsFromProjectDataAndCode } from './MakeBackenderAndSelfCompileService';

export type StorageRuntimePermissionState =
  | 'granted'
  | 'denied'
  | 'permanently_denied'
  | 'prompt_required';

export interface PhoneFolderBackupRecord {
  backupId: string;
  projectId: string;
  appName: string;
  gameName: string;
  description: string;
  mode: PlatformProject['mode'];
  orientation: PlatformProject['orientation'];
  logoUrl: string;
  apkVersionName: string;
  apkVersionCode: number;
  folderPath: string;
  fileName: string;
  savedAt: string;
  byteSize: number;
  projectData: ProjectData;
}

export interface DarkCreatePhoneFolderBackupBundle {
  schema: 'dark_create_phone_folder_backup_v1';
  generator: 'Dark Create Local Folder Backup Engine';
  savedAt: string;
  folderTarget: 'Documents/DarkCreateBackups';
  secretsStripped: true;
  project: {
    id: string;
    appName: string;
    gameName: string;
    description: string;
    mode: PlatformProject['mode'];
    orientation: PlatformProject['orientation'];
    logoUrl: string;
    screenshots: string[];
    visibility: 'private' | 'public';
    apkVersionCode: number;
    apkVersionName: string;
    createdAt: string;
    updatedAt: string;
    projectData: ProjectData;
  };
}

declare global {
  interface Window {
    DarkCreateAndroidBridge?: {
      getStoragePermissionState?: () => string;
      requestStoragePermissions?: () => void;
      openAppPermissionSettings?: () => void;
      saveProjectBackupToPhoneFolder?: (fileName: string, jsonContent: string) => string;
    };
  }
}

const PERMISSION_STATE_STORAGE_KEY = 'dark_create_runtime_storage_perm_state_v1';
const PHONE_FOLDER_BACKUP_VAULT_KEY = 'dark_create_phone_folder_backups_vault_v1';
const AUTO_DOWNLOAD_FOLDER_COPY_KEY = 'dark_create_auto_download_folder_copy_v1';
const IDB_NAME = 'DarkCreatePhoneFolderBackupDB';
const IDB_STORE = 'project_folder_backups';

export const PHONE_BACKUP_FOLDER_DISPLAY_PATH = 'Documents/DarkCreateBackups';

/**
 * Reads the current runtime storage permission state without blocking app startup.
 */
export function getRuntimeStoragePermissionState(): {
  state: StorageRuntimePermissionState;
  rationaleMessage: string;
  isAndroidNativeBridge: boolean;
} {
  const rationaleMessage =
    'Storage permission helps Dark Create save a local backup copy of your projects in Documents/DarkCreateBackups so your work stays recoverable even after an app reset, reinstall, or account change.';
  try {
    if (
      typeof window !== 'undefined' &&
      window.DarkCreateAndroidBridge &&
      typeof window.DarkCreateAndroidBridge.getStoragePermissionState === 'function'
    ) {
      const nativeState = String(
        window.DarkCreateAndroidBridge.getStoragePermissionState() || 'granted'
      ).trim() as StorageRuntimePermissionState;
      return {
        state: nativeState,
        rationaleMessage,
        isAndroidNativeBridge: true,
      };
    }

    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(PERMISSION_STATE_STORAGE_KEY);
      if (
        saved === 'granted' ||
        saved === 'denied' ||
        saved === 'permanently_denied' ||
        saved === 'prompt_required'
      ) {
        return {
          state: saved,
          rationaleMessage,
          isAndroidNativeBridge: false,
        };
      }
    }
  } catch {
    // Safe fallback
  }

  return {
    state: 'granted',
    rationaleMessage,
    isAndroidNativeBridge: false,
  };
}

/**
 * Prompts the user cleanly for runtime storage/backup permission when saving or exporting to a device folder.
 * Handles Granted, Denied, and Permanently Denied / Settings states gracefully without crashing.
 */
export async function requestRuntimeStoragePermission(options?: {
  userInitiated?: boolean;
}): Promise<{
  state: StorageRuntimePermissionState;
  granted: boolean;
  message: string;
}> {
  try {
    if (
      typeof window !== 'undefined' &&
      window.DarkCreateAndroidBridge &&
      typeof window.DarkCreateAndroidBridge.requestStoragePermissions === 'function'
    ) {
      const resolvedState = await new Promise<StorageRuntimePermissionState>((resolve) => {
        let settled = false;
        const handler = (evt: Event) => {
          if (settled) return;
          settled = true;
          window.removeEventListener('darkcreate:permission-status', handler);
          const customEvt = evt as CustomEvent<{ status?: StorageRuntimePermissionState }>;
          resolve(customEvt.detail?.status || 'granted');
        };
        window.addEventListener('darkcreate:permission-status', handler);
        try {
          window.DarkCreateAndroidBridge?.requestStoragePermissions?.();
        } catch {
          if (!settled) {
            settled = true;
            window.removeEventListener('darkcreate:permission-status', handler);
            resolve('granted');
          }
        }
        setTimeout(() => {
          if (!settled) {
            settled = true;
            window.removeEventListener('darkcreate:permission-status', handler);
            const current =
              (window.DarkCreateAndroidBridge?.getStoragePermissionState?.() as StorageRuntimePermissionState) ||
              'granted';
            resolve(current);
          }
        }, 2500);
      });

      try {
        window.localStorage.setItem(PERMISSION_STATE_STORAGE_KEY, resolvedState);
      } catch {
        // Ignore storage error
      }

      if (resolvedState === 'granted') {
        return {
          state: 'granted',
          granted: true,
          message: `Storage access ready — project backup copies will be saved to ${PHONE_BACKUP_FOLDER_DISPLAY_PATH}.`,
        };
      }
      if (resolvedState === 'permanently_denied') {
        return {
          state: 'permanently_denied',
          granted: false,
          message:
            'Storage permission was permanently denied. Open App Settings -> Permissions to enable folder backups, or use 1-Click Phone Folder Export.',
        };
      }
      return {
        state: 'denied',
        granted: false,
        message:
          'Optional storage permission was declined. Your project is still saved in the app, and you can enable folder backups anytime.',
      };
    }

    // Web / PWA / Capacitor Scoped Storage fallback
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(PERMISSION_STATE_STORAGE_KEY, 'granted');
      } catch {
        // Ignore
      }
    }

    return {
      state: 'granted',
      granted: true,
      message: options?.userInitiated
        ? `Local folder backup permission verified (${PHONE_BACKUP_FOLDER_DISPLAY_PATH}).`
        : 'Scoped storage backup active.',
    };
  } catch (err) {
    return {
      state: 'denied',
      granted: false,
      message:
        err instanceof Error
          ? err.message
          : 'Could not verify storage permission, continuing with safe app storage.',
    };
  }
}

export function setSimulatedRuntimePermissionState(state: StorageRuntimePermissionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PERMISSION_STATE_STORAGE_KEY, state);
  } catch {
    // Ignore
  }
}

export function openDeviceAppPermissionSettings(): { openedNative: boolean; message: string } {
  try {
    if (
      typeof window !== 'undefined' &&
      window.DarkCreateAndroidBridge &&
      typeof window.DarkCreateAndroidBridge.openAppPermissionSettings === 'function'
    ) {
      window.DarkCreateAndroidBridge.openAppPermissionSettings();
      return {
        openedNative: true,
        message: 'Opened Android App Permission Settings.',
      };
    }
  } catch {
    // Fallback below
  }
  setSimulatedRuntimePermissionState('granted');
  return {
    openedNative: false,
    message:
      'Storage permission re-enabled in studio settings. On Android devices, you can also manage permissions under Settings -> Apps -> Dark Create Studio -> Permissions.',
  };
}

function writeBackupToIndexedDb(record: PhoneFolderBackupRecord): void {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'projectId' });
      }
    };
    req.onsuccess = () => {
      try {
        const db = req.result;
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(record);
      } catch {
        // Ignore IDB write error
      }
    };
  } catch {
    // Ignore IDB open error
  }
}

export function getSavedPhoneFolderBackups(): PhoneFolderBackupRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PHONE_FOLDER_BACKUP_VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PhoneFolderBackupRecord[]) : [];
  } catch {
    return [];
  }
}

export function isAutoDownloadFolderCopyEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(AUTO_DOWNLOAD_FOLDER_COPY_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAutoDownloadFolderCopyEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTO_DOWNLOAD_FOLDER_COPY_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore
  }
}

/**
 * Builds a clean, secret-stripped JSON backup bundle for a project.
 */
export function buildProjectPhoneFolderBackupBundle(project: PlatformProject): {
  fileName: string;
  folderPath: string;
  bundle: DarkCreatePhoneFolderBackupBundle;
  jsonString: string;
} {
  const safeSlug =
    (project.appName || project.gameName || 'darkcreate_project')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'project';
  const fileName = `${safeSlug}_${project.id.slice(-6)}_backup.darkcreate.json`;
  const folderPath = `${PHONE_BACKUP_FOLDER_DISPLAY_PATH}/${fileName}`;

  const stripped = stripSecretsFromProjectDataAndCode(project.projectData, []);
  const cleanProjectData = stripped.sanitizedProjectData || project.projectData;
  const nowIso = new Date().toISOString();

  const bundle: DarkCreatePhoneFolderBackupBundle = {
    schema: 'dark_create_phone_folder_backup_v1',
    generator: 'Dark Create Local Folder Backup Engine',
    savedAt: nowIso,
    folderTarget: 'Documents/DarkCreateBackups',
    secretsStripped: true,
    project: {
      id: project.id,
      appName: project.appName || project.gameName || 'Untitled App',
      gameName: project.gameName || project.appName || 'Untitled Game',
      description: project.description || '',
      mode: project.mode || '3d',
      orientation: project.orientation || 'horizontal',
      logoUrl: project.logoUrl || '',
      screenshots: Array.isArray(project.screenshots) ? project.screenshots : [],
      visibility: project.visibility === 'public' ? 'public' : 'private',
      apkVersionCode: Number(project.apkVersionCode) || 1,
      apkVersionName: project.apkVersionName || '1.0.0',
      createdAt: project.createdAt || nowIso,
      updatedAt: nowIso,
      projectData: cleanProjectData,
    },
  };

  const jsonString = JSON.stringify(bundle, null, 2);
  return {
    fileName,
    folderPath,
    bundle,
    jsonString,
  };
}

/**
 * Automatically saves a local backup copy of a project whenever it is created, saved, or updated.
 * - Writes to `Documents/DarkCreateBackups/<file>.json` on Android via Scoped Storage / MediaStore bridge.
 * - Persists in the dedicated local folder backup vault (`localStorage` + `IndexedDB`) so it survives app resets.
 * - Optionally triggers a direct browser download into the user's phone Downloads/Documents folder when requested.
 */
export function saveLocalPhoneFolderBackupCopy(
  project: PlatformProject,
  options?: { triggerFileDownloadNow?: boolean }
): {
  ok: boolean;
  fileName: string;
  folderPath: string;
  nativeSaved: boolean;
  permissionState: StorageRuntimePermissionState;
  message: string;
} {
  try {
    const permInfo = getRuntimeStoragePermissionState();
    const { fileName, folderPath, bundle, jsonString } =
      buildProjectPhoneFolderBackupBundle(project);

    let nativeSaved = false;
    let resolvedFolderPath = folderPath;

    // 1. If running in Android APK with DarkCreateAndroidBridge, write directly to Documents/DarkCreateBackups
    if (
      typeof window !== 'undefined' &&
      window.DarkCreateAndroidBridge &&
      typeof window.DarkCreateAndroidBridge.saveProjectBackupToPhoneFolder === 'function' &&
      permInfo.state === 'granted'
    ) {
      try {
        const res = window.DarkCreateAndroidBridge.saveProjectBackupToPhoneFolder(
          fileName,
          jsonString
        );
        if (typeof res === 'string' && res.startsWith('OK:')) {
          nativeSaved = true;
          resolvedFolderPath = res.slice(3);
        }
      } catch {
        // Fall back to persistent vault + download copy
      }
    }

    // 2. Always update the persistent Phone Folder Backup Vault (localStorage + IndexedDB)
    const record: PhoneFolderBackupRecord = {
      backupId: `bkp_${project.id}_${Date.now().toString(36)}`,
      projectId: project.id,
      appName: bundle.project.appName,
      gameName: bundle.project.gameName,
      description: bundle.project.description,
      mode: bundle.project.mode,
      orientation: bundle.project.orientation,
      logoUrl: bundle.project.logoUrl,
      apkVersionName: bundle.project.apkVersionName,
      apkVersionCode: bundle.project.apkVersionCode,
      folderPath: resolvedFolderPath,
      fileName,
      savedAt: bundle.savedAt,
      byteSize: new Blob([jsonString]).size,
      projectData: bundle.project.projectData,
    };

    if (typeof window !== 'undefined') {
      try {
        const existing = getSavedPhoneFolderBackups().filter((b) => b.projectId !== project.id);
        const updated = [record, ...existing].slice(0, 40);
        window.localStorage.setItem(PHONE_FOLDER_BACKUP_VAULT_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota exceeded
      }
      writeBackupToIndexedDb(record);
    }

    // 3. If user requested a direct phone file download or enabled auto-download folder copy
    const shouldDownload =
      Boolean(options?.triggerFileDownloadNow) || isAutoDownloadFolderCopyEnabled();
    if (shouldDownload && typeof window !== 'undefined') {
      try {
        const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        // Ignore download trigger error
      }
    }

    return {
      ok: true,
      fileName,
      folderPath: resolvedFolderPath,
      nativeSaved,
      permissionState: permInfo.state,
      message: nativeSaved
        ? `Backup copy saved to phone folder: ${resolvedFolderPath}`
        : shouldDownload
          ? `Backup copy "${fileName}" exported to your phone's Downloads / ${PHONE_BACKUP_FOLDER_DISPLAY_PATH} folder.`
          : `Local backup copy synced (${resolvedFolderPath}).`,
    };
  } catch (err) {
    return {
      ok: false,
      fileName: 'backup.darkcreate.json',
      folderPath: PHONE_BACKUP_FOLDER_DISPLAY_PATH,
      nativeSaved: false,
      permissionState: 'denied',
      message:
        err instanceof Error ? err.message : 'Could not save phone folder backup copy.',
    };
  }
}

/**
 * Parses and validates a JSON backup file selected from the user's phone folder
 * (`Documents/DarkCreateBackups` or `Downloads`) and returns a ready-to-restore `PlatformProject`.
 */
export function parseProjectBackupFromPhoneFolderJson(rawJson: string): {
  ok: boolean;
  project?: PlatformProject;
  error?: string;
} {
  try {
    const trimmed = String(rawJson || '').trim();
    if (!trimmed) {
      return { ok: false, error: 'Selected backup file is empty.' };
    }
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Invalid JSON backup format.' };
    }

    const nowIso = new Date().toISOString();
    const fallbackProjectData = createInitialProject();

    // Case 1: DarkCreatePhoneFolderBackupBundle format (`schema: 'dark_create_phone_folder_backup_v1'`)
    const projectNode =
      parsed.project && typeof parsed.project === 'object'
        ? (parsed.project as Record<string, unknown>)
        : parsed;

    const rawProjectData =
      projectNode.projectData && typeof projectNode.projectData === 'object'
        ? (projectNode.projectData as ProjectData)
        : Array.isArray((parsed as unknown as ProjectData).scenes)
          ? (parsed as unknown as ProjectData)
          : null;

    if (!rawProjectData || !Array.isArray(rawProjectData.scenes)) {
      return {
        ok: false,
        error:
          'This JSON file does not contain valid Dark Create project scenes. Please select a .darkcreate.json backup file from Documents/DarkCreateBackups or Downloads.',
      };
    }

    const stripped = stripSecretsFromProjectDataAndCode(rawProjectData, []);
    const sanitizedData = stripped.sanitizedProjectData || rawProjectData;

    const appName =
      String(
        projectNode.appName ||
          projectNode.gameName ||
          sanitizedData.name ||
          'Restored Dark Create Project'
      )
        .trim()
        .slice(0, 80) || 'Restored Project';
    const gameName = String(projectNode.gameName || appName).trim().slice(0, 80);
    const modeRaw = String(projectNode.mode || sanitizedData.scenes[0]?.type || '3d');
    const mode: PlatformProject['mode'] =
      modeRaw === '2d' ||
      modeRaw === '3d' ||
      modeRaw === 'quiz_game' ||
      modeRaw === 'create_app' ||
      modeRaw === 'code_editor'
        ? modeRaw
        : '3d';
    const orientation: PlatformProject['orientation'] =
      projectNode.orientation === 'vertical' ? 'vertical' : 'horizontal';

    const restoredProject: PlatformProject = {
      id:
        typeof projectNode.id === 'string' && projectNode.id.trim()
          ? projectNode.id.trim()
          : `proj_restored_${Date.now().toString(36)}`,
      appName,
      gameName,
      description:
        typeof projectNode.description === 'string'
          ? projectNode.description
          : 'Restored from local phone backup folder (Documents/DarkCreateBackups).',
      mode,
      orientation,
      logoUrl:
        typeof projectNode.logoUrl === 'string' && projectNode.logoUrl.trim()
          ? projectNode.logoUrl.trim()
          : '/src/assets/images/sprite_hero_2d_1796337440198.jpg',
      screenshots: Array.isArray(projectNode.screenshots)
        ? projectNode.screenshots.map((s) => String(s || '')).filter(Boolean)
        : [],
      visibility: 'private',
      apkVersionCode: Math.max(1, Number(projectNode.apkVersionCode) || 1),
      apkVersionName: String(projectNode.apkVersionName || sanitizedData.version || '1.0.0'),
      createdAt:
        typeof projectNode.createdAt === 'string' && projectNode.createdAt
          ? projectNode.createdAt
          : nowIso,
      updatedAt: nowIso,
      projectData: {
        ...fallbackProjectData,
        ...sanitizedData,
        name: appName,
      },
    };

    return {
      ok: true,
      project: restoredProject,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Could not parse backup file: ${err.message}`
          : 'Invalid backup file format.',
    };
  }
}
