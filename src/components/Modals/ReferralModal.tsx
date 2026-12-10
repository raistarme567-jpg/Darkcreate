import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  DollarSign,
  Gift,
  Link2,
  Percent,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  buildInviteLinkUrl,
  formatUsd,
  REFERRAL_SIGNUP_BONUS_USD,
} from '../../services/MonetizationService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';

export const ReferralModal: React.FC = React.memo(() => {
  const isReferralOpen = useRuntimeStore((s) => s.isReferralOpen);
  const setReferralOpen = useRuntimeStore((s) => s.setReferralOpen);
  const setAdsManagerOpen = useRuntimeStore((s) => s.setAdsManagerOpen);
  const setSettingsOpen = useRuntimeStore((s) => s.setSettingsOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const referralState = usePlatformStore((s) => s.referralState);
  const ensureUserInviteCode = usePlatformStore((s) => s.ensureUserInviteCode);
  const redeemInviteCode = usePlatformStore((s) => s.redeemInviteCode);

  const [copiedLink, setCopiedLink] = useState(false);
  const [redeemCodeInput, setRedeemCodeInput] = useState('');
  const [joinerEmailInput, setJoinerEmailInput] = useState('');
  const [joinerNameInput, setJoinerNameInput] = useState('');
  const [redeemFeedback, setRedeemFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (isReferralOpen) {
      ensureUserInviteCode();
      setRedeemFeedback(null);
    }
  }, [isReferralOpen, ensureUserInviteCode]);

  if (!isReferralOpen) return null;

  const inviteCode = referralState.inviteCode || 'DCCREATOR';
  const inviteLinkUrl = buildInviteLinkUrl(inviteCode);
  const totalReferralRevenue =
    (referralState.bonusEarnedUsd || 0) + (referralState.commissionEarnedUsd || 0);

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLinkUrl);
      setCopiedLink(true);
      showToast('Referral invite link copied.');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showToast(`Invite Link: ${inviteLinkUrl}`);
    }
  };

  const handleApplyInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const res = redeemInviteCode(redeemCodeInput, joinerNameInput, joinerEmailInput);
    setRedeemFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setRedeemCodeInput('');
      setJoinerEmailInput('');
      setJoinerNameInput('');
      showToast(res.message);
    }
  };

  return (
    <div className="fixed inset-0 z-[74] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#0F131E] border border-[#D4AF37]/40 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#20273B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white truncate">
                Referral &amp; Invite Program
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Earn ${REFERRAL_SIGNUP_BONUS_USD.toFixed(3)} per invited user + 0.01% ongoing revenue share
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReferralOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto gpu-scroll p-5 space-y-5 text-xs">
          {/* Unique Invite Link Card */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-[#141A2C] to-[#0A0E17] border border-[#D4AF37]/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Link2 className="w-4 h-4 text-[#F5C542]" />
                <span>Your Unique Invite Link</span>
              </div>
              <span className="text-[11px] font-mono text-[#F5C542] bg-[#090C14] border border-[#D4AF37]/30 px-2.5 py-0.5 rounded">
                Code: /{inviteCode}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 px-3 py-2 rounded-lg bg-[#090C14] border border-[#252E44] font-mono text-[11px] text-cyan-300 truncate select-all">
                {inviteLinkUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied Link</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Share this invite link formatted with your profile code (<span className="text-slate-200 font-mono">/invite/{inviteCode}</span>). When a new user registers through your link, your profile automatically receives a <strong className="text-emerald-300">${REFERRAL_SIGNUP_BONUS_USD.toFixed(3)} instant bonus</strong> plus <strong className="text-[#F5C542]">0.01%</strong> of their ongoing earnings.
            </p>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
            <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3 text-cyan-400" />
                <span>Invited Users</span>
              </div>
              <div className="text-lg font-bold text-white mt-1">
                {referralState.invitedCount.toLocaleString()}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Gift className="w-3 h-3 text-emerald-400" />
                <span>Bonus Earned</span>
              </div>
              <div className="text-lg font-bold text-emerald-300 mt-1">
                {formatUsd(referralState.bonusEarnedUsd)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#111624] border border-[#242D42] perf-card">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Percent className="w-3 h-3 text-purple-400" />
                <span>0.01% Share</span>
              </div>
              <div className="text-lg font-bold text-purple-300 mt-1">
                {formatUsd(referralState.commissionEarnedUsd)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#111624] border border-[#D4AF37]/40 perf-card">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <DollarSign className="w-3 h-3 text-[#F5C542]" />
                <span>Total Earned</span>
              </div>
              <div className="text-lg font-bold text-[#F5C542] mt-1">
                {formatUsd(totalReferralRevenue)}
              </div>
            </div>
          </div>

          {referralState.referredByCode && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-[11px] text-emerald-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                You joined via invite code <strong className="font-mono">{referralState.referredByCode}</strong>.
              </span>
            </div>
          )}

          {/* Join / Register via Invite Code */}
          <form
            onSubmit={handleApplyInvite}
            className="p-4 rounded-xl bg-[#0B0E17] border border-[#232C42] space-y-3"
          >
            <div className="font-semibold text-white">
              Apply an Invite Code / Register Invited Member
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={redeemCodeInput}
                onChange={(e) => setRedeemCodeInput(e.target.value)}
                placeholder="Invite code (e.g. DCXXXXXX)"
                className="bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
              />
              <input
                type="text"
                value={joinerNameInput}
                onChange={(e) => setJoinerNameInput(e.target.value)}
                placeholder="Member name (optional)"
                className="bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
              />
              <input
                type="email"
                value={joinerEmailInput}
                onChange={(e) => setJoinerEmailInput(e.target.value)}
                placeholder="Member email (if redeeming own link)"
                className="bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
              />
            </div>

            {redeemFeedback && (
              <div
                className={`p-2.5 rounded-lg border text-[11px] ${
                  redeemFeedback.ok
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                }`}
              >
                {redeemFeedback.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#1A2236] hover:bg-[#232E48] border border-[#2F3D5E] text-white font-semibold"
              >
                Apply Invite Code
              </button>
            </div>
          </form>

          {/* Invited Users List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-white">
                Invited Users ({referralState.invitedMembers.length})
              </h4>
              <span className="text-[11px] text-slate-400">
                $0.008 bonus + 0.01% ongoing share
              </span>
            </div>

            {referralState.invitedMembers.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#0B0E17] border border-dashed border-[#273147] text-center text-slate-400">
                No invited users yet. Share your unique <span className="font-mono text-slate-200">/invite/{inviteCode}</span> link to start earning bonuses and ongoing shares.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto gpu-scroll rounded-xl border border-[#232C42] bg-[#0B0E17] divide-y divide-[#1A2133]">
                {referralState.invitedMembers.map((member) => (
                  <div
                    key={member.id}
                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] perf-row tabular-nums"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{member.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {member.email} · Joined {new Date(member.joinedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold">
                        +{formatUsd(member.bonusCreditedUsd)} Bonus
                      </span>
                      <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/35 text-purple-300 font-semibold">
                        +{formatUsd(member.commissionEarnedUsd)} Share
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Navigation Footer */}
          <div className="pt-2 border-t border-[#1E2537] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setReferralOpen(false);
                setAdsManagerOpen(true, 'earning_dashboard');
              }}
              className="px-3.5 py-2 rounded-lg bg-[#161D2F] hover:bg-[#1E2842] border border-[#2B3755] text-slate-200 font-semibold flex items-center gap-1.5"
            >
              <DollarSign className="w-3.5 h-3.5 text-[#F5C542]" />
              <span>View in Earning Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReferralOpen(false);
                setSettingsOpen(true, 'payout');
              }}
              className="px-3.5 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold flex items-center gap-1.5"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Payout Info &amp; Withdraw ($100 Min)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
