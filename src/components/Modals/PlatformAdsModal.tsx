import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Code2,
  Copy,
  DollarSign,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Megaphone,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  formatAdLabel,
  formatTargetTypeLabel,
  isAdBlockedByAdmin,
  validateAdTargetUrl,
} from '../../services/AdRegistryService';
import { securityGuardService } from '../../services/SecurityGuardService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import type { AdTargetType } from '../../types/platform';
import type { AdFormatType } from '../../types/scene';
import { AutoCroppedAdMedia } from '../Ads/AutoCroppedAdMedia';
import {
  AdsCodeDashboardPanel,
  AdsDashboardPanel,
  EarningDashboardPanel,
} from './AdsDashboardsSuite';

const AD_FORMAT_OPTIONS: { id: AdFormatType; label: string }[] = [
  { id: 'banner', label: 'Banner' },
  { id: 'popup', label: 'Popup / 3D Popup' },
  { id: 'popunder', label: 'Popunder' },
  { id: 'reward', label: 'Reward' },
  { id: 'purchase', label: 'Purchase' },
  { id: 'social_bar', label: 'Social Bar' },
  { id: 'native_banner', label: 'Native Banner' },
  { id: 'button', label: 'Button' },
];

const TARGET_TYPES: { id: AdTargetType; label: string }[] = [
  { id: 'website', label: 'Website' },
  { id: 'app', label: 'App' },
  { id: 'unity_app', label: 'Unity App' },
  { id: 'play_store_app', label: 'Play Store App' },
];

export const PlatformAdsModal: React.FC = () => {
  const isAdsManagerOpen = useRuntimeStore((s) => s.isAdsManagerOpen);
  const adsManagerInitialTab = useRuntimeStore((s) => s.adsManagerInitialTab);
  const setAdsManagerOpen = useRuntimeStore((s) => s.setAdsManagerOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const platformAds = usePlatformStore((s) => s.platformAds);
  const registeredAdTargets = usePlatformStore((s) => s.registeredAdTargets);
  const blockedAdRules = usePlatformStore((s) => s.blockedAdRules);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const authSession = usePlatformStore((s) => s.authSession);

  const ensureCreatorAppId = usePlatformStore((s) => s.ensureCreatorAppId);
  const registerAdTarget = usePlatformStore((s) => s.registerAdTarget);
  const addPlatformAd = usePlatformStore((s) => s.addPlatformAd);
  const togglePlatformAdActive = usePlatformStore((s) => s.togglePlatformAdActive);
  const deletePlatformAd = usePlatformStore((s) => s.deletePlatformAd);

  const [activeTab, setActiveTab] = useState<
    'ads' | 'create_ads_id' | 'ads_dashboard' | 'ads_code_dashboard' | 'earning_dashboard'
  >(adsManagerInitialTab);
  const [showCreateForm, setShowCreateForm] = useState(platformAds.length === 0);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Campaign Ad form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [linkUrl, setLinkUrl] = useState('https://');
  const [format, setFormat] = useState<AdFormatType>('banner');
  const [photoUrl, setPhotoUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Create Ads ID form
  const [targetType, setTargetType] = useState<AdTargetType>('website');
  const [targetName, setTargetName] = useState('');
  const [targetUrl, setTargetUrl] = useState('https://');
  const [verificationEmail, setVerificationEmail] = useState(
    creatorProfile.email || authSession.email || ''
  );
  const [selectedTargetProjectId, setSelectedTargetProjectId] = useState<string>(
    registeredAdTargets[0]?.projectId || ''
  );
  const [idSlotFormat, setIdSlotFormat] = useState<AdFormatType>('banner');
  const [idSlotTitle, setIdSlotTitle] = useState('');
  const [idSlotPhoto, setIdSlotPhoto] = useState('');
  const [idSlotVideo, setIdSlotVideo] = useState('');
  const [idFormError, setIdFormError] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const idPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const idVideoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isAdsManagerOpen) {
      setActiveTab(adsManagerInitialTab || 'ads');
      ensureCreatorAppId();
      if (!verificationEmail && (creatorProfile.email || authSession.email)) {
        setVerificationEmail(creatorProfile.email || authSession.email);
      }
    }
  }, [
    isAdsManagerOpen,
    adsManagerInitialTab,
    ensureCreatorAppId,
    creatorProfile.email,
    authSession.email,
    verificationEmail,
  ]);

  if (!isAdsManagerOpen) return null;

  const userAppId = creatorProfile.userAppId || 'DCAPP_PRIMARY01';

  const handleCopyValue = (val: string, label: string) => {
    try {
      navigator.clipboard?.writeText(val);
      setCopiedId(val);
      showToast(`Copied ${label}: ${val}`);
      window.setTimeout(() => setCopiedId((cur) => (cur === val ? null : cur)), 1800);
    } catch {
      showToast(`${label}: ${val}`);
    }
  };

  const handlePhotoFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (v: string) => void,
    errSetter: (v: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const check = securityGuardService.validateImageSource(result);
      if (!check.allowed) {
        errSetter(check.reason || 'Blocked unsafe image file.');
        return;
      }
      setter(result);
      errSetter(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleVideoFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (v: string) => void,
    errSetter: (v: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      errSetter('Please select a valid MP4, WebM, or MOV video file.');
      return;
    }
    if (file.size <= 3.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        if (result.startsWith('data:video/')) {
          setter(result);
          errSetter(null);
        }
      };
      reader.readAsDataURL(file);
    } else {
      const blobUrl = URL.createObjectURL(file);
      setter(blobUrl);
      errSetter(null);
      showToast('Large video loaded for active session.');
    }
    e.target.value = '';
  };

  const handleCreateAd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Enter an Ad Name / Campaign Title.');
      return;
    }
    const urlCheck = validateAdTargetUrl(linkUrl);
    if (!urlCheck.allowed) {
      setFormError(urlCheck.reason || 'Enter a valid http:// or https:// destination link.');
      return;
    }

    const created = addPlatformAd({
      name: name.trim(),
      description: description.trim() || 'Featured creator showcase on Dark Create.',
      linkUrl: urlCheck.normalizedUrl,
      format,
      photoUrl: photoUrl || undefined,
      videoUrl: videoUrl || undefined,
    });

    setName('');
    setDescription('');
    setLinkUrl('https://');
    setPhotoUrl('');
    setVideoUrl('');
    setShowCreateForm(false);
    showToast(`Ad "${created.name}" created with ID ${created.adId20}.`);
  };

  const handleRegisterTarget = (e: React.FormEvent) => {
    e.preventDefault();
    setIdFormError(null);
    const res = registerAdTarget({
      targetType,
      name: targetName,
      linkUrl: targetUrl,
      verificationEmail,
    });
    if ('error' in res) {
      setIdFormError(res.error);
      return;
    }
    setSelectedTargetProjectId(res.target.projectId);
    setTargetName('');
    setTargetUrl('https://');
    showToast(
      `Registered "${res.target.name}" · Project ID ${res.target.projectId} under App ID ${res.userAppId}`
    );
  };

  const handleIssueAdId20 = (e: React.FormEvent) => {
    e.preventDefault();
    setIdFormError(null);
    const target = registeredAdTargets.find((t) => t.projectId === selectedTargetProjectId);
    if (!target) {
      setIdFormError('Register or select a target App / Website first.');
      return;
    }
    const slotTitle =
      idSlotTitle.trim() || `${target.name} ${formatAdLabel(idSlotFormat)}`;
    const created = addPlatformAd({
      name: slotTitle,
      description: `${formatTargetTypeLabel(target.targetType)} · ${formatAdLabel(idSlotFormat)} placement`,
      linkUrl: target.linkUrl || 'https://darkcreate.netlify.app/',
      format: idSlotFormat,
      targetType: target.targetType,
      projectId: target.projectId,
      userAppId: target.userAppId,
      creatorEmail: target.verificationEmail,
      photoUrl: idSlotPhoto || undefined,
      videoUrl: idSlotVideo || undefined,
    });
    setIdSlotTitle('');
    setIdSlotPhoto('');
    setIdSlotVideo('');
    showToast(`Issued 20-char Ad ID: ${created.adId20}`);
  };

  const isDashboardTab =
    activeTab === 'ads_dashboard' ||
    activeTab === 'ads_code_dashboard' ||
    activeTab === 'earning_dashboard';

  return (
    <div className="fixed inset-0 z-[72] bg-black/80 flex items-center justify-center p-4">
      <div
        className={`w-full ${
          isDashboardTab ? 'max-w-5xl' : 'max-w-3xl'
        } rounded-2xl bg-[#0F131E] border border-[#28324B] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden transition-all`}
      >
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handlePhotoFile(e, setPhotoUrl, setFormError)}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => handleVideoFile(e, setVideoUrl, setFormError)}
        />
        <input
          ref={idPhotoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handlePhotoFile(e, setIdSlotPhoto, setIdFormError)}
        />
        <input
          ref={idVideoInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => handleVideoFile(e, setIdSlotVideo, setIdFormError)}
        />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#20273B] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center">
              <Megaphone className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Dark Create Ads &amp; ID Studio
              </h3>
              <p className="text-[11px] text-slate-400">
                Auto-cropped Photo &amp; Video ads · Persistent App ID, Project ID &amp; 20-char Ad IDs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 max-w-full">
            <div className="flex items-center bg-[#090C14] border border-[#232C42] rounded-lg p-0.5 text-xs overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab('ads')}
                className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap ${
                  activeTab === 'ads'
                    ? 'bg-[#D4AF37] text-[#090B10] font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Ads Campaigns
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('create_ads_id')}
                className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap flex items-center gap-1 ${
                  activeTab === 'create_ads_id'
                    ? 'bg-[#D4AF37] text-[#090B10] font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Create Ads ID</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ads_dashboard')}
                className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap flex items-center gap-1 ${
                  activeTab === 'ads_dashboard'
                    ? 'bg-[#D4AF37] text-[#090B10] font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Ads Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ads_code_dashboard')}
                className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap flex items-center gap-1 ${
                  activeTab === 'ads_code_dashboard'
                    ? 'bg-[#D4AF37] text-[#090B10] font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Ads Code Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('earning_dashboard')}
                className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap flex items-center gap-1 ${
                  activeTab === 'earning_dashboard'
                    ? 'bg-[#D4AF37] text-[#090B10] font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Earning Dashboard</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAdsManagerOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto gpu-scroll p-5 space-y-5 text-xs">
          {activeTab === 'ads_dashboard' ? (
            <AdsDashboardPanel />
          ) : activeTab === 'ads_code_dashboard' ? (
            <AdsCodeDashboardPanel />
          ) : activeTab === 'earning_dashboard' ? (
            <EarningDashboardPanel />
          ) : activeTab === 'ads' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  Your App ID: <span className="text-[#F5C542] font-semibold">{userAppId}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showCreateForm ? 'Hide Form' : 'Create Ad'}</span>
                </button>
              </div>

              {showCreateForm && (
                <form
                  onSubmit={handleCreateAd}
                  className="p-4 rounded-xl bg-[#090C14] border border-[#232C42] space-y-3.5"
                >
                  <div className="font-semibold text-white text-sm">
                    New Auto-Cropped Home &amp; In-App Ad
                  </div>

                  {formError && (
                    <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-[11px]">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="text-slate-300 font-medium">Ad Name</span>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Cyber Arena Season 2"
                        className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-slate-300 font-medium">Target Format (Auto-Crop)</span>
                      <select
                        value={format}
                        onChange={(e) => setFormat(e.target.value as AdFormatType)}
                        className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                      >
                        {AD_FORMAT_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-slate-300 font-medium">Destination Link</span>
                      <input
                        type="url"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="https://yourgame.com"
                        className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-slate-300 font-medium">Description</span>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Short description shown on Home Ads banner and In-App placements..."
                      className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37] resize-none"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-[#101522] border border-[#263047] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-200 font-medium flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                          <span>Photo Creative</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className="px-2.5 py-1 rounded bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-sky-200 text-[11px] font-semibold"
                        >
                          {photoUrl ? 'Change' : 'Upload Photo'}
                        </button>
                      </div>
                      {photoUrl ? (
                        <div className="text-[11px] text-emerald-300 flex items-center justify-between">
                          <span>Photo attached (auto-cropped to {formatAdLabel(format)})</span>
                          <button
                            type="button"
                            onClick={() => setPhotoUrl('')}
                            className="text-rose-300 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500">
                          Auto-framed cleanly without manual crop tools
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-lg bg-[#101522] border border-[#263047] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-200 font-medium flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-purple-400" />
                          <span>Video Creative</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => videoInputRef.current?.click()}
                          className="px-2.5 py-1 rounded bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/40 text-purple-200 text-[11px] font-semibold"
                        >
                          {videoUrl ? 'Change' : 'Upload Video'}
                        </button>
                      </div>
                      {videoUrl ? (
                        <div className="text-[11px] text-purple-300 flex items-center justify-between">
                          <span>Video attached (auto-cropped {formatAdLabel(format)})</span>
                          <button
                            type="button"
                            onClick={() => setVideoUrl('')}
                            className="text-rose-300 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500">
                          MP4 / WebM video clip — auto-fitted cleanly
                        </div>
                      )}
                    </div>
                  </div>

                  {(photoUrl || videoUrl) && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-slate-400">
                        Live Auto-Crop Preview ({formatAdLabel(format)})
                      </div>
                      <AutoCroppedAdMedia
                        format={format}
                        photoUrl={photoUrl}
                        videoUrl={videoUrl}
                        title={name || 'Ad Preview'}
                      />
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="px-3 py-1.5 rounded-lg bg-[#182032] text-slate-300 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold"
                    >
                      Publish &amp; Issue 20-Char Ad ID
                    </button>
                  </div>
                </form>
              )}

              {/* Created Ads List */}
              {(() => {
                const currentEmail = (authSession.email || creatorProfile.email || '')
                  .trim()
                  .toLowerCase();
                const userCreatedAds = platformAds.filter(
                  (ad) =>
                    ad.userAppId !== 'DCAPP_SHOWCASE_HOME' &&
                    ((currentEmail && ad.creatorEmail.toLowerCase() === currentEmail) ||
                      ad.userAppId === userAppId)
                );
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        Created Ads ({userCreatedAds.length})
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Each ad carries a unique 20-character ID
                      </span>
                    </div>

                    {userCreatedAds.length === 0 ? (
                      <div className="p-6 rounded-xl border border-dashed border-[#273147] bg-[#0B0E17] text-center text-slate-400">
                        No ads created yet (0 active campaigns). Click <strong>Create Ad</strong> or switch to{' '}
                        <strong>Create Ads ID</strong>.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {userCreatedAds.map((ad) => {
                      const blocked = isAdBlockedByAdmin(ad, blockedAdRules);
                      return (
                        <div
                          key={ad.id}
                          className="p-3.5 rounded-xl bg-[#111624] border border-[#242D42] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <AutoCroppedAdMedia
                              format={ad.format}
                              photoUrl={ad.photoUrl}
                              videoUrl={ad.videoUrl}
                              title={ad.name}
                              compact
                              className="shrink-0"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-white truncate">{ad.name}</span>
                                <span className="text-[10px] text-slate-400">
                                  · {formatAdLabel(ad.format)}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold ${
                                    blocked
                                      ? 'text-rose-300'
                                      : ad.active
                                      ? 'text-emerald-300'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  · {blocked ? 'Blocked by Admin' : ad.active ? 'Active' : 'Paused'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400 tabular-nums">
                                <button
                                  type="button"
                                  onClick={() => handleCopyValue(ad.adId20, '20-Char Ad ID')}
                                  className="px-1.5 py-0.5 rounded bg-[#090D16] border border-[#252E44] text-[#F5C542] hover:border-[#D4AF37] inline-flex items-center gap-1"
                                >
                                  <span>Ad ID: {ad.adId20}</span>
                                  {copiedId === ad.adId20 ? (
                                    <Check className="w-3 h-3 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                                <span>Project: {ad.projectId}</span>
                              </div>
                              <a
                                href={ad.linkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline truncate max-w-full"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate">{ad.linkUrl}</span>
                              </a>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={blocked}
                              onClick={() => togglePlatformAdActive(ad.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#192033] hover:bg-[#222B42] disabled:opacity-50 border border-[#2B3650] text-slate-200 flex items-center gap-1"
                            >
                              {ad.active ? (
                                <>
                                  <Pause className="w-3 h-3 text-amber-300" />
                                  <span>Pause</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3 text-emerald-300" />
                                  <span>Activate</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deletePlatformAd(ad.id);
                                showToast(`Deleted ad "${ad.name}".`);
                              }}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300"
                              title="Delete Ad"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    </div>
                  )}
                </div>
                );
              })()}
            </>
          ) : (
            /* CREATE ADS ID TAB */
            <div className="space-y-5">
              {/* Persistent User App ID Card */}
              <div className="p-3.5 rounded-xl bg-[#090C14] border border-[#D4AF37]/35 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#F5C542] shrink-0" />
                  <div>
                    <div className="font-semibold text-white">
                      Your Persistent Dark Create App ID
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Single verified creator App ID shared across all your projects &amp; external targets
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyValue(userAppId, 'User App ID')}
                  className="px-3 py-1.5 rounded-lg bg-[#141A29] border border-[#D4AF37]/40 font-mono text-xs font-semibold text-[#F5C542] flex items-center gap-1.5"
                >
                  <span>{userAppId}</span>
                  {copiedId === userAppId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {idFormError && (
                <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-[11px]">
                  {idFormError}
                </div>
              )}

              {/* Step 1: Register Website / App / Unity App / Play Store App */}
              <form
                onSubmit={handleRegisterTarget}
                className="p-4 rounded-xl bg-[#0B0E17] border border-[#232C42] space-y-3"
              >
                <div className="font-semibold text-white text-sm">
                  1. Register Website, App, Unity App, or Play Store App
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {TARGET_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTargetType(t.id)}
                      className={`px-3 py-2 rounded-lg border text-left font-medium transition-colors ${
                        targetType === t.id
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F5C542]'
                          : 'bg-[#101522] border-[#263047] text-slate-300 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div
                  className={`grid grid-cols-1 gap-3 ${
                    targetType === 'website' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                  }`}
                >
                  <label className="block space-y-1">
                    <span className="text-slate-300 font-medium">
                      {formatTargetTypeLabel(targetType)} Name
                    </span>
                    <input
                      type="text"
                      value={targetName}
                      onChange={(e) => setTargetName(e.target.value)}
                      placeholder={
                        targetType === 'website'
                          ? 'e.g. Dark Create Portal'
                          : 'e.g. Pixel Runner Mobile'
                      }
                      className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                    />
                  </label>

                  {targetType === 'website' && (
                    <label className="block space-y-1">
                      <span className="text-slate-300 font-medium">Website URL (http / https)</span>
                      <input
                        type="url"
                        value={targetUrl}
                        onChange={(e) => setTargetUrl(e.target.value)}
                        placeholder="https://yourwebsite.com"
                        className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                      />
                    </label>
                  )}

                  <label className="block space-y-1">
                    <span className="text-slate-300 font-medium">Verification / Recovery Email</span>
                    <input
                      type="email"
                      value={verificationEmail}
                      onChange={(e) => setVerificationEmail(e.target.value)}
                      placeholder="creator@example.com"
                      className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                    />
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap"
                  >
                    Generate Project ID
                  </button>
                </div>
              </form>

              {/* Step 2: Generate Unique 20-Char Ad ID per Ad Format */}
              <form
                onSubmit={handleIssueAdId20}
                className="p-4 rounded-xl bg-[#0B0E17] border border-[#232C42] space-y-3"
              >
                <div className="font-semibold text-white text-sm">
                  2. Issue Unique 20-Character Ad ID (Photo/Video Auto-Cropped)
                </div>

                {registeredAdTargets.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[#101522] border border-[#263047] text-slate-400">
                    Register a Website or App above first to receive your Project ID, then generate 20-character Ad IDs for each format.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="block space-y-1">
                        <span className="text-slate-300 font-medium">Target Project ID</span>
                        <select
                          value={selectedTargetProjectId || registeredAdTargets[0]?.projectId || ''}
                          onChange={(e) => setSelectedTargetProjectId(e.target.value)}
                          className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                        >
                          {registeredAdTargets.map((t) => (
                            <option key={t.id} value={t.projectId}>
                              {t.name} ({t.projectId})
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-slate-300 font-medium">Ad Format</span>
                        <select
                          value={idSlotFormat}
                          onChange={(e) => setIdSlotFormat(e.target.value as AdFormatType)}
                          className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                        >
                          {AD_FORMAT_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-slate-300 font-medium">Slot Label (Optional)</span>
                        <input
                          type="text"
                          value={idSlotTitle}
                          onChange={(e) => setIdSlotTitle(e.target.value)}
                          placeholder="e.g. Level End Reward"
                          className="w-full bg-[#101522] border border-[#263047] rounded-lg px-3 py-2 text-white outline-none focus:border-[#D4AF37]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => idPhotoInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-[#141A29] border border-[#28324B] text-slate-200 hover:border-sky-500/50 flex items-center gap-1.5"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                        <span>{idSlotPhoto ? 'Change Photo' : 'Attach Photo'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => idVideoInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-[#141A29] border border-[#28324B] text-slate-200 hover:border-purple-500/50 flex items-center gap-1.5"
                      >
                        <Video className="w-3.5 h-3.5 text-purple-400" />
                        <span>{idSlotVideo ? 'Change Video' : 'Attach Video'}</span>
                      </button>
                      <button
                        type="submit"
                        className="ml-auto px-4 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold whitespace-nowrap"
                      >
                        Issue 20-Char Ad ID
                      </button>
                    </div>

                    {(idSlotPhoto || idSlotVideo) && (
                      <AutoCroppedAdMedia
                        format={idSlotFormat}
                        photoUrl={idSlotPhoto}
                        videoUrl={idSlotVideo}
                        title={idSlotTitle || 'Slot Creative'}
                      />
                    )}
                  </>
                )}
              </form>

              {/* Issued Project IDs Summary */}
              {registeredAdTargets.length > 0 && (
                <div className="space-y-2">
                  <div className="font-semibold text-white">
                    Registered Targets ({registeredAdTargets.length})
                  </div>
                  <div className="space-y-2">
                    {registeredAdTargets.map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-[#111624] border border-[#242D42] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {t.name}{' '}
                            <span className="text-[11px] font-normal text-slate-400">
                              · {formatTargetTypeLabel(t.targetType)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {t.verificationEmail}
                            {t.linkUrl ? ` · ${t.linkUrl}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyValue(t.projectId, 'Project ID')}
                          className="px-2.5 py-1 rounded bg-[#090C14] border border-[#2B354D] font-mono text-[11px] text-cyan-300 flex items-center gap-1"
                        >
                          <span>{t.projectId}</span>
                          {copiedId === t.projectId ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
