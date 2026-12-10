import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  Edit3,
  FileUp,
  FolderOpen,
  Globe,
  HardDrive,
  Lock,
  MoreVertical,
  Package,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import { readConvertedConnector } from '../../services/ConnectorCodecService';
import {
  getRuntimeStoragePermissionState,
  getSavedPhoneFolderBackups,
  isAutoDownloadFolderCopyEnabled,
  openDeviceAppPermissionSettings,
  parseProjectBackupFromPhoneFolderJson,
  PHONE_BACKUP_FOLDER_DISPLAY_PATH,
  requestRuntimeStoragePermission,
  saveLocalPhoneFolderBackupCopy,
  setAutoDownloadFolderCopyEnabled,
  setSimulatedRuntimePermissionState,
  type PhoneFolderBackupRecord,
  type StorageRuntimePermissionState,
} from '../../services/LocalFolderBackupAndPermissionsService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { PlatformProject } from '../../types/platform';

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Today';
  }
}

export const MyProjectsModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isMyProjectsOpen);
  const setMyProjectsOpen = useRuntimeStore((s) => s.setMyProjectsOpen);
  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const showToast = useRuntimeStore((s) => s.showToast);
  const setCreateProjectOpen = useRuntimeStore((s) => s.setCreateProjectOpen);
  const setEditingProjectId = useRuntimeStore((s) => s.setEditingProjectId);
  const setApkExportProjectId = useRuntimeStore((s) => s.setApkExportProjectId);
  const setShareProjectId = useRuntimeStore((s) => s.setShareProjectId);
  const setViewportOrientation = useRuntimeStore((s) => s.setViewportOrientation);
  const profileUnlockedForSession = useRuntimeStore((s) => s.profileUnlockedForSession);
  const requestProfileUnlock = useRuntimeStore((s) => s.requestProfileUnlock);

  const projects = usePlatformStore((s) => s.projects);
  const lockConfig = usePlatformStore((s) => s.lockConfig);
  const apiConnector = usePlatformStore((s) => s.apiConnector);
  const firebaseRuntime = usePlatformStore((s) => s.firebaseRuntime);
  const firebaseFiles = usePlatformStore((s) => s.firebaseFiles);
  const setActiveProjectId = usePlatformStore((s) => s.setActiveProjectId);
  const setProjectVisibility = usePlatformStore((s) => s.setProjectVisibility);
  const deleteProject = usePlatformStore((s) => s.deleteProject);
  const submitProjectForPublish = usePlatformStore((s) => s.submitProjectForPublish);
  const updatePublishedProject = usePlatformStore((s) => s.updatePublishedProject);
  const restoreProjectFromPhoneBackup = usePlatformStore((s) => s.restoreProjectFromPhoneBackup);
  const syncAllProjectsToFirebaseCloud = usePlatformStore(
    (s) => s.syncAllProjectsToFirebaseCloud
  );
  const pullProjectsFromFirebaseCloud = usePlatformStore(
    (s) => s.pullProjectsFromFirebaseCloud
  );
  const uploadFileToFirebaseCloud = usePlatformStore((s) => s.uploadFileToFirebaseCloud);
  const refreshFirebaseFilesCloud = usePlatformStore((s) => s.refreshFirebaseFilesCloud);
  const deleteFirebaseFileCloud = usePlatformStore((s) => s.deleteFirebaseFileCloud);

  const importProject = useSceneStore((s) => s.importProject);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showFirebaseFiles, setShowFirebaseFiles] = useState(false);
  const [fileUploadBusy, setFileUploadBusy] = useState(false);
  const [permState, setPermState] = useState<StorageRuntimePermissionState>(() =>
    getRuntimeStoragePermissionState().state
  );
  const [phoneBackups, setPhoneBackups] = useState<PhoneFolderBackupRecord[]>(() =>
    getSavedPhoneFolderBackups()
  );
  const [showPhoneBackupVault, setShowPhoneBackupVault] = useState(false);
  const [autoDownloadCopy, setAutoDownloadCopy] = useState<boolean>(() =>
    isAutoDownloadFolderCopyEnabled()
  );
  const firebaseFileInputRef = useRef<HTMLInputElement | null>(null);
  const phoneFolderRestoreInputRef = useRef<HTMLInputElement | null>(null);

  const decodedConnector = readConvertedConnector(apiConnector);
  const hasFirebase = Boolean(decodedConnector.firebaseConfig);

  useEffect(() => {
    if (isOpen) {
      setPermState(getRuntimeStoragePermissionState().state);
      setPhoneBackups(getSavedPhoneFolderBackups());
      setAutoDownloadCopy(isAutoDownloadFolderCopyEnabled());
    }
    if (isOpen && hasFirebase) {
      void refreshFirebaseFilesCloud();
    }
  }, [isOpen, hasFirebase, refreshFirebaseFilesCloud, projects.length]);

  if (!isOpen) return null;

  const handleCreateGuarded = () => {
    if (lockConfig.profileLockEnabled && !profileUnlockedForSession) {
      requestProfileUnlock('create_project');
      return;
    }
    setMyProjectsOpen(false);
    setCreateProjectOpen(true);
  };

  const handleOpenInStudio = (proj: PlatformProject) => {
    if (proj.isBanned) {
      showToast(`"${proj.appName}" is banned: ${proj.banReason || 'Check Notifications.'}`);
      return;
    }
    runtimeManager.stopPlayMode();
    resetTransientWorkspace();
    const targetOrient = proj.orientation ?? proj.projectData.defaultOrientation ?? 'horizontal';
    setViewportOrientation(targetOrient === 'vertical' ? 'portrait' : 'landscape');
    setActiveProjectId(proj.id);
    importProject(proj.projectData);
    setMyProjectsOpen(false);
    setActiveScreen('studio');
  };

  const handlePublish = async (proj: PlatformProject) => {
    if (proj.isBanned) {
      setOpenMenuId(null);
      showToast(`Cannot publish banned app "${proj.appName}". Check Notifications for reason.`);
      return;
    }
    setOpenMenuId(null);
    showToast(`Running AI Security Pre-Check for "${proj.appName}"...`);
    const res = await submitProjectForPublish(proj.id);
    if (res) {
      showToast(res.reason);
    }
  };

  const handleRequestStoragePermission = async () => {
    const res = await requestRuntimeStoragePermission({ userInitiated: true });
    setPermState(res.state);
    showToast(res.message);
  };

  const handleSaveProjectToPhoneFolder = async (
    proj: PlatformProject,
    triggerFileDownloadNow = true
  ) => {
    const permRes = await requestRuntimeStoragePermission({ userInitiated: true });
    setPermState(permRes.state);
    const saved = saveLocalPhoneFolderBackupCopy(proj, { triggerFileDownloadNow });
    setPhoneBackups(getSavedPhoneFolderBackups());
    showToast(saved.message);
  };

  const handleRestoreFromPhoneFolderFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseProjectBackupFromPhoneFolderJson(text);
      if (!parsed.ok || !parsed.project) {
        showToast(parsed.error || 'Could not restore project from selected backup file.');
        return;
      }
      const restored = restoreProjectFromPhoneBackup(parsed.project);
      setPhoneBackups(getSavedPhoneFolderBackups());
      showToast(
        `Restored "${restored.gameName}" from phone folder backup (${file.name}) into My Projects!`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to read backup file from phone folder.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[68] bg-black/80 flex items-center justify-center p-4"
      onClick={() => {
        if (openMenuId) setOpenMenuId(null);
      }}
    >
      <div className="w-full max-w-5xl rounded-2xl bg-[#0E121D] border border-[#28324B] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#1E2538] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center">
              <FolderOpen className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div>
              <h2 className="text-sm font-display font-semibold text-white">
                My Projects ({projects.length})
              </h2>
              <p className="text-[11px] text-slate-400">
                Open in 2D/3D Studio, auto-backup to {PHONE_BACKUP_FOLDER_DISPLAY_PATH}, or package Android APK
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={phoneFolderRestoreInputRef}
              type="file"
              accept=".json,.darkcreate.json,application/json"
              className="hidden"
              onChange={handleRestoreFromPhoneFolderFile}
            />
            <button
              type="button"
              onClick={() => phoneFolderRestoreInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              title="Import or restore a .darkcreate.json project backup from Documents/DarkCreateBackups or Downloads"
            >
              <FileUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>Restore from Phone Folder</span>
            </button>
            <button
              type="button"
              onClick={handleCreateGuarded}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New 2D / 3D Project</span>
            </button>
            <button
              type="button"
              onClick={() => setMyProjectsOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close My Projects"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Projects Grid */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Dedicated Phone Folder Backup (Documents/DarkCreateBackups) & Runtime Permission Bar */}
          <div className="p-3.5 rounded-xl bg-[#0B111E] border border-[#D4AF37]/35 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center shrink-0 mt-0.5">
                  <HardDrive className="w-3.5 h-3.5 text-[#F5C542]" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white">
                    <span>Local Phone Folder Backup ({PHONE_BACKUP_FOLDER_DISPLAY_PATH})</span>
                    <span
                      className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded border ${
                        permState === 'granted'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : permState === 'permanently_denied'
                          ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                          : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      }`}
                    >
                      Permission: {permState.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Every project create, save, or edit automatically saves a secret-stripped backup copy in{' '}
                    <span className="text-slate-200 font-mono">{PHONE_BACKUP_FOLDER_DISPLAY_PATH}</span> so you can recover projects even after an app reset, reinstall, or account change.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {permState !== 'granted' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleRequestStoragePermission}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/45 text-amber-200 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Grant Storage Permission</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = openDeviceAppPermissionSettings();
                        setPermState(getRuntimeStoragePermissionState().state);
                        showToast(res.message);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#161E31] hover:bg-[#1F2942] border border-[#2C3754] text-slate-200 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Settings className="w-3.5 h-3.5 text-sky-400" />
                      <span>Permission Settings</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !autoDownloadCopy;
                      setAutoDownloadFolderCopyEnabled(next);
                      setAutoDownloadCopy(next);
                      showToast(
                        next
                          ? 'Auto-export .darkcreate.json file copy on every project save enabled.'
                          : 'Auto-export file download turned off (Scoped Storage & Backup Vault remain active).'
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 ${
                      autoDownloadCopy
                        ? 'bg-emerald-600/25 border-emerald-500/45 text-emerald-200'
                        : 'bg-[#161E31] hover:bg-[#1F2942] border-[#2C3754] text-slate-300'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Auto-Download File: {autoDownloadCopy ? 'ON' : 'OFF'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => phoneFolderRestoreInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold flex items-center gap-1"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>Import Backup (.json)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPhoneBackupVault((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#161E31] hover:bg-[#1F2942] border border-[#2C3754] text-slate-200 text-[11px] font-semibold"
                >
                  Folder Backups ({phoneBackups.length})
                </button>
              </div>
            </div>

            {showPhoneBackupVault && (
              <div className="pt-2.5 border-t border-[#1C253A] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    Saved in <span className="text-slate-200 font-mono">{PHONE_BACKUP_FOLDER_DISPLAY_PATH}</span> (Secrets &amp; private keys stripped automatically)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-500">Test Permission State:</span>
                    {(['granted', 'denied', 'permanently_denied'] as StorageRuntimePermissionState[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setSimulatedRuntimePermissionState(st);
                            setPermState(st);
                            showToast(`Runtime permission state set to "${st}".`);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] border ${
                            permState === st
                              ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#F5C542]'
                              : 'bg-[#121827] border-[#242F49] text-slate-400 hover:text-white'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {phoneBackups.length === 0 ? (
                  <div className="text-[11px] text-slate-400 py-1">
                    No folder backups recorded yet. Create or save any project, or click &ldquo;Save Backup to Phone Folder&rdquo; on a project card.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {phoneBackups.map((bkp) => (
                      <div
                        key={bkp.backupId}
                        className="p-2.5 rounded-lg bg-[#080B13] border border-[#1E273D] flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="text-white font-semibold truncate">{bkp.gameName}</div>
                          <div className="text-[10px] text-slate-400 truncate font-mono">
                            {bkp.folderPath}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {Math.max(1, Math.round(bkp.byteSize / 1024))} KB · Saved{' '}
                            {new Date(bkp.savedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const restored = restoreProjectFromPhoneBackup({
                                id: bkp.projectId,
                                appName: bkp.appName,
                                gameName: bkp.gameName,
                                description: bkp.description,
                                mode: bkp.mode,
                                orientation: bkp.orientation,
                                visibility: 'private',
                                logoUrl: bkp.logoUrl,
                                screenshots: [],
                                apkVersionCode: bkp.apkVersionCode,
                                apkVersionName: bkp.apkVersionName,
                                createdAt: bkp.savedAt,
                                updatedAt: new Date().toISOString(),
                                projectData: bkp.projectData,
                              });
                              showToast(
                                `Recovered "${restored.gameName}" from ${PHONE_BACKUP_FOLDER_DISPLAY_PATH}!`
                              );
                            }}
                            className="px-2 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 font-semibold"
                          >
                            Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              saveLocalPhoneFolderBackupCopy(
                                {
                                  id: bkp.projectId,
                                  appName: bkp.appName,
                                  gameName: bkp.gameName,
                                  description: bkp.description,
                                  mode: bkp.mode,
                                  orientation: bkp.orientation,
                                  visibility: 'private',
                                  logoUrl: bkp.logoUrl,
                                  screenshots: [],
                                  apkVersionCode: bkp.apkVersionCode,
                                  apkVersionName: bkp.apkVersionName,
                                  createdAt: bkp.savedAt,
                                  updatedAt: bkp.savedAt,
                                  projectData: bkp.projectData,
                                },
                                { triggerFileDownloadNow: true }
                              );
                              showToast(`Exported "${bkp.fileName}" to your phone folder.`);
                            }}
                            className="px-2 py-1 rounded bg-[#182236] hover:bg-[#222F4A] text-cyan-200"
                            title="Download .darkcreate.json backup file to phone storage"
                          >
                            Download
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {hasFirebase && decodedConnector.firebaseConfig && (
            <div className="p-3.5 rounded-xl bg-[#0B101C] border border-cyan-500/30 space-y-3">
              <input
                ref={firebaseFileInputRef}
                type="file"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setFileUploadBusy(true);
                  try {
                    const saved = await uploadFileToFirebaseCloud(file);
                    if (saved) {
                      setShowFirebaseFiles(true);
                      showToast(`Saved "${saved.name}" to Firebase!`);
                    } else {
                      const err = usePlatformStore.getState().firebaseRuntime.lastError;
                      showToast(err || 'Could not upload file to Firebase.');
                    }
                  } finally {
                    setFileUploadBusy(false);
                  }
                }}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Cloud className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      Firebase Cloud Sync ·{' '}
                      <span className="text-emerald-300">Ready</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      Cloud Storage &amp; Firestore Active
                      {firebaseRuntime.lastSyncedAt && (
                        <> · Synced {new Date(firebaseRuntime.lastSyncedAt).toLocaleTimeString()}</>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={firebaseRuntime.syncing}
                    onClick={async () => {
                      const res = await syncAllProjectsToFirebaseCloud();
                      if (res.synced > 0) {
                        showToast(`Saved ${res.synced} project(s) to Firebase Firestore.`);
                      } else if (res.error) {
                        showToast(res.error);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>{firebaseRuntime.syncing ? 'Syncing...' : 'Sync Projects'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={firebaseRuntime.syncing}
                    onClick={async () => {
                      const res = await pullProjectsFromFirebaseCloud();
                      if (res.error) {
                        showToast(res.error);
                      } else {
                        showToast(`Loaded ${res.loaded} project(s) from Firebase.`);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#161E31] hover:bg-[#1F2942] border border-[#2C3754] text-slate-200 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                    <span>Pull Cloud</span>
                  </button>
                  <button
                    type="button"
                    disabled={fileUploadBusy}
                    onClick={() => firebaseFileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-500/40 text-cyan-200 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>{fileUploadBusy ? 'Uploading...' : 'Save File to Firebase'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFirebaseFiles((v) => !v)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#161E31] hover:bg-[#1F2942] border border-[#2C3754] text-slate-300 text-[11px] font-medium"
                  >
                    Files ({firebaseFiles.length})
                  </button>
                </div>
              </div>

              {firebaseRuntime.lastError && (
                <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-200 text-[11px]">
                  {firebaseRuntime.lastError}
                </div>
              )}

              {showFirebaseFiles && (
                <div className="pt-2 border-t border-[#1C253A] space-y-1.5">
                  {firebaseFiles.length === 0 ? (
                    <div className="text-[11px] text-slate-400">
                      No files saved in Firebase yet. Click &ldquo;Save File to Firebase&rdquo; to upload assets or project files.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {firebaseFiles.map((fileRec) => (
                        <div
                          key={fileRec.id}
                          className="p-2 rounded-lg bg-[#080B13] border border-[#1E273D] flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="text-white font-medium truncate">{fileRec.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {Math.max(1, Math.round(fileRec.size / 1024))} KB ·{' '}
                              {fileRec.storageMode === 'firebase_storage' ? 'Storage' : 'Firestore'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={fileRec.downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={fileRec.name}
                              className="px-2 py-1 rounded bg-[#182236] hover:bg-[#222F4A] text-cyan-200"
                            >
                              Open
                            </a>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await deleteFirebaseFileCloud(fileRec);
                                if (ok) showToast(`Deleted "${fileRec.name}" from Firebase.`);
                              }}
                              className="p-1 rounded hover:bg-rose-600/20 text-rose-300"
                              title="Delete file from Firebase"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#273147] bg-[#10141F] p-8 text-center space-y-3">
              <p className="text-sm text-slate-300 font-medium">
                No projects yet in Dark Create
              </p>
              <p className="text-xs text-slate-500">
                Create a new 2D or 3D game, or launch a starter template from the Home screen.
              </p>
              <button
                type="button"
                onClick={handleCreateGuarded}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create First Game</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((proj) => {
                const isMenuOpen = openMenuId === proj.id;
                const isConfirmingDelete = confirmDeleteId === proj.id;
                const orientLabel =
                  (proj.orientation ?? proj.projectData.defaultOrientation ?? 'horizontal') ===
                  'vertical'
                    ? 'Vertical'
                    : 'Horizontal';

                return (
                  <div
                    key={proj.id}
                    className="rounded-xl bg-[#121622] border border-[#22293C] hover:border-[#34405E] transition-colors flex flex-col justify-between relative"
                  >
                    <div className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={proj.logoUrl}
                            alt={proj.gameName}
                            className="w-12 h-12 rounded-xl object-cover bg-[#0A0D14] border border-[#283148] shrink-0"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                              <span className="truncate">{proj.gameName}</span>
                              {proj.isBanned && (
                                <span className="text-[10px] font-semibold text-rose-300 uppercase shrink-0">
                                  Banned
                                </span>
                              )}
                            </h3>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5 tabular-nums">
                              {proj.mode.toUpperCase()} · {orientLabel} ·{' '}
                              {proj.isBanned
                                ? 'Hidden (Banned)'
                                : proj.submissionStatus === 'testing'
                                ? `Testing (${proj.reviewEstimate || '24 Hours'})`
                                : proj.submissionStatus === 'declined'
                                ? 'Declined'
                                : proj.visibility === 'public'
                                ? 'Public'
                                : 'Private'}{' '}
                              · {formatShortDate(proj.updatedAt)}
                            </div>
                          </div>
                        </div>

                        {/* 3-Dot Action Menu */}
                        <div
                          className="relative shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label={`Project options for ${proj.gameName}`}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              setOpenMenuId(isMenuOpen ? null : proj.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1C2335]"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute right-0 top-9 w-52 rounded-xl bg-[#151B29] border border-[#2C3650] shadow-2xl p-1.5 z-30 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleOpenInStudio(proj);
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-600/20 text-slate-200 flex items-center gap-2"
                              >
                                <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
                                <span>Open in Studio</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  if (proj.isBanned) {
                                    showToast(`Cannot package banned app "${proj.appName}". Check Notifications.`);
                                    return;
                                  }
                                  setApkExportProjectId(proj.id);
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-600/20 text-slate-200 flex items-center gap-2"
                              >
                                <Package className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Build APK, Desktop &amp; iOS</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePublish(proj)}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-purple-600/20 text-slate-200 flex items-center gap-2"
                              >
                                <UploadCloud className="w-3.5 h-3.5 text-purple-400" />
                                <span>
                                  {proj.publishedStoreId ? 'Update Store Listing' : 'Publish to Store'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  if (proj.isBanned) {
                                    showToast(`"${proj.appName}" is banned and cannot update Store APK.`);
                                    return;
                                  }
                                  const updated = updatePublishedProject(proj.id);
                                  if (updated) {
                                    showToast(
                                      `Updated "${proj.gameName}" to v${updated.apkVersionName} (Build #${updated.apkVersionCode}) in Store.`
                                    );
                                  }
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-600/20 text-cyan-200 flex items-center gap-2"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                                <span>Update Store APK Version</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setShareProjectId(proj.id);
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-sky-600/20 text-slate-200 flex items-center gap-2"
                              >
                                <Share2 className="w-3.5 h-3.5 text-sky-400" />
                                <span>Share Play Link...</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextVis =
                                    proj.visibility === 'public' ? 'private' : 'public';
                                  setProjectVisibility(proj.id, nextVis);
                                  setOpenMenuId(null);
                                  showToast(`"${proj.gameName}" set to ${nextVis}.`);
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#212A3E] text-slate-200 flex items-center gap-2"
                              >
                                {proj.visibility === 'public' ? (
                                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                                ) : (
                                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                                )}
                                <span>
                                  Set {proj.visibility === 'public' ? 'Private' : 'Public'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void handleSaveProjectToPhoneFolder(proj, true);
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-amber-500/20 text-amber-200 flex items-center gap-2"
                              >
                                <HardDrive className="w-3.5 h-3.5 text-[#F5C542]" />
                                <span>Save Backup to Phone Folder</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditingProjectId(proj.id);
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#212A3E] text-slate-200 flex items-center gap-2"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                                <span>Edit Project Details</span>
                              </button>
                              <div className="my-1 border-t border-[#242D42]" />
                              {isConfirmingDelete ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteProject(proj.id);
                                    setOpenMenuId(null);
                                    setConfirmDeleteId(null);
                                    showToast(`Deleted "${proj.gameName}".`);
                                  }}
                                  className="w-full text-left px-3 py-2 rounded-lg bg-rose-600/25 text-rose-300 font-semibold flex items-center gap-2"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Confirm Delete</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(proj.id)}
                                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-600/15 text-rose-400 flex items-center gap-2"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete Project</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                        {proj.description}
                      </p>

                      {proj.screenshots.length > 0 && (
                        <div className="flex items-center gap-1.5 overflow-hidden pt-0.5">
                          {proj.screenshots.slice(0, 4).map((shot, idx) => (
                            <img
                              key={idx}
                              src={shot}
                              alt=""
                              className="w-12 h-8 rounded object-cover border border-[#252E44] bg-[#0B0E15]"
                            />
                          ))}
                          {proj.screenshots.length > 4 && (
                            <span className="text-[10px] text-slate-400 tabular-nums pl-1">
                              +{proj.screenshots.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="px-4 py-2.5 border-t border-[#1D2335] bg-[#0F131D] rounded-b-xl flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400 truncate">
                        {proj.isBanned
                          ? `Banned: ${proj.banReason || 'Check Notifications'}`
                          : proj.publishedStoreId
                          ? 'Listed in Store'
                          : proj.appName}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenInStudio(proj)}
                        disabled={Boolean(proj.isBanned)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 ${
                          proj.isBanned
                            ? 'bg-rose-950/60 border border-rose-500/35 text-rose-300 cursor-not-allowed'
                            : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                      >
                        {proj.isBanned ? (
                          <>
                            <ShieldAlert className="w-3 h-3" />
                            <span>Restricted</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            <span>Open Studio</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
