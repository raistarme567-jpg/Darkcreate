import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  RefreshCw,
  Server,
  Terminal,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  backendHandshakeStore,
  type Active60sActionTimerState,
  type BackendLogItem,
  type FrontendLogItem,
} from '../../services/BackendHandshakeAndTimerService';
import { useRuntimeStore } from '../../store/runtimeStore';

export const Global60sActionTimerAndInternetErrorBanner: React.FC = React.memo(() => {
  const [timerState, setTimerState] = useState<Active60sActionTimerState>(() =>
    backendHandshakeStore.getTimerState()
  );

  useEffect(() => {
    return backendHandshakeStore.subscribe(() => {
      setTimerState({ ...backendHandshakeStore.getTimerState() });
    });
  }, []);

  if (!timerState.active && timerState.status !== 'internet_error') {
    return null;
  }

  if (timerState.status === 'internet_error') {
    return (
      <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[90] max-w-lg w-[92vw] rounded-2xl bg-[#1A0D12] border-2 border-rose-500/80 shadow-2xl p-3.5 text-xs text-rose-100 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-rose-500/20 border border-rose-500/40 shrink-0">
            <WifiOff className="w-4 h-4 text-rose-400" />
          </div>
          <div className="space-y-1">
            <div className="font-bold text-rose-300 flex items-center gap-2">
              <span>Internet Error</span>
              <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-500/40 text-[10px] font-mono">
                1-Min (60s) Timer Expired
              </span>
            </div>
            <p className="text-[11px] text-rose-200/90 leading-relaxed">
              {timerState.internetErrorMessage ||
                `Backend did not respond within 1 minute (60s) for "${timerState.actionName}". The pending step was stopped cleanly.`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => backendHandshakeStore.dismissInternetErrorBanner()}
          className="p-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 shrink-0"
          title="Dismiss Internet Error"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed top-14 right-4 z-[88] rounded-xl bg-[#101624]/95 border border-cyan-500/45 shadow-2xl px-3.5 py-2 text-xs text-slate-100 flex items-center gap-2.5">
      <Clock className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
      <div>
        <div className="font-semibold text-white flex items-center gap-1.5">
          <span>{timerState.actionName}</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-[10px] font-mono text-cyan-300 tabular-nums">
            {timerState.remainingSeconds}s / 60s
          </span>
        </div>
        <div className="text-[10px] text-slate-400">
          Waiting for backend Handshake Key (Hi / Bye)...
        </div>
      </div>
    </div>
  );
});

export const AdminBackendAndFrontendLogsPanel: React.FC = () => {
  const showToast = useRuntimeStore((s) => s.showToast);
  const [backendLogs, setBackendLogs] = useState<BackendLogItem[]>(() =>
    backendHandshakeStore.getBackendLogs()
  );
  const [frontendLogs, setFrontendLogs] = useState<FrontendLogItem[]>(() =>
    backendHandshakeStore.getFrontendLogs()
  );
  const [healthStatus, setHealthStatus] = useState(() =>
    backendHandshakeStore.getLastHealthStatus()
  );
  const [timerState, setTimerState] = useState<Active60sActionTimerState>(() =>
    backendHandshakeStore.getTimerState()
  );
  const [customBackendUrl, setCustomBackendUrl] = useState(() =>
    backendHandshakeStore.getCustomBackendBaseUrl()
  );
  const [simulateTimeout, setSimulateTimeout] = useState(() =>
    backendHandshakeStore.getSimulateTimeoutNextAction()
  );
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const unsub = backendHandshakeStore.subscribe(() => {
      setBackendLogs([...backendHandshakeStore.getBackendLogs()]);
      setFrontendLogs([...backendHandshakeStore.getFrontendLogs()]);
      setHealthStatus({ ...backendHandshakeStore.getLastHealthStatus() });
      setTimerState({ ...backendHandshakeStore.getTimerState() });
      setSimulateTimeout(backendHandshakeStore.getSimulateTimeoutNextAction());
    });
    void backendHandshakeStore.runLiveHealthAndHandshakeCheck('Hi');
    return unsub;
  }, []);

  const handleTriggerHandshake = async (greeting: 'Hi' | 'Bye') => {
    setIsChecking(true);
    try {
      const res = await backendHandshakeStore.runLiveHealthAndHandshakeCheck(greeting);
      showToast(
        res.ok
          ? `Handshake (${greeting} -> ${res.handshakeAck}/${res.sessionAck}) Verified! Key: ${res.handshakeKey}`
          : `Internet Error: Handshake key did not arrive from backend.`
      );
    } finally {
      setIsChecking(false);
    }
  };

  const handleSaveCustomBackendUrl = (e: React.FormEvent) => {
    e.preventDefault();
    backendHandshakeStore.setCustomBackendBaseUrl(customBackendUrl);
    showToast(
      customBackendUrl.trim()
        ? `Connected separate Backend Base URL: ${backendHandshakeStore.getCustomBackendBaseUrl()}`
        : `Restored default Backend Base URL (${backendHandshakeStore.getCustomBackendBaseUrl()}).`
    );
    void handleTriggerHandshake('Hi');
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header & Smart Backend Handshake Overview */}
      <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#232D44] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-[#F5C542]" />
              <span>
                Smart Backend Handshake (`Hi` / `Bye`), Health Check &amp; 1-Minute (60s) Timer Logs
              </span>
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Keeps Frontend and Backend synchronized (even across separate deployments) using verified
              Handshake Keys (`Hi` / `Bye`) and a 60-second action timer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isChecking}
              onClick={() => void handleTriggerHandshake('Hi')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-emerald-200 font-semibold flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
              <span>Send &quot;Hi&quot; Handshake &amp; Health Check</span>
            </button>
            <button
              type="button"
              disabled={isChecking}
              onClick={() => void handleTriggerHandshake('Bye')}
              className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-500/45 text-cyan-200 font-semibold flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Send &quot;Bye&quot; Session Ack</span>
            </button>
          </div>
        </div>

        {/* Live Health & Handshake Key Banner */}
        <div
          className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
            healthStatus.healthy
              ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/30 border-rose-500/50 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {healthStatus.healthy ? (
              <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <WifiOff className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <div>
              <div className="font-semibold flex items-center gap-2 flex-wrap">
                <span>
                  {healthStatus.healthy
                    ? 'Backend Connected & Running Smoothly'
                    : 'Alert: Backend Handshake Key Missing / Unreachable'}
                </span>
                <span className="px-2 py-0.5 rounded bg-black/40 border border-white/15 font-mono text-[10px]">
                  Ack: {healthStatus.handshakeAck} / {healthStatus.sessionAck}
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 font-mono text-[10px] text-amber-300">
                  Key: {healthStatus.handshakeKey}
                </span>
              </div>
              <div className="text-[11px] opacity-90 mt-0.5">{healthStatus.statusMessage}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-[#090D16] border border-[#25304A] text-[11px] font-mono text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                Action Timer:{' '}
                {timerState.active
                  ? `${timerState.remainingSeconds}s / 60s (${timerState.actionName})`
                  : '60s Ready'}
              </span>
            </span>
          </div>
        </div>

        {/* Separate Deployment Base URL Config + 60s Internet Error Test Toggle */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
          <form
            onSubmit={handleSaveCustomBackendUrl}
            className="p-3 rounded-xl bg-[#080B12] border border-[#1E273C] flex flex-wrap items-center gap-2"
          >
            <div className="w-full text-[11px] font-semibold text-slate-300">
              Separate Backend Deployment Base URL (Default: `https://darkcreate-b.onrender.com`)
            </div>
            <input
              type="text"
              value={customBackendUrl}
              onChange={(e) => setCustomBackendUrl(e.target.value)}
              placeholder="https://darkcreate-b.onrender.com"
              className="flex-1 min-w-[200px] bg-[#0D121D] border border-[#26314B] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/45 text-[#F5C542] font-semibold"
            >
              Save &amp; Sync
            </button>
          </form>

          <div className="p-3 rounded-xl bg-[#080B12] border border-[#1E273C] flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-white">
                1-Minute (60s) Timer &rarr; &quot;Internet Error&quot; Verifier
              </div>
              <div className="text-[10px] text-slate-400">
                Applies across APK Build, Create New Project, and Adding Blocks/Objects. Toggle to
                test timeout stop &amp; &quot;Internet Error&quot; alert.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !simulateTimeout;
                backendHandshakeStore.setSimulateTimeoutNextAction(next);
                showToast(
                  next
                    ? 'Armed: Next action will simulate a 60s backend timeout and trigger "Internet Error".'
                    : 'Disarmed timeout simulation.'
                );
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap border ${
                simulateTimeout
                  ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                  : 'bg-[#131927] border-[#27324B] text-slate-300 hover:text-white'
              }`}
            >
              {simulateTimeout ? 'Timeout Test: ARMED' : 'Test Internet Error'}
            </button>
          </div>
        </div>
      </div>

      {/* Two Separate Real-Time Log Views: 1. Backend Logs & 2. Frontend Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. BACKEND LOGS */}
        <div className="rounded-xl bg-[#0B0E16] border border-[#222B3E] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1D2537] bg-[#0F1420] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-emerald-400" />
              <div>
                <h5 className="font-semibold text-white">1. Backend Logs (Server Handshake)</h5>
                <p className="text-[10px] text-slate-400">
                  Records incoming requests, `Hi` / `Bye` handshake keys, and backend health status
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void backendHandshakeStore.syncBackendHandshakeLogs()}
              className="px-2.5 py-1 rounded-lg bg-[#171E2E] hover:bg-[#222C42] border border-[#2A3650] text-[11px] text-slate-200 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3 text-emerald-400" />
              <span>Refresh ({backendLogs.length})</span>
            </button>
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-[#182030] p-3 space-y-2.5">
            {backendLogs.length === 0 ? (
              <div className="py-8 text-center text-slate-500">
                No backend handshake logs recorded yet. Click &quot;Send Hi Handshake&quot; above.
              </div>
            ) : (
              backendLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg bg-[#080B11] border border-[#1B2336] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          log.healthy
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {log.method} {log.statusCode}
                      </span>
                      <span className="font-semibold text-white">{log.actionName}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      {log.latencyMs}ms · {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/15 border border-blue-500/35 text-blue-300">
                      Client Sent: &quot;{log.clientGreeting}&quot;
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                      Backend Ack: &quot;{log.backendAck}&quot; / &quot;{log.sessionAck}&quot;
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300">
                      Key: {log.handshakeKey}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-300 flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{log.statusMessage}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 2. FRONTEND LOGS */}
        <div className="rounded-xl bg-[#0B0E16] border border-[#222B3E] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1D2537] bg-[#0F1420] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <div>
                <h5 className="font-semibold text-white">2. Frontend Logs (Client Dispatch &amp; Alerts)</h5>
                <p className="text-[10px] text-slate-400">
                  Records frontend dispatches, received `Hi` / `Bye` keys, and missing-response alerts
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => backendHandshakeStore.clearFrontendLogs()}
              className="px-2.5 py-1 rounded-lg bg-[#171E2E] hover:bg-[#222C42] border border-[#2A3650] text-[11px] text-slate-300 flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3 text-rose-400" />
              <span>Clear ({frontendLogs.length})</span>
            </button>
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-[#182030] p-3 space-y-2.5">
            {frontendLogs.length === 0 ? (
              <div className="py-8 text-center text-slate-500">
                No frontend logs recorded yet. Perform an action or run Health Check above.
              </div>
            ) : (
              frontendLogs.map((log) => {
                const isError = log.status === 'internet_error';
                return (
                  <div
                    key={log.id}
                    className={`p-2.5 rounded-lg border space-y-1.5 ${
                      isError
                        ? 'bg-rose-950/25 border-rose-500/50'
                        : 'bg-[#080B11] border-[#1B2336]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isError
                              ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                              : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          }`}
                        >
                          {isError ? 'Internet Error' : 'Verified'}
                        </span>
                        <span className="font-semibold text-white">{log.actionName}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        {log.elapsedMs}ms / {log.timerLimitSeconds}s limit ·{' '}
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      <span className="px-1.5 py-0.5 rounded bg-blue-500/15 border border-blue-500/35 text-blue-300">
                        Dispatched: &quot;{log.dispatchedGreeting}&quot;
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          isError
                            ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                            : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        }`}
                      >
                        Received: &quot;{log.receivedAck}&quot; / &quot;{log.receivedSessionAck}&quot;
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300">
                        Key: {log.handshakeKey}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-200 flex items-start gap-1.5">
                      {isError ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      ) : (
                        <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                      )}
                      <span>{log.message}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
