import React, { useMemo, useState } from 'react';
import { AppWindow, CheckCircle2, Flag, ShieldAlert, User, X } from 'lucide-react';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';

const REPORT_CATEGORIES = [
  'Harassment / Abuse',
  'Spam / Scam',
  'Bug / Technical Issue',
  'Inappropriate Content',
  'Fraud / Impersonation',
  'Other',
] as const;

export const ReportModal: React.FC = React.memo(() => {
  const isOpen = useRuntimeStore((s) => s.isReportOpen);
  const setReportOpen = useRuntimeStore((s) => s.setReportOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const creatorUsers = usePlatformStore((s) => s.creatorUsers);
  const adminTelemetry = usePlatformStore((s) => s.adminTelemetry);
  const storeCatalog = usePlatformStore((s) => s.storeCatalog);
  const projects = usePlatformStore((s) => s.projects);
  const submitUserReport = usePlatformStore((s) => s.submitUserReport);

  const [targetType, setTargetType] = useState<'user' | 'app'>('user');
  const [customUserName, setCustomUserName] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedAppName, setSelectedAppName] = useState('Dark Create App (Platform)');
  const [category, setCategory] = useState<string>(REPORT_CATEGORIES[0]);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<string | null>(null);

  const userOptions = useMemo(() => {
    const map = new Map<string, { id: string; label: string; sub: string }>();
    for (const u of creatorUsers) {
      if (!u.name || u.name === 'Sign In Required') continue;
      map.set(u.id, {
        id: u.id,
        label: u.name,
        sub: u.email || u.userAppId || u.id,
      });
    }
    for (const t of Object.values(adminTelemetry.usersByKey || {})) {
      if (!t || !t.displayName || map.has(t.userKey)) continue;
      map.set(t.userKey, {
        id: t.userKey,
        label: t.displayName,
        sub: t.email || t.userKey,
      });
    }
    return Array.from(map.values());
  }, [creatorUsers, adminTelemetry.usersByKey]);

  const appOptions = useMemo(() => {
    const names = new Set<string>(['Dark Create App (Platform)']);
    for (const g of storeCatalog) {
      if (g.appName || g.gameName) names.add(g.appName || g.gameName);
    }
    for (const p of projects) {
      if (p.appName || p.gameName) names.add(p.appName || p.gameName);
    }
    return Array.from(names);
  }, [storeCatalog, projects]);

  if (!isOpen) return null;

  const handleClose = () => {
    setError(null);
    setSubmittedSummary(null);
    setReportOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedSummary(null);

    const chosenUser = userOptions.find((u) => u.id === selectedUserId);
    const resolvedTargetName =
      targetType === 'user'
        ? customUserName.trim() || chosenUser?.label || ''
        : selectedAppName.trim() || 'Dark Create App (Platform)';

    const res = submitUserReport({
      targetType,
      targetName: resolvedTargetName,
      targetId: targetType === 'user' ? chosenUser?.id : undefined,
      category,
      reason,
    });

    if (!res.ok) {
      setError(res.error || 'Could not submit report.');
      return;
    }

    setReason('');
    setCustomUserName('');
    setSelectedUserId('');
    setSubmittedSummary(`Your report against "${resolvedTargetName}" was sent to Admin.`);
    showToast('Report submitted to Admin Dashboard.');
  };

  return (
    <div className="fixed inset-0 z-[76] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0F141F] border border-[#27314A] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#20273B] bg-[#141A29] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center">
              <Flag className="w-4 h-4 text-rose-400" />
            </div>
            <div>
              <h3 className="text-sm font-display font-bold text-white">Submit a Report</h3>
              <p className="text-[11px] text-slate-400">
                Report a user, creator profile, or app issue directly to Admin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E263B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto gpu-scroll space-y-4 text-xs">
          {/* Target Type Switch */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-300 block">
              What would you like to report?
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTargetType('user');
                  setError(null);
                }}
                className={`py-2.5 px-3 rounded-xl border font-semibold flex items-center justify-center gap-2 transition-colors ${
                  targetType === 'user'
                    ? 'bg-rose-500/15 border-rose-500/50 text-white'
                    : 'bg-[#0B0F18] border-[#222B40] text-slate-400 hover:text-white'
                }`}
              >
                <User className="w-4 h-4 text-rose-400" />
                <span>Report a User</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTargetType('app');
                  setError(null);
                }}
                className={`py-2.5 px-3 rounded-xl border font-semibold flex items-center justify-center gap-2 transition-colors ${
                  targetType === 'app'
                    ? 'bg-amber-500/15 border-amber-500/50 text-white'
                    : 'bg-[#0B0F18] border-[#222B40] text-slate-400 hover:text-white'
                }`}
              >
                <AppWindow className="w-4 h-4 text-amber-400" />
                <span>Report the App</span>
              </button>
            </div>
          </div>

          {/* Target Selection */}
          {targetType === 'user' ? (
            <div className="space-y-2.5">
              {userOptions.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-300 block">
                    Select Creator / Player Profile (Optional)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {userOptions.slice(0, 8).map((u) => {
                      const active = selectedUserId === u.id && !customUserName.trim();
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setSelectedUserId(u.id);
                            setCustomUserName(u.label);
                            setError(null);
                          }}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F5C542]'
                              : 'bg-[#0B0F18] border-[#253049] text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {u.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 block">
                  Username, Email, or Profile ID *
                </label>
                <input
                  type="text"
                  value={customUserName}
                  onChange={(e) => {
                    setCustomUserName(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter username or creator name to report..."
                  maxLength={90}
                  className="w-full bg-[#090D15] border border-[#253049] focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300 block">
                Select App / Game *
              </label>
              <select
                value={selectedAppName}
                onChange={(e) => setSelectedAppName(e.target.value)}
                className="w-full bg-[#090D15] border border-[#253049] focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white outline-none"
              >
                {appOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Category */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-300 block">
              Report Category
            </label>
            <div className="flex flex-wrap gap-1.5">
              {REPORT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                    category === cat
                      ? 'bg-rose-500/20 border-rose-500/60 text-rose-200'
                      : 'bg-[#0B0F18] border-[#253049] text-slate-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Reason */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-300 block">
              Details / Reason *
            </label>
            <textarea
              rows={4}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
              maxLength={600}
              placeholder="Describe clearly what happened so the Admin can review and act quickly..."
              className="w-full bg-[#090D15] border border-[#253049] focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none resize-none"
            />
            <div className="text-[10px] text-slate-500 text-right tabular-nums">
              {reason.length}/600
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-[11px] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {submittedSummary && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-[11px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{submittedSummary}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#1E2538]">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl bg-[#161C2C] hover:bg-[#1E273D] border border-[#28324C] text-slate-300 font-semibold"
            >
              Close
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center gap-1.5"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Submit Report</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
