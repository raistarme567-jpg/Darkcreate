import React, { useState } from 'react';
import { KeyRound, Lock, Mail, RotateCcw, ShieldCheck, Unlock, X } from 'lucide-react';
import { resolveApiUrl } from '../../services/BackendHandshakeAndTimerService';
import { hashLockPassword, verifyLockPassword } from '../../services/LockCryptoService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { DarkCreateLogo } from '../Brand/DarkCreateLogo';

export const AppLockScreenModal: React.FC = () => {
  const isAppLocked = useRuntimeStore((s) => s.isAppLocked);
  const setAppLocked = useRuntimeStore((s) => s.setAppLocked);
  const isProfileLockPromptOpen = useRuntimeStore((s) => s.isProfileLockPromptOpen);
  const pendingProfileAction = useRuntimeStore((s) => s.pendingProfileAction);
  const closeProfileLockPrompt = useRuntimeStore((s) => s.closeProfileLockPrompt);
  const grantProfileUnlockForSession = useRuntimeStore((s) => s.grantProfileUnlockForSession);
  const showToast = useRuntimeStore((s) => s.showToast);

  const lockConfig = usePlatformStore((s) => s.lockConfig);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const twoFactorConfig = usePlatformStore((s) => s.twoFactorConfig);
  const setLockConfig = usePlatformStore((s) => s.setLockConfig);
  const clearLockTarget = usePlatformStore((s) => s.clearLockTarget);

  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  // Recovery OTP state
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryTarget, setRecoveryTarget] = useState<'primary' | 'recovery'>('primary');
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [previewOtpCode, setPreviewOtpCode] = useState<string | null>(null);
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);

  const showAppGate = isAppLocked && lockConfig.appLockEnabled;
  const showProfileGate = !showAppGate && isProfileLockPromptOpen && lockConfig.profileLockEnabled;

  if (!showAppGate && !showProfileGate) return null;

  const gateMode: 'app' | 'profile' = showAppGate ? 'app' : 'profile';
  const expectedHash =
    gateMode === 'app' ? lockConfig.appPasswordHash : lockConfig.profilePasswordHash;

  const hasVerifiedRecoveryEmail =
    twoFactorConfig.recoveryEmailVerified && Boolean(twoFactorConfig.recoveryEmail.trim());
  const selectedEmail =
    recoveryTarget === 'recovery' && hasVerifiedRecoveryEmail
      ? twoFactorConfig.recoveryEmail.trim()
      : creatorProfile.email.trim();

  const resetFormState = () => {
    setPasswordInput('');
    setErrorMsg(null);
    setRecoveryOpen(false);
    setOtpSentTo(null);
    setPreviewOtpCode(null);
    setOtpCodeInput('');
    setNewPasswordInput('');
  };

  const completeUnlock = () => {
    resetFormState();
    if (gateMode === 'app') {
      setAppLocked(false, true);
      showToast('Dark Create unlocked.');
    } else {
      grantProfileUnlockForSession();
      showToast('Profile access unlocked for this session.');
    }
  };

  const handlePasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!passwordInput.trim()) {
      setErrorMsg('Enter your lock password.');
      return;
    }
    setChecking(true);
    try {
      const valid = await verifyLockPassword(passwordInput, expectedHash);
      if (!valid) {
        setErrorMsg('Incorrect password. Please try again or use Forgot Password.');
        return;
      }
      completeUnlock();
    } finally {
      setChecking(false);
    }
  };

  const handleSendRecoveryOtp = async () => {
    setErrorMsg(null);
    if (!selectedEmail) {
      setErrorMsg('No registered email address available for OTP recovery.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/auth/otp/send'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: selectedEmail, purpose: `unlock_${gateMode}` }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not send verification OTP.');
        return;
      }
      setOtpSentTo(data.maskedEmail || selectedEmail);
      setPreviewOtpCode(data.previewOtp || null);
      showToast(`Recovery OTP sent to ${data.maskedEmail || selectedEmail}.`);
    } catch {
      setErrorMsg('Network error sending recovery OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtpAndUnlock = async (removeLockAfterUnlock: boolean) => {
    setErrorMsg(null);
    if (!otpCodeInput.trim()) {
      setErrorMsg('Enter the 6-digit recovery OTP code.');
      return;
    }
    if (!removeLockAfterUnlock && newPasswordInput.trim() && newPasswordInput.trim().length < 4) {
      setErrorMsg('New lock password must be at least 4 characters.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/auth/otp/verify'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: selectedEmail,
          purpose: `unlock_${gateMode}`,
          code: otpCodeInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Invalid or expired OTP code.');
        return;
      }

      if (removeLockAfterUnlock) {
        clearLockTarget(gateMode);
        showToast(`${gateMode === 'app' ? 'App' : 'Profile'} lock verified & removed.`);
      } else if (newPasswordInput.trim()) {
        const nextHash = await hashLockPassword(newPasswordInput.trim());
        setLockConfig(
          gateMode === 'app'
            ? { appPasswordHash: nextHash, appLockEnabled: true }
            : { profilePasswordHash: nextHash, profileLockEnabled: true }
        );
        showToast('Lock password updated & unlocked.');
      }
      completeUnlock();
    } catch {
      setErrorMsg('Failed to verify OTP code.');
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-[#080A0F]/95 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111520] border border-[#D4AF37]/35 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E2538] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <DarkCreateLogo size={32} />
            <div>
              <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#F5C542]" />
                <span>
                  {gateMode === 'app'
                    ? 'Dark Create App Lock'
                    : pendingProfileAction === 'create_project'
                    ? 'Profile Lock · Create App Gate'
                    : 'Profile Access Locked'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {gateMode === 'app'
                  ? 'Enter your App Lock password to open Dark Create.'
                  : 'Verify Profile Lock password to view profile or create projects.'}
              </div>
            </div>
          </div>
          {gateMode === 'profile' && (
            <button
              type="button"
              onClick={() => {
                resetFormState();
                closeProfileLockPrompt();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4 text-xs">
          {!recoveryOpen ? (
            <form onSubmit={handlePasswordUnlock} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-300">
                  {gateMode === 'app' ? 'App Lock Password' : 'Profile Lock Password'}
                </span>
                <input
                  type="password"
                  autoFocus
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter password..."
                  className="w-full bg-[#090C12] border border-[#283148] focus:border-[#D4AF37] rounded-lg px-3 py-2.5 text-white outline-none"
                />
              </label>

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-200 text-[11px]">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setRecoveryOpen(true);
                  }}
                  className="text-[11px] font-medium text-[#F5C542] hover:underline flex items-center gap-1"
                >
                  <KeyRound className="w-3 h-3" />
                  <span>Forgot Password / Recover Account</span>
                </button>

                <button
                  type="submit"
                  disabled={checking}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>{checking ? 'Verifying...' : 'Unlock'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#F5C542]" />
                  <span>Email OTP Account Recovery</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setRecoveryOpen(false);
                  }}
                  className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Back to Password</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] text-slate-400">Select Verified Email Channel</span>
                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRecoveryTarget('primary')}
                    className={`p-2 rounded-lg border text-left flex items-center justify-between ${
                      recoveryTarget === 'primary'
                        ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                        : 'bg-[#0B0E16] border-[#222B3F] text-slate-400'
                    }`}
                  >
                    <span>Primary Account Email</span>
                    <span className="font-mono text-[11px] text-slate-300">
                      {creatorProfile.email}
                    </span>
                  </button>
                  {hasVerifiedRecoveryEmail && (
                    <button
                      type="button"
                      onClick={() => setRecoveryTarget('recovery')}
                      className={`p-2 rounded-lg border text-left flex items-center justify-between ${
                        recoveryTarget === 'recovery'
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                          : 'bg-[#0B0E16] border-[#222B3F] text-slate-400'
                      }`}
                    >
                      <span>2FA Recovery Email</span>
                      <span className="font-mono text-[11px] text-emerald-300">
                        {twoFactorConfig.recoveryEmail}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={otpBusy}
                onClick={handleSendRecoveryOtp}
                className="w-full py-2 rounded-lg bg-[#1A2133] hover:bg-[#232D44] border border-[#2D3957] text-white font-semibold"
              >
                {otpBusy ? 'Sending OTP...' : otpSentTo ? 'Resend Recovery OTP' : 'Send Recovery OTP'}
              </button>

              {otpSentTo && (
                <div className="space-y-2.5 p-3 rounded-xl bg-[#0B0E16] border border-[#222B3E]">
                  <div className="text-[11px] text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>6-digit OTP issued for {otpSentTo}</span>
                  </div>
                  {previewOtpCode && (
                    <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 font-mono">
                      Sandbox Preview Code: <strong>{previewOtpCode}</strong>
                    </div>
                  )}
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCodeInput}
                    onChange={(e) => setOtpCodeInput(e.target.value)}
                    placeholder="Enter 6-digit OTP code"
                    className="w-full bg-[#07090E] border border-[#283148] rounded-lg px-3 py-2 text-white font-mono tracking-widest outline-none focus:border-[#D4AF37]"
                  />
                  <input
                    type="password"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="Optional: Set new lock password"
                    className="w-full bg-[#07090E] border border-[#283148] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={otpBusy}
                      onClick={() => handleVerifyOtpAndUnlock(false)}
                      className="py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold"
                    >
                      Verify &amp; Unlock
                    </button>
                    <button
                      type="button"
                      disabled={otpBusy}
                      onClick={() => handleVerifyOtpAndUnlock(true)}
                      className="py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 font-semibold"
                    >
                      Unlock &amp; Remove Lock
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-200 text-[11px]">
                  {errorMsg}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
