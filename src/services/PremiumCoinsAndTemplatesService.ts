import {
  getCommunityTemplates,
  markCommunityTemplatePurchased,
  type CommunityPublishedTemplate,
} from './AssetService';

export interface PremiumCoinPackOption {
  id: string;
  tierNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  priceInr: number;
  currencySymbol: string;
  baseCoins: number;
  bonusCoins: number;
  totalCoins: number;
  badge: string;
  popular?: boolean;
}

export interface CoinPurchaseRequestItem {
  id: string;
  userEmail: string;
  userName: string;
  packId: string;
  packTitle: string;
  amountInr: number;
  coinsToCredit: number;
  utrOrReference: string;
  senderUpiOrNote: string;
  status: 'pending' | 'approved' | 'declined';
  requestedAt: string;
  reviewedAt?: string;
  adminNote?: string;
}

const COIN_PACKS_STORAGE_KEY = 'dc_premium_coin_packs_v1';
const COIN_BALANCES_STORAGE_KEY = 'dc_user_coin_balances_v1';
const COIN_REQUESTS_STORAGE_KEY = 'dc_coin_purchase_requests_v1';
const UNLOCKED_TEMPLATES_STORAGE_KEY = 'dc_user_unlocked_templates_v1';

export const ADMIN_SUPER_EMAIL = 'loversfreefire12244@gmail.com';

export const DEFAULT_PREMIUM_COIN_PACKS: PremiumCoinPackOption[] = [
  {
    id: 'coin_pack_1',
    tierNumber: 1,
    title: 'Starter Pack',
    priceInr: 100,
    currencySymbol: '₹',
    baseCoins: 200,
    bonusCoins: 0,
    totalCoins: 200,
    badge: '2X VALUE · ₹100 = 200 COINS',
  },
  {
    id: 'coin_pack_2',
    tierNumber: 2,
    title: 'Creator Pack',
    priceInr: 200,
    currencySymbol: '₹',
    baseCoins: 400,
    bonusCoins: 0,
    totalCoins: 400,
    badge: '2X VALUE · ₹200 = 400 COINS',
  },
  {
    id: 'coin_pack_3',
    tierNumber: 3,
    title: 'Pro Studio Pack',
    priceInr: 400,
    currencySymbol: '₹',
    baseCoins: 800,
    bonusCoins: 100,
    totalCoins: 900,
    badge: '+100 BONUS COINS',
    popular: true,
  },
  {
    id: 'coin_pack_4',
    tierNumber: 4,
    title: 'Elite Developer Pack',
    priceInr: 600,
    currencySymbol: '₹',
    baseCoins: 1200,
    bonusCoins: 200,
    totalCoins: 1400,
    badge: '+200 BONUS COINS',
  },
  {
    id: 'coin_pack_5',
    tierNumber: 5,
    title: 'Ultimate Studio Vault',
    priceInr: 800,
    currencySymbol: '₹',
    baseCoins: 1600,
    bonusCoins: 400,
    totalCoins: 2000,
    badge: 'BEST VALUE · +400 BONUS',
  },
];

function normalizeEmail(email?: string): string {
  return (email || 'creator@darkcreate.io').trim().toLowerCase();
}

export function getPremiumCoinPacks(): PremiumCoinPackOption[] {
  try {
    const raw = localStorage.getItem(COIN_PACKS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREMIUM_COIN_PACKS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== 5) {
      return DEFAULT_PREMIUM_COIN_PACKS;
    }
    return parsed.map((p: PremiumCoinPackOption, idx: number) => {
      const fallback = DEFAULT_PREMIUM_COIN_PACKS[idx];
      const baseCoins = Math.max(1, Number(p.baseCoins ?? fallback.baseCoins));
      const bonusCoins = Math.max(0, Number(p.bonusCoins ?? fallback.bonusCoins));
      const totalCoins =
        Number(p.totalCoins) > 0 ? Number(p.totalCoins) : baseCoins + bonusCoins;
      return {
        ...fallback,
        ...p,
        tierNumber: (idx + 1) as 1 | 2 | 3 | 4 | 5,
        priceInr: Math.max(1, Number(p.priceInr ?? fallback.priceInr)),
        baseCoins,
        bonusCoins,
        totalCoins,
      };
    });
  } catch {
    return DEFAULT_PREMIUM_COIN_PACKS;
  }
}

export function savePremiumCoinPacks(packs: PremiumCoinPackOption[]): PremiumCoinPackOption[] {
  try {
    const normalized = packs.slice(0, 5).map((p, idx) => {
      const fallback = DEFAULT_PREMIUM_COIN_PACKS[idx];
      const baseCoins = Math.max(1, Math.round(Number(p.baseCoins ?? fallback.baseCoins)));
      const bonusCoins = Math.max(0, Math.round(Number(p.bonusCoins ?? fallback.bonusCoins)));
      const totalCoins = Math.max(1, baseCoins + bonusCoins);
      return {
        ...fallback,
        ...p,
        tierNumber: (idx + 1) as 1 | 2 | 3 | 4 | 5,
        priceInr: Math.max(1, Math.round(Number(p.priceInr ?? fallback.priceInr))),
        baseCoins,
        bonusCoins,
        totalCoins,
      };
    });
    localStorage.setItem(COIN_PACKS_STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  } catch {
    return DEFAULT_PREMIUM_COIN_PACKS;
  }
}

export function resetPremiumCoinPacksToDefault(): PremiumCoinPackOption[] {
  try {
    localStorage.setItem(COIN_PACKS_STORAGE_KEY, JSON.stringify(DEFAULT_PREMIUM_COIN_PACKS));
  } catch {
    // ignore
  }
  return DEFAULT_PREMIUM_COIN_PACKS;
}

function readAllCoinBalances(): Record<string, number> {
  try {
    const raw = localStorage.getItem(COIN_BALANCES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllCoinBalances(map: Record<string, number>): void {
  try {
    localStorage.setItem(COIN_BALANCES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getUserCoinBalance(email?: string): number {
  try {
    const clean = normalizeEmail(email);
    const map = readAllCoinBalances();
    if (typeof map[clean] === 'number' && !Number.isNaN(map[clean])) {
      return Math.max(0, Math.round(map[clean]));
    }
    const defaultStarter = clean === ADMIN_SUPER_EMAIL ? 5000 : 150;
    map[clean] = defaultStarter;
    writeAllCoinBalances(map);
    return defaultStarter;
  } catch {
    return 150;
  }
}

export function setUserCoinBalance(email: string, nextBalance: number): number {
  try {
    const clean = normalizeEmail(email);
    const map = readAllCoinBalances();
    const safeVal = Math.max(0, Math.round(Number(nextBalance) || 0));
    map[clean] = safeVal;
    writeAllCoinBalances(map);
    return safeVal;
  } catch {
    return 0;
  }
}

export function creditUserCoins(email: string, coinsToAdd: number): number {
  try {
    const current = getUserCoinBalance(email);
    const delta = Math.max(0, Math.round(Number(coinsToAdd) || 0));
    return setUserCoinBalance(email, current + delta);
  } catch {
    return getUserCoinBalance(email);
  }
}

export function getCoinPurchaseRequests(): CoinPurchaseRequestItem[] {
  try {
    const raw = localStorage.getItem(COIN_REQUESTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCoinPurchaseRequests(list: CoinPurchaseRequestItem[]): void {
  try {
    localStorage.setItem(COIN_REQUESTS_STORAGE_KEY, JSON.stringify(list.slice(0, 200)));
  } catch {
    // ignore
  }
}

export function submitCoinPurchaseRequest(input: {
  userEmail: string;
  userName: string;
  pack: PremiumCoinPackOption;
  utrOrReference: string;
  senderUpiOrNote?: string;
}): CoinPurchaseRequestItem {
  const cleanEmail = normalizeEmail(input.userEmail);
  const created: CoinPurchaseRequestItem = {
    id: `coin_req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    userEmail: cleanEmail,
    userName: (input.userName || 'Creator').trim(),
    packId: input.pack.id,
    packTitle: input.pack.title,
    amountInr: input.pack.priceInr,
    coinsToCredit: input.pack.totalCoins,
    utrOrReference: input.utrOrReference.trim() || `UPI-${Date.now().toString().slice(-6)}`,
    senderUpiOrNote: (input.senderUpiOrNote || '').trim(),
    status: 'pending',
    requestedAt: new Date().toISOString(),
  };
  try {
    const existing = getCoinPurchaseRequests();
    saveCoinPurchaseRequests([created, ...existing]);
  } catch {
    // ignore
  }
  return created;
}

export function approveCoinPurchaseRequest(
  requestId: string,
  adminNote = 'Verified & coins credited by Admin'
): { request: CoinPurchaseRequestItem | null; newBalance: number } {
  try {
    const existing = getCoinPurchaseRequests();
    let target: CoinPurchaseRequestItem | null = null;
    let newBalance = 0;

    const updated = existing.map((req) => {
      if (req.id !== requestId) return req;
      if (req.status !== 'approved') {
        newBalance = creditUserCoins(req.userEmail, req.coinsToCredit);
      } else {
        newBalance = getUserCoinBalance(req.userEmail);
      }
      target = {
        ...req,
        status: 'approved',
        reviewedAt: new Date().toISOString(),
        adminNote,
      };
      return target;
    });

    saveCoinPurchaseRequests(updated);
    return { request: target, newBalance };
  } catch {
    return { request: null, newBalance: 0 };
  }
}

export function declineCoinPurchaseRequest(
  requestId: string,
  adminNote = 'Payment reference could not be verified'
): CoinPurchaseRequestItem | null {
  try {
    const existing = getCoinPurchaseRequests();
    let target: CoinPurchaseRequestItem | null = null;
    const updated = existing.map((req) => {
      if (req.id !== requestId) return req;
      target = {
        ...req,
        status: 'declined',
        reviewedAt: new Date().toISOString(),
        adminNote,
      };
      return target;
    });
    saveCoinPurchaseRequests(updated);
    return target;
  } catch {
    return null;
  }
}

function readUnlockedTemplatesMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(UNLOCKED_TEMPLATES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeUnlockedTemplatesMap(map: Record<string, string[]>): void {
  try {
    localStorage.setItem(UNLOCKED_TEMPLATES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function hasUserUnlockedTemplate(
  tpl: CommunityPublishedTemplate,
  userEmail?: string
): boolean {
  try {
    if (!tpl.isForSale || !tpl.coinPrice || tpl.coinPrice <= 0) {
      return true;
    }
    const cleanEmail = normalizeEmail(userEmail);
    if (cleanEmail === ADMIN_SUPER_EMAIL) return true;
    if (tpl.authorEmail && normalizeEmail(tpl.authorEmail) === cleanEmail) return true;
    if (Array.isArray(tpl.purchasedByEmails) && tpl.purchasedByEmails.includes(cleanEmail)) {
      return true;
    }
    const map = readUnlockedTemplatesMap();
    const list = map[cleanEmail] || [];
    return list.includes(tpl.id);
  } catch {
    return false;
  }
}

export function purchaseTemplateWithCoins(
  templateId: string,
  buyerEmail?: string
): {
  ok: boolean;
  message: string;
  remainingCoins: number;
  template?: CommunityPublishedTemplate;
} {
  try {
    const cleanBuyer = normalizeEmail(buyerEmail);
    const templates = getCommunityTemplates();
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) {
      return {
        ok: false,
        message: 'Template not found.',
        remainingCoins: getUserCoinBalance(cleanBuyer),
      };
    }

    if (hasUserUnlockedTemplate(tpl, cleanBuyer)) {
      return {
        ok: true,
        message: `Template "${tpl.title}" is already unlocked!`,
        remainingCoins: getUserCoinBalance(cleanBuyer),
        template: tpl,
      };
    }

    const price = Math.max(0, Math.round(Number(tpl.coinPrice || 0)));
    const currentBalance = getUserCoinBalance(cleanBuyer);

    if (currentBalance < price) {
      return {
        ok: false,
        message: `Insufficient Premium Coins. Need ${price} Coins (You have ${currentBalance} Coins). Open "Buy Premium Coins" to top up!`,
        remainingCoins: currentBalance,
        template: tpl,
      };
    }

    const nextBalance = setUserCoinBalance(cleanBuyer, currentBalance - price);

    // Credit seller if seller email is distinct
    if (tpl.authorEmail && normalizeEmail(tpl.authorEmail) !== cleanBuyer) {
      creditUserCoins(tpl.authorEmail, price);
    }

    // Record unlocked status in both local unlocked map and template record
    const map = readUnlockedTemplatesMap();
    const userList = new Set([...(map[cleanBuyer] || []), tpl.id]);
    map[cleanBuyer] = Array.from(userList);
    writeUnlockedTemplatesMap(map);
    markCommunityTemplatePurchased(tpl.id, cleanBuyer);

    return {
      ok: true,
      message: `Purchased "${tpl.title}" for ${price} Coins! Remaining balance: ${nextBalance} Coins.`,
      remainingCoins: nextBalance,
      template: tpl,
    };
  } catch {
    return {
      ok: false,
      message: 'Could not complete coin transaction safely. Please try again.',
      remainingCoins: getUserCoinBalance(buyerEmail),
    };
  }
}
