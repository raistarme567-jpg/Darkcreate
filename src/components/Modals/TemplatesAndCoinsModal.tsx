import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Layers,
  Lock,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Unlock,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  deleteCommunityTemplate,
  getCommunityTemplates,
  publishCommunityTemplate,
  type CommunityPublishedTemplate,
} from '../../services/AssetService';
import {
  ADMIN_SUPER_EMAIL,
  approveCoinPurchaseRequest,
  declineCoinPurchaseRequest,
  getCoinPurchaseRequests,
  getPremiumCoinPacks,
  getUserCoinBalance,
  hasUserUnlockedTemplate,
  purchaseTemplateWithCoins,
  resetPremiumCoinPacksToDefault,
  savePremiumCoinPacks,
  submitCoinPurchaseRequest,
  type CoinPurchaseRequestItem,
  type PremiumCoinPackOption,
} from '../../services/PremiumCoinsAndTemplatesService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { ProjectData } from '../../types/scene';

export interface UploadTemplatePopupModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTitle?: string;
  defaultDescription?: string;
  defaultMode?: '3d' | '2d' | 'quiz_game' | 'create_app' | 'code_editor';
  projectSnapshot?: ProjectData;
  overrideProjectSnapshot?: ProjectData;
  onPublished?: (tpl: CommunityPublishedTemplate) => void;
}

export const UploadTemplatePopupModal: React.FC<UploadTemplatePopupModalProps> = ({
  isOpen,
  onClose,
  defaultTitle,
  defaultDescription,
  defaultMode,
  projectSnapshot,
  overrideProjectSnapshot,
  onPublished,
}) => {
  const currentProject = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const showToast = useRuntimeStore((s) => s.showToast);

  const resolvedProject = overrideProjectSnapshot || projectSnapshot || currentProject;
  const resolvedMode = defaultMode || activeScene?.type || '3d';

  const [pricingType, setPricingType] = useState<'free' | 'for_sale'>('for_sale');
  const [title, setTitle] = useState(defaultTitle || resolvedProject?.name || 'My Studio Template');
  const [description, setDescription] = useState(
    defaultDescription ||
      `Complete ${resolvedMode.toUpperCase()} starter template with configured scenes, lighting, and scripts.`
  );
  const [coinPrice, setCoinPrice] = useState<number>(100);

  useEffect(() => {
    if (isOpen) {
      setTitle(defaultTitle || resolvedProject?.name || 'My Studio Template');
      setDescription(
        defaultDescription ||
          `Complete ${resolvedMode.toUpperCase()} starter template with configured scenes, lighting, and scripts.`
      );
    }
  }, [isOpen, defaultTitle, defaultDescription, resolvedProject?.name, resolvedMode]);

  if (!isOpen) return null;

  const handlePublishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanTitle = title.trim() || resolvedProject?.name || 'Studio Template';
      const isPaid = pricingType === 'for_sale';
      const normalizedCoins = isPaid ? Math.max(10, Math.round(Number(coinPrice) || 100)) : 0;
      const authorEmail =
        authSession.email || creatorProfile.email || 'creator@darkcreate.io';
      const authorName =
        creatorProfile.name || authSession.accountName || 'Dark Creator';

      const published = publishCommunityTemplate({
        title: cleanTitle,
        description:
          description.trim() ||
          `${cleanTitle} (${isPaid ? `${normalizedCoins} Coins` : 'Free Template'})`,
        mode: resolvedMode,
        isForSale: isPaid,
        coinPrice: normalizedCoins,
        authorEmail,
        authorName,
        accentColor: isPaid ? '#F59E0B' : '#10B981',
        projectData: resolvedProject,
        projectSnapshot: resolvedProject,
      });

      showToast(
        isPaid
          ? `Published "${published.title}" For Sale at ${normalizedCoins} Coins!`
          : `Published "${published.title}" as a Free Template!`
      );
      onPublished?.(published);
      onClose();
    } catch {
      showToast('Failed to publish template safely. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-[95] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#111622] border border-[#28334A] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1F2738] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Upload Template — Sell (Paid Coins) or Free
              </h3>
              <p className="text-[11px] text-slate-400">
                Choose whether this template is For Sale (Paid in Coins) or Not For Sale (Free)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePublishSubmit} className="p-5 space-y-4 text-xs">
          {/* Sell vs Free Selector */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-2">
              1. Is this Template For Sale or Free? *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPricingType('for_sale')}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                  pricingType === 'for_sale'
                    ? 'bg-amber-500/15 border-amber-500 text-amber-200 shadow-lg shadow-amber-500/10'
                    : 'bg-[#0C1018] border-[#242D40] text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-400" />
                    <span>For Sale (Paid / Coins)</span>
                  </span>
                  {pricingType === 'for_sale' && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black text-[9px] font-extrabold">
                      SELL
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400">
                  Set a Coin Price. Users buy with Premium Coins to unlock &amp; use.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPricingType('free')}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                  pricingType === 'free'
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200 shadow-lg shadow-emerald-500/10'
                    : 'bg-[#0C1018] border-[#242D40] text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs flex items-center gap-1.5">
                    <Unlock className="w-4 h-4 text-emerald-400" />
                    <span>Not For Sale (Free)</span>
                  </span>
                  {pricingType === 'free' && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black text-[9px] font-extrabold">
                      FREE
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400">
                  Publish as a Free Template available to all creators at 0 Coins.
                </span>
              </button>
            </div>
          </div>

          {/* Template Name */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              2. Template Name (टेम्पलेट का नाम) *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Battle Royale 3D Starter Kit / Pro Quiz App"
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F17] border border-[#263044] text-white outline-none focus:border-amber-500"
            />
          </div>

          {/* Coin Price input if For Sale is selected */}
          {pricingType === 'for_sale' && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" />
                  <span>3. Set Template Coin Price (कितने Coins में बेचना है?) *</span>
                </label>
                <span className="text-[11px] font-extrabold text-amber-200">
                  {coinPrice} Coins
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={10}
                  max={50000}
                  step={10}
                  required
                  value={coinPrice}
                  onChange={(e) => setCoinPrice(Math.max(10, Number(e.target.value) || 10))}
                  className="w-32 px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-amber-500/50 text-amber-200 font-bold text-sm outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[50, 100, 200, 400, 800].map((presetPrice) => (
                    <button
                      key={presetPrice}
                      type="button"
                      onClick={() => setCoinPrice(presetPrice)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                        coinPrice === presetPrice
                          ? 'bg-amber-500 text-black border-amber-400'
                          : 'bg-[#131926] text-amber-200 border-[#2C364E] hover:border-amber-400/50'
                      }`}
                    >
                      {presetPrice} Coins
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              {pricingType === 'for_sale' ? '4.' : '3.'} Template Details &amp; Features
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what is included in this template (3D models, UI, FireScript logic, lighting)..."
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F17] border border-[#263044] text-white outline-none focus:border-blue-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1E2638]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-5 py-2 rounded-xl font-bold text-white flex items-center gap-1.5 shadow-lg ${
                pricingType === 'for_sale'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-black'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {pricingType === 'for_sale'
                  ? `Publish For Sale (${coinPrice} Coins)`
                  : 'Publish Free Template'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export interface TemplatesAndCoinsModalProps {
  isOpen: boolean;
  initialTab: 'templates' | 'buy_coins';
  onClose: () => void;
  onOpenTemplateInStudio?: (tpl: CommunityPublishedTemplate) => void;
}

export const TemplatesAndCoinsModal: React.FC<TemplatesAndCoinsModalProps> = ({
  isOpen,
  initialTab,
  onClose,
  onOpenTemplateInStudio,
}) => {
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const premiumConfig = usePlatformStore((s) => s.premiumConfig);
  const updateAdminPremiumPaymentInfo = usePlatformStore(
    (s) => s.updateAdminPremiumPaymentInfo
  );
  const showToast = useRuntimeStore((s) => s.showToast);

  const userEmail = (
    authSession.email ||
    creatorProfile.email ||
    'creator@darkcreate.io'
  )
    .trim()
    .toLowerCase();
  const userName = creatorProfile.name || authSession.accountName || 'Dark Creator';
  const isAdmin = userEmail === ADMIN_SUPER_EMAIL;

  const [activeTab, setActiveTab] = useState<'templates' | 'buy_coins'>(initialTab);
  const [templateFilter, setTemplateFilter] = useState<'all' | 'free' | 'paid' | 'unlocked'>('all');
  const [templates, setTemplates] = useState<CommunityPublishedTemplate[]>(() =>
    getCommunityTemplates()
  );
  const [coinBalance, setCoinBalance] = useState<number>(() => getUserCoinBalance(userEmail));
  const [coinPacks, setCoinPacks] = useState<PremiumCoinPackOption[]>(() =>
    getPremiumCoinPacks()
  );
  const [selectedPackId, setSelectedPackId] = useState<string>('coin_pack_3');
  const [utrInput, setUtrInput] = useState('');
  const [senderUpiInput, setSenderUpiInput] = useState('');
  const [coinRequests, setCoinRequests] = useState<CoinPurchaseRequestItem[]>(() =>
    getCoinPurchaseRequests()
  );
  const [showUploadPopup, setShowUploadPopup] = useState(false);
  const [showAdminCoinCustomizer, setShowAdminCoinCustomizer] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setTemplates(getCommunityTemplates());
      setCoinBalance(getUserCoinBalance(userEmail));
      setCoinPacks(getPremiumCoinPacks());
      setCoinRequests(getCoinPurchaseRequests());
    }
  }, [isOpen, initialTab, userEmail]);

  if (!isOpen) return null;

  const selectedPack =
    coinPacks.find((p) => p.id === selectedPackId) || coinPacks[0];

  const filteredTemplates = templates.filter((tpl) => {
    const isPaid = Boolean(tpl.isForSale && (tpl.coinPrice ?? 0) > 0);
    const unlocked = hasUserUnlockedTemplate(tpl, userEmail);
    if (templateFilter === 'free') return !isPaid;
    if (templateFilter === 'paid') return isPaid;
    if (templateFilter === 'unlocked') return unlocked;
    return true;
  });

  const handleBuyOrOpenTemplate = (tpl: CommunityPublishedTemplate) => {
    const unlocked = hasUserUnlockedTemplate(tpl, userEmail);
    if (unlocked) {
      if (onOpenTemplateInStudio) {
        onOpenTemplateInStudio(tpl);
      }
      onClose();
      return;
    }

    const res = purchaseTemplateWithCoins(tpl.id, userEmail);
    setCoinBalance(res.remainingCoins);
    setTemplates(getCommunityTemplates());
    showToast(res.message);

    if (!res.ok) {
      setActiveTab('buy_coins');
      return;
    }

    if (res.template && onOpenTemplateInStudio) {
      onOpenTemplateInStudio(res.template);
      onClose();
    }
  };

  const handleSubmitCoinPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPack) return;
    if (!utrInput.trim()) {
      showToast('Please enter your 12-digit UTR / UPI Transaction Reference.');
      return;
    }
    const created = submitCoinPurchaseRequest({
      userEmail,
      userName,
      pack: selectedPack,
      utrOrReference: utrInput.trim(),
      senderUpiOrNote: senderUpiInput.trim(),
    });
    setCoinRequests(getCoinPurchaseRequests());
    setUtrInput('');
    setSenderUpiInput('');
    showToast(
      `Submitted request for ${created.coinsToCredit} Coins (₹${created.amountInr}). Awaiting Admin approval!`
    );
  };

  const handleAdminPackChange = (
    index: number,
    patch: Partial<PremiumCoinPackOption>
  ) => {
    setCoinPacks((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const nextBase =
          patch.baseCoins !== undefined ? Number(patch.baseCoins) : item.baseCoins;
        const nextBonus =
          patch.bonusCoins !== undefined ? Number(patch.bonusCoins) : item.bonusCoins;
        return {
          ...item,
          ...patch,
          totalCoins: Math.max(1, nextBase + nextBonus),
        };
      })
    );
  };

  const handleSaveAdminPacks = () => {
    const saved = savePremiumCoinPacks(coinPacks);
    setCoinPacks(saved);
    showToast('Saved customized 5 Coin Pack tiers for all users!');
  };

  const userRequests = coinRequests.filter((r) =>
    isAdmin ? true : r.userEmail === userEmail
  );

  return (
    <>
      <div className="fixed inset-0 z-[85] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
        <div className="w-full max-w-5xl rounded-2xl bg-[#101521] border border-[#273148] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
          {/* Top Header */}
          <div className="px-5 py-4 border-b border-[#1E2638] flex flex-wrap items-center justify-between gap-3 bg-[#0C101A]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/25 to-orange-600/20 border border-amber-500/40 flex items-center justify-center text-amber-300">
                {activeTab === 'templates' ? (
                  <Layers className="w-5 h-5" />
                ) : (
                  <Coins className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <span>
                    {activeTab === 'templates'
                      ? 'Dark Create Templates Marketplace (Free & Paid Coin Templates)'
                      : 'Buy Premium Coins — 5 Value & Bonus Coin Packs'}
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  {activeTab === 'templates'
                    ? 'Browse Free & Paid templates, upload your own templates for sale or free, and unlock paid templates with Premium Coins.'
                    : 'Choose from 5 customizable Coin Packs, pay via Admin UPI / QR, and get Coins credited upon Admin approval.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Live User Coin Balance Pill */}
              <div className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-400" />
                <div className="text-xs">
                  <span className="text-slate-300">My Balance: </span>
                  <span className="font-extrabold text-amber-300 tabular-nums">
                    {coinBalance.toLocaleString()} Coins
                  </span>
                </div>
              </div>

              {/* Tab Switcher */}
              <div className="flex items-center bg-[#161D2C] p-1 rounded-xl border border-[#27324A]">
                <button
                  type="button"
                  onClick={() => setActiveTab('templates')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    activeTab === 'templates'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Templates ({templates.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('buy_coins')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    activeTab === 'buy_coins'
                      ? 'bg-amber-500 text-black'
                      : 'text-amber-300 hover:text-amber-200'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>Buy Premium Coins</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* TAB 1: TEMPLATES MARKETPLACE */}
          {activeTab === 'templates' && (
            <div className="p-5 space-y-4 overflow-y-auto gpu-scroll flex-1">
              {/* Action & Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#151C2B] p-3.5 rounded-xl border border-[#253047]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all', label: `All Templates (${templates.length})` },
                    {
                      id: 'free',
                      label: `Free (${templates.filter((t) => !t.isForSale || !t.coinPrice).length})`,
                    },
                    {
                      id: 'paid',
                      label: `Paid / Coins (${templates.filter((t) => t.isForSale && (t.coinPrice ?? 0) > 0).length})`,
                    },
                    {
                      id: 'unlocked',
                      label: 'My Unlocked / Owned',
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setTemplateFilter(tab.id as 'all' | 'free' | 'paid' | 'unlocked')
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        templateFilter === tab.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#0D121C] text-slate-300 hover:text-white border border-[#222B3E]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUploadPopup(true)}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-black font-extrabold text-xs flex items-center gap-1.5 shadow-md"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>+ Upload Template (Sell or Free)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('buy_coins')}
                    className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Get More Coins</span>
                  </button>
                </div>
              </div>

              {/* Templates Grid */}
              {filteredTemplates.length === 0 ? (
                <div className="p-10 rounded-2xl border border-dashed border-[#2A354D] text-center space-y-3">
                  <Layers className="w-8 h-8 text-slate-500 mx-auto" />
                  <div className="text-sm font-semibold text-white">
                    No Templates in this filter yet
                  </div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Click &quot;+ Upload Template (Sell or Free)&quot; to publish your current project as a Paid Coin template or Free community template.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowUploadPopup(true)}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload First Template</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredTemplates.map((tpl) => {
                    const isPaid = Boolean(tpl.isForSale && (tpl.coinPrice ?? 0) > 0);
                    const unlocked = hasUserUnlockedTemplate(tpl, userEmail);
                    const canDelete =
                      isAdmin ||
                      (tpl.authorEmail &&
                        tpl.authorEmail.toLowerCase() === userEmail);

                    return (
                      <div
                        key={tpl.id}
                        className="rounded-2xl border border-[#242E44] bg-[#141A27] p-4 flex flex-col justify-between gap-3 hover:border-blue-500/50 transition-all"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-300 text-[10px] font-bold uppercase">
                              {tpl.mode.toUpperCase()}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {isPaid ? (
                                <span
                                  className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold flex items-center gap-1 ${
                                    unlocked
                                      ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                                      : 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                                  }`}
                                >
                                  <Coins className="w-3 h-3" />
                                  <span>
                                    {unlocked
                                      ? `UNLOCKED (${tpl.coinPrice} Coins)`
                                      : `${tpl.coinPrice} COINS`}
                                  </span>
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-extrabold">
                                  FREE
                                </span>
                              )}

                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteCommunityTemplate(tpl.id);
                                    setTemplates(getCommunityTemplates());
                                    showToast(`Removed template "${tpl.title}".`);
                                  }}
                                  title="Delete Template"
                                  className="p-1 rounded text-slate-500 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 mt-3">
                            <img
                              src={
                                tpl.logoUrl ||
                                'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80'
                              }
                              alt={tpl.title}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-xl object-cover border border-[#2C3752] shrink-0"
                            />
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-white truncate">
                                {tpl.title}
                              </h4>
                              <div className="text-[11px] text-slate-400 truncate">
                                By {tpl.authorName || tpl.author || 'Creator'}
                              </div>
                            </div>
                          </div>

                          <p className="text-xs text-slate-300 mt-2.5 line-clamp-2 leading-relaxed">
                            {tpl.description || tpl.subtitle}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-[#1F273A]">
                          {unlocked ? (
                            <button
                              type="button"
                              onClick={() => handleBuyOrOpenTemplate(tpl)}
                              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow"
                            >
                              <Unlock className="w-3.5 h-3.5" />
                              <span>Open &amp; Edit Copy in Studio</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleBuyOrOpenTemplate(tpl)}
                              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-black text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>Buy Template with {tpl.coinPrice} Coins</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: BUY PREMIUM COINS (5 PACKS + ADMIN QR/UPI + ADMIN APPROVAL) */}
          {activeTab === 'buy_coins' && (
            <div className="p-5 space-y-5 overflow-y-auto gpu-scroll flex-1">
              {/* Top Admin Toggle if Super Admin */}
              {isAdmin && (
                <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/35 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-purple-200">
                    <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
                    <span>
                      <strong>Admin Coin Control Active ({ADMIN_SUPER_EMAIL}):</strong> You can customize all 5 Coin Pack tiers, edit UPI/QR payment details, and approve pending user coin requests below.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAdminCoinCustomizer((prev) => !prev)}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold"
                  >
                    {showAdminCoinCustomizer
                      ? 'Hide 5-Pack Customizer'
                      : 'Customize 5 Coin Packs & QR'}
                  </button>
                </div>
              )}

              {/* Admin 5-Coin-Pack Customizer Drawer */}
              {isAdmin && showAdminCoinCustomizer && (
                <div className="p-4 rounded-2xl bg-[#151B2A] border border-purple-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      <span>Admin 5 Coin Pack Customizer (Price ₹, Base Coins &amp; Bonus Coins)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const def = resetPremiumCoinPacksToDefault();
                          setCoinPacks(def);
                          showToast('Reset 5 Coin Packs to default tiers.');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                      >
                        Reset Defaults
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAdminPacks}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
                      >
                        Save 5 Coin Packs
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                    {coinPacks.map((pack, idx) => (
                      <div
                        key={pack.id}
                        className="p-3 rounded-xl bg-[#0D111A] border border-[#263047] space-y-2 text-xs"
                      >
                        <div className="font-bold text-amber-300">
                          Pack #{pack.tierNumber}
                        </div>
                        <label className="block">
                          <span className="text-[10px] text-slate-400">Title</span>
                          <input
                            type="text"
                            value={pack.title}
                            onChange={(e) =>
                              handleAdminPackChange(idx, { title: e.target.value })
                            }
                            className="w-full mt-0.5 px-2 py-1 rounded bg-[#141A29] border border-[#2B3650] text-white text-xs"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-slate-400">Price (₹ INR)</span>
                          <input
                            type="number"
                            min={1}
                            value={pack.priceInr}
                            onChange={(e) =>
                              handleAdminPackChange(idx, {
                                priceInr: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full mt-0.5 px-2 py-1 rounded bg-[#141A29] border border-[#2B3650] text-emerald-300 font-bold text-xs"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-slate-400">Base Coins</span>
                          <input
                            type="number"
                            min={1}
                            value={pack.baseCoins}
                            onChange={(e) =>
                              handleAdminPackChange(idx, {
                                baseCoins: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full mt-0.5 px-2 py-1 rounded bg-[#141A29] border border-[#2B3650] text-amber-300 font-bold text-xs"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-slate-400">Bonus Coins</span>
                          <input
                            type="number"
                            min={0}
                            value={pack.bonusCoins}
                            onChange={(e) =>
                              handleAdminPackChange(idx, {
                                bonusCoins: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full mt-0.5 px-2 py-1 rounded bg-[#141A29] border border-[#2B3650] text-cyan-300 font-bold text-xs"
                          />
                        </label>
                        <div className="pt-1 border-t border-[#1F273B] text-[11px] font-extrabold text-white flex justify-between">
                          <span>Total:</span>
                          <span className="text-amber-300">{pack.totalCoins} Coins</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick UPI ID & QR URL Sync */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#252E44] text-xs">
                    <label className="block">
                      <span className="text-[10px] text-slate-400">Admin UPI ID</span>
                      <input
                        type="text"
                        value={premiumConfig.adminUpiId}
                        onChange={(e) =>
                          updateAdminPremiumPaymentInfo({ adminUpiId: e.target.value })
                        }
                        className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#0D111A] border border-[#2B3650] text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">Admin Payment QR Image URL</span>
                      <input
                        type="text"
                        value={premiumConfig.adminQrImageUrl}
                        onChange={(e) =>
                          updateAdminPremiumPaymentInfo({
                            adminQrImageUrl: e.target.value,
                          })
                        }
                        className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#0D111A] border border-[#2B3650] text-white"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* 5 Configurable Coin Pack Options */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Crown className="w-4 h-4" />
                    <span>1. Select One of the 5 Premium Coin Packs</span>
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Higher tiers include extra bonus Premium Coins
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {coinPacks.map((pack) => {
                    const isSelected = selectedPack?.id === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => setSelectedPackId(pack.id)}
                        className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 relative ${
                          isSelected
                            ? 'bg-gradient-to-b from-amber-500/20 to-[#151C2B] border-amber-400 shadow-lg shadow-amber-500/10'
                            : 'bg-[#141A28] border-[#253048] hover:border-amber-500/40'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-extrabold">
                              OPTION #{pack.tierNumber}
                            </span>
                            {pack.bonusCoins > 0 && (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">
                                +{pack.bonusCoins} BONUS
                              </span>
                            )}
                          </div>

                          <div className="text-xs font-bold text-slate-200 mt-2.5">
                            {pack.title}
                          </div>

                          <div className="mt-1 flex items-baseline gap-1.5">
                            <span className="text-2xl font-black text-amber-300 tabular-nums">
                              {pack.totalCoins.toLocaleString()}
                            </span>
                            <span className="text-xs font-bold text-amber-200">
                              Coins
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-400 mt-1">
                            Base: {pack.baseCoins}
                            {pack.bonusCoins > 0 ? ` + ${pack.bonusCoins} Bonus` : ' (2x Value)'}
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-[#232D42] flex items-center justify-between">
                          <span className="text-sm font-extrabold text-white">
                            {pack.currencySymbol || '₹'}
                            {pack.priceInr}
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold ${
                              isSelected
                                ? 'bg-amber-400 text-black'
                                : 'bg-[#1E273B] text-slate-300'
                            }`}
                          >
                            {isSelected ? 'SELECTED' : 'SELECT'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment & Admin Approval Submission Row */}
              {selectedPack && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#141A28] border border-[#253048] rounded-2xl p-4">
                  {/* Left: Admin QR & UPI Details */}
                  <div className="lg:col-span-5 flex flex-col justify-between gap-3 p-3.5 rounded-xl bg-[#0D121C] border border-[#222C42]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                        <QrCode className="w-4 h-4" />
                        <span>2. Scan Admin QR or Pay via UPI</span>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                        Pay ₹{selectedPack.priceInr}
                      </span>
                    </div>

                    <div className="flex items-center gap-3.5">
                      {premiumConfig.adminQrImageUrl ? (
                        <img
                          src={premiumConfig.adminQrImageUrl}
                          alt="Admin Payment QR"
                          className="w-24 h-24 rounded-xl object-contain bg-white p-1.5 border border-amber-400/50 shrink-0"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-xl bg-[#161E2E] border border-[#2B3752] flex flex-col items-center justify-center text-center p-2 shrink-0">
                          <QrCode className="w-8 h-8 text-amber-400 mb-1" />
                          <span className="text-[9px] text-slate-400">
                            Admin UPI QR Active
                          </span>
                        </div>
                      )}

                      <div className="space-y-1.5 min-w-0 flex-1 text-xs">
                        <div className="text-[11px] text-slate-400">
                          Receiver:{' '}
                          <strong className="text-white">
                            Dark Create Admin Billing
                          </strong>
                        </div>
                        <div className="flex items-center gap-1.5 bg-[#151D2E] px-2.5 py-1.5 rounded-lg border border-[#28344E]">
                          <span className="font-mono text-amber-300 truncate text-xs">
                            {premiumConfig.adminUpiId}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(premiumConfig.adminUpiId);
                              showToast(`Copied Admin UPI ID: ${premiumConfig.adminUpiId}`);
                            }}
                            className="p-1 rounded hover:bg-slate-700 text-slate-300 shrink-0"
                            title="Copy UPI ID"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-relaxed">
                          Scan the QR or pay to the Admin UPI ID above, then enter your 12-digit UTR to receive your Premium Coins after Admin verification.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right: Submit Coin Purchase Request Form */}
                  <form
                    onSubmit={handleSubmitCoinPurchase}
                    className="lg:col-span-7 flex flex-col justify-between gap-3 p-3.5 rounded-xl bg-[#0D121C] border border-[#222C42] text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <Tag className="w-4 h-4 text-amber-400" />
                        <span>
                          3. Submit Payment for {selectedPack.totalCoins.toLocaleString()} Coins (₹
                          {selectedPack.priceInr})
                        </span>
                      </span>
                      <span className="text-[11px] text-amber-300 font-semibold">
                        Account: {userEmail}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">
                          12-Digit UTR / Transaction Reference ID *
                        </label>
                        <input
                          type="text"
                          required
                          value={utrInput}
                          onChange={(e) => setUtrInput(e.target.value)}
                          placeholder="e.g., 412589632147"
                          className="w-full px-3 py-2 rounded-xl bg-[#151C2B] border border-[#2C3752] text-white outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">
                          Your Sender UPI ID / Note (Optional)
                        </label>
                        <input
                          type="text"
                          value={senderUpiInput}
                          onChange={(e) => setSenderUpiInput(e.target.value)}
                          placeholder="e.g., yourname@okaxis"
                          className="w-full px-3 py-2 rounded-xl bg-[#151C2B] border border-[#2C3752] text-white outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-400">
                        Once Admin approves your payment,{' '}
                        <strong className="text-amber-300">
                          {selectedPack.totalCoins.toLocaleString()} Coins
                        </strong>{' '}
                        will be added to your balance.
                      </span>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-black font-extrabold text-xs shadow-lg"
                      >
                        Submit Coin Purchase Request
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Coin Purchase Requests & Admin Approval List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    {isAdmin
                      ? `All User Coin Purchase Requests (${userRequests.length}) — Admin Approval Queue`
                      : `My Coin Purchase Requests (${userRequests.length})`}
                  </h4>
                </div>

                {userRequests.length === 0 ? (
                  <div className="p-5 rounded-xl bg-[#141A28] border border-[#232D42] text-center text-xs text-slate-400">
                    No coin purchase requests submitted yet. Select one of the 5 Coin Packs above to request Premium Coins.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {userRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-xl bg-[#141A28] border border-[#253048] flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white">
                              {req.packTitle} — {req.coinsToCredit.toLocaleString()} Coins
                            </span>
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold text-[10px]">
                              ₹{req.amountInr}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                req.status === 'approved'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : req.status === 'declined'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {req.status === 'pending'
                                ? 'Pending Admin Approval'
                                : req.status === 'approved'
                                ? 'Approved & Credited'
                                : 'Declined'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            User: <span className="text-slate-200">{req.userEmail}</span> · UTR:{' '}
                            <span className="font-mono text-amber-200">{req.utrOrReference}</span>
                            {req.senderUpiOrNote ? ` · UPI: ${req.senderUpiOrNote}` : ''}
                          </div>
                        </div>

                        {isAdmin && req.status === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const res = approveCoinPurchaseRequest(req.id);
                                setCoinRequests(getCoinPurchaseRequests());
                                if (req.userEmail === userEmail) {
                                  setCoinBalance(res.newBalance);
                                } else {
                                  setCoinBalance(getUserCoinBalance(userEmail));
                                }
                                showToast(
                                  `Approved! Credited ${req.coinsToCredit} Coins to ${req.userEmail}.`
                                );
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve &amp; Credit {req.coinsToCredit} Coins</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                declineCoinPurchaseRequest(req.id);
                                setCoinRequests(getCoinPurchaseRequests());
                                showToast(`Declined request from ${req.userEmail}.`);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600 border border-rose-500/40 text-rose-200 hover:text-white font-semibold flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Decline</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Upload Template Popup (Sell / Free) */}
      <UploadTemplatePopupModal
        isOpen={showUploadPopup}
        onClose={() => setShowUploadPopup(false)}
        onPublished={() => {
          setTemplates(getCommunityTemplates());
        }}
      />
    </>
  );
};
