import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  FolderOpen,
  Heart,
  MessageSquare,
  Package,
  RefreshCw,
  Send,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { downloadCompiledProjectApk } from '../../services/ApkPackageService';
import { pollBackendBuildApkJobStatus } from '../../services/KeystoreAndBuildPipelineService';
import {
  computeAnnualCreatorRecap,
  computeUserOrAppAnalyticsGraphs,
  getSavedDeviceApks,
  markDeviceApkReady,
  sendAppOrApkNotification,
  updateSavedDeviceApkOnPush,
  type AnalyticsTimeframeMode,
  type SavedDeviceApkRecord,
} from '../../services/UploadApkAnalyticsTimerAndRecapService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { PlatformProject } from '../../types/platform';

export const UserMonthlyYearlyAnalyticsGraphsPanel: React.FC<{
  targetUserEmail?: string;
  targetUserAppId?: string;
  userKey?: string;
  userDisplayName?: string;
  isAdminView?: boolean;
  compact?: boolean;
}> = ({ targetUserEmail, targetUserAppId, userKey, compact = false }) => {
  const projects = usePlatformStore((s) => s.projects);
  const storeGames = usePlatformStore((s) => s.storeCatalog);
  const platformAds = usePlatformStore((s) => s.platformAds);
  const resolvedEmail = (targetUserEmail || userKey || '').trim().toLowerCase();
  const totalCreatorNetInr = useMemo(() => {
    const totalUsd = platformAds
      .filter((ad) => {
        if (!resolvedEmail) return false;
        return (
          ad.creatorEmail?.toLowerCase() === resolvedEmail &&
          ad.userAppId !== 'DCAPP_SHOWCASE_HOME'
        );
      })
      .reduce(
        (sum, ad) => sum + ((ad as { earningsUsd?: number }).earningsUsd || 0),
        0
      );
    return Number((totalUsd * 0.6 * 85).toFixed(2));
  }, [platformAds, resolvedEmail]);

  const [timeframe, setTimeframe] = useState<AnalyticsTimeframeMode>('monthly');
  const [selectedMetric, setSelectedMetric] = useState<
    'plays' | 'earnings' | 'likes' | 'downloads'
  >('plays');

  const series = useMemo(
    () =>
      computeUserOrAppAnalyticsGraphs({
        timeframe,
        projects,
        storeGames,
        userEmail: resolvedEmail,
        userAppId: targetUserAppId,
        totalCreatorNetInr,
      }),
    [
      timeframe,
      projects,
      storeGames,
      resolvedEmail,
      targetUserAppId,
      totalCreatorNetInr,
    ]
  );

  const totals = useMemo(() => {
    return series.reduce(
      (acc, pt) => ({
        plays: acc.plays + pt.playsAndActiveUsers,
        earnings: Number((acc.earnings + pt.earningsInr).toFixed(2)),
        likes: acc.likes + pt.likes,
        downloads: acc.downloads + pt.downloads,
      }),
      { plays: 0, earnings: 0, likes: 0, downloads: 0 }
    );
  }, [series]);

  const maxVal = useMemo(() => {
    const vals = series.map((pt) =>
      selectedMetric === 'plays'
        ? pt.playsAndActiveUsers
        : selectedMetric === 'earnings'
        ? pt.earningsInr
        : selectedMetric === 'likes'
        ? pt.likes
        : pt.downloads
    );
    return Math.max(1, ...vals);
  }, [series, selectedMetric]);

  return (
    <div className="p-4 rounded-xl bg-[#0E1320] border border-[#222C42] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs sm:text-sm font-semibold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#F5C542]" />
            <span>
              {timeframe === 'monthly' ? 'Monthly (12-Month)' : 'Yearly (Multi-Year)'} Creator &amp; App Performance Graphs
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Real-time Plays / Active Users, Earnings (₹ INR), Likes &amp; Downloads
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#080B12] p-1 rounded-lg border border-[#1E273B]">
          <button
            type="button"
            onClick={() => setTimeframe('monthly')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              timeframe === 'monthly'
                ? 'bg-[#D4AF37] text-[#090B10]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setTimeframe('yearly')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              timeframe === 'yearly'
                ? 'bg-[#D4AF37] text-[#090B10]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Yearly
          </button>
        </div>
      </div>

      {/* 4 Metric Selector Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => setSelectedMetric('plays')}
          className={`p-3 rounded-xl border text-left transition-all ${
            selectedMetric === 'plays'
              ? 'bg-cyan-500/15 border-cyan-400/60'
              : 'bg-[#090D16] border-[#1E273C] hover:border-slate-600'
          }`}
        >
          <div className="text-[11px] text-slate-400">Plays / Active Users</div>
          <div className="text-base font-bold text-cyan-300 tabular-nums mt-0.5">
            {totals.plays.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedMetric('earnings')}
          className={`p-3 rounded-xl border text-left transition-all ${
            selectedMetric === 'earnings'
              ? 'bg-emerald-500/15 border-emerald-400/60'
              : 'bg-[#090D16] border-[#1E273C] hover:border-slate-600'
          }`}
        >
          <div className="text-[11px] text-slate-400">Creator Earnings</div>
          <div className="text-base font-bold text-emerald-300 tabular-nums mt-0.5">
            ₹{totals.earnings.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedMetric('likes')}
          className={`p-3 rounded-xl border text-left transition-all ${
            selectedMetric === 'likes'
              ? 'bg-rose-500/15 border-rose-400/60'
              : 'bg-[#090D16] border-[#1E273C] hover:border-slate-600'
          }`}
        >
          <div className="text-[11px] text-slate-400">Total Likes</div>
          <div className="text-base font-bold text-rose-300 tabular-nums mt-0.5">
            {totals.likes.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedMetric('downloads')}
          className={`p-3 rounded-xl border text-left transition-all ${
            selectedMetric === 'downloads'
              ? 'bg-amber-500/15 border-amber-400/60'
              : 'bg-[#090D16] border-[#1E273C] hover:border-slate-600'
          }`}
        >
          <div className="text-[11px] text-slate-400">Total Downloads</div>
          <div className="text-base font-bold text-amber-300 tabular-nums mt-0.5">
            {totals.downloads.toLocaleString()}
          </div>
        </button>
      </div>

      {/* Bar Chart Visualization */}
      <div className="p-4 rounded-xl bg-[#080B12] border border-[#1C2539]">
        <div
          className={`grid gap-2 items-end ${
            timeframe === 'monthly' ? 'grid-cols-12' : 'grid-cols-4'
          } ${compact ? 'h-36' : 'h-48'}`}
        >
          {series.map((pt) => {
            const val =
              selectedMetric === 'plays'
                ? pt.playsAndActiveUsers
                : selectedMetric === 'earnings'
                ? pt.earningsInr
                : selectedMetric === 'likes'
                ? pt.likes
                : pt.downloads;
            const heightPct = Math.max(10, Math.min(100, Math.round((val / maxVal) * 100)));
            const barColor =
              selectedMetric === 'plays'
                ? 'from-cyan-500 to-blue-600'
                : selectedMetric === 'earnings'
                ? 'from-emerald-500 to-teal-600'
                : selectedMetric === 'likes'
                ? 'from-rose-500 to-pink-600'
                : 'from-amber-400 to-orange-500';

            return (
              <div
                key={pt.label}
                className="flex flex-col items-center justify-end h-full gap-1.5 group"
              >
                <div className="text-[10px] font-mono text-slate-300 opacity-85 group-hover:opacity-100 tabular-nums">
                  {selectedMetric === 'earnings' ? `₹${val}` : val.toLocaleString()}
                </div>
                <div className="w-full flex-1 flex items-end justify-center bg-[#101624] rounded-lg p-1 overflow-hidden">
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-md bg-gradient-to-t ${barColor} transition-all duration-300`}
                  />
                </div>
                <div className="text-[10px] font-semibold text-slate-400">{pt.label}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const MyUploadAndApkAnalyticsRecapModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isMyUploadAndApkOpen);
  const activeTab = useRuntimeStore((s) => s.myUploadAndApkTab);
  const setMyUploadAndApkOpen = useRuntimeStore((s) => s.setMyUploadAndApkOpen);
  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const projects = usePlatformStore((s) => s.projects);
  const storeGames = usePlatformStore((s) => s.storeCatalog);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorUsers = usePlatformStore((s) => s.creatorUsers);
  const setActiveProjectId = usePlatformStore((s) => s.setActiveProjectId);
  const updateProjectMeta = usePlatformStore((s) => s.updateProjectMeta);
  const saveProjectScenes = usePlatformStore((s) => s.saveProjectScenes);
  const importProject = useSceneStore((s) => s.importProject);

  const [savedApks, setSavedApks] = useState<SavedDeviceApkRecord[]>(() =>
    getSavedDeviceApks()
  );
  const [notifPromptItem, setNotifPromptItem] = useState<{
    id: string;
    appName: string;
    source: 'my_upload' | 'apk';
  } | null>(null);
  const [notifMessage, setNotifMessage] = useState('');

  const userEmail = authSession.email || creatorProfile.email;
  const userAppId = creatorProfile.userAppId;

  const recapData = useMemo(
    () =>
      computeAnnualCreatorRecap({
        year: new Date().getFullYear(),
        projects,
        storeGames,
        creatorUsersCount: creatorUsers.length,
        userEmail,
        userAppId,
      }),
    [projects, storeGames, creatorUsers.length, userEmail, userAppId]
  );

  const currentApks = useMemo(() => {
    const rawList = savedApks.length > 0 ? savedApks : getSavedDeviceApks(projects);
    if (projects.length === 0) return [];
    const projectIds = new Set(projects.map((p) => p.id));
    return rawList.filter((a) => projectIds.has(a.projectId));
  }, [savedApks, projects]);

  if (!isOpen) return null;

  const handleOpenInEditorToEdit = (proj: PlatformProject) => {
    try {
      setActiveProjectId(proj.id);
      if (proj.projectData) {
        importProject(proj.projectData);
      }
      setMyUploadAndApkOpen(false);
      setActiveScreen('studio');
      showToast(`Opened "${proj.appName}" in Studio Editor for editing.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open project in editor.');
    }
  };

  const handlePushUpdateToExistingItem = (proj: PlatformProject) => {
    try {
      const nextVersionCode = (proj.apkVersionCode || 1) + 1;
      const parts = (proj.apkVersionName || '1.0.0').split('.').map((n) => Number(n) || 0);
      const nextVersionName = `${parts[0] || 1}.${parts[1] || 0}.${(parts[2] || 0) + 1}`;
      const activeProjectData = useSceneStore.getState().project;

      updateProjectMeta(proj.id, {
        appName: proj.appName,
        description: proj.description,
      });
      saveProjectScenes(proj.id, activeProjectData);

      const updatedApk = updateSavedDeviceApkOnPush(proj.id);
      setSavedApks(getSavedDeviceApks());

      sendAppOrApkNotification({
        itemId: proj.id,
        itemType: 'my_upload',
        appName: proj.appName,
        title: `App Updated: ${proj.appName} (v${nextVersionName})`,
        message: `Your latest changes have been pushed directly into "${proj.appName}" (Build #${nextVersionCode}).`,
      });

      showToast(
        `Updated "${proj.appName}" to v${
          updatedApk?.versionName || nextVersionName
        } with latest editor changes.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to push update.');
    }
  };

  const handleSendItemNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifPromptItem) return;
    try {
      const msg =
        notifMessage.trim() ||
        `New update & event live in ${notifPromptItem.appName}! Tap to launch now.`;
      sendAppOrApkNotification({
        itemId: notifPromptItem.id,
        itemType: notifPromptItem.source,
        appName: notifPromptItem.appName,
        title: `📢 ${notifPromptItem.appName} Notification`,
        message: msg,
      });
      setNotifPromptItem(null);
      setNotifMessage('');
      showToast(`Notification sent for "${notifPromptItem.appName}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send notification.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-5xl bg-[#0D111A] border border-[#D4AF37]/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#222B3E] bg-[#141A29]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/45 flex items-center justify-center text-[#F5C542]">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                My Upload &amp; APK · Creator Graphs &amp; Annual Recap
              </h2>
              <p className="text-[11px] text-slate-400">
                Manage uploaded apps, saved device APKs, Notification / Edit / Update actions, Monthly/Yearly Graphs &amp; Annual Recap
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMyUploadAndApkOpen(true, 'my_upload')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                activeTab === 'my_upload'
                  ? 'bg-[#D4AF37] text-[#090B10]'
                  : 'bg-[#182032] text-slate-300 hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>My Upload ({projects.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSavedApks(getSavedDeviceApks());
                setMyUploadAndApkOpen(true, 'apk');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                activeTab === 'apk'
                  ? 'bg-[#D4AF37] text-[#090B10]'
                  : 'bg-[#182032] text-slate-300 hover:text-white'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>APK ({currentApks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMyUploadAndApkOpen(true, 'graphs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                activeTab === 'graphs'
                  ? 'bg-[#D4AF37] text-[#090B10]'
                  : 'bg-[#182032] text-slate-300 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Monthly / Yearly Graphs</span>
            </button>
            <button
              type="button"
              onClick={() => setMyUploadAndApkOpen(true, 'recap')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                activeTab === 'recap'
                  ? 'bg-[#D4AF37] text-[#090B10]'
                  : 'bg-[#182032] text-slate-300 hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Annual Recap</span>
            </button>
            <button
              type="button"
              onClick={() => setMyUploadAndApkOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {notifPromptItem && (
            <form
              onSubmit={handleSendItemNotification}
              className="p-3.5 rounded-xl bg-[#161F33] border border-[#D4AF37]/50 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 text-amber-300 font-semibold">
                <Bell className="w-4 h-4" />
                <span>Send Notification for "{notifPromptItem.appName}":</span>
              </div>
              <div className="flex-1 min-w-[220px] flex items-center gap-2">
                <input
                  type="text"
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  placeholder="Write update announcement or event message..."
                  className="flex-1 bg-[#090D16] border border-[#2B3856] rounded-lg px-3 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNotifPromptItem(null)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* TAB 1: MY UPLOAD */}
          {activeTab === 'my_upload' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Part 1: My Upload — Apps Uploaded by You (Likes, Comments, Status &amp; Direct Actions)
                </h3>
                <span className="text-[11px] text-slate-400">
                  {projects.length} Project(s)
                </span>
              </div>

              {projects.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#111726] border border-[#222C42] text-center space-y-1.5">
                  <div className="text-sm font-bold text-white">My Uploads: 0</div>
                  <p className="text-xs text-slate-400">
                    You have 0 uploaded apps or games so far. Create and upload a project to see your live likes, comments, and actions here.
                  </p>
                </div>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {projects.map((proj) => {
                  const matchedStore = storeGames.find(
                    (g) => g.id === proj.publishedStoreId || g.sourceProjectId === proj.id
                  );
                  const likesCount = matchedStore
                    ? (matchedStore.likes || 0) + (matchedStore.adminLikesBoost || 0)
                    : 0;
                  const commentsCount = matchedStore?.comments?.length ?? 0;
                  const statusLabel =
                    proj.isBanned
                      ? 'Banned'
                      : proj.visibility === 'public'
                      ? 'Published in Store (Verified)'
                      : proj.submissionStatus === 'testing'
                      ? 'Pending Review'
                      : 'Saved / Ready to Publish';

                  return (
                    <div
                      key={proj.id}
                      className="p-4 rounded-xl bg-[#111726] border border-[#222C42] flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={proj.logoUrl}
                          alt={proj.appName}
                          className="w-12 h-12 rounded-xl object-cover border border-[#2C3854] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold text-white truncate">
                              {proj.appName}
                            </h4>
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] text-emerald-300 font-semibold shrink-0">
                              v{proj.apkVersionName || '1.0.0'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                            {proj.description}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px]">
                            <span className="text-rose-300 flex items-center gap-1 font-semibold">
                              <Heart className="w-3.5 h-3.5 fill-rose-500/30" />
                              {likesCount.toLocaleString()} Likes
                            </span>
                            <span className="text-cyan-300 flex items-center gap-1 font-semibold">
                              <MessageSquare className="w-3.5 h-3.5" />
                              {commentsCount} Comments
                            </span>
                            <span className="text-amber-300 font-medium">
                              Status: {statusLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 3 Action Buttons: Notification, Edit, Update */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E273C]">
                        <button
                          type="button"
                          onClick={() =>
                            setNotifPromptItem({
                              id: proj.id,
                              appName: proj.appName,
                              source: 'my_upload',
                            })
                          }
                          className="py-1.5 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Notification</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenInEditorToEdit(proj)}
                          className="py-1.5 px-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-200 text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePushUpdateToExistingItem(proj)}
                          className="py-1.5 px-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Update</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: APK (Saved on Device) */}
          {activeTab === 'apk' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Part 2: APK — Apps/Projects Converted into APK &amp; Saved on Device (Compiling &amp; Ready)
                </h3>
                <span className="text-[11px] text-slate-400">
                  {currentApks.length} Tracked APK(s)
                </span>
              </div>

              {currentApks.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#111726] border border-[#222C42] text-center space-y-1.5">
                  <div className="text-sm font-bold text-white">APKs: 0</div>
                  <p className="text-xs text-slate-400">
                    You have 0 compiled APKs so far. Build an APK from any of your projects to track, download, or update it here.
                  </p>
                </div>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {currentApks.map((apk) => {
                  const linkedProj =
                    projects.find((p) => p.id === apk.projectId) || projects[0];
                  const isCompiling = apk.buildStatus === 'compiling';

                  return (
                    <div
                      key={apk.id}
                      className="p-4 rounded-xl bg-[#111726] border border-[#222C42] flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={apk.logoUrl || linkedProj?.logoUrl}
                          alt={apk.appName}
                          className="w-12 h-12 rounded-xl object-cover border border-[#2C3854] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold text-white truncate">
                              {apk.appName}
                            </h4>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 border ${
                                isCompiling
                                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              }`}
                            >
                              {isCompiling
                                ? 'Compiling, will compile shortly...'
                                : `Ready · v${apk.versionName} (#${apk.versionCode})`}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                            {apk.savedDevicePath} · {apk.fileSizeLabel}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                            <span className="text-cyan-300">Category: {apk.category}</span>
                            <span>·</span>
                            {isCompiling ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (apk.jobId) {
                                    await pollBackendBuildApkJobStatus(apk.jobId);
                                  }
                                  markDeviceApkReady(apk.projectId);
                                  setSavedApks(getSavedDeviceApks());
                                  showToast(
                                    `"${apk.appName}" compilation finished — Ready to Download & Edit!`
                                  );
                                }}
                                className="underline text-amber-300 hover:text-amber-200 flex items-center gap-1 font-semibold"
                              >
                                <RefreshCw className="w-3 h-3 animate-spin" />
                                <span>Check Background Build Now</span>
                              </button>
                            ) : (
                              <span className="text-emerald-300 font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{apk.buildStatusLabel}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 4 Action Buttons: Download (alongside Edit), Edit, Update, Notification */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#1E273C]">
                        <button
                          type="button"
                          onClick={() => {
                            if (isCompiling) {
                              markDeviceApkReady(apk.projectId);
                              setSavedApks(getSavedDeviceApks());
                            }
                            if (linkedProj) {
                              downloadCompiledProjectApk(
                                {
                                  projectName: apk.appName,
                                  appName: apk.appName,
                                  packageId: apk.packageId,
                                  versionName: apk.versionName,
                                  versionCode: apk.versionCode,
                                  target: 'android-apk',
                                  withBackend: apk.withBackend,
                                  logoUrl: apk.logoUrl,
                                },
                                linkedProj.projectData
                              );
                              showToast(`Downloaded ${apk.fileName} to device.`);
                            }
                          }}
                          className="py-1.5 px-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => linkedProj && handleOpenInEditorToEdit(linkedProj)}
                          className="py-1.5 px-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-200 text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            linkedProj && handlePushUpdateToExistingItem(linkedProj)
                          }
                          className="py-1.5 px-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Update</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setNotifPromptItem({
                              id: apk.projectId,
                              appName: apk.appName,
                              source: 'apk',
                            })
                          }
                          className="py-1.5 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Notification</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: MONTHLY / YEARLY GRAPHS */}
          {activeTab === 'graphs' && (
            <UserMonthlyYearlyAnalyticsGraphsPanel
              targetUserEmail={userEmail}
              targetUserAppId={userAppId}
            />
          )}

          {/* TAB 4: ANNUAL RECAP */}
          {activeTab === 'recap' && (
            <div className="p-5 rounded-2xl bg-gradient-to-br from-[#131B2E] via-[#0F1523] to-[#1A1429] border border-[#D4AF37]/45 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[#F5C542]">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#F5C542]">
                      {recapData.year} Creator Year-In-Review Recap
                    </div>
                    <h3 className="text-base font-bold text-white">
                      {recapData.highlightHeadline}
                    </h3>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-300">
                  Top Category: {recapData.topCategory}
                </span>
              </div>

              {/* 5 Key Annual Recap Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-xl bg-[#090D16]/90 border border-[#232E47]">
                  <div className="text-[11px] text-slate-400">Apps / Games Built</div>
                  <div className="text-xl font-bold text-white mt-1 tabular-nums">
                    {recapData.totalAppsBuilt}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#090D16]/90 border border-[#232E47]">
                  <div className="text-[11px] text-slate-400">Total Downloads</div>
                  <div className="text-xl font-bold text-amber-300 mt-1 tabular-nums">
                    {recapData.totalDownloads.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#090D16]/90 border border-[#232E47]">
                  <div className="text-[11px] text-slate-400">Total Likes</div>
                  <div className="text-xl font-bold text-rose-300 mt-1 tabular-nums">
                    {recapData.totalLikes.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#090D16]/90 border border-[#232E47]">
                  <div className="text-[11px] text-slate-400">New Users Reached</div>
                  <div className="text-xl font-bold text-cyan-300 mt-1 tabular-nums">
                    {recapData.newUsersJoined.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#090D16]/90 border border-[#232E47]">
                  <div className="text-[11px] text-slate-400">Profile Visits</div>
                  <div className="text-xl font-bold text-emerald-300 mt-1 tabular-nums">
                    {recapData.profileVisits.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Categories Breakdown */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Categories &amp; Types of Apps Built This Year
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {recapData.categoriesBuilt.map((cat) => (
                    <div
                      key={cat.category}
                      className="p-3 rounded-xl bg-[#0B101C] border border-[#222C44] flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{cat.category}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[190px]">
                          {cat.appNames.join(', ')}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-xs font-bold text-[#F5C542]">
                        {cat.count} App{cat.count > 1 ? 's' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
