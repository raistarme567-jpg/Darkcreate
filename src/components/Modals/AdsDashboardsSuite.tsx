import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  Clock,
  Code2,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  Gamepad2,
  MousePointerClick,
  Play,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { formatAdLabel, formatTargetTypeLabel, isAdBlockedByAdmin } from '../../services/AdRegistryService';
import {
  MIN_WITHDRAWAL_USD,
  REFERRAL_COMMISSION_RATE,
  REFERRAL_SIGNUP_BONUS_USD,
  calculateCustomCpmAndRevenue,
  computeDailyBreakdownRow,
  computeTotalPlatformEarningsUsd,
  formatCpm,
  formatCtr,
  formatUsd,
  formatWatchDuration,
  generateEmbedAdCodeSnippet,
  summarizeAdMetricsList,
} from '../../services/MonetizationService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import type { AdPerformanceMetrics, AdTrackingSource } from '../../types/platform';

function formatSourceLabel(source: AdTrackingSource): string {
  switch (source) {
    case 'home_hero':
      return 'Home Hero';
    case 'home_partner':
      return 'Home Partner';
    case 'in_app_preview':
      return 'In-App Preview';
    case 'in_app_widget':
      return 'In-App Widget';
    case 'ads_code_embed':
      return 'Ads Code Embed';
    default:
      return 'Ad Slot';
  }
}

function formatTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

/* -------------------------------------------------------------------------- */
/* 1. ADS DASHBOARD (Creator Campaign & Viewer Analytics)                     */
/* -------------------------------------------------------------------------- */
export const AdsDashboardPanel: React.FC = React.memo(() => {
  const platformAds = usePlatformStore((s) => s.platformAds);
  const adStatsById = usePlatformStore((s) => s.adStatsById);
  const adViewerLogs = usePlatformStore((s) => s.adViewerLogs);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const authSession = usePlatformStore((s) => s.authSession);

  const [selectedAdFilter, setSelectedAdFilter] = useState<string>('all');

  const creatorEmail = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
  const creatorAppId = creatorProfile.userAppId || 'DCAPP_PRIMARY01';

  const creatorAdsList = useMemo(() => {
    const ownedAds = platformAds.filter((ad) => {
      if (ad.userAppId === 'DCAPP_SHOWCASE_HOME') return false;
      const sameEmail = Boolean(creatorEmail && ad.creatorEmail.toLowerCase() === creatorEmail);
      const sameAppId = Boolean(creatorAppId && ad.userAppId === creatorAppId);
      return sameEmail || sameAppId;
    });

    const ownedIds = new Set(ownedAds.map((a) => a.adId20));
    const merged: AdPerformanceMetrics[] = ownedAds.map((ad) => {
      const existing = adStatsById[ad.adId20];
      if (existing) return existing;
      return {
        adId20: ad.adId20,
        adName: ad.name,
        creatorEmail: ad.creatorEmail,
        userAppId: ad.userAppId,
        projectId: ad.projectId,
        format: ad.format,
        targetType: ad.targetType,
        isAdsCode: false,
        views: 0,
        impressions: 0,
        watches: 0,
        totalWatchSeconds: 0,
        linkClicks: 0,
        lastViewedAt: ad.createdAt,
      };
    });

    for (const stat of Object.values(adStatsById)) {
      if (ownedIds.has(stat.adId20) || stat.userAppId === 'DCAPP_SHOWCASE_HOME') continue;
      const matchesCreator =
        Boolean(creatorEmail && stat.creatorEmail.toLowerCase() === creatorEmail) ||
        Boolean(creatorAppId && stat.userAppId === creatorAppId);
      if (matchesCreator) {
        merged.push(stat);
      }
    }
    return merged;
  }, [platformAds, adStatsById, creatorEmail, creatorAppId]);

  const scopedViewerLogs = useMemo(() => {
    const ownedAdIds = new Set(creatorAdsList.map((a) => a.adId20));
    return adViewerLogs.filter((entry) => {
      const belongsToCreator =
        ownedAdIds.has(entry.adId20) ||
        entry.userAppId === creatorAppId ||
        (creatorEmail && entry.creatorEmail.toLowerCase() === creatorEmail);
      if (!belongsToCreator) return false;
      if (selectedAdFilter !== 'all' && entry.adId20 !== selectedAdFilter) return false;
      return true;
    });
  }, [adViewerLogs, creatorAdsList, creatorAppId, creatorEmail, selectedAdFilter]);

  const totals = useMemo(() => summarizeAdMetricsList(creatorAdsList), [creatorAdsList]);

  return (
    <div className="space-y-5">
      {/* Scope Banner */}
      <div className="p-3.5 rounded-xl bg-[#090C14] border border-[#232C42] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-4 h-4 text-[#F5C542] shrink-0" />
          <div>
            <div className="font-semibold text-white">
              Creator Ads Dashboard · Live Campaign &amp; Viewer Analytics
            </div>
            <div className="text-[11px] text-slate-400">
              Scoped to profile{' '}
              <span className="text-slate-200 font-medium">
                {creatorEmail || creatorProfile.name || 'Creator'}
              </span>{' '}
              ({creatorAppId})
            </div>
          </div>
        </div>
        <div className="text-[11px] text-slate-400 tabular-nums">
          {creatorAdsList.length} tracked campaigns · {scopedViewerLogs.length} viewer events
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Eye className="w-3 h-3 text-sky-400" />
            <span>Total Views</span>
          </div>
          <div className="text-lg font-bold text-white mt-1 tabular-nums">
            {totals.views.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Activity className="w-3 h-3 text-indigo-400" />
            <span>Impressions</span>
          </div>
          <div className="text-lg font-bold text-white mt-1 tabular-nums">
            {totals.impressions.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Play className="w-3 h-3 text-emerald-400" />
            <span>Watch Count</span>
          </div>
          <div className="text-lg font-bold text-emerald-300 mt-1 tabular-nums">
            {totals.watches.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-400" />
            <span>Watch Time</span>
          </div>
          <div className="text-lg font-bold text-amber-300 mt-1 tabular-nums">
            {formatWatchDuration(totals.totalWatchSeconds)}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card col-span-2 sm:col-span-1">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <MousePointerClick className="w-3 h-3 text-[#F5C542]" />
            <span>Link Clicks</span>
          </div>
          <div className="text-lg font-bold text-[#F5C542] mt-1 tabular-nums">
            {totals.linkClicks.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Per-Ad Performance Breakdown */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-white">Your Uploaded &amp; Active Ads Breakdown</h4>
          {selectedAdFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedAdFilter('all')}
              className="text-[11px] text-cyan-300 hover:underline"
            >
              Show All Ads in Viewer Log
            </button>
          )}
        </div>

        {creatorAdsList.length === 0 ? (
          <div className="p-5 rounded-xl bg-[#0B0E17] border border-dashed border-[#273147] text-center text-slate-400">
            No uploaded ads found on this creator profile yet. Create an ad in{' '}
            <strong>Ads Campaigns</strong> to start tracking views, watch time, and link clicks.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {creatorAdsList.map((stat) => {
              const isFiltered = selectedAdFilter === stat.adId20;
              return (
                <button
                  key={stat.adId20}
                  type="button"
                  onClick={() =>
                    setSelectedAdFilter((cur) => (cur === stat.adId20 ? 'all' : stat.adId20))
                  }
                  className={`text-left p-3.5 rounded-xl border transition-colors perf-card ${
                    isFiltered
                      ? 'bg-[#171E30] border-[#D4AF37]'
                      : 'bg-[#111624] border-[#242D42] hover:border-[#364463]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-white truncate">{stat.adName}</div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {formatAdLabel(stat.format)}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5 truncate">
                    ID: {stat.adId20} · Project: {stat.projectId}
                  </div>
                  <div className="grid grid-cols-4 gap-2 mt-2.5 pt-2.5 border-t border-[#1E2538] text-[11px] tabular-nums">
                    <div>
                      <div className="text-[10px] text-slate-500">Views</div>
                      <div className="font-semibold text-slate-100">{stat.views}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Watches</div>
                      <div className="font-semibold text-emerald-300">{stat.watches}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Duration</div>
                      <div className="font-semibold text-amber-300">
                        {formatWatchDuration(stat.totalWatchSeconds)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Clicks</div>
                      <div className="font-semibold text-[#F5C542]">{stat.linkClicks}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Viewer Log */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-white flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-cyan-400" />
            <span>Viewer Log (Who Viewed, Timestamp, Watch Time &amp; Clicks)</span>
          </h4>
          <span className="text-[11px] text-slate-400 tabular-nums">
            Showing {scopedViewerLogs.length} events
          </span>
        </div>

        {scopedViewerLogs.length === 0 ? (
          <div className="p-5 rounded-xl bg-[#0B0E17] border border-[#232C42] text-center text-slate-400">
            No viewer impressions, watches, or link clicks recorded yet. Live interactions on Home Ads or In-App Play Mode will appear here automatically.
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto gpu-scroll rounded-xl border border-[#232C42] bg-[#0B0E17] divide-y divide-[#1A2133]">
            {scopedViewerLogs.map((log) => (
              <div
                key={log.id}
                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] perf-row"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-white">{log.viewerName}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded border ${
                        log.isGuest
                          ? 'bg-slate-800 border-slate-700 text-slate-300'
                          : 'bg-cyan-500/15 border-cyan-500/35 text-cyan-200'
                      }`}
                    >
                      {log.isGuest ? 'Guest' : 'Signed-In'}
                    </span>
                    <span className="text-slate-400">viewed</span>
                    <span className="font-medium text-[#F5C542] truncate max-w-[180px]">
                      {log.adName}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-2">
                    <span>{formatTimestamp(log.timestamp)}</span>
                    <span>·</span>
                    <span>{formatSourceLabel(log.source)}</span>
                    <span>·</span>
                    <span className="font-mono text-slate-500">{log.viewerId}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                  <span className="px-2 py-0.5 rounded bg-[#141B2D] border border-[#25304A] text-amber-300 font-medium">
                    Watch: {formatWatchDuration(log.watchDurationSec)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border font-semibold ${
                      log.clicked
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-800/70 border-slate-700 text-slate-400'
                    }`}
                  >
                    {log.clicked ? 'Link Clicked' : 'No Click'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

/* -------------------------------------------------------------------------- */
/* 2. ADS CODE DASHBOARD (Placed Ad Code Tracking — Views/Imp/Watch/Clicks)   */
/* -------------------------------------------------------------------------- */
export const AdsCodeDashboardPanel: React.FC = React.memo(() => {
  const showToast = useRuntimeStore((s) => s.showToast);
  const platformAds = usePlatformStore((s) => s.platformAds);
  const registeredAdTargets = usePlatformStore((s) => s.registeredAdTargets);
  const blockedAdRules = usePlatformStore((s) => s.blockedAdRules);
  const adStatsById = usePlatformStore((s) => s.adStatsById);
  const projects = usePlatformStore((s) => s.projects);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const authSession = usePlatformStore((s) => s.authSession);
  const recordAdEvent = usePlatformStore((s) => s.recordAdEvent);

  const [expandedCodeId, setExpandedCodeId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const creatorEmail = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
  const creatorAppId = creatorProfile.userAppId || 'DCAPP_PRIMARY01';

  const placedCodes = useMemo(() => {
    const targetProjectIds = new Set(registeredAdTargets.map((t) => t.projectId));
    const seen = new Set<string>();
    const rows: Array<{
      adId20: string;
      adName: string;
      userAppId: string;
      projectId: string;
      targetName: string;
      targetTypeLabel: string;
      format: AdPerformanceMetrics['format'];
      linkUrl: string;
      status: 'Active' | 'Paused' | 'Blocked';
      views: number;
      impressions: number;
      watches: number;
      totalWatchSeconds: number;
      linkClicks: number;
    }> = [];

    for (const ad of platformAds) {
      if (ad.userAppId === 'DCAPP_SHOWCASE_HOME') continue;
      const matchesUser =
        Boolean(creatorEmail && ad.creatorEmail.toLowerCase() === creatorEmail) ||
        Boolean(creatorAppId && ad.userAppId === creatorAppId);
      if (!matchesUser) continue;

      const target = registeredAdTargets.find((t) => t.projectId === ad.projectId);
      const stats = adStatsById[ad.adId20];
      const isCodePlacement =
        Boolean(target) ||
        targetProjectIds.has(ad.projectId) ||
        Boolean(stats?.isAdsCode);
      if (!isCodePlacement && platformAds.length > 0 && registeredAdTargets.length > 0) {
        // Still allow any creator ad that carries a persistent 20-char Ads Code ID
      }
      const blocked = isAdBlockedByAdmin(ad, blockedAdRules);
      seen.add(ad.adId20);
      rows.push({
        adId20: ad.adId20,
        adName: ad.name,
        userAppId: ad.userAppId,
        projectId: ad.projectId,
        targetName: target?.name || ad.projectId,
        targetTypeLabel: target
          ? formatTargetTypeLabel(target.targetType)
          : formatTargetTypeLabel(ad.targetType),
        format: ad.format || 'banner',
        linkUrl: ad.linkUrl || target?.linkUrl || 'https://darkcreate.netlify.app/',
        status: blocked ? 'Blocked' : ad.active ? 'Active' : 'Paused',
        views: stats?.views ?? 0,
        impressions: stats?.impressions ?? 0,
        watches: stats?.watches ?? 0,
        totalWatchSeconds: stats?.totalWatchSeconds ?? 0,
        linkClicks: stats?.linkClicks ?? 0,
      });
    }

    // Scene Ad Widgets configured in custom code mode
    for (const proj of projects) {
      for (const sc of proj.projectData.scenes) {
        for (const obj of sc.objects) {
          if (obj.type !== 'ad_widget' || !obj.adConfig) continue;
          const cfg = obj.adConfig;
          if (cfg.setupMode !== 'code' && !cfg.adId20) continue;
          const codeId =
            cfg.adId20 ||
            `DC_${proj.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)}_${obj.name
              .replace(/[^a-zA-Z0-9]/g, '')
              .slice(0, 8)}`.toUpperCase();
          if (seen.has(codeId)) continue;
          seen.add(codeId);
          const stats = adStatsById[codeId];
          const blocked = isAdBlockedByAdmin(cfg, blockedAdRules);
          rows.push({
            adId20: codeId,
            adName: cfg.adName || obj.name,
            userAppId: cfg.userAppId || 'DCAPP_PRIMARY01',
            projectId: cfg.projectId || proj.id,
            targetName: proj.appName || proj.gameName,
            targetTypeLabel: 'Embedded Scene Code',
            format: cfg.format || 'banner',
            linkUrl: cfg.linkUrl || 'https://darkcreate.netlify.app/',
            status: blocked ? 'Blocked' : 'Active',
            views: stats?.views ?? 0,
            impressions: stats?.impressions ?? 0,
            watches: stats?.watches ?? 0,
            totalWatchSeconds: stats?.totalWatchSeconds ?? 0,
            linkClicks: stats?.linkClicks ?? 0,
          });
        }
      }
    }

    // Also include external embed stats captured by postMessage for this user
    for (const stat of Object.values(adStatsById)) {
      if (
        seen.has(stat.adId20) ||
        !stat.isAdsCode ||
        stat.userAppId === 'DCAPP_SHOWCASE_HOME'
      )
        continue;
      const matchesUser =
        Boolean(creatorEmail && stat.creatorEmail.toLowerCase() === creatorEmail) ||
        Boolean(creatorAppId && stat.userAppId === creatorAppId);
      if (!matchesUser) continue;
      seen.add(stat.adId20);
      rows.push({
        adId20: stat.adId20,
        adName: stat.adName,
        userAppId: stat.userAppId,
        projectId: stat.projectId,
        targetName: stat.projectId,
        targetTypeLabel: 'External Embed Code',
        format: stat.format || 'banner',
        linkUrl: 'https://darkcreate.netlify.app/',
        status: 'Active',
        views: stat.views,
        impressions: stat.impressions,
        watches: stat.watches,
        totalWatchSeconds: stat.totalWatchSeconds,
        linkClicks: stat.linkClicks,
      });
    }

    return rows;
  }, [
    platformAds,
    registeredAdTargets,
    blockedAdRules,
    adStatsById,
    projects,
    creatorEmail,
    creatorAppId,
  ]);

  const codeTotals = useMemo(
    () =>
      placedCodes.reduce(
        (acc, r) => {
          acc.views += r.views;
          acc.impressions += r.impressions;
          acc.watches += r.watches;
          acc.watchSec += r.totalWatchSeconds;
          acc.clicks += r.linkClicks;
          return acc;
        },
        { views: 0, impressions: 0, watches: 0, watchSec: 0, clicks: 0 }
      ),
    [placedCodes]
  );

  const handleCopySnippet = (snippet: string, key: string) => {
    try {
      navigator.clipboard?.writeText(snippet);
      setCopiedKey(key);
      showToast('Copied embed Ads Code snippet.');
      window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    } catch {
      showToast('Embed Ads Code ready below.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-3.5 rounded-xl bg-[#090C14] border border-[#232C42] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Code2 className="w-4 h-4 text-cyan-400 shrink-0" />
          <div>
            <div className="font-semibold text-white">
              Ads Code Dashboard · Placed Code Impressions, Watches &amp; Clicks
            </div>
            <div className="text-[11px] text-slate-400">
              Tracks every embedded or issued 20-char Ads Code by App ID &amp; Project ID (Views, Impressions, Ad Watches &amp; Link Clicks)
            </div>
          </div>
        </div>
        <span className="text-[11px] text-slate-400 tabular-nums">
          {placedCodes.length} Ads Codes tracked
        </span>
      </div>

      {/* Summary KPIs focused purely on Views, Impressions, Watches, Link Clicks */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Code Views</div>
          <div className="text-lg font-bold text-white mt-1 tabular-nums">
            {codeTotals.views.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Impressions</div>
          <div className="text-lg font-bold text-cyan-300 mt-1 tabular-nums">
            {codeTotals.impressions.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Ad Watches</div>
          <div className="text-lg font-bold text-emerald-300 mt-1 tabular-nums">
            {codeTotals.watches.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Watch Time</div>
          <div className="text-lg font-bold text-amber-300 mt-1 tabular-nums">
            {formatWatchDuration(codeTotals.watchSec)}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card col-span-2 sm:col-span-1">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Link Clicks</div>
          <div className="text-lg font-bold text-[#F5C542] mt-1 tabular-nums">
            {codeTotals.clicks.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Per Ads Code Placement List */}
      {placedCodes.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#0B0E17] border border-dashed border-[#273147] text-center text-slate-400 space-y-1.5">
          <div className="font-semibold text-white">No Ads Codes Issued Yet</div>
          <div className="text-[11px]">
            Go to <strong>Create Ads ID</strong> to register an App or Website and issue a 20-char Ad ID, then embed its code snippet to track live Impressions, Watches, and Link Clicks here.
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {placedCodes.map((row) => {
            const isExpanded = expandedCodeId === row.adId20;
            const snippet = generateEmbedAdCodeSnippet({
              adId20: row.adId20,
              userAppId: row.userAppId,
              projectId: row.projectId,
              format: row.format,
              adName: row.adName,
              linkUrl: row.linkUrl,
            });

            return (
              <div
                key={row.adId20}
                className="p-4 rounded-xl bg-[#111624] border border-[#242D42] space-y-3 perf-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">{row.adName}</span>
                      <span className="text-[10px] text-slate-400">
                        · {row.targetName} ({row.targetTypeLabel})
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          row.status === 'Blocked'
                            ? 'text-rose-300'
                            : row.status === 'Active'
                            ? 'text-emerald-300'
                            : 'text-slate-400'
                        }`}
                      >
                        · {row.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400">
                      <span className="text-[#F5C542]">Code ID: {row.adId20}</span>
                      <span>·</span>
                      <span>App ID: {row.userAppId}</span>
                      <span>·</span>
                      <span>Project: {row.projectId}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCodeId((cur) => (cur === row.adId20 ? null : row.adId20))
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#172033] hover:bg-[#202B44] border border-cyan-500/35 text-cyan-200 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{isExpanded ? 'Hide Code' : 'Embed Code'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={row.status === 'Blocked'}
                      onClick={() => {
                        recordAdEvent({
                          eventType: 'impression',
                          adId20: row.adId20,
                          adName: row.adName,
                          userAppId: row.userAppId,
                          projectId: row.projectId,
                          format: row.format,
                          source: 'ads_code_embed',
                          isAdsCode: true,
                        });
                        showToast(`Recorded Ads Code impression for ${row.adId20}`);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#172033] hover:bg-[#202B44] disabled:opacity-40 border border-[#2B3650] text-slate-200 text-[11px]"
                    >
                      +1 Imp
                    </button>
                    <button
                      type="button"
                      disabled={row.status === 'Blocked'}
                      onClick={() => {
                        recordAdEvent({
                          eventType: 'watch',
                          adId20: row.adId20,
                          adName: row.adName,
                          userAppId: row.userAppId,
                          projectId: row.projectId,
                          format: row.format,
                          source: 'ads_code_embed',
                          watchDurationSec: 5,
                          isAdsCode: true,
                        });
                        showToast(`Recorded 5s ad watch on ${row.adId20}`);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#172033] hover:bg-[#202B44] disabled:opacity-40 border border-[#2B3650] text-emerald-300 text-[11px]"
                    >
                      +5s Watch
                    </button>
                    <button
                      type="button"
                      disabled={row.status === 'Blocked'}
                      onClick={() => {
                        recordAdEvent({
                          eventType: 'click',
                          adId20: row.adId20,
                          adName: row.adName,
                          userAppId: row.userAppId,
                          projectId: row.projectId,
                          format: row.format,
                          source: 'ads_code_embed',
                          isAdsCode: true,
                        });
                        showToast(`Recorded link click on ${row.adId20}`);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/30 disabled:opacity-40 border border-[#D4AF37]/40 text-[#F5C542] text-[11px] font-semibold"
                    >
                      +1 Click
                    </button>
                  </div>
                </div>

                {/* Metrics Strip */}
                <div className="grid grid-cols-5 gap-2 pt-2.5 border-t border-[#1E2538] text-[11px] tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-500">Views</div>
                    <div className="font-semibold text-white">{row.views.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Impressions</div>
                    <div className="font-semibold text-cyan-300">
                      {row.impressions.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Watches</div>
                    <div className="font-semibold text-emerald-300">
                      {row.watches.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Watch Time</div>
                    <div className="font-semibold text-amber-300">
                      {formatWatchDuration(row.totalWatchSeconds)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Link Clicks</div>
                    <div className="font-semibold text-[#F5C542]">
                      {row.linkClicks.toLocaleString()}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-3 rounded-lg bg-[#080B12] border border-[#222B42] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-cyan-300 font-semibold">
                        Copyable HTML/JS Embed Code (Auto-reports via postMessage)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopySnippet(snippet, row.adId20)}
                        className="px-2.5 py-1 rounded bg-[#141B2D] hover:bg-[#1D2640] border border-[#2A3552] text-[11px] text-white flex items-center gap-1"
                      >
                        {copiedKey === row.adId20 ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Snippet</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="text-[10px] font-mono text-slate-300 overflow-x-auto p-2 rounded bg-[#05070B] border border-[#1B2235]">
                      {snippet}
                    </pre>
                    {row.linkUrl && (
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">Target Link: {row.linkUrl}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

/* -------------------------------------------------------------------------- */
/* 3. EARNING DASHBOARD (Ads Code Earning + Date-Wise Games & Apps Earning)   */
/* -------------------------------------------------------------------------- */
export const EarningDashboardPanel: React.FC = React.memo(() => {
  const adStatsById = usePlatformStore((s) => s.adStatsById);
  const dailyGameAppEarnings = usePlatformStore((s) => s.dailyGameAppEarnings);
  const platformAds = usePlatformStore((s) => s.platformAds);
  const registeredAdTargets = usePlatformStore((s) => s.registeredAdTargets);
  const referralState = usePlatformStore((s) => s.referralState);
  const walletDeductedUsd = usePlatformStore((s) => s.walletDeductedUsd);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const authSession = usePlatformStore((s) => s.authSession);

  const setReferralOpen = useRuntimeStore((s) => s.setReferralOpen);
  const setAdsManagerOpen = useRuntimeStore((s) => s.setAdsManagerOpen);
  const setSettingsOpen = useRuntimeStore((s) => s.setSettingsOpen);
  const setSettingsFolder = useRuntimeStore((s) => s.setSettingsFolder);

  const creatorEmail = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
  const creatorAppId = creatorProfile.userAppId || 'DCAPP_PRIMARY01';

  const userOwnedAds = useMemo(
    () =>
      platformAds.filter((ad) => {
        if (ad.userAppId === 'DCAPP_SHOWCASE_HOME') return false;
        const sameEmail = Boolean(creatorEmail && ad.creatorEmail.toLowerCase() === creatorEmail);
        const sameAppId = Boolean(creatorAppId && ad.userAppId === creatorAppId);
        return sameEmail || sameAppId;
      }),
    [platformAds, creatorEmail, creatorAppId]
  );

  const userAdStatsById = useMemo(() => {
    const ownedIds = new Set(userOwnedAds.map((a) => a.adId20));
    const scoped: Record<string, AdPerformanceMetrics> = {};
    for (const [id, stat] of Object.entries(adStatsById)) {
      if (stat.userAppId === 'DCAPP_SHOWCASE_HOME') continue;
      const matchesUser =
        ownedIds.has(id) ||
        Boolean(creatorEmail && stat.creatorEmail.toLowerCase() === creatorEmail) ||
        Boolean(creatorAppId && stat.userAppId === creatorAppId);
      if (matchesUser) {
        scoped[id] = stat;
      }
    }
    return scoped;
  }, [adStatsById, userOwnedAds, creatorEmail, creatorAppId]);

  // Aggregate Ads Code Earning from all Ads Code placements owned by this user
  const adsCodeCalc = useMemo(() => {
    const registeredProjects = new Set(registeredAdTargets.map((t) => t.projectId));
    const platformAdProjectMap = new Map(userOwnedAds.map((a) => [a.adId20, a.projectId]));

    let impressions = 0;
    let clicks = 0;
    for (const stat of Object.values(userAdStatsById)) {
      const pid = stat.projectId || platformAdProjectMap.get(stat.adId20) || '';
      const isCodeStat =
        stat.isAdsCode ||
        registeredProjects.has(pid) ||
        userOwnedAds.some((a) => a.adId20 === stat.adId20);
      if (!isCodeStat) continue;
      impressions += Math.max(0, stat.impressions || 0);
      clicks += Math.max(0, stat.linkClicks || 0);
    }
    return calculateCustomCpmAndRevenue(impressions, clicks);
  }, [userAdStatsById, registeredAdTargets, userOwnedAds]);

  // Date-Wise Games & Apps Breakdown (Newest Date First) — Strictly Downloaders + Playing + In-App Ads
  const dailyRows = useMemo(() => {
    return Object.values(dailyGameAppEarnings)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((entry) => computeDailyBreakdownRow(entry));
  }, [dailyGameAppEarnings]);

  const gamesAppsSummary = useMemo(() => {
    return dailyRows.reduce(
      (acc, r) => {
        acc.downloaders += r.downloaders;
        acc.downloaderRevenue += r.downloaderRevenue;
        acc.activeUsersMax = Math.max(acc.activeUsersMax, r.activeUsers);
        acc.playHours += r.playHours;
        acc.playingRevenue += r.playingRevenue;
        acc.inAppImpressions += r.inAppImpressions;
        acc.inAppClicks += r.inAppClicks;
        acc.inAppRevenue += r.inAppRevenue;
        acc.totalRevenue += r.totalDayRevenue;
        return acc;
      },
      {
        downloaders: 0,
        downloaderRevenue: 0,
        activeUsersMax: 0,
        playHours: 0,
        playingRevenue: 0,
        inAppImpressions: 0,
        inAppClicks: 0,
        inAppRevenue: 0,
        totalRevenue: 0,
      }
    );
  }, [dailyRows]);

  const referralBonusUsd = Math.max(0, Number(referralState?.bonusEarnedUsd) || 0);
  const referralCommissionUsd = Math.max(0, Number(referralState?.commissionEarnedUsd) || 0);
  const referralTotalUsd = referralBonusUsd + referralCommissionUsd;
  const earningsSummary = useMemo(
    () =>
      computeTotalPlatformEarningsUsd({
        adStatsById: userAdStatsById,
        dailyGameAppEarnings,
        platformAds: userOwnedAds,
        registeredAdTargets,
        referralState,
      }),
    [userAdStatsById, dailyGameAppEarnings, userOwnedAds, registeredAdTargets, referralState]
  );
  const combinedTotalRevenue = earningsSummary.grossTotalUsd;
  const safeDeductedUsd = Math.max(0, Number(walletDeductedUsd) || 0);
  const availableBalanceUsd = Math.max(0, combinedTotalRevenue - safeDeductedUsd);

  return (
    <div className="space-y-6">
      {/* Header & Exact Payout Rules Card */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-[#13192B] to-[#0A0E17] border border-[#D4AF37]/35 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/45 flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white">
                Earning Dashboard · Ads Code, Games/Apps &amp; Referral Revenue
              </h4>
              <p className="text-[11px] text-slate-400">
                Real-time payout calculations with strict $100 CPM = $1.00 Revenue rule
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <div className="px-3.5 py-2 rounded-xl bg-[#090C14] border border-emerald-500/35 text-right">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300/90">
                Available Wallet Balance
              </div>
              <div className="text-xl font-bold text-emerald-300">
                {formatUsd(availableBalanceUsd)}
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#090C14] border border-[#D4AF37]/40 text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Total Gross Revenue
              </div>
              <div className="text-xl font-bold text-[#F5C542]">
                {formatUsd(combinedTotalRevenue)}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-white/10 text-[10px] text-slate-300">
          <div className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/5">
            <strong className="text-[#F5C542]">Ads Tier:</strong> 300 Clicks &amp; 0.5% CTR = $0.008 Base CPM
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/5">
            <strong className="text-emerald-300">CPM Payout:</strong> Scales smoothly to $100 CPM = $1.00 Revenue
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/5">
            <strong className="text-cyan-300">Downloaders:</strong> $0.50 Revenue / User (No CPM)
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/5">
            <strong className="text-purple-300">Referral Share:</strong> ${REFERRAL_SIGNUP_BONUS_USD.toFixed(3)} Signup + {(REFERRAL_COMMISSION_RATE * 100).toFixed(2)}% Share
          </div>
        </div>
      </div>

      {/* PART A: ADS CODE EARNING */}
      <section className="p-4 rounded-xl bg-[#0B0E17] border border-[#232C42] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#F5C542]" />
            <h4 className="font-semibold text-white text-sm">
              1. Ads Code Earning (Impressions, Clicks, CTR, CPM &amp; Revenue)
            </h4>
          </div>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
              adsCodeCalc.target100CpmReached
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : adsCodeCalc.entryBenchmarkReached
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            {adsCodeCalc.target100CpmReached
              ? '$100 CPM Target Reached ($1.00/cycle)'
              : adsCodeCalc.entryBenchmarkReached
              ? 'Entry Tier Active ($0.008 -> $100 CPM)'
              : 'Building Toward 300 Clicks & 0.5% CTR'}
          </span>
        </div>

        {/* 5 Core Ads Code Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42]">
            <div className="text-[10px] uppercase text-slate-400">Impressions</div>
            <div className="text-lg font-bold text-white mt-0.5">
              {adsCodeCalc.impressions.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42]">
            <div className="text-[10px] uppercase text-slate-400">Clicks</div>
            <div className="text-lg font-bold text-cyan-300 mt-0.5">
              {adsCodeCalc.clicks.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42]">
            <div className="text-[10px] uppercase text-slate-400">CTR (%)</div>
            <div className="text-lg font-bold text-indigo-300 mt-0.5">
              {formatCtr(adsCodeCalc.ctrPct)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42]">
            <div className="text-[10px] uppercase text-slate-400">CPM ($)</div>
            <div className="text-lg font-bold text-emerald-300 mt-0.5">
              {formatCpm(adsCodeCalc.cpm)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#111624] border border-[#D4AF37]/40 col-span-2 sm:col-span-1">
            <div className="text-[10px] uppercase text-slate-400">Ads Revenue</div>
            <div className="text-lg font-bold text-[#F5C542] mt-0.5">
              {formatUsd(adsCodeCalc.revenue)}
            </div>
          </div>
        </div>

        {/* 4 Tier Benchmark Progress Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] tabular-nums">
          <div className="p-3 rounded-lg bg-[#111624] border border-[#222B40] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">300 Impressions Threshold</span>
              <span className="text-white font-semibold">
                {Math.min(300, adsCodeCalc.impressions)} / 300 ({adsCodeCalc.impressionsProgressPct.toFixed(0)}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#090C14] overflow-hidden">
              <div
                className="h-full bg-cyan-500 transition-all duration-300"
                style={{ width: `${adsCodeCalc.impressionsProgressPct}%` }}
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#111624] border border-[#222B40] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">300 Clicks Benchmark</span>
              <span className="text-white font-semibold">
                {Math.min(300, adsCodeCalc.clicks)} / 300 ({adsCodeCalc.clicksProgressPct.toFixed(0)}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#090C14] overflow-hidden">
              <div
                className="h-full bg-indigo-500 transition-all duration-300"
                style={{ width: `${adsCodeCalc.clicksProgressPct}%` }}
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#111624] border border-[#222B40] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">0.5% CTR Benchmark ($0.008 CPM Start)</span>
              <span className="text-white font-semibold">
                {formatCtr(adsCodeCalc.ctrPct)} / 0.50%
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#090C14] overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${adsCodeCalc.ctrBenchmarkPct}%` }}
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#111624] border border-[#222B40] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">$100 CPM Milestone ($1.00 Revenue)</span>
              <span className="text-[#F5C542] font-semibold">
                {formatCpm(adsCodeCalc.cpm)} / $100.00
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#090C14] overflow-hidden">
              <div
                className="h-full bg-[#D4AF37] transition-all duration-300"
                style={{ width: `${adsCodeCalc.cpmMilestonePct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* PART B: GAMES & APPS EARNING (Date-Wise Breakdown) */}
      <section className="p-4 rounded-xl bg-[#0B0E17] border border-[#232C42] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-emerald-400" />
            <div>
              <h4 className="font-semibold text-white text-sm">
                2. Games &amp; Apps Earning (Date-Wise Breakdown)
              </h4>
              <p className="text-[11px] text-slate-400">
                Tracks published Games &amp; Apps directly by Date across Downloaders, Playing, and In-App Ads
              </p>
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-[10px] text-slate-400 uppercase">Games &amp; Apps Subtotal</div>
            <div className="text-sm font-bold text-emerald-300">
              {formatUsd(gamesAppsSummary.totalRevenue)}
            </div>
          </div>
        </div>

        {/* Games & Apps Summary Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
                <Download className="w-3 h-3 text-cyan-400" />
                <span>Downloaders ($0.50/user · No CPM)</span>
              </div>
              <div className="text-base font-bold text-white mt-0.5">
                {gamesAppsSummary.downloaders.toLocaleString()} users
              </div>
            </div>
            <div className="text-sm font-bold text-cyan-300">
              {formatUsd(gamesAppsSummary.downloaderRevenue)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3 text-purple-400" />
                <span>Playing (50u × 3h = $0.80)</span>
              </div>
              <div className="text-base font-bold text-white mt-0.5">
                {gamesAppsSummary.activeUsersMax} peak · {gamesAppsSummary.playHours.toFixed(2)}h
              </div>
            </div>
            <div className="text-sm font-bold text-purple-300">
              {formatUsd(gamesAppsSummary.playingRevenue)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#F5C542]" />
                <span>In-App Ads ($100 CPM = $1)</span>
              </div>
              <div className="text-base font-bold text-white mt-0.5">
                {gamesAppsSummary.inAppImpressions} imp · {gamesAppsSummary.inAppClicks} clk
              </div>
            </div>
            <div className="text-sm font-bold text-[#F5C542]">
              {formatUsd(gamesAppsSummary.inAppRevenue)}
            </div>
          </div>
        </div>

        {/* Date-Wise Table / Cards */}
        {dailyRows.length === 0 ? (
          <div className="p-5 rounded-xl bg-[#10141F] border border-dashed border-[#273147] text-center text-slate-400 space-y-1">
            <div className="font-semibold text-white">No Date-Wise Activity Recorded Yet ($0.00)</div>
            <div className="text-[11px]">
              Download an APK from Store, play games/apps in Play Mode, or trigger In-App Ads to see daily rows organized by date here.
            </div>
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto gpu-scroll pr-1">
            {dailyRows.map((row) => (
              <div
                key={row.date}
                className="p-3.5 rounded-xl bg-[#111624] border border-[#242D42] space-y-2.5 perf-row tabular-nums"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1E2538]">
                  <div className="flex items-center gap-1.5 font-semibold text-white">
                    <Calendar className="w-3.5 h-3.5 text-[#F5C542]" />
                    <span>{row.date}</span>
                  </div>
                  <div className="text-xs font-bold text-emerald-300">
                    Day Total: {formatUsd(row.totalDayRevenue)}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                  {/* Downloaders */}
                  <div className="p-2.5 rounded-lg bg-[#0B0F1A] border border-[#1E273B]">
                    <div className="text-[10px] text-slate-400 uppercase">
                      Downloaders (No CPM)
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className="text-white font-semibold">
                        {row.downloaders.toLocaleString()} users
                      </span>
                      <span className="text-cyan-300 font-bold">
                        {formatUsd(row.downloaderRevenue)}
                      </span>
                    </div>
                  </div>

                  {/* Playing */}
                  <div className="p-2.5 rounded-lg bg-[#0B0F1A] border border-[#1E273B]">
                    <div className="text-[10px] text-slate-400 uppercase">Playing</div>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className="text-white font-semibold">
                        {row.activeUsers} users · {row.playHours.toFixed(2)}h
                      </span>
                      <span className="text-purple-300 font-bold">
                        {formatUsd(row.playingRevenue)}
                      </span>
                    </div>
                  </div>

                  {/* In-App Ads */}
                  <div className="p-2.5 rounded-lg bg-[#0B0F1A] border border-[#1E273B]">
                    <div className="text-[10px] text-slate-400 uppercase">
                      In-App Ads ({formatCtr(row.inAppCtrPct)} · {formatCpm(row.inAppCpm)} CPM)
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className="text-white font-semibold">
                        {row.inAppImpressions} imp · {row.inAppClicks} clk
                      </span>
                      <span className="text-[#F5C542] font-bold">
                        {formatUsd(row.inAppRevenue)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* PART C: REFERRAL EARNINGS & WALLET PAYOUT ACTIONS */}
      <section className="p-4 rounded-xl bg-[#0B0E17] border border-[#232C42] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-cyan-400" />
            <div>
              <h4 className="font-semibold text-white text-sm">
                3. Referral Earnings (/invite/{referralState?.inviteCode || 'CODE'})
              </h4>
              <p className="text-[11px] text-slate-400">
                ${REFERRAL_SIGNUP_BONUS_USD.toFixed(3)} instant bonus per new invited user + {(REFERRAL_COMMISSION_RATE * 100).toFixed(2)}% ongoing earning share
              </p>
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-[10px] text-slate-400 uppercase">Referral Subtotal</div>
            <div className="text-sm font-bold text-cyan-300">
              {formatUsd(referralTotalUsd)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42]">
            <div className="text-[10px] uppercase text-slate-400">Total Invited Users</div>
            <div className="text-base font-bold text-white mt-0.5">
              {(referralState?.invitedCount ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42]">
            <div className="text-[10px] uppercase text-slate-400">
              Bonus Earned ($0.008 / join)
            </div>
            <div className="text-base font-bold text-emerald-300 mt-0.5">
              {formatUsd(referralBonusUsd)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42]">
            <div className="text-[10px] uppercase text-slate-400">
              Commission Earned (0.01% share)
            </div>
            <div className="text-base font-bold text-[#F5C542] mt-0.5">
              {formatUsd(referralCommissionUsd)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#1E263A]">
          <div className="text-[11px] text-slate-400 tabular-nums">
            Withdrawn / Pending: <span className="text-slate-200 font-semibold">{formatUsd(safeDeductedUsd)}</span> · Available to Withdraw:{' '}
            <span className="text-emerald-300 font-semibold">{formatUsd(availableBalanceUsd)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAdsManagerOpen(false);
                setReferralOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#161E31] hover:bg-[#1E2841] border border-cyan-500/40 text-cyan-200 text-xs font-semibold flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Open Referral Invite</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAdsManagerOpen(false);
                setSettingsFolder('payout');
                setSettingsOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-semibold flex items-center gap-1.5"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Payout &amp; Withdraw (${MIN_WITHDRAWAL_USD} Min)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
});
