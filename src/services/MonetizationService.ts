import type {
  AdPerformanceMetrics,
  DailyGameAppEarningEntry,
  PlatformAdItem,
  RegisteredAdTarget,
  ReferralState,
} from '../types/platform';
import type { AdFormatType } from '../types/scene';

export const REFERRAL_SIGNUP_BONUS_USD = 0.008;
export const REFERRAL_COMMISSION_RATE = 0.0001; // 0.01% ongoing share
export const MIN_WITHDRAWAL_USD = 100;

export interface CpmRevenueResult {
  impressions: number;
  clicks: number;
  ctrPct: number;
  cpm: number;
  revenue: number;
  impressionsProgressPct: number;
  clicksProgressPct: number;
  ctrBenchmarkPct: number;
  cpmMilestonePct: number;
  entryBenchmarkReached: boolean;
  target100CpmReached: boolean;
}

export interface DailyGameAppBreakdown {
  date: string;
  downloaders: number;
  downloaderRevenue: number;
  activeUsers: number;
  playHours: number;
  playingRevenue: number;
  inAppImpressions: number;
  inAppClicks: number;
  inAppCtrPct: number;
  inAppCpm: number;
  inAppRevenue: number;
  totalDayRevenue: number;
}

export function getLocalDateKey(d: Date = new Date()): string {
  try {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function safeNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function calculateCtrPercent(impressions: number, clicks: number): number {
  try {
    const imp = Math.max(0, safeNum(impressions));
    const clk = Math.max(0, safeNum(clicks));
    if (imp <= 0 || clk <= 0) return 0;
    const raw = (clk / imp) * 100;
    if (!Number.isFinite(raw)) return 0;
    return Math.min(100, Math.max(0, raw));
  } catch {
    return 0;
  }
}

/**
 * Custom Dark Create CPM & Revenue Curve:
 * - Zero-division guarded: 0 impressions or 0 clicks cleanly yields CTR 0%, CPM $0.000, Revenue $0.000.
 * - Entry tier: 300 Clicks & 0.5% CTR benchmark starts at $0.008 CPM.
 * - Scales smoothly up to $100.000 CPM.
 * - Exact Revenue rule: $100 CPM = $1.000 Revenue (never $1,000).
 */
export function calculateCustomCpmAndRevenue(
  impressions: number,
  clicks: number
): CpmRevenueResult {
  try {
    const safeImp = Math.max(0, Math.floor(safeNum(impressions)));
    const safeClk = Math.max(0, Math.floor(safeNum(clicks)));
    const impressionsProgressPct = Math.min(100, (safeImp / 300) * 100);
    const clicksProgressPct = Math.min(100, (safeClk / 300) * 100);

    if (safeImp <= 0 || safeClk <= 0) {
      return {
        impressions: safeImp,
        clicks: safeClk,
        ctrPct: 0,
        cpm: 0,
        revenue: 0,
        impressionsProgressPct,
        clicksProgressPct,
        ctrBenchmarkPct: 0,
        cpmMilestonePct: 0,
        entryBenchmarkReached: false,
        target100CpmReached: false,
      };
    }

    const ctrPct = calculateCtrPercent(safeImp, safeClk);
    const clickRatio = safeClk / 300;
    const ctrRatio = ctrPct / 0.5;
    const benchmarkUnits = clickRatio * ctrRatio;
    const entryBenchmarkReached = safeClk >= 300 && ctrPct >= 0.5;

    let cpm = 0;
    let revenue = 0;

    if (!entryBenchmarkReached) {
      const entryProgress = Math.min(1, clickRatio) * Math.min(1, ctrRatio);
      cpm = 0.008 * entryProgress;
      revenue = cpm / 100;
    } else {
      const scaleFraction = Math.min(1, Math.max(0, (benchmarkUnits - 1) / 199));
      cpm = 0.008 + scaleFraction * (100 - 0.008);
      revenue = benchmarkUnits > 200 ? benchmarkUnits / 200 : cpm / 100;
    }

    if (!Number.isFinite(cpm)) cpm = 0;
    if (!Number.isFinite(revenue)) revenue = 0;

    return {
      impressions: safeImp,
      clicks: safeClk,
      ctrPct,
      cpm: Math.min(100, Math.max(0, cpm)),
      revenue: Math.max(0, revenue),
      impressionsProgressPct,
      clicksProgressPct,
      ctrBenchmarkPct: Math.min(100, (ctrPct / 0.5) * 100),
      cpmMilestonePct: Math.min(100, (cpm / 100) * 100),
      entryBenchmarkReached,
      target100CpmReached: cpm >= 99.999,
    };
  } catch {
    return {
      impressions: 0,
      clicks: 0,
      ctrPct: 0,
      cpm: 0,
      revenue: 0,
      impressionsProgressPct: 0,
      clicksProgressPct: 0,
      ctrBenchmarkPct: 0,
      cpmMilestonePct: 0,
      entryBenchmarkReached: false,
      target100CpmReached: false,
    };
  }
}

/**
 * Downloaders Earning:
 * $0.50 Revenue per Downloader (strictly no CPM calculation).
 */
export function calculateDownloaderRevenue(downloaders: number): number {
  try {
    const count = Math.max(0, Math.floor(safeNum(downloaders)));
    const rev = count * 0.5;
    return Number.isFinite(rev) ? rev : 0;
  } catch {
    return 0;
  }
}

/**
 * Playing Earning:
 * Tracks active users and play hours directly from downloaded/played apps & games.
 * Benchmark: 50 users playing continuously for 3 hours (150 user-hours) => $0.80 Revenue.
 */
export function calculatePlayingRevenue(activeUsers: number, playHours: number): number {
  try {
    const users = Math.max(0, safeNum(activeUsers));
    const hours = Math.max(0, safeNum(playHours));
    if (users <= 0 || hours <= 0) return 0;
    const userHours = users * hours;
    const rev = (userHours / 150) * 0.8;
    return Number.isFinite(rev) ? rev : 0;
  } catch {
    return 0;
  }
}

export function computeDailyBreakdownRow(
  entry: DailyGameAppEarningEntry
): DailyGameAppBreakdown {
  try {
    const downloaders = Math.max(0, Math.floor(safeNum(entry.downloaders)));
    const downloaderRevenue = calculateDownloaderRevenue(downloaders);

    const activeUsers = Math.max(
      0,
      Math.floor(safeNum(entry.activeUsersCount || entry.activePlayers?.length || 0))
    );
    const playHours = Math.max(0, safeNum(entry.playSeconds) / 3600);
    const playingRevenue = calculatePlayingRevenue(activeUsers, playHours);

    const inApp = calculateCustomCpmAndRevenue(
      entry.inAppImpressions,
      entry.inAppClicks
    );

    const totalDayRevenue = downloaderRevenue + playingRevenue + inApp.revenue;

    return {
      date: entry.date,
      downloaders,
      downloaderRevenue,
      activeUsers,
      playHours,
      playingRevenue,
      inAppImpressions: inApp.impressions,
      inAppClicks: inApp.clicks,
      inAppCtrPct: inApp.ctrPct,
      inAppCpm: inApp.cpm,
      inAppRevenue: inApp.revenue,
      totalDayRevenue: Number.isFinite(totalDayRevenue) ? totalDayRevenue : 0,
    };
  } catch {
    return {
      date: entry?.date || getLocalDateKey(),
      downloaders: 0,
      downloaderRevenue: 0,
      activeUsers: 0,
      playHours: 0,
      playingRevenue: 0,
      inAppImpressions: 0,
      inAppClicks: 0,
      inAppCtrPct: 0,
      inAppCpm: 0,
      inAppRevenue: 0,
      totalDayRevenue: 0,
    };
  }
}

export function summarizeAdMetricsList(list: AdPerformanceMetrics[]): {
  views: number;
  impressions: number;
  watches: number;
  totalWatchSeconds: number;
  linkClicks: number;
} {
  return list.reduce(
    (acc, item) => {
      acc.views += Math.max(0, safeNum(item.views));
      acc.impressions += Math.max(0, safeNum(item.impressions));
      acc.watches += Math.max(0, safeNum(item.watches));
      acc.totalWatchSeconds += Math.max(0, safeNum(item.totalWatchSeconds));
      acc.linkClicks += Math.max(0, safeNum(item.linkClicks));
      return acc;
    },
    { views: 0, impressions: 0, watches: 0, totalWatchSeconds: 0, linkClicks: 0 }
  );
}

export function formatUsd(amount: number): string {
  const safe = safeNum(amount);
  if (safe === 0) return '$0.00';
  if (safe < 0.01) return `$${safe.toFixed(4)}`;
  return `$${safe.toFixed(2)}`;
}

export function calculateReferralCommission(memberEarningsUsd: number): number {
  try {
    const earned = Math.max(0, safeNum(memberEarningsUsd));
    const share = earned * REFERRAL_COMMISSION_RATE;
    return Number.isFinite(share) ? share : 0;
  } catch {
    return 0;
  }
}

export function buildInviteLinkUrl(inviteCode: string): string {
  try {
    const clean = (inviteCode || '').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase() || 'CREATOR';
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin.replace(/\/+$/, '')
        : 'https://darkcreate.netlify.app/';
    return `${origin}/invite/${clean}`;
  } catch {
    return 'https://darkcreate.netlify.app/invite/CREATOR';
  }
}

export function computeTotalPlatformEarningsUsd(input: {
  adStatsById: Record<string, AdPerformanceMetrics>;
  dailyGameAppEarnings: Record<string, DailyGameAppEarningEntry>;
  platformAds: PlatformAdItem[];
  registeredAdTargets: RegisteredAdTarget[];
  referralState?: ReferralState;
}): {
  adsCodeRevenue: number;
  gamesAppsRevenue: number;
  referralBonusUsd: number;
  referralCommissionUsd: number;
  referralTotalUsd: number;
  grossTotalUsd: number;
} {
  try {
    const registeredProjects = new Set((input.registeredAdTargets || []).map((t) => t.projectId));
    const platformAdProjectMap = new Map((input.platformAds || []).map((a) => [a.adId20, a.projectId]));

    let impressions = 0;
    let clicks = 0;
    for (const stat of Object.values(input.adStatsById || {})) {
      const pid = stat.projectId || platformAdProjectMap.get(stat.adId20) || '';
      const isCodeStat =
        stat.isAdsCode ||
        registeredProjects.has(pid) ||
        (input.platformAds || []).some((a) => a.adId20 === stat.adId20);
      if (!isCodeStat) continue;
      impressions += Math.max(0, safeNum(stat.impressions));
      clicks += Math.max(0, safeNum(stat.linkClicks));
    }
    const adsCodeRevenue = calculateCustomCpmAndRevenue(impressions, clicks).revenue;

    let gamesAppsRevenue = 0;
    for (const entry of Object.values(input.dailyGameAppEarnings || {})) {
      gamesAppsRevenue += computeDailyBreakdownRow(entry).totalDayRevenue;
    }

    const referralBonusUsd = safeNum(input.referralState?.bonusEarnedUsd);
    const referralCommissionUsd = safeNum(input.referralState?.commissionEarnedUsd);
    const referralTotalUsd = referralBonusUsd + referralCommissionUsd;
    const grossTotalUsd = adsCodeRevenue + gamesAppsRevenue + referralTotalUsd;

    return {
      adsCodeRevenue,
      gamesAppsRevenue,
      referralBonusUsd,
      referralCommissionUsd,
      referralTotalUsd,
      grossTotalUsd: Number.isFinite(grossTotalUsd) ? grossTotalUsd : 0,
    };
  } catch {
    return {
      adsCodeRevenue: 0,
      gamesAppsRevenue: 0,
      referralBonusUsd: 0,
      referralCommissionUsd: 0,
      referralTotalUsd: 0,
      grossTotalUsd: 0,
    };
  }
}

export function formatCpm(amount: number): string {
  const safe = safeNum(amount);
  if (safe === 0) return '$0.000';
  if (safe < 1) return `$${safe.toFixed(3)}`;
  return `$${safe.toFixed(2)}`;
}

export function formatCtr(ctrPct: number): string {
  const safe = Math.min(100, safeNum(ctrPct));
  return `${safe.toFixed(2)}%`;
}

export function formatWatchDuration(seconds: number): string {
  const s = Math.max(0, safeNum(seconds));
  if (s < 60) return `${s.toFixed(1)}s`;
  const mins = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  if (mins < 60) return `${mins}m ${rem}s`;
  const hrs = Math.floor(mins / 60);
  const remMin = mins % 60;
  return `${hrs}h ${remMin}m`;
}

export function generateEmbedAdCodeSnippet(params: {
  adId20: string;
  userAppId: string;
  projectId: string;
  format?: AdFormatType;
  adName?: string;
  linkUrl?: string;
}): string {
  const adId = params.adId20.replace(/[^a-zA-Z0-9_-]/g, '');
  const appId = params.userAppId.replace(/[^a-zA-Z0-9_-]/g, '');
  const projId = params.projectId.replace(/[^a-zA-Z0-9_-]/g, '');
  const fmt = (params.format || 'banner').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeTitle = (params.adName || 'Dark Create Ad').replace(/[<>"'&]/g, '');
  const safeHref = /^https?:\/\//i.test(params.linkUrl || '')
    ? params.linkUrl!.replace(/"/g, '%22')
    : 'https://darkcreate.netlify.app/';

  return `<div class="darkcreate-ad-slot" data-dc-ad-id="${adId}" data-dc-app-id="${appId}" data-dc-project-id="${projId}" data-dc-format="${fmt}">
  <a href="${safeHref}" target="_blank" rel="noopener noreferrer" onclick="window.parent.postMessage({type:'DARK_CREATE_AD_EVENT',eventType:'click',adId20:'${adId}',userAppId:'${appId}',projectId:'${projId}'},'*')">
    ${safeTitle}
  </a>
</div>`;
}
