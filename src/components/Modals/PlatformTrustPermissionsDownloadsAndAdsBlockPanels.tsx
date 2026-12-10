import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  ExternalLink,
  FileCheck2,
  FolderArchive,
  FolderLock,
  HardDrive,
  Lock,
  Mic,
  Package,
  Play,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import { downloadPlayableStoreApk } from '../../services/ApkPackageService';
import {
  clearDownloadedPackagesHistory,
  evaluateAdsBlockFolderGate,
  evaluateSourceVerification,
  exportPersistentUserBackupFile,
  getActiveUnverifiedSourceAlert,
  getLastBackupSummaryMeta,
  guardActionWithSourceVerification,
  loadBackupFromIndexedDbVault,
  loadDownloadedPackagesHistory,
  loadPermissionsFolderConfig,
  loadUserAdsBlockConfig,
  markDownloadedPackageInstalled,
  parseAndValidateBackupJson,
  removeDownloadedPackageFromHistory,
  requestRealMicrophonePermission,
  saveUserAdsBlockConfig,
  subscribeTrustPermissionsDownloads,
  togglePermissionInFolder,
  triggerUnverifiedSourceAlert,
  type AppPermissionItemConfig,
  type DownloadedPackageRecord,
  type SourceVerificationStatus,
} from '../../services/PlatformTrustPermissionsAndDownloadsService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

/**
 * 1. Reusable Verified / Certified Source Badge Component
 */
export const VerifiedSourceBadge: React.FC<{
  verification: SourceVerificationStatus;
  compact?: boolean;
  onClickUnverified?: () => void;
}> = React.memo(({ verification, compact = false, onClickUnverified }) => {
  if (verification.isVerified) {
    return (
      <span
        title={`${verification.badgeLabel}${
          verification.certificateNumber ? ` · ${verification.certificateNumber}` : ''
        } — ${verification.trustReason}`}
        className={`inline-flex items-center gap-1 rounded-md bg-emerald-500/15 border border-emerald-500/45 text-emerald-300 font-semibold ${
          compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
        }`}
      >
        <ShieldCheck className={compact ? 'w-2.5 h-2.5 text-emerald-400' : 'w-3 h-3 text-emerald-400'} />
        <span>{compact ? verification.shortBadge : verification.badgeLabel}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (onClickUnverified) {
          onClickUnverified();
        } else {
          triggerUnverifiedSourceAlert({
            title: 'Unverified / Unknown Source Alert',
            sourceName: verification.issuer || 'Unknown Source',
            sourceType: 'custom_app',
            targetUrlOrFile: 'Uncertified Package / Source',
            reason: verification.trustReason,
            canProceedIfAuthorized: false,
          });
        }
      }}
      title={verification.trustReason}
      className={`inline-flex items-center gap-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 font-semibold transition-colors ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      }`}
    >
      <AlertTriangle className={compact ? 'w-2.5 h-2.5 text-amber-400' : 'w-3 h-3 text-amber-400'} />
      <span>{compact ? verification.shortBadge : verification.badgeLabel}</span>
    </button>
  );
});

/**
 * 2. Global Unverified / Unknown Source Security Alert Modal
 */
export const UnverifiedSourceAlertModal: React.FC = React.memo(() => {
  const [alertPayload, setAlertPayload] = useState(() => getActiveUnverifiedSourceAlert());
  const setSettingsOpen = useRuntimeStore((s) => s.setSettingsOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  useEffect(() => {
    return subscribeTrustPermissionsDownloads(() => {
      setAlertPayload(getActiveUnverifiedSourceAlert());
    });
  }, []);

  if (!alertPayload) return null;

  return (
    <div className="fixed inset-0 z-[88] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#131724] border-2 border-amber-500/60 shadow-2xl overflow-hidden space-y-4 p-5 text-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/50 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Dark Create Security Shield · Unknown Source Protection
              </div>
              <h3 className="text-base font-bold text-white mt-0.5">{alertPayload.title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => triggerUnverifiedSourceAlert(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1D2436]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0B0E17] border border-amber-500/35 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Source / Package:</span>
            <span className="font-semibold text-white truncate max-w-[260px]">
              {alertPayload.sourceName}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Target Link / File:</span>
            <span className="font-mono text-amber-200 truncate max-w-[260px]">
              {alertPayload.targetUrlOrFile}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Verification Status:</span>
            <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/45 text-[10px] font-bold text-rose-200">
              UNVERIFIED / UNKNOWN SOURCE
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-slate-200 leading-relaxed space-y-1.5">
          <div className="font-semibold text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Why was this action blocked?</span>
          </div>
          <p className="text-[11px] text-slate-300">{alertPayload.reason}</p>
          <p className="text-[11px] text-slate-400">
            Dark Create automatically blocks direct download or execution of unverified packages and unknown external links unless explicitly allowed in your <strong>Settings → Permissions Folder</strong>.
          </p>
        </div>

        <div className="pt-2 border-t border-[#222B40] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              triggerUnverifiedSourceAlert(null);
              setSettingsOpen(true, 'permissions');
            }}
            className="px-3 py-2 rounded-xl bg-[#192133] hover:bg-[#222D45] border border-[#2E3B59] text-slate-200 font-semibold flex items-center gap-1.5"
          >
            <FolderLock className="w-3.5 h-3.5 text-cyan-400" />
            <span>Open Permissions Folder</span>
          </button>

          <div className="flex items-center gap-2">
            {alertPayload.canProceedIfAuthorized && alertPayload.onAuthorizeOnce && (
              <button
                type="button"
                onClick={() => {
                  const fn = alertPayload.onAuthorizeOnce;
                  triggerUnverifiedSourceAlert(null);
                  if (fn) fn();
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/50 text-amber-200 font-semibold"
              >
                Allow Once (Policy Enabled)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerUnverifiedSourceAlert(null);
                showToast('Blocked unverified source safely.');
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
            >
              Block &amp; Stay Safe
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

/**
 * 3. Permissions Folder & Persistent App Data Backup / Restore Panel (Survives App Delete / Reset)
 */
export const PermissionsFolderAndBackupPanel: React.FC = React.memo(() => {
  const projects = usePlatformStore((s) => s.projects);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const darkCreateColors = usePlatformStore((s) => s.darkCreateColors);
  const showToast = useRuntimeStore((s) => s.showToast);
  const setMicEnabled = useRuntimeStore((s) => s.setMicEnabled);

  const [permissions, setPermissions] = useState<AppPermissionItemConfig[]>(() =>
    loadPermissionsFolderConfig()
  );
  const [backupMeta, setBackupMeta] = useState(() => getLastBackupSummaryMeta());
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const restoreFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return subscribeTrustPermissionsDownloads(() => {
      setPermissions(loadPermissionsFolderConfig());
      setBackupMeta(getLastBackupSummaryMeta());
    });
  }, []);

  const handleTogglePermission = (item: AppPermissionItemConfig) => {
    const next = !item.enabled;
    const updated = togglePermissionInFolder(item.key, next);
    setPermissions(updated);
    if (item.key === 'microphone') {
      setMicEnabled(next);
    }
    showToast(`${item.title}: ${next ? 'Allowed (ON)' : 'Restricted (OFF)'}`);
  };

  const handleRequestMic = async () => {
    setBusyMsg('Checking Microphone permission...');
    const res = await requestRealMicrophonePermission();
    setPermissions(loadPermissionsFolderConfig());
    setMicEnabled(res.granted);
    setBusyMsg(null);
    showToast(res.message);
  };

  const handleExportPersistentBackup = async () => {
    setBusyMsg('Exporting persistent backup file...');
    const res = await exportPersistentUserBackupFile({
      projects,
      creatorProfile,
      darkCreateColors,
    });
    setBackupMeta(getLastBackupSummaryMeta());
    setBusyMsg(null);
    showToast(res.message);
  };

  const applyRestoredProjectsToStore = (restoredProjects: typeof projects) => {
    try {
      const currentProjects = usePlatformStore.getState().projects;
      const mergedMap = new Map<string, (typeof projects)[number]>();
      for (const p of currentProjects) mergedMap.set(p.id, p);
      for (const rp of restoredProjects) {
        if (rp && rp.id && rp.projectData) {
          mergedMap.set(rp.id, rp);
        }
      }
      const mergedList = Array.from(mergedMap.values());
      usePlatformStore.setState({ projects: mergedList });
      localStorage.setItem(
        'dark_create_platform_v1',
        JSON.stringify({
          ...JSON.parse(localStorage.getItem('dark_create_platform_v1') || '{}'),
          projects: mergedList,
        })
      );
    } catch {
      // Safe fallback
    }
  };

  const handleRestoreFromFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await parseAndValidateBackupJson(text);
      if (res.ok && res.projects.length > 0) {
        applyRestoredProjectsToStore(res.projects);
      }
      showToast(res.message);
    } catch {
      showToast('Could not read the selected backup file.');
    }
    e.target.value = '';
  };

  const handleRestoreFromIndexedDbVault = async () => {
    setBusyMsg('Checking Device Recovery Vault...');
    const raw = await loadBackupFromIndexedDbVault();
    setBusyMsg(null);
    if (!raw) {
      showToast('No snapshot found in Device Recovery Vault yet. Click "Save Backup File" first.');
      return;
    }
    const res = await parseAndValidateBackupJson(raw);
    if (res.ok && res.projects.length > 0) {
      applyRestoredProjectsToStore(res.projects);
    }
    showToast(res.message);
  };

  return (
    <div className="space-y-5 text-xs">
      <div>
        <h4 className="text-sm font-semibold text-white flex items-center gap-2">
          <FolderLock className="w-4 h-4 text-cyan-400" />
          <span>Permissions Folder &amp; Persistent Backup Storage</span>
        </h4>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Manage Microphone (Mic), File / Storage Access, Device Permissions, Unknown Source Security, and user-accessible backup files that survive app uninstall or reset.
        </p>
      </div>

      {/* Persistent User-Accessible Backup Folder / File Export & Restore Card */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-[#101829] via-[#0E1422] to-[#131A2B] border border-cyan-500/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
              <FolderArchive className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <div className="font-bold text-white text-xs flex items-center gap-2">
                <span>Persistent User Backup Folder (Survives App Delete / Reset)</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[10px] text-emerald-300">
                  File Storage Ready
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                When an app is uninstalled on Android/Desktop, private app storage is cleared. Save your projects to a user-accessible backup file (<code>.darkcreate-backup.json</code>) in your device folder to restore anytime!
              </div>
            </div>
          </div>
        </div>

        {backupMeta && (
          <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2940] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Last Saved Backup: <strong>{backupMeta.fileName}</strong></span>
            </span>
            <span className="text-slate-400 font-mono tabular-nums">
              {backupMeta.projectCount} projects · {new Date(backupMeta.lastExportedAt).toLocaleString()}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleExportPersistentBackup}
            className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 shadow"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save / Export Data to Device Backup File ({projects.length} Projects)</span>
          </button>

          <label className="px-3.5 py-2 rounded-xl bg-[#182135] hover:bg-[#222E4A] border border-[#2F3E61] text-slate-100 font-semibold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            <span>Restore from Saved Backup File</span>
            <input
              ref={restoreFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFromFileInput}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleRestoreFromIndexedDbVault}
            className="px-3 py-2 rounded-xl bg-[#151C2C] hover:bg-[#1D263B] border border-[#28334E] text-slate-300 font-medium flex items-center gap-1.5"
          >
            <HardDrive className="w-3.5 h-3.5 text-amber-400" />
            <span>Restore from Device Recovery Vault</span>
          </button>
        </div>

        {busyMsg && <div className="text-[11px] text-cyan-300">{busyMsg}</div>}
      </div>

      {/* Permissions Folder List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
            App &amp; Device Permissions ({permissions.filter((p) => p.enabled).length}/{permissions.length} Active)
          </span>
          <button
            type="button"
            onClick={handleRequestMic}
            className="px-3 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-[11px] font-semibold text-blue-200 flex items-center gap-1.5"
          >
            <Mic className="w-3 h-3 text-blue-400" />
            <span>Test / Verify Microphone Access</span>
          </button>
        </div>

        <div className="divide-y divide-[#1D2538] rounded-xl bg-[#0D111A] border border-[#222B3F] overflow-hidden">
          {permissions.map((perm) => {
            const isUnknownSourcePerm = perm.key === 'allowUnknownUnverifiedSources';
            return (
              <div
                key={perm.key}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">{perm.title}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#171E2E] border border-[#27324B] text-[10px] font-mono text-cyan-300">
                      {perm.androidCode}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                        perm.enabled
                          ? isUnknownSourcePerm
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {perm.enabled ? 'Allowed' : 'Blocked / Off'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{perm.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePermission(perm)}
                    className={`px-3.5 py-1.5 rounded-lg font-bold text-xs transition-colors ${
                      perm.enabled
                        ? isUnknownSourcePerm
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-[#192030] hover:bg-[#232D42] border border-[#2C3752] text-slate-300'
                    }`}
                  >
                    {perm.enabled ? 'Enabled (ON)' : 'Disabled (OFF)'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

/**
 * 4. Downloads Section Panel & Modal (Downloaded Apps & Packages History)
 */
export const DownloadsHistorySectionPanel: React.FC<{
  onAfterLaunchApp?: () => void;
}> = React.memo(({ onAfterLaunchApp }) => {
  const storeCatalog = usePlatformStore((s) => s.storeCatalog);
  const projects = usePlatformStore((s) => s.projects);
  const setActiveProjectId = usePlatformStore((s) => s.setActiveProjectId);
  const importProject = useSceneStore((s) => s.importProject);

  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const setStoreDetailGameId = useRuntimeStore((s) => s.setStoreDetailGameId);
  const showToast = useRuntimeStore((s) => s.showToast);

  const [downloads, setDownloads] = useState<DownloadedPackageRecord[]>(() =>
    loadDownloadedPackagesHistory()
  );

  useEffect(() => {
    return subscribeTrustPermissionsDownloads(() => {
      setDownloads(loadDownloadedPackagesHistory());
    });
  }, []);

  const handleInstallOrOpenInRuntime = (item: DownloadedPackageRecord) => {
    const verification = evaluateSourceVerification({
      explicitUnverified: !item.isVerifiedSource,
      packageId: item.isVerifiedSource ? 'com.darkcreate.verified' : undefined,
    });

    guardActionWithSourceVerification({
      sourceName: item.appName,
      sourceType: 'package_download',
      targetUrlOrFile: item.fileName,
      verification,
      onProceed: () => {
        markDownloadedPackageInstalled(item.id);
        const foundStoreGame = item.storeGameId
          ? storeCatalog.find((g) => g.id === item.storeGameId)
          : storeCatalog.find(
              (g) =>
                g.appName.toLowerCase() === item.appName.toLowerCase() ||
                g.gameName.toLowerCase() === item.gameName.toLowerCase()
            );
        const foundProject = item.projectId
          ? projects.find((p) => p.id === item.projectId)
          : projects.find((p) => p.appName.toLowerCase() === item.appName.toLowerCase());

        const targetProjectData = foundStoreGame?.projectData || foundProject?.projectData;
        if (targetProjectData) {
          if (onAfterLaunchApp) onAfterLaunchApp();
          runtimeManager.stopPlayMode();
          resetTransientWorkspace();
          setActiveProjectId(foundProject?.id || null);
          importProject(structuredClone(targetProjectData));
          setActiveScreen('studio');
          setTimeout(() => {
            runtimeManager.startPlayMode();
          }, 220);
          showToast(`Installed & opened "${item.appName}" in Dark Create Runtime.`);
        } else if (foundStoreGame) {
          if (onAfterLaunchApp) onAfterLaunchApp();
          setStoreDetailGameId(foundStoreGame.id);
        } else {
          showToast(`Verified package "${item.fileName}" is ready on your device.`);
        }
      },
    });
  };

  const handleRedownload = (item: DownloadedPackageRecord) => {
    const foundStoreGame = item.storeGameId
      ? storeCatalog.find((g) => g.id === item.storeGameId)
      : storeCatalog[0];
    if (foundStoreGame) {
      const fName = downloadPlayableStoreApk(foundStoreGame);
      showToast(`Re-downloaded "${fName}".`);
    } else {
      showToast(`Package "${item.fileName}" re-verified.`);
    }
  };

  const handleTestUnverifiedPackageAlert = () => {
    const unverifiedStatus = evaluateSourceVerification({
      explicitUnverified: true,
    });
    guardActionWithSourceVerification({
      sourceName: 'Unknown_ThirdParty_Mod_Menu_v9.apk',
      sourceType: 'package_download',
      targetUrlOrFile: 'https://unknown-mirror.example.org/mod_unverified.apk',
      verification: unverifiedStatus,
      onProceed: () => {
        showToast('Unverified source allowed once by user policy.');
      },
    });
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Downloads — Downloaded Apps &amp; Packages ({downloads.length})</span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            All apps and packages downloaded through Dark Create with Verified Source badges, size, version, and quick Install / Open actions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTestUnverifiedPackageAlert}
            className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 font-semibold flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>Test Unverified Source Alert</span>
          </button>

          {downloads.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearDownloadedPackagesHistory();
                showToast('Cleared downloads history.');
              }}
              className="px-3 py-1.5 rounded-xl bg-[#181F2F] hover:bg-rose-600/20 border border-[#28324B] text-slate-300 hover:text-rose-200 font-medium flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear List</span>
            </button>
          )}
        </div>
      </div>

      {downloads.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#0E121B] border border-[#222B3F] text-center space-y-3">
          <Package className="w-8 h-8 text-slate-500 mx-auto" />
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">No Downloaded Apps Yet</div>
            <p className="text-[11px] text-slate-400 max-w-md mx-auto">
              Download any playable APK from the Dark Create Store or Install Hub and it will appear here with its Verified Source certificate and quick Install / Open button.
            </p>
          </div>
          {storeCatalog.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const firstGame = storeCatalog[0];
                const fileName = downloadPlayableStoreApk(firstGame);
                showToast(`Downloaded "${fileName}" to Downloads section!`);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Sample Certified App ({storeCatalog[0].appName})</span>
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-[#1E263A] rounded-2xl bg-[#0D111A] border border-[#222C42] overflow-hidden">
          {downloads.map((item) => {
            const verification = evaluateSourceVerification({
              explicitUnverified: !item.isVerifiedSource,
              packageId: item.isVerifiedSource ? 'com.darkcreate.store' : undefined,
            });
            if (item.certificateNumber) {
              verification.certificateNumber = item.certificateNumber;
            }

            return (
              <div
                key={item.id}
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#111725] transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <img
                    src={item.logoUrl}
                    alt={item.appName}
                    className="w-12 h-12 rounded-xl object-cover bg-[#080A10] border border-[#29344E] shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white truncate">{item.appName}</span>
                      <VerifiedSourceBadge verification={verification} compact />
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          item.status === 'installed_in_runtime'
                            ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                        }`}
                      >
                        {item.status === 'installed_in_runtime'
                          ? 'Installed & Ready'
                          : 'Downloaded · Ready to Install'}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-2 font-mono">
                      <span>File: {item.fileName}</span>
                      <span>•</span>
                      <span>v{item.version}</span>
                      <span>•</span>
                      <span className="text-cyan-300">{item.fileSizeLabel}</span>
                      <span>•</span>
                      <span className="text-slate-400">{item.targetPlatform}</span>
                    </div>

                    <div className="text-[10px] text-slate-400">
                      Creator: {item.author} · Downloaded {new Date(item.downloadedAt).toLocaleString()}
                      {item.certificateNumber ? ` · Cert: ${item.certificateNumber}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleInstallOrOpenInRuntime(item)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Install / Open</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRedownload(item)}
                    className="px-2.5 py-2 rounded-xl bg-[#171E2E] hover:bg-[#212B42] border border-[#2A3652] text-slate-200 font-semibold flex items-center gap-1"
                    title="Re-Download Package"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Re-Download</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      removeDownloadedPackageFromHistory(item.id);
                      showToast(`Removed "${item.appName}" from Downloads list.`);
                    }}
                    className="p-2 rounded-xl bg-[#171E2E] hover:bg-rose-600/25 border border-[#2A3652] text-slate-400 hover:text-rose-200"
                    title="Remove from Downloads history"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

/**
 * 5. Settings -> Ads Block Folder (Premium Gated & 2-Year Enablement Rule)
 */
export const SettingsAdsBlockFolderPanel: React.FC = React.memo(() => {
  const premiumConfig = usePlatformStore((s) => s.premiumConfig);
  const userPaidSubscriptions = usePlatformStore((s) => s.userPaidSubscriptions);
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const platformAds = usePlatformStore((s) => s.platformAds);
  const storeBannerAds = usePlatformStore((s) => s.storeBannerAds);

  const setPremiumModalOpen = useRuntimeStore((s) => s.setPremiumModalOpen);
  const setSettingsOpen = useRuntimeStore((s) => s.setSettingsOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const [adsBlockCfg, setAdsBlockCfg] = useState(() => loadUserAdsBlockConfig());
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return subscribeTrustPermissionsDownloads(() => {
      setAdsBlockCfg(loadUserAdsBlockConfig());
    });
  }, []);

  const currentUserSubscription = useMemo(() => {
    const email = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
    const appId = creatorProfile.userAppId || '';
    if (email && userPaidSubscriptions[email]) return userPaidSubscriptions[email];
    if (appId && userPaidSubscriptions[appId]) return userPaidSubscriptions[appId];
    return Object.values(userPaidSubscriptions)[0] || null;
  }, [authSession.email, creatorProfile.email, creatorProfile.userAppId, userPaidSubscriptions]);

  const gateStatus = useMemo(
    () =>
      evaluateAdsBlockFolderGate({
        premiumConfig,
        userSubscription: currentUserSubscription,
        nowMs,
      }),
    [premiumConfig, currentUserSubscription, nowMs]
  );

  const handleGuardedToggle = (updater: () => void) => {
    if (!gateStatus.isUnlocked) {
      showToast(
        'Ads Block is locked during the initial 2-Year schedule unless unlocked with Active Paid Premium.'
      );
      return;
    }
    updater();
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldOff className="w-4 h-4 text-[#F5C542]" />
            <span>Ads Block Folder (Premium Gated &amp; 2-Year Schedule Rule)</span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Control and block ad sources across Home Lobby, Store Spotlight, and In-Game ad widgets.
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${
            gateStatus.isUnlocked
              ? 'bg-emerald-500/20 border border-emerald-500/45 text-emerald-300'
              : 'bg-amber-500/20 border border-amber-500/45 text-amber-200'
          }`}
        >
          {gateStatus.isUnlocked ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {gateStatus.unlockedViaPaidPremium
                  ? 'Unlocked via Active Paid Premium'
                  : 'Unlocked (2-Year Schedule Completed)'}
              </span>
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Locked · Paid Premium or 2-Year Rule Required</span>
            </>
          )}
        </span>
      </div>

      {/* Premium & 2-Year Schedule Gate Status Card */}
      <div
        className={`p-4 rounded-2xl border space-y-3 ${
          gateStatus.isUnlocked
            ? 'bg-[#0F1722] border-emerald-500/40'
            : 'bg-gradient-to-br from-[#1B1622] via-[#141726] to-[#191420] border-[#D4AF37]/55'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-xl">
            <div className="text-xs font-bold text-[#F5C542] flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-[#F5C542]" />
              <span>2-Year Enablement Schedule &amp; Paid Premium Gate</span>
            </div>
            <p className="text-[11px] text-slate-200 leading-relaxed">
              {gateStatus.lockReasonMessage}
            </p>
          </div>

          {!gateStatus.isUnlocked && (
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setPremiumModalOpen(true, 'Settings -> Ads Block Folder');
              }}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-bold text-xs flex items-center gap-1.5 shrink-0 shadow"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Unlock Now with Paid Premium</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="p-2.5 rounded-xl bg-[#0A0D14] border border-[#222B3F]">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3 text-cyan-400" />
              <span>2-Year Window Countdown</span>
            </div>
            <div className="text-xs font-mono font-bold text-cyan-300 mt-1 tabular-nums">
              {gateStatus.twoYearScheduleCountdownLabel}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#0A0D14] border border-[#222B3F]">
            <div className="text-[10px] text-slate-400">Scheduled Free Unlock Date</div>
            <div className="text-xs font-semibold text-white mt-1">
              {gateStatus.twoYearUnlockDateLabel} (After 2 Years)
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#0A0D14] border border-[#222B3F]">
            <div className="text-[10px] text-slate-400">Paid Premium Early Unlock</div>
            <div
              className={`text-xs font-bold mt-1 ${
                gateStatus.unlockedViaPaidPremium ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {gateStatus.unlockedViaPaidPremium
                ? 'ACTIVE (Unlocked)'
                : 'Inactive (Purchase 1M–5M Plan)'}
            </div>
          </div>
        </div>
      </div>

      {/* Ad-Blocking Source Toggles (Locked when gateStatus.isUnlocked === false) */}
      <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3F] space-y-3">
        <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center justify-between">
          <span>Ad Sources &amp; Placement Controls</span>
          {!gateStatus.isUnlocked && (
            <span className="text-[10px] text-amber-300 flex items-center gap-1">
              <Lock className="w-3 h-3" />
              <span>Controls Locked</span>
            </span>
          )}
        </div>

        <div className="divide-y divide-[#1D2537]">
          {(
            [
              {
                key: 'blockAllAds' as const,
                title: 'Block All Ads Across Dark Create (Master Ad Blocker)',
                desc: 'Blocks all Home Sponsored Ads, Partner Ads, Store Video/Photo Ads, and In-Game Ads.',
              },
              {
                key: 'blockHomeSponsoredAds' as const,
                title: 'Block Home Lobby Sponsored Hero Ads',
                desc: 'Hides the top rotating Sponsored & Featured Ads banner on the Home Lobby.',
              },
              {
                key: 'blockHomePartnerAds' as const,
                title: 'Block Home Partner Strip Ads',
                desc: 'Hides the secondary partner ad placement below Starter Templates.',
              },
              {
                key: 'blockStoreSpotlightAds' as const,
                title: 'Block Store Spotlight Rotating Video & Photo Ads',
                desc: 'Hides the auto-rotating Store Ads carousel at the top of the Dark Create Store.',
              },
              {
                key: 'blockInGameRewardedAndBannerAds' as const,
                title: 'Block In-App & 2D/3D Game Ad Widgets',
                desc: 'Prevents interstitial, banner, and rewarded ad widgets from triggering inside games.',
              },
            ] as const
          ).map((row) => {
            const checked = Boolean(adsBlockCfg[row.key]);
            return (
              <div
                key={row.key}
                className={`py-3 flex items-center justify-between gap-3 ${
                  !gateStatus.isUnlocked ? 'opacity-65' : ''
                }`}
              >
                <div>
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <span>{row.title}</span>
                    {!gateStatus.isUnlocked && <Lock className="w-3 h-3 text-amber-400" />}
                  </div>
                  <div className="text-[11px] text-slate-400">{row.desc}</div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleGuardedToggle(() => {
                      const next = saveUserAdsBlockConfig({ [row.key]: !checked });
                      setAdsBlockCfg(next);
                      showToast(`${row.title}: ${!checked ? 'Blocked (ON)' : 'Allowed (OFF)'}`);
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 shrink-0 ${
                    !gateStatus.isUnlocked
                      ? 'bg-[#171D2B] border border-amber-500/35 text-amber-200 cursor-not-allowed'
                      : checked
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#182032] hover:bg-[#222C44] border border-[#2C3752] text-slate-200'
                  }`}
                >
                  {!gateStatus.isUnlocked ? (
                    <>
                      <Lock className="w-3 h-3" />
                      <span>Locked</span>
                    </>
                  ) : checked ? (
                    <>
                      <Ban className="w-3 h-3" />
                      <span>Blocked</span>
                    </>
                  ) : (
                    <span>Allowed</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Individual Active Ad Campaigns & Store Ads List */}
      <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3F] space-y-3">
        <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
          Individual Ad Sources ({platformAds.length + storeBannerAds.length} Active Sources)
        </div>

        <div className="divide-y divide-[#1D2537] max-h-60 overflow-y-auto">
          {storeBannerAds.map((sAd) => {
            const isBlocked =
              adsBlockCfg.blockAllAds ||
              adsBlockCfg.blockStoreSpotlightAds ||
              adsBlockCfg.blockedSpecificAdIds.includes(sAd.id);
            return (
              <div key={sAd.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate flex items-center gap-1.5">
                    <span>[Store Ad] {sAd.title}</span>
                    <span className="text-[10px] text-cyan-300">({sAd.mediaType.toUpperCase()})</span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    Attached App: {sAd.attachedAppName} · by {sAd.attachedAppAuthor}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleGuardedToggle(() => {
                      const exists = adsBlockCfg.blockedSpecificAdIds.includes(sAd.id);
                      const nextList = exists
                        ? adsBlockCfg.blockedSpecificAdIds.filter((id) => id !== sAd.id)
                        : [...adsBlockCfg.blockedSpecificAdIds, sAd.id];
                      const next = saveUserAdsBlockConfig({ blockedSpecificAdIds: nextList });
                      setAdsBlockCfg(next);
                      showToast(
                        `${exists ? 'Unblocked' : 'Blocked'} Store Ad "${sAd.title}".`
                      );
                    })
                  }
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold shrink-0 flex items-center gap-1 ${
                    !gateStatus.isUnlocked
                      ? 'bg-[#171D2B] border border-amber-500/35 text-amber-200 cursor-not-allowed'
                      : isBlocked
                        ? 'bg-rose-600/25 border border-rose-500/50 text-rose-200'
                        : 'bg-[#171E2E] border border-[#28334E] text-slate-200'
                  }`}
                >
                  {!gateStatus.isUnlocked && <Lock className="w-3 h-3" />}
                  <span>{isBlocked ? 'Blocked' : 'Block Ad'}</span>
                </button>
              </div>
            );
          })}

          {platformAds.map((pAd) => {
            const isBlocked =
              adsBlockCfg.blockAllAds ||
              adsBlockCfg.blockHomeSponsoredAds ||
              adsBlockCfg.blockedSpecificAdIds.includes(pAd.id);
            return (
              <div key={pAd.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    [Lobby Ad] {pAd.name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    ID: {pAd.adId20} · Format: {pAd.format}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleGuardedToggle(() => {
                      const exists = adsBlockCfg.blockedSpecificAdIds.includes(pAd.id);
                      const nextList = exists
                        ? adsBlockCfg.blockedSpecificAdIds.filter((id) => id !== pAd.id)
                        : [...adsBlockCfg.blockedSpecificAdIds, pAd.id];
                      const next = saveUserAdsBlockConfig({ blockedSpecificAdIds: nextList });
                      setAdsBlockCfg(next);
                      showToast(`${exists ? 'Unblocked' : 'Blocked'} Ad "${pAd.name}".`);
                    })
                  }
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold shrink-0 flex items-center gap-1 ${
                    !gateStatus.isUnlocked
                      ? 'bg-[#171D2B] border border-amber-500/35 text-amber-200 cursor-not-allowed'
                      : isBlocked
                        ? 'bg-rose-600/25 border border-rose-500/50 text-rose-200'
                        : 'bg-[#171E2E] border border-[#28334E] text-slate-200'
                  }`}
                >
                  {!gateStatus.isUnlocked && <Lock className="w-3 h-3" />}
                  <span>{isBlocked ? 'Blocked' : 'Block Ad'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
