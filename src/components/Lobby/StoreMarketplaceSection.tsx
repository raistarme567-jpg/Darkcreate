import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  HardDrive,
  Heart,
  Megaphone,
  Play,
  Plus,
  Search,
  Sparkles,
  Store,
  TrendingUp,
  Video,
} from 'lucide-react';
import { downloadPlayableStoreApk } from '../../services/ApkPackageService';
import {
  createDefaultSafetyMeta,
  formatAgeRatingBadgeShort,
  getTotalStoreAppDownloads,
  getTotalStoreAppLikes,
  rankPopularAndRecommendedStoreApps,
} from '../../services/StoreSafetyAndRankingService';
import {
  evaluateAdsBlockFolderGate,
  evaluateSourceVerification,
  guardActionWithSourceVerification,
  loadUserAdsBlockConfig,
  subscribeTrustPermissionsDownloads,
} from '../../services/PlatformTrustPermissionsAndDownloadsService';
import { VerifiedSourceBadge } from '../Modals/PlatformTrustPermissionsDownloadsAndAdsBlockPanels';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import type { StoreGameItem } from '../../types/platform';

interface StoreMarketplaceSectionProps {
  onRequestUploadApp?: () => void;
}

export const StoreMarketplaceSection: React.FC<StoreMarketplaceSectionProps> = React.memo(
  ({ onRequestUploadApp }) => {
    const projects = usePlatformStore((s) => s.projects);
    const storeCatalog = usePlatformStore((s) => s.storeCatalog);
    const storeBannerAds = usePlatformStore((s) => s.storeBannerAds);
    const premiumConfig = usePlatformStore((s) => s.premiumConfig);
    const userPaidSubscriptions = usePlatformStore((s) => s.userPaidSubscriptions);
    const authSession = usePlatformStore((s) => s.authSession);
    const creatorProfile = usePlatformStore((s) => s.creatorProfile);
    const toggleStoreAppLike = usePlatformStore((s) => s.toggleStoreAppLike);
    const recordAppDownloadEarning = usePlatformStore((s) => s.recordAppDownloadEarning);

    const setStoreDetailGameId = useRuntimeStore((s) => s.setStoreDetailGameId);
    const showToast = useRuntimeStore((s) => s.showToast);

    const [storeQuery, setStoreQuery] = useState('');
    const [storeFilter, setStoreFilter] = useState<
      'all' | '3d' | '2d' | 'quiz_game' | 'create_app' | 'code_editor'
    >('all');
    const [storeVisibleLimit, setStoreVisibleLimit] = useState(24);
    const [activeAdIdx, setActiveAdIdx] = useState(0);
    const [adsBlockCfg, setAdsBlockCfg] = useState(() => loadUserAdsBlockConfig());

    useEffect(() => {
      setStoreVisibleLimit(24);
    }, [storeQuery, storeFilter]);

    useEffect(() => {
      return subscribeTrustPermissionsDownloads(() => {
        setAdsBlockCfg(loadUserAdsBlockConfig());
      });
    }, []);

    const currentUserKey = useMemo(
      () =>
        (
          authSession.email ||
          creatorProfile.email ||
          creatorProfile.userAppId ||
          'local_creator'
        )
          .trim()
          .toLowerCase(),
      [authSession.email, creatorProfile.email, creatorProfile.userAppId]
    );

    const bannedProjectIds = useMemo(
      () => new Set(projects.filter((p) => p.isBanned).map((p) => p.id)),
      [projects]
    );

    const activeStoreGames = useMemo(
      () =>
        storeCatalog.filter(
          (g) => !(g.sourceProjectId && bannedProjectIds.has(g.sourceProjectId))
        ),
      [storeCatalog, bannedProjectIds]
    );

    // 1. Top Popular / Recommended Apps Shelf (Prioritizes 1,000+ likes & high downloads/engagement)
    const popularRecommendedApps = useMemo(() => {
      return rankPopularAndRecommendedStoreApps(activeStoreGames).slice(0, 6);
    }, [activeStoreGames]);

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

    // 2. Active Store Banner Ads (Auto-Rotating Carousel, respecting Ads Block Folder when unlocked)
    const activeStoreAds = useMemo(() => {
      if (
        adsBlockGate.isUnlocked &&
        (adsBlockCfg.blockAllAds || adsBlockCfg.blockStoreSpotlightAds)
      ) {
        return [];
      }
      return storeBannerAds.filter(
        (a) =>
          a.active &&
          !(adsBlockGate.isUnlocked && adsBlockCfg.blockedSpecificAdIds.includes(a.id))
      );
    }, [storeBannerAds, adsBlockGate.isUnlocked, adsBlockCfg]);

    const safeAdIdx = activeStoreAds.length > 0 ? activeAdIdx % activeStoreAds.length : 0;
    const currentStoreAd = activeStoreAds.length > 0 ? activeStoreAds[safeAdIdx] : null;

    const advanceStoreAd = useCallback(() => {
      if (activeStoreAds.length <= 1) return;
      setActiveAdIdx((prev) => (prev + 1) % activeStoreAds.length);
    }, [activeStoreAds.length]);

    const prevStoreAd = useCallback(() => {
      if (activeStoreAds.length <= 1) return;
      setActiveAdIdx((prev) => (prev - 1 + activeStoreAds.length) % activeStoreAds.length);
    }, [activeStoreAds.length]);

    // Auto-advance timer: for photo ads rotate every 7 seconds; for video ads onEnded triggers immediately, with a 25s safety fallback
    useEffect(() => {
      if (activeStoreAds.length <= 1 || !currentStoreAd) return;
      const delayMs = currentStoreAd.mediaType === 'video' ? 25000 : 7500;
      const timer = window.setTimeout(() => {
        advanceStoreAd();
      }, delayMs);
      return () => window.clearTimeout(timer);
    }, [activeStoreAds.length, currentStoreAd, safeAdIdx, advanceStoreAd]);

    // 3. Filtered All Store Apps
    const filteredStore = useMemo(() => {
      const q = storeQuery.trim().toLowerCase();
      return activeStoreGames.filter((g) => {
        if (storeFilter !== 'all' && g.mode !== storeFilter) return false;
        if (!q) return true;
        return (
          g.gameName.toLowerCase().includes(q) ||
          g.appName.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.author.toLowerCase().includes(q)
        );
      });
    }, [activeStoreGames, storeQuery, storeFilter]);

    const handleLikeApp = (e: React.MouseEvent, game: StoreGameItem) => {
      e.stopPropagation();
      try {
        const res = toggleStoreAppLike(game.id);
        if (res) {
          showToast(
            res.liked
              ? `Liked "${game.appName || game.gameName}" (${res.totalLikes.toLocaleString()} likes)`
              : `Unliked "${game.appName || game.gameName}"`
          );
        }
      } catch {
        showToast('Could not update like count.');
      }
    };

    const handleDownloadApk = (e: React.MouseEvent, game: StoreGameItem) => {
      e.stopPropagation();
      try {
        const verification = evaluateSourceVerification({ storeGame: game });
        guardActionWithSourceVerification({
          sourceName: game.appName || game.gameName,
          sourceType: 'package_download',
          targetUrlOrFile: `${game.appName}_v${game.version}.apk`,
          verification,
          onProceed: () => {
            const fileName = downloadPlayableStoreApk(game);
            recordAppDownloadEarning(game.sourceProjectId || game.id);
            showToast(`Downloaded verified APK "${fileName}" (${game.appName}).`);
          },
        });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to download APK.');
      }
    };

    const handleOpenAdAttachedApp = (
      attachedStoreGameId?: string,
      attachedProjectId?: string
    ) => {
      const targetStoreGame =
        (attachedStoreGameId
          ? activeStoreGames.find((g) => g.id === attachedStoreGameId)
          : undefined) ||
        (attachedProjectId
          ? activeStoreGames.find((g) => g.sourceProjectId === attachedProjectId)
          : undefined) ||
        activeStoreGames[0];
      if (targetStoreGame) {
        setStoreDetailGameId(targetStoreGame.id);
      } else {
        showToast('Attached app is not currently listed in the Store.');
      }
    };

    return (
      <div className="space-y-6">
        {/* TOP 1: Popular / Recommended Apps Shelf (Prioritizing 1,000+ Likes & Top Downloads) */}
        {popularRecommendedApps.length > 0 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#131828] via-[#111522] to-[#171422] border border-[#D4AF37]/40 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/45 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 text-[#F5C542]" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-display font-bold text-white flex items-center gap-2">
                    <span>Popular &amp; Recommended Apps</span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/45 text-[10px] font-bold text-[#F5C542] flex items-center gap-1">
                      <Flame className="w-3 h-3" />
                      <span>1,000+ Likes Highlighted</span>
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Top community apps ranked by 1,000+ likes milestone, real-time downloads, and player engagement
                  </p>
                </div>
              </div>
              {onRequestUploadApp && (
                <button
                  type="button"
                  onClick={onRequestUploadApp}
                  className="px-3 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Upload App to Store</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {popularRecommendedApps.map((game, rankIdx) => {
                const totalLikes = getTotalStoreAppLikes(game);
                const totalDownloads = getTotalStoreAppDownloads(game);
                const is1000Plus = totalLikes >= 1000;
                const likedByMe = (game.likedByUserKeys ?? []).includes(currentUserKey);
                const safety =
                  game.safetyMeta ??
                  createDefaultSafetyMeta({
                    projectData: game.projectData,
                    mode: game.mode,
                    logoUrl: game.logoUrl,
                    screenshots: game.screenshots,
                    projectId: game.id,
                  });

                return (
                  <div
                    key={game.id}
                    onClick={() => setStoreDetailGameId(game.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setStoreDetailGameId(game.id);
                    }}
                    className={`rounded-xl p-3.5 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      is1000Plus
                        ? 'bg-[#151B2D] border-[#D4AF37]/55 hover:border-[#F5C542]'
                        : 'bg-[#111624] border-[#26314B] hover:border-blue-500/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={game.logoUrl}
                            alt={game.appName || game.gameName}
                            className="w-12 h-12 rounded-xl object-cover bg-[#0A0D14] border border-[#2C3752]"
                          />
                          <span className="absolute -top-1.5 -left-1.5 px-1.5 py-0.2 rounded bg-[#D4AF37] text-[#090B10] text-[10px] font-extrabold font-mono shadow">
                            #{rankIdx + 1}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                              {game.appName || game.gameName}
                            </h4>
                          </div>
                          <div className="text-[11px] text-cyan-300 truncate">
                            by {game.author}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <VerifiedSourceBadge
                              verification={evaluateSourceVerification({ storeGame: game })}
                              compact
                            />
                            {is1000Plus && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/45 text-[9px] font-bold text-[#F5C542] flex items-center gap-0.5">
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>1,000+ LIKES</span>
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded bg-[#1B2235] text-[9px] font-semibold text-slate-200">
                              {formatAgeRatingBadgeShort(safety.ageRating)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-[9px] font-mono text-cyan-200">
                              {safety.fileSizeLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleLikeApp(e, game)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors ${
                          likedByMe
                            ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                            : 'bg-[#0C101A] hover:bg-[#192136] border-[#29344F] text-slate-200'
                        }`}
                        title="Like this app"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            likedByMe ? 'fill-rose-500 text-rose-400' : 'text-rose-400'
                          }`}
                        />
                        <span className="font-mono tabular-nums">{totalLikes.toLocaleString()}</span>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-[#1F273C] flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-400 font-mono tabular-nums flex items-center gap-1">
                        <Download className="w-3 h-3 text-emerald-400" />
                        <span>{totalDownloads.toLocaleString()} downloads</span>
                      </span>
                      <span className="text-[#F5C542] font-semibold flex items-center gap-1">
                        <Award className="w-3 h-3" />
                        <span>Inspect App →</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TOP 2: Auto-Rotating Store Ads Carousel (Plays Video or Photo Ads & Links to Attached Store App) */}
        {currentStoreAd && (
          <div className="rounded-2xl bg-[#101523] border border-cyan-500/35 overflow-hidden shadow-lg">
            <div className="px-4 py-2.5 bg-[#0B0F1A] border-b border-[#1E273C] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-xs font-bold text-white">
                  Store Spotlight Ad ({safeAdIdx + 1}/{activeStoreAds.length})
                </span>
                <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-[10px] font-semibold text-cyan-200 flex items-center gap-1">
                  {currentStoreAd.mediaType === 'video' ? (
                    <>
                      <Video className="w-3 h-3" />
                      <span>Video Ad · Auto-Switches on Finish</span>
                    </>
                  ) : (
                    <span>Photo Ad · Auto-Rotating</span>
                  )}
                </span>
              </div>

              {activeStoreAds.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={prevStoreAd}
                    className="p-1 rounded-lg bg-[#161D2E] hover:bg-[#202A42] border border-[#29344E] text-slate-200"
                    title="Previous Store Ad"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={advanceStoreAd}
                    className="px-2.5 py-1 rounded-lg bg-[#161D2E] hover:bg-[#202A42] border border-[#29344E] text-[11px] font-semibold text-slate-200 flex items-center gap-1"
                  >
                    <span>Next Ad</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-6 bg-[#07090F] flex items-center justify-center relative aspect-video md:aspect-auto md:min-h-[210px] overflow-hidden">
                {currentStoreAd.mediaType === 'video' ? (
                  <video
                    key={currentStoreAd.id}
                    src={currentStoreAd.mediaUrl}
                    poster={currentStoreAd.attachedAppLogoUrl || currentStoreAd.linkedAppLogoUrl}
                    autoPlay
                    muted
                    playsInline
                    controls
                    onEnded={advanceStoreAd}
                    onError={advanceStoreAd}
                    className="w-full h-full max-h-[260px] object-cover"
                  />
                ) : (
                  <img
                    key={currentStoreAd.id}
                    src={currentStoreAd.mediaUrl}
                    alt={currentStoreAd.title}
                    className="w-full h-full max-h-[260px] object-cover"
                  />
                )}
              </div>

              <div className="md:col-span-6 p-4 sm:p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={currentStoreAd.attachedAppLogoUrl || currentStoreAd.linkedAppLogoUrl}
                      alt={currentStoreAd.attachedAppName || currentStoreAd.linkedAppName}
                      className="w-10 h-10 rounded-xl object-cover border border-[#2B3650] bg-[#090C14] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                        Featured Store App · {currentStoreAd.attachedAppName || currentStoreAd.linkedAppName}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        Creator: {currentStoreAd.attachedAppAuthor || 'Dark Create Verified'}
                      </div>
                    </div>
                  </div>

                  <h4 className="text-base font-display font-bold text-white">
                    {currentStoreAd.title}
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {currentStoreAd.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#1E263A] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {activeStoreAds.map((ad, idx) => (
                      <button
                        key={ad.id}
                        type="button"
                        onClick={() => setActiveAdIdx(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === safeAdIdx ? 'w-6 bg-cyan-400' : 'w-2 bg-slate-600 hover:bg-slate-400'
                        }`}
                        title={ad.title}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleOpenAdAttachedApp(
                        currentStoreAd.attachedStoreGameId || currentStoreAd.linkedAppId,
                        currentStoreAd.attachedProjectId
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow"
                  >
                    <Play className="w-3.5 h-3.5 fill-slate-950" />
                    <span>
                      Open "{currentStoreAd.attachedAppName || currentStoreAd.linkedAppName}" in Store
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. Search & Filter Bar for All Uploaded Store Apps */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div>
            <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Store className="w-4 h-4 text-blue-400" />
              <span>Dark Create Store — All Certified Releases ({filteredStore.length})</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tap any app to view its Dark Create Certificate, 5–10 preview photos, Data Safety disclosures, comments, and playable APK
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={storeQuery}
                onChange={(e) => setStoreQuery(e.target.value)}
                placeholder="Search apps, games or creators..."
                className="w-full sm:w-64 bg-[#121622] border border-[#242D42] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-center bg-[#121622] border border-[#242D42] rounded-lg p-0.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: '3d', label: '3D' },
                  { id: '2d', label: '2D' },
                  { id: 'quiz_game', label: 'Quiz' },
                  { id: 'create_app', label: 'App' },
                  { id: 'code_editor', label: 'Code' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStoreFilter(f.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                    storeFilter === f.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. All Store Apps Grid */}
        {filteredStore.length === 0 ? (
          <div className="rounded-xl border border-[#22293C] bg-[#111520] p-6 text-center text-xs text-slate-400">
            No apps or games matched "{storeQuery}".
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStore.slice(0, storeVisibleLimit).map((game) => {
                const totalLikes = getTotalStoreAppLikes(game);
                const totalDownloads = getTotalStoreAppDownloads(game);
                const is1000Plus = totalLikes >= 1000;
                const likedByMe = (game.likedByUserKeys ?? []).includes(currentUserKey);
                const safety =
                  game.safetyMeta ??
                  createDefaultSafetyMeta({
                    projectData: game.projectData,
                    mode: game.mode,
                    logoUrl: game.logoUrl,
                    screenshots: game.screenshots,
                    projectId: game.id,
                  });

                return (
                  <div
                    key={game.id}
                    className="rounded-xl bg-[#121622] border border-[#22293C] hover:border-[#34405E] transition-colors flex flex-col justify-between overflow-hidden perf-card"
                  >
                    <div
                      onClick={() => setStoreDetailGameId(game.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setStoreDetailGameId(game.id);
                      }}
                      className="text-left p-4 space-y-3 flex-1 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-3 min-w-0">
                          <img
                            src={game.logoUrl}
                            alt={game.gameName}
                            loading="lazy"
                            className="w-12 h-12 rounded-xl object-cover bg-[#0A0D14] border border-[#283148] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-sm font-semibold text-white truncate">
                                {game.appName || game.gameName}
                              </h3>
                              {is1000Plus && (
                                <span
                                  title="Popular Recommended (1,000+ Likes)"
                                  className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/40 text-[9px] font-bold text-[#F5C542] shrink-0"
                                >
                                  1K+ ★
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-cyan-300 truncate mt-0.5">
                              Creator: {game.author}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-slate-300">
                              <VerifiedSourceBadge
                                verification={evaluateSourceVerification({ storeGame: game })}
                                compact
                              />
                              <span className="px-1.5 py-0.5 rounded bg-[#1A2133] border border-[#29344E]">
                                {formatAgeRatingBadgeShort(safety.ageRating)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 font-mono text-cyan-200 flex items-center gap-1">
                                <HardDrive className="w-2.5 h-2.5" />
                                <span>{safety.fileSizeLabel}</span>
                              </span>
                              <span className="text-slate-400">
                                {game.mode.toUpperCase()}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* App Like Button on Card */}
                        <button
                          type="button"
                          onClick={(e) => handleLikeApp(e, game)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors ${
                            likedByMe
                              ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                              : 'bg-[#0C101A] hover:bg-[#192136] border-[#29344F] text-slate-200'
                          }`}
                          title="Like or unlike this app"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              likedByMe ? 'fill-rose-500 text-rose-400' : 'text-rose-400'
                            }`}
                          />
                          <span className="font-mono tabular-nums">{totalLikes.toLocaleString()}</span>
                        </button>
                      </div>

                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                        {game.description}
                      </p>
                    </div>

                    <div className="px-4 py-2.5 border-t border-[#1D2335] bg-[#0F131D] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setStoreDetailGameId(game.id)}
                        className="text-[11px] text-slate-300 hover:text-white font-medium flex items-center gap-1.5"
                      >
                        <Award className="w-3.5 h-3.5 text-[#F5C542]" />
                        <span>
                          Certificate &amp; Details ({totalDownloads.toLocaleString()} DLs)
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDownloadApk(e, game)}
                        className="px-3 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>APK ({safety.fileSizeLabel})</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredStore.length > storeVisibleLimit && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setStoreVisibleLimit((prev) => prev + 24)}
                  className="px-4 py-2 rounded-lg bg-[#161C2B] hover:bg-[#1E263A] border border-[#2A344E] text-xs font-semibold text-slate-200"
                >
                  Show More Apps ({filteredStore.length - storeVisibleLimit} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);
