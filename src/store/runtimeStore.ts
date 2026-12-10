import { create } from 'zustand';
import { navigateSmoothly } from '../services/MorningSyncAndSmoothNavService';
import type { AnimationBoneTarget } from '../types/animation';
import type {
  FireScriptConsoleEntry,
  FireScriptDiagnostic,
  InGamePanelName,
  LiveLoopWatchEntry,
  LiveVariableWatchEntry,
  ScreenDisplayItem,
} from '../types/firescript';
import type {
  AdSetupConfig,
  CameraPresetId,
  EditorViewMode,
  RuntimeLogEntry,
  ViewportOrientation,
} from '../types/scene';
import type { QuarantinedResourceItem, SecurityScanSummary } from '../services/SecurityGuardService';
import type { ScriptLanguageChoice } from '../services/AppQuizCodeAndFsService';

export type Tool3D = 'move' | 'rotate' | 'scale';
export type SelectionMode3D = 'object' | 'face' | 'edge' | 'vertex';
export type AppScreenMode = 'lobby' | 'studio';
export type ThermalStatus = 'cool' | 'warm' | 'hot' | 'critical';
export type SettingsFolderId =
  | 'accessibility'
  | 'timer'
  | 'permissions'
  | 'downloads'
  | 'ads_block'
  | 'payout'
  | 'two_factor'
  | 'api_ai'
  | 'information'
  | 'resources'
  | 'security'
  | 'colors'
  | 'help';

export interface ThermalMetrics {
  fps: number;
  frameMs: number;
  heapMb: number;
  status: ThermalStatus;
  throttled: boolean;
  autoSavedAt?: string;
}

interface RuntimeState {
  activeScreen: AppScreenMode;
  toastMessage: string | null;

  isPlaying: boolean;
  editorView: EditorViewMode;
  activeTool3D: Tool3D;
  selectionMode3D: SelectionMode3D;
  viewportOrientation: ViewportOrientation;
  logs: RuntimeLogEntry[];
  diagnosticsByObject: Record<string, FireScriptDiagnostic[]>;

  // FireScript Editor Console & Live Screen HUD
  fireScriptConsoleOpen: boolean;
  fireScriptConsoleAutoScroll: boolean;
  fireScriptConsoleEntries: FireScriptConsoleEntry[];
  liveVariables: LiveVariableWatchEntry[];
  liveLoops: LiveLoopWatchEntry[];
  runtimeObjectVersion: number;
  liveFps: number;
  liveFrameMs: number;
  screenDisplays: Record<string, ScreenDisplayItem>;
  activeInGamePanel: InGamePanelName;

  // Camera runtime overrides
  activeCameraName: string | null;
  cameraFollowTargetId: string | null;
  cameraDistance: number;
  cameraHeight: number;
  cameraZoom: number;
  cameraPresetTarget: CameraPresetId | null;
  cameraPresetNonce: number;

  // Animation studio state
  animationTargetId: string | null;
  activeAnimationClipId: string | null;
  animationTime: number;
  animationPlaying: boolean;
  selectedBone: AnimationBoneTarget;

  // Modals & Drawers
  isStoreOpen: boolean;
  isSettingsOpen: boolean;
  settingsFolder: SettingsFolderId;
  isTranslateOpen: boolean;
  isGuidelineOpen: boolean;
  isExitConfirmOpen: boolean;
  isLegalOpen: boolean;
  isProfileOpen: boolean;
  isAudioPickerOpen: boolean;
  connectModalObjectId: string | null;
  shareProjectId: string | null;
  buttonCustomizeObjId: string | null;
  liveStreamModalObjId: string | null;
  isCreateProjectOpen: boolean;
  editingProjectId: string | null;
  apkExportProjectId: string | null;
  storeDetailGameId: string | null;
  addAnimModalObjectId: string | null;
  attachModalObjectId: string | null;
  rightTab: 'script' | 'properties' | 'attachments';
  bottomTab: 'scene' | 'timeline' | 'console' | 'errors';

  // Wave A: Quiz, App Builder & Monetization UI
  isQuizBuilderOpen: boolean;
  editingQuizQuestionId: string | null;
  isAdBuilderOpen: boolean;
  isNavDrawerOpen: boolean;
  isMyProjectsOpen: boolean;
  isMyUploadAndApkOpen: boolean;
  myUploadAndApkTab: 'my_upload' | 'apk' | 'graphs' | 'recap';
  isMySigningKeysOpen: boolean;
  isChainCurtainCreatorOpen: boolean;
  isScriptLanguagePickerOpen: boolean;
  selectedScriptLanguage: ScriptLanguageChoice;
  scriptLanguageByObjectId: Record<string, ScriptLanguageChoice>;
  scriptFocusNonce: number;
  activeAdPreview: AdSetupConfig | null;
  quizPlayScore: number;

  // Wave B: Install Hub, BG Eraser, AI Assistant & Thermal Guard
  isInstallHubOpen: boolean;
  bgEraserObjectId: string | null;
  aiAssistantOpen: boolean;
  editionMode: 'desktop_pro' | 'mobile_lite';
  thermalMetrics: ThermalMetrics;

  // Screen Recording & Live Streaming State
  isRecording: boolean;
  recordingSeconds: number;
  micEnabled: boolean;
  facecamEnabled: boolean;
  isStreaming: boolean;
  streamingPlatform: 'youtube' | 'instagram' | 'facebook' | null;
  streamingTitle: string;

  // In-App AI Security & Help Guard State
  guardEnabled: boolean;
  securityVerified: boolean;
  verificationPhotoCount: number;
  quarantinedItems: QuarantinedResourceItem[];
  lastScanSummary: SecurityScanSummary;
  isSecurityModalOpen: boolean;
  securityTriggerReason: string | null;
  pendingGuardActionLabel: string | null;

  setActiveScreen: (screen: AppScreenMode) => void;
  showToast: (msg: string | null) => void;
  resetTransientWorkspace: () => void;

  setPlaying: (playing: boolean) => void;
  setEditorView: (view: EditorViewMode) => void;
  setActiveTool3D: (tool: Tool3D) => void;
  setSelectionMode3D: (mode: SelectionMode3D) => void;
  setViewportOrientation: (o: ViewportOrientation) => void;
  addLog: (level: RuntimeLogEntry['level'], source: string, message: string) => void;
  clearLogs: () => void;
  setObjectDiagnostics: (objectId: string, diagnostics: FireScriptDiagnostic[]) => void;

  setFireScriptConsoleOpen: (open: boolean) => void;
  toggleFireScriptConsole: () => void;
  setFireScriptConsoleAutoScroll: (auto: boolean) => void;
  addConsoleEntry: (entry: Omit<FireScriptConsoleEntry, 'id' | 'timestamp'>) => void;
  clearConsoleEntries: () => void;
  setLiveDebugSnapshot: (vars: LiveVariableWatchEntry[], loops: LiveLoopWatchEntry[]) => void;
  setLiveFpsMetrics: (fps: number, frameMs: number) => void;
  bumpRuntimeObjectVersion: () => void;
  setScreenDisplay: (
    key: string,
    value: string,
    sourceObject: string,
    visible?: boolean
  ) => void;
  hideScreenDisplay: (key: string) => void;
  clearScreenDisplays: () => void;
  setActiveInGamePanel: (panel: InGamePanelName) => void;

  setCameraRuntime: (patch: {
    activeCameraName?: string | null;
    cameraFollowTargetId?: string | null;
    cameraDistance?: number;
    cameraHeight?: number;
    cameraZoom?: number;
  }) => void;
  resetCameraRuntime: () => void;
  triggerCameraPreset: (preset: CameraPresetId) => void;

  setAnimationTargetId: (id: string | null) => void;
  setActiveAnimationClipId: (id: string | null) => void;
  setAnimationTime: (t: number) => void;
  setAnimationPlaying: (playing: boolean) => void;
  setSelectedBone: (bone: AnimationBoneTarget) => void;

  setStoreOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean, folder?: SettingsFolderId) => void;
  setSettingsFolder: (folder: SettingsFolderId) => void;
  setTranslateOpen: (open: boolean) => void;
  setGuidelineOpen: (open: boolean) => void;
  setExitConfirmOpen: (open: boolean) => void;
  setLegalOpen: (open: boolean) => void;
  setProfileOpen: (open: boolean) => void;
  setAudioPickerOpen: (open: boolean) => void;
  setConnectModalObjectId: (id: string | null) => void;
  setShareProjectId: (id: string | null) => void;
  setButtonCustomizeObjId: (id: string | null) => void;
  setLiveStreamModalObjId: (id: string | null) => void;
  setCreateProjectOpen: (open: boolean) => void;
  setEditingProjectId: (id: string | null) => void;
  setApkExportProjectId: (id: string | null) => void;
  setStoreDetailGameId: (id: string | null) => void;
  setAddAnimModalObjectId: (id: string | null) => void;
  setAttachModalObjectId: (id: string | null) => void;
  setRightTab: (tab: 'script' | 'properties' | 'attachments') => void;
  setBottomTab: (tab: 'scene' | 'timeline' | 'console' | 'errors') => void;

  setQuizBuilderOpen: (open: boolean, editingId?: string | null) => void;
  setAdBuilderOpen: (open: boolean) => void;
  setNavDrawerOpen: (open: boolean) => void;
  setMyProjectsOpen: (open: boolean) => void;
  setMyUploadAndApkOpen: (
    open: boolean,
    tab?: 'my_upload' | 'apk' | 'graphs' | 'recap'
  ) => void;
  setMySigningKeysOpen: (open: boolean) => void;
  setChainCurtainCreatorOpen: (open: boolean) => void;
  setScriptLanguagePickerOpen: (open: boolean) => void;
  setSelectedScriptLanguage: (lang: ScriptLanguageChoice) => void;
  setObjectScriptLanguage: (objectId: string, lang: ScriptLanguageChoice) => void;
  openScriptEditor: () => void;
  setActiveAdPreview: (ad: AdSetupConfig | null) => void;
  setQuizPlayScore: (score: number | ((prev: number) => number)) => void;

  setInstallHubOpen: (open: boolean) => void;
  setBgEraserObjectId: (id: string | null) => void;
  setAiAssistantOpen: (open: boolean) => void;
  setEditionMode: (mode: 'desktop_pro' | 'mobile_lite') => void;
  setThermalMetrics: (patch: Partial<ThermalMetrics>) => void;

  setRecordingState: (recording: boolean, seconds?: number) => void;
  setMicEnabled: (enabled: boolean) => void;
  setFacecamEnabled: (enabled: boolean) => void;
  setStreamingState: (
    streaming: boolean,
    platform?: 'youtube' | 'instagram' | 'facebook' | null,
    title?: string
  ) => void;

  // In-App AI Security & Help Guard Actions
  openSecurityGuardModal: (reason?: string | null, pendingActionLabel?: string | null) => void;
  closeSecurityGuardModal: () => void;
  recordQuarantinedItem: (item: Omit<QuarantinedResourceItem, 'id' | 'blockedAt'>) => void;
  removeQuarantinedItem: (id: string) => void;
  clearQuarantinedItems: () => void;
  setScanSummary: (
    summary: SecurityScanSummary,
    discovered?: Omit<QuarantinedResourceItem, 'id' | 'blockedAt'>[]
  ) => void;
  confirmSecurityVerification: (photoCount: number) => void;
  setGuardEnabled: (enabled: boolean) => void;

  // Volatile App Lock, Profile Lock, Auto-Display-Name & Admin File Session State (Never persisted)
  isAppLocked: boolean;
  appUnlockedOnce: boolean;
  isProfileLockPromptOpen: boolean;
  pendingProfileAction: 'profile' | 'create_project' | null;
  profileUnlockedForSession: boolean;
  isAdminFileOpen: boolean;
  adminAuthToken: string | null;
  displayNamePreview: string | null;
  isLoginSceneOpen: boolean;
  isNotificationsOpen: boolean;
  isBannedSummaryOpen: boolean;
  isAdsManagerOpen: boolean;
  isReferralOpen: boolean;
  isReportOpen: boolean;
  isPremiumModalOpen: boolean;
  premiumGatedSectionLabel: string | null;
  authRequiredMessage: string | null;
  pendingOtpEmail: string | null;
  adsManagerInitialTab:
    | 'ads'
    | 'create_ads_id'
    | 'ads_dashboard'
    | 'ads_code_dashboard'
    | 'earning_dashboard';
  stagedPointerDragId: string | null;
  adPlaybackPolicy: Record<string, boolean>;
  linkingTargetPageName: string | null;

  setAppLocked: (locked: boolean, markUnlockedOnce?: boolean) => void;
  requestProfileUnlock: (action: 'profile' | 'create_project') => void;
  closeProfileLockPrompt: () => void;
  grantProfileUnlockForSession: () => void;
  revokeSessionUnlocks: () => void;
  setAdminFileOpen: (open: boolean) => void;
  setAdminAuthToken: (token: string | null) => void;
  setDisplayNamePreview: (name: string | null) => void;
  setLoginSceneOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setBannedSummaryOpen: (open: boolean) => void;
  setReferralOpen: (open: boolean) => void;
  setReportOpen: (open: boolean) => void;
  setPremiumModalOpen: (open: boolean, gatedSectionLabel?: string | null) => void;
  setAuthRequiredMessage: (msg: string | null) => void;
  setPendingOtpEmail: (email: string | null) => void;
  setAdsManagerOpen: (
    open: boolean,
    tab?:
      | 'ads'
      | 'create_ads_id'
      | 'ads_dashboard'
      | 'ads_code_dashboard'
      | 'earning_dashboard'
  ) => void;
  setStagedPointerDragId: (id: string | null) => void;
  setAdPlaybackPolicy: (channel: string, allowed: boolean) => void;
  resetAdPlaybackPolicy: () => void;
  setLinkingTargetPageName: (pageName: string | null) => void;
}

export const useRuntimeStore = create<RuntimeState>((set) => ({
  activeScreen: 'lobby',
  toastMessage: null,

  isPlaying: false,
  editorView: 'viewport',
  activeTool3D: 'move',
  selectionMode3D: 'object',
  viewportOrientation: 'landscape',
  logs: [
    {
      id: 'log_init',
      timestamp: new Date().toLocaleTimeString(),
      level: 'info',
      source: 'Dark Create',
      message: 'Dark Create engine ready. Press Play to test your 2D & 3D game.',
    },
  ],
  diagnosticsByObject: {},

  fireScriptConsoleOpen: false,
  fireScriptConsoleAutoScroll: true,
  fireScriptConsoleEntries: [],
  liveVariables: [],
  liveLoops: [],
  runtimeObjectVersion: 0,
  liveFps: 60,
  liveFrameMs: 16.7,
  screenDisplays: {},
  activeInGamePanel: null,

  activeCameraName: 'Loop_Camera',
  cameraFollowTargetId: 'char_hero',
  cameraDistance: 8,
  cameraHeight: 3.6,
  cameraZoom: 1,
  cameraPresetTarget: null,
  cameraPresetNonce: 0,

  animationTargetId: 'char_hero',
  activeAnimationClipId: 'anim_walk',
  animationTime: 0,
  animationPlaying: false,
  selectedBone: 'root',

  isStoreOpen: false,
  isSettingsOpen: false,
  settingsFolder: 'accessibility',
  isTranslateOpen: false,
  isGuidelineOpen: false,
  isExitConfirmOpen: false,
  isLegalOpen: false,
  isProfileOpen: false,
  isAudioPickerOpen: false,
  connectModalObjectId: null,
  shareProjectId: null,
  buttonCustomizeObjId: null,
  liveStreamModalObjId: null,
  isCreateProjectOpen: false,
  editingProjectId: null,
  apkExportProjectId: null,
  storeDetailGameId: null,
  addAnimModalObjectId: null,
  attachModalObjectId: null,
  rightTab: 'script',
  bottomTab: 'scene',

  isQuizBuilderOpen: false,
  editingQuizQuestionId: null,
  isAdBuilderOpen: false,
  isNavDrawerOpen: false,
  isMyProjectsOpen: false,
  isMyUploadAndApkOpen: false,
  myUploadAndApkTab: 'my_upload',
  isMySigningKeysOpen: false,
  isChainCurtainCreatorOpen: false,
  isScriptLanguagePickerOpen: false,
  selectedScriptLanguage: 'firescript',
  scriptLanguageByObjectId: {},
  scriptFocusNonce: 0,
  activeAdPreview: null,
  quizPlayScore: 0,

  isInstallHubOpen: false,
  bgEraserObjectId: null,
  aiAssistantOpen: false,
  editionMode: 'desktop_pro',
  thermalMetrics: {
    fps: 60,
    frameMs: 16.7,
    heapMb: 48,
    status: 'cool',
    throttled: false,
  },

  isRecording: false,
  recordingSeconds: 0,
  micEnabled: true,
  facecamEnabled: false,
  isStreaming: false,
  streamingPlatform: null,
  streamingTitle: '',

  guardEnabled: true,
  securityVerified: false,
  verificationPhotoCount: 0,
  quarantinedItems: [],
  lastScanSummary: {
    score: 100,
    status: 'secure',
    checkedObjects: 0,
    blockedCount: 0,
    lastCheckedAt: 'Ready',
    warnings: [],
  },
  isSecurityModalOpen: false,
  securityTriggerReason: null,
  pendingGuardActionLabel: null,

  setActiveScreen: (activeScreen) =>
    navigateSmoothly(() => {
      set({ activeScreen });
    }),
  showToast: (toastMessage) => set({ toastMessage }),
  resetTransientWorkspace: () =>
    set({
      editorView: 'viewport',
      animationPlaying: false,
      activeInGamePanel: null,
      screenDisplays: {},
      liveVariables: [],
      liveLoops: [],
      isStoreOpen: false,
      isSettingsOpen: false,
      isTranslateOpen: false,
      isGuidelineOpen: false,
      isExitConfirmOpen: false,
      isLegalOpen: false,
      isProfileOpen: false,
      isAudioPickerOpen: false,
      connectModalObjectId: null,
      shareProjectId: null,
      buttonCustomizeObjId: null,
      liveStreamModalObjId: null,
      isCreateProjectOpen: false,
      editingProjectId: null,
      apkExportProjectId: null,
      storeDetailGameId: null,
      addAnimModalObjectId: null,
      attachModalObjectId: null,
      rightTab: 'script',
      bottomTab: 'scene',
      isQuizBuilderOpen: false,
      editingQuizQuestionId: null,
      isAdBuilderOpen: false,
      isNavDrawerOpen: false,
      isMyProjectsOpen: false,
      isMyUploadAndApkOpen: false,
      isMySigningKeysOpen: false,
      isChainCurtainCreatorOpen: false,
      activeAdPreview: null,
      quizPlayScore: 0,
      isInstallHubOpen: false,
      bgEraserObjectId: null,
      aiAssistantOpen: false,
      isRecording: false,
      recordingSeconds: 0,
      isStreaming: false,
      streamingPlatform: null,
      streamingTitle: '',
      isSecurityModalOpen: false,
      securityTriggerReason: null,
      pendingGuardActionLabel: null,
      isLoginSceneOpen: false,
      isNotificationsOpen: false,
      isBannedSummaryOpen: false,
      isReferralOpen: false,
      isReportOpen: false,
      stagedPointerDragId: null,
      adPlaybackPolicy: {},
    }),

  setPlaying: (playing) => set({ isPlaying: playing }),
  setEditorView: (editorView) =>
    navigateSmoothly(() => {
      set({ editorView });
    }),
  setActiveTool3D: (activeTool3D) => set({ activeTool3D }),
  setSelectionMode3D: (selectionMode3D) => set({ selectionMode3D }),
  setViewportOrientation: (viewportOrientation) => set({ viewportOrientation }),

  addLog: (level, source, message) =>
    set((state) => ({
      logs: [
        ...state.logs.slice(-149),
        {
          id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: new Date().toLocaleTimeString(),
          level,
          source,
          message,
        },
      ],
    })),

  clearLogs: () => set({ logs: [] }),

  setObjectDiagnostics: (objectId, diagnostics) =>
    set((state) => ({
      diagnosticsByObject: {
        ...state.diagnosticsByObject,
        [objectId]: diagnostics,
      },
    })),

  setFireScriptConsoleOpen: (fireScriptConsoleOpen) => set({ fireScriptConsoleOpen }),
  toggleFireScriptConsole: () =>
    set((state) => ({ fireScriptConsoleOpen: !state.fireScriptConsoleOpen })),
  setFireScriptConsoleAutoScroll: (fireScriptConsoleAutoScroll) =>
    set({ fireScriptConsoleAutoScroll }),

  addConsoleEntry: (entry) =>
    set((state) => ({
      fireScriptConsoleEntries: [
        ...state.fireScriptConsoleEntries.slice(-249),
        {
          ...entry,
          id: `fsc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ],
    })),

  clearConsoleEntries: () => set({ fireScriptConsoleEntries: [] }),
  setLiveDebugSnapshot: (liveVariables, liveLoops) => set({ liveVariables, liveLoops }),
  setLiveFpsMetrics: (liveFps, liveFrameMs) => set({ liveFps, liveFrameMs }),
  bumpRuntimeObjectVersion: () =>
    set((s) => ({ runtimeObjectVersion: s.runtimeObjectVersion + 1 })),

  setScreenDisplay: (key, value, sourceObject, visible = true) =>
    set((state) => ({
      screenDisplays: {
        ...state.screenDisplays,
        [key.toLowerCase()]: {
          key,
          value,
          visible,
          sourceObject,
          updatedAt: Date.now(),
        },
      },
    })),

  hideScreenDisplay: (key) =>
    set((state) => {
      const lower = key.toLowerCase();
      const existing = state.screenDisplays[lower];
      if (!existing) return state;
      return {
        screenDisplays: {
          ...state.screenDisplays,
          [lower]: { ...existing, visible: false },
        },
      };
    }),

  clearScreenDisplays: () => set({ screenDisplays: {}, activeInGamePanel: null }),

  setActiveInGamePanel: (activeInGamePanel) => set({ activeInGamePanel }),

  setCameraRuntime: (patch) => set((state) => ({ ...state, ...patch })),

  resetCameraRuntime: () =>
    set({
      activeCameraName: 'Loop_Camera',
      cameraFollowTargetId: 'char_hero',
      cameraDistance: 8,
      cameraHeight: 3.6,
      cameraZoom: 1,
    }),

  triggerCameraPreset: (cameraPresetTarget) =>
    set((state) => ({
      cameraPresetTarget,
      cameraPresetNonce: state.cameraPresetNonce + 1,
    })),

  setAnimationTargetId: (animationTargetId) => set({ animationTargetId }),
  setActiveAnimationClipId: (activeAnimationClipId) => set({ activeAnimationClipId }),
  setAnimationTime: (animationTime) => set({ animationTime }),
  setAnimationPlaying: (animationPlaying) => set({ animationPlaying }),
  setSelectedBone: (selectedBone) => set({ selectedBone }),

  setStoreOpen: (isStoreOpen) =>
    navigateSmoothly(() => {
      set({ isStoreOpen });
    }),
  setSettingsOpen: (isSettingsOpen, folder) =>
    navigateSmoothly(() => {
      set((state) => ({
        isSettingsOpen,
        settingsFolder: folder ?? state.settingsFolder,
      }));
    }),
  setSettingsFolder: (settingsFolder) =>
    navigateSmoothly(() => {
      set({ settingsFolder });
    }),
  setTranslateOpen: (isTranslateOpen) => set({ isTranslateOpen }),
  setGuidelineOpen: (isGuidelineOpen) => set({ isGuidelineOpen }),
  setExitConfirmOpen: (isExitConfirmOpen) => set({ isExitConfirmOpen }),
  setLegalOpen: (isLegalOpen) => set({ isLegalOpen }),
  setProfileOpen: (isProfileOpen) => set({ isProfileOpen }),
  setAudioPickerOpen: (isAudioPickerOpen) => set({ isAudioPickerOpen }),
  setConnectModalObjectId: (connectModalObjectId) => set({ connectModalObjectId }),
  setShareProjectId: (shareProjectId) => set({ shareProjectId }),
  setButtonCustomizeObjId: (buttonCustomizeObjId) => set({ buttonCustomizeObjId }),
  setLiveStreamModalObjId: (liveStreamModalObjId) => set({ liveStreamModalObjId }),
  setCreateProjectOpen: (isCreateProjectOpen) => set({ isCreateProjectOpen }),
  setEditingProjectId: (editingProjectId) => set({ editingProjectId }),
  setApkExportProjectId: (apkExportProjectId) => set({ apkExportProjectId }),
  setStoreDetailGameId: (storeDetailGameId) => set({ storeDetailGameId }),
  setAddAnimModalObjectId: (addAnimModalObjectId) => set({ addAnimModalObjectId }),
  setAttachModalObjectId: (attachModalObjectId) => set({ attachModalObjectId }),
  setRightTab: (rightTab) =>
    navigateSmoothly(() => {
      set((s) => ({
        rightTab,
        scriptFocusNonce: rightTab === 'script' ? s.scriptFocusNonce + 1 : s.scriptFocusNonce,
      }));
    }),
  setBottomTab: (tab) =>
    navigateSmoothly(() => {
      set({ bottomTab: tab });
    }),

  setQuizBuilderOpen: (isQuizBuilderOpen, editingQuizQuestionId = null) =>
    set({ isQuizBuilderOpen, editingQuizQuestionId }),
  setAdBuilderOpen: (isAdBuilderOpen) => set({ isAdBuilderOpen }),
  setNavDrawerOpen: (isNavDrawerOpen) => set({ isNavDrawerOpen }),
  setMyProjectsOpen: (isMyProjectsOpen) => set({ isMyProjectsOpen }),
  setMyUploadAndApkOpen: (isMyUploadAndApkOpen, tab) =>
    set((s) => ({
      isMyUploadAndApkOpen,
      myUploadAndApkTab: tab ?? s.myUploadAndApkTab,
    })),
  setMySigningKeysOpen: (isMySigningKeysOpen) => set({ isMySigningKeysOpen }),
  setChainCurtainCreatorOpen: (isChainCurtainCreatorOpen) =>
    set({ isChainCurtainCreatorOpen }),
  setScriptLanguagePickerOpen: (isScriptLanguagePickerOpen) =>
    set({ isScriptLanguagePickerOpen }),
  setSelectedScriptLanguage: (selectedScriptLanguage) =>
    set({ selectedScriptLanguage }),
  setObjectScriptLanguage: (objectId, lang) =>
    set((s) => ({
      selectedScriptLanguage: lang,
      scriptLanguageByObjectId: {
        ...s.scriptLanguageByObjectId,
        [objectId]: lang,
      },
    })),
  openScriptEditor: () =>
    set((s) => ({
      rightTab: 'script',
      isScriptLanguagePickerOpen: true,
      scriptFocusNonce: s.scriptFocusNonce + 1,
    })),
  setActiveAdPreview: (activeAdPreview) => set({ activeAdPreview }),
  setQuizPlayScore: (score) =>
    set((state) => ({
      quizPlayScore: typeof score === 'function' ? score(state.quizPlayScore) : score,
    })),

  setInstallHubOpen: (isInstallHubOpen) => set({ isInstallHubOpen }),
  setBgEraserObjectId: (bgEraserObjectId) => set({ bgEraserObjectId }),
  setAiAssistantOpen: (aiAssistantOpen) => set({ aiAssistantOpen }),
  setEditionMode: (editionMode) => set({ editionMode }),
  setThermalMetrics: (patch) =>
    set((state) => ({
      thermalMetrics: { ...state.thermalMetrics, ...patch },
    })),

  setRecordingState: (isRecording, seconds) =>
    set((state) => ({
      isRecording,
      recordingSeconds: seconds !== undefined ? seconds : isRecording ? state.recordingSeconds : 0,
    })),
  setMicEnabled: (micEnabled) => set({ micEnabled }),
  setFacecamEnabled: (facecamEnabled) => set({ facecamEnabled }),
  setStreamingState: (isStreaming, platform, title) =>
    set((state) => ({
      isStreaming,
      streamingPlatform: platform !== undefined ? platform : isStreaming ? state.streamingPlatform : null,
      streamingTitle: title !== undefined ? title : isStreaming ? state.streamingTitle : '',
    })),

  openSecurityGuardModal: (reason = null, pendingActionLabel = null) =>
    set({
      isSecurityModalOpen: true,
      securityTriggerReason: reason,
      pendingGuardActionLabel: pendingActionLabel,
    }),

  closeSecurityGuardModal: () =>
    set({
      isSecurityModalOpen: false,
      securityTriggerReason: null,
      pendingGuardActionLabel: null,
    }),

  recordQuarantinedItem: (item) =>
    set((state) => {
      const exists = state.quarantinedItems.some(
        (q) => q.source === item.source && q.reason === item.reason
      );
      if (exists) return state;
      const entry: QuarantinedResourceItem = {
        ...item,
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        blockedAt: new Date().toLocaleTimeString(),
      };
      return {
        quarantinedItems: [entry, ...state.quarantinedItems].slice(0, 40),
      };
    }),

  removeQuarantinedItem: (id) =>
    set((state) => ({
      quarantinedItems: state.quarantinedItems.filter((q) => q.id !== id),
    })),

  clearQuarantinedItems: () => set({ quarantinedItems: [] }),

  setScanSummary: (lastScanSummary, discovered) =>
    set((state) => {
      if (!discovered || discovered.length === 0) {
        return { lastScanSummary };
      }
      const nextQueue = [...state.quarantinedItems];
      for (const item of discovered) {
        const dup = nextQueue.some((q) => q.source === item.source && q.reason === item.reason);
        if (!dup) {
          nextQueue.unshift({
            ...item,
            id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            blockedAt: new Date().toLocaleTimeString(),
          });
        }
      }
      return {
        lastScanSummary,
        quarantinedItems: nextQueue.slice(0, 40),
      };
    }),

  confirmSecurityVerification: (verificationPhotoCount) =>
    set({
      securityVerified: true,
      verificationPhotoCount,
    }),

  setGuardEnabled: (guardEnabled) => set({ guardEnabled }),

  isAppLocked: false,
  appUnlockedOnce: false,
  isProfileLockPromptOpen: false,
  pendingProfileAction: null,
  profileUnlockedForSession: false,
  isAdminFileOpen: false,
  adminAuthToken: null,
  displayNamePreview: null,
  isLoginSceneOpen: false,
  isNotificationsOpen: false,
  isBannedSummaryOpen: false,
  isAdsManagerOpen: false,
  isReferralOpen: false,
  isReportOpen: false,
  isPremiumModalOpen: false,
  premiumGatedSectionLabel: null,
  authRequiredMessage: null,
  pendingOtpEmail: null,
  adsManagerInitialTab: 'ads',
  stagedPointerDragId: null,
  adPlaybackPolicy: {},
  linkingTargetPageName: null,

  setAppLocked: (isAppLocked, markUnlockedOnce = false) =>
    set((s) => ({
      isAppLocked,
      appUnlockedOnce: markUnlockedOnce ? true : s.appUnlockedOnce,
    })),

  requestProfileUnlock: (pendingProfileAction) =>
    set({
      isProfileLockPromptOpen: true,
      pendingProfileAction,
    }),

  closeProfileLockPrompt: () =>
    set({
      isProfileLockPromptOpen: false,
      pendingProfileAction: null,
    }),

  grantProfileUnlockForSession: () =>
    set((s) => {
      const nextAction = s.pendingProfileAction;
      return {
        profileUnlockedForSession: true,
        isProfileLockPromptOpen: false,
        pendingProfileAction: null,
        isProfileOpen: nextAction === 'profile' ? true : s.isProfileOpen,
        isCreateProjectOpen: nextAction === 'create_project' ? true : s.isCreateProjectOpen,
      };
    }),

  revokeSessionUnlocks: () =>
    set({
      appUnlockedOnce: false,
      profileUnlockedForSession: false,
      isProfileLockPromptOpen: false,
      pendingProfileAction: null,
    }),

  setAdminFileOpen: (isAdminFileOpen) => set({ isAdminFileOpen }),

  setAdminAuthToken: (adminAuthToken) => set({ adminAuthToken }),

  setDisplayNamePreview: (displayNamePreview) => set({ displayNamePreview }),

  setLoginSceneOpen: (isLoginSceneOpen) =>
    set((s) => ({
      isLoginSceneOpen,
      authRequiredMessage: isLoginSceneOpen ? s.authRequiredMessage : null,
    })),

  setNotificationsOpen: (isNotificationsOpen) => set({ isNotificationsOpen }),

  setBannedSummaryOpen: (isBannedSummaryOpen) => set({ isBannedSummaryOpen }),

  setReferralOpen: (isReferralOpen) => set({ isReferralOpen }),

  setReportOpen: (isReportOpen) => set({ isReportOpen }),

  setPremiumModalOpen: (isPremiumModalOpen, gatedSectionLabel = null) =>
    set({
      isPremiumModalOpen,
      premiumGatedSectionLabel: isPremiumModalOpen ? gatedSectionLabel : null,
    }),

  setAuthRequiredMessage: (authRequiredMessage) => set({ authRequiredMessage }),

  setPendingOtpEmail: (pendingOtpEmail) => set({ pendingOtpEmail }),

  setAdsManagerOpen: (isAdsManagerOpen, tab) =>
    set((s) => ({
      isAdsManagerOpen,
      adsManagerInitialTab: tab ?? (isAdsManagerOpen ? s.adsManagerInitialTab : 'ads'),
    })),

  setStagedPointerDragId: (stagedPointerDragId) => set({ stagedPointerDragId }),

  setAdPlaybackPolicy: (channel, allowed) =>
    set((s) => ({
      adPlaybackPolicy: {
        ...s.adPlaybackPolicy,
        [channel.toLowerCase()]: allowed,
      },
    })),

  resetAdPlaybackPolicy: () => set({ adPlaybackPolicy: {} }),

  setLinkingTargetPageName: (linkingTargetPageName) => set({ linkingTargetPageName }),
}));
