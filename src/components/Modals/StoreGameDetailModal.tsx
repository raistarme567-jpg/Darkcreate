import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileCheck2,
  Flame,
  HardDrive,
  Heart,
  Lock,
  MessageSquare,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import { downloadPlayableStoreApk } from '../../services/ApkPackageService';
import {
  createDefaultSafetyMeta,
  formatAgeRatingLabel,
  getTotalStoreAppDownloads,
  getTotalStoreAppLikes,
} from '../../services/StoreSafetyAndRankingService';
import {
  evaluateSourceVerification,
  guardActionWithSourceVerification,
} from '../../services/PlatformTrustPermissionsAndDownloadsService';
import { VerifiedSourceBadge } from './PlatformTrustPermissionsDownloadsAndAdsBlockPanels';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const StoreGameDetailModal: React.FC = () => {
  const storeDetailGameId = useRuntimeStore((s) => s.storeDetailGameId);
  const setStoreDetailGameId = useRuntimeStore((s) => s.setStoreDetailGameId);
  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const showToast = useRuntimeStore((s) => s.showToast);

  const storeCatalog = usePlatformStore((s) => s.storeCatalog);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const authSession = usePlatformStore((s) => s.authSession);
  const setActiveProjectId = usePlatformStore((s) => s.setActiveProjectId);
  const incrementStoreViews = usePlatformStore((s) => s.incrementStoreViews);
  const toggleStoreAppLike = usePlatformStore((s) => s.toggleStoreAppLike);
  const toggleStoreCommentLike = usePlatformStore((s) => s.toggleStoreCommentLike);
  const addStoreComment = usePlatformStore((s) => s.addStoreComment);
  const importProject = useSceneStore((s) => s.importProject);

  const projects = usePlatformStore((s) => s.projects);

  const [photoIdx, setPhotoIdx] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [showCertificateModal, setShowCertificateModal] = useState(false);

  useEffect(() => {
    if (storeDetailGameId) {
      incrementStoreViews(storeDetailGameId);
    }
  }, [storeDetailGameId, incrementStoreViews]);

  if (!storeDetailGameId) return null;
  const game = storeCatalog.find((g) => g.id === storeDetailGameId);
  if (!game) return null;

  const sourceProj = game.sourceProjectId
    ? projects.find((p) => p.id === game.sourceProjectId)
    : undefined;
  if (sourceProj?.isBanned) return null;

  const currentUserKey =
    (authSession.email || creatorProfile.email || creatorProfile.userAppId || 'local_creator')
      .trim()
      .toLowerCase();

  const safetyMeta =
    game.safetyMeta ??
    sourceProj?.safetyMeta ??
    createDefaultSafetyMeta({
      projectData: game.projectData,
      mode: game.mode,
      logoUrl: game.logoUrl,
      screenshots: game.screenshots,
      projectId: game.id,
    });

  const totalLikes = getTotalStoreAppLikes(game);
  const totalDownloads = getTotalStoreAppDownloads(game);
  const isAppLikedByMe = (game.likedByUserKeys ?? []).includes(currentUserKey);
  const isRecommended1000Plus = totalLikes >= 1000;

  const photos = game.screenshots.length > 0 ? game.screenshots : [game.logoUrl];
  const safeIdx = Math.min(photoIdx, photos.length - 1);
  const comments = game.comments ?? [];

  const verification = evaluateSourceVerification({
    storeGame: game,
    project: sourceProj ?? null,
  });

  const handleDownloadPlayableApk = () => {
    try {
      guardActionWithSourceVerification({
        sourceName: game.appName || game.gameName,
        sourceType: 'package_download',
        targetUrlOrFile: `${game.appName}_v${game.version}.apk`,
        verification,
        onProceed: () => {
          const fileName = downloadPlayableStoreApk(game);
          usePlatformStore.getState().recordAppDownloadEarning(game.sourceProjectId || game.id);
          showToast(`Downloaded verified APK "${fileName}" (${game.appName}).`);
        },
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to download APK.');
    }
  };

  const handleToggleAppLike = () => {
    try {
      const res = toggleStoreAppLike(game.id);
      if (res) {
        showToast(
          res.liked
            ? `Liked "${game.appName}" (${res.totalLikes.toLocaleString()} likes)`
            : `Removed like from "${game.appName}"`
        );
      }
    } catch {
      showToast('Could not update like status.');
    }
  };

  const handleToggleCommentLike = (commentId: string) => {
    try {
      toggleStoreCommentLike(game.id, commentId);
    } catch {
      showToast('Could not like comment.');
    }
  };

  const handlePlayPreview = () => {
    setStoreDetailGameId(null);
    runtimeManager.stopPlayMode();
    resetTransientWorkspace();
    setActiveProjectId(null);
    const resolvedOrientation =
      game.orientation ??
      game.projectData.defaultOrientation ??
      (game.mode === 'quiz_game' || game.mode === 'create_app' ? 'vertical' : 'horizontal');
    useRuntimeStore
      .getState()
      .setViewportOrientation(resolvedOrientation === 'vertical' ? 'portrait' : 'landscape');
    importProject(structuredClone(game.projectData));
    setActiveScreen('studio');
    setTimeout(() => {
      runtimeManager.startPlayMode();
    }, 220);
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const posted = addStoreComment(game.id, commentText, creatorProfile.name);
    if (posted) {
      setCommentText('');
      showToast('Comment posted.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[92vh] rounded-2xl bg-[#121622] border border-[#28324A] shadow-2xl flex flex-col overflow-hidden">
        {/* Top App Identity Bar: Logo, App Name, Creator Name, Age Rating, File Size, Like Button */}
        <div className="px-5 py-4 border-b border-[#202739] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={game.logoUrl}
              alt={game.gameName}
              className="w-14 h-14 rounded-2xl object-cover border border-[#2B354D] shrink-0 bg-[#0A0D14]"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-white truncate">{game.appName || game.gameName}</h3>
                <VerifiedSourceBadge verification={verification} />
                {isRecommended1000Plus && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/45 text-[10px] font-bold text-[#F5C542] flex items-center gap-1">
                    <Flame className="w-3 h-3" />
                    <span>1,000+ Likes · Popular Recommended</span>
                  </span>
                )}
              </div>
              <div className="text-xs text-cyan-300 font-medium flex flex-wrap items-center gap-2">
                <span>Creator: {game.author}</span>
                <span className="text-slate-600">•</span>
                <span className="px-1.5 py-0.5 rounded bg-[#1B2235] border border-[#2C3754] text-[10px] text-slate-200">
                  {formatAgeRatingLabel(safetyMeta.ageRating)}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-[10px] font-mono text-cyan-200">
                  {safetyMeta.fileSizeLabel}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate tabular-nums">
                {game.mode.toUpperCase()} · {game.orientation === 'vertical' ? 'Vertical 9:16' : 'Horizontal 16:9'} · v{game.version}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* App Like Button with Live Count */}
            <button
              type="button"
              onClick={handleToggleAppLike}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                isAppLikedByMe
                  ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                  : 'bg-[#171D2C] hover:bg-[#1F273B] border-[#2B354E] text-slate-200'
              }`}
            >
              <Heart className={`w-4 h-4 ${isAppLikedByMe ? 'fill-rose-500 text-rose-400' : 'text-rose-400'}`} />
              <span>{isAppLikedByMe ? 'Liked' : 'Like'}</span>
              <span className="px-1.5 py-0.5 rounded bg-black/40 font-mono text-[11px] text-white tabular-nums">
                {totalLikes.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPhotoIdx(0);
                setStoreDetailGameId(null);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B2233]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Key Store Metrics Strip: Downloads, Likes, Views, File Size & Age Rating */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#20283B] flex flex-col">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Download className="w-3 h-3 text-emerald-400" />
                <span>Total Downloads</span>
              </span>
              <span className="text-sm font-bold text-emerald-300 font-mono tabular-nums mt-0.5">
                {totalDownloads.toLocaleString()}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#20283B] flex flex-col">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Heart className="w-3 h-3 text-rose-400" />
                <span>Total Likes</span>
              </span>
              <span className="text-sm font-bold text-rose-300 font-mono tabular-nums mt-0.5">
                {totalLikes.toLocaleString()}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#20283B] flex flex-col">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Eye className="w-3 h-3 text-cyan-400" />
                <span>Store Views</span>
              </span>
              <span className="text-sm font-bold text-cyan-300 font-mono tabular-nums mt-0.5">
                {(game.views ?? 0).toLocaleString()}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#20283B] flex flex-col">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <HardDrive className="w-3 h-3 text-amber-400" />
                <span>Package Size</span>
              </span>
              <span className="text-sm font-bold text-amber-200 font-mono tabular-nums mt-0.5">
                {safetyMeta.fileSizeLabel}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#20283B] flex flex-col col-span-2 sm:col-span-1">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <UserCheck className="w-3 h-3 text-purple-400" />
                <span>Age Rating</span>
              </span>
              <span className="text-xs font-bold text-purple-200 truncate mt-1">
                {formatAgeRatingLabel(safetyMeta.ageRating)}
              </span>
            </div>
          </div>

          {/* Screenshot Carousel (Supports 5–10 preview photos) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-semibold text-slate-200">
                App Preview Gallery ({photos.length} Photo{photos.length === 1 ? '' : 's'})
              </span>
              <span>Click thumbnails or arrows to inspect screenshots</span>
            </div>
            <div className="relative rounded-xl overflow-hidden bg-[#090C12] border border-[#222B3F] aspect-video">
              <img
                src={photos[safeIdx]}
                alt={`${game.gameName} screenshot ${safeIdx + 1}`}
                className="w-full h-full object-cover"
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((safeIdx - 1 + photos.length) % photos.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((safeIdx + 1) % photos.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
              <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[10px] text-slate-200 tabular-nums">
                {safeIdx + 1} / {photos.length}
              </div>
            </div>

            {photos.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {photos.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhotoIdx(idx)}
                    className={`w-16 h-10 rounded-lg overflow-hidden border shrink-0 ${
                      idx === safeIdx ? 'border-blue-500' : 'border-[#263047] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={p} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Dark Create Official Store Certificate Card */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-[#141A29] via-[#171E30] to-[#1A1726] border border-[#D4AF37]/45 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-[#F5C542]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#F5C542] flex items-center gap-1.5">
                    <span>Dark Create Official App Certificate</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="text-[11px] text-slate-300 font-mono">
                    Certificate ID: {safetyMeta.certificateNumber || safetyMeta.certificateId} · Issued{' '}
                    {new Date(safetyMeta.certificateIssuedAt || Date.now()).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCertificateModal((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/50 text-[#F5C542] text-[11px] font-semibold flex items-center gap-1.5"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>{showCertificateModal ? 'Hide Certificate & Terms' : 'View Certificate & Terms'}</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              This application (<strong className="text-white">{game.appName || game.gameName}</strong> by{' '}
              <strong className="text-cyan-300">{game.author}</strong>) is officially uploaded on{' '}
              <strong className="text-[#F5C542]">Dark Create</strong> and approved/listed under Dark Create Admin
              Guidelines. Secret keys and creator FireScript source code are stripped and protected in compiled builds.
            </p>

            {showCertificateModal && (
              <div className="p-3.5 rounded-xl bg-[#0A0D14] border border-[#2A3550] space-y-2 text-[11px] text-slate-300">
                <div className="font-bold text-white uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Dark Create Certificate · Terms &amp; Conditions</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-300">
                  <li>
                    <strong>Platform Verification:</strong> Uploaded on Dark Create Store and automatically certified upon successful upload under Dark Create Admin Guidelines.
                  </li>
                  <li>
                    <strong>Creator Attribution:</strong> Published by verified creator <strong>{game.author}</strong> under Certificate <code>{safetyMeta.certificateNumber || safetyMeta.certificateId}</code>.
                  </li>
                  <li>
                    <strong>Secret &amp; Key Protection:</strong> Any private or backend credentials configured via Make Backender are stripped from the client APK package and routed securely.
                  </li>
                  <li>
                    <strong>Safety &amp; Age Compliance:</strong> Listed as <strong>{formatAgeRatingLabel(safetyMeta.ageRating)}</strong> with transparent Data Sharing and Data Collection disclosures below.
                  </li>
                </ul>
              </div>
            )}
          </div>

          {/* Data Safety, Ads, In-App Purchases & Privacy Disclosures */}
          <div className="p-4 rounded-xl bg-[#0E121B] border border-[#21293C] space-y-3">
            <div className="text-[11px] font-semibold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Data Safety, Ads &amp; Store Disclosures</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-lg bg-[#141926] border border-[#222B3F] flex items-center justify-between">
                <span className="text-slate-400">Age Rating</span>
                <span className="font-semibold text-white">{formatAgeRatingLabel(safetyMeta.ageRating)}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#141926] border border-[#222B3F] flex items-center justify-between">
                <span className="text-slate-400">Package File Size</span>
                <span className="font-mono font-semibold text-cyan-300">{safetyMeta.fileSizeLabel}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#141926] border border-[#222B3F] flex items-center justify-between">
                <span className="text-slate-400">Contains Ads</span>
                <span className={`font-semibold ${safetyMeta.hasAds ? 'text-amber-300' : 'text-emerald-300'}`}>
                  {safetyMeta.hasAds ? 'Yes (Contains Ads)' : 'No Ads'}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#141926] border border-[#222B3F] flex items-center justify-between">
                <span className="text-slate-400">In-App Purchases</span>
                <span
                  className={`font-semibold ${
                    safetyMeta.hasInAppPurchases ? 'text-amber-300' : 'text-emerald-300'
                  }`}
                >
                  {safetyMeta.hasInAppPurchases ? 'Yes (In-App Purchases)' : 'No'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-lg bg-[#141926] border border-[#222B3F] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Data Sharing</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      safetyMeta.sharesData
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {safetyMeta.sharesData ? 'Yes' : 'No'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  {safetyMeta.sharesData
                    ? `Shared Data: ${safetyMeta.sharedDataDetails || 'Specified by creator'}`
                    : 'No user data is shared with third-party companies or external trackers.'}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[#141926] border border-[#222B3F] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Data Collection</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      safetyMeta.collectsData
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {safetyMeta.collectsData ? 'Yes' : 'No'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  {safetyMeta.collectsData
                    ? `Collected Data: ${safetyMeta.collectedDataDetails || 'Specified by creator'}`
                    : 'No personal user data is collected by this application.'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0E121B] border border-[#21293C] space-y-1">
            <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
              About This Release
            </div>
            <p className="text-slate-300 leading-relaxed">{game.description}</p>
            <div className="pt-2 flex items-center gap-1.5 text-[11px] text-emerald-300">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Compiled Playable Build · Creator FireScript source code protected</span>
            </div>
          </div>

          {/* Published App Comments with Comment Like Buttons */}
          <div className="p-3.5 rounded-xl bg-[#0E121B] border border-[#21293C] space-y-2.5">
            <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
              <span>Community Comments ({comments.length})</span>
            </div>

            <form onSubmit={handlePostComment} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Share feedback on this published game or app..."
                className="flex-1 bg-[#090C12] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                <Send className="w-3 h-3" />
                <span>Post</span>
              </button>
            </form>

            {comments.length > 0 ? (
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {comments.map((c) => {
                  const commentLikes = c.likes ?? 0;
                  const commentLikedByMe = (c.likedByUserKeys ?? []).includes(currentUserKey);
                  return (
                    <div
                      key={c.id}
                      className="px-3 py-2 rounded-lg bg-[#141926] border border-[#222B3F] text-[11px] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-white">{c.author}: </span>
                        <span className="text-slate-300 break-words">{c.text}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleCommentLike(c.id)}
                        className={`px-2 py-1 rounded-md border text-[10px] font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                          commentLikedByMe
                            ? 'bg-rose-600/25 border-rose-500/60 text-rose-200'
                            : 'bg-[#0D111A] hover:bg-[#1B2235] border-[#263047] text-slate-300'
                        }`}
                        title="Like or unlike this comment"
                      >
                        <Heart
                          className={`w-3 h-3 ${
                            commentLikedByMe ? 'fill-rose-500 text-rose-400' : 'text-rose-400'
                          }`}
                        />
                        <span className="font-mono tabular-nums">{commentLikes.toLocaleString()}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">Be the first to comment on this release.</p>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#202739] bg-[#0E121B] flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F5C542]" />
            <span>Certified Dark Create Package · {safetyMeta.fileSizeLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePlayPreview}
              className="px-3.5 py-2 rounded-lg bg-[#1A2133] hover:bg-[#232D44] border border-[#2C3650] text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 text-cyan-400" />
              <span>Play Runtime Preview</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPlayableApk}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Playable .APK ({safetyMeta.fileSizeLabel})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
