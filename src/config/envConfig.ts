import type { FirebaseWebConfig, ProviderAuthDomains } from '../services/ConnectorCodecService';

export const DEFAULT_PUBLIC_FRONTEND_URL = 'https://darkcreate.netlify.app/';
export const DEFAULT_PUBLIC_BACKEND_URL = 'https://darkcreate-b.onrender.com';

/**
 * Checks if an environment variable value is a non-empty real value
 * (ignoring empty strings and template placeholders like `MY_...` or `your_..._here`).
 */
export function isPopulatedEnvValue(raw?: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  if (!trimmed) return false;
  if (
    /^MY_[A-Z0-9_]+$/i.test(trimmed) ||
    /^YOUR_[A-Z0-9_]+$/i.test(trimmed) ||
    /^your_[a-z0-9_]+_here$/i.test(trimmed) ||
    /^<[^>]+>$/.test(trimmed) ||
    trimmed === 'undefined' ||
    trimmed === 'null'
  ) {
    return false;
  }
  return true;
}

/**
 * Safely normalizes a backend base URL, stripping trailing slashes and any accidental
 * trailing `/api` segment so joining paths like `/api/backend/command` or `/api/health`
 * never results in `//` or `/api/api`.
 */
export function normalizeBackendBaseUrl(
  rawUrl?: string | null,
  fallback = DEFAULT_PUBLIC_BACKEND_URL
): string {
  try {
    const cleanFallback = String(fallback || DEFAULT_PUBLIC_BACKEND_URL)
      .trim()
      .replace(/\/+$/, '')
      .replace(/\/api$/i, '');
    if (!isPopulatedEnvValue(rawUrl)) {
      return cleanFallback;
    }
    const trimmed = rawUrl.trim().replace(/^["']|["']$/g, '');
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return cleanFallback;
    }
    const base = `${parsed.protocol}//${parsed.host}${parsed.pathname}`
      .replace(/\/+$/, '')
      .replace(/\/api$/i, '');
    return base || cleanFallback;
  } catch {
    return DEFAULT_PUBLIC_BACKEND_URL;
  }
}

/**
 * Safely reads a frontend environment variable by exact name from `import.meta.env`
 * with optional fallback variable names and a default value.
 * Wrapped in try/catch so missing or uninitialized env objects never crash the app.
 */
export function readFrontendEnvVar(
  primaryKey: string,
  fallbackKeys: string[] = [],
  defaultValue = ''
): string {
  try {
    const envObj =
      typeof import.meta !== 'undefined' && import.meta.env
        ? (import.meta.env as Record<string, unknown>)
        : {};

    const keysToCheck = [primaryKey, ...fallbackKeys];
    for (const key of keysToCheck) {
      const candidate = envObj[key];
      if (isPopulatedEnvValue(candidate)) {
        return candidate.trim().replace(/^["']|["']$/g, '');
      }
    }
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

/**
 * Reads the Firebase Web SDK configuration dynamically from `.env` / hosting Environment Variables.
 * Supports both `VITE_FIREBASE_*` and `FIREBASE_*` variable names.
 * Returns `null` cleanly (without throwing) if required keys are still empty.
 */
export function getEnvFirebaseWebConfig(): FirebaseWebConfig | null {
  try {
    const apiKey = readFrontendEnvVar('VITE_FIREBASE_API_KEY', ['FIREBASE_API_KEY']);
    const rawAuthDomain = readFrontendEnvVar('VITE_FIREBASE_AUTH_DOMAIN', ['FIREBASE_AUTH_DOMAIN']);
    const projectId = readFrontendEnvVar('VITE_FIREBASE_PROJECT_ID', ['FIREBASE_PROJECT_ID']);
    const rawStorageBucket = readFrontendEnvVar('VITE_FIREBASE_STORAGE_BUCKET', [
      'FIREBASE_STORAGE_BUCKET',
    ]);
    const messagingSenderId = readFrontendEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID', [
      'FIREBASE_MESSAGING_SENDER_ID',
    ]);
    const appId = readFrontendEnvVar('VITE_FIREBASE_APP_ID', ['FIREBASE_APP_ID']);
    const measurementId = readFrontendEnvVar('VITE_FIREBASE_MEASUREMENT_ID', [
      'FIREBASE_MEASUREMENT_ID',
    ]);
    const databaseURL = readFrontendEnvVar('VITE_FIREBASE_DATABASE_URL', [
      'FIREBASE_DATABASE_URL',
    ]);
    const firestoreDatabaseId = readFrontendEnvVar('VITE_FIREBASE_FIRESTORE_DATABASE_ID', [
      'FIREBASE_FIRESTORE_DATABASE_ID',
    ]);

    const effectiveAuthDomain =
      rawAuthDomain || (projectId ? `${projectId}.firebaseapp.com` : '');

    if (!apiKey || (!effectiveAuthDomain && !projectId)) {
      return null;
    }

    const effectiveStorageBucket =
      rawStorageBucket || (projectId ? `${projectId}.firebasestorage.app` : undefined);

    return {
      apiKey,
      authDomain: effectiveAuthDomain,
      ...(projectId ? { projectId } : {}),
      ...(effectiveStorageBucket ? { storageBucket: effectiveStorageBucket } : {}),
      ...(messagingSenderId ? { messagingSenderId } : {}),
      ...(appId ? { appId } : {}),
      ...(measurementId ? { measurementId } : {}),
      ...(databaseURL ? { databaseURL } : {}),
      ...(firestoreDatabaseId ? { firestoreDatabaseId } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Reads optional provider-specific auth domains from `.env` / hosting Environment Variables.
 */
export function getEnvProviderAuthDomains(): ProviderAuthDomains {
  try {
    const fbCfg = getEnvFirebaseWebConfig();
    const generalAuthDomain = readFrontendEnvVar(
      'VITE_FIREBASE_GENERAL_AUTH_DOMAIN',
      ['FIREBASE_GENERAL_AUTH_DOMAIN', 'VITE_FIREBASE_AUTH_DOMAIN', 'FIREBASE_AUTH_DOMAIN'],
      fbCfg?.authDomain || ''
    );
    const googleAuthDomain = readFrontendEnvVar('VITE_FIREBASE_GOOGLE_AUTH_DOMAIN', [
      'FIREBASE_GOOGLE_AUTH_DOMAIN',
    ]);
    const facebookAuthDomain = readFrontendEnvVar('VITE_FIREBASE_FACEBOOK_AUTH_DOMAIN', [
      'FIREBASE_FACEBOOK_AUTH_DOMAIN',
    ]);
    const twitterAuthDomain = readFrontendEnvVar('VITE_FIREBASE_TWITTER_AUTH_DOMAIN', [
      'FIREBASE_TWITTER_AUTH_DOMAIN',
    ]);
    const githubAuthDomain = readFrontendEnvVar('VITE_FIREBASE_GITHUB_AUTH_DOMAIN', [
      'FIREBASE_GITHUB_AUTH_DOMAIN',
    ]);

    return {
      generalAuthDomain,
      googleAuthDomain,
      facebookAuthDomain,
      twitterAuthDomain,
      githubAuthDomain,
    };
  } catch {
    return {
      generalAuthDomain: '',
      googleAuthDomain: '',
      facebookAuthDomain: '',
      twitterAuthDomain: '',
      githubAuthDomain: '',
    };
  }
}

/**
 * Returns the primary frontend origin configured via `.env` (`VITE_FRONTEND_URL`),
 * defaulting cleanly to `https://darkcreate.netlify.app`.
 */
export function getEnvFrontendOrigin(): string {
  try {
    const raw = readFrontendEnvVar(
      'VITE_FRONTEND_URL',
      ['FRONTEND_URL', 'VITE_APP_URL'],
      DEFAULT_PUBLIC_FRONTEND_URL
    );
    return raw.replace(/\/+$/, '') || DEFAULT_PUBLIC_FRONTEND_URL;
  } catch {
    return DEFAULT_PUBLIC_FRONTEND_URL;
  }
}

/**
 * Returns the live backend base URL (`VITE_BACKEND_URL` or `VITE_API_BASE_URL`),
 * defaulting to `https://darkcreate-b.onrender.com` with normalized trailing slashes.
 */
export function getEnvBackendBaseUrl(): string {
  try {
    const raw = readFrontendEnvVar(
      'VITE_BACKEND_URL',
      ['VITE_API_BASE_URL', 'BACKEND_URL', 'API_BASE_URL'],
      DEFAULT_PUBLIC_BACKEND_URL
    );
    return normalizeBackendBaseUrl(raw, DEFAULT_PUBLIC_BACKEND_URL);
  } catch {
    return DEFAULT_PUBLIC_BACKEND_URL;
  }
}

/**
 * Joins a backend route path (e.g. `/api/backend/command`, `/api/backend/data`, `/api/health`)
 * with the configured backend base URL (`https://darkcreate-b.onrender.com` by default)
 * without ever producing double slashes (`//`).
 */
export function resolveBackendApiUrl(path: string, baseOverride?: string | null): string {
  try {
    const rawPath = String(path || '').trim();
    if (/^https?:\/\//i.test(rawPath)) {
      return rawPath;
    }
    const cleanPath = `/${rawPath.replace(/^\/+/, '')}`;
    const base = normalizeBackendBaseUrl(
      baseOverride && baseOverride.trim() ? baseOverride : getEnvBackendBaseUrl(),
      DEFAULT_PUBLIC_BACKEND_URL
    );
    return `${base}${cleanPath}`;
  } catch {
    const fallbackPath = `/${String(path || '').trim().replace(/^\/+/, '')}`;
    return `${DEFAULT_PUBLIC_BACKEND_URL}${fallbackPath}`;
  }
}

/**
 * Resolves a WebSocket endpoint URL against the configured backend base URL
 * (`wss://darkcreate-b.onrender.com/...` by default).
 */
export function resolveBackendWebSocketUrl(path: string, baseOverride?: string | null): string {
  try {
    const httpUrl = resolveBackendApiUrl(path, baseOverride);
    return httpUrl.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://');
  } catch {
    const fallbackPath = `/${String(path || '').trim().replace(/^\/+/, '')}`;
    return `wss://darkcreate-b.onrender.com${fallbackPath}`;
  }
}

/**
 * Returns a safe diagnostic summary of which Firebase environment variable names are populated
 * or missing (never exposing secret values).
 */
export function getFirebaseEnvDiagnostic(): {
  ready: boolean;
  populatedKeys: string[];
  missingRequiredKeys: string[];
  guidanceMessage: string;
} {
  try {
    const requiredChecks: Array<{ label: string; value: string }> = [
      {
        label: 'VITE_FIREBASE_API_KEY',
        value: readFrontendEnvVar('VITE_FIREBASE_API_KEY', ['FIREBASE_API_KEY']),
      },
      {
        label: 'VITE_FIREBASE_AUTH_DOMAIN',
        value: readFrontendEnvVar('VITE_FIREBASE_AUTH_DOMAIN', ['FIREBASE_AUTH_DOMAIN']),
      },
      {
        label: 'VITE_FIREBASE_PROJECT_ID',
        value: readFrontendEnvVar('VITE_FIREBASE_PROJECT_ID', ['FIREBASE_PROJECT_ID']),
      },
    ];

    const optionalChecks: Array<{ label: string; value: string }> = [
      {
        label: 'VITE_FIREBASE_STORAGE_BUCKET',
        value: readFrontendEnvVar('VITE_FIREBASE_STORAGE_BUCKET', ['FIREBASE_STORAGE_BUCKET']),
      },
      {
        label: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
        value: readFrontendEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID', [
          'FIREBASE_MESSAGING_SENDER_ID',
        ]),
      },
      {
        label: 'VITE_FIREBASE_APP_ID',
        value: readFrontendEnvVar('VITE_FIREBASE_APP_ID', ['FIREBASE_APP_ID']),
      },
      {
        label: 'VITE_FIREBASE_MEASUREMENT_ID',
        value: readFrontendEnvVar('VITE_FIREBASE_MEASUREMENT_ID', ['FIREBASE_MEASUREMENT_ID']),
      },
      {
        label: 'VITE_FIREBASE_DATABASE_URL',
        value: readFrontendEnvVar('VITE_FIREBASE_DATABASE_URL', ['FIREBASE_DATABASE_URL']),
      },
      {
        label: 'VITE_FIREBASE_FIRESTORE_DATABASE_ID',
        value: readFrontendEnvVar('VITE_FIREBASE_FIRESTORE_DATABASE_ID', [
          'FIREBASE_FIRESTORE_DATABASE_ID',
        ]),
      },
    ];

    const populatedKeys: string[] = [];
    const missingRequiredKeys: string[] = [];

    for (const item of requiredChecks) {
      if (item.value) {
        populatedKeys.push(item.label);
      } else {
        missingRequiredKeys.push(item.label);
      }
    }
    for (const item of optionalChecks) {
      if (item.value) {
        populatedKeys.push(item.label);
      }
    }

    const cfg = getEnvFirebaseWebConfig();
    const ready = Boolean(cfg);

    const guidanceMessage = ready
      ? `Firebase configured via environment variables (${cfg?.projectId || cfg?.authDomain}).`
      : `Set ${missingRequiredKeys.join(', ')} in your .env file or hosting Environment Variables (Netlify / Render), or configure via Admin File -> API कनेक्टर.`;

    return {
      ready,
      populatedKeys,
      missingRequiredKeys,
      guidanceMessage,
    };
  } catch {
    return {
      ready: false,
      populatedKeys: [],
      missingRequiredKeys: [
        'VITE_FIREBASE_API_KEY',
        'VITE_FIREBASE_AUTH_DOMAIN',
        'VITE_FIREBASE_PROJECT_ID',
      ],
      guidanceMessage:
        'Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, and VITE_FIREBASE_PROJECT_ID in your .env file.',
    };
  }
}
