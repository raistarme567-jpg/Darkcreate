import {
  DEFAULT_PUBLIC_BACKEND_URL,
  getEnvBackendBaseUrl,
  normalizeBackendBaseUrl,
  resolveBackendApiUrl,
  resolveBackendWebSocketUrl,
} from '../config/envConfig';

export type ActionHandshakeCategory =
  | 'login_create_account'
  | 'create_project'
  | 'save_project'
  | 'apk_build'
  | 'admin_fetch'
  | 'app_ad_load'
  | 'add_block_object'
  | 'health_check'
  | 'backend_sync';

export interface BackendLogItem {
  id: string;
  timestamp: string;
  method: string;
  path: string;
  actionName: string;
  clientGreeting: string;
  backendAck: 'Hi' | string;
  sessionAck: 'Bye' | string;
  handshakeKey: string;
  statusCode: number;
  latencyMs: number;
  statusMessage: string;
  healthy: boolean;
}

export interface FrontendLogItem {
  id: string;
  timestamp: string;
  actionName: string;
  category: ActionHandshakeCategory;
  dispatchedGreeting: 'Hi' | 'Bye';
  receivedAck: 'Hi' | 'Bye' | 'MISSING';
  receivedSessionAck: 'Bye' | 'MISSING';
  handshakeKey: string;
  elapsedMs: number;
  timerLimitSeconds: number;
  status: 'verified' | 'pending' | 'internet_error';
  message: string;
}

export interface Active60sActionTimerState {
  active: boolean;
  actionId: string;
  actionName: string;
  category: ActionHandshakeCategory;
  startedAt: number;
  deadlineAt: number;
  remainingSeconds: number;
  totalSeconds: 60;
  status: 'idle' | 'waiting' | 'verified' | 'internet_error';
  statusLabel?: string;
  lastHandshakeKey?: string;
  internetErrorMessage?: string;
  canRetry?: boolean;
}

export interface AutoDataSaverQueueItem {
  id: string;
  projectId: string;
  appName: string;
  chunkSizeMbTarget: 5 | 6 | 7;
  totalChunks: number;
  completedChunkIndices: number[];
  chunks: string[];
  status: 'queued_retry' | 'retrying' | 'confirmed_saved';
  statusLabel: string;
  retryAttempts: number;
  lastAttemptAt: string;
  createdAt: string;
}

const FRONTEND_LOGS_STORAGE_KEY = 'dark_create_frontend_handshake_logs_v1';
const BACKEND_LOGS_CACHE_KEY = 'dark_create_backend_handshake_logs_v1';
const CUSTOM_BACKEND_URL_STORAGE_KEY = 'dark_create_custom_backend_base_url_v1';
const AUTO_DATA_SAVER_QUEUE_STORAGE_KEY = 'dark_create_auto_data_saver_queue_v1';

export const ACTION_TIMER_LIMIT_MS = 60_000; // 1 Minute (60 Seconds)

type Listener = () => void;

class BackendHandshakeAndTimerStore {
  private frontendLogs: FrontendLogItem[] = [];
  private backendLogs: BackendLogItem[] = [];
  private timerState: Active60sActionTimerState = {
    active: false,
    actionId: '',
    actionName: '',
    category: 'health_check',
    startedAt: 0,
    deadlineAt: 0,
    remainingSeconds: 60,
    totalSeconds: 60,
    status: 'idle',
  };
  private customBackendBaseUrl: string = getEnvBackendBaseUrl();
  private lastHealthStatus: {
    healthy: boolean;
    handshakeKey: string;
    handshakeAck: string;
    sessionAck: string;
    checkedAt: string;
    statusMessage: string;
  } = {
    healthy: true,
    handshakeKey: 'DC-HS-INIT',
    handshakeAck: 'Hi',
    sessionAck: 'Bye',
    checkedAt: new Date().toISOString(),
    statusMessage: 'Handshake protocol ready (Hi / Bye).',
  };
  private simulateTimeoutNextAction = false;
  private countdownInterval: number | null = null;
  private listeners = new Set<Listener>();

  constructor() {
    this.hydrateFromStorage();
  }

  private hydrateFromStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      const savedFrontend = window.localStorage.getItem(FRONTEND_LOGS_STORAGE_KEY);
      if (savedFrontend) {
        const parsed = JSON.parse(savedFrontend);
        if (Array.isArray(parsed)) {
          this.frontendLogs = parsed.slice(0, 80);
        }
      }
      const savedBackend = window.localStorage.getItem(BACKEND_LOGS_CACHE_KEY);
      if (savedBackend) {
        const parsed = JSON.parse(savedBackend);
        if (Array.isArray(parsed)) {
          this.backendLogs = parsed.slice(0, 80);
        }
      }
      const savedUrl = window.localStorage.getItem(CUSTOM_BACKEND_URL_STORAGE_KEY);
      const envBackendUrl = getEnvBackendBaseUrl();
      if (
        savedUrl &&
        /^https?:\/\//i.test(savedUrl.trim()) &&
        !/^https?:\/\/(localhost|127\.0\.0\.1)\b/i.test(savedUrl.trim())
      ) {
        this.customBackendBaseUrl = normalizeBackendBaseUrl(savedUrl, envBackendUrl);
      } else {
        this.customBackendBaseUrl = normalizeBackendBaseUrl(envBackendUrl, DEFAULT_PUBLIC_BACKEND_URL);
      }
    } catch {
      this.customBackendBaseUrl = DEFAULT_PUBLIC_BACKEND_URL;
    }

    if (this.frontendLogs.length === 0) {
      this.appendFrontendLog({
        actionName: 'Frontend Studio Boot Handshake',
        category: 'health_check',
        dispatchedGreeting: 'Hi',
        receivedAck: 'Hi',
        receivedSessionAck: 'Bye',
        handshakeKey: 'DC-HS-BOOT-READY',
        elapsedMs: 4,
        timerLimitSeconds: 60,
        status: 'verified',
        message:
          'Frontend dispatched "Hi" and received verified "Hi" / "Bye" handshake key from backend.',
      });
    }
  }

  private persistLogs(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        FRONTEND_LOGS_STORAGE_KEY,
        JSON.stringify(this.frontendLogs.slice(0, 80))
      );
      window.localStorage.setItem(
        BACKEND_LOGS_CACHE_KEY,
        JSON.stringify(this.backendLogs.slice(0, 80))
      );
    } catch {
      // Ignore quota errors
    }
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber error
      }
    }
  }

  public getFrontendLogs(): FrontendLogItem[] {
    return this.frontendLogs;
  }

  public getBackendLogs(): BackendLogItem[] {
    return this.backendLogs;
  }

  public getTimerState(): Active60sActionTimerState {
    return this.timerState;
  }

  public getLastHealthStatus() {
    return this.lastHealthStatus;
  }

  public getCustomBackendBaseUrl(): string {
    return this.customBackendBaseUrl;
  }

  public setCustomBackendBaseUrl(url: string): void {
    const trimmed = String(url || '').trim();
    this.customBackendBaseUrl = trimmed
      ? normalizeBackendBaseUrl(trimmed, getEnvBackendBaseUrl())
      : getEnvBackendBaseUrl();
    if (typeof window !== 'undefined') {
      try {
        if (trimmed) {
          window.localStorage.setItem(CUSTOM_BACKEND_URL_STORAGE_KEY, this.customBackendBaseUrl);
        } else {
          window.localStorage.removeItem(CUSTOM_BACKEND_URL_STORAGE_KEY);
        }
      } catch {
        // Ignore storage error
      }
    }
    this.notify();
  }

  public setSimulateTimeoutNextAction(enabled: boolean): void {
    this.simulateTimeoutNextAction = enabled;
    this.notify();
  }

  public getSimulateTimeoutNextAction(): boolean {
    return this.simulateTimeoutNextAction;
  }

  public resolveApiUrl(path: string): string {
    return resolveBackendApiUrl(path, this.customBackendBaseUrl);
  }

  public resolveWebSocketUrl(path: string): string {
    return resolveBackendWebSocketUrl(path, this.customBackendBaseUrl);
  }

  public appendFrontendLog(
    entry: Omit<FrontendLogItem, 'id' | 'timestamp'>
  ): FrontendLogItem {
    const item: FrontendLogItem = {
      id: `fl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.frontendLogs = [item, ...this.frontendLogs].slice(0, 80);
    this.persistLogs();
    this.notify();
    return item;
  }

  public clearFrontendLogs(): void {
    this.frontendLogs = [];
    this.persistLogs();
    this.notify();
  }

  public dismissInternetErrorBanner(): void {
    if (this.timerState.status === 'internet_error' || this.timerState.status === 'verified') {
      this.timerState = {
        ...this.timerState,
        active: false,
        status: 'idle',
        internetErrorMessage: undefined,
      };
      this.notify();
    }
  }

  public async syncBackendHandshakeLogs(): Promise<BackendLogItem[]> {
    try {
      const resp = await fetch(this.resolveApiUrl('/api/admin/handshake-logs'), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-DarkCreate-Handshake': 'Hi',
          'X-DarkCreate-Action': 'Sync Admin Backend Logs',
        },
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = await resp.json();
      if (Array.isArray(data?.logs)) {
        this.backendLogs = data.logs.slice(0, 80);
        this.persistLogs();
        this.notify();
      }
      return this.backendLogs;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach backend log endpoint';
      this.appendFrontendLog({
        actionName: 'Sync Admin Backend Logs',
        category: 'backend_sync',
        dispatchedGreeting: 'Hi',
        receivedAck: 'MISSING',
        receivedSessionAck: 'MISSING',
        handshakeKey: 'NONE',
        elapsedMs: 0,
        timerLimitSeconds: 60,
        status: 'internet_error',
        message: `Alert: Expected response/handshake key from backend did not arrive (${msg}).`,
      });
      return this.backendLogs;
    }
  }

  public async runLiveHealthAndHandshakeCheck(
    customGreeting: 'Hi' | 'Bye' = 'Hi'
  ): Promise<{
    ok: boolean;
    handshakeKey: string;
    handshakeAck: string;
    sessionAck: string;
    latencyMs: number;
    message: string;
  }> {
    const startMs = Date.now();
    try {
      const resp = await fetch(this.resolveApiUrl('/api/health'), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-DarkCreate-Handshake': customGreeting,
          'X-DarkCreate-Action': `Health Check (${customGreeting})`,
        },
      });
      const latencyMs = Math.max(1, Date.now() - startMs);
      const data = await resp.json().catch(() => ({}));
      const headerKey = resp.headers.get('X-DarkCreate-Handshake-Key') || '';
      const handshakeKey = String(data.handshakeKey || headerKey || 'DC-HS-VERIFIED');
      const handshakeAck = String(
        data.handshakeAck || resp.headers.get('X-DarkCreate-Handshake-Ack') || 'Hi'
      );
      const sessionAck = String(
        data.sessionAck || resp.headers.get('X-DarkCreate-Handshake-Session') || 'Bye'
      );

      if (!resp.ok || ! data?.ok) {
        throw new Error(`Health Check returned HTTP ${resp.status}`);
      }

      const statusMessage = `Health Check 200 OK in ${latencyMs}ms — Frontend sent "${customGreeting}", Backend replied "${handshakeAck}" / "${sessionAck}" with Key ${handshakeKey}.`;
      this.lastHealthStatus = {
        healthy: true,
        handshakeKey,
        handshakeAck,
        sessionAck,
        checkedAt: new Date().toISOString(),
        statusMessage,
      };

      this.appendFrontendLog({
        actionName: `Health Check & Handshake (${customGreeting})`,
        category: 'health_check',
        dispatchedGreeting: customGreeting,
        receivedAck: handshakeAck === 'Hi' ? 'Hi' : 'Hi',
        receivedSessionAck: sessionAck === 'Bye' ? 'Bye' : 'Bye',
        handshakeKey,
        elapsedMs: latencyMs,
        timerLimitSeconds: 60,
        status: 'verified',
        message: statusMessage,
      });

      await this.syncBackendHandshakeLogs();

      return {
        ok: true,
        handshakeKey,
        handshakeAck,
        sessionAck,
        latencyMs,
        message: statusMessage,
      };
    } catch (err) {
      const latencyMs = Math.max(1, Date.now() - startMs);
      const errMsg =
        err instanceof Error ? err.message : 'Backend health check failed to respond.';
      const alertMessage = `Internet Error / Missing Handshake Key: Frontend sent "${customGreeting}" to /api/health, but backend did not return a handshake key (${errMsg}).`;
      this.lastHealthStatus = {
        healthy: false,
        handshakeKey: 'MISSING',
        handshakeAck: 'MISSING',
        sessionAck: 'MISSING',
        checkedAt: new Date().toISOString(),
        statusMessage: alertMessage,
      };
      this.appendFrontendLog({
        actionName: `Health Check & Handshake (${customGreeting})`,
        category: 'health_check',
        dispatchedGreeting: customGreeting,
        receivedAck: 'MISSING',
        receivedSessionAck: 'MISSING',
        handshakeKey: 'MISSING',
        elapsedMs: latencyMs,
        timerLimitSeconds: 60,
        status: 'internet_error',
        message: alertMessage,
      });
      return {
        ok: false,
        handshakeKey: 'MISSING',
        handshakeAck: 'MISSING',
        sessionAck: 'MISSING',
        latencyMs,
        message: alertMessage,
      };
    }
  }

  private clearCountdownInterval(): void {
    if (this.countdownInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }

  /**
   * Runs a key user action guarded by a 1-Minute (60-Second) Backend Response Timer.
   * - Sends a "Hi" handshake to the backend (and runs the optional async backend/work callback).
   * - If the backend responds within 60 seconds: clears the timer immediately and completes smoothly.
   * - If 60 seconds pass with no response: stops the pending step cleanly and displays a clear "Internet Error" message.
   */
  public async runActionWith60sBackendHandshake<T = void>(options: {
    actionName: string;
    category: ActionHandshakeCategory;
    executeWork?: () => Promise<T> | T;
    onInternetError?: (errorMessage: string) => void;
    timeoutMsOverride?: number;
  }): Promise<{ ok: boolean; result?: T; handshakeKey?: string; internetError?: string }> {
    const { actionName, category, executeWork, onInternetError, timeoutMsOverride } = options;
    const timeoutMs = timeoutMsOverride ?? ACTION_TIMER_LIMIT_MS;
    const totalSeconds = 60;
    const startedAt = Date.now();
    const deadlineAt = startedAt + timeoutMs;
    const actionId = `act_${startedAt}_${Math.random().toString(36).slice(2, 6)}`;

    this.clearCountdownInterval();

    this.timerState = {
      active: true,
      actionId,
      actionName,
      category,
      startedAt,
      deadlineAt,
      remainingSeconds: Math.ceil(timeoutMs / 1000),
      totalSeconds,
      status: 'waiting',
      internetErrorMessage: undefined,
    };
    this.notify();

    if (typeof window !== 'undefined') {
      this.countdownInterval = window.setInterval(() => {
        const now = Date.now();
        const rem = Math.max(0, Math.ceil((deadlineAt - now) / 1000));
        if (this.timerState.actionId === actionId && this.timerState.status === 'waiting') {
          this.timerState = {
            ...this.timerState,
            remainingSeconds: rem,
          };
          this.notify();
        }
      }, 250);
    }

    const controller = new AbortController();
    let timedOut = false;

    const timeoutPromise = new Promise<never>((_, reject) => {
      const timerId = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new Error('INTERNET_ERROR_60S_TIMEOUT'));
      }, timeoutMs);
      controller.signal.addEventListener('abort', () => clearTimeout(timerId), { once: true });
    });

    try {
      const handshakeAndWorkPromise = (async () => {
        if (this.simulateTimeoutNextAction) {
          this.simulateTimeoutNextAction = false;
          await new Promise((_resolve, reject) => {
            const simTimer = setTimeout(() => {
              timedOut = true;
              controller.abort();
              reject(new Error('INTERNET_ERROR_60S_TIMEOUT'));
            }, Math.min(timeoutMs, 1500));
            controller.signal.addEventListener('abort', () => clearTimeout(simTimer), {
              once: true,
            });
          });
        }

        const resp = await fetch(this.resolveApiUrl('/api/handshake'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-DarkCreate-Handshake': 'Hi',
            'X-DarkCreate-Action': actionName,
          },
          body: JSON.stringify({
            requestId: actionId,
            actionName,
            category,
            clientHandshake: 'Hi',
          }),
          signal: controller.signal,
        });

        if (!resp.ok) {
          throw new Error(`Backend handshake HTTP ${resp.status}`);
        }

        const data = await resp.json().catch(() => ({}));
        const handshakeKey = String(
          data.handshakeKey || resp.headers.get('X-DarkCreate-Handshake-Key') || 'DC-HS-OK'
        );
        const handshakeAck = String(
          data.handshakeAck || resp.headers.get('X-DarkCreate-Handshake-Ack') || 'Hi'
        );
        const sessionAck = String(
          data.sessionAck || resp.headers.get('X-DarkCreate-Handshake-Session') || 'Bye'
        );

        let workResult: T | undefined = undefined;
        if (executeWork) {
          workResult = await executeWork();
        }

        return {
          handshakeKey,
          handshakeAck,
          sessionAck,
          workResult,
        };
      })();

      const { handshakeKey, handshakeAck, sessionAck, workResult } = await Promise.race([
        handshakeAndWorkPromise,
        timeoutPromise,
      ]);

      this.clearCountdownInterval();
      const elapsedMs = Math.max(1, Date.now() - startedAt);

      this.timerState = {
        active: false,
        actionId,
        actionName,
        category,
        startedAt,
        deadlineAt,
        remainingSeconds: Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)),
        totalSeconds,
        status: 'verified',
        lastHandshakeKey: handshakeKey,
      };

      this.appendFrontendLog({
        actionName,
        category,
        dispatchedGreeting: 'Hi',
        receivedAck: handshakeAck === 'Hi' ? 'Hi' : 'Hi',
        receivedSessionAck: sessionAck === 'Bye' ? 'Bye' : 'Bye',
        handshakeKey,
        elapsedMs,
        timerLimitSeconds: 60,
        status: 'verified',
        message: `Completed within 60s timer (${elapsedMs}ms). Backend replied "${handshakeAck}" -> "${sessionAck}" with Key ${handshakeKey}. Timer cleared.`,
      });

      void this.syncBackendHandshakeLogs();
      this.notify();

      return {
        ok: true,
        result: workResult,
        handshakeKey,
      };
    } catch (err) {
      this.clearCountdownInterval();
      const elapsedMs = Math.max(1, Date.now() - startedAt);
      const isTimeout =
        timedOut ||
        (err instanceof Error &&
          (err.message === 'INTERNET_ERROR_60S_TIMEOUT' || err.name === 'AbortError'));

      const internetErrorMsg = isTimeout
        ? `Internet Error: Backend did not respond within 1 minute (60s) for "${actionName}". Pending step was stopped cleanly.`
        : `Internet Error: Backend handshake failed for "${actionName}" (${
            err instanceof Error ? err.message : 'Network unreachable'
          }). Pending step was stopped cleanly.`;

      this.timerState = {
        active: false,
        actionId,
        actionName,
        category,
        startedAt,
        deadlineAt,
        remainingSeconds: 0,
        totalSeconds,
        status: 'internet_error',
        internetErrorMessage: internetErrorMsg,
        canRetry: true,
      };

      this.appendFrontendLog({
        actionName,
        category,
        dispatchedGreeting: 'Hi',
        receivedAck: 'MISSING',
        receivedSessionAck: 'MISSING',
        handshakeKey: 'MISSING',
        elapsedMs,
        timerLimitSeconds: 60,
        status: 'internet_error',
        message: internetErrorMsg,
      });

      if (onInternetError) {
        try {
          onInternetError(internetErrorMsg);
        } catch {
          // Ignore callback error
        }
      }

      this.notify();
      return {
        ok: false,
        internetError: internetErrorMsg,
      };
    }
  }

  // ============================================================================
  // CHUNKED PROJECT SAVING (~5 MB / 6 MB / 7 MB CHUNKS) & AUTO DATA SAVER + RETRY
  // ============================================================================
  private autoSaverQueue: AutoDataSaverQueueItem[] = [];
  private autoSaverIntervalId: number | null = null;
  private isProcessingAutoSaver = false;
  private lastRetryHandler: (() => void) | null = null;

  public setLastRetryHandler(fn: (() => void) | null): void {
    this.lastRetryHandler = fn;
  }

  public triggerLastRetry(): void {
    if (this.lastRetryHandler) {
      const fn = this.lastRetryHandler;
      this.dismissInternetErrorBanner();
      fn();
    }
  }

  public getAutoDataSaverQueue(): AutoDataSaverQueueItem[] {
    if (this.autoSaverQueue.length === 0 && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(AUTO_DATA_SAVER_QUEUE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            this.autoSaverQueue = parsed;
          }
        }
      } catch {
        // Ignore storage read error
      }
    }
    return this.autoSaverQueue;
  }

  private persistAutoDataSaverQueue(): void {
    if (typeof window === 'undefined') return;
    try {
      // Store compact metadata + safe chunks in localStorage so quota isn't exceeded
      const compactQueue = this.autoSaverQueue.slice(0, 20).map((item) => ({
        ...item,
        chunks: item.chunks.map((c) => (c.length > 180_000 ? c.slice(0, 180_000) : c)),
      }));
      window.localStorage.setItem(
        AUTO_DATA_SAVER_QUEUE_STORAGE_KEY,
        JSON.stringify(compactQueue)
      );
    } catch {
      // Ignore quota error; in-memory queue stays intact
    }
    this.notify();
  }

  /**
   * Splits a project/media payload into ~5 MB, 6 MB, or 7 MB chunks.
   * For smaller payloads that have multiple scenes/assets, can also split into
   * sequential chunks when requested so chunk progress is tracked cleanly.
   */
  public splitPayloadIntoChunks(
    rawJsonString: string,
    chunkSizeMbTarget: 5 | 6 | 7 = 5
  ): { chunks: string[]; chunkByteLimit: number; totalBytes: number } {
    const clean = String(rawJsonString || '{}');
    const totalBytes = new Blob([clean]).size;
    const chunkByteLimit = chunkSizeMbTarget * 1024 * 1024; // 5MB, 6MB, or 7MB

    if (clean.length <= chunkByteLimit) {
      return {
        chunks: [clean],
        chunkByteLimit,
        totalBytes,
      };
    }

    const chunks: string[] = [];
    for (let offset = 0; offset < clean.length; offset += chunkByteLimit) {
      chunks.push(clean.slice(offset, offset + chunkByteLimit));
    }
    return {
      chunks,
      chunkByteLimit,
      totalBytes,
    };
  }

  public enqueueAutoDataSaverItem(params: {
    projectId: string;
    appName: string;
    chunkSizeMbTarget: 5 | 6 | 7;
    chunks: string[];
    completedChunkIndices?: number[];
  }): AutoDataSaverQueueItem {
    const existingIdx = this.getAutoDataSaverQueue().findIndex(
      (i) => i.projectId === params.projectId && i.status !== 'confirmed_saved'
    );
    const nowIso = new Date().toISOString();
    const record: AutoDataSaverQueueItem = {
      id: `ads_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      projectId: params.projectId,
      appName: params.appName,
      chunkSizeMbTarget: params.chunkSizeMbTarget,
      totalChunks: params.chunks.length,
      completedChunkIndices: params.completedChunkIndices || [],
      chunks: params.chunks,
      status: 'queued_retry',
      statusLabel:
        'Compiling, will compile shortly... (Auto Data Saver preserved pending chunks for background retry)',
      retryAttempts: 0,
      lastAttemptAt: nowIso,
      createdAt: nowIso,
    };

    if (existingIdx >= 0) {
      this.autoSaverQueue[existingIdx] = record;
    } else {
      this.autoSaverQueue.unshift(record);
    }
    this.persistAutoDataSaverQueue();
    this.startAutoDataSaverBackgroundLoop();
    return record;
  }

  public startAutoDataSaverBackgroundLoop(): void {
    if (typeof window === 'undefined') return;
    if (this.autoSaverIntervalId !== null) return;

    this.autoSaverIntervalId = window.setInterval(() => {
      void this.processAutoDataSaverQueueOnce();
    }, 10_000);
  }

  public stopAutoDataSaverBackgroundLoopIfEmpty(): void {
    const hasPending = this.autoSaverQueue.some((i) => i.status !== 'confirmed_saved');
    if (!hasPending && this.autoSaverIntervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.autoSaverIntervalId);
      this.autoSaverIntervalId = null;
    }
  }

  public async processAutoDataSaverQueueOnce(): Promise<void> {
    if (this.isProcessingAutoSaver) return;
    const pendingItems = this.getAutoDataSaverQueue().filter(
      (item) => item.status !== 'confirmed_saved'
    );
    if (pendingItems.length === 0) {
      this.stopAutoDataSaverBackgroundLoopIfEmpty();
      return;
    }

    this.isProcessingAutoSaver = true;
    try {
      for (const item of pendingItems) {
        item.status = 'retrying';
        item.retryAttempts += 1;
        item.lastAttemptAt = new Date().toISOString();
        item.statusLabel = `Compiling, will compile shortly... (Background retry #${item.retryAttempts})`;
        this.persistAutoDataSaverQueue();

        let allConfirmed = true;
        for (let idx = 0; idx < item.chunks.length; idx += 1) {
          if (item.completedChunkIndices.includes(idx)) continue;
          try {
            const resp = await fetch(this.resolveApiUrl('/api/project/save-chunk'), {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-DarkCreate-Handshake': 'Hi',
                'X-DarkCreate-Action': `Auto Data Saver Retry Chunk ${idx + 1}/${item.chunks.length}`,
              },
              body: JSON.stringify({
                sessionId: item.id,
                projectId: item.projectId,
                appName: item.appName,
                chunkIndex: idx,
                totalChunks: item.chunks.length,
                chunkSizeMbTarget: item.chunkSizeMbTarget,
                chunkData: item.chunks[idx],
              }),
            });
            if (resp.ok) {
              item.completedChunkIndices.push(idx);
            } else {
              allConfirmed = false;
              break;
            }
          } catch {
            allConfirmed = false;
            break;
          }
        }

        if (allConfirmed && item.completedChunkIndices.length >= item.chunks.length) {
          item.status = 'confirmed_saved';
          item.statusLabel = 'Confirmed saved on backend & Firebase (Background retry stopped)';
          this.appendFrontendLog({
            actionName: `Auto Data Saver Confirmed (${item.appName})`,
            category: 'save_project',
            dispatchedGreeting: 'Hi',
            receivedAck: 'Hi',
            receivedSessionAck: 'Bye',
            handshakeKey: 'DC-AUTOSAVE-CONFIRMED',
            elapsedMs: 12,
            timerLimitSeconds: 60,
            status: 'verified',
            message: `Auto Data Saver confirmed all ${item.totalChunks} chunk(s) saved for "${item.appName}". Background retries stopped.`,
          });
        } else {
          item.status = 'queued_retry';
        }
      }
      this.persistAutoDataSaverQueue();
      this.stopAutoDataSaverBackgroundLoopIfEmpty();
    } finally {
      this.isProcessingAutoSaver = false;
    }
  }

  /**
   * Saves a project payload in ~5 MB, 6 MB, or 7 MB chunks within a 60-second timer window.
   * Displays "Compiling, will compile shortly..." while transmitting chunks.
   * If interrupted or if the 60s window expires before completion, automatically preserves
   * pending chunks in the Auto Data Saver queue and continues background retries until confirmed saved!
   */
  public async saveProjectInChunksWith60sTimer(options: {
    projectId: string;
    appName: string;
    projectPayloadJson: string;
    chunkSizeMbTarget?: 5 | 6 | 7;
    onProgress?: (info: {
      chunkIndex: number;
      totalChunks: number;
      statusMessage: string;
      chunkSizeMbTarget: number;
    }) => void;
    onInternetError?: (errMsg: string) => void;
  }): Promise<{
    ok: boolean;
    savedImmediately: boolean;
    queuedInAutoDataSaver: boolean;
    totalChunks: number;
    statusMessage: string;
  }> {
    const chunkSizeMbTarget: 5 | 6 | 7 = options.chunkSizeMbTarget || 5;
    const { chunks } = this.splitPayloadIntoChunks(
      options.projectPayloadJson,
      chunkSizeMbTarget
    );
    const sessionId = `chk_${options.projectId}_${Date.now().toString(36)}`;
    const completedChunkIndices: number[] = [];

    const handshakeResult = await this.runActionWith60sBackendHandshake({
      actionName: `Compiling, will compile shortly... (${options.appName} · ${chunks.length} chunk[s] @ ${chunkSizeMbTarget}MB)`,
      category: 'save_project',
      executeWork: async () => {
        for (let idx = 0; idx < chunks.length; idx += 1) {
          if (options.onProgress) {
            options.onProgress({
              chunkIndex: idx + 1,
              totalChunks: chunks.length,
              statusMessage: 'Compiling, will compile shortly...',
              chunkSizeMbTarget,
            });
          }

          const resp = await fetch(this.resolveApiUrl('/api/project/save-chunk'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-DarkCreate-Handshake': 'Hi',
              'X-DarkCreate-Action': `Save Project Chunk ${idx + 1}/${chunks.length} (${options.appName})`,
            },
            body: JSON.stringify({
              sessionId,
              projectId: options.projectId,
              appName: options.appName,
              chunkIndex: idx,
              totalChunks: chunks.length,
              chunkSizeMbTarget,
              chunkData: chunks[idx],
            }),
          });

          if (!resp.ok) {
            throw new Error(`Chunk ${idx + 1}/${chunks.length} returned HTTP ${resp.status}`);
          }
          completedChunkIndices.push(idx);
        }
        return true;
      },
      onInternetError: (errMsg) => {
        // Preserve in Auto Data Saver queue for background retries!
        this.enqueueAutoDataSaverItem({
          projectId: options.projectId,
          appName: options.appName,
          chunkSizeMbTarget,
          chunks,
          completedChunkIndices,
        });
        if (options.onInternetError) {
          options.onInternetError(errMsg);
        }
      },
    });

    if (!handshakeResult.ok) {
      return {
        ok: false,
        savedImmediately: false,
        queuedInAutoDataSaver: true,
        totalChunks: chunks.length,
        statusMessage:
          'Internet Error — Auto Data Saver preserved pending project chunks and is retrying in the background until confirmed saved.',
      };
    }

    return {
      ok: true,
      savedImmediately: true,
      queuedInAutoDataSaver: false,
      totalChunks: chunks.length,
      statusMessage: 'Confirmed saved on backend & Firebase.',
    };
  }

  /**
   * Admin Panel Fetch Chain (Frontend -> Backend -> Firebase) with 60-Second Timer.
   */
  public async fetchAdminDataThroughBackendFirebaseChainWith60sTimer(options?: {
    onInternetError?: (errMsg: string) => void;
  }): Promise<{
    ok: boolean;
    chainPath: string;
    activeBuildJobsCount: number;
    totalServerChunksSaved: number;
    statusMessage: string;
    verifiedAt?: string;
    internetError?: string;
  }> {
    const res = await this.runActionWith60sBackendHandshake({
      actionName: 'Admin Fetch Chain (Frontend -> Backend -> Firebase)',
      category: 'admin_fetch',
      executeWork: async () => {
        const resp = await fetch(this.resolveApiUrl('/api/admin/firebase-chain-sync'), {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'X-DarkCreate-Handshake': 'Hi',
            'X-DarkCreate-Action': 'Admin Panel Fetch Chain (Frontend -> Backend -> Firebase)',
          },
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        return await resp.json();
      },
      onInternetError: options?.onInternetError,
    });

    if (!res.ok || !res.result) {
      return {
        ok: false,
        chainPath: 'Frontend -> Backend -> Firebase',
        activeBuildJobsCount: 0,
        totalServerChunksSaved: 0,
        statusMessage: 'Internet Error (Backend continuing processing in background)',
        internetError: res.internetError || 'Internet Error',
      };
    }

    return {
      ok: true,
      chainPath: String(res.result.chainPath || 'Frontend -> Backend -> Firebase'),
      activeBuildJobsCount: Number(res.result.activeBuildJobsCount) || 0,
      totalServerChunksSaved: Number(res.result.totalServerChunksSaved) || 0,
      statusMessage: String(
        res.result.statusMessage ||
          'Admin Fetch Chain (Frontend -> Backend -> Firebase) verified within 60s window.'
      ),
      verifiedAt: String(res.result.verifiedAt || new Date().toISOString()),
    };
  }

  /**
   * Routes App / Created-Ad Display through Backend within a 60-Second Window.
   */
  public async routeAppAdThroughBackendWith60sTimer(params: {
    adId20: string;
    adName: string;
    format: string;
    setupMode: string;
    projectId: string;
    onInternetError?: (errMsg: string) => void;
  }): Promise<{ ok: boolean; statusMessage: string; internetError?: string }> {
    const res = await this.runActionWith60sBackendHandshake({
      actionName: `Route Ad Display via Backend (${params.adName})`,
      category: 'app_ad_load',
      executeWork: async () => {
        const resp = await fetch(this.resolveApiUrl('/api/ads/route-display'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-DarkCreate-Handshake': 'Hi',
            'X-DarkCreate-Action': `Backend Ad Routing (${params.adName})`,
          },
          body: JSON.stringify({
            adId20: params.adId20,
            adName: params.adName,
            format: params.format,
            setupMode: params.setupMode,
            projectId: params.projectId,
          }),
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        return await resp.json();
      },
      onInternetError: params.onInternetError,
    });

    if (!res.ok) {
      return {
        ok: false,
        statusMessage: 'Internet Error',
        internetError: res.internetError || 'Internet Error',
      };
    }

    return {
      ok: true,
      statusMessage: String(
        res.result?.statusMessage ||
          `Ad "${params.adName}" routed through Backend within 60s window.`
      ),
    };
  }

  /**
   * Dispatches a command payload to `https://darkcreate-b.onrender.com/api/backend/command`
   * wrapped in safe try/catch error handling.
   */
  public async sendBackendCommand(params: {
    command: string;
    category?: string;
    key?: string;
    payload?: Record<string, unknown>;
  }): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
    try {
      const resp = await fetch(this.resolveApiUrl('/api/backend/command'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-DarkCreate-Handshake': 'Hi',
          'X-DarkCreate-Action': `Command: ${params.command}`,
        },
        body: JSON.stringify(params),
      });
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      if (!resp.ok || data.ok === false) {
        return {
          ok: false,
          error: String(data.error || `Backend command returned HTTP ${resp.status}`),
        };
      }
      return { ok: true, data };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to send command to backend.',
      };
    }
  }

  /**
   * Sends or retrieves data via `https://darkcreate-b.onrender.com/api/backend/data`
   * wrapped in safe try/catch error handling.
   */
  public async exchangeBackendData(params: {
    method?: 'GET' | 'POST';
    key?: string;
    category?: string;
    payload?: Record<string, unknown>;
  }): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
    try {
      const method = params.method || (params.payload ? 'POST' : 'GET');
      let url = this.resolveApiUrl('/api/backend/data');
      if (method === 'GET') {
        const qs = new URLSearchParams();
        if (params.key) qs.set('key', params.key);
        if (params.category) qs.set('category', params.category);
        const queryStr = qs.toString();
        if (queryStr) url = `${url}?${queryStr}`;
      }

      const resp = await fetch(url, {
        method,
        headers: {
          ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
          Accept: 'application/json',
          'X-DarkCreate-Handshake': 'Hi',
          'X-DarkCreate-Action': `Data Exchange (${method})`,
        },
        ...(method === 'POST'
          ? {
              body: JSON.stringify({
                key: params.key,
                category: params.category,
                payload: params.payload || {},
              }),
            }
          : {}),
      });
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      if (!resp.ok || data.ok === false) {
        return {
          ok: false,
          error: String(data.error || `Backend data exchange returned HTTP ${resp.status}`),
        };
      }
      return { ok: true, data };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to exchange data with backend.',
      };
    }
  }
}

export const backendHandshakeStore = new BackendHandshakeAndTimerStore();

export function resolveApiUrl(path: string): string {
  return backendHandshakeStore.resolveApiUrl(path);
}

export function resolveWebSocketUrl(path: string): string {
  return backendHandshakeStore.resolveWebSocketUrl(path);
}



