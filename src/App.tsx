import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, ShieldAlert, X } from 'lucide-react';
import { AssetStoreModal } from './components/AssetStore/AssetStoreModal';
import { BottomDrawer } from './components/BottomDrawer/BottomDrawer';
import { DarkCreateLogo } from './components/Brand/DarkCreateLogo';
import { RightInspector } from './components/Inspector/RightInspector';
import { HomeLobby } from './components/Lobby/HomeLobby';
import { AdBuilderModal } from './components/Modals/AdBuilderModal';
import { AddAnimationModal } from './components/Modals/AddAnimationModal';
import { AdminFileModal } from './components/Modals/AdminFileModal';
import { ApkExportModal } from './components/Modals/ApkExportModal';
import { AppLockScreenModal } from './components/Modals/AppLockScreenModal';
import { AttachTargetModal } from './components/Modals/AttachTargetModal';
import { AudioPickerModal } from './components/Modals/AudioPickerModal';
import { BackgroundEraserModal } from './components/Modals/BackgroundEraserModal';
import { Connect2DModal } from './components/Modals/Connect2DModal';
import { ControlCustomizeModal } from './components/Modals/ControlCustomizeModal';
import { CreateEditProjectModal } from './components/Modals/CreateEditProjectModal';
import { ExitStudioModal } from './components/Modals/ExitStudioModal';
import { FireScriptGuidelineModal } from './components/Modals/FireScriptGuidelineModal';
import { GeminiAssistantModal } from './components/Modals/GeminiAssistantModal';
import { InstallSoftwareModal } from './components/Modals/InstallSoftwareModal';
import { LegalModal } from './components/Modals/LegalModal';
import { LiveStreamModal } from './components/Modals/LiveStreamModal';
import { LiveTranslatorModal } from './components/Modals/LiveTranslatorModal';
import { LoginSceneModal } from './components/Modals/LoginSceneModal';
import { MyProjectsModal } from './components/Modals/MyProjectsModal';
import { NotificationsModal } from './components/Modals/NotificationsModal';
import { PlatformAdsModal } from './components/Modals/PlatformAdsModal';
import { PremiumPurchaseModal } from './components/Modals/PremiumPurchaseModal';
import { ProfileModal } from './components/Modals/ProfileModal';
import { QuizBuilderModal } from './components/Modals/QuizBuilderModal';
import { ReferralModal } from './components/Modals/ReferralModal';
import { ReportModal } from './components/Modals/ReportModal';
import { SecurityGuardModal } from './components/Modals/SecurityGuardModal';
import { SettingsModal } from './components/Modals/SettingsModal';
import { ShareProjectModal } from './components/Modals/ShareProjectModal';
import { StoreGameDetailModal } from './components/Modals/StoreGameDetailModal';
import { UnverifiedSourceAlertModal } from './components/Modals/PlatformTrustPermissionsDownloadsAndAdsBlockPanels';
import { ChainCurtainCreatorModal } from './components/Modals/ChainCurtainCreatorModal';
import { MySigningKeysModal } from './components/Modals/MySigningKeysModal';
import { MyUploadAndApkAnalyticsRecapModal } from './components/Modals/MyUploadAndApkAnalyticsRecapModal';
import { ScriptLanguagePickerModal } from './components/Modals/ScriptLanguagePickerModal';
import { SceneHierarchy } from './components/SceneHierarchy/SceneHierarchy';
import { SceneTabs } from './components/SceneTabs/SceneTabs';
import { TopToolbar } from './components/Toolbar/TopToolbar';
import { MainViewport } from './components/Viewport/MainViewport';
import { runtimeManager } from './engine/RuntimeManager';
import { audioService } from './services/AudioService';
import { morningSyncScheduler } from './services/MorningSyncAndSmoothNavService';
import { securityGuardService } from './services/SecurityGuardService';
import { thermalMonitorService } from './services/ThermalMonitorService';
import { usePlatformStore } from './store/platformStore';
import { useRuntimeStore } from './store/runtimeStore';
import { useSceneStore } from './store/sceneStore';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class StudioErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || 'Unexpected runtime issue' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen bg-[#0B0D12] text-slate-100 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-base font-semibold text-white">Dark Create Crash Shield</h2>
            <p className="text-xs text-slate-400">{this.state.errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              runtimeManager.stopPlayMode();
              useRuntimeStore.getState().resetTransientWorkspace();
              this.setState({ hasError: false, errorMessage: '' });
            }}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Recover Workspace</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const DisplayNameAutoCycler: React.FC = React.memo(() => {
  const creatorName = usePlatformStore((s) => s.creatorProfile.name);
  const autoRotateDisplayName = usePlatformStore(
    (s) => s.deviceControlConfig.autoRotateDisplayName
  );
  const setDisplayNamePreview = useRuntimeStore((s) => s.setDisplayNamePreview);

  useEffect(() => {
    if (!autoRotateDisplayName) {
      setDisplayNamePreview(null);
      return;
    }
    const baseName = (creatorName || 'Creator').split(' · ')[0].trim() || 'Creator';
    const variants = [
      `${baseName} ✦ Studio`,
      `${baseName} ◆ Architect`,
      `${baseName} ◈ 3D Pro`,
      `${baseName} ★ Creator`,
    ];
    let idx = 0;
    setDisplayNamePreview(variants[0]);
    const id = window.setInterval(() => {
      if (useRuntimeStore.getState().isPlaying) return;
      idx = (idx + 1) % variants.length;
      setDisplayNamePreview(variants[idx]);
    }, 8000);
    return () => {
      clearInterval(id);
      setDisplayNamePreview(null);
    };
  }, [autoRotateDisplayName, creatorName, setDisplayNamePreview]);

  return null;
});

const GlobalToastBanner: React.FC = React.memo(() => {
  const toastMessage = useRuntimeStore((s) => s.toastMessage);
  const showToast = useRuntimeStore((s) => s.showToast);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => showToast(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage, showToast]);

  if (!toastMessage) return null;
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[85] px-4 py-2 rounded-xl bg-[#151B2B] border border-[#D4AF37]/40 shadow-2xl text-xs font-medium text-white flex items-center gap-2">
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      <span>{toastMessage}</span>
    </div>
  );
});

const LaunchSplashAndAuthGate: React.FC = React.memo(() => {
  const [showSplash, setShowSplash] = useState(true);
  const appNameColor = usePlatformStore((s) => s.darkCreateColors.appNameColor);

  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 550);
    return () => clearTimeout(t);
  }, []);

  if (!showSplash) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-[#0B0D12] flex flex-col items-center justify-center gap-3 pointer-events-none">
      <DarkCreateLogo size={54} accentColor={appNameColor} />
      <div className="text-center">
        <div
          className="font-display font-bold text-xl tracking-tight"
          style={{ color: appNameColor }}
        >
          Dark Create
        </div>
        <div className="text-xs text-slate-400 mt-0.5">
          2D + 3D Game Studio &amp; FireScript Engine
        </div>
      </div>
    </div>
  );
});

const BackgroundSystemsRunner: React.FC = React.memo(() => {
  const audioEnabled = useSceneStore((s) => s.project.settings.audioEnabled);
  const masterVolume = useSceneStore((s) => s.project.settings.masterVolume);
  const appLockEnabled = usePlatformStore((s) => s.lockConfig.appLockEnabled);
  const setAppLocked = useRuntimeStore((s) => s.setAppLocked);

  useEffect(() => {
    thermalMonitorService.start();

    morningSyncScheduler.registerApplyCallback((payload) => {
      usePlatformStore.getState().applyMorningAnalyticsSyncData({
        dateKey: payload.dateKey,
        activeBuildJobsCount: payload.dailyAnalyticsSnapshot.activeBuildJobsCount,
        totalServerChunksSaved: payload.dailyAnalyticsSnapshot.totalServerChunksSaved,
        refreshedAt: payload.dailyAnalyticsSnapshot.refreshedAt,
      });
    });
    morningSyncScheduler.startDailyMorningSyncScheduler();

    if (appLockEnabled && !useRuntimeStore.getState().appUnlockedOnce) {
      setAppLocked(true, false);
    }

    void usePlatformStore.getState().activateFirebaseFromConnector().then(() => {
      if (usePlatformStore.getState().authSession.signedIn) {
        usePlatformStore.getState().startFirebaseRealtimeSync();
      }
    });

    try {
      const params = new URLSearchParams(window.location.search);
      const urlInvite = params.get('invite');
      const pathInvite = window.location.pathname;
      const captured = usePlatformStore
        .getState()
        .captureIncomingInviteCode(urlInvite || pathInvite);
      if (captured && !usePlatformStore.getState().authSession.signedIn) {
        useRuntimeStore.getState().setLoginSceneOpen(true);
      }

      const sessionInitKey = 'dark_create_telemetry_session_source_v1';
      if (!sessionStorage.getItem(sessionInitKey)) {
        sessionStorage.setItem(sessionInitKey, '1');
        const utmSource = (params.get('utm_source') || params.get('source') || '').toLowerCase();
        const ref = (document.referrer || '').toLowerCase();
        const isUninstallSignal = params.get('uninstall') === '1';

        if (isUninstallSignal) {
          usePlatformStore.getState().recordAppUninstallSignal();
        } else if (captured) {
          usePlatformStore.getState().recordAcquisitionDownload('invite', captured);
        } else if (utmSource.includes('play') || ref.includes('play.google.com')) {
          usePlatformStore.getState().recordAcquisitionDownload('play_store', 'Google Play');
        } else if (utmSource.includes('google') || ref.includes('google.')) {
          usePlatformStore.getState().recordAcquisitionDownload('google_browser', 'Google');
        } else {
          usePlatformStore.getState().recordAcquisitionDownload('unknown_download', 'Web');
        }
      }
      usePlatformStore.getState().recordPlayerHeartbeat('Dark Create App');
    } catch {
      // Safe fallback for invite/source detection
    }

    usePlatformStore.getState().checkAndAutoLockExpiredPremium();
    const premiumExpiryWatcher = window.setInterval(() => {
      try {
        if (useRuntimeStore.getState().isPlaying) return;
        usePlatformStore.getState().checkAndAutoLockExpiredPremium();
      } catch {
        // Safe non-blocking expiry check
      }
    }, 15_000);

    const heartbeatTimer = window.setInterval(() => {
      try {
        if (document.visibilityState === 'hidden') return;
        const projName = useSceneStore.getState().project?.name || 'Dark Create App';
        usePlatformStore.getState().recordPlayerHeartbeat(projName, undefined, 25);
      } catch {
        // Non-fatal heartbeat guard
      }
    }, 25_000);

    const handleOfflineExit = () => {
      usePlatformStore.getState().markCurrentPlayerOffline();
    };
    window.addEventListener('pagehide', handleOfflineExit);
    window.addEventListener('beforeunload', handleOfflineExit);

    const handleCrossTabStorage = (e: StorageEvent) => {
      if (e.key === 'dark_create_platform_v1') {
        usePlatformStore.getState().syncTelemetryFromStorageSnapshot();
      }
    };
    window.addEventListener('storage', handleCrossTabStorage);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('dark_create_realtime_v1');
        bc.onmessage = () => {
          usePlatformStore.getState().syncTelemetryFromStorageSnapshot();
        };
      }
    } catch {
      // Safe fallback when BroadcastChannel unavailable
    }

    const runCheck = () => {
      const rt = useRuntimeStore.getState();
      if (!rt.guardEnabled) return;
      const proj = useSceneStore.getState().project;
      const res = securityGuardService.scanProjectIntegrity(proj);
      rt.setScanSummary(res.summary, res.quarantined);
    };
    runCheck();
    const guardTimer = window.setInterval(runCheck, 12000);

    const handleAdEmbedMessage = (event: MessageEvent) => {
      try {
        const payload = event.data as Record<string, unknown> | null;
        if (!payload || payload.type !== 'DARK_CREATE_AD_EVENT') return;
        const eventType = payload.eventType;
        if (
          eventType !== 'view' &&
          eventType !== 'impression' &&
          eventType !== 'watch' &&
          eventType !== 'click'
        ) {
          return;
        }
        usePlatformStore.getState().recordAdEvent({
          eventType,
          adId20: typeof payload.adId20 === 'string' ? payload.adId20.slice(0, 40) : undefined,
          adName: typeof payload.adName === 'string' ? payload.adName.slice(0, 80) : undefined,
          userAppId:
            typeof payload.userAppId === 'string' ? payload.userAppId.slice(0, 40) : undefined,
          projectId:
            typeof payload.projectId === 'string' ? payload.projectId.slice(0, 60) : undefined,
          source: 'ads_code_embed',
          watchDurationSec:
            typeof payload.watchDurationSec === 'number' ? payload.watchDurationSec : undefined,
          isAdsCode: true,
        });
      } catch {
        // Ignore malformed external postMessage payloads
      }
    };
    window.addEventListener('message', handleAdEmbedMessage);

    return () => {
      clearInterval(premiumExpiryWatcher);
      clearInterval(heartbeatTimer);
      clearInterval(guardTimer);
      window.removeEventListener('pagehide', handleOfflineExit);
      window.removeEventListener('beforeunload', handleOfflineExit);
      window.removeEventListener('storage', handleCrossTabStorage);
      window.removeEventListener('message', handleAdEmbedMessage);
      if (bc) {
        try {
          bc.close();
        } catch {
          // Safe cleanup
        }
      }
      morningSyncScheduler.stopDailyMorningSyncScheduler();
      thermalMonitorService.stop();
    };
  }, [appLockEnabled, setAppLocked]);

  useEffect(() => {
    audioService.setEnabled(audioEnabled);
    audioService.setMasterVolume(masterVolume ?? 0.85);
  }, [audioEnabled, masterVolume]);

  useEffect(() => {
    const playId = new URLSearchParams(window.location.search).get('play');
    if (!playId) return;
    const { storeCatalog, projects } = usePlatformStore.getState();
    const storeGame = storeCatalog.find((g) => g.id === playId);
    const publicProj = projects.find(
      (p) => (p.publishedStoreId === playId || p.id === playId) && p.visibility === 'public' && !p.isBanned
    );
    const linkedBanned =
      storeGame?.sourceProjectId &&
      projects.some((p) => p.id === storeGame.sourceProjectId && p.isBanned);
    if (linkedBanned) return;
    const targetData = storeGame?.projectData ?? publicProj?.projectData;
    const targetTitle = storeGame?.gameName ?? publicProj?.gameName;
    if (!targetData) return;

    const targetOrientation =
      targetData.defaultOrientation ?? storeGame?.orientation ?? publicProj?.orientation ?? 'horizontal';
    useRuntimeStore.getState().resetTransientWorkspace();
    useRuntimeStore
      .getState()
      .setViewportOrientation(targetOrientation === 'vertical' ? 'portrait' : 'landscape');
    useSceneStore.getState().importProject(structuredClone(targetData));
    useRuntimeStore.getState().setActiveScreen('studio');
    useRuntimeStore.getState().showToast(`Launching playable game "${targetTitle}"...`);
    const timer = setTimeout(() => {
      runtimeManager.startPlayMode();
    }, 350);
    return () => clearTimeout(timer);
  }, []);

  return null;
});

const StudioWorkspace: React.FC = React.memo(() => {
  const [mobileLeftOpen, setMobileLeftOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const scriptFocusNonce = useRuntimeStore((s) => s.scriptFocusNonce);

  useEffect(() => {
    if (scriptFocusNonce > 0 && window.innerWidth < 1024) {
      setMobileLeftOpen(false);
      setMobileRightOpen(true);
    }
  }, [scriptFocusNonce]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0D12] text-slate-100 overflow-hidden">
      <TopToolbar
        onToggleLeftDrawer={() => {
          setMobileRightOpen(false);
          setMobileLeftOpen((v) => !v);
        }}
        onToggleRightDrawer={() => {
          setMobileLeftOpen(false);
          setMobileRightOpen((v) => !v);
        }}
      />

      <SceneTabs />

      {/* Main Workspace */}
      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:block w-64 xl:w-72 shrink-0 h-full overflow-hidden">
          <SceneHierarchy />
        </aside>

        {/* Mobile Left Hierarchy Drawer */}
        {mobileLeftOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div className="w-72 max-w-[85vw] h-full bg-[#10131B] shadow-2xl flex flex-col">
              <div className="flex justify-end p-2 border-b border-[#1E2434]">
                <button
                  type="button"
                  onClick={() => setMobileLeftOpen(false)}
                  className="p-1 rounded text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <SceneHierarchy />
              </div>
            </div>
            <div
              onClick={() => setMobileLeftOpen(false)}
              className="flex-1 bg-black/60"
            />
          </div>
        )}

        {/* Center Viewport */}
        <main className="flex-1 min-w-0 h-full relative overflow-hidden">
          <MainViewport />
        </main>

        {/* Desktop Right Sidebar */}
        <aside className="hidden lg:block w-80 xl:w-96 shrink-0 h-full overflow-hidden">
          <RightInspector />
        </aside>

        {/* Mobile Right Inspector Drawer */}
        {mobileRightOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex justify-end">
            <div
              onClick={() => setMobileRightOpen(false)}
              className="flex-1 bg-black/60"
            />
            <div className="w-80 max-w-[90vw] h-full bg-[#10131B] shadow-2xl flex flex-col">
              <div className="flex justify-start p-2 border-b border-[#1E2434]">
                <button
                  type="button"
                  onClick={() => setMobileRightOpen(false)}
                  className="p-1 rounded text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <RightInspector />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Draggable Bottom Drawer */}
      <BottomDrawer />
    </div>
  );
});

export default function App() {
  const activeScreen = useRuntimeStore((s) => s.activeScreen);
  const darkCreateColors = usePlatformStore((s) => s.darkCreateColors);

  const colorStyle = {
    '--dc-profile-color': darkCreateColors.profileColor,
    '--dc-name-color': darkCreateColors.nameColor,
    '--dc-system-color': darkCreateColors.systemColor,
    '--dc-app-name-color': darkCreateColors.appNameColor,
  } as React.CSSProperties;

  return (
    <StudioErrorBoundary>
      <div
        style={colorStyle}
        className="relative h-screen w-screen bg-[#0B0D12] text-slate-100 overflow-hidden"
      >
        <BackgroundSystemsRunner />
        <DisplayNameAutoCycler />

        {activeScreen === 'lobby' ? <HomeLobby /> : <StudioWorkspace />}

        {/* Global Platform & Studio Modals */}
        <AssetStoreModal />
        <AddAnimationModal />
        <AttachTargetModal />
        <AudioPickerModal />
        <Connect2DModal />
        <ControlCustomizeModal />
        <LiveStreamModal />
        <ProfileModal />
        <ShareProjectModal />
        <SettingsModal />
        <LiveTranslatorModal />
        <FireScriptGuidelineModal />
        <CreateEditProjectModal />
        <StoreGameDetailModal />
        <ApkExportModal />
        <QuizBuilderModal />
        <AdBuilderModal />
        <BackgroundEraserModal />
        <InstallSoftwareModal />
        <GeminiAssistantModal />
        <SecurityGuardModal />
        <AppLockScreenModal />
        <AdminFileModal />
        <PremiumPurchaseModal />
        <NotificationsModal />
        <PlatformAdsModal />
        <ReferralModal />
        <ReportModal />
        <MyProjectsModal />
        <LoginSceneModal />
        <ExitStudioModal />
        <LegalModal />
        <UnverifiedSourceAlertModal />
        <ChainCurtainCreatorModal />
        <MySigningKeysModal />
        <MyUploadAndApkAnalyticsRecapModal />
        <ScriptLanguagePickerModal />

        <GlobalToastBanner />
        <LaunchSplashAndAuthGate />
      </div>
    </StudioErrorBoundary>
  );
}

