import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Clock,
  Download,
  Flag,
  RefreshCw,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { usePlatformStore } from '../../store/platformStore';
import type { AcquisitionSourceId, UserReportItem, UserSessionTelemetry } from '../../types/platform';

type KpiDrawerKind =
  | 'players'
  | 'downloaders'
  | 'online'
  | 'returning'
  | 'hours'
  | 'notifications'
  | 'reports'
  | null;

const ONLINE_HEARTBEAT_TTL_MS = 120_000;

interface SourceSliceMeta {
  id: AcquisitionSourceId;
  label: string;
  subtitle: string;
  color: string;
  strokeOutline?: string;
}

const SOURCE_RING_CONFIG: SourceSliceMeta[] = [
  {
    id: 'google_browser',
    label: 'Google (Browser)',
    subtitle: 'Browser search & direct Google referrals',
    color: '#F59E0B',
  },
  {
    id: 'play_store',
    label: 'Play Store',
    subtitle: 'Google Play Store listing installs',
    color: '#16A34A',
  },
  {
    id: 'on_download',
    label: 'On Download',
    subtitle: 'Downloaded directly inside app / website',
    color: '#9333EA',
  },
  {
    id: 'invite',
    label: 'Invite',
    subtitle: 'Joined via /invite referral link',
    color: '#A855F7',
  },
  {
    id: 'unknown_download',
    label: 'Unknown Download',
    subtitle: 'Other or untracked external sources',
    color: '#6B7280',
  },
  {
    id: 'not_now_yet',
    label: 'Not Now Yet',
    subtitle: 'Users who deleted / uninstalled the app',
    color: '#111827',
    strokeOutline: '#374151',
  },
];

function formatDurationHm(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `0h 0m (${secs}s)`;
}

function formatTotalHoursShort(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  return `${hours}h ${mins}m`;
}

export const AdminDashboardPanel: React.FC = React.memo(() => {
  const adminTelemetry = usePlatformStore((s) => s.adminTelemetry);
  const userReports = usePlatformStore((s) => s.userReports);
  const updateReportStatus = usePlatformStore((s) => s.updateReportStatus);
  const syncTelemetryFromStorageSnapshot = usePlatformStore(
    (s) => s.syncTelemetryFromStorageSnapshot
  );

  const [selectedDrawer, setSelectedDrawer] = useState<KpiDrawerKind>(null);
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Re-evaluate live online heartbeat window smoothly every 15s
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const telemetryUsers: UserSessionTelemetry[] = useMemo(() => {
    try {
      return Object.values(adminTelemetry.usersByKey || {}).sort((a, b) =>
        (a.lastSeenAt || '') < (b.lastSeenAt || '') ? 1 : -1
      );
    } catch {
      return [];
    }
  }, [adminTelemetry.usersByKey]);

  const metrics = useMemo(() => {
    let totalPlayers = 0;
    let onlinePlayers = 0;
    let returningPlayers = 0;
    let totalSeconds = 0;
    let totalNotifications = 0;

    try {
      totalPlayers = telemetryUsers.length;
      for (const u of telemetryUsers) {
        if (!u) continue;
        const lastMs = Date.parse(u.lastHeartbeatAt || '');
        const isOnlineNow =
          !u.uninstalled &&
          Boolean(u.isOnline) &&
          Number.isFinite(lastMs) &&
          nowMs - lastMs <= ONLINE_HEARTBEAT_TTL_MS;
        if (isOnlineNow) onlinePlayers += 1;
        if ((u.loginCount || 0) >= 2) returningPlayers += 1;
        if (typeof u.totalSeconds === 'number' && Number.isFinite(u.totalSeconds)) {
          totalSeconds += Math.max(0, u.totalSeconds);
        }
        if (
          typeof u.notificationsReceived === 'number' &&
          Number.isFinite(u.notificationsReceived)
        ) {
          totalNotifications += Math.max(0, u.notificationsReceived);
        }
      }
    } catch {
      // Safe fallback
    }

    const totalDownloaders =
      typeof adminTelemetry.totalDownloads === 'number' &&
      Number.isFinite(adminTelemetry.totalDownloads)
        ? Math.max(0, adminTelemetry.totalDownloads)
        : 0;

    const totalReports = Array.isArray(userReports) ? userReports.length : 0;
    const openReports = Array.isArray(userReports)
      ? userReports.filter((r) => r.status === 'open').length
      : 0;

    return {
      totalPlayers,
      totalDownloaders,
      onlinePlayers,
      returningPlayers,
      totalSeconds,
      totalNotifications,
      totalReports,
      openReports,
    };
  }, [telemetryUsers, adminTelemetry.totalDownloads, userReports, nowMs]);

  const onlineUsersList = useMemo(
    () =>
      telemetryUsers.filter((u) => {
        const lastMs = Date.parse(u.lastHeartbeatAt || '');
        return (
          !u.uninstalled &&
          Boolean(u.isOnline) &&
          Number.isFinite(lastMs) &&
          nowMs - lastMs <= ONLINE_HEARTBEAT_TTL_MS
        );
      }),
    [telemetryUsers, nowMs]
  );

  const returningUsersList = useMemo(
    () => telemetryUsers.filter((u) => (u.loginCount || 0) >= 2),
    [telemetryUsers]
  );

  // Real-time Active Players Graph Geometry (SVG 600x190)
  const chartData = useMemo(() => {
    try {
      const series = Array.isArray(adminTelemetry.activePlayerSeries)
        ? adminTelemetry.activePlayerSeries.slice(-30)
        : [];
      const width = 600;
      const height = 190;
      const padLeft = 38;
      const padRight = 16;
      const padTop = 16;
      const padBottom = 28;
      const innerW = width - padLeft - padRight;
      const innerH = height - padTop - padBottom;

      const peak = series.reduce((m, p) => Math.max(m, p.activePlayers || 0), 0);
      const yMax = Math.max(4, Math.ceil(peak * 1.25));

      const coords = series.map((pt, idx) => {
        const x =
          series.length <= 1
            ? padLeft + innerW / 2
            : padLeft + (idx / Math.max(1, series.length - 1)) * innerW;
        const clampedVal = Math.max(0, pt.activePlayers || 0);
        const y = padTop + innerH - (clampedVal / yMax) * innerH;
        return { ...pt, x, y };
      });

      const linePath =
        coords.length > 0
          ? coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
          : '';

      const areaPath =
        coords.length > 1
          ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
          : '';

      const yTicks = [0, Math.round(yMax * 0.5), yMax].map((val) => ({
        val,
        y: padTop + innerH - (val / yMax) * innerH,
      }));

      return { width, height, padLeft, padBottom, padTop, innerH, coords, linePath, areaPath, yTicks };
    } catch {
      return {
        width: 600,
        height: 190,
        padLeft: 38,
        padBottom: 28,
        padTop: 16,
        innerH: 146,
        coords: [],
        linePath: '',
        areaPath: '',
        yTicks: [
          { val: 0, y: 162 },
          { val: 2, y: 89 },
          { val: 4, y: 16 },
        ],
      };
    }
  }, [adminTelemetry.activePlayerSeries]);

  // "Where Players Come From" Donut Calculation (Zero-Division Guarded)
  const donutMetrics = useMemo(() => {
    try {
      const ds = adminTelemetry.downloadSources || {};
      const counts = SOURCE_RING_CONFIG.map((meta) => ({
        ...meta,
        count:
          typeof ds[meta.id] === 'number' && Number.isFinite(ds[meta.id])
            ? Math.max(0, Math.floor(ds[meta.id]))
            : 0,
      }));
      const total = counts.reduce((sum, item) => sum + item.count, 0);
      const centerDisplayTotal = Math.max(total, metrics.totalDownloaders);

      const radius = 56;
      const circumference = 2 * Math.PI * radius;
      let cumulativeFraction = 0;

      const arcs = counts.map((item) => {
        const fraction = total > 0 ? item.count / total : 0;
        const dashLength = fraction * circumference;
        const dashOffset = -cumulativeFraction * circumference;
        cumulativeFraction += fraction;
        const percent = total > 0 ? (item.count / total) * 100 : 0;
        return {
          ...item,
          fraction,
          dashLength,
          dashOffset,
          percent,
        };
      });

      return { counts, arcs, total, centerDisplayTotal, radius, circumference };
    } catch {
      return {
        counts: SOURCE_RING_CONFIG.map((m) => ({ ...m, count: 0 })),
        arcs: [],
        total: 0,
        centerDisplayTotal: 0,
        radius: 56,
        circumference: 2 * Math.PI * 56,
      };
    }
  }, [adminTelemetry.downloadSources, metrics.totalDownloaders]);

  const kpiCards: {
    id: Exclude<KpiDrawerKind, null>;
    label: string;
    value: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
    accentClass: string;
  }[] = [
    {
      id: 'players',
      label: 'Total Players / Users',
      value: String(metrics.totalPlayers),
      sub: 'Recorded unique users',
      icon: Users,
      accentClass: 'text-sky-400',
    },
    {
      id: 'downloaders',
      label: 'Total Downloaders',
      value: String(metrics.totalDownloaders),
      sub: 'App & APK downloads',
      icon: Download,
      accentClass: 'text-purple-400',
    },
    {
      id: 'online',
      label: 'Online Players',
      value: String(metrics.onlinePlayers),
      sub: 'Active right now',
      icon: Activity,
      accentClass: 'text-emerald-400',
    },
    {
      id: 'returning',
      label: 'Returning Players',
      value: String(metrics.returningPlayers),
      sub: '2+ sessions logged',
      icon: UserCheck,
      accentClass: 'text-cyan-400',
    },
    {
      id: 'hours',
      label: 'Total Hours',
      value: formatTotalHoursShort(metrics.totalSeconds),
      sub: 'Click for user & app breakdown',
      icon: Clock,
      accentClass: 'text-amber-400',
    },
    {
      id: 'notifications',
      label: 'Notifications',
      value: String(metrics.totalNotifications),
      sub: 'Click for per-user counts',
      icon: Bell,
      accentClass: 'text-[#F5C542]',
    },
    {
      id: 'reports',
      label: 'Reports',
      value: String(metrics.totalReports),
      sub: metrics.openReports > 0 ? `${metrics.openReports} open to review` : 'Click to view reports',
      icon: Flag,
      accentClass: 'text-rose-400',
    },
  ];

  const handleToggleDrawer = (id: Exclude<KpiDrawerKind, null>) => {
    setSelectedDrawer((prev) => (prev === id ? null : id));
  };

  const renderDrillDownDrawer = () => {
    if (!selectedDrawer) return null;

    return (
      <div className="rounded-xl bg-[#0B0E16] border border-[#D4AF37]/40 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-[#1D2437] pb-2.5">
          <div className="text-xs font-semibold text-white flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F5C542]" />
            {selectedDrawer === 'hours' && 'Usage Hours Breakdown (Per Player & App/Game)'}
            {selectedDrawer === 'notifications' && 'Notifications Received Per User'}
            {selectedDrawer === 'reports' && `Submitted User & App Reports (${userReports.length})`}
            {selectedDrawer === 'players' && `All Recorded Players / Users (${metrics.totalPlayers})`}
            {selectedDrawer === 'online' && `Currently Online Players (${metrics.onlinePlayers})`}
            {selectedDrawer === 'returning' && `Returning Players (${metrics.returningPlayers})`}
            {selectedDrawer === 'downloaders' && `Acquisition & Download Breakdown (${metrics.totalDownloaders})`}
          </div>
          <button
            type="button"
            onClick={() => setSelectedDrawer(null)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#171E2F]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Total Hours Drill-Down */}
        {selectedDrawer === 'hours' && (
          <div className="space-y-2 max-h-72 overflow-y-auto gpu-scroll">
            {telemetryUsers.length === 0 ? (
              <div className="text-[11px] text-slate-400 py-4 text-center">
                No usage hours recorded yet (0h 0m). Play sessions and active app usage will appear here automatically.
              </div>
            ) : (
              telemetryUsers.map((u) => {
                const apps = Object.entries(u.appOrGameSeconds || {});
                return (
                  <div
                    key={u.userKey}
                    className="p-3 rounded-lg bg-[#07090F] border border-[#1E2538] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {u.displayName}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {u.email || u.userKey}
                        </div>
                      </div>
                      <span className="text-xs font-mono font-semibold text-amber-300 tabular-nums shrink-0">
                        {formatDurationHm(u.totalSeconds)}
                      </span>
                    </div>
                    {apps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#161C2C]">
                        {apps.map(([appName, secs]) => (
                          <span
                            key={appName}
                            className="px-2 py-0.5 rounded bg-[#121726] border border-[#242D44] text-[10px] text-slate-300 tabular-nums"
                          >
                            {appName}: {formatDurationHm(secs)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Notifications Drill-Down */}
        {selectedDrawer === 'notifications' && (
          <div className="space-y-2 max-h-72 overflow-y-auto gpu-scroll">
            {telemetryUsers.length === 0 ? (
              <div className="text-[11px] text-slate-400 py-4 text-center">
                0 notifications recorded across users yet.
              </div>
            ) : (
              telemetryUsers.map((u) => (
                <div
                  key={u.userKey}
                  className="p-2.5 rounded-lg bg-[#07090F] border border-[#1E2538] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{u.displayName}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {u.email || u.userKey}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-[#161D2E] border border-[#2B3752] text-[11px] font-semibold text-[#F5C542] tabular-nums shrink-0">
                    {u.notificationsReceived || 0} received
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Reports Drill-Down */}
        {selectedDrawer === 'reports' && (
          <div className="space-y-2.5 max-h-80 overflow-y-auto gpu-scroll">
            {userReports.length === 0 ? (
              <div className="text-[11px] text-slate-400 py-4 text-center">
                No reports submitted yet (0). Reports submitted from the user menu will appear here in real time.
              </div>
            ) : (
              userReports.map((rep: UserReportItem) => (
                <div
                  key={rep.id}
                  className="p-3 rounded-lg bg-[#07090F] border border-[#222B40] space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            rep.targetType === 'user'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {rep.targetType === 'user' ? 'User Report' : 'App Report'}
                        </span>
                        <span className="text-xs font-semibold text-white">{rep.targetName}</span>
                        <span className="px-2 py-0.5 rounded bg-[#141B2B] text-[10px] text-slate-300">
                          {rep.category}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Reported by: <span className="text-slate-200">{rep.reporterName}</span>{' '}
                        {rep.reporterEmail ? `(${rep.reporterEmail})` : `(${rep.reporterId})`} ·{' '}
                        {new Date(rep.createdAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {(['open', 'reviewed', 'resolved'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateReportStatus(rep.id, st)}
                          className={`px-2 py-1 rounded text-[10px] font-semibold uppercase transition-colors ${
                            rep.status === st
                              ? st === 'resolved'
                                ? 'bg-emerald-600 text-white'
                                : st === 'reviewed'
                                ? 'bg-sky-600 text-white'
                                : 'bg-rose-600 text-white'
                              : 'bg-[#131928] text-slate-400 hover:text-white'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-200 bg-[#0D111B] border border-[#1B2234] rounded-md p-2 leading-relaxed">
                    {rep.reason}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Players / Online / Returning Lists */}
        {(selectedDrawer === 'players' ||
          selectedDrawer === 'online' ||
          selectedDrawer === 'returning') && (
          <div className="space-y-2 max-h-72 overflow-y-auto gpu-scroll">
            {(() => {
              const list =
                selectedDrawer === 'online'
                  ? onlineUsersList
                  : selectedDrawer === 'returning'
                  ? returningUsersList
                  : telemetryUsers;
              if (list.length === 0) {
                return (
                  <div className="text-[11px] text-slate-400 py-4 text-center">
                    0 users in this category right now.
                  </div>
                );
              }
              return list.map((u) => {
                const isLive =
                  !u.uninstalled &&
                  u.isOnline &&
                  nowMs - Date.parse(u.lastHeartbeatAt || '') <= ONLINE_HEARTBEAT_TTL_MS;
                return (
                  <div
                    key={u.userKey}
                    className="p-2.5 rounded-lg bg-[#07090F] border border-[#1E2538] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isLive ? 'bg-emerald-400' : 'bg-slate-600'
                          }`}
                        />
                        <span className="truncate">{u.displayName}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {u.email || u.userKey} · Sessions: {u.loginCount} · Source:{' '}
                        {SOURCE_RING_CONFIG.find((c) => c.id === u.source)?.label || u.source}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-300 tabular-nums">
                      {formatDurationHm(u.totalSeconds)}
                    </span>
                  </div>
                );
              });
            })()}
          </div>
        )}

        {/* Downloaders Source Summary */}
        {selectedDrawer === 'downloaders' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {donutMetrics.counts.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-lg bg-[#07090F] border border-[#1E2538] flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 text-[11px] text-slate-200">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{
                      backgroundColor: c.color,
                      border: c.strokeOutline ? `1px solid ${c.strokeOutline}` : undefined,
                    }}
                  />
                  <span>{c.label}</span>
                </span>
                <span className="font-mono text-xs font-semibold text-white tabular-nums">
                  {c.count}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const inspectedPoint =
    hoveredPointIdx !== null && chartData.coords[hoveredPointIdx]
      ? chartData.coords[hoveredPointIdx]
      : chartData.coords[chartData.coords.length - 1] || null;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-white">Real-Time Platform Admin Dashboard</h4>
          <p className="text-[11px] text-slate-400">
            Live player telemetry, usage hours, notifications, reports &amp; acquisition analytics (strict zero baseline)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            syncTelemetryFromStorageSnapshot();
            setNowMs(Date.now());
          }}
          className="px-3 py-1.5 rounded-lg bg-[#141A29] hover:bg-[#1D253B] border border-[#28334E] text-[11px] font-semibold text-slate-200 flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#F5C542]" />
          <span>Refresh Live Metrics</span>
        </button>
      </div>

      {/* 1. Top 7 Clickable KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const active = selectedDrawer === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleToggleDrawer(card.id)}
              className={`text-left p-3 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                active
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37] shadow-lg'
                  : 'bg-[#0B0E16] border-[#222B3E] hover:border-[#3A4868]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-400 leading-tight">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 shrink-0 ${card.accentClass}`} />
              </div>
              <div>
                <div className="text-lg font-display font-bold text-white tabular-nums">
                  {card.value}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">{card.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Drill-Down Drawer */}
      {renderDrillDownDrawer()}

      {/* 2. Real-Time Active Players Graph & 3. Where Players Come From Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Active Players Line/Area Graph */}
        <div className="lg:col-span-7 rounded-xl bg-[#0B0E16] border border-[#222B3E] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h5 className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-emerald-400" />
                <span>Real-Time Active Players</span>
              </h5>
              <p className="text-[10px] text-slate-400">
                Tracks online player rises and drops live across sessions
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs font-mono font-bold text-emerald-300 tabular-nums">
                {inspectedPoint ? `${inspectedPoint.activePlayers} online` : `${metrics.onlinePlayers} online`}
              </div>
              <div className="text-[10px] text-slate-500">
                {inspectedPoint ? inspectedPoint.label : 'Waiting for live events'}
              </div>
            </div>
          </div>

          <div className="relative w-full">
            {chartData.coords.length === 0 ? (
              <div className="h-44 rounded-lg bg-[#07090F] border border-[#1B2234] flex flex-col items-center justify-center text-center px-4">
                <div className="text-xs font-semibold text-slate-300">
                  0 Active Player History Points
                </div>
                <p className="text-[11px] text-slate-500 mt-1 max-w-xs">
                  The graph plots live rises and drops automatically as players open, log in, or exit the app.
                </p>
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                className="w-full h-44 overflow-visible"
              >
                <defs>
                  <linearGradient id="dcActivePlayersFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.38" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal Y Gridlines & Labels */}
                {chartData.yTicks.map((tick) => (
                  <g key={tick.val}>
                    <line
                      x1={chartData.padLeft}
                      y1={tick.y}
                      x2={chartData.width - 16}
                      y2={tick.y}
                      stroke="#1E273B"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={chartData.padLeft - 8}
                      y={tick.y + 3}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="10"
                    >
                      {tick.val}
                    </text>
                  </g>
                ))}

                {/* Area Fill */}
                {chartData.areaPath && (
                  <path d={chartData.areaPath} fill="url(#dcActivePlayersFill)" />
                )}

                {/* Trend Line */}
                {chartData.linePath && (
                  <path
                    d={chartData.linePath}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Interactive Data Points */}
                {chartData.coords.map((pt, idx) => {
                  const isHovered = hoveredPointIdx === idx;
                  return (
                    <g
                      key={`${pt.timestamp}_${idx}`}
                      onMouseEnter={() => setHoveredPointIdx(idx)}
                      onMouseLeave={() => setHoveredPointIdx(null)}
                      onClick={() => setHoveredPointIdx(idx)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5 : 3.2}
                        fill={isHovered ? '#F5C542' : '#34D399'}
                        stroke="#07090F"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}

                {/* First & Last X Labels */}
                {chartData.coords.length > 0 && (
                  <>
                    <text
                      x={chartData.coords[0].x}
                      y={chartData.height - 6}
                      textAnchor="start"
                      fill="#64748B"
                      fontSize="9.5"
                    >
                      {chartData.coords[0].label}
                    </text>
                    {chartData.coords.length > 1 && (
                      <text
                        x={chartData.coords[chartData.coords.length - 1].x}
                        y={chartData.height - 6}
                        textAnchor="end"
                        fill="#64748B"
                        fontSize="9.5"
                      >
                        {chartData.coords[chartData.coords.length - 1].label}
                      </text>
                    )}
                  </>
                )}
              </svg>
            )}
          </div>
        </div>

        {/* Where Players Come From Donut Chart */}
        <div className="lg:col-span-5 rounded-xl bg-[#0B0E16] border border-[#222B3E] p-4 space-y-3">
          <div>
            <h5 className="text-xs font-semibold text-white">Where Players Come From</h5>
            <p className="text-[10px] text-slate-400">
              Downloads, referral invites, direct installs &amp; uninstalls
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
            {/* Circular Donut Ring */}
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={donutMetrics.radius}
                  fill="none"
                  stroke="#1B2234"
                  strokeWidth="18"
                />
                {donutMetrics.total > 0 &&
                  donutMetrics.arcs.map((arc) => {
                    if (arc.count <= 0 || arc.dashLength <= 0) return null;
                    return (
                      <circle
                        key={arc.id}
                        cx="70"
                        cy="70"
                        r={donutMetrics.radius}
                        fill="none"
                        stroke={arc.id === 'not_now_yet' ? '#111827' : arc.color}
                        strokeWidth="18"
                        strokeDasharray={`${arc.dashLength} ${donutMetrics.circumference}`}
                        strokeDashoffset={arc.dashOffset}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-lg font-display font-bold text-white tabular-nums">
                  {donutMetrics.centerDisplayTotal}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-slate-400">
                  Total Users
                </span>
              </div>
            </div>

            {/* 6 Color-Coded Source Breakdown */}
            <div className="flex-1 w-full space-y-1.5">
              {donutMetrics.counts.map((src) => {
                const pct =
                  donutMetrics.total > 0 ? ((src.count / donutMetrics.total) * 100).toFixed(1) : '0.0';
                return (
                  <div
                    key={src.id}
                    className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-lg bg-[#07090F] border border-[#192032]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: src.color,
                          border: src.strokeOutline ? `1px solid ${src.strokeOutline}` : undefined,
                        }}
                      />
                      <span className="text-slate-200 truncate" title={src.subtitle}>
                        {src.label}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-300 tabular-nums shrink-0">
                      {src.count} <span className="text-slate-500">({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
