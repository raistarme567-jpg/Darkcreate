import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Ban,
  Bell,
  BookOpen,
  Clock,
  Code2,
  Coins,
  Crown,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  Flag,
  FolderLock,
  FolderOpen,
  KeyRound,
  Laptop,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Store,
  Trash2,
  Upload,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import { isAdBlockedByAdmin } from '../../services/AdRegistryService';
import { downloadPlayableStoreApk } from '../../services/ApkPackageService';
import {
  evaluateUserPremiumAccess,
  isSectionLockedForUser,
} from '../../services/PremiumService';
import { STARTER_TEMPLATES } from '../../services/StarterTemplates';
import {
  getCommunityTemplates,
  type CommunityTemplateItem,
} from '../../services/AssetService';
import {
  getUserCoinBalance,
  hasUserUnlockedTemplate,
  purchaseTemplateWithCoins,
} from '../../services/PremiumCoinsAndTemplatesService';
import {
  getSampleProfilesWithFollowState,
  toggleFollowSampleProfile,
  type SampleCreatorProfile,
} from '../../services/SampleProfilesService';
import {
  TemplatesAndCoinsModal,
  UploadTemplatePopupModal,
} from '../Modals/TemplatesAndCoinsModal';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { PremiumSectionKey } from '../../types/platform';
import { AutoCroppedAdMedia } from '../Ads/AutoCroppedAdMedia';
import {
  AdsterraHomeNativeBannerSlot,
  AdsterraHomeSocialBar,
  WatchAdsSection,
} from '../Ads/AdsterraAdComponents';
import { DarkCreateLogo } from '../Brand/DarkCreateLogo';
import { StoreMarketplaceSection } from './StoreMarketplaceSection';
import {
  evaluateAdsBlockFolderGate,
  evaluateSourceVerification,
  guardActionWithSourceVerification,
  loadUserAdsBlockConfig,
  subscribeTrustPermissionsDownloads,
} from '../../services/PlatformTrustPermissionsAndDownloadsService';

// Shared lightweight pub-sub for Home Ad rotation so 10s intervals never re-render HomeLobby grids
let sharedAdSlotIndex = 0;
let sharedAdIntervalId: number | null = null;
const adSlotListeners = new Set<(idx: number) => void>();

function notifyAdListeners() {
  adSlotListeners.forEach((cb) => cb(sharedAdSlotIndex));
}

function advanceSharedAdSlot(length: number) {
  if (length <= 1) return;
  sharedAdSlotIndex = (sharedAdSlotIndex + 1) % length;
  notifyAdListeners();
}

function useRotatingAdIndex(length: number): number {
  const [idx, setIdx] = useState(sharedAdSlotIndex);
  useEffect(() => {
    adSlotListeners.add(setIdx);
    if (length > 1 && sharedAdIntervalId === null) {
      sharedAdIntervalId = window.setInterval(() => {
        sharedAdSlotIndex += 1;
        notifyAdListeners();
      }, 10000);
    }
    return () => {
      adSlotListeners.delete(setIdx);
      if (adSlotListeners.size === 0 && sharedAdIntervalId !== null) {
        window.clearInterval(sharedAdIntervalId);
        sharedAdIntervalId = null;
      }
    };
  }, [length]);
  return length > 0 ? idx % length : 0;
}

const LobbyProfileName: React.FC<{ fallbackName: string }> = React.memo(({ fallbackName }) => {
  const displayNamePreview = useRuntimeStore((s) => s.displayNamePreview);
  return <span className="truncate">{displayNamePreview || fallbackName}</span>;
});

interface LobbyHeroAdsSectionProps {
  activeAds: ReturnType<typeof usePlatformStore.getState>['platformAds'];
  onOpenAdsManager: () => void;
}

const LobbyHeroAdsSection: React.FC<LobbyHeroAdsSectionProps> = React.memo(
  ({ activeAds, onOpenAdsManager }) => {
    const adSlotIndex = useRotatingAdIndex(activeAds.length);
    const currentHeroAd = activeAds.length > 0 ? activeAds[adSlotIndex] : null;
    const recordAdEvent = usePlatformStore((s) => s.recordAdEvent);

    useEffect(() => {
      if (!currentHeroAd) return;
      const startMs = Date.now();
      recordAdEvent({
        eventType: 'view',
        adId20: currentHeroAd.adId20,
        adName: currentHeroAd.name,
        creatorEmail: currentHeroAd.creatorEmail,
        userAppId: currentHeroAd.userAppId,
        projectId: currentHeroAd.projectId,
        format: currentHeroAd.format,
        targetType: currentHeroAd.targetType,
        source: 'home_hero',
      });
      recordAdEvent({
        eventType: 'impression',
        adId20: currentHeroAd.adId20,
        adName: currentHeroAd.name,
        creatorEmail: currentHeroAd.creatorEmail,
        userAppId: currentHeroAd.userAppId,
        projectId: currentHeroAd.projectId,
        format: currentHeroAd.format,
        targetType: currentHeroAd.targetType,
        source: 'home_hero',
      });
      return () => {
        const elapsedSec = Math.round((Date.now() - startMs) / 1000);
        if (elapsedSec >= 2) {
          recordAdEvent({
            eventType: 'watch',
            adId20: currentHeroAd.adId20,
            adName: currentHeroAd.name,
            creatorEmail: currentHeroAd.creatorEmail,
            userAppId: currentHeroAd.userAppId,
            projectId: currentHeroAd.projectId,
            format: currentHeroAd.format,
            targetType: currentHeroAd.targetType,
            source: 'home_hero',
            watchDurationSec: Math.min(elapsedSec, 60),
          });
        }
      };
    }, [currentHeroAd, recordAdEvent]);

    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#F5C542]" />
            <h2 className="text-sm font-display font-semibold text-white">
              Sponsored &amp; Featured Ads
            </h2>
            {activeAds.length > 0 && (
              <span className="text-[11px] text-slate-400 tabular-nums">
                ({adSlotIndex + 1}/{activeAds.length} · Auto-refreshing)
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {activeAds.length > 1 && (
              <button
                type="button"
                onClick={() => advanceSharedAdSlot(activeAds.length)}
                className="px-2.5 py-1 rounded-lg bg-[#161C2B] hover:bg-[#1E263A] border border-[#263047] text-[11px] text-slate-200 flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3 text-[#F5C542]" />
                <span>Next Ad</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAdsManager}
              className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-[11px] font-semibold text-[#F5C542] flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Manage Ads</span>
            </button>
          </div>
        </div>

        {currentHeroAd ? (
          <div className="rounded-2xl bg-[#111624] border border-[#D4AF37]/30 overflow-hidden grid grid-cols-1 md:grid-cols-12 perf-card">
            <div className="md:col-span-5 bg-[#090C14] flex items-center justify-center p-2 relative">
              <AutoCroppedAdMedia
                format={currentHeroAd.format}
                photoUrl={currentHeroAd.photoUrl}
                videoUrl={currentHeroAd.videoUrl}
                title={currentHeroAd.name}
              />
            </div>
            <div className="md:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#F5C542]">
                  {currentHeroAd.sourceRole === 'admin'
                    ? 'Admin Featured Ad'
                    : 'Sponsored Creator Ad'}
                </div>
                <h3 className="text-base font-display font-semibold text-white">
                  {currentHeroAd.name}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                  {currentHeroAd.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E263A]">
                <span className="text-[11px] text-slate-400 truncate max-w-[260px]">
                  {currentHeroAd.linkUrl || 'Dark Create Featured Placement'}
                </span>
                {currentHeroAd.linkUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const verification = evaluateSourceVerification({
                        url: currentHeroAd.linkUrl,
                      });
                      guardActionWithSourceVerification({
                        sourceName: currentHeroAd.name,
                        sourceType: 'external_link',
                        targetUrlOrFile: currentHeroAd.linkUrl,
                        verification,
                        onProceed: () => {
                          recordAdEvent({
                            eventType: 'click',
                            adId20: currentHeroAd.adId20,
                            adName: currentHeroAd.name,
                            creatorEmail: currentHeroAd.creatorEmail,
                            userAppId: currentHeroAd.userAppId,
                            projectId: currentHeroAd.projectId,
                            format: currentHeroAd.format,
                            targetType: currentHeroAd.targetType,
                            source: 'home_hero',
                          });
                        },
                      });
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Visit Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#2A334B] bg-[#10141F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-white">
                Home Ads Slot Ready
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Add Photo or Video ads via Menu → Ads (+) to showcase campaigns here and auto-rotate across Dark Create.
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAdsManager}
              className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Ad</span>
            </button>
          </div>
        )}
      </section>
    );
  }
);

export const HomeLobby: React.FC = React.memo(() => {
  const projects = usePlatformStore((s) => s.projects);
  const storeCatalog = usePlatformStore((s) => s.storeCatalog);
  const platformAds = usePlatformStore((s) => s.platformAds);
  const blockedAdRules = usePlatformStore((s) => s.blockedAdRules);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const creatorUsers = usePlatformStore((s) => s.creatorUsers);
  const followedCreatorIds = usePlatformStore((s) => s.followedCreatorIds);
  const darkCreateColors = usePlatformStore((s) => s.darkCreateColors);
  const lockConfig = usePlatformStore((s) => s.lockConfig);
  const notifications = usePlatformStore((s) => s.notifications);
  const authSession = usePlatformStore((s) => s.authSession);
  const setActiveProjectId = usePlatformStore((s) => s.setActiveProjectId);
  const createProjectFromTemplate = usePlatformStore((s) => s.createProjectFromTemplate);
  const toggleFollowCreator = usePlatformStore((s) => s.toggleFollowCreator);
  const signOutSession = usePlatformStore((s) => s.signOutSession);
  const recordAppDownloadEarning = usePlatformStore((s) => s.recordAppDownloadEarning);

  const importProject = useSceneStore((s) => s.importProject);

  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const showToast = useRuntimeStore((s) => s.showToast);
  const setMyProjectsOpen = useRuntimeStore((s) => s.setMyProjectsOpen);
  const setCreateProjectOpen = useRuntimeStore((s) => s.setCreateProjectOpen);
  const setStoreDetailGameId = useRuntimeStore((s) => s.setStoreDetailGameId);
  const setGuidelineOpen = useRuntimeStore((s) => s.setGuidelineOpen);
  const setSettingsOpen = useRuntimeStore((s) => s.setSettingsOpen);
  const setInstallHubOpen = useRuntimeStore((s) => s.setInstallHubOpen);
  const setLegalOpen = useRuntimeStore((s) => s.setLegalOpen);
  const setProfileOpen = useRuntimeStore((s) => s.setProfileOpen);
  const setAiAssistantOpen = useRuntimeStore((s) => s.setAiAssistantOpen);
  const setNotificationsOpen = useRuntimeStore((s) => s.setNotificationsOpen);
  const setLoginSceneOpen = useRuntimeStore((s) => s.setLoginSceneOpen);
  const setAdsManagerOpen = useRuntimeStore((s) => s.setAdsManagerOpen);
  const setReferralOpen = useRuntimeStore((s) => s.setReferralOpen);
  const setReportOpen = useRuntimeStore((s) => s.setReportOpen);
  const setPremiumModalOpen = useRuntimeStore((s) => s.setPremiumModalOpen);
  const setAuthRequiredMessage = useRuntimeStore((s) => s.setAuthRequiredMessage);
  const pendingOtpEmail = useRuntimeStore((s) => s.pendingOtpEmail);
  const setViewportOrientation = useRuntimeStore((s) => s.setViewportOrientation);
  const openSecurityGuardModal = useRuntimeStore((s) => s.openSecurityGuardModal);
  const profileUnlockedForSession = useRuntimeStore((s) => s.profileUnlockedForSession);
  const requestProfileUnlock = useRuntimeStore((s) => s.requestProfileUnlock);
  const premiumConfig = usePlatformStore((s) => s.premiumConfig);
  const userPaidSubscriptions = usePlatformStore((s) => s.userPaidSubscriptions);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [homeMainTab, setHomeMainTab] = useState<'home' | 'watch_ads'>('home');
  const [storeQuery, setStoreQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState<'all' | '3d' | '2d' | 'quiz_game' | 'create_app'>('all');
  const [profileQuery, setProfileQuery] = useState('');
  const [storeVisibleLimit, setStoreVisibleLimit] = useState(24);
  const [profileVisibleLimit, setProfileVisibleLimit] = useState(24);
  const [communityTemplates, setCommunityTemplates] = useState<CommunityTemplateItem[]>(() =>
    getCommunityTemplates()
  );
  const [templatesCoinsModalOpen, setTemplatesCoinsModalOpen] = useState(false);
  const [templatesCoinsInitialTab, setTemplatesCoinsInitialTab] = useState<
    'templates' | 'buy_coins'
  >('templates');
  const [uploadTemplatePopupOpen, setUploadTemplatePopupOpen] = useState(false);
  const currentUserEmailKey = (
    authSession.email ||
    creatorProfile.email ||
    'guest'
  )
    .trim()
    .toLowerCase();
  const [sampleProfiles, setSampleProfiles] = useState<SampleCreatorProfile[]>(() =>
    getSampleProfilesWithFollowState(currentUserEmailKey)
  );
  const [selectedSampleProfile, setSelectedSampleProfile] =
    useState<SampleCreatorProfile | null>(null);
  const [adsBlockCfg, setAdsBlockCfg] = useState(() => loadUserAdsBlockConfig());

  useEffect(() => {
    setSampleProfiles(getSampleProfilesWithFollowState(currentUserEmailKey));
  }, [currentUserEmailKey]);

  useEffect(() => {
    return subscribeTrustPermissionsDownloads(() => {
      setAdsBlockCfg(loadUserAdsBlockConfig());
    });
  }, []);

  useEffect(() => {
    setStoreVisibleLimit(24);
  }, [storeQuery, storeFilter]);

  useEffect(() => {
    setProfileVisibleLimit(24);
  }, [profileQuery]);

  const requireSignIn = (featureLabel: string): boolean => {
    if (authSession.signedIn) return true;
    setDrawerOpen(false);
    setAuthRequiredMessage(`Sign in required to access ${featureLabel}.`);
    showToast('Sign in required');
    setLoginSceneOpen(true);
    return false;
  };

  const currentUserSubscription = useMemo(() => {
    const email = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
    const appId = creatorProfile.userAppId || '';
    if (email && userPaidSubscriptions[email]) return userPaidSubscriptions[email];
    if (appId && userPaidSubscriptions[appId]) return userPaidSubscriptions[appId];
    return Object.values(userPaidSubscriptions)[0] || null;
  }, [authSession.email, creatorProfile.email, creatorProfile.userAppId, userPaidSubscriptions]);

  const adsBlockGate = useMemo(
    () =>
      evaluateAdsBlockFolderGate({
        premiumConfig,
        userSubscription: currentUserSubscription,
      }),
    [premiumConfig, currentUserSubscription]
  );

  // 8-Ad Home Rotation Pool: up to 6 active non-blocked User Ads + up to 2 active non-blocked Admin Ads
  const activeAds = useMemo(() => {
    if (
      adsBlockGate.isUnlocked &&
      (adsBlockCfg.blockAllAds || adsBlockCfg.blockHomeSponsoredAds)
    ) {
      return [];
    }
    const valid = platformAds.filter(
      (a) =>
        a.active &&
        !isAdBlockedByAdmin(a, blockedAdRules) &&
        !(adsBlockGate.isUnlocked && adsBlockCfg.blockedSpecificAdIds.includes(a.id))
    );
    const userPool = valid.filter((a) => a.sourceRole !== 'admin').slice(0, 6);
    const adminPool = valid.filter((a) => a.sourceRole === 'admin').slice(0, 2);
    return [...userPool, ...adminPool].slice(0, 8);
  }, [platformAds, blockedAdRules, adsBlockGate.isUnlocked, adsBlockCfg]);

  const premiumAccessStatus = useMemo(
    () =>
      evaluateUserPremiumAccess({
        premiumConfig,
        userSubscription: currentUserSubscription,
      }),
    [premiumConfig, currentUserSubscription]
  );

  const checkSectionPremiumGate = (sectionKey: PremiumSectionKey): boolean => {
    const check = isSectionLockedForUser({
      sectionKey,
      premiumConfig,
      userSubscription: currentUserSubscription,
    });
    if (check.locked) {
      setDrawerOpen(false);
      showToast(`"${check.sectionLabel}" requires active Dark Create Premium.`);
      setPremiumModalOpen(true, check.sectionLabel);
      return false;
    }
    return true;
  };

  const handleOpenProfileGuarded = () => {
    if (!checkSectionPremiumGate('user_profile')) return;
    if (!requireSignIn('Profile')) return;
    setDrawerOpen(false);
    if (lockConfig.profileLockEnabled && !profileUnlockedForSession) {
      requestProfileUnlock('profile');
      return;
    }
    setProfileOpen(true);
  };

  const handleOpenCreateProjectGuarded = () => {
    if (!checkSectionPremiumGate('create_game')) return;
    if (!requireSignIn('Create Game / App')) return;
    setDrawerOpen(false);
    if (lockConfig.profileLockEnabled && !profileUnlockedForSession) {
      requestProfileUnlock('create_project');
      return;
    }
    setCreateProjectOpen(true);
  };

  const bannedAppsCount = useMemo(() => projects.filter((p) => p.isBanned).length, [projects]);
  const unreadNotificationCount = useMemo(() => {
    const activePendingEmail = (pendingOtpEmail || '').trim().toLowerCase();
    if (!authSession.signedIn) {
      if (!activePendingEmail) return 0;
      return notifications.filter(
        (n) =>
          !n.read &&
          n.targetType === 'welcome_otp' &&
          (n.recipientEmail || '').trim().toLowerCase() === activePendingEmail
      ).length;
    }
    const activeEmail = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
    return notifications.filter((n) => {
      if (n.read) return false;
      const recip = (n.recipientEmail || '').trim().toLowerCase();
      if (n.targetType === 'welcome_otp') {
        return Boolean(activeEmail) && recip === activeEmail;
      }
      if (!recip || recip === 'all') return true;
      return activeEmail ? recip === activeEmail : true;
    }).length;
  }, [notifications, authSession.signedIn, authSession.email, creatorProfile.email, pendingOtpEmail]);

  const filteredStore = useMemo(() => {
    const bannedProjectIds = new Set(projects.filter((p) => p.isBanned).map((p) => p.id));
    const q = storeQuery.trim().toLowerCase();
    return storeCatalog.filter((g) => {
      if (g.sourceProjectId && bannedProjectIds.has(g.sourceProjectId)) return false;
      if (storeFilter !== 'all' && g.mode !== storeFilter) return false;
      if (!q) return true;
      return (
        g.gameName.toLowerCase().includes(q) ||
        g.appName.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.author.toLowerCase().includes(q)
      );
    });
  }, [storeCatalog, projects, storeQuery, storeFilter]);

  const filteredCreators = useMemo(() => {
    const q = profileQuery.trim().toLowerCase();
    return creatorUsers
      .map((u) =>
        u.id === 'creator_primary'
          ? {
              ...u,
              name:
                authSession.signedIn && creatorProfile.name && creatorProfile.name !== 'Sign In Required'
                  ? creatorProfile.name
                  : authSession.accountName || creatorProfile.name,
              bio: creatorProfile.bio || u.bio,
              avatarUrl: creatorProfile.avatarUrl || u.avatarUrl,
              email: creatorProfile.email || authSession.email || u.email,
              accountStatus: creatorProfile.accountStatus ?? u.accountStatus,
              uploadedAppsCount: projects.length,
            }
          : {
              ...u,
              uploadedAppsCount: u.uploadedApps.length,
            }
      )
      .filter((u) => {
        if (u.accountStatus === 'removed') return false;
        if (!u.name || u.name === 'Sign In Required') {
          if (!u.email) return false;
        }
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.bio.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.userAppId || '').toLowerCase().includes(q)
        );
      });
  }, [creatorUsers, creatorProfile, authSession, projects.length, profileQuery]);

  const handleRefreshHome = () => {
    runtimeManager.stopPlayMode();
    resetTransientWorkspace();
    setHomeMainTab('home');
    setStoreQuery('');
    setStoreFilter('all');
    setProfileQuery('');
    setActiveScreen('lobby');
    showToast('Dark Create Home refreshed.');
  };

  const handleOpenTemplate = (templateId: string) => {
    if (!requireSignIn('Playable Starter Templates')) return;
    const created = createProjectFromTemplate(templateId);
    if (!created) return;
    runtimeManager.stopPlayMode();
    resetTransientWorkspace();
    const targetOrient = created.orientation ?? created.projectData.defaultOrientation ?? 'horizontal';
    setViewportOrientation(targetOrient === 'vertical' ? 'portrait' : 'landscape');
    setActiveProjectId(created.id);
    importProject(created.projectData);
    setActiveScreen('studio');
    showToast(`Created "${created.gameName}" from starter template.`);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0D12] text-slate-100 overflow-hidden relative">
      {/* Top Navigation Header: Brand + 3-Line Menu cleanly below Logo/Name; Utility strip limited to Install, Guard, Settings, Notification + Create Game */}
      <header className="shrink-0 bg-[#10141E] border-b border-[#1E2537] px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        <div className="flex flex-col items-start gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRefreshHome}
            title="Refresh & return to Dark Create Home"
            className="flex items-center gap-2.5 text-left group"
          >
            <DarkCreateLogo size={30} accentColor={darkCreateColors.appNameColor} />
            <div>
              <span
                className="font-display font-bold text-base tracking-tight transition-opacity group-hover:opacity-85 whitespace-nowrap"
                style={{ color: darkCreateColors.appNameColor }}
              >
                Dark Create
              </span>
              <span className="hidden sm:inline text-[11px] text-slate-400 ml-2">
                2D + 3D Game Studio
              </span>
            </div>
          </button>

          {/* Compact Three-Line (☰) Menu cleanly positioned below Brand Name/Logo */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open Navigation Menu"
              className="px-2.5 py-1 rounded-md bg-[#161C2B] hover:bg-[#1F283D] border border-[#28324B] text-[11px] font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Menu className="w-3.5 h-3.5 text-[#F5C542]" />
              <span>Menu</span>
            </button>

            <button
              type="button"
              onClick={() => setPremiumModalOpen(true)}
              className="px-2.5 py-1 rounded-md bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/45 text-[11px] font-semibold text-[#F5C542] flex items-center gap-1 whitespace-nowrap"
            >
              <Crown className="w-3.5 h-3.5 text-[#F5C542]" />
              <span>Premium</span>
            </button>

            <button
              type="button"
              onClick={() => setStoreModalOpen(true)}
              className="px-2.5 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-[11px] font-semibold text-cyan-200 flex items-center gap-1 whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5 text-cyan-400" />
              <span>Store</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true, 'downloads')}
              className="px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 flex items-center gap-1 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Downloads</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTemplatesCoinsInitialTab('templates');
                setTemplatesCoinsModalOpen(true);
              }}
              className="px-2.5 py-1 rounded-md bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/40 text-[11px] font-semibold text-purple-200 flex items-center gap-1 whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-purple-300" />
              <span>Templates</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTemplatesCoinsInitialTab('buy_coins');
                setTemplatesCoinsModalOpen(true);
              }}
              className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-[11px] font-semibold text-amber-200 flex items-center gap-1 whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>Buy Coins</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setHomeMainTab((prev) => (prev === 'watch_ads' ? 'home' : 'watch_ads'))
              }
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                homeMainTab === 'watch_ads'
                  ? 'bg-[#D4AF37] border-[#F5C542] text-[#090B10]'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/45 text-[#F5C542]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Watch Ads</span>
            </button>
          </div>
        </div>

        {/* Clean Top Utility Strip: Install, Guard, Settings, Notification + Create Game */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
          <button
            type="button"
            onClick={() => {
              if (!checkSectionPremiumGate('install_hub')) return;
              setInstallHubOpen(true);
            }}
            className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-xs font-semibold text-emerald-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Laptop className="w-3.5 h-3.5 text-emerald-400" />
            <span>Install</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!checkSectionPremiumGate('security_guard')) return;
              openSecurityGuardModal(null, null);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1E263A] border border-emerald-500/35 text-xs font-medium text-emerald-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Guard</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!checkSectionPremiumGate('settings_panel')) return;
              if (!requireSignIn('Settings')) return;
              setSettingsOpen(true);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1E263A] border border-[#263047] text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!checkSectionPremiumGate('notifications_panel')) return;
              setNotificationsOpen(true);
            }}
            title="Notifications"
            className="px-2.5 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1E263A] border border-[#263047] text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 text-[#F5C542]" />
            <span className="hidden md:inline">Notification</span>
            {unreadNotificationCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-rose-500/25 border border-rose-500/45 text-[10px] font-semibold text-rose-200 tabular-nums">
                {unreadNotificationCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenCreateProjectGuarded}
            style={{ backgroundColor: darkCreateColors.systemColor }}
            className="px-3 sm:px-3.5 py-1.5 rounded-lg hover:brightness-110 text-[#090B10] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Game</span>
          </button>
        </div>
      </header>

      {/* Slide-Out Three-Line (☰) Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[65] flex">
          <div className="w-72 max-w-[85vw] h-full bg-[#0F131E] border-r border-[#242D43] shadow-2xl flex flex-col">
            <div className="px-4 py-3.5 border-b border-[#20273B] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <DarkCreateLogo size={26} accentColor={darkCreateColors.appNameColor} />
                <span
                  className="font-display font-bold text-sm"
                  style={{ color: darkCreateColors.appNameColor }}
                >
                  Dark Create
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Profile Card inside Drawer */}
            <div className="p-3.5 border-b border-[#1E2537] bg-[#0B0E16]">
              <button
                type="button"
                onClick={handleOpenProfileGuarded}
                style={{ backgroundColor: darkCreateColors.profileColor }}
                className="w-full p-2.5 rounded-xl border border-[#28324B] flex items-center gap-2.5 text-left hover:brightness-110 transition-all"
              >
                <img
                  src={creatorProfile.avatarUrl}
                  alt={creatorProfile.name}
                  className="w-9 h-9 rounded-lg object-cover bg-[#0A0D14] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div
                    className="text-xs font-semibold truncate flex items-center gap-1"
                    style={{ color: darkCreateColors.nameColor }}
                  >
                    <LobbyProfileName fallbackName={creatorProfile.name} />
                    {(bannedAppsCount > 0 || creatorProfile.accountStatus === 'banned') && (
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {authSession.signedIn
                      ? authSession.email || 'Signed In'
                      : 'Not Signed In · Tap Login below'}
                  </div>
                </div>
              </button>
            </div>

            {/* Required Drawer Navigation Items */}
            <nav className="flex-1 overflow-y-auto gpu-scroll p-2.5 space-y-1 text-xs">
              {/* Dedicated User ☰ -> Premium Purchase Section */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setPremiumModalOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/50 text-[#F5C542] font-semibold flex items-center justify-between gap-2 mb-1.5 shadow-sm"
              >
                <span className="flex items-center gap-2.5">
                  <Crown className="w-4 h-4 text-[#F5C542]" />
                  <span>Premium (Plans / QR / UPI)</span>
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                    premiumAccessStatus.hasActivePremium
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {premiumAccessStatus.isPaidSubscriptionActive
                    ? 'PAID ACTIVE'
                    : premiumAccessStatus.isFreePremiumActive
                      ? '2Y FREE'
                      : 'BUY PLAN'}
                </span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Buy Premium Coins" (5 Customizable Coin Packs) */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setTemplatesCoinsInitialTab('buy_coins');
                  setTemplatesCoinsModalOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 text-amber-200 font-semibold flex items-center justify-between gap-2 mb-1 shadow-sm"
              >
                <span className="flex items-center gap-2.5">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span>Buy Premium Coins (5 Coin Packs)</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-mono text-amber-200 tabular-nums">
                  {getUserCoinBalance(currentUserEmailKey)} COINS
                </span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Templates" (Free & Paid Coin Templates Marketplace) */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setTemplatesCoinsInitialTab('templates');
                  setTemplatesCoinsModalOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/45 text-purple-200 font-semibold flex items-center justify-between gap-2 mb-1 shadow-sm"
              >
                <span className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-purple-300" />
                  <span>Templates (Free &amp; Paid Coin Templates)</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-[10px] font-mono text-purple-200 tabular-nums">
                  {communityTemplates.length + STARTER_TEMPLATES.length} TPLS
                </span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Store" Section */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setStoreModalOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/45 text-cyan-200 font-semibold flex items-center justify-between gap-2 mb-1"
              >
                <span className="flex items-center gap-2.5">
                  <Store className="w-4 h-4 text-cyan-400" />
                  <span>Store (Apps, Games &amp; Ads)</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-[10px] font-mono text-cyan-200 tabular-nums">
                  {storeCatalog.length} APPS
                </span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Watch Ads" Section (All 8 Adsterra Formats & 15s Auto-Refresh) */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setHomeMainTab('watch_ads');
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-[#F5C542] font-semibold flex items-center justify-between gap-2 mb-1"
              >
                <span className="flex items-center gap-2.5">
                  <Eye className="w-4 h-4 text-[#F5C542]" />
                  <span>Watch Ads (All 8 Formats)</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-mono text-amber-200">
                  15s Refresh
                </span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Downloads" Section */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setSettingsOpen(true, 'downloads');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Downloads (Downloaded Apps)</span>
                </span>
                <span className="text-[10px] text-emerald-300 font-semibold">History</span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Permissions Folder" */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setSettingsOpen(true, 'permissions');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <FolderLock className="w-4 h-4 text-cyan-400" />
                  <span>Permissions &amp; Backup Folder</span>
                </span>
                <span className="text-[10px] text-cyan-300">Mic / Files</span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Ads Block Folder" */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setSettingsOpen(true, 'ads_block');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Ban className="w-4 h-4 text-rose-400" />
                  <span>Ads Block Folder</span>
                </span>
                <span className="text-[10px] text-[#F5C542]">
                  {adsBlockGate.isUnlocked ? 'Unlocked' : 'Premium / 2Y'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('my_projects')) return;
                  if (!requireSignIn('My Projects')) return;
                  setDrawerOpen(false);
                  setMyProjectsOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <FolderOpen className="w-4 h-4 text-[#F5C542]" />
                  <span>My Projects</span>
                </span>
                <span className="flex items-center gap-1.5 text-[10px] text-slate-400 tabular-nums">
                  {premiumConfig.sectionLocks?.my_projects &&
                    !premiumAccessStatus.hasActivePremium && (
                      <Lock className="w-3 h-3 text-amber-400" />
                    )}
                  <span>{authSession.signedIn ? projects.length : 0}</span>
                </span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "My Upload and APK" Section (Split into My Upload & APK tabs) */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  useRuntimeStore.getState().setMyUploadAndApkOpen(true, 'my_upload');
                }}
                className="w-full px-3 py-2.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/35 text-emerald-200 font-semibold flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  <span>My Upload and APK</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[10px] font-mono text-emerald-200">
                  Upload / APK
                </span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> Private "My Signing Keys & Keystore" Section */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  useRuntimeStore.getState().setMySigningKeysOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <span>My Signing Keys &amp; Keystore</span>
                </span>
                <span className="text-[10px] text-amber-300 font-mono">Vault</span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Monthly / Yearly Graphs" Section */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  useRuntimeStore.getState().setMyUploadAndApkOpen(true, 'graphs');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <BarChart3 className="w-4 h-4 text-cyan-400" />
                  <span>Monthly &amp; Yearly Graphs</span>
                </span>
                <span className="text-[10px] text-cyan-300">Plays / Likes</span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Annual Recap" Section */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  useRuntimeStore.getState().setMyUploadAndApkOpen(true, 'recap');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span>1-Year Recap &amp; Milestones</span>
                </span>
                <span className="text-[10px] text-purple-300">Recap</span>
              </button>

              {/* Dedicated Three-Line (☰) Menu -> "Timer" Folder inside Settings */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setSettingsOpen(true, 'timer');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>Timer Folder (App Schedule)</span>
                </span>
                <span className="text-[10px] text-amber-300">Active / Cycle</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('install_hub')) return;
                  setDrawerOpen(false);
                  setInstallHubOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Laptop className="w-4 h-4 text-emerald-400" />
                  <span>Install</span>
                </span>
                {premiumConfig.sectionLocks?.install_hub &&
                  !premiumAccessStatus.hasActivePremium && (
                    <Lock className="w-3 h-3 text-amber-400" />
                  )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('flai_assistant')) return;
                  if (!requireSignIn('FLAI Assistant')) return;
                  setDrawerOpen(false);
                  setAiAssistantOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  <span>FLAI</span>
                </span>
                {premiumConfig.sectionLocks?.flai_assistant &&
                  !premiumAccessStatus.hasActivePremium && (
                    <Lock className="w-3 h-3 text-amber-400" />
                  )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('security_guard')) return;
                  setDrawerOpen(false);
                  openSecurityGuardModal(null, null);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>Guard</span>
                </span>
                {premiumConfig.sectionLocks?.security_guard &&
                  !premiumAccessStatus.hasActivePremium && (
                    <Lock className="w-3 h-3 text-amber-400" />
                  )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('firescript_editor')) return;
                  setDrawerOpen(false);
                  setGuidelineOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Code2 className="w-4 h-4 text-blue-400" />
                  <span>FireScript</span>
                </span>
                {premiumConfig.sectionLocks?.firescript_editor &&
                  !premiumAccessStatus.hasActivePremium && (
                    <Lock className="w-3 h-3 text-amber-400" />
                  )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('settings_panel')) return;
                  if (!requireSignIn('Settings')) return;
                  setDrawerOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-slate-300" />
                  <span>Settings</span>
                </span>
                {premiumConfig.sectionLocks?.settings_panel &&
                  !premiumAccessStatus.hasActivePremium && (
                    <Lock className="w-3 h-3 text-amber-400" />
                  )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('notifications_panel')) return;
                  setDrawerOpen(false);
                  setNotificationsOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Bell className="w-4 h-4 text-[#F5C542]" />
                  <span>Notification</span>
                </span>
                {unreadNotificationCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 text-[10px] font-semibold">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>

              {/* Ads section inside 3-Line Menu with + Creator shortcut, Create Ads ID, Dashboards & Referral */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!checkSectionPremiumGate('menu_drawer')) return;
                    if (!checkSectionPremiumGate('ads_manager')) return;
                    if (!requireSignIn('Ads Manager')) return;
                    setDrawerOpen(false);
                    setAdsManagerOpen(true, 'ads');
                  }}
                  className="flex-1 px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-2.5">
                    <Megaphone className="w-4 h-4 text-[#F5C542]" />
                    <span>Ads</span>
                  </span>
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {activeAds.length} live
                  </span>
                </button>
                <button
                  type="button"
                  title="Create New Ad"
                  onClick={() => {
                    if (!checkSectionPremiumGate('menu_drawer')) return;
                    if (!checkSectionPremiumGate('ads_manager')) return;
                    if (!requireSignIn('Create Ad')) return;
                    setDrawerOpen(false);
                    setAdsManagerOpen(true, 'ads');
                  }}
                  className="p-2 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/40 text-[#F5C542]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('create_ads_id')) return;
                  if (!requireSignIn('Create Ads ID')) return;
                  setDrawerOpen(false);
                  setAdsManagerOpen(true, 'create_ads_id');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Package className="w-4 h-4 text-emerald-400" />
                  <span>Create Ads ID</span>
                </span>
                <span className="text-[10px] text-[#F5C542]">App / Web</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('ads_dashboard')) return;
                  if (!requireSignIn('Ads Dashboard')) return;
                  setDrawerOpen(false);
                  setAdsManagerOpen(true, 'ads_dashboard');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center gap-2.5"
              >
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                <span>Ads Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('ads_dashboard')) return;
                  if (!requireSignIn('Ads Code Dashboard')) return;
                  setDrawerOpen(false);
                  setAdsManagerOpen(true, 'ads_code_dashboard');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center gap-2.5"
              >
                <Code2 className="w-4 h-4 text-indigo-400" />
                <span>Ads Code Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('earning_dashboard')) return;
                  if (!requireSignIn('Earning Dashboard')) return;
                  setDrawerOpen(false);
                  setAdsManagerOpen(true, 'earning_dashboard');
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center gap-2.5"
              >
                <DollarSign className="w-4 h-4 text-[#F5C542]" />
                <span>Earning Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!checkSectionPremiumGate('menu_drawer')) return;
                  if (!checkSectionPremiumGate('referral_program')) return;
                  if (!requireSignIn('Referral Program')) return;
                  setDrawerOpen(false);
                  setReferralOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center gap-2.5"
              >
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>Referral</span>
              </button>

              <button
                type="button"
                onClick={handleOpenProfileGuarded}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center gap-2.5"
              >
                <User className="w-4 h-4 text-sky-400" />
                <span>Profile</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setReportOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#171E2E] text-slate-200 flex items-center gap-2.5"
              >
                <Flag className="w-4 h-4 text-rose-400" />
                <span>Report</span>
              </button>

              <div className="my-2 border-t border-[#1E2537]" />

              {authSession.signedIn ? (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      signOutSession();
                      setLoginSceneOpen(true);
                      showToast('Logged out cleanly.');
                    }}
                    className="w-full px-3 py-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-200 font-semibold flex items-center gap-2.5"
                  >
                    <LogOut className="w-4 h-4 text-amber-300" />
                    <span>Log Out</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      signOutSession();
                      setLoginSceneOpen(true);
                      showToast(
                        'Account removed from this app device view. Your backend & Firebase records remain safely preserved.'
                      );
                    }}
                    className="w-full px-3 py-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-200 font-semibold flex items-center gap-2.5"
                  >
                    <Trash2 className="w-4 h-4 text-rose-300" />
                    <span>Delete Account (App View Only)</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setAuthRequiredMessage(null);
                    setLoginSceneOpen(true);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 font-semibold flex items-center gap-2.5"
                >
                  <LogIn className="w-4 h-4 text-cyan-300" />
                  <span>Login</span>
                </button>
              )}
            </nav>
          </div>
          <div
            className="flex-1 bg-black/60"
            onClick={() => setDrawerOpen(false)}
          />
        </div>
      )}

      {/* Main Lobby Content */}
      <main className="flex-1 overflow-y-auto gpu-scroll px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Home View Mode Switcher: Home Overview vs Dedicated "Watch Ads" Section */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#101522] border border-[#222B40] rounded-2xl p-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHomeMainTab('home')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  homeMainTab === 'home'
                    ? 'bg-[#D4AF37] text-[#090B10]'
                    : 'bg-[#171E30] text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Home Screen</span>
              </button>
              <button
                type="button"
                onClick={() => setHomeMainTab('watch_ads')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  homeMainTab === 'watch_ads'
                    ? 'bg-[#D4AF37] text-[#090B10]'
                    : 'bg-[#171E30] text-[#F5C542] hover:bg-[#1F2942] border border-[#D4AF37]/35'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Watch Ads (Smart Links · All 8 Formats · 15s Auto-Refresh)</span>
              </button>
            </div>
            <span className="text-[11px] text-slate-400">
              {homeMainTab === 'watch_ads'
                ? 'Viewing Watch Ads · 15-Second Smooth Display Rotation'
                : 'Home Placement: Social Bar + 2 Native Banners Only'}
            </span>
          </div>

          {homeMainTab === 'watch_ads' ? (
            <WatchAdsSection onNotify={(msg) => showToast(msg)} />
          ) : (
            <>
              {/* Home Active Social Bar (1. Social Bar — सोशल बार) */}
              <AdsterraHomeSocialBar
                adsBlocked={
                  adsBlockGate.isUnlocked &&
                  (adsBlockCfg.blockAllAds || adsBlockCfg.blockHomeSponsoredAds)
                }
              />

              {/* 1. Dedicated Home Ads Section at Top (Auto-Refreshing, isolated from Lobby grids) */}
              <LobbyHeroAdsSection
                activeAds={activeAds}
                onOpenAdsManager={() => {
                  if (!requireSignIn('Ads Manager')) return;
                  setAdsManagerOpen(true, 'ads');
                }}
              />

              {/* Home Native Banner Placement #1: strictly ABOVE the template area */}
              <AdsterraHomeNativeBannerSlot
                position="above_templates"
                adsBlocked={
                  adsBlockGate.isUnlocked &&
                  (adsBlockCfg.blockAllAds || adsBlockCfg.blockHomeSponsoredAds)
                }
              />

              {/* 2. Playable Starter & Community Templates */}
              <section className="space-y-4 pt-2 border-t border-[#1C2233]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-purple-400" />
                      <span>Playable Starter &amp; Community Templates (Free &amp; Paid Coin Templates)</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Launch a ready-made 2D/3D Starter Template, upload your own template For Sale (Coins) or Free, or unlock Paid Templates with Premium Coins
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTemplatesCoinsInitialTab('buy_coins');
                        setTemplatesCoinsModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-xs font-semibold text-amber-200 flex items-center gap-1.5"
                    >
                      <Coins className="w-3.5 h-3.5 text-amber-400" />
                      <span>Buy Premium Coins ({getUserCoinBalance(currentUserEmailKey)})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTemplatesCoinsInitialTab('templates');
                        setTemplatesCoinsModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#182032] hover:bg-[#222C44] border border-[#2C3856] text-xs font-semibold text-slate-200 flex items-center gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5 text-purple-300" />
                      <span>Templates Marketplace</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!requireSignIn('Upload Template')) return;
                        setUploadTemplatePopupOpen(true);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/50 text-xs font-semibold text-purple-100 flex items-center gap-1.5 shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5 text-purple-300" />
                      <span>Upload Template (Sell / Free)</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {STARTER_TEMPLATES.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="rounded-xl bg-[#111521] border border-[#22293C] hover:border-purple-500/40 transition-colors p-3.5 flex flex-col justify-between gap-3 perf-card"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={tpl.logoUrl}
                          alt={tpl.title}
                          className="w-10 h-10 rounded-lg object-cover bg-[#0A0D14] border border-[#283148] shrink-0"
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-white truncate">
                            {tpl.title}
                          </h3>
                          <div className="text-[11px] text-slate-400 truncate">
                            {tpl.mode.toUpperCase()} · {tpl.category}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                        {tpl.subtitle}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleOpenTemplate(tpl.id)}
                        className="w-full py-1.5 rounded-lg bg-[#192034] hover:bg-purple-600/25 border border-[#2A344E] hover:border-purple-500/40 text-xs font-semibold text-slate-100 flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3 h-3 text-purple-300" />
                        <span>Open Template</span>
                      </button>
                    </div>
                  ))}

                  {communityTemplates.map((ct) => {
                    const isPaid = Boolean(ct.isForSale && (ct.coinPrice ?? 0) > 0);
                    const isUnlocked = hasUserUnlockedTemplate(ct, currentUserEmailKey);
                    return (
                      <div
                        key={ct.id}
                        className={`rounded-xl bg-[#111521] border transition-colors p-3.5 flex flex-col justify-between gap-3 perf-card ${
                          isPaid
                            ? 'border-amber-500/35 hover:border-amber-500/65'
                            : 'border-emerald-500/30 hover:border-emerald-500/60'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <img
                            src={ct.logoUrl}
                            alt={ct.title}
                            className="w-10 h-10 rounded-lg object-cover bg-[#0A0D14] border border-[#283148] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <h3 className="text-sm font-semibold text-white truncate">
                                {ct.title}
                              </h3>
                              {isPaid ? (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold shrink-0 flex items-center gap-1 ${
                                    isUnlocked
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-amber-500/20 text-amber-300'
                                  }`}
                                >
                                  <Coins className="w-2.5 h-2.5" />
                                  <span>
                                    {isUnlocked ? 'UNLOCKED' : `${ct.coinPrice} COINS`}
                                  </span>
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold shrink-0">
                                  FREE
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {ct.mode.toUpperCase()} · {ct.category} · by {ct.authorName}
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                          {ct.subtitle}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            if (!requireSignIn('Community Templates')) return;
                            if (isPaid && !isUnlocked) {
                              const purchaseRes = purchaseTemplateWithCoins(
                                ct.id,
                                currentUserEmailKey
                              );
                              setCommunityTemplates(getCommunityTemplates());
                              showToast(purchaseRes.message);
                              if (!purchaseRes.ok) {
                                setTemplatesCoinsInitialTab('buy_coins');
                                setTemplatesCoinsModalOpen(true);
                                return;
                              }
                            }
                            const created = usePlatformStore.getState().createProject({
                              appName: ct.title,
                              gameName: ct.title,
                              description: ct.subtitle,
                              mode: ct.mode,
                              orientation: ct.orientation,
                              logoUrl: ct.logoUrl,
                              screenshots: [],
                            });
                            const clonedProjectData = JSON.parse(JSON.stringify(ct.projectData));
                            clonedProjectData.id = created.id;
                            clonedProjectData.name = ct.title;
                            usePlatformStore
                              .getState()
                              .saveProjectScenes(created.id, clonedProjectData);
                            runtimeManager.stopPlayMode();
                            resetTransientWorkspace();
                            setViewportOrientation(
                              ct.orientation === 'vertical' ? 'portrait' : 'landscape'
                            );
                            setActiveProjectId(created.id);
                            importProject(clonedProjectData);
                            setActiveScreen('studio');
                            showToast(`Opened independent copy of template "${ct.title}".`);
                          }}
                          className={`w-full py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                            isPaid && !isUnlocked
                              ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500/45 text-amber-200'
                              : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-200'
                          }`}
                        >
                          {isPaid && !isUnlocked ? (
                            <>
                              <Coins className="w-3.5 h-3.5 text-amber-300" />
                              <span>Buy &amp; Unlock ({ct.coinPrice} Coins)</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 text-emerald-300" />
                              <span>Use Community Template</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

          {/* 3. Search Games & Store Section (Popular 1,000+ Likes Shelf + Auto-Rotating Store Ads + All Certified Releases) */}
          <section className="space-y-4 pt-2 border-t border-[#1C2233]">
            <StoreMarketplaceSection onRequestUploadApp={handleOpenCreateProjectGuarded} />
          </section>

          {/* Home Native Banner Placement #2: strictly NEAR the lower/profile section */}
          <AdsterraHomeNativeBannerSlot
            position="near_profile"
            adsBlocked={
              adsBlockGate.isUnlocked &&
              (adsBlockCfg.blockAllAds || adsBlockCfg.blockHomeSponsoredAds)
            }
          />

          {/* 4. Creator Profiles Directory (Public Profiles + Follow Toggle) */}
          <section className="space-y-4 pt-2 border-t border-[#1C2233]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#F5C542]" />
                  <span>Profiles</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Discover Dark Create developers, browse published creators, and follow studios
                </p>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={profileQuery}
                  onChange={(e) => setProfileQuery(e.target.value)}
                  placeholder="Search creator profiles or bio..."
                  className="w-full sm:w-64 bg-[#121622] border border-[#242D42] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {filteredCreators.length === 0 ? (
              <div className="rounded-xl border border-[#22293C] bg-[#111520] p-6 text-center text-xs text-slate-400">
                No creator profiles matched "{profileQuery}".
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredCreators.slice(0, profileVisibleLimit).map((creator) => {
                    const isFollowing = followedCreatorIds.includes(creator.id);
                    const followersTotal =
                      typeof creator.followerCount === 'number' ? creator.followerCount : 0;
                    return (
                      <div
                        key={creator.id}
                        className="rounded-xl bg-[#121622] border border-[#22293C] hover:border-[#D4AF37]/40 transition-colors p-4 flex flex-col justify-between gap-3 perf-card"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={creator.avatarUrl}
                              alt={creator.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-xl object-cover bg-[#0A0D14] border border-[#283148] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                                <span className="truncate">{creator.name}</span>
                                {creator.accountStatus === 'banned' && (
                                  <span className="text-[10px] font-semibold text-rose-300 uppercase shrink-0">
                                    Banned
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate tabular-nums mt-0.5">
                                {creator.uploadedAppsCount} apps · {followersTotal} followers
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              if (!requireSignIn('Follow Creators')) return;
                              const nowFollowing = toggleFollowCreator(creator.id);
                              showToast(
                                nowFollowing
                                  ? `Following ${creator.name}.`
                                  : `Unfollowed ${creator.name}.`
                              );
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors ${
                              isFollowing
                                ? 'bg-[#192235] border border-[#D4AF37]/45 text-[#F5C542] hover:bg-[#212C44]'
                                : 'bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10]'
                            }`}
                          >
                            {isFollowing ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Following</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>Follow</span>
                              </>
                            )}
                          </button>
                        </div>

                        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                          {creator.bio || '2D & 3D Creator on Dark Create'}
                        </p>
                      </div>
                    );
                  })}

                  {/* Featured Sample Creator Profiles on Home (Isolated from Admin Real User Records) */}
                  {sampleProfiles
                    .filter((sp) => {
                      const q = profileQuery.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        sp.displayName.toLowerCase().includes(q) ||
                        sp.handle.toLowerCase().includes(q) ||
                        sp.bio.toLowerCase().includes(q) ||
                        sp.specialty.toLowerCase().includes(q)
                      );
                    })
                    .map((sp) => (
                      <div
                        key={sp.id}
                        className="rounded-xl bg-[#121622] border border-[#242E46] hover:border-cyan-500/45 transition-colors p-4 flex flex-col justify-between gap-3 perf-card"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedSampleProfile(sp)}
                            className="flex items-center gap-3 min-w-0 text-left group"
                          >
                            <img
                              src={sp.avatarUrl}
                              alt={sp.displayName}
                              loading="lazy"
                              className="w-11 h-11 rounded-xl object-cover bg-[#0A0D14] border border-[#2D3956] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-white group-hover:text-cyan-300 transition-colors truncate flex items-center gap-1.5">
                                <span className="truncate">{sp.displayName}</span>
                                <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-[9px] font-bold text-cyan-300 shrink-0">
                                  SHOWCASE
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 truncate tabular-nums mt-0.5">
                                {sp.handle} · {sp.totalBuildsCount} builds ·{' '}
                                {sp.followersCount.toLocaleString()} followers
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              try {
                                const res = toggleFollowSampleProfile(
                                  sp.id,
                                  currentUserEmailKey
                                );
                                setSampleProfiles(res.profiles);
                                if (selectedSampleProfile?.id === sp.id && res.profile) {
                                  setSelectedSampleProfile(res.profile);
                                }
                                showToast(
                                  res.isFollowed
                                    ? `Following ${sp.displayName} (${sp.handle}).`
                                    : `Unfollowed ${sp.displayName}.`
                                );
                              } catch {
                                showToast('Unable to update follow state.');
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors ${
                              sp.isFollowed
                                ? 'bg-[#192235] border border-[#D4AF37]/45 text-[#F5C542] hover:bg-[#212C44]'
                                : 'bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10]'
                            }`}
                          >
                            {sp.isFollowed ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Following</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>Follow</span>
                              </>
                            )}
                          </button>
                        </div>

                        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                          {sp.bio}
                        </p>

                        <div className="pt-2 border-t border-[#1D2538] flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-400 truncate">{sp.specialty}</span>
                          <button
                            type="button"
                            onClick={() => setSelectedSampleProfile(sp)}
                            className="text-cyan-300 hover:text-cyan-200 font-semibold shrink-0"
                          >
                            View Profile →
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
                {filteredCreators.length > profileVisibleLimit && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setProfileVisibleLimit((prev) => prev + 24)}
                      className="px-4 py-2 rounded-lg bg-[#161C2B] hover:bg-[#1E263A] border border-[#2A344E] text-xs font-semibold text-slate-200"
                    >
                      Show More Profiles ({filteredCreators.length - profileVisibleLimit} remaining)
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
            </>
          )}
        </div>
      </main>

      {/* Dedicated Three-Line (☰) Menu -> "Store" Full-Screen Experience Modal */}
      {storeModalOpen && (
        <div className="fixed inset-0 z-[58] bg-black/85 flex items-center justify-center p-3 sm:p-5">
          <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl bg-[#0D111B] border border-[#26314A] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1E273C] bg-[#111624] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <h3 className="text-base font-display font-bold text-white">
                    Dark Create Store
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Popular &amp; Recommended (1,000+ Likes), Auto-Rotating Store Ads, Official Certificates &amp; Playable APKs
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStoreModalOpen(false);
                    handleOpenCreateProjectGuarded();
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Upload App</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStoreModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B2233]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto gpu-scroll p-4 sm:p-6">
              <StoreMarketplaceSection
                onRequestUploadApp={() => {
                  setStoreModalOpen(false);
                  handleOpenCreateProjectGuarded();
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Templates Marketplace & Buy Premium Coins Modal */}
      <TemplatesAndCoinsModal
        isOpen={templatesCoinsModalOpen}
        initialTab={templatesCoinsInitialTab}
        onClose={() => {
          setTemplatesCoinsModalOpen(false);
          setCommunityTemplates(getCommunityTemplates());
        }}
        onOpenTemplateInStudio={(tpl) => {
          if (!requireSignIn('Community Templates')) return;
          const created = usePlatformStore.getState().createProject({
            appName: tpl.title,
            gameName: tpl.title,
            description: tpl.subtitle,
            mode: tpl.mode,
            orientation: tpl.orientation,
            logoUrl: tpl.logoUrl,
            screenshots: [],
          });
          const clonedProjectData = JSON.parse(JSON.stringify(tpl.projectData));
          clonedProjectData.id = created.id;
          clonedProjectData.name = tpl.title;
          usePlatformStore.getState().saveProjectScenes(created.id, clonedProjectData);
          runtimeManager.stopPlayMode();
          resetTransientWorkspace();
          setViewportOrientation(tpl.orientation === 'vertical' ? 'portrait' : 'landscape');
          setActiveProjectId(created.id);
          importProject(clonedProjectData);
          setActiveScreen('studio');
          showToast(`Opened independent copy of template "${tpl.title}".`);
        }}
      />

      {/* Upload Template Popup Modal (For Sale in Coins vs Free) */}
      <UploadTemplatePopupModal
        isOpen={uploadTemplatePopupOpen}
        onClose={() => setUploadTemplatePopupOpen(false)}
        onPublished={() => {
          setCommunityTemplates(getCommunityTemplates());
        }}
      />

      {/* Isolated Sample Creator Profile Showcase Modal (View Profile & Follow/Unfollow) */}
      {selectedSampleProfile && (
        <div className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[#101521] border border-[#28334E] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div
              className={`p-5 bg-gradient-to-r ${selectedSampleProfile.bannerGradient} border-b border-[#222C42] flex items-start justify-between gap-3`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src={selectedSampleProfile.avatarUrl}
                  alt={selectedSampleProfile.displayName}
                  className="w-16 h-16 rounded-2xl object-cover bg-[#0A0D14] border-2 border-cyan-400/50 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-white truncate">
                      {selectedSampleProfile.displayName}
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 text-[10px] font-extrabold">
                      SHOWCASE PROFILE
                    </span>
                  </div>
                  <div className="text-xs text-cyan-300 font-mono mt-0.5">
                    {selectedSampleProfile.handle} · {selectedSampleProfile.location}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1">
                    {selectedSampleProfile.specialty}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const res = toggleFollowSampleProfile(
                        selectedSampleProfile.id,
                        currentUserEmailKey
                      );
                      setSampleProfiles(res.profiles);
                      if (res.profile) {
                        setSelectedSampleProfile(res.profile);
                      }
                      showToast(
                        res.isFollowed
                          ? `Following ${selectedSampleProfile.displayName} (${selectedSampleProfile.handle}).`
                          : `Unfollowed ${selectedSampleProfile.displayName}.`
                      );
                    } catch {
                      showToast('Unable to update follow state.');
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    selectedSampleProfile.isFollowed
                      ? 'bg-[#192235] border border-[#D4AF37]/45 text-[#F5C542]'
                      : 'bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10]'
                  }`}
                >
                  {selectedSampleProfile.isFollowed ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Follow</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSampleProfile(null)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <p className="text-slate-300 leading-relaxed">{selectedSampleProfile.bio}</p>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#0B0F18] border border-[#222C42] text-center">
                  <div className="text-[10px] uppercase text-slate-400">Followers</div>
                  <div className="text-base font-extrabold text-white mt-0.5 tabular-nums">
                    {selectedSampleProfile.followersCount.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#0B0F18] border border-[#222C42] text-center">
                  <div className="text-[10px] uppercase text-slate-400">Total Likes</div>
                  <div className="text-base font-extrabold text-amber-300 mt-0.5 tabular-nums">
                    {selectedSampleProfile.totalLikesCount.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#0B0F18] border border-[#222C42] text-center">
                  <div className="text-[10px] uppercase text-slate-400">Apps / Games Built</div>
                  <div className="text-base font-extrabold text-cyan-300 mt-0.5 tabular-nums">
                    {selectedSampleProfile.totalBuildsCount}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Featured Showcase Releases ({selectedSampleProfile.showcaseItems.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedSampleProfile.showcaseItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[#141A29] border border-[#253048] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white truncate">{item.title}</span>
                        <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold uppercase shrink-0">
                          {item.mode}
                        </span>
                      </div>
                      <div className="text-[11px] text-cyan-300 font-medium">{item.genre}</div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{item.summary}</p>
                      <div className="pt-1.5 flex items-center gap-3 text-[11px] text-slate-300 tabular-nums">
                        <span>❤️ {item.likes.toLocaleString()} Likes</span>
                        <span>⬇️ {item.downloads.toLocaleString()} Downloads</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clean Footer with Dark Create Legal / Terms / Privacy */}
      <footer className="shrink-0 bg-[#0E121B] border-t border-[#1B2233] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>Dark Create · 2D &amp; 3D Browser Game Engine &amp; FireScript IDE</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setGuidelineOpen(true)}
            className="hover:text-slate-300 flex items-center gap-1"
          >
            <BookOpen className="w-3 h-3" />
            <span>FireScript Docs</span>
          </button>
          <button
            type="button"
            onClick={() => setLegalOpen(true)}
            className="hover:text-slate-300 flex items-center gap-1"
          >
            <Shield className="w-3 h-3" />
            <span>Terms &amp; Privacy</span>
          </button>
        </div>
      </footer>
    </div>
  );
});
