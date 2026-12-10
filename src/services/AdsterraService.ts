/**
 * Dark Create — Direct Frontend Adsterra Configuration & Rendering Service
 *
 * STRICT POLICY & SEPARATION GUARANTEES:
 * 1. Direct Frontend Only: All 8 Adsterra formats live directly in the frontend configuration
 *    and rendering layer (never routed through backend proxies).
 * 2. Strict Smart Link Isolation: Smart Link (`https://arwf.org/4/8597b031e48cdc69701c9cfa7152bac2`)
 *    is used EXCLUSIVELY in Smart Link category buttons and Smart Link slots.
 *    It is NEVER injected into Social Bar, Native Banner, or any Banner (160x300, 160x600, 320x50, 300x250, 468x60).
 * 3. Direct Code / Slot Preview (Zero Fake Button Clones):
 *    Social Bar, Native Banner, and Banner formats render their actual configured script/container
 *    directly in the frontend with a clean, passive slot preview container (no fake CTA buttons).
 * 4. 100% Real User Traffic Only: Zero automated clicking, zero bot simulation, zero forced redirects.
 */

export type AdsterraFormatId =
  | 'social_bar'
  | 'smart_link'
  | 'native_banner'
  | 'banner_160x300'
  | 'banner_160x600'
  | 'banner_320x50'
  | 'banner_300x250'
  | 'banner_468x60';

export interface AdsterraFormatConfig {
  id: AdsterraFormatId;
  orderNumber: number;
  configSlotName: string;
  name: string;
  hindiLabel: string;
  key: string;
  scriptSrc: string;
  /** Exclusively populated for `smart_link` format — undefined on all other formats */
  smartLinkUrl?: string;
  containerId?: string;
  width?: number;
  height?: number;
  enabled: boolean;
  placementNote: string;
  slotCount: number; // 10 to 15 slots per format in "Watch Ads"
  rawCodeSnippet: string;
}

export interface SmartLinkCategoryItem {
  id: string;
  categoryName: string;
  hindiSubtitle: string;
  badgeText: 'Ads';
  description: string;
  smartLinkUrl: string;
}

export interface AdsterraSlotItem {
  slotId: string;
  slotIndex: number; // 1..12
  formatId: AdsterraFormatId;
  configSlotName: string;
  formatName: string;
  title: string;
  subtitle: string;
  width?: number;
  height?: number;
  key: string;
  scriptSrc: string;
  /** Exclusively defined when `formatId === 'smart_link'` */
  smartLinkUrl?: string;
  containerId?: string;
  rawCodeSnippet: string;
}

export interface AdsterraRegistryState {
  enabled: boolean;
  homeSocialBarEnabled: boolean;
  homeTopNativeBannerEnabled: boolean;
  homeBottomProfileNativeBannerEnabled: boolean;
  watchAdsAutoRefreshIntervalMs: number; // 15000ms (15 seconds)
  smartLinkUrl: string;
  formats: Record<AdsterraFormatId, AdsterraFormatConfig>;
  realUserClicksCount: number;
  realDisplayRefreshesCount: number;
  lastUpdatedAt: string;
}

const ADSTERRA_STORAGE_KEY = 'dark_create_adsterra_registry_v2';

export const DEFAULT_SMART_LINK_URL =
  'https://arwf.org/4/8597b031e48cdc69701c9cfa7152bac2';

/**
 * Direct Frontend Config Slots for all 8 Adsterra Formats.
 * Notice that `smartLinkUrl` ONLY exists on `smart_link` and nowhere else.
 */
export const DEFAULT_ADSTERRA_FORMATS: Record<AdsterraFormatId, AdsterraFormatConfig> = {
  social_bar: {
    id: 'social_bar',
    orderNumber: 1,
    configSlotName: 'FRONTEND_SLOT_1_SOCIAL_BAR',
    name: 'Social Bar',
    hindiLabel: 'सोशल बार',
    key: '1dc82f3a3af5b5c469bb477a33a88818',
    scriptSrc: 'https://bicea.org/14/1dc82f3a3af5b5c469bb477a33a88818',
    enabled: true,
    placementNote: 'Direct Frontend Script on Home Screen & inside Watch Ads section (12 slots)',
    slotCount: 12,
    rawCodeSnippet:
      '<script data-cfasync="false" src="https://bicea.org/14/1dc82f3a3af5b5c469bb477a33a88818"></script>',
  },
  smart_link: {
    id: 'smart_link',
    orderNumber: 2,
    configSlotName: 'FRONTEND_SLOT_2_SMART_LINK',
    name: 'Smart Link',
    hindiLabel: 'स्मार्ट लिंक — कैटेगरी बटन + Ads टैग के साथ',
    key: '8597b031e48cdc69701c9cfa7152bac2',
    scriptSrc: '',
    smartLinkUrl: DEFAULT_SMART_LINK_URL,
    enabled: true,
    placementNote: 'Exclusively used in Smart Link category buttons & Smart Link slots (nowhere else)',
    slotCount: 12,
    rawCodeSnippet: DEFAULT_SMART_LINK_URL,
  },
  native_banner: {
    id: 'native_banner',
    orderNumber: 3,
    configSlotName: 'FRONTEND_SLOT_3_NATIVE_BANNER',
    name: 'Native Banner',
    hindiLabel: 'नेटिव बैनर — होम पर केवल टेम्पलेट के ऊपर और नीचे/प्रोफ़ाइल के पास',
    key: '28638b5310e1e20c605c1aa3ca529e1e',
    scriptSrc: 'https://bicea.org/21/28638b5310e1e20c605c1aa3ca529e1e',
    containerId: 'container-28638b5310e1e20c605c1aa3ca529e1e',
    enabled: true,
    placementNote: 'Direct Frontend Native Container: Home (1. Above Templates, 2. Near Profile) + Watch Ads',
    slotCount: 12,
    rawCodeSnippet:
      '<script async fetchpriority="high" data-cfasync="false" src="https://bicea.org/21/28638b5310e1e20c605c1aa3ca529e1e"></script>\n<div id="container-28638b5310e1e20c605c1aa3ca529e1e"></div>',
  },
  banner_160x300: {
    id: 'banner_160x300',
    orderNumber: 4,
    configSlotName: 'FRONTEND_SLOT_4_BANNER_160x300',
    name: 'Banner 160x300',
    hindiLabel: 'बैनर 160x300',
    key: '0193a56fb19fe51aaf3722bb1800e2a8',
    scriptSrc: 'https://bicea.org/22/0193a56fb19fe51aaf3722bb1800e2a8',
    width: 160,
    height: 300,
    enabled: true,
    placementNote: 'Direct Frontend 160x300 Banner Slot in Watch Ads (12 slots)',
    slotCount: 12,
    rawCodeSnippet: `<script>\n  atOptions = {\n    'key' : '0193a56fb19fe51aaf3722bb1800e2a8',\n    'format' : 'iframe',\n    'height' : 300,\n    'width' : 160,\n    'params' : {}\n  };\n</script>\n<script data-cfasync="false" src="https://bicea.org/22/0193a56fb19fe51aaf3722bb1800e2a8"></script>`,
  },
  banner_160x600: {
    id: 'banner_160x600',
    orderNumber: 5,
    configSlotName: 'FRONTEND_SLOT_5_BANNER_160x600',
    name: 'Banner 160x600',
    hindiLabel: 'बैनर 160x600',
    key: '1d66fbd18c9872e42d18294cf01ea504',
    scriptSrc: 'https://bicea.org/22/1d66fbd18c9872e42d18294cf01ea504',
    width: 160,
    height: 600,
    enabled: true,
    placementNote: 'Direct Frontend 160x600 Skyscraper Banner Slot in Watch Ads (12 slots)',
    slotCount: 12,
    rawCodeSnippet: `<script>\n  atOptions = {\n    'key' : '1d66fbd18c9872e42d18294cf01ea504',\n    'format' : 'iframe',\n    'height' : 600,\n    'width' : 160,\n    'params' : {}\n  };\n</script>\n<script data-cfasync="false" src="https://bicea.org/22/1d66fbd18c9872e42d18294cf01ea504"></script>`,
  },
  banner_320x50: {
    id: 'banner_320x50',
    orderNumber: 6,
    configSlotName: 'FRONTEND_SLOT_6_BANNER_320x50',
    name: 'Banner 320x50',
    hindiLabel: 'बैनर 320x50',
    key: 'bf5bcfdd2fe4a9bc94955e59d1bd7903',
    scriptSrc: 'https://bicea.org/22/bf5bcfdd2fe4a9bc94955e59d1bd7903',
    width: 320,
    height: 50,
    enabled: true,
    placementNote: 'Direct Frontend 320x50 Mobile Leaderboard Slot in Watch Ads (12 slots)',
    slotCount: 12,
    rawCodeSnippet: `<script>\n  atOptions = {\n    'key' : 'bf5bcfdd2fe4a9bc94955e59d1bd7903',\n    'format' : 'iframe',\n    'height' : 50,\n    'width' : 320,\n    'params' : {}\n  };\n</script>\n<script data-cfasync="false" src="https://bicea.org/22/bf5bcfdd2fe4a9bc94955e59d1bd7903"></script>`,
  },
  banner_300x250: {
    id: 'banner_300x250',
    orderNumber: 7,
    configSlotName: 'FRONTEND_SLOT_7_BANNER_300x250',
    name: 'Banner 300x250',
    hindiLabel: 'बैनर 300x250',
    key: 'a4a9fe9f636fcfb7d8abdc18280cf415',
    scriptSrc: 'https://bicea.org/22/a4a9fe9f636fcfb7d8abdc18280cf415',
    width: 300,
    height: 250,
    enabled: true,
    placementNote: 'Direct Frontend 300x250 Medium Rectangle Slot in Watch Ads (12 slots)',
    slotCount: 12,
    rawCodeSnippet: `<script>\n  atOptions = {\n    'key' : 'a4a9fe9f636fcfb7d8abdc18280cf415',\n    'format' : 'iframe',\n    'height' : 250,\n    'width' : 300,\n    'params' : {}\n  };\n</script>\n<script data-cfasync="false" src="https://bicea.org/22/a4a9fe9f636fcfb7d8abdc18280cf415"></script>`,
  },
  banner_468x60: {
    id: 'banner_468x60',
    orderNumber: 8,
    configSlotName: 'FRONTEND_SLOT_8_BANNER_468x60',
    name: 'Banner 468x60',
    hindiLabel: 'बैनर 468x60',
    key: 'f9f76471f2b129db9e2537bce3dd9be6',
    scriptSrc: 'https://bicea.org/22/f9f76471f2b129db9e2537bce3dd9be6',
    width: 468,
    height: 60,
    enabled: true,
    placementNote: 'Direct Frontend 468x60 Classic Banner Slot in Watch Ads (12 slots)',
    slotCount: 12,
    rawCodeSnippet: `<script>\n  atOptions = {\n    'key' : 'f9f76471f2b129db9e2537bce3dd9be6',\n    'format' : 'iframe',\n    'height' : 60,\n    'width' : 468,\n    'params' : {}\n  };\n</script>\n<script data-cfasync="false" src="https://bicea.org/22/f9f76471f2b129db9e2537bce3dd9be6"></script>`,
  },
};

export const OrderedAdsterraFormatIds: AdsterraFormatId[] = [
  'social_bar',
  'smart_link',
  'native_banner',
  'banner_160x300',
  'banner_160x600',
  'banner_320x50',
  'banner_300x250',
  'banner_468x60',
];

export function getSmartLinkCategories(smartLinkUrl = DEFAULT_SMART_LINK_URL): SmartLinkCategoryItem[] {
  const safeUrl = sanitizePublicAdUrl(smartLinkUrl) || DEFAULT_SMART_LINK_URL;
  return [
    {
      id: 'cat_gaming',
      categoryName: 'Gaming & Battle Royale',
      hindiSubtitle: 'गेमिंग ऑफ़र्स और गेम्स',
      badgeText: 'Ads',
      description: 'Explore featured mobile & PC gaming offers via Smart Link',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_apps',
      categoryName: 'Mobile Apps & Store',
      hindiSubtitle: 'मोबाइल ऐप्स और टूल्स',
      badgeText: 'Ads',
      description: 'Discover popular apps, utilities, and featured software releases',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_tools',
      categoryName: 'Creator & Dev Tools',
      hindiSubtitle: 'क्रिएटर और डेवलपर टूल्स',
      badgeText: 'Ads',
      description: 'Browse developer resources, productivity utilities, and kits',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_3d_worlds',
      categoryName: '3D Assets & Open World',
      hindiSubtitle: '3D मॉडल्स और वर्ल्ड्स',
      badgeText: 'Ads',
      description: 'Featured 3D packs, textures, shaders, and game worlds',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_2d_arcade',
      categoryName: '2D Arcade & Platformers',
      hindiSubtitle: '2D आर्केड और रनर गेम्स',
      badgeText: 'Ads',
      description: 'Browse 2D sprite packs, platformer challenges, and casual games',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_quiz_trivia',
      categoryName: 'Quiz, Trivia & Rewards',
      hindiSubtitle: 'क्विज़ और ट्रिविया',
      badgeText: 'Ads',
      description: 'Interactive trivia, brain puzzles, and knowledge challenges',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_audio_music',
      categoryName: 'Music, SFX & Audio Packs',
      hindiSubtitle: 'म्यूज़िक और साउंड इफ़ेक्ट्स',
      badgeText: 'Ads',
      description: 'Soundtracks, game SFX, and audio streaming partner offers',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_entertainment',
      categoryName: 'Streaming & Entertainment',
      hindiSubtitle: 'मनोरंजन और वीडियो',
      badgeText: 'Ads',
      description: 'Watch trending entertainment, media apps, and creator channels',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_cloud_hosting',
      categoryName: 'Cloud, Hosting & Domains',
      hindiSubtitle: 'क्लाउड और सर्वर होस्टिंग',
      badgeText: 'Ads',
      description: 'Web hosting, backend servers, and cloud deployment offers',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_hardware_gear',
      categoryName: 'Gaming Gear & Accessories',
      hindiSubtitle: 'गेमिंग गियर और एक्सेसरीज़',
      badgeText: 'Ads',
      description: 'Controllers, headsets, monitors, and mobile gaming triggers',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_deals_coupons',
      categoryName: 'Featured Products & Deals',
      hindiSubtitle: 'स्पेशल प्रोडक्ट्स और ऑफ़र्स',
      badgeText: 'Ads',
      description: 'Curated partner products, digital bundles, and seasonal deals',
      smartLinkUrl: safeUrl,
    },
    {
      id: 'cat_utilities_security',
      categoryName: 'Device Boost & Security',
      hindiSubtitle: 'डिवाइस सेफ़्टी और बूस्टर',
      badgeText: 'Ads',
      description: 'System cleaners, privacy guards, and mobile optimization tools',
      smartLinkUrl: safeUrl,
    },
  ];
}

export function sanitizePublicAdUrl(rawUrl?: string): string {
  try {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return '';
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function isGenuineHumanClick(
  event?: { isTrusted?: boolean; type?: string } | null
): boolean {
  try {
    if (!event) return false;
    if (typeof event.isTrusted === 'boolean' && !event.isTrusted) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function createDefaultAdsterraRegistryState(): AdsterraRegistryState {
  return {
    enabled: true,
    homeSocialBarEnabled: true,
    homeTopNativeBannerEnabled: true,
    homeBottomProfileNativeBannerEnabled: true,
    watchAdsAutoRefreshIntervalMs: 15000,
    smartLinkUrl: DEFAULT_SMART_LINK_URL,
    formats: structuredClone(DEFAULT_ADSTERRA_FORMATS),
    realUserClicksCount: 0,
    realDisplayRefreshesCount: 0,
    lastUpdatedAt: new Date().toISOString(),
  };
}

export function loadAdsterraRegistryState(): AdsterraRegistryState {
  const defaults = createDefaultAdsterraRegistryState();
  try {
    if (typeof window === 'undefined') return defaults;
    const raw = window.localStorage.getItem(ADSTERRA_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AdsterraRegistryState>;
    const mergedFormats: Record<AdsterraFormatId, AdsterraFormatConfig> = {
      ...defaults.formats,
    };
    if (parsed.formats && typeof parsed.formats === 'object') {
      for (const id of OrderedAdsterraFormatIds) {
        const candidate = parsed.formats[id];
        if (candidate && typeof candidate === 'object') {
          mergedFormats[id] = {
            ...defaults.formats[id],
            ...candidate,
            id,
            // Enforce strict Smart Link isolation: never allow smartLinkUrl on non-smart_link formats
            smartLinkUrl: id === 'smart_link' ? candidate.smartLinkUrl || DEFAULT_SMART_LINK_URL : undefined,
            slotCount: Math.max(10, Math.min(15, Number(candidate.slotCount) || 12)),
          };
        }
      }
    }
    return {
      ...defaults,
      ...parsed,
      watchAdsAutoRefreshIntervalMs: 15000,
      smartLinkUrl: sanitizePublicAdUrl(parsed.smartLinkUrl) || DEFAULT_SMART_LINK_URL,
      formats: mergedFormats,
    };
  } catch {
    return defaults;
  }
}

export function saveAdsterraRegistryState(state: AdsterraRegistryState): AdsterraRegistryState {
  try {
    const cleanedFormats: Record<AdsterraFormatId, AdsterraFormatConfig> = {
      ...state.formats,
    };
    for (const id of OrderedAdsterraFormatIds) {
      if (cleanedFormats[id]) {
        cleanedFormats[id] = {
          ...cleanedFormats[id],
          smartLinkUrl:
            id === 'smart_link'
              ? sanitizePublicAdUrl(cleanedFormats[id].smartLinkUrl) || DEFAULT_SMART_LINK_URL
              : undefined,
        };
      }
    }
    const next: AdsterraRegistryState = {
      ...state,
      formats: cleanedFormats,
      watchAdsAutoRefreshIntervalMs: 15000,
      lastUpdatedAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ADSTERRA_STORAGE_KEY, JSON.stringify(next));
    }
    return next;
  } catch {
    return state;
  }
}

export function recordGenuineUserAdClick(): AdsterraRegistryState {
  try {
    const current = loadAdsterraRegistryState();
    return saveAdsterraRegistryState({
      ...current,
      realUserClicksCount: (current.realUserClicksCount || 0) + 1,
    });
  } catch {
    return createDefaultAdsterraRegistryState();
  }
}

export function recordWatchAds15sRefreshCycle(): AdsterraRegistryState {
  try {
    const current = loadAdsterraRegistryState();
    return saveAdsterraRegistryState({
      ...current,
      realDisplayRefreshesCount: (current.realDisplayRefreshesCount || 0) + 1,
    });
  } catch {
    return createDefaultAdsterraRegistryState();
  }
}

/**
 * Generates 10–15 structured slots (default 12 slots) for a given Adsterra format
 * inside the "Watch Ads" section.
 * Strictly keeps `smartLinkUrl` ONLY on `smart_link` slots.
 */
export function buildFormatSlotsForWatchAds(
  formatConfig: AdsterraFormatConfig,
  refreshCycle: number
): AdsterraSlotItem[] {
  try {
    const count = Math.max(10, Math.min(15, formatConfig.slotCount || 12));
    const slots: AdsterraSlotItem[] = [];
    const isSmartLink = formatConfig.id === 'smart_link';
    const safeSmartLink = isSmartLink
      ? sanitizePublicAdUrl(formatConfig.smartLinkUrl) || DEFAULT_SMART_LINK_URL
      : undefined;

    for (let i = 0; i < count; i++) {
      const slotNumber = i + 1;
      const rotatedEdition = ((refreshCycle + i) % count) + 1;
      slots.push({
        slotId: `${formatConfig.id}_slot_${slotNumber}_c${refreshCycle}`,
        slotIndex: slotNumber,
        formatId: formatConfig.id,
        configSlotName: `${formatConfig.configSlotName}_#${slotNumber}`,
        formatName: formatConfig.name,
        title: `${formatConfig.name} · Slot #${slotNumber}`,
        subtitle: `${formatConfig.hindiLabel} · 15s Refresh Cycle #${rotatedEdition}`,
        width: formatConfig.width,
        height: formatConfig.height,
        key: formatConfig.key,
        scriptSrc: formatConfig.scriptSrc,
        smartLinkUrl: safeSmartLink,
        containerId: formatConfig.containerId,
        rawCodeSnippet: formatConfig.rawCodeSnippet,
      });
    }
    return slots;
  } catch {
    return [];
  }
}

/**
 * Builds the direct Frontend HTML document for an ad slot so that
 * `Native Banner`, `Social Bar`, and `Banner` (`160x300`, `160x600`, `320x50`, `300x250`, `468x60`)
 * execute their actual configured script/container code directly in the frontend.
 *
 * STRICT RULE:
 * - ZERO dummy/filler placeholder boxes when ad code is configured.
 * - ZERO Smart Link URLs inside Social Bar, Native Banner, or Banner slots.
 * - Only show a minimal "Ad slot awaiting code/config" fallback when a slot genuinely has no ad code configured.
 */
export function buildAdsterraIframeSrcDoc(params: {
  formatId: AdsterraFormatId;
  key: string;
  scriptSrc: string;
  containerId?: string;
  width?: number;
  height?: number;
  rawCodeSnippet?: string;
  slotLabel?: string;
}): string {
  try {
    const safeScriptSrc = sanitizePublicAdUrl(params.scriptSrc);
    const safeKey = String(params.key || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const safeContainerId =
      String(params.containerId || (safeKey ? `container-${safeKey}` : '')).replace(
        /[^a-zA-Z0-9_-]/g,
        ''
      ) || `container-${safeKey}`;
    const rawSnippet = String(params.rawCodeSnippet || '').trim();
    const hasConfiguredCode = Boolean(safeScriptSrc || rawSnippet || safeKey);

    // Only show minimal fallback when no ad code/config is present at all
    if (!hasConfiguredCode) {
      return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;background:#090d16;color:#64748b;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;font-size:11px;">
  Ad slot awaiting code/config
</body>
</html>`;
    }

    // 1. NATIVE BANNER — Execute real Native Banner <script> + <div id="container-...">
    if (params.formatId === 'native_banner') {
      const effectiveSrc =
        safeScriptSrc || `https://bicea.org/21/${safeKey || '28638b5310e1e20c605c1aa3ca529e1e'}`;
      return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    min-height: 100%;
    background: transparent;
    color: #e2e8f0;
    font-family: system-ui, -apple-system, sans-serif;
    overflow-x: hidden;
  }
  #${safeContainerId} {
    width: 100%;
    min-height: 92px;
  }
</style>
</head>
<body>
  <div id="${safeContainerId}"></div>
  <script async="async" fetchpriority="high" data-cfasync="false" src="${effectiveSrc}"></script>
</body>
</html>`;
    }

    // 2. SOCIAL BAR — Execute real Social Bar <script data-cfasync="false" src="...">
    if (params.formatId === 'social_bar') {
      const effectiveSrc =
        safeScriptSrc || `https://bicea.org/14/${safeKey || '1dc82f3a3af5b5c469bb477a33a88818'}`;
      return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    min-height: 68px;
    background: transparent;
    color: #e2e8f0;
    font-family: system-ui, -apple-system, sans-serif;
    overflow-x: hidden;
  }
  #social-bar-slot-root {
    width: 100%;
    min-height: 68px;
  }
</style>
</head>
<body>
  <div id="social-bar-slot-root"></div>
  <script data-cfasync="false" src="${effectiveSrc}"></script>
</body>
</html>`;
    }

    // 3. BANNER ADS (160x300, 160x600, 320x50, 300x250, 468x60) — Execute real atOptions + Adsterra invoke script
    const w = Number(params.width) || 300;
    const h = Number(params.height) || 250;
    const effectiveSrc = safeScriptSrc || (safeKey ? `https://bicea.org/22/${safeKey}` : '');

    if (!effectiveSrc && rawSnippet) {
      return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body { margin: 0; padding: 0; background: transparent; display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; overflow: hidden; }
</style>
</head>
<body>
  ${rawSnippet}
</body>
</html>`;
    }

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    background: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  #banner-slot-${safeKey} {
    width: ${w}px;
    height: ${h}px;
    max-width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
</head>
<body>
  <div id="banner-slot-${safeKey}">
    <script type="text/javascript">
      window.atOptions = {
        'key' : '${safeKey}',
        'format' : 'iframe',
        'height' : ${h},
        'width' : ${w},
        'params' : {}
      };
      var atOptions = window.atOptions;
    </script>
    <script type="text/javascript" data-cfasync="false" src="${effectiveSrc}"></script>
  </div>
</body>
</html>`;
  } catch {
    return `<!DOCTYPE html><html><body style="margin:0;background:transparent;"></body></html>`;
  }
}
