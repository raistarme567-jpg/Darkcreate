import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  extractDomainHost,
  isExplicitOAuthEndpointUrl,
  isValidAuthDomainOrUrl,
  readConvertedConnector,
} from '../../services/ConnectorCodecService';
import { signInWithConnectorFirebaseProvider } from '../../services/FirebaseClientAuthService';
import { syncMappedAccountAndSigningVaultToFirebase } from '../../services/FirebaseCloudService';
import { backendHandshakeStore } from '../../services/BackendHandshakeAndTimerService';
import { encodeCredentialToMappedCode } from '../../services/UploadApkAnalyticsTimerAndRecapService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import type { AuthProviderId } from '../../types/platform';
import { DarkCreateLogo } from '../Brand/DarkCreateLogo';

type SocialProvider = 'google' | 'facebook' | 'twitter' | 'github';

const PROVIDER_DISPLAY_NAMES: Record<SocialProvider, string> = {
  google: 'Google',
  facebook: 'Facebook',
  twitter: 'Twitter / X',
  github: 'GitHub',
};

function appendCallbackParams(rawUrl: string, provider: SocialProvider): string {
  try {
    const u = new URL(rawUrl);
    if (!u.searchParams.has('redirect_uri')) {
      u.searchParams.set('redirect_uri', `${window.location.origin}/auth/callback`);
    }
    if (!u.searchParams.has('state')) {
      const nonce = Math.random().toString(36).slice(2, 10);
      u.searchParams.set('state', `${provider}:${nonce}`);
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

export const LoginSceneModal: React.FC = () => {
  const isLoginSceneOpen = useRuntimeStore((s) => s.isLoginSceneOpen);
  const setLoginSceneOpen = useRuntimeStore((s) => s.setLoginSceneOpen);
  const setNotificationsOpen = useRuntimeStore((s) => s.setNotificationsOpen);
  const authRequiredMessage = useRuntimeStore((s) => s.authRequiredMessage);
  const setAuthRequiredMessage = useRuntimeStore((s) => s.setAuthRequiredMessage);
  const setPendingOtpEmail = useRuntimeStore((s) => s.setPendingOtpEmail);
  const showToast = useRuntimeStore((s) => s.showToast);

  const authSession = usePlatformStore((s) => s.authSession);
  const apiConnector = usePlatformStore((s) => s.apiConnector);
  const pendingInviteCodeInput = usePlatformStore((s) => s.pendingInviteCodeInput);
  const completeProviderLogin = usePlatformStore((s) => s.completeProviderLogin);
  const signOutSession = usePlatformStore((s) => s.signOutSession);
  const issueEmailOtpNotification = usePlatformStore((s) => s.issueEmailOtpNotification);
  const markEmailVerifiedState = usePlatformStore((s) => s.markEmailVerifiedState);

  // Login vs Create Account mode + 60-Second Timer state
  const [authTabMode, setAuthTabMode] = useState<'login' | 'create_account'>('login');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [emailInput, setEmailInput] = useState(authSession.email || '');
  const [passwordInput, setPasswordInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState<{
    maskedEmail: string;
    normalizedEmail: string;
    deliveryMode?: string;
    dispatchReceiptId?: string;
    emailDispatchMessage?: string;
  } | null>(null);
  const [otpCooldownSec, setOtpCooldownSec] = useState(0);
  const [otpBusy, setOtpBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isInternetErrorTimeout, setIsInternetErrorTimeout] = useState(false);
  const [lastAttemptKind, setLastAttemptKind] = useState<'direct_auth' | 'send_otp' | 'verify_otp' | null>(null);
  const [timerRemainingSec, setTimerRemainingSec] = useState<number | null>(null);
  const [firebaseSyncNotice, setFirebaseSyncNotice] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [providerBusy, setProviderBusy] = useState<string | null>(null);
  const popupWatchRef = useRef<number | null>(null);
  const authTimerIntervalRef = useRef<number | null>(null);
  const authAbortControllerRef = useRef<AbortController | null>(null);

  const clearAuth60sTimer = () => {
    if (authTimerIntervalRef.current !== null) {
      window.clearInterval(authTimerIntervalRef.current);
      authTimerIntervalRef.current = null;
    }
    setTimerRemainingSec(null);
  };

  const clearPopupWatcher = () => {
    if (popupWatchRef.current !== null) {
      window.clearInterval(popupWatchRef.current);
      popupWatchRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPopupWatcher();
      clearAuth60sTimer();
      if (authAbortControllerRef.current) {
        authAbortControllerRef.current.abort();
      }
    };
  }, []);

  // Resend OTP cooldown countdown
  useEffect(() => {
    if (otpCooldownSec <= 0) return;
    const t = window.setTimeout(() => {
      setOtpCooldownSec((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [otpCooldownSec]);

  // Sync email field cleanly on logout or open
  useEffect(() => {
    if (isLoginSceneOpen) {
      setEmailInput(authSession.signedIn ? authSession.email : '');
      setAuthError(null);
      setIsInternetErrorTimeout(false);
      setPendingNotice(null);
      setProviderBusy(null);
      clearPopupWatcher();
      clearAuth60sTimer();
    }
  }, [isLoginSceneOpen, authSession.signedIn, authSession.email]);

  // Listen to real OAuth / Auth callback popup completion via window.postMessage
  useEffect(() => {
    if (!isLoginSceneOpen) return;
    const onMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      const isTrusted =
        origin === window.location.origin ||
        origin.includes('localhost') ||
        origin.endsWith('.run.app');
      if (!isTrusted) return;

      const payload = event.data as {
        type?: string;
        provider?: AuthProviderId;
        error?: string | null;
        userName?: string;
        userEmail?: string;
        avatarUrl?: string;
        hash?: string;
      };

      if (payload?.type === 'OAUTH_AUTH_SUCCESS' && payload.provider) {
        clearPopupWatcher();
        const cleanEmail = (payload.userEmail || '').trim();
        const cleanName =
          (payload.userName || '').trim() ||
          (cleanEmail ? cleanEmail.split('@')[0] : '') ||
          `${payload.provider.toUpperCase()} Account`;

        completeProviderLogin({
          provider: payload.provider,
          name: cleanName,
          email: cleanEmail,
          avatarUrl: payload.avatarUrl,
        });
        setAuthRequiredMessage(null);
        setProviderBusy(null);
        setLoginSceneOpen(false);
        showToast(
          cleanEmail
            ? `Signed in via ${payload.provider.toUpperCase()} (${cleanEmail}).`
            : `Signed in via ${payload.provider.toUpperCase()} OAuth.`
        );
      } else if (payload?.type === 'OAUTH_AUTH_ERROR') {
        clearPopupWatcher();
        setProviderBusy(null);
        setAuthError(payload.error || 'Authentication cancelled or failed.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isLoginSceneOpen, completeProviderLogin, setAuthRequiredMessage, setLoginSceneOpen, showToast]);

  if (!isLoginSceneOpen) return null;

  // Read connector status silently at runtime without exposing internal config values on frontend
  const decodedConnector = readConvertedConnector(apiConnector);
  const {
    providerStatus,
    firebaseConfig,
  } = decodedConnector;

  const runWith60SecondAuthTimer = async <T,>(
    actionLabel: string,
    attemptKind: 'direct_auth' | 'send_otp' | 'verify_otp',
    fn: (signal: AbortSignal) => Promise<T>
  ): Promise<{ ok: boolean; data?: T }> => {
    clearAuth60sTimer();
    if (authAbortControllerRef.current) {
      authAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    authAbortControllerRef.current = controller;
    setLastAttemptKind(attemptKind);
    setIsInternetErrorTimeout(false);
    setAuthError(null);

    const startedAt = Date.now();
    const deadlineAt = startedAt + 60_000;
    setTimerRemainingSec(60);

    authTimerIntervalRef.current = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
      setTimerRemainingSec(rem);
    }, 250);

    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 60_000);

    try {
      const res = await backendHandshakeStore.runActionWith60sBackendHandshake({
        actionName: actionLabel,
        category: 'login_create_account',
        executeWork: async () => await fn(controller.signal),
        onInternetError: () => {
          setIsInternetErrorTimeout(true);
          setAuthError('Internet Error');
          showToast('Internet Error');
        },
      });
      window.clearTimeout(timeoutId);
      clearAuth60sTimer();

      if (!res.ok) {
        setIsInternetErrorTimeout(true);
        setAuthError('Internet Error');
        return { ok: false };
      }
      return { ok: true, data: res.result };
    } catch (err) {
      window.clearTimeout(timeoutId);
      clearAuth60sTimer();
      const aborted =
        controller.signal.aborted ||
        (err instanceof Error && (err.name === 'AbortError' || err.message.includes('60S_TIMEOUT')));
      if (aborted) {
        setIsInternetErrorTimeout(true);
        setAuthError('Internet Error');
        showToast('Internet Error');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Internet Error');
      }
      return { ok: false };
    }
  };

  const executeDirectLoginOrCreateAccount = async () => {
    setAuthError(null);
    setIsInternetErrorTimeout(false);
    setPendingNotice(null);
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanPass = passwordInput.trim();
    const cleanName =
      displayNameInput.trim() ||
      (cleanEmail ? cleanEmail.split('@')[0] : 'Creator');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (cleanPass.length < 6) {
      setAuthError('Please enter an account password (minimum 6 characters).');
      return;
    }

    setOtpBusy(true);
    try {
      const mappedPassword = encodeCredentialToMappedCode(cleanPass);
      const endpoint =
        authTabMode === 'create_account' ? '/api/auth/create-account' : '/api/auth/login';
      const label =
        authTabMode === 'create_account'
          ? `Create Account (${cleanEmail})`
          : `Account Login (${cleanEmail})`;

      const wrapped = await runWith60SecondAuthTimer(label, 'direct_auth', async (signal) => {
        const res = await fetch(backendHandshakeStore.resolveApiUrl(endpoint), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-DarkCreate-Handshake': 'Hi',
            'X-DarkCreate-Action': label,
          },
          body: JSON.stringify({
            mode: authTabMode,
            email: cleanEmail,
            displayName: cleanName,
            password: mappedPassword,
            credentialFormat: 'DC-MAP-v1',
          }),
          signal,
        });
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || 'Could not complete login/create account.');
        }
        return data;
      });

      if (!wrapped.ok || !wrapped.data) return;

      // Sync mapped credential token to Firebase and confirm real sync
      const fbSync = await syncMappedAccountAndSigningVaultToFirebase(firebaseConfig, {
        ownerId: cleanEmail,
        email: cleanEmail,
        mappedCredentialToken: mappedPassword,
      });
      setFirebaseSyncNotice(fbSync.statusMessage);

      completeProviderLogin({
        provider: 'email_otp',
        name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
        email: cleanEmail,
      });
      await markEmailVerifiedState(cleanEmail, 'login_scene');
      setPendingOtpEmail(null);
      setAuthRequiredMessage(null);
      setPasswordInput('');
      setLoginSceneOpen(false);
      showToast(
        authTabMode === 'create_account'
          ? `Account created & signed in (${cleanEmail}).`
          : `Signed in (${cleanEmail}).`
      );
    } finally {
      setOtpBusy(false);
    }
  };

  const dispatchOtpCode = async () => {
    setAuthError(null);
    setIsInternetErrorTimeout(false);
    setPendingNotice(null);
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanPass = passwordInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (cleanPass.length < 6) {
      setAuthError(
        'Please enter both Email and Password (minimum 6 characters) before sending the verification code.'
      );
      return;
    }
    setOtpBusy(true);
    try {
      const mappedPassword = encodeCredentialToMappedCode(cleanPass);
      const wrapped = await runWith60SecondAuthTimer(
        `Send Email Verification OTP (${cleanEmail})`,
        'send_otp',
        async (signal) => {
          const res = await fetch(backendHandshakeStore.resolveApiUrl('/api/auth/otp/send'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-DarkCreate-Handshake': 'Hi',
              'X-DarkCreate-Action': 'Auth OTP Send (Mapped Credential)',
            },
            body: JSON.stringify({
              email: cleanEmail,
              password: mappedPassword,
              credentialFormat: 'DC-MAP-v1',
              purpose: 'login_scene',
            }),
            signal,
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Could not send verification code to email.');
          }
          return data;
        }
      );

      if (!wrapped.ok || !wrapped.data) return;
      const data = wrapped.data;

      setPendingOtpEmail(cleanEmail);
      if (data.previewOtp) {
        issueEmailOtpNotification({
          email: cleanEmail,
          otpCode: String(data.previewOtp),
          purpose: 'login_scene',
          createdAt: data.createdAt,
          expiresAtMs: data.expiresAtMs,
        });
      }

      setOtpSentInfo({
        maskedEmail: data.maskedEmail || cleanEmail,
        normalizedEmail: cleanEmail,
        deliveryMode: data.deliveryMode,
        dispatchReceiptId: data.dispatchReceiptId,
        emailDispatchMessage: data.emailDispatchMessage,
      });
      setOtpCooldownSec(30);
      showToast(
        data.emailDispatchMessage ||
          `Verification code dispatched to email ${data.maskedEmail || cleanEmail}`
      );
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await dispatchOtpCode();
  };

  const executeVerifyOtp = async () => {
    setAuthError(null);
    setIsInternetErrorTimeout(false);
    setPendingNotice(null);
    const cleanCode = otpInput.trim();
    if (!cleanCode) {
      setAuthError('Enter the 6-digit email verification code.');
      return;
    }
    const cleanEmail = (otpSentInfo?.normalizedEmail || emailInput).trim().toLowerCase();
    const cleanPass = passwordInput.trim();
    setOtpBusy(true);
    try {
      const mappedPassword = encodeCredentialToMappedCode(cleanPass);
      const mappedOtpCode = encodeCredentialToMappedCode(cleanCode);
      const wrapped = await runWith60SecondAuthTimer(
        `Verify Email OTP (${cleanEmail})`,
        'verify_otp',
        async (signal) => {
          const res = await fetch(backendHandshakeStore.resolveApiUrl('/api/auth/otp/verify'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-DarkCreate-Handshake': 'Hi',
              'X-DarkCreate-Action': 'Auth OTP Verify (Mapped Credential)',
            },
            body: JSON.stringify({
              email: cleanEmail,
              password: mappedPassword,
              code: mappedOtpCode,
              credentialFormat: 'DC-MAP-v1',
              purpose: 'login_scene',
            }),
            signal,
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(
              data.error || 'Invalid verification code or password. Please check and try again.'
            );
          }
          return data;
        }
      );

      if (!wrapped.ok || !wrapped.data) return;
      const data = wrapped.data;

      const verifiedEmail = String(data.verifiedEmail || cleanEmail).trim().toLowerCase();
      const handle =
        displayNameInput.trim() || verifiedEmail.split('@')[0] || 'Creator';

      const fbSync = await syncMappedAccountAndSigningVaultToFirebase(firebaseConfig, {
        ownerId: verifiedEmail,
        email: verifiedEmail,
        mappedCredentialToken: mappedPassword,
      });
      setFirebaseSyncNotice(fbSync.statusMessage);

      completeProviderLogin({
        provider: 'email_otp',
        name: handle.charAt(0).toUpperCase() + handle.slice(1),
        email: verifiedEmail,
      });
      await markEmailVerifiedState(verifiedEmail, 'login_scene');
      setPendingOtpEmail(null);
      setAuthRequiredMessage(null);
      setOtpSentInfo(null);
      setOtpInput('');
      setPasswordInput('');
      setOtpCooldownSec(0);
      setLoginSceneOpen(false);
      showToast(`Email & password verified — signed in (${verifiedEmail}).`);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeVerifyOtp();
  };

  const handleRetryAfterInternetError = () => {
    setIsInternetErrorTimeout(false);
    setAuthError(null);
    if (lastAttemptKind === 'verify_otp') {
      void executeVerifyOtp();
    } else if (lastAttemptKind === 'send_otp') {
      void dispatchOtpCode();
    } else {
      void executeDirectLoginOrCreateAccount();
    }
  };

  const openAuthPopupUrl = (targetUrl: string, provider: SocialProvider) => {
    const safeUrl = isValidAuthDomainOrUrl(targetUrl);
    if (!safeUrl) {
      setAuthError(`${PROVIDER_DISPLAY_NAMES[provider]} login endpoint is currently unavailable.`);
      setProviderBusy(null);
      return;
    }
    const launchUrl = appendCallbackParams(safeUrl, provider);
    const popup = window.open(
      launchUrl,
      'darkcreate_oauth_popup',
      'width=520,height=660,menubar=no,toolbar=no,status=no'
    );
    if (!popup) {
      setProviderBusy(null);
      setAuthError('Popup was blocked by browser. Please allow popups for authentication.');
      return;
    }

    clearPopupWatcher();
    popupWatchRef.current = window.setInterval(() => {
      if (popup.closed) {
        clearPopupWatcher();
        setProviderBusy((cur) => (cur === provider ? null : cur));
      }
    }, 400);
  };

  // Independent provider router connected directly to saved API कनेक्टर + Firebase + Auth Domain + Server OAuth
  const executeProviderLoginWithConnector = async (provider: SocialProvider) => {
    setAuthError(null);
    setPendingNotice(null);
    setProviderBusy(provider);

    try {
      // Re-read latest saved connector state at click time
      const latestConnector = readConvertedConnector(usePlatformStore.getState().apiConnector);
      if (latestConnector.error) {
        setProviderBusy(null);
        setAuthError('Authentication service is not ready yet. Please try again later.');
        return;
      }

      const domains = latestConnector.providerAuthDomains;

      const providerSpecificEntry =
        provider === 'google'
          ? domains.googleAuthDomain
          : provider === 'facebook'
          ? domains.facebookAuthDomain
          : provider === 'twitter'
          ? domains.twitterAuthDomain
          : domains.githubAuthDomain;

      const fallbackEntry = domains.generalAuthDomain;

      // 1. If the user explicitly supplied a full OAuth endpoint URL (with path/query), launch OAuth popup
      const explicitOAuthUrl =
        isExplicitOAuthEndpointUrl(providerSpecificEntry) ||
        (!latestConnector.firebaseConfig ? isExplicitOAuthEndpointUrl(fallbackEntry) : '');
      if (explicitOAuthUrl) {
        openAuthPopupUrl(explicitOAuthUrl, provider);
        return;
      }

      // 2. If Firebase Config is active (from Config, CDN, or NPM box), run real Firebase signInWithPopup
      //    using either provider-specific Auth Domain, General Auth Domain, or auto-detected authDomain!
      if (latestConnector.firebaseConfig) {
        const providerHostOverride = extractDomainHost(providerSpecificEntry);
        const effectiveConfig = providerHostOverride
          ? {
              ...latestConnector.firebaseConfig,
              authDomain: providerHostOverride,
            }
          : latestConnector.firebaseConfig;

        const result = await signInWithConnectorFirebaseProvider(effectiveConfig, provider);
        completeProviderLogin({
          provider,
          name: result.name,
          email: result.email,
          avatarUrl: result.avatarUrl,
        });
        setProviderBusy(null);
        setLoginSceneOpen(false);
        showToast(
          result.email
            ? `Signed in via ${PROVIDER_DISPLAY_NAMES[provider]} (${result.email}).`
            : `Signed in via ${PROVIDER_DISPLAY_NAMES[provider]}.`
        );
        return;
      }

      // 3. Check optional server-side OAuth env configuration (/api/auth/oauth/url)
      try {
        const res = await fetch(
          backendHandshakeStore.resolveApiUrl(`/api/auth/oauth/url?provider=${provider}`)
        );
        const data = await res.json();
        if (res.ok && data.configured && data.url) {
          openAuthPopupUrl(data.url, provider);
          return;
        }
      } catch {
        // Proceed cleanly to unconfigured / pending notice below
      }

      // 4. Never fall back to fake/demo profile!
      setProviderBusy(null);
      if (provider === 'google') {
        setAuthError(
          'Google Auth is not active yet. Please use Email OTP or ask an admin to enable it.'
        );
      } else {
        const label = PROVIDER_DISPLAY_NAMES[provider];
        setPendingNotice(
          `${label} sign-in is pending setup. Please use Email OTP or an active provider.`
        );
      }
    } catch (err) {
      setProviderBusy(null);
      const rawMsg = err instanceof Error ? err.message : 'Authentication failed.';
      if (rawMsg.includes('auth/popup-closed-by-user')) {
        setAuthError(`${PROVIDER_DISPLAY_NAMES[provider]} sign-in popup was closed before completing.`);
      } else if (rawMsg.includes('auth/popup-blocked')) {
        setAuthError('Browser blocked the sign-in popup. Please enable popups and retry.');
      } else if (rawMsg.includes('auth/unauthorized-domain')) {
        setAuthError(
          'This domain is not authorized for popup sign-in yet. Please contact an administrator.'
        );
      } else if (rawMsg.includes('auth/operation-not-allowed')) {
        setAuthError(
          `${PROVIDER_DISPLAY_NAMES[provider]} sign-in is currently disabled by configuration.`
        );
      } else if (rawMsg.includes('auth/invalid-api-key')) {
        setAuthError('Authentication configuration is invalid. Please contact an administrator.');
      } else {
        setAuthError(rawMsg);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[74] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#0F131E] border border-[#D4AF37]/40 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#20273B] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <DarkCreateLogo size={28} />
            <div>
              <h3 className="text-sm font-semibold text-white">
                Dark Create · Account &amp; Multi-Provider Login
              </h3>
              <p className="text-[11px] text-slate-400">
                Sign in with Email OTP or your connected social account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLoginSceneOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {authRequiredMessage && !authSession.signedIn && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/45 text-amber-100 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">Sign in required</div>
                <p className="text-[11px] text-amber-200/90 mt-0.5">{authRequiredMessage}</p>
              </div>
            </div>
          )}

          {/* Current Session Banner */}
          <div className="p-3.5 rounded-xl bg-[#090C14] border border-[#222B3F] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4 text-[#F5C542]" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-white truncate">
                  {authSession.signedIn
                    ? `${authSession.accountName} (${authSession.provider.toUpperCase()})`
                    : 'Logged Out · Not Signed In'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {authSession.signedIn
                    ? authSession.email || 'Authenticated session'
                    : 'Sign in with Email OTP or a configured provider below'}
                </div>
              </div>
            </div>

            {authSession.signedIn && (
              <button
                type="button"
                onClick={() => {
                  signOutSession();
                  setPendingOtpEmail(null);
                  setOtpSentInfo(null);
                  setOtpInput('');
                  setOtpCooldownSec(0);
                  showToast('Logged out cleanly.');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/45 text-rose-200 font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            )}
          </div>

          {pendingInviteCodeInput && !authSession.signedIn && (
            <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/35 text-cyan-200 text-[11px] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                Invite code <strong className="font-mono text-white">{pendingInviteCodeInput}</strong> applied — sign in to register under this referral link.
              </span>
            </div>
          )}

          {authError && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/45 text-rose-100 text-[11px] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">
                    {isInternetErrorTimeout ? 'Internet Error' : 'Authentication Notice'}
                  </div>
                  <div className="text-rose-200/90 mt-0.5">{authError}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRetryAfterInternetError}
                disabled={otpBusy}
                className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {timerRemainingSec !== null && otpBusy && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/45 text-amber-100 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-amber-300 animate-spin shrink-0" />
                <span>
                  Waiting for backend &amp; auth response (1-Minute Window)...
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-[#090C14] border border-amber-400/50 font-mono font-bold text-amber-300">
                {timerRemainingSec}s / 60s
              </span>
            </div>
          )}

          {firebaseSyncNotice && (
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-[11px]">
              {firebaseSyncNotice}
            </div>
          )}

          {pendingNotice && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-200 text-[11px] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{pendingNotice}</span>
            </div>
          )}

          {/* 1. Login vs Create Account Tabs + Email & Password Form */}
          <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#222B3E] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 bg-[#07090F] p-1 rounded-lg border border-[#222B3F]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTabMode('login');
                    setAuthError(null);
                    setIsInternetErrorTimeout(false);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    authTabMode === 'login'
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Login (Existing Account)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTabMode('create_account');
                    setAuthError(null);
                    setIsInternetErrorTimeout(false);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    authTabMode === 'create_account'
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Create Account (New User)
                </button>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold">
                60s Timer · Mapped Transit (DC-MAP-v1)
              </span>
            </div>

            {!otpSentInfo ? (
              <form onSubmit={handleSendOtp} className="space-y-2.5">
                {authTabMode === 'create_account' && (
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      Creator Display Name
                    </label>
                    <input
                      type="text"
                      value={displayNameInput}
                      onChange={(e) => setDisplayNameInput(e.target.value)}
                      placeholder="Your Creator / Studio Name..."
                      className="w-full bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      1. Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full bg-[#07090F] border border-[#252E44] rounded-lg pl-8 pr-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      2. Account Password (min 6 chars)
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Enter password (min 6 chars)..."
                        className="w-full bg-[#07090F] border border-[#252E44] rounded-lg pl-8 pr-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-slate-400">
                    60-second response timer active · Aborts &amp; shows &quot;Internet Error&quot; + Retry if timed out.
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={otpBusy}
                      onClick={() => void executeDirectLoginOrCreateAccount()}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap"
                    >
                      {otpBusy
                        ? authTabMode === 'create_account'
                          ? 'Creating Account...'
                          : 'Logging In...'
                        : authTabMode === 'create_account'
                          ? 'Create Account'
                          : 'Login Now'}
                    </button>
                    <button
                      type="submit"
                      disabled={otpBusy}
                      className="px-3.5 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold whitespace-nowrap"
                    >
                      {otpBusy ? 'Dispatching...' : 'Send Email OTP Code'}
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div className="p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/35 text-[11px] text-cyan-100 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div>
                      6-digit verification code dispatched to email{' '}
                      <strong className="text-white">{otpSentInfo.maskedEmail}</strong>.
                    </div>
                    <div className="text-[10px] text-cyan-200/80 mt-0.5">
                      {otpSentInfo.emailDispatchMessage || 'Delivered via Dark Create Email Dispatch'}{' '}
                      {otpSentInfo.dispatchReceiptId
                        ? `· Receipt: ${otpSentInfo.dispatchReceiptId}`
                        : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(true)}
                    className="px-2.5 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-500/45 text-cyan-200 font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Bell className="w-3 h-3" />
                    <span>View Mirror Receipt</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="Enter 6-digit email verification code"
                    className="flex-1 min-w-[180px] bg-[#07090F] border border-[#252E44] rounded-lg px-3 py-2 text-white font-mono tracking-widest outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="submit"
                    disabled={otpBusy}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap"
                  >
                    {otpBusy ? 'Verifying...' : 'Verify Email Code'}
                  </button>
                  <button
                    type="button"
                    disabled={otpBusy || otpCooldownSec > 0}
                    onClick={() => void dispatchOtpCode()}
                    className="px-3 py-2 rounded-lg bg-[#182034] hover:bg-[#222D48] disabled:opacity-50 border border-[#2B3752] text-slate-200 font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>
                      {otpCooldownSec > 0 ? `Resend to Email (${otpCooldownSec}s)` : 'Resend to Email'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingOtpEmail(null);
                      setOtpSentInfo(null);
                      setOtpInput('');
                      setOtpCooldownSec(0);
                    }}
                    className="px-3 py-2 rounded-lg bg-[#161C2C] text-slate-300 hover:text-white"
                  >
                    Change Email / Password
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* 2. Provider Sign-In Buttons (Independent Configuration Routing) */}
          <div className="space-y-2.5">
            <div className="font-semibold text-white">Direct Provider Sign-In</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Google Login */}
              <button
                type="button"
                disabled={providerBusy !== null}
                onClick={() => executeProviderLoginWithConnector('google')}
                className="p-3 rounded-xl bg-white/95 hover:bg-white text-slate-900 font-semibold flex items-center justify-between gap-2 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center">
                    G
                  </span>
                  <span>Continue with Google</span>
                </span>
                <span className="text-[10px] text-slate-600">
                  {providerBusy === 'google'
                    ? 'Connecting...'
                    : firebaseConfig || providerStatus.googleConfigured
                    ? 'Active'
                    : 'Setup Needed'}
                </span>
              </button>

              {/* Facebook Login */}
              <button
                type="button"
                disabled={providerBusy !== null}
                onClick={() => executeProviderLoginWithConnector('facebook')}
                className="p-3 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold flex items-center justify-between gap-2 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-white text-[#1877F2] text-[11px] font-bold flex items-center justify-center">
                    f
                  </span>
                  <span>Continue with Facebook</span>
                </span>
                <span className="text-[10px] text-blue-100">
                  {providerBusy === 'facebook'
                    ? 'Connecting...'
                    : providerStatus.facebookConfigured
                    ? 'Ready'
                    : firebaseConfig
                    ? 'Firebase'
                    : 'Pending'}
                </span>
              </button>

              {/* Twitter / X Login */}
              <button
                type="button"
                disabled={providerBusy !== null}
                onClick={() => executeProviderLoginWithConnector('twitter')}
                className="p-3 rounded-xl bg-[#111520] hover:bg-[#1A2030] border border-[#2D3852] text-white font-semibold flex items-center justify-between gap-2 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-950 text-[11px] font-bold flex items-center justify-center">
                    X
                  </span>
                  <span>Continue with Twitter / X</span>
                </span>
                <span className="text-[10px] text-slate-400">
                  {providerBusy === 'twitter'
                    ? 'Connecting...'
                    : providerStatus.twitterConfigured
                    ? 'Ready'
                    : firebaseConfig
                    ? 'Firebase'
                    : 'Pending'}
                </span>
              </button>

              {/* GitHub Login */}
              <button
                type="button"
                disabled={providerBusy !== null}
                onClick={() => executeProviderLoginWithConnector('github')}
                className="p-3 rounded-xl bg-[#1A202C] hover:bg-[#242C3D] border border-[#323D54] text-white font-semibold flex items-center justify-between gap-2 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-slate-200" />
                  <span>Continue with GitHub</span>
                </span>
                <span className="text-[10px] text-slate-400">
                  {providerBusy === 'github'
                    ? 'Connecting...'
                    : providerStatus.githubConfigured
                    ? 'Ready'
                    : firebaseConfig
                    ? 'Firebase'
                    : 'Pending'}
                </span>
              </button>
            </div>
          </div>

          {/* 3. Public Authentication Status Indicators (Zero Sensitive Details) */}
          <div className="p-4 rounded-xl bg-[#090C14] border border-[#1E2538] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-slate-200">
                <ShieldCheck className="w-4 h-4 text-cyan-400" />
                <span>Authentication Status</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {firebaseConfig ? 'Cloud Auth Enabled' : 'Standard Mode'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
              <div className="p-2.5 rounded-lg bg-[#0E131F] border border-[#1E2638]">
                <div className="text-slate-400">Google Auth</div>
                <div className={providerStatus.googleConfigured ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-medium'}>
                  {providerStatus.googleConfigured ? 'Active' : 'Setup Needed'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0E131F] border border-[#1E2638]">
                <div className="text-slate-400">Social Providers</div>
                <div
                  className={
                    firebaseConfig ||
                    providerStatus.facebookConfigured ||
                    providerStatus.twitterConfigured ||
                    providerStatus.githubConfigured
                      ? 'text-emerald-300 font-semibold'
                      : 'text-amber-300 font-medium'
                  }
                >
                  {firebaseConfig ||
                  providerStatus.facebookConfigured ||
                  providerStatus.twitterConfigured ||
                  providerStatus.githubConfigured
                    ? 'Active'
                    : 'Pending'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0E131F] border border-[#1E2638]">
                <div className="text-slate-400">Firebase</div>
                <div className={firebaseConfig ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-medium'}>
                  {firebaseConfig ? 'Ready' : 'Unready'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
