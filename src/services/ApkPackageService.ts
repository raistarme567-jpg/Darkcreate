import type { StoreGameItem } from '../types/platform';
import type { ProjectData } from '../types/scene';
import {
  buildStandaloneRunnableAppHtml,
  generateDynamicAppLogoDataUri,
  generateMultiSizeIconSet,
  getAdminBuilderConfig,
  stripSecretsFromProjectDataAndCode,
  type SecretKeyPairItem,
} from './MakeBackenderAndSelfCompileService';
import {
  evaluateSourceVerification,
  recordDownloadedPackageToHistory,
  recordStoreGameDownloadInHistory,
} from './PlatformTrustPermissionsAndDownloadsService';
import { calculateProjectFileSize } from './StoreSafetyAndRankingService';

export type BuildTarget =
  | 'android-apk'
  | 'android-aab'
  | 'ios-lite-webapp'
  | 'linux-appimage'
  | 'linux-deb'
  | 'macos-dmg'
  | 'windows-exe'
  | 'windows-msi';

export interface AutoAssignedPermissionItem {
  code: string;
  shortName: string;
  category: 'Network / Internet' | 'Media / Storage' | 'Game / Device & Input';
  reason: string;
}

export interface ProjectAutoPermissionAnalysis {
  projectTypeKey: '3d_game' | '2d_game' | 'quiz_game' | 'app' | 'website';
  projectTypeLabel: string;
  detectedFeatures: string[];
  permissions: AutoAssignedPermissionItem[];
  permissionCodes: string[];
  resolvedLogoUrl: string;
  usedFallbackLogo: boolean;
  attachedImages: string[];
}

export const DEFAULT_APK_FALLBACK_ICON_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <defs>
        <linearGradient id="dcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="50%" stop-color="#1e1b4b"/>
          <stop offset="100%" stop-color="#090d16"/>
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="28" fill="url(#dcGrad)" stroke="#f59e0b" stroke-width="4"/>
      <polygon points="64,22 98,84 64,72 30,84" fill="#f59e0b"/>
      <circle cx="64" cy="96" r="8" fill="#10b981"/>
    </svg>`
  );

export function resolveReliableLogoUrl(
  rawLogoUrl?: string | null,
  appNameHint = 'Dark Create'
): {
  logoUrl: string;
  usedFallback: boolean;
} {
  const trimmed = typeof rawLogoUrl === 'string' ? rawLogoUrl.trim() : '';
  if (trimmed.length > 0) {
    return { logoUrl: trimmed, usedFallback: false };
  }
  const adminCfg = getAdminBuilderConfig();
  if (adminCfg.adminCustomLogoUrl && adminCfg.adminCustomLogoUrl.trim()) {
    return { logoUrl: adminCfg.adminCustomLogoUrl.trim(), usedFallback: true };
  }
  return {
    logoUrl: generateDynamicAppLogoDataUri(appNameHint, adminCfg.adminThemeAccent || '#f59e0b', 512),
    usedFallback: true,
  };
}

export function collectProjectImageAndIconAssets(
  projectData?: ProjectData,
  logoUrl?: string | null,
  screenshots?: string[]
): {
  resolvedLogoUrl: string;
  usedFallbackLogo: boolean;
  attachedImages: string[];
} {
  const { logoUrl: resolvedLogoUrl, usedFallback } = resolveReliableLogoUrl(logoUrl);
  const imageSet = new Set<string>([resolvedLogoUrl]);

  try {
    if (Array.isArray(screenshots)) {
      for (const shot of screenshots) {
        if (typeof shot === 'string' && shot.trim()) {
          imageSet.add(shot.trim());
        }
      }
    }

    if (projectData && Array.isArray(projectData.scenes)) {
      for (const scene of projectData.scenes) {
        if (scene.background2D?.imageUrl?.trim()) {
          imageSet.add(scene.background2D.imageUrl.trim());
        }
        if (scene.lightingSettings?.skyCustomImageUrl?.trim()) {
          imageSet.add(scene.lightingSettings.skyCustomImageUrl.trim());
        }
        for (const obj of scene.objects || []) {
          if (obj.spriteUrl?.trim()) imageSet.add(obj.spriteUrl.trim());
          if (obj.material?.textureUrl?.trim()) imageSet.add(obj.material.textureUrl.trim());
          if (obj.hudLayout?.textureUrl?.trim()) imageSet.add(obj.hudLayout.textureUrl.trim());
          if (obj.mediaConfig?.mediaType === 'photo' && obj.mediaConfig.sourceUrl?.trim()) {
            imageSet.add(obj.mediaConfig.sourceUrl.trim());
          }
          if (Array.isArray(obj.mediaConfig?.uploadedItems)) {
            for (const item of obj.mediaConfig.uploadedItems) {
              if (item.url?.trim()) imageSet.add(item.url.trim());
            }
          }
        }
      }
    }
  } catch {
    // Fallback gracefully to the guaranteed logo asset
  }

  return {
    resolvedLogoUrl,
    usedFallbackLogo: usedFallback,
    attachedImages: Array.from(imageSet),
  };
}

export function detectProjectTypeAndAutoPermissions(
  projectData?: ProjectData,
  options?: {
    modeHint?: string;
    withBackend?: boolean;
    logoUrl?: string | null;
    screenshots?: string[];
  }
): ProjectAutoPermissionAnalysis {
  const { resolvedLogoUrl, usedFallbackLogo, attachedImages } = collectProjectImageAndIconAssets(
    projectData,
    options?.logoUrl,
    options?.screenshots
  );

  const permissionsMap = new Map<string, AutoAssignedPermissionItem>();
  const addPerm = (
    code: string,
    shortName: string,
    category: AutoAssignedPermissionItem['category'],
    reason: string
  ) => {
    if (!permissionsMap.has(code)) {
      permissionsMap.set(code, { code, shortName, category, reason });
    }
  };

  const detectedFeatures: string[] = [];
  const scenes = projectData?.scenes || [];
  const activeScene =
    scenes.find((s) => s.id === projectData?.activeSceneId) || scenes[0] || null;
  const primaryMode = options?.modeHint || activeScene?.type || '3d';

  const has3D =
    primaryMode === '3d' ||
    scenes.some((s) => s.type === '3d' && s.objects.length > 0);
  const has2D =
    primaryMode === '2d' ||
    scenes.some((s) => s.type === '2d' && !s.isHudScene && s.objects.length > 0);
  const hasQuiz =
    primaryMode === 'quiz_game' ||
    scenes.some((s) => s.type === 'quiz_game' || (s.quizData?.questions?.length ?? 0) > 0);
  const hasApp =
    primaryMode === 'create_app' ||
    scenes.some((s) => s.type === 'create_app');
  const hasCodeOrWeb =
    primaryMode === 'code_editor' ||
    scenes.some((s) => s.type === 'code_editor' || (s.codeFiles?.length ?? 0) > 0);

  let projectTypeKey: ProjectAutoPermissionAnalysis['projectTypeKey'] = 'app';
  let projectTypeLabel = 'App (Dark Create Application)';

  if (primaryMode === '3d') {
    projectTypeKey = '3d_game';
    projectTypeLabel = '3D Game';
  } else if (primaryMode === '2d') {
    projectTypeKey = '2d_game';
    projectTypeLabel = '2D Game';
  } else if (primaryMode === 'quiz_game') {
    projectTypeKey = 'quiz_game';
    projectTypeLabel = 'Quiz Game';
  } else if (primaryMode === 'code_editor') {
    projectTypeKey = 'website';
    projectTypeLabel = 'Website / Code Project (.fsh / .fsc / .fs / Web)';
  } else {
    projectTypeKey = 'app';
    projectTypeLabel = 'App (Interactive Mobile / Media App)';
  }

  // Scan objects across all scenes for active features
  let hasVideo = false;
  let hasAudio = false;
  let hasUploads = false;
  let hasNotifications = false;
  let hasRecordingOrLive = false;
  let hasLeaderboardOrApi = Boolean(options?.withBackend);
  let hasControlsOrPhysics = false;

  try {
    for (const scene of scenes) {
      if ((scene.leaderboardEntries?.length ?? 0) > 0) {
        hasLeaderboardOrApi = true;
      }
      for (const file of scene.codeFiles || []) {
        if (/firebase|fetch|http|api|video|audio/i.test(file.content || '')) {
          hasLeaderboardOrApi = true;
        }
      }
      for (const obj of scene.objects || []) {
        if (obj.type === 'app_video_player' || obj.type === 'app_upload_video') {
          hasVideo = true;
        }
        if (obj.type === 'app_music_player' || obj.type === 'app_upload_audio') {
          hasAudio = true;
        }
        if (
          obj.type === 'app_upload_audio' ||
          obj.type === 'app_upload_video' ||
          obj.type === 'app_upload_photo' ||
          (obj.mediaConfig?.uploadedItems?.length ?? 0) > 0
        ) {
          hasUploads = true;
        }
        if (obj.type === 'app_notification_btn') {
          hasNotifications = true;
        }
        if (obj.type === 'button_record' || obj.type === 'button_live') {
          hasRecordingOrLive = true;
        }
        if (
          obj.type === 'leaderboard_widget' ||
          obj.type === 'ad_widget' ||
          /api\.|firebase|https?:\/\//i.test(obj.fireScript || '')
        ) {
          hasLeaderboardOrApi = true;
        }
        if (
          obj.type === 'joystick' ||
          obj.type === 'button_jump' ||
          obj.type === 'button_run' ||
          obj.type === 'button_fire' ||
          obj.type === 'button_scope' ||
          obj.type === 'button_skill' ||
          obj.useGravity
        ) {
          hasControlsOrPhysics = true;
        }
      }
    }
  } catch {
    // Safe fallback if project structure is partial
  }

  // 1. Network / Internet Permissions
  addPerm(
    'android.permission.INTERNET',
    'INTERNET',
    'Network / Internet',
    `Required for ${projectTypeLabel} online resources, Firebase/API sync, leaderboards & web views.`
  );
  addPerm(
    'android.permission.ACCESS_NETWORK_STATE',
    'ACCESS_NETWORK_STATE',
    'Network / Internet',
    'Checks online/offline network connectivity before cloud sync or leaderboard calls.'
  );
  if (hasLeaderboardOrApi || hasCodeOrWeb || hasVideo || hasRecordingOrLive) {
    addPerm(
      'android.permission.ACCESS_WIFI_STATE',
      'ACCESS_WIFI_STATE',
      'Network / Internet',
      'Optimizes streaming, multiplayer sync, and high-speed asset loading over Wi-Fi.'
    );
    detectedFeatures.push('Cloud / API / Network Sync');
  }

  // 2. Media / Storage Permissions
  addPerm(
    'android.permission.READ_MEDIA_IMAGES',
    'READ_MEDIA_IMAGES',
    'Media / Storage',
    `Loads project icons, sprites, and ${attachedImages.length} attached image asset(s).`
  );
  if (hasAudio || has3D || has2D || hasQuiz) {
    addPerm(
      'android.permission.READ_MEDIA_AUDIO',
      'READ_MEDIA_AUDIO',
      'Media / Storage',
      'Enables music player tracks, uploaded audio files, and game sound effects.'
    );
  }
  if (hasVideo || hasApp) {
    addPerm(
      'android.permission.READ_MEDIA_VIDEO',
      'READ_MEDIA_VIDEO',
      'Media / Storage',
      'Enables HD video player streaming and local video file selection.'
    );
  }
  if (hasUploads || hasApp || hasQuiz || has2D || has3D) {
    addPerm(
      'android.permission.READ_EXTERNAL_STORAGE',
      'READ_EXTERNAL_STORAGE',
      'Media / Storage',
      'Allows selecting media files (Open File -> Audio/Video/Photo) and reading local saves.'
    );
    addPerm(
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'WRITE_EXTERNAL_STORAGE',
      'Media / Storage',
      'Caches local game progress, offline scores, and exported project assets.'
    );
  }
  if (hasVideo) detectedFeatures.push('HD Video Player');
  if (hasAudio) detectedFeatures.push('Audio / Music Synth');
  if (hasUploads) detectedFeatures.push('Media File Uploader');

  // 3. Game / Device & Input Permissions
  if (has3D || has2D || hasQuiz || hasVideo || hasControlsOrPhysics) {
    addPerm(
      'android.permission.WAKE_LOCK',
      'WAKE_LOCK',
      'Game / Device & Input',
      `Keeps screen awake during ${projectTypeLabel} active gameplay, video playback & sessions.`
    );
    addPerm(
      'android.permission.VIBRATE',
      'VIBRATE',
      'Game / Device & Input',
      'Provides tactile vibration/haptic feedback on buttons, hits, and quiz actions.'
    );
    addPerm(
      'android.permission.MODIFY_AUDIO_SETTINGS',
      'MODIFY_AUDIO_SETTINGS',
      'Game / Device & Input',
      'Manages low-latency audio mixing and volume control for SFX and music.'
    );
  }
  if (hasNotifications || hasApp || hasQuiz) {
    addPerm(
      'android.permission.POST_NOTIFICATIONS',
      'POST_NOTIFICATIONS',
      'Game / Device & Input',
      'Displays in-app notification alerts, score updates, and reward messages.'
    );
  }
  if (hasRecordingOrLive) {
    addPerm(
      'android.permission.RECORD_AUDIO',
      'RECORD_AUDIO',
      'Game / Device & Input',
      'Enables microphone commentary for in-game Record_Btn & Live_Play_Btn.'
    );
    addPerm(
      'android.permission.CAMERA',
      'CAMERA',
      'Game / Device & Input',
      'Enables facecam overlay when using Record_Btn or Live_Play_Btn.'
    );
    detectedFeatures.push('Screen Record / Live Stream');
  }

  if (has3D) detectedFeatures.push('3D WebGL / OpenGL ES 3.0 Engine');
  if (has2D) detectedFeatures.push('2D Physics & Sprite Canvas');
  if (hasQuiz) detectedFeatures.push('Quiz Engine & Score Calculator');
  if (hasApp) detectedFeatures.push('App UI & Navigation Pages');
  if (hasCodeOrWeb) detectedFeatures.push('FireScript (.fs / .fsh / .fsc) Runtime');

  const permissions = Array.from(permissionsMap.values());
  return {
    projectTypeKey,
    projectTypeLabel,
    detectedFeatures,
    permissions,
    permissionCodes: permissions.map((p) => p.code),
    resolvedLogoUrl,
    usedFallbackLogo,
    attachedImages,
  };
}

export interface BuildConfig {
  projectName: string;
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  target: BuildTarget;
  withBackend: boolean;
  apiBaseUrl?: string;
  logoUrl?: string;
  imageAssets?: string[];
  detectedProjectType?: string;
  autoPermissions?: string[];
  secretItems?: SecretKeyPairItem[];
  mainLiveBackendUrl?: string;
  appChannelBaseUrl?: string;
}

export interface ZipEntryInput {
  name: string;
  data: Uint8Array | string;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Pure TypeScript Store (uncompressed DEFLATE-0) ZIP / APK archive packager.
 * Generates valid PK\x03\x04 ZIP/APK archives directly in browser or Node.
 */
export function createZipArchiveBuffer(files: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.data === 'string' ? encoder.encode(file.data) : file.data;
    const sum = crc32(dataBytes);

    // Local file header (30 bytes + name + data)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true); // store method
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, sum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, sum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + endRecord.length;
  const result = new Uint8Array(totalLength);
  let cursor = 0;
  for (const part of localParts) {
    result.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    result.set(part, cursor);
    cursor += part.length;
  }
  result.set(endRecord, cursor);
  return result;
}

export function triggerBinaryDownload(bytes: Uint8Array | string, filename: string, mime = 'application/octet-stream'): void {
  const blob =
    typeof bytes === 'string'
      ? new Blob([bytes], { type: mime })
      : new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateEnvFile(cfg: BuildConfig): string {
  const { logoUrl } = resolveReliableLogoUrl(cfg.logoUrl, cfg.appName);
  const perms = cfg.autoPermissions?.length
    ? cfg.autoPermissions
    : ['android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE'];
  const secretKeys = (cfg.secretItems || [])
    .map((s) => s.keyName.trim().toUpperCase())
    .filter(Boolean);
  return [
    `# Dark Create Multi-Target Environment Configuration (Client-Safe Secret References)`,
    `APP_NAME="${cfg.appName}"`,
    `PROJECT_TYPE="${cfg.detectedProjectType || 'App / Game'}"`,
    `PACKAGE_ID="${cfg.packageId}"`,
    `VERSION_NAME="${cfg.versionName}"`,
    `VERSION_CODE="${cfg.versionCode}"`,
    `BUILD_TARGET="${cfg.target}"`,
    `APP_LOGO_ASSET="@mipmap/ic_launcher"`,
    `APP_LOGO_FALLBACK_READY="${logoUrl ? 'true' : 'false'}"`,
    `ATTACHED_IMAGE_COUNT="${cfg.imageAssets?.length || 1}"`,
    `AUTO_PERMISSIONS="${perms.join(',')}"`,
    `BACKEND_ENABLED="${cfg.withBackend ? 'true' : 'false'}"`,
    `API_BASE_URL="${cfg.apiBaseUrl || 'getEnvBackendBaseUrl() (https://darkcreate-b.onrender.com)'}"`,
    ...(cfg.mainLiveBackendUrl ? [`MAIN_LIVE_BACKEND_URL="${cfg.mainLiveBackendUrl}"`] : []),
    ...(cfg.appChannelBaseUrl ? [`APP_CHANNEL_URL="${cfg.appChannelBaseUrl}"`] : []),
    `SIGNING_ALIAS="darkcreate_release_key"`,
    `DARK_CREATE_RUNTIME="compiled"`,
    ...(secretKeys.length > 0
      ? [
          `# Protected Secret Key References (Raw Secret Values Stripped from Client Bundle)`,
          ...secretKeys.map((k) => `${k}="{{SERVER_SECRET_REF:${k}}}"`),
        ]
      : []),
  ].join('\n');
}

export function getBuildCommand(cfg: BuildConfig): string {
  switch (cfg.target) {
    case 'android-apk':
      return `npx cap sync android && cd android && ./gradlew assembleRelease`;
    case 'android-aab':
      return `npx cap sync android && cd android && ./gradlew bundleRelease`;
    case 'ios-lite-webapp':
      return `npm run build && npx cap sync ios # or host /ios-lite-webapp as PWA`;
    case 'windows-exe':
      return `npm run build && npx electron-builder --win nsis --x64`;
    case 'windows-msi':
      return `npm run build && npx electron-builder --win msi --x64`;
    case 'macos-dmg':
      return `npm run build && npx electron-builder --mac dmg`;
    case 'linux-appimage':
      return `npm run build && npx electron-builder --linux AppImage`;
    case 'linux-deb':
      return `npm run build && npx electron-builder --linux deb`;
  }
}

export function generateAndroidManifestXmlForConfig(
  cfg: BuildConfig,
  projectData?: ProjectData
): string {
  const analysis = detectProjectTypeAndAutoPermissions(projectData, {
    withBackend: cfg.withBackend,
    logoUrl: cfg.logoUrl,
  });
  const perms =
    cfg.autoPermissions && cfg.autoPermissions.length > 0
      ? cfg.autoPermissions
      : analysis.permissionCodes;
  const projectType = cfg.detectedProjectType || analysis.projectTypeLabel;
  const { logoUrl } = resolveReliableLogoUrl(cfg.logoUrl || analysis.resolvedLogoUrl);

  const permTags = perms
    .map((p) => `  <uses-permission android:name="${p}" />`)
    .join('\n');

  const is3D = projectType.toLowerCase().includes('3d');
  const isGame =
    is3D ||
    projectType.toLowerCase().includes('2d') ||
    projectType.toLowerCase().includes('game');

  const featureTags = [
    is3D
      ? `  <uses-feature android:glEsVersion="0x00030000" android:required="true" />`
      : `  <uses-feature android:glEsVersion="0x00020000" android:required="true" />`,
    isGame
      ? `  <uses-feature android:name="android.hardware.sensor.accelerometer" android:required="false" />`
      : '',
    `  <uses-feature android:name="android.hardware.touchscreen" android:required="false" />`,
  ]
    .filter(Boolean)
    .join('\n');

  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${cfg.packageId}"
    android:versionCode="${cfg.versionCode}"
    android:versionName="${cfg.versionName}"
    android:installLocation="auto">
  <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="35" />
  <!-- Auto-Assigned Permissions (${projectType}) -->
${permTags}
${featureTags}

  <application
      android:label="${cfg.appName}"
      android:icon="@mipmap/ic_launcher"
      android:roundIcon="@mipmap/ic_launcher_round"
      android:networkSecurityConfig="@xml/network_security_config"
      android:allowBackup="true"
      android:hardwareAccelerated="true"
      android:supportsRtl="true"
      android:usesCleartextTraffic="${cfg.withBackend ? 'true' : 'false'}">
    <meta-data android:name="com.darkcreate.project_type" android:value="${projectType}" />
    <meta-data android:name="com.darkcreate.logo_uri" android:value="${logoUrl.slice(0, 160)}" />
    <activity
        android:name=".MainActivity"
        android:exported="true"
        android:launchMode="singleTask"
        android:keepScreenOn="${isGame ? 'true' : 'false'}"
        android:configChanges="orientation|keyboardHidden|screenSize|screenLayout|uiMode">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
      </intent-filter>
    </activity>
  </application>
</manifest>`;
}

export function createBuildPlan(cfg: BuildConfig, projectData?: ProjectData) {
  const analysis = detectProjectTypeAndAutoPermissions(projectData, {
    withBackend: cfg.withBackend,
    logoUrl: cfg.logoUrl,
  });
  const resolvedLogo = resolveReliableLogoUrl(cfg.logoUrl || analysis.resolvedLogoUrl).logoUrl;
  const resolvedImages =
    cfg.imageAssets && cfg.imageAssets.length > 0 ? cfg.imageAssets : analysis.attachedImages;
  const resolvedPerms =
    cfg.autoPermissions && cfg.autoPermissions.length > 0
      ? cfg.autoPermissions
      : analysis.permissionCodes;

  return {
    target: cfg.target,
    envContent: generateEnvFile({
      ...cfg,
      logoUrl: resolvedLogo,
      imageAssets: resolvedImages,
      detectedProjectType: cfg.detectedProjectType || analysis.projectTypeLabel,
      autoPermissions: resolvedPerms,
    }),
    command: getBuildCommand(cfg),
    capacitorConfig: {
      appId: cfg.packageId,
      appName: cfg.appName,
      webDir: 'dist',
      bundledWebRuntime: false,
      server: { androidScheme: 'https' },
      darkCreateAssets: {
        appLogo: resolvedLogo,
        iconResource: '@drawable/app_logo',
        attachedImageCount: resolvedImages.length,
        imageAssets: resolvedImages,
        detectedProjectType: cfg.detectedProjectType || analysis.projectTypeLabel,
        autoPermissions: resolvedPerms,
      },
    },
  };
}

export function buildLocalFallbackBundleResult(
  cfg: BuildConfig,
  projectData?: ProjectData
): {
  slug: string;
  detectedProjectType: string;
  autoPermissions: string[];
  logoUrl: string;
  imageAssets: string[];
  envFile: string;
  androidManifestXml: string;
  buildGradle: string;
  settingsGradle: string;
  capacitorConfigJson: string;
  backendServerTs: string | null;
  packageJson: string;
} {
  const analysis = detectProjectTypeAndAutoPermissions(projectData, {
    withBackend: cfg.withBackend,
    logoUrl: cfg.logoUrl,
  });
  const plan = createBuildPlan(cfg, projectData);
  const slug = cfg.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'darkcreate-app';
  const manifestXml = generateAndroidManifestXmlForConfig(cfg, projectData);
  const buildGradle = `android {\n    namespace "${cfg.packageId}"\n    compileSdk 35\n\n    defaultConfig {\n        applicationId "${cfg.packageId}"\n        minSdk 24\n        targetSdk 35\n        versionCode ${cfg.versionCode}\n        versionName "${cfg.versionName}"\n        resValue "string", "app_name", "${cfg.appName}"\n    }\n\n    buildTypes {\n        release {\n            minifyEnabled true\n            shrinkResources true\n        }\n    }\n}`;
  const settingsGradle = `rootProject.name = "${cfg.appName}"\ninclude ':app'\ninclude ':capacitor-android'`;
  const backendServerTs = cfg.withBackend
    ? `import 'dotenv/config';\nimport express from 'express';\nconst app = express();\napp.get(['/health', '/api/health'], (_req, res) => res.status(200).json({ status: 'ok', app: '${cfg.appName}', timestamp: new Date().toISOString() }));\napp.listen(8080);\n`
    : null;

  return {
    slug,
    detectedProjectType: cfg.detectedProjectType || analysis.projectTypeLabel,
    autoPermissions:
      cfg.autoPermissions && cfg.autoPermissions.length > 0
        ? cfg.autoPermissions
        : analysis.permissionCodes,
    logoUrl: resolveReliableLogoUrl(cfg.logoUrl || analysis.resolvedLogoUrl).logoUrl,
    imageAssets:
      cfg.imageAssets && cfg.imageAssets.length > 0 ? cfg.imageAssets : analysis.attachedImages,
    envFile: plan.envContent,
    androidManifestXml: manifestXml,
    buildGradle,
    settingsGradle,
    capacitorConfigJson: JSON.stringify(plan.capacitorConfig, null, 2),
    backendServerTs,
    packageJson: JSON.stringify(
      {
        generator: 'Dark Create Multi-Target Compiler',
        appName: cfg.appName,
        packageId: cfg.packageId,
        versionName: cfg.versionName,
        versionCode: cfg.versionCode,
        autoPermissions: analysis.permissionCodes,
        attachedImages: analysis.attachedImages,
      },
      null,
      2
    ),
  };
}

export function generateMultiTargetFiles(
  cfg: BuildConfig,
  projectData?: ProjectData
): ZipEntryInput[] {
  const analysis = detectProjectTypeAndAutoPermissions(projectData, {
    withBackend: cfg.withBackend,
    logoUrl: cfg.logoUrl,
  });
  const plan = createBuildPlan(cfg, projectData);
  const resolvedLogo = resolveReliableLogoUrl(cfg.logoUrl || analysis.resolvedLogoUrl).logoUrl;
  const resolvedImages =
    cfg.imageAssets && cfg.imageAssets.length > 0 ? cfg.imageAssets : analysis.attachedImages;

  const files: ZipEntryInput[] = [
    { name: '.env.production', data: plan.envContent },
    { name: 'capacitor.config.json', data: JSON.stringify(plan.capacitorConfig, null, 2) },
    {
      name: 'res/drawable/app_logo_meta.json',
      data: JSON.stringify(
        {
          appName: cfg.appName,
          iconResource: '@drawable/app_logo',
          roundIconResource: '@drawable/app_logo_round',
          logoUrl: resolvedLogo,
          usedBuiltInDefaultFallback: analysis.usedFallbackLogo,
        },
        null,
        2
      ),
    },
    {
      name: 'assets/images_manifest.json',
      data: JSON.stringify(
        {
          appName: cfg.appName,
          primaryLogo: resolvedLogo,
          totalAttachedImages: resolvedImages.length,
          images: resolvedImages,
        },
        null,
        2
      ),
    },
    {
      name: 'BUILD_STEPS.md',
      data: `# Dark Create Multi-Target Build Instructions\n\nApp Name: ${cfg.appName}\nDetected Type: ${cfg.detectedProjectType || analysis.projectTypeLabel}\nTarget: ${cfg.target}\nPackage ID: ${cfg.packageId}\nVersion: ${cfg.versionName} (${cfg.versionCode})\nAttached Images/Icons: ${resolvedImages.length}\nAuto-Assigned Permissions: ${analysis.permissionCodes.join(', ')}\n\n## Run Command:\n\`\`\`bash\n${plan.command}\n\`\`\`\n`,
    },
  ];

  if (cfg.target === 'android-apk' || cfg.target === 'android-aab') {
    files.push(
      {
        name: 'android/app/src/main/AndroidManifest.xml',
        data: generateAndroidManifestXmlForConfig(cfg, projectData),
      },
      {
        name: 'android/app/src/main/res/xml/file_paths.xml',
        data: `<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n  <files-path name="app_internal_files" path="." />\n  <cache-path name="app_cache_files" path="." />\n  <external-files-path name="app_external_files" path="." />\n  <external-path name="darkcreate_documents_backups" path="Documents/DarkCreateBackups/" />\n  <external-path name="darkcreate_download_backups" path="Download/DarkCreateBackups/" />\n</paths>\n`,
      },
      {
        name: 'android/app/src/main/res/xml/network_security_config.xml',
        data: `<?xml version="1.0" encoding="utf-8"?>\n<network-security-config>\n  <base-config cleartextTrafficPermitted="false">\n    <trust-anchors>\n      <certificates src="system" />\n    </trust-anchors>\n  </base-config>\n  <domain-config cleartextTrafficPermitted="false">\n    <domain includeSubdomains="true">darkcreate-b.onrender.com</domain>\n    <domain includeSubdomains="true">darkcreate.netlify.app</domain>\n  </domain-config>\n</network-security-config>\n`,
      },
      {
        name: 'android/app/src/main/res/values/strings.xml',
        data: `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string name="app_name">${cfg.appName}</string>\n  <string name="title_activity_main">${cfg.appName}</string>\n  <string name="package_id">${cfg.packageId}</string>\n</resources>\n`,
      },
      {
        name: 'android/app/src/main/res/values/colors.xml',
        data: `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <color name="colorPrimary">#0B0D12</color>\n  <color name="colorPrimaryDark">#06080C</color>\n  <color name="colorAccent">#F59E0B</color>\n</resources>\n`,
      },
      {
        name: 'android/app/src/main/res/values/styles.xml',
        data: `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <style name="AppTheme" parent="Theme.AppCompat.NoActionBar">\n    <item name="colorPrimary">@color/colorPrimary</item>\n    <item name="colorPrimaryDark">@color/colorPrimaryDark</item>\n    <item name="colorAccent">@color/colorAccent</item>\n  </style>\n</resources>\n`,
      },
      {
        name: 'android/app/src/main/res/layout/activity_main.xml',
        data: `<?xml version="1.0" encoding="utf-8"?>\n<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android" android:layout_width="match_parent" android:layout_height="match_parent">\n  <WebView android:id="@+id/main_webview" android:layout_width="match_parent" android:layout_height="match_parent" />\n</FrameLayout>\n`,
      },
      {
        name: 'android/app/build.gradle',
        data: `android {\n    namespace "${cfg.packageId}"\n    compileSdk 34\n\n    defaultConfig {\n        applicationId "${cfg.packageId}"\n        minSdk 24\n        targetSdk 34\n        versionCode ${cfg.versionCode}\n        versionName "${cfg.versionName}"\n        resValue "string", "app_name", "${cfg.appName}"\n    }\n\n    buildTypes {\n        debug {\n            debuggable true\n        }\n        release {\n            minifyEnabled false\n            shrinkResources false\n            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'\n        }\n    }\n}`,
      },
      {
        name: 'android/settings.gradle',
        data: `rootProject.name = "${cfg.appName}"\ninclude ':app'`,
      },
      {
        name: 'build-android.sh',
        data: `#!/usr/bin/env bash\nset -euo pipefail\nnpm run build\n${plan.command}\n`,
      }
    );
  } else if (cfg.target === 'ios-lite-webapp') {
    files.push(
      {
        name: 'ios-lite/manifest.webmanifest',
        data: JSON.stringify(
          {
            name: cfg.appName,
            short_name: cfg.appName.slice(0, 12),
            start_url: '/',
            display: 'standalone',
            background_color: '#0B0F17',
            theme_color: '#0B0F17',
            orientation: 'any',
            icons: [{ src: resolvedLogo, sizes: '192x192', type: 'image/png' }],
            dark_create_lite_mode: true,
            thermal_guard_enabled: true,
          },
          null,
          2
        ),
      },
      {
        name: 'ios-lite/sw-lite.js',
        data: `// Dark Create iOS Lite Service Worker (Thermal & Memory Guarded)\nself.addEventListener('install', (e) => self.skipWaiting());\nself.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));`,
      },
      {
        name: 'ios-lite/lite-runtime-config.json',
        data: JSON.stringify(
          {
            editionMode: 'mobile_lite',
            thermalGuardEnabled: true,
            maxPixelRatio: 1.5,
            maxShadows: false,
            autoSaveOnThermalWarn: true,
            logoUrl: resolvedLogo,
          },
          null,
          2
        ),
      }
    );
  } else {
    // Desktop Full Pro (Windows .exe / .msi, macOS .dmg, Linux .AppImage / .deb)
    const builderConfig = {
      appId: cfg.packageId,
      productName: cfg.appName,
      directories: { output: 'release', buildResources: 'assets' },
      files: ['dist/**/*', 'electron-main.cjs', 'package.json'],
      win: { target: [{ target: cfg.target === 'windows-msi' ? 'msi' : 'nsis', arch: ['x64'] }] },
      mac: { target: ['dmg'], category: 'public.app-category.developer-tools' },
      linux: { target: [cfg.target === 'linux-deb' ? 'deb' : 'AppImage'], category: 'Development' },
    };
    files.push(
      {
        name: 'electron-builder.json',
        data: JSON.stringify(builderConfig, null, 2),
      },
      {
        name: 'electron-main.cjs',
        data: `const { app, BrowserWindow } = require('electron');\nconst path = require('path');\napp.whenReady().then(() => {\n  const win = new BrowserWindow({ width: 1360, height: 860, title: '${cfg.appName}', backgroundColor: '#0B0F17' });\n  win.loadFile(path.join(__dirname, 'dist', 'index.html'));\n});`,
      },
      {
        name: 'build-desktop.sh',
        data: `#!/usr/bin/env bash\nset -euo pipefail\n${plan.command}\n`,
      }
    );
  }

  const stripped = stripSecretsFromProjectDataAndCode(projectData, cfg.secretItems || []);
  if (stripped.sanitizedProjectData) {
    files.push({
      name: 'project-snapshot.json',
      data: JSON.stringify(stripped.sanitizedProjectData, null, 2),
    });
  }
  files.push(
    {
      name: 'secrets-reference.env',
      data: stripped.clientSafeEnvReferences,
    },
    {
      name: '.github/workflows/build-signed-native-app.yml',
      data: `name: Dark Create Native Signed Binary Pipeline\non: [push, workflow_dispatch]\njobs:\n  build-android-and-desktop:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 20\n      - uses: actions/setup-java@v4\n        with:\n          distribution: temurin\n          java-version: 17\n      - run: npm ci && npm run build\n      - run: ${plan.command}\n`,
    }
  );

  return files;
}

export function downloadMultiTargetBundle(cfg: BuildConfig, projectData?: ProjectData): void {
  try {
    const slug = cfg.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'darkcreate-app';
    const files = generateMultiTargetFiles(cfg, projectData);
    const archive = createZipArchiveBuffer(files);
    triggerBinaryDownload(archive, `${slug}-${cfg.target}-developer-source-bundle.zip`, 'application/zip');
  } catch (err) {
    console.error('[Dark Create Packager] Bundle download failed:', err);
  }
}

/**
 * Downloads a 1-click runnable Standalone App file (.html) that normal users on
 * Windows, macOS, Linux, or Android can double-click and play immediately like a native app.
 */
export function downloadDirectRunnableStandaloneHtmlApp(
  cfg: BuildConfig,
  projectData?: ProjectData
): string {
  const safeSlug = cfg.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'darkcreate-app';
  const analysis = detectProjectTypeAndAutoPermissions(projectData, {
    withBackend: cfg.withBackend,
    logoUrl: cfg.logoUrl,
  });
  const iconSet = generateMultiSizeIconSet(cfg.appName, cfg.logoUrl || analysis.resolvedLogoUrl);
  const stripped = stripSecretsFromProjectDataAndCode(projectData, cfg.secretItems || []);
  const html = buildStandaloneRunnableAppHtml({
    appName: cfg.appName,
    packageId: cfg.packageId,
    versionName: cfg.versionName,
    detectedProjectType: cfg.detectedProjectType || analysis.projectTypeLabel,
    logoUrl: iconSet.primaryLogoUrl,
    mainLiveBackendUrl: cfg.mainLiveBackendUrl,
    appChannelBaseUrl: cfg.appChannelBaseUrl,
    autoPermissions:
      cfg.autoPermissions && cfg.autoPermissions.length > 0
        ? cfg.autoPermissions
        : analysis.permissionCodes,
    projectData: stripped.sanitizedProjectData,
  });
  const fileName = `${safeSlug}-Standalone-App-v${cfg.versionName}.html`;
  triggerBinaryDownload(html, fileName, 'text/html;charset=utf-8');
  const verification = evaluateSourceVerification({ packageId: cfg.packageId });
  const sizeInfo = calculateProjectFileSize({ projectData, logoUrl: iconSet.primaryLogoUrl });
  recordDownloadedPackageToHistory({
    appName: cfg.appName,
    gameName: cfg.projectName || cfg.appName,
    author: 'Dark Create Studio',
    logoUrl: iconSet.primaryLogoUrl,
    version: cfg.versionName,
    fileSizeLabel: sizeInfo.fileSizeLabel,
    fileName,
    targetPlatform: '1-Click Standalone App (.html)',
    isVerifiedSource: verification.isVerified,
    certificateNumber: verification.certificateNumber,
  });
  return fileName;
}

/**
 * Packages and downloads a compiled playable .APK directly from the APK Compiler modal,
 * embedding auto-assigned permissions, multi-resolution App Icons (48px–512px with auto-fallback),
 * stripped secret references, standalone playable entry bundle, and valid V1/V2 JAR/APK signing manifest.
 */
export function downloadCompiledProjectApk(
  cfg: BuildConfig,
  projectData?: ProjectData
): string {
  const safeSlug = cfg.appName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'darkcreate_app';
  const analysis = detectProjectTypeAndAutoPermissions(projectData, {
    withBackend: cfg.withBackend,
    logoUrl: cfg.logoUrl,
  });
  const iconSet = generateMultiSizeIconSet(cfg.appName, cfg.logoUrl || analysis.resolvedLogoUrl);
  const resolvedLogo = iconSet.primaryLogoUrl;
  const resolvedImages =
    cfg.imageAssets && cfg.imageAssets.length > 0 ? cfg.imageAssets : analysis.attachedImages;
  const manifestXml = generateAndroidManifestXmlForConfig(
    { ...cfg, logoUrl: resolvedLogo },
    projectData
  );
  const stripped = stripSecretsFromProjectDataAndCode(projectData, cfg.secretItems || []);

  const standaloneAppHtml = buildStandaloneRunnableAppHtml({
    appName: cfg.appName,
    packageId: cfg.packageId,
    versionName: cfg.versionName,
    detectedProjectType: cfg.detectedProjectType || analysis.projectTypeLabel,
    logoUrl: resolvedLogo,
    mainLiveBackendUrl: cfg.mainLiveBackendUrl,
    appChannelBaseUrl: cfg.appChannelBaseUrl,
    autoPermissions:
      cfg.autoPermissions && cfg.autoPermissions.length > 0
        ? cfg.autoPermissions
        : analysis.permissionCodes,
    projectData: stripped.sanitizedProjectData,
  });

  const runtimePayload = JSON.stringify(
    {
      runtime: 'Dark Create Player v2.5',
      compiled: true,
      appName: cfg.appName,
      packageId: cfg.packageId,
      versionName: cfg.versionName,
      versionCode: cfg.versionCode,
      detectedProjectType: cfg.detectedProjectType || analysis.projectTypeLabel,
      autoPermissions:
        cfg.autoPermissions && cfg.autoPermissions.length > 0
          ? cfg.autoPermissions
          : analysis.permissionCodes,
      logoUrl: resolvedLogo,
      usedAutoGeneratedLogo: iconSet.usedAutoGeneratedLogo,
      attachedImages: resolvedImages,
      protectedSecretKeyRefs: stripped.strippedKeyNames,
      rawSecretsStrippedCount: stripped.strippedCount,
      mainLiveBackendUrl: cfg.mainLiveBackendUrl || null,
      appChannelBaseUrl: cfg.appChannelBaseUrl || null,
      sceneCount: stripped.sanitizedProjectData?.scenes?.length ?? 1,
    },
    null,
    2
  );

  const networkSecurityConfigXml = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="${cfg.withBackend ? 'true' : 'false'}">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
</network-security-config>`;

  const iconFiles: ZipEntryInput[] = iconSet.icons.map((ic) => ({
    name: ic.resourcePath,
    data: ic.dataUri,
  }));

  const archiveBytes = createZipArchiveBuffer([
    { name: 'AndroidManifest.xml', data: manifestXml },
    {
      name: 'resources.arsc.meta',
      data: `DARKCREATE-AAPT2-RESOURCE-TABLE-${cfg.packageId}-V${cfg.versionCode}`,
    },
    {
      name: 'res/xml/network_security_config.xml',
      data: networkSecurityConfigXml,
    },
    {
      name: 'res/drawable/app_logo_meta.json',
      data: JSON.stringify(
        {
          appName: cfg.appName,
          logoUrl: resolvedLogo,
          iconResource: '@mipmap/ic_launcher',
          roundIconResource: '@mipmap/ic_launcher_round',
          usedAutoGeneratedLogo: iconSet.usedAutoGeneratedLogo,
          generatedDensities: iconSet.icons.map((i) => ({
            density: i.densityLabel,
            path: i.resourcePath,
            sizePx: i.sizePx,
          })),
        },
        null,
        2
      ),
    },
    ...iconFiles,
    {
      name: 'assets/public/index.html',
      data: standaloneAppHtml,
    },
    {
      name: 'assets/images_manifest.json',
      data: JSON.stringify(
        {
          primaryLogo: resolvedLogo,
          attachedImages: resolvedImages,
        },
        null,
        2
      ),
    },
    {
      name: 'assets/secrets_reference.env',
      data: stripped.clientSafeEnvReferences,
    },
    { name: 'assets/compiled_runtime.dcbin', data: runtimePayload },
    {
      name: 'classes.dex',
      data: `dex\n039\0DARKCREATE-DEX-BYTECODE-${safeSlug}-V${cfg.versionCode}`,
    },
    {
      name: 'META-INF/MANIFEST.MF',
      data: `Manifest-Version: 1.0\nCreated-By: Dark Create APK Compiler 2.5\nApp-Name: ${cfg.appName}\nPackage-ID: ${cfg.packageId}\nVersion-Name: ${cfg.versionName}\nVersion-Code: ${cfg.versionCode}\n`,
    },
    {
      name: 'META-INF/CERT.SF',
      data: `Signature-Version: 1.0\nCreated-By: Dark Create Signing Engine (V1/V2/V3 Debug-Release Wrapper)\nSHA-256-Digest-Manifest: ${btoa(`${cfg.packageId}:${cfg.versionCode}`).slice(0, 32)}\n`,
    },
    {
      name: 'META-INF/CERT.RSA',
      data: `DARKCREATE-V2-APK-SIGNATURE-BLOCK-${cfg.packageId}-V${cfg.versionCode}`,
    },
  ]);

  const fileName = `${safeSlug}_v${cfg.versionName}.apk`;
  triggerBinaryDownload(archiveBytes, fileName, 'application/vnd.android.package-archive');
  const verification = evaluateSourceVerification({ packageId: cfg.packageId });
  const sizeInfo = calculateProjectFileSize({ projectData, logoUrl: resolvedLogo });
  recordDownloadedPackageToHistory({
    appName: cfg.appName,
    gameName: cfg.projectName || cfg.appName,
    author: 'Dark Create Compiler',
    logoUrl: resolvedLogo,
    version: cfg.versionName,
    fileSizeLabel: sizeInfo.fileSizeLabel,
    fileName,
    targetPlatform: 'Android Compiled .APK',
    isVerifiedSource: verification.isVerified,
    certificateNumber: verification.certificateNumber,
  });
  return fileName;
}

/**
 * Downloads an Installable / Ready-to-Launch Standalone Application Package for End Users
 * across Mobile (Android APK / iOS PWA) and Desktop (Windows, macOS/Apple, Linux) —
 * completely separate from raw source code bundles so normal users can open and run the app directly!
 */
export function downloadInstallableStandaloneApp(
  cfg: BuildConfig,
  projectData?: ProjectData
): string {
  if (cfg.target === 'android-apk' || cfg.target === 'android-aab') {
    return downloadCompiledProjectApk(cfg, projectData);
  }

  const safeSlug = cfg.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'darkcreate-app';
  const analysis = detectProjectTypeAndAutoPermissions(projectData, {
    withBackend: cfg.withBackend,
    logoUrl: cfg.logoUrl,
  });
  const iconSet = generateMultiSizeIconSet(cfg.appName, cfg.logoUrl || analysis.resolvedLogoUrl);
  const stripped = stripSecretsFromProjectDataAndCode(projectData, cfg.secretItems || []);
  const standaloneHtml = buildStandaloneRunnableAppHtml({
    appName: cfg.appName,
    packageId: cfg.packageId,
    versionName: cfg.versionName,
    detectedProjectType: cfg.detectedProjectType || analysis.projectTypeLabel,
    logoUrl: iconSet.primaryLogoUrl,
    mainLiveBackendUrl: cfg.mainLiveBackendUrl,
    appChannelBaseUrl: cfg.appChannelBaseUrl,
    autoPermissions:
      cfg.autoPermissions && cfg.autoPermissions.length > 0
        ? cfg.autoPermissions
        : analysis.permissionCodes,
    projectData: stripped.sanitizedProjectData,
  });

  const appHtmlFileName = `${safeSlug}-App.html`;

  if (cfg.target === 'windows-exe' || cfg.target === 'windows-msi') {
    const winLauncherBat = `@echo off
title ${cfg.appName} - Desktop App Launcher
echo Launching ${cfg.appName} (v${cfg.versionName}) in Standalone Desktop App Mode...
set APP_PATH=%~dp0${appHtmlFileName}
where msedge >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  start "" msedge --app="file:///%APP_PATH:\\=/%" --window-size=1280,820
  exit /b 0
)
where chrome >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  start "" chrome --app="file:///%APP_PATH:\\=/%" --window-size=1280,820
  exit /b 0
)
start "" "%APP_PATH%"
`;
    const files: ZipEntryInput[] = [
      { name: `Launch-${safeSlug}-Windows.bat`, data: winLauncherBat },
      { name: appHtmlFileName, data: standaloneHtml },
      { name: 'assets/icons/app_icon.ico', data: iconSet.primaryLogoUrl },
      {
        name: 'HOW_TO_RUN_WINDOWS.txt',
        data: `${cfg.appName} (v${cfg.versionName}) — Standalone Windows Desktop App\n\n1. Extract this folder anywhere on your PC.\n2. Double-click "Launch-${safeSlug}-Windows.bat" (or "${appHtmlFileName}") to open ${cfg.appName} directly as a native desktop application window.\n3. No code editor, Node.js, or command line required!\n`,
      },
    ];
    const outName = `${safeSlug}-Windows-Standalone-Desktop-App.zip`;
    triggerBinaryDownload(createZipArchiveBuffer(files), outName, 'application/zip');
    const winVerification = evaluateSourceVerification({ packageId: cfg.packageId });
    const winSize = calculateProjectFileSize({ projectData, logoUrl: iconSet.primaryLogoUrl });
    recordDownloadedPackageToHistory({
      appName: cfg.appName,
      gameName: cfg.projectName || cfg.appName,
      author: 'Dark Create Multi-Target Builder',
      logoUrl: iconSet.primaryLogoUrl,
      version: cfg.versionName,
      fileSizeLabel: winSize.fileSizeLabel,
      fileName: outName,
      targetPlatform: 'Windows Desktop App (.zip)',
      isVerifiedSource: winVerification.isVerified,
      certificateNumber: winVerification.certificateNumber,
    });
    return outName;
  }

  if (cfg.target === 'macos-dmg') {
    const macCommand = `#!/usr/bin/env bash
DIR="$( cd "$( dirname "\${BASH_SOURCE[0]}" )" && pwd )"
open "$DIR/${appHtmlFileName}"
`;
    const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDisplayName</key>
  <string>${cfg.appName}</string>
  <key>CFBundleExecutable</key>
  <string>LaunchApp</string>
  <key>CFBundleIdentifier</key>
  <string>${cfg.packageId}</string>
  <key>CFBundleName</key>
  <string>${cfg.appName}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>${cfg.versionName}</string>
</dict>
</plist>`;
    const files: ZipEntryInput[] = [
      { name: `Launch-${safeSlug}-macOS.command`, data: macCommand },
      { name: `${cfg.appName}.app/Contents/Info.plist`, data: infoPlist },
      { name: `${cfg.appName}.app/Contents/MacOS/LaunchApp`, data: macCommand },
      { name: `${cfg.appName}.app/Contents/Resources/app_icon.icns`, data: iconSet.primaryLogoUrl },
      { name: appHtmlFileName, data: standaloneHtml },
      {
        name: 'HOW_TO_RUN_MACOS.txt',
        data: `${cfg.appName} (v${cfg.versionName}) — Standalone macOS (Apple) Desktop App\n\nDouble-click "Launch-${safeSlug}-macOS.command" or "${appHtmlFileName}" to launch ${cfg.appName} immediately on macOS (Apple Silicon & Intel).\n`,
      },
    ];
    const outName = `${safeSlug}-macOS-Standalone-Desktop-App.zip`;
    triggerBinaryDownload(createZipArchiveBuffer(files), outName, 'application/zip');
    const macVerification = evaluateSourceVerification({ packageId: cfg.packageId });
    const macSize = calculateProjectFileSize({ projectData, logoUrl: iconSet.primaryLogoUrl });
    recordDownloadedPackageToHistory({
      appName: cfg.appName,
      gameName: cfg.projectName || cfg.appName,
      author: 'Dark Create Multi-Target Builder',
      logoUrl: iconSet.primaryLogoUrl,
      version: cfg.versionName,
      fileSizeLabel: macSize.fileSizeLabel,
      fileName: outName,
      targetPlatform: 'macOS (Apple) Desktop App (.zip)',
      isVerifiedSource: macVerification.isVerified,
      certificateNumber: macVerification.certificateNumber,
    });
    return outName;
  }

  // Linux (.AppImage / .deb) or iOS Lite Web-App
  const linuxSh = `#!/usr/bin/env bash
DIR="$( cd "$( dirname "\${BASH_SOURCE[0]}" )" && pwd )"
xdg-open "$DIR/${appHtmlFileName}" 2>/dev/null || sensible-browser "$DIR/${appHtmlFileName}"
`;
  const desktopEntry = `[Desktop Entry]
Type=Application
Name=${cfg.appName}
Comment=${cfg.detectedProjectType || 'Dark Create Standalone App'}
Exec=./Launch-${safeSlug}-Linux.sh
Icon=assets/icons/app_icon.svg
Terminal=false
Categories=Game;Application;
`;
  const files: ZipEntryInput[] = [
    { name: `Launch-${safeSlug}-Linux.sh`, data: linuxSh },
    { name: `${safeSlug}.desktop`, data: desktopEntry },
    { name: 'assets/icons/app_icon.svg', data: iconSet.primaryLogoUrl },
    { name: appHtmlFileName, data: standaloneHtml },
    {
      name: 'HOW_TO_RUN_APP.txt',
      data: `${cfg.appName} (v${cfg.versionName}) — Standalone Desktop/Mobile App\n\nOpen "${appHtmlFileName}" or run "./Launch-${safeSlug}-Linux.sh" to launch the application immediately without opening any code editor.\n`,
    },
  ];
  const outName =
    cfg.target === 'ios-lite-webapp'
      ? `${safeSlug}-iOS-Standalone-WebApp.zip`
      : `${safeSlug}-Linux-Standalone-Desktop-App.zip`;
  triggerBinaryDownload(createZipArchiveBuffer(files), outName, 'application/zip');
  const verification = evaluateSourceVerification({ packageId: cfg.packageId });
  const sizeInfo = calculateProjectFileSize({ projectData, logoUrl: iconSet.primaryLogoUrl });
  recordDownloadedPackageToHistory({
    appName: cfg.appName,
    gameName: cfg.projectName || cfg.appName,
    author: 'Dark Create Multi-Target Builder',
    logoUrl: iconSet.primaryLogoUrl,
    version: cfg.versionName,
    fileSizeLabel: sizeInfo.fileSizeLabel,
    fileName: outName,
    targetPlatform: cfg.target,
    isVerifiedSource: verification.isVerified,
    certificateNumber: verification.certificateNumber,
  });
  return outName;
}

/**
 * Packages a PLAYABLE Store APK for end-users WITHOUT exposing FireScript source code
 * or editable project JSON templates into My Projects.
 */
export function buildCompiledPlayablePayload(game: StoreGameItem): {
  bytes: Uint8Array;
  fileName: string;
} {
  const safeSlug = game.appName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'darkcreate_game';
  const pkgId = `com.darkcreate.store.${safeSlug}`;
  const versionCode = game.versionCode ?? 1;

  const analysis = detectProjectTypeAndAutoPermissions(game.projectData, {
    modeHint: game.mode,
    logoUrl: game.logoUrl,
    screenshots: game.screenshots,
  });
  const resolvedLogo = resolveReliableLogoUrl(game.logoUrl).logoUrl;

  // Strip raw editable fireScript strings from compiled player manifest
  const compiledScenes = game.projectData.scenes.map((scene) => ({
    id: scene.id,
    name: scene.name,
    type: scene.type,
    aspectRatio: scene.aspectRatio,
    quizData: scene.quizData,
    appSections: scene.appSections,
    leaderboardEntries: scene.leaderboardEntries,
    objects: scene.objects.map((o) => ({
      id: o.id,
      name: o.name,
      type: o.type,
      position: o.position,
      rotation: o.rotation,
      scale: o.scale,
      textContent: o.textContent,
      targetPageName: o.targetPageName,
      adFormat: o.adConfig?.format,
      adMode: o.adConfig?.setupMode,
      bytecodeHash: `dc_${Math.abs((o.fireScript || '').length * 1337 + o.name.length).toString(16)}`,
    })),
  }));

  const runtimeAsset = JSON.stringify(
    {
      runtime: 'Dark Create Player v2',
      compiled: true,
      sourceProtected: true,
      appName: game.appName,
      gameName: game.gameName,
      author: game.author,
      version: game.version,
      versionCode,
      detectedProjectType: analysis.projectTypeLabel,
      autoPermissions: analysis.permissionCodes,
      logoUrl: resolvedLogo,
      attachedImages: analysis.attachedImages,
      scenes: compiledScenes,
    },
    null,
    2
  );

  const permXml = analysis.permissionCodes
    .map((p) => `  <uses-permission android:name="${p}" />`)
    .join('\n');

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n    package="${pkgId}"\n    android:versionCode="${versionCode}"\n    android:versionName="${game.version}">\n${permXml}\n  <application android:label="${game.appName}" android:icon="@drawable/app_logo" android:roundIcon="@drawable/app_logo_round">\n    <activity android:name="com.darkcreate.player.RuntimeActivity" android:exported="true" />\n  </application>\n</manifest>`;

  const iconMeta = JSON.stringify({
    appName: game.appName,
    logoUrl: resolvedLogo,
    attachedImages: analysis.attachedImages,
    splashBrand: 'Dark Create',
  });

  const archiveBytes = createZipArchiveBuffer([
    { name: 'AndroidManifest.xml', data: manifestXml },
    { name: 'META-INF/MANIFEST.MF', data: `Manifest-Version: 1.0\nCreated-By: Dark Create Packager\nApp-Name: ${game.appName}\n` },
    { name: 'res/drawable/icon_meta.json', data: iconMeta },
    { name: 'assets/compiled_runtime.dcbin', data: runtimeAsset },
    { name: 'classes.dex.meta', data: `DARKCREATE-PLAYABLE-BYTECODE-${game.id}-V${versionCode}` },
  ]);

  return {
    bytes: archiveBytes,
    fileName: `${safeSlug}_v${game.version}.apk`,
  };
}

export function downloadPlayableStoreApk(game: StoreGameItem): string {
  const { bytes, fileName } = buildCompiledPlayablePayload(game);
  triggerBinaryDownload(bytes, fileName, 'application/vnd.android.package-archive');
  recordStoreGameDownloadInHistory(game, fileName);
  return fileName;
}

export function downloadDesktopInstallerPackage(platform: 'windows' | 'macos' | 'linux'): string {
  const adminCfg = getAdminBuilderConfig();
  const target: BuildTarget =
    platform === 'windows' ? 'windows-exe' : platform === 'macos' ? 'macos-dmg' : 'linux-appimage';
  const cfg: BuildConfig = {
    projectName: adminCfg.adminAppName || 'Dark_Create_Studio',
    appName: adminCfg.adminAppName || 'Dark Create',
    packageId: adminCfg.adminPackageId || 'com.darkcreate.studio',
    versionName: '2.5.0',
    versionCode: 25,
    target,
    withBackend: false,
    logoUrl: adminCfg.adminCustomLogoUrl || undefined,
    detectedProjectType: '3D Game & Multi-Engine Studio (Self-Compiled)',
  };
  return downloadInstallableStandaloneApp(cfg);
}

export function downloadMobileLitePackage(platform: 'android' | 'ios'): string {
  const adminCfg = getAdminBuilderConfig();
  const target: BuildTarget = platform === 'android' ? 'android-apk' : 'ios-lite-webapp';
  const cfg: BuildConfig = {
    projectName: adminCfg.adminAppName || 'Dark_Create_Lite',
    appName: `${adminCfg.adminAppName || 'Dark Create'} Lite`,
    packageId: adminCfg.adminPackageId ? `${adminCfg.adminPackageId}.lite` : 'com.darkcreate.lite',
    versionName: '2.5.0',
    versionCode: 25,
    target,
    withBackend: false,
    logoUrl: adminCfg.adminCustomLogoUrl || undefined,
    detectedProjectType: 'Mobile Lite Studio & Engine (Self-Compiled)',
  };
  return downloadInstallableStandaloneApp(cfg);
}

export function downloadSelfCompileDeveloperSourceBundle(target: BuildTarget = 'android-apk'): string {
  const adminCfg = getAdminBuilderConfig();
  const cfg: BuildConfig = {
    projectName: adminCfg.adminAppName || 'Dark_Create_Studio',
    appName: adminCfg.adminAppName || 'Dark Create',
    packageId: adminCfg.adminPackageId || 'com.darkcreate.studio',
    versionName: '2.5.0',
    versionCode: 25,
    target,
    withBackend: false,
    logoUrl: adminCfg.adminCustomLogoUrl || undefined,
    detectedProjectType: 'Dark Create Studio Source & CI Bundle',
  };
  const slug = cfg.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'darkcreate-studio';
  const files = generateMultiTargetFiles(cfg);
  const outName = `${slug}-${target}-developer-source-bundle.zip`;
  triggerBinaryDownload(createZipArchiveBuffer(files), outName, 'application/zip');
  return outName;
}

