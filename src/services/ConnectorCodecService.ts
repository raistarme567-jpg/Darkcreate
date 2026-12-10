import { getEnvFirebaseWebConfig, getEnvProviderAuthDomains } from '../config/envConfig';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
  databaseURL?: string;
  firestoreDatabaseId?: string;
}

export interface ProviderAuthDomains {
  generalAuthDomain: string;
  googleAuthDomain: string;
  facebookAuthDomain: string;
  twitterAuthDomain: string;
  githubAuthDomain: string;
}

export interface ProviderAuthUrls {
  generalAuthUrl: string;
  googleAuthUrl: string;
  facebookAuthUrl: string;
  twitterAuthUrl: string;
  githubAuthUrl: string;
}

export interface ProviderConnectorStatus {
  googleConfigured: boolean;
  facebookConfigured: boolean;
  twitterConfigured: boolean;
  githubConfigured: boolean;
  firebaseReady: boolean;
}

export interface DecodedConnectorResult {
  hasConnector: boolean;
  npmCode: string;
  cdnCode: string;
  configCode: string;
  parsedConfig: Record<string, unknown> | null;
  firebaseConfig: FirebaseWebConfig | null;
  firebaseSourceBox: 'config' | 'cdn' | 'npm' | 'env' | null;
  detectedAuthDomain: string;
  effectiveAuthDomain: string;
  authDomainSource: 'manual' | 'auto_config' | 'derived_project_id' | 'env' | 'none';
  providerAuthDomains: ProviderAuthDomains;
  providerAuthUrls: ProviderAuthUrls;
  providerStatus: ProviderConnectorStatus;
  error?: string;
}

export interface ConvertedConnectorBundle {
  npmConverted: string;
  cdnConverted: string;
  configConverted: string;
  generalAuthDomainConverted?: string;
  googleAuthDomainConverted?: string;
  facebookAuthDomainConverted?: string;
  twitterAuthDomainConverted?: string;
  githubAuthDomainConverted?: string;
  generalAuthUrlConverted?: string;
  googleAuthUrlConverted?: string;
  facebookAuthUrlConverted?: string;
  twitterAuthUrlConverted?: string;
  githubAuthUrlConverted?: string;
  savedAt: string | null;
  formatVersion: 'DC_ENC_v1';
}

const PREFIX = 'DC_ENC_v1:';
const INTERNAL_KEY = 'DarkCreate::Connector::Shield::2026';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

function maskBytes(bytes: Uint8Array, salt: number): Uint8Array {
  const keyBytes = new TextEncoder().encode(INTERNAL_KEY);
  const out = new Uint8Array(bytes.length + 1);
  out[0] = salt & 0xff;
  for (let i = 0; i < bytes.length; i += 1) {
    const keyByte = keyBytes[(i + salt) % keyBytes.length];
    const mix = (keyByte ^ ((i * 31 + salt) & 0xff)) & 0xff;
    out[i + 1] = bytes[i] ^ mix;
  }
  return out;
}

function unmaskBytes(masked: Uint8Array): Uint8Array {
  if (masked.length === 0) return new Uint8Array(0);
  const salt = masked[0];
  const keyBytes = new TextEncoder().encode(INTERNAL_KEY);
  const out = new Uint8Array(masked.length - 1);
  for (let i = 0; i < out.length; i += 1) {
    const keyByte = keyBytes[(i + salt) % keyBytes.length];
    const mix = (keyByte ^ ((i * 31 + salt) & 0xff)) & 0xff;
    out[i] = masked[i + 1] ^ mix;
  }
  return out;
}

export function isConvertedFormat(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

/**
 * Validates and normalizes either a plain domain name (e.g. "example.firebaseapp.com",
 * "auth.mysite.com:8443", "localhost") or a full http(s):// URL.
 * Rejects dangerous schemes (javascript:, data:, vbscript:) or malformed whitespace.
 */
export function isValidAuthDomainOrUrl(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/\s/.test(trimmed)) return '';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return '';

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
      if (!parsed.hostname) return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  // Plain domain / host (e.g. example.firebaseapp.com, my-app.web.app, localhost:3000)
  const withoutTrailingSlash = trimmed.replace(/\/+$/, '');
  const domainRegex =
    /^(localhost|[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+)(?::\d{1,5})?$/;
  if (!domainRegex.test(withoutTrailingSlash)) {
    return '';
  }
  return withoutTrailingSlash;
}

/**
 * Extracts bare hostname (e.g. "example.firebaseapp.com") from a domain or URL string.
 */
export function extractDomainHost(raw: string | undefined | null): string {
  const normalized = isValidAuthDomainOrUrl(raw);
  if (!normalized) return '';
  if (/^https?:\/\//i.test(normalized)) {
    try {
      return new URL(normalized).host;
    } catch {
      return '';
    }
  }
  return normalized.replace(/\/.*$/, '');
}

/**
 * Returns a full external OAuth URL ONLY when the user provided a URL with an explicit path/query
 * (e.g. "https://accounts.google.com/o/oauth2/..." or "https://my-site.com/login").
 * A bare domain like "example.firebaseapp.com" is an Auth Domain, not an external OAuth endpoint URL.
 */
export function isExplicitOAuthEndpointUrl(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const hasCustomPathOrQuery =
      (parsed.pathname && parsed.pathname !== '/') || Boolean(parsed.search);
    return hasCustomPathOrQuery ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function isValidSafeAuthUrl(raw: string | undefined | null): string {
  return isValidAuthDomainOrUrl(raw);
}

export function encodeConnectorBlock(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (isConvertedFormat(trimmed)) return trimmed;
  try {
    const plainBytes = new TextEncoder().encode(trimmed);
    const salt = (trimmed.length * 17 + trimmed.charCodeAt(0) + 73) & 0xff;
    const masked = maskBytes(plainBytes, salt);
    return `${PREFIX}${toBase64Url(masked)}`;
  } catch {
    return '';
  }
}

export function decodeConnectorBlock(converted: string | undefined | null): string {
  if (!converted || typeof converted !== 'string') return '';
  const trimmed = converted.trim();
  if (!trimmed) return '';
  if (!isConvertedFormat(trimmed)) {
    throw new Error('Unsupported connector payload format');
  }
  const payload = trimmed.slice(PREFIX.length);
  if (!payload) return '';
  const masked = fromBase64Url(payload);
  const plainBytes = unmaskBytes(masked);
  return new TextDecoder().decode(plainBytes);
}

export function convertConnectorBundle(raw: {
  npm: string;
  cdn: string;
  config: string;
  generalAuthDomain?: string;
  googleAuthDomain?: string;
  facebookAuthDomain?: string;
  twitterAuthDomain?: string;
  githubAuthDomain?: string;
  generalAuthUrl?: string;
  googleAuthUrl?: string;
  facebookAuthUrl?: string;
  twitterAuthUrl?: string;
  githubAuthUrl?: string;
}): ConvertedConnectorBundle {
  const npmConverted = encodeConnectorBlock(raw.npm);
  const cdnConverted = encodeConnectorBlock(raw.cdn);
  const configConverted = encodeConnectorBlock(raw.config);

  const generalVal = raw.generalAuthDomain ?? raw.generalAuthUrl ?? '';
  const googleVal = raw.googleAuthDomain ?? raw.googleAuthUrl ?? '';
  const facebookVal = raw.facebookAuthDomain ?? raw.facebookAuthUrl ?? '';
  const twitterVal = raw.twitterAuthDomain ?? raw.twitterAuthUrl ?? '';
  const githubVal = raw.githubAuthDomain ?? raw.githubAuthUrl ?? '';

  const generalAuthDomainConverted = encodeConnectorBlock(generalVal);
  const googleAuthDomainConverted = encodeConnectorBlock(googleVal);
  const facebookAuthDomainConverted = encodeConnectorBlock(facebookVal);
  const twitterAuthDomainConverted = encodeConnectorBlock(twitterVal);
  const githubAuthDomainConverted = encodeConnectorBlock(githubVal);

  const hasAny = Boolean(
    npmConverted ||
      cdnConverted ||
      configConverted ||
      generalAuthDomainConverted ||
      googleAuthDomainConverted ||
      facebookAuthDomainConverted ||
      twitterAuthDomainConverted ||
      githubAuthDomainConverted
  );

  return {
    npmConverted,
    cdnConverted,
    configConverted,
    generalAuthDomainConverted,
    googleAuthDomainConverted,
    facebookAuthDomainConverted,
    twitterAuthDomainConverted,
    githubAuthDomainConverted,
    generalAuthUrlConverted: generalAuthDomainConverted,
    googleAuthUrlConverted: googleAuthDomainConverted,
    facebookAuthUrlConverted: facebookAuthDomainConverted,
    twitterAuthUrlConverted: twitterAuthDomainConverted,
    githubAuthUrlConverted: githubAuthDomainConverted,
    savedAt: hasAny ? new Date().toISOString() : null,
    formatVersion: 'DC_ENC_v1',
  };
}

function normalizeJsObjectLiteralToJson(objSlice: string): string {
  return objSlice
    .replace(/\/\/[^\n\r]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/([{,]\s*)([A-Za-z_$][\w$-]*)\s*:/g, '$1"$2":')
    .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"')
    .replace(/`([^`\\]*(?:\\.[^`\\]*)*)`/g, '"$1"')
    .replace(/,\s*([}\]])/g, '$1');
}

function extractBalancedBraceBlocks(code: string): string[] {
  const blocks: string[] = [];
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let escaped = false;
  let depth = 0;
  let startIdx = -1;

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (!inDouble && !inTemplate && ch === "'") {
      inSingle = !inSingle;
      continue;
    }
    if (!inSingle && !inTemplate && ch === '"') {
      inDouble = !inDouble;
      continue;
    }
    if (!inSingle && !inDouble && ch === '`') {
      inTemplate = !inTemplate;
      continue;
    }
    if (inSingle || inDouble || inTemplate) continue;

    if (ch === '{') {
      if (depth === 0) startIdx = i;
      depth += 1;
    } else if (ch === '}') {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && startIdx !== -1) {
          blocks.push(code.slice(startIdx, i + 1));
          startIdx = -1;
        }
      }
    }
  }
  return blocks;
}

function tryParseConfigSnippet(configCode: string): Record<string, unknown> | null {
  if (!configCode) return null;
  const trimmed = configCode.trim();
  try {
    const direct = JSON.parse(trimmed);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Continue to balanced block extraction (handles NPM / CDN snippets with import { ... })
  }

  const blocks = extractBalancedBraceBlocks(trimmed);
  // Prefer blocks that contain apiKey or firebaseConfig or authDomain
  const prioritized = [...blocks].sort((a, b) => {
    const score = (s: string) =>
      (/apiKey/i.test(s) ? 10 : 0) +
      (/authDomain/i.test(s) ? 5 : 0) +
      (/projectId/i.test(s) ? 3 : 0);
    return score(b) - score(a);
  });

  for (const block of prioritized) {
    try {
      const parsed = JSON.parse(block);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      try {
        const normalized = normalizeJsObjectLiteralToJson(block);
        const parsed = JSON.parse(normalized);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        // Keep checking other blocks
      }
    }
  }

  return null;
}

function regexMatchField(code: string, key: string): string | undefined {
  const re = new RegExp(`(?:["']?${key}["']?)\\s*[:=]\\s*["'\`]([^"'\`]+)["'\`]`, 'i');
  const m = code.match(re);
  return m?.[1]?.trim() || undefined;
}

interface RawExtractedFirebase {
  apiKey: string;
  authDomain: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
  databaseURL?: string;
}

function extractRawFirebaseFromSnippet(
  parsedConfig: Record<string, unknown> | null,
  rawCode: string
): RawExtractedFirebase | null {
  if (parsedConfig) {
    const nested =
      parsedConfig.firebaseConfig && typeof parsedConfig.firebaseConfig === 'object'
        ? (parsedConfig.firebaseConfig as Record<string, unknown>)
        : parsedConfig;

    const apiKey = typeof nested.apiKey === 'string' ? nested.apiKey.trim() : '';
    const authDomain = typeof nested.authDomain === 'string' ? nested.authDomain.trim() : '';
    const projectId = typeof nested.projectId === 'string' ? nested.projectId.trim() : undefined;
    if (apiKey && (authDomain || projectId)) {
      return {
        apiKey,
        authDomain,
        projectId,
        storageBucket:
          typeof nested.storageBucket === 'string' ? nested.storageBucket.trim() : undefined,
        messagingSenderId:
          typeof nested.messagingSenderId === 'string'
            ? nested.messagingSenderId.trim()
            : undefined,
        appId: typeof nested.appId === 'string' ? nested.appId.trim() : undefined,
        measurementId:
          typeof nested.measurementId === 'string' ? nested.measurementId.trim() : undefined,
        databaseURL:
          typeof nested.databaseURL === 'string' ? nested.databaseURL.trim() : undefined,
      };
    }
  }

  if (rawCode) {
    const apiKey = regexMatchField(rawCode, 'apiKey');
    const authDomain = regexMatchField(rawCode, 'authDomain') || '';
    const projectId = regexMatchField(rawCode, 'projectId');
    if (apiKey && (authDomain || projectId)) {
      return {
        apiKey,
        authDomain,
        projectId,
        storageBucket: regexMatchField(rawCode, 'storageBucket'),
        messagingSenderId: regexMatchField(rawCode, 'messagingSenderId'),
        appId: regexMatchField(rawCode, 'appId'),
        measurementId: regexMatchField(rawCode, 'measurementId'),
        databaseURL: regexMatchField(rawCode, 'databaseURL'),
      };
    }
  }

  return null;
}

function pickDomainFromConfig(
  parsedConfig: Record<string, unknown> | null,
  keys: string[]
): string {
  if (!parsedConfig) return '';
  for (const key of keys) {
    const val = parsedConfig[key];
    if (typeof val === 'string') {
      const safe = isValidAuthDomainOrUrl(val);
      if (safe) return safe;
    }
  }
  return '';
}

function isProviderExplicitlyEnabledInConfig(
  parsedConfig: Record<string, unknown> | null,
  provider: 'google' | 'facebook' | 'twitter' | 'github'
): boolean {
  if (!parsedConfig) return false;
  const flagKey = `${provider}Enabled`;
  if (parsedConfig[flagKey] === true) return true;

  const enabled = parsedConfig.enabledProviders;
  if (Array.isArray(enabled)) {
    return enabled.some((item) => String(item).toLowerCase() === provider);
  }
  if (enabled && typeof enabled === 'object') {
    return (enabled as Record<string, unknown>)[provider] === true;
  }
  return false;
}

function decodeDomainField(
  primaryToken: string | undefined,
  legacyToken: string | undefined
): string {
  const raw = decodeConnectorBlock(primaryToken || legacyToken);
  return isValidAuthDomainOrUrl(raw);
}

export function readConvertedConnector(
  bundle: ConvertedConnectorBundle | null | undefined
): DecodedConnectorResult {
  const envFirebase = getEnvFirebaseWebConfig();
  const envDomains = getEnvProviderAuthDomains();

  const emptyDomains: ProviderAuthDomains = {
    generalAuthDomain: envDomains.generalAuthDomain || envFirebase?.authDomain || '',
    googleAuthDomain: envDomains.googleAuthDomain || '',
    facebookAuthDomain: envDomains.facebookAuthDomain || '',
    twitterAuthDomain: envDomains.twitterAuthDomain || '',
    githubAuthDomain: envDomains.githubAuthDomain || '',
  };
  const emptyUrls: ProviderAuthUrls = {
    generalAuthUrl: emptyDomains.generalAuthDomain,
    googleAuthUrl: emptyDomains.googleAuthDomain,
    facebookAuthUrl: emptyDomains.facebookAuthDomain,
    twitterAuthUrl: emptyDomains.twitterAuthDomain,
    githubAuthUrl: emptyDomains.githubAuthDomain,
  };
  const emptyStatus: ProviderConnectorStatus = {
    googleConfigured: Boolean(
      emptyDomains.googleAuthDomain || emptyDomains.generalAuthDomain || envFirebase
    ),
    facebookConfigured: Boolean(emptyDomains.facebookAuthDomain),
    twitterConfigured: Boolean(emptyDomains.twitterAuthDomain),
    githubConfigured: Boolean(emptyDomains.githubAuthDomain),
    firebaseReady: Boolean(envFirebase),
  };

  if (!bundle) {
    return {
      hasConnector: Boolean(
        envFirebase ||
          emptyDomains.generalAuthDomain ||
          emptyDomains.googleAuthDomain ||
          emptyDomains.facebookAuthDomain ||
          emptyDomains.twitterAuthDomain ||
          emptyDomains.githubAuthDomain
      ),
      npmCode: '',
      cdnCode: '',
      configCode: '',
      parsedConfig: null,
      firebaseConfig: envFirebase,
      firebaseSourceBox: envFirebase ? 'env' : null,
      detectedAuthDomain: envFirebase?.authDomain || '',
      effectiveAuthDomain: envFirebase?.authDomain || emptyDomains.generalAuthDomain || '',
      authDomainSource: envFirebase ? 'env' : 'none',
      providerAuthDomains: emptyDomains,
      providerAuthUrls: emptyUrls,
      providerStatus: emptyStatus,
    };
  }

  try {
    const npmCode = decodeConnectorBlock(bundle.npmConverted);
    const cdnCode = decodeConnectorBlock(bundle.cdnConverted);
    const configCode = decodeConnectorBlock(bundle.configConverted);

    const parsedFromConfig = tryParseConfigSnippet(configCode);
    const parsedFromCdn = tryParseConfigSnippet(cdnCode);
    const parsedFromNpm = tryParseConfigSnippet(npmCode);
    const parsedConfig = parsedFromConfig || parsedFromCdn || parsedFromNpm;

    // Extract Firebase Web Config from Config Box, CDN Code Box, NPM Code Box, or .env variables
    let firebaseSourceBox: 'config' | 'cdn' | 'npm' | 'env' | null = null;
    let rawFirebase = extractRawFirebaseFromSnippet(parsedFromConfig, configCode);
    if (rawFirebase) {
      firebaseSourceBox = 'config';
    } else {
      rawFirebase = extractRawFirebaseFromSnippet(parsedFromCdn, cdnCode);
      if (rawFirebase) {
        firebaseSourceBox = 'cdn';
      } else {
        rawFirebase = extractRawFirebaseFromSnippet(parsedFromNpm, npmCode);
        if (rawFirebase) {
          firebaseSourceBox = 'npm';
        } else if (envFirebase) {
          rawFirebase = {
            apiKey: envFirebase.apiKey,
            authDomain: envFirebase.authDomain,
            projectId: envFirebase.projectId,
            storageBucket: envFirebase.storageBucket,
            messagingSenderId: envFirebase.messagingSenderId,
            appId: envFirebase.appId,
            measurementId: envFirebase.measurementId,
            databaseURL: envFirebase.databaseURL,
          };
          firebaseSourceBox = 'env';
        }
      }
    }

    const directGeneralDomain = decodeDomainField(
      bundle.generalAuthDomainConverted,
      bundle.generalAuthUrlConverted
    );
    const directGoogleDomain = decodeDomainField(
      bundle.googleAuthDomainConverted,
      bundle.googleAuthUrlConverted
    );
    const directFacebookDomain = decodeDomainField(
      bundle.facebookAuthDomainConverted,
      bundle.facebookAuthUrlConverted
    );
    const directTwitterDomain = decodeDomainField(
      bundle.twitterAuthDomainConverted,
      bundle.twitterAuthUrlConverted
    );
    const directGithubDomain = decodeDomainField(
      bundle.githubAuthDomainConverted,
      bundle.githubAuthUrlConverted
    );

    const detectedAuthDomain = extractDomainHost(
      rawFirebase?.authDomain || envFirebase?.authDomain || ''
    );
    const configDomainFallback = pickDomainFromConfig(parsedConfig, [
      'authDomain',
      'authUrl',
      'loginUrl',
      'generalAuthDomain',
      'generalAuthUrl',
    ]);

    const manualGeneralHost = extractDomainHost(
      directGeneralDomain || envDomains.generalAuthDomain
    );
    const derivedFromProjectId = (rawFirebase?.projectId || envFirebase?.projectId)
      ? `${rawFirebase?.projectId || envFirebase?.projectId}.firebaseapp.com`
      : '';

    const effectiveAuthDomain =
      manualGeneralHost ||
      detectedAuthDomain ||
      extractDomainHost(configDomainFallback) ||
      derivedFromProjectId;

    const authDomainSource: DecodedConnectorResult['authDomainSource'] = directGeneralDomain
      ? 'manual'
      : firebaseSourceBox === 'env' && effectiveAuthDomain
      ? 'env'
      : detectedAuthDomain
      ? 'auto_config'
      : derivedFromProjectId
      ? 'derived_project_id'
      : 'none';

    const generalAuthDomain =
      directGeneralDomain ||
      envDomains.generalAuthDomain ||
      effectiveAuthDomain ||
      configDomainFallback;
    const googleAuthDomain =
      directGoogleDomain ||
      envDomains.googleAuthDomain ||
      pickDomainFromConfig(parsedConfig, [
        'googleAuthDomain',
        'googleAuthUrl',
        'googleLoginUrl',
      ]);
    const facebookAuthDomain =
      directFacebookDomain ||
      envDomains.facebookAuthDomain ||
      pickDomainFromConfig(parsedConfig, [
        'facebookAuthDomain',
        'facebookAuthUrl',
        'facebookLoginUrl',
      ]);
    const twitterAuthDomain =
      directTwitterDomain ||
      envDomains.twitterAuthDomain ||
      pickDomainFromConfig(parsedConfig, [
        'twitterAuthDomain',
        'twitterAuthUrl',
        'twitterLoginUrl',
        'xAuthUrl',
      ]);
    const githubAuthDomain =
      directGithubDomain ||
      envDomains.githubAuthDomain ||
      pickDomainFromConfig(parsedConfig, [
        'githubAuthDomain',
        'githubAuthUrl',
        'githubLoginUrl',
      ]);

    const resolvedProjectId = rawFirebase?.projectId || envFirebase?.projectId;
    const firebaseConfig: FirebaseWebConfig | null =
      rawFirebase && rawFirebase.apiKey && effectiveAuthDomain
        ? {
            apiKey: rawFirebase.apiKey,
            authDomain: effectiveAuthDomain,
            projectId: resolvedProjectId,
            storageBucket:
              rawFirebase.storageBucket ||
              envFirebase?.storageBucket ||
              (resolvedProjectId ? `${resolvedProjectId}.firebasestorage.app` : undefined),
            messagingSenderId: rawFirebase.messagingSenderId || envFirebase?.messagingSenderId,
            appId: rawFirebase.appId || envFirebase?.appId,
            measurementId: rawFirebase.measurementId || envFirebase?.measurementId,
            databaseURL: rawFirebase.databaseURL || envFirebase?.databaseURL,
            firestoreDatabaseId: envFirebase?.firestoreDatabaseId,
          }
        : envFirebase;

    const firebaseReady = Boolean(firebaseConfig);

    const providerStatus: ProviderConnectorStatus = {
      firebaseReady,
      googleConfigured: Boolean(googleAuthDomain || generalAuthDomain || firebaseReady),
      facebookConfigured: Boolean(
        facebookAuthDomain ||
          (firebaseReady && isProviderExplicitlyEnabledInConfig(parsedConfig, 'facebook'))
      ),
      twitterConfigured: Boolean(
        twitterAuthDomain ||
          (firebaseReady && isProviderExplicitlyEnabledInConfig(parsedConfig, 'twitter'))
      ),
      githubConfigured: Boolean(
        githubAuthDomain ||
          (firebaseReady && isProviderExplicitlyEnabledInConfig(parsedConfig, 'github'))
      ),
    };

    const hasConnector = Boolean(
      firebaseReady ||
        npmCode ||
        cdnCode ||
        configCode ||
        generalAuthDomain ||
        googleAuthDomain ||
        facebookAuthDomain ||
        twitterAuthDomain ||
        githubAuthDomain
    );

    return {
      hasConnector,
      npmCode,
      cdnCode,
      configCode,
      parsedConfig,
      firebaseConfig,
      firebaseSourceBox,
      detectedAuthDomain,
      effectiveAuthDomain,
      authDomainSource,
      providerAuthDomains: {
        generalAuthDomain,
        googleAuthDomain,
        facebookAuthDomain,
        twitterAuthDomain,
        githubAuthDomain,
      },
      providerAuthUrls: {
        generalAuthUrl: generalAuthDomain,
        googleAuthUrl: googleAuthDomain,
        facebookAuthUrl: facebookAuthDomain,
        twitterAuthUrl: twitterAuthDomain,
        githubAuthUrl: githubAuthDomain,
      },
      providerStatus,
    };
  } catch (err) {
    return {
      hasConnector: Boolean(envFirebase),
      npmCode: '',
      cdnCode: '',
      configCode: '',
      parsedConfig: null,
      firebaseConfig: envFirebase,
      firebaseSourceBox: envFirebase ? 'env' : null,
      detectedAuthDomain: envFirebase?.authDomain || '',
      effectiveAuthDomain: envFirebase?.authDomain || '',
      authDomainSource: envFirebase ? 'env' : 'none',
      providerAuthDomains: emptyDomains,
      providerAuthUrls: emptyUrls,
      providerStatus: emptyStatus,
      error: err instanceof Error ? err.message : 'Failed to decode connector',
    };
  }
}

export function maskTokenPreview(converted: string | undefined | null): string {
  if (!converted) return 'Empty (No block stored)';
  if (!isConvertedFormat(converted)) return 'Invalid format';
  if (converted.length <= 44) return converted;
  return `${converted.slice(0, 26)}...${converted.slice(-14)} (${converted.length} chars)`;
}
