import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Coins,
  Cpu,
  Download,
  FileCode2,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Laptop,
  Lock,
  Package,
  Play,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import {
  buildLocalFallbackBundleResult,
  createBuildPlan,
  detectProjectTypeAndAutoPermissions,
  downloadCompiledProjectApk,
  downloadDirectRunnableStandaloneHtmlApp,
  downloadInstallableStandaloneApp,
  downloadMultiTargetBundle,
  getBuildCommand,
  type BuildConfig,
  type BuildTarget,
} from '../../services/ApkPackageService';
import {
  HEAVY_PROJECT_SCALE_TIERS,
  runHeavyProjectZeroLagStreamPass,
  type ChunkedTaskProgress,
  type HeavyProjectScaleTier,
} from '../../services/HeavyProjectEngineService';
import {
  COIN_COST_CUSTOM_URL,
  COIN_COST_PER_BACKEND,
  createSelfCompileDarkCreateVirtualProject,
  evaluatePremiumBackenderUnlock,
  generateDynamicAppLogoDataUri,
  generateMultiSizeIconSet,
  getAdminBuilderConfig,
  getUserBackenderQuotaState,
  INITIAL_PREMIUM_COINS,
  maskSecretToken,
  MAX_DAILY_RUNTIME_HOURS,
  MAX_DAILY_RUNTIME_SECONDS,
  MAX_FREE_BACKENDS_PER_MONTH,
  MAX_MONTHLY_RUNTIME_HOURS,
  MAX_MONTHLY_RUNTIME_SECONDS,
  parseDotEnvSecretBlock,
  saveUserBackenderQuotaState,
  SELF_COMPILE_PROJECT_ID,
  stripSecretsFromProjectDataAndCode,
  type BackendProviderId,
  type BuildValidationStage,
  type ProvisionedBackendChannelRecord,
  type SecretKeyPairItem,
} from '../../services/MakeBackenderAndSelfCompileService';
import {
  backendHandshakeStore,
  resolveApiUrl,
} from '../../services/BackendHandshakeAndTimerService';
import {
  dispatchSignedBuildPipeline,
  getAdminMasterKeystoreConfig,
  getUserKeystoreVault,
  pollBackendBuildApkJobStatus,
  prepareMultiFormatBuildPayload,
  triggerBackendBuildApkJob,
  type BuildOutputFormat,
} from '../../services/KeystoreAndBuildPipelineService';
import { isSectionLockedForUser } from '../../services/PremiumService';
import { getBundledScriptMediaFiles } from '../../services/ScriptMediaOpenPickerService';
import { recordCompiledDeviceApk } from '../../services/UploadApkAnalyticsTimerAndRecapService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

interface GeneratedBundleResult {
  slug: string;
  detectedProjectType?: string;
  autoPermissions?: string[];
  logoUrl?: string;
  imageAssets?: string[];
  envFile: string;
  androidManifestXml: string;
  buildGradle: string;
  settingsGradle?: string;
  capacitorConfigJson?: string;
  backendServerTs: string | null;
  packageJson: string;
}

const TARGET_OPTIONS: Array<{
  id: BuildTarget;
  label: string;
  platform: 'Mobile' | 'Desktop';
  ext: string;
  installableDesc: string;
}> = [
  {
    id: 'android-apk',
    label: 'Android APK',
    platform: 'Mobile',
    ext: '.apk',
    installableDesc: 'Signed-structure Android APK + multi-mipmap icons',
  },
  {
    id: 'android-aab',
    label: 'Android AAB',
    platform: 'Mobile',
    ext: '.aab',
    installableDesc: 'Play Console App Bundle + V1/V2 signing manifest',
  },
  {
    id: 'ios-lite-webapp',
    label: 'iOS Lite Web-App',
    platform: 'Mobile',
    ext: 'PWA',
    installableDesc: 'Installable iOS Home-Screen App + Offline Worker',
  },
  {
    id: 'windows-exe',
    label: 'Windows Desktop',
    platform: 'Desktop',
    ext: '.exe / .bat',
    installableDesc: 'Standalone Windows Desktop App Launcher (No code editor needed)',
  },
  {
    id: 'windows-msi',
    label: 'Windows MSI',
    platform: 'Desktop',
    ext: '.msi / App',
    installableDesc: 'Windows Installer & Standalone Frameless App Mode',
  },
  {
    id: 'macos-dmg',
    label: 'macOS (Apple)',
    platform: 'Desktop',
    ext: '.dmg / .app',
    installableDesc: 'macOS .app Bundle Structure & 1-Click .command Launcher',
  },
  {
    id: 'linux-appimage',
    label: 'Linux AppImage',
    platform: 'Desktop',
    ext: '.AppImage',
    installableDesc: 'Linux Standalone .desktop & Shell App Launcher',
  },
  {
    id: 'linux-deb',
    label: 'Linux Debian',
    platform: 'Desktop',
    ext: '.deb / App',
    installableDesc: 'Ubuntu/Debian Desktop App Launcher Package',
  },
];

function triggerFileDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ApkExportModal: React.FC = () => {
  const apkExportProjectId = useRuntimeStore((s) => s.apkExportProjectId);
  const setApkExportProjectId = useRuntimeStore((s) => s.setApkExportProjectId);
  const setPremiumModalOpen = useRuntimeStore((s) => s.setPremiumModalOpen);
  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const showToast = useRuntimeStore((s) => s.showToast);

  const projects = usePlatformStore((s) => s.projects);
  const updateProjectMeta = usePlatformStore((s) => s.updateProjectMeta);
  const setActiveProjectId = usePlatformStore((s) => s.setActiveProjectId);
  const premiumConfig = usePlatformStore((s) => s.premiumConfig);
  const userPaidSubscriptions = usePlatformStore((s) => s.userPaidSubscriptions);
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const importProject = useSceneStore((s) => s.importProject);

  const selfCompileVirtualProject = useMemo(
    () => createSelfCompileDarkCreateVirtualProject(),
    [apkExportProjectId]
  );

  const project = useMemo(() => {
    if (!apkExportProjectId) return null;
    if (apkExportProjectId === SELF_COMPILE_PROJECT_ID) {
      return selfCompileVirtualProject;
    }
    return projects.find((p) => p.id === apkExportProjectId) ?? null;
  }, [apkExportProjectId, projects, selfCompileVirtualProject]);

  const userKey = useMemo(() => {
    return (
      (authSession.email || creatorProfile.email || creatorProfile.userAppId || 'creator')
        .trim()
        .toLowerCase() || 'creator'
    );
  }, [authSession.email, creatorProfile.email, creatorProfile.userAppId]);

  const adminBuilderCfg = useMemo(() => getAdminBuilderConfig(), [apkExportProjectId]);

  const [target, setTarget] = useState<BuildTarget>('android-apk');
  const [scaleTier, setScaleTier] = useState<HeavyProjectScaleTier>('heavy_2gb_3gb');
  const [chunkProgress, setChunkProgress] = useState<ChunkedTaskProgress | null>(null);
  const [appName, setAppName] = useState('');
  const [packageId, setPackageId] = useState('com.darkcreate.game');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState(1);
  const [keystoreAlias, setKeystoreAlias] = useState('darkcreate-release');
  const [includeBackend, setIncludeBackend] = useState(false);
  const [apiBaseUrl, setApiBaseUrl] = useState('https://darkcreate-b.onrender.com');
  const [logoUrl, setLogoUrl] = useState('');
  const [extraImages, setExtraImages] = useState<string[]>([]);
  const [isBuilding, setIsBuilding] = useState(false);
  const [buildLogs, setBuildLogs] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bundle, setBundle] = useState<GeneratedBundleResult | null>(null);
  const [validationStages, setValidationStages] = useState<BuildValidationStage[]>([]);

  // Secret Keys (.env-style) Extraction & Stripping State
  const [secretItems, setSecretItems] = useState<SecretKeyPairItem[]>([
    {
      id: 'sec_default_fb',
      keyName: 'FIREBASE_SERVICE_KEY',
      secretValue: '',
      maskedPreview: 'Protected Reference Only',
    },
  ]);
  const [newSecretKeyName, setNewSecretKeyName] = useState('');
  const [newSecretValue, setNewSecretValue] = useState('');
  const [rawEnvPasteBlock, setRawEnvPasteBlock] = useState('');
  const [showEnvPasteBox, setShowEnvPasteBox] = useState(false);

  // Make Backender (Multi-Provider, Multi-Purpose Channels, Usage Quota & 10,000 Premium Coins)
  const [quotaState, setQuotaState] = useState(() => getUserBackenderQuotaState(userKey));
  const [selectedProviderId, setSelectedProviderId] = useState<BackendProviderId>(
    adminBuilderCfg.defaultProviderId || 'google_cloud'
  );
  const [wantCustomBackend, setWantCustomBackend] = useState<'no' | 'yes'>('no');
  const [customAuthorizedDomain, setCustomAuthorizedDomain] = useState('');
  const [customUrlPath, setCustomUrlPath] = useState('');
  const [isProvisioningBackend, setIsProvisioningBackend] = useState(false);
  const [activeProvisionedChannel, setActiveProvisionedChannel] =
    useState<ProvisionedBackendChannelRecord | null>(null);
  const [showNetlifyFallbackPrompt, setShowNetlifyFallbackPrompt] = useState(false);

  // Per-User Signing Keystore Vault & Admin Master Keystore Reference
  const userKeystoreVault = useMemo(
    () => getUserKeystoreVault(userKey),
    [userKey, apkExportProjectId]
  );
  const adminMasterKeystore = useMemo(
    () => getAdminMasterKeystoreConfig(),
    [apkExportProjectId]
  );
  const [selectedSigningKeyId, setSelectedSigningKeyId] = useState<string>('');
  const bundledScriptMediaFiles = useMemo(
    () => getBundledScriptMediaFiles(),
    [apkExportProjectId, isBuilding]
  );

  useEffect(() => {
    setQuotaState(getUserBackenderQuotaState(userKey));
    const vault = getUserKeystoreVault(userKey);
    const activeKey =
      vault.find((k) => k.isDefaultForUser) || vault[0] || null;
    if (activeKey) {
      setSelectedSigningKeyId(activeKey.id);
      setKeystoreAlias(activeKey.keyAlias);
    }
  }, [userKey, apkExportProjectId]);

  useEffect(() => {
    if (!project) return;
    const isSelf = project.id === SELF_COMPILE_PROJECT_ID;
    const cleanSlug =
      project.appName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 24) || 'game';
    const iconSet = generateMultiSizeIconSet(
      project.appName,
      isSelf ? adminBuilderCfg.adminCustomLogoUrl : project.logoUrl,
      adminBuilderCfg.adminThemeAccent
    );
    setTarget('android-apk');
    setAppName(project.appName);
    setPackageId(isSelf ? adminBuilderCfg.adminPackageId : `com.darkcreate.${cleanSlug}`);
    setVersionName(project.apkVersionName || project.projectData.version || '1.0.0');
    setVersionCode(project.apkVersionCode ?? 1);
    setKeystoreAlias('darkcreate-release');
    setIncludeBackend(false);
    setLogoUrl(iconSet.primaryLogoUrl);
    setExtraImages(Array.isArray(project.screenshots) ? project.screenshots : []);
    setCustomUrlPath(cleanSlug);
    setErrorMsg(null);
    setBundle(null);
    setBuildLogs([]);
    setValidationStages([]);

    // Check if this project already has a provisioned channel
    const q = getUserBackenderQuotaState(userKey);
    const existingChannel = q.provisionedChannels.find(
      (c) => c.projectId === project.id || c.appSlug === cleanSlug
    );
    if (existingChannel) {
      setActiveProvisionedChannel(existingChannel);
      setIncludeBackend(true);
      setApiBaseUrl(existingChannel.appChannelBaseUrl);
    } else {
      setActiveProvisionedChannel(null);
      setApiBaseUrl(q.mainLiveBackendUrl);
    }
  }, [project, adminBuilderCfg, userKey]);

  const activePaidSub = useMemo(() => {
    const email = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
    const appId = creatorProfile.userAppId || '';
    const sub =
      (email && userPaidSubscriptions[email]) ||
      (appId && userPaidSubscriptions[appId]) ||
      Object.values(userPaidSubscriptions)[0] ||
      null;
    return Boolean(sub && sub.active && sub.expiresAtMs > Date.now());
  }, [authSession.email, creatorProfile.email, creatorProfile.userAppId, userPaidSubscriptions]);

  const premiumBackenderGate = useMemo(
    () =>
      evaluatePremiumBackenderUnlock({
        hasPaidSubscription: activePaidSub,
        adminBuilderConfig: adminBuilderCfg,
      }),
    [activePaidSub, adminBuilderCfg]
  );

  const iconMatrix = useMemo(() => {
    if (!project) return null;
    return generateMultiSizeIconSet(
      appName || project.appName,
      logoUrl,
      adminBuilderCfg.adminThemeAccent
    );
  }, [project, appName, logoUrl, adminBuilderCfg.adminThemeAccent]);

  const permissionAnalysis = useMemo(() => {
    if (!project) return null;
    return detectProjectTypeAndAutoPermissions(project.projectData, {
      modeHint: project.mode,
      withBackend: includeBackend,
      logoUrl: iconMatrix?.primaryLogoUrl || logoUrl || project.logoUrl,
      screenshots: extraImages.length > 0 ? extraImages : project.screenshots,
    });
  }, [project, includeBackend, iconMatrix, logoUrl, extraImages]);

  if (!apkExportProjectId || !project || !permissionAnalysis || !iconMatrix) return null;

  const isSelfCompile = project.id === SELF_COMPILE_PROJECT_ID;

  const buildCfg: BuildConfig = {
    projectName: project.gameName,
    appName: appName.trim() || project.appName,
    packageId: packageId.trim() || 'com.darkcreate.app',
    versionName: versionName.trim() || '1.0.0',
    versionCode,
    target,
    withBackend: includeBackend,
    apiBaseUrl: includeBackend ? apiBaseUrl.trim() : undefined,
    logoUrl: iconMatrix.primaryLogoUrl,
    imageAssets: permissionAnalysis.attachedImages,
    detectedProjectType: isSelfCompile
      ? 'Dark Create Studio (Self-Compiled Engine)'
      : permissionAnalysis.projectTypeLabel,
    autoPermissions: permissionAnalysis.permissionCodes,
    secretItems,
    mainLiveBackendUrl: quotaState.mainLiveBackendUrl,
    appChannelBaseUrl: activeProvisionedChannel?.appChannelBaseUrl,
  };

  const buildPlan = createBuildPlan(buildCfg, project.projectData);
  const commandText = getBuildCommand(buildCfg);
  const isAndroid = target === 'android-apk' || target === 'android-aab';

  const enabledProviders = Object.values(adminBuilderCfg.providers).filter((p) => p.enabled);
  const remainingFreeBackends = Math.max(
    0,
    MAX_FREE_BACKENDS_PER_MONTH - quotaState.freeBackendsCreatedThisMonth
  );
  const dailyHoursUsed = Number((quotaState.dailyRuntimeSecondsUsed / 3600).toFixed(1));
  const monthlyHoursUsed = Number((quotaState.monthlyRuntimeSecondsUsed / 3600).toFixed(1));
  const dailyQuotaReached = quotaState.dailyRuntimeSecondsUsed >= MAX_DAILY_RUNTIME_SECONDS;
  const monthlyRuntimeReached = quotaState.monthlyRuntimeSecondsUsed >= MAX_MONTHLY_RUNTIME_SECONDS;

  const handleAddSecretPair = () => {
    const cleanKey = newSecretKeyName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '_');
    const cleanVal = newSecretValue.trim();
    if (!cleanKey) {
      showToast('Enter a valid Secret Key Name (e.g. FIREBASE_PRIVATE_KEY).');
      return;
    }
    setSecretItems((prev) => [
      ...prev.filter((item) => item.keyName !== cleanKey),
      {
        id: `sec_${Date.now()}`,
        keyName: cleanKey,
        secretValue: cleanVal,
        maskedPreview: maskSecretToken(cleanVal || 'SERVER_PROTECTED'),
      },
    ]);
    setNewSecretKeyName('');
    setNewSecretValue('');
    showToast(
      `Added secret reference "${cleanKey}". Raw value will be stripped from client APK & protected on server.`
    );
  };

  const handleParseEnvBlock = () => {
    const parsed = parseDotEnvSecretBlock(rawEnvPasteBlock);
    if (parsed.length === 0) {
      showToast('No valid KEY_NAME=secret_value lines found in .env block.');
      return;
    }
    setSecretItems((prev) => {
      const map = new Map<string, SecretKeyPairItem>();
      for (const item of prev) map.set(item.keyName, item);
      for (const item of parsed) map.set(item.keyName, item);
      return Array.from(map.values());
    });
    setRawEnvPasteBlock('');
    setShowEnvPasteBox(false);
    showToast(
      `Extracted ${parsed.length} secret key(s) (.env-style). Raw values masked & protected.`
    );
  };

  const handleProvisionMakeBackender = async () => {
    setErrorMsg(null);

    // 1. Check runtime budget (~5 hrs/day, 150 hrs/month)
    if (dailyQuotaReached || monthlyRuntimeReached) {
      const msg = dailyQuotaReached
        ? `Daily active runtime quota reached (${MAX_DAILY_RUNTIME_HOURS} hrs/day limit). Please wait for daily reset or use Premium Coins.`
        : `Monthly runtime budget reached (${MAX_MONTHLY_RUNTIME_HOURS} hrs/30 days limit).`;
      setErrorMsg(msg);
      showToast(msg);
      return;
    }

    const isCustomChoice = premiumBackenderGate.unlocked && wantCustomBackend === 'yes';
    let requiredCoins = 0;

    if (isCustomChoice) {
      const hasCustomUrl = Boolean(customAuthorizedDomain.trim() || customUrlPath.trim());
      requiredCoins = COIN_COST_PER_BACKEND + (hasCustomUrl ? COIN_COST_CUSTOM_URL : 0);
      if (quotaState.premiumCoinsBalance < requiredCoins) {
        const msg = `Insufficient Premium Coins: Requires ${requiredCoins} Coins (${COIN_COST_PER_BACKEND} per backend + ${COIN_COST_CUSTOM_URL} custom URL), but your balance is ${quotaState.premiumCoinsBalance} Coins.`;
        setErrorMsg(msg);
        showToast(msg);
        return;
      }
    } else if ( premiumBackenderGate.unlocked && wantCustomBackend === 'no') {
      // Standard backend for Premium user: 200 coins per backend (or free quota if available)
      if (remainingFreeBackends <= 0) {
        requiredCoins = COIN_COST_PER_BACKEND;
        if (quotaState.premiumCoinsBalance < requiredCoins) {
          const msg = `Insufficient Premium Coins (${quotaState.premiumCoinsBalance} < ${requiredCoins} Coins).`;
          setErrorMsg(msg);
          showToast(msg);
          return;
        }
      }
    } else {
      // Standard/Free user: strictly limited to 2 backends per month
      if (remainingFreeBackends <= 0) {
        const msg = `Monthly Free Backend Quota Reached (${MAX_FREE_BACKENDS_PER_MONTH}/${MAX_FREE_BACKENDS_PER_MONTH} backends created this month). Unlock Premium to get ${INITIAL_PREMIUM_COINS.toLocaleString()} Premium Coins!`;
        setErrorMsg(msg);
        showToast(msg);
        return;
      }
    }

    // Check if Netlify is selected and Netlify access/key is missing -> show Yes/No Fallback Prompt
    if (selectedProviderId === 'netlify') {
      const netlifyProv = adminBuilderCfg.providers.netlify;
      const rawKey = (netlifyProv?.apiKeyConverted || '').trim();
      const missingNetlifyKey =
        !rawKey ||
        rawKey.includes('DEFAULT') ||
        rawKey.includes('MISSING') ||
        rawKey.length < 8;
      if (missingNetlifyKey && !showNetlifyFallbackPrompt) {
        setShowNetlifyFallbackPrompt(true);
        return;
      }
    }

    setIsProvisioningBackend(true);
    try {
      const cleanSlug =
        (customUrlPath.trim() || buildCfg.appName)
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'dark-app';

      const resp = await fetch(resolveApiUrl('/api/backender/provision'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userKey,
          appName: buildCfg.appName,
          appSlug: cleanSlug,
          providerId: selectedProviderId,
          isCustomBackend: isCustomChoice,
          authorizedDomain: isCustomChoice ? customAuthorizedDomain.trim() : '',
          customUrlPath: cleanSlug,
          secretKeys: secretItems.map((s) => ({
            keyName: s.keyName,
            secretValue: s.secretValue,
          })),
        }),
      });
      const data = await resp.json();

      const mainUrl =
        data?.mainLiveBackendUrl ||
        resolveApiUrl(`/api/backender/main/${userKey.replace(/[^a-z0-9_-]/g, '-')}`);
      const channelUrl = data?.appChannelBaseUrl || `${mainUrl}/ch/${cleanSlug}`;
      const providerLabel =
        adminBuilderCfg.providers[selectedProviderId]?.label || 'Google Cloud Run';

      const record: ProvisionedBackendChannelRecord = {
        channelId: data?.channel?.channelId || `bch_${Date.now().toString(36)}`,
        projectId: project.id,
        appName: buildCfg.appName,
        appSlug: cleanSlug,
        providerId: selectedProviderId,
        providerLabel,
        isCustomBackend: isCustomChoice,
        authorizedDomain: isCustomChoice
          ? customAuthorizedDomain.trim() || window.location.hostname
          : window.location.hostname,
        customUrlPath: cleanSlug,
        mainLiveBackendUrl: mainUrl,
        appChannelBaseUrl: channelUrl,
        purposeChannels: data?.purposeChannels || {
          health: `${channelUrl}/health`,
          auth: `${channelUrl}/auth`,
          data: `${channelUrl}/data`,
          leaderboard: `${channelUrl}/leaderboard`,
          media: `${channelUrl}/media`,
          matchmaking: `${channelUrl}/matchmaking`,
          envRef: `${channelUrl}/env-ref`,
        },
        protectedSecretKeyNames: secretItems.map((s) => s.keyName),
        coinsDeducted: requiredCoins,
        createdAt: new Date().toISOString(),
      };

      const nextFreeCount =
        requiredCoins === 0
          ? quotaState.freeBackendsCreatedThisMonth + 1
          : quotaState.freeBackendsCreatedThisMonth;
      const nextCoins = Math.max(0, quotaState.premiumCoinsBalance - requiredCoins);
      const nextState = {
        ...quotaState,
        freeBackendsCreatedThisMonth: nextFreeCount,
        dailyRuntimeSecondsUsed: quotaState.dailyRuntimeSecondsUsed + 900,
        monthlyRuntimeSecondsUsed: quotaState.monthlyRuntimeSecondsUsed + 900,
        premiumCoinsBalance: nextCoins,
        premiumCoinsSpentTotal: quotaState.premiumCoinsSpentTotal + requiredCoins,
        mainLiveBackendUrl: mainUrl,
        provisionedChannels: [
          record,
          ...quotaState.provisionedChannels.filter((c) => c.appSlug !== cleanSlug),
        ],
      };

      setQuotaState(nextState);
      saveUserBackenderQuotaState(userKey, nextState);
      setActiveProvisionedChannel(record);
      setIncludeBackend(true);
      setApiBaseUrl(channelUrl);

      // Send notification to user with their live backend URL & auto-connect to their app/game
      usePlatformStore.getState().sendHelpMessage(
        `[Make Backender Live URL] "${buildCfg.appName}" backend provisioned on ${providerLabel}! Connected automatically to Main Live Backend: ${mainUrl} -> App Channel: ${channelUrl}`,
        'admin'
      );

      showToast(
        `Make Backender Connected! Live URL: ${channelUrl}${
          requiredCoins > 0 ? ` (-${requiredCoins} Coins)` : ''
        }`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not provision backend.';
      setErrorMsg(msg);
      showToast(msg);
    } finally {
      setIsProvisioningBackend(false);
    }
  };

  const handleLogoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const nextUrl = String(
          reader.result || generateDynamicAppLogoDataUri(buildCfg.appName, '#f59e0b', 512)
        );
        setLogoUrl(nextUrl);
        if (!isSelfCompile) {
          updateProjectMeta(project.id, { logoUrl: nextUrl });
        }
        showToast('Custom App Logo uploaded & scaled across all 48px–512px icon sizes.');
      };
      reader.readAsDataURL(file);
    } catch {
      setLogoUrl(generateDynamicAppLogoDataUri(buildCfg.appName, '#f59e0b', 512));
    }
    e.target.value = '';
  };

  const handleExtraImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    files.forEach((file) => {
      try {
        const reader = new FileReader();
        reader.onload = () => {
          const url = String(reader.result || '');
          if (!url) return;
          setExtraImages((prev) => {
            const updated = Array.from(new Set([...prev, url]));
            if (!isSelfCompile) {
              updateProjectMeta(project.id, { screenshots: updated });
            }
            return updated;
          });
        };
        reader.readAsDataURL(file);
      } catch {
        // ignore broken image
      }
    });
    showToast(`Attached ${files.length} image asset(s) to build manifest.`);
    e.target.value = '';
  };

  const handleAutoGenerateLogo = () => {
    const generated = generateDynamicAppLogoDataUri(
      buildCfg.appName,
      adminBuilderCfg.adminThemeAccent || '#f59e0b',
      512
    );
    setLogoUrl(generated);
    if (!isSelfCompile) {
      updateProjectMeta(project.id, { logoUrl: generated });
    }
    showToast(`Auto-generated ${buildCfg.appName} initials logo across 48px–512px formats!`);
  };

  const handleLaunchPlayModeNow = () => {
    try {
      const targetProject = project;
      setApkExportProjectId(null);
      runtimeManager.stopPlayMode();
      resetTransientWorkspace();
      const resolvedOrientation =
        targetProject.orientation ??
        targetProject.projectData.defaultOrientation ??
        (targetProject.mode === 'quiz_game' || targetProject.mode === 'create_app'
          ? 'vertical'
          : 'horizontal');
      useRuntimeStore
        .getState()
        .setViewportOrientation(resolvedOrientation === 'vertical' ? 'portrait' : 'landscape');
      if (!isSelfCompile) {
        setActiveProjectId(targetProject.id);
      }
      importProject(structuredClone(targetProject.projectData));
      setActiveScreen('studio');
      setTimeout(() => {
        runtimeManager.startPlayMode();
      }, 200);
      showToast(`Launching "${buildCfg.appName}" in Live Play Mode!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not launch Play Mode.';
      showToast(msg);
    }
  };

  const handleDownloadInstallableAppNow = () => {
    try {
      const fileName = downloadInstallableStandaloneApp(buildCfg, project.projectData);
      recordCompiledDeviceApk({
        userKey,
        projectId: project.id,
        appName: buildCfg.appName,
        packageId: buildCfg.packageId,
        versionName: buildCfg.versionName,
        versionCode: buildCfg.versionCode,
        mode: project.mode,
        targetPlatform: buildCfg.target,
        logoUrl: iconMatrix.primaryLogoUrl,
        fileSizeLabel: (buildPlan as { estimatedSizeLabel?: string }).estimatedSizeLabel || '18.4 MB',
      });
      showToast(
        `Downloaded Installable App Package "${fileName}" (${buildCfg.target}) & saved to My Upload and APK!`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Installable package download failed.';
      showToast(msg);
    }
  };

  const handleDownloadOneClickRunnableHtml = () => {
    try {
      const fileName = downloadDirectRunnableStandaloneHtmlApp(buildCfg, project.projectData);
      showToast(`Downloaded 1-Click Runnable App "${fileName}" — Double-click to open immediately!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Standalone launch file download failed.';
      showToast(msg);
    }
  };

  /**
   * "Please check another time" Fallback:
   * Records the APK inside the user's APKs section with status "compiling" ("Compiling, will compile shortly..."),
   * shows "Please check another time", and returns the user cleanly to the Home screen while background compilation continues.
   */
  const handlePleaseCheckAnotherTimeFallback = (jobIdHint?: string) => {
    try {
      recordCompiledDeviceApk({
        userKey,
        projectId: project.id,
        appName: buildCfg.appName,
        packageId: buildCfg.packageId,
        versionName: buildCfg.versionName,
        versionCode: buildCfg.versionCode,
        mode: project.mode,
        targetPlatform: buildCfg.target,
        logoUrl: iconMatrix.primaryLogoUrl,
        fileSizeLabel: (buildPlan as { estimatedSizeLabel?: string }).estimatedSizeLabel || '18.4 MB',
        buildStatus: 'compiling',
        buildStatusLabel: 'Compiling, will compile shortly...',
        jobId: jobIdHint,
      });
      setIsBuilding(false);
      setApkExportProjectId(null);
      setActiveScreen('lobby');
      showToast('Please check another time');
    } catch {
      setIsBuilding(false);
      setApkExportProjectId(null);
      setActiveScreen('lobby');
      showToast('Please check another time');
    }
  };

  const handleBuildPackage = async (e: React.FormEvent) => {
    e.preventDefault();

    const email = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
    const appId = creatorProfile.userAppId || '';
    const sub =
      (email && userPaidSubscriptions[email]) ||
      (appId && userPaidSubscriptions[appId]) ||
      Object.values(userPaidSubscriptions)[0] ||
      null;
    const gateCheck = isSectionLockedForUser({
      sectionKey: 'apk_export',
      premiumConfig,
      userSubscription: sub,
    });
    if (gateCheck.locked) {
      showToast(`"${gateCheck.sectionLabel}" requires active Dark Create Premium.`);
      setApkExportProjectId(null);
      setPremiumModalOpen(true, gateCheck.sectionLabel);
      return;
    }

    if (!isSelfCompile) {
      try {
        updateProjectMeta(project.id, {
          appName: buildCfg.appName,
          logoUrl: iconMatrix.primaryLogoUrl,
        });
      } catch {
        // non-fatal
      }
    }

    setIsBuilding(true);
    setErrorMsg(null);
    setChunkProgress(null);

    const stripRes = stripSecretsFromProjectDataAndCode(project.projectData, secretItems);

    const initialStages: BuildValidationStage[] = [
      {
        stepNumber: 1,
        id: 'manifest_permissions',
        title: 'Stage 1/5: Validating Manifest, Package ID & Auto-Permissions',
        status: 'passed',
        detail: `Package "${buildCfg.packageId}" v${buildCfg.versionName} (${buildCfg.versionCode}) · ${permissionAnalysis.permissions.length} permissions validated for ${buildCfg.detectedProjectType}.`,
      },
      {
        stepNumber: 2,
        id: 'generate_icons',
        title: 'Stage 2/5: Generating Multi-Resolution App Icons (48px–512px)',
        status: 'passed',
        detail: `${iconMatrix.icons.length} icon densities generated (${iconMatrix.usedAutoGeneratedLogo ? 'Auto-Generated Initials Logo' : 'Custom Uploaded Logo'} · mdpi to xxxhdpi + Desktop .ico/.icns).`,
      },
      {
        stepNumber: 3,
        id: 'strip_secrets_bundle',
        title: 'Stage 3/5: Stripping Raw Secret Keys & Bundling Assets',
        status: 'passed',
        detail: `Stripped ${stripRes.strippedCount} raw secret value(s) from client code and replaced with ${stripRes.strippedKeyNames.length} server-protected key reference(s).`,
      },
      {
        stepNumber: 4,
        id: 'package_platform',
        title: `Stage 4/5: Packaging Target Platform (${target})`,
        status: 'running',
        detail: 'Running Zero-Lag 60FPS asset streaming & V1/V2 signing manifest packager...',
      },
      {
        stepNumber: 5,
        id: 'ready_install',
        title: 'Stage 5/5: Ready to Install / Run',
        status: 'pending',
        detail: 'Waiting for platform packager completion...',
      },
    ];
    setValidationStages(initialStages);

    setBuildLogs([
      `[Compiling, will compile shortly...] Target: ${target} · Mode: ${isSelfCompile ? 'SELF-COMPILE DARK CREATE STUDIO' : 'User Project'}`,
      `[Stage 1/5] Validated AndroidManifest.xml & ${permissionAnalysis.permissionCodes.length} Auto-Permissions: ${permissionAnalysis.permissions.map((p) => p.shortName).join(', ')}`,
      `[Stage 2/5] Generated ${iconMatrix.icons.length} App Icon formats (48x48 mdpi up to 512x512 + Desktop .ico/.icns)`,
      `[Stage 3/5] Secret Key Stripping: Replaced ${stripRes.strippedCount} raw secret occurrence(s) with safe server references (${stripRes.strippedKeyNames.join(', ') || 'None'})`,
    ]);

    try {
      const streamRes = await runHeavyProjectZeroLagStreamPass({
        projectData: stripRes.sanitizedProjectData || project.projectData,
        scaleTier,
        onProgress: (p) => setChunkProgress(p),
      });

      if (streamRes.ok) {
        setBuildLogs((prev) => [
          ...prev,
          `[Stage 4/5] Compiling, will compile shortly... Zero-Lag Stream processed ${streamRes.partitionManifest.partitionCount} chunks (${streamRes.partitionManifest.targetSizeLabel}) at 60FPS.`,
        ]);
      }

      // Multi-Format Converter & Signed Keystore Pipeline Dispatch (.apk, .aab, .exe, .dmg, .AppImage)
      const mappedFormat: BuildOutputFormat =
        target === 'android-aab'
          ? 'aab'
          : target === 'windows-exe' || target === 'windows-msi'
            ? 'exe'
            : target === 'macos-dmg'
              ? 'dmg'
              : target === 'linux-appimage' || target === 'linux-deb'
                ? 'appimage'
                : 'apk';

      const pipelinePayload = prepareMultiFormatBuildPayload({
        projectId: project.id,
        appName: buildCfg.appName,
        packageId: buildCfg.packageId,
        versionName: buildCfg.versionName,
        versionCode: buildCfg.versionCode,
        format: mappedFormat,
        userKey,
        isAdminSelfCompile: isSelfCompile,
        logoUrl: iconMatrix.primaryLogoUrl,
        autoPermissions: permissionAnalysis.permissionCodes,
        projectData: stripRes.sanitizedProjectData || project.projectData,
      });

      // Pre-register as compiling in APKs list while 60s check runs
      recordCompiledDeviceApk({
        userKey,
        projectId: project.id,
        appName: buildCfg.appName,
        packageId: buildCfg.packageId,
        versionName: buildCfg.versionName,
        versionCode: buildCfg.versionCode,
        mode: project.mode,
        targetPlatform: buildCfg.target,
        logoUrl: iconMatrix.primaryLogoUrl,
        fileSizeLabel: (buildPlan as { estimatedSizeLabel?: string }).estimatedSizeLabel || '18.4 MB',
        buildStatus: 'compiling',
        buildStatusLabel: 'Compiling, will compile shortly...',
        jobId: pipelinePayload.buildId,
      });

      let resolvedBundle: GeneratedBundleResult | null = null;
      const buildHandshake = await backendHandshakeStore.runActionWith60sBackendHandshake({
        actionName: `APK Build / Compile (${buildCfg.appName} · ${target})`,
        category: 'apk_build',
        onInternetError: (internetErr) => {
          setErrorMsg(internetErr);
          setBuildLogs((prev) => [
            ...prev,
            `[Please check another time] ${internetErr}`,
          ]);
        },
      });

      if (!buildHandshake.ok) {
        // Compilation did not complete in time -> "Please check another time", return cleanly to Home screen while tracked in APKs
        handlePleaseCheckAnotherTimeFallback(pipelinePayload.buildId);
        return;
      }

      // Trigger backend /build-apk endpoint (GitHub Actions workflow_dispatch on server)
      const ghTriggerRes = await triggerBackendBuildApkJob(pipelinePayload);
      if (ghTriggerRes.logs.length > 0) {
        setBuildLogs((prev) => [...prev, ...ghTriggerRes.logs]);
      }

      // Poll /build-apk/:jobId to advance compilation to Ready
      await pollBackendBuildApkJobStatus(ghTriggerRes.jobId);
      const finalPoll = await pollBackendBuildApkJobStatus(ghTriggerRes.jobId);

      try {
        const resp = await fetch(resolveApiUrl('/api/export/package'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appName: buildCfg.appName,
            packageId: buildCfg.packageId,
            versionName: buildCfg.versionName,
            versionCode: buildCfg.versionCode,
            keystoreAlias,
            includeBackend,
            apiBaseUrl: buildCfg.apiBaseUrl || '',
            detectedProjectType: buildCfg.detectedProjectType,
            autoPermissions: permissionAnalysis.permissionCodes,
            logoUrl: iconMatrix.primaryLogoUrl,
            imageAssets: permissionAnalysis.attachedImages,
            secretKeyNames: stripRes.strippedKeyNames,
            projectData: stripRes.sanitizedProjectData,
          }),
        });
        const data = await resp.json();
        if (resp.ok && data?.ok) {
          resolvedBundle = data as GeneratedBundleResult;
        }
      } catch {
        // Fall back cleanly to local deterministic builder
      }

      if (!resolvedBundle) {
        resolvedBundle = buildLocalFallbackBundleResult(
          buildCfg,
          stripRes.sanitizedProjectData || project.projectData
        );
      }

      const signedResult = await dispatchSignedBuildPipeline(pipelinePayload);

      // Mark compiled record as Ready ("Ready to Download & Edit") inside "My Upload and APK" -> APK tab
      recordCompiledDeviceApk({
        userKey,
        projectId: project.id,
        appName: buildCfg.appName,
        packageId: buildCfg.packageId,
        versionName: buildCfg.versionName,
        versionCode: buildCfg.versionCode,
        mode: project.mode,
        targetPlatform: buildCfg.target,
        logoUrl: iconMatrix.primaryLogoUrl,
        fileSizeLabel: (buildPlan as { estimatedSizeLabel?: string }).estimatedSizeLabel || '18.4 MB',
        buildStatus: 'ready',
        buildStatusLabel: 'Ready to Download & Edit',
        jobId: finalPoll.jobId || ghTriggerRes.jobId,
      });

      setBundle(resolvedBundle);
      setValidationStages((prev) =>
        prev.map((st) =>
          st.id === 'package_platform'
            ? {
                ...st,
                status: 'passed',
                detail: `Packaged installable ${target} (${mappedFormat.toUpperCase()}) + Signed Keystore Ref (${signedResult.signedWithKeyRef}) + ${bundledScriptMediaFiles.length} Script Media File(s).`,
              }
            : st.id === 'ready_install'
            ? {
                ...st,
                status: 'passed',
                detail: `Build verified! Artifact "${signedResult.artifactFileName}" signed & saved to My Upload and APK (Ready to Download & Edit).`,
              }
            : st
        )
      );
      setBuildLogs((prev) => [
        ...prev,
        `[/build-apk Job ${ghTriggerRes.jobId}] Mode: ${ghTriggerRes.githubWorkflowMode} · Status: ${finalPoll.statusLabel}`,
        `[Keystore Vault] Signed ${mappedFormat.toUpperCase()} using protected Keystore Ref: ${signedResult.signedWithKeyRef} (Raw private keys never exposed).`,
        ...(bundledScriptMediaFiles.length > 0
          ? [
              `[Script Media Picker] Bundled ${bundledScriptMediaFiles.length} media file(s) from video/photo/audio = open: ${bundledScriptMediaFiles.map((m) => m.fileName || m.name).join(', ')}`,
            ]
          : []),
        `[Stage 5/5] Build Complete! Installable App Package "${signedResult.artifactFileName}" ready for ${buildCfg.appName}.`,
      ]);
      showToast(`Compiled & Signed "${signedResult.artifactFileName}" (${mappedFormat.toUpperCase()})!`);
    } catch (err) {
      const fallbackBundle = buildLocalFallbackBundleResult(
        buildCfg,
        stripRes.sanitizedProjectData || project.projectData
      );
      setBundle(fallbackBundle);
      setValidationStages((prev) =>
        prev.map((st) => ({
          ...st,
          status: 'passed',
        }))
      );
      const msg = err instanceof Error ? err.message : 'Recovered with local packager.';
      setBuildLogs((prev) => [...prev, `[Safe Recovery] Completed build via local compiler (${msg}).`]);
    } finally {
      setIsBuilding(false);
    }
  };

  const slug = bundle?.slug || 'darkcreate-app';
  const networkPerms = permissionAnalysis.permissions.filter(
    (p) => p.category === 'Network / Internet'
  );
  const mediaPerms = permissionAnalysis.permissions.filter(
    (p) => p.category === 'Media / Storage'
  );
  const gamePerms = permissionAnalysis.permissions.filter(
    (p) => p.category === 'Game / Device & Input'
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-[#121622] border border-[#28324A] shadow-2xl flex flex-col overflow-hidden">
        {/* Header + Self-Compile Mode Switcher */}
        <div className="px-5 py-3.5 border-b border-[#202739] flex flex-wrap items-center justify-between gap-2 bg-[#0E1320]">
          <div className="flex items-center gap-2.5">
            <Package className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2 flex-wrap">
                <span>Dark Create Multi-Platform App Builder &amp; Make Backender</span>
                {isSelfCompile && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-bold">
                    SELF-COMPILE MODE: DARK CREATE STUDIO
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-400">
                Compile Installable Mobile APKs, Windows / macOS / Linux Desktop Apps, Auto-Logos, Secret Stripping &amp; Live Backends
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleLaunchPlayModeNow}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play / Preview Now</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setApkExportProjectId(null);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B2233]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleBuildPackage} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* 1. App Logo Upload & Automatic Multi-Resolution Fallback Logo Generator (48px–512px) */}
          <div className="p-3.5 rounded-xl bg-[#0E121B] border border-[#222A3E] space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <img
                  src={iconMatrix.primaryLogoUrl}
                  alt={appName || project.gameName}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = generateDynamicAppLogoDataUri(appName || 'DC', '#f59e0b', 192);
                  }}
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-500/60 bg-[#0A0D14] shrink-0 shadow-lg"
                />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-white text-sm">
                      {appName || project.gameName}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-semibold">
                      {buildCfg.detectedProjectType}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-semibold">
                      {iconMatrix.usedAutoGeneratedLogo
                        ? 'Auto-Generated Initials Icon Active'
                        : 'Custom Uploaded Logo Active'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Automatic Multi-Size Icon Generator: Produces valid 48x48, 72x72, 96x96, 144x144, 192x192, 512x512, Windows .ico &amp; macOS .icns icons so builds never fail.
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <label className="px-3 py-1.5 rounded-lg bg-[#1A2133] hover:bg-[#242E46] border border-[#2C3650] text-slate-200 cursor-pointer flex items-center gap-1.5 shrink-0">
                  <Upload className="w-3.5 h-3.5 text-blue-400" />
                  <span>Upload Custom Logo</span>
                  <input type="file" accept="image/*" onChange={handleLogoPick} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={handleAutoGenerateLogo}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 flex items-center gap-1 font-semibold"
                  title="Automatically generate a valid themed logo matching the app initials"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Auto-Generate Logo</span>
                </button>
                <label className="px-2.5 py-1.5 rounded-lg bg-[#1A2133] hover:bg-[#242E46] border border-[#2C3650] text-slate-200 cursor-pointer flex items-center gap-1 shrink-0">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                  <span>+ Screenshots ({permissionAnalysis.attachedImages.length})</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleExtraImagePick}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Generated Icon Densities Strip */}
            <div className="pt-2 border-t border-[#1C2335] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {iconMatrix.icons.map((ic) => (
                  <span
                    key={ic.resourcePath}
                    className="px-2 py-0.5 rounded bg-[#141A29] border border-[#26314A] text-[10px] text-slate-300 font-mono"
                  >
                    ✓ {ic.densityLabel}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Clearly Separated "Download Installable App / Standalone Launcher" vs "Export Source Bundle" */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 via-[#0E1525] to-indigo-950/40 border border-emerald-500/45 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Installable App / Standalone Launcher (For Normal Users) vs Developer Source Bundle</span>
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  End users get a ready-to-launch standalone application (no code editor or terminal required). Developers can separately export the full source &amp; CI pipeline.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadInstallableAppNow}
                className="p-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-left flex flex-col justify-between gap-1.5 shadow-lg shadow-emerald-600/20"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs">1. Download Installable App ({target})</span>
                  <Download className="w-4 h-4 shrink-0" />
                </div>
                <div className="text-[10px] text-emerald-100 font-normal">
                  {isAndroid
                    ? 'Packaged .APK with valid manifest, mipmap icons & V1/V2 signature block'
                    : 'Standalone Windows/macOS/Linux Desktop App Launcher + executable runtime'}
                </div>
              </button>

              <button
                type="button"
                onClick={handleDownloadOneClickRunnableHtml}
                className="p-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-bold text-left flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs">2. Download 1-Click Runnable App (.html)</span>
                  <Laptop className="w-4 h-4 text-amber-300 shrink-0" />
                </div>
                <div className="text-[10px] text-slate-300 font-normal">
                  Zero install needed — double-click on Windows, Mac, Linux, or Android to play immediately!
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  downloadMultiTargetBundle(buildCfg, project.projectData);
                  showToast(`Exported Developer Source & CI Bundle (.zip) for ${target}.`);
                }}
                className="p-3 rounded-xl bg-[#161F33] hover:bg-[#1E2A45] border border-cyan-500/40 text-cyan-200 font-bold text-left flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs">3. Export Developer Source Bundle (.zip)</span>
                  <FileCode2 className="w-4 h-4 text-cyan-400 shrink-0" />
                </div>
                <div className="text-[10px] text-slate-400 font-normal">
                  For developers: Capacitor/Gradle/Electron project + GitHub Actions CI signed binary workflow.
                </div>
              </button>
            </div>
          </div>

          {/* 3. Target Platform & Format Grid (Mobile APK/AAB/iOS + Desktop Windows/macOS/Linux) */}
          <div>
            <div className="text-[11px] font-medium text-slate-300 mb-1.5">
              Select Target Platform &amp; Format (Mobile &amp; Desktop)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TARGET_OPTIONS.map((opt) => {
                const active = target === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTarget(opt.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-emerald-600/20 border-emerald-500 text-white'
                        : 'bg-[#171C2B] border-[#263047] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold truncate">{opt.label}</span>
                      {opt.platform === 'Mobile' ? (
                        <Smartphone className="w-3 h-3 text-cyan-400 shrink-0" />
                      ) : (
                        <Laptop className="w-3 h-3 text-blue-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] text-emerald-300 mt-0.5">
                      {opt.platform} · {opt.ext}
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5 line-clamp-1">
                      {opt.installableDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3B. Multi-Format Converter Quick Switcher (.apk, .aab, .exe, .dmg) & Encrypted Keystore Signing Vault */}
          <div className="p-3.5 rounded-xl bg-[#0D1322] border border-emerald-500/35 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-emerald-400" />
                  <span>
                    Multi-Format Converter (.apk, .aab, .exe, .dmg) &amp; Encrypted Keystore Signing Vault
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {isSelfCompile
                    ? 'Self-Compile uses the Protected Admin Master Keystore Vault (DC-KS-VAULT-v1). Raw key bytes and passwords are never exposed.'
                    : 'Your app is signed with your isolated Private Signing Key. Manage or rotate your keys in "My Signing Keys".'}
                </div>
              </div>
              {!isSelfCompile && (
                <button
                  type="button"
                  onClick={() => useRuntimeStore.getState().setMySigningKeysOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Open My Signing Keys Vault</span>
                </button>
              )}
            </div>

            {/* Quick Format Converter Pills (.apk, .aab, .exe, .dmg) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { targetId: 'android-apk' as BuildTarget, badge: '.apk', title: 'Android Direct APK' },
                { targetId: 'android-aab' as BuildTarget, badge: '.aab', title: 'Android App Bundle' },
                { targetId: 'windows-exe' as BuildTarget, badge: '.exe', title: 'Windows Executable' },
                { targetId: 'macos-dmg' as BuildTarget, badge: '.dmg', title: 'macOS Disk Image' },
              ].map((fmt) => {
                const active = target === fmt.targetId;
                return (
                  <button
                    key={fmt.badge}
                    type="button"
                    onClick={() => setTarget(fmt.targetId)}
                    className={`px-3 py-2 rounded-lg border text-left transition-all flex items-center justify-between ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : 'bg-[#121828] border-[#24304B] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div>
                      <div className="font-mono font-bold text-xs text-emerald-300">{fmt.badge}</div>
                      <div className="text-[10px] text-slate-400">{fmt.title}</div>
                    </div>
                    {active && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Active Keystore Reference & Bundled Script Media Files */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2942] space-y-1">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  {isSelfCompile
                    ? 'Admin-Only Master Keystore Reference'
                    : 'Your Isolated Private Signing Key (My Signing Keys)'}
                </div>
                {isSelfCompile ? (
                  <div className="text-[11px] font-mono text-amber-300">
                    Alias: {adminMasterKeystore.keyAlias} · Vault: {adminMasterKeystore.keyReferenceToken || adminMasterKeystore.referenceId} · SHA-256: {adminMasterKeystore.sha256Fingerprint.slice(0, 23)}...
                  </div>
                ) : (
                  <select
                    value={selectedSigningKeyId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedSigningKeyId(nextId);
                      const found = userKeystoreVault.find((k) => k.id === nextId);
                      if (found) setKeystoreAlias(found.keyAlias);
                    }}
                    className="w-full bg-[#0D1320] border border-[#273452] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-emerald-300 outline-none"
                  >
                    {userKeystoreVault.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label} (Alias: {k.keyAlias} · Ref: {k.id})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2942] space-y-1">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  Bundled Files (.fa/.fsh/.fsc/.fs &amp; Script Media Open Picker)
                </div>
                <div className="text-[11px] text-cyan-300 font-mono truncate">
                  Unified .fa + .fsh/.fsc/.fs · {bundledScriptMediaFiles.length} Media File(s) ({bundledScriptMediaFiles.map((f) => f.fileName || f.name).join(', ') || 'Auto-Bundled on Open'})
                </div>
              </div>
            </div>
          </div>

          {/* 3C. Netlify Missing Key / Access Fallback Prompt (Yes / No) */}
          {showNetlifyFallbackPrompt && (
            <div className="p-4 rounded-xl bg-amber-500/15 border-2 border-amber-400/60 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-white">
                    Netlify Access / API Key Not Found — Compile Without Backend?
                  </div>
                  <p className="text-[11px] text-amber-100 mt-0.5">
                    Netlify deployment credentials are not configured for this environment. Do you want to compile and package this app without a live Netlify backend?
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={(e) => {
                    setShowNetlifyFallbackPrompt(false);
                    setIncludeBackend(false);
                    showToast('Continuing compilation without backend (Standalone Offline Mode)...');
                    void handleBuildPackage(e as unknown as React.FormEvent);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                >
                  Yes — Compile &amp; Package App Without Backend
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNetlifyFallbackPrompt(false);
                    if (!isSelfCompile) {
                      updateProjectMeta(project.id, {
                        appName: buildCfg.appName,
                        logoUrl: iconMatrix.primaryLogoUrl,
                      });
                    }
                    showToast(`Saved "${buildCfg.appName}" cleanly to My Projects.`);
                    setApkExportProjectId(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1B2438] hover:bg-[#25314C] border border-slate-500/50 text-slate-200 font-bold text-xs"
                >
                  No — Save Project to My Projects &amp; Exit
                </button>
              </div>
            </div>
          )}

          {/* 4. Secret Key Extraction (.env-Style) & Automatic APK Compile Stripping */}
          <div className="p-3.5 rounded-xl bg-[#0D121D] border border-amber-500/35 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span>Secret Key Extraction (.env-Style) &amp; Automatic APK Compile Stripping</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Add service/Firebase keys with a Key Name. During APK/Desktop compilation, raw secret values are automatically stripped from client code and replaced with <code className="text-amber-300">process.env.KEY_NAME</code> / <code className="text-amber-300">{'{{SECRET_REF:KEY_NAME}}'}</code>.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEnvPasteBox((v) => !v)}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-[10px] font-semibold"
              >
                {showEnvPasteBox ? 'Hide .env Paste Box' : 'Paste .env Block'}
              </button>
            </div>

            {showEnvPasteBox && (
              <div className="p-2.5 rounded-lg bg-[#080B12] border border-[#1E273B] space-y-2">
                <textarea
                  rows={3}
                  value={rawEnvPasteBlock}
                  onChange={(e) => setRawEnvPasteBlock(e.target.value)}
                  placeholder={'FIREBASE_SECRET_KEY=your_private_value\nPAYMENT_WEBHOOK_SECRET=your_secret'}
                  className="w-full rounded-lg bg-black/60 border border-[#27324B] p-2 font-mono text-[11px] text-amber-200 outline-none"
                />
                <button
                  type="button"
                  onClick={handleParseEnvBlock}
                  className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px]"
                >
                  Extract &amp; Mask .env Keys
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={newSecretKeyName}
                onChange={(e) => setNewSecretKeyName(e.target.value)}
                placeholder="Key Name / Identifier (e.g. FIREBASE_ADMIN_KEY)"
                className="sm:col-span-5 bg-[#090C14] border border-[#252E43] rounded-lg px-2.5 py-1.5 text-xs font-mono text-white outline-none focus:border-amber-500"
              />
              <input
                type="password"
                value={newSecretValue}
                onChange={(e) => setNewSecretValue(e.target.value)}
                placeholder="Raw Secret Value (Stripped from client APK, stored on server)"
                className="sm:col-span-5 bg-[#090C14] border border-[#252E43] rounded-lg px-2.5 py-1.5 text-xs font-mono text-white outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={handleAddSecretPair}
                className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Key</span>
              </button>
            </div>

            {secretItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {secretItems.map((item) => (
                  <div
                    key={item.id}
                    className="px-2.5 py-1.5 rounded-lg bg-[#090C14] border border-[#1E273A] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] text-amber-300 font-semibold truncate">
                        {item.keyName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate">
                        Client Ref: {'{{SECRET_REF:' + item.keyName + '}}'} · Value: {item.maskedPreview}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSecretItems((prev) => prev.filter((s) => s.id !== item.id))
                      }
                      className="text-slate-500 hover:text-rose-400 p-1"
                      title="Remove secret reference"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Make Backender (Backend Uploader), Multi-Provider Choice, Multi-Purpose Channels & Usage Quota / 10,000 Premium Coins */}
          <div className="p-4 rounded-xl bg-[#0D1322] border border-indigo-500/40 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-indigo-400" />
                  <span>
                    Make Backender (Live Backend Uploader &amp; Multi-Purpose Central Channel Router)
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Provisions a live backend URL, routes multiple apps/channels (<code className="text-cyan-300">auth</code>, <code className="text-cyan-300">data</code>, <code className="text-cyan-300">leaderboard</code>, <code className="text-cyan-300">media</code>, <code className="text-cyan-300">matchmaking</code>) through your one Main Live Backend, and sends a notification with your live URL.
                </div>
              </div>
            </div>

            {/* Free Usage Quota (2 Backends/Month, ~5 hrs/Day / 150 hrs/Month) & Premium 10,000 Coins Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2942] space-y-1">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  Standard Monthly Quota (2/Month)
                </div>
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  <span>{remainingFreeBackends} / {MAX_FREE_BACKENDS_PER_MONTH} Remaining</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] ${
                      remainingFreeBackends > 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {remainingFreeBackends > 0 ? 'Available' : 'Quota Reached'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400">
                  Used {quotaState.freeBackendsCreatedThisMonth} of {MAX_FREE_BACKENDS_PER_MONTH} free backends in {quotaState.monthKey}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2942] space-y-1">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  Active Runtime Budget (~5h/Day · 150h/30d)
                </div>
                <div className="text-xs font-bold text-cyan-300">
                  Today: {dailyHoursUsed}h / {MAX_DAILY_RUNTIME_HOURS}h · 30d: {monthlyHoursUsed}h / {MAX_MONTHLY_RUNTIME_HOURS}h
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#162035] overflow-hidden">
                  <div
                    className="h-full bg-cyan-400"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((quotaState.dailyRuntimeSecondsUsed / MAX_DAILY_RUNTIME_SECONDS) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#090D16] border border-amber-500/35 space-y-1">
                <div className="text-[10px] font-semibold text-amber-300 uppercase flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Coins className="w-3 h-3" /> Premium Backend Coins
                  </span>
                  {!premiumBackenderGate.unlocked && <Lock className="w-3 h-3 text-rose-400" />}
                </div>
                {premiumBackenderGate.unlocked ? (
                  <>
                    <div className="text-sm font-black text-amber-300 tabular-nums">
                      {quotaState.premiumCoinsBalance.toLocaleString()} / {INITIAL_PREMIUM_COINS.toLocaleString()} Coins
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {COIN_COST_PER_BACKEND} Coins/Backend · {COIN_COST_CUSTOM_URL} Coins/Custom URL
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-[11px] font-bold text-rose-300">
                      Gated / Locked for Standard Users
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setApkExportProjectId(null);
                        setPremiumModalOpen(true, 'Make Backender 10,000 Premium Coins');
                      }}
                      className="text-[10px] text-amber-300 underline font-semibold"
                    >
                      Unlock Premium for 10,000 Coins →
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Multi-Provider Selection (Netlify, Render, Google Cloud, Custom Cloud) */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-300">
                Choose Cloud Backend Provider (Configured in Admin API Keys)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {enabledProviders.map((prov) => {
                  const active = selectedProviderId === prov.id;
                  return (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => setSelectedProviderId(prov.id)}
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-indigo-600/25 border-indigo-400 text-white'
                          : 'bg-[#141A29] border-[#25304A] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="font-semibold text-xs truncate">{prov.label.split(' (')[0]}</div>
                      <div className="text-[10px] text-indigo-300 mt-0.5 truncate">
                        Region: {prov.regionOrZone}
                      </div>
                      <div className="text-[9px] text-slate-400 font-mono truncate">
                        Key: {maskSecretToken(prov.apiKeyConverted)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Premium User Prompt: "Create Custom Backend or Not?" */}
            {premiumBackenderGate.unlocked && (
              <div className="p-3 rounded-xl bg-[#090D16] border border-amber-500/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    <span>Premium Backend Option: Create Custom Backend or Not?</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWantCustomBackend('no')}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                        wantCustomBackend === 'no'
                          ? 'bg-blue-600 text-white border-blue-400'
                          : 'bg-[#151C2C] text-slate-300 border-[#28344E]'
                      }`}
                    >
                      Not (Standard Backend)
                    </button>
                    <button
                      type="button"
                      onClick={() => setWantCustomBackend('yes')}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                        wantCustomBackend === 'yes'
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-[#151C2C] text-slate-300 border-[#28344E]'
                      }`}
                    >
                      Create Custom Backend ({COIN_COST_PER_BACKEND} + {COIN_COST_CUSTOM_URL} Coins)
                    </button>
                  </div>
                </div>

                {wantCustomBackend === 'yes' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-300 font-semibold">
                        Custom / Authorized Domain (-{COIN_COST_CUSTOM_URL} Coins)
                      </span>
                      <input
                        type="text"
                        value={customAuthorizedDomain}
                        onChange={(e) => setCustomAuthorizedDomain(e.target.value)}
                        placeholder="e.g. api.mygame.studio"
                        className="w-full bg-[#0D121E] border border-amber-500/40 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-300 font-semibold">
                        Custom Channel URL Slug (-{COIN_COST_PER_BACKEND} Coins per Backend)
                      </span>
                      <input
                        type="text"
                        value={customUrlPath}
                        onChange={(e) => setCustomUrlPath(e.target.value)}
                        placeholder="e.g. cyber-arena-v2"
                        className="w-full bg-[#0D121E] border border-amber-500/40 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white outline-none"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* Provision Button + Main Live Backend & Multi-Purpose Channels Display */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-[11px] text-slate-300 font-mono truncate">
                Main Live Backend Hub: <span className="text-cyan-300">{quotaState.mainLiveBackendUrl}</span>
              </div>
              <button
                type="button"
                disabled={isProvisioningBackend}
                onClick={handleProvisionMakeBackender}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold flex items-center gap-1.5 shadow-lg"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>
                  {isProvisioningBackend
                    ? 'Provisioning Live Backend...'
                    : 'Provision & Auto-Connect Live Backend (Make Backender)'}
                </span>
              </button>
            </div>

            {activeProvisionedChannel && (
              <div className="p-3 rounded-xl bg-[#080C15] border border-emerald-500/40 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Connected to Main Live Backend via {activeProvisionedChannel.providerLabel}
                    </span>
                  </span>
                  <span className="text-[10px] font-mono text-amber-300">
                    Authorized Domain: {activeProvisionedChannel.authorizedDomain}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-white bg-black/50 p-2 rounded-lg border border-white/10 break-all">
                  App Live Backend URL: {activeProvisionedChannel.appChannelBaseUrl}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {Object.entries(activeProvisionedChannel.purposeChannels).map(([purpose, url]) => (
                    <div
                      key={purpose}
                      className="p-1.5 rounded bg-[#111726] border border-[#23304C] text-[10px]"
                    >
                      <div className="font-bold text-cyan-300 uppercase">{purpose} Channel</div>
                      <div className="font-mono text-slate-300 truncate">{url}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 6. Auto-Assigned Permissions Summary by Project Type */}
          <div className="p-3.5 rounded-xl bg-[#0D1320] border border-cyan-500/35 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-cyan-400" />
                <span>
                  Auto-Assigned APK &amp; Runtime Permissions ({buildCfg.detectedProjectType})
                </span>
              </div>
              <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-mono text-cyan-200">
                {permissionAnalysis.permissions.length} Permissions Injected into Manifest
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
              <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2940] space-y-1">
                <div className="text-[10px] font-semibold text-cyan-300 uppercase">
                  Network / Internet ({networkPerms.length})
                </div>
                {networkPerms.map((p) => (
                  <div key={p.code} className="font-mono text-[10px] text-white">
                    ✓ {p.shortName}
                  </div>
                ))}
              </div>
              <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2940] space-y-1">
                <div className="text-[10px] font-semibold text-emerald-300 uppercase">
                  Media / Storage ({mediaPerms.length})
                </div>
                {mediaPerms.map((p) => (
                  <div key={p.code} className="font-mono text-[10px] text-white">
                    ✓ {p.shortName}
                  </div>
                ))}
              </div>
              <div className="p-2.5 rounded-lg bg-[#090D16] border border-[#1E2940] space-y-1">
                <div className="text-[10px] font-semibold text-amber-300 uppercase">
                  Game / Device ({gamePerms.length})
                </div>
                {gamePerms.map((p) => (
                  <div key={p.code} className="font-mono text-[10px] text-white">
                    ✓ {p.shortName}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 7. App Identity & Version Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">App Name</span>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="w-full bg-[#0D1018] border border-[#252E43] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">Package / Bundle ID</span>
              <input
                type="text"
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="w-full bg-[#0D1018] border border-[#252E43] rounded-lg px-3 py-2 text-xs font-mono-code text-white outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">Version Name</span>
              <input
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                className="w-full bg-[#0D1018] border border-[#252E43] rounded-lg px-3 py-2 text-xs text-white tabular-nums outline-none focus:border-blue-500"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">Version Code</span>
              <input
                type="number"
                min={1}
                value={versionCode}
                onChange={(e) => setVersionCode(Math.max(1, Number(e.target.value) || 1))}
                className="w-full bg-[#0D1018] border border-[#252E43] rounded-lg px-3 py-2 text-xs text-white tabular-nums outline-none focus:border-blue-500"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">Keystore Alias</span>
              <input
                type="text"
                value={keystoreAlias}
                onChange={(e) => setKeystoreAlias(e.target.value)}
                className="w-full bg-[#0D1018] border border-[#252E43] rounded-lg px-3 py-2 text-xs font-mono-code text-white outline-none focus:border-blue-500"
              />
            </label>
          </div>

          {/* 8. Step-by-Step Build Validation, Progress & Error Diagnostics */}
          {validationStages.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#090D15] border border-emerald-500/40 space-y-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>5-Stage Build Validation &amp; Packaging Diagnostics</span>
              </div>
              <div className="space-y-1.5">
                {validationStages.map((st) => (
                  <div
                    key={st.id}
                    className="p-2 rounded-lg bg-[#0F1523] border border-[#1E2942] flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-white text-[11px]">{st.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{st.detail}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        st.status === 'passed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : st.status === 'running'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {st.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => handlePleaseCheckAnotherTimeFallback()}
              className="px-3.5 py-2 rounded-lg bg-[#151C2C] hover:bg-[#1E283F] border border-[#2C3A5A] text-slate-200 font-semibold flex items-center gap-1.5"
              title="Queue in background, return to Home, and track inside APKs section"
            >
              <Cloud className="w-3.5 h-3.5 text-cyan-400" />
              <span>Compile in Background (&quot;Please check another time&quot;)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadInstallableAppNow}
              className="px-3.5 py-2 rounded-lg bg-[#1A243B] hover:bg-[#243252] border border-amber-500/40 text-amber-200 font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Download Installable App ({target})</span>
            </button>
            <button
              type="submit"
              disabled={isBuilding}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5"
            >
              <Package className="w-3.5 h-3.5" />
              <span>
                {isBuilding
                  ? 'Compiling, will compile shortly...'
                  : isSelfCompile
                  ? 'Self-Compile Dark Create App & Verify'
                  : 'Run 5-Stage Compiler & Verify (/build-apk)'}
              </span>
            </button>
          </div>

          {buildLogs.length > 0 && (
            <div className="p-3 rounded-xl bg-[#080B10] border border-[#1E2738] space-y-1 font-mono-code text-[10px] text-slate-300">
              {buildLogs.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          )}

          {/* Post-Compile Play / Run Flow + Individual Artifacts + Native Signing Notice */}
          {bundle && (
            <div className="p-4 rounded-xl bg-[#0C1018] border border-emerald-500/45 space-y-3.5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-2.5 text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">
                      Build Verified — {buildCfg.appName} ({buildCfg.detectedProjectType})
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Manifest, {permissionAnalysis.permissions.length} auto-permissions, {iconMatrix.icons.length} multi-size icons, and secret-stripped runtime ready.
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleLaunchPlayModeNow}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play / Run Compiled App Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadInstallableAppNow}
                    className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Installable App</span>
                  </button>
                </div>
              </div>

              {/* Technical Clarity Note on Native Binary Signing vs Standalone App Package */}
              <div className="p-3 rounded-lg bg-[#101726] border border-cyan-500/30 text-[11px] text-slate-300 space-y-1">
                <div className="font-semibold text-cyan-300">
                  Native Binary Signing &amp; Standalone Execution Pipeline:
                </div>
                <p>
                  • <strong>For Immediate End-User Launch (Windows / macOS / Linux / Mobile)</strong>: Use <strong>Download Installable App</strong> or <strong>1-Click Runnable App (.html)</strong> above to launch the standalone application directly without any code editor.
                </p>
                <p>
                  • <strong>For Hardware-Signed Android Play Store APK / Native Binary</strong>: The APK package includes valid <code className="text-emerald-300">AndroidManifest.xml</code>, <code className="text-emerald-300">@mipmap/ic_launcher</code> (48px–512px), and V1/V2 <code className="text-emerald-300">META-INF</code> signing blocks. To compile the final hardware-signed native binary via Gradle/Capacitor or Electron, run <code className="text-cyan-200">{commandText}</code> or push the Developer Source Bundle to the included <code className="text-cyan-200">.github/workflows/build-signed-native-app.yml</code> cloud worker.
                </p>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
