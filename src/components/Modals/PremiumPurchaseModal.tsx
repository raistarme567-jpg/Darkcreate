import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Lock,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Unlock,
  Wallet,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  calculatePremiumDurationFromAmount,
  evaluateUserPremiumAccess,
  formatDurationCountdown,
  PREMIUM_PLANS,
  PREMIUM_SECTION_CATALOG,
} from '../../services/PremiumService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { DarkCreateLogo } from '../Brand/DarkCreateLogo';

export const PremiumPurchaseModal: React.FC = React.memo(() => {
  const isPremiumModalOpen = useRuntimeStore((s) => s.isPremiumModalOpen);
  const premiumGatedSectionLabel = useRuntimeStore((s) => s.premiumGatedSectionLabel);
  const setPremiumModalOpen = useRuntimeStore((s) => s.setPremiumModalOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const premiumConfig = usePlatformStore((s) => s.premiumConfig);
  const premiumPaymentRequests = usePlatformStore((s) => s.premiumPaymentRequests);
  const userPaidSubscriptions = usePlatformStore((s) => s.userPaidSubscriptions);
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const submitPremiumPaymentRequest = usePlatformStore((s) => s.submitPremiumPaymentRequest);
  const checkAndAutoLockExpiredPremium = usePlatformStore((s) => s.checkAndAutoLockExpiredPremium);

  const [amountInput, setAmountInput] = useState<string>('1500');
  const [userUpiInput, setUserUpiInput] = useState<string>('');
  const [transactionNoteInput, setTransactionNoteInput] = useState<string>('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [copiedAdminUpi, setCopiedAdminUpi] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isPremiumModalOpen) return;
    checkAndAutoLockExpiredPremium();
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
      checkAndAutoLockExpiredPremium();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPremiumModalOpen, checkAndAutoLockExpiredPremium]);

  const activeUserEmail = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
  const activeUserAppId = creatorProfile.userAppId || '';

  const currentUserSubscription = useMemo(() => {
    if (activeUserEmail && userPaidSubscriptions[activeUserEmail]) {
      return userPaidSubscriptions[activeUserEmail];
    }
    if (activeUserAppId && userPaidSubscriptions[activeUserAppId]) {
      return userPaidSubscriptions[activeUserAppId];
    }
    // Fallback to any active subscription entry in local profile
    const allSubs = Object.values(userPaidSubscriptions);
    return allSubs[0] || null;
  }, [activeUserEmail, activeUserAppId, userPaidSubscriptions]);

  const accessStatus = useMemo(() => {
    return evaluateUserPremiumAccess({
      premiumConfig,
      userSubscription: currentUserSubscription,
      nowMs,
    });
  }, [premiumConfig, currentUserSubscription, nowMs]);

  const durationCalc = useMemo(() => {
    const numeric = Number(amountInput.replace(/[^0-9.]/g, '')) || 0;
    return calculatePremiumDurationFromAmount(numeric);
  }, [amountInput]);

  const myPaymentRequests = useMemo(() => {
    return premiumPaymentRequests.filter((r) => {
      if (activeUserEmail && r.userEmail.toLowerCase() === activeUserEmail) return true;
      if (activeUserAppId && r.userAppId === activeUserAppId) return true;
      return true;
    });
  }, [premiumPaymentRequests, activeUserEmail, activeUserAppId]);

  const gatedSectionsList = useMemo(() => {
    return PREMIUM_SECTION_CATALOG.filter((s) => Boolean(premiumConfig.sectionLocks?.[s.key]));
  }, [premiumConfig.sectionLocks]);

  if (!isPremiumModalOpen) return null;

  const handleCopyAdminUpi = () => {
    try {
      void navigator.clipboard.writeText(premiumConfig.adminUpiId);
      setCopiedAdminUpi(true);
      showToast(`Copied Admin UPI ID: ${premiumConfig.adminUpiId}`);
      window.setTimeout(() => setCopiedAdminUpi(false), 1800);
    } catch {
      showToast('Unable to copy UPI ID.');
    }
  };

  const handleSelectPlan = (offerPrice: number) => {
    setAmountInput(String(offerPrice));
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    const numericAmount = Number(amountInput.replace(/[^0-9.]/g, '')) || 0;
    const res = submitPremiumPaymentRequest({
      amountPaid: numericAmount,
      userUpiId: userUpiInput,
      transactionNote: transactionNoteInput,
    });

    if (!res.ok || !res.request) {
      setSubmitError(res.error || 'Unable to submit payment request.');
      return;
    }

    setSubmitSuccess(
      `Payment request of ₹${res.request.amountPaid.toLocaleString()} for ${res.request.calculatedMonths} Month(s), ${res.request.calculatedDays} Day(s) (${res.request.totalDays} days total) submitted to Admin Premium Queue! Once Admin verifies your UPI payment (${res.request.userUpiId}) and clicks Accept, your Premium will activate immediately.`
    );
    setUserUpiInput('');
    setTransactionNoteInput('');
    showToast('Payment request sent to Admin Premium Queue for verification!');
  };

  return (
    <div className="fixed inset-0 z-[72] bg-black/80 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-[#10131D] border border-[#D4AF37]/45 shadow-2xl flex flex-col overflow-hidden text-xs">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#20273B] flex items-center justify-between gap-3 shrink-0 bg-[#0B0E16]">
          <div className="flex items-center gap-2.5">
            <DarkCreateLogo size={28} />
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#F5C542]" />
                <span>Dark Create · Premium Plans &amp; Instant QR / UPI Upgrade</span>
              </h3>
              <p className="text-[11px] text-slate-400">
                1 to 5 Month Plans (Up to 40% OFF) • Auto-Detected Months &amp; Days • Zero-Lag 2GB–12GB+ Engine Support
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPremiumModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto gpu-scroll p-4 sm:p-5 space-y-5">
          {/* Gated Section Alert if user clicked a locked section */}
          {premiumGatedSectionLabel && !accessStatus.hasActivePremium && (
            <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/45 flex items-start gap-3">
              <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-xs font-semibold text-amber-100">
                  &ldquo;{premiumGatedSectionLabel}&rdquo; Requires Active Dark Create Premium
                </div>
                <p className="text-[11px] text-amber-200/90">
                  The Admin has enabled Premium gating for <strong>{premiumGatedSectionLabel}</strong>, and the Free Premium window is currently locked/expired. Choose a 1-to-5 month plan below and submit your UPI payment to unlock instant access.
                </p>
              </div>
            </div>
          )}

          {/* Current Premium Access & 2-Year / Paid Countdown Status Card */}
          <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#242D44] grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-[#101522] border border-[#222B40] space-y-1">
              <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                Your Current Premium Status
              </div>
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                {accessStatus.hasActivePremium ? (
                  <>
                    <Unlock className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-emerald-300">{accessStatus.activeSourceLabel}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                    <span className="text-rose-300">Locked (Subscription Required)</span>
                  </>
                )}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#101522] border border-[#222B40] space-y-1">
              <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <CalendarClock className="w-3 h-3 text-[#F5C542]" />
                <span>Free Window (Default 2-Year / Custom)</span>
              </div>
              <div className="text-xs font-mono font-semibold text-[#F5C542] tabular-nums">
                {accessStatus.isFreePremiumActive
                  ? formatDurationCountdown(accessStatus.freeRemainingMs)
                  : 'Ended / Locked by Admin'}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#101522] border border-[#222B40] space-y-1">
              <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Crown className="w-3 h-3 text-emerald-400" />
                <span>Paid Subscription Timer</span>
              </div>
              <div className="text-xs font-mono font-semibold text-emerald-300 tabular-nums">
                {accessStatus.isPaidSubscriptionActive
                  ? formatDurationCountdown(accessStatus.paidRemainingMs)
                  : 'No Active Paid Plan'}
              </div>
            </div>
          </div>

          {/* 1-Month to 5-Month Pricing Plans & Offer Structure */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#F5C542]" />
                  <span>Select Your Premium Plan (1 Month to 5 Months Maximum)</span>
                </h4>
                <p className="text-[11px] text-slate-400">
                  Base rate is ₹1,000 for 1 Month (30 days). Special multi-month discounted offers save up to 40% OFF!
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F5C542] text-[11px] font-semibold">
                Max Duration: 5 Months (150 Days)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {PREMIUM_PLANS.map((plan) => {
                const isSelected = Number(amountInput) === plan.offerPrice;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => handleSelectPlan(plan.offerPrice)}
                    className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2.5 relative ${
                      isSelected
                        ? 'bg-[#D4AF37]/15 border-[#F5C542] shadow-lg'
                        : 'bg-[#0B0E16] border-[#222A3D] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            plan.isOffer
                              ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                              : 'bg-slate-800 border border-slate-700 text-slate-300'
                          }`}
                        >
                          {plan.badge}
                        </span>
                      </div>

                      <div className="text-sm font-bold text-white pt-0.5">{plan.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {plan.months} Month{plan.months === 1 ? '' : 's'} ({plan.days} Days)
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#1F273B]">
                      {plan.isOffer && (
                        <div className="text-[11px] text-slate-500 line-through font-mono">
                          Standard: ₹{plan.standardPrice.toLocaleString()}
                        </div>
                      )}
                      <div className="text-base font-extrabold font-mono text-[#F5C542]">
                        ₹{plan.offerPrice.toLocaleString()}
                      </div>
                      {plan.discountPercent > 0 ? (
                        <div className="text-[10px] text-emerald-300 font-semibold">
                          {plan.discountPercent}% OFF • Save ₹
                          {(plan.standardPrice - plan.offerPrice).toLocaleString()}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-400">Full Standard Price</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Section: Admin QR Code + Admin UPI ID + User Amount & UPI Submission Form */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            {/* Left: Admin QR Code Image & Admin UPI ID */}
            <div className="md:col-span-5 p-4 rounded-xl bg-[#0B0E16] border border-[#222A3D] flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-[#F5C542]" />
                  <span>Step 1: Scan Admin QR or Pay via UPI ID</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Scan the QR code below or copy the Admin UPI ID to pay using PhonePe, Google Pay, Paytm, or any UPI app.
                </p>
              </div>

              <div className="w-48 h-48 mx-auto rounded-xl bg-white p-3 border-2 border-[#D4AF37] flex items-center justify-center overflow-hidden shadow-md">
                {premiumConfig.adminQrImageUrl ? (
                  <img
                    src={premiumConfig.adminQrImageUrl}
                    alt="Admin Payment QR Code"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center text-slate-800 space-y-1.5 p-2">
                    <QrCode className="w-16 h-16 mx-auto text-[#0B0E16]" />
                    <div className="text-[11px] font-bold text-slate-900">
                      Dark Create Official UPI QR
                    </div>
                    <div className="text-[10px] font-mono text-slate-600 break-all">
                      {premiumConfig.adminUpiId}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#07090F] border border-[#1E2638] space-y-1.5">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                  Admin Receiving UPI ID
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#F5C542] truncate">
                    {premiumConfig.adminUpiId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAdminUpi}
                    className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/50 text-[#F5C542] text-[11px] font-semibold flex items-center gap-1 shrink-0"
                  >
                    {copiedAdminUpi ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy UPI</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: User Amount Auto-Calculator + User UPI ID Submission */}
            <form
              onSubmit={handleSubmitPayment}
              className="md:col-span-7 p-4 rounded-xl bg-[#0B0E16] border border-[#222A3D] flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-[#F5C542]" />
                    <span>Step 2: Enter Amount Paid &amp; Your UPI ID for Admin Approval</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Months and days are automatically calculated from your entered amount. Admin will cross-verify your UPI ID against PhonePe notifications and activate your plan.
                  </p>
                </div>

                {/* Amount Input */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-200 mb-1">
                    Amount Paid (₹) — Click a Plan Above or Type Amount
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={50000}
                    step={1}
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="Enter amount paid (e.g. 1000, 1500, 2000, 3000, 4000)"
                    className="w-full bg-[#07090F] border border-[#28324B] rounded-lg px-3 py-2 text-white font-mono text-sm outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {/* Live Auto-Detected Months & Days Display */}
                <div className="p-3 rounded-xl bg-[#07090F] border border-[#D4AF37]/45 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">
                      Auto-Detected Premium Duration
                    </span>
                    {durationCalc.discountPercent > 0 && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold">
                        {durationCalc.discountPercent}% Discount Applied • Save ₹
                        {durationCalc.savings.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-[#F5C542] flex items-center gap-2">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>
                      {durationCalc.months} Month{durationCalc.months === 1 ? '' : 's'},{' '}
                      {durationCalc.days} Day{durationCalc.days === 1 ? '' : 's'}{' '}
                      <span className="text-xs font-mono text-slate-300">
                        ({durationCalc.totalDays} Days Total)
                      </span>
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Automatically expires and re-locks after exact {durationCalc.totalDays}-day duration ends.
                  </div>
                </div>

                {/* User UPI ID Input */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-200 mb-1">
                    Your UPI ID (Used to Send the Payment) *
                  </label>
                  <input
                    type="text"
                    required
                    value={userUpiInput}
                    onChange={(e) => setUserUpiInput(e.target.value)}
                    placeholder="e.g. yourname@ybl, mobile@upi, or name@okicici"
                    className="w-full bg-[#07090F] border border-[#28324B] rounded-lg px-3 py-2 text-white font-mono text-xs outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {/* Optional UTR / Payment Note */}
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    UTR / Transaction Reference or Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={transactionNoteInput}
                    onChange={(e) => setTransactionNoteInput(e.target.value)}
                    placeholder="Optional 12-digit UTR or PhonePe sender name"
                    className="w-full bg-[#07090F] border border-[#28324B] rounded-lg px-3 py-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {submitError && (
                  <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-200 text-[11px] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{submitError}</span>
                  </div>
                )}

                {submitSuccess && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-[11px] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>{submitSuccess}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-bold text-xs flex items-center justify-center gap-2 shadow-md"
              >
                <Send className="w-4 h-4" />
                <span>
                  Submit Payment Request (₹{durationCalc.amount.toLocaleString()} &rarr;{' '}
                  {durationCalc.months}m {durationCalc.days}d)
                </span>
              </button>
            </form>
          </div>

          {/* Heavy Project Zero-Lag Architecture Status & Gated Sections Overview */}
          <div className="p-3.5 rounded-xl bg-[#0B0E16] border border-[#222A3D] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4 text-emerald-300" />
              </div>
              <div>
                <div className="text-xs font-semibold text-white">
                  Zero-Lag Heavy Project Engine (2GB–3GB up to 10GB–12GB+ Apps &amp; Games)
                </div>
                <div className="text-[11px] text-slate-400">
                  60FPS chunked frame-budgeted streaming, on-demand 3D mesh virtualization &amp; automatic buffer hygiene active.
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-300 font-mono">
              Admin Gated Sections: {gatedSectionsList.length} / {PREMIUM_SECTION_CATALOG.length}
            </div>
          </div>

          {/* User's Payment Request History */}
          {myPaymentRequests.length > 0 && (
            <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222A3D] space-y-2.5">
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#F5C542]" />
                <span>Your Premium Payment Requests ({myPaymentRequests.length})</span>
              </div>

              <div className="space-y-2">
                {myPaymentRequests.slice(0, 8).map((req) => (
                  <div
                    key={req.id}
                    className="p-3 rounded-lg bg-[#07090F] border border-[#1E2638] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-white">
                        ₹{req.amountPaid.toLocaleString()} &rarr; {req.calculatedMonths} Month(s),{' '}
                        {req.calculatedDays} Day(s) ({req.totalDays} Days)
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        UPI: {req.userUpiId} • {new Date(req.createdAt).toLocaleString()}
                      </div>
                      {req.status === 'declined' && req.declineReason && (
                        <div className="text-[11px] text-rose-300 pt-0.5">
                          <strong>Admin Decline Reason:</strong> {req.declineReason}
                        </div>
                      )}
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase border ${
                        req.status === 'pending'
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                          : req.status === 'accepted'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                            : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      {req.status === 'pending'
                        ? 'Pending Admin Verification'
                        : req.status === 'accepted'
                          ? 'Accepted & Active'
                          : 'Declined'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

PremiumPurchaseModal.displayName = 'PremiumPurchaseModal';
