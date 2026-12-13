import React from 'react';
import { backendHandshakeStore, ACTION_TIMER_LIMIT_MS } from './BackendHandshakeAndTimerService';
import { getLocalDateKey } from './MonetizationService';

export interface DailyMorningSyncSnapshot {
  dateKey: string;
  scheduleSlot: '05:00_AM' | '06:00_AM' | 'MANUAL_OR_BOOT';
  scheduleWindowLabel: string;
  status: 'idle' | 'syncing' | 'retrying_every_1_min' | 'synced_ready' | 'stopped';
  attemptCount: number;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  nextScheduledCheckAt: string | null;
  nextRetryInSeconds: number;
  dailyAnalyticsSnapshot: {
    dateKey: string;
    activeBuildJobsCount: number;
    totalServerChunksSaved: number;
    exchangeRecordsCount: number;
    handshakeLogsCount: number;
    serverHealthy: boolean;
    refreshedAt: string;
  } | null;
  adminSectionUpdate: {
    verifiedChainPath: string;
    workflowFileName: string;
    adminAppName: string;
    adminPackageId: string;
    morningReadinessStatus: string;
    syncedAt: string;
  } | null;
  lastMessage: string;
}

const MORNING_SYNC_STORAGE_KEY = 'dark_create_morning_sync_state_v1';
const ONE_MINUTE_MS = 60_000; // 1 minute per-attempt timeout & 1 minute retry interval
const MAX_RETRY_ATTEMPTS_PER_CYCLE = 120; // Safe 2-hour cap per cycle to prevent runaway loops

type MorningSyncApplyCallback = (payload: {
  dateKey: string;
  dailyAnalyticsSnapshot: NonNullable<DailyMorningSyncSnapshot['dailyAnalyticsSnapshot']>;
  adminSectionUpdate: NonNullable<DailyMorningSyncSnapshot['adminSectionUpdate']>;
}) => void;

type Listener = () => void;

/**
 * Wraps screen, tab, and modal navigation callbacks in `React.startTransition`
 * so switching screens or tabs is non-blocking, responsive, and never interrupts
 * active 1-minute timers, animations, or background sync loops.
 */
export function navigateSmoothly(navigationCallback: () => void): void {
  try {
    if (typeof React.startTransition === 'function') {
      React.startTransition(() => {
        try {
          navigationCallback();
        } catch {
          // Safe guard inside transition
        }
      });
    } else {
      navigationCallback();
    }
  } catch {
    try {
      navigationCallback();
    } catch {
      // Non-fatal fallback
    }
  }
}

class MorningSyncSchedulerService {
  private state: DailyMorningSyncSnapshot = {
    dateKey: getLocalDateKey(),
    scheduleSlot: '05:00_AM',
    scheduleWindowLabel: '05:00 AM – 06:00 AM Daily Morning Sync',
    status: 'idle',
    attemptCount: 0,
    lastAttemptAt: null,
    lastSuccessAt: null,
    nextScheduledCheckAt: null,
    nextRetryInSeconds: 0,
    dailyAnalyticsSnapshot: null,
    adminSectionUpdate: null,
    lastMessage: 'Daily 5:00 AM / 6:00 AM Morning Sync scheduler armed.',
  };

  private listeners = new Set<Listener>();
  private applyDataCallback: MorningSyncApplyCallback | null = null;
  private scheduleWatcherIntervalId: number | null = null;
  private oneMinuteRetryTimerId: number | null = null;
  private retryCountdownIntervalId: number | null = null;
  private activeAbortController: AbortController | null = null;
  private isAttemptInFlight = false;
  private syncedSlotsByDateKey = new Set<string>();

  constructor() {
    this.hydrateFromStorage();
  }

  private hydrateFromStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(MORNING_SYNC_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<DailyMorningSyncSnapshot> & {
        syncedSlotKeys?: string[];
      };
      if (parsed && typeof parsed === 'object') {
        this.state = {
          ...this.state,
          dateKey: typeof parsed.dateKey === 'string' ? parsed.dateKey : getLocalDateKey(),
          scheduleSlot: parsed.scheduleSlot || '05:00_AM',
          status:
            parsed.status === 'synced_ready' && parsed.dateKey === getLocalDateKey()
              ? 'synced_ready'
              : 'idle',
          attemptCount: typeof parsed.attemptCount === 'number' ? parsed.attemptCount : 0,
          lastAttemptAt: parsed.lastAttemptAt || null,
          lastSuccessAt: parsed.lastSuccessAt || null,
          dailyAnalyticsSnapshot: parsed.dailyAnalyticsSnapshot || null,
          adminSectionUpdate: parsed.adminSectionUpdate || null,
          lastMessage:
            parsed.lastMessage || 'Daily 5:00 AM / 6:00 AM Morning Sync scheduler armed.',
        };
        if (Array.isArray(parsed.syncedSlotKeys)) {
          for (const k of parsed.syncedSlotKeys) {
            if (typeof k === 'string') this.syncedSlotsByDateKey.add(k);
          }
        }
      }
    } catch {
      // Ignore storage parse failure
    }
  }

  private persistToStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      const payload = {
        ...this.state,
        syncedSlotKeys: Array.from(this.syncedSlotsByDateKey).slice(-30),
      };
      window.localStorage.setItem(MORNING_SYNC_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // Ignore listener errors
      }
    }
  }

  public getState(): DailyMorningSyncSnapshot {
    return this.state;
  }

  public registerApplyCallback(cb: MorningSyncApplyCallback): void {
    this.applyDataCallback = cb;
  }

  /**
   * Computes the next 5:00 AM or 6:00 AM local timestamp for display in the UI.
   */
  public computeNextMorningWindowIso(now = new Date()): string {
    const next = new Date(now.getTime());
    const hour = now.getHours();
    if (hour < 5) {
      next.setHours(5, 0, 0, 0);
    } else if (hour === 5) {
      next.setHours(6, 0, 0, 0);
    } else {
      next.setDate(next.getDate() + 1);
      next.setHours(5, 0, 0, 0);
    }
    return next.toISOString();
  }

  /**
   * Starts the daily 5:00 AM / 6:00 AM Morning Sync background watcher.
   * Also performs an initial morning readiness sync if today's morning data hasn't been fetched yet.
   */
  public startDailyMorningSyncScheduler(): void {
    if (typeof window === 'undefined') return;
    if (this.scheduleWatcherIntervalId !== null) return;

    this.state = {
      ...this.state,
      nextScheduledCheckAt: this.computeNextMorningWindowIso(),
    };
    this.notify();

    // Check immediately on boot if we are in the 5:00 AM / 6:00 AM window or haven't synced today yet
    void this.evaluateMorningScheduleAndSyncIfDue();

    // Poll schedule every 30 seconds to catch 5:00 AM and 6:00 AM transitions accurately
    this.scheduleWatcherIntervalId = window.setInterval(() => {
      void this.evaluateMorningScheduleAndSyncIfDue();
    }, 30_000);
  }

  public stopDailyMorningSyncScheduler(): void {
    if (typeof window !== 'undefined') {
      if (this.scheduleWatcherIntervalId !== null) {
        window.clearInterval(this.scheduleWatcherIntervalId);
        this.scheduleWatcherIntervalId = null;
      }
      this.clearOneMinuteRetryTimers();
      if (this.activeAbortController) {
        try {
          this.activeAbortController.abort();
        } catch {
          // Ignore abort error
        }
        this.activeAbortController = null;
      }
    }
  }

  private clearOneMinuteRetryTimers(): void {
    if (typeof window === 'undefined') return;
    if (this.oneMinuteRetryTimerId !== null) {
      window.clearTimeout(this.oneMinuteRetryTimerId);
      this.oneMinuteRetryTimerId = null;
    }
    if (this.retryCountdownIntervalId !== null) {
      window.clearInterval(this.retryCountdownIntervalId);
      this.retryCountdownIntervalId = null;
    }
  }

  public async evaluateMorningScheduleAndSyncIfDue(): Promise<void> {
    try {
      const now = new Date();
      const dateKey = getLocalDateKey(now);
      const hour = now.getHours();

      let targetSlot: '05:00_AM' | '06:00_AM' | 'MANUAL_OR_BOOT' | null = null;
      if (hour === 5) {
        const slotKey5 = `${dateKey}_05:00_AM`;
        if (!this.syncedSlotsByDateKey.has(slotKey5)) {
          targetSlot = '05:00_AM';
        }
      } else if (hour === 6) {
        const slotKey6 = `${dateKey}_06:00_AM`;
        if (!this.syncedSlotsByDateKey.has(slotKey6)) {
          targetSlot = '06:00_AM';
        }
      } else {
        // Ensure at least one daily baseline sync has completed for today
        const dailyBaselineKey = `${dateKey}_DAILY_BASELINE`;
        if (
          !this.syncedSlotsByDateKey.has(dailyBaselineKey) &&
          !this.syncedSlotsByDateKey.has(`${dateKey}_05:00_AM`) &&
          !this.syncedSlotsByDateKey.has(`${dateKey}_06:00_AM`)
        ) {
          targetSlot = 'MANUAL_OR_BOOT';
        }
      }

      if (!targetSlot) return;
      if (this.isAttemptInFlight || this.oneMinuteRetryTimerId !== null) return;

      await this.runMorningSyncCycle({
        dateKey,
        scheduleSlot: targetSlot,
      });
    } catch {
      // Never throw from background schedule evaluator
    }
  }

  /**
   * Executes a Morning Sync attempt waiting up to 1 minute (60,000 ms) for the backend response.
   * - If valid data arrives: applies daily analytics & admin data into their exact UI/state sections,
   *   updates app state smoothly, and stops further retries for that cycle.
   * - If data does not arrive or fails: schedules a retry every 1 minute (60,000 ms) until valid data arrives.
   */
  public async runMorningSyncCycle(options?: {
    dateKey?: string;
    scheduleSlot?: '05:00_AM' | '06:00_AM' | 'MANUAL_OR_BOOT';
    isRetry?: boolean;
  }): Promise<{ ok: boolean; message: string }> {
    if (this.isAttemptInFlight) {
      return { ok: false, message: 'Morning sync attempt already in flight.' };
    }

    const dateKey = options?.dateKey || getLocalDateKey();
    const scheduleSlot = options?.scheduleSlot || this.state.scheduleSlot || '05:00_AM';
    const isRetry = Boolean(options?.isRetry);

    this.clearOneMinuteRetryTimers();
    this.isAttemptInFlight = true;

    const nextAttemptCount = isRetry ? this.state.attemptCount + 1 : 1;
    const nowIso = new Date().toISOString();

    this.state = {
      ...this.state,
      dateKey,
      scheduleSlot,
      status: 'syncing',
      attemptCount: nextAttemptCount,
      lastAttemptAt: nowIso,
      nextRetryInSeconds: 0,
      lastMessage: `Requesting Morning Sync (${scheduleSlot}) from https://darkcreate-b.onrender.com (Attempt #${nextAttemptCount}, waiting up to 1 minute)...`,
    };
    this.persistToStorage();
    this.notify();

    const controller = new AbortController();
    this.activeAbortController = controller;
    const timeoutId =
      typeof window !== 'undefined'
        ? window.setTimeout(() => {
            try {
              controller.abort();
            } catch {
              // Ignore abort error
            }
          }, ACTION_TIMER_LIMIT_MS)
        : null;

    try {
      const url = backendHandshakeStore.resolveApiUrl(
        `/api/morning-sync?dateKey=${encodeURIComponent(dateKey)}&scheduleSlot=${encodeURIComponent(scheduleSlot)}`
      );
      const resp = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-DarkCreate-Handshake': 'Hi',
          'X-DarkCreate-Action': `Daily Morning Sync (${scheduleSlot})`,
        },
        signal: controller.signal,
      });

      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }

      if (!resp.ok) {
        throw new Error(`Backend morning sync returned HTTP ${resp.status}`);
      }

      const data = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
      if (!data || data.ok !== true) {
        throw new Error(
          String(data?.error || 'Morning sync response did not contain valid analytics data.')
        );
      }

      const rawAnalytics = (data.dailyAnalyticsSnapshot || {}) as Record<string, unknown>;
      const rawAdmin = (data.adminSectionUpdate || {}) as Record<string, unknown>;

      const dailyAnalyticsSnapshot: NonNullable<
        DailyMorningSyncSnapshot['dailyAnalyticsSnapshot']
      > = {
        dateKey: String(rawAnalytics.dateKey || dateKey),
        activeBuildJobsCount: Math.max(0, Number(rawAnalytics.activeBuildJobsCount) || 0),
        totalServerChunksSaved: Math.max(0, Number(rawAnalytics.totalServerChunksSaved) || 0),
        exchangeRecordsCount: Math.max(0, Number(rawAnalytics.exchangeRecordsCount) || 0),
        handshakeLogsCount: Math.max(0, Number(rawAnalytics.handshakeLogsCount) || 0),
        serverHealthy: rawAnalytics.serverHealthy !== false,
        refreshedAt: String(rawAnalytics.refreshedAt || new Date().toISOString()),
      };

      const adminSectionUpdate: NonNullable<DailyMorningSyncSnapshot['adminSectionUpdate']> = {
        verifiedChainPath: String(
          rawAdmin.verifiedChainPath ||
            'https://darkcreate.netlify.app/ -> https://darkcreate-b.onrender.com -> Firebase'
        ),
        workflowFileName: String(rawAdmin.workflowFileName || 'build-apk.yml'),
        adminAppName: String(rawAdmin.adminAppName || 'Dark Create Studio'),
        adminPackageId: String(rawAdmin.adminPackageId || 'com.darkcreate.studio'),
        morningReadinessStatus: String(rawAdmin.morningReadinessStatus || 'ready'),
        syncedAt: String(rawAdmin.syncedAt || new Date().toISOString()),
      };

      // Mark slot as synced for today and stop all further retries for this cycle
      if (scheduleSlot === '05:00_AM' || scheduleSlot === '06:00_AM') {
        this.syncedSlotsByDateKey.add(`${dateKey}_${scheduleSlot}`);
      }
      this.syncedSlotsByDateKey.add(`${dateKey}_DAILY_BASELINE`);

      const completedIso = new Date().toISOString();
      const successMsg = `Morning Sync (${scheduleSlot}) verified & applied to Daily Analytics and Admin sections at ${new Date(
        completedIso
      ).toLocaleTimeString()}. Retries stopped for this cycle.`;

      this.state = {
        ...this.state,
        dateKey,
        scheduleSlot,
        status: 'synced_ready',
        lastSuccessAt: completedIso,
        nextScheduledCheckAt: this.computeNextMorningWindowIso(),
        nextRetryInSeconds: 0,
        dailyAnalyticsSnapshot,
        adminSectionUpdate,
        lastMessage: successMsg,
      };
      this.persistToStorage();

      // Apply data into platformStore / UI sections inside a smooth non-blocking transition
      if (this.applyDataCallback) {
        const cb = this.applyDataCallback;
        navigateSmoothly(() => {
          cb({
            dateKey,
            dailyAnalyticsSnapshot,
            adminSectionUpdate,
          });
        });
      }

      backendHandshakeStore.appendFrontendLog({
        actionName: `Daily Morning Sync (${scheduleSlot})`,
        category: 'admin_fetch',
        dispatchedGreeting: 'Hi',
        receivedAck: 'Hi',
        receivedSessionAck: 'Bye',
        handshakeKey: String(data.handshakeKey || 'DC-MRN-OK'),
        elapsedMs: Math.max(1, Date.now() - Date.parse(nowIso)),
        timerLimitSeconds: 60,
        status: 'verified',
        message: successMsg,
      });

      this.notify();
      return { ok: true, message: successMsg };
    } catch (err) {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }

      const errReason =
        err instanceof Error && err.name === 'AbortError'
          ? '1-minute response wait timed out (60s)'
          : err instanceof Error
            ? err.message
            : 'Network unreachable';

      if (nextAttemptCount >= MAX_RETRY_ATTEMPTS_PER_CYCLE) {
        const capMsg = `Morning Sync (${scheduleSlot}) reached max retry cap (${MAX_RETRY_ATTEMPTS_PER_CYCLE} attempts). Will resume on next scheduled window.`;
        this.state = {
          ...this.state,
          status: 'stopped',
          nextRetryInSeconds: 0,
          lastMessage: capMsg,
        };
        this.persistToStorage();
        this.notify();
        return { ok: false, message: capMsg };
      }

      // Schedule next retry in 1 minute (60,000 ms) until valid data arrives
      const retryMsg = `Morning Sync (${scheduleSlot}) attempt #${nextAttemptCount} did not receive data (${errReason}). Retrying automatically in 1 minute (60s)...`;
      this.state = {
        ...this.state,
        status: 'retrying_every_1_min',
        nextRetryInSeconds: 60,
        lastMessage: retryMsg,
      };
      this.persistToStorage();
      this.notify();

      this.scheduleNextOneMinuteRetry(dateKey, scheduleSlot);
      return { ok: false, message: retryMsg };
    } finally {
      this.isAttemptInFlight = false;
      this.activeAbortController = null;
    }
  }

  private scheduleNextOneMinuteRetry(
    dateKey: string,
    scheduleSlot: '05:00_AM' | '06:00_AM' | 'MANUAL_OR_BOOT'
  ): void {
    if (typeof window === 'undefined') return;
    this.clearOneMinuteRetryTimers();

    const retryDeadline = Date.now() + ONE_MINUTE_MS;
    this.retryCountdownIntervalId = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((retryDeadline - Date.now()) / 1000));
      if (this.state.status === 'retrying_every_1_min') {
        this.state = {
          ...this.state,
          nextRetryInSeconds: rem,
        };
        this.notify();
      }
    }, 1000);

    this.oneMinuteRetryTimerId = window.setTimeout(() => {
      this.clearOneMinuteRetryTimers();
      void this.runMorningSyncCycle({
        dateKey,
        scheduleSlot,
        isRetry: true,
      });
    }, ONE_MINUTE_MS);
  }
}

export const morningSyncScheduler = new MorningSyncSchedulerService();
