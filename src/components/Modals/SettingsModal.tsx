import React, { useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  AlertCircle,
  Ban,
  BookOpen,
  Bot,
  Box,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  FolderLock,
  Globe,
  HardDrive,
  HelpCircle,
  ImagePlus,
  Info,
  KeyRound,
  Laptop,
  Link2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Palette,
  Pin,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Smartphone,
  Trash2,
  Unlock,
  UploadCloud,
  Volume2,
  Wallet,
  X,
  Youtube,
} from 'lucide-react';
import { audioService } from '../../services/AudioService';
import { resolveApiUrl } from '../../services/BackendHandshakeAndTimerService';
import {
  FLAI_WORKER_COUNT,
  flaiConnectorService,
  type FlaiPoolMetrics,
} from '../../services/FlaiConnectorService';
import { hashLockPassword, verifyLockPassword } from '../../services/LockCryptoService';
import {
  MIN_WITHDRAWAL_USD,
  computeTotalPlatformEarningsUsd,
  formatUsd,
} from '../../services/MonetizationService';
import { createInitialProject } from '../../services/ProjectService';
import {
  securityGuardService,
  type VerificationPhotoEntry,
} from '../../services/SecurityGuardService';
import {
  DARK_CREATE_TERMS_META,
  DARK_CREATE_TERMS_SECTIONS,
} from '../../services/TermsContent';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore, type SettingsFolderId } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { ApprovalCheckResult, IdPhotoRecord, PayoutMethodType } from '../../types/platform';
import { DarkCreateLogo } from '../Brand/DarkCreateLogo';
import {
  DownloadsHistorySectionPanel,
  PermissionsFolderAndBackupPanel,
  SettingsAdsBlockFolderPanel,
} from './PlatformTrustPermissionsDownloadsAndAdsBlockPanels';
import {
  evaluateAppTimerScheduleStatus,
  getAppTimerSchedules,
  saveAppTimerSchedule,
  type AppTimerScheduleRecord,
} from '../../services/UploadApkAnalyticsTimerAndRecapService';

const SETTINGS_FOLDERS: {
  id: SettingsFolderId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
  { id: 'timer', label: 'Timer Folder', icon: Clock },
  { id: 'permissions', label: 'Permissions Folder', icon: FolderLock },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'ads_block', label: 'Ads Block Folder', icon: Ban },
  { id: 'payout', label: 'Payout Information', icon: Wallet },
  { id: 'two_factor', label: 'Two-Step (2FA)', icon: ShieldCheck },
  { id: 'api_ai', label: 'API Key & AI', icon: KeyRound },
  { id: 'information', label: 'Information', icon: Info },
  { id: 'resources', label: 'Resources', icon: HardDrive },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'colors', label: 'Dark Create Colors', icon: Palette },
  { id: 'help', label: 'Help', icon: HelpCircle },
];

export const SettingsModal: React.FC = () => {
  const isSettingsOpen = useRuntimeStore((s) => s.isSettingsOpen);
  const setSettingsOpen = useRuntimeStore((s) => s.setSettingsOpen);
  const activeFolder = useRuntimeStore((s) => s.settingsFolder);
  const setActiveFolder = useRuntimeStore((s) => s.setSettingsFolder);
  const setGuidelineOpen = useRuntimeStore((s) => s.setGuidelineOpen);
  const setAiAssistantOpen = useRuntimeStore((s) => s.setAiAssistantOpen);
  const openSecurityGuardModal = useRuntimeStore((s) => s.openSecurityGuardModal);
  const setAppLocked = useRuntimeStore((s) => s.setAppLocked);
  const setAdminFileOpen = useRuntimeStore((s) => s.setAdminFileOpen);
  const editionMode = useRuntimeStore((s) => s.editionMode);
  const setEditionMode = useRuntimeStore((s) => s.setEditionMode);
  const thermalMetrics = useRuntimeStore((s) => s.thermalMetrics);
  const quarantinedItems = useRuntimeStore((s) => s.quarantinedItems);
  const lastScanSummary = useRuntimeStore((s) => s.lastScanSummary);
  const setScanSummary = useRuntimeStore((s) => s.setScanSummary);
  const securityVerified = useRuntimeStore((s) => s.securityVerified);
  const showToast = useRuntimeStore((s) => s.showToast);

  const project = useSceneStore((s) => s.project);
  const settings = project.settings;
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const updateEngineSettings = useSceneStore((s) => s.updateEngineSettings);
  const updateSceneLighting = useSceneStore((s) => s.updateSceneLighting);
  const importProject = useSceneStore((s) => s.importProject);

  const projects = usePlatformStore((s) => s.projects);
  const activeProjectId = usePlatformStore((s) => s.activeProjectId);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const storeCatalog = usePlatformStore((s) => s.storeCatalog);
  const youtubeAccount = usePlatformStore((s) => s.youtubeAccount);
  const scopedApiKeys = usePlatformStore((s) => s.scopedApiKeys);
  const userAiProvider = usePlatformStore((s) => s.userAiProvider);
  const scopedShareSession = usePlatformStore((s) => s.scopedShareSession);
  const darkCreateColors = usePlatformStore((s) => s.darkCreateColors);
  const helpMessages = usePlatformStore((s) => s.helpMessages);
  const lockConfig = usePlatformStore((s) => s.lockConfig);
  const twoFactorConfig = usePlatformStore((s) => s.twoFactorConfig);
  const deviceControlConfig = usePlatformStore((s) => s.deviceControlConfig);
  const adminSupportConfig = usePlatformStore((s) => s.adminSupportConfig);
  const payoutInfo = usePlatformStore((s) => s.payoutInfo);
  const withdrawalRequests = usePlatformStore((s) => s.withdrawalRequests);
  const walletDeductedUsd = usePlatformStore((s) => s.walletDeductedUsd);
  const adStatsById = usePlatformStore((s) => s.adStatsById);
  const dailyGameAppEarnings = usePlatformStore((s) => s.dailyGameAppEarnings);
  const platformAds = usePlatformStore((s) => s.platformAds);
  const registeredAdTargets = usePlatformStore((s) => s.registeredAdTargets);
  const referralState = usePlatformStore((s) => s.referralState);

  const updateCreatorProfile = usePlatformStore((s) => s.updateCreatorProfile);
  const updateYouTubeAccount = usePlatformStore((s) => s.updateYouTubeAccount);
  const setProjectVisibility = usePlatformStore((s) => s.setProjectVisibility);
  const submitProjectForPublish = usePlatformStore((s) => s.submitProjectForPublish);
  const unpublishProjectFromStore = usePlatformStore((s) => s.unpublishProjectFromStore);
  const generateScopedApiKey = usePlatformStore((s) => s.generateScopedApiKey);
  const markScopedApiKeyTested = usePlatformStore((s) => s.markScopedApiKeyTested);
  const revokeScopedApiKey = usePlatformStore((s) => s.revokeScopedApiKey);
  const updateUserAiProvider = usePlatformStore((s) => s.updateUserAiProvider);
  const generateScopedShareSession = usePlatformStore((s) => s.generateScopedShareSession);
  const updateDarkCreateColors = usePlatformStore((s) => s.updateDarkCreateColors);
  const resetDarkCreateColors = usePlatformStore((s) => s.resetDarkCreateColors);
  const sendHelpMessage = usePlatformStore((s) => s.sendHelpMessage);
  const pinHelpMessage = usePlatformStore((s) => s.pinHelpMessage);
  const unpinHelpMessage = usePlatformStore((s) => s.unpinHelpMessage);
  const setLockConfig = usePlatformStore((s) => s.setLockConfig);
  const clearLockTarget = usePlatformStore((s) => s.clearLockTarget);
  const updateTwoFactorConfig = usePlatformStore((s) => s.updateTwoFactorConfig);
  const updateDeviceControlConfig = usePlatformStore((s) => s.updateDeviceControlConfig);
  const savePayoutInfo = usePlatformStore((s) => s.savePayoutInfo);
  const requestWithdrawal = usePlatformStore((s) => s.requestWithdrawal);
  const issueEmailOtpNotification = usePlatformStore((s) => s.issueEmailOtpNotification);
  const markEmailVerifiedState = usePlatformStore((s) => s.markEmailVerifiedState);

  const [ytChannelDraft, setYtChannelDraft] = useState(youtubeAccount.channelName);
  const [ytEmailDraft, setYtEmailDraft] = useState(youtubeAccount.email);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [testedOutput, setTestedOutput] = useState<string | null>(null);
  const [agentNameDraft, setAgentNameDraft] = useState(userAiProvider.agentName);
  const [endpointDraft, setEndpointDraft] = useState(userAiProvider.endpointUrl);
  const [roleDraft, setRoleDraft] = useState(userAiProvider.modelRole);
  const [shareChecks, setShareChecks] = useState({
    avatar: scopedShareSession?.sharedItems.avatar ?? true,
    bio: scopedShareSession?.sharedItems.bio ?? true,
    capabilities: scopedShareSession?.sharedItems.capabilities ?? true,
    aiContext: scopedShareSession?.sharedItems.aiContext ?? true,
  });
  const [flaiMetrics, setFlaiMetrics] = useState<FlaiPoolMetrics>(() =>
    flaiConnectorService.getMetrics()
  );
  const [securityReport, setSecurityReport] = useState<string | null>(null);
  const [approvalResult, setApprovalResult] = useState<ApprovalCheckResult | null>(null);
  const [helpInput, setHelpInput] = useState('');
  const [publishBusy, setPublishBusy] = useState(false);

  // Lock & Control subfolder states
  const [lockFolderOpen, setLockFolderOpen] = useState(true);
  const [controlFolderOpen, setControlFolderOpen] = useState(false);
  const [appPassDraft, setAppPassDraft] = useState('');
  const [appPassConfirm, setAppPassConfirm] = useState('');
  const [profilePassDraft, setProfilePassDraft] = useState('');
  const [profilePassConfirm, setProfilePassConfirm] = useState('');
  const [removeVerifyPass, setRemoveVerifyPass] = useState('');
  const [removeLockTarget, setRemoveLockTarget] = useState<'app' | 'profile'>('app');
  const [deviceNameDraft, setDeviceNameDraft] = useState(deviceControlConfig.mobileDeviceName);

  // Two-Step (2FA) states
  const [recoveryEmailDraft, setRecoveryEmailDraft] = useState(twoFactorConfig.recoveryEmail);
  const [recoveryPasswordDraft, setRecoveryPasswordDraft] = useState('');
  const [recoveryOtpCode, setRecoveryOtpCode] = useState('');
  const [recoveryOtpSentTo, setRecoveryOtpSentTo] = useState<string | null>(null);
  const [recoveryDispatchReceipt, setRecoveryDispatchReceipt] = useState<string | null>(null);
  const [recoveryOtpError, setRecoveryOtpError] = useState<string | null>(null);
  const [recoveryCooldownSec, setRecoveryCooldownSec] = useState(0);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [idPhotoNotice, setIdPhotoNotice] = useState<string | null>(null);
  const idFileInputRef = useRef<HTMLInputElement | null>(null);

  // Payout Information & Withdraw states (PhonePe & PayPal only)
  const [payoutEditing, setPayoutEditing] = useState(!payoutInfo.saved);
  const [payoutMethodDraft, setPayoutMethodDraft] = useState<PayoutMethodType>(payoutInfo.method);
  const [phonePeFullNameDraft, setPhonePeFullNameDraft] = useState(payoutInfo.phonePeFullName);
  const [phonePeNumberDraft, setPhonePeNumberDraft] = useState(payoutInfo.phonePeNumber);
  const [phonePeUpiIdDraft, setPhonePeUpiIdDraft] = useState(payoutInfo.phonePeUpiId);
  const [phonePeNoteDraft, setPhonePeNoteDraft] = useState(payoutInfo.phonePeNote || '');
  const [paypalHolderNameDraft, setPaypalHolderNameDraft] = useState(payoutInfo.paypalHolderName);
  const [paypalEmailDraft, setPaypalEmailDraft] = useState(payoutInfo.paypalEmail);
  const [payoutFormError, setPayoutFormError] = useState<string | null>(null);
  const [withdrawAmountInput, setWithdrawAmountInput] = useState('');
  const [withdrawFeedback, setWithdrawFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Timer Folder state (Per-App Custom Active/Inactive Time Windows & Runtime Cycle Timer)
  const [timerSchedules, setTimerSchedules] = useState<Record<string, AppTimerScheduleRecord>>(() =>
    getAppTimerSchedules()
  );

  const lastTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });

  useEffect(() => {
    setFlaiMetrics(flaiConnectorService.getMetrics());
    return flaiConnectorService.subscribe(() => {
      setFlaiMetrics(flaiConnectorService.getMetrics());
    });
  }, []);

  useEffect(() => {
    if (recoveryCooldownSec <= 0) return;
    const t = window.setInterval(() => {
      setRecoveryCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [recoveryCooldownSec]);

  useEffect(() => {
    if (!isSettingsOpen) return;
    setPayoutMethodDraft(payoutInfo.method);
    setPhonePeFullNameDraft(payoutInfo.phonePeFullName);
    setPhonePeNumberDraft(payoutInfo.phonePeNumber);
    setPhonePeUpiIdDraft(payoutInfo.phonePeUpiId);
    setPhonePeNoteDraft(payoutInfo.phonePeNote || '');
    setPaypalHolderNameDraft(payoutInfo.paypalHolderName);
    setPaypalEmailDraft(payoutInfo.paypalEmail);
    setPayoutEditing(!payoutInfo.saved);
    setPayoutFormError(null);
    setWithdrawFeedback(null);
  }, [isSettingsOpen, payoutInfo]);

  useEffect(() => {
    if (!isSettingsOpen) return;
    setDeviceNameDraft(deviceControlConfig.mobileDeviceName);
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(resolveApiUrl('/api/client/info'));
        const data = await res.json();
        if (!cancelled && res.ok && data.ipAddress) {
          updateDeviceControlConfig({
            ipAddress: data.ipAddress,
            lastCapturedAt: data.capturedAt,
          });
        }
      } catch {
        // Keep last known IP on transient network error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isSettingsOpen, deviceControlConfig.mobileDeviceName, updateDeviceControlConfig]);

  if (!isSettingsOpen) return null;

  const activePlatformProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;
  const volumePct = Math.round((settings.masterVolume ?? 0.85) * 100);
  const resources3DEnabled = settings.resources3DEnabled ?? true;
  const unknownResourcePolicy = settings.unknownResourcePolicy ?? 'quarantine';
  const pinnedHelpMsg = helpMessages.find((m) => m.pinned) ?? null;

  const handlePinnedTap = (msgId: string) => {
    const now = Date.now();
    if (lastTapRef.current.id === msgId && now - lastTapRef.current.time < 340) {
      unpinHelpMessage(msgId);
      lastTapRef.current = { id: '', time: 0 };
      showToast('Pinned message unpinned. You can pin another message.');
      return;
    }
    lastTapRef.current = { id: msgId, time: now };
  };

  const handleCopyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(`Copied ${label}.`);
    } catch {
      showToast(`${label}: ${val}`);
    }
  };

  const handleCheckGeneralSecurity = () => {
    const scopeOk = securityGuardService.checkActionScope('settings_security_audit');
    const urlCheck =
      userAiProvider.providerMode === 'custom_agent' && userAiProvider.endpointUrl.trim()
        ? securityGuardService.validateExternalUrl(userAiProvider.endpointUrl)
        : { allowed: true };
    const report =
      scopeOk.allowed && urlCheck.allowed
        ? `Platform Boundary Shield active · FLAI (${FLAI_WORKER_COUNT} workers) isolated from Guard · ${scopedApiKeys.length} read-only scoped key(s) · Profile privacy: ${creatorProfile.profilePrivacy ?? 'public'}.`
        : urlCheck.reason || scopeOk.reason || 'Security alert detected.';
    setSecurityReport(report);
    showToast('Security check completed.');
  };

  const handleCheckMyAppSecurity = () => {
    const res = securityGuardService.scanProjectIntegrity(project);
    setScanSummary(res.summary, res.quarantined);
    setSecurityReport(
      `My App "${project.name}" Integrity Score: ${res.summary.score}/100 (${res.summary.status.toUpperCase()}) · ${res.summary.checkedObjects} objects scanned · ${res.summary.blockedCount} quarantined.`
    );
    showToast(`App Security Score: ${res.summary.score}/100`);
  };

  const handleCheckApproval = () => {
    const res = securityGuardService.scanProjectIntegrity(project);
    setScanSummary(res.summary, res.quarantined);
    const hasName = Boolean(activePlatformProject?.appName?.trim() || project.name.trim());
    const hasScenes = project.scenes.length > 0;
    const cleanSecurity = res.summary.blockedCount === 0 && res.summary.score >= 80;
    const checks = [
      {
        label: 'App Name & Identity',
        passed: hasName,
        detail: hasName ? activePlatformProject?.appName || project.name : 'Set project name',
      },
      {
        label: 'Valid Scene Structure',
        passed: hasScenes,
        detail: `${project.scenes.length} active scene(s) configured`,
      },
      {
        label: 'App Security & Integrity',
        passed: cleanSecurity,
        detail: cleanSecurity
          ? `Score ${res.summary.score}/100 with 0 quarantined resources`
          : `${res.summary.blockedCount} issue(s) need cleanup`,
      },
      {
        label: 'Guard Identity Verification',
        passed: securityVerified || cleanSecurity,
        detail: securityVerified
          ? '2-Photo Guard Verified'
          : 'Ready (Optional 2-Photo Verification recommended for public store)',
      },
    ];
    const approved = checks.every((c) => c.passed);
    setApprovalResult({
      approved,
      checkedAt: new Date().toLocaleTimeString(),
      checks,
    });
    showToast(approved ? 'App passed Store Approval readiness!' : 'Review checklist items before approval.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl h-[86vh] max-h-[720px] rounded-2xl bg-[#121622] border border-[#283146] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Modal Bar */}
        <div className="px-5 py-3.5 border-b border-[#21283A] flex items-center justify-between shrink-0">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <DarkCreateLogo size={24} accentColor={darkCreateColors.appNameColor} />
            <Settings className="w-4 h-4 text-[#F5C542]" />
            <span>
              <span style={{ color: darkCreateColors.appNameColor }}>Dark Create</span> · Settings
            </span>
          </h3>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Folder Layout: Responsive Left Rail + Right Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Folder Selector */}
          <nav className="md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-[#21283A] bg-[#0E121B] p-2 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto">
            {SETTINGS_FOLDERS.map((folder) => {
              const Icon = folder.icon;
              const isActive = activeFolder === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setActiveFolder(folder.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors text-left ${
                    isActive
                      ? 'bg-blue-600/20 border border-blue-500/45 text-white'
                      : 'border border-transparent text-slate-400 hover:text-white hover:bg-[#171D2B]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                  <span>{folder.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Folder Content */}
          <div className="flex-1 min-w-0 overflow-y-auto p-5 space-y-5 text-xs">
            {/* 1. ACCESSIBILITY */}
            {activeFolder === 'accessibility' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-sm font-semibold text-white">Accessibility &amp; Publishing</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Editor viewport controls, project publishing, Public/Private visibility, and Profile privacy.
                  </p>
                </div>

                {/* Publish App & App/Profile Privacy */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white">
                        Active Project: {activePlatformProject?.appName || project.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Visibility:{' '}
                        <strong className="text-white">
                          {(activePlatformProject?.visibility ?? 'private') === 'public'
                            ? 'Public'
                            : 'Private'}
                        </strong>
                        {' · '}
                        {activePlatformProject?.publishedStoreId
                          ? 'Approved & Live in Store'
                          : activePlatformProject?.submissionStatus === 'testing'
                          ? `Testing Queue (Approve in ${activePlatformProject.reviewEstimate || '24 Hours'})`
                          : activePlatformProject?.submissionStatus === 'declined'
                          ? 'Declined by Pre-Check / Review'
                          : 'Private Draft'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {activePlatformProject && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const nextVis =
                                (activePlatformProject.visibility ?? 'private') === 'public'
                                  ? 'private'
                                  : 'public';
                              setProjectVisibility(activePlatformProject.id, nextVis);
                              showToast(`App visibility set to ${nextVis}.`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#212B42] border border-[#2C3752] text-slate-200 font-medium flex items-center gap-1.5 whitespace-nowrap"
                          >
                            {(activePlatformProject.visibility ?? 'private') === 'public' ? (
                              <Globe className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-amber-400" />
                            )}
                            <span>
                              {(activePlatformProject.visibility ?? 'private') === 'public'
                                ? 'Set Private'
                                : 'Set Public'}
                            </span>
                          </button>

                          {activePlatformProject.publishedStoreId ? (
                            <button
                              type="button"
                              onClick={() => {
                                unpublishProjectFromStore(activePlatformProject.id);
                                showToast('Unpublished from Store and moved back to Private drafts.');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/40 text-amber-200 font-semibold whitespace-nowrap"
                            >
                              Unpublish App
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={publishBusy}
                              onClick={async () => {
                                setPublishBusy(true);
                                try {
                                  const res = await submitProjectForPublish(activePlatformProject.id);
                                  if (res) {
                                    showToast(res.reason);
                                  }
                                } finally {
                                  setPublishBusy(false);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                            >
                              <UploadCloud className="w-3.5 h-3.5" />
                              <span>
                                {publishBusy
                                  ? 'Running AI Check...'
                                  : activePlatformProject.submissionStatus === 'testing'
                                  ? `Resubmit (${activePlatformProject.reviewEstimate || '24 Hours'})`
                                  : 'Publish App'}
                              </span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Profile Privacy Toggle */}
                  <div className="pt-3 border-t border-[#1D2537] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-slate-200">Creator Profile Privacy</div>
                      <div className="text-[11px] text-slate-400">
                        When Private, profile bio and identity stay hidden from public/scoped lookups.
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['public', 'private'] as const).map((mode) => {
                        const active = (creatorProfile.profilePrivacy ?? 'public') === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              updateCreatorProfile({ profilePrivacy: mode });
                              showToast(`Profile set to ${mode}.`);
                            }}
                            className={`px-3 py-1.5 rounded-lg border font-medium capitalize flex items-center gap-1.5 whitespace-nowrap ${
                              active
                                ? mode === 'public'
                                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                                  : 'bg-amber-600/20 border-amber-500 text-amber-200'
                                : 'bg-[#141A27] border-[#252E44] text-slate-400 hover:text-white'
                            }`}
                          >
                            {mode === 'public' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            <span>{mode}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Editor & Viewport Accessibility */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-2.5">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Viewport &amp; Editor Controls
                  </div>
                  <label className="flex items-center justify-between">
                    <span className="text-slate-300">Show Viewport Grid</span>
                    <input
                      type="checkbox"
                      checked={settings.showGrid}
                      onChange={(e) => updateEngineSettings({ showGrid: e.target.checked })}
                      className="accent-blue-500 w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span className="text-slate-300">Show 3D XYZ Axes</span>
                    <input
                      type="checkbox"
                      checked={settings.showAxes}
                      onChange={(e) => updateEngineSettings({ showAxes: e.target.checked })}
                      className="accent-blue-500 w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span className="text-slate-300">Snap Transform to Grid</span>
                    <input
                      type="checkbox"
                      checked={settings.gridSnap}
                      onChange={(e) => updateEngineSettings({ gridSnap: e.target.checked })}
                      className="accent-blue-500 w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span className="text-slate-300">Smart FireScript Code Assist</span>
                    <input
                      type="checkbox"
                      checked={settings.codeAssistEnabled ?? true}
                      onChange={(e) => updateEngineSettings({ codeAssistEnabled: e.target.checked })}
                      className="accent-blue-500 w-4 h-4"
                    />
                  </label>
                </div>

                {/* Runtime Edition & Lighting */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Device Edition &amp; Performance
                    </span>
                    <span className="text-[11px] text-cyan-300 tabular-nums">
                      {thermalMetrics.fps} FPS · {thermalMetrics.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditionMode('desktop_pro');
                        updateEngineSettings({ editionMode: 'desktop_pro' });
                      }}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2 ${
                        editionMode === 'desktop_pro'
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#141A27] border-[#252E44] text-slate-400'
                      }`}
                    >
                      <Laptop className="w-4 h-4 text-blue-400 shrink-0" />
                      <div>
                        <div className="font-semibold">Desktop Pro</div>
                        <div className="text-[10px] text-slate-400">Full PBR &amp; Mirrors</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditionMode('mobile_lite');
                        updateEngineSettings({ editionMode: 'mobile_lite', thermalGuardEnabled: true });
                      }}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2 ${
                        editionMode === 'mobile_lite'
                          ? 'bg-emerald-600/20 border-emerald-500 text-white'
                          : 'bg-[#141A27] border-[#252E44] text-slate-400'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div>
                        <div className="font-semibold">Mobile Lite</div>
                        <div className="text-[10px] text-slate-400">Low Heat &amp; Battery</div>
                      </div>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <label className="block">
                      <div className="flex justify-between text-slate-400 mb-1">
                        <span>Sun Intensity ({activeScene.name})</span>
                        <span className="tabular-nums">{activeScene.lightingSettings.sunIntensity.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={4}
                        step={0.1}
                        value={activeScene.lightingSettings.sunIntensity}
                        onChange={(e) => updateSceneLighting({ sunIntensity: parseFloat(e.target.value) })}
                        className="w-full accent-blue-500"
                      />
                    </label>
                    <label className="block">
                      <div className="flex justify-between text-slate-400 mb-1">
                        <span>Exposure</span>
                        <span className="tabular-nums">{activeScene.lightingSettings.exposure.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2}
                        step={0.05}
                        value={activeScene.lightingSettings.exposure}
                        onChange={(e) => updateSceneLighting({ exposure: parseFloat(e.target.value) })}
                        className="w-full accent-blue-500"
                      />
                    </label>
                  </div>
                </div>

                {/* YouTube Channel & Reset */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Youtube className="w-3.5 h-3.5 text-rose-400" />
                      <span>YouTube Live Account</span>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {youtubeAccount.connected ? 'Connected' : 'Not Connected'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={ytChannelDraft}
                      onChange={(e) => setYtChannelDraft(e.target.value)}
                      placeholder="Channel Name"
                      className="bg-[#090D14] border border-[#22293A] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                    />
                    <input
                      type="email"
                      value={ytEmailDraft}
                      onChange={(e) => setYtEmailDraft(e.target.value)}
                      placeholder="Channel Gmail"
                      className="bg-[#090D14] border border-[#22293A] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const clean = ytChannelDraft.trim() || 'Dark Create Gaming';
                        updateYouTubeAccount({
                          connected: true,
                          channelName: clean,
                          channelHandle: `@${clean.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
                          email: ytEmailDraft.trim() || 'loversfreefire12244@gmail.com',
                        });
                        showToast(`Saved YouTube channel "${clean}".`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 font-semibold"
                    >
                      {youtubeAccount.connected ? 'Update Channel' : 'Connect Channel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        importProject(createInitialProject());
                        setSettingsOpen(false);
                        showToast('Demo project restored.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1A202F] hover:bg-rose-600/20 border border-[#2A334A] text-slate-300 hover:text-rose-200 flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Demo Scene</span>
                    </button>
                  </div>
                </div>

                {/* LOCK & NESTED CONTROL SUBFOLDER */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <button
                    type="button"
                    onClick={() => setLockFolderOpen((v) => !v)}
                    className="w-full flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#F5C542]" />
                      <div>
                        <div className="font-semibold text-white">Lock &amp; Security Controls</div>
                        <div className="text-[11px] text-slate-400">
                          App Lock ({lockConfig.appLockEnabled ? 'ON' : 'OFF'}) · Profile Lock (
                          {lockConfig.profileLockEnabled ? 'ON' : 'OFF'}) · Control Subfolder
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] text-[#F5C542] font-medium">
                      {lockFolderOpen ? 'Collapse' : 'Expand'}
                    </span>
                  </button>

                  {lockFolderOpen && (
                    <div className="pt-3 border-t border-[#1D2537] space-y-4">
                      {/* 1. Lock Your App & 2. Lock Your Profile */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg bg-[#090D14] border border-[#222B3F] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white">1. Lock Your App</span>
                            <span
                              className={`text-[10px] font-medium ${
                                lockConfig.appLockEnabled ? 'text-emerald-300' : 'text-slate-400'
                              }`}
                            >
                              {lockConfig.appLockEnabled ? 'Locked' : 'Unlocked'}
                            </span>
                          </div>
                          <input
                            type="password"
                            value={appPassDraft}
                            onChange={(e) => setAppPassDraft(e.target.value)}
                            placeholder="Set App Password (min 4 chars)"
                            className="w-full bg-[#06090F] border border-[#252E44] rounded px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                          />
                          <input
                            type="password"
                            value={appPassConfirm}
                            onChange={(e) => setAppPassConfirm(e.target.value)}
                            placeholder="Confirm App Password"
                            className="w-full bg-[#06090F] border border-[#252E44] rounded px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                          />
                          <div className="flex items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={async () => {
                                if (appPassDraft.trim().length < 4) {
                                  showToast('App Lock password must be at least 4 characters.');
                                  return;
                                }
                                if (appPassDraft !== appPassConfirm) {
                                  showToast('App Lock passwords do not match.');
                                  return;
                                }
                                const hashed = await hashLockPassword(appPassDraft.trim());
                                setLockConfig({ appLockEnabled: true, appPasswordHash: hashed });
                                setAppPassDraft('');
                                setAppPassConfirm('');
                                showToast('App Lock saved & enabled cleanly.');
                              }}
                              className="flex-1 py-1.5 rounded bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold whitespace-nowrap"
                            >
                              {lockConfig.appLockEnabled ? 'Update App Lock' : 'Enable App Lock'}
                            </button>
                            {lockConfig.appLockEnabled && (
                              <button
                                type="button"
                                onClick={() => setAppLocked(true, false)}
                                className="px-2.5 py-1.5 rounded bg-[#182032] hover:bg-[#212B42] border border-[#2C3752] text-slate-200 font-medium whitespace-nowrap"
                              >
                                Lock Now
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="p-3 rounded-lg bg-[#090D14] border border-[#222B3F] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white">2. Lock Your Profile</span>
                            <span
                              className={`text-[10px] font-medium ${
                                lockConfig.profileLockEnabled ? 'text-emerald-300' : 'text-slate-400'
                              }`}
                            >
                              {lockConfig.profileLockEnabled ? 'Locked' : 'Unlocked'}
                            </span>
                          </div>
                          <input
                            type="password"
                            value={profilePassDraft}
                            onChange={(e) => setProfilePassDraft(e.target.value)}
                            placeholder="Set Profile Password (min 4 chars)"
                            className="w-full bg-[#06090F] border border-[#252E44] rounded px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                          />
                          <input
                            type="password"
                            value={profilePassConfirm}
                            onChange={(e) => setProfilePassConfirm(e.target.value)}
                            placeholder="Confirm Profile Password"
                            className="w-full bg-[#06090F] border border-[#252E44] rounded px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (profilePassDraft.trim().length < 4) {
                                showToast('Profile Lock password must be at least 4 characters.');
                                return;
                              }
                              if (profilePassDraft !== profilePassConfirm) {
                                showToast('Profile Lock passwords do not match.');
                                return;
                              }
                              const hashed = await hashLockPassword(profilePassDraft.trim());
                              setLockConfig({
                                profileLockEnabled: true,
                                profilePasswordHash: hashed,
                              });
                              setProfilePassDraft('');
                              setProfilePassConfirm('');
                              showToast('Profile Lock enabled for Profile & Create Project.');
                            }}
                            className="w-full py-1.5 rounded bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold whitespace-nowrap"
                          >
                            {lockConfig.profileLockEnabled
                              ? 'Update Profile Lock'
                              : 'Enable Profile Lock'}
                          </button>
                        </div>
                      </div>

                      {/* 3. Delete / Remove Lock */}
                      {(lockConfig.appLockEnabled || lockConfig.profileLockEnabled) && (
                        <div className="p-3 rounded-lg bg-[#090D14] border border-rose-500/25 space-y-2">
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            <Unlock className="w-3.5 h-3.5 text-rose-300" />
                            <span>3. Delete / Remove Lock</span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Verify current password to remove a lock completely so the app/profile opens directly without blocking you.
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={removeLockTarget}
                              onChange={(e) =>
                                setRemoveLockTarget(
                                  e.target.value === 'profile' ? 'profile' : 'app'
                                )
                              }
                              className="bg-[#06090F] border border-[#252E44] rounded px-2.5 py-1.5 text-white outline-none"
                            >
                              {lockConfig.appLockEnabled && <option value="app">Remove App Lock</option>}
                              {lockConfig.profileLockEnabled && (
                                <option value="profile">Remove Profile Lock</option>
                              )}
                            </select>
                            <input
                              type="password"
                              value={removeVerifyPass}
                              onChange={(e) => setRemoveVerifyPass(e.target.value)}
                              placeholder="Enter current lock password..."
                              className="flex-1 min-w-[160px] bg-[#06090F] border border-[#252E44] rounded px-2.5 py-1.5 text-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const targetHash =
                                  removeLockTarget === 'app'
                                    ? lockConfig.appPasswordHash
                                    : lockConfig.profilePasswordHash;
                                const valid = await verifyLockPassword(removeVerifyPass, targetHash);
                                if (!valid) {
                                  showToast('Current password did not match.');
                                  return;
                                }
                                clearLockTarget(removeLockTarget);
                                setRemoveVerifyPass('');
                                showToast(
                                  `${removeLockTarget === 'app' ? 'App' : 'Profile'} lock deleted.`
                                );
                              }}
                              className="px-3 py-1.5 rounded bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200 font-semibold whitespace-nowrap"
                            >
                              Delete Lock
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Nested Control Subfolder */}
                      <div className="p-3 rounded-lg bg-[#090D14] border border-[#222B3F] space-y-3">
                        <button
                          type="button"
                          onClick={() => setControlFolderOpen((v) => !v)}
                          className="w-full flex items-center justify-between text-left"
                        >
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Control Subfolder (Display, IP &amp; Device)</span>
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {controlFolderOpen ? 'Hide' : 'Open'}
                          </span>
                        </button>

                        {controlFolderOpen && (
                          <div className="pt-2 border-t border-[#1C2334] space-y-3">
                            <label className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-slate-200 font-medium">
                                  Auto-Change Display Name Every Second
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  Fun 1-second local display style preview on your own creator name only.
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                checked={deviceControlConfig.autoRotateDisplayName}
                                onChange={(e) =>
                                  updateDeviceControlConfig({
                                    autoRotateDisplayName: e.target.checked,
                                  })
                                }
                                className="accent-[#D4AF37] w-4 h-4 shrink-0"
                              />
                            </label>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <label className="block space-y-1">
                                <span className="text-[11px] text-slate-400">
                                  IP Address (Read-Only · Non-Editable)
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={deviceControlConfig.ipAddress}
                                  className="w-full bg-[#06090F] border border-[#1E2638] rounded px-2.5 py-1.5 font-mono text-cyan-300 cursor-not-allowed outline-none"
                                />
                              </label>
                              <div className="space-y-1">
                                <span className="text-[11px] text-slate-400">Mobile Device Name</span>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={deviceNameDraft}
                                    onChange={(e) => setDeviceNameDraft(e.target.value)}
                                    placeholder="e.g. Pixel 8 Pro / Galaxy S24"
                                    className="flex-1 bg-[#06090F] border border-[#252E44] rounded px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateDeviceControlConfig({
                                        mobileDeviceName:
                                          deviceNameDraft.trim() || 'Dark Create Device',
                                      });
                                      showToast('Mobile device name updated.');
                                    }}
                                    className="px-2.5 py-1.5 rounded bg-[#182032] hover:bg-[#232F49] border border-[#2D3A57] text-slate-200 font-medium whitespace-nowrap"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Bottom Subtle Semi-Transparent Admin Lock Button */}
                            <div className="pt-2 border-t border-[#181E2D] flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setSettingsOpen(false);
                                  setAdminFileOpen(true);
                                }}
                                title="Open Password-Protected Admin File"
                                className="px-2.5 py-1 rounded border border-[#2B344D]/50 text-[11px] text-slate-400 flex items-center gap-1.5 opacity-35 hover:opacity-100 hover:border-[#D4AF37]/50 hover:text-[#F5C542] transition-opacity"
                              >
                                <FolderLock className="w-3 h-3" />
                                <span>Admin Lock</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 1B. TWO-STEP VERIFICATION (2FA) */}
            {activeFolder === 'two_factor' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-sm font-semibold text-white">Two-Step Verification (2FA)</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Bind a secondary recovery email (different from your primary email) and verify identity with 2 ID photos.
                  </p>
                </div>

                {/* Add Recovery Email */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <Mail className="w-4 h-4 text-[#F5C542]" />
                        <span>Add Recovery Email</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Primary Email: <span className="text-slate-200">{creatorProfile.email}</span>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        twoFactorConfig.recoveryEmailVerified
                          ? 'text-emerald-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {twoFactorConfig.recoveryEmailVerified
                        ? `Verified: ${twoFactorConfig.recoveryEmail}`
                        : 'Not Bound Yet'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="email"
                      value={recoveryEmailDraft}
                      onChange={(e) => setRecoveryEmailDraft(e.target.value)}
                      placeholder="Enter secondary recovery email..."
                      className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                    />
                    <input
                      type="password"
                      value={recoveryPasswordDraft}
                      onChange={(e) => setRecoveryPasswordDraft(e.target.value)}
                      placeholder="Enter account password (min 6 chars)..."
                      className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      Both recovery Email and Password are required to dispatch the verification code to Email.
                    </span>
                    <button
                      type="button"
                      disabled={recoveryBusy}
                      onClick={async () => {
                        const clean = recoveryEmailDraft.trim().toLowerCase();
                        const cleanPass = recoveryPasswordDraft.trim();
                        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
                          showToast('Enter a valid recovery email address.');
                          return;
                        }
                        if (cleanPass.length < 6) {
                          setRecoveryOtpError('Enter both Email and Password (minimum 6 characters) to send the verification code.');
                          showToast('Password (min 6 characters) is required.');
                          return;
                        }
                        if (clean === creatorProfile.email.trim().toLowerCase()) {
                          showToast('Recovery email must be different from your primary account email.');
                          return;
                        }
                        setRecoveryOtpError(null);
                        setRecoveryBusy(true);
                        try {
                          const res = await fetch(resolveApiUrl('/api/auth/otp/send'), {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              email: clean,
                              password: cleanPass,
                              purpose: 'bind_recovery',
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok) {
                            setRecoveryOtpError(data.error || 'Could not send verification code to email.');
                            showToast(data.error || 'Could not send verification code.');
                            return;
                          }
                          setRecoveryOtpSentTo(clean);
                          setRecoveryDispatchReceipt(data.dispatchReceiptId || null);
                          setRecoveryCooldownSec(30);
                          if (data.previewOtp) {
                            issueEmailOtpNotification({
                              email: clean,
                              otpCode: data.previewOtp,
                              purpose: 'bind_recovery',
                              createdAt: data.createdAt,
                              expiresAtMs: data.expiresAtMs,
                            });
                          }
                          showToast(
                            data.emailDispatchMessage ||
                              `Sent 6-digit verification code to email ${data.maskedEmail || clean}.`
                          );
                        } catch {
                          setRecoveryOtpError('Network error sending verification code to email.');
                        } finally {
                          setRecoveryBusy(false);
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold whitespace-nowrap"
                    >
                      {recoveryBusy ? 'Dispatching to Email...' : 'Send Code to Email'}
                    </button>
                  </div>

                  {recoveryOtpError && (
                    <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/35 text-[11px] text-rose-200">
                      {recoveryOtpError}
                    </div>
                  )}

                  {recoveryOtpSentTo && (
                    <div className="p-3 rounded-lg bg-[#090D14] border border-[#222B3F] space-y-2">
                      <div className="text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div>
                            6-digit verification code dispatched to email{' '}
                            <strong className="text-white">{recoveryOtpSentTo}</strong>.
                          </div>
                          {recoveryDispatchReceipt && (
                            <div className="text-[10px] text-cyan-300 mt-0.5">
                              Email Dispatch Receipt: {recoveryDispatchReceipt}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={recoveryBusy || recoveryCooldownSec > 0}
                          onClick={async () => {
                            if (!recoveryOtpSentTo) return;
                            setRecoveryOtpError(null);
                            setRecoveryBusy(true);
                            try {
                              const res = await fetch(resolveApiUrl('/api/auth/otp/send'), {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  email: recoveryOtpSentTo,
                                  password: recoveryPasswordDraft.trim(),
                                  purpose: 'bind_recovery',
                                }),
                              });
                              const data = await res.json();
                              if (!res.ok) {
                                setRecoveryOtpError(data.error || 'Could not resend verification code.');
                                return;
                              }
                              setRecoveryDispatchReceipt(data.dispatchReceiptId || null);
                              setRecoveryCooldownSec(30);
                              if (data.previewOtp) {
                                issueEmailOtpNotification({
                                  email: recoveryOtpSentTo,
                                  otpCode: data.previewOtp,
                                  purpose: 'bind_recovery',
                                  createdAt: data.createdAt,
                                  expiresAtMs: data.expiresAtMs,
                                });
                              }
                              showToast('Resent verification code to email.');
                            } catch {
                              setRecoveryOtpError('Network error resending verification code.');
                            } finally {
                              setRecoveryBusy(false);
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-[#182032] hover:bg-[#232F48] disabled:opacity-50 text-[10px] text-[#F5C542] font-semibold"
                        >
                          {recoveryCooldownSec > 0
                            ? `Resend to Email (${recoveryCooldownSec}s)`
                            : 'Resend to Email'}
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={recoveryOtpCode}
                          onChange={(e) => setRecoveryOtpCode(e.target.value)}
                          placeholder="Enter 6-digit email verification code"
                          className="flex-1 bg-[#06090F] border border-[#252E44] rounded px-3 py-1.5 font-mono text-white outline-none focus:border-[#D4AF37]"
                        />
                        <button
                          type="button"
                          disabled={recoveryBusy}
                          onClick={async () => {
                            setRecoveryOtpError(null);
                            setRecoveryBusy(true);
                            try {
                              const res = await fetch(resolveApiUrl('/api/auth/otp/verify'), {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  email: recoveryOtpSentTo,
                                  password: recoveryPasswordDraft.trim(),
                                  purpose: 'bind_recovery',
                                  code: recoveryOtpCode.trim(),
                                }),
                              });
                              const data = await res.json();
                              if (!res.ok) {
                                setRecoveryOtpError(
                                  data.error || 'Invalid verification code or password. Please check and try again.'
                                );
                                return;
                              }
                              updateTwoFactorConfig({
                                recoveryEmail: recoveryOtpSentTo,
                                recoveryEmailVerified: true,
                                recoveryVerifiedAt: new Date().toISOString(),
                              });
                              await markEmailVerifiedState(recoveryOtpSentTo, 'bind_recovery');
                              setRecoveryOtpSentTo(null);
                              setRecoveryDispatchReceipt(null);
                              setRecoveryOtpCode('');
                              setRecoveryPasswordDraft('');
                              setRecoveryCooldownSec(0);
                              showToast('Recovery email & password verified and saved!');
                            } catch {
                              setRecoveryOtpError('Network error verifying email code.');
                            } finally {
                              setRecoveryBusy(false);
                            }
                          }}
                          className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap"
                        >
                          Verify Email Code
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* ID Document Verification (Open File -> Select 2 Photos) */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white">
                        ID Document Verification (2 Photos Required)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Select Front &amp; Back ID document photos from your device for Admin review.
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-semibold uppercase ${
                        twoFactorConfig.idVerificationStatus === 'verified'
                          ? 'text-emerald-300'
                          : twoFactorConfig.idVerificationStatus === 'pending'
                          ? 'text-[#F5C542]'
                          : 'text-slate-400'
                      }`}
                    >
                      Status: {twoFactorConfig.idVerificationStatus}
                    </span>
                  </div>

                  <input
                    ref={idFileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []).slice(0, 2);
                      e.target.value = '';
                      if (files.length === 0) return;

                      const readFile = (file: File): Promise<VerificationPhotoEntry> =>
                        new Promise((resolve, reject) => {
                          const reader = new FileReader();
                          reader.onload = () =>
                            resolve({
                              id: `id_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                              name: file.name,
                              type: file.type,
                              size: file.size,
                              dataUrl: String(reader.result || ''),
                            });
                          reader.onerror = () => reject(new Error('Could not read selected file.'));
                          reader.readAsDataURL(file);
                        });

                      try {
                        const entries = await Promise.all(files.map(readFile));
                        const validation = securityGuardService.validateVerificationPhotos(entries);
                        setIdPhotoNotice(validation.message);
                        if (!validation.valid) {
                          showToast(validation.message);
                          return;
                        }
                        const savedPhotos: IdPhotoRecord[] = entries.map((p, idx) => ({
                          id: p.id,
                          name: p.name,
                          side: idx === 0 ? 'front' : 'back',
                          dataUrl: p.dataUrl,
                          uploadedAt: new Date().toISOString(),
                        }));
                        updateTwoFactorConfig({
                          idPhotos: savedPhotos,
                          idVerificationStatus: 'pending',
                        });
                        showToast('2 ID verification photos submitted for Admin review.');
                      } catch {
                        showToast('Failed to read verification photos.');
                      }
                    }}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => idFileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-lg bg-[#1A2133] hover:bg-[#242E46] border border-[#2D3957] text-white font-semibold flex items-center gap-1.5"
                    >
                      <ImagePlus className="w-4 h-4 text-[#F5C542]" />
                      <span>Open File · Select 2 Photos</span>
                    </button>
                    {twoFactorConfig.idPhotos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          updateTwoFactorConfig({
                            idPhotos: [],
                            idVerificationStatus: 'unverified',
                          });
                          setIdPhotoNotice(null);
                          showToast('Cleared ID photos.');
                        }}
                        className="px-3 py-2 rounded-lg bg-[#141926] border border-[#263047] text-slate-300 hover:text-white"
                      >
                        Clear Photos
                      </button>
                    )}
                  </div>

                  {idPhotoNotice && (
                    <div className="text-[11px] text-slate-300">{idPhotoNotice}</div>
                  )}

                  {twoFactorConfig.idPhotos.length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                      {twoFactorConfig.idPhotos.map((p) => (
                        <div
                          key={p.id}
                          className="p-2 rounded-lg bg-[#090D14] border border-[#222B3E]"
                        >
                          <img
                            src={p.dataUrl}
                            alt={p.name}
                            className="w-full h-24 object-cover rounded"
                          />
                          <div className="text-[10px] text-slate-400 mt-1 truncate">
                            {p.side.toUpperCase()} · {p.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. API KEY & USER AI PROVIDER */}
            {activeFolder === 'api_ai' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-white">API Key, FLAI &amp; User AI Provider</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      FLAI Pool: {flaiMetrics.totalWorkers} Concurrent Workers · {flaiMetrics.totalActiveSeconds}s Active Usage
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      setAiAssistantOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Open FLAI Workspace</span>
                  </button>
                </div>

                {/* Scoped Read-Only Capability Key Generator — starts with 0 keys, persistent corner + */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white">
                        Scoped Public Capability Keys ({scopedApiKeys.length})
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Starts empty (0 keys). Keys grant strictly read-only capability access (supported modes &amp; public info)—never private code, drafts, or system internals.
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Generate Scoped Capability Key"
                      onClick={() => {
                        const created = generateScopedApiKey(newKeyLabel);
                        setNewKeyLabel('');
                        showToast(`Generated key "${created.label}".`);
                      }}
                      className="w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newKeyLabel}
                      onChange={(e) => setNewKeyLabel(e.target.value)}
                      placeholder="Optional key label (e.g. Portfolio Reader)"
                      className="flex-1 bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const created = generateScopedApiKey(newKeyLabel);
                        setNewKeyLabel('');
                        showToast(`Generated key "${created.label}".`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1A2234] hover:bg-[#232D44] border border-[#2C3752] text-slate-200 font-medium whitespace-nowrap"
                    >
                      Create Key
                    </button>
                  </div>

                  {scopedApiKeys.length === 0 ? (
                    <div className="p-3 rounded-lg bg-[#090D14] border border-[#1E2538] text-[11px] text-slate-400">
                      0 capability keys generated yet. Click the <strong className="text-white">+</strong> button in the corner whenever you want to create one.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {scopedApiKeys.map((k) => (
                        <div
                          key={k.id}
                          className="p-2.5 rounded-lg bg-[#090D14] border border-[#222B3F] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-white truncate">
                              {k.label} · <span className="text-[10px] text-emerald-300">Read-Only Public Capabilities</span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-400 truncate">
                              {k.token}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const payload = flaiConnectorService.getPublicCapabilities(
                                  k,
                                  creatorProfile,
                                  storeCatalog
                                );
                                markScopedApiKeyTested(k.id);
                                setTestedOutput(JSON.stringify(payload, null, 2));
                              }}
                              className="px-2.5 py-1 rounded bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-500/40 text-cyan-200 text-[11px] font-medium whitespace-nowrap"
                            >
                              Test Scoped Read
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyText(k.token, 'capability key')}
                              className="p-1.5 rounded bg-[#161C2B] hover:bg-[#222A3D] text-slate-300"
                              title="Copy Key"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => revokeScopedApiKey(k.id)}
                              className="p-1.5 rounded bg-[#161C2B] hover:bg-rose-600/25 text-slate-400 hover:text-rose-300"
                              title="Revoke Key"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {testedOutput && (
                    <pre className="p-3 rounded-lg bg-[#070A10] border border-cyan-500/30 text-[11px] font-mono text-cyan-200 max-h-44 overflow-auto">
                      {testedOutput}
                    </pre>
                  )}
                </div>

                {/* User AI Provider (Profile-Scoped) */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white">User AI Provider (Profile-Scoped)</div>
                      <p className="text-[11px] text-slate-400">
                        Builds apps, 3D games &amp; imports models strictly inside <strong className="text-white">{creatorProfile.name}</strong>’s own profile. Cannot touch other users or Security Guard core.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={userAiProvider.enabled}
                      onChange={(e) => updateUserAiProvider({ enabled: e.target.checked })}
                      className="accent-indigo-500 w-4 h-4 shrink-0"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateUserAiProvider({ providerMode: 'flai_gemini' })}
                      className={`py-2 px-3 rounded-lg border text-left ${
                        userAiProvider.providerMode === 'flai_gemini'
                          ? 'bg-indigo-600/20 border-indigo-500 text-white'
                          : 'bg-[#141A27] border-[#252E44] text-slate-400'
                      }`}
                    >
                      <div className="font-semibold">FLAI Server Gemini Core</div>
                      <div className="text-[10px] text-slate-400">Managed server-side Secrets</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateUserAiProvider({ providerMode: 'custom_agent' })}
                      className={`py-2 px-3 rounded-lg border text-left ${
                        userAiProvider.providerMode === 'custom_agent'
                          ? 'bg-indigo-600/20 border-indigo-500 text-white'
                          : 'bg-[#141A27] border-[#252E44] text-slate-400'
                      }`}
                    >
                      <div className="font-semibold">Profile HTTPS AI Agent</div>
                      <div className="text-[10px] text-slate-400">SSRF-validated own endpoint</div>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={agentNameDraft}
                      onChange={(e) => setAgentNameDraft(e.target.value)}
                      placeholder="Agent Display Name"
                      className="bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-white outline-none"
                    />
                    <input
                      type="url"
                      value={endpointDraft}
                      onChange={(e) => setEndpointDraft(e.target.value)}
                      disabled={userAiProvider.providerMode === 'flai_gemini'}
                      placeholder={
                        userAiProvider.providerMode === 'flai_gemini'
                          ? 'Using server-managed Secrets'
                          : 'https://your-agent.example.com/flai'
                      }
                      className="bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-white outline-none disabled:opacity-50"
                    />
                  </div>
                  <input
                    type="text"
                    value={roleDraft}
                    onChange={(e) => setRoleDraft(e.target.value)}
                    placeholder="AI Role / Instructions inside your profile"
                    className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-white outline-none"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Scope Lock: Own Profile Only</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (userAiProvider.providerMode === 'custom_agent' && endpointDraft.trim()) {
                          const check = securityGuardService.validateExternalUrl(endpointDraft);
                          if (!check.allowed) {
                            showToast(check.reason || 'Blocked invalid endpoint URL.');
                            return;
                          }
                        }
                        updateUserAiProvider({
                          agentName: agentNameDraft.trim() || 'Creator Studio Assistant',
                          endpointUrl: endpointDraft.trim(),
                          modelRole: roleDraft.trim(),
                        });
                        showToast('Saved profile-scoped AI provider.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold whitespace-nowrap"
                    >
                      Save AI Provider
                    </button>
                  </div>
                </div>

                {/* Scoped Share URL & Usage Monitor */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Scoped Share URL (darkcreate.netlify.app)</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        Select What Are Sharing &amp; inspect active AI usage time ({flaiMetrics.totalActiveSeconds}s).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const created = generateScopedShareSession(
                          shareChecks,
                          flaiMetrics.totalActiveSeconds
                        );
                        showToast(`Generated share URL: ${created.url}`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap"
                    >
                      Generate Share URL
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        ['avatar', 'Profile Photo'],
                        ['bio', 'Public Bio'],
                        ['capabilities', 'Capabilities'],
                        ['aiContext', 'AI Task Context'],
                      ] as [keyof typeof shareChecks, string][]
                    ).map(([k, lbl]) => (
                      <label
                        key={k}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141A27] border border-[#232D42] text-slate-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={shareChecks[k]}
                          onChange={(e) =>
                            setShareChecks((prev) => ({ ...prev, [k]: e.target.checked }))
                          }
                          className="accent-emerald-500"
                        />
                        <span>{lbl}</span>
                      </label>
                    ))}
                  </div>

                  {scopedShareSession && (
                    <div className="p-3 rounded-lg bg-[#090D14] border border-[#222B3F] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-emerald-300 truncate">
                          {scopedShareSession.url}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(scopedShareSession.url, 'share URL')}
                          className="px-2 py-1 rounded bg-[#161C2B] text-slate-200 text-[11px] flex items-center gap-1 shrink-0"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        What Are Sharing:{' '}
                        {Object.entries(scopedShareSession.sharedItems)
                          .filter(([, v]) => v)
                          .map(([k]) => k)
                          .join(', ') || 'None'}
                        {' · '}
                        AI Active Usage: {scopedShareSession.aiUsageSeconds}s · Admin Monitor Ready
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. INFORMATION */}
            {activeFolder === 'information' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-white">App Information &amp; Terms</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      FireScript building guidelines and Terms and Conditions — Dark Create.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      setGuidelineOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-200 font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Open FireScript Guideline</span>
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-4">
                  <div className="space-y-1.5 pb-3 border-b border-[#1E2638]">
                    <div className="text-xs font-semibold text-white">
                      {DARK_CREATE_TERMS_META.title}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      <strong className="text-slate-200">Effective Date:</strong>{' '}
                      {DARK_CREATE_TERMS_META.effectiveDate} ·{' '}
                      <strong className="text-slate-200">Platform:</strong>{' '}
                      {DARK_CREATE_TERMS_META.platform}
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {DARK_CREATE_TERMS_META.welcome}
                    </p>
                  </div>

                  <div className="space-y-4 text-slate-300 leading-relaxed">
                    {DARK_CREATE_TERMS_SECTIONS.map((sec) => (
                      <div key={sec.title} className="space-y-1.5">
                        <div className="font-semibold text-white">{sec.title}</div>
                        {sec.intro && <p className="text-slate-300">{sec.intro}</p>}
                        {sec.body && <p className="text-slate-300">{sec.body}</p>}
                        {sec.items && sec.items.length > 0 && (
                          <ul className="space-y-1 pl-4 list-disc marker:text-blue-400">
                            {sec.items.map((item) => (
                              <li key={item.label}>
                                <strong className="text-slate-100">{item.label}:</strong>{' '}
                                <span className="text-slate-300">{item.detail}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4. RESOURCES */}
            {activeFolder === 'resources' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-sm font-semibold text-white">Audio, 3D Resources &amp; Asset Controls</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Disable 3D Resources anytime on low-end mobile devices to pause 3D mesh/material overhead cleanly.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="font-medium text-white">Sound Enable</div>
                        <div className="text-[11px] text-slate-400">
                          Master audio &amp; SFX playback during Play Mode
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.audioEnabled}
                      onChange={(e) => {
                        audioService.setEnabled(e.target.checked);
                        updateEngineSettings({ audioEnabled: e.target.checked });
                      }}
                      className="accent-emerald-500 w-4 h-4"
                    />
                  </div>

                  <label className="block">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>Master Volume</span>
                      <span className="tabular-nums">{volumePct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={volumePct}
                      onChange={(e) => {
                        const normalized = parseInt(e.target.value, 10) / 100;
                        audioService.setMasterVolume(normalized);
                        updateEngineSettings({ masterVolume: normalized });
                      }}
                      className="w-full accent-blue-500"
                    />
                  </label>

                  <div className="pt-3 border-t border-[#1D2537] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Box className="w-4 h-4 text-blue-400" />
                      <div>
                        <div className="font-medium text-white">3D Resources Enable</div>
                        <div className="text-[11px] text-slate-400">
                          {resources3DEnabled
                            ? '3D meshes, mirrors, lights, and weather are active.'
                            : '3D resources removed from active viewport to eliminate lag.'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextVal = !resources3DEnabled;
                        updateEngineSettings({ resources3DEnabled: nextVal });
                        showToast(
                          nextVal
                            ? '3D Resources enabled and restored.'
                            : '3D Resources disabled to boost low-end performance.'
                        );
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap border ${
                        resources3DEnabled
                          ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                          : 'bg-amber-600/20 border-amber-500 text-amber-200'
                      }`}
                    >
                      {resources3DEnabled ? 'Enabled (ON)' : 'Disabled (OFF)'}
                    </button>
                  </div>

                  <div className="pt-3 border-t border-[#1D2537] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-white">Unknown / Unverified Resource Policy</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {quarantinedItems.length} quarantined item(s) detected by Security Guard
                      </div>
                    </div>
                    <select
                      value={unknownResourcePolicy}
                      onChange={(e) =>
                        updateEngineSettings({
                          unknownResourcePolicy: e.target.value === 'warn' ? 'warn' : 'quarantine',
                        })
                      }
                      className="bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-white outline-none"
                    >
                      <option value="quarantine">Quarantine Automatically</option>
                      <option value="warn">Warn &amp; Log Only</option>
                    </select>
                  </div>
                </div>

                {/* LOD & Culling */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-2.5">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Graphics Quality &amp; Chunk Streaming
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['low', 'medium', 'high'] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => updateEngineSettings({ graphicsQuality: q })}
                        className={`py-2 px-3 rounded-lg border capitalize font-medium ${
                          (settings.graphicsQuality ?? 'high') === q
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#141A27] border-[#252E44] text-slate-400 hover:text-white'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center justify-between pt-1">
                    <span className="text-slate-300">Distance LOD (Level of Detail)</span>
                    <input
                      type="checkbox"
                      checked={settings.lodEnabled ?? true}
                      onChange={(e) => updateEngineSettings({ lodEnabled: e.target.checked })}
                      className="accent-blue-500 w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span className="text-slate-300">Open-World Chunk Streaming</span>
                    <input
                      type="checkbox"
                      checked={settings.chunkStreamingEnabled ?? true}
                      onChange={(e) => updateEngineSettings({ chunkStreamingEnabled: e.target.checked })}
                      className="accent-blue-500 w-4 h-4"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* 5. SECURITY */}
            {activeFolder === 'security' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-white">Security &amp; Store Approval</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      Dedicated Security Guard Score: {lastScanSummary.score}/100 · Status: {lastScanSummary.status.toUpperCase()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      openSecurityGuardModal(null, null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Open Guard Console</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={handleCheckGeneralSecurity}
                    className="p-3 rounded-xl bg-[#0E121B] hover:bg-[#151B29] border border-[#252E44] text-left space-y-1"
                  >
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-blue-400" />
                      <span>Check Security</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Verify boundary shield, scoped keys &amp; provider URLs.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleCheckMyAppSecurity}
                    className="p-3 rounded-xl bg-[#0E121B] hover:bg-[#151B29] border border-[#252E44] text-left space-y-1"
                  >
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-cyan-400" />
                      <span>Check My App Security</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Scan FireScript, sprites, URLs &amp; objects for threats.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleCheckApproval}
                    className="p-3 rounded-xl bg-[#0E121B] hover:bg-[#151B29] border border-[#252E44] text-left space-y-1"
                  >
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Approval</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Run Store publish readiness &amp; compliance checklist.
                    </div>
                  </button>
                </div>

                {securityReport && (
                  <div className="p-3.5 rounded-xl bg-[#090D14] border border-cyan-500/35 text-cyan-100">
                    {securityReport}
                  </div>
                )}

                {approvalResult && (
                  <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        Approval Readiness: {approvalResult.approved ? 'READY FOR STORE' : 'ACTION NEEDED'}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        Checked at {approvalResult.checkedAt}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {approvalResult.checks.map((c) => (
                        <div
                          key={c.label}
                          className="px-3 py-2 rounded-lg bg-[#090D14] border border-[#1E2538] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2">
                            {c.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            )}
                            <span className="font-medium text-white">{c.label}</span>
                          </div>
                          <span className="text-[11px] text-slate-400 text-right">{c.detail}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 6. DARK CREATE COLORS */}
            {activeFolder === 'colors' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-white">Dark Create Colors</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Changes apply strictly to your own local interface &amp; profile card—never altering global colors or other creators.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetDarkCreateColors();
                      showToast('Reset Dark Create colors to Golden defaults.');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1A202F] hover:bg-[#232B3F] border border-[#2A334A] text-slate-300 font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Colors</span>
                  </button>
                </div>

                {/* Live Theme Preview */}
                <div
                  className="p-4 rounded-xl border border-[#D4AF37]/35 flex items-center justify-between gap-3"
                  style={{ backgroundColor: darkCreateColors.profileColor }}
                >
                  <div className="flex items-center gap-3">
                    <DarkCreateLogo size={32} accentColor={darkCreateColors.appNameColor} />
                    <div>
                      <div
                        className="text-sm font-display font-bold"
                        style={{ color: darkCreateColors.appNameColor }}
                      >
                        Dark Create
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: darkCreateColors.nameColor }}>
                        {creatorProfile.name}
                      </div>
                    </div>
                  </div>
                  <span
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#090B10]"
                    style={{ backgroundColor: darkCreateColors.systemColor }}
                  >
                    Local Accent
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ['profileColor', 'Profile Card Color', 'Own profile card only'],
                      ['nameColor', 'Name Color', 'Your own display name only'],
                      ['systemColor', 'System Accent Color', 'Your local workspace UI only'],
                      ['appNameColor', 'App Name Color', 'Default Golden #F5C542 (Local View)'],
                    ] as [keyof typeof darkCreateColors, string, string][]
                  ).map(([field, label, scopeHint]) => (
                    <div
                      key={field}
                      className="p-3 rounded-xl bg-[#0E121B] border border-[#222B3E] flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-medium text-white">{label}</div>
                        <div className="text-[10px] text-slate-400">{scopeHint}</div>
                        <div className="text-[11px] font-mono text-slate-300 mt-0.5">
                          {darkCreateColors[field]}
                        </div>
                      </div>
                      <input
                        type="color"
                        value={darkCreateColors[field]}
                        onChange={(e) => updateDarkCreateColors({ [field]: e.target.value })}
                        className="w-10 h-8 rounded cursor-pointer bg-transparent border-0"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7. HELP (DIRECT USER SUPPORT CHAT + ADMIN-CONFIGURED GMAIL & OFFICIAL SOCIAL LINKS) */}
            {activeFolder === 'help' && (
              <div className="flex flex-col space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4 text-[#F5C542]" />
                    <span>Help Chat &amp; Support Channels</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Message Dark Create Support directly. Pin important replies to the top; double-tap any pinned message to unpin it.
                  </p>
                </div>

                {/* Pinned Message Banner (Double-tap / Double-click to Unpin) */}
                {pinnedHelpMsg && (
                  <div
                    onDoubleClick={() => {
                      unpinHelpMessage(pinnedHelpMsg.id);
                      showToast('Pinned message unpinned.');
                    }}
                    onTouchEnd={() => handlePinnedTap(pinnedHelpMsg.id)}
                    title="Double-tap or double-click to unpin"
                    className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 cursor-pointer select-none space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-amber-200 flex items-center gap-1.5">
                        <Pin className="w-3.5 h-3.5 text-amber-300" />
                        <span>Pinned by {pinnedHelpMsg.authorName} · Double-tap to Unpin</span>
                      </span>
                      <span className="text-slate-400 tabular-nums">{pinnedHelpMsg.createdAt}</span>
                    </div>
                    <p className="text-xs text-white">{pinnedHelpMsg.text}</p>
                  </div>
                )}

                {/* Messages List */}
                <div className="min-h-[200px] max-h-[260px] overflow-y-auto p-3 rounded-xl bg-[#090D14] border border-[#222B3E] space-y-2">
                  {helpMessages.map((msg) => (
                    <div
                      key={msg.id}
                      onDoubleClick={() => {
                        if (msg.pinned) {
                          unpinHelpMessage(msg.id);
                          showToast('Pinned message unpinned.');
                        }
                      }}
                      onTouchEnd={() => {
                        if (msg.pinned) handlePinnedTap(msg.id);
                      }}
                      className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                        msg.pinned
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : msg.sender === 'admin'
                          ? 'bg-[#121B2B] border-[#253552]'
                          : 'bg-[#151924] border-[#242C3D]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {msg.authorName}
                          <span className="text-[10px] font-normal text-slate-400 ml-1.5 tabular-nums">
                            {msg.createdAt}
                            {msg.checkedByAdmin ? ' · Checked by Admin' : ''}
                          </span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {msg.pinned ? (
                            <span className="text-[10px] text-amber-300 font-medium">
                              Pinned (2x tap unpin)
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                pinHelpMessage(msg.id);
                                showToast('Message pinned to top.');
                              }}
                              className="px-2 py-0.5 rounded bg-[#1D2436] hover:bg-[#27314A] text-slate-300 text-[10px] flex items-center gap-1"
                            >
                              <Pin className="w-2.5 h-2.5" />
                              <span>Pin</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-slate-200 leading-relaxed">{msg.text}</p>
                    </div>
                  ))}
                </div>

                {/* User Chat Composer (No Admin controls here) */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!helpInput.trim()) return;
                    sendHelpMessage(helpInput, 'creator');
                    setHelpInput('');
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={helpInput}
                    onChange={(e) => setHelpInput(e.target.value)}
                    placeholder="Message Dark Create Support..."
                    className="flex-1 bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold whitespace-nowrap"
                  >
                    Send
                  </button>
                </form>

                {/* Help Gmail & Official Social Channels */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#F5C542]" />
                        <span>Support Gmail</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {adminSupportConfig.supportGmail
                          ? adminSupportConfig.supportGmail
                          : 'Not configured by Admin yet.'}
                      </div>
                    </div>
                    {adminSupportConfig.supportGmail ? (
                      <a
                        href={`mailto:${encodeURIComponent(adminSupportConfig.supportGmail)}?subject=${encodeURIComponent('Dark Create Support Request')}`}
                        className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/45 text-[#F5C542] font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Help Gmail</span>
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        Admin will set Support Gmail shortly
                      </span>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[#1D2537] space-y-2">
                    <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Official Social Channels
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          ['instagram', 'Instagram'],
                          ['youtube', 'YouTube'],
                          ['facebook', 'Facebook'],
                          ['twitter', 'Twitter / X'],
                          ['fism', 'FISM (Flame Integrative Social Media)'],
                        ] as [keyof typeof adminSupportConfig.socials, string][]
                      ).map(([key, label]) => {
                        const rawUrl = adminSupportConfig.socials[key]?.trim();
                        const urlValid =
                          rawUrl && securityGuardService.validateExternalUrl(rawUrl).allowed
                            ? rawUrl
                            : '';
                        return (
                          <div
                            key={key}
                            className="px-3 py-2 rounded-lg bg-[#090D14] border border-[#1E2538] flex items-center justify-between gap-2"
                          >
                            <span className="text-slate-200 font-medium truncate">{label}</span>
                            {urlValid ? (
                              <a
                                href={urlValid}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded bg-[#182032] hover:bg-[#232F49] text-[#F5C542] text-[11px] font-semibold flex items-center gap-1 shrink-0"
                              >
                                <span>Open</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-[10px] text-slate-500 shrink-0">Not set</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 9. PAYOUT INFORMATION (PhonePe & PayPal ONLY, Save Once -> Edit Mode, $100 Min Withdraw) */}
            {activeFolder === 'payout' &&
              (() => {
                const walletTotals = computeTotalPlatformEarningsUsd({
                  adStatsById,
                  dailyGameAppEarnings,
                  platformAds,
                  registeredAdTargets,
                  referralState,
                });
                const deducted = Math.max(0, Number(walletDeductedUsd) || 0);
                const availableBalance = Math.max(0, walletTotals.grossTotalUsd - deducted);

                const handleSavePayoutDetails = (e: React.FormEvent) => {
                  e.preventDefault();
                  setPayoutFormError(null);
                  const res = savePayoutInfo({
                    method: payoutMethodDraft,
                    phonePeFullName: phonePeFullNameDraft,
                    phonePeNumber: phonePeNumberDraft,
                    phonePeUpiId: phonePeUpiIdDraft,
                    phonePeNote: phonePeNoteDraft,
                    paypalHolderName: paypalHolderNameDraft,
                    paypalEmail: paypalEmailDraft,
                  });
                  if (!res.ok) {
                    setPayoutFormError(res.error || 'Please check your payout details.');
                    return;
                  }
                  setPayoutEditing(false);
                  showToast('Payout details saved permanently. Switched to read-only Edit Mode.');
                };

                const handleWithdrawSubmit = (e: React.FormEvent) => {
                  e.preventDefault();
                  setWithdrawFeedback(null);
                  const parsed = Number(withdrawAmountInput);
                  if (!Number.isFinite(parsed) || parsed < MIN_WITHDRAWAL_USD) {
                    setWithdrawFeedback({
                      type: 'err',
                      text: 'Minimum withdrawal amount is $100.',
                    });
                    return;
                  }
                  const res = requestWithdrawal(parsed);
                  if (!res.ok) {
                    setWithdrawFeedback({
                      type: 'err',
                      text: res.error || 'Could not process withdrawal request.',
                    });
                    return;
                  }
                  setWithdrawAmountInput('');
                  setWithdrawFeedback({
                    type: 'ok',
                    text: `Withdrawal request for $${res.request!.amountUsd.toFixed(
                      2
                    )} submitted! Balance has been deducted and sent to the Admin Earning Notification queue.`,
                  });
                  showToast(`Withdrawal request of $${res.request!.amountUsd.toFixed(2)} submitted.`);
                };

                return (
                  <div className="space-y-5">
                    <div>
                      <h4 className="text-sm font-semibold text-white">
                        Payout Information &amp; Withdraw
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Configure your PhonePe or PayPal payout account once, switch to Edit Mode anytime, and request withdrawals ($100 minimum).
                      </p>
                    </div>

                    {/* Wallet Balance Overview */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
                      <div className="p-3.5 rounded-xl bg-[#0E121B] border border-[#222B3E]">
                        <div className="text-[10px] uppercase text-slate-400">Gross Earned</div>
                        <div className="text-base font-bold text-[#F5C542] mt-0.5">
                          {formatUsd(walletTotals.grossTotalUsd)}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#0E121B] border border-[#222B3E]">
                        <div className="text-[10px] uppercase text-slate-400">
                          Deducted / Pending
                        </div>
                        <div className="text-base font-bold text-slate-200 mt-0.5">
                          {formatUsd(deducted)}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#0E121B] border border-emerald-500/35">
                        <div className="text-[10px] uppercase text-emerald-300">
                          Available Wallet Balance
                        </div>
                        <div className="text-lg font-bold text-emerald-300 mt-0.5">
                          {formatUsd(availableBalance)}
                        </div>
                      </div>
                    </div>

                    {/* Payout Account Details (Save Once -> Read-Only Edit Mode) */}
                    <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Wallet className="w-4 h-4 text-[#F5C542]" />
                          <span className="font-semibold text-white">
                            Saved Payout Account (PhonePe / PayPal)
                          </span>
                        </div>
                        {payoutInfo.saved && !payoutEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayoutEditing(true);
                              setPayoutFormError(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#1A2134] hover:bg-[#232D46] border border-[#2F3B58] text-slate-200 text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#F5C542]" />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>

                      {payoutInfo.saved && !payoutEditing ? (
                        <div className="p-3.5 rounded-xl bg-[#090D14] border border-emerald-500/35 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-semibold uppercase">
                              {payoutInfo.method === 'phonepe' ? 'PhonePe' : 'PayPal'} · Saved
                            </span>
                            {payoutInfo.updatedAt && (
                              <span className="text-[10px] text-slate-500">
                                Updated {new Date(payoutInfo.updatedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>

                          {payoutInfo.method === 'phonepe' ? (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                              <div>
                                <div className="text-slate-400">Full Name</div>
                                <div className="text-white font-semibold mt-0.5">
                                  {payoutInfo.phonePeFullName}
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-400">PhonePe Number</div>
                                <div className="text-white font-mono mt-0.5">
                                  {payoutInfo.phonePeNumber}
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-400">UPI ID</div>
                                <div className="text-emerald-300 font-mono mt-0.5">
                                  {payoutInfo.phonePeUpiId}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                              <div>
                                <div className="text-slate-400">Account Holder Name</div>
                                <div className="text-white font-semibold mt-0.5">
                                  {payoutInfo.paypalHolderName}
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-400">PayPal Email / ID</div>
                                <div className="text-cyan-300 font-mono mt-0.5">
                                  {payoutInfo.paypalEmail}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <form onSubmit={handleSavePayoutDetails} className="space-y-3">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setPayoutMethodDraft('phonepe')}
                              className={`py-2 px-3 rounded-lg border font-semibold text-xs ${
                                payoutMethodDraft === 'phonepe'
                                  ? 'bg-purple-600/20 border-purple-500 text-purple-200'
                                  : 'bg-[#090D14] border-[#252E44] text-slate-400 hover:text-white'
                              }`}
                            >
                              PhonePe (UPI)
                            </button>
                            <button
                              type="button"
                              onClick={() => setPayoutMethodDraft('paypal')}
                              className={`py-2 px-3 rounded-lg border font-semibold text-xs ${
                                payoutMethodDraft === 'paypal'
                                  ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                                  : 'bg-[#090D14] border-[#252E44] text-slate-400 hover:text-white'
                              }`}
                            >
                              PayPal
                            </button>
                          </div>

                          {payoutMethodDraft === 'phonepe' ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] text-slate-300 mb-1">
                                  Full Name
                                </label>
                                <input
                                  type="text"
                                  value={phonePeFullNameDraft}
                                  onChange={(e) => setPhonePeFullNameDraft(e.target.value)}
                                  placeholder="Full name on PhonePe"
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-300 mb-1">
                                  PhonePe Number
                                </label>
                                <input
                                  type="text"
                                  value={phonePeNumberDraft}
                                  onChange={(e) => setPhonePeNumberDraft(e.target.value)}
                                  placeholder="+91 9876543210"
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-white font-mono outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-300 mb-1">
                                  UPI ID
                                </label>
                                <input
                                  type="text"
                                  value={phonePeUpiIdDraft}
                                  onChange={(e) => setPhonePeUpiIdDraft(e.target.value)}
                                  placeholder="username@ybl"
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-white font-mono outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-300 mb-1">
                                  Transfer Note (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={phonePeNoteDraft}
                                  onChange={(e) => setPhonePeNoteDraft(e.target.value)}
                                  placeholder="Optional payout memo"
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] text-slate-300 mb-1">
                                  Account Holder Name
                                </label>
                                <input
                                  type="text"
                                  value={paypalHolderNameDraft}
                                  onChange={(e) => setPaypalHolderNameDraft(e.target.value)}
                                  placeholder="Account holder name"
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-300 mb-1">
                                  PayPal Email / ID
                                </label>
                                <input
                                  type="email"
                                  value={paypalEmailDraft}
                                  onChange={(e) => setPaypalEmailDraft(e.target.value)}
                                  placeholder="name@example.com"
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                            </div>
                          )}

                          {payoutFormError && (
                            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-[11px] text-rose-200 flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                              <span>{payoutFormError}</span>
                            </div>
                          )}

                          <div className="flex items-center justify-end gap-2">
                            {payoutInfo.saved && (
                              <button
                                type="button"
                                onClick={() => setPayoutEditing(false)}
                                className="px-3 py-1.5 rounded-lg bg-[#161C2C] text-slate-300 hover:text-white text-xs font-medium"
                              >
                                Cancel
                              </button>
                            )}
                            <button
                              type="submit"
                              className="px-4 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-semibold"
                            >
                              Save Payout Details
                            </button>
                          </div>
                        </form>
                      )}
                    </div>

                    {/* Withdraw Box ($100 Minimum) */}
                    <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <DollarSign className="w-4 h-4 text-emerald-400" />
                          <span className="font-semibold text-white">
                            Withdraw Funds (Minimum ${MIN_WITHDRAWAL_USD})
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          Processed within 24 hours after approval
                        </span>
                      </div>

                      <form
                        onSubmit={handleWithdrawSubmit}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={withdrawAmountInput}
                          onChange={(e) => setWithdrawAmountInput(e.target.value)}
                          placeholder={`Enter amount in USD (min $${MIN_WITHDRAWAL_USD})`}
                          className="flex-1 min-w-[200px] bg-[#090D14] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          Withdraw
                        </button>
                      </form>

                      {withdrawFeedback && (
                        <div
                          className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                            withdrawFeedback.type === 'ok'
                              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                              : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                          }`}
                        >
                          {withdrawFeedback.type === 'ok' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                          )}
                          <span>{withdrawFeedback.text}</span>
                        </div>
                      )}

                      {withdrawalRequests.length > 0 && (
                        <div className="pt-2 border-t border-[#1D2537] space-y-2">
                          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Withdrawal Requests ({withdrawalRequests.length})
                          </div>
                          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                            {withdrawalRequests.map((req) => (
                              <div
                                key={req.id}
                                className="p-2.5 rounded-lg bg-[#090D14] border border-[#1E2538] flex flex-wrap items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-white">
                                    ${req.amountUsd.toFixed(2)} via{' '}
                                    {req.method === 'phonepe' ? 'PhonePe' : 'PayPal'}
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {req.payoutCopyValue} ·{' '}
                                    {new Date(req.createdAt).toLocaleString()}
                                  </div>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                    req.status === 'approved'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : req.status === 'declined'
                                      ? 'bg-rose-500/20 text-rose-300'
                                      : 'bg-amber-500/20 text-amber-300'
                                  }`}
                                >
                                  {req.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

            {/* PERMISSIONS FOLDER & PERSISTENT BACKUP STORAGE */}
            {activeFolder === 'permissions' && <PermissionsFolderAndBackupPanel />}

            {/* DOWNLOADS SECTION (DOWNLOADED APPS HISTORY) */}
            {activeFolder === 'downloads' && (
              <DownloadsHistorySectionPanel onAfterLaunchApp={() => setSettingsOpen(false)} />
            )}

            {/* ADS BLOCK FOLDER (PREMIUM GATED & 2-YEAR ENABLEMENT RULE) */}
            {activeFolder === 'ads_block' && <SettingsAdsBlockFolderPanel />}

            {/* TIMER FOLDER (PER-APP ACTIVE/INACTIVE TIME WINDOWS & RUNTIME CYCLE TIMER) */}
            {activeFolder === 'timer' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-400" />
                      <span>Timer Folder · Per-App Active Windows &amp; Runtime Cycle Timer</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Configure custom active/inactive time windows (e.g. 12:00 PM to 5:00 PM) and runtime cycle timers for each app. Apps automatically activate during their window and pause outside it.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {projects.map((p) => {
                    const existing = timerSchedules[p.id] ?? {
                      projectId: p.id,
                      appName: p.appName,
                      enabled: false,
                      mode: 'time_window' as const,
                      startTimeHHMM: '12:00',
                      endTimeHHMM: '17:00',
                      runtimeCycleMinutes: 60,
                      cooldownMinutes: 15,
                      currentlyActive: true,
                      updatedAt: Date.now(),
                    };
                    const liveEval = evaluateAppTimerScheduleStatus(existing);

                    const updateScheduleField = (patch: Partial<AppTimerScheduleRecord>) => {
                      const next: AppTimerScheduleRecord = {
                        ...existing,
                        ...patch,
                        projectId: p.id,
                        appName: p.appName,
                        updatedAt: Date.now(),
                      };
                      const evaluated = evaluateAppTimerScheduleStatus(next);
                      next.currentlyActive = evaluated.isActiveNow;
                      const map = saveAppTimerSchedule(next);
                      setTimerSchedules({ ...map });
                    };

                    return (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-xl bg-[#0E121B] border border-[#222B3E] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={p.logoUrl}
                              alt={p.appName}
                              className="w-9 h-9 rounded-lg object-cover border border-[#28334C]"
                            />
                            <div>
                              <div className="font-semibold text-white text-xs flex items-center gap-2">
                                <span>{p.appName}</span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    liveEval.isActiveNow
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  }`}
                                >
                                  {liveEval.isActiveNow ? 'ACTIVE NOW' : 'INACTIVE / PAUSED'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">{liveEval.statusLabel}</div>
                            </div>
                          </div>

                          <label className="flex items-center gap-2 cursor-pointer">
                            <span className="text-[11px] text-slate-300 font-semibold">
                              Enable Schedule Timer
                            </span>
                            <input
                              type="checkbox"
                              checked={existing.enabled}
                              onChange={(e) => updateScheduleField({ enabled: e.target.checked })}
                              className="accent-amber-500 w-4 h-4"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#1C2436]">
                          <label className="block space-y-1">
                            <span className="text-[10px] text-slate-400 font-semibold uppercase">
                              Timer Mode
                            </span>
                            <select
                              value={existing.mode}
                              onChange={(e) =>
                                updateScheduleField({
                                  mode: e.target.value as 'time_window' | 'cycle_timer',
                                })
                              }
                              className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                            >
                              <option value="time_window">Daily Time Window (Start → End)</option>
                              <option value="cycle_timer">Runtime Cycle Timer (Run / Rest)</option>
                            </select>
                          </label>

                          {existing.mode === 'time_window' ? (
                            <>
                              <label className="block space-y-1">
                                <span className="text-[10px] text-slate-400 font-semibold uppercase">
                                  Active From (Start Time)
                                </span>
                                <input
                                  type="time"
                                  value={existing.startTimeHHMM}
                                  onChange={(e) =>
                                    updateScheduleField({ startTimeHHMM: e.target.value || '12:00' })
                                  }
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-300 outline-none"
                                />
                              </label>
                              <label className="block space-y-1">
                                <span className="text-[10px] text-slate-400 font-semibold uppercase">
                                  Active Until (End Time)
                                </span>
                                <input
                                  type="time"
                                  value={existing.endTimeHHMM}
                                  onChange={(e) =>
                                    updateScheduleField({ endTimeHHMM: e.target.value || '17:00' })
                                  }
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-xs font-mono text-amber-300 outline-none"
                                />
                              </label>
                            </>
                          ) : (
                            <>
                              <label className="block space-y-1">
                                <span className="text-[10px] text-slate-400 font-semibold uppercase">
                                  Active Runtime Cycle (Minutes)
                                </span>
                                <input
                                  type="number"
                                  min={5}
                                  max={1440}
                                  value={existing.runtimeCycleMinutes}
                                  onChange={(e) =>
                                    updateScheduleField({
                                      runtimeCycleMinutes: Math.max(5, Number(e.target.value) || 60),
                                    })
                                  }
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-300 outline-none"
                                />
                              </label>
                              <label className="block space-y-1">
                                <span className="text-[10px] text-slate-400 font-semibold uppercase">
                                  Inactive Cooldown (Minutes)
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  max={720}
                                  value={existing.cooldownMinutes}
                                  onChange={(e) =>
                                    updateScheduleField({
                                      cooldownMinutes: Math.max(1, Number(e.target.value) || 15),
                                    })
                                  }
                                  className="w-full bg-[#090D14] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-xs font-mono text-amber-300 outline-none"
                                />
                              </label>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Account Session Controls: Log Out & Delete Account (App View Only) */}
                <div className="p-4 rounded-xl bg-[#0E121B] border border-[#222B3E] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-white">Account Session &amp; App Device View</div>
                    <div className="text-[11px] text-slate-400">
                      Log Out ends your current session. Delete Account removes your profile from this app view while preserving your backend &amp; Firebase database records.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        usePlatformStore.getState().signOutSession();
                        useRuntimeStore.getState().setLoginSceneOpen(true);
                        showToast('Logged out cleanly.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-semibold flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        usePlatformStore.getState().signOutSession();
                        useRuntimeStore.getState().setLoginSceneOpen(true);
                        showToast(
                          'Account removed from this app view. Backend & Firebase database records remain safely preserved.'
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 font-semibold flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Account</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
