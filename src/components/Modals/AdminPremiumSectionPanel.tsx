import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  FolderOpen,
  Lock,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  computeCustomFreeDuration,
  formatDurationCountdown,
  PREMIUM_SECTION_CATALOG,
} from '../../services/PremiumService';
import { securityGuardService } from '../../services/SecurityGuardService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import type { PremiumSectionKey } from '../../types/platform';

export const AdminPremiumSectionPanel: React.FC = React.memo(() => {
  const showToast = useRuntimeStore((s) => s.showToast);

  const premiumConfig = usePlatformStore((s) => s.premiumConfig);
  const premiumPaymentRequests = usePlatformStore((s) => s.premiumPaymentRequests);
  const userPaidSubscriptions = usePlatformStore((s) => s.userPaidSubscriptions);
  const togglePremiumSectionLock = usePlatformStore((s) => s.togglePremiumSectionLock);
  const setAllPremiumSectionLocks = usePlatformStore((s) => s.setAllPremiumSectionLocks);
  const updateAdminPremiumPaymentInfo = usePlatformStore((s) => s.updateAdminPremiumPaymentInfo);
  const activateAdminOnFreeCustomDuration = usePlatformStore(
    (s) => s.activateAdminOnFreeCustomDuration
  );
  const deactivateAdminFreePremium = usePlatformStore((s) => s.deactivateAdminFreePremium);
  const resetDefaultTwoYearFreePremium = usePlatformStore((s) => s.resetDefaultTwoYearFreePremium);
  const checkAndAutoLockExpiredPremium = usePlatformStore((s) => s.checkAndAutoLockExpiredPremium);
  const acceptPremiumPaymentRequest = usePlatformStore((s) => s.acceptPremiumPaymentRequest);
  const declinePremiumPaymentRequest = usePlatformStore((s) => s.declinePremiumPaymentRequest);

  const qrFileInputRef = useRef<HTMLInputElement | null>(null);

  const [upiDraft, setUpiDraft] = useState(premiumConfig.adminUpiId || 'darkcreate.official@ybl');
  const [qrDraftUrl, setQrDraftUrl] = useState(premiumConfig.adminQrImageUrl || '');
  const [paymentSaveMsg, setPaymentSaveMsg] = useState<string | null>(null);
  const [paymentSaveError, setPaymentSaveError] = useState<string | null>(null);

  // Admin "On Free" Custom Duration inputs (Days, Months, Years)
  const [customYearsInput, setCustomYearsInput] = useState<string>(
    String(premiumConfig.freeWindow.customYears ?? 0)
  );
  const [customMonthsInput, setCustomMonthsInput] = useState<string>(
    String(premiumConfig.freeWindow.customMonths ?? 1)
  );
  const [customDaysInput, setCustomDaysInput] = useState<string>(
    String(premiumConfig.freeWindow.customDays ?? 0)
  );

  // Per-section filter
  const [sectionSearch, setSectionSearch] = useState('');
  const [queueFilter, setQueueFilter] = useState<'all' | 'pending' | 'accepted' | 'declined'>('all');
  const [declineReasonById, setDeclineReasonById] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setUpiDraft(premiumConfig.adminUpiId || 'darkcreate.official@ybl');
    setQrDraftUrl(premiumConfig.adminQrImageUrl || '');
  }, [premiumConfig.adminUpiId, premiumConfig.adminQrImageUrl]);

  // 1-second live countdown & automatic expiry lock check
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
      checkAndAutoLockExpiredPremium();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [checkAndAutoLockExpiredPremium]);

  const freeWindow = premiumConfig.freeWindow;
  const freeRemainingMs =
    freeWindow.enabled && freeWindow.expiresAtMs > nowMs
      ? Math.max(0, freeWindow.expiresAtMs - nowMs)
      : 0;
  const isFreeActive = freeWindow.enabled && freeRemainingMs > 0;

  const customPreview = useMemo(() => {
    return computeCustomFreeDuration({
      days: Number(customDaysInput) || 0,
      months: Number(customMonthsInput) || 0,
      years: Number(customYearsInput) || 0,
    });
  }, [customDaysInput, customMonthsInput, customYearsInput]);

  const activeToggleCount = useMemo(() => {
    return PREMIUM_SECTION_CATALOG.filter((s) => Boolean(premiumConfig.sectionLocks?.[s.key]))
      .length;
  }, [premiumConfig.sectionLocks]);

  const filteredSections = useMemo(() => {
    const q = sectionSearch.trim().toLowerCase();
    if (!q) return PREMIUM_SECTION_CATALOG;
    return PREMIUM_SECTION_CATALOG.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    );
  }, [sectionSearch]);

  const pendingRequestsCount = useMemo(
    () => premiumPaymentRequests.filter((r) => r.status === 'pending').length,
    [premiumPaymentRequests]
  );

  const filteredRequests = useMemo(() => {
    if (queueFilter === 'all') return premiumPaymentRequests;
    return premiumPaymentRequests.filter((r) => r.status === queueFilter);
  }, [premiumPaymentRequests, queueFilter]);

  const activePaidSubsList = useMemo(() => {
    const map = new Map<string, (typeof userPaidSubscriptions)[string]>();
    for (const sub of Object.values(userPaidSubscriptions)) {
      if (sub && sub.userKey) {
        map.set(sub.userKey, sub);
      }
    }
    return Array.from(map.values());
  }, [userPaidSubscriptions]);

  const handleCopyText = (value: string, tag: string) => {
    try {
      void navigator.clipboard.writeText(value);
      setCopiedId(tag);
      showToast(`Copied: ${value}`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === tag ? null : prev));
      }, 1800);
    } catch {
      showToast('Unable to copy to clipboard.');
    }
  };

  const handleQrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPaymentSaveError(null);
    setPaymentSaveMsg(null);

    if (!file.type.startsWith('image/')) {
      setPaymentSaveError('Please select a valid image file (PNG, JPG, WebP) for the QR code.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const dataUrl = String(reader.result || '');
        const check = securityGuardService.validateImageSource(dataUrl);
        if (!check.allowed) {
          setPaymentSaveError(check.reason || 'QR code image was blocked by security guard.');
          return;
        }
        setQrDraftUrl(dataUrl);
        const res = updateAdminPremiumPaymentInfo({
          adminQrImageUrl: dataUrl,
          adminUpiId: upiDraft.trim() || premiumConfig.adminUpiId,
        });
        if (res.ok) {
          setPaymentSaveMsg('QR Code photo uploaded and synced to User ☰ -> Premium page.');
          showToast('Admin QR Code photo uploaded and saved.');
        } else {
          setPaymentSaveError(res.error || 'Could not save QR code photo.');
        }
      } catch {
        setPaymentSaveError('Failed to read QR code image file.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSavePaymentDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentSaveError(null);
    setPaymentSaveMsg(null);

    const res = updateAdminPremiumPaymentInfo({
      adminUpiId: upiDraft,
      adminQrImageUrl: qrDraftUrl,
    });
    if (!res.ok) {
      setPaymentSaveError(res.error || 'Please enter a valid UPI ID.');
      return;
    }
    setPaymentSaveMsg('Admin UPI ID & QR Code saved and live on User ☰ -> Premium page.');
    showToast('Saved Admin UPI ID & QR Code settings.');
  };

  const handleRemoveQrImage = () => {
    setQrDraftUrl('');
    updateAdminPremiumPaymentInfo({ adminQrImageUrl: '' });
    setPaymentSaveMsg('Removed custom QR image.');
    showToast('Removed Admin QR image.');
  };

  const handleActivateCustomOnFree = (e: React.FormEvent) => {
    e.preventDefault();
    const res = activateAdminOnFreeCustomDuration({
      days: Number(customDaysInput) || 0,
      months: Number(customMonthsInput) || 0,
      years: Number(customYearsInput) || 0,
    });
    if (!res.ok) {
      showToast(res.error || 'Enter a valid Days, Months, or Years duration.');
      return;
    }
    showToast(`Activated "On Free" Premium for ${res.label}. Will auto-lock on expiry.`);
  };

  const handleAcceptRequest = (requestId: string) => {
    const res = acceptPremiumPaymentRequest(requestId);
    if (!res.ok) {
      showToast(res.error || 'Could not accept request.');
      return;
    }
    showToast(
      `Approved Premium for ${res.subscription?.userName} (${res.subscription?.months}m ${res.subscription?.days}d).`
    );
  };

  const handleDeclineRequest = (requestId: string) => {
    const customReason =
      (declineReasonById[requestId] || '').trim() ||
      'Payment could not be verified on PhonePe / UPI statement. Please verify your UPI ID and amount paid.';
    const res = declinePremiumPaymentRequest(requestId, customReason);
    if (!res.ok) {
      showToast(res.error || 'Could not decline request.');
      return;
    }
    showToast('Declined request and delivered reason to user Notification inbox.');
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Top Banner */}
      <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#D4AF37]/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5 text-[#F5C542]" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              <span>Admin Premium Control Center</span>
              <span className="px-2 py-0.5 rounded bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F5C542] text-[10px] font-mono">
                {activeToggleCount}/{PREMIUM_SECTION_CATALOG.length} Sections Gated
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Manage QR Code &amp; UPI ID, 2-Year / Custom &ldquo;On Free&rdquo; duration (Days / Months / Years), per-section On/Off locks, and user payment approvals.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 ${
              isFreeActive
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
            }`}
          >
            {isFreeActive ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-emerald-300" />
                <span>Free Window Active</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-amber-300" />
                <span>Free Window Locked (Paid Mode)</span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* SECTION 1: Admin QR Code Image ("Open File") & UPI ID Edit */}
      <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222A3D] space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#F5C542]" />
              <span>1. Admin QR Code Photo Upload (&ldquo;Open File&rdquo;) &amp; UPI ID Management</span>
            </h4>
            <p className="text-[11px] text-slate-400">
              Upload your payment QR code photo from device storage and enter/edit your UPI ID. Changes sync immediately to User ☰ &rarr; Premium.
            </p>
          </div>
        </div>

        <form onSubmit={handleSavePaymentDetails} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* QR Code Preview + Open File Upload */}
          <div className="md:col-span-5 p-3.5 rounded-xl bg-[#07090F] border border-[#1E2638] flex flex-col items-center gap-3">
            <div className="w-44 h-44 rounded-xl bg-white p-2.5 border-2 border-[#D4AF37]/50 flex items-center justify-center overflow-hidden shadow-inner">
              {qrDraftUrl ? (
                <img
                  src={qrDraftUrl}
                  alt="Admin Payment QR Code"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center text-slate-700 p-2 space-y-1.5">
                  <QrCode className="w-14 h-14 mx-auto text-slate-800" />
                  <div className="text-[10px] font-semibold text-slate-700">
                    No Custom QR Photo Uploaded Yet
                  </div>
                  <div className="text-[9px] text-slate-500">
                    Click &ldquo;Open File&rdquo; below to upload QR image
                  </div>
                </div>
              )}
            </div>

            <input
              ref={qrFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleQrFileUpload}
              className="hidden"
            />

            <div className="flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={() => qrFileInputRef.current?.click()}
                className="flex-1 py-2 px-3 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/50 text-[#F5C542] font-semibold flex items-center justify-center gap-1.5"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Open File (Upload QR Photo)</span>
              </button>
              {qrDraftUrl && (
                <button
                  type="button"
                  onClick={handleRemoveQrImage}
                  className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200"
                  title="Remove QR Photo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Admin UPI ID Input & Save */}
          <div className="md:col-span-7 space-y-3">
            <div className="p-3.5 rounded-xl bg-[#07090F] border border-[#1E2638] space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-200 mb-1">
                  Admin Receiving UPI ID (PhonePe / GPay / Paytm / BHIM)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={upiDraft}
                    onChange={(e) => setUpiDraft(e.target.value)}
                    placeholder="e.g. yourname@ybl or merchant@okaxis"
                    className="flex-1 bg-[#101420] border border-[#28324B] rounded-lg px-3 py-2 text-white font-mono text-xs outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyText(upiDraft.trim(), 'admin_upi')}
                    className="px-3 py-2 rounded-lg bg-[#161C2B] hover:bg-[#1E263B] border border-[#2A3550] text-slate-200 flex items-center gap-1"
                  >
                    {copiedId === 'admin_upi' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 leading-relaxed">
                Currently displayed to users on <strong>☰ &rarr; Premium</strong>:{' '}
                <span className="font-mono text-[#F5C542]">{premiumConfig.adminUpiId}</span>
              </div>

              {paymentSaveError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-200 text-[11px]">
                  {paymentSaveError}
                </div>
              )}
              {paymentSaveMsg && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-[11px]">
                  {paymentSaveMsg}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Save Admin UPI ID &amp; QR Code</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* SECTION 2: Default 2-Year (730-Day) Free Premium & Admin "On Free" Custom Duration Control (Days, Months, Years) */}
      <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222A3D] space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-[#F5C542]" />
              <span>
                2. Default 2-Year (730-Day) Free Premium &amp; Admin &ldquo;On Free&rdquo; Custom Duration (Days / Months / Years)
              </span>
            </h4>
            <p className="text-[11px] text-slate-400">
              Free Premium runs for 2 Years (730 days) by default and automatically turns off / re-locks once time expires. Use &ldquo;On Free&rdquo; below to set any custom duration in Days, Months, or Years.
            </p>
          </div>
        </div>

        {/* Live Status & Countdown Box */}
        <div className="p-3.5 rounded-xl bg-[#07090F] border border-[#1E2638] grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-2.5 rounded-lg bg-[#101420] border border-[#222B40]">
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Free Premium Mode</div>
            <div className="text-xs font-semibold text-white mt-0.5 flex items-center gap-1.5">
              {isFreeActive ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {freeWindow.mode === 'admin_custom'
                      ? `Admin "On Free" Custom (${freeWindow.totalDays} Days)`
                      : 'Default 2-Year Free Window (730 Days)'}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-rose-400" />
                  <span>
                    {freeWindow.mode === 'expired_locked'
                      ? 'Auto-Locked (Timer Expired)'
                      : 'Locked / Off (Paid Required)'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#101420] border border-[#222B40]">
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">
              Live Remaining Time (Auto-Locks at 00s)
            </div>
            <div className="text-xs font-mono font-semibold text-[#F5C542] mt-0.5 tabular-nums">
              {isFreeActive ? formatDurationCountdown(freeRemainingMs) : '0D • 00h:00m:00s (LOCKED)'}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#101420] border border-[#222B40]">
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Window Timestamps</div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              <div>Start: {new Date(freeWindow.startAtMs).toLocaleDateString()}</div>
              <div>
                Expires: {new Date(freeWindow.expiresAtMs).toLocaleDateString()}{' '}
                {new Date(freeWindow.expiresAtMs).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Admin "On Free" Custom Duration Form */}
        <form onSubmit={handleActivateCustomOnFree} className="p-3.5 rounded-xl bg-[#07090F] border border-[#1E2638] space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-xs font-semibold text-white">
              Admin &ldquo;On Free&rdquo; Custom Duration Control (Enter Days, Months, and/or Years)
            </div>
            <div className="text-[11px] text-[#F5C542] font-mono">
              Calculated Total: {customPreview.label}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Years (1 Year = 365 Days)</label>
              <input
                type="number"
                min={0}
                max={20}
                value={customYearsInput}
                onChange={(e) => setCustomYearsInput(e.target.value)}
                className="w-full bg-[#101420] border border-[#28324B] rounded-lg px-3 py-2 text-white font-mono outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Months (1 Month = 30 Days)</label>
              <input
                type="number"
                min={0}
                max={120}
                value={customMonthsInput}
                onChange={(e) => setCustomMonthsInput(e.target.value)}
                className="w-full bg-[#101420] border border-[#28324B] rounded-lg px-3 py-2 text-white font-mono outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Days</label>
              <input
                type="number"
                min={0}
                max={3650}
                value={customDaysInput}
                onChange={(e) => setCustomDaysInput(e.target.value)}
                className="w-full bg-[#101420] border border-[#28324B] rounded-lg px-3 py-2 text-white font-mono outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Activate &ldquo;On Free&rdquo; ({customPreview.label})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetDefaultTwoYearFreePremium();
                setCustomYearsInput('2');
                setCustomMonthsInput('0');
                setCustomDaysInput('0');
                showToast('Reset Free Premium to default 2-Year (730-Day) window.');
              }}
              className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-medium flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Default 2-Year (730 Days) Free</span>
            </button>

            <button
              type="button"
              onClick={() => {
                deactivateAdminFreePremium();
                showToast(
                  'Free Premium turned OFF immediately. Gated sections now require an active Paid Subscription.'
                );
              }}
              className="px-3 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 font-medium flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Turn Off Free Premium Now (Enforce Paid Lock)</span>
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 3: All App Sections & Features with Individual On/Off Toggles */}
      <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222A3D] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#F5C542]" />
              <span>3. All App Sections &amp; Features — Individual Premium On/Off Toggles</span>
            </h4>
            <p className="text-[11px] text-slate-400">
              When a section toggle is <strong>ON</strong>, users must hold active Premium to open/use that section. When <strong>OFF</strong>, it stays open normally.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAllPremiumSectionLocks(true);
                showToast('Turned ON Premium gating for all 22 Dark Create sections.');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/50 text-[#F5C542] font-semibold"
            >
              Turn All ON
            </button>
            <button
              type="button"
              onClick={() => {
                setAllPremiumSectionLocks(false);
                showToast('Turned OFF Premium gating for all sections (All Open).');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium"
            >
              Turn All OFF
            </button>
          </div>
        </div>

        {/* Search Filter */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={sectionSearch}
            onChange={(e) => setSectionSearch(e.target.value)}
            placeholder="Filter app sections (e.g., Menu, My Projects, Install, API, Guard, Profile, Create App, 3D Models, Quiz)..."
            className="w-full bg-[#07090F] border border-[#1E2638] rounded-lg pl-8 pr-3 py-2 text-white outline-none focus:border-[#D4AF37]"
          />
        </div>

        {/* Grid of All Sections with Dedicated On/Off Toggle Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredSections.map((sec) => {
            const isOn = Boolean(premiumConfig.sectionLocks?.[sec.key]);
            return (
              <div
                key={sec.key}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                  isOn
                    ? 'bg-[#D4AF37]/10 border-[#D4AF37]/50'
                    : 'bg-[#07090F] border-[#1E2638]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white truncate">{sec.label}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#141926] border border-[#242D42] text-[10px] text-slate-400 shrink-0">
                      {sec.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{sec.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    togglePremiumSectionLock(sec.key as PremiumSectionKey);
                    showToast(
                      `${sec.label}: Premium Lock turned ${!isOn ? 'ON (Gated)' : 'OFF (Open)'}.`
                    );
                  }}
                  className={`px-3 py-1.5 rounded-lg font-semibold text-[11px] flex items-center gap-1.5 shrink-0 border transition-all ${
                    isOn
                      ? 'bg-[#D4AF37] text-[#090B10] border-[#F5C542] shadow-sm'
                      : 'bg-[#131824] text-slate-300 border-[#28324B] hover:border-slate-500'
                  }`}
                >
                  {isOn ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>ON (Premium)</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3.5 h-3.5 text-slate-400" />
                      <span>OFF (Open)</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 4: Dedicated Admin Premium Notification & Approval Queue */}
      <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222A3D] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#F5C542]" />
              <span>4. Dedicated Admin Premium Notification &amp; Payment Approval Queue</span>
              {pendingRequestsCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 text-[10px] font-mono">
                  {pendingRequestsCount} Pending Verification
                </span>
              )}
            </h4>
            <p className="text-[11px] text-slate-400">
              Cross-verify incoming user payment requests against your PhonePe / UPI notifications. Accept activates Paid Premium for the exact calculated months &amp; days; Decline sends your custom reason to the user&apos;s Notification inbox.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {(['all', 'pending', 'accepted', 'declined'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setQueueFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize border ${
                  queueFilter === st
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#F5C542]'
                    : 'bg-[#07090F] border-[#1E2638] text-slate-400 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#07090F] border border-[#1E2638] text-center text-slate-400 space-y-1">
            <Wallet className="w-6 h-6 mx-auto text-slate-500" />
            <div className="text-xs font-medium text-slate-300">
              No Premium payment requests in this view
            </div>
            <div className="text-[11px] text-slate-500">
              When users submit a payment from ☰ &rarr; Premium, their UPI ID, amount paid, and auto-calculated months &amp; days will appear here for Accept / Decline verification.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRequests.map((req) => {
              const isPending = req.status === 'pending';
              const sub = userPaidSubscriptions[req.userKey];
              const subRemainingMs =
                sub && sub.active && sub.expiresAtMs > nowMs
                  ? Math.max(0, sub.expiresAtMs - nowMs)
                  : 0;

              return (
                <div
                  key={req.id}
                  className={`p-4 rounded-xl border space-y-3 ${
                    req.status === 'pending'
                      ? 'bg-[#07090F] border-[#D4AF37]/45'
                      : req.status === 'accepted'
                        ? 'bg-emerald-950/15 border-emerald-500/35'
                        : 'bg-rose-950/15 border-rose-500/35'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-white">{req.userName}</span>
                        {req.userEmail && (
                          <span className="text-[11px] font-mono text-slate-300">
                            ({req.userEmail})
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-[#141926] border border-[#242D42] text-[10px] font-mono text-slate-400">
                          App ID: {req.userAppId}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Submitted: {new Date(req.createdAt).toLocaleString()}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase tracking-wider border ${
                        req.status === 'pending'
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                          : req.status === 'accepted'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                            : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>

                  {/* Payment & Calculated Duration Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-lg bg-[#101420] border border-[#20283D]">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">Amount Paid</div>
                      <div className="text-sm font-mono font-bold text-[#F5C542] mt-0.5">
                        ₹{req.amountPaid.toLocaleString()}
                        {req.discountPercent > 0 && (
                          <span className="ml-1.5 text-[10px] text-emerald-300 font-normal">
                            ({req.discountPercent}% Offer)
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">
                        Auto-Calculated Duration
                      </div>
                      <div className="text-xs font-semibold text-white mt-0.5">
                        {req.calculatedMonths} Month{req.calculatedMonths === 1 ? '' : 's'},{' '}
                        {req.calculatedDays} Day{req.calculatedDays === 1 ? '' : 's'}{' '}
                        <span className="text-slate-400 font-mono">({req.totalDays}d total)</span>
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">
                        User UPI ID (Verify on PhonePe)
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-xs text-emerald-300 truncate">
                          {req.userUpiId}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(req.userUpiId, `req_upi_${req.id}`)}
                          className="px-2 py-0.5 rounded bg-[#182032] hover:bg-[#222D46] border border-[#2D3A59] text-[10px] text-slate-200 flex items-center gap-1 shrink-0"
                        >
                          {copiedId === `req_upi_${req.id}` ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>Copy</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {req.transactionNote && (
                    <div className="text-[11px] text-slate-300 bg-[#101420] px-3 py-1.5 rounded-lg border border-[#20283D]">
                      <span className="text-slate-400">User Payment Note / UTR:</span>{' '}
                      <span className="font-mono">{req.transactionNote}</span>
                    </div>
                  )}

                  {req.status === 'accepted' && sub && (
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-[11px] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Active Subscription Countdown:{' '}
                        <strong className="font-mono">
                          {subRemainingMs > 0
                            ? formatDurationCountdown(subRemainingMs)
                            : 'Expired & Auto-Locked'}
                        </strong>
                      </span>
                      <span className="font-mono text-[10px]">
                        Expires: {new Date(sub.expiresAtMs).toLocaleString()}
                      </span>
                    </div>
                  )}

                  {req.status === 'declined' && req.declineReason && (
                    <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-200 text-[11px]">
                      <strong>Decline Reason Sent to User Inbox:</strong> {req.declineReason}
                    </div>
                  )}

                  {/* Accept / Decline Controls with Custom Decline Reason Input */}
                  {isPending && (
                    <div className="pt-1 space-y-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">
                          Decline Reason / Message (sent to user&apos;s Notification inbox if declined)
                        </label>
                        <input
                          type="text"
                          value={declineReasonById[req.id] || ''}
                          onChange={(e) =>
                            setDeclineReasonById((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          placeholder="e.g. Payment of ₹1,500 not received from this UPI ID on PhonePe. Please check UTR/UPI and resubmit."
                          className="w-full bg-[#101420] border border-[#28324B] rounded-lg px-3 py-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleAcceptRequest(req.id)}
                          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07110B] font-semibold flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            Accept &amp; Activate ({req.calculatedMonths}m {req.calculatedDays}d)
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeclineRequest(req.id)}
                          className="px-4 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/45 text-rose-200 font-semibold flex items-center gap-1.5"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Decline &amp; Send Reason to User</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Active User Paid Subscriptions Summary */}
        {activePaidSubsList.length > 0 && (
          <div className="pt-3 border-t border-[#1E2638] space-y-2">
            <div className="text-xs font-semibold text-white">
              Active &amp; Tracked User Paid Subscriptions ({activePaidSubsList.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {activePaidSubsList.map((sub) => {
                const rem =
                  sub.active && sub.expiresAtMs > nowMs ? Math.max(0, sub.expiresAtMs - nowMs) : 0;
                return (
                  <div
                    key={sub.userKey}
                    className="p-2.5 rounded-lg bg-[#07090F] border border-[#1E2638] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {sub.userName} {sub.userEmail ? `(${sub.userEmail})` : ''}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Paid ₹{sub.amountPaid.toLocaleString()} • {sub.months}m {sub.days}d ({sub.totalDays}d)
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-[11px] font-mono font-semibold ${
                          rem > 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {rem > 0 ? formatDurationCountdown(rem) : 'Auto-Locked (Expired)'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

AdminPremiumSectionPanel.displayName = 'AdminPremiumSectionPanel';
