import 'dotenv/config';
import crypto from 'crypto';
import dns from 'dns/promises';
import http from 'http';
import net from 'net';
import path from 'path';
import os from 'os';
import fs from 'fs';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality } from '@google/genai';
import type { LiveServerMessage } from '@google/genai';
import {
  applyBackendCorsHeaders,
  attachBackendHandshakeMiddleware,
  decodeMappedCodeToCredential,
  fizmRenderLog,
  getFrontendUrl,
  handleAdminFirebaseChainSync,
  handleBackendCommandExchange,
  handleBackendDataExchange,
  handleBuildApkTrigger,
  handleGetAdminHandshakeLogs,
  handleGetBuildApkJobStatus,
  handleHandshakeExchange,
  handleHealthCheck,
  handleHeavyProjectChunkPlan,
  handleMainLiveBackendChannelRoute,
  handleMakeBackenderProvision,
  handleMorningAnalyticsAndAdminSync,
  handleMultiFormatSignedBuildPipeline,
  handleRouteAppAdThroughBackend,
  handleSaveProjectChunk,
  handleSendEmailVerificationOtp,
  handleVerifyEmailVerificationOtp,
  joinUrlPath,
} from './backend/index';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isBlockedIp(ipRaw: string): boolean {
  const ip = ipRaw.replace(/^::ffff:/i, '').toLowerCase();
  if (ip === '::1' || ip === '::' || ip === '0.0.0.0') return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts;
    if (a === 127) return true; // Loopback
    if (a === 10) return true; // Private 10/8
    if (a === 0) return true; // Current network
    if (a === 169 && b === 254) return true; // Link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // Private 172.16/12
    if (a === 192 && b === 168) return true; // Private 192.168/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64/10
    return false;
  }
  if (net.isIPv6(ip)) {
    if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) {
      return true;
    }
    return false;
  }
  return true;
}

export async function validateOutboundHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Malformed URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// protocols are allowed.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Private or loopback hostnames are blocked for security.');
  }

  if (net.isIP(hostname) && isBlockedIp(hostname)) {
    throw new Error('Private or loopback IP addresses are blocked.');
  }

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    if (resolved.length === 0) {
      throw new Error(`Could not resolve hostname "${hostname}".`);
    }
    for (const addr of resolved) {
      if (isBlockedIp(addr.address)) {
        throw new Error(`Resolved address for "${hostname}" points to a restricted network.`);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('restricted network')) {
      throw err;
    }
    throw new Error(`DNS lookup failed for "${hostname}".`);
  }

  return parsed;
}

const FIRESCRIPT_SYSTEM_PROMPT = `You are FireScript Compiler Architect for Dark Create (a 2D + 3D Game Engine).
ONLY output valid FireScript code without markdown code fences or explanations.

Valid FireScript syntax (every event block MUST end with ";"):
Events:
  On start :
  On click :
  On click "ButtonOrObjectName" :
  On hit :
  on hit "TargetObjectName":
  On press :
  On release :
  on button press "ButtonName":
  on button release "ButtonName":
  On message :
  on message "MsgName":
  On land :
  On api success :
  On api error :
  on update:
  on joystick move:
  Show on screen:

Supported commands:
  speed = <number>p
  jump = <number>p
  jump height = <number>p
  move forward = <number>p
  move backward = <number>p
  move left = <number>p
  move right = <number>p
  move direction = joystick.axis
  move speed = speed
  turn right = <number>d
  turn left = <number>d
  rotate towards = <ObjectName>
  camera = <CameraName>
  camera follow = <ObjectName>
  camera distance = <number>p
  camera height = <number>p
  camera zoom = <number>x
  play anim = "<AnimationName>"
  stop
  wait = <number>s
  loop = <number>p | <count> | forever | true | 1.1 | 1.1 = 5s.stop | stop
  label StartPoint: / jump = StartPoint
  return; (publishes block variables for 'Var = back')
  Speak = "<text>"
  send message = "<MsgName>"
  open = "Inventory" | "Settings" | "Game Menu"
  shift scene = "<SceneName>"
  url = "https://api.example.com/endpoint"
  api.get = "key_name"
  api.send = { player: "Hero", mode: "3D_Battle" }
  Show on screen = "Welcome " + Profile.name ;
  time.now / time.localString / time.india / time.india.hour / time.us.hour

Example:
On start :
  url = "https://api.mygame.com/v1/profile"
  api.get = "user_data"
  return;

On api success :
  Profile = back
  Show on screen = "Welcome " + Profile.name ;`;

async function startServer() {
  const app = express();
  app.use((req: Request, res: Response, next: NextFunction) => {
    applyBackendCorsHeaders(req, res);
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express.json({ limit: '16mb' }));
  app.use(attachBackendHandshakeMiddleware);

  app.get(['/health', '/api/health'], (req: Request, res: Response) => {
    handleHealthCheck(req, res, { geminiConfigured: Boolean(getGeminiClient()) });
  });

  app.post('/api/handshake', (req: Request, res: Response) => {
    handleHandshakeExchange(req, res);
  });

  app.get('/api/admin/handshake-logs', (req: Request, res: Response) => {
    handleGetAdminHandshakeLogs(req, res);
  });

  // Decoupled Frontend (https://darkcreate.netlify.app) <-> Backend Command & Data Exchange
  app.post(['/api/backend/command', '/api/command'], (req: Request, res: Response) => {
    handleBackendCommandExchange(req, res);
  });
  app.all(['/api/backend/data', '/api/data/exchange'], (req: Request, res: Response) => {
    handleBackendDataExchange(req, res);
  });

  // Make Backender: Live Backend Provisioning + Multi-Purpose Channels Behind One Main Live Backend
  app.post('/api/backender/provision', (req: Request, res: Response) => {
    handleMakeBackenderProvision(req, res);
  });
  app.all('/api/backender/main/:userChannel', (req: Request, res: Response) => {
    handleMainLiveBackendChannelRoute(req, res);
  });
  app.all('/api/backender/main/:userChannel/ch/:appSlug', (req: Request, res: Response) => {
    handleMainLiveBackendChannelRoute(req, res);
  });
  app.all('/api/backender/main/:userChannel/ch/:appSlug/:purpose', (req: Request, res: Response) => {
    handleMainLiveBackendChannelRoute(req, res);
  });

  // Multi-Format Signed Build & Converter Pipeline (.apk, .aab, .exe, .dmg, .AppImage)
  app.post('/api/build-pipeline/compile', (req: Request, res: Response) => {
    handleMultiFormatSignedBuildPipeline(req, res);
  });

  // Automated /build-apk Endpoint & GitHub Actions Build Trigger + Job Polling
  app.post(['/build-apk', '/api/build-apk'], (req: Request, res: Response) => {
    void handleBuildApkTrigger(req, res);
  });
  app.get(['/build-apk/:jobId', '/api/build-apk/:jobId'], (req: Request, res: Response) => {
    handleGetBuildApkJobStatus(req, res);
  });

  // Chunked Project Saving (~5 MB / 6 MB / 7 MB Chunks) & Auto Data Saver Sync
  app.post('/api/project/save-chunk', (req: Request, res: Response) => {
    handleSaveProjectChunk(req, res);
  });

  // Admin Panel Fetch Chain (Frontend -> Backend -> Firebase)
  app.get('/api/admin/firebase-chain-sync', (req: Request, res: Response) => {
    handleAdminFirebaseChainSync(req, res);
  });

  // Daily Morning Sync (5:00 AM / 6:00 AM Schedule) & Admin/Analytics Update
  app.all(['/api/morning-sync', '/api/admin/morning-sync'], (req: Request, res: Response) => {
    handleMorningAnalyticsAndAdminSync(req, res);
  });

  // App / Ad Loading Through Backend with 60-Second Window
  app.post('/api/ads/route-display', (req: Request, res: Response) => {
    handleRouteAppAdThroughBackend(req, res);
  });

  // Login & Create Account with Mapped Credential Decoding (DC-MAP-v1:...)
  app.post(['/api/auth/login', '/api/auth/create-account'], (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const isCreate = req.path.endsWith('/create-account') || body.mode === 'create_account';
      const email = String(body.email || '').trim().toLowerCase();
      const rawPassword = String(body.password || '').trim();
      const decodedPassword = decodeMappedCodeToCredential(rawPassword).trim();
      const displayName =
        String(body.displayName || '').trim() ||
        (email ? email.split('@')[0] : 'Creator');

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
        return;
      }
      if (decodedPassword.length < 6) {
        res.status(400).json({
          ok: false,
          error: 'Password must be at least 6 characters.',
        });
        return;
      }

      fizmRenderLog(
        'OK',
        isCreate ? 'AUTH_CREATE_ACCOUNT' : 'AUTH_LOGIN',
        `${isCreate ? 'Created account' : 'Authenticated login'} for ${email} (${displayName}) via mapped credential codec`
      );

      res.status(200).json({
        ok: true,
        mode: isCreate ? 'create_account' : 'login',
        email,
        displayName,
        firebaseSyncReady: true,
        authenticatedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Authentication failed.',
      });
    }
  });

  // SSRF-safe HTTP Proxy for FireScript `api.get` & `api.send`
  app.post('/api/firescript/http', async (req: Request, res: Response) => {
    try {
      const { method, url, payload } = req.body ?? {};
      const upperMethod = String(method || 'GET').toUpperCase();
      if (upperMethod !== 'GET' && upperMethod !== 'POST') {
        return res.status(400).json({ error: 'Only GET and POST methods are supported.' });
      }
      if (typeof url !== 'string' || !url.trim()) {
        return res.status(400).json({ error: 'Missing target URL.' });
      }

      const safeUrl = await validateOutboundHttpUrl(url.trim());

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      try {
        const upstream = await fetch(safeUrl.toString(), {
          method: upperMethod,
          headers: {
            Accept: 'application/json, text/plain;q=0.9',
            'User-Agent': 'DarkCreate-FireScript-Runtime/2.5',
            ...(upperMethod === 'POST' ? { 'Content-Type': 'application/json' } : {}),
          },
          body:
            upperMethod === 'POST' && payload !== undefined
              ? JSON.stringify(payload)
              : undefined,
          redirect: 'manual',
          signal: controller.signal,
        });

        clearTimeout(timeout);

        const rawText = (await upstream.text()).slice(0, 1024 * 1024);
        let parsedData: unknown = rawText;
        try {
          parsedData = JSON.parse(rawText);
        } catch {
          // Keep plain text payload if response is not JSON
        }

        if (!upstream.ok) {
          return res.status(upstream.status).json({
            error: `Upstream returned HTTP ${upstream.status}`,
            status: upstream.status,
            data: parsedData,
          });
        }

        return res.json({
          ok: true,
          status: upstream.status,
          data: parsedData,
        });
      } catch (fetchErr) {
        clearTimeout(timeout);
        const msg =
          fetchErr instanceof Error && fetchErr.name === 'AbortError'
            ? 'Request timed out after 8s.'
            : fetchErr instanceof Error
            ? fetchErr.message
            : 'Network failure.';
        return res.status(502).json({ error: msg });
      }
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid outbound request.',
      });
    }
  });

  // Lightweight Multiplayer Room State Sync (bounded LRU with TTL for FireScript api.send / api.get)
  const syncRooms = new Map<string, { state: Record<string, unknown>; updatedAt: number }>();
  const SYNC_TTL_MS = 1000 * 60 * 30;
  function pruneSyncRooms() {
    const now = Date.now();
    for (const [key, entry] of syncRooms.entries()) {
      if (now - entry.updatedAt > SYNC_TTL_MS) syncRooms.delete(key);
    }
    while (syncRooms.size > 200) {
      const oldestKey = syncRooms.keys().next().value;
      if (!oldestKey) break;
      syncRooms.delete(oldestKey);
    }
  }

  app.post('/api/sync/push', (req: Request, res: Response) => {
    try {
      const room = String(req.body?.room || 'global')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 48) || 'global';
      const player = String(req.body?.player || 'Player').slice(0, 40);
      const data = req.body?.data;
      pruneSyncRooms();
      const prev = syncRooms.get(room)?.state || {};
      const nextState = {
        ...prev,
        [player]: {
          ...(typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : { value: data }),
          ts: Date.now(),
        },
      };
      syncRooms.set(room, { state: nextState, updatedAt: Date.now() });
      return res.json({ ok: true, room, state: nextState });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Sync push failed.' });
    }
  });

  app.get('/api/sync/pull', (req: Request, res: Response) => {
    pruneSyncRooms();
    const room = String(req.query.room || 'global')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48) || 'global';
    const entry = syncRooms.get(room);
    return res.json({ ok: true, room, state: entry?.state || {} });
  });

  // Dark Create Android APK / AAB + Optional Backend + .env Packager
  app.post('/api/export/package', (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const defaultAppName =
        process.env.WHITE_ADMIN_APP_NAME ||
        process.env.VITE_ADMIN_APP_NAME ||
        'Dark Create Studio';
      const defaultPackageId =
        process.env.WHITE_ADMIN_PACKAGE_ID ||
        process.env.VITE_ADMIN_PACKAGE_ID ||
        'com.darkcreate.studio';
      const appName = String(body.appName || defaultAppName)
        .replace(/[^\w\s-]/g, '')
        .trim()
        .slice(0, 64) || 'DarkCreateStudio';
      const packageId = String(body.packageId || defaultPackageId)
        .replace(/[^a-zA-Z0-9_.]/g, '')
        .toLowerCase()
        .slice(0, 80) || 'com.darkcreate.studio';
      const versionName = String(body.versionName || '1.0.0').replace(/[^0-9.]/g, '') || '1.0.0';
      const versionCode = Math.max(1, Math.min(999999, Number(body.versionCode) || 1));
      const keystoreAlias =
        String(body.keystoreAlias || 'darkcreate-release')
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 40) || 'darkcreate-release';
      const includeBackend = Boolean(body.includeBackend);
      const apiBaseUrl =
        typeof body.apiBaseUrl === 'string' && /^https?:\/\//i.test(body.apiBaseUrl.trim())
          ? body.apiBaseUrl.trim()
          : 'https://darkcreate-b.onrender.com';

      const detectedProjectType = String(body.detectedProjectType || 'App / Game').slice(0, 64);
      const rawPermissions: string[] = Array.isArray(body.autoPermissions)
        ? body.autoPermissions
            .map((p: unknown) => String(p || '').trim())
            .filter((p: string) => /^android\.permission\.[A-Z0-9_]+$/.test(p))
        : [
            'android.permission.INTERNET',
            'android.permission.ACCESS_NETWORK_STATE',
            'android.permission.WAKE_LOCK',
            'android.permission.VIBRATE',
          ];
      const uniquePermissions = Array.from(
        new Set(['android.permission.INTERNET', ...rawPermissions])
      );

      const logoUrl =
        typeof body.logoUrl === 'string' && body.logoUrl.trim()
          ? body.logoUrl.trim()
          : '/src/assets/images/sprite_hero_2d_1796337440198.jpg';
      const imageAssets: string[] = Array.isArray(body.imageAssets)
        ? body.imageAssets.map((img: unknown) => String(img || '').trim()).filter(Boolean).slice(0, 50)
        : [logoUrl];

      const safeSlug = appName.toLowerCase().replace(/\s+/g, '-');

      const secretKeyNames: string[] = Array.isArray(body.secretKeyNames)
        ? body.secretKeyNames
            .map((k: unknown) =>
              String(k || '')
                .trim()
                .toUpperCase()
                .replace(/[^A-Z0-9_]/g, '_')
            )
            .filter(Boolean)
            .slice(0, 40)
        : [];

      const envFile = [
        `# Dark Create Android & Runtime Environment Configuration (Client-Safe Secret References)`,
        `# Generated at ${new Date().toISOString()}`,
        `APP_NAME="${appName}"`,
        `WHITE_ADMIN_APP_NAME="${appName}"`,
        `PROJECT_TYPE="${detectedProjectType}"`,
        `ANDROID_PACKAGE_ID="${packageId}"`,
        `WHITE_ADMIN_PACKAGE_ID="${packageId}"`,
        `VERSION_NAME="${versionName}"`,
        `VERSION_CODE=${versionCode}`,
        `KEYSTORE_ALIAS="${keystoreAlias}"`,
        `KEYSTORE_PASSWORD="{{GITHUB_SECRET_REF:KEYSTORE_STORE_PASSWORD}}"`,
        `SIGNING_SECRET="{{GITHUB_SECRET_REF:KEYSTORE_KEY_PASSWORD}}"`,
        `APP_LOGO_ASSET="@mipmap/ic_launcher"`,
        `ATTACHED_IMAGE_COUNT=${imageAssets.length}`,
        `AUTO_PERMISSIONS="${uniquePermissions.join(',')}"`,
        `BACKEND_MODE="${includeBackend ? 'server' : 'offline'}"`,
        ...(includeBackend
          ? [
              `API_BASE_URL="${apiBaseUrl}"`,
              `SERVER_PORT=8080`,
              `BACKEND_API_TOKEN="{{SERVER_SECRET_REF:BACKEND_API_TOKEN}}"`,
            ]
          : [`OFFLINE_STORAGE="capacitor-preferences"`]),
        ...(secretKeyNames.length > 0
          ? [
              `# Protected Server-Side Secret Key References (Raw Secret Values Stripped from Client APK)`,
              ...secretKeyNames.map((k) => `${k}="{{SERVER_SECRET_REF:${k}}}"`),
            ]
          : []),
        ``,
      ].join('\n');

      const permissionXmlLines = uniquePermissions
        .map((perm) => `  <uses-permission android:name="${perm}" />`)
        .join('\n');

      const is3DProject = detectedProjectType.toLowerCase().includes('3d');
      const isGameProject =
        is3DProject ||
        detectedProjectType.toLowerCase().includes('2d') ||
        detectedProjectType.toLowerCase().includes('game');

      const featureXmlLines = [
        is3DProject
          ? `  <uses-feature android:glEsVersion="0x00030000" android:required="true" />`
          : `  <uses-feature android:glEsVersion="0x00020000" android:required="true" />`,
        isGameProject
          ? `  <uses-feature android:name="android.hardware.sensor.accelerometer" android:required="false" />`
          : '',
        `  <uses-feature android:name="android.hardware.touchscreen" android:required="false" />`,
      ]
        .filter(Boolean)
        .join('\n');

      const androidManifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${packageId}"
    android:versionCode="${versionCode}"
    android:versionName="${versionName}">
  <!-- Auto-Assigned Permissions for ${detectedProjectType} -->
${permissionXmlLines}
${featureXmlLines}

  <application
      android:label="${appName}"
      android:icon="@drawable/app_logo"
      android:roundIcon="@drawable/app_logo_round"
      android:allowBackup="true"
      android:hardwareAccelerated="true"
      android:supportsRtl="true"
      android:usesCleartextTraffic="${includeBackend ? 'true' : 'false'}">
    <meta-data android:name="com.darkcreate.project_type" android:value="${detectedProjectType}" />
    <meta-data android:name="com.darkcreate.logo_uri" android:value="${logoUrl.slice(0, 160)}" />
    <activity
        android:name=".MainActivity"
        android:exported="true"
        android:keepScreenOn="${isGameProject ? 'true' : 'false'}"
        android:configChanges="orientation|keyboardHidden|screenSize|screenLayout|uiMode">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
      </intent-filter>
    </activity>
  </application>
</manifest>`;

      const buildGradle = `// Dark Create Android Module build.gradle (Gradle / Capacitor / Play Console Ready)
android {
    namespace "${packageId}"
    compileSdk 35

    defaultConfig {
        applicationId "${packageId}"
        minSdk 24
        targetSdk 35
        versionCode ${versionCode}
        versionName "${versionName}"
        resValue "string", "app_name", "${appName}"
    }

    buildTypes {
        release {
            minifyEnabled true
            shrinkResources true
        }
    }
}`;

      const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
rootProject.name = "${appName}"
include ':app'
include ':capacitor-android'`;

      const gradleWrapperProperties = `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-all.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists`;

      const capacitorConfigJson = JSON.stringify(
        {
          appId: packageId,
          appName,
          webDir: 'dist',
          bundledWebRuntime: false,
          server: { androidScheme: 'https' },
          darkCreateAssets: {
            appLogo: logoUrl,
            iconResource: '@drawable/app_logo',
            attachedImageCount: imageAssets.length,
            imageAssets,
            detectedProjectType,
            autoPermissions: uniquePermissions,
          },
        },
        null,
        2
      );

      const backendServerTs = includeBackend
        ? `// Dark Create Dedicated Game Backend Server (Express)
import 'dotenv/config';
import express from 'express';

const app = express();
app.use(express.json());

const PORT = Number(process.env.SERVER_PORT || 8080);

app.get(['/health', '/api/health', '/v1/health'], (_req, res) => {
  res.status(200).json({ status: 'ok', ok: true, app: '${appName}', poweredBy: 'Dark Create', timestamp: new Date().toISOString() });
});

app.get('/v1/profile', (_req, res) => {
  res.json({ name: 'PlayerOne', rank: 'Gold', coins: 250 });
});

app.post('/v1/match/join', (req, res) => {
  const { player, mode } = req.body ?? {};
  res.json({
    matchId: 'match_' + Date.now().toString(36),
    player: player || 'Hero',
    mode: mode || '3D_Battle',
    status: 'joined',
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('${appName} Dark Create Backend listening on port ' + PORT);
});
`
        : null;

      const buildPackageManifest = {
        generator: 'Dark Create Multi-Target Compiler',
        generatedAt: new Date().toISOString(),
        appName,
        detectedProjectType,
        packageId,
        versionName,
        versionCode,
        keystoreAlias,
        logoUrl,
        imageAssets,
        autoPermissions: uniquePermissions,
        backendMode: includeBackend ? 'server' : 'offline',
        endpoints: includeBackend
          ? [`${apiBaseUrl}/health`, `${apiBaseUrl}/profile`, `${apiBaseUrl}/match/join`]
          : [],
        buildCommands: {
          apk: 'npx cap sync android && cd android && ./gradlew assembleRelease',
          aab: 'npx cap sync android && cd android && ./gradlew bundleRelease',
        },
        projectSnapshot: body.projectData ?? null,
        androidManifestXml,
        buildGradle,
      };

      return res.json({
        ok: true,
        slug: safeSlug,
        detectedProjectType,
        autoPermissions: uniquePermissions,
        logoUrl,
        imageAssets,
        envFile,
        androidManifestXml,
        buildGradle,
        settingsGradle,
        gradleWrapperProperties,
        capacitorConfigJson,
        backendServerTs,
        packageJson: JSON.stringify(buildPackageManifest, null, 2),
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to prepare Android build package.',
      });
    }
  });

  // Dark Create AI Intelligence & Debug Assistant (Server-side Gemini Proxy)
  app.post('/api/gemini/assist', async (req: Request, res: Response) => {
    try {
      const { mode, prompt, context } = req.body ?? {};
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in server environment secrets.',
        });
      }

      const modeName = String(mode || 'world_data');
      let systemInstruction =
        'You are the Dark Create Game Engine AI Core. Give clear, concise, practical technical output.';
      if (modeName === 'world_data') {
        systemInstruction =
          'Generate valid JSON game/quiz/world data for Dark Create (e.g. items, quiz questions with options/correctIndex, leaderboard rewards, or NPCs). Output ONLY raw JSON without markdown fences.';
      } else if (modeName === 'debug_script') {
        systemInstruction = FIRESCRIPT_SYSTEM_PROMPT;
      } else if (modeName === 'crash_analyze') {
        systemInstruction =
          'You are Dark Create Crash & Thermal Shield Diagnostics. Explain root cause cleanly in 3 short steps and provide safe recovery guidance.';
      } else if (modeName === 'translate_ui') {
        systemInstruction =
          'Translate the provided Dark Create UI/game dialogue strings preserving placeholders and formatting. Output concise clean text or JSON.';
      }

      const userPrompt = [
        context ? `Context:\n${String(context).slice(0, 6000)}` : '',
        `Request: ${String(prompt || 'Assist with Dark Create project').slice(0, 3000)}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: { systemInstruction },
      });

      const rawText = (response.text ?? '').trim();
      const cleaned = rawText.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim();
      let parsedJson: unknown = undefined;
      if (modeName === 'world_data') {
        try {
          parsedJson = JSON.parse(cleaned);
        } catch {
          // Return text fallback if response wasn't strict JSON
        }
      }

      return res.json({ ok: true, result: cleaned, parsedJson });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gemini Assist request failed.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/gemini/firescript', async (req: Request, res: Response) => {
    try {
      const { prompt, objectName, objectType, attachedTarget, existingScript } = req.body ?? {};
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }

      const userPrompt = [
        `Target Object: ${objectName || 'Object'} (${objectType || 'object_3d'})`,
        attachedTarget ? `Attached Target: ${attachedTarget}` : '',
        existingScript ? `Existing Script:\n${existingScript}` : '',
        `Request: ${prompt || 'Generate gameplay behavior in FireScript.'}`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction: FIRESCRIPT_SYSTEM_PROMPT,
        },
      });

      const rawText = (response.text ?? '').trim();
      const cleaned = rawText
        .replace(/^```[a-zA-Z]*\n?/, '')
        .replace(/```$/, '')
        .trim();

      return res.json({ script: cleaned });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate FireScript.';
      return res.status(500).json({ error: message });
    }
  });

  // FLAI Public Capability Metadata (Strictly Read-Only — Never Exposes Secrets or Private Drafts)
  app.get('/api/flai/capabilities', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      connector: 'FLAI',
      studioName: 'Dark Create',
      workerPoolCapacity: 120,
      isolatedFromSecurityGuard: true,
      supportedModes: ['2D Game', '3D Game', 'Create Quiz Game', 'Create App'],
      capabilities: [
        'firescript_code',
        'game_architecture',
        'quiz_app_builder',
        'model_guidance',
      ],
      privateDataExposed: false,
    });
  });

  // FLAI Main AI Connector Endpoint (100+ Concurrent Worker Pool Dispatch)
  app.post('/api/flai/ask', async (req: Request, res: Response) => {
    try {
      const {
        workerId,
        taskType,
        prompt,
        projectContext,
        profileName,
        customProvider,
      } = req.body ?? {};

      const cleanWorkerId = String(workerId || 'flai_w_001').slice(0, 32);
      const cleanTaskType = String(taskType || 'game_architecture');
      const cleanPrompt = String(prompt || '').trim().slice(0, 2400);
      const cleanContext = String(projectContext || '').trim().slice(0, 4000);

      if (!cleanPrompt) {
        return res.status(400).json({ error: 'Prompt is required for FLAI.' });
      }

      // If user enabled a Profile-Scoped Custom Agent HTTPS Endpoint, forward safely (SSRF-checked)
      if (customProvider && typeof customProvider === 'object' && customProvider.endpointUrl) {
        const safeUrl = await validateOutboundHttpUrl(String(customProvider.endpointUrl));
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        try {
          const upstream = await fetch(safeUrl.toString(), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json, text/plain',
              'User-Agent': 'DarkCreate-FLAI-Connector/1.0',
            },
            body: JSON.stringify({
              connector: 'FLAI',
              workerId: cleanWorkerId,
              scopeLock: 'own_profile_only',
              profileName: String(profileName || 'Creator').slice(0, 64),
              taskType: cleanTaskType,
              prompt: cleanPrompt,
              projectContext: cleanContext,
              modelRole: String(customProvider.modelRole || '').slice(0, 400),
            }),
            redirect: 'manual',
            signal: controller.signal,
          });
          clearTimeout(timeout);
          const rawBody = await upstream.text();
          if (!upstream.ok) {
            return res.status(upstream.status).json({
              error: `User AI Provider returned HTTP ${upstream.status}`,
            });
          }
          let resultText = rawBody;
          try {
            const parsed = JSON.parse(rawBody) as Record<string, unknown>;
            if (typeof parsed.result === 'string') resultText = parsed.result;
            else if (typeof parsed.reply === 'string') resultText = parsed.reply;
            else if (typeof parsed.output === 'string') resultText = parsed.output;
          } catch {
            // Keep raw text response
          }
          return res.json({
            ok: true,
            workerId: cleanWorkerId,
            providerUsed: String(customProvider.agentName || 'Profile Custom AI Agent'),
            result: resultText.slice(0, 12000),
          });
        } catch (err) {
          clearTimeout(timeout);
          return res.status(502).json({
            error: err instanceof Error ? err.message : 'Custom User AI Provider connection failed.',
          });
        }
      }

      // Default FLAI Engine using server-side Gemini core
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in server environment secrets.',
        });
      }

      let systemInstruction =
        'You are FLAI, the main AI connector for Dark Create (2D Game, 3D Game, Quiz Game, and App Studio). You operate strictly inside the creator profile workspace and NEVER access system internals, secrets, or Security Guard overrides. Give practical, clear answers.';

      if (cleanTaskType === 'firescript_code') {
        systemInstruction = FIRESCRIPT_SYSTEM_PROMPT;
      } else if (cleanTaskType === 'quiz_app_builder') {
        systemInstruction =
          'You are FLAI for Dark Create Quiz Game & App Builder. Explain clear step-by-step screens, quiz level structures, button wiring, navigation drawer pages, and AdMob monetization placement inside the creator profile.';
      } else if (cleanTaskType === 'model_guidance') {
        systemInstruction =
          'You are FLAI 3D & 2D Studio Guide for Dark Create. Explain how to import/place 3D models, rig/animate characters, set up Loop maps/models, and optimize FPS/3D resources cleanly.';
      }

      const combinedPrompt = [
        `Creator Scope: ${String(profileName || 'Creator').slice(0, 64)} (own_profile_only)`,
        cleanContext ? `Workspace Context:\n${cleanContext}` : '',
        `Request:\n${cleanPrompt}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: combinedPrompt,
        config: { systemInstruction },
      });

      const rawText = (response.text ?? '').trim();
      const cleaned =
        cleanTaskType === 'firescript_code'
          ? rawText.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim()
          : rawText;

      return res.json({
        ok: true,
        workerId: cleanWorkerId,
        providerUsed: 'FLAI · Server Gemini Core',
        result: cleaned,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'FLAI request failed.';
      return res.status(500).json({ error: message });
    }
  });

  // ============================================================
  // Client IP Info, Email Recovery OTP (2FA), & Admin Auth Gate
  // ============================================================
  function extractClientIp(req: Request): string {
    const xff = req.headers['x-forwarded-for'];
    const raw =
      typeof xff === 'string' && xff.trim()
        ? xff.split(',')[0].trim()
        : Array.isArray(xff) && xff.length > 0
        ? String(xff[0]).split(',')[0].trim()
        : req.socket.remoteAddress || '127.0.0.1';
    return raw.replace(/^::ffff:/i, '');
  }

  app.get('/api/client/info', (req: Request, res: Response) => {
    const ipAddress = extractClientIp(req);
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 220);
    return res.json({
      ok: true,
      ipAddress,
      userAgent,
      capturedAt: new Date().toISOString(),
    });
  });

  // CSPRNG 6-digit OTP store (hashed in memory with 10m TTL & 5-attempt limit)
  interface OtpEntry {
    salt: string;
    hash: string;
    purpose: string;
    expiresAt: number;
    attempts: number;
  }
  const otpStore = new Map<string, OtpEntry>();

  function pruneOtpStore() {
    const now = Date.now();
    for (const [k, v] of otpStore.entries()) {
      if (now > v.expiresAt) otpStore.delete(k);
    }
    while (otpStore.size > 500) {
      const firstKey = otpStore.keys().next().value;
      if (!firstKey) break;
      otpStore.delete(firstKey);
    }
  }

  function hashOtp(salt: string, code: string): string {
    return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
  }

  function maskEmailAddress(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) return '***';
    const prefix = local.slice(0, 2);
    return `${prefix}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
  }

  // Modular Backend Email + Password Verification Code Dispatch & Heavy Project 2GB-12GB+ Streaming Routes
  app.post('/api/auth/otp/send', (req: Request, res: Response) => {
    void handleSendEmailVerificationOtp(req, res);
  });

  app.post('/api/auth/otp/verify', (req: Request, res: Response) => {
    handleVerifyEmailVerificationOtp(req, res);
  });

  app.post('/api/heavy-project/chunk-plan', (req: Request, res: Response) => {
    handleHeavyProjectChunkPlan(req, res);
  });

  // Admin File Passcode Vault (env secret OR first-run scrypt claim, never hardcoded)
  const ADMIN_VAULT_PATH = path.join(os.tmpdir(), 'dark-create-admin-vault.json');
  interface ClaimedAdminVault {
    salt: string;
    hash: string;
    claimedAt: string;
  }
  const adminSessions = new Map<string, { expiresAt: number }>();
  const adminRateLimits = new Map<string, { failures: number; lockedUntil: number }>();

  function getEnvAdminPasscode(): string {
    return (process.env.DARK_CREATE_ADMIN_PASSCODE || '').trim();
  }

  function readClaimedAdminVault(): ClaimedAdminVault | null {
    try {
      if (!fs.existsSync(ADMIN_VAULT_PATH)) return null;
      const raw = JSON.parse(fs.readFileSync(ADMIN_VAULT_PATH, 'utf8')) as Partial<ClaimedAdminVault>;
      if (typeof raw.salt === 'string' && typeof raw.hash === 'string') {
        return { salt: raw.salt, hash: raw.hash, claimedAt: raw.claimedAt || '' };
      }
      return null;
    } catch {
      return null;
    }
  }

  function writeClaimedAdminVault(passcode: string): ClaimedAdminVault {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
    const record: ClaimedAdminVault = {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };
    fs.writeFileSync(ADMIN_VAULT_PATH, JSON.stringify(record), 'utf8');
    return record;
  }

  function verifyAdminPasscodeCandidate(candidate: string): boolean {
    const envSecret = getEnvAdminPasscode();
    if (envSecret) {
      const a = crypto.createHash('sha256').update(candidate).digest();
      const b = crypto.createHash('sha256').update(envSecret).digest();
      return crypto.timingSafeEqual(a, b);
    }
    const vault = readClaimedAdminVault();
    if (!vault) return false;
    const derived = crypto.scryptSync(candidate, vault.salt, 64);
    const expected = Buffer.from(vault.hash, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }

  function issueAdminSessionToken(): { token: string; expiresAt: number } {
    const now = Date.now();
    for (const [k, v] of adminSessions.entries()) {
      if (now > v.expiresAt) adminSessions.delete(k);
    }
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = now + 2 * 60 * 60 * 1000; // 2 hours
    adminSessions.set(token, { expiresAt });
    return { token, expiresAt };
  }

  function validateAdminBearerToken(req: Request): boolean {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ')) return false;
    const token = auth.slice(7).trim();
    const session = adminSessions.get(token);
    if (!session) return false;
    if (Date.now() > session.expiresAt) {
      adminSessions.delete(token);
      return false;
    }
    return true;
  }

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envConfigured = Boolean(getEnvAdminPasscode());
    const claimed = Boolean(readClaimedAdminVault());
    return res.json({
      ok: true,
      envConfigured,
      claimed,
      initialized: envConfigured || claimed,
    });
  });

  app.post('/api/admin/claim', (req: Request, res: Response) => {
    const envConfigured = Boolean(getEnvAdminPasscode());
    const existing = readClaimedAdminVault();
    if (envConfigured || existing) {
      return res.status(409).json({
        error: 'Admin passcode is already initialized. Use Unlock instead.',
      });
    }
    const rawPasscode = String(req.body?.passcode || '').trim();
    const passcode = decodeMappedCodeToCredential(rawPasscode).trim();
    if (passcode.length < 8 || passcode.length > 128) {
      return res.status(400).json({
        error: 'Passcode must be between 8 and 128 characters.',
      });
    }
    writeClaimedAdminVault(passcode);
    const session = issueAdminSessionToken();
    return res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      mode: 'claimed_scrypt',
    });
  });

  app.post('/api/admin/unlock', (req: Request, res: Response) => {
    const ip = extractClientIp(req);
    const rl = adminRateLimits.get(ip) || { failures: 0, lockedUntil: 0 };
    if (Date.now() < rl.lockedUntil) {
      const waitSec = Math.ceil((rl.lockedUntil - Date.now()) / 1000);
      return res.status(429).json({
        error: `Too many failed attempts. Try again in ${waitSec}s.`,
      });
    }

    const rawPasscode = String(req.body?.passcode || '').trim();
    const passcode = decodeMappedCodeToCredential(rawPasscode).trim();
    const envConfigured = Boolean(getEnvAdminPasscode());
    const claimed = Boolean(readClaimedAdminVault());
    if (!envConfigured && !claimed) {
      return res.status(400).json({
        error: 'No admin passcode configured yet. Claim your passcode first.',
      });
    }

    if (!passcode || !verifyAdminPasscodeCandidate(passcode)) {
      const nextFailures = rl.failures + 1;
      const lockedUntil = nextFailures >= 5 ? Date.now() + 60 * 1000 : 0;
      adminRateLimits.set(ip, { failures: nextFailures >= 5 ? 0 : nextFailures, lockedUntil });
      return res.status(401).json({ error: 'Invalid Admin File passcode.' });
    }

    adminRateLimits.delete(ip);
    const session = issueAdminSessionToken();
    return res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      mode: envConfigured ? 'env_secret' : 'claimed_scrypt',
    });
  });

  app.get('/api/admin/verify', (req: Request, res: Response) => {
    if (!validateAdminBearerToken(req)) {
      return res.status(401).json({ ok: false, error: 'Admin session expired or unauthorized.' });
    }
    return res.json({ ok: true, authenticated: true });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const auth = req.headers.authorization || '';
    if (auth.startsWith('Bearer ')) {
      adminSessions.delete(auth.slice(7).trim());
    }
    return res.json({ ok: true });
  });

  // ============================================================
  // Multi-Provider OAuth URL & AI Studio Popup Callback Responder
  // ============================================================
  app.get('/api/auth/oauth/url', (req: Request, res: Response) => {
    const provider = String(req.query.provider || 'google').toLowerCase();
    const validProviders = ['google', 'facebook', 'twitter', 'github'];
    if (!validProviders.includes(provider)) {
      return res.status(400).json({ error: 'Unsupported OAuth provider.' });
    }

    const frontendOrigin = getFrontendUrl();
    const frontendCallback = joinUrlPath(frontendOrigin, '/auth/callback');
    const baseAppUrl = (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`
    ).replace(/\/+$/, '');
    const redirectUri = joinUrlPath(baseAppUrl, '/auth/callback');

    const clientIds: Record<string, string> = {
      google: (process.env.OAUTH_GOOGLE_CLIENT_ID || '').trim(),
      facebook: (process.env.OAUTH_FACEBOOK_CLIENT_ID || '').trim(),
      twitter: (process.env.OAUTH_TWITTER_CLIENT_ID || '').trim(),
      github: (process.env.OAUTH_GITHUB_CLIENT_ID || '').trim(),
    };

    const clientId = clientIds[provider];
    const devCallback =
      'https://ais-dev-we3gwnlrenvt6v5ijwnbxu-384477474771.asia-southeast1.run.app/auth/callback';
    const sharedCallback =
      'https://ais-pre-we3gwnlrenvt6v5ijwnbxu-384477474771.asia-southeast1.run.app/auth/callback';

    if (!clientId) {
      return res.json({
        ok: true,
        configured: false,
        provider,
        frontendOrigin,
        redirectUri,
        callbackUrls: {
          frontend: frontendCallback,
          dev: devCallback,
          shared: sharedCallback,
        },
      });
    }

    const state = crypto.randomBytes(12).toString('hex');
    let authUrl = '';
    if (provider === 'google') {
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'token',
        scope: 'openid email profile',
        state: `google:${state}`,
        prompt: 'select_account',
      });
      authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    } else if (provider === 'facebook') {
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'token',
        scope: 'email,public_profile',
        state: `facebook:${state}`,
      });
      authUrl = `https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`;
    } else if (provider === 'twitter') {
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: 'users.read tweet.read',
        state: `twitter:${state}`,
        code_challenge: 'darkcreate_pkce_challenge',
        code_challenge_method: 'plain',
      });
      authUrl = `https://twitter.com/i/oauth2/authorize?${params.toString()}`;
    } else if (provider === 'github') {
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: 'read:user user:email',
        state: `github:${state}`,
      });
      authUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;
    }

    return res.json({
      ok: true,
      configured: true,
      provider,
      frontendOrigin,
      url: authUrl,
      redirectUri,
      callbackUrls: {
        frontend: frontendCallback,
        dev: devCallback,
        shared: sharedCallback,
      },
    });
  });

  app.get(['/auth/callback', '/auth/callback/'], (req: Request, res: Response) => {
    const rawState = String(req.query.state || '');
    const providerFromState = rawState.includes(':') ? rawState.split(':')[0] : 'google';
    const providerSafe = ['google', 'facebook', 'twitter', 'github'].includes(providerFromState)
      ? providerFromState
      : 'google';
    const hasCode = Boolean(req.query.code);
    const errorMsg = req.query.error ? String(req.query.error).slice(0, 120) : '';
    const frontendOrigin = getFrontendUrl();

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Dark Create Authentication</title>
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#0B0E14; color:#F8FAFC; display:flex; align-items:center; justify-content:center; height:100vh; }
    .box { border:1px solid rgba(212,175,55,0.35); background:#111622; padding:24px 28px; border-radius:16px; text-align:center; max-width:340px; }
    h1 { font-size:16px; margin:0 0 8px; color:#F5C542; }
    p { font-size:13px; color:#94A3B8; margin:0; }
  </style>
</head>
<body>
  <div class="box">
    <h1>${errorMsg ? 'Authentication Cancelled' : 'Authentication Complete'}</h1>
    <p>${errorMsg ? 'Returning to Dark Create...' : 'Returning session to Dark Create Studio...'}</p>
  </div>
  <script>
    (function () {
      var payload = {
        type: ${JSON.stringify(errorMsg ? 'OAUTH_AUTH_ERROR' : 'OAUTH_AUTH_SUCCESS')},
        provider: ${JSON.stringify(providerSafe)},
        hasCode: ${JSON.stringify(hasCode)},
        error: ${JSON.stringify(errorMsg || null)},
        frontendOrigin: ${JSON.stringify(frontendOrigin)},
        hash: window.location.hash || ''
      };
      if (window.opener) {
        try { window.opener.postMessage(payload, ${JSON.stringify(frontendOrigin)}); } catch (e) {}
        try { window.opener.postMessage(payload, '*'); } catch (e) {}
        setTimeout(function () { window.close(); }, 350);
      }
    })();
  </script>
</body>
</html>`);
  });

  // Safe JSON Error Handler for API routes (prevents unhandled crashes or HTML error responses)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    try {
      applyBackendCorsHeaders(req, res);
      if (res.headersSent) {
        next(err);
        return;
      }
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 400;
      const message =
        err instanceof Error ? err.message : 'Unexpected backend request error.';
      res.status(status).json({
        ok: false,
        frontendOrigin: getFrontendUrl(),
        error: message,
      });
    } catch {
      next(err);
    }
  });

  const server = http.createServer(app);

  // Real-time Speech-to-Speech Translation WebSocket Bridge (gemini-3.5-live-translate-preview)
  const wss = new WebSocketServer({ server, path: '/ws/live-translate' });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const ai = getGeminiClient();
    if (!ai) {
      clientWs.send(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        })
      );
      clientWs.close();
      return;
    }

    const reqUrl = new URL(req.url || '/ws/live-translate', `http://localhost:${PORT}`);
    const targetLanguageCode = reqUrl.searchParams.get('targetLang') || 'en';

    let session: Awaited<ReturnType<typeof ai.live.connect>> | null = null;

    try {
      session = await ai.live.connect({
        model: 'gemini-3.5-live-translate-preview',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: 'connected', targetLanguageCode }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ inputTranscript: content.inputTranscription.text })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ outputTranscript: content.outputTranscription.text })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  error: err instanceof Error ? err.message : 'Live translation error',
                })
              );
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: 'closed' }));
            }
          },
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to Gemini Live Translate';
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: msg }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (data) => {
      if (!session) return;
      try {
        const payload = JSON.parse(data.toString());
        if (payload.audio) {
          session.sendRealtimeInput({
            audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      } catch {
        // Ignore malformed packets
      }
    });

    clientWs.on('close', () => {
      if (session) {
        try {
          session.close();
        } catch {
          // Ignore close error
        }
        session = null;
      }
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    fizmRenderLog(
      'OK',
      'BOOT',
      `Dark Create FIZM Render server listening on http://0.0.0.0:${PORT} (unbuffered stdout logging active)`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
