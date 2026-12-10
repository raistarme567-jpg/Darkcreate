import React, { useMemo, useState } from 'react';
import { Bell, Check, Copy, Crown, Mail, ShieldAlert, ShieldCheck, Trash2, UserX, Wallet, X } from 'lucide-react';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';

export const NotificationsModal: React.FC = () => {
  const isNotificationsOpen = useRuntimeStore((s) => s.isNotificationsOpen);
  const setNotificationsOpen = useRuntimeStore((s) => s.setNotificationsOpen);
  const setPremiumModalOpen = useRuntimeStore((s) => s.setPremiumModalOpen);
  const pendingOtpEmail = useRuntimeStore((s) => s.pendingOtpEmail);
  const showToast = useRuntimeStore((s) => s.showToast);

  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const notifications = usePlatformStore((s) => s.notifications);
  const markNotificationRead = usePlatformStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = usePlatformStore((s) => s.markAllNotificationsRead);
  const clearNotifications = usePlatformStore((s) => s.clearNotifications);

  const [copiedOtpId, setCopiedOtpId] = useState<string | null>(null);

  const visibleNotifications = useMemo(() => {
    const activePendingEmail = (pendingOtpEmail || '').trim().toLowerCase();
    if (!authSession.signedIn) {
      if (!activePendingEmail) return [];
      return notifications.filter(
        (n) =>
          n.targetType === 'welcome_otp' &&
          (n.recipientEmail || '').trim().toLowerCase() === activePendingEmail
      );
    }

    const activeEmail = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
    return notifications.filter((n) => {
      const recip = (n.recipientEmail || '').trim().toLowerCase();
      if (n.targetType === 'welcome_otp') {
        return Boolean(activeEmail) && recip === activeEmail;
      }
      if (!recip || recip === 'all') return true;
      return activeEmail ? recip === activeEmail : true;
    });
  }, [notifications, authSession.signedIn, authSession.email, creatorProfile.email, pendingOtpEmail]);

  if (!isNotificationsOpen) return null;

  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const handleCopyOtp = async (e: React.MouseEvent, id: string, code: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedOtpId(id);
      markNotificationRead(id);
      showToast('6-digit OTP copied.');
      window.setTimeout(() => {
        setCopiedOtpId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      showToast('Copy failed. Please enter the code shown.');
    }
  };

  return (
    <div className="fixed inset-0 z-[78] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-[#10141F] border border-[#D4AF37]/35 shadow-2xl flex flex-col max-h-[84vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#20273B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] text-rose-200 tabular-nums">
                    {unreadCount} unread
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Welcome verification OTPs, payout alerts &amp; account notices
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="px-2.5 py-1 rounded-lg bg-[#182032] hover:bg-[#222B42] border border-[#2B3752] text-[11px] text-slate-200 flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-3 h-3" />
                <span>Mark all read</span>
              </button>
            )}
            {authSession.signedIn && visibleNotifications.length > 0 && (
              <button
                type="button"
                onClick={clearNotifications}
                className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/35 text-[11px] text-rose-200 flex items-center gap-1 whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setNotificationsOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
          {visibleNotifications.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Bell className="w-7 h-7 text-slate-600 mx-auto" />
              <div className="text-sm font-medium text-slate-300">No Notifications Yet</div>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                {authSession.signedIn
                  ? 'Real payout approvals, referral bonuses, and account alerts will appear here.'
                  : 'Sign in to receive real-time account, referral, and payout notifications.'}
              </p>
            </div>
          ) : (
            visibleNotifications.map((n) => {
              const isWelcomeOtp = n.targetType === 'welcome_otp';
              const isPremium = n.targetType === 'premium';
              const isNegative =
                n.action === 'banned' ||
                n.action === 'removed' ||
                n.action === 'payout_declined' ||
                n.action === 'premium_declined';
              const isPayout = n.targetType === 'payout';
              const targetPrefix = isWelcomeOtp
                ? 'Welcome'
                : isPremium
                ? 'Premium'
                : isPayout
                ? 'Payout'
                : n.targetType === 'app'
                ? 'App'
                : 'Profile';
              const actionLabel = isWelcomeOtp
                ? 'Verify OTP'
                : n.action === 'payout_approved' || n.action === 'premium_approved'
                ? 'Approved'
                : n.action === 'payout_declined' || n.action === 'premium_declined'
                ? 'Declined'
                : n.action;
              return (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.read) markNotificationRead(n.id);
                  }}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                    n.read
                      ? 'bg-[#0B0E16] border-[#1D2436] opacity-85'
                      : isWelcomeOtp
                      ? 'bg-cyan-500/10 border-cyan-500/35'
                      : isNegative
                      ? 'bg-rose-500/10 border-rose-500/35'
                      : 'bg-emerald-500/10 border-emerald-500/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isWelcomeOtp ? (
                        <Mail className="w-4 h-4 text-cyan-400 shrink-0" />
                      ) : isPremium ? (
                        <Crown
                          className={`w-4 h-4 shrink-0 ${
                            isNegative ? 'text-rose-400' : 'text-[#F5C542]'
                          }`}
                        />
                      ) : isPayout ? (
                        <Wallet
                          className={`w-4 h-4 shrink-0 ${
                            isNegative ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        />
                      ) : n.action === 'removed' ? (
                        <UserX className="w-4 h-4 text-rose-400 shrink-0" />
                      ) : isNegative ? (
                        <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      <span className="font-semibold text-white truncate">
                        {targetPrefix}: {n.targetName}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          isWelcomeOtp
                            ? 'bg-cyan-500/20 text-cyan-200'
                            : isNegative
                            ? 'bg-rose-500/20 text-rose-200'
                            : 'bg-emerald-500/20 text-emerald-200'
                        }`}
                      >
                        {actionLabel}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="p-2 rounded-lg bg-[#080B12] border border-[#1E2538] text-[11px] text-slate-200">
                    <span className="text-slate-400 font-medium">
                      {isWelcomeOtp || isPayout
                        ? 'Notice: '
                        : n.action === 'premium_declined'
                        ? 'Admin Decline Reason: '
                        : 'Reason: '}
                    </span>
                    <span>{n.reason}</span>
                  </div>

                  {n.action === 'premium_declined' && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markNotificationRead(n.id);
                          setNotificationsOpen(false);
                          setPremiumModalOpen(true);
                        }}
                        className="px-3 py-1 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/45 text-[#F5C542] text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Crown className="w-3.5 h-3.5" />
                        <span>Open ☰ &rarr; Premium to Resubmit</span>
                      </button>
                    </div>
                  )}

                  {isWelcomeOtp && n.otpCode && (
                    <div className="p-2.5 rounded-lg bg-[#0B1322] border border-cyan-500/35 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          6-Digit Verification OTP
                        </div>
                        <div className="text-base font-mono font-bold tracking-widest text-cyan-300 mt-0.5">
                          {n.otpCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleCopyOtp(e, n.id, n.otpCode || '')}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-500/45 text-cyan-200 font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {copiedOtpId === n.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy OTP</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {!n.read && (
                    <div className="text-[10px] text-[#F5C542] font-medium">
                      Tap to mark as read
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

