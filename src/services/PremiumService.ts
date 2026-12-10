import {
  AdminPremiumConfig,
  FreePremiumWindowConfig,
  PremiumDurationCalculation,
  PremiumPlanDefinition,
  PremiumSectionDefinition,
  PremiumSectionKey,
  UserPaidSubscription,
} from '../types/platform';

export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = 365;
export const DEFAULT_FREE_PREMIUM_DAYS = 730; // 2 Years (730 Days)
export const MAX_PAID_PLAN_MONTHS = 5;
export const MAX_PAID_PLAN_DAYS = MAX_PAID_PLAN_MONTHS * DAYS_PER_MONTH; // 150 Days

/**
 * Every section & feature available in Dark Create with individual Admin On/Off toggles.
 * When a section's toggle is ON, users must have active Premium (either active Free Premium
 * window or active Paid Subscription) to open/use that section; when OFF, it remains open normally.
 */
export const PREMIUM_SECTION_CATALOG: PremiumSectionDefinition[] = [
  {
    key: 'menu_drawer',
    label: 'Three-Line (☰) Menu',
    category: 'Navigation & Core',
    description: 'Main three-line navigation drawer and quick feature launcher',
  },
  {
    key: 'my_projects',
    label: 'My Projects',
    category: 'Navigation & Core',
    description: 'Personal workspace projects, scene management, and cloud saves',
  },
  {
    key: 'install_hub',
    label: 'Install (Software & APK Hub)',
    category: 'Navigation & Core',
    description: 'One-click PWA, Android APK, Windows, macOS, and Linux installers',
  },
  {
    key: 'api_connector',
    label: 'API Key & API कनेक्टर',
    category: 'Developer & Cloud',
    description: 'Scoped capability keys, User AI provider, and Firebase API connector',
  },
  {
    key: 'flai_assistant',
    label: 'FLAI AI Assistant',
    category: 'Developer & Cloud',
    description: 'AI game/app architect, scene generator, and code assistant',
  },
  {
    key: 'security_guard',
    label: 'Security Guard',
    category: 'Developer & Cloud',
    description: 'App & profile password lock, anti-tamper, and runtime protection',
  },
  {
    key: 'firescript_editor',
    label: 'FireScript Code & Guide',
    category: 'Developer & Cloud',
    description: 'FireScript logic editor, scripting guide, and live runtime bindings',
  },
  {
    key: 'create_game',
    label: 'Create Game (2D / 3D Studio)',
    category: 'Creation & Engines',
    description: 'Full 2D & 3D game creation engine, physics, and scene editor',
  },
  {
    key: 'create_app',
    label: 'Create App Builder',
    category: 'Creation & Engines',
    description: 'Interactive mobile/desktop application builder and UI canvas',
  },
  {
    key: 'models_3d',
    label: '3D Models & Rigging Studio',
    category: 'Creation & Engines',
    description: '3D model generator, GLB/OBJ importer, humanoid rigging, and animations',
  },
  {
    key: 'quiz_builder',
    label: 'Quiz Game Builder',
    category: 'Creation & Engines',
    description: 'Interactive trivia & quiz builder with timers, scoring, and leaderboards',
  },
  {
    key: 'asset_store',
    label: 'Asset Store & Templates',
    category: 'Creation & Engines',
    description: 'Starter templates, 2D sprites, 3D meshes, audio, and environment packs',
  },
  {
    key: 'apk_export',
    label: 'APK / Multi-Target Compiler (2GB–12GB+)',
    category: 'Build & Export',
    description: 'Zero-lag chunked APK, AAB, Windows, macOS, Linux, and Web bundler',
  },
  {
    key: 'user_profile',
    label: 'Profile (Creator Profile)',
    category: 'Account & Social',
    description: 'Creator profile customization, avatar, followers, and published showcase',
  },
  {
    key: 'settings_panel',
    label: 'Settings & 2FA Recovery',
    category: 'Account & Social',
    description: 'Studio colors, 2-step email verification, ID verification, and device control',
  },
  {
    key: 'notifications_panel',
    label: 'Notifications Inbox',
    category: 'Account & Social',
    description: 'Moderation alerts, payment approvals/declines, and system updates',
  },
  {
    key: 'live_stream_translate',
    label: 'Live Stream & Voice Translator',
    category: 'Account & Social',
    description: 'YouTube live stream overlay and real-time voice translation studio',
  },
  {
    key: 'ads_manager',
    label: 'Ads Manager & Campaigns',
    category: 'Monetization & Ads',
    description: 'Launch and manage home lobby and in-game sponsored ad campaigns',
  },
  {
    key: 'create_ads_id',
    label: 'Create Ads ID',
    category: 'Monetization & Ads',
    description: 'Register 20-character ad widget IDs for apps, games, and websites',
  },
  {
    key: 'ads_dashboard',
    label: 'Ads & Ads Code Dashboards',
    category: 'Monetization & Ads',
    description: 'Real-time impressions, clicks, watch time, and ad unit telemetry',
  },
  {
    key: 'earning_dashboard',
    label: 'Earning Dashboard & Payouts',
    category: 'Monetization & Ads',
    description: 'Creator revenue breakdown, PhonePe/PayPal payout setup, and withdrawals',
  },
  {
    key: 'referral_program',
    label: 'Referral Program ($0.15 + 0.05%)',
    category: 'Monetization & Ads',
    description: 'Invite link sharing, referral bonus tracking, and lifetime commission',
  },
];

/**
 * 1-Month through 5-Month Pricing Plans & Offer Structure (Maximum 5 Months):
 * - 1 Month: 1,000 (Base rate)
 * - 2 Months: 1,500 Offer (Standard 2,000 -> 25% OFF)
 * - 3 Months: 2,000 Offer (Standard 3,000 -> 33.33% OFF)
 * - 4 Months: 4,000 (Full Price)
 * - 5 Months (Max Plan): 3,000 Offer (Standard 5,000 -> 40% OFF)
 */
export const PREMIUM_PLANS: PremiumPlanDefinition[] = [
  {
    id: 'plan_1m',
    months: 1,
    days: 30,
    standardPrice: 1000,
    offerPrice: 1000,
    discountPercent: 0,
    badge: 'Standard Rate',
    title: '1 Month Plan',
    subtitle: '30 Days Full Premium Access (Base Rate)',
    isOffer: false,
  },
  {
    id: 'plan_2m',
    months: 2,
    days: 60,
    standardPrice: 2000,
    offerPrice: 1500,
    discountPercent: 25,
    badge: '25% OFF • Save ₹500',
    title: '2 Months Offer',
    subtitle: '60 Days Full Premium Access (Standard ₹2,000)',
    isOffer: true,
  },
  {
    id: 'plan_3m',
    months: 3,
    days: 90,
    standardPrice: 3000,
    offerPrice: 2000,
    discountPercent: 33.33,
    badge: '33.33% OFF • Save ₹1,000',
    title: '3 Months Offer',
    subtitle: '90 Days Full Premium Access (Standard ₹3,000)',
    isOffer: true,
  },
  {
    id: 'plan_4m',
    months: 4,
    days: 120,
    standardPrice: 4000,
    offerPrice: 4000,
    discountPercent: 0,
    badge: 'Full Price • 120 Days',
    title: '4 Months Plan',
    subtitle: '120 Days Full Premium Access (Standard Rate)',
    isOffer: false,
  },
  {
    id: 'plan_5m',
    months: 5,
    days: 150,
    standardPrice: 5000,
    offerPrice: 3000,
    discountPercent: 40,
    badge: 'MAX PLAN • 40% OFF • Save ₹2,000',
    title: '5 Months Max Offer',
    subtitle: '150 Days Maximum Premium Access (Standard ₹5,000)',
    isOffer: true,
  },
];

/**
 * Automatically detects and calculates the exact Months and Days corresponding to a user-entered amount.
 * Handles exact offer tiers (1000 -> 1m, 1500 -> 2m, 2000 -> 3m, 3000 -> 5m, 4000 -> 4m, 5000 -> 5m)
 * as well as custom amounts (yielding exact months + remaining days at base/tier rates, capped at 5 months / 150 days).
 */
export function calculatePremiumDurationFromAmount(rawAmount: number): PremiumDurationCalculation {
  const safeAmount = Number.isFinite(rawAmount) ? Math.max(0, Math.round(rawAmount)) : 0;

  if (safeAmount <= 0) {
    return {
      amount: 0,
      months: 0,
      days: 0,
      totalDays: 0,
      totalDurationMs: 0,
      matchedPlanId: null,
      discountPercent: 0,
      standardPrice: 0,
      savings: 0,
      summaryLabel: '0 Months, 0 Days',
    };
  }

  // Exact match check for the 5 official plans
  if (safeAmount === 1000) {
    return {
      amount: 1000,
      months: 1,
      days: 0,
      totalDays: 30,
      totalDurationMs: 30 * MS_PER_DAY,
      matchedPlanId: 'plan_1m',
      discountPercent: 0,
      standardPrice: 1000,
      savings: 0,
      summaryLabel: '1 Month, 0 Days (30 Days Total)',
    };
  }

  if (safeAmount === 1500) {
    return {
      amount: 1500,
      months: 2,
      days: 0,
      totalDays: 60,
      totalDurationMs: 60 * MS_PER_DAY,
      matchedPlanId: 'plan_2m',
      discountPercent: 25,
      standardPrice: 2000,
      savings: 500,
      summaryLabel: '2 Months, 0 Days (60 Days Total • 25% OFF)',
    };
  }

  if (safeAmount === 2000) {
    return {
      amount: 2000,
      months: 3,
      days: 0,
      totalDays: 90,
      totalDurationMs: 90 * MS_PER_DAY,
      matchedPlanId: 'plan_3m',
      discountPercent: 33.33,
      standardPrice: 3000,
      savings: 1000,
      summaryLabel: '3 Months, 0 Days (90 Days Total • 33.33% OFF)',
    };
  }

  if (safeAmount === 3000 || safeAmount >= 5000) {
    return {
      amount: safeAmount,
      months: 5,
      days: 0,
      totalDays: 150,
      totalDurationMs: 150 * MS_PER_DAY,
      matchedPlanId: 'plan_5m',
      discountPercent: 40,
      standardPrice: 5000,
      savings: Math.max(0, 5000 - safeAmount),
      summaryLabel: '5 Months, 0 Days (150 Days Max Plan • 40% OFF)',
    };
  }

  if (safeAmount === 4000) {
    return {
      amount: 4000,
      months: 4,
      days: 0,
      totalDays: 120,
      totalDurationMs: 120 * MS_PER_DAY,
      matchedPlanId: 'plan_4m',
      discountPercent: 0,
      standardPrice: 4000,
      savings: 0,
      summaryLabel: '4 Months, 0 Days (120 Days Total • Full Price)',
    };
  }

  // Custom / intermediate amount auto-calculation:
  // Map custom amounts smoothly across the offer tiers and base rate (1,000 = 30 days => ~33.33 per day)
  let totalDays = 0;
  let matchedPlanId: string | null = null;
  let discountPercent = 0;

  if (safeAmount < 1000) {
    totalDays = Math.max(1, Math.round((safeAmount / 1000) * 30));
  } else if (safeAmount > 1000 && safeAmount < 1500) {
    // 1 month (30d) + proportional days toward 2-month offer (500 extra = +30 days)
    const extraDays = Math.round(((safeAmount - 1000) / 500) * 30);
    totalDays = 30 + extraDays;
    discountPercent = Number((((totalDays / 30) * 1000 - safeAmount) / ((totalDays / 30) * 1000) * 100).toFixed(1));
  } else if (safeAmount > 1500 && safeAmount < 2000) {
    // 2 months (60d) + proportional days toward 3-month offer (500 extra = +30 days)
    const extraDays = Math.round(((safeAmount - 1500) / 500) * 30);
    totalDays = 60 + extraDays;
    discountPercent = 25;
  } else if (safeAmount > 2000 && safeAmount < 3000) {
    // 3 months (90d) + proportional days toward 5-month offer (1000 extra = +60 days)
    const extraDays = Math.round(((safeAmount - 2000) / 1000) * 60);
    totalDays = 90 + extraDays;
    discountPercent = 33.33;
  } else if (safeAmount > 3000 && safeAmount < 4000) {
    // Between 3000 and 4000: 4 months + proportional days up to 150 days max
    const extraDays = Math.round(((safeAmount - 3000) / 1000) * 30);
    totalDays = Math.min(MAX_PAID_PLAN_DAYS, 120 + extraDays);
  } else {
    // 4000..4999 -> 4 months + proportional days up to 5 months (150 days max)
    const extraDays = Math.round(((safeAmount - 4000) / 1000) * 30);
    totalDays = Math.min(MAX_PAID_PLAN_DAYS, 120 + extraDays);
  }

  totalDays = Math.min(MAX_PAID_PLAN_DAYS, Math.max(1, totalDays));
  const months = Math.floor(totalDays / DAYS_PER_MONTH);
  const days = totalDays % DAYS_PER_MONTH;
  const standardPrice = Math.round((totalDays / DAYS_PER_MONTH) * 1000);
  const savings = Math.max(0, standardPrice - safeAmount);

  return {
    amount: safeAmount,
    months,
    days,
    totalDays,
    totalDurationMs: totalDays * MS_PER_DAY,
    matchedPlanId,
    discountPercent: Math.max(0, discountPercent),
    standardPrice,
    savings,
    summaryLabel: `${months} Month${months === 1 ? '' : 's'}, ${days} Day${days === 1 ? '' : 's'} (${totalDays} Days Total)`,
  };
}

/**
 * Calculates total custom duration in milliseconds and total days from Admin's
 * Days, Months, and Years inputs.
 */
export function computeCustomFreeDuration(input: {
  days?: number;
  months?: number;
  years?: number;
}): {
  days: number;
  months: number;
  years: number;
  totalDays: number;
  totalDurationMs: number;
  label: string;
} {
  const days = Math.max(0, Math.floor(Number(input.days) || 0));
  const months = Math.max(0, Math.floor(Number(input.months) || 0));
  const years = Math.max(0, Math.floor(Number(input.years) || 0));

  const totalDays = years * DAYS_PER_YEAR + months * DAYS_PER_MONTH + days;
  const totalDurationMs = totalDays * MS_PER_DAY;

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} Year${years === 1 ? '' : 's'}`);
  if (months > 0) parts.push(`${months} Month${months === 1 ? '' : 's'}`);
  if (days > 0) parts.push(`${days} Day${days === 1 ? '' : 's'}`);

  return {
    days,
    months,
    years,
    totalDays,
    totalDurationMs,
    label: parts.length > 0 ? `${parts.join(', ')} (${totalDays} Days)` : '0 Days',
  };
}

/**
 * Creates the default 2-Year (730-Day) Free Premium window configuration.
 */
export function createDefaultFreePremiumWindow(nowMs: number = Date.now()): FreePremiumWindowConfig {
  const startAtMs = nowMs;
  const expiresAtMs = startAtMs + DEFAULT_FREE_PREMIUM_DAYS * MS_PER_DAY;
  return {
    enabled: true,
    mode: 'default_2_years',
    startAt: new Date(startAtMs).toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
    startAtMs,
    expiresAtMs,
    customDays: 0,
    customMonths: 0,
    customYears: 2,
    totalDays: DEFAULT_FREE_PREMIUM_DAYS,
    autoLockedAt: undefined,
  };
}

export function createDefaultSectionLocks(): Record<PremiumSectionKey, boolean> {
  const map = {} as Record<PremiumSectionKey, boolean>;
  for (const item of PREMIUM_SECTION_CATALOG) {
    map[item.key] = false;
  }
  return map;
}

export function createDefaultAdminPremiumConfig(nowMs: number = Date.now()): AdminPremiumConfig {
  return {
    adminUpiId: 'darkcreate.official@ybl',
    adminQrImageUrl: '',
    sectionLocks: createDefaultSectionLocks(),
    freeWindow: createDefaultFreePremiumWindow(nowMs),
    updatedAt: new Date(nowMs).toISOString(),
  };
}

/**
 * Normalizes persisted AdminPremiumConfig and automatically re-locks Free Premium
 * if the 2-year or custom timer has expired.
 */
export function normalizeAdminPremiumConfig(
  raw?: Partial<AdminPremiumConfig> | null,
  nowMs: number = Date.now()
): AdminPremiumConfig {
  const defaults = createDefaultAdminPremiumConfig(nowMs);
  if (!raw || typeof raw !== 'object') return defaults;

  const sectionLocks: Record<PremiumSectionKey, boolean> = {
    ...defaults.sectionLocks,
    ...(raw.sectionLocks || {}),
  };

  let freeWindow: FreePremiumWindowConfig = raw.freeWindow
    ? {
        ...defaults.freeWindow,
        ...raw.freeWindow,
      }
    : defaults.freeWindow;

  // Ensure valid numeric timestamps
  const startAtMs =
    typeof freeWindow.startAtMs === 'number' && Number.isFinite(freeWindow.startAtMs)
      ? freeWindow.startAtMs
      : Date.parse(freeWindow.startAt) || nowMs;
  const expiresAtMs =
    typeof freeWindow.expiresAtMs === 'number' && Number.isFinite(freeWindow.expiresAtMs)
      ? freeWindow.expiresAtMs
      : Date.parse(freeWindow.expiresAt) || startAtMs + DEFAULT_FREE_PREMIUM_DAYS * MS_PER_DAY;

  const hasExpired = freeWindow.enabled && nowMs >= expiresAtMs;
  if (hasExpired) {
    freeWindow = {
      ...freeWindow,
      startAtMs,
      expiresAtMs,
      enabled: false,
      mode: 'expired_locked',
      autoLockedAt: freeWindow.autoLockedAt || new Date(nowMs).toISOString(),
    };
  } else {
    freeWindow = {
      ...freeWindow,
      startAtMs,
      expiresAtMs,
    };
  }

  return {
    adminUpiId:
      typeof raw.adminUpiId === 'string' && raw.adminUpiId.trim()
        ? raw.adminUpiId.trim()
        : defaults.adminUpiId,
    adminQrImageUrl: typeof raw.adminQrImageUrl === 'string' ? raw.adminQrImageUrl : '',
    sectionLocks,
    freeWindow,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : defaults.updatedAt,
  };
}

/**
 * Evaluates a user's real-time Premium access (both Free Premium window and User Paid Subscription).
 */
export function evaluateUserPremiumAccess(input: {
  premiumConfig: AdminPremiumConfig;
  userSubscription?: UserPaidSubscription | null;
  nowMs?: number;
}): {
  hasActivePremium: boolean;
  isFreePremiumActive: boolean;
  isPaidSubscriptionActive: boolean;
  freeRemainingMs: number;
  paidRemainingMs: number;
  effectiveRemainingMs: number;
  activeSourceLabel: string;
} {
  const nowMs = input.nowMs ?? Date.now();
  const fw = input.premiumConfig.freeWindow;

  const freeRemainingMs =
    fw.enabled && fw.expiresAtMs > nowMs ? Math.max(0, fw.expiresAtMs - nowMs) : 0;
  const isFreePremiumActive = fw.enabled && freeRemainingMs > 0;

  const sub = input.userSubscription;
  const paidRemainingMs =
    sub && sub.active && sub.expiresAtMs > nowMs ? Math.max(0, sub.expiresAtMs - nowMs) : 0;
  const isPaidSubscriptionActive = Boolean(sub && sub.active && paidRemainingMs > 0);

  const hasActivePremium = isFreePremiumActive || isPaidSubscriptionActive;
  const effectiveRemainingMs = Math.max(paidRemainingMs, freeRemainingMs);

  let activeSourceLabel = 'Locked (Paid Subscription Required)';
  if (isPaidSubscriptionActive && isFreePremiumActive) {
    activeSourceLabel = 'Active Paid Premium + Free Window';
  } else if (isPaidSubscriptionActive) {
    activeSourceLabel = `Active Paid Premium (${sub?.months || 0}m ${sub?.days || 0}d Plan)`;
  } else if (isFreePremiumActive) {
    activeSourceLabel =
      fw.mode === 'admin_custom'
        ? `Active Admin "On Free" (${fw.customYears}Y ${fw.customMonths}M ${fw.customDays}D)`
        : 'Active 2-Year (730-Day) Free Premium';
  }

  return {
    hasActivePremium,
    isFreePremiumActive,
    isPaidSubscriptionActive,
    freeRemainingMs,
    paidRemainingMs,
    effectiveRemainingMs,
    activeSourceLabel,
  };
}

/**
 * Checks whether a specific Dark Create section/feature is currently gated for the user.
 * Returns `locked: true` ONLY when Admin turned ON that section's toggle AND the user
 * does NOT currently have active Premium (neither Free Premium nor Paid Subscription).
 */
export function isSectionLockedForUser(input: {
  sectionKey: PremiumSectionKey;
  premiumConfig: AdminPremiumConfig;
  userSubscription?: UserPaidSubscription | null;
  nowMs?: number;
}): {
  isToggleOn: boolean;
  locked: boolean;
  sectionLabel: string;
  accessStatus: ReturnType<typeof evaluateUserPremiumAccess>;
} {
  const isToggleOn = Boolean(input.premiumConfig.sectionLocks?.[input.sectionKey]);
  const accessStatus = evaluateUserPremiumAccess({
    premiumConfig: input.premiumConfig,
    userSubscription: input.userSubscription,
    nowMs: input.nowMs,
  });
  const def = PREMIUM_SECTION_CATALOG.find((s) => s.key === input.sectionKey);
  return {
    isToggleOn,
    locked: isToggleOn && !accessStatus.hasActivePremium,
    sectionLabel: def?.label || input.sectionKey,
    accessStatus,
  };
}

/**
 * Formats a remaining duration in milliseconds into a clear countdown string:
 * e.g., "1Y 11M 29D • 23h 59m 42s" or "2M 14D • 12h 18m 05s".
 */
export function formatDurationCountdown(remainingMs: number): string {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return 'Expired (0d 00h 00m 00s)';
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const totalDays = Math.floor(totalSeconds / 86400);
  const years = Math.floor(totalDays / DAYS_PER_YEAR);
  const remDaysAfterYears = totalDays % DAYS_PER_YEAR;
  const months = Math.floor(remDaysAfterYears / DAYS_PER_MONTH);
  const days = remDaysAfterYears % DAYS_PER_MONTH;

  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const dateParts: string[] = [];
  if (years > 0) dateParts.push(`${years}Y`);
  if (months > 0 || years > 0) dateParts.push(`${months}M`);
  dateParts.push(`${days}D (${totalDays}d total)`);

  return `${dateParts.join(' ')} • ${pad(hours)}h:${pad(minutes)}m:${pad(seconds)}s`;
}
