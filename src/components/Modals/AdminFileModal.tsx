import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  Ban,
  Bell,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crown,
  Download,
  FileCheck2,
  FolderLock,
  Image as ImageIcon,
  Info,
  KeyRound,
  LayoutDashboard,
  Lock,
  Mail,
  Megaphone,
  MessageCircle,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserX,
  Users,
  Video,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import {
  collectUnifiedAdRecords,
  formatAdLabel,
  formatTargetTypeLabel,
  type UnifiedAdminAdRecord,
  validateAdTargetUrl,
} from '../../services/AdRegistryService';
import { downloadPlayableStoreApk } from '../../services/ApkPackageService';
import {
  createGameObjectFromAsset,
  getAdminEnvironmentLogs,
  publishCommunityStoreAsset,
} from '../../services/AssetService';
import {
  isValidAuthDomainOrUrl,
  maskTokenPreview,
  readConvertedConnector,
} from '../../services/ConnectorCodecService';
import { resolveApiUrl } from '../../services/BackendHandshakeAndTimerService';
import { securityGuardService } from '../../services/SecurityGuardService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { Custom3DModelCategory, ObjectType } from '../../types/object';
import type { AppSubmissionItem, CreatorDirectoryUser, PlatformProject } from '../../types/platform';
import type { AdFormatType } from '../../types/scene';
import { AutoCroppedAdMedia } from '../Ads/AutoCroppedAdMedia';
import { DarkCreateLogo } from '../Brand/DarkCreateLogo';
import { AdminDashboardPanel } from './AdminDashboardPanel';
import { AdminPremiumSectionPanel } from './AdminPremiumSectionPanel';
import { AdminAppBuilderAndBackenderPanel } from './AdminAppBuilderAndBackenderPanel';
import {
  AdminAppControlBoostPanel,
  AdminStoreBannerAdsManagerPanel,
} from './AdminStoreAdsAndAppControlPanel';
import { AdminBackendAndFrontendLogsPanel } from './AdminBackendAndFrontendLogsPanel';
import { AdminCodeRunnerAndKeystorePanel } from './AdminCodeRunnerAndKeystorePanel';
import { UserMonthlyYearlyAnalyticsGraphsPanel } from './MyUploadAndApkAnalyticsRecapModal';
import { backendHandshakeStore } from '../../services/BackendHandshakeAndTimerService';

type AdminTab =
  | 'dashboard'
  | 'code_runner'
  | 'premium'
  | 'backend_logs'
  | 'apps'
  | 'users'
  | 'info'
  | 'approval'
  | 'support'
  | 'connector'
  | 'ads_api'
  | 'notifications';

export const AdminFileModal: React.FC = React.memo(() => {
  const isAdminFileOpen = useRuntimeStore((s) => s.isAdminFileOpen);
  const setAdminFileOpen = useRuntimeStore((s) => s.setAdminFileOpen);
  const adminAuthToken = useRuntimeStore((s) => s.adminAuthToken);
  const setAdminAuthToken = useRuntimeStore((s) => s.setAdminAuthToken);
  const showToast = useRuntimeStore((s) => s.showToast);
  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const setAppLocked = useRuntimeStore((s) => s.setAppLocked);
  const importProject = useSceneStore((s) => s.importProject);

  const projects = usePlatformStore((s) => s.projects);
  const approvalQueue = usePlatformStore((s) => s.approvalQueue);
  const creatorUsers = usePlatformStore((s) => s.creatorUsers);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const deviceControlConfig = usePlatformStore((s) => s.deviceControlConfig);
  const twoFactorConfig = usePlatformStore((s) => s.twoFactorConfig);
  const lockConfig = usePlatformStore((s) => s.lockConfig);
  const adminSupportConfig = usePlatformStore((s) => s.adminSupportConfig);
  const premiumPaymentRequests = usePlatformStore((s) => s.premiumPaymentRequests);
  const helpMessages = usePlatformStore((s) => s.helpMessages);
  const apiConnector = usePlatformStore((s) => s.apiConnector);
  const platformAds = usePlatformStore((s) => s.platformAds);
  const registeredAdTargets = usePlatformStore((s) => s.registeredAdTargets);
  const blockedAdRules = usePlatformStore((s) => s.blockedAdRules);
  const notifications = usePlatformStore((s) => s.notifications);
  const adminNormalNotifications = usePlatformStore((s) => s.adminNormalNotifications);
  const withdrawalRequests = usePlatformStore((s) => s.withdrawalRequests);

  const setActiveProjectId = usePlatformStore((s) => s.setActiveProjectId);
  const acceptAppSubmission = usePlatformStore((s) => s.acceptAppSubmission);
  const declineAppSubmission = usePlatformStore((s) => s.declineAppSubmission);
  const updateAdminSupportConfig = usePlatformStore((s) => s.updateAdminSupportConfig);
  const verifyUserIdInAdmin = usePlatformStore((s) => s.verifyUserIdInAdmin);
  const sendHelpMessage = usePlatformStore((s) => s.sendHelpMessage);
  const markHelpMessageAdminChecked = usePlatformStore((s) => s.markHelpMessageAdminChecked);
  const banApp = usePlatformStore((s) => s.banApp);
  const unbanApp = usePlatformStore((s) => s.unbanApp);
  const banUserProfile = usePlatformStore((s) => s.banUserProfile);
  const unbanUserProfile = usePlatformStore((s) => s.unbanUserProfile);
  const removeUserProfile = usePlatformStore((s) => s.removeUserProfile);
  const recoverUserProfile = usePlatformStore((s) => s.recoverUserProfile);
  const saveApiConnector = usePlatformStore((s) => s.saveApiConnector);
  const clearApiConnector = usePlatformStore((s) => s.clearApiConnector);
  const firebaseRuntime = usePlatformStore((s) => s.firebaseRuntime);
  const testFirebaseConnectorConnection = usePlatformStore(
    (s) => s.testFirebaseConnectorConnection
  );
  const syncAllProjectsToFirebaseCloud = usePlatformStore(
    (s) => s.syncAllProjectsToFirebaseCloud
  );
  const blockAdByScope = usePlatformStore((s) => s.blockAdByScope);
  const unblockAdByScope = usePlatformStore((s) => s.unblockAdByScope);
  const deleteUnifiedAd = usePlatformStore((s) => s.deleteUnifiedAd);
  const addPlatformAd = usePlatformStore((s) => s.addPlatformAd);
  const approveWithdrawalRequest = usePlatformStore((s) => s.approveWithdrawalRequest);
  const declineWithdrawalRequest = usePlatformStore((s) => s.declineWithdrawalRequest);
  const markAdminNormalNotificationRead = usePlatformStore(
    (s) => s.markAdminNormalNotificationRead
  );
  const clearAdminNormalNotifications = usePlatformStore((s) => s.clearAdminNormalNotifications);
  const userReports = usePlatformStore((s) => s.userReports);
  const startAdminRealtimeSync = usePlatformStore((s) => s.startAdminRealtimeSync);
  const stopAdminRealtimeSync = usePlatformStore((s) => s.stopAdminRealtimeSync);

  // Server auth state
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    initialized: boolean;
    envConfigured: boolean;
  }>({ loading: true, initialized: true, envConfigured: false });
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Admin workspace tabs
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [adminNotifChannel, setAdminNotifChannel] = useState<'normal' | 'earning'>('earning');
  const [copiedWithdrawId, setCopiedWithdrawId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('creator_primary');
  const [adminReplyText, setAdminReplyText] = useState('');
  const [declineNotes, setDeclineNotes] = useState<Record<string, string>>({});
  const [adSearchQuery, setAdSearchQuery] = useState('');
  const [adFormatFilter, setAdFormatFilter] = useState<'all' | AdFormatType>('all');
  const [appsVisibleLimit, setAppsVisibleLimit] = useState(30);
  const [adsVisibleLimit, setAdsVisibleLimit] = useState(30);
  const [showCreateAdminAd, setShowCreateAdminAd] = useState(false);
  const [adminAdName, setAdminAdName] = useState('');
  const [adminAdFormat, setAdminAdFormat] = useState<AdFormatType>('banner');
  const [adminAdLinkUrl, setAdminAdLinkUrl] = useState('https://');
  const [adminAdDesc, setAdminAdDesc] = useState('');
  const [adminAdPhoto, setAdminAdPhoto] = useState('');
  const [adminAdVideo, setAdminAdVideo] = useState('');
  const [adminAdError, setAdminAdError] = useState<string | null>(null);
  const adminAdPhotoRef = useRef<HTMLInputElement | null>(null);
  const adminAdVideoRef = useRef<HTMLInputElement | null>(null);

  // Admin 3D Model Uploader state
  const [admin3DName, setAdmin3DName] = useState('');
  const [admin3DCategory, setAdmin3DCategory] = useState<Custom3DModelCategory>('tree_plant');
  const [admin3DFileName, setAdmin3DFileName] = useState('');
  const [admin3DLeavesColor, setAdmin3DLeavesColor] = useState('#16A34A');
  const [admin3DTrunkColor, setAdmin3DTrunkColor] = useState('#5C3A21');
  const [admin3DRootsColor, setAdmin3DRootsColor] = useState('#3E2714');
  const admin3DFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setAdsVisibleLimit(30);
  }, [adSearchQuery, adFormatFilter]);

  // Moderation inline reason prompt state
  const [appReasonPrompt, setAppReasonPrompt] = useState<{
    projectId: string;
    mode: 'ban' | 'unban';
    reason: string;
  } | null>(null);
  const [userActionPrompt, setUserActionPrompt] = useState<{
    userId: string;
    mode: 'ban' | 'unban' | 'remove';
    reason: string;
  } | null>(null);

  // Support settings drafts
  const [gmailDraft, setGmailDraft] = useState(adminSupportConfig.supportGmail);
  const [socialsDraft, setSocialsDraft] = useState(adminSupportConfig.socials);

  // API कनेक्टर empty input boxes + per-provider Auth Domains + editing mode (never shows raw saved secrets)
  const [npmInput, setNpmInput] = useState('');
  const [cdnInput, setCdnInput] = useState('');
  const [configInput, setConfigInput] = useState('');
  const [generalAuthDomainInput, setGeneralAuthDomainInput] = useState('');
  const [googleAuthDomainInput, setGoogleAuthDomainInput] = useState('');
  const [facebookAuthDomainInput, setFacebookAuthDomainInput] = useState('');
  const [twitterAuthDomainInput, setTwitterAuthDomainInput] = useState('');
  const [githubAuthDomainInput, setGithubAuthDomainInput] = useState('');
  const [connectorEditing, setConnectorEditing] = useState(false);
  const [connectorTesting, setConnectorTesting] = useState(false);

  useEffect(() => {
    if (!isAdminFileOpen) return;
    setGmailDraft(adminSupportConfig.supportGmail);
    setSocialsDraft(adminSupportConfig.socials);

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(resolveApiUrl('/api/admin/status'));
        const data = await res.json();
        if (!cancelled) {
          setAuthStatus({
            loading: false,
            initialized: Boolean(data.initialized),
            envConfigured: Boolean(data.envConfigured),
          });
        }
        if (adminAuthToken) {
          const ver = await fetch(resolveApiUrl('/api/admin/verify'), {
            headers: { Authorization: `Bearer ${adminAuthToken}` },
          });
          if (!ver.ok && !cancelled) {
            setAdminAuthToken(null);
          }
        }
      } catch {
        if (!cancelled) {
          setAuthStatus({ loading: false, initialized: true, envConfigured: false });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAdminFileOpen, adminAuthToken, setAdminAuthToken, adminSupportConfig]);

  const [chainSyncState, setChainSyncState] = useState<{
    loading: boolean;
    timedOut: boolean;
    chain: string;
    chunksSavedCount: number;
    buildJobsCount: number;
    timestamp: string | null;
    errorMessage: string | null;
  }>({
    loading: false,
    timedOut: false,
    chain: 'Frontend -> Backend -> Firebase',
    chunksSavedCount: 0,
    buildJobsCount: 0,
    timestamp: null,
    errorMessage: null,
  });

  const runAdminChainFetch = async () => {
    setChainSyncState((prev) => ({
      ...prev,
      loading: true,
      timedOut: false,
      errorMessage: null,
    }));
    const res = await backendHandshakeStore.fetchAdminDataThroughBackendFirebaseChainWith60sTimer();
    if (res.internetError) {
      setChainSyncState((prev) => ({
        ...prev,
        loading: false,
        timedOut: true,
        errorMessage: 'Internet Error',
      }));
      return;
    }
    if (!res.ok) {
      setChainSyncState((prev) => ({
        ...prev,
        loading: false,
        timedOut: false,
        errorMessage: res.statusMessage || 'Internet Error',
      }));
      return;
    }
    setChainSyncState({
      loading: false,
      timedOut: false,
      chain: res.chainPath || 'Frontend -> Backend -> Firebase',
      chunksSavedCount: res.totalServerChunksSaved,
      buildJobsCount: res.activeBuildJobsCount,
      timestamp: res.verifiedAt || new Date().toLocaleTimeString(),
      errorMessage: null,
    });
  };

  useEffect(() => {
    if (!isAdminFileOpen || !adminAuthToken) return;
    startAdminRealtimeSync();
    void runAdminChainFetch();
    return () => {
      stopAdminRealtimeSync();
    };
  }, [isAdminFileOpen, adminAuthToken, startAdminRealtimeSync, stopAdminRealtimeSync]);

  // Merge live primary user directory view with uploaded apps & metadata
  const mergedUsers: CreatorDirectoryUser[] = useMemo(
    () =>
      creatorUsers.map((u) => {
        if (u.id !== 'creator_primary') return u;
        return {
          ...u,
          name: creatorProfile.name,
          email: creatorProfile.email,
          authProvider: creatorProfile.authProvider || 'email',
          bio: creatorProfile.bio,
          avatarUrl: creatorProfile.avatarUrl,
          recoveryEmail: twoFactorConfig.recoveryEmail,
          recoveryEmailVerified: twoFactorConfig.recoveryEmailVerified,
          idVerificationStatus: twoFactorConfig.idVerificationStatus,
          idPhotos: twoFactorConfig.idPhotos,
          deviceName: deviceControlConfig.mobileDeviceName,
          ipAddress: deviceControlConfig.ipAddress,
          accountStatus: creatorProfile.accountStatus ?? u.accountStatus ?? 'active',
          banReason: creatorProfile.banReason ?? u.banReason,
          removedAt: creatorProfile.removedAt ?? u.removedAt,
          uploadedApps: projects.map((p) => ({
            id: p.id,
            appName: p.appName,
            mode: p.mode,
            uploadedAt: p.createdAt,
            publishedAt: p.publishedAt,
            status: p.submissionStatus || (p.publishedStoreId ? 'approved' : 'draft'),
          })),
        };
      }),
    [creatorUsers, creatorProfile, twoFactorConfig, deviceControlConfig, projects]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return mergedUsers;
    return mergedUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.recoveryEmail.toLowerCase().includes(q)
    );
  }, [mergedUsers, userSearch]);

  const selectedUser =
    filteredUsers.find((u) => u.id === selectedUserId) ?? filteredUsers[0] ?? null;

  const unifiedAds = useMemo(
    () =>
      collectUnifiedAdRecords({
        platformAds,
        registeredAdTargets,
        projects,
        creatorProfile,
        creatorUsers,
        blockedAdRules,
      }),
    [platformAds, registeredAdTargets, projects, creatorProfile, creatorUsers, blockedAdRules]
  );

  const filteredUnifiedAds = useMemo(() => {
    const q = adSearchQuery.trim().toLowerCase();
    return unifiedAds.filter((rec) => {
      if (adFormatFilter !== 'all' && rec.format !== adFormatFilter) return false;
      if (!q) return true;
      return (
        rec.creatorEmail.toLowerCase().includes(q) ||
        rec.userAppId.toLowerCase().includes(q) ||
        rec.adId20.toLowerCase().includes(q) ||
        rec.projectId.toLowerCase().includes(q) ||
        rec.adName.toLowerCase().includes(q) ||
        rec.projectName.toLowerCase().includes(q)
      );
    });
  }, [unifiedAds, adFormatFilter, adSearchQuery]);

  if (!isAdminFileOpen) return null;

  const handleSafeBlockScope = (
    scope: 'adId' | 'appId' | 'projectId' | 'email',
    value: string,
    label: string
  ) => {
    try {
      blockAdByScope(scope, value, `Blocked via Admin Ads API (${label})`);
      showToast(`Blocked ${label} (${value}). Serving stopped immediately.`);
    } catch {
      showToast(`Failed to block ${label}.`);
    }
  };

  const handleSafeUnblockScope = (
    scope: 'adId' | 'appId' | 'projectId' | 'email',
    value: string,
    label: string
  ) => {
    try {
      unblockAdByScope(scope, value);
      showToast(`Unblocked ${label} (${value}).`);
    } catch {
      showToast(`Failed to unblock ${label}.`);
    }
  };

  const handleSafeDeleteAd = (rec: UnifiedAdminAdRecord) => {
    try {
      deleteUnifiedAd(rec);
      showToast(`Deleted ad "${rec.adName}" (${rec.adId20}).`);
    } catch {
      showToast('Failed to delete ad record.');
    }
  };

  const handleAdminAdPhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const check = securityGuardService.validateImageSource(dataUrl);
      if (!check.allowed) {
        setAdminAdError(check.reason || 'Blocked unsafe photo.');
        return;
      }
      setAdminAdError(null);
      setAdminAdPhoto(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAdminAdVideoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setAdminAdError('Select a valid MP4/WebM video file.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setAdminAdError('Video file exceeds 12MB browser limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      if (!dataUrl.startsWith('data:video/')) {
        setAdminAdError('Blocked unsafe video stream.');
        return;
      }
      setAdminAdError(null);
      setAdminAdVideo(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCreateAdminAd = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAdError(null);
    if (!adminAdName.trim()) {
      setAdminAdError('Enter an Admin Ad Name.');
      return;
    }
    let resolvedLink = 'https://darkcreate.netlify.app/';
    if (adminAdLinkUrl.trim() && adminAdLinkUrl.trim() !== 'https://') {
      const urlCheck = validateAdTargetUrl(adminAdLinkUrl);
      if (!urlCheck.allowed) {
        setAdminAdError(urlCheck.reason || 'Enter a valid http:// or https:// URL.');
        return;
      }
      resolvedLink = urlCheck.normalizedUrl;
    }
    if (!adminAdPhoto && !adminAdVideo && !adminAdDesc.trim()) {
      setAdminAdError('Attach a Photo/Video or enter a description for the Admin Featured Ad.');
      return;
    }
    const created = addPlatformAd({
      name: adminAdName,
      description: adminAdDesc || 'Official Dark Create Featured Ad',
      linkUrl: resolvedLink,
      format: adminAdFormat,
      sourceRole: 'admin',
      userAppId: 'DCAPP_ADMIN01',
      projectId: 'admin_featured',
      creatorEmail: 'admin@darkcreate.studio',
      photoUrl: adminAdPhoto || undefined,
      videoUrl: adminAdVideo || undefined,
    });
    setAdminAdName('');
    setAdminAdDesc('');
    setAdminAdLinkUrl('https://');
    setAdminAdPhoto('');
    setAdminAdVideo('');
    setShowCreateAdminAd(false);
    showToast(`Published Admin Featured Ad "${created.name}" (${created.adId20}).`);
  };

  const handleClose = () => {
    setPasscodeInput('');
    setConfirmPasscodeInput('');
    setAuthError(null);
    setAdminFileOpen(false);
  };

  const handleLockAndLogout = async () => {
    if (adminAuthToken) {
      try {
        await fetch(resolveApiUrl('/api/admin/logout'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminAuthToken}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
    setAdminAuthToken(null);
    handleClose();
    showToast('Admin File locked and closed.');
  };

  const handleClaimPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcodeInput.trim().length < 8) {
      setAuthError('Passcode must be at least 8 characters.');
      return;
    }
    if (passcodeInput !== confirmPasscodeInput) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/claim'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to set admin passcode.');
        return;
      }
      setAdminAuthToken(data.token);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      showToast('Admin File initialized and unlocked.');
    } catch {
      setAuthError('Server error initializing Admin File passcode.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUnlockAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcodeInput.trim()) {
      setAuthError('Enter the Admin File passcode.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/unlock'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Incorrect Admin File passcode.');
        return;
      }
      setAdminAuthToken(data.token);
      setPasscodeInput('');
      showToast('Admin File unlocked.');
    } catch {
      setAuthError('Network error unlocking Admin File.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleTestProjectOrSubmission = (
    projData: PlatformProject['projectData'],
    projectId: string | null,
    appName: string
  ) => {
    runtimeManager.stopPlayMode();
    resetTransientWorkspace();
    if (projectId) setActiveProjectId(projectId);
    importProject(structuredClone(projData));
    setActiveScreen('studio');
    setAdminFileOpen(false);
    if (lockConfig.appLockEnabled) {
      // Respect App Lock Screen when enabled on studio test launch
      setAppLocked(true, false);
      showToast(`Testing "${appName}" — App Lock Gate active as configured.`);
    } else {
      showToast(`Opened "${appName}" in Studio Test Mode.`);
    }
  };

  const handleSaveSupportSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanGmail = gmailDraft.trim();
    if (cleanGmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanGmail)) {
      showToast('Please enter a valid Support Gmail address or leave it empty.');
      return;
    }

    const socialKeys = ['instagram', 'youtube', 'facebook', 'twitter', 'fism'] as const;
    for (const key of socialKeys) {
      const val = socialsDraft[key].trim();
      if (val) {
        const check = securityGuardService.validateExternalUrl(val);
        if (!check.allowed) {
          showToast(`${key.toUpperCase()}: ${check.reason || 'Invalid URL'}`);
          return;
        }
      }
    }

    updateAdminSupportConfig({
      supportGmail: cleanGmail,
      socials: {
        instagram: socialsDraft.instagram.trim(),
        youtube: socialsDraft.youtube.trim(),
        facebook: socialsDraft.facebook.trim(),
        twitter: socialsDraft.twitter.trim(),
        fism: socialsDraft.fism.trim(),
      },
    });
    showToast('Saved Admin Support Gmail & Social Links.');
  };

  const pendingTestingCount = approvalQueue.filter((q) => q.status === 'testing').length;

  return (
    <div className="fixed inset-0 z-[75] bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl h-[88vh] max-h-[760px] rounded-2xl bg-[#10131D] border border-[#D4AF37]/40 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#20273B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <DarkCreateLogo size={28} />
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <FolderLock className="w-4 h-4 text-[#F5C542]" />
                <span>Dark Create · Admin File Vault</span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Server-verified admin control center · Apps, Users, Info Logs, Approval Queue &amp; Support
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {adminAuthToken && (
              <button
                type="button"
                onClick={handleLockAndLogout}
                className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Vault</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Auth Gate vs Authenticated Workspace */}
        {!adminAuthToken ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="w-full max-w-md rounded-2xl bg-[#0B0E16] border border-[#252E44] p-6 space-y-4 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center">
                  <KeyRound className="w-4 h-4 text-[#F5C542]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    {authStatus.loading
                      ? 'Checking Vault Status...'
                      : authStatus.initialized
                      ? 'Enter Admin Passcode'
                      : 'Initialize Admin Vault'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {authStatus.envConfigured
                      ? 'Verified via server DARK_CREATE_ADMIN_PASSCODE secret'
                      : authStatus.initialized
                      ? 'Verified via server scrypt hash'
                      : 'First-run setup: claim your Admin Passcode or set DARK_CREATE_ADMIN_PASSCODE in Secrets.'}
                  </div>
                </div>
              </div>

              {!authStatus.loading && !authStatus.initialized ? (
                <form onSubmit={handleClaimPasscode} className="space-y-3">
                  <input
                    type="password"
                    autoFocus
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Set Admin Passcode (min 8 chars)"
                    className="w-full bg-[#07090F] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                  />
                  <input
                    type="password"
                    value={confirmPasscodeInput}
                    onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                    placeholder="Confirm Admin Passcode"
                    className="w-full bg-[#07090F] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                  />
                  {authError && (
                    <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-200 text-[11px]">
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold"
                  >
                    {authBusy ? 'Initializing Vault...' : 'Claim & Open Admin File'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleUnlockAdmin} className="space-y-3">
                  <input
                    type="password"
                    autoFocus
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Enter server-configured Admin Passcode..."
                    className="w-full bg-[#07090F] border border-[#263047] rounded-lg px-3 py-2.5 text-white outline-none focus:border-[#D4AF37]"
                  />
                  {authError && (
                    <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-200 text-[11px]">
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy || authStatus.loading}
                    className="w-full py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold"
                  >
                    {authBusy ? 'Verifying...' : 'Unlock Admin File'}
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col text-xs">
            {/* Admin Fetch Chain Status Bar (Frontend -> Backend -> Firebase · 60s Window) */}
            <div
              className={`px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                chainSyncState.errorMessage
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                  : 'bg-[#0B0E16] border-[#20273B] text-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold">
                  Chain: {chainSyncState.chain}
                </span>
                {chainSyncState.loading ? (
                  <span className="text-amber-300 font-medium">
                    Fetching Admin data via Backend → Firebase (60s window)...
                  </span>
                ) : chainSyncState.errorMessage ? (
                  <span className="text-rose-200 font-semibold">
                    {chainSyncState.errorMessage} · Backend continuing processing in background
                  </span>
                ) : (
                  <span className="text-slate-400">
                    Synced · Chunked Projects: {chainSyncState.chunksSavedCount} · APK Build Jobs:{' '}
                    {chainSyncState.buildJobsCount}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={chainSyncState.loading}
                onClick={() => void runAdminChainFetch()}
                className="px-2.5 py-1 rounded bg-[#161D2E] hover:bg-[#1E273D] border border-[#2C3752] text-slate-200 text-[11px] font-semibold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{chainSyncState.errorMessage ? 'Retry (60s)' : 'Refresh Chain'}</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
            {/* Admin Sections Navigation */}
            <nav className="md:w-52 shrink-0 border-b md:border-b-0 md:border-r border-[#20273B] bg-[#0B0E16] p-2.5 flex md:flex-col gap-1 overflow-x-auto">
              {(
                [
                  {
                    id: 'dashboard',
                    label: 'Dashboard',
                    icon: LayoutDashboard,
                    count: userReports.filter((r) => r.status === 'open').length,
                  },
                  {
                    id: 'code_runner',
                    label: 'Code Runner & Keystore',
                    icon: Code2,
                  },
                  {
                    id: 'premium',
                    label: 'Premium',
                    icon: Crown,
                    count: premiumPaymentRequests.filter((r) => r.status === 'pending').length,
                  },
                  {
                    id: 'backend_logs',
                    label: 'Backend & Frontend Logs',
                    icon: KeyRound,
                  },
                  { id: 'apps', label: 'Apps', icon: AppWindow, count: projects.length },
                  { id: 'users', label: 'Users & Contact', icon: Users, count: mergedUsers.length },
                  { id: 'info', label: 'Information', icon: Info },
                  { id: 'approval', label: 'App Approval', icon: FileCheck2, count: pendingTestingCount },
                  { id: 'support', label: 'Support Settings', icon: Settings },
                  { id: 'connector', label: 'API कनेक्टर', icon: Code2 },
                  { id: 'ads_api', label: 'Ads API', icon: Megaphone, count: unifiedAds.length },
                  {
                    id: 'notifications',
                    label: 'Notifications',
                    icon: Bell,
                    count:
                      withdrawalRequests.filter((w) => w.status === 'pending').length +
                      adminNormalNotifications.filter((n) => !n.read).length,
                  },
                ] as {
                  id: AdminTab;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                  count?: number;
                }[]
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-2 rounded-lg font-medium flex items-center justify-between gap-2 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-white'
                        : 'border border-transparent text-slate-400 hover:text-white hover:bg-[#141926]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${active ? 'text-[#F5C542]' : 'text-slate-400'}`} />
                      <span>{tab.label}</span>
                    </span>
                    {tab.count !== undefined && tab.count > 0 && (
                      <span className="text-[10px] font-mono text-[#F5C542] tabular-nums">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Active Admin Tab Pane */}
            <div className="flex-1 min-w-0 overflow-y-auto gpu-scroll p-5 space-y-4">
              {/* 0. REAL-TIME DASHBOARD */}
              {activeTab === 'dashboard' && <AdminDashboardPanel />}

              {/* 0.25 ADMIN CODE RUNNER (MINI PREVIEW + FILE ERROR INSPECTOR + CONSOLE + SELF-COMPILER) & MASTER KEYSTORE VAULT */}
              {activeTab === 'code_runner' && <AdminCodeRunnerAndKeystorePanel />}

              {/* 0.5 DEDICATED ADMIN PREMIUM SECTION */}
              {activeTab === 'premium' && <AdminPremiumSectionPanel />}

              {/* 0.75 SMART BACKEND HANDSHAKE (Hi/Bye) & BACKEND + FRONTEND LOGS */}
              {activeTab === 'backend_logs' && <AdminBackendAndFrontendLogsPanel />}

              {/* 1. APPS */}
              {activeTab === 'apps' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-white">All Created &amp; Uploaded Apps</h4>
                      <p className="text-[11px] text-slate-400">
                        Open and test any app directly. Existing App Lock screens are respected during test runs.
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      App Lock: {lockConfig.appLockEnabled ? 'Enabled' : 'Disabled'} · Total: {projects.length}
                    </span>
                  </div>

                  {/* Admin App Control: Likes & Downloads Boost + Real-Time Sum */}
                  <AdminAppControlBoostPanel />

                  {/* Admin Store Ads Manager (Video / Photo + Search & Attach App) */}
                  <AdminStoreBannerAdsManagerPanel />

                  <div className="divide-y divide-[#1E2538] rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                    {projects.slice(0, appsVisibleLimit).map((p) => {
                      const promptOpen = appReasonPrompt?.projectId === p.id;
                      return (
                        <div key={p.id} className="p-3.5 space-y-2.5 perf-row">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={p.logoUrl}
                                alt={p.appName}
                                className="w-10 h-10 rounded-lg object-cover bg-[#07090F] border border-[#252E44] shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-white truncate flex items-center gap-2">
                                  <span>{p.appName}</span>
                                  {p.isBanned && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/45 text-[10px] font-bold text-rose-200 uppercase">
                                      Banned
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 tabular-nums">
                                  {p.mode.toUpperCase()} · {p.visibility === 'public' ? 'Public Store' : 'Private'} · Status: {p.isBanned ? 'banned (archive)' : p.submissionStatus || 'draft'} · Uploaded {new Date(p.createdAt).toLocaleDateString()}
                                </div>
                                {p.isBanned && p.banReason && (
                                  <div className="text-[11px] text-rose-300 mt-0.5">
                                    Ban Reason: {p.banReason}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleTestProjectOrSubmission(p.projectData, p.id, p.appName)}
                                className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/45 text-[#F5C542] font-semibold flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>Open / Test App</span>
                              </button>

                              {!p.isBanned ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAppReasonPrompt({
                                      projectId: p.id,
                                      mode: 'ban',
                                      reason: '',
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/45 text-rose-200 font-semibold flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>Ban</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAppReasonPrompt({
                                      projectId: p.id,
                                      mode: 'unban',
                                      reason: '',
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-emerald-200 font-semibold flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Unban</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Inline Reason Prompt for App Ban / Unban */}
                          {promptOpen && appReasonPrompt && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const clean = appReasonPrompt.reason.trim();
                                if (!clean) {
                                  showToast('Please enter a moderation reason before confirming.');
                                  return;
                                }
                                if (appReasonPrompt.mode === 'ban') {
                                  banApp(p.id, clean);
                                  showToast(`Banned "${p.appName}" and sent reason to owner Notifications.`);
                                } else {
                                  unbanApp(p.id, clean);
                                  showToast(`Unbanned "${p.appName}" and notified owner.`);
                                }
                                setAppReasonPrompt(null);
                              }}
                              className="p-3 rounded-lg bg-[#07090F] border border-[#2B364F] flex flex-wrap items-center gap-2"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={appReasonPrompt.reason}
                                onChange={(e) =>
                                  setAppReasonPrompt((prev) =>
                                    prev ? { ...prev, reason: e.target.value } : null
                                  )
                                }
                                placeholder={
                                  appReasonPrompt.mode === 'ban'
                                    ? 'Enter exact Ban Reason to send to owner...'
                                    : 'Enter Unban Reason to log and notify owner...'
                                }
                                className="flex-1 min-w-[220px] bg-[#0B0F1A] border border-[#263047] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                              />
                              <button
                                type="submit"
                                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
                                  appReasonPrompt.mode === 'ban'
                                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                }`}
                              >
                                {appReasonPrompt.mode === 'ban' ? 'Confirm Ban' : 'Confirm Unban'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setAppReasonPrompt(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#161D2E] text-slate-300"
                              >
                                Cancel
                              </button>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {projects.length > appsVisibleLimit && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setAppsVisibleLimit((prev) => prev + 30)}
                        className="px-4 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1E263A] border border-[#28334C] text-xs font-semibold text-slate-200"
                      >
                        Show More Apps ({projects.length - appsVisibleLimit} remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 2. USERS & SEE CONTACT */}
              {activeTab === 'users' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-white">Creator Directory &amp; Contact</h4>
                      <p className="text-[11px] text-slate-400">
                        Inspect uploaded apps, verification records, account auth metadata, and reply directly to Help chat.
                      </p>
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search user name or email..."
                        className="w-full bg-[#090C12] border border-[#252E44] rounded-lg pl-8 pr-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* User List */}
                    <div className="rounded-xl bg-[#0B0E16] border border-[#222B3E] divide-y divide-[#1A2133] overflow-hidden self-start">
                      {filteredUsers.map((u) => {
                        const active = selectedUser?.id === u.id;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => setSelectedUserId(u.id)}
                            className={`w-full p-3 text-left flex items-center gap-2.5 transition-colors ${
                              active ? 'bg-[#D4AF37]/15' : 'hover:bg-[#121725]'
                            }`}
                          >
                            <img
                              src={u.avatarUrl}
                              alt={u.name}
                              className="w-8 h-8 rounded-lg object-cover bg-[#07090F] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-white truncate flex items-center gap-1.5">
                                <span>{u.name}</span>
                                {u.accountStatus === 'removed' && (
                                  <span className="inline-block -rotate-12 px-1.5 py-0.5 rounded bg-rose-600/25 border border-rose-500/60 text-[9px] font-bold text-rose-300 uppercase">
                                    Recover
                                  </span>
                                )}
                                {u.accountStatus === 'banned' && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-600/20 border border-amber-500/45 text-[9px] font-bold text-amber-200 uppercase">
                                    Banned
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {u.email} · {u.uploadedApps.length} app(s)
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected User Detail + Moderation + Direct Chat */}
                    {selectedUser && (
                      <div className="lg:col-span-2 space-y-4">
                        <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E] space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <img
                                src={selectedUser.avatarUrl}
                                alt={selectedUser.name}
                                className="w-11 h-11 rounded-xl object-cover border border-[#2A334B]"
                              />
                              <div>
                                <div className="text-sm font-semibold text-white flex items-center gap-2 flex-wrap">
                                  <span>{selectedUser.name}</span>
                                  {selectedUser.accountStatus === 'removed' && (
                                    <span className="inline-block -rotate-12 px-2 py-0.5 rounded bg-rose-600/25 border-2 border-rose-500 text-[10px] font-extrabold text-rose-300 uppercase tracking-wider shadow-sm">
                                      Recover
                                    </span>
                                  )}
                                  {selectedUser.accountStatus === 'banned' && (
                                    <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/45 text-[10px] font-semibold text-rose-200">
                                      Banned / Restricted
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {selectedUser.email} · Auth: {selectedUser.authProvider.toUpperCase()} Account
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-medium ${
                                selectedUser.idVerificationStatus === 'verified'
                                  ? 'text-emerald-300'
                                  : selectedUser.idVerificationStatus === 'pending'
                                  ? 'text-amber-300'
                                  : 'text-slate-400'
                              }`}
                            >
                              ID Status: {selectedUser.idVerificationStatus.toUpperCase()}
                            </span>
                          </div>

                          {/* Profile Moderation Controls: Ban / Unban / Remove / Recover */}
                          <div className="pt-2 border-t border-[#1D2436] space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-400">
                                Profile Moderation: <strong className="text-slate-200 uppercase">{selectedUser.accountStatus}</strong>
                                {selectedUser.banReason ? ` · ${selectedUser.banReason}` : ''}
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                {selectedUser.accountStatus !== 'banned' ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setUserActionPrompt({
                                        userId: selectedUser.id,
                                        mode: 'ban',
                                        reason: '',
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/45 text-rose-200 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>Ban</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setUserActionPrompt({
                                        userId: selectedUser.id,
                                        mode: 'unban',
                                        reason: '',
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <ShieldCheck className="w-3 h-3" />
                                    <span>Unban</span>
                                  </button>
                                )}

                                {selectedUser.accountStatus !== 'removed' ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setUserActionPrompt({
                                        userId: selectedUser.id,
                                        mode: 'remove',
                                        reason: '',
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-[#24131B] hover:bg-rose-700/30 border border-rose-500/40 text-rose-300 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <UserX className="w-3 h-3" />
                                    <span>Remove</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      recoverUserProfile(selectedUser.id);
                                      showToast(`Recovered profile "${selectedUser.name}".`);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Recover Profile</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {userActionPrompt?.userId === selectedUser.id && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const clean = userActionPrompt.reason.trim();
                                  if (userActionPrompt.mode !== 'remove' && !clean) {
                                    showToast('Please enter a reason before confirming.');
                                    return;
                                  }
                                  if (userActionPrompt.mode === 'ban') {
                                    banUserProfile(selectedUser.id, clean);
                                    showToast(`Banned profile "${selectedUser.name}".`);
                                  } else if (userActionPrompt.mode === 'unban') {
                                    unbanUserProfile(selectedUser.id, clean);
                                    showToast(`Unbanned profile "${selectedUser.name}".`);
                                  } else {
                                    removeUserProfile(
                                      selectedUser.id,
                                      clean || 'Profile removed from public view and held in Recover state.'
                                    );
                                    showToast(`Removed "${selectedUser.name}" — marked Recover cleanly.`);
                                  }
                                  setUserActionPrompt(null);
                                }}
                                className="p-2.5 rounded-lg bg-[#07090F] border border-[#2B364F] flex flex-wrap items-center gap-2"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={userActionPrompt.reason}
                                  onChange={(e) =>
                                    setUserActionPrompt((prev) =>
                                      prev ? { ...prev, reason: e.target.value } : null
                                    )
                                  }
                                  placeholder={
                                    userActionPrompt.mode === 'ban'
                                      ? 'Enter Profile Ban Reason...'
                                      : userActionPrompt.mode === 'unban'
                                      ? 'Enter Profile Unban Reason...'
                                      : 'Optional removal note (retained for Recover)...'
                                  }
                                  className="flex-1 min-w-[200px] bg-[#0B0F1A] border border-[#263047] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                                />
                                <button
                                  type="submit"
                                  className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
                                    userActionPrompt.mode === 'unban'
                                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                      : 'bg-rose-600 hover:bg-rose-500 text-white'
                                  }`}
                                >
                                  Confirm {userActionPrompt.mode.toUpperCase()}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setUserActionPrompt(null)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#161D2E] text-slate-300"
                                >
                                  Cancel
                                </button>
                              </form>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#1D2436] text-[11px]">
                            <div>
                              <span className="text-slate-400">Account Auth Details:</span>
                              <div className="text-slate-200 mt-0.5">
                                {selectedUser.authProvider === 'google'
                                  ? 'Authenticated via Google OAuth (no local password credentials stored)'
                                  : `Verified via ${selectedUser.authProvider.toUpperCase()} · ${lockConfig.appLockEnabled || lockConfig.profileLockEnabled ? 'Lock Hash Active' : 'Standard Session'}`}
                              </div>
                            </div>
                            <div>
                              <span className="text-slate-400">Recovery Email:</span>
                              <div className="text-slate-200 mt-0.5">
                                {selectedUser.recoveryEmail
                                  ? `${selectedUser.recoveryEmail} (${selectedUser.recoveryEmailVerified ? 'Verified' : 'Unverified'})`
                                  : 'Not configured'}
                              </div>
                            </div>
                            <div>
                              <span className="text-slate-400">Device &amp; Network:</span>
                              <div className="text-slate-200 mt-0.5 tabular-nums">
                                {selectedUser.deviceName} · IP {selectedUser.ipAddress}
                              </div>
                            </div>
                            <div>
                              <span className="text-slate-400">Uploaded / Published Count:</span>
                              <div className="text-slate-200 mt-0.5 tabular-nums">
                                {selectedUser.uploadedApps.length} total app(s)
                              </div>
                            </div>
                          </div>

                          {/* 2-Photo ID Verification Review */}
                          {selectedUser.idPhotos.length > 0 && (
                            <div className="pt-2 border-t border-[#1D2436] space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-medium text-slate-300">
                                  Submitted ID Document Photos ({selectedUser.idPhotos.length})
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      verifyUserIdInAdmin(selectedUser.id, 'verified');
                                      showToast(`Marked ${selectedUser.name} ID as Verified.`);
                                    }}
                                    className="px-2.5 py-1 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 text-[11px]"
                                  >
                                    Approve ID
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      verifyUserIdInAdmin(selectedUser.id, 'unverified');
                                      showToast(`Reset ${selectedUser.name} ID status.`);
                                    }}
                                    className="px-2.5 py-1 rounded bg-rose-600/20 border border-rose-500/40 text-rose-200 text-[11px]"
                                  >
                                    Reset
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                {selectedUser.idPhotos.map((photo) => (
                                  <div
                                    key={photo.id}
                                    className="rounded-lg bg-[#07090F] border border-[#222B3F] p-1.5"
                                  >
                                    <img
                                      src={photo.dataUrl}
                                      alt={photo.name}
                                      className="w-full h-24 object-cover rounded"
                                    />
                                    <div className="text-[10px] text-slate-400 mt-1 truncate">
                                      {photo.side.toUpperCase()} · {photo.name}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Uploaded Apps List */}
                          <div className="pt-2 border-t border-[#1D2436] space-y-1.5">
                            <div className="text-[11px] font-medium text-slate-300">
                              Uploaded Apps &amp; Dates
                            </div>
                            {selectedUser.uploadedApps.length === 0 ? (
                              <div className="text-[11px] text-slate-500">No uploaded apps yet.</div>
                            ) : (
                              <div className="space-y-1">
                                {selectedUser.uploadedApps.map((app) => (
                                  <div
                                    key={app.id}
                                    className="px-2.5 py-1.5 rounded bg-[#07090F] border border-[#1B2234] flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                  >
                                    <span className="font-medium text-white">
                                      {app.appName} ({app.mode.toUpperCase()})
                                    </span>
                                    <span className="text-slate-400 tabular-nums">
                                      Uploaded {new Date(app.uploadedAt).toLocaleDateString()}
                                      {app.publishedAt
                                        ? ` · Published ${new Date(app.publishedAt).toLocaleDateString()}`
                                        : ` · ${app.status}`}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Per-User Monthly & Yearly Analytics Graphs (Plays, Earnings, Likes, Downloads) */}
                        <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                          <UserMonthlyYearlyAnalyticsGraphsPanel
                            userKey={selectedUser.email}
                            userDisplayName={selectedUser.name}
                            isAdminView
                          />
                        </div>

                        {/* Synced Direct Support Chat (Moved exclusively inside Admin File) */}
                        <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E] space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white flex items-center gap-1.5">
                              <MessageCircle className="w-3.5 h-3.5 text-cyan-400" />
                              <span>Direct Support Chat · Admin Reply Console</span>
                            </span>
                            <span className="text-[11px] text-slate-400">
                              Synced live with user Settings → Help
                            </span>
                          </div>
                          <div className="max-h-48 overflow-y-auto gpu-scroll space-y-1.5 pr-1">
                            {helpMessages.map((m) => (
                              <div
                                key={m.id}
                                className={`p-2 rounded-lg border text-[11px] ${
                                  m.sender === 'admin'
                                    ? 'bg-[#121B2B] border-[#253552]'
                                    : 'bg-[#141824] border-[#252D40]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-white">
                                    {m.authorName}{' '}
                                    <span className="font-normal text-slate-400 tabular-nums">
                                      · {m.createdAt}
                                    </span>
                                  </span>
                                  {!m.checkedByAdmin && m.sender === 'creator' && (
                                    <button
                                      type="button"
                                      onClick={() => markHelpMessageAdminChecked(m.id)}
                                      className="px-2 py-0.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 text-[10px]"
                                    >
                                      Mark Checked
                                    </button>
                                  )}
                                </div>
                                <p className="text-slate-200 mt-0.5">{m.text}</p>
                              </div>
                            ))}
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!adminReplyText.trim()) return;
                              sendHelpMessage(adminReplyText, 'admin');
                              setAdminReplyText('');
                              showToast('Reply posted as Dark Create Support.');
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={adminReplyText}
                              onChange={(e) => setAdminReplyText(e.target.value)}
                              placeholder="Reply to creator as Admin..."
                              className="flex-1 bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                            />
                            <button
                              type="submit"
                              className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold flex items-center gap-1 whitespace-nowrap"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Reply</span>
                            </button>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 3. INFORMATION */}
              {activeTab === 'info' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-semibold text-white">
                      Verification, Recovery &amp; Device Network Logs
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Aggregated creator security info including 2FA recovery emails, ID verification state, Mobile Device Name, and Read-Only IP logs.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#1E2538] text-[11px] text-slate-400 uppercase tracking-wider">
                          <th className="py-2.5 px-3">User</th>
                          <th className="py-2.5 px-3">Primary / Recovery Email</th>
                          <th className="py-2.5 px-3">2FA &amp; ID</th>
                          <th className="py-2.5 px-3">Mobile Device Name</th>
                          <th className="py-2.5 px-3">IP Address (Read-Only)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1A2133] text-[11px]">
                        {mergedUsers.map((u) => (
                          <tr key={u.id}>
                            <td className="py-2.5 px-3 font-medium text-white">{u.name}</td>
                            <td className="py-2.5 px-3 text-slate-300">
                              <div>{u.email}</div>
                              <div className="text-slate-400">
                                Recovery: {u.recoveryEmail || 'Not linked'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={
                                  u.idVerificationStatus === 'verified'
                                    ? 'text-emerald-300'
                                    : u.idVerificationStatus === 'pending'
                                    ? 'text-amber-300'
                                    : 'text-slate-400'
                                }
                              >
                                {u.idVerificationStatus.toUpperCase()} ({u.idPhotos.length}/2 photos)
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-200">{u.deviceName}</td>
                            <td className="py-2.5 px-3 font-mono text-cyan-300 tabular-nums">
                              {u.ipAddress}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Auto Weather / Auto Sky Location, Country, IP & Session Logs */}
                  <div className="pt-2 space-y-2.5">
                    <div>
                      <h5 className="text-xs font-semibold text-cyan-300">
                        Auto Weather / Auto Sky · Country, IP &amp; Environment Session Logs
                      </h5>
                      <p className="text-[11px] text-slate-400">
                        Automatically recorded whenever Auto Weather or Auto Sky detects country, city, IP address, local time, and live weather conditions.
                      </p>
                    </div>
                    <div className="overflow-x-auto rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#1E2538] text-[10px] text-slate-400 uppercase tracking-wider">
                            <th className="py-2 px-3">User Email</th>
                            <th className="py-2 px-3">Country / City</th>
                            <th className="py-2 px-3">IP Address</th>
                            <th className="py-2 px-3">Detected Sky &amp; Weather</th>
                            <th className="py-2 px-3">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1A2133] text-[11px]">
                          {getAdminEnvironmentLogs().length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-4 px-3 text-center text-slate-500">
                                No Auto Weather / Auto Sky lookups logged yet. Click &quot;Auto Sky&quot; or &quot;Auto Weather&quot; in 3D mode to log live country/IP weather metadata.
                              </td>
                            </tr>
                          ) : (
                            getAdminEnvironmentLogs().map((log) => (
                              <tr key={log.id}>
                                <td className="py-2 px-3 text-white font-medium">{log.userEmail}</td>
                                <td className="py-2 px-3 text-emerald-300">
                                  {log.city ? `${log.city}, ` : ''}
                                  {log.country}
                                </td>
                                <td className="py-2 px-3 font-mono text-cyan-300">{log.ip}</td>
                                <td className="py-2 px-3 text-slate-200">
                                  {log.weatherLabel} (Sky: {log.skyPreset} · Weather: {log.weatherPreset})
                                </td>
                                <td className="py-2 px-3 text-slate-400 tabular-nums">
                                  {new Date(log.timestamp).toLocaleString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Admin Add 3D Model (File/Folder + Name + Category Binding) */}
                  <div className="pt-2">
                    <input
                      ref={admin3DFileRef}
                      type="file"
                      multiple
                      accept=".glb,.gltf,.obj,.fbx,.png,.jpg,.jpeg,.webp,.json"
                      className="hidden"
                      onChange={(e) => {
                        const files = e.target.files;
                        if (!files || files.length === 0) return;
                        const first = files[0];
                        setAdmin3DFileName(
                          files.length > 1 ? `${first.name} (+${files.length - 1} files)` : first.name
                        );
                        if (!admin3DName.trim()) {
                          setAdmin3DName(
                            first.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_')
                          );
                        }
                        e.target.value = '';
                      }}
                    />
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const cleanName = admin3DName.trim() || 'Admin_3D_Model';
                        const typeMap: Record<Custom3DModelCategory, ObjectType> = {
                          tree_plant: 'tree_3d',
                          house: 'house_3d',
                          person: 'character_3d',
                          vehicle: 'car_3d',
                          road_prop: 'road_3d',
                          block: 'box_3d',
                        };
                        const objType = typeMap[admin3DCategory];
                        const obj = createGameObjectFromAsset(objType, cleanName, 0);
                        obj.natureConfig = {
                          windSway: admin3DCategory === 'tree_plant',
                          windSpeed: 1.15,
                          density: 42,
                          tintColor: admin3DLeavesColor,
                          leavesColor: admin3DLeavesColor,
                          trunkColor: admin3DTrunkColor,
                          rootsColor: admin3DRootsColor,
                          customModelCategory: admin3DCategory,
                          customModelFileName: admin3DFileName || undefined,
                        };
                        publishCommunityStoreAsset({
                          name: cleanName,
                          type: objType,
                          category: '3D ASSETS',
                          sceneScope: '3d',
                          description: `Admin Official 3D Model (${admin3DCategory})${
                            admin3DFileName ? ` · File: ${admin3DFileName}` : ''
                          } · Free in 3D Assets Store`,
                          previewColor: admin3DLeavesColor,
                          customModelCategory: admin3DCategory,
                          authorEmail: creatorProfile.email,
                          authorName: 'Dark Create Admin',
                          isFree: true,
                          sourceObject: obj,
                        });
                        setAdmin3DName('');
                        setAdmin3DFileName('');
                        showToast(`Admin 3D Model "${cleanName}" added to 3D Assets library!`);
                      }}
                      className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h5 className="text-xs font-semibold text-amber-300">
                            Admin Add 3D Model to 3D Assets Library
                          </h5>
                          <p className="text-[11px] text-slate-400">
                            Upload a 3D model file/folder, set a custom Model Name, and bind its 3D category (Tree/Plant, House, Person, Vehicle, Road, Block).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => admin3DFileRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-[#161D2E] hover:bg-[#1E273D] border border-[#2B3754] text-xs text-slate-200"
                        >
                          {admin3DFileName || 'Select 3D Model File / Folder'}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          required
                          value={admin3DName}
                          onChange={(e) => setAdmin3DName(e.target.value)}
                          placeholder="Custom 3D Model Name (e.g. Royal_Pine_Tree)"
                          className="px-3 py-1.5 rounded-lg bg-[#07090F] border border-[#252E44] text-white"
                        />
                        <select
                          value={admin3DCategory}
                          onChange={(e) =>
                            setAdmin3DCategory(e.target.value as Custom3DModelCategory)
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#07090F] border border-[#252E44] text-white"
                        >
                          <option value="tree_plant">Tree / Plant (गाछ / पौधा)</option>
                          <option value="house">House / Building (घर)</option>
                          <option value="person">Person / Character (इंसान)</option>
                          <option value="vehicle">Vehicle — Car / Bike (गाड़ी)</option>
                          <option value="road_prop">Road / Prop (रोड)</option>
                          <option value="block">3D Block / Box (ब्लॉक)</option>
                        </select>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                        >
                          + Add 3D Model to Library
                        </button>
                      </div>
                      {admin3DCategory === 'tree_plant' && (
                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <label className="flex items-center justify-between bg-[#07090F] border border-[#222B3E] rounded px-2.5 py-1">
                            <span className="text-emerald-300">Leaves (पत्ता)</span>
                            <input
                              type="color"
                              value={admin3DLeavesColor}
                              onChange={(e) => setAdmin3DLeavesColor(e.target.value)}
                              className="w-6 h-5 bg-transparent cursor-pointer"
                            />
                          </label>
                          <label className="flex items-center justify-between bg-[#07090F] border border-[#222B3E] rounded px-2.5 py-1">
                            <span className="text-amber-300">Trunk (तना)</span>
                            <input
                              type="color"
                              value={admin3DTrunkColor}
                              onChange={(e) => setAdmin3DTrunkColor(e.target.value)}
                              className="w-6 h-5 bg-transparent cursor-pointer"
                            />
                          </label>
                          <label className="flex items-center justify-between bg-[#07090F] border border-[#222B3E] rounded px-2.5 py-1">
                            <span className="text-orange-300">Roots (जड़)</span>
                            <input
                              type="color"
                              value={admin3DRootsColor}
                              onChange={(e) => setAdmin3DRootsColor(e.target.value)}
                              className="w-6 h-5 bg-transparent cursor-pointer"
                            />
                          </label>
                        </div>
                      )}
                    </form>
                  </div>
                </div>
              )}

              {/* 4. APP APPROVAL & TESTING QUEUE */}
              {activeTab === 'approval' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-semibold text-white">
                      App Approval &amp; AI Pre-Check Queue
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Every Publish submission runs FLAI &amp; Guard Pre-Check first. Clean apps wait in Testing (24 Hours / 3 Days) until you Test and Accept or Decline.
                    </p>
                  </div>

                  {approvalQueue.length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#0B0E16] border border-[#222B3E] text-center text-slate-400">
                      No submissions in the approval queue yet. Creators can submit apps via Home Lobby or Settings → Accessibility → Publish.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {approvalQueue.map((item: AppSubmissionItem) => (
                        <div
                          key={item.id}
                          className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E] space-y-3 perf-card"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <img
                                src={item.logoUrl}
                                alt={item.appName}
                                className="w-12 h-12 rounded-xl object-cover border border-[#2A334B] shrink-0"
                              />
                              <div className="space-y-0.5">
                                <div className="text-sm font-semibold text-white">
                                  {item.appName}{' '}
                                  <span className="text-[11px] font-normal text-slate-400">
                                    by {item.author} · {item.mode.toUpperCase()}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-400 max-w-xl">
                                  {item.description}
                                </p>
                                <div className="text-[11px] text-slate-400 tabular-nums pt-0.5">
                                  Submitted {new Date(item.submittedAt).toLocaleString()} · Window: Approve in {item.reviewEstimate}
                                </div>
                              </div>
                            </div>

                            <span
                              className={`text-[11px] font-semibold uppercase ${
                                item.status === 'approved'
                                  ? 'text-emerald-300'
                                  : item.status === 'testing'
                                  ? 'text-[#F5C542]'
                                  : 'text-rose-300'
                              }`}
                            >
                              {item.status.replace('_', ' ')}
                            </span>
                          </div>

                          {/* AI Pre-Check Report */}
                          <div
                            className={`p-3 rounded-lg border text-[11px] space-y-1 ${
                              item.aiPreCheck.passed
                                ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-200'
                                : 'bg-rose-500/5 border-rose-500/30 text-rose-200'
                            }`}
                          >
                            <div className="font-semibold flex items-center gap-1.5">
                              {item.aiPreCheck.passed ? (
                                <ShieldCheck className="w-3.5 h-3.5" />
                              ) : (
                                <ShieldAlert className="w-3.5 h-3.5" />
                              )}
                              <span>
                                AI Security Pre-Check Score: {item.aiPreCheck.score}/100 · {item.aiPreCheck.summary}
                              </span>
                            </div>
                            {item.aiPreCheck.flaggedIssues.length > 0 && (
                              <ul className="list-disc pl-4 space-y-0.5 text-rose-200">
                                {item.aiPreCheck.flaggedIssues.map((iss, idx) => (
                                  <li key={idx}>{iss}</li>
                                ))}
                              </ul>
                            )}
                          </div>

                          {/* Testing & Decision Controls */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleTestProjectOrSubmission(
                                    item.projectData,
                                    item.projectId,
                                    item.appName
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#212B42] border border-[#2C3752] text-white font-medium flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <Play className="w-3.5 h-3.5 text-[#F5C542]" />
                                <span>Test / Use App</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  downloadPlayableStoreApk({
                                    id: item.projectId,
                                    appName: item.appName,
                                    gameName: item.gameName,
                                    author: item.author,
                                    description: item.description,
                                    mode: item.mode,
                                    logoUrl: item.logoUrl,
                                    screenshots: item.screenshots,
                                    downloads: 0,
                                    version: item.projectData.version || '1.0.0',
                                    updatedAt: item.submittedAt,
                                    projectData: item.projectData,
                                  });
                                  showToast(`Downloaded test package for "${item.appName}".`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#212B42] border border-[#2C3752] text-slate-200 font-medium flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <Download className="w-3.5 h-3.5 text-cyan-400" />
                                <span>Test APK Download</span>
                              </button>
                            </div>

                            {item.status === 'testing' && (
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={declineNotes[item.id] ?? ''}
                                  onChange={(e) =>
                                    setDeclineNotes((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Optional decline note..."
                                  className="bg-[#07090F] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-[11px] text-white outline-none w-44"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    acceptAppSubmission(item.id);
                                    showToast(`Accepted "${item.appName}" — now live in Store!`);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1 whitespace-nowrap"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Accept &amp; Publish</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    declineAppSubmission(
                                      item.id,
                                      declineNotes[item.id]?.trim() ||
                                        'Declined during Admin App Testing review.'
                                    );
                                    showToast(`Declined "${item.appName}".`);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 font-semibold flex items-center gap-1 whitespace-nowrap"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Decline</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 5. ADMIN SUPPORT SETTINGS */}
              {activeTab === 'support' && (
                <form onSubmit={handleSaveSupportSettings} className="space-y-4 max-w-2xl">
                  <div>
                    <h4 className="text-sm font-semibold text-white">
                      Admin Support Gmail &amp; Official Social Channels
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Support Gmail and social links remain empty until configured here. All saved links appear live in User Settings → Help.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E] space-y-3">
                    <label className="block space-y-1">
                      <span className="font-medium text-white flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#F5C542]" />
                        <span>Support Gmail Address (Empty by default)</span>
                      </span>
                      <input
                        type="email"
                        value={gmailDraft}
                        onChange={(e) => setGmailDraft(e.target.value)}
                        placeholder="e.g. support@yourdomain.com"
                        className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                      />
                    </label>

                    <div className="pt-2 border-t border-[#1D2436] space-y-2.5">
                      <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Official Social Links
                      </div>
                      {(
                        [
                          ['instagram', 'Instagram URL'],
                          ['youtube', 'YouTube URL'],
                          ['facebook', 'Facebook URL'],
                          ['twitter', 'Twitter / X URL'],
                          ['fism', 'FISM (Flame Integrative Social Media) URL'],
                        ] as [keyof typeof socialsDraft, string][]
                      ).map(([field, label]) => (
                        <label key={field} className="block space-y-1">
                          <span className="text-[11px] text-slate-300">{label}</span>
                          <input
                            type="url"
                            value={socialsDraft[field]}
                            onChange={(e) =>
                              setSocialsDraft((prev) => ({
                                ...prev,
                                [field]: e.target.value,
                              }))
                            }
                            placeholder={`https://... (${label})`}
                            className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold whitespace-nowrap"
                      >
                        Save Support Configuration
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* 6. API कनेक्टर (SDK, Config & Provider Auth Domains -> DC_ENC_v1 Converted Storage) */}
              {activeTab === 'connector' && (
                <div className="space-y-4 max-w-3xl">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-[#F5C542]" />
                        <span>API कनेक्टर (Firebase Config, SDK &amp; Auth Domain)</span>
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Paste your Firebase NPM, CDN, or Config snippet (<code className="text-cyan-300">apiKey</code> + <code className="text-cyan-300">authDomain</code>). If Auth Domain is left empty, <code className="text-emerald-300">authDomain</code> is auto-detected from your Firebase Config. Saving immediately activates Firebase Auth, Firestore, and Storage.
                      </p>
                    </div>
                  </div>

                  {/* Determine whether showing saved converted representation or empty/re-edit boxes */}
                  {apiConnector.savedAt && !connectorEditing ? (
                    <div className="p-4 rounded-xl bg-[#0B0E16] border border-emerald-500/35 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                          <ShieldCheck className="w-4 h-4" />
                          <span>Active &amp; Saved in Converted Format ({apiConnector.formatVersion})</span>
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          Saved {new Date(apiConnector.savedAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {(
                          [
                            ['NPM Code Box (Converted Token)', apiConnector.npmConverted],
                            ['CDN Code Box (Converted Token)', apiConnector.cdnConverted],
                            ['Config Code Box (Converted Token)', apiConnector.configConverted],
                            [
                              'Auth Domain (Converted Token)',
                              apiConnector.generalAuthDomainConverted || apiConnector.generalAuthUrlConverted,
                            ],
                            [
                              'Google Auth Domain (Converted Token)',
                              apiConnector.googleAuthDomainConverted || apiConnector.googleAuthUrlConverted,
                            ],
                            [
                              'Facebook Auth Domain (Converted Token)',
                              apiConnector.facebookAuthDomainConverted || apiConnector.facebookAuthUrlConverted,
                            ],
                            [
                              'Twitter / X Auth Domain (Converted Token)',
                              apiConnector.twitterAuthDomainConverted || apiConnector.twitterAuthUrlConverted,
                            ],
                            [
                              'GitHub Auth Domain (Converted Token)',
                              apiConnector.githubAuthDomainConverted || apiConnector.githubAuthUrlConverted,
                            ],
                          ] as [string, string | undefined][]
                        )
                          .filter(([, token]) => Boolean(token))
                          .map(([title, token]) => (
                            <div
                              key={title}
                              className="p-3 rounded-lg bg-[#07090F] border border-[#1E2538] space-y-1"
                            >
                              <div className="text-[11px] font-medium text-slate-300">{title}</div>
                              <div className="font-mono text-[11px] text-[#F5C542] break-all">
                                {maskTokenPreview(token)}
                              </div>
                            </div>
                          ))}
                      </div>

                      {(() => {
                        const runtimeCheck = readConvertedConnector(apiConnector);
                        return (
                          <div className="p-3 rounded-lg bg-[#0E1320] border border-[#222C44] text-[11px] text-slate-300 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-semibold text-white">
                                Active Firebase &amp; Login Scene Routing:
                              </div>
                              {runtimeCheck.firebaseConfig && (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-medium">
                                  Source: {runtimeCheck.firebaseSourceBox?.toUpperCase()} Box
                                </span>
                              )}
                            </div>

                            {runtimeCheck.error ? (
                              <div className="text-rose-300">Decode issue: {runtimeCheck.error}</div>
                            ) : (
                              <>
                                {runtimeCheck.firebaseConfig ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <div className="p-2 rounded bg-[#070A12] border border-[#1C253A]">
                                      <div className="text-slate-400">Firebase Project ID</div>
                                      <div className="text-emerald-300 font-semibold truncate">
                                        {runtimeCheck.firebaseConfig.projectId || 'Detected'}
                                      </div>
                                    </div>
                                    <div className="p-2 rounded bg-[#070A12] border border-[#1C253A]">
                                      <div className="text-slate-400">
                                        Auth Domain ({runtimeCheck.authDomainSource === 'manual' ? 'Custom' : 'Auto-Detected'})
                                      </div>
                                      <div className="text-cyan-300 font-mono truncate">
                                        {runtimeCheck.effectiveAuthDomain || 'Not Set'}
                                      </div>
                                    </div>
                                    <div className="p-2 rounded bg-[#070A12] border border-[#1C253A]">
                                      <div className="text-slate-400">Cloud Storage Bucket</div>
                                      <div className="text-slate-200 font-mono truncate">
                                        {runtimeCheck.firebaseConfig.storageBucket || 'Firestore Inline'}
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 text-amber-200">
                                    No Firebase Config detected yet. Paste your NPM, CDN, or Config snippet containing apiKey and authDomain/projectId.
                                  </div>
                                )}

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                  <div className="p-2 rounded bg-[#070A12] border border-[#1C253A]">
                                    <div className="text-slate-400">Google</div>
                                    <div className={runtimeCheck.providerStatus.googleConfigured ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
                                      {runtimeCheck.providerStatus.googleConfigured ? 'Configured' : 'Not Configured'}
                                    </div>
                                  </div>
                                  <div className="p-2 rounded bg-[#070A12] border border-[#1C253A]">
                                    <div className="text-slate-400">Facebook</div>
                                    <div className={runtimeCheck.providerStatus.facebookConfigured ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
                                      {runtimeCheck.providerStatus.facebookConfigured ? 'Configured' : 'Pending Domain'}
                                    </div>
                                  </div>
                                  <div className="p-2 rounded bg-[#070A12] border border-[#1C253A]">
                                    <div className="text-slate-400">Twitter / X</div>
                                    <div className={runtimeCheck.providerStatus.twitterConfigured ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
                                      {runtimeCheck.providerStatus.twitterConfigured ? 'Configured' : 'Pending Domain'}
                                    </div>
                                  </div>
                                  <div className="p-2 rounded bg-[#070A12] border border-[#1C253A]">
                                    <div className="text-slate-400">GitHub</div>
                                    <div className={runtimeCheck.providerStatus.githubConfigured ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
                                      {runtimeCheck.providerStatus.githubConfigured ? 'Configured' : 'Pending Domain'}
                                    </div>
                                  </div>
                                </div>

                                {(firebaseRuntime.lastMessage || firebaseRuntime.lastError) && (
                                  <div
                                    className={`p-2 rounded border ${
                                      firebaseRuntime.lastError
                                        ? 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                                        : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                                    }`}
                                  >
                                    {firebaseRuntime.lastError || firebaseRuntime.lastMessage}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })()}

                      <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                        Security Note: Browser-side encoding provides obfuscation at rest in local storage. Never commit or paste private server service-role keys into client-side code.
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={connectorTesting || firebaseRuntime.syncing}
                            onClick={async () => {
                              setConnectorTesting(true);
                              try {
                                const res = await testFirebaseConnectorConnection();
                                if (res) {
                                  showToast(res.message);
                                } else {
                                  showToast('Could not detect Firebase Config to test.');
                                }
                              } finally {
                                setConnectorTesting(false);
                              }
                            }}
                            className="px-3 py-2 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-500/45 text-cyan-200 font-semibold"
                          >
                            {connectorTesting ? 'Testing...' : 'Test Firebase Connection'}
                          </button>
                          <button
                            type="button"
                            disabled={connectorTesting || firebaseRuntime.syncing}
                            onClick={async () => {
                              setConnectorTesting(true);
                              try {
                                const res = await syncAllProjectsToFirebaseCloud();
                                if (res.synced > 0) {
                                  showToast(`Synced ${res.synced} project(s) to Firebase Firestore!`);
                                } else if (res.error) {
                                  showToast(res.error);
                                }
                              } finally {
                                setConnectorTesting(false);
                              }
                            }}
                            className="px-3 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-emerald-200 font-semibold"
                          >
                            {firebaseRuntime.syncing ? 'Syncing...' : 'Sync Projects to Firebase'}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setNpmInput('');
                              setCdnInput('');
                              setConfigInput('');
                              setGeneralAuthDomainInput('');
                              setGoogleAuthDomainInput('');
                              setFacebookAuthDomainInput('');
                              setTwitterAuthDomainInput('');
                              setGithubAuthDomainInput('');
                              setConnectorEditing(true);
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#182032] hover:bg-[#222D45] border border-[#2B3752] text-white font-semibold"
                          >
                            Re-edit / Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              clearApiConnector();
                              setNpmInput('');
                              setCdnInput('');
                              setConfigInput('');
                              setGeneralAuthDomainInput('');
                              setGoogleAuthDomainInput('');
                              setFacebookAuthDomainInput('');
                              setTwitterAuthDomainInput('');
                              setGithubAuthDomainInput('');
                              setConnectorEditing(false);
                              showToast('Cleared API कनेक्टर configuration.');
                            }}
                            className="px-3.5 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/45 text-rose-200 font-semibold flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Clear</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const domainFields = [
                          ['Auth Domain', generalAuthDomainInput],
                          ['Google Auth Domain', googleAuthDomainInput],
                          ['Facebook Auth Domain', facebookAuthDomainInput],
                          ['Twitter Auth Domain', twitterAuthDomainInput],
                          ['GitHub Auth Domain', githubAuthDomainInput],
                        ] as const;
                        for (const [label, val] of domainFields) {
                          if (val.trim() && !isValidAuthDomainOrUrl(val)) {
                            showToast(
                              `${label} must be a valid domain (e.g. example.firebaseapp.com) or https:// URL.`
                            );
                            return;
                          }
                        }

                        const hasAnyInput = Boolean(
                          npmInput.trim() ||
                            cdnInput.trim() ||
                            configInput.trim() ||
                            generalAuthDomainInput.trim() ||
                            googleAuthDomainInput.trim() ||
                            facebookAuthDomainInput.trim() ||
                            twitterAuthDomainInput.trim() ||
                            githubAuthDomainInput.trim()
                        );
                        if (!hasAnyInput) {
                          showToast('Enter at least one Firebase SDK/Config snippet or Auth Domain before saving.');
                          return;
                        }

                        const saved = saveApiConnector({
                          npm: npmInput,
                          cdn: cdnInput,
                          config: configInput,
                          generalAuthDomain: generalAuthDomainInput,
                          googleAuthDomain: googleAuthDomainInput,
                          facebookAuthDomain: facebookAuthDomainInput,
                          twitterAuthDomain: twitterAuthDomainInput,
                          githubAuthDomain: githubAuthDomainInput,
                        });
                        const verifyDecoded = readConvertedConnector(saved);
                        setNpmInput('');
                        setCdnInput('');
                        setConfigInput('');
                        setGeneralAuthDomainInput('');
                        setGoogleAuthDomainInput('');
                        setFacebookAuthDomainInput('');
                        setTwitterAuthDomainInput('');
                        setGithubAuthDomainInput('');
                        setConnectorEditing(false);

                        if (verifyDecoded.firebaseConfig) {
                          await testFirebaseConnectorConnection();
                          showToast(
                            `Firebase connected (${verifyDecoded.effectiveAuthDomain}) — Auth & Data saving activated.`
                          );
                        } else {
                          showToast(
                            verifyDecoded.providerStatus.googleConfigured
                              ? 'Saved API कनेक्टर (DC_ENC_v1) — Auth Domain routing activated.'
                              : 'Saved API कनेक्टर (DC_ENC_v1) — active auth state updated.'
                          );
                        }
                      }}
                      className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E] space-y-3.5"
                    >
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-200">
                          1. NPM Code Box (Optional — Firebase SDK / Config Supported)
                        </span>
                        <textarea
                          rows={3}
                          value={npmInput}
                          onChange={(e) => setNpmInput(e.target.value)}
                          placeholder="Paste Firebase NPM code (import { initializeApp } from 'firebase/app'; const firebaseConfig = { ... };)..."
                          className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-2 font-mono text-[11px] text-white outline-none focus:border-[#D4AF37]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-200">
                          2. CDN Code Box (Optional — Firebase CDN Script / Config Supported)
                        </span>
                        <textarea
                          rows={3}
                          value={cdnInput}
                          onChange={(e) => setCdnInput(e.target.value)}
                          placeholder="Paste Firebase CDN <script type='module'> snippet with firebaseConfig..."
                          className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-2 font-mono text-[11px] text-white outline-none focus:border-[#D4AF37]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-200">
                          3. Firebase / OAuth Config Code Box (Optional)
                        </span>
                        <textarea
                          rows={4}
                          value={configInput}
                          onChange={(e) => setConfigInput(e.target.value)}
                          placeholder="Paste Firebase Web Config JSON/object ({ apiKey: '...', authDomain: 'example.firebaseapp.com', projectId: '...', storageBucket: '...' })..."
                          className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-2 font-mono text-[11px] text-white outline-none focus:border-[#D4AF37]"
                        />
                      </label>

                      {/* Provider Auth Domain Fields (Plain text inputs allowing dots like example.firebaseapp.com) */}
                      <div className="pt-2 border-t border-[#1D2436] space-y-2.5">
                        <div className="text-[11px] font-semibold text-[#F5C542]">
                          Auth Domain Settings (Leave blank to auto-detect authDomain from Firebase Config)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="block space-y-1 sm:col-span-2">
                            <span className="text-[11px] text-slate-300">
                              Auth Domain (Auto-detected from Firebase Config if empty)
                            </span>
                            <input
                              type="text"
                              value={generalAuthDomainInput}
                              onChange={(e) => setGeneralAuthDomainInput(e.target.value)}
                              placeholder="example.firebaseapp.com"
                              className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-300">Google Auth Domain</span>
                            <input
                              type="text"
                              value={googleAuthDomainInput}
                              onChange={(e) => setGoogleAuthDomainInput(e.target.value)}
                              placeholder="example.firebaseapp.com"
                              className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-300">Facebook Auth Domain</span>
                            <input
                              type="text"
                              value={facebookAuthDomainInput}
                              onChange={(e) => setFacebookAuthDomainInput(e.target.value)}
                              placeholder="example.firebaseapp.com"
                              className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-300">Twitter / X Auth Domain</span>
                            <input
                              type="text"
                              value={twitterAuthDomainInput}
                              onChange={(e) => setTwitterAuthDomainInput(e.target.value)}
                              placeholder="example.firebaseapp.com"
                              className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-300">GitHub Auth Domain</span>
                            <input
                              type="text"
                              value={githubAuthDomainInput}
                              onChange={(e) => setGithubAuthDomainInput(e.target.value)}
                              placeholder="example.firebaseapp.com"
                              className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2538] text-[11px] text-slate-400">
                        All fields start empty. Saving converts configuration to <code className="text-[#F5C542]">DC_ENC_v1:</code> storage, auto-detects <code className="text-cyan-300">authDomain</code> from your Firebase Config if Auth Domain is empty, and activates Login &amp; Firebase Cloud saving immediately.
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        {connectorEditing && (
                          <button
                            type="button"
                            onClick={() => setConnectorEditing(false)}
                            className="px-3.5 py-2 rounded-lg bg-[#161C2B] text-slate-300 font-medium"
                          >
                            Cancel Re-edit
                          </button>
                        )}
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold whitespace-nowrap"
                        >
                          Save &amp; Activate Firebase
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Admin App Builder Logo, Self-Compile & Multi-Provider Cloud Keys */}
                  <AdminAppBuilderAndBackenderPanel />
                </div>
              )}

              {/* 7. ADS API MODERATION & SEARCH CONSOLE */}
              {activeTab === 'ads_api' && (
                <div className="space-y-4">
                  {/* Dedicated Store Banner Ads Manager */}
                  <AdminStoreBannerAdsManagerPanel />

                  <input
                    ref={adminAdPhotoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAdminAdPhotoFile}
                  />
                  <input
                    ref={adminAdVideoRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={handleAdminAdVideoFile}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-white">
                        Ads API Moderation &amp; Search Console
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Global 8-Ad Pool serves up to 6 active User Ads + 2 active Admin Ads. Blocking stops serving immediately.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCreateAdminAd((v) => !v)}
                      className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{showCreateAdminAd ? 'Close Admin Ad Form' : 'Create Admin Ad (Pool)'}</span>
                    </button>
                  </div>

                  {showCreateAdminAd && (
                    <form
                      onSubmit={handleCreateAdminAd}
                      className="p-4 rounded-xl bg-[#0B0E16] border border-[#D4AF37]/40 space-y-3"
                    >
                      <div className="text-xs font-semibold text-[#F5C542]">
                        Publish Admin Featured Ad (Up to 2 in 8-Ad Global Pool)
                      </div>
                      {adminAdError && (
                        <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-[11px]">
                          {adminAdError}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        <label className="block space-y-1">
                          <span className="text-slate-300">Ad Name</span>
                          <input
                            type="text"
                            value={adminAdName}
                            onChange={(e) => setAdminAdName(e.target.value)}
                            placeholder="e.g. Dark Create Pro Event"
                            className="w-full bg-[#111624] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-slate-300">Format (Auto-Crop)</span>
                          <select
                            value={adminAdFormat}
                            onChange={(e) => setAdminAdFormat(e.target.value as AdFormatType)}
                            className="w-full bg-[#111624] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                          >
                            <option value="banner">Banner Ad</option>
                            <option value="popup">Popup / 3D Popup</option>
                            <option value="reward">Reward Ad</option>
                            <option value="purchase">Purchase Ad</option>
                            <option value="social_bar">Social Bar Ad</option>
                            <option value="native_banner">Native Banner Ad</option>
                            <option value="popunder">Popunder Ad</option>
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-slate-300">Link URL (Optional)</span>
                          <input
                            type="url"
                            value={adminAdLinkUrl}
                            onChange={(e) => setAdminAdLinkUrl(e.target.value)}
                            placeholder="https://darkcreate.netlify.app/"
                            className="w-full bg-[#111624] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                          />
                        </label>
                      </div>
                      <label className="block space-y-1 text-xs">
                        <span className="text-slate-300">Description</span>
                        <input
                          type="text"
                          value={adminAdDesc}
                          onChange={(e) => setAdminAdDesc(e.target.value)}
                          placeholder="Featured campaign note shown on Home & In-App ad slots..."
                          className="w-full bg-[#111624] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                        />
                      </label>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => adminAdPhotoRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-[#141A29] border border-[#28324B] text-slate-200 hover:border-sky-500/40 flex items-center gap-1.5"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                          <span>{adminAdPhoto ? 'Change Photo' : 'Attach Photo'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => adminAdVideoRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-[#141A29] border border-[#28324B] text-slate-200 hover:border-purple-500/40 flex items-center gap-1.5"
                        >
                          <Video className="w-3.5 h-3.5 text-purple-400" />
                          <span>{adminAdVideo ? 'Change Video' : 'Attach Video'}</span>
                        </button>
                        <button
                          type="submit"
                          className="ml-auto px-4 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold"
                        >
                          Publish Admin Ad
                        </button>
                      </div>
                      {(adminAdPhoto || adminAdVideo) && (
                        <AutoCroppedAdMedia
                          format={adminAdFormat}
                          photoUrl={adminAdPhoto}
                          videoUrl={adminAdVideo}
                          title={adminAdName || 'Admin Featured Ad'}
                          compact
                        />
                      )}
                    </form>
                  )}

                  {/* KPI Summary Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                      <div className="text-[11px] text-slate-400">Total Ads Created</div>
                      <div className="text-lg font-semibold text-white tabular-nums mt-0.5">
                        {unifiedAds.length}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                      <div className="text-[11px] text-slate-400">20-Char Ad IDs Issued</div>
                      <div className="text-lg font-semibold text-[#F5C542] tabular-nums mt-0.5">
                        {unifiedAds.filter((a) => a.adId20.length === 20).length}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                      <div className="text-[11px] text-slate-400">Active Creators</div>
                      <div className="text-lg font-semibold text-emerald-300 tabular-nums mt-0.5">
                        {new Set(unifiedAds.map((a) => a.userAppId)).size}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                      <div className="text-[11px] text-slate-400">Blocked Ads</div>
                      <div className="text-lg font-semibold text-rose-300 tabular-nums mt-0.5">
                        {unifiedAds.filter((a) => a.blocked).length}
                      </div>
                    </div>
                  </div>

                  {/* Multi-Key Search + Format Filter */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={adSearchQuery}
                        onChange={(e) => setAdSearchQuery(e.target.value)}
                        placeholder="Search by User Email, App ID, 20-Char Ad ID, or Project ID..."
                        className="w-full bg-[#0B0E16] border border-[#252E44] rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <select
                      value={adFormatFilter}
                      onChange={(e) => setAdFormatFilter(e.target.value as 'all' | AdFormatType)}
                      className="bg-[#0B0E16] border border-[#252E44] rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-[#D4AF37]"
                    >
                      <option value="all">All Ad Formats</option>
                      <option value="banner">Banner Ad</option>
                      <option value="popup">Popup / 3D Popup</option>
                      <option value="popunder">Popunder Ad</option>
                      <option value="reward">Reward Ad</option>
                      <option value="purchase">Purchase Ad</option>
                      <option value="social_bar">Social Bar Ad</option>
                      <option value="native_banner">Native Banner Ad</option>
                      <option value="button">Button Ad</option>
                      <option value="other">Other Ad</option>
                    </select>
                  </div>

                  {/* Active Scope Blocks Summary */}
                  {(blockedAdRules.adIds.length > 0 ||
                    blockedAdRules.appIds.length > 0 ||
                    blockedAdRules.projectIds.length > 0 ||
                    blockedAdRules.emails.length > 0) && (
                    <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/35 space-y-2">
                      <div className="text-[11px] font-semibold text-rose-200">
                        Active Moderation Block Rules
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {blockedAdRules.adIds.map((val) => (
                          <button
                            key={`bad_${val}`}
                            type="button"
                            onClick={() => handleSafeUnblockScope('adId', val, 'Ad ID')}
                            className="px-2 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] font-mono text-rose-100 hover:bg-emerald-600/25 hover:border-emerald-500/40"
                          >
                            Ad ID: {val} · Unblock
                          </button>
                        ))}
                        {blockedAdRules.appIds.map((val) => (
                          <button
                            key={`bapp_${val}`}
                            type="button"
                            onClick={() => handleSafeUnblockScope('appId', val, 'App ID')}
                            className="px-2 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] font-mono text-rose-100 hover:bg-emerald-600/25 hover:border-emerald-500/40"
                          >
                            App ID: {val} · Unblock
                          </button>
                        ))}
                        {blockedAdRules.projectIds.map((val) => (
                          <button
                            key={`bprj_${val}`}
                            type="button"
                            onClick={() => handleSafeUnblockScope('projectId', val, 'Project ID')}
                            className="px-2 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] font-mono text-rose-100 hover:bg-emerald-600/25 hover:border-emerald-500/40"
                          >
                            Project: {val} · Unblock
                          </button>
                        ))}
                        {blockedAdRules.emails.map((val) => (
                          <button
                            key={`bem_${val}`}
                            type="button"
                            onClick={() => handleSafeUnblockScope('email', val, 'Creator Email')}
                            className="px-2 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] text-rose-100 hover:bg-emerald-600/25 hover:border-emerald-500/40"
                          >
                            Email: {val} · Unblock
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Unified Searchable Ads List */}
                  {filteredUnifiedAds.length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#0B0E16] border border-[#222B3E] text-center text-slate-400">
                      {unifiedAds.length === 0
                        ? 'No ads created yet. Ads created in Menu → Ads, Create Ads ID, or Studio projects will appear here.'
                        : `No ads matched "${adSearchQuery}".`}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#1E2538] rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                      {filteredUnifiedAds.slice(0, adsVisibleLimit).map((rec) => {
                        const isAppBlocked = blockedAdRules.appIds.includes(rec.userAppId);
                        const isEmailBlocked = blockedAdRules.emails.some(
                          (e) => e.toLowerCase() === rec.creatorEmail.toLowerCase()
                        );
                        return (
                          <div key={rec.uid} className="p-3.5 space-y-2.5 perf-row">
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <AutoCroppedAdMedia
                                  format={rec.format}
                                  photoUrl={rec.photoUrl}
                                  videoUrl={rec.videoUrl}
                                  title={rec.adName}
                                  compact
                                  className="shrink-0"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-white truncate">
                                      {rec.adName}
                                    </span>
                                    <span className="text-[11px] text-slate-400">
                                      · {formatAdLabel(rec.format)} ·{' '}
                                      {rec.targetType === 'studio_project'
                                        ? 'Studio Widget'
                                        : formatTargetTypeLabel(rec.targetType)}
                                    </span>
                                    {rec.blocked ? (
                                      <span className="text-[10px] font-bold text-rose-300 uppercase">
                                        · Blocked
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-semibold text-emerald-300 uppercase">
                                        · Active
                                      </span>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                                    <div className="truncate">
                                      Ad ID: <span className="text-[#F5C542]">{rec.adId20}</span>
                                    </div>
                                    <div className="truncate">
                                      App ID: <span className="text-cyan-300">{rec.userAppId}</span>
                                    </div>
                                    <div className="truncate">
                                      Project: <span className="text-slate-200">{rec.projectId}</span> ({rec.projectName})
                                    </div>
                                    <div className="truncate font-sans">
                                      Email: <span className="text-slate-200">{rec.creatorEmail}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Moderation Controls */}
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                {rec.blocked ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSafeUnblockScope('adId', rec.adId20, 'Ad ID')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    <span>Unblock Ad</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSafeBlockScope('adId', rec.adId20, 'Ad ID')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Block Ad ID</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    isAppBlocked
                                      ? handleSafeUnblockScope('appId', rec.userAppId, 'App ID')
                                      : handleSafeBlockScope('appId', rec.userAppId, 'App ID')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1E263B] border border-[#28334C] text-slate-200 text-[11px] whitespace-nowrap"
                                >
                                  {isAppBlocked ? 'Unblock App ID' : 'Block App ID'}
                                </button>

                                {rec.creatorEmail && rec.creatorEmail !== 'unverified@darkcreate.local' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isEmailBlocked
                                        ? handleSafeUnblockScope('email', rec.creatorEmail, 'Email')
                                        : handleSafeBlockScope('email', rec.creatorEmail, 'Email')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1E263B] border border-[#28334C] text-slate-200 text-[11px] whitespace-nowrap"
                                  >
                                    {isEmailBlocked ? 'Unblock Email' : 'Block Email'}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleSafeDeleteAd(rec)}
                                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300"
                                  title="Delete Ad"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {filteredUnifiedAds.length > adsVisibleLimit && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setAdsVisibleLimit((prev) => prev + 30)}
                        className="px-4 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1E263A] border border-[#28334C] text-xs font-semibold text-slate-200"
                      >
                        Show More Ads ({filteredUnifiedAds.length - adsVisibleLimit} remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 8. ADMIN DUAL NOTIFICATIONS (Normal Notification & Earning Notification) */}
              {activeTab === 'notifications' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-white">
                        Admin Notification Channels
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Separate queues for general studio/moderation alerts and payout withdrawal approvals.
                      </p>
                    </div>

                    <div className="flex items-center bg-[#0B0E16] border border-[#222B3E] rounded-lg p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => setAdminNotifChannel('normal')}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
                          adminNotifChannel === 'normal'
                            ? 'bg-blue-600/25 text-blue-200 border border-blue-500/40'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Normal Notification</span>
                        {adminNormalNotifications.filter((n) => !n.read).length > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-blue-500/30 text-[10px]">
                            {adminNormalNotifications.filter((n) => !n.read).length}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminNotifChannel('earning')}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
                          adminNotifChannel === 'earning'
                            ? 'bg-[#D4AF37]/20 text-[#F5C542] border border-[#D4AF37]/45'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Earning Notification</span>
                        {withdrawalRequests.filter((w) => w.status === 'pending').length > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/30 text-[10px]">
                            {withdrawalRequests.filter((w) => w.status === 'pending').length}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {adminNotifChannel === 'normal' ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-400">
                          Studio, account, invite join, and moderation alerts
                        </span>
                        {adminNormalNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={clearAdminNormalNotifications}
                            className="px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/35 text-[11px] text-rose-200"
                          >
                            Clear Normal Alerts
                          </button>
                        )}
                      </div>

                      {adminNormalNotifications.length === 0 &&
                      notifications.filter((n) => n.targetType !== 'payout' && n.targetType !== 'welcome_otp').length === 0 ? (
                        <div className="p-6 rounded-xl bg-[#0B0E16] border border-[#20273B] text-center text-slate-400">
                          No Normal Notifications recorded yet.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {adminNormalNotifications.map((item) => (
                            <div
                              key={item.id}
                              onClick={() => markAdminNormalNotificationRead(item.id)}
                              className={`p-3.5 rounded-xl border cursor-pointer space-y-1 ${
                                item.read
                                  ? 'bg-[#0B0E16] border-[#1E2538] opacity-80'
                                  : 'bg-blue-500/10 border-blue-500/35'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-white">{item.title}</span>
                                <span className="text-[10px] text-slate-400">
                                  {new Date(item.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300">{item.message}</p>
                            </div>
                          ))}

                          {notifications
                            .filter((n) => n.targetType !== 'payout' && n.targetType !== 'welcome_otp')
                            .map((n) => (
                              <div
                                key={n.id}
                                className="p-3.5 rounded-xl bg-[#0B0E16] border border-[#1E2538] space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-white">
                                    {n.targetType.toUpperCase()} · {n.targetName} ({n.action})
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    {new Date(n.createdAt).toLocaleString()}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-300">{n.reason}</p>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {withdrawalRequests.length === 0 ? (
                        <div className="p-6 rounded-xl bg-[#0B0E16] border border-[#20273B] text-center text-slate-400 space-y-1">
                          <Wallet className="w-6 h-6 text-slate-600 mx-auto" />
                          <div className="text-sm font-medium text-white">
                            No Earning Withdrawal Requests Yet
                          </div>
                          <p className="text-[11px] text-slate-500">
                            When a creator requests a withdrawal ($100 minimum) via PhonePe or PayPal, it will appear here for Accept or Decline review.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {withdrawalRequests.map((req) => (
                            <div
                              key={req.id}
                              className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E] space-y-3"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-white text-sm">
                                      ${req.amountUsd.toFixed(2)} USD
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-[#182032] border border-[#2A3752] text-[10px] font-semibold uppercase text-cyan-200">
                                      {req.method === 'phonepe' ? 'PhonePe' : 'PayPal'}
                                    </span>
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
                                  <div className="text-[11px] text-slate-300 mt-1">
                                    User: <strong className="text-white">{req.userName}</strong> ({req.userEmail})
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    Requested: {new Date(req.createdAt).toLocaleString()}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await navigator.clipboard.writeText(req.payoutCopyValue);
                                      } catch {
                                        // Safe fallback
                                      }
                                      setCopiedWithdrawId(req.id);
                                      showToast(`Copied payment ID: ${req.payoutCopyValue}`);
                                      window.setTimeout(() => setCopiedWithdrawId(null), 2000);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#161D2F] hover:bg-[#1E2740] border border-[#2C3854] text-[11px] font-semibold text-slate-200 flex items-center gap-1"
                                  >
                                    {copiedWithdrawId === req.id ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5 text-[#F5C542]" />
                                    )}
                                    <span>
                                      {copiedWithdrawId === req.id ? 'Copied' : 'Copy Details'}
                                    </span>
                                  </button>
                                </div>
                              </div>

                              <div className="p-2.5 rounded-lg bg-[#080B12] border border-[#1E2538] text-[11px] text-slate-200 flex flex-wrap items-center justify-between gap-2">
                                <span>{req.payoutDetailsSummary}</span>
                                <span className="font-mono text-emerald-300">
                                  {req.payoutCopyValue}
                                </span>
                              </div>

                              {req.status === 'pending' && (
                                <div className="flex items-center justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = declineWithdrawalRequest(req.id);
                                      if (res.ok) {
                                        showToast(
                                          `Declined $${req.amountUsd.toFixed(
                                            2
                                          )} withdrawal. Balance refunded to creator wallet.`
                                        );
                                      }
                                    }}
                                    className="px-3.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/45 text-rose-200 text-xs font-semibold flex items-center gap-1.5"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Decline &amp; Refund</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = approveWithdrawalRequest(req.id);
                                      if (res.ok) {
                                        showToast(
                                          `Approved $${req.amountUsd.toFixed(
                                            2
                                          )} payout via ${
                                            req.method === 'phonepe' ? 'PhonePe' : 'PayPal'
                                          }.`
                                        );
                                      }
                                    }}
                                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Accept Payout</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

